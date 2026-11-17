import { text as t, type Text } from './course';
import { card } from '../solver/cards';
import { rangeMatrix, handClassFor } from '../domain/range';
import { validateExercise, type Exercise, type NumericField } from './exercises';

export const preflopSeats=['UTG','HJ','CO','BTN','SB','BB'] as const;
export type PreflopSeat=typeof preflopSeats[number];
type HistoryAction={seat:PreflopSeat;to?:number}; // missing to means fold
type RangeCombo={cards:[string,string];weight:number;assumedShare:number};
type Seed={id:string;title:Text;hero:PreflopSeat;villain:PreflopSeat;hole:[string,string];stack:number;history:HistoryAction[];raiseTo?:number;call:boolean;folds:[number,number];share:number;combos:string[];change:Text;reason:Text;antePair?:boolean;rangePair?:boolean;positionPair?:boolean};
export type PreflopCase={id:string;familyId:string;title:Text;variant:0|1;hero:PreflopSeat;villain:PreflopSeat;hole:[string,string];stack:number;history:HistoryAction[];raiseTo?:number;call:boolean;foldRate:number;ante:number;range:RangeCombo[];change:Text;reason:Text;exercise:Exercise};
const folded=(...seats:PreflopSeat[]):HistoryAction[]=>seats.map(seat=>({seat}));
const openHistory=[...folded('UTG','HJ'),{seat:'CO' as const,to:2.5},...folded('BTN','SB')];
const commonCombos=['AcAd','KcKd','QcQd','JhJd'];
const seeds:Seed[]=[
 {id:'unopened',title:t('Unopened button: raise or fold','庄位未开池：加注还是弃牌'),hero:'BTN',villain:'BB',hole:['7s','6s'],stack:30,history:folded('UTG','HJ','CO'),raiseTo:2.5,call:false,folds:[.1,.6],share:.25,combos:commonCombos,change:t('Only the BB fold-to-open assumption changes: 10% → 60%. SB always folds after hero opens.','仅大盲面对开池的弃牌假设改变：10% → 60%；你 开池后小盲总弃。'),reason:t('The suited connector is not automatically an open. Compare new risk with the fold branch and supplied called-payoff hypothesis; real postflop play is omitted.','同花连张不自动等于应开池；比较新风险、弃牌分支与已知被跟收益假设，真实翻后行动被省略。')},
 {id:'defend',title:t('BB facing a cutoff open: price and weighted range','大盲面对CO位开池：价格与加权范围'),hero:'BB',villain:'CO',hole:['8s','7s'],stack:30,history:openHistory,call:true,folds:[0,0],share:0,combos:['AcAd','KcKd','AsKs','AhKh'],rangePair:true,change:t('Only the prior pair-group mass parameter changes: 75% → 25%; all four exact combos remain supported. Pair share hypothesis .22, AK share .41.','仅先验对子组权重参数改变：75% → 25%；四个具体组合均保留支持。对子对局份额假设 .22，AK 为 .41。'),reason:t('The price stays fixed while the weighted payoff share changes. Compare the two normalized ranges instead of averaging hand-class cells equally.','价格固定，加权收益份额改变；比较两份归一范围，不把类别格等权平均。')},
 {id:'three-bet',title:t('BB: flat or 3-bet a cutoff open','大盲：平跟或 3-bet CO位开池'),hero:'BB',villain:'CO',hole:['As','5s'],stack:30,history:openHistory,raiseTo:9,call:true,folds:[.2,.5],share:.3,combos:commonCombos,change:t('Only opener fold-to-3-bet likelihood changes: 20% → 50%, uniformly across the supplied combos.','仅开池者面对 3-bet 的弃牌似然改变：20% → 50%，对已知各组合均匀适用。'),reason:t('An ace removes some possible AA/AK combos, but it does not establish a fold rate. Compare call, fold and the explicit 3-bet branch; the model excludes a 4-bet response.','A 会排除部分 AA/AK 具体组合，但不能证明弃牌率。比较跟、弃与明确 3-bet 分支；模型排除了对手 4-bet。')},
 {id:'four-bet',title:t('Cutoff facing a button 3-bet: call or 4-bet','CO位面对庄位 3-bet：跟或 4-bet'),hero:'CO',villain:'BTN',hole:['Jh','Th'],stack:40,history:[...folded('UTG','HJ'),{seat:'CO',to:2.5},{seat:'BTN',to:8},...folded('SB','BB')],raiseTo:18,call:true,folds:[.25,.55],share:.3,combos:['AcAd','KcKd','QcQd','AsKs'],change:t('Only button fold-to-4-bet likelihood changes: 25% → 55%, uniformly across the range.','仅庄位面对 4-bet 的弃牌似然改变：25% → 55%，对范围均匀适用。'),reason:t('The last full increase is 8−2.5=5.5, so the minimum ordinary 4-bet is to13.5. A legal size is not evidence that raising is best in real play; no 5-bet is modeled.','最后完整增量8−2.5=5.5，因此普通最小 4-bet 到13.5。尺度合法不证明真实局加注最好；模型无 5-bet。')},
 {id:'reshove',title:t('12 BB big blind facing a button open','12 BB 大盲面对庄位开池再全下'),hero:'BB',villain:'BTN',hole:['9s','9h'],stack:12,history:[...folded('UTG','HJ','CO'),{seat:'BTN',to:2.2},...folded('SB')],raiseTo:12,call:false,folds:[.15,.5],share:.35,combos:['AcAd','KcKd','QcQd','JhJd','AsKs','AhKh'],change:t('Only button fold-to-shove likelihood changes: 15% → 50%, uniformly across the range.','仅庄位面对全下的弃牌似然改变：15% → 50%，对范围均匀适用。'),reason:t('BB already paid1, so shoving to12 risks11 new BB. SB folded in turn before BB acts. Fold/shove is the declared abstraction; excluding a flat does not prove it inferior.','大盲已付1，全下到12只新增风险11 BB；小盲先按顺序弃牌。只弃／推是指定抽象，排除平跟不表示已证明平跟更差。')},
 {id:'ante-position',title:t('Same button open, changed forced money','相同庄位开池，改变强制投入'),hero:'BTN',villain:'BB',hole:['Jd','9d'],stack:30,history:folded('UTG','HJ','CO'),raiseTo:2.5,call:false,folds:[.3,.3],share:.3,combos:['AcAd','KcKd','QcQd','AsKs'],antePair:true,change:t('Only the BB ante changes: 0 → 1 BB, separate from the live1 BB. SB always folds; BB response assumptions stay fixed.','仅大盲前注改变：0 → 1 BB，与有效大盲1 BB 分开；小盲总弃，大盲回应假设固定。'),reason:t('More dead money can change this conditional comparison. Moving hero from BTN to CO would add an unmodeled BTN actor: do not reuse this fold rate or declare a position effect without new response data.','死钱增加可能改变条件比较。若你从庄移至 CO，将多出未建模庄位玩家；没有新回应数据，不能沿用该弃牌率或断言位置效应。')},
 {id:'position',title:t('Position with response assumptions controlled','控制回应假设后改变位置'),hero:'BTN',villain:'BB',hole:['Jd','9d'],stack:30,history:folded('UTG','HJ','CO'),raiseTo:2.5,call:false,folds:[.3,.3],share:.3,combos:['AcAd','KcKd','QcQd','AsKs'],positionPair:true,change:t('Only hero’s seat changes BTN → CO; the prior-fold history follows that seat. In BOTH variants every other live non-BB player always folds to the open, including BTN when hero is CO. BB response, range and all payoffs stay fixed.','仅你座位 BTN → CO，较早弃牌历史随座位调整。两题中所有未弃非大盲玩家面对开池总弃；你 在 CO 时也包括 BTN。大盲回应、范围及所有收益固定。'),reason:t('This deliberately controlled terminal model has no position premium: costs and responses are identical. Real position matters through observations, other players’ responses and later actions, all omitted here. Reusing the earlier ante case is intentional: the new task is to identify what the model cannot establish.','这个刻意控制的无后续行动的模型没有位置溢价，因为成本与回应相同。真实位置通过信息、其他玩家回应及后续行动起作用，而这些均被省略。复用前注组基准是刻意的，新任务是指出模型不能证明什么。')},
];

/** Small transparent preflop ledger: full raises/folds in seat order; antes never count as live bets. */
export function preflopLedger(c:Pick<PreflopCase,'stack'|'history'|'ante'|'hero'>){
 if(!Number.isFinite(c.stack)||c.stack<2||!Number.isFinite(c.ante)||c.ante<0||c.ante+1>=c.stack)throw Error('Invalid starting stack or ante');
 const seats=preflopSeats.map(seat=>({seat,starting:c.stack,ante:seat==='BB'?c.ante:0,paid:seat==='SB'?.5:seat==='BB'?1:0,folded:false}));
 let index=0,currentBet=1,lastFullIncrease=1;
 for(const action of c.history){
  const player=seats[index];if(player.seat!==action.seat||player.folded)throw Error('Out-of-turn authored preflop action');
  if(action.to===undefined)player.folded=true;
  else {if(!Number.isFinite(action.to)||action.to<currentBet+lastFullIncrease-1e-9||action.to>player.starting-player.ante)throw Error('Invalid full raise in authored history');lastFullIncrease=action.to-currentBet;currentBet=action.to;player.paid=action.to;}
  if(seats.filter(p=>!p.folded).length<2)throw Error('Hand ended before this decision');
  do{index=(index+1)%seats.length;}while(seats[index].folded);
 }
 if(seats[index].seat!==c.hero)throw Error('History does not stop at hero');
 return {seats,currentBet,lastFullIncrease,minimumRaiseTo:currentBet+lastFullIncrease,pot:seats.reduce((sum,p)=>sum+p.paid+p.ante,0)};
}
export function preflopAnalysis(c:Omit<PreflopCase,'exercise'>){
 const ledger=preflopLedger(c),hero=ledger.seats.find(p=>p.seat===c.hero)!,villain=ledger.seats.find(p=>p.seat===c.villain)!,mass=c.range.reduce((s,r)=>s+r.weight,0),share=c.range.reduce((s,r)=>s+r.weight*r.assumedShare,0)/mass;
 const callCost=ledger.currentBet-hero.paid,actions:{id:'fold'|'call'|'raise';to:number;newCost:number;finalPot:number;ev:number}[]=[{id:'fold',to:hero.paid,newCost:0,finalPot:ledger.pot,ev:0}];
 if(c.call)actions.push({id:'call',to:ledger.currentBet,newCost:callCost,finalPot:ledger.pot+callCost,ev:share*(ledger.pot+callCost)-callCost});
 if(c.raiseTo!==undefined){
  if(!Number.isFinite(c.raiseTo)||c.raiseTo<ledger.minimumRaiseTo-1e-9||c.raiseTo>Math.min(hero.starting-hero.ante,villain.starting-villain.ante))throw Error('Illegal candidate raise');
  const cost=c.raiseTo-hero.paid,opponentNew=c.raiseTo-villain.paid,finalPot=ledger.pot+cost+opponentNew;
  actions.push({id:'raise',to:c.raiseTo,newCost:cost,finalPot,ev:c.foldRate*ledger.pot+(1-c.foldRate)*(share*finalPot-cost)});
 }
 return {...ledger,share,mass,callCost,actions,best:actions.reduce((a,b)=>b.ev>a.ev?b:a)};
}
const comboKey=(cards:readonly string[])=>[...cards].sort().join('');
const nf=(id:string,label:Text,expected:number):NumericField=>({id,label,expected,unit:'BB',tolerance:id==='minimum'?.000001:.005,errors:[]});
function makeCase(seed:Seed,variant:0|1):PreflopCase{
 const pairMass=variant===0?.75:.25;
 const base:Omit<PreflopCase,'exercise'>={...seed,id:'preflop-'+seed.id+'-'+(variant+1),familyId:seed.id,variant,hero:seed.positionPair&&variant?'CO':seed.hero,history:seed.positionPair&&variant?folded('UTG','HJ'):seed.history,foldRate:seed.folds[variant],ante:seed.antePair?variant:0,range:seed.combos.map((combo,i)=>({cards:[combo.slice(0,2),combo.slice(2)],weight:seed.rangePair?(i<2?pairMass/2:(1-pairMass)/2):1,assumedShare:seed.rangePair?(i<2?.22:.41):seed.share}))};
 const known=base.hole.map(card);if(new Set(known).size!==2||new Set(base.range.map(r=>comboKey(r.cards))).size!==base.range.length||base.range.some(r=>new Set([...known,...r.cards.map(card)]).size!==4||!Number.isFinite(r.weight)||r.weight<=0||!Number.isFinite(r.assumedShare)||r.assumedShare<0||r.assumedShare>1))throw Error('Invalid authored range');
 const a=preflopAnalysis(base),labels={fold:t('Fold','弃牌'),call:t('Call','跟注'),raise:t('Raise','加注')};
 const fields=[...a.actions.filter(action=>action.id!=='fold').map(action=>nf('ev-'+action.id,t(labels[action.id].en+' EV (BB)',labels[action.id]['zh-CN']+' EV（BB）'),action.ev)),nf('minimum',t('Minimum ordinary raise-to (BB)','普通最小加注到（BB）'),a.minimumRaiseTo),...(base.call?[nf('call-cost',t('New call cost (BB)','新增跟注成本（BB）'),a.callCost)]:[])];
 const describe=(locale:'en'|'zh-CN')=>{
  const zh=locale==='zh-CN',history=base.history.map(action=>action.seat+(action.to===undefined?(zh?' 弃牌':' folds'):(zh?' 加注到 ':' raises to ')+action.to+' BB')).join('; '),ranges=base.range.map(r=>r.cards.join('')+(zh?' 权重 ':' mass ')+r.weight+(zh?'、假设份额 ':' / assumed share ')+r.assumedShare).join('; ');
  return base.title[locale]+'; Hero '+base.hero+' '+base.hole.join(' ')+(zh?'；六座顺时针 UTG/HJ/CO/BTN/SB/BB，初始各 ':'; six clockwise seats UTG/HJ/CO/BTN/SB/BB, each initially ')+base.stack+' BB'+(zh?'；盲注 .5/1，大盲前注 ':'; blinds .5/1, BB ante ')+base.ante+(zh?'，前注不算有效下注；历史：':', ante is not a live bet; history: ')+history+(zh?'；轮到 你，当前池 ':'; hero acts now, current pot ')+a.pot+' BB'+(zh?'，当前累计注 ':'; live bet ')+a.currentBet+' BB'+(zh?'，最后完整增量 ':'; last full increase ')+a.lastFullIncrease+' BB'+(zh?'；本题面对加注弃牌率 ': '; current fold-to-raise rate ')+(base.raiseTo===undefined?(zh?'未建模':'not modeled'):base.foldRate)+(zh?'；候选行动 ':'; candidate actions ')+a.actions.map(action=>labels[action.id][locale]+(action.id==='raise'?' → '+action.to:'')).join('/')+(zh?'；对手题目给出的范围：':'; supplied opponent range: ')+ranges+'. '+base.change[locale];
 };
 const key=(locale:'en'|'zh-CN')=>a.actions.map(action=>labels[action.id][locale]+' EV='+Number(action.ev.toFixed(6))+' BB').join('; ');
 const exercise:Exercise={id:base.id,variantId:'paired-'+(variant+1),conceptId:'preflop-'+seed.id,unitId:'tournament-04',version:1,role:variant?'transfer':'guided',basis:'authored-hypothesis',kind:'table',fields,prompt:t(describe('en')+' Use the supplied range/share table in this workshop. Compare only this restricted terminal model: no rake, ICM, bounty, future bets or further raises. Fold baseline0; all-in/raise opponents only fold or call. Equity shares and response rates are authored assumptions, not measured card odds.',''+describe('zh-CN')+' 使用本工坊题目给出的范围／份额表，仅比较受限无后续行动的模型：无抽水、ICM、赏金、后续下注或再次加注；弃牌基准零，对手面对加注只弃或跟。权益份额与回应率是教学假设，未测具体卡牌赔率。'),hints:[t('Separate previous payments, new risk and the matched final pot. Fold probability is a response assumption, not a card property.','区分先前支付、新风险与匹配最终底池；弃牌概率是回应假设，不是牌张属性。'),t('Call EV=q×final pot−new call. Raise EV=f×current pot+(1−f)×(q×called final pot−new risk). Use the same supported range and declared utility units.','跟注 EV=q×最终底池−新增跟注；加注 EV=f×当前池+(1−f)×(q×被跟最终底池−新风险)。保持同一支持范围与收益单位。')],explanation:t(key('en')+'. Highest conditional EV: '+labels[a.best.id].en+'. '+seed.reason.en+' Missing real response/range/future-action evidence permits reasoned alternatives for actual poker. This is not a GTO recommendation.',key('zh-CN')+'；条件 EV 最高：'+labels[a.best.id]['zh-CN']+'。'+seed.reason['zh-CN']+' 真实回应、范围及后续行动证据缺失时，实际扑克可有合理替代；这不是 GTO 建议。')};
 validateExercise(exercise);return {...base,exercise};
}
export const preflopFamilies=seeds.map(seed=>({id:seed.id,title:seed.title,cases:[makeCase(seed,0),makeCase(seed,1)]}));
export const preflopCases=preflopFamilies.flatMap(f=>f.cases);
export const preflopExerciseById=(id:string)=>preflopCases.find(c=>c.id===id)?.exercise;
/** Reuse the 169-class partition, then remove hero cards locally; do not change the replay matrix's public-board contract. */
export function preflopClassRows(c:PreflopCase,label:string){
 const hand=rangeMatrix().find(h=>h.label===label);if(!hand)return [];
 return hand.combos.map(cards=>{const blocked=cards.some(card=>c.hole.includes(card)),row=c.range.find(r=>comboKey(r.cards)===comboKey(cards));return {cards,blocked,weight:blocked?0:row?.weight??0,share:blocked?undefined:row?.assumedShare};});
}
export const preflopSupportedClasses=(c:PreflopCase)=>[...new Set(c.range.map(r=>handClassFor(r.cards)!))];
