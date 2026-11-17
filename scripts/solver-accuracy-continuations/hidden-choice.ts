import type {GameState} from '../../src/solver/game';
export interface ChoiceContext{
 readonly order:readonly number[];
 options(player:number):readonly string[];
 key(player:number):string;
 utility(selected:ReadonlyMap<number,string>):readonly number[];
}
/** Sequential representation of simultaneous PRIVATE policy commitments.
 * Neither actions nor keys receive earlier players' selections. */
export class HiddenChoice implements GameState{
 readonly player:number;readonly selected:readonly string[];
 constructor(readonly context:ChoiceContext,selected:readonly string[]=[]){
  if(new Set(context.order).size!==context.order.length||selected.length>context.order.length)throw Error('Invalid hidden choice dimensions.');
  this.selected=Object.freeze([...selected]);this.player=context.order[selected.length]??-1;
 }
 actions(){return this.player<0?[]:this.context.options(this.player);}
 informationKey(){if(this.player<0)throw Error('Terminal hidden choice has no observation.');return this.context.key(this.player);}
 child(action:string){if(this.player<0||!this.actions().includes(action))throw Error('Illegal hidden choice.');return new HiddenChoice(this.context,[...this.selected,action]);}
 returns(){if(this.player>=0)throw Error('Do not evaluate incomplete choices.');return this.context.utility(new Map(this.context.order.map((p,i)=>[p,this.selected[i]])));}
}
