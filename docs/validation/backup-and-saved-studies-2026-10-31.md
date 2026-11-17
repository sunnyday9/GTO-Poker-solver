# Backup, restore and saved-study validation

The next architecture milestone adds portable review: version-4 browser storage, compressed library backups, merge previews, original-text reconstruction, paused imported jobs and reopening objective/budget-specific cached studies. No strategic-quality tuning or equilibrium benchmark was added.

## Automated evidence

`npm run check` passed 104 tests across 14 files, including five optional historical-corpus tests, plus the production TypeScript/Vite build. Archive tests cover ZIP round trips, notes/bookmarks, per-hand settings/selections, all-decision snapshots, duplicate-safe merge, protected conflicting hands, explicit note replacement, reconstruction from original text, duplicate record rejection, incompatible context/utility/probability rejection, paused restoration and explicit manager resume, atomic browser persistence, deletion/stale writes, legacy JSON, orphan originals and malformed/oversized ZIPs. Database tests preserve populated versions 1, 2 and 3 through the version-4 upgrade.

All 18 actual cached studies in the original and isolated test directories passed source-context/snapshot validation, including BB and ICM+PKO artifacts. Existing default BB cache identities remain unchanged. These compatibility checks do not certify supplied strategy metrics.

## Browser evidence

Playwright CLI used a disposable browser profile and isolated server on port 4174 with fictional demos. A backup exported five hands and seven server study variants, with a bilingual note and the selected ICM+PKO setup. A second fresh profile blocked every `/api/` request to simulate an unavailable local solver. It restored the ZIP, reopened the USD study and an alternate BB study, checked matrices on every recorded street of the selected demonstration, preserved the note, and confirmed a repeated restore preview added zero hands. No POST solve request occurred in offline review. No JavaScript page exceptions occurred; console network failures were expected because the test deliberately blocked the solver.

English controls, Chinese backup labels and desktop/mobile layout passed at widths 1512 and 375. Ignored artifacts: `output/playwright/backup-create-qa.js`, `backup-restore-qa.js`, `riverlab-backup.zip` and screenshots. The final dialog uses the existing dark theme tokens.

## Practical limits

Maximum backup size is 128 MB compressed and expanded, with at most 10,000 hands and 1,000 study snapshots. Existing source/hand conflicts are preserved. Unsupported attached studies are skipped with compatibility notes; originals and other valid records can still restore. Completed cached results can be viewed while the loaded application lacks its solver; this does not add an offline service worker. Explicitly resuming an imported job requires protocol-3 local server support and the HTTP request limit remains 20 MB. Native mid-decision checkpoints, side-by-side study comparison, future tournament dynamics and strategy-quality validation remain open.
