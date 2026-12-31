// Taabuur acceptance tests — Master Plan Section 16
const mem = {};
global.localStorage = {
  getItem: k => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: k => { delete mem[k]; }
};
global.window = global;

require('../web/js/core/store.js');
require('../web/js/core/taabuur.js');

const S = window.School;
const T = window.Taabuur;
const E = T.engine;

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ FAIL: ' + msg); }
}
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + a + ', want ' + b + ')'); }

const DEF = T.DEFAULT_SETTINGS; // 30/5/25, 15min, over1 under0.5 grace0 cap4
const CRIT = [{ id: 'CR1', label: 'A', points: 7 }, { id: 'CR2', label: 'B', points: 7 }, { id: 'CR3', label: 'C', points: 7 }];

function critResults(allFulfilled, failedIdx) {
  return CRIT.map((c, i) => ({
    criterionId: c.id,
    result: (failedIdx != null && i === failedIdx) ? 'notFulfilled' : 'fulfilled'
  }));
}

/* ============ 16.1 Xisaabta ============ */
console.log('--- 16.1 scoring engine ---');

// 1. all ✔, 15:00, Judge 5 → system 25, total 30
{
  const c = E.computeClass({
    settings: DEF, criteria: CRIT, criteriaResults: critResults(true),
    startAt: '2026-01-01T10:00:00', endAt: '2026-01-01T10:15:00', judgeMark: 5
  });
  eq(c.timeDeduction, 0, 'T1 time deduction 0');
  eq(c.systemScore, 25, 'T1 system 25');
  eq(c.classTotal, 30, 'T1 total 30');
}
// 2. one 7-pt ✖, 15:00, Judge 4 → system 18, total 22
{
  const c = E.computeClass({
    settings: DEF, criteria: CRIT, criteriaResults: critResults(false, 0),
    startAt: '2026-01-01T10:00:00', endAt: '2026-01-01T10:15:00', judgeMark: 4
  });
  eq(c.criteriaDeduction, 7, 'T2 criteria deduction 7');
  eq(c.systemScore, 18, 'T2 system 18');
  eq(c.classTotal, 22, 'T2 total 22');
}
// 3. all ✔, 17:00, over 1, Judge 3 → time 2, system 23, total 26
{
  const c = E.computeClass({
    settings: DEF, criteria: CRIT, criteriaResults: critResults(true),
    startAt: '2026-01-01T10:00:00', endAt: '2026-01-01T10:17:00', judgeMark: 3
  });
  eq(c.timeDeduction, 2, 'T3 time deduction 2');
  eq(c.systemScore, 23, 'T3 system 23');
  eq(c.classTotal, 26, 'T3 total 26');
}
// 4. all ✔, 12:00, under 0.5, Judge 5 → time 1.5, system 23.5, total 28.5
{
  const c = E.computeClass({
    settings: DEF, criteria: CRIT, criteriaResults: critResults(true),
    startAt: '2026-01-01T10:00:00', endAt: '2026-01-01T10:12:00', judgeMark: 5
  });
  eq(c.timeDeduction, 1.5, 'T4 time deduction 1.5');
  eq(c.systemScore, 23.5, 'T4 system 23.5');
  eq(c.classTotal, 28.5, 'T4 total 28.5');
}
// 5. all ✔, 25:00, over 1, cap 4, Judge 2 → time 4, system 21, total 23
{
  const c = E.computeClass({
    settings: DEF, criteria: CRIT, criteriaResults: critResults(true),
    startAt: '2026-01-01T10:00:00', endAt: '2026-01-01T10:25:00', judgeMark: 2
  });
  eq(c.timeDeduction, 4, 'T5 time deduction capped at 4');
  eq(c.systemScore, 21, 'T5 system 21');
  eq(c.classTotal, 23, 'T5 total 23');
}
// 6. deductions exceed 25 → system 0; total ≥ 1 with judge 1
{
  const settings = Object.assign({}, DEF, { timeCap: 25 });
  const critBig = [{ id: 'CR1', label: 'A', points: 21 }];
  const c = E.computeClass({
    settings, criteria: critBig,
    criteriaResults: [{ criterionId: 'CR1', result: 'notFulfilled' }],
    startAt: '2026-01-01T10:00:00', endAt: '2026-01-01T11:00:00', judgeMark: 1
  });
  eq(c.systemScore, 0, 'T6 system floor 0');
  eq(c.classTotal, 1, 'T6 total = judge 1');
}
// 7. Start after End → submit denied (checked at API level below)
// 8. pending criteria → submit denied (API below)
// 9. sum+cap ≠ 25 → open denied (API below)
// 10. 17 min, rate 2 → 4 raw before cap; cap limits if lower
{
  const s2 = Object.assign({}, DEF, { overRate: 2, timeCap: 4 });
  eq(E.timeDeduction(17 * 60, s2), 4, 'T10 rate2 → raw 4, cap 4 → 4');
  const s3 = Object.assign({}, DEF, { overRate: 2, timeCap: 3 });
  eq(E.timeDeduction(17 * 60, s3), 3, 'T10 cap 3 limits to 3');
  const s4 = Object.assign({}, DEF, { overRate: 2, timeCap: 10 });
  eq(E.timeDeduction(17 * 60, s4), 4, 'T10 cap 10 → raw 4');
}
// proportional minutes, no ceil
eq(E.timeDeduction(960, DEF), 1, '16:00 → 1.0 (proportional, no ceil to 2)');
eq(E.timeDeduction(930, DEF), 0.5, '15:30 under → wait: 15:30 is 30s over → 0.5');

/* ============ 16.2 Ranking ============ */
console.log('--- 16.2 ranking ---');
{
  const r = E.rankClasses([
    { classId: 'grade4', classTotal: 30, judgeMark: 5, timeDeduction: 0, failedCriteria: 0 },
    { classId: 'grade5', classTotal: 26, judgeMark: 3, timeDeduction: 2, failedCriteria: 0 },
    { classId: 'grade6', classTotal: 28.5, judgeMark: 5, timeDeduction: 1.5, failedCriteria: 0 },
    { classId: 'grade7', classTotal: 23, judgeMark: 2, timeDeduction: 4, failedCriteria: 0 }
  ]);
  eq(r.ranked[0].classId, 'grade4', 'rank1 highest total');
  eq(r.ranked[0].medal, '🥇', 'rank1 gold');
  eq(r.ranked[1].classId, 'grade6', 'rank2 = 28.5');
  eq(r.ranked[1].medal, '🥈', 'rank2 silver');
  eq(r.ranked[2].classId, 'grade5', 'rank3 = 26');
  eq(r.ranked[2].medal, '🥉', 'rank3 bronze');
  eq(r.ranked[3].classId, 'grade7', 'rank4 lowest');
  eq(r.ranked[3].medal, null, 'rank4 no medal');
  eq(r.unresolvedTies.length, 0, 'no ties');
}
{
  // tie-break: equal total → higher judge wins
  const r = E.rankClasses([
    { classId: 'a', classTotal: 26, judgeMark: 3, timeDeduction: 1, failedCriteria: 1 },
    { classId: 'b', classTotal: 26, judgeMark: 4, timeDeduction: 2, failedCriteria: 0 }
  ]);
  eq(r.ranked[0].classId, 'b', 'tie: higher judge mark first');
  // equal total+judge → lower time deduction
  const r2 = E.rankClasses([
    { classId: 'a', classTotal: 26, judgeMark: 3, timeDeduction: 2, failedCriteria: 0 },
    { classId: 'b', classTotal: 26, judgeMark: 3, timeDeduction: 1, failedCriteria: 0 }
  ]);
  eq(r2.ranked[0].classId, 'b', 'tie: lower time deduction first');
  // equal on all four → unresolved
  const r3 = E.rankClasses([
    { classId: 'a', classTotal: 26, judgeMark: 3, timeDeduction: 1, failedCriteria: 0 },
    { classId: 'b', classTotal: 26, judgeMark: 3, timeDeduction: 1, failedCriteria: 0 }
  ]);
  eq(r3.unresolvedTies.length, 1, 'full tie flagged unresolved');
  // admin order resolves
  const r4 = E.rankClasses([
    { classId: 'a', classTotal: 26, judgeMark: 3, timeDeduction: 1, failedCriteria: 0 },
    { classId: 'b', classTotal: 26, judgeMark: 3, timeDeduction: 1, failedCriteria: 0 }
  ], ['b', 'a']);
  eq(r4.ranked[0].classId, 'b', 'admin order applied');
}
{
  // absent → total 0, no judge, no medal
  const r = E.rankClasses([
    { classId: 'a', classTotal: 30, judgeMark: 5, timeDeduction: 0, failedCriteria: 0 },
    { classId: 'b', classTotal: 25, judgeMark: 4, timeDeduction: 0, failedCriteria: 0 },
    { classId: 'c', classTotal: 20, judgeMark: 3, timeDeduction: 0, failedCriteria: 0 },
    { classId: 'd', classTotal: 0, judgeMark: null, timeDeduction: 0, failedCriteria: 0, absent: true }
  ]);
  const d = r.ranked.find(x => x.classId === 'd');
  eq(d.rank, 4, 'absent ranks last');
  eq(d.medal, null, 'absent no medal');
}

/* ============ workflow: full round ============ */
console.log('--- workflow setup ---');
S.loginAdmin('admin', 'admin12345');

// 9. criteria save auto-derives systemTotal/roundTotal; Open blocks a seeded mismatch
{
  const cr = T.createSeason({ name: 'Mawsimka 2026', roundsPlanned: 2 });
  ok(cr.ok, 'season created');
  const season = T.activeSeason();
  const rounds = T.listRounds(season.id);
  eq(rounds.length, 2, '2 rounds created');
  const auto = T.updateRoundSetup(rounds[1].id, {
    criteria: [
      { id: 'CR1', label: 'A', points: 7 },
      { id: 'CR2', label: 'B', points: 7 },
      { id: 'CR3', label: 'C', points: 8 }
    ]
  });
  ok(auto.ok, 'criteria saved, totals auto-derived: ' + (auto.error || 'ok'));
  const r2 = T.getRound(rounds[1].id);
  eq(r2.settings.systemTotal, 26, 'systemTotal derived = 22 + cap 4');
  eq(r2.settings.roundTotal, 31, 'roundTotal derived = 26 + judge 5');
  /* restore default criteria so downstream summary sees equal round totals */
  const restore = T.updateRoundSetup(rounds[1].id, {
    criteria: T.DEFAULT_CRITERIA.map((c, i) => ({ id: 'CR' + (i + 1), label: c.label, points: c.points }))
  });
  ok(restore.ok, 'round 2 criteria restored: ' + (restore.error || 'ok'));
  eq(T.getRound(rounds[1].id).settings.roundTotal, 30, 'round 2 roundTotal back to 30');
  // seed a mismatched systemTotal directly → Open must still block
  const raw = JSON.parse(localStorage.getItem('gallayr_taabuur_db_v1'));
  raw.rounds.find(x => x.id === rounds[0].id).settings.systemTotal = 99;
  localStorage.setItem('gallayr_taabuur_db_v1', JSON.stringify(raw));
  ok(!T.openRound(rounds[0].id).ok, 'seeded mismatch blocks Open');
  const raw2 = JSON.parse(localStorage.getItem('gallayr_taabuur_db_v1'));
  raw2.rounds.find(x => x.id === rounds[0].id).settings.systemTotal = 25;
  localStorage.setItem('gallayr_taabuur_db_v1', JSON.stringify(raw2));
  const good = T.updateRoundSetup(rounds[0].id, { date: '2026-02-01' });
  ok(good.ok, 'valid setup saved');
  ok(T.openRound(rounds[0].id).ok, 'round 1 opened');
  ok(!T.openRound(rounds[0].id).ok, 'cannot open twice');
}

const season = T.activeSeason();
const round = T.listRounds(season.id)[0];
const R1 = round.id;

// permissions: grant teachers
T.setTeacherPerms('TCH001', { view: true, add: true, edit: true, accessSeason: false, classes: [], rounds: 'all', ownClass: true }); // grade5,grade6 own
T.setTeacherPerms('TCH004', { view: true, add: true, edit: false, accessSeason: false, classes: ['grade4', 'grade7'], rounds: 'all', ownClass: true }); // explicit scope
T.setTeacherPerms('TCH002', { view: true, add: true, edit: false, accessSeason: false, classes: ['grade4', 'grade7'], rounds: 'all', ownClass: false }); // own class blocked (owns grade7)
T.setTeacherPerms('TCH005', { view: true, add: true, edit: true, accessSeason: false, classes: ['grade4'], rounds: [R1], ownClass: false }); // publish candidate (add+edit)

function studentsOfClass(compId) {
  const cc = T.COMP_CLASSES.find(c => c.id === compId);
  return S.listStudents({ className: cc.schoolClass, status: 'active' });
}

/* ============ 16.3 students & xiriiriye ============ */
console.log('--- 16.3 students & xiriiriye ---');
S.setSession({ role: 'teacher', id: 'TCH001', name: 'Fatima Hassan', at: Date.now() });
{
  const r = T.searchStudents(R1, 'grade5', '');
  ok(r.ok, 'TCH001 can search own class grade5');
  ok(r.students.every(s => s.className === 'Grade 5'), 'results only from Grade 5');
  const denied = T.searchStudents(R1, 'grade4', '');
  ok(!denied.ok, 'TCH001 cannot search grade4 (out of scope)');
}
S.setSession({ role: 'teacher', id: 'TCH004', name: 'Mohamed Jama', at: Date.now() });
{
  const r = T.searchStudents(R1, 'grade4', '');
  ok(r.ok, 'TCH004 with explicit grade4 scope can search');
}
// ownClass=false blocks own class even when explicitly listed
S.setSession({ role: 'teacher', id: 'TCH002', name: 'Abdirahman Ali', at: Date.now() });
{
  const own = T.searchStudents(R1, 'grade7', '');
  ok(!own.ok, 'ownClass=false blocks own class grade7 even when listed');
  const other = T.searchStudents(R1, 'grade4', '');
  ok(other.ok, 'non-own listed class still allowed');
  /* demote TCH002 to View-only for the permission checks */
  S.loginAdmin('admin', 'admin12345');
  T.setTeacherPerms('TCH002', { view: true, add: false, edit: false, accessSeason: false, classes: [], rounds: 'all', ownClass: true });
}
S.setSession({ role: 'teacher', id: 'TCH002', name: 'Abdirahman Ali', at: Date.now() });
{
  const r = T.searchStudents(R1, 'grade5', '');
  ok(!r.ok && /Add/.test(r.error), 'View-only teacher denied search: ' + r.error);
  const save = T.saveStudentMarks({ roundId: R1, classId: 'grade5', ratings: [] });
  ok(!save.ok, 'View-only teacher denied saveStudentMarks');
  const cm = T.saveClassMarks({ roundId: R1, classId: 'grade5', judgeMark: 3 });
  ok(!cm.ok, 'View-only teacher denied saveClassMarks');
  /* Saxitaan #4: view-only sees every round (statuses only) but no scores */
  eq(T.listRounds(season.id).length, 2, 'view-only listRounds sees ALL rounds incl. draft');
  eq(T.roundsForTeacher('TCH002').length, 2, 'view-only roundsForTeacher sees ALL rounds');
  const mon = T.monitorRound(R1);
  ok(!mon.ok && /assigned/i.test(mon.error), 'view-only monitorRound denied (round open): ' + (mon && mon.error));
  ok(!T.finalizationStatus(R1).ok, 'view-only finalizationStatus denied');
}

// student not found → no creation
S.setSession({ role: 'teacher', id: 'TCH004', name: 'Mohamed Jama', at: Date.now() });
{
  const r = T.searchStudents(R1, 'grade4', 'NOBODY99');
  ok(r.ok && r.students.length === 0, 'unknown query → 0 results (no student created)');
  const before = S.listStudents({}).length;
  const bad = T.saveStudentMarks({ roundId: R1, classId: 'grade4', ratings: [{ studentId: 'STD999999', rating: 3 }] });
  ok(!bad.ok && /not found/i.test(bad.error), 'unknown student rejected: ' + bad.error);
  eq(S.listStudents({}).length, before, 'no student record created by teacher');
}

// one participation per round, ratings stored
{
  const st = studentsOfClass('grade4');
  const a = T.saveStudentMarks({
    roundId: R1, classId: 'grade4',
    ratings: [{ studentId: st[0].id, rating: 3 }, { studentId: st[1].id, rating: 1 }]
  });
  ok(a.ok && a.participants === 2, 'two participants saved');
  // select same student again with different rating → still 2 participants, rating updated
  const b = T.saveStudentMarks({ roundId: R1, classId: 'grade4', ratings: [{ studentId: st[0].id, rating: 2 }] });
  ok(b.ok && b.participants === 2, 'duplicate selection keeps 1 participation each');
  const db = T._read();
  const p0 = db.participations.find(p => p.roundId === R1 && p.studentId === st[0].id);
  eq(p0.rating, 2, 'rating updated in place');
  eq(db.participations.filter(p => p.roundId === R1 && p.studentId === st[0].id).length, 1,
    'unique (round, student) participation');
  eq(p0.rating === 1 || p0.rating === 2 || p0.rating === 3, true, 'rating in {1,2,3}');
  // bad rating rejected
  const bad = T.saveStudentMarks({ roundId: R1, classId: 'grade4', ratings: [{ studentId: st[2].id, rating: 5 }] });
  ok(!bad.ok && /Rating/.test(bad.error), 'rating 5 rejected');
  // cross-class student rejected
  const other = studentsOfClass('grade5')[0];
  const cross = T.saveStudentMarks({ roundId: R1, classId: 'grade4', ratings: [{ studentId: other.id, rating: 3 }] });
  ok(!cross.ok && /does not belong/.test(cross.error), 'cross-class rating rejected');
}

// xiriiriye rules
{
  const st = studentsOfClass('grade4');
  const wrongClass = studentsOfClass('grade5')[0];
  const bad = T.saveStudentMarks({
    roundId: R1, classId: 'grade4',
    ratings: [], xiriiriye: { studentId: wrongClass.id }
  });
  ok(!bad.ok && /same class/.test(bad.error), 'xiriiriye must belong to class');
  const good = T.saveStudentMarks({
    roundId: R1, classId: 'grade4',
    ratings: [], xiriiriye: { studentId: st[2].id }
  });
  ok(good.ok, 'xiriiriye designated');
  const db = T._read();
  const xr = db.xiriiriye.find(x => x.roundId === R1 && x.classId === 'grade4');
  eq(xr.studentId, st[2].id, 'one xiriiriye per class+round');
  eq(xr.participated, true, 'xiriiriye participation auto-confirmed');
  ok(db.participations.some(p => p.roundId === R1 && p.studentId === st[2].id),
    'xiriiriye auto-counted as participant');
  // re-designation replaces, does not duplicate
  T.saveStudentMarks({ roundId: R1, classId: 'grade4', ratings: [], xiriiriye: { studentId: st[3].id } });
  const db2 = T._read();
  const xrs = db2.xiriiriye.filter(x => x.roundId === R1 && x.classId === 'grade4');
  eq(xrs.length, 1, 'still exactly one xiriiriye record');
  eq(xrs[0].studentId, st[3].id, 're-designation replaced');
  ok(db2.participations.some(p => p.roundId === R1 && p.studentId === st[3].id),
    're-designated xiriiriye auto-counted');
  // submit needs no participation confirmation step (auto-counted)
  const sub = T.submitStudentMarks(R1, 'grade4');
  ok(sub.ok, 'student marks submitted without confirmation step: ' + (sub.error || 'ok'));
  // participation count = distinct students (st0, st1 + auto-added st2, st3)
  const db3 = T._read();
  eq(db3.participations.filter(p => p.roundId === R1).length, 4, 'participation count = distinct students');
}

/* ============ 16.4 permissions ============ */
console.log('--- 16.4 permissions ---');
{
  // teacher without accessSeason cannot create rounds / criteria / open
  const r = T.createRound(season.id, {});
  ok(!r.ok && /Access Season/.test(r.error), 'teacher cannot create round: ' + r.error);
  const s = T.updateRoundSetup(R1, { criteria: [{ id: 'CR1', label: 'X', points: 7 }, { id: 'CR2', label: 'Y', points: 7 }, { id: 'CR3', label: 'Z', points: 7 }] });
  ok(!s.ok && /Access Season/.test(s.error), 'teacher cannot change criteria: ' + s.error);
  const o = T.openRound(T.listRounds(season.id)[1].id);
  ok(!o.ok && /Access Season/.test(o.error), 'teacher cannot open round: ' + o.error);

  // edit requires add
  S.loginAdmin('admin', 'admin12345');
  T.setTeacherPerms('TCH006', { view: true, add: false, edit: true, accessSeason: false, classes: ['grade4'], rounds: 'all', ownClass: false });
  S.setSession({ role: 'teacher', id: 'TCH006', name: 'Yusuf Omar', at: Date.now() });
  const e = T.saveClassMarks({ roundId: R1, classId: 'grade4', judgeMark: 3 }, 'trying');
  ok(!e.ok && /Add/.test(e.error), 'edit without add → denied (' + e.error + ')');
}

/* ============ class marks submit rules (16.1 #7,#8) ============ */
console.log('--- class marks submit rules ---');
S.setSession({ role: 'teacher', id: 'TCH004', name: 'Mohamed Jama', at: Date.now() });
{
  // 8: pending criteria blocks submit
  const st = studentsOfClass('grade4');
  T.saveClassMarks({ roundId: R1, classId: 'grade4', startAt: '2026-02-01T10:00:00', endAt: '2026-02-01T10:15:00', judgeMark: 4 });
  const r1 = T.submitClassMarks(R1, 'grade4');
  ok(!r1.ok && /criteria/i.test(r1.error), 'pending criteria blocks submit: ' + r1.error);

  // answer criteria
  T.saveClassMarks({
    roundId: R1, classId: 'grade4',
    criteriaResults: [
      { criterionId: 'CR1', result: 'fulfilled' },
      { criterionId: 'CR2', result: 'fulfilled' },
      { criterionId: 'CR3', result: 'notFulfilled' }
    ]
  });
  // 7: start after end rejected
  const badTime = T.saveClassMarks({ roundId: R1, classId: 'grade4', startAt: '2026-02-01T11:00:00', endAt: '2026-02-01T10:00:00' });
  ok(!badTime.ok && /after start/.test(badTime.error), 'end<start rejected: ' + badTime.error);

  // missing times block submit (clear times first)
  T.saveClassMarks({ roundId: R1, classId: 'grade4', startAt: '', endAt: '' });
  const noTime = T.submitClassMarks(R1, 'grade4');
  ok(!noTime.ok && /Start and End/.test(noTime.error), 'submit without times blocked: ' + noTime.error);

  // restore valid times + submit
  T.saveClassMarks({ roundId: R1, classId: 'grade4', startAt: '2026-02-01T10:00:00', endAt: '2026-02-01T10:15:00' });
  const sub = T.submitClassMarks(R1, 'grade4');
  ok(sub.ok, 'class marks submitted');
  const preview = T.previewClassScore(R1, 'grade4');
  eq(preview.systemScore, 18, 'preview system 18 (7-pt failed, 15:00, judge 4)');
  eq(preview.classTotal, 22, 'preview total 22');

  // data persisted
  const cr = T._getClassResult(T._read(), R1, 'grade4');
  eq(cr.classTotal, 22, 'stored classTotal 22');
  eq(cr.status, 'submitted', 'status submitted');

  // teacher without edit cannot correct after submit
  S.setSession({ role: 'teacher', id: 'TCH004', name: 'Mohamed Jama', at: Date.now() });
  const corr = T.editSubmittedClass({ roundId: R1, classId: 'grade4', judgeMark: 5 }, 'fix judge');
  ok(!corr.ok && /Edit/.test(corr.error), 'no-edit teacher denied correction: ' + corr.error);
}

/* ============ fill remaining three classes ============ */
console.log('--- fill other classes ---');
function fillClass(teacherId, compId, judge, times, ratings, roundId) {
  const rid = roundId || R1;
  S.setSession({ role: 'teacher', id: teacherId, name: 'x', at: Date.now() });
  const st = studentsOfClass(compId);
  const xr = T.saveStudentMarks({
    roundId: rid, classId: compId,
    ratings: ratings.map((rt, i) => ({ studentId: st[i].id, rating: rt })),
    xiriiriye: { studentId: st[0].id, participated: true }
  });
  if (!xr.ok) return xr;
  const sm = T.submitStudentMarks(rid, compId);
  if (!sm.ok) return sm;
  const cm = T.saveClassMarks({
    roundId: rid, classId: compId,
    startAt: times[0], endAt: times[1], judgeMark: judge,
    criteriaResults: [
      { criterionId: 'CR1', result: 'fulfilled' },
      { criterionId: 'CR2', result: 'fulfilled' },
      { criterionId: 'CR3', result: 'fulfilled' }
    ]
  });
  if (!cm.ok) return cm;
  return T.submitClassMarks(rid, compId);
}
// TCH001 owns grade5+grade6; TCH004 has grade7
ok(fillClass('TCH001', 'grade5', 3, ['2026-02-01T10:00:00', '2026-02-01T10:17:00'], [3, 2, 1]).ok, 'grade5 filled (17min → total 26)');
ok(fillClass('TCH001', 'grade6', 5, ['2026-02-01T10:00:00', '2026-02-01T10:12:00'], [3, 3, 2]).ok, 'grade6 filled (12min → total 28.5)');
ok(fillClass('TCH004', 'grade7', 2, ['2026-02-01T10:00:00', '2026-02-01T10:25:00'], [1, 1, 1]).ok, 'grade7 filled (25min → total 23)');

{
  const db = T._read();
  eq(db.classResults.filter(c => c.roundId === R1 && c.status === 'submitted').length, 4, 'all four classes submitted');
}

/* ============ finalization ============ */
console.log('--- finalization ---');
S.loginAdmin('admin', 'admin12345');
{
  const st = T.finalizationStatus(R1);
  ok(st.ok, 'finalization status loads');
  eq(st.classes.reduce((n, c) => n + c.xiriiriyeCount, 0), 4, 'xiriiriye count 4/4');
  ok(!st.bestStudent, 'best student not chosen yet');
  ok(!st.ready, 'not ready before winner selection');
  ok(st.blockers.some(b => /Best Student/.test(b)), 'blocker mentions Best Student');
  ok(st.goodStudents.length === 3, 'Good-rated candidates only: ' + st.goodStudents.length);
  ok(st.goodStudents.every(c => c.rating === 3), 'no Medium/Low in Best Student list');
  ok(st.xCandidates.length === 4, 'xiriiriye candidates = participated only: ' + st.xCandidates.length);
}

// teacher without Edit cannot finalize (TCH004: add only)
S.setSession({ role: 'teacher', id: 'TCH004', name: 'Mohamed', at: Date.now() });
{
  const r = T.selectBestStudent(R1, { studentId: 'x' });
  ok(!r.ok && /Add and Edit/.test(r.error), 'add-only teacher denied winner selection: ' + r.error);
  const f = T.finalSubmit(R1);
  ok(!f.ok && /Add and Edit/.test(f.error), 'add-only teacher denied final submit: ' + f.error);
  ok(!T.finalizationStatus(R1).canFinalize, 'add-only teacher canFinalize false');
}

// teacher without Add cannot finalize either (TCH006: edit only)
S.setSession({ role: 'teacher', id: 'TCH006', name: 'Yusuf Omar', at: Date.now() });
{
  const r = T.selectBestStudent(R1, { studentId: 'x' });
  ok(!r.ok && /Add and Edit/.test(r.error), 'edit-only teacher denied winner selection: ' + r.error);
}

// admin can select; final submit without decisions denied
S.loginAdmin('admin', 'admin12345');
{
  const early = T.finalSubmit(R1);
  ok(!early.ok && /Best Student/.test(early.error), 'final submit without winners denied');
}

// add+edit teacher (TCH005, round scope R1) publishes — no Finalizer assignment needed
T.setTeacherPerms('TCH005', { view: true, add: true, edit: true, accessSeason: false, classes: ['grade4'], rounds: [R1], ownClass: false });
S.setSession({ role: 'teacher', id: 'TCH005', name: 'Amina', at: Date.now() });
{
  const st = T.finalizationStatus(R1);
  ok(st.canFinalize, 'add+edit teacher can finalize');
  const stStudents = T.finalizationStatus(R1).goodStudents;
  const pick = T.selectBestStudent(R1, { studentId: stStudents[0].studentId });
  ok(pick.ok, 'add+edit teacher selects Best Student: ' + (pick.ok ? 'ok' : pick.error));
  const xCands = T.finalizationStatus(R1).xCandidates;
  ok(xCands.length > 0, 'has xiriiriye candidates');
  const pickX = T.selectBestXiriiriye(R1, { studentId: xCands[0].studentId });
  ok(pickX.ok, 'add+edit teacher selects Best Xiriiriye: ' + (pickX.ok ? 'ok' : pickX.error));
  const fs = T.finalSubmit(R1);
  ok(fs.ok, 'add+edit teacher final submit → publish: ' + (fs.ok ? 'ok' : fs.error));
  const pubNote = S.listNotifications().find(n => n.type === 'taabuur');
  ok(!!pubNote && pubNote.audience === 'teachers', 'teacher-triggered Taabuur publish emits teachers-audience notification');
  ok(!!pubNote && /^taabuurResult\//.test(pubNote.route), 'publish notification routes to the round result: ' + (pubNote && pubNote.route));
}

/* ============ publish & privacy (16.5) ============ */
console.log('--- publish & privacy ---');
{
  const db = T._read();
  const r = db.rounds.find(x => x.id === R1);
  eq(r.status, 'published', 'round published immediately');
  ok(!!r.publishedAt && !!r.publishedBy, 'published timestamp + by saved');

  // double publish denied (idempotent: no second write)
  const again = T.finalSubmit(R1);
  ok(!again.ok && /already published/.test(again.error), 'double final submit rejected');

  // class results ranked with medals
  const pub = T.publicRoundResult(R1);
  ok(!!pub, 'public result available after publish');
  eq(pub.results[0].classId, 'grade6', 'grade6 wins (28.5)');
  eq(pub.results[0].medal, '🥇', 'gold to grade6');
  ok(pub.results.every(x => x.rank >= 1 && x.rank <= 4), 'ranks 1-4 present');
  ok(!!pub.bestStudent && !!pub.bestStudent.name, 'public shows Best Student');
  ok(!!pub.bestXiriiriye && !!pub.bestXiriiriye.name, 'public shows Best Xiriiriye');
  // public result does not expose individual student ratings
  const flat = JSON.stringify(pub);
  ok(!/"rating":/.test(flat), 'no individual ratings in public payload');
  ok(!/STD\d/.test(flat), 'no student IDs (STD####) in public payload');

  ok(pub.settings && pub.settings.systemTotal === 25, 'public result carries settings');
  ok(typeof pub.bestStudentCount === 'number', 'public result carries best-student count');
  ok(pub.results.every(x => Array.isArray(x.criteria) && x.criteria.length === 3), 'public result carries criteria breakdown');
  ok(pub.results.every(x => typeof x.elapsedSeconds === 'number'), 'public result carries duration');
  const cardHTML = T.publishedResultHTML(pub);
  ok(/taab-results\b/.test(cardHTML), 'renderer outputs results shell');
  ok((cardHTML.match(/taab-result-card/g) || []).length === 4, 'renderer outputs four result cards');
  ok(/taab-tone-gold/.test(cardHTML) && /taab-tone-silver/.test(cardHTML) && /taab-tone-bronze/.test(cardHTML) && /taab-tone-quiet/.test(cardHTML), 'renderer assigns rank tones');
  ok(/Score breakdown/.test(cardHTML), 'renderer exposes stored score breakdown');
  ok(/data-count=/.test(cardHTML), 'renderer marks totals for animation');
  ok(!/STD\d/.test(cardHTML), 'renderer does not leak student IDs');
  const compactHTML = T.publishedResultHTML(pub, { header: false, compact: true });
  ok(/taab-results-compact/.test(compactHTML), 'compact renderer mode works');
  ok(!/aria-labelledby/.test(compactHTML), 'headerless renderer omits dangling aria label');
  ok(/not published/i.test(T.publishedResultHTML(null)), 'unavailable state renders');

  // unpublished round not exposed (fetch by id regardless of session scope)
  const otherId = T._read().rounds.find(x => x.roundNumber === 2).id;
  eq(T.publicRoundResult(otherId), null, 'unpublished round → no public result');

  // view-only teacher sees published result
  S.setSession({ role: 'teacher', id: 'TCH002', name: 'Abdirahman', at: Date.now() });
  const vr = T.publicRoundResult(R1);
  ok(!!vr, 'view teacher sees published result');
  const er = T.searchStudents(R1, 'grade5', '');
  ok(!er.ok, 'view teacher still cannot enter marks after publish');
  /* Saxitaan #4: published round monitorable by view-only; scores still gated */
  const mp = T.monitorRound(R1);
  ok(mp.ok, 'view-only monitorRound allowed for published round');
  ok(!T.finalizationStatus(R1).ok, 'view-only finalizationStatus denied after publish');
  ok(T.previewClassScore(R1, 'grade5') === null, 'view-only previewClassScore → null even with data');
  ok(!T.overview().ok, 'teacher denied admin overview');
  S.loginAdmin('admin', 'admin12345');
  ok(T.overview().ok, 'admin overview works');
  /* 2b: overview lists back the Participants / Xiriiriye tab cards */
  const ov = T.overview();
  eq(ov.participationList.length, ov.participationCount, 'overview participation list matches card count');
  eq(ov.xiriiriyeList.length, ov.xDesignated, 'overview xiriiriye list matches designated count');
  eq(ov.xiriiriyeList.filter(x => x.confirmed).length, ov.xConfirmed, 'overview confirmed xiriiriye matches card');
  ok(ov.participationList.every(p => typeof p.name === 'string' && p.name), 'participation rows carry student names');
  ok(ov.participationList.every(p => Array.isArray(p.rounds) && typeof p.count === 'number'), 'participation rows are per-student (rounds/count), shared with teacher dashboards');
  ok(ov.xiriiriyeList.every(x => typeof x.roundNumber === 'number' && typeof x.confirmed === 'boolean'), 'xiriiriye rows stay designation-level (season + published rounds)');
  S.setSession({ role: 'teacher', id: 'TCH002', name: 'Abdirahman', at: Date.now() });
}

/* ============ reopen ============ */
console.log('--- reopen ---');
S.setSession({ role: 'teacher', id: 'TCH005', name: 'Amina', at: Date.now() });
{
  const r = T.reopenRound(R1, 'teacher trying');
  ok(!r.ok && /administrator/.test(r.error), 'teacher cannot reopen');
}
S.loginAdmin('admin', 'admin12345');
{
  const noReason = T.reopenRound(R1, '');
  ok(!noReason.ok && /reason/.test(noReason.error), 'reopen requires reason');
  const r = T.reopenRound(R1, 'judge mark dispute');
  ok(r.ok, 'admin reopen with reason');
  const db = T._read();
  const roundDb = db.rounds.find(x => x.id === R1);
  eq(roundDb.status, 'reopened', 'status reopened');
  eq(roundDb.history.length, 1, 'published snapshot preserved in history');
  ok(roundDb.history[0].results.length === 4, 'history keeps 4 class results');
  // old public result gone while reopened
  eq(T.publicRoundResult(R1), null, 'reopened round not public');

  // edit after reopen with reason (teacher with edit + grade4 scope = TCH005)
  S.setSession({ role: 'teacher', id: 'TCH005', name: 'Amina', at: Date.now() });
  const noEd = T.editSubmittedClass({ roundId: R1, classId: 'grade4', judgeMark: 5 });
  ok(!noEd.ok && /reason/.test(noEd.error), 'correction without reason denied');
  const ed = T.editSubmittedClass({ roundId: R1, classId: 'grade4', judgeMark: 5 }, 'admin asked for fix');
  ok(ed.ok, 'correction with reason saved (edit permission)');
  const cr2 = T._getClassResult(T._read(), R1, 'grade4');
  eq(cr2.status, 'inProgress', 'class back to inProgress after correction');
  eq(cr2.classMarks, 'reopened', 'class marks reopened');
  // resubmit
  const rs = T.submitClassMarks(R1, 'grade4');
  ok(rs.ok, 'resubmitted after correction');
  const cr3 = T._getClassResult(T._read(), R1, 'grade4');
  eq(cr3.classTotal, 23, 'judge 5 → system 18 + 5 = 23');
}

/* ============ 16.5 final submit gates ============ */
console.log('--- final submit gates ---');
S.loginAdmin('admin', 'admin12345');
{
  // after reopen, best selections still on record → republish works
  const fs = T.finalSubmit(R1);
  ok(fs.ok, 'republish after corrections: ' + (fs.ok ? 'ok' : fs.error));
  const pub = T.publicRoundResult(R1);
  const g4 = pub.results.find(x => x.classId === 'grade4');
  eq(g4.classTotal, 23, 'grade4 total now 23 (judge 5, 7-pt fail, 15:00)');
  eq(pub.results[0].classId, 'grade6', 'winner unchanged');

  // gate: class not submitted → denied (use round 2)
  const r2 = T.listRounds(season.id)[1];
  ok(T.openRound(r2.id).ok, 'round 2 opened');
  const gate = T.finalSubmit(r2.id);
  ok(!gate.ok && /Submitted or Absent/.test(gate.error), 'gate: classes incomplete → ' + gate.error);
}

/* ============ absent class ============ */
console.log('--- absent ---');
{
  const r2 = T.listRounds(season.id)[1];
  S.loginAdmin('admin', 'admin12345');
  const abs = T.markAbsent(r2.id, 'grade4', 'team travelling');
  ok(abs.ok, 'admin marks absent');
  const cr = T._getClassResult(T._read(), r2.id, 'grade4');
  eq(cr.classTotal, 0, 'absent total 0');
  eq(cr.judgeMark, null, 'absent no judge mark');
  // fill other three
  ok(fillClass('TCH001', 'grade5', 5, ['2026-02-08T10:00:00', '2026-02-08T10:15:00'], [3, 3, 3], r2.id).ok, 'r2 grade5');
  ok(fillClass('TCH001', 'grade6', 4, ['2026-02-08T10:00:00', '2026-02-08T10:15:00'], [2, 2, 2], r2.id).ok, 'r2 grade6');
  ok(fillClass('TCH004', 'grade7', 3, ['2026-02-08T10:00:00', '2026-02-08T10:16:00'], [1, 2, 3], r2.id).ok, 'r2 grade7');
  const st = T.finalizationStatus(r2.id);
  const absClass = st.classes.find(c => c.classId === 'grade4');
  eq(absClass.status, 'absent', 'absent class needs no blockers');
  eq(absClass.blockers.length, 0, 'absent class blocker-free');
  ok(st.goodStudents.length >= 1, 'good candidates exist in r2');
  // grade7 xiriiriye: participated true, grade6 xiriiriye participated true, grade5 true → 3 participated + absent → count?
  const xCount = st.classes.reduce((n, c) => n + (c.xiriiriyeCount || 0), 0);
  eq(xCount, 3, 'xiriiriye participated count 3 (absent class none)');
  S.loginAdmin('admin', 'admin12345');
  ok(T.selectBestStudent(r2.id, { studentId: st.goodStudents[0].studentId }).ok, 'admin selects best student r2');
  T.selectBestXiriiriye(r2.id, { studentId: st.xCandidates[0].studentId });
  const fs = T.finalSubmit(r2.id);
  ok(fs.ok, 'round 2 published with absent class: ' + (fs.ok ? 'ok' : fs.error));
  const pub = T.publicRoundResult(r2.id);
  const a4 = pub.results.find(x => x.classId === 'grade4');
  ok(a4.absent && a4.medal === null && a4.classTotal === 0, 'absent shown, no medal');
}

/* ============ no-award decision ============ */
console.log('--- no-award ---');
{
  // create round 3, fill with NO good-rated students
  const seasonNow = T.activeSeason();
  // need 3rd round: update season roundsPlanned (still all draft? r1,r2 published → locked!)
  // season update blocked once rounds opened; create new season instead after archiving? Use direct approach:
  // We can't add rounds to this season (updateSeason requires all draft). So test no-award via admin path on a fresh season.
}

/* ============ persistence across sessions ============ */
console.log('--- persistence ---');
{
  const before = JSON.parse(localStorage.getItem('gallayr_taabuur_db_v1'));
  S.clearSession();
  S.loginAdmin('admin', 'admin12345');
  const after = T.listRounds(T.activeSeason().id);
  eq(after.filter(r => r.status === 'published').length, 2, 'published rounds persist after logout/login');
  eq(after.length, 2, 'rounds persist');
}

/* ============ season summary & export ============ */
console.log('--- season summary & exports ---');
S.loginAdmin('admin', 'admin12345');
{
  const seasonNow = T.activeSeason();
  const sum = T.seasonSummary(seasonNow.id);
  ok(sum.ok, 'summary loads');
  eq(sum.roundsPlayed, 2, 'two published rounds');
  eq(sum.scoringRule, 'sum', 'auto rule → sum (equal round totals)');
  const g6 = sum.classes.find(c => c.classId === 'grade6');
  ok(g6.score > 0, 'grade6 season score > 0');
  eq(sum.classes[0].rank, 1, 'top class ranked 1');
  ok(g6.medals['🥇'] >= 1, 'gold medal counted in summary');
  ok(sum.winners.length === 2, 'winner history for 2 rounds');
  ok(sum.winners.every(w => w.bestStudent), 'best student history kept');
  ok(sum.participation.length > 0, 'participation history present');

  // exports match stored data (CSV content check)
  const db = T._read();
  const r1 = db.rounds.find(r => r.roundNumber === 1);
  const rows = [];
  // reproduce export rows without triggering download (no Blob in node): call internals
  const ranking = E.rankClasses(T.COMP_CLASSES.map(cc => {
    const cr = db.classResults.find(c => c.roundId === r1.id && c.classId === cc.id);
    return {
      classId: cc.id,
      classTotal: cr && cr.classTotal != null ? cr.classTotal : 0,
      judgeMark: cr ? cr.judgeMark : null,
      timeDeduction: cr && cr.timeDeduction != null ? cr.timeDeduction : 0,
      failedCriteria: cr && cr.failedCriteria != null ? cr.failedCriteria : 0,
      absent: !!cr && cr.status === 'absent'
    };
  }), null);
  const stored = db.classResults.filter(c => c.roundId === r1.id);
  ok(ranking.ranked.every(r => {
    const cr = stored.find(c => c.classId === r.classId);
    return cr && cr.classTotal === r.classTotal && cr.rank === r.rank;
  }), 'export ranking matches stored results');
}

/* ============ audit trail ============ */
console.log('--- audit ---');
{
  const a = T.listAudit(100);
  ok(a.ok && a.entries.length > 10, 'audit entries recorded: ' + a.entries.length);
  const actions = a.entries.map(e => e.action);
  ok(actions.includes('round.publish'), 'publish audited');
  ok(actions.includes('round.reopen'), 'reopen audited');
  ok(actions.includes('permissions.set'), 'permission changes audited');
  ok(actions.includes('season.create'), 'season create audited');
  const editEntry = a.entries.find(e => e.action === 'classMarks.correct');
  ok(!!editEntry && !!editEntry.reason, 'correction has reason in audit');
  ok(!!a.entries.find(e => e.action === 'class.absent'), 'absent marked in audit');
}

/* ============ extra open-validation & bad flows ============ */
console.log('--- extra validations ---');
S.loginAdmin('admin', 'admin12345');
{
  // createSeason while active exists → denied
  const dup = T.createSeason({ name: 'Another' });
  ok(!dup.ok && /active season/.test(dup.error), 'no two active seasons');
  // archive allowed once all rounds are closed/published, then blocked with an open round
  const seasonNow = T.activeSeason();
  const arch = T.archiveSeason(seasonNow.id, 'all rounds done');
  ok(arch.ok, 'archive allowed when every round is published/closed: ' + (arch.ok ? 'ok' : arch.error));
  ok(T.createSeason({ name: 'Mawsimka Cusub' }).ok, 'new season starts after archive');
  const s2 = T.activeSeason();
  const rnew = T.listRounds(s2.id)[0];
  ok(T.openRound(rnew.id).ok, 'new season round opened');
  const arch2 = T.archiveSeason(s2.id, 'too early');
  ok(!arch2.ok && /open|publish/i.test(arch2.error), 'archive blocked with open round: ' + arch2.error);
  // second teacher with add cannot enter out-of-scope class via direct API
  S.setSession({ role: 'teacher', id: 'TCH001', name: 'Fatima', at: Date.now() });
  const out = T.saveClassMarks({ roundId: rnew.id, classId: 'grade7', judgeMark: 4 });
  ok(!out.ok && /not assigned/.test(out.error), 'out-of-scope class denied to TCH001: ' + out.error);
  // non-admin cannot set permissions
  const p = T.setTeacherPerms('TCH001', { view: true, add: false });
  ok(!p.ok && /administrator/.test(p.error), 'teacher cannot change permissions');
  // non-admin cannot mark absent
  const ab = T.markAbsent(R1, 'grade5', '');
  ok(!ab.ok && /administrator/.test(ab.error), 'teacher cannot mark absent');
  // non-edit teacher cannot resolve tie
  S.setSession({ role: 'teacher', id: 'TCH004', name: 'Mohamed Jama', at: Date.now() });
  const tie = T.resolveTie(R1, ['grade4', 'grade5', 'grade6', 'grade7'], 'x');
  ok(!tie.ok && /Edit permission/.test(tie.error), 'teacher without Edit cannot resolve tie: ' + tie.error);
}

/* ============ round workflow status (Master Plan §11.1) ============ */
console.log('--- round workflow status ---');
S.loginAdmin('admin', 'admin12345');
{
  const freshSeason = T.activeSeason();
  const freshRound = T.listRounds(freshSeason.id).filter(r => r.status === 'open')[0];
  ok(Boolean(freshRound), 'found the fresh open round');
  const rid = freshRound.id;
  eq(T.getRound(rid).status, 'open', 'fresh round is Open');

  /* first entry → In Progress */
  const st4 = studentsOfClass('grade4');
  const sm = T.saveStudentMarks({
    roundId: rid, classId: 'grade4',
    ratings: [{ studentId: st4[0].id, rating: 3 }],
    xiriiriye: { studentId: st4[1].id, participated: true }
  });
  ok(sm.ok, 'first class entry saved: ' + (sm.ok ? 'ok' : sm.error));
  eq(T.getRound(rid).status, 'inProgress', 'round → In Progress after first entry');

  /* fill remaining classes → Ready for Finalization */
  ok(fillClass('TCH004', 'grade4', 4, ['2026-03-01T10:00:00', '2026-03-01T10:15:00'], [3, 2, 1], rid).ok, 'grade4 filled on new round');
  ok(fillClass('TCH001', 'grade5', 3, ['2026-03-01T10:00:00', '2026-03-01T10:14:00'], [3, 2, 2], rid).ok, 'grade5 filled on new round');
  ok(fillClass('TCH001', 'grade6', 5, ['2026-03-01T10:00:00', '2026-03-01T10:13:00'], [3, 3, 2], rid).ok, 'grade6 filled on new round');
  ok(fillClass('TCH004', 'grade7', 2, ['2026-03-01T10:00:00', '2026-03-01T10:20:00'], [1, 1, 1], rid).ok, 'grade7 filled on new round');
  eq(T.getRound(rid).status, 'ready', 'round → Ready for Finalization when all four submitted');

  /* correction → back to In Progress */
  S.loginAdmin('admin', 'admin12345');
  const re = T.reopenStudentMarks(rid, 'grade4', 'fix a rating');
  ok(re.ok, 'student marks reopened: ' + (re.ok ? 'ok' : re.error));
  eq(T.getRound(rid).status, 'inProgress', 'round → In Progress after correction');

  /* resubmit → Ready again */
  const rs = T.submitStudentMarks(rid, 'grade4');
  ok(rs.ok, 'student marks resubmitted: ' + (rs.ok ? 'ok' : rs.error));
  eq(T.getRound(rid).status, 'ready', 'round → Ready again after resubmit');

  /* published round must not be touched by the auto-advance */
  eq(T.getRound(R1).status, 'published', 'published round stays Published');
}

/* ============ Recycle Bin (additional fixes) ============ */
console.log('--- recycle bin ---');
S.loginAdmin('admin', 'admin12345');
{
  const s = T.activeSeason();
  const rounds = T.listRounds(s.id);
  ok(rounds.length >= 2, 'multiple rounds exist for delete tests');
  const target = rounds[rounds.length - 1];
  const targetId = target.id;
  const st5 = studentsOfClass('grade5')[0];

  function injectLinked(rid) {
    const raw = JSON.parse(mem[T.DB_KEY]);
    raw.classResults.push({ roundId: rid, classId: 'grade5', judgeMark: 3, systemScore: 20, classTotal: 23, criteriaResults: [] });
    raw.participations.push({ roundId: rid, classId: 'grade5', studentId: st5.id, rating: 3 });
    raw.xiriiriye.push({ roundId: rid, classId: 'grade5', studentId: st5.id, participated: true });
    mem[T.DB_KEY] = JSON.stringify(raw);
  }
  function rawDb() { return JSON.parse(mem[T.DB_KEY]); }
  function liveCount(rid) { return rawDb().classResults.filter(r => r.roundId === rid).length; }

  S.setSession({ role: 'teacher', id: 'TCH001', name: 'Fatima', at: Date.now() });
  ok(!T.listTrash().ok, 'teacher cannot open recycle bin');
  ok(!T.deleteRound(targetId).ok, 'teacher cannot delete round');
  ok(!T.restoreRound('TRH00001').ok, 'teacher cannot restore');
  ok(!T.purgeRound('TRH00001').ok, 'teacher cannot purge');
  S.loginAdmin('admin', 'admin12345');

  const trash0 = T.listTrash();
  ok(trash0.ok && Array.isArray(trash0.items), 'admin can open recycle bin');
  eq(trash0.items.length, 0, 'recycle bin starts empty');

  injectLinked(targetId);
  const linkedBefore = liveCount(targetId);
  ok(linkedBefore > 0, 'linked class results exist before delete (' + linkedBefore + ')');

  const del = T.deleteRound(targetId);
  ok(del.ok, 'admin can delete round: ' + (del.ok ? 'ok' : del.error));
  ok(!T.getRound(targetId), 'round removed from active list');
  eq(liveCount(targetId), 0, 'linked class results removed from live tables');
  const tr1 = T.listTrash();
  eq(tr1.items.length, 1, 'one item in recycle bin');
  const item = tr1.items[0];
  ok(/^TRH\d{5}$/.test(item.trashId), 'trash id formatted: ' + item.trashId);
  eq(item.roundNumber, target.roundNumber, 'trash summary keeps round number');
  eq(item.classCount, linkedBefore, 'trash summary counts linked class results');
  ok(rawDb().audit.some(a => a.action === 'round.delete'), 'delete is audited');
  ok(!T.deleteRound(targetId).ok, 'deleting an already deleted round rejected');

  const rest = T.restoreRound(item.trashId);
  ok(rest.ok, 'admin can restore round: ' + (rest.ok ? 'ok' : rest.error));
  ok(!!T.getRound(targetId), 'round back in active list');
  eq(liveCount(targetId), linkedBefore, 'linked results restored without duplicates');
  eq(T.listTrash().items.length, 0, 'recycle bin empty after restore');
  ok(rawDb().audit.some(a => a.action === 'round.restore'), 'restore is audited');
  ok(!T.restoreRound(item.trashId).ok, 'restoring an already restored item rejected');

  ok(T.deleteRound(targetId).ok, 'second delete ok');
  const item2 = T.listTrash().items[0];
  ok(T.purgeRound(item2.trashId).ok, 'admin can permanently delete item');
  eq(T.listTrash().items.length, 0, 'purge empties recycle bin');
  ok(!T.getRound(targetId), 'purged round stays deleted');
  eq(liveCount(targetId), 0, 'no orphaned results remain after purge');
  ok(!rawDb().trash.some(e => e.trashId === item2.trashId), 'trash entry gone after purge');
  ok(rawDb().audit.some(a => a.action === 'round.purge'), 'purge is audited');
  ok(!T.purgeRound(item2.trashId).ok, 'purging unknown trash id rejected');

  const rawLast = rawDb();
  const keep = rawLast.rounds[0];
  rawLast.rounds = [keep];
  mem[T.DB_KEY] = JSON.stringify(rawLast);
  const lastTry = T.deleteRound(keep.id);
  ok(!lastTry.ok && /last/i.test(lastTry.error), 'last remaining round cannot be deleted: ' + lastTry.error);
}

/* ============ File 3: delete choice + season delete ============ */
console.log('--- delete choice & season delete ---');
{
  S.loginAdmin('admin', 'admin12345');
  const snap = mem[T.DB_KEY];
  const rawNow = () => JSON.parse(mem[T.DB_KEY]);
  const writeNow = d => { mem[T.DB_KEY] = JSON.stringify(d); };

  let d = rawNow();
  const base = d.rounds[0];
  const seasonId = d.seasons[0].id;
  const mk = (id, num) => Object.assign(JSON.parse(JSON.stringify(base)), { id, roundNumber: num, seasonId, status: 'draft' });
  d.rounds.push(mk('RNF3A', 81), mk('RNF3B', 82));
  writeNow(d);

  const inject = rid => {
    const st = studentsOfClass('grade5')[0];
    const r = rawNow();
    r.classResults.push({ roundId: rid, classId: 'grade5', judgeMark: 3, systemScore: 20, classTotal: 23, criteriaResults: [] });
    r.participations.push({ roundId: rid, classId: 'grade5', studentId: st.id, rating: 3 });
    r.xiriiriye.push({ roundId: rid, classId: 'grade5', studentId: st.id, participated: true });
    writeNow(r);
  };
  const linkedN = rid => rawNow().classResults.filter(x => x.roundId === rid).length;

  S.setSession({ role: 'teacher', id: 'TCH001', name: 'Fatima', at: Date.now() });
  ok(!T.deleteSeason(seasonId, 'purge').ok, 'teacher cannot delete season');
  S.loginAdmin('admin', 'admin12345');
  ok(!T.deleteSeason('SEANOPE', 'purge').ok, 'unknown season rejected');

  /* purge mode → gone forever, recycle bin untouched */
  inject('RNF3A');
  const nA = linkedN('RNF3A');
  ok(nA > 0, 'linked data exists for purge test (' + nA + ')');
  const p1 = T.deleteRound('RNF3A', 'purge');
  ok(p1.ok, 'purge mode deletes round: ' + (p1.ok ? 'ok' : p1.error));
  ok(!rawNow().rounds.some(r => r.id === 'RNF3A'), 'purged round removed from active list');
  eq(T.listTrash().items.length, 0, 'purge does NOT move to recycle bin');
  eq(linkedN('RNF3A'), 0, 'purge removes linked data');
  ok(rawNow().audit.some(a => a.action === 'round.purge'), 'purge audited');
  ok((rawNow().gone || []).indexOf('RNF3A') !== -1, 'TG1 purged round id recorded in gone');

  /* explicit trash mode → restorable */
  inject('RNF3B');
  const nB = linkedN('RNF3B');
  const p2 = T.deleteRound('RNF3B', 'trash');
  ok(p2.ok, 'explicit trash mode moves to recycle bin: ' + (p2.ok ? 'ok' : p2.error));
  const tr = T.listTrash();
  eq(tr.items.length, 1, 'one item in recycle bin after trash mode');
  eq(tr.items[0].kind, 'round', 'round entry tagged kind=round');
  eq(linkedN('RNF3B'), 0, 'linked data moved out of live tables');
  const rr = T.restoreRound(tr.items[0].trashId);
  ok(rr.ok, 'trash-mode round restores: ' + (rr.ok ? 'ok' : rr.error));
  eq(linkedN('RNF3B'), nB, 'restored data count matches');
  eq(T.listTrash().items.length, 0, 'bin empty after restore');
  ok(!T.restoreRound(tr.items[0].trashId).ok, 'double restore rejected');

  /* season trash round-trip */
  const st1 = T.deleteSeason(seasonId, 'trash');
  ok(st1.ok, 'season trash mode: ' + (st1.ok ? 'ok' : st1.error));
  const sItems = T.listTrash().items;
  eq(sItems.length, 1, 'one season entry in bin');
  eq(sItems[0].kind, 'season', 'season entry tagged kind=season');
  ok(sItems[0].roundCount >= 1, 'season entry counts rounds (' + sItems[0].roundCount + ')');
  ok(!rawNow().seasons.some(s => s.id === seasonId), 'season removed from list while trashed');
  ok(!rawNow().rounds.some(r => r.seasonId === seasonId), 'season rounds removed while trashed');
  ok(!T.restoreRound(sItems[0].trashId).ok, 'restoreRound refuses season entries');
  const rs1 = T.restoreSeason(sItems[0].trashId);
  ok(rs1.ok, 'restoreSeason: ' + (rs1.ok ? 'ok' : rs1.error));
  ok(rawNow().seasons.some(s => s.id === seasonId), 'season back after restore');
  ok(rawNow().rounds.some(r => r.seasonId === seasonId), 'season rounds back after restore');
  eq(T.listTrash().items.length, 0, 'bin empty after season restore');
  ok(!T.restoreSeason(sItems[0].trashId).ok, 'double season restore rejected');

  /* season purge */
  const sBefore = rawNow().seasons.length;
  const roundsOfSeason = rawNow().rounds.filter(r => r.seasonId === seasonId).length;
  const sp = T.deleteSeason(seasonId, 'purge');
  ok(sp.ok, 'season purge: ' + (sp.ok ? 'ok' : sp.error));
  ok(!rawNow().seasons.some(s => s.id === seasonId), 'season gone after purge');
  ok(!rawNow().rounds.some(r => r.seasonId === seasonId), 'season rounds gone after purge');
  eq(T.listTrash().items.length, 0, 'season purge does not use recycle bin');
  eq(rawNow().seasons.length, sBefore - 1, 'season count decremented');
  ok(rawNow().audit.some(a => a.action === 'season.purge'), 'season purge audited');
  {
    const g = rawNow().gone || [];
    ok(g.indexOf(seasonId) !== -1, 'TG2 purged season id in gone');
    ok(g.length > 0, 'TG3 gone list non-empty after purges');
  }

  /* purgeRound must handle season trash entries (admin UI calls purgeRound for both) */
  {
    /* inject a throwaway season + 2 rounds directly (createSeason refuses while another is active) */
    const sId2 = 'TGSEA01';
    const d = rawNow();
    if (!d.seasons.some(s => s.id === sId2)) {
      d.seasons.push({
        id: sId2, name: 'TG SEA', roundsPlanned: 2, scoringRule: 'auto',
        settings: {}, status: 'active', createdBy: 'admin',
        createdAt: new Date().toISOString(), archivedAt: null
      });
      d.rounds.push({
        id: 'RNDTGA', seasonId: sId2, roundNumber: 1, date: '', status: 'draft',
        settings: {}, criteria: [], finalizerId: null, publishedAt: null,
        publishedBy: null, createdAt: new Date().toISOString(), createdBy: 'admin'
      });
      d.rounds.push({
        id: 'RNDTGB', seasonId: sId2, roundNumber: 2, date: '', status: 'draft',
        settings: {}, criteria: [], finalizerId: null, publishedAt: null,
        publishedBy: null, createdAt: new Date().toISOString(), createdBy: 'admin'
      });
      writeNow(d);
    }
    ok(rawNow().seasons.some(s => s.id === sId2), 'TG4 injected season exists');
    const delS = T.deleteSeason(sId2, 'trash');
    ok(delS.ok, 'TG4 season to trash: ' + (delS.ok ? 'ok' : delS.error));
    /* listTrash returns summaries: kind + seasonId (no nested .season) */
    const trS = T.listTrash().items.filter(e => e.kind === 'season' && e.seasonId === sId2);
    ok(trS.length === 1, 'TG4b season in trash');
    const prS = T.purgeRound(trS[0].trashId);
    ok(prS.ok, 'TG5 purgeRound on season entry: ' + (prS.ok ? 'ok' : prS.error));
    ok(!rawNow().seasons.some(s => s.id === sId2), 'TG5b season not active after purgeRound');
    ok((rawNow().gone || []).indexOf(sId2) !== -1, 'TG5c season id in gone after purgeRound');
    ok((rawNow().gone || []).indexOf('RNDTGA') !== -1, 'TG5c2 round ids also in gone');
    ok(!rawNow().trash.some(e => e.trashId === trS[0].trashId), 'TG5d trash entry removed');
    ok(rawNow().audit.some(a => a.action === 'season.purge' && a.entityId === sId2),
      'TG5e season.purge audited via purgeRound');
  }

  /* restore pristine state for later sections */
  mem[T.DB_KEY] = snap;
  const back = rawNow();
  ok(back.seasons.length === sBefore, 'snapshot restored for later sections');
  ok(!back.rounds.some(r => r.id === 'RNF3A' || r.id === 'RNF3B'), 'no throwaway rounds remain');
  eq(T.listTrash().items.length, 0, 'bin empty at block end');
}

/* ============ export guards (§15) ============ */
console.log('--- export guards ---');
{
  S.setSession({ role: 'teacher', id: 'TCH001', name: 'Fatima', at: Date.now() });
  const h = T.exportStudentHistoryCSV();
  ok(!h.ok && /administrator/.test(h.error), 'teacher denied student history export: ' + h.error);
  const a = T.exportAuditCSV();
  ok(!a.ok && /administrator/.test(a.error), 'teacher denied audit export: ' + a.error);
  ok(typeof T.exportStudentHistoryCSV === 'function', 'student history export exists');
  ok(typeof T.exportAuditCSV === 'function', 'audit export exists');
  ok(typeof T.exportRoundCSV === 'function' && typeof T.exportSeasonCSV === 'function' &&
     typeof T.exportParticipationCSV === 'function', 'round/season/participation exports exist');
}

/* ============ season result page & structured archive ============ */
console.log('--- season result & archive ---');
S.loginAdmin('admin', 'admin12345');
{
  const archived = T.listSeasons().filter(s => s.status === 'archived')[0];
  ok(Boolean(archived), 'archived season available for archive test');
  if (archived) {
    const sum = T.seasonSummary(archived.id);
    ok(sum.ok, 'season summary loads for archived season');
    const pageHTML = T.seasonResultHTML(sum);
    ok(/season-result/.test(pageHTML), 'season result renderer outputs page shell');
    ok(/Class scores across rounds/.test(pageHTML), 'season result shows cross-round class scores');
    if (sum.seasonBestStudent) ok(/award-repeat"><span>Best Student:/.test(pageHTML), 'season result shows repeated Best Student award');
    else ok(/award-repeat"><span>Best Student:<\/span>—/.test(pageHTML), 'Best Student shows dash without a repeated winner');
    if (sum.seasonBestXiriiriye) ok(/award-repeat"><span>Best Xiriiriye:/.test(pageHTML), 'season result shows repeated Best Xiriiriye award');
    else ok(/award-repeat"><span>Best Xiriiriye:<\/span>—/.test(pageHTML), 'Best Xiriiriye shows dash without a repeated winner');
    const archive = T.buildSeasonArchive(archived.id);
    ok(archive && archive.format === 'gallayr-taabuur-season-archive-v1', 'structured archive has format marker');
    ok(archive.rounds.length >= 1 && Array.isArray(archive.classResults), 'archive contains rounds and linked results');
    ok(!T.closeSeason(archived.id, { download: false }).ok, 'close season requires confirmation');
    const closed = T.closeSeason(archived.id, { confirmed: true, download: false });
    ok(closed.ok, 'archived season exported and deleted: ' + (closed.ok ? 'ok' : closed.error));
    ok(!T.listSeasons().some(s => s.id === archived.id), 'closed season removed from season list');
    ok(!T._read().rounds.some(r => r.seasonId === archived.id), 'closed season rounds removed');
  }
}

/* ============ teacher season dashboard ============ */
console.log('--- teacher season dashboard ---');
{
  T.setTeacherPerms('TCH001', { view: true, add: true, edit: false, accessSeason: false, classes: ['grade5'], rounds: 'all', ownClass: true });
  T.setTeacherPerms('TCH006', { view: true, add: false, edit: false, accessSeason: false, classes: [], rounds: 'all', ownClass: true });
  const db = JSON.parse(mem[T.DB_KEY]);
  const settings = JSON.parse(JSON.stringify(T.DEFAULT_SETTINGS));
  const criteria = T.DEFAULT_CRITERIA.map((c, i) => ({ id: 'CR' + (i + 1), label: c.label, points: c.points, sortOrder: i + 1 }));
  const mkRound = (id, n, status) => ({
    id: id, seasonId: 'SEADASH', roundNumber: n, date: '2026-02-0' + n, status: status,
    settings: JSON.parse(JSON.stringify(settings)), criteria: JSON.parse(JSON.stringify(criteria)),
    finalizerId: null, publishedAt: status === 'published' ? '2026-02-10T10:00:00Z' : null,
    publishedBy: status === 'published' ? 'admin' : null, createdAt: '2026-02-01T00:00:00Z', createdBy: 'admin'
  });
  const mkPart = (roundId, studentId, createdBy) => ({
    id: 'TPD' + Math.random().toString(36).slice(2, 7), roundId: roundId, classId: 'grade5',
    studentId: studentId, rating: 3, participated: true, createdBy: createdBy, createdAt: '2026-02-01T00:00:00Z'
  });
  db.seasons.push({
    id: 'SEADASH', name: 'Dashboard Season', roundsPlanned: 2, scoringRule: 'sum',
    settings: settings, status: 'active', createdBy: 'admin', createdAt: '2026-02-01T00:00:00Z', archivedAt: null
  });
  db.rounds.push(mkRound('RNDDASH1', 1, 'published'), mkRound('RNDDASH2', 2, 'inProgress'));
  db.participations.push(
    mkPart('RNDDASH1', 'STD0144', 'TCH001'),
    mkPart('RNDDASH1', 'STD0144', 'TCH001'),
    mkPart('RNDDASH1', 'STD0147', 'TCH001'),
    mkPart('RNDDASH2', 'STD0144', 'TCH001'),
    mkPart('RNDDASH2', 'STD0149', 'TCH001')
  );
  db.participations.push(Object.assign(mkPart('RNDDASH1', 'STD0169', 'admin'), { classId: 'grade4' }));
  db.xiriiriye.push(
    { roundId: 'RNDDASH1', classId: 'grade5', studentId: 'STD0147', participated: true, designatedBy: 'TCH001', designatedAt: '2026-02-01T00:00:00Z' },
    { roundId: 'RNDDASH2', classId: 'grade5', studentId: 'STD0150', participated: true, designatedBy: 'TCH001', designatedAt: '2026-02-01T00:00:00Z' }
  );
  db.classResults.push(
    { id: 'TCRD1', roundId: 'RNDDASH1', classId: 'grade5', status: 'submitted', studentMarks: 'submitted', classMarks: 'submitted', submittedBy: 'TCH001', submittedAt: '2026-02-02T00:00:00Z' },
    { id: 'TCRD2', roundId: 'RNDDASH2', classId: 'grade5', status: 'inProgress', studentMarks: 'draft', classMarks: 'draft', submittedBy: null, submittedAt: null }
  );
  mem[T.DB_KEY] = JSON.stringify(db);

  const dash = T.teacherDashboard('TCH001');
  ok(dash.ok, 'teacher dashboard loads for Add teacher');
  const sd = dash.seasons.filter(s => s.id === 'SEADASH')[0];
  ok(Boolean(sd), 'teacher dashboard includes season');
  eq(sd.name, 'Dashboard Season', 'dashboard shows season name');
  eq(sd.publishedCount, 1, 'dashboard counts published rounds');
  eq(sd.participantCount, 3, 'Add teacher sees all-class participants in published rounds (view-teacher parity)');
  const repeated = sd.participants.filter(p => p.studentId === 'STD0144')[0];
  eq(repeated.count, 1, 'duplicate rows in one published round counted once');
  eq(repeated.repeats, 0, 'no repeat across published rounds');
  eq(repeated.className, 'Grade 5', 'participant class shown');
  const xOnly = sd.participants.filter(p => p.studentId === 'STD0150')[0];
  ok(!xOnly, 'Xiriiriye of unpublished round excluded from participants');
  ok(sd.participants.every(p => !('xiriiriye' in p) && !('isXiriiriye' in p)), 'participant rows do not expose Xiriiriye label');
  ok(sd.participants.some(p => p.studentId === 'STD0169'), 'other-class participant included — identical to View teacher (issue #3)');
  eq(sd.xDesignated, 1, 'Xiriiriye designated count (published rounds only)');
  eq(sd.xConfirmed, 1, 'Xiriiriye confirmed count (published rounds only)');
  eq(sd.savedRounds.length, 1, 'rounds teacher saved results in counted (published only)');
  /* 2a: view-only teacher sees the full dashboard (sida adminka) */
  const viewDash = T.teacherDashboard('TCH006');
  ok(viewDash.ok, 'view-only teacher can view dashboard');
  const vd = viewDash.seasons.filter(s => s.id === 'SEADASH')[0];
  ok(Boolean(vd), 'view-only teacher sees the season');
  eq(vd.participantCount, 3, 'view-only teacher sees all participants without class scoping');
  ok(vd.participants.some(p => p.studentId === 'STD0169'), 'view-only teacher sees out-of-scope class participant');
  ok(!vd.participants.some(p => p.studentId === 'STD0150'), 'view-only teacher still sees published rounds only');
  eq(vd.xDesignated, 1, 'view-only teacher sees published xiriiriye count');
  eq(vd.xConfirmed, 1, 'view-only teacher sees published xiriiriye confirmed count');
  /* issue #3: Add teacher and View teacher must show identical data */
  eq(sd.participantCount, vd.participantCount, 'Add teacher and View teacher participant counts identical');
  ok(sd.participants.map(p => p.studentId).sort().join(',') === vd.participants.map(p => p.studentId).sort().join(','),
    'Add teacher and View teacher participant sets identical');
  eq(sd.xDesignated, vd.xDesignated, 'Add teacher and View teacher xiriiriye designated identical');
  eq(sd.xConfirmed, vd.xConfirmed, 'Add teacher and View teacher xiriiriye confirmed identical');
}

/* ============ taabuur notes & notifications ============ */
console.log('--- taabuur notes & notifications ---');
{
  S.loginAdmin('admin', 'admin12345');
  const before = S.listTaabuurNotes().length;
  const add = S.addTaabuurNote('  First note  ');
  ok(add.ok, 'admin adds a taabuur note');
  const notes = S.listTaabuurNotes();
  eq(notes.length, before + 1, 'note listed');
  eq(notes[0].message, 'First note', 'note message trimmed');
  const notifs = S.listNotifications();
  const noteN = notifs.find(n => n.title === 'New taabuur note');
  ok(Boolean(noteN), 'note notification persisted');
  ok(noteN && noteN.route === 'taabuurNotes', 'note notification keeps route');
  ok(noteN && noteN.audience === 'teachers', 'note notification audience teachers');
  ok(notifs.some(n => n.audience === 'teachers'), 'admin sees teachers-audience notifications');

  S.setSession({ role: 'teacher', id: 'TCH001', name: 'Fatima Hassan', at: Date.now() });
  ok(S.listNotifications().some(n => n.title === 'New taabuur note'), 'teacher sees note notification');
  const denied = S.addTaabuurNote('by teacher');
  ok(!denied.ok && /administrator/.test(denied.error), 'teacher cannot add note');
  const noteId = S.listTaabuurNotes()[0].id;
  const deniedDel = S.deleteTaabuurNote(noteId);
  ok(!deniedDel.ok && /administrator/.test(deniedDel.error), 'teacher cannot delete note');

  const key = 'gallayr_school_db_v1';
  const raw = JSON.parse(localStorage.getItem(key));
  const t = raw.teachers.find(x => x.id === 'TCH001');
  const orig = t.joined;
  t.joined = '2099-01-01';
  localStorage.setItem(key, JSON.stringify(raw));
  ok(!S.listNotifications().some(n => n.title === 'New taabuur note'), 'new-teacher filter hides older note notification');
  const raw2 = JSON.parse(localStorage.getItem(key));
  raw2.teachers.find(x => x.id === 'TCH001').joined = orig;
  localStorage.setItem(key, JSON.stringify(raw2));
  ok(S.listNotifications().some(n => n.title === 'New taabuur note'), 'note notification returns after joined date restored');

  S.loginAdmin('admin', 'admin12345');
  const sys = S._systemNotify({ type: 'exam', title: 'Exam published', message: 'sys-notify-probe', audience: 'teachers', route: 'results' });
  ok(sys.ok && sys.notification && sys.notification.route === 'results', '_systemNotify preserves route');
  ok(S.listNotifications().some(n => n.route === 'results' && n.message === 'sys-notify-probe'), 'system notification listed with route');

  ok(S.deleteTaabuurNote(noteId).ok, 'admin deletes note');
  ok(!S.listTaabuurNotes().some(n => n.id === noteId), 'deleted note gone');
}

/* ============ migration v6 ============ */
console.log('--- migration v6 ---');
{
  const key = 'gallayr_school_db_v1';
  const db = JSON.parse(localStorage.getItem(key));
  delete db.taabuurNotes;
  db.dataVersion = 5;
  localStorage.setItem(key, JSON.stringify(db));
  S.listTaabuurNotes();
  const after = JSON.parse(localStorage.getItem(key));
  ok(Array.isArray(after.taabuurNotes), 'migrate v5→v6 adds taabuurNotes array');
  eq(after.dataVersion, 6, 'dataVersion bumped to 6');
}

/* ============ season best repeat tally ============ */
console.log('--- season best repeat tally ---');
{
  S.loginAdmin('admin', 'admin12345');
  const db = T._read();
  const settings = JSON.parse(JSON.stringify(T.DEFAULT_SETTINGS));
  const mkRound = (id, n) => ({ id, seasonId: 'SEBEST', roundNumber: n, date: '2026-03-0' + n, status: 'published', settings: JSON.parse(JSON.stringify(settings)), criteria: [], finalizerId: null, publishedAt: '2026-03-10T10:00:00Z', publishedBy: 'admin', createdAt: '2026-03-01T00:00:00Z', createdBy: 'admin' });
  db.seasons.push({ id: 'SEBEST', name: 'Best Repeat Season', roundsPlanned: 2, scoringRule: 'sum', settings: JSON.parse(JSON.stringify(settings)), status: 'active', createdBy: 'admin', createdAt: '2026-03-01T00:00:00Z', archivedAt: null });
  db.rounds.push(mkRound('RNDBEST1', 1), mkRound('RNDBEST2', 2));
  db.bestStudent.push({ roundId: 'RNDBEST1', studentId: 'STD0144' }, { roundId: 'RNDBEST2', studentId: 'STD0144' });
  db.bestXiriiriye.push({ roundId: 'RNDBEST1', studentId: 'STD0147' }, { roundId: 'RNDBEST2', studentId: 'STD0147' });
  T._write(db);
  const sum = T.seasonSummary('SEBEST');
  ok(sum.ok, 'season summary loads for repeat season');
  ok(sum.seasonBestStudent && sum.seasonBestStudent.count === 2, 'season best student tallied across rounds');
  ok(sum.seasonBestXiriiriye && sum.seasonBestXiriiriye.count === 2, 'season best xiriiriye tallied across rounds');
  const html = T.seasonResultHTML(sum);
  ok(/award-repeat"><span>Best Student:<\/span>[^<]*2×/.test(html) && /award-repeat"><span>Best Xiriiriye:<\/span>[^<]*2×/.test(html), 'repeat awards rendered with counts when a student repeats');
}

/* ============ post-Finalizer: accessSeason, publish rules, tie resolution ============ */
console.log('--- accessSeason / publish / tie rules ---');
{
  const settings = JSON.parse(JSON.stringify(T.DEFAULT_SETTINGS));
  const mkCriteria = () => [
    { id: 'CR1', label: 'A', points: 7, sortOrder: 1 },
    { id: 'CR2', label: 'B', points: 7, sortOrder: 2 },
    { id: 'CR3', label: 'C', points: 7, sortOrder: 3 }
  ];

  // --- normalization: legacy finalize key ignored, accessSeason defaults false
  S.loginAdmin('admin', 'admin12345');
  T.setTeacherPerms('TCH001', { view: true, add: true, edit: true, finalize: true, classes: [], rounds: 'all', ownClass: true });
  const np = T._permsFor('TCH001');
  ok(np.accessSeason === false, 'legacy finalize key does not grant accessSeason');
  ok(np.finalize === undefined, 'finalize key dropped from stored perms');
  T.setTeacherPerms('TCH004', { view: true, add: true, edit: false, accessSeason: false, classes: [], rounds: 'all', ownClass: true });

  // --- inject a private season + draft round for gate tests
  {
    const d = T._read();
    if (!d.seasons.some(s => s.id === 'SEAPERM')) {
      d.seasons.push({
        id: 'SEAPERM', name: 'Perm Season', roundsPlanned: 3, scoringRule: 'auto',
        settings: JSON.parse(JSON.stringify(settings)), status: 'active',
        createdBy: 'admin', createdAt: new Date().toISOString(), archivedAt: null
      });
      d.rounds.push({
        id: 'RNDPERM', seasonId: 'SEAPERM', roundNumber: 1, date: '', status: 'draft',
        settings: JSON.parse(JSON.stringify(settings)), criteria: mkCriteria(),
        finalizerId: null, publishedAt: null, publishedBy: null,
        createdAt: new Date().toISOString(), createdBy: 'admin'
      });
      T._write(d);
    }
  }

  // 1) teacher without accessSeason: lifecycle denied, destructive stays admin-only
  S.setSession({ role: 'teacher', id: 'TCH001', name: 'Fatima', at: Date.now() });
  {
    const g1 = T.createSeason({ name: 'Nope' });
    ok(!g1.ok && /Access Season/.test(g1.error), 'createSeason denied without accessSeason: ' + g1.error);
    const g2 = T.updateSeason('SEAPERM', { name: 'x' });
    ok(!g2.ok && /Access Season/.test(g2.error), 'updateSeason denied: ' + g2.error);
    const g3 = T.createRound('SEAPERM', {});
    ok(!g3.ok && /Access Season/.test(g3.error), 'createRound denied: ' + g3.error);
    const g4 = T.updateRoundSetup('RNDPERM', { date: '2026-04-01' });
    ok(!g4.ok && /Access Season/.test(g4.error), 'updateRoundSetup denied: ' + g4.error);
    const g5 = T.openRound('RNDPERM');
    ok(!g5.ok && /Access Season/.test(g5.error), 'openRound denied: ' + g5.error);
    const g6 = T.closeRound('RNDPERM');
    ok(!g6.ok && /Access Season/.test(g6.error), 'closeRound denied: ' + g6.error);
    const g7 = T.archiveSeason('SEAPERM', 'x');
    ok(!g7.ok && /Access Season/.test(g7.error), 'archiveSeason denied: ' + g7.error);

    // publish authority is independent of accessSeason (add+edit suffices)
    ok(T._requireFinalize({ role: 'teacher', id: 'TCH001' }, null).ok, 'add+edit teacher may publish without accessSeason');
    ok(!T._requireFinalize({ role: 'teacher', id: 'TCH004' }, null).ok, 'add-only teacher may not publish');
    ok(!T._requireFinalize({ role: 'teacher', id: 'TCH006' }, null).ok, 'edit-only teacher may not publish');
    ok(T._requireSeasonManage({ role: 'admin' }).ok, 'admin passes season gate');

    // destructive ops remain administrator-only even for add+edit teachers
    const d1 = T.deleteRound('RNDPERM', 'trash');
    ok(!d1.ok && /administrator/.test(d1.error), 'deleteRound stays admin-only: ' + d1.error);
    const d2 = T.deleteSeason('SEAPERM', 'trash');
    ok(!d2.ok && /administrator/.test(d2.error), 'deleteSeason stays admin-only: ' + d2.error);
    const d3 = T.reopenRound('RNDPERM', 'try');
    ok(!d3.ok && /administrator/.test(d3.error), 'reopenRound stays admin-only: ' + d3.error);
    const d4 = T.closeSeason('SEAPERM', {});
    ok(!d4.ok && /administrator/.test(d4.error), 'closeSeason stays admin-only: ' + d4.error);
    const d5 = T.markAbsent('RNDPERM', 'grade5', '');
    ok(!d5.ok && /administrator/.test(d5.error), 'markAbsent stays admin-only: ' + d5.error);
    const d6 = T.setTeacherPerms('TCH004', { view: true });
    ok(!d6.ok && /administrator/.test(d6.error), 'setTeacherPerms stays admin-only: ' + d6.error);

    // tie denied without Edit (TCH004: add only — edit implies add, so add-only is the non-edit case)
    S.setSession({ role: 'teacher', id: 'TCH004', name: 'Mohamed Jama', at: Date.now() });
    const td = T.resolveTie('RNDPERM', ['grade4', 'grade5', 'grade6', 'grade7'], 'why');
    ok(!td.ok && /Edit permission/.test(td.error), 'tie denied without Edit: ' + td.error);
  }

  // 2) grant accessSeason → full season lifecycle allowed
  S.loginAdmin('admin', 'admin12345');
  T.setTeacherPerms('TCH001', { view: true, add: true, edit: true, accessSeason: true, classes: [], rounds: 'all', ownClass: true });
  S.setSession({ role: 'teacher', id: 'TCH001', name: 'Fatima', at: Date.now() });
  const newId = (function () {
    const before = T.listRounds('SEAPERM').map(r => r.id).join(',');
    const nr = T.createRound('SEAPERM', {});
    ok(nr.ok, 'accessSeason teacher creates round: ' + (nr.ok ? 'ok' : nr.error));
    const after = T.listRounds('SEAPERM');
    const fresh = after.find(r => before.split(',').indexOf(r.id) === -1);
    return fresh ? fresh.id : null;
  })();
  ok(!!newId, 'new round id discovered');
  if (newId) {
    const us = T.updateSeason('SEAPERM', { name: 'Perm Season Renamed' });
    ok(us.ok, 'accessSeason teacher renames season: ' + (us.ok ? 'ok' : us.error));
    const setup = T.updateRoundSetup(newId, { date: '2026-04-01', criteria: mkCriteria() });
    ok(setup.ok, 'accessSeason teacher edits setup: ' + (setup.ok ? 'ok' : setup.error));
    const op = T.openRound(newId);
    ok(op.ok, 'accessSeason teacher opens round: ' + (op.ok ? 'ok' : op.error));
    const cl = T.closeRound(newId);
    ok(cl.ok, 'accessSeason teacher closes round: ' + (cl.ok ? 'ok' : cl.error));

    // 3) tie resolution: edit teacher OK, validation errors, non-edit denied, admin OK
    const order = ['grade4', 'grade5', 'grade6', 'grade7'];
    S.setSession({ role: 'teacher', id: 'TCH001', name: 'Fatima', at: Date.now() });
    const t1 = T.resolveTie(newId, order, 'edit teacher reason');
    ok(t1.ok, 'edit teacher resolves tie: ' + (t1.ok ? 'ok' : t1.error));
    const t2 = T.resolveTie(newId, ['grade4', 'grade5'], 'short');
    ok(!t2.ok && /four classes/.test(t2.error), 'short order denied: ' + t2.error);
    const t3 = T.resolveTie(newId, ['grade4', 'grade4', 'grade5', 'grade6'], 'dup');
    ok(!t3.ok && /exactly once/.test(t3.error), 'duplicate order denied: ' + t3.error);
    const t4 = T.resolveTie(newId, order, '');
    ok(!t4.ok && /reason/.test(t4.error), 'missing reason denied: ' + t4.error);
    S.setSession({ role: 'teacher', id: 'TCH004', name: 'Mohamed Jama', at: Date.now() });
    const t5 = T.resolveTie(newId, order, 'why');
    ok(!t5.ok && /Edit permission/.test(t5.error), 'add-only cannot resolve tie: ' + t5.error);
    S.loginAdmin('admin', 'admin12345');
    const t6 = T.resolveTie(newId, ['grade7', 'grade6', 'grade5', 'grade4'], 'admin reason');
    ok(t6.ok, 'admin resolves tie: ' + (t6.ok ? 'ok' : t6.error));

    // 4) archive with accessSeason (all rounds draft again)
    S.setSession({ role: 'teacher', id: 'TCH001', name: 'Fatima', at: Date.now() });
    const ar = T.archiveSeason('SEAPERM', 'done');
    ok(ar.ok, 'accessSeason teacher archives season: ' + (ar.ok ? 'ok' : ar.error));
  }

  // setFinalizer fully removed
  ok(typeof T.setFinalizer === 'undefined', 'T.setFinalizer removed');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
