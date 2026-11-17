# Independent shared-solver implementation review

Reviewed 2026-11-13, before the owner's final candidate freeze. Scope: GeneralSolver, its public-position compiler, shared practice adapter/workers, practice persistence metadata, and workspace integration. Production files were not edited. This is a bounded engineering review, not a GTO-quality evaluation.

## Finding

**P2 — exact-combo filter treats an unordered combo as ordered** (`src/ui/GeneralSolverWorkspace.tsx:34`). The filter compares concatenated card strings. An `ALL` range contains the row `AsKd`, but the valid equivalent query `KdAs` matches no row. Conversely, an explicitly declared `KdAs` range cannot be found with `AsKd`. Only 30 rows are displayed, so this can hide a requested result. Parse a complete two-card filter and compare sorted card IDs, or match both orders. Add a case for both orientations.

No further confirmed blocker was identified in the inspected source. This does not establish the absence of defects.

## Verified evidence

- `npx vitest run tests/general-solver.test.ts tests/practice-terminal-root.test.ts tests/session-solver.test.ts`: 3 files, 17 tests passed. These include independent known terminal chip accounting and the reused OutcomeCfr trainer's Kuhn value/exploitability check.
- Additional independent chance check: `output/general-solver/review-chance.ts`. Enumerated all compatible worlds for three asymmetric weighted ranges with overlapping cards, then compared 200,000 stratified proposals using GeneralSolver's actual sampler. Five compatible worlds: exact unnormalized mass 0.296, sampled estimate 0.2960468; largest absolute world-mass error 0.000165. This checks the root stratum factor and sequential available-range normalizers, including actor index 1.
- Additional all-seat check: `output/general-solver/review-all-seats.ts` passed 176 positions: all 2–9 player counts, four streets, every seat acting, ante enabled; checked legal reconstruction, conserved chips, completed updates and normalized rows. Prefixes used calls/checks only.
- Practice and standalone instantiate the same GeneralSolver. Practice reads own cards only after public training to select a row. Information keys use acting cards, revealed board and public history. Target episodes update multiple players' learned policies; no separate fixed-opponent/private-response call was found on the new path.
- Inspected root off-menu inclusion, legal re-raises, terminal ICM extraction, update/node/time exits, worker termination on pause/navigation, and old/new supplied metadata acceptance. No confirmed regression found in those paths.

## Unresolved acceptance

The supplemental matrix covers every player count and acting seat/street using calls/checks, but does not establish unequal-stack side-pot trees or independent weighted strategic solutions. The sampler check validates chance mass, not regret convergence or strategy strength. Full-profile GTO accuracy, large-game convergence and usefulness at the default five-second budget remain unmeasured and must stay disclosed. Final build, real worker journeys, cancellation timing and final frozen-source hashes are the owner's remaining verification work; they were not independently rerun in this review.

