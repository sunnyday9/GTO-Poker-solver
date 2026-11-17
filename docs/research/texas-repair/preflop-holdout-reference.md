# Fresh independent preflop holdout references — 2026-11-13

Status: both exact full-deck reference computations completed. Inputs, original ranking/enumeration source, runner, resource bounds and reused ranking-conformance identity were frozen **before either reference outcome**. No production engine or historical benchmark changed. These are independently generated preflop references, not TexasSolver outputs or candidate test results.

## Frozen scope and results

The two new matchups are `KdKh` versus `JcJs`, and `AsQs` versus `KhKc`, with weight 1 for each exact private hand. They change ranks/hand types from the earlier AsAd/QcQd development case; neither is a suit-only permutation of that case.

Every unordered five-card board from the 48 non-private cards has equal probability. Each matchup enumerated all **1,712,304 boards**, with no Monte Carlo, pruning or suit isomorphism.

| Exact matchup, first hand listed | First-hand wins | First-hand losses | Ties | First-hand equity | First-hand SB call EV |
| --- | ---: | ---: | ---: | ---: | ---: |
| KdKh / JcJs | 1,381,416 | 324,786 | 6,102 | 461,489 / 570,768 = **0.8085404227286743** | **+1.2341616909146973** |
| AsQs / KhKc | 546,637 | 1,158,934 | 6,733 | 122,223 / 380,512 = **0.3212066899335632** | **−0.7151732402657471** |

Both references exited 0, with empty stderr and no source drift. Enumeration took approximately **46.937 seconds** and **45.719 seconds**, respectively, below their separate 120-second limits. The runs used separate `CREATE_NO_WINDOW`, below-normal-priority processes and isolated artifact working directories, without owner inputs.

## Legal root decisions, orientations and buttons

Every derived control uses starting stacks `[2,3]`, SB1, BB2, no ante, no board and no voluntary action prefix. The button is the small blind. Only fold/call is legal: one player becomes all-in after the call and the other cannot add an unmatched wager. The called pot is four chips, with one chip retained outside the pot.

For the small blind's equity `q`, original-stack net values are `fold=-1`, `call=4q-2`, so the threshold is 25%:

- KK versus JJ: **KK calls**, **JJ folds**. JJ's call EV is −1.2341616909146973, worse than folding for −1.
- AQ suited versus KK: **both hands call** in their respective seat orientations. AQ's negative call EV −0.7151732402657471 still exceeds the fold EV −1; KK's call EV is +0.7151732402657471 using the exact rational complement.

`results.json` provides eight exact-derived root controls: two matchups × both private-hand seat assignments × both button assignments. These are **two underlying independent equity matchups**, not eight unrelated equity experiments. For button0 the big blind at seat1 retains the uncommitted chip. For button1 the small blind at seat1 retains it. In neither case is an additional committed-contribution refund owed. The control baseline is final stacks minus original `[2,3]`; both players' net values sum to zero.

The earlier AsAd/QcQd cases remain development evidence after method selection. These fresh reference inputs were separately frozen; a candidate quality claim additionally needs its own frozen candidate identity and recorded evaluation.

## Reproducibility and provenance

Root artifacts: `output/texas-repair/preflop-holdout/`.

- `manifest.json` binds both per-case freezes before outputs. SHA256 **`b73f3c7e320cdb4315a96c6512673d6fa08c621860321773ce21076d51a58ad3`**.
- Each case directory (`kk-jj/`, `aq-kk/`) contains frozen `input.json`, `rank_reference.py`, `run_frozen.py`, ranking vectors/validation, `freeze.json`, full raw stdout/stderr, `equity-result.json` and `receipt.json`.
- Ranking/enumeration source is byte-identical to the original independent source, SHA256 `58fa02ebb44526c4b6cf5d6288c29d0ef1b17b32d86dc4e02ad0d1a9e29c840b`. Its 1,000-vector comparison against the independent 21-five-card-subset ranker plus four literal category checks was reused byte-for-byte. Prior equity/strategy outcomes were not reused.
- The runner verifies the staged freeze, refuses overwriting results, applies an outer 120-second deadline, and retains any resource exit. The enumerator has its own earlier cutoff. Both completed all boards in this run.
- `derive_controls.py` verifies freeze/result receipts and board totals, then derives both-button/orientation controls directly from integer win/loss/tie counts using exact rational arithmetic. It imports no production poker code. Its source hash is retained in the derived result.
- `results.json` binds both complete reference results and supplies the eight expected controls. SHA256 **`699dbf43d65117774ba086d5eff2d77d7df0273d01610843d9501084b4a74668`**.

| Case | Per-case freeze SHA256 | Exact equity result SHA256 |
| --- | --- | --- |
| kk-jj | `d4fe5815eaa39daaffae9327c4c6ef177fa03c49f2ba302bf3389fa1dab9c052` | `fa79f0e6cd920cab5abf299d842cdadd4f032069f33c34e81254e8ed3e8cb163` |
| aq-kk | `1e5f70a9d0c2417a60609575ff7125bce478953b1fc028214f8c5dad8f224851` | `dfccbb787814ae1038d18e848b0882e1cef4e0893bb959bd34986e002498a1cd` |

To reproduce, stage the unchanged original sources and new versioned inputs in a fresh artifact directory, create new pre-outcome manifests and run that directory's `run_frozen.py`. Never overwrite these outcomes.

These references test legal preflop accounting, exact blocker removal/equity and a shallow strategic decision. They do not validate ordinary-depth preflop betting, broad private ranges, postflop continuation decisions, active multiplayer, ICM or bounty strategy. See [the original independent preflop method](preflop-reference.md) for the ranking/conformance and DCFR/TexasSolver boundaries.
