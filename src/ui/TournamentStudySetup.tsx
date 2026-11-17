import { useEffect,useState } from 'react';
import type { Hand } from '../domain/types';
import { handBlindLevel } from '../domain/blinds';
import { validateObjective } from '../analysis/objective';
import type { AnalysisObjective,BountyRules } from '../analysis/objective';
import { bb } from './bb-units';
import { tr } from './i18n';
import './tournament-study.css';

export function TournamentStudySetup({hand,objective,ready,onSave}:{hand:Hand;objective:AnalysisObjective;ready:boolean;onSave:(value:AnalysisObjective)=>Promise<void>}){
  const [open,setOpen]=useState(false),[kind,setKind]=useState(objective.kind),[currency,setCurrency]=useState('USD'),[payouts,setPayouts]=useState('1000, 600, 400');
  const [format,setFormat]=useState<BountyRules['kind']>('none'),[cashPercent,setCashPercent]=useState('50'),[own,setOwn]=useState(true),[active,setActive]=useState(false),[pool,setPool]=useState('');
  const [outside,setOutside]=useState(''),[bounties,setBounties]=useState<Record<string,string>>({}),[confirmed,setConfirmed]=useState(false),[samples,setSamples]=useState(64),[error,setError]=useState(''),[saving,setSaving]=useState(false);
  const level=handBlindLevel(hand);
  useEffect(()=>{
    setKind(objective.kind);setError('');
    if(objective.kind==='icm'){
      setCurrency(objective.currency);setPayouts(objective.payouts.map(p=>p/100).join(', '));setFormat(objective.bounty.kind);setSamples(objective.icmSamples);
      setBounties(Object.fromEntries(objective.field.map(p=>[p.player,String(p.bounty/100)])));
      setOutside(objective.field.filter(p=>!hand.players.some(h=>h.name===p.player)).map(p=>`${p.player}, ${p.stack/level.bigBlind}, ${p.bounty/100}`).join('\n'));
      setConfirmed(true);if(objective.bounty.kind==='pko')setCashPercent(String(objective.bounty.cashBasisPoints/100));
      if(objective.bounty.kind==='ko'||objective.bounty.kind==='pko')setOwn(objective.bounty.winnerCollectsOwn);
      if(objective.bounty.kind==='mystery'){setActive(objective.bounty.active);setPool(objective.bounty.remainingPrizes.map(p=>p/100).join(', '));}
    }else{setConfirmed(false);setPayouts(hand.players.map((_,i)=>[1000,600,400][i]??0).join(', '));}
  },[JSON.stringify(objective),hand.id]);
  const money=(text:string)=>{const value=Number(text),minor=value*100;if(!text.trim()||!Number.isFinite(value)||value<0||Math.abs(minor-Math.round(minor))>1e-6)throw new Error('Money amounts need at most two decimal places.');return Math.round(minor);};
  const list=(text:string)=>text.split(/[,;\s]+/).filter(Boolean).map(money);
  async function apply(){
    setError('');setSaving(true);
    try{
      if(kind==='chip-ev'){await onSave({kind:'chip-ev'});setOpen(false);return;}
      if(!confirmed)throw new Error('Confirm that the field includes every remaining tournament player.');
      const extra=outside.split('\n').filter(s=>s.trim()).map(line=>{const parts=line.split(',').map(s=>s.trim());if(parts.length<2||parts.length>3)throw new Error('Outside-player rows need name, stack in BB, and optional bounty.');const chips=Number(parts[1])*level.bigBlind;if(!Number.isFinite(chips)||Math.abs(chips-Math.round(chips))>1e-6)throw new Error('Outside stacks must match this hand’s chip precision.');return {player:parts[0],stack:Math.round(chips),bounty:money(parts[2]||'0')};});
      const field=[...hand.players.map(p=>({player:p.name,stack:p.startingStack,bounty:money(bounties[p.name]||'0')})),...extra];
      let bounty:BountyRules={kind:'none'};
      if(format==='ko')bounty={kind:'ko',winnerCollectsOwn:own};
      if(format==='pko')bounty={kind:'pko',cashBasisPoints:Math.round(Number(cashPercent)*100),winnerCollectsOwn:own};
      if(format==='mystery')bounty={kind:'mystery',active,remainingPrizes:list(pool)};
      const value=validateObjective(hand,{kind:'icm',version:1,currency,field,payouts:list(payouts),bounty,icmSamples:samples});
      await onSave(value);setOpen(false);
    }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setSaving(false);}
  }
  return <section className="tournament-setup" aria-label={tr('Tournament setup')}>
    <div className="tournament-setup-heading"><div><span className="eyebrow">{tr('ANALYSIS OBJECTIVE')}</span><strong>{objective.kind==='chip-ev'?tr('BB EV'):tr('ICM prize equity')+` · ${objective.currency} · ${objective.bounty.kind.toUpperCase()}`}</strong></div><button className="secondary" disabled={!ready} aria-expanded={open} onClick={()=>setOpen(!open)}>{tr(open?'Close setup':'Tournament setup')}</button></div>
    {open&&<div className="tournament-setup-form"><p>{tr('Settings apply to this hand. Hand histories do not supply the complete field, payouts or bounty balances.')}</p>
      <label className="solve-field"><span>{tr('Objective')}</span><select aria-label={tr('Objective')} value={kind} onChange={e=>setKind(e.target.value as AnalysisObjective['kind'])}><option value="chip-ev">{tr('BB EV')}</option><option value="icm">{tr('ICM prize equity')}</option></select></label>
      {kind==='icm'&&<>
        <div className="solve-two"><label className="solve-field"><span>{tr('Currency')}</span><input value={currency} maxLength={3} onChange={e=>setCurrency(e.target.value.toUpperCase())}/></label><label className="solve-field"><span>{tr('Bounty format')}</span><select aria-label={tr('Bounty format')} value={format} onChange={e=>setFormat(e.target.value as BountyRules['kind'])}><option value="none">{tr('No bounty')}</option><option value="ko">KO</option><option value="pko">PKO</option><option value="mystery">{tr('Mystery bounty')}</option></select></label></div>
        <label className="solve-field"><span>{tr('Remaining payouts, first to last')}</span><textarea aria-label={tr('Remaining payouts, first to last')} value={payouts} rows={2} onChange={e=>setPayouts(e.target.value)}/></label><p>{tr('Enter currency amounts separated by commas. Unlisted finishing places receive zero. Include only payouts still available to this remaining field.')}</p>
        <div className="tournament-table-players"><h4>{tr('Players at this table')}</h4>{hand.players.map(p=><div className="tournament-player" key={p.name}><span>{p.name}<small>{bb(p.startingStack,level.bigBlind)} BB</small></span>{(format==='ko'||format==='pko')&&<label className="solve-field"><span>{tr('Bounty')} ({currency})</span><input aria-label={`${p.name} ${tr('bounty')}`} type="number" min="0" step="0.01" value={bounties[p.name]||'0'} onChange={e=>setBounties({...bounties,[p.name]:e.target.value})}/></label>}</div>)}</div>
        <label className="solve-field"><span>{tr('Players at other tables')}</span><textarea aria-label={tr('Players at other tables')} placeholder={tr('One player per line: name, stack in BB, bounty')} value={outside} rows={4} onChange={e=>setOutside(e.target.value)}/></label>
        <label className="solve-auto"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>{tr('This includes every player remaining in the tournament.')}</span></label>
        {format==='pko'&&<label className="solve-field"><span>{tr('PKO bounty paid immediately (%)')}</span><input type="number" min="0" max="100" step="0.01" value={cashPercent} onChange={e=>setCashPercent(e.target.value)}/></label>}
        {(format==='ko'||format==='pko')&&<label className="solve-auto"><input type="checkbox" checked={own} onChange={e=>setOwn(e.target.checked)}/><span>{tr('Tournament winner collects their remaining own bounty.')}</span></label>}
        {format==='mystery'&&<><label className="solve-auto"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/><span>{tr('Mystery bounties are active at this hand.')}</span></label><label className="solve-field"><span>{tr('Remaining mystery prizes')}</span><textarea aria-label={tr('Remaining mystery prizes')} value={pool} onChange={e=>setPool(e.target.value)}/></label></>}
        <label className="solve-field"><span>{tr('ICM ranking samples for fields over 10 players')}</span><select value={samples} onChange={e=>setSamples(Number(e.target.value))}>{[8,16,32,64,128,256].map(n=><option key={n}>{n}</option>)}</select></label>
        <p>{tr('ICM keeps other-table stacks fixed. Fields up to 10 players use exact ICM; larger fields use sampled rankings. Future blind increases, future bounty opportunities and future PKO bounty value are excluded. This remains an experimental one-hand model.')}</p>
      </>}
      {error&&<p className="tournament-error" role="alert">{tr(error)}</p>}<button className="primary" disabled={saving} onClick={()=>void apply()}>{tr(saving?'Saving setup…':'Save and analyse')}</button>
    </div>}
  </section>;
}
