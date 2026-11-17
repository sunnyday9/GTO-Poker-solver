import type {GameState} from '../../src/solver/game';
import type {HoldemState} from '../../src/solver/holdem';
import {Baselines,type Snapshot} from './baselines';
/** Public sufficient condition: folded target cannot win a contested pot,
 * and another contribution already at least matches theirs, preventing a
 * later unmatched refund. Custom dead-post models may fail this condition. */
export function fixedFoldChipValue(h:HoldemState,target:number,afterFold=false):number|undefined{
 const d=h.data;if(!(d.folded[target]||afterFold)||!d.committed.some((v,p)=>p!==target&&v>=d.committed[target]))return undefined;
 const value=-d.committed[target]-h.initialPot/d.folded.length;return value===0?0:value;
}
/** Target-specific utility integration only. The actual game/evaluation is
 * unchanged. Never used for ICM, where others' future stacks still matter. */
export function integrateFold(root:GameState,target:number,chip:boolean):GameState{
 if(!chip)return root;
 const wrap=(s:GameState):GameState=>{if(s.player<0)return s;const h=Reflect.get(s,'state') as HoldemState;if(!h)throw Error('Missing public fold-accounting state');const v=fixedFoldChipValue(h,target);if(v!==undefined)return{player:-1,actions:()=>[],child:()=>{throw Error('Integrated target terminal');},informationKey:()=>{throw Error('Integrated target has no decision');},returns:()=>h.data.folded.map((_,p)=>p===target?v:0)};return{player:s.player,state:h,actions:()=>s.actions(),informationKey:()=>s.informationKey(),child:a=>wrap(s.child(a)),returns:()=>s.returns()}as GameState;};return wrap(root);
}
/** Optional exact fold-action control variate; separate from tail integration.
 * Partial baselines need not reduce overall root variance. */
export class FoldBaselines extends Baselines{
 constructor(readonly chip:boolean,alpha=0,bound=1,maxRows=250000,describe?:ConstructorParameters<typeof Baselines>[3]){super(alpha,bound,maxRows,describe);}
 override snapshot(target:number,state:GameState,key:string,actions:readonly string[]):Snapshot{
  const s=super.snapshot(target,state,key,actions);if(!this.chip)return s;const h=Reflect.get(state,'state') as HoldemState;if(!h)throw Error('Missing fold baseline state');const v=fixedFoldChipValue(h,target);if(v!==undefined)s.values.fill(v);else if(state.player===target&&actions.includes('fold')){const f=fixedFoldChipValue(h,target,true);if(f!==undefined)s.values[actions.indexOf('fold')]=f;}return s;
 }
}
