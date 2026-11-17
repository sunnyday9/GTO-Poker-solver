# Variance reduction: verified mechanics, unresolved broad accuracy

Production remains **general-range-dcfr-v9 / shared-general-profile-v9**, with the5000msdefault and all64ordinary-practice categories ungraded. This stage implements and tests research candidates; none is adopted. The broad goal remains active. The main finding is that unbiased variance reduction and saved traversal work do not resolve the current strategy failures.

The [diagnosis](diagnosis.md) connects the source comparison to the remaining problems: sparse exact histories, sampled-update noise and lossy continuation sharing. [Pinned TexasSolver](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) is a heads-up action/range traversal reference, not a multiplayer/ICM strategy oracle. The [primary-method reading](../solver-accuracy-public-context/next-methods.md) motivates control variates without importing a multiplayer or imperfect-recall Nash theorem.

## What was implemented and checked

The isolated operator reads past committed state/action baselines, corrects sampled child estimates with positive proposals, and retains the original world/prefix/tail importance and own-reach averages. It uses actual terminal utilities. Numeric, baseline and traversal-RNG state commit after validation. A literal zero-baseline branch preserves the old arithmetic.

Checks include54exhaustively enumerated expected-update controls,128zero-baseline numeric/RNG equivalence episodes, rollback failures and atomic baseline restore. An oracle baseline reduces variance20.527351to0in its finite fixture. A separate past-learned baseline preserves expected regrets/averages over18fresh enumerated trajectories and reduces its own fixture variance58.035735to25.902580. These are scoped estimator controls, not poker-quality results.

Chip-only target-fold integration stops a target's training tail when its return is already fixed under a public no-refund sufficient condition. An optional known fold-action baseline uses the same guard. The real game and evaluation retain every legal action and terminal settlement; ICM never shortcuts. Checks cover24expected-update combinations,246nodes/142terminals in complete small river trees,178fold-value checks,120randomized hands and a custom unmatched-dead-post case that must decline the shortcut. Disabled exact/context paths and ICM flags reproduce reference numeric state at128completed updates. Two enabled candidates reproduce identical checkpoints/RNG on duplicated512-update training runs.

The integer-ticket weighted sampler independently chooses private hands and rejects whole colliding worlds, then samples uniform runouts. Exact finite multiplicities qualify its conditional law. The evaluator matches old uniform/all-one-ticket payoff bytes, reproduces an independently calculated weighted passive value and rejects mismatched range laws. Sixteen pretraining traces match pinned PokerKit rules/settlement. These sampled traces do not independently certify every later rollout or all integer wagers.

## Learned critics were not consistently useful

All four frozen probe protocols retain six own-card strata and raw estimator doubles. The first three measure root-value variance; a separate fresh-seed fourth probe measures the full root action-regret variance trace and maximum coordinate variance. Independent Python recomputation matches846scalar moment checks over24probe strata.

| Fixed-policy diagnostic | Observed result |
| --- | --- |
| Acting/updater learned critics, six-player action-regret trace | Ratios0.891755to1.168792against zero baseline |
| Acting/updater learned critics, nine-player ICM action-regret trace | Ratios0.923950to1.079051 |
| Updater critic, nine-player root-value variance | Up to3.334084times zero baseline; this is not regret variance |
| Known fold baseline, six-player action-regret trace | Ratios0.981124to0.995331in the three measured strata |
| Chip-fold tail integration, six-player traversed transitions | Ratios0.825334to0.842391; these are work counts, not runtime speedups |
| ICM fold paths | Pointwise unchanged in the disabled-path probes |

These are empirical ratios from1024samples per holding, without formal variance confidence intervals. Learned-past correctness does not imply a predictive poker critic. Negative results remain in the decision; no general variance improvement is claimed.

## Full frozen quality comparison

The557-source protocol freezes40slots, all methods, budgets, seeds, card/action tapes and comparison families before quality outcomes. Each profile uses8192held-out rows and four fixed unilateral policies for every player. New candidates train with5000msor60000msceilings and a250,000-row limit. Exposed-root v9/context references are explicitly restored historical profiles, not fresh timing replications. All six methods train cold on the new four-player weighted turn root.

That turn root has stacks1800/2000/2200/2400,15antes, boardKd8h5c2s, public raise/call/check prefixes, root pot1260and1128positive board-compatible combinations per player. Its frozen sampler accepted8192worlds in14,020proposals, retaining the5828conditional blocker rejections as generation accounting; no evaluation rows were discarded.

| Separately frozen family | Planned/measured profiles | Independently recomputed comparisons | Demonstrated failures | Unresolved |
| --- | ---: | ---: | ---: | ---: |
| Exposed development roots | 28/28 | 624/624 | 20 | 8 |
| Fresh weighted turn | 12/12 | 192/192 | 8 | 4 |

All40children completed evaluation without execution failures. Ten profiles retain an internal training row-limit stop, including historical references; those profiles are still evaluated and counted. Across the two budgets,18of20five-second profiles and10of20offline profiles demonstrate a failure. The remaining12profiles are unresolved; **zero profiles receive an accuracy pass**.

The [complete matrix](../../../output/solver-accuracy-variance-baselines/quality-summary-v1/report.md) preserves every method/root/budget result. For example, on the fresh weighted turn the five-second context-cut and context-fold-baseline candidates have lower bounds9.322565%and3.873666%of the root pot, while the unchanged context reference is unresolved. Exact candidates still fail at both budgets. This prevents treating the optimization as a general quality improvement. Between-method differences are descriptive, not separately tested significance claims.

Each family has nominal alpha.05with its predeclared both-tail allocation. Independent Python recomputes raw paired means, unbiased variances and empirical Bernstein radii, checks utility conservation/range bounds, and expands intervals using the inherited conservative global-depth numerical sensitivity allowance. The gate is1%of root pot or total payouts. There is no across-all-experiments95%claim, exact best-response bound or formal floating-point/ICM certificate. The large preflop intervals expose limited power. An unresolved row may include a positive gain below the gate or insufficient precision; it never establishes equilibrium.

## A concrete allocation bottleneck

The independent checkpoint-density audit describes all40profiles. The historical six-player v9five-second profile allocates141,100rows;114,049(80.8285%)have never received an updater step. Its1,326root holdings receive only2or3update visits each. The row-limited offline profile has249,997rows,201,216(80.4874%)never updated, and only4or5root update visits per holding. The two offline exact-fold candidates still have roughly75%never-updated rows at the cap, with6or7root visits per holding.

This identifies substantial allocation without learned numeric state and supports the sparse-training diagnosis. It does not establish a causal runtime speedup or prove that deleting empty allocations improves strategy. A separately versioned deferred-allocation prototype needs fixed-count numeric/RNG equivalence, action-consistency/resource controls and fresh quality acceptance.

## Reproduction, preservation and next frontier

Lookup-only uncached replay reconstructs every measured saved profile, checks weight fingerprints before/after and compares the first256held-out payoff rows byte-for-byte. It makes no training calls. The independent raw-statistics, density and replay reports are recorded in the final stage receipt. Research TypeScript checks pass. Production software evidence is inherited only where source/compiled-asset hashes still match; a new product build or worker-quality pass is not claimed.

The closure receipt audits all527parent sources, the535/539/543/545/557-source freezes, their inputs and copied weights, the prior20,174artifact entries, compiled assets and20installed oracle source files. It carries the explicit historical CONTEXT.md path resolution. All initial failed attempts remain: the intentional red oracle test, the TS7022annotation failure and the strict positive/negative-zero fold assertion, together with their pre-fix snapshots. No owner histories, strategy caches, visible apps, project dependencies or Git initialization are used.

Continue with [conditional unilateral responders and actual re-solving](../../../.scratch/solver-accuracy-variance-baselines/issues/01-learned-responses-and-resolving.md), plus the newly identified [unused-row allocation prototype](../../../.scratch/solver-accuracy-variance-baselines/issues/02-unused-row-allocation.md). The parent offline nine-player ICM and four-player flop context profiles remain exposed targets; surviving the fixed-policy gate does not make them equilibria. Response training must be separate from fresh final evaluation, and absent attacks remain unresolved. Preserve arbitrary legal re-raises, per-action recalculation, tutorials, EN/zh, saves, old checkpoints and the unchanged broad acceptance scope.
