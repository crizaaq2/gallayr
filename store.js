(function () {
  'use strict';

  var DB_KEY = 'gallayr_school_db_v1';
  var SESSION_KEY = 'gallayr_school_session_v1';
  var TAABUUR_DB_KEY = 'gallayr_taabuur_db_v1';
  var DATA_VERSION = 6;

  var CLASSES = ['Grade 4', 'Grade 5', 'Grade 6', 'Grade 7'];

  var PRIMARY_SUBJECTS = ['Mathematics', 'English', 'Somali', 'Science', 'Islamic Studies'];
  var SECONDARY_SUBJECTS = ['Mathematics', 'English', 'Somali', 'Physics', 'Chemistry', 'Geography'];

  function defaultSubjects() {
    var set = {};
    var out = [];
    PRIMARY_SUBJECTS.concat(SECONDARY_SUBJECTS).forEach(function (s) {
      if (!set[s]) { set[s] = true; out.push(s); }
    });
    return out;
  }

  var TERMS = ['Term 1', 'Term 2', 'Term 3'];

  /* Real students: [id, firstName, lastName, className] — names + IDs only */
  var REAL_STUDENTS = [
  ['STD0109','Tijaabo','Ardey01','Grade 7'],
  ['STD0110','Tijaabo','Ardey02','Grade 7'],
  ['STD0111','Tijaabo','Ardey03','Grade 7'],
  ['STD0112','Tijaabo','Ardey04','Grade 7'],
  ['STD0113','Tijaabo','Ardey05','Grade 7'],
  ['STD0114','Tijaabo','Ardey06','Grade 7'],
  ['STD0115','Tijaabo','Ardey07','Grade 7'],
  ['STD0116','Tijaabo','Ardey08','Grade 7'],
  ['STD0117','Tijaabo','Ardey09','Grade 7'],
  ['STD0118','Tijaabo','Ardey10','Grade 7'],
  ['STD0119','Tijaabo','Ardey11','Grade 7'],
  ['STD0120','Tijaabo','Ardey12','Grade 7'],
  ['STD0121','Tijaabo','Ardey13','Grade 7'],
  ['STD0122','Tijaabo','Ardey14','Grade 7'],
  ['STD0123','Tijaabo','Ardey15','Grade 7'],
  ['STD0124','Tijaabo','Ardey16','Grade 7'],
  ['STD0125','Tijaabo','Ardey17','Grade 7'],
  ['STD0126','Tijaabo','Ardey18','Grade 6'],
  ['STD0128','Tijaabo','Ardey19','Grade 6'],
  ['STD0129','Tijaabo','Ardey20','Grade 6'],
  ['STD0130','Tijaabo','Ardey21','Grade 6'],
  ['STD0132','Tijaabo','Ardey22','Grade 6'],
  ['STD0133','Tijaabo','Ardey23','Grade 6'],
  ['STD0135','Tijaabo','Ardey24','Grade 6'],
  ['STD0137','Tijaabo','Ardey25','Grade 6'],
  ['STD0138','Tijaabo','Ardey26','Grade 6'],
  ['STD0139','Tijaabo','Ardey27','Grade 6'],
  ['STD0140','Tijaabo','Ardey28','Grade 6'],
  ['STD0141','Tijaabo','Ardey29','Grade 6'],
  ['STD0142','Tijaabo','Ardey30','Grade 6'],
  ['STD0143','Tijaabo','Ardey31','Grade 6'],
  ['STD0144','Tijaabo','Ardey32','Grade 5'],
  ['STD0147','Tijaabo','Ardey33','Grade 5'],
  ['STD0149','Tijaabo','Ardey34','Grade 5'],
  ['STD0150','Tijaabo','Ardey35','Grade 5'],
  ['STD0151','Tijaabo','Ardey36','Grade 5'],
  ['STD0152','Tijaabo','Ardey37','Grade 5'],
  ['STD0153','Tijaabo','Ardey38','Grade 5'],
  ['STD0154','Tijaabo','Ardey39','Grade 5'],
  ['STD0155','Tijaabo','Ardey40','Grade 5'],
  ['STD0156','Tijaabo','Ardey41','Grade 5'],
  ['STD0157','Tijaabo','Ardey42','Grade 5'],
  ['STD0158','Tijaabo','Ardey43','Grade 5'],
  ['STD0159','Tijaabo','Ardey44','Grade 5'],
  ['STD0160','Tijaabo','Ardey45','Grade 5'],
  ['STD0161','Tijaabo','Ardey46','Grade 5'],
  ['STD0162','Tijaabo','Ardey47','Grade 5'],
  ['STD0163','Tijaabo','Ardey48','Grade 5'],
  ['STD0164','Tijaabo','Ardey49','Grade 5'],
  ['STD0165','Tijaabo','Ardey50','Grade 5'],
  ['STD0166','Tijaabo','Ardey51','Grade 5'],
  ['STD0167','Tijaabo','Ardey52','Grade 4'],
  ['STD0168','Tijaabo','Ardey53','Grade 4'],
  ['STD0169','Tijaabo','Ardey54','Grade 4'],
  ['STD0170','Tijaabo','Ardey55','Grade 4'],
  ['STD0171','Tijaabo','Ardey56','Grade 4'],
  ['STD0172','Tijaabo','Ardey57','Grade 4'],
  ['STD0173','Tijaabo','Ardey58','Grade 4'],
  ['STD0174','Tijaabo','Ardey59','Grade 4'],
  ['STD0175','Tijaabo','Ardey60','Grade 4'],
  ['STD0176','Tijaabo','Ardey61','Grade 4'],
  ['STD0177','Tijaabo','Ardey62','Grade 4'],
  ['STD0178','Tijaabo','Ardey63','Grade 4'],
  ['STD0180','Tijaabo','Ardey64','Grade 4'],
  ['STD0181','Tijaabo','Ardey65','Grade 4'],
  ['STD0187','Tijaabo','Ardey66','Grade 4'],
  ['STD0188','Tijaabo','Ardey67','Grade 4'],
  ['STD0189','Tijaabo','Ardey68','Grade 4'],
  ['STD0190','Tijaabo','Ardey69','Grade 4'],
  ['STD0191','Tijaabo','Ardey70','Grade 4'],
  ['STD0192','Tijaabo','Ardey71','Grade 4'],
  ['STD0193','Tijaabo','Ardey72','Grade 4'],
  ['STD0194','Tijaabo','Ardey73','Grade 4'],
  ['STD0195','Tijaabo','Ardey74','Grade 4'],
  ['STD0198','Tijaabo','Ardey75','Grade 4'],
  ['STD0199','Tijaabo','Ardey76','Grade 4'],
  ['STD0201','Tijaabo','Ardey77','Grade 4'],
  ['STD0202','Tijaabo','Ardey78','Grade 5'],
  ['STD0203','Tijaabo','Ardey79','Grade 7'],
  ['STD0204','Tijaabo','Ardey80','Grade 5'],
  ['STD0205','Tijaabo','Ardey81','Grade 5'],
  ['STD0207','Tijaabo','Ardey82','Grade 5'],
  ['STD0208','Tijaabo','Ardey83','Grade 5'],
  ['STD0209','Tijaabo','Ardey84','Grade 5'],
  ['STD0211','Tijaabo','Ardey85','Grade 4'],
  ['STD0212','Tijaabo','Ardey86','Grade 6'],
  ['STD0214','Tijaabo','Ardey87','Grade 4'],
  ['STD0215','Tijaabo','Ardey88','Grade 5'],
  ['STD0216','Tijaabo','Ardey89','Grade 5'],
  ['STD0217','Tijaabo','Ardey90','Grade 6'],
  ['STD0218','Tijaabo','Ardey91','Grade 6']
];;

  var ALL_PERMISSIONS = ['enterResults', 'markPresent', 'markLate', 'markAbsent', 'markSick'];

  function pad(n, len) {
    var s = String(n);
    while (s.length < len) s = '0' + s;
    return s;
  }

  /* Grade 4, Grade 5 … then Form 1, Form 2 … — always by grade number */
  function classRank(name) {
    var m = String(name).match(/^Grade\s+(\d+)/i);
    if (m) return Number(m[1]);
    m = String(name).match(/^Form\s+(\d+)/i);
    if (m) return 100 + Number(m[1]);
    return 999;
  }
  function sortClasses(list) {
    return list.slice().sort(function (a, b) {
      var d = classRank(a) - classRank(b);
      return d !== 0 ? d : String(a).localeCompare(String(b));
    });
  }

  /* Lowest free number: deleted/gapped IDs are reused by the next creation */
  function nextFreeId(existing, prefix, digits) {
    var used = {};
    existing.forEach(function (id) {
      if (typeof id === 'string' && id.indexOf(prefix) === 0) {
        var n = Number(id.slice(prefix.length));
        if (!isNaN(n) && n > 0) used[n] = true;
      }
    });
    var i = 1;
    while (used[i]) i++;
    return prefix + pad(i, digits);
  }

  function dateOffset(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function today() { return dateOffset(0); }

  function gradeFor(score) {
    if (score >= 90) return 'A+';
    if (score >= 80) return 'A';
    if (score >= 70) return 'B';
    if (score >= 60) return 'C';
    if (score >= 50) return 'D';
    return 'F';
  }

  function remarkFor(score) {
    if (score >= 90) return 'Outstanding';
    if (score >= 80) return 'Excellent';
    if (score >= 70) return 'Very Good';
    if (score >= 60) return 'Good';
    if (score >= 50) return 'Satisfactory';
    return 'Needs Improvement';
  }

  /* Percentage out of the exam's max points (default 100) */
  function pctFor(score, max) {
    var m = Number(max) > 0 ? Number(max) : 100;
    return (Number(score) / m) * 100;
  }

  function resultPct(r) {
    return pctFor(r.score, r.maxScore);
  }

  function resultLabel(r) {
    return r.examName || r.term || '';
  }

  function subjectsFor(className) {
    return String(className).indexOf('Form') === 0 ? SECONDARY_SUBJECTS : PRIMARY_SUBJECTS;
  }

  function emptyPerms(value) {
    var perms = {};
    ALL_PERMISSIONS.forEach(function (key) { perms[key] = Boolean(value); });
    return perms;
  }

  /* ---------------- theme (admin only) ---------------- */
  var THEME_DEFAULT = {
    colorA: '#3c83f6',
    colorB: '#60a5fa',
    angle: 135,
    mid: 50,
    background: {
      mode: 'none',
      scope: 'auth',
      color: '#f8fafc',
      colorA: '#eff6ff',
      colorB: '#f5f3ff',
      angle: 135,
      image: '',
      pattern: 'dots',
      overlayColor: '#ffffff',
      overlayOpacity: 55,
      cover: true
    }
  };

  var THEME_PRESETS = [
    { id: 'default', name: 'Default', colorA: '#3c83f6', colorB: '#60a5fa' },
    { id: 'ocean', name: 'Ocean', colorA: '#0284c7', colorB: '#38bdf8' },
    { id: 'sunset', name: 'Sunset', colorA: '#ea580c', colorB: '#f43f5e' },
    { id: 'forest', name: 'Forest', colorA: '#047857', colorB: '#34d399' },
    { id: 'royal', name: 'Royal', colorA: '#6d28d9', colorB: '#a78bfa' },
    { id: 'rose', name: 'Rose', colorA: '#be123c', colorB: '#fb7185' },
    { id: 'gold', name: 'Gold', colorA: '#b45309', colorB: '#fbbf24' },
    { id: 'teal', name: 'Teal', colorA: '#0f766e', colorB: '#2dd4bf' },
    { id: 'mono', name: 'Mono', colorA: '#334155', colorB: '#94a3b8' }
  ];

  var THEME_PATTERNS = [
    {
      id: 'dots', name: 'Dots', size: '28px 28px',
      build: function (c) {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28"><circle cx="5" cy="5" r="2.6" fill="' + c + '" fill-opacity=".55"/></svg>';
      }
    },
    {
      id: 'grid', name: 'Grid', size: '40px 40px',
      build: function (c) {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><path d="M40 0H0v40" fill="none" stroke="' + c + '" stroke-width="1.4" stroke-opacity=".38"/></svg>';
      }
    },
    {
      id: 'stripes', name: 'Stripes', size: '26px 26px',
      build: function (c) {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26"><path d="M-6.5 6.5 6.5-6.5M0 26 26 0M19.5 32.5 32.5 19.5" fill="none" stroke="' + c + '" stroke-width="7" stroke-opacity=".2"/></svg>';
      }
    },
    {
      id: 'waves', name: 'Waves', size: '64px 34px',
      build: function (c) {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="34"><path d="M0 17q8-11 16 0t16 0 16 0 16 0" fill="none" stroke="' + c + '" stroke-width="2.6" stroke-opacity=".45"/></svg>';
      }
    },
    {
      id: 'plus', name: 'Crosses', size: '34px 34px',
      build: function (c) {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34"><path d="M17 10.5v13M10.5 17h13" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round" stroke-opacity=".5"/></svg>';
      }
    },
    {
      id: 'rings', name: 'Rings', size: '64px 64px',
      build: function (c) {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="17" fill="none" stroke="' + c + '" stroke-width="2.2" stroke-opacity=".35"/></svg>';
      }
    }
  ];

  var THEME_VARS = [
    '--primary', '--primary-2', '--primary-dark', '--primary-soft', '--primary-softer',
    '--on-primary', '--accent-gradient', '--accent-gradient-hover',
    '--welcome-gradient', '--welcome-shadow', '--portal-gradient', '--portal-gradient-alt',
    '--bar-gradient', '--bg', '--body-bg-image', '--body-bg-size', '--body-bg-attachment', '--dash-bg'
  ];

  function cloneTheme() {
    return JSON.parse(JSON.stringify(THEME_DEFAULT));
  }

  function normHex(value, fallback) {
    var s = String(value == null ? '' : value).trim();
    if (s && s.charAt(0) !== '#') s = '#' + s;
    if (/^#[0-9a-fA-F]{3}$/.test(s)) s = '#' + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2) + s.charAt(3) + s.charAt(3);
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
    return fallback;
  }

  function hexRgb(hex) {
    var h = String(hex).replace('#', '');
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16)
    };
  }

  function byteHex(v) {
    var s = Math.max(0, Math.min(255, Math.round(v))).toString(16);
    return s.length < 2 ? '0' + s : s;
  }

  function rgba(hex, alpha) {
    var c = hexRgb(hex);
    return 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + alpha + ')';
  }

  function mixHex(a, b, t) {
    var x = hexRgb(a);
    var y = hexRgb(b);
    return '#' + byteHex(x.r + (y.r - x.r) * t) + byteHex(x.g + (y.g - x.g) * t) + byteHex(x.b + (y.b - x.b) * t);
  }

  function luminance(hex) {
    var c = hexRgb(hex);
    function ch(v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }

  function readableOn(hex) {
    var l = luminance(hex);
    return 1.05 / (l + 0.05) >= 3 ? '#ffffff' : '#0f1729';
  }

  function toNum(value, min, max, fallback) {
    var n = Number(value);
    if (isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function gradientCss(angle, a, b, mid) {
    var m = toNum(mid, 10, 90, 50);
    if (Math.abs(m - 50) < 1) return 'linear-gradient(' + angle + 'deg, ' + a + ', ' + b + ')';
    return 'linear-gradient(' + angle + 'deg, ' + a + ' 0%, ' + mixHex(a, b, 0.5) + ' ' + m + '%, ' + b + ' 100%)';
  }

  function cleanImage(value) {
    var u = String(value == null ? '' : value).replace(/[\r\n\t]+/g, '').trim();
    if (!u) return '';
    if (u.length > 1500000) return '';
    if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[a-z0-9+/=\s]+$/i.test(u)) return u;
    if (/^https?:\/\/[^\s"'()\\]+$/i.test(u)) return u;
    return '';
  }

  function patternById(id) {
    for (var i = 0; i < THEME_PATTERNS.length; i++) {
      if (THEME_PATTERNS[i].id === id) return THEME_PATTERNS[i];
    }
    return null;
  }

  function svgUrl(svg) {
    return 'url(\'data:image/svg+xml,' + encodeURIComponent(svg) + '\')';
  }

  function normalizeTheme(theme) {
    theme = theme || {};
    var bg = theme.background || {};
    var base = THEME_DEFAULT;
    var out = {
      colorA: normHex(theme.colorA, base.colorA),
      colorB: normHex(theme.colorB, base.colorB),
      angle: Math.round(toNum(theme.angle, 0, 360, base.angle)),
      mid: Math.round(toNum(theme.mid, 10, 90, base.mid)),
      background: {
        mode: ['none', 'solid', 'gradient', 'image', 'pattern'].indexOf(bg.mode) !== -1 ? bg.mode : base.background.mode,
        scope: bg.scope === 'site' ? 'site' : 'auth',
        color: normHex(bg.color, base.background.color),
        colorA: normHex(bg.colorA, base.background.colorA),
        colorB: normHex(bg.colorB, base.background.colorB),
        angle: Math.round(toNum(bg.angle, 0, 360, base.background.angle)),
        image: cleanImage(bg.image),
        pattern: patternById(bg.pattern) ? bg.pattern : base.background.pattern,
        overlayColor: normHex(bg.overlayColor, base.background.overlayColor),
        overlayOpacity: Math.round(toNum(bg.overlayOpacity, 0, 100, base.background.overlayOpacity)),
        cover: bg.cover !== false
      }
    };
    if (out.colorA === out.colorB) out.colorB = mixHex(out.colorB, '#ffffff', 0.22);
    return out;
  }

  function brandVars(theme) {
    var t = normalizeTheme(theme);
    var A = t.colorA;
    var B = t.colorB;
    var bg = t.background;
    var darkA = mixHex(A, '#000000', 0.16);
    var darkB = mixHex(B, '#000000', 0.16);
    var vars = {
      '--primary': A,
      '--primary-2': B,
      '--primary-dark': darkA,
      '--primary-soft': rgba(A, 0.14),
      '--primary-softer': rgba(A, 0.08),
      '--on-primary': readableOn(A),
      '--accent-gradient': gradientCss(t.angle, A, B, t.mid),
      '--accent-gradient-hover': gradientCss(t.angle, darkA, darkB, t.mid),
      '--welcome-gradient': 'linear-gradient(120deg, ' + A + ' 0%, ' + mixHex(A, B, 0.7) + ' 55%, ' + mixHex(B, '#ffffff', 0.25) + ' 100%)',
      '--welcome-shadow': '0 10px 24px -12px ' + rgba(A, 0.7),
      '--portal-gradient': 'linear-gradient(135deg, ' + mixHex(A, '#ffffff', 0.93) + ' 0%, #ffffff 50%, ' + mixHex(B, '#ffffff', 0.92) + ' 100%)',
      '--portal-gradient-alt': 'linear-gradient(135deg, ' + mixHex(B, '#ffffff', 0.92) + ' 0%, #ffffff 50%, ' + mixHex(A, '#ffffff', 0.9) + ' 100%)',
      '--bar-gradient': 'linear-gradient(180deg, ' + B + ', ' + A + ')',
      '--bg': bg.color
    };

    if (bg.mode === 'solid') {
      vars['--body-bg-image'] = 'none';
    } else if (bg.mode === 'gradient') {
      vars['--body-bg-image'] = 'linear-gradient(' + bg.angle + 'deg, ' + bg.colorA + ', ' + bg.colorB + ')';
      vars['--bg'] = bg.colorA;
      vars['--body-bg-size'] = 'auto';
      vars['--body-bg-attachment'] = 'fixed';
    } else if (bg.mode === 'image' && bg.image) {
      var layer = 'url("' + bg.image + '")';
      if (bg.overlayOpacity > 0) {
        layer = 'linear-gradient(' + rgba(bg.overlayColor, bg.overlayOpacity / 100) + ', ' + rgba(bg.overlayColor, bg.overlayOpacity / 100) + '), ' + layer;
      }
      vars['--body-bg-image'] = layer;
      vars['--body-bg-size'] = 'cover';
      vars['--body-bg-attachment'] = 'fixed';
    } else if (bg.mode === 'pattern') {
      var p = patternById(bg.pattern);
      if (p) {
        vars['--body-bg-image'] = svgUrl(p.build(A));
        vars['--body-bg-size'] = p.size;
        vars['--body-bg-attachment'] = 'fixed';
      }
    }

    if (vars['--body-bg-image'] !== undefined && bg.scope === 'site') {
      vars['--dash-bg'] = vars['--body-bg-image'];
    }
    return vars;
  }

  function seed() {
    var db = {
      dataVersion: DATA_VERSION,
      admin: {
        username: 'admin',
        password: 'admin12345',
        name: 'School Administrator',
        email: 'admin@gallayr.school',
        phone: '',
        avatar: ''
      },
      classes: CLASSES.slice(),
      students: [],
      teachers: [],
      subjects: defaultSubjects(),
      exams: [],
      results: [],
      attendance: [],
      activity: [],
      notifications: [],
      taabuurNotes: [],
      theme: cloneTheme(),
      gone: [],
      counters: { student: 0, teacher: 0, result: 0, attendance: 0, activity: 0, notification: 0 }
    };

    REAL_STUDENTS.forEach(function (row) {
      db.students.push({
        id: row[0],
        name: (row[1] + ' ' + row[2]).trim(),
        gender: '',
        className: row[3],
        year: 2026,
        parent: {
          id: 'P' + row[0],
          name: (row[2] || row[1]) + ' Family',
          phone: '',
          password: 'parent123'
        },
        enrolled: '2025-09-01',
        status: 'active'
      });
    });
    db.counters.student = db.students.length;

    db.teachers = [
      {
        id: 'TCH001', name: 'Fatima Hassan', subject: 'Mathematics', subjects: ['Mathematics'],
        phone: '+252614000001', email: 'fatima@gallayr.school', password: 'teacher123',
        classes: ['Grade 5', 'Grade 6'],
        permissions: { enterResults: true, markPresent: true, markLate: true, markAbsent: true, markSick: true },
        status: 'active', joined: '2023-09-01'
      },
      {
        id: 'TCH002', name: 'Abdirahman Ali', subject: 'English', subjects: ['English'],
        phone: '+252614000002', email: 'abdirahman@gallayr.school', password: 'teacher123',
        classes: ['Grade 7'],
        permissions: { enterResults: true, markPresent: true, markLate: true, markAbsent: false, markSick: false },
        status: 'active', joined: '2024-01-15'
      },
      {
        id: 'TCH003', name: 'Khadija Nur', subject: 'Science', subjects: ['Science'],
        phone: '+252614000003', email: 'khadija@gallayr.school', password: 'teacher123',
        classes: [],
        permissions: { enterResults: false, markPresent: true, markLate: true, markAbsent: true, markSick: true },
        status: 'active', joined: '2022-09-01'
      },
      {
        id: 'TCH004', name: 'Mohamed Jama', subject: 'Somali', subjects: ['Somali'],
        phone: '+252614000004', email: 'mohamed@gallayr.school', password: 'teacher123',
        classes: ['Grade 4'],
        permissions: { enterResults: true, markPresent: true, markLate: true, markAbsent: true, markSick: true },
        status: 'active', joined: '2021-09-01'
      },
      {
        id: 'TCH005', name: 'Amina Warsame', subject: 'Islamic Studies', subjects: ['Islamic Studies'],
        phone: '+252614000005', email: 'amina@gallayr.school', password: 'teacher123',
        classes: [],
        permissions: emptyPerms(false),
        status: 'active', joined: '2025-09-01'
      },
      {
        id: 'TCH006', name: 'Yusuf Omar', subject: 'Geography', subjects: ['Geography'],
        phone: '+252614000006', email: 'yusuf@gallayr.school', password: 'teacher123',
        classes: [],
        permissions: { enterResults: true, markPresent: true, markLate: false, markAbsent: false, markSick: false },
        status: 'active', joined: '2024-09-01'
      }
    ];
    db.counters.teacher = db.teachers.length;

    return db;
  }

  /* v1 (demo students) → v2 (real students): keep only theme + admin password.
     v2 → v3: full name + teacher subjects + exams — keep all data, transform in place.
     v3 → v4: notifications store — keep all data, transform in place.
     v4 → v5: admin-managed subjects list — keep all data, transform in place. */
  function migrate(old) {
    var ver = Number(old && old.dataVersion) || 1;
    if (ver < 2) {
      var fresh = seed();
      if (old.theme) fresh.theme = normalizeTheme(old.theme);
      if (old.admin) fresh.admin = old.admin;
      try { localStorage.removeItem(TAABUUR_DB_KEY); } catch (e) { /* ignore */ }
      return fresh;
    }
    var db = old;
    db.dataVersion = DATA_VERSION;
    if (!Array.isArray(db.gone)) db.gone = [];
    if (!Array.isArray(db.exams)) db.exams = [];
    if (!Array.isArray(db.taabuurNotes)) db.taabuurNotes = [];
    if (!db.classes || !db.classes.length) db.classes = CLASSES.slice();
    db.admin = db.admin || { username: 'admin', password: 'admin12345', name: 'School Administrator', email: '' };
    if (db.admin.phone == null) db.admin.phone = '';
    if (db.admin.avatar == null) db.admin.avatar = '';
    (db.students || []).forEach(function (s) {
      if (!s.name) {
        s.name = ((s.firstName || '') + ' ' + (s.lastName || '')).trim() || s.id;
      }
      delete s.firstName;
      delete s.lastName;
    });
    (db.teachers || []).forEach(function (t) {
      if (!Array.isArray(t.subjects) || !t.subjects.length) {
        t.subjects = [t.subject || 'General'];
      }
      t.subject = t.subjects[0] || 'General';
      if (t.avatar == null) t.avatar = '';
    });
    if (!Array.isArray(db.notifications)) db.notifications = [];
    if (!Array.isArray(db.subjects) || !db.subjects.length) {
      var subSet = {};
      var subList = [];
      defaultSubjects().forEach(function (s) { if (!subSet[s]) { subSet[s] = true; subList.push(s); } });
      (db.teachers || []).forEach(function (t) {
        (Array.isArray(t.subjects) ? t.subjects : (t.subject ? [t.subject] : [])).forEach(function (s) {
          s = String(s || '').trim();
          if (s && !subSet[s]) { subSet[s] = true; subList.push(s); }
        });
      });
      db.subjects = subList;
    }
    if (!db.counters) db.counters = {};
    if (db.counters.notification == null) db.counters.notification = 0;
    return db;
  }

  function read() {
    try {
      var raw = localStorage.getItem(DB_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.students && parsed.teachers) {
          if (parsed.dataVersion !== DATA_VERSION) {
            var migrated = migrate(parsed);
            /* structure migration only — do not stamp updatedAt or push */
            try { localStorage.setItem(DB_KEY, JSON.stringify(migrated)); } catch (e) { /* ignore */ }
            return migrated;
          }
          if (!Array.isArray(parsed.gone)) {
            parsed.gone = [];
            write(parsed);
          }
          if (!parsed.theme) {
            parsed.theme = cloneTheme();
            /* storage repair only — do not stamp updatedAt or push */
            try { localStorage.setItem(DB_KEY, JSON.stringify(parsed)); } catch (e) { /* ignore */ }
          }
          return parsed;
        }
      }
    } catch (e) { /* corrupted storage, reseed */ }
    var fresh = seed();
    /* Fresh visitor: start with the public website theme when one is known. */
    try {
      var pubRaw = localStorage.getItem('gallayr_public_theme_v1');
      if (pubRaw) {
        var pub = JSON.parse(pubRaw);
        if (pub && pub.theme) {
          fresh.theme = normalizeTheme(pub.theme);
          if (pub.themeUpdatedAt) fresh.themeUpdatedAt = pub.themeUpdatedAt;
        }
      }
    } catch (e) { /* ignore */ }
    /* Seed is baseline, not a user edit: do not stamp updatedAt or push —
       a stamped seed would outrank an unstamped cloud document. */
    try { localStorage.setItem(DB_KEY, JSON.stringify(fresh)); } catch (e) { /* ignore */ }
    return fresh;
  }

  function write(db) {
    try {
      if (db && typeof db === 'object') db.updatedAt = Date.now();
      localStorage.setItem(DB_KEY, JSON.stringify(db));
      if (window.SupabaseSync) window.SupabaseSync.pushSchool(db);
      return true;
    } catch (e) {
      /* storage full or unavailable */
      return false;
    }
  }

  function uid(prefix, value) {
    return prefix + pad(value, prefix === 'ACT' ? 5 : 5);
  }

  function logActivity(db, type, message, by) {
    db.counters.activity = (db.counters.activity || 0) + 1;
    db.activity.unshift({
      id: 'ACT' + pad(db.counters.activity, 5),
      type: type,
      message: message,
      by: by || 'system',
      at: new Date().toISOString()
    });
    if (db.activity.length > 60) db.activity.length = 60;
  }

  function studentName(db, id) {
    var st = db.students.filter(function (s) { return s.id === id; })[0];
    return st ? st.name : id;
  }

  function attKey(studentId, date) {
    return String(studentId == null ? '' : studentId) + '|' + String(date == null ? '' : date);
  }

  function addAttGone(db, rec, at) {
    if (!rec) return;
    var key = attKey(rec.studentId, rec.date);
    if (!Array.isArray(db.attGone)) db.attGone = [];
    db.attGone = db.attGone.filter(function (g) { return !g || g.key !== key; });
    db.attGone.push({
      key: key,
      id: rec.id,
      studentId: rec.studentId,
      date: rec.date,
      at: at || Date.now()
    });
    if (db.attGone.length > 1000) db.attGone = db.attGone.slice(-1000);
  }

  function clearAttGone(db, studentId, date) {
    if (!Array.isArray(db.attGone)) return;
    var key = attKey(studentId, date);
    db.attGone = db.attGone.filter(function (g) { return !g || g.key !== key; });
  }

  function teacherName(db, id) {
    if (id === 'admin') return 'Admin';
    var t = db.teachers.filter(function (x) { return x.id === id; })[0];
    return t ? t.name : id;
  }

  function notificationKey(session) {
    return (session && session.role ? session.role : '') + ':' + (session && session.id ? session.id : '');
  }

  function audienceForRole(role) {
    if (role === 'teacher') return 'teachers';
    if (role === 'parent') return 'parents';
    if (role === 'admin') return 'all';
    return null;
  }

  function pushNotification(db, payload) {
    db.notifications = db.notifications || [];
    db.counters = db.counters || {};
    if (db.counters.notification == null) db.counters.notification = 0;
    var type = String(payload.type || 'info');
    var title = String(payload.title || 'Notification');
    var message = String(payload.message || '');
    var audience = payload.audience === 'teachers' || payload.audience === 'parents' || payload.audience === 'all'
      ? payload.audience : 'all';
    var route = String(payload.route || '');
    /* dedup: do not duplicate an identical unread notification still present */
    var existing = (db.notifications || []).find(function (n) {
      return n.type === type && n.title === title && n.message === message && n.audience === audience;
    });
    if (existing) {
      existing.createdAt = new Date().toISOString();
      existing.readBy = [];
      existing.deletedBy = [];
      return existing;
    }
    db.counters.notification++;
    var item = {
      id: 'NTF' + pad(db.counters.notification, 5),
      type: type,
      title: title,
      message: message,
      audience: audience,
      route: route,
      createdAt: new Date().toISOString(),
      createdBy: payload.createdBy || 'system',
      readBy: [],
      deletedBy: []
    };
    db.notifications.unshift(item);
    if (db.notifications.length > 80) db.notifications.length = 80;
    return item;
  }

  function visibleNotifications(db, session) {
    var roleKey = audienceForRole(session && session.role);
    var key = notificationKey(session);
    var teacherJoined = null;
    if (session && session.role === 'teacher' && session.id) {
      var t = db.teachers.filter(function (x) { return x.id === session.id; })[0];
      teacherJoined = t && t.joined ? String(t.joined).slice(0, 10) : null;
    }
    return (db.notifications || []).filter(function (n) {
      if (session && session.role === 'admin') return (n.deletedBy || []).indexOf(key) === -1; /* administrator sees every audience */
      if (n.audience !== 'all' && n.audience !== roleKey) return false;
      if (roleKey === 'teachers' && teacherJoined && String(n.createdAt || '').slice(0, 10) < teacherJoined) return false;
      return (n.deletedBy || []).indexOf(key) === -1;
    }).map(function (n) {
      return {
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        audience: n.audience,
        route: n.route || '',
        createdAt: n.createdAt,
        read: (n.readBy || []).indexOf(key) !== -1
      };
    });
  }

  function markResults(db, results) {
    var enriched = results.map(function (r) {
      var student = db.students.filter(function (s) { return s.id === r.studentId; })[0];
      var pct = resultPct(r);
      return {
        id: r.id,
        studentId: r.studentId,
        studentName: student ? student.name : r.studentId,
        className: student ? student.className : '',
        subject: r.subject,
        examId: r.examId || '',
        examName: resultLabel(r),
        score: r.score,
        maxScore: r.maxScore || 100,
        pct: Math.round(pct * 100) / 100,
        grade: r.grade,
        remark: r.remark,
        status: r.status,
        date: r.date,
        enteredBy: r.enteredBy
      };
    });
    enriched.sort(function (a, b) {
      var d = String(b.date || '').localeCompare(String(a.date || ''));
      return d !== 0 ? d : b.pct - a.pct;
    });
    return enriched;
  }

  function analyzeResultRows(rows) {
    function avg(list) {
      if (!list.length) return 0;
      var sum = list.reduce(function (a, r) { return a + r.pct; }, 0);
      return Math.round((sum / list.length) * 100) / 100;
    }
    function byPct(a, b) { return b.pct - a.pct; }
    var bySubject = {};
    var byExam = {};
    var byStudent = {};
    rows.forEach(function (r) {
      if (!bySubject[r.subject]) bySubject[r.subject] = [];
      bySubject[r.subject].push(r);
      var examKey = r.examId || r.examName || r.id;
      if (!byExam[examKey]) byExam[examKey] = [];
      byExam[examKey].push(r);
      if (!byStudent[r.studentId]) byStudent[r.studentId] = [];
      byStudent[r.studentId].push(r);
    });
    function summarize(key, list, nameKey) {
      return Object.keys(list).map(function (k) {
        var items = list[k].slice().sort(byPct);
        var failed = items.filter(function (r) { return r.pct < 50; });
        var out = {
          count: items.length,
          avgPct: avg(items),
          highest: items[0] || null,
          lowest: items[items.length - 1] || null,
          failedCount: failed.length
        };
        out[key] = k;
        if (nameKey) out[nameKey] = items[0] ? items[0][nameKey] : k;
        return out;
      });
    }
    var students = Object.keys(byStudent).map(function (id) {
      var items = byStudent[id].slice().sort(byPct);
      var exams = {};
      items.forEach(function (r) { exams[r.examId || r.examName || r.id] = true; });
      return {
        studentId: id,
        studentName: items[0].studentName,
        className: items[0].className,
        resultCount: items.length,
        examCount: Object.keys(exams).length,
        avgPct: avg(items),
        highest: items[0] || null,
        lowest: items[items.length - 1] || null,
        failedCount: items.filter(function (r) { return r.pct < 50; }).length,
        results: items
      };
    }).sort(function (a, b) {
      var d = String(a.className).localeCompare(String(b.className));
      return d !== 0 ? d : String(a.studentName).localeCompare(String(b.studentName));
    });
    var sorted = rows.slice().sort(byPct);
    return {
      totals: {
        students: students.length,
        exams: Object.keys(byExam).length,
        results: rows.length,
        avgPct: avg(rows),
        failedCount: rows.filter(function (r) { return r.pct < 50; }).length
      },
      highest: sorted.slice(0, 10),
      lowest: sorted.slice(-10).reverse(),
      failed: sorted.filter(function (r) { return r.pct < 50; }),
      subjects: summarize('subject', bySubject),
      exams: summarize('examId', byExam, 'examName'),
      students: students,
      results: rows
    };
  }

  var School = {

    reset: function () {
      localStorage.removeItem(DB_KEY);
      localStorage.removeItem(SESSION_KEY);
      try { localStorage.removeItem(TAABUUR_DB_KEY); } catch (e) { /* ignore */ }
      return read();
    },

    session: function () {
      try {
        var raw = localStorage.getItem(SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    },

    setSession: function (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return session;
    },

    clearSession: function () {
      localStorage.removeItem(SESSION_KEY);
      if (window.SupabaseSync && window.SupabaseSync.logout) {
        try { window.SupabaseSync.logout(); } catch (e) { /* ignore */ }
      }
    },

    loginAdmin: function (username, password) {
      var db = read();
      var u = String(username || '').trim();
      var p = String(password || '');
      if (u === db.admin.username && p === db.admin.password) {
        School.setSession({ role: 'admin', id: 'admin', name: db.admin.name, at: Date.now() });
        logActivity(db, 'auth', 'Admin signed in', 'admin');
        write(db);
        return { ok: true };
      }
      return { ok: false, error: 'Invalid credentials' };
    },

    loginTeacher: function (id, password) {
      var db = read();
      var raw = String(id || '').trim();
      var tid = raw.toUpperCase();
      var t = db.teachers.filter(function (x) {
        return x.id === tid || x.id.toLowerCase() === raw.toLowerCase() ||
          (x.email && x.email.toLowerCase() === raw.toLowerCase());
      })[0];
      if (!t || String(password || '') !== t.password) return { ok: false, error: 'Invalid credentials' };
      if (t.status !== 'active') return { ok: false, error: 'This account is deactivated' };
      School.setSession({ role: 'teacher', id: t.id, name: t.name, at: Date.now() });
      return { ok: true, teacher: t };
    },

    loginParent: function (id, password) {
      var db = read();
      var pid = String(id || '').trim().toUpperCase();
      var matches = db.students.filter(function (s) {
        return s.parent && s.parent.id === pid && String(password || '') === s.parent.password;
      });
      if (!matches.length) return { ok: false, error: 'Invalid credentials' };
      School.setSession({
        role: 'parent',
        id: matches[0].parent.id,
        name: matches[0].parent.name,
        children: matches.map(function (s) { return s.id; }),
        at: Date.now()
      });
      return { ok: true };
    },

    changeAdminPassword: function (oldPass, newPass) {
      var db = read();
      if (String(oldPass) !== db.admin.password) return { ok: false, error: 'Current password is incorrect' };
      if (String(newPass || '').length < 6) return { ok: false, error: 'New password must be at least 6 characters' };
      db.admin.password = String(newPass);
      db.admin.passwordAt = Date.now();
      logActivity(db, 'settings', 'Admin password changed', 'admin');
      write(db);
      if (window.SupabaseSync && window.SupabaseSync.flushNow) {
        try { window.SupabaseSync.flushNow(); } catch (e) { /* retry via queue */ }
      }
      return { ok: true };
    },

    getTheme: function () {
      return normalizeTheme(read().theme);
    },

    themePresets: function () {
      return THEME_PRESETS.map(function (p) {
        return { id: p.id, name: p.name, colorA: p.colorA, colorB: p.colorB };
      });
    },

    themePatterns: function () {
      return THEME_PATTERNS.map(function (p) {
        return {
          id: p.id,
          name: p.name,
          size: p.size,
          image: function (color) { return svgUrl(p.build(normHex(color, THEME_DEFAULT.colorA))); }
        };
      });
    },

    brandVars: brandVars,

    saveTheme: function (theme) {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Only the administrator can change the theme' };
      if (theme && theme.background && String(theme.background.image || '').length > 1500000) {
        return { ok: false, error: 'Background image is too large for browser storage.' };
      }
      var db = read();
      db.theme = normalizeTheme(theme);
      db.themeUpdatedAt = Date.now();
      logActivity(db, 'theme', 'Website appearance updated (' + db.theme.background.mode + ' background)', 'admin');
      if (!write(db)) return { ok: false, error: 'Browser storage is full — use a smaller background image.' };
      if (window.SupabaseSync && window.SupabaseSync.flushNow) window.SupabaseSync.flushNow();
      School.applyTheme(db.theme);
      return { ok: true, theme: db.theme };
    },

    resetTheme: function () {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Only the administrator can reset the theme' };
      var db = read();
      db.theme = cloneTheme();
      db.themeUpdatedAt = Date.now();
      logActivity(db, 'theme', 'Appearance reset to default', 'admin');
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      if (window.SupabaseSync && window.SupabaseSync.flushNow) window.SupabaseSync.flushNow();
      School.applyTheme(db.theme);
      return { ok: true, theme: db.theme };
    },

    applyTheme: function (theme) {
      var t = theme == null ? School.getTheme() : normalizeTheme(theme);
      var vars = School.brandVars(t);
      if (typeof document !== 'undefined' && document.documentElement) {
        var root = document.documentElement;
        THEME_VARS.forEach(function (key) { root.style.removeProperty(key); });
        Object.keys(vars).forEach(function (key) { root.style.setProperty(key, vars[key]); });
        root.setAttribute('data-dash-cover', t.background.cover === false ? 'off' : 'on');
      }
      return vars;
    },

    listStudents: function (filters) {
      var db = read();
      filters = filters || {};
      var q = String(filters.q || '').trim().toLowerCase();
      return db.students.filter(function (s) {
        if (filters.className && s.className !== filters.className) return false;
        if (filters.gender && s.gender !== filters.gender) return false;
        if (filters.status && s.status !== filters.status) return false;
        if (filters.ids && filters.ids.indexOf(s.id) === -1) return false;
        if (q) {
          var hay = (s.id + ' ' + s.name + ' ' + s.className + ' ' + (s.parent ? s.parent.name : '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });
    },

    getStudent: function (id) {
      var db = read();
      return db.students.filter(function (s) { return s.id === id; })[0] || null;
    },

    addStudent: function (data) {
      var db = read();
      var fullName = String(data.name || '').trim() ||
        ((String(data.firstName || '').trim() + ' ' + String(data.lastName || '').trim()).trim());
      if (!fullName) return { ok: false, error: 'Full name is required' };
      var id = nextFreeId(db.students.map(function (s) { return s.id; }), 'STD', 4);
      var student = {
        id: id,
        name: fullName,
        gender: data.gender === 'Female' ? 'Female' : data.gender === 'Male' ? 'Male' : '',
        className: data.className || (db.classes[0] || CLASSES[0]),
        year: Number(data.year) || 2026,
        parent: {
          id: 'P' + id,
          name: String(data.parentName || '').trim(),
          phone: String(data.parentPhone || '').trim(),
          password: String(data.parentPassword || 'parent123')
        },
        enrolled: today(),
        status: 'active'
      };
      db.students.push(student);
      logActivity(db, 'student', 'New student enrolled: ' + student.name + ' (' + student.className + ')', 'admin');
      pushNotification(db, {
        type: 'student',
        title: 'New student registered',
        message: student.name + ' has been added to class ' + student.className + '.',
        audience: 'teachers',
        route: 'students',
        createdBy: 'admin'
      });
      write(db);
      return { ok: true, student: student };
    },

    updateStudent: function (id, data) {
      var db = read();
      var s = db.students.filter(function (x) { return x.id === id; })[0];
      if (!s) return { ok: false, error: 'Student not found' };
      if (data.name != null) s.name = String(data.name).trim();
      else if (data.firstName != null || data.lastName != null) {
        s.name = ((data.firstName || '') + ' ' + (data.lastName || '')).trim() || s.name;
      }
      if (data.gender != null) s.gender = data.gender === 'Female' ? 'Female' : 'Male';
      if (data.className != null) s.className = data.className;
      if (data.status != null) s.status = data.status;
      if (data.parentName != null) s.parent.name = String(data.parentName).trim();
      if (data.parentPhone != null) s.parent.phone = String(data.parentPhone).trim();
      if (data.parentPassword) s.parent.password = String(data.parentPassword);
      logActivity(db, 'student', 'Student updated: ' + s.id, 'admin');
      write(db);
      return { ok: true, student: s };
    },

    deleteStudent: function (id) {
      var db = read();
      var before = db.students.length;
      db.students = db.students.filter(function (x) { return x.id !== id; });
      if (db.students.length === before) return { ok: false, error: 'Student not found' };
      db.results = db.results.filter(function (r) { return r.studentId !== id; });
      var removedAtt = db.attendance.filter(function (a) { return a.studentId === id; });
      removedAtt.forEach(function (a) { addAttGone(db, a); });
      db.attendance = db.attendance.filter(function (a) { return a.studentId !== id; });
      if (!Array.isArray(db.gone)) db.gone = [];
      var sid = String(id);
      if (db.gone.indexOf(sid) === -1) db.gone.push(sid);
      logActivity(db, 'student', 'Student removed: ' + id, 'admin');
      write(db);
      return { ok: true };
    },

    listTeachers: function (filters) {
      var db = read();
      filters = filters || {};
      var q = String(filters.q || '').trim().toLowerCase();
      return db.teachers.filter(function (t) {
        if (filters.subject && (t.subjects || []).indexOf(filters.subject) === -1) return false;
        if (q && (t.id + ' ' + t.name + ' ' + (t.subjects || []).join(' ')).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
    },

    getTeacher: function (id) {
      var db = read();
      return db.teachers.filter(function (t) { return t.id === id; })[0] || null;
    },

    addTeacher: function (data) {
      var db = read();
      var id = nextFreeId(db.teachers.map(function (t) { return t.id; }), 'TCH', 3);
      var subjects = Array.isArray(data.subjects) && data.subjects.length
        ? data.subjects.map(function (s) { return String(s).trim(); }).filter(Boolean)
        : [String(data.subject || '').trim() || 'General'];
      var teacher = {
        id: id,
        name: String(data.name || '').trim(),
        subject: subjects[0] || 'General',
        subjects: subjects,
        phone: String(data.phone || '').trim(),
        email: String(data.email || '').trim(),
        password: String(data.password || 'teacher123'),
        classes: Array.isArray(data.classes) ? data.classes.slice() : [],
        permissions: emptyPerms(false),
        status: 'active',
        joined: today(),
        avatar: ''
      };
      db.teachers.push(teacher);
      logActivity(db, 'teacher', 'Teacher account created: ' + teacher.name, 'admin');
      write(db);
      return { ok: true, teacher: teacher };
    },

    updateTeacher: function (id, data) {
      var db = read();
      var t = db.teachers.filter(function (x) { return x.id === id; })[0];
      if (!t) return { ok: false, error: 'Teacher not found' };
      if (data.name != null) t.name = String(data.name).trim();
      if (Array.isArray(data.subjects)) {
        var subs = data.subjects.map(function (s) { return String(s).trim(); }).filter(Boolean);
        if (subs.length) {
          t.subjects = subs;
          t.subject = subs[0];
        }
      } else if (data.subject != null) {
        t.subject = String(data.subject).trim();
        t.subjects = [t.subject];
      }
      if (data.phone != null) t.phone = String(data.phone).trim();
      if (data.email != null) t.email = String(data.email).trim();
      if (data.classes != null) t.classes = data.classes.slice();
      if (data.status != null) t.status = data.status;
      if (data.password) t.password = String(data.password);
      logActivity(db, 'teacher', 'Teacher updated: ' + t.id + ' ' + t.name, 'admin');
      write(db);
      return { ok: true, teacher: t };
    },

    deleteTeacher: function (id) {
      var db = read();
      var before = db.teachers.length;
      db.teachers = db.teachers.filter(function (x) { return x.id !== id; });
      if (db.teachers.length === before) return { ok: false, error: 'Teacher not found' };
      if (!Array.isArray(db.gone)) db.gone = [];
      var tid = String(id);
      if (db.gone.indexOf(tid) === -1) db.gone.push(tid);
      logActivity(db, 'teacher', 'Teacher removed: ' + id, 'admin');
      write(db);
      return { ok: true };
    },

    setPermissions: function (id, permissions) {
      var db = read();
      var t = db.teachers.filter(function (x) { return x.id === id; })[0];
      if (!t) return { ok: false, error: 'Teacher not found' };
      var granted = [];
      ALL_PERMISSIONS.forEach(function (key) {
        var on = Boolean(permissions && permissions[key]);
        t.permissions[key] = on;
        if (on) granted.push(key);
      });
      logActivity(db, 'permission', 'Permissions updated for ' + t.name + ' (' + granted.length + ' granted)', 'admin');
      write(db);
      return { ok: true, teacher: t };
    },

    resetTeacherPassword: function (id, newPassword) {
      var db = read();
      var t = db.teachers.filter(function (x) { return x.id === id; })[0];
      if (!t) return { ok: false, error: 'Teacher not found' };
      t.password = String(newPassword || 'teacher123');
      logActivity(db, 'teacher', 'Password reset for ' + t.name, 'admin');
      write(db);
      return { ok: true };
    },

    listResults: function (filters) {
      var db = read();
      filters = filters || {};
      var q = String(filters.q || '').trim().toLowerCase();
      return db.results.filter(function (r) {
        if (filters.studentId && r.studentId !== filters.studentId) return false;
        if (filters.subject && r.subject !== filters.subject) return false;
        if (filters.term && r.term !== filters.term) return false;
        if (filters.examId && r.examId !== filters.examId) return false;
        if (filters.status && r.status !== filters.status) return false;
        if (filters.excludeDraft && r.status === 'draft') return false;
        if (filters.enteredBy && r.enteredBy !== filters.enteredBy) return false;
        if (filters.className) {
          var st = db.students.filter(function (s) { return s.id === r.studentId; })[0];
          if (!st || st.className !== filters.className) return false;
        }
        if (q) {
          var stu = db.students.filter(function (s) { return s.id === r.studentId; })[0];
          var hay = (r.studentId + ' ' + r.subject + ' ' + (stu ? stu.name + ' ' + stu.className : '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });
    },

    addResult: function (data, byId, byRole) {
      var db = read();
      var exam = null;
      if (data.examId) {
        exam = db.exams.filter(function (e) { return e.id === data.examId; })[0];
        if (!exam) return { ok: false, error: 'Exam not found' };
      }
      var maxScore = exam ? Number(exam.maxScore) : (Number(data.maxScore) > 0 ? Number(data.maxScore) : 100);
      var score = Math.max(0, Math.min(maxScore, Math.round(Number(data.score))));
      if (isNaN(score)) return { ok: false, error: 'Score must be a number between 0 and ' + maxScore };
      var student = db.students.filter(function (s) { return s.id === data.studentId; })[0];
      if (!student) return { ok: false, error: 'Student not found' };
      db.counters.result = (db.counters.result || 0) + 1;
      var pct = pctFor(score, maxScore);
      var status = data.status === 'draft' ? 'draft' : (byRole === 'admin' ? 'approved' : 'pending');
      var result = {
        id: 'RES' + pad(db.counters.result, 5),
        studentId: student.id,
        subject: String(data.subject || '').trim(),
        examId: exam ? exam.id : (data.examId || ''),
        examName: exam ? exam.name : '',
        maxScore: maxScore,
        term: exam ? exam.name : (data.term || TERMS[0]),
        year: Number(data.year) || 2026,
        score: score,
        grade: gradeFor(pct),
        remark: remarkFor(pct),
        enteredBy: byId,
        status: status,
        date: today()
      };
      if (!result.subject) return { ok: false, error: 'Subject is required' };
      db.results.push(result);
      if (status !== 'draft') {
        logActivity(db, 'results', 'Results submitted for ' + student.name + ' (' + result.subject + ')', byId);
      }
      write(db);
      return { ok: true, result: result };
    },

    setResultStatus: function (id, status) {
      var db = read();
      var r = db.results.filter(function (x) { return x.id === id; })[0];
      if (!r) return { ok: false, error: 'Result not found' };
      r.status = status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'pending';
      logActivity(db, 'results', 'Result ' + r.id + ' marked ' + r.status, 'admin');
      write(db);
      return { ok: true, result: r };
    },

    bulkResultStatus: function (ids, status, by) {
      var db = read();
      var count = 0;
      db.results.forEach(function (r) {
        if (ids.indexOf(r.id) !== -1) {
          r.status = status;
          count++;
        }
      });
      if (count) logActivity(db, 'results', count + ' results marked ' + status, by || 'admin');
      write(db);
      return { ok: true, count: count };
    },

    deleteResult: function (id) {
      var db = read();
      var before = db.results.length;
      db.results = db.results.filter(function (x) { return x.id !== id; });
      if (db.results.length === before) return { ok: false, error: 'Result not found' };
      logActivity(db, 'results', 'Result removed: ' + id, 'admin');
      write(db);
      return { ok: true };
    },

    approvedResultsFor: function (studentId) {
      var db = read();
      return db.results.filter(function (r) { return r.studentId === studentId && r.status === 'approved'; });
    },

    listAttendance: function (filters) {
      var db = read();
      filters = filters || {};
      return db.attendance.filter(function (a) {
        if (filters.date && a.date !== filters.date) return false;
        if (filters.from && a.date < filters.from) return false;
        if (filters.to && a.date > filters.to) return false;
        if (filters.status && a.status !== filters.status) return false;
        if (filters.approval && a.approval !== filters.approval) return false;
        if (filters.markedBy && a.markedBy !== filters.markedBy) return false;
        if (filters.studentId && a.studentId !== filters.studentId) return false;
        if (filters.className) {
          var st = db.students.filter(function (s) { return s.id === a.studentId; })[0];
          if (!st || st.className !== filters.className) return false;
        }
        if (filters.ids && filters.ids.indexOf(a.studentId) === -1) return false;
        return true;
      });
    },

    markAttendance: function (records, byId) {
      var db = read();
      var added = 0;
      records.forEach(function (rec) {
        var student = db.students.filter(function (s) { return s.id === rec.studentId; })[0];
        if (!student) return;
        var existing = db.attendance.filter(function (a) {
          return a.studentId === rec.studentId && a.date === rec.date;
        })[0];
        var status = ['present', 'absent', 'late', 'sick'].indexOf(rec.status) !== -1 ? rec.status : 'present';
        var nowIso = new Date().toISOString();
        var nowMs = Date.now();
        if (existing) {
          existing.status = status;
          existing.note = rec.note || existing.note || '';
          existing.markedBy = byId;
          existing.approval = 'pending';
          existing.submittedAt = nowIso;
          existing.updatedAt = nowMs;
        } else {
          db.counters.attendance = (db.counters.attendance || 0) + 1;
          db.attendance.push({
            id: 'ATT' + nowMs.toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase(),
            studentId: rec.studentId,
            date: rec.date,
            status: status,
            note: rec.note || '',
            markedBy: byId,
            approval: 'pending',
            submittedAt: nowIso,
            updatedAt: nowMs
          });
        }
        clearAttGone(db, rec.studentId, rec.date);
        added++;
      });
      if (added) logActivity(db, 'attendance', 'Attendance submitted for ' + added + ' student(s)', byId);
      write(db);
      return { ok: true, count: added };
    },

    setAttendanceStatus: function (id, approval) {
      var db = read();
      var a = db.attendance.filter(function (x) { return x.id === id; })[0];
      if (!a) return { ok: false, error: 'Record not found' };
      a.approval = approval === 'approved' ? 'approved' : approval === 'rejected' ? 'rejected' : 'pending';
      a.updatedAt = Date.now();
      logActivity(db, 'attendance', 'Attendance ' + a.id + ' marked ' + a.approval, 'admin');
      write(db);
      return { ok: true, record: a };
    },

    bulkAttendanceStatus: function (ids, approval, by) {
      var db = read();
      var count = 0;
      var nowMs = Date.now();
      db.attendance.forEach(function (a) {
        if (ids.indexOf(a.id) !== -1) {
          a.approval = approval;
          a.updatedAt = nowMs;
          count++;
        }
      });
      if (count) logActivity(db, 'attendance', count + ' attendance records marked ' + approval, by || 'admin');
      write(db);
      return { ok: true, count: count };
    },

    deleteAttendance: function (id) {
      var db = read();
      var rec = db.attendance.filter(function (x) { return x.id === id; })[0];
      if (!rec) return { ok: false, error: 'Record not found' };
      db.attendance = db.attendance.filter(function (x) { return x.id !== id; });
      addAttGone(db, rec, Date.now());
      logActivity(db, 'attendance', 'Attendance record removed: ' + id, 'admin');
      write(db);
      return { ok: true };
    },

    attendanceSummary: function (filters) {
      var rows = School.listAttendance(filters);
      var summary = { present: 0, absent: 0, late: 0, sick: 0, total: rows.length, pending: 0 };
      rows.forEach(function (a) {
        summary[a.status] = (summary[a.status] || 0) + 1;
        if (a.approval === 'pending') summary.pending++;
      });
      return summary;
    },

    stats: function () {
      var db = read();
      var date = today();
      var attToday = db.attendance.filter(function (a) { return a.date === date; });
      var present = 0, absent = 0, late = 0, sick = 0, pendingAtt = 0;
      attToday.forEach(function (a) {
        if (a.status === 'present') present++;
        else if (a.status === 'absent') absent++;
        else if (a.status === 'late') late++;
        else if (a.status === 'sick') sick++;
        if (a.approval === 'pending') pendingAtt++;
      });
      var pendingRes = db.results.filter(function (r) { return r.status === 'pending'; }).length;
      var approvedRes = db.results.filter(function (r) { return r.status === 'approved'; }).length;
      var activeStudents = db.students.filter(function (s) { return s.status === 'active'; }).length;
      var activeTeachers = db.teachers.filter(function (t) { return t.status === 'active'; }).length;
      var last7 = [];
      for (var i = 6; i >= 0; i--) {
        var d = dateOffset(-i);
        var count = db.attendance.filter(function (a) { return a.date === d; }).length +
          db.results.filter(function (r) { return r.date === d; }).length;
        last7.push({ date: d, count: count });
      }
      return {
        students: db.students.length,
        activeStudents: activeStudents,
        teachers: db.teachers.length,
        activeTeachers: activeTeachers,
        male: db.students.filter(function (s) { return s.gender === 'Male'; }).length,
        female: db.students.filter(function (s) { return s.gender === 'Female'; }).length,
        present: present,
        absent: absent,
        late: late,
        sick: sick,
        markedToday: attToday.length,
        pendingAttendance: pendingAtt,
        pendingResults: pendingRes,
        pending: pendingAtt + pendingRes,
        approvedResults: approvedRes,
        totalResults: db.results.length,
        last7: last7
      };
    },

    teacherStats: function (teacherId) {
      var db = read();
      var results = db.results.filter(function (r) { return r.enteredBy === teacherId; });
      var attendance = db.attendance.filter(function (a) { return a.markedBy === teacherId; });
      var teacher = db.teachers.filter(function (t) { return t.id === teacherId; })[0];
      var students = [];
      if (teacher) {
        students = db.students.filter(function (s) { return teacher.classes.indexOf(s.className) !== -1; });
      }
      return {
        students: students.length,
        classes: teacher ? teacher.classes.length : 0,
        resultsEntered: results.length,
        resultsPending: results.filter(function (r) { return r.status === 'pending'; }).length,
        resultsApproved: results.filter(function (r) { return r.status === 'approved'; }).length,
        attendanceMarked: attendance.length,
        attendancePending: attendance.filter(function (a) { return a.approval === 'pending'; }).length,
        attendanceApproved: attendance.filter(function (a) { return a.approval === 'approved'; }).length
      };
    },

    listActivity: function (limit) {
      var db = read();
      return db.activity.slice(0, limit || 10);
    },

    _systemNotify: function (payload) {
      var db = read();
      var s = School.session();
      var item = pushNotification(db, {
        type: payload && payload.type,
        title: payload && payload.title,
        message: payload && payload.message,
        audience: payload && payload.audience,
        route: payload && payload.route,
        createdBy: (s && (s.id || s.role)) || (payload && payload.createdBy) || 'system'
      });
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true, notification: item };
    },

    addNotification: function (payload) {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Only the administrator can publish notifications' };
      return School._systemNotify(payload);
    },

    listNotifications: function () {
      var sess = School.session();
      if (!sess) return [];
      return visibleNotifications(read(), sess);
    },

    unreadNotificationCount: function () {
      return School.listNotifications().filter(function (n) { return !n.read; }).length;
    },

    markNotificationRead: function (id) {
      var sess = School.session();
      if (!sess) return { ok: false, error: 'Sign in required' };
      var db = read();
      var key = notificationKey(sess);
      var item = (db.notifications || []).filter(function (n) { return n.id === id; })[0];
      if (!item) return { ok: false, error: 'Notification not found' };
      item.readBy = item.readBy || [];
      if (item.readBy.indexOf(key) === -1) item.readBy.push(key);
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true };
    },

    markAllNotificationsRead: function () {
      var sess = School.session();
      if (!sess) return { ok: false, error: 'Sign in required' };
      var db = read();
      var key = notificationKey(sess);
      (db.notifications || []).forEach(function (n) {
        n.readBy = n.readBy || [];
        if (n.readBy.indexOf(key) === -1) n.readBy.push(key);
      });
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true };
    },

    deleteNotification: function (id) {
      var sess = School.session();
      if (!sess) return { ok: false, error: 'Sign in required' };
      var db = read();
      var key = notificationKey(sess);
      var item = (db.notifications || []).filter(function (n) { return n.id === id; })[0];
      if (!item) return { ok: false, error: 'Notification not found' };
      item.deletedBy = item.deletedBy || [];
      if (item.deletedBy.indexOf(key) === -1) item.deletedBy.push(key);
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true };
    },

    listTaabuurNotes: function () {
      var sess = School.session();
      if (!sess) return [];
      var db = read();
      if (!Array.isArray(db.taabuurNotes)) db.taabuurNotes = [];
      return db.taabuurNotes.slice().sort(function (a, b) { return (a.createdAt < b.createdAt) ? 1 : ((a.createdAt > b.createdAt) ? -1 : 0); });
    },

    addTaabuurNote: function (message) {
      var sess = School.session();
      if (!sess) return { ok: false, error: 'Sign in required' };
      if (sess.role !== 'admin') return { ok: false, error: 'Only the administrator can write taabuur notes' };
      var db = read();
      if (!Array.isArray(db.taabuurNotes)) db.taabuurNotes = [];
      var id = nextFreeId(db.taabuurNotes.map(function (n) { return n.id; }), 'TNT', 4);
      var item = {
        id: id,
        message: String(message || '').trim(),
        createdAt: new Date().toISOString(),
        createdBy: sess.id || 'admin'
      };
      db.taabuurNotes.unshift(item);
      pushNotification(db, {
        type: 'note',
        title: 'New taabuur note',
        message: 'A new taabuur note was published by ' + (sess.id || 'admin') + ': ' + item.message,
        audience: 'teachers',
        route: 'taabuurNotes',
        createdBy: sess.id || 'admin'
      });
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true, note: item };
    },

    deleteTaabuurNote: function (id) {
      var sess = School.session();
      if (!sess) return { ok: false, error: 'Sign in required' };
      if (sess.role !== 'admin') return { ok: false, error: 'Only the administrator can delete taabuur notes' };
      var db = read();
      if (!Array.isArray(db.taabuurNotes)) return { ok: false, error: 'Note not found' };
      var before = db.taabuurNotes.length;
      db.taabuurNotes = db.taabuurNotes.filter(function (n) { return n.id !== id; });
      if (db.taabuurNotes.length === before) return { ok: false, error: 'Note not found' };
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true };
    },

    analyzeMarks: function (filters) {
      var sess = School.session();
      if (!sess || (sess.role !== 'admin' && sess.role !== 'teacher')) {
        return { ok: false, error: 'Sign in required' };
      }
      var db = read();
      filters = filters || {};
      var f = { excludeDraft: filters.status !== 'draft' };
      ['examId', 'subject', 'status', 'className'].forEach(function (key) {
        if (filters[key]) f[key] = filters[key];
      });
      var results = School.listResults(f);
      var scope = { role: sess.role, subjects: [], classes: [] };
      if (sess.role === 'teacher') {
        var teacher = db.teachers.filter(function (t) { return t.id === sess.id; })[0];
        if (!teacher) return { ok: false, error: 'Teacher not found' };
        scope.subjects = (teacher.subjects || []).slice();
        scope.classes = (teacher.classes || []).slice();
        results = results.filter(function (r) {
          var st = db.students.filter(function (s) { return s.id === r.studentId; })[0];
          return scope.subjects.indexOf(r.subject) !== -1 && scope.classes.indexOf(st && st.className) !== -1;
        });
      }
      var rows = markResults(db, results);
      var analysis = analyzeResultRows(rows);
      analysis.ok = true;
      analysis.scope = scope;
      return analysis;
    },

    classes: function () {
      return sortClasses(read().classes);
    },

    addClass: function (name) {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Only the administrator can manage classes' };
      name = String(name || '').trim();
      if (!name) return { ok: false, error: 'Class name is required' };
      var db = read();
      var dup = db.classes.some(function (c) { return String(c).toLowerCase() === name.toLowerCase(); });
      if (dup) return { ok: false, error: 'That class already exists' };
      db.classes.push(name);
      db.classes = sortClasses(db.classes);
      logActivity(db, 'settings', 'Class added: ' + name, 'admin');
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true, classes: db.classes.slice() };
    },

    removeClass: function (name) {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Only the administrator can manage classes' };
      name = String(name || '').trim();
      var db = read();
      if (db.classes.indexOf(name) === -1) return { ok: false, error: 'Class not found' };
      var students = db.students.filter(function (s) { return s.className === name; }).length;
      if (students > 0) return { ok: false, error: 'Cannot remove — ' + students + ' student(s) are still in this class' };
      var teachers = db.teachers.filter(function (t) { return t.classes.indexOf(name) !== -1; }).length;
      if (teachers > 0) return { ok: false, error: 'Cannot remove — ' + teachers + ' teacher(s) are assigned to this class' };
      db.classes = db.classes.filter(function (c) { return c !== name; });
      logActivity(db, 'settings', 'Class removed: ' + name, 'admin');
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true, classes: db.classes.slice() };
    },

    subjects: function (className) {
      var db = read();
      if (Array.isArray(db.subjects) && db.subjects.length) return db.subjects.slice();
      return subjectsFor(className);
    },

    allSubjects: function () {
      var db = read();
      if (Array.isArray(db.subjects) && db.subjects.length) return db.subjects.slice();
      return defaultSubjects();
    },

    listSubjects: function () {
      return School.allSubjects();
    },

    addSubject: function (name) {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Only the administrator can manage subjects' };
      name = String(name || '').trim();
      if (!name) return { ok: false, error: 'Subject name is required' };
      if (name.length > 60) return { ok: false, error: 'Subject name is too long' };
      var db = read();
      var list = Array.isArray(db.subjects) ? db.subjects : (db.subjects = defaultSubjects());
      var dup = list.some(function (s) { return String(s).toLowerCase() === name.toLowerCase(); });
      if (dup) return { ok: false, error: 'That subject already exists' };
      list.push(name);
      db.subjects = list;
      logActivity(db, 'settings', 'Subject added: ' + name, 'admin');
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true, subjects: db.subjects.slice() };
    },

    removeSubject: function (name) {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Only the administrator can manage subjects' };
      name = String(name || '').trim();
      var db = read();
      var before = (db.subjects || []).length;
      db.subjects = (db.subjects || []).filter(function (s) { return s !== name; });
      if (db.subjects.length === before) return { ok: false, error: 'Subject not found' };
      logActivity(db, 'settings', 'Subject removed: ' + name, 'admin');
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true, subjects: db.subjects.slice() };
    },

    /* ---------------- exams (admin-created, max points) ---------------- */
    listExams: function (filters) {
      var db = read();
      filters = filters || {};
      return db.exams.filter(function (e) {
        if (filters.status && e.status !== filters.status) return false;
        if (filters.id && e.id !== filters.id) return false;
        return true;
      });
    },

    getExam: function (id) {
      var db = read();
      return db.exams.filter(function (e) { return e.id === id; })[0] || null;
    },

    addExam: function (data) {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Only the administrator can create exams' };
      var name = String(data.name || '').trim();
      var maxScore = Math.round(Number(data.maxScore));
      if (!name) return { ok: false, error: 'Exam name is required' };
      if (isNaN(maxScore) || maxScore < 1 || maxScore > 1000) {
        return { ok: false, error: 'Max points must be between 1 and 1000' };
      }
      var db = read();
      var exam = {
        id: 'EXM' + pad(db.exams.length + 1, 3),
        name: name,
        maxScore: maxScore,
        status: 'draft',
        createdBy: 'admin',
        createdAt: today()
      };
      var n = 1;
      while (db.exams.some(function (e) { return e.id === exam.id; })) {
        n++;
        exam.id = 'EXM' + pad(n, 3);
      }
      db.exams.push(exam);
      logActivity(db, 'results', 'Exam created: ' + exam.name + ' (max ' + exam.maxScore + ')', 'admin');
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true, exam: exam };
    },

    updateExam: function (id, data) {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Only the administrator can edit exams' };
      var db = read();
      var exam = db.exams.filter(function (e) { return e.id === id; })[0];
      if (!exam) return { ok: false, error: 'Exam not found' };
      if (data.name != null) {
        var name = String(data.name).trim();
        if (!name) return { ok: false, error: 'Exam name is required' };
        exam.name = name;
      }
      if (data.maxScore != null) {
        var maxScore = Math.round(Number(data.maxScore));
        if (isNaN(maxScore) || maxScore < 1 || maxScore > 1000) {
          return { ok: false, error: 'Max points must be between 1 and 1000' };
        }
        exam.maxScore = maxScore;
      }
      logActivity(db, 'results', 'Exam updated: ' + exam.name, 'admin');
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true, exam: exam };
    },

    setExamStatus: function (id, status) {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Only the administrator can change exam status' };
      if (['draft', 'open', 'closed'].indexOf(status) === -1) return { ok: false, error: 'Invalid exam status' };
      var db = read();
      var exam = db.exams.filter(function (e) { return e.id === id; })[0];
      if (!exam) return { ok: false, error: 'Exam not found' };
      var previousStatus = exam.status;
      exam.status = status;
      logActivity(db, 'results', 'Exam "' + exam.name + '" ' + status, 'admin');
      if (status === 'open' && previousStatus !== 'open') {
        pushNotification(db, {
          type: 'exam',
          title: 'Exam published',
          message: exam.name + ' is now open. Max score: ' + exam.maxScore + '.',
          audience: 'teachers',
          route: 'results',
          createdBy: 'admin'
        });
      }
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true, exam: exam };
    },

    /* ---------------- inter-results roster (teacher) ---------------- */
    listInterScores: function (examId, className, subject) {
      var db = read();
      return db.results.filter(function (r) {
        return r.examId === examId && r.subject === subject &&
          (function () {
            var st = db.students.filter(function (s) { return s.id === r.studentId; })[0];
            return st && st.className === className;
          })();
      }).map(function (r) {
        return { studentId: r.studentId, score: r.score, status: r.status, resultId: r.id };
      });
    },

    saveInterRoster: function (opts) {
      opts = opts || {};
      var sess = School.session();
      if (!sess || (sess.role !== 'teacher' && sess.role !== 'admin')) {
        return { ok: false, error: 'Sign in required' };
      }
      var db = read();
      var exam = db.exams.filter(function (e) { return e.id === opts.examId; })[0];
      if (!exam) return { ok: false, error: 'Exam not found' };
      if (exam.status !== 'open') return { ok: false, error: 'This exam is not open for entry' };
      var className = String(opts.className || '');
      var subject = String(opts.subject || '').trim();
      if (!className || !subject) return { ok: false, error: 'Class and subject are required' };
      var byId = opts.byId || sess.id;
      if (sess.role === 'teacher') {
        var t = db.teachers.filter(function (x) { return x.id === sess.id; })[0];
        if (!t) return { ok: false, error: 'Teacher not found' };
        if (!t.permissions || !t.permissions.enterResults) {
          return { ok: false, error: 'You do not have permission to enter results' };
        }
        if ((t.subjects || []).indexOf(subject) === -1) {
          return { ok: false, error: 'Subject is not assigned to you' };
        }
        if (t.classes.indexOf(className) === -1) {
          return { ok: false, error: 'Class is not assigned to you' };
        }
      }
      var entries = Array.isArray(opts.entries) ? opts.entries : [];
      if (!entries.length) return { ok: false, error: 'No students to save' };
      var submit = Boolean(opts.submit);
      var saved = 0, skipped = 0;
      entries.forEach(function (e) {
        if (e == null || e.score === '' || e.score == null) { skipped++; return; }
        var n = Math.round(Number(e.score));
        if (isNaN(n)) { skipped++; return; }
        var student = db.students.filter(function (s) { return s.id === e.studentId && s.className === className; })[0];
        if (!student) { skipped++; return; }
        n = Math.max(0, Math.min(exam.maxScore, n));
        var pct = pctFor(n, exam.maxScore);
        var existing = db.results.filter(function (r) {
          return r.examId === exam.id && r.studentId === student.id && r.subject === subject;
        })[0];
        if (existing) {
          existing.score = n;
          existing.grade = gradeFor(pct);
          existing.remark = remarkFor(pct);
          existing.maxScore = exam.maxScore;
          if (submit && existing.status === 'draft') existing.status = 'pending';
          saved++;
        } else {
          db.counters.result = (db.counters.result || 0) + 1;
          db.results.push({
            id: 'RES' + pad(db.counters.result, 5),
            studentId: student.id,
            subject: subject,
            examId: exam.id,
            examName: exam.name,
            maxScore: exam.maxScore,
            term: exam.name,
            year: 2026,
            score: n,
            grade: gradeFor(pct),
            remark: remarkFor(pct),
            enteredBy: byId,
            status: submit ? 'pending' : 'draft',
            date: today()
          });
          saved++;
        }
      });
      if (!saved) return { ok: false, error: 'No valid scores to save' };
      if (submit) {
        logActivity(db, 'results', 'Inter results submitted: ' + className + ' · ' + subject +
          ' (' + exam.name + ', ' + saved + ' student(s))', byId);
      }
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true, saved: saved, skipped: skipped, submit: submit };
    },

    /* ---------------- profile ---------------- */
    updateAdminProfile: function (data) {
      var sess = School.session();
      if (!sess || sess.role !== 'admin') return { ok: false, error: 'Admin session required' };
      data = data || {};
      var db = read();
      if (data.username != null) {
        var u = String(data.username).trim();
        if (u.length < 3) return { ok: false, error: 'Username must be at least 3 characters' };
        db.admin.username = u;
      }
      if (data.name != null) db.admin.name = String(data.name).trim();
      if (data.email != null) db.admin.email = String(data.email).trim();
      if (data.phone != null) db.admin.phone = String(data.phone).trim();
      if (data.avatar != null) db.admin.avatar = cleanImage(data.avatar);
      logActivity(db, 'settings', 'Admin profile updated', 'admin');
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      School.setSession({ role: 'admin', id: 'admin', name: db.admin.name, at: Date.now() });
      return { ok: true, admin: { username: db.admin.username, name: db.admin.name, email: db.admin.email, phone: db.admin.phone, avatar: db.admin.avatar } };
    },

    updateTeacherProfile: function (id, data) {
      var sess = School.session();
      if (!sess || (sess.role !== 'admin' && !(sess.role === 'teacher' && sess.id === id))) {
        return { ok: false, error: 'Not allowed' };
      }
      data = data || {};
      var db = read();
      var t = db.teachers.filter(function (x) { return x.id === id; })[0];
      if (!t) return { ok: false, error: 'Teacher not found' };
      if (data.name != null) t.name = String(data.name).trim();
      if (data.email != null) t.email = String(data.email).trim();
      if (data.phone != null) t.phone = String(data.phone).trim();
      if (data.avatar != null) t.avatar = cleanImage(data.avatar);
      logActivity(db, 'teacher', 'Profile updated: ' + t.name, sess.role === 'admin' ? 'admin' : id);
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      if (sess.role === 'teacher') {
        School.setSession({ role: 'teacher', id: t.id, name: t.name, at: Date.now() });
      }
      return { ok: true, teacher: { id: t.id, name: t.name, email: t.email, phone: t.phone, avatar: t.avatar } };
    },

    changeTeacherPassword: function (id, oldPass, newPass) {
      var sess = School.session();
      if (!sess || sess.role !== 'teacher' || sess.id !== id) {
        return { ok: false, error: 'Not allowed' };
      }
      var db = read();
      var t = db.teachers.filter(function (x) { return x.id === id; })[0];
      if (!t) return { ok: false, error: 'Teacher not found' };
      if (String(oldPass) !== t.password) return { ok: false, error: 'Current password is incorrect' };
      if (String(newPass || '').length < 6) return { ok: false, error: 'New password must be at least 6 characters' };
      t.password = String(newPass);
      logActivity(db, 'teacher', 'Password changed: ' + t.name, id);
      if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
      return { ok: true };
    },

    /* ---------------- CSV exports (Excel-compatible, BOM) ---------------- */
    exportStudentsCSV: function () {
      var db = read();
      function cell(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
      var rows = [['No.', 'ID', 'Full Name', 'Class', 'Gender', 'Status', 'Parent', 'Parent Phone', 'Enrolled']];
      db.students.forEach(function (s, i) {
        rows.push([i + 1, s.id, s.name, s.className, s.gender || '', s.status,
          s.parent ? s.parent.name : '', s.parent ? s.parent.phone : '', s.enrolled || '']);
      });
      var csv = '\uFEFF' + rows.map(function (r) { return r.map(cell).join(','); }).join('\r\n');
      return { ok: true, csv: csv, filename: 'students-' + today() + '.csv' };
    },

    exportResultsCSV: function (filters) {
      var db = read();
      var f = { excludeDraft: true };
      if (filters) Object.keys(filters).forEach(function (k) { f[k] = filters[k]; });
      f.excludeDraft = true;
      var rows0 = School.listResults(f);
      function cell(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
      var rows = [['No.', 'Exam / Term', 'Class', 'Subject', 'Student ID', 'Full Name', 'Score', 'Max', 'Grade', 'Status', 'Entered By', 'Date']];
      rows0.forEach(function (r, i) {
        var st = db.students.filter(function (s) { return s.id === r.studentId; })[0];
        var t = db.teachers.filter(function (x) { return x.id === r.enteredBy; })[0];
        rows.push([i + 1, resultLabel(r), st ? st.className : '', r.subject, r.studentId,
          st ? st.name : r.studentId, r.score, r.maxScore || 100, r.grade, r.status,
          t ? t.name : (r.enteredBy === 'admin' ? 'Admin' : r.enteredBy), r.date]);
      });
      var csv = '\uFEFF' + rows.map(function (r) { return r.map(cell).join(','); }).join('\r\n');
      return { ok: true, csv: csv, filename: 'results-' + today() + '.csv', count: rows0.length };
    },

    terms: function () { return TERMS.slice(); },

    gradeFor: gradeFor,
    remarkFor: remarkFor,
    pctFor: pctFor,
    resultPct: resultPct,
    resultLabel: resultLabel,
    today: today,
    dateOffset: dateOffset,

    activityLabel: function (type) {
      var map = {
        auth: 'Sign in', results: 'Results', attendance: 'Attendance',
        student: 'Students', teacher: 'Teachers', permission: 'Permissions',
        settings: 'Settings', theme: 'Appearance'
      };
      return map[type] || type;
    }
  };

  if (typeof document !== 'undefined') School.applyTheme();

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('storage', function (e) {
      if (!e || e.key !== DB_KEY || !e.newValue) return;
      try {
        var next = JSON.parse(e.newValue);
        if (!next || !next.theme) return;
        if (document.querySelector('[data-view="theme"].is-active')) return;
        if (window.SupabaseSync && window.SupabaseSync.adoptSchool) window.SupabaseSync.adoptSchool(next);
        School.applyTheme(next.theme);
      } catch (err) { /* ignore malformed storage events */ }
    });
  }

  window.School = School;
})();
