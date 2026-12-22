/* Taabuur App — offline-first Supabase sync layer.
 * Same window.SupabaseSync interface as the website, but:
 *   - dirty flag persists across restarts (gallayr_app_sync_v1)
 *   - boot never clobbers offline edits (entity merge instead)
 *   - push only clears dirty after a confirmed 2xx
 *   - entry timestamps are never re-stamped at sync time
 * Endpoint / key / row (app_state id=main) are identical to the website.
 */
(function () {
  'use strict';

  var ENDPOINT = 'https://jotmokrlfagimoaucmts.supabase.co/rest/v1/app_state';
  var KEY = 'sb_publishable_chn52B2z-3YE3cvKUO2qHw_Mj9a-HYI';
  var SCHOOL_KEY = 'gallayr_school_db_v1';
  var TAABUUR_KEY = 'gallayr_taabuur_db_v1';
  var SYNC_KEY = 'gallayr_app_sync_v1';

  var AUTOMATED = typeof navigator !== 'undefined' && navigator.webdriver === true;

  var inflight = false;
  var inflightP = null;
  var dirty = false;
  var writeGen = 0; /* bumped on every local write; dirty clears only if gen unchanged after push */
  var timer = null;
  var intervalId = null;
  var needsBootstrap = false;
  var lastError = null;
  var lastSyncAt = null;
  var lastSnapshot = null; /* {school, taabuur} last state reconciled with cloud */
  var lastMergeStats = { conflicts: 0, cloudUpdates: 0 };
  var listeners = [];

  /* ---------------- storage ---------------- */

  function local(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) { return false; }
  }

  function persistState() {
    save(SYNC_KEY, {
      v: 1,
      dirty: dirty,
      writeGen: writeGen,
      lastSyncAt: lastSyncAt,
      lastSnapshot: lastSnapshot
    });
  }

  function loadState() {
    var s = local(SYNC_KEY);
    if (s && s.v === 1) {
      dirty = !!s.dirty;
      writeGen = s.writeGen || 0;
      lastSyncAt = s.lastSyncAt || null;
      lastSnapshot = s.lastSnapshot || null;
    }
    needsBootstrap = !lastSyncAt;
  }

  /* Local admin password must never regress to an older cloud value.
     passwordAt = ms epoch of last local password change; missing = 0. */
  function protectPassword(target, localSchool) {
    if (!target || !localSchool || !localSchool.admin || !localSchool.admin.password) return target;
    var la = localSchool.admin;
    var lAt = la.passwordAt || 0;
    var ca = target.admin;
    var cAt = (ca && ca.passwordAt) || 0;
    if (lAt > cAt) {
      if (!target.admin) target.admin = {};
      target.admin.password = la.password;
      target.admin.passwordAt = lAt;
    }
    return target;
  }

  function schoolWithLocalPassword(cloudSchool, localSchool) {
    if (!cloudSchool || !localSchool || !localSchool.admin || !localSchool.admin.password) return cloudSchool;
    var la = localSchool.admin;
    var lAt = la.passwordAt || 0;
    var ca = cloudSchool.admin;
    var cAt = (ca && ca.passwordAt) || 0;
    if (lAt <= cAt) return cloudSchool;
    /* shallow clone so we never mutate the pull result in place unexpectedly */
    var out = {};
    var k;
    for (k in cloudSchool) {
      if (Object.prototype.hasOwnProperty.call(cloudSchool, k)) out[k] = cloudSchool[k];
    }
    out.admin = {};
    if (ca) {
      for (k in ca) {
        if (Object.prototype.hasOwnProperty.call(ca, k)) out.admin[k] = ca[k];
      }
    }
    out.admin.password = la.password;
    out.admin.passwordAt = lAt;
    return out;
  }

  /* ---------------- http ---------------- */

  function headers(extra) {
    var h = {
      'apikey': KEY,
      'Authorization': 'Bearer ' + KEY,
      'Content-Type': 'application/json'
    };
    if (extra) {
      Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    }
    return h;
  }

  function pull() {
    return fetch(ENDPOINT + '?id=eq.main&select=school,taabuur,updated_at', {
      headers: headers(),
      cache: 'no-store'
    }).then(function (res) {
      if (!res.ok) throw new Error('Supabase read failed: ' + res.status);
      return res.json();
    }).then(function (rows) {
      return rows && rows[0] ? rows[0] : null;
    });
  }

  function push(school, taabuur) {
    var body = {
      id: 'main',
      school: school || {},
      taabuur: taabuur || {},
      updated_at: new Date().toISOString()
    };
    var payload = JSON.stringify(body);
    return fetch(ENDPOINT + '?on_conflict=id', {
      method: 'POST',
      headers: headers({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
      body: payload,
      keepalive: payload.length < 60000
    }).then(function (res) {
      if (!res.ok) throw new Error('Supabase write failed: ' + res.status);
      return true;
    });
  }

  /* Document-level freshness (ms). Prefer school/taabuur.updatedAt stamped on
     every local write; fall back to 0 when unknown. Row updated_at is NOT used
     for content freshness — a stale push bumps it without being newer. */
  function docAt(obj) {
    if (!obj || typeof obj !== 'object') return 0;
    var t = obj.updatedAt;
    if (typeof t === 'number' && isFinite(t) && t > 0) return t;
    if (typeof t === 'string' && t) {
      var p = Date.parse(t);
      if (isFinite(p)) return p;
    }
    return 0;
  }

  function localFreshness(school, taabuur) {
    return Math.max(docAt(school), docAt(taabuur));
  }

  function cloudFreshness(cloud) {
    if (!cloud) return 0;
    return Math.max(docAt(cloud.school), docAt(cloud.taabuur));
  }

  /* ---------------- merge engine ----------------
   * Rules: arrays merge by entity id (cloud = base order); an entity survives
   * as local iff local changed it vs lastSnapshot, else cloud wins; local-only
   * entities (new) and cloud-only entities (other device) are both kept; a
   * snapshot entity missing locally is a local deletion (dropped). Objects
   * merge leaf-wise with the same "local wins only if changed" rule. This is
   * what preserves entry timestamps: they are leaves — unchanged locally →
   * cloud's value, changed locally (at entry time) → local value kept.
   */

  /* --- tombstones (gone): permanent deletes never resurrect --- */
  var activeGone = null;

  function isGoneId(id) {
    return activeGone != null && !!activeGone[String(id)];
  }

  function collectGoneIds(doc) {
    var s = Object.create(null);
    if (doc && Array.isArray(doc.gone)) {
      doc.gone.forEach(function (id) {
        if (id != null && id !== '') s[String(id)] = true;
      });
    }
    return s;
  }

  function loadGoneSet(set, src) {
    if (!src || !Array.isArray(src.gone)) return;
    src.gone.forEach(function (id) {
      if (id != null && id !== '') set[String(id)] = true;
    });
  }

  function mergeGoneLists(a, b) {
    var s = Object.create(null);
    function add(list) {
      if (!Array.isArray(list)) return;
      list.forEach(function (id) {
        if (id != null && id !== '') s[String(id)] = true;
      });
    }
    add(a);
    add(b);
    return Object.keys(s);
  }

  function entityGone(e, gone) {
    if (!e || typeof e !== 'object') return false;
    if (e.id != null && gone[String(e.id)]) return true;
    if (e.roundId != null && gone[String(e.roundId)]) return true;
    if (e.seasonId != null && gone[String(e.seasonId)]) return true;
    if (e.studentId != null && gone[String(e.studentId)]) return true;
    if (e.teacherId != null && gone[String(e.teacherId)]) return true;
    return false;
  }

  function applyGone(doc) {
    if (!doc || typeof doc !== 'object') return doc;
    if (!Array.isArray(doc.gone)) return doc;
    var gone = collectGoneIds(doc);
    if (!Object.keys(gone).length) return doc;
    Object.keys(doc).forEach(function (key) {
      if (key === 'gone' || key === 'audit' || key === 'trash' ||
          key === 'counters' || key === 'teacherPerms') return;
      var v = doc[key];
      if (Array.isArray(v)) {
        doc[key] = v.filter(function (e) { return !entityGone(e, gone); });
      }
    });
    if (Array.isArray(doc.trash)) {
      doc.trash = doc.trash.filter(function (entry) {
        if (entry && entry.season && entry.season.id != null && gone[String(entry.season.id)]) return false;
        if (entry && entry.round && entry.round.id != null && gone[String(entry.round.id)]) return false;
        return true;
      });
    }
    return doc;
  }

  function sanitizeForPush(localDoc, cloudDoc) {
    var out = localDoc && typeof localDoc === 'object' ? JSON.parse(JSON.stringify(localDoc)) : (localDoc || {});
    var gone = Object.create(null);
    var k;
    var cloudGone = collectGoneIds(cloudDoc);
    for (k in cloudGone) if (Object.prototype.hasOwnProperty.call(cloudGone, k)) gone[k] = true;
    var localGone = collectGoneIds(out);
    for (k in localGone) if (Object.prototype.hasOwnProperty.call(localGone, k)) gone[k] = true;
    if (Object.keys(gone).length) {
      if (!Array.isArray(out.gone)) out.gone = [];
      out.gone = mergeGoneLists(out.gone, cloudDoc && cloudDoc.gone);
      Object.keys(out).forEach(function (key) {
        if (key === 'gone' || key === 'audit' || key === 'trash' ||
            key === 'counters' || key === 'teacherPerms') return;
        var v = out[key];
        if (Array.isArray(v)) {
          out[key] = v.filter(function (e) { return !entityGone(e, gone); });
        }
      });
      if (Array.isArray(out.trash)) {
        out.trash = out.trash.filter(function (entry) {
          if (entry && entry.season && entry.season.id != null && gone[String(entry.season.id)]) return false;
          if (entry && entry.round && entry.round.id != null && gone[String(entry.round.id)]) return false;
          return true;
        });
      }
    }
    return out;
  }

  function mergeArray(base, loc, snap) {
    if (!Array.isArray(base)) base = [];
    if (!Array.isArray(loc)) loc = [];
    if (!Array.isArray(snap)) snap = [];

    if (base.length + loc.length === 0) return [];
    var all = base.concat(loc);
    var idsOk = all.every(function (e) { return e && e.id != null; });
    if (!idsOk) {
      /* no ids → whole-array leaf: local wins only if changed vs snapshot */
      return sameJson(loc, snap) ? base : loc;
    }

    var baseById = indexById(base);
    var locById = indexById(loc);
    var snapById = indexById(snap);
    var out = [];
    var emitted = {};

    function emit(k, entity) {
      if (emitted[k]) return;
      if (isGoneId(k)) return;
      emitted[k] = true;
      out.push(entity);
    }

    /* 1. cloud order: keep cloud entities unless locally changed or locally deleted */
    base.forEach(function (e) {
      var k = String(e.id);
      var locE = locById[k];
      var snapE = snapById[k];
      if (locE) {
        emit(k, pickLeaf(e, locE, snapE));
      } else {
        /* local missing: local deleted it (or never had it before a cloud add —
           snapshot tells us: if snapshot had it, this is a local deletion → drop;
           if snapshot didn't have it, cloud added it while we were away and we
           simply lack it locally → keep cloud's) */
        if (snapE) return; /* local deletion wins → drop */
        emit(k, e);
      }
    });

    /* 2. local-only entities */
    loc.forEach(function (e) {
      var k = String(e.id);
      if (emitted[k]) return;
      if (!baseById[k] && !snapById[k]) {
        emit(k, e);           /* newly created locally → keep */
      } else if (!baseById[k] && snapById[k]) {
        /* cloud deleted it: local wins only if we changed it since snapshot */
        if (!sameJson(e, snapById[k])) { lastMergeStats.conflicts++; emit(k, e); }
      }
      /* else: base has it → already handled in step 1 */
    });

    return out;
  }

  function indexById(arr) {
    var m = {};
    arr.forEach(function (e) {
      if (e && e.id != null) m[String(e.id)] = e;
    });
    return m;
  }

  function sameJson(a, b) {
    if (a === b) return true;
    try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; }
  }

  function isPlainObj(x) {
    return x !== null && typeof x === 'object' && !Array.isArray(x);
  }

  /* leaf decision + conflict accounting: local wins iff it changed vs snapshot.
     conflict = both sides changed and differ; cloudUpdate = cloud changed, local unchanged. */
  function pickLeaf(base, loc, snap) {
    var localChanged = !sameJson(loc, snap);
    if (!localChanged) {
      if (!sameJson(base, snap) && !sameJson(base, loc)) lastMergeStats.cloudUpdates++;
      return base;
    }
    if (!sameJson(base, snap) && !sameJson(base, loc)) lastMergeStats.conflicts++;
    return loc;
  }

  /* leaf / object / array merge: local wins only when it changed vs snapshot */
  function mergeValue(base, loc, snap) {
    if (Array.isArray(base) || Array.isArray(loc)) {
      return mergeArray(
        Array.isArray(base) ? base : [],
        Array.isArray(loc) ? loc : [],
        Array.isArray(snap) ? snap : []
      );
    }
    if (isPlainObj(base) && isPlainObj(loc)) {
      return mergeObject(base, loc, snap);
    }
    if (isPlainObj(loc) && !isPlainObj(base)) {
      /* type mismatch: local wins only if changed */
      return pickLeaf(base, loc, snap);
    }
    if (isPlainObj(base) && !isPlainObj(loc)) {
      return pickLeaf(base, loc, snap);
    }
    /* leaves (string/number/bool/null) */
    return pickLeaf(base, loc, snap);
  }

  function mergeObject(base, loc, snap) {
    if (!isPlainObj(base)) base = {};
    if (!isPlainObj(loc)) loc = {};
    if (!isPlainObj(snap)) snap = {};
    var out = {};
    var keys = {};
    Object.keys(base).forEach(function (k) { keys[k] = true; });
    Object.keys(loc).forEach(function (k) { keys[k] = true; });
    Object.keys(keys).forEach(function (k) {
      var bHas = Object.prototype.hasOwnProperty.call(base, k);
      var lHas = Object.prototype.hasOwnProperty.call(loc, k);
      var sHas = Object.prototype.hasOwnProperty.call(snap, k);
      if (bHas && lHas) {
        out[k] = mergeValue(base[k], loc[k], snap[k]);
      } else if (lHas && !bHas) {
        /* only local: new key → keep; changed-then-removed-by-cloud → keep if changed */
        if (!sHas) out[k] = loc[k];
        else if (!sameJson(loc[k], snap[k])) out[k] = loc[k];
        /* else: cloud removed it and we didn't change it → drop */
      } else if (bHas && !lHas) {
        /* only cloud: cloud added it → keep; we deleted it → drop if snapshot had it */
        if (!sHas) out[k] = base[k];
        /* snapshot had it, local doesn't → local deletion wins → drop */
      }
    });
    return out;
  }

  function mergePair(cloud, local, snap) {
    cloud = cloud || {};
    local = local || {};
    snap = snap || {};
    activeGone = Object.create(null);
    loadGoneSet(activeGone, cloud.school);
    loadGoneSet(activeGone, cloud.taabuur);
    loadGoneSet(activeGone, local.school);
    loadGoneSet(activeGone, local.taabuur);
    var out = {};
    try {
      ['school', 'taabuur'].forEach(function (k) {
        var cloudHas = Object.prototype.hasOwnProperty.call(cloud, k) && cloud[k] != null;
        /* cloud row/key absent = "no information", not "deleted" → local stands;
           only a present cloud value participates in the three-way merge */
        out[k] = cloudHas ? mergeValue(cloud[k], local[k], snap[k]) : local[k];
        /* union tombstones (array-shaped only; scalar leaf keys named gone stay normal merge) */
        var cloudGone = cloud[k] && cloud[k].gone;
        var localGone = local[k] && local[k].gone;
        if (out[k] && (Array.isArray(cloudGone) || Array.isArray(localGone))) {
          out[k].gone = mergeGoneLists(cloudGone, localGone);
          applyGone(out[k]);
        }
      });
    } finally {
      activeGone = null;
    }
    return out;
  }

  /* ---------------- status / listeners ---------------- */

  function isOnline() {
    return typeof navigator === 'undefined' || navigator.onLine !== false;
  }

  function status() {
    return {
      online: isOnline(),
      dirty: dirty,
      inflight: inflight,
      needsBootstrap: needsBootstrap,
      lastSyncAt: lastSyncAt,
      lastError: lastError,
      mergeStats: { conflicts: lastMergeStats.conflicts, cloudUpdates: lastMergeStats.cloudUpdates }
    };
  }

  function notify() {
    var s = status();
    listeners.forEach(function (fn) {
      try { fn(s); } catch (e) { /* listener error must not break sync */ }
    });
  }

  function schedule(ms) {
    if (AUTOMATED) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { timer = null; syncNow(); }, ms || 250);
  }

  /* ---------------- sync cycle ---------------- */

  function syncNow() {
    if (AUTOMATED) return Promise.resolve(status());
    if (inflight) return inflightP;
    if (!isOnline()) {
      lastError = 'offline';
      notify();
      return Promise.resolve(status());
    }

    inflight = true;
    notify();

    inflightP = pull().then(function (cloud) {
      /* Journal restore in progress (keys missing at load): reading local state now
       * would see stale/absent data and could clobber a pending restore. app.js
       * re-boots this layer after journal.ready with a fresh loadState(). */
      if (window.TaabuurJournal && !window.TaabuurJournal.settled && window.TaabuurJournal.restorePending) {
        return;
      }
      lastMergeStats = { conflicts: 0, cloudUpdates: 0 };
      var localSchool = local(SCHOOL_KEY);
      var localTaabuur = local(TAABUUR_KEY);
      var hadLocal = localSchool !== null || localTaabuur !== null;
      var genAtPull = writeGen;

      if (!hadLocal) {
        /* first run, nothing local yet: adopt cloud wholesale */
        if (cloud && (cloud.school || cloud.taabuur)) {
          if (cloud.school) save(SCHOOL_KEY, applyGone(cloud.school));
          if (cloud.taabuur) save(TAABUUR_KEY, applyGone(cloud.taabuur));
          lastSnapshot = { school: applyGone(cloud.school), taabuur: applyGone(cloud.taabuur) };
          dirty = false;
        }
        needsBootstrap = false;
        lastError = null;
        lastSyncAt = new Date().toISOString();
        persistState();
        return;
      }

      var cloudAt = cloudFreshness(cloud);
      var localAt = localFreshness(localSchool, localTaabuur);

      if (!dirty) {
        /* No pending local edits. Decide by document freshness first:
           - cloud strictly newer → adopt cloud (password-protected)
           - local strictly newer → treat as lost dirty → merge + push below
           - tie / unknown → snapshot drift only when a snapshot exists
             (null snapshot must NOT mean "local changed" — that restored old data) */
        if (cloud && cloudAt > localAt) {
          var adoptSchool = cloud.school ? schoolWithLocalPassword(cloud.school, localSchool) : null;
          if (adoptSchool) save(SCHOOL_KEY, applyGone(adoptSchool));
          if (cloud.taabuur) save(TAABUUR_KEY, applyGone(cloud.taabuur));
          lastSnapshot = {
            school: applyGone(adoptSchool || cloud.school || null),
            taabuur: applyGone(cloud.taabuur || null)
          };
          needsBootstrap = false;
          lastError = null;
          lastSyncAt = new Date().toISOString();
          persistState();
          return;
        }
        if (localAt > cloudAt) {
          dirty = true; /* local has newer writes than cloud → push below */
        } else {
          var snap = lastSnapshot;
          var drifted = false;
          if (snap && (snap.school || snap.taabuur)) {
            drifted = !sameJson(localSchool, snap.school) || !sameJson(localTaabuur, snap.taabuur);
          }
          if (drifted) {
            dirty = true;
          } else if (cloud && (cloud.school || cloud.taabuur)) {
            /* timestamps equal/unknown and local matches snapshot (or no snapshot).
               If cloud content differs from our snapshot but carries no document
               updatedAt, treat it as an untrusted overwrite (stale push) and
               push local instead of adopting. Cloud with updatedAt wins. */
            var snapCloudDiffers = snap && (snap.school || snap.taabuur) &&
              (!sameJson(cloud.school, snap.school) || !sameJson(cloud.taabuur, snap.taabuur));
            var cloudClaimsFresh = cloudAt > 0;
            if (snapCloudDiffers && !cloudClaimsFresh && (localSchool || localTaabuur)) {
              dirty = true; /* heal cloud from local */
            } else {
              var adoptSchool2 = cloud.school ? schoolWithLocalPassword(cloud.school, localSchool) : null;
              if (adoptSchool2) save(SCHOOL_KEY, applyGone(adoptSchool2));
              if (cloud.taabuur) save(TAABUUR_KEY, applyGone(cloud.taabuur));
              lastSnapshot = {
                school: applyGone(adoptSchool2 || cloud.school || null),
                taabuur: applyGone(cloud.taabuur || null)
              };
              needsBootstrap = false;
              lastError = null;
              lastSyncAt = new Date().toISOString();
              persistState();
              return;
            }
          } else {
            lastSnapshot = { school: localSchool, taabuur: localTaabuur };
            needsBootstrap = false;
            lastError = null;
            lastSyncAt = new Date().toISOString();
            persistState();
            return;
          }
        }
      } else {
        /* dirty: if cloud content is strictly newer than local, a stale local
           dirty (journal restore / lost flag with old data) must not win. */
        if (cloud && cloudAt > localAt) {
          var adoptSchool3 = cloud.school ? schoolWithLocalPassword(cloud.school, localSchool) : null;
          if (adoptSchool3) save(SCHOOL_KEY, applyGone(adoptSchool3));
          if (cloud.taabuur) save(TAABUUR_KEY, applyGone(cloud.taabuur));
          lastSnapshot = {
            school: applyGone(adoptSchool3 || cloud.school || null),
            taabuur: applyGone(cloud.taabuur || null)
          };
          dirty = false;
          needsBootstrap = false;
          lastError = null;
          lastSyncAt = new Date().toISOString();
          persistState();
          return;
        }
      }

      /* dirty (or local-newer drift): entity-merge cloud + local against lastSnapshot.
         When lastSnapshot is null, merge still keeps local-only entities; cloud
         entities missing locally are kept only if snapshot had them (deletion)
         or snapshot is empty and cloud is older — pass cloud as base with a
         synthetic snapshot equal to cloud for entities local lacks when local
         is newer, so stale cloud rows are not re-introduced. */
      var mergeSnap = lastSnapshot;
      if ((!mergeSnap || (!mergeSnap.school && !mergeSnap.taabuur)) && cloud && localAt >= cloudAt) {
        /* no ancestor + local at least as fresh: treat cloud as the snapshot
           so cloud-only stale entities are treated as "cloud added" only when
           local doesn't have them — actually for stale cloud we want them DROPPED
           when local is newer wholesale. Use cloud itself as snap so missing
           local entities look like local deletions only if snap had them...
           If snap === cloud, snapE exists for cloud entities → local missing → drop.
           That drops cloud-only rows when local is authoritative — correct when
           local is newer. */
        mergeSnap = { school: cloud.school, taabuur: cloud.taabuur };
      }
      var merged = mergePair(cloud, { school: localSchool, taabuur: localTaabuur }, mergeSnap);
      if (merged.school) {
        protectPassword(merged.school, localSchool);
        save(SCHOOL_KEY, merged.school);
      }
      if (merged.taabuur) save(TAABUUR_KEY, merged.taabuur);

      /* Defense-in-depth: never push entities already tombstoned in cloud or local */
      var pushSchool = merged.school ? sanitizeForPush(merged.school, cloud && cloud.school) : merged.school;
      var pushTaabuur = merged.taabuur ? sanitizeForPush(merged.taabuur, cloud && cloud.taabuur) : merged.taabuur;

      /* Do NOT clear dirty before push — only after a confirmed 2xx and only
         if no local write happened while the push was in flight. */
      return push(pushSchool, pushTaabuur).then(function () {
        if (writeGen === genAtPull) dirty = false;
        lastSnapshot = { school: pushSchool, taabuur: pushTaabuur };
        if (pushSchool) save(SCHOOL_KEY, pushSchool);
        if (pushTaabuur) save(TAABUUR_KEY, pushTaabuur);
        lastError = null;
        lastSyncAt = new Date().toISOString();
        persistState();
      }).catch(function (e) {
        dirty = true; /* push failed → keep pending */
        lastError = String((e && e.message) || e);
        persistState();
      });
    }).catch(function (e) {
      lastError = String((e && e.message) || e);
      /* offline / server error: keep dirty exactly as it is */
      persistState();
    }).then(function () {
      inflight = false;
      inflightP = null;
      notify();
      if (dirty && isOnline()) schedule(5000); /* retry soon after a failed cycle */
      return status();
    });

    return inflightP;
  }

  function boot() {
    loadState();

    if (AUTOMATED) {
      needsBootstrap = false;
      return Promise.resolve(status());
    }

    return syncNow().then(function (s) {
      /* reachable-but-empty server still counts as bootstrapped only when we hold data */
      if (!s.needsBootstrap) return s;
      return s;
    });
  }

  /* ---------------- interface used by store.js / taabuur.js ---------------- */

  function queueWrite() {
    if (AUTOMATED) return;
    writeGen++;
    dirty = true;
    persistState();
    notify();
    if (isOnline()) schedule(250);
  }

  window.SupabaseSync = {
    boot: boot,
    pushSchool: function (db) { queueWrite(); },
    pushTaabuur: function (db) { queueWrite(); },
    adoptSchool: function (db) { /* app does not adopt website theme/data behind the UI */ },
    adoptTheme: function () { /* Taabuur app has its own theme */ },
    flushNow: function () { return syncNow(); },
    syncNow: syncNow,
    getStatus: status,
    onChange: function (fn) {
      if (typeof fn === 'function') listeners.push(fn);
      return function () {
        var i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    },
    /* exposed for unit tests */
    _merge: { array: mergeArray, object: mergeObject, value: mergeValue, pair: mergePair },
    _internals: {
      loadState: loadState,
      persistState: persistState,
      clearRetry: function () {
        if (timer) { clearTimeout(timer); timer = null; }
      },
      setStatus: function (s) {
        if ('dirty' in s) dirty = !!s.dirty;
        if ('lastSyncAt' in s) lastSyncAt = s.lastSyncAt;
        if ('lastSnapshot' in s) lastSnapshot = s.lastSnapshot;
        if ('lastError' in s) lastError = s.lastError;
        needsBootstrap = !lastSyncAt;
      },
      getState: function () {
        return {
          dirty: dirty,
          lastSyncAt: lastSyncAt,
          lastSnapshot: lastSnapshot,
          lastError: lastError,
          needsBootstrap: needsBootstrap
        };
      },
      resetMergeStats: function () {
        lastMergeStats = { conflicts: 0, cloudUpdates: 0 };
      }
    }
  };

  /* auto-sync triggers: connectivity regain, app resume, periodic retry */
  if (!AUTOMATED && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', function () { syncNow(); });
    window.addEventListener('offline', function () { lastError = 'offline'; notify(); });
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible' && (dirty || needsBootstrap)) syncNow();
      });
    }
    intervalId = setInterval(function () {
      if ((dirty || needsBootstrap) && isOnline()) syncNow();
    }, 30000);
  }

  boot();
})();
