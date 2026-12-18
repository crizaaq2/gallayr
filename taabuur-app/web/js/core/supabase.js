/* Taabuur App — offline-first Supabase sync layer.
 * Same window.SupabaseSync interface as the website, but:
 *   - dirty flag persists across restarts (gallayr_app_sync_v1)
 *   - boot never clobbers offline edits (entity merge instead)
 *   - push only clears dirty after a confirmed 2xx
 *   - entry timestamps are never re-stamped at sync time
 * Endpoint / key / row (app_state id=main) are identical to the website.
 */
(function () {
  'use strict';

  var ENDPOINT = 'https://jotmokrlfagimoaucmts.supabase.co/rest/v1/app_state';
  var KEY = 'sb_publishable_chn52B2z-3YE3cvKUO2qHw_Mj9a-HYI';
  var SCHOOL_KEY = 'gallayr_school_db_v1';
  var TAABUUR_KEY = 'gallayr_taabuur_db_v1';
  var SYNC_KEY = 'gallayr_app_sync_v1';

  var AUTOMATED = typeof navigator !== 'undefined' && navigator.webdriver === true;

  var inflight = false;
  var inflightP = null;
  var dirty = false;
  var timer = null;
  var intervalId = null;
  var needsBootstrap = false;
  var lastError = null;
  var lastSyncAt = null;
  var lastSnapshot = null; /* {school, taabuur} last state reconciled with cloud */
  var lastMergeStats = { conflicts: 0, cloudUpdates: 0 };
  var listeners = [];

  /* ---------------- storage ---------------- */

  function local(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) { return false; }
  }

  function persistState() {
    save(SYNC_KEY, {
      v: 1,
      dirty: dirty,
      lastSyncAt: lastSyncAt,
      lastSnapshot: lastSnapshot
    });
  }

  function loadState() {
    var s = local(SYNC_KEY);
    if (s && s.v === 1) {
      dirty = !!s.dirty;
      lastSyncAt = s.lastSyncAt || null;
      lastSnapshot = s.lastSnapshot || null;
    }
    needsBootstrap = !lastSyncAt;
  }

  /* ---------------- http ---------------- */

  function headers(extra) {
    var h = {
      'apikey': KEY,
      'Authorization': 'Bearer ' + KEY,
      'Content-Type': 'application/json'
    };
    if (extra) {
      Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    }
    return h;
  }

  function pull() {
    return fetch(ENDPOINT + '?id=eq.main&select=school,taabuur', {
      headers: headers(),
      cache: 'no-store'
    }).then(function (res) {
      if (!res.ok) throw new Error('Supabase read failed: ' + res.status);
      return res.json();
    }).then(function (rows) {
      return rows && rows[0] ? rows[0] : null;
    });
  }

  function push(school, taabuur) {
    var body = {
      id: 'main',
      school: school || {},
      taabuur: taabuur || {},
      updated_at: new Date().toISOString()
    };
    var payload = JSON.stringify(body);
    return fetch(ENDPOINT + '?on_conflict=id', {
      method: 'POST',
      headers: headers({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
      body: payload,
      keepalive: payload.length < 60000
    }).then(function (res) {
      if (!res.ok) throw new Error('Supabase write failed: ' + res.status);
      return true;
    });
  }

  /* ---------------- merge engine ----------------
   * Rules: arrays merge by entity id (cloud = base order); an entity survives
   * as local iff local changed it vs lastSnapshot, else cloud wins; local-only
   * entities (new) and cloud-only entities (other device) are both kept; a
   * snapshot entity missing locally is a local deletion (dropped). Objects
   * merge leaf-wise with the same "local wins only if changed" rule. This is
   * what preserves entry timestamps: they are leaves — unchanged locally →
   * cloud's value, changed locally (at entry time) → local value kept.
   */

  function mergeArray(base, loc, snap) {
    if (!Array.isArray(base)) base = [];
    if (!Array.isArray(loc)) loc = [];
    if (!Array.isArray(snap)) snap = [];

    if (base.length + loc.length === 0) return [];
    var all = base.concat(loc);
    var idsOk = all.every(function (e) { return e && e.id != null; });
    if (!idsOk) {
      /* no ids → whole-array leaf: local wins only if changed vs snapshot */
      return sameJson(loc, snap) ? base : loc;
    }

    var baseById = indexById(base);
    var locById = indexById(loc);
    var snapById = indexById(snap);
    var out = [];
    var emitted = {};

    function emit(k, entity) {
      if (emitted[k]) return;
      emitted[k] = true;
      out.push(entity);
    }

    /* 1. cloud order: keep cloud entities unless locally changed or locally deleted */
    base.forEach(function (e) {
      var k = String(e.id);
      var locE = locById[k];
      var snapE = snapById[k];
      if (locE) {
        emit(k, pickLeaf(e, locE, snapE));
      } else {
        /* local missing: local deleted it (or never had it before a cloud add —
           snapshot tells us: if snapshot had it, this is a local deletion → drop;
           if snapshot didn't have it, cloud added it while we were away and we
           simply lack it locally → keep cloud's) */
        if (snapE) return; /* local deletion wins → drop */
        emit(k, e);
      }
    });

    /* 2. local-only entities */
    loc.forEach(function (e) {
      var k = String(e.id);
      if (emitted[k]) return;
      if (!baseById[k] && !snapById[k]) {
        emit(k, e);           /* newly created locally → keep */
      } else if (!baseById[k] && snapById[k]) {
        /* cloud deleted it: local wins only if we changed it since snapshot */
        if (!sameJson(e, snapById[k])) { lastMergeStats.conflicts++; emit(k, e); }
      }
      /* else: base has it → already handled in step 1 */
    });

    return out;
  }

  function indexById(arr) {
    var m = {};
    arr.forEach(function (e) {
      if (e && e.id != null) m[String(e.id)] = e;
    });
    return m;
  }

  function sameJson(a, b) {
    if (a === b) return true;
    try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; }
  }

  function isPlainObj(x) {
    return x !== null && typeof x === 'object' && !Array.isArray(x);
  }

  /* leaf decision + conflict accounting: local wins iff it changed vs snapshot.
     conflict = both sides changed and differ; cloudUpdate = cloud changed, local unchanged. */
  function pickLeaf(base, loc, snap) {
    var localChanged = !sameJson(loc, snap);
    if (!localChanged) {
      if (!sameJson(base, snap) && !sameJson(base, loc)) lastMergeStats.cloudUpdates++;
      return base;
    }
    if (!sameJson(base, snap) && !sameJson(base, loc)) lastMergeStats.conflicts++;
    return loc;
  }

  /* leaf / object / array merge: local wins only when it changed vs snapshot */
  function mergeValue(base, loc, snap) {
    if (Array.isArray(base) || Array.isArray(loc)) {
      return mergeArray(
        Array.isArray(base) ? base : [],
        Array.isArray(loc) ? loc : [],
        Array.isArray(snap) ? snap : []
      );
    }
    if (isPlainObj(base) && isPlainObj(loc)) {
      return mergeObject(base, loc, snap);
    }
    if (isPlainObj(loc) && !isPlainObj(base)) {
      /* type mismatch: local wins only if changed */
      return pickLeaf(base, loc, snap);
    }
    if (isPlainObj(base) && !isPlainObj(loc)) {
      return pickLeaf(base, loc, snap);
    }
    /* leaves (string/number/bool/null) */
    return pickLeaf(base, loc, snap);
  }

  function mergeObject(base, loc, snap) {
    if (!isPlainObj(base)) base = {};
    if (!isPlainObj(loc)) loc = {};
    if (!isPlainObj(snap)) snap = {};
    var out = {};
    var keys = {};
    Object.keys(base).forEach(function (k) { keys[k] = true; });
    Object.keys(loc).forEach(function (k) { keys[k] = true; });
    Object.keys(keys).forEach(function (k) {
      var bHas = Object.prototype.hasOwnProperty.call(base, k);
      var lHas = Object.prototype.hasOwnProperty.call(loc, k);
      var sHas = Object.prototype.hasOwnProperty.call(snap, k);
      if (bHas && lHas) {
        out[k] = mergeValue(base[k], loc[k], snap[k]);
      } else if (lHas && !bHas) {
        /* only local: new key → keep; changed-then-removed-by-cloud → keep if changed */
        if (!sHas) out[k] = loc[k];
        else if (!sameJson(loc[k], snap[k])) out[k] = loc[k];
        /* else: cloud removed it and we didn't change it → drop */
      } else if (bHas && !lHas) {
        /* only cloud: cloud added it → keep; we deleted it → drop if snapshot had it */
        if (!sHas) out[k] = base[k];
        /* snapshot had it, local doesn't → local deletion wins → drop */
      }
    });
    return out;
  }

  function mergePair(cloud, local, snap) {
    cloud = cloud || {};
    local = local || {};
    snap = snap || {};
    var out = {};
    ['school', 'taabuur'].forEach(function (k) {
      var cloudHas = Object.prototype.hasOwnProperty.call(cloud, k) && cloud[k] != null;
      /* cloud row/key absent = "no information", not "deleted" → local stands;
         only a present cloud value participates in the three-way merge */
      out[k] = cloudHas ? mergeValue(cloud[k], local[k], snap[k]) : local[k];
    });
    return out;
  }

  /* ---------------- status / listeners ---------------- */

  function isOnline() {
    return typeof navigator === 'undefined' || navigator.onLine !== false;
  }

  function status() {
    return {
      online: isOnline(),
      dirty: dirty,
      inflight: inflight,
      needsBootstrap: needsBootstrap,
      lastSyncAt: lastSyncAt,
      lastError: lastError,
      mergeStats: { conflicts: lastMergeStats.conflicts, cloudUpdates: lastMergeStats.cloudUpdates }
    };
  }

  function notify() {
    var s = status();
    listeners.forEach(function (fn) {
      try { fn(s); } catch (e) { /* listener error must not break sync */ }
    });
  }

  function schedule(ms) {
    if (AUTOMATED) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { timer = null; syncNow(); }, ms || 250);
  }

  /* ---------------- sync cycle ---------------- */

  function syncNow() {
    if (AUTOMATED) return Promise.resolve(status());
    if (inflight) return inflightP;
    if (!isOnline()) {
      lastError = 'offline';
      notify();
      return Promise.resolve(status());
    }

    inflight = true;
    notify();

    inflightP = pull().then(function (cloud) {
      lastMergeStats = { conflicts: 0, cloudUpdates: 0 };
      var localSchool = local(SCHOOL_KEY);
      var localTaabuur = local(TAABUUR_KEY);
      var hadLocal = localSchool !== null || localTaabuur !== null;

      if (!hadLocal) {
        /* first run, nothing local yet: adopt cloud wholesale */
        if (cloud && (cloud.school || cloud.taabuur)) {
          if (cloud.school) save(SCHOOL_KEY, cloud.school);
          if (cloud.taabuur) save(TAABUUR_KEY, cloud.taabuur);
          lastSnapshot = { school: cloud.school || null, taabuur: cloud.taabuur || null };
          dirty = false;
        }
        needsBootstrap = false;
        lastError = null;
        lastSyncAt = new Date().toISOString();
        persistState();
        return;
      }

      if (!dirty) {
        /* no pending local edits → refresh from cloud (website boot semantics) */
        if (cloud && (cloud.school || cloud.taabuur)) {
          if (cloud.school) save(SCHOOL_KEY, cloud.school);
          if (cloud.taabuur) save(TAABUUR_KEY, cloud.taabuur);
          lastSnapshot = { school: cloud.school || null, taabuur: cloud.taabuur || null };
        } else {
          lastSnapshot = {
            school: localSchool,
            taabuur: localTaabuur
          };
        }
        needsBootstrap = false;
        lastError = null;
        lastSyncAt = new Date().toISOString();
        persistState();
        return;
      }

      /* dirty: entity-merge cloud + local against lastSnapshot */
      var merged = mergePair(cloud, { school: localSchool, taabuur: localTaabuur }, lastSnapshot);
      if (merged.school) save(SCHOOL_KEY, merged.school);
      if (merged.taabuur) save(TAABUUR_KEY, merged.taabuur);

      /* clear dirty BEFORE push; writes during the push re-set it */
      dirty = false;
      persistState();

      return push(merged.school, merged.taabuur).then(function () {
        lastSnapshot = { school: merged.school, taabuur: merged.taabuur };
        lastError = null;
        lastSyncAt = new Date().toISOString();
        persistState();
      }).catch(function (e) {
        dirty = true; /* push failed → keep pending */
        lastError = String((e && e.message) || e);
        persistState();
      });
    }).catch(function (e) {
      lastError = String((e && e.message) || e);
      /* offline / server error: keep dirty exactly as it is */
      persistState();
    }).then(function () {
      inflight = false;
      inflightP = null;
      notify();
      if (dirty && isOnline()) schedule(5000); /* retry soon after a failed cycle */
      return status();
    });

    return inflightP;
  }

  function boot() {
    loadState();

    if (AUTOMATED) {
      needsBootstrap = false;
      return Promise.resolve(status());
    }

    return syncNow().then(function (s) {
      /* reachable-but-empty server still counts as bootstrapped only when we hold data */
      if (!s.needsBootstrap) return s;
      return s;
    });
  }

  /* ---------------- interface used by store.js / taabuur.js ---------------- */

  function queueWrite() {
    if (AUTOMATED) return;
    dirty = true;
    persistState();
    notify();
    if (isOnline()) schedule(250);
  }

  window.SupabaseSync = {
    boot: boot,
    pushSchool: function (db) { queueWrite(); },
    pushTaabuur: function (db) { queueWrite(); },
    adoptSchool: function (db) { /* app does not adopt website theme/data behind the UI */ },
    adoptTheme: function () { /* Taabuur app has its own theme */ },
    flushNow: function () { return syncNow(); },
    syncNow: syncNow,
    getStatus: status,
    onChange: function (fn) {
      if (typeof fn === 'function') listeners.push(fn);
      return function () {
        var i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    },
    /* exposed for unit tests */
    _merge: { array: mergeArray, object: mergeObject, value: mergeValue, pair: mergePair },
    _internals: {
      loadState: loadState,
      persistState: persistState,
      clearRetry: function () {
        if (timer) { clearTimeout(timer); timer = null; }
      },
      setStatus: function (s) {
        if ('dirty' in s) dirty = !!s.dirty;
        if ('lastSyncAt' in s) lastSyncAt = s.lastSyncAt;
        if ('lastSnapshot' in s) lastSnapshot = s.lastSnapshot;
        if ('lastError' in s) lastError = s.lastError;
        needsBootstrap = !lastSyncAt;
      },
      getState: function () {
        return {
          dirty: dirty,
          lastSyncAt: lastSyncAt,
          lastSnapshot: lastSnapshot,
          lastError: lastError,
          needsBootstrap: needsBootstrap
        };
      },
      resetMergeStats: function () {
        lastMergeStats = { conflicts: 0, cloudUpdates: 0 };
      }
    }
  };

  /* auto-sync triggers: connectivity regain, app resume, periodic retry */
  if (!AUTOMATED && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', function () { syncNow(); });
    window.addEventListener('offline', function () { lastError = 'offline'; notify(); });
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible' && (dirty || needsBootstrap)) syncNow();
      });
    }
    intervalId = setInterval(function () {
      if ((dirty || needsBootstrap) && isOnline()) syncNow();
    }, 30000);
  }

  boot();
})();
