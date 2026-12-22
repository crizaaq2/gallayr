# Delivery note — 2026-12-22

## Install this APK only
- `/sdcard/Download/Taabuur-TOMBSTONE.apk`
- md5: `438e48d4c2558e54bba5d3f8b2b9447b`
- size: 9685584

## Do NOT install
Old Taabuur APKs moved to `/sdcard/Download/OLD-APK-DO-NOT-INSTALL/`:
CUSUB-0920, CUSUB-NAS, FIX, SYNC-FIX — these lack push sanitize and can re-upload SEA0001.

## Cloud (Supabase app_state main)
- seasons: SEA0002 WAREEGGA 2AAD only
- gone: SEA0001, RND0001-6, TCR00001-4
- Restored 2026-12-22T03:36:36Z after revert incident (see CLOUD-REVERT-INCIDENT-20261222.md)

## Tests
- test-taabuur.js: 373 passed
- test-sync.js: 99 passed

## Code
- tombstones (`gone`) in taabuur.js + store.js (app + website)
- applyGone / entityGone / sanitizeForPush in supabase.js (app + website)
- App push now calls sanitizeForPush before upload

## Website deploy (GitHub Pages)
- Source `app/src/{store,taabuur,supabase}.js` updated from System Website
- `node build.js` → dist OK; source tests 373 passed
- Pushed to `crizaaq2/gallayr` main: tombstones + sanitizeForPush
- Live: https://crizaaq2.github.io/gallayr/
- Official source tree also updated so future builds keep the fix

## Full test matrix (final)
- app test-taabuur.js: 373 passed, 0 failed
- app test-sync.js: 99 passed, 0 failed
- source test-taabuur.js: 373 passed, 0 failed
- source test-sync.js: 99 passed, 0 failed
- e2e taabuur-smoke.js: 145 passed, 0 failed
- remote GitHub raw == System Website == official src for store/taabuur/supabase (sha256 prefix match)

## HANDOVER
- Cilad #4 documented in both HANDOVER.md copies

## Website deploy follow-ups (2026-12-22, later)

### Nested `taabuur-app/` on Pages (was stale — fixed)
- **Was:** `https://crizaaq2.github.io/gallayr/taabuur-app/web/js/core/supabase.js` served **old** code (`sanitizeForPush=0`, 15820 B). Risk: anyone loading that nested path could run pre-tombstone sync.
- **Fix:** synced nested `web/js/core/{store,taabuur,supabase}.js` from fixed System Website copies; pushed commit `7627e9c` ("nested taabuur-app: sync tombstone + sanitizeForPush").
- **Now live:** nested `supabase.js` **28126 B**, `sanitizeForPush=3`, `taabuur.js` `markGone=10`, `store.js` `gone:` present.

### Root `supabase.js` pagehide guard
- Added `typeof window.addEventListener === 'function'` guard around `pagehide` listener (node/tests safety). Pushed commit `6355ce8`.
- Official `src/supabase.js` has the same guard; `node build.js` → dist OK.

### Parent / portal routes (pre-existing)
- `/parent/` and `/parent-portal/` root paths → **404** (no index at those dirs).
- Working entry points (HTTP 200):
  - `/parent/dashboard/`
  - `/parent-portal/login/`
  - `/teacher-portal/login/`
- Parent dashboard does **not** load `taabuur.js` (by design; parent.js never calls Taabuur).

### Official source test suite (after overwrite repair)
- Official `app/tests/` had been overwritten with taabuur-app variants requiring `../web/js/core/` (missing under `app/`).
- **Repaired:**
  - `test-taabuur.js` requires `../src/{store,taabuur}.js` → **373 passed, 0 failed**
  - `test-sync.js` requires sibling `taabuur-app/web/js/core/supabase.js` (has `M.pair` merge API) + `addEventListener` mock → **99 passed, 0 failed**
  - Sibling `taabuur-app/web/js/core/*` re-synced from fixed System Website copies.
- App suites unchanged: taabuur **373**, sync **99**.
- e2e `taabuur-smoke.js`: see run log this session.

### Final live verification (this session)
| Surface | Result |
|---------|--------|
| Root `supabase.js` | `sanitizeForPush=3` |
| Root `store.js` / `taabuur.js` | `gone:` / `markGone` present |
| Nested `taabuur-app/.../supabase.js` | 28126 B, `sanitizeForPush=3` |
| Nested `taabuur.js` | `markGone=10` |
| Cloud `taabuur.seasons` | `['SEA0002']` only |
| Cloud `taabuur.gone` | 11 ids |
| Cloud `school.gone` | `[]` |
| Parent paths | dashboard/login 200; bare `/parent/` 404 (pre-existing) |
| Official tests | 373 + 99 green |
| App tests | 373 + 99 green |
| APK | `/sdcard/Download/Taabuur-TOMBSTONE.apk` md5 `438e48d4c2558e54bba5d3f8b2b9447b` |

### GitHub commits (crizaaq2/gallayr main)
1. `c957f07` — tombstones: gone arrays + sanitizeForPush (root site files)
2. `6e1a663` — docs: Cilad #4 tombstone/cloud-revert incident
3. `7627e9c` — nested taabuur-app: sync tombstone + sanitizeForPush
4. `6355ce8` — guard pagehide listener when addEventListener missing

### Nested `taabuur-app/web` full sync (commit `4b82f6c`)
- Was stale: `index.html` 775 B (no journal/push, old theme), `js/app.js` 66359 B (no journal refs), `css/app.css` mismatch.
- Now live matches local: index **1753** (journal+push+theme `#1D4ED8`), app.js **84739**, css **36838**, core `supabase` **28126 sf=3**.
- Pages build after `4b82f6c` verified SYNCED.

### Parent/teacher redirects also copied into official `app/` + `app/dist/`
- `parent/index.html`, `parent-portal/index.html`, `teacher-portal/index.html` present for local dist builds.

### Root site JS parity (System Website == official `app/src` == live)
- `store.js`, `taabuur.js`, `supabase.js`, `admin.js`, `app.js`, `teacher.js`, `parent.js`, `index.html` — sha256 prefix MATCH.

### Final sweep (this session)
- **e2e** `taabuur-smoke.js` against `app/dist` on :8080 → **145 passed, 0 failed**.
- Sibling `taabuur-app` trees synced: `web/index.html` **1753**, `js/app.js` **84739**, `css/app.css` **36838**, `journal.js`+`push.js` added under `web/`, `android/.../assets/public/`, `extracted-apk/assets/public/`.
- Stale sweep: **27+ core copies OK, 0 stale** (`sanitizeForPush`/`markGone`/`gone:` present everywhere).
- Unit matrix: official **373+99**, app **373+99**, all **0 failed**.
- GitHub android `assets/public` not in repo (gitignored) — APK built from local System Website assets only. No secrets in repo (`ghp_` search = 0).

## Second wipe + per-document flush fix (2026-12-22, later)

### Incident
- **When:** 2026-12-22T14:26:44Z (after earlier restore at 03:36:36Z)
- **What:** `taabuur.seasons` wiped to `[]`; rounds/participations 0; SEA0002 gone; `gone` 11 survived; school intact (91 students)
- **Cause:** root `supabase.js` `flush()` compared combined `max(school.updatedAt, taabuur.updatedAt)` then pushed **both** docs. Newer school edit + empty/stale local taabuur → empty seasons overwrote cloud.

### Fix (website only — APK NOT rebuilt per user)
- `dirtySchool` / `dirtyTaabuur` tracked separately
- `flush()` includes only dirty docs; school edit never sends `taabuur`
- `cloudWinsDoc()`: cloud wins if newer; equal-ts richer seasons; **or** local `seasons=[]` while cloud has live seasons not in local `gone` (blocks empty wipe even if local timestamp is newer)
- Delete-last-season still pushes (empty + tombstone in `gone`)
- Root `supabase.js` 15742 B; `cloudWinsDoc`/`dirtySchool` present

### Restore
- POST 2026-12-22T14:46:51Z from backup
- Cloud: SEA0002 WAREEGGA 2AAD active; RND0007–RND0012; participations 4; gone 11
- Backup: `backups/WAREEGGA-2AAD-restored-20261222T144651Z.json`

### Tests
- site-flush: **21 passed, 0 failed**
- official test-taabuur: **373 passed, 0 failed**
- official test-sync: **99 passed, 0 failed**
- cloud re-GET: VERDICT OK

### APK note
- `/sdcard/Download/Taabuur-TOMBSTONE.apk` still has combined flush in packaged assets
- User directive: **do not rebuild**; app pulls restored cloud data
- Future APK builds must pick up fixed `supabase.js` from official `app/src`
