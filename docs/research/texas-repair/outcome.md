# Shared solver repair including preflop — 2026-11-14

Status: implementation and engineering checks complete; strategy accuracy remains partial in the bounded five-second tests. The user explicitly requested a TexasSolver-informed repair and preflop situations. All previous failing datasets and reference outputs remain preserved.

## What changed

The new `general-range-dcfr-v3` engine remains behind the existing `GeneralSolver` interface and directly powers both standalone positions and practice. Its practice revision is `shared-general-profile-v3`. Preflop, flop, turn and river input support and the 2–9 player interface remain available.

Heads-up positions now update complete private ranges through compact numeric vectors. Tractable public trees enumerate future chance branches and use published discounted CFR with alpha = 1.5, beta = 0 and gamma = 2. Large chance spaces, including preflop, sample public runouts independently of private hands. Larger betting trees lazily sample public actions with explicit prefix/action importance correction. Those sampled traversals use linear CFR weighting to retain accumulated statistical evidence about costly actions. Remaining private-deal samplers also receive linear iteration weights. This is an independent implementation informed by [TexasSolver's range-vector approach](https://github.com/bupticybee/TexasSolver/tree/02c8021ee1307c18aa1e76b772c6ae1451601bc6) and the [published discounted-regret paper](https://arxiv.org/abs/1809.04040); vendor engine code was not copied, and its distinct theta averaging recurrence is not reproduced.

Policies observe only own cards and revealed public history. Actual hidden opponents and the actual future runout are not solver inputs. The action model still permits all its legal re-raises; computation limits stop training rather than adding a raise cap. In heads-up games, zero-joint ranges are rejected and individually valid hands with no compatible opponent combo are removed before training.

The default remains five seconds per decision, adjustable through the existing controls. Dense storage raises the default logical information-set cap from 60,000 to 250,000. Persistent vector numeric buffers have a 96 MiB bound and the working card cache has a 16 MiB / 8,192-entry bound; these do not promise a total process-heap limit. Deadline checks are cooperative and can overrun slightly within an operation; an expired pass does not commit strategy updates. The shared worker, standalone form and solver default use the same new cap. Old records restore as supplied evidence, retaining their original method identities.

Coverage diagnostics now name their basis. For a lazy tree, the reported ratio covers encountered histories only; it does not assert coverage of the unseen tree. UI text distinguishes that limitation. No ordinary-practice grading or general GTO certificate is enabled.

## Reproduction and mathematical checks

The minimized baseline command `node --import tsx scripts/texas-repair/repro.ts <fresh-output.json>` failed in 2.7 seconds: at 1,000 old sampled updates its OOP gain was 9.3615% of pot and exploitability 5.1323%. The repaired implementation passes the same diagnostic gate. Update units differ, so this is not an equal-work speed claim.

Independent [range-profile review](range-profile-math-review.md), [public-outcome review](public-outcome-math-review.md) and [LCFR review](lcfr-math-review.md) checked:

- Weighted showdown/card-removal operators against naive private-pair enumeration, maximum error 4.44e-16.
- Full-turn regret/own-reach averages against independent finite evaluation, maximum error 2.22e-16.
- All public proposal leaves in an authored imperfect-information tree, including zero-probability policies, maximum error 5.55e-17.
- Sparse/global discount clocks against dense recurrence, exact agreement; skipped rounds are not silently omitted.
- Abort paths with zero committed changes, cache bounds, zero-joint rejection and impossible-hand pruning.

The published Monte Carlo experiment uses node-count discount periods. This implementation's iteration-weighted sampled LCFR is algebraically checked; it is not described as an exact reproduction of that experimental schedule.

## Preflop references

The [development reference](preflop-reference.md) enumerated all 1,712,304 boards for AsAd versus QcQd. AA equity is 81.5470559%; for the legal short-stack fold/call root the fold EV is −1 and call EV is 4 × equity − 2. AA should call and QQ should fold.

After method selection, [two new matchups were independently frozen and enumerated](preflop-holdout-reference.md), again with 1,712,304 boards each:

| Exact matchup | First hand equity | First hand call EV | Correct short-stack decision |
| --- | ---: | ---: | --- |
| KdKh / JcJs | 80.8540423% | +1.23416169 | KK call; reversed JJ fold |
| AsQs / KhKc | 32.1206690% | −0.71517324 | AQ call; reversed KK call |

AQ's negative call EV still exceeds folding at −1. The two equity experiments derive eight button/orientation controls; they are not counted as eight independent matchups. Starting stacks stay [2,3], blinds 1/2. Uncommitted chips remain with their seat and are not refunded twice. These are independent preflop references, not TexasSolver outputs; its console cannot supply preflop solutions.

## Development results and resource controls

Previously exposed positions are development cases, not fresh acceptance data. On the formerly worst qualified-reference weighted flop, the new 60,000 cap run still hits its information-set limit and fails, with 15.8529% unilateral gain. At the new 250,000 default, the same seed has full declared-tree coverage, 0.20554% maximum unilateral gain and 0.10692% exploitability of pot, meeting the 1% per-player gate. The old default candidate had 15.5588% unilateral gain in this case. The cap change is essential here and is disclosed rather than attributed wholly to algorithmic speed.

On the ordinary-range turn development case, the repaired solver meets the gate with the old 60,000 cap: maximum gain 0.006536% of pot and exploitability 0.004320%. This provides a fixed-cap improvement as well. Raw development outcomes are under `output/texas-repair/development-v1/`.

## Frozen validation protocol

The new battery has 12 fresh matched heads-up postflop positions (three streets, two board families, asymmetric/symmetric mixed ranges), eight exact-reference preflop controls, and six ordinary/deeper preflop execution-only configurations across 2/6/9 players and chip EV/ICM.

The final seeds are 7951 and 13007. Baseline and repaired solvers both receive 5,000 ms, 100,000 maximum updates and 250,000 information sets, with balanced execution order. This is a matched-cap control; the historical published baseline used 60,000. Fixed-cap effects are separately shown in development. The paired measured plan is 80 slots; 12 additional candidate smoke slots carry no accuracy grade.

The postflop native references run 401 iterations with early accuracy stopping disabled, disabled suit isomorphism and complete future-street exports. Their dumped profiles must independently qualify at 0.1% of pot per-player gain; a native displayed convergence figure alone is insufficient. Candidate gates stay 1% of starting pot per player. Every failure, resource limit, mismatch and missing reference remains in the denominator.

The first repaired run is retained under `validation-results-v1`: its controller exited 0 and accounted for all 92 planned slots. It recorded baseline 23/32 passes and candidate 30/32 passes, with two draw-heavy flop failures near 2% pot unilateral gain. Sixteen preflop slots failed in the harness because orientation labels referred to different seats; none were accepted as correct comparisons. Reference lookup now requires exact public-position equality. The original nine-player execution range also had only 12 distinct cards and no legal nine-way deal. Those ungraded attempts remain preserved; final execution inputs use `22+,AKs,AQs`, whose support spans the deck.

The two failing flop results prompted an exact all-in equity cache. Its probabilities are independent of current strategy and opponent reach; terminal values multiply the current reach after lookup. [Independent kernel review](equity-kernel-review.md) checked 64 weighted rows, including ties, refunds and nonlinear ICM payoffs: maximum probability discrepancy 4.39e-14 and maximum value discrepancy 1.075e-12 prize units. Preflop bypasses this cache. Optional kernels are bounded at 32,000,000 bytes and count toward the 96 MiB persistent numeric budget. Construction admits at most five million private-pair/runout visits. A separate conservative ranking-work gate selects public chance sampling when full enumeration is too expensive. Object overhead, temporaries and the separately capped card cache are not all included in 96 MiB. Deadlines are checked periodically and are soft latency bounds; an interrupted target pass commits no strategy update.

After that optimization, `validation-v3` froze 12 new postflop games using queen-high dry and nine-high draw-heavy boards and seeds 7951/13007 before outcomes. Existing exact preflop matchups are repeated regression controls, not new equity experiments. Both engines receive the same 250,000 information-set cap, five-second budget and 100,000 maximum updates. The native reference completed all 12 exports, exit 0 in 150.328 seconds. All first-run artifacts remain unchanged.

Final protocol: `output/texas-repair/validation-v3/manifest.json`, SHA256 `21673b3a3ab86afed762ac310ab7991e82246dabf337fdaf87d619111f1dfd0f`. Final scope: `docs/validation/practice-candidate-scope-range-dcfr-2026-11-14-v2.json`, SHA256 `9f025d214a9b9de87558ddbe1c0518b4373511fd693eb53a636a76ee5f4357b2`. The controller runs frozen current and baseline source, writes to an isolated C: temporary directory and copies completed results back with hash verification. Final results: `output/texas-repair/validation-results-v2/`.

## Final accuracy results

The final controller completed all **92/92 slots**, exit 0 in **517.016 seconds**, with empty stderr and no source drift: 48 evaluated postflop runs, 32 evaluated preflop runs and 12 execution-only runs. No execution failures, missing references or mismatched trees were dropped.

| Measured finite-game group | Old engine passes | Repaired engine passes |
| --- | ---: | ---: |
| Flop, four games × two seeds | 6/8 | 6/8 |
| Turn, four games × two seeds | 6/8 | 8/8 |
| River, four games × two seeds | 8/8 | 8/8 |
| Preflop, eight controls × two seeds | 16/16 | 16/16 |
| All measured slots per engine | **36/40** | **38/40** |

The independent gate requires **each player's unilateral gain to be at most 1% of starting pot**. The repaired solver's maximum postflop gain was **1.265153%**, versus **1.822075%** for the old engine. Both repaired failures are the queen-dry asymmetric flop, at **1.048196%** for seed 7951 and **1.265153%** for seed 13007. The old engine passed that game's first seed, so the repair is not uniformly better. Across all 40 paired measurements, three failures became passes, one pass became a failure, one failed under both engines and 35 passed under both. These are two-seed finite-game observations, not population estimates.

Eight of the 12 native postflop profiles independently qualify under the stricter **0.1% pot** reference gate. Both solvers pass all **16/16** seeded postflop slots with qualified exports, as well as all 16 independent preflop controls. The four unqualified native games remain in the overall denominator; the independent best-response calculation still grades the candidate there. The two repaired failures therefore cannot be hidden by filtering to qualified TexasSolver references. Conversely, qualified-subset passes alone do not establish a repair advantage: the baseline also passes that subset.

All 12 deeper preflop execution runs completed 128 updates, covering 2/6/9 players and chip EV/ICM at two seeds. They carry **no accuracy grade**. The exact preflop controls cover narrow fold/call all-in games and do not validate 100-big-blind opening, 3-bet or multiway strategies.

See the [frozen protocol](../../../output/texas-repair/validation-v3/manifest.json), [complete results](../../../output/texas-repair/validation-results-v2/report.json), [per-slot CSV](../../../output/texas-repair/case-results.csv) and [artifact audit](../../../output/texas-repair/final-audit/audit.json). `output/texas-repair/case-results.csv` lists every slot, its grade, reference qualification, gain, traversal, stopping phase and coverage. Final report SHA256: `87cddee278e5fb312f08d0a41110b13ffa24caed17fbde24547e696c8426a69b`.

The final source was not changed after observing these outcomes. All original development failures, failed harness runs and earlier profiles remain preserved.

## Engineering verification

`npm run check` passed 64 test files / 435 tests, TypeScript and production build, exit 0. The existing large academy-chunk advisory remains. The six new module tests cover the actual complete-profile flop regression, independent preflop decisions, ordinary preflop public-action sampling, card-cache bounds, impossible joint ranges and bounded-resource behavior. Existing supplied-record compatibility, hidden-information isolation, off-menu wagers, tutorials, saved studies and historical samplers remain in the project check.

Final production headless browser verification passed **17/17 checks**, with no page errors and a fresh isolated profile. It exercised the actual compiled workers: all streets, weighted/reversed combos, facing bets, nine-player ICM execution, validation errors, cancellation/leaving, the five-second shared practice reply, paused save restoration, a full-chance shallow flop, an AQ-versus-KK preflop call, and English/Chinese layouts at 375/1366 pixels. It binds the compiled worker hashes and observes the new engine/revision in practice records. No visible browser, popup, narration or owner profile was used. These checks establish integration, not strategy accuracy.

Artifacts: `output/texas-repair/browser-qa-v4/result.json` and `npm-check-final.{stdout,stderr}.txt`. The preceding browser v2 run retained two selector failures: exact label matching did not include select-option text; the corrected harness uses the same partial label matching as its other checks. A v3 preparation attempt stopped on Windows text decoding before launching the browser. Both failed attempts are preserved; no production change was needed for them.

The final independent artifact audit checked **2,722,640 saved policy rows**, all 92 identities, source/reference hashes, normalization and numerical grades. Maximum frequency-sum error was 2.22e-16; preflop EV recomputation agreed exactly. Three saved-profile replays (flop, turn and river), including a retained failing flop, reproduced values and best responses exactly without calling the solver. Audit and replay receipts are under `output/texas-repair/final-audit/`.

`implementation.patch` there compares the eight repaired production files with the prior engine snapshot. The broader archive comparison also includes CSS omitted by the old snapshot; it must not be interpreted as CSS edits made by this repair. Supplemental tests, fixture, README and ADR are archived separately.

The [delivery receipt](../../../output/texas-repair/final-delivery-receipt.json) binds the final source, reports, tests, scoped patch and preserved comparison evidence by SHA256.

## Remaining evidence boundary

Restricted heads-up/preflop successes do not certify unrestricted no-limit wagering, full preflop strategy trees, multiway Nash equilibrium, multiplayer ICM/bounties or complete repeatedly resolved practice hands. All 64 ordinary-practice cells remain experimental, ungraded and unavailable for automatic numerical comparisons. The new scope manifest preserves prior candidate lineage.
