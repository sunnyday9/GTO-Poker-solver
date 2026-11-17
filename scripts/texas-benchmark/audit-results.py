"""Read-only integrity/accounting audit of completed frozen benchmark artifacts."""
from pathlib import Path
import csv
import gzip
import hashlib
import json
import math
import sys
from collections import Counter, defaultdict

root = Path.cwd()
destination = Path(sys.argv[1]).resolve()
destination.mkdir(parents=True, exist_ok=True)
errors = []
hashes = {}
summary = []
table = []


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def check(condition, message):
    if not condition:
        errors.append(message)


for name in ['battery-v2', 'challenge-v2']:
    directory = root / 'output/texas-solver-benchmark' / name
    manifest = json.loads((directory / 'manifest.json').read_text())
    report = json.loads((directory / 'report.json').read_text())
    native = json.loads((directory / 'receipt.json').read_text())
    invocation = json.loads((directory / 'comparison.receipt.json').read_text())
    cases = {c['id']: c for c in json.loads((directory / 'cases.json').read_text())}
    check(report['manifestSha256'] == sha(directory / 'manifest.json'), name + ': report/manifest mismatch')
    check(report['referenceReceiptSha256'] == sha(directory / 'receipt.json'), name + ': native receipt mismatch')
    check(native['exitCode'] == 0, name + ': reference process did not complete cleanly')
    check(native['inputSha256'] == sha(directory / 'input.txt') == manifest['inputSha256'], name + ': input drift')
    check(manifest['casesSha256'] == sha(directory / 'cases.json'), name + ': case drift')
    check(manifest['requestedSha256'] == sha(directory / 'requested-scope.json'), name + ': requested grid drift')
    check(native['binarySha256'] == manifest['admission']['sha256'], name + ': native binary identity')
    live_drift = []
    for relative, expected in manifest['sourceHashes'].items():
        check(sha(directory / 'source' / relative) == expected, name + ': frozen source drift ' + relative)
        if sha(root / relative) != expected:
            live_drift.append(relative)
    check(not live_drift, name + ': current sources differ ' + str(live_drift))
    expected_ids = {(c, s) for c in cases for s in manifest['seeds']}
    actual_ids = [(r['caseId'], r['seed']) for r in report['results']]
    check(len(actual_ids) == len(set(actual_ids)) == len(expected_ids), name + ': duplicate/missing slots')
    check(set(actual_ids) == expected_ids, name + ': wrong slot identities')
    rows = report['results']
    profiles = 0
    profile_rows = 0
    unique_refs = set()
    for result in rows:
        identity = result['caseId'] + '-' + str(result['seed'])
        saved = json.loads((directory / 'comparisons' / (identity + '.json')).read_text())
        check(saved == result, name + ': row/report mismatch ' + identity)
        case = cases[result['caseId']]
        if result['caseId'] not in unique_refs:
            file = 'strategy-' + result['caseId'] + '.json'
            check(sha(directory / file) == native[file]['sha256'], name + ': native dump drift ' + file)
            unique_refs.add(result['caseId'])
        if result['status'] == 'evaluated':
            profiles += 1
            for field in ['evaluation', 'referenceEvaluation']:
                metric = result[field]
                ev = metric['value']
                br = metric['bestResponse']
                gains = metric['gains']
                check(abs(sum(ev)) < 1e-9, name + ': nonzero-sum value ' + identity)
                check(all(abs(br[i] - ev[i] - gains[i]) < 1e-9 for i in range(2)), name + ': gain arithmetic ' + identity)
                check(all(abs(gains[i] / 4 - metric['normalizedGains'][i]) < 1e-9 for i in range(2)), name + ': scale arithmetic ' + identity)
                check(abs(sum(gains) / 2 - metric['exploitability']) < 1e-9, name + ': exploitability arithmetic ' + identity)
            expected_gate = all(v <= manifest['gates']['candidateMaxUnilateralGainFractionPot'] for v in result['evaluation']['normalizedGains'])
            expected_ref = all(v <= manifest['gates']['referenceMaxUnilateralGainFractionPot'] for v in result['referenceEvaluation']['normalizedGains'])
            check(result['candidateFiniteGameGate'] == expected_gate, name + ': candidate gate ' + identity)
            check(result['referenceQualified'] == expected_ref, name + ': reference gate ' + identity)
            d = result['diagnostics']
            check(d['updates'] <= manifest['candidateBudget']['maxUpdates'] and d['informationSets'] <= manifest['candidateBudget']['maxInformationSets'], name + ': candidate resource contract ' + identity)
            file = directory / 'comparisons' / (identity + '.policy.json.gz')
            check(sha(file) == result['policySha256'], name + ': candidate policy drift ' + identity)
            profile = json.loads(gzip.decompress(file.read_bytes()))
            check(len(profile) == result['queriedInformationSets'], name + ': profile row count ' + identity)
            check(sum(not r['covered'] for r in profile) == result['uniformUntrainedRows'], name + ': fallback count ' + identity)
            for row in profile:
                p = row['frequencies']
                check(len(p) == len(row['actions']) and all(math.isfinite(v) and 0 <= v <= 1 for v in p) and abs(sum(p) - 1) < 1e-9, name + ': invalid probabilities ' + identity)
            profile_rows += len(profile)
        table.append({'battery': name, 'case': result['caseId'], 'street': case['street'], 'range': case['rangeFamily'], 'behind': case['behind'], 'seed': result['seed'], 'status': result['status'], 'reference_qualified': result.get('referenceQualified', ''), 'candidate_gate': result.get('candidateFiniteGameGate', ''), 'player0_gain_percent_pot': 100 * result['evaluation']['normalizedGains'][0] if 'evaluation' in result else '', 'player1_gain_percent_pot': 100 * result['evaluation']['normalizedGains'][1] if 'evaluation' in result else ''})
    counts = dict(Counter(r['status'] for r in rows))
    check(counts == report['statusCounts'], name + ': aggregate counts')
    for file in ['comparison.stdout.txt', 'comparison.stderr.txt', 'report.json']:
        check(sha(directory / file) == invocation[file]['sha256'], name + ': invocation artifact drift ' + file)
    summary.append({'battery': name, 'expectedSlots': len(expected_ids), 'counts': counts, 'validatedCandidateProfiles': profiles, 'validatedPolicyRows': profile_rows, 'nativeReferences': len(unique_refs), 'currentSourceDrift': live_drift, 'originalEvaluationExitCode': invocation['exitCode'], 'originalEvaluationExitAnomalyRetained': invocation['exitCode'] != 0})
    hashes[name] = {file: sha(directory / file) for file in ['manifest.json', 'receipt.json', 'report.json', 'comparison.receipt.json']}

with open(destination / 'results.csv', 'w', newline='', encoding='utf8') as handle:
    writer = csv.DictWriter(handle, fieldnames=list(table[0]))
    writer.writeheader()
    writer.writerows(table)
result = {'schema': 'texas-results-integrity-audit.v1', 'passed': not errors, 'errors': errors, 'summaries': summary, 'hashes': hashes, 'evidenceBoundary': 'Artifact integrity and arithmetic audit; does not erase original process exit anomalies or certify unmeasured scope.'}
(destination / 'integrity.json').write_text(json.dumps(result, indent=2))
print(json.dumps(result))
sys.exit(0 if not errors else 1)
