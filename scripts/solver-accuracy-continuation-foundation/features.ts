import {handCategory,rankHand,validateCards} from '../../src/solver/cards';
/** Deliberately coarse own/public observation, NOT an equity oracle.
 * Retaining every street's abstract observation plus exact public action
 * history prevents forgetting earlier abstract signals. Exact private-card
 * information is voluntarily discarded; original-game attacks remain required. */
export function privateSignals(own:readonly number[],board:readonly number[]):number[][]{
 const ranks=own.map(c=>Math.floor(c/4)+2).sort((a,b)=>b-a),[hi,lo]=ranks,pre=Math.floor((hi+lo/2+(hi===lo?12:0)+(own[0]%4===own[1]%4?2:0)-Math.max(0,hi-lo-1))/4),result=[[pre]];
 for(const count of [3,4,5])if(board.length>=count){
  const b=board.slice(0,count),all=[...own,...b],rank=rankHand(all),category=handCategory(rank),first=Math.floor(rank/15**4)%15,rs=new Set(all.map(c=>Math.floor(c/4))),suits=[0,0,0,0],bs=[0,0,0,0],br=b.map(c=>Math.floor(c/4));for(const c of all)suits[c%4]++;for(const c of b)bs[c%4]++;
  let draw=0;for(let high=4;high<13;high++){let n=0;for(let r=high-4;r<=high;r++)n+=Number(rs.has(r));if(n===4)draw=1;}if([12,0,1,2,3].filter(r=>rs.has(r)).length===4)draw=1;
  result.push([category,first<6?0:first<10?1:2,Number(count<5&&Math.max(...suits)===4),Number(count<5&&draw>0&&category!==4),ranks.filter(r=>r-2>Math.max(...br)).length,Math.min(3,Math.max(...bs)),Number(new Set(br).size<br.length)]);
 }
 return result;
}
export function featureKey(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]):string{
 return JSON.stringify(['own-public-street-signals-v1',player,privateSignals(own,board),history,actions]);
}
export function checkedFeatureKey(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]):string{
 validateCards([...own,...board]);if(own.length!==2||![0,3,4,5].includes(board.length)||!Number.isInteger(player)||player<0||!actions.length)throw Error('Invalid actor observation');return featureKey(player,own,board,history,actions);
}
