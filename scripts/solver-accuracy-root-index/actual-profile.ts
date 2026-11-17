import {GeneralSolver} from '../../src/solver/general-solver';
import type {OutcomeCfr} from '../../src/solver/outcome-cfr';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {OutcomeDeadline} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import {RootIndexStream,type IndexMode} from './selector';
type Compiled=ReturnType<typeof compileGeneralPosition>;
/** Research qualification at the actual GeneralSolver private-sample seam.
 * No traversal, averaging, policy key, game rule or production file changes.
 * This wrapper does not add a trainer-resume or whole-episode rollback claim. */
export class IndexedActualProfile{
 readonly base:GeneralSolver;readonly rootIndex:RootIndexStream;readonly trainer:OutcomeCfr;private stopped?:{phase:string;message?:string};proposals=0;nullProposals=0;
 constructor(readonly compiled:Compiled,readonly seed:number,readonly deadline:number,readonly maxUpdates:number,readonly rootMode:IndexMode){
  this.rootIndex=new RootIndexStream(rootMode,seed);
  this.base=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates,maxInformationSets:250000},compiled.valuation);this.trainer=Reflect.get(this.base,'trainer');
  const original=Reflect.get(this.base,'sample');Reflect.set(this.base,'sample',(cycleIndex:number)=>{const index=this.rootIndex.next(cycleIndex,this.base.priors[compiled.model.actor].length,this.deadline);this.proposals++;const sample=original.call(this.base,index);if(!sample)this.nullProposals++;return sample;});
 }
 step(){if(this.stopped)return false;try{return this.base.step();}catch(e){if(e instanceof OutcomeDeadline)this.stopped={phase:'time-budget'};else if(e instanceof ResourceLimitError)this.stopped={phase:'resource-limit',message:String(e)};else throw e;return false;}}
 diagnostics(){return{...this.base.diagnostics(),rootIndex:this.rootIndex.diagnostics(),interceptedProposals:this.proposals,nullProposals:this.nullProposals,selectorStop:this.stopped,researchOnly:true,boundary:'Actual v9 dispatch and update semantics with only private root-index interception. Existing full-action/external transaction limits remain; no production change or sampler resume.'};}
}
