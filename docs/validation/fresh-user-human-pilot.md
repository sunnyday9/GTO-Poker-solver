# Fresh-user beginner pilot protocol

Prepared 2026-11-12 for ticket 22. **Human evidence: not collected (0/5).** This document is a protocol and blank observation template; it does not report participants, success rates or learning outcomes. The owner runs the sessions after selecting the verified integration build. No recruiting or external messages are authorized by this protocol.

Use the exact production build and record its source/build identity, integration report path and date below. Read the integration report's remaining limitations before running the pilot. Ticket 21's automated evidence can establish software behavior; it cannot establish whether a beginner understands the route.

## Owner setup

Recruit at least five actual poker beginners: at least two use English and two use Simplified Chinese; the fifth uses either. Record each person's prior exposure to poker and this application. Replace a participant who already knows the tested questions, preserving the excluded record and reason. Use anonymous IDs P01–P05. Do not record names, account histories or sensitive information in the project.

Use a fresh browser profile per participant and authored practice data. Start at the repaired application's landing page with the assigned language. Include at least one 375px mobile viewport and one desktop viewport per language if practical; record the actual device, viewport, input method and reduced-motion setting. Do not introduce viewport changes during a timed task. Use no automatic narration. Screen recording is optional and requires separate consent; written notes suffice.

Before beginning, say: “We are testing the application, not you. You can stop at any time. Please say what you are trying to do and what you expect to happen. I will observe first; if you need help, ask, and I will record it. We will use only fictional poker examples. May I record anonymous written notes about what happens?”

中文口径：“我们测试的是这个应用，不是你的能力。你可以随时停止。请尽量说出你想做什么、预期会发生什么。我会先观察；如果需要帮助，你可以提出来，我会如实记录。练习只使用虚构牌例。你是否同意我记录匿名的文字观察笔记？”

Record consent before proceeding. A declined session does not count as an observation; retain only the fact of exclusion if permitted.

## Task script

Read only the assigned-language task prompt. Avoid naming buttons, pointing, answering a poker question or explaining navigation. Allow up to three minutes for each task; if the participant is stuck, record the state and their words before giving help. Never erase an initial failure after later success.

Prespecify the first-question scoring target as the first supported concept-practice question in foundation module 1, with a submitted response recorded by the activity. Record any earlier recognition response separately. Use the same target for every participant; do not change the definition after observing the results.

| Task | English prompt | 中文任务提示 | Observe |
| --- | --- | --- | --- |
| 1 | You are new to poker. Find where you would begin learning and tell me what you would do next. | 假设你刚接触扑克。请找到适合开始学习的位置，并说说你下一步会做什么。 | First chosen route, competing actions, hesitation and next-step explanation. |
| 2 | Continue through the introductory steps until you reach a practice question. Give the answer you think is right and submit your response. | 请继续完成入门步骤，找到一道练习题，按自己的理解作答并提交。 | Navigation path, time to the supported practice question, response and assistance. Correctness is separate from usability success. |
| 3 | In your own words, what does the feedback mean? What would you do next? | 请用自己的话说说反馈是什么意思，以及你接下来会做什么。 | Whether feedback and guided versus independent practice are understood. |
| 4 | Open another question and begin an answer, but do not submit. Refresh the page, then continue what you were doing. | 请再打开一道题，先填写一部分答案，不要提交。刷新页面后，继续刚才的作答。 | Same question/draft, assistance retained, recovery found without instruction or an actionable recovery explanation. Record the actual result. |
| 5 | Find an activity where you could practise the idea you just learned. | 请找到一个能练习刚学概念的活动。 | Relevant practice found; unrelated simulation, reference or lesson navigation mistaken for the next action. |

After the tasks, ask which action was least clear and why. Ask whether any wording was confusing; quote the actual wording. Do not explain the intended design before collecting this feedback.

## Assistance and criteria

Use assistance codes: **0** none; **1** repeat task verbatim; **2** general navigation hint; **3** name or point to a control; **4** facilitator performs an action or supplies a poker answer. Record participant-initiated help and unsolicited help separately. The first-question unaided criterion permits code 0 only; report codes 1–4 transparently rather than quietly counting them as unaided.

The proposed small-sample usability criterion is at least **4/5** reaching and submitting the first question without facilitator intervention, plus **every participant** recovering unfinished work or receiving an actionable recovery explanation. Poker-answer correctness is not required to count task completion. A wrong answer must still produce understandable feedback. Report the numerator and denominator, including non-completers; do not replace failed observations. If more than five are observed, report all observations and the prespecified first-five cohort separately.

This is a small usability check. It cannot establish causal learning efficacy, mastery, profitability or playing strength. Failures become concrete local follow-up defects only after authentic observations exist. Read `docs/agents/issue-tracker.md` before creating those tickets; attach anonymized evidence, actual reproduction and acceptance behavior.

## Blank observation record — copy once per real participant

Build/source identity: ____  Integration report: ____  Session date/time: ____

Participant ID: ____  Consent: ____  Assigned language: ____

Beginner eligibility/prior poker and application experience: ____

Device/viewport/input/reduced motion: ____  Profile isolation confirmed: ____

| Task | Start/end/time | Initial action and observed path | Outcome before help | Assistance code and exact words | Participant quote / error / recovery |
| --- | --- | --- | --- | --- | --- |
| 1: identify next step | | | | | |
| 2: first question | | | | | |
| 3: feedback | | | | | |
| 4: refresh/resume | | | | | |
| 5: related practice | | | | | |

First question submitted without facilitator intervention: ____

Recovery successful, or exact actionable explanation supplied: ____

Least clear action / confusing wording, verbatim: ____

Follow-up defect references (only if observed): ____

## Results template — currently unfilled

Actual eligible participants: **0/5**; English **0/2 minimum**; zh-CN **0/2 minimum**. Unaided first-question completion: **unmeasured**. Recovery criterion: **unmeasured**. No observations or success claims have been synthesized.

After owner execution, record the actual cohort, exclusions, assistance distribution, task failures and anonymous evidence. State whether the proposed criterion passed; report remaining defects and practical limits. Keep human validation pending until real records support the conclusion.
