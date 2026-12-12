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

  function flush() {
    if (booting || AUTOMATED || inflight || !dirty) return;
    dirty = false;
    inflight = true;
    var body = {
      id: 'main',
      school: cache.school || local(SCHOOL_KEY) || {},
      taabuur: cache.taabuur || local(TAABUUR_KEY) || {},
      updated_at: new Date().toISOString()
    };
    var payload = JSON.stringify(body);
    fetch(ENDPOINT + '?on_conflict=id', {
      method: 'POST',
      headers: headers({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
      body: payload,
      keepalive: payload.length < 60000
    }).catch(function () { /* offline writes stay in localStorage */ }).then(function () {
      inflight = false;
      if (dirty) flush();
    });
  }

  function queue() {
    if (booting || AUTOMATED) return;
    dirty = true;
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
    return pull().then(function (state) {
      if (state && state.school && state.taabuur) {
        cache.school = state.school;
        cache.taabuur = state.taabuur;
        save(SCHOOL_KEY, state.school);
        save(TAABUUR_KEY, state.taabuur);
        if (state.school.theme && window.School && window.School.applyTheme) {
          window.School.applyTheme(state.school.theme);
        }
      } else {
        cache.school = local(SCHOOL_KEY);
        cache.taabuur = local(TAABUUR_KEY);
      }
    }).catch(function () {
      cache.school = local(SCHOOL_KEY);
      cache.taabuur = local(TAABUUR_KEY);
    }).then(function () {
      booting = false;
      if (window.School && window.School.applyTheme) window.School.applyTheme();
    });
  }

  if (!AUTOMATED && typeof window !== 'undefined' && window.setInterval) {
    window.setInterval(pollTheme, 10000);
    window.addEventListener('pagehide', function () { flush(); });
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
