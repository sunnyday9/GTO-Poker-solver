import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';
import { emptyAcademy } from '../src/tutorial/academy-progress.ts';
import { beginExercise, updateExerciseDraft } from '../src/tutorial/learning-records.ts';
import { exercisesForUnit, answerKey } from '../src/tutorial/pilot-exercises.ts';
import { exportWorkbook, parseWorkbook } from '../src/tutorial/workbook.ts';

// Fictional fixture, isolated browser profile, production assets, no audio or solver requests.
let playwright;
try {playwright=createRequire(import.meta.url)('playwright');}catch {
 for(const directory of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))){
  try {playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',directory,'package.json'))('playwright');break;}catch {}
 }
}
assert(playwright,'An installed Playwright runtime is required.');
const artifactDir='output/fresh-user-repairs/ticket02';await mkdir(artifactDir,{recursive:true});
const outDir=process.argv.find(arg=>arg.startsWith('--dist='))?.slice(7)??`${artifactDir}/dist`;
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:0}});
const browser=await playwright.chromium.launch({headless:true,channel:'chrome'});
const context=await browser.newContext(),page=await context.newPage(),checks=[],errors=[],mutations=[];
context.setDefaultTimeout(10000);
context.on('page',p=>{p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD'].includes(r.method()))mutations.push(r.url());});});
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD'].includes(r.method()))mutations.push(r.url());});
const key='riverlab-academy-progress-v2',exercise=exercisesForUnit('foundations-11').find(e=>e.kind==='numeric'&&e.role==='assessment');
assert(exercise?.kind==='numeric');
function fixture(id,value){
 const initial=emptyAcademy();initial.positions.foundations='foundations-11';
 const opened=beginExercise(initial,exercise,id,10,7,'course:concept:foundations-11');
 return updateExerciseDraft(opened.state,opened.session,{value,unit:'percent'},75);
}
const local=fixture('local-opening','12.5'),incoming=fixture('remote-opening','27.5');
const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const region=p=>p.getByRole('region',{name:'Varied concept practice',exact:true});
async function learn(p){await p.goto(server.resolvedUrls.local[0]);await p.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();}
async function classroom(p){await p.getByRole('button',{name:/^Resume saved module/}).click();await p.getByRole('tab',{name:'3. Submit & review',exact:true}).click();}
async function resume(p){await region(p).getByRole('button',{name:/^Resume unfinished case/}).click();}
async function importPreview(p){await p.locator('.academy-portability summary').click();await p.getByLabel('Choose academy workbook JSON',{exact:true}).setInputFiles({name:'fictional-workbook.json',mimeType:'application/json',buffer:Buffer.from(exportWorkbook(incoming,100))});await p.getByRole('heading',{name:'Review the merge before restoring',exact:true}).waitFor();}
try {
 // This regression targets the retained full presentation; the primary route has its own journey.
await context.addInitScript(()=>{if(location.protocol==='http:')localStorage.setItem('riverlab-lesson-presentation-v1',JSON.stringify({mode:'full',routes:{}}));});
await context.addInitScript(({key,local})=>{if(location.protocol!=='http:')return;localStorage.setItem('riverlab-locale','en');if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(local));localStorage.setItem('riverlab-tutorial-progress-v1','primer-sentinel');},{key,local});
 await learn(page);await classroom(page);await resume(page);
 assert.equal(await region(page).getByRole('textbox',{name:exercise.field.label.en,exact:true}).inputValue(),'12.5');
 const stale=await context.newPage();await learn(stale);await classroom(stale);await resume(stale);
 // Refresh this tab's snapshot after the second tab's legitimate navigation saves.
 await learn(page);await classroom(page);await resume(page);
 await importPreview(page);
 assert.match(await page.locator('.workbook-import-preview').innerText(),/1 activities with conflicting exercise drafts/);
 const selection=page.getByRole('checkbox',{name:'Resume incoming conflicting exercise drafts; preserve current responses in the workbook.',exact:true});
 assert.equal(await selection.isChecked(),false);
 await selection.check();await page.getByRole('button',{name:'Confirm workbook restore',exact:true}).click();
 await page.getByText('Workbook restored. Imported history is not a new independent pass.',{exact:true}).waitFor();
 const restored=await state();assert.equal(Object.keys(restored.sessions).length,2);assert.ok(restored.storageRevision>local.storageRevision||restored.storageRevision>0);
 const restoredBytes=await page.evaluate(key=>localStorage.getItem(key),key);
 await region(stale).getByRole('textbox',{name:exercise.field.label.en,exact:true}).fill('99');
 await stale.getByText('Course progress could not be restored or saved. Keep learning here, and export your workbook before leaving.',{exact:true}).waitFor();
 await region(stale).getByRole('button',{name:'Submit prediction',exact:true}).click();
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),restoredBytes);
 checks.push('explicit incoming draft choice retains both responses; stale open tab typing/submission cannot overwrite restored bytes');
 await classroom(page);await resume(page);
 assert.equal(await region(page).getByRole('textbox',{name:exercise.field.label.en,exact:true}).inputValue(),'27.5');
 assert.equal(await region(page).getByRole('combobox',{name:`${exercise.field.label.en} unit`,exact:true}).inputValue(),'percent');
 assert.match(await region(page).locator('.exercise-case-meta').innerText(),/Previously exposed: practice/);
 if(!await page.getByRole('button',{name:'Download JSON backup',exact:true}).isVisible())await page.locator('.academy-portability summary').click();
 const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download JSON backup',exact:true}).click()]);
 await file.saveAs(`${artifactDir}/downloaded-workbook.json`);
 const exported=parseWorkbook(await readFile(`${artifactDir}/downloaded-workbook.json`,'utf8'));
 assert.equal(Object.keys(exported.sessions).length,2);assert.ok(Object.values(exported.sessions).some(s=>s.source.kind==='imported'&&s.response.value==='27.5'));
 checks.push('chosen draft resumes with units and imported-practice label; real download retains both original and imported session/version/provenance');
 const correct=answerKey(exercise);await region(page).getByRole('textbox',{name:exercise.field.label.en,exact:true}).fill(correct.value);
 await region(page).getByRole('combobox',{name:`${exercise.field.label.en} unit`,exact:true}).selectOption(correct.unit);
 await region(page).getByRole('button',{name:'Submit prediction',exact:true}).click();
 assert.equal((await state()).attempts.length,1);assert.equal((await state()).attempts[0].source.kind,'imported');
 assert.equal(await region(page).locator('.exercise-evidence').getAttribute('data-independent'),'0');
 await learn(page);await classroom(page);assert.equal((await state()).attempts.length,1);
 checks.push('imported submission persists exactly once after reload with zero independent credit');
 await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();
 await page.locator('.academy-portability summary').click();
 await page.getByLabel('选择课程学习记录 JSON',{exact:true}).setInputFiles({name:'fictional-workbook.json',mimeType:'application/json',buffer:Buffer.from(exportWorkbook(incoming,100))});
 await page.getByRole('heading',{name:'恢复前检查合并内容',exact:true}).waitFor();
 assert.match(await page.locator('.workbook-import-preview').innerText(),/两份回答均保留/);
 checks.push('Chinese merge preview explains retained responses');
 assert.equal(await page.evaluate(()=>localStorage.getItem('riverlab-tutorial-progress-v1')),'primer-sentinel');
 assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
 await writeFile(`${artifactDir}/browser.json`,JSON.stringify({production:true,headless:true,checks,errors,mutations},null,2));
 console.log(JSON.stringify({checks:checks.length,errors,mutations}));
}catch(error){await writeFile(`${artifactDir}/browser-failure.txt`,`${String(error)}\n${await page.locator('body').innerText()}`);throw error;}
finally {await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
