# Independent tool admission review

Reviewed 2026-11-13, read-only except this report. No native provider, target application, desktop surface or owner process/data inspection was performed. The review concerns the isolated adapted REA/Ghidra tools, not production strategy or strategic validation.

## Result and finding

No source-hash mismatch or actionable no-window launch violation was found in the audited path. One reporting limitation remains: `output/ordinary-strategy-rea/rea-tools/session-functions.mjs:33–34` records a returned cleanup failure as `cleanupOk:false` without changing the exit code; only thrown cleanup errors set exit 2. Thus a zero wrapper exit alone cannot establish successful cleanup. Inspect the explicit cleanup result and retain partial status if it fails. This is not evidence that cleanup actually failed in the pending retry.

## Verified identities

- All four original/adapted REA file pairs match `background-tool-patch.json`; both original/adapted `launch.bat` hashes match `ghidra-background-patch.json`. All four retry script/patch hashes match `native-retry-manifest.json`; its actual SHA256 is `d0b09d9f405cf92b54e2b899beddfdd8e4401c685c480c6c185ec2e9de8aacc1`.
- Saved native `process.cc` is byte-identical to the [official release-attested source commit d74549e](https://raw.githubusercontent.com/morluto/rea/d74549e495c58eb4a560279fd9f05508401ea0a0/native/windows/src/process.cc), fetched independently during this review: SHA256 `8f421ee3a3dfa5b2202dfdcbf703ce61f514953d4b5681cf784074a71f5a6aa9`. It was not inferred from the earlier documentation-discovery commit.
- Original/adapted `rea-windows-x64.node` are identical: SHA256 `c69d65ea75e401add3bde7929730064227367070a8e235499a22cfd70d92b33e`. Saved `DecompileProcess.java` matches the actual Ghidra release's `Decompiler-src.zip` entry exactly: `09914ee6421b84660b412377dd5e04e6bbf268b70fa5775cf66342b4871bc363`. Saved OpenJDK process source matches its URL/hash receipt.

## Actual launch path

`run-provider.mjs` selects isolated Node/JDK/Ghidra and home/config/cache/temp paths, argument arrays, `shell:false`, `windowsHide:true`, 512 MiB heaps and bounded deadlines. REA's actual Windows branch is the batch command (`GhidraLauncher.js:262–307`), not the inspected hypothetical direct JVM. The native owner atomically assigns the suspended process to a kill-on-close Job Object and requests `CREATE_NO_WINDOW` (`process.cc:119,161–163`), preserves constrained affinity before resume, and launches absolute `cmd.exe`.

The release `analyzeHeadless.bat` selects `fg` and `AnalyzeHeadless`. Adapted `launch.bat` enforces headless JVM options/two logical processors and removes interactive `-ask`; `bg`/`start`/`javaw` are unselected. Both REA helper copies force hidden launches and headless LaunchSupport. `DecompileProcess.java:151` uses Java `Runtime.exec`; the audited [OpenJDK implementation](https://github.com/openjdk/jdk21u/blob/jdk-21.0.9-ga/src/java.base/windows/native/libjava/ProcessImpl_md.c#L320) requests `CREATE_NO_WINDOW` unless a console parent inherits standard handles. The audited parent has no console. The executable target appears only as analysis input, never as a process command or loaded library; no GUI fallback exists in these runner scripts.

## Evidence limits

The preserved initial native exit 1 / 330-second provider timeout and both stream hashes match their receipt. The single retry's frozen 900-second startup profile retains 512 MiB/two processors, disables `WindowsResourceReference`, and has explicit session/wrapper deadlines. Its success and cleanup were pending at review time.

This establishes a source/packaged-tool admission argument, not a reproducible proof that upstream source generated each downloaded native binary, continuous window observation, a total-tree memory cap, or a guarantee for arbitrary future analyzers/plugins. npm SLSA certificate/transparency verification remains incomplete as already disclosed. Failed native analysis cannot establish Nexus algorithm behavior or reference equivalence.

## Final retry verification

The retry has now finished. Independently read `session.receipt.json`, `session.outcome.json`, `session.post-exit.json` and the native session's error/function receipt, cleanup and session receipt. All five outcome-recorded artifact hashes match actual bytes; all four frozen runner/patch hashes still match. No provider was rerun.

The only attempted function, `0x140435b70`, failed with `provider_timeout` at the frozen **900,000 ms** startup deadline. Function receipt elapsed time is 901,379 ms; session elapsed time is 901,665 ms; wrapper elapsed time is 940,958 ms. Child exit is **2**, wrapper timeout is false, and session abort is false. The other three requested functions were not attempted after failure. There is **no native function Evidence**. The 512 MiB Node/JVM heaps, two-processor settings and disabled `WindowsResourceReference` remain the declared retry profile; this resource exit is neither an analysis success nor a strategy-quality result.

`cleanup.json` returns `{ok:true}` and the session receipt independently records `cleanupOk:true`. Before/after target SHA256 both equal `f6e17cd90a2452f25d5e4d5f8071e73656e93bd29b2c95986f8b48ebf6bcf8c5`. The recorded narrow post-exit observation reports no remaining research processes/session roots and an empty session temp area. These are retained observations, not a fresh OS-wide inspection by this reviewer. The wrapper-exit reporting gap above **did not manifest as a cleanup failure** in this retry. Native recovery remains **partial** because import/analysis timed out with incomplete/truncated diagnostics.
