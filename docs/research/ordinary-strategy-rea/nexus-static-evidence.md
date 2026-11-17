# Nexus static evidence — 2026-11-13

This investigation reads installation bytes only. It does not start Nexus, invoke Tauri IPC, authenticate, load owner data, or open a browser. The extracted JavaScript was parsed as text, never evaluated. REA bootstrap/provider evidence is recorded separately in `rea-cli-and-provider-audit.md`.

## Identity and reproducibility

Installed `C:\Users\Zixuan Zhou\AppData\Local\Programs\GTO Nexus\GTO Nexus.exe`: 8,112,640 bytes; SHA256 `f6e17cd90a2452f25d5e4d5f8071e73656e93bd29b2c95986f8b48ebf6bcf8c5`. Windows version resources say 1.1.2. The x64 PE has subsystem 2 (Windows GUI), six sections and native Rust/Tauri/WebView-related strings/imports. Its GUI entry point has **not** been admitted for execution. The presence of a `get_cli_args` command is not a headless solver interface: the recovered frontend uses it to find authentication deep links.

Artifacts under `output/ordinary-strategy-rea/static/`:

- `target-identity.json`, `pe-imports.json`, `installed-file-inventory.json`: executable identity/headers/imports and hashes of 453 installed files (14,644,741 bytes). Packaged preflop ranges were inventoried, not used as strategy references.
- `target/GTO Nexus.exe`: byte-identical research snapshot. Existing installers/captures remain intact.
- `inspect_pe.py`, `ascii-strings.json`: static ASCII string offsets. Strings alone do not prove executed behavior.
- `extract_assets.py`, `assets/manifest.json`: seven retained PE pointer/length asset records, compressed offsets/lengths and before/after SHA256. Brotli decompression recovered HTML/CSS/JS/images. No application execution was involved.
- `frontend-formatted.js.txt`, `frontend-{snippets,loop-snippets}.json`: TypeScript-parser formatting (zero parse errors) and exact character-offset excerpts of the recovered JS. Original decompressed JS SHA256 is `35acb835cd745baf47a3608d39aa9eb2004ab3d8b6734984bfe4b85178334884` (757,853 bytes).
- `source-location-xrefs.json`, `function-*.asm.txt`: Rust panic source-location records and x64 RIP-relative references, PE unwind function bounds where present, instruction addresses/bytes, and referenced constant bytes. `source_xrefs.py`, `disassemble_candidates.py`, `disassemble_discount.py` regenerate them with isolated pefile/Capstone wheels (`wheel-identities.json`). The discount leaf lacks an unwind entry; its dump is bounded to 512 bytes and stops at its first RET.

Two inspection-script failures are retained as limitations of the investigation, not target failures: an initial default-Windows-text-decoding attempt on UTF-8 JS failed and was corrected to explicit UTF-8; looking up the discount leaf in the PE unwind table failed because that leaf has no entry, so a separate bounded leaf disassembly was used. The initial linear disassembly also stopped early on undecodable padding; enabling Capstone skip-data recovered 64 source-location references. These scripts do not constitute a whole-program decompilation.

## Directly recovered frontend behavior

The extracted JS contains native calls for range parsing/weights, tree construction/editing, game allocation, a step operation, exploitability, finalization, history navigation and result readout. `game_init` accepts board, pot, effective stack, rake, separate OOP/IP street bet/raise menus, donk menus, all-in/merging thresholds and added/removed lines. It also sends `usingIcm`, payouts, stacks and two selected player stack indices. These are actual serialized inputs; they do not establish the native implementation's correctness or multiway strategy support.

The solver loop (original JS character offsets 393774–394279, preserved in `frontend-loop-snippets.json`) starts its iteration counter at zero, invokes `game_solve_step({currentIteration})`, increments, and reads `game_exploitability` every two iterations. It compares the returned scalar with `startingPot * targetPercent / 100`, also stops at the configured iteration limit/cancel flag, and calls `game_finalize`. The frontend displays `100 * returnedScalar / startingPot` as a percent. This resolves the **frontend denominator**, not the native scalar's best-response definition, ICM units, or error guarantees.

Result fields include `current_player`, `num_actions`, `is_empty`, `eqr_base`, `weights`, `normalizer`, `equity`, `ev`, `eqr`, `strategy` and `action_ev`. Recovering a schema does not provide a result: no new native Nexus policy or EV was generated.

## Native solver evidence, beyond names

Panic-location records for local `postflop_solver/src/solver.rs` lines 111/115 lead to function VA `0x1400187f0`. Its native code calls a parameter leaf at `0x140435b70` and a recursive routine at `0x140025d30` twice, with player arguments 0 and 1 and different initial-weight pointers. This is consistent with alternating two-player updates; it does not establish simultaneous six-/nine-player solving.

The parameter leaf has no calls, syscalls or indirect branches. Its 31 decoded instructions directly establish, for the ordinary nonnegative iteration range used by the frontend:

```text
k = 0 when t=0, otherwise 1 << (floor(log2(t)) rounded down to an even integer)
a = max(signed32(t)-1, 0)
positiveFactor = a*sqrt(a) / (a*sqrt(a)+1)
negativeFactor = float32 bits 0x3ee66666 = approximately 0.45
averageFactor = ((t-k)/(t-k+1))^2
```

The leaf stores those factors at offsets 0/4/8. The recursive routine reads offsets 0 and 4 at VA `0x140027f61`/`0x140027f66`, selects between them by the sign of the existing regret (`0x140027fa9` onward), and uses offset 8 in cumulative-strategy handling (`0x140027a2c`; another path at `0x140027ab3`). This supports a discounted regret/average update interpretation from actual native data flow, rather than assigning an algorithm from a string. It remains a partial reconstruction: chance/isomorphism, complete regret arithmetic and every compression branch have not all been independently reconstructed.

The pinned public [b-inary/postflop-solver source](https://github.com/b-inary/postflop-solver/tree/9d1509fe5077d019825f833eed04b16d342dfda1) supplies a useful comparison, and many unusual error/source locations match (see `open-source-reference.md`). **Its negative factor is 0.5 and its average exponent is 3. Nexus's recovered leaf uses approximately 0.45 and exponent 2.** Matching module names and panic locations therefore cannot identify the exact source revision or justify treating a public build as byte/strategy-equivalent Nexus.

Native local `postflop_solver/src/icm.rs` records map to functions around VA `0x140435fb0`–`0x140438919`, absent from that pinned public tree. Their presence and the frontend inputs establish an additional local implementation boundary. No exact ICM recursion, utility baseline, payout handling, or numerical correctness is claimed from those records alone.

## Consequences for Riverlab

Nexus provides evidence of a different architecture: a heads-up range-vector traversal with explicit iteration/finalization controls, whereas practice uses a bounded conditional sampled response. This is a reason to inspect sampling variance and coverage in Riverlab; it is not a reason to copy Nexus's constants or increase its budget. The independent development diagnosis and any repair live in `policy-diagnosis.md`.

No Nexus runtime result, complete exported policy, new matched Nexus reference, nine-player equilibrium or ICM correctness certificate is available from this static evidence. All 64 ordinary-practice support cells must remain experimental/ungraded until their own matching reference/profile/uncertainty gates pass. The prior 928-slot report and its missing/resource/failed rows remain unchanged.
