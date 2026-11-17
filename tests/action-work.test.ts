import {expect,it} from 'vitest';
import type {GameState} from '../src/solver/game';
import {forecastExternalWork} from '../src/solver/action-work';
class PublicTree implements GameState {
 constructor(readonly depth=0){}
 get player(){return [0,1,2,0,-1][this.depth];}
 actions(){return this.player<0?[]:['a','b','c'];}
 child(){return new PublicTree(this.depth+1);}
 informationKey():string{throw Error('Private observation access');}
 returns():number[]{throw Error('Utility access');}
}
it('bounds complete external traversals using public actions without reading private observations or utilities',()=>{
 const r=forecastExternalWork(new PublicTree(),[0,1,2,3]);
 expect(r).toEqual({complete:true,publicNodes:121,playerWork:{0:19,1:11,2:9,3:5},externalEligible:[0,1,2,3]});
 expect(forecastExternalWork(new PublicTree(),[0,1,2,3],{maxExternalVisits:10})).toMatchObject({playerWork:{0:11,1:11,2:9,3:5},externalEligible:[2,3]});
});
it('authorizes no extra enumeration after partial work or deadline exhaustion',()=>{
 for(const [limits,reason]of [[{maxPublicNodes:1},'public-limit'],[{maxDepth:1},'depth-limit'],[{deadline:-1},'deadline']]as const){
  expect(forecastExternalWork(new PublicTree(),[0,1,2],limits)).toMatchObject({complete:false,playerWork:{},externalEligible:[],reason});
 }
});
it('rejects malformed public work limits and target lists',()=>{
 for(const limits of [{maxPublicNodes:0},{maxExternalVisits:NaN},{maxDepth:1.5},{deadline:NaN}])expect(()=>forecastExternalWork(new PublicTree(),[0],limits)).toThrow();
 for(const targets of [[],[0,0],[-1],[1.2]])expect(()=>forecastExternalWork(new PublicTree(),targets)).toThrow();
});
