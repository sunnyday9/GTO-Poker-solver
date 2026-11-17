import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StrategyResult } from '../src/ui/StrategyResult';
import { SessionAnalysisPanel } from '../src/ui/SessionAnalysisPanel';
import { getLocale, setLocale, tr } from '../src/ui/i18n';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { compileDecisions } from '../src/analysis/session-model';
import type { NodeStrategy } from '../src/solver/node-strategy';
import { App } from '../src/ui/App';

const hand=parseText(DEMO_TEXT,'demo.txt','',true).hands[0];
const node:NodeStrategy={path:[],player:0,status:'decision',reachProbability:1,pot:100,remaining:[100,100],roundBets:[0,0],actions:[{id:'check',label:'Check',color:'#35634b'},{id:'r:50',label:'Bet 50',color:'#9c503a'}],rows:[{hand:'KcKh',handClass:'KK',probability:1,trained:true,actions:[{id:'check',frequency:.25,ev:10},{id:'r:50',frequency:.75,ev:20}]}],rangeCombos:[{hand:'KcKh',handClass:'KK'}]};
const snapshot={schema:'test',engine:'test',specification:{board:['Ks','Qs','2d','7c','3h'],pot:100,stacks:[100,100]},node,iterations:42,informationSets:12,elapsedMs:100,phase:'sample-budget'};
afterEach(()=>setLocale('en'));
describe('bilingual computed UI',()=>{
  it('renders dynamic cells, action values, combinations and conditional session content',()=>{
    const html=renderToStaticMarkup(<StrategyResult bigBlind={2} snapshot={snapshot} board={snapshot.specification.board} path={[]} onNavigate={()=>{}} label="Ready"/>);
    expect(html.match(/role="gridcell"/g)).toHaveLength(169);
    expect(html).toContain('KK, Check: 25.0%, Bet 25 BB: 75.0%');
    expect(html).toContain('KcKh');expect(html).toContain('8.75');expect(html).toContain('OUT');
    const panel=renderToStaticMarkup(<SessionAnalysisPanel hand={hand} cursor={compileDecisions(hand).decisions[0].cursor} available={false} error="" onJump={()=>{}} onCancel={()=>{}} onRetry={()=>{}}/>);
    expect(panel).toContain('Local solver offline');expect(panel).toContain('River · preflop');expect(panel).toContain('Analysis street coverage');
    const app=renderToStaticMarkup(<App/>);expect(app).toContain('Import histories');expect(app).toContain('Explore demo hands');
  });
  it('translates presentation strings without changing strategy data or card notation',()=>{
    const before=JSON.stringify(snapshot);setLocale('zh-CN');
    const html=renderToStaticMarkup(<StrategyResult bigBlind={2} snapshot={snapshot} board={snapshot.specification.board} path={[]} onNavigate={()=>{}} label="Ready"/>);
    expect(html).toContain('行动频率');expect(html).toContain('25.0%');expect(html).toContain('KcKh');
    expect(JSON.stringify(snapshot)).toBe(before);
    expect(tr('14 / 14 decisions computed · completed')).toContain('14 / 14');expect(getLocale()).toBe('zh-CN');
    setLocale('en');expect(tr('Session review')).toBe('Session review');
  });
  it('keeps currency EV separate from BB state and action sizes',()=>{
    const html=renderToStaticMarkup(<StrategyResult bigBlind={200} evUnits={{divisor:100,label:'USD'}} snapshot={snapshot} board={snapshot.specification.board} path={[]} onNavigate={()=>{}} label="Ready"/>);
    expect(html).toContain('Pot 0.5 BB');expect(html).toContain('Bet 0.25 BB');expect(html).toContain('EV 0.1 USD');expect(html).toContain('0.18 USD');
  });
});
