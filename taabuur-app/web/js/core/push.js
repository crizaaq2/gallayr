/* Taabuur — PushBridge
 * - FCM remote push: gated stub (configured=false) until the owner completes
 *   one-time backend setup (Firebase project + Supabase Edge Function sender).
 *   The client never contains FCM server keys.
 * - Local Android notifications: used to announce notices discovered by a
 *   cloud sync, only when notification permission has been granted.
 * - Dedupe: every announced source notification id is remembered locally, so a
 *   repeated sync never re-announces the same notice (spec: avoid duplicates).
 * Web/unsupported environments degrade silently — the in-app inbox remains
 * the source of truth.
 */
(function () {
  'use strict';

  var NOTIFIED_KEY = 'gallayr_taabuur_notified_v1';
  var MAX_IDS = 80;

  function readIds() {
    try {
      var v = JSON.parse(window.localStorage.getItem(NOTIFIED_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }

  function writeIds(ids) {
    try {
      if (ids.length > MAX_IDS) ids = ids.slice(ids.length - MAX_IDS);
      window.localStorage.setItem(NOTIFIED_KEY, JSON.stringify(ids));
    } catch (e) { /* storage failure must never break sync */ }
  }

  function plugin() {
    try {
      var c = window.Capacitor;
      return (c && c.Plugins && c.Plugins.LocalNotifications) || null;
    } catch (e) { return null; }
  }

  function remember(ids, id) {
    if (ids.indexOf(id) === -1) ids.push(id);
  }

  window.PushBridge = {
    configured: false, /* FCM remote push — needs one-time backend setup */
    fcmToken: null,

    status: function () {
      return {
        fcmConfigured: false,
        fcmToken: null,
        fcmNote: 'FCM wuu u baahan yahay dejin backend hal mar ah ' +
          '(Firebase + dhibicda Supabase). Ogeysiisyada gudaha app-ku ' +
          'iyo ogeysiisyada Android-ka ee kuwa cusub way shaqeynayaan.',
        localAvailable: !!plugin()
      };
    },

    /* 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale' | 'unsupported' */
    permissionState: function () {
      var p = plugin();
      if (!p || typeof p.checkPermissions !== 'function') {
        return Promise.resolve('unsupported');
      }
      return p.checkPermissions().then(function (r) {
        return (r && r.display) || 'prompt';
      }).catch(function () { return 'unsupported'; });
    },

    requestPermission: function () {
      var p = plugin();
      if (!p || typeof p.requestPermissions !== 'function') return Promise.resolve(false);
      return p.requestPermissions().then(function (r) {
        return !!(r && r.display === 'granted');
      }).catch(function () { return false; });
    },

    /* Fire one local Android notification. Never prompts (permission is
     * requested explicitly from Settings/inbox, not from a sync). */
    notifyLocal: function (title, body, route) {
      var p = plugin();
      if (!p || typeof p.schedule !== 'function') return Promise.resolve(false);
      return p.checkPermissions().then(function (r) {
        if (!r || r.display !== 'granted') return false;
        return p.schedule({
          notifications: [{
            id: String(Date.now() % 2147483647),
            title: String(title || 'Taabuur'),
            body: String(body || ''),
            extra: { route: String(route || '') }
          }]
        }).then(function () { return true; }).catch(function () { return false; });
      }).catch(function () { return false; });
    },

    /* Record every currently known id without announcing (first sync on a
     * device = history, not news). */
    baseline: function (list) {
      var ids = readIds();
      (list || []).forEach(function (n) {
        if (n && n.id) remember(ids, n.id);
      });
      writeIds(ids);
    },

    /* Announce ids discovered by a sync exactly once. Returns announced ids.
     * Unread items become local Android notifications (permission allowing);
     * read items are only recorded so they are never announced later. */
    announceNew: function (freshIds, list) {
      var ids = readIds();
      var known = {};
      ids.forEach(function (x) { known[x] = true; });
      var byId = {};
      (list || []).forEach(function (n) { if (n && n.id) byId[n.id] = n; });
      var announced = [];
      (freshIds || []).forEach(function (id) {
        if (!id || known[id]) return;
        remember(ids, id);
        known[id] = true;
        var n = byId[id];
        if (n && !n.read) {
          announced.push(id);
          window.PushBridge.notifyLocal(n.title, n.message, n.route);
        }
      });
      writeIds(ids);
      return announced;
    }
  };
})();
