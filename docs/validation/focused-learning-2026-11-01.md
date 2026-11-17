# Focused learning area and interactive card tables

The user requested clearer separation of tutorial and solver, plus more photographic/interactive examples.

## Changes

- The global **Learn / Study desk** switch selects the application area. Learn removes the hand-library sidebar, hand search, import toolbar and solver subnavigation. It uses a full-width learning shell and learning-specific footer. Course/week navigation remains because it belongs to the learning task.
- Study desk restores the original review/solver controls. The last study workspace, filters and current learning component remain in memory during area changes. Course/week/stage and unsaved in-memory card selections survive a round trip. Existing persisted notebook/primer contracts are unchanged.
- Dropping a file while learning no longer triggers hand-history import. Existing background jobs retain their lifecycle; the UI change does not stop, resume or submit jobs.
- A locally served generated photographic felt-table asset supports large selectable cards. Card indices, pips and suits are deterministic SVG, keeping educational details accurate. Existing card illustrations reuse the same faces.
- PKR 101 week 1 compares the exact two five-card hands in its authored case, with immediate feedback. Week 2 has a seven-card best-five table with three practice deals, hints, clear/reset, selection limits and ranking feedback. Week 9 reveals A♠ and visibly removes three AA combos. Week 10 identifies the nine unseen spade outs. PKR 301 week 8 switches between baseline/win/bust field states and corresponding standard-ICM monetary values.
- These activities teach card rules and declared arithmetic. They do not automatically pass course checkpoints, grade written work or establish strategy quality.

## Verification

- 45 focused tests passed across card-practice, academy, primer, language, BB, storage and archive tests. New rule-only checks cover best-five selections, invalid/duplicate selections, hint correctness, distinct physical cards and the nine-out deck partition. No training was invoked.
- [Focused browser script](../../scripts/check-learning-layout.mjs): 33 assertions passed, no runtime errors and no backend mutation requests. It covers removed learning chrome, study-filter preservation, return to active learning/card state, exact displayed cards, wrong/correct ranking feedback, sixth-card prevention, practice reset/hints, localized card names, blockers, outs and ICM branches.
- Regression flows also passed after the shell change: 53 semester-academy assertions and 45 original-primer assertions, for 131 browser assertions across the three flows. Semester notes, self-review, export, reload/reset and the original primer entry remain functional.
- English and Chinese card workshops fit 375px. Desktop and Chinese mobile screenshots were visually inspected. Reduced-motion emulation is included.
- TypeScript/Vite production build passed. The academy remains lazily loaded. The preview server serves the app and local table photo on port 5173.
- Ignored artifacts: `output/playwright/learning-layout-result.txt`, `learning-card-table-en.png`, `learning-card-table-zh-mobile.png`.
- Regression evidence: `output/playwright/academy-focused-regression.txt`, `primer-focused-regression.txt`.

## Boundaries

Checks use isolated browser profiles. They do not inspect or migrate a user's original imported library. Library storage, saved-study models and background-job code were not changed. Native strategy benchmarking and tuning remain paused. The [photo provenance and prompt](../../public/tutorial/practice-table.md) distinguish generated art from actual-play evidence.
