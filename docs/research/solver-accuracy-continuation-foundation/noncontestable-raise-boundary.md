# Noncontestable raises: independent rules boundary

2026-11-15. Read-only investigation. Production and all historical evidence are unchanged by this note. Confidence is high in the identified PokerKit boundary and in the proposed canonical contested-action predicate; confidence is lower in calling every physical overage declaration universally “illegal.” Those are different claims.

## Observed discrepancy

The new authored Monte Carlo trace replay reports12matches and4mismatches among16traces. In `mc-slot0-world0-baseline`, six starting stacks are `[2000,2100,2200,2000,2100,2200]`, button5, blinds50/100, ante10. After `2:fold,3:call,4:r:2090`, actor5 has round-bet0, remaining2190, call cost2090. Every other nonfolded player's round-bet plus remaining chips is at most2090. The local engine nevertheless offers its short all-in `r:2190`; PokerKit returns no minimum/maximum raise. The first failing comparison is the legal action boundary, before final payout comparison.

Evidence: `output/solver-accuracy-continuation-foundation/rules-export-v2/artifacts/{fixtures,traces,manifest}.json` and `rules-replay-v1/artifacts/report.json`. This discrepancy is outside the previous exclusions for open-folds, short-big-blind conventions and odd chips. A mismatch alone does not establish which implementation owns the desired game semantics.

## What pinned PokerKit actually does

[PokerKit0.7.7 `state.py`, `_verify_completion_betting_or_raising`](https://github.com/uoftcprg/pokerkit/blob/v0.7.7/pokerkit/state.py) requires another nonfolded player whose `stacks[i]+bets[i]` exceeds `max(bets)`. Otherwise it rejects completion/betting/raising. Its error text loosely says others folded or went all-in; the actual numeric predicate also covers opponents who still have chips but cannot match any incremental wager. The proposed local guard therefore matches source behavior, rather than merely its prose message.

Once that prerequisite passes, no-limit maximum raising is the acting player's own stack plus current bet. This is **not** a general cap to the largest opponent's effective stack. The [0.7.4 changelog entry](https://github.com/uoftcprg/pokerkit/blob/v0.7.7/CHANGELOG.rst) specifically removed effective-stack consideration from minimum bet/raise calculation. `get_effective_stack` remains a separate helper describing how much a player can lose. Do not import that helper as an unconditional raise-amount cap.

## TexasSolver reference and its limit

[Pinned TexasSolver `Rule.cpp`](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/tools/Rule.cpp) stores one shared effective stack and requires equal initial commitments. Its [command-line effective-stack setting](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/tools/CommandLineTool.cpp) adds the initial commitment to the requested stack behind.

In [`GameTree::get_possible_bets`](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/GameTree.cpp), candidate payments are bounded by that shared stack minus own commitment. The final filter retains only payments strictly exceeding the opponent-commitment gap. Consequently, when the heads-up opponent has reached the shared effective stack, no further raise survives. This supports eliminating noncontestable aggression structurally. It does not prove the exact multiway rule for unequal stacks, side pots, reopening or live declarations. TexasSolver's selected sizing/all-in thresholds and raise-count abstraction are also not universal poker laws.

## Primary poker rules: narrower conclusion

The [official2026TDA rules, version1.1](https://www.pokertda.com/view-poker-tda-rules/) require full minimum raises except relevant all-in exceptions (Rule45), and separately govern whether short all-ins reopen prior action (Rule49). Rule50 imposes no raise-count cap in no-limit. Rules16B/67A explicitly return an uncalled amount in their specified discarded/fouled-hand scenarios; Rule17 ends hidden-hand protection once all-in betting action is complete. These provisions support separating contested chips, uncalled overage and betting completion.

I did not find a direct provision on that page declaring every excess physical declaration in this exact multiway configuration illegal. Do not stretch the cited refund examples into that stronger assertion. A room may treat excess chips as an uncalled amount to return, or explain that the only financial action available is call/fold. Dealer interpretation and standardized solver action semantics need not use identical surface descriptions.

## Predicate and semantic recommendation

Alongside the existing acting-player stack, live-player and reopening checks, the predicate

`exists i != actor: !folded[i] && roundBets[i] + remaining[i] > currentBet`

is sound for asking whether **any other live player can contest any incremental wager**. Use round contributions, not total committed chips including antes/prior streets. Exclude folded stacks. Do not require that the other player can match the full minimum raise, and do not lower the minimum raise to their cap.

In the example, an extra100from actor5 can never be called. For fixed subsequent physical call/fold choices, refunding that100gives the same financial settlement as calling2090. However, the local `r:2190` also changes public history, nominal current bet, pending-action bookkeeping and actor all-in status before refund. Opponent policy/range conditioning can react to the different history. Therefore this is **not** evidence that arbitrary old policies or saved histories are realization-equivalent after deleting the action.

Recommended model language: “Do not generate a distinct aggressive betting action when no opponent can contest an increment.” This is canonicalization of the contested betting game, not a new raise cap. A strict action API can reject the alias; a live/history importer could separately normalize an overage to its effective call/refund if that contract is explicitly defined. Neither approach should silently reinterpret old saved strategy metadata or settlement history.

Dry side pots remain valid: an all-in player in the main pot does not prevent two other live players with additional chips from betting against one another. The guard preserves that possibility. If the last potentially contesting opponent folds, or all others' round caps are at/below the current wager, only call/fold or automatic runout should remain as applicable.

## Minimal next checks

1. Reproduce the exact six-player trace and a smaller three-player unequal-stack example; compare actor, call amount, raise availability, pending actions, runout and refunds against pinned PokerKit.
2. Change one live opponent's round cap from `currentBet` to `currentBet+1`. Raises must return, including a valid full minimum raise/own-stack all-in whose unmatched excess would be refunded. This protects against accidental general effective-stack capping.
3. Keep one player all-in in the main pot and two deeper live players: side-pot raises must remain. A large folded stack must not restore raising.
4. Retain short-all-in reopening controls: existence of a contestant cannot reopen an actor whose prior action has not faced a full raise; cumulative full reopening must still work.
5. Compare matched financial outcomes for call versus old overage plus refund, while explicitly retaining their different observations. Version any production game/action change, preserve old saves and source, and rerun the independent trace set and relevant solver/worker checks.

Do not simply exclude these mismatches to promote Monte Carlo results into an independently qualified poker-rules claim. Until the boundary and its versioned handling are resolved, preserve the16trace results and qualify which action game each strategy measurement uses.
