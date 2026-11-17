# Independent legal preflop controls — 2026-11-13

Status: exact equity enumeration completed; this is an independent preflop measurement reference, not a production solver change or general preflop accuracy claim. No vendor/production ranking or strategy code was imported. All work ran in the background without GUI, owner data or existing benchmark mutation.

## Exact legal root and payoff accounting

Use heads-up stacks `[2,3]`, button/small blind seat 0, small blind 1, big blind 2, no ante, no board and no prior voluntary actions. After posting, seat 0 has one chip behind and faces one more chip to call; seat 1 has one uncommitted chip behind. Seat 0's legal choices are **fold or call**. Raising is unavailable because seat 0 cannot pay more than the call. Calling makes seat 0 all-in, matches two chips per player and ends betting. Five community cards are then dealt.

| Outcome | Final stacks | Net payoff from original `[2,3]` |
| --- | --- | --- |
| Seat 0 folds | `[1,4]` | `[-1,+1]` |
| Seat 0 calls and wins | `[4,1]` | `[+2,-2]` |
| Seat 0 calls and loses | `[0,5]` | `[-2,+2]` |
| Called pot ties | `[2,3]` | `[0,0]` |

The big blind retains its one **uncommitted** chip. No committed chips are unmatched after the call, so the unmatched-contribution refund is zero. Adding another one-chip refund would violate total-stack conservation (five chips).

For seat 0's showdown equity `q = P(win) + P(tie)/2`, `EV(fold)=-1` and `EV(call)=4q-2`. Therefore call is better above **25% equity**, fold below 25%, and both are indifferent at exactly 25%. This derives from literal settlement, independently of CFR or production transitions.

## Full-deck exact result

The declared private hands are `AsAd` versus `QcQd`, both with weight 1. All **C(48,5)=1,712,304** unordered five-card boards were enumerated with equal probability; no samples, board pruning or suit isomorphism were used. Ordered street deals would multiply every unordered board's weight equally by 120 and give the same result because no betting decisions remain.

| Count / value | Result |
| --- | ---: |
| AsAd wins | 1,392,614 |
| QcQd wins | 312,251 |
| Ties | 7,439 |
| AsAd equity | 2,792,667 / 3,424,608 = **0.8154705589661649** |
| QcQd equity | **0.18452944103383506** |
| AsAd seat-0 call EV | **+1.2618822358646598 chips** |
| QcQd seat-0 call EV, hands reversed | **-1.2618822358646598 chips** |

Thus the exact control strategy calls with AsAd and folds with QcQd in the two separately declared singleton-range roots. AsAd's avoidable loss from folding with probability `p` is `p * 2.2618822358646598` chips. Reversed QcQd's avoidable loss from calling with probability `p` is `p * 0.2618822358646598` chips. The big blind has no remaining decision, so its unilateral gain is zero. This gives a direct full-profile error measure for these very small legal preflop games.

## Reproduction, independence and execution bounds

Artifacts live under `output/texas-repair/preflop-reference/`:

- `input.json` declares exact cards, range weights, stacks and 120-second bound.
- Original `rank_reference.py` ranks seven cards directly using rank counts and suit/straight bit masks. It imports only Python standard-library modules.
- `rank-vectors.ts` uses the existing **independent** `scripts/independent-evaluation/river-reference.ts::rankSeven`, which enumerates all 21 five-card subsets, to create 1,000 deterministic seven-card vectors. The Python implementation matched all 1,000 plus four literal wheel/full-house/third-pair/flush controls with zero mismatches. The two implementations share neither category-selection implementation nor production code; a 1,000-vector agreement is a conformance check, not exhaustive proof of ranking correctness.
- `freeze.json` binds source, inputs, ranking controls, Python identity and runner before the first equity result. `run_reference.py` starts the exact enumeration with `CREATE_NO_WINDOW`, below-normal priority, null stdin and an outer 120-second deadline. The child also has a 115-second internal cutoff, preserving partial counts as a resource exit if needed.
- `equity-result.json`, raw stdout/stderr and `receipt.json` retain the completed native exit 0, no source drift, empty stderr and approximately **38.766 seconds** of enumeration.
- `expected-controls.json` supplies both action distributions, exact-derived action values, literal settlement vectors and the equity-result identity for use by tests.

Source SHA256: `58fa02ebb44526c4b6cf5d6288c29d0ef1b17b32d86dc4e02ad0d1a9e29c840b`.
Frozen manifest SHA256: `079086a0e92951ee74e506eb8500866cebc89521b99a88d139c00419a0c191fd`.
Equity result SHA256: `23e525f8e001a3f688cba034e84623c26d088bda9a27a5a283b9a99cc41fc140`.

To reproduce without overwriting evidence, copy the original sources/inputs into a new versioned artifact directory, regenerate/validate the vectors and run `python run_reference.py`. The current runner refuses to overwrite an existing freeze/result.

## DCFR and TexasSolver primary-source boundary

[Brown and Sandholm's DCFR paper](https://arxiv.org/html/1809.04040v3) defines positive/negative regret discount exponents and average-strategy discounting, recommending `(alpha,beta,gamma)=(3/2,0,2)` in its principal experiments. Negative exponent zero produces a constant factor one half; it must not be confused with exponent one half. Its equilibrium bound applies to the specified weighted-average algorithm in two-player zero-sum games. The paper discusses sampled variants separately, so replacing a sampled engine's constants does not automatically inherit its full-tree theorem.

The pinned TexasSolver [header](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/include/trainable/DiscountedCfrTrainable.h#L16-L19) uses alpha 1.5, a negative-regret **factor** .5, gamma 2 and theta .9. Its [update implementation](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/trainable/DiscountedCfrTrainable.cpp#L75-L109) multiplies accumulated strategy by theta and adds a separately weighted current strategy. That is not simply the paper's accumulated-average discount recurrence. An original repair should state its actual update/averaging contract and validate it independently, rather than copying constants and calling the methods identical.

The inspected TexasSolver [console parser](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/tools/CommandLineTool.cpp#L102-L112) accepts only three-/four-/five-card boards. Consequently the exact legal preflop controls above are independently generated references, **not TexasSolver preflop outputs**.

These controls validate preflop legality, blind accounting, card removal, full-deck equity, a fold/call threshold and a narrow strategic decision. They do not establish ordinary-depth preflop range equilibrium, later-street strategic continuation, active multiplayer or ICM accuracy.
