# Independent six- and nine-seat bounded evaluation

This tool evaluates the actual shipped `computePolicy(query)` output with its unchanged32step/1000ms defaults. The independent oracle imports no production transition, ranking, settlement, solver or ICM implementation. The only production-dependent file is `contestant.ts`. The oracle shares the prior independent21five-card-subset ranker and the portable finite-profile information-set best-response evaluator.

```
node --max-old-space-size=512 --import tsx scripts/independent-multiway-evaluation/run.ts --prepare --players=6
node --max-old-space-size=512 --import tsx scripts/independent-multiway-evaluation/run.ts --development --players=6
node --max-old-space-size=512 --import tsx scripts/independent-multiway-evaluation/run.ts --smoke --players=6
node --max-old-space-size=512 --import tsx scripts/independent-multiway-evaluation/run.ts --full --players=6
```

Use `--players=9` for the corresponding suite. Reports live in `output/fresh-user-repairs/independent-multiway/{six,nine}`. Preparation refuses to overwrite a manifest. All source/reference and eleven actual production-policy hashes are checked before evaluation. Development uses different board/stack fixtures and a separate fixed seed. The manifest registers twenty distinct cryptographic seeds before held-out evaluation.

`--worker --players=6 --case=6-turn-icm-short --seed=123` emits one case/seed result on stdout; add `--development-fixture` for a development ID. `--reference-worker` emits the reference pin. Call workers in a hard-bounded parent. The provided runner uses separate node children with512MiB old-space and60second wall limits, a120second total smoke/development budget,3600second full budget, and a separate120second preparation budget. Old-space limits constrain V8 heap, not total RSS. Reference preparation children are additionally capped at15seconds per case. Resource/missing-reference rows always remain in the denominator.

## Evidence scope

The sixteen held-out positions cover four streets × two objectives × two original stack regimes. Fourteen references condition on an explicitly fixed public shove/call prefix leaving two live responders; every counterfactual response information set uses the actual policy. Gains for prefix actors are zero because their earlier actions are fixed, and cannot be interpreted as whole-game best responses. The two unopened river positions attempt a complete legal finite abstraction tree and retain node-budget failures as missing references. No fallback continuation is inserted.

Finite authored joint hole-card worlds and runouts are fully specified. Marginal ranges are supplied to the actual practice policy, whose training samples full remaining-deck runouts. This is a conditional response comparison on the stated evaluator distribution, not an exactly matched full-chance production equilibrium evaluation. Multiway gains and their sum are never heads-up exploitability.

The independently implemented subset dynamic program applies ICM across all seats; simultaneous busts rank by original stack, with equal original stacks splitting the occupied payout places. Integer settlement uses contributor tiers, folded-seat eligibility, unmatched refunds and clockwise odd chips left of the button. Correctness is checked against actual production replay and terminal accounting at the contestant boundary with exact chips and1e-9utility tolerance.

Four separately generated ordinary-deck deals per player count cover all streets. Their deal validity, actor query future-card invariance, legal replay and settlement checks are **correctness only**. An ordinary-support independent strategic reference remains unavailable. No report can authorize strategy grading.

Each frozen seeded policy is evaluated exactly in the finite reference. Across twenty seeds, per-player gain means include simultaneous95% Hoeffding intervals over16positions × players using a conservative predeclared bound of twice total chips or twice the prize pool. These broad intervals measure seed variability; they are not action-gap uncertainty estimates for ordinary poker. Incomplete cases have no fabricated interval. Per-seed raw values, per-player gains,1%scale gates, diagnostics and missing references are retained. A conditional profile can never pass the complete-profile gate; `strategyGradingSupported` remains false.

Exit2 denotes incomplete/conditional strategic evidence; exit1 denotes a correctness/execution error. Successful reference preparation exits0. Neither limited support nor the fourteen available conditional references resolve the full R3 quality requirement.

## Revision2: complete public river subgames and action-gap intervals

The original sixteen inputs per player count are unchanged and prior canonical JSON results are preserved under `history/<original-manifest-SHA256>`. Revision2 adds two extra river positions per count (chipEV and ICM). Every seat starts with3chips, legally matches2preflop, checks flop/turn, and has1chip behind at the river. The declared ranges are singleton public ranges and the full river board is known. Every player's counterfactual check/short-allin/fold/call strategy is included where the actual policy profile can be prepared within budget. A complete profile covers this matched public river subgame, never the earlier whole hand.

Six-seat extra references have192information sets and193terminals. A development policy profile completed in about6seconds, before held-out evaluation. Nine-seat extra references have2304information sets and2305terminals. The nine-seat chipEV development policy profile exceeded the hard60second child limit. All extra nine-seat held-out case/seed rows remain explicit resource-incomplete states. The ICM extra is a conservative equal-size/additional-valuation-cost skip after that preflight; its utility and actual runtime are unavailable. The measured preflight JSON hash is pinned in the manifest.

Every available counterfactual information set now reports action values and all pairwise gaps against the same frozen finite-model profile. Reference enumeration has no Monte Carlo error, so its conditional interval is exactly `[gap,gap]`. These intervals are exact within the declared finite model and frozen seeded policy only. They do not measure uncertainty in actual production full-deck play. The half-width gate is `max(0.01BB,0.005startingPot)` for chips or `0.005initialPrizeEquity` for ICM. Intervals touching zero, including exact ties within1e-9utility units, remain unresolved. Zero counterfactual-reach information sets report unavailable comparisons. Resource/missing-reference rows do not acquire invented action values or intervals.

The matrix denominator is now18positions per player count, retaining the original16-position minimum and both extras. The repeated-seed interval correction uses the full declared position count. Workers report elapsed milliseconds and observed peak RSS in KiB;512MiB remains the V8 old-space limit, not an RSS limit. Ordinary-support strategy remains unvalidated.

Revision3 binds execute-versus-skip resource decisions to the pinned preflight bytes at both the main evaluation entry and worker CLI boundary. A missing or changed preflight is rejected before policy execution; the hash and JSON parse use the same bytes. `--prepare --seeds-from=<prior-manifest>` preserves an existing twenty-seed set across this runner-only repair. Prior manifests/results and the interrupted revision2full-run audit remain in history. The runner fix changes no fixture, policy, resource budget or strategic threshold.
