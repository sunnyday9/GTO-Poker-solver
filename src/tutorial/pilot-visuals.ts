import { icmEquity, pilotExercises, pilotModels, type PilotModel } from './pilot-exercises';
import { settlePots } from './side-pots';

export const pilotActivitiesFor=(unitId:string)=>pilotExercises.filter(e=>e.unitId===unitId&&e.role==='guided'&&pilotModels[e.id]).map(exercise=>({exercise,model:pilotModels[exercise.id]}));
/** Derive visual rows from the same model inputs used by the graded case. No training or sampling. */
export function pilotDiagram(model:PilotModel){
 if(model.kind==='side-pots')return {...model,settled:settlePots(model.board,model.players)};
 if(model.kind==='pot-odds'){
  const finalPot=model.pot+model.bet+model.call;
  return {...model,finalPot,threshold:model.call/finalPot,ev:model.equity===undefined?undefined:model.equity*finalPot-model.call};
 }
 if(model.kind==='conditioning'){
  const value=model.valueMass*model.valueLike,bluff=model.bluffMass*model.bluffLike,total=value+bluff;
  return {...model,value,bluff,total,posterior:total?bluff/total:null};
 }
 const before=icmEquity(model.stacks,model.payouts),winEquity=icmEquity(model.win,model.payouts),loseEquity=icmEquity(model.lose,model.payouts),after=(winEquity+loseEquity)/2;
 return {...model,before,winEquity,loseEquity,after,delta:after-before,expectedChips:(model.win[0]+model.lose[0])/2};
}
