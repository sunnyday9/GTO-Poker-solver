# Practice policy diagnosis: terminal-root sampling variance

Date: 2026-11-13. Development evidence only. All ordinary-practice support remains experimental/ungraded. No owner histories, caches, existing jobs, desktop/browser surfaces or held-out policy outcomes were used. Shipped defaults remain 32 updates / 1,000 ms.

## Reproduction established before source hypotheses

The existing development fixture `developmentPosition` in `scripts/independent-profile-evaluation/fixtures.ts` was frozen without changes. It has heads-up stacks3, chip EV, turn board2c5d8hJs, public singleton ranges AdAh versus KdKh, one chip behind and all44 compatible rivers. The separately implemented reference supplies all180 information sets and independent chip accounting; contestant correctness replay passed.

Command:

```powershell
node --max-old-space-size=512 --import tsx output/ordinary-strategy-rea/policy-diagnosis/repro.ts
```

Observed seed1009 actual default profile: value [2.1945787936127377,-2.1945787936127377]; unilateral gains [0.07277019676547392,0.2876650131156453] chips, normalized [1.8192549191%,7.1916253279%] against starting-pot4. Both exceed the pre-existing1% per-player gate. 180 queries, approximately1.95s. Native exit2 is an intentional red gate; PowerShell tool wrapper reported exit1. The first invocation had a harness-relative import error; correcting `../../../../scripts` to `../../../scripts` resolved it before policy diagnosis. It was not a production failure.

The smallest useful witness removes all future chance and continuation: river2c5d8hJs2d, actor1 holding KdKh against declared singleton AdAh, facing the opponent's final1-chip bet. The public prefix is preserved in `minimal-red.json`. Folding retains1 chip: hand-start utility-2. Calling loses the initial3 chips: utility-3. These action values follow directly from integer-chip accounting, independently of either solver.

```powershell
node --max-old-space-size=512 --import tsx output/ordinary-strategy-rea/policy-diagnosis/minimal.ts
```

Twice before changes, seed64361/cursor8 returned call0.08117655093657936, hence exact avoidable loss0.08117655093657916 chips, above0.04 (1% of development starting pot). Both calls completed32 private updates with64 total root visits. Each CLI invocation takes under a second after startup. The later permanent public regression reproduces this exact query and went red before implementation.

## Hypotheses and separating probes

Ranked hypotheses were sent to the coordinating agent before the probes:

1. Common sunk-loss utility produces excessive outcome-sampling variance at the final choice. Prediction: translating both utilities by the same constant changes the low-budget error despite leaving the exact best action unchanged.
2. Restored public training dilutes private adaptation. Prediction: starting the private response with empty nodes reduces the error.
3. Continuation fallback or abstract information sets cause the error. Prediction: the error disappears after continuation is removed.

Results preserved in `hypothesis-probes.json`: baseline loss0.08117655; adding2 to both terminal utilities produces loss0.015625; removing restored private nodes worsens loss to0.17205957. Both combined give0.015625. The minimal witness already has no continuation, so hypothesis3 is falsified for this failure. Hypothesis1 is confirmed as the immediate variance source. The centering probe is diagnostic only; no utility translation was shipped.

Mechanism: on a root with equal policies, sampling fold utility-2 yields estimated action values[-4,0] and sampled value-2. The sampled regret increment is[-2,+2], temporarily favoring the unobserved dominated call. The expectation is valid but unnecessarily noisy for a fully terminal choice. Exactly integrating these two action values instead gives value-2.5 and regret increments[+0.5,-0.5] for the same sampled private-card deal.

## Implemented bounded repair

`OutcomeCfr.episode` gains a default-false fifth argument, `integrateTerminalRoot`. `MultiStreetDecisionSolver` forwards an optional flag. Only practice public training and private response opt in. Ordinary saved-study/session solves and their checkpoints retain their existing default behavior.

For an enabled root, construct each legal child once. If every child is terminal, compute all target-player terminal utilities, their current-policy expectation, and the exact action regret differences. Otherwise reuse the selected constructed child and continue the original sampled traversal. Internal nodes always retain the original outcome-sampling estimator. This preserves uncapped legal raising and does not add frequency rules, impose raise caps, increase step/time defaults, or reuse hidden worlds.

Weighting is unchanged: root own reach, opponent reach and sampled-prefix probability are all1. Regret additions therefore equal `chanceImportance * (utility[action] - policyValue)`, and average-strategy additions equal `chanceImportance * policy[action]`. The existing chance/joint-range/group importance supplied by the caller is retained. Only the final action choice is integrated; private-card/chance deals remain sampled. Keeping the optimization at the root avoids any new internal-prefix reach estimator or action-tree expansion. All action utilities, expectation, regret deltas and average deltas are checked for finite values before any episode deltas commit. A regression confirms an invalid terminal utility leaves an already initialized trainer checkpoint unchanged.

The broader prototype that integrated every terminal frontier is preserved and rejected: on the original development seed it moved gains to[0.2686903236,0.1352990312], increasing their sum relative to baseline. Its exact source and raw result are `outcome-cfr-rejected-all-frontiers.ts` and `rejected-all-terminal-frontiers.json`. The accepted root-only prototype is `outcome-cfr-root-candidate.ts`; `root-terminal-comparison.json` retains its original paired result. No failed development result was removed.

## Frozen development measurement

`development-paired-manifest.json` was written before its paired measurements. It pins the unchanged development fixture, candidate source hash,20 minimal seeds64361+i*7919, five complete-profile seeds[1009,8928,16847,24766,32685], the existing32/1000 budgets and existing1% threshold. The paired run is development diagnosis, not a new held-out claim. Raw records for every query are retained.

| Measurement | Baseline | Repaired production |
| --- | --- | --- |
| Minimal exact-action losses above0.04 | 10/20 | 0/20 |
| Mean minimal avoidable loss, chips | 0.1705282334352628 | 0.0078125 |
| Seed1009 player0 gain, chips | 0.07277019676547392 | 0.036941914074818616 |
| Seed1009 player1 gain, chips | 0.2876650131156453 | 0.28409973196825766 |
| Complete-profile seeds passing both player gates | 0/5 | 0/5 |

Every player's measured gain decreased in each of the five paired development profiles. Actual repaired production output matches the isolated narrow prototype. This is a local terminal-action improvement; the complete development profiles still fail their gate. No confidence interval, ordinary-support validation, broad equilibrium or new support claim follows from these development measurements.

Actual repaired verification command (native exit0):

```powershell
node --max-old-space-size=512 --import tsx output/ordinary-strategy-rea/policy-diagnosis/verify-production.ts
```

Raw production result: `production-development-result.json`; original paired raw: `development-paired-results.json`.

## Regression and evidence package

`tests/practice-terminal-root.test.ts` uses the public `computePolicy` interface for the actual development-derived decision, default32/1000, legal action set, independent exact loss threshold,32passes/64rootVisits and unchanged unmeasured quality. Additional public trainer tests check common-utility-offset invariance under explicit opt-in and nonfinite-return rejection without committing deltas. The new file failed all3tests before implementation; actual practice loss was0.08117655. It passes after the repair.

Focused command, native exit0,5files/42tests PASS:

```powershell
node node_modules/vitest/vitest.mjs run tests/practice-terminal-root.test.ts tests/practice-policy-repair.test.ts tests/session-solver.test.ts tests/training-checkpoints.test.ts tests/independent-profile-evaluation.test.ts
```

Observed duration26.56s. These include generic sampler behavior and checkpoint continuation regressions. Project TypeScript check `node node_modules/typescript/bin/tsc --noEmit` also passed with native exit0 before the final provenance-label-only edit. Full final integration/build and independent Standards/Spec reviews are coordinated separately by the parent agent; no claim of their completion is made here.

Immutable original source snapshots and hashes: `output/ordinary-strategy-rea/policy-diagnosis/baseline/` and `source-baseline.json`. Immutable implementation snapshots/hashes before the final provenance label: `after/` and `after-receipt.json`. Final v3 snapshots/hashes: `after-v3/` and `after-v3-receipt.json`; final review diff: `implementation-v3.diff`. Returned practice policy revision is `public-belief-terminal-root-v3`; the parent separately preserves acceptance of old v2 records and freezes the new experimental scope. Numerical paired output predates only this final record-label edit, so its distributions/gains match the implementation while its raw record labels correctly retain the earlier v2 value. Four changed/new implementation files are `src/solver/outcome-cfr.ts`, `src/solver/session-solver.ts`, `src/practice/policy.ts`, and `tests/practice-terminal-root.test.ts`. The before snapshots predate source hypotheses. Debug code remains under the ignored diagnosis folder; production contains no logging or monkey patches.

No new held-out outcomes were queried. The original54-position/928-slot aggregate and its failed/resource/missing-reference rows remain untouched. The independently frozen support matrix is not modified by this patch. Human pilot22 remains separate. All64ordinary-practice cells remain experimental, ungraded and unavailable for numerical strategy comparisons until the required independent references and quality gates actually pass.

