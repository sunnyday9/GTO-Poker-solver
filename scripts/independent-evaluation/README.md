Independent river evaluation (ticket 13)
========================================

From the repository root, run separately:

```powershell
node --max-old-space-size=512 --import tsx scripts/independent-evaluation/run.ts --prepare
node --max-old-space-size=512 --import tsx scripts/independent-evaluation/run.ts --smoke
node --max-old-space-size=512 --import tsx scripts/independent-evaluation/run.ts --full
```

Preparation registers exact fixture, enumerated reference and source hashes before candidate evaluation. The CLI refuses changed pins. Repreparation archives the preceding manifest and reports under `output/fresh-user-repairs/independent-river/history/<manifest-hash>/`. Reports retain every required case, including errors and budget exits. Preparation is bounded structurally to 4,096 public nodes and 300,000 world/tree nodes; use the declared 512 MiB heap command. Smoke has a two-minute total budget, full has 60 minutes total and each case 60 seconds. All evaluations are deterministic and exhaustive; the sampled-comparison seed/CI requirements do not apply.

`contract.ts`, `exact.ts` and `river-reference.ts` have no production imports. They separately implement five-card-subset hand ranking, weighted compatible deals, river betting, integer-chip settlement, frozen-policy value and information-set best responses. `exact.ts` requires complete policies and perfect recall, evaluates counterfactual zero-reach paths, and reports half the sum of unilateral gains for two players. The 1e-9-chip accounting tolerance and 0.5%-of-initial-pot exploitability threshold are pinned. Unmatched raises are refunded; tied odd chips go clockwise from the button. The centered utility is final stack minus starting stack minus half the initial pot.

Only `contestant.ts` imports the shipped and immutable baseline river engines. It exports the public training checkpoint's average policy at every public node, including the production uniform fallback when average sums are zero. That fallback is part of the contestant policy and is counted explicitly; it is never used to fill missing reference policies. It checks the independently generated actor/action tree and every joint-world terminal against the contestant, then submits the contestant's claimed root values to independent accounting. Analytical singleton reference policies have separately worked literal values; enumerated cases supply a complete game/evaluator rather than an external equilibrium policy. Literal matching-pennies controls detect an exploitable policy, a wrong value, a mismatched reference, a partial reference and unknown baselines.

The four analytical and four enumerated held-out positions are distinct from development. They cover weighted ranges, blockers, ties/odd chips, pure choices, mixed private-type decisions, zero-reach continuations and asymmetric stacks. A preliminary smoke and original pins remain archived: a blocker fixture initially had only one compatible deal and was expanded during reference preparation to three, before the final pinned run. No solver implementation, thresholds or compute settings were tuned.

The full run uses an explicitly declared **10,000-update evaluation budget**. It does not measure the product's 3,000-update quick-river profile, 32-update practice policy or default practice opponents. Both frozen baseline and candidate river engines are evaluated; their unchanged implementation produces identical results. This is the river-engine comparison for ticket 13, not the default-practice baseline required by later evaluation tickets.

Review corrected the asymmetric analytical case's identifier from `analytical-ip-nuts-asymmetric` to `analytical-oop-nuts-asymmetric`: player 1 is the known winner and acts first with button 0. This was a metadata-only correction; the game input, analytical values, policy, evaluator, thresholds and budgets are unchanged. The prior manifest/reports remain in history, and corrected metadata was pinned before rerunning.

The 22-combo class case remains small support. Ordinary broad-range river play, unrestricted betting, earlier streets, multiway play, ICM and bounty strategy remain **unvalidated**. Reports set `strategyGradingSupported: false`; passing the eight restricted gates does not resolve the overall R3 requirement or establish full-game poker accuracy. These scripts are opt-in and are never run by app startup or the normal unit-test command.
