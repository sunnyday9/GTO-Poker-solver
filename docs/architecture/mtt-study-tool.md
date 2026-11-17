# MTT study system architecture

The implementation is a local web application for completed-session review, with TypeScript rules/training, persisted child-process jobs and per-hand tournament objectives. The controlled local beta targets one user on one computer. Accepted production v9 remains in place; accuracy optimization, Nexus and unadopted dense/cache campaigns stay stopped. Functional accounting, configuration and lifecycle checks continue without adding strategy-quality claims. See [the local operator guide](../release/local-beta-2026-11-17.md).

## Shared standalone and practice policy

The all-street workspace and final-table practice share `computeSharedPolicy -> GeneralSolver`, engine `general-range-dcfr-v9`, practice revision `shared-general-profile-v9`. Practice recalculates after actions, retains legal re-raises and uses its existing five-second default. New games explicitly use `contestable-increment-v2`; historical configurations retain their declared tree and completed settlement rules. See ADRs [0004](../adr/0004-shared-position-and-practice-profile.md), [0008](../adr/0008-pot-eligibility-before-integer-splitting.md) and [0011](../adr/0011-version-contestable-betting-actions.md). These solver identities are separate from imported-hand background jobs and the exact finite heads-up river workspace. All 64 ordinary-practice categories remain experimental and ungraded.

## Local service boundary

The server binds to `127.0.0.1`, checks local Host/Origin values and shares one local job store. It has no account authentication or multi-user tenant boundary. Browser libraries belong to the exact origin and profile, while server jobs belong to `RIVERLAB_JOB_DIR`. Running a public hosted service requires a separately authorized architecture; this release does not provide it. Stop the server before copying a job store and use one process per job directory.

## Data and execution flow

1. Import completed GGPoker text/ZIP histories, preserving original text, parser version and source hashes.
2. Store canonical hands, annotations, sources, advanced river studies and objective configurations in IndexedDB version 4. Each configuration belongs to an unchanged source hand.
3. Compile legal recorded public prefixes without exposing private hands or recorded future cards to earlier decisions.
4. Submit hand, compute settings and objective through the loopback HTTP module, validating inputs before job creation.
5. Deduplicate and serialize jobs in the durable manager through an injected executor. The current adapter launches one child process; HTTP does not implement scheduling or persistence.
6. Reconstruct decisions, propagate action-conditioned ranges and train/evaluate with a supplied terminal valuation. Eligible BB rivers may use the exact finite-tree engine.
7. Persist completed decision checkpoints and display compatible results at the recorded cursor. Changing objective or budget invalidates the old visible result.

## Modules

| Module | Interface / responsibility |
| --- | --- |
| `src/domain/` | Parse/reconcile, replay, resolve blind levels and BB conversion |
| `src/analysis/session-model.ts` | Compile legal public decision prefixes |
| `src/analysis/objective.ts` | Canonical field/payout/bounty/currency validation |
| `src/analysis/session-settings.ts` | Shared compute profiles and budget validation |
| `src/analysis/session-contract.ts` | Browser/server jobs, summaries, progress and worker-message contracts |
| `src/solver/holdem.ts` | Legal actions, observations, settlement, side pots and knockout attribution |
| `src/solver/tournament-value.ts` | Terminal chip/ICM utility and one-hand bounty accounting |
| `src/solver/session-solver.ts` | Sampled training and held-out EV evaluation with supplied terminal utility |
| `src/solver/range-river.ts` | Exact combo-vector finite heads-up river chip EV |
| `src/server/job-manager.ts` | Durable scheduling, attempt isolation, identities and checkpoint recovery |
| `src/server/child-executor.ts` | Current compute adapter and acknowledged checkpoint transport |
| `src/server/training-store.ts` | Atomic checksummed binary trainer sidecars, bounded reads/writes and local metadata |
| `src/server/main.ts` | Loopback HTTP, health/capabilities and production assets |
| `src/storage.ts` | Atomic library merge, version-4 migration, browser study cache and lightweight summaries |
| `src/library/archive.ts` | ZIP/legacy-JSON parsing, source reconstruction, compatibility validation and conflict-preserving merge plan |
| `src/analysis/snapshot-validation.ts` | Shared restored-result checks against recorded public decision context and objective units |
| `src/analysis/session-identity.ts` | Shared immutable request identity for server and browser caches |
| `src/analysis/study-comparison.ts` | Public-decision/utility guards, shared combo alignment, reference-weighted distributions and policy distance |
| `src/analysis/decision-review.ts` | Hero-prefix card selection, current-study guards, per-decision normalized action gaps, filters and derived report export |
| `src/library/saved-studies.ts` | Validated browser/server snapshot reads, explicit refresh and offline fallback without training |
| `src/ui/` | Replay, setup, matrices, unit presentation, queue and bilingual controls |

## Units and objectives

Imported betting/settlement retain integer chips. Presentation divides state and action amounts by that hand's nominal BB; a short all-in blind does not redefine it. Custom river studies use a declared 0.001 BB quantum.

An objective selects chip EV or experimental ICM prize-equity change plus declared immediate bounty cash. Monetary inputs use integer hundredths in supported two-decimal currencies. Monetary EV is never divided by the big blind. Exports identify raw state/utility scales and include a normalized view with explicit state and EV units. See [ADR 0001](../adr/0001-versioned-objectives-and-local-jobs.md).

The field snapshot belongs to the beginning of the hand. Seated stacks must match the history; off-table players and remaining payouts are supplied explicitly. The setup requires acknowledging that all remaining players are included. Unlisted payout positions receive zero. Whole-field state is not inferred from table capacity or a bounty hint in a title.

## Tournament valuation

The trainer receives a terminal-valuation interface. The chip adapter preserves hand-net chip utility. The ICM adapter replaces table stacks with simulated settled stacks, holds outside-table stacks fixed and subtracts hand-start equities.

Fields up to 10 players use exact subset ICM. Larger fields use seeded exponential draws representing size-biased finishing orders. Fixed outside-table rankings are precomputed; binary searches place simulated table players among them. This produces the same queried values as a full ranking calculation with those draws while avoiding whole-field sorts on every rollout. Baseline and terminal values use the same method and seed.

Eliminated players receive affected finishing-place payouts separately from surviving-field ICM. The present declared profile ranks simultaneous busts by hand-start stacks, sharing prizes for equal stacks. Broader site-specific profiles remain future work.

## Bounty accounting

The rules module attributes knockouts from eligible winning contribution tiers, including side-pot coverage. KO pays the victim's declared bounty. PKO divides it into cash and carried balance using a configured basis-point fraction. Integer rounding and deterministic odd-cent splitting conserve the ledger. Final own-bounty collection is explicit.

Active mystery valuation uses the mean of the supplied remaining pool per knockout, splitting its expectation among winning players. Inactive profiles pay no immediate reward. It does not invent revealed envelopes, and an insufficient pool is rejected.

These one-hand adapters exclude future knockout opportunities, future PKO carried-bounty value and future mystery-pool evolution. Baseline format distinctions are supported by the official [KO/PKO description](https://www.pokerstars.com/help/articles/trn-knockout/213378/) and [mystery-bounty description](https://www.pokerstars.com/help/articles/mystery-bounty/). These configurable study profiles do not certify GGPoker house rules.

## Persistence and compatibility

Atomic JSON snapshots live in `.local/session-jobs/` (override with `RIVERLAB_JOB_DIR`) and contain input, settings, objective, results and bounded lifecycle history. Restart restores queued work, completed decisions and compatible mid-decision trainer state. Explicitly cancelled work remains paused. Server protocol 4 declares training-checkpoint support.

Attempts isolate late callbacks. Cancellation/purge cannot inject a stale completion into a resumed/deleted job. Priority changes queued order without preempting active work. One hand executes at a time. Health and queue displays expose recovery warnings; corrupt files are retained.

Default BB jobs preserve legacy v1 identities. Other objectives include canonical versioned valuation data in their identity. Currency artifacts use decision schema v2 with utility metadata. The browser requires protocol-2 objective capabilities before submitting tournament studies. Chip-only river training is never reused for monetary ICM utility. Browser archive schema 4 includes source context, per-hand settings, selections and computed snapshots, with migration preserving earlier library records. Protocol 3 adds explicit paused-snapshot restoration; importing a backup never automatically starts its unfinished training.

## Remaining architecture work

Implemented: import/replay, automatic all-street jobs, BB displays, one-hand tournament valuation, objective-specific artifacts, durable local execution and bilingual setup/queue controls. See [validation](../validation/tournament-architecture-2026-10-31.md).

Open: native performance adapter, current site adapters, complete tournament metadata acquisition, blind schedules/table moves, future bounty valuation and strategic validation. Remote execution stays deferred under the user's local-compute preference.

## Portable review

The restoration and selection decisions are recorded in [ADR 0002](../adr/0002-portable-saved-studies.md).

Restoration reconstructs hand facts from original text, validates attached hand identities and public prefixes, then previews a deterministic merge. The write transaction reads the latest browser records and recomputes the merge before committing. Hands and colliding originals cannot be overwritten. Optional replacement affects only notes/configuration/artifacts for accepted matching hands. Browser snapshots have separate lightweight summaries so listing studies does not deserialize every matrix. A selected saved job binds its exact objective and compute budget; other running jobs are not cancelled merely to inspect it.

Completed imported snapshots can be viewed while the local solver is unavailable. Partial imported snapshots are paused and require explicit resume; the manager restores whole compatible snapshots, retaining an existing active/completed or more complete job. Shape, source-context and unit checks do not establish strategic correctness or authenticity of supplied diagnostics. See [validation](../validation/backup-and-saved-studies-2026-10-31.md).

## Saved-study comparison

Comparison reads snapshots without submitting/resuming jobs or changing the selected study configuration. It matches the unchanged hand identity, compiled recorded cursor, actor, board, unordered combo and exact action ID. Both matrices use A's range weights over the intersection of positive-mass trained combos; displaying independent range-weighted class averages would mix range changes into the policy comparison. Swapping A/B changes the reference weights as well as difference direction.

Class and combo tables preserve exact bet-size IDs and show B-minus-A action-frequency differences in percentage points. An absent action has no fabricated zero probability or delta. Policy difference is the A-weighted mean per-combo total variation; it is unavailable for unequal action supports. Averaging the per-combo distances preserves changes that could cancel in a class-average distribution.

EVs normalize chip objectives to BB and monetary objectives to major currency units. EV deltas require identical canonical objectives; same-currency studies with different payouts, fields or bounty profiles do not qualify. Each estimate still evaluates its own continuation strategies and is not a unilateral deviation gain. Missing decision checkpoints/range coverage stay unavailable. Partial studies are viewable without resuming them. Exports declare weighting, units, settings and provenance under comparison schema v1. See [validation](../validation/study-comparison-2026-10-31.md).

## Active trainer recovery

The executor receives a compatible checkpoint alongside completed results. The sampled engine restores regret/average-policy tables, RNG state, completed root updates, sampled root representatives and active elapsed time. Its context includes the compiled model, settings, filtered priors and terminal-valuation identity. Exact river training restores typed regret/sum buffers and cumulative iterations, with the river specification and budget checked before mutation. Evaluation scratch space and quality caches are reconstructed.

Workers checkpoint after completed update boundaries, normally every three seconds, and before evaluation. Acknowledged IPC allows only one checkpoint write in flight. A bounded binary sidecar uses a request-bound envelope and SHA-256 checksum before atomic rename. The manager accepts writes only from the active attempt, persists completed results before deleting superseded trainer state, and retains exact river state until all derived decisions complete. Cancel/shutdown retain the last checkpoint; purge removes it. Invalid files warn and restart affected training without discarding completed decisions.

Checkpoint payloads are never included in job HTTP responses or portable library ZIPs. Responses carry summary metadata only; library restoration strips checkpoint-availability claims. Node/V8 format compatibility is local, not a portable interchange guarantee. Active elapsed time accumulates across resumed trainers while the stopped interval is excluded. Evaluation restarts after an interruption, and updates since the last acknowledged checkpoint may repeat. [ADR 0003](../adr/0003-local-training-checkpoints.md) records this choice; see [validation](../validation/training-checkpoints-2026-10-31.md).

## Session decision report

The report derives hero rows from the currently selected study of each source hand. It validates the hand identity, requested settings/objective, compiled public decision, exact combo and exact recorded action ID before scoring. Hero cards come only from deal events preceding the action; shown cards and future streets cannot supply missing private information. Unsupported, missing, stopped, untrained and zero-weight cases remain visible without invented frequencies or EVs.

An estimated action gap is the maximum available within-study action EV minus the recorded action EV, normalized to the hand's BB or objective currency. Gaps are not aggregated across streets, and gap sorting requires one EV unit. The UI separates personal histories from demos, filters tournaments/streets/coverage/units, paginates 25 decisions and opens the exact hand/cursor in the existing matrix. Read-only exports declare metric/units and deduplicate study provenance. Opening/filtering/exporting the report does not queue, resume or reconfigure analysis. Completed-hand review rows are cached during ordinary UI updates, and scoring is deferred while the report is closed. See [validation](../validation/decision-review-2026-10-31.md).
