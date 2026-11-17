# Tutorial continuation — clarity, supplied workbooks and beginner progression

Date: 2026-11-02, Asia/Shanghai. Overall improvement program: **partial**. This continuation implements tickets **04, 05 and 06**, following the prior implemented **01, 02, 03, 07 and 17**. The [roadmap](../../.scratch/tutorial-improvements/plan.md) is the current continuation source; the [first-slice report](tutorial-improvements-2026-11-02.md) and [original comprehensive review](tutorial-comprehensive-review-2026-11-02.md) remain historical.

## Delivered behavior

| Ticket | Result | Actual evidence |
| --- | --- | --- |
| 05 | Searchable EN/zh-CN glossary with plain definitions and concrete examples; keyboard/touch term triggers, modal focus containment and exact focus return. Every unit now has a concrete case → question → expandable reasoning/calculation → limitations sequence. Technical paragraphs remain optional. Mathematics 10 presents caller price, bluff fraction, bluff:value and defender frequency separately. Dictionary lookup during an active concept case records assistance. | Four content/rendering tests; 274 browser assertions including all 64 English routes and all 64 Chinese 375px routes, Tab/Escape/focus, river quantities and assistance exclusion. |
| 06 | All 64 units have a supplied core case pack, objective response fields with units/tolerances or choices, qualitative task/rubric, satisfactory/partial responses and revision notes. Contribution, range-weight, EV-branch, payout and claim/evidence templates append to existing notes. Each task has optional targeted primary reading and a local fallback. Original self-authored projects remain optional extensions. | Eight substantive workbook tests; 389 browser assertions, including correct objective submissions and template append in all 64 modules, all 64 Chinese mobile packs, persisted guided records and no automatic self-review/checkpoint credit. Full [per-unit inventory](tutorial-materials-audit-2026-11-02.md). |
| 04 | Prominent start-from-zero entry, visible nine-category illustrated ranking ladder and an untimed full hand revealed by street. All 16 foundation units have prerequisites and recognize → demonstration → partial problem → independent → changed-context routes. New problems supply their inputs, and card-selection problems show operable card pictures. Advanced courses remain freely reachable. | Seven substantive beginner tests; 147 browser assertions: all 16 prerequisite/partial/independent/transfer routes, 32 submitted case responses, full-hand concealment/rewind, category images, advanced-course switching, and all 16 Chinese 375px routes. |

The four-topic pilot remains eight cases per unit. Fourteen additional foundation units now have six cases each: two guided, two independent and two changed-context. This yields **116 authored cases across 18/64 units**: all 16 foundation units, mathematics-06 and tournament-08. The other **46 units** still have fixed recognition checks. The **64 guided workbooks are separate**, reuse worked models, and do not count toward independent/transfer coverage or the 392-case rollout minimum. At least 276 more cases, quality review and the specified strategy families remain for full rollout.

## Material and semantic checks

The [inventory](tutorial-materials-audit-2026-11-02.md) marks local supplied inputs, optional external readings and retained learner-authored extensions for each unit. Both EN/zh-CN teaching paragraphs, worked models, tasks/rubrics and new clarity/workbook copy were inspected by the implementing agent. New foundation prompts, answer explanations, prerequisites and scaffold copy are bilingual. Structural presence tests complement that editorial inspection; they **do not certify native-speaker translation quality**.

Primary-source refresh verified the ranking comparison order/ace-high straight flush against [PokerStars hand rankings](https://www.pokerstars.com/poker/games/rules/hand-rankings/); targeted live-event raise/button references use rules 36/45/49 in the [current TDA rules](https://www.pokertda.com/view-poker-tda-rules/). [Pot-odds background](https://www.pokerstars.com/poker/learn/lesson/pot-odds/) is kept separate from the local existing-pot/new-cost/final-pot conventions. [The ICM introduction](https://www.pokerstars.com/poker/learn/lesson/icm-and-its-impact-on-tournaments/) supports chip-versus-prize context; its broad simulation claim is not repeated. Local small fields are enumerated exactly. The [original CFR paper](https://papers.nips.cc/paper_files/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf) supplies information-set, own-reach-average and two-player theorem context, not proof of project-specific TV/sampling/bounty assertions. Precise reading sections and boundaries are in the [source registry refresh](../research/semester-curriculum-sources.md).

Supplementary portfolio packs address the larger input gaps:

- Foundation: legal three-player full-hand timeline, 11 distinct physical cards, 4/8/8 BB contributions, 12/8 BB main/side awards, and decision-time information boundaries.
- Mathematics: a separate complete 12-combo prior with explicit bet likelihoods, legal cards, weighted posterior and two sensitivity variants. This is distinct from the original nine equal-posterior-combo ratio example; equal aggregate bluff:value mass does not mean equal raw combo counts.
- Tournament: full four-player 5/8/12/12 BB branch, 20/9/8 tiers, declared simultaneous-elimination order, full payouts, exact small-field ICM baseline and terminal values, and explicitly authored cash/carry attribution. Conservation and prize-plus-cash accounting reconcile.
- Solver study: fully declared hypothetical matching-pennies manifest, payoff matrix, frozen/comparison policies, exact EV/deviation/TV calculations and hypothetical mean interval. This remains **authored teaching material**, not a genuine solver artifact or fresh evaluator run, and does not close ticket 13.

Tests independently rank the physical deals and every mathematics-capstone combo, check unique best-five selections, derive ICM accounting and matching-pennies deviation gains, and exercise ratio units/strict small endpoint tolerances. Required qualitative portfolio deliverables and references remain inspectable; the app does not grade prose or infer a whole portfolio pass from a small objective check.

## Verification actually run

`npm run check` passed: **230 tests / 30 files**, TypeScript and production build. A final production build after the last clarification also passed. The build reports a course-chunk size warning, approximately **554 kB minified**; this is a load-performance concern, not a failed build. No chunk-limit suppression was added.

| Isolated browser suite | Assertions | Artifact |
| --- | ---: | --- |
| Clarity/glossary, latest regression | 274 | [result](../../output/playwright/learning-clarity-regression-result.txt) |
| Supplied workbooks, final rerun | 389 | [result](../../output/playwright/supplied-workbooks-result.txt) |
| Graduated beginner route | 147 | [result](../../output/playwright/beginner-path-result.txt) |
| Existing migration/assessment/recovery flow | 63 | [result](../../output/playwright/learning-improvements-regression-result.txt) |
| All-course animation compatibility | 664 | [result](../../output/playwright/course-animations-regression-result.txt) |
| Academy/primer/notebook/reset compatibility | 54 | [result](../../output/playwright/academy-regression-result.txt) |
| Total across these six suites | **1591** | Zero observed page errors or tutorial backend mutations |

The earlier browser scripts were adapted for the new two-case independent evidence gate and self-paced copy; assertions were not replaced with success assumptions. Browser harness defects encountered during development (missing numeric response branch, overly broad header locator) were corrected and the affected suites rerun successfully. JSON/Markdown recovery, original primer storage, future-schema protection, quota failure and imported-history boundaries remain covered by regression tests. Visual inspection included [Chinese glossary](../../output/playwright/clarity-glossary-mobile-zh.png), [Chinese ranking ladder](../../output/playwright/beginner-ladder-mobile-zh.png) and expanded [Chinese workbook reference](../../output/playwright/workbook-capstone-mobile-zh.png). The expanded workbook remains long; compact/mobile accessibility work is still open in ticket 16.

The development page at **http://127.0.0.1:5173/** returned HTTP 200 at completion; the existing development server was kept running. Browser work used isolated profiles, not the owner's browser data. These automated journeys are functional evidence, not observations of actual learners or proof of learning gains.

## Compatibility and remaining work

All 64 IDs, course positions, notes, legacy flags, versioned attempts and imported provenance are preserved. Ratio responses use an explicit dimensionless unit and are validated/restored/regraded through the existing v2 workbook contract. Guided worksheet records cannot satisfy independent or unseen transfer requirements. Appending a template preserves the notebook text and invalidates an old self-review; it does not silently truncate the draft. Library IndexedDB, saved studies, jobs, primer storage and BB accounting remain separate. The cross-course beginner entry now updates the correct course position and leaves the advanced course position intact.

Native Nexus automation, strategy benchmarks, tuning and long-running solver execution remain paused. No participants were contacted and no external analytics or real-money practice was introduced.

Implemented tickets: **01–07 and 17**. Pending agent work: **08–16, 18, 19 and 21**. Owner-run **20** remains pending. M1/M2 meet their declared functional scope; M3/M4 and human efficacy are incomplete. The next dependency-ready task is **08**, followed by the strategy/workshop/review/placement/usability/measurement/protocol work according to the roadmap. A real frozen artifact, full 64-unit assessment coverage, compact/mobile/audio/accessibility validation and genuine owner-run learner observations remain open; none is inferred from the automated counts above.
