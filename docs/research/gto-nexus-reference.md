# GTO Nexus as an external numerical reference

Checked 2026-10-31 using official public pages and the vendor's published screenshots. This note records the research portion only. It does not contain a live desktop solve, a numerical Riverlab-versus-Nexus comparison or an accuracy certificate. Those require separately captured matched-game evidence.

## Finding

GTO Nexus is a plausible external comparison implementation, but the public material inspected here does not establish it as independently certified ground truth. Its home page advertises a free solver with custom ranges, a trainer and a preflop range viewer; these are vendor feature claims rather than measured numerical validation. [Official home](https://www.gtonexus.com/), [official about](https://www.gtonexus.com/about).

The inspected home, downloads, FAQ, about, changelog and Supporter pages do not supply a solver paper, specified CFR variant, numerical validation dataset, convergence proof, definition of the displayed exploitability percentage, documented command-line interface, public solver API or strategy-export schema. This means those properties are **not established by this research**, not that the desktop application cannot have such controls. The desktop UI remains the place to verify configuration/output capabilities. [Home](https://www.gtonexus.com/), [FAQ](https://www.gtonexus.com/faq), [changelog](https://www.gtonexus.com/changelog).

## Version and access

- Downloads and changelog visibly list **v1.1.2, April 12, 2026**. The observed Windows link is nevertheless named `GTO Nexus_1.0.0_x64_en-US.msi`; the downloads page's structured software metadata also reports 1.1.1. Therefore record the actual installed application/version or file identity in benchmark evidence rather than assigning the changelog version to the downloaded build. [Downloads](https://www.gtonexus.com/downloads), [Windows download link](https://www.gtonexus.com/downloads/GTO%20Nexus_1.0.0_x64_en-US.msi), [changelog](https://www.gtonexus.com/changelog).
- The home page advertises unlimited free solver use. Supporter lists MTT preflop/postflop training among paid/beta features and offers a trial; the displayed $8.50/month is billed annually. This does not prove that every custom solver objective or tournament rule is free. No subscription or trial was started in this research. [Home](https://www.gtonexus.com/), [Supporter](https://www.gtonexus.com/supporter).
- A 1.1.0 changelog entry describes MTT as Supporter in 1.1 with a future intention to make it free in 1.2. That announcement is not evidence that 1.2 has shipped or that current MTT access is free. [Changelog](https://www.gtonexus.com/changelog).
- The official download page notes that Windows may flag the application. The terms describe normal personal, non-commercial application use and prohibit reverse engineering/decompilation. This investigation used public documents/screenshots and did not inspect desktop binaries, bypass account features or contact the vendor. [Downloads](https://www.gtonexus.com/downloads), [terms](https://www.gtonexus.com/TOS.txt).

## What the published UI images establish

These are observations of marketing screenshots, not observations of the installed build:

| Source | Visible controls/results | Limit of the evidence |
| --- | --- | --- |
| [SolverSample1](https://www.gtonexus.com/images/SolverSample1.png) | Separate OOP/IP range pages; hand-class matrix, fractional weights, editable range string, saved-range controls | Does not establish exact-combo input grammar, card-blocker normalization or export format |
| [SolverSample3](https://www.gtonexus.com/images/SolverSample3.png) | Three-card selected flop with two blank board positions; Build Tree; Threads; Exploitability (%) target; displayed running percentage | Confirms a displayed convergence control, but not its formula/denominator or whether a custom five-card river root is accepted |
| [SolverSample4](https://www.gtonexus.com/images/SolverSample4.png) | OOP/IP public action tree, flop and turn breadcrumbs, class matrices, exact-combo frequencies, Frequency/EV toggle, range equity and EV summaries | Does not establish full-tree machine export, ICM/PKO computation, rake settings or simultaneous multiway solving |

The screenshots show an OOP/IP postflop interface. Home-page 6-max/9-max/HU labels can describe trainer/range presets and must not be treated as proof of a simultaneous nine-player postflop Nash solver. Likewise, Supporter MTT training does not by itself establish custom ICM or bounty objective equivalence. [Home](https://www.gtonexus.com/), [Supporter](https://www.gtonexus.com/supporter).

## EV baseline and exploitability caveats

In SolverSample4, the shown starting pot is 10 and the displayed OOP/IP EVs are 6.262 and 3.738, summing to 10. This suggests pot-inclusive presentation. Riverlab's standalone heads-up river utilities are centered and sum to zero. This is an **inference from a screenshot**, not a verified Nexus payoff definition: use a known fold/terminal or analytic case to determine the offset before reporting EV discrepancies. Blind-unit conversion alone cannot resolve a different constant baseline. [Published result screenshot](https://www.gtonexus.com/images/SolverSample4.png).

Nexus's screenshot labels a percentage as exploitability, but the inspected public text does not define whether it is half NashConv, total NashConv, percentage of the initial/current pot, or another normalization. Preserve its displayed value and target as vendor indicators until the live application or documentation establishes the definition. Do not directly equate its 0.3% target with Riverlab's chip-valued finite-tree exploitability. [Published run screenshot](https://www.gtonexus.com/images/SolverSample3.png).

## Matched-game requirements for the live comparison

The parent validation should record, without assuming defaults:

1. Actual Nexus build/version, solve date and source/download identity.
2. Identical board, OOP/IP assignment, pot, remaining stacks and unit scale.
3. Identical exact-combo range weights after board blocking and cross-player card removal.
4. Identical bet-size menus on every relevant branch, minimum bet/raise rules, aggression cap, all-in insertion/merging thresholds and donk-bet availability.
5. Identical rake, rake cap and utility objective. Begin with chip EV and no rake; do not label a cash heads-up result as validation of ICM or bounty strategies.
6. Convergence budget/target, elapsed solve time and any remaining fallback/untrained coverage.
7. Root/branch combo frequencies and conditional EVs, distinguishing directly exported data from values transcribed from the UI and their displayed rounding.

If the interfaces cannot express the same game, report the configuration mismatch instead of treating disagreement as Riverlab error. A flop-only reference cannot directly certify an independently initialized river root unless the conditional ranges and public action path are also matched.

Compare combo/action frequency discrepancies and baseline-aligned EV differences in BB. When a game has indifferent actions or multiple equilibria, different action mixes can have similar values; policy distance alone is not a universal precision score. Root-only screenshots are a partial comparison and cannot establish full-tree exploitability of an imported reference policy. Use Riverlab's analytic restricted-game checks as a separate anchor, then add nondegenerate matched games. No one-number full-MTT accuracy percentage is justified by these pages or by a single successful heads-up comparison.

## Unresolved by public material

Exact solving algorithm, documented convergence/exploitability formula, zero-rake configuration, river-root support, per-combo weight grammar, full-tree/result export, automation interface, ICM/bounty objective definitions, and independently measured reference error remain unresolved here. Live desktop observations may resolve interface facts, but a display label or vendor claim alone does not certify mathematical accuracy.
