/* GALLAYR School — "Install the Android app" banner for website visitors.
   Hidden inside the Android app itself (appassets.androidplatform.net) and on
   iOS. Dismiss hides it for 3 days; the APK is served from downloads/. */
(function () {
  'use strict';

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

  var DISMISS_KEY = 'gallayr_install_banner_dismissed_v1';
  var DISMISS_MS = 3 * 24 * 60 * 60 * 1000;
  try {
    var dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_MS) return;
  } catch (e) { /* storage unavailable */ }

  var base = '/';
  try {
    var src = (document.currentScript && document.currentScript.src) ||
      ((document.querySelector('script[src*="app-install.js"]') || {}).src) || '';
    if (src) base = new URL(src, location.href).pathname.replace(/[^/]*$/, '');
  } catch (e) { /* root base */ }
  var apkUrl = base + 'downloads/gallayr-school.apk';
  var logoUrl = base + 'logo.png';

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
    bar.setAttribute('aria-label', 'Install GALLAYR School app');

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
    titleFull.textContent = (isAndroid ? 'Install ' : 'Download ') + 'GALLAYR School app (APK)';
    var titleShort = document.createElement('span');
    titleShort.className = 'gib-title-short';
    titleShort.textContent = 'GALLAYR School APK';
    title.appendChild(titleFull);
    title.appendChild(titleShort);
    var sub = document.createElement('div');
    sub.className = 'gib-sub';
    sub.textContent = 'Offline ayuu u shaqeeyaa · Xogta si otomaatig ah ayuu u cusboonaysiiyaa';
    text.appendChild(title);
    text.appendChild(sub);
    bar.appendChild(text);

    var link = document.createElement('a');
    link.className = 'gib-install';
    link.href = apkUrl;
    link.setAttribute('download', 'GALLAYR-School.apk');
    link.setAttribute('type', 'application/vnd.android.package-archive');
    link.textContent = isAndroid ? 'Install APK' : 'Download APK';
    link.addEventListener('click', function () {
      link.textContent = 'Downloading…';
      window.setTimeout(function () { link.textContent = isAndroid ? 'Install APK' : 'Download APK'; }, 5000);
    });
    bar.appendChild(link);

    var close = document.createElement('button');
    close.className = 'gib-close';
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.innerHTML = '&times;';
    close.addEventListener('click', function () {
      try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) { /* ignore */ }
      if (bar.parentNode) bar.parentNode.removeChild(bar);
      document.body.classList.remove('gib-visible', 'gib-dash');
      document.documentElement.style.removeProperty('--gib-h');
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
  }

  if (document.body) mount();
  else if (document.addEventListener) document.addEventListener('DOMContentLoaded', mount);
})();
