import { writeFileSync } from 'node:fs';
import { preflopCases, preflopAnalysis } from '../src/tutorial/preflop-cases';
const n=(v:number)=>Number(v.toFixed(6)),cell=(s:string)=>s.replaceAll('|','/').replaceAll('\n',' ');
const rows=preflopCases.map(c=>{const a=preflopAnalysis(c);return '| '+[c.id,c.title.en+' / '+c.title['zh-CN'],c.hero+' '+c.hole.join(' ')+'; '+c.stack+' BB',String(a.pot),String(c.ante),c.raiseTo===undefined?'not modeled':String(c.foldRate),String(n(a.share)),a.actions.map(x=>x.id+(x.id==='raise'?' to'+x.to:'')).join('/'),a.actions.filter(x=>x.id!=='fold').map(x=>x.id+': new '+n(x.newCost)+', final '+n(x.finalPot)+', EV '+n(x.ev)).join('; '),String(n(a.minimumRaiseTo)),c.change.en+' / '+c.change['zh-CN']].map(cell).join(' | ')+' |';});
writeFileSync('docs/validation/preflop-case-inventory-2026-11-02.md',`# Bounded preflop workshop inventory

Date: 2026-11-02, Asia/Shanghai. Ticket 09: seven paired families, fourteen registered workshop cases in tournament-04. These supplement the 116 core cases; they do not establish an independent concept-check bank in that unit or count as fourteen additional cases toward the 392-case rollout floor. The position pair intentionally reuses the ante-free baseline to ask a different qualitative question about model scope; written reasoning remains self-reviewed.

The complete six-seat history, exact hero cards, initial stacks, blinds/ante, candidate actions, opponent combos/weights, assumed payoff shares and response behavior are supplied in each exercise prompt and the structured UI. Every combo alternative is physically legal against hero; alternatives are not dealt simultaneously. All ranges share support across their pair. Only the stated parameter changes; the position pair's history changes as a consequence of the new seat.

Equity/share and fold inputs are **authored hypotheses**, not enumerated card equities, empirical estimates or solver policies. Arithmetic is exact conditional on those inputs in a restricted, forced-showdown subgame with no rake, ICM, bounty or later/further raises. Action sets and BB units match across a pair. The comparison does not rank real unrestricted poker strategies. Minimum raise-to uses the last full increase; ante is separate from a live bet. See the [source registry](../research/semester-curriculum-sources.md) and [integration report](tutorial-strategy-2026-11-02.md).

Both-language inputs, explanations, hints, scope text and UI were inspected by the implementing agent and reached in browser. This is not native-speaker translation certification. Pure tests check the ledger/order, legal wagers, physical cards, 169-class partition/blockers, shared support, conditional branch payoffs and portability; the browser submits all fourteen cases and restores the actual downloaded workbook in a fresh context.

| Case | Learning family EN / zh-CN | Hero and initial stack | Current pot BB | BB ante | Fold-to-raise hypothesis | Weighted assumed share | Declared actions | New cost / called final pot / EV (BB) | Minimum ordinary raise-to BB | Single changed parameter EN / zh-CN |
| --- | --- | --- | ---: | ---: | --- | ---: | --- | --- | ---: | --- |
`+rows.join('\n')+'\n');
console.log('14 workshop case rows written; payoff/response hypotheses remain labeled as authored.');
