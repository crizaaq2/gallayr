(function () {
  'use strict';

  var session = UI.requireRole('admin', '/login');
  if (!session) return;

  var state = {
    view: 'overview',
    studentSearch: '',
    studentClass: '',
    studentGender: '',
    teacherSearch: '',
    resultSearch: '',
    resultClass: '',
    resultStatus: '',
    resultExam: '',
    attDate: School.today(),
    attClass: '',
    attStatus: '',
    attApproval: '',
    vmClass: '',
    vmExam: '',
    vmSubject: '',
    vmStatus: '',
    taabTab: 'overview',
    roundId: null,
    roundTab: 'setup',
    seasonSummaryId: null,
    xSearch: {},
    modalSubmit: null,
    appUsersLoaded: false
  };

  /* ================= shell ================= */
  var titles = {
    overview: 'Overview',
    students: 'Students',
    teachers: 'Teachers',
    subjects: 'Subjects',
    results: 'Results',
    viewMarks: 'View Marks',
    attendance: 'Attendance',
    taabuur: 'Taabuur',
    taabuurRound: 'Round',
    theme: 'Appearance',
    settings: 'Settings',
    profile: 'Profile'
  };

  var sidebar = document.getElementById('sidebar');
  var scrim = document.getElementById('sidebarScrim');

  function closeSidebar() {
    if (sidebar) sidebar.classList.remove('is-open');
    if (scrim) scrim.hidden = true;
  }

  var menuToggle = document.getElementById('menuToggle');
  if (menuToggle) {
    menuToggle.addEventListener('click', function () {
      sidebar.classList.add('is-open');
      scrim.hidden = false;
    });
  }
  if (scrim) scrim.addEventListener('click', closeSidebar);

  function setView(name) {
    if (!titles[name]) name = 'overview';
    state.view = name;
    document.querySelectorAll('.view').forEach(function (panel) {
      panel.classList.toggle('is-active', panel.getAttribute('data-view') === name);
    });
    document.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-nav') === name);
    });
    var title = document.getElementById('viewTitle');
    if (title) title.textContent = titles[name];
    closeSidebar();
    if (window.history && history.replaceState) history.replaceState(null, '', '#' + name);
    render();
    window.scrollTo({ top: 0 });
  }

  document.querySelectorAll('[data-nav]').forEach(function (btn) {
    btn.addEventListener('click', function () { setView(btn.getAttribute('data-nav')); });
  });
  document.querySelectorAll('[data-goto]').forEach(function (btn) {
    btn.addEventListener('click', function () { setView(btn.getAttribute('data-goto')); });
  });

  document.getElementById('logoutBtn').addEventListener('click', function () {
    School.clearSession();
    UI.redirect('/login');
  });

  var topDate = document.getElementById('topDate');
  if (topDate) {
    topDate.textContent = new Date().toLocaleDateString('en-GB', {
      weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
    });
  }

  var userName = document.getElementById('userName');
  if (userName) userName.textContent = session.name || 'Admin';
  UI.paintAvatar(document.getElementById('userAvatar'), readAdminAccount().avatar);

  /* ================= modal ================= */
  var overlay = document.getElementById('modalOverlay');
  var modalForm = document.getElementById('modalForm');
  var modalTitle = document.getElementById('modalTitle');
  var modalBody = document.getElementById('modalBody');
  var modalSubmit = document.getElementById('modalSubmit');
  var modalFoot = document.getElementById('modalFoot');

  function openModal(title, bodyHTML, onSubmit, submitLabel) {
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHTML;
    modalSubmit.textContent = submitLabel || 'Save';
    modalSubmit.onclick = null;
    modalSubmit.classList.remove('btn-danger');
    modalSubmit.classList.add('btn-primary');
    modalFoot.hidden = false;
    state.modalSubmit = onSubmit;
    overlay.hidden = false;
    var first = modalBody.querySelector('input, select, textarea');
    if (first) window.setTimeout(function () { first.focus(); }, 60);
  }

  function openInfoModal(title, bodyHTML) {
    openModal(title, bodyHTML, null, 'Close');
    modalSubmit.onclick = function (event) {
      event.preventDefault();
      closeModal();
    };
  }

  function closeModal() {
    overlay.hidden = true;
    modalBody.innerHTML = '';
    state.modalSubmit = null;
    modalSubmit.onclick = null;
  }

  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalCancel').addEventListener('click', closeModal);
  overlay.addEventListener('click', function (event) {
    if (event.target === overlay) closeModal();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !overlay.hidden) closeModal();
  });

  modalForm.addEventListener('submit', function (event) {
    event.preventDefault();
    if (typeof state.modalSubmit === 'function') state.modalSubmit(new FormData(modalForm), modalForm);
  });

  /* ================= helpers ================= */
  function $(id) { return document.getElementById(id); }

  function classOptions(selected) {
    return School.classes().map(function (c) {
      return '<option value="' + UI.esc(c) + '"' + (c === selected ? ' selected' : '') + '>' + UI.esc(c) + '</option>';
    }).join('');
  }

  function fillClassSelect(select, includeAll) {
    if (!select) return;
    var current = select.value;
    select.innerHTML = (includeAll ? '<option value="">All classes</option>' : '') + classOptions(null);
    if (current) select.value = current;
  }

  function permissionPills(teacher) {
    var labels = {
      enterResults: 'Inter results',
      markPresent: 'Present',
      markLate: 'Late',
      markAbsent: 'Absent',
      markSick: 'Sick'
    };
    var granted = Object.keys(labels).filter(function (k) { return teacher.permissions && teacher.permissions[k]; });
    if (!granted.length) return '<span class="badge badge-gray">No permissions</span>';
    return '<div class="perm-list">' + granted.map(function (k) {
      return '<span class="badge badge-blue badge-plain">' + labels[k] + '</span>';
    }).join('') + '</div>';
  }

  function gradeClass(score) {
    var g = School.gradeFor(score);
    return g.charAt(0);
  }

  function downloadCSV(csv, filename) {
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /* ================= overview ================= */
  function renderOverview() {
    var stats = School.stats();
    $('wStudents').textContent = stats.students;
    $('wTeachers').textContent = stats.teachers;
    $('wPending').textContent = stats.pending;
    $('welcomeName').textContent = 'Assalamu alaikum, ' + (session.name || 'Admin');

    $('statPresent').textContent = stats.present;
    $('statAbsent').textContent = stats.absent;
    $('statLate').textContent = stats.late;
    $('statSick').textContent = stats.sick;
    $('statPresentSub').textContent = stats.markedToday + ' marked today';
    $('statStudents').textContent = stats.students;
    $('statStudentsSub').textContent = stats.male + ' male · ' + stats.female + ' female';
    $('statTeachers').textContent = stats.teachers;
    $('statPendingSub').textContent = stats.pending + ' pending approvals';

    $('pendResults').textContent = stats.pendingResults;
    $('pendAttendance').textContent = stats.pendingAttendance;
    $('approvedResults').textContent = stats.approvedResults;
    $('markedToday').textContent = stats.markedToday;

    // donut
    var total = stats.present + stats.absent + stats.late + stats.sick;
    $('donutTotal').textContent = total;
    $('donutHint').textContent = total ? total + ' submissions today' : 'No submissions today';
    var colors = { present: '#10b981', absent: '#ef4444', late: '#f59e0b', sick: '#8b5cf6' };
    var parts = [];
    var cursor = 0;
    var legend = '';
    ['present', 'absent', 'late', 'sick'].forEach(function (key) {
      var val = stats[key] || 0;
      var pct = total ? (val / total) * 100 : 0;
      if (total && val > 0) {
        parts.push(colors[key] + ' ' + cursor + '% ' + (cursor + pct) + '%');
        cursor += pct;
      }
      legend += '<div class="legend-item">' +
        '<span class="legend-dot" style="background:' + colors[key] + '"></span>' +
        '<span class="lg-name">' + key.charAt(0).toUpperCase() + key.slice(1) + '</span>' +
        '<span class="lg-val">' + val + '</span>' +
        '<span class="lg-pct">' + (total ? Math.round(pct) : 0) + '%</span>' +
        '</div>';
    });
    $('attendanceDonut').style.background = parts.length
      ? 'conic-gradient(' + parts.join(', ') + ')'
      : 'conic-gradient(#e2e8f0 0 100%)';
    $('attendanceLegend').innerHTML = legend;

    // bars
    var max = Math.max.apply(null, stats.last7.map(function (d) { return d.count; }).concat([1]));
    $('activityBars').innerHTML = stats.last7.map(function (d) {
      var h = Math.round((d.count / max) * 100);
      var day = new Date(d.date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short' });
      return '<div class="bar-col">' +
        '<span class="bar-value">' + d.count + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="height:' + h + '%"></div></div>' +
        '<span class="bar-label">' + day + '</span>' +
        '</div>';
    }).join('');

    // feed
    var feed = School.listActivity(8);
    var iconByType = {
      attendance: '<path d="M20 6 9 17l-5-5"/>',
      results: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>',
      permission: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
      student: '<path d="M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="3.5"/>',
      teacher: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
      auth: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
      settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'
    };
    var toneByType = { attendance: 'green', results: 'blue', permission: 'violet', student: '', teacher: 'amber', auth: '', settings: 'amber' };
    $('activityFeed').innerHTML = feed.length ? feed.map(function (item) {
      return '<div class="feed-item">' +
        '<div class="feed-dot ' + (toneByType[item.type] || '') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (iconByType[item.type] || iconByType.settings) + '</svg></div>' +
        '<div class="feed-text"><p>' + UI.esc(item.message) + '</p><span>' + UI.esc(School.activityLabel(item.type)) + ' · ' + UI.timeAgo(item.at) + ' · ' + UI.esc(item.by) + '</span></div>' +
        '</div>';
    }).join('') : '<div class="empty-state"><strong>No activity yet</strong><span>Submissions will appear here.</span></div>';
  }

  $('approveAllOverview').addEventListener('click', function () {
    var stats = School.stats();
    if (!stats.pending) { UI.toast('Nothing pending approval.'); return; }
    School.bulkResultStatus(pendingResultIds(), 'approved');
    School.bulkAttendanceStatus(pendingAttendanceIds(), 'approved');
    UI.toast('All pending items approved.');
    render();
  });

  function pendingResultIds() {
    return School.listResults({ status: 'pending' }).map(function (r) { return r.id; });
  }
  function pendingAttendanceIds() {
    return School.listAttendance({ approval: 'pending' }).map(function (a) { return a.id; });
  }

  /* ================= students ================= */
  function renderStudents() {
    fillClassSelect($('studentClassFilter'), true);
    if (state.studentClass) $('studentClassFilter').value = state.studentClass;

    var rows = School.listStudents({
      q: state.studentSearch,
      className: state.studentClass,
      gender: state.studentGender
    });

    $('studentCountLine').textContent = rows.length + ' of ' + School.listStudents().length + ' students shown.';
    $('studentsEmpty').hidden = rows.length > 0;

    $('studentsBody').innerHTML = rows.map(function (s, i) {
      return '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td><div class="cell-main">' + UI.esc(s.name) + '</div><div class="cell-sub">' + UI.esc(s.parent ? s.parent.name : '') + '</div></td>' +
        '<td class="muted">' + UI.esc(s.id) + '</td>' +
        '<td>' + UI.esc(s.className) + '</td>' +
        '<td>' + UI.esc(s.gender) + '</td>' +
        '<td><div>' + UI.esc(s.parent ? s.parent.phone : '—') + '</div><div class="cell-sub">' + UI.esc(s.parent ? s.parent.id : '') + '</div></td>' +
        '<td>' + UI.statusBadge(s.status) + '</td>' +
        '<td><div class="row-actions">' +
          '<button class="btn btn-sm" type="button" data-student-view="' + s.id + '">View</button>' +
          '<button class="btn btn-sm" type="button" data-student-edit="' + s.id + '">Edit</button>' +
          '<button class="btn btn-sm btn-danger" type="button" data-student-del="' + s.id + '">Delete</button>' +
        '</div></td>' +
        '</tr>';
    }).join('');
  }

  function studentFormHTML(s) {
    s = s || {};
    var parent = s.parent || {};
    return '<div class="form-grid">' +
      '<div class="form-field full"><label>Full name <span class="req">*</span></label><input class="input" name="name" value="' + UI.esc(s.name || '') + '" required></div>' +
      '<div class="form-field"><label>Class</label><select class="select" name="className">' + classOptions(s.className) + '</select></div>' +
      '<div class="form-field"><label>Gender</label><select class="select" name="gender">' +
        '<option value="Male"' + (s.gender === 'Male' ? ' selected' : '') + '>Male</option>' +
        '<option value="Female"' + (s.gender === 'Female' ? ' selected' : '') + '>Female</option>' +
      '</select></div>' +
      '<div class="form-field full"><label>Parent / guardian name</label><input class="input" name="parentName" value="' + UI.esc(parent.name || '') + '"></div>' +
      '<div class="form-field"><label>Parent phone</label><input class="input" name="parentPhone" value="' + UI.esc(parent.phone || '') + '" placeholder="+25261…"></div>' +
      '<div class="form-field"><label>Parent portal password</label><input class="input" name="parentPassword" value="' + UI.esc(parent.password || 'parent123') + '"><div class="form-hint">Parent ID is generated automatically.</div></div>' +
      '</div>';
  }

  function bindStudentActions() {
    document.querySelectorAll('[data-student-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var s = School.getStudent(btn.getAttribute('data-student-edit'));
        if (!s) return;
        openModal('Edit student — ' + s.id, studentFormHTML(s), function (fd) {
          var res = School.updateStudent(s.id, {
            name: fd.get('name'),
            className: fd.get('className'), gender: fd.get('gender'),
            parentName: fd.get('parentName'), parentPhone: fd.get('parentPhone'),
            parentPassword: fd.get('parentPassword')
          });
          if (!res.ok) { UI.toast(res.error, true); return; }
          closeModal();
          UI.toast('Student updated.');
          render();
        }, 'Save changes');
      });
    });

    document.querySelectorAll('[data-student-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-student-del');
        var s = School.getStudent(id);
        if (!s) return;
        openModal('Delete student?',
          '<p style="margin:0;font-size:13.5px;line-height:20px">This permanently removes <strong>' + UI.esc(s.name) + '</strong> (' + UI.esc(id) + ') together with their results and attendance records.</p>',
          function () {
            School.deleteStudent(id);
            closeModal();
            UI.toast('Student deleted.');
            render();
          }, 'Delete');
        modalSubmit.classList.add('btn-danger');
        modalSubmit.classList.remove('btn-primary');
      });
    });

    document.querySelectorAll('[data-student-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var s = School.getStudent(btn.getAttribute('data-student-view'));
        if (!s) return;
        var results = School.approvedResultsFor(s.id);
        var summary = School.attendanceSummary({ studentId: s.id });
        var total = 0;
        results.forEach(function (r) { total += r.score; });
        var avg = results.length ? Math.round(total / results.length) : 0;

        var resultRows = results.map(function (r, i) {
          return '<tr><td>' + (i + 1) + '</td><td>' + UI.esc(r.subject) + '</td><td>' + UI.esc(School.resultLabel(r)) + '</td><td class="num">' + r.score + '/' + (r.maxScore || 100) + '</td><td>' + UI.gradeChip(r.grade) + '</td></tr>';
        }).join('');

        openInfoModal(s.name,
          '<dl style="margin:0 0 14px">' +
            '<div class="kv"><dt>Student ID</dt><dd>' + UI.esc(s.id) + '</dd></div>' +
            '<div class="kv"><dt>Class</dt><dd>' + UI.esc(s.className) + '</dd></div>' +
            '<div class="kv"><dt>Gender</dt><dd>' + UI.esc(s.gender) + '</dd></div>' +
            '<div class="kv"><dt>Parent</dt><dd>' + UI.esc(s.parent ? s.parent.name : '—') + '</dd></div>' +
            '<div class="kv"><dt>Parent ID</dt><dd>' + UI.esc(s.parent ? s.parent.id : '—') + '</dd></div>' +
            '<div class="kv"><dt>Phone</dt><dd>' + UI.esc(s.parent ? s.parent.phone : '—') + '</dd></div>' +
            '<div class="kv"><dt>Average</dt><dd>' + avg + '%</dd></div>' +
            '<div class="kv"><dt>Attendance</dt><dd>' + summary.present + 'P · ' + summary.absent + 'A · ' + summary.late + 'L · ' + summary.sick + 'S</dd></div>' +
          '</dl>' +
          '<strong style="font-size:13px">Approved results</strong>' +
          (results.length
            ? '<div class="table-wrap" style="margin-top:8px"><table class="data"><thead><tr><th style="width:44px">#</th><th>Subject</th><th>Exam</th><th class="num">Score</th><th>Grade</th></tr></thead><tbody>' + resultRows + '</tbody></table></div>'
            : '<p style="font-size:13px;color:var(--muted);margin:8px 0 0">No approved results yet.</p>'));
      });
    });
  }

  $('addStudentBtn').addEventListener('click', function () {
    openModal('Add student', studentFormHTML(null), function (fd) {
      var res = School.addStudent({
        name: fd.get('name'),
        className: fd.get('className'), gender: fd.get('gender'),
        parentName: fd.get('parentName'), parentPhone: fd.get('parentPhone'),
        parentPassword: fd.get('parentPassword')
      });
      if (!res.ok) { UI.toast(res.error, true); return; }
      closeModal();
      UI.toast('Student added: ' + res.student.id);
      render();
    }, 'Add student');
  });

  $('studentSearch').addEventListener('input', function (e) {
    state.studentSearch = e.target.value;
    renderStudents();
    bindStudentActions();
  });
  $('studentClassFilter').addEventListener('change', function (e) {
    state.studentClass = e.target.value;
    renderStudents();
    bindStudentActions();
  });
  $('studentGenderFilter').addEventListener('change', function (e) {
    state.studentGender = e.target.value;
    renderStudents();
    bindStudentActions();
  });

  /* ================= teachers ================= */
  function renderTeachers() {
    var rows = School.listTeachers({ q: state.teacherSearch });
    $('teachersEmpty').hidden = rows.length > 0;

    $('teachersBody').innerHTML = rows.map(function (t, i) {
      return '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td><div class="cell-main">' + UI.esc(t.name) + '</div><div class="cell-sub">' + UI.esc(t.email || t.phone || '') + '</div></td>' +
        '<td class="muted">' + UI.esc(t.id) + '</td>' +
        '<td>' + UI.esc(t.subject) + '</td>' +
        '<td>' + (t.classes.length ? UI.esc(t.classes.join(', ')) : '<span class="muted">—</span>') + '</td>' +
        '<td>' + permissionPills(t) + '</td>' +
        '<td><div class="row-actions">' +
          '<button class="btn btn-sm btn-primary" type="button" data-teacher-perm="' + t.id + '">Permissions</button>' +
          '<button class="btn btn-sm" type="button" data-teacher-edit="' + t.id + '">Edit</button>' +
          '<button class="btn btn-sm" type="button" data-teacher-reset="' + t.id + '">Reset key</button>' +
          '<button class="btn btn-sm btn-danger" type="button" data-teacher-del="' + t.id + '">Delete</button>' +
        '</div></td>' +
        '</tr>';
    }).join('');
  }

  var PERM_DEFS = [
    { key: 'enterResults', label: 'Inter results', hint: 'Enter exam scores for your classes' },
    { key: 'markPresent', label: 'Mark present', hint: 'Confirm student attendance' },
    { key: 'markLate', label: 'Mark late', hint: 'Record late arrivals' },
    { key: 'markAbsent', label: 'Mark absent', hint: 'Record absences' },
    { key: 'markSick', label: 'Mark sick', hint: 'Record sick leave' }
  ];

  function permissionsHTML(t) {
    return '<p style="margin:0 0 14px;font-size:13px;color:var(--muted)">Choose what <strong>' + UI.esc(t.name) + '</strong> (' + UI.esc(t.id) + ') can submit. Teachers send data for your approval.</p>' +
      '<div class="check-grid">' + PERM_DEFS.map(function (p) {
        var on = Boolean(t.permissions && t.permissions[p.key]);
        return '<label class="check-item' + (on ? ' is-on' : '') + '">' +
          '<input type="checkbox" name="' + p.key + '"' + (on ? ' checked' : '') + '>' +
          '<span class="ci-text"><strong>' + p.label + '</strong><span>' + p.hint + '</span></span>' +
          '</label>';
      }).join('') + '</div>';
  }

  function teacherFormHTML(t) {
    t = t || {};
    var allClasses = School.classes();
    var chosen = t.classes || [];
    var allSubjects = School.allSubjects();
    var chosenSubjects = t.subjects && t.subjects.length ? t.subjects : (t.subject ? [t.subject] : []);
    return '<div class="form-grid">' +
      '<div class="form-field full"><label>Full name <span class="req">*</span></label><input class="input" name="name" value="' + UI.esc(t.name || '') + '" required></div>' +
      '<div class="form-field full"><label>Subjects</label><div class="check-grid">' +
        allSubjects.map(function (sub) {
          var on = chosenSubjects.indexOf(sub) !== -1;
          return '<label class="check-item' + (on ? ' is-on' : '') + '">' +
            '<input type="checkbox" name="subjects" value="' + UI.esc(sub) + '"' + (on ? ' checked' : '') + '>' +
            '<span class="ci-text"><strong>' + UI.esc(sub) + '</strong></span></label>';
        }).join('') +
      '</div><div class="form-hint">Tick every subject this teacher handles. The first one becomes their main subject.</div></div>' +
      '<div class="form-field"><label>Phone</label><input class="input" name="phone" value="' + UI.esc(t.phone || '') + '" placeholder="+25261…"></div>' +
      '<div class="form-field full"><label>Email</label><input class="input" type="email" name="email" value="' + UI.esc(t.email || '') + '"></div>' +
      '<div class="form-field full"><label>Classes</label><div class="check-grid">' +
        allClasses.map(function (c) {
          return '<label class="check-item' + (chosen.indexOf(c) !== -1 ? ' is-on' : '') + '">' +
            '<input type="checkbox" name="classes" value="' + UI.esc(c) + '"' + (chosen.indexOf(c) !== -1 ? ' checked' : '') + '>' +
            '<span class="ci-text"><strong>' + UI.esc(c) + '</strong></span></label>';
        }).join('') +
      '</div></div>' +
      (t.id
        ? '<div class="form-field full"><label>New password (optional)</label><input class="input" name="password" type="text" placeholder="Leave blank to keep current"><div class="form-hint">Current: ' + UI.esc(t.password) + '</div></div>'
        : '<div class="form-field full"><label>Password</label><input class="input" name="password" type="text" value="teacher123"><div class="form-hint">Share this with the teacher. They can sign in at Teacher Portal.</div></div>') +
      '</div>';
  }

  function collectClasses(fd) {
    return fd.getAll('classes');
  }

  function collectSubjects(fd) {
    return fd.getAll('subjects');
  }

  function bindCheckToggles() {
    modalBody.querySelectorAll('.check-item input').forEach(function (input) {
      input.addEventListener('change', function () {
        input.closest('.check-item').classList.toggle('is-on', input.checked);
      });
    });
  }

  $('addTeacherBtn').addEventListener('click', function () {
    openModal('Add teacher', teacherFormHTML(null), function (fd) {
      var payload = {
        name: fd.get('name'), phone: fd.get('phone'),
        email: fd.get('email'), password: fd.get('password'), classes: collectClasses(fd)
      };
      var subs = collectSubjects(fd);
      if (subs.length) payload.subjects = subs;
      var res = School.addTeacher(payload);
      if (!res.ok) { UI.toast(res.error, true); return; }
      closeModal();
      UI.toast('Teacher created: ' + res.teacher.id + ' / ' + res.teacher.password);
      render();
    }, 'Create teacher');
    bindCheckToggles();
  });

  function bindTeacherActions() {
    document.querySelectorAll('[data-teacher-perm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = School.getTeacher(btn.getAttribute('data-teacher-perm'));
        if (!t) return;
        openModal('Permissions — ' + t.name, permissionsHTML(t), function (fd) {
          var perms = {};
          PERM_DEFS.forEach(function (p) { perms[p.key] = fd.get(p.key) === 'on'; });
          School.setPermissions(t.id, perms);
          closeModal();
          UI.toast('Permissions updated for ' + t.name + '.');
          render();
        }, 'Save permissions');
        bindCheckToggles();
      });
    });

    document.querySelectorAll('[data-teacher-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = School.getTeacher(btn.getAttribute('data-teacher-edit'));
        if (!t) return;
        openModal('Edit teacher — ' + t.id, teacherFormHTML(t), function (fd) {
          var payload = {
            name: fd.get('name'), phone: fd.get('phone'),
            email: fd.get('email'), classes: collectClasses(fd), password: fd.get('password')
          };
          var subs = collectSubjects(fd);
          if (subs.length) payload.subjects = subs;
          var res = School.updateTeacher(t.id, payload);
          if (!res.ok) { UI.toast(res.error, true); return; }
          closeModal();
          UI.toast('Teacher updated.');
          render();
        }, 'Save changes');
        bindCheckToggles();
      });
    });

    document.querySelectorAll('[data-teacher-reset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = School.getTeacher(btn.getAttribute('data-teacher-reset'));
        if (!t) return;
        openModal('Reset password — ' + t.name,
          '<div class="form-field"><label>New password</label><input class="input" name="password" value="teacher123" required><div class="form-hint">Teacher signs in with ID <strong>' + UI.esc(t.id) + '</strong> and this password.</div></div>',
          function (fd) {
            School.resetTeacherPassword(t.id, fd.get('password'));
            closeModal();
            UI.toast('Password reset for ' + t.name + '.');
          }, 'Reset password');
      });
    });

    document.querySelectorAll('[data-teacher-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-teacher-del');
        var t = School.getTeacher(id);
        if (!t) return;
        openModal('Delete teacher?',
          '<p style="margin:0;font-size:13.5px;line-height:20px">Remove <strong>' + UI.esc(t.name) + '</strong> (' + UI.esc(id) + ')? Existing submissions stay in the system.</p>',
          function () {
            School.deleteTeacher(id);
            closeModal();
            UI.toast('Teacher deleted.');
            render();
          }, 'Delete');
        modalSubmit.classList.add('btn-danger');
        modalSubmit.classList.remove('btn-primary');
      });
    });
  }

  $('teacherSearch').addEventListener('input', function (e) {
    state.teacherSearch = e.target.value;
    renderTeachers();
    bindTeacherActions();
  });

  /* ================= exams ================= */
  function examStatusBadge(status) {
    if (status === 'open') return '<span class="badge badge-green">Open</span>';
    if (status === 'closed') return '<span class="badge badge-gray">Closed</span>';
    return '<span class="badge badge-gray">Draft</span>';
  }

  function fillExamFilter() {
    var select = $('resultExamFilter');
    if (!select) return;
    select.innerHTML = '<option value="">All exams</option>' + School.listExams().map(function (ex) {
      return '<option value="' + ex.id + '">' + UI.esc(ex.name) + '</option>';
    }).join('');
    if (state.resultExam) {
      select.value = state.resultExam;
      if (!select.value) state.resultExam = '';
    }
  }

  function renderExams() {
    var box = $('examsBody');
    if (!box) return;
    var exams = School.listExams();
    if ($('examsEmpty')) $('examsEmpty').hidden = exams.length > 0;
    box.innerHTML = exams.map(function (ex, i) {
      return '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td><div class="cell-main">' + UI.esc(ex.name) + '</div><div class="cell-sub">' + UI.esc(ex.id) + ' · ' + UI.esc(ex.createdAt) + '</div></td>' +
        '<td class="num">' + ex.maxScore + '</td>' +
        '<td>' + examStatusBadge(ex.status) + '</td>' +
        '<td><div class="row-actions">' +
          (ex.status === 'draft' ? '<button class="btn btn-sm btn-success" type="button" data-exam-open="' + ex.id + '">Open</button>' : '') +
          (ex.status === 'open' ? '<button class="btn btn-sm" type="button" data-exam-close="' + ex.id + '">Close</button>' : '') +
          (ex.status === 'closed' ? '<button class="btn btn-sm btn-success" type="button" data-exam-open="' + ex.id + '">Reopen</button>' : '') +
          '<button class="btn btn-sm" type="button" data-exam-edit="' + ex.id + '">Edit</button>' +
        '</div></td>' +
        '</tr>';
    }).join('');
  }

  function refreshExams() {
    renderExams();
    bindExamActions();
    fillExamFilter();
  }

  function bindExamActions() {
    document.querySelectorAll('[data-exam-open]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var res = School.setExamStatus(btn.getAttribute('data-exam-open'), 'open');
        if (!res.ok) { UI.toast(res.error, true); return; }
        UI.toast('Exam opened for score entry.');
        refreshExams();
      });
    });
    document.querySelectorAll('[data-exam-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var res = School.setExamStatus(btn.getAttribute('data-exam-close'), 'closed');
        if (!res.ok) { UI.toast(res.error, true); return; }
        UI.toast('Exam closed.');
        refreshExams();
      });
    });
    document.querySelectorAll('[data-exam-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var exam = School.getExam(btn.getAttribute('data-exam-edit'));
        if (!exam) return;
        openModal('Edit exam',
          '<div class="form-grid">' +
          '<div class="form-field full"><label>Exam name <span class="req">*</span></label><input class="input" name="name" value="' + UI.esc(exam.name) + '" required></div>' +
          '<div class="form-field"><label>Max points <span class="req">*</span></label><input class="input" type="number" name="maxScore" min="1" max="1000" value="' + exam.maxScore + '" required></div>' +
          '</div>',
          function (fd) {
            var res = School.updateExam(exam.id, { name: fd.get('name'), maxScore: fd.get('maxScore') });
            if (!res.ok) { UI.toast(res.error, true); return; }
            closeModal();
            UI.toast('Exam updated.');
            refreshExams();
          }, 'Save changes');
      });
    });
  }

  var examCreateForm = $('examCreateForm');
  if (examCreateForm) {
    examCreateForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var res = School.addExam({ name: $('examName').value, maxScore: $('examMax').value });
      if (!res.ok) { UI.toast(res.error, true); return; }
      $('examName').value = '';
      UI.toast('Exam created');
      refreshExams();
    });
  }

  /* ================= results ================= */
  function renderResults() {
    fillClassSelect($('resultClassFilter'), true);
    if (state.resultClass) $('resultClassFilter').value = state.resultClass;
    fillExamFilter();

    var all = School.listResults({ excludeDraft: true });
    var rows = School.listResults({
      q: state.resultSearch,
      className: state.resultClass,
      status: state.resultStatus,
      examId: state.resultExam,
      excludeDraft: true
    });

    $('resPending').textContent = all.filter(function (r) { return r.status === 'pending'; }).length;
    $('resApproved').textContent = all.filter(function (r) { return r.status === 'approved'; }).length;
    $('resRejected').textContent = all.filter(function (r) { return r.status === 'rejected'; }).length;
    $('resTotal').textContent = all.length;
    $('resultsEmpty').hidden = rows.length > 0;

    $('resultsBody').innerHTML = rows.map(function (r, i) {
      var s = School.getStudent(r.studentId);
      var t = School.getTeacher(r.enteredBy);
      var canAct = r.status === 'pending';
      return '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td><div class="cell-main">' + UI.esc(s ? s.name : r.studentId) + '</div><div class="cell-sub">' + UI.esc(r.studentId) + (s ? ' · ' + UI.esc(s.className) : '') + '</div></td>' +
        '<td>' + UI.esc(r.subject) + '</td>' +
        '<td class="muted">' + UI.esc(School.resultLabel(r)) + ' ' + UI.esc(r.year) + '</td>' +
        '<td class="num"><strong>' + r.score + '/' + (r.maxScore || 100) + '</strong></td>' +
        '<td>' + UI.gradeChip(r.grade) + '</td>' +
        '<td class="muted">' + UI.esc(t ? t.name : r.enteredBy) + '</td>' +
        '<td>' + UI.statusBadge(r.status) + '</td>' +
        '<td><div class="row-actions">' +
          (canAct
            ? '<button class="btn btn-sm btn-success" type="button" data-res-ok="' + r.id + '">Approve</button>' +
              '<button class="btn btn-sm btn-danger" type="button" data-res-no="' + r.id + '">Reject</button>'
            : '') +
          '<button class="btn btn-sm btn-danger" type="button" data-res-del="' + r.id + '">Delete</button>' +
        '</div></td>' +
        '</tr>';
    }).join('');
  }

  function bindResultActions() {
    document.querySelectorAll('[data-res-ok]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        School.setResultStatus(btn.getAttribute('data-res-ok'), 'approved');
        UI.toast('Result approved.');
        render();
      });
    });
    document.querySelectorAll('[data-res-no]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        School.setResultStatus(btn.getAttribute('data-res-no'), 'rejected');
        UI.toast('Result rejected.');
        render();
      });
    });
    document.querySelectorAll('[data-res-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-res-del');
        openModal('Delete result?', '<p style="margin:0;font-size:13.5px">Record <strong>' + UI.esc(id) + '</strong> will be removed permanently.</p>', function () {
          School.deleteResult(id);
          closeModal();
          UI.toast('Result deleted.');
          render();
        }, 'Delete');
        modalSubmit.classList.add('btn-danger');
        modalSubmit.classList.remove('btn-primary');
      });
    });
  }

  function examModalOptions() {
    return School.listExams().map(function (ex) {
      return '<option value="' + ex.id + '">' + UI.esc(ex.name + ' (max ' + ex.maxScore + ')') + '</option>';
    }).join('');
  }

  function resultFormHTML() {
    var exams = School.listExams();
    return '<div class="form-grid">' +
      '<div class="form-field"><label>Class <span class="req">*</span></label><select class="select" name="className" id="resFormClass">' + classOptions(null) + '</select></div>' +
      '<div class="form-field"><label>Student <span class="req">*</span></label><select class="select" name="studentId" id="resFormStudent"></select></div>' +
      '<div class="form-field"><label>Subject <span class="req">*</span></label><select class="select" name="subject" id="resFormSubject"></select></div>' +
      '<div class="form-field"><label>Exam <span class="req">*</span></label><select class="select" name="examId" id="resFormExam">' +
        (exams.length ? '<option value="">— Select exam —</option>' + examModalOptions() : '<option value="">Create an exam first</option>') +
      '</select></div>' +
      '<div class="form-field"><label>Score <span class="req">*</span></label><input class="input" type="number" name="score" id="resFormScore" min="0" max="100" value="75" required></div>' +
      '<div class="form-field"><label>Year</label><input class="input" type="number" name="year" value="2026"></div>' +
      '</div>' +
      (exams.length ? '' : '<p class="form-hint">Create an exam first — the Exams card above holds exam names and max points.</p>') +
      '<p class="form-hint">Admin-entered results are saved as <strong>approved</strong> immediately.</p>';
  }

  function wireResultForm() {
    var classSel = $('resFormClass');
    var studentSel = $('resFormStudent');
    var subjectSel = $('resFormSubject');
    var examSel = $('resFormExam');
    var scoreInput = $('resFormScore');
    if (!classSel || !studentSel || !subjectSel) return;

    function fillStudents() {
      var list = School.listStudents({ className: classSel.value });
      studentSel.innerHTML = list.length
        ? list.map(function (s) { return '<option value="' + s.id + '">' + UI.esc(s.name + ' — ' + s.id) + '</option>'; }).join('')
        : '<option value="">No students in this class</option>';
    }
    function fillSubjects() {
      subjectSel.innerHTML = School.subjects(classSel.value).map(function (s) { return '<option>' + UI.esc(s) + '</option>'; }).join('');
    }
    function syncExamMax() {
      if (!examSel || !scoreInput) return;
      var exam = examSel.value ? School.getExam(examSel.value) : null;
      var max = exam ? exam.maxScore : 100;
      scoreInput.max = max;
      scoreInput.placeholder = '0–' + max;
      if (Number(scoreInput.value) > max) scoreInput.value = max;
    }
    classSel.addEventListener('change', function () { fillStudents(); fillSubjects(); });
    if (examSel) examSel.addEventListener('change', syncExamMax);
    fillStudents();
    fillSubjects();
    syncExamMax();
  }

  $('addResultBtn').addEventListener('click', function () {
    openModal('Add result', resultFormHTML(), function (fd) {
      if (!fd.get('examId')) { UI.toast('Select an exam first — create one in the Exams card.', true); return; }
      var res = School.addResult({
        studentId: fd.get('studentId'),
        subject: fd.get('subject'),
        examId: fd.get('examId'),
        year: fd.get('year'),
        score: fd.get('score')
      }, 'admin', 'admin');
      if (!res.ok) { UI.toast(res.error, true); return; }
      closeModal();
      UI.toast('Result saved and approved.');
      render();
    }, 'Save result');
    wireResultForm();
  });

  $('approveAllResults').addEventListener('click', function () {
    var ids = pendingResultIds();
    if (!ids.length) { UI.toast('No pending results.'); return; }
    School.bulkResultStatus(ids, 'approved');
    UI.toast(ids.length + ' results approved.');
    render();
  });

  $('resultSearch').addEventListener('input', function (e) { state.resultSearch = e.target.value; renderResults(); bindResultActions(); });
  $('resultClassFilter').addEventListener('change', function (e) { state.resultClass = e.target.value; renderResults(); bindResultActions(); });
  $('resultStatusFilter').addEventListener('change', function (e) { state.resultStatus = e.target.value; renderResults(); bindResultActions(); });
  $('resultExamFilter').addEventListener('change', function (e) { state.resultExam = e.target.value; renderResults(); bindResultActions(); });

  /* ================= attendance ================= */
  function renderAttendance() {
    fillClassSelect($('attClassFilter'), true);
    if (state.attClass) $('attClassFilter').value = state.attClass;
    if (state.attDate) $('attDateFilter').value = state.attDate;

    var filters = {
      date: state.attDate || '',
      className: state.attClass,
      status: state.attStatus,
      approval: state.attApproval
    };
    var rows = School.listAttendance(filters);
    var summary = School.attendanceSummary({ date: state.attDate || undefined });

    $('attPresent').textContent = summary.present;
    $('attAbsent').textContent = summary.absent;
    $('attLate').textContent = summary.late;
    $('attSick').textContent = summary.sick;
    $('attPending').textContent = rows.filter(function (a) { return a.approval === 'pending'; }).length;

    $('attendanceEmpty').hidden = rows.length > 0;

    $('attendanceBody').innerHTML = rows.map(function (a, i) {
      var s = School.getStudent(a.studentId);
      var t = School.getTeacher(a.markedBy);
      var canAct = a.approval === 'pending';
      return '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td class="muted">' + UI.formatDate(a.date) + '</td>' +
        '<td><div class="cell-main">' + UI.esc(s ? s.name : a.studentId) + '</div><div class="cell-sub">' + UI.esc(a.studentId) + '</div></td>' +
        '<td>' + UI.esc(s ? s.className : '—') + '</td>' +
        '<td>' + UI.statusBadge(a.status) + (a.note ? '<div class="cell-sub">' + UI.esc(a.note) + '</div>' : '') + '</td>' +
        '<td class="muted">' + UI.esc(t ? t.name : a.markedBy) + '</td>' +
        '<td>' + UI.statusBadge(a.approval) + '</td>' +
        '<td><div class="row-actions">' +
          (canAct
            ? '<button class="btn btn-sm btn-success" type="button" data-att-ok="' + a.id + '">Approve</button>' +
              '<button class="btn btn-sm btn-danger" type="button" data-att-no="' + a.id + '">Reject</button>'
            : '') +
          '<button class="btn btn-sm btn-danger" type="button" data-att-del="' + a.id + '">Delete</button>' +
        '</div></td>' +
        '</tr>';
    }).join('');
  }

  function bindAttendanceActions() {
    document.querySelectorAll('[data-att-ok]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        School.setAttendanceStatus(btn.getAttribute('data-att-ok'), 'approved');
        UI.toast('Attendance approved.');
        render();
      });
    });
    document.querySelectorAll('[data-att-no]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        School.setAttendanceStatus(btn.getAttribute('data-att-no'), 'rejected');
        UI.toast('Attendance rejected.');
        render();
      });
    });
    document.querySelectorAll('[data-att-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-att-del');
        openModal('Delete record?', '<p style="margin:0;font-size:13.5px">Attendance record <strong>' + UI.esc(id) + '</strong> will be removed.</p>', function () {
          School.deleteAttendance(id);
          closeModal();
          UI.toast('Record deleted.');
          render();
        }, 'Delete');
        modalSubmit.classList.add('btn-danger');
        modalSubmit.classList.remove('btn-primary');
      });
    });
  }

  $('approveAllAttendance').addEventListener('click', function () {
    var ids = pendingAttendanceIds();
    if (!ids.length) { UI.toast('No pending attendance.'); return; }
    School.bulkAttendanceStatus(ids, 'approved');
    UI.toast(ids.length + ' attendance records approved.');
    render();
  });

  $('attDateFilter').addEventListener('change', function (e) { state.attDate = e.target.value; renderAttendance(); bindAttendanceActions(); });
  $('attClassFilter').addEventListener('change', function (e) { state.attClass = e.target.value; renderAttendance(); bindAttendanceActions(); });
  $('attStatusFilter').addEventListener('change', function (e) { state.attStatus = e.target.value; renderAttendance(); bindAttendanceActions(); });
  $('attApprovalFilter').addEventListener('change', function (e) { state.attApproval = e.target.value; renderAttendance(); bindAttendanceActions(); });
  $('attClearFilters').addEventListener('click', function () {
    state.attDate = School.today();
    state.attClass = '';
    state.attStatus = '';
    state.attApproval = '';
    $('attStatusFilter').value = '';
    $('attApprovalFilter').value = '';
    renderAttendance();
    bindAttendanceActions();
  });

  function renderViewMarks() {
    var classSel = $('vmClass');
    var examSel = $('vmExam');
    var subjectSel = $('vmSubject');
    var statusSel = $('vmStatus');
    var host = $('vmHost');
    if (!classSel || !examSel || !subjectSel || !statusSel || !host) return;

    function setOptions(select, options) {
      select.innerHTML = options.map(function (option) {
        return '<option value="' + UI.esc(option.value) + '">' + UI.esc(option.label) + '</option>';
      }).join('');
    }
    function restore(select, key) {
      select.value = state[key];
      if (!select.value) state[key] = '';
    }

    setOptions(classSel, [{ value: '', label: 'All classes' }].concat(School.classes().map(function (className) {
      return { value: className, label: className };
    })));
    setOptions(examSel, [{ value: '', label: 'All exams' }].concat(School.listExams().map(function (exam) {
      return { value: exam.id, label: exam.name + ' (max ' + exam.maxScore + ')' };
    })));
    setOptions(subjectSel, [{ value: '', label: 'All subjects' }].concat(School.allSubjects().map(function (subject) {
      return { value: subject, label: subject };
    })));
    setOptions(statusSel, [
      { value: '', label: 'All statuses' },
      { value: 'approved', label: 'Approved' },
      { value: 'pending', label: 'Pending' },
      { value: 'draft', label: 'Draft' }
    ]);

    restore(classSel, 'vmClass');
    restore(examSel, 'vmExam');
    restore(subjectSel, 'vmSubject');
    restore(statusSel, 'vmStatus');

    var analysis = School.analyzeMarks({
      className: state.vmClass,
      examId: state.vmExam,
      subject: state.vmSubject,
      status: state.vmStatus
    });
    host.innerHTML = UI.marksHTML(analysis, { title: 'All Classes', scopeNote: 'Administrator view — all classes and subjects.' });
  }

  $('vmForm').addEventListener('submit', function (event) {
    event.preventDefault();
    renderViewMarks();
  });
  function updateViewMarksFilter(event) {
    state[event.target.id] = event.target.value;
    renderViewMarks();
  }
  ['vmClass', 'vmExam', 'vmSubject', 'vmStatus'].forEach(function (id) {
    $(id).addEventListener('change', updateViewMarksFilter);
  });

  /* ================= settings ================= */
  var appUsersBusy = false;

  function loadAppUsers(force) {
    var list = $('appDevList');
    if (!list) return;
    if (state.appUsersLoaded && !force) return;
    if (appUsersBusy) return;
    if (!window.SupabaseSync || typeof SupabaseSync.appStats !== 'function') {
      list.innerHTML = '<tr><td colspan="5" class="muted">App user stats are available after refreshing to the latest version.</td></tr>';
      return;
    }
    appUsersBusy = true;
    list.innerHTML = '<tr><td colspan="5" class="muted">Loading…</td></tr>';
    SupabaseSync.appStats().then(function (res) {
      appUsersBusy = false;
      if (!res || res.ok !== true) {
        list.innerHTML = '<tr><td colspan="5" class="muted">' +
          (res && res.error === 'unauthorized' ? 'Sign in again to load app users.' : 'Could not load app users.') +
          '</td></tr>';
        return;
      }
      state.appUsersLoaded = true;
      $('appDevTotal').textContent = res.total || 0;
      $('appDev24').textContent = res.active24h || 0;
      $('appDev7').textContent = res.active7d || 0;
      $('appDev30').textContent = res.active30d || 0;
      var versions = Array.isArray(res.versions) ? res.versions : [];
      $('appDevVersionsSub').textContent = versions.length
        ? versions.map(function (v) { return 'v' + (v.version || '?') + ': ' + (v.count || 0); }).join(' · ')
        : 'No app opens yet';
      var devices = Array.isArray(res.devices) ? res.devices : [];
      list.innerHTML = devices.length ? devices.map(function (d) {
        var id = String(d.deviceId || '');
        var shortId = id.length > 10 ? '…' + id.slice(-8) : id;
        var who = d.userName
          ? UI.esc(d.userName) + (d.role ? ' <span class="muted">· ' + UI.esc(d.role) + '</span>' : '')
          : '<span class="muted">Not signed in</span>';
        var ts = d.lastSeenAt ? new Date(Number(d.lastSeenAt)).toISOString() : null;
        var ver = 'v' + UI.esc(d.appVersion || '?') +
          (d.installVersion && d.installVersion !== d.appVersion
            ? ' <span class="muted">(first v' + UI.esc(d.installVersion) + ')</span>' : '');
        return '<tr>' +
          '<td><strong>' + (d.platform === 'android' ? 'Android' : UI.esc(d.platform || 'Device')) + '</strong> <span class="muted">' + UI.esc(shortId) + '</span></td>' +
          '<td>' + ver + '</td>' +
          '<td>' + (ts ? UI.esc(UI.timeAgo(ts)) : '—') + '</td>' +
          '<td class="num">' + Number(d.openCount || 0) + '</td>' +
          '<td>' + who + '</td>' +
          '</tr>';
      }).join('') : '<tr><td colspan="5" class="muted">No app devices yet — open the GALLAYR app while online and it will appear here.</td></tr>';
    }).catch(function () {
      appUsersBusy = false;
      list.innerHTML = '<tr><td colspan="5" class="muted">Could not load app users. Check the Internet connection.</td></tr>';
    });
  }

  var appUsersRefresh = $('appUsersRefresh');
  if (appUsersRefresh) {
    appUsersRefresh.addEventListener('click', function () {
      state.appUsersLoaded = false;
      loadAppUsers(true);
    });
  }

  function renderSettings() {
    var stats = School.stats();
    $('setStudents').textContent = stats.students;
    $('setTeachers').textContent = stats.teachers;
    $('setResults').textContent = stats.totalResults;
    $('setAttendance').textContent = School.listAttendance({}).length;
    $('setClasses').textContent = School.classes().length;
    renderClassList();
    loadAppUsers(false);
  }

  function renderClassList() {
    var box = $('classList');
    if (!box) return;
    box.innerHTML = School.classes().map(function (c) {
      return '<span class="chip-check is-active" style="display:inline-flex;align-items:center;gap:6px">' +
        UI.esc(c) +
        '<button type="button" data-remove-class="' + UI.esc(c) + '" aria-label="Remove ' + UI.esc(c) + '" ' +
        'style="border:0;background:none;color:var(--danger,#e11d48);font-weight:800;cursor:pointer;padding:0 2px">×</button>' +
        '</span>';
    }).join('') || '<span class="form-hint">No classes yet</span>';
  }

  $('addClassForm').addEventListener('submit', function (event) {
    event.preventDefault();
    var name = $('newClassName').value;
    var res = School.addClass(name);
    if (!res.ok) { UI.toast(res.error, true); return; }
    $('newClassName').value = '';
    renderSettings();
    UI.toast('Class added: ' + name);
  });

  $('classList').addEventListener('click', function (event) {
    var btn = event.target.closest('[data-remove-class]');
    if (!btn) return;
    var name = btn.getAttribute('data-remove-class');
    var res = School.removeClass(name);
    if (!res.ok) { UI.toast(res.error, true); return; }
    renderSettings();
    UI.toast('Class removed: ' + name);
  });

  $('passwordForm').addEventListener('submit', function (event) {
    event.preventDefault();
    var oldPass = $('oldPass').value;
    var newPass = $('newPass').value;
    var confirm = $('confirmPass').value;
    if (newPass !== confirm) { UI.toast('New passwords do not match.', true); return; }
    var res = School.changeAdminPassword(oldPass, newPass);
    if (!res.ok) { UI.toast(res.error, true); return; }
    $('oldPass').value = '';
    $('newPass').value = '';
    $('confirmPass').value = '';
    UI.toast('Admin password updated.');
  });

  $('resetDataBtn').addEventListener('click', function () {
    openModal('Reset data?',
      '<p style="margin:0;font-size:13.5px;line-height:20px">All students, results, attendance and activity will be restored to the original student list (names + IDs) and default teacher accounts. Your theme is kept; your admin password returns to the built-in default (see <strong>SECRETS.local.md</strong>).</p>',
      function () {
        School.reset();
        closeModal();
        UI.toast('Data reset.');
        window.setTimeout(function () { window.location.reload(); }, 600);
      }, 'Reset data');
    modalSubmit.classList.add('btn-danger');
    modalSubmit.classList.remove('btn-primary');
  });

  $('exportDataBtn').addEventListener('click', function () {
    var payload = {
      exportedAt: new Date().toISOString(),
      students: School.listStudents({}),
      teachers: School.listTeachers({}),
      results: School.listResults({}),
      attendance: School.listAttendance({})
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'gallayr-school-data.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    UI.toast('Data exported.');
  });

  $('exportStudentsBtn').addEventListener('click', function () {
    var r = School.exportStudentsCSV();
    if (!r.ok) { UI.toast(r.error, true); return; }
    downloadCSV(r.csv, r.filename);
    UI.toast('Students spreadsheet downloaded.');
  });

  $('exportResultsBtn').addEventListener('click', function () {
    var r = School.exportResultsCSV({
      className: state.resultClass,
      examId: state.resultExam,
      status: state.resultStatus,
      q: state.resultSearch
    });
    if (!r.ok) { UI.toast(r.error, true); return; }
    downloadCSV(r.csv, r.filename);
    UI.toast(r.count + ' result(s) downloaded.');
  });

  /* ================= appearance / theme ================= */
  var themeState = null;
  var THEME_PREVIEW_VARS = [
    '--primary', '--primary-2', '--primary-dark', '--primary-soft', '--primary-softer',
    '--on-primary', '--accent-gradient', '--accent-gradient-hover',
    '--welcome-gradient', '--welcome-shadow', '--portal-gradient', '--portal-gradient-alt',
    '--bar-gradient', '--bg'
  ];

  function themeClone(value) { return JSON.parse(JSON.stringify(value)); }

  function renderTheme() {
    if (!themeState) themeState = themeClone(School.getTheme());
    var t = themeState;
    var bg = t.background;

    $('themeColorA').value = t.colorA;
    $('themeColorAHex').value = t.colorA.toUpperCase();
    $('themeColorB').value = t.colorB;
    $('themeColorBHex').value = t.colorB.toUpperCase();
    $('themeAngle').value = t.angle;
    $('themeAngleVal').textContent = t.angle + '°';
    $('themeMid').value = t.mid;
    $('themeMidVal').textContent = t.mid + '%';

    $('themeBgSolidColor').value = bg.color;
    $('themeBgSolidHex').value = bg.color.toUpperCase();
    $('themeBgGradA').value = bg.colorA;
    $('themeBgGradAHex').value = bg.colorA.toUpperCase();
    $('themeBgGradB').value = bg.colorB;
    $('themeBgGradBHex').value = bg.colorB.toUpperCase();
    $('themeBgGradAngle').value = bg.angle;
    $('themeBgGradAngleVal').textContent = bg.angle + '°';
    $('themeBgBase').value = bg.color;
    $('themeBgBaseHex').value = bg.color.toUpperCase();
    $('themeOverlayColor').value = bg.overlayColor;
    $('themeOverlayHex').value = bg.overlayColor.toUpperCase();
    $('themeOverlayOpacity').value = bg.overlayOpacity;
    $('themeOverlayVal').textContent = bg.overlayOpacity + '%';
    $('themeScope').value = bg.scope;
    $('themeCover').value = bg.cover === false ? 'off' : 'on';
    $('themeBgUrl').value = (bg.image && bg.image.indexOf('data:') !== 0) ? bg.image : '';

    var thumb = $('themeBgThumb');
    if (bg.image) {
      thumb.style.backgroundImage = 'url("' + bg.image + '")';
      thumb.hidden = false;
    } else {
      thumb.style.backgroundImage = '';
      thumb.hidden = true;
    }

    renderPresets();
    renderBgMode();
    applyThemePreview();
  }

  function renderPresets() {
    var host = $('themePresets');
    if (!host) return;
    host.innerHTML = School.themePresets().map(function (p) {
      var on = p.colorA === themeState.colorA && p.colorB === themeState.colorB;
      return '<button type="button" class="preset-chip' + (on ? ' is-on' : '') + '" data-preset="' + p.id + '">' +
        '<span class="preset-swatch" style="background:linear-gradient(135deg,' + p.colorA + ',' + p.colorB + ')"></span>' +
        UI.esc(p.name) + '</button>';
    }).join('');
    host.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-preset');
        var p = School.themePresets().filter(function (x) { return x.id === id; })[0];
        if (!p) return;
        themeState.colorA = p.colorA;
        themeState.colorB = p.colorB;
        renderTheme();
      });
    });
  }

  function renderBgMode() {
    var bg = themeState.background;
    document.querySelectorAll('#themeBgModes [data-mode]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-mode') === bg.mode);
    });
    $('themeBgSolid').hidden = bg.mode !== 'solid';
    $('themeBgGradient').hidden = bg.mode !== 'gradient';
    $('themeBgImage').hidden = bg.mode !== 'image';
    $('themeBgPattern').hidden = bg.mode !== 'pattern';
    $('themeBgScopeRow').hidden = bg.mode === 'none' || bg.mode === 'solid';
    $('themeCoverRow').hidden = bg.mode === 'none';
    if (bg.mode === 'pattern') renderPatternTiles();
  }

  function renderPatternTiles() {
    var host = $('themePatterns');
    if (!host) return;
    var patterns = School.themePatterns();
    var color = themeState.colorA;
    host.innerHTML = patterns.map(function (p) {
      var on = themeState.background.pattern === p.id;
      return '<button type="button" class="pattern-tile' + (on ? ' is-on' : '') + '" data-pattern="' + p.id + '" title="' + UI.esc(p.name) + '">' +
        '<span>' + UI.esc(p.name) + '</span></button>';
    }).join('');
    patterns.forEach(function (p) {
      var btn = host.querySelector('[data-pattern="' + p.id + '"]');
      if (!btn) return;
      btn.style.backgroundImage = p.image(color);
      btn.style.backgroundSize = p.size;
      btn.addEventListener('click', function () {
        themeState.background.pattern = p.id;
        renderBgMode();
        applyThemePreview();
      });
    });
  }

  function applyThemePreview() {
    var preview = $('themePreview');
    if (!preview || !themeState) return;
    var vars = School.brandVars(themeState);
    THEME_PREVIEW_VARS.forEach(function (key) {
      if (vars[key] != null) preview.style.setProperty(key, vars[key]);
    });
    var mode = themeState.background.mode;
    if (mode === 'none') {
      preview.style.removeProperty('--preview-bg');
    } else if (mode === 'solid') {
      preview.style.setProperty('--preview-bg', 'none');
    } else {
      preview.style.setProperty('--preview-bg', vars['--body-bg-image'] || 'none');
    }
    preview.style.backgroundSize = vars['--body-bg-size'] || 'auto';
  }

  function bindColorPair(pickerId, hexId, get, set, after) {
    var picker = $(pickerId);
    var hex = $(hexId);
    if (!picker || !hex) return;
    picker.addEventListener('input', function () {
      set(picker.value.toLowerCase());
      hex.value = picker.value.toUpperCase();
      after();
    });
    hex.addEventListener('change', function () {
      var v = hex.value.trim();
      if (v && v.charAt(0) !== '#') v = '#' + v;
      if (/^#[0-9a-fA-F]{6}$/.test(v)) {
        set(v.toLowerCase());
        picker.value = v;
        hex.value = v.toUpperCase();
        after();
      } else {
        hex.value = get().toUpperCase();
        UI.toast('Use a 6-digit hex color, e.g. #3c83f6', true);
      }
    });
  }

  function refreshBrand() { renderPresets(); renderPatternTiles(); applyThemePreview(); }

  function bindThemeControls() {
    bindColorPair('themeColorA', 'themeColorAHex',
      function () { return themeState.colorA; },
      function (v) { themeState.colorA = v; },
      refreshBrand);
    bindColorPair('themeColorB', 'themeColorBHex',
      function () { return themeState.colorB; },
      function (v) { themeState.colorB = v; },
      refreshBrand);

    $('themeAngle').addEventListener('input', function (e) {
      themeState.angle = Number(e.target.value);
      $('themeAngleVal').textContent = themeState.angle + '°';
      applyThemePreview();
    });
    $('themeMid').addEventListener('input', function (e) {
      themeState.mid = Number(e.target.value);
      $('themeMidVal').textContent = themeState.mid + '%';
      applyThemePreview();
    });

    bindColorPair('themeBgSolidColor', 'themeBgSolidHex',
      function () { return themeState.background.color; },
      function (v) { themeState.background.color = v; },
      applyThemePreview);
    bindColorPair('themeBgGradA', 'themeBgGradAHex',
      function () { return themeState.background.colorA; },
      function (v) { themeState.background.colorA = v; },
      applyThemePreview);
    bindColorPair('themeBgGradB', 'themeBgGradBHex',
      function () { return themeState.background.colorB; },
      function (v) { themeState.background.colorB = v; },
      applyThemePreview);
    bindColorPair('themeBgBase', 'themeBgBaseHex',
      function () { return themeState.background.color; },
      function (v) { themeState.background.color = v; },
      applyThemePreview);
    bindColorPair('themeOverlayColor', 'themeOverlayHex',
      function () { return themeState.background.overlayColor; },
      function (v) { themeState.background.overlayColor = v; },
      applyThemePreview);

    $('themeBgGradAngle').addEventListener('input', function (e) {
      themeState.background.angle = Number(e.target.value);
      $('themeBgGradAngleVal').textContent = themeState.background.angle + '°';
      applyThemePreview();
    });
    $('themeOverlayOpacity').addEventListener('input', function (e) {
      themeState.background.overlayOpacity = Number(e.target.value);
      $('themeOverlayVal').textContent = themeState.background.overlayOpacity + '%';
      applyThemePreview();
    });

    document.querySelectorAll('#themeBgModes [data-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        themeState.background.mode = btn.getAttribute('data-mode');
        renderBgMode();
        applyThemePreview();
      });
    });

    $('themeScope').addEventListener('change', function (e) {
      themeState.background.scope = e.target.value === 'site' ? 'site' : 'auth';
      applyThemePreview();
    });

    $('themeCover').addEventListener('change', function (e) {
      themeState.background.cover = e.target.value !== 'off';
      applyThemePreview();
    });

    $('themeBgUrl').addEventListener('change', function () {
      var v = $('themeBgUrl').value.trim();
      if (!v) {
        themeState.background.image = '';
        applyThemePreview();
        renderTheme();
        return;
      }
      if (!/^https?:\/\/\S+$/i.test(v) && !/^data:image\//i.test(v)) {
        UI.toast('Enter a valid image URL (https://… or a data: image).', true);
        return;
      }
      if (v.length > 1500000) {
        UI.toast('That image is too large for browser storage.', true);
        return;
      }
      themeState.background.image = v;
      applyThemePreview();
      renderTheme();
    });

    $('themeBgClear').addEventListener('click', function () {
      themeState.background.image = '';
      $('themeBgUrl').value = '';
      applyThemePreview();
      renderTheme();
      UI.toast('Background image removed.');
    });

    $('themeBgFile').addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { UI.toast('Choose an image file.', true); return; }
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1600;
          var scale = Math.min(1, max / Math.max(img.width, img.height));
          var w = Math.max(1, Math.round(img.width * scale));
          var h = Math.max(1, Math.round(img.height * scale));
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          var dataUrl;
          try {
            dataUrl = canvas.toDataURL('image/jpeg', 0.78);
          } catch (e) {
            UI.toast('Could not process that image.', true);
            return;
          }
          themeState.background.image = dataUrl;
          themeState.background.mode = 'image';
          $('themeImgHint').textContent = 'Resized to ' + w + '×' + h + ' · ' +
            (dataUrl.length / 1024 / 1024).toFixed(2) + ' MB stored in the browser' +
            (dataUrl.length > 1200000 ? ' — close to the storage limit.' : '.');
          applyThemePreview();
          renderTheme();
          UI.toast('Image ready — press Save theme to apply.');
        };
        img.onerror = function () { UI.toast('Could not read that image.', true); };
        img.src = String(reader.result);
      };
      reader.onerror = function () { UI.toast('Could not read that file.', true); };
      reader.readAsDataURL(file);
      event.target.value = '';
    });

    $('themeSaveBtn').addEventListener('click', function () {
      var res = School.saveTheme(themeState);
      if (!res.ok) { UI.toast(res.error, true); return; }
      themeState = themeClone(res.theme);
      UI.toast('Theme saved — applied across the website.');
      renderTheme();
    });

    $('themeResetBtn').addEventListener('click', function () {
      openModal('Reset appearance?',
        '<p style="margin:0;font-size:13.5px;line-height:20px">Brand colors, gradients and the background return to the default GALLAYR look. The change applies to every page immediately.</p>',
        function () {
          var res = School.resetTheme();
          closeModal();
          if (!res.ok) { UI.toast(res.error, true); return; }
          themeState = themeClone(res.theme);
          UI.toast('Appearance reset to default.');
          renderTheme();
        }, 'Reset theme');
    });
  }

  bindThemeControls();

  /* ================= taabuur ================= */
  function compName(id) {
    var c = Taabuur.COMP_CLASSES.filter(function (x) { return x.id === id; })[0];
    return c ? c.name : id;
  }

  function roundBadge(status) {
    var cls = { draft: 'badge-gray', open: 'badge-blue', inProgress: 'badge-blue',
      ready: 'badge-violet', published: 'badge-green', reopened: 'badge-amber', archived: 'badge-gray' }[status] || 'badge-gray';
    return '<span class="badge ' + cls + '">' + UI.esc(Taabuur._roundStatusLabel(status)) + '</span>';
  }

  function classBadge(status) {
    var cls = { notStarted: 'badge-gray', inProgress: 'badge-blue', submitted: 'badge-green', absent: 'badge-red' }[status] || 'badge-gray';
    return '<span class="badge ' + cls + '">' + UI.esc(Taabuur._classStatusLabel(status)) + '</span>';
  }

  function markBadge(v) {
    if (v === 'submitted') return '<span class="badge badge-green">Submitted</span>';
    if (v === 'reopened') return '<span class="badge badge-amber">Reopened</span>';
    return '<span class="badge badge-gray">Draft</span>';
  }

  function emptyBox(title, sub) {
    return '<div class="empty-state"><strong>' + UI.esc(title) + '</strong><span>' + UI.esc(sub || '') + '</span></div>';
  }

  function tName(id) {
    if (!id) return '';
    if (id === 'admin') return 'Admin';
    var t = School.getTeacher(id);
    return t ? t.name : id;
  }

  /* ---------- tabs ---------- */
  var taabSection = document.querySelector('[data-view="taabuur"]');
  var trSection = document.querySelector('[data-view="taabuurRound"]');

  if (taabSection) {
    $('taabTabs').addEventListener('click', function (event) {
      var btn = event.target.closest('[data-ttab]');
      if (!btn) return;
      state.taabTab = btn.getAttribute('data-ttab');
      $('taabTabs').querySelectorAll('.tab').forEach(function (t) {
        t.classList.toggle('is-active', t === btn);
      });
      taabSection.querySelectorAll('[data-tpanel]').forEach(function (panel) {
        panel.hidden = panel.getAttribute('data-tpanel') !== state.taabTab;
      });
      renderTaabuur();
    });
  }

  if (trSection) {
    $('trTabs').addEventListener('click', function (event) {
      var btn = event.target.closest('[data-rtab]');
      if (!btn) return;
      state.roundTab = btn.getAttribute('data-rtab');
      $('trTabs').querySelectorAll('.tab').forEach(function (t) {
        t.classList.toggle('is-active', t === btn);
      });
      trSection.querySelectorAll('[data-rpanel]').forEach(function (panel) {
        panel.hidden = panel.getAttribute('data-rpanel') !== state.roundTab;
      });
      renderTaabuurRound();
    });
  }

  function openRoundDetail(roundId, tab) {
    state.roundId = roundId;
    state.roundTab = tab || 'setup';
    if (trSection) {
      trSection.querySelectorAll('[data-rtab]').forEach(function (t) {
        t.classList.toggle('is-active', t.getAttribute('data-rtab') === state.roundTab);
      });
      trSection.querySelectorAll('[data-rpanel]').forEach(function (panel) {
        panel.hidden = panel.getAttribute('data-rpanel') !== state.roundTab;
      });
    }
    setView('taabuurRound');
  }

  /* ---------- overview ---------- */
  function renderTaabOverview() {
    var host = $('taabOverview');
    var ov = Taabuur.overview();
    if (!ov.ok) { host.innerHTML = emptyBox(ov.error || 'Unavailable'); return; }

    var actions = $('taabHeadActions');
    actions.innerHTML = ov.season
      ? '<button class="btn btn-primary" type="button" data-action="goto-seasons">Seasons &amp; summary</button>' +
        '<button class="btn" type="button" data-action="export-history">History CSV</button>' +
        '<button class="btn" type="button" data-action="export-audit">Audit CSV</button>'
      : '<button class="btn btn-primary" type="button" data-action="new-season">＋ New Season</button>';

    var stats = '<div class="stat-grid">' +
      statCard('blue', ov.season ? ov.season.name : 'No season', 'Active season', 'goto-seasons') +
      statCard('green', ov.publishedCount + ' / ' + ov.rounds.length, 'Rounds published', 'goto-seasons') +
      statCard('violet', String(ov.participationCount), 'Season participants', 'goto-ta-participants') +
      statCard('amber', ov.xConfirmed + ' / ' + (ov.xDesignated || 0), 'Xiriiriyeyaasha', 'goto-ta-xiriiriye') +
      '</div>';

    var warnings = ov.warnings.length
      ? '<div class="panel" style="margin-bottom:16px"><div class="panel-head"><h4>Needs attention</h4></div><div class="panel-body"><ul class="taab-list">' +
        ov.warnings.map(function (w) { return '<li>⚠ ' + UI.esc(w) + '</li>'; }).join('') + '</ul></div></div>'
      : '';

    var roundsHtml;
    if (!ov.rounds.length) {
      roundsHtml = emptyBox('No rounds yet', 'Create a season to start the competition.');
    } else {
      roundsHtml = '<div class="round-grid">' + ov.rounds.map(function (r) {
        return '<button class="round-card" type="button" data-action="open-round" data-round="' + r.id + '">' +
          '<div class="round-card-top"><strong>Round ' + r.roundNumber + '</strong>' + roundBadge(r.status) + '</div>' +
          '<span class="round-card-meta">' + UI.esc(r.date || 'No date') + '</span>' +
          '</button>';
      }).join('') + '</div>';
    }

    var current = '';
    if (ov.currentRound) {
      var st = Taabuur.finalizationStatus(ov.currentRound.id);
      if (st.ok) {
        current = '<div class="panel" style="margin-top:16px"><div class="panel-head">' +
          '<h4>Round ' + ov.currentRound.roundNumber + ' — class status</h4>' +
          '<span class="hint">' + UI.esc(Taabuur._roundStatusLabel(ov.currentRound.status)) + '</span></div>' +
          '<div class="panel-body flush"><div class="table-wrap"><table class="data"><thead><tr>' +
          '<th>#</th><th>Class</th><th>Status</th><th>Student Marks</th><th>Class Marks</th><th>Participants</th><th>Xiriiriye</th><th>Total</th>' +
          '</tr></thead><tbody>' +
          st.classes.map(function (c, i) {
            return '<tr><td>' + (i + 1) + '</td><td><strong>' + UI.esc(c.name) + '</strong></td><td>' + classBadge(c.status) + '</td>' +
              '<td>' + markBadge(c.studentMarks) + '</td><td>' + markBadge(c.classMarks) + '</td>' +
              '<td>' + c.participants + '</td>' +
              '<td>' + (c.xiriiriye ? UI.esc(c.xiriiriye.name) + (c.xiriiriye.participated === true ? ' ✓' : c.xiriiriye.participated === false ? ' ✗' : ' ?') : '<span class="badge badge-gray">None</span>') + '</td>' +
              '<td>' + (c.classTotal == null ? '—' : c.classTotal) + '</td></tr>';
          }).join('') + '</tbody></table></div></div></div>';
      }
    }

    host.innerHTML = stats + warnings + roundsHtml + current;
  }

  function statCard(color, value, label, action) {
    var act = action ? ' data-action="' + action + '"' : '';
    return '<div class="stat-card"' + act + '><div class="stat-icon ' + color + '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"/></svg></div>' +
      '<div class="stat-body"><div class="stat-value">' + UI.esc(value) + '</div><div class="stat-label">' + UI.esc(label) + '</div></div></div>';
  }

  function renderTaabParticipants() {
    var host = $('taabParticipants');
    if (!host) return;
    var ov = Taabuur.overview();
    if (!ov.ok) { host.innerHTML = emptyBox(ov.error || 'Unavailable'); return; }
    var list = ov.participationList || [];
    var rows = list.map(function (p, i) {
      return '<tr><td>' + (i + 1) + '</td>' +
        '<td><strong>' + UI.esc(p.name) + '</strong></td>' +
        '<td>' + UI.esc(p.className || '—') + '</td>' +
        '<td>' + (p.rounds && p.rounds.length ? UI.esc(p.rounds.join(', ')) : '—') + '</td>' +
        '<td class="num">' + (p.count == null ? '—' : p.count) + '</td>' +
        '<td class="num">' + (p.repeats || 0) + '</td></tr>';
    }).join('');
    host.innerHTML = '<div class="panel" style="margin-bottom:16px"><div class="panel-head">' +
      '<h4>Season participants (' + ov.participationCount + ')</h4>' +
      '<span class="hint">Same list the teachers see — unique students, published rounds</span></div>' +
      '<div class="panel-body flush"><div class="table-wrap"><table class="data">' +
      '<thead><tr><th>#</th><th>Student</th><th>Class</th><th>Rounds</th><th class="num">Count</th><th class="num">Repeats</th></tr></thead>' +
      '<tbody>' + (rows || '<tr><td colspan="6">No participants yet.</td></tr>') + '</tbody></table></div></div></div>';
  }

  function renderTaabXiriiriye() {
    var host = $('taabXiriiriye');
    if (!host) return;
    var ov = Taabuur.overview();
    if (!ov.ok) { host.innerHTML = emptyBox(ov.error || 'Unavailable'); return; }
    var list = ov.xiriiriyeList || [];
    var rows = list.map(function (x, i) {
      return '<tr><td>' + (i + 1) + '</td>' +
        '<td><strong>' + UI.esc(x.name) + '</strong></td>' +
        '<td>' + UI.esc(x.className || '—') + '</td>' +
        '<td>' + UI.esc(x.seasonName || '—') + '</td>' +
        '<td>' + (x.roundNumber == null ? '—' : 'Round ' + x.roundNumber) + '</td>' +
        '<td>' + (x.confirmed ? '<span class="chip-check is-active">✓ confirmed</span>' : '<span class="badge badge-gray">not confirmed</span>') + '</td></tr>';
    }).join('');
    host.innerHTML = '<div class="panel" style="margin-bottom:16px"><div class="panel-head">' +
      '<h4>Xiriiriyeyaasha (' + ov.xConfirmed + ' of ' + ov.xDesignated + ' confirmed)</h4>' +
      '<span class="hint">Designated in published rounds this season — same counts as teachers</span></div>' +
      '<div class="panel-body flush"><div class="table-wrap"><table class="data">' +
      '<thead><tr><th>#</th><th>Student</th><th>Class</th><th>Season</th><th>Round</th><th>Confirmed</th></tr></thead>' +
      '<tbody>' + (rows || '<tr><td colspan="6">No xiriiriye designated yet.</td></tr>') + '</tbody></table></div></div></div>';
  }

  /* ---------- seasons ---------- */
  function renderTaabSeasons() {
    var host = $('taabSeasons');
    var seasons = Taabuur.listSeasons();
    var active = Taabuur.activeSeason();

    var head = '<div class="panel" style="margin-bottom:16px"><div class="panel-head">' +
      '<h4>Seasons</h4><button class="btn btn-primary btn-sm" type="button" data-action="new-season">＋ New Season</button></div>';

    var table = seasons.length
      ? '<div class="panel-body flush"><div class="table-wrap"><table class="data"><thead><tr>' +
        '<th>#</th><th>Season</th><th>Status</th><th>Rounds</th><th>Published</th><th>Scoring rule</th><th style="text-align:right">Actions</th>' +
        '</tr></thead><tbody>' + seasons.map(function (s, i) {
          return '<tr><td>' + (i + 1) + '</td><td><strong>' + UI.esc(s.name) + '</strong></td>' +
            '<td>' + (s.status === 'active' ? '<span class="badge badge-green">Active</span>' : '<span class="badge badge-gray">Archived</span>') + '</td>' +
            '<td>' + s.roundsCount + ' / ' + s.roundsPlanned + '</td><td>' + s.publishedCount + '</td>' +
            '<td>' + UI.esc(s.scoringRule) + '</td>' +
            '<td style="text-align:right;white-space:nowrap">' +
            '<button class="btn btn-sm" type="button" data-action="view-summary" data-season="' + s.id + '">Summary</button> ' +
            '<button class="btn btn-sm" type="button" data-action="export-season" data-season="' + s.id + '">CSV</button> ' +
            (s.status === 'active'
              ? '<button class="btn btn-sm" type="button" data-action="edit-season" data-season="' + s.id + '">Edit</button> ' +
                '<button class="btn btn-sm btn-danger" type="button" data-action="archive-season" data-season="' + s.id + '">Archive</button> '
              : '') +
            (session.role === 'admin'
              ? '<button class="btn btn-sm btn-danger" type="button" data-action="delete-season" data-season="' + s.id + '" title="Delete season">🗑</button>'
              : '') +
            '</td></tr>';
        }).join('') + '</tbody></table></div></div>'
      : emptyBox('No seasons yet', 'Create the first season to begin the Taabuur competition.');

    var detail = '';
    if (active) {
      var s = active;
      detail += '<div class="panel" style="margin-top:16px"><div class="panel-head"><h4>Active season settings</h4>' +
        '<span class="hint">Locked once a round is opened</span></div><div class="panel-body">' +
        '<div class="form-grid">' +
        field('Season name', UI.esc(s.name)) +
        field('Rounds planned', s.roundsPlanned) +
        field('Round total', s.settings.roundTotal) +
        field('Judge max', s.settings.judgeMax) +
        field('Target time', Math.round(s.settings.targetSeconds / 60) + ' min') +
        field('Overtime rate', s.settings.overRate + ' /min') +
        field('Undertime rate', s.settings.underRate + ' /min') +
        '</div></div></div>';
    }

    var summary = '';
    if (state.seasonSummaryId) {
      var sum = Taabuur.seasonSummary(state.seasonSummaryId);
      if (sum.ok) {
        summary = '<div class="panel" style="margin-top:16px"><div class="panel-head">' +
          '<h4>Season summary — ' + UI.esc(sum.season.name) + '</h4>' +
          '<span class="hint">' + sum.roundsPlayed + ' published round(s) · rule: ' + UI.esc(sum.scoringRule) + '</span></div>' +
          '<div class="panel-body flush"><div class="table-wrap"><table class="data"><thead><tr>' +
          '<th>#</th><th>Class</th><th>Score</th><th>Average</th><th>🥇</th><th>🥈</th><th>🥉</th><th>Absents</th>' +
          '</tr></thead><tbody>' + sum.classes.map(function (c) {
            return '<tr><td>' + c.rank + '</td><td><strong>' + UI.esc(c.name) + '</strong></td>' +
              '<td>' + c.score + '</td><td>' + c.avg + '</td><td>' + c.medals['🥇'] + '</td>' +
              '<td>' + c.medals['🥈'] + '</td><td>' + c.medals['🥉'] + '</td><td>' + c.absents + '</td></tr>';
          }).join('') + '</tbody></table></div></div></div>' +
          '<div class="panel" style="margin-top:16px"><div class="panel-head"><h4>Winners by round</h4></div>' +
          '<div class="panel-body flush"><div class="table-wrap"><table class="data"><thead><tr>' +
          '<th>Round</th><th>Best Student</th><th>Class</th><th>Best Xiriiriye</th><th>Class</th></tr></thead><tbody>' +
          sum.winners.map(function (w) {
            return '<tr><td>' + w.roundNumber + '</td>' +
              '<td>' + (w.bestStudent ? UI.esc(w.bestStudent.name) : '—') + '</td>' +
              '<td>' + (w.bestStudent ? UI.esc(w.bestStudent.className) : '—') + '</td>' +
              '<td>' + (w.bestXiriiriye ? UI.esc(w.bestXiriiriye.name) : '—') + '</td>' +
              '<td>' + (w.bestXiriiriye ? UI.esc(w.bestXiriiriye.className) : '—') + '</td></tr>';
          }).join('') + '</tbody></table></div></div></div>';
      } else {
        summary = '<div style="margin-top:16px">' + emptyBox(sum.error || 'Summary unavailable') + '</div>';
      }
    }

    host.innerHTML = head + table + '</div>' + detail + summary;
  }

  function field(label, value) {
    return '<div class="form-field"><label>' + UI.esc(label) + '</label>' +
      '<div class="static-value">' + UI.esc(value) + '</div></div>';
  }

  /* ---------- permissions ---------- */
  function renderTaabPerms() {
    var host = $('taabPerms');
    var res = Taabuur.listTeacherPerms();
    if (!res.ok) { host.innerHTML = emptyBox(res.error || 'Unavailable'); return; }

    var rounds = Taabuur.listRounds(null);

    host.innerHTML = '<div class="panel"><div class="panel-head">' +
      '<div class="toolbar" style="width:100%"><div class="search">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input class="input" type="search" id="taabPermSearch" placeholder="Search teacher…"></div>' +
      '<span class="hint">View = published results only · Add = Enter Marks · Edit = corrections + Final Submit · Access Season = manage seasons/rounds</span></div></div>' +
      '<div class="panel-body flush"><div class="table-wrap"><table class="data"><thead><tr>' +
      '<th>#</th><th>Teacher</th><th>View</th><th>Add</th><th>Edit</th><th>Access Season</th><th>Classes</th><th>Own class</th><th>Rounds</th><th style="text-align:right">Action</th>' +
      '</tr></thead><tbody id="taabPermsBody">' +
      res.teachers.map(function (t, i) { return permRow(t, rounds, i); }).join('') +
      '</tbody></table></div></div></div>';

    var search = $('taabPermSearch');
    if (search) {
      search.addEventListener('input', function () {
        var q = search.value.toLowerCase();
        $('taabPermsBody').querySelectorAll('tr').forEach(function (row) {
          row.hidden = row.textContent.toLowerCase().indexOf(q) === -1;
        });
      });
    }
  }

  function permRow(t, rounds, i) {
    var p = t.perms;
    var classBoxes = Taabuur.COMP_CLASSES.map(function (c) {
      var checked = p.classes.indexOf(c.id) !== -1 ||
        (p.ownClass && t.ownCompClasses.indexOf(c.id) !== -1 && p.classes.length === 0);
      var explicit = p.classes.indexOf(c.id) !== -1;
      return '<label class="chip-check"><input type="checkbox" data-perm-class="' + c.id + '"' +
        (explicit ? ' checked' : '') + '> ' + UI.esc(c.name) + '</label>';
    }).join('');
    var roundsSel = '<select data-perm-rounds class="select" style="max-width:140px">' +
      '<option value="all"' + (p.rounds === 'all' ? ' selected' : '') + '>All rounds</option>' +
      '<option value="custom"' + (p.rounds !== 'all' ? ' selected' : '') + '>Custom…</option></select>';
    return '<tr data-teacher="' + t.id + '">' +
      '<td>' + ((i || 0) + 1) + '</td>' +
      '<td><strong>' + UI.esc(t.name) + '</strong><br><span style="font-size:11.5px;color:var(--muted)">' + UI.esc(t.id) + ' · ' + UI.esc(t.subject || '') + '</span></td>' +
      '<td><input type="checkbox" data-perm="view"' + (p.view ? ' checked' : '') + '></td>' +
      '<td><input type="checkbox" data-perm="add"' + (p.add ? ' checked' : '') + '></td>' +
      '<td><input type="checkbox" data-perm="edit"' + (p.edit ? ' checked' : '') + '></td>' +
      '<td><input type="checkbox" data-perm="accessSeason"' + (p.accessSeason ? ' checked' : '') + ' title="Create/edit seasons, rounds and criteria; open/close rounds"></td>' +
      '<td><div class="chip-row">' + classBoxes + '</div></td>' +
      '<td><input type="checkbox" data-perm="ownClass"' + (p.ownClass ? ' checked' : '') + ' title="Score the class they are responsible for"></td>' +
      '<td>' + roundsSel +
        (p.rounds !== 'all' ? '<div class="chip-row" data-rounds-list>' + rounds.map(function (r) {
          return '<label class="chip-check"><input type="checkbox" data-perm-round="' + r.id + '"' +
            (p.rounds.indexOf(r.id) !== -1 ? ' checked' : '') + '> R' + r.roundNumber + '</label>';
        }).join('') + '</div>' : '') +
      '</td>' +
      '<td style="text-align:right"><button class="btn btn-primary btn-sm" type="button" data-action="save-perm" data-teacher="' + t.id + '">Save</button></td>' +
      '</tr>';
  }

  /* ---------- audit ---------- */
  function renderTaabAudit() {
    var host = $('taabAudit');
    var res = Taabuur.listAudit(150);
    if (!res.ok) { host.innerHTML = emptyBox(res.error || 'Unavailable'); return; }
    host.innerHTML = '<div class="panel"><div class="panel-head"><h4>Audit log</h4>' +
      '<span class="hint">Last ' + res.entries.length + ' entries — newest first</span></div>' +
      '<div class="panel-body flush"><div class="table-wrap"><table class="data"><thead><tr>' +
      '<th>#</th><th>When</th><th>Who</th><th>Action</th><th>Entity</th><th>Reason</th>' +
      '</tr></thead><tbody>' + res.entries.map(function (e, i) {
        return '<tr><td>' + (i + 1) + '</td>' +
          '<td style="white-space:nowrap">' + UI.esc((e.at || '').slice(0, 16).replace('T', ' ')) + '</td>' +
          '<td>' + UI.esc(e.actor === 'admin' ? 'Admin' : (tName(e.actor) || e.actor)) + '</td>' +
          '<td><code style="font-size:11.5px">' + UI.esc(e.action) + '</code></td>' +
          '<td style="font-size:12px">' + UI.esc(e.entityType) + ' ' + UI.esc(e.entityId) + '</td>' +
          '<td style="font-size:12px">' + UI.esc(e.reason || '—') + '</td></tr>';
      }).join('') + '</tbody></table></div></div></div>';
  }

  function renderTaabTrash() {
    var host = $('taabTrash');
    if (!host) return;
    var res = Taabuur.listTrash();
    if (!res.ok) { host.innerHTML = emptyBox(res.error || 'Unavailable'); return; }
    if (!res.items.length) {
      host.innerHTML = emptyBox('Recycle Bin is empty', 'Deleted Taabuur rounds and their results appear here.');
      return;
    }
    host.innerHTML = '<div class="panel"><div class="panel-head"><h4>Taabuur Recycle Bin</h4>' +
      '<span class="hint">' + res.items.length + ' deleted item(s)</span></div>' +
      '<div class="panel-body flush"><div class="table-wrap"><table class="data"><thead><tr>' +
      '<th>Item</th><th>Date</th><th>Status</th><th class="num">Class results</th><th>Deleted</th><th>Actions</th>' +
      '</tr></thead><tbody>' + res.items.map(function (it) {
        if (it.kind === 'season') {
          return '<tr>' +
            '<td><strong>Season: ' + UI.esc(it.name) + '</strong> <span style="font-size:12px;color:var(--muted)">(' + UI.esc(it.roundCount) + ' rounds)</span></td>' +
            '<td>—</td><td><span class="badge badge-gray">Season</span></td><td class="num">—</td>' +
            '<td style="font-size:12px">' + UI.esc((it.deletedAt || '').slice(0, 16).replace('T', ' ')) + '</td>' +
            '<td><button class="btn btn-sm" type="button" data-action="restore-season" data-trash="' + UI.esc(it.trashId) + '">Restore</button> ' +
            '<button class="btn btn-sm btn-danger" type="button" data-action="purge-round" data-trash="' + UI.esc(it.trashId) + '">Delete forever</button></td>' +
            '</tr>';
        }
        return '<tr>' +
          '<td><strong>Round ' + UI.esc(it.roundNumber) + '</strong></td>' +
          '<td>' + UI.esc(it.date || '—') + '</td>' +
          '<td>' + roundBadge(it.status) + '</td>' +
          '<td class="num">' + UI.esc(it.classCount) + '</td>' +
          '<td style="font-size:12px">' + UI.esc((it.deletedAt || '').slice(0, 16).replace('T', ' ')) + '</td>' +
          '<td><button class="btn btn-sm" type="button" data-action="restore-round" data-trash="' + UI.esc(it.trashId) + '">Restore</button> ' +
          '<button class="btn btn-sm btn-danger" type="button" data-action="purge-round" data-trash="' + UI.esc(it.trashId) + '">Delete forever</button></td>' +
          '</tr>';
      }).join('') + '</tbody></table></div></div></div>';
  }

  /* ---------- dispatcher ---------- */
  function renderTaabuur() {
    if (state.taabTab === 'overview') renderTaabOverview();
    else if (state.taabTab === 'seasons') renderTaabSeasons();
    else if (state.taabTab === 'participants') renderTaabParticipants();
    else if (state.taabTab === 'xiriiriye') renderTaabXiriiriye();
    else if (state.taabTab === 'perms') renderTaabPerms();
    else if (state.taabTab === 'audit') renderTaabAudit();
    else if (state.taabTab === 'notes') renderTaabNotes();
    else if (state.taabTab === 'trash') renderTaabTrash();
  }

  function renderTaabNotes() {
    var host = $('taabNotesPanel');
    if (!host) return;
    var notes = (window.School && School.listTaabuurNotes) ? School.listTaabuurNotes() : [];
    var rows = notes.map(function (n) {
      var when = '';
      try { when = new Date(n.createdAt).toLocaleString(); } catch (e) { when = String(n.createdAt || ''); }
      return '<tr>' +
        '<td>' + UI.esc(n.message) + '</td>' +
        '<td>' + UI.esc(when) + '</td>' +
        '<td>' + UI.esc(n.createdBy || 'admin') + '</td>' +
        '<td class="num"><button class="btn btn-sm btn-danger" type="button" data-del-note="' + UI.esc(n.id) + '">Delete</button></td>' +
        '</tr>';
    }).join('');
    host.innerHTML = '<div class="panel" style="margin-bottom:16px"><div class="panel-head">' +
      '<h4>Add note</h4><span class="hint">Published to every teacher’s Taabuur notes</span></div>' +
      '<div class="panel-body"><div class="toolbar">' +
      '<input class="input" id="taabNoteMsg" placeholder="Note message…" style="flex:1;min-width:240px">' +
      '<button class="btn btn-primary" type="button" data-add-note>Add note</button>' +
      '</div></div></div>' +
      '<div class="panel"><div class="panel-head"><h4>Notes (' + notes.length + ')</h4></div>' +
      '<div class="panel-body flush"><div class="table-wrap"><table class="data">' +
      '<thead><tr><th>Note</th><th>Created</th><th>By</th><th class="num">Action</th></tr></thead>' +
      '<tbody>' + (rows || '<tr><td colspan="4">No notes yet.</td></tr>') + '</tbody>' +
      '</table></div></div></div>';

    var addBtn = host.querySelector('[data-add-note]');
    if (addBtn) addBtn.addEventListener('click', function () {
      var msg = ($('taabNoteMsg') || {}).value || '';
      msg = String(msg).trim();
      if (!msg) { UI.toast('Write a note first.', true); return; }
      var res = School.addTaabuurNote ? School.addTaabuurNote(msg) : { ok: false, error: 'Not available' };
      if (!res.ok) { UI.toast(res.error, true); return; }
      UI.toast('Note published');
      renderTaabNotes();
    });
    host.querySelectorAll('[data-del-note]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var res = School.deleteTaabuurNote ? School.deleteTaabuurNote(btn.getAttribute('data-del-note')) : { ok: false, error: 'Not available' };
        if (!res.ok) { UI.toast(res.error, true); return; }
        UI.toast('Note deleted');
        renderTaabNotes();
      });
    });
  }

  /* ---------- round detail ---------- */
  function switchTaabTab(name) {
    state.taabTab = name;
    $('taabTabs').querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('is-active', t.getAttribute('data-ttab') === name);
    });
    taabSection.querySelectorAll('[data-tpanel]').forEach(function (panel) {
      panel.hidden = panel.getAttribute('data-tpanel') !== name;
    });
    renderTaabuur();
  }

  function saveWithReason(apply, title) {
    var res = apply('');
    if (res.ok) { UI.toast(res.message || 'Saved'); renderTaabuurRound(); return; }
    if (/reason/i.test(res.error)) {
      openModal(title || 'Reason required',
        '<div class="form-field"><label>Reason <span class="req">*</span></label>' +
        '<input class="input" name="reason" required placeholder="Why is this change needed?"></div>',
        function (fd) {
          var r = apply(String(fd.get('reason') || ''));
          if (!r.ok) { UI.toast(r.error, true); return; }
          UI.toast(r.message || 'Saved');
          closeModal();
          renderTaabuurRound();
        }, 'Save');
      return;
    }
    UI.toast(res.error, true);
  }

  function renderTaabuurRound() {
    var round = state.roundId ? Taabuur.getRound(state.roundId) : null;
    if (!round) { setView('taabuur'); return; }
    var season = Taabuur._read().seasons.filter(function (s) { return s.id === round.seasonId; })[0];
    $('trTitle').textContent = 'Round ' + round.roundNumber;
    $('trSub').innerHTML = UI.esc(season ? season.name : '') + ' · ' + roundBadge(round.status) +
      (round.date ? ' · ' + UI.esc(round.date) : '');

    var actions = [];
    if (round.status === 'draft') actions.push('<button class="btn btn-success" type="button" data-action="open-round">Open Round</button>');
    if (['open', 'inProgress', 'ready'].indexOf(round.status) !== -1) actions.push('<button class="btn" type="button" data-action="close-round">Close</button>');
    actions.push('<button class="btn" type="button" data-action="export-round">Export CSV</button>');
    if (session.role === 'admin') {
      actions.push('<button class="btn btn-danger" type="button" data-action="delete-round">🗑 Delete round</button>');
    }
    $('trActions').innerHTML = actions.join(' ');

    if (state.roundTab === 'setup') renderTrSetup(round);
    else if (state.roundTab === 'monitor') renderTrMonitor(round);
    else if (state.roundTab === 'final') renderTrFinal(round);
    else renderTrPublished(round);
  }

  function renderTrSetup(round) {
    var host = $('trSetup');
    var locked = ['inProgress', 'ready', 'reopened', 'published', 'archived'].indexOf(round.status) !== -1;
    var isAdmin = session.role === 'admin';
    var sumCrit = round.criteria.reduce(function (n, c) { return n + Number(c.points || 0); }, 0);
    var valid = Taabuur.validateRoundSetup(round) === null;

    var settingsForm = '';
    if (isAdmin) {
      settingsForm = '<div class="panel" style="margin-bottom:16px"><div class="panel-head">' +
        '<h4>Round settings</h4><span class="hint">' + (locked ? 'Locked — changes need a reason + audit' : 'Editable until data entry') + '</span></div>' +
        '<div class="panel-body"><div class="form-grid">' +
        '<div class="form-field"><label>Date</label><input class="input" type="date" id="trDate" value="' + UI.esc(round.date || '') + '"' + (round.status === 'published' || round.status === 'archived' ? ' disabled' : '') + '></div>' +
        '<div class="form-field"><label>Target time (minutes)</label><input class="input" type="number" min="1" id="trTarget" value="' + Math.round(round.settings.targetSeconds / 60) + '"' + (locked ? ' disabled' : '') + '></div>' +
        '<div class="form-field"><label>Overtime rate (pts/min)</label><input class="input" type="number" step="0.1" min="0" id="trOver" value="' + round.settings.overRate + '"' + (locked ? ' disabled' : '') + '></div>' +
        '<div class="form-field"><label>Undertime rate (pts/min)</label><input class="input" type="number" step="0.1" min="0" id="trUnder" value="' + round.settings.underRate + '"' + (locked ? ' disabled' : '') + '></div>' +
        '<div class="form-field"><label>Judge max</label><input class="input" type="number" min="1" id="trJudge" value="' + round.settings.judgeMax + '"' + (locked ? ' disabled' : '') + '></div>' +
        (locked ? '<div class="form-field full"><label>Reason for change <span class="req">*</span></label><input class="input" id="trReason" placeholder="Required when the round is locked"></div>' : '') +
        '</div></div></div>';
    }

    var criteriaHtml = isAdmin ? '<div class="panel" style="margin-bottom:16px"><div class="panel-head">' +
      '<h4>Criteria (' + round.criteria.length + ')</h4>' +
      '<span class="hint ' + (valid ? '' : 'hint-bad') + '">' +
      (valid ? '✓ ' + sumCrit + ' points · system total ' + round.settings.systemTotal + ' · round total ' + round.settings.roundTotal
             : UI.esc(Taabuur.validateRoundSetup(round))) + '</span></div>' +
      '<div class="panel-body"><div id="trCriteria">' + round.criteria.map(function (c, i) {
        return '<div class="crit-row" data-idx="' + i + '">' +
          '<input class="input" data-crit-label value="' + UI.esc(c.label) + '"' + (locked ? ' disabled' : '') + '>' +
          '<input class="input" type="number" min="1" data-crit-points value="' + c.points + '" style="max-width:90px"' + (locked ? ' disabled' : '') + '>' +
          '<span style="font-size:12px;color:var(--muted)">pts</span>' +
          (locked ? '' : '<button class="icon-button" type="button" data-action="del-criterion" title="Remove">✕</button>') +
          '</div>';
      }).join('') + '</div>' +
      (locked ? '' : '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<button class="btn btn-sm" type="button" data-action="add-criterion"' + (round.criteria.length >= 7 ? ' disabled' : '') + '>＋ Criterion</button>' +
        '<button class="btn btn-primary btn-sm" type="button" data-action="save-setup">Save setup</button></div>') +
      '</div></div>' : '';

    host.innerHTML = settingsForm + criteriaHtml;
  }

  function renderTrMonitor(round) {
    var host = $('trMonitor');
    var res = Taabuur.monitorRound(round.id);
    if (!res.ok) { host.innerHTML = emptyBox(res.error); return; }
    var fin = Taabuur.finalizationStatus(round.id);
    var isAdmin = session.role === 'admin';

    host.innerHTML = '<div class="panel"><div class="panel-head"><h4>Class monitoring</h4>' +
      '<span class="hint">Round ' + round.roundNumber + ' · ' + UI.esc(Taabuur._roundStatusLabel(round.status)) + '</span></div>' +
      '<div class="panel-body flush"><div class="table-wrap"><table class="data"><thead><tr>' +
      '<th>#</th><th>Class</th><th>Status</th><th>Student Marks</th><th>Class Marks</th><th>Students</th><th>Xiriiriye</th>' +
      '<th>Judge</th><th>Total</th><th>Blockers</th>' + (isAdmin ? '<th style="text-align:right">Admin</th>' : '') +
      '</tr></thead><tbody>' + res.classes.map(function (c, i) {
        var blockers = fin.ok ? fin.classes[i].blockers : [];
        return '<tr><td>' + (i + 1) + '</td><td><strong>' + UI.esc(c.name) + '</strong></td>' +
          '<td>' + classBadge(c.status) + '</td>' +
          '<td>' + markBadge(c.studentMarks) + '</td><td>' + markBadge(c.classMarks) + '</td>' +
          '<td>' + c.participants + '</td>' +
          '<td>' + (c.xiriiriye ? UI.esc(c.xiriiriye) +
            (c.xiriiriyeParticipated === true ? ' ✓' : c.xiriiriyeParticipated === false ? ' ✗' : ' ?') : '—') + '</td>' +
          '<td>' + (c.judgeMark == null ? '—' : c.judgeMark) + '</td>' +
          '<td>' + (c.classTotal == null ? '—' : c.classTotal) + '</td>' +
          '<td>' + (blockers.length
            ? '<span class="badge badge-amber">' + blockers.length + '</span> <span style="font-size:11.5px;color:var(--muted)">' + UI.esc(blockers[0]) + (blockers.length > 1 ? '…' : '') + '</span>'
            : '<span class="badge badge-green">Ready</span>') + '</td>' +
          (isAdmin ? '<td style="text-align:right;white-space:nowrap">' +
            (c.status === 'absent'
              ? '<button class="btn btn-sm" type="button" data-action="clear-absent" data-class="' + c.classId + '">Clear</button>'
              : '<button class="btn btn-sm btn-danger" type="button" data-action="mark-absent" data-class="' + c.classId + '">Mark Absent</button>') +
            '</td>' : '') +
          '</tr>';
      }).join('') + '</tbody></table></div></div></div>';
  }

  function renderTrFinal(round) {
    var host = $('trFinal');
    var st = Taabuur.finalizationStatus(round.id);
    if (!st.ok) { host.innerHTML = emptyBox(st.error); return; }
    var isAdmin = session.role === 'admin';

    if (round.status === 'published') {
      host.innerHTML = '<div class="panel"><div class="panel-body">' +
        '<div class="ok-banner">✓ Round is published. See the <strong>Result</strong> tab.</div></div></div>';
      return;
    }

    var blockersHtml = st.blockers.length
      ? '<div class="warn-banner"><strong>Cannot Final Submit yet:</strong><ul>' +
        st.blockers.map(function (b) { return '<li>' + UI.esc(b) + '</li>'; }).join('') + '</ul></div>'
      : '<div class="ok-banner">✓ All checks passed — ready to Final Submit.</div>';

    var xCount = st.classes.reduce(function (n, c) { return n + (c.xiriiriyeCount || 0); }, 0);

    var rankTable = '<div class="panel" style="margin-bottom:16px"><div class="panel-head"><h4>Live ranking</h4>' +
      '<span class="hint">Xiriiriyeyaasha ka qaybgalay: ' + xCount + '/4</span></div>' +
      '<div class="panel-body flush"><div class="table-wrap"><table class="data"><thead><tr>' +
      '<th>Rank</th><th>Class</th><th>Total</th><th>Judge</th><th>Time ded.</th><th>✖ criteria</th><th>Status</th>' +
      '</tr></thead><tbody>' + st.ranking.ranked.map(function (r) {
        var c = st.classes.filter(function (x) { return x.classId === r.classId; })[0];
        return '<tr><td>' + (r.medal || '') + ' ' + r.rank + '</td><td><strong>' + UI.esc(c.name) + '</strong></td>' +
          '<td>' + (c.classTotal == null ? '—' : c.classTotal) + '</td>' +
          '<td>' + (c.judgeMark == null ? '—' : c.judgeMark) + '</td>' +
          '<td>' + (Taabuur._getClassResult(Taabuur._read(), round.id, r.classId) || {}).timeDeduction + '</td>' +
          '<td>' + (Taabuur._getClassResult(Taabuur._read(), round.id, r.classId) || {}).failedCriteria + '</td>' +
          '<td>' + classBadge(c.status) + '</td></tr>';
      }).join('') + '</tbody></table></div></div></div>';

    /* tie */
    var tieHtml = '';
    if (st.tiePending) {
      if (!state.tieOrder || state.tieOrder.length !== 4) {
        state.tieOrder = st.ranking.ranked.map(function (r) { return r.classId; });
      }
      tieHtml = '<div class="panel" style="margin-bottom:16px"><div class="panel-head">' +
        '<h4>⚖ Unresolved tie</h4><span class="hint">Kala-horreynta ugu sarreeya ayaa marka hore kor</span></div>' +
        '<div class="panel-body"><div class="tie-order">' + state.tieOrder.map(function (id, i) {
          return '<div class="tie-item"><span class="tie-pos">' + (i + 1) + '</span>' +
            '<span>' + UI.esc(compName(id)) + '</span>' +
            '<span style="margin-left:auto;display:flex;gap:4px">' +
            '<button class="btn btn-sm" type="button" data-action="tie-up" data-idx="' + i + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button class="btn btn-sm" type="button" data-action="tie-down" data-idx="' + i + '"' + (i === 3 ? ' disabled' : '') + '>↓</button>' +
            '</span></div>';
        }).join('') + '</div>' +
        '<div class="toolbar" style="margin-top:10px">' +
        '<input class="input" id="tieReason" placeholder="Reason (required)" style="flex:1">' +
        '<button class="btn btn-primary" type="button" data-action="save-tie">Save order</button></div>' +
        '</div></div>';
    }

    /* best student candidates */
    var bs = st.bestStudent;
    var bsHtml = '<div class="panel" style="margin-bottom:16px"><div class="panel-head">' +
      '<h4>Best Student</h4><span class="hint">Ardayda Fiican (3) oo keliya — ' + st.goodStudents.length + ' musharrax</span></div>' +
      '<div class="panel-body">' + candidateList('bs', st.goodStudents, bs, st.canFinalize) + '</div></div>';

    var bx = st.bestXiriiriye;
    var bxHtml = '<div class="panel" style="margin-bottom:16px"><div class="panel-head">' +
      '<h4>Best Xiriiriye</h4><span class="hint">Xiriiriyeyaasha dhab ahaan ka qaybgalay — ' + st.xCandidates.length + ' musharrax</span></div>' +
      '<div class="panel-body">' + candidateList('bx', st.xCandidates, bx, st.canFinalize) + '</div></div>';

    var submitHtml = '';
    if (round.status !== 'published') {
      submitHtml = '<div class="panel"><div class="panel-body" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
        '<button class="btn btn-primary" type="button" data-action="final-submit"' +
        (!st.canFinalize || !st.ready ? ' disabled' : '') + '>🏁 Final Submit &amp; Publish</button>' +
        '<span class="hint">' + (!st.canFinalize ? 'You need the Add + Edit permissions to publish.'
          : !st.ready ? 'Resolve the blockers above first.' : 'This publishes the result immediately.') + '</span>' +
        '</div></div>';
    }

    host.innerHTML = blockersHtml + rankTable + tieHtml + bsHtml + bxHtml + submitHtml;
  }

  function candidateList(key, items, selected, enabled) {
    if (!items.length && !(selected && selected.noAward)) {
      return '<div class="empty-state" style="padding:20px"><strong>No candidates</strong>' +
        '<span>Record an explicit no-award decision.</span></div>';
    }
    var body = items.map(function (c) {
      var checked = selected && !selected.noAward && selected.studentId === c.studentId;
      return '<label class="cand-row"><input type="radio" name="' + key + '" value="' + c.studentId + '"' +
        (checked ? ' checked' : '') + (enabled ? '' : ' disabled') + '>' +
        '<span class="cand-name">' + UI.esc(c.name) + '</span>' +
        '<span class="badge badge-blue badge-plain">' + UI.esc(c.className) + '</span></label>';
    }).join('');
    var noAward = selected && selected.noAward;
    body += '<label class="cand-row cand-noaward"><input type="checkbox" data-noaward="' + key + '"' +
      (noAward ? ' checked' : '') + (enabled ? '' : ' disabled') + '>' +
      '<span>Wa la bixin (no award)</span></label>';
    if (noAward) {
      body += '<div class="form-field" style="margin-top:8px"><label>Reason <span class="req">*</span></label>' +
        '<input class="input" data-noaward-reason="' + key + '" value="' + UI.esc(selected.noAwardReason || '') + '"' +
        (enabled ? '' : ' disabled') + '></div>';
    }
    if (enabled) {
      body += '<div style="margin-top:10px"><button class="btn btn-primary btn-sm" type="button" data-action="save-best" data-key="' + key + '">Save decision</button></div>';
    }
    return body;
  }

  function renderTrPublished(round) {
    var host = $('trPublished');
    var pub = Taabuur.publicRoundResult(round.id);
    if (!pub) {
      host.innerHTML = '<div class="panel"><div class="panel-body">' +
        emptyBox('Not published yet', 'Results appear here after Final Submit.') + '</div></div>';
      return;
    }
    var isAdmin = session.role === 'admin';
    host.innerHTML = Taabuur.publishedResultHTML(pub, { header: false, compact: true }) +
      '<div class="toolbar" style="margin-top:14px">' +
      '<button class="btn" type="button" data-action="export-round">Export round CSV</button>' +
      '<button class="btn" type="button" data-action="export-participation">Export participation</button>' +
      (isAdmin && round.status === 'published'
        ? '<button class="btn btn-danger" type="button" data-action="reopen-round">↺ Reopen round</button>' : '') +
      '</div>' +
      (round.history && round.history.length
        ? '<div class="panel" style="margin-top:16px"><div class="panel-head"><h4>Publish history</h4></div>' +
          '<div class="panel-body"><ul class="taab-list">' + round.history.map(function (h) {
            return '<li>Published ' + UI.esc((h.publishedAt || '').slice(0, 16).replace('T', ' ')) +
              ' · reopened ' + UI.esc((h.reopenedAt || '').slice(0, 16).replace('T', ' ')) +
              ' — ' + UI.esc(h.reopenReason || '') + '</li>';
          }).join('') + '</ul></div></div>'
        : '');
    Taabuur.animatePublishedResult(host);
  }

  /* ---------- round actions ---------- */
  function readSetupForm() {
    var settings = null;
    if ($('trTarget')) {
      /* graceSeconds/timeCap/systemTotal/roundTotal are derived server-side — not admin inputs */
      settings = {
        targetSeconds: Math.max(1, Number($('trTarget').value) || 15) * 60,
        overRate: Number($('trOver').value),
        underRate: Number($('trUnder').value),
        judgeMax: Number($('trJudge').value)
      };
    }
    var criteria = [];
    var rows = $('trCriteria') ? $('trCriteria').querySelectorAll('.crit-row') : [];
    rows.forEach(function (row) {
      criteria.push({
        id: 'CR' + (criteria.length + 1),
        label: row.querySelector('[data-crit-label]').value,
        points: Number(row.querySelector('[data-crit-points]').value)
      });
    });
    return {
      date: $('trDate') ? $('trDate').value : undefined,
      settings: settings,
      criteria: criteria.length ? criteria : undefined,
      reason: $('trReason') ? $('trReason').value : ''
    };
  }

  taabSection.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');

    if (action === 'open-round') {
      openRoundDetail(btn.getAttribute('data-round'));
    } else if (action === 'goto-seasons') {
      switchTaabTab('seasons');
    } else if (action === 'goto-ta-participants') {
      switchTaabTab('participants');
    } else if (action === 'goto-ta-xiriiriye') {
      switchTaabTab('xiriiriye');
    } else if (action === 'new-season') {
      openModal('New Season',
        '<div class="form-grid">' +
        '<div class="form-field full"><label>Season name <span class="req">*</span></label>' +
        '<input class="input" name="name" required placeholder="e.g. Mawsimka 2026"></div>' +
        '<div class="form-field"><label>Rounds</label><input class="input" type="number" name="roundsPlanned" min="1" max="30" value="6"></div>' +
        '<div class="form-field"><label>Scoring rule</label><select class="select" name="scoringRule">' +
        '<option value="auto">Auto</option><option value="sum">Sum</option><option value="normalized">Normalized</option></select></div>' +
        '<div class="form-field"><label>Judge max</label><input class="input" type="number" name="judgeMax" value="5"></div>' +
        '<div class="form-field"><label>Target (min)</label><input class="input" type="number" name="targetMin" value="15"></div>' +
        '<div class="form-field"><label>Overtime rate</label><input class="input" type="number" step="0.1" name="overRate" value="1"></div>' +
        '<div class="form-field"><label>Undertime rate</label><input class="input" type="number" step="0.1" name="underRate" value="0.5"></div>' +
        '</div>',
        function (fd) {
          var res = Taabuur.createSeason({
            name: fd.get('name'),
            roundsPlanned: Number(fd.get('roundsPlanned')),
            scoringRule: fd.get('scoringRule'),
            settings: {
              judgeMax: Number(fd.get('judgeMax')),
              targetSeconds: Number(fd.get('targetMin')) * 60,
              overRate: Number(fd.get('overRate')), underRate: Number(fd.get('underRate'))
            }
          });
          if (!res.ok) return UI.toast(res.error, true);
          UI.toast('Season created with ' + fd.get('roundsPlanned') + ' rounds');
          closeModal();
          switchTaabTab('seasons');
        }, 'Create season');
    } else if (action === 'edit-season') {
      var season = Taabuur._read().seasons.filter(function (s) { return s.id === btn.getAttribute('data-season'); })[0];
      if (!season) return;
      openModal('Edit season',
        '<div class="form-grid">' +
        '<div class="form-field full"><label>Name</label><input class="input" name="name" value="' + UI.esc(season.name) + '"></div>' +
        '<div class="form-field"><label>Rounds planned</label><input class="input" type="number" name="roundsPlanned" min="1" max="30" value="' + season.roundsPlanned + '"></div>' +
        '<div class="form-field"><label>Scoring rule</label><select class="select" name="scoringRule">' +
        ['auto', 'sum', 'normalized'].map(function (r) {
          return '<option value="' + r + '"' + (season.scoringRule === r ? ' selected' : '') + '>' + r + '</option>';
        }).join('') + '</select></div></div>',
        function (fd) {
          var res = Taabuur.updateSeason(season.id, {
            name: fd.get('name'), roundsPlanned: Number(fd.get('roundsPlanned')), scoringRule: fd.get('scoringRule')
          });
          if (!res.ok) return UI.toast(res.error, true);
          UI.toast('Season updated');
          closeModal();
          renderTaabSeasons();
        }, 'Save');
    } else if (action === 'archive-season') {
      var sid = btn.getAttribute('data-season');
      openModal('Archive season',
        '<div class="form-field"><label>Reason <span class="req">*</span></label>' +
        '<input class="input" name="reason" required placeholder="Why archive?"></div>' +
        '<p class="form-hint">Archiving never deletes data — all rounds and results stay viewable.</p>',
        function (fd) {
          var res = Taabuur.archiveSeason(sid, String(fd.get('reason') || ''));
          if (!res.ok) return UI.toast(res.error, true);
          UI.toast('Season archived — data preserved');
          closeModal();
          renderTaabSeasons();
        }, 'Archive', true);
    } else if (action === 'delete-season') {
      var delSid = btn.getAttribute('data-season');
      var delSeason = Taabuur._read().seasons.filter(function (x) { return x.id === delSid; })[0];
      if (!delSeason) return;
      var delRoundCount = Taabuur._read().rounds.filter(function (r) { return r.seasonId === delSid; }).length;
      openModal('Delete season — ' + delSeason.name,
        '<p>Delete <strong>' + UI.esc(delSeason.name) + '</strong> and its <strong>' + delRoundCount +
        ' round(s)</strong> with all results?</p>' +
        '<div class="form-field"><label>Choice</label><select class="select" name="mode">' +
        '<option value="purge" selected>Delete forever — cannot be undone</option>' +
        '<option value="trash">Move to Recycle Bin — restorable later</option>' +
        '</select></div>' +
        '<p class="form-hint">Recycle Bin keeps a restorable copy until you choose “Delete forever” there.</p>',
        function (fd) {
          var mode = fd.get('mode') === 'trash' ? 'trash' : 'purge';
          var res = Taabuur.deleteSeason(delSid, mode);
          if (!res.ok) return UI.toast(res.error, true);
          closeModal();
          UI.toast(res.message || 'Season deleted');
          state.seasonSummaryId = null;
          renderTaabSeasons();
        }, 'Delete season');
    } else if (action === 'view-summary') {
      state.seasonSummaryId = btn.getAttribute('data-season');
      renderTaabSeasons();
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    } else if (action === 'export-season') {
      var r = Taabuur.exportSeasonCSV(btn.getAttribute('data-season'));
      if (!r.ok) UI.toast(r.error, true);
      else UI.toast('CSV downloaded');
    } else if (action === 'export-history') {
      var rh = Taabuur.exportStudentHistoryCSV();
      if (!rh.ok) UI.toast(rh.error, true);
      else UI.toast('CSV downloaded');
    } else if (action === 'export-audit') {
      var rau = Taabuur.exportAuditCSV();
      if (!rau.ok) UI.toast(rau.error, true);
      else UI.toast('CSV downloaded');
    } else if (action === 'save-perm') {
      var row = btn.closest('tr');
      var tid = btn.getAttribute('data-teacher');
      var classes = [];
      row.querySelectorAll('[data-perm-class]').forEach(function (cb) {
        if (cb.checked) classes.push(cb.getAttribute('data-perm-class'));
      });
      var roundsSel = row.querySelector('[data-perm-rounds]');
      var roundsVal = 'all';
      if (roundsSel && roundsSel.value === 'custom') {
        roundsVal = [];
        row.querySelectorAll('[data-perm-round]').forEach(function (cb) {
          if (cb.checked) roundsVal.push(cb.getAttribute('data-perm-round'));
        });
      }
      function permVal(name) {
        var cb = row.querySelector('[data-perm="' + name + '"]');
        return cb ? cb.checked : false;
      }
      var res = Taabuur.setTeacherPerms(tid, {
        view: permVal('view'), add: permVal('add'), edit: permVal('edit'),
        accessSeason: permVal('accessSeason'), ownClass: permVal('ownClass'),
        classes: classes, rounds: roundsVal
      });
      if (!res.ok) return UI.toast(res.error, true);
      UI.toast('Permissions saved for ' + (tName(tid) || tid));
    } else if (action === 'restore-round') {
      var rRestore = Taabuur.restoreRound(btn.getAttribute('data-trash'));
      if (!rRestore.ok) return UI.toast(rRestore.error, true);
      UI.toast(rRestore.message || 'Round restored with its results');
      renderTaabTrash();
    } else if (action === 'restore-season') {
      var rsSeason = Taabuur.restoreSeason(btn.getAttribute('data-trash'));
      if (!rsSeason.ok) return UI.toast(rsSeason.error, true);
      UI.toast(rsSeason.message || 'Season restored with its rounds');
      renderTaabTrash();
    } else if (action === 'purge-round') {
      var purgeId = btn.getAttribute('data-trash');
      var purgeList = Taabuur.listTrash();
      var purgeItem = (purgeList.ok ? purgeList.items : []).filter(function (x) { return x.trashId === purgeId; })[0];
      var purgeIsSeason = purgeItem && purgeItem.kind === 'season';
      openModal('Delete forever',
        '<p>This permanently removes the ' + (purgeIsSeason ? 'season and <strong>all of its rounds and results</strong>' : 'round and <strong>all of its results</strong>') +
        '. It <strong>cannot be restored</strong> afterwards.</p>' +
        '<p class="form-hint">Use this only for test data you no longer need.</p>',
        function () {
          var rPurge = Taabuur.purgeRound(purgeId);
          if (!rPurge.ok) return UI.toast(rPurge.error, true);
          closeModal();
          UI.toast(rPurge.message || 'Permanently deleted');
          renderTaabTrash();
        }, 'Delete forever');
    }
  });

  /* ---------- round detail actions ---------- */
  trSection.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-action]');
    if (!btn || !state.roundId) return;
    var action = btn.getAttribute('data-action');
    var roundId = state.roundId;

    if (action === 'save-setup') {
      var payload = readSetupForm();
      var res = Taabuur.updateRoundSetup(roundId, payload);
      if (!res.ok) return UI.toast(res.error, true);
      UI.toast('Round setup saved');
      renderTaabuurRound();
    } else if (action === 'add-criterion') {
      var box = $('trCriteria');
      if (!box || box.querySelectorAll('.crit-row').length >= 7) return;
      var idx = box.querySelectorAll('.crit-row').length + 1;
      var row = document.createElement('div');
      row.className = 'crit-row';
      row.innerHTML = '<input class="input" data-crit-label placeholder="Criterion ' + idx + '">' +
        '<input class="input" type="number" min="1" data-crit-points value="7" style="max-width:90px">' +
        '<span style="font-size:12px;color:var(--muted)">pts</span>' +
        '<button class="icon-button" type="button" data-action="del-criterion" title="Remove">✕</button>';
      box.appendChild(row);
      var addBtn = trSection.querySelector('[data-action="add-criterion"]');
      if (addBtn && box.querySelectorAll('.crit-row').length >= 7) addBtn.disabled = true;
    } else if (action === 'del-criterion') {
      var critBox = $('trCriteria');
      if (!critBox) return;
      if (critBox.querySelectorAll('.crit-row').length <= 3) return UI.toast('A round needs at least 3 criteria', true);
      btn.closest('.crit-row').remove();
      var addBtn2 = trSection.querySelector('[data-action="add-criterion"]');
      if (addBtn2) addBtn2.disabled = false;
    } else if (action === 'open-round') {
      var r1 = Taabuur.openRound(roundId);
      if (!r1.ok) return UI.toast(r1.error, true);
      UI.toast('Round opened');
      renderTaabuurRound();
    } else if (action === 'close-round') {
      var r2 = Taabuur.closeRound(roundId);
      if (!r2.ok) return UI.toast(r2.error, true);
      UI.toast('Round closed');
      renderTaabuurRound();
    } else if (action === 'mark-absent') {
      var cid = btn.getAttribute('data-class');
      openModal('Mark ' + compName(cid) + ' Absent',
        '<div class="form-field"><label>Reason (optional)</label><input class="input" name="reason"></div>' +
        '<p class="form-hint">Absent = total 0, no Judge Mark, no medal.</p>',
        function (fd) {
          var res = Taabuur.markAbsent(roundId, cid, String(fd.get('reason') || ''));
          if (!res.ok) return UI.toast(res.error, true);
          UI.toast('Class marked Absent');
          closeModal();
          renderTaabuurRound();
        }, 'Mark Absent');
    } else if (action === 'clear-absent') {
      var r5 = Taabuur.clearAbsent(roundId, btn.getAttribute('data-class'));
      if (!r5.ok) return UI.toast(r5.error, true);
      UI.toast('Absent cleared');
      renderTaabuurRound();
    } else if (action === 'tie-up' || action === 'tie-down') {
      var i = Number(btn.getAttribute('data-idx'));
      var j = action === 'tie-up' ? i - 1 : i + 1;
      if (j < 0 || j > 3) return;
      var arr = state.tieOrder;
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      renderTrFinal(Taabuur.getRound(roundId));
    } else if (action === 'save-tie') {
      var reason = ($('tieReason') && $('tieReason').value || '').trim();
      if (!reason) return UI.toast('A reason is required', true);
      var r6 = Taabuur.resolveTie(roundId, state.tieOrder, reason);
      if (!r6.ok) return UI.toast(r6.error, true);
      UI.toast('Tie order saved');
      state.tieOrder = null;
      renderTrFinal(Taabuur.getRound(roundId));
    } else if (action === 'save-best') {
      var key = btn.getAttribute('data-key');
      var noAwardCb = trSection.querySelector('[data-noaward="' + key + '"]');
      var payload2;
      if (noAwardCb && noAwardCb.checked) {
        var reasonInput = trSection.querySelector('[data-noaward-reason="' + key + '"]');
        payload2 = { noAward: true, reason: reasonInput ? reasonInput.value : '' };
      } else {
        var radio = trSection.querySelector('input[name="' + key + '"]:checked');
        if (!radio) return UI.toast('Select a candidate or record no-award', true);
        payload2 = { studentId: radio.value };
      }
      var r7 = key === 'bs'
        ? Taabuur.selectBestStudent(roundId, payload2)
        : Taabuur.selectBestXiriiriye(roundId, payload2);
      if (!r7.ok) return UI.toast(r7.error, true);
      UI.toast(r7.message || 'Decision saved');
      renderTrFinal(Taabuur.getRound(roundId));
    } else if (action === 'final-submit') {
      openModal('Final Submit &amp; Publish',
        '<p>This recalculates everything on the server, locks the round and <strong>publishes the result immediately</strong> (no separate approval step).</p>',
        function () {
          var res = Taabuur.finalSubmit(roundId);
          if (!res.ok) { UI.toast(res.error, true); return; }
          UI.toast('Round published 🎉');
          closeModal();
          state.roundTab = 'published';
          trSection.querySelectorAll('[data-rtab]').forEach(function (t) {
            t.classList.toggle('is-active', t.getAttribute('data-rtab') === 'published');
          });
          trSection.querySelectorAll('[data-rpanel]').forEach(function (panel) {
            panel.hidden = panel.getAttribute('data-rpanel') !== 'published';
          });
          renderTaabuurRound();
        }, 'Publish now');
    } else if (action === 'reopen-round') {
      openModal('Reopen round',
        '<div class="form-field"><label>Reason <span class="req">*</span></label>' +
        '<input class="input" name="reason" required placeholder="Why reopen?"></div>' +
        '<p class="form-hint">The previous published result is kept in history.</p>',
        function (fd) {
          var res = Taabuur.reopenRound(roundId, String(fd.get('reason') || ''));
          if (!res.ok) return UI.toast(res.error, true);
          UI.toast('Round reopened — previous result preserved');
          closeModal();
          state.roundTab = 'setup';
          trSection.querySelectorAll('[data-rtab]').forEach(function (t) {
            t.classList.toggle('is-active', t.getAttribute('data-rtab') === 'setup');
          });
          trSection.querySelectorAll('[data-rpanel]').forEach(function (panel) {
            panel.hidden = panel.getAttribute('data-rpanel') !== 'setup';
          });
          renderTaabuurRound();
        }, 'Reopen');
    } else if (action === 'delete-round') {
      var delRound = Taabuur.getRound(roundId);
      openModal('Delete round ' + (delRound ? delRound.roundNumber : ''),
        '<p>Delete Round ' + (delRound ? delRound.roundNumber : '') + ' and <strong>all of its results</strong>?</p>' +
        '<div class="form-field"><label>Choice</label><select class="select" name="mode">' +
        '<option value="purge" selected>Delete forever — cannot be undone</option>' +
        '<option value="trash">Move to Recycle Bin — restorable later</option>' +
        '</select></div>' +
        '<p class="form-hint">Recycle Bin keeps a restorable copy until you choose “Delete forever” there.</p>',
        function (fd) {
          var mode = fd.get('mode') === 'trash' ? 'trash' : 'purge';
          var res = Taabuur.deleteRound(roundId, mode);
          if (!res.ok) return UI.toast(res.error, true);
          closeModal();
          UI.toast(res.message || 'Round deleted');
          state.roundId = null;
          if (mode === 'trash') {
            state.taabTab = 'trash';
            setView('taabuur');
            switchTaabTab('trash');
          } else {
            setView('taabuur');
            switchTaabTab('overview');
          }
        }, 'Delete round');
    } else if (action === 'export-round') {
      var e1 = Taabuur.exportRoundCSV(roundId);
      if (!e1.ok) UI.toast(e1.error, true); else UI.toast('CSV downloaded');
    } else if (action === 'export-participation') {
      var e2 = Taabuur.exportParticipationCSV(roundId);
      if (!e2.ok) UI.toast(e2.error, true); else UI.toast('CSV downloaded');
    }
  });

  /* ================= profile ================= */
  var profileLoaded = false;
  var profileAvatar = '';

  function readAdminAccount() {
    try {
      var raw = localStorage.getItem('gallayr_school_db_v1');
      var db = raw ? JSON.parse(raw) : null;
      if (db && db.admin) {
        return {
          username: db.admin.username || '',
          name: db.admin.name || '',
          email: db.admin.email || '',
          phone: db.admin.phone || '',
          avatar: db.admin.avatar || ''
        };
      }
    } catch (e) { /* unreadable storage */ }
    return { username: '', name: '', email: '', phone: '', avatar: '' };
  }

  function paintProfileAvatar() {
    UI.paintAvatar($('profileAvatar'), profileAvatar);
  }

  function renderProfile() {
    var admin = readAdminAccount();
    if (!profileLoaded) {
      profileAvatar = admin.avatar;
      $('profUsername').value = admin.username;
      $('profName').value = admin.name;
      $('profEmail').value = admin.email;
      $('profPhone').value = admin.phone;
      profileLoaded = true;
    }
    paintProfileAvatar();
    var roleLine = $('profileRoleLine');
    if (roleLine) roleLine.textContent = 'Role: Administrator · Login: ' + (admin.username || 'admin');
  }

  var profileAvatarFile = $('profileAvatarFile');
  if (profileAvatarFile) {
    profileAvatarFile.addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { UI.toast('Choose an image file.', true); return; }
      var reader = new FileReader();
      reader.onload = function () {
        UI.openImageCrop(String(reader.result), function (cropped) {
          profileAvatar = cropped;
          paintProfileAvatar();
          UI.toast('Photo ready — press Save profile.');
        });
      };
      reader.onerror = function () { UI.toast('Could not read that file.', true); };
      reader.readAsDataURL(file);
      event.target.value = '';
    });
  }

  var profileForm = $('profileForm');
  if (profileForm) {
    profileForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var res = School.updateAdminProfile({
        username: $('profUsername').value,
        name: $('profName').value,
        email: $('profEmail').value,
        phone: $('profPhone').value,
        avatar: profileAvatar
      });
      if (!res.ok) { UI.toast(res.error, true); return; }
      profileLoaded = false;
      renderProfile();
      if (userName) userName.textContent = res.admin.name || 'Admin';
      UI.paintAvatar(document.getElementById('userAvatar'), res.admin.avatar);
      if (session) session.name = res.admin.name || session.name;
      UI.toast('Profile saved.');
    });
  }

  /* Live repaint when the profile (avatar/name) arrives from the cloud. */
  window.addEventListener('gallayr-profile', function () {
    var acc = readAdminAccount();
    var head = document.getElementById('userAvatar');
    if (head) UI.paintAvatar(head, acc.avatar);
    if (userName) userName.textContent = acc.name || 'Admin';
    if (profileLoaded) {
      profileAvatar = acc.avatar || '';
      paintProfileAvatar();
      var ids = ['profUsername', 'profName', 'profEmail', 'profPhone'];
      var vals = [acc.username, acc.name, acc.email, acc.phone];
      ids.forEach(function (id, i) {
        var el = $(id);
        if (el && document.activeElement !== el) el.value = vals[i];
      });
    }
  });

  var profilePasswordForm = $('profilePasswordForm');
  if (profilePasswordForm) {
    profilePasswordForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var newPass = $('profNewPass').value;
      if (newPass !== $('profConfirmPass').value) { UI.toast('New passwords do not match.', true); return; }
      var res = School.changeAdminPassword($('profOldPass').value, newPass);
      if (!res.ok) { UI.toast(res.error, true); return; }
      $('profOldPass').value = '';
      $('profNewPass').value = '';
      $('profConfirmPass').value = '';
      UI.toast('Password updated.');
    });
  }

  /* ================= render router ================= */
  function renderSubjects() {
    var host = $('subjectList');
    if (!host) return;
    var list = School.listSubjects();
    var count = $('subjectCount');
    if (count) count.textContent = list.length + ' subject(s) in the system';
    if (!list.length) {
      host.innerHTML = emptyBox('No subjects yet', 'Add the first subject above.');
      return;
    }
    var teachers = School.listTeachers({});
    host.innerHTML = '<div class="panel"><div class="panel-head"><h4>All subjects</h4>' +
      '<span class="hint">Shown when you create or edit a teacher</span></div>' +
      '<div class="panel-body flush"><div class="table-wrap"><table class="data"><thead><tr>' +
      '<th>#</th><th>Subject</th><th class="num">Teachers assigned</th><th>Actions</th>' +
      '</tr></thead><tbody>' + list.map(function (s, i) {
        var n = teachers.filter(function (t) { return (t.subjects || []).indexOf(s) !== -1; }).length;
        return '<tr><td>' + (i + 1) + '</td><td><strong>' + UI.esc(s) + '</strong></td>' +
          '<td class="num">' + n + '</td>' +
          '<td><button class="btn btn-sm btn-danger" type="button" data-subject-del="' + UI.esc(s) + '">Remove</button></td></tr>';
      }).join('') + '</tbody></table></div></div></div>';
  }

  $('subjectForm').addEventListener('submit', function (event) {
    event.preventDefault();
    var input = $('subjectName');
    var res = School.addSubject(input.value);
    if (!res.ok) { UI.toast(res.error, true); return; }
    input.value = '';
    UI.toast('Subject added: ' + res.subjects[res.subjects.length - 1]);
    renderSubjects();
  });

  $('subjectList').addEventListener('click', function (event) {
    var btn = event.target.closest('[data-subject-del]');
    if (!btn) return;
    var name = btn.getAttribute('data-subject-del');
    var teachers = School.listTeachers({});
    var used = teachers.filter(function (t) { return (t.subjects || []).indexOf(name) !== -1; }).length;
    openModal('Remove subject',
      '<p>Remove <strong>' + UI.esc(name) + '</strong> from the system’s subject list?</p>' +
      (used ? '<p class="form-hint">' + used + ' teacher(s) still have it — their existing records are kept.</p>' : ''),
      function () {
        var res = School.removeSubject(name);
        if (!res.ok) return UI.toast(res.error, true);
        closeModal();
        UI.toast('Subject removed: ' + name);
        renderSubjects();
      }, 'Remove');
  });

  function render() {
    var stats = School.stats();
    setNavCount('students', 0);
    setNavCount('pendingResults', stats.pendingResults);
    setNavCount('pendingAttendance', stats.pendingAttendance);

    if (state.view === 'overview') {
      renderOverview();
    } else if (state.view === 'students') {
      renderStudents();
      bindStudentActions();
    } else if (state.view === 'teachers') {
      renderTeachers();
      bindTeacherActions();
    } else if (state.view === 'subjects') {
      renderSubjects();
    } else if (state.view === 'results') {
      renderExams();
      bindExamActions();
      renderResults();
      bindResultActions();
    } else if (state.view === 'viewMarks') {
      renderViewMarks();
    } else if (state.view === 'attendance') {
      renderAttendance();
      bindAttendanceActions();
    } else if (state.view === 'taabuur') {
      renderTaabuur();
    } else if (state.view === 'taabuurRound') {
      renderTaabuurRound();
    } else if (state.view === 'theme') {
      renderTheme();
    } else if (state.view === 'settings') {
      renderSettings();
    } else if (state.view === 'profile') {
      renderProfile();
    }
  }

  function setNavCount(key, value) {
    var el = document.querySelector('[data-count="' + key + '"]');
    if (!el) return;
    if (value > 0) {
      el.hidden = false;
      el.textContent = value > 99 ? '99+' : String(value);
    } else {
      el.hidden = true;
    }
  }

  /* ================= boot ================= */
  window.addEventListener('hashchange', function () {
    var name = (window.location.hash || '').replace('#', '');
    var parts = name.split('/');
    var view = parts[0];
    var param = parts.slice(1).join('/');
    if (view === 'taabuurResult' && param) {
      openRoundDetail(param, 'published');
      return;
    }
    if (view === 'taabuurNotes') {
      setView('taabuur');
      switchTaabTab('notes');
      return;
    }
    if (titles[view] && view !== state.view) setView(view);
  });
  var initial = (window.location.hash || '').replace('#', '');
  var initialParts = initial.split('/');
  if (initialParts[0] === 'taabuurResult' && initialParts[1]) {
    openRoundDetail(initialParts.slice(1).join('/'), 'published');
  } else if (initialParts[0] === 'taabuurNotes') {
    setView('taabuur');
    switchTaabTab('notes');
  } else {
    setView(titles[initial] ? initial : 'overview');
  }
})();
