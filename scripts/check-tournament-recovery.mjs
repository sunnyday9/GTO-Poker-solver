import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';
import { emptyAcademy, ACADEMY_KEY } from '../src/tutorial/academy-progress.ts';
import { exerciseById } from '../src/tutorial/pilot-exercises.ts';

// Literal worked answers fixed independently of the bank's grading keys.
const held={
 1:['field','separate'],
 2:[{ab:'14',ac:'19'},{risk:'9',remaining:'5'}],
 3:[{pot:'2.5',remaining:'14'},{pot:'.875',remaining:'7.5'}],
 4:['one-factor','restricted'],
 5:[{fold:'1',called:'1.5',ev:'2.5'},{fold:'2.4',called:'-1.08',ev:'1.32',return:'11'}],
 6:[{spr:'2',pot:'28',stack:'21',next:'.75'},{spr:'1.5',pot:'20',stack:'6',next:'.3'}],
 7:[{first:'.5',a:'55',b:'32.5',c:'32.5'},{first:'.25',a:'50',b:'50',c:'50',d:'50'}],
 8:[{before:'96',after:'96',delta:'0'},{before:'40',after:'35',delta:'-5'}],
 9:[{threshold:'9/17',gain:'-1.25'},{threshold:'.5',gain:'0'}],
 10:[{cash:'4.5',carry:'13.5',spend:'4.5'},{cash:'0',carry:'0',spend:'0'}],
 11:[{a:'20',b:'0',d:'20',total:'40'},{a:'8.5',b:'8.5',return:'4',total:'21'}],
 12:[{mean:'40',cash:'8'},{mean:'40',cash:'20'}],
 13:[{before:'200/3',after:'50',delta:'-50/3'},{before:'100',after:'100',delta:'0'}],
 14:[{ff:'.28',cc:'.18'},{ff:'.35',cc:'.25'}],
 15:['unresolved','partial'],
 16:[{a:'16',b:'18',c:'12',cash:'20',carry:'60'},{a:'9',b:'9',c:'4',cash:'0',carry:'0'}],
};
let playwright;
try {playwright=createRequire(import.meta.url)('playwright');}catch{
 for(const dir of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))){
  try{playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',dir,'package.json'))('playwright');break;}catch{}
 }
}
assert(playwright,'Install Playwright before running this headless check.');
const outDir=process.argv.find(arg=>arg.startsWith('--dist='))?.slice(7)??'output/fresh-user-repairs/ticket05/dist';
const artifactDir='output/fresh-user-repairs/ticket05';
await mkdir(artifactDir,{recursive:true});
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:0}});
const browser=await playwright.chromium.launch({headless:true,channel:'chrome'});
const context=await browser.newContext(),page=await context.newPage(),checks=[],errors=[],mutations=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('request',request=>{if(request.url().includes('/api/')&&!['GET','HEAD'].includes(request.method()))mutations.push(request.url());});
const initial=emptyAcademy();initial.activeCourse='tournament';initial.notes['foundations-01']='ticket05 unrelated note';
await context.addInitScript(({key,initial})=>{
 if(location.protocol!=='http:')return;
 if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(initial));
 localStorage.setItem('riverlab-locale','en');localStorage.setItem('riverlab-tutorial-progress-v1','primer-sentinel');
},{key:ACADEMY_KEY,initial});
const region=()=>page.getByRole('region',{name:'Varied concept practice',exact:true});
const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),ACADEMY_KEY);
async function enter(){
 await page.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();
 await page.getByRole('button',{name:/^Resume saved module/}).click();
 await page.getByRole('tab',{name:'3. Submit & review',exact:true}).click();
}
async function choose(){
 await region().getByRole('button',{name:'Choose unseen case',exact:true}).click();
 const id=await region().locator('.exercise-case').getAttribute('data-exercise'),exercise=exerciseById(id);
 assert.ok(exercise,`Registered exercise required: ${id}`);return exercise;
}
async function answer(exercise,value){
 if(exercise.kind==='choice')await region().locator(`input[value="${value}"]`).check();
 else {
  assert.equal(exercise.kind,'table');
  for(const field of exercise.fields)await region().getByRole('textbox',{name:field.label.en,exact:true}).fill(value[field.id]);
 }
 await region().getByRole('button',{name:'Submit prediction',exact:true}).click();
 assert.match(await region().locator('.tutorial-feedback').innerText(),/Correct for this case\./);
}
try{
 await page.goto(server.resolvedUrls.local[0]);await enter();
 for(let week=1;week<=16;week++){
  await page.locator('.academy-week-nav li button').nth(week-1).click();
  await page.getByRole('tab',{name:'3. Submit & review',exact:true}).click();
  assert.match(await region().getByRole('button',{name:/^Independent check/}).innerText(),/4 unseen/);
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
   const e=await choose();assert.match(e.id,/-recovery-[12]$/);ids.add(e.id);
   await answer(e,held[week][Number(e.id.slice(-1))-1]);
  }
  assert.equal(ids.size,2);assert.equal(await region().locator('.exercise-evidence').getAttribute('data-independent'),'2');
  await region().getByRole('button',{name:'Choose unseen case',exact:true}).click();
  assert.ok(await region().getByText(/No unseen cases remain in this set/).isVisible());
  await region().getByRole('button',{name:'Repeat as practice',exact:true}).click();
  assert.match(await region().locator('.exercise-case-meta').innerText(),/Previously exposed: practice/);
  await region().getByRole('button',{name:'Not sure yet',exact:true}).click();
  assert.equal(await region().locator('.exercise-evidence').getAttribute('data-independent'),'2');
  checks.push(`tournament-${String(week).padStart(2,'0')}: failed/assisted originals; worked remediation; two fresh correct recoveries; finite exhaustion; practice-only repetition`);
 }
 const stored=await state();assert.equal(stored.attempts.length,96);
 assert.equal(stored.attempts.filter(a=>a.exerciseId.includes('-recovery-')&&a.grade.correct&&!a.hints&&!a.exposedBefore).length,32);
 assert.equal(stored.notes['foundations-01'],'ticket05 unrelated note');
 assert.equal(await page.evaluate(()=>localStorage.getItem('riverlab-tutorial-progress-v1')),'primer-sentinel');
 await page.reload();await enter();
 assert.match(await page.locator('.academy-unit-footer').innerText(),/Independent concept check passed/);
 await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();
 assert.ok(await page.getByRole('region',{name:'概念练习',exact:true}).getByText(/两道不同的新题中独立答对/).isVisible());
 await page.setViewportSize({width:375,height:812});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 checks.push('all 32 recovery passes survive reload; Chinese status/mobile reflow; unrelated academy note and primer progress preserved');
 assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
 await writeFile(`${artifactDir}/browser.json`,JSON.stringify({production:true,headless:true,checks,attempts:stored.attempts.length,errors,mutations},null,2));
 console.log(JSON.stringify({checks:checks.length,attempts:stored.attempts.length,errors,mutations}));
}catch(error){
 await writeFile(`${artifactDir}/browser-failure.txt`,`${String(error)}\n${await page.locator('body').innerText()}`);throw error;
}finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
