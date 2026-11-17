# Tournament architecture milestone

Implemented and checked locally on 2026-10-31. This milestone develops system and objective interfaces; tournament strategy quality remains for later testing and tuning.

## Implemented

- Shared immutable objective/configuration contracts, canonical validation, bounded compute profiles and objective-specific job identities.
- Terminal valuation separate from NLH rules and CFR. BB EV retains original chip utilities. ICM uses the complete supplied field, remaining payouts and explicit bounty rules, with monetary results in minor currency units.
- Exact ICM for fields up to 10 players; seeded sampled rankings for larger fields, capped at 2,000 supplied players. Fixed outside-table rankings are reused; queried values match full sampled rankings in a differential test.
- Simultaneous eliminations rank by hand-start stack; equal-stack ties share affected payouts. This is a declared study profile, not certification of every room's rules.
- KO/PKO immediate cash and carried-bounty ledger, odd-cent splitting, configurable cash fraction and final own-bounty collection. Active mystery profiles use the supplied remaining pool's expectation. Revealed prizes and future bounty value are excluded.
- Durable job manager independent of HTTP and the child-process adapter, with completed-decision checkpoints, attempt isolation, lifecycle history, priority, cancellation/resume, recovery warnings and lightweight summaries. Interrupted decision training restarts.
- IndexedDB version 3 per-hand objective persistence and archive schema 3. Existing hands, sources, notes and advanced river analyses migrate in place. Archive restoration remains unfinished.
- Bilingual setup and queue controls. State/action amounts stay in BB; monetary EV is labeled in currency. Currency results use `riverlab.session-decision.v2`; BB v1 cache identities remain compatible.

## Verification

`npm run check` passed 95 tests in 13 files, TypeScript checking and the production build. There are 90 self-contained tests and five optional historical-corpus tests. Both version-one and populated version-two browser libraries are covered by migration checks.

Automated checks cover objective validation, table-stack agreement, tied eliminations, payout allocation, KO/PKO conservation/rounding, mystery activation/expectation, field sampling/reuse, terminal-objective integration, currency-vs-BB rendering, storage persistence/deletion and job recovery/late-reply isolation. These checks do not establish strategy quality.

The original backend integration script passed against the new manager using an isolated fixture cache: all 43 demo decisions / 53,555 combo rows, old BB cache identities, cancellation/resume, bad requests and purge behavior remained compatible.

The browser configured TMDEMO005 as a hypothetical two-player field with USD 1,000/600 payouts, USD 50/75 bounties and 50% PKO cash. All eight decisions completed, including a sampled monetary river. The chip-only exact river specialization was bypassed. The downloaded river artifact had schema v2, ICM/PKO metadata, 1,081 combo rows, USD EV and BB state. Normalized EVs equaled raw minor-currency values divided by 100 with unchanged frequencies.

Reload preserved the selected objective. Returning to BB EV restored the existing cached study. Global queue display, Chinese setup and 1512px/375px layouts passed without observed runtime errors or horizontal overflow.

Ignored artifacts: `output/playwright/tournament-architecture-qa.js`, `pko-currency-export.json`, `tournament-zh-1512.png`, `tournament-zh-375.png`. The test cache is isolated under `.local/architecture-test-jobs/`; original local jobs are retained separately.

## Still open

Future blind schedules, concurrent other-table action, table movement, future knockout opportunities, PKO growth's strategic future value, comprehensive site profiles, native acceleration, archive restoration and strategy benchmarking remain open. Field snapshots are user-declared inputs, not independently verified tournament metadata. ICM ranking uncertainty is not included in action-rollout standard errors.
