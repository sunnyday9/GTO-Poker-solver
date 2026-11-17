# TexasSolver reference battery — 2026-11-13

Status: reference generation and all planned comparison slots complete; accuracy fails in measured scope and wider support remains unverified. An execution-exit anomaly is retained below, with separate artifact and saved-policy audits. This work evaluates the existing shared `general-profile-hybrid-cfr-v2` engine; it does not replace practice with the old standalone river solver or tune production parameters on test outcomes.

## Reference identity and execution

The user selected [bupticybee/TexasSolver](https://github.com/bupticybee/TexasSolver) as an alternative to GTO Nexus. Its official console release can solve authored input files and dump strategies without a GUI. The Windows v0.2.0 archive SHA256 is `0a9122fa0cd9384e6c1cbe0492e8a3b8ac7809890c649e1a53f77a59d6d50a7c`; `console_solver.exe` is a Windows console-subsystem executable, SHA256 `8b74cd6f687387a9ea6c567591642cfe0bfca88360a1748ff7c7db769d0c5c1a`. The full-deck rank resource SHA256 is `4b68eee7bd91224157b125aad7429bf25cedd96370bcd228f316058d197afba2`.

Downloaded console source is independently pinned to `02c8021ee1307c18aa1e76b772c6ae1451601bc6`; it is a source-inspection aid, not a claim that the old release binary was built from this newer commit. The release archive and source archive have separate receipts. No third-party engine code was copied into production. [Capabilities and primary-source links](reference-capabilities.md).

`scripts/texas-reference-run.py` executes only the console binary, with `CREATE_NO_WINDOW`, inherited OS dialog-suppression flags, no interactive stdin, one solver thread, an explicit timeout, authored inputs and fresh output directories. It records binary, resource, input, raw stdout/stderr and every strategy-dump hash. No GUI executable, owner job/history/profile, account or vendor contact is used.

## Frozen coverage

The primary battery has **120 external reference cases**:

- All three postflop streets and eight board families: dry, connected/draw-heavy, monotone, paired, trips, wheel, flush completion and a royal-board control. A family label describes its authored runout; earlier-street prefixes can have different immediate texture properties.
- Single-class controls, unequal range weights, larger ordinary ranges and reversed asymmetric seat assignments. Both players and every exported public continuation are queried, including counterfactual branches.
- One-chip-behind small games, plus river roots with 4, 20 and 100 chips behind. Deeper cases must pass decoded tree conformance rather than assuming that matching sizing labels imply the same game.

A separately frozen **48-case challenge battery** adds polarized/draw ranges and symmetric mixed-strength ranges on every board family/street. Its cases were frozen before inspecting candidate strategy outcomes; it addresses limitations of dominance-heavy controls without modifying the candidate.

The requested input grid additionally contains **2,272 compiled configurations**: 2–9 players, four streets, chip EV/ICM, every button and acting seat. This is input coverage only. It is not 2,272 external equilibrium references.

TexasSolver's inspected console exposes **heads-up postflop chip EV**. It supplies no matched preflop, active multiway, ICM, bounty or multiway-side-pot reference through this route. There is no exhaustive test of all Hold'em situations, blind/ante structures, continuous wager sizes or tournament futures. All 64 ordinary-practice scope cells remain ungraded.

## Method and acceptance limits

Each candidate run uses the actual shared engine at its production limits: 5,000 ms, 100,000 updates and 60,000 information sets, seeds 41 and 1009. Resource exits and uniform untrained rows remain in the recorded profile. A profile is trained once from its public root; queries do not re-solve individual hands or observations.

These are solver-phase benchmarks at declared public ranges. End-to-end practice belief reconstruction and repeated resolving over complete played hands are not certified. The two single-thread comparison processes ran concurrently, so wall-time training reflects concurrent host load. No isolated throughput or causal speed claim is made.

The external runs use 501 maximum iterations, a requested 0.01%-of-pot stopping target, one thread, disabled suit isomorphism and full future-street dumps (flop 3, turn 2, river 1). Native convergence output is retained but is not the accuracy pass criterion: the last printed metric may precede the exported strategy.

The independently written finite evaluator enumerates card removal, future runouts and both players' information-respecting best responses. It pools hidden opponent hands before maximizing an action, preventing a responder from seeing the opponent's private cards. Its state transitions, payoff accounting and hand ranking do not use production poker implementations. Exported native actions/actors are checked against the independent finite game; those public transitions are separately compared with production rules.

Frozen gates are each player's unilateral improvement at most **0.1% of starting pot for reference qualification**, and **1% for the candidate's finite-game gate**. These are chosen engineering thresholds, not universal definitions of adequate poker strength. The latter does not mean "99% accurate." Exploitability is half the sum of the two gains. Frequency distance is a diagnostic only, because equally good equilibria may mix differently.

Independent evaluation limits are 2,000,000 private-deal/runout work units, 2,000,000 public visits and 256 MiB per JSON input. Cases beyond them retain explicit reference-evaluation resource dispositions. Two seeds do not justify a population confidence interval. A successful small finite game is not certification of deeper, broader or multiplayer play.

## Evaluator verification and preserved setup failures

[Independent review](evaluator-review.md) cross-checked 20 weighted/colliding river policies against a separately structured evaluator with exact agreement, three full-turn controls with maximum difference `1.78e-15`, and a hidden-opponent pooling trap. Literal known-winner, royal-board tie, deliberately exploitable/optimal policies, malformed probabilities and missing continuations are also tested.

The first console setup attempt rejected exact-combo grammar; its raw failure is preserved under `controls/known-winner`. A class-based correction generated actual outputs. The first attempt to run a frozen Python wrapper from inside the snapshot failed path resolution before launching the reference; the byte-identical workspace wrapper was then used.

The first frozen comparison attempt (`battery-v1`) rejected valid native flop all-in chance scaffolding. It was stopped, preserving 48 importer failures, four evaluated rows and 188 explicitly unexecuted slots in `attempt-partial.json`. This is an importer failure, not evidence against either solver. The importer was corrected to accept only chance-only terminal scaffolding, with positive flop and negative illegal-decision controls. `battery-v2` re-freezes the unchanged candidate/cases/seeds/gates and reuses the original byte-identical native outputs. `challenge-v2` uses the corrected importer before its new native run. Earlier snapshots are retained.

## Results

The native console generated **168 actual strategy dumps** with exit 0: 120 primary and 48 challenge cases. The original 120-case run took 207.687 seconds; its unmodified dumps were reused by the corrected v2 importer, rather than being represented as newly solved outputs. Frozen manifests are `battery-v2/manifest.json` SHA256 `c56498b4a992bacdb65b95b29c82a65511944388febefd63d4da8fcc76cc8b6e` and `challenge-v2/manifest.json` SHA256 `e6fbdc3c83ea4fe956367656ff1fd2fde12b759629ba1938f96facecf6e75a80` under `output/texas-solver-benchmark/`.

All **336 planned case/seed slots** have explicit dispositions:

| Battery | Evaluated | Candidate gate met | Candidate gate failed | Reference-evaluation resource limit | Different betting tree |
| --- | ---: | ---: | ---: | ---: | ---: |
| Primary | 192 | 127 | 65 | 16 | 32 |
| Mixed/draw challenge | 96 | 47 | 49 | 0 | 0 |
| Total | **288** | **174** | **114** | **16** | **32** |

These counts are finite-game outcomes, not an accuracy percentage. The 16 resource slots are eight ordinary-range flop cases whose complete private-deal/runout evaluation exceeds the frozen work limit. The 32 mismatches are sixteen river games with 20 or 100 chips behind, where native/local action trees differ. No mismatched game receives a numerical strategy comparison. The 4-chip-behind river trees matched and were evaluated, including raise/check-raise continuations.

| Street | Measured slots | Gate met | Gate failed | Slots with qualified external reference | Failures among those qualified-reference slots |
| --- | ---: | ---: | ---: | ---: | ---: |
| Flop | 80 | 6 | 74 | 40 | 34 |
| Turn | 96 | 56 | 40 | 42 | 5 |
| River | 112 | 112 | 0 | 106 | 0 |
| Total | **288** | **174** | **114** | **188** | **39** |

Reference qualification itself matters: only **94 of 144 independently evaluable reference games** met the external-profile threshold. They supply 188 candidate seed slots, of which 149 pass and 39 fail. The other 50 games/100 seed slots retain independently measured candidate values but their external exports are rejected as qualifying reference answers. A low native displayed convergence value is not sufficient to admit a dumped profile. This investigation does not establish whether the discrepancies arise from native/export behavior, an unmatched unstated contract, or another cause; it does not declare the external implementation generally incorrect.

The largest measured per-player candidate gain occurs in the qualified-reference dry-flop reversed weighted-range game: **15.5588% of starting pot** for seed 1009, with exploitability **9.1449% of pot**. Seed 41 in the same game also fails, with 15.4655% unilateral gain and 9.1666% exploitability. About 66% of their queried information sets retain uniform untrained strategies. This association is diagnostic; no controlled production intervention establishes a complete causal explanation.

The first dry-flop class case illustrates why value agreement is insufficient. Seed 41 has a root EV difference of only **+0.00337893 chips** versus the reference, while candidate exploitability is **3.75991762% of pot**, and OOP can improve by **7.26079303% of pot**. The reference's independently measured exploitability is **0.00629927% of pot**.

All 288 measured profiles selected `full-action-chance-sampling`; 283 stopped on the wall-time limit and five on the information-set resource limit. The larger-tree outcome-sampling branch remains unvalidated by this battery. All ordinary-practice scope cells remain experimental and ungraded; these restricted river successes do not promote a broader cell.

Full immutable reports are `output/texas-solver-benchmark/battery-v2/report.json` and `output/texas-solver-benchmark/challenge-v2/report.json`. Every measured profile is saved as a hashed gzip file, with per-slot JSON, diagnostics, reference quality and fallback coverage.

## Exit anomaly, source identity and additional audit

Both original comparison wrappers returned **exit 1**, despite complete per-slot artifacts, final reports and empty stderr. Their stdout logs stop before the final row. The exit cause is unresolved; neither run is called a clean process success. Original receipts, log bytes and report hashes remain unchanged. There were no per-slot `evaluation-failure` dispositions in the corrected v2 reports, which is distinct from this process-level anomaly.

During those runs, an unused live-only evaluator cache prototype changed `scripts/texas-benchmark/finite.ts`; the workers continued importing their immutable uncached snapshots. Their original reports correctly record that live harness drift. No production source changed. The prototype is preserved under `output/texas-solver-benchmark/evaluator-cache-prototype/`; it was not promoted. The live evaluator was restored byte-for-byte to the reviewed v2 snapshot before final artifact auditing. The original reports are not rewritten to conceal the historical drift.

Separate read-only auditing writes to a fresh isolated C: temporary directory, then retains its outputs in the workspace. The integrity audit checks all manifests, frozen/current source hashes, native dump hashes, candidate profile hashes/probabilities, all slot identities, aggregate arithmetic and reference/candidate gate calculations. The saved-policy replay re-evaluates five selected existing profiles spanning flop/turn/river, broader ranges, raises, qualifying/nonqualifying references and passing/failing candidates using the original frozen evaluator. It trains no replacement candidate. All five reproduce candidate and reference EV/BR/gains **exactly**, maximum difference 0, with native exit 0. This supports those saved numerical results while retaining the original exit anomaly; it does not establish universal GTO accuracy.

The final integrity audit passed with **zero errors**, validating all **9,121,668 saved policy rows**, every native/candidate artifact hash, all 336 slot identities and aggregate/gate arithmetic. Current production and reviewed harness hashes match both frozen snapshots. Its process and the five-case replay both exited 0. These audit results do not erase the original two nonzero exits.

Audited outputs are retained under `output/texas-solver-benchmark/final-audit/`: `integrity.json`, `replay.json`, `summary.json`, both zero-exit receipts/logs and the readable `results.csv`. The original C: audit location and the reason for that relocation are preserved in `audit-location.json`; copied audit bytes were hash-checked. See also the top-level `delivery-receipt.json`.

The verification task produced actual external references and decisive failures for the current candidate. It did **not** achieve the broader goal of verified all-position GTO. Fixes should be developed against these now-exposed cases and evaluated on a separately frozen new holdout. Next work includes flop/turn continuation quality, exact deeper-tree matching, scalable ordinary-range flop evaluation, the larger-tree estimator, independent preflop/multiplayer/ICM references and complete practice-hand evaluation. Imposing a raise cap or substituting a heuristic to improve these counts would change the requested game rather than repair its solution.

## Reproduction

For a new directory, use `node --import tsx scripts/texas-benchmark/prepare.ts <fresh-output-directory>`; append `challenge` for the mixed/draw battery. Preparation refuses to overwrite a frozen directory. Run `python scripts/texas-reference-run.py <fresh-output-directory> --timeout 1200` from the workspace. After its receipt is complete, run `node --max-old-space-size=1536 --import tsx <fresh-output-directory>/source/scripts/texas-benchmark/compare.ts <fresh-output-directory>`. The comparator refuses to overwrite completed rows/reports. Preserve all source snapshots and native artifacts.
