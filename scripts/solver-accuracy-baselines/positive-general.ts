import {GeneralSolver} from '../../src/solver/general-solver';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import type {GameState} from '../../src/solver/game';
import {ExternalDeadline} from '../../src/solver/external-cfr';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {BaselineTable,baselineIteration,BaselineDeadline} from './operator';
type Compiled=ReturnType<typeof compileGeneralPosition>;
/** Research seam only: retain actual GeneralSolver state/sampler/key caches
 * and dispatch, substituting its OutcomeCfr episode implementation alone.
 * Runtime asserts make private reflection explicit; no production imports. */
export class PositiveOutcome extends OutcomeCfr {
 readonly zero=new BaselineTable(0);calls=0;
 constructor(seed:number,maxNodes:number,readonly deadline:()=>number){super(seed,maxNodes);}
 override episode(root:GameState,target:number,chanceImportance=1,opponentPolicy?:((state:GameState)=>readonly number[]),integrateTerminalRoot=false,iterationWeight=1):void{
  if(opponentPolicy)throw Error('Positive diagnostic does not replace an external opponent policy');
  // Retain the existing exact last-decision integration special case.
  if(integrateTerminalRoot&&root.player>=0&&root.actions().map(a=>root.child(a)).every(c=>c.player<0))return super.episode(root,target,chanceImportance,undefined,true,iterationWeight);
  this.calls++;
  try{baselineIteration(this,root,target,this.zero,()=>{throw Error('Zero baseline queried');},{traversal:'outcome',importance:chanceImportance,iterationWeight,ownExploration:this.exploration,opponentExploration:.1,maxVisits:512,deadline:this.deadline()});}
  catch(e){if(e instanceof BaselineDeadline)throw new ExternalDeadline();throw e;}
 }
}
export function positiveGeneral(compiled:Compiled,budget:{seed:number;maxMs:number;maxUpdates:number;maxInformationSets:number}){
 const profile=new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation),old=Reflect.get(profile,'trainer');if(!(old instanceof OutcomeCfr)||old.episodes!==0||old.nodes.size!==0)throw Error('Unexpected production trainer seam');
 const replacement=new PositiveOutcome(budget.seed,budget.maxInformationSets,()=>Reflect.get(profile,'started')+budget.maxMs);if(!Reflect.set(profile,'trainer',replacement)||Reflect.get(profile,'trainer')!==replacement)throw Error('Could not install isolated episode diagnostic');return{profile,replacement};
}
