# Broad solver accuracy: verification frontier

Date: 2026-11-14. Status: **partial; broad GTO accuracy remains unverified**. This research supplies a verification plan and two narrow mathematical findings, not a new solver acceptance result. No production source, previous result, owner history or GUI was changed. Research inputs and exact-arithmetic checks are retained in `output/solver-accuracy-broad/research-v1/`.

## What a passing claim must establish

For a frozen finite game and behavioral policy profile σ, define each player's unilateral gain

`g_i = max_{τ_i respecting player i's information} u_i(τ_i, σ_-i) − u_i(σ)`.

Exact evaluation showing every `g_i ≤ ε_i` certifies that profile to those tolerances in that game. This definition applies to finite multiplayer and general-sum games as well as heads-up zero-sum games; a post-hoc certificate does not require a theorem that the training algorithm converges. Report every player's gain and `max_i g_i`; an average can hide one exploitable player. OpenSpiel's generic `nash_conv` computes the sum of individual improvements, whereas its separately named `exploitability` helper restricts its game type to two-player constant/zero-sum games. [Release-pinned implementation](https://github.com/google-deepmind/open_spiel/blob/d7c4fc2dac825cb34b50131042a151b43c12edc5/open_spiel/python/algorithms/exploitability.py#L120-L207).

An approximate attacking policy supplies a **lower bound** on optimal unilateral gain. A successful attack rejects accuracy; failure to find an attack does not certify it. A certificate needs exact best response, a valid upper bound, or a proved approximation-error bound. A responder allowed to see opponents' cards instead supplies a privacy-relaxed upper bound; it is not an information-respecting best response. That upper bound can be useful only when sufficiently small.

An information-respecting response must choose one action for all hidden worlds in the same information set. OpenSpiel groups these worlds and maximizes their counterfactual-weighted value together; maximizing separately for each private deal would give the responder forbidden information. Keep `cut_threshold=0` when claiming exact evaluation; pruning changes the claim. [Release-pinned best response](https://github.com/google-deepmind/open_spiel/blob/d7c4fc2dac825cb34b50131042a151b43c12edc5/open_spiel/python/algorithms/best_response.py#L95-L213).

Multiplayer training remains a separate issue. Pluribus is important evidence that strong empirical multiplayer play is possible; its authors explicitly distinguish this from a general guarantee of convergence to Nash equilibrium. It is not a numerical Nash oracle for this project's six-/nine-seat ICM games. [Primary paper](https://noambrown.com/papers/19-Science-Superhuman.pdf).

The retained [Texas-stage outcome](../solver-accuracy-texas/outcome.md) contains measured weighted-range failures, untrained practice rows and ungraded ordinary-practice cells. The owned exact river matrix has only 12 weighted games, each with at most 12 compatible private worlds. Passing these is valuable regression evidence, but cannot establish full preflop or whole-hand accuracy. A faster cache, more iterations or identical fixed-update results establish engineering properties, not independently measured equilibrium quality.

## Scope matrix to freeze before new acceptance runs

This is a proposed coverage inventory, not a claim that a finite list proves every possible configuration. Preserve current failed cases and resource exits. Add new held-out cases after tuning, and identify unsupported configurations explicitly. Freeze policy source, units, action space, range model, tolerances and run budgets before looking at results.

| Axis | Required coverage | Evidence still needed |
| --- | --- | --- |
| Players and positions | HU, 3, 6 and 9 seats; button/blind/early/late positions; several active and folded seats | Exact multiplayer gains beyond tiny river support; full-player card removal |
| Realistic units | SB50/BB100; ante0 and uniform ante10; 5/10/20/40/100 BB effective stacks; unequal stacks and short all-ins | Realistic fractional-BB sizes without accidentally turning a normal ante into half a BB |
| Ante conventions | Uniform antes and explicit big-blind ante scenarios | Current general-position API has a uniform ante; a single-seat BBA requires a correctly qualified representation or API extension |
| Hidden support | Asymmetric weighted ranges, overlap/blockers, narrow/medium/full 1326-combo priors, folded-player ranges | Exact joint exclusion, likelihood qualification and finite-sample coverage; no singleton substitute |
| Streets | Preflop with actual future betting, flop, turn and river; multiple board textures/runouts | Future-board chance normalization and information-set best responses across streets |
| Betting paths | Limp/open/isolation, 3-/4-bet, calls/folds, all-in, side pots, short raises and reopening | Complete legal-action/transition/settlement equivalence on independent rules engine |
| Payoffs | Chip EV and declared final-table ICM models with varied payouts/stack distributions | Per-player prize-EV gains; independent ICM calculation and model-boundary checks |
| Action space | Declared sizes, added omitted sizes, unrestricted legal integer wagers where feasible | Abstraction gap; passing the original menu does not bound omitted actions |
| Published policy | Five-second/default-budget profile; longer budgets as diagnostics; shared practice worker | Accuracy of actual delivered policy at reachable and counterfactual histories, not merely root coverage |
| Complete hands | Preflop-to-terminal play with all updates/re-solves and off-menu responses | A coherent frozen procedural policy and whole-hand best response or certified upper bound |

Store raw chip/prize gains, BB conversions, root EV, every player's improvement, chance mass, world/infoset counts, completed/aborted updates, untrained/fallback rows and evaluator identity. Report both absolute prize loss and loss relative to the player's initial prize equity if used; a tolerance based only on the total prize pool can conceal a large loss for a short stack. Any new thresholds require an explicit scope decision rather than retrospective adjustment.

## Independent oracle routes and their limits

**TexasSolver:** retain the current immutable public source pin `00f4f16d1c11af53d3b32d04f27432616d50cdde`, and qualify the older native console separately. Its traversal uses two private-range vectors and a two-player opponent index; its public-card masks and complete action traversal are useful implementation references, not a multiplayer/ICM oracle. The existing [source review](../solver-accuracy-texas/texas-source-review.md) records the old-console public-chance denominator discrepancy. Do not allow its self-reported exploitability to override an independent failed qualification. [Current traversal](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L229-L345).

**Immediate second best-response algorithm:** expose each already owned finite weighted river game through a qualified OpenSpiel `Game`/`State` adapter and evaluate its frozen policy with generic best response/NashConv. Compare each player's on-policy EV, BR value, chosen information-set actions and final gain against the existing independent evaluator. This works for multiplayer and custom ICM utilities. Adapter qualification must establish chance normalization, private information strings, legal actions and terminal utility. Reusing the same game exporter gives an independent BR algorithm, but not a fully independent settlement implementation; retain the existing separate terminal audit.

**Native OpenSpiel UniversalPoker:** the release supports up to ten players and an unabstracted `bettingAbstraction="fullgame"` option. Defaults are not NLHE: two rounds, six ranks, one hole card, board pattern `0 1`. Explicitly set 4 suits, 13 ranks, 2 hole cards, 4 rounds, board pattern `0 3 1 1`, player count, stacks, blinds and first-player conventions. `boardCards`, `potSize` and `handReaches` expose native subgames, but the weighted-hole distribution explicitly checks **two players and two hole cards**, with full 52-card support. `handReaches` is two arrays of 1326 probabilities, not a general n-player range API. Do not silently use that path as multiplayer coverage. [Release parameters](https://github.com/google-deepmind/open_spiel/blob/d7c4fc2dac825cb34b50131042a151b43c12edc5/open_spiel/games/universal_poker/universal_poker.cc#L151-L212), [subgame constructor](https://github.com/google-deepmind/open_spiel/blob/d7c4fc2dac825cb34b50131042a151b43c12edc5/open_spiel/games/universal_poker/universal_poker.cc#L246-L285), [weighted distribution](https://github.com/google-deepmind/open_spiel/blob/d7c4fc2dac825cb34b50131042a151b43c12edc5/open_spiel/games/universal_poker/universal_poker.cc#L691-L745).

**Availability gate:** the parent task subsequently installed the official Windows wheel in an isolated runtime and reported a successful generic NashConv probe for two-/three-player Kuhn, but `registered_names()` does **not** include `universal_poker`. The native source capabilities described above are therefore unavailable in that installed wheel. The generic custom-game adapter remains immediately feasible; native NLHE requires a separate qualified build/runtime. Do not describe the wheel as an available native broad-poker oracle. The parent retains installation/probe receipts separately.

Native ACPC chip returns require separate ICM wrapping. Qualify button/blind indexing, ante representation, integer bet rounding, short all-in reopening, refunds, side pots and odd-chip division against local rules before accepting game equivalence. A `boardCards` set initializes a root subgame; it does not reconstruct the earlier street/action history for a full-hand policy comparison. Native preflop broad-support chance enumeration can itself be expensive before best response begins.

**Preflop scale:** an elementary count gives `C(52,2) C(50,2) = 1,624,350` ordered HU private assignments. Given one compatible private deal, an unordered flop followed by ordered turn/river has `C(48,3) ×45×44 = 34,246,080` possibilities. Their product is 55,627,620,048,000 before betting. This is a direct count, not an impossibility theorem or a lower bound for every structured algorithm. It explains why a naive Python exhaustive tree is insufficient. All-in-only equity checks omit later decisions and cannot substitute for the preflop objective.

Candidate scalable routes are structured vector best response, lossless public/suit symmetries with proven mappings, and branch-and-bound utility intervals over unexplored probability mass. The last route needs a sound upper bound after aggregating hidden worlds at information sets, plus explicit bounds for every omitted action/chance branch; this is a proposal, not an implemented certificate. Approximate learned/search attackers remain useful rejection tests while those bounds are developed.

## Windows runtime and immutable OpenSpiel identity

Official PyPI metadata supplies `open_spiel-2.0.2-cp312-cp312-win_amd64.whl`, compatible with observed CPython3.12.10 AMD64. SHA256 is `4f8829868ba06563d53ce6bdc8fe6ff629fffa0a036cf7685a563c3a7e8f28ba`; metadata requires Python≥3.11. Install the **open-spiel** distribution and import `pyspiel`; a separate `pyspiel` PyPI project returned404 during this check. Metadata and platform observations are saved in `platform-route.json` and `open-spiel-pypi.json`. No package was installed by this research task. [Official release files](https://pypi.org/project/open-spiel/2.0.2/#files).

Official tag `v2.0.2` resolves to commit **`d7c4fc2dac825cb34b50131042a151b43c12edc5`**. Its `exploitability.py` and `best_response.py` are byte-identical to previously reviewed `4956843…`; inspected UniversalPoker differences are only vendored include paths. Matching source and hashes are saved under `release-2.0.2/`. This avoids assuming current master matches the installed wheel. Qualification should record the wheel hash, imported versions, basic Kuhn/Leduc known-policy checks, n-player custom-game checks, and real finite-game adapter agreement before using it as evidence. [Official tag](https://github.com/google-deepmind/open_spiel/tree/d7c4fc2dac825cb34b50131042a151b43c12edc5).

The release documents Windows wheels and an experimental Windows source-build route using CMake and Visual Studio C++ tools. These build commands were not available on this shell's PATH; WSL and Docker executables alone do not establish a working Linux runtime. The pinned wheel is the immediate headless route for generic game/BR APIs; it does not supply the native UniversalPoker game in the parent's observed installation. [Release Windows instructions](https://github.com/google-deepmind/open_spiel/blob/d7c4fc2dac825cb34b50131042a151b43c12edc5/docs/windows.md).

## Hidden-range posterior: factorization is not an established defect

Let H be all private hands, B the public board, and `D(H,B)` the indicator that all cards are distinct. If the prior is

`P(H|B) ∝ D(H,B) ∏_p w_p(h_p)`

and each observed action has likelihood depending only on its actor's private hand and public history, then Bayes gives

`P(H|history,B) ∝ D(H,B) ∏_p [w_p(h_p) L_p(h_p;history)]`.

This is an exact derivation under those assumptions. Separately normalizing each **factor** multiplies the joint by one global constant, which cancels on normalization. The global exclusion mask retains correlations. These factor weights are not necessarily the actual posterior marginals. Multiplying actual marginals again can change the joint distribution. Arbitrary additional prior correlation needs a richer joint/latent model.

The independent exact-rational `bayes-factor-check.py` has three players, two hands each and collisions leaving two legal worlds. Direct Bayes and updated normalized factors plus global exclusion give probabilities `(1/55,54/55)` exactly. Remultiplying actual marginals instead gives `(1/157465,157464/157465)`, demonstrating the distinction. A public-card exclusion event also agrees exactly. Its separate sequential-proposal calculation includes rejected draws and shows expected importance-weighted world mass equals the target mass.

Inspection of `belief.ts`, `shared-policy.ts` and GeneralSolver therefore does **not** establish a generic factorization bug. Actual action-likelihood mismatch, range support pruning, finite sampling variance, proposal handling and termination under incompatible supports remain distinct test targets. GeneralSolver's general branch samples all configured seats, including folded players; it vectorizes only when configured player count is two. Do not infer folded-seat card omission merely because two players remain active. The toy is a mathematical check, not proof that real action likelihoods, finite-budget estimates or poker strategy are accurate. Source hashes and boundaries are in `bayes-factor-check.json`.

## Flop permutation merging: safe scope and acceptance

The current engine reveals all three flop cards atomically, with no decision between them. Permuting only those three cards preserves the visible card set, conditional hidden-card distribution, future chance, legal actions and payoff. For profiles that assign identical policies to those copies, merging their information-set keys is a lossless strategic symmetry quotient. It preserves recall when all future keys retain that same unordered flop, the separately ordered turn/river and full action history. It is not rank/strength bucketing. `Deal.observation` already sorts only the first three visible cards when suit isomorphism is disabled (`src/solver/holdem.ts`).

Canonicalize the first three cards consistently in general information keys, range-profile observation/cache keys, and policy lookup/serialization wherever those keys represent the same observation. Preserve private card identity/suits, turn/river order and action history. An ordered-flop policy using the permutation as a public signal needs an explicit invariant lift; arbitrary existing copy-specific policies are not bytewise equivalent. TexasSolver's board bitmask supports set-based collision checks, but its traversal retains street/chance nodes; it is not evidence that sorting all five cards would preserve perfect recall.

Acceptance should test all six flop permutations at flop/turn/river, distinguish swapped turn/river and changed histories, and compare exact EV/BR of a frozen invariant profile before/after quotienting. Sampling already visits six equally probable orderings: merge their keys without another factor of six. Direct unordered-flop enumeration instead needs its correct chance probability. Finite learning trajectories, last-visit times, table sizes and budget exits can change after merging, so assign a new policy identity and remeasure gains; raw old/new preflop state-hash equality is inappropriate for this change.

## Whole-hand policies and immediate work

Repeated locally accurate solves do not by themselves establish one globally coherent strategy. Safe/nested subgame solving explicitly addresses dependence on unreached parts of an imperfect-information game, with guarantees under two-player zero-sum assumptions. Those guarantees do not automatically cover six-/nine-player ICM re-solving. [Primary safe-subgame paper](https://papers.neurips.cc/paper/6671-safe-and-nested-subgame-solving-for-imperfect-information-games.pdf).

Freeze a procedural policy oracle that answers every information set from private/public information and prior actions, including public-range updates, off-menu translation, fallback behavior, reset rules and randomness. Specify whether seeds are persistent hidden state or independently mixed; identical information sets must induce a consistent behavioral distribution. Evaluate that complete policy from preflop, including counterfactual histories an attacker chooses. Root worker/Node agreement and ordinary playable hands establish integration, not this whole-hand certificate.

Next work is concrete:

1. Qualify the pinned Windows OpenSpiel runtime and generic n-player adapter against all 12 existing weighted river games. Keep every failure and compare per-player BR actions/values, not only a scalar total.
2. Implement and qualify atomic-flop canonicalization independently of public-state caching. Repeat retained failed weighted games and broad practice coverage under the new source identity.
3. Freeze realistic BB100/ante10 preflop and multiway hidden-range holdouts. Add intermediate postflop support sizes without representing them as the final target.
4. Build a scalable exact/upper-bounded oracle for broader full-street games. Until then, retain broad attacks as lower-bound evidence and label resource-limited/unscored cells explicitly.
5. Attack omitted wager sizes and complete-hand re-solving through the actual policy interface. Full legal-integer action coverage or a proved omitted-action bound is required for an unrestricted-action claim.

Completing these first experiments advances the full objective; it does not replace it. Broad accuracy remains open until evidence matches the declared player counts, hidden ranges, realistic betting models and whole-hand policies.
