import {canonicalBoard} from '../../src/solver/cards';
import {SuitGroup as CheckedSuitGroup} from './suit-group';
/** Same checked group/key; avoid per-permutation tuple allocations. */
export class SuitGroup extends CheckedSuitGroup{
 override cards(own:readonly number[],visible:readonly number[]):{own:number[];board:number[]}{
  let best=Infinity,chosen=this.maps[0];
  for(const map of this.maps){const h0=map[own[0]],h1=map[own[1]],low=Math.min(h0,h1),high=Math.max(h0,h1);let token=(53+low+1)*53+high+1;
   if(visible.length>=3){let a=map[visible[0]],b=map[visible[1]],c=map[visible[2]],t:number;if(a>b){t=a;a=b;b=t;}if(b>c){t=b;b=c;c=t;}if(a>b){t=a;a=b;b=t;}token=((token*53+a+1)*53+b+1)*53+c+1;}
   else for(const c of visible)token=token*53+map[c]+1;
   for(let i=3;i<visible.length;i++)token=token*53+map[visible[i]]+1;
   if(token<best){best=token;chosen=map;}
  }
  const a=chosen[own[0]],b=chosen[own[1]];return{own:a<b?[a,b]:[b,a],board:canonicalBoard(visible.map(c=>chosen[c]))};
 }
}
