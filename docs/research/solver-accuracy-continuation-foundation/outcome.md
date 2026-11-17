# Broad continuation failures and the next rules boundary

2026-11-15. Status: partial; broad goal active. Production remains general-range-dcfr-v8 / shared-general-profile-v8. Neither prototype is adopted. All64ordinary-practice categories remain ungraded and the live five-second default is unchanged.

This turn made progress through a current-source reproduction, two complete learned-policy prototypes, six frozen broad-range evaluations, independent raw-statistics/replay checks, and a new independently corroborated action-tree discrepancy. It does not verify broad GTO accuracy. All process handles are terminal; no external blocker remains.

## Reproduction and hypotheses

Actualv8 cold five-second reproduction covers1326/1326root combos but0/876six-player and0/1307nine-player postflop probes. The red command is `node --import tsx scripts/solver-accuracy-continuation-foundation/reproduce.ts NEW_OUTPUT`; `reproduction-v1` exits1 as intended. Probe failure is a coverage symptom, not itself an accuracy result.

We tested whether exact-card sparsity needs a learned continuation prior, whether these frozen probes are merely off-policy, and whether residual strategic errors remain despite a complete policy lookup. Previous narrow river matrices were not retuned or reused as fresh acceptance.

## Isolated attempted repairs

`FeatureBlueprint` uses the same declared wager tree, actual chance sampling, terminal chip/ICM utility and positive-support outcome operator. It shares regret/average rows through coarse actor-only preflop strength and visible-street made-hand/draw/texture signals. Keys retain earlier abstract street signals, actor, complete public betting history and legal actions. These are intentionally approximate observations, not an equity oracle or exact private-card information.

`PriorProfile` spends the first1000ms of the same5000ms budget on that blueprint, freezes it, then uses `.99*learned_average + .01*uniform` as positive initial behavior for exact-cardv8training. Missing exact averages explicitly use the frozen blueprint. Exact local coverage, trained abstract coverage and uniform fallback remain separate. Total update ceilings remain100000; no legal re-raise is removed.

This is simple initial-policy/fallback injection, not Brown/Sandholm's regret-state warm-start construction or Deep CFR. The [primary-source audit](primary-sources.md) explains why none of their two-player guarantees transfers to this multiplayer/ICM experiment. [TexasSolver's pinned traversal](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) remains the heads-up structural reference, not a multiplayer continuation oracle.

Mechanics checks cover actor-only access, card/flop order and suit invariance, remembered earlier signals/reveal order, positive initial probabilities, frozen-blueprint identity after exact training, and exhaustive paired-rollout expectations including early termination. Isolated TypeScript checks pass. Production files are unchanged.

## Original declared-game attack protocol

`development-v1/manifest.json`, SHA256 `3eb94ff1e49d93ad488ee80ddc4540cbc3c52f44df6ca8caf13a754978ca3886`, freezes source, cases, seeds, gates, sample counts and the comparison family before outcomes. Six fresh hidden processes runv8/feature/prior on two exposed authored broad positions:

- Six-player20BBchip root, unequal2000/2100/2200stacks,50/100blinds, ante10, all private rangesALL, unopened preflop.
- Nine-player100BBICM root, unequal10000/10100/10200stacks,50/100blinds, ante10, public prefix`r:250 r:700 r:1600`, all conditional private rangesALL, total payouts28500.

These are declared public study roots; the latter's earlier actions stay fixed. They are not unseen case acceptance or a claim about the likelihood of those ranges after typical human four-betting.

Each frozen learned profile is evaluated on8192held-out independent crypto-random card decks and action tapes, with all future runouts and the complete declared action tree. Every player is tested against two fixed unilateral policies: fold whenever facing a bet (check otherwise), or always check/call. Other players retain the frozen profile. Common tapes couple baseline/deviation payoffs while rows remain independent; no samples are discarded. All six children exit0 in175.375seconds total. Resource guards are2GB,180seconds and256evaluation decisions; exceeding a guard fails the whole slot rather than assigning a payoff or passing it.

The90predeclared gain comparisons use both-tail Bonferroni allocation, family alpha.05, and empirical Bernstein sample variance with denominator n−1 and paired payoff range width2R. R is total initial chips or top payout. The gate remains1%root pot or1%total payouts. Independent Python recomputation from every saved payoff matches JS means/variances/radii and verifies sample utility conservation/range bounds. The final analysis additionally expands intervals for numerical sensitivity using a loose global integer-chip decision boundT+5N, rather than treating the256resource guard as a game limit. These remain **nominal** statistical bounds under frozen-profile/IID arithmetic assumptions, not a formal floating-point/ICM certificate. See [the bound's primary source](https://arxiv.org/pdf/0907.3740) and the audit notes.

| Position / policy | Highest point gain | Lower bound after sensitivity | Gate |
| --- | ---: | ---: | ---: |
| Six-player chip / v8 |184.079474%pot|88.302873%pot|1%pot|
| Six-player chip / feature |157.830752%pot|60.865555%pot|1%pot|
| Six-player chip / frozen prior |167.977702%pot|72.746385%pot|1%pot|
| Nine-player ICM / v8 |5.316788%total payouts|4.719304%|1%|
| Nine-player ICM / feature |3.717934%total payouts|3.173402%|1%|
| Nine-player ICM / frozen prior |4.835181%total payouts|4.245665%|1%|

Each row reports the responder/deviation with the largest lower bound at that profile. These are profitable-deviation lower bounds, not exact best responses or exploitability values. No accuracy pass is inferred from an undetected deviation. Apparent improvements between point estimates are not a separately established between-method confidence result. Every profile still fails clearly; both attempted repairs are rejected.

Six zero-training replays reconstruct the authored diagnostic checkpoints and reproduce all payoff bytes for the first256held-out rows per profile. Fingerprints match before/after evaluation; these research checkpoint files do not establish a new product checkpoint contract.

## What actually failed to transfer

Every postflop decision reached by all six final-profile self-play evaluations used uniform fallback:4686/4202/4603six-player decisions and4416/5203/4665nine-player decisions forv8/feature/prior respectively. Thus the coverage problem is present on these fresh on-policy paths as well as the frozen passive/uniform probes. It is not explained away by the probes alone.

The feature-only profiles did learn postflop averages: six-player838flop/139turn/28river rows; nine-player393/54/9. However, none of the frozen postflop probes even matched an allocated `(actor, exact public history)` prefix. Fixed-count retraining matches both saved timed trainers bitwise;974and1012captured training-observation lookups match their rows, with no action mismatch. This rules out a simple training/lookup serialization defect in those controls. Coarsening only cards while retaining every public betting history did not supply useful cross-history continuations. More time or a more expressive/private feature alone cannot be presumed sufficient. A generalized public-context policy/value foundation, with original-game error checks, remains needed; no new prototype of that kind is adopted here.

## Independent rules discrepancy retained

Sixteen actual held-out baseline/deviation traces were replayed against pinned PokerKit0.7.7. Twelve match actor, wagers, sampled integer raise boundaries, pot eligibility, ranking and settlement. Four six-player traces disagree at a no-contestable-increment raise, before settlement comparison. All eight sampled nine-player traces match. This sample audit does not independently validate every payoff or ICM arithmetic, and the four mismatches cannot be excluded to claim a qualified whole-game poker reference.

The minimal deterministic repro takes0.328seconds and exits1: `noncontestable-repro.ts`. Actor5 can pay2190, but the current bet is2090 and every other live player's round capacity is at most2090. Localv8offers`r:2190`; PokerKit offers no raise. Calling and making that excess wager followed by passive responses produce identical stacks after refunds, but distinct public histories. [Pinned TexasSolver/PokerKit and primary rules research](noncontestable-raise-boundary.md) supports eliminating a distinct noncontestable aggressive action, while qualifying physical overage-declaration legality. This is not a general effective-stack cap or raise-count limit: one extra contestable chip must retain raising.

The proposed additional public guard is that some other nonfolded player has`roundBet+remaining > currentBet`, alongside existing reopening/actor-capacity rules. Production is intentionally unchanged in this sealed experiment. A versioned change must preserve old action trees, saved studies/checkpoints, practice restores and likelihood histories; equal fixed-passive settlement does not make old observations equivalent. The concrete next ticket is `.scratch/solver-accuracy-continuation-foundation/issues/01-noncontestable-raises.md`. An initial exporter assumed an unplayed root and stopped on the nine-player authored prefix; v2includes and verifies that prefix. Both attempts and all oracle mismatches remain preserved.

## Continuing broad objective

The immediate next step is the qualified canonical betting-rule repair with old-tree lineage, followed by refreshed strategy attacks under the new tree. Broad continuation/public-context learning remains a separate unresolved requirement. Retain all-street, weighted hidden-range, position, stack/ante, off-menu action, chip/prize, stronger offline-budget, fresh acceptance and coherent repeated-resolution obligations in `.scratch/solver-accuracy-broad/spec.md`. These one-root frozen-profile attacks do not evaluate the policy produced by independently re-solving after every real action.

Parent production receipt SHA256 `96f05a72c20f597394eb7b49cecbfdd82ccc2324bfc35cd0afe5867d5fca6410`; all437parent source files match. Final receipt audits the old artifact chain and this source/protocol. No owner histories/jobs/caches, visible apps, project dependencies, Git, ordinary grading or default budgets changed. Historical graphs/caches are unchanged; navigation used a fresh mutable temporary copy with explicit partial/old/truncated limits. Both rejected prototypes remain clearly isolated research files.

Evidence: `output/solver-accuracy-continuation-foundation/analysis-v1/report.json`, `sharing-diagnosis-v1/`, `replay-v1/`, `rules-replay-v1/`, `noncontestable-red-v1/`, and final `progress-receipt-v1.json`.
