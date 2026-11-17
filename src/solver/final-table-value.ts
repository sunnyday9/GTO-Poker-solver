import { icmEquities } from './icm';
/** One-hand regular-prize model: bust ordering and split payouts match the controller. */
export function icmValues(stacks: readonly number[], starting: readonly number[], payouts: readonly number[]): number[] {
  const alive=stacks.flatMap((s,i)=>s>0?[i]:[]),values=stacks.map(()=>0);
  const equity=icmEquities(alive.map(i=>stacks[i]),payouts.slice(0,alive.length));alive.forEach((p,i)=>values[p]=equity[i]);
  const out=stacks.flatMap((s,i)=>s===0?[i]:[]).sort((a,b)=>starting[b]-starting[a]);
  for(let i=0;i<out.length;){let end=i+1;while(end<out.length&&starting[out[end]]===starting[out[i]])end++;
    const prize=out.slice(i,end).reduce((sum,_,offset)=>sum+(payouts[alive.length+i+offset]??0),0)/(end-i);
    out.slice(i,end).forEach(p=>values[p]=prize);i=end;
  }return values;
}
