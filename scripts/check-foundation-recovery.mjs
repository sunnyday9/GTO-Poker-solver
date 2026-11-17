import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';
import { exerciseById } from '../src/tutorial/pilot-exercises.ts';

// Isolated production/headless check. No owner profile, audio, or solver requests.
let playwright;
try {playwright=createRequire(import.meta.url)('playwright');}catch {
 for(const directory of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))){
  try {playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',directory,'package.json'))('playwright');break;}catch {}
 }
}
assert(playwright,'An installed Playwright runtime is required.');
const outDir=process.argv.find(arg=>arg.startsWith('--dist='))?.slice(7)??'dist';
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:0}});
const browser=await playwright.chromium.launch({headless:true,channel:'chrome'});
const context=await browser.newContext(),page=await context.newPage(),checks=[],errors=[],mutations=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD'].includes(r.method()))mutations.push(r.url());});
// This regression targets the retained full presentation; the primary route has its own journey.
await context.addInitScript(()=>{if(location.protocol==='http:')localStorage.setItem('riverlab-lesson-presentation-v1',JSON.stringify({mode:'full',routes:{}}));});
await context.addInitScript(()=>{localStorage.setItem('riverlab-locale','en');localStorage.setItem('riverlab-tutorial-progress-v1','primer-sentinel');});
const key='riverlab-academy-progress-v2',state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const region=()=>page.getByRole('region',{name:'Varied concept practice',exact:true});
async function open(week){
 await page.locator('.academy-week-nav li button').nth(week-1).click();
 await page.getByRole('tab',{name:'3. Submit & review',exact:true}).click();
}
async function choose(){await region().getByRole('button',{name:'Choose unseen case',exact:true}).click();return exerciseById(await region().locator('.exercise-case').getAttribute('data-exercise'));}
async function fill(e,answer){
 if(e.kind==='choice')await region().locator(`input[value="${answer}"]`).check();
 else if(e.kind==='numeric')await region().getByRole('textbox',{name:e.field.label.en,exact:true}).fill(answer);
 else for(const f of e.fields)await region().getByRole('textbox',{name:f.label.en,exact:true}).fill(answer[f.id]);
 await region().getByRole('button',{name:'Submit prediction',exact:true}).click();
 assert.ok((await region().locator('.tutorial-feedback').innerText()).includes('Correct for this case.'));
}
try {
 await page.goto(server.resolvedUrls.local[0]);
 await page.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();
 await page.getByRole('button',{name:/^Resume saved module/}).click();
 const held={
  1:{'foundations-01-recovery-1':'left','foundations-01-recovery-2':'right'},
  6:{'foundations-06-recovery-1':{main:'18',side:'10',return:'4'},'foundations-06-recovery-2':{a:'0',b:'26',c:'8'}},
  11:{'foundations-11-recovery-1':'2/7','foundations-11-recovery-2':'5/14'},
 };
 for(const week of [1,6,11]){
  await open(week);
  assert.ok((await region().getByRole('button',{name:/^Independent check/}).innerText()).includes('4 unseen'));
  await region().getByRole('button',{name:/^Independent check/}).click();
  for(let i=0;i<2;i++){
   const e=await choose();assert.ok(!e.id.includes('-recovery-'));
   if(i===1)await region().getByRole('button',{name:'Conceptual hint',exact:true}).click();
   await region().getByRole('button',{name:'Not sure yet',exact:true}).click();
  }
  assert.equal(await region().locator('.exercise-evidence').getAttribute('data-independent'),'0');
  await region().getByRole('button',{name:/^Guided practice/}).click();await choose();
  await region().getByRole('button',{name:'Not sure yet',exact:true}).click();
  await region().getByRole('button',{name:'Conceptual hint',exact:true}).click();
  await region().getByRole('button',{name:'Procedural hint',exact:true}).click();
  await region().getByRole('button',{name:'Reveal worked answer',exact:true}).click();
  assert.ok(await region().getByRole('heading',{name:'Worked answer',exact:true}).isVisible());
  await region().getByRole('button',{name:/^Independent check/}).click();
  const ids=new Set();
  for(let i=0;i<2;i++){
   const e=await choose();assert.ok(held[week][e.id]!==undefined);ids.add(e.id);
   await fill(e,held[week][e.id]);
  }
  assert.equal(ids.size,2);assert.equal(await region().locator('.exercise-evidence').getAttribute('data-independent'),'2');
  await region().getByRole('button',{name:'Choose unseen case',exact:true}).click();
  assert.ok(await region().getByText(/No unseen cases remain in this set/).isVisible());
  await region().getByRole('button',{name:'Repeat as practice',exact:true}).click();
  assert.ok((await region().locator('.exercise-case-meta').innerText()).includes('Previously exposed: practice'));
  await region().getByRole('button',{name:'Not sure yet',exact:true}).click();
  assert.equal(await region().locator('.exercise-evidence').getAttribute('data-independent'),'2');
  checks.push(`foundation ${week}: 4 unseen cases; two failed/assisted checks; worked remediation; two distinct fresh correct recovery responses; honest exhaustion and practice-only repetition`);
 }
 const stored=await state();assert.equal(stored.attempts.length,18);
 assert.equal(stored.attempts.filter(a=>a.exerciseId.includes('-recovery-')&&a.grade.correct&&!a.hints&&!a.exposedBefore).length,6);
 assert.equal(await page.evaluate(()=>localStorage.getItem('riverlab-tutorial-progress-v1')),'primer-sentinel');
 await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();
 assert.ok(await page.getByRole('region',{name:'概念练习',exact:true}).getByText(/两道不同的新题中独立答对/).isVisible());
 assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
 await mkdir('output/fresh-user-repairs/ticket03',{recursive:true});
 await writeFile('output/fresh-user-repairs/ticket03/browser.json',JSON.stringify({production:true,headless:true,checks,errors,mutations},null,2));
 console.log(JSON.stringify({checks:checks.length,errors,mutations}));
}finally {await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
