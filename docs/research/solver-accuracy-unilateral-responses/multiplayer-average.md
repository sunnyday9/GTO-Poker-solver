# A zero-regret multiplayer sequence can have exploitable average policies

This is an exact mathematical counterexample, checked symbolically against `scripts/solver-accuracy-unilateral-responses/prove-multiplayer-average.py`. It does not use poker training results or change the frozen poker protocol. The script was not executed during this audit.

## The three-player game

Each player chooses0or1. If exactly one player chooses a different action from the others, that sole minority player receives+2and each other player receives−1. If all three actions agree, every payoff is0. Every outcome therefore sums to0.

Consider the temporal cycle

`(1,0,0), (0,1,0), (0,0,1)`.

Let `p_i` be the normalized total temporal weight of the profile in which player `i` is the sole1; thus `p_0+p_1+p_2=1`. This permits arbitrary nonnegative iteration weights, including the two weightings in the script.

## External regret of the joint sequence

Player `i` receives+2on weight `p_i` and−1otherwise, for weighted mean `3p_i−1`.

Replacing all of that player's actions with1produces the same payoff: when another player is the sole1in the original cycle, the replacement makes the responding player one of two1s, still receiving−1. Replacing all actions with0instead produces mean `p_i−1`: the formerly sole1profile becomes unanimous, and the other profiles still pay−1.

Consequently the best fixed-action payoff is `3p_i−1`, exactly the actual temporal payoff. External regret is0, both before and after normalization. Randomizing a fixed action cannot improve on the best pure fixed action. This conclusion holds for all the stated weights; it is not an asymptotic approximation.

## Product of the averaged marginals

The averaged marginal for player `i` chooses1with probability `p_i`. Independently combining these marginals loses the cycle's correlation that exactly one player chooses1.

Against the other two independent marginals, let `V_i(1)` and `V_i(0)` denote the payoffs from a fixed1or0. Direct enumeration gives

`V_i(1) − V_i(0) = 2(1−p_j−p_k) = 2p_i`.

For `0<p_i<1`,1is the strict best response. Replacing the player's own averaged mixture with1therefore gains

`(1−p_i) [V_i(1)−V_i(0)] = 2p_i(1−p_i) > 0`.

With uniform cycle weights, each marginal is1with probability1/3. The independent profile gives each player mean0, while a fixed1gives4/9. Each unilateral gain is therefore exactly **4/9**, despite zero external regret of the temporal joint sequence.

## Linearly weighted3000-step cycle

For iteration weights `t=1,...,3000`, each cycle position occurs1000times. Its total weights are

| Player | Iteration-weight sum | Averaged probability of1 | Independent-average unilateral gain |
| --- | ---: | ---: | ---: |
| 0 | 1,499,500 | 2999/9003 | 36,011,992/81,054,009 |
| 1 | 1,500,500 | 1/3 | 4/9 |
| 2 | 1,501,500 | 1001/3001 | 4,004,000/9,006,001 |

The sums total4,501,500, equal to `3000*3001/2`. They match the script's arithmetic-series expressions. External regret remains exactly0by the preceding argument; all three independent-average gains exceed0.44. Linear weighting does not eliminate this witness.

## What this establishes, and what it does not

This refutes a generic inference from zero external regret of a three-player zero-sum temporal sequence to a Nash equilibrium of the product of its averaged marginals. The constructed cycle need not be produced by CFR, by this repository's trainer, or by a poker game.

It is **not evidence that our poker trainer follows this cycle**, **not a proof that every multiplayer CFR run fails**, and **not an identified cause of any measured poker gain**. Finite sampling, incomplete training, observation merging and other implementation effects remain separate possibilities in the poker experiments. The counterexample supplies no numerical bound on them.

TexasSolver's reviewed constructor fixes the player count at two; its best-response code also uses a single `1-player` opponent. See the pinned [constructor](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L26-L34) and [response routine](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/BestResponse.cpp#L64-L70). Those source facts and the counterexample are different evidence: together they explain why a two-player reference cannot supply an automatic multiplayer average-policy guarantee. They do not invalidate a particular measured poker strategy. Continue scope-matching original-game unilateral-gain tests and the separate actual per-action re-solving checks; this mathematical witness cannot replace either.
