from pathlib import Path
import json

root = Path('output/solver-accuracy-variance-baselines'); out = root / 'quality-summary-v1'
assert not out.exists()
report = json.loads((root / 'quality-analysis-v1/report.json').read_text(encoding='utf8'))
rows = [r for f in report['families'] for r in f['results']]
methods = ['reference-v9', 'exact-cut', 'exact-fold-cv', 'reference-context', 'context-cut', 'context-fold-cv']
roots = ['broad-preflop-6way-20bb-chip-ev', 'fresh-four-flop-40bb-chip-ev', 'fresh-four-turn-weighted-20bb-chip-ev']
lines = ['# Frozen-profile fixed-attack matrix', '', 'Each cell is the largest simultaneous lower bound among the four declared attacks and all players, including the conservative numerical sensitivity allowance, as percent of the root pot. F exceeds the1%gate; U remains unresolved. U is never a pass. Negative bounds expose limited test power, not proof of negative exploitability. Different cells may identify different players/attacks. Both budgets use separately frozen profiles; reference weights on exposed roots are historical and are not new timing measurements.', '']
for budget in ['cold-five-seconds', 'offline-sixty-seconds']:
    lines.extend(['## ' + budget, '', '| Method | Six-player preflop | Four-player flop | Four-player weighted turn |', '| --- | ---: | ---: | ---: |'])
    for method in methods:
        cells = []
        for case in roots:
            matches = [r for r in rows if r['id'] == case and r['method'] == method and r['budgetKind'] == budget]
            assert len(matches) <= 1
            cells.append(f"{matches[0]['worst']['lowerPercent']:.6f}% {'F' if matches[0]['status'] == 'failure-demonstrated' else 'U'}" if matches else 'resource/unmeasured')
        lines.append('| ' + method + ' | ' + ' | '.join(cells) + ' |')
    lines.append('')
lines.extend(['## ICM references', '', 'ICM uses percent of the total payout pool. Chip-fold integration and its baseline are disabled; fixed-count flags reproduce the reference. No new ICM candidate is claimed.', '', '| Method | Budget | Largest lower bound | Status |', '| --- | --- | ---: | --- |'])
for r in rows:
    if r['id'] == 'broad-preflop-9way-100bb-icm':
        lines.append(f"| {r['method']} | {r['budgetKind']} | {r['worst']['lowerPercent']:.6f}% | {r['status']} |")
lines.extend(['', '## Retained training resource limits', '', '| Root | Method | Budget | Updates | Compute milliseconds | Training phase |', '| --- | --- | --- | ---: | ---: | --- |'])
for r in rows:
    if r['diagnostics']['phase'] == 'resource-limit':
        ms = r['computeMs'] if r['computeMs'] is not None else r['historicalComputeMs']
        lines.append(f"| {r['id']} | {r['method']} | {r['budgetKind']} | {r['diagnostics']['updates']} | {ms:.3f}{' historical' if r['computeMs'] is None else ''} | resource-limit |")
for f in report['families']:
    lines.extend(['', f"Family {f['phase']}: {f['plannedSlots']} planned, {f['measuredSlots']} measured, {f['failureDemonstratedProfiles']} failed, {f['unresolvedProfiles']} unresolved; {f['comparisonsIndependentlyRecomputed']}/{f['predeclaredComparisons']} comparisons recomputed; {len(f['resourceOrExecutionRows'])} process/resource-unmeasured rows. Nominal family alpha {f['alpha']}; no across-all-experiments95%claim."])
lines.extend(['', 'These are fixed-profile, original-game deviation lower bounds. Between-method differences are descriptive. No exact best response, formal floating-point/ICM certificate, broad GTO grade or actual per-action re-solving verification follows. All production policy and64ordinary-practice grading cells remain unchanged.', ''])
out.mkdir(); (out / 'report.md').write_text('\n'.join(lines), encoding='utf8')
print(json.dumps({'summary': str(out / 'report.md'), 'measured': len(rows)}))
