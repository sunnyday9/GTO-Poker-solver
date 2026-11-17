# Exact suit sharing: checked representation, incomplete broad continuation

Date: 2026-11-15. Status: **partial broad accuracy; isolated prototypes only**.

This investigation follows the rejected conditional-vector batching work. It tests whether exact suit equivalence can reduce the state-growth bottleneck without hand-strength buckets, hidden-information leakage or changes to legal wagers. Production remains v6 and ordinary practice remains experimental/ungraded. A checked representation does not imply that a five-second profile has converged.

## Primary sources and scope

[TexasSolver PCfrSolver at00f4f16](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) uses `color_iso_offset` and suit exchanges to reuse chance results. Its `findGameSpecificIsomorphisms` constructs board suit signatures, and its range-side loop contains an unfinished check. That implementation is not used as evidence that arbitrary weighted priors permit the same sharing. The code also remains explicitly heads-up. This prototype implements a separate exact common stabilizer for every configured range, including folded seats.

[Gilpin and Sandholm, Lossless abstraction of imperfect information games](https://www.cs.cmu.edu/~gilpin/papers/extensive.JACM.pdf), especially Theorem3.4, gives an equilibrium-preserving abstraction result under its ordered-game isomorphism conditions. It separates abstraction correctness from the algorithm used to find an equilibrium in the smaller game. This is theoretical context, not an assertion that the present implementation has fulfilled every condition of that paper or that multiplayer CFR converges to Nash.

The derivation below is a direct symmetry argument for the declared card game, with executable finite controls. It does not generalize to arbitrary suit-dependent payoff closures. All measured profiles use `compileGeneralPosition`'s built-in chip or exact-ICM valuation. The isolated scalar class is not a production interface for custom valuations.

## Checked input group

Enumerate the24 permutations of four suits. Keep a permutation only when:

1. It preserves the root public observation. The flop is an unordered three-card reveal; the turn and river keep their chronological positions.
2. For **each configured seat**, the permuted exact combo has precisely the same positive weight. All seats are checked, regardless of later eligibility or folding. There is no epsilon tolerance and no hand-class assumption.

The result is the common stabilizer of the actual declared root inputs. A weight change as small as JavaScript's representable `Number.EPSILON` restricts the group in the tests. A board with three distinct ranks in three distinct suits can leave only identity, while a monotone root flop leaves permutations of its three unused suits.

Policy keys choose the lexicographically smallest transformed tuple of own exact cards and **visible** public cards under this checked group. Actor and complete public action history remain in the key. Other seats' private cards and unrevealed public cards never choose the representative. If two complete current observations share a representative, the same global permutation maps their earlier observation prefixes, so reveal history is retained. Turn/river swapping is explicitly distinguished.

Under full `ALL` preflop support the group has24 elements, and the1326 root combos form169 classes:13pairs,78suited and78offsuit classes. These are exact suit orbits of this invariant input; the code does not impose them on suit-asymmetric ranges.

## Frozen-policy aggregation and best-response argument

Let G be the checked root group acting on complete physical deals, states and information sets. Suit permutation preserves rank comparisons, legal actions, betting histories, card-exclusion chance probabilities and built-in chip/ICM returns. Suppose the other players' policies, and the updating profile, are G-invariant.

For any information set I, transforming every complete physical world by g is a weight-preserving bijection. Consequently the expected counterfactual regret contribution R(gI) equals R(I). Own-reach average contributions have the same property. A shared row for orbit O receives the **sum** of the original physical information-set contributions:

`R_shared(O) = sum(I in O) R(I) = |O| R(I)`.

The same positive orbit scale applies to each action in that row. Regret matching and normalized own averages therefore preserve its normalized expected strategy. Orbit sizes may vary by own cards and public observation, so this is not a reason to multiply or divide every update by24. Physical-world sampling and its existing private/chance importance corrections remain unchanged; only the destination observation row changes. The scalar one-world traversal avoids the duplicate-row problem of the earlier vector prototype.

Against invariant opponent policies, the transformed conditional decision problems have identical action values. An information-respecting best response can choose the same maximizing action across each orbit, including arbitrary choices at unreachable sets. Thus an unrestricted physical-suit response and an orbit-consistent response have the same root value in the declared symmetric game. This is a property of the representation against invariant profiles, not a guarantee that the trained profile has small unilateral gain.

The invariant-opponent condition matters. A collision-dependent asymmetric-opponent control below loses0.0201167446chips of detectable unilateral gain when the responder is incorrectly forced to share suit rows. The real implementation shares every player's policy under a verified invariant game; it does not claim to preserve responses to arbitrary externally supplied asymmetric opponents or arbitrary posterior inputs.

## Executed checks

All evidence paths below are under `output/solver-accuracy-suits/`.

| Check | Result | Evidence |
| --- | --- | --- |
| Exact input group and orbit keys |1326root combos to169classes; expected board stabilizers24/6/1/6/6/2; another seat's tiny weight change reduces group to4; orbit equivalence and history/reveal checks pass | `group-check-v1/artifacts/report.json` |
| Identity profile | At512updates, all5exposed river/broad preflop controls match v6 trainer, traversal RNG, private sampler RNG, attempts and root policies bitwise | `profile-check-v1/artifacts/report.json` |
| Actual frozen full-action CFR |216complete physical worlds for each chip/ICM objective;72physical rows to24shared rows; exact aggregate difference0; expected3fold per-row scaling error at most1.23e-15 | `operator-check-v1/artifacts/report.json` |
| Independent finite river BR | Six invariant profiles, both chip/ICM, yield equal unrestricted and orbit-restricted gains and values | `br-check-v2/artifacts/report.json` |
| Asymmetric opponent negative control | OverlappingAKs priors create private-card collisions; wrong suit restriction misses0.0201167446chips of gain at seed2 | Same report |
| Real Hold'em equivariance |13authored3/6/9seat positions, including folded9seat context;416paired complete trajectories preserve legal actions, exact visible keys, settlements and built-in chip/ICM utility exactly | `equivariance-check-v1/artifacts/report.json` |
| Allocation optimization |10000representative/key comparisons across five root groups and5fixed512update profile controls match bitwise | `fast-check-v1/artifacts/report.json` |
| TypeScript | Active prototype sources and imported code pass | `typecheck-v2/receipt.json` |

The first BR checker retained a `values`/`value` assertion typo, although its independent gain comparison ran. The activev2 checker asserts the actual `value` field and adds a collision-dependent asymmetric witness. The earlier disjoint-rank fixture could not expose that particular asymmetry: hidden suits were independent across the three seats. Its failure to find a witness is retained in `br-check-v1`. The historicalv1 checker is excluded from active typechecking and preserved unchanged alongside the correctedv2 source.

The code-only graphify navigation graph covers25isolated solver files,284symbols and917edges. It omits symbols for `general-worker.ts`/`index.ts`, uses an older node-ID format and its bounded query output was truncated. It is partial navigation evidence; all implementation claims above were checked against actual source. No owner files were scanned.

## First five-second pilot

Frozen manifest SHA256 `dc2cba9924714701fed598a2cf896f3516ff70da371bb46db11c2f48f8490567`; results `development-results-v1/artifacts/report.json`. Each slot used a fresh hidden2GBNode process and identical5000ms/100000updates/250000information-set limits. All cases are exposed development; none are unseen acceptance. Broad preflop has **no accuracy grade**.

| Case | Method | Updates | Information sets | Root rows covered | Fresh final-policy decisions untrained |
| --- | --- | ---: | ---: | ---: | ---: |
|6seat20BB chip ALL |v6 |20532 |142309 |1326/1326 |82.9444% |
| Same |suit24 |18661 |102534 |1326/1326 |67.3406% |
|9seat100BB ICM ALL |v6 |11826 |121927 |1314/1326 |89.9504% |
| Same |suit24 |11256 |98938 |1260/1326 |81.8707% |

Fresh coverage uses512independent physical uniform ALL deals per profile with the existing independent-deal diagnostic, seed350123. Every sampled postflop decision in these four profiles remains untrained. Paths follow the final profile itself, so lower untrained-decision rates can also reflect different path choices; this is not an exploitability comparison. Complete root coverage is not sufficient continuation evidence.

The asymmetric weighted6seat river control has identity group: v6 maximum unilateral gain1.629457%rootpot and the copied profile1.301056%, both failing the1%gate in this timing run. Identity fixed-update behavior is identical; timed run differences do not establish a strategy improvement. The monotone3seat controls use group6 and reduce72rows to24: both methods pass their finite chip/ICM gates, retaining all outcomes. Candidate chip gain0.248297%rootpot versus v6's0.223117%; candidate ICM gain0.402236%totalpayout versus v6's0.193864%. There is no across-the-board measured gain improvement.

## Faster version and matched offline comparison

The fast version computes candidate tuples numerically and allocates only the winning representation. The group validation, representative, chance sampler, policies and trainer trajectories remain identical at fixed updates. It adds no new abstraction.

Protocol `fast-offline-development-v2` SHA256 `2943ac707c8dc893724fd45d3367287d0b43f0f70e805b29ea7d776a6f547f13` declares four5second slots and four60second offline slots, fresh hidden processes and512fresh final-policy trajectories each. Five-second limits remain100kupdates/250krows; offline limits are1Mupdates/1Mrows for **both methods**. No production default changes. Results are recorded separately in `fast-offline-results-v2`.

The first offline protocol-generation attempt referenced a nonexistent input path, so no solver ran from it; its failed hidden-command receipt remains in `fast-offline-results-v1`. V2 was frozen successfully before its solver outcomes. All8V2slots completed with child exit0; the4offline profiles were retained even when the information-set limit stopped training early.

| Case / budget | Method | Updates | Information sets | Actual stop | Fresh decisions untrained | Trained sampled postflop decisions |
| --- | --- | ---: | ---: | --- | ---: | ---: |
|6seat20BB chip /5s |v6 |20293 |140946 |5.008s time |82.9662% |0/288 |
| Same |fast suit24 |19757 |107794 |5.008s time |67.0208% |0/245 |
|9seat100BB ICM /5s |v6 |11912 |122794 |5.007s time |89.8678% |0/301 |
| Same |fast suit24 |12482 |108895 |5.008s time |80.9742% |0/317 |
|6seat20BB chip /60s,1Mrows |v6 |184032 |1000000 |41.616s resource |66.8573% |0/241 |
| Same |fast suit24 |261108 |936383 |60.009s time |46.1202% |0/317 |
|9seat100BB ICM /60s,1Mrows |v6 |114485 |1000000 |44.944s resource |80.4600% |0/311 |
| Same |fast suit24 |153433 |982491 |60.009s time |62.0887% |0/308 |

All4096fresh V2probe trajectories completed without truncation. Both five-second fast-suit profiles cover1326/1326root rows; the matched nine-seat baseline covers1324/1326in this run. All offline profiles cover1326/1326. Nevertheless none of the2328sampled postflop decisions in these eight probes was trained. The fast six-seat offline profile had411/512paths reaching an untrained continuation, and the fast nine-seat offline profile511/512; paths ending entirely in trained preflop decisions do not demonstrate postflop coverage.

This is positive resource/coverage evidence: suit sharing postpones the1Mrow limit and reduces observed preflop fallback. It is negative evidence for treating representation sharing or a larger budget as a sufficient continuation repair. Timing and changing self-play paths prevent interpreting these fallback percentages as matched exploitability estimates. No preflop equilibrium/accuracy grade is attached to any of these rows.

## Adoption boundary

Production adoption requires more than these representation checks. The original broad scope still includes hidden/weighted ranges, realistic prefixes and stack scales, independently measured gains, fresh unseen acceptance, actual compiled worker behavior and coherent whole-hand re-solving. The prior v6 failed cases remain failures. All64ordinarypractice categories remain experimental/ungraded.

Exact suit sharing does not make enough fresh postflop continuation states trainable in these matched offline probes. Another canonicalization or batch sweep cannot substitute for a separately validated continuation model. Preserve the useful exact representation prototype, but do not adopt or relabel ordinary practice as validated based on these metrics. A future approximation must state its abstraction/payoff scope and be measured with information-respecting attacks; an attack supplies a lower bound, not an equilibrium upper bound. No multiplayer convergence theorem or complete broad verification is claimed.
