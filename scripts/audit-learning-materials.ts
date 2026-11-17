import { mkdirSync, writeFileSync } from 'node:fs';
import { allUnits } from '../src/tutorial/academy';
import { worksheets } from '../src/tutorial/worksheets';
import { clarityFor } from '../src/tutorial/clarity';
import { gradeExercise } from '../src/tutorial/exercises';
import { answerKey, learningExercises } from '../src/tutorial/pilot-exercises';
import { preflopCases } from '../src/tutorial/preflop-cases';
const cell=(s:string)=>s.replaceAll('|','/').replaceAll('\n',' ');
const rows=allUnits.map(unit=>{
 const p=worksheets.find(p=>p.unitId===unit.id)!,e=p.exercise;
 if(!clarityFor(unit.id)||!gradeExercise(e,answerKey(e)).correct)throw Error(unit.id+' has an invalid local core route');
 const quantities=e.kind==='table'?e.fields.map(f=>f.label.en+' ['+f.unit+']').join('; '):'Choice: '+(e.kind==='choice'?e.options.find(o=>o.id===e.correct)!.label.en:e.kind);
 for(const value of [p.required,p.rubric,...p.inputs,p.satisfactory,p.partial,p.revision,p.reading.section,p.reading.fallback,p.extension,...Object.values(clarityFor(unit.id)!)])if(!value.en?.trim()||!value['zh-CN']?.trim())throw Error(unit.id+' missing bilingual copy');
 return '| '+[unit.id,unit.title.en,p.inputs.map(x=>x.en).join(' '),quantities,p.reading.section.en,unit.task.en,'EN + zh-CN: reviewed core/teaching/case/task/rubric; presence/key checks passed'].map(cell).join(' | ')+' |';
});
const preamble=`# Bilingual clarity and supplied-materials audit

Date: 2026-11-02, Asia/Shanghai. Scope: tickets 05/06, all 64 existing unit IDs. This ledger inventories the **current supplied core route** and the retained **optional original extension**, rather than claiming every optional authoring project has pre-created answers. The original assignments were reviewed before this split; required work now has local inputs, an objective check, task-specific qualitative reasoning/rubric, satisfactory and partial examples, and revision notes.

Both languages were editorially inspected by the implementing agent for teaching paragraphs, worked examples/solutions, task/rubric meaning and new clarity/workbook copy. Corrections include royal flush as ace-high straight flush, explicit local algebra symbols, localized ledger labels, distinct meanings of showdown/prize/fold equity, ratio versus probability units, and separate river quantities. This is **not native-speaker certification** or human comprehension evidence. The generated presence/key checks below establish structural coverage only.

Every listed reading is optional background with a local fallback; no external website is required for core completion. The source section is stated per unit. The local case's declared assumptions govern arithmetic; introductory reading does not certify authored bounty rules, hypothetical policies, TV, sampling intervals or MTT guarantees. Primary-source checks and limitations are recorded in [the research registry](../research/semester-curriculum-sources.md).

All 64 workbook activities are **guided worksheets reusing worked models**. They do not add independent/transfer assessment coverage or count toward the 392-case rollout floor. Separately, the original four-topic pilot plus the graduated foundation bank now contains ${learningExercises.length} authored cases over ${new Set(learningExercises.map(e=>e.unitId)).size}/64 units: every foundation unit plus mathematics-06 and tournament-08. The remaining 46 units retain fixed recognition checks. New foundation cases include card comparisons/selections, heads-up and folded-seat order, known-card denominators, value/bluff alternatives, dependence assumptions and full-ledger audits; this does not complete final rollout ticket 21. Qualitative writing remains self-reviewed; an objective result cannot grade a whole portfolio.

The later prediction/preflop continuation reuses eight existing pilot guided case IDs for linked visual activities, and adds ${preflopCases.length} optional workshop records in tournament-04. Those authored preflop models have guided/transfer roles, no independent-check bank, and do not get counted as fourteen cases toward the 392 floor. See the [preflop inventory](preflop-case-inventory-2026-11-02.md) and [latest continuation](tutorial-strategy-2026-11-02.md); the table below remains the inventory of core supplied materials.

Templates available by task: contribution/eligibility/award/return ledger; prior/likelihood/normalized range weights; outcome/probability/net-payoff EV branches; stacks/regular-prize/cash/excluded-carry payout ledger; claim/evidence/gap/bounded-conclusion table. Appending a template preserves notes and invalidates prior self-review. Capstones have full supplementary materials and references: a legal foundational full hand, 12 exact river range combos with two sensitivity variants, a four-player all-in/ICM/bounty branch, and a hypothetical frozen payoff/policy manifest. The solver capstone is not the real-artifact delivery required by ticket 13.

## Per-unit inventory

In every row: all listed core inputs are **supplied locally**; the reading is **external and optional** with a local fallback; the original assignment is an **optional extension**. EN/zh-CN coverage includes the core rubric, reference and partial-response revision, even though table summaries use English to keep the ledger readable.

| Unit | Learning target | Locally supplied inputs | Objective response quantities | Optional primary reading section | Retained optional original project | Editorial / structural coverage |
| --- | --- | --- | --- | --- | --- | --- |
`;
mkdirSync('docs/validation',{recursive:true});
writeFileSync('docs/validation/tutorial-materials-audit-2026-11-02.md',preamble+rows.join('\n')+'\n');
console.log('64 bilingual core packs, explanations and answer keys audited; 64 inventory rows written. Human translation/learning evidence: unmeasured.');
