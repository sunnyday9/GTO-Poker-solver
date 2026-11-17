# Numerical solver reference engine

The first numerical engine is implemented in portable TypeScript. The website runs the river engine locally in a background worker; the command-line interface also supports larger bounded experiments and checkpoints. The native Rust performance layer remains planned.

For the controlled local beta `0.1.0-local-beta.1`, installation, backups, updates and rollback are described in [the operator guide](release/local-beta-2026-11-17.md). The standalone all-street workspace and final-table practice use accepted engine `general-range-dcfr-v9` and practice revision `shared-general-profile-v9`, retaining the five-second practice default, legal re-raises and recalculation after actions. All 64 ordinary-practice support cells remain experimental and ungraded. The background imported-hand engines and finite heads-up river solver described below have separate identities; input coverage and lifecycle checks do not certify unrestricted GTO strength. Accuracy optimization, Nexus work and unadopted dense/cache prototypes remain stopped.

## What works

- Exact chance-enumerating CFR on finite games, with average strategies and independent best-response evaluation.
- A usable two-player Hold'em river solver with weighted ranges, real card evaluation, configurable stack/pot amounts, and an explicit betting abstraction.
- Full-range shared-tree vector CFR: up to all 1,081 board-compatible combos per player, without allocating a separate betting tree for each joint deal.
- External-sampling MCCFR for uniform-deck, two-to-nine-player full-street NLH chip-EV experiments.
- Legal-action and payoff machinery: position order, capped forced posts, raises, short all-ins, player-specific reopening, folded contributions, side pots, uncalled refunds, tied awards, and odd chips.
- Versioned artifacts with specification hashes, RNG state, regret/average accumulators, numerical results, and checkpoint resume.
- A standalone exact ICM calculator up to 16 players, plus integrated terminal objectives using exact ICM up to 10 field players and sampled rankings for larger fields.

The web matrix is connected to the real river engine. Computed strategies apply only to their declared specification. Imported histories alone do not establish opponent ranges or tournament valuation inputs.

## Use the web solver

Web state and action amounts are in **BB**. BB objectives also show EV/error/finite-tree exploitability in BB; ICM objectives show utility and error in the selected currency. Imported analyses divide by that hand's nominal big blind and retain original chip accounting. The shared blind-level resolver prefers full recorded posts over inconsistent headers but preserves the nominal level for short all-in blind posts. Recorded antes are displayed separately in BB and remain part of the game state. BB normalization does not model future blinds. Explicit ICM objectives are configured separately through Tournament setup.

The custom river workspace accepts pots and stacks in BB with 0.001 BB increments and a fixed 1 BB minimum bet. It converts those inputs to 1,000 accounting units per BB for integer settlement. An imported spot opened here is rounded to that custom precision; attached session jobs retain actual chip precision. Strategy downloads include explicit raw-unit metadata and a `normalized` BB node. Raw solver payloads, CLI outputs and action IDs keep their accounting units.

Open the **River solver** workspace. Its default full-range example automatically computes a heads-up river chip-EV strategy for all 169 classes on its example board. Edit the five-card board, initial pot and remaining stacks in BB, weighted ranges, bet-size percentages, and aggression cap. Edits immediately invalidate the previous result and start a new worker after a short debounce. Disable automatic computation to make several edits before clicking **Compute strategy**. Switching to session review preserves the current solver workspace. Small and polarized benchmarks remain in the starting-example menu.

Ranges accept `ALL` (aliases `random` and `100%` in the form), exact combos (`AsKs`), pairs (`QQ`), suited classes (`AKs`), offsuit classes (`AKo`), and optional per-combo weights (`AKo:0.5`). Entries are separated by commas or whitespace. Board blockers are removed; overlapping range entries are rejected. `ALL` gives each compatible combo equal starting weight; it does not infer a realistic river range from preflop play. Every included class with positive reach gets a computed distribution, including pure strategies. The matrix labels `OUT` for excluded input classes and `×` for board-impossible classes. Neither label means folding 100%.

Each web result reports exact finite-game exploitability in BB and percent of the initial pot, training iterations, compatible hand pairs, elapsed time, and allocated information-set count. Reaching an iteration, time, or resource budget does not imply the accuracy target was reached. The default target is 0.5% of the starting pot; it is editable. Browser work is bounded to 30 seconds plus evaluation/worker termination overhead, 50,000 iterations, 4,096 public tree nodes and 8,000,000 Float64 slots (64 MB numeric buffers, plus object/engine overhead). A full-range fixed-board game represents 1,070,190 compatible ordered deals through range vectors. Reduce the betting tree if limits are exceeded.

Select a colored class to inspect frequencies and action EVs; choose a specific combo to inspect suit differences. Class frequencies and strategy EVs are averaged with the conditional hand probabilities at that decision. Strategy EV is computed from each combo's own action mix, rather than multiplying separate marginal frequency and EV averages. Coverage counts distinguish solved combos from all board-compatible combos.

Use **Explore a response** to follow a legal bet, check, call, or fold. The responder's hidden-hand distribution is updated using the public action's average-policy likelihood. Terminal and zero-probability paths have no conditional strategy display. **River start** and action breadcrumbs return to earlier decisions without retraining. **Stop** terminates the worker, retaining any completed snapshot for the current conditions; restart before inspecting another decision. Export downloads the current specification, quality metrics, node frequencies/EVs, phase, and browser status. This browser export is a review snapshot, not the CLI's resumable trainer checkpoint.

## Automatic analysis of imported hands

Build and run `npm run start`, then open http://127.0.0.1:4173/. The local server serves the application and runs one solver child process at a time. **Session review** automatically queues every recorded betting decision in imported hands. **Explore demo hands** exercises all four streets across five fictional hands, including hands that end before the river. A completed hand or all-in runout has no later betting decision; these streets show no decision rather than an invented matrix.

The default **Study** profile allows 16 root sweeps, 8 holdout rollouts per action and 30 seconds of training per decision. **Quick estimate** uses 4 sweeps, 4 rollouts and 8 seconds; **Deeper study** uses 64 sweeps, 32 rollouts and 120 seconds. Training ends at the sweep, time or information-set limit. The minimum complete sweep, evaluation and serialization can add time beyond the training budget. Exact river specialization has a 30-second maximum and its own measured stopping target. A profile change selects a separate immutable study for that hand and invalidates the visible result until the matching decision is available. Saved studies retain their own objective and budget identities.

The compiler reconstructs actual posts, action order, stacks and minimum raises. Uniform preflop combo priors are updated by each observed action's frequency. Earlier decision models receive only the board public at that moment; actual hero/showdown cards and future board cards are not solving inputs. New future cards are sampled, including card removal from folded-player ranges. Factorized range propagation is approximate; histories alone do not establish true opponent ranges.

Preflop policies and EVs are shared by the exact combos within a hand class; postflop roots distinguish exact combos. Future card observations use a coarse abstraction. Every covered root action receives a frozen-policy Monte Carlo EV evaluation. The UI reports training passes, sample/effective counts, maximum approximate sampling standard error and the rate of unvisited future information sets using uniform continuations. **These diagnostics do not certify full-game GTO accuracy.** Multiway equilibrium quality is unmeasured, and multi-player CFR has no general Nash-convergence guarantee. See [the method](research/multistreet-method.md) for assumptions and remaining work.

Eligible heads-up rivers specialize to the existing exact range-vector engine with propagated live-player ranges. These nodes report measured exploitability for their finite river tree; folded-card bunching is excluded. Session BB EVs are net chip change from the hand's starting stack, including prior investments, divided by that hand's nominal big blind. They are not ICM or bounty-adjusted monetary values.

Results persist in `.local/session-jobs/` with hand/engine/settings/objective identities. Closing the tab does not stop jobs. Server restart restores queued work, completed decisions and compatible active trainer checkpoints. Stop retains completed results and saved training; Resume explicitly continues it. Hand deletion with the backend available purges all profiles and trainer sidecars for that hand; an offline browser cannot erase backend files. Library ZIPs restore browser records and computed snapshots with a merge preview. Active trainer sidecars remain local to the server and are not part of portable archives.

**River study (advanced)** preserves the earlier hand-linked range-editing workflow. It fixes recorded river inputs, allows explicit OOP/IP ranges, includes supported recorded sizes and saves worker results in the version-4 library database. Out-of-tree actions receive coverage errors rather than a different node's frequencies. **Open in river solver** creates a custom study without overwriting attached assumptions. Its EV convention remains centered on half the starting river pot; the full-session view states its different net-from-start convention explicitly.

The **简体中文 / English** button changes interface labels, help, status and diagnostics while preserving raw history text, player names, cards, solver IDs and exported numeric data. The language choice persists in browser local storage.

## Tournament objective interface

**Tournament setup** configures an immutable per-hand field/payout/bounty snapshot. Validation requires all seated players and exact starting stacks; other players are supplied explicitly. Unlisted payout places receive zero. Supported study currencies use two-decimal minor-unit accounting. Field size is capped at 2,000; exact ICM applies up to 10 players, with seeded sampled rankings above that. Fixed outside-table rankings are reused without changing queried values for the same draws.

Terminal utilities are ICM equity changes relative to the beginning of the hand, plus declared immediate bounty cash. Simultaneous busts use starting-stack order and split affected prizes for equal stacks. KO/PKO cash and carried balances conserve the configured ledger; mystery valuation uses remaining-pool expectation only while active. These are explicit study profiles, not certified house rules or complete future tournament/bounty models.

Currency decisions use schema `riverlab.session-decision.v2`, utility metadata and currency EV scales. Chip-only exact river specialization is bypassed for monetary objectives. Default BB caches remain v1 compatible. Job identities include non-chip objectives, and UI selection cannot reuse a different objective's result. Completed decisions persist through local manager/executor restarts; attempts isolate late replies. Compatible sampled and exact-river background trainers also resume mid-decision state from local checksummed sidecars, as described below and in ADR 0003. Portable library backups contain computed results rather than active trainer state.

The current library uses IndexedDB version 4 and archive schema 4, preserving earlier supported records. See [architecture](architecture/mtt-study-tool.md) and the historical [objective validation](validation/tournament-architecture-2026-10-31.md). The current release-readiness report records fresh functional acceptance separately from strategy-quality evidence.

## Run a real river solve

From the repository directory, with Node.js 24 and dependencies installed:

```powershell
npm run solver -- river-range --spec examples/solver/river-full-range.json --iterations 3000 --target 0.5 --out output/solver/river-full-range.json
```

This uses the same bounded range-vector engine as the browser. JSON ranges can use `{"hand":"ALL","weight":1}`. The output has schema `riverlab.web-solve.v2` and engine `range-vector-ts-cfr-v1`; it includes the specification, exact finite-game quality and root combo strategies, but no resumable regret checkpoint. The browser additionally exports the currently selected response node and its job status.

The older chance-enumerating reference path remains available for small games and checkpoint resume:

```powershell
npm run solver -- river --spec examples/solver/river.json --iterations 50000 --target 0.1 --out output/solver/river.json
```

The supplied example has board `Ks Qs 2d 7c 3h`, a 100-chip pot, 100-chip remaining stacks, and four explicit combos in each player's range. Card removal leaves 15 compatible joint deals. Player 0 acts first. The solver includes minimum bets/raises, the configured pot fractions, and all-ins, with at most two aggressive actions on the river.

`--target 0.1` means 0.1 chips of measured exploitability within this exact finite game. The solver reports whether the target was reached; exhausting iterations is not treated as convergence.

Resume the same specification:

```powershell
npm run solver -- river --spec examples/solver/river.json --iterations 10000 --target 0.05 --resume output/solver/river.json --out output/solver/river.json
```

`--iterations` is an additional budget when resuming. Changed game/objective specifications are rejected. Information-set and per-pass traversal limits can be set with `--max-nodes` and `--max-visits`. A resource stop retains completed updates; allocation of new zero-update information sets and RNG advancement can still occur during the rejected pass. Resource limits are not an operating-system memory/time quota.

## Specify ranges and actions

`examples/solver/river.json` documents the input shape. A weighted entry can name an exact combo (`AsJs`) or a hand class (`AKs`, `QQ`, `AQo`). Weights are positive and at most one. A class weight applies to each of its available combos. Board-blocked combos are removed, cross-player card collisions are excluded, and the product weights are normalized over compatible joint deals. Overlapping entries that duplicate a combo are rejected.

The `river` enumerating reference path limits each expanded range to 256 combos and the joint chance space to 2,048 worlds. The website and `river-range` use the shared-tree engine and support full board-compatible ranges instead.

## Range-vector numerical method

The betting tree depends on public history, stacks and sizing rules, so it is built once. Each decision stores regret and average-strategy arrays indexed by the acting player's exact combo. Simultaneous CFR updates use counterfactual opponent-reach vectors. Average-strategy sums use the player's own reach. Private range weights are combined with exact cross-player card removal, rather than treating overlapping hands as valid deals.

For a terminal showdown, sorted hand strengths provide weaker/equal/stronger opponent-reach sums. Per-card marginal sums remove hands containing either private card, with inclusion-exclusion restoring the identical-combo overlap once. This avoids an O(n*m) utility matrix at every leaf: each leaf's range operation is O(n+m). Fold and loss/tie/win utilities come from the existing settlement module, preserving refunds and odd chips.

Exact best responses traverse the public tree with the opponent's fixed average-policy reach. They maximize action values separately for each responding combo, respecting information sets. Querying a response conditions the joint hand distribution on the observed public action sequence. Quality's `evaluatedStates` counts public-node traversals for this engine, not individual private-world states.

Weighted nondegenerate small games are differentially tested against the enumerating engine. Exactly indifferent actions can break ties differently under floating-point arithmetic, so bit-for-bit strategy identity across the two implementations is not a general guarantee. Independent analytic mixing/value checks and zero-sum/normalization checks supplement that comparison. No hand-strength buckets or private-pair sampling are used in this river engine.

No suit-isomorphism merging is performed for conditional river ranges: arbitrary supplied ranges may break suit symmetry. Full-street uniform-deck training can merge exact global suit isomorphisms. Neither mode uses hand-strength buckets.

Action IDs are `check`, `fold`, `call`, and `r:<amount>`. A raise amount is the **total committed on the current street**, excluding antes, not an increment. The configurable aggression cap limits the solver's tree; it is not an NLH rule. The underlying `child()` rule interface accepts legal integer raises independently of the action abstraction. Open folding with no wager is deliberately excluded from the modeled action set.

## Read the artifact

The JSON contains:

- The game specification and SHA-256 identity.
- Iteration counts, visited-state counts, resource stop reason, and convergence samples.
- Average-strategy action probabilities, cumulative regrets, and averaging weights by information set.
- Root-hand frequencies and action EVs under the average continuation policy, conditioned on the root player's known hand and the supplied opponent distribution.
- `quality.value`, each player's exact best-response payoff, NashConv, and two-player exploitability.
- Coverage labels distinguishing averaged observations from uniform fallback policies.

River utility uses a constant baseline: `final stack − root remaining stack − initial pot / player count`. For two players this is zero-sum and does not change action preferences. It means the reported EVs are **centered chip utilities**, rather than the full amount a winning player collects. Full-hand training uses final-minus-starting chips without an external pot.

For this two-player zero-sum model, NashConv is the sum of unilateral best-response gains; exploitability is half that sum. Best responses choose a single action per information set, not separately for every hidden opponent hand. A small value certifies only the declared ranges, rules, and action abstraction—not unrestricted NLH or an entire tournament.

## Full-street multiplayer experiments

This CLI reference path uses external sampling. The web session jobs use the separate outcome-sampling implementation described above and in the multi-street method document.

```powershell
npm run solver -- holdem --spec examples/solver/six-max.json --iterations 100 --seed 1 --out output/solver/six-max.json
npm run solver -- holdem --spec examples/solver/nine-max.json --iterations 100 --seed 2 --out output/solver/nine-max.json
```

The full-street game starts preflop, includes all four betting streets, and samples a valid 52-card deal without replacement. The private/future runout is internal to the sampled world; information keys and player observations expose only that player's private cards and the public history at the current street.

Six-player and nine-player traversal, updates, checkpoint writing, and finite values have smoke-test evidence. They do **not** have measured equilibrium quality. Exact information sets grow rapidly; 50 iterations are a pipeline check, not meaningful strategic coverage of NLH. Uniform fallback for unaveraged observations is always labeled in artifacts.

The two-player sampled average uses opponent-node accumulation. Multiplayer averaging uses a separate pass that enumerates the target player's actions and importance-corrects uniformly sampled other-player actions. This avoids silently treating the two-player averaging shortcut as a general multiplayer rule. The resulting reference implementation still needs additional independent multiplayer benchmarks and large-game variance/performance work.

CFR's two-player zero-sum convergence guarantee does not extend generally to six-/nine-player tournament strategies. The Pluribus research also distinguishes strong empirical multiplayer play from a general equilibrium guarantee. [MCCFR paper](https://www.cs.cmu.edu/~waugh/publications/nips09b.pdf), [Pluribus paper](https://noambrown.github.io/papers/19-Science-Superhuman.pdf).

## Correctness checks

```powershell
npm run check
npm run solver -- kuhn --iterations 5000 --out output/solver/kuhn.json
npm run solver -- river --spec examples/solver/river-polarized.json --iterations 10000 --out output/solver/river-polarized.json
npm run solver -- verify-evaluator
python scripts/solver-evaluator-oracle.py
```

Kuhn tests compare exact best responses with an independent enumeration of deterministic policies and check the known game value. The polarized actual-card river has a 25-chip analytic centered value: with a pot-sized bet, the bluff should bet half the time and the bluff-catcher call half the time. The tests check the learned strategy and measured gap against that restricted game's analytic result.

Evaluator verification counts all 2,598,960 five-card hands by category, compares direct seven-card evaluation with all 21 five-card subsets on 10,000 deals, and saves 1,000 samples for the independent Python Counter/combinations oracle. The normal test suite also covers rules and chip invariants, conditional-range weighting, missing-information protection, resource stops, and deterministic checkpoint continuation.

The reopening/minimum-raise model follows the stated NLH principles in the [Poker TDA 2026 v1.1 rules](https://www.pokertda.com/view-poker-tda-rules/). This is a numerical rules profile, not a claim of comprehensive TDA or current GGPoker house-rule certification. The settlement engine has targeted and randomized evidence, not an exhaustive proof across all possible betting histories.

## Remaining work for the comprehensive MTT solver

- Big-blind ante/short-ante priority profiles, tournament elimination/prize ordering, table moves, and current site-specific rule validation.
- Broader validation of the integrated ICM/elimination profiles, concurrent tables and future-game effects.
- Broader site-specific bounty attribution/rounding profiles and future bounty valuation.
- Broader exact/sampled multiplayer benchmarks and strategy-quality diagnostics.
- Native compute, larger trees and ranges, and portable trainer checkpoint interchange.
- Measured approximation quality for the earlier-street/multiway web workflow, broader integrated tournament-objective validation and CLI checkpoint import.

The full MTT engine issue remains open. The measured river result and standalone ICM values must not be represented as completed multiway payout- or bounty-aware solving.

## Local background trainer checkpoints

Background jobs save sampled CFR regret/average-policy tables and RNG state, or exact river numeric buffers and iteration counts, in versioned `.training` sidecars beside the job JSON. A compatible restart resumes training; Stop retains the checkpoint and Resume explicitly continues it. The website shows saved passes/episodes or iterations, file size and time. Trainer files have a 128 MB limit; incompatible/corrupt or unsavable checkpoints produce a warning and completed decisions remain separately available.

The worker saves at safe update boundaries, normally every three seconds and before evaluation. Work since the latest acknowledged save can repeat. Interrupted EV evaluation restarts, and active trainer elapsed time carries across resumes. These binary files are local Node/V8 state, excluded from job HTTP payloads and library backups; the older enumerating CLI JSON format remains separate. See `docs/validation/training-checkpoints-2026-10-31.md` and run `npx tsx scripts/check-training-recovery.ts` for the isolated fictional-hand recovery check.

## Session decision report

Open **Decision review report** in Session review to inspect hero decisions from the currently selected study per hand. Frequencies and EVs require the exact private-card combo known before the action and compatible source/settings/public state. Highest-action EV minus recorded-action EV is an estimate within that study, not measured exploitability or realized loss. Rare mixed actions are not automatically errors. No session-loss sum is generated across streets, and mixed EV units cannot be ranked together.

The report has separate personal/demo scopes, tournament/street/coverage/unit filters, 25-row pagination, filtered JSON export and exact-cursor matrix links. It reads cached studies and does not submit/resume jobs. See `docs/validation/decision-review-2026-10-31.md`. Learning activities and separate experimental final-table practice are available; validated leak grading remains unavailable.
