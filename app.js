(function () {
  'use strict';

  var smallScreen = window.matchMedia('(max-width: 767px)');

  /* ---------------- language menu ---------------- */
  document.querySelectorAll('[data-language]').forEach(function (wrapper) {
    var button = wrapper.querySelector('.lang-button');
    var menu = wrapper.querySelector('.lang-menu');
    if (!button || !menu) return;

    function close() {
      menu.hidden = true;
      button.setAttribute('aria-expanded', 'false');
    }

    button.addEventListener('click', function (event) {
      event.stopPropagation();
      if (smallScreen.matches) return;
      var opening = menu.hidden;
      menu.hidden = !opening;
      button.setAttribute('aria-expanded', String(opening));
    });

    wrapper.querySelectorAll('.lang-option').forEach(function (option) {
      option.addEventListener('click', function () {
        var label = option.childNodes[0].textContent.trim();
        var labelEl = wrapper.querySelector('.lang-label');
        if (labelEl) labelEl.textContent = label;
        wrapper.querySelectorAll('.lang-option').forEach(function (item) {
          item.setAttribute('aria-checked', String(item === option));
          var tick = item.querySelector('span');
          if (tick) tick.textContent = item === option ? '✓' : '';
        });
        close();
      });
    });

    document.addEventListener('click', function (event) {
      if (!wrapper.contains(event.target)) close();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') close();
    });
  });

  /* ---------------- show password ---------------- */
  document.querySelectorAll('.show-password').forEach(function (button) {
    button.addEventListener('click', function () {
      var input = button.parentElement.querySelector('input');
      if (!input) return;
      var showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      button.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    });
  });

  /* ---------------- toast ---------------- */
  var toast = document.querySelector('.toast');
  var toastTimer;
  function showToast(message, isError) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.toggle('is-error', Boolean(isError));
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
      toast.classList.remove('is-error');
    }, 3200);
  }

  /* ---------------- shared UI helpers ---------------- */
  var UI = {
    toast: showToast,

    esc: function (value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    formatDate: function (iso) {
      if (!iso) return '—';
      var d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
      if (isNaN(d)) return iso;
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    },

    formatDateTime: function (iso) {
      if (!iso) return '—';
      var d = new Date(iso);
      if (isNaN(d)) return iso;
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) + ', ' +
        d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    },

    timeAgo: function (iso) {
      var d = new Date(iso);
      if (isNaN(d)) return iso;
      var diff = Math.max(0, Date.now() - d.getTime());
      var mins = Math.floor(diff / 60000);
      if (mins < 1) return 'just now';
      if (mins < 60) return mins + ' min ago';
      var hours = Math.floor(mins / 60);
      if (hours < 24) return hours + ' h ago';
      var days = Math.floor(hours / 24);
      if (days === 1) return 'yesterday';
      if (days < 7) return days + ' days ago';
      return UI.formatDate(iso);
    },

    statusBadge: function (status) {
      var map = {
        approved: ['badge-green', 'Approved'],
        pending: ['badge-amber', 'Pending'],
        rejected: ['badge-red', 'Rejected'],
        present: ['badge-green', 'Present'],
        absent: ['badge-red', 'Absent'],
        late: ['badge-amber', 'Late'],
        sick: ['badge-violet', 'Sick'],
        active: ['badge-green', 'Active'],
        inactive: ['badge-gray', 'Inactive'],
        draft: ['badge-gray', 'Draft']
      };
      var pair = map[status] || ['badge-gray', status];
      return '<span class="badge ' + pair[0] + '">' + UI.esc(pair[1]) + '</span>';
    },

    gradeChip: function (grade) {
      var level = String(grade || '').charAt(0);
      var cls = ['A', 'B', 'C', 'D', 'F'].indexOf(level) !== -1 ? level : 'C';
      return '<span class="grade-chip grade-' + cls + '">' + UI.esc(grade) + '</span>';
    },

    initials: function (name) {
      var parts = String(name || '?').trim().split(/\s+/);
      return ((parts[0] || '').charAt(0) + (parts[1] || '').charAt(0)).toUpperCase() || '?';
    },

    personIcon: function () {
      return '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="currentColor" aria-hidden="true" focusable="false">' +
        '<circle cx="12" cy="7.6" r="3.8"/>' +
        '<path d="M4.5 20.5c0-3.7 3.4-6.2 7.5-6.2s7.5 2.5 7.5 6.2v.5h-15z"/>' +
        '</svg>';
    },

    paintAvatar: function (el, src) {
      if (!el) return;
      if (src) {
        el.style.backgroundImage = 'url("' + src + '")';
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
        el.textContent = '';
      } else {
        el.style.backgroundImage = '';
        el.innerHTML = UI.personIcon();
      }
    },

    openImageCrop: function (dataUrl, onDone) {
      var VP = 240;
      var img = new Image();
      img.onload = function () {
        var natW = img.naturalWidth, natH = img.naturalHeight;
        if (!natW || !natH) { UI.toast('Could not read that image.', true); return; }
        var z0 = VP / Math.min(natW, natH);
        var z = z0, x = 0, y = 0;

        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
          '<div class="modal" style="max-width:340px">' +
          '<div class="modal-head"><h4>Crop photo</h4></div>' +
          '<div class="modal-body">' +
          '<div id="cropVp" style="position:relative;width:' + VP + 'px;height:' + VP + 'px;max-width:100%;margin:0 auto;overflow:hidden;border-radius:12px;background:#111;touch-action:none;cursor:grab"></div>' +
          '<label style="display:block;margin-top:12px;font-size:12.5px;color:var(--muted)">Zoom' +
          '<input type="range" id="cropZoom" min="100" max="400" value="100" style="width:100%"></label>' +
          '<p class="form-hint" style="margin-top:6px">Drag the image to position it inside the square.</p>' +
          '</div>' +
          '<div class="modal-foot">' +
          '<button class="btn" type="button" id="cropCancel">Cancel</button>' +
          '<button class="btn btn-primary" type="button" id="cropUse">Use photo</button>' +
          '</div></div>';
        document.body.appendChild(overlay);

        var vp = overlay.querySelector('#cropVp');
        img.draggable = false;
        img.style.position = 'absolute';
        img.style.maxWidth = 'none';
        img.style.userSelect = 'none';
        img.style.pointerEvents = 'none';
        vp.appendChild(img);

        var slider = overlay.querySelector('#cropZoom');

        function apply() {
          var w = natW * z, h = natH * z;
          x = Math.min(0, Math.max(VP - w, x));
          y = Math.min(0, Math.max(VP - h, y));
          img.style.width = Math.round(w) + 'px';
          img.style.height = Math.round(h) + 'px';
          img.style.left = Math.round(x) + 'px';
          img.style.top = Math.round(y) + 'px';
        }
        x = (VP - natW * z) / 2;
        y = (VP - natH * z) / 2;
        apply();

        slider.addEventListener('input', function () {
          var oldZ = z;
          z = z0 * (Number(slider.value) / 100);
          var cx = (VP / 2 - x) / oldZ;
          var cy = (VP / 2 - y) / oldZ;
          x = VP / 2 - cx * z;
          y = VP / 2 - cy * z;
          apply();
        });

        var dragging = false, px = 0, py = 0;
        vp.addEventListener('pointerdown', function (e) {
          dragging = true; px = e.clientX; py = e.clientY;
          try { vp.setPointerCapture(e.pointerId); } catch (err) { /* capture optional */ }
          vp.style.cursor = 'grabbing';
        });
        vp.addEventListener('pointermove', function (e) {
          if (!dragging) return;
          x += e.clientX - px; y += e.clientY - py;
          px = e.clientX; py = e.clientY;
          apply();
        });
        function endDrag() { dragging = false; vp.style.cursor = 'grab'; }
        vp.addEventListener('pointerup', endDrag);
        vp.addEventListener('pointercancel', endDrag);

        function close() { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }
        overlay.querySelector('#cropCancel').addEventListener('click', close);
        overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
        overlay.querySelector('#cropUse').addEventListener('click', function () {
          var sx = -x / z, sy = -y / z, sw = VP / z, sh = VP / z;
          var canvas = document.createElement('canvas');
          canvas.width = 128;
          canvas.height = 128;
          var ctx = canvas.getContext('2d');
          try {
            ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 128, 128);
            var out = canvas.toDataURL('image/jpeg', 0.8);
            close();
            onDone(out);
          } catch (err) {
            UI.toast('Could not process that image.', true);
          }
        });
      };
      img.onerror = function () { UI.toast('Could not read that image.', true); };
      img.src = dataUrl;
    },

    redirect: function (path) {
      var target = path;
      if (target.charAt(0) === '/') {
        target = (window.SITE_BASE || '/') + target.replace(/^\/+/, '');
        if (!/\.[a-z0-9]+$/i.test(target) && target.slice(-1) !== '/') target += '/';
      }
      window.location.href = target;
    },

    requireRole: function (role, loginPath) {
      var session = window.School ? School.session() : null;
      if (!session || session.role !== role) {
        UI.redirect(loginPath);
        return null;
      }
      return session;
    },

    marksHTML: function (analysis, opts) {
      opts = opts || {};
      if (!analysis || !analysis.ok) {
        return '<div class="empty-state"><strong>No marks data available.</strong><span>Select filters to view marks analysis.</span></div>';
      }
      var totals = analysis.totals || {};
      var title = opts.title ? '<div class="panel-head"><div><h2>' + UI.esc(opts.title) + '</h2>' + (opts.scopeNote ? '<p class="hint">' + UI.esc(opts.scopeNote) + '</p>' : '') + '</div></div>' : (opts.scopeNote ? '<div class="panel-head"><div><p class="hint">' + UI.esc(opts.scopeNote) + '</p></div></div>' : '');
      var stats = '<div class="stat-grid">' +
        '<div class="stat-card"><div class="stat-icon"></div><div class="stat-body"><div class="stat-value">' + UI.esc(totals.students == null ? '—' : totals.students) + '</div><div class="stat-label">Students</div></div></div>' +
        '<div class="stat-card"><div class="stat-icon"></div><div class="stat-body"><div class="stat-value">' + UI.esc(totals.exams == null ? '—' : totals.exams) + '</div><div class="stat-label">Exams</div></div></div>' +
        '<div class="stat-card"><div class="stat-icon"></div><div class="stat-body"><div class="stat-value">' + UI.esc(totals.results == null ? '—' : totals.results) + '</div><div class="stat-label">Results</div></div></div>' +
        '<div class="stat-card"><div class="stat-icon"></div><div class="stat-body"><div class="stat-value">' + UI.esc(totals.avgPct == null ? '—' : totals.avgPct + '%') + '</div><div class="stat-label">Average %</div></div></div>' +
        '<div class="stat-card"><div class="stat-icon"></div><div class="stat-body"><div class="stat-value">' + UI.esc(totals.failedCount == null ? '—' : totals.failedCount) + '</div><div class="stat-label">Failed</div></div></div>' +
        '</div>';

      function renderMarkRows(rows, cols) {
        if (!rows || !rows.length) return '<div class="empty-state"><strong>No records.</strong></div>';
        return '<div class="table-wrap"><table class="data"><thead><tr>' + cols.map(function (c) { return '<th' + (c.num ? ' class="num"' : '') + '>' + UI.esc(c.label) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          rows.map(function (row) {
            return '<tr>' + cols.map(function (c) {
              var val = c.render ? c.render(row) : row[c.key];
              if (!c.render && (val == null || val === '')) val = '—';
              return '<td' + (c.num ? ' class="num"' : '') + '>' + (c.render ? val : UI.esc(val)) + '</td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table></div>';
      }

      var resultCols = [
        { label: 'Student', render: function (r) { return UI.esc(r.studentName || '—'); } },
        { label: 'Class', render: function (r) { return UI.esc(r.className || '—'); } },
        { label: 'Exam', render: function (r) { return UI.esc(r.examName || '—'); } },
        { label: 'Subject', render: function (r) { return UI.esc(r.subject || '—'); } },
        { label: 'Score', num: true, render: function (r) { return UI.esc((r.score == null ? '—' : r.score) + '/' + (r.maxScore == null ? '—' : r.maxScore)); } },
        { label: 'Grade', render: function (r) { return r.grade ? UI.gradeChip(r.grade) : '—'; } },
        { label: 'Status', render: function (r) { return r.status ? UI.statusBadge(r.status) : '—'; } },
        { label: 'Date', render: function (r) { return UI.esc(r.date || '—'); } }
      ];

      var subjectCols = [
        { label: 'Subject', render: function (r) { return UI.esc(r.subject || '—'); } },
        { label: 'Results', num: true, render: function (r) { return UI.esc(r.count == null ? '—' : r.count); } },
        { label: 'Avg %', num: true, render: function (r) { return UI.esc(r.avgPct == null ? '—' : r.avgPct + '%'); } },
        { label: 'Failed', num: true, render: function (r) { return UI.esc(r.failedCount == null ? '—' : r.failedCount); } }
      ];

      var examCols = [
        { label: 'Exam', render: function (r) { return UI.esc(r.examName || '—'); } },
        { label: 'Results', num: true, render: function (r) { return UI.esc(r.count == null ? '—' : r.count); } },
        { label: 'Avg %', num: true, render: function (r) { return UI.esc(r.avgPct == null ? '—' : r.avgPct + '%'); } },
        { label: 'Failed', num: true, render: function (r) { return UI.esc(r.failedCount == null ? '—' : r.failedCount); } }
      ];

      var studentCols = [
        { label: 'Student', render: function (r) { return UI.esc(r.studentName || '—'); } },
        { label: 'Class', render: function (r) { return UI.esc(r.className || '—'); } },
        { label: 'Exams', num: true, render: function (r) { return UI.esc(r.examCount == null ? '—' : r.examCount); } },
        { label: 'Results', num: true, render: function (r) { return UI.esc(r.resultCount == null ? '—' : r.resultCount); } },
        { label: 'Avg %', num: true, render: function (r) { return UI.esc(r.avgPct == null ? '—' : r.avgPct + '%'); } },
        { label: 'Failed', num: true, render: function (r) { return UI.esc(r.failedCount == null ? '—' : r.failedCount); } }
      ];

      function panel(heading, body) {
        return '<div class="panel"><div class="panel-head"><div><h2>' + UI.esc(heading) + '</h2></div></div><div class="panel-body">' + body + '</div></div>';
      }

      return '<div class="panel">' + title + '<div class="panel-body">' +
        stats +
        '<div class="grid-2" style="margin-top:16px">' +
          panel('Highest marks', renderMarkRows(analysis.highest, resultCols)) +
          panel('Lowest marks', renderMarkRows(analysis.lowest, resultCols)) +
        '</div>' +
        '<div style="margin-top:16px">' + panel('Failed', renderMarkRows(analysis.failed, resultCols)) + '</div>' +
        '<div class="grid-2" style="margin-top:16px">' +
          panel('Subject performance', renderMarkRows(analysis.subjects, subjectCols)) +
          panel('Exam totals', renderMarkRows(analysis.exams, examCols)) +
        '</div>' +
        '<div style="margin-top:16px">' + panel('Per-student totals', renderMarkRows(analysis.students, studentCols)) + '</div>' +
        '<div style="margin-top:16px">' + panel('All results', renderMarkRows(analysis.results, resultCols)) + '</div>' +
        '</div></div>';
    },

    mountNotifications: function () {
      var topbar = document.querySelector('.topbar-right');
      if (!topbar || topbar.querySelector('.notif-wrap')) return;
      var session = window.School && School.session ? School.session() : null;
      if (!session) return;

      var wrap = document.createElement('div');
      wrap.className = 'notif-wrap';
      wrap.innerHTML =
        '<button type="button" class="notif-bell" aria-label="Notifications" aria-expanded="false">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2a2 2 0 0 1-.6 1.4L4 17h5"/><path d="M9 17a3 3 0 0 0 6 0"/></svg>' +
          '<span class="notif-badge" hidden></span>' +
          '<span class="notif-dot" hidden></span>' +
        '</button>' +
        '<div class="notif-panel" hidden>' +
          '<div class="notif-head"><strong>Notifications</strong></div>' +
          '<div class="notif-list"></div>' +
          '<div class="notif-empty" hidden>No notifications yet.</div>' +
          '<div class="notif-actions">' +
            '<button type="button" class="btn btn-sm" data-notif-all data-notif-mark-all>Mark all read</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-notif-close>Close</button>' +
          '</div>' +
        '</div>';
      topbar.insertBefore(wrap, topbar.firstChild);

      var bell = wrap.querySelector('.notif-bell');
      var badge = wrap.querySelector('.notif-badge');
      var dot = wrap.querySelector('.notif-dot');
      var panel = wrap.querySelector('.notif-panel');
      var list = wrap.querySelector('.notif-list');
      var empty = wrap.querySelector('.notif-empty');

      function closePanel() {
        panel.hidden = true;
        panel.classList.remove('is-open');
        bell.setAttribute('aria-expanded', 'false');
      }

      function renderNotifications() {
        var items = School.listNotifications ? School.listNotifications() : [];
        var unread = School.unreadNotificationCount ? School.unreadNotificationCount() : 0;
        if (unread > 0) {
          badge.hidden = false;
          badge.textContent = String(unread);
          dot.hidden = false;
        } else {
          badge.hidden = true;
          badge.textContent = '';
          dot.hidden = true;
        }
        if (!items.length) {
          list.innerHTML = '';
          empty.hidden = false;
          return;
        }
        empty.hidden = true;
        list.innerHTML = items.map(function (n) {
          var nav = n.route ? ' data-notif-goto="' + UI.esc(n.route) + '"' : '';
          return '<div class="notif-item' + (n.read ? '' : ' unread') + '" data-notif-id="' + UI.esc(n.id) + '"' + nav + '>' +
            '<div class="notif-title">' + UI.esc(n.title || 'Notification') + '</div>' +
            '<div class="notif-body">' + UI.esc(n.message || n.body || '') + '</div>' +
            '<div class="notif-time">' + UI.esc(UI.timeAgo(n.createdAt || n.time || n.date)) + '</div>' +
            (!n.read ? '<button type="button" class="btn btn-sm btn-ghost" data-notif-read="' + UI.esc(n.id) + '">Mark read</button>' : '') +
            '<button type="button" class="btn btn-sm btn-ghost" data-notif-delete="' + UI.esc(n.id) + '">Delete</button>' +
            '</div>';
        }).join('');
      }

      bell.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = panel.hidden;
        if (open) {
          renderNotifications();
          panel.hidden = false;
          panel.classList.add('is-open');
          bell.setAttribute('aria-expanded', 'true');
        } else {
          closePanel();
        }
      });

      list.addEventListener('click', function (e) {
        var readBtn = e.target.closest('[data-notif-read]');
        var delBtn = e.target.closest('[data-notif-delete]');
        var item = e.target.closest('[data-notif-id]');
        var id = readBtn ? readBtn.getAttribute('data-notif-read') : (delBtn ? delBtn.getAttribute('data-notif-delete') : (item ? item.getAttribute('data-notif-id') : null));
        if (delBtn && id) {
          e.stopPropagation();
          if (School.deleteNotification) School.deleteNotification(id);
          renderNotifications();
          return;
        }
        if (!id || !School.markNotificationRead) return;
        School.markNotificationRead(id);
        renderNotifications();
        if (item && item.getAttribute('data-notif-goto')) {
          var target = '#' + item.getAttribute('data-notif-goto');
          if (window.location.hash === target) {
            /* same-hash tap: hashchange will not fire — re-dispatch it */
            window.dispatchEvent(new Event('hashchange'));
          } else {
            window.location.hash = target;
          }
        }
      });

      wrap.querySelector('[data-notif-mark-all]').addEventListener('click', function (e) {
        e.stopPropagation();
        if (School.markAllNotificationsRead) School.markAllNotificationsRead();
        renderNotifications();
      });

      wrap.querySelector('[data-notif-close]').addEventListener('click', function (e) {
        e.stopPropagation();
        closePanel();
      });

      document.addEventListener('click', function (e) {
        if (!wrap.contains(e.target)) closePanel();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closePanel();
      });

      renderNotifications();
    }
  };
  window.UI = UI;
  UI.mountNotifications();

  /* ---------------- stay signed in until logout ---------------- */
  (function autoResumeSession() {
    var session = window.School && School.session ? School.session() : null;
    if (!session || !session.role) return;
    /* One-time upgrade migration: old local sessions have no cloud token.
       Ask to sign in again so a server-verified cloud session is created;
       local data stays untouched and offline login still works. */
    if (window.SupabaseSync && SupabaseSync.hasSession && SupabaseSync.hasPendingLogin &&
        !SupabaseSync.hasSession() && !SupabaseSync.hasPendingLogin()) {
      try { School.clearSession(); } catch (e) { /* ignore */ }
      return;
    }
    var dashboards = {
      admin: '/admin/dashboard/',
      teacher: '/teacher/dashboard/',
      parent: '/parent/dashboard/'
    };
    var dest = dashboards[session.role];
    if (!dest) return;
    // Any login/landing page: if already signed in, go straight to the dashboard.
    if (document.querySelector('[data-login-form]')) {
      UI.redirect(dest);
    }
  })();

  /* ---------------- login forms ---------------- */
  function finishLogin(kind, result, idVal, passVal) {
    var dest = kind === 'admin' ? '/admin/dashboard/' :
      kind === 'teacher' ? '/teacher/dashboard/' : '/parent/dashboard/';
    /* Register a cloud session (or keep it pending while offline) so edits
       sync automatically when Internet is available. */
    if (window.SupabaseSync && SupabaseSync.login) {
      try { SupabaseSync.login(kind, idVal, passVal); } catch (e) { /* local login works offline */ }
    }
    if (kind === 'admin') showToast('Welcome back, admin.');
    else if (kind === 'teacher') showToast('Welcome, ' + result.teacher.name + '.');
    else showToast('Welcome to the Parent Portal.');
    window.setTimeout(function () { UI.redirect(dest); }, 350);
  }

  document.querySelectorAll('[data-login-form]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var kind = form.getAttribute('data-login-form');
      var idInput = form.querySelector('[name="identifier"]');
      var passInput = form.querySelector('[name="password"]');
      var idVal = idInput ? idInput.value : '';
      var passVal = passInput ? passInput.value : '';

      var result;
      if (kind === 'admin') result = School.loginAdmin(idVal, passVal);
      else if (kind === 'teacher') result = School.loginTeacher(idVal, passVal);
      else if (kind === 'parent') result = School.loginParent(idVal, passVal);
      else result = { ok: false, error: 'Invalid credentials' };

      if (result && result.ok) {
        finishLogin(kind, result, idVal, passVal);
        return;
      }

      /* No trusted local copy (fresh browser): verify with the server, pull
         the real cloud data, then sign in locally. */
      if (window.SupabaseSync && SupabaseSync.cloudLoginAndPull) {
        SupabaseSync.cloudLoginAndPull(kind, idVal, passVal).then(function (ok) {
          if (!ok) {
            showToast((result && result.error) || 'Invalid credentials', true);
            return;
          }
          var again = kind === 'admin' ? School.loginAdmin(idVal, passVal) :
            kind === 'teacher' ? School.loginTeacher(idVal, passVal) : School.loginParent(idVal, passVal);
          if (again && again.ok) finishLogin(kind, again, idVal, passVal);
          else showToast((again && again.error) || 'Invalid credentials', true);
        });
        return;
      }

      showToast((result && result.error) || 'Invalid credentials', true);
    });
  });

  /* ---------------- public taabuur results ---------------- */
  var taabuurHost = document.querySelector('[data-taabuur-host]');
  if (taabuurHost && window.Taabuur) {
    try {
      var publishedRounds = Taabuur.listPublishedRounds();
      if (!publishedRounds.length) {
        taabuurHost.innerHTML =
          '<div class="empty-state"><strong>No published competition results yet.</strong>' +
          '<span>Results appear here after a Taabuur round is published.</span></div>';
      } else {
        taabuurHost.innerHTML = publishedRounds.map(function (r, idx) {
          var res = Taabuur.publicRoundResult(r.id);
          if (!res) return '';
          return '<details class="taab-public-round"' + (idx === 0 ? ' open' : '') + '>' +
            '<summary><span>Round ' + UI.esc(res.roundNumber) + ' · ' + UI.esc(res.date || '') + '</span>' +
            '<span class="muted">' + UI.esc(res.seasonName) + '</span></summary>' +
            '<div class="taab-round-body">' + Taabuur.publishedResultHTML(res) + '</div>' +
            '</details>';
        }).join('');
        Taabuur.animatePublishedResult(taabuurHost);
      }
    } catch (err) {
      taabuurHost.innerHTML =
        '<div class="empty-state"><strong>Competition results unavailable.</strong>' +
        '<span>Please try again later.</span></div>';
    }
  }

  /* ---------------- public results lookup ---------------- */
  var resultsForm = document.querySelector('[data-results-form]');
  if (resultsForm) {
    var resultsHost = document.querySelector('[data-results-host]');

    function renderResults(studentId) {
      if (!resultsHost) return;
      var student = School.getStudent(studentId);
      if (!student) {
        resultsHost.innerHTML =
          '<div class="results-card"><div class="empty-state">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
          '<strong>No results found for that Student ID.</strong>' +
          '<span>Check the ID and try again, e.g. STD0109</span>' +
          '</div></div>';
        return;
      }

      var approved = School.approvedResultsFor(student.id);
      var summary = School.attendanceSummary({ studentId: student.id });
      var total = 0;
      approved.forEach(function (r) { total += School.resultPct(r); });
      var average = approved.length ? Math.round(total / approved.length) : 0;

      var rows = approved.map(function (r) {
        return '<tr>' +
          '<td>' + UI.esc(r.subject) + '</td>' +
          '<td>' + UI.esc(School.resultLabel(r)) + ' ' + UI.esc(r.year) + '</td>' +
          '<td class="num">' + r.score + '/' + (r.maxScore || 100) + '</td>' +
          '<td>' + UI.gradeChip(r.grade) + '</td>' +
          '<td class="muted">' + UI.esc(r.remark) + '</td>' +
          '</tr>';
      }).join('');

      resultsHost.innerHTML =
        '<div class="results-card">' +
          '<div class="view-head" style="margin-bottom:14px">' +
            '<div>' +
              '<h3 style="font-size:17px;margin:0">' + UI.esc(student.name) + '</h3>' +
              '<p style="margin:3px 0 0;font-size:13px;color:var(--muted)">' + UI.esc(student.id) + ' · ' + UI.esc(student.className) + ' · ' + UI.esc(student.gender) + '</p>' +
            '</div>' +
            '<div style="text-align:right">' +
              '<div style="font-size:26px;font-weight:700;color:var(--primary);line-height:1.1">' + average + '%</div>' +
              '<div style="font-size:11.5px;color:var(--muted)">Average</div>' +
            '</div>' +
          '</div>' +
          (approved.length
            ? '<div class="table-wrap"><table class="data"><thead><tr>' +
                '<th>Subject</th><th>Exam</th><th class="num">Score</th><th>Grade</th><th>Remark</th>' +
              '</tr></thead><tbody>' + rows + '</tbody></table></div>'
            : '<div class="empty-state"><strong>No approved results yet.</strong><span>Results appear here once the school approves them.</span></div>') +
          '<div class="info-grid" style="margin-top:18px">' +
            '<div class="panel" style="margin:0"><div class="panel-body">' +
              '<strong style="font-size:13px">Attendance record</strong>' +
              '<div class="kv"><dt>Present</dt><dd>' + summary.present + '</dd></div>' +
              '<div class="kv"><dt>Absent</dt><dd>' + summary.absent + '</dd></div>' +
              '<div class="kv"><dt>Late</dt><dd>' + summary.late + '</dd></div>' +
              '<div class="kv"><dt>Sick</dt><dd>' + summary.sick + '</dd></div>' +
            '</div></div>' +
            '<div class="panel" style="margin:0"><div class="panel-body">' +
              '<strong style="font-size:13px">Student details</strong>' +
              '<div class="kv"><dt>Student ID</dt><dd>' + UI.esc(student.id) + '</dd></div>' +
              '<div class="kv"><dt>Class</dt><dd>' + UI.esc(student.className) + '</dd></div>' +
              '<div class="kv"><dt>Enrolled</dt><dd>' + UI.formatDate(student.enrolled) + '</dd></div>' +
              '<div class="kv"><dt>Status</dt><dd>' + UI.statusBadge(student.status) + '</dd></div>' +
            '</div></div>' +
          '</div>' +
        '</div>';

      resultsHost.hidden = false;
    }

    resultsForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var input = resultsForm.querySelector('[name="studentId"]');
      var value = String(input ? input.value : '').trim().toUpperCase();
      if (!value) {
        showToast('Enter a Student ID to view results.', true);
        return;
      }
      renderResults(value);
      if (resultsHost) resultsHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
})();
