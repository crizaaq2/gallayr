# Cloud revert incident — 2026-12-22

## What happened
At ~2026-12-21T18:14:49Z Supabase `app_state` was overwritten with old data:
- seasons: SEA0001 "Wajiga 2aad" active
- rounds: RND0001–RND0006
- gone: missing
- SEA0002 WAREEGGA 2AAD absent

Likely cause: an older APK/site build without tombstone push-sanitize pushed local stale state.

## Fix applied
- Restored from `/tmp/cloud-verified-wareegga.json` at 2026-12-22T03:36:36Z
- Verified: only SEA0002, rounds RND0007–12, gone includes SEA0001/RND0001–6/TCR00001–4
- Forensics of bad row: `/tmp/cloud-bad-reverted.json`
- New backup: `WAREEGGA-2AAD-restored-20261222T033652Z.json`

## Hardening
- App `supabase.js` now has `sanitizeForPush(local, cloud)` on every push (parity with website)
- APK rebuilt: `/sdcard/Download/Taabuur-TOMBSTONE.apk`

## Root-cause website gap closed
Live GitHub Pages still served pre-tombstone JS (supabase 5222 B, no sanitizeForPush).
Deployed commit `c957f07` — live now matches local (supabase 12651 B, sanitizeForPush=3).
Official source `app/src/` also updated so future `node build.js` keeps the fix.

## Second wipe — 2026-12-22T14:26:44Z
- seasons: `[]`, rounds: `0`, participations: `0`
- SEA0002 absent; `gone` still 11 (tombstones survived)
- school intact (91 students); `taabuur.updatedAt` missing
- Cause: site `flush()` compared combined `max(school,taabuur)` freshness then pushed **both** docs. A client with a newer school edit + empty/stale local taabuur overwrote cloud seasons.

## Fix applied (no APK rebuild)
- `supabase.js` now tracks `dirtySchool` / `dirtyTaabuur` separately
- `flush()` only includes dirty docs in the POST body (school edit never sends taabuur)
- `cloudWinsDoc()`: cloud wins if newer, or equal-ts richer seasons, or local seasons empty while cloud has live seasons not in local `gone` (blocks empty wipe even if local timestamp is newer)
- Legit delete-last-season still pushes (empty + tombstone in `gone`)
- Restored from backup at 2026-12-22T14:46:51Z; backup `WAREEGGA-2AAD-restored-20261222T144651Z.json`
- Tests: 21/21 site-flush scenarios; official 373+99 still green
