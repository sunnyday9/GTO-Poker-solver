# Independent finite-poker integration audit, V2

Date: 2026-11-16. Read-only source review and verification of existing report hashes/terminal receipts; no controls, training, benchmarks, or production execution were rerun. This note does not revise the preceding frozen foundation, own-reach, adapter-V1, or response-extraction audits.

**Conclusion:** the reviewed V2 integration preserves independent complete-policy population semantics and connects restricted population search to original finite-game unilateral responses. The added deadline guards close two demonstrated earlier holes. Remaining qualifications include caller-owned component-reader immutability, temporary unbounded root replay and cooperative rather than preemptive deadlines. The V2 final response-materialization deadline gap described below is closed by the separately reviewed V3 addendum; V2 bytes/results remain retained. None of these mechanical controls establishes poker strategy quality or grades any ordinary-practice category.

## Mathematical and information contract

For fixed component policies, the tensor entry at component tuple `c` is the original finite game's payoff `U_i(c)`. With independently drawn root components, the expected payoff is

`v_i(x) = sum_c U_i(c) product_j x_j(c_j)`.

The tensor loop selects one complete component per player, keeps that choice throughout the entire evaluation, and passes only the acting player's whitelisted own/public observation to that component. It does not resample a component at each decision or disclose opponents' component identities. The full physical root is compared before evaluation; the fixture determines the evaluated chance prior/objective. A component learned under another prior or objective remains a legal fixed policy, so requiring identical training provenance would not be part of this payoff identity. See [tensor qualification and enumeration](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-population-v2.ts:15>) and the previously audited [DTO/response adapter](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-poker-adapter.ts:16>).

The behavioral equivalent at an information set uses the posterior proportional to `x_i(c_i)` times that component's **own** action likelihood since the declared root. Chance and opponent actions do not enter this own-reach multiplier. This is the same structural recurrence as pinned OpenSpiel's [policy aggregation, own-reach initialization and normalization](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/policy_aggregator.py#L154-L165) and [recursive own-action reach updates](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/policy_aggregator.py#L209-L244). This source comparison supports the recurrence, not equality to OpenSpiel's epsilon-smoothed numerical fallback. The local zero-own-reach fallback remains explicit and was audited separately.

[IndependentPolicyReaderV2](<F:/poker gto solver/scripts/solver-accuracy-policy-population/mixture-reader-v2.ts:9>) now states the essential root condition: each player makes an independent private component draw **at the declared root**, for a complete continuation policy. Reusing unconditional preflop mixture weights at a later root while omitting pre-root own-action likelihood would describe a different distribution. Supporting a carried whole-hand component would require the correctly conditioned posterior and corresponding chance/root conditioning; the current helper does not assert that contract.

For a selected product mixture, write `B_i^P` for its best population-component response and `B_i` for its full original finite-game response. The algebra is

`B_i - v_i = (B_i^P - v_i) + (B_i - B_i^P)`.

The round obtains `B_i` by evaluating the behavioral mixture in the original finite oracle, rather than treating restricted grid success as a certificate; it also exports full extracted response policies for a later population expansion. The unrestricted response is still restricted to the **declared finite river action menu**, not arbitrary poker wagers or other streets. This matches the unilateral-gain definition underlying pinned OpenSpiel [NashConv](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/exploitability.py#L149-L191); its separately named [exploitability function explicitly restricts to two-player constant-sum games](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/exploitability.py#L109-L143).

The tensor baseline and behavioral baseline are compared to `1e-8 * max(1, abs(value))`, not proved equal by interval arithmetic. Decomposition uses the tensor baseline; `original.gains` uses the actual behavioral baseline. Acceptance must therefore retain all original per-player gains and declare numerical sensitivity, rather than equating tiny decomposition differences to a formal upper certificate. See [round integration](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-population-v2.ts:52>) and [gap arithmetic](<F:/poker gto solver/scripts/solver-accuracy-policy-population/meta.ts:40>).

No new estimator or actor-information defect was identified in this integration. This conclusion is conditional on the already audited trace/extractor contracts and immutable policy components; it is not independent validation of every underlying rule or settlement implementation.

## What the existing controls establish

All source hashes listed in the reviewed reports matched current files. Existing terminal receipts show: mixture-deadline V1 red `exitCode=1`, V2 green `0`; population-budget V1 red `1`, V2 green `0`; adapter V2, finite-response V2, finite-population V1/V2, typecheck V9/V10 all `0`. Historical red sources/results are retained.

The [mixture deadline control](<F:/poker gto solver/scripts/solver-accuracy-policy-population/check-mixture-deadline.ts:1>) injects a clock and makes a component callback cross the trace deadline. The old reader incorrectly returned; V2 rejects after the callback and preserves ordinary lookup when the clock is reset. [V2 checks](<F:/poker gto solver/scripts/solver-accuracy-policy-population/mixture-reader-v2.ts:33>) occur before and after every component callback and after own-reach calculation. This is a precise cooperative late-result rejection improvement; it cannot stop a callback while it is executing.

The [population budget control](<F:/poker gto solver/scripts/solver-accuracy-policy-population/check-population-budget.ts:1>) preserves a red for allowing a finite outer deadline with infinite inner oracle/trace deadlines. V2 [requireBudget](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-population-v2.ts:11>) rejects an inner deadline later than the outer deadline before component callbacks. [finiteBudgetContext](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-budget.ts:11>) installs one absolute deadline on the retained oracle and trace; earlier inner deadlines remain valid. The green also verifies shared deadlines and rejection of a callback overrun. It does not exercise every post-oracle packaging stage.

The V2 population replay compares tensor and behavioral payoffs for 2/3/4 players with 4/8/16 complete-policy tuples, respectively. Each of these has one private world. Its nine-player case has **one tuple and one world**, with 4,609 public nodes; this is a dimensional plumbing check, not a mixed nine-player hidden-world integration proof. The separately replayed extraction controls retain their weighted hidden-world/nonclairvoyant checks; these do not fill every joint combination of population size, player count and hidden worlds.

The exposed AA/QQ-versus-KK response-insertion trap correctly has singleton restricted gains zero but original gains `[1,0]`; inserting extracted responses yields four tuples and original gains `[0,0]`. This rejects the intended restricted-game false positive and proves a response can be passed back through the adapter. The example is a known elementary finite decision, not a fresh quality acceptance case or evidence that population iteration converges in multiplayer poker. The helper executes **one round** and returns candidate additions; there is no implemented convergence result in this control.

## Remaining concrete integration boundaries

1. **Component immutability is still a runner premise.** V2 copies/freezes IDs, root/player metadata and mixture weights, but deliberately retains the actual reader object references. The tensor and behavioral passes must use the same frozen policy bytes/behavior. A mutable reader can change between tensor cells, prior-action likelihood queries, selected-mixture evaluation or later rounds. No fingerprint enforcement was added here. The final payoff consistency check can catch some changes, but cannot certify every component's purity. The quality runner must bind and verify reader/checkpoint fingerprints, including before/after evaluation; this is an untouched integration requirement, not a newly observed privacy leak.

2. **Temporary root replay has a bounded cooperative exception.** `finiteBudgetContext` first calls `finiteTrace(game.fixture)`, and `qualified()` creates another such temporary trace to compare root scope. `finiteTrace` uses the trace's default infinite deadline, before the retained bounded trace is constructed or checked again. These temporary replays have default `maximumActions=512` and a history capacity, but do not themselves poll the outer deadline. The new guard therefore correctly binds the retained oracle/trace, not literally every temporary root operation. Expiry is detected on return to bounded stages. No strict wall-time/five-second claim follows.

3. **V2 round packaging has no final outer-deadline check.** After `game.evaluate`, [line 58 onward](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-population-v2.ts:58>) checks the deadline, then compares values, computes decomposition, serializes/hashes every response table and constructs response readers, and returns. Crossing the deadline during this materialization can still return an accepted V2 round. Large response tables make the stage material rather than just a final scalar operation. The minimized budget green checks callback expiry, not expiry here. A separately versioned future revision should check after packaging, with checks between responses if desired; no frozen source was edited for this audit. Existing numerical/mechanical conclusions are unaffected. This is a cooperative acceptance gap, not a claim that a final check would provide hard preemption.

4. **Cost and numerical limits remain explicit.** Each tensor cell calls an oracle that also computes full responses that the tensor discards. Product population growth, public-tree/world expansion, repeated own-history component reads and complete simplex-grid search are substantial costs. Profile/grid/row/depth/action/scalar counters are logical caps, not measured elapsed-time or peak-memory bounds. Finite floating arithmetic and tolerance checks remain different from rigorous intervals. A hard process cap and actual elapsed/memory reporting belong in the future quality runner; synchronous callbacks and JSON/hash operations cannot be asynchronously interrupted by these checks.

## Next verification required

Freeze a separate quality protocol before selecting examples or tuning population growth. Bind actual production-dispatch root-index/reference conformance, immutable component sources, declared-root mixture selection, all chance/range/menu/objective inputs, complete round/search/response budgets, tie-breaking and termination. Use fresh finite 3/4-player multi-component **multi-world** cases and assess every original unilateral gain, including failure/cap/deadline outcomes. A grid optimum or absence of a learned attack is insufficient. All prior accuracy failures and the still-ungraded 64 ordinary categories remain in scope; these exposed mechanics neither repair them nor narrow the broad goal.

TexasSolver remains a useful dense heads-up reference, not a multiplayer population convergence authority: its pinned [solver constructor fixes two players](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L26-L34). No two-player average-policy guarantee is transferred to this independent multiplayer population experiment.

## Reviewed-byte record

SHA-256 values below are from the read-only review. All paths are under `F:/poker gto solver/`.

| Source | SHA-256 |
| --- | --- |
| `scripts/solver-accuracy-policy-population/mixture-reader-v2.ts` | `9179791e8231b4c4e42718b0f5dad48d1d37cdfee9eb01e78a75fe748907ef20` |
| `scripts/solver-accuracy-policy-population/check-mixture-deadline.ts` | `09fb82ea44ab9ac7dca2a9edc515ae83b42ac5451aaf968c63711f473dab68d6` |
| retained `finite-population.ts` | `e4c4dd0d89540ebb0444f919bc12fe5f39c2c47fec6dae8593cacaf2688076f5` |
| `scripts/solver-accuracy-policy-population/finite-population-v2.ts` | `0791be115e4b800cafc156b6a70421980a52eaf59cfd9c8185118204988f567d` |
| `scripts/solver-accuracy-policy-population/finite-budget.ts` | `e0ac377a2fee3f5e174357fa4cb8f86dde3e96374a488454306806ef8d928463` |
| `scripts/solver-accuracy-policy-population/check-population-budget.ts` | `f4d157ebcb8634ea9b24d5b5429fd9f88b42103169322cd0b8f362b71b30f8d8` |
| `scripts/solver-accuracy-policy-population/check-finite-population-v2.ts` | `e08b2bf27d8e13894d1d908283488f5db4de47a5f96d9d6295be6065dcfe03d4` |

| Report (`output/solver-accuracy-policy-population/.../artifacts/report.json`) | SHA-256 |
| --- | --- |
| `mixture-deadline-green-v2` | `e82a40a5f2bcfbea955fee3fac33a80f93001fe5f37ff66b105d8fa09d223190` |
| `poker-adapter-controls-v2` | `b5e09eff22c4275c974090e7da15b33b01af75d970411122899871f422b8a693` |
| `finite-response-controls-v2` | `923a541a4da7ee59fa4908ab914734571312239a0fa4f43fc02cb7eff6d64336` |
| `finite-population-controls-v2` | `8d1d784acc0f1d87a6ded24fa205a1119c2b1777e4574ea13be855a511f56b63` |
| `population-budget-green-v2` | `1ecd80f26c63e7b34255be59767f90a193bf6ba752031c08816f17a6b93bf3ed` |

## Separately reviewed V3 packaging addendum — 2026-11-16

After the V2 finding above, new [finite-population-v3.ts](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-population-v3.ts:52>) was reviewed without editing or rerunning it. It retains the V2 mixture reader and valid-payoff formulas, introduces a round deadline checker, checks before and after each response-table serialization/hash/reader construction, and checks again before returning. This closes the specific acceptance gap when materialization crosses the declared deadline. It rejects after the synchronous operation completes; it does not interrupt serialization or constructor work. The bounded temporary-root replay qualification and immutable-component premise remain unchanged.

The new [packaging control](<F:/poker gto solver/scripts/solver-accuracy-policy-population/check-response-packaging.ts:1>) advances an injected clock to 101 at the actual response-row JSON serialization seam for a deadline-100 job. V2's retained red receipt exits 1 with the expected missing-exception assertion; V3's green exits 0 and observes exactly one serialized response before rejection. After restoring JSON serialization and resetting the clock, a normal V3 round completes with finite gains. The report calls this `laterLookupUnchanged`; the literal final assertion establishes successful finite output after reset, not byte-for-byte equality of every later policy lookup or result.

The existing full population-controls V3 replay and typecheck V11 receipts both exit 0. All source hashes in the new reports matched current files. No new poker-quality case was evaluated by this review, and no previous frozen source or report was replaced.

| New source/report | SHA-256 |
| --- | --- |
| `scripts/solver-accuracy-policy-population/finite-population-v3.ts` | `d734d498dcb8ccfb351a471c7a2e2c2e7c7204fe48c5f79dd1a7211155955fe0` |
| `scripts/solver-accuracy-policy-population/check-response-packaging.ts` | `adb8aa170c70ba853860f4ed95d37f7e809395fa91f97dca2cbaebef8f6700f7` |
| `output/solver-accuracy-policy-population/response-packaging-green-v3/artifacts/report.json` | `02089051842a20b0999fa8a9a99382269f048c24913ef46db3dfed78253ecdb1` |
| `output/solver-accuracy-policy-population/finite-population-controls-v3/artifacts/report.json` | `3ebe8bce502067361e58a25c2835bdad73e14bd8ae3ba59807abc59048ec9a96` |
