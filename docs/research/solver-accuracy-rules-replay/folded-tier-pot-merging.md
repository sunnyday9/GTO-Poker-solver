# Folded contribution tiers must not manufacture side pots

Date: 2026-11-14. Status: **rules-backed settlement defect in the stated folded-blind case; production reproduction/repair belongs to the parent task**. This report independently checks the rule interpretation and arithmetic. It does not change production, historical evidence or the broad GTO verification status. New source receipts and authored calculations are in `output/solver-accuracy-rules-replay/folded-tier-research-v1/`.

## Finding and its primary-source basis

**The stated21-chip pot should split7/7/7.** A/B/C each contributed6 and remain eligible; D contributed1 then folded; E contributed2 then folded. The three live AK hands tie on QJT45. There is no shorter live all-in player restricting anyone's entitlement: every chip is contestable by A/B/C. The bookkeeping slices5,4,12 therefore do not represent three distinct main/side pots. Treating each slice as an independent split manufactures repeated odd chips and changes the required equal division.

This is an inference from authoritative published definitions and equal-split rules, **not a verbatim published ruling on this exact hand**:

- PokerStars' own rules define folded contributions as **“Dead money”** and define the pot as all committed chips; its split-pot rule divides tied hands equally. Its side-pot explanation links a separate pot to an all-in player unable to match further betting. Folded blind heights alone do not satisfy that condition. [Official general rules, The Pot/Poker Actions](https://www.pokerstars.com/poker/games/rules/), [official side-pot/split-pot definitions](https://www.pokerstars.com/help/articles/poker-rules-master/217456/).
- WSOP Online's house rules require an even division among tied winners. Their All-In Players section constructs side pots for further wagering beyond an all-in player's capacity. Its explicit100/120/200 example yields a300 main pot eligible to all three and a40 side pot eligible only to the latter two. That is a change in eligible contestants, unlike the folded1/2 blind slices here. [Official NJ house rules, Split Pots and All-In Players](https://wsoponline.com/nj/legal/house-rules/).
- Current TDA Rule23 states **“Each side pot will be split separately.”** WSOP2026 Rule74 gives the same instruction, and its glossary says genuine side pots are **“never combined with the main pot.”** These provisions preserve actual all-in side pots. They do not turn every historical contribution height of a folded hand into an independently rounded pot. [Official TDA2026 rules](https://www.pokertda.com/view-poker-tda-rules/), [official WSOP2026 rules, printed pages18/39](https://wsop.gg-global-cdn.com/wsop/pdfs/2026-WSOP-Tournament-Rules.pdf).

Unlike the earlier covered-opponent raise question, this conclusion does not depend on an unresolved live-declaration/refund convention. Total21 divides exactly among its three eligible tied winners; no residual odd chip exists.

## Independent arithmetic and the essential counterexample

With button C, the project's clockwise tied-winner order is A,B,C. The independently authored `tier-check.py` reproduces the accounting comparison without importing production or PokerKit:

| D/E status, contributions6/6/6/1/2 | Contribution slices and eligible contestants | Correct pot grouping | Awards under the project's odd-chip convention |
| --- | --- | --- | --- |
| D/E folded | 5:ABC;4:ABC;12:ABC | One21 pot, eligibleABC | A7/B7/C7 |
| D/E remain live short all-ins, with losing hands | 5:ABCDE;4:ABCE;12:ABC | Three genuine pots, retaining those distinct eligibility sets | A8/B7/C6 |

In the first row, separately rounding5/3,4/3 and12/3 gives8/7/6. This is the erroneous bookkeeping result. The second row is a necessary preservation control: even though A/B/C win every pot and total21 is divisible by3, the actual pots have different contestants and must remain separate. Its stated8/7/6 arithmetic uses the project's one-extra-chip-to-successive-winners convention; the primary-source conclusion needed here is that the three genuine pots cannot be pooled merely because their winners happen to match.

**Merge by identical pot eligibility, not by identical winners.** Eligibility is established by contributions and folds before showdown ranking, mucking or automated hand killing. Losing a showdown does not retrospectively erase a real side-pot boundary. Refunds for an unmatched single contribution must also remain refunds; a one-player refund is not an ordinary contestable pot available for merging.

The independent script records both examples and assertions in `tier-check.json`. The parent separately owns the actual production/PokerKit replay and any source repair. Package agreement is corroboration only: pinned PokerKit's pot builder merges adjacent amounts when their eligible player-index tuples are identical. This is consistent implementation evidence, not the source of the governing rule. [Pinned PokerKit0.7.7 pot construction](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/state.py#L2875-L2901).

## Why adjacent merging is sufficient

For an ordinary single-board Hold'em terminal state, let `c_i` be each player's total matched contribution and F the nonfolded players. At contribution height t, the eligible set is

`E(t) = { i in F : c_i >= t }`.

As t increases, sets can only shrink: `E(t2) ⊆ E(t1)` whenever `t2 > t1`. Consequently, if two nonadjacent slices have the same eligible set, every intervening slice has that same set. An `ABC → AB → ABC` pattern is impossible under this construction. Identical-set runs can therefore be coalesced with one adjacent pass; there is no need for a global search that jumps over a genuinely different pot.

The script checks nesting and the equal-endpoints property over96,875 static combinations: all five-seat contribution vectors0..4 and all nonempty live masks. This includes unreachable poker states and validates the set arithmetic, not betting legality. The general nesting argument is the proof; the enumeration is a useful implementation check.

This argument assumes the same nonfolded set and the same contribution-based eligibility model throughout the calculation. Multiple boards, high/low halves, rake layers, bounty allocations or post-ranking hand elimination are separate dimensions. Do not use global winner-based merging, and do not let showdown filtering rewrite pre-established pot eligibility.

## Concrete repair acceptance implications

The parent can now treat the folded-blind7/7/7 fixture as a rules-backed red-capable settlement test, alongside the live-short-all-in preservation case. Test both button rotation and other tied-winner subsets, unequal live all-ins, folded contribution levels inside real pots, and unmatched refunds. A repair should coalesce accounting slices with identical eligible contestants **before** integer award allocation while retaining accurate contributor/refund metadata.

Keep independent terminal references independent: an authored evaluator that repeats the same per-tier rounding mistake cannot validate the repair. Check pot eligibility and total awards against a separately implemented grouping rule or independently authored expected fixtures. Retain the earlier349,632-state audit as dated evidence; this newly discovered semantic case requires new results and a new scope rather than rewriting that audit's receipt.

This repair would address one concrete payoff defect. It does not establish convergence or settle the remaining hidden-range, preflop, ICM and whole-hand strategy-accuracy gaps.
