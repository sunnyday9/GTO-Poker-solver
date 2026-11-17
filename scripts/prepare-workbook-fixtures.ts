import { mkdirSync, writeFileSync } from 'node:fs';
import { worksheets } from '../src/tutorial/worksheets';
import { answerKey } from '../src/tutorial/pilot-exercises';
mkdirSync('output/playwright',{recursive:true});
writeFileSync('output/playwright/workbook-case-fixtures.json',JSON.stringify(worksheets.map(p=>({...p.exercise,answer:answerKey(p.exercise)})),null,2));
