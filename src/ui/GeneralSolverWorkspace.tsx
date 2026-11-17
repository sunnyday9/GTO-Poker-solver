import { useEffect, useRef, useState } from 'react';
import { useLocale } from './i18n';
import { cardText } from '../solver/cards';
import { GENERAL_BUDGET } from '../solver/general-solver';
import type { GeneralDiagnostics, GeneralPolicyRow } from '../solver/general-solver';
import type { GeneralPositionRequest } from '../solver/general-position';
import './general-solver.css';

interface Result {diagnostics:GeneralDiagnostics;rows:GeneralPolicyRow[];position:{actor:number;pot:number;remaining:number[];generatedActions:string[];history:string[]}}
const numbers=(text:string)=>text.trim().split(/[\s,]+/).filter(Boolean).map(Number);
function errorCopy(message:string,zh:boolean):string{
  if(!zh||/[\u3400-\u9fff]/.test(message))return message;
  if(/information.set|node.*budget|resource.limit/i.test(message))return'达到信息集或资源上限，结果为部分计算。可缩小范围后重新计算。';
  if(/card|board/i.test(message))return'公共牌或底牌格式有误，或同一张牌重复出现。请使用 As、Kd 等格式，并核对街次对应的公共牌数量。';
  if(/range|weight|combo/i.test(message))return'范围输入有误：请检查底牌是否重复、权重是否在 0 到 1 之间，以及是否与公共牌冲突。';
  if(/action|prefix|raise|wager|bet amount/i.test(message))return'公开行动序列不合法。请核对行动顺序、跟注金额与加注总额，使用 fold、check、call 或 r:100 格式。';
  if(/stack|blind|chip|ante/i.test(message))return'筹码、盲注或前注设置不合法。请按座位填写整数起始筹码，并检查盲注和前注。';
  if(/payout|prize/i.test(message))return'奖金设置不合法。请为所有剩余玩家提供按名次递减的非负整数奖金。';
  if(/time|limit|budget/i.test(message))return'计算超过上限或计算参数无效。请检查计算时间、随机种子，或缩小范围后重试。';
  return'局面输入或计算出错。请检查人数、街次、公开行动和范围设置后重试。';
}
export function GeneralSolverWorkspace({active}:{active:boolean}){
  const {locale}=useLocale(),zh=locale==='zh-CN',t=(en:string,cn:string)=>zh?cn:en;
  const[street,setStreet]=useState<GeneralPositionRequest['street']>('preflop'),[players,setPlayers]=useState(2),[button,setButton]=useState(0),[stacks,setStacks]=useState('2000, 2000'),[smallBlind,setSmallBlind]=useState(25),[bigBlind,setBigBlind]=useState(50),[ante,setAnte]=useState(0);
  const[board,setBoard]=useState(''),[actions,setActions]=useState(''),[ranges,setRanges]=useState(['ALL','ALL']),[objective,setObjective]=useState<'chip-ev'|'icm'>('chip-ev'),[payouts,setPayouts]=useState('1000, 500'),[seconds,setSeconds]=useState(5),[seed,setSeed]=useState(41),[filter,setFilter]=useState('');
  const[running,setRunning]=useState(false),[error,setError]=useState(''),[diagnostics,setDiagnostics]=useState<GeneralDiagnostics>(),[result,setResult]=useState<Result>();
  const worker=useRef<Worker|null>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),serial=useRef(0);
  const revision=JSON.stringify([street,players,button,stacks,smallBlind,bigBlind,ante,board,actions,ranges,objective,payouts,seconds,seed]);
  function stop(){worker.current?.terminate();worker.current=null;clearTimeout(timer.current);setRunning(false);}
  useEffect(()=>{stop();setResult(undefined);setDiagnostics(undefined);setError('');},[revision]);
  useEffect(()=>{if(!active)stop();return()=>{worker.current?.terminate();clearTimeout(timer.current);};},[active]);
  function solve(){
    stop();setError('');setResult(undefined);setDiagnostics(undefined);
    try{
      const compact=board.replace(/[\s,]+/g,''),position:GeneralPositionRequest={street,stacks:numbers(stacks),button,smallBlind,bigBlind,ante,board:compact.match(/.{1,2}/g)??[],actions:actions.trim().split(/[\s,]+/).filter(Boolean),ranges,objective,payouts:numbers(payouts)};
      if(position.stacks.length!==players)throw new Error(t('Enter one starting stack per seat.','请为每个座位输入一个起始筹码数。'));
      const id=String(++serial.current),job=new Worker(new URL('../solver/general-worker.ts',import.meta.url),{type:'module'});worker.current=job;setRunning(true);
      const fail=(message:string)=>{if(worker.current!==job)return;stop();setError(message);};
      job.onerror=event=>{event.preventDefault();fail(t('Solver worker failed. The previous position was not changed.','求解线程出错，原局面未被修改。'));};
      job.onmessage=event=>{if(worker.current!==job||event.data.id!==id)return;if(event.data.kind==='error'){fail(event.data.error);return;}setDiagnostics(event.data.diagnostics);if(event.data.kind==='result'){setResult(event.data);stop();}};
      timer.current=setTimeout(()=>fail(t('Computation exceeded its limit. Try a smaller range or more time.','计算超过上限，请缩小范围或增加计算时间。')),seconds*1000+5000);
      job.postMessage({id,position,budget:{seed,maxMs:seconds*1000,maxUpdates:100000,maxInformationSets:GENERAL_BUDGET.maxInformationSets}});
    }catch(e){stop();setError(e instanceof Error?e.message:String(e));}
  }
  function resize(count:number){setPlayers(count);setButton(Math.min(button,count-1));setStacks(Array(count).fill(2000).join(', '));setRanges(Array(count).fill('ALL'));setPayouts(Array.from({length:count},(_,i)=>Math.round(1000*(count-i)/count)).join(', '));}
  const comboFilter=filter.replace(/\s/g,'').toLowerCase();
  const visible=result?.rows.filter(row=>{const cards=row.cards.map(cardText).map(c=>c.toLowerCase());return cards.join('').includes(comboFilter)||(comboFilter.length===4&&[...cards].reverse().join('')===comboFilter);})??[];
  const phaseText=diagnostics?({running:t('Computing','计算中'),'time-budget':t('Time limit reached','达到时间上限'),'update-budget':t('Update limit reached','达到更新上限'),'resource-limit':t('Resource limit reached','达到资源上限')})[diagnostics.phase]:'';
  return <section className="general-solver" aria-label={t('All-street solver','全街求解器')}>
    <header><p className="eyebrow">{t('ONE SOLVER · ALL POSITIONS · SHARED WITH PRACTICE','同一求解器 · 所有位置 · 与练习共用')}</p><h1>{t('All-street position solver','全街局面求解器')}</h1><p>{t('Build a legal position from public actions, declare each range, and calculate its action profile. The practice AI uses this same engine.','通过公开行动构建合法局面，设置各玩家范围，计算行动策略。练习中的 AI 使用同一引擎。')}</p></header>
    <p className="general-notice">{t('Experimental calculation. Input coverage is not a GTO accuracy certificate. Finite wager sizes, sampled chance and untrained continuations limit the result.','实验性计算。能够接受这些局面，不代表其 GTO 精度已被验证。下注尺度、机会采样和未训练的后续状态均会影响结果。')}</p>
    <form onSubmit={e=>{e.preventDefault();solve();}}>
      <div className="general-fields">
        <label>{t('Street','街次')}<select value={street} onChange={e=>{const next=e.target.value as GeneralPositionRequest['street'];setStreet(next);setBoard(['As','Kd','7c','4h','2s'].slice(0,({preflop:0,flop:3,turn:4,river:5})[next]).join(' '));}}>{(['preflop','flop','turn','river'] as const).map((value,i)=><option key={value} value={value}>{[t('Preflop','翻牌前'),t('Flop','翻牌'),t('Turn','转牌'),t('River','河牌')][i]}</option>)}</select></label>
        <label>{t('Players','人数')}<select value={players} onChange={e=>resize(Number(e.target.value))}>{[2,3,4,5,6,7,8,9].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
        <label>{t('Dealer button','庄位')}<select value={button} onChange={e=>setButton(Number(e.target.value))}>{Array.from({length:players},(_,i)=><option key={i} value={i}>{t('Seat','座位')} {i+1}</option>)}</select></label>
        <label>{t('Small blind','小盲注')}<input type="number" min="1" step="1" required value={smallBlind} onChange={e=>setSmallBlind(Number(e.target.value))}/></label>
        <label>{t('Big blind','大盲注')}<input type="number" min="1" step="1" required value={bigBlind} onChange={e=>setBigBlind(Number(e.target.value))}/></label>
        <label>{t('Ante per player','每人前注')}<input type="number" min="0" step="1" required value={ante} onChange={e=>setAnte(Number(e.target.value))}/></label>
        <label>{t('Compute seconds','计算秒数')}<select value={seconds} onChange={e=>setSeconds(Number(e.target.value))}>{[1,3,5,10,30].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
        <label>{t('Random seed','随机种子')}<input type="number" min="0" max="4294967295" step="1" required value={seed} onChange={e=>setSeed(Number(e.target.value))}/></label>
        <label>{t('Objective','优化目标')}<select value={objective} onChange={e=>setObjective(e.target.value as typeof objective)}><option value="chip-ev">{t('Chip EV','筹码期望值')}</option><option value="icm">{t('One-hand ICM','单手 ICM')}</option></select></label>
      </div>
      <label>{t('Starting stacks, in seat order (chips)','按座位顺序填写起始筹码')}<input required value={stacks} onChange={e=>setStacks(e.target.value)}/></label>
      <label>{t('Public board','已公开的公共牌')}<input value={board} onChange={e=>setBoard(e.target.value)} placeholder="As Kd 7c"/></label>
      <label>{t('Public action prefix','公开行动序列')}<input value={actions} onChange={e=>setActions(e.target.value)} placeholder="call check r:100 call"/></label>
      <p className="general-help">{t('Amounts are integer chips. r:100 means raise/bet to 100. An incomplete prefix is advanced using calls/checks to the selected street; those generated actions are shown with the result. The next actor and pot follow the legal history.','金额为整数筹码，r:100 表示下注或加注到 100。序列不足时以跟注或过牌推进到所选街次，自动补齐的行动会随结果显示。行动方与底池由合法历史确定。')}</p>
      <fieldset><legend>{t('Declared current ranges','声明的当前范围')}</legend><p className="general-help">{t('ALL, AA, AKs, QQ+, AJs+, JJ-77, AsKd, or AKs:0.5. Separate entries with commas or spaces; overlapping entries are rejected.','可用 ALL、AA、AKs、QQ+、AJs+、JJ-77、AsKd 或 AKs:0.5。用空格或逗号分隔，不可重复覆盖同一底牌。')}</p><div className="general-ranges">{ranges.map((value,i)=><label key={i}>{t('Seat','座位')} {i+1} {t('range','范围')}<input required value={value} onChange={e=>setRanges(ranges.map((r,j)=>j===i?e.target.value:r))}/></label>)}</div></fieldset>
      {objective==='icm'&&<label>{t('Payouts by finishing place','按名次填写奖金')}<input required value={payouts} onChange={e=>setPayouts(e.target.value)}/><small>{t('All remaining tournament players must be seated in this model. No bounty or future blind changes.','此模型要求所有剩余选手均在桌上，不包含赏金或未来涨盲。')}</small></label>}
      <div className="general-toolbar"><button className="primary" type="submit" disabled={running||!active}>{running?t('Computing…','计算中……'):t('Calculate position','计算局面')}</button>{running&&<button type="button" onClick={stop}>{t('Cancel calculation','取消计算')}</button>}</div>
    </form>
    {error&&<p role="alert" className="general-error">{errorCopy(error,zh)}</p>}
    {diagnostics&&<p role="status">{phaseText} · {diagnostics.traversal==='range-vector-public-outcome'?t('Range-vector linear CFR with public action sampling','范围向量线性 CFR，采样公开行动'):diagnostics.traversal==='range-vector-full-chance'?t('Range-vector DCFR with full chance traversal','范围向量 DCFR，完整遍历发牌分支'):diagnostics.traversal==='range-vector-public-chance'?t('Range-vector linear CFR with public chance sampling','范围向量线性 CFR，采样公共牌'):diagnostics.traversal==='full-action-chance-sampling'?t('Full action traversal with chance sampling','完整行动遍历与机会采样'):diagnostics.traversal==='adaptive-action-sampling'?t('Selective updater action traversal','按更新方选择行动遍历方式'):diagnostics.traversal==='external-action-sampling'?t('All updater actions with opponent sampling','遍历更新方全部行动并采样对手行动'):t('Outcome sampling','结果采样')} · {diagnostics.updates} {t('completed updates','次完整更新')} · {diagnostics.rootCovered}/{diagnostics.rootTotal} {t('root combos trained','根节点底牌已训练')} · {diagnostics.elapsedMs} ms{diagnostics.message?` · ${errorCopy(diagnostics.message,zh)}`:''}</p>}
    {result&&<section className="general-results" aria-label={t('Position strategy','局面策略')}><h2>{t('Seat','座位')} {result.position.actor+1} · {t('Pot','底池')} {result.position.pot}</h2><p>{t('Remaining stacks','剩余筹码')}: {result.position.remaining.join(' / ')}</p><p>{t('Public history','公开历史')}: {result.position.history.join(' → ')||'—'}</p>{result.position.generatedActions.length>0&&<p>{t('Generated calls/checks','自动补齐的跟注或过牌')}: {result.position.generatedActions.join(' → ')}</p>}<p>{t('Untrained decision rate','未训练决策占比')}: {(result.diagnostics.continuationFallbackRate*100).toFixed(1)}%. {result.diagnostics.coverageBasis==='encountered-public-tree'&&t('This counts encountered histories only; other decisions remain unmeasured. ','此处仅统计已遇到的公开历史，其他决策尚未评估。')}{t('Uniform rows are initial strategies, not calculated GTO recommendations. EV and exploitability are not certified by this sampled run.','均匀行是初始策略，不是经过计算验证的 GTO 建议。本次采样不提供经过验证的 EV 或可利用度。')}</p>
      <label>{t('Filter exact combo','筛选具体底牌')}<input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="AsKd"/></label>
      <div className="general-table-wrap"><table><thead><tr><th>{t('Combo','底牌')}</th><th>{t('Coverage','训练状态')}</th>{result.rows[0]?.actions.map(a=><th key={a}>{a}</th>)}</tr></thead><tbody>{visible.slice(0,30).map(row=><tr key={row.cards.join(',')}><td>{row.cards.map(cardText).join(' ')}</td><td>{row.covered?t('Trained average','训练平均策略'):t('Untrained · uniform','未训练 · 均匀初始策略')}</td>{row.frequencies.map((f,i)=><td key={i}>{(f*100).toFixed(1)}%</td>)}</tr>)}</tbody></table></div><small>{t('Showing','显示')} {Math.min(30,visible.length)}/{visible.length} · {t('Use the exact-combo filter to inspect another hand.','可用具体底牌筛选其他行。')}</small></section>}
  </section>;
}
