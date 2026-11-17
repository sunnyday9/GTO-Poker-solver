# Independent range-vector mathematical review — 2026-11-13

Status: terminal arithmetic, chance construction, sparse-clock correction and transactional update checks passed the bounded controls below. Two initially found issues were repaired during review; a newly confirmed zero-joint-range validation defect was reported separately and remained open at this report's first write. This is mathematical/measurement review, not a GTO quality certificate. No production, test or historical benchmark file was edited by the reviewer.

## Terminal card removal and payoffs

For target cards `a,b`, compatible opponent mass is `total - mass[a] - mass[b] + sameComboMass`. The identical combo must be added back once because it was subtracted twice. Below-rank mass needs no same-combo correction: the identical combo cannot rank strictly below itself. At-most rank mass does require the correction; their difference supplies tied mass. The target-1 payoff order correctly reverses the target-0 win/loss ordering. Fold payoffs use compatible total mass and ignore hand strength.

An independent naive opponent-pair enumeration checked **40 weighted terminal hand rows**, both targets, folds/showdowns, exact-combo overlap and partial-card collisions. It used the pre-existing independent 21-subset `rankSeven` and literal centered chip settlement rather than the production rank or vector subtraction. Maximum error was **4.440892098500626e-16**. Artifact: `output/texas-repair/review/vector-review.{ts,json}` with native exit-zero receipt and logs. That initial check bound range source `989631ede90a991d209eb45ef93c2bc89385d50e734630c9977d97ea5fb25974`; subsequent reviewed changes concern cache bounding and DCFR clock, not the terminal subtraction formula.

## Chance and information boundaries

Full postflop enumeration uses `52 - publicBoardLength - 4`: 45 then 44 cards for each compatible private deal. Public loops can contain more candidate cards because private hands are vectorized; own/opponent board-valid masks remove the impossible candidates. Counterfactual regrets receive public-prefix chance weight once. Values average at chance nodes; child information-set deltas are separately multiplied by their prefix chance, rather than multiplying a parent regret twice.

The fallback samples a complete public runout from cards outside the already revealed board, independently of either player's private hand. It then removes all private-card collisions, including in folded branches. For `b` known public cards and `k=5-b` future cards, every compatible private deal has the same ratio between this proposal and its legal full-runout measure: `(48-b)_k / (52-b)_k`. Thus the regret estimator has a common positive scaling factor, not hand-dependent selection caused by observing a sampled opponent's cards. At a fixed public information set the own-hand averaging acceptance probability is also constant across iterations/compatible hands. This reasoning relies on applying the full-runout validity filter consistently to **every** action, including fold; relaxing that filter only on folds would bias decisions.

Policy observations remain actual visible board plus full public betting history and the queried own cards. The sampled future board does not enter pre-reveal policy keys. Full-chance forecasting counts board combinations valid for an own hand and selects the traversal by public structure/resource estimates, not by actual hidden cards.

These properties support the estimator design. They do not turn the [published full-tree two-player DCFR result](https://arxiv.org/html/1809.04040v3) into a proof of this finite-budget sampled implementation, nor extend it to multiplayer equilibrium.

A further isolated full-chance turn control checked the **first complete OOP range update** against a literal uniform profile. For each of four weighted OOP combos, the independent finite evaluator enumerated all remaining-deck runouts and both forced root actions, with compatible-opponent mass restored before comparison. The vector's root regrets after the first DCFR discount and own-reach average sums matched within **2.220446049250313e-16**. This checks chance weighting, opponent card removal, root utility and averaging together, rather than checking terminal subtraction alone. Artifacts: `output/texas-repair/review/turn-regret-review.{ts,json}`, native exit 0 and no drift. The harness isolates target 1/round 1 by advancing only the pass clock on a fresh, untrained instance; it is a unit update check, not a trained accuracy outcome.

## Sparse discount clock and aborted passes

The first sampled version discounted a table only on visits and omitted intervening global rounds. The repaired version records `lastRound=L` and, before the new round `T` increment, applies all missed positive-regret factors through `T-1`, negative factor `.5^(T-L-1)`, and accumulated-average factor `(L/T)^2`. The latter telescopes the per-round `((t-1)/t)^2` recurrence. It then adds the current regret increment and discounts according to the **new** sign. Skipped positive/negative decay does not change regret-matching action ratios before the next increment because all positive entries in a hand share a factor and negative entries remain outside the positive support.

The independent sparse-clock control injected increments only in rounds 1 and 5 and compared the actual commit path against a literal dense five-round recurrence. It exercised both positive-to-negative and negative-to-positive crossings. Regret arrays and average sums matched **exactly**, maximum error 0. The final expected arrays were regrets `[-0.12463934870110166,0.12621131665700722]` and sums `[0.12400000000000001,0.916]`.

Injected resource exhaustion and post-traversal deadline expiry each left **zero committed passes, table visits, lastRound, regrets and sums**. Allocation of empty tables/layouts and derived policy buffers can survive an aborted traversal; this is strategic-update atomicity, not full object-map rollback. Artifact: `output/texas-repair/review/vector-clock-cache.{ts,json}`, source `484c4ac99681e84b95284e933820682bd53f674137327550a0d8e6009ecc07f9`, native exit 0 and no drift during the control.

## Cache/resource correction and latency limit

The initial public-runout layout map was not bounded by the information-set cap: a legal preflop all-in root could keep six root information sets while creating one layout per new board. A 200-pass control confirmed 201 layouts with no growth in root information sets. The repaired cache uses typed rank-order arrays, an **8,192-entry / 16 MiB accounted-layout cap**, and eviction. A real narrow-range preflop run of **10,000 passes** finished in about **303 ms**, held one information set, and stopped at exactly 8,192 cached layouts. Its 2,244,608 accounted bytes matched the sum of entry sizes and stayed below the byte cap. This exercised the entry cap; it did not separately stress the byte cap with huge ranges.

Persistent regret/average/policy buffers have their separate 96 MiB numeric limit. Layout byte accounting includes typed arrays plus a fixed per-entry allowance, not an exact measurement of all JavaScript heap overhead. Temporary recursion/delta storage is also separate. The cache correction prevents the demonstrated unbounded accumulation; it should not be described as an exact total-process heap cap.

Deadline checks remain coarse (every 128 traversal checks, with ranking/sorting work between checks). A final pre-commit clock check prevents expired traversals from committing strategy updates, but a hard wall-clock latency ceiling is not established for very broad ranges. This is a remaining operational limit rather than a demonstrated payoff/BR error.

## Confirmed zero-joint-range defect

At source `484c4ac99681e84b95284e933820682bd53f674137327550a0d8e6009ecc07f9` and general-solver `85b8d270aa7dc82bddcea253581c0d1f07c122fe7b97315f096c93bdac3267b7`, a river request with board `5d8cJh4s9d`, stacks `[3,3]`, SB1/BB2, button0 and both exact ranges `AsAd` was accepted. No legal private deal exists, but four passes produced a covered `trained-average` `[.5,.5]`, root coverage 1 and update-budget completion. Zero compatible terminal mass made regrets zero while own-reach averages still accumulated.

The solve should reject zero joint range mass before presenting a strategy. An individually board-compatible range is insufficient. Artifact `output/texas-repair/review/zero-joint-repro.{ts,json}` retains the original accepted outcome and source hashes. This issue was reported to the implementer before fresh accuracy validation; a later fix needs a separately saved rejection result rather than overwriting the reproduction.

The legitimate matched-game mathematics reviewed here remains separate from this invalid-input defect, and from subsequent measured strategy quality on frozen unseen positions.
