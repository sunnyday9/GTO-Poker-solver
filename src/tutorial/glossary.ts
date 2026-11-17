import type { Text } from './course';
export type Term = { id:string; label:Text; aliases:string[]; plain:Text; example:Text };
export const glossary:Term[]=[
  {
    "id": "bounty",
    "label": {
      "en": "Bounty: cash and carry",
      "zh-CN": "赏金：即时现金与累计赏金"
    },
    "aliases": [
      "bounties",
      "bounty",
      "carried bounty",
      "赏金",
      "累积赏金",
      "赏金：即时现金与累计赏金",
      "累计赏金"
    ],
    "plain": {
      "en": "A declared knockout reward. Immediate cash is paid now; carry increases the winner’s own bounty and needs a separate future-value model. Eligibility and attribution depend on the event rules.",
      "zh-CN": "赛事按照规定，向淘汰对手的玩家发放赏金。即时现金会当场支付；累计部分则加到获胜者自己的赏金上，其未来价值需要另行估算。具体领取资格和归属以赛事规则为准。"
    },
    "example": {
      "en": "A $40 reward split half/half pays $20 now and adds $20 carry. The latter is not another immediate $20 payout.",
      "zh-CN": "40美元赏金按一半现金、一半累计分配：现在领取20美元，另有20美元加到自己的赏金上；后者并不是当场收到的现金。"
    }
  },
  {
    "id": "bb",
    "label": {
      "en": "Big blind (BB)",
      "zh-CN": "大盲单位（BB）"
    },
    "aliases": [
      "big blind",
      "nominal BB",
      "BB",
      "名义大盲",
      "大盲",
      "大盲单位（BB）"
    ],
    "plain": {
      "en": "A chip amount expressed in units of the hand’s scheduled big blind.",
      "zh-CN": "用本手牌规定的大盲金额作为筹码的计量单位。"
    },
    "example": {
      "en": "With a 200-chip big blind, 600 chips = 3 BB, even if a short player posts less than 200.",
      "zh-CN": "本手规定大盲为200筹码时，600筹码就是3 BB。即使短码玩家实际下不足200筹码，换算单位也不会改变。"
    }
  },
  {
    "id": "equity",
    "label": {
      "en": "Equity",
      "zh-CN": "底池权益（Equity）"
    },
    "aliases": [
      "showdown equity",
      "equity",
      "摊牌权益",
      "权益",
      "底池权益（Equity）"
    ],
    "plain": {
      "en": "Your expected share of the pot at showdown under the stated cards and range model, including tied shares.",
      "zh-CN": "在指定的牌张和手牌范围下，摊牌时你平均能分得的底池比例，平局分到的部分也要计入。"
    },
    "example": {
      "en": "Win 20%, tie 40% heads-up: pot share = 20% + 40%/2 = 40%. This is not how often to bet.",
      "zh-CN": "单挑时，赢的概率是20%，平局是40%：底池权益为20%＋40%/2＝40%。这与下注频率不同。"
    }
  },
  {
    "id": "ev",
    "label": {
      "en": "Expected value (EV)",
      "zh-CN": "期望值（EV）"
    },
    "aliases": [
      "expected value",
      "net EV",
      "EV",
      "期望值",
      "净 EV",
      "期望值（EV）"
    ],
    "plain": {
      "en": "Multiply each possible net outcome by its probability, then add them in one declared unit and decision baseline.",
      "zh-CN": "把每种可能结果的净收益乘以发生概率，再相加。计算前，要先统一单位，并明确从哪个决策时点开始计算。"
    },
    "example": {
      "en": "Win +6 BB with probability 25%, otherwise lose 2 BB: EV = .25×6 − .75×2 = 0 BB.",
      "zh-CN": "有25%的概率净赢6 BB，否则净亏2 BB：EV＝.25×6−.75×2＝0 BB。"
    }
  },
  {
    "id": "range",
    "label": {
      "en": "Range",
      "zh-CN": "手牌范围"
    },
    "aliases": [
      "weighted range",
      "range",
      "加权范围",
      "对手范围",
      "下注范围",
      "范围质量",
      "范围权重",
      "手牌范围"
    ],
    "plain": {
      "en": "A weighted collection of private-card possibilities, rather than a single guessed hand.",
      "zh-CN": "一组可能的底牌，以及每种组合对应的权重。分析对手时，考虑的是这组可能性，而不是猜中某一手牌。"
    },
    "example": {
      "en": "Six equally weighted value combos and four bluffs give a 40% prior bluff share.",
      "zh-CN": "六个等权重的价值牌组合加上四个诈唬组合，诈唬在先验范围中占40%。"
    }
  },
  {
    "id": "combo",
    "label": {
      "en": "Combo",
      "zh-CN": "具体底牌组合"
    },
    "aliases": [
      "combos",
      "combo",
      "具体组合",
      "组合",
      "具体底牌组合"
    ],
    "plain": {
      "en": "One specific unordered pair of private cards; a hand class can contain several such pairs.",
      "zh-CN": "两张点数、花色都已确定的底牌，不区分先后顺序。同一种手牌类别可以包含多个具体组合。"
    },
    "example": {
      "en": "A♠K♥ is one combo. AKo contains twelve combos before known-card removal.",
      "zh-CN": "A♠K♥是一种具体组合。在没有已知牌需要排除时，AKo包含十二种组合。"
    }
  },
  {
    "id": "conditioning",
    "label": {
      "en": "Conditioning",
      "zh-CN": "根据新信息更新范围"
    },
    "aliases": [
      "conditioning",
      "posterior",
      "conditional probability",
      "条件概率",
      "后验",
      "条件更新",
      "根据新信息更新范围"
    ],
    "plain": {
      "en": "After observing an action, reweight each prior possibility by how likely it was to take that action.",
      "zh-CN": "看到对手的行动后，结合各种底牌采取这个行动的可能性，重新计算它们在范围中的权重。"
    },
    "example": {
      "en": "Six value combos always bet; four bluffs bet half the time. Betting mass is 6+2, so bluffs are 2/8=25%.",
      "zh-CN": "六个价值牌组合总是下注，四个诈唬组合有一半概率下注。下注权重合计为6＋2，因此下注范围中的诈唬占2/8＝25%。"
    }
  },
  {
    "id": "blocker",
    "label": {
      "en": "Blocker",
      "zh-CN": "阻断牌"
    },
    "aliases": [
      "blockers",
      "blocker",
      "card removal",
      "阻断牌",
      "阻断",
      "牌张排除"
    ],
    "plain": {
      "en": "A known card removes opponent combos containing that same physical card.",
      "zh-CN": "已知牌会排除含有同一张牌的对手底牌组合，因为一张牌不可能同时出现在两处。"
    },
    "example": {
      "en": "Knowing A♠ removes three of six AA combos. Whether that helps a bluff depends on which other combos remain.",
      "zh-CN": "已知A♠时，六种AA组合中有三种会被排除。这样的阻断是否有利于诈唬，还要看其他哪些组合留在范围中。"
    }
  },
  {
    "id": "spr",
    "label": {
      "en": "Stack-to-pot ratio (SPR)",
      "zh-CN": "筹码底池比（SPR）"
    },
    "aliases": [
      "stack-to-pot ratio",
      "SPR",
      "筹码底池比",
      "筹码底池比（SPR）"
    ],
    "plain": {
      "en": "At a specified moment, divide effective chips left behind by the current pot.",
      "zh-CN": "在某个决策时点，用有效剩余筹码除以当前底池。"
    },
    "example": {
      "en": "Pot 8 BB, effective stack 12: SPR=1.5. After a matched 4 BB bet: 8/(8+8)=0.5.",
      "zh-CN": "底池8 BB，有效剩余筹码12 BB，SPR＝1.5。双方各投入4 BB后，SPR变为8/(8＋8)＝0.5。"
    }
  },
  {
    "id": "icm",
    "label": {
      "en": "Independent Chip Model (ICM)",
      "zh-CN": "独立筹码模型（ICM）"
    },
    "aliases": [
      "Independent Chip Model",
      "ICM",
      "独立筹码模型",
      "独立筹码模型（ICM）"
    ],
    "plain": {
      "en": "A model that uses all remaining stacks and the payout schedule to estimate finishing chances and prize equity.",
      "zh-CN": "根据全场剩余玩家的筹码和奖金结构，估算各名次的概率及玩家预期奖金的模型。"
    },
    "example": {
      "en": "Two stacks 60/40, prizes $100/$60: the 60-chip player has .6×100+.4×60=$84 prize equity.",
      "zh-CN": "两人筹码比例为60/40，奖金为$100/$60。筹码占60%的玩家，奖金权益为.6×100＋.4×60＝$84。"
    }
  },
  {
    "id": "information-set",
    "label": {
      "en": "Information set",
      "zh-CN": "信息集"
    },
    "aliases": [
      "information sets",
      "information set",
      "信息集"
    ],
    "plain": {
      "en": "Decision histories the acting player cannot distinguish from their own cards and public observations.",
      "zh-CN": "轮到某位玩家行动时，仅凭自己的底牌和已观察到的信息，无法区分的一组可能局面。"
    },
    "example": {
      "en": "Different hidden opponent cards with identical public actions require the same action distribution at that decision.",
      "zh-CN": "如果只是对手的暗牌不同，而你自己的底牌和观察到的行动完全相同，就必须对这些无法区分的局面使用同一套行动概率。"
    }
  },
  {
    "id": "reach",
    "label": {
      "en": "Reach probability",
      "zh-CN": "到达概率"
    },
    "aliases": [
      "own reach",
      "own-reach",
      "reach probability",
      "reach weights",
      "自身到达",
      "到达概率",
      "到达权重"
    ],
    "plain": {
      "en": "The probability of arriving at a history under declared actions; own reach counts only that player’s action probabilities.",
      "zh-CN": "按照指定策略进行游戏时，到达某段行动历史的概率。计算玩家自身的到达概率时，只计入该玩家的行动概率。"
    },
    "example": {
      "en": "For own-reach weights .75/.25 and local bet probabilities 0/1, the reach-weighted average bet is 25%, not 50%.",
      "zh-CN": "自身到达权重为.75/.25，两次的局部下注概率为0/1，加权平均下注概率是25%，而不是50%。"
    }
  },
  {
    "id": "abstraction",
    "label": {
      "en": "Action abstraction",
      "zh-CN": "行动抽象"
    },
    "aliases": [
      "action abstraction",
      "abstraction",
      "行动抽象",
      "抽象"
    ],
    "plain": {
      "en": "A chosen set of actions used to represent a larger game; omitted actions remain outside that model.",
      "zh-CN": "在模型中只保留部分可选行动，用它们近似表示原本更大的博弈。未纳入的行动不在该模型的分析范围内。"
    },
    "example": {
      "en": "A tree allowing only check and half-pot bets does not evaluate an omitted two-pot overbet.",
      "zh-CN": "一棵只允许过牌和半池下注的博弈树，并没有评估两倍底池的超池下注。"
    }
  },
  {
    "id": "regret",
    "label": {
      "en": "Regret",
      "zh-CN": "遗憾值（Regret）"
    },
    "aliases": [
      "regret matching",
      "regrets",
      "regret",
      "遗憾匹配",
      "遗憾值",
      "遗憾",
      "遗憾值（Regret）"
    ],
    "plain": {
      "en": "A declared calculation of how much an alternative action could have improved value relative to the policy being compared.",
      "zh-CN": "在明确的计算规则下，比较另一个行动与当前策略：如果当时改选那个行动，预期收益本来能增加多少。"
    },
    "example": {
      "en": "Positive-regret matching clips [3,1,−2] to [3,1,0] and normalizes to [75%,25%,0%]. These are action weights.",
      "zh-CN": "遗憾匹配先把[3,1,−2]中的负值改为零，得到[3,1,0]，再归一化为[75%,25%,0%]，作为行动权重。"
    }
  },
  {
    "id": "support",
    "label": {
      "en": "Range and strategy support",
      "zh-CN": "范围与策略的数据覆盖"
    },
    "aliases": [
      "supported strategy",
      "support",
      "untrained",
      "支持策略",
      "策略支持",
      "未训练",
      "范围与策略的数据覆盖",
      "数据覆盖",
      "策略数据覆盖"
    ],
    "plain": {
      "en": "Before comparing a combo, check its positive range weight and whether a usable strategy estimate is actually available.",
      "zh-CN": "比较一个底牌组合前，先确认它的范围权重大于零，并且确实有可用的策略估计。"
    },
    "example": {
      "en": "Excluded, untrained or unsupported zero-reach entries are not automatically a 0% betting strategy.",
      "zh-CN": "被排除、尚未训练或缺少估计的组合，并不表示其下注概率就是0%。"
    }
  },
  {
    "id": "action-gap",
    "label": {
      "en": "Estimated action gap",
      "zh-CN": "预估行动收益差"
    },
    "aliases": [
      "estimated action gap",
      "action gap",
      "估计行动差距",
      "行动差距",
      "预估行动收益差"
    ],
    "plain": {
      "en": "At the same decision and exact combo, subtract the recorded action EV from the highest available action EV in that study.",
      "zh-CN": "针对同一个决策和同一个具体底牌组合，用本研究中最高的行动EV减去实际所选行动的EV。"
    },
    "example": {
      "en": "Best EV .25 BB, recorded .18 BB: gap .07 BB. It is not realized loss or whole-policy exploitability.",
      "zh-CN": "最高EV为.25 BB，实际行动EV为.18 BB，差值为.07 BB。这个数不是实际亏损，也不是整套策略的可剥削度。"
    }
  },
  {
    "id": "exploitability",
    "label": {
      "en": "Exploitability",
      "zh-CN": "可剥削度"
    },
    "aliases": [
      "exploitability",
      "可剥削度"
    ],
    "plain": {
      "en": "For the declared two-player zero-sum game here, half the sum of both players’ best-response improvement gains.",
      "zh-CN": "按本项目在双人零和博弈中的定义：分别计算双方单方面改用最佳回应能增加的收益，求和后除以二。"
    },
    "example": {
      "en": "Gains .6/.2 BB give (.6+.2)/2=.4 BB, specific to that game, allowed actions and units.",
      "zh-CN": "双方提升分别为.6/.2 BB，则可剥削度为(.6＋.2)/2＝.4 BB。它只适用于指定的博弈、行动集合和单位。"
    }
  },
  {
    "id": "prize-equity",
    "label": {
      "en": "Prize equity",
      "zh-CN": "奖金权益"
    },
    "aliases": [
      "prize equity",
      "prize-utility",
      "奖金权益",
      "奖金收益"
    ],
    "plain": {
      "en": "Expected monetary payout from the regular tournament prize pool, separate from chip EV and bounty cash.",
      "zh-CN": "按照指定模型计算的常规锦标赛奖金期望值。它与筹码EV、即时赏金现金分别计算。"
    },
    "example": {
      "en": "A fair 50/50 chip gamble may reduce expected prizes in a three-player payout model. Compute each resulting stack state first.",
      "zh-CN": "在三人奖金模型中，即使筹码上是公平的50/50赌局，预期奖金也可能下降。需要先分别计算每种结果下的全场筹码。"
    }
  },
  {
    "id": "ante",
    "label": {
      "en": "Ante",
      "zh-CN": "前注"
    },
    "aliases": [
      "antes",
      "ante",
      "前注"
    ],
    "plain": {
      "en": "A forced contribution added to the pot separately from the live blind wager, under the declared posting rule.",
      "zh-CN": "按赛事规则强制缴付、计入底池的筹码，与小盲和大盲分别计算。"
    },
    "example": {
      "en": "Six antes of 25 plus blinds 100/200 make 450 chips. The antes enter once.",
      "zh-CN": "六位玩家各交25前注，加上100/200盲注，起始底池共450筹码；前注只计一次。"
    }
  },
  {
    "id": "bluff-fraction",
    "label": {
      "en": "Bluff fraction among bets",
      "zh-CN": "下注范围中的诈唬占比"
    },
    "aliases": [
      "bluff fraction",
      "bluff share",
      "诈唬占比",
      "下注范围中的诈唬占比"
    ],
    "plain": {
      "en": "Bluff mass divided by all betting mass: bluffs plus value.",
      "zh-CN": "用诈唬组合的权重，除以全部下注组合的权重；分母同时包含诈唬牌和价值牌。"
    },
    "example": {
      "en": "Three bluffs and six value combos: 3/(3+6)=1/3, distinct from the bluff:value ratio 3:6.",
      "zh-CN": "三份诈唬加六份价值牌，诈唬占比是3/(3＋6)＝1/3；它与诈唬和价值牌的比值3:6不同。"
    }
  },
  {
    "id": "defense-frequency",
    "label": {
      "en": "Defense frequency",
      "zh-CN": "防守频率"
    },
    "aliases": [
      "defense frequency",
      "call frequency",
      "防守频率",
      "跟注频率"
    ],
    "plain": {
      "en": "How often a specified defending range takes a continuing action in a declared model, rather than its equity when called.",
      "zh-CN": "在指定模型中，防守方的手牌范围有多大比例会继续行动。它描述行动频率，而不是摊牌权益。"
    },
    "example": {
      "en": "In the call/fold polarized pot-bet toy, aggregate calls are 50%; the bettor’s bluff fraction is a separate 1/3.",
      "zh-CN": "在只能跟注或弃牌的极化满池下注模型中，整体跟注频率为50%；下注方的诈唬占比则是另一个数值1/3。"
    }
  },
  {
    "id": "fold-equity",
    "label": {
      "en": "Fold equity",
      "zh-CN": "弃牌权益"
    },
    "aliases": [
      "fold equity",
      "弃牌权益"
    ],
    "plain": {
      "en": "The chance that the modeled opponent or opponents fold to your action.",
      "zh-CN": "这里指模型中，对手面对你的行动时弃牌的概率。"
    },
    "example": {
      "en": "If two independent defenders each fold 60%, both fold 36%. That probability is not showdown equity.",
      "zh-CN": "两位防守者各有60%的概率弃牌，若两人的决定独立，则同时弃牌的概率为36%。这个概率不是摊牌权益。"
    }
  },
  {
    "id": "bluff-ratio",
    "label": {
      "en": "Bluff:value ratio",
      "zh-CN": "诈唬与价值牌的比值"
    },
    "aliases": [
      "bluff:value ratio",
      "bluff-to-value ratio",
      "诈唬价值比",
      "诈唬:价值",
      "诈唬与价值牌的比值"
    ],
    "plain": {
      "en": "Compare bluff mass with value mass alone; its denominator differs from the fraction of all bets that are bluffs.",
      "zh-CN": "用诈唬组合的权重与价值牌组合的权重相比。这里的分母只有价值牌，与全部下注中的诈唬占比不同。"
    },
    "example": {
      "en": "Three bluffs to six value combos is 1:2, while the bluff fraction is 3/9=1/3.",
      "zh-CN": "三份诈唬对六份价值牌，比值是1:2；而诈唬占全部下注的比例为3/9＝1/3。"
    }
  },
  {
    "id": "pot-odds",
    "label": {
      "en": "Call price / pot odds",
      "zh-CN": "跟注成本与底池赔率"
    },
    "aliases": [
      "pot odds",
      "call price",
      "底池赔率",
      "跟注价格",
      "跟注成本与底池赔率"
    ],
    "plain": {
      "en": "For a terminal call, compare the new call cost with the pot completed by that call, using one explicit pot convention.",
      "zh-CN": "如果跟注后不再有额外投入，用本次新增跟注成本，与跟注完成后的最终底池比较。先确认显示的底池是否已经包含对手下注。"
    },
    "example": {
      "en": "Pot 12 BB before a 6 BB bet: a 6 BB call completes 24 BB, requiring 6/24=25% equity.",
      "zh-CN": "下注前底池12 BB，对手下注6 BB。你再跟6 BB后，最终底池是24 BB，所需权益为6/24＝25%。"
    }
  },
  {
    "id": "kicker",
    "label": {
      "en": "Kicker",
      "zh-CN": "踢脚牌"
    },
    "aliases": [
      "kickers",
      "kicker",
      "踢脚牌",
      "踢脚"
    ],
    "plain": {
      "en": "A side card that can break a tie when it belongs to the compared best five.",
      "zh-CN": "当主要牌型相同时，用来比较大小的其余牌。只有进入最佳五张的牌才参与比较。"
    },
    "example": {
      "en": "A pair of aces with K-Q-J kickers beats the same pair with K-Q-10 kickers.",
      "zh-CN": "双方都是一对A时，踢脚牌K-Q-J胜过K-Q-10。"
    }
  },
  {
    "id": "mdf",
    "label": {
      "en": "Minimum defense frequency (MDF)",
      "zh-CN": "最低防守频率（MDF）"
    },
    "aliases": [
      "minimum defense frequency",
      "MDF",
      "最小防守频率",
      "最低防守频率（MDF）",
      "最低防守频率"
    ],
    "plain": {
      "en": "In the specified terminal call/fold toy, an aggregate continuing frequency that stops a zero-equity bluff from making automatic profit.",
      "zh-CN": "在只有跟注和弃牌、且不再有后续下注的指定模型中，防守方需要多大比例继续，才能避免零权益诈唬自动获利。"
    },
    "example": {
      "en": "Pot 12 BB, bet 6: call 12/18=2/3 in that toy. This does not pick individual hands or supply a universal MTT quota.",
      "zh-CN": "底池12 BB、下注6 BB时，该模型要求整体跟注12/18＝2/3。它并不直接决定某一手牌该不该跟，也不是所有MTT场景都适用的固定比例。"
    }
  },
  {
    "id": "cfr",
    "label": {
      "en": "Counterfactual regret minimization (CFR)",
      "zh-CN": "反事实遗憾最小化（CFR）"
    },
    "aliases": [
      "counterfactual regret minimization",
      "CFR",
      "反事实遗憾最小化",
      "反事实遗憾最小化（CFR）"
    ],
    "plain": {
      "en": "An iterative method that updates local strategies using counterfactual regrets at information sets and forms an appropriate average policy.",
      "zh-CN": "在各信息集上计算反事实遗憾，据此反复更新局部策略，并构建相应平均策略的方法。"
    },
    "example": {
      "en": "The two-player zero-sum average-policy connection does not turn a nine-player artifact’s iteration count into an equilibrium certificate.",
      "zh-CN": "双人零和博弈中的平均策略结论，不能仅凭九人模型的迭代次数，就证明该结果已经达到均衡。"
    }
  },
  {
    "id": "tv",
    "label": {
      "en": "Total variation (TV)",
      "zh-CN": "总变差距离（TV）"
    },
    "aliases": [
      "total variation",
      "TV",
      "总变差",
      "总变差距离（TV）",
      "总变差距离"
    ],
    "plain": {
      "en": "Half the sum of absolute differences between aligned action probabilities; a distance, not a strength ranking.",
      "zh-CN": "先对齐两套策略的行动，再将各行动概率的绝对差相加，最后除以二。它衡量差异大小，不判断策略强弱。"
    },
    "example": {
      "en": "Check/bet .7/.3 versus .4/.6 gives (.3+.3)/2=.3.",
      "zh-CN": "过牌／下注概率.7/.3与.4/.6的TV距离为(.3＋.3)/2＝.3。"
    }
  },
  {
    "id": "bluff-catcher",
    "label": {
      "en": "Bluff-catcher",
      "zh-CN": "抓诈牌（Bluff-catcher）"
    },
    "aliases": [
      "bluff-catcher",
      "bluff catcher",
      "诈唬捕手",
      "抓诈牌（Bluff-catcher）",
      "抓诈牌"
    ],
    "plain": {
      "en": "A hand whose calling case relies on beating bluffs; in the polarized toy it loses to every value hand.",
      "zh-CN": "主要依靠击败对手诈唬来支持跟注的牌。在本课的极化简化模型中，它输给所有价值牌。"
    },
    "example": {
      "en": "Against three equal-mass bluffs and six always-winning value combos, the pure catcher has 3/9 equity.",
      "zh-CN": "面对三份等权重的诈唬和六份总能赢你的价值牌，抓诈牌的底池权益是3/9。"
    }
  }
];
export const termById=(id:string)=>glossary.find(term=>term.id===id);
const aliases=glossary.flatMap(term=>term.aliases.map(alias=>({alias,id:term.id}))).sort((a,b)=>b.alias.length-a.alias.length);
const letter=(value:string|undefined)=>!!value&&/[a-z0-9_]/i.test(value);
export function glossarySegments(value:string):{text:string;termId?:string}[]{
 const out:{text:string;termId?:string}[]=[],used=new Set<string>(),lower=value.toLowerCase();let plain='',i=0;
 while(i<value.length){const found=aliases.find(({alias,id})=>!used.has(id)&&lower.startsWith(alias.toLowerCase(),i)&&(!/^[a-z]/i.test(alias)||!letter(value[i-1])&&!letter(value[i+alias.length])));
  if(found){if(plain){out.push({text:plain});plain='';}out.push({text:value.slice(i,i+found.alias.length),termId:found.id});used.add(found.id);i+=found.alias.length;}else plain+=value[i++];}
 if(plain)out.push({text:plain});return out;
}
export const relevantTerms=(values:string[])=>[...new Set(values.flatMap(value=>glossarySegments(value).flatMap(part=>part.termId?[part.termId]:[])))];
