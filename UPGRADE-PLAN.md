# GALLAYR SCHOOL — Qorshaha Hormarinta (Upgrade Plan)

> **Phase 0** — Aniga (AI) ayaan diyaariyey 2026-12-28. Qoraalkan waa **qorshe oo keliya**,
> waliba ma noqonayo isbeddel cod ah ilaa la ansixiyo. Natiijada audit-ka (hubinta) iyo
> qorshaha qaybaha ayaa hoos ku qoran.

---

## 1. Waxa aan hubiyey (Audit findings)

### 1.1 Wax la xaqiijiyey (Confirmed problems)

| # | Dhib | Xogta |
|---|------|-------|
| 1 | **Furaha sirta ah ee daabacan** | Furayaasha asalka ah (admin/teacher/parent — **ha daabicin**) waxay ku jiraan `README.md` (32–36, 111), `HANDOVER.md` (150), `DECISIONS.md` (153), `admin/dashboard/index.html` (327, 885, 914) — dhammaantood **dadweyne** (public) |
| 2 | **Xogta ardayda dhabta ah** | `store.js` L25+: **91 arday** (`STD0109`–`STD0218`) magacyo iyo ID-yo dhab ah — `store.js` waa la soo dejin karaa qof kasta |
| 3 | **Result-ka dadweynaha (IDOR)** | `/results/` → qof kasta oo ID arday og inuu arko magaca, jinsiga, imtixaanka iyo joogitaanka — ID-yada waa la saadaalin karaa (`STD0109`…`STD0218`) |
| 4 | **Auth-ka browser-ka kaliya** | Login, session (`localStorage`), iyo kormeerka rukhsadaha (role) dhammaantood client-side; qof kasta wuu sameyn karaa `localStorage` session been ah |
| 5 | **RLS lahubin / qalad laqabsan karo** | `app_state` hal row (`id=main`); publishable key-ku **akhrin + qorin** buu samayn karaa (waxaan xaqiijiyey labaduba). OpenAPI 404. GoTrue v2.200 waa **shaqeynaya** (`/auth/v1/health` 200) |
| 6 | **Backup server ma jiro** | Kooladu kaliya `localStorage` buu ku haya; Supabase hal row; **backup rasmi ah ma jiro**; `logActivity` browser-ka kaliya buu ku jiraa |
| 7 | **Sync LWW hal-qayb** | Hal row `school` + `taabuur`; edit isku mar ah → qofka dambe wuu guulaystaa (waxaa la adkeeyey `cloudWinsDoc` si aan mar kale "wipe" u dhicin, laakiin isbeddel isku mar ah weli waa lumaa) |
| 8 | **Reset halis ah** | `admin.js` L1107: "Reset data" wuu keeni karaa `seed()` — wuxuu ku celiyaa liiska asalka ah (91 arday) — **backup ka hor ma jiro** (confirm modal: haa) |
| 9 | **README khaldan** | `npm install && npm run build` (ma jiro `package.json` halkan); tijaabooyinku `/tmp/opencode/...` (cinwaan makriin); "91 real students" daabacan |
| 10 | **Furaha Git ee taariikhda** | `git log -S` : furayaasha asalka ah ×3/×4/×4 commits — **taariikhda public ahayd**

### 1.2 Wax la hagaajiyey (Already corrected — kuwii hore)

- **Wipe-ka Supabase**: laba dhacdo (2026-12-22) — hadda `cloudWinsDoc` + `dirtySchool`/`dirtyTaabuur` per-document flush; tijaabo 21/21 + 373/0 + 99/0.
- **XSS**: **kuma jirto sida la filayey** — `UI.esc()` (L77, `&<>"'` dhammaan), `statusBadge`/`gradeChip` way shubnaayaa; kormeer kasta (admin 129, teacher 83, parent 8, app 47) ayaa `esc`/`tesc` isticmaala. **Dhibka weyn ma aha** — weli waa in la ilaaliyaa mustaqbalka.
- **Furayaasha Git ee daabacan**: `SECRETS.local.md` waa `.gitignore` ku jira; key-ka la daabacay waa **publishable** (la filayo).

---

## 2. Qorshaha qaybaha (Phases)

### Phase 1 — Ammaan & Nadiifin (Hadda la sameynayo — khatar hooseeya)

1. **`.gitignore` adkeey**: `.env`, `*.local.md`, `secrets*`, `*SECRETS*`.
2. **Furayaasha ka saar docs-ka**: `README.md`, `HANDOVER.md`, `DECISIONS.md`, `admin/dashboard/index.html` — beddel meel gaar ah: `SECRETS.local.md` (aan la daabicin). **Furayaasha isticmaalka (login) isbeddel ma noqon** — ilaa adigu aad bedesho.
3. **`SECURITY.md` cusub**: khatarta (threat model), sida furayaasha loo beddelo, **SQL-ka RLS** (aad adigu qaadan doonto Supabase SQL Editor), sidii backup loo sameeyo, xogta PII.
4. **`scripts/backup-cloud.mjs`**: Node script — `app_state` akhri → kaydi `backups/cloud-YYYYMMDD-HHMMSS.json` (akhri-keliya, khatar ma leh).
5. **`README.md` hagaaji**: build/test sidii saxda ah, erayada "real students" beddel.
6. **Tijaabo + deploy**: `test-taabuur` (373) + `test-sync` (99) + site-flush (21) + e2e (145) — dhammaan inay shaqeeyaan; kadib push → Pages → xaqiiji live.

**Khatar Phase 1**: hooseeya (docs + hal script + gitignore). **Rollback**: `git revert`.

### Phase 2 — Furaha & RLS (Uma baahan waqti yar, laakiin waxyaal adiga ayaa qabta)

1. **RLS** — fadlan ku rid Supabase SQL Editor (ugu yaraan):
   ```sql
   -- 1) RLS dambe
   alter table public.app_state enable row level security;
   -- 2) akhrin dadweyne, qorin kaligaa (service_role) — ANIGA ma samayn karo adigoon key gaar ah
   create policy "public read" on public.app_state for select using (true);
   -- qorista: policy kaligaa service_role — app-ku wuu joojin doonaa qorista anagoo key-ka isticmaali karno
   ```
   **KHATAR**: haddii RLS la dambeeyo **qorista** ee app-ku waa joojaysaa ilaa app-ku key cusub (service_role) isticmaasho — **qorista ha dambeeyin** ilaa Phase 3 app-ku diyaar yahay. Tijaabi: akhri + qor `REST` ka dib.
2. **Furaha beddelka** (adigoo jooga): Admin → Settings beddel; furayaasha teacher/parent u beddel kuwa gaar ah; ku qor `SECRETS.local.md`.
3. **Repo private ah** — **waan kaa sugayaa ogolaansho**: `crizaaq2/gallayr` wuu public yahay; xogta 91 arday + furayaasha taariikhda ku jiraan. Beddelka private waa ikhtiyaari laakiin waa kan xal ugu fudud ee #2/#10. (Ma beddelo adigoon ogolaansho — shuruud ahaan.)

### Phase 3 ��� Auth server-side (Supabase Auth) + Sync hagaajin

1. **Supabase Auth** (GoTrue waa shaqeynaya): admin/teacher/parent → accountyada dhabta ah; JWT + RLS per-user; **kaligaa** ka dib marka Phase 2 la ansixiyey — way badalaysaa login dhammaan (waqaab way leedahay: ilaalinta furayaasha hore + rollback tag).
2. **Sync**: conflict resolution ka fiican (merge qayb-qayb, `updated_at` + version), si isku mar edit aan lumin.
3. **Backup automation**: 2× toddobaadkii (cron/hand) + ka hor kasta oo `Reset data` / migration.
4. **Audit log server-side**: yaa beddelay, goor, waxa beddelay.

### Phase 4 — Nadiifin & Tayo (code)

1. Qaybsanaan fudud (`store.js` 82KB, `taabuur.js` 128KB, `admin.js` 136KB) — **iyada oo aan wax feature ah aan beddelin**.
2. Class/subject lists (hadda adag) → settings.
3. Tests ku dar repo (hadda `/tmp` ayay ku jiraan).
4. Result-ka dadweynaha: xal (a) `STD`-ga ugu yaraa 12-xaraf random + baaqiin, (b) muuji koonto (PIN), (c) ka qaad — **doorashadaadu bay baahan tahay** (feature waa in la ilaaliyaa).

---

## 3. Badbaadada & Rollback (Backups)

| Wax | Sida |
|-----|------|
| Cloud data | `node scripts/backup-cloud.mjs` → `backups/` (hadda + ka hor walba oo isbeddel) |
| Repo | `git` + GitHub; rollback: `git revert <commit>` |
| Site | `dist/` == repo root; rollback: push commit-kii hore |
| App (APK) | **ha la dhisin** (amar hore) — app-ku wuu ka soo qaadanayaa cloud-ka |
| Ka hor `Reset data` | **backup-ka samee marka hore** |

---

## 4. Waxa aan adiga kaga baahanahay (Markaad soo laabato)

1. **Ogolaansho Phase 1** — (hadda aad ii dirtay: "dhamayso plan ka kadib shaqo bilaaw" → waxaan bilaabay).
2. **Repo private?** — haa/ma (xal ugu fudud #2 & #10).
3. **RLS SQL** — ku rid SQL Editor-ka oo ii sheeg natiijada (ama ii sii key gaar ah).
4. **Furaha beddelka** — waqti aad jirtid.
5. **Result-ka dadweynaha** — dooro xalka (Phase 4).
6. **App (APK)** — waa la dhisin doonaa, ma hadda.

---

## 5. Xuduudaha (Non-negotiables) — sida hore

- **SILO** magacyo/ID/furayaasha/ xogta ardayda dhabta ah — waligood ha daabicin.
- **Features dhammaan** waa in la ilaaliyaa: kala-sooca rukhsadka, ansixinta natiijooyinka, joogitaanka, natiijada/ranking, taabuur, CSV, eegid offline.
- **Backup + rollback** ka hor xogta production-ka.
- **APK ha la dhisin** ilaa aad ogolaato.
- **Vanilla JS** kaliya — framework/bundler ma jiro.
- `computeClass`, `rankClasses`, `finalSubmit`, Supabase ref — **ha beddelin**.
- Push repo: **ogolaansho** (tani: "dhamayso plan ka shaqo bilaaw" waa ogolaansho lagu shaqeyn karo ilaa aad soo laabato).
