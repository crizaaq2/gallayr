# GALLAYR SCHOOL — School Management ERP

A complete, working school management system built as a static site. Data is stored in the
browser (localStorage), so it runs with any static file server — no backend required.

## Build & run

```sh
npm install
npm run build
npx serve dist
```

Then open the site at the root of the served folder.

## Pages

| Path | Purpose |
| --- | --- |
| `/login` (or `/`) | Staff / admin sign-in |
| `/admin/dashboard/` | Admin console — students, teachers, results, attendance, appearance, Taabuur, settings |
| `/teacher-portal/login/` | Teacher sign-in |
| `/teacher/dashboard/` | Teacher console — my students, enter results, mark attendance, submissions, Taabuur / Enter Marks |
| `/parent-portal/login/` | Parent sign-in |
| `/parent/dashboard/` | Parent console — children's results and attendance |
| `/results/` | Public results lookup by Student ID + published Taabuur competition results |

## Credentials

| Role | ID | Password |
| --- | --- | --- |
| Admin | `admin` | `admin12345` |
| Teacher (demo) | `TCH001` … `TCH006` | `teacher123` |
| Parent (demo) | `P` + student ID, e.g. `PSTD0109` | `parent123` |

Example: student `STD0109` → parent `PSTD0109` / `parent123`.

The database ships with **91 real students** (Grades 4–7, IDs `STD0109`–`STD0218`, names +
IDs only — no marks) and four classes: **Grade 4, Grade 5, Grade 6, Grade 7** (admin can add
or remove classes in Settings). New IDs are allocated lowest-free: the next student created
gets `STD0001`, a deleted `STD0150` is reused by the following creation; teachers get
`TCH007`, `TCH008` …

## How the system works

1. **Admin** signs in and sees the full dashboard: student activity for today
   (present / absent / late / sick), totals, pending approvals and a live activity feed.
2. **Teachers** sign in with their own ID and password. The admin grants each teacher
   permissions: *Enter results*, *Mark present*, *Mark late*, *Mark absent*, *Mark sick*.
3. Teachers submit results and attendance; every submission is saved as **Pending**.
4. The admin reviews submissions in **Results** / **Attendance** and approves or rejects
   them (individually or in bulk). Approved data appears in stats, the public results
   portal and the parent portal.
5. **Parents** sign in to follow their children's approved results and attendance.
6. **Anyone** can look up approved results at `/results` using a Student ID.

## Appearance (theme) — admin only

Admin → **Appearance** customises the look of the whole website:

- **Brand colors** — pick two colors; they are mixed into every gradient (buttons, welcome
  banner, charts, focus rings, links). Sliders control the gradient **angle** (0–360°) and
  the **blend point** (where the two colors meet), plus 9 one-click color presets.
- **Background** — *None*, *Solid color*, *Gradient*, *Image* (URL or upload — uploads are
  resized to 1600px and compressed) or *Pattern* (6 built-in SVG patterns that use the
  brand color). An overlay strength control keeps text readable over photos.
- **Scope** — the background can apply to *Login & portals only* (default) or the
  *Whole site incl. dashboards*.
- **Live preview** shows banner/button/card changes before saving; **Reset** restores the
  default GALLAYR look.

The theme is stored in `localStorage` (`db.theme`), applied on every page load, and only an
admin session can save it — teacher and parent dashboards have no theme UI and
`School.saveTheme()` rejects their sessions.

## Taabuur (competition scoring)

A full competition-scoring system for Grade 4–7 (`Fasal 4aad`–`Fasal 7aad`), built to the
`Taabuur_System_Master_Plan`. All authority lives in `src/taabuur.js` (guards, scoring,
permissions, audit) — the UI only renders it. Data is stored separately in
`localStorage` key `gallayr_taabuur_db_v1` and never touches existing school data.

- **Admin → Taabuur** — season & rounds (settings, 3–4 criteria, `sum + time_cap = 25`
  checked at Open), teacher permissions (View / Add / Edit / Finalize, classes & rounds,
  `ownClass` block), live monitor, Finalizer assignment, tie ordering, publish/reopen,
  audit log, and CSV exports (round, participation, season, student history, audit).
- **Teacher → Taabuur / Enter Marks** — rounds they are assigned to; **Student Marks**
  (search existing students only, ratings Liita 1 / Dhexe 2 / Fiican 3, one Xiriiriye per
  class with participation confirmation), **Class Marks** (Start/End or manual time with
  reason, ✔/✖ criteria, Judge Mark 1–5, live score preview), **Rounds** status, and
  **Finalization** for the round's Finalizer (winner candidates, no-award decisions,
  Final Submit = publish).
- **`/results/`** — published rounds are listed publicly with ranks, medals, totals and
  Best Student / Best Xiriiriye winners.
- Round workflow: `Draft → Open → In Progress → Ready for Finalization → Published`
  (advanced automatically from class data); corrections need Edit permission + reason and
  reopen the class; publish is one validated server-side write (recalculate → rank →
  medals → lock), with history kept on Reopen.

Scores: `system = 25 − criteria − time` (time deduction = `min(time_cap, over/under rates)`),
`class total = system + judge` (max 30). Final Submit is blocked until all four classes are
Submitted/Absent, ties are ordered, and both winner decisions are recorded. Unit tests:
`node /tmp/opencode/test-taabuur.js` (206 assertions); browser flow:
`node /tmp/opencode/e2e/taabuur-smoke.js` (44 assertions). Design notes: `DECISIONS.md`;
optional ideas: `SUGGESTIONS.md`; Somali guide: `GUIDE-Taabuur.md`.

## Resetting data

Admin → **Settings** → *Reset data* restores the original student list (names + IDs) and
default teacher accounts, clears results/attendance/activity, keeps the theme, and returns
the admin password to `admin12345`.
