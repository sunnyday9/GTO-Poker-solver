# Covered opponents: unmatched excess versus a genuine raise

Date: 2026-11-14. Status: **monetary consequence established; exact live declaration convention unresolved in the reviewed official rules**. This is a narrow research result, not a production change or broad solver certificate. New evidence is under `output/solver-accuracy-rules-replay/covered-raise-research-v1/`; no existing receipt-bound artifact was edited.

## Answer to the reported scenarios

Assume the current live wager is100, A has committed100 and is all-in, B has enough chips to reach200, and C can reach at most50 in this round. Ignore prior-street commitments for these capacity comparisons; they still count toward the relevant pots. Assume B is acting in turn and otherwise has an open right to raise.

**B cannot create a contestable wager above100.** If B physically puts out200, at least100 of B's wager is necessarily unmatched, whether C calls all-in or folds. C still pays at most50; it cannot contest a side pot above its own contribution. This follows from table-stakes/matched-pot accounting. It does **not**, by itself, prove that announcing200 is officially prohibited rather than corrected/refunded.

The reviewed TDA and WSOP publications do not explicitly settle that last procedural choice for this precise three-player covered-opponent case. Therefore the seven replay disagreements should presently be described as **raw action-set disagreements over unmatchable excess**, with an unresolved official declaration convention—not seven proven illegal local raises.

| Public situation at B's turn | Monetary consequence | Treatment supported here |
| --- | --- | --- |
| A100 all-in; B faces100; C has live0 plus50 behind | B call100 versus put-out200 changes no contestable amount | Normalize excess to call100 only under a documented model convention; official prohibition not located |
| Same, but B already has live100 and an unacted forced-blind/check option | Put-out200 adds only unmatched surplus; C still faces a maximum50 call | Canonical action can be check; retain C's pending decision |
| B already voluntarily called100; C remains pending; nothing increased the wager | B has no new turn merely because C has not acted | Do not manufacture another action or a fresh raise right |
| C has live40 plus50 behind, total capacity90 | Still cannot contest anything above100 | Compare capacity90, not just remaining50 |
| C has live60 plus50 behind, total capacity110 | C can contest chips above100 | A genuine side-pot decision remains possible; covered-opponent suppression must not apply |
| C can reach101 or150; B's minimum full raise is200 | Part of B's200 may remain unmatched, but C can call above100 or fold | Do not require C to cover the entire minimum raise; normal minimum-raise/reopening rules still apply |
| A100 all-in; B and C each have substantial chips above100 | B can raise and C can call/fold/re-raise when its rights permit | Ordinary side-pot betting; an empty side pot is not a prohibition on betting |

The second row requires an actual pending turn, such as an unacted blind option. A player that has already completed its action is not entitled to act again without an appropriate change in action. The report does not infer that a player's historical100 match automatically creates a pending check option.

## What the official sources establish—and omit

**Current Poker TDA,2026 version1.1, Sept21:** Rule17 requires all-in hands to be tabled after the other players finish betting; it does not say every pending call disappears as soon as only one player could afford a higher wager. Rule16B says **“the uncalled amount will be returned”**, but its explicit context is a bettor whose cards were mucked, not the precise declaration here. Rules44–45 define raise method/size; Rule49 covers reopening; Rule52 says in-turn actions bind. None of these directly states the covered-opponent prohibition or when the excess must be returned. These rules should not be stretched into an explicit ruling they do not contain. [Official current rules](https://www.pokertda.com/view-poker-tda-rules/).

**WSOP2026:** Rule108 likewise returns an uncalled bet/raise in the hand-protection/dead-hand context: **“the uncalled bet or raise will be returned to the Participant.”** The glossary's all-in entry limits pot entitlement to contributed/called amounts; its no-limit all-in language does not by itself resolve whether this redundant raise declaration must be rejected. Rules94–96 address raise method, minimum increments and reopening. Rule70 requires face-up hands once all betting is complete. Thus the publication supports matched accounting and refunds, but not a specific immediate-refund-versus-prohibition answer for the reported case. [Official rules, printed pages17,21,24,35](https://wsop.gg-global-cdn.com/wsop/pdfs/2026-WSOP-Tournament-Rules.pdf).

**Historical TDA illustration,2013 version1.1, printed page12:** the official-hosted all-in addendum describes tabling once there is **“no chance of further betting action”**. It contrasts that with two non-all-in players still having chips, when side-pot betting can continue. This supports distinguishing pending decisions from future contestable betting. It is a historical explanation, not a newly found current rule expressly forbidding B's200 declaration. [Official-hosted longform/addendum](https://www.pokertda.com/wp-content/uploads/2013/08/Poker_TDA_Rules_2013_Version_1.1_Final_longform_PDF.pdf#page=12).

The official TDA download index links the current longform through a Dropbox folder; the web reader exposed no folder contents in this investigation. The current HTML rules and the official-hosted historical addendum were read instead. No third-party Robert's Rules mirror or forum opinion is treated as an official determination. The remaining question is specifically the handling of an attempted unmatched declaration, not whether the extra chips can be won by another player.

## Implementation evidence, not governing rules

Pinned PokerKit0.7.7 (`df801084e55fada19e75971abba9185ac97d3ccb`) permits a raise only if another nonfolded player has `stack + live bet > max(live bets)`. Otherwise its raise validator reports that every other player has folded or gone all-in, although a covered player can technically still have chips pending a short call. This is the exact implementation choice causing rejection here; the wording is broader than the actual financial-capacity test. [Pinned validator](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/state.py#L4819-L4836).

The contemporaneous local snapshot instead checks that at least two nonfolded players have remaining chips, alongside its own raise-right/stack conditions. A covered pending player satisfies that count, so the redundant action appears. Both implementations still need independently qualified transitions/refunds; agreement with PokerKit alone is not a reason to change production rules. The new source manifest pins the read-only local snapshot and PokerKit source bytes.

## Exact authored monetary check and safe next step

`monetary-check.py` compares B100 with B200 across C folding/calling50 and all27 three-player rank/tie patterns. All54 cases have identical final stacks and contestable pots after a100 refund of B's excess. It is independently authored tier accounting, with no production imports. It proves only those monetary calculations. It does not prove declaration legality, refund timing or equivalence of policies that condition on different public action labels.

That last boundary matters: redundant nominal raise labels can act as public signals if C's policy or the range updater treats them differently. A claimed lossless model normalization must map unmatchable declarations to the same canonical call/check history **before** applying continuation policy/range likelihoods, or restrict the compared profiles to invariant behavior. Equal terminal arithmetic alone does not justify claiming that arbitrary existing learned profiles remain unchanged.

Next, retain the seven disagreements and classify their complete public states: current wager, each live bet/remaining stack, pending actor, previous action and reopening right. Prove or reject the **canonical monetary-action** mapping per trace while preserving C's fold/all-in-call decision. If adopting a canonical action space, document it explicitly as that model decision; do not call it a published TDA prohibition. Require an independently sourced exact ruling before making a stronger live-procedure claim.

For a candidate contestable-raise guard, the useful capacity condition is `exists other live p: roundBet[p] + remaining[p] > currentBet`. It is necessary for adding contestable money above the current wager, **not sufficient** for legal raising: minimum increments, actor order, individual reopening rights and other existing rules still apply. Do not replace it with `opponent capacity >= minimumRaiseTo`, cap all wagers to an opponent's stack, or remove genuine all-in/side-pot re-raises. None of this closes the broader GTO objective.
