# Tutorial implementation closeout — 2026-11-02

The twenty agent implementation/preparation tickets **01–19 and21 are implemented**. All four courses retain their original64 unit IDs and now have **392 core varied cases**, plus64 supplied guided workbooks and64 optional strategy-workshop cases, **520 registered exercises total**. Ticket20 remains `ready-for-human / pending`; the owner explicitly confirmed there are no observations yet and requested that state be retained. No human learning outcomes are claimed.

This report supersedes the coverage checkpoint in [the previous strategy report](tutorial-strategy-2026-11-02.md). The [original comprehensive review](tutorial-comprehensive-review-2026-11-02.md) remains a historical baseline; its ratings are not upgraded by this software audit.

## Delivered behavior

Learning remains separate from session review: the solver/library sidebar and job controls are absent from the learning workspace. All64 lessons have manual interactive animations. Foundation lessons provide pictured hand rankings, a progressively revealed complete hand and graduated support. Every module has supplied inputs, appropriate objective controls, worked references and a qualitative writing rubric.

Each unit has two supported/practice cases, two independent cases and two changed-context transfer cases; the four original pilot units retain eight each. Core counts by track are100/98/98/96. Two distinct first, unassisted correct assessment cases establish only a limited local concept check. Hints, reveals, repeat exposure, diagnostics and imported history cannot manufacture that result. A fixed old completion remains preserved legacy history, and writing remains self-reviewed. The notebook length gate enables self-review; it never grades reasoning.

New optional workshops provide seven paired preflop families14 cases, eight postflop families16 cases, six MTT families12 cases, four opponent-model families8 cases and seven frozen-study families14 cases. Their guided/transfer roles do not inflate the392 core floor. Inputs, qualitative reasoning/falsification tasks and complete reference downloads are local. A final visual pass moved photographed cards ahead of the long model contract, folded the complete assumptions into an explicit reference and enlarged desktop cards; the bilingual applied sweep was rerun after this layout change. Postflop includes per-hand value/bluff/check candidates, paired distributions/current-nuts comparisons, checked chip geometry, a strong-hand check example, check-raise call costs and a turn reveal preserving the earlier response.

The optional review queue explains incorrect/assisted or spaced retrieval recommendations, uses saved-IANA-zone calendar days, configurable1/3/7/14-day defaults and rollback protection. It can be paused or cleared without deleting notes. Exhausted pools disclose repeated practice; navigation never requires waiting. The four-question untimed prerequisite diagnostic uses guided/remediation pools, gives per-topic evidence/refresher links and permits skipping/overriding. It consumes no independent-check slots.

Local evidence reports first-response accuracy, unseen transfer, review-tagged delayed retrieval, assistance/reveal counts, feedback codes, content versions and optional confidence/calibration with denominators. Opened content and recorded self-reviews are separately labeled activity. Report-window reset preserves history, and explicit JSON export supports coaching. Active duration was not collected; wall-clock gaps are not presented as active study. Imported/diagnostic and archived records are excluded from fine-grained fresh denominators. No analytics service or external collection was added.

Compact mode collapses repeated references and hero material, provides core/practice/manual-extension routes and a catalog resume action. Closing the compact demonstration pauses hidden playback. Read-aloud is opt-in, synthetic, locale-aware and restricted to voices the browser declares local. Speed, pause/resume, stop, equivalent text and a nonblocking fallback are available; leaving/hiding the activity cancels speech. Narration never submits or grades an answer.

## Case provenance and residual strategy limits

Postflop equity is exact **within the supplied finite runout model**, after legal joint-deal conditioning; it is not full-deck poker equity. Opponent folds/calls and multistreet commitments are explicitly authored response hypotheses. Opponent observations are invented and paired alternatives reverse the proposed deviation’s value. Sensitivity spans are not statistical confidence intervals or evidence of real-player tendencies.

MTT branches use exact small-field standard ICM on complete stacks and payouts before weighting outcomes. Cards/actions, blind payments, uncalled returns, coverage, terminal ticket guarantees, bounty activation and cash/carry rules are specified. Prize dollars, chip BB and unvalued carry remain distinct. These profiles do not imply universal jam/fold instructions or full tournament dynamics.

The read-only study uses the actual existing historical internal result `output/benchmarks/gto-nexus/polarized-river.riverlab.json`, copied unchanged to `public/tutorial/frozen/polarized-river-v1.json`. SHA-256:

`acb0e03d58f2274b7b503f1cd5e7a8329d668063256d562ae7bf6e54fbcf1dfb`

It contains the restricted river contract, all four public decision nodes, physical combo support, reported100000-iteration vector policies/centered action EVs and a10000-iteration internal cross-check sharing poker rules. At BB100 chips, the pot/stacks100 chips are1 BB, not100 BB. Root-weighted aggregation, conditional reach, gaps, BR gains, half-sum units and aligned TV are reconstructible. The internal profiles also differ in engine and iteration count, so the difference cannot be attributed solely to iterations. Historical quality metrics remain supplied; engine commit metadata and independent external validation were not recorded. Regret/own-reach iteration histories and missing-support counterexamples are separately labeled authored supplements. This is **not** GTO Nexus output, a new solve or an independently certified full-game result.

Primary reference checks used the [Poker TDA rules](https://www.pokertda.com/view-poker-tda-rules/), [PokerStars hand rankings](https://www.pokerstars.com/poker/games/rules/hand-rankings/) and [original CFR paper](https://papers.nips.cc/paper_files/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf). They support rules and conditional theory, not the authored strategic response frequencies. See also [the earlier primary-source audit](../research/semester-curriculum-sources.md).

## Verification and scope

`npm run check` passed: **268 tests in37 files and production build**. Pure checks cover migration/protected bytes, grading, physical cards/actions, contribution/ICM/bounty conservation, finite chance/range mass, units, scheduling/DST/clock rollback, diagnostic separation, confidence denominators, known missingness and export/import provenance. Every registered answer key is accepted and numerical fields reject a perturbed value. Each newly added numerical unit family has an independently hand-derived representative; risk-specific tests check the remaining rules, boundary and workshop cases. All392 core responses round-trip through workbook regrading and restore as supplied history with zero fresh measurement credit.

The machine-readable [coverage manifest](../../src/tutorial/coverage-manifest.ts), generated `output/playwright/curriculum-coverage.json`/`learning-case-fixtures.json` and [human-readable unit inventory](tutorial-rollout-inventory-2026-11-02.md) retain prerequisites, glossary, complete inputs, supported example, rubric, roles, source scope, languages, animation routing and verification paths for all64 units.

The bulk core sweep preceded a final content audit; tournament02’s six cases are now content v2 and its less-repetitive short-stack/uncalled-return transfer is superseded by the targeted v2 suite. These current six responses and the unchanged386 responses form current392-case EN coverage. The browser ledger below is generated from fresh isolated CLI profiles and fixture data. All suites reported zero page errors and zero observed solver/backend mutations. These are automated UI observations, not a learner study.

| Suite | Assertions | Raw artifact |
|---|---:|---|
|Core64-unit bilingual sweep|1431|`output/playwright/curriculum-rollout.txt`|
|Postflop/MTT/opponent/frozen workshop|600|`output/playwright/applied-workshops.txt`|
|Review/diagnostic/local measures|33|`output/playwright/learning-support.txt`|
|Compact/keyboard/reflow/contrast/speech|49|`output/playwright/compact-access.txt`|
|All-course animations|664|`output/playwright/course-animations-final.txt`|
|Preflop workshop|144|`output/playwright/preflop-final.txt`|
|Learning history/recovery|63|`output/playwright/recovery-final.txt`|
|Prediction activities|87|`output/playwright/prediction-final.txt`|
|Academy/navigation regression|54|`output/playwright/academy-final.txt`|
|Revised tournament02 content v2|20|`output/playwright/tournament-depth-final.txt`|
| **Total** | **3145** | Automated fixture coverage, not human efficacy |

Core sweep details: actual submission of all392 EN core cases;64 additional zh-CN repeats with repeat provenance; all128 unit-language routes; animation/workbook reachability, independent-case counts and reload persistence. Separate applied sweep: all50 added cases submitted in both languages,25 wrong-then-repair paths, reference exposure, future-card preservation, real downloads/hash and fresh-context restore of125 attempts. Preflop, prediction, animation, recovery and academy regressions remain separately counted, not added to unique-case coverage.

The compact keyboard journey completes a pilot calculation, hints/reveal and notebook self-review; supplementary card-selection and table tasks also use keyboard inputs. Tabs support Home/End/arrows, and a computed focus outline is present. At1440px, the sampled pot-price lesson’s core position moves from1426.89 to730.44px and practice tabs from2844.92 to1284.53px; those are task-route measurements, not a universal page-height target. Reflow was checked at720/375/320px, plus explicit200% paragraph text enlargement and Chinese reduced motion. Four sampled computed foreground/background contrast ratios exceed4.5 (minimum approximately7.46); sampled new touch controls are at least44px high. This is not a whole-app WCAG or screen-reader certification. Native local voices were zh-CN only in the test environment, so EN fallback was exercised; local speech speed/pause/resume/locale/cancel were separately tested with a deterministic API fixture. Audible-device quality was not assessed.

The build emits Vite’s advisory for a teaching chunk around738.5kB minified/284.1kB gzip; it builds successfully. Slow-device/network load performance remains unmeasured. No baseline check failure was waived. Intermediate automation failures from an incorrect workshop selector, live HMR reload, a retained reduced-motion test preference and an undersized narration speed control were corrected and rerun; they are not counted as passes.

## Original-finding disposition

| Original finding | Implemented response / remaining limit |
|---|---|
| Impossible side-pot/KO example |01: legal four-player37 BB fixture, ranks and eligibility tested; both languages/animation agree. |
| Recognition/retry mistaken for independent transfer |02/03/21: versioned attempts, exposure-aware roles and all-unit varied banks; legacy preserved. |
| Placeholder text/self-marked work mistaken for competence |02/06/18: quantitative checks separate from explicitly qualitative self-review. |
| One universal textarea for unlike tasks |06/21: numeric, table, choice and physical-card controls with rubrics and supplied materials. |
| Abrupt beginner demands/self-created problems |04/06: pictured rankings, complete hand, partial steps, prerequisites and supplied cases. |
| Dense jargon/symbols/four simultaneous ratios |05/08: bilingual contextual glossary, concrete-first explanations and separate river quantities. |
| Awkward terminology/translation |05/21: shared terms and bilingual content/route audits; independent native-speaker certification remains absent. |
| Missing datasets/answer references |06/21:64 local packs, complete case references and structured variant manifest. |
| Passive/shared animations |08/16: prediction activities, concept-specific models, all64 manual players and compact hidden-playback pause. |
| Limited range construction |09/10: supplied weighted exact-combo comparisons,169-class inspection and legal joint-deal/board reasoning. This remains bounded authored study, not a full-range strategy certification. |
| Thin preflop/flop/turn/sizing strategy |09/10:15 paired families across30 cases, with restricted response models and multistreet comparisons. |
| MTT definitions without application |11: six paired full-field decision families with branch utility and cash/carry separation. |
| Weak exploitative workflow |12: four paired synthetic evidence/model/deviation/robustness/falsification families. |
| Advanced study lacks artifact |13: historical immutable internal artifact and complete read-only investigation; missing external precision/commit metadata disclosed. |
| No spacing/error-based retrieval |14: optional saved-zone queue, early retry, exhausted-pool disclosure and preserved records. |
| Experience selection substitutes for placement |15: four optional prerequisite questions, response-linked refreshers, skip/override. |
| Long pages/repeated chrome/unclear resume |16: measured compact routes, collapsible references and saved-module action. |
| Accessibility/audio unverified/absent |16: tested keyboard/reflow/focus/sample contrast and local speech/fallback; broader assistive-tech/audible testing remains unmeasured. |
| Export without restore/readable coaching |17: previewed merge, safe cancel/conflict/provenance handling, raw/previous recovery and readable exports. |
| Unsupported288-hour/semester promise |07: self-paced modules and optional projects; no measured duration claim. |
| Little attempt/confidence/retention evidence |02/18: honest local descriptive measures, missing timing, bounded retention and explicit export. |
| No human comprehension/retention evidence |19: complete bilingual protocol, matched forms/keys/coding, consent, templates and provisional revision triggers.20 awaits owner execution as confirmed. |
| Pilot-only curriculum coverage |21: all64 IDs meet declared floors,392 core cases, source/coverage manifest and integration evidence. |

## Compatibility and next state

Original academy/primer records, v1 source bytes, notes, positions and legacy completion remain recoverable. The v2 attempt format accepts the optional course/review/diagnostic context; missing context in older records remains valid. Review preferences use their own versioned local key and preserve unsupported/corrupt bytes. Library IndexedDB, archives, study/job identities, BB conventions and local solver contracts were not changed.

The development webpage is serving at http://127.0.0.1:5173/. Native Nexus automation, strategy benchmarking/tuning and new long-running jobs remain paused. No people were contacted and no external learner records were collected. The only remaining ticket is20, intentionally pending genuine owner observations using [the ready-to-run protocol](learner-pilot-protocol-2026-11-02.md), [instructor key](learner-pilot-key-2026-11-02.md), [local CSV](learner-pilot-observations-template.csv) and [report template](learner-pilot-report-template.md).
