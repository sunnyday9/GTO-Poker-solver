# Practice policy feasibility audit · 2026-11-03

**Historical pre-repair audit.** The later [policy repair](../validation/practice-policy-repair-2026-11-03.md) replaces uniform range resets, the one-raise lookahead and opponent training against a fixed acting hand. Strategic quality remains unmeasured; this original audit preserves the earlier implementation context.

Source inspection: `src/solver/holdem.ts`, `session-solver.ts`, `outcome-cfr.ts`, `node-strategy.ts`, `tournament-value.ts`, `icm.ts`; public-prefix contracts in `analysis/session-model.ts`.

## Available capability

HoldemState accepts arbitrary legal integer raises independently of its action abstraction. It owns every dealt card; its observation method alone is not enough to make passing the entire state to a bot safe. Practice therefore builds an explicit actor DTO in `src/practice/session.ts`; only that DTO crosses into `policy-worker.ts`. Actual other holes, deck/runout and deal RNG never cross. Policy RNG uses a separately generated seed. Restored records are legal-replayed, and restored policy metadata is marked supplied evidence.

MultiStreetDecisionSolver samples independent compatible opponent/folded cards and new future boards. OutcomeCfr supplies genuine regret-trained average-policy distributions. Practice samples those frequencies. There is no pretrained artifact, external service or heuristic replacement.

The practice adapter deliberately fixes the acting combo to concentrate a small interactive compute budget. This conditions simulated opponent training on that combo, rather than solving a coherent full-range profile. Opponent ranges restart uniformly at each decision, without action-conditioned propagation. These limitations can create weak, excessively aggressive or near-uniform play. It is **not** safe subgame solving, a full-table equilibrium, or verified GTO. Conditioning is a declared model limitation; no actual hidden opponents/future cards enter the provider.

Live betting is unrestricted NLH; simulated actions are minimum/half-pot/pot/all-in with one aggressive action per future street. Existing card-feature abstraction remains. Budget is 32 root passes, a nominal 1-second training deadline checked between passes, 12,000 information sets, two evaluation rollouts per action, and a 6-second worker watchdog. Evaluation overhead is outside the nominal training deadline; timeout stops instead of substituting another strategy. Unknown continuation information sets use the existing uniform default, reported as fallback rate. Root coverage is not strength evidence.

Prize mode uses exact small-field subset ICM on the simulated terminal stacks and assigns simultaneous-bust prizes separately. All remaining players are seated; payouts are generic prize units. Fixed blinds, no bounties or future tournament/blind dynamics. Chip EV is a distinct objective. Exact ICM arithmetic does not establish equilibrium strategy quality.

The existing finite heads-up river solver can measure exploitability only in its declared finite chip-EV game. Practice does not use or inherit that certification, even after the table reaches heads-up.

## Primary sources and justified claims

- [Original CFR paper, Zinkevich et al.](https://proceedings.neurips.cc/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf): regret/equilibrium relationship under the paper's game assumptions, not a full-game accuracy certificate for this adapter.
- [Regret Minimization in Multiplayer Extensive Games, IJCAI 2011](https://ijcai.org/proceedings/2011/473): multiplayer behavior differs from two-player zero-sum guarantees.
- [OpenSpiel algorithms](https://openspiel.readthedocs.io/en/latest/algorithms.html) and [official outcome-sampling implementation](https://github.com/google-deepmind/open_spiel/blob/master/open_spiel/python/algorithms/outcome_sampling_mccfr.py): mathematical/software reference for the existing trainer, not independent verification of Riverlab practice.

## Remaining exact-GTO requirement

Unmet. Required future evidence includes a coherent multiplayer range/policy model, appropriate multiplayer unilateral-deviation/Nash-gap analysis or independently validated policy artifacts, abstraction and off-tree action handling, ICM objective identity, and held-out evaluation. No convergence, exploitability, player-strength or human-learning score was measured here. Native/external benchmarks, tuning and long-running research remain paused.
