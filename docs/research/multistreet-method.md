# Local multi-street analysis method

Implemented 2026-10-31. Engine: `outcome-cfr-abstract-v1`. This is an experimental chip-EV estimator; full-game equilibrium accuracy is unmeasured.

## Public input and chance model

The compiler reconstructs actual forced posts, stacks, action order and minimum raises from each hand. A full recorded blind takes precedence over an inconsistent level header; a short all-in post does not redefine the nominal blind. An empty button seat uses its clockwise boundary, and the recorded big-blind player establishes the preflop action boundary. Illegal or inconsistent actions produce coverage issues rather than invented results.

Each decision contains only cards public at that cursor. Hero cards, showdown cards and recorded future board cards never enter its solving input. Those cards remain available for replay and highlighting. The compiler is checked on five fictional demos and all 62 hands in the optional historical corpus; this is reconstruction coverage, not a claim that those historical hands have been solved.

All 1,326 combos start with equal weight per player preflop. After each recorded action, the acting player's weights are multiplied by the trained frequency of that action and normalized. Board blockers are removed. If the action has zero support, downstream analysis stops explicitly. Player ranges are maintained as factorized weights; they do not represent the complete correlated posterior over all players' hands and prior policies.

At a root, training stratifies over 169 preflop classes or exact board-compatible postflop combos. Opponents' and folded players' cards are sampled sequentially from their weighted ranges with card removal. Products of available-range normalizers correct the sequential proposal weights. Unobserved board cards are sampled from the remaining deck. Folded cards affect removal in this sampled model.

## Strategy training and evaluation

The mathematical reference for outcome-sampling MCCFR is the official [OpenSpiel implementation](https://github.com/google-deepmind/open_spiel/blob/master/open_spiel/python/algorithms/outcome_sampling_mccfr.py), published under [Apache-2.0](https://github.com/google-deepmind/open_spiel/blob/master/LICENSE). Riverlab uses its own TypeScript game interface, stratified root deals, weighted chance proposals and bounded atomic episode updates. Exploration mixes the updating player's strategy with a uniform distribution; counterfactual regrets and policy averages receive sampling corrections. An independently evaluated Kuhn benchmark approaches the known game value and reduces exact exploitability.

Root preflop suit combinations share class policies and action-EV estimates. Postflop roots retain exact combos. Future private observations are abstracted using made-hand category, suit counts, straight connectivity, board pairing/suits, coarse high-card rank and overcards. Earlier abstract observations and the public action suffix remain in information-set keys. This is a coarse card abstraction, with no proved full-game error bound.

Betting uses minimum raises, 50% and 100% pot sizes, all-ins, and the recorded root action, with a configured aggression cap. Every legal unabstracted wager is validated independently of this cap. The finite betting action set is not unrestricted NLH. Multi-player CFR has no general two-player zero-sum Nash-convergence guarantee.

After training, a separate seeded evaluation freezes the average strategy and samples continuations for every covered root action. It exports weighted action EVs, actual rollout counts, effective sample sizes, approximate Monte Carlo standard errors and the proportion of continuation decisions falling back to uniform play. These errors quantify sampling variation only. They do not bound abstraction error, strategy error, range-model error or multi-player exploitability. Low training budgets can leave policies near uniform. A single sweep establishes root coverage, not useful strategic accuracy.

## Heads-up river specialization

For eligible heads-up rivers with consistent nominal blinds, the existing shared-tree vector CFR engine trains one finite river game from propagated live-player ranges and inspects recorded paths. It evaluates exact card combinations and finite-tree best responses, with measured exploitability. Earlier range estimates remain approximate. Folded-card bunching is omitted in this two-player specialization. EVs are shifted to net chip change from the player's stack at the beginning of the hand; the integration audit verifies that folding loses exactly prior investment, including antes and earlier streets.

## Job lifecycle and budgets

The local Node server runs one child process at a time. It persists results after completed decisions under ignored `.local/session-jobs/`, keyed by hand identity, engine and settings. Reloading or closing the browser does not stop computation. Restarting the server restores the queue, reuses completed decision results and retrains an interrupted decision. Regret accumulators are not checkpointed mid-decision. A partially computed exact river is recomputed from its street root.

Quick, Study and Deeper Study profiles set training passes, seconds per decision, evaluation rollouts and information-set bounds. The time budget limits training after a minimum complete root sweep; evaluation and serialization add time. No completion-time guarantee is made. Profile changes invalidate displayed results and cancel earlier pending jobs. Cancellation guards reject late results. Removing a hand while the backend is available purges all its local job configurations and results; browser-only removal while the backend is unavailable cannot erase its disk cache.

## Remaining work

This implementation covers recorded decisions through all streets, including multiway sampling, but is not a comprehensive MTT equilibrium solver. The separate terminal-valuation adapter now supports experimental ICM and declared immediate KO/PKO/mystery reward objectives. It does not model future bounty opportunities, future PKO balances or full tournament dynamics. Better range inference, public/private abstractions, native acceleration, larger-game independent benchmarks, uncertainty calibration and measured approximation quality remain necessary before strong GTO claims.
