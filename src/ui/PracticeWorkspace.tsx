import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Play, Pause, Download, RotateCcw, Spade } from 'lucide-react';
import { PokerCard } from './PokerCard';
import { PracticeWagers } from './PracticeWagers';
import { formatPracticeWager, type WagerUnit } from '../practice/wagers';
import { useLocale } from './i18n';
import { cardText } from '../solver/cards';
import { PRACTICE_KEY, act, actorQuery, current, defaults, finished, identity, nextHand, resultOf, restore, reviewExport, start, stateOf } from '../practice/session';
import type { Session, Setup, PracticeHand } from '../practice/session';
import type { PolicyReply } from '../practice/policy';
import { presentAction } from '../practice/action-presentation';
import type { ActionPresentation } from '../practice/action-presentation';
import './practice.css';
import { completedDecisionLesson, type PracticeLessonRequest } from '../practice/coaching';
import { PracticeCoaching } from './PracticeCoaching';
import { PracticeEvidence } from './PracticeEvidence';
import { TrainingScope } from './TrainingScope';

function download(text:string,name:string){const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function readSave(){try{const raw=localStorage.getItem(PRACTICE_KEY);return {session:raw?restore(raw):null,raw,error:''};}catch{return {session:null,raw:null,error:'save'};}}
export function PracticeWorkspace({active,onLearn}:{active:boolean;onLearn?:(request:PracticeLessonRequest)=>void}){
  const {locale}=useLocale(),zh=locale==='zh-CN',t=(en:string,cn:string)=>zh?cn:en;
  const [saved]=useState(readSave),[session,setSession]=useState<Session|null>(saved.session),[setup,setSetup]=useState<Setup>(saved.session?.setup??defaults());
  const [paused,setPaused]=useState(true),[thinking,setThinking]=useState(false),[error,setError]=useState(saved.error?t('Saved practice could not be read. Original data has been kept.','练习存档无法读取，原始数据已保留。'):''),[storageError,setStorageError]=useState('');
  const [amountUnit,setAmountUnit]=useState<WagerUnit>('BB'),[reset,setReset]=useState(false),[revealed,setRevealed]=useState(false),[reviewCursor,setReviewCursor]=useState(-1),[reviewHandNumber,setReviewHandNumber]=useState(0);
  const [pace,setPace]=useState('normal');
  const [solverMilliseconds,setSolverMilliseconds]=useState(5000);
  const [cue,setCue]=useState<{identity:string;action:ActionPresentation|null}|null>(null);
  const [flight,setFlight]=useState<{x:number;y:number;dx:number;dy:number}|null>(null);
  const table=useRef<HTMLDivElement>(null);
  const cueClock=useRef({identity:'',remaining:0});
  const live=useRef(session);live.current=session;
  const running=useRef(false);running.current=active&&!paused;
  const h=session?current(session):null;
  const key=session?identity(session):'';
  const presenting=!!cue&&cue.identity===key;
  const action=presenting?cue.action:null;
  const state=h?stateOf(h,action? action.cursor : h.moves.length):null;
  const terminal=state?.player===-1&&!presenting;
  const terminalResult=terminal&&h?resultOf(h):undefined;
  function commit(next:Session,posts=false){
    setCue({identity:identity(next),action:posts?null:presentAction(current(next))});
    setSession(next);
  }
  const heroIndex=h&&session?h.seats.indexOf(session.setup.hero):-1,human=state&&state.player>=0&&state.player===heroIndex;
  const reviewHand=session?.hands.find(hand=>hand.number===reviewHandNumber)??h;
  const reviewDecisionState=reviewHand&&reviewCursor>=0?stateOf(reviewHand,reviewCursor):null;
  const lesson=session&&reviewHand&&reviewCursor>=0?completedDecisionLesson(session,reviewHand.number,reviewCursor):undefined;
  const lastPolicy=session?.hands.flatMap(hand=>hand.moves).findLast(move=>move.policy)?.policy;
  // Keep each public action visible before the next actor/board is shown. Pausing freezes the clock.
  useEffect(()=>{
    if(!cue)return;
    const duration=pace==='slow'?2400:pace==='fast'?650:1500;
    if(cueClock.current.identity!==cue.identity){cueClock.current={identity:cue.identity,remaining:duration};}
    if(!active||paused)return;
    const started=performance.now();
    const timer=setTimeout(()=>setCue(null),cueClock.current.remaining);
    return()=>{clearTimeout(timer);cueClock.current.remaining=Math.max(0,cueClock.current.remaining-(performance.now()-started));};
  },[cue?.identity,active,paused,pace]);
  useLayoutEffect(()=>{
    if(!presenting||!action?.paid){setFlight(null);return;}
    const element=table.current;
    if(!element)return;
    const measure=()=>{
      const origin=element.querySelector(`[data-seat-index="${action.actor}"] .practice-hole`)?.getBoundingClientRect();
      const destination=element.querySelector('.practice-pot-total')?.getBoundingClientRect();
      const bounds=element.getBoundingClientRect();
      if(origin&&destination)setFlight({x:origin.x+origin.width/2-bounds.x,y:origin.y+origin.height/2-bounds.y,dx:destination.x+destination.width/2-origin.x-origin.width/2,dy:destination.y+destination.height/2-origin.y-origin.height/2});
    };
    measure();const resize=new ResizeObserver(measure);resize.observe(element);window.addEventListener('resize',measure);
    return()=>{resize.disconnect();window.removeEventListener('resize',measure);};
  },[cue?.identity,presenting]);
  useEffect(()=>{if(!active)setPaused(true);},[active]);
  useEffect(()=>{if(!session)return;try{localStorage.setItem(PRACTICE_KEY,JSON.stringify(session));setStorageError('');}catch{setStorageError(t('Saving failed. Keep this page open or export completed hands.','保存失败。请保持页面打开，或导出已完成的牌局。'));}},[session,locale]);
  useEffect(()=>{setRevealed(false);setReviewCursor(-1);setReviewHandNumber(0);},[session?.id,h?.number]);
  useEffect(()=>{
    if(!active||paused||presenting||!session||!state||terminal||human||error)return;
    let worker:Worker|undefined,cancelled=false;
    setThinking(true);
    const fail=()=>{if(cancelled)return;setError(t('AI calculation failed or timed out. Retry this decision; no substitute bot was used.','AI 计算失败或超时。可重试当前决策；系统没有改用其他策略。'));setPaused(true);setThinking(false);worker?.terminate();};
    const timeout=setTimeout(fail,solverMilliseconds+5000);
    try{
      worker=new Worker(new URL('../practice/policy-worker.ts',import.meta.url),{type:'module'});
      worker.onerror=event=>{event.preventDefault();fail();};
      worker.onmessage=(event:MessageEvent<PolicyReply&{ok:boolean}>)=>{
        if(cancelled||!running.current||!live.current||event.data.identity!==identity(live.current))return;
        if(!event.data.ok){fail();return;}
        try{commit(act(live.current,event.data.action,event.data.record,event.data.identity,event.data.belief));setThinking(false);clearTimeout(timeout);worker?.terminate();}catch{fail();}
      };
      worker.postMessage({...actorQuery(session),solverMilliseconds});
    }catch{fail();}
    return()=>{cancelled=true;clearTimeout(timeout);worker?.terminate();setThinking(false);};
  },[key,active,paused,presenting,human,locale,error,solverMilliseconds]);
  function begin(){try{commit(start(setup),true);setError('');setPaused(false);setReset(false);}catch{setError(t('Check positive integer stacks and blinds, nonnegative antes, and descending payouts.','请检查筹码、盲注是否为正整数，前注是否非负，以及奖金是否按名次递减。'));}}
  function submit(action:string){if(!session||!human||paused||presenting||!active)return;try{commit(act(session,action));}catch{setError(t('Enter a legal integer raise-to amount within the displayed limits.','请输入合法的整数加注总额，并遵守下方金额范围。'));}}
  const bb=(chips:number)=>`${formatPracticeWager(chips,amountUnit,session?.setup.bigBlind??setup.bigBlind)} ${amountUnit==='BB'?'BB':t('chips','筹码')}`;
  const actionName=(action:string,currentBet=state?.data.currentBet??0)=>action==='fold'?t('Fold','弃牌'):action==='check'?t('Check','过牌'):action==='call'?t('Call','跟注'):`${currentBet===0?t('Bet','下注'):t('Raise to','加注到')} ${bb(Number(action.slice(2)))}`;
  const recordedActionName=(hand:PracticeHand,cursor:number)=>{
    const move=hand.moves[cursor];
    return actionName(move.action,move.action.startsWith('r:')?stateOf(hand,cursor).data.currentBet:0)+(move.action==='call'?` ${bb(move.call)}`:'');
  };
  const cueName=(a:ActionPresentation)=>({fold:t('Fold','弃牌'),check:t('Check','过牌'),call:t('Call','跟注'),bet:t('Bet','下注'),raise:t('Raise to','加注到'),'all-in':t('All-in','全下')})[a.kind];
  const seatName=(seat:number)=>seat===session?.setup.hero?t('You','你'):`AI ${seat+1}`;
  const actionText=action?`${seatName(h!.seats[action.actor])}: ${cueName(action)}${action.paid?` ${bb(action.kind==='raise'?action.to:action.paid)}`:''}`:'';
  return <section className="practice-page" data-training-mode="experimental-rules" aria-label={t('Final-table practice','决赛桌练习')}>
    <header className="practice-heading"><div><span className="eyebrow">{t('PLAY • OBSERVE • REVIEW','实战 · 观察 · 复盘')}</span><h1>{t('Your seat at the final table.','坐上决赛桌。')}</h1><p>{t('An untimed, private practice table. Take your time with every decision.','在本机与 AI 对战。没有决策倒计时，每一步都可以慢慢想。')}</p></div><Spade size={36} aria-hidden="true"/></header>
    <TrainingScope/>
    {(!session||error)&&<PracticeEvidence/>}
    <div className="practice-quality"><strong>{t('Experimental sampled CFR · GTO quality unmeasured','实验性 CFR 采样策略 · GTO 水平尚未验证')}</strong><span>{t('These opponents use computed action mixes. They are not certified GTO opponents.','AI 按计算出的行动概率出牌，但目前不能视为经过验证的 GTO 对手。')}</span></div>
    {(error||storageError)&&<div className="practice-error" role="alert"><p>{error||storageError}</p>{session&&<button onClick={()=>{setError('');setPaused(false);}}>{t('Retry decision','重试当前决策')}</button>}{saved.error&&<button onClick={()=>{const raw=localStorage.getItem(PRACTICE_KEY);if(raw)download(raw,'practice-original.json');}}>{t('Download original save','下载原始存档')}</button>}</div>}
    {(!session||reset)?<form className="practice-setup" onSubmit={e=>{e.preventDefault();begin();}}>
      <div><h2>{t('Set up your final table','设置决赛桌')}</h2><p>{t('Fixed blinds · per-player antes · regular prizes · no bounties','固定盲注 · 每人前注 · 常规奖金 · 无赏金')}</p></div>
      <label>{t('Starting players','起始人数')}<select value={setup.seats} onChange={e=>setSetup(defaults(Number(e.target.value) as 6|9))}><option value="6">{t('6 players','6 人桌')}</option><option value="9">{t('9 players','9 人桌')}</option></select></label>
      <label>{t('Your seat','你的座位')}<select value={setup.hero} onChange={e=>setSetup({...setup,hero:Number(e.target.value)})}>{setup.stacks.map((_,i)=><option key={i} value={i}>{i+1}</option>)}</select></label>
      <label>{t('AI policy','AI 策略')}<select value="sampled" onChange={()=>{}}><option value="sampled">{t('Shared all-street solver (experimental)','共享全街求解器（实验性）')}</option><option disabled>{t('Validated GTO (unavailable)','已验证的 GTO（暂无）')}</option></select></label>
      <label>{t('AI compute (seconds)','AI 计算时间（秒）')}<select value={solverMilliseconds} onChange={e=>setSolverMilliseconds(Number(e.target.value))}>{[1000,3000,5000,10000].map(ms=><option key={ms} value={ms}>{ms/1000}</option>)}</select></label>
      <label>{t('AI objective','AI 优化目标')}<select value={setup.objective} onChange={e=>setSetup({...setup,objective:e.target.value as Setup['objective']})}><option value="icm">{t('Prize equity (ICM)','奖金权益（ICM）')}</option><option value="chip-ev">{t('Chip EV','筹码期望值')}</option></select></label>
      {(['smallBlind','bigBlind','ante'] as const).map((field,i)=><label key={field}>{[t('Small blind (chips)','小盲注（筹码）'),t('Big blind (chips)','大盲注（筹码）'),t('Ante per player (chips)','每人前注（筹码）')][i]}<input type="number" required min={i===2?0:1} step="1" value={setup[field]} onChange={e=>setSetup({...setup,[field]:Number(e.target.value)})}/></label>)}
      <fieldset className="practice-stack-inputs"><legend>{t('Starting stacks (chips)','起始筹码')}</legend>{setup.stacks.map((value,i)=><label key={i}>{t('Seat','座位')} {i+1}<input type="number" min="1" step="1" required value={value} onChange={e=>setSetup({...setup,stacks:setup.stacks.map((v,j)=>j===i?Number(e.target.value):v)})}/></label>)}</fieldset>
      <fieldset className="practice-stack-inputs"><legend>{t('Payouts by place (prize units)','各名次奖金（奖金单位）')}</legend>{setup.payouts.map((value,i)=><label key={i}>#{i+1}<input type="number" min="0" step="1" required value={value} onChange={e=>setSetup({...setup,payouts:setup.payouts.map((v,j)=>j===i?Number(e.target.value):v)})}/></label>)}</fieldset>
      <p className="practice-setup-note">{t('The seated players are the entire remaining field. ICM values only this hand’s resulting stacks and payouts; it excludes future blind changes. Chip EV ignores prize incentives.','桌上玩家就是赛事剩余的全部选手。ICM 仅评估本手结束后的筹码与奖金权益，不包含未来涨盲。筹码期望值模式不考虑奖金因素。')}</p>
      <div className="practice-toolbar"><button className="primary" type="submit">{session?t('Replace session and deal','替换本次练习并发牌'):t('Take my seat','入座发牌')}</button>{session&&<button type="button" onClick={()=>setReset(false)}>{t('Keep current session','继续原练习')}</button>}</div>
    </form>:null}
    {session&&h&&state&&!reset&&<>
      <div className="practice-toolbar"><span>{t('Hand','第')} {h.number}{zh?' 手':''} · {h.seats.length} {t('players','人')} · {session.setup.objective==='icm'?t('Prize equity (ICM)','奖金权益（ICM）'):t('Chip EV','筹码期望值')}</span><button onClick={()=>setPaused(p=>!p)} disabled={terminal}><span aria-hidden="true">{paused?<Play size={14}/>:<Pause size={14}/>}</span>{paused?t('Resume','继续'):t('Pause','暂停')}</button><button onClick={()=>download(reviewExport(session),'riverlab-practice-review.json')}><Download size={14} aria-hidden="true"/>{t('Export completed hands','导出已完成牌局')}</button><button onClick={()=>{setPaused(true);setReset(true);}}><RotateCcw size={14} aria-hidden="true"/>{t('New session','新练习')}</button></div>
      <div className={`practice-table ${paused||!active?'motion-paused':''}`} ref={table} data-terminal={terminal} data-hand={h.number} data-presenting={presenting}>
        {action&&flight&&<div key={cue!.identity} className="practice-chip-flight" aria-hidden="true" style={{left:flight.x,top:flight.y,'--flight-x':`${flight.dx}px`,'--flight-y':`${flight.dy}px`} as React.CSSProperties}><i/><i/><i/><span>+{bb(action.paid)}</span></div>}
        <div className="practice-felt"/>
        <div className="practice-board"><span className="eyebrow">{terminal?t('HAND COMPLETE','本手结束'):t(['PREFLOP','FLOP','TURN','RIVER'][state.data.street],['翻牌前','翻牌','转牌','河牌'][state.data.street])}</span><strong className="practice-pot-total">{t('Pot','底池')} {bb(state.pot)}</strong><div className="practice-cards">{Array.from({length:5},(_,i)=>{const dealt=terminal&&state.data.folded.filter(v=>!v).length>1||revealed||i<[0,3,4,5][state.data.street];return <span className={dealt?'practice-board-deal':''} key={`${h.number}:${i}:${!!dealt}`} style={{'--deal-delay':`${i*75}ms`} as React.CSSProperties}><PokerCard value={dealt?cardText(h.board[i]):undefined}/></span>;})}</div><small>{t('Blinds','盲注')} {session.setup.smallBlind}/{session.setup.bigBlind} · {t('Ante','前注')} {session.setup.ante}</small></div>
        {h.seats.map((seat,i)=>{
          const angle=(i-heroIndex)*Math.PI*2/h.seats.length+Math.PI/2;
          const visible=seat===session.setup.hero||revealed||(terminal&&!state.data.folded[i]&&state.data.folded.filter(v=>!v).length>1);
          const stack=terminal?terminalResult!.stacks[i]:state.data.remaining[i];
          const latest=h.moves.findLast(move=>move.actor===i);
          const badge=action?.actor===i?action:latest?presentAction(h,h.moves.indexOf(latest)):null;
          return <article key={seat} data-seat-index={i} className={`practice-seat ${action?.actor===i?`is-performing is-${action.kind}`:''} ${state.player===i?'acting':''} ${seat===session.setup.hero?'hero':''} ${state.data.folded[i]?'folded':''}`} style={{'--seat-x':`${50+42*Math.cos(angle)}%`,'--seat-y':`${49+39*Math.sin(angle)}%`} as React.CSSProperties} aria-label={`${t('Seat','座位')} ${seat+1}`}>
            <div className="practice-seat-name"><strong>{seatName(seat)}</strong><span>{(i===h.config.button?'D ':i===(h.seats.length===2?h.config.button:(h.config.button+1)%h.seats.length)?'SB ':i===(h.config.button+(h.seats.length===2?1:2))%h.seats.length?'BB ':'')}{state.player===i?t('To act','行动中'):state.data.folded[i]?t('Folded','已弃牌'):stack===0?(terminal?t('Eliminated','已出局'):t('All-in','全下')):''}</span></div>
            {badge?<span className={`practice-action-badge badge-${badge.kind}`}>{cueName(badge)}{badge.paid?` ${bb(badge.kind==='raise'?badge.to:badge.paid)}`:''}</span>:<span className="practice-action-badge badge-post">{t('Posts','缴纳')} {bb(state.data.committed[i])}</span>}
            <div className="practice-hole">{[0,1].map(j=><PokerCard key={j} value={visible?cardText(h.holes[i][j]):undefined} hiddenLabel={t('Face-down card','底牌未公开')}/>)}</div><strong>{bb(stack)}</strong><small>{t('In pot','已投入')} {bb(state.data.committed[i])}</small>
          </article>;
        })}
      </div>
      <div className="practice-playback">
        <label>{t('AI compute (seconds)','AI 计算时间（秒）')}<select value={solverMilliseconds} onChange={e=>setSolverMilliseconds(Number(e.target.value))}>{[1000,3000,5000,10000].map(ms=><option key={ms} value={ms}>{ms/1000}</option>)}</select></label>
        <label>{t('Amount unit','金额单位')}<select aria-label={t('Amount unit','金额单位')} value={amountUnit} onChange={event=>setAmountUnit(event.target.value as WagerUnit)}><option value="BB">BB</option><option value="chips">{t('Chips','筹码')}</option></select></label>
        <label>{t('Action speed','行动播放速度')}<select value={pace} onChange={e=>setPace(e.target.value)}><option value="slow">{t('Slow · follow each action','慢速 · 看清每个行动')}</option><option value="normal">{t('Normal','正常')}</option><option value="fast">{t('Fast','快速')}</option></select></label>
        {presenting&&<button disabled={paused||!active} onClick={()=>setCue(null)}>{t('Continue now','立即继续')}</button>}
      </div>
      <div className="practice-status" role="status" aria-live="polite">{presenting?(action?`${actionText}${action.paid?` · ${t('Adds to pot','向底池投入')} ${bb(action.paid)}`:action.kind==='check'?` · ${t('No chips added','不投入筹码')}`:` · ${t('Cards go into the muck','底牌弃入废牌堆')}`}${paused?` · ${t('Paused','已暂停')}`:''}`:t('Posting blinds and antes. Chips go into the pot.','正在缴纳盲注与前注，筹码进入底池。')):terminal?t('Hand complete. Review the result or deal the next hand.','本手结束。可以复盘，也可以继续下一手。'):paused?t('Paused. Your next decision will wait.','已暂停，不会自动推进牌局。'):human?t('Your decision. There is no time limit.','轮到你行动，没有时间限制。'):thinking?t('AI is computing an action mix…','AI 正在计算行动概率……'):t('Preparing the next decision…','正在准备下一个决策……')}</div>
      {human&&!terminal&&<div className="practice-controls" aria-label={t('Your actions','你的行动')}>
        <div className="practice-toolbar">{(state.callCost?['fold','call']:['check']).map(action=><button className={action==='fold'?'secondary':'primary'} key={action} disabled={paused||presenting} onClick={()=>submit(action)}>{actionName(action)} {action==='call'?bb(state.callCost):''}</button>)}</div>
        <PracticeWagers key={`${key}:${amountUnit}`} state={state} unit={amountUnit} disabled={paused||presenting||!active} onAction={submit}/>
      </div>}
      {terminal&&<section className="practice-result"><h2>{t('At the end of this hand','本手结果')}</h2>{terminalResult!.pots.map((pot,i)=><p key={i}>{pot.refund?t('Uncalled return','退回未跟注筹码'):i===0?t('Main pot','主池'):t('Side pot','边池')} {bb(pot.amount)} → {pot.winners.map(p=>seatName(h.seats[p])).join(' / ')}</p>)}
        {session.finishes.filter(f=>h.seats.includes(f.seat)).map(f=><p key={f.seat}>{seatName(f.seat)} · #{f.place} · {t('Prize','奖金')} {f.prize}</p>)}
        {finished(session)?<strong>{session.stacks[session.setup.hero]>0?t('You won the final table.','你赢得了决赛桌冠军。'):t('Your tournament is complete.','你的本次比赛已结束。')}</strong>:<button className="primary" onClick={()=>{commit(nextHand(session),true);setPaused(false);}}>{t('Deal next hand','开始下一手')}</button>}
        <button onClick={()=>setRevealed(v=>!v)}>{revealed?t('Hide review cards','收起复盘底牌'):t('Reveal cards for review','查看复盘底牌')}</button>
        <label>{t('Completed hand','已完成牌局')}<select value={reviewHand?.number} onChange={e=>{setReviewHandNumber(Number(e.target.value));setReviewCursor(-1);}}>{session.hands.filter(hand=>stateOf(hand).player<0).map(hand=><option key={hand.number} value={hand.number}>{hand.number}</option>)}</select></label>
        <label>{t('Review a decision','回看决策')}<select value={reviewCursor} onChange={e=>setReviewCursor(Number(e.target.value))}><option value="-1">{t('Choose a decision','选择一个决策')}</option>{reviewHand!.moves.map((m,i)=><option key={i} value={i}>{i+1}. {seatName(reviewHand!.seats[m.actor])} · {recordedActionName(reviewHand!,i)}</option>)}</select></label>
        {reviewCursor>=0&&reviewHand!.moves[reviewCursor]&&<div className="practice-decision-review"><p>{t('Information available at that decision','当时可用的信息')} · {seatName(reviewHand!.seats[reviewHand!.moves[reviewCursor].actor])}</p><div className="practice-cards">{reviewHand!.moves[reviewCursor].hole.map(c=><PokerCard key={c} value={cardText(c)}/>)}{reviewHand!.moves[reviewCursor].board.map(c=><PokerCard key={c} value={cardText(c)}/>)}</div><p>{t('Pot','底池')} {bb(reviewHand!.moves[reviewCursor].pot)} · {t('Call cost','跟注成本')} {bb(reviewHand!.moves[reviewCursor].call)}</p>{reviewHand!.moves[reviewCursor].policy?<><p>{reviewHand!.moves[reviewCursor].policy!.supplied?t('Restored metadata · supplied evidence','恢复的策略记录 · 历史资料'):''}</p><p>{t('Computed action mix (approximate, not a score)','计算出的行动概率（近似策略，不是评分）')}</p><p>{reviewHand!.moves[reviewCursor].policy!.distribution.map(a=>`${actionName(a.id,reviewDecisionState?.data.currentBet)} ${(a.frequency*100).toFixed(1)}%`).join(' · ')}</p><p>{reviewHand!.moves[reviewCursor].policy!.episodes} {t('episodes','次采样')} · {t('Untrained continuation rate','后续未训练决策占比')} {(reviewHand!.moves[reviewCursor].policy!.fallback*100).toFixed(1)}%</p></>:<p>{t('Human decision. No solver grade was computed.','这是你的决策，系统没有为它生成策略评分。')}</p>}<p>{t('The result does not establish whether the decision was good. Future cards are omitted from this view.','不能根据最终输赢判断决策好坏。此处只显示决策当时的信息。')}</p></div>}
        {reviewCursor>=0&&reviewHand?.moves[reviewCursor]&&<PracticeEvidence record={reviewHand.moves[reviewCursor].policy}/>}
        {lesson&&<PracticeCoaching lesson={lesson} onLearn={onLearn?request=>{setPaused(true);onLearn(request);}:undefined}/>}
      </section>}
      <details className="practice-log"><summary>{t('Action history','行动记录')} · {h.moves.length}</summary><ol>{h.moves.map((m,i)=><li key={i}>{t(['Preflop','Flop','Turn','River'][m.street],['翻牌前','翻牌','转牌','河牌'][m.street])} · {seatName(h.seats[m.actor])}: {recordedActionName(h,i)}</li>)}</ol></details>
    </>}
    <details className="practice-method"><summary>{t('Policy, rules & privacy','策略说明、规则与隐私')}</summary>{lastPolicy&&<p>{t('Last policy','最近一次计算')}: {lastPolicy.episodes} {t('episodes','次采样')} · {lastPolicy.passes} {t('passes','轮')} · {lastPolicy.elapsedMs} ms · {lastPolicy.rootVisits} {t('root updates','次根节点更新')} · {t('Untrained continuation rate','后续未训练决策占比')} {(lastPolicy.fallback*100).toFixed(1)}% · {lastPolicy.supplied?t('Restored record','恢复的历史记录'):t('Computed this session','本次计算')}</p>}{lastPolicy?.solver&&<p>{t('Shared solver','共享求解器')}: {lastPolicy.solver.phase} · {lastPolicy.solver.rootCovered}/{lastPolicy.solver.rootTotal} {t('root combos trained','根节点底牌已训练')} · {lastPolicy.solver.selectedRowSource==='uniform-untrained'?t('This hand is untrained: uniform initial policy. Increase computation for more coverage.','这组底牌尚未训练，使用均匀初始策略。可增加计算时间以提升覆盖率。'):t('This hand uses the trained average policy.','这组底牌使用训练后的平均策略。')}</p>}{lastPolicy?.rangeCoverage!==undefined&&<p>{t('Public range coverage','公共范围已训练覆盖率')}: {(lastPolicy.rangeCoverage*100).toFixed(1)}% · {lastPolicy.revision}</p>}<p>{t('Practice directly uses the same all-street public-profile solver as the position workspace. Exact private-card observations; sampled future boards; minimum / half-pot / pot / all-in sizes and legal re-raises. Own cards select a row only after public training, with no separate private response model.','练习直接使用与全街局面分析相同的公共范围策略求解器。按具体底牌建立信息集，采样未来公共牌；模拟最小加注、半池、满池、全下及合法反加注。公共训练结束后才根据行动方底牌读取对应策略，不再单独训练底牌响应。')}</p><p>{t('Public action likelihoods update declared ranges. Untrained information sets use an explicitly reported uniform initial policy. Coverage and compute limits are diagnostics, not GTO certification; all ordinary practice remains experimental and ungraded.','根据公开行动的模型概率更新范围。未训练的信息集使用均匀初始策略，并明确报告。覆盖率和计算上限仅是诊断信息，不代表 GTO 认证；普通练习仍属实验性，不作策略评分。')}</p><p>{t('All remaining players are seated here. Fixed blinds; per-player capped antes. The button moves to the next surviving seat. Heads-up: button is small blind, first preflop and last postflop. Simultaneous busts rank by starting stacks; equal stacks split affected prizes. Odd chips go clockwise after the button.','全部剩余选手都在此桌。使用固定盲注，每人支付前注，筹码不足时缴至全下。庄位移到下一名存活玩家。单挑时庄位为小盲，翻牌前先行动、翻牌后后行动。同时出局按本手起始筹码排名，筹码相同则平分相应名次奖金。平分底池时，多出的筹码从庄位左侧起顺时针分配。')}</p><p>{t('Your browser holds the deal so it can resume. AI workers receive only acting cards and public observations, never actual hidden opponents or the future runout. Exports include completed hands only. Practice is separate from your study library and learning records. Leaving this area pauses play; reloading restores paused.','浏览器保存完整牌局用于恢复。AI 工作线程只收到行动方底牌及公开信息，无法读取实际对手底牌或后续公共牌。导出仅包含已完成牌局。练习与手牌库、学习记录分开保存。离开练习页会暂停，刷新后也需手动继续。')}</p></details>
  </section>;
}
