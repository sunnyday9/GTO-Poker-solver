import { useSyncExternalStore } from 'react';
import { zhCN } from './zh-CN';
export type Locale = 'en' | 'zh-CN';
const listeners = new Set<() => void>();
let locale:Locale='en';
try{if(localStorage.getItem('riverlab-locale')==='zh-CN')locale='zh-CN';}catch{/* Storage may be unavailable in private profiles. */}
export const getLocale=()=>locale;
export function setLocale(value:Locale){
  locale=value;try{localStorage.setItem('riverlab-locale',value);}catch{}
  if(typeof document!=='undefined')document.documentElement.lang=value;
  listeners.forEach(listener=>listener());
}
export function useLocale(){
  const value=useSyncExternalStore(listener=>{listeners.add(listener);return()=>{listeners.delete(listener);};},getLocale,getLocale);
  return {locale:value,toggleLocale:()=>setLocale(value==='en'?'zh-CN':'en')};
}
export function tr(text:string):string{
  if(locale==='en'||!text)return text;
  const key=text.trim(),exact=zhCN[key];
  if(exact)return text.replace(key,exact);
  const patterns:[RegExp,(...matches:string[])=>string][]=[
    [/^(Call|Bet|All-in|Raise to) ([\d,.]+)$/,(_,action,n)=>`${tr(action)} ${n}`],
    [/^(Call|Bet|All-in|Raise to) ([\d,.]+) BB$/,(_,action,n)=>`${tr(action)} ${n} BB`],
    [/^(Ante|Small blind|Big blind|Return|Collect) ([\d,.]+) BB$/,(_,action,n)=>`${tr(action)} ${n} BB`],
    [/^Pot (.+) BB · (\d+) players remaining in hand$/,(_,pot,n)=>`底池 ${pot} BB · 本手剩余 ${n} 人`],
    [/^(.+): (Fold|Check|Call|Bet|Raise to|Ante|Small blind|Big blind|Return|Collect)(.*)$/,(_,player,verb,tail)=>`${player}：${tr(verb)}${tail.replace(' · All-in',' · 全下')}`],
    [/^(Starting pot|OOP stack|IP stack) must be positive, in increments of 0\.001 BB\.$/,(_,label)=>`${tr(label)}必须为正数，精确到 0.001 BB。`],
    [/^(Starting pot|OOP stack|IP stack) must not exceed 100,000 BB\.$/,(_,label)=>`${tr(label)}不得超过 100,000 BB。`],
    [/^(\d+) \/ 169 CLASSES COMPUTED$/,(_,n)=>`已计算 ${n} / 169 类手牌`],
    [/^(\d+) solved \/ (\d+) possible combos$/,(_,done,total)=>`已计算 ${done} / ${total} 个可用组合`],
    [/^(\d+) (evaluation rollouts per action) · ([\d.]+) minimum effective samples$/,(_,n,_label,effective)=>`每个行动 ${n} 次评估采样 · 最少有效样本 ${effective}`],
    [/^([\d,]+) sampled episodes · ([\d,]+) information sets$/,(_,n,infos)=>`${n} 次采样训练 · ${infos} 个信息集`],
    [/^(\d+) demo hands shown separately$/,(_,n)=>`另列 ${n} 手演示牌局`],
    [/^(\d+) (demo )?hands? imported · (\d+) duplicates? skipped(.*)$/,(_,n,demo,duplicates,tail)=>`已导入 ${n} 手${demo?'演示':''}牌局 · 已跳过 ${duplicates} 手重复牌局${tail.replace(/ · (\d+) issues?\./,' · $1 个问题。')}`],
    [/^This removes (.+) and its note from this browser\. Your downloaded source files are unaffected\.$/,(_,id)=>`将从此浏览器移除 ${id} 及其笔记。已下载的源文件不受影响。`],
    [/^([\d,.+-]+) of (spades|hearts|diamonds|clubs)$/,(_,rank,suit)=>`${rank}${({spades:'黑桃',hearts:'红桃',diamonds:'方块',clubs:'梅花'}as Record<string,string>)[suit]}`],
    [/^(Pot|Minimum bet|OOP stack|IP stack) must be a positive integer, at most (.+)\.$/,(_,label,n)=>`${tr(label)}必须为不超过 ${n} 的正整数。`],
    [/^EV ([\d,.+-]+|—) chips$/,(_,n)=>`EV ${n} 筹码`],
    [/^Evaluating (preflop|flop|turn|river) action EVs$/,(_,street)=>`正在评估${tr(street)}行动 EV`],
    [/^(Training|Evaluating) (preflop|flop|turn|river)(.*)$/,(_,verb,street,tail)=>`${tr(verb)}${tr(street)}${tail.replace(' passes',' 轮')}`],
    [/^(\d+) \/ (\d+) decisions computed · (\w+)$/,(_,done,total,state)=>`已计算 ${done} / ${total} 个决策 · ${tr(state)}`],
    [/^(\d+) \/ (\d+) decisions · (\w+)$/,(_,done,total,state)=>`${done} / ${total} 个决策 · ${tr(state)}`],
    [/^Completed (\d+) of (\d+) decisions$/,(_,done,total)=>`已完成 ${done} / ${total} 个决策`],
    [/^Local analysis attempt (\d+)\.$/,(_,n)=>`本地分析执行第 ${n} 次。`],
    [/^(\d+) decision results saved\.$/,(_,n)=>`已保存 ${n} 个决策结果。`],
    [/^River iterations: ([\d,]+)$/,(_,n)=>`河牌迭代次数：${n}`],
    [/^Restored (preflop|flop|turn|river) decision$/,(_,street)=>`已恢复${tr(street)}决策`],
    [/^(.+) · (preflop|flop|turn|river)$/,(_,name,street)=>`${name} · ${tr(street)}`],
    [/^(preflop|flop|turn|river) · (.+)$/,(_,street,name)=>`${tr(street)} · ${name}`],
    [/^(.+) · (OOP|IP) to act$/,(_,name,position)=>`${name} · 轮到${tr(position)}`],
    [/^(OOP|IP) to act$/,(_,position)=>`轮到${tr(position)}`],
    [/^Pot (.+) chips · (\d+) players remaining in hand$/,(_,pot,n)=>`底池 ${pot} 筹码 · 本手剩余 ${n} 人`],
    [/^([\d,]+) compatible hand pairs$/,(_,n)=>`${n} 个兼容手牌组合对`],
    [/^([\d,]+) information sets$/,(_,n)=>`${n} 个信息集`],
    [/^([\d,.]+)% of starting pot$/,(_,n)=>`初始底池的 ${n}%`],
    [/^([\d,.+-]+) chips$/,(_,n)=>`${n} 筹码`],
    [/^River decision (\d+) of (\d+)$/,(_,n,total)=>`河牌决策 ${n} / ${total}`],
    [/^Saved with this hand · (.+) iterations$/,(_,n)=>`已随本手保存 · ${n} 次迭代`],
    [/^(\d+) computed combos$/,(_,n)=>`已计算 ${n} 个具体组合`],
    [/^(\d+) solved \/ (\d+) possible combos$/,(_,a,b)=>`${a} 已计算 / ${b} 个可用组合`],
    [/^OOP range · (.+)$/,(_,name)=>`前位范围 · ${name}`],
    [/^IP range · (.+)$/,(_,name)=>`后位范围 · ${name}`],
    [/^Event (\d+) of (\d+)$/,(_,n,total)=>`事件 ${n} / ${total}`],
    [/^Seat (\d+)$/,(_,n)=>`座位 ${n}`],
    [/^Error: (.+)$/,(_,message)=>`错误：${tr(message)}`],
  ];
  for(const[pattern,replace]of patterns){const match=key.match(pattern);if(match)return replace(...match);}
  // Composite matrix descriptions retain card notation/numbers, localizing only known UI fragments.
  if(/^(?:[2-9TJQKA]{2}[so]?[,:]|Pot |Maximum action EV|Finite-tree exploitability:|\d[\d,]* sampled episodes)/.test(key)){
    return key.replace(/Raise to|All-in|Call|Check|Fold|Bet|Strategy unavailable|Blocked by the board|Excluded from input range|No range reach at this decision|information sets|chips|to act|left|Pot|OOP|IP|sampled episodes|evaluation rollouts per action|minimum effective samples|Maximum action EV standard error|continuation fallback|Finite-tree exploitability|iterations|unavailable/g,word=>zhCN[word]??word);
  }
  return text;
}
/** Presentation-only strings: solver data, inputs, IDs and exported JSON are never translated. */
export function d<T>(value:T):T{return (typeof value==='string'?tr(value):value) as T;}
if(typeof document!=='undefined')document.documentElement.lang=locale;
