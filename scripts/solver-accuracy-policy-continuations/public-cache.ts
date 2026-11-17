import {HoldemState,type HoldemConfig,type BettingState,Deal} from '../../src/solver/holdem';
interface PublicNode{data:BettingState;actions?:readonly string[];children:Map<string,PublicNode>}
export class PublicCache{
 readonly root:PublicNode;nodes=1;
 constructor(data:BettingState,readonly limit:number){this.root={data,children:new Map()};}
}
/** Only immutable public betting data is shared. Each visit keeps its own
 * Deal, ranks, settlement cache and utilities. */
export class PublicHoldem extends HoldemState{
 constructor(config:HoldemConfig,deal:Deal,data:BettingState,readonly cache:PublicCache,readonly publicNode?:PublicNode){super(config,deal,data);}
 override actions():readonly string[]{if(this.publicNode?.actions)return this.publicNode.actions;const result=super.actions();return this.publicNode?(this.publicNode.actions=result):result;}
 override child(action:string):PublicHoldem{
  let node=this.publicNode?.children.get(action);if(node)return new PublicHoldem(this.config,this.deal,node.data,this.cache,node);
  const next=super.child(action);if(this.publicNode&&this.cache.nodes<this.cache.limit){node={data:next.data,children:new Map()};this.publicNode.children.set(action,node);this.cache.nodes++;}return new PublicHoldem(this.config,this.deal,next.data,this.cache,node);
 }
}
