# Versioned betting repair and refreshed accuracy measurements

2026-11-15. Status: partial; broad goal active. Production is `general-range-dcfr-v9` / `shared-general-profile-v9`. The canonical betting repair is implemented and independently checked. Broad GTO accuracy is still disproved by the measured attacks below. All 64 ordinary-practice categories remain experimental/ungraded; five-second defaults remain unchanged.

## Cause and implemented repair

V8 offered a distinct raise even when no other live player could contest any increment above the current wager. The minimal six-player case offers `r:2190` against a current wager of 2090 when all other live round capacities are at most 2090. Passive continuation refunds the excess, but the raise changes public history and therefore policy/range conditioning. Equal eventual stacks do not make those observations interchangeable.

V9 adds a public guard: another nonfolded player's `roundBet + remaining` must exceed `currentBet`. Existing actor capacity and reopening checks remain. One additional contestable chip still permits the full minimum raise or own-stack all-in; this is neither an effective-stack amount cap nor a limit on legal re-raises. Genuine side pots, short-all-in reopening rules and arbitrary legal integer wagers remain supported.

[Pinned TexasSolver's action-tree construction](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/GameTree.cpp) eliminates aggression beyond the shared heads-up effective stack. It supports this structural boundary within its heads-up abstraction; it cannot establish the unequal-stack multiplayer rule by itself. The [previous primary-source audit](../solver-accuracy-continuation-foundation/noncontestable-raise-boundary.md) distinguishes canonical action elimination from physical excess-chip declarations. Independent PokerKit and finite reference checks provide the additional evidence here. TexasSolver is not a multiplayer/ICM strategy oracle, and its selected raise-size/count abstractions were not imposed on practice.

## History and model identity

`HoldemConfig.bettingRules` explicitly versions the game. Missing stored configuration means `permissive-increment-v1`; new standalone request factories and newly dealt practice hands explicitly select `contestable-increment-v2`. An unfinished old hand continues its original tree, and a subsequently dealt new hand selects current rules. Untagged imported studies and old checkpoint models remain legacy.

New diagnostics and policy records identify the effective rules. Cross-tree records and pending likelihood events are rejected. V9 records require an explicit identity; historical supplied algorithm/revision metadata is preserved. Checkpoint model context already binds the rules, so changed-rule contexts reject old regret state atomically. No old excess-raise history is deleted or relabeled. See [ADR 0011](../../adr/0011-version-contestable-betting-actions.md).

The estimator, supported outcome operator, external sampling, study/session solvers and checkpoint modules are byte-identical to frozen v8. Thirty-five fixed-count legacy controls reproduce old roots and trainers exactly: 256 multiplayer updates or 16 heads-up updates. Genuine frozen-v8 saves, including the excess-raise history, restore and continue in v9 on the legacy tree. A genuine old checkpoint resumes and matches another 16 updates bitwise. The actual compiled v9 practice worker also continues that old history at 5000 ms.

## Independent rules and engineering evidence

The independent river reference contains no production poker imports. Eighteen complete finite public trees cover 75,740 nodes, matching actionable state, legal menus and representative terminal stacks. There are 950 terminal-only bookkeeping differences in the reference's retained last-wager/pending counters, explicitly retained rather than described as identical terminal metadata. They do not change actor termination, wagers, payouts or settlement.

Pinned PokerKit 0.7.7 matches all 21 authored traces: the original 16 traces, including the four previous action-menu mismatches, plus five raising boundaries. The check samples declared integer wager boundaries; it is not an exhaustive independent proof of every integer amount or future hand. All 20 installed Python source files match the retained wheel, whose SHA256 is `4e946cc5c48558a9a4583f3a00f13960bd5b719144643104642031552c59ec76`.

Engineering checks pass:

- 478 tests across 76 files, TypeScript and the production build, using at most two test workers. The original unbounded `npm run check` attempt retained two timeouts; those tests pass at their existing timeout limits in the bounded run. No package/default timeout change was made.
- Eight actual compiled canonical worker solves match completed-update Node roots/rows. Their independent grades are two ICM passes and two chip failures, separate from engineering equivalence.
- Twenty isolated headless EN/zh desktop/mobile checks, including cancellation, five-second defaults, paused legacy restores and no automatic old-hand worker execution.
- Three complete authored practice hands, 24 five-second AI decisions, legal replay, chip conservation, restored histories, per-action posterior advancement and actor-only query boundaries. Selected rows were trained in all 24 decisions. Mean reported cumulative continuation fallback was 52.998%; this is not final-policy reach coverage or an equilibrium measurement.

Build artifacts are archived without rebuilding and match all tested worker hashes. No owner histories/jobs/caches, visible apps, dependencies, Git initialization or ordinary grading were used.

Retained failed attempts include the initial rule red tests; unbounded full-check timeouts; fixed-control v1's wall-deadline harness mistake; qualification v1's conservative resource heuristic, v2's terminal-counter comparison and the research-script type annotation failure. Later passing versions have distinct artifacts. Resource-only selection of the original fresh four/seven-player layouts occurred before strategy outcomes; no failed strategy case was narrowed or replaced to achieve a pass.

## Frozen canonical strategy evaluation

Protocol `output/solver-accuracy-contested-betting/validation-v1/manifest.json`, SHA256 `120b91c86f0318e616d37d34367a06329ad410004310a43ea758d836d7e63082`, freezes 481 source files, genuine old-v8 source, weighted cases, seeds, budgets, gates, independent card decks/action tapes and method ordering before outcomes. All 68 child evaluations completed with exit zero; no resource/unsupported slot was omitted.

Both methods are evaluated on the canonical game. `projected-v8` trains the actual legacy v8 tree, then explicitly moves probability from a removed noncontestable raise into call/check at the same canonical observation. Its adapter receives only actor cards, current visible board and a public betting DTO. This declared lift enables a comparison; it does not claim raw old-tree gains apply to the new game, or migrate old histories/saves.

The exact finite gate is maximum unilateral gain at most 1% of root pot (chips) or total payouts (ICM). Counts below are independent seeds/objectives, not independent physical positions or broad product categories.

| Finite cohort | Projected v8 passes | V9 passes | Planned per method |
| --- | ---: | ---: | ---: |
| Exposed regression, five seconds | 4 | 4 | 6 |
| Previous acceptance, now exposed, five seconds | 6 | 5 | 16 |
| New frozen four/seven-player acceptance, five seconds | 4 | 4 | 8 |
| Exposed stronger offline, 30 seconds | 1 | 1 | 2 |

The fresh four-player fixture has 151 weighted root hands and two weighted opponent hands (269 compatible worlds); the seven-player fixture has three root hands and 67 opponent hands (180 worlds). These are restricted finite acceptance cases, not broad hidden-range certification. The seven-player resource qualification retained earlier rejected layouts and selected the third original layout before outcomes.

One retained timed gate regression is `fresh-selective-six-opponent211-icm`, seed 93229: projected-v8 maximum gain 0.930518% of payouts at 48,425 updates; v9 1.205770% at 44,213 updates. Follow-up diagnosis reproduces both original roots/gains exactly and retains its falsified initial menu-equality hypothesis (12 differing menus among 2497 canonical nodes). At 44,213 updates both methods fail: projected-v8 1.274621%, v9 1.205770%. At 48,425 updates v9 still fails at 1.070339%, while projected-v8 passes at 0.930518%. Thus this case cannot be explained only by fewer completed updates; the differing training trees also matter. These are exposed-case counterfactuals, not new acceptance, a general throughput result or evidence of monotone convergence. See `regression-diagnosis-v2/artifacts/report.json`. No parameter tuning followed these outcomes.

## Broad attacks still fail

Each profile uses 8192 fresh held-out card/tape rows. Sixty predeclared player/deviation comparisons test always-fold-when-facing/check-otherwise and always-check/call, using family alpha .05 and both-tail allocation .05/120. Independent Python recomputes every paired mean, sample variance and empirical Bernstein radius from saved raw payoffs, checks utility conservation and payoff range bounds, and expands the intervals with a loose global integer-chip decision bound `total chips + 5 * players` for numerical sensitivity.

| Canonical position / profile | Largest lower bound after sensitivity | Gate |
| --- | ---: | ---: |
| Six-player 20 BB chip / projected v8 | 78.243979% root pot | 1% |
| Six-player 20 BB chip / v9 | 83.910013% root pot | 1% |
| Nine-player 100 BB ICM / projected v8 | 4.843315% total payouts | 1% |
| Nine-player 100 BB ICM / v9 | 4.837205% total payouts | 1% |

These are nominal profitable-deviation lower bounds under the declared frozen-profile game/IID arithmetic assumptions, with sensitivity allowances; they are neither exact exploitability values nor formal floating-point/ICM certificates. No undetected attack would produce a pass. The displayed differences do not establish a separately tested between-method improvement or degradation.

Every reached postflop lookup used an untrained fallback: 4890 decisions for six-player v9 and 4666 for nine-player v9, versus 4871/4667 for projected v8. Four zero-training checkpoint replays reproduce every payoff byte for the first 256 held-out rows per profile and preserve trainer fingerprints. These diagnostic files do not create a new portable product-checkpoint contract.

## Unresolved work

The rules discrepancy is repaired; broad continuation coverage and strategy quality remain inadequate. Exact private-card/future-board and public-history sparsity still leave final frozen policies without trained postflop continuations. The earlier card-feature/frozen-prior attempts also failed because exact public histories did not transfer. A public-context policy/value foundation needs semantic action-slot mapping, actor-only observations, explicit approximate-versus-exact provenance and original-game attacks. More iteration time or another narrow-matrix tuning is not an established cure.

Multiplayer and ICM average policies have no automatic two-player zero-sum Nash guarantee. These attacks evaluate a frozen root profile, while deployed practice independently re-solves after each action; the legal complete-hand checks do not certify that resulting strategy. Keep all-street, broad/weighted-range, position/stack/ante, off-menu, heads-up reference, stronger offline, fresh acceptance and coherent re-solving obligations from the unchanged broad spec.

Evidence: `analysis-v1/report.json`, `integration-summary-v1/report.json`, `regression-diagnosis-v2/`, `replay-v1/`, `oracle-integrity-v1/`, `compiled-assets-v1/` and `progress-receipt-v1.json` under `output/solver-accuracy-contested-betting/`. The final preservation audit binds intentional v9 source changes and frozen protocol/source identities. Of 15,378 historical artifact entries, 15,377 retain their original paths and hashes; one old receipt listed live root `CONTEXT.md` as an artifact. That glossary was deliberately extended after its exact old bytes were saved in `prechange-domain-v1/CONTEXT.md`. The receipt records this explicit source-version resolution rather than claiming the live file is unchanged. Every historical version is retained; no unexplained mismatch is accepted. Broad goal remains active.
