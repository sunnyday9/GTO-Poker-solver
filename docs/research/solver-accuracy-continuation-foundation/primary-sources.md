# Continuation foundation: primary-source audit

2026-11-15. Research only. Production remains v8 and broad accuracy remains unverified. This note distinguishes valid implementation/evaluation claims from conclusions the cited sources do not support.

## Paired deviation confidence bounds

[Maurer and Pontil (2009), Theorem4 and Corollary5, p2](https://arxiv.org/pdf/0907.3740) give an empirical Bernstein bound and finite-family union bound. For fixed paired deviation gains D in[-R,R], n>=2, mean m and unbiased sample variance s² (denominator n-1), let M be the predeclared comparisons, alpha the family error, and L=ln(2M/alpha). Negating observations yields the simultaneous one-sided lower bound:

`max(-R, m - sqrt(2*s²*L/n) - 14*R*L/(3*(n-1)))`.

The range width is2R. For both tails simultaneously use L=ln(4M/alpha). Shared tapes across comparisons permit the union bound; each comparison still needs independent identically distributed rows. Freeze profiles, sample counts and the comparison family before examining evaluation outcomes. Adaptive stopping or later choices need another valid construction. Crypto tapes support sampling, not policy quality. Profiles must be independent of evaluation rows.

A positive lower bound concerns only that deviation, hence lower-bounds best-response gain. No detected deviation is **indeterminate**, not a pass. Never condition on successful rows by discarding failures/timeouts. Conservatively account for material numerical/sampling quantization error separately.

## Positive initial policy is not the published warm start

[Brown and Sandholm (2016), introduction and warm-start construction](https://www.cs.cmu.edu/~sandholm/warmStart.aaai16.withAppendixAndTypoFix.pdf) explicitly study two-player zero-sum perfect-recall games. Their method constructs compatible substitute regret and average-strategy state, subject to regret bounds, using a traversal. Merely selecting a nonuniform action distribution when an exact row has no positive regret does not perform that construction. Nor does reading a coarse policy when an exact average is absent.

`PriorProfile` should therefore be described as a frozen learned positive initial policy and explicit fallback, not a theorem-backed warm start or imported training checkpoint. Its `.99*policy + .01*uniform` smoothing supplies positive support but proves no strategic accuracy. The two-player theorem does not extend automatically to this multiplayer chip/ICM experiment.

## Legal generalization versus equilibrium evidence

Local source inspection: `features.ts` reads own cards and visible board only. It retains preflop features and each revealed street's prefix features; `featureKey` also includes actor, complete public action history and legal action IDs. Within a fixed public study, this defines an information-consistent behavioral policy in the original game. It deliberately discards distinctions between private cards/boards; it is not exact private-card information.

Remembering earlier abstract signals avoids an obvious form of forgetting within that abstraction. This observation is not a formal proof that every desired abstraction property holds, that original information sets are preserved, or that regret minimization in the reduced representation yields small original-game gains. Validate hidden-card invariance, past-signal retention, action consistency and lifting directly. Distinguish exact local-average coverage, trained abstract coverage and uniform fallback; a defined lookup is not an accuracy certificate.

`PriorProfile` now calls `freeze()`, which blocks further blueprint `step()` updates. Its trainer remains publicly mutable: retain checkpoint equality/hash checks before and after exact training and evaluation to substantiate “frozen.” A readonly object reference alone does not freeze weights.

## Relevant alternatives and TexasSolver boundary

[Deep CFR (Brown et al.,2019), introduction and algorithm](https://proceedings.mlr.press/v97/brown19b/brown19b.pdf) approximates full-game counterfactual advantages with neural networks and separately learns an average strategy. Its equilibrium analysis is for two-player zero-sum games. A fixed handcrafted feature bucket table is a different representation and does not inherit Deep CFR's approximation bounds or empirical results. The paper motivates testing generalization error; it does not validate this prototype.

[TexasSolver PCfrSolver at00f4f16](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) fixes `player_number=2` and uses `oppo=1-player`. `actionUtility` evaluates child actions over private combos, accumulates the strategy-weighted updater value and derives regret from each action's value relative to that value. This is a useful action/range traversal reference. It supplies no multiplayer/ICM continuation oracle or proof for the feature blueprint.

No mathematical blocker was found to a predeclared, frozen-profile, lower-bound-only evaluation with these boundaries. Scope-matching original-game response evidence and coherent repeated-resolution evaluation remain required before broad verification.
