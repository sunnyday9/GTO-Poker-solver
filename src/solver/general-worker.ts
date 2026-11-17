import { compileGeneralPosition } from './general-position';
import type { GeneralPositionRequest } from './general-position';
import { GeneralSolver } from './general-solver';
import type { GeneralBudget } from './general-solver';
self.onmessage=(event:MessageEvent<{id:string;position:GeneralPositionRequest;budget:Partial<GeneralBudget>}>)=>{
  const{id,position,budget}=event.data;
  try{
    const compiled=compileGeneralPosition(position),solver=new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation);
    const chunk=()=>{try{const diagnostics=solver.runChunk(40);if(diagnostics.phase==='running'){self.postMessage({kind:'progress',id,diagnostics});setTimeout(chunk,0);}else self.postMessage({kind:'result',id,diagnostics,rows:solver.rootPolicies(),position:{actor:compiled.model.actor,pot:compiled.pot,remaining:compiled.remaining,generatedActions:compiled.generatedActions,history:compiled.model.data.history}});}catch(error){self.postMessage({kind:'error',id,error:error instanceof Error?error.message:String(error)});}};
    chunk();
  }catch(error){self.postMessage({kind:'error',id,error:error instanceof Error?error.message:String(error)});}
};
