# Sampled LCFR weighting review — 2026-11-13

Status: the inspected sampled LCFR recurrence, its sparse-table catch-up and the unchanged public-proposal importance estimator passed independent arithmetic controls. Exact full-chance traversal retains its separately checked DCFR recurrence. No remaining confirmed mathematical defect was found within the validated GeneralSolver input contract. This is not a finite-budget equilibrium or broad preflop accuracy certificate.

Reviewed source identities:

- `src/solver/range-profile.ts`: `58ff0a3c241bccc37b9e306378a9166e0d1b45adc7c21521105e15500dc8789a`.
- `src/solver/general-solver.ts`: `9d48c0c0b1c50b7412de797b58ecd28751f452a2b8167eca617b8be05cd47b43`.

## Dense and sparse recurrence

For sampled target-player round `T`, the implementation uses the same factor `T/(T+1)` for positive and negative accumulated regrets after adding the new raw estimate. If `d_t` is that estimate, induction gives

```text
R_T = (R_(T-1) + d_T) * T/(T+1)
    = sum(t*d_t, t=1..T) / (T+1).
```

The common positive denominator cancels in regret matching, so this is linearly weighted cumulative regret, retaining weighted negative evidence. If a table was last visited at round `L`, omitted zero-increment rounds multiply its stored regret by `(L+1)/T` before the new increment. Both signs use that same factor. This is the exact telescoping product of the missed discounts.

For average-strategy increment `s_t`, the implementation has

```text
S_T = S_(T-1) * (T-1)/T + s_T
    = sum(t*s_t, t=1..T) / T.
```

Therefore a table skipped since `L` needs carry factor `L/T`, exactly as implemented. Its normalization produces the linearly weighted own-reach average. The different common scalar denominators of regret and strategy sums do not change their respective normalized policies.

Independent controls injected nonzero updates only in rounds 1 and 5, with zero updates in all intervening rounds. **Sampled public-chance LCFR**, **sampled public-action LCFR** and **exact full-chance DCFR** were each compared against a separate literal dense recurrence. All regret/sum arrays matched exactly, maximum error **0**. LCFR's final arrays were regrets `[-0.33333333333333337,0]`, sums `[0.22,0.98]`. Full-chance DCFR retained its prior distinct expected arrays. Artifacts: `output/texas-repair/review/lcfr-clock-review.{ts,json}`, stdout/stderr and native exit-zero receipt; no source drift.

## Primary-paper relationship

[Brown and Sandholm, section “Discounted Monte Carlo CFR”](https://arxiv.org/html/1809.04040v3), describes linear discounting in sampled CFR using periods of **10^7 nodes touched**, discounting both cumulative regrets and average-strategy contributions. The current implementation uses deterministic target-player **rounds** as its clock. Its algebra is iteration-weighted LCFR applied to sampled estimates; it is not a literal reproduction of that node-period experiment, nor an empirical reproduction of the paper's performance results. The paper treats sampling separately from its full-tree DCFR bounds. The parameter and averaging contracts must remain explicit in engine documentation.

The paper was read successfully earlier in this research. Two fresh web refresh attempts during this final check failed with connection errors; the relationship above uses that previously retrieved primary text, not a new availability claim.

## Importance, inputs and coverage

The exact five-leaf public-proposal expectation test was rerun on these source hashes, both target players and both positive/zero-probability policy variants. Raw values, regret increments and average increments still matched independent full recursion within **5.551115123125783e-17**. Thus changing the weighting clock did not introduce a second proposal correction. Artifacts: `output/texas-repair/review/public-outcome-expectation-lcfr.*`, native exit 0, no drift.

Actual GeneralSolver zero-joint rejection and pruning also passed again. The direct range constructor now rejects zero/nonfinite weights, closing the zero-weight filler caveat. A direct zero-weight control passed in the new clock harness. The ordinary-depth lazy preflop route reports `coverageBasis: encountered-public-tree`, distinguishing allocated/encountered coverage from a complete declared-tree denominator. It no longer presents an unknown infinite denominator as measured 100% fallback.

## Acceptance boundary

The LCFR choice followed an observed noisy preflop development control, so that control remains development evidence. It must not be counted as an unseen strategy-quality test. Freeze the new source and method identities before fresh held-out evaluations; retain all prior candidates and failures. Exact preflop equity controls test legality, accounting and a narrow root decision, while ordinary-depth preflop quality still requires its own evidence. Public-action importance can have high variance on long paths, resource/deadline limits still apply, and the original multi-player path has not acquired a two-player equilibrium guarantee from this repair.

No production source, tests or historical result was edited by this reviewer.
