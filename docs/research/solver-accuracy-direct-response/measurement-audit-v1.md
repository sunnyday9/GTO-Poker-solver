# Direct-response measurement audit V1

Date: 2026-11-16. Independent read-only review of new postprocessing and completed **group 0 only**, while the frozen 60-job experiment continues. No training, replay, solver benchmark, control rerun or process change was performed. A small read-only metadata/arithmetic script recomputed hashes, identities and gates from existing group-0 artifacts; it did not import a solver or evaluate a poker tree. No existing source/result/document was edited.

**Finding:** group 0's reported arithmetic, selected-profile identities and budget classifications agree with the existing artifacts. The postprocessors retain the 60-job denominator and distinct timing/cohort families, but V1 lacks several independent classification/integrity checks described below. These omissions do not change the verified group-0 counts. No full-stage, broad-poker, production-adoption or goal-completion conclusion follows. All 64 ordinary-practice categories remain ungraded.

## Frozen basis and verification scope

The protocol manifest SHA-256 is `666afb42906acd08a7bb37c9b8293becc2d4b6450b151eee7325276372e7c104`, with 774 bound sources, 14 cases and 60 jobs. Manifest-bound input hashes were verified. This review also verified both live/snapshot source hashes for 11 directly relevant files: job-v2, replay-v2, frozen-policy, capture, training driver, finite-population-v3, finite-responses, mixture-reader-v2, meta, public-trace and GeneralSolver. This is not a fresh full audit of every historical source/artifact in the parent packet.

The [training driver](<F:/poker gto solver/scripts/solver-accuracy-direct-response/driver.py:15>) group-0 report and each of its ten child receipts agree on job identity, status and gains. All ten child processes exited 0; deadline/expansion-limit are still explicit unsuccessful algorithm outcomes, not process errors or quality success. All selected component rows were read and their SHA-256 strategy digests independently recomputed using the schema/player/rootScope/rows serialization. **49 persisted selected component records** matched their own and selected-profile digests. Selected weights/components matched each last completed round's search weights and fingerprints, or the singleton baseline capture when there were no population rounds.

The artifact-level check matters: job 000's selected population is `[2,2,2]`, while its later failed attempt left working populations `[3,3,3]`; job 009 selects `[1,1,1,1,1,1]`, while its later working populations have two policies each. Both selected snapshots correctly match the gains of the last completed round. Reading the final working `fingerprints` as the selected profile would be wrong. No stale-profile discrepancy was found in these actual selected artifacts.

## Completed group-0 evidence

Rounded values below are for readability; checks used the stored full precision. `max gain` is the largest **original finite-game** unilateral gain, not a restricted population gap.

| Job | Method/budget | Status | Selected? | Completed rounds | Max gain | Gate | Classification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 000 | population, 5s | deadline | yes | 2 | 2.333333333 | .06 chips | selected numerical failure |
| 001 | population, 60s | expansion-limit | yes | 3 | 1.180571768 | .06 chips | selected numerical failure |
| 002 | actual-v9 baseline, 5s training | evaluated | yes | 0 | .089684080 | .06 chips | selected numerical failure |
| 003 | actual-v9 baseline, 5s training | evaluated | yes | 0 | .088868720 | .06 chips | selected numerical failure |
| 004 | population, 5s | expansion-limit | yes | 3 | 7.367634916 | 1.8 prize units | selected numerical failure |
| 005 | population, 60s | expansion-limit | yes | 3 | 7.367634916 | 1.8 prize units | selected numerical failure |
| 006 | actual-v9 baseline, 5s training | evaluated | yes | 0 | .250742503 | 1.8 prize units | finite numerical gate only |
| 007 | actual-v9 baseline, 5s training | evaluated | yes | 0 | .542867718 | 1.8 prize units | finite numerical gate only |
| 008 | population, 5s | deadline | **no** | 0 | 9.185170220* | .12 chips | unresolved selected-profile obligation |
| 009 | population, 60s | deadline | yes | 1 | 9.185170220 | .12 chips | selected numerical failure |

`*` Job 008 retains an initial capture/evaluation but has no persisted selected profile. Its large initial gain must not be silently upgraded into a failure demonstrated for an exported selected profile, nor counted as a success or dropped.

Thus this reviewed ten-job group contains **seven selected numerical failures** (five population, two chip baselines), **two finite numerical gates** (the ICM baselines only), and **one unresolved candidate** without a selected profile. There are **zero budget-qualified population candidates**. These are partial finite evidence, not 60-job stage totals. The other 50 jobs remain in the fixed denominator and are outside this group-0 review, regardless of whether later processing has since completed some of them. Replays were not run or certified by this review.

Gate scales were checked against the initial finite context: root pots 6 and 12 chips, or total payout pool 180. For the no-prefix, no-ante chip roots in this group, root pots also agree with all active stacks covering the big blind. The sensitivity expression gives approximately `0.0000118809534653` for the three-player chip root, `0.0000660052970295` for its ICM counterpart, and `0.0000360028892888` for the six-player chip root. Every gate flag agrees with all players satisfying `gain + allowance <= .01*scale`; reported candidate budget flags agree with the status/time contract and process receipts. These allowances are numerical sensitivity diagnostics, not proven interval bounds; “failure” and “gate” here describe the frozen finite floating-arithmetic experiment.

The largest candidate overrun is not hidden: job 009 has algorithm time about 60,060ms and process time 60.781s, classified deadline. Job 000 has algorithm time about 5,010ms and process time 5.719s. A 60-second budget is a ceiling: job 001 reaches its three-round expansion limit in about 5.59s, still with large gains. Actual-v9 baseline training is followed by separately timed evaluation, so its roughly 5.84–5.89s process times cannot be interpreted as a five-second end-to-end candidate pass. Warm starts are not present in this first group and remain a separate later family.

## Postprocessor V1 findings

The new [analyze.py](<F:/poker gto solver/scripts/solver-accuracy-direct-response/analyze.py:9>) verifies live/snapshot source and input hashes; iterates every frozen job; preserves absent reports/receipts, status, stage/error and timing; checks round fingerprint equality and response/decomposition arithmetic; and keeps cohort/method/timing/budget families separate. It leaves `broadGrade=null`, `goalComplete=false` and ordinary practice ungraded. These are useful safeguards.

The following bounded gaps should be fixed or explicitly retained as unverified obligations in later postprocessing. They are not evidence of incorrect group-0 poker arithmetic:

1. **Reported numerical flags are not automatically selected-profile gates.** [Line 24](<F:/poker gto solver/scripts/solver-accuracy-direct-response/analyze.py:24>) can compute true from captured initial gains when `selectedProfile=false`; the family counter calls it `finiteNumericalGates` without requiring an exported selected profile, successful process or replay. A deadline after a low-gain initial capture could therefore appear in that count despite no selected snapshot. Current job 008 has high gains, so it does not trigger the misclassification. Separate capture diagnostics, selected numerical gates and replay-qualified gates. Require exactly one finite gain per player; the final-gain check currently does not independently require that dimension for baseline/capture-only reports.

2. **Budget/process qualification is trusted rather than recomputed.** [Line 33](<F:/poker gto solver/scripts/solver-accuracy-direct-response/analyze.py:33>) copies `budgetQualifiedCandidate`, trusts the reported gate/scale, and does not require terminal exit 0/non-timeout. It recomputes allowance but should also derive the scale/gate from bound finite context and require the declared candidate method/status/algorithm time and process success. A selected numerical profile and its algorithm-budget status should remain visible even if its process/replay has an unresolved integrity failure; neither should become an adopted pass. Group-0 flags were checked independently and agree.

3. **Selected metadata is not tied to its evaluated round.** Neither analyzer nor current [replay-v2](<F:/poker gto solver/scripts/solver-accuracy-direct-response/replay-v2.ts:14>) compares selected weights/digests to that round's search/fingerprint metadata. Replay checks the table's self-digest and all players' values/BR/gains, which is valuable but not an injective identity test: different profiles can have identical value/BR vectors. For example, in a finite game with all utilities zero, any two distinct legal policy profiles have the same zero values, BR values and gains. This elementary derivation demonstrates the identity limitation; it is not a claim that group-0 poker profiles were substituted. This review supplies the missing exact identity check for group 0 only. Later finalization should supply it for every selected job, including initial baseline captures and aborted subsequent expansion attempts.

4. **Replay readiness and process outcomes are not fully enforced.** [replay-driver.py](<F:/poker gto solver/scripts/solver-accuracy-direct-response/replay-driver.py:1>) says it runs after terminal training groups, but does not check a completed bound group report/child receipts before finalizing an absent original report as not-measured. Its final success predicate uses result status, ignoring nonzero exit/hard-timeout when a result file exists. Caller ordering currently avoids premature processing, but the source should enforce that premise. In analyzer, replay group protocol/group/job membership and unique complete job IDs are also not checked before records are placed in a dictionary. A final replay-qualified count must require source-bound correct-group identity, successful terminal replay process and the actual complete replay result, not just a `status` string from a group record.

5. **Live partial snapshots need a safe boundary.** Analyzer reads a present job report and immediately reads its process receipt. The child can publish its report just before the driver publishes the receipt, so analysis during a live group can fail at that transient boundary. Restricting to terminal groups, or retaining such rows as running/pending until a matching receipt exists, avoids confusing a partial snapshot with corrupt or missing final evidence. `math.isclose` also retains its default relative tolerance in the existing arithmetic assertions; any intended strictly absolute check should set `rel_tol=0` explicitly. The verified group-0 gate margins are much larger than this issue.

## Interpretation and remaining obligations

The required metric is each player's original-game best-response value minus its actual profile value. Pinned OpenSpiel's [NashConv implementation](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/exploitability.py#L149-L191) reports these player improvements and their sum; its separate [exploitability helper](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/exploitability.py#L109-L143) has a two-player constant-sum restriction. The direct-response experiment correctly keeps full per-player deviations, independent mixtures and restricted/outside decomposition distinct. Neither a low restricted gap nor a two-player reference transfers a multiplayer product-profile guarantee.

Retain all 60 frozen jobs, original cohorts, seeds, failed gates, cap/deadline/error/missing-report cases and every replay obligation. A terminal process is not a passing strategy; an old completed selected profile after later timeout is still a legitimate finite measurement when its identity and replay are verified. No-grade boundaries remain: declared finite river ranges/actions and floating arithmetic, not arbitrary wagers, other streets/broad ranges, all 2–9-player categories, five-second end-to-end latency or per-action production re-solving. The group-0 failures remain negative evidence; the two baseline ICM gates are limited positive numerical evidence, not candidate repair or broad acceptance.

## Reviewed hashes

SHA-256; all paths below are under `F:/poker gto solver/`.

| Reviewed file | SHA-256 |
| --- | --- |
| `scripts/solver-accuracy-direct-response/analyze.py` | `e81c81ceda0eb9a2968dd153201ec91f43e6f3278441c1bc929f68acc74846f7` |
| `scripts/solver-accuracy-direct-response/replay-driver.py` | `3d379b9f29f3114ad6a68dd25293d90d3783eed45c191a4360aa716f25164884` |
| `output/solver-accuracy-direct-response/group-0-v1/artifacts/report.json` | `8db71bf69e082d50dd741dde4edb5a1729c364e324ce450b5f761a2fdc024ccf` |
| `output/solver-accuracy-direct-response/group-0-v1/receipt.json` | `0fdb3a7c23af66448ca0df7e454f403622f5649659527e1bf5e0b3fd6681ce4f` |
