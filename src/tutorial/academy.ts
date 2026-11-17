import { text, type Text, type LessonId } from './course';
import { foundations } from './curriculum/foundations';
import { mathematics } from './curriculum/mathematics';
import { tournament } from './curriculum/tournament';
import { solverStudy } from './curriculum/solver-study';

export type CourseId = 'foundations' | 'mathematics' | 'tournament' | 'solver-study';
export type SourceId = 'rules' | 'rankings' | 'tda' | 'odds' | 'icm' | 'bounty' | 'mystery' | 'cfr' | 'sampling' | 'multiplayer';
export type UnitSeed = {
  title: Text; goal: Text; teach: [Text, Text]; example: Text; solution: Text;
  task: Text; rubric: Text; quiz: [Text, Text, Text, Text]; visual?: LessonId;
};
export type Unit = UnitSeed & { id: string; courseId: CourseId; week: number; kind: 'lesson' | 'midterm' | 'capstone' };
export type Course = {
  id: CourseId; code: string; title: Text; audience: Text; prerequisites: Text; /** Historical planning metadata; not measured learner workload. */ hours: number;
  description: Text; outcomes: Text[]; capstone: Text; sources: SourceId[]; units: Unit[];
};
const units = (id: CourseId, seeds: UnitSeed[]): Unit[] => seeds.map((seed, index) => ({ ...seed, id: `${id}-${String(index + 1).padStart(2, '0')}`, courseId: id, week: index + 1, kind: index === 7 ? 'midterm' : index === 15 ? 'capstone' : 'lesson' }));
export const sources: Record<SourceId, { title: Text; url: string }> = {
  rules: { title: text('Hold’em rules', '德州扑克规则'), url: 'https://www.pokerstars.com/poker/games/texas-holdem/' },
  rankings: { title: text('Traditional hand rankings', '传统牌型排序'), url: 'https://www.pokerstars.com/poker/games/rules/hand-rankings/' },
  tda: { title: text('Tournament rules: raises and reopening', '锦标赛规则：加注与重开'), url: 'https://www.pokertda.com/view-poker-tda-rules/' },
  odds: { title: text('Pot odds', '底池赔率'), url: 'https://www.pokerstars.com/poker/learn/lesson/pot-odds/' },
  icm: { title: text('ICM and its assumptions', 'ICM 及其假设'), url: 'https://www.pokerstars.com/poker/learn/lesson/icm-and-its-impact-on-tournaments/' },
  bounty: { title: text('Knockout tournament formats', '淘汰赏金赛制'), url: 'https://www.pokerstars.com/help/articles/trn-knockout/213378/' },
  mystery: { title: text('Mystery bounty stages and rewards', '神秘赏金阶段与奖励'), url: 'https://www.pokerstars.com/help/articles/mystery-bounty/' },
  cfr: { title: text('Original CFR paper (2007)', 'CFR 原始论文（2007）'), url: 'https://papers.nips.cc/paper_files/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf' },
  sampling: { title: text('Monte Carlo CFR (2009)', '蒙特卡洛 CFR（2009）'), url: 'https://mlanctot.info/files/papers/nips09mccfr.pdf' },
  multiplayer: { title: text('Regret minimization beyond zero-sum games', '非零和博弈中的遗憾最小化'), url: 'https://arxiv.org/abs/1305.0034' },
};
export const courses: Course[] = [
  {
    id: 'foundations', code: 'PKR 101', title: text('Poker Foundations', '德州扑克入门'), hours: 3,
    audience: text('Complete beginners · no poker experience required', '零基础玩家 · 无需扑克经验'),
    prerequisites: text('Basic arithmetic. Start here if hand rankings, betting order, or BB are unfamiliar.', '会基本的加减乘除即可。如果你还不熟悉牌型、下注顺序或BB，就从这门课开始。'),
    description: text('Learn the rules by reconstructing hands, accounting for chips, and explaining decisions before seeing outcomes. Build a dependable vocabulary before studying strategy.', '从一手完整的牌局学起：认识牌型，弄清行动顺序，算清每个人的投入，并在看到结果前说出自己的判断。打好规则基础后，再进入策略学习。'),
    outcomes: [text('Reconstruct a legal hand and identify the best five cards.', '按规则还原一手牌，并找出最强的五张牌。'), text('Track BB, contributions, side pots and simple call prices.', '用BB表示筹码，算清各人的投入、边池和跟注成本。'), text('Write a fact-based review that separates decisions from outcomes.', '根据当时已知的信息复盘，分清决策是否合理与最终输赢。')],
    capstone: text('An annotated hand dossier: replay, pot ledger, two decisions and a learning plan.', '整理一份完整牌局复盘，包括行动回放、底池计算、两个决策分析，以及接下来的学习计划。'), sources: ['rules', 'rankings', 'tda', 'odds'], units: units('foundations', foundations),
  },
  {
    id: 'mathematics', code: 'PKR 201', title: text('Decision Math & Ranges', '概率、期望值与手牌范围'), hours: 4,
    audience: text('Rules-familiar players · early strategy learners', '熟悉规则，开始学习策略的玩家'),
    prerequisites: text('PKR 101 outcomes or equivalent. Comfortable with fractions, percentages and basic probability.', '建议先完成PKR 101，或已经掌握其中的内容，并熟悉分数、百分比和基础概率。'),
    description: text('Move from single-hand intuition to weighted ranges, conditional probabilities, expected value and explicit river toy models. Derive thresholds rather than memorize charts.', '从判断一手牌，进阶到分析对手的手牌范围。你会练习加权、条件概率和期望值，并用简化的河牌模型推导跟注与诈唬的条件，理解公式背后的原因。'),
    outcomes: [text('Calculate call/bluff thresholds under declared assumptions.', '根据题目条件，算出跟注或诈唬何时能达到盈亏平衡。'), text('Update weighted ranges without confusing combos and classes.', '根据新信息调整手牌范围，分清手牌类别与具体花色组合。'), text('Explain where a simplified model stops applying.', '说明简化模型的适用范围。')],
    capstone: text('A reproducible river-model workbook with sensitivity analysis and limitations.', '完成一份可以自行复算的河牌分析，比较不同假设下的结果，并说明模型的局限。'), sources: ['odds', 'cfr'], units: units('mathematics', mathematics),
  },
  {
    id: 'tournament', code: 'PKR 301', title: text('MTT Decisions & Tournament Value', 'MTT决策：筹码、奖金与赏金'), hours: 5,
    audience: text('Intermediate players · experienced cash players moving to MTTs', '中级玩家，以及准备从现金桌转向MTT的玩家'),
    prerequisites: text('PKR 201 outcomes; understand chip EV, weighted ranges and all-in accounting. No opening chart is assumed to be universally correct.', '建议先掌握PKR 201的内容，理解筹码EV、加权手牌范围和全下结算。课程会结合具体条件分析，不把开局表当作适用于所有场景的答案。'),
    description: text('Study stack depth, field context, ICM and bounty accounting as different decision models. Practice collecting missing information and comparing objectives without treating chip EV as prize equity.', '锦标赛中，赢筹码不一定等于增加奖金。我们会结合剩余筹码、全场局势、ICM和赏金规则，练习收集必要信息，比较不同目标下的决策。'),
    outcomes: [text('Specify a complete per-hand tournament study.', '写清分析一手锦标赛牌局所需的全部条件。'), text('Separate chip, regular-prize, immediate-bounty and carried-bounty value.', '分开计算筹码、常规奖金、即时赏金现金，以及尚未兑现的累计赏金。'), text('Review MTT decisions with uncertainty and missing context stated.', '复盘MTT决策，并明确哪些条件还不确定、哪些信息尚不清楚。')],
    capstone: text('Two-objective MTT case study with a field/payout snapshot and bounty ledger.', '分析同一手MTT牌局的筹码收益与奖金收益，附上全场筹码、奖金结构和赏金结算明细。'), sources: ['icm', 'bounty', 'mystery', 'tda'], units: units('tournament', tournament),
  },
  {
    id: 'solver-study', code: 'PKR 401', title: text('Solver Study & Evidence', '读懂求解器：策略、误差与验证'), hours: 6,
    audience: text('Advanced players · analysts and technically curious learners', '进阶玩家，以及希望理解求解原理的学习者'),
    prerequisites: text('PKR 201 plus MTT objectives from PKR 301. Comfortable with probability, EV and reading tables; coding is optional.', '建议先掌握PKR 201的内容，并了解PKR 301中的锦标赛分析目标。能看懂概率、EV和表格即可，不需要会编程。'),
    description: text('Learn information sets, regret matching, abstraction, metrics and reproducible review. Use analytic toy games and supplied hypothetical outputs; this course does not start solver benchmarks.', '通过可以手算的简化博弈，学习信息集、遗憾匹配和行动抽象，理解求解结果能说明什么、不能说明什么。练习会明确区分教学假设与已有计算结果，不会自动启动求解器测试。'),
    outcomes: [text('State what an equilibrium or exploitability number actually covers.', '说明均衡或可剥削度数值究竟适用于哪套博弈规则。'), text('Audit range reach, utility units and sampling diagnostics.', '检查手牌范围、到达概率、收益单位，以及采样误差。'), text('Produce an evidence-bound report with reproducible inputs.', '整理可以复算的分析报告，让每项结论都有对应依据。')],
    capstone: text('An audit portfolio: study contract, metric calculations, evidence gaps and conclusion.', '完成一份求解结果解读报告，写清模型设定、指标计算、仍待验证的问题和可支持的结论。'), sources: ['cfr', 'sampling', 'multiplayer'], units: units('solver-study', solverStudy),
  },
];
export const allUnits = courses.flatMap(course => course.units);
export function unitById(id: string) { return allUnits.find(unit => unit.id === id); }
