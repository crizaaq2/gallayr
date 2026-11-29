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
          return '<div class="notif-item' + (n.read ? '' : ' unread') + '" data-notif-id="' + UI.esc(n.id) + '">' +
            '<div class="notif-title">' + UI.esc(n.title || 'Notification') + '</div>' +
            '<div class="notif-body">' + UI.esc(n.message || n.body || '') + '</div>' +
            '<div class="notif-time">' + UI.esc(UI.timeAgo(n.createdAt || n.time || n.date)) + '</div>' +
            (!n.read ? '<button type="button" class="btn btn-sm btn-ghost" data-notif-read="' + UI.esc(n.id) + '">Mark read</button>' : '') +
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
        var item = e.target.closest('[data-notif-id]');
        var id = readBtn ? readBtn.getAttribute('data-notif-read') : (item ? item.getAttribute('data-notif-id') : null);
        if (!id || !School.markNotificationRead) return;
        School.markNotificationRead(id);
        renderNotifications();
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

  /* ---------------- login forms ---------------- */
  document.querySelectorAll('[data-login-form]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var kind = form.getAttribute('data-login-form');
      var idInput = form.querySelector('[name="identifier"]');
      var passInput = form.querySelector('[name="password"]');
      var idVal = idInput ? idInput.value : '';
      var passVal = passInput ? passInput.value : '';

      if (kind === 'admin') {
        var admin = School.loginAdmin(idVal, passVal);
        if (admin.ok) {
          showToast('Welcome back, admin.');
          window.setTimeout(function () { UI.redirect('/admin/dashboard/'); }, 350);
        } else {
          showToast(admin.error || 'Invalid credentials', true);
        }
        return;
      }

      if (kind === 'teacher') {
        var teacher = School.loginTeacher(idVal, passVal);
        if (teacher.ok) {
          showToast('Welcome, ' + teacher.teacher.name + '.');
          window.setTimeout(function () { UI.redirect('/teacher/dashboard/'); }, 350);
        } else {
          showToast(teacher.error || 'Invalid credentials', true);
        }
        return;
      }

      if (kind === 'parent') {
        var parent = School.loginParent(idVal, passVal);
        if (parent.ok) {
          showToast('Welcome to the Parent Portal.');
          window.setTimeout(function () { UI.redirect('/parent/dashboard/'); }, 350);
        } else {
          showToast(parent.error || 'Invalid credentials', true);
        }
        return;
      }

      showToast('Invalid credentials', true);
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
