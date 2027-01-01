(function () {
  'use strict';

  var SUPABASE_URL = 'https://jotmokrlfagimoaucmts.supabase.co';
  var RPC_URL = SUPABASE_URL + '/rest/v1/rpc/';
  var KEY = 'sb_publishable_77FwKoBrvWGwp3b4oh4MKQ_c_uflvck';
  var SCHOOL_KEY = 'gallayr_school_db_v1';
  var TAABUUR_KEY = 'gallayr_taabuur_db_v1';
  var CLOUD_SESSION_KEY = 'gallayr_cloud_session_v1';
  var CLOUD_CREDS_KEY = 'gallayr_cloud_creds_v1';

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
  var SYNC_KEY = 'gallayr_site_sync_v1';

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

  function schoolWithLocalPassword(cloudSchool, localSchool) {
    if (!cloudSchool || !localSchool || !localSchool.admin || !localSchool.admin.password) return cloudSchool;
    var la = localSchool.admin;
    var lAt = la.passwordAt || 0;
    var ca = cloudSchool.admin;
    var cAt = (ca && ca.passwordAt) || 0;
    if (lAt <= cAt) return cloudSchool;
    var out = {};
    var k;
    for (k in cloudSchool) {
      if (Object.prototype.hasOwnProperty.call(cloudSchool, k)) out[k] = cloudSchool[k];
    }
    out.admin = {};
    if (ca) {
      for (k in ca) {
        if (Object.prototype.hasOwnProperty.call(ca, k)) out.admin[k] = ca[k];
      }
    }
    out.admin.password = la.password;
    out.admin.passwordAt = lAt;
    return out;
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
            throw e2;
          });
        }
      }
      var err = new Error('Supabase read failed: ' + ((res && res.error) || 'unknown'));
      err.permanent = !!(res && (res.error === 'unauthorized' || res.error === 'forbidden'));
      throw err;
    });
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

  function freshness(school, taabuur) {
    return Math.max(docAt(school), docAt(taabuur));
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

  function mergeGoneLists(a, b) {
    var s = Object.create(null);
    function add(list) {
      if (!Array.isArray(list)) return;
      list.forEach(function (id) {
        if (id != null && id !== '') s[String(id)] = true;
      });
    }
    add(a);
    add(b);
    return Object.keys(s);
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

  function sanitizeForPush(localDoc, cloudDoc) {
    var out = localDoc && typeof localDoc === 'object' ? JSON.parse(JSON.stringify(localDoc)) : (localDoc || {});
    var gone = Object.create(null);
    var k;
    var cloudGone = collectGoneIds(cloudDoc);
    for (k in cloudGone) if (Object.prototype.hasOwnProperty.call(cloudGone, k)) gone[k] = true;
    var localGone = collectGoneIds(out);
    for (k in localGone) if (Object.prototype.hasOwnProperty.call(localGone, k)) gone[k] = true;
    if (Object.keys(gone).length) {
      if (!Array.isArray(out.gone)) out.gone = [];
      out.gone = mergeGoneLists(out.gone, cloudDoc && cloudDoc.gone);
      Object.keys(out).forEach(function (key) {
        if (key === 'gone' || key === 'audit' || key === 'trash' ||
            key === 'counters' || key === 'teacherPerms') return;
        var v = out[key];
        if (Array.isArray(v)) {
          out[key] = v.filter(function (e) { return !entityGone(e, gone); });
        }
      });
      if (Array.isArray(out.trash)) {
        out.trash = out.trash.filter(function (entry) {
          if (entry && entry.season && entry.season.id != null && gone[String(entry.season.id)]) return false;
          if (entry && entry.round && entry.round.id != null && gone[String(entry.round.id)]) return false;
          return true;
        });
      }
    }
    return out;
  }

  /* Per-document: never push a stale/empty local doc over a newer/richer cloud doc.
     Extra: even when local.updatedAt is newer, refuse to replace cloud seasons that
     local has not tombstoned (blocks empty-array wipe after a school-only edit). */
  function cloudWinsDoc(localDoc, cloudDoc) {
    if (!cloudDoc) return false;
    if (!localDoc) return true;
    var l = docAt(localDoc);
    var c = docAt(cloudDoc);
    if (c > l) return true;
    var ls = (localDoc.seasons && localDoc.seasons.length) || 0;
    var cs = (cloudDoc.seasons && cloudDoc.seasons.length) || 0;
    if (ls === 0 && cs > 0) {
      var gone = collectGoneIds(localDoc);
      var cloudHasLive = false;
      var seasons = cloudDoc.seasons || [];
      for (var i = 0; i < seasons.length; i++) {
        var s = seasons[i];
        if (s && s.id != null && !gone[String(s.id)]) {
          cloudHasLive = true;
          break;
        }
      }
      if (cloudHasLive) return true;
    }
    if (c < l) return false;
    /* equal timestamps: cloud wins if it holds seasons local lacks */
    return cs > ls;
  }

  function adoptCloudSchool(cloudSchool, localSchool) {
    var next = schoolWithLocalPassword(cloudSchool, localSchool);
    if (next) {
      next = applyGone(next);
      cache.school = next;
      save(SCHOOL_KEY, next);
    }
  }

  function adoptCloudTaabuur(cloudTaabuur) {
    if (cloudTaabuur == null) return;
    var next = applyGone(cloudTaabuur);
    cache.taabuur = next;
    save(TAABUUR_KEY, next);
  }

  function flush() {
    if (booting || AUTOMATED || inflight || !(dirtySchool || dirtyTaabuur)) return;
    inflight = true;
    var genAtStart = writeGen;
    var ok = false;
    var permanentFailure = false;
    var localSchool = cache.school || local(SCHOOL_KEY);
    var localTaabuur = cache.taabuur || local(TAABUUR_KEY);
    pull().then(function (state) {
      var cloudSchool = state && state.school;
      var cloudTaabuur = state ? state.taabuur : null;
      var sendSchool = null;
      var sendTaabuur = null;
      var clearSchool = false;
      var clearTaabuur = false;

      if (dirtySchool) {
        if (cloudWinsDoc(localSchool, cloudSchool)) {
          adoptCloudSchool(cloudSchool, localSchool);
          clearSchool = true;
        } else {
          sendSchool = sanitizeForPush(localSchool, cloudSchool);
          clearSchool = true;
        }
      }

      if (dirtyTaabuur) {
        if (cloudWinsDoc(localTaabuur, cloudTaabuur)) {
          adoptCloudTaabuur(cloudTaabuur);
          clearTaabuur = true;
        } else {
          sendTaabuur = sanitizeForPush(localTaabuur, cloudTaabuur);
          clearTaabuur = true;
        }
      }

      if (sendSchool === null && sendTaabuur === null) {
        if (writeGen === genAtStart) {
          if (clearSchool) dirtySchool = false;
          if (clearTaabuur) dirtyTaabuur = false;
          syncDirty();
          persistSyncState();
        }
        ok = true;
        return;
      }

      return ensureCloudSession().then(function (s) {
        var args = { p_token: s.token };
        if (sendSchool !== null) args.p_school = sendSchool;
        if (sendTaabuur !== null) args.p_taabuur = sendTaabuur;
        var payload = JSON.stringify(args);
        return rpc('app_push', args, { keepalive: payload.length < 60000 });
      }).then(function (res) {
        if (!res || res.ok !== true) {
          var err = new Error('Supabase write failed: ' + ((res && res.error) || 'unknown'));
          if (res && res.error === 'unauthorized') remove(CLOUD_SESSION_KEY);
          err.permanent = !!(res && (res.error === 'forbidden' || res.error === 'unauthorized'));
          throw err;
        }
        ok = true;
        if (writeGen === genAtStart) {
          if (clearSchool) dirtySchool = false;
          if (clearTaabuur) dirtyTaabuur = false;
          syncDirty();
          persistSyncState();
        }
      });
    }).catch(function (err) {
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
      if (ok) {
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

  function themeLocal() {
    var db = local(SCHOOL_KEY);
    return db && db.theme ? db.theme : null;
  }

  function adoptTheme(theme) {
    if (!theme) return;
    if (JSON.stringify(theme) === JSON.stringify(themeLocal())) return;
    var db = local(SCHOOL_KEY) || {};
    db.theme = theme;
    save(SCHOOL_KEY, db);
    if (cache.school) cache.school.theme = theme;
    if (window.School && window.School.applyTheme) window.School.applyTheme(theme);
  }

  function pollTheme() {
    if (booting || AUTOMATED || themePollBusy || !networkUp()) return;
    var sess = local(CLOUD_SESSION_KEY);
    if (!sessionValid(sess)) {
      if (local(CLOUD_CREDS_KEY)) ensureCloudSession().catch(function () {});
      return;
    }
    var editing = document.querySelector('[data-view="theme"].is-active');
    if (editing) return;
    themePollBusy = true;
    rpc('app_theme', { p_token: sess.token }).then(function (res) {
      if (!res || res.ok !== true) {
        if (res && res.error === 'unauthorized') remove(CLOUD_SESSION_KEY);
        return;
      }
      adoptTheme(res.theme);
    }).catch(function () { /* offline or transient */ }).then(function () {
      themePollBusy = false;
    });
  }

  /* Fresh visitor with no local data and no login: show only the public
     published Taabuur results (never staff/student/fee data). */
  function bootPublic() {
    return rpc('app_public_results', {}).then(function (res) {
      if (!res || res.ok !== true || !res.state) return;
      if (res.state.school && !local(SCHOOL_KEY)) save(SCHOOL_KEY, res.state.school);
      if (res.state.taabuur && !local(TAABUUR_KEY)) save(TAABUUR_KEY, res.state.taabuur);
    }).catch(function () { /* offline or transient */ }).then(function () {
      cache.school = local(SCHOOL_KEY);
      cache.taabuur = local(TAABUUR_KEY);
      booting = false;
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
      if (state && state.school) {
        var cloudSchool = state.school;
        var cloudTaabuur = state.taabuur;
        var nextSchool = schoolWithLocalPassword(cloudSchool, localSchool);

        if (dirtySchool && localSchool && docAt(localSchool) >= docAt(cloudSchool)) {
          cache.school = localSchool;
        } else if (!dirtySchool && localSchool && docAt(localSchool) > docAt(cloudSchool)) {
          cache.school = localSchool;
          dirtySchool = true;
        } else {
          nextSchool = applyGone(nextSchool);
          cache.school = nextSchool;
          save(SCHOOL_KEY, nextSchool);
          if (dirtySchool && cloudWinsDoc(localSchool, cloudSchool)) dirtySchool = false;
          if (nextSchool && nextSchool.theme && window.School && window.School.applyTheme) {
            window.School.applyTheme(nextSchool.theme);
          }
        }

        if (cloudTaabuur != null) {
          if (dirtyTaabuur && localTaabuur && docAt(localTaabuur) > docAt(cloudTaabuur)) {
            cache.taabuur = localTaabuur;
          } else if (!dirtyTaabuur && localTaabuur && docAt(localTaabuur) > docAt(cloudTaabuur) && !cloudWinsDoc(localTaabuur, cloudTaabuur)) {
            cache.taabuur = localTaabuur;
            dirtyTaabuur = true;
          } else if (cloudWinsDoc(localTaabuur, cloudTaabuur) || !localTaabuur ||
                     (docAt(localTaabuur) <= docAt(cloudTaabuur) && !dirtyTaabuur)) {
            var ct = applyGone(cloudTaabuur);
            cache.taabuur = ct;
            save(TAABUUR_KEY, ct);
            if (dirtyTaabuur && cloudWinsDoc(localTaabuur, cloudTaabuur)) dirtyTaabuur = false;
          } else {
            cache.taabuur = localTaabuur;
          }
        } else {
          cache.taabuur = localTaabuur;
        }
      } else {
        cache.school = localSchool;
        cache.taabuur = localTaabuur;
      }
      syncDirty();
      persistSyncState();
    }).catch(function () {
      /* Offline: keep using the data stored on the device. Pending edits
         stay marked dirty and are retried in the background. */
      cache.school = local(SCHOOL_KEY);
      cache.taabuur = local(TAABUUR_KEY);
    }).then(function () {
      booting = false;
      if (dirtySchool) queue('school');
      if (dirtyTaabuur) queue('taabuur');
      if (window.School && window.School.applyTheme) window.School.applyTheme();
    });
  }

  function wakeSync() {
    if (booting || AUTOMATED) return;
    clearRetry();
    retryDelay = RETRY_MIN;
    if (!sessionValid(local(CLOUD_SESSION_KEY)) && local(CLOUD_CREDS_KEY)) {
      ensureCloudSession().then(function () { pollTheme(); }, function () {});
    }
    if (dirtySchool || dirtyTaabuur) flush();
  }

  function resumeSync() {
    if (booting || AUTOMATED) return;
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
     verify with the server, then pull the real cloud state into localStorage. */
  function cloudLoginAndPull(role, identifier, password) {
    return rpc('app_login', {
      p_role: role,
      p_identifier: String(identifier || ''),
      p_password: String(password || '')
    }).then(function (res) {
      if (!res || !res.ok || !res.token) return false;
      saveCloudSession(res);
      remove(CLOUD_CREDS_KEY);
      return pull().then(function (state) {
        if (!state || !state.school) return false;
        var nextSchool = applyGone(state.school);
        cache.school = nextSchool;
        save(SCHOOL_KEY, nextSchool);
        if (state.taabuur != null) {
          var nextT = applyGone(state.taabuur);
          cache.taabuur = nextT;
          save(TAABUUR_KEY, nextT);
        }
        if (nextSchool.theme && window.School && window.School.applyTheme) {
          window.School.applyTheme(nextSchool.theme);
        }
        wakeSync();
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
    hasPendingLogin: function () { return !!local(CLOUD_CREDS_KEY); }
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
})();
