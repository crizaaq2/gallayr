# SECURITY — GALLAYR SCHOOL

Last reviewed: 2026-12-28 (Phase 0/1 upgrade audit). Companion: `UPGRADE-PLAN.md`.

## Threat model (what we protect)

| Asset | Where it lives | Risk |
| --- | --- | --- |
| Student names + IDs (91 rows) | `store.js` seed, browser localStorage, cloud `app_state` | Public repo ⇒ anyone can read; `/results/` lets anyone with an ID see results |
| Logins (admin / teachers / parents) | Passwords stored in data (localStorage + cloud JSON) | Default passwords are well-known patterns; repo history contains them |
| Cloud row | Supabase `app_state` (`id=main`) | Publishable key can **read and write** (RLS not locked down yet) |
| GitHub PAT | `SECRETS.local.md` (local only) | Never commit; shred after use |

## What is already hardened

- **Wipe protection (sync)**: per-document dirty flags + `cloudWinsDoc` — an empty local
  document can no longer overwrite a populated cloud one (2026-12-22 incident, two wipes).
- **XSS**: every dynamic interpolation goes through `UI.esc()` / `tesc()` (escapes
  `& < > " '`); `statusBadge` / `gradeChip` escape too. Keep using them — never
  concatenate raw user data into `innerHTML`.
- **Secrets hygiene (Phase 1)**: default passwords removed from `README.md`,
  `HANDOVER.md`, `DECISIONS.md`, `admin/dashboard/index.html`, and the reset dialog;
  `.gitignore` now covers `.env*`, `*.local.md`, `secrets*`, `*SECRETS*`.
  The only place credentials are documented is the local, git-ignored `SECRETS.local.md`.

## Residual risks (accepted for now — see UPGRADE-PLAN phases)

1. **Default passwords still exist in code** (`store.js` seed + admin form pre-fills) so
   first-time login keeps working. They are also still in **git history** (public repo).
   → *Phase 2: rotate all passwords; Phase 2: make the repo private (owner decision).*
2. **Seed roster (91 names/IDs) is in `store.js`** because the offline seed/reset feature
   needs it and GitHub Pages serves every file. → *Owner decision: private repo, or move
   seed into Supabase + auth (Phase 3).*
3. **`/results/` is an IDOR by design** (public lookup by predictable student ID).
   → *Phase 4: add a lookup secret (PIN / longer IDs) without dropping the feature.*
4. **Client-side auth**: sessions and role checks live in the browser; anyone can forge a
   localStorage session. Data writes go through the publishable key.
   → *Phase 3: Supabase Auth + RLS per user.*
5. **No server-side audit log / no scheduled backups.** → backup script below; server log
   in Phase 3.

## Backups (do this often)

```sh
node scripts/backup-cloud.mjs        # → backups/cloud-YYYYMMDD-HHMMSS.json
```

- Run it **before** any `Reset data`, migration, or risky change, and on a weekly rhythm.
- Also use **Export data (JSON)** in Admin → Settings for a browser-side snapshot.
- `backups/` is local-only (git-ignored). Keep an off-repo copy.

## Row Level Security (Supabase) — owner action required

The publishable key can currently read **and write** `app_state`. Lock-down SQL
(Supabase Dashboard → SQL Editor). **Enable read policy first, test, and only then
revoke anon writes together with the app switching to a privileged path** — enabling
write-RLS while the app still writes with the publishable key will stop all syncing:

```sql
-- 1) See current state
select tablename, rowsecurity from pg_tables
 where schemaname='public' and tablename='app_state';

-- 2) Enable RLS (does not change access until policies exist)
alter table public.app_state enable row level security;

-- 3) Public read stays (the site needs it)
create policy "public_read" on public.app_state
  for select using (true);

-- 4) DROP anon writes only when the app no longer writes with the publishable key
--    (Phase 3). Until then: do NOT run this.
-- drop policy if exists "public write" ... / revoke ...
```

GoTrue (Supabase Auth) is live (`/auth/v1/health` → v2.200.0) and ready for Phase 3.

## If a credential leaks

1. Rotate it immediately (Admin → Settings for admin/teachers; Supabase dashboard for keys).
2. Write the new value only into `SECRETS.local.md`.
3. If a **GitHub PAT** leaked: revoke it on GitHub first, then replace it locally.
4. Never paste secrets into issues, commits, logs, or chat.

## Reporting

Found a hole? Fix it with tests + a short note in `HANDOVER.md` (Cilad #) — no secrets
in the report.
