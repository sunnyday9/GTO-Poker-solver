# Session decision report validation

The report provides read-only hero decision review from each hand's selected study: recorded action frequency, available action EVs, within-study estimated action gap, explicit missing coverage, filters, pagination, exact-cursor matrix navigation and provenance-aware JSON export. It does not grade mistakes or claim validated GTO strategy accuracy.

## Automated evidence

`npm run check` passed 143 tests across 17 files, including five optional historical-corpus tests, and the production TypeScript/Vite build. The 13 report tests cover:

- Exact unordered hero-combo lookup on all four streets, normalized BB EVs and action standard errors.
- Computed zero-frequency actions, zero gap for the highest-valued recorded action, and no inference from future deal/showdown cards or future public boards.
- Pending/stopped/partially complete studies, changed source identity, compute settings, same-currency objective/payout changes and public-state mismatches.
- Unsupported prefixes remaining visible, missing hero identity, absent/untrained/duplicate/zero-weight combos, exact recorded bet-size matching and invalid probabilities.
- Monetary units independent of blinds, mislabeled utility rejection, separate personal/demo scopes, mixed-unit gap-sort rejection, missing values sorted last and export provenance without a session-loss aggregate.

The additional targeted run passed all 13 report tests after strengthening the future-card and same-currency objective cases. An actual-artifact compatibility check scored all 45 hero decisions in the 18 pre-existing cached studies before browser fixtures were added. It covered sampled BB, exact river and ICM+PKO results. These arithmetic/compatibility checks do not certify poker strategy quality.

## Browser evidence

Playwright CLI used disposable profiles and the isolated port-4174 test cache. It verified:

- Cached demo reports, street/coverage/sort filters and exact matrix navigation both across hands and to another cursor of the same hand. Replay's selected cursor matched the report row.
- Switching one hand to its saved ICM+PKO study produced USD rows beside BB studies. Gap ranking was disabled for mixed units; filtering USD exposed all four hero decisions and currency EV details.
- Filtered report export retained one deduplicated objective/settings record, per-row units, normalized values and the declared metric definition.
- Importing an authored separate personal fixture switched the default scope to personal history and excluded the five fictional-demo records. Its eight decisions were solved by the normal importer/background workflow; this was a fictional workflow check, not current-account export validation.
- Report filtering, navigation and export submitted zero solver POST requests. Explicit imports/study selection were separate user-workflow actions.
- English/Chinese controls, 1512/375 layouts without page horizontal overflow and cached scored reports with every `/api/` request blocked. Expected network console errors came from the deliberately unavailable API; no JavaScript page exceptions occurred.
- A further offline authored batch produced 30 personal hero decisions. Pagination showed 25/5 rows; the pending filter showed 25/1 and switching to scored estimates reset to four rows on the first page.

The final phone pass corrected and rechecked a CSS cascade issue in the horizontal-scroll hint. The hint is visible at 375 pixels and the page remains within the viewport. The final production build passed after that correction; the original server still reported 11 completed cached jobs without recovery warnings.

Ignored evidence: `output/playwright/decision-report-qa.js`, `decision-report-continue-qa.js`, `review-pagination-qa.js`, `decision-review-export.json`, personal/pagination fixture texts and desktop/mobile screenshots. `output/check-review-artifacts.ts` records the cached-artifact check. No original user library or original server cache was used for browser testing.

## Interpretation and remaining work

Scoring requires hero cards available before the decision, a trained positive-weight exact combo, the exact recorded action ID and matching source, settings, objective, public state and units. Unavailable data stays unscored. The estimated gap is the largest available action EV minus the recorded action EV in that study and abstraction. EV standard errors describe evaluation sampling, not strategy accuracy or the confidence of a maximum-action selection.

No gap total is added across streets. The report does not infer opponent private cards, change ranges, submit/resume analysis or replace a selected objective. Mobile tables have their own horizontal scroll and retain all columns. Cached review requires the application to be loaded; no offline service worker is added. Stronger leak diagnostics, guided practice, native acceleration, future tournament dynamics/bounty value and strategy-quality benchmarking remain open.
