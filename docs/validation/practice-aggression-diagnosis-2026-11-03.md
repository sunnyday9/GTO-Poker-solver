# Practice AI aggression diagnosis — 2026-11-03

## Conclusion

Confirmed a structural mismatch between the game the practice AI optimizes and the game played by the controller. With `raiseCap:1`, the acting player can raise but its simulated opponents cannot re-raise on that street. At the next real decision, a new solve resets the relative cap and permits another raise. This directly explains how a succession of bots can produce 3-bet/4-bet/5-bet exchanges that none of their individual solves anticipated. Additional confirmed limitations are uniform opponent-range resets, minimal training/continuation coverage and fixed-acting-hand conditional opponent training. This is an unvalidated practice policy architecture, not demonstrated full-table GTO.

No production policy, saved practice session, training checkpoint or UI was changed during this diagnosis. The requested investigation does not silently substitute a new heuristic strategy or resume native Nexus benchmarking.

## Reproduction and evidence

Local authored fixtures only; no owner histories or hidden cards were inspected. Default six-seat setup: 2,000 chips per player, SB25/BB50, ante5, button0. Seeded deal17, policy seed91. Public prefix seat3 opens to125 (2.5 BB); for the 4-bet scenario seat4 raises to400 (8 BB). The query's acting cards are set to the declared test combo. Use `output/practice-diagnosis/` for scripts and raw JSON. Timing is diagnostic, not a performance guarantee.

`npx tsx output/practice-diagnosis/repro.ts` fails deterministically on a specific assertion, not a generic error:

```text
root history: [3:r:125]
root actions: fold, call, r:200, r:303, r:480, r:1995
after hypothetical root r:200:
  legal opponent actions: fold, call, r:275, r:515, r:830, r:1995
  simulated opponent actions: fold, call
AssertionError: AI evaluates its 3-bet with opponent 4-bets removed
```

This deliberately failing diagnostic is outside the normal test suite. It remains red because this investigation did not repair the architecture.

`npx tsx output/practice-diagnosis/probe.ts` ran 16 fixed-budget chip-EV samples: two public prefixes × two acting hands × four seeds, using 32 passes and an extended deadline to keep the update count deterministic. It also ran a bounded iteration/cap sensitivity probe. Raw output: `probe.json`.

| Acting hand | Facing open: mean 3-bet probability | Facing 3-bet: mean 4-bet probability |
| --- | ---: | ---: |
| 7c2d | 66.9803% | 57.0482% |
| AsAh | 74.3627% | 84.3845% |

Across these four groups, mean evaluated untrained-continuation rates were 98.7–100%. This metric concerns held-out action-EV evaluation states, not a measured percentage of training updates or all possible game states.

The actual UI default is ICM. `npx tsx output/practice-diagnosis/default-mode.ts` therefore also used the public `computePolicy` defaults (32 passes, nominal one-second deadline), default payouts, 7c2d and the same four seeds. All eight calls completed 32 passes. Raw output: `default-mode.json`.

| ICM fixture | Mean raise probability | Seed range | Evaluated continuation fallback |
| --- | ---: | ---: | ---: |
| Facing open | 23.3488% | 2.6986–52.9890% | 99.0–100% |
| Facing 3-bet | 13.1138% | 2.0833–27.1109% | 98.1–100% |

The chip-EV and ICM results must not be conflated. These tiny authored samples establish problematic behavior and seed sensitivity; they do not estimate population-wide 3-bet rates, provide reference GTO frequencies or quantify each cause's contribution independently.

## Ranked causes and hypothesis checks

### 1. One-sided response tree and repeated re-solving — confirmed

`src/practice/policy.ts:28` supplies `raiseCap:1`. In `src/solver/session-solver.ts:54`, the cap for the current street equals the root's existing aggression count plus that setting. Raising consumes the entire extra allowance; all later same-street raises are removed. This is not a poker rule. `src/practice/session.ts:30` configures the played game with `maxAggressions:null`, and its controller accepts legal raises. `src/ui/PracticeWorkspace.tsx:80` requests a fresh query for the next actor.

Prediction: admitting additional raises changes the policy, especially small raises that previously avoided retaliation. In the fixed 7c2d, seed1, 128-pass chip-EV fixture, changing only the simulated raise cap gave:

| Cap | Total root raise probability | Root all-in probability |
| --- | ---: | ---: |
| 1 | 78.9580% | 27.9805% |
| 2 | 40.1076% | 0.1302% |
| 3 | 57.6822% | 0.2926% |

This demonstrates material sensitivity, not monotonic convergence or proof that cap2 is correct. Other limitations remain, with 95–97% evaluated continuation fallback. Raising the cap alone is not a validated fix.

### 2. Earlier raises never tighten opponent ranges — confirmed by data flow

`computePolicy` creates `initialPriors(...)` on every invocation (`policy.ts:20`), fixes only the current actor's combo (`:22`), and never propagates ranges through the public action prefix. `initialPriors` is uniform across all 1,326 combos before card compatibility filtering (`session-solver.ts:32`). The opener and 3-bettor therefore enter a later solve with random compatible hands rather than action-conditioned raising ranges. Public history still changes pot, action order, legal moves and information keys; it does not change those range weights. This removes a central source of evidence about range strength. Full-session review has a separate `propagateRanges` path, which this practice adapter does not use.

### 3. Very small training budget and action-count bias — confirmed; causal share unmeasured

The worker calls `computePolicy(event.data)` with defaults (`src/practice/policy-worker.ts`). Training allows at most32 passes,12,000 information sets, nominal one second; evaluation uses two samples per action. In a six-active-player fixture,32 passes produce192 episodes but only32 root updates for the acting player. Other episodes update other target players.

`OutcomeCfr.policy` (`src/solver/outcome-cfr.ts:32`) returns uniform probabilities for missing nodes or zero accumulated weights. In the reproduced root, four raise sizes compete with one fold and one call, so uniform per-action initialization is **66.6667% aggregate raising**, including16.6667% all-in. This is not a hand-strength or strategic prior. The one-pass probe reproduced exactly that distribution. At32 passes, the seed1 7c2d raise probability was82.2701%, with99.0196% evaluated continuation fallback. At128 passes it remained78.9580%. More iterations alone did not remove the behavior in this bounded check. An exploratory512-pass call hit the existing information-set budget; it was not included as a completed result.

### 4. Conditional opponent training — confirmed model limitation

Every simulated deal fixes the acting player's actual test hand, while the trainer updates opponent strategies as well. Those opponents therefore train against a degenerate actor range, not the actor's plausible full range. Independent re-solving for every acting hand does not produce one coherent shared full-table strategy. This is statistical conditioning inside the model; it is not access to the real opponents' hidden cards or future runout. The existing practice policy audit already documents this limitation.

### 5. Wrong action sampling or presentation — no evidence found in inspected path

`policy.ts:33–35` samples the actual average-policy distribution using `Random.choose`. The UI commits that returned action rather than choosing maximum action EV. Raise-to amounts and chips paid are separately reconstructed by `presentAction`; the targeted presentation tests pass. The reproduction inspects raw action IDs and distributions, so its aggression does not depend on labels. This is a narrower finding than proving every presentation and RNG path correct.

## Checks and repair direction

`npx vitest run tests/practice.test.ts tests/practice-presentation.test.ts tests/session-solver.test.ts`: **24 tests across3 files passed**. Existing tests check legality, accounting, isolation and mechanics; they do not enforce strategically appropriate preflop ranges or coherent continuation trees. Passing them is compatible with the confirmed policy defect.

Repair priorities: first represent credible re-raise responses in a consistent betting tree across actors; then carry action-conditioned range beliefs, using a shared range/policy model rather than fixing a hand and retraining informed opponents; then improve training reuse, coverage and sizing abstraction. Confirm correctness with small deterministic strategic games before expanding compute. Do not impose an arbitrary global 3-bet cap or silently replace the trainer with a guessed preflop chart. Existing saved policies remain supplied historical evidence, not corrected strategies.

The structural findings are established from current source and bounded local probes. Realistic MTT frequencies and overall equilibrium accuracy remain unmeasured; no claim of commercial solver parity is made.
