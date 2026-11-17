# Tutorial improvements — first implementation slice

Date: 2026-11-02, Asia/Shanghai. Overall program: **partial**. Tickets **01, 02, 03, 07 and 17** are implemented in this slice. All remaining acceptance contracts stay open in the [roadmap](../../.scratch/tutorial-improvements/plan.md). This is an implementation follow-up to the unchanged [comprehensive review](tutorial-comprehensive-review-2026-11-02.md), not a new editorial score or learning-efficacy result.

## Delivered

| Ticket | Result | Evidence |
| --- | --- | --- |
| 01 | Replaced the impossible three-player knockout split with one legal four-player board: A/B/C/D contribute 5/8/12/12 BB; B > C > D > A. Tiers 20/9/8 go to B/B/C; total B=29, C=8. B receives A's bounty only under the declared attribution profile. EN/zh-CN lesson, task, rubric, quiz and animation agree. | Pure settlement derives eligibility, ranks, ties, refunds and awards; six showdown regressions. Both-language browser checks agree with the animation. |
| 02 | Typed exercise contracts and pure graders; versioned attempts with assistance, exposure, confidence, timestamps, evidence basis and provenance. Recoverable academy v1 migration to a separate v2 key preserves notes, positions and legacy records without new successful attempts. | Migration, malformed/future/missing-unit records, quota failures, repeated migration, history bounds and grading tests. Browser verifies original v1 bytes and legacy/no-new-attempt distinction. |
| 03 | Four-topic pilot: **32 cases**, eight each for side pots, pot odds, conditioning and ICM. Each topic has two guided, two assessment, two transfer and two remediation cases. Numeric/table inputs, units and tolerances, staged hints/reveal, targeted feedback, versioned exposure and exhaustion notices. | Every key validated by the shared pure grader; tests cover independent arithmetic, context changes, ties, folded money, partial calls, posteriors, ICM exceptions and deterministic selection. Four-topic learner journeys exercised in browser. |
| 07 | Four self-paced 16-module tracks replace learner-facing 48/64/80/96-hour totals. Core examples, practice and optional projects/readings are separated. Optional coach scheduling/weighting is explicitly planning guidance. | Catalog/overview/classroom inspection in both languages; browser verifies catalog and Chinese classroom framing. Original 64 IDs and positions preserved. |
| 17 | Academy-only JSON envelope and legacy import; validated merge preview/cancel/commit; both conflicting drafts retained; explicit active-draft replacement option; previous/unreadable-byte recovery; escaped readable Markdown reports. | Eight portability tests plus actual file download and restore in a separate fresh browser context. Restored attempts remain imported history, never new local independent evidence. |

## Teaching and evidence model

Independent concept evidence requires two distinct fresh, unassisted correct assessment cases for the same concept/version. Hints, answer reveal, a prior opening, repetition or imported provenance exclude that response from new independent credit. Transfer responses have their own evidence count. Reopening after reload conservatively counts as exposure. When the finite bank is exhausted, the interface explicitly offers repeated practice.

Notebook self-review remains qualitative. A long placeholder plus checked rubric boxes cannot bypass the pilot's independent check. Fixed recognition questions outside the pilot remain labeled as fixed checkpoints. Viewed content, legacy completion, self-review, practice, independent concept evidence, transfer and supplied history are distinct.

New contracts and data live separately from React and persistence: exercises.ts, learning-records.ts, pilot-exercises.ts, side-pots.ts and workbook.ts under src/tutorial/. The UI calls the same graders tested outside React. Choice/card-set infrastructure is unit-tested; the 32 current pilot cases use numerical and structured-ledger responses. No claim is made that the other 60 units have the new assessment bank.

## Checks actually run

- **npm run check passed: 211 tests across 27 files, followed by TypeScript and production Vite build.** This is the repository's existing full check command. It includes ordinary solver regressions, not a new strategy benchmark or native Nexus run.
- [Learning/recovery browser script](../../scripts/check-learning-improvements.mjs): **63 assertions passed**, zero page runtime errors and zero backend mutation requests. Covered migrated history; wrong/correct/assisted/repeated/unseen paths; all four pilot concepts; held-out exhaustion; self-review boundaries; actual JSON and Markdown downloads; fresh-context restore; note conflict preview/cancel; future-format protection; explicit recovery; quota failure and emergency export; keyboard mode buttons; EN/zh-CN; 375px and desktop; reduced motion.
- [All-course animation regression](../../scripts/check-course-animations.mjs): **664 assertions passed**, zero runtime errors and zero backend mutation requests. All 64 English desktop players and all 64 Chinese 375px final states remain reachable and fit. Existing play/pause/stepping/reset/reduced-motion behavior and independent assessment state were checked. This sweep establishes animation compatibility, **not** all-unit exercise rollout.
- [Existing academy-flow regression](../../scripts/check-academy-ui.mjs), updated for module labels and optional coaching: **54 assertions passed**, zero runtime errors/backend mutations. Rechecked real primer entry/progress, non-pilot fixed-question retry, notebook persistence, self-review/edit invalidation, sequential navigation, all course outlines/midterms/capstones, Chinese catalog/workshop, workbook download and confirmed/cancelled academy reset. Browser assertion total for this slice: **781**; these are functional checks, not participant outcomes.
- Earlier focused slice checks: 28 tests over side-pot/course/card/academy modules, then 30 over migration/pilot/workbook/academy modules. Final full check supersedes those subsets.
- Actual full-check log: output/tutorial-improvements-full-check.txt. Browser results: output/playwright/learning-improvements-result.txt and all-course-animation-result-2026-11-02.txt. Real exports: improved-workbook.json and improved-workbook.md. These files are local evidence under output/.
- Visually inspected the Chinese mobile practice capture and the existing animation layout. The mobile page remains long when lesson, assessment and recovery details are expanded; compact sessions are ticket 16 work, not completed here.

Browser automation used only isolated pkr-improvements-02, pkr-motion-regression-02 and pkr-academy-regression-02 profiles, plus a new empty context for real restore. The user's browser profile and imported hand library were not used. No tutorial operation submitted a solver job. The static frontend remains at http://127.0.0.1:5173/.

## Data compatibility and recovery

The live academy key is riverlab-academy-progress-v2. The old riverlab-academy-progress-v1 bytes survive migration. Before a new committed write, the previous valid bytes are retained in the v2 previous-copy key. Routine navigation/typing cannot replace unreadable or future-format data. A concrete restore preview can replace it while preserving its original bytes separately. Explicit academy reset removes academy legacy/current/backup/recovery copies, leaving primer/library records separate.

New history is bounded to 512 detailed attempts; records establishing the two-case independent check are protected while older practice contributes to archived local counts. Imported archive summaries remain separately labeled supplied history. Imports do not turn flags or self-reviews into successful attempts. Conflicting notes are retained as alternative drafts. Supported supplied answers are regraded; unsupported content versions remain supplied records. Restores preserve original source/version metadata and detect stale stored bytes before commit.

The maximum JSON workbook input is 4 MB, notes 10,000 characters per unit and individual responses 4,000 serialized characters. Bounds and invalid inputs are tested. No workbook operation changes library IndexedDB, portable library archives, saved-study identity, objective/job identity or primer schemas.

## Content and translation coverage

The corrected PKR 301 module 11 was checked against a unique 13-card fixture and independently derived tiers. A current-source search audited side-pot references across all four curriculum files, foundations motion/ledger and card activities. The foundations example explicitly has the short stack strongest and C second; its different-eligibility split is valid. The foundations capstone specifies a 12/8 allocation without a conflicting common-eligibility ranking claim. Historical reviews retain the original defect as dated evidence.

All 32 new cases have authored EN/zh-CN prompts, hints, explanations and applicable feedback. Data validators check presence, units, physical-card keys and finite values; representative browser interactions cover all four concepts in both interface languages. This is not a native-speaker translation certification or the all-64 semantic audit required by ticket 05. The fixed 64-unit structure and bilingual animations remain compatible.

For the rules repair, the primary [PokerStars Hold'em rules](https://www.pokerstars.com/poker/games/texas-holdem/) describe best-five showdown and equal-hand splitting. The fixture ranks and pot amounts are independently derived local examples. The earlier primary-source curriculum audit remains available; no GTO policy frequencies or real solver artifact were invented.

## Remaining program and evidence gaps

- **Pending agent tickets: 04, 05, 06, 08–16, 18, 19, 21.** Next priority: **05**, then complete supplied materials in **06** and the graduated beginner path in **04**. Read each ticket before implementing it.
- Only four of 64 units have the new case bank: **32 cases delivered against the full rollout floor of at least 392**. Ticket 21 is pending, not a pilot-only completion. A full glossary/semantic audit, all-unit supplied workbooks, strategy families, prediction-specific visual expansion, delayed review, placement, audio/accessibility/mobile work and local outcome dashboard remain open.
- The frozen real-study workshop has not been investigated; there is no newly obtained real solver artifact. Human protocol 19 is not prepared yet and owner-run 20 remains pending/ready-for-human.
- **Human learning efficacy remains unmeasured.** No participants were contacted, no owner-run observations simulated, no pre/post gain or retention improvement claimed. Automated checks do not establish comprehension, screen-reader usability or poker playing strength.
- The current finite assessment pools can be exhausted. Repetition remains useful practice but cannot manufacture new unseen credit; broader content expansion is required by the remaining tickets.

## Continuation

Start with ticket 05 and the current code, without reverting this slice or assuming Git recovery. This checkout remains a non-Git directory. Preserve the modified files and v1/v2 compatibility. The roadmap ledger records completed/partial/pending work and the next dependency-ready tasks. Native Nexus automation, new strategy benchmarks, tuning and long-running solve jobs remain paused.
