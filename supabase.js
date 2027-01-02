(function () {
  'use strict';

  var SUPABASE_URL = 'https://jotmokrlfagimoaucmts.supabase.co';
  var RPC_URL = SUPABASE_URL + '/rest/v1/rpc/';
  var KEY = 'sb_publishable_77FwKoBrvWGwp3b4oh4MKQ_c_uflvck';
  var SCHOOL_KEY = 'gallayr_school_db_v1';
  var TAABUUR_KEY = 'gallayr_taabuur_db_v1';
  var CLOUD_SESSION_KEY = 'gallayr_cloud_session_v1';
  var CLOUD_CREDS_KEY = 'gallayr_cloud_creds_v1';
  var SYNC_KEY = 'gallayr_site_sync_v1';
  var BASE_KEY = 'gallayr_sync_base_v1';
  var PUBLIC_THEME_KEY = 'gallayr_public_theme_v1';
  var PROFILE_KEY = 'gallayr_profile_sync_v1';
  var APP_VERSION = '2.0';
  var DEVICE_KEY = 'gallayr_device_id_v1';
  var PING_KEY = 'gallayr_app_ping_v1';

  window.SITE_BASE = '/';
  try {
    window.SITE_BASE = new URL(document.currentScript.src).pathname.replace(/[^/]*$/, '');
  } catch (e) { /* root base */ }

  var AUTOMATED = typeof navigator !== 'undefined' && navigator.webdriver === true;
  var cache = { school: null, taabuur: null };
  var booting = true;
  var timer = null;
  var inflight = false;
  var dirty = false;
  var dirtySchool = false;
  var dirtyTaabuur = false;
  var writeGen = 0;

  /* Offline resilience (APK): bounded network calls, backoff retries, and
     automatic flush when the connection comes back. The cloud protocol,
     keys, merge rules and tombstones are unchanged. */
  var retryTimer = null;
  var retryDelay = 2000;
  var RETRY_MIN = 2000;
  var RETRY_MAX = 30000;
  var FETCH_TIMEOUT = 12000;
  var themePollBusy = false;

  function networkUp() {
    return typeof navigator === 'undefined' || navigator.onLine !== false;
  }

  function timedFetch(url, opts) {
    opts = opts || {};
    if (typeof AbortController === 'undefined') return fetch(url, opts);
    var ctrl = new AbortController();
    var abortTimer = setTimeout(function () {
      try { ctrl.abort(); } catch (e) { /* already settled */ }
    }, FETCH_TIMEOUT);
    opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (res) {
      clearTimeout(abortTimer);
      return res;
    }, function (err) {
      clearTimeout(abortTimer);
      throw err;
    });
  }

  function clearRetry() {
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  }

  function scheduleRetry() {
    if (AUTOMATED || retryTimer) return;
    var delay = retryDelay;
    retryDelay = Math.min(retryDelay * 2, RETRY_MAX);
    retryTimer = setTimeout(function () {
      retryTimer = null;
      if (booting || AUTOMATED || !(dirtySchool || dirtyTaabuur)) return;
      flush();
    }, delay);
  }

  function syncDirty() {
    dirty = dirtySchool || dirtyTaabuur;
  }

  function loadSyncState() {
    try {
      var raw = localStorage.getItem(SYNC_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (s && s.v === 1) {
        if (typeof s.dirtySchool === 'boolean' || typeof s.dirtyTaabuur === 'boolean') {
          dirtySchool = !!s.dirtySchool;
          dirtyTaabuur = !!s.dirtyTaabuur;
        } else {
          dirtySchool = !!s.dirty;
          dirtyTaabuur = !!s.dirty;
        }
        syncDirty();
        writeGen = s.writeGen || 0;
      }
    } catch (e) { /* ignore */ }
  }

  function persistSyncState() {
    try {
      syncDirty();
      localStorage.setItem(SYNC_KEY, JSON.stringify({
        v: 1,
        dirty: dirty,
        dirtySchool: dirtySchool,
        dirtyTaabuur: dirtyTaabuur,
        writeGen: writeGen
      }));
    } catch (e) { /* ignore */ }
  }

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

  function local(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* ignore storage failures */ }
  }

  function remove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  /* All cloud access goes through server-side RPCs. The publishable key alone
     cannot read or write any table; a real admin/teacher/parent login is
     exchanged for a session token (kept on this device until logout). */
  function rpc(name, payload, opts) {
    opts = opts || {};
    return timedFetch(RPC_URL + name, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(payload || {}),
      cache: 'no-store',
      keepalive: !!opts.keepalive
    }).then(function (res) {
      if (!res.ok) {
        var err = new Error(name + ' failed: ' + res.status);
        err.status = res.status;
        throw err;
      }
      return res.json();
    });
  }

  function saveCloudSession(res) {
    save(CLOUD_SESSION_KEY, {
      token: res.token,
      role: res.role,
      id: res.id,
      name: res.name,
      children: res.children || null,
      expiresAt: res.expiresAt || null,
      at: Date.now()
    });
  }

  function sessionValid(s) {
    if (!s || !s.token) return false;
    if (s.expiresAt) {
      var t = Date.parse(s.expiresAt);
      if (isFinite(t) && t <= Date.now()) return false;
    }
    return true;
  }

  var sessionInflight = null;

  /* Returns a valid cloud session. If the device logged in while offline,
     the pending login is exchanged for a token as soon as Internet returns. */
  function ensureCloudSession() {
    var s = local(CLOUD_SESSION_KEY);
    if (sessionValid(s)) return Promise.resolve(s);
    var creds = local(CLOUD_CREDS_KEY);
    if (!creds || !creds.role || creds.identifier == null || creds.password == null) {
      var noSess = new Error('no cloud session');
      noSess.permanent = true;
      return Promise.reject(noSess);
    }
    if (sessionInflight) return sessionInflight;
    sessionInflight = rpc('app_login', {
      p_role: creds.role,
      p_identifier: String(creds.identifier),
      p_password: String(creds.password)
    }).then(function (res) {
      sessionInflight = null;
      if (res && res.ok && res.token) {
        saveCloudSession(res);
        remove(CLOUD_CREDS_KEY);
        pingApp(true);
        return local(CLOUD_SESSION_KEY);
      }
      if (res && res.ok === false) remove(CLOUD_CREDS_KEY);
      var err = new Error('cloud login failed: ' + ((res && res.error) || 'unknown'));
      err.permanent = true;
      throw err;
    }, function (err) {
      sessionInflight = null;
      throw err;
    });
    return sessionInflight;
  }

  function cloudLogin(role, identifier, password) {
    save(CLOUD_CREDS_KEY, {
      role: role,
      identifier: String(identifier || ''),
      password: String(password || ''),
      at: Date.now()
    });
    return rpc('app_login', {
      p_role: role,
      p_identifier: String(identifier || ''),
      p_password: String(password || '')
    }).then(function (res) {
      if (res && res.ok && res.token) {
        saveCloudSession(res);
        remove(CLOUD_CREDS_KEY);
        pingApp(true);
        wakeSync();
        return true;
      }
      if (res && res.ok === false) remove(CLOUD_CREDS_KEY);
      return false;
    }, function () {
      /* Offline: pending login stays on the device and is exchanged for a
         token automatically once the connection is back. */
      return false;
    });
  }

  function cloudLogout() {
    var s = local(CLOUD_SESSION_KEY);
    remove(CLOUD_SESSION_KEY);
    remove(CLOUD_CREDS_KEY);
    if (s && s.token) {
      try {
        rpc('app_logout', { p_token: s.token }, { keepalive: true }).catch(function () {});
      } catch (e) { /* ignore */ }
    }
  }

  /* Android app install/usage ping (tracking only; never affects sync).
     Runs only inside the Android WebView (where AndroidBridge exists) and
     at most once per 30 minutes, plus once after login to attach the user. */
  function isAppShell() {
    return !!(typeof window !== 'undefined' && window.AndroidBridge &&
      typeof window.AndroidBridge.saveFile === 'function');
  }

  function appDeviceId() {
    var id = local(DEVICE_KEY);
    if (typeof id === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(id)) return id;
    id = '';
    try {
      if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') {
        id = 'ga-' + crypto.randomUUID();
      }
    } catch (e) { id = ''; }
    if (!id) {
      id = 'ga-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12) +
        Math.random().toString(36).slice(2, 8);
    }
    id = String(id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    if (id.length < 8) id = 'ga-device-' + Math.random().toString(36).slice(2, 12);
    save(DEVICE_KEY, id);
    return id;
  }

  var pingBusy = false;
  function pingApp(force) {
    if (AUTOMATED || !isAppShell() || pingBusy || !networkUp()) return;
    var id = appDeviceId();
    if (!id) return;
    var last = local(PING_KEY);
    var now = Date.now();
    var lastAt = last && isFinite(Number(last.at)) ? Number(last.at) : 0;
    var lastVer = last ? String(last.version || '') : '';
    if (!force && lastAt && now - lastAt < 30 * 60 * 1000 && lastVer === APP_VERSION) return;
    pingBusy = true;
    var sess = local(CLOUD_SESSION_KEY);
    var token = sessionValid(sess) ? sess.token : null;
    rpc('app_ping', {
      p_device: id,
      p_version: APP_VERSION,
      p_platform: 'android',
      p_token: token
    }).then(function (res) {
      pingBusy = false;
      if (res && res.ok === true) save(PING_KEY, { at: now, version: APP_VERSION });
    }, function () {
      pingBusy = false;
    });
  }

  /* The server rejected our stored token (expired/revoked): drop it and
     send the user through the login form once so a fresh cloud session is
     created. Offline failures never reach here, so offline use is unaffected. */
  var authLostBusy = false;
  function handleAuthLost() {
    remove(CLOUD_SESSION_KEY);
    if (local(CLOUD_CREDS_KEY)) return;
    if (authLostBusy) return;
    authLostBusy = true;
    try {
      if (window.School && window.School.clearSession) window.School.clearSession();
      if (window.UI && window.UI.redirect) window.UI.redirect('/login/');
      else if (window.location) window.location.href = (window.SITE_BASE || '/') + 'login/';
    } catch (e) { /* ignore */ }
    setTimeout(function () { authLostBusy = false; }, 3000);
  }

  function pull() {
    return ensureCloudSession().then(function (s) {
      return rpc('app_pull', { p_token: s.token });
    }).then(function (res) {
      if (res && res.ok === true) return res.state || null;
      if (res && res.error === 'unauthorized') {
        remove(CLOUD_SESSION_KEY);
        var creds = local(CLOUD_CREDS_KEY);
        if (creds) {
          return ensureCloudSession().then(function (s2) {
            return rpc('app_pull', { p_token: s2.token });
          }).then(function (res2) {
            if (res2 && res2.ok === true) return res2.state || null;
            var e2 = new Error('Supabase read failed: ' + ((res2 && res2.error) || 'unknown'));
            e2.permanent = !!(res2 && (res2.error === 'unauthorized' || res2.error === 'forbidden'));
            if (res2 && res2.error === 'unauthorized') handleAuthLost();
            throw e2;
          });
        }
        handleAuthLost();
      }
      var err = new Error('Supabase read failed: ' + ((res && res.error) || 'unknown'));
      err.permanent = !!(res && (res.error === 'unauthorized' || res.error === 'forbidden'));
      throw err;
    });
  }

  /* ---------------- document helpers & conflict-free merge ---------------- */

  function isObj(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function clone(v) {
    if (v === undefined) return undefined;
    return JSON.parse(JSON.stringify(v));
  }

  function same(a, b) {
    if (a === b) return true;
    if (a === undefined || b === undefined) return false;
    if (a === null || b === null) return false;
    if (typeof a !== 'object' || typeof b !== 'object') return false;
    return JSON.stringify(a) === JSON.stringify(b);
  }

  function docAt(obj) {
    if (!obj || typeof obj !== 'object') return 0;
    var t = obj.updatedAt;
    if (typeof t === 'number' && isFinite(t) && t > 0) return t;
    if (typeof t === 'string' && t) {
      var p = Date.parse(t);
      if (isFinite(p)) return p;
    }
    return 0;
  }

  function recAt(rec) {
    if (!isObj(rec)) return 0;
    var t = docAt({ updatedAt: rec.updatedAt });
    if (!t) t = docAt({ updatedAt: rec.submittedAt });
    return t;
  }

  function themeAt(doc) {
    if (!isObj(doc)) return 0;
    var t = docAt({ updatedAt: doc.themeUpdatedAt });
    return t || docAt(doc);
  }

  function attKeyOf(rec) {
    if (!isObj(rec)) return '';
    if (rec.key) return String(rec.key);
    return String(rec.studentId == null ? '' : rec.studentId) + '|' +
      String(rec.date == null ? '' : rec.date);
  }

  function tombKey(g) {
    if (!isObj(g)) return '';
    if (g.key) return String(g.key);
    if (g.studentId != null || g.date != null) {
      return String(g.studentId == null ? '' : g.studentId) + '|' +
        String(g.date == null ? '' : g.date);
    }
    return g.id != null ? String(g.id) : '';
  }

  function entityKey(o) {
    if (!isObj(o)) return null;
    if (o.id != null && o.id !== '') return 'id:' + o.id;
    if (isObj(o.season) && o.season.id != null) return 'season:' + o.season.id;
    if (isObj(o.round) && o.round.id != null) return 'round:' + o.round.id;
    if (o.roundId != null && o.criterionId != null && o.classId != null) {
      return 'rcc:' + o.roundId + '|' + o.classId + '|' + o.criterionId;
    }
    if (o.roundId != null && o.criterionId != null) return 'rcr:' + o.roundId + '|' + o.criterionId;
    if (o.roundId != null && o.studentId != null) return 'rs:' + o.roundId + '|' + o.studentId;
    if (o.roundId != null && o.classId != null) return 'rcl:' + o.roundId + '|' + o.classId;
    if (o.studentId != null && o.date != null) return 'sd:' + o.studentId + '|' + o.date;
    if (o.studentId != null) return 's:' + o.studentId;
    if (o.date != null && o.className != null) return 'dc:' + o.date + '|' + o.className;
    if (o.key != null) return 'k:' + o.key;
    return null;
  }

  function keyedish(arr) {
    if (!Array.isArray(arr)) return false;
    for (var i = 0; i < arr.length; i++) {
      if (!isObj(arr[i]) || !entityKey(arr[i])) return false;
    }
    return true;
  }

  function entityTime(e) {
    if (!isObj(e)) return 0;
    var fields = ['updatedAt', 'at', 'submittedAt', 'createdAt', 'selectedAt', 'designatedAt'];
    for (var i = 0; i < fields.length; i++) {
      var t = docAt({ updatedAt: e[fields[i]] });
      if (t) return t;
    }
    return 0;
  }

  function pickEntity(b, l, c, ctx) {
    var lCh = !same(l, b);
    var cCh = !same(c, b);
    if (!lCh && !cCh) return l !== undefined ? l : c;
    if (lCh && !cCh) return l;
    if (!lCh && cCh) return c;
    if (same(l, c)) return l;
    if (l === undefined && c === undefined) return undefined;
    if (l === undefined) {
      var ct = entityTime(c);
      if (ct && ct > ctx.localTs) return c;
      if (!ct && ctx.cloudTs > ctx.localTs) return c;
      return undefined;
    }
    if (c === undefined) {
      var lt = entityTime(l);
      if (lt && lt > ctx.cloudTs) return l;
      if (!lt && ctx.localTs > ctx.cloudTs) return l;
      return undefined;
    }
    var lT = entityTime(l);
    var cT = entityTime(c);
    if (lT || cT) {
      if (lT === cT) return ctx.localTs > ctx.cloudTs ? l : c;
      return lT > cT ? l : c;
    }
    if (ctx.localTs === ctx.cloudTs) return c;
    return ctx.localTs > ctx.cloudTs ? l : c;
  }

  function mergeEntityArrays(baseArr, localArr, cloudArr, ctx) {
    var bm = Object.create(null);
    var lm = Object.create(null);
    var cm = Object.create(null);
    var order = Object.create(null);
    function fill(arr, map) {
      if (!Array.isArray(arr)) return;
      arr.forEach(function (e) {
        var k = entityKey(e);
        if (k) map[k] = e;
      });
    }
    fill(baseArr, bm);
    fill(localArr, lm);
    fill(cloudArr, cm);
    (cloudArr || []).forEach(function (e) { var k = entityKey(e); if (k) order[k] = true; });
    (localArr || []).forEach(function (e) { var k = entityKey(e); if (k) order[k] = true; });
    Object.keys(bm).forEach(function (k) { order[k] = true; });
    var out = [];
    Object.keys(order).forEach(function (k) {
      var chosen = pickEntity(bm[k], lm[k], cm[k], ctx);
      if (chosen !== undefined) out.push(clone(chosen));
    });
    return out;
  }

  /* Three-way merge: base = last synced snapshot (or null for union mode).
     Unchanged side adopts the other; concurrent edits merge recursively;
     keyed entity arrays merge per record; primitive arrays union. */
  function mergeValue(base, local, cloud, ctx) {
    if (same(local, base)) return clone(cloud);
    if (same(cloud, base)) return clone(local);
    if (same(local, cloud)) return clone(local);
    if (isObj(local) && isObj(cloud)) {
      var b = isObj(base) ? base : {};
      var out = {};
      var keys = Object.create(null);
      Object.keys(b).forEach(function (k) { keys[k] = true; });
      Object.keys(local).forEach(function (k) { keys[k] = true; });
      Object.keys(cloud).forEach(function (k) { keys[k] = true; });
      Object.keys(keys).forEach(function (k) {
        var v = mergeValue(b[k], local[k], cloud[k], ctx);
        if (v !== undefined) out[k] = v;
      });
      return out;
    }
    if (Array.isArray(local) && Array.isArray(cloud)) {
      var baseKeyed = base === null || base === undefined || (Array.isArray(base) && keyedish(base));
      if (baseKeyed && keyedish(local) && keyedish(cloud)) {
        var baseArr = Array.isArray(base) ? base : null;
        return mergeEntityArrays(baseArr, local, cloud, ctx);
      }
      var allObjects = local.every(isObj) && cloud.every(isObj);
      if (!allObjects) {
        var seen = Object.create(null);
        var res = [];
        var combine = function (arr) {
          arr.forEach(function (v) {
            var s = JSON.stringify(v);
            if (!seen[s]) { seen[s] = true; res.push(clone(v)); }
          });
        };
        combine(cloud);
        combine(local);
        return res;
      }
      return clone(ctx.localTs > ctx.cloudTs ? local : cloud);
    }
    if (ctx.localTs > ctx.cloudTs) return clone(local);
    if (ctx.cloudTs > ctx.localTs) return clone(cloud);
    return clone(cloud);
  }

  function mergeTheme(base, local, cloud, localTs, cloudTs) {
    var lTheme = isObj(local) ? local.theme : null;
    var cTheme = isObj(cloud) ? cloud.theme : null;
    var bTheme = isObj(base) ? base.theme : null;
    var cAt = themeAt(cloud);
    var lAt = themeAt(local);
    if (cTheme == null) return { theme: lTheme || null, themeUpdatedAt: lAt || 0 };
    if (lTheme == null) return { theme: cTheme, themeUpdatedAt: cAt || 0 };
    if (same(lTheme, cTheme)) return { theme: cTheme, themeUpdatedAt: cAt || lAt || 0 };
    /* No base snapshot yet (legacy device): newest timestamp decides, cloud on tie. */
    if (bTheme == null) {
      if ((lAt || localTs || 0) > (cAt || cloudTs || 0)) {
        return { theme: lTheme, themeUpdatedAt: lAt || localTs || 0 };
      }
      return { theme: cTheme, themeUpdatedAt: cAt || 0 };
    }
    var localChanged = !same(lTheme, bTheme);
    var cloudChanged = !same(cTheme, bTheme);
    if (!localChanged) return { theme: cTheme, themeUpdatedAt: cAt || 0 };
    if (!cloudChanged) return { theme: lTheme, themeUpdatedAt: lAt || localTs || 0 };
    /* Both sides changed the theme: the cloud/website value is authoritative. */
    return { theme: cTheme, themeUpdatedAt: cAt || 0 };
  }

  function collectAttTombstones(docs) {
    var map = Object.create(null);
    docs.forEach(function (doc) {
      if (!isObj(doc) || !Array.isArray(doc.attGone)) return;
      doc.attGone.forEach(function (g) {
        if (!isObj(g)) return;
        var k = tombKey(g);
        if (!k) return;
        var at = docAt({ updatedAt: g.at });
        if (!at) at = docAt({ updatedAt: g.updatedAt });
        if (!map[k] || at > map[k].at) {
          map[k] = {
            key: k,
            id: g.id,
            studentId: g.studentId,
            date: g.date,
            at: at
          };
        }
      });
    });
    return map;
  }

  /* Attendance: per student+date, the record with the latest timestamp wins.
     Deletions are timestamped tombstones, so a newer edit can still win. */
  function mergeAttendance(baseDoc, localDoc, cloudDoc, ctx) {
    var baseArr = isObj(baseDoc) && Array.isArray(baseDoc.attendance) ? baseDoc.attendance : null;
    var localArr = isObj(localDoc) && Array.isArray(localDoc.attendance) ? localDoc.attendance : [];
    var cloudArr = isObj(cloudDoc) && Array.isArray(cloudDoc.attendance) ? cloudDoc.attendance : [];
    var tombs = collectAttTombstones([baseDoc, localDoc, cloudDoc]);
    var bm = Object.create(null);
    var lm = Object.create(null);
    var cm = Object.create(null);
    var order = Object.create(null);

    function fill(arr, map) {
      if (!Array.isArray(arr)) return;
      arr.forEach(function (r) {
        if (!isObj(r)) return;
        var k = attKeyOf(r);
        if (!k || k === '|') return;
        var rec = clone(r);
        var t = recAt(rec);
        if (t && rec.updatedAt == null) rec.updatedAt = t;
        map[k] = { rec: rec, ts: t || 0 };
        order[k] = true;
      });
    }
    fill(baseArr, bm);
    fill(localArr, lm);
    fill(cloudArr, cm);

    function pickAtt(k) {
      var bEnt = bm[k];
      var lEnt = lm[k];
      var cEnt = cm[k];
      var b = bEnt && bEnt.rec;
      var l = lEnt && lEnt.rec;
      var c = cEnt && cEnt.rec;
      var lCh = !same(l, b);
      var cCh = !same(c, b);
      if (!lCh && !cCh) return l !== undefined ? l : c;
      if (lCh && !cCh) return l;
      if (!lCh && cCh) return c;
      if (same(l, c)) return l;
      if (l === undefined && c === undefined) return undefined;
      if (l === undefined) {
        var ct = (cEnt && cEnt.ts) || ctx.cloudTs;
        return ct > ctx.localTs ? c : undefined;
      }
      if (c === undefined) {
        var lt = (lEnt && lEnt.ts) || ctx.localTs;
        return lt > ctx.cloudTs ? l : undefined;
      }
      var lT = (lEnt && lEnt.ts) || ctx.localTs;
      var cT = (cEnt && cEnt.ts) || ctx.cloudTs;
      if (lT !== cT) return lT > cT ? l : c;
      return ctx.localTs > ctx.cloudTs ? l : c;
    }

    var outAtt = [];
    Object.keys(order).forEach(function (k) {
      var picked = pickAtt(k);
      if (!picked) {
        if (!tombs[k]) {
          var src = bm[k] || lm[k] || cm[k];
          var at = 0;
          if (lm[k] === undefined && cm[k]) at = ctx.localTs;
          else if (cm[k] === undefined && lm[k]) at = ctx.cloudTs;
          else if (bm[k] && !lm[k] && !cm[k]) at = Math.max(ctx.localTs, ctx.cloudTs);
          if (at && src) {
            tombs[k] = {
              key: k,
              id: src.rec.id,
              studentId: src.rec.studentId,
              date: src.rec.date,
              at: at
            };
          }
        }
        return;
      }
      var rec = clone(picked);
      var ts = recAt(rec) || 0;
      if (!rec.updatedAt && ts) rec.updatedAt = ts;
      var tomb = tombs[k];
      if (tomb) {
        if (tomb.at && tomb.at >= ts) return;
        delete tombs[k];
      }
      outAtt.push(rec);
    });

    var goneList = Object.keys(tombs).map(function (k) { return tombs[k]; });
    goneList.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    return { attendance: outAtt, attGone: goneList };
  }

  function mergeSchool(base, local, cloud) {
    if (!local && !cloud) return clone(base);
    if (!local) return clone(cloud);
    if (!cloud) return clone(local);
    var ctx = {
      localTs: docAt(local),
      cloudTs: docAt(cloud),
      baseTs: docAt(base)
    };
    function strip(d) {
      if (!isObj(d)) return d;
      var c = clone(d);
      delete c.theme;
      delete c.themeUpdatedAt;
      delete c.attendance;
      delete c.attGone;
      return c;
    }
    var generic = mergeValue(strip(base), strip(local), strip(cloud), ctx);
    var out = isObj(generic) ? generic : clone(cloud);
    var th = mergeTheme(base, local, cloud, ctx.localTs, ctx.cloudTs);
    out.theme = th.theme;
    out.themeUpdatedAt = th.themeUpdatedAt;
    var att = mergeAttendance(base, local, cloud, ctx);
    out.attendance = att.attendance;
    out.attGone = att.attGone;
    /* admin password keeps its own passwordAt guard */
    if (isObj(out.admin) && isObj(local.admin) && isObj(cloud.admin) &&
        local.admin.password != null && cloud.admin.password != null &&
        local.admin.password !== cloud.admin.password) {
      var lp = local.admin.passwordAt || 0;
      var cp = cloud.admin.passwordAt || 0;
      if (lp > cp) {
        out.admin.password = local.admin.password;
        if (local.admin.passwordAt) out.admin.passwordAt = local.admin.passwordAt;
      } else if (cp > lp) {
        out.admin.password = cloud.admin.password;
        if (cloud.admin.passwordAt) out.admin.passwordAt = cloud.admin.passwordAt;
      }
    }
    out.updatedAt = Math.max(ctx.localTs, ctx.cloudTs, ctx.baseTs || 0);
    if (Array.isArray(out.gone)) applyGone(out);
    return out;
  }

  function mergeTaabuur(base, local, cloud) {
    if (!local && !cloud) return clone(base);
    if (!local) return clone(cloud);
    if (!cloud) return clone(local);
    var ctx = {
      localTs: docAt(local),
      cloudTs: docAt(cloud),
      baseTs: docAt(base)
    };
    var out = mergeValue(base, local, cloud, ctx);
    if (!isObj(out)) out = clone(cloud);
    out.updatedAt = Math.max(ctx.localTs, ctx.cloudTs, ctx.baseTs || 0);
    return applyGone(out);
  }

  /* --- tombstones: permanent deletes must not resurrect on push --- */
  function collectGoneIds(doc) {
    var s = Object.create(null);
    if (doc && Array.isArray(doc.gone)) {
      doc.gone.forEach(function (id) {
        if (id != null && id !== '') s[String(id)] = true;
      });
    }
    return s;
  }

  function entityGone(e, gone) {
    if (!e || typeof e !== 'object') return false;
    if (e.id != null && gone[String(e.id)]) return true;
    if (e.roundId != null && gone[String(e.roundId)]) return true;
    if (e.seasonId != null && gone[String(e.seasonId)]) return true;
    if (e.studentId != null && gone[String(e.studentId)]) return true;
    if (e.teacherId != null && gone[String(e.teacherId)]) return true;
    return false;
  }

  function applyGone(doc) {
    if (!doc || typeof doc !== 'object') return doc;
    if (!Array.isArray(doc.gone)) return doc;
    var gone = collectGoneIds(doc);
    if (!Object.keys(gone).length) return doc;
    Object.keys(doc).forEach(function (key) {
      if (key === 'gone' || key === 'audit' || key === 'trash' ||
          key === 'counters' || key === 'teacherPerms') return;
      var v = doc[key];
      if (Array.isArray(v)) {
        doc[key] = v.filter(function (e) { return !entityGone(e, gone); });
      }
    });
    if (Array.isArray(doc.trash)) {
      doc.trash = doc.trash.filter(function (entry) {
        if (entry && entry.season && entry.season.id != null && gone[String(entry.season.id)]) return false;
        if (entry && entry.round && entry.round.id != null && gone[String(entry.round.id)]) return false;
        return true;
      });
    }
    return doc;
  }

  /* ---------------- base snapshot (last synced cloud state) ---------------- */

  function loadBase() {
    try {
      var raw = localStorage.getItem(BASE_KEY);
      if (!raw) return null;
      var b = JSON.parse(raw);
      if (b && b.v === 1 && isObj(b.school)) return b;
    } catch (e) { /* ignore */ }
    return null;
  }

  function saveBase(state) {
    if (!state || !isObj(state.school)) return;
    try {
      localStorage.setItem(BASE_KEY, JSON.stringify({
        v: 1,
        school: clone(state.school),
        taabuur: state.taabuur == null ? null : clone(state.taabuur),
        at: Date.now()
      }));
    } catch (e) { /* ignore quota */ }
  }

  function applyThemeToPage(theme) {
    if (theme && window.School && window.School.applyTheme) {
      try { window.School.applyTheme(theme); } catch (e) { /* ignore */ }
    }
  }

  function loadKnownProfileAt() {
    try {
      var raw = localStorage.getItem(PROFILE_KEY);
      var n = raw ? Number(JSON.parse(raw)) : 0;
      return isFinite(n) ? n : 0;
    } catch (e) { return 0; }
  }

  function saveKnownProfileAt(v) {
    var n = docAt({ updatedAt: v });
    if (!n) return;
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(n)); } catch (e) { /* ignore */ }
  }

  function emitProfileChanged() {
    try {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' &&
          typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('gallayr-profile'));
      }
    } catch (e) { /* ignore */ }
  }

  function refreshStateFromCloud() {
    if (booting || inflight || dirtySchool || dirtyTaabuur) return;
    pull().then(function (state) {
      if (!state || !isObj(state.school) || dirtySchool || dirtyTaabuur) return;
      adoptServerState(state);
    }).catch(function () { /* offline or transient */ });
  }

  function adoptServerState(state) {
    if (!state || !isObj(state.school)) return;
    cache.school = state.school;
    save(SCHOOL_KEY, state.school);
    if (state.taabuur != null) {
      cache.taabuur = state.taabuur;
      save(TAABUUR_KEY, state.taabuur);
    }
    saveBase(state);
    saveKnownProfileAt(state.profileUpdatedAt);
    applyThemeToPage(state.school.theme);
    emitProfileChanged();
  }

  /* ---------------- push / pull sync ---------------- */

  function flush() {
    if (booting || AUTOMATED || inflight || !(dirtySchool || dirtyTaabuur)) return;
    inflight = true;
    var genAtStart = writeGen;
    var doneOk = false;
    var permanentFailure = false;
    var attempt = 0;

    function clearIfCurrent() {
      if (writeGen === genAtStart) {
        dirtySchool = false;
        dirtyTaabuur = false;
        syncDirty();
        persistSyncState();
      }
    }

    function step() {
      attempt++;
      var localSchool = cache.school || local(SCHOOL_KEY);
      var localTaabuur = cache.taabuur || local(TAABUUR_KEY);
      var oldBase = loadBase();
      return pull().then(function (state) {
        var cloudSchool = state && isObj(state.school) ? state.school : null;
        var cloudTaabuur = state && state.taabuur != null ? state.taabuur : null;
        var baseSchool = oldBase ? oldBase.school : null;
        var baseTaabuur = oldBase ? oldBase.taabuur : null;

        var schoolPending = !!localSchool &&
          (dirtySchool || !cloudSchool || docAt(localSchool) > docAt(cloudSchool));
        var taabuurPending = !!localTaabuur &&
          (dirtyTaabuur || !cloudTaabuur || docAt(localTaabuur) > docAt(cloudTaabuur));

        var mergedSchool = cloudSchool;
        var needSchool = false;
        if (localSchool && schoolPending) {
          mergedSchool = mergeSchool(baseSchool, localSchool, cloudSchool);
          needSchool = !cloudSchool || !same(mergedSchool, cloudSchool);
        } else if (localSchool && !cloudSchool) {
          mergedSchool = localSchool;
          needSchool = true;
        }

        var mergedTaabuur = cloudTaabuur != null ? cloudTaabuur : localTaabuur;
        var needTaabuur = false;
        if (localTaabuur && taabuurPending) {
          mergedTaabuur = mergeTaabuur(baseTaabuur, localTaabuur, cloudTaabuur);
          needTaabuur = cloudTaabuur == null || !same(mergedTaabuur, cloudTaabuur);
        } else if (localTaabuur && cloudTaabuur == null) {
          mergedTaabuur = localTaabuur;
          needTaabuur = true;
        }

        /* Keep merged data visible & stored even while offline. */
        if (mergedSchool) {
          cache.school = mergedSchool;
          save(SCHOOL_KEY, mergedSchool);
          applyThemeToPage(mergedSchool.theme);
        }
        if (mergedTaabuur) {
          cache.taabuur = mergedTaabuur;
          save(TAABUUR_KEY, mergedTaabuur);
        }

        if (!needSchool && !needTaabuur) {
          if (cloudSchool) {
            adoptServerState({ school: cloudSchool, taabuur: cloudTaabuur });
          } else {
            saveBase({ school: mergedSchool, taabuur: mergedTaabuur });
          }
          clearIfCurrent();
          doneOk = true;
          return;
        }

        return ensureCloudSession().then(function (s) {
          var args = { p_token: s.token };
          if (needSchool && mergedSchool) {
            var schoolPayload = clone(mergedSchool);
            var mergedAtt = Array.isArray(schoolPayload.attendance) ? schoolPayload.attendance : [];
            var mergedAttGone = Array.isArray(schoolPayload.attGone) ? schoolPayload.attGone : [];
            delete schoolPayload.attendance;
            delete schoolPayload.attGone;
            delete schoolPayload.theme;
            delete schoolPayload.themeUpdatedAt;
            args.p_school = schoolPayload;
            args.p_attendance = mergedAtt;
            args.p_att_gone = mergedAttGone;
            var cloudThemeAt = themeAt(cloudSchool);
            var mergedThemeAt = themeAt(mergedSchool);
            /* Only an actually changed theme reaches here (the merge keeps the
               cloud/website theme whenever both sides differ). Bump past the
               cloud timestamp so legacy timestamp-less edits are accepted. */
            if (s.role === 'admin' && mergedSchool.theme &&
                !same(mergedSchool.theme, cloudSchool ? cloudSchool.theme : null)) {
              args.p_theme = mergedSchool.theme;
              args.p_theme_at = Math.max(mergedThemeAt || 0, cloudThemeAt + 1);
            }
          }
          if (needTaabuur && mergedTaabuur) args.p_taabuur = clone(mergedTaabuur);
          var payloadSize = JSON.stringify(args).length;
          return rpc('app_push', args, { keepalive: payloadSize < 60000 }).then(function (res) {
            if (!res || res.ok !== true) {
              var err = new Error('Supabase write failed: ' + ((res && res.error) || 'unknown'));
              if (res && res.error === 'unauthorized') handleAuthLost();
              err.permanent = !!(res && (res.error === 'forbidden' || res.error === 'unauthorized'));
              throw err;
            }
            var outState = res.state && isObj(res.state.school) ? res.state : null;
            if (outState && (res.schoolStale || res.taabuurStale) && attempt < 3) {
              /* Another device pushed a newer document in between: merge again
                 against the authoritative state and push both in one go. */
              return step();
            }
            if (outState && writeGen === genAtStart) {
              adoptServerState(outState);
              dirtySchool = false;
              dirtyTaabuur = false;
              syncDirty();
              persistSyncState();
            } else if (outState) {
              /* newer local edits happened during the push; keep them dirty */
              saveBase(outState);
            } else {
              saveBase({ school: mergedSchool, taabuur: mergedTaabuur });
              clearIfCurrent();
            }
            doneOk = true;
          });
        });
      });
    }

    step().catch(function (err) {
      /* Offline or transient failure: keep the pending flag in localStorage
         and retry with backoff; an online event / native network callback
         also calls wakeSync() for an immediate flush. A permission refusal
         (logged out, parent token) waits instead for the next login/edit. */
      syncDirty();
      persistSyncState();
      if (err && err.permanent) {
        permanentFailure = true;
        return;
      }
      scheduleRetry();
    }).then(function () {
      inflight = false;
      if (doneOk) {
        retryDelay = RETRY_MIN;
        if (writeGen !== genAtStart && (dirtySchool || dirtyTaabuur)) {
          if (timer) clearTimeout(timer);
          timer = setTimeout(flush, 300);
        }
      } else if (!permanentFailure && (dirtySchool || dirtyTaabuur)) {
        scheduleRetry();
      }
    });
  }

  function queue(which) {
    if (AUTOMATED) return;
    writeGen++;
    if (which === 'school') dirtySchool = true;
    else if (which === 'taabuur') dirtyTaabuur = true;
    else {
      dirtySchool = true;
      dirtyTaabuur = true;
    }
    syncDirty();
    persistSyncState();
    /* An edit made while the boot pull is still in flight must not be lost:
       the pending flag is now saved, and boot() schedules the flush. */
    if (booting) return;
    clearRetry();
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, 250);
  }

  function adoptTheme(theme) {
    if (!theme) return;
    var db = local(SCHOOL_KEY) || {};
    db.theme = theme;
    save(SCHOOL_KEY, db);
    if (cache.school) cache.school.theme = theme;
    applyThemeToPage(theme);
  }

  function pollTheme() {
    if (booting || AUTOMATED || themePollBusy || !networkUp()) return;
    var sess = local(CLOUD_SESSION_KEY);
    if (!sessionValid(sess)) {
      if (local(CLOUD_CREDS_KEY)) ensureCloudSession().catch(function () {});
      return;
    }
    themePollBusy = true;
    rpc('app_theme', { p_token: sess.token }).then(function (res) {
      if (!res || res.ok !== true) {
        if (res && res.error === 'unauthorized') handleAuthLost();
        return;
      }
      /* Profile picture / name changes (admin or teacher) are detected by a
         server-side version stamp and pulled + repainted automatically. */
      var serverProfileAt = docAt({ updatedAt: res.profileUpdatedAt });
      if (serverProfileAt > loadKnownProfileAt() && !dirtySchool && !dirtyTaabuur && !inflight) {
        refreshStateFromCloud();
      }
      var editing = document.querySelector('[data-view="theme"].is-active');
      if (editing) return;
      var cloudTheme = res.theme;
      if (!cloudTheme) return;
      var cloudAt = docAt({ updatedAt: res.themeUpdatedAt });
      var db = local(SCHOOL_KEY);
      if (!db) return;
      var localAt = themeAt(db);
      /* Never override a newer local (unsynced) theme change while it is
         still pending upload; the flush will push it to the server instead. */
      if (dirtySchool && localAt > cloudAt && db.theme && !same(db.theme, cloudTheme)) return;
      if (same(db.theme, cloudTheme) && themeAt(db) === cloudAt) return;
      db.theme = clone(cloudTheme);
      if (cloudAt) db.themeUpdatedAt = cloudAt;
      cache.school = db;
      save(SCHOOL_KEY, db);
      var b = loadBase();
      if (b && b.school) {
        b.school.theme = clone(cloudTheme);
        if (cloudAt) b.school.themeUpdatedAt = cloudAt;
        save(BASE_KEY, b);
      }
      applyThemeToPage(cloudTheme);
    }).catch(function () { /* offline or transient */ }).then(function () {
      themePollBusy = false;
    });
  }

  /* Fresh visitor with no local data and no login: show only the public
     published Taabuur results (never staff/student/fee data). */
  function bootPublic() {
    return rpc('app_public_results', {}).then(function (res) {
      if (!res || res.ok !== true || !res.state) return;
      var pubSchool = isObj(res.state.school) ? res.state.school : null;
      var pubTheme = pubSchool && isObj(pubSchool.theme) ? pubSchool.theme : null;
      if (pubTheme) {
        /* Public theme is readable without login, so every visitor sees the
           website theme. Never store a partial school document. */
        save(PUBLIC_THEME_KEY, { theme: pubTheme, themeUpdatedAt: docAt({ updatedAt: pubSchool.themeUpdatedAt }) });
        applyThemeToPage(pubTheme);
      }
      if (res.state.taabuur && !local(TAABUUR_KEY)) save(TAABUUR_KEY, res.state.taabuur);
    }).catch(function () { /* offline or transient */ }).then(function () {
      cache.school = local(SCHOOL_KEY);
      cache.taabuur = local(TAABUUR_KEY);
      booting = false;
      pingApp(false);
    });
  }

  function boot() {
    if (AUTOMATED) {
      cache.school = local(SCHOOL_KEY);
      cache.taabuur = local(TAABUUR_KEY);
      booting = false;
      return Promise.resolve();
    }
    loadSyncState();
    var hasLocal = !!(local(SCHOOL_KEY) || local(TAABUUR_KEY));
    var hasCloudLogin = sessionValid(local(CLOUD_SESSION_KEY)) || !!local(CLOUD_CREDS_KEY);
    if (!hasLocal && !hasCloudLogin) {
      return bootPublic();
    }
    return pull().then(function (state) {
      var localSchool = local(SCHOOL_KEY);
      var localTaabuur = local(TAABUUR_KEY);
      if (state && isObj(state.school)) {
        var cloudSchool = state.school;
        var cloudTaabuur = state.taabuur == null ? null : state.taabuur;
        var base = loadBase();
        var baseSchool = base ? base.school : null;
        var baseTaabuur = base ? base.taabuur : null;
        if (!dirtySchool && localSchool && docAt(localSchool) > docAt(cloudSchool)) dirtySchool = true;
        if (!dirtyTaabuur && localTaabuur && cloudTaabuur && docAt(localTaabuur) > docAt(cloudTaabuur)) dirtyTaabuur = true;

        if (dirtySchool && localSchool) {
          cache.school = mergeSchool(baseSchool, localSchool, cloudSchool);
          save(SCHOOL_KEY, cache.school);
        } else {
          cache.school = cloudSchool;
          save(SCHOOL_KEY, cloudSchool);
          dirtySchool = false;
        }

        if (dirtyTaabuur && localTaabuur) {
          cache.taabuur = mergeTaabuur(baseTaabuur, localTaabuur, cloudTaabuur);
          save(TAABUUR_KEY, cache.taabuur);
        } else if (cloudTaabuur != null) {
          cache.taabuur = cloudTaabuur;
          save(TAABUUR_KEY, cloudTaabuur);
          dirtyTaabuur = false;
        } else if (localTaabuur) {
          cache.taabuur = localTaabuur;
        }

        saveKnownProfileAt(state.profileUpdatedAt);
        if (!dirtySchool && !dirtyTaabuur) {
          saveBase({ school: cloudSchool, taabuur: cloudTaabuur });
        }
        syncDirty();
        persistSyncState();
        applyThemeToPage((cache.school || {}).theme);
      } else {
        cache.school = localSchool;
        cache.taabuur = localTaabuur;
      }
    }).catch(function () {
      /* Offline: keep using the data stored on the device. Pending edits
         stay marked dirty and are retried in the background. */
      cache.school = local(SCHOOL_KEY);
      cache.taabuur = local(TAABUUR_KEY);
    }).then(function () {
      booting = false;
      if (dirtySchool) queue('school');
      else if (dirtyTaabuur) queue('taabuur');
      if (window.School && window.School.applyTheme) {
        try { window.School.applyTheme((cache.school && cache.school.theme) || undefined); } catch (e) { /* ignore */ }
      }
      emitProfileChanged();
      pingApp(false);
    });
  }

  function wakeSync() {
    if (booting || AUTOMATED) return;
    pingApp(false);
    clearRetry();
    retryDelay = RETRY_MIN;
    if (!sessionValid(local(CLOUD_SESSION_KEY)) && local(CLOUD_CREDS_KEY)) {
      ensureCloudSession().then(function () {
        pollTheme();
        if (dirtySchool || dirtyTaabuur) flush();
      }, function () {});
      return;
    }
    if (dirtySchool || dirtyTaabuur) flush();
  }

  function resumeSync() {
    if (booting || AUTOMATED) return;
    pingApp(false);
    wakeSync();
    pollTheme();
  }

  if (!AUTOMATED && typeof window !== 'undefined' && window.setInterval) {
    window.setInterval(pollTheme, 10000);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', function () { flush(); });
      window.addEventListener('online', wakeSync);
      window.addEventListener('gallayr-online', wakeSync);
      window.addEventListener('gallayr-resume', resumeSync);
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') flush();
        else resumeSync();
      });
    }
  }

  /* Used by the website login form when the device has no trusted local copy:
     verify with the server, then pull the real cloud state into localStorage.
     Any unsynced local edits are merged (never wiped) and queued for upload. */
  function cloudLoginAndPull(role, identifier, password) {
    return rpc('app_login', {
      p_role: role,
      p_identifier: String(identifier || ''),
      p_password: String(password || '')
    }).then(function (res) {
      if (!res || !res.ok || !res.token) return false;
      saveCloudSession(res);
      remove(CLOUD_CREDS_KEY);
      pingApp(true);
      return pull().then(function (state) {
        if (!state || !isObj(state.school)) return false;
        var cloudSchool = state.school;
        var cloudTaabuur = state.taabuur == null ? null : state.taabuur;
        var localSchool = local(SCHOOL_KEY);
        var localTaabuur = local(TAABUUR_KEY);
        var base = loadBase();
        var baseSchool = base ? base.school : null;
        var baseTaabuur = base ? base.taabuur : null;
        var finalSchool = cloudSchool;
        if (localSchool && (dirtySchool || docAt(localSchool) > docAt(cloudSchool))) {
          finalSchool = mergeSchool(baseSchool, localSchool, cloudSchool);
          dirtySchool = !same(finalSchool, cloudSchool);
        } else {
          dirtySchool = false;
        }
        cache.school = finalSchool;
        save(SCHOOL_KEY, finalSchool);

        var finalTaabuur = cloudTaabuur != null ? cloudTaabuur : localTaabuur;
        if (localTaabuur && (dirtyTaabuur || (cloudTaabuur && docAt(localTaabuur) > docAt(cloudTaabuur)))) {
          finalTaabuur = mergeTaabuur(baseTaabuur, localTaabuur, cloudTaabuur);
          dirtyTaabuur = cloudTaabuur == null || !same(finalTaabuur, cloudTaabuur);
        } else if (cloudTaabuur != null) {
          finalTaabuur = cloudTaabuur;
          dirtyTaabuur = false;
        }
        if (finalTaabuur) {
          cache.taabuur = finalTaabuur;
          save(TAABUUR_KEY, finalTaabuur);
        }
        saveKnownProfileAt(state.profileUpdatedAt);
        if (!dirtySchool && !dirtyTaabuur) {
          saveBase({ school: cloudSchool, taabuur: cloudTaabuur });
        }
        syncDirty();
        persistSyncState();
        applyThemeToPage(finalSchool.theme);
        emitProfileChanged();
        if (dirtySchool || dirtyTaabuur) {
          window.setTimeout(function () { wakeSync(); }, 0);
        }
        return true;
      });
    }).catch(function () { return false; });
  }

  window.SupabaseSync = {
    boot: boot,
    pushSchool: function (db) {
      cache.school = db;
      queue('school');
    },
    pushTaabuur: function (db) {
      cache.taabuur = db;
      queue('taabuur');
    },
    adoptSchool: function (db) {
      if (db) cache.school = db;
    },
    adoptTheme: adoptTheme,
    flushNow: function () { flush(); },
    syncNow: wakeSync,
    login: cloudLogin,
    cloudLoginAndPull: cloudLoginAndPull,
    logout: cloudLogout,
    hasSession: function () { return sessionValid(local(CLOUD_SESSION_KEY)); },
    hasPendingLogin: function () { return !!local(CLOUD_CREDS_KEY); },
    appStats: function () {
      var sess = local(CLOUD_SESSION_KEY);
      if (!sessionValid(sess)) return Promise.resolve({ ok: false, error: 'unauthorized' });
      return rpc('app_app_stats', { p_token: sess.token }).then(function (res) {
        if (res && res.ok === false && res.error === 'unauthorized') handleAuthLost();
        return res;
      });
    }
  };

  /* First launch on this device: start from the bundled snapshot of the real
     cloud database, so using the app offline never starts from an outdated
     demo seed that would later overwrite the cloud when Internet returns.
     Online launches still pull the latest cloud row in boot() as usual. */
  function seedBaseline() {
    try {
      if (localStorage.getItem(SCHOOL_KEY) || localStorage.getItem(TAABUUR_KEY)) return;
      var b = window.GALLAYR_CLOUD_BASELINE;
      if (!b) return;
      if (b.school) localStorage.setItem(SCHOOL_KEY, JSON.stringify(b.school));
      if (b.taabuur) localStorage.setItem(TAABUUR_KEY, JSON.stringify(b.taabuur));
    } catch (e) { /* ignore quota / storage errors */ }
  }
  seedBaseline();

  boot();
  pingApp(false);
})();
