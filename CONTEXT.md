# Multi-table Tournament Poker

**Saved study**:
A hand-specific objective and compute budget, identified by the unchanged source hand and immutable solver request. Multiple studies can exist for one recorded hand.

**Study snapshot**:
Persisted decision strategies and diagnostics for one saved study. A snapshot may be complete or partial; importing a partial snapshot does not resume training automatically. Imported diagnostics remain supplied evidence, rather than newly verified strategy-quality measurements.

**Training checkpoint**:
Saved state of an unfinished solve that can continue previously completed training updates. It is distinct from a study snapshot, which contains computed strategies and diagnostics for review.

This project studies no-limit Texas Hold'em multi-table tournaments, including six-max, nine-max, and bounty formats.

## Language

**Heads-up**:
A poker game contested by exactly two players.

**Multi-table tournament (MTT)**:
A poker tournament played across multiple tables, with players eliminated as they lose their chips and tables consolidated as the field shrinks.

**Table capacity**:
The maximum number of players seated at a table. Six-max and nine-max describe capacity; a table may have fewer active players.

**Field**:
All players remaining in the tournament, including those seated at other tables.
_Avoid_: Table, when referring to the entire tournament field.

**No-limit Texas Hold'em**:
A poker variant in which each player has two private cards and shares up to five board cards. Players make the best five-card hand from those cards, and betting permits wagering an entire remaining stack subject to the betting rules.

**Board**:
The community cards shared by the players in a hand.
_Avoid_: Table, when referring to community cards.

**Combo**:
A specific unordered pair of private cards, such as the ace of spades and king of hearts.
_Avoid_: Hand class, when referring to one specific pair of cards.

**Range**:
A weighted collection of possible private-card combos for a player.
_Avoid_: Single hand, when referring to a distribution over private cards.

**Chip EV**:
Expected value measured in tournament chips.
_Avoid_: Prize equity, when referring to chip value.

**Pot eligibility**:
The players entitled to contest a pot, determined by their contributions and whether they folded. Losing at showdown does not retrospectively remove that entitlement.

**Contribution tier**:
An accounting slice between contribution amounts. Several slices can belong to the same pot when the eligible players are identical.

**Side pot**:
A separate pot contested by a different set of eligible players when an all-in player cannot match further contributions. Folded contribution amounts alone do not create a new side pot.

**Big blind (BB)**:
The nominal big-blind amount for the hand's current blind level. An amount in BB equals its chip amount divided by that hand's nominal big blind; a short all-in blind post does not reduce the nominal blind.

**Ante**:
A forced contribution separate from live blind bets. Antes may be paid by each player or by a designated player, and their amounts relative to the big blind affect the decision's pot and effective stacks.

**BB EV**:
Chip expected value expressed in units of the current hand's big blind. It is not tournament prize equity or an estimate of the effect of future blind increases.

**Prize equity**:
A player's expected monetary payout from the regular tournament prize pool.
_Avoid_: Chip EV, when referring to monetary payout value.

**Independent Chip Model (ICM)**:
A model of finishing-place probabilities and prize equity based on the remaining players' chip stacks and the payout schedule.

**Bounty**:
A reward associated with eliminating a player, separate from the regular prize-pool payout.

**Progressive knockout (PKO)**:
A bounty format in which part of an eliminated player's bounty is paid immediately and part is added to the eliminator's bounty.

**Mystery bounty**:
A bounty format with hidden knockout rewards, subject to an activation stage and a remaining reward pool defined by the tournament rules.

**Hand history**:
A record of a played hand, including the available cards, betting actions, and results.

**Session review**:
Analysis of completed play after a playing session has ended.
_Avoid_: Real-time assistance, when referring to session review.

**Real-time assistance**:
External strategy guidance that informs a player's decisions during play.

**Information set**:
Decision situations a player cannot distinguish using their private cards and public observations. A strategy chooses the same action distribution across those indistinguishable situations.

**Action frequency**:
The probability of choosing an action at a specified decision, conditional on the player's information.
_Avoid_: Winning probability, when referring to an action frequency.

**Shared comparison range**:
The private-card combos with positive range weight and computed strategies in both compared studies at the same decision. A declared reference range supplies the weights for both sides of a comparison.

**Policy difference**:
The reference-weighted mean total variation between two action distributions over the shared comparison range. It requires matching action sets and does not measure exploitability or establish that either strategy is stronger.

**Percentage point (pp)**:
An absolute difference between probabilities expressed as percentages. A change from 20% to 25% is +5 percentage points.

**Estimated action gap**:
The highest available action EV minus the recorded action EV for the hero's exact private-card combo at the same decision and within the same study. It depends on the study's action abstraction and continuation strategies; it is not realized loss, exploitability or a total to accumulate across streets.

**Best response**:
A strategy maximizing one player's expected payoff against fixed strategies for the other players, while respecting the responding player's information.

**Exploitability**:
For this project's two-player zero-sum benchmarks, half the sum of both players' unilateral best-response gains. The value is specific to the declared game and utility units.

**Action abstraction**:
A restricted set of betting actions used to represent a larger poker game. A strategy solved within it is not automatically an equilibrium of the unrestricted game.

**Analysis objective**:
The payoff being optimized for a study, such as chip EV or a change in ICM prize equity plus a declared immediate-bounty model. Different objectives can prefer different actions in the same betting situation.

**Field snapshot**:
The remaining tournament players and their stacks at the start of the studied hand, including players at other tables. It is distinct from the seated players recorded in one table's hand history.

**Immediate bounty cash**:
The part of a knockout reward paid as cash during the studied hand. It excludes the future value of bounty balances carried into later hands.

**Practice attempt**:
A learner's submitted response to a particular exercise. Hints, a revealed answer or previous exposure can make an attempt useful practice without providing independent evidence.

**Independent concept check**:
Two correct, unassisted responses on distinct, previously unexposed assessment cases for the same concept and content version. This is limited evidence within the learning activity, not certification of poker mastery or playing strength.

**Transfer case**:
A changed context that calls for applying a previously learned concept. A case already opened or revealed is no longer unseen in that learning history.

**Self-review**:
A learner's own judgment of written work against a rubric. Recording self-review does not establish the correctness of the reasoning.

**Imported learning history**:
Learning records supplied from a previous workbook or environment, retaining their original provenance. Restoring history does not constitute a freshly observed independent response.

**Final-table practice session**:
A simulated tournament played by one learner and computer opponents, with all remaining players seated at the same table. It has its own played hands and results, distinct from imported hand histories and saved studies.

**Actor view**:
The acting player's own private cards and the public information available at that decision. It excludes other players' private cards and community cards that have not yet been revealed.

**Conditional practice policy**:
An action distribution computed for the acting player's private hand under a declared opponent-range and continuation model. A computed distribution alone does not establish a full-table equilibrium or GTO playing strength.

**Public position**:
A decision defined by revealed cards, public betting history, players and stacks, legal wagers, and declared private-card ranges. It excludes actual opponents' private cards and unrevealed community cards.

**Contestable increment**:
The part of a raise above the current round's wager that at least one other live player can match. An unmatched excess can be refunded without making its announced action or public history equivalent to a call.

**Betting-rule identity**:
The declared rules that determine a game's available public betting actions. Historical and current identities can produce different action trees even when a particular sequence ends with the same awards.

**Policy profile**:
Strategies for the players at the information sets of a declared game. It is distinct from one player's conditional response against fixed opponents.

**Solver input coverage**:
The positions a solver can represent and attempt to compute. Input coverage does not establish equilibrium accuracy or playing strength.
