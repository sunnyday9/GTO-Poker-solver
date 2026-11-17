export function icmEquity(stacks:number[],payouts:number[],hero=0):number{
 if(stacks.length!==payouts.length||stacks.length<2||stacks.length>4||stacks.filter(s=>s===0).length>1||stacks.some(s=>!Number.isFinite(s)||s<0)||payouts.some((p,i)=>!Number.isFinite(p)||p<0||i>0&&p>payouts[i-1])||stacks.reduce((a,b)=>a+b,0)<=0||!Number.isInteger(hero)||hero<0||hero>=stacks.length)throw Error('Invalid small-field ICM inputs');
 function walk(ids:number[],place:number):number{if(ids.length===1)return ids[0]===hero?payouts[place]:0;const total=ids.reduce((n,id)=>n+stacks[id],0);return ids.reduce((sum,id)=>sum+stacks[id]/total*(id===hero?payouts[place]:walk(ids.filter(other=>other!==id),place+1)),0);}
 return walk(stacks.map((_,i)=>i),0);
}
