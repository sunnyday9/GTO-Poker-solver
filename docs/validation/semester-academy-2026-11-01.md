# Semester academy validation

Date: 2026-11-01, Asia/Shanghai. Scope: the tutorial's new leveled semester courses, not strategy-quality testing.

## Delivered and inspected

- Four courses, each 16 weeks: foundations, decision math/ranges, MTT value, and solver study/evidence. There are 64 authored weekly units, four midterms and four capstones. Each unit includes a goal, two instruction sections, worked case/solution, independent assignment, rubric and checkpoint in English/Simplified Chinese.
- Course catalog and experience recommendations; prerequisite/outcome/workload overviews; full weekly syllabuses; Learn / Worked example / Submit & review stages; responsive week navigation.
- Local per-course positions, checkpoint records, written notes, explicit rubric self-review, edit invalidation, JSON workbook export and confirmed semester-only reset. Original primer and its progress remain available.
- A separate research pass checked all English units and both-language examples/solutions/quizzes against the [primary-source audit](../research/semester-curriculum-sources.md). One impossible check/bet/raise action set in a hypothetical metric example was corrected to check plus two legal bet sizes; the minimum-raise example was clarified with sufficient stacks. Numeric examples were checked analytically, without training.

## Functional checks

- `npm test -- tests/academy.test.tsx tests/tutorial.test.tsx tests/i18n-ui.test.tsx tests/bb-units.test.tsx tests/storage.test.ts tests/archive.test.ts`: **41 tests passed across 6 files**. Coverage includes curriculum completeness, stable unique unit IDs, bilingual content/catalog, separate progress records, strict stored-input validation, malformed/unavailable storage, counts and reset isolation.
- [Academy browser script](../../scripts/check-academy-ui.mjs): **53 assertions passed**, zero page runtime errors, zero backend mutation requests. It exercises placement, all four 16-week syllabuses, all midterms/capstones, incorrect/correct checkpoints, text/rubric prerequisites, self-review invalidation on edit, next-week gating, note/position persistence after reload, workbook download, reset cancellation/confirmation and preservation of primer/locale.
- [Original-primer compatibility script](../../scripts/check-tutorial-ui.mjs): **45 assertions passed** through the new catalog's quick-primer entry, including its five checkpoints, illustrations, language/reload/reset behavior and return to session review. The semester change preserved that prior path.
- Every course's English capstone classroom fits 375px; the Chinese catalog and a detailed ICM workshop fit 375px. Desktop catalog and Chinese mobile screenshots were visually inspected.
- Production TypeScript/Vite build passed. The academy is a separate lazy-loaded chunk; the inspected build has an approximately 482 kB main JS chunk and 233 kB course chunk. Course material no longer needs to load on the initial session-review page.
- Ignored evidence: `output/playwright/academy-check-result.txt`, `primer-compatibility-result.txt`, `academy-catalog-en.png`, `academy-classroom-zh.png`, `academy-workbook.json`. The downloaded workbook was inspected: one checkpoint, one reviewed submission and a 240-character draft were retained as expected by the test scenario.

Browser checks used an isolated profile on the static `127.0.0.1:5173` frontend. They did not touch the original browser's imported hand library or `.local/session-jobs/`. Existing storage/archive checks passed; no library migration was introduced.

## Interpretation and limits

Workload hours and assessment weights are course-planning guidance. Written reasoning is **self-reviewed**, with criteria and corrections recorded locally; there is no automated instructor grade, playing-strength certificate or human classroom pilot. Forty characters and rubric boxes are submission prerequisites, not a test of correctness. Checkpoint and self-review completion remain separate counts.

Course notebooks are browser/origin-local and separate from library backups. JSON export provides a readable record; this iteration does not include a workbook import UI, cross-device sync or cross-tab merging. Primary sources and a static content audit support the teaching material but do not validate solver strategy quality. No native desktop strategy testing, new benchmark or strategy tuning was resumed.
