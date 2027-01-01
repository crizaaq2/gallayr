(function () {
  'use strict';

  var session = UI.requireRole('teacher', '/teacher-portal/login');
  if (!session) return;

  var teacher = School.getTeacher(session.id);
  if (!teacher) {
    School.clearSession();
    UI.redirect('/teacher-portal/login');
    return;
  }

  var state = {
    view: 'overview',
    myStudentSearch: '',
    myStudentClass: '',
    subTab: 'all',
    attendanceDraft: {},
    emRound: '',
    emClass: '',
    emTab: 'students',
    emSearch: '',
    emCrit: null,
    emTimesEdited: false,
    tieOrder: null,
    resultRound: '',
    trExam: '',
    trClass: '',
    trSubject: '',
    trSearch: '',
    vmClass: '',
    vmExam: '',
    vmSubject: '',
    vmStatus: '',
    modalSubmit: null
  };

  var PERM_LABELS = {
    enterResults: 'Inter results',
    markPresent: 'Mark present',
    markLate: 'Mark late',
    markAbsent: 'Mark absent',
    markSick: 'Mark sick'
  };

  function can(key) {
    return Boolean(teacher.permissions && teacher.permissions[key]);
  }
  function anyAttendancePerm() {
    return can('markPresent') || can('markLate') || can('markAbsent') || can('markSick');
  }

  /* ================= shell ================= */
  var titles = {
    overview: 'Overview',
    students: 'My Students',
    results: 'Enter Results',
    viewMarks: 'View Marks',
    attendance: 'Mark Attendance',
    submissions: 'My Submissions',
    taabuurHome: 'Taabuur',
    taabuurResult: 'Round Result',
    taabuurParticipants: 'Participants',
    taabuurSeason: 'Season',
    taabuurXiriiriye: 'Xiriiriye',
    taabuurNotes: 'Taabuur Notes',
    enterMarks: 'Enter Marks',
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
      var active = panel.getAttribute('data-view') === name;
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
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
    UI.redirect('/teacher-portal/login');
  });

  var topDate = document.getElementById('topDate');
  if (topDate) {
    topDate.textContent = new Date().toLocaleDateString('en-GB', {
      weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
    });
  }

  document.getElementById('userName').textContent = teacher.name;
  document.getElementById('userRole').textContent = teacher.subject;
  UI.paintAvatar(document.getElementById('userAvatar'), teacher.avatar);

  function $(id) { return document.getElementById(id); }

  function myStudents() {
    return School.listStudents({}).filter(function (s) {
      return teacher.classes.indexOf(s.className) !== -1;
    });
  }

  /* ================= overview ================= */
  function renderOverview() {
    var stats = School.teacherStats(teacher.id);
    var students = myStudents();

    $('welcomeName').textContent = 'Assalamu alaikum, ' + teacher.name;
    $('welcomeLine').textContent = teacher.subject + ' · ' + (teacher.classes.join(', ') || 'No classes assigned');
    $('wStudents').textContent = stats.students;
    $('wClasses').textContent = stats.classes;
    $('wPending').textContent = stats.resultsPending + stats.attendancePending;

    $('statStudents').textContent = stats.students;
    $('statResults').textContent = stats.resultsEntered;
    $('statResultsSub').textContent = stats.resultsApproved + ' approved · ' + stats.resultsPending + ' pending';
    $('statAttendance').textContent = stats.attendanceMarked;
    $('statAttendanceSub').textContent = stats.attendanceApproved + ' approved · ' + stats.attendancePending + ' pending';
    $('statPending').textContent = stats.resultsPending + stats.attendancePending;

    var granted = Object.keys(PERM_LABELS).filter(can);
    $('permPills').innerHTML = granted.length
      ? granted.map(function (k) { return '<span class="badge badge-green badge-plain">' + PERM_LABELS[k] + '</span>'; }).join('')
      : '<span class="badge badge-gray badge-plain">No permissions granted yet</span>';

    var denied = Object.keys(PERM_LABELS).filter(function (k) { return !can(k); });
    $('permNote').textContent = denied.length
      ? 'Missing: ' + denied.map(function (k) { return PERM_LABELS[k]; }).join(', ') + '. Everything you submit goes to the admin for approval.'
      : 'You have full submission rights. Everything you submit goes to the admin for approval.';

    if (!teacher.classes.length) {
      $('myClassesList').innerHTML = '<div class="empty-state"><strong>No classes assigned</strong><span>Ask the admin to assign classes to your account.</span></div>';
    } else {
      $('myClassesList').innerHTML = teacher.classes.map(function (cls) {
        var count = students.filter(function (s) { return s.className === cls; }).length;
        var latest = School.listAttendance({ className: cls, date: School.today() });
        var present = latest.filter(function (a) { return a.status === 'present'; }).length;
        return '<div class="kv">' +
          '<dt><strong style="color:var(--text)">' + UI.esc(cls) + '</strong><div style="font-size:11.5px;color:var(--muted)">' + count + ' students · ' + present + ' present today</div></dt>' +
          '<dd>' + (latest.length
            ? '<span class="badge badge-green">Marked today</span>'
            : '<span class="badge badge-amber">Not marked</span>') + '</dd>' +
          '</div>';
      }).join('');
    }
  }

  /* ================= my students ================= */
  function renderMyStudents() {
    var classSel = $('myStudentClass');
    if (classSel && classSel.options.length <= 1) {
      teacher.classes.forEach(function (c) {
        var opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        classSel.appendChild(opt);
      });
    }
    if (state.myStudentClass) classSel.value = state.myStudentClass;

    var q = state.myStudentSearch.toLowerCase();
    var rows = myStudents().filter(function (s) {
      if (state.myStudentClass && s.className !== state.myStudentClass) return false;
      if (q && (s.name + ' ' + s.id).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    $('myStudentLine').textContent = rows.length + ' students shown · ' + myStudents().length + ' in your classes.';
    $('myStudentsEmpty').hidden = rows.length > 0;

    $('myStudentsBody').innerHTML = rows.map(function (s, i) {
      var summary = School.attendanceSummary({ studentId: s.id });
      return '<tr>' +
        '<td class="muted">' + (i + 1) + '</td>' +
        '<td><div class="cell-main">' + UI.esc(s.name) + '</div><div class="cell-sub">' + UI.esc(s.parent ? s.parent.phone : '') + '</div></td>' +
        '<td class="muted">' + UI.esc(s.id) + '</td>' +
        '<td>' + UI.esc(s.className) + '</td>' +
        '<td>' + UI.esc(s.gender) + '</td>' +
        '<td><span class="badge badge-green badge-plain">' + summary.present + 'P</span> ' +
          '<span class="badge badge-red badge-plain">' + summary.absent + 'A</span> ' +
          '<span class="badge badge-amber badge-plain">' + summary.late + 'L</span> ' +
          '<span class="badge badge-violet badge-plain">' + summary.sick + 'S</span></td>' +
        '</tr>';
    }).join('');
  }

  $('myStudentSearch').addEventListener('input', function (e) {
    state.myStudentSearch = e.target.value;
    renderMyStudents();
  });
  $('myStudentClass').addEventListener('change', function (e) {
    state.myStudentClass = e.target.value;
    renderMyStudents();
  });

  /* ================= view marks ================= */
  function renderViewMarks() {
    var classSel = $('vmClass');
    var examSel = $('vmExam');
    var subjectSel = $('vmSubject');
    var statusSel = $('vmStatus');
    var host = $('vmHost');
    if (!classSel || !examSel || !subjectSel || !statusSel || !host) return;

    var classes = (teacher.classes || []).slice();
    var subjects = (teacher.subjects || []).slice();

    function setOptions(select, options) {
      select.innerHTML = options.map(function (option) {
        return '<option value="' + UI.esc(option.value) + '">' + UI.esc(option.label) + '</option>';
      }).join('');
    }
    function restore(select, key) {
      select.value = state[key];
      if (!select.value) state[key] = '';
    }

    setOptions(classSel, [{ value: '', label: 'All my classes' }].concat(classes.map(function (className) {
      return { value: className, label: className };
    })));
    setOptions(examSel, [{ value: '', label: 'All exams' }].concat(School.listExams().map(function (exam) {
      return { value: exam.id, label: exam.name + ' (max ' + exam.maxScore + ')' };
    })));
    setOptions(subjectSel, [{ value: '', label: 'All my subjects' }].concat(subjects.map(function (subject) {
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

    if (!classes.length || !subjects.length) {
      host.innerHTML = '<div class="empty-state"><strong>No classes or subjects assigned</strong>' +
        '<span>Ask the admin to assign your classes and subjects before viewing marks.</span></div>';
      return;
    }

    var analysis = School.analyzeMarks({
      className: state.vmClass,
      examId: state.vmExam,
      subject: state.vmSubject,
      status: state.vmStatus
    });
    host.innerHTML = UI.marksHTML(analysis, {
      title: 'My Subjects',
      scopeNote: 'Only your assigned subjects and classes.'
    });
  }

  $('vmForm').addEventListener('submit', function (event) {
    event.preventDefault();
    renderViewMarks();
  });
  ['vmClass', 'vmExam', 'vmSubject', 'vmStatus'].forEach(function (id) {
    $(id).addEventListener('change', function (event) {
      state[event.target.id] = event.target.value;
      renderViewMarks();
    });
  });

  /* ================= inter results roster ================= */
  function rosterExams() {
    return School.listExams({ status: 'open' });
  }

  function rosterExam() {
    if (!state.trExam) return null;
    var exams = rosterExams();
    for (var i = 0; i < exams.length; i++) {
      if (exams[i].id === state.trExam) return exams[i];
    }
    return null;
  }

  function ensureRosterControls() {
    var examSel = $('trExam');
    if (examSel) {
      var exams = rosterExams();
      examSel.innerHTML = exams.length
        ? exams.map(function (e) {
            return '<option value="' + UI.esc(e.id) + '">' + UI.esc(e.name) + ' (max ' + e.maxScore + ')</option>';
          }).join('')
        : '<option value="">No open exams — ask the administrator</option>';
      examSel.disabled = !exams.length;
      if (!exams.length) {
        state.trExam = '';
      } else {
        var found = exams.filter(function (e) { return e.id === state.trExam; })[0];
        if (!found) state.trExam = exams[0].id;
      }
      examSel.value = state.trExam;
    }

    var classSel = $('trClass');
    if (classSel) {
      classSel.innerHTML = teacher.classes.length
        ? teacher.classes.map(function (c) {
            return '<option value="' + UI.esc(c) + '">' + UI.esc(c) + '</option>';
          }).join('')
        : '<option value="">No classes assigned</option>';
      classSel.disabled = !teacher.classes.length;
      if (teacher.classes.indexOf(state.trClass) === -1) state.trClass = teacher.classes[0] || '';
      classSel.value = state.trClass;
    }

    var subjectSel = $('trSubject');
    if (subjectSel) {
      var subs = teacher.subjects || [];
      if (!subs.length) {
        subjectSel.disabled = true;
        subjectSel.innerHTML = '<option value="">No subjects assigned</option>';
        state.trSubject = '';
      } else if (subs.length === 1) {
        /* only one subject → pre-select it, no dropdown needed */
        subjectSel.disabled = true;
        subjectSel.innerHTML = '<option value="' + UI.esc(subs[0]) + '">' + UI.esc(subs[0]) + '</option>';
        subjectSel.value = subs[0];
        state.trSubject = subs[0];
      } else {
        subjectSel.disabled = false;
        subjectSel.innerHTML = subs.map(function (sub) {
          return '<option value="' + UI.esc(sub) + '">' + UI.esc(sub) + '</option>';
        }).join('');
        if (subs.indexOf(state.trSubject) === -1) state.trSubject = subs[0];
        subjectSel.value = state.trSubject;
      }
    }
  }

  function rosterGradeCell(value, max) {
    var raw = String(value == null ? '' : value).trim();
    var n = Number(raw);
    if (raw === '' || isNaN(n) || n < 0 || n > max) {
      return '<span style="font-size:13px;color:var(--muted)">—</span>';
    }
    return UI.gradeChip(School.gradeFor(School.pctFor(n, max)));
  }

  function updateRosterButtons() {
    var ready = Boolean(rosterExam() && state.trClass && state.trSubject) &&
      document.querySelectorAll('#trRosterBody tr').length > 0;
    var draftBtn = $('trSaveDraft');
    var submitBtn = $('trSubmit');
    if (draftBtn) draftBtn.disabled = !ready;
    if (submitBtn) submitBtn.disabled = !ready;
  }

  function renderRoster() {
    var body = $('trRosterBody');
    if (!body) return;
    var exam = rosterExam();
    var empty = $('trRosterEmpty');

    if (!exam || !state.trClass || !state.trSubject) {
      body.innerHTML = '';
      if (empty) {
        empty.hidden = false;
        empty.innerHTML = '<strong>Nothing selected</strong><span>Pick an exam, class and subject to load your students.</span>';
      }
      updateRosterButtons();
      return;
    }

    var q = state.trSearch.trim().toLowerCase();
    var students = School.listStudents({ className: state.trClass }).filter(function (s) {
      if (!q) return true;
      return (s.name + ' ' + s.id).toLowerCase().indexOf(q) !== -1;
    });

    var saved = {};
    School.listInterScores(exam.id, state.trClass, state.trSubject).forEach(function (entry) {
      saved[entry.studentId] = entry.score;
    });

    if (empty) empty.hidden = students.length > 0;
    body.innerHTML = students.map(function (s, i) {
      var stored = saved[s.id];
      var value = stored == null ? '' : stored;
      return '<tr>' +
        '<td class="muted">' + (i + 1) + '</td>' +
        '<td><div class="cell-main">' + UI.esc(s.name) + '</div></td>' +
        '<td class="muted">' + UI.esc(s.id) + '</td>' +
        '<td><input class="input" type="number" min="0" max="' + exam.maxScore + '" step="1" ' +
          'data-sid="' + UI.esc(s.id) + '" value="' + UI.esc(value) + '" style="width:100%;max-width:110px"></td>' +
        '<td data-grade-for="' + UI.esc(s.id) + '">' + rosterGradeCell(value, exam.maxScore) + '</td>' +
        '</tr>';
    }).join('');
    updateRosterButtons();
  }

  function saveRoster(submit) {
    if (!can('enterResults')) { UI.toast('You do not have permission to enter results.', true); return; }
    var exam = rosterExam();
    if (!exam || !state.trClass || !state.trSubject) {
      UI.toast('Pick an exam, class and subject first.', true);
      return;
    }
    var entries = [];
    document.querySelectorAll('#trRosterBody [data-sid]').forEach(function (input) {
      entries.push({ studentId: input.getAttribute('data-sid'), score: input.value });
    });
    if (!entries.length) { UI.toast('No students in this roster.', true); return; }

    var res = School.saveInterRoster({
      examId: exam.id,
      className: state.trClass,
      subject: state.trSubject,
      entries: entries,
      submit: Boolean(submit)
    });
    if (!res.ok) { UI.toast(res.error, true); return; }
    UI.toast(submit ? 'Submitted to admin for approval' : 'Draft saved — nothing is lost');
    render();
  }

  function renderResultsSection() {
    var locked = !can('enterResults');
    $('resultsLocked').hidden = !locked;
    $('resultsSection').hidden = locked;
    if (locked) return;

    ensureRosterControls();
    renderRoster();

    var rows = School.listResults({ enteredBy: teacher.id })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; })
      .slice(0, 8);

    $('myResultsEmpty').hidden = rows.length > 0;
    $('myResultsBody').innerHTML = rows.map(function (r, i) {
      var s = School.getStudent(r.studentId);
      return '<tr>' +
        '<td class="muted">' + (i + 1) + '</td>' +
        '<td><div class="cell-main">' + UI.esc(s ? s.name : r.studentId) + '</div><div class="cell-sub">' + UI.esc(s ? s.className : '') + '</div></td>' +
        '<td>' + UI.esc(r.subject) + '<div class="cell-sub">' + UI.esc(School.resultLabel(r)) + '</div></td>' +
        '<td class="num">' + r.score + '/' + (r.maxScore || 100) + ' ' + UI.gradeChip(r.grade) + '</td>' +
        '<td>' + UI.statusBadge(r.status) + '</td>' +
        '</tr>';
    }).join('');
  }

  function bindRoster(id, eventName, handler) {
    var el = document.getElementById(id);
    if (el) el.addEventListener(eventName, handler);
  }

  bindRoster('trExam', 'change', function (event) {
    state.trExam = event.target.value;
    renderRoster();
  });
  bindRoster('trClass', 'change', function (event) {
    state.trClass = event.target.value;
    renderRoster();
  });
  bindRoster('trSubject', 'change', function (event) {
    state.trSubject = event.target.value;
    renderRoster();
  });
  bindRoster('trRosterSearch', 'input', function (event) {
    state.trSearch = event.target.value;
    renderRoster();
  });
  bindRoster('trSaveDraft', 'click', function () { saveRoster(false); });
  bindRoster('trSubmit', 'click', function () { saveRoster(true); });

  var rosterBody = document.getElementById('trRosterBody');
  if (rosterBody) {
    rosterBody.addEventListener('input', function (event) {
      var input = event.target;
      if (!input.getAttribute) return;
      var sid = input.getAttribute('data-sid');
      if (!sid) return;
      var exam = rosterExam();
      var max = exam ? Number(exam.maxScore) : 100;
      var cell = rosterBody.querySelector('[data-grade-for="' + sid + '"]');
      if (cell) cell.innerHTML = rosterGradeCell(input.value, max);
    });
  }

  /* ================= mark attendance ================= */
  var STATUS_KEYS = [
    { key: 'present', label: 'Present', perm: 'markPresent' },
    { key: 'absent', label: 'Absent', perm: 'markAbsent' },
    { key: 'late', label: 'Late', perm: 'markLate' },
    { key: 'sick', label: 'Sick', perm: 'markSick' }
  ];

  function renderAttendanceSection() {
    var locked = !anyAttendancePerm();
    $('attendanceLocked').hidden = !locked;
    $('attendanceSection').hidden = locked;
    if (locked) return;

    var classSel = $('taClass');
    if (classSel && !classSel.options.length) {
      classSel.innerHTML = teacher.classes.map(function (c) {
        return '<option value="' + UI.esc(c) + '">' + UI.esc(c) + '</option>';
      }).join('');
    }
    var dateInput = $('taDate');
    if (dateInput && !dateInput.value) dateInput.value = School.today();

    renderAttendanceList();
  }

  function renderAttendanceList() {
    var classSel = $('taClass');
    var dateInput = $('taDate');
    if (!classSel || !dateInput) return;

    var className = classSel.value;
    var date = dateInput.value || School.today();
    var students = School.listStudents({ className: className });

    $('taEmpty').hidden = students.length > 0;

    // seed draft from existing records for that date
    var existing = School.listAttendance({ className: className, date: date });
    var existingMap = {};
    existing.forEach(function (a) { existingMap[a.studentId] = a.status; });

    var draftKey = className + '|' + date;
    if (!state.attendanceDraft[draftKey]) {
      state.attendanceDraft[draftKey] = {};
      students.forEach(function (s) {
        if (existingMap[s.id]) state.attendanceDraft[draftKey][s.id] = existingMap[s.id];
      });
    }
    var draft = state.attendanceDraft[draftKey];

    $('taList').innerHTML = students.map(function (s) {
      var current = draft[s.id] || '';
      var buttons = STATUS_KEYS.map(function (st) {
        var allowed = can(st.perm);
        var on = current === st.key ? ' on' : '';
        return '<button type="button" class="s-' + st.key + on + '" data-att-student="' + s.id + '" data-att-status="' + st.key + '"' +
          (allowed ? '' : ' disabled title="Not permitted for your account"') + '>' + st.label + '</button>';
      }).join('');
      return '<div class="attend-row">' +
        '<div class="attend-who"><strong>' + UI.esc(s.name) + '</strong><span>' + UI.esc(s.id) + ' · ' + UI.esc(s.className) + '</span></div>' +
        '<div class="status-pick">' + buttons + '</div>' +
        '</div>';
    }).join('');

    document.querySelectorAll('[data-att-student]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var sid = btn.getAttribute('data-att-student');
        var status = btn.getAttribute('data-att-status');
        var perm = STATUS_KEYS.filter(function (x) { return x.key === status; })[0].perm;
        if (!can(perm)) { UI.toast('You cannot mark ' + status + '.', true); return; }
        draft[sid] = status;
        renderAttendanceList();
      });
    });

    updateTaSummary();
  }

  function updateTaSummary() {
    var classSel = $('taClass');
    var dateInput = $('taDate');
    if (!classSel || !dateInput) return;
    var draft = state.attendanceDraft[classSel.value + '|' + dateInput.value] || {};
    var counts = { present: 0, absent: 0, late: 0, sick: 0 };
    Object.keys(draft).forEach(function (k) { counts[draft[k]]++; });
    $('taSummary').textContent =
      counts.present + ' present · ' + counts.absent + ' absent · ' + counts.late + ' late · ' + counts.sick + ' sick';
  }

  var taClass = document.getElementById('taClass');
  var taDate = document.getElementById('taDate');
  if (taClass) taClass.addEventListener('change', renderAttendanceList);
  if (taDate) taDate.addEventListener('change', renderAttendanceList);

  var allPresentBtn = document.getElementById('taAllPresent');
  if (allPresentBtn) {
    allPresentBtn.addEventListener('click', function () {
      if (!can('markPresent')) { UI.toast('You cannot mark present.', true); return; }
      var classSel = $('taClass');
      var dateInput = $('taDate');
      var key = classSel.value + '|' + dateInput.value;
      if (!state.attendanceDraft[key]) state.attendanceDraft[key] = {};
      School.listStudents({ className: classSel.value }).forEach(function (s) {
        state.attendanceDraft[key][s.id] = 'present';
      });
      renderAttendanceList();
    });
  }

  var clearBtn = document.getElementById('taClear');
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      var key = $('taClass').value + '|' + $('taDate').value;
      state.attendanceDraft[key] = {};
      renderAttendanceList();
    });
  }

  var taSubmit = document.getElementById('taSubmit');
  if (taSubmit) {
    taSubmit.addEventListener('click', function () {
      if (!anyAttendancePerm()) { UI.toast('You do not have attendance permission.', true); return; }
      var classSel = $('taClass');
      var dateInput = $('taDate');
      var key = classSel.value + '|' + dateInput.value;
      var draft = state.attendanceDraft[key] || {};
      var records = [];
      var blocked = 0;
      Object.keys(draft).forEach(function (sid) {
        var status = draft[sid];
        var perm = STATUS_KEYS.filter(function (x) { return x.key === status; })[0];
        if (!perm || !can(perm.perm)) { blocked++; return; }
        records.push({ studentId: sid, date: dateInput.value, status: status });
      });
      if (!records.length) { UI.toast('Set a status for at least one student.', true); return; }
      School.markAttendance(records, teacher.id);
      UI.toast(records.length + ' submitted for approval' + (blocked ? ' (' + blocked + ' skipped)' : '') + '.');
      delete state.attendanceDraft[key];
      render();
    });
  }

  /* ================= submissions ================= */
  function renderSubmissions() {
    var results = School.listResults({ enteredBy: teacher.id }).map(function (r) {
      var s = School.getStudent(r.studentId);
      return {
        kind: 'results',
        detail: (s ? s.name : r.studentId) + ' · ' + r.subject + ' · ' + r.score + '/' + (r.maxScore || 100) + ' · ' + School.resultLabel(r),
        sub: School.resultLabel(r) + ' ' + r.year,
        date: r.date,
        status: r.status
      };
    });
    var attendance = School.listAttendance({ markedBy: teacher.id }).map(function (a) {
      var s = School.getStudent(a.studentId);
      return {
        kind: 'attendance',
        detail: (s ? s.name : a.studentId) + ' · ' + a.status.charAt(0).toUpperCase() + a.status.slice(1),
        sub: s ? s.className : '',
        date: a.date,
        status: a.approval
      };
    });

    var all = results.concat(attendance).sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });

    var pending = all.filter(function (x) { return x.status === 'pending'; }).length;
    var approved = all.filter(function (x) { return x.status === 'approved'; }).length;
    var rejected = all.filter(function (x) { return x.status === 'rejected'; }).length;
    $('subPending').textContent = pending;
    $('subApproved').textContent = approved;
    $('subRejected').textContent = rejected;

    var rows = all.filter(function (x) {
      if (state.subTab === 'all') return true;
      return x.kind === state.subTab;
    });

    $('submissionsEmpty').hidden = rows.length > 0;
    $('submissionsBody').innerHTML = rows.slice(0, 60).map(function (x, i) {
      return '<tr>' +
        '<td class="muted">' + (i + 1) + '</td>' +
        '<td>' + (x.kind === 'results'
          ? '<span class="badge badge-blue badge-plain">Result</span>'
          : '<span class="badge badge-violet badge-plain">Attendance</span>') + '</td>' +
        '<td><div class="cell-main">' + UI.esc(x.detail) + '</div><div class="cell-sub">' + UI.esc(x.sub) + '</div></td>' +
        '<td class="muted">' + UI.formatDate(x.date) + '</td>' +
        '<td>' + UI.statusBadge(x.status) + '</td>' +
        '</tr>';
    }).join('');
  }

  document.querySelectorAll('[data-sub-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.subTab = btn.getAttribute('data-sub-tab');
      document.querySelectorAll('[data-sub-tab]').forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      renderSubmissions();
    });
  });

  /* ================= taabuur ================= */
  var overlay = document.getElementById('modalOverlay');
  var modalForm = document.getElementById('modalForm');
  var modalTitle = document.getElementById('modalTitle');
  var modalBody = document.getElementById('modalBody');
  var modalSubmitBtn = document.getElementById('modalSubmit');
  var modalFoot = document.getElementById('modalFoot');

  function openModal(title, bodyHTML, onSubmit, submitLabel) {
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHTML;
    modalSubmitBtn.textContent = submitLabel || 'Save';
    modalSubmitBtn.onclick = null;
    modalSubmitBtn.classList.remove('btn-danger');
    modalSubmitBtn.classList.add('btn-primary');
    modalFoot.hidden = false;
    state.modalSubmit = onSubmit;
    overlay.hidden = false;
    var first = modalBody.querySelector('input, select, textarea');
    if (first) window.setTimeout(function () { first.focus(); }, 60);
  }

  function openInfoModal(title, bodyHTML) {
    openModal(title, bodyHTML, null, 'Close');
    modalSubmitBtn.onclick = function (event) {
      event.preventDefault();
      closeModal();
    };
  }

  function closeModal() {
    overlay.hidden = true;
    modalBody.innerHTML = '';
    state.modalSubmit = null;
    modalSubmitBtn.onclick = null;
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

  function tesc(v) { return UI.esc(v == null ? '' : String(v)); }

  function roundBadge(status) {
    var cls = { draft: 'badge-gray', open: 'badge-blue', inProgress: 'badge-blue',
      ready: 'badge-violet', published: 'badge-green', reopened: 'badge-amber', archived: 'badge-gray' }[status] || 'badge-gray';
    return '<span class="badge ' + cls + '">' + tesc(Taabuur._roundStatusLabel(status)) + '</span>';
  }

  function classBadge(status) {
    var cls = { notStarted: 'badge-gray', inProgress: 'badge-blue', submitted: 'badge-green', absent: 'badge-red' }[status] || 'badge-gray';
    return '<span class="badge ' + cls + '">' + tesc(Taabuur._classStatusLabel(status)) + '</span>';
  }

  function markBadge(v) {
    if (v === 'submitted') return '<span class="badge badge-green">Submitted</span>';
    if (v === 'reopened') return '<span class="badge badge-amber">Reopened</span>';
    return '<span class="badge badge-gray">Draft</span>';
  }

  function handleRes(res, okMsg) {
    if (res && res.ok) {
      UI.toast(okMsg || res.message || 'Saved');
      return true;
    }
    UI.toast((res && res.error) || 'Something went wrong', true);
    return false;
  }

  /* run fn(reason); if the API demands a reason, collect it in a modal and retry.
     afterOk runs on EITHER success path — otherwise Submit-after-reason never fires */
  function saveWithReason(fn, okMsg, afterOk) {
    var res;
    try { res = fn(undefined); } catch (err) { UI.toast(String(err && err.message || err), true); return false; }
    if (res && res.ok) {
      UI.toast(okMsg || res.message || 'Saved');
      renderEnterMarks();
      if (afterOk) afterOk();
      return true;
    }
    if (res && /reason/i.test(res.error || '')) {
      openModal('Reason required',
        '<div class="form-field"><label>Reason <span class="req">*</span></label>' +
        '<textarea class="input" name="reason" rows="3" required placeholder="Why is this change needed?"></textarea></div>',
        function (fd) {
          var reason = String(fd.get('reason') || '').trim();
          if (!reason) return;
          closeModal();
          var res2;
          try { res2 = fn(reason); } catch (err) { UI.toast(String(err && err.message || err), true); return; }
          if (res2 && res2.ok) {
            UI.toast(okMsg || res2.message || 'Saved');
            renderEnterMarks();
            if (afterOk) afterOk();
          } else {
            UI.toast((res2 && res2.error) || 'Save failed', true);
          }
        }, 'Save');
      return false;
    }
    UI.toast((res && res.error) || 'Save failed', true);
    return false;
  }

  function entryRounds() {
    return Taabuur.roundsForTeacher(teacher.id).filter(function (r) {
      return ['open', 'inProgress', 'ready', 'reopened'].indexOf(r.status) !== -1;
    });
  }

  function emEnsureSel() {
    var rounds = entryRounds();
    var found = rounds.filter(function (r) { return r.id === state.emRound; })[0];
    if (!found) state.emRound = rounds.length ? rounds[0].id : '';
    var classes = Taabuur._allowedClasses(teacher.id);
    if (classes.indexOf(state.emClass) === -1) state.emClass = classes.length ? classes[0] : '';
    if (!state.emRound) state.emClass = '';
  }

  function emEnsureCrit() {
    if (state.emCrit) return;
    state.emCrit = {};
    var round = state.emRound ? Taabuur.getRound(state.emRound) : null;
    if (!round) return;
    var db = Taabuur._read();
    round.criteria.forEach(function (c) {
      var found = db.criteriaResults.filter(function (x) {
        return x.roundId === state.emRound && x.classId === state.emClass && x.criterionId === c.id;
      })[0];
      state.emCrit[c.id] = found ? found.result : 'pending';
    });
  }

  function toInput(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function fromInput(v) {
    if (!v) return null;
    var d = new Date(v);
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  }

  function emClassPayload() {
    var p = { roundId: state.emRound, classId: state.emClass };
    var s = fromInput($('emStartInput').value);
    var e = fromInput($('emEndInput').value);
    if (s) p.startAt = s;
    if (e) p.endAt = e;
    var j = $('emJudgeSel').value;
    if (j !== '') p.judgeMark = Number(j);
    var round = Taabuur.getRound(state.emRound);
    if (round) {
      emEnsureCrit();
      p.criteriaResults = round.criteria.map(function (c) {
        return { criterionId: c.id, result: state.emCrit[c.id] || 'pending' };
      });
    }
    return p;
  }

  function emPreviewHTML() {
    var p = Taabuur.previewClassScore(state.emRound, state.emClass);
    if (!p) return '<span class="form-hint">No data yet</span>';
    var elapsed = p.elapsedSeconds == null ? '—' : (p.elapsedSeconds + 's');
    return '<span style="font-weight:700;font-size:15px;color:var(--primary)">' + tesc(p.classTotal) + '</span>' +
      ' <span class="form-hint">(system ' + tesc(p.systemScore) +
      ' · criteria −' + tesc(p.criteriaDeduction) +
      ' · time −' + tesc(p.timeDeduction) +
      ' · ' + tesc(elapsed) + ')</span>';
  }

  /* ---------- Taabuur home ---------- */
  function renderTaabuurHome() {
    var perms = Taabuur._permsFor(teacher.id);
    $('taabHomePerms').innerHTML = [
      ['view', 'View'], ['add', 'Add'], ['edit', 'Edit'], ['accessSeason', 'Access Season']
    ].map(function (pair) {
      var on = perms[pair[0]];
      return '<span class="chip-check' + (on ? ' is-active' : '') + '">' +
        (on ? '✔ ' : '✘ ') + pair[1] + '</span>';
    }).join('') +
      '<span class="chip-check">Classes: ' + (perms.classes.length || 'own') + '</span>' +
      '<span class="chip-check">Rounds: ' + (perms.rounds === 'all' ? 'all' : perms.rounds.length) + '</span>';

    var rounds = Taabuur.roundsForTeacher(teacher.id);
    var canEnter = perms.add; /* view-only sees status, never "Enter marks" (Saxitaan #4) */
    var season = Taabuur.activeSeason();
    $('taabSeasonName').textContent = season ? season.name : 'No active season';
    $('taabSeasonMeta').textContent = season
      ? (season.roundsPlanned + ' rounds planned · ' + (season.status === 'active' ? 'Active' : season.status))
      : 'Ask the admin to create a season';

    /* Taabuur dashboard stat cards */
    var tDash = Taabuur.teacherDashboard ? Taabuur.teacherDashboard(teacher.id) : null;
    if (tDash && tDash.ok && tDash.seasons.length) {
      var sea = tDash.seasons[0];
      $('tahSeason').textContent = sea.name;
      $('tahParticipants').textContent = sea.participantCount;
      $('tahParticipantsSub').textContent = sea.participantCount + ' unique students';
      $('tahXiriiriye').textContent = sea.xConfirmed + ' / ' + sea.xDesignated;
    } else {
      $('tahSeason').textContent = '—';
      $('tahParticipants').textContent = '0';
      $('tahParticipantsSub').textContent = 'no active season';
      $('tahXiriiriye').textContent = '0 / 0';
    }
    var noteCount = (window.School && School.listTaabuurNotes ? School.listTaabuurNotes().length : 0);
    var tn = $('tahNotes'); if (tn) tn.textContent = noteCount;
    var box = $('taabHomeRounds');
    $('taabHomeRoundsEmpty').hidden = rounds.length > 0;
    box.innerHTML = rounds.map(function (r) {
      var published = r.status === 'published';
      var entry = ['open', 'inProgress', 'ready', 'reopened'].indexOf(r.status) !== -1;
      var enterable = entry && canEnter;
      var action = published ? 'data-ta-result="' + tesc(r.id) + '"'
        : (enterable ? 'data-ta-enter="' + tesc(r.id) + '"' : '');
      return '<button class="round-card" type="button" ' + action + '>' +
        '<div class="round-card-top"><strong>Round ' + tesc(r.roundNumber) + '</strong>' + roundBadge(r.status) + '</div>' +
        '<div class="round-card-meta">' + tesc(r.date || '') + '</div>' +
        '<div class="round-card-meta">' + (published ? 'View published result' :
          (enterable ? 'Enter marks →' : (entry ? 'View status only' : 'Waiting for admin'))) + '</div>' +
        '</button>';
    }).join('');

    /* season result card (shown when all planned rounds are published) */
    var seasonCta = $('taabHomeSeasonCta');
    var seasonBox = $('taabHomeSeasonResult');
    var allPublished = season && rounds.length > 0 && rounds.every(function (r) { return r.status === 'published'; });
    if (!seasonBox) {
      /* element was removed by an older render; skip safely */
    } else if (season && allPublished) {
      var sum = Taabuur.seasonSummary(season.id);
      seasonCta.hidden = false;
      seasonBox.setAttribute('data-ta-season', '1');
      seasonBox.hidden = true;
      if (sum.ok) {
        seasonBox.innerHTML = Taabuur.seasonResultHTML(sum);
      } else {
        seasonBox.innerHTML = '<div class="warn-banner">Season summary unavailable.</div>';
      }
    } else {
      seasonCta.hidden = true;
      seasonBox.hidden = true;
      seasonBox.innerHTML = '';
      seasonBox.removeAttribute('data-ta-season');
    }
  }

  function renderTaabResult() {
    var result = state.resultRound ? Taabuur.publicRoundResult(state.resultRound) : null;
    if (!result) { setView('taabuurHome'); return; }
    var round = Taabuur.getRound(state.resultRound);
    $('taabResultHeading').textContent = 'Round ' + result.roundNumber + ' — published result';
    $('taabResultSub').textContent = (result.seasonName ? result.seasonName + ' · ' : '') + (result.date || '') +
      (result.publishedAt ? ' · Published' : '');
    var s = result.settings || {};
    var info = [
      ['Target time', Math.round(Number(s.targetSeconds || 0) / 60) + ' min'],
      ['Judge max', String(s.judgeMax != null ? s.judgeMax : '—')]
    ];
    (round && round.criteria ? round.criteria : []).forEach(function (c) {
      info.push([c.label, c.points + ' pts']);
    });
    $('taabResultInfo').innerHTML = info.map(function (pair) {
      return '<span class="chip-check is-active"><strong>' + tesc(pair[0]) + ':</strong> ' + tesc(pair[1]) + '</span>';
    }).join('');
    $('taabResult').innerHTML = Taabuur.publishedResultHTML(result, {});
    Taabuur.animatePublishedResult($('taabResult'));
  }

  /* ---------- taabuur participants (full list, no pagination) ---------- */

  function renderTaabuurParticipants() {
    var tDash = Taabuur.teacherDashboard ? Taabuur.teacherDashboard(teacher.id) : null;
    var list = (tDash && tDash.ok && tDash.seasons.length) ? tDash.seasons[0].participants : [];
    var total = list.length;

    $('taabParticipantsHeading').textContent = 'Taabuur Participants';
    $('taabParticipantsSub').textContent = total + ' unique students participated in Taabuur rounds this season';
    $('taabParticipantsMeta').textContent = total + ' student' + (total !== 1 ? 's' : '');

    var body = $('taabParticipantsBody');
    if (!total) {
      body.innerHTML = '<tr><td colspan="6">No participants yet.</td></tr>';
    } else {
      body.innerHTML = list.map(function (p, i) {
        return '<tr>' +
          '<td>' + (i + 1) + '</td>' +
          '<td><strong>' + tesc(p.name) + '</strong></td>' +
          '<td>' + tesc(p.className) + '</td>' +
          '<td>' + (p.rounds ? p.rounds.join(', ') : '—') + '</td>' +
          '<td class="num">' + p.count + '</td>' +
          '<td class="num">' + (p.repeats || 0) + '</td>' +
          '</tr>';
      }).join('');
    }
  }

  /* ---------- taabuur season page ---------- */
  function renderTaabSeason() {
    var season = Taabuur.activeSeason();
    var db = Taabuur._read();
    var box = $('taabSeasonPageBody');
    var canManage = !!Taabuur._permsFor(teacher.id).accessSeason;
    if (!season) {
      $('taabSeasonPageHeading').textContent = 'Season';
      $('taabSeasonPageSub').textContent = 'No active season';
      box.innerHTML = '<div class="empty-state"><strong>No active season</strong>' +
        (canManage
          ? '<span>You have Access Season — you can create one.</span>' +
            '<button class="btn btn-primary" type="button" data-ta-season-new style="margin-top:10px">＋ New Season</button>'
          : '<span>Ask the administrator to create a season.</span>') +
        '</div>';
      return;
    }
    $('taabSeasonPageHeading').textContent = season.name;
    $('taabSeasonPageSub').textContent =
      (season.roundsPlanned || 0) + ' rounds planned · ' +
      (season.status === 'active' ? 'Active' : season.status) +
      (canManage ? ' · you can manage it (Access Season)' : '');
    var rounds = (db.rounds || []).filter(function (r) { return r.seasonId === season.id; });
    var html = [];
    if (canManage) {
      html.push('<div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">' +
        '<button class="btn btn-sm" type="button" data-ta-round-new' +
        (rounds.length >= (season.roundsPlanned || 0) ? ' disabled' : '') + '>＋ Add Round</button>' +
        '<button class="btn btn-sm btn-danger" type="button" data-ta-season-archive>Archive season</button>' +
        '</div>');
    }
    html.push('<h4>Planned rounds</h4>');
    html.push('<table class="data"><thead><tr><th>#</th><th>Date</th><th>Status</th>' +
      (canManage ? '<th style="text-align:right">Action</th>' : '') + '</tr></thead><tbody>');
    if (!rounds.length) html.push('<tr><td colspan="' + (canManage ? 4 : 3) + '">No rounds yet.</td></tr>');
    rounds.forEach(function (r) {
      var actionCell = '';
      if (canManage) {
        var btns = [];
        if (r.status === 'draft') {
          btns.push('<button class="btn btn-sm" type="button" data-ta-round-setup="' + tesc(r.id) + '">Setup</button>');
          btns.push('<button class="btn btn-sm" type="button" data-ta-round-open="' + tesc(r.id) + '">Open</button>');
        } else if (['open', 'inProgress', 'ready', 'reopened'].indexOf(r.status) !== -1) {
          btns.push('<button class="btn btn-sm" type="button" data-ta-round-close="' + tesc(r.id) + '">Close</button>');
        }
        actionCell = '<td style="text-align:right;white-space:nowrap">' + btns.join(' ') + '</td>';
      }
      html.push('<tr><td>' + tesc(r.roundNumber) + '</td><td>' + tesc(r.date || '') + '</td><td>' +
        roundBadge(r.status) + '</td>' + actionCell + '</tr>');
    });
    html.push('</tbody></table>');
    /* round settings / shuurudaha */
    html.push('<h4 style="margin-top:16px">Round settings (shuurudaha)</h4>');
    var seenSettings = {};
    rounds.forEach(function (r) {
      var key = JSON.stringify(r.settings || {});
      if (!seenSettings[key]) {
        seenSettings[key] = true;
        var s = r.settings || {};
        html.push('<div class="chip-row" style="margin-bottom:8px">' +
          '<span class="chip-check">Round ' + tesc(r.roundNumber) + ': target ' +
          tesc(Math.round(Number(s.targetSeconds || 0) / 60)) + ' min · judge max ' + tesc(s.judgeMax != null ? s.judgeMax : '—') +
          '</span></div>');
      }
    });
    if (!rounds.length) html.push('<p class="form-hint">No rounds created yet.</p>');
    box.innerHTML = html.join('');
  }

  function openSeasonNewModal() {
    openModal('New Season',
      '<div class="form-field"><label>Name <span class="req">*</span></label>' +
      '<input class="input" name="name" required placeholder="e.g. Wajiga 3aad"></div>' +
      '<div class="form-field"><label>Rounds planned</label>' +
      '<input class="input" type="number" name="rounds" min="1" max="30" value="6"></div>',
      function (fd) {
        var name = String(fd.get('name') || '').trim();
        if (!name) return;
        var res = Taabuur.createSeason({ name: name, roundsPlanned: Number(fd.get('rounds')) || 6 });
        if (!handleRes(res, 'Season created')) return;
        closeModal();
        renderTaabSeason();
      }, 'Create');
  }

  function openRoundNewModal(seasonId) {
    openModal('Add Round',
      '<p class="form-hint">The next round number is assigned automatically. Criteria and settings are copied from the season.</p>' +
      '<div class="form-field"><label>Date (optional)</label><input class="input" type="date" name="date"></div>',
      function (fd) {
        var res = Taabuur.createRound(seasonId, { date: String(fd.get('date') || '') });
        if (!handleRes(res, 'Round created')) return;
        closeModal();
        renderTaabSeason();
      }, 'Create');
  }

  function openRoundSetupModal(roundId) {
    var round = Taabuur.getRound(roundId);
    if (!round) return;
    if (['draft', 'open'].indexOf(round.status) === -1) {
      UI.toast('Round setup is locked (status: ' + round.status + ')', true);
      return;
    }
    var crits = (round.criteria && round.criteria.length ? round.criteria : [
      { label: 'Diyaargarowga iyo qalabka', points: 7 },
      { label: 'Qeexidda iyo isku dheelitirnaanta', points: 7 },
      { label: 'Dhammaystirka iyo waqtiga', points: 7 }
    ]);
    var critHtml = crits.map(function (c, i) {
      return '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">' +
        '<input class="input" name="critLabel' + i + '" value="' + tesc(c.label) + '" style="flex:1" placeholder="Criterion ' + (i + 1) + '">' +
        '<input class="input" type="number" min="1" name="critPoints' + i + '" value="' + tesc(c.points) + '" style="max-width:80px">' +
        '<span style="font-size:12px;color:var(--muted)">pts</span></div>';
    }).join('');
    openModal('Round ' + round.roundNumber + ' setup',
      '<div class="form-field"><label>Date</label><input class="input" type="date" name="date" value="' + tesc(round.date || '') + '"></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<div class="form-field" style="flex:1;min-width:120px"><label>Target time (min)</label>' +
      '<input class="input" type="number" min="1" name="target" value="' + tesc(Math.round((round.settings.targetSeconds || 900) / 60)) + '"></div>' +
      '<div class="form-field" style="flex:1;min-width:120px"><label>Judge max</label>' +
      '<input class="input" type="number" min="1" name="judge" value="' + tesc(round.settings.judgeMax) + '"></div>' +
      '<div class="form-field" style="flex:1;min-width:100px"><label>Overtime (pts/min)</label>' +
      '<input class="input" type="number" step="0.1" min="0" name="over" value="' + tesc(round.settings.overRate) + '"></div>' +
      '<div class="form-field" style="flex:1;min-width:100px"><label>Undertime (pts/min)</label>' +
      '<input class="input" type="number" step="0.1" min="0" name="under" value="' + tesc(round.settings.underRate) + '"></div>' +
      '</div>' +
      '<div class="form-field"><label>Criteria (3–4, points are deductions)</label>' + critHtml + '</div>' +
      '<p class="form-hint">System total and round total are recalculated automatically from the criteria.</p>',
      function (fd) {
        var criteria = [];
        for (var i = 0; i < 6; i++) {
          var label = String(fd.get('critLabel' + i) || '').trim();
          if (!label) continue;
          criteria.push({
            id: 'CR' + (criteria.length + 1),
            label: label,
            points: Number(fd.get('critPoints' + i)) || 0
          });
        }
        var res = Taabuur.updateRoundSetup(roundId, {
          date: String(fd.get('date') || ''),
          settings: {
            targetSeconds: Math.max(1, Number(fd.get('target')) || 15) * 60,
            overRate: Number(fd.get('over')),
            underRate: Number(fd.get('under')),
            judgeMax: Math.max(1, Number(fd.get('judge')) || 5)
          },
          criteria: criteria.length ? criteria : undefined
        });
        if (!handleRes(res, 'Round setup saved')) return;
        closeModal();
        renderTaabSeason();
      }, 'Save setup');
  }

  function openSeasonArchiveModal(season) {
    openModal('Archive season',
      '<p>Archive <strong>' + tesc(season.name) + '</strong>? Every open round must be closed or published first. Data is preserved and the season disappears from the active view.</p>' +
      '<div class="form-field"><label>Reason (optional)</label><input class="input" name="reason"></div>',
      function (fd) {
        var res = Taabuur.archiveSeason(season.id, String(fd.get('reason') || ''));
        if (!handleRes(res, 'Season archived')) return;
        closeModal();
        renderTaabSeason();
      }, 'Archive');
  }

  /* ---------- taabuur xiriiriye page ---------- */
  function renderTaabXiriiriye() {
    var tDash = Taabuur.teacherDashboard ? Taabuur.teacherDashboard(teacher.id) : null;
    var sea = (tDash && tDash.ok && tDash.seasons.length) ? tDash.seasons[0] : null;
    $('taabXiriiriyeHeading').textContent = 'Xiriiriye';
    $('taabXiriiriyeSub').textContent = sea
      ? sea.xConfirmed + ' of ' + sea.xDesignated + ' designated Xiriiriye confirmed (published rounds only)'
      : 'No active season';
    var xList = sea && sea.xList ? sea.xList : [];
    var body = $('taabXiriiriyeBody');
    if (!xList.length) {
      body.innerHTML = '<tr><td colspan="5">No designated Xiriiriye in published rounds.</td></tr>';
      return;
    }
    body.innerHTML = xList.map(function (x, i) {
      return '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td><strong>' + tesc(x.name) + '</strong></td>' +
        '<td>' + tesc(x.className) + '</td>' +
        '<td class="num">' + tesc(x.count) + '</td>' +
        '<td>' + tesc(x.rounds ? x.rounds.join(', ') : '—') + '</td>' +
        '</tr>';
    }).join('');
  }

  /* ---------- taabuur notes page ---------- */
  function renderTaabNotes() {
    var notes = (window.School && School.listTaabuurNotes) ? School.listTaabuurNotes() : [];
    $('taabNotesHeading').textContent = 'Taabuur Notes';
    $('taabNotesSub').textContent = notes.length + ' note' + (notes.length !== 1 ? 's' : '') + ' published by the administrator';
    var body = $('taabNotesBody');
    if (!notes.length) {
      body.innerHTML = '<tr><td colspan="3">No notes yet.</td></tr>';
      return;
    }
    body.innerHTML = notes.map(function (n) {
      var when = '';
      try { when = new Date(n.createdAt).toLocaleString(); } catch (e) { when = String(n.createdAt || ''); }
      return '<tr>' +
        '<td>' + tesc(n.message) + '</td>' +
        '<td>' + tesc(when) + '</td>' +
        '<td>' + tesc(n.createdBy || 'Admin') + '</td>' +
        '</tr>';
    }).join('');
  }

  /* ---------- enter marks ---------- */
  function renderEnterMarks() {
    var perms = Taabuur._permsFor(teacher.id);
    $('emLocked').hidden = perms.add;
    $('emWorkspace').hidden = !perms.add;
    if (!perms.add) return;

    emEnsureSel();

    var roundsSel = $('emRoundSel');
    var rounds = entryRounds();
    roundsSel.innerHTML = rounds.length ? rounds.map(function (r) {
      return '<option value="' + tesc(r.id) + '"' + (r.id === state.emRound ? ' selected' : '') + '>' +
        'Round ' + tesc(r.roundNumber) + ' — ' + tesc(r.date || '') + ' (' + tesc(Taabuur._roundStatusLabel(r.status)) + ')</option>';
    }).join('') : '<option value="">No open rounds</option>';

    var classesSel = $('emClassSel');
    var classes = Taabuur._allowedClasses(teacher.id);
    classesSel.innerHTML = classes.length ? classes.map(function (id) {
      var cc = Taabuur._compClass(id);
      return '<option value="' + tesc(id) + '"' + (id === state.emClass ? ' selected' : '') + '>' +
        tesc(cc ? cc.name : id) + '</option>';
    }).join('') : '<option value="">No classes assigned</option>';

    var meta = $('emRoundMeta');
    if (!state.emRound || !state.emClass) {
      meta.innerHTML = '<span class="hint-bad">No open round or class assigned — ask the admin to open a round and assign you.</span>';
    } else {
      var round = Taabuur.getRound(state.emRound);
      var db = Taabuur._read();
      var cr = Taabuur._getClassResult(db, state.emRound, state.emClass);
      meta.innerHTML = roundBadge(round.status) + ' ' + classBadge(cr ? cr.status : 'notStarted') +
        ' ' + markBadge(cr ? cr.studentMarks : 'draft') + ' ' + markBadge(cr ? cr.classMarks : 'draft') +
        ' <span class="form-hint">Student / Class marks badges</span>';
    }

    var emRound = state.emRound ? Taabuur.getRound(state.emRound) : null;
    var emPerms = Taabuur._permsFor(teacher.id);
    var authorizedForFinal = !!teacher && emPerms.add && emPerms.edit;
    var showFinalTab = authorizedForFinal;
    $('emFinalTab').hidden = !showFinalTab;
    if (!showFinalTab && state.emTab === 'final') state.emTab = 'students';

    document.querySelectorAll('[data-em-tab]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-em-tab') === state.emTab);
    });
    document.querySelectorAll('[data-em-panel]').forEach(function (panel) {
      panel.hidden = panel.getAttribute('data-em-panel') !== state.emTab;
    });

    if (!state.emRound || !state.emClass) {
      ['emPartsBody', 'emHits', 'emRoundsBody', 'emFinalBox'].forEach(function (id) {
        var el = $(id);
        if (el) el.innerHTML = '';
      });
      $('emPartsEmpty').hidden = false;
      $('emPartsEmpty').innerHTML = '<strong>Nothing selected</strong><span>Pick a round and class first.</span>';
      return;
    }

    if (state.emTab === 'students') renderEmStudents();
    else if (state.emTab === 'class') renderEmClass();
    else if (state.emTab === 'rounds') renderEmRounds();
    else if (state.emTab === 'final') renderEmFinal();
  }

  function renderEmStudents() {
    var db = Taabuur._read();
    var cr = Taabuur._getClassResult(db, state.emRound, state.emClass);
    var parts = Taabuur._participationsFor(db, state.emRound, state.emClass);
    var xr = Taabuur._xiriiriyeFor(db, state.emRound, state.emClass);
    var submitted = cr && cr.studentMarks === 'submitted';

    $('emCounters').innerHTML = '<strong>' + parts.length + '</strong> participant(s) · Xiriiriye: ' +
      (xr ? '<strong>' + tesc(Taabuur._studentInfo(xr.studentId).name) + '</strong>' +
        ' <span class="badge badge-green">counted as a participant automatically</span>'
        : '<span class="hint-bad">not designated</span>') +
      ' · ' + markBadge(cr ? cr.studentMarks : 'draft');

    $('emPartsEmpty').hidden = parts.length > 0;
    if (!parts.length) {
      $('emPartsEmpty').innerHTML = '<strong>No participants yet</strong><span>Search for a student above and add them.</span>';
    }
    $('emPartsBody').innerHTML = parts.map(function (p, i) {
      var info = Taabuur._studentInfo(p.studentId);
      var isX = xr && xr.studentId === p.studentId;
      return '<tr>' +
        '<td class="muted">' + (i + 1) + '</td>' +
        '<td><strong>' + tesc(info.name) + '</strong><br><span class="form-hint">' + tesc(info.className) + '</span></td>' +
        '<td><select class="select" data-em-rating="' + tesc(p.studentId) + '"' + (submitted ? '' : '') + '>' +
        [1, 2, 3].map(function (n) {
          var label = { 1: 'Liita (1)', 2: 'Dhexe (2)', 3: 'Fiican (3)' }[n];
          return '<option value="' + n + '"' + (p.rating === n ? ' selected' : '') + '>' + label + '</option>';
        }).join('') + '</select></td>' +
        '<td>' + (isX ? '<span class="badge badge-violet">Xiriiriye</span>' : '<span class="form-hint">—</span>') + '</td>' +
        '<td class="num"><button class="btn btn-danger" type="button" data-em-remove="' + tesc(p.studentId) + '">Remove</button></td>' +
        '</tr>';
    }).join('');

    renderEmHits();
    renderEmXiriBox(xr);
  }

  function renderEmHits() {
    var box = $('emHits');
    if (!box) return;
    var q = state.emSearch || '';
    if (!q) {
      box.innerHTML = '<p class="form-hint">Type a name or student ID to search.</p>';
      return;
    }
    var res = Taabuur.searchStudents(state.emRound, state.emClass, q);
    if (!res.ok) {
      box.innerHTML = '<p class="form-hint hint-bad">' + tesc(res.error) + '</p>';
      return;
    }
    if (!res.students.length) {
      box.innerHTML = '<p class="form-hint">No matches in this class.</p>';
      return;
    }
    var db = Taabuur._read();
    var parts = Taabuur._participationsFor(db, state.emRound, state.emClass);
    var partIds = {};
    parts.forEach(function (p) { partIds[p.studentId] = true; });
    box.innerHTML = res.students.map(function (st) {
      var added = partIds[st.id];
      return '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">' +
        '<span style="flex:1"><strong>' + tesc(st.name) + '</strong> <span class="form-hint">' + tesc(st.className) + '</span></span>' +
        (added ? '<span class="badge badge-green">Added</span>' :
          '<button class="btn" type="button" data-em-add="' + tesc(st.id) + '">Add</button>') +
        '<button class="btn" type="button" data-em-xdesignate="' + tesc(st.id) + '">Make Xiriiriye</button>' +
        '</div>';
    }).join('');
  }

  function renderEmXiriBox(xr) {
    var old = document.getElementById('emXiriBox');
    if (old) old.remove();
    var box = document.createElement('div');
    box.className = 'xiri-card';
    box.id = 'emXiriBox';
    box.style.marginTop = '12px';
    box.innerHTML = '<strong>Xiriiriye (Coach)</strong>' +
      '<div class="xiri-cur">Current: ' + (xr ? tesc(Taabuur._studentInfo(xr.studentId).name) +
        ' <span class="badge badge-green">counted as a participant automatically</span>' :
        '<span class="hint-bad">not designated</span>') + '</div>' +
      (xr ? '<button class="btn btn-danger" type="button" data-em-xclear style="margin-top:8px">Clear designation</button>'
        : '<p class="form-hint" style="margin-top:6px">Use “Make Xiriiriye” next to a search result. One Xiriiriye per class per round.</p>');
    var table = $('emPartsBody');
    if (table && table.parentNode && table.parentNode.parentNode && table.parentNode.parentNode.parentNode) {
      table.parentNode.parentNode.parentNode.appendChild(box);
    }
  }

  function saveStudentRatings(ratings) {
    saveWithReason(function (reason) {
      return Taabuur.saveStudentMarks({
        roundId: state.emRound,
        classId: state.emClass,
        ratings: ratings
      }, reason);
    }, 'Student marks saved');
  }

  function renderEmClass() {
    var round = Taabuur.getRound(state.emRound);
    var db = Taabuur._read();
    var cr = Taabuur._getClassResult(db, state.emRound, state.emClass);
    emEnsureCrit();

    $('emStartInput').value = toInput(cr && cr.startAt);
    $('emEndInput').value = toInput(cr && cr.endAt);
    $('emJudgeSel').value = cr && cr.judgeMark != null ? String(cr.judgeMark) : '';
    state.emTimesEdited = false;

    $('emCritRow').innerHTML = round.criteria.map(function (c) {
      var val = state.emCrit[c.id] || 'pending';
      function chip(v, label) {
        var active = val === v;
        return '<button class="chip-check' + (active ? ' is-active' : '') + '" type="button" ' +
          'aria-pressed="' + (active ? 'true' : 'false') + '" ' +
          'data-em-crit="' + tesc(c.id) + '" data-val="' + v + '">' + label + '</button>';
      }
      var stateLabel = val === 'fulfilled' ? 'Fulfilled' : val === 'notFulfilled' ? 'Not fulfilled' : 'Pending';
      return '<div class="crit-row">' +
        '<span style="flex:1;font-size:13.5px">' + tesc(c.label) +
        ' <span class="form-hint">(' + tesc(c.points) + ' pts)</span></span>' +
        '<span class="crit-state" style="font-size:12px;font-weight:600;min-width:76px;text-align:right;color:' +
        (val === 'fulfilled' ? 'var(--success, #10b981)' : val === 'notFulfilled' ? 'var(--danger, #ef4444)' : 'var(--muted)') +
        '">' + stateLabel + '</span>' +
        chip('fulfilled', '✔ Fulfilled') + chip('notFulfilled', '✖ Not fulfilled') +
        '</div>';
    }).join('');

    $('emPreview').innerHTML = emPreviewHTML();
  }

  function saveClassDraft(afterOk) {
    var done = function () {
      state.emTimesEdited = false;
      if (afterOk) afterOk();
    };
    var proceed = function (manualReason) {
      saveWithReason(function (reason) {
        var p = emClassPayload();
        if (manualReason) p.manualTime = { reason: manualReason };
        var r = reason || manualReason;
        /* already-submitted class → correction path: flips status back to
           inProgress so a fresh Submit can succeed (Saxitaan #3) */
        var cr = Taabuur._getClassResult(Taabuur._read(), state.emRound, state.emClass);
        if (cr && cr.status === 'submitted') {
          return Taabuur.editSubmittedClass(p, r);
        }
        return Taabuur.saveClassMarks(p, r);
      }, 'Class marks saved', done);
    };
    if (state.emTimesEdited) {
      openModal('Manual time entry',
        '<p class="form-hint">Times were edited by hand. A reason is required and will be recorded in the audit log.</p>' +
        '<div class="form-field"><label>Reason <span class="req">*</span></label>' +
        '<textarea class="input" name="reason" rows="3" required placeholder="Why is manual entry needed?"></textarea></div>',
        function (fd) {
          var reason = String(fd.get('reason') || '').trim();
          if (!reason) return;
          closeModal();
          proceed(reason);
        }, 'Save');
      return;
    }
    proceed(null);
  }

  function renderEmRounds() {
    var res = Taabuur.monitorRound(state.emRound);
    if (!res.ok) {
      $('emRoundsBody').innerHTML = '';
      $('emRoundsEmpty').hidden = false;
      $('emRoundsEmpty').innerHTML = '<strong>' + tesc(res.error) + '</strong>';
      return;
    }
    var allowed = Taabuur._allowedClasses(teacher.id);
    var isAdmin = Taabuur._isAdmin(session);
    var rows = res.classes.filter(function (c) {
      return isAdmin || allowed.indexOf(c.classId) !== -1;
    });
    $('emRoundsEmpty').hidden = rows.length > 0;
    $('emRoundsBody').innerHTML = rows.map(function (c, i) {
      return '<tr>' +
        '<td class="muted">' + (i + 1) + '</td>' +
        '<td><strong>' + tesc(c.name) + '</strong></td>' +
        '<td>' + classBadge(c.status) + '</td>' +
        '<td>' + markBadge(c.studentMarks) + ' ' + markBadge(c.classMarks) + '</td>' +
        '<td>' + (c.participants) + ' part. · ' + (c.xiriiriye ? tesc(c.xiriiriye) : '<span class="form-hint">—</span>') + '</td>' +
        '</tr>';
    }).join('');
  }

  function finalBlockers() {
    var out = [];
    var perms = Taabuur._permsFor(teacher.id);
    if (!perms.add) out.push('Missing permission: Add — ask the administrator to grant it.');
    if (!perms.edit) out.push('Missing permission: Edit — ask the administrator to grant it.');
    var round = state.emRound ? Taabuur.getRound(state.emRound) : null;
    if (!round) out.push('Missing step: no round is selected.');
    return out;
  }

  function tieUiHtml(st) {
    var perms = Taabuur._permsFor(teacher.id);
    if (!perms.edit) {
      return '<div class="warn-banner" style="margin-top:10px">Unresolved tie — a teacher with the Edit permission (or the administrator) must order the tied classes before publishing.</div>';
    }
    var ranked = st.ranking.ranked;
    if (!state.tieOrder || state.tieOrder.length !== ranked.length) {
      state.tieOrder = ranked.map(function (r) { return r.classId; });
    }
    return '<div style="margin-top:10px;border:1px solid var(--border);border-radius:10px;padding:12px">' +
      '<h4>⚖ Unresolved tie</h4>' +
      '<p class="form-hint">Kala-horreynta ugu sarreeya ayaa marka hore kor — markaad xallisid, sabab waa laga codsanayaa.</p>' +
      '<div class="tie-order">' + state.tieOrder.map(function (id, i) {
        var cc = Taabuur._compClass(id);
        return '<div class="tie-item"><span class="tie-pos">' + (i + 1) + '</span>' +
          '<span>' + tesc(cc ? cc.name : id) + '</span>' +
          '<span style="margin-left:auto;display:flex;gap:4px">' +
          '<button class="btn btn-sm" type="button" data-em-tie-up data-idx="' + i + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="btn btn-sm" type="button" data-em-tie-down data-idx="' + i + '"' + (i === ranked.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '</span></div>';
      }).join('') + '</div>' +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
      '<button class="btn btn-primary" type="button" data-em-tie-save>Save order</button></div>' +
      '</div>';
  }

  function renderEmFinal() {
    if (!state.emRound) {
      $('emFinalBox').innerHTML = '<div class="warn-banner"><strong>No round selected.</strong>' +
        '<span>Choose a round in the Rounds tab to open the Finalisation section.</span></div>';
      return;
    }
    var st = Taabuur.finalizationStatus(state.emRound);
    if (!st.ok) {
      $('emFinalBox').innerHTML = '<div class="warn-banner">' + tesc(st.error) + '</div>';
      return;
    }
    var html = '';
    if (!st.canFinalize) {
      html += '<div class="warn-banner"><strong>You can see the Finalisation section, but you cannot publish yet.</strong><ul>' +
        finalBlockers().map(function (b) { return '<li>' + tesc(b) + '</li>'; }).join('') + '</ul></div>';
    }
    if (st.ready) {
      html += '<div class="ok-banner"><strong>All checks passed.</strong> The round is ready to publish.</div>';
    } else {
      html += '<div class="warn-banner"><strong>Not ready to publish:</strong><ul>' +
        st.blockers.map(function (b) { return '<li>' + tesc(b) + '</li>'; }).join('') + '</ul></div>';
    }

    html += '<div class="table-wrap"><table class="data"><thead><tr>' +
      '<th>Class</th><th>Status</th><th>Students</th><th>Class marks</th><th class="num">Total</th><th>Issues</th>' +
      '</tr></thead><tbody>' +
      st.classes.map(function (c) {
        return '<tr>' +
          '<td><strong>' + tesc(c.name) + '</strong></td>' +
          '<td>' + classBadge(c.status) + '</td>' +
          '<td>' + markBadge(c.studentMarks) + '</td>' +
          '<td>' + markBadge(c.classMarks) + '</td>' +
          '<td class="num">' + (c.classTotal == null ? '—' : tesc(c.classTotal)) + '</td>' +
          '<td>' + (c.blockers.length ? '<span class="badge badge-red">' + c.blockers.length + '</span>' : '<span class="badge badge-green">OK</span>') + '</td>' +
          '</tr>';
      }).join('') + '</tbody></table></div>';

    html += '<div style="margin-top:16px"><h4>Live ranking (before publish)</h4>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>Rank</th><th>Class</th><th class="num">Total</th></tr></thead><tbody>' +
      st.ranking.ranked.map(function (r) {
        var cc = Taabuur._compClass(r.classId);
        return '<tr><td>' + (r.medal ? r.medal + ' ' : '') + '#' + tesc(r.rank) + '</td>' +
          '<td>' + tesc(cc ? cc.name : r.classId) + '</td>' +
          '<td class="num">' + tesc(r.classTotal) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (st.tiePending ? tieUiHtml(st) : (state.tieOrder = null, '')) +
      '</div>';

    /* best student */
    html += '<div style="margin-top:16px"><h4>🏅 Best Student (rating Fiican)</h4>';
    if (st.bestStudent) {
      html += '<div class="ok-banner">Current decision: ' +
        (st.bestStudent.noAward ? 'No award — ' + tesc(st.bestStudent.noAwardReason || '') :
          tesc(Taabuur._studentInfo(st.bestStudent.studentId).name)) + '</div>';
    }
    if (!st.goodStudents.length) {
      html += '<p class="form-hint">No candidates rated Fiican (3) yet.</p>';
    }
    html += st.goodStudents.map(function (c) {
      var checked = st.bestStudent && !st.bestStudent.noAward && st.bestStudent.studentId === c.studentId;
      return '<label class="cand-row"><input type="radio" name="emBS" data-em-bs value="' + tesc(c.studentId) + '"' +
        (checked ? ' checked' : '') + '><span class="cand-name">' + tesc(c.name) + '</span>' +
        '<span class="badge badge-gray">' + tesc(c.className) + '</span></label>';
    }).join('');
    html += '<button class="btn" type="button" data-em-bs-noaward>No award (with reason)</button></div>';

    /* best xiriiriye */
    html += '<div style="margin-top:16px"><h4>🤝 Best Xiriiriye (participating coach)</h4>';
    if (st.bestXiriiriye) {
      html += '<div class="ok-banner">Current decision: ' +
        (st.bestXiriiriye.noAward ? 'No award — ' + tesc(st.bestXiriiriye.noAwardReason || '') :
          tesc(Taabuur._studentInfo(st.bestXiriiriye.studentId).name)) + '</div>';
    }
    if (!st.xCandidates.length) {
      html += '<p class="form-hint">No participating Xiriiriye candidates yet.</p>';
    }
    html += st.xCandidates.map(function (c) {
      var checked = st.bestXiriiriye && !st.bestXiriiriye.noAward && st.bestXiriiriye.studentId === c.studentId;
      return '<label class="cand-row"><input type="radio" name="emBX" data-em-bx value="' + tesc(c.studentId) + '"' +
        (checked ? ' checked' : '') + '><span class="cand-name">' + tesc(c.name) + '</span>' +
        '<span class="badge badge-gray">' + tesc(c.className) + '</span></label>';
    }).join('');
    html += '<button class="btn" type="button" data-em-bx-noaward>No award (with reason)</button></div>';

    html += '<div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap">' +
      '<button class="btn btn-primary" type="button" id="emFinalSubmit"' +
      (st.ready && st.canFinalize ? '' : ' disabled') + '>Final Submit (publish)</button>' +
      (!st.canFinalize ? '<span class="form-hint" style="align-self:center">' +
        tesc(finalBlockers()[0] || 'You are not authorized to publish this round.') + '</span>' : '') +
      '</div>';

    $('emFinalBox').innerHTML = html;
  }

  /* ---------- enter marks events ---------- */
  var emSection = document.querySelector('[data-view="enterMarks"]');
  var emHomeSection = document.querySelector('[data-view="taabuurHome"]');

  if (emHomeSection) {
    emHomeSection.addEventListener('click', function (event) {
      var btn = event.target.closest('button');
      if (!btn) return;
      var enterId = btn.getAttribute('data-ta-enter');
      if (enterId) {
        state.emRound = enterId;
        state.emCrit = null;
        state.emTab = 'students';
        setView('enterMarks');
        return;
      }
      var resultId = btn.getAttribute('data-ta-result');
      if (resultId) {
        state.resultRound = resultId;
        setView('taabuurResult');
      }
    });
  }

  var seasonSection = document.querySelector('[data-view="taabuurSeason"]');
  if (seasonSection) {
    seasonSection.addEventListener('click', function (event) {
      var btn = event.target.closest('button');
      if (!btn) return;
      if (btn.hasAttribute('data-ta-season-new')) { openSeasonNewModal(); return; }
      if (btn.hasAttribute('data-ta-season-archive')) {
        var season = Taabuur.activeSeason();
        if (season) openSeasonArchiveModal(season);
        return;
      }
      if (btn.hasAttribute('data-ta-round-new')) {
        var season2 = Taabuur.activeSeason();
        if (season2) openRoundNewModal(season2.id);
        return;
      }
      var setupId = btn.getAttribute('data-ta-round-setup');
      if (setupId) { openRoundSetupModal(setupId); return; }
      var openId = btn.getAttribute('data-ta-round-open');
      if (openId) {
        handleRes(Taabuur.openRound(openId), 'Round opened');
        renderTaabSeason();
        return;
      }
      var closeId = btn.getAttribute('data-ta-round-close');
      if (closeId) {
        handleRes(Taabuur.closeRound(closeId), 'Round closed');
        renderTaabSeason();
        return;
      }
    });
  }

  if (emSection) {
    emSection.addEventListener('click', function (event) {
      var btn = event.target.closest('button');
      if (!btn) return;

      var tab = btn.getAttribute('data-em-tab');
      if (tab) {
        state.emTab = tab;
        renderEnterMarks();
        return;
      }

      if (btn.hasAttribute('data-em-add')) {
        var sid = btn.getAttribute('data-em-add');
        saveStudentRatings([{ studentId: sid, rating: 3 }]);
        return;
      }

      if (btn.hasAttribute('data-em-xdesignate')) {
        var xid = btn.getAttribute('data-em-xdesignate');
        saveWithReason(function (reason) {
          return Taabuur.saveStudentMarks({
            roundId: state.emRound,
            classId: state.emClass,
            xiriiriye: { studentId: xid }
          }, reason);
        }, 'Xiriiriye designated');
        return;
      }

      if (btn.hasAttribute('data-em-remove')) {
        var rid = btn.getAttribute('data-em-remove');
        saveWithReason(function (reason) {
          return Taabuur.saveStudentMarks({
            roundId: state.emRound,
            classId: state.emClass,
            removeStudentIds: [rid]
          }, reason);
        }, 'Participant removed');
        return;
      }

      if (btn.hasAttribute('data-em-xclear')) {
        saveWithReason(function () {
          return Taabuur.clearXiriiriye(state.emRound, state.emClass);
        }, 'Xiriiriye cleared');
        return;
      }

      if (btn.id === 'emSaveStudent') {
        var ratings = [];
        document.querySelectorAll('[data-em-rating]').forEach(function (sel) {
          ratings.push({ studentId: sel.getAttribute('data-em-rating'), rating: Number(sel.value) });
        });
        if (!ratings.length) {
          UI.toast('Add at least one participant first', true);
          return;
        }
        saveStudentRatings(ratings);
        return;
      }

      if (btn.id === 'emSubmitStudent') {
        var sRatings = [];
        document.querySelectorAll('[data-em-rating]').forEach(function (sel) {
          sRatings.push({ studentId: sel.getAttribute('data-em-rating'), rating: Number(sel.value) });
        });
        if (!sRatings.length) {
          UI.toast('Add at least one participant first', true);
          return;
        }
        saveWithReason(function (reason) {
          var res = Taabuur.saveStudentMarks({
            roundId: state.emRound,
            classId: state.emClass,
            ratings: sRatings
          }, reason);
          if (!res.ok) return res;
          return Taabuur.submitStudentMarks(state.emRound, state.emClass);
        }, 'Student Marks submitted');
        return;
      }

      if (btn.id === 'emStartBtn') {
        $('emStartInput').value = toInput(new Date().toISOString());
        state.emTimesEdited = false;
        saveClassDraft();
        return;
      }

      if (btn.id === 'emEndBtn') {
        $('emEndInput').value = toInput(new Date().toISOString());
        state.emTimesEdited = false;
        saveClassDraft();
        return;
      }

      if (btn.id === 'emSaveDraft') {
        saveClassDraft();
        return;
      }

      if (btn.id === 'emSubmitClass') {
        saveClassDraft(function () {
          var res = Taabuur.submitClassMarks(state.emRound, state.emClass);
          handleRes(res, 'Class Marks submitted');
          if (res.ok) renderEnterMarks();
        });
        return;
      }

      if (btn.hasAttribute('data-em-crit')) {
        emEnsureCrit();
        var critVal = btn.getAttribute('data-val');
        state.emCrit[btn.getAttribute('data-em-crit')] = critVal;
        var row = btn.closest('.crit-row');
        if (row) {
          row.querySelectorAll('[data-em-crit]').forEach(function (b) {
            var on = b === btn;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          var stateEl = row.querySelector('.crit-state');
          if (stateEl) {
            stateEl.textContent = critVal === 'fulfilled' ? 'Fulfilled' : 'Not fulfilled';
            stateEl.style.color = critVal === 'fulfilled' ? 'var(--success, #10b981)' : 'var(--danger, #ef4444)';
          }
        }
        return;
      }

      if (btn.id === 'emSearchClear') {
        state.emSearch = '';
        var sInput = $('emSearch');
        if (sInput) sInput.value = '';
        renderEmHits();
        return;
      }

      if (btn.hasAttribute('data-em-bs-noaward')) {
        openModal('No Best Student',
          '<p class="form-hint">Record why no student receives the Best Student award. This is written to the audit log.</p>' +
          '<div class="form-field"><label>Reason <span class="req">*</span></label>' +
          '<textarea class="input" name="reason" rows="3" required></textarea></div>',
          function (fd) {
            var reason = String(fd.get('reason') || '').trim();
            if (!reason) return;
            closeModal();
            handleRes(Taabuur.selectBestStudent(state.emRound, { noAward: true, reason: reason }), 'No-award recorded');
            renderEnterMarks();
          }, 'Record');
        return;
      }

      if (btn.hasAttribute('data-em-bx-noaward')) {
        openModal('No Best Xiriiriye',
          '<p class="form-hint">Record why no coach receives the Best Xiriiriye award.</p>' +
          '<div class="form-field"><label>Reason <span class="req">*</span></label>' +
          '<textarea class="input" name="reason" rows="3" required></textarea></div>',
          function (fd) {
            var reason = String(fd.get('reason') || '').trim();
            if (!reason) return;
            closeModal();
            handleRes(Taabuur.selectBestXiriiriye(state.emRound, { noAward: true, reason: reason }), 'No-award recorded');
            renderEnterMarks();
          }, 'Record');
        return;
      }

      if (btn.hasAttribute('data-em-tie-up') || btn.hasAttribute('data-em-tie-down')) {
        var ti = Number(btn.getAttribute('data-idx'));
        var tj = btn.hasAttribute('data-em-tie-up') ? ti - 1 : ti + 1;
        var tarr = state.tieOrder;
        if (!tarr || tj < 0 || tj >= tarr.length) return;
        var ttmp = tarr[ti]; tarr[ti] = tarr[tj]; tarr[tj] = ttmp;
        renderEmFinal();
        return;
      }

      if (btn.hasAttribute('data-em-tie-save')) {
        if (!state.tieOrder) return;
        saveWithReason(function (reason) {
          return Taabuur.resolveTie(state.emRound, state.tieOrder, reason);
        }, 'Tie order saved', function () {
          state.tieOrder = null;
        });
        return;
      }

      if (btn.id === 'emFinalSubmit') {
        openModal('Publish round',
          '<p><strong>Final Submit</strong> validates every class, recalculates scores, ranks the classes, assigns medals and locks the round. It cannot be undone from this screen.</p>',
          function () {
            closeModal();
            var res = Taabuur.finalSubmit(state.emRound);
            if (handleRes(res, 'Round published')) {
              state.resultRound = state.emRound;
              renderEnterMarks();
            }
          }, 'Final Submit');
        modalSubmitBtn.classList.remove('btn-primary');
        modalSubmitBtn.classList.add('btn-danger');
        return;
      }
    });

    emSection.addEventListener('change', function (event) {
      var t = event.target;

      if (t.id === 'emRoundSel') {
        state.emRound = t.value;
        state.emCrit = null;
        state.emTimesEdited = false;
        renderEnterMarks();
        return;
      }
      if (t.id === 'emClassSel') {
        state.emClass = t.value;
        state.emCrit = null;
        state.emTimesEdited = false;
        renderEnterMarks();
        return;
      }
      if (t.hasAttribute('data-em-rating')) {
        var sid = t.getAttribute('data-em-rating');
        saveStudentRatings([{ studentId: sid, rating: Number(t.value) }]);
        return;
      }
      if (t.hasAttribute('data-em-bs')) {
        handleRes(Taabuur.selectBestStudent(state.emRound, { studentId: t.value }), 'Best Student selected');
        renderEnterMarks();
        return;
      }
      if (t.hasAttribute('data-em-bx')) {
        handleRes(Taabuur.selectBestXiriiriye(state.emRound, { studentId: t.value }), 'Best Xiriiriye selected');
        renderEnterMarks();
        return;
      }
      if (t.id === 'emStartInput' || t.id === 'emEndInput') {
        state.emTimesEdited = true;
        return;
      }
      if (t.id === 'emJudgeSel') {
        $('emPreview').innerHTML = emPreviewHTML();
      }
    });

    emSection.addEventListener('input', function (event) {
      if (event.target.id === 'emSearch') {
        state.emSearch = event.target.value;
        renderEmHits();
      }
    });
  }
  /* ================= profile ================= */
  var stagedAvatar = '';

  function setProfileAvatar(src) {
    UI.paintAvatar($('profAvatar'), src);
  }

  function renderProfile() {
    setProfileAvatar(stagedAvatar || teacher.avatar);

    var nameInput = $('profName');
    if (nameInput) nameInput.value = teacher.name || '';
    var emailInput = $('profEmail');
    if (emailInput) emailInput.value = teacher.email || '';
    var phoneInput = $('profPhone');
    if (phoneInput) phoneInput.value = teacher.phone || '';

    var idEl = $('profId');
    if (idEl) idEl.textContent = teacher.id;
    var classesEl = $('profClasses');
    if (classesEl) classesEl.textContent = (teacher.classes && teacher.classes.length) ? teacher.classes.join(', ') : '—';
    var subjectsEl = $('profSubjects');
    if (subjectsEl) subjectsEl.textContent = (teacher.subjects && teacher.subjects.length) ? teacher.subjects.join(', ') : '—';

    var permsEl = $('profPerms');
    if (permsEl) {
      var granted = Object.keys(PERM_LABELS).filter(can);
      permsEl.innerHTML = granted.length
        ? granted.map(function (k) { return '<span class="badge badge-green badge-plain">' + UI.esc(PERM_LABELS[k]) + '</span>'; }).join('')
        : '<span class="form-hint">No permissions granted yet</span>';
    }
  }

  function applyProfileSession() {
    var sess = School.session();
    if (sess) session = sess;
    var userNameEl = document.getElementById('userName');
    if (userNameEl) userNameEl.textContent = teacher.name;
    var userRoleEl = document.getElementById('userRole');
    if (userRoleEl) userRoleEl.textContent = teacher.subject;
    var userAvatarEl = document.getElementById('userAvatar');
    if (userAvatarEl) UI.paintAvatar(userAvatarEl, teacher.avatar);
  }

  var profileForm = document.getElementById('profForm');
  if (profileForm) {
    profileForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var name = String($('profName').value || '').trim();
      if (!name) { UI.toast('Full name is required.', true); return; }
      var res = School.updateTeacherProfile(teacher.id, {
        name: name,
        email: String($('profEmail').value || '').trim(),
        phone: String($('profPhone').value || '').trim(),
        avatar: stagedAvatar || teacher.avatar || ''
      });
      if (!res.ok) { UI.toast(res.error, true); return; }
      teacher.name = res.teacher.name;
      teacher.email = res.teacher.email;
      teacher.phone = res.teacher.phone;
      teacher.avatar = res.teacher.avatar;
      stagedAvatar = '';
      applyProfileSession();
      UI.toast('Profile saved');
      render();
    });
  }

  /* Live repaint when the profile (avatar/name) arrives from the cloud. */
  window.addEventListener('gallayr-profile', function () {
    var fresh = School.getTeacher(teacher.id);
    if (!fresh) return;
    teacher.name = fresh.name || teacher.name;
    teacher.avatar = fresh.avatar || '';
    var head = document.getElementById('userAvatar');
    if (head) UI.paintAvatar(head, teacher.avatar);
    var nm = document.getElementById('userName');
    if (nm) nm.textContent = teacher.name;
    if (!stagedAvatar) setProfileAvatar(teacher.avatar);
  });

  var quickBtns = document.querySelectorAll('[data-quick]');
  quickBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var view = btn.getAttribute('data-quick');
      if (view && titles[view]) setView(view);
    });
  });

  var dashNavBtns = document.querySelectorAll('[data-ta-dash]');
  dashNavBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var kind = btn.getAttribute('data-ta-dash');
      if (kind === 'season') setView('taabuurSeason');
      else if (kind === 'participants') setView('taabuurParticipants');
      else if (kind === 'xiriiriye') setView('taabuurXiriiriye');
      else if (kind === 'notes') setView('taabuurNotes');
    });
  });

  var seasonRevealBtn = document.querySelector('[data-ta-season-reveal]');
  if (seasonRevealBtn) {
    seasonRevealBtn.addEventListener('click', function () {
      var box = $('taabHomeSeasonResult');
      if (box) {
        box.hidden = !box.hidden;
        seasonRevealBtn.textContent = box.hidden ? 'Show season result' : 'Hide season result';
      }
    });
  }

  var profilePasswordForm = document.getElementById('profPasswordForm');
  if (profilePasswordForm) {
    profilePasswordForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var oldPass = $('profOldPass').value;
      var newPass = $('profNewPass').value;
      var confirmPass = $('profConfirmPass').value;
      if (newPass !== confirmPass) { UI.toast('New passwords do not match.', true); return; }
      var res = School.changeTeacherPassword(teacher.id, oldPass, newPass);
      if (!res.ok) { UI.toast(res.error, true); return; }
      profilePasswordForm.reset();
      UI.toast('Password updated');
    });
  }

  var avatarFile = document.getElementById('profAvatarFile');
  if (avatarFile) {
    avatarFile.addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { UI.toast('Choose an image file.', true); return; }
      var reader = new FileReader();
      reader.onload = function () {
        UI.openImageCrop(String(reader.result), function (cropped) {
          stagedAvatar = cropped;
          setProfileAvatar(cropped);
          UI.toast('Photo ready — press Save profile to apply.');
        });
      };
      reader.onerror = function () { UI.toast('Could not read that file.', true); };
      reader.readAsDataURL(file);
      event.target.value = '';
    });
  }

  /* ================= render router ================= */
  function render() {
    var stats = School.teacherStats(teacher.id);
    setNavCount('pendingResults', stats.resultsPending);
    setNavCount('pendingAttendance', stats.attendancePending);

    if (state.view === 'overview') renderOverview();
    else if (state.view === 'students') renderMyStudents();
    else if (state.view === 'results') renderResultsSection();
    else if (state.view === 'viewMarks') renderViewMarks();
    else if (state.view === 'attendance') renderAttendanceSection();
    else if (state.view === 'submissions') renderSubmissions();
    else if (state.view === 'taabuurHome') renderTaabuurHome();
    else if (state.view === 'taabuurResult') renderTaabResult();
    else if (state.view === 'taabuurParticipants') renderTaabuurParticipants();
    else if (state.view === 'taabuurSeason') renderTaabSeason();
    else if (state.view === 'taabuurXiriiriye') renderTaabXiriiriye();
    else if (state.view === 'taabuurNotes') renderTaabNotes();
    else if (state.view === 'enterMarks') renderEnterMarks();
    else if (state.view === 'profile') renderProfile();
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

  var initial = (window.location.hash || '').replace('#', '');
  if (initial.indexOf('/') !== -1) {
    var initParts = initial.split('/');
    if (initParts[0] === 'taabuurResult' && initParts[1]) state.resultRound = initParts[1];
    initial = initParts[0];
  }
  setView(titles[initial] ? initial : 'overview');
  window.addEventListener('hashchange', function () {
    var name = (window.location.hash || '').replace('#', '');
    if (name.indexOf('/') !== -1) {
      var parts = name.split('/');
      if (parts[0] === 'taabuurResult' && parts[1]) {
        state.resultRound = parts[1];
        if (titles['taabuurResult'] && state.view !== 'taabuurResult') setView('taabuurResult');
        else render();
        return;
      }
      name = parts[0];
    }
    if (name === 'taabuur') name = 'taabuurHome';
    if (titles[name] && name !== state.view) setView(name);
  });
})();
