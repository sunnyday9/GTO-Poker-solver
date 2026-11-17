import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { exerciseById } from '../src/tutorial/pilot-exercises.ts';
import { ACADEMY_KEY } from '../src/tutorial/academy-progress.ts';

// Every in-app action uses keyboard.press. goto/reload are explicit browser
// lifecycle operations; locators/evaluate only read and never move focus.
let playwright;
try { playwright=createRequire(import.meta.url)('playwright'); } catch {
 for(const entry of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))){try {playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',entry,'package.json'))('playwright');break;}catch{}}
}
assert(playwright,'An installed Playwright runtime is required.');
const dist=process.argv.find(a=>a.startsWith('--dist='))?.slice(7)??'output/fresh-user-repairs/integration/dist';
const output=resolve('output/fresh-user-repairs/integration',`keyboard-${new Date().toISOString().replace(/[:.]/g,'-')}`);await mkdir(output,{recursive:true});
const report={production:true,dist:resolve(dist),startedAt:new Date().toISOString(),interactionBoundary:'In-app actions: keyboard.press only; DOM reads do not move focus or activate controls. Browser lifecycle: initial goto and explicitly recorded reload if headless Chrome ignores native refresh.',traversalBound:200,cases:[],errors:[],mutations:[]};
const buildManifestPath=resolve(dist,'..','dist-build-manifest.json'),buildManifest=JSON.parse(await readFile(buildManifestPath,'utf8'));
for(const asset of buildManifest.assets.files)assert.equal(createHash('sha256').update(await readFile(join(dist,asset.path))).digest('hex'),asset.sha256,`Production asset changed: ${asset.path}`);
report.build={manifest:buildManifestPath,sourceSHA256:buildManifest.source.sha256,assetSHA256:buildManifest.assets.sha256,verifiedAssets:buildManifest.assets.files.length};
const server=await preview({build:{outDir:dist},preview:{host:'127.0.0.1',port:0}}),browser=await playwright.chromium.launch({headless:true,channel:'chrome'});
try {
 for(const locale of ['en','zh-CN'])for(const width of [1366,375]){
  const en=locale==='en',copy=(a,b)=>en?a:b,context=await browser.newContext({viewport:{width,height:812},reducedMotion:'reduce'}),page=await context.newPage();
  const result={locale,width,keys:[],traversals:[],checks:[],headings:[]};report.cases.push(result);
  page.on('pageerror',e=>report.errors.push(`${locale}/${width}: ${e.message}`));
  await context.route('**/api/**',route=>{if(!['GET','HEAD'].includes(route.request().method()))report.mutations.push({method:route.request().method(),url:route.request().url()});return route.abort('connectionrefused');});
  await context.addInitScript(locale=>{
   localStorage.setItem('riverlab-locale',locale);window.__narrations=0;window.__riverEvents=[];
   if(window.speechSynthesis)window.speechSynthesis.speak=()=>window.__narrations++;
   const NativeWorker=window.Worker;window.Worker=class extends NativeWorker {constructor(url,...args){super(url,...args);this.custom=String(url).includes('solver-worker');if(this.custom)window.__riverEvents.push('construct');}postMessage(message,...args){if(this.custom&&message.type==='start')window.__riverEvents.push('start');return super.postMessage(message,...args);}};
  },locale);
  const active=()=>page.evaluate(()=>{const e=document.activeElement;return {tag:e?.tagName,role:e?.getAttribute('role'),type:e?.getAttribute('type'),value:e?.value,text:(e?.labels?.[0]?.textContent??e?.textContent??'').trim().slice(0,120)};});
  const press=async key=>{const before=await active();await page.keyboard.press(key);result.keys.push({key,before,after:await active()});};
  const tabTo=async(target,label,key='Tab')=>{
   for(let count=0;count<=report.traversalBound;count++){
    if(await target.evaluateAll(nodes=>nodes.includes(document.activeElement))){result.traversals.push({label,key,count});return;}
    assert(count<report.traversalBound,`${locale}/${width}: ${label} not naturally reachable within ${report.traversalBound} ${key} presses`);await press(key);
   }
  };
  const activate=async(target,label,key='Tab')=>{await tabTo(target,label,key);await press('Enter');};
  const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),ACADEMY_KEY);
  const learn=()=>activate(page.getByRole('navigation',{name:copy('Application area','功能导航'),exact:true}).getByRole('button',{name:copy('Learn','学习'),exact:true}),'Learn');
  const route=page.getByRole('region',{name:copy('Your next learning step','下一步学习'),exact:true});
  const practice=()=>route.getByRole('region',{name:copy('Varied concept practice','概念练习'),exact:true});
  const choose=async()=>{await activate(practice().getByRole('button',{name:copy('Choose unseen case','开始一道新题'),exact:true}),'choose unseen case');await page.waitForFunction(()=>document.activeElement?.matches('.exercise-case input:not(:disabled)'),undefined,{timeout:1500});result.headings.push({caseResponseFocus:await active()});const id=await practice().locator('.exercise-case').getAttribute('data-exercise');const exercise=exerciseById(id);assert.equal(exercise.kind,'choice');return exercise;};
  const answer=async exercise=>{
   await tabTo(practice().getByRole('radio'),'choice radio group');
   for(let count=0;count<=exercise.options.length;count++){
    if((await active()).value===exercise.correct){await press('Space');assert(await practice().locator(`input[value="${exercise.correct}"]`).isChecked());return;}
    assert(count<exercise.options.length,'Native radio arrow traversal did not reach the authored answer.');await press('ArrowDown');
   }
  };
  try {
   await page.goto(server.resolvedUrls.local[0]);
   await learn();await activate(page.getByRole('button',{name:copy('Start with poker rules','从基础规则学起'),exact:true}),'start rules');
   assert.equal(await route.getAttribute('data-route-step'),'0');await tabTo(route.getByRole('radio'),'recognition radio group');await press('Space');
   await activate(route.getByRole('button',{name:copy('Check recognition','检查识别'),exact:true}),'check recognition');await activate(route.getByRole('button',{name:copy('Continue to explanation','继续看讲解'),exact:true}),'continue explanation');
   await page.waitForFunction(text=>document.activeElement?.textContent===text,copy('Understand an example','理解例题'));result.headings.push(await active());
   await activate(route.locator('summary').filter({hasText:copy('Manual demonstration','手动演示')}),'manual demonstration');
   await activate(route.getByRole('button',{name:copy('Next street','下一步'),exact:true}),'manual next street');assert.equal(await route.locator('[data-hand-step]').getAttribute('data-hand-step'),'1');
   await activate(route.getByRole('button',{name:copy('Try a supported question','做一道引导题'),exact:true}),'supported question');
   const guided=await choose();await answer(guided);const before=await state(),draft=Object.values(before.sessions).find(s=>s.exerciseId===guided.id);assert(draft);assert.equal(draft.exposedBefore,false);
   result.preReloadNarrations=await page.evaluate(()=>window.__narrations);result.preReloadRiverEvents=await page.evaluate(()=>window.__riverEvents);assert.equal(result.preReloadNarrations,0);assert.deepEqual(result.preReloadRiverEvents,[]);
   let refreshKey;
   const refreshed=page.waitForEvent('domcontentloaded',{timeout:1500}).then(()=>true,()=>false);await press('Control+r');if(await refreshed)refreshKey='Control+r';
   result.refreshKey=refreshKey??null;
   if(!refreshKey){result.lifecycleReload='Harness page.reload: headless Chrome ignored native Ctrl+R. This is a browser lifecycle operation, not a keyboard shortcut success or an in-app interaction.';await page.reload();}
   await learn();await route.locator('.exercise-case').waitFor();await page.waitForFunction(()=>document.activeElement?.matches('.exercise-case input:not(:disabled)'),undefined,{timeout:1500});result.headings.push({restoredResponseFocus:await active()});
   assert.equal(await practice().locator('.exercise-case').getAttribute('data-exercise'),guided.id);assert(await practice().locator(`input[value="${guided.correct}"]`).isChecked());
   const after=await state();assert.deepEqual(after.exposures,before.exposures);assert.equal(after.attempts.length,0);assert.equal(after.sessions[draft.id].id,draft.id);assert.equal(after.sessions[draft.id].startedAt,draft.startedAt);assert.equal(after.sessions[draft.id].seed,draft.seed);assert.equal(after.sessions[draft.id].exposedBefore,false);
   result.checks.push(`same guided case, selected answer, session, seed and original eligibility survive ${refreshKey?'native keyboard refresh':'explicit harness lifecycle reload'}; Learn/resume remains keyboard-only; no attempt/exposure invented`);
   await activate(practice().getByRole('button',{name:copy('Submit prediction','提交答案'),exact:true}),'submit guided');
   await page.waitForFunction(text=>document.activeElement?.textContent===text,copy('Read your feedback','查看反馈'));result.headings.push(await active());
   assert.equal((await state()).attempts.length,1);await activate(route.getByRole('button',{name:copy('Try an independent question','做一道独立测验题'),exact:true}),'independent question');
   const independentIds=[];
   for(let i=0;i<3;i++){
    const exercise=await choose();independentIds.push(exercise.id);if(i===0)await activate(practice().getByRole('button',{name:copy('Conceptual hint','思路提示'),exact:true}),'conceptual hint');
    await answer(exercise);await activate(practice().getByRole('button',{name:copy('Submit prediction','提交答案'),exact:true}),'submit independent');await page.waitForFunction(text=>document.activeElement?.textContent===text,copy('Choose unseen case','开始一道新题'),{timeout:1500});result.headings.push({nextCaseFocus:await active()});assert.equal(await practice().locator('.exercise-evidence').getAttribute('data-independent'),String(Math.max(0,i)));
   }
   assert.equal(new Set(independentIds).size,3);result.checks.push('one assisted assessment then two distinct fresh unassisted answers give exactly two independent credits');
   const presentation=page.getByRole('combobox',{name:copy('Course view','课程呈现'),exact:true});await tabTo(presentation,'course view','Shift+Tab');await press('ArrowDown');await page.waitForFunction(()=>document.querySelector('.academy-unit>label select')?.value==='full');
   assert(await page.getByRole('tab',{name:copy('3. Submit & review','3. 练习与自评'),exact:true}).isVisible());assert.match(await page.locator('.academy-unit-footer').innerText(),en?/Written work pending/:/书面作业待完成/);
   if(width===375){await tabTo(page.getByRole('combobox',{name:copy('Choose module','选择单元'),exact:true}),'module chooser','Shift+Tab');await press('ArrowDown');}
   else await activate(page.locator('.academy-week-nav li').nth(1).getByRole('button'),'module two','Shift+Tab');
   await page.waitForFunction(()=>document.querySelector('.academy-mobile-week select')?.value==='foundations-02');
   if(width===375){await tabTo(page.getByRole('combobox',{name:copy('Choose module','选择单元'),exact:true}),'return module chooser','Shift+Tab');await press('ArrowUp');}
   else await activate(page.locator('.academy-week-nav li').first().getByRole('button'),'return module one','Shift+Tab');
   await page.waitForFunction(()=>document.querySelector('.academy-mobile-week select')?.value==='foundations-01');
   await tabTo(page.locator('.academy-reader-tabs [aria-selected=true]'),'learning stage tab');await press('End');await page.locator('.academy-notebook-label textarea').waitFor({state:'visible'});await tabTo(page.locator('.academy-notebook-label textarea'),'retained written work');
   assert.match(await page.locator('.academy-unit-footer').innerText(),en?/Written work pending/:/书面作业待完成/);
   await tabTo(presentation,'return course view','Shift+Tab');await press('ArrowUp');await route.waitFor();assert.equal(await route.getAttribute('data-route-step'),'4');assert.equal(await practice().locator('.exercise-evidence').getAttribute('data-independent'),'2');
   result.checks.push('native full-view select, free module two/one navigation, keyboard stage tabs and written notebook remain reachable; beginner independent progress survives return');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await page.evaluate(()=>window.__narrations),0);assert.deepEqual(await page.evaluate(()=>window.__riverEvents),[]);assert.equal(await page.evaluate(()=>localStorage.getItem('riverlab-final-table-v1')),null);
   result.narrations=0;result.customRiverEvents=[];result.passed=true;await page.screenshot({path:join(output,`${locale}-${width}.png`),fullPage:true});console.log(`${locale}/${width}: keyboard-only journey passed (${result.keys.length} keys)`);
  }catch(error){result.failure=String(error);await page.screenshot({path:join(output,`${locale}-${width}-failure.png`),fullPage:true});throw error;}finally{await context.close();await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));}
 }
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.mutations,[]);
}catch(error){report.failure=String(error);throw error;}finally{
 await browser.close();await new Promise(r=>server.httpServer.close(r));report.finishedAt=new Date().toISOString();await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));console.log(`Keyboard evidence: ${output}`);
}
