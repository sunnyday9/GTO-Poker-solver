import type { Hand } from '../domain/types';
import { handIdentity } from './hand-analysis';
import { compileDecisions } from './session-model';
import { CHIP_EV,validateObjective } from './objective';
import type { AnalysisObjective } from './objective';
import type { SessionJob } from './session-contract';
import { rangeMatrix } from '../domain/range';
import type { ComboStrategy,SolvedAction } from '../solver/node-strategy';
import { validateNode } from './snapshot-validation';

export interface ComparisonPolicy {actions:{id:string;frequency:number;ev:number}[];strategyEv:number}
export interface ComparisonCombo {hand:string;referenceWeight:number;left:ComparisonPolicy;right:ComparisonPolicy}
export interface ComparisonClass {label:string;possibleCombos:number;leftCombos:number;rightCombos:number;referenceMass:number;combos:ComparisonCombo[];left:ComparisonPolicy|null;right:ComparisonPolicy|null;distance:number|null}
export interface StudyComparison {
  schema:'riverlab.study-comparison.v1';handId:string;handIdentity:string;cursor:number;street:string;actor:string;board:string[];bigBlind:number;
  left:{id:string;objective:AnalysisObjective;settings:SessionJob['settings'];state:SessionJob['state'];restoredAt?:string;engine?:string;evUnit:string};
  right:StudyComparison['left'];
  status:'ready'|'missing-results';missing:('left'|'right')[];actions:SolvedAction[];actionSetsMatch:boolean;evComparable:boolean;
  coverage:{leftCombos:number;rightCombos:number;commonCombos:number;leftMass:number;rightMass:number};
  classes:ComparisonClass[];distance:number|null;
}
const key=(hand:string)=>hand.match(/../g)!.sort().join('');
const policy=(row:ComboStrategy,divisor:number):ComparisonPolicy=>({actions:row.actions.map(a=>({id:a.id,frequency:a.frequency,ev:a.ev/divisor})),strategyEv:row.actions.reduce((s,a)=>s+a.frequency*a.ev/divisor,0)});
function average(combos:ComparisonCombo[],side:'left'|'right'):ComparisonPolicy|null{
  const mass=combos.reduce((s,c)=>s+c.referenceWeight,0);if(!mass)return null;
  const ids=combos[0][side].actions.map(a=>a.id);
  return {actions:ids.map(id=>({id,frequency:combos.reduce((s,c)=>s+c.referenceWeight/mass*c[side].actions.find(a=>a.id===id)!.frequency,0),ev:combos.reduce((s,c)=>s+c.referenceWeight/mass*c[side].actions.find(a=>a.id===id)!.ev,0)})),strategyEv:combos.reduce((s,c)=>s+c.referenceWeight/mass*c[side].strategyEv,0)};
}
function distance(left:ComparisonPolicy,right:ComparisonPolicy):number{return left.actions.reduce((s,a)=>s+Math.abs(a.frequency-right.actions.find(b=>b.id===a.id)!.frequency),0)/2;}
/** Shared positive-mass trained combos use A's range weights on both sides, never independent class averages. */
export function compareStudies(hand:Hand,left:SessionJob,right:SessionJob,cursor:number):StudyComparison{
  const identity=handIdentity(hand);if([left,right].some(j=>j.handId!==hand.id||j.handIdentity!==identity))throw new Error('Comparison requires studies of the same unchanged hand.');
  const model=compileDecisions(hand).decisions.find(d=>d.cursor===cursor);if(!model)throw new Error('Choose a recorded betting decision to compare.');
  const l=left.results[String(cursor)],r=right.results[String(cursor)],lo=validateObjective(hand,left.objective??CHIP_EV),ro=validateObjective(hand,right.objective??CHIP_EV);
  for(const [result,objective] of [[l,lo],[r,ro]]as const)if(result){
    if(JSON.stringify(result.model)!==JSON.stringify(model)||result.node.player!==model.actor||result.node.path.length)throw new Error('Saved strategy does not match this public decision.');
    validateNode(result.node,model.board,model.actors.length);
    if(objective.kind==='icm'?(result.utility?.unit!=='minor-currency'||result.utility.currency!==objective.currency||result.utility.objective!=='icm'):(result.utility&&result.utility.unit!=='chips'))throw new Error('Saved strategy utility units do not match its objective.');
  }
  const unit=(o:AnalysisObjective)=>o.kind==='chip-ev'?'BB':o.currency,divisor=(o:AnalysisObjective)=>o.kind==='chip-ev'?model.config.bigBlind:100;
  const meta=(j:SessionJob,o:AnalysisObjective,engine?:string)=>({id:j.id,objective:o,settings:j.settings,state:j.state,restoredAt:j.restoredAt,engine,evUnit:unit(o)});
  const actions=[...new Map([...(l?.node.actions??[]),...(r?.node.actions??[])].map(a=>[a.id,a])).values()];
  const sameActions=!!l&&!!r&&l.node.actions.length===r.node.actions.length&&l.node.actions.every(a=>r.node.actions.some(b=>a.id===b.id));
  const result:StudyComparison={schema:'riverlab.study-comparison.v1',handId:hand.id,handIdentity:identity,cursor,street:model.street,actor:model.actors[model.actor],board:model.board,bigBlind:model.config.bigBlind,left:meta(left,lo,l?.engine),right:meta(right,ro,r?.engine),status:l&&r?'ready':'missing-results',missing:[...(!l?['left' as const]:[]),...(!r?['right' as const]:[])],actions,actionSetsMatch:sameActions,evComparable:!!l&&!!r&&JSON.stringify(lo)===JSON.stringify(ro),coverage:{leftCombos:0,rightCombos:0,commonCombos:0,leftMass:0,rightMass:0},classes:[],distance:null};
  const ls=(l?.node.rows??[]).filter(c=>c.trained&&c.probability>0),rs=(r?.node.rows??[]).filter(c=>c.trained&&c.probability>0),rightByKey=new Map(rs.map(c=>[key(c.hand),c]));
  const common=ls.flatMap(a=>{const b=rightByKey.get(key(a.hand));return b?[{label:a.handClass,hand:key(a.hand),referenceWeight:a.probability,left:policy(a,divisor(lo)),right:policy(b,divisor(ro)),rightWeight:b.probability}]:[];});
  result.coverage={leftCombos:ls.length,rightCombos:rs.length,commonCombos:common.length,leftMass:common.reduce((s,c)=>s+c.referenceWeight,0),rightMass:common.reduce((s,c)=>s+c.rightWeight,0)};
  result.classes=rangeMatrix(model.board).map(cell=>{const combos=common.filter(c=>c.label===cell.label).map(({hand,referenceWeight,left,right})=>({hand,referenceWeight,left,right})),left=average(combos,'left'),right=average(combos,'right'),mass=combos.reduce((s,c)=>s+c.referenceWeight,0);return {label:cell.label,possibleCombos:cell.available.length,leftCombos:ls.filter(c=>c.handClass===cell.label).length,rightCombos:rs.filter(c=>c.handClass===cell.label).length,referenceMass:mass,combos,left,right,distance:sameActions&&mass?combos.reduce((s,c)=>s+c.referenceWeight/mass*distance(c.left,c.right),0):null};});
  const mass=result.coverage.leftMass;if(sameActions&&mass)result.distance=result.classes.reduce((s,c)=>s+(c.distance??0)*c.referenceMass/mass,0);
  return result;
}

export function comparisonDetail(cell:ComparisonClass,combo='all'):{left:ComparisonPolicy;right:ComparisonPolicy}|null{
  if(combo!=='all'){const row=cell.combos.find(c=>c.hand===combo);return row?{left:row.left,right:row.right}:null;}return cell.left&&cell.right?{left:cell.left,right:cell.right}:null;
}
