# Mixed updater enumeration and outcome sampling

Research derivation, 2026-11-16. Scope: qualify the isolated`none`/`first`/`all` traversal formulas, especially`first`; no poker improvement, adoption or multiplayer equilibrium guarantee is implied. Parent allocation/output failures remain in scope. No training or sealed-file changes are part of this audit.

## Primary-source boundary

TexasSolver pin`00f4f16d1c11af53d3b32d04f27432616d50cdde` enumerates action children and forms per-combo updater regrets from child value minus policy value ([action recurrence](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L455-L524)). It is a dense heads-up structural reference, not this sampled multiplayer estimator.

OpenSpiel pin`4956843d7375e29a4c986425c66f897d7ac15340` separates own, opponent and sample reach, corrects sampled child estimates, and uses own reach divided by sampled prefix for updater averages ([outcome recurrence](https://github.com/google-deepmind/open_spiel/blob/4956843d7375e29a4c986425c66f897d7ac15340/open_spiel/python/algorithms/outcome_sampling_mccfr.py#L84-L131)). Its external sampler enumerates updater actions while sampling opponents ([external recurrence](https://github.com/google-deepmind/open_spiel/blob/4956843d7375e29a4c986425c66f897d7ac15340/open_spiel/python/algorithms/external_sampling_mccfr.py#L101-L153)). Its warning about multiplayer averaging and zero-policy opponent prefixes is directly relevant ([warning](https://github.com/google-deepmind/open_spiel/blob/4956843d7375e29a4c986425c66f897d7ac15340/open_spiel/python/algorithms/external_sampling_mccfr.py#L28-L46)). The local positive opponent proposals and updater-only corrected averages must remain; neither reference's entire averaging implementation is copied.

## One frozen-policy episode

Condition on one sampled hidden world/runout and one target. All policy reads use the pre-episode numeric state. Let`w`be its existing world importance,`C`the target's policy reach,`S`the other players' policy reach, and`Q`the product of proposal probabilities on sampled prefix edges. Start`C=S=Q=1`. Enumerated edges never enter`Q`; there is no division by a policy reach. Existing world sampling is separate from action sampling ([weighted sampler](<F:/poker gto solver/src/solver/general-solver.ts:148>)). Do not replace its stratified/sequential-compatible law with evaluation rejection sampling without rederiving`w`.

With terminal return`u_target`, define each recursively returned`G`to include policy/proposal corrections for its sampled suffix:

| Decision | Child prefixes and returned value | Target delta before episode weight |
| --- | --- | --- |
| Sample opponent action`a~q` | Child`(C,S*sigma_a,Q*q_a)`; return`sigma_a*G/q_a` | No numeric target update here |
| Sample target action`a~q` | Child`(C*sigma_a,S,Q*q_a)`; action estimate`H_b=1{b=a}G/q_a`; return`V=sum_b sigma_b H_b` | Regret`w*S/Q*(H_b-V)`; average`w*C/Q*sigma_b` |
| Enumerate target actions | Each child`b`gets`(C*sigma_b,S,Q)`;`H_b=G_b`; return`V=sum_b sigma_b H_b` | Regret`w*S/Q*(H_b-V)`; average`w*C/Q*sigma_b` |

Use positive declared proposals on sampled edges, including opponents. Multiply all accumulated deltas by the one declared linear completed-episode weight when committing. Mode`none`always uses the sampled-target row;`all`always enumerates target decisions;`first`enumerates the first target decision on each path, passes the used flag to every child, and samples later target decisions. The mode/flag changes traversal, not the policy key or legal action menu.

For a finite valid tree and frozen policy, the elementary identity`E[1{a=b}G/q_a]=E[G_b]`proves equality of the sampled and enumerated action-value expectations. Induction handles mixed descendants. Prefix inclusion probabilities cancel`Q`; together with world importance this gives the same weighted full-history regret and own-reach average reference. For deterministic root stratification the world statement uses the declared stratum weights/full cycle, not an IID claim for each individual episode. Sharing the fixed world/runout across siblings preserves these expectations, though correlations and branching change variance and cost. Independent scripted draws must respect each declared conditional proposal; coupling changes require their own qualification.

If a target's earlier policy is zero,`C=0`but counterfactual regret can still be nonzero. If an opponent's earlier policy is zero,`S=0`but target own-reach average can still be nonzero. Positive proposals preserve these visits; do not divide by zero policy or omit the own-reach factor in the average. Enumerate zero-policy target actions too. This argument assumes the complete sampled episode commits; selecting only successful cheap episodes can change its expectation.

## Shared abstract rows and transaction

Different enumerated histories can share an abstract key. Keep one frozen distribution for that key, validate identical actor/menu, and add every history's delta into the same pending row. Never overwrite sibling deltas, deduplicate histories merely by key, commit one sibling early, or cache hidden-world terminal utility by policy key. Apply the episode weight once to the aggregate; explicitly define visits as completed-episode row participation rather than branch count. An independent reference must aggregate the tied histories too. Equality to that operator does not restore perfect recall or a CFR Nash guarantee for the abstraction.

Before poker outcomes, exhaustively enumerate proposal/hidden-world draws on small games for all three modes, zero prefixes, early endings and sibling key collisions. Match literal full-history expected regrets and sums; compare`none`with the sealed deferred baseline at fixed completed work. Include fresh/existing-row numeric and signature limits, late sibling failures, deadline, nonfinite utility/weighted overflow, and menu/actor mismatch. Reject ordinary failed episodes without changing numeric state, signatures, episode/visit counters or traversal RNG. World sampler/clock resumption is a separate contract; catastrophic heap/process failure is a retained resource exit.

## Public first-mode work bound

Assume maximum path length`D`betting-action edges and at most`A>=1`legal actions at any decision. Before the first target decision the traversal is one sampled path. At that decision it creates at most`A`children; the flag makes each descendant a single sampled path. Hence there is at most one branching event in the entire first-mode traversal. If it occurs at depth`l`with`a<=A`children, total calls, including terminals, are at most`l+1+a*(D-l) <= A*(D+1)`. With no enumeration the bound is`D+1`. This is not an all-mode bound.

For valid reachable compiled Holdem states,`D <= sum(initial stacks)+5*N`is a safe loose public bound:

- Each call/raise pays at least one integer chip; total remaining chips never increases during betting, so there are at most`sum(initial stacks)`such actions.
- Each player checks at most once per street. Pending actions reopen only on a higher wager, after which that player owes chips rather than another free check. At most four streets contribute`4*N`checks.
- Each player folds at most once, contributing at most`N`folds. Street advancement adds no separate traversal edge; unmatched refunds occur only at terminal settlement.

These facts follow from [integer config validation](<F:/poker gto solver/src/solver/holdem.ts:26>), [action payments](<F:/poker gto solver/src/solver/holdem.ts:117>), [pending/street advancement](<F:/poker gto solver/src/solver/holdem.ts:145>) and [terminal settlement](<F:/poker gto solver/src/solver/holdem.ts:176>). The fixed-world wrapper preserves one child edge per betting action. The bound does not cover malformed manually constructed states, rebuys/intermediate refunds, extra explicit chance nodes, or arbitrary`GameState`implementations. Validate safe-integer addition/multiplication for`D`and`A*(D+1)`. `A`must bound every possible public menu, including injected recorded actions, not just the root menu.

The bound can be extremely loose. It proves neither time, heap, numeric/menu capacity, recursion-stack safety nor acceptable distinct-world coverage. Separate depth/visit/heap/deadline stops remain explicit failures, never truncated substitute payoffs or absent-attack passes. All-mode enumeration may branch repeatedly and needs a different work forecast or an honestly retained cap failure. Keep new source/weights/draws and all resource outcomes frozen and source-bound; surviving profiles still require fresh conditional responses and actual per-action re-solving validation.

## Proposed operator inspection

Inspected [operator.ts](<F:/poker gto solver/scripts/solver-accuracy-branch-sampling/operator.ts:17>), SHA256`3c23667b0be1131af061a6a5ba0b3088748cf4d479a572e40aef3784a4ca9a5e`, after deriving the equations above. Its [per-key policy cache](<F:/poker gto solver/scripts/solver-accuracy-branch-sampling/operator.ts:29>), [enumeration branch](<F:/poker gto solver/scripts/solver-accuracy-branch-sampling/operator.ts:30>), [sampled branch](<F:/poker gto solver/scripts/solver-accuracy-branch-sampling/operator.ts:38>) and [prefix/average deltas](<F:/poker gto solver/scripts/solver-accuracy-branch-sampling/operator.ts:42>) match this derivation. `ownDepth`advances for every target child and is passed to all siblings, giving the stated first-mode property.

The source prepares all numeric arrays and safe counters, checks the final deadline, then commits built-in menu/numeric operations; its catch restores traversal RNG and preserves diagnostic failed work separately ([preparation/commit](<F:/poker gto solver/scripts/solver-accuracy-branch-sampling/operator.ts:47>)). Catastrophic allocator/process failure is explicitly excluded from rollback. The [bound helper](<F:/poker gto solver/scripts/solver-accuracy-branch-sampling/operator.ts:58>) validates the resulting safe-integer product and includes terminals. No actual estimator or ordinary transaction discrepancy was found in this source review. This child audit did not rerun controls or verify the wrapper's eventual depth/budget configuration; those remain independent obligations.
