# Instructor-only key and coding / 执行者答案与编码

Do not show before the first response. No participant responses are included here.

| Profile | A | B | C | Changed-assumption criterion |
|---|---|---|---|---|
| Beginner | 6/(12+6+6)=1/4 | 5/(10+5+5)=1/4 | 7/(14+7+7)=1/4 | Displayed pot already contains opponent bet; add only new call. Same state, same1/4. / 显示池已含下注，仅加新跟，状态同、仍1/4。 |
| Rules-familiar | 4×.5/(6+4×.5)=1/4 | 4×.5/(8+4×.5)=1/5 | 6×.5/(6+6×.5)=1/3 | Check likelihood is1−bet. Value check mass0, surviving bluff mass positive, posterior1. / 过牌似然为1减下注，价值过牌质量零，诈唬正，后验1。 |
| MTT | Baseline100/3; win60×2/3+30×1/3=50, loss10; expected30; delta−10/3 USD | Baseline50; win75, loss15; expected45; delta−5 USD | Baseline200/3; win100, loss20; expected60; delta−20/3 USD | Winner-only payout makes prize equity proportional to chips, so the fair chip gamble is neutral:100/3,50,200/3 respectively. / 仅冠军奖时奖金权益与码线性，公平筹码赌局中性。 |
| Solver | weighted.25; simple.5 | weighted.4; simple.5 | weighted.2; simple.5 | Own-reach total0 means unavailable average; a uniform fallback or zero sentinel is not trained frequency evidence. / 自身到达和零表示平均不可用，兜底或零哨兵非已训练频率证据。 |

Score numeric answer 0/1 independently (probability tolerance.001, money.01 USD); numeric correctness does not grade the explanation. Explanation0=absent/wrong model,1=right direction with missing denominator/weight/boundary,2=correct calculation chain and explicit changed-condition reasoning. Instruction restatement0=wrong target/units,1=partial,2=target+units+known inputs. Navigation/recovery record success first attempt, success with help, or incomplete. Do not combine these into a mastery score.

分别评分：数值0/1（概率容差.001、金额.01美元），解释0缺失／错模型、1方向对但分母权重边界缺失、2计算链及条件改变理由齐全；复述0目标单位错误、1部分、2目标单位已知输入齐全。导航恢复记首试成功／辅助后成功／未完成；不合成牌技分数。

Misconception codes are observer descriptions of the response, not diagnoses: `pot-denominator`, `double-count-bet`, `prior-equals-posterior`, `wrong-action-likelihood`, `chips-equal-prizes`, `bust-prize-zero`, `joint-reach-as-own`, `missing-equals-zero`, `instruction-target`, `other`, `unclear`. Preserve a short anonymous verbatim example if consent permits; leave code uncertain when evidence is insufficient.

Assistance: `none`, `neutral-prompt`, `definition`, `concept-hint`, `procedure`, `worked-answer`, `navigation-help`; allow multiple. Confidence missing stays empty. Severity: S0 blocker/data loss/wrong required key; S1 task-critical misunderstanding requiring intervention; S2 recoverable friction; S3 preference/cosmetic. Record impact and reproduction, not just severity. Observation, inference and self-report get separate columns. Withdrawn sessions are excluded from outcome denominators and recorded only as consent permits.
