(function () {
  'use strict';

  var session = UI.requireRole('parent', '/parent-portal/login');
  if (!session) return;

  var children = (session.children || []).map(function (id) { return School.getStudent(id); }).filter(Boolean);
  if (!children.length) {
    School.clearSession();
    UI.redirect('/parent-portal/login');
    return;
  }

  var state = {
    view: 'overview',
    resultChild: children[0].id,
    attChild: children[0].id
  };

  var titles = {
    overview: 'My Children',
    results: 'Results',
    attendance: 'Attendance'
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

  document.getElementById('logoutBtn').addEventListener('click', function () {
    School.clearSession();
    UI.redirect('/parent-portal/login');
  });

  var topDate = document.getElementById('topDate');
  if (topDate) {
    topDate.textContent = new Date().toLocaleDateString('en-GB', {
      weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
    });
  }

  document.getElementById('userName').textContent = session.name || 'Parent';
  document.getElementById('userAvatar').textContent = UI.initials(session.name || 'Parent');

  function $(id) { return document.getElementById(id); }

  function fillChildSelects() {
    var opts = children.map(function (c) {
      return '<option value="' + c.id + '">' + UI.esc(c.name + ' — ' + c.className) + '</option>';
    }).join('');
    var rc = $('resultChild');
    var ac = $('attChild');
    if (rc && !rc.options.length) { rc.innerHTML = opts; rc.value = state.resultChild; }
    if (ac && !ac.options.length) { ac.innerHTML = opts; ac.value = state.attChild; }
  }

  /* ================= overview ================= */
  function renderOverview() {
    $('welcomeName').textContent = 'Assalamu alaikum, ' + (session.name || 'Parent');
    $('wChildren').textContent = children.length;

    var totalResults = 0;
    children.forEach(function (c) { totalResults += School.approvedResultsFor(c.id).length; });
    $('wResults').textContent = totalResults;

    $('childrenGrid').innerHTML = children.map(function (c) {
      var results = School.approvedResultsFor(c.id);
      var total = 0;
      results.forEach(function (r) { total += School.resultPct(r); });
      var avg = results.length ? Math.round(total / results.length) : 0;
      var summary = School.attendanceSummary({ studentId: c.id });
      return '<div class="panel" style="margin:0">' +
        '<div class="panel-body">' +
          '<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">' +
            '<div class="avatar">' + UI.initials(c.name) + '</div>' +
            '<div style="min-width:0"><strong style="display:block;font-size:14.5px">' + UI.esc(c.name) + '</strong>' +
            '<span style="font-size:12px;color:var(--muted)">' + UI.esc(c.id) + ' · ' + UI.esc(c.className) + '</span></div>' +
          '</div>' +
          '<div class="kv"><dt>Average</dt><dd>' + (results.length ? avg + '%' : '—') + '</dd></div>' +
          '<div class="kv"><dt>Subjects</dt><dd>' + results.length + '</dd></div>' +
          '<div class="kv"><dt>Attendance</dt><dd>' + summary.present + 'P · ' + summary.absent + 'A · ' + summary.late + 'L</dd></div>' +
          '<div style="display:flex;gap:8px;margin-top:14px">' +
            '<button class="btn btn-sm btn-primary" type="button" data-child-results="' + c.id + '">View results</button>' +
            '<button class="btn btn-sm" type="button" data-child-att="' + c.id + '">Attendance</button>' +
          '</div>' +
        '</div>' +
        '</div>';
    }).join('');

    document.querySelectorAll('[data-child-results]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.resultChild = btn.getAttribute('data-child-results');
        setView('results');
      });
    });
    document.querySelectorAll('[data-child-att]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.attChild = btn.getAttribute('data-child-att');
        setView('attendance');
      });
    });
  }

  /* ================= results ================= */
  function renderResults() {
    fillChildSelects();
    var child = School.getStudent(state.resultChild) || children[0];
    var results = School.approvedResultsFor(child.id);

    var total = 0;
    var best = null;
    results.forEach(function (r) {
      var pct = School.resultPct(r);
      total += pct;
      if (!best || pct > School.resultPct(best)) best = r;
    });
    var avg = results.length ? Math.round(total / results.length) : 0;

    $('rCount').textContent = results.length;
    $('rAvg').textContent = avg + '%';
    $('rBest').textContent = best ? best.subject : '—';

    $('parentResultsEmpty').hidden = results.length > 0;
    $('parentResultsBody').innerHTML = results.map(function (r, i) {
      return '<tr>' +
        '<td class="muted">' + (i + 1) + '</td>' +
        '<td><strong>' + UI.esc(r.subject) + '</strong></td>' +
        '<td class="muted">' + UI.esc(School.resultLabel(r)) + ' ' + UI.esc(r.year) + '</td>' +
        '<td class="num">' + r.score + '/' + (r.maxScore || 100) + '</td>' +
        '<td>' + UI.gradeChip(r.grade) + '</td>' +
        '<td class="muted">' + UI.esc(r.remark) + '</td>' +
        '</tr>';
    }).join('');
  }

  var resultChildSel = document.getElementById('resultChild');
  if (resultChildSel) {
    resultChildSel.addEventListener('change', function (e) {
      state.resultChild = e.target.value;
      renderResults();
    });
  }

  /* ================= attendance ================= */
  function renderAttendance() {
    fillChildSelects();
    var child = School.getStudent(state.attChild) || children[0];
    var rows = School.listAttendance({ studentId: child.id })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; })
      .slice(0, 30);
    var summary = School.attendanceSummary({ studentId: child.id });

    $('aPresent').textContent = summary.present;
    $('aAbsent').textContent = summary.absent;
    $('aLate').textContent = summary.late;
    $('aSick').textContent = summary.sick;

    $('parentAttEmpty').hidden = rows.length > 0;
    $('parentAttBody').innerHTML = rows.map(function (a) {
      return '<tr>' +
        '<td>' + UI.formatDate(a.date) + '</td>' +
        '<td>' + UI.statusBadge(a.status) + '</td>' +
        '<td class="muted">' + UI.esc(a.note || '—') + '</td>' +
        '<td class="muted">' + UI.esc(School.getTeacher(a.markedBy) ? School.getTeacher(a.markedBy).name : a.markedBy) + '</td>' +
        '</tr>';
    }).join('');
  }

  var attChildSel = document.getElementById('attChild');
  if (attChildSel) {
    attChildSel.addEventListener('change', function (e) {
      state.attChild = e.target.value;
      renderAttendance();
    });
  }

  /* ================= render ================= */
  function render() {
    if (state.view === 'overview') renderOverview();
    else if (state.view === 'results') renderResults();
    else if (state.view === 'attendance') renderAttendance();
  }

  var initial = (window.location.hash || '').replace('#', '');
  setView(titles[initial] ? initial : 'overview');
})();
