/* Taabuur app — boot, router and screens.
   Load order: supabase.js (sync layer) → app.js → [gate | store.js + taabuur.js] → UI.
   Core JS is byte-identical to the website; this file is UI-only. */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var coreReady = false;
  var started = false;
  var view = 'home';
  var entry = null;          /* { roundId, classId, tab, q, draft, touched, xir, classDraft, reason } */
  var loginRole = 'admin';
  var searchTimer = null;
  var detail = null;         /* roundId shown in the round-detail view */
  var detailFrom = 'home';   /* view to return to from round detail */
  var tieOrder = null;       /* admin tie order being edited */
  var tieOrderRound = null;  /* round the tieOrder belongs to */

  /* ================= utils ================= */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toast(msg, kind) {
    var host = document.getElementById('toasts');
    var t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = String(msg);
    host.appendChild(t);
    setTimeout(function () {
      t.style.transition = 'opacity .3s';
      t.style.opacity = '0';
      setTimeout(function () { t.remove(); }, 320);
    }, 2600);
  }

  /* run an API call; toast + return null on denial */
  function api(res, okMsg) {
    if (!res) { toast('Khaldan', 'err'); return null; }
    if (res.ok === false) { toast(res.error || 'Khaldan', 'err'); return null; }
    if (okMsg) toast(okMsg, 'ok');
    return res;
  }

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = function () { rej(new Error('Failing to load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function isoToLocalInput(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  var ROLE_LABEL = { admin: 'Maamule', teacher: 'Macallin', parent: 'Waalid' };

  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
    enter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    results: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m14 6-6 6 6 6"/></svg>',
    warn: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v5"/><path d="M12 17.5v.5"/></svg>',
    bell: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>',
    chev: '<span class="chev">›</span>'
  };

  /* ================= boot ================= */
  function renderGate(msg) {
    app.innerHTML =
      '<div class="gate">' +
        '<div class="g-icon">&#127760;</div>' +
        '<h1>Isku xir internet-ka</h1>' +
        '<p>' + (msg || 'Markii ugu horreysay ee app-ku furmo wuxuu u baahan yahay inuu xogta u soo dejiyo. Internet ku xir, kadibna isku day mar kale.') + '</p>' +
        '<button class="btn primary" id="gate-retry">Isku Day Mar Kale</button>' +
        '<div class="muted mt">App-ku wuu shaqeynayaa offline ka dib marka la soo dejiyo.</div>' +
      '</div>';
    document.getElementById('gate-retry').onclick = function () {
      var b = this;
      b.disabled = true;
      b.innerHTML = '<span class="spin"></span> Soo dejin…';
      window.SupabaseSync.syncNow().then(function (st) {
        if (!st.needsBootstrap) start();
        else { b.disabled = false; b.textContent = 'Isku Day Mar Kale'; toast('Weli internet lama helin', 'err'); }
      });
    };
  }

  function start() {
    if (started) { render(); return; }
    started = true;
    if (coreReady) { render(); return; }
    loadScript('js/core/store.js')
      .then(function () { return loadScript('js/core/taabuur.js'); })
      .then(function () {
        coreReady = true;
        render();
        noteJournalStatus();
      })
      .catch(function (e) {
        app.innerHTML = '<div class="fatal"><b>App-ku ma bilaabin</b><div class="muted mt">' + esc(e.message) + '</div></div>';
      });
  }

  function boot() {
    /* journal.ready always resolves (SQLite init success or stand-down) */
    var j = window.TaabuurJournal;
    var ready = (j && j.ready) ? j.ready : Promise.resolve();
    ready.catch(function () {}).then(function () {
      window.SupabaseSync.boot().then(function (st) {
        if (st && st.needsBootstrap) renderGate();
        else start();
      }).catch(function () { start(); });
    });
  }

  /* ================= journal status ================= */
  var journalErrNoted = false;
  function noteJournalStatus() {
    var j = window.TaabuurJournal;
    if (!j || typeof j.status !== 'function') return;
    var st = j.status();
    if (st.lastError && started && !journalErrNoted) {
      journalErrNoted = true;
      toast('Kaydka adag wuu fashilay — xogta ku jirta meesha caadiga ah', 'err');
    } else if (!st.lastError && journalErrNoted) {
      journalErrNoted = false;
    }
  }
  if (window.TaabuurJournal && window.TaabuurJournal.onChange) {
    window.TaabuurJournal.onChange(noteJournalStatus);
  }

  /* ================= sync chip ================= */
  function syncState(st) {
    if (!st.online) return { cls: 's-off', lbl: 'Offline' };
    if (st.inflight) return { cls: 's-busy', lbl: 'Soo shaqeyn…' };
    if (st.lastError) return { cls: 's-err', lbl: 'Khalad' };
    if (st.dirty) return { cls: 's-dirty', lbl: 'La dirayo' };
    if (!st.lastSyncAt) return { cls: '', lbl: 'Weli ma soo dejin' };
    return { cls: 's-ok', lbl: 'Waa soo dejisay' };
  }

  function updateSyncChip() {
    var st = window.SupabaseSync.getStatus();
    var chip = document.getElementById('syncchip');
    if (chip) {
      var s = syncState(st);
      chip.className = 'syncchip ' + s.cls;
      chip.querySelector('.lbl').textContent = s.lbl;
    }
    var banner = document.getElementById('offline-banner');
    if (banner) banner.hidden = !!st.online;
  }

  var lastSeenSyncAt = null;
  var suppressSyncToast = false;
  /* true when a previous sync already recorded on this device — the very first
   * sync after install adopts cloud history and must not announce it as news */
  var hadPriorSync = !!(window.SupabaseSync.getStatus() || {}).lastSyncAt;
  var ntfAtSyncStart = null;

  function notificationIds() {
    try {
      return window.School.listNotifications().map(function (n) { return n.id; });
    } catch (e) { return []; }
  }

  function updateBell() {
    var b = document.getElementById('bell-badge');
    if (!b) return;
    var n = 0;
    try { n = window.School.unreadNotificationCount(); } catch (e) { return; }
    b.textContent = n > 99 ? '99+' : String(n);
    b.hidden = n === 0;
  }

  window.SupabaseSync.onChange(function (st) {
    updateSyncChip();
    if (st.inflight) {
      /* remember which notices existed when this sync started; ids appearing
       * later arrived from the cloud (or a concurrent local action) */
      if (ntfAtSyncStart === null) ntfAtSyncStart = notificationIds();
      return;
    }
    var startedIds = ntfAtSyncStart;
    ntfAtSyncStart = null;
    if (!st.lastSyncAt || st.lastSyncAt === lastSeenSyncAt) return;
    var firstSync = lastSeenSyncAt === null;
    lastSeenSyncAt = st.lastSyncAt;

    /* notification coordinator — only after a successful cycle (lastError
     * stays set on pull failure: offline must not claim new cloud notices) */
    if (startedIds && !st.lastError) {
      var nowIds = notificationIds();
      var fresh = nowIds.filter(function (id) { return startedIds.indexOf(id) === -1; });
      if (!hadPriorSync) {
        window.PushBridge.baseline(window.School.listNotifications());
        hadPriorSync = true;
      } else if (fresh.length) {
        window.PushBridge.announceNew(fresh, window.School.listNotifications());
        updateBell();
        if (view === 'notifications') render(); /* inbox open: show arrivals */
      }
    }

    if (firstSync || suppressSyncToast) return; /* boot adopt is silent; manual sync toasts itself */
    if (st.mergeStats && st.mergeStats.conflicts > 0) {
      toast('Xog isku dhafay (' + st.mergeStats.conflicts + ') — khadka maxalka waa la hagaajiyay', 'ok');
    } else if (!st.lastError) {
      toast('Xogta waa la soo jaajiyay', 'ok');
    }
  });

  /* ================= router ================= */
  function go(v, params) {
    view = v;
    if (params !== undefined) entry = params;
    render();
    var m = document.querySelector('.main');
    if (m) m.scrollTop = 0;
  }

  /* smoke-test hook: ?as=admin|teacher|parent auto-signs-in once (harmless in production) */
  var autoLoginDone = false;
  function autoLogin() {
    if (autoLoginDone) return;
    autoLoginDone = true;
    var m = /[?&]as=(admin|teacher|parent)\b/.exec(location.search);
    if (!m || window.School.session()) return;
    if (m[1] === 'admin') window.School.loginAdmin('admin', 'admin12345');
    else if (m[1] === 'teacher') window.School.loginTeacher('TCH001', 'teacher123');
    else window.School.loginParent('PSTD0109', 'parent123');
  }

  function render() {
    if (!window.School || !window.Taabuur) return;
    autoLogin();
    var s = window.School.session();
    resolveThemeDOM(s ? getThemePref() : 'system'); /* account switch applies immediately; no storage write */
    if (!s) { renderLogin(); return; }
    renderShell(s);
  }

  function renderLogin() {
    app.innerHTML =
      '<div class="login"><div class="login-card">' +
        '<div class="login-brand">' +
          '<div class="login-logo">T</div>' +
          '<h1>Taabuur</h1><div class="sub">Gallayr &middot; Gelida Xisaabta</div>' +
        '</div>' +
        '<div class="seg" id="login-seg">' +
          '<button data-role="admin" class="' + (loginRole === 'admin' ? 'on' : '') + '">Maamule</button>' +
          '<button data-role="teacher" class="' + (loginRole === 'teacher' ? 'on' : '') + '">Macallin</button>' +
          '<button data-role="parent" class="' + (loginRole === 'parent' ? 'on' : '') + '">Waalid</button>' +
        '</div>' +
        '<div class="form-err" id="login-err"></div>' +
        '<form id="login-form">' +
          '<div class="field"><label id="login-id-label">Username</label>' +
            '<input id="login-id" autocomplete="username" autocapitalize="none" placeholder="' +
              (loginRole === 'admin' ? 'admin' : loginRole === 'teacher' ? 'TCH001' : 'PSTD0109') + '"></div>' +
          '<div class="field"><label>Furaha</label>' +
            '<input id="login-pass" type="password" autocomplete="current-password" placeholder="••••••••"></div>' +
          '<button class="btn primary block" type="submit">Gal</button>' +
        '</form>' +
        '<div class="muted center mt">Offline wuu shaqeynayaa ka dib markii mar labaad la furmo.</div>' +
      '</div></div>';

    document.getElementById('login-seg').onclick = function (e) {
      var b = e.target.closest('button[data-role]');
      if (!b) return;
      loginRole = b.dataset.role;
      renderLogin();
    };

    document.getElementById('login-form').onsubmit = function (e) {
      e.preventDefault();
      var id = document.getElementById('login-id').value;
      var pass = document.getElementById('login-pass').value;
      var errBox = document.getElementById('login-err');
      var res;
      if (loginRole === 'admin') res = window.School.loginAdmin(id, pass);
      else if (loginRole === 'teacher') res = window.School.loginTeacher(id, pass);
      else res = window.School.loginParent(id, pass);
      if (!res.ok) {
        errBox.textContent = res.error || 'Khaldan';
        errBox.classList.add('show');
        return;
      }
      entry = null;
      view = 'home';
      render();
    };
  }

  function renderShell(s) {
    var chip = syncState(window.SupabaseSync.getStatus());
    var unread = window.School.unreadNotificationCount();
    app.innerHTML =
      '<div class="shell">' +
        '<div class="topbar">' +
          '<div class="brand">' +
            '<div class="brand-logo">T</div>' +
            '<div style="min-width:0"><div class="brand-name">Taabuur</div>' +
            '<div class="brand-sub">' + esc(s.name || '') + ' &middot; ' + (ROLE_LABEL[s.role] || s.role) + '</div></div>' +
          '</div>' +
          '<div class="spacer"></div>' +
          '<button class="bell" id="bell-btn" aria-label="Ogeysiisyada">' + ICONS.bell +
            '<span class="bell-badge" id="bell-badge"' + (unread > 0 ? '' : ' hidden') + '>' +
            (unread > 99 ? '99+' : unread) + '</span></button>' +
          '<button class="syncchip ' + chip.cls + '" id="syncchip"><span class="dot"></span><span class="lbl">' + chip.lbl + '</span></button>' +
        '</div>' +
        '<div class="offline-banner" id="offline-banner"' + (chip.cls === 's-off' ? '' : ' hidden') + '>' +
          ICONS.warn + ' Khadka ma jiro — waxa kaydsan wuu shaqeynayaa, marka la xiro waa la diri doonaa.</div>' +
        '<div class="main" id="main"></div>' +
        '<div class="bottomnav" id="bottomnav">' +
          navBtn('home', 'Hoyga', ICONS.home) +
          navBtn('enter', 'Gelinta', ICONS.enter) +
          navBtn('results', 'Natiijooyinka', ICONS.results) +
          navBtn('more', 'Dheeraad', ICONS.more) +
        '</div>' +
      '</div>';

    document.getElementById('syncchip').onclick = function () { go('more'); };
    document.getElementById('bell-btn').onclick = function () { go('notifications'); };
    document.getElementById('bottomnav').onclick = function (e) {
      var b = e.target.closest('button[data-v]');
      if (!b) return;
      var v = b.dataset.v;
      if (v === 'enter') { entry = null; }
      go(v);
    };

    renderView(s);
  }

  function navBtn(v, label, icon) {
    var on = view === v || (v === 'enter' && view === 'entry') ||
      (view === 'round' && detailFrom === v) ||
      (['participants', 'xiriiriye', 'notes', 'notifications'].indexOf(view) !== -1 && v === 'more');
    return '<button data-v="' + v + '" class="' + (on ? 'on' : '') + '">' + icon + '<span>' + label + '</span></button>';
  }

  function renderView(s) {
    var main = document.getElementById('main');
    if (view === 'home') main.innerHTML = viewHome(s);
    else if (view === 'enter' || view === 'entry') main.innerHTML = viewEntryRoute(s);
    else if (view === 'results') main.innerHTML = viewResults(s);
    else if (view === 'more') main.innerHTML = viewMore(s);
    else if (view === 'notifications') main.innerHTML = viewNotifications(s);
    else if (view === 'round') main.innerHTML = viewRound(s);
    else if (view === 'participants') main.innerHTML = viewParticipants(s);
    else if (view === 'xiriiriye') main.innerHTML = viewXiriiriye(s);
    else if (view === 'notes') main.innerHTML = viewNotes(s);
    else main.innerHTML = viewHome(s);
    document.getElementById('app').dataset.view = view;
    bindView(s);
  }

  /* ================= HOME ================= */
  function viewHome(s) {
    if (s.role === 'admin') return homeAdmin();
    if (s.role === 'teacher') return homeTeacher(s);
    return homeParent(s);
  }

  function homeAdmin() {
    var T = window.Taabuur;
    var ov = T.overview();
    var out = '<div class="h2">Hoyga <span class="sub">Maamulka</span></div>';
    if (!ov || ov.ok === false) {
      out += '<div class="empty">' + esc((ov && ov.error) || 'Ma arki karo') + '</div>';
      return out;
    }

    out +=
      '<div class="cards-grid">' +
        stat(String(ov.rounds.length), 'Wareegyo', '') +
        stat(String(ov.openCount), 'Furan', 'amber') +
        stat(String(ov.publishedCount), 'La daabacay', 'blue') +
        stat(String(ov.participationCount), 'Qayb-qaadashayaal', 'rose') +
      '</div>';

    if (!ov.season) {
      out +=
        '<div class="card"><h3>Fasal Cusub Bilow</h3>' +
          '<div class="muted" style="margin-bottom:10px">Firaaq ma jiro — samee fasal si aad u bilowdo tartanka.</div>' +
          '<form id="season-form">' +
            '<div class="field"><label>Codadka fasalka</label><input id="season-name" placeholder="Tartanka 2026" required></div>' +
            '<div class="field"><label>Wareegyo la qorsheeyay</label><input id="season-rounds" type="number" min="1" max="30" value="6"></div>' +
            '<button class="btn primary block" type="submit">Samee Fasal</button>' +
          '</form>' +
        '</div>';
    } else {
      out += '<div class="section-t">' + esc(ov.season.name) + '</div>';
    }

    if (ov.warnings && ov.warnings.length) {
      out += '<div class="card"><ul class="warn-list">' +
        ov.warnings.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') +
        '</ul></div>';
    }

    if (ov.rounds.length) {
      out += '<div class="section-t">Wareegyo</div><div class="list">' +
        ov.rounds.map(function (r) {
          var openable = r.status === 'draft';
          return '<div class="row"><div class="grow">' +
            '<div class="t">Wareeg ' + r.roundNumber + '</div>' +
            '<div class="s">' + esc(r.date || 'Taariikh ma laha') + '</div></div>' +
            '<div class="right">' +
              '<span class="badge b-' + esc(r.status) + '">' + esc(r.label) + '</span>' +
              '<button class="btn sm" data-round-detail="' + esc(r.id) + '">Faahfaahin</button>' +
              (openable ? '<button class="btn sm amber" data-open-round="' + esc(r.id) + '">Fur</button>' : '') +
              (r.status !== 'draft' && r.status !== 'published' && r.status !== 'archived'
                ? '<button class="btn sm" data-enter-round="' + esc(r.id) + '">Geli</button>' : '') +
            '</div></div>';
        }).join('') +
      '</div>';
    } else if (ov.season) {
      out += '<div class="empty"><div class="big">◎</div>Wax wareegyo ah ma jiraan.</div>';
    }

    out += '<div class="mt"><button class="btn primary block" data-go-enter>' + ICONS.enter + ' Geli Xisaabta</button></div>';
    return out;
  }

  function homeTeacher(s) {
    var T = window.Taabuur;
    var dash = T.teacherDashboard(s.id);
    var out = '<div class="h2">Hoyga <span class="sub">Macallin</span></div>';
    if (!dash || dash.ok === false) {
      out += '<div class="card"><h3>' + esc(s.name || '') + '</h3>' +
        '<div class="muted">' + esc((dash && dash.error) || 'Maddaxda View lama siinin weli.') + '</div></div>';
    } else if (!dash.seasons.length) {
      out += '<div class="empty"><div class="big">◎</div>Fal firaaq ah ma jiro. Maamulka wuu soo dejin doonaa.</div>';
    } else {
      dash.seasons.forEach(function (sea) {
        out += '<div class="card"><h3>' + esc(sea.name) + '</h3>' +
          '<div class="cards-grid mb0">' +
            stat(String(sea.publishedCount) + '/' + String(sea.roundsPlanned), 'Wareegyo', '') +
            stat(String(sea.participantCount), 'Arday', 'amber') +
            stat(String(sea.xDesignated), 'Xiriiriye', 'blue') +
            stat(String(sea.savedRounds.length), 'La kaydiyay', 'rose') +
          '</div></div>';
      });
    }
    out += '<div class="mt"><button class="btn primary block" data-go-enter>' + ICONS.enter + ' Geli Xisaabta</button></div>';
    return out;
  }

  function homeParent(s) {
    var out = '<div class="h2">Hoyga <span class="sub">Waalid</span></div>';
    out += '<div class="card"><h3>' + esc(s.name || 'Waalid') + '</h3>' +
      '<div class="muted">Xogta carruurtaada iyo natiijada tartanka halkan ka eeg.</div></div>';
    var ids = s.children || [];
    if (ids.length) {
      out += '<div class="section-t">Carruurtaada</div><div class="list">' +
        ids.map(function (id) {
          var st = window.School.getStudent(id);
          if (!st) return '';
          return '<div class="row"><div class="grow"><div class="t">' + esc(st.name) + '</div>' +
            '<div class="s">' + esc(st.id) + ' &middot; ' + esc(st.className) + '</div></div></div>';
        }).join('') +
      '</div>';
    }
    out += '<div class="mt"><button class="btn block" data-go-results>Eeg Natiijada</button></div>';
    return out;
  }

  function stat(v, k, mod) {
    return '<div class="stat ' + (mod || '') + '"><div class="v">' + esc(v) + '</div><div class="k">' + esc(k) + '</div></div>';
  }

  /* ================= ENTER: pick round ================= */
  function viewEnterPick() {
    var T = window.Taabuur;
    var out = '<div class="h2">Geli Xisaabta</div>';
    var season = T.activeSeason();
    if (!season) {
      return out + '<div class="empty"><div class="big">◎</div>Fasal firaaq ah ma jiro.<br>Hoyga ku noqo oo maamulka samee fasal.</div>';
    }
    var rounds = T.listRounds(season.id);
    if (!rounds.length) {
      return out + '<div class="empty"><div class="big">◎</div>Wareegyo ma jiraan.</div>';
    }
    out += '<div class="muted" style="margin-bottom:10px">' + esc(season.name) + '</div><div class="list">' +
      rounds.map(function (r) {
        var canEnter = ['open', 'inProgress', 'ready', 'reopened'].indexOf(r.status) !== -1;
        return '<button class="row" ' + (canEnter ? 'data-round="' + esc(r.id) + '"' : 'data-round-detail="' + esc(r.id) + '"') + '>' +
          '<div class="grow"><div class="t">Wareeg ' + r.roundNumber + '</div>' +
          '<div class="s">' + esc(r.date || '') + '</div></div>' +
          '<div class="right"><span class="badge b-' + esc(r.status) + '">' + esc(T._roundStatusLabel(r.status)) + '</span>' + ICONS.chev + '</div>' +
        '</button>';
      }).join('') + '</div>';
    return out;
  }

  /* enter/entry dispatcher: round+class → entry, round → class pick, else round list */
  function viewEntryRoute(s) {
    if (entry && entry.roundId && entry.classId) return viewEntry(s);
    if (entry && entry.roundId) return viewClassPick(entry.roundId);
    return viewEnterPick();
  }

  /* ================= ENTER: pick class ================= */
  function viewClassPick(roundId) {
    var T = window.Taabuur;
    var round = T.getRound(roundId);
    if (!round) return '<div class="empty">Wareegga lama helin.</div>';
    var db = T._read();
    var out =
      '<button class="backlink" data-back-rounds>' + ICONS.back + ' Wareegyada</button>' +
      '<div class="h2">Wareeg ' + round.roundNumber + ' <span class="sub">' + esc(T._roundStatusLabel(round.status)) + '</span></div>';

    if (round.status === 'draft') {
      out += '<div class="empty"><div class="big">◌</div>Waxaa laga horreeyaa in wareegga la furo.<br>Maamulka wuu furayaa wareegga.</div>';
      return out;
    }

    out += '<div class="list">' + T.COMP_CLASSES.map(function (cc) {
      var cr = T._getClassResult(db, roundId, cc.id);
      var st = cr ? cr.status : 'notStarted';
      var sm = cr ? cr.studentMarks : 'draft';
      var cm = cr ? cr.classMarks : 'draft';
      var sub = [];
      if (sm === 'submitted') sub.push('Arday ✓');
      else if (sm === 'reopened') sub.push('Arday ↺');
      if (cm === 'submitted') sub.push('Fasal ✓');
      else if (cm === 'reopened') sub.push('Fasal ↺');
      return '<button class="row" data-class="' + cc.id + '">' +
        '<div class="grow"><div class="t">' + esc(cc.name) + '</div>' +
        '<div class="s">' + (sub.length ? esc(sub.join(' · ')) : 'Waxba la galiyay') + '</div></div>' +
        '<div class="right"><span class="badge b-' + esc(st) + '">' + esc(T._classStatusLabel(st)) + '</span>' + ICONS.chev + '</div>' +
      '</button>';
    }).join('') + '</div>';
    return out;
  }

  /* ================= ENTRY ================= */
  function ensureEntry(roundId, classId) {
    var T = window.Taabuur;
    if (entry && entry.roundId === roundId && entry.classId === classId && entry.draft) return entry;
    var db = T._read();
    var parts = T._participationsFor(db, roundId, classId);
    var base = {};
    parts.forEach(function (p) { if (p.rating != null) base[p.studentId] = p.rating; });
    var xr = T._xiriiriyeFor(db, roundId, classId);
    var cr = T._getClassResult(db, roundId, classId);
    var critNow = {};
    T._criteriaResultsFor(db, roundId, classId).forEach(function (c) { critNow[c.criterionId] = c.result; });
    entry = {
      roundId: roundId, classId: classId, tab: 'students', q: '',
      draft: Object.assign({}, base), touched: {},
      base: base,
      xir: {
        studentId: xr ? xr.studentId : '',
        participated: xr && xr.participated === true ? 'true' : xr && xr.participated === false ? 'false' : ''
      },
      classDraft: {
        startAt: cr ? isoToLocalInput(cr.startAt) : '',
        endAt: cr ? isoToLocalInput(cr.endAt) : '',
        judgeMark: cr && cr.judgeMark != null ? String(cr.judgeMark) : '',
        criteria: critNow,
        reason: ''
      },
      reason: ''
    };
    return entry;
  }

  function viewEntry(s) {
    var T = window.Taabuur;
    if (!entry) return viewEnterPick();
    var round = T.getRound(entry.roundId);
    if (!round) return '<div class="empty">Wareegga lama helin.</div>';
    var e2 = ensureEntry(entry.roundId, entry.classId);
    var cc = T._compClass(entry.classId);
    var out =
      '<button class="backlink" data-back-classes>' + ICONS.back + ' Fasallada</button>' +
      '<div class="h2">Wareeg ' + round.roundNumber + ' · ' + esc(cc ? cc.name : entry.classId) + '</div>' +
      '<div class="tabs" id="entry-tabs">' +
        '<button data-tab="students" class="' + (e2.tab === 'students' ? 'on' : '') + '">Arday</button>' +
        '<button data-tab="class" class="' + (e2.tab === 'class' ? 'on' : '') + '">Fasalka</button>' +
      '</div>' +
      '<div id="entry-body">' + (e2.tab === 'students' ? entryStudents(round, e2) : entryClass(round, e2)) + '</div>';
    return out;
  }

  /* ---- students tab ---- */
  function entryStudents(round, e2) {
    var T = window.Taabuur;
    var guard = T.searchStudents(round.id, e2.classId, '');
    if (!guard || guard.ok === false) {
      return '<div class="empty"><div class="big">🔒</div>' + esc((guard && guard.error) || 'Gelitaan lama helay') + '</div>';
    }
    var db = T._read();
    var cr = T._getClassResult(db, round.id, e2.classId);
    var out = '';

    if (cr && cr.studentMarks === 'submitted') {
      out += '<div class="card tight" style="background:var(--t-warn-bg);border-color:#FDE68A">' +
        '<div class="muted" style="color:#92400E"><b>Waa la gudbiyay.</b> Wax beddelka wuxuu u baahan yahay sabab.</div>' +
        '<div class="field mt" style="margin-bottom:0"><label>Sababta beddelka</label>' +
        '<input class="x" id="stu-reason" placeholder="Sabab…" value="' + esc(e2.reason) + '"></div>' +
      '</div>';
    }

    /* Xiriiriye */
    var className = T._compClass(e2.classId).schoolClass;
    var studs = window.School.listStudents({ className: className, status: 'active' });
    var xr = T._xiriiriyeFor(db, round.id, e2.classId);
    out += '<div class="card"><h3>Xiriiriye <span class="badge b-x" style="margin-left:6px">X</span></h3>' +
      '<div class="field"><label>Ardayga</label><select id="xir-student">' +
        '<option value="">— dooro —</option>' +
        studs.map(function (st) {
          return '<option value="' + esc(st.id) + '" ' + (e2.xir.studentId === st.id ? 'selected' + (xr && xr.studentId === st.id ? ' data-cur="1"' : '') : '') + '>' +
            esc(st.name) + ' (' + esc(st.id) + ')</option>';
        }).join('') +
      '</select></div>' +
      '<div class="field mb0"><label>Ma qayb-galay?</label><select id="xir-part">' +
        '<option value="" ' + (e2.xir.participated === '' ? 'selected' : '') + '>— dooro —</option>' +
        '<option value="true" ' + (e2.xir.participated === 'true' ? 'selected' : '') + '>Haa</option>' +
        '<option value="false" ' + (e2.xir.participated === 'false' ? 'selected' : '') + '>May</option>' +
      '</select>' +
      (xr ? '<div class="hint">Hadda: ' + esc((window.School.getStudent(xr.studentId) || {}).name || xr.studentId) +
        ' · ' + (xr.participated === true ? 'wuu qayb-galay' : xr.participated === false ? 'ma qayb-gelin' : 'waa la xaqiijin') + '</div>' : '') +
      '</div></div>';

    /* search + list */
    out += '<div class="searchbox">' + ICONS.search +
      '<input id="stu-search" placeholder="Raadi arday (magac ama ID)…" value="' + esc(e2.q) + '" autocomplete="off"></div>' +
      '<div class="card tight mb0" style="padding:0;overflow:hidden"><div id="stu-list">' + studentRows(round, e2) + '</div></div>';

    /* actions */
    out += '<div class="actionbar">' +
      '<button class="btn" id="stu-submit">Gudbi</button>' +
      '<button class="btn primary" id="stu-save">Kaydi</button>' +
    '</div>';
    return out;
  }

  function studentRows(round, e2) {
    var T = window.Taabuur;
    var guard = T.searchStudents(round.id, e2.classId, e2.q);
    if (!guard || guard.ok === false) {
      return '<div class="empty" style="border:none">' + esc((guard && guard.error) || 'Khaldan') + '</div>';
    }
    if (!guard.students.length) {
      return '<div class="empty" style="border:none">Arday lama helin' + (e2.q ? ' "' + esc(e2.q) + '"' : '') + '.</div>';
    }
    var xrId = e2.xir.studentId;
    return guard.students.map(function (st) {
      var r = e2.draft[st.id];
      var isX = xrId === st.id;
      return '<div class="stu" data-sid="' + esc(st.id) + '">' +
        '<div class="grow"><div class="nm">' + esc(st.name) +
          (isX ? ' <span class="badge b-x xir">X</span>' : '') + '</div>' +
          '<div class="id">' + esc(st.id) + (e2.touched[st.id] ? ' · <b style="color:var(--t-primary-d)">la beddelay</b>' : '') + '</div></div>' +
        '<div class="rating">' +
          rateBtn(st.id, 1, r === 1, 'L') +
          rateBtn(st.id, 2, r === 2, 'D') +
          rateBtn(st.id, 3, r === 3, 'F') +
        '</div>' +
      '</div>';
    }).join('');
  }

  function rateBtn(sid, val, on, lbl) {
    return '<button class="r' + val + (on ? ' on' : '') + '" data-rate="' + esc(sid) + '" data-v="' + val + '">' + lbl + '</button>';
  }

  /* ---- class tab ---- */
  function entryClass(round, e2) {
    var T = window.Taabuur;
    var db = T._read();
    var cr = T._getClassResult(db, round.id, e2.classId);
    var cd = e2.classDraft;
    var out = '';

    if (cr && cr.status === 'absent') {
      out += '<div class="card" style="background:var(--t-err-bg);border-color:#FECACA">' +
        '<b style="color:var(--t-err)">Fasalka wuu ka maqan yahay.</b></div>';
      return out;
    }

    var stBadge = cr ? cr.status : 'notStarted';
    var badges = '<div class="chiprow">' +
      '<span class="badge b-' + esc(stBadge) + '">' + esc(T._classStatusLabel(stBadge)) + '</span>' +
      (cr && cr.studentMarks === 'submitted' ? '<span class="badge b-submitted">Arday ✓</span>' : '') +
      (cr && cr.classMarks === 'submitted' ? '<span class="badge b-submitted">Fasal ✓</span>' : '') +
      (cr && cr.classMarks === 'reopened' ? '<span class="badge b-reopened">Fasal ↺</span>' : '') +
    '</div>';
    out += badges;

    if (cr && cr.classMarks === 'submitted') {
      out += '<div class="card tight" style="background:var(--t-warn-bg);border-color:#FDE68A">' +
        '<div class="muted" style="color:#92400E"><b>Waa la gudbiyay.</b> Beddelka wuxuu u baahan yahay sabab.</div>' +
        '<div class="field mt" style="margin-bottom:0"><label>Sababta beddelka</label>' +
        '<input id="cls-reason" placeholder="Sabab…" value="' + esc(cd.reason) + '"></div>' +
      '</div>';
    }

    out += '<div class="card"><h3>Waqtiga</h3>' +
      '<div class="field"><label>Bilow</label><input id="cls-start" type="datetime-local" value="' + esc(cd.startAt) + '"></div>' +
      '<div class="field mb0"><label>Dhammaad</label><input id="cls-end" type="datetime-local" value="' + esc(cd.endAt) + '"></div>' +
    '</div>';

    out += '<div class="card" style="padding:0;overflow:hidden"><div style="padding:13px 14px 4px"><h3 style="margin:0">Criteriyada</h3></div>' +
      round.criteria.map(function (c) {
        var v = cd.criteria[c.id];
        return '<div class="crit" data-cid="' + esc(c.id) + '">' +
          '<div class="grow"><div class="lb">' + esc(c.label) + '</div><div class="pt">' + c.points + ' dhibcood</div></div>' +
          '<div class="toggle">' +
            '<button class="yes' + (v === 'fulfilled' ? ' on' : '') + '" data-cr="' + esc(c.id) + '" data-res="fulfilled">✔</button>' +
            '<button class="no' + (v === 'notFulfilled' ? ' on' : '') + '" data-cr="' + esc(c.id) + '" data-res="notFulfilled">✖</button>' +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>';

    out += '<div class="card"><div class="field mb0"><label>Dhibco Macallin (' + round.settings.judgeMax + ' ugu badan)</label>' +
      '<input id="cls-judge" type="number" min="1" max="' + round.settings.judgeMax + '" step="1" value="' + esc(cd.judgeMark) + '" placeholder="1–' + round.settings.judgeMax + '"></div></div>';

    /* live preview (needs db state — recompute from current draft values where possible) */
    var pv = T.previewClassScore(round.id, e2.classId);
    if (pv) {
      out += '<div class="preview-box"><div class="pv-t">Horudhac</div>' +
        '<div class="pv-big">' + (pv.classTotal != null ? pv.classTotal : '—') + ' / ' + round.settings.roundTotal + '</div>' +
        '<div class="muted" style="color:var(--t-primary-d)">Nidaam: ' + (pv.systemScore != null ? pv.systemScore : '—') +
        ' · Waqtiga: ' + (pv.timeDeduction != null ? pv.timeDeduction : '—') + '</div></div>';
    } else {
      out += '<div class="preview-box"><div class="pv-t">Horudhac</div>' +
        '<div class="muted" style="color:var(--t-primary-d)">Kaydinta ka dib ayaa la tirinayaa.</div></div>';
    }

    out += '<div class="actionbar">' +
      '<button class="btn" id="cls-submit">Gudbi</button>' +
      '<button class="btn primary" id="cls-save">Kaydi</button>' +
    '</div>';
    return out;
  }

  /* ================= RESULTS (P3 list) ================= */
  function viewResults(s) {
    var T = window.Taabuur;
    var rounds = T.listRounds().filter(function (r) { return r.status === 'published'; });
    var out = '<div class="h2">Natiijooyinka</div>';
    if (!rounds.length) {
      return out + '<div class="empty"><div class="big">◎</div>Wax natiijo la daabacay ma jiraan.<br>' +
        'Wareegga dhammaadka ka dib halkan ayay ka soo bixi doonaan.</div>';
    }
    out += '<div class="list">' + rounds.map(function (r) {
      return '<button class="row" data-pub="' + esc(r.id) + '">' +
        '<div class="grow"><div class="t">Wareeg ' + r.roundNumber + '</div>' +
        '<div class="s">' + esc(r.date || r.publishedAt || '') + '</div></div>' +
        '<div class="right"><span class="badge b-published">La daabacay</span>' + ICONS.chev + '</div>' +
      '</button>';
    }).join('') + '</div>';
    return out;
  }

  /* ================= MORE (Taabuur sub views) ================= */
  function subBack(label) {
    return '<button class="backlink" data-back-sub>' + ICONS.back + ' Dheeraad</button>' +
      '<div class="h2">' + esc(label) + '</div>';
  }

  function viewParticipants(s) {
    var T = window.Taabuur;
    var rows = [], count = 0;
    if (s.role === 'admin') {
      var ov = T.overview();
      if (!ov || ov.ok === false) return subBack('Qayb-qaadashayaal') +
        '<div class="empty">' + esc((ov && ov.error) || 'Ma arki karo') + '</div>';
      rows = ov.participationList || [];
      count = ov.participationCount || 0;
    } else {
      var dash = T.teacherDashboard(s.id);
      if (!dash || dash.ok === false) return subBack('Qayb-qaadashayaal') +
        '<div class="empty">' + esc((dash && dash.error) || 'Ma arki karo') + '</div>';
      var sea = (dash.seasons || [])[0];
      rows = sea ? (sea.participants || []) : [];
      count = rows.length;
    }
    var out = subBack('Qayb-qaadashayaal');
    out = out.replace('<div class="h2">Qayb-qaadashayaal</div>',
      '<div class="h2">Qayb-qaadashayaal <span class="sub">' + count + '</span></div>');
    if (!rows.length) {
      return out + '<div class="empty"><div class="big">◎</div>Ma jiraan qayb-qaadayaal weli — ' +
        'natiijo la daabacay markii la helo halkan ka soo bixi doonaan.</div>';
    }
    out += '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>Arday</th><th>Fasal</th><th class="num">Dhacyo</th><th>Wareegyo</th><th class="num">Ku soo noqo</th>' +
      '</tr></thead><tbody>' +
      rows.map(function (p) {
        return '<tr><td><b>' + esc(p.name) + '</b>' + (p.studentId ? '<div class="s">' + esc(p.studentId) + '</div>' : '') + '</td>' +
          '<td>' + esc(p.className || '') + '</td>' +
          '<td class="num">' + (p.count != null ? p.count : (p.rounds || []).length) + '</td>' +
          '<td>' + esc((p.rounds || []).join(', ')) + '</td>' +
          '<td class="num">' + (p.repeats || 0) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return out;
  }

  function viewXiriiriye(s) {
    var T = window.Taabuur;
    var out = subBack('Xiriiriye');
    if (s.role === 'admin') {
      var ov = T.overview();
      if (!ov || ov.ok === false) return out + '<div class="empty">' + esc((ov && ov.error) || 'Ma arki karo') + '</div>';
      var list = ov.xiriiriyeList || [];
      out += '<div class="kv"><span class="k">Waa magacaawday</span><span class="v">' + (ov.xDesignated || 0) + '</span></div>' +
        '<div class="kv"><span class="k">Waa xaqiijiyay</span><span class="v">' + (ov.xConfirmed || 0) + '</span></div>';
      if (!list.length) return out + '<div class="empty"><div class="big">◎</div>Ma jiro Xiriiriye weli.</div>';
      out += '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>Arday</th><th>Fasal</th><th>Fasalka</th><th class="num">Wareeg</th><th>Xaalad</th>' +
        '</tr></thead><tbody>' +
        list.map(function (x) {
          return '<tr><td><b>' + esc(x.name) + '</b>' + (x.studentId ? '<div class="s">' + esc(x.studentId) + '</div>' : '') + '</td>' +
            '<td>' + esc(x.className || '') + '</td>' +
            '<td>' + esc(x.seasonName || '') + '</td>' +
            '<td class="num">' + (x.roundNumber != null ? x.roundNumber : '—') + '</td>' +
            '<td>' + (x.confirmed
              ? '<span class="badge b-published">Xaqiijiyay</span>'
              : '<span class="badge b-inProgress">Sugaya</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      return out;
    }
    /* teacher: compact season xList */
    var dash = T.teacherDashboard(s.id);
    if (!dash || dash.ok === false) return out + '<div class="empty">' + esc((dash && dash.error) || 'Ma arki karo') + '</div>';
    var sea = (dash.seasons || [])[0];
    var xlist = sea ? (sea.xList || []) : [];
    out += '<div class="kv"><span class="k">Waa magacaawday</span><span class="v">' + (sea ? sea.xDesignated || 0 : 0) + '</span></div>' +
      '<div class="kv"><span class="k">Waa xaqiijiyay</span><span class="v">' + (sea ? sea.xConfirmed || 0 : 0) + '</span></div>';
    if (!xlist.length) return out + '<div class="empty"><div class="big">◎</div>Ma jiro Xiriiriye weli.</div>';
    out += '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>Arday</th><th>Fasal</th><th class="num">Dhacyo</th></tr></thead><tbody>' +
      xlist.map(function (x) {
        return '<tr><td><b>' + esc(x.name) + '</b></td><td>' + esc(x.className || '') + '</td>' +
          '<td class="num">' + (x.count || 0) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return out;
  }

  function viewNotes(s) {
    var out = subBack('Qoraallada');
    if (s.role === 'admin') {
      out += '<div class="card"><h3>Qoraal cusub</h3>' +
        '<form id="note-form"><div class="field"><label>Qoraal</label>' +
        '<textarea id="note-msg" rows="3" placeholder="Qoraal…" required></textarea></div>' +
        '<button class="btn primary block" type="submit">Soo dir</button></form></div>';
    }
    var notes = window.School.listTaabuurNotes();
    if (!notes.length) return out + '<div class="empty"><div class="big">◎</div>Weli qoraal ma jiraan.</div>';
    out += '<div class="list">' + notes.map(function (n) {
      return '<div class="note-item"><div class="msg">' + esc(n.message) + '</div>' +
        '<div class="meta">' + esc((n.createdAt || '').slice(0, 16).replace('T', ' ')) +
        (n.createdBy ? ' · ' + esc(n.createdBy) : '') + '</div></div>';
    }).join('') + '</div>';
    return out;
  }

  /* ================= ROUND DETAIL ================= */
  function publishedBody(s, round, pub) {
    var T = window.Taabuur;
    var out = '';
    if (pub) out += T.publishedResultHTML(pub, { header: false });
    else out += '<div class="empty"><div class="big">◎</div>Natiijada lama soo bandhigin.</div>';
    if (round.history && round.history.length) {
      out += '<div class="section-t">Taariikhda daabacadda (' + round.history.length + ')</div><div class="list">' +
        round.history.slice().reverse().map(function (h, i) {
          var n = round.history.length - i;
          return '<div class="row"><div class="grow"><div class="t">Daabacadda ' + n + '</div>' +
            '<div class="s">' + esc(h.reopenReason || '') + '</div></div>' +
            '<div class="right"><div class="s">' + esc(String(h.publishedAt || '').slice(0, 10)) +
            ' → ' + esc(String(h.reopenedAt || '').slice(0, 10)) + '</div></div></div>';
        }).join('') + '</div>';
    }
    if (s.role === 'admin') {
      out += '<div class="card"><h3>Fur mar kale</h3>' +
        '<div class="muted" style="margin-bottom:8px">Natiijada hore waa la kaydin doonaa taariikhda.</div>' +
        '<div class="field"><label>Sababta</label><input id="reopen-reason" placeholder="Sabab…"></div>' +
        '<button class="btn amber block" id="reopen-save">Fur Wareegga</button></div>';
    }
    return out;
  }

  function monitorTable(round) {
    var T = window.Taabuur;
    var m = T.monitorRound(round.id);
    if (!m || m.ok === false) {
      return '<div class="warn-banner">' + esc((m && m.error) || 'Ma jiraan xog fasal') + '</div>';
    }
    var isAdmin = window.School.session().role === 'admin';
    var out = '<div class="section-t">Xaaladda fasallada</div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>Fasal</th><th>Xaalad</th><th>Arday</th><th>Fasal</th><th class="num">Dadka</th>' +
      '<th>Xiriiriye</th><th class="num">Macallin</th><th class="num">Dhibco</th>' +
      (isAdmin ? '<th></th>' : '') + '</tr></thead><tbody>';
    (m.classes || []).forEach(function (c) {
      out += '<tr>' +
        '<td><b>' + esc(c.name) + '</b></td>' +
        '<td><span class="badge b-' + esc(c.status) + '">' + esc(c.statusLabel || c.status) + '</span></td>' +
        '<td><span class="badge b-' + esc(c.studentMarks || 'notStarted') + '">' + esc(c.studentMarks || '—') + '</span></td>' +
        '<td><span class="badge b-' + esc(c.classMarks || 'notStarted') + '">' + esc(c.classMarks || '—') + '</span></td>' +
        '<td class="num">' + (c.participants != null ? c.participants : '—') + '</td>' +
        '<td>' + esc(c.xiriiriye || '—') + '</td>' +
        '<td class="num">' + (c.judgeMark != null ? c.judgeMark : '—') + '</td>' +
        '<td class="num">' + (c.classTotal != null ? c.classTotal : '—') + '</td>' +
        (isAdmin ? '<td>' + (c.status === 'absent'
          ? '<button class="btn sm" data-clear-absent="' + esc(c.classId) + '">Soo celi</button>'
          : '<button class="btn sm amber" data-absent="' + esc(c.classId) + '">Ka maqan</button>') + '</td>' : '') +
        '</tr>';
    });
    out += '</tbody></table></div>';
    return out;
  }

  function finalizerRow(round) {
    var teachers = window.School.listTeachers();
    var cur = round.finalizerId || '';
    return '<div class="card"><h3>Qofka dhammaystiraya</h3>' +
      '<div class="muted" style="margin-bottom:8px">Maamulka wuu dhammaystiri karaa mar kasta; macallinka wuxuu u baahan yahay awoodda Finalize.</div>' +
      '<select id="finalizer-sel"><option value="">— Maamulka —</option>' +
      teachers.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (cur === t.id ? ' selected' : '') + '>' +
          esc(t.name || t.id) + '</option>';
      }).join('') + '</select></div>';
  }

  function tiePanel(st, round) {
    var T = window.Taabuur;
    if (tieOrderRound !== round.id) {
      tieOrderRound = round.id;
      tieOrder = (st.tieRecord && Array.isArray(st.tieRecord.order) &&
        st.tieRecord.order.length === T.COMP_CLASSES.length)
        ? st.tieRecord.order.slice()
        : T.COMP_CLASSES.map(function (c) { return c.id; });
    }
    var nameOf = function (id) {
      var cls = (st.classes || []).filter(function (x) { return x.classId === id; })[0];
      var cc = T._compClass(id);
      return cls ? cls.name : (cc ? cc.name : id);
    };
    return '<div class="card"><h3>Xalka Xisaabta (Tie)</h3>' +
      '<div class="muted" style="margin-bottom:8px">Dhibco isku mid ah — kala sooc hore u socodsi.</div>' +
      '<div class="tie-order" id="tie-order">' +
      tieOrder.map(function (id, i) {
        return '<div class="tie-item"><span class="tie-pos">' + (i + 1) + '</span>' +
          '<span class="grow">' + esc(nameOf(id)) + '</span>' +
          '<button class="btn sm" data-tie-move="up" data-idx="' + i + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="btn sm" data-tie-move="down" data-idx="' + i + '"' +
          (i === tieOrder.length - 1 ? ' disabled' : '') + '>↓</button></div>';
      }).join('') + '</div>' +
      '<div class="field mt"><label>Sababta</label><input id="tie-reason" placeholder="Sabab…"></div>' +
      '<button class="btn primary block" id="tie-save">Kaydi Horyaalka</button></div>';
  }

  function bestPanel(pfx, title, cands, current, saveLabel) {
    var S = window.School;
    var out = '<div class="card"><h3>' + esc(title) + '</h3>';
    if (current) {
      var curName = current.noAward
        ? 'Abaalmarin ma la siin — ' + esc(current.noAwardReason || '')
        : esc(((S.getStudent(current.studentId) || {}).name) || current.studentId || '');
      out += '<div class="hint">Hadda: <b>' + curName + '</b></div>';
    }
    if (!cands.length) {
      out += '<div class="muted">Candids ma jiraan.</div>';
    } else {
      out += cands.map(function (c) {
        var checked = current && !current.noAward && current.studentId === c.studentId ? ' checked' : '';
        return '<label class="cand-row"><input type="radio" name="' + pfx + '" value="' +
          esc(c.studentId) + '"' + checked + '>' +
          '<span class="cand-name">' + esc(c.name) + '</span>' +
          '<span class="muted">' + esc(c.className || '') + '</span></label>';
      }).join('');
    }
    out += '<label class="cand-row cand-noaward"><input type="radio" name="' + pfx +
      '" value="__none__"' + (current && current.noAward ? ' checked' : '') +
      '><span class="cand-name">Abaalmarin la\' siin</span></label>';
    out += '<div class="field"><label>Sababta (haddii aan la siin)</label>' +
      '<input id="' + pfx + '-reason" placeholder="Sabab…"></div>' +
      '<button class="btn primary block" id="' + pfx + '-save">' + esc(saveLabel) + '</button></div>';
    return out;
  }

  function rankingTable(st) {
    var rows = (st.ranking && st.ranking.ranked || []).map(function (r) {
      var cls = (st.classes || []).filter(function (c) { return c.classId === r.classId; })[0];
      return '<tr><td class="num"><b>' + r.rank + '</b></td>' +
        '<td><b>' + esc(cls ? cls.name : r.classId) + '</b>' +
        (r.absent ? ' <span class="badge b-absent">Ka maqan</span>' : '') + '</td>' +
        '<td>' + esc(r.medal || '—') + '</td>' +
        '<td class="num">' + (r.classTotal != null ? r.classTotal : '—') + '</td></tr>';
    }).join('');
    return '<div class="section-t">Horyaalka</div><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th class="num">#</th><th>Fasal</th><th>Calaamad</th><th class="num">Dhibco</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function finalizePanel(round, s) {
    var T = window.Taabuur;
    var st = T.finalizationStatus(round.id);
    if (!st || st.ok === false) {
      return '<div class="warn-banner">' + esc((st && st.error) || 'Xogtan lama helin') + '</div>';
    }
    var out;
    if (st.ready) {
      out = '<div class="ok-banner"><b>Waa diyaar!</b> Dhammaan shuruudaha waa la buuxiyay.</div>';
    } else {
      out = '<div class="warn-banner"><b>Weli ma diyaar:</b><ul>' +
        (st.blockers || []).map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') +
        '</ul></div>';
    }
    if (st.tiePending) out += tiePanel(st, round);
    out += rankingTable(st);
    out += bestPanel('bs', 'Abaalmarinta Ardayga', st.goodStudents || [], st.bestStudent,
      'Kaydi Abaalmarinta');
    out += bestPanel('bx', 'Abaalmarinta Xiriiriyaha', st.xCandidates || [], st.bestXiriiriye,
      'Kaydi Abaalmarinta');
    out += '<button class="btn primary block" id="fin-submit"' +
      (st.canFinalize && st.ready ? '' : ' disabled') + '>Dhammaystir &amp; Daabac</button>';
    if (!st.canFinalize) {
      out += '<div class="muted center mt">Dhammaystirista wuxuu u baahan yahay awoodda Finalize ama Maamulka.</div>';
    }
    return out;
  }

  function liveBody(s, round) {
    var out = '';
    var isAdmin = s.role === 'admin';
    if (round.status === 'draft') {
      out += isAdmin
        ? '<div class="empty"><div class="big">◌</div>Wareegga wuu diyaar ma aha.<br>' +
          '<button class="btn amber mt" data-open-round="' + esc(round.id) + '">Fur Wareegga</button></div>'
        : '<div class="empty"><div class="big">◌</div>Maamulka wuu furayaa wareegga.</div>';
      return out;
    }
    out += monitorTable(round);
    if (isAdmin && ['published', 'archived'].indexOf(round.status) === -1) {
      out += finalizerRow(round);
    }
    out += finalizePanel(round, s);
    if (isAdmin && ['open', 'inProgress', 'ready'].indexOf(round.status) !== -1) {
      out += '<div class="round-actions"><button class="btn danger block" id="round-close">Xir Wareegga</button></div>' +
        '<div class="muted center">Xirista waa noqosho uu wareegga u noqdo draft.</div>';
    }
    return out;
  }

  function viewRound(s) {
    var T = window.Taabuur;
    if (!detail) return viewHome(s);
    var round = T.getRound(detail);
    if (!round) return '<div class="empty">Wareegga lama helin.</div>';
    if (detailFrom === 'enter' || detailFrom === 'entry') view = 'round';
    var back = '<button class="backlink" data-back-round>' + ICONS.back + ' ' +
      (detailFrom === 'results' ? 'Natiijada' :
        (detailFrom === 'enter' || detailFrom === 'entry') ? 'Geli Xisaabta' : 'Hoyga') + '</button>';
    var head = back + '<div class="h2">Wareeg ' + round.roundNumber +
      ' <span class="sub">' + esc(T._roundStatusLabel(round.status)) + '</span></div>';
    if (round.status === 'published') {
      return head + publishedBody(s, round, T.publicRoundResult(round.id));
    }
    return head + liveBody(s, round);
  }

  /* ================= MORE ================= */
  /* ================= per-user theme / profile helpers =================
   * Theme is local-only, keyed per account — never shared across sessions
   * and never read from the global admin-controlled db.theme. */
  function themeKey() {
    var sess = window.School && window.School.session();
    return (sess && sess.role)
      ? 'gallayr_taabuur_theme_v1:' + sess.role + ':' + sess.id
      : 'gallayr_taabuur_theme_v1';
  }

  function getThemePref() {
    try {
      var v = window.localStorage.getItem(themeKey());
      if (v == null) v = window.localStorage.getItem('gallayr_taabuur_theme_v1'); /* legacy global */
      return (v === 'dark' || v === 'light' || v === 'system') ? v : 'system';
    } catch (e) { return 'system'; }
  }

  function resolveThemeDOM(mode) {
    var el = document.documentElement;
    if (mode === 'dark' || mode === 'light') { el.dataset.theme = mode; return; }
    delete el.dataset.theme;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
      el.dataset.theme = 'dark';
  }

  function setThemePref(mode) {
    mode = (mode === 'dark' || mode === 'light') ? mode : 'system';
    try { window.localStorage.setItem(themeKey(), mode); } catch (e) { /* storage full: DOM still applies */ }
    resolveThemeDOM(mode);
  }

  /* read-only profile avatar from the local school db (same mechanism the
   * website uses: cleanImage data-URLs on the user record). No write side
   * effects — safe to call on every render. */
  function myAvatar() {
    var sess = window.School && window.School.session();
    if (!sess || (sess.role !== 'admin' && sess.role !== 'teacher')) return '';
    try {
      var db = JSON.parse(window.localStorage.getItem('gallayr_school_db_v1') || 'null');
      if (!db) return '';
      if (sess.role === 'admin') return (db.admin && db.admin.avatar) || '';
      var list = db.teachers || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === sess.id) return list[i].avatar || '';
      }
    } catch (e) { /* corrupted storage: fall back to initials */ }
    return '';
  }

  function initialsOf(name) {
    var parts = String(name || '').trim().split(/\s+/);
    var out = '';
    for (var i = 0; i < parts.length && i < 2; i++) if (parts[i]) out += parts[i].charAt(0);
    return (out || '?').toUpperCase();
  }

  /* downscale to a small JPEG data-URL before storing (never keep the raw
   * camera file; cleanImage caps at 1.5 MB) */
  function shrinkImage(file, cb) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      var max = 256;
      var w = img.width || max, h = img.height || max;
      var scale = Math.min(1, max / Math.max(w, h));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * scale));
      c.height = Math.max(1, Math.round(h * scale));
      var ctx = c.getContext('2d');
      if (!ctx) { URL.revokeObjectURL(url); cb(null); return; }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      var data = null;
      try { data = c.toDataURL('image/jpeg', 0.82); } catch (e) { cb(null); return; }
      if (data && data.length > 1450000) {
        try { data = c.toDataURL('image/jpeg', 0.6); } catch (e2) { data = null; }
      }
      cb(data && data.length <= 1500000 ? data : null);
    };
    img.onerror = function () { URL.revokeObjectURL(url); cb(null); };
    img.src = url;
  }

  function saveAvatar(dataUrl) {
    var s = window.School.session();
    if (!s) return;
    var res;
    if (s.role === 'admin') res = window.School.updateAdminProfile({ avatar: dataUrl });
    else if (s.role === 'teacher') res = window.School.updateTeacherProfile(s.id, { avatar: dataUrl });
    else return;
    if (res && res.ok) {
      toast(dataUrl ? 'Sawirka waa la kaydiyay' : 'Sawirka waa la saaray', 'ok');
      render();
    } else {
      toast((res && res.error) || 'Sawirka lama kaydin', 'err');
    }
  }

  /* journal / storage-mode disclosure (Plan H: sqlite vs localStorage fallback) */
  function journalInfo() {
    try {
      if (window.TaabuurJournal && typeof window.TaabuurJournal.status === 'function')
        return window.TaabuurJournal.status();
    } catch (e) { /* journal not ready */ }
    return null;
  }

  function viewMore(s) {
    var st = window.SupabaseSync.getStatus();
    var ss = syncState(st);
    var out = '<div class="h2">Dheeraad</div>';

    /* ---- profile: avatar + identity + logout ---- */
    var av = myAvatar();
    out += '<div class="card"><div class="prof">' +
      '<div class="avatar">' + (av
        ? '<img alt="" src="' + esc(av) + '">'
        : '<span class="ini">' + esc(initialsOf(s.name)) + '</span>') + '</div>' +
      '<div class="grow"><h3>' + esc(s.name || '') + '</h3>' +
      '<div class="muted">' + (ROLE_LABEL[s.role] || s.role) +
        (s.id ? ' · ' + esc(s.id) : '') + '</div></div></div>' +
      (s.role === 'admin' || s.role === 'teacher'
        ? '<div class="mt actions-row">' +
            '<button class="btn sm" id="av-change">Beddel sawirka</button>' +
            (av ? '<button class="btn sm danger" id="av-remove">Ka saar</button>' : '') +
          '</div><input type="file" id="av-file" accept="image/*" hidden>'
        : '<div class="muted mt">Ma guulaysato inaad sawirka beddesho.</div>') +
      '<div class="mt"><button class="btn danger block" id="btn-logout">Soo bixid</button></div></div>';

    /* ---- theme & appearance (per-user, local-only, immediate) ---- */
    var pref = getThemePref();
    out += '<div class="card"><h3>Muuqaalka</h3>' +
      '<div class="seg" id="theme-seg">' +
        '<button data-th="system" class="' + (pref === 'system' ? 'on' : '') + '">Nidaamka</button>' +
        '<button data-th="light" class="' + (pref === 'light' ? 'on' : '') + '">Khadka</button>' +
        '<button data-th="dark" class="' + (pref === 'dark' ? 'on' : '') + '">Mugdiga</button>' +
      '</div>' +
      '<div class="muted">Mawduuca wuu ku xiran yahay xisaabtaada keliya; xisaab kale way ka duwan tahay. ' +
      'Wuxuu ku keydsan yahay telefoon-kaan.</div></div>';

    /* ---- notifications settings (all roles) ---- */
    var pstat = (window.PushBridge && window.PushBridge.status) ? window.PushBridge.status() : null;
    if (pstat && pstat.fcmNote) {
      out += '<div class="card"><h3>Ogeysiisyada fog</h3>' +
        '<div class="muted">' + esc(pstat.fcmNote) + '</div></div>';
    }
    /* permission card — hidden until async permissionState says it is needed */
    out += '<div class="card" id="ntf-perm-card" hidden>' +
      '<h3>Ogeysiisyada telefoonka</h3>' +
      '<div class="muted">Ogeysiis cusub ayaa telefoonka lagugu soo diri doonaa ogolaansho la siiyo. ' +
      'Ogeysiis kasta app-ku wuu ku jiraa khadkiisa xitaa adigoon ogolaansho haynin.</div>' +
      '<div class="mt"><button class="btn primary block" id="ntf-perm">Sii ogolaanshaha</button></div>' +
    '</div>';

    /* Taabuur sub views (admin + teacher) */
    if (s.role === 'admin' || s.role === 'teacher') {
      out += '<div class="section-t">Taabuur</div><div class="list">' +
        [['participants', 'Qayb-qaadashayaal', '◎'],
         ['xiriiriye', 'Xiriiriye', '◇'],
         ['notes', 'Qoraallada', '✎']].map(function (x) {
          return '<button class="row" data-sub="' + x[0] + '">' +
            '<div class="grow"><div class="t">' + x[2] + ' ' + x[1] + '</div></div>' +
            '<div class="right">' + ICONS.chev + '</div></button>';
        }).join('') + '</div>';
    }

    /* notifications inbox (all roles) */
    var unreadN = window.School.unreadNotificationCount();
    out += '<div class="section-t">Ogeysiis</div><div class="list">' +
      '<button class="row" data-sub="notifications">' +
        '<div class="grow"><div class="t">' + ICONS.bell + ' Ogeysiisyada</div>' +
        (unreadN ? '<div class="s">' + unreadN + ' cusub</div>' : '') + '</div>' +
        '<div class="right">' + (unreadN ? '<span class="badge b-open">' + unreadN + '</span>' : '') +
        ICONS.chev + '</div>' +
      '</button></div>';

    /* ---- Sync Center ---- */
    var jr = journalInfo();
    out += '<div class="card"><h3>Isku-xirnaanta</h3>' +
      '<div class="kv"><span class="k">Xaalad</span><span class="v"><span class="badge ' +
        (ss.cls === 's-ok' ? 'b-published' : ss.cls === 's-err' ? 'b-absent' : ss.cls === 's-dirty' ? 'b-inProgress' : 'b-draft') +
        '">' + esc(ss.lbl) + '</span></span></div>' +
      '<div class="kv"><span class="k">Internet</span><span class="v">' + (st.online ? 'Haa' : 'Maya') + '</span></div>' +
      (st.dirty
        ? '<div class="kv"><span class="k">La sugayo</span><span class="v">Haa — ' +
            (st.online ? 'waxaa iminka la dirayaa' : 'waana dirayaa marka internet la helo') + '</span></div>'
        : '<div class="kv"><span class="k">La sugayo</span><span class="v">Maya</span></div>') +
      '<div class="kv"><span class="k">Ugu dambeysay</span><span class="v">' +
        (st.lastSyncAt ? esc(new Date(st.lastSyncAt).toLocaleString()) : 'Weli') + '</span></div>' +
      (st.mergeStats && st.mergeStats.conflicts > 0
        ? '<div class="kv"><span class="k">Isku-dhafan</span><span class="v">' + st.mergeStats.conflicts + ' — khadka maxalka waa la hagaajiyay</span></div>'
        : '') +
      (st.lastError ? '<div class="kv"><span class="k">Khalad</span><span class="v" style="color:var(--t-err)">' + esc(st.lastError) + '</span></div>' : '') +
      (jr
        ? '<div class="kv"><span class="k">Kaydka</span><span class="v">' +
            (jr.mode === 'sqlite' ? 'SQLite (adag)' : 'localStorage (bakhtiyaa)') +
            (jr.mode !== 'sqlite' && jr.reason ? ' — ' + esc(String(jr.reason).replace(/-/g, ' ')) : '') +
            '</span></div>' +
          (jr.pending > 0
            ? '<div class="kv"><span class="k">Kaydka</span><span class="v">' + jr.pending + ' qoraal sugaya</span></div>'
            : '') +
          (jr.lastError
            ? '<div class="kv"><span class="k">Kaydka</span><span class="v" style="color:var(--t-err)">' + esc(jr.lastError) + '</span></div>'
            : '')
        : '') +
      (st.dirty
        ? '<div class="muted mt">Wax isbeddelay ayaa la hayaa; khadka looma sheegayo in la soo dejiyay ' +
          'ilaa Supabase-ku aqbalayo dhoofinta.</div>'
        : '') +
      '<div class="mt"><button class="btn primary block" id="btn-syncnow"' + (st.inflight ? ' disabled' : '') + '>' +
        (st.lastError ? 'Isku day mar kale' : 'Hadda Soo Cusbooneysii') + '</button></div>' +
    '</div>';

    out += '<div class="card"><h3>Wixii ku saabsan</h3>' +
      '<div class="kv"><span class="k">App</span><span class="v">Taabuur v1.0</span></div>' +
      '<div class="kv"><span class="k">Nidaamka</span><span class="v">Gallayr</span></div>' +
      '<div class="muted">Xogta kaliya ee telefon-ka ku jirta ayaa la hagaajiyaa; wax isbeddelay waa la isku daraa marka internet la helo.</div>' +
    '</div>';
    return out;
  }

  /* ---------- notifications ---------- */
  function openRoute(route) {
    route = String(route || '');
    if (route === 'results') { go('results'); return; }
    if (route === 'taabuurNotes') { go('notes'); return; }
    if (route.indexOf('taabuurResult/') === 0) {
      detail = route.slice('taabuurResult/'.length);
      detailFrom = 'results';
      go('round');
      return;
    }
    if (route === 'students') {
      /* the students admin screen lives on the website, not in this app */
      toast('Xogta ardayga waxay ku jirtaa website-ka', 'ok');
      render();
      return;
    }
    render(); /* unknown/absent route: stay put, notification stays read */
  }

  function openNotification(nid) {
    var list = window.School.listNotifications();
    var n = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === nid) { n = list[i]; break; }
    if (n) window.School.markNotificationRead(nid);
    if (n && n.route) openRoute(n.route);
    else render();
  }

  function viewNotifications(s) {
    var list = window.School.listNotifications().slice();
    /* newest first */
    list.sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
    var unread = list.filter(function (n) { return !n.read; }).length;
    var out = '<button class="backlink" data-back-sub>' + ICONS.back + ' Dheeraad</button>' +
      '<div class="h2">Ogeysiisyada' +
      (unread ? ' <span class="sub">' + unread + ' cusub</span>' : '') + '</div>';

    if (!list.length) {
      out += '<div class="empty">Weli ogeysiis ma jiraan.</div>';
      return out;
    }

    if (unread > 0) {
      out += '<div style="margin:0 0 10px"><button class="btn sm" id="ntf-readall">Dhammaan akhri (' + unread + ')</button></div>';
    }

    out += '<div class="list">' + list.map(function (n) {
      var when = n.createdAt ? new Date(n.createdAt).toLocaleString() : '';
      return '<button class="row ntf' + (n.read ? '' : ' ntf-unread') + '" data-ntf="' + esc(n.id) + '">' +
        '<div class="grow"><div class="t">' +
          (n.read ? '' : '<span class="dot-unread"></span>') + esc(n.title || 'Ogeysiis') + '</div>' +
        (n.message ? '<div class="s">' + esc(n.message) + '</div>' : '') +
        (when ? '<div class="when">' + esc(when) + '</div>' : '') +
        '</div>' +
        '<div class="right">' + (n.read ? '' : '<span class="badge b-open">Cusub</span>') + ICONS.chev + '</div>' +
      '</button>';
    }).join('') + '</div>';

    /* Android notification permission — only meaningful on device; filled
     * async in bindView (permissionState is a promise) */
    out += '<div class="card" id="ntf-perm-card" hidden>' +
      '<h3>Ogeysiisyada Android</h3>' +
      '<div class="muted">Ogeysiis cusub oo laga soo jiidiyay khadka ayaa lagugu soo diri doonaa ' +
      'telefoonka. Ogolaansho la’aan dhammaan ogeysiisyadu way gudaha app-ku ku jiraan.</div>' +
      '<div class="mt"><button class="btn primary block" id="ntf-perm">Sii ogolaanshaha</button></div>' +
    '</div>';
    return out;
  }

  /* ================= bindings ================= */
  function bindView(s) {
    var main = document.getElementById('main');
    if (!main) return;

    main.onclick = function (e) {
      var el;

      /* home */
      if ((el = e.target.closest('[data-go-enter]'))) { entry = null; go('enter'); return; }
      if ((el = e.target.closest('[data-go-results]'))) { go('results'); return; }
      if ((el = e.target.closest('[data-open-round]'))) {
        var r1 = api(window.Taabuur.openRound(el.dataset.openRound), 'Wareegga waa la furay');
        if (r1) render();
        return;
      }
      if ((el = e.target.closest('[data-enter-round]'))) {
        entry = { roundId: el.dataset.enterRound, classId: null, tab: 'students' };
        view = 'enter';
        render();
        return;
      }

      /* enter: round → class */
      if ((el = e.target.closest('[data-round]')) && !el.disabled) {
        entry = { roundId: el.dataset.round, classId: null, tab: 'students' };
        render();
        return;
      }
      if ((el = e.target.closest('[data-back-rounds]'))) {
        entry = null;
        view = 'enter';
        render();
        return;
      }
      if ((el = e.target.closest('[data-class]'))) {
        entry = ensureEntry(entry.roundId, el.dataset.class);
        render();
        return;
      }
      if ((el = e.target.closest('[data-back-classes]'))) {
        entry = { roundId: entry.roundId, classId: null, tab: 'students' };
        view = 'enter';
        render();
        return;
      }

      /* entry tabs */
      if ((el = e.target.closest('[data-tab]'))) {
        entry.tab = el.dataset.tab;
        render();
        return;
      }

      /* rating tap */
      if ((el = e.target.closest('[data-rate]'))) {
        var sid = el.dataset.rate;
        var v = Number(el.dataset.v);
        if (entry.draft[sid] === v) {
          /* keep value; ratings have no clear in v1 */
        }
        entry.draft[sid] = v;
        entry.touched[sid] = v;
        var row = el.closest('.stu');
        if (row) {
          row.querySelectorAll('.rating button').forEach(function (b) {
            b.classList.toggle('on', Number(b.dataset.v) === v);
          });
          var idLine = row.querySelector('.id');
          if (idLine && idLine.innerHTML.indexOf('la beddelay') === -1) {
            idLine.innerHTML = esc(sid) + ' · <b style="color:var(--t-primary-d)">la beddelay</b>';
          }
        }
        return;
      }

      /* criteria toggle */
      if ((el = e.target.closest('[data-cr]'))) {
        var cid = el.dataset.cr;
        var res = el.dataset.res;
        var cur = entry.classDraft.criteria[cid];
        entry.classDraft.criteria[cid] = (cur === res) ? undefined : res;
        if (entry.classDraft.criteria[cid] === undefined) delete entry.classDraft.criteria[cid];
        var box = el.closest('.crit');
        if (box) {
          box.querySelector('.yes').classList.toggle('on', entry.classDraft.criteria[cid] === 'fulfilled');
          box.querySelector('.no').classList.toggle('on', entry.classDraft.criteria[cid] === 'notFulfilled');
        }
        return;
      }

      /* entry actions */
      if (e.target.closest('#stu-save')) { saveStudents(); return; }
      if (e.target.closest('#stu-submit')) { submitStudents(); return; }
      if (e.target.closest('#cls-save')) { saveClass(); return; }
      if (e.target.closest('#cls-submit')) { submitClass(); return; }

      /* round detail (results list / enter list / home) */
      if ((el = e.target.closest('[data-pub]')) || (el = e.target.closest('[data-round-detail]'))) {
        detail = el.dataset.pub || el.dataset.roundDetail;
        detailFrom = (view === 'results') ? 'results'
          : (view === 'enter' || view === 'entry') ? 'enter' : 'home';
        tieOrder = null;
        tieOrderRound = null;
        go('round');
        return;
      }
      if (e.target.closest('[data-back-round]')) { go(detailFrom || 'home'); return; }
      if ((el = e.target.closest('[data-sub]'))) { go(el.dataset.sub); return; }
      if (e.target.closest('[data-back-sub]')) { go('more'); return; }

      /* notifications */
      if ((el = e.target.closest('[data-ntf]'))) { openNotification(el.dataset.ntf); return; }
      if (e.target.closest('#ntf-readall')) { window.School.markAllNotificationsRead(); render(); return; }
      if (e.target.closest('#ntf-perm')) {
        var permBtn = e.target.closest('#ntf-perm');
        permBtn.disabled = true;
        window.PushBridge.requestPermission().then(function (ok) {
          if (ok) toast('Ogeysiisyada Android waa la oggolaaday', 'ok');
          else toast('Ogeysiisyada lama oggolaan — ka bixi goobaha telefoonka', 'err');
          render();
        });
        return;
      }

      /* settings: theme & appearance (immediate, per-user) */
      if ((el = e.target.closest('[data-th]'))) { setThemePref(el.dataset.th); render(); return; }

      /* settings: profile avatar */
      if (e.target.closest('#av-change')) {
        var avFile = document.getElementById('av-file');
        if (avFile) avFile.click();
        return;
      }
      if (e.target.closest('#av-remove')) { saveAvatar(''); return; }

      /* round detail actions */
      if (e.target.closest('#round-close')) {
        if (!window.confirm('Xir wareegga? Wuu noqon doonaa draft.')) return;
        api(window.Taabuur.closeRound(detail), 'Wareegga waa la xiray');
        render();
        return;
      }
      if (e.target.closest('#reopen-save')) {
        var rr = (document.getElementById('reopen-reason') || {}).value || '';
        if (!String(rr).trim()) { toast('Sabab ku qor', 'err'); return; }
        if (api(window.Taabuur.reopenRound(detail, rr), 'Waa la furay mar kale')) {
          tieOrder = null;
          tieOrderRound = null;
          render();
        }
        return;
      }
      if ((el = e.target.closest('[data-absent]'))) {
        var ar = window.prompt('Sababta ka maqnaanshaha (ikhtiyaari):');
        if (ar === null) return;
        if (api(window.Taabuur.markAbsent(detail, el.dataset.absent, ar || undefined),
          'Waa la calaamadeeyay ka maqan')) render();
        return;
      }
      if ((el = e.target.closest('[data-clear-absent]'))) {
        if (api(window.Taabuur.clearAbsent(detail, el.dataset.clearAbsent), 'Waa la soo celiyay')) render();
        return;
      }
      if ((el = e.target.closest('[data-tie-move]'))) {
        var idx = Number(el.dataset.idx);
        var to = el.dataset.tieMove === 'up' ? idx - 1 : idx + 1;
        if (!tieOrder || to < 0 || to >= tieOrder.length) return;
        var tmp = tieOrder[idx];
        tieOrder[idx] = tieOrder[to];
        tieOrder[to] = tmp;
        render();
        return;
      }
      if (e.target.closest('#tie-save')) {
        var treason = (document.getElementById('tie-reason') || {}).value || '';
        if (!String(treason).trim()) { toast('Sabab ku qor', 'err'); return; }
        if (api(window.Taabuur.resolveTie(detail, tieOrder.slice(), treason),
          'Horyaalka waa la hagaajiyay')) {
          tieOrder = null;
          tieOrderRound = null;
          render();
        }
        return;
      }
      if (e.target.closest('#bs-save')) { saveBest('bs', 'Abaalmarinta ardayga waa la kaydiyay'); return; }
      if (e.target.closest('#bx-save')) { saveBest('bx', 'Abaalmarinta xiriiriyaha waa la kaydiyay'); return; }
      if (e.target.closest('#fin-submit')) {
        if (!window.confirm('Dhammaystir & daabac natiijada?')) return;
        if (api(window.Taabuur.finalSubmit(detail), 'Waa la daabacay!')) {
          tieOrder = null;
          tieOrderRound = null;
          render();
        }
        return;
      }
    };

    main.oninput = function (e) {
      var el = e.target;
      if (el.id === 'stu-search') {
        entry.q = el.value;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
          var host = document.getElementById('stu-list');
          if (host) host.innerHTML = studentRows(window.Taabuur.getRound(entry.roundId), entry);
        }, 160);
        return;
      }
      if (el.id === 'stu-reason') { entry.reason = el.value; return; }
      if (el.id === 'cls-reason') { entry.classDraft.reason = el.value; return; }
      if (el.id === 'cls-start') { entry.classDraft.startAt = el.value; return; }
      if (el.id === 'cls-end') { entry.classDraft.endAt = el.value; return; }
      if (el.id === 'cls-judge') { entry.classDraft.judgeMark = el.value; return; }
      if (el.id === 'xir-student') { entry.xir.studentId = el.value; refreshXirBadge(); return; }
      if (el.id === 'xir-part') { entry.xir.participated = el.value; return; }
    };

    main.onchange = function (e) {
      if (e.target.id === 'xir-student') { entry.xir.studentId = e.target.value; refreshXirBadge(); }
      if (e.target.id === 'xir-part') { entry.xir.participated = e.target.value; }
      if (e.target.id === 'av-file') {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        shrinkImage(f, function (data) {
          if (!data) { toast('Sawirka lama akhrin — mid kale dooro', 'err'); return; }
          saveAvatar(data);
        });
      }
    };

    /* season create form (admin home) */
    var sf = document.getElementById('season-form');
    if (sf) {
      sf.onsubmit = function (ev) {
        ev.preventDefault();
        var name = document.getElementById('season-name').value;
        var n = document.getElementById('season-rounds').value;
        var res = api(window.Taabuur.createSeason({ name: name, roundsPlanned: n }), 'Fasalka waa la sameeyay');
        if (res) render();
      };
    }

    /* more: logout + sync */
    var lo = document.getElementById('btn-logout');
    if (lo) {
      lo.onclick = function () {
        window.School.clearSession();
        entry = null;
        view = 'home';
        render();
      };
    }
    var sn = document.getElementById('btn-syncnow');
    if (sn) {
      sn.onclick = function () {
        sn.disabled = true;
        sn.innerHTML = '<span class="spin"></span> Soo dejin…';
        suppressSyncToast = true;
        window.SupabaseSync.syncNow().then(function (st) {
          suppressSyncToast = false;
          render();
          if (st && st.lastError) toast('Soo cusbooneysi way dhacday: ' + st.lastError, 'err');
          else toast('Waa isku daynay', 'ok');
        });
      };
    }

    /* notifications: fill the Android permission card (async; inbox + settings) */
    if ((view === 'notifications' || view === 'more') && window.PushBridge) {
      window.PushBridge.permissionState().then(function (p) {
        var card = document.getElementById('ntf-perm-card');
        if (!card) return; /* view changed while awaiting */
        if (p === 'unsupported') { card.hidden = true; return; }
        if (p === 'granted') { card.hidden = true; return; }
        card.hidden = false;
        var btn = document.getElementById('ntf-perm');
        if (btn && p === 'denied') btn.textContent = 'Waa la diiday — ka bixi goobaha telefoonka';
      }).catch(function () {});
    }

    /* notes form (admin) */
    var nf = document.getElementById('note-form');
    if (nf) {
      nf.onsubmit = function (ev) {
        ev.preventDefault();
        var msg = ((document.getElementById('note-msg') || {}).value || '').trim();
        if (!msg) { toast('Qoraal ku qor', 'err'); return; }
        if (api(window.School.addTaabuurNote(msg), 'Qoraalka waa la diray')) render();
      };
    }

    /* finalizer select (admin, round detail) */
    var fs = document.getElementById('finalizer-sel');
    if (fs) {
      fs.onchange = function () {
        var res = window.Taabuur.setFinalizer(detail, fs.value || null);
        if (res && res.ok !== false) toast('Qofka dhammaystiraha waa la beddelay', 'ok');
        else toast((res && res.error) || 'Khalad', 'err');
        render();
      };
    }
  }

  function refreshXirBadge() {
    var T = window.Taabuur;
    var db = T._read();
    var xr = T._xiriiriyeFor(db, entry.roundId, entry.classId);
    document.querySelectorAll('#stu-list .stu').forEach(function (row) {
      var sid = row.dataset.sid;
      var nm = row.querySelector('.nm');
      if (!nm) return;
      var has = !!nm.querySelector('.xir');
      var want = entry.xir.studentId === sid;
      if (want && !has) {
        var b = document.createElement('span');
        b.className = 'badge b-x xir';
        b.textContent = 'X';
        nm.appendChild(b);
      } else if (!want && has) {
        nm.querySelector('.xir').remove();
      }
    });
  }

  /* ---- student save/submit ---- */
  function saveStudents() {
    var T = window.Taabuur;
    var db = T._read();
    var cr = T._getClassResult(db, entry.roundId, entry.classId);
    var editing = cr && cr.studentMarks === 'submitted';
    var reason = (document.getElementById('stu-reason') || {}).value || entry.reason || '';
    if (editing && !String(reason).trim()) { toast('Sabab ku qor', 'err'); return; }

    var ratings = Object.keys(entry.touched).map(function (id) {
      return { studentId: id, rating: entry.touched[id] };
    });

    var payload = { roundId: entry.roundId, classId: entry.classId, ratings: ratings };
    var xr = T._xiriiriyeFor(db, entry.roundId, entry.classId);
    if (entry.xir.studentId) {
      var part = entry.xir.participated === '' ? undefined : entry.xir.participated === 'true';
      var xChanged = !xr || xr.studentId !== entry.xir.studentId ||
        (part !== undefined && xr.participated !== part);
      if (xChanged) {
        payload.xiriiriye = { studentId: entry.xir.studentId };
        if (part !== undefined) payload.xiriiriye.participated = part;
      }
    }
    if (!ratings.length && !payload.xiriiriye) { toast('Waxba lama beddelay'); return; }

    var res = api(T.saveStudentMarks(payload, editing ? reason : undefined), 'Waa la kaydiyay');
    if (res) {
      entry = ensureEntry(entry.roundId, entry.classId);
      render();
    }
  }

  function submitStudents() {
    var T = window.Taabuur;
    var res = api(T.submitStudentMarks(entry.roundId, entry.classId), 'Arday waa la gudbiyay');
    if (res) { entry = ensureEntry(entry.roundId, entry.classId); render(); }
  }

  /* ---- class save/submit ---- */
  function saveClass() {
    var T = window.Taabuur;
    var db = T._read();
    var cr = T._getClassResult(db, entry.roundId, entry.classId);
    var editing = cr && (cr.classMarks === 'submitted' || cr.status === 'submitted');
    var cd = entry.classDraft;
    var reason = cd.reason || '';
    if (editing && !String(reason).trim()) { toast('Sabab ku qor', 'err'); return; }

    var payload = {
      roundId: entry.roundId,
      classId: entry.classId,
      startAt: cd.startAt || null,
      endAt: cd.endAt || null
    };
    if (cd.judgeMark !== '') payload.judgeMark = Number(cd.judgeMark);

    var round = T.getRound(entry.roundId);
    var existing = {};
    T._criteriaResultsFor(db, entry.roundId, entry.classId).forEach(function (c) {
      existing[c.criterionId] = c.result;
    });
    var crits = [];
    round.criteria.forEach(function (c) {
      var v = cd.criteria[c.id];
      if (v === 'fulfilled' || v === 'notFulfilled') crits.push({ criterionId: c.id, result: v });
      else if (existing[c.id]) crits.push({ criterionId: c.id, result: 'pending' });
    });
    payload.criteriaResults = crits;

    var res = api(T.saveClassMarks(payload, editing ? reason : undefined), 'Waa la kaydiyay');
    if (res) { entry = ensureEntry(entry.roundId, entry.classId); render(); }
  }

  function submitClass() {
    var T = window.Taabuur;
    var res = api(T.submitClassMarks(entry.roundId, entry.classId), 'Fasalka waa la gudbiyay');
    if (res) { entry = ensureEntry(entry.roundId, entry.classId); render(); }
  }

  /* ================= finalization helpers ================= */
  function saveBest(pfx, okMsg) {
    var T = window.Taabuur;
    var sel = document.querySelector('input[name="' + pfx + '"]:checked');
    if (!sel) { toast('Door mid', 'err'); return; }
    var payload;
    if (sel.value === '__none__') {
      var reason = ((document.getElementById(pfx + '-reason') || {}).value || '').trim();
      if (!reason) { toast('Sabab ku qor', 'err'); return; }
      payload = { noAward: true, reason: reason };
    } else {
      payload = { studentId: sel.value };
    }
    var fn = pfx === 'bs' ? T.selectBestStudent : T.selectBestXiriiriye;
    if (api(fn(detail, payload), okMsg)) render();
  }

  /* ================= background sync retry ================= */
  function scheduleBackgroundRetry() {
    try {
      var p = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SyncScheduler;
      if (!p || typeof p.schedule !== 'function') return;
      var st = window.SupabaseSync.getStatus();
      if (st && st.dirty && !st.inflight) p.schedule();
      else if (st && !st.dirty && typeof p.cancel === 'function') p.cancel();
    } catch (e) { /* web only, no native bridge */ }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') scheduleBackgroundRetry();
    else { try { var p = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SyncScheduler; if (typeof p.cancel === 'function') p.cancel(); } catch (e) {} }
  });
  document.addEventListener('pagehide', scheduleBackgroundRetry);

  /* ================= go ================= */
  boot();
})();
