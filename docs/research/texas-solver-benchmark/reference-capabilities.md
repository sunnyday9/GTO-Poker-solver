# TexasSolver reference capabilities — 2026-11-13

Status: source research complete; no build, installation or solver executable was launched by this task. The user selected `bupticybee/TexasSolver` as the comparison reference. This report identifies an actionable console route and the exact limits of that comparison.

## Immutable source identities

Read-only `git ls-remote` resolved master to `00f4f16d1c11af53d3b32d04f27432616d50cdde` and console to `02c8021ee1307c18aa1e76b772c6ae1451601bc6`. The contracts below refer to the latter, not a moving branch. A downloaded release binary needs its own SHA256 and release/source association; do not assume it contains current console changes. In particular, current console export contains explicit runout-colliding combo filtering that is not evidence about old release behavior.

The [official repository](https://github.com/bupticybee/TexasSolver) offers a console implementation, JSON strategy output, Hold'em and short-deck modes, and an author comparison against PioSolver. Those published comparisons support using it as a separately identified reference, not a universal correctness proof. The repository declares AGPL-3.0; its README also gives integration/commercial-license guidance. This task proposes a separate research executable and does not copy its engine into production. [Pinned console README](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/README.md), [license](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/LICENSE).

## Supported comparison scope

The inspected console parser accepts boards with exactly three, four or five cards, mapping to flop/turn/river. The native solver has two players: **player 0 is IP, player 1 is OOP**, and a constructed root acts OOP first. The parser exposes chip-pot/effective-stack/ranges/sizings and convergence controls. It does not expose custom preflop solving, three-to-nine simultaneously active players, rake, ICM, bounty or side-pot payoff inputs. Equal initial commitments are required by its tree rule constructor. Arbitrary facing-bet roots therefore need a matched node of a constructed tree, not just different starting commitment inputs. [Command parser](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/tools/CommandLineTool.cpp#L90-L175), [tree settings and root](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/GameTree.cpp#L9-L49), [rule constructor](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/tools/Rule.cpp#L6-L20).

| Benchmark category | Disposition with this unmodified console route |
| --- | --- |
| Heads-up flop/turn/river, chip EV, zero rake | Supported reference candidate, subject to exact tree/range matching and reference convergence |
| Both in-position and out-of-position decisions; facing wagers | Capture corresponding full-tree nodes; normalize player mapping and public history |
| Different ranges, blockers, board textures and stack-to-pot ratios | Supported inputs; retain actual parsed combo weights and exact legal-tree audit |
| Arbitrary preflop or active multiway equilibrium | No matching console reference |
| Tournament ICM, PKO/mystery bounty, multiway side pots | No matching payoff objective in the inspected route |
| Unrestricted no-limit betting | Finite action abstraction only |

## Exact launch interface and background execution

[The console entry point](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/console.cpp#L7-L33) accepts `-i` / `--input_file`, `-r` / `--resource_dir`, and `-m` / `--mode`. Resource directory defaults to `./resources`; mode defaults to `holdem`. A conceptual invocation is:

```text
console_solver.exe -i case.txt -r resources -m holdem
```

Use this as an argument array in a process runner, with a private per-case working directory, explicit resources, redirected stdout/stderr, null stdin and no shell. On Windows use `CREATE_NO_WINDOW`, suppress error dialogs, establish a kill-on-close Job with CPU/memory/wall/output limits before resuming, and preserve a native exit receipt. A separate never-switched desktop is useful defense in depth if available in the reviewed runner. Inspect the executable subsystem/imports and runtime DLLs before launch. CMake declares a console `add_executable(console_solver ...)`, but source build intent alone does not attest a downloaded PE. Never launch `TexasSolverGui.exe` for this background task. [CMake target](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/CMakeLists.txt#L112-L126).

Do not pass owner settings/jobs/profile directories. Every case needs a private working directory because the parser writes a fixed `tmp_log.txt` there. Command-file lines are parsed as command plus at most one space-delimited parameter; keep relative output filenames free of spaces. Unknown commands print a message rather than necessarily causing failure, so inspect logs and exported trees instead of trusting exit zero alone.

## Minimal configuration to adapt and freeze

This authored example is an input recipe, not an already measured solve:

```text
set_pot 100
set_effective_stack 100
set_board Kd,7c,2h,Ts,3d
set_range_oop AsAh,QcQd:0.5
set_range_ip KsKh,JcJd:0.5
set_bet_sizes oop,flop,allin
set_bet_sizes ip,flop,allin
set_bet_sizes oop,turn,allin
set_bet_sizes ip,turn,allin
set_bet_sizes oop,river,allin
set_bet_sizes ip,river,allin
set_allin_threshold 1000000
build_tree
set_thread_num 1
set_accuracy 0.01
set_max_iteration 20001
set_print_interval 10
set_use_isomorphism 0
start_solve
set_dump_rounds 3
dump_result policy.json
```

Set pot **before** effective stack: `set_pot` sets each commitment to half the pot; `set_effective_stack` adds the current IP commitment to its supplied remaining-stack value. Setting every street's all-in switch allows all-in betting on later streets too when adapting the board to flop/turn. Empty default numeric menus make this an all-in-only abstraction. The high all-in threshold disables the optional early conversion mechanism within ordinary finite chip amounts; the exported action tree still needs checking.

For richer menus, `set_bet_sizes oop,flop,bet,50,100` and analogous `raise`/`donk` commands replace that numeric menu. They do not guarantee an identical Riverlab menu. The console header hardcodes `raise_limit=4`, small blind 0.5 and big blind 1, and the parser exposes no setters for these fields. [Defaults](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/include/tools/CommandLineTool.h#L28-L44).

### Betting-model matching hazards

The [tree builder](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/GameTree.cpp#L588-L668) uses twice the maximum cumulative commitment as its sizing pot. A normal percentage creates an incremental amount rounded to the nearest nominal BB; a raise then adds the outstanding call amount. Amounts are clamped/filtered/deduplicated and normally converted to integer increments. The optional all-in conversion tests proposed increment plus existing commitment against the initial effective stack times its threshold. These details, the four-aggression limit, and separate donk menus can differ from the current engine's history-dependent minimum/half-pot/pot/all-in actions.

Compare the entire decoded action tree before comparing strategies. “50% raise” is not a sufficient matching contract. Do not silently cap the production engine's legal raises to manufacture agreement. A deliberately matched all-in-only tree is a clean starting intersection but does not cover ordinary deeper betting trees; those need a faithful adapter or explicitly separate model-gap rows.

## Export schema and completeness

[`PCfrSolver::reConvertJson`](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/solver/PCfrSolver.cpp#L822-L968) emits:

- Action node: `node_type: "action_node"`, `player`, ordered `actions`, optional `childrens` keyed by action text, and a nested `strategy` block.
- Strategy block: ordered `actions` and `strategy: { "AsAh": [probability,...] }`, one array per exact combo. The array indexes follow that block's own action list. [Trainable export](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/trainable/DiscountedCfrTrainable.cpp#L127-L154).
- Chance node: `node_type: "chance_node"`, `deal_number`, `dealcards` keyed by card string. Chance expansions may include impossible runouts that the importer must reject using the full public board and private blockers.
- Terminal/showdown nodes do not receive ordinary strategy records; absent terminal children are not automatically missing decision strategies.

Action strings are uppercase `CHECK`, `CALL`, `FOLD`, or `BET <amount>` / `RAISE <amount>`, where the numeric amount is an **increment paid**, not a universal raise-to amount. Reconstruct cumulative contributions when translating to Riverlab. [Action serializer](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/nodes/GameActions.cpp#L27-L48).

Dump depth increases at chance nodes only, starting from zero; traversal stops when depth reaches the requested limit. Consequently full downstream decisions require at least **flop=3, turn=2, river=1** dump rounds. The README's two-round example is not a complete flop-to-river strategy. Missing trainable blocks remain missing; do not fill them and call the reference complete. Current console source filters combos colliding with the exported public board, but an older binary may not. Keep original exports and record any importer filtering separately.

The dump contains strategy probabilities, not per-hand/action EV arrays, complete terminal payoffs, the original ranges or a standalone specification. Preserve those inputs separately and calculate values with the matched evaluator. Do not invent an EV-export field.

## Reported convergence and value normalization

[BestResponse.cpp](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/solver/BestResponse.cpp#L34-L90) prints both players' best-response EVs and reports `100 * (BR0 + BR1) / (2 * initialPot)` for this two-player chip game. The displayed percentage therefore uses initial pot, not BB. Its raw per-player values are best-response EVs, not directly each player's unilateral gain.

The [training loop](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/solver/PCfrSolver.cpp#L718-L773) checks against `set_accuracy` at print intervals. It prints the initial metric and then checks after completed iterations with zero-based index divisible by the interval. There is no unconditional final measurement after exhausting the iteration cap. A last printed metric may therefore precede the exported policy. Prefer a cap `k * printInterval + 1`, or recompute the exported complete profile independently, and retain the achieved metric and termination reason. Reaching the cap does not mean reaching the requested accuracy.

Keep reference solve budgets separate from the five-second production candidate budget: the reference may converge longer, while the candidate must be measured at its real practice limit. First use winner/tie/fold and weighted-blocker controls to confirm player order, centered utility and chance normalization. Then compare independently calculated exploitability, root values and supplementary policy differences. Multiple equilibria can differ in action frequencies.

## Required explicit gaps

This reference can materially expand heads-up postflop testing. It cannot, through the inspected interface, provide comprehensive preflop/multiway/ICM/bounty answers for the project's entire requested scope. Keep those cases in the coverage denominator as `reference-unavailable` or use a separately identified appropriate reference. No source claim, release label or successful JSON export changes that boundary.
