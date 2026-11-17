import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir,readdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';
import { exerciseById } from '../src/tutorial/pilot-exercises.ts';
import { ACADEMY_KEY,emptyAcademy } from '../src/tutorial/academy-progress.ts';

let playwright;
try{playwright=createRequire(import.meta.url)('playwright');}catch{
 for(const directory of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))){try{playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',directory,'package.json'))('playwright');break;}catch{}}
}
assert(playwright,'Playwright is required.');
const server=await preview({build:{outDir:process.argv.find(arg=>arg.startsWith('--dist='))?.slice(7)??'dist'},preview:{host:'127.0.0.1',port:0}});
const browser=await playwright.chromium.launch({headless:true,channel:'chrome'}),checks=[],errors=[],mutations=[];
// Held arithmetic/provenance answers are separate from the production answer fields.
const held={6:[{weighted:'.65',mean:'.5'},{weighted:'.375',mean:'.5'}],14:['supplied','checkpoint'],16:[{ev:'-1',half:'2',tv:'.5'},{ev:'-.24',half:'.8',tv:'.3'}]};
try{
 for(const locale of ['en','zh-CN']){
  const en=locale==='en',copy=(a,b)=>en?a:b,initial=emptyAcademy();initial.activeCourse='solver-study';initial.notes['foundations-01']='unrelated-history-sentinel';
  const context=await browser.newContext({viewport:{width:en?1366:375,height:900},reducedMotion:'reduce'});
  await context.addInitScript(({key,initial,locale})=>{localStorage.setItem(key,JSON.stringify(initial));localStorage.setItem('riverlab-locale',locale);localStorage.setItem('riverlab-tutorial-progress-v1','primer-sentinel');window.__workerStarts=[];const NativeWorker=window.Worker;window.Worker=class extends NativeWorker{constructor(url,options){window.__workerStarts.push(String(url));super(url,options);}};},{key:ACADEMY_KEY,initial,locale});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',route=>{if(!['GET','HEAD'].includes(route.request().method()))mutations.push(route.request().url());return route.abort('connectionrefused');});
  const region=()=>page.getByRole('region',{name:copy('Varied concept practice','概念练习'),exact:true});
  const stored=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),ACADEMY_KEY);
  const click=async(name,zh)=>region().getByRole('button',{name:copy(name,zh),exact:true}).click();
  async function choose(){await click('Choose unseen case','开始一道新题');return exerciseById(await region().locator('.exercise-case').getAttribute('data-exercise'));}
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('navigation',{name:copy('Application area','功能导航'),exact:true}).getByRole('button',{name:copy('Learn','学习'),exact:true}).click();
  await page.getByRole('button',{name:en?/^Resume saved module/:/^继续上次学习/}).click();
  for(const week of [6,14,16]){
   const unit=`solver-study-${String(week).padStart(2,'0')}`;
   if(en)await page.locator('.academy-week-nav li').nth(week-1).getByRole('button').click();
   else await page.getByRole('combobox',{name:'选择单元',exact:true}).selectOption(unit);
   await page.getByRole('tab',{name:copy('3. Submit & review','3. 练习与自评'),exact:true}).click();
   await region().locator('[data-role="assessment"]').click();
   for(let i=0;i<2;i++){const e=await choose();assert(!e.id.includes('-recovery-'));if(i)await click('Conceptual hint','思路提示');await click('Not sure yet','还不确定');}
   const previous=(await stored()).attempts.slice(-2);
   assert.equal(await region().locator('.exercise-evidence').getAttribute('data-independent'),'0');
   await region().locator('[data-role="guided"]').click();await choose();await click('Not sure yet','还不确定');
   await click('Conceptual hint','思路提示');await click('Procedural hint','计算步骤提示');await click('Reveal worked answer','查看答案解析');
   await region().locator('[data-role="assessment"]').click();
   const passed=new Set();
   for(let i=0;i<2;i++){
    const e=await choose();assert.match(e.id,/-recovery-[12]$/);passed.add(e.id);
    const answer=held[week][Number(e.id.slice(-1))-1];
    if(e.kind==='choice')await region().locator(`input[value="${answer}"]`).check();
    else for(const field of e.fields)await region().getByRole('textbox',{name:field.label[locale],exact:true}).fill(answer[field.id]);
    await click('Submit prediction','提交答案');
    assert.match(await region().locator('.tutorial-feedback').innerText(),en?/Correct for this case/:/答对了/);
   }
   assert.equal(passed.size,2);assert.equal(await region().locator('.exercise-evidence').getAttribute('data-independent'),'2');
   await click('Choose unseen case','开始一道新题');assert(await region().getByText(en?/No unseen cases remain in this set/:/这组题你都已经看过了/).isVisible());
   const after=await stored();for(const old of previous)assert.deepEqual(after.attempts.find(a=>a.id===old.id),old);
   assert.equal(after.notes['foundations-01'],'unrelated-history-sentinel');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   checks.push(`${locale}: ${unit} failed/assisted core cases → worked remediation → two fresh distinct recovery passes → finite exhaustion; earlier evidence unchanged`);
   console.log(checks.at(-1));
  }
  assert.deepEqual(await page.evaluate(()=>window.__workerStarts),[]);assert.equal(await page.evaluate(()=>localStorage.getItem('riverlab-tutorial-progress-v1')),'primer-sentinel');
  await context.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
 await mkdir('output/fresh-user-repairs/ticket06',{recursive:true});await writeFile('output/fresh-user-repairs/ticket06/headless.json',JSON.stringify({production:true,headless:true,backendUnavailable:true,checks,errors,mutations,workerStarts:[]},null,2));
 console.log(JSON.stringify({checks,errors,mutations}));
}finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
