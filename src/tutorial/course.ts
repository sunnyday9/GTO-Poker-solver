/** Authored teaching material. No strategy here is produced by a solver. */
export type Text = { en: string; 'zh-CN': string };
export const text = (en: string, zh: string): Text => ({ en, 'zh-CN': zh });
export type LessonId = 'cards' | 'betting' | 'odds' | 'ranges' | 'frequencies';
export type Lesson = {
  id: LessonId;
  title: Text;
  summary: Text;
  minutes: number;
  paragraphs: Text[];
  question: Text;
  choices: { id: string; label: Text; explanation: Text }[];
  correct: string;
  takeaway: Text;
};

export const COURSE_VERSION = 1;
export const lessons: readonly Lesson[] = [
  {
    id: 'cards', title: text('Make your best five', '组成最强的五张牌'),
    summary: text('Private cards, the board, and winning a hand.', '底牌、公共牌，以及如何赢下一手牌。'), minutes: 4,
    paragraphs: [
      text('In Texas Hold’em, each player receives two private cards. Up to five community cards form the board. At showdown, use any five of your seven available cards: both, one, or neither of your private cards.', '在德州扑克中，每人拿到两张底牌，最多五张公共牌组成牌面。摊牌时，从可用的七张牌中任选五张：可以用两张、一张，甚至不用自己的底牌。'),
      text('The strongest five-card hand wins at showdown. If everyone else folds, the last player in the hand wins without showing. Equal five-card hands share the pot; suits do not break ties.', '摊牌时，最强的五张牌获胜。如果其他人都弃牌，最后一位玩家无需亮牌即可赢得底池。五张牌完全同等大小则平分底池，花色不决定胜负。'),
      text('A = ace, K = king, Q = queen, J = jack, T = ten. A straight needs five consecutive ranks; an ace can be high (TJQKA) or low (A2345), but cannot wrap around. A flush needs five cards of one suit.', 'A 为 ace（尖牌），K 为 king，Q 为 queen，J 为 jack，T 为十。顺子需要五个连续点数，A 可作最大（TJQKA）或最小（A2345），但不可绕接。五张同花色的牌组成同花。'),
    ],
    question: text('You hold A♠ K♦. The board is A♥ A♣ 7♠ 7♦ 2♣. What is your best hand?', '你持有 A♠ K♦，公共牌为 A♥ A♣ 7♠ 7♦ 2♣。你的最佳牌型是什么？'),
    choices: [
      { id: 'trips', label: text('Three of a kind: AAAK7', '三条：AAAK7'), explanation: text('You can improve on three aces by using both sevens with them.', '三张 A 配合两张 7，可以组成比三条更强的牌型。') },
      { id: 'full-house', label: text('Full house: AAA77', '葫芦：AAA77'), explanation: text('Use A♠ from your hand and A♥ A♣ 7♠ 7♦ from the board. Your K♦ does not play.', '使用底牌 A♠ 和公共牌 A♥ A♣ 7♠ 7♦，组成三张 A 加一对 7；K♦ 不计入最佳五张牌。') },
      { id: 'two-pair', label: text('Two pair: AA77K', '两对：AA77K'), explanation: text('There are three aces available. AAA77 beats two pair.', '可用牌中共有三张 A，AAA77 的葫芦比两对更强。') },
    ], correct: 'full-house', takeaway: text('Count exactly five cards. Your private cards do not both have to play.', '只比较最佳五张牌，不必用上两张底牌。'),
  },
  {
    id: 'betting', title: text('Follow the action', '理解行动顺序'),
    summary: text('Streets, position, legal actions, and BB.', '各条街、位置、合法行动与 BB 单位。'), minutes: 5,
    paragraphs: [
      text('Before cards are dealt, the small blind and big blind post forced bets. The dealer button moves clockwise each hand. In games with three or more players, preflop action starts left of the big blind. After the flop it starts with the first active player left of the button. Heads-up, the button posts the small blind and acts first preflop, last after the flop.', '发牌前，小盲位和大盲位先下强制注，庄位按钮每手顺时针移动。三人及以上时，翻牌前由大盲左侧玩家先行动；翻牌后，由庄位左侧首位仍在局中的玩家先行动。单挑时，庄位下小盲，翻牌前先行动，翻牌后最后行动。'),
      text('Preflop uses your two private cards. The flop reveals three board cards, the turn a fourth, and the river a fifth. Each street has a betting round unless the hand has ended or no further betting is possible. Acting later gives you more information about others’ actions.', '翻牌前只有两张底牌；翻牌发三张公共牌，转牌发第四张，河牌发第五张。除非牌局已结束或无法继续下注，否则每条街都有一轮下注。位置越靠后，行动前能观察到的信息越多。'),
      text('Fold gives up the hand. Check passes without betting, only when you owe nothing. Call matches the amount you owe. Bet opens the betting; raise increases an existing bet. All-in commits your remaining stack. A short all-in can create a side pot and may not reopen raising.', '弃牌是放弃这手牌；过牌是不下注并让出行动权，仅在无需补注时可用；跟注是补齐当前欠注；下注是开启本轮下注；加注是提高已有下注；全下是投入剩余筹码。短码全下可能形成边池，也不一定重新开放加注。'),
      text('No-limit still has minimum raises: normally the increase must at least match the last full bet or raise increment, unless you are all-in for less. A raise-to amount includes what you have already put in on this street. BB means big blind: 600 chips at a 200-chip big blind is 3 BB. Antes are separate forced contributions.', '无限注仍有最小加注额：通常增量至少等于上一次完整下注或加注的增量，不足额全下除外。“加注到”的金额包括本轮已投入筹码。BB 指大盲：当大盲为 200 筹码时，600 筹码等于 3 BB。前注是另行投入的强制注。'),
    ],
    question: text('On the flop, you have put in 0 BB. An opponent bets 2 BB. You have 20 BB. Which action matches their bet without raising?', '翻牌圈你本轮尚未投入筹码。对手下注 2 BB，你剩余 20 BB。哪项行动可以双方投入相同金额的下注且不加注？'),
    choices: [
      { id: 'check', label: text('Check', '过牌'), explanation: text('You owe 2 BB, so checking is unavailable.', '当前需要补齐 2 BB，不能过牌。') },
      { id: 'call', label: text('Call 2 BB', '跟注 2 BB'), explanation: text('Calling adds the 2 BB you owe. Your remaining stack becomes 18 BB.', '跟注补齐所欠的 2 BB，剩余筹码变为 18 BB。') },
      { id: 'raise', label: text('Raise to 4 BB', '加注到 4 BB'), explanation: text('This is a legal minimum raise in this example, but it increases the bet rather than matching it.', '本例中这是合法的最小加注，但它提高了下注额，而不是仅匹配对手下注。') },
    ], correct: 'call', takeaway: text('Check when you owe nothing; call when you choose to match a bet. Read raise-to amounts carefully.', '无需补注时可以过牌，想双方投入相同金额的下注时选择跟注；留意“加注到”的总额。'),
  },
  {
    id: 'odds', title: text('Price a call', '计算跟注价格'),
    summary: text('Explore pot odds with a simple BB calculator.', '用简单的 BB 计算器理解底池赔率。'), minutes: 4,
    paragraphs: [
      text('Equity is your expected share of the pot at showdown, including ties. Expected value (EV) is an average payoff over repeated comparable situations, not the result of one hand.', '胜率权益是你在摊牌时预期获得的底池份额，包含平局分池。期望值（EV）是相同条件重复多次后的平均收益，不是某一手牌的结果。'),
      text('Consider a heads-up river call with no further betting, no rake, and chip EV only. If the pot was P before an opponent bets B, calling B makes the final pot P + 2B. Break-even equity = B / (P + 2B). Folding has 0 additional EV at this decision; chips already invested are sunk.', '假设单挑河牌面对下注，之后无更多下注、无抽水，并且只考虑筹码 EV。对手下注前底池为 P，对手下注 B，你跟注 B 后最终底池为 P + 2B。盈亏平衡权益为 B / (P + 2B)。在当前决策处，弃牌的新增 EV 为 0，先前投入的筹码已是沉没成本。'),
      text('This prices a call; it does not tell you your actual equity. Earlier streets, tournament payouts (ICM), and bounties need more context. The calculator is arithmetic, not a solver recommendation.', '这个公式只计算跟注价格，并不提供你的实际权益。较早的街、锦标赛奖金（ICM）和赏金都需要更多信息。计算器仅演示算术，不是求解器建议。'),
    ],
    question: text('The pot is 10 BB before your opponent bets 5 BB on the river. What equity breaks even on a call?', '河牌对手下注前底池为 10 BB，对手下注 5 BB。跟注的盈亏平衡权益是多少？'),
    choices: [
      { id: 'half', label: text('50%', '50%'), explanation: text('5 / 10 omits both the opponent’s bet and your call from the final pot.', '5 / 10 遗漏了对手下注和你跟注后增加的底池。') },
      { id: 'third', label: text('33.3%', '33.3%'), explanation: text('5 / 15 includes the opponent’s bet but forgets your call. The final pot is 20 BB.', '5 / 15 计入了对手下注，却遗漏了你的跟注；最终底池为 20 BB。') },
      { id: 'quarter', label: text('25%', '25%'), explanation: text('5 / (10 + 5 + 5) = 25%. At 25% equity, call EV is 0 BB under these assumptions.', '5 / (10 + 5 + 5) = 25%。在上述假设下，权益为 25% 时，跟注 EV 为 0 BB。') },
    ], correct: 'quarter', takeaway: text('Include your call in the final pot. A correct price still needs a credible equity estimate.', '最终底池必须包含自己的跟注额；正确的跟注价格仍需配合可信的权益估计。'),
  },
  {
    id: 'ranges', title: text('Think in ranges', '用范围思考'),
    summary: text('One hand class can contain many exact combos.', '一种手牌类别可以包含多个具体组合。'), minutes: 4,
    paragraphs: [
      text('A range is a weighted collection of possible private-card combos, not a guess at one hand. A combo is one exact pair of cards, such as A♠ K♥. A weight describes how much of that combo is included.', '范围是对手可能持有的底牌组合及其权重，而非猜测某一手牌。组合是两张确定的牌，例如 A♠ K♥。权重表示该组合在范围中占多少。'),
      text('The 13 × 13 matrix groups 1,326 starting combos into 169 classes. AA has 6 combos, AKs has 4 suited combos, and AKo has 12 offsuit combos before any cards are known. “s” means same suit; “o” means different suits.', '13 × 13 矩阵把 1,326 个起手组合归为 169 类。没有已知牌时，AA 有 6 个组合，AKs 有 4 个同花组合，AKo 有 12 个非同花组合。s 表示同花，o 表示不同花色。'),
      text('Known cards remove impossible combos. A known A♠ leaves only 3 AA combos. Equal-looking matrix cells do not have equal combo counts. These counts describe possibilities, not which hands you should play.', '已知牌会排除不可能的组合。例如已知 A♠ 后，AA 只剩 3 个组合。矩阵中大小相同的格子，组合数并不相同。这些数字描述可能性，不代表应该玩哪些牌。'),
    ],
    question: text('With no known cards, how many exact combos belong to AKs?', '没有已知牌时，AKs 包含多少个具体组合？'),
    choices: [
      { id: 'four', label: text('4 combos', '4 个组合'), explanation: text('A♠K♠, A♥K♥, A♦K♦, and A♣K♣. Each suit contributes one suited combo.', 'A♠K♠、A♥K♥、A♦K♦ 和 A♣K♣，每种花色提供一个同花组合。') },
      { id: 'six', label: text('6 combos', '6 个组合'), explanation: text('Six is the count for a pocket pair such as AA, before blockers.', '6 是 AA 等口袋对子在没有阻断牌时的组合数。') },
      { id: 'twelve', label: text('12 combos', '12 个组合'), explanation: text('Twelve is the count for AKo: four ace suits times three different king suits.', '12 是 AKo 的组合数：A 的四种花色各配 K 的另外三种花色。') },
    ], correct: 'four', takeaway: text('A class is a group; a combo is exact. Known cards and range weights matter.', '类别是一组手牌，组合是确切的两张牌；已知牌和范围权重都很重要。'),
  },
  {
    id: 'frequencies', title: text('Read a strategy honestly', '正确理解策略输出'),
    summary: text('Action frequencies, GTO, and the limits of a model.', '行动频率、GTO，以及模型的边界。'), minutes: 5,
    paragraphs: [
      text('Game theory optimal (GTO) refers to equilibrium strategy in a specified game. At equilibrium, no player can improve their expected payoff by changing only their own strategy while the other players keep theirs fixed. The cards, ranges, allowed bets, and payoff model define the game.', '博弈论最优（GTO）指特定博弈中的均衡策略。在均衡中，当其他玩家保持策略不变时，任何一位玩家都无法仅通过改变自己的策略来提高预期收益。牌面、范围、允许的下注额及收益模型共同定义这个博弈。'),
      text('A mixed strategy sometimes chooses different actions with the same private cards and public information. “Check 70%, bet 30%” means action probabilities across many comparable decisions. It does not mean a 70% chance of winning or that you must check exactly seven of every ten hands.', '混合策略会在相同底牌与公共信息下，以一定概率选择不同行动。“过牌 70%、下注 30%”是多次同类决策中的行动概率，不是 70% 的赢牌概率，也不要求每十手严格过牌七次。'),
      text('This tutorial’s frequencies are invented to explain notation. Riverlab’s session estimates use sampling and restricted betting choices; full-game tournament equilibrium quality is unmeasured. Even an exact finite-tree river result applies only to its supplied ranges, actions, and objective. Chip EV and tournament prize equity are different objectives.', '本教程的频率是为讲解符号而设计的。Riverlab 的牌局估计使用采样和受限下注选项，完整锦标赛博弈的均衡质量尚未测定。即使是精确的有限树河牌结果，也仅适用于指定范围、行动与目标。筹码 EV 与锦标赛奖金权益是不同目标。'),
    ],
    question: text('An authored example shows “Check 70%, bet 30%”. What can you conclude?', '一个教学示例显示“过牌 70%、下注 30%”，可以得出什么结论？'),
    choices: [
      { id: 'win', label: text('Checking wins the pot 70% of the time.', '过牌有 70% 的概率赢得底池。'), explanation: text('Action frequency is not winning probability.', '行动频率不等于赢牌概率。') },
      { id: 'frequency', label: text('It illustrates how often an action is chosen.', '它演示的是选择某个行动的频率。'), explanation: text('Correct. These are action probabilities in an authored example, not a certified tournament strategy.', '正确。这是设计的教学示例中的行动概率，并非经过认证的锦标赛策略。') },
      { id: 'optimal', label: text('It proves this is optimal for every MTT.', '这证明它适用于所有 MTT，且是最优策略。'), explanation: text('An invented frequency proves no strategic quality. Even computed results depend on their game and assumptions.', '设计的频率不证明策略质量。即使是计算结果，也取决于具体博弈及其假设。') },
    ], correct: 'frequency', takeaway: text('Ask what was modeled before trusting a frequency. An exercise pass is learning progress, not poker mastery.', '先看模型假设，再解读频率。通过练习代表学习进度，不代表掌握实战策略。'),
  },
];

/** Heads-up, final river call, chip EV, no rake or later betting. */
export function callPrice(potBeforeBet: number, bet: number, equity: number) {
  if (![potBeforeBet, bet, equity].every(Number.isFinite) || potBeforeBet <= 0 || bet <= 0 || equity < 0 || equity > 1) {
    throw new Error('Invalid teaching inputs');
  }
  const finalPot = potBeforeBet + 2 * bet;
  return { finalPot, breakEven: bet / finalPot, ev: equity * finalPot - bet };
}

export type ExampleClass = 'AA' | 'AKs' | 'AKo';
export function exampleCombos(hand: ExampleClass, blockedAce = false): string[] {
  const suits = ['♠', '♥', '♦', '♣'];
  const combos: string[] = [];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    if (blockedAce && (a === 0 || (hand === 'AA' && b === 0))) continue;
    if (hand === 'AA' ? a >= b : hand === 'AKs' ? a !== b : a === b) continue;
    combos.push(`A${suits[a]}${hand === 'AA' ? 'A' : 'K'}${suits[b]}`);
  }
  return combos;
}
