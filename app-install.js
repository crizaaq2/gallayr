/* GALLAYR School — "Install / Update the Android app" banner for website visitors.
   Hidden inside the Android app itself (appassets.androidplatform.net) and on
   iOS. A browser cannot see whether an APK is still installed on the phone,
   so hiding is time-limited: after downloading it is hidden for 24 hours and
   after closing (x) for 3 days, then it comes back. A new APK version shows
   the banner again immediately (as "Update APK"). Bump APK_VERSION whenever
   downloads/gallayr-school.apk is replaced. */
(function () {
  'use strict';

  var APK_VERSION = '2.0';
  var STATE_KEY = 'gallayr_install_banner_v2';
  var DISMISS_MS = 3 * 24 * 60 * 60 * 1000;
  var DOWNLOAD_HIDE_MS = 24 * 60 * 60 * 1000;

  var host = (typeof location !== 'undefined' && location.hostname) || '';
  if (host === 'appassets.androidplatform.net') return;
  if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') return;
  if (window.top !== window.self) return;

  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return;
  var isAndroid = /Android/i.test(ua);
  var isDesktop = /Windows|Macintosh|Linux|X11|CrOS/i.test(ua);
  if (!isAndroid && !isDesktop) return;
  try {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return;
  } catch (e) { /* ignore */ }

  function loadState() {
    try {
      var raw = localStorage.getItem(STATE_KEY);
      var s = raw ? JSON.parse(raw) : null;
      return s && typeof s === 'object' ? s : {};
    } catch (e) { return {}; }
  }
  function saveState(s) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
  }

  var state = loadState();
  var now = Date.now();
  /* Downloaded this exact APK version recently: hide for 24 hours only, then
     ask again (the app may have been deleted or the download cancelled). A
     newer APK version never matches, so its banner shows at once. */
  if (state.downloadedVersion === APK_VERSION && state.downloadedAt &&
      now - Number(state.downloadedAt) < DOWNLOAD_HIDE_MS) return;
  /* Closed the banner for this version: hide for 3 days. A new APK version
     has a different dismissedVersion, so the banner shows again immediately. */
  if (state.dismissedVersion === APK_VERSION && state.dismissedAt &&
      now - Number(state.dismissedAt) < DISMISS_MS) return;

  var seenOld = false;
  [state.lastVersion, state.downloadedVersion, state.dismissedVersion].forEach(function (v) {
    if (v && v !== APK_VERSION) seenOld = true;
  });
  var updating = seenOld;

  var base = '/';
  try {
    var src = (document.currentScript && document.currentScript.src) ||
      ((document.querySelector('script[src*="app-install.js"]') || {}).src) || '';
    if (src) base = new URL(src, location.href).pathname.replace(/[^/]*$/, '');
  } catch (e) { /* root base */ }
  var apkUrl = base + 'downloads/gallayr-school.apk?v=' + encodeURIComponent(APK_VERSION);
  var logoUrl = base + 'logo.png';

  function hideBanner() {
    var existing = document.getElementById('gallayrInstallBanner');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    document.body.classList.remove('gib-visible', 'gib-dash');
    document.documentElement.style.removeProperty('--gib-h');
  }

  function mount() {
    if (!document.body || document.getElementById('gallayrInstallBanner')) return;

    /* Dashboard pages use <body class="dash"> with display:flex; putting the
       banner directly in body would make it a flex column beside the page and
       break the layout. Mount it inside .dash-main instead so it only takes
       the top strip of the content area. Other pages mount it at body top. */
    var dashMain = document.querySelector('.dash-main');
    var inDash = !!(dashMain && document.body.classList.contains('dash'));
    var parent = inDash ? dashMain : document.body;

    var style = document.createElement('style');
    style.id = 'gallayrInstallBannerStyle';
    style.textContent =
      '#gallayrInstallBanner{position:sticky;top:0;z-index:50;box-sizing:border-box;flex:0 0 auto;width:100%;' +
      'min-width:0;display:flex;align-items:center;gap:10px;' +
      'padding:8px 12px;color:#fff;font-family:inherit;line-height:1.25;' +
      'background:linear-gradient(120deg,var(--primary,#0f766e) 0%,var(--primary-2,#14b8a6) 100%);' +
      'box-shadow:0 4px 14px rgba(15,23,42,.22)}' +
      '#gallayrInstallBanner .gib-logo{width:36px;height:36px;border-radius:10px;background:#fff;padding:3px;object-fit:contain;flex:none}' +
      '#gallayrInstallBanner .gib-text{display:flex;flex-direction:column;min-width:0;flex:1}' +
      '#gallayrInstallBanner .gib-title{font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#gallayrInstallBanner .gib-title-short{display:none}' +
      '#gallayrInstallBanner .gib-sub{font-size:11.5px;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#gallayrInstallBanner .gib-install{flex:none;display:inline-flex;align-items:center;gap:5px;padding:8px 14px;' +
      'border-radius:999px;background:#fff;color:var(--primary,#0f766e);font-size:12.5px;font-weight:700;' +
      'text-decoration:none;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.16)}' +
      '#gallayrInstallBanner .gib-install:active{transform:scale(.97)}' +
      '#gallayrInstallBanner .gib-close{flex:none;width:30px;height:30px;border:0;background:transparent;color:#fff;' +
      'font-size:22px;line-height:1;cursor:pointer;padding:0;opacity:.9}' +
      '@media (max-width:480px){#gallayrInstallBanner .gib-title-full{display:none}' +
      '#gallayrInstallBanner .gib-title-short{display:inline}}' +
      '@media (max-width:420px){#gallayrInstallBanner .gib-sub{display:none}}' +
      'body.gib-dash .topbar{top:var(--gib-h,0px)}' +
      'body.gib-visible.page>.center-page,body.gib-visible.page>.results-main{min-height:calc(100vh - var(--gib-h,48px))}';
    document.head.appendChild(style);

    var bar = document.createElement('div');
    bar.id = 'gallayrInstallBanner';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', updating ? 'Update GALLAYR School app' : 'Install GALLAYR School app');

    var logo = document.createElement('img');
    logo.className = 'gib-logo';
    logo.src = logoUrl;
    logo.alt = '';
    bar.appendChild(logo);

    var text = document.createElement('div');
    text.className = 'gib-text';
    var title = document.createElement('div');
    title.className = 'gib-title';
    var titleFull = document.createElement('span');
    titleFull.className = 'gib-title-full';
    titleFull.textContent = (updating
      ? (isAndroid ? 'Update ' : 'New update: ')
      : (isAndroid ? 'Install ' : 'Download ')) +
      'GALLAYR School app (APK v' + APK_VERSION + ')';
    var titleShort = document.createElement('span');
    titleShort.className = 'gib-title-short';
    titleShort.textContent = updating ? 'Update GALLAYR APK' : 'GALLAYR APK v' + APK_VERSION;
    title.appendChild(titleFull);
    title.appendChild(titleShort);
    var sub = document.createElement('div');
    sub.className = 'gib-sub';
    sub.textContent = 'Offline ayuu u shaqeeyaa · APK v' + APK_VERSION +
      ' · Xogta si otomaatig ah ayuu u cusboonaysiiyaa';
    text.appendChild(title);
    text.appendChild(sub);
    bar.appendChild(text);

    var link = document.createElement('a');
    link.className = 'gib-install';
    link.href = apkUrl;
    link.setAttribute('download', 'GALLAYR-School.apk');
    link.setAttribute('type', 'application/vnd.android.package-archive');
    link.textContent = isAndroid ? (updating ? 'Update APK' : 'Install APK') : 'Download APK';
    link.addEventListener('click', function () {
      link.textContent = 'Downloading…';
      state.downloadedVersion = APK_VERSION;
      state.downloadedAt = Date.now();
      saveState(state);
      window.setTimeout(hideBanner, 1800);
    });
    bar.appendChild(link);

    var close = document.createElement('button');
    close.className = 'gib-close';
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.innerHTML = '&times;';
    close.addEventListener('click', function () {
      state.dismissedVersion = APK_VERSION;
      state.dismissedAt = Date.now();
      saveState(state);
      hideBanner();
    });
    bar.appendChild(close);

    document.body.classList.add('gib-visible');
    if (inDash) document.body.classList.add('gib-dash');
    parent.insertBefore(bar, parent.firstChild);

    var syncHeight = function () {
      var h = Math.round(bar.getBoundingClientRect().height || 48);
      document.documentElement.style.setProperty('--gib-h', h + 'px');
    };
    syncHeight();
    window.addEventListener('resize', syncHeight);

    state.lastVersion = APK_VERSION;
    saveState(state);
  }

  if (document.body) mount();
  else if (document.addEventListener) document.addEventListener('DOMContentLoaded', mount);
})();
