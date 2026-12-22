(function () {
  'use strict';

  var DB_KEY = 'gallayr_taabuur_db_v1';

  var COMP_CLASSES = [
    { id: 'grade4', name: 'Fasal 4aad', schoolClass: 'Grade 4', grade: 4 },
    { id: 'grade5', name: 'Fasal 5aad', schoolClass: 'Grade 5', grade: 5 },
    { id: 'grade6', name: 'Fasal 6aad', schoolClass: 'Grade 6', grade: 6 },
    { id: 'grade7', name: 'Fasal 7aad', schoolClass: 'Grade 7', grade: 7 }
  ];

  var RATINGS = {
    1: { value: 1, label: 'Liita', en: 'Low' },
    2: { value: 2, label: 'Dhexe', en: 'Medium' },
    3: { value: 3, label: 'Fiican', en: 'Good' }
  };

  var DEFAULT_SETTINGS = {
    roundTotal: 30,
    judgeMax: 5,
    systemTotal: 25,
    targetSeconds: 900,
    overRate: 1,
    underRate: 0.5,
    graceSeconds: 0,
    timeCap: 4
  };

  var DEFAULT_CRITERIA = [
    { label: 'Diyaargarowga iyo qalabka', points: 7 },
    { label: 'Qeexidda iyo isku dheelitirnaanta', points: 7 },
    { label: 'Dhammaystirka iyo waqtiga', points: 7 }
  ];

  var MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };

  function pad(n, len) {
    var s = String(n);
    while (s.length < len) s = '0' + s;
    return s;
  }

  function round2(v) {
    return Math.round((Number(v) || 0) * 100) / 100;
  }

  function esc(v) {
    return String(v == null ? '' : v);
  }

  function html(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function num(v) {
    if (v == null || v === '') return '—';
    var n = Number(v);
    if (!isFinite(n)) return String(v);
    return String(Math.round(n * 100) / 100);
  }

  function dateText(v) {
    if (!v) return '—';
    var d = new Date(v.length === 10 ? v + 'T00:00:00' : v);
    if (isNaN(d)) return String(v);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function timeText(seconds) {
    if (seconds == null || !isFinite(Number(seconds))) return '—';
    var s = Math.max(0, Math.round(Number(seconds)));
    var m = Math.floor(s / 60);
    return m + 'm ' + pad(s % 60, 2) + 's';
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ================= scoring engine (pure) ================= */
  var engine = {

    timeDeduction: function (elapsedSeconds, s) {
      var target = Number(s.targetSeconds) || 0;
      var grace = Number(s.graceSeconds) || 0;
      var extra = Math.max(0, Number(elapsedSeconds) - target - grace) / 60;
      var short = Math.max(0, target - Number(elapsedSeconds) - grace) / 60;
      var raw = extra * (Number(s.overRate) || 0) + short * (Number(s.underRate) || 0);
      var cap = Number(s.timeCap) || 0;
      return round2(Math.min(cap, raw));
    },

    criteriaDeduction: function (criteria, results) {
      var sum = 0;
      (criteria || []).forEach(function (c) {
        var r = (results || []).filter(function (x) { return x.criterionId === c.id; })[0];
        if (r && r.result === 'notFulfilled') sum += Number(c.points) || 0;
      });
      return round2(sum);
    },

    systemScore: function (systemTotal, criteriaDeduction, timeDeduction) {
      var v = (Number(systemTotal) || 0) - (Number(criteriaDeduction) || 0) - (Number(timeDeduction) || 0);
      return round2(Math.max(0, v));
    },

    classTotal: function (systemScore, judgeMark) {
      return round2((Number(systemScore) || 0) + (Number(judgeMark) || 0));
    },

    elapsedSeconds: function (startAt, endAt) {
      if (!startAt || !endAt) return null;
      var a = Date.parse(startAt), b = Date.parse(endAt);
      if (isNaN(a) || isNaN(b)) return null;
      return Math.round((b - a) / 1000);
    },

    /* full class score from raw inputs — used on every submit/finalize */
    computeClass: function (input) {
      var s = input.settings;
      var criteriaDed = engine.criteriaDeduction(input.criteria, input.criteriaResults);
      var elapsed = engine.elapsedSeconds(input.startAt, input.endAt);
      var timeDed = elapsed == null ? 0 : engine.timeDeduction(elapsed, s);
      var sys = engine.systemScore(s.systemTotal, criteriaDed, timeDed);
      var total = engine.classTotal(sys, input.judgeMark);
      return {
        elapsedSeconds: elapsed,
        criteriaDeduction: criteriaDed,
        timeDeduction: timeDed,
        systemScore: sys,
        classTotal: total,
        failedCriteria: (input.criteria || []).filter(function (c) {
          var r = (input.criteriaResults || []).filter(function (x) { return x.criterionId === c.id; })[0];
          return r && r.result === 'notFulfilled';
        }).length
      };
    },

    /* ranks 1..4; tie-break: total desc, judge desc, timeDed asc, failed asc.
       Returns entries + unresolvedTies (pairs equal on all four steps). */
    rankClasses: function (entries, adminOrder) {
      var list = (entries || []).map(function (e) {
        return {
          classId: e.classId,
          classTotal: Number(e.classTotal) || 0,
          judgeMark: e.absent ? null : (e.judgeMark == null ? null : Number(e.judgeMark)),
          timeDeduction: Number(e.timeDeduction) || 0,
          failedCriteria: Number(e.failedCriteria) || 0,
          absent: !!e.absent
        };
      });

      function cmp(a, b) {
        if (b.classTotal !== a.classTotal) return b.classTotal - a.classTotal;
        var aj = a.judgeMark == null ? -1 : a.judgeMark;
        var bj = b.judgeMark == null ? -1 : b.judgeMark;
        if (bj !== aj) return bj - aj;
        if (a.timeDeduction !== b.timeDeduction) return a.timeDeduction - b.timeDeduction;
        if (a.failedCriteria !== b.failedCriteria) return a.failedCriteria - b.failedCriteria;
        return 0;
      }

      var order = list.slice().sort(cmp);

      if (adminOrder && adminOrder.length) {
        var pos = {};
        adminOrder.forEach(function (id, i) { pos[id] = i; });
        var hasAll = list.every(function (e) { return pos[e.classId] != null; });
        if (hasAll) {
          order = list.slice().sort(function (a, b) {
            var c = cmp(a, b);
            if (c !== 0) return c;
            return pos[a.classId] - pos[b.classId];
          });
        }
      }

      var unresolved = [];
      for (var i = 0; i < order.length - 1; i++) {
        for (var j = i + 1; j < order.length; j++) {
          if (cmp(order[i], order[j]) === 0) unresolved.push([order[i].classId, order[j].classId]);
        }
      }

      var ranked = order.map(function (e, idx) {
        var rank = idx + 1;
        return {
          classId: e.classId,
          rank: rank,
          medal: !e.absent && MEDALS[rank] ? MEDALS[rank] : null,
          classTotal: e.classTotal,
          absent: e.absent
        };
      });

      return { ranked: ranked, unresolvedTies: unresolved };
    }
  };

  /* ================= storage ================= */
  function emptyDb() {
    return {
      v: 1,
      seasons: [],
      rounds: [],
      classResults: [],
      criteriaResults: [],
      participations: [],
      xiriiriye: [],
      bestStudent: [],
      bestXiriiriye: [],
      tieResolutions: [],
      trash: [],
      teacherPerms: {},
      audit: [],
      gone: [],
      counters: { season: 0, round: 0, classResult: 0, audit: 0 }
    };
  }

  var TRASH_LINKS = ['classResults', 'criteriaResults', 'participations', 'xiriiriye', 'bestStudent', 'bestXiriiriye', 'tieResolutions'];

  function markGone(db, ids) {
    if (!db) return;
    if (!Array.isArray(db.gone)) db.gone = [];
    var seen = Object.create(null);
    db.gone.forEach(function (id) { seen[String(id)] = true; });
    (ids || []).forEach(function (id) {
      if (id == null || id === '') return;
      var k = String(id);
      if (!seen[k]) { seen[k] = true; db.gone.push(k); }
    });
  }

  function unmarkGone(db, ids) {
    if (!db || !Array.isArray(db.gone) || !ids || !ids.length) return;
    var drop = Object.create(null);
    ids.forEach(function (id) { if (id != null) drop[String(id)] = true; });
    db.gone = db.gone.filter(function (id) { return !drop[String(id)]; });
  }

  function collectEntryGoneIds(entry) {
    var ids = [];
    if (!entry) return ids;
    if (entry.season && entry.season.id != null) ids.push(entry.season.id);
    if (entry.round && entry.round.id != null) ids.push(entry.round.id);
    (entry.rounds || []).forEach(function (r) { if (r && r.id != null) ids.push(r.id); });
    TRASH_LINKS.forEach(function (key) {
      (entry[key] || []).forEach(function (row) {
        if (row && row.id != null) ids.push(row.id);
      });
    });
    return ids;
  }

  function collectRoundGoneIds(db, roundId) {
    var ids = [roundId];
    TRASH_LINKS.forEach(function (key) {
      (db[key] || []).forEach(function (row) {
        if (row && row.roundId === roundId && row.id != null) ids.push(row.id);
      });
    });
    return ids;
  }

  function collectSeasonGoneIds(db, seasonId) {
    var ids = [seasonId];
    db.rounds.forEach(function (r) {
      if (r.seasonId === seasonId) {
        collectRoundGoneIds(db, r.id).forEach(function (id) { ids.push(id); });
      }
    });
    return ids;
  }

  function read() {
    try {
      var raw = localStorage.getItem(DB_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.seasons && parsed.rounds) {
          if (!Array.isArray(parsed.trash)) parsed.trash = [];
          if (!Array.isArray(parsed.gone)) parsed.gone = [];
          return parsed;
        }
      }
    } catch (e) { /* corrupted */ }
    var fresh = emptyDb();
    /* Seed baseline: no updatedAt stamp, no push */
    try { localStorage.setItem(DB_KEY, JSON.stringify(fresh)); } catch (e) { /* ignore */ }
    return fresh;
  }

  function write(db) {
    try {
      if (db && typeof db === 'object') db.updatedAt = Date.now();
      localStorage.setItem(DB_KEY, JSON.stringify(db));
      if (window.SupabaseSync) window.SupabaseSync.pushTaabuur(db);
      return true;
    } catch (e) {
      return false;
    }
  }

  function commit(db, msg) {
    if (!write(db)) return { ok: false, error: 'Browser storage is full.' };
    return { ok: true, message: msg };
  }

  function audit(db, actor, action, entityType, entityId, before, after, reason) {
    db.counters.audit = (db.counters.audit || 0) + 1;
    db.audit.unshift({
      id: 'AUD' + pad(db.counters.audit, 5),
      actor: actor || 'system',
      action: action,
      entityType: entityType,
      entityId: entityId == null ? '' : String(entityId),
      before: before == null ? null : before,
      after: after == null ? null : after,
      reason: reason || '',
      at: new Date().toISOString()
    });
    if (db.audit.length > 500) db.audit.length = 500;
  }

  /* ================= session & permissions ================= */
  function session() {
    return window.School ? School.session() : null;
  }

  function isAdmin(s) { return !!s && s.role === 'admin'; }
  function isTeacher(s) { return !!s && s.role === 'teacher'; }

  function deny(msg) { return { ok: false, error: msg }; }
  function ok(result) { return result || { ok: true }; }

  function defaultPerms() {
    return { view: true, add: false, edit: false, finalize: false, classes: [], rounds: 'all', ownClass: true };
  }

  function normalizePerms(p) {
    var d = defaultPerms();
    if (!p) return d;
    return {
      view: p.view !== false,
      add: !!p.add,
      edit: !!p.edit && !!p.add,
      finalize: !!p.finalize,
      classes: Array.isArray(p.classes) ? p.classes.slice() : [],
      rounds: p.rounds === 'all' || Array.isArray(p.rounds) ? p.rounds : 'all',
      ownClass: p.ownClass !== false
    };
  }

  function permsFor(teacherId) {
    return normalizePerms(read().teacherPerms[teacherId]);
  }

  function compIdForSchool(schoolClass) {
    var m = COMP_CLASSES.filter(function (c) { return c.schoolClass === schoolClass; })[0];
    return m ? m.id : null;
  }

  function ownCompClasses(teacherId) {
    var t = window.School ? School.getTeacher(teacherId) : null;
    var out = [];
    if (t && t.classes) {
      t.classes.forEach(function (sc) {
        var id = compIdForSchool(sc);
        if (id) out.push(id);
      });
    }
    return out;
  }

  function allowedClasses(teacherId) {
    var perms = permsFor(teacherId);
    var set = {};
    perms.classes.forEach(function (c) { set[c] = true; });
    var own = ownCompClasses(teacherId);
    if (perms.ownClass) {
      own.forEach(function (c) { set[c] = true; });
    } else {
      /* admin block overrides any explicit listing */
      own.forEach(function (c) { delete set[c]; });
    }
    return COMP_CLASSES.map(function (c) { return c.id; }).filter(function (c) { return set[c]; });
  }

  function allowedRounds(teacherId, roundId) {
    var perms = permsFor(teacherId);
    if (perms.rounds === 'all') return true;
    return perms.rounds.indexOf(roundId) !== -1;
  }

  function inScope(teacherId, roundId, classId) {
    return allowedClasses(teacherId).indexOf(classId) !== -1 && allowedRounds(teacherId, roundId);
  }

  /* round workflow: Draft → Open → In Progress → Ready for Finalization → Published
     (Master Plan §11.1). Advanced automatically after every class-data mutation. */
  function advanceRoundStatus(db, round) {
    if (!round || ['draft', 'published', 'archived'].indexOf(round.status) !== -1) return;
    var anyEntry = false, allDone = true;
    COMP_CLASSES.forEach(function (cc) {
      var cr = getClassResult(db, round.id, cc.id);
      if (cr && (cr.version > 0 || cr.status !== 'notStarted')) anyEntry = true;
      if (!cr) { allDone = false; return; }
      if (cr.status === 'absent') return;
      if (cr.status !== 'submitted' || cr.studentMarks !== 'submitted' || cr.classMarks !== 'submitted') {
        allDone = false;
      }
    });
    if (!anyEntry) return;
    if (allDone) {
      if (round.status !== 'ready') round.status = 'ready';
    } else if (round.status === 'ready') {
      round.status = 'inProgress';
    } else if (round.status === 'open') {
      round.status = 'inProgress';
    }
  }

  /* guard: teacher must have Add + scope for entering marks */
  function requireAdd(s, roundId, classId) {
    if (!s) return deny('Not signed in');
    if (isAdmin(s)) return { ok: true };
    if (!isTeacher(s)) return deny('Not allowed');
    var perms = permsFor(s.id);
    if (!perms.add) return deny('You do not have the Add permission');
    if (!inScope(s.id, roundId, classId)) return deny('This round or class is not assigned to you');
    return { ok: true };
  }

  /* guard: Edit (requires Add) for corrections after Submit, before publish */
  function requireEdit(s, roundId, classId) {
    if (!s) return deny('Not signed in');
    if (isAdmin(s)) return { ok: true };
    if (!isTeacher(s)) return deny('Not allowed');
    var perms = permsFor(s.id);
    if (!perms.add) return deny('You do not have the Add permission');
    if (!perms.edit) return deny('You do not have the Edit permission');
    if (!inScope(s.id, roundId, classId)) return deny('This round or class is not assigned to you');
    return { ok: true };
  }

  function requireView(s) {
    if (!s) return deny('Not signed in');
    if (isAdmin(s)) return { ok: true };
    if (!isTeacher(s)) return deny('Not allowed');
    if (!permsFor(s.id).view) return deny('You do not have the View permission');
    return { ok: true };
  }

  function requireFinalize(s, round) {
    if (!s) return deny('Not signed in');
    if (isAdmin(s)) return { ok: true };
    if (!isTeacher(s)) return deny('Not allowed');
    var perms = permsFor(s.id);
    if (!perms.add || !perms.finalize) return deny('You do not have the Finalize permission');
    if (!round || round.finalizerId !== s.id) return deny('You are not the Finalizer of this round');
    return { ok: true };
  }

  /* ================= lookups ================= */
  function getSeason(db, id) { return db.seasons.filter(function (x) { return x.id === id; })[0] || null; }
  function getRound(db, id) { return db.rounds.filter(function (x) { return x.id === id; })[0] || null; }

  function getClassResult(db, roundId, classId) {
    return db.classResults.filter(function (x) { return x.roundId === roundId && x.classId === classId; })[0] || null;
  }

  function ensureClassResult(db, roundId, classId) {
    var r = getClassResult(db, roundId, classId);
    if (r) return r;
    db.counters.classResult = (db.counters.classResult || 0) + 1;
    r = {
      id: 'TCR' + pad(db.counters.classResult, 5),
      roundId: roundId,
      classId: classId,
      status: 'notStarted',
      studentMarks: 'draft',
      classMarks: 'draft',
      startAt: null,
      endAt: null,
      manualTime: null,
      judgeMark: null,
      version: 0,
      criteriaDeduction: null,
      timeDeduction: null,
      systemScore: null,
      classTotal: null,
      elapsedSeconds: null,
      failedCriteria: null,
      rank: null,
      medal: null,
      submittedBy: null,
      submittedAt: null,
      updatedAt: null
    };
    db.classResults.push(r);
    return r;
  }

  function criteriaResultsFor(db, roundId, classId) {
    return db.criteriaResults.filter(function (x) {
      return x.roundId === roundId && x.classId === classId;
    });
  }

  function participationsFor(db, roundId, classId) {
    return db.participations.filter(function (x) {
      return x.roundId === roundId && x.classId === classId;
    });
  }

  function xiriiriyeFor(db, roundId, classId) {
    return db.xiriiriye.filter(function (x) {
      return x.roundId === roundId && x.classId === classId;
    })[0] || null;
  }

  function compClass(classId) {
    return COMP_CLASSES.filter(function (c) { return c.id === classId; })[0] || null;
  }

  function studentInfo(studentId) {
    var st = window.School ? School.getStudent(studentId) : null;
    if (!st) return { id: studentId, name: studentId, className: '', compClass: null };
    return {
      id: st.id,
      name: st.name,
      className: st.className,
      compClass: compIdForSchool(st.className)
    };
  }

  function classResultInput(db, round, classId) {
    var cr = getClassResult(db, round.id, classId);
    return {
      settings: round.settings,
      criteria: round.criteria,
      criteriaResults: criteriaResultsFor(db, round.id, classId),
      startAt: cr ? cr.startAt : null,
      endAt: cr ? cr.endAt : null,
      judgeMark: cr ? cr.judgeMark : null
    };
  }

  /* ================= public helpers ================= */
  function classStatusLabel(status) {
    return {
      notStarted: 'Not Started',
      inProgress: 'In Progress',
      submitted: 'Submitted',
      absent: 'Absent'
    }[status] || status;
  }

  function roundStatusLabel(status) {
    return {
      draft: 'Draft',
      open: 'Open',
      inProgress: 'In Progress',
      ready: 'Ready for Finalization',
      published: 'Published',
      reopened: 'Reopened',
      archived: 'Archived'
    }[status] || status;
  }

  window.Taabuur = {
    /* constants */
    COMP_CLASSES: COMP_CLASSES,
    RATINGS: RATINGS,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    DEFAULT_CRITERIA: DEFAULT_CRITERIA,
    DB_KEY: DB_KEY,

    /* engine (pure, unit-tested) */
    engine: engine,

    /* internals shared with UI */
    _read: read,
    _write: write,
    _audit: audit,
    _session: session,
    _isAdmin: isAdmin,
    _isTeacher: isTeacher,
    _deny: deny,
    _permsFor: permsFor,
    _allowedClasses: allowedClasses,
    _allowedRounds: allowedRounds,
    _inScope: inScope,
    _requireAdd: requireAdd,
    _requireEdit: requireEdit,
    _requireView: requireView,
    _requireFinalize: requireFinalize,
    _getClassResult: getClassResult,
    _ensureClassResult: ensureClassResult,
    _criteriaResultsFor: criteriaResultsFor,
    _participationsFor: participationsFor,
    _xiriiriyeFor: xiriiriyeFor,
    _compClass: compClass,
    _studentInfo: studentInfo,
    _classResultInput: classResultInput,
    _getRound: getRound,
    _getSeason: getSeason,
    _round2: round2,
    _esc: esc,
    _pad: pad,
    _clone: clone,
    _markGone: markGone,
    _unmarkGone: unmarkGone,
    _collectEntryGoneIds: collectEntryGoneIds,
    _collectRoundGoneIds: collectRoundGoneIds,
    _collectSeasonGoneIds: collectSeasonGoneIds,
    _classStatusLabel: classStatusLabel,
    _roundStatusLabel: roundStatusLabel,
    _commit: commit,
    _emptyDb: emptyDb,
    _advanceRoundStatus: advanceRoundStatus
  };
})();

/* ================= seasons ================= */
(function () {
  'use strict';
  var T = window.Taabuur;

  function normalizeSettings(s) {
    var d = T.DEFAULT_SETTINGS;
    s = s || {};
    return {
      roundTotal: Math.max(1, Number(s.roundTotal) || d.roundTotal),
      judgeMax: Math.max(1, Number(s.judgeMax) || d.judgeMax),
      systemTotal: Math.max(1, Number(s.systemTotal) || d.systemTotal),
      targetSeconds: Math.max(1, Number(s.targetSeconds) || d.targetSeconds),
      overRate: Number(s.overRate) == null || isNaN(Number(s.overRate)) ? d.overRate : Number(s.overRate),
      underRate: Number(s.underRate) == null || isNaN(Number(s.underRate)) ? d.underRate : Number(s.underRate),
      graceSeconds: s.graceSeconds == null || isNaN(Number(s.graceSeconds)) ? d.graceSeconds : Math.max(0, Number(s.graceSeconds)),
      timeCap: s.timeCap == null || isNaN(Number(s.timeCap)) ? d.timeCap : Math.max(0, Number(s.timeCap))
    };
  }

  function validateCriteria(criteria, settings) {
    if (!Array.isArray(criteria) || criteria.length < 3 || criteria.length > 4) {
      return 'A round needs 3 or 4 criteria';
    }
    var sum = 0;
    for (var i = 0; i < criteria.length; i++) {
      var c = criteria[i];
      if (!c || !String(c.label || '').trim()) return 'Every criterion needs a label';
      var pts = Number(c.points);
      if (!(pts > 0)) return 'Every criterion needs deduction points greater than 0';
      sum += pts;
    }
    if (sum + Number(settings.timeCap) !== Number(settings.systemTotal)) {
      var diff = Number(settings.systemTotal) - sum - Number(settings.timeCap);
      return 'Criteria sum (' + sum + ') + time cap (' + settings.timeCap +
        ') must equal system total (' + settings.systemTotal + ') — ' +
        (diff > 0 ? diff + ' point(s) missing' : Math.abs(diff) + ' point(s) too many');
    }
    return null;
  }

  /* criteria drive the totals: systemTotal = criteria sum + timeCap, roundTotal = systemTotal + judgeMax */
  function applyCriteria(round, criteriaPayload) {
    var norm = criteriaPayload.map(function (c, idx) {
      return {
        id: c.id || ('CR' + (idx + 1)),
        label: String(c.label || '').trim(),
        points: Number(c.points),
        sortOrder: idx + 1
      };
    });
    var sum = 0;
    for (var i = 0; i < norm.length; i++) sum += Number(norm[i].points) || 0;
    round.settings.systemTotal = Math.max(1, sum + Number(round.settings.timeCap || 0));
    round.settings.roundTotal = round.settings.systemTotal + Math.max(0, Number(round.settings.judgeMax || 0));
    var err = validateCriteria(norm, round.settings);
    if (err) return err;
    round.criteria = norm;
    return null;
  }

  T.listSeasons = function () {
    var db = T._read();
    return db.seasons.map(function (s) {
      var rounds = db.rounds.filter(function (r) { return r.seasonId === s.id; });
      return Object.assign({}, s, {
        roundsCount: rounds.length,
        publishedCount: rounds.filter(function (r) { return r.status === 'published'; }).length
      });
    }).sort(function (a, b) { return b.id.localeCompare(a.id); });
  };

  T.activeSeason = function () {
    var db = T._read();
    var actives = db.seasons.filter(function (s) { return s.status === 'active'; });
    return actives.length ? actives[actives.length - 1] : null;
  };

  T.createSeason = function (payload) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can create a season');
    payload = payload || {};
    var name = String(payload.name || '').trim();
    if (!name) return T._deny('Season name is required');
    var roundsPlanned = Math.min(30, Math.max(1, Number(payload.roundsPlanned) || 6));
    var db = T._read();
    if (db.seasons.some(function (x) { return x.status === 'active'; })) {
      return T._deny('Finish or archive the active season first');
    }
    var settings = normalizeSettings(payload.settings);
    var rule = payload.scoringRule === 'normalized' || payload.scoringRule === 'sum' ? payload.scoringRule : 'auto';
    db.counters.season = (db.counters.season || 0) + 1;
    var season = {
      id: 'SEA' + T._pad(db.counters.season, 4),
      name: name,
      roundsPlanned: roundsPlanned,
      scoringRule: rule,
      settings: settings,
      status: 'active',
      createdBy: s.id,
      createdAt: new Date().toISOString(),
      archivedAt: null
    };
    db.seasons.push(season);
    for (var i = 1; i <= roundsPlanned; i++) {
      db.counters.round = (db.counters.round || 0) + 1;
      db.rounds.push({
        id: 'RND' + T._pad(db.counters.round, 4),
        seasonId: season.id,
        roundNumber: i,
        date: '',
        status: 'draft',
        settings: T._clone(settings),
        criteria: T.DEFAULT_CRITERIA.map(function (c, idx) {
          return { id: 'CR' + (idx + 1), label: c.label, points: c.points, sortOrder: idx + 1 };
        }),
        finalizerId: null,
        publishedAt: null,
        publishedBy: null,
        createdAt: new Date().toISOString(),
        createdBy: s.id
      });
    }
    T._audit(db, s.id, 'season.create', 'season', season.id, null, { name: name, roundsPlanned: roundsPlanned }, '');
    return T._commit(db, 'Season created');
  };

  T.updateSeason = function (seasonId, payload) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can change a season');
    var db = T._read();
    var season = T._getSeason(db, seasonId);
    if (!season) return T._deny('Season not found');
    if (season.status !== 'active') return T._deny('Only the active season can be changed');
    var rounds = db.rounds.filter(function (r) { return r.seasonId === seasonId; });
    if (rounds.some(function (r) { return r.status !== 'draft'; })) {
      return T._deny('Season settings are locked once a round has been opened');
    }
    var before = T._clone(season);
    if (payload.name) season.name = String(payload.name).trim();
    if (payload.scoringRule === 'sum' || payload.scoringRule === 'normalized' || payload.scoringRule === 'auto') {
      season.scoringRule = payload.scoringRule;
    }
    if (payload.settings) season.settings = normalizeSettings(payload.settings);
    if (payload.roundsPlanned) {
      var n = Math.min(30, Math.max(1, Number(payload.roundsPlanned)));
      if (n < rounds.length) return T._deny('Cannot reduce rounds below the number already created');
      season.roundsPlanned = n;
      for (var i = rounds.length + 1; i <= n; i++) {
        db.counters.round = (db.counters.round || 0) + 1;
        db.rounds.push({
          id: 'RND' + T._pad(db.counters.round, 4),
          seasonId: season.id,
          roundNumber: i,
          date: '',
          status: 'draft',
          settings: T._clone(season.settings),
          criteria: T.DEFAULT_CRITERIA.map(function (c, idx) {
            return { id: 'CR' + (idx + 1), label: c.label, points: c.points, sortOrder: idx + 1 };
          }),
          finalizerId: null,
          publishedAt: null,
          publishedBy: null,
          createdAt: new Date().toISOString(),
          createdBy: s.id
        });
      }
    }
    T._audit(db, s.id, 'season.update', 'season', season.id, before, season, '');
    return T._commit(db, 'Season updated');
  };

  T.archiveSeason = function (seasonId, reason) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can archive a season');
    var db = T._read();
    var season = T._getSeason(db, seasonId);
    if (!season) return T._deny('Season not found');
    if (season.status === 'archived') return T._deny('Season already archived');
    var rounds = db.rounds.filter(function (r) { return r.seasonId === seasonId; });
    var openOnes = rounds.filter(function (r) {
      return ['open', 'inProgress', 'ready', 'reopened'].indexOf(r.status) !== -1;
    });
    if (openOnes.length) return T._deny('Close or publish all open rounds before archiving');
    season.status = 'archived';
    season.archivedAt = new Date().toISOString();
    rounds.forEach(function (r) { if (r.status !== 'published') r.status = 'archived'; });
    T._audit(db, s.id, 'season.archive', 'season', seasonId, { status: 'active' }, { status: 'archived' }, reason || '');
    return T._commit(db, 'Season archived — data preserved');
  };

  /* ================= rounds ================= */

  T.listRounds = function (seasonId) {
    var s = T._session();
    if (!s) return [];
    var db = T._read();
    var rounds = db.rounds.filter(function (r) { return !seasonId || r.seasonId === seasonId; });
    if (T._isTeacher(s) && T._permsFor(s.id).add) {
      /* teachers who can enter marks: their allowed rounds + published */
      rounds = rounds.filter(function (r) {
        return T._allowedRounds(s.id, r.id) || r.status === 'published';
      });
    }
    /* view-only teachers see every round (statuses only) — Saxitaan #4 */
    return rounds.sort(function (a, b) { return a.roundNumber - b.roundNumber; });
  };

  T.getRound = function (roundId) {
    var s = T._session();
    if (!s) return null;
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return null;
    if (T._isTeacher(s)) {
      var canSeeData = T._allowedRounds(s.id, roundId) || T._permsFor(s.id).view;
      if (!canSeeData) return null;
    }
    return round;
  };

  T.createRound = function (seasonId, payload) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can create rounds');
    var db = T._read();
    var season = T._getSeason(db, seasonId);
    if (!season || season.status !== 'active') return T._deny('Active season not found');
    var rounds = db.rounds.filter(function (r) { return r.seasonId === seasonId; });
    if (rounds.length >= season.roundsPlanned) return T._deny('All planned rounds already exist');
    var next = rounds.length + 1;
    rounds.forEach(function (r) { if (r.roundNumber >= next) next = r.roundNumber + 1; });
    db.counters.round = (db.counters.round || 0) + 1;
    var round = {
      id: 'RND' + T._pad(db.counters.round, 4),
      seasonId: seasonId,
      roundNumber: next,
      date: (payload && payload.date) || '',
      status: 'draft',
      settings: T._clone(season.settings),
      criteria: T.DEFAULT_CRITERIA.map(function (c, idx) {
        return { id: 'CR' + (idx + 1), label: c.label, points: c.points, sortOrder: idx + 1 };
      }),
      finalizerId: null,
      publishedAt: null,
      publishedBy: null,
      createdAt: new Date().toISOString(),
      createdBy: s.id
    };
    db.rounds.push(round);
    T._audit(db, s.id, 'round.create', 'round', round.id, null, { roundNumber: round.roundNumber }, '');
    return T._commit(db, 'Round created');
  };

  T.updateRoundSetup = function (roundId, payload) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can change round setup');
    payload = payload || {};
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    var before = T._clone({ date: round.date, settings: round.settings, criteria: round.criteria });

    if (round.status === 'draft' || round.status === 'open') {
      if (payload.settings) round.settings = normalizeSettings(payload.settings);
      if (payload.criteria) {
        var err = applyCriteria(round, payload.criteria);
        if (err) return T._deny(err);
      }
      if (payload.date != null) round.date = String(payload.date);
    } else if (['inProgress', 'ready', 'reopened'].indexOf(round.status) !== -1) {
      /* criteria/settings locked after data entry — admin only, reason required */
      if (!payload.reason) return T._deny('A reason is required to change a locked round');
      if (payload.settings) round.settings = normalizeSettings(payload.settings);
      if (payload.criteria) {
        var err2 = applyCriteria(round, payload.criteria);
        if (err2) return T._deny(err2);
        /* drop criteria answers for removed criteria */
        db.criteriaResults = db.criteriaResults.filter(function (cr) {
          if (cr.roundId !== roundId) return true;
          return round.criteria.some(function (c) { return c.id === cr.criterionId; });
        });
      }
      if (payload.date != null) round.date = String(payload.date);
      T._audit(db, s.id, 'round.setup.lockedChange', 'round', roundId, before,
        { date: round.date, settings: round.settings, criteria: round.criteria }, payload.reason);
    } else {
      return T._deny('Round setup is locked (status: ' + round.status + ')');
    }

    T._audit(db, s.id, 'round.setup', 'round', roundId, before,
      { date: round.date, settings: round.settings, criteria: round.criteria }, payload.reason || '');
    return T._commit(db, 'Round setup saved');
  };

  T.openRound = function (roundId) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can open a round');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (round.status !== 'draft') return T._deny('Only a draft round can be opened');
    var err = validateCriteria(round.criteria, round.settings);
    if (err) return T._deny(err);
    if (round.settings.roundTotal !== round.settings.systemTotal + round.settings.judgeMax) {
      return T._deny('roundTotal must equal systemTotal + judgeMax (' +
        (round.settings.systemTotal + round.settings.judgeMax) + ')');
    }
    round.status = 'open';
    T._audit(db, s.id, 'round.open', 'round', roundId, { status: 'draft' }, { status: 'open' }, '');
    return T._commit(db, 'Round opened');
  };

  T.closeRound = function (roundId) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can close a round');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (['open', 'inProgress', 'ready'].indexOf(round.status) === -1) return T._deny('Round is not open');
    round.status = 'draft';
    T._audit(db, s.id, 'round.close', 'round', roundId, null, { status: 'draft' }, '');
    return T._commit(db, 'Round closed');
  };

  T.setFinalizer = function (roundId, teacherId) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can assign a Finalizer');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (['published', 'archived'].indexOf(round.status) !== -1) return T._deny('Round is locked');
    if (teacherId) {
      var t = window.School.getTeacher(teacherId);
      if (!t) return T._deny('Teacher not found');
      var p = T._permsFor(teacherId);
      if (!p.add || !p.finalize) return T._deny('That teacher needs both Add and Finalize permissions');
    }
    var before = round.finalizerId;
    round.finalizerId = teacherId || null;
    T._audit(db, s.id, 'round.finalizer', 'round', roundId, { finalizerId: before },
      { finalizerId: round.finalizerId }, '');
    return T._commit(db, teacherId ? 'Finalizer assigned' : 'Finalizer cleared');
  };

  T.setXiriiriye = function (payload) {
    var s = T._session();
    var roundId = payload && payload.roundId;
    var classId = payload && payload.classId;
    var studentId = payload && payload.studentId;
    var guard = T._requireAdd(s, roundId, classId);
    if (!guard.ok) return guard;
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (['published', 'archived'].indexOf(round.status) !== -1) return T._deny('Round is locked');
    if (!T._compClass(classId)) return T._deny('Unknown class');
    var st = window.School.getStudent(studentId);
    if (!st) return T._deny('Student not found — only Admin can register students');
    if (T._compClass(classId).schoolClass !== st.className) return T._deny('Xiriiriye must belong to the same class');
    var existing = T._xiriiriyeFor(db, roundId, classId);
    var before = existing ? T._clone(existing) : null;
    if (existing) {
      if (existing.studentId === studentId) return { ok: true, message: 'Xiriiriye unchanged' };
      existing.studentId = studentId;
      existing.participated = null; /* re-confirm participation after re-designation */
      existing.updatedBy = s.id;
      existing.updatedAt = new Date().toISOString();
    } else {
      db.xiriiriye.push({
        roundId: roundId,
        classId: classId,
        studentId: studentId,
        participated: null,
        designatedBy: s.id,
        designatedAt: new Date().toISOString()
      });
    }
    T._audit(db, s.id, 'xiriiriye.designate', 'roundClass', roundId + '/' + classId, before,
      { studentId: studentId }, '');
    return T._commit(db, 'Xiriiriye designated');
  };

  T.clearXiriiriye = function (roundId, classId) {
    var s = T._session();
    var guard = T._requireAdd(s, roundId, classId);
    if (!guard.ok) return guard;
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (['published', 'archived'].indexOf(round.status) !== -1) return T._deny('Round is locked');
    var existing = T._xiriiriyeFor(db, roundId, classId);
    if (!existing) return T._deny('No Xiriiriye designated');
    db.xiriiriye = db.xiriiriye.filter(function (x) {
      return !(x.roundId === roundId && x.classId === classId);
    });
    T._audit(db, s.id, 'xiriiriye.clear', 'roundClass', roundId + '/' + classId, existing, null, '');
    return T._commit(db, 'Xiriiriye cleared');
  };

  T.markAbsent = function (roundId, classId, reason) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can mark a class Absent');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (['published', 'archived'].indexOf(round.status) !== -1) return T._deny('Round is locked');
    var cr = T._ensureClassResult(db, roundId, classId);
    var before = T._clone(cr);
    cr.status = 'absent';
    cr.studentMarks = 'submitted';
    cr.classMarks = 'submitted';
    cr.judgeMark = null;
    cr.criteriaDeduction = null;
    cr.timeDeduction = null;
    cr.systemScore = 0;
    cr.classTotal = 0;
    cr.rank = null;
    cr.medal = null;
    cr.submittedBy = s.id;
    cr.submittedAt = new Date().toISOString();
    cr.updatedAt = cr.submittedAt;
    T._advanceRoundStatus(db, round);
    T._audit(db, s.id, 'class.absent', 'roundClass', roundId + '/' + classId, before,
      { status: 'absent' }, reason || '');
    return T._commit(db, 'Class marked Absent');
  };

  T.clearAbsent = function (roundId, classId) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can clear Absent');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (['published', 'archived'].indexOf(round.status) !== -1) return T._deny('Round is locked');
    var cr = T._getClassResult(db, roundId, classId);
    if (!cr || cr.status !== 'absent') return T._deny('Class is not marked Absent');
    var before = T._clone(cr);
    cr.status = 'notStarted';
    cr.studentMarks = 'draft';
    cr.classMarks = 'draft';
    cr.systemScore = null;
    cr.classTotal = null;
    cr.updatedAt = new Date().toISOString();
    T._advanceRoundStatus(db, round);
    T._audit(db, s.id, 'class.absent.clear', 'roundClass', roundId + '/' + classId, before,
      { status: 'notStarted' }, '');
    return T._commit(db, 'Absent cleared');
  };

  T.validateRoundSetup = function (round) {
    return validateCriteria(round.criteria, round.settings);
  };

  T.normalizeSettings = normalizeSettings;
  T.validateCriteria = validateCriteria;
})();

/* ================= Enter Marks ================= */
(function () {
  'use strict';
  var T = window.Taabuur;

  function roundLocked(round) {
    return ['published', 'archived'].indexOf(round.status) !== -1;
  }

  function teacherMarksState(cr) {
    /* what state requires Edit vs Add for a write */
    return cr && (cr.studentMarks === 'submitted' || cr.classMarks === 'submitted' ||
      cr.status === 'submitted' || cr.status === 'absent');
  }

  /* search existing students inside a class (never creates) */
  T.searchStudents = function (roundId, classId, query) {
    var s = T._session();
    var guard = T._requireAdd(s, roundId, classId);
    if (!guard.ok) return guard;
    var cc = T._compClass(classId);
    if (!cc) return T._deny('Unknown class');
    var q = String(query || '').trim().toLowerCase();
    var all = window.School.listStudents({ className: cc.schoolClass, status: 'active' });
    var hits = all.filter(function (st) {
      if (!q) return true;
      return String(st.name || '').toLowerCase().indexOf(q) !== -1 ||
        String(st.id).toLowerCase().indexOf(q) !== -1;
    }).slice(0, 30);
    return {
      ok: true,
      students: hits.map(function (st) {
        return { id: st.id, name: st.name, className: st.className };
      }),
      total: all.length
    };
  };

  /* save student ratings + optional Xiriiriye designation / participation flag */
  T.saveStudentMarks = function (payload, reason) {
    payload = payload || {};
    var roundId = payload.roundId, classId = payload.classId;
    var s = T._session();
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (roundLocked(round)) return T._deny('Round is locked');
    if (round.status === 'draft') return T._deny('Open the round before entering marks');

    var cr = T._ensureClassResult(db, roundId, classId);
    var editing = teacherMarksState(cr) || cr.studentMarks === 'submitted';
    var guard = editing ? T._requireEdit(s, roundId, classId) : T._requireAdd(s, roundId, classId);
    if (!guard.ok) return guard;
    if (editing && !reason) return T._deny('A reason is required to edit submitted data');

    /* ratings */
    var ratings = Array.isArray(payload.ratings) ? payload.ratings : [];
    for (var i = 0; i < ratings.length; i++) {
      var r = ratings[i];
      if (!r || !r.studentId) return T._deny('Student is required');
      var st = window.School.getStudent(r.studentId);
      if (!st) return T._deny('Student not found — only Admin can register students');
      if (T._compClass(classId).schoolClass !== st.className) {
        return T._deny('Student does not belong to this class');
      }
      var rating = Number(r.rating);
      if (!(rating === 1 || rating === 2 || rating === 3)) {
        return T._deny('Rating must be Liita (1), Dhexe (2) or Fiican (3)');
      }
      var existing = db.participations.filter(function (p) {
        return p.roundId === roundId && p.studentId === r.studentId;
      })[0];
      if (existing) {
        if (existing.rating !== rating) {
          existing.rating = rating;
          existing.updatedBy = s.id;
          existing.updatedAt = new Date().toISOString();
        }
        existing.classId = classId;
      } else {
        db.participations.push({
          id: 'TP' + T._pad(db.participations.length + 1, 5),
          roundId: roundId,
          classId: classId,
          studentId: r.studentId,
          rating: rating,
          participated: true,
          createdBy: s.id,
          createdAt: new Date().toISOString()
        });
      }
    }

    /* removals (before submit only) */
    var removeIds = Array.isArray(payload.removeStudentIds) ? payload.removeStudentIds : [];
    removeIds.forEach(function (sid) {
      db.participations = db.participations.filter(function (p) {
        return !(p.roundId === roundId && p.studentId === sid);
      });
    });

    /* Xiriiriye designation (inline on the same db — no nested read/write) */
    if (payload.xiriiriye && payload.xiriiriye.studentId) {
      var xStudent = payload.xiriiriye.studentId;
      var xSt = window.School.getStudent(xStudent);
      if (!xSt) return T._deny('Student not found — only Admin can register students');
      if (T._compClass(classId).schoolClass !== xSt.className) {
        return T._deny('Xiriiriye must belong to the same class');
      }
      var xrExist = T._xiriiriyeFor(db, roundId, classId);
      if (xrExist) {
        if (xrExist.studentId !== xStudent) {
          var xBefore = T._clone(xrExist);
          xrExist.studentId = xStudent;
          xrExist.participated = true;
          xrExist.updatedBy = s.id;
          xrExist.updatedAt = new Date().toISOString();
          T._audit(db, s.id, 'xiriiriye.designate', 'roundClass', roundId + '/' + classId,
            xBefore, { studentId: xStudent }, '');
          if (!db.participations.some(function (p) {
                return p.roundId === roundId && p.classId === classId && p.studentId === xStudent;
              })) {
            db.participations.push({
              id: 'TP' + T._pad(db.participations.length + 1, 5),
              roundId: roundId,
              classId: classId,
              studentId: xStudent,
              rating: null,
              participated: true,
              createdBy: s.id,
              createdAt: new Date().toISOString()
            });
          }
        }
      } else {
        db.xiriiriye.push({
          roundId: roundId,
          classId: classId,
          studentId: xStudent,
          participated: true,
          designatedBy: s.id,
          designatedAt: new Date().toISOString()
        });
        if (!db.participations.some(function (p) {
              return p.roundId === roundId && p.classId === classId && p.studentId === xStudent;
            })) {
          db.participations.push({
            id: 'TP' + T._pad(db.participations.length + 1, 5),
            roundId: roundId,
            classId: classId,
            studentId: xStudent,
            rating: null,
            participated: true,
            createdBy: s.id,
            createdAt: new Date().toISOString()
          });
        }
        T._audit(db, s.id, 'xiriiriye.designate', 'roundClass', roundId + '/' + classId,
          null, { studentId: xStudent }, '');
      }
    }
    if (payload.xiriiriye && Object.prototype.hasOwnProperty.call(payload.xiriiriye, 'participated')) {
      var xr = T._xiriiriyeFor(db, roundId, classId);
      if (xr) {
        var flag = payload.xiriiriye.participated;
        if (flag !== xr.participated) {
          xr.participated = flag === true || flag === false ? flag : null;
          xr.updatedBy = s.id;
          xr.updatedAt = new Date().toISOString();
        }
      }
    }

    if (cr.status === 'notStarted') cr.status = 'inProgress';
    if (cr.studentMarks === 'submitted') cr.studentMarks = 'reopened';
    cr.version++;
    cr.updatedAt = new Date().toISOString();
    T._advanceRoundStatus(db, round);

    T._audit(db, s.id, editing ? 'studentMarks.edit' : 'studentMarks.save', 'roundClass',
      roundId + '/' + classId, null,
      { participants: participationsForCount(db, roundId, classId) }, reason || '');

    if (!T._write(db)) return T._deny('Browser storage is full.');
    return { ok: true, participants: participationsForCount(db, roundId, classId) };
  };

  function participationsForCount(db, roundId, classId) {
    return T._participationsFor(db, roundId, classId).length;
  }

  T.submitStudentMarks = function (roundId, classId) {
    var s = T._session();
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (roundLocked(round)) return T._deny('Round is locked');
    var guard = T._requireAdd(s, roundId, classId);
    if (!guard.ok) return guard;
    var cr = T._ensureClassResult(db, roundId, classId);
    if (cr.status === 'absent') return T._deny('Class is marked Absent');
    var parts = T._participationsFor(db, roundId, classId);
    if (!parts.length) return T._deny('Add at least one participating student first');
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].rating == null) continue;
      if ([1, 2, 3].indexOf(parts[i].rating) === -1) return T._deny('Every participant needs a rating');
    }
    var xr = T._xiriiriyeFor(db, roundId, classId);
    if (!xr) return T._deny('Designate a Xiriiriye for this class first');
    if (xr.participated !== true && xr.participated !== false) {
      return T._deny('Confirm whether the Xiriiriye participated');
    }
    cr.studentMarks = 'submitted';
    if (cr.status === 'notStarted') cr.status = 'inProgress';
    cr.version++;
    cr.updatedAt = new Date().toISOString();
    T._advanceRoundStatus(db, round);
    T._audit(db, s.id, 'studentMarks.submit', 'roundClass', roundId + '/' + classId, null,
      { participants: parts.length }, '');
    return T._commit(db, 'Student Marks submitted');
  };

  T.reopenStudentMarks = function (roundId, classId, reason) {
    var s = T._session();
    var guard = T._requireEdit(s, roundId, classId);
    if (!guard.ok) return guard;
    if (!reason) return T._deny('A reason is required');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round || roundLocked(round)) return T._deny('Round is locked');
    var cr = T._getClassResult(db, roundId, classId);
    if (!cr || cr.studentMarks !== 'submitted') return T._deny('Student Marks are not submitted');
    cr.studentMarks = 'reopened';
    cr.version++;
    T._advanceRoundStatus(db, round);
    T._audit(db, s.id, 'studentMarks.reopen', 'roundClass', roundId + '/' + classId,
      { studentMarks: 'submitted' }, { studentMarks: 'reopened' }, reason);
    return T._commit(db, 'Student Marks reopened');
  };

  /* save class marks draft (start/end/criteria/judge) */
  T.saveClassMarks = function (payload, reason) {
    payload = payload || {};
    var roundId = payload.roundId, classId = payload.classId;
    var s = T._session();
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (roundLocked(round)) return T._deny('Round is locked');
    if (round.status === 'draft') return T._deny('Open the round before entering marks');

    var cr = T._ensureClassResult(db, roundId, classId);
    var editing = cr.classMarks === 'submitted' || cr.status === 'submitted';
    var guard = editing ? T._requireEdit(s, roundId, classId) : T._requireAdd(s, roundId, classId);
    if (!guard.ok) return guard;
    if (editing && !reason) return T._deny('A reason is required to edit submitted data');
    if (cr.status === 'absent') return T._deny('Class is marked Absent');

    if (payload.startAt != null) {
      if (payload.startAt && isNaN(Date.parse(payload.startAt))) return T._deny('Invalid start time');
      cr.startAt = payload.startAt || null;
    }
    if (payload.endAt != null) {
      if (payload.endAt && isNaN(Date.parse(payload.endAt))) return T._deny('Invalid end time');
      cr.endAt = payload.endAt || null;
    }
    if (cr.startAt && cr.endAt && Date.parse(cr.endAt) < Date.parse(cr.startAt)) {
      return T._deny('End time must be after start time');
    }
    if (payload.manualTime) {
      if (!payload.manualTime.reason) return T._deny('Manual time entry needs a reason');
      cr.manualTime = {
        reason: String(payload.manualTime.reason),
        by: s.id,
        at: new Date().toISOString(),
        startAt: cr.startAt,
        endAt: cr.endAt
      };
      T._audit(db, s.id, 'classMarks.manualTime', 'roundClass', roundId + '/' + classId,
        null, { startAt: cr.startAt, endAt: cr.endAt }, payload.manualTime.reason);
    }
    if (payload.judgeMark != null && payload.judgeMark !== '') {
      var jm = Number(payload.judgeMark);
      if (!(jm >= 1 && jm <= round.settings.judgeMax && jm === Math.floor(jm))) {
        return T._deny('Judge Mark must be a whole number 1–' + round.settings.judgeMax);
      }
      cr.judgeMark = jm;
    }
    if (Array.isArray(payload.criteriaResults)) {
      var validIds = {};
      round.criteria.forEach(function (c) { validIds[c.id] = true; });
      payload.criteriaResults.forEach(function (entry) {
        if (!validIds[entry.criterionId]) return;
        if (entry.result !== 'fulfilled' && entry.result !== 'notFulfilled' && entry.result !== 'pending') return;
        var existing = db.criteriaResults.filter(function (x) {
          return x.roundId === roundId && x.classId === classId && x.criterionId === entry.criterionId;
        })[0];
        if (entry.result === 'pending') {
          if (existing) {
            db.criteriaResults = db.criteriaResults.filter(function (x) { return x !== existing; });
          }
          return;
        }
        if (existing) {
          existing.result = entry.result;
          existing.setBy = s.id;
          existing.setAt = new Date().toISOString();
        } else {
          db.criteriaResults.push({
            roundId: roundId,
            classId: classId,
            criterionId: entry.criterionId,
            result: entry.result,
            setBy: s.id,
            setAt: new Date().toISOString()
          });
        }
      });
    }

    if (cr.status === 'notStarted') cr.status = 'inProgress';
    if (cr.classMarks === 'submitted') cr.classMarks = 'reopened';
    cr.version++;
    cr.updatedAt = new Date().toISOString();
    T._audit(db, s.id, editing ? 'classMarks.edit' : 'classMarks.save', 'roundClass',
      roundId + '/' + classId, null, { judgeMark: cr.judgeMark }, reason || '');

    T._advanceRoundStatus(db, round);
    var preview = T.previewClassScore(roundId, classId, db);
    if (!T._write(db)) return T._deny('Browser storage is full.');
    return { ok: true, preview: preview, version: cr.version };
  };

  /* client-side preview only — never the source of truth */
  T.previewClassScore = function (roundId, classId, dbOpt) {
    var s = T._session();
    if (!s) return null;
    if (T._isTeacher(s) && !T._permsFor(s.id).add) return null; /* view-only: no scores */
    var db = dbOpt || T._read();
    var round = T._getRound(db, roundId);
    if (!round) return null;
    var cr = T._getClassResult(db, roundId, classId);
    if (!cr) return null;
    var input = T._classResultInput(db, round, classId);
    var computed = T.engine.computeClass(input);
    return computed;
  };

  T.submitClassMarks = function (roundId, classId) {
    var s = T._session();
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (roundLocked(round)) return T._deny('Round is locked');
    var guard = T._requireAdd(s, roundId, classId);
    if (!guard.ok) return guard;
    var cr = T._ensureClassResult(db, roundId, classId);
    if (cr.status === 'absent') return T._deny('Class is marked Absent');
    if (!cr.startAt || !cr.endAt) return T._deny('Start and End times are required');
    var elapsed = T.engine.elapsedSeconds(cr.startAt, cr.endAt);
    if (elapsed == null || elapsed < 0) return T._deny('End time must be after start time');
    if (elapsed > 6 * 3600) return T._deny('Duration looks implausible (over 6 hours)');
    if (cr.judgeMark == null) return T._deny('Judge Mark (1–' + round.settings.judgeMax + ') is required');
    var answered = T._criteriaResultsFor(db, roundId, classId);
    for (var i = 0; i < round.criteria.length; i++) {
      var c = round.criteria[i];
      var a = answered.filter(function (x) { return x.criterionId === c.id; })[0];
      if (!a || (a.result !== 'fulfilled' && a.result !== 'notFulfilled')) {
        return T._deny('All criteria need an answer (✔ or ✖) — "' + c.label + '" is pending');
      }
    }
    if (cr.studentMarks !== 'submitted') {
      return T._deny('Submit Student Marks for this class first');
    }

    var input = T._classResultInput(db, round, classId);
    var computed = T.engine.computeClass(input);
    cr.criteriaDeduction = computed.criteriaDeduction;
    cr.timeDeduction = computed.timeDeduction;
    cr.systemScore = computed.systemScore;
    cr.classTotal = computed.classTotal;
    cr.elapsedSeconds = computed.elapsedSeconds;
    cr.failedCriteria = computed.failedCriteria;
    cr.status = 'submitted';
    cr.classMarks = 'submitted';
    cr.submittedBy = s.id;
    cr.submittedAt = new Date().toISOString();
    cr.updatedAt = cr.submittedAt;
    cr.version++;

    T._advanceRoundStatus(db, round);
    T._audit(db, s.id, 'classMarks.submit', 'roundClass', roundId + '/' + classId, null,
      { classTotal: cr.classTotal, systemScore: cr.systemScore, timeDeduction: cr.timeDeduction }, '');
    return T._commit(db, 'Class Marks submitted');
  };

  T.editSubmittedClass = function (payload, reason) {
    payload = payload || {};
    var roundId = payload.roundId, classId = payload.classId;
    var s = T._session();
    var guard = T._requireEdit(s, roundId, classId);
    if (!guard.ok) return guard;
    if (!reason) return T._deny('A reason is required for every correction');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round || roundLocked(round)) return T._deny('Round is locked');
    var cr = T._getClassResult(db, roundId, classId);
    if (!cr || cr.status !== 'submitted') return T._deny('Class Marks are not submitted');
    var before = {
      startAt: cr.startAt, endAt: cr.endAt, judgeMark: cr.judgeMark,
      criteriaDeduction: cr.criteriaDeduction, timeDeduction: cr.timeDeduction,
      classTotal: cr.classTotal
    };
    var res = T.saveClassMarks(payload, reason);
    if (!res.ok) return res;
    db = T._read();
    cr = T._getClassResult(db, roundId, classId);
    cr.status = 'inProgress';
    cr.classMarks = 'reopened';
    T._advanceRoundStatus(db, round);
    T._audit(db, s.id, 'classMarks.correct', 'roundClass', roundId + '/' + classId, before,
      { startAt: cr.startAt, endAt: cr.endAt, judgeMark: cr.judgeMark }, reason);
    return T._commit(db, 'Correction saved — resubmit Class Marks');
  };

  /* round view for teacher: statuses only for allowed rounds;
     view-only teachers (no Add permission) see ALL rounds — Saxitaan #4 */
  T.roundsForTeacher = function (teacherId) {
    var db = T._read();
    var canAdd = T._permsFor(teacherId).add;
    return db.rounds.filter(function (r) {
      return canAdd ? T._allowedRounds(teacherId, r.id) : true;
    }).sort(function (a, b) { return a.roundNumber - b.roundNumber; });
  };
})();

/* ================= finalization & publish ================= */
(function () {
  'use strict';
  var T = window.Taabuur;

  function html(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function num(v) {
    if (v == null || v === '') return '—';
    var n = Number(v);
    if (!isFinite(n)) return String(v);
    return String(Math.round(n * 100) / 100);
  }

  function dateText(v) {
    if (!v) return '—';
    var d = new Date(v.length === 10 ? v + 'T00:00:00' : v);
    if (isNaN(d)) return String(v);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function timeText(seconds) {
    var n = Math.max(0, Math.round(Number(seconds) || 0));
    var m = Math.floor(n / 60);
    var s = n % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function classBlockers(db, round, classId) {
    var cr = T._getClassResult(db, round.id, classId);
    var out = [];
    if (!cr) return ['No data yet'];
    if (cr.status === 'absent') return [];
    if (cr.status !== 'submitted') out.push('Class Marks not submitted');
    if (cr.classMarks !== 'submitted') out.push('Class Marks status: ' + cr.classMarks);
    if (cr.studentMarks !== 'submitted') out.push('Student Marks not submitted');
    if (!cr.startAt || !cr.endAt) out.push('Start/End missing');
    if (cr.judgeMark == null) out.push('Judge Mark missing');
    round.criteria.forEach(function (c) {
      var a = T._criteriaResultsFor(db, round.id, classId).filter(function (x) {
        return x.criterionId === c.id;
      })[0];
      if (!a || (a.result !== 'fulfilled' && a.result !== 'notFulfilled')) {
        out.push('Criterion unanswered: ' + c.label);
      }
    });
    var xr = T._xiriiriyeFor(db, round.id, classId);
    if (!xr) out.push('No Xiriiriye designated');
    else if (xr.participated !== true && xr.participated !== false) out.push('Xiriiriye participation unconfirmed');
    return out;
  }

  function bestStudentRecord(db, roundId) {
    return db.bestStudent.filter(function (x) { return x.roundId === roundId; })[0] || null;
  }
  function bestXiriiriyeRecord(db, roundId) {
    return db.bestXiriiriye.filter(function (x) { return x.roundId === roundId; })[0] || null;
  }
  function tieRecord(db, roundId) {
    return db.tieResolutions.filter(function (x) { return x.roundId === roundId; })[0] || null;
  }

  function computeRanking(db, round) {
    var entries = T.COMP_CLASSES.map(function (cc) {
      var cr = T._getClassResult(db, round.id, cc.id);
      return {
        classId: cc.id,
        classTotal: cr && cr.classTotal != null ? cr.classTotal : 0,
        judgeMark: cr ? cr.judgeMark : null,
        timeDeduction: cr && cr.timeDeduction != null ? cr.timeDeduction : 0,
        failedCriteria: cr && cr.failedCriteria != null ? cr.failedCriteria : 0,
        absent: !!cr && cr.status === 'absent'
      };
    });
    var tie = tieRecord(db, round.id);
    return T.engine.rankClasses(entries, tie ? tie.order : null);
  }

  /* full readiness report for the Finalization screen */
  /* opts.internal = caller already passed its own permission checks */
  T.finalizationStatus = function (roundId, opts) {
    var s = T._session();
    if (!s) return T._deny('Not signed in');
    if (!(opts && opts.internal) && T._isTeacher(s) && !T._permsFor(s.id).add) {
      return T._deny('You do not have the Add permission');
    }
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');

    var classes = T.COMP_CLASSES.map(function (cc) {
      var cr = T._getClassResult(db, round.id, cc.id);
      var xr = T._xiriiriyeFor(db, round.id, cc.id);
      var parts = T._participationsFor(db, round.id, cc.id);
      var xParticipated = false;
      if (xr) {
        xParticipated = xr.participated === true ||
          parts.some(function (p) { return p.studentId === xr.studentId; });
      }
      return {
        classId: cc.id,
        name: cc.name,
        status: cr ? cr.status : 'notStarted',
        studentMarks: cr ? cr.studentMarks : 'draft',
        classMarks: cr ? cr.classMarks : 'draft',
        classTotal: cr ? cr.classTotal : null,
        judgeMark: cr ? cr.judgeMark : null,
        participants: parts.length,
        xiriiriye: xr ? {
          studentId: xr.studentId,
          name: T._studentInfo(xr.studentId).name,
          participated: xParticipated ? true : (xr.participated === false ? false : null)
        } : null,
        xiriiriyeCount: xParticipated ? 1 : 0,
        blockers: classBlockers(db, round, cc.id)
      };
    });

    var allDone = classes.every(function (c) {
      return c.status === 'submitted' || c.status === 'absent';
    });
    var noBlockers = classes.every(function (c) { return c.blockers.length === 0; });

    var ranking = computeRanking(db, round);
    var tie = tieRecord(db, round.id);
    var tiePending = ranking.unresolvedTies.length > 0 &&
      (!tie || !coversTies(tie.order, ranking.unresolvedTies));

    /* candidates */
    var goodStudents = db.participations.filter(function (p) {
      return p.roundId === round.id && p.rating === 3;
    }).map(function (p) {
      var info = T._studentInfo(p.studentId);
      return {
        studentId: p.studentId,
        name: info.name,
        classId: p.classId,
        className: info.className,
        rating: p.rating
      };
    });

    var xCandidates = classes.filter(function (c) { return c.xiriiriye && c.xiriiriye.participated === true; })
      .map(function (c) {
        return {
          studentId: c.xiriiriye.studentId,
          name: c.xiriiriye.name,
          classId: c.classId,
          className: T._compClass(c.classId).name
        };
      });

    var bs = bestStudentRecord(db, round.id);
    var bx = bestXiriiriyeRecord(db, round.id);

    var blockers = [];
    if (round.status === 'published') blockers.push('Round already published');
    if (round.status === 'draft') blockers.push('Round is still a draft');
    if (!allDone) blockers.push('All four classes must be Submitted or Absent');
    if (!noBlockers) blockers.push('Some classes have incomplete data');
    if (tiePending) blockers.push('An unresolved tie must be ordered by Admin');
    if (!bs) blockers.push('Best Student decision missing (select or record no-award)');
    if (!bx) blockers.push('Best Xiriiriye decision missing (select or record no-award)');

    return {
      ok: true,
      round: round,
      classes: classes,
      ranking: ranking,
      tiePending: tiePending,
      tieRecord: tie,
      goodStudents: goodStudents,
      xCandidates: xCandidates,
      bestStudent: bs,
      bestXiriiriye: bx,
      ready: blockers.length === 0,
      blockers: blockers,
      canFinalize: (function () {
        var g = T._requireFinalize(s, round);
        return g.ok;
      })()
    };
  };

  function coversTies(order, pairs) {
    if (!Array.isArray(order)) return false;
    var pos = {};
    order.forEach(function (id, i) { pos[id] = i; });
    return pairs.every(function (pair) {
      return pos[pair[0]] != null && pos[pair[1]] != null && pos[pair[0]] !== pos[pair[1]];
    });
  }

  T.selectBestStudent = function (roundId, payload) {
    payload = payload || {};
    var s = T._session();
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (round.status === 'published' || round.status === 'archived') return T._deny('Round is locked');
    var g = T._requireFinalize(s, round);
    if (!g.ok) return g;

    var before = bestStudentRecord(db, roundId);
    var rec;
    if (payload.noAward) {
      if (!payload.reason) return T._deny('A no-award decision needs a reason');
      rec = {
        roundId: roundId, studentId: null, noAward: true, noAwardReason: String(payload.reason),
        selectedBy: s.id, selectedAt: new Date().toISOString()
      };
    } else {
      var studentId = payload.studentId;
      if (!studentId) return T._deny('Select a candidate');
      var part = db.participations.filter(function (p) {
        return p.roundId === roundId && p.studentId === studentId;
      })[0];
      if (!part) return T._deny('Candidate must have actually presented in this round');
      if (part.rating !== 3) return T._deny('Best Student candidates must be rated Fiican (Good)');
      rec = {
        roundId: roundId, studentId: studentId, noAward: false, noAwardReason: '',
        selectedBy: s.id, selectedAt: new Date().toISOString()
      };
    }
    if (before) db.bestStudent[db.bestStudent.indexOf(before)] = rec;
    else db.bestStudent.push(rec);
    T._audit(db, s.id, 'bestStudent.select', 'round', roundId, before, rec, rec.noAwardReason || '');
    return T._commit(db, rec.noAward ? 'No Best Student recorded' : 'Best Student selected');
  };

  T.selectBestXiriiriye = function (roundId, payload) {
    payload = payload || {};
    var s = T._session();
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (round.status === 'published' || round.status === 'archived') return T._deny('Round is locked');
    var g = T._requireFinalize(s, round);
    if (!g.ok) return g;

    var before = bestXiriiriyeRecord(db, roundId);
    var rec;
    if (payload.noAward) {
      if (!payload.reason) return T._deny('A no-award decision needs a reason');
      rec = {
        roundId: roundId, studentId: null, noAward: true, noAwardReason: String(payload.reason),
        selectedBy: s.id, selectedAt: new Date().toISOString()
      };
    } else {
      var studentId = payload.studentId;
      if (!studentId) return T._deny('Select a candidate');
      var xr = db.xiriiriye.filter(function (x) { return x.roundId === roundId && x.studentId === studentId; })[0];
      if (!xr) return T._deny('Candidate must be a designated Xiriiriye');
      var parts = db.participations.filter(function (p) {
        return p.roundId === roundId && p.studentId === studentId;
      });
      if (!parts.length && xr.participated !== true) {
        return T._deny('Candidate must have participated in this round');
      }
      rec = {
        roundId: roundId, studentId: studentId, noAward: false, noAwardReason: '',
        selectedBy: s.id, selectedAt: new Date().toISOString()
      };
    }
    if (before) db.bestXiriiriye[db.bestXiriiriye.indexOf(before)] = rec;
    else db.bestXiriiriye.push(rec);
    T._audit(db, s.id, 'bestXiriiriye.select', 'round', roundId, before, rec, rec.noAwardReason || '');
    return T._commit(db, rec.noAward ? 'No Best Xiriiriye recorded' : 'Best Xiriiriye selected');
  };

  T.resolveTie = function (roundId, order, reason) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can resolve a tie');
    if (!Array.isArray(order) || order.length !== T.COMP_CLASSES.length) {
      return T._deny('Provide the full order of the four classes');
    }
    if (new Set(order).size !== 4) return T._deny('Each class must appear exactly once');
    if (!reason) return T._deny('A reason is required');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (round.status === 'published') return T._deny('Round is locked');
    var before = tieRecord(db, roundId);
    var rec = { roundId: roundId, order: order.slice(), reason: String(reason), by: s.id, at: new Date().toISOString() };
    if (before) db.tieResolutions[db.tieResolutions.indexOf(before)] = rec;
    else db.tieResolutions.push(rec);
    T._audit(db, s.id, 'tie.resolve', 'round', roundId, before, rec, reason);
    return T._commit(db, 'Tie order saved');
  };

  /* Final Submit = validation + recalculation + lock + publish, one write */
  T.finalSubmit = function (roundId) {
    var s = T._session();
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (round.status === 'published') return T._deny('Round is already published');
    if (round.status === 'archived') return T._deny('Round is archived');
    var g = T._requireFinalize(s, round);
    if (!g.ok) return g;

    /* 1. readiness */
    var status = T.finalizationStatus(roundId, { internal: true });
    if (!status.ok) return status;
    if (!status.ready) {
      return T._deny('Cannot finalize: ' + status.blockers.join('; '));
    }

    /* 2. recalculate everything on the server */
    T.COMP_CLASSES.forEach(function (cc) {
      var cr = T._getClassResult(db, round.id, cc.id);
      if (!cr || cr.status === 'absent') return;
      var input = T._classResultInput(db, round, cc.id);
      var computed = T.engine.computeClass(input);
      cr.criteriaDeduction = computed.criteriaDeduction;
      cr.timeDeduction = computed.timeDeduction;
      cr.systemScore = computed.systemScore;
      cr.classTotal = computed.classTotal;
      cr.elapsedSeconds = computed.elapsedSeconds;
      cr.failedCriteria = computed.failedCriteria;
    });

    /* 3. ranking + medals */
    var ranking = computeRanking(db, round);
    ranking.ranked.forEach(function (r) {
      var cr = T._getClassResult(db, round.id, r.classId);
      if (!cr) return;
      cr.rank = r.rank;
      cr.medal = r.medal;
    });

    /* 4. winners already validated by selection APIs; double-check */
    var bs = bestStudentRecord(db, roundId);
    var bx = bestXiriiriyeRecord(db, roundId);
    if (!bs || !bx) return T._deny('Best Student and Best Xiriiriye decisions are required');

    /* 5. lock + publish in one write */
    round.status = 'published';
    round.publishedAt = new Date().toISOString();
    round.publishedBy = s.id;
    db.classResults.forEach(function (cr) {
      if (cr.roundId === roundId && cr.status === 'inProgress') cr.status = 'submitted';
    });

    T._audit(db, s.id, 'round.publish', 'round', roundId, { status: round.status },
      {
        status: 'published',
        ranking: ranking.ranked,
        bestStudent: bs.studentId || 'no-award',
        bestXiriiriye: bx.studentId || 'no-award'
      }, '');
    var committed = T._commit(db, 'Round published');
    if (committed && committed.ok && window.School && typeof School._systemNotify === 'function') {
      School._systemNotify({
        type: 'taabuur',
        title: 'Taabuur result published',
        message: 'Round ' + round.roundNumber + ' published. Open Taabuur to view the result.',
        audience: 'teachers',
        route: 'taabuurResult/' + roundId
      });
    }
    return committed;
  };

  T.reopenRound = function (roundId, reason) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can reopen a published round');
    if (!reason) return T._deny('A reason is required to reopen');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (round.status !== 'published') return T._deny('Round is not published');

    /* preserve the published snapshot in history */
    round.history = round.history || [];
    var snapshot = {
      publishedAt: round.publishedAt,
      publishedBy: round.publishedBy,
      reopenedAt: new Date().toISOString(),
      reopenedBy: s.id,
      reopenReason: String(reason),
      results: db.classResults.filter(function (cr) { return cr.roundId === roundId; }).map(function (cr) {
        return {
          classId: cr.classId, status: cr.status, classTotal: cr.classTotal,
          systemScore: cr.systemScore, timeDeduction: cr.timeDeduction,
          criteriaDeduction: cr.criteriaDeduction, judgeMark: cr.judgeMark,
          rank: cr.rank, medal: cr.medal
        };
      }),
      bestStudent: bestStudentRecord(db, roundId),
      bestXiriiriye: bestXiriiriyeRecord(db, roundId)
    };
    round.history.push(snapshot);
    round.status = 'reopened';
    round.publishedAt = null;
    round.publishedBy = null;
    /* class results stay as they are — only actually corrected classes
       are reopened by editSubmittedClass / saveStudentMarks */
    T._audit(db, s.id, 'round.reopen', 'round', roundId, { status: 'published' },
      { status: 'reopened', history: round.history.length }, reason);
    return T._commit(db, 'Round reopened — previous result kept in history');
  };

  /* ---------- recycle bin (admin) ---------- */
  var TRASH_LINKS = [
    'classResults', 'criteriaResults', 'participations',
    'xiriiriye', 'bestStudent', 'bestXiriiriye', 'tieResolutions'
  ];

  function trashSummary(entry) {
    if (entry.season) {
      return {
        id: entry.id,
        trashId: entry.trashId,
        kind: 'season',
        seasonId: entry.season.id,
        seasonName: entry.season.name,
        roundCount: entry.rounds.length,
        deletedAt: entry.deletedAt,
        deletedBy: entry.deletedBy
      };
    }
    return {
      id: entry.id,
      trashId: entry.trashId,
      kind: 'round',
      roundId: entry.round.id,
      roundNumber: entry.round.roundNumber,
      seasonId: entry.round.seasonId,
      date: entry.round.date,
      status: entry.round.status,
      deletedAt: entry.deletedAt,
      deletedBy: entry.deletedBy,
      classCount: entry.classResults.length
    };
  }

  T.listTrash = function () {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can open the Recycle Bin');
    var db = T._read();
    return { ok: true, items: (db.trash || []).map(trashSummary) };
  };

  T.deleteRound = function (roundId, mode) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can delete a round');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (db.rounds.length <= 1) return T._deny('The last remaining round cannot be deleted');

    var isPurge = (mode === 'purge');

    if (!isPurge) {
      db.trash = db.trash || [];
      db.counters.trash = (db.counters.trash || 0) + 1;
      var entry = {
        trashId: 'TRH' + T._pad(db.counters.trash, 5),
        deletedAt: new Date().toISOString(),
        deletedBy: s.id,
        round: T._clone(round)
      };
      TRASH_LINKS.forEach(function (key) {
        entry[key] = (db[key] || []).filter(function (x) { return x.roundId === roundId; }).map(T._clone);
        db[key] = (db[key] || []).filter(function (x) { return x.roundId !== roundId; });
      });
      db.rounds = db.rounds.filter(function (r) { return r.id !== roundId; });
      db.trash.unshift(entry);

      T._audit(db, s.id, 'round.delete', 'round', roundId, { status: round.status, roundNumber: round.roundNumber },
        { trashId: entry.trashId, classResults: entry.classResults.length }, 'Moved to Recycle Bin');
      return T._commit(db, 'Round moved to Recycle Bin with its results');
    } else {
      var goneRoundIds = T._collectRoundGoneIds(db, roundId);
      TRASH_LINKS.forEach(function (key) {
        db[key] = (db[key] || []).filter(function (x) { return x.roundId !== roundId; });
      });
      db.rounds = db.rounds.filter(function (r) { return r.id !== roundId; });
      T._markGone(db, goneRoundIds);

      T._audit(db, s.id, 'round.purge', 'round', roundId,
        { status: round.status, roundNumber: round.roundNumber }, null, 'Permanently deleted');
      return T._commit(db, 'Round permanently deleted — it cannot be restored');
    }
  };

  T.deleteSeason = function (seasonId, mode) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can delete a season');
    var db = T._read();
    var season = db.seasons.filter(function (s) { return s.id === seasonId; })[0];
    if (!season) return T._deny('Season not found');
    var seasonRounds = db.rounds.filter(function (r) { return r.seasonId === seasonId; });
    var seasonRoundIds = seasonRounds.map(function (r) { return r.id; });

    var isPurge = (mode === 'purge');

    if (!isPurge) {
      db.trash = db.trash || [];
      db.counters.trash = (db.counters.trash || 0) + 1;
      var entry = {
        trashId: 'TRH' + T._pad(db.counters.trash, 5),
        deletedAt: new Date().toISOString(),
        deletedBy: s.id,
        season: T._clone(season),
        rounds: seasonRounds.map(function (r) { return T._clone(r); })
      };
      TRASH_LINKS.forEach(function (key) {
        entry[key] = (db[key] || []).filter(function (x) { return seasonRoundIds.indexOf(x.roundId) !== -1; }).map(T._clone);
        db[key] = (db[key] || []).filter(function (x) { return seasonRoundIds.indexOf(x.roundId) === -1; });
      });
      db.rounds = db.rounds.filter(function (r) { return r.seasonId !== seasonId; });
      db.seasons = db.seasons.filter(function (s) { return s.id !== seasonId; });
      db.trash.unshift(entry);

      T._audit(db, s.id, 'season.delete', 'season', seasonId, { name: season.name },
        { trashId: entry.trashId, roundCount: seasonRounds.length }, 'Moved to Recycle Bin');
      return T._commit(db, 'Season moved to Recycle Bin with its rounds');
    } else {
      var goneSeasonIds = T._collectSeasonGoneIds(db, seasonId);
      TRASH_LINKS.forEach(function (key) {
        db[key] = (db[key] || []).filter(function (x) { return seasonRoundIds.indexOf(x.roundId) === -1; });
      });
      db.rounds = db.rounds.filter(function (r) { return r.seasonId !== seasonId; });
      db.seasons = db.seasons.filter(function (s) { return s.id !== seasonId; });
      T._markGone(db, goneSeasonIds);

      T._audit(db, s.id, 'season.purge', 'season', seasonId, { name: season.name },
        { roundCount: seasonRounds.length }, 'Permanently deleted');
      return T._commit(db, 'Season permanently deleted — it cannot be restored');
    }
  };

  T.restoreRound = function (trashId) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can restore a round');
    var db = T._read();
    db.trash = db.trash || [];
    var idx = -1;
    db.trash.forEach(function (e, i) { if (e.trashId === trashId) idx = i; });
    if (idx === -1) return T._deny('Deleted round not found');
    var entry = db.trash[idx];
    if (entry.season) return T._deny('Cannot restore a season entry with restoreRound');
    if (T._getRound(db, entry.round.id)) return T._deny('That round is already restored');

    db.rounds.push(T._clone(entry.round));
    TRASH_LINKS.forEach(function (key) {
      (entry[key] || []).forEach(function (row) {
        var dup = (db[key] || []).some(function (x) {
          return x.roundId === row.roundId && (x.classId || '') === (row.classId || '') &&
            (x.studentId || '') === (row.studentId || '') && (x.criterionId || '') === (row.criterionId || '');
        });
        if (!dup) db[key].push(T._clone(row));
      });
    });
    db.trash.splice(idx, 1);
    T._unmarkGone(db, T._collectEntryGoneIds(entry));

    T._audit(db, s.id, 'round.restore', 'round', entry.round.id,
      { trashId: trashId }, { status: entry.round.status, classResults: entry.classResults.length }, 'Restored from Recycle Bin');
    return T._commit(db, 'Round and its results restored');
  };

  T.restoreSeason = function (trashId) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can restore a season');
    var db = T._read();
    db.trash = db.trash || [];
    var idx = -1;
    db.trash.forEach(function (e, i) { if (e.trashId === trashId) idx = i; });
    if (idx === -1) return T._deny('Deleted season not found');
    var entry = db.trash[idx];
    if (!entry.season) return T._deny('Cannot restore a round entry with restoreSeason');
    if (db.seasons.some(function (s) { return s.id === entry.season.id; })) return T._deny('That season is already restored');

    db.seasons.push(T._clone(entry.season));
    entry.rounds.forEach(function (r) {
      if (!db.rounds.some(function (x) { return x.id === r.id; })) db.rounds.push(T._clone(r));
    });
    TRASH_LINKS.forEach(function (key) {
      (entry[key] || []).forEach(function (row) {
        var dup = (db[key] || []).some(function (x) {
          return x.roundId === row.roundId && (x.classId || '') === (row.classId || '') &&
            (x.studentId || '') === (row.studentId || '') && (x.criterionId || '') === (row.criterionId || '');
        });
        if (!dup) db[key].push(T._clone(row));
      });
    });
    db.trash.splice(idx, 1);
    T._unmarkGone(db, T._collectEntryGoneIds(entry));

    T._audit(db, s.id, 'season.restore', 'season', entry.season.id,
      { trashId: trashId }, { name: entry.season.name, roundCount: entry.rounds.length }, 'Restored from Recycle Bin');
    return T._commit(db, 'Season and its rounds restored');
  };

  T.purgeRound = function (trashId) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can permanently delete a round');
    var db = T._read();
    db.trash = db.trash || [];
    var idx = -1;
    db.trash.forEach(function (e, i) { if (e.trashId === trashId) idx = i; });
    if (idx === -1) return T._deny('Deleted round not found');
    var entry = db.trash[idx];
    var goneIds = T._collectEntryGoneIds(entry);
    db.trash.splice(idx, 1);
    T._markGone(db, goneIds);

    if (entry.season) {
      T._audit(db, s.id, 'season.purge', 'season', entry.season.id,
        { trashId: trashId, name: entry.season.name, roundCount: (entry.rounds || []).length },
        null, 'Permanently deleted');
      return T._commit(db, 'Season permanently deleted — it cannot be restored');
    }

    T._audit(db, s.id, 'round.purge', 'round', entry.round.id,
      { trashId: trashId, roundNumber: entry.round.roundNumber }, null, 'Permanently deleted');
    return T._commit(db, 'Round permanently deleted — it cannot be restored');
  };

  /* ================= published / public results ================= */

  T.listPublishedRounds = function (seasonId) {
    var db = T._read();
    return db.rounds.filter(function (r) {
      return r.status === 'published' && (!seasonId || r.seasonId === seasonId);
    }).sort(function (a, b) { return a.roundNumber - b.roundNumber; });
  };

  T.publicRoundResult = function (roundId) {
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round || round.status !== 'published') return null;
    var ranking = computeRanking(db, round);
    var bs = bestStudentRecord(db, roundId);
    var bx = bestXiriiriyeRecord(db, roundId);
    var season = T._getSeason(db, round.seasonId);
    var goodCount = db.participations.filter(function (p) {
      return p.roundId === round.id && p.rating === 3;
    }).length;
    var xCount = T.COMP_CLASSES.filter(function (cc) {
      var xr = T._xiriiriyeFor(db, round.id, cc.id);
      if (!xr) return false;
      var parts = T._participationsFor(db, round.id, cc.id);
      return xr.participated === true || parts.some(function (p) { return p.studentId === xr.studentId; });
    }).length;
    var settings = round.settings || T.DEFAULT_SETTINGS;
    return {
      roundId: round.id,
      roundNumber: round.roundNumber,
      date: round.date,
      seasonName: season ? season.name : '',
      publishedAt: round.publishedAt,
      settings: {
        systemTotal: settings.systemTotal,
        judgeMax: settings.judgeMax,
        roundTotal: settings.roundTotal,
        targetSeconds: settings.targetSeconds
      },
      bestStudentCount: goodCount || null,
      bestXiriiriyeCount: xCount || null,
      results: ranking.ranked.map(function (r) {
        var cr = T._getClassResult(db, round.id, r.classId);
        var cc = T._compClass(r.classId);
        var answers = T._criteriaResultsFor(db, round.id, r.classId);
        return {
          classId: r.classId,
          className: cc ? cc.name : r.classId,
          classTotal: cr ? cr.classTotal : 0,
          systemScore: cr && cr.systemScore != null ? cr.systemScore : 0,
          timeDeduction: cr && cr.timeDeduction != null ? cr.timeDeduction : 0,
          criteriaDeduction: cr && cr.criteriaDeduction != null ? cr.criteriaDeduction : 0,
          judgeMark: cr ? cr.judgeMark : null,
          elapsedSeconds: cr && cr.elapsedSeconds != null ? cr.elapsedSeconds : null,
          rank: r.rank,
          medal: r.medal,
          absent: !!cr && cr.status === 'absent',
          criteria: (round.criteria || []).map(function (c) {
            var answer = answers.filter(function (a) { return a.criterionId === c.id; })[0];
            return {
              label: c.label,
              points: c.points,
              result: answer ? answer.result : null,
              deduction: answer && answer.result === 'notFulfilled' ? (Number(c.points) || 0) : 0
            };
          })
        };
      }),
      bestStudent: bs && !bs.noAward ? {
        name: T._studentInfo(bs.studentId).name,
        className: T._studentInfo(bs.studentId).className
      } : (bs ? { noAward: true, reason: bs.noAwardReason } : null),
      bestXiriiriye: bx && !bx.noAward ? {
        name: T._studentInfo(bx.studentId).name,
        className: T._studentInfo(bx.studentId).className
      } : (bx ? { noAward: true, reason: bx.noAwardReason } : null)
    };
  };

  function countDecimals(value) {
    var s = String(value);
    var dot = s.indexOf('.');
    return dot === -1 ? 0 : s.length - dot - 1;
  }

  function resultCardHTML(row, settings, roundId) {
    var rank = Number(row.rank);
    var tone = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : 'quiet';
    var medal = row.medal ? '<span class="taab-rank-medal" aria-hidden="true">' + html(row.medal) + '</span>' : '';
    var judge = row.judgeMark == null ? '—' : num(row.judgeMark) + ' / ' + num(settings.judgeMax);
    var duration = row.elapsedSeconds == null ? '' :
      '<div class="taab-metric"><span>Duration</span><strong>' + html(timeText(row.elapsedSeconds)) + '</strong></div>';
    var criteriaRows = (row.criteria || []).map(function (c) {
      var resultLabel = c.result === 'notFulfilled' ? 'Not fulfilled' : c.result === 'fulfilled' ? 'Fulfilled' : '—';
      var deduction = c.result === 'notFulfilled' ? '−' + num(c.points) : c.result === 'fulfilled' ? '0' : '—';
      return '<div class="taab-break-row"><span>' + html(c.label) + '</span>' +
        '<span class="muted">' + html(resultLabel) + '</span><strong>' + html(deduction) + '</strong></div>';
    }).join('');
    var total = row.absent ? '—' : num(row.classTotal);
    var totalAttr = row.absent ? '' : ' data-count="' + html(row.classTotal) + '"';
    return '<article class="taab-result-card taab-tone-' + tone + '" data-rank="' + rank + '">' +
      '<div class="taab-card-top"><span class="taab-rank">#' + rank + '</span>' + medal +
      (row.absent ? '<span class="badge badge-red">Absent</span>' : '') + '</div>' +
      '<h4 class="taab-class">' + html(row.className) + '</h4>' +
      '<strong class="taab-total" role="img" aria-label="Total score ' + html(total) + '">' +
      '<span class="taab-count"' + totalAttr + '>' + html(total) + '</span></strong>' +
      '<div class="taab-metrics">' +
        '<div class="taab-metric"><span>System score</span><strong>' + html(num(row.systemScore)) + '</strong></div>' +
        '<div class="taab-metric"><span>Judge mark</span><strong>' + html(judge) + '</strong></div>' +
        '<div class="taab-metric"><span>Time Deduction</span><strong>−' + html(num(row.timeDeduction)) + '</strong></div>' +
        duration +
      '</div>' +
      '<details class="taab-breakdown"><summary>Score breakdown</summary>' +
        '<div class="taab-break-grid">' +
          '<div class="taab-break-row"><span>System maximum</span><span></span><strong>' + html(num(settings.systemTotal)) + '</strong></div>' +
          criteriaRows +
          '<div class="taab-break-row"><span>Criteria deduction</span><span class="muted">verified</span><strong>−' + html(num(row.criteriaDeduction)) + '</strong></div>' +
          '<div class="taab-break-row"><span>Time deduction</span><span class="muted">verified</span><strong>−' + html(num(row.timeDeduction)) + '</strong></div>' +
          '<div class="taab-break-row"><span>System score</span><span class="muted">result</span><strong>' + html(num(row.systemScore)) + '</strong></div>' +
          '<div class="taab-break-row"><span>Judge mark</span><span class="muted">result</span><strong>' + html(judge) + '</strong></div>' +
          '<div class="taab-break-row taab-break-final"><span>Final total</span><span></span><strong>' + html(total) + '</strong></div>' +
        '</div>' +
        '<p class="taab-arith">' + html(num(settings.systemTotal)) + ' − ' + html(num(row.criteriaDeduction)) +
          ' − ' + html(num(row.timeDeduction)) + ' = ' + html(num(row.systemScore)) +
          ' · + ' + html(judge) + ' = ' + html(total) + '</p>' +
      '</details>' +
    '</article>';
  }

  function awardHTML(pub, key, title, icon, modifier, count, countText) {
    var winner = pub[key];
    var body;
    if (winner && !winner.noAward) {
      body = '<strong class="taab-award-name">' + html(winner.name) + '</strong>' +
        '<span class="taab-award-class">' + html(winner.className || '—') + '</span>' +
        (count ? '<span class="taab-award-count">' + html(countText.replace('{n}', String(count))) + '</span>' : '');
    } else {
      body = '<strong class="taab-award-name">Not selected / Lama dooran</strong>' +
        (winner && winner.reason ? '<span class="taab-award-class">' + html(winner.reason) + '</span>' : '');
    }
    return '<article class="taab-award ' + modifier + '">' +
      '<div class="taab-award-icon" aria-hidden="true">' + icon + '</div>' +
      '<div><span class="taab-award-label">' + title + '</span>' + body + '</div>' +
    '</article>';
  }

  T.publishedResultHTML = function (pub, opts) {
    opts = opts || {};
    if (!pub) {
      return '<div class="taab-result-unavailable"><strong>Result not published</strong>' +
        '<span>Natiijadu weli lama daabacin.</span></div>';
    }
    var settings = pub.settings || T.DEFAULT_SETTINGS;
    var ranked = (pub.results || []).slice();
    var podium = ranked.filter(function (r) { return Number(r.rank) <= 3; });
    var fourth = ranked.filter(function (r) { return Number(r.rank) === 4; });
    var meta = [];
    if (pub.seasonName) meta.push(html(pub.seasonName));
    if (pub.date) meta.push(html(dateText(pub.date)));
    if (pub.publishedAt) meta.push('Published ' + html(dateText(pub.publishedAt)));
    var id = 'taab-result-' + html(pub.roundId);
    var labelAttr = opts.header === false ? '' : ' aria-labelledby="' + id + '"';
    return '<section class="taab-results' + (opts.compact ? ' taab-results-compact' : '') + '"' + labelAttr + '>' +
      (opts.header === false ? '' :
        '<header class="taab-result-head">' +
          '<div><span class="taab-result-kicker">Taabuur results</span>' +
          '<h3 id="' + id + '">Round ' + html(pub.roundNumber) + '</h3></div>' +
          '<div class="taab-result-meta"><span class="badge badge-green">Published</span>' +
            meta.map(function (m) { return '<span>' + m + '</span>'; }).join('') + '</div>' +
        '</header>') +
      '<div class="taab-podium">' + podium.map(function (row) {
        return resultCardHTML(row, settings, pub.roundId);
      }).join('') + '</div>' +
      (fourth.length ? '<div class="taab-fourth">' + fourth.map(function (row) {
        return resultCardHTML(row, settings, pub.roundId);
      }).join('') + '</div>' : '') +
      '<div class="taab-awards">' +
        awardHTML(pub, 'bestStudent', 'Best Student', '🏅', 'taab-award-student',
          pub.bestStudentCount, 'Selected from {n} excellent students') +
        awardHTML(pub, 'bestXiriiriye', 'Best Xiriiriye', '🤝', 'taab-award-xiriiriye',
          pub.bestXiriiriyeCount, 'Selected from {n} class representatives') +
      '</div>' +
    '</section>';
  };

  T.animatePublishedResult = function (host) {
    if (!host || !host.querySelectorAll) return;
    Array.prototype.forEach.call(host.querySelectorAll('.taab-results'), function (section) {
      section.classList.add('is-revealed');
    });
    var nodes = host.querySelectorAll('[data-count]');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    Array.prototype.forEach.call(nodes, function (el) {
      if (el.getAttribute('data-counted') === '1') return;
      el.setAttribute('data-counted', '1');
      var raw = el.getAttribute('data-count');
      var target = Number(raw);
      if (!isFinite(target)) return;
      var decimals = countDecimals(raw);
      if (reduce || !window.requestAnimationFrame) {
        el.textContent = raw;
        return;
      }
      var start = null;
      var duration = 700;
      el.textContent = (0).toFixed(decimals);
      function frame(timestamp) {
        if (start === null) start = timestamp;
        var progress = Math.min(1, (timestamp - start) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        if (progress < 1) {
          el.textContent = (target * eased).toFixed(decimals);
          window.requestAnimationFrame(frame);
        } else {
          el.textContent = raw;
        }
      }
      window.requestAnimationFrame(frame);
    });
  };

  /* ================= season summary ================= */

  T.seasonSummary = function (seasonId) {
    var s = T._session();
    if (!s) return T._deny('Not signed in');
    var db = T._read();
    var season = T._getSeason(db, seasonId);
    if (!season) return T._deny('Season not found');
    var rounds = db.rounds.filter(function (r) {
      return r.seasonId === seasonId && r.status === 'published';
    }).sort(function (a, b) { return a.roundNumber - b.roundNumber; });

    var totalsDiffer = rounds.some(function (r) {
      return r.settings.roundTotal !== rounds[0].settings.roundTotal;
    });
    var rule = season.scoringRule === 'auto' ? (totalsDiffer ? 'normalized' : 'sum') : season.scoringRule;

    var perClass = {};
    T.COMP_CLASSES.forEach(function (cc) {
      perClass[cc.id] = {
        classId: cc.id, name: cc.name, score: 0, roundsPlayed: 0, absents: 0,
        medals: { '🥇': 0, '🥈': 0, '🥉': 0 }, roundTotals: [], avg: 0
      };
    });

    rounds.forEach(function (r) {
      T.COMP_CLASSES.forEach(function (cc) {
        var cr = T._getClassResult(db, r.id, cc.id);
        if (!cr) return;
        if (cr.status === 'absent') {
          perClass[cc.id].absents++;
          perClass[cc.id].roundsPlayed++;
          return;
        }
        if (cr.classTotal == null) return;
        var v = rule === 'normalized'
          ? (r.settings.roundTotal ? cr.classTotal / r.settings.roundTotal : 0)
          : cr.classTotal;
        perClass[cc.id].score += v;
        perClass[cc.id].roundsPlayed++;
        perClass[cc.id].roundTotals.push({ roundId: r.id, value: T._round2(v), raw: cr.classTotal });
        if (cr.medal && perClass[cc.id].medals[cr.medal] != null) perClass[cc.id].medals[cr.medal]++;
      });
    });

    var classes = Object.keys(perClass).map(function (k) {
      var c = perClass[k];
      c.score = T._round2(c.score);
      c.avg = c.roundsPlayed ? T._round2(c.score / c.roundsPlayed) : 0;
      return c;
    });
    classes.sort(function (a, b) { return b.score - a.score; });
    classes.forEach(function (c, i) { c.rank = i + 1; });

    var winners = rounds.map(function (r) {
      var bs = bestStudentRecord(db, r.id);
      var bx = bestXiriiriyeRecord(db, r.id);
      var bsInfo = bs ? T._studentInfo(bs.studentId) : null;
      var bxInfo = bx ? T._studentInfo(bx.studentId) : null;
      return {
        roundId: r.id,
        roundNumber: r.roundNumber,
        bestStudent: bs && !bs.noAward ? { studentId: bs.studentId, name: bsInfo ? bsInfo.name : bs.studentId, className: bsInfo ? bsInfo.className : '' } : null,
        bestXiriiriye: bx && !bx.noAward ? { studentId: bx.studentId, name: bxInfo ? bxInfo.name : bx.studentId, className: bxInfo ? bxInfo.className : '' } : null
      };
    });

    var bsTally = {}, bxTally = {};
    winners.forEach(function (w) {
      if (w.bestStudent) bsTally[w.bestStudent.studentId] = (bsTally[w.bestStudent.studentId] || 0) + 1;
      if (w.bestXiriiriye) bxTally[w.bestXiriiriye.studentId] = (bxTally[w.bestXiriiriye.studentId] || 0) + 1;
    });
    function seasonBest(tally) {
      var bestId = null, bestCount = 0;
      Object.keys(tally).forEach(function (k) { if (tally[k] > bestCount) { bestCount = tally[k]; bestId = k; } });
      if (bestCount <= 1) return null;
      var info = T._studentInfo(bestId);
      return { studentId: bestId, name: info ? info.name : bestId, count: bestCount };
    }
    var seasonBestStudent = seasonBest(bsTally);
    var seasonBestXiriiriye = seasonBest(bxTally);

    var participation = {};
    db.participations.forEach(function (p) {
      var r = T._getRound(db, p.roundId);
      if (!r || r.seasonId !== seasonId || r.status !== 'published') return;
      if (!participation[p.studentId]) {
        participation[p.studentId] = { studentId: p.studentId, rounds: [], count: 0 };
      }
      participation[p.studentId].rounds.push({ roundId: p.roundId, rating: p.rating });
      participation[p.studentId].count++;
    });

    return {
      ok: true,
      season: season,
      scoringRule: rule,
      roundsPlayed: rounds.length,
      rounds: rounds.map(function (r) { return { id: r.id, roundNumber: r.roundNumber, date: r.date }; }),
      classes: classes,
      winners: winners,
      participation: Object.keys(participation).map(function (k) {
        var info = T._studentInfo(k);
        return {
          studentId: k, name: info.name, className: info.className,
          count: participation[k].count, rounds: participation[k].rounds
        };
      }).sort(function (a, b) { return b.count - a.count; }),
      seasonBestStudent: seasonBestStudent,
      seasonBestXiriiriye: seasonBestXiriiriye
    };
  };

  /* ================= teacher permissions ================= */

  T.listTeacherPerms = function () {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can view permissions');
    var db = T._read();
    return {
      ok: true,
      teachers: window.School.listTeachers({ status: 'active' }).map(function (t) {
        var p = T._permsFor(t.id);
        return {
          id: t.id, name: t.name, subject: t.subject, schoolClasses: t.classes || [],
          ownCompClasses: T._allowedClasses(t.id),
          perms: p
        };
      })
    };
  };

  T.seasonResultHTML = function (sum) {
    if (!sum || !sum.ok || !sum.season) return '<div>Season not found</div>';
    var season = sum.season;
    var publishedRounds = sum.rounds || [];
    var totalRounds = season.roundsPlanned || publishedRounds.length;
    var html = [];
    html.push('<div class="season-result" id="taabSeasonResult">');
    html.push('<h3>Season Results — ' + escHtml(season.name) + '</h3>');
    html.push('<div class="season-meta">' +
      '<span>Rounds played: ' + publishedRounds.length + '</span>' +
      '<span>Scoring rule: ' + escHtml(sum.scoringRule || 'auto') + '</span>' +
    '</div>');
    html.push('<table class="season-class-table"><thead><tr>' +
      '<th>Class</th><th>Score</th><th>Avg</th><th>Rank</th><th>Gold</th><th>Silver</th><th>Bronze</th><th>Absents</th>' +
      '</tr></thead><tbody>');
    (sum.classes || []).forEach(function (c) {
      html.push('<tr>' +
        '<td>' + escHtml(c.name) + '</td>' +
        '<td class="num">' + escHtml(c.score) + '</td>' +
        '<td class="num">' + escHtml(c.avg) + '</td>' +
        '<td class="num">' + escHtml(c.rank) + '</td>' +
        '<td class="num">' + escHtml(c.medals && c.medals["\uD83E\uDD47"] != null ? c.medals["\uD83E\uDD47"] : 0) + '</td>' +
        '<td class="num">' + escHtml(c.medals && c.medals["\uD83E\uDD48"] != null ? c.medals["\uD83E\uDD48"] : 0) + '</td>' +
        '<td class="num">' + escHtml(c.medals && c.medals["\uD83E\uDD49"] != null ? c.medals["\uD83E\uDD49"] : 0) + '</td>' +
        '<td class="num">' + escHtml(c.absents) + '</td>' +
        '</tr>');
    });
    html.push('</tbody></table>');
    html.push('<h4>Class scores across rounds</h4>');
    html.push('<div class="season-round-scores">');
    (sum.rounds || []).forEach(function (r) {
      html.push('<div class="round-score"><span>Round ' + escHtml(r.roundNumber) + '</span>' +
        '<span>' + escHtml(r.date || '') + '</span>' +
        '<span class="round-classes">');
      (sum.classes || []).forEach(function (c) {
        var rt = (c.roundTotals || []).filter(function (x) { return x.roundId === r.id; })[0];
        var score = rt ? rt.value : '—';
        html.push('<span>' + escHtml(c.name) + ':' + escHtml(score) + '</span>');
      });
      html.push('</span></div>');
    });
    html.push('</div>');
    html.push('<div class="season-awards">');
    if (sum.seasonBestStudent) {
      html.push('<div class="award-repeat"><span>Best Student:</span>' + escHtml(sum.seasonBestStudent.name) + ' ' + sum.seasonBestStudent.count + '×</div>');
    } else {
      html.push('<div class="award-repeat"><span>Best Student:</span>—</div>');
    }
    if (sum.seasonBestXiriiriye) {
      html.push('<div class="award-repeat"><span>Best Xiriiriye:</span>' + escHtml(sum.seasonBestXiriiriye.name) + ' ' + sum.seasonBestXiriiriye.count + '×</div>');
    } else {
      html.push('<div class="award-repeat"><span>Best Xiriiriye:</span>—</div>');
    }
    html.push('</div>');
    html.push('</div>');
    return html.join('');
  };

  function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  T.buildSeasonArchive = function (seasonId) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can build a season archive');
    var db = T._read();
    var season = db.seasons.filter(function (x) { return x.id === seasonId; })[0];
    if (!season) return T._deny('Season not found');
    var rounds = db.rounds.filter(function (r) { return r.seasonId === seasonId; }).sort(function (a, b) { return a.roundNumber - b.roundNumber; });
    var roundIds = rounds.map(function (r) { return r.id; });
    var classResults = db.classResults.filter(function (cr) { return roundIds.indexOf(cr.roundId) !== -1; });
    return {
      format: 'gallayr-taabuur-season-archive-v1',
      season: { id: season.id, name: season.name, scoringRule: season.scoringRule },
      rounds: rounds.map(function (r) { return { id: r.id, roundNumber: r.roundNumber, date: r.date, status: r.status }; }),
      classResults: classResults,
      bestStudent: db.bestStudent.filter(function (bs) { return roundIds.indexOf(bs.roundId) !== -1; }),
      bestXiriiriye: db.bestXiriiriye.filter(function (bx) { return roundIds.indexOf(bx.roundId) !== -1; })
    };
  };

  T.closeSeason = function (seasonId, opts) {
    opts = opts || {};
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can close a season');
    var db = T._read();
    var season = db.seasons.filter(function (x) { return x.id === seasonId; })[0];
    if (!season) return T._deny('Season not found');
    if (!opts.confirmed) return T._deny('Confirm season closure');
    var rounds = db.rounds.filter(function (r) { return r.seasonId === seasonId; });
    var unpublished = rounds.filter(function (r) { return r.status !== 'published'; });
    if (unpublished.length) return T._deny('All rounds must be published before closing the season');
    var archive = T.buildSeasonArchive(seasonId);
    if (opts.download !== false) {
      try {
        download('taabuur-season-' + escHtml(season.name).replace(/\s+/g, '-') + '-archive.json', JSON.stringify(archive, null, 2));
      } catch (e) { /* download may not be available in all environments */ }
    }
    var goneCloseIds = T._collectSeasonGoneIds(db, seasonId);
    db.rounds = db.rounds.filter(function (r) { return r.seasonId !== seasonId; });
    var roundIds2 = rounds.map(function (r) { return r.id; });
    db.classResults = db.classResults.filter(function (cr) { return roundIds2.indexOf(cr.roundId) === -1; });
    db.criteriaResults = db.criteriaResults.filter(function (cr) { return roundIds2.indexOf(cr.roundId) === -1; });
    db.participations = db.participations.filter(function (p) { return roundIds2.indexOf(p.roundId) === -1; });
    db.xiriiriye = db.xiriiriye.filter(function (x) { return roundIds2.indexOf(x.roundId) === -1; });
    db.bestStudent = db.bestStudent.filter(function (bs) { return roundIds2.indexOf(bs.roundId) === -1; });
    db.bestXiriiriye = db.bestXiriiriye.filter(function (bx) { return roundIds2.indexOf(bx.roundId) === -1; });
    db.tieResolutions = db.tieResolutions.filter(function (t) { return roundIds2.indexOf(t.roundId) === -1; });
    season.status = 'closed';
    season.archivedAt = new Date().toISOString();
    db.seasons = db.seasons.filter(function (s) { return s.id !== seasonId; });
    T._markGone(db, goneCloseIds);
    T._audit(db, s.id, 'season.close', 'season', seasonId, { name: season.name },
      { roundCount: rounds.length, archived: opts.download !== false }, 'Season closed and exported');
    return T._commit(db, 'Season closed — results archived');
  };


  T.setTeacherPerms = function (teacherId, perms) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can change permissions');
    var db = T._read();
    if (!window.School.getTeacher(teacherId)) return T._deny('Teacher not found');
    var before = T._permsFor(teacherId);
    var next = {
      view: perms.view !== false,
      add: !!perms.add,
      edit: !!perms.edit && !!perms.add,
      finalize: !!perms.finalize,
      classes: Array.isArray(perms.classes) ? perms.classes.filter(function (c) {
        return T.COMP_CLASSES.some(function (cc) { return cc.id === c; });
      }) : [],
      rounds: perms.rounds === 'all' || Array.isArray(perms.rounds) ? perms.rounds : 'all',
      ownClass: perms.ownClass !== false
    };
    db.teacherPerms[teacherId] = next;
    T._audit(db, s.id, 'permissions.set', 'teacher', teacherId, before, next, '');
    return T._commit(db, 'Permissions saved');
  };

  /* ================= audit ================= */

  T.listAudit = function (limit) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can view the audit log');
    var db = T._read();
    return { ok: true, entries: db.audit.slice(0, limit || 100) };
  };

  /* ================= exports (CSV) ================= */

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function toCsv(rows) {
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  }
  function download(filename, text) {
    var blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  T.exportRoundCSV = function (roundId) {
    var s = T._session();
    if (!s) return T._deny('Not signed in');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    if (round.status !== 'published' && !T._isAdmin(s)) {
      return T._deny('Only published rounds can be exported');
    }
    var ranking = T.engine.rankClasses(T.COMP_CLASSES.map(function (cc) {
      var cr = T._getClassResult(db, round.id, cc.id);
      return {
        classId: cc.id,
        classTotal: cr && cr.classTotal != null ? cr.classTotal : 0,
        judgeMark: cr ? cr.judgeMark : null,
        timeDeduction: cr && cr.timeDeduction != null ? cr.timeDeduction : 0,
        failedCriteria: cr && cr.failedCriteria != null ? cr.failedCriteria : 0,
        absent: !!cr && cr.status === 'absent'
      };
    }), (function () { var t = tieRecord(db, roundId); return t ? t.order : null; })());
    var rows = [['Round', 'Class', 'Status', 'System Score', 'Time Deduction', 'Criteria Deduction',
      'Judge Mark', 'Class Total', 'Rank', 'Medal']];
    ranking.ranked.forEach(function (r) {
      var cr = T._getClassResult(db, round.id, r.classId);
      var cc = T._compClass(r.classId);
      rows.push([
        round.roundNumber, cc.name, cr ? cr.status : 'notStarted',
        cr && cr.systemScore != null ? cr.systemScore : '',
        cr && cr.timeDeduction != null ? cr.timeDeduction : '',
        cr && cr.criteriaDeduction != null ? cr.criteriaDeduction : '',
        cr && cr.judgeMark != null ? cr.judgeMark : '',
        cr && cr.classTotal != null ? cr.classTotal : '',
        r.rank, r.medal || ''
      ]);
    });
    T._audit(db, s.id, 'export.round', 'round', roundId, null, { rows: rows.length - 1 }, '');
    T._write(db);
    download('taabuur-round-' + round.roundNumber + '.csv', toCsv(rows));
    return { ok: true };
  };

  T.exportSeasonCSV = function (seasonId) {
    var s = T._session();
    if (!s) return T._deny('Not signed in');
    var summary = T.seasonSummary(seasonId);
    if (!summary.ok) return summary;
    var rows = [['Season', summary.season.name], ['Scoring rule', summary.scoringRule],
      ['Rounds played', summary.roundsPlayed], [],
      ['Class', 'Score', 'Average', 'Rank', 'Gold', 'Silver', 'Bronze', 'Absents']];
    summary.classes.forEach(function (c) {
      rows.push([c.name, c.score, c.avg, c.rank, c.medals['🥇'], c.medals['🥈'], c.medals['🥉'], c.absents]);
    });
    rows.push([], ['Round', 'Best Student', 'Best Student Class', 'Best Xiriiriye', 'Best Xiriiriye Class']);
    summary.winners.forEach(function (w) {
      rows.push([w.roundNumber,
        w.bestStudent ? w.bestStudent.name : '',
        w.bestStudent ? w.bestStudent.className : '',
        w.bestXiriiriye ? w.bestXiriiriye.name : '',
        w.bestXiriiriye ? w.bestXiriiriye.className : '']);
    });
    var db = T._read();
    T._audit(db, s.id, 'export.season', 'season', seasonId, null, { rounds: summary.roundsPlayed }, '');
    T._write(db);
    download('taabuur-season-' + summary.season.name.replace(/\s+/g, '-') + '.csv', toCsv(rows));
    return { ok: true };
  };

  T.exportParticipationCSV = function (roundId) {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can export participation');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    var rows = [['Student ID', 'Name', 'Class', 'Rating', 'Xiriiriye']];
    var xr = {};
    db.xiriiriye.forEach(function (x) { if (x.roundId === roundId) xr[x.studentId] = x.classId; });
    db.participations.filter(function (p) { return p.roundId === roundId; }).forEach(function (p) {
      var info = T._studentInfo(p.studentId);
      var cc = T._compClass(p.classId);
      rows.push([p.studentId, info.name, cc ? cc.name : p.classId,
        T.RATINGS[p.rating] ? T.RATINGS[p.rating].label : p.rating,
        xr[p.studentId] ? 'Yes' : 'No']);
    });
    T._audit(db, s.id, 'export.participation', 'round', roundId, null, { rows: rows.length - 1 }, '');
    T._write(db);
    download('taabuur-participation-round-' + round.roundNumber + '.csv', toCsv(rows));
    return { ok: true };
  };

  T.exportStudentsCSV = function () {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can export students');
    var rows = [['Student ID', 'Full Name', 'Class', 'Status']];
    window.School.listStudents({}).forEach(function (st) {
      rows.push([st.id, st.name, st.className, st.status]);
    });
    var db = T._read();
    T._audit(db, s.id, 'export.students', 'students', '', null, { rows: rows.length - 1 }, '');
    T._write(db);
    download('taabuur-students.csv', toCsv(rows));
    return { ok: true };
  };

  /* student history: every round each student participated in, plus Xiriiriye history */
  T.exportStudentHistoryCSV = function () {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can export history');
    var db = T._read();
    var rows = [['Student ID', 'Name', 'Class', 'Round', 'Rating', 'Xiriiriye', 'Xiriiriye Participated']];
    var seen = {};
    db.participations.forEach(function (p) {
      var info = T._studentInfo(p.studentId);
      var round = T._getRound(db, p.roundId);
      var xr = db.xiriiriye.filter(function (x) {
        return x.roundId === p.roundId && x.studentId === p.studentId;
      })[0];
      seen[p.roundId + '/' + p.studentId] = true;
      rows.push([p.studentId, info.name, info.className,
        round ? ('Round ' + round.roundNumber) : p.roundId,
        p.rating, xr ? 'Yes' : 'No',
        xr ? (xr.participated === true ? 'Yes' : xr.participated === false ? 'No' : 'Unconfirmed') : '']);
    });
    db.xiriiriye.forEach(function (x) {
      var key = x.roundId + '/' + x.studentId;
      if (seen[key]) return;
      var info = T._studentInfo(x.studentId);
      var round = T._getRound(db, x.roundId);
      rows.push([x.studentId, info.name, info.className,
        round ? ('Round ' + round.roundNumber) : x.roundId,
        '', 'Yes',
        x.participated === true ? 'Yes' : x.participated === false ? 'No' : 'Unconfirmed']);
    });
    T._audit(db, s.id, 'export.studentHistory', 'students', '', null, { rows: rows.length - 1 }, '');
    T._write(db);
    download('taabuur-history.csv', toCsv(rows));
    return { ok: true };
  };

  /* audit log report */
  T.exportAuditCSV = function () {
    var s = T._session();
    if (!T._isAdmin(s)) return T._deny('Only the administrator can export the audit log');
    var db = T._read();
    var rows = [['ID', 'When', 'Actor', 'Action', 'Entity', 'Entity ID', 'Reason']];
    db.audit.forEach(function (a) {
      rows.push([a.id, a.at, a.actor, a.action, a.entityType, a.entityId, a.reason]);
    });
    T._audit(db, s.id, 'export.audit', 'audit', '', null, { rows: rows.length - 1 }, '');
    T._write(db);
    download('taabuur-audit.csv', toCsv(rows));
    return { ok: true };
  };

  T._csv = { toCsv: toCsv, download: download };
})();

/* ================= dashboards & monitoring ================= */
(function () {
  'use strict';
  var T = window.Taabuur;

  /* Single source of truth for participant/xiriiriye counts — teacherDashboard
     (Add + View teachers) and overview (admin) both call this so every surface
     shows identical numbers (macluumaad isku mid). Scope: published rounds of
     the given season, every class (sida view-teacher), unique students with
     xiriiriye fallback. */
  T.seasonParticipationStats = function (seasonId) {
    var db = T._read();
    var rounds = db.rounds.filter(function (r) {
      return r.seasonId === seasonId && r.status === 'published';
    });
    var partMap = {}, xMap = {}, xRows = [];
    var xDesignated = 0, xConfirmed = 0;
    rounds.forEach(function (r) {
      T.COMP_CLASSES.forEach(function (cc) {
        var xr = T._xiriiriyeFor(db, r.id, cc.id);
        var parts = T._participationsFor(db, r.id, cc.id);
        parts.forEach(function (p) {
          if (!partMap[p.studentId]) {
            var info = T._studentInfo(p.studentId);
            partMap[p.studentId] = { studentId: p.studentId, name: info.name, className: info.className, count: 0, rounds: [], repeats: 0 };
          }
          var entry = partMap[p.studentId];
          if (entry.rounds.indexOf(r.roundNumber) === -1) {
            entry.count++;
            entry.rounds.push(r.roundNumber);
          }
        });
        if (xr) {
          xDesignated++;
          if (xr.participated === true) xConfirmed++;
          xRows.push({ studentId: xr.studentId, roundNumber: r.roundNumber, confirmed: xr.participated === true });
          if (!xMap[xr.studentId]) {
            var xinfo = T._studentInfo(xr.studentId);
            xMap[xr.studentId] = { studentId: xr.studentId, name: xinfo.name, className: xinfo.className, count: 0, rounds: [] };
          }
          var xentry = xMap[xr.studentId];
          if (xentry.rounds.indexOf(r.roundNumber) === -1) {
            xentry.count++;
            xentry.rounds.push(r.roundNumber);
          }
          if (!partMap[xr.studentId] && xr.participated === true) {
            var pinfo = T._studentInfo(xr.studentId);
            partMap[xr.studentId] = { studentId: xr.studentId, name: pinfo.name, className: pinfo.className, count: 1, rounds: [r.roundNumber], repeats: 0 };
          }
        }
      });
    });
    var participants = Object.keys(partMap).map(function (k) {
      var p = partMap[k];
      if (p.count > 1) p.repeats = p.count - 1;
      return p;
    }).sort(function (a, b) { return b.count - a.count; });
    var xList = Object.keys(xMap).map(function (k) {
      var x = xMap[k];
      if (x.count > 1) x.repeats = x.count - 1;
      return x;
    }).sort(function (a, b) { return b.count - a.count; });
    return {
      participants: participants,
      participantCount: participants.length,
      xList: xList,
      xRows: xRows,
      xDesignated: xDesignated,
      xConfirmed: xConfirmed
    };
  };

  T.overview = function () {
    var s = T._session();
    if (!s) return T._deny('Not signed in');
    if (!T._isAdmin(s)) return T._deny('Only the administrator can view the overview');
    var db = T._read();
    var season = T.activeSeason();
    var rounds = season ? db.rounds.filter(function (r) { return r.seasonId === season.id; }) : [];
    var published = rounds.filter(function (r) { return r.status === 'published'; });
    var open = rounds.filter(function (r) {
      return ['open', 'inProgress', 'ready', 'reopened'].indexOf(r.status) !== -1;
    });

    var classStats = { notStarted: 0, inProgress: 0, submitted: 0, absent: 0 };
    var currentRound = open.length ? open[0] : (rounds.length ? rounds[0] : null);
    if (currentRound) {
      T.COMP_CLASSES.forEach(function (cc) {
        var cr = T._getClassResult(db, currentRound.id, cc.id);
        classStats[cr ? cr.status : 'notStarted']++;
      });
    }

    var warnings = [];
    if (!season) warnings.push('No active season — create one to start the competition');
    else if (!rounds.length) warnings.push('Season has no rounds yet');
    if (currentRound && currentRound.status === 'draft') warnings.push('Round ' + currentRound.roundNumber + ' is still a Draft — open it when ready');
    if (currentRound) {
      T.COMP_CLASSES.forEach(function (cc) {
        var cr = T._getClassResult(db, currentRound.id, cc.id);
        if (!cr || cr.status === 'notStarted') {
          warnings.push(cc.name + ' has not started in Round ' + currentRound.roundNumber);
        }
      });
    }
    if (!T.listTeacherPerms().teachers.some(function (t) { return t.perms.add; })) {
      warnings.push('No teacher has the Add permission yet — grant permissions to enter marks');
    }

    /* Same counting as every teacher dashboard (T.seasonParticipationStats):
       active season, published rounds, all classes, unique students — so the
       admin cards/tabs always match what Add and View teachers see */
    var stats = season ? T.seasonParticipationStats(season.id)
      : { participants: [], participantCount: 0, xList: [], xRows: [], xDesignated: 0, xConfirmed: 0 };
    var participationCount = stats.participantCount;
    var participationList = stats.participants;
    var xDesignated = stats.xDesignated;
    var xConfirmed = stats.xConfirmed;

    /* designation-level rows so the admin Xiriiriye tab rows match the card X / Y */
    var xiriiriyeList = stats.xRows.map(function (row) {
      var info = T._studentInfo(row.studentId);
      return {
        studentId: row.studentId, name: info.name, className: info.className,
        roundNumber: row.roundNumber,
        seasonName: season ? season.name : '',
        confirmed: row.confirmed
      };
    });

    return {
      ok: true,
      season: season,
      rounds: rounds.map(function (r) {
        return {
          id: r.id, roundNumber: r.roundNumber, status: r.status, date: r.date,
          finalizerId: r.finalizerId,
          label: T._roundStatusLabel(r.status)
        };
      }),
      currentRound: currentRound,
      classStats: classStats,
      publishedCount: published.length,
      openCount: open.length,
      participationCount: participationCount,
      participationList: participationList,
      xDesignated: xDesignated,
      xConfirmed: xConfirmed,
      xiriiriyeList: xiriiriyeList,
      warnings: warnings
    };
  };

  T.monitorRound = function (roundId) {
    var s = T._session();
    if (!s) return T._deny('Not signed in');
    var db = T._read();
    var round = T._getRound(db, roundId);
    if (!round) return T._deny('Round not found');
    /* view-only teachers: published rounds only (Saxitaan #4) */
    if (T._isTeacher(s) &&
        (!T._permsFor(s.id).add || !T._allowedRounds(s.id, roundId)) &&
        round.status !== 'published') {
      return T._deny('Not assigned to this round');
    }
    var classes = T.COMP_CLASSES.map(function (cc) {
      var cr = T._getClassResult(db, round.id, cc.id);
      var xr = T._xiriiriyeFor(db, round.id, cc.id);
      var parts = T._participationsFor(db, round.id, cc.id);
      return {
        classId: cc.id,
        name: cc.name,
        status: cr ? cr.status : 'notStarted',
        statusLabel: T._classStatusLabel(cr ? cr.status : 'notStarted'),
        studentMarks: cr ? cr.studentMarks : 'draft',
        classMarks: cr ? cr.classMarks : 'draft',
        classTotal: cr ? cr.classTotal : null,
        judgeMark: cr ? cr.judgeMark : null,
        startAt: cr ? cr.startAt : null,
        endAt: cr ? cr.endAt : null,
        participants: parts.length,
        xiriiriye: xr ? T._studentInfo(xr.studentId).name : null,
        xiriiriyeParticipated: xr ? xr.participated : null,
        submittedBy: cr ? cr.submittedBy : null,
        submittedAt: cr ? cr.submittedAt : null
      };
    });
    var blockers = T.COMP_CLASSES.map(function (cc) {
      var st = T.finalizationStatus(roundId, { internal: true });
      return st.classes.filter(function (c) { return c.classId === cc.id; })[0];
    });
    return {
      ok: true,
      round: round,
      classes: classes,
      classBlockers: blockers.map(function (b) { return b ? b.blockers : []; }),
      canSeeAll: T._isAdmin(s)
    };
  };

  T.teacherDashboard = function (teacherId) {
    var s = T._session();
    if (!s) return T._deny('Not signed in');
    var perms = T._permsFor(teacherId);
    if (!perms.view) return T._deny('You do not have the View permission');
    /* Counts are shared with the admin overview (T.seasonParticipationStats):
       every teacher sees the same numbers, exactly as the View-only teacher
       always has — macluumaad walba isku mid (issue #3) */
    var db = T._read();
    var seasons = db.seasons.filter(function (sea) { return sea.status === 'active'; });
    seasons.sort(function (a, b) { return b.id.localeCompare(a.id); });
    var outSeasons = [];
    seasons.forEach(function (sea) {
      var rounds = db.rounds.filter(function (r) { return r.seasonId === sea.id; });
      var published = rounds.filter(function (r) { return r.status === 'published'; });
      var stats = T.seasonParticipationStats(sea.id);
      var savedRounds = [];
      published.forEach(function (r) {
        var roundSaved = T.COMP_CLASSES.some(function (cc) {
          var cr = T._getClassResult(db, r.id, cc.id);
          return Boolean(cr) && cr.status !== 'notStarted';
        });
        if (roundSaved) savedRounds.push(r.roundNumber);
      });
      outSeasons.push({
        id: sea.id, name: sea.name, roundsPlanned: sea.roundsPlanned,
        publishedCount: published.length,
        participantCount: stats.participantCount,
        participants: stats.participants,
        xList: stats.xList,
        xDesignated: stats.xDesignated,
        xConfirmed: stats.xConfirmed,
        savedRounds: savedRounds
      });
    });
    return { ok: true, seasons: outSeasons };
  };

  T._compClassBySchoolClass = function (schoolClass) {
    return T.COMP_CLASSES.filter(function (c) { return c.schoolClass === schoolClass; })[0] || null;
  };

})();
