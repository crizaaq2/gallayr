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
  var dirtySchool = false;
  var dirtyTaabuur = false;
  var writeGen = 0;
  var SYNC_KEY = 'gallayr_site_sync_v1';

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
    var localSchool = cache.school || local(SCHOOL_KEY);
    var localTaabuur = cache.taabuur || local(TAABUUR_KEY);
    pull().then(function (state) {
      var cloudSchool = state && state.school;
      var cloudTaabuur = state ? state.taabuur : null;
      var body = { id: 'main', updated_at: new Date().toISOString() };
      var anyPush = false;
      var clearSchool = false;
      var clearTaabuur = false;

      if (dirtySchool) {
        if (cloudWinsDoc(localSchool, cloudSchool)) {
          adoptCloudSchool(cloudSchool, localSchool);
          clearSchool = true;
        } else {
          body.school = sanitizeForPush(localSchool, cloudSchool);
          anyPush = true;
          clearSchool = true;
        }
      }

      if (dirtyTaabuur) {
        if (cloudWinsDoc(localTaabuur, cloudTaabuur)) {
          adoptCloudTaabuur(cloudTaabuur);
          clearTaabuur = true;
        } else {
          body.taabuur = sanitizeForPush(localTaabuur, cloudTaabuur);
          anyPush = true;
          clearTaabuur = true;
        }
      }

      if (!anyPush) {
        if (writeGen === genAtStart) {
          if (clearSchool) dirtySchool = false;
          if (clearTaabuur) dirtyTaabuur = false;
          syncDirty();
          persistSyncState();
        }
        return;
      }

      var payload = JSON.stringify(body);
      return fetch(ENDPOINT + '?on_conflict=id', {
        method: 'POST',
        headers: headers({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
        body: payload,
        keepalive: payload.length < 60000
      }).then(function (res) {
        if (!res.ok) throw new Error('Supabase write failed: ' + res.status);
        if (writeGen === genAtStart) {
          if (clearSchool) dirtySchool = false;
          if (clearTaabuur) dirtyTaabuur = false;
          syncDirty();
          persistSyncState();
        }
      });
    }).catch(function () {
      syncDirty();
      persistSyncState();
    }).then(function () {
      inflight = false;
      if (dirtySchool || dirtyTaabuur) flush();
    });
  }

  function queue(which) {
    if (booting || AUTOMATED) return;
    writeGen++;
    if (which === 'school') dirtySchool = true;
    else if (which === 'taabuur') dirtyTaabuur = true;
    else {
      dirtySchool = true;
      dirtyTaabuur = true;
    }
    syncDirty();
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
      if (dirtySchool || dirtyTaabuur) queue();
    }).catch(function () {
      cache.school = local(SCHOOL_KEY);
      cache.taabuur = local(TAABUUR_KEY);
      if (dirtySchool || dirtyTaabuur) queue();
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
    flushNow: function () { flush(); }
  };

  boot();
})();
