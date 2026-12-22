# HANDOVER — Gallayr School System (Talagaad cusub)

> Qof kasta oo system-kan hagaajinaya / sii wadayaba — akhri faylkan ka hor wax kasta.
> Ku qoran Somali + technical terms Ingiriis. Dhammaan qalada la xaliyay, sida loo shubo, loo tijaabiyo, iyo xeerarka waa halkan.

---

## 1. System-ka waa maxay?

School management system — **static website** oo 100% **vanilla HTML/CSS/JS** (framework la'aan, bundler la'aan).

- **Source (kan la beddelayo):** `/root/Craft Anything/gallayr-ekulmis-com/app/src/`
- **Build (copy oo keliya):** `app/build.js` → `app/dist/`
- **Delivered (kan la servo/kaydiyo):** `/mnt/sdcard/opencode-work/Copy website/`
- **Tests:** `app/tests/` (unit) iyo `app/tests/e2e/` (browser)

### Boggaga muhiimka ah
| Bogga | Path |
|---|---|
| Admin login/dashboard | `src/login/`, `src/admin/` |
| Teacher portal | `src/teacher-portal/`, `src/teacher/dashboard/` |
| Parent | `src/parent/` |
| Results | `src/results/` |
| Taabuur (feature weyn) | `src/taabuur.js` + bogagga `src/teacher/dashboard/` iyo admin |

### Data-ka
- **localStorage:** `gallayr_school_db_v1` (school data), `gallayr_taabuur_db_v1` (taabuur)
- **SupabaseSync:** `boot()` wuu **overwrite**-gareeyaa localStorage reload kasta (cloud waa tan ugu saraysa)
- Supabase ref: `jotmokrlfagimoaucmts` — **HAN JECLO IN LAA BEDDELO**

---

## 2. Sida loo dhiso (build) & loo gaadiyo (deliver)

```bash
cd "/root/Craft Anything/gallayr-ekulmis-com/app"
node build.js
cp -R dist/. "/mnt/sdcard/opencode-work/Copy website/"
```
Output la filayo: `Built static site in app/dist`. Server mar walba ka dib deliver wuu iga dhigaa mid cusub — restart loo baahan yahay.

---

## 3. Sada loo shubo server (run)

```bash
setsid python3 -m http.server 10100 --directory "/mnt/sdcard/opencode-work/Copy website" >/tmp/py10100.log 2>&1 < /dev/null &
setsid python3 -m http.server 8080  --directory "/mnt/sdcard/opencode-work/Copy website" >/tmp/py8080.log 2>&1 < /dev/null &
```

- **10100** = browsing (aad browser-ka ka furto: `http://localhost:10100`)
- **8080** = e2e tests (`BASE`)
- **Xaqiiji:** `curl -s -o /dev/null -w "%{http_code}" http://localhost:10100/`

### Dhibaato la ogaaday (server dhimashada)
- Processes-ku **way dhintaan** marka marqaati u dhaxaysto — cgroup-ku (`/top-app`) wuu lahaadaa. `setsid` + `< /dev/null` wuu ka caawiyaa (wuu noolaan karaa calls dhawr ah), laakiin **mar walba server-ka isla call-ka gudihiisa u shubo ka dibna tests/verify samee**.
- **DAGAL: `pkill -f` ha ku dilin** pattern-ka uu yahay midka aad hadda ka shaqaynayso — wuu ka dhigi doonaa shell-ka dhimasho (`Unknown: ChildProcess.kill`). Isticmaal `pkill -f "http[.]server"` ama `pgrep -x <name>`.

---

## 4. Tests (waajib ka hor report kasta)

### Unit — 361 la filayo
```bash
node "/root/Craft Anything/gallayr-ekulmis-com/app/tests/test-taabuur.js"
```
→ `361 passed, 0 failed`

### E2E — 145 la filayo (server-ka 8080 wuu shaqayn karaa!)
```bash
setsid python3 -m http.server 8080 --directory "/mnt/sdcard/opencode-work/Copy website" >/tmp/py8080.log 2>&1 < /dev/null &
sleep 2
node "/root/Craft Anything/gallayr-ekulmis-com/app/tests/e2e/taabuur-smoke.js"
```
→ `145 passed, 0 failed`
- Chrome: `/opt/chrome/chrome-nosandbox` (puppeteer-core, node_modules waa `tests/e2e/node_modules`)
- **HORAY `tests/` waa la wareejiyay** — `/tmp/opencode/*` ha ku tiirsan (restart wuu baaba'daa)

---

## 5. Ciladihii la xaliyay (issue log) — akhri si aad u ogaato waxa hore u socday

### Cilad #1 — Dashboard/table clipping (teacher)
- **Muuqaal:** gaar ahaan panels-yada dashboard-ka waxay gooyay (cut) content-ka; tables yaryar.
- **Xalka:** `.panel { overflow: hidden }` laga saaray + `.table-wrap { overflow-x: auto }` lagu daray → `src/teacher/dashboard/dashboard.css` (~line 199 iyo ~299). Jadwalka `table.data th { white-space: nowrap }` (~301–312).

### Cilad #2 — Teacher table column `#` + lists
- **Muuqaal:** `#` (tirada) column ma lahayn; lists-ku way ka gaabsanaayeen (pagination).
- **Xalka:**
  - Column `#` lagu daray both teacher tables (participants + xiriiriyeyaasha) — colspan 4→5.
  - `T.seasonParticipationStats` waa **mid keliya** oo ay isticmaalaan `T.overview` + `T.teacherDashboard` (source waa isku mid).
  - Teacher lists waa laga saaray pagination (dhammaan ardayda waa muuqdaan).
  - `#` column xiriiriyeyaasha rows-ka lagu daray.

### Cilad #3 — "Quick actions" gudaha Profile-ka (teacher) ❌ laga saaray
- **Ciladda:** `teacher/dashboard/index.html` Profile-ka (`data-view="profile"`) waxaa ku jiray panel **"Quick actions"** (Enter Results / View Marks / Mark Attendance / Taabuur). **Looma talagalin quick action Profile-ka.**
- **Xalka (2026-01-12):** panel-kaas oo dhan waa laga saaray `src/teacher/dashboard/index.html`. Profile-ka hadda: `grid-2` = Account details + Account information, kadib Change password.
- **Ma taaban meel kale:**
  - Quick actions-ka **overview/dashboard** (line ~146) wuu sii shaqaynayaa.
  - `teacher.js:1823` (`querySelectorAll('[data-quick]')`) — waligiis lama beddelin; elements ma jiraan, handler-kiisu wuu noqonayaa mid aan waxba qaban (no-op).
  - Tests waligood `data-quick` ma taabteen (361/145 way ordeenaan).

### Taabuur work (feature, dhammaad)
- Participants ≡ admin (cols `# / Student / Class / Rounds / Count / Repeats`), source `seasonParticipationStats`.
- **`repeats = count − 1`** by design (taabuur.js ~2804/2809) — `count` = distinct published rounds; 0 published → "No participants yet".
- Xiriiriyeye: teacher list ≡ admin list. Teacher ≡ admin participants **waa la isku mid** (xiriiriye parity waa la iska daayay — requirement ma ahayn).
- Deep-links, notifications, season results (D7/D8), notes (D3, DATA_VERSION 6) — dhammeystiran.

### Cilad #4 — Cloud reverse + permanent-delete resurrection (2026-12-22) ✅
- **Muuqaal:** Supabase `app_state` waxay dib u noqotay `SEA0001 Wajiga 2aad` (old); WAREEGGA 2AAD way ka maqneed. Website live ahaa mid `sanitizeForPush` la'aan.
- **Sabab:** client hore oo `gone`/`sanitizeForPush` la'aan ayaa push-gareeyay; GitHub Pages sidoo kale build hore ayuu ahaa.
- **Xalka:**
  - Tombstones: `gone` arrays + `_markGone`/`applyGone`/`entityGone`/`sanitizeForPush` in `taabuur.js`, `store.js`, `supabase.js` (app + website + official `app/src`).
  - App `push` wuxuu isticmaalaa `sanitizeForPush` ka hor upload.
  - Cloud waa la soo celinnay: keliya `SEA0002 WAREEGGA 2AAD`, `gone` = SEA0001 + RND0001-6 + TCR00001-4.
  - APK: `/sdcard/Download/Taabuur-TOMBSTONE.apk` (old APKs → `OLD-APK-DO-NOT-INSTALL/`).
  - Website deploy: commit `c957f07` → GitHub Pages.
- **Xeer:** mid kasta oo delete permanent (`purge`/close season) waa inuu `gone` ku daraa; push kastana waa inuu `sanitizeForPush` isticmaalaa. Client hore ha la rakibin.

---

### Cilad #5 — Second cloud wipe via combined flush (2026-12-22T14:26:44Z) ✅
- **Sabab:** site `flush()` compare-ka combined `max(school,taabuur)` freshness, kadib **labada document** POST ku daray. Client arday edit (school updatedAt cusub) + local taabuur gaaban (SEA0002 ma haysan / stale) → `taabuur.seasons` cloud ka tirtiray (`[]`), `gone` 11 way badbaaday.
- **Fix (website only, APK dib ma la dhisin):** `supabase.js` hadda `dirtySchool` / `dirtyTaabuur` kala leh; `flush()` document kasta kaliya haddii dirty + local stale uusan ahayn; `cloudWinsDoc()` — cloud wins haddii ka cusub, equal-ts richer seasons, ama local seasons `[]` while cloud has live seasons not in local `gone`.
- **T:** site-flush 21/21 (T1 school-only omits taabuur; T10 empty-newer blocked; T16 delete-last-season still pushes tombstone).
- **Cloud:** dib u soo celisay 2026-12-22T14:46:51Z — SEA0002 + RND0007–RND0012 + participations 4 + gone 11.
- **Backup:** `backups/WAREEGGA-2AAD-restored-20261222T144651Z.json`
- **Digniin:** APK hore (`Taabuur-TOMBSTONE.apk`) flush-kan combined wuu leeyahay — mustaqbalka build cusub laakiin hadda online system kaliya waa la hagaajiyay.

## 6. Workflow-ka xalinta cilad cusub (waddada la raacayo)

1. **Akhri ciladda** si fiican — goobta saxda ah ka reeb, meel kale ha taabin.
2. **Grep** meesha: `grep -rn "keyword" src/ --include="*.js" --include="*.html" --include="*.css"`
3. **Fur faylka** oo eeg context-ka (Read) — **fix yar oo minimal** samee, waligaa ha beddelin wax aan la farin.
4. **Build + deliver** (qaybta 2).
5. **Tests dhammaan** (qaybta 4) — 361 iyo 145 waa inay noqdaan 0 failed.
6. **Server + verify** (qaybta 3) — 200/200.
7. **Report** — Somali, goobta fix, files-ka, natiijada tests.
8. **Document** — haddii cilad cusub la xaliyo, ku dar qaybta 5 ee faylkan.

---

## 7. Xeerarka (constraints) — HAN KAA TEGIN

- ❌ **Git push/commit ha sameyn** oggolaansho la'aan (hadda: user wuu codsaday push — **laakiin repo GitHub lama helin, qaybta 8 eeg**).
- ❌ Supabase ref, `computeClass`, `rankClasses`/tie-breaks, `finalSubmit` — **ha beddelin**.
- ❌ Framework/bundler ha keenin — vanilla JS kaliya.
- ❌ Static site kaliya — APK/Android ha la taaban (mid kale wuu leeyahay).
- ✅ Dhammaan ciladaha: **fix yar + tests + deliver + report**.
- Credentials: admin `admin`/`admin12345`; teachers `TCH001`–`TCH006`/`teacher123`; parent `PSTD0109`/`parent123`.

### Decisions D1–D8 (DECISIONS.md wey ka muuqdaan)
D1 taabuurHome exactly 4 cards · D2 Option A (published-only) · D3 notes in `db.taabuurNotes`, DATA_VERSION 6 · D4 `audience:'teachers'` · D5 deep-link route · D7 exam→`results` · D8 season best = award-tally leader.

---

## 8. GitHub — ✅ **DHAMAYSTIRAN** (2026-12-15)

- **Repo:** `crizaaq2/gallayr` (magacii hore `gallayr-school` waa la **rename**-gareeyay — `df7898d` → `5c00297`).
- **Website (GitHub Pages):** https://crizaaq2.github.io/gallayr/
- **Sida update loo sameeyo** (clone + beddel + push):
```bash
cd /tmp/opencode && rm -rf gallayr-school
export T="<TOKEN>"   # ← ka akhri SECRETS.local.md
H="Authorization: Basic $(printf 'x-access-token:%s' "$T" | base64 -w0)"
git -c http.extraHeader="$H" clone https://github.com/crizaaq2/gallayr.git
# beddel file-yada, kadib:
cd gallayr-school && git add -A && git -c user.name=crizaaq2 -c user.email=crizaaq2@users.noreply.github.com commit -m "..."
git -c http.extraHeader="$H" push origin main
unset T H
```
- **Digniin:** Bearer auth git HTTPS **ma shaqayno** — Basic (`x-access-token`) isticmaal.
- Pages: `status: built` — push kadib daqiiqado gudahood wuu isuupdateayaa.

---

## 🔑 KEY-ADA / SECRETS — **HAL FAYL** ⭐

**Dhammaan key-ada (GitHub PAT, Supabase, logins, chrome) waxay ku jiraan:**

```
/root/Craft Anything/gallayr-ekulmis-com/app/SECRETS.local.md
```

AI cusub: **akhri faylkaas** → dhammaan key-ada halkaas bay ku jiraan — meel kale u eegin.
- `SECRETS.local.md` **LOCAL kaliya** — ha loo gudbin `src/`, `dist/`, `Copy website/`, ama GitHub (repo public yahay, key-ka waa la qaadan karaa).
- `HANDOVER.md` (kan) wuxuu ku qoraa kaliya **halka laga helo** — isaguna wuu public ah yahay.
- App logins (`admin`/`teacher123`/`parent123`) way ku jiraan `SECRETS.local.md`.

---

## 9. Faylasha muhiimka ah (navigation)

```
/root/Craft Anything/gallayr-ekulmis-com/
├── app/
│   ├── src/                  ← HALKAN LAA BEDDELAYO (vanilla JS/HTML/CSS)
│   │   ├── teacher/dashboard/index.html   (cilad #3: profile quick actions)
│   │   ├── teacher/dashboard/dashboard.css (cilad #1: overflow/table-wrap)
│   │   ├── teacher.js, admin.js, store.js, taabuur.js, supabase-sync.js
│   │   └── login/ teacher-portal/ parent/ results/ ...
│   ├── build.js              ← copy src → dist (keliya)
│   ├── dist/                 ← build output
│   ├── tests/test-taabuur.js           (361/0)
│   ├── tests/e2e/taabuur-smoke.js      (145/0, needs :8080 + chrome)
│   ├── DECISIONS.md, GUIDE-Taabuur.md, README.md, SUGGESTIONS.md
│   ├── SECRETS.local.md      ← 🔑 DHAMMAAN KEY-ADA (LOCAL kaliya, ha push!)
│   └── HANDOVER.md           ← faylkan
/mnt/sdcard/opencode-work/Copy website/   ← DELIVERED + server root (10100/8080)
/tmp/py10100.log, /tmp/py8080.log         ← server logs
```

**Test scripts-ka hore ee `/tmp/opencode/` — ha ku tiirsan, kuwan `app/tests/` waa kuwa rasmiiga ah.**
