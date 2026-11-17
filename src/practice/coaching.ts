import { stateOf, type Session } from './session';
import type { Text } from '../tutorial/course';

export interface DecisionActorView {
 actor:number; position:string; own:number[]; board:number[]; prefix:string[];
 pot:number; callCost:number; remaining:number[]; committed:number[]; folded:boolean[];
 bigBlind:number; objective:'chip-ev'|'icm'; payouts:number[];
 legal:{passive:string[];minimumRaiseTo:number;maximumRaiseTo:number;canRaise:boolean};
}
export interface PracticeLessonRequest {
 unitId:string; role:'guided'; origin:{sessionId:string;handNumber:number;cursor:number};
}
export interface DecisionLesson {view:DecisionActorView;explanation:Text;followUp:PracticeLessonRequest}
const text=(en:string,zh:string):Text=>({en,'zh-CN':zh});
function position(actor:number,button:number,count:number):string {
 const offset=(actor-button+count)%count;
 if(count===2)return offset===0?'BTN / SB':'BB';
 if(offset<3)return ['BTN','SB','BB'][offset];
 if(offset===count-1)return 'CO';
 if(offset===count-2)return 'HJ';
 return offset===3?'UTG':`UTG+${offset-3}`;
}
/** Receives only the decision actor's information. No deal, outcome or future cards. */
export function explainPracticeDecision(view:DecisionActorView):{explanation:Text;unitId:string} {
 const {pot,callCost,legal}=view;
 const base=text(`The displayed pot is ${pot} chips and already includes all previous contributions. Calling adds only ${callCost} chips; earlier payments are sunk. A raise is a total for this street, not an additional payment.`,
  `当前底池为 ${pot} 筹码，已包含此前所有投入。跟注只需再投入 ${callCost} 筹码，此前投入属于沉没成本。加注金额指本街累计投入，并非新增金额。`);
 const allIn=view.remaining.some((v,i)=>!view.folded[i]&&v===0);
 if(allIn)return {unitId:'foundations-06',explanation:text(base.en+' A player is already all-in. Separate matched contribution tiers and eligibility before comparing risk; the whole displayed pot may not be available to every player. No strategic score was calculated.',base['zh-CN']+' 已有玩家全下。先按匹配投入划分各层底池，并检查获胜资格；并非每位玩家都能争夺全部底池。这里没有计算策略评分。')};
 if(view.objective==='icm')return {unitId:'tournament-08',explanation:text(base.en+' This table optimizes ICM prize equity under the stated payout schedule. Chip pot odds alone cannot determine a profitable tournament call: compare the prize equity of each possible outcome. This rules explanation does not recommend an action.',base['zh-CN']+' 本桌采用 ICM 奖金权益目标，并使用练习设定中的奖金表。仅凭筹码底池赔率无法判断锦标赛跟注是否有利，还需比较各种结果的奖金权益。本说明只解释计算条件，不推荐具体行动。')};
 if(callCost>0)return {unitId:'foundations-11',explanation:text(base.en+` If there were no later payments or side pots, the chip-EV break-even pot share would be ${callCost}/(${pot}+${callCost}). That conditional formula is not an equity estimate or an action recommendation.`,base['zh-CN']+` 只有在没有后续投入或边池时，筹码 EV 的盈亏平衡底池份额才是 ${callCost}/(${pot}+${callCost})。这个条件公式不是手牌权益估计，也不是行动建议。`)};
 return {unitId:'foundations-04',explanation:text(base.en+(legal.canRaise?' There is no outstanding payment: checking adds no chips. A legal bet must satisfy the displayed minimum, except for a smaller all-in.':' No new payment is required; checking adds no chips. Raising is unavailable at this decision.'),base['zh-CN']+(legal.canRaise?' 当前无需补足投入，过牌不增加筹码。下注必须达到显示的最低额，低于最低额的全下除外。':' 当前无需补足投入，过牌不增加筹码。本次决策不能加注。'))};
}
/** Completed-hand adapter: reconstructs facts, then passes an explicit actor-view allowlist. */
export function completedDecisionLesson(session:Session,handNumber:number,cursor:number):DecisionLesson|undefined {
 const hand=session.hands.find(h=>h.number===handNumber);
 if(!hand||stateOf(hand).player>=0||!Number.isInteger(cursor)||cursor<0||cursor>=hand.moves.length)return;
 const state=stateOf(hand,cursor),actor=state.player;
 if(actor<0||hand.seats[actor]!==session.setup.hero)return;
 const view:DecisionActorView={actor,position:position(actor,hand.config.button,hand.seats.length),own:[...hand.holes[actor]],board:[...state.deal.visibleBoard(state.data.street)],prefix:[...state.data.history],
  pot:state.pot,callCost:state.callCost,remaining:[...state.data.remaining],committed:[...state.data.committed],folded:[...state.data.folded],bigBlind:hand.config.bigBlind,
  objective:session.setup.objective,payouts:[...session.setup.payouts],legal:{passive:state.callCost?['fold','call']:['check'],minimumRaiseTo:state.minimumRaiseTo,maximumRaiseTo:state.data.remaining[actor]+state.data.roundBets[actor],canRaise:state.canRaise}};
 const explanation=explainPracticeDecision(view);
 return {view,explanation:explanation.explanation,followUp:{unitId:explanation.unitId,role:'guided',origin:{sessionId:session.id,handNumber,cursor}}};
}
