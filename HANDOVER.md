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

---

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

## 10. Taabuur APK (Capacitor + GitHub Actions) — 2026-12-18

**App**: Taabuur — offline-first Android app (login dhammaan roles, galitaanka xogta offline, auto-sync Supabase `app_state` sida online lagu galay; taariikhda galitaanka asalka ah waa la ilaaliyaa).

- **Package**: `com.gallayr.taabuur` · **Name**: Taabuur · Teal `#0D9488` + amber `#F59E0B`
- **Meesha**: `taabuur-app/` (repo root) — web/ (index.html, css/app.css, js/app.js, js/core/{supabase,store,taabuur}.js), tests/, android/ (Capacitor 9.2.0), package.json, capacitor.config.json
- **Xeerarka systemka**: store.js + taabuur.js byte-identical (ha beddelin) — computeClass/rankClasses/finalSubmit waa la ilaaliyaa
- **Tests**: `node --check web/js/app.js && node --check web/js/core/supabase.js` + `node tests/test-sync.js` (81/0) + `node tests/test-taabuur.js` (361/0) + CDP flows p3 (31), p4 (36), p5 (32) ALL_PASS
- **Build APK**: GitHub Actions `.github/workflows/apk.yml` (ubuntu-latest, Node 24, Java 21, `npm ci` → `cap sync` → `gradlew assembleRelease`) — artifact `taabuur-release-apk`
- **Secrets (GitHub repo)**: `ANDROID_KEYSTORE_B64` (base64 keystore), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` — keystore-ka local-only wuu ku jiraa `taabuur-app/.secrets/` (gitignored) + `app/SECRETS.local.md`
- **Daaritaanka**: APK-ka ka soo dejiso Actions artifact-ka, ku shub telefoonka; marka ugu horreysa internet ayuu u baahan yahay (bootstrap), kadib fully offline
- **Looma baahna Android SDK local-ka** — dhammaan build-ka CI-ga ayuu ku dhacaa (host-ka waa aarch64, CI waa x64)
- **Brand-ka (2026-12-18)**: launcher icons (legacy `ic_launcher`/`ic_launcher_round` + adaptive `ic_launcher_foreground`/`ic_launcher_background` + `ic_launcher_background` color `#0E857B`) iyo splash dhammaan 11 density/landscape/port laga sameeyay `assets/` brand-ka zip-ka (icon-only.png, icon-foreground.png, icon-background.png, splash.png) — generator: `make_brand_assets.py` (res-ka working project). Styles-ka `AppTheme.NoActionBarLaunch` waxaa lagu daray `windowSplashScreenBackground` + `windowSplashScreenAnimatedIcon`.
- **APK delivery (brand build)**: run `50285520659` (commit `1fa2874`, 2026-12-18) · size 2,110,001 bytes · SHA-256 `e0accf77a3f61935c066164956c67e76d3e5efd165fc14673bc9f185a50c350e` · signed v2, cert `45cc4a1e…` (isla cert-kii hore → update toos ah) · meesha: `/mnt/sdcard/opencode-work/Taabuur-Apk/Taabuur-v1.0.apk`
