import { compileGeneralPosition } from './general-position';
import { GeneralSolver } from './general-solver';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { cardText, handCategory, rankHand } from './cards.ts';
import { checkpoint, restore, rootStrategies, writeJson } from './artifact.ts';
import { CfrTrainer, ResourceLimitError } from './cfr.ts';
import { Random } from './game.ts';
import { defaultConfig, holdemGame } from './holdem.ts';
import type { HoldemConfig } from './holdem.ts';
import { icmEquities } from './icm.ts';
import { kuhn, kuhnWorlds } from './kuhn.ts';
import { exactMetrics } from './metrics.ts';
import { riverGame } from './river.ts';
import type { RiverSpec } from './river.ts';
import { BrowserRiverSession } from './browser-session';
import type { SolvePhase } from './browser-session';

const [command = 'help', ...args] = process.argv.slice(2);
const flags = new Map<string, string>();
for (let i = 0; i < args.length; i += 2) {
  if (!args[i].startsWith('--') || !args[i + 1] || args[i + 1].startsWith('--')) throw new Error('Options use --name value pairs.');
  flags.set(args[i].slice(2), args[i + 1]);
}
function integer(name: string, fallback: number, max = 1_000_000): number {
  const value = Number(flags.get(name) ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > max) throw new Error(`--${name} must be an integer from 1 through ${max}.`);
  return value;
}
function number(name: string, fallback: number): number {
  const value = Number(flags.get(name) ?? fallback);
  if (!Number.isFinite(value) || value < 0) throw new Error(`--${name} must be finite and nonnegative.`);
  return value;
}
function load(path: string) { return JSON.parse(readFileSync(path, 'utf8')); }

async function main() {
  if (command === 'help' || command === '--help') {
    console.log(`Riverlab numerical reference engine (Node.js 24)

  npm run solver -- position --spec examples/solver/general-turn.json --seconds 5 --out output/solver/general-turn.json
  npm run solver -- kuhn --iterations 5000 --out output/solver/kuhn.json
  npm run solver -- river --spec examples/solver/river.json --iterations 5000 --target 0.1 --out output/solver/river.json
  npm run solver -- river-range --spec examples/solver/river-full-range.json --iterations 3000 --target 0.5 --out output/solver/river-full-range.json
  npm run solver -- holdem --spec examples/solver/six-max.json --iterations 100 --seed 1 --out output/solver/six-max.json
  npm run solver -- icm --stacks 50,30,20 --payouts 70,30
  npm run solver -- verify-evaluator

  Optional: --resume <artifact>, --max-nodes 200000, --max-visits 2000000
  River/Kuhn use exact chance-enumerating CFR. River-range uses exact shared-tree range-vector CFR.
  River-range supports full ranges, a 30-second budget, and review exports (no checkpoint resume).
  Holdem uses external sampling.
  --iterations is an ADDITIONAL iteration budget when resuming.
  --target is exact two-player exploitability in chips, not a full-MTT accuracy claim.
  The position command supports chip EV and one-hand final-table ICM. Legacy command artifacts retain their original methods.`);
    return;
  }
  if (command === 'position') {
    if ([...flags.keys()].some(key => !['spec','seconds','updates','seed','out'].includes(key))) throw new Error('position accepts --spec, --seconds, --updates, --seed and --out.');
    const input=load(flags.get('spec')??'examples/solver/general-preflop.json'),compiled=compileGeneralPosition(input.position??input);
    const engine=new GeneralSolver(compiled.model,compiled.priors,{maxMs:integer('seconds',5,120)*1000,maxUpdates:integer('updates',100000),seed:integer('seed',41,0xffffffff)},compiled.valuation);
    while(engine.step()){}
    const result={diagnostics:engine.diagnostics(),position:{actor:compiled.model.actor,pot:compiled.pot,remaining:compiled.remaining,history:compiled.model.data.history},rows:engine.rootPolicies()};
    if(flags.has('out'))writeJson(flags.get('out')!,result);console.log(JSON.stringify(result,null,2));return;
  }
  if (command === 'icm') {
    const stacks = (flags.get('stacks') ?? '').split(',').map(Number), payouts = (flags.get('payouts') ?? '').split(',').map(Number);
    const result = { model: 'ICM', method: 'exact-subset-dp', stacks, payouts, equities: icmEquities(stacks, payouts), limit: 'Complete remaining field; up to 16 positive stacks.' };
    if (flags.has('out')) writeJson(flags.get('out')!, result);
    console.log(JSON.stringify(result, null, 2)); return;
  }
  if (command === 'river-range') {
    if ([...flags.keys()].some(key => !['spec', 'iterations', 'target', 'out'].includes(key))) throw new Error('river-range accepts --spec, --iterations, --target and --out; it does not resume enumeration checkpoints.');
    const specification = load(flags.get('spec') ?? 'examples/solver/river-full-range.json') as RiverSpec;
    const budget = { iterations: integer('iterations', 3000, 50_000), targetExploitability: number('target', .5), maxTimeMs: 30_000 };
    const session = new BrowserRiverSession(specification, budget);
    let phase: SolvePhase = 'iteration-budget';
    while (session.iterations < budget.iterations) {
      session.step();
      if (session.iterations % 100 === 0 || session.iterations === budget.iterations) {
        if (session.quality().exploitability! <= budget.targetExploitability) { phase = 'target-reached'; break; }
        if (performance.now() - session.started >= budget.maxTimeMs) { phase = 'time-budget'; break; }
      }
    }
    const result = session.snapshot([], phase), output = flags.get('out') ?? 'output/solver/river-full-range.json';
    writeJson(output, result);
    console.log(JSON.stringify({ output, iterations: result.iterations, elapsedMs: result.elapsedMs, worlds: result.worlds, informationSets: result.informationSets,
      computedCombos: result.node?.rows.filter(r => r.trained).length, phase, quality: result.quality }, null, 2));
    return;
  }
  if (command === 'verify-evaluator') {
    const categories = new Array<number>(9).fill(0), started = performance.now();
    const oracleSamples: { cards: number[]; score: number }[] = [];
    for (let a = 0; a < 48; a++) for (let b = a + 1; b < 49; b++) for (let c = b + 1; c < 50; c++) for (let d = c + 1; d < 51; d++) for (let e = d + 1; e < 52; e++) categories[handCategory(rankHand([a, b, c, d, e]))]++;
    const expected = [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40];
    if (categories.some((v, i) => v !== expected[i])) throw new Error(`Five-card category census failed: ${categories}`);
    const rng = new Random(619); let comparisons = 0;
    for (let n = 0; n < 10_000; n++) {
      const seven = rng.deal(7); let best = 0;
      for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) best = Math.max(best, rankHand(seven.filter((_, i) => i !== a && i !== b)));
      if (rankHand(seven) !== best) throw new Error(`Seven-card reduction mismatch: ${seven.map(cardText)}`);
      if (n < 1000) oracleSamples.push({ cards: seven, score: rankHand(seven) });
      comparisons++;
    }
    const result = { status: 'passed', fiveCardHands: 2598960, categories, sevenCardComparisons: comparisons, elapsedMs: Math.round(performance.now() - started), oracleSamples };
    writeJson(flags.get('out') ?? 'output/solver/evaluator-verification.json', result); console.log(JSON.stringify({ ...result, oracleSamples: `${oracleSamples.length} saved for independent Python comparison` }, null, 2)); return;
  }
  if (!['kuhn', 'river', 'holdem'].includes(command)) throw new Error(`Unknown command: ${command}`);
  const allowed = new Set(['spec', 'iterations', 'seed', 'max-nodes', 'max-visits', 'resume', 'out', 'target']);
  if ([...flags.keys()].some(key => !allowed.has(key))) throw new Error('Unrecognized solver option. Run npm run solver -- help.');
  const iterations = integer('iterations', command === 'holdem' ? 100 : 5000), seed = integer('seed', 1, 0xffffffff);
  const limits = { maxInformationSets: integer('max-nodes', 200_000), maxVisitsPerPass: integer('max-visits', 2_000_000, 20_000_000) };
  const specification = command === 'kuhn' ? { kind: 'kuhn', algorithm: 'exact-cfr', objective: 'chips' }
    : command === 'river' ? { kind: 'river', algorithm: 'exact-cfr', objective: 'centered-chips', game: load(flags.get('spec') ?? 'examples/solver/river.json') as RiverSpec }
    : { kind: 'holdem', algorithm: 'external-sampling-mccfr', objective: 'chips', game: load(flags.get('spec') ?? 'examples/solver/six-max.json') };
  const river = command === 'river' ? riverGame(specification.game as RiverSpec) : null;
  if (command === 'holdem') {
    const gameSpec = specification.game;
    if (gameSpec.schema !== 'riverlab.holdem.v1' || gameSpec.objective !== 'chip-ev'
      || Object.keys(gameSpec).some(k => !['schema', 'objective', 'config'].includes(k))
      || Object.keys(gameSpec.config ?? {}).some(k => !Object.keys(defaultConfig).includes(k))) throw new Error('Full-street training currently supports the declared chip-EV config only. ICM/bounty training is not implemented.');
  }
  const sampled = command === 'holdem' ? holdemGame(specification.game.config as HoldemConfig) : kuhn;
  const players = command === 'holdem' ? sampled.players : 2;
  const worlds = command === 'kuhn' ? kuhnWorlds() : river?.worlds;
  const trainer = new CfrTrainer(players, seed, limits);
  if (flags.has('resume')) restore(trainer, specification, flags.get('resume')!);
  const initial = worlds ? exactMetrics(worlds, trainer.averagePolicy, players, limits.maxVisitsPerPass) : null;
  let quality = initial, stoppedReason = 'iteration-budget', completed = 0;
  const target = number('target', command === 'kuhn' ? .005 : .1), started = performance.now();
  const convergence: { iteration: number; exploitability: number | null; nashConv: number; value: number[] }[] = [];
  console.log(`Training ${command}, players=${players}, chance-worlds=${worlds?.length ?? 'sampled'}, additional-iterations=${iterations}`);
  for (let i = 0; i < iterations; i++) {
    try { if (worlds) trainer.exactIteration(worlds); else trainer.sampledIteration(sampled); }
    catch (error) { if (!(error instanceof ResourceLimitError)) throw error; stoppedReason = error.message; break; }
    completed++;
    if ((i + 1) % 100 === 0 || i === iterations - 1) {
      if (worlds) { quality = exactMetrics(worlds, trainer.averagePolicy, players, limits.maxVisitsPerPass); convergence.push({ iteration: trainer.iterations, exploitability: quality.exploitability, nashConv: quality.nashConv, value: quality.value }); }
      if ((i + 1) % 1000 === 0 || i === iterations - 1 || (quality?.exploitability !== null && quality?.exploitability !== undefined && quality.exploitability <= target)) console.log(`iteration=${trainer.iterations}, information-sets=${trainer.nodes.size}${quality ? `, exploitability=${quality.exploitability!.toFixed(6)}` : ', full-game exploitability=unmeasured'}`);
      if (quality?.exploitability !== null && quality?.exploitability !== undefined && quality.exploitability <= target) { stoppedReason = 'target-reached'; break; }
    }
  }
  if (worlds) quality = exactMetrics(worlds, trainer.averagePolicy, players, limits.maxVisitsPerPass);
  const result = checkpoint(trainer, specification, { completedAdditionalIterations: completed, elapsedMs: Math.round(performance.now() - started), stoppedReason,
    converged: quality ? quality.exploitability! <= target : false, targetExploitability: worlds ? target : null, initialQuality: initial, quality, convergence,
    rootStrategy: worlds ? rootStrategies(worlds, trainer) : null,
    scope: command === 'kuhn' ? 'Three-card Kuhn correctness benchmark, not Holdem.' : command === 'river'
      ? 'Two-player river, exact weighted supplied ranges, exact suits, declared finite bet-size/aggression abstraction, chip EV. Exploitability applies only to this game.'
      : 'Two-to-nine-player full-street NLH chip-EV training, uniform deck, exact suit isomorphism and configured action abstraction. No measured equilibrium or full-MTT guarantee.',
    limitations: ['No bounty-aware or ICM training objective.', 'Enumeration checkpoints are separate from the web range-vector engine.', 'Reference implementation; native optimization is pending.'] });
  const output = flags.get('out') ?? `output/solver/${command}.json`;
  writeJson(output, result);
  console.log(JSON.stringify({ output, iterations: trainer.iterations, informationSets: trainer.nodes.size, elapsedMs: result.elapsedMs, stoppedReason, quality }, null, 2));
  if (completed === 0 && stoppedReason !== 'target-reached') process.exitCode = 2;
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
