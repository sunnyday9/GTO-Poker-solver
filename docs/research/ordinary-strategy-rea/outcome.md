# Ordinary strategy / REA investigation — 2026-11-13

The practice policy has a reviewed, bounded variance repair. The final engineering check passes **62 files / 419 tests, TypeScript and the production build**. All 64 ordinary-practice cells remain experimental, ungraded and unavailable for numerical strategy comparison. This report distinguishes that delivery from incomplete strategic acceptance.

## Repair and evidence

At the unchanged **32 updates / 1,000 ms** practice default, a development river decision called a strictly losing final bet with probability 0.08117655. Independently known action utilities were fold −2 chips and call −3 chips. Outcome sampling can produce a noisy regret increment favoring the unobserved dominated action when both terminal utilities include the same sunk-loss baseline.

The repair integrates all action utilities only when **every legal root child is terminal**, retaining deal sampling and the original chance importance. It is opt-in for practice public/private training; ordinary saved-study solvers and portable checkpoint defaults retain their original paths. It does not translate utilities, change frequencies by a heuristic, cap legal raises, or increase budgets. See [diagnosis, rejected alternative and measurements](policy-diagnosis.md).

The same minimal development loss becomes **0.0078125 chips**. In the frozen 20-seed development probe, 10/20 baseline losses exceeded the declared 0.04-chip threshold, versus 0/20 repaired losses. All five complete development profiles still fail the broader per-player quality gate. These are development results, not new held-out acceptance or ordinary playing-strength evidence.

New policy revision: `public-belief-terminal-root-v3`. Absent/v2 saved metadata remains readable as supplied evidence; unknown future revisions remain rejected. The new [scope manifest](../../validation/practice-candidate-scope-2026-11-13.json) preserves the old candidate as a predecessor and keeps grading disabled. Candidate manifest SHA256: `fbfe414a984d29ae2adb1e1450df06fad2bcd4a5d98ef804737ad7616457d314`.

## Static Nexus recovery

The installed 1.1.2 executable is identified by SHA256 `f6e17cd90a2452f25d5e4d5f8071e73656e93bd29b2c95986f8b48ebf6bcf8c5`; its byte-identical snapshot is preserved. The executable is a native x64 Windows GUI application with Rust/Tauri markers. It was not launched. Static reads recovered seven compressed assets, native command schemas, the frontend iteration/stopping/finalization loop, and native instruction/data-flow evidence.

The native discount-parameter routine uses a positive-regret exponent 1.5, a negative-regret factor approximately **0.45**, and a squared average discount with resets at powers of four. The pinned public postflop library instead uses 0.5 and a cubic average discount. Consequently, matching source paths and unusual errors do not make a public build equivalent to Nexus. The local ICM module is another unresolved difference. See the [byte-bound static evidence](nexus-static-evidence.md) and [public-source analysis](open-source-reference.md).

REA native-provider and external compiled-reference work is recorded separately. Both bounded native imports timed out, so no REA native-function Evidence is claimed. See [REA audit](rea-cli-and-provider-audit.md), [independent tool-admission review](review-tool-admission.md) and the final status below.

## Independently checked ordinary-range river development case

A separately frozen heads-up river uses board `Kd 7c 2h Ts 3d`, 81/90 board-compatible combos, **6,089 compatible joint deals**, 342 information sets and four decision nodes. Starting pot and remaining stacks are 100 chips, zero rake, chip EV. BB=100 makes the minimum bet coincide with all-in; only check/all-in and fold/call are modeled. This deliberately restricted betting tree must remain explicit even though its ranges are broad.

The unchanged standalone range-vector solver was evaluated by the existing independent enumerator/ranker/payoff/best-response implementation, with its existing 300,000 world/tree-node ceiling and 512 MiB child heap. Source, input and reference hashes were frozen before policy outcomes. There were 30,445 per-world terminal accounting checks and no fallback information sets.

| Standalone updates | Independent exploitability, chips | Percentage of starting pot | Existing 0.5%-of-pot gate |
| ---: | ---: | ---: | --- |
| 32 | 3.2182810834824833 | 3.218281% | Fail |
| 3,000 | 0.11044179361553841 | 0.110442% | Pass |

The standalone 32-update result is **not** a practice-policy measurement. The 3,000-update run is fixed-budget and does not reproduce UI early stopping. Exact enumeration supplies no sampled confidence interval or general Hold'em accuracy percentage. This one game does not pass any ordinary-practice cell's complete scope requirements.

Artifacts: `output/ordinary-strategy-rea/matched-river/{manifest.json,reference-freeze.json,run-freeze.json,candidate-results.json,policy-32.json,policy-3000.json}`. Independent audit recomputed metrics from the saved policies without rerunning the candidate.

An independently compiled, pinned public postflop-solver reference also completed this exact game, exporting all four decision nodes / 342 information sets. The pre-outcome envelope binds its source, binary, runner, configuration, decoded initial combos/weights, process command and importer. All original failed builds and the initially rejected ascending range grammar remain preserved. The corrected descending grammar was frozen before the first valid strategic outcome, and decoded combo membership/weights match the local oracle exactly.

Its complete profile, independently evaluated by the local oracle, has exploitability **0.00012614439305380643 chips**. Float32 probability rows were renormalized only by their positive row sums; the largest probability change was **5.5291e-8**, with no missing rows filled. Independently recomputed EV/best-response values agree with native reported values within **1.28e-6 chips**, below the predeclared 0.001-chip transport tolerance. The native implementation reported 0.00012636185 chips exploitability; the small difference is retained, not hidden. Known-winner, royal-board tie and locked bet/fold controls verified its centered EV baseline; its displayed per-hand EV adds half the starting pot at the root.

Riverlab's 3,000-update root value is 12.284731478325245 chips versus the external profile's 12.317028587408455, a difference of **−0.03229710908320982 chips** (−0.0003229711 BB with the declared BB=100). This is a value comparison within one matched restricted game, not a percentage of general accuracy or a justification for changing either implementation's objective. The external profile converges more tightly than the current standalone engine at this fixed budget; both pass the chosen single-game 0.5%-of-pot gate. No production solver constants were copied or tuned on this outcome.

Raw process output and native receipt: `open-reference/matched-river-v3.*`; matching/import evidence: `matched-river/{external-envelope-v4.json,external-comparison.json,external-policy.json}`. The raw stdout SHA256 is `270c5b29827e9e3cf9c2aa5d7f2b74df7806e8518582ddfea3dcfaee61c7db6c`. The original root manifest's external filename pointer was corrected by a separately versioned pre-outcome envelope, retaining the original manifest and superseded importer snapshot.

## Engineering verification and preservation

- [Standards review](review-standards.md): no introduced actionable finding; focused solver/checkpoint/practice regressions passed. [Spec review](review-spec.md): implementation conforms within its narrow scope; a static-document instruction-count correction and a stale test expectation were resolved. [Evidence review](review-evidence.md) separately checks identities, measurements and remaining gaps.
- Final `npm run check` native exit 0: 62 files / 419 tests, TypeScript and Vite build. Full log and native receipt: `output/ordinary-strategy-rea/final-checks/npm-check-final.*`. Existing academy chunk-size advisory remains. A PowerShell redirection exception and the subsequent first direct run's stale v2 assertion failure are retained separately; neither is concealed as a passing check.
- Fresh isolated headless Chrome production journey: **10 checks, zero page errors**, including actual compiled v3 worker play, belief persistence, corrupt-save recovery, restored result and Chinese mobile reflow. Receipt: `final-checks/browser/result.json`. No owner profile or job was used.
- Paired development latency smoke: 24 normalized/finite results across six-/nine-player chip-EV/ICM starts, all 32 passes completed; elapsed 263.47–557.15 ms. The sampler baseline is the same current method with terminal integration disabled. Baseline always ran first, so JIT/order/system-load effects prevent a causal speed claim. No timing-based tuning followed these observations.
- Current 178-source fingerprint is `9ea4d08dbec602752430d57dc4c622dcd4dddb05766b33d0edcee1e7cad50f21`; exact encoding/file hashes are in `final-checks/delivery-source.json`. This uses its documented new encoding and is not compared as if it used the old fingerprint encoding.
- The old scope SHA256 `e008a2cd88dae3c4f911417e083ff5230143e349bdc635830f62ca3879ea71e9` and 928-slot completed report SHA256 `e01eedc4bab17e45607494be9db7962435eb2ac2b4fa73091f42e32cd53def62` remain unchanged. Original 120 resource and 80 unavailable-reference rows, failures and historical captures are preserved. No Git repository was initialized.

## Supported scope

| Scope | Evidence / present disposition |
| --- | --- |
| Nexus bytes, frontend workflow and selected native factors | Recovered statically with offsets, instruction bytes and input hashes; partial solver reconstruction |
| Standalone heads-up river, new broad ranges / all-in-only game | Complete local-oracle and compiled external profiles; Riverlab 3,000 updates pass the specified single-game gate |
| Ordinary practice, players 2–9 × four streets × chip EV/ICM | All **64 cells experimental, ungraded, no numerical strategy comparison** |
| Complete six-/nine-player ordinary-range equilibrium | Matching strategic references and passing profiles unavailable |
| Nexus ICM / Riverlab objective equivalence | Not established by strings or input controls; no equivalence certificate |
| Unrestricted Hold'em / full MTT / bounty quality | Unvalidated |
| Human beginner pilot | Separate dependency, 0/5 real observations |

## Concrete remaining work

1. Continue minimizing the remaining complete development-profile deviations at the actual practice budget. The terminal-root repair is not their complete cause or cure: all five paired complete profiles still fail. Preserve both revisions and rejected alternatives; freeze any further candidate and new held-out protocol before inspecting those outcomes.
2. Obtain matching ordinary-range references for each proposed earlier-street, six-/nine-player and ICM support stratum, including a complete information-respecting policy profile or an explicitly conditional response. The externally exported turn data stops at the first chance event, so it cannot supply a complete multi-street policy comparison. Two active-player library updates do not establish simultaneous multiway equilibrium.
3. Verify native Nexus ICM payoff/normalization and convergence definitions before any ICM numeric comparison. Input controls, source-path matches and a related public implementation leave that boundary unresolved. A configured static-analysis provider does not supply solver outputs.
4. If pursuing standalone convergence improvements, first define a separate development battery and independently written candidate. The matched reference converged more tightly here, but copying vendor discount constants or tuning to this one case is not a justified general repair. Keep the existing 3,000-update standalone result and 32-update practice result distinct.

## Final status additions

The compiled external matched profile and independent import are complete. Actual REA static inventory completed successfully using an isolated, verified compatible Node/package pair. The official release source differs from the earlier discovery commit; exact package/runtime/native-addon identities and narrowly adapted no-window launch paths are recorded and independently reviewed.

Both bounded REA/Ghidra native imports exhausted their declared startup limits: first 330 seconds, then the separately frozen one-time 900-second retry with the same 512 MiB heap/two processors and an explicitly reduced analyzer profile. The retry's native child exited 2; its session elapsed 901,665 ms (wrapper 940,958 ms). No requested `analyze_function` Evidence was produced, and subsequent ICM/solve-step/recursion queries were not attempted after that failure. Incomplete/truncated decompiler warnings remain raw diagnostics, not recovered source. No out-of-memory cause was established.

Cleanup is positively recorded: `native-session/cleanup.json` has `ok:true`; `native-session/session-receipt.json` has `cleanupOk:true`, `sourceUnchanged:true`, `aborted:false`, and equal before/after target SHA256. Narrow post-exit checks found no remaining research Node/cmd/Java/decompiler children and an empty private temp root. The isolated tool wrapper's known exit-code reporting gap is disclosed in its independent review; this cleanup conclusion uses the explicit results rather than inferring it from exit status.

These are **binary-analysis resource exits**, not changes to existing strategy-evaluation budgets, missing rows silently passed, or proof that Windows analysis is unsupported. No further retry, Nexus GUI execution or request to relax the background constraint followed. The final delivered solver reconstruction is therefore partial: byte-verified manual static evidence plus successful REA inventory, independently compiled external references, reviewed practice repair and the scope boundaries above.
