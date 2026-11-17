# GTO Nexus benchmark preparation and current evidence

**External comparison status: partial, paused by user on 2026-11-01.** The approved official installer ran successfully and GTO Nexus v1.1.2 produced actual river results. UI captures and comparisons are saved locally. The user stopped strategic testing because desktop validation was too time-consuming and redirected work to an interactive GTO tutorial in a new session. No full-game precision percentage, multiway accuracy or ICM/bounty validation is claimed.

## Reference provenance

Official download: `https://www.gtonexus.com/downloads/GTO%20Nexus_1.0.0_x64_en-US.msi`, obtained through the Windows link on the [vendor download page](https://www.gtonexus.com/downloads). Local file: ignored `output/benchmarks/gto-nexus/GTO Nexus_1.0.0_x64_en-US.msi`, 6,019,749 bytes, SHA-256 `743D988C6D1A93506DCA35C87D5FF8BD9DA812513A12BA8EA796503AB8411774`, Authenticode status `NotSigned`. After explicit user approval it was installed per-user successfully (MSI exit code 0) and executed; the live footer and installer identify v1.1.2 despite the package filename. No account, subscription, security exclusion or vendor contact was created.

Public version labels disagree; the live installed version was verified as 1.1.2. A tied-board live result verified a 50-unit net-gain EV for half of the 100-unit starting pot; fold EV was 0 and a certain losing 100-unit call was -100. Public pages inspected do not establish independently certified numerical accuracy, a documented API/CLI or an export schema. See the [primary-source research note](../research/gto-nexus-reference.md).

## Matched cases prepared

`examples/benchmarks/gto-nexus-river.json` defines three authored heads-up, zero-rake, chip-EV river cases. The starting pot and both remaining stacks are 100 units. The tree allows only check/bet-all-in 100 with no wager, and fold/call facing it. It contains four nonterminal public nodes. The desktop accepted the exact combos and fractional weights, five-card river roots, pot/stacks 100, zero rake, Cash objective and all-in-only river sizing with empty raise fields. Observed branches match the authored finite tree.

```powershell
npx tsx scripts/prepare-nexus-benchmark.ts
```

This ran Riverlab's vector engine for 100,000 iterations per case and its separate enumerating CFR traversal for 10,000 iterations as an internal cross-check. Both implementations share poker rules; neither is a GTO Nexus result. The ignored prepared JSON contains all node policies, values, convergence information and input specifications.

| Authored case | Riverlab centered OOP EV | Known analytic EV | Absolute analytic EV error | Riverlab finite-tree exploitability |
| --- | ---: | ---: | ---: | ---: |
| Polarized river | 24.99844955 | 25 | 0.00155045 | 0.06309153 units |
| Weighted ranges | 40.65566371 | Not supplied | Not established | 0.04018834 units |
| Tied royal-flush board | 0.00012500 | 0 | 0.00012500 | 0.00018750 units |

For the polarized case, bluff-bet frequency was 50.18823461% versus the analytic 50% (+0.18823461 percentage points); bluff-catcher call frequency was 49.94251147% versus 50% (-0.05748853 percentage points). These measurements apply only to the authored restricted game. Here 100 units = 1 BB, so the polarized EV error is about 0.00001550 BB and exploitability about 0.00063092 BB. This unit convention is explicit; it is not a claim about 100-BB effective-stack poker.

## Capture and comparison interface

Preparation writes `*.nexus-reference.template.json` files with deliberately unconfirmed/null provenance and no strategies. These are **Riverlab capture templates**, not an advertised Nexus export format. Only actual UI/export observations may fill them. Each capture must record application/version, time, evidence, confirmed rake/objective/tree match, exact combo/action probabilities and, if available, action EVs. Keep provider observations in ignored local output rather than publishing a solution database.

```powershell
npx tsx scripts/compare-nexus-benchmark.ts polarized-river output/benchmarks/gto-nexus/polarized-river.nexus-reference.json
```

The comparator rejects different boards/pots/stacks/player order, joint range weights, betting trees, nonzero rake, malformed probabilities or unconfirmed game provenance. It reports combo/action frequency differences in percentage points and per-node Riverlab-range-weighted total variation. EV differences require an explicitly verified baseline and scale; raw screenshot values with an unknown baseline do not receive an EV score. In a node-relative net-gain convention, conversion subtracts half the initial pot plus the actor's prior contribution in this river tree.

Partial captures stay partial: missing policies are not replaced with zero or uniform choices. Only a complete counterfactual policy permits an independent exact best-response evaluation under Riverlab's declared finite game. Even complete agreement would not certify full-game or MTT equilibrium quality; nonunique equilibria can also have different frequencies and similar values.

Seven authored comparator tests passed for exact path/combo/action mapping, EV baseline normalization, unknown-baseline exclusion, incomplete-policy handling, game/range/tree mismatches, provenance/rake checks and malformed data rejection. These tests use explicitly labeled authored fixtures, not pretend Nexus output.

`npm run check` passed 150 tests across 18 files and the production TypeScript/Vite build after this preparation. The installer identity/status is recorded in ignored `output/benchmarks/gto-nexus/installer-provenance.json`. These engineering checks are separate from the subsequent partial desktop comparison.

## Live results and pause, 2026-11-01

All actual capture files are under ignored `output/benchmarks/gto-nexus/`. `polarized-river.nexus-reference.json`, `weighted-river.nexus-reference.json` (first solve, root only), and `tied-board-river.nexus-reference.json` have matching `*.comparison.json` outputs and UI observation files. A second weighted solve was interrupted during capture; its observed root, facing-root-bet, and one after-check combo are preserved separately in `weighted-river.second-partial.nexus-reference.json`. It has not been compared. Missing policies are deliberately absent. No complete imported-policy best-response result exists.

| Observation | Nexus displayed | Riverlab | Interpretation |
| --- | ---: | ---: | --- |
| Polarized root bluff bet | 50.2% | 50.18823461% | Difference -0.01176539 pp, within display rounding |
| Polarized bluff-catcher call | 49.9% | 49.94251147% | Difference +0.04251147 pp, within display rounding |
| Weighted root, maximum action-frequency difference across four combos | Rounded to 0.1 pp | 0.36638162 pp difference | Small measured policy difference in this specific tree |
| Tied-board root OOP EV, net-gain units | 50.0 | 50.000124999375 | Riverlab centered EV is 0.000124999375 units |

Nexus displayed Done with exploitability 0.09% (polarized), 0.01% (weighted, both runs) and 0.00% (tied), despite the entered 0.0001% target. Preserve achieved displays rather than claiming that the requested target was reached. The vendor percentage definition was not established and is not equated with Riverlab's exact metric.

The full captured polarized comparison has a 24.3943 pp maximum frequency difference, at IP's after-check continuation (Nexus bet 24.4%, Riverlab 0.0057%). In this game that continuation is nearly indifferent. Maximum aligned action-EV differences are 0.24394729 BB (polarized), 0.05075129 BB (weighted root) and 0.24999875 BB (tied capture). These include unused or low-reach actions evaluated under different continuation policies; they are not equilibrium-value error or a universal solver-precision score. The raw maxima remain visible instead of cherry-picking only agreeing frequencies.

Nexus hid zero-reach OOP combos in the polarized and tied continuations; the tied IP after-check screen also showed zero EV at zero opponent reach. Those undefined conditional EVs were excluded. Strategies were not invented to complete the capture. Frequencies are rounded to 0.1 percentage point and EVs to 0.1 raw unit. This evidence supports a limited river sanity check, not certified Nexus ground truth or broad MTT parity.

**Stop instruction:** do not resume desktop benchmarking, tune strategy quality, or extend these comparisons unless the user asks to resume. New work is the interactive GTO poker tutorial section. Existing analytic/internal evidence remains above, distinct from actual Nexus captures.
