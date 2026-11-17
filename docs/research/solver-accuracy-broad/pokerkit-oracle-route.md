# PokerKit: qualified rules-oracle route

Date: 2026-11-14. Status: **minimal API probe passed; adapter and broad solver accuracy remain unverified**. PokerKit is a practical independent multiplayer NLHE rules/hand-ranking implementation. This probe evaluates rules and chip awards; it supplies no equilibrium, exploitability or independently qualified ICM result. Use it to cross-check representable betting/settlement semantics, with the exclusions below. No production source, v5 frozen scope or historical result was modified.

## Identity and execution receipt

The official package is **PokerKit0.7.7**, Python≥3.11, no declared runtime dependencies, with a platform-independent `pokerkit-0.7.7-py3-none-any.whl`. Its SHA256 is `4e946cc5c48558a9a4583f3a00f13960bd5b719144643104642031552c59ec76`. Official tag `v0.7.7` resolves to **`df801084e55fada19e75971abba9185ac97d3ccb`**. The license is MIT; preserve its notice if redistributing code. [Official release metadata](https://pypi.org/project/pokerkit/0.7.7/), [pinned source](https://github.com/uoftcprg/pokerkit/tree/df801084e55fada19e75971abba9185ac97d3ccb), [license](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/LICENSE).

Installed only that verified wheel, with `--no-deps --no-compile --target`, into new task-owned `C:\Users\Zixuan Zhou\AppData\Local\Temp\codex-pokerkit-oracle-20261114-mioahb07`. Pip ran with `CREATE_NO_WINDOW`; no owner data, browser, GUI or project dependency was used. Installed `state.py`, `games.py` and `utilities.py` are byte-identical to the pinned GitHub source. Receipts, wheel, raw source, hashes, authored script and results are under `output/solver-accuracy-broad/pokerkit-research-v1/`:

- `pypi.json`, `source-pin.json`, `source-manifest.json`, `install-receipt.json`.
- `api-probe.py`, `api-probe.json`, `api-probe.stdout.txt`.

The final probe ran successfully under observed Python3.12.10. Two development attempts had incorrectly constructed odd-chip fixtures (a call was encoded as a raise, then an ante-trimming refund left another call pending); those were fixture errors, not package defects. The final fixture avoids those ambiguities.

## Minimal replay API

The state factory takes automations, ante-trimming flag, antes, blinds, minimum bet, starting stacks and player count. Set tournament mode explicitly. Do **not** automate hole/board dealing or burning for a fixed-card audit. [Pinned factory signature](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/games.py#L632-L653).

```python
from pokerkit import Automation as A, Mode, NoLimitTexasHoldem

autos = (A.ANTE_POSTING, A.BET_COLLECTION,
         A.BLIND_OR_STRADDLE_POSTING,
         A.HOLE_CARDS_SHOWING_OR_MUCKING, A.HAND_KILLING,
         A.CHIPS_PUSHING, A.CHIPS_PULLING)
s = NoLimitTexasHoldem.create_state(
    autos, True, 10, (50, 100), 100,
    (1000, 1000, 1000), 3, mode=Mode.TOURNAMENT)
for hand in ('AsAd', 'KsKd', 'QsQd'):
    s.deal_hole(hand)
assert s.actor_index == 2
assert s.stacks == [940, 890, 990]
s.fold()                 # player2
s.check_or_call()        # player0 calls50
s.check_or_call()        # player1 checks
s.burn_card('??')        # explicit unknown burn; no random card selection
s.deal_board('2c3c4c')
# After the flop's actions: burn_card('??'), deal_board('5c');
# after turn actions: burn_card('??'), deal_board('7h').
```

`deal_hole(cards, player_index=None)` accepts explicit per-seat cards; `deal_board(cards)` accepts the next street's cards. Query `actor_index` before every action. `fold()` folds; `check_or_call()` returns the **additional chips paid**; `complete_bet_or_raise_to(amount)` takes a **total live wager for this round**, excluding prior-street contributions and antes. Use `can_fold()`, `can_check_or_call()`, `can_complete_bet_or_raise_to(amount)`, and min/max raise-to properties before replaying an action. The probe stores exact inspected signatures and operation records. [Pinned dealing operations](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/state.py#L3845-L4010), [raise-to implementation](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/state.py#L4989-L5066).

The actual local probe is runnable without activating or altering project dependencies:

```powershell
python output/solver-accuracy-broad/pokerkit-research-v1/api-probe.py
```

It reads the isolated target from its receipt. That C: target is temporary; reproduce installation from the verified wheel/receipt if it is removed.

## What the authored fixtures actually establish

All values below are observed package outputs from `api-probe.json`, not a claim that a full adapter passed.

| Fixture | Observed result | Qualification boundary |
| --- | --- | --- |
| Uniform ante10, SB50/BB100, three stacks1000 | Stacks940/890/990; live bets50/100/0 | Separates antes from live bets |
| Designated BB ante90, trimming=False | Payoffs−50/−190/0; live bets50/100/0 | Common/dead-ante convention; qualify side-pot meaning separately |
| Same designated ante, trimming=True | Unmatched ante is refunded; no90 contribution remains | Wrong flag for BBA; not an interchangeable representation |
| Four players: open300, call300, short all-in400, next player calls400 | Original opener cannot raise | Prior full increment200, faced only100 |
| Same sequence with all-in500 | Original opener may raise to≥700 | Full200 increment reopens |
| Six players:300, all-in400, caller400, all-in500, calls500 | Original300 bettor may raise to700; after it calls, the400 caller cannot raise | Cumulative shorts handled differently for each player's amount faced |
| Short SB30, nominal BB100 | Others call100; minimum raise-to200 | Tested initial betting/call sequence only |
| **Short BB60**, SB50, nominal BB100 | Others call60; minimum raise-to160; raise-to100 rejected | **Does not match local nominal-BB semantics** |
| All-in stacks100/200/300, AA/KK/QQ, board2c3c4c5c7h | Final stacks300/200/100; chip payoffs+200/0/−200 | Main/side pot and unmatched100 refund work on this fixture |
| Four players, contributions3/2/3/3; BB folds; three AK hands tie on QcJcTc4h5h | Pot11 awards5/0/3/3 | **Does not match local odd-chip distribution4/0/4/3** |
| Two-player dealing | PokerKit index1 is SB/button, index0 BB; actor1 preflop | Requires HU-specific seat mapping |
| Nine-player dealing | Index0 SB, index1 BB, first actor2 | Dealing/initial betting only, not nine-player settlement validation |

The cumulative-short fixture specifically avoids accepting a simple global reopen flag as sufficient: the300 bettor faces200 and can raise, whereas the intervening400 caller faces100 and cannot. Its records include every before/after state, not just the final boolean.

## Settlement inspection and explicit exclusions

To inspect settlement, omit `CHIPS_PUSHING` and `CHIPS_PULLING` from automations. Save `list(s.pots)` **before board/showdown processing**, because automated hand killing can remove players who cannot win. Each `Pot` supplies amount and eligible player indices. After dealing the board, loop `push_chips()` while `can_push_chips()`, then `pull_chips()` while `can_pull_chips()`. `ChipsPushing.amounts` is the award vector; final `stacks` and `payoffs` are chip results. The probe's unequal-stack example records main300 eligible0/1/2 and side200 eligible1/2 before the board; unmatched100 is already returned rather than represented as another contestable pot.

Pot objects may merge adjacent contribution tiers with identical eligible sets. Compare total contestable amounts and eligibility, allowing equivalent tier merging and separate refund bookkeeping. Do not require the same pot count or treat post-hand-killing eligibility as original eligibility. [Pinned pot construction](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/state.py#L2841-L2903).

Three gates require special treatment:

1. **Incomplete big blind:** local `HoldemState` preserves nominal currentBet100 and minimumRaiseTo200 when BB can post only60. The package probe calls60/raises160. Keep these cases explicitly unsupported for direct action equivalence; do not change local arithmetic to make the package agree.
2. **Odd chips:** package settlement adds the whole tied-pot remainder to its first winning index. Local settlement orders winners clockwise after the button and gives one extra chip to successive winners. The11-chip three-way tie differs even after correct seat mapping. Seat rotation also matters when remainder1. Exclude those comparisons, or independently allocate integer chips after taking only PokerKit's ranks/pot eligibility. Its `divmod` hook does not identify individual winners and is not by itself a general fix. [Pinned award allocation](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/state.py#L6150-L6195).
3. **Ante convention:** use True for tested uniform trimmed antes, False for nonuniform BBA/common-ante semantics. The source documents that distinction; it affects pot eligibility as well as posting. A BBA representation is not automatically equivalent to treating the same chips as a player's matched contribution. [Pinned ante contract](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/state.py#L935-L959).

For arbitrary local button b with n≥3, rotate local seat `(b+1) mod n` to PokerKit0, next to1, and button to n−1. HU instead maps button/SB to PokerKit1 and BB to0. Rotate holes, stacks, antes, actions and results together. This is an adapter proposal supported by the two tested initial layouts; exhaust all button positions before acceptance. Do not rewrite package internals or local production rules merely to force equivalence.

## Next actionable check

Build a new **read-only replay adapter** for authored preflop-to-terminal traces, starting with these exact probes and an explicit unsupported-case list. At every action compare seat/actor, live wager, chips paid, remaining stack, call amount, min/max legal raise-to and reopen status. Compare pot eligibility before hand killing and final conservation/awards only under matching ante/odd-chip/incomplete-blind semantics. Include full legal integer-wager queries, not merely the solver's size menu.

Then use PokerKit ranking and pot eligibility as independent inputs to the existing authored settlement audit, with the local odd-chip convention allocated by a separately reviewed wrapper where needed. This would provide an independent rules/ranking implementation without pretending identical integer-award conventions. Preserve the existing349,632-state audit and its source identity; any expanded replay sweep gets a new scope and receipt.

Acceptance must say exactly which traces/operations matched and which were unsupported. A rules comparison cannot grade strategy or turn approximate attacks into an equilibrium certificate. The broader hidden-range, preflop, ICM and whole-hand GTO objective remains open as documented in [the verification frontier](verification-frontier.md).
