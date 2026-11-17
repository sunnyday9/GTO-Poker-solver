# Primary sources for the semester poker curriculum

Checked: 2026-11-01 (Asia/Shanghai). Scope: four authored 16-week tracks, from Hold'em foundations through mathematical range reasoning, MTT objectives and solver evaluation. This is a source/accuracy audit, not strategy testing. No solver runs, benchmarks or native desktop validation were performed.

## Source registry

| ID | Primary source | Supports | Teaching boundary |
| --- | --- | --- | --- |
| `holdem` | [PokerStars: Texas Hold'em rules](https://www.pokerstars.com/poker/games/texas-holdem/) | Two private cards, five shared cards, best five; betting streets and action order; minimum no-limit bet and raise. | Use NLH rules, not the limit/pot-limit sections. Position depends on active players; heads-up is a special case. |
| `rankings` | [PokerStars: traditional poker hand rankings](https://www.pokerstars.com/poker/games/rules/hand-rankings/) | Ranking categories, full-house comparisons, kickers and ties. | Compare complete five-card hands. Royal flush is the highest straight flush, not a distinct evaluation category required by the engine. |
| `tda` | [Poker TDA: 2026 rules, version 1.1, September 21](https://www.pokertda.com/view-poker-tda-rules/) | Raise Amounts (45), Re-Opening the Bet (49), separate treatment of side pots (23), and heads-up button/blind rule. | The live source is **2026**, not 2024. Explain full raise increments and prior action. These live tournament rules are a reference profile, not certification of every online room's rules. |
| `odds` | [PokerStars Learn: Pot Odds Explained](https://www.pokerstars.com/poker/learn/lesson/pot-odds/) | Call price as a ratio and conversion to required showdown equity. | State whether a displayed pot includes the opponent's bet. The article's percentage-conversion shorthand assumes the risk side has been normalized to one; teach the general formula instead. |
| `icm` | [PokerStars Learn: ICM and Its Impact on Tournaments](https://www.pokerstars.com/poker/learn/lesson/icm-and-its-impact-on-tournaments/) | Distinction between chip value and prize equity; dependence on complete remaining stacks and payouts; basic ICM excludes position and skill. | Do not repeat the article's claim that ICM inherently requires thousands of simulations. Small fields can be enumerated exactly. ICM is a model, not the true complete-tournament value function. |
| `icm-risk` | [Gilbert (2009): The Independent Chip Model and Risk Aversion](https://arxiv.org/abs/0911.3100) | Formal study of fair chip gambles and prize-equity effects under ICM. | The two-participant fair-bet result must not be extended indiscriminately to gambles among three or more players. Distinguish the number in the tournament from the number participating in the gamble. |
| `ko` | [PokerStars help: Knockout and Progressive Knockout tournaments](https://www.pokerstars.com/help/articles/trn-knockout/213378/) | KO immediate rewards; PKO division into immediate cash and carried bounty; treatment of own bounty in the described format. | Its stated 50/50 split is a site/format example, not a universal law. Read the event's actual profile before assigning amounts. Carried bounty is not cash currently received. |
| `mystery` | [PokerStars help: Mystery Bounty tournaments](https://www.pokerstars.com/help/articles/mystery-bounty/) | An inactive initial stage, active later stage, hidden reward reveal, remaining prize information and split rewards. | The page describes activation after the bubble for this product. Do not teach that every site's mystery event activates at exactly that point. The highest envelope is not the expected reward. |
| `cfr` | [Zinkevich, Johanson, Bowling & Piccione (NIPS 2007): Regret Minimization in Games with Incomplete Information](https://papers.nips.cc/paper_files/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf) | Information sets; perfect recall; counterfactual regret; average strategy and approximate-equilibrium connection. | Read sections 2–3: finite, two-player zero-sum, perfect-recall setting. Equation 4 uses the acting player's own reach weighting. The final iteration's policy is not interchangeable with that average. |
| `mccfr` | [Lanctot, Waugh, Zinkevich & Bowling (NIPS 2009): Monte Carlo Sampling for Regret Minimization in Extensive Games](https://mlanctot.info/files/papers/nips09mccfr.pdf) | Sampled updates match full updates in expectation; outcome/external sampling; probabilistic regret bounds. | Sample probability/support and weighting conditions matter. Sampling alone does not supply an equilibrium certificate. Evaluation standard error is different from training error and abstraction error. |
| `multiplayer` | [Gibson (2013): Regret Minimization in Non-Zero-Sum Games with Applications to Building Champion Multiplayer Computer Poker Agents](https://arxiv.org/abs/1305.0034) | Why the two-player zero-sum average-regret implication does not simply generalize; empirical usefulness of CFR in multiplayer games. | Strong tournament performance is not proof of Nash convergence. Avoid claiming general six-/nine-player equilibrium guarantees from two-player theory. |

Sources were selected for mathematical/rules scope. Their commercial strategy recommendations and marketing language are not imported as universal policies. The original course explanations, exercises and numeric situations should be authored for this app rather than copied from source lessons.

## 2026-11-02 clarity and workbook source refresh

Reopened the [hand-ranking reference](https://www.pokerstars.com/poker/games/rules/hand-rankings/), [current TDA rules](https://www.pokertda.com/view-poker-tda-rules/), [pot-odds explanation](https://www.pokerstars.com/poker/learn/lesson/pot-odds/), [ICM introduction](https://www.pokerstars.com/poker/learn/lesson/icm-and-its-impact-on-tournaments/), and [original CFR paper](https://papers.nips.cc/paper_files/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf) during tickets 05/06. Current targeted readings are rankings/tie examples; TDA 36 (button), 45 (raise amounts), 49 (reopening); pot/call/final-pot calculation examples; the ICM opening explanation; CFR 2.1–2.2 (game/information), 2.3 equation 4 (own-reach average), theorem 2 (two-player zero-sum scope), and section 3 (positive regret matching).

These readings are optional background, not missing required datasets. Each workbook has its own local summary and complete inputs. For other topics, the UI explicitly labels the closest reference as background rather than claiming the paper proves TV, project half-sum conventions, sampling intervals, or authored bounty attribution. The ICM article's broad simulation claim remains excluded: local small-field examples use exact enumeration. Bounty split, simultaneous-elimination order and victim attribution in the new tournament portfolio are explicit authored rules, not universal rules attributed to ICM.

The [64-unit inventory](../validation/tutorial-materials-audit-2026-11-02.md) records supplied local core work, optional external reading and retained learner-authored extensions separately. The new solver portfolio's matching-pennies manifest is hypothetical teaching material; it does not satisfy the real frozen-artifact evidence requirement of improvement ticket 13. No strategy benchmarking or native automation was resumed.

## Rule and terminology checks

**2026-11-02 preflop workshop refresh.** Reopened [TDA rules45/49](https://www.pokertda.com/view-poker-tda-rules/) for full-increment/minimum-raise/reopening scope and [pot-odds background](https://www.pokerstars.com/poker/learn/lesson/pot-odds/) for price conventions. The new [paired preflop inventory](../validation/preflop-case-inventory-2026-11-02.md) supplies its own complete six-seat histories and hypothetical per-combo payoff shares/response rates. Those numbers are not attributed to these sources, card-equity enumeration or a solver. Arithmetic is conditional on declared terminal assumptions; no universal preflop frequencies or position premium is inferred. The controlled position pair explicitly illustrates a missing real-game effect, with baseline reuse disclosed.

**Full raises and short all-ins.** Teach the difference between an increment and a raise-to total. Under the verified [TDA profile](https://www.pokertda.com/view-poker-tda-rules/), a player who already acted needs to face a full increase to regain raising rights; several short all-ins can cumulatively supply that increase. Someone who has not acted is not governed by the same already-acted restriction. The live-hand ruling still belongs to the actual event.

**ICM interpretation.** Store prize-equity answers in money units or normalized fractions of a declared prize pool, not BB. Changing all stack units by one common scale changes no finishing probabilities in standard ICM. Changing the payout vector can change prize equity despite unchanged cards and stacks. Missing other-table stacks are missing model inputs; table capacity does not determine the tournament field. The introductory [ICM source](https://www.pokerstars.com/poker/learn/lesson/icm-and-its-impact-on-tournaments/) supports the stack/payout dependency and omitted-skill/position boundary.

**Algorithm guarantees.** The [CFR paper](https://papers.nips.cc/paper_files/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf) establishes its average-policy result for its declared game, not unrestricted NLH. Perfect recall means remembering one's own past observations and actions; it does not mean knowing hidden cards. The [multiplayer paper](https://arxiv.org/abs/1305.0034) provides the explicit warning against transferring that Nash implication to general multiplayer play.

**Exploitability conventions.** The [MCCFR paper](https://mlanctot.info/files/papers/nips09mccfr.pdf) uses the sum of best-response values in its two-player zero-sum definition. This project's `CONTEXT.md` defines exploitability as half the sum of unilateral best-response gains. Teach the convention and units before comparing numbers; a factor of two can be notation rather than better play.

## Original worked examples with exact answers

The following are independently derived teaching situations, not quotations, solved poker policies or measured engine results. They can anchor worked examples and answer keys without running any training.

### 1. Minimum raise and reopening

On a no-limit street, A bets 4 BB; B raises **to 10 BB**. B's full increase is 6 BB, so the next full minimum raise is **to 16 BB**, not 20 BB.

Separate reopening example, with A/B/C acting in that order: A opens 10 BB; B is all-in to 13 BB; C calls 13 BB. A faces only 3 more BB, less than the full 10-BB opening bet, and cannot raise under this profile. In the alternate sequence A opens 10, B is all-in to 13, and C is all-in to 20, A now faces a cumulative 10-BB increase and regains raising rights. The last full bet remains 10 BB, so A's next full minimum raise is to 30 BB. A player who had not acted would need separate analysis.

### 2. Main pot and side pot

Three players contribute 12, 30 and 30 BB in total, excluding any earlier money for this toy. The main pot is 3 × 12 = **36 BB**, contested by all three live hands. The side pot is 2 × (30 − 12) = **36 BB**, contested by the two deeper contributors. The total is 72 BB. The short stack cannot win the side pot. Folded contributions remain money in pots but folded hands are ineligible to win; ante handling must be stated if added to this toy.

### 3. Class and combo counting

Unordered private-card pairs: C(52, 2) = **1,326**. Hand classes: 13 pocket-pair classes + 78 unordered unequal-rank pairs × 2 suitedness categories = **169**. A pocket pair has C(4, 2) = 6 exact combos, a suited unequal-rank class has 4, and an offsuit class has 4 × 3 = 12. Check the partition: 13 × 6 + 78 × 4 + 78 × 12 = 1,326. Knowing A♠ removes AA from 6 to 3, AKs from 4 to 3, and AKo from 12 to 9. These are counts, not opening recommendations.

### 4. Terminal call price

Heads-up river, no more betting, no rake, chip EV. The pot **before** the opponent bets is P = 12 BB; B = 6 BB to call. Final pot after calling is P + 2B = 24 BB. Required equity, counting split-pot shares, is B / (P + 2B) = **25%**. At assumed 30% equity, call EV relative to folding is .30 × 24 − 6 = **+1.2 BB**. This states a price, not the caller's actual equity and not ICM prize EV.

If a display already includes the opponent's bet and shows 18 BB, use 6 / (18 + 6), not 6 / (18 + 12). Earlier-street equity does not automatically realize at showdown without further costs.

### 5. Conditioned range weights

Before an observed action, assign six equal-weight value combos and four equal-weight bluff combos. Suppose the action occurs with each value combo 100% and each bluff combo 50%. The observed-action masses are six value and two bluff; its conditional bluff share is **2 / 8 = 25%**, not the unconditioned 40%. Remove impossible blocked combos before normalizing. A zero-mass observed event does not define a conditional distribution to fill with invented frequencies.

### 6. A precisely specified polarized river toy

One bettor, one bluff-catcher; pot P = 10 BB; fixed bet B = 10 BB; value always wins when called, bluffs always lose; bluff-catcher beats all bluffs and loses to all value; defender can only call/fold; no raises, no future streets, no rake, sufficient stacks and chip EV only.

To make the bluff-catcher indifferent, bluff fraction among bets is **B / (P + 2B) = 1/3**. Equivalently, bluff:value is **B / (P + B) = 1:2**. These are different denominators describing different quantities.

To make a zero-equity bluff indifferent, fold probability is **B / (P + B) = 1/2**, so call frequency is **P / (P + B) = 1/2**. Check: .5 × 10 − .5 × 10 = 0 BB for the bluff. This defense frequency is a property of this toy, not a universal minimum-call quota for every real range or every street. A poker hand that can win after checking has a different alternative payoff from a worthless bluff.

### 7. Small exact ICM example

Three equal stacks: 100/100/100 chips. Regular prizes: $50/$30/$20, no bounties. Symmetry gives each player's initial prize equity **$100/3**. Hero takes a fair all-in against one equal stack while the third player is unchanged. This is a two-participant gamble in a three-player tournament.

If hero wins, stacks become 200/0/100: hero wins first with probability 2/3, otherwise second, so prize equity is (2/3) × 50 + (1/3) × 30 = **$130/3**. If hero busts, hero receives $20. Averaging the fair gamble gives .5 × (130/3) + .5 × 20 = **$95/3**, a decrease of **$5/3**, despite zero chip EV for the gamble. This is an ICM calculation under stated assumptions, not an unconditional instruction to fold an actual hand.

### 8. Immediate and carried PKO amounts

For an explicitly authored PKO profile with a 50% immediate-cash split, eliminating a player with a $40 bounty pays **$20 cash** and adds **$20 to the winner's carried bounty**. The winner did not receive $40 cash. The future value of the carried balance requires additional tournament modeling. If an active mystery pool contains rewards $5, $5, $20, the mean reward under uniform random envelope selection is **$10**; the $20 maximum is neither a known reward nor its expectation. Inactive stage means no immediate mystery reward under the declared profile.

### 9. Average strategies and error bars

At one information set, two iterations' own-reach weights are .75 and .25, and the local bet probabilities are 0 and 1. The reach-weighted bet frequency is (.75 × 0 + .25 × 1) / (.75 + .25) = **25%**; an unweighted average would incorrectly give 50%. The example illustrates averaging, not a trained poker solution.

For a separate invented evaluation output, an action-EV mean of 0.20 BB with Monte Carlo standard error 0.10 BB gives an approximate normal two-sided 95% interval of **[0.004, 0.396] BB** if the estimator satisfies the relevant large-sample/variance assumptions. Do not call this a 95% bound on equilibrium error; changing ranges, omitted actions, dependence and training error are outside that interval. Comparing actions may require paired-sample covariance rather than subtracting marginal intervals.

## Curriculum caveats to carry into the UI

- Keep rules, exact arithmetic, invented policy examples and approximate solver outputs visibly distinct.
- Do not equate one correct checkpoint, a completed homework checklist, or a course badge with verified playing strength. Written work can have a self-assessment rubric without pretending an algorithm marked its quality.
- Fixed push/fold or opening charts require declared ranges, positions, antes, effective stacks and objective. A prose course should teach these dependencies instead of silently inventing certified charts.
- A matrix class average can hide exact-combo differences and reach weights. An action frequency is not a win probability; an estimated action gap is not realized loss or exploitability.
- Complete remaining-field and payout inputs are necessary for the tournament model. A single table history does not reveal off-table stacks or future blind/PKO evolution.
- No source was used to claim a blanket universally optimal preflop or MTT policy. Native GTO Nexus comparisons and strategy-accuracy tuning remain paused.

## Coverage limitations

This audit verifies the named rules/model dependencies and supports authored exercises. It does not independently grade every eventual lesson, establish every room's house rules, validate the application's solver, or turn a reference's promotional strategy advice into theorem. Sources may change; the TDA version/date above is the verified snapshot used for this curriculum. `NIPS09.pdf` on the Alberta host was inaccessible through the browsing tool; the same original paper was successfully read from author Marc Lanctot's site at the direct link in the registry.
