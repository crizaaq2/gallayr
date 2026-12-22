(function () {
  'use strict';

  var ENDPOINT = 'https://jotmokrlfagimoaucmts.supabase.co/rest/v1/app_state';
  var KEY = 'sb_publishable_chn52B2z-3YE3cvKUO2qHw_Mj9a-HYI';
  var SCHOOL_KEY = 'gallayr_school_db_v1';
  var TAABUUR_KEY = 'gallayr_taabuur_db_v1';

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
  var writeGen = 0;
  var SYNC_KEY = 'gallayr_site_sync_v1';

  function loadSyncState() {
    try {
      var raw = localStorage.getItem(SYNC_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (s && s.v === 1) {
        dirty = !!s.dirty;
        writeGen = s.writeGen || 0;
      }
    } catch (e) { /* ignore */ }
  }

  function persistSyncState() {
    try {
      localStorage.setItem(SYNC_KEY, JSON.stringify({
        v: 1,
        dirty: dirty,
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

  function pull() {
    return fetch(ENDPOINT + '?id=eq.main&select=school,taabuur,updated_at', {
      headers: headers(),
      cache: 'no-store'
    }).then(function (res) {
      if (!res.ok) throw new Error('Supabase read failed: ' + res.status);
      return res.json();
    }).then(function (rows) {
      return rows && rows[0] ? rows[0] : null;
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

  function flush() {
    if (booting || AUTOMATED || inflight || !dirty) return;
    inflight = true;
    var genAtStart = writeGen;
    var localSchool = cache.school || local(SCHOOL_KEY);
    var localTaabuur = cache.taabuur || local(TAABUUR_KEY);
    /* Refuse to push stale local over a strictly newer cloud document */
    pull().then(function (state) {
      if (state && freshness(state.school, state.taabuur) > freshness(localSchool, localTaabuur)) {
        /* cloud is newer → adopt it, drop this stale push */
        var next = schoolWithLocalPassword(state.school, localSchool);
        if (next) {
          next = applyGone(next);
          cache.school = next;
          save(SCHOOL_KEY, next);
        }
        if (state.taabuur != null) {
          state.taabuur = applyGone(state.taabuur);
          cache.taabuur = state.taabuur;
          save(TAABUUR_KEY, state.taabuur);
        }
        if (writeGen === genAtStart) {
          dirty = false;
          persistSyncState();
        }
        return;
      }
      var body = {
        id: 'main',
        school: sanitizeForPush(localSchool, state && state.school),
        taabuur: sanitizeForPush(localTaabuur, state && state.taabuur),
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
        if (writeGen === genAtStart) {
          dirty = false;
          persistSyncState();
        }
      });
    }).catch(function () {
      dirty = true;
      persistSyncState();
    }).then(function () {
      inflight = false;
      if (dirty) flush();
    });
  }

  function queue() {
    if (booting || AUTOMATED) return;
    writeGen++;
    dirty = true;
    persistSyncState();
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
    if (booting || AUTOMATED) return;
    var editing = document.querySelector('[data-view="theme"].is-active');
    if (editing) return;
    fetch(ENDPOINT + '?id=eq.main&select=school->theme', {
      headers: headers(),
      cache: 'no-store'
    }).then(function (res) {
      if (!res.ok) throw new Error('theme poll failed: ' + res.status);
      return res.json();
    }).then(function (rows) {
      var theme = rows && rows[0] && rows[0].school ? rows[0].school.theme : null;
      adoptTheme(theme);
    }).catch(function () { /* offline or transient */ });
  }

  function boot() {
    if (AUTOMATED) {
      cache.school = local(SCHOOL_KEY);
      cache.taabuur = local(TAABUUR_KEY);
      booting = false;
      return Promise.resolve();
    }
    loadSyncState();
    return pull().then(function (state) {
      var localSchool = local(SCHOOL_KEY);
      var localTaabuur = local(TAABUUR_KEY);
      if (state && state.school) {
        var cloudAt = freshness(state.school, state.taabuur);
        var localAt = freshness(localSchool, localTaabuur);
        var nextSchool = schoolWithLocalPassword(state.school, localSchool);
        if (dirty && localSchool && localAt >= cloudAt) {
          /* pending local edits that are at least as fresh as cloud → keep local */
          cache.school = localSchool;
          cache.taabuur = localTaabuur;
        } else if (localAt > cloudAt && !dirty) {
          /* local newer but dirty lost → keep local, queue push */
          cache.school = localSchool;
          cache.taabuur = localTaabuur;
          dirty = true;
          persistSyncState();
        } else {
          /* cloud same age or newer → adopt cloud */
          nextSchool = applyGone(nextSchool);
          if (state.taabuur != null) state.taabuur = applyGone(state.taabuur);
          cache.school = nextSchool;
          cache.taabuur = state.taabuur != null ? state.taabuur : localTaabuur;
          save(SCHOOL_KEY, nextSchool);
          if (state.taabuur != null) save(TAABUUR_KEY, state.taabuur);
          if (nextSchool && nextSchool.theme && window.School && window.School.applyTheme) {
            window.School.applyTheme(nextSchool.theme);
          }
        }
      } else {
        cache.school = localSchool;
        cache.taabuur = localTaabuur;
      }
      /* if dirty survived a reload, push local as soon as we are online */
      if (dirty) queue();
    }).catch(function () {
      cache.school = local(SCHOOL_KEY);
      cache.taabuur = local(TAABUUR_KEY);
      if (dirty) queue();
    }).then(function () {
      booting = false;
      if (window.School && window.School.applyTheme) window.School.applyTheme();
    });
  }

  if (!AUTOMATED && typeof window !== 'undefined' && window.setInterval) {
    window.setInterval(pollTheme, 10000);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', function () { flush(); });
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') flush();
      });
    }
  }

  window.SupabaseSync = {
    boot: boot,
    pushSchool: function (db) {
      cache.school = db;
      queue();
    },
    pushTaabuur: function (db) {
      cache.taabuur = db;
      queue();
    },
    adoptSchool: function (db) {
      if (db) cache.school = db;
    },
    adoptTheme: adoptTheme,
    flushNow: function () { flush(); }
  };

  boot();
})();
