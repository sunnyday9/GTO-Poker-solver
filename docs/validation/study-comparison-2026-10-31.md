# Saved-study comparison validation

The comparison milestone adds paired 169-class matrices, recorded-decision selection, synchronized class/combo detail, action-frequency and compatible EV differences, ranked policy changes, explicit input/provenance inspection and JSON export. It reads saved results without training or changing the active study configuration.

## Automated evidence

`npm run check` passed 117 tests across 15 files, including five optional historical-corpus tests, and the production TypeScript/Vite build. Thirteen new tests cover A-weighted common-combo aggregation, changed reference weights on swap, per-combo total variation without class-average cancellation, strategy EV weighted before averaging, unordered combos, action-ID alignment despite order changes, missing/untrained/zero-mass coverage, missing decisions, different action supports, BB/currency normalization, identical-objective EV guards, wrong hand/public-state/utility rejection, cache-only completed reads, GET-only cache population, explicit refresh, offline fallback and mismatched request IDs. These are arithmetic/transport checks, not poker-equilibrium benchmarks.

An additional local compatibility check exercised 71 recorded-decision comparisons in nine actual saved-study pairs, spanning six-/nine-max fictional demonstrations and both `outcome-cfr-abstract-v1` and `range-vector-ts-cfr-v1` engines. Each pair retained 169 classes, shared coverage and bounded finite policy distance where action supports matched. It made no new solver-quality claim.

## Browser evidence

Playwright CLI used disposable browser data and the isolated port-4174 server/cache. Checks covered:

- Two complete 169-class matrices and synchronized class selection, exact-combo selection and recorded-street navigation.
- BB versus ICM+PKO USD: preserved distinct EV units and suppressed EV deltas; identical-study comparison produced zero policy distance.
- Two different BB compute budgets on all six preflop decisions in the six-player demo. A before/after check confirmed server job IDs, attempts and states did not change; comparison made zero solve POST requests and left the selected compute budget unchanged.
- Cached comparison with all `/api/` requests blocked, English/Chinese controls, layouts at widths 1512 and 375, no page/dialog horizontal overflow, arrow-key grid navigation and Escape dismissal. Dense matrices have their own horizontal scroll on narrow screens.
- A simulated partial snapshot lacking the selected decision: the old table disappeared and neither matrix fabricated shared coverage. Selecting a completed decision worked; explicit refresh recovered the complete saved snapshot. The close control remained visible while the dialog scrolled.
- Comparison JSON downloads include source context, objectives, budgets, reference masses, normalized per-side EV units, frequencies and declared export scales.

No page exceptions occurred in the initial end-to-end run. Expected network console failures came from intentionally blocked solver requests. Ignored evidence lives under `output/playwright/`: `study-comparison-qa.js`, `compare-budgets-qa.js`, `comparison-missing-qa.js`, exported comparison JSON and desktop/mobile screenshots. `output/check-comparison-artifacts.ts` records the actual-cache compatibility check.

## Interpretation and remaining work

Both matrices are conditional on shared trained, positive-mass combos and A's weights. Swapping studies changes the reference weighting. Action deltas match exact bet-size IDs; absent actions stay unavailable. EV differences require identical canonical objectives, not merely matching currencies. Individual EVs evaluate their own continuation strategies, so their difference is not a fixed-opponent deviation gain. Imported diagnostics remain supplied metrics.

This completes the saved-study comparison workflow. Native acceleration, mid-decision checkpoints, future tournament dynamics/bounty value, current-account import coverage, leak review/practice and strategic-quality benchmarking remain open.
