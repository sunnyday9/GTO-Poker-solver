# Tutorial continuation — prediction activities and bounded preflop cases

Date: 2026-11-02, Asia/Shanghai. Overall program: **partial**. Tickets **08 and 09** are implemented in this continuation. Previously implemented tickets **01–07 and 17** remain intact. Next dependency-ready task: **10**, followed by the remaining roadmap work. The [earlier continuation](tutorial-continuation-2026-11-02.md), [first slice](tutorial-improvements-2026-11-02.md) and [original review](tutorial-comprehensive-review-2026-11-02.md) are historical evidence, not current completion claims.

## Ticket 08: optional prediction linked to the model

Four pilot modules now offer a collapsed **Optional: predict with the visual model** activity. Each has two supplied situations drawn from the existing guided cases. Typed inputs feed both their exercise and their visual model; the normal pure grader handles responses. These eight case IDs are reused, not counted as new curriculum cases.

- **foundations-06**: actual board/private-card pictures, contribution ledger, per-tier eligibility/winner table, awards and uncalled returns.
- **foundations-11**: separate existing-pot/opponent-bet/new-call chip piles, final pot, price and assumed-equity EV.
- **mathematics-06**: prior mass units and observed-action likelihoods, weighted tiles, total observed mass and normalized bluff fraction. Tiles are explicitly unidentified equal-mass units, not invented physical hands.
- **tournament-08**: complete before/win/lose stack branches, exact small-field ICM regular-prize equities, outcome weighting and chip-versus-prize comparison.

Learners can predict, optionally explain, step through the intermediate model or inspect the final state immediately. A computed visual step marks the existing case exposure as revealed. Inspection does not invent an attempt or independent pass. Rewinding preserves exposure. Changing the supplied situation resets the active response, confidence, optional explanation and visual step, while keeping prior records. Explanations in this optional diagram are clearly labeled self-reviewed and unsaved.

Later teaching models now use dedicated structures where useful: a weighted-range table (mathematics-05), net-payoff action branches (mathematics-12), a positive-regret normalization table (solver-study-05), and an own-reach-weight table (solver-study-06). The payoff matrix and uncertainty interval remain available in their existing units. Structured tables/branches replace the generic three-node flow for those four units. All 64 players have a direct final-state button, manual steps and their existing reduced-motion/visibility/leave-Learn pause behavior.

During integration, concurrent glossary subscribers exposed a possible lost assistance update when an activity and assessment were both open. Academy updates now support transformations against the latest state, outside React's render updater. Both case exposures retain dictionary assistance; a correct assisted assessment remains excluded from independent credit. The browser explicitly exercises this simultaneous-listener path.

## Ticket 09: contextual preflop workshop

**PKR 301 module 04** contains a collapsed **Contextual preflop workshop** with **seven paired families / fourteen registered cases**: unopened button, BB defending a cutoff open, BB call/3-bet, cutoff call/4-bet facing a button 3-bet, 12 BB reshove, BB-ante sensitivity, and a controlled position comparison. Each pair changes one declared parameter, with history changing as a consequence where the hero seat changes.

Every case supplies six-seat order, action history, exact hero cards, initial stacks, blinds/ante, current contributions, named opponent, exact combo range/weights, candidate actions, response assumptions and utility units. A pure ledger verifies action order, full raises, current pot and new costs; ordinary minimum-raise answers use a strict tolerance. There are no short-all-in reopening edge cases in these authored histories. Physical combos are distinct against hero and the paired ranges keep shared support and action sets.

The workshop reuses the existing 169-class partition, with a compact selector and keyboard-operable grid. Exact combos show supplied weight, excluded status and hero-card blocking separately. The existing session-review matrix's public-board-only blocking contract is unchanged. A highlighted input class is explicitly **not an opening recommendation**.

Responses compare numeric candidate EVs, new call cost and minimum raise-to. Baselines are guided, second variants retain a separate transfer role. Reveal opens a conditional comparison, reasoning formula, qualitative rubric, satisfactory explanation pattern and partial-response revision. Prose is not automatically graded; no independent concept-check cases were added here. Printed case prompts include the full inputs so portability does not depend on the visual table being open.

**Critical evidence boundary:** the per-combo terminal pot shares and fold rates are authored payoff/response hypotheses, not measured or enumerated preflop card equities. The arithmetic is exact only conditional on those hypotheses in a restricted forced-showdown model. It omits rake, ICM, bounty, future streets and further raises. The position pair deliberately yields no premium when responses/payoffs are artificially held fixed; it teaches why that result cannot be generalized to real position effects. A baseline is intentionally reused for this distinct qualitative question. These cases are not GTO frequencies, a universal chart or a new solver result. The [fourteen-row inventory](preflop-case-inventory-2026-11-02.md) records the actual inputs/outputs and this reuse.

Raise-to and full-increment conventions were rechecked against rules 45/49 of the [current Poker TDA rules](https://www.pokertda.com/view-poker-tda-rules/). The [PokerStars pot-odds explanation](https://www.pokerstars.com/poker/learn/lesson/pot-odds/) supports price/payoff context; local arithmetic explicitly distinguishes current pot, new cost and matched final pot. Neither source supplies the workshop's hypothetical ranges, response rates or payoff shares. See the [source registry](../research/semester-curriculum-sources.md).

## Verification actually run

`npm run check` passed: **243 tests / 32 files, TypeScript and production build**. Thirteen substantive tests were added: six for shared pilot models/structured representations and seven for preflop ledgers, pairing, physical ranges, blockers, branch arithmetic and export/import provenance. Existing flow-only render/browser expectations were updated to assert the actual dedicated table or tree where the new representation replaces that flow. Product behavior and data contracts remain tested; no checks were waived.

| Isolated browser suite in this continuation | Assertions | Evidence |
| --- | ---: | --- |
| Prediction activities and simultaneous glossary assistance | 87 | [result](../../output/playwright/prediction-activities-result.txt) |
| All fourteen preflop cases, range keyboard controls and actual workbook restore | 144 | [result](../../output/playwright/preflop-workshop-result.txt) |
| All 64 animation players / EN and Chinese mobile / manual and reduced motion | 664 | [result](../../output/playwright/prediction-animation-regression-result.txt) |
| Migration, independent/transfer grading, recovery and quota/future-schema compatibility | 63 | [result](../../output/playwright/prediction-recovery-regression-result.txt) |
| Academy/primer/notebook/reset compatibility | 54 | [result](../../output/playwright/strategy-academy-regression-result.txt) |
| Total across these five suites | **1012** | Zero observed page errors or tutorial backend mutations |

The preflop suite submits every baseline with an incorrect then corrected response and every changed-context case correctly before revealing. It downloads the actual 21-attempt workbook and restores it into a fresh browser context; supported answers regrade, and restored records remain imported. It also reaches all fourteen cases in Chinese at 375px with reduced motion. The pilot suite exercises wrong/correct responses, input reset, inspect-without-attempt, reveal persistence and simultaneous dictionary assistance. Automated functional evidence is **not human-learning evidence**.

Visual inspection included [conditional-range mobile](../../output/playwright/prediction-conditioning-mobile-zh.png), [ICM mobile](../../output/playwright/prediction-icm-gamble-mobile-zh.png) and [position explanation mobile](../../output/playwright/preflop-position-mobile-zh.png). Both-language prompts, hints, scope text and the new UI were inspected by the implementing agent. Native-speaker translation certification, real device/screen-reader testing and learning gains remain unmeasured.

## Compatibility, risks and continuation

All 64 unit IDs and existing core cases are retained. The core varied bank remains **116 cases across 18/64 units**; the other 46 units still need full independent/transfer rollout. The fourteen optional preflop cases supplement that bank and are **not counted as fourteen additions toward the 392-case rollout minimum**. They add no independent-check bank in tournament-04. All 64 guided workbooks remain separate. A new registry lookup lets workshop records regrade on import without a progress-schema change; original v1 bytes, notes, legacy flags, imported provenance, primer storage, library archives and solver job identities retain their contracts.

The build still reports a course-chunk size warning, now approximately **596 kB minified**; load optimization remains open. Expanded tables/references and optional workshops can make a mobile page long. Ticket 16 remains pending, including its dedicated compact/mobile/accessibility/audio work. No broad accessibility certification is inferred from reflow and keyboard checks.

The previously running development server had stopped at this turn's start. It was restored using `npm run dev` and **http://127.0.0.1:5173/** returned HTTP 200 at completion; the server remains running. All browser automation used isolated profiles. Native Nexus automation, strategy benchmarks/tuning and long-running solver jobs remained paused. No external analytics or participant outreach occurred.

Implemented tickets: **01–09 and 17**. Pending agent work: **10–16, 18, 19 and 21**. Owner-run **20** remains pending with no real observations. Next: read and implement **10**, building at least eight board-dependent postflop/sizing families with matched variants and complete legal inputs. Then follow the dependency-ready roadmap. M3/M4 and human efficacy remain incomplete; the hypothetical preflop models do not close ticket 13's real frozen-artifact requirement or ticket 21's all-unit rollout gate.
