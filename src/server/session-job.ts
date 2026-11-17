import type { Hand } from '../domain/types';
import { compileDecisions } from '../analysis/session-model';
import { initialPriors, MultiStreetDecisionSolver, propagateRanges } from '../solver/session-solver';
import type { SampledDecision, SessionSettings } from '../solver/session-solver';
import { ResourceLimitError } from '../solver/cfr';
import { BrowserRiverSession } from '../solver/browser-session';
import { riverRoot, configureHand, replayPath } from '../analysis/hand-analysis';
import { parseSolveForm } from '../ui/solve-conditions';
import { cardText } from '../solver/cards';
import { CHIP_EV,validateObjective } from '../analysis/objective';
import type { AnalysisObjective } from '../analysis/objective';
import { tournamentValuation } from '../solver/tournament-value';

import type { SessionJob } from '../analysis/session-contract';
import type { DecisionTrainingCheckpoint } from '../analysis/training-checkpoint';
export type { SessionJob } from '../analysis/session-contract';
export interface TrainingControl {checkpoint?:DecisionTrainingCheckpoint;save?:(checkpoint:DecisionTrainingCheckpoint)=>Promise<void>;warning?:(message:string)=>void;restored?:(cursor:number,engine:DecisionTrainingCheckpoint['engine'])=>void;intervalMs?:number}
export async function solveSessionHand(hand:Hand,settings:SessionSettings,progress:(results:Record<string,SampledDecision>,cursor:number|null,message:string)=>void,cached:Record<string,SampledDecision>={},requestedObjective:AnalysisObjective=CHIP_EV,control:TrainingControl={}):Promise<{results:Record<string,SampledDecision>;issues:SessionJob['issues']}>{
  const objective=validateObjective(hand,requestedObjective),valuation=tournamentValuation(hand,objective,settings.seed);
  const compiled=compileDecisions(hand),results:Record<string,SampledDecision>={};
  let priors=initialPriors(hand.players.length);
  let river: {session:BrowserRiverSession;record:ReturnType<typeof configureHand>;players:number[]}|undefined;
  const riverModels=compiled.decisions.filter(d=>d.street==='river');
  const completeRiver=riverModels.every(d=>cached[String(d.cursor)]);
  for(const model of compiled.decisions){
    const saved=cached[String(model.cursor)];
    const fullyCovered=saved&&(saved.engine!=='outcome-cfr-abstract-v1'||saved.node.rows.length===saved.node.rangeCombos?.length);
    if(saved&&fullyCovered&&JSON.stringify(saved.model)===JSON.stringify(model)&&(saved.engine!=='range-vector-ts-cfr-v1'||completeRiver)){
      results[String(model.cursor)]=saved;priors=propagateRanges(priors,saved);progress(results,model.cursor,`Restored ${model.street} decision`);continue;
    }
    progress(results,model.cursor,`Training ${model.street}: ${model.actors[model.actor]}`);
    const live=model.data.folded.flatMap((f,i)=>!f?[i]:[]);
    if(objective.kind==='chip-ev'&&model.street==='river'&&live.length===2&&model.config.bigBlind===hand.bigBlind){
      if(!river){
        const root=riverRoot(hand).root;
        if(!root)throw new Error('A two-player river root could not be reconstructed.');
        const form={...root.form,oopRange:'ALL',ipRange:'ALL'},record=configureHand(hand,form);
        const request=parseSolveForm(form),players=root.actors.map(name=>model.actors.indexOf(name));
        request.specification.ranges=players.map(p=>priors[p].filter(h=>h.weight>0).map(h=>({hand:h.cards.map(cardText).join(''),weight:h.weight}))) as typeof request.specification.ranges;
        const session=new BrowserRiverSession(request.specification,{iterations:50_000,targetExploitability:request.specification.pot*.005,maxTimeMs:Math.min(30_000,settings.secondsPerDecision*1000)});
        let resumedPhase:DecisionTrainingCheckpoint['phase']='training';
        if(control.checkpoint?.cursor===model.cursor&&control.checkpoint.engine==='range-vector-ts-cfr-v1')try{session.restore(control.checkpoint.state);resumedPhase=control.checkpoint.phase;control.restored?.(model.cursor,control.checkpoint.engine);}catch{control.warning?.('Exact river training checkpoint is incompatible; this decision will restart.');}
        let last=performance.now(),lastSave=performance.now();
        const save=async(phase:DecisionTrainingCheckpoint['phase'])=>{if(control.save){await control.save({schema:'riverlab.decision-training.v1',cursor:model.cursor,engine:'range-vector-ts-cfr-v1',phase,state:session.checkpoint()});lastSave=performance.now();}};
        while(resumedPhase==='training'&&session.iterations<session.budget.iterations&&session.elapsedMs<session.budget.maxTimeMs){
          session.step();
          if(session.iterations===1||performance.now()-lastSave>=(control.intervalMs??3000))await save('training');
          if(performance.now()-last>500){progress(results,model.cursor,`River iterations: ${session.iterations}`);last=performance.now();await new Promise(r=>setTimeout(r,0));if(session.quality().exploitability!<=session.budget.targetExploitability)break;}
        }
        const phase=session.quality().exploitability!<=session.budget.targetExploitability?'target-reached':session.iterations>=session.budget.iterations?'iteration-budget':'time-budget';
        await save(phase);
        river={session,record,players};
      }
      const query=replayPath(hand,river.record,model.cursor);
      if(query.error){compiled.issues.push({cursor:model.cursor,street:model.street,error:query.error});break;}
      const snapshot=river.session.snapshot(query.path,'time-budget');
      if(!snapshot.node||snapshot.node.player<0)throw new Error(snapshot.nodeError||'Missing recorded river decision.');
      const local=snapshot.node.player,p=river.players[local],rootModel=compiled.decisions.find(d=>d.street==='river')!;
      const offset=rootModel.data.remaining[p]+snapshot.specification.pot/2-model.config.stacks[p];
      const node={...snapshot.node,player:p,path:[],remaining:[...model.data.remaining],roundBets:[...model.data.roundBets],rows:snapshot.node.rows.map(r=>({...r,actions:r.actions.map(a=>({...a,ev:a.ev+offset}))}))};
      const gap=snapshot.quality.exploitability!;
      results[String(model.cursor)]={schema:'riverlab.session-decision.v1',engine:'range-vector-ts-cfr-v1',model,node,episodes:0,passes:0,informationSets:snapshot.informationSets,elapsedMs:snapshot.elapsedMs,samplesPerAction:0,minEffectiveSamples:0,maxStandardError:null,continuationFallbackRate:0,phase:gap<=river.session.budget.targetExploitability?'target-reached':'time-budget',equilibriumQuality:'finite-river-tree',rangeSource:'uniform-preflop-and-action-propagation',exact:{exploitability:gap,iterations:snapshot.iterations}};
    }else{
      const solver=new MultiStreetDecisionSolver(model,priors,settings,valuation);let phase:SampledDecision['phase']='sample-budget',last=performance.now(),lastSave=performance.now(),finished=false;
      if(control.checkpoint?.cursor===model.cursor&&control.checkpoint.engine==='outcome-cfr-abstract-v1')try{solver.restore(control.checkpoint.state);if(control.checkpoint.phase!=='training'){phase=control.checkpoint.phase;finished=true;}control.restored?.(model.cursor,control.checkpoint.engine);}catch{control.warning?.('Sampled training checkpoint is incompatible; this decision will restart.');}
      const save=async(savedPhase:DecisionTrainingCheckpoint['phase'])=>{if(control.save){await control.save({schema:'riverlab.decision-training.v1',cursor:model.cursor,engine:'outcome-cfr-abstract-v1',phase:savedPhase,state:solver.checkpoint()});lastSave=performance.now();}};
      try{
        while(!finished&&solver.passes<settings.passes){
          if(solver.passes>=1&&solver.elapsedMs>=settings.secondsPerDecision*1000){phase='time-budget';break;}
          solver.step();
          if(solver.passes===1/solver.groups.length||performance.now()-lastSave>=(control.intervalMs??3000))await save('training');
          if(performance.now()-last>500){progress(results,model.cursor,`Training ${model.street}: ${Math.floor(solver.passes)} passes`);last=performance.now();await new Promise(r=>setTimeout(r,0));}
        }
      }catch(error){if(!(error instanceof ResourceLimitError))throw error;phase='resource-limit';}
      await save(phase);
      progress(results,model.cursor,`Evaluating ${model.street} action EVs`);
      results[String(model.cursor)]=solver.result(phase);
    }
    progress(results,model.cursor,`Completed ${Object.keys(results).length} of ${compiled.decisions.length} decisions`);
    try{priors=propagateRanges(priors,results[String(model.cursor)]);}
    catch(error){compiled.issues.push({cursor:model.cursor,street:model.street,error:error instanceof Error?error.message:String(error)});break;}
    await new Promise(r=>setTimeout(r,0));
  }
  return {results,issues:compiled.issues};
}
