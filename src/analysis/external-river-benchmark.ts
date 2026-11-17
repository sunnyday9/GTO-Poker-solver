import type { RiverSpec } from '../solver/river';
import { riverGame } from '../solver/river';
import { card,cardText } from '../solver/cards';
import type { NodeStrategy } from '../solver/node-strategy';
import { HoldemState } from '../solver/holdem';
import { exactMetrics } from '../solver/metrics';

export interface ExternalRiverReference {
  schema:'riverlab.external-river-reference.v1';specification:RiverSpec;
  source:{name:string;version:string;capturedAt:string;evidence:string[];capture:'ui-transcription'|'export';rake:number;objective:'chip-ev';gameMatched:boolean;evBaseline:'unknown'|'root-centered'|'net-gain-from-node-remaining';evBaselineVerified:boolean;evScale:number;displayedConvergence?:string};
  nodes:{path:string[];player:number;rows:{hand:string;actions:{id:string;frequency:number;ev?:number}[]}[]}[];
}
const key=(hand:string)=>{if(!/^[2-9TJQKA][cdhs][2-9TJQKA][cdhs]$/.test(hand))throw new Error('Invalid external exact combo.');const cards=hand.match(/../g)!.map(card);if(cards[0]===cards[1])throw new Error('Duplicate private card.');return cards.sort((a,b)=>a-b).join(',');};
const pathKey=(path:readonly string[])=>JSON.stringify(path);

/** External data is evidence, not an accuracy certificate. Missing policies are never filled with zero/uniform actions. */
export function compareExternalRiver(specification:RiverSpec,ourNodes:NodeStrategy[],reference:ExternalRiverReference){
  const source=reference?.source;
  if(reference?.schema!=='riverlab.external-river-reference.v1'||!source?.name||!source.version||!Number.isFinite(Date.parse(source.capturedAt))||!Array.isArray(source.evidence)||!source.evidence.length||!['ui-transcription','export'].includes(source.capture)||source.objective!=='chip-ev'||source.rake!==0||source.gameMatched!==true||!Number.isFinite(source.evScale)||source.evScale<=0||!['unknown','root-centered','net-gain-from-node-remaining'].includes(source.evBaseline))throw new Error('External reference requires captured, matched, zero-rake chip-EV provenance.');
  const ours=riverGame(specification),external=riverGame(reference.specification);
  if(JSON.stringify([...specification.board].sort())!==JSON.stringify([...reference.specification.board].sort())||specification.pot!==reference.specification.pot||JSON.stringify(specification.stacks)!==JSON.stringify(reference.specification.stacks)||specification.button!==reference.specification.button)throw new Error('External board, pot, stacks or player order differs.');
  const worlds=(game:typeof ours)=>new Map(game.worlds.map(w=>{const s=w.state as HoldemState;return [s.deal.holes.map(h=>[...h].sort((a,b)=>a-b).join(',')).join('|'),w.probability];}));
  const chance=worlds(ours),otherChance=worlds(external);if(chance.size!==otherChance.size||[...chance].some(([hand,p])=>!otherChance.has(hand)||Math.abs(p-otherChance.get(hand)!)>1e-12))throw new Error('External exact ranges or chance weights differ.');
  const tree=(state:HoldemState)=>{const nodes=new Map<string,HoldemState>();const walk=(s:HoldemState,path:string[])=>{if(s.player<0)return;if(nodes.size>=4096)throw new Error('Benchmark public tree is too large.');nodes.set(pathKey(path),s);for(const action of s.actions())walk(s.child(action),[...path,action]);};walk(state,[]);return nodes;};
  const treeA=tree(ours.worlds[0].state as HoldemState),treeB=tree(external.worlds[0].state as HoldemState);
  if(treeA.size!==treeB.size||[...treeA].some(([path,state])=>state.player!==treeB.get(path)?.player||JSON.stringify(state.actions())!==JSON.stringify(treeB.get(path)?.actions())))throw new Error('External betting tree differs.');
  if(!Array.isArray(reference.nodes)||reference.nodes.length>treeA.size)throw new Error('Invalid external node coverage.');
  const imported=new Map<string,Map<string,ExternalRiverReference['nodes'][number]['rows'][number]>>(),missing:string[]=[];
  const playerCombos=[0,1].map(p=>new Set(ours.worlds.map(w=>key((w.state as HoldemState).deal.holes[p].map(cardText).join('')))));
  for(const node of reference.nodes){const path=pathKey(node.path),state=treeA.get(path);if(!state||state.player!==node.player||imported.has(path)||!Array.isArray(node.rows)||node.rows.length>1326)throw new Error('External path, actor or duplicate node is invalid.');const rows=new Map<string,typeof node.rows[number]>();
    for(const row of node.rows){const hand=key(row.hand),actions=state.actions();if(!playerCombos[state.player].has(hand)||rows.has(hand)||!Array.isArray(row.actions)||row.actions.length!==actions.length||new Set(row.actions.map(a=>a.id)).size!==actions.length||row.actions.some(a=>!actions.includes(a.id)||!Number.isFinite(a.frequency)||a.frequency<0||a.frequency>1||(a.ev!==undefined&&!Number.isFinite(a.ev)))||Math.abs(row.actions.reduce((s,a)=>s+a.frequency,0)-1)>1e-6)throw new Error('External combo/actions/probabilities are invalid.');rows.set(hand,row);}
    imported.set(path,rows);
  }
  for(const [path,state]of treeA)for(const hand of playerCombos[state.player])if(!imported.get(path)?.has(hand))missing.push(`${path}:${hand}`);
  const details:{path:string[];hand:string;action:string;frequencyDeltaPp:number;evDeltaChips:number|null;evDeltaBB:number|null}[]=[],nodeDistances:{path:string[];commonCombos:number;rangeMass:number;weightedTotalVariation:number|null}[]=[];
  const evEnabled=source.evBaseline!=='unknown'&&source.evBaselineVerified===true;
  for(const node of ourNodes){const path=pathKey(node.path),state=treeA.get(path);if(!state||node.player!==state.player||JSON.stringify(node.actions.map(a=>a.id))!==JSON.stringify(state.actions()))throw new Error('Riverlab snapshot does not match the declared benchmark tree.');let mass=0,distance=0,count=0;
    for(const row of node.rows){if(!row.trained||row.probability<=0)continue;const other=imported.get(path)?.get(key(row.hand));if(!other)continue;let tv=0;for(const action of row.actions){const a=other.actions.find(a=>a.id===action.id)!;const delta=action.frequency-a.frequency;tv+=Math.abs(delta)/2;const offset=source.evBaseline==='net-gain-from-node-remaining'?specification.pot/2+state.data.committed[state.player]:0;const ev=evEnabled&&a.ev!==undefined?action.ev-(a.ev*source.evScale-offset):null;if(ev!==null&&!Number.isFinite(ev))throw new Error('External EV normalization overflowed.');details.push({path:node.path,hand:row.hand,action:action.id,frequencyDeltaPp:delta*100,evDeltaChips:ev,evDeltaBB:ev===null?null:ev/specification.bigBlind});}mass+=row.probability;distance+=row.probability*tv;count++;}
    nodeDistances.push({path:node.path,commonCombos:count,rangeMass:mass,weightedTotalVariation:mass?distance/mass:null});
  }
  const referenceQuality=missing.length?null:exactMetrics(ours.worlds,state=>{const s=state as HoldemState,path=pathKey(s.data.history.filter(h=>h!=='/').map(h=>h.slice(h.indexOf(':')+1))),row=imported.get(path)?.get(key(s.deal.holes[s.player].map(cardText).join('')));if(!row)throw new Error('Reference lacks a required counterfactual policy.');return s.actions().map(id=>row.actions.find(a=>a.id===id)!.frequency);});
  const evs=details.flatMap(d=>d.evDeltaBB===null?[]:[Math.abs(d.evDeltaBB)]);
  return {schema:'riverlab.external-river-comparison.v1',source,scope:'Only this matched finite heads-up river game; not full-game/MTT precision',referencePolicyCoverage:missing.length?'partial':'complete',missingPolicies:missing,comparedActions:details.length,maxAbsoluteFrequencyDeltaPp:details.length?Math.max(...details.map(d=>Math.abs(d.frequencyDeltaPp))):null,meanAbsoluteFrequencyDeltaPp:details.length?details.reduce((s,d)=>s+Math.abs(d.frequencyDeltaPp),0)/details.length:null,maxAbsoluteEvDeltaBB:evs.length?Math.max(...evs):null,evComparison:evEnabled?'baseline-aligned where supplied':'not compared: baseline unverified',referencePolicyQuality:referenceQuality,nodeDistances,details};
}
