# Taabuur — DECISIONS.md

Ambiguities found in `Taabuur_System_Master_Plan.md` and the safest decision taken.
Nothing here changes a scoring rule; where the plan was explicit, the plan wins.

## 1. No SQL database / server exists

The Master Plan (phases 2, 5) assumes a SQL database, server-side auth and transactions.
The existing GALLAYR project is a fully static site (`localStorage`, no backend).

**Decision:** keep the existing stack (plan working-rule 3). All Taabuur authority lives in
`src/taabuur.js` — a single "server" layer that owns storage, validation, scoring,
permissions and audit. The UI never computes a final score and never mutates Taabuur data
directly; every mutation goes through `Taabuur.*` guards (same effect as server-side
authorization). Data persists in its own key `gallayr_taabuur_db_v1` and survives refresh
and re-login. Single-tab atomicity is enforced by read-modify-write + version counters.

## 2. Competition classes vs school classes

The school classes were reduced to Grade 4, 5, 6, 7 (Saxitaan feedback); Taabuur covers
exactly those four.

**Decision:** map `grade4 → Grade 4`, `grade5 → Grade 5`, `grade6 → Grade 6`,
`grade7 → Grade 7` (displayed as `Fasal 4aad` … `Fasal 7aad`). The admin can add more
school classes (e.g. Grade 8, Grade 3) in Settings — classes are always ordered by grade
number — but Taabuur stays scoped to its four competition classes. Teachers reach a
competition class only through their existing school classes or an explicit Admin grant.

## 3. Round status triggers (plan §11.1)

The plan defines `Draft → Open → In Progress → Ready for Finalization → Published` but not
who or what performs the two middle transitions.

**Decision:** automatic, server-side, after every class-data mutation:
- first entry of any class data → **In Progress**;
- all four classes `Submitted` or `Absent` (student + class marks both submitted) →
  **Ready for Finalization**;
- any correction (marks reopened) → back to **In Progress** (a reopened round stays
  `Reopened` until all classes are submitted again);
- `Draft`, `Published`, `Archived` are never touched by the auto-advance.
This also locks round settings/criteria after data entry (plan §7.2) — Admin can still
change them with a reason, which is audited.

## 4. Criteria initial answer (plan §7.2)

The plan says the initial answer is `Sugaya` and a blank answer may not be submitted.

**Decision:** `Sugaya` = `pending` (shown as a "Pending" chip). `submitClassMarks` rejects
any criterion that is not `✔ fulfilled` or `✖ not fulfilled`.

## 5. Xiriiriye participation is tri-state

The plan requires participation to be "confirmed" or "explicitly did not participate".

**Decision:** `participated: true | false | null` (`null` = unconfirmed). A designation
(reset or new) sets it back to `null`. `submitStudentMarks` requires an explicit
`true`/`false`. Finalization treats the Xiriiriye as participated if the flag is `true`
**or** a participation record exists (the record itself proves presence).

## 6. Manual time entry vs Start/End buttons (plan §10 / §16.1.7)

Manual time overrides need a reason + audit; normal entry should not.

**Decision:** the **Start**/**End** buttons are normal entry (no reason). Editing the
datetime fields by hand is manual entry: a reason modal appears before saving, the save is
audited as `classMarks.manualTime`, and the times are stored with the override record.
Submitting a class where End < Start is rejected before any override applies.

## 7. Language of the UI

The plan and this document are in Somali; the existing site UI is English.

**Decision:** UI labels stay English for consistency with the rest of the site
(permissions, buttons, toasts). Domain terms are kept as specified — class names
(`Fasal 4aad` …), ratings (`Liita/Dhexe/Fiican`), `Xiriiriye`. A Somali user guide is
provided in `GUIDE-Taabuur.md`.

## 8. Edit scope and correction loop (plan §6.4)

"Edit allows corrections after Submit but before Final Submit" — what happens to the class
state after a correction?

**Decision:** a correction requires `Add + Edit` permission, scope, and a reason (audited).
The class returns to `In Progress` with `Student/Class Marks = Reopened`; the teacher must
**Submit again**. Finalization blockers reappear automatically. After publish, corrections
require Admin **Reopen** (with reason), which keeps the previous published snapshot in
`round.history`.

## 9. Winner decisions are always required (plan §9.2–9.4)

If no Fiican candidate exists, or no Xiriiriye participated, what does Final Submit do?

**Decision:** the Finalizer (or Admin) must explicitly choose either a candidate or
**No award + reason** for **both** Best Student and Best Xiriiriye. Final Submit is
blocked while either decision is missing. The system never picks a winner automatically.

## 10. Ties are Admin-only (plan §8.2)

**Decision:** `resolveTie` rejects every non-admin session, even the round Finalizer.
Teachers see the "unresolved tie" warning in Finalization but cannot clear it. The tie
order (full 4-class order + reason) is audited.

## 11. Absent classes (plan §8.4)

**Decision:** only Admin can mark a class `Absent` (reason required). An absent class:
total 0, no Judge Mark, no criteria/time data, counts as "done" for Finalization, never
receives a medal, and its students keep their participation history. Clearing Absent
returns the class to `Not Started` (draft marks).

## 12. Reopen semantics (plan §11.1)

**Decision:** `Published → Reopened` stores a full snapshot (scores, ranks, medals,
winners, timestamps, reason) in `round.history`. Class results are **not** bulk-reopened —
only classes that are actually corrected go back to `In Progress`; everything else stays
submitted. Publishing again overwrites the live result; the old snapshot remains readable.

## 13. Season settings lock (plan §7.1)

**Decision:** season/round settings and criteria are editable while the round is
`Draft`/`Open` without a reason. From `In Progress` onward an Admin change requires a
reason and is audited (`round.setup.lockedChange`). Once any round of the season has been
opened, season-level settings (name, totals, planned rounds) are locked. Snapshot: each
round copies the season settings at creation, so later season edits never change an
existing round's scoring.

## 14. Students are never created from Enter Marks (plan §18.8)

**Decision:** search only returns existing active students of the assigned class. No
matches → "No matches in this class" (Admin registers students). `saveStudentMarks`
rejects unknown IDs server-side with `Student not found — only Admin can register
students`.

## 15. Public results (plan §10)

**Decision:** `publicRoundResult` exposes only published rounds and only the fields the
plan lists (rank, medal, class totals/scores, judges, times, winners with no-award
reasons). It is rendered on the public `/results/` page without any login. Draft/open
round data is never returned by that function.

## 16. No approval step (plan §11.2)

**Decision:** there is no `Approved` class status anywhere. Final Submit is a single
validated write that recalculates, ranks, assigns medals, locks and publishes.

## 17. Seed data, ID schemes and view-only scope (Saxitaan feedback)

The demo data (48 fake students, generated results/attendance) was replaced with the real
student list; four feedback items had to be resolved.

**Decision:**
- **Seed:** 91 real students (Grades 4–7, `STD0109`–`STD0218`) with names + IDs only —
  no marks, no attendance, no activity. Parents are derived (`P` + student ID,
  default parent password — see `SECRETS.local.md`). Existing browsers migrate in place (`dataVersion` 2): only the
  theme and admin password are carried over; the Taabuur test key is wiped.
- **Classes:** default `Grade 4, Grade 5, Grade 6, Grade 7`, ordered by grade number;
  `School.addClass` / `School.removeClass` (admin-only; removal blocked while students or
  teachers are assigned).
- **IDs:** lowest-free allocation — students `STD` + 4 digits (next creation after the seed
  is `STD0001`; a deleted `STD0150` is reused), teachers `TCH` + 3 digits (`TCH007` next),
  parent = `P` + student ID. Counters are never trusted for IDs.
- **Class Marks correction (Saxitaan #3):** editing an already-submitted class goes through
  `editSubmittedClass` (status → In Progress, class marks → Reopened) and the reason-modal
  retry now runs the pending submit callback — Submit-after-reason can no longer loop.
- **View-only teachers (Saxitaan #4):** no Add permission ⇒ they see **all** rounds
  (any status) with statuses only, may open published results, and are denied
  `monitorRound` (except published), `finalizationStatus`, `previewClassScore`,
  `searchStudents` and `overview`; the home cards never show "Enter marks" without Add.

## 18. Remove `finalize` / Finalizer; Add + Edit publishes; new `accessSeason`

**Decision:** the `finalize` permission and the per-round Finalizer concept are removed
entirely (UI, gates, `T.setFinalizer`). They are replaced by two coherent rules:

- **Final Submit + Best Student / Best Xiriiriye selection** — any teacher holding
  **Add + Edit** together, or the administrator. `requireFinalize` now checks
  `add && edit`; no round needs a Finalizer (`finalizerId` stays on records as a legacy
  `null` for data compatibility; `publishedBy` keeps the audit trail).
- **`accessSeason`** — a new permission checkbox in the admin permissions table (it
  replaces the Finalize column). It gates the season/round lifecycle APIs only:
  `createSeason`, `updateSeason`, `archiveSeason`, `createRound`, `updateRoundSetup`,
  `openRound`, `closeRound` (new `requireSeasonManage` gate). Destructive operations
  (delete round/season, purge, restore, reopen, closeSeason, markAbsent) remain
  administrator-only.
- **Tie resolution** — administrator or any teacher with **Edit** (`resolveTie`).
  Because Final Submit already requires Edit, an authorized publisher can always
  resolve their own round's tie — no deadlock, no cross-role dependency.
- The teacher portal gains tie-ordering UI in the Finalisation tab (Edit holders) and a
  season-manager view (Add Round, round Setup modal, Open/Close, Archive, New Season)
  for Access Season holders; the admin portal keeps its existing tie/setup UIs minus the
  deleted Finalizer panel.

**Rationale:** the Finalizer created an unnecessary third role that had to be assigned
per round and could deadlock Final Submit (assignee absent, nobody published). Add + Edit
already implies a trusted, marks-entering teacher; Access Season cleanly separates
"can manage the competition calendar" from "can edit marks".
