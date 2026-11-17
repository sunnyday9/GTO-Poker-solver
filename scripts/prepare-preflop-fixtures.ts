import { writeFileSync, mkdirSync } from 'node:fs';
import { preflopCases } from '../src/tutorial/preflop-cases';
import { answerKey } from '../src/tutorial/pilot-exercises';
mkdirSync('output/playwright',{recursive:true});
writeFileSync('output/playwright/preflop-case-fixtures.json',JSON.stringify(preflopCases.map(c=>({...c.exercise,answer:answerKey(c.exercise)})),null,2));
