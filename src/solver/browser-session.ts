import type { QualityMetrics } from './metrics.ts';
import type { NodeStrategy } from './node-strategy.ts';
import type { RiverSpec } from './river.ts';
import { RangeRiverSolver } from './range-river';
import type { RangeTrainingCheckpoint } from './range-river';

export interface SolveBudget { iterations: number; targetExploitability: number; maxTimeMs: number }
export type SolvePhase = 'running' | 'target-reached' | 'iteration-budget' | 'time-budget' | 'resource-limit';
export interface RiverTrainingCheckpoint {schema:'riverlab.river-session-training.v1';budget:SolveBudget;elapsedMs:number;engine:RangeTrainingCheckpoint}
export interface BrowserSolveSnapshot {
  schema: 'riverlab.web-solve.v2';
  engine: 'range-vector-ts-cfr-v1';
  specification: RiverSpec;
  iterations: number;
  informationSets: number;
  worlds: number;
  elapsedMs: number;
  quality: QualityMetrics;
  node: NodeStrategy | null;
  nodeError: string | null;
  phase: SolvePhase;
}

export class BrowserRiverSession {
  readonly engine: RangeRiverSolver;
  readonly started = performance.now();
  private measuredIteration = -1;
  private qualityCache?: QualityMetrics;
  private elapsedBefore=0;
  constructor(readonly specification: RiverSpec, readonly budget: SolveBudget) {
    if (specification.maxAggressions === null || specification.maxAggressions < 1 || specification.maxAggressions > 3 || specification.betSizes.length > 3) throw new Error('The browser solver supports 1–3 aggressive actions and up to three pot-fraction bet sizes.');
    if (!Number.isInteger(budget.iterations) || budget.iterations < 100 || budget.iterations > 50_000
      || !Number.isFinite(budget.targetExploitability) || budget.targetExploitability < 0
      || !Number.isFinite(budget.maxTimeMs) || budget.maxTimeMs < 100 || budget.maxTimeMs > 30_000) throw new Error('Invalid browser solve budget.');
    this.engine = new RangeRiverSolver(specification);
  }
  get iterations(): number { return this.engine.iterations; }
  get elapsedMs():number{return this.elapsedBefore+performance.now()-this.started;}
  checkpoint():RiverTrainingCheckpoint{return {schema:'riverlab.river-session-training.v1',budget:{...this.budget},elapsedMs:this.elapsedMs,engine:this.engine.checkpoint()};}
  restore(value:RiverTrainingCheckpoint):void{
    if(value?.schema!=='riverlab.river-session-training.v1'||JSON.stringify(value.budget)!==JSON.stringify(this.budget)||!Number.isFinite(value.elapsedMs)||value.elapsedMs<0)throw new Error('Incompatible river session checkpoint.');
    this.engine.restore(value.engine);this.elapsedBefore=value.elapsedMs-(performance.now()-this.started);this.measuredIteration=-1;this.qualityCache=undefined;
  }
  step(): void { this.engine.step(); }
  quality(): QualityMetrics {
    if (this.measuredIteration !== this.iterations) {
      this.qualityCache = this.engine.quality();
      this.measuredIteration = this.iterations;
    }
    return this.qualityCache!;
  }
  snapshot(path: readonly string[], phase: SolvePhase): BrowserSolveSnapshot {
    const quality = this.quality(); let node: NodeStrategy | null = null, nodeError: string | null = null;
    try { node = this.engine.strategy(path); }
    catch (error) { nodeError = error instanceof Error ? error.message : String(error); }
    return { schema: 'riverlab.web-solve.v2', engine: 'range-vector-ts-cfr-v1', specification: structuredClone(this.specification), iterations: this.iterations, informationSets: this.engine.informationSets,
      worlds: this.engine.worlds, elapsedMs: Math.round(this.elapsedMs), quality, node, nodeError, phase };
  }
}

export type SolverWorkerRequest = { type: 'start'; id: string; specification: RiverSpec; budget: SolveBudget; path: string[] } | { type: 'inspect'; id: string; path: string[] };
export type SolverWorkerReply = { type: 'snapshot'; id: string; snapshot: BrowserSolveSnapshot } | { type: 'error'; id: string; message: string };
