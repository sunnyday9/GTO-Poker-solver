# Numerical reference engine evidence

Checked on Windows on 2026-10-31 (Asia/Shanghai). See `solver-benchmarks-2026-10-31.json` for captured numbers, specification hashes, artifact hashes, and the source digest. Generated checkpoint files are under ignored `output/solver/`.

## Results

| Check | Observed result | Scope |
| --- | --- | --- |
| Unit/integration suite | 42 tests passed, including 19 solver tests | Includes the optional historical import corpus; 38 tests without it |
| Type checking and production build | Passed | Existing web application remains buildable; no solver UI integration added |
| Kuhn exact CFR | Value −0.05555255 versus analytic −1/18; exploitability 0.00495365 after 2,100 iterations | Three-card benchmark only |
| Weighted-range NLH river | Exploitability 0.09973597 chips in a 100-chip pot after 33,500 cumulative iterations; requested 0.1 target reached | Two players, 15 compatible joint deals, explicit finite action abstraction |
| Polarized actual-card river | Value 24.98395357 versus analytic 25; bluff bet frequency 49.30599%; exploitability 0.19409085 at 10,000 iterations | Separate deliberately restricted bet/check/call game; its 0.1 target was not reached |
| Six-max full-street sampling | 50 completed iterations, 28,826 information sets | Smoke test, no measured equilibrium quality |
| Nine-max full-street sampling | 50 completed iterations, 41,430 information sets | Smoke test, no measured equilibrium quality |
| Five-card evaluator | Correct category totals over all 2,598,960 hands | Category census |
| Seven-card evaluator | 10,000 best-of-five reductions passed | Same evaluator's five-card path |
| Independent Python evaluator | 1,000 of 1,000 samples agreed | Separately implemented Counter/combinations evaluator |
| Checkpoint resume | Matches uninterrupted seeded sampled training; changed specification rejected | Deterministic normal-completion case |

The 33,500-iteration river run was continued from earlier checkpoints. Its final invocation's elapsed time is not total training wall time. The recorded 0.1-chip exploitability target is a model-specific stopping criterion, not full-game or MTT certification.

## Betting-rule evidence

Focused tests cover heads-up button/SB ordering and the BB option, short all-ins and cumulative player-specific reopening, checked-player behavior after a short opening wager, side-pot winners, uncalled refunds, odd chips, knockout attribution, hidden-card/future-board information, and action-abstraction separation. Another 400 seeded playouts across two-, three-, six-, and nine-player games conserve chips and terminate. The payout/bounty tournament objectives are not implemented.

## Reproduction

Commands, input specifications, numerical definitions, and limitations are documented in [the solver guide](../solver.md). The exact average strategies and root action EVs can be inspected in `output/solver/river.json`. The public web matrix still displays unavailable results until a supported decision/strategy bridge is implemented.
