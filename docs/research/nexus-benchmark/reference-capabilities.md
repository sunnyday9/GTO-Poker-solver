# Nexus benchmark reference capabilities — 2026-11-13

Status: partial. No fresh Nexus process, account, owner profile, saved job or strategy capture was used for this research. Public pages were fetched in the background and the existing installation/static research artifacts were read. A comprehensive set of authored benchmark inputs is not yet a Nexus-generated set of expected answers.

## Main finding

The current engine cannot be declared equivalent to Nexus on the basis of the REA work. That work recovered selected instructions and frontend contracts, not the entire native solver or a proof of equivalence. Nexus can be a useful external comparison implementation in matched games; its marketing and convergence displays do not independently prove the correctness of our different implementation.

The installed executable still hashes to `f6e17cd90a2452f25d5e4d5f8071e73656e93bd29b2c95986f8b48ebf6bcf8c5` (rechecked this run). The [official changelog](https://www.gtonexus.com/changelog) currently lists v1.1.2. A version label alone does not bind algorithm identity. The [official homepage](https://www.gtonexus.com/) presents the custom solver, trainer and preflop range viewer as distinct features; six-/nine-max range and trainer labels do not establish simultaneous six-/nine-player solving.

## Capability boundary

| Requested scope | Primary evidence inspected | Benchmark disposition |
| --- | --- | --- |
| Heads-up river, zero-rake chip EV | Actual historical v1.1.2 authored-case UI observations, plus native frontend input/result contracts | Fresh matched captures are a plausible route; historical captures remain partial and rounded |
| Heads-up flop/turn with downstream runouts | Installed frontend passes separate OOP/IP flop, turn and river menus to `game_init`; published solver screenshots show postflop navigation | Input/capture candidates; complete downstream policy export must be demonstrated before full-profile comparison |
| Rake | Installed `game_init` includes `rakeRate`/`rakeCap`, with frontend validation | Native accepted inputs/results and exact payoff matching still required; current Riverlab model must also support the identical objective |
| Heads-up ICM with other tournament stacks | Installed frontend includes payouts, tournament stacks and two selected player-stack inputs; local native `icm.rs` differs from public upstream | Native payoff normalization and objective equivalence remain unresolved; do not automatically accept ICM numeric comparisons |
| Preflop solving | Homepage advertises preflop ranges/viewer; official changelog describes copying ranges into the solver | No demonstrated custom preflop solving/export route from inspected evidence; packaged charts are not newly generated solutions to arbitrary positions |
| Three to nine simultaneously active players | Installed solver interface is OOP/IP; no multiway native solve interface demonstrated | Unavailable Nexus reference for now; six-/nine-max labels do not fill this gap |
| Multiway side pots, PKO/mystery bounty | No matching full-profile native interface or payoff definition demonstrated | Unavailable Nexus reference for now |
| Headless/batch solve and machine-readable full-profile export | Official home/downloads/FAQ/about/changelog inspected; static frontend contracts checked | No documented or verified route established; this is an evidence gap, not proof such a route cannot exist |

Installed-byte evidence and exact offsets/hashes are recorded in [the static report](../ordinary-strategy-rea/nexus-static-evidence.md). The original decompressed frontend hash is `35acb835cd745baf47a3608d39aa9eb2004ab3d8b6734984bfe4b85178334884`. The research read it as text, without executing the extracted JavaScript.

The frontend's `get_cli_args` is called by authentication code to scan `gtonexus://` deep links. It is not evidence of a batch solver CLI. `game_apply_history`, `game_actions_after`, `game_possible_cards`, `game_private_cards` and `game_get_results` describe a possible internal capture workflow, but function names and serializers do not make a standalone public API. Saved ranges/configuration managers likewise do not demonstrate full strategy-profile export. No attempt was made to bypass authentication or expose IPC externally.

## Historical observations are real, limited and separate

The [2026-10-31/11-01 benchmark record](../../validation/gto-nexus-benchmark-2026-10-31.md) documents actual Nexus UI solves for three authored all-in-only river cases. The later static report's statement that no **new** native result was generated must not erase those earlier captures. Those authored fixtures are distinct from owner saved jobs/histories. This run read their report, not owner application data, and did not regenerate their observations.

Historical frequencies were rounded to 0.1 percentage point and EVs to 0.1 unit; some zero-reach rows were hidden, so no complete imported-policy best-response evaluation was possible. Achieved displayed convergence did not necessarily reach the entered target. These are useful partial sanity comparisons, not an all-street certificate. `scripts/prepare-nexus-benchmark.ts` uses the older `RangeRiverSolver` and an internal CFR cross-check: running it does not generate Nexus answers and does not test the new `GeneralSolver` directly.

## Why public upstream cannot be relabeled Nexus

The independently compiled public [b-inary/postflop-solver commit](https://github.com/b-inary/postflop-solver/tree/9d1509fe5077d019825f833eed04b16d342dfda1) is a separate two-player postflop reference. Its negative regret discount is 0.5 and average-policy discount exponent is 3; the installed Nexus leaf recovered in prior research uses approximately 0.45 and exponent 2. Nexus also contains a local ICM module absent from that pinned source. See [source identity and comparisons](../ordinary-strategy-rea/open-source-reference.md). That public binary can supply separately labeled external results, but not answers claimed to have been generated by GTO Nexus.

## Concrete acquisition path and stopping conditions

1. Freeze new authored public-position inputs, candidate source/budget, exact legal betting trees, units, objective and range weights before obtaining outcomes. Keep unknown reference fields empty. Record unsupported strata explicitly.
2. Obtain an actual Nexus-native acquisition route that satisfies the existing background-only requirement: a documented/vendor-provided batch interface or a separately reviewed isolated native-app automation/capture route whose child processes cannot display on the user's desktop. Starting a GUI executable with `WindowStyle Hidden` alone does not establish that guarantee. No such route was validated in this research; do not launch the installed GUI as a speculative CLI probe.
3. On a fresh isolated profile, start with known-winner, tied-board and locked fold/call controls. Verify native accepted configuration, initial exact combos/weights, legal actions, units and achieved convergence. ICM needs separate payout/baseline controls.
4. Capture full-precision native strategies and action identities for every decision/runout, including counterfactual and zero-reach rows, with source identity and raw receipts. The existing history/result calls indicate what a capture bridge would need to traverse; they are not an implemented bridge. If only UI-rounded/root data are available, record a partial comparison and retain missing rows.
5. Run the current shared `GeneralSolver` under its actual five-second practice limits against each exactly matched game. Compare baseline-aligned values and independently measured unilateral gains; action-frequency agreement is supplementary because equilibria may have indifferent/nonunique mixtures.
6. For preflop, active multiway and bounty strata where Nexus references are unavailable, retain `reference-unavailable`. Add a separately identified independent reference or exact finite-game evaluator; do not manufacture Nexus outputs or count an unsupported case as a pass.

This path requires actual reference data before claiming the requested comparison complete. The complete native exporter and background-only Nexus runner remain missing deliverables; authored case generation can proceed independently.

## Primary public sources checked

- [Official home](https://www.gtonexus.com/) — feature categories and range/trainer labels.
- [Official downloads](https://www.gtonexus.com/downloads) — desktop distribution entry point; not a batch API.
- [Official changelog](https://www.gtonexus.com/changelog) — v1.1.2 listing, range-copy feature and earlier trainer fixes; not a correctness proof.
- [Official FAQ](https://www.gtonexus.com/faq) and [about](https://www.gtonexus.com/about) — no machine solve/export contract established by the fetched content. FAQ answer bodies were not exposed by the text fetch, so their absence cannot be inferred.
- [Pinned public upstream source](https://github.com/b-inary/postflop-solver/tree/9d1509fe5077d019825f833eed04b16d342dfda1) — separately identified library, not the installed Nexus build.

No vendor was contacted, no subscription was started, and no runtime solve result was produced by this research task.
