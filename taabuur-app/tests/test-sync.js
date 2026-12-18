// Taabuur App — offline-first sync layer tests (P2)
// Covers: entity-merge rules, timestamp preservation, dirty persistence,
// bootstrap/adopt, push-fail retry, offline pull failure.
const mem = {};
global.localStorage = {
  getItem: k => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: k => { delete mem[k]; }
};
global.window = global;

const SCHOOL_KEY = 'gallayr_school_db_v1';
const TAABUUR_KEY = 'gallayr_taabuur_db_v1';
const SYNC_KEY = 'gallayr_app_sync_v1';

/* ---- fetch mock (configured per test via fetchPlan) ---- */
let fetchPlan = { rows: [], pull: 'ok', push: 'ok' };
let fetchLog = [];
global.fetch = function (url, opts) {
  const isPush = !!(opts && opts.method === 'POST');
  fetchLog.push({ url: String(url), isPush, body: opts && opts.body });
  const mode = isPush ? fetchPlan.push : fetchPlan.pull;
  if (mode === 'reject') {
    return Promise.reject(new Error(isPush ? 'push network down' : 'network down'));
  }
  if (mode !== 'ok') {
    const status = mode === 'http500' ? 500 : 404;
    return Promise.resolve({ ok: false, status, json: () => Promise.resolve({}) });
  }
  if (isPush) {
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
  }
  return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(fetchPlan.rows) });
};

require('/root/Craft Anything/gallayr-ekulmis-com/taabuur-app/web/js/core/supabase.js');

const SS = window.SupabaseSync;
const M = SS._merge;

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ FAIL: ' + msg); }
}
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }

function reset(o) {
  o = o || {};
  delete mem[SCHOOL_KEY];
  delete mem[TAABUUR_KEY];
  delete mem[SYNC_KEY];
  if (o.school !== undefined) mem[SCHOOL_KEY] = JSON.stringify(o.school);
  if (o.taabuur !== undefined) mem[TAABUUR_KEY] = JSON.stringify(o.taabuur);
  SS._internals.clearRetry();
  SS._internals.setStatus({
    dirty: !!o.dirty,
    lastSyncAt: o.lastSyncAt !== undefined ? o.lastSyncAt : '2026-01-01T00:00:00.000Z',
    lastSnapshot: o.lastSnapshot !== undefined ? o.lastSnapshot : null,
    lastError: null
  });
  fetchPlan = { rows: o.rows || [], pull: o.pull || 'ok', push: o.push || 'ok' };
  fetchLog = [];
}

function pushBody() {
  const p = fetchLog.filter(e => e.isPush);
  return p.length ? JSON.parse(p[p.length - 1].body) : null;
}
function readLocal(key) { return mem[key] !== undefined ? JSON.parse(mem[key]) : null; }

function arrIds(a) { return (a || []).map(e => String(e.id)); }

async function main() {

  /* ============ merge: objects & leaves ============ */
  console.log('--- merge: objects & leaves ---');
  {
    const m = M.pair(
      { school: { name: 'Cloud' } },
      { school: { name: 'Local' } },
      { school: { name: 'Local' } }   /* snap == local → local unchanged */
    );
    eq(m.school.name, 'Cloud', 'M1 cloud wins when local unchanged');
  }
  {
    const m = M.pair(
      { school: { name: 'Cloud' } },
      { school: { name: 'Local' } },
      { school: { name: 'Before' } }  /* local changed vs snap */
    );
    eq(m.school.name, 'Local', 'M2 local wins when changed locally');
  }
  {
    const m = M.pair(
      { school: { a: 1 } },
      { school: { a: 1, b: 2 } },
      { school: { a: 1 } }
    );
    eq(m.school.b, 2, 'M3 local-only key kept');
    eq(m.school.a, 1, 'M3 shared unchanged key = cloud (same value)');
  }
  {
    const m = M.pair(
      { school: { a: 1, c: 3 } },
      { school: { a: 1 } },
      { school: { a: 1 } }
    );
    eq(m.school.c, 3, 'M4 cloud-only key kept (other device added)');
  }
  {
    /* cloud removed key that snapshot had; local unchanged → cloud deletion wins */
    const m = M.pair(
      { school: { a: 1 } },
      { school: { a: 1, gone: 'x' } },
      { school: { a: 1, gone: 'x' } }
    );
    ok(!('gone' in m.school), 'M5 cloud-deleted key dropped when local unchanged');
  }
  {
    /* cloud removed key; local changed it since snapshot → local keeps it */
    const m = M.pair(
      { school: { a: 1 } },
      { school: { a: 1, gone: 'changed' } },
      { school: { a: 1, gone: 'original' } }
    );
    eq(m.school.gone, 'changed', 'M5b locally-changed key survives cloud deletion');
  }

  /* ============ merge: arrays by id ============ */
  console.log('--- merge: arrays by id ---');
  {
    const cloud = [{ id: 1, x: 'c1' }, { id: 2, x: 'c2' }];
    const local = [{ id: 1, x: 'l1' }, { id: 2, x: 'c2' }];
    const snap  = [{ id: 1, x: 'c1' }, { id: 2, x: 'c2' }];
    const m = M.array(cloud, local, snap);
    eq(m.length, 2, 'M6 both-side edits: size kept');
    eq(m[0].x, 'l1', 'M6 locally changed entity wins');
    eq(m[1].x, 'c2', 'M6 unchanged entity = cloud');
  }
  {
    const m = M.array(
      [{ id: 1 }, { id: 3 }],
      [{ id: 1 }],
      [{ id: 1 }]
    );
    eq(arrIds(m).join(','), '1,3', 'M7 cloud-only entity kept (other device added)');
  }
  {
    const m = M.array(
      [{ id: 1 }],
      [{ id: 1 }, { id: 2, mine: true }],
      [{ id: 1 }]
    );
    eq(arrIds(m).join(','), '1,2', 'M8 local-only entity kept (we added)');
  }
  {
    /* local deletion: snap had R1, local dropped it, cloud still has it */
    const m = M.array(
      [{ id: 'R1' }, { id: 'R2' }],
      [{ id: 'R2' }],
      [{ id: 'R1' }, { id: 'R2' }]
    );
    eq(arrIds(m).join(','), 'R2', 'M9 local deletion wins (dropped)');
  }
  {
    /* cloud deleted E1, local unchanged → dropped */
    const m = M.array(
      [{ id: 2 }],
      [{ id: 1, v: 'same' }, { id: 2 }],
      [{ id: 1, v: 'same' }, { id: 2 }]
    );
    eq(arrIds(m).join(','), '2', 'M10a cloud deletion wins when local unchanged');
  }
  {
    /* cloud deleted E1, local edited it → local kept (membership, order is cloud-first) */
    const m = M.array(
      [{ id: 2 }],
      [{ id: 1, v: 'edited' }, { id: 2 }],
      [{ id: 1, v: 'same' }, { id: 2 }]
    );
    const ids = arrIds(m);
    ok(ids.length === 2 && ids.indexOf('1') >= 0 && ids.indexOf('2') >= 0,
      'M10b local edit survives cloud deletion');
    eq(m.find(e => e.id === 1).v, 'edited', 'M10b edited content kept');
  }
  {
    /* no stable ids → whole-array leaf rule */
    const m = M.array(['a'], ['a'], ['a']);
    eq(m.join(','), 'a', 'M11a no-id array: unchanged local → cloud');
    const m2 = M.array(['a'], ['b'], ['a']);
    eq(m2.join(','), 'b', 'M11b no-id array: changed local wins');
  }

  /* ============ timestamps ============ */
  console.log('--- timestamps preserved ---');
  {
    const entryTs = '2026-02-01T09:30:00.000Z';
    const snap  = { taabuur: { classResults: [{ id: 'TCR1', rating: 5, createdAt: '2026-01-01T00:00:00.000Z' }] } };
    const local = { taabuur: { classResults: [
      { id: 'TCR1', rating: 5, createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'TCR2', rating: 4, createdAt: entryTs }
    ] } };
    const cloud = { taabuur: { classResults: [
      { id: 'TCR1', rating: 5, createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'TCR3', rating: 9, createdAt: '2026-02-02T00:00:00.000Z' }
    ] } };
    const m = M.pair(cloud, local, snap);
    const r2 = m.taabuur.classResults.find(e => e.id === 'TCR2');
    const r3 = m.taabuur.classResults.find(e => e.id === 'TCR3');
    const r1 = m.taabuur.classResults.find(e => e.id === 'TCR1');
    ok(!!r2 && r2.createdAt === entryTs, 'M12a local entry keeps ORIGINAL createdAt (never re-stamped)');
    ok(!!r3 && r3.createdAt === '2026-02-02T00:00:00.000Z', 'M12b other-device entry kept with its ts');
    ok(!!r1 && r1.rating === 5, 'M12c unchanged entry survives');
    eq(m.taabuur.classResults.length, 3, 'M12d all three entries present');
  }
  {
    const m = M.pair(
      { taabuur: { counters: { n: 5 } } },
      { taabuur: { counters: { n: 2 } } },
      { taabuur: { counters: { n: 1 } } }
    );
    eq(m.taabuur.counters.n, 2, 'M13 counter: local changed → local');
  }

  /* ============ pair with absent cloud ============ */
  console.log('--- pair with absent cloud ---');
  {
    const local = { school: { name: 'L' }, taabuur: { rounds: [{ id: 'R1' }] } };
    const m = M.pair(null, local, null);
    eq(m.school.name, 'L', 'M14a cloud row null → local school intact');
    eq(m.taabuur.rounds.length, 1, 'M14b cloud row null → local taabuur intact');
  }

  /* ============ cycle: bootstrap & adopt ============ */
  console.log('--- sync cycle ---');
  {
    reset({ lastSyncAt: null, rows: [{ school: { name: 'CloudSchool' }, taabuur: { rounds: [] } }] });
    ok(SS.getStatus().needsBootstrap === true, 'C1a never-synced → needsBootstrap');
    await SS.syncNow();
    eq(readLocal(SCHOOL_KEY).name, 'CloudSchool', 'C1b first run: cloud adopted into local');
    ok(SS.getStatus().lastSyncAt !== null, 'C1c lastSyncAt recorded');
    ok(SS.getStatus().needsBootstrap === false, 'C1d bootstrap satisfied after pull');
    eq(SS.getStatus().dirty, false, 'C1e adopt path leaves clean state');
  }
  {
    reset({ school: { name: 'old' }, taabuur: { rounds: [] }, dirty: false, rows: [{ school: { name: 'new' }, taabuur: { rounds: [] } }] });
    await SS.syncNow();
    eq(readLocal(SCHOOL_KEY).name, 'new', 'C2 clean local refreshes from cloud');
  }
  {
    reset({ school: { name: 'keep' }, dirty: false, rows: [] });
    await SS.syncNow();
    eq(readLocal(SCHOOL_KEY).name, 'keep', 'C3 empty cloud row → local intact');
    ok(SS.getStatus().lastSyncAt !== '2026-01-01T00:00:00.000Z', 'C3b server reach still records sync time');
    eq(SS._internals.getState().lastSnapshot.school.name, 'keep', 'C3c snapshot advanced to local');
  }

  /* ============ cycle: dirty merge both directions ============ */
  console.log('--- dirty merge ---');
  {
    const snap = { school: { name: 'X' }, taabuur: { rounds: [{ id: 'R1', title: 't1' }] } };
    reset({
      school: { name: 'X' },
      taabuur: { rounds: [{ id: 'R1', title: 't1' }, { id: 'R2', title: 'mine' }] },
      dirty: true,
      lastSnapshot: snap,
      rows: [{ school: { name: 'Y' }, taabuur: { rounds: [{ id: 'R1', title: 't1' }, { id: 'R3', title: 'theirs' }] } }]
    });
    await SS.syncNow();
    const s = readLocal(SCHOOL_KEY);
    const t = readLocal(TAABUUR_KEY);
    eq(s.name, 'Y', 'D1 untouched local field yields to cloud rename');
    const ids = arrIds(t.rounds);
    ok(ids.indexOf('R1') >= 0 && ids.indexOf('R2') >= 0 && ids.indexOf('R3') >= 0,
      'D2 merged rounds = cloud + local-new + both survive');
    eq(t.rounds.find(r => r.id === 'R2').title, 'mine', 'D2b local round content kept');
    eq(t.rounds.find(r => r.id === 'R3').title, 'theirs', 'D2c cloud round content kept');
    eq(SS.getStatus().dirty, false, 'D3 push ok → dirty cleared');
    ok(SS.getStatus().lastError === null, 'D3b no error after success');
    const body = pushBody();
    ok(!!body, 'D4 a push happened');
    eq(body.school.name, 'Y', 'D4b pushed school has merged value');
    eq(body.taabuur.rounds.length, 3, 'D4c pushed rounds = all 3');
    ok(typeof body.updated_at === 'string' && body.updated_at.length > 10, 'D4d updated_at = sync metadata (allowed to be now)');
  }

  /* ============ failure paths ============ */
  console.log('--- failure paths ---');
  {
    /* local data + dirty + push fails → pending must survive */
    reset({
      school: { name: 'local' },
      taabuur: { rounds: [] },
      dirty: true,
      lastSnapshot: { school: { name: 'local' }, taabuur: { rounds: [] } },
      push: 'http500',
      rows: [{ school: { name: 'cloud' }, taabuur: { rounds: [] } }]
    });
    await SS.syncNow();
    eq(SS.getStatus().dirty, true, 'E1 push 500 → dirty STAYS true (pending kept)');
    ok(/500/.test(SS.getStatus().lastError || ''), 'E1b lastError reports 500');
    eq(SS.getStatus().lastSyncAt, '2026-01-01T00:00:00.000Z', 'E1c failed push does not advance lastSyncAt');
    /* recovery */
    fetchPlan.push = 'ok';
    await SS.syncNow();
    eq(SS.getStatus().dirty, false, 'E1d retry after recovery clears dirty');
    ok(SS.getStatus().lastSyncAt !== '2026-01-01T00:00:00.000Z', 'E1e successful retry records sync time');
  }
  {
    reset({ dirty: true, pull: 'reject', rows: [] });
    await SS.syncNow();
    eq(SS.getStatus().dirty, true, 'E2 pull network fail → dirty preserved');
    ok(/network down/.test(SS.getStatus().lastError || ''), 'E2b lastError reports network fail');
    eq(SS.getStatus().lastSyncAt, '2026-01-01T00:00:00.000Z', 'E2c pull fail does not advance lastSyncAt');
  }

  /* ============ dirty persistence (restart proof) ============ */
  console.log('--- dirty persistence ---');
  {
    reset({ dirty: false });
    SS.pushSchool({ whatever: true });
    eq(SS.getStatus().dirty, true, 'G1 pushSchool marks dirty');
    const stored = JSON.parse(mem[SYNC_KEY]);
    eq(stored.dirty, true, 'G2 dirty persisted to SYNC_KEY (survives app restart)');
    ok(stored.v === 1, 'G2b state versioned');
    /* simulate restart: clear module state, reload from storage */
    SS._internals.setStatus({ dirty: false, lastSyncAt: null, lastSnapshot: null });
    SS._internals.loadState();
    eq(SS.getStatus().dirty, true, 'G3 reload restores dirty from disk');
  }

  /* ============ offline entry → online sync (the headline flow) ============ */
  console.log('--- offline entry then online sync ---');
  {
    const entryTs = '2026-03-05T14:20:00.000Z';
    const syncedSnap = {
      school: {},
      taabuur: { classResults: [{ id: 'TCR1', rating: 5, createdAt: '2026-01-01T00:00:00.000Z' }] }
    };
    /* offline: user enters a new class result (createdAt stamped NOW at entry) */
    reset({
      school: {},
      taabuur: { classResults: [
        { id: 'TCR1', rating: 5, createdAt: '2026-01-01T00:00:00.000Z' },
        { id: 'TCR2', rating: 4, createdAt: entryTs }
      ] },
      dirty: true,
      lastSnapshot: syncedSnap,
      pull: 'reject'           /* still offline */
    });
    await SS.syncNow();
    eq(SS.getStatus().dirty, true, 'H1 offline: entry queued, dirty kept');

    /* back online: another device meanwhile added TCR3 */
    fetchPlan.pull = 'ok';
    fetchPlan.rows = [{ school: {}, taabuur: { classResults: [
      { id: 'TCR1', rating: 5, createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'TCR3', rating: 9, createdAt: '2026-03-05T10:00:00.000Z' }
    ] } }];
    await SS.syncNow();
    const body = pushBody();
    const results = body.taabuur.classResults;
    const mine = results.find(e => e.id === 'TCR2');
    ok(!!mine, 'H2 offline-entered result synced');
    eq(mine.createdAt, entryTs, 'H2b entry date PRESERVED exactly (not re-stamped at sync)');
    eq(mine.rating, 4, 'H2c entry content preserved');
    ok(!!results.find(e => e.id === 'TCR3'), 'H2d other-device entry kept');
    eq(results.length, 3, 'H2e nothing lost');
    eq(SS.getStatus().dirty, false, 'H3 sync complete, clean');
    eq(readLocal(TAABUUR_KEY).classResults.find(e => e.id === 'TCR2').createdAt, entryTs,
      'H4 local store also holds original entry date');
  }

  /* ============ fresh install: seed → push (website-parity) ============ */
  console.log('--- fresh install seed push ---');
  {
    reset({ lastSyncAt: null, rows: [] });   /* server reachable, no row yet */
    await SS.syncNow();
    eq(SS.getStatus().needsBootstrap, false, 'F1 reachable server satisfies bootstrap');
    /* store.js seeds after sync boot */
    mem[SCHOOL_KEY] = JSON.stringify({ name: 'SeedSchool', v: 1 });
    SS.pushSchool({});
    eq(SS.getStatus().dirty, true, 'F2 seed write marks dirty');
    await SS.syncNow();
    const body = pushBody();
    ok(!!body, 'F3 seed pushed');
    eq(body.school.name, 'SeedSchool', 'F3b seed content pushed (website parity)');
    eq(SS.getStatus().dirty, false, 'F4 clean after seed push');
  }

  /* ============ notify / status surface ============ */
  console.log('--- status surface ---');
  {
    reset({});
    let seen = null;
    const off = SS.onChange(s => { seen = s; });
    SS.pushSchool({});
    ok(!!seen && seen.dirty === true, 'I1 onChange fires on write with status');
    ok(typeof seen.online === 'boolean', 'I1b status carries online flag');
    off();
    seen = null;
    SS.pushSchool({});
    ok(seen === null, 'I2 unsubscribe works');
  }

  /* ============ merge stats (P5 conflict UX) ============ */
  console.log('--- merge stats ---');
  {
    SS._internals.resetMergeStats();
    eq(M.value('cloud-v', 'local-v', 'snap-v'), 'local-v', 'X1 conflict → local kept');
    eq(SS.getStatus().mergeStats.conflicts, 1, 'X1b conflict counted');
    eq(SS.getStatus().mergeStats.cloudUpdates, 0, 'X1c not counted as cloud update');

    SS._internals.resetMergeStats();
    eq(M.value('cloud-v2', 'snap-v', 'snap-v'), 'cloud-v2', 'X2 cloud update adopted');
    eq(SS.getStatus().mergeStats.conflicts, 0, 'X2b no conflict when local unchanged');
    eq(SS.getStatus().mergeStats.cloudUpdates, 1, 'X2c cloud update counted');

    SS._internals.resetMergeStats();
    M.array([{ id: 1, x: 'c' }], [{ id: 1, x: 'l' }], [{ id: 1, x: 's' }]);
    eq(SS.getStatus().mergeStats.conflicts, 1, 'X3 array element conflict counted');

    SS._internals.resetMergeStats();
    M.pair({ school: { a: 1 } }, { school: { a: 1 } }, { school: { a: 1 } });
    eq(SS.getStatus().mergeStats.conflicts, 0, 'X4 nothing changed → no conflict');
    eq(SS.getStatus().mergeStats.cloudUpdates, 0, 'X4b nothing changed → no cloud update');
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.error('UNCAUGHT:', e);
  process.exit(1);
});
