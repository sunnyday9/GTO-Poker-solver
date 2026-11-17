import { icmEquity } from './small-field-icm';
import { text as t, type Text } from './course';
import { worksheetExerciseById, worksheets } from './worksheets';
import { foundationExercises } from './foundation-exercises';
import { foundationRecoveryFamilies } from './foundation-recovery';
import { mathematicsRecoveryFamilies } from './mathematics-recovery';
import { solverRecoveryFamilies } from './solver-recovery';
import { tournamentRecoveryFamilies } from './tournament-recovery';
import { recoveryCasesFor } from './case-families';
import { mathematicsExercises } from './mathematics-exercises';
import { tournamentExercises } from './tournament-exercises';
import { solverExercises } from './solver-exercises';
import { preflopExerciseById, preflopCases } from './preflop-cases';
import { appliedExerciseById, appliedCases } from './applied-workshops';
import { gradeExercise, shuffledOptions, validateExercise, type Exercise, type ExerciseRole, type NumericField, type NumericUnit } from './exercises';
import { exposureKey, type LearningRecords } from './learning-records';
import { bountyShowdown, settlePots, type ShowdownPlayer } from './side-pots';

const roles:ExerciseRole[]=['guided','guided','assessment','assessment','transfer','transfer','practice','practice'];
const units={ 'side-pots':'foundations-06','pot-odds':'foundations-11',conditioning:'mathematics-06','icm-gamble':'tournament-08' };
type Topic=keyof typeof units;
export type PilotModel =
 | {kind:'side-pots';board:string[];players:ShowdownPlayer[]}
 | {kind:'pot-odds';pot:number;bet:number;call:number;equity?:number}
 | {kind:'conditioning';valueMass:number;bluffMass:number;valueLike:number;bluffLike:number}
 | {kind:'icm-gamble';stacks:number[];payouts:number[];win:number[];lose:number[]};
// Typed inputs used to author the exercise also feed its optional visual activity.
export const pilotModels:Record<string,PilotModel>={};
const hintSets:Record<Topic,[Text,Text]>={
 'side-pots':[t('First separate matched contribution levels from hand strength. Folded money stays, folded hands cannot win.','先把匹配投入层与牌力分开。弃牌投入保留，弃牌者不能获胜。'),t('Sort contributions. Multiply each increase by the number reaching it; a level with one contributor is a return. Rank only eligible live hands.','排序投入。各层增量乘达到该层的人数，仅一人的层应退回；只比较有资格且未弃牌的手牌。')],
 'pot-odds':[t('Compare only new call cost with the pot after that call. An equity share includes half of a two-way tie.','只比较新增跟注成本与跟注后的底池。两人平局计一半权益。'),t('Required share = new cost / final pot. Net call EV = equity × final pot − new cost. Check whether the stated pot already includes the bet.','所需份额＝新增成本／最终底池。跟注净 EV＝权益×最终底池−新增成本。先确认所给底池是否已包含下注。')],
 conditioning:[t('A combo that rarely takes the observed action contributes less to that action’s range.','很少采取观测行动的组合，对该行动范围的贡献较小。'),t('Multiply each prior mass by its observed-action likelihood, then divide the target mass by their total. For a check use one minus the betting likelihood.','先验权重乘观测行动似然，再以目标权重除以权重总和。观察过牌时使用一减下注似然。')],
 'icm-gamble':[t('Calculate monetary prize equity in each outcome first. Equal expected chips need not give equal expected prizes.','先计算各结果的货币奖金权益。筹码期望相同不保证奖金期望相同。'),t('ICM first probability is chip share. For second, condition on each other player finishing first. Then weight prizes and the all-in outcomes separately.','ICM 第一概率为筹码占比；第二概率须分别以他人先获第一为条件计算。然后分别加权名次奖金及全下结果。')],
};
function common(topic:Topic,index:number,prompt:Text,explanation:Text) {
 return {id:`${units[topic]}-case-${index+1}`,variantId:`case-${index+1}`,conceptId:topic,unitId:units[topic],version:1,role:roles[index],basis:topic==='side-pots'?'rules' as const:'analytic' as const,prompt,explanation,hints:hintSets[topic]};
}
const field=(id:string,en:string,zh:string,expected:number,unit:NumericUnit,errors:NumericField['errors']=[]):NumericField=>({id,label:t(en,zh),expected,unit,tolerance:unit==='probability'?.00005:.005,errors});
const error=(code:string,value:number,en:string,zh:string)=>({code,value,feedback:t(en,zh)});
const keyText=(fields:NumericField[],locale:'en'|'zh-CN'='en')=>fields.map(f=>`${f.label[locale]} = ${Number(f.expected.toFixed(6))} ${f.unit==='probability'?(locale==='en'?'(fraction)':'（份额）'):f.unit}`).join('; ');
const potDefs:[number[],string[],string[],Text][]=[
 [[5,12,12],['B','C','A'],['main','side'],t('Three all-ins, no folds: A strongest, then C, then B.','三人全下、无人弃牌，A 最强，C 次之，B 最弱。')],
 [[5,8,12,12],['A','D','C','B'],['main','side','last'],t('Four all-ins. B > C > D > A; A’s bounty goes to the main-pot winner in this declared teaching profile.','四人全下，B > C > D > A；本例指定 A 的赏金归主池胜者。')],
 [[3,7,7],['B','C','A'],['main','side'],t('A short stack wins at showdown; C beats B for the deeper tier.','短码 A 摊牌获胜，C 在更高层击败 B。')],
 [[2,6,10,10],['A','D','C','B'],['award-b','award-c'],t('B has the strongest hand but only 6 BB committed; C beats D in the deepest tier. Find total chip awards.','B 最强但只投入 6 BB，C 在最深层击败 D。求总分配。')],
 [[4,10,10,4],['D','B','C','A'],['main','side','award-d'],t('D folded after contributing 4 BB. A beats C, C beats B. Include D’s money but exclude D from winning.','D 投 4 BB 后弃牌。A 胜 C，C 胜 B。计入 D 投入但排除其获胜资格。')],
 [[4,9,12],['A','C','B'],['award-b','return-c'],t('B > C > A. C put in 12 BB but only 9 BB is matched. Separate the uncalled return from awards.','B > C > A。C 投入 12 BB，但只有 9 BB 获匹配。区分无人跟注退回与赢池。')],
 [[4,8,8],['A','B','C'],['award-a','award-b','award-c'],t('The board makes the best straight for everyone. All three tie; use fractional BB if needed, no odd-chip rule.','公共牌使所有人组成同样最佳顺子，三人平局。允许分数 BB，不涉及零头筹码规则。')],
 [[2,6,6],['B','C','A'],['total','side'],t('B’s 6 BB total already includes a 0.5 BB small blind; C’s 6 BB includes its 1 BB big blind. A committed 2 BB. Do not add blinds again.','B 累计 6 BB 已含 0.5 BB 小盲，C 累计 6 BB 已含 1 BB 大盲，A 投入 2 BB。不可再加盲注。')],
];
const weakToStrong=[['3c','4d'],['7c','7d'],['9h','9d'],['Js','Jd']];
const sideCases:Exercise[]=potDefs.map(([amounts,order,keys,detail],i)=>{
 const players:ShowdownPlayer[]=amounts.map((contribution,n)=>({id:'ABCD'[n],contribution,hole:i===6?[['2c','3d'],['4c','5d'],['6c','7d']][n]:weakToStrong[order.indexOf('ABCD'[n])],...(i===4&&n===3?{folded:true}:{})}));
 const board=i===6?['As','Kh','Qd','Jc','Ts']:bountyShowdown.board,settled=settlePots(board,players);
 pilotModels[common('side-pots',i,t('inputs','输入'),t('reference','参考')).id]={kind:'side-pots',board,players};
 const labels:Record<string,[string,string]>={main:['Main pot','主池'],side:['First side pot','第一边池'],last:['Second side pot','第二边池'],total:['Total contributions','总投入']};
 const fields=keys.map(k=>{const amount=k==='main'?settled.tiers[0].amount:k==='side'?settled.tiers[1].amount:k==='last'?settled.tiers[2].amount:k==='total'?settled.total:k.startsWith('award-')?settled.awards[k.slice(-1).toUpperCase()]:settled.returns[k.slice(-1).toUpperCase()];const label=labels[k]??(k.startsWith('award-')?[`Total award ${k.slice(-1).toUpperCase()}`,`${k.slice(-1).toUpperCase()} 总分配`]:['Uncalled return C','C 无人匹配退回']);return field(k,label[0],label[1],amount,'BB',i===7&&k==='total'?[error('double-counted-blind',15.5,'The stated totals already include both posted blinds.','已知累计额已包含两个盲注。')]:[]);});
 const physical=players.map(p=>`${p.id}: ${p.contribution} BB (${p.hole.join(' ')})${p.folded?' [folded / 已弃牌]':''}`).join('; ');
 const tiers=settled.tiers.map((p,n)=>`${n+1}: ${p.amount} BB; ${p.eligible.join('/')} → ${p.winners.join('/')}`).join('; ');
 return {...common('side-pots',i,t(`${detail.en} Contributions and cards: ${physical}. Board ${board.join(' ')}. Enter amounts in BB.`,`${detail['zh-CN']} 投入与手牌：${physical}。牌面 ${board.join(' ')}。请填 BB 金额。`),t(`${tiers}. ${keyText(fields)}. Unmatched excess is returned, never a one-player side pot.`,`${tiers}。${keyText(fields,'zh-CN')}。无人匹配超额应退回，不构成单人边池。`)),kind:'table',fields};
});
function numericCase(topic:Topic,i:number,prompt:Text,expected:number,unit:NumericUnit,explain:Text,errors:NumericField['errors']=[]):Exercise{
 return {...common(topic,i,prompt,explain),kind:'numeric',field:field('answer','Your result','你的结果',expected,unit,errors)};
}
const priceError=(v:number)=>error('wrong-pot-denominator',v,'Include your new call in the final pot; count the opponent’s bet exactly once.','最终底池要包含你的新增跟注，对手下注只计一次。');
const guidedOdds=[{pot:12,bet:6,call:6},{pot:8,bet:4,call:4,equity:.5}];
function guidedOddsCase(i:number):Exercise{
 const input=guidedOdds[i],final=input.pot+input.bet+input.call,ev='equity' in input&&input.equity!==undefined?input.equity*final-input.call:undefined;
 const exercise=numericCase('pot-odds',i,t('Pot BEFORE the opponent’s bet '+input.pot+' BB; bet '+input.bet+'; new call '+input.call+'. No future payments, raises or rake. '+(ev===undefined?'Find break-even equity.':'Assume equity '+input.equity!*100+'%; find net call EV in BB.'),'对手下注前底池 '+input.pot+' BB；对手下 '+input.bet+'；新增跟注 '+input.call+'。没有后续投入、加注或抽水。'+(ev===undefined?'求盈亏平衡权益。':'假设权益 '+input.equity!*100+'%，求跟注净 EV（BB）。')),ev??input.call/final,ev===undefined?'probability':'BB',t('Final pot '+input.pot+'+'+input.bet+'+'+input.call+'='+final+'. '+(ev===undefined?'Threshold='+input.call+'/'+final+'='+(input.call/final*100)+'%.':'EV='+input.equity+'×'+final+'−'+input.call+'='+ev+' BB.'),'最终底池 '+input.pot+'+'+input.bet+'+'+input.call+'='+final+'。'+(ev===undefined?'阈值='+input.call+'/'+final+'='+(input.call/final*100)+'%。':'EV='+input.equity+'×'+final+'−'+input.call+'='+ev+' BB。')),ev===undefined?[priceError(input.call/(input.pot+input.bet))]:[error('forgot-call-cost',input.equity!*final,'Subtract the new call cost from expected receipts.','预期收款还需减去新增跟注成本。')]);
 pilotModels[exercise.id]={kind:'pot-odds',...input};return exercise;
}
const oddsCases:Exercise[]=[
 guidedOddsCase(0),guidedOddsCase(1),
 numericCase('pot-odds',2,t('Before a river bet the pot is 9 BB. Opponent bets 3; new call costs 3. Find break-even equity; no further payments or ties.','河牌下注前底池 9 BB，对手下注 3，新增跟注成本 3；没有后续投入或平局。求盈亏平衡权益。'),.2,'probability',t('Final pot 9+3+3=15; 3/15=20%.','最终底池 9+3+3=15，3/15=20%。'),[priceError(.25)]),
 numericCase('pot-odds',3,t('The DISPLAYED pot is 21 BB and ALREADY INCLUDES a 7 BB bet. Calling adds 7 BB. What is break-even equity? No future payments.','显示底池 21 BB，已包含对手 7 BB 下注。跟注新增 7 BB，没有后续投入。求盈亏平衡权益。'),.25,'probability',t('Final pot 21+7=28, not 35; 7/28=25%.','最终底池 21+7=28，不是 35；7/28=25%。'),[priceError(1/3),error('counted-bet-twice',.2,'The display already includes their bet.','显示值已包含对手下注。')]),
 numericCase('pot-odds',4,t('You bet to 3 BB this street; opponent raises to 6 BB. The current pot is 24 BB INCLUDING all commitments so far. A call adds only 3 BB. What equity breaks even, with no later betting?','本街你下注到 3 BB，对手加注到 6 BB。当前池 24 BB，已含目前所有投入。跟注仅需新增 3 BB，无后续下注。求盈亏平衡权益。'),1/9,'probability',t('Your prior 3 BB is sunk: new cost 6−3=3, final pot 24+3=27; threshold 1/9≈11.111%.','先前 3 BB 为沉没投入：新增 6−3=3，最终底池 24+3=27，阈值 1/9≈11.111%。'),[error('double-counted-prior-call',.2,'Use only the additional 3 BB, not another full 6 BB.','只计新增 3 BB，不再支付完整 6 BB。'),priceError(.125)]),
 numericCase('pot-odds',5,t('Terminal two-player pot: your chance to win is 20%, tie 40%, lose 40%. Ties split equally. What is your expected fraction of the pot?','终端双人底池：赢 20%、平 40%、输 40%，平局均分。你预期获得底池的多少份额？'),.4,'probability',t('Share=.20 + .40/2=.40. A tie is half a pot, not a full win.','份额=.20+.40/2=.40。平局计半池，不是全胜。'),[error('ignored-ties',.2,'Include half of the tie probability.','需加入平局概率的一半。'),error('tie-as-full-win',.6,'Split the tied pot equally.','平局底池须均分。')]),
 numericCase('pot-odds',6,t('Original pot 10 BB; opponent bets 5; call adds 5. Find the required fraction of the FINAL pot. No future betting.','原有底池 10 BB，对手下注 5，跟注新增 5，无后续下注。求最终底池的所需权益份额。'),.25,'probability',t('5/(10+5+5)=1/4. The 15 BB display before calling is not the final pot.','5/(10+5+5)=1/4；跟注前显示 15 BB，不是最终底池。'),[priceError(1/3)]),
 numericCase('pot-odds',7,t('Pot before bet 20 BB; opponent bets 5, call costs 5. Give break-even equity as a fraction or percent. No future payments.','下注前池 20 BB，对手下注 5，跟注成本 5，没有后续投入。以分数或百分比填写盈亏平衡权益。'),1/6,'probability',t('Final pot 30; cost 5; 5/30=1/6≈16.667%.','最终底池 30，成本 5，5/30=1/6≈16.667%。'),[priceError(.2)]),
];
function conditional(i:number,valueMass:number,bluffMass:number,valueLike:number,bluffLike:number,context:Text):Exercise{
 const v=valueMass*valueLike,b=bluffMass*bluffLike,answer=b/(v+b),prior=bluffMass/(valueMass+bluffMass);
 pilotModels[`mathematics-06-case-${i+1}`]={kind:'conditioning',valueMass,bluffMass,valueLike,bluffLike};
 const likelihood=(p:number)=>p===2/3?'2/3':p===1/6?'1/6':String(Number((p*100).toFixed(4)))+'%';
 return numericCase('conditioning',i,t(`${context.en} Prior value mass ${valueMass}, bluff mass ${bluffMass}. Observed-action likelihood: value ${likelihood(valueLike)}, bluff ${likelihood(bluffLike)}. What fraction of the observed range is bluffs?`,`${context['zh-CN']} 先验价值牌权重 ${valueMass}、诈唬权重 ${bluffMass}；观测行动似然：价值 ${likelihood(valueLike)}、诈唬 ${likelihood(bluffLike)}。观测范围中诈唬占比多少？`),answer,'probability',t(`Weighted value ${v}, bluff ${b}; normalize: ${b}/(${v}+${b})=${Number((answer*100).toFixed(4))}%.`,`加权价值 ${v}、诈唬 ${b}，归一化 ${b}/(${v}+${b})=${Number((answer*100).toFixed(4))}%。`),[error('prior-instead-of-posterior',prior,'The observed action changes mass. Multiply by likelihood before normalizing.','观测行动会改变权重，先乘似然再归一化。')]);
}
const conditionCases=[
 conditional(0,6,4,1,.5,t('Observe a bet; equal mass per combo.','观察下注，每个组合权重相等。')),
 conditional(1,3,6,2/3,1/6,t('Observe a bet; both groups sometimes check.','观察下注，两组都有时过牌。')),
 conditional(2,8,4,.75,.25,t('Observe a bet from a different range.','观察另一个范围下注。')),
 conditional(3,5,5,.4,.8,t('Equal prior group sizes, different betting tendencies. Observe a bet.','两组先验数量相同，下注倾向不同；观察下注。')),
 conditional(4,4,4,1,.5,t('A known blocker removed two of the original six value combos, and no bluffs. These are the remaining masses; observe a bet.','已知阻断移除原六价值中的两个，未移除诈唬。以下为剩余权重，观察下注。')),
 conditional(5,8,4,.25,.75,t('Observe a CHECK. Value bets 75%, bluffs bet 25%; therefore the check likelihoods below are complements.','观察过牌。价值下注 75%、诈唬下注 25%；下面给出的过牌似然是其补数。')),
 conditional(6,9,3,1,.5,t('Remediation: compare prior group share with observed betting mass.','纠错：比较先验组占比与观测下注权重。')),
 conditional(7,4,2,.5,1,t('Weighted range: 2 value combos each have weight 2, 4 bluff combos each weight 0.5. The given masses already include those weights. Observe a bet.','加权范围：两个价值组合各权重 2，四个诈唬组合各权重 0.5。已知权重已计这些权重；观察下注。')),
];
/** Exact small-field ICM arithmetic, not solver training; simultaneous zero-stack ordering is excluded. */
export { icmEquity } from './small-field-icm';

function gamble(i:number,stacks:number[],payouts:number[],win:number[],lose:number[],target:'before'|'after'|'delta',context:Text):Exercise{
 const before=icmEquity(stacks,payouts),after=(icmEquity(win,payouts)+icmEquity(lose,payouts))/2,answer=target==='before'?before:target==='after'?after:after-before;
 pilotModels[`tournament-08-case-${i+1}`]={kind:'icm-gamble',stacks,payouts,win,lose};
 const question=target==='before'?t('Hero prize equity BEFORE the gamble','冒险之前你的奖金权益'):target==='after'?t('Expected prize equity AFTER the gamble','冒险之后的预期奖金权益'):t('AFTER minus BEFORE prize equity','之后减之前的奖金权益变化');
 return numericCase('icm-gamble',i,t(`${context.en} Hero is first in each stack list. Before [${stacks}], win [${win}], lose [${lose}]; payouts [${payouts}] USD. Win/lose each 50%, no ties or bounty. Use standard ICM. Find: ${question.en} in USD, within $0.005.`,`${context['zh-CN']} 各筹码列表第一位为 你。之前 [${stacks}]，赢 [${win}]，输 [${lose}]；奖金 [${payouts}] 美元。赢输各半、无平局赏金，使用标准 ICM。求${question['zh-CN']}，填美元，容差 $0.005。`),answer,'USD',t(`Before $${before.toFixed(6)}. Win $${icmEquity(win,payouts).toFixed(6)}, lose $${icmEquity(lose,payouts).toFixed(6)}; after $${after.toFixed(6)}. ${question.en}: $${answer.toFixed(6)}.`,`之前 $${before.toFixed(6)}，赢后 $${icmEquity(win,payouts).toFixed(6)}，输后 $${icmEquity(lose,payouts).toFixed(6)}，加权之后 $${after.toFixed(6)}。${question['zh-CN']}：$${answer.toFixed(6)}。`),[error('chip-neutral-is-prize-neutral',target==='delta'?0:target==='after'?before:stacks[0],'Convert each outcome to prize equity before weighting. A fair chip gamble need not preserve prize equity.','先把各结果转为奖金权益再加权。公平筹码赌局未必保持奖金权益。')]);
}
const icmCases=[
 gamble(0,[100,100,100],[50,30,20],[200,0,100],[0,200,100],'before',t('Equal-stack baseline.','等筹码基准。')),
 gamble(1,[100,100,100],[60,30,10],[200,0,100],[0,200,100],'after',t('Changed prizes; compute both terminal prize branches.','奖金改变，计算两个该分支结束时的奖金分支。')),
 gamble(2,[80,80,80],[60,25,15],[160,0,80],[0,160,80],'after',t('An equal-stack all-in with a different payout schedule.','不同奖金表的等筹码全下。')),
 gamble(3,[40,40,120],[80,40,20],[80,0,120],[0,80,120],'delta',t('The untouched third player covers both contestants.','未参与的第三人覆盖双方。')),
 gamble(4,[60,40],[100,60],[80,20],[40,60],'delta',t('Heads-up partial-stack gamble. Neither result eliminates a player.','单挑部分筹码冒险，两种结果都不淘汰玩家。')),
 gamble(5,[60,40],[100,100],[80,20],[40,60],'after',t('Satellite: both remaining players already guaranteed identical $100 tickets, with no extra awards.','卫星赛：剩余双方已保证相同 $100 门票，无其他奖励。')),
 gamble(6,[100,100,100],[50,30,20],[200,0,100],[0,200,100],'after',t('Remediation: the expected stack is 100, but answer in money.','纠错：筹码期望仍为 100，但须以货币作答。')),
 gamble(7,[50,50,100],[100,60,20],[100,0,100],[0,100,100],'delta',t('Remediation: compare a fair chip gamble with the fold baseline under unequal field stacks.','纠错：在全场筹码不等时，将公平筹码赌局与弃牌基准比较。')),
];
export const pilotExercises:Exercise[]=[...sideCases,...oddsCases,...conditionCases,...icmCases];
pilotExercises.forEach(validateExercise);
export const learningExercises:Exercise[]=[...pilotExercises,...foundationExercises,...mathematicsExercises,...tournamentExercises,...solverExercises];
export const recoveryFamilies=[...foundationRecoveryFamilies,...mathematicsRecoveryFamilies,...solverRecoveryFamilies,...tournamentRecoveryFamilies];
export const recoveryExercises:Exercise[]=recoveryFamilies.flatMap(f=>f.cases.map(c=>c.exercise));
export const allExercises:Exercise[]=[...learningExercises,...recoveryExercises,...worksheets.map(p=>p.exercise),...preflopCases.map(c=>c.exercise),...appliedCases.map(c=>c.exercise)];
export const exercisesForUnit=(unitId:string)=>[...learningExercises,...recoveryExercises].filter(e=>e.unitId===unitId);
export const exerciseById=(id:string)=>learningExercises.find(e=>e.id===id)??recoveryExercises.find(e=>e.id===id)??worksheetExerciseById(id)??preflopExerciseById(id)??appliedExerciseById(id);
export function selectCase(state:LearningRecords,cases:Exercise[],role:ExerciseRole,seed:number):{exercise?:Exercise;fresh:boolean}{
 const expanded=role==='assessment'?[...cases,...recoveryCasesFor(cases,recoveryFamilies)]:cases;
 const pool=[...new Map(expanded.filter(e=>e.role===role).map(e=>[exposureKey(e),e])).values()],fresh=pool.filter(e=>!state.exposures[exposureKey(e)]);
 const coreFresh=fresh.filter(e=>!recoveryExercises.some(r=>r.id===e.id));
 return {exercise:shuffledOptions(coreFresh.length?coreFresh:fresh.length?fresh:pool,seed)[0],fresh:fresh.length>0};
}
const decimalKey=(n:number)=>Number.isInteger(n)?String(n):n.toFixed(15).replace(/0+$/, '').replace(/\.$/, '');
export function answerKey(e:Exercise){return e.kind==='numeric'?{value:decimalKey(e.field.expected),unit:e.field.unit}:e.kind==='table'?Object.fromEntries(e.fields.map(f=>[f.id,{value:decimalKey(f.expected),unit:f.unit}])):e.kind==='choice'?e.correct:e.expected;}
// Ensure data keys and the exact UI grader agree at import time as well as in tests.
if(pilotExercises.some(e=>!gradeExercise(e,answerKey(e)).correct))throw Error('Invalid pilot answer key');
