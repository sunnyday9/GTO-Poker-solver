# All-course interactive animation validation

2026-11-01, Asia/Shanghai. User-selected scope: **4 courses × 16 weeks = 64 interactive demonstrations**. This includes all eight midterm/capstone units.

## Lesson coverage

| Course | Weeks | Corresponding visual experiments |
| --- | --- | --- |
| PKR 101 | 01–16 | Card-category comparison; shared-board best five; heads-up/three-player action order; last full raise increment; blinds and antes; main/side-pot eligibility; weighted EV; replay ledger; AA blockers; flush outs and turn reveal; final-pot call odds; bluff EV; independent variance; future-information boundary; incremental call; conservation audit. |
| PKR 201 | 01–16 | Payoff-branch weighting; sunk cost; equity crossover; without-replacement complement; combo-weighted equity; action-likelihood conditioning; value/bluff removal; posterior midterm call; bluff threshold; polarized bluff fraction/ratio/defense; aggregate defense identity; realization costs; post-bet SPR; mixed-action expected counts; sensitivity interval; denominator audit. |
| PKR 301 | 01–16 | Table/field completeness; pairwise effective stacks; blind-level units; controlled comparison design; shove EV tree; post-call SPR; two-player ICM; three-player all-in ICM; prize-utility threshold; PKO cash/carry split; bounty eligibility; mystery pool depletion and activation; flat satellite payouts; joint multiway folds; estimated action gap; monetary branch accounting. |
| PKR 401 | 01–16 | Action abstraction alignment; hidden histories/information sets; omitted-action boundary; matching-pennies matrix; regret matching including zero-total fallback; reach-weighted policy; theorem scope; unit/scope midterm audit; sum/half-sum exploitability; EV sampling interval; TV distance; estimated action gap; missing strategy states; imported evidence provenance; experiment design; capstone conclusion audit. |

The 48 advanced models share renderer and playback controls, but each defines its own assumptions, inputs, intermediate values, formula and conclusion. Numerical models recalculate; qualitative models update the evidence audit. Missing measurements remain “Not supplied,” distinct from numeric zero. Models use the existing curriculum's authored examples and supplied hypothetical evidence, not live solver outputs.

## Verification

- [Foundations tests](../../tests/foundations-motion.test.tsx) and [advanced model tests](../../tests/course-motion.test.tsx): bilingual render coverage for all 64; default and endpoint inputs; every authored choice; finite numerical results; action order, raises, chip conservation, conditional probability, ICM, bounty ledgers, regret matching, metric conventions and missing-value semantics.
- [All-course browser script](../../scripts/check-course-animations.mjs): **664 assertions passed**, zero page runtime errors and zero backend mutation requests. All 64 English desktop classrooms exercised opening state, stepping, final state and reset. All 48 advanced models exercised actual running animation effects and an input-dependent model/audit change. All 64 Chinese final states and controls fit 375px. Shared playback tests checked automatic ending, pause, leaving Learn, reduced-motion and independent assessment state.
- [PKR 101 browser script](../../scripts/check-foundations-animations.mjs): **126 assertions passed**. Includes actual seat-marker motion; three-player and heads-up pre/postflop order; legal versus undersized raises; BB conversion; main/side-pot awards; EV changes; alternate blockers/outs; replay reconciliation; information-boundary quiz; incremental call; deliberate conservation error; all sixteen Chinese mobile scenes; playback and reduced-motion behavior.
- Final production TypeScript/Vite build passed. **56 tests passed across 9 files**, covering animations, card practice, academy, primer, locale, BB units, storage and archives. The main JS chunk remains approximately 487 kB; the lazy academy chunk is approximately 353 kB (uncompressed).
- Visually inspected the Chinese action-order scene and advanced mobile captures. Refined the advanced step caption to keep its counter on one line; refreshed the three advanced full-page captures after that change. Photographic course header and the separate learning shell remain visible, with no solver/library sidebar.

Browser scripts ran in isolated named profiles (`pkr101-motion`, `pkr-all-motion`) against the static dev frontend at `http://127.0.0.1:5173/`. Test-profile course records were reset by the scripts. The user's browser profile, imported library, saved studies and background jobs were not used. No strategy benchmarking, solver tuning or native strategy validation was resumed.

Ignored evidence: `output/playwright/all-course-animation-result.txt`, `pkr101-animation-result.txt`, `pkr101-03-mobile-zh.png`, `pkr101-04-desktop-zh.png`, `mathematics-6-mobile-zh.png`, `tournament-8-mobile-zh.png`, `solver-study-5-mobile-zh.png`.

## Interpretation

These checks establish functional coverage, arithmetic consistency and the inspected layouts. They do not establish classroom learning outcomes, human usability study results or solver precision. Coursework remains concept checkpoints plus written self-review; playback never awards completion. Workbooks retain their existing storage schema. Models are local teaching simulations, with assumptions visible alongside the controls.
