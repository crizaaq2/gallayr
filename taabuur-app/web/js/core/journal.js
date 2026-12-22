/* Taabuur app — durable local journal (spec Plan H).
 *
 * SQLite mirrors the four operational localStorage keys:
 *   gallayr_school_db_v1, gallayr_taabuur_db_v1,
 *   gallayr_school_session_v1, gallayr_app_sync_v1
 *
 * - store.js / taabuur.js / supabase.js stay the operational store (core untouched).
 * - Writes are captured by wrapping Storage.prototype.setItem / removeItem.
 * - SQLite snapshots are REDACTED: raw passwords never touch disk (spec Login rules).
 * - Keys missing or corrupt at load are restored from the newest snapshot; password
 *   fields are re-applied from a still-valid sync ancestor; restored state is marked
 *   dirty so the next sync three-way-merges instead of clobbering either side.
 * - Flush only on visibilitychange/pagehide — no background timers (spec Plan F).
 * - Native only: on web, or after any SQLite failure, this layer stands down and the
 *   app keeps running on localStorage alone (status().mode === 'localStorage').
 * - ready never rejects; boot must not wait forever on a broken plugin.
 */
(function () {
  'use strict';

  var DB_NAME = 'taabuur_journal';
  var SCHEMA_VERSION = 1;

  var KINDS = ['session', 'sync', 'school', 'taabuur'];
  var KEYS = {
    session: 'gallayr_school_session_v1',
    sync: 'gallayr_app_sync_v1',
    school: 'gallayr_school_db_v1',
    taabuur: 'gallayr_taabuur_db_v1'
  };
  /* kinds whose loss must wait for restore before the sync layer reads them */
  var RESTORE_CRITICAL = { school: 1, taabuur: 1, sync: 1 };

  var MIGRATIONS = [
    /* v1 */
    [
      'CREATE TABLE IF NOT EXISTS local_snapshot (owner_user_id TEXT NOT NULL, kind TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, saved_at TEXT NOT NULL, serialized_state TEXT NOT NULL, PRIMARY KEY (owner_user_id, kind))',
      'CREATE TABLE IF NOT EXISTS sync_metadata (owner_user_id TEXT NOT NULL PRIMARY KEY, last_pull_at TEXT, last_push_at TEXT, dirty INTEGER NOT NULL DEFAULT 0, status TEXT)',
      'CREATE TABLE IF NOT EXISTS local_preferences (owner_user_id TEXT NOT NULL PRIMARY KEY, theme TEXT, appearance TEXT, notification_options TEXT)'
    ]
  ];

  var mode = 'localStorage';      /* 'sqlite' | 'localStorage' */
  var reason = 'pending';         /* 'pending' | 'ok' | 'web' | 'sqlite-unavailable' */
  var lastSaveAt = null;
  var lastError = null;
  var pending = {};               /* kind -> raw JSON string, or null (tombstone) */
  var chain = Promise.resolve();
  var pumpScheduled = false;
  var sqlite = null;
  var listeners = [];
  var restored = [];
  var hooksInstalled = false;
  var readyResolve = null;
  var ready = new Promise(function (res) { readyResolve = res; });
  var settled = false;

  /* Synchronous snapshot of which keys are missing/unreadable right now, before any
   * async work (including a possibly in-flight cloud adopt) can write them. */
  var missingAtStart = {};
  var restorePending = false;
  KINDS.forEach(function (k) {
    missingAtStart[k] = !hasValidJson(KEYS[k]);
    if (missingAtStart[k] && RESTORE_CRITICAL[k]) restorePending = true;
  });

  /* ---------------- small helpers ---------------- */

  function msg(e) {
    return String((e && e.message) || e || 'unknown error');
  }

  function p(thunk) {
    try { return Promise.resolve(thunk()); }
    catch (e) { return Promise.reject(e); }
  }

  function hasValidJson(key) {
    var raw = null;
    try { raw = localStorage.getItem(key); } catch (e) { return false; }
    if (raw === null || raw === '') return false;
    try { JSON.parse(raw); return true; } catch (e) { return false; }
  }

  function readRaw(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function writeRaw(key, raw) {
    try { localStorage.setItem(key, raw); return true; } catch (e) { return false; }
  }

  function ownerId() {
    try {
      var raw = localStorage.getItem(KEYS.session);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.id) return String(s.id);
      }
    } catch (e) { /* ignore */ }
    return 'device';
  }

  /* Strip every password-bearing field (case-insensitive) so serialized snapshots
   * never contain raw credentials (spec: never store passwords in SQLite/files). */
  function redact(value) {
    if (Array.isArray(value)) {
      return value.map(redact);
    }
    if (value && typeof value === 'object') {
      var out = {};
      Object.keys(value).forEach(function (k) {
        if (k.toLowerCase() === 'password') return;
        out[k] = redact(value[k]);
      });
      return out;
    }
    return value;
  }

  /* Re-apply password fields from a still-valid sync ancestor onto a restored
   * (redacted) object so the operational store keeps login passwords. */
  function reapplyPasswords(target, source) {
    if (!target || typeof target !== 'object' || Array.isArray(target)) return;
    if (!source || typeof source !== 'object' || Array.isArray(source)) return;
    Object.keys(source).forEach(function (k) {
      var sv = source[k];
      if (k.toLowerCase() === 'password') {
        if (target[k] === undefined && sv !== undefined) target[k] = sv;
        return;
      }
      if (sv && typeof sv === 'object') {
        var tv = target[k];
        if (tv && typeof tv === 'object' && !Array.isArray(tv) && !Array.isArray(sv)) {
          reapplyPasswords(tv, sv);
        }
      }
    });
  }

  /* ---------------- status / ready ---------------- */

  function status() {
    var n = 0;
    Object.keys(pending).forEach(function (k) { if (pending[k] !== undefined) n++; });
    return {
      mode: mode,
      reason: reason,
      lastSaveAt: lastSaveAt,
      lastError: lastError,
      pending: n,
      restored: restored.slice()
    };
  }

  function notify() {
    var st = status();
    listeners.forEach(function (fn) {
      try { fn(st); } catch (e) { /* listener errors never break the journal */ }
    });
  }

  function finishInit() {
    settled = true;
    notify();
    readyResolve();
  }

  function failInit(errMsg) {
    mode = 'localStorage';
    reason = 'sqlite-unavailable';
    lastError = errMsg;
    finishInit();
  }

  /* ---------------- write queue ---------------- */

  function enqueue(kind, raw) {
    if (mode !== 'sqlite') return;
    if (raw !== null && raw !== undefined) {
      try { JSON.parse(raw); } catch (e) { return; } /* never journal non-JSON */
    }
    pending[kind] = raw; /* latest write wins; null = tombstone */
    schedulePump();
  }

  function schedulePump() {
    if (pumpScheduled) return;
    pumpScheduled = true;
    chain = chain.then(pump, pump);
  }

  function pump() {
    pumpScheduled = false;
    var batch = pending;
    pending = {};
    var kinds = Object.keys(batch);
    if (!kinds.length || mode !== 'sqlite' || !sqlite) return;

    var owner = ownerId();
    var seq = Promise.resolve();

    kinds.forEach(function (kind) {
      seq = seq.then(function () {
        var raw = batch[kind];
        if (raw === null || raw === undefined) {
          /* tombstone: logout/reset removed the key — drop every owner's row */
          return p(function () {
            return sqlite.run({
              database: DB_NAME,
              statement: 'DELETE FROM local_snapshot WHERE kind = ?',
              values: [kind]
            });
          });
        }
        var stored;
        try {
          stored = JSON.stringify(redact(JSON.parse(raw)));
        } catch (e) {
          lastError = 'Kaydka adag: ' + msg(e);
          return;
        }
        return p(function () {
          return sqlite.run({
            database: DB_NAME,
            statement: 'INSERT OR REPLACE INTO local_snapshot (owner_user_id, kind, version, saved_at, serialized_state) VALUES (?, ?, ?, ?, ?)',
            values: [owner, kind, SCHEMA_VERSION, new Date().toISOString(), stored]
          });
        });
      });
    });

    if (batch.sync !== undefined && batch.sync !== null) {
      seq = seq.then(function () {
        var s = null;
        try { s = JSON.parse(batch.sync); } catch (e) { s = null; }
        if (!s || typeof s !== 'object') return;
        return p(function () {
          return sqlite.run({
            database: DB_NAME,
            statement: 'INSERT OR REPLACE INTO sync_metadata (owner_user_id, last_pull_at, last_push_at, dirty, status) VALUES (?, ?, ?, ?, ?)',
            values: [
              owner,
              s.lastSyncAt || null,
              s.lastSyncAt || null,
              s.dirty ? 1 : 0,
              s.dirty ? 'pending' : 'synced'
            ]
          });
        });
      });
    }

    return seq.then(function () {
      lastSaveAt = new Date().toISOString();
      lastError = null;
      notify();
    }).catch(function (e) {
      lastError = msg(e);
      notify();
      /* never rethrow: the serialized chain must survive a failed write */
    });
  }

  /* Snapshot every currently-valid key into the queue (pump redacts on write). */
  function snapshotNow() {
    if (mode !== 'sqlite') return;
    KINDS.forEach(function (kind) {
      var raw = readRaw(KEYS[kind]);
      if (raw === null || raw === '') return;
      try { JSON.parse(raw); } catch (e) { return; } /* never journal corrupt data */
      pending[kind] = raw;
    });
    schedulePump();
  }

  function flushAll() {
    snapshotNow();
  }

  /* ---------------- hooks (no core edits) ---------------- */

  var origSetItem = Storage.prototype.setItem;
  var origRemoveItem = Storage.prototype.removeItem;

  function installHooks() {
    if (hooksInstalled) return;
    hooksInstalled = true;

    Storage.prototype.setItem = function (key, value) {
      var r = origSetItem.call(this, key, value);
      if (KEYS[key]) enqueue(key, String(value));
      return r;
    };

    Storage.prototype.removeItem = function (key) {
      var r = origRemoveItem.call(this, key);
      if (KEYS[key]) enqueue(key, null);
      return r;
    };
  }

  /* ---------------- restore ---------------- */

  function markDirtyAfterRestore(currentSync) {
    try {
      var sync = currentSync;
      if (!sync) {
        try { sync = JSON.parse(readRaw(KEYS.sync)); } catch (e) { sync = null; }
      }
      var out;
      if (sync && typeof sync === 'object' && sync.v === 1) {
        out = {
          v: 1,
          dirty: true,
          lastSyncAt: sync.lastSyncAt || null,
          lastSnapshot: sync.lastSnapshot || null
        };
      } else {
        out = { v: 1, dirty: true, lastSyncAt: null, lastSnapshot: null };
      }
      writeRaw(KEYS.sync, JSON.stringify(out));
      var ss = window.SupabaseSync;
      if (ss && ss._internals && typeof ss._internals.setStatus === 'function') {
        ss._internals.setStatus({
          dirty: true,
          lastSyncAt: out.lastSyncAt,
          lastSnapshot: out.lastSnapshot
        });
      }
    } catch (e) { /* quota/parse failure: localStorage copy stays authoritative */ }
  }

  function restore() {
    var toRestore = KINDS.filter(function (k) { return missingAtStart[k]; });
    if (!toRestore.length) return Promise.resolve();

    /* A sync key that is still valid holds the merge ancestor (and passwords). */
    var currentSync = null;
    if (!missingAtStart.sync) {
      try { currentSync = JSON.parse(readRaw(KEYS.sync)); } catch (e) { currentSync = null; }
      if (currentSync && typeof currentSync !== 'object') currentSync = null;
    }

    var seq = Promise.resolve();
    toRestore.forEach(function (kind) {
      seq = seq.then(function () {
        return p(function () {
          return sqlite.query({
            database: DB_NAME,
            statement: 'SELECT serialized_state FROM local_snapshot WHERE kind = ? ORDER BY saved_at DESC LIMIT 1',
            values: [kind]
          });
        }).then(function (r) {
          var rows = r && r.values;
          if (!rows || !rows.length || !rows[0] || rows[0][0] == null) return;
          var raw = String(rows[0][0]);
          var parsed;
          try { parsed = JSON.parse(raw); } catch (e) { return; }
          if (!parsed || typeof parsed !== 'object') return;

          var outRaw = raw;
          if (kind === 'school' || kind === 'taabuur') {
            /* defense: snapshots are written redacted; re-redact on read */
            parsed = redact(parsed);
            var src = currentSync && currentSync.lastSnapshot;
            if (src && src[kind]) reapplyPasswords(parsed, src[kind]);
            outRaw = JSON.stringify(parsed);
          }
          if (writeRaw(KEYS[kind], outRaw)) restored.push(kind);
        }).catch(function () {
          /* one unreadable kind must not abort the rest */
        });
      });
    });

    return seq.then(function () {
      if (restored.length) markDirtyAfterRestore(currentSync);
    });
  }

  /* ---------------- init ---------------- */

  function openDb() {
    return p(function () {
      return sqlite.createConnection({
        database: DB_NAME,
        version: SCHEMA_VERSION,
        encrypted: false
      });
    }).catch(function (e) {
      if (!/already exists/i.test(msg(e))) throw e;
      /* WebView reload in the same process: connection object survived */
    }).then(function () {
      return p(function () {
        return sqlite.isDBOpen({ database: DB_NAME, readonly: false });
      });
    }).then(function (r) {
      if (r && r.result) return;
      return p(function () { return sqlite.open({ database: DB_NAME }); });
    });
  }

  function migrate() {
    return p(function () {
      return sqlite.query({
        database: DB_NAME,
        statement: 'PRAGMA user_version',
        values: []
      });
    }).then(function (r) {
      var v = 0;
      var vals = r && r.values;
      if (vals && vals.length && vals[0] && vals[0].length) {
        v = Number(vals[0][0]) || 0;
      }
      if (v >= MIGRATIONS.length) return;
      var stmts = [];
      for (var i = v; i < MIGRATIONS.length; i++) {
        stmts = stmts.concat(MIGRATIONS[i]);
      }
      return p(function () {
        return sqlite.execute({
          database: DB_NAME,
          statements: stmts.join(';') + ';',
          transaction: true
        });
      }).then(function () {
        return p(function () {
          return sqlite.execute({
            database: DB_NAME,
            statements: 'PRAGMA user_version = ' + MIGRATIONS.length + ';',
            transaction: false
          });
        });
      });
    });
  }

  function init() {
    try {
      var cap = window.Capacitor;
      if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
        reason = 'web';
        finishInit();
        return;
      }
      sqlite = cap.registerPlugin('CapacitorSQLite');
    } catch (e) {
      failInit('plugin: ' + msg(e));
      return;
    }

    openDb()
      .then(migrate)
      .then(restore)
      .then(function () {
        mode = 'sqlite';
        reason = 'ok';
        installHooks();
        snapshotNow(); /* durable copy of the current operational state */
        finishInit();
      })
      .catch(function (e) {
        failInit(msg(e));
      });
  }

  /* ---------------- lifecycle listeners (no timers) ---------------- */

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      try {
        if (document.visibilityState === 'hidden') flushAll();
      } catch (e) { /* ignore */ }
    });
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', function () {
      try { flushAll(); } catch (e) { /* ignore */ }
    });
  }

  /* ---------------- public surface ---------------- */

  window.TaabuurJournal = {
    ready: ready,
    restorePending: restorePending, /* critical keys missing at load → restore will run */
    status: status,
    onChange: function (fn) {
      if (typeof fn === 'function') listeners.push(fn);
      return function () {
        var i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    },
    flush: flushAll,
    _internals: {
      missingAtStart: missingAtStart
    }
  };

  /* live flag: true once init finished (success or stand-down) */
  Object.defineProperty(window.TaabuurJournal, 'settled', {
    get: function () { return settled; },
    enumerable: true
  });

  init();
})();
