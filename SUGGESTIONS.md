# Taabuur — SUGGESTIONS.md

Optional improvements that were **not** built, because they are not required by the Master
Plan (plan working-rule 12). Nothing here affects scoring, permissions or data integrity.

1. **Teacher-side CSV exports** — round/participation exports are Admin-only today. The
   Finalizer could be allowed to export their own round after publish.
2. **Season summary screen on the public results page** — the season summary (medals,
   standings) is Admin-only; a public read-only season page would complement the per-round
   results already shown.
3. **Automatic rank-4 tie display in the winners panel** — tied-but-ordered classes could
   show "ordered by Admin decision" badges next to the rank.
4. **Participation count target** — show `n / class size` progress (e.g. `12/28`) in the
   Enter Marks counters so teachers see coverage at a glance.
5. **Undo for accidental rating clicks** — an inline 5-second undo toast instead of a
   reason-gated correction after Submit.
6. **Audit log filters** — the audit screen could filter by actor, action type and date,
   and paginate instead of showing the latest 150 rows.
7. **Notifications** — no in-app/email notifications on publish or on "round reopened";
   teachers currently discover this by opening the portal.
8. **Offline indicator** — a banner when `localStorage` writes fail (quota) so users know
   a save did not persist instead of relying on the error toast alone.
9. **Print-friendly results sheet** — a print stylesheet for published round results for
   posting on the school notice board.
10. **Multi-round season standings** — an aggregated season leaderboard across rounds
    (the data exists in `seasonSummary`; only the Admin CSV uses it today).
