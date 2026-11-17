import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';
import { exerciseById } from '../src/tutorial/pilot-exercises.ts';

// Run after npm run build: node --import tsx scripts/check-exercise-resume.mjs
// This owns a fresh, headless browser context; it never uses a personal profile.
let playwright;
try { playwright=createRequire(import.meta.url)('playwright'); }
catch {
 for(const directory of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))){
  try { playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',directory,'package.json'))('playwright');break; }catch {}
 }
}
assert(playwright,'An installed Playwright runtime is required.');
const outDir=process.argv.find(arg=>arg.startsWith('--dist='))?.slice(7)??'dist';
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:0}});
const browser=await playwright.chromium.launch({headless:true,channel:'chrome'});
const context=await browser.newContext({acceptDownloads:true}),page=await context.newPage(),checks=[],errors=[];
page.on('pageerror',error=>errors.push(error.message));
// This regression targets the retained full presentation; the primary route has its own journey.
await context.addInitScript(()=>{if(location.protocol==='http:')localStorage.setItem('riverlab-lesson-presentation-v1',JSON.stringify({mode:'full',routes:{}}));});
await context.addInitScript(()=>localStorage.setItem('riverlab-locale','en'));
const key='riverlab-academy-progress-v2';
const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const region=()=>page.getByRole('region',{name:'Varied concept practice',exact:true});
async function openUnit(id,target=page){
 if(!await target.locator('.academy-week-nav').isVisible()){
  await target.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();
  await target.getByRole('button',{name:/^Resume saved module/}).click();
 }
 await target.locator('.academy-week-nav li button').nth(Number(id.slice(-2))-1).click();
 await target.getByRole('tab',{name:'3. Submit & review',exact:true}).click();
}
async function choose(){await region().getByRole('button',{name:/^Independent check/}).click();await region().getByRole('button',{name:'Choose unseen case',exact:true}).click();return exerciseById(await region().locator('.exercise-case').getAttribute('data-exercise'));}
const resumeButton=(target,id)=>target.getByRole('region',{name:'Varied concept practice',exact:true}).getByRole('button',{name:/^Resume unfinished case/}).filter({hasText:exerciseById(id).prompt.en.slice(0,60)});
async function resume(id){await resumeButton(page,id).click();}
const cardName=value=>`${value[0]==='T'?'10':value[0]} of ${{s:'spades',h:'hearts',d:'diamonds',c:'clubs'}[value[1]]}`;
try {
 await page.goto(server.resolvedUrls.local[0]);
 await openUnit('foundations-02');
 const cards=await choose();assert.equal(cards.kind,'cards');
 await region().getByRole('checkbox',{name:cardName(cards.expected[0]),exact:true}).check();
 await region().getByRole('combobox',{name:'Confidence (optional)',exact:true}).selectOption('75');
 const opened=Object.values((await state()).sessions).find(s=>s.exerciseId===cards.id);
 await page.reload();await openUnit('foundations-02');await resume(cards.id);
 assert.equal(await region().getByRole('checkbox',{name:cardName(cards.expected[0]),exact:true}).isChecked(),true);
 assert.equal(await region().getByRole('combobox',{name:'Confidence (optional)',exact:true}).inputValue(),'75');
 const resumed=(await state()).sessions[opened.id];assert.equal(resumed.id,opened.id);assert.equal(resumed.startedAt,opened.startedAt);assert.equal(resumed.seed,opened.seed);assert.equal(resumed.exposedBefore,false);
 assert.equal((await state()).exposures[opened.key].seen,1);
 for(const card of cards.expected)await region().getByRole('checkbox',{name:cardName(card),exact:true}).check();
 await region().getByRole('button',{name:'Submit prediction',exact:true}).dblclick();
 assert.equal(await region().getByRole('button',{name:'Submit prediction',exact:true}).isDisabled(),true);
 let stored=await state();assert.equal(stored.attempts.filter(a=>a.source.origin===opened.id).length,1);assert.equal(stored.attempts.at(-1).exposedBefore,false);assert.equal(stored.attempts.at(-1).grade.correct,true);
 await page.reload();await openUnit('foundations-02');assert.equal(await resumeButton(page,cards.id).count(),0);
 assert.equal((await state()).attempts.filter(a=>a.source.origin===opened.id).length,1);
 checks.push('partial card draft, confidence, first-opening identity and independent eligibility survive refresh; one completed attempt survives reload');

 await openUnit('foundations-11');const numeric=await choose();assert.equal(numeric.kind,'numeric');
 await region().getByRole('textbox',{name:numeric.field.label.en,exact:true}).fill('1/');
 await region().getByRole('combobox',{name:`${numeric.field.label.en} unit`,exact:true}).selectOption('percent');
 await region().getByRole('button',{name:'Conceptual hint',exact:true}).click();
 await page.reload();await openUnit('foundations-11');await resume(numeric.id);
 assert.equal(await region().getByRole('textbox',{name:numeric.field.label.en,exact:true}).inputValue(),'1/');
 assert.equal(await region().getByRole('combobox',{name:`${numeric.field.label.en} unit`,exact:true}).inputValue(),'percent');
 assert.equal(await region().getByRole('button',{name:'Procedural hint',exact:true}).isVisible(),true);
 await region().getByRole('textbox',{name:numeric.field.label.en,exact:true}).fill(String(numeric.field.expected*100));
 await region().getByRole('button',{name:'Submit prediction',exact:true}).click();
 stored=await state();assert.equal(stored.attempts.at(-1).hints,1);assert.equal(stored.attempts.at(-1).grade.correct,true);assert.equal(await region().locator('.exercise-evidence').getAttribute('data-independent'),'0');
 checks.push('partial numeric text and percent unit survive assisted refresh; resumed hint history excludes independent credit');

 // The visual and concept surfaces intentionally reuse the same guided exercise.
 await region().getByRole('button',{name:/^Guided practice/}).click();
 await region().getByRole('button',{name:'Choose unseen case',exact:true}).click();
 const shared=exerciseById(await region().locator('.exercise-case').getAttribute('data-exercise'));
 assert.equal(shared.kind,'numeric');
 await region().getByRole('textbox',{name:shared.field.label.en,exact:true}).fill('12.');
 const conceptOpening=Object.values((await state()).sessions).find(s=>s.exerciseId===shared.id&&s.activityId==='course:concept:foundations-11');
 const pilot=page.locator('.pilot-prediction');await pilot.locator('summary').click();
 const situation=pilot.getByRole('combobox',{name:'Supplied input situation',exact:true});
 const visualOption=await situation.locator('option').evaluateAll((options,id)=>options.find(option=>option.textContent.endsWith(id)).value,shared.id);
 await situation.selectOption(visualOption);
 const visual=pilot.getByRole('region',{name:'Visual prediction practice',exact:true});
 await visual.getByRole('button',{name:'Choose unseen case',exact:true}).click();
 await visual.getByRole('button',{name:'Repeat as practice',exact:true}).click();
 await visual.getByRole('textbox',{name:shared.field.label.en,exact:true}).fill('1/');
 await visual.getByRole('button',{name:'Conceptual hint',exact:true}).click();
 await visual.getByRole('button',{name:'Inspect final state now',exact:true}).click();
 assert.equal(await region().getByRole('textbox',{name:shared.field.label.en,exact:true}).inputValue(),'12.');
 assert.equal(await region().getByRole('textbox',{name:shared.field.label.en,exact:true}).isEnabled(),true);
 await region().getByRole('textbox',{name:shared.field.label.en,exact:true}).fill('13.');
 await openUnit('foundations-01');await openUnit('foundations-11');await resume(shared.id);
 assert.equal(await region().getByRole('textbox',{name:shared.field.label.en,exact:true}).inputValue(),'13.');
 await page.reload();await openUnit('foundations-11');await resume(shared.id);
 const restoredShared=await state();assert.equal(restoredShared.sessions[conceptOpening.id].response.value,'13.');
 assert.equal(await region().getByRole('textbox',{name:shared.field.label.en,exact:true}).isEnabled(),true);
 const visualOpening=Object.values(restoredShared.sessions).find(s=>s.exerciseId===shared.id&&s.activityId.startsWith('course:visual:'));
 assert.equal(visualOpening.response.value,'1/');assert.equal(restoredShared.exposures[conceptOpening.key].hints,1);assert.equal(restoredShared.exposures[conceptOpening.key].revealed,true);
 await region().getByRole('textbox',{name:shared.field.label.en,exact:true}).fill(String(shared.field.expected));
 await region().getByRole('button',{name:'Submit prediction',exact:true}).click();
 assert.equal((await state()).attempts.at(-1).hints,1);assert.equal((await state()).attempts.at(-1).revealed,true);
 checks.push('the same exercise keeps separate concept and visual drafts; visual help and reveal survive concept resume, module navigation and refresh without disabling its draft');

 await openUnit('foundations-06');const table=await choose();assert.equal(table.kind,'table');
 await region().getByRole('textbox',{name:table.fields[0].label.en,exact:true}).fill('12.');
 await openUnit('foundations-01');const choice=await choose();assert.equal(choice.kind,'choice');
 await region().getByRole('radio',{name:choice.options.find(o=>o.id===choice.correct).label.en,exact:true}).check();
 await openUnit('foundations-06');await resume(table.id);assert.equal(await region().getByRole('textbox',{name:table.fields[0].label.en,exact:true}).inputValue(),'12.');
 await openUnit('foundations-01');await resume(choice.id);assert.equal(await region().getByRole('radio',{name:choice.options.find(o=>o.id===choice.correct).label.en,exact:true}).isChecked(),true);
 checks.push('table partial answers and selected options remain in separate drafts through free module navigation');

 const stale=await context.newPage();await stale.goto(server.resolvedUrls.local[0]);await openUnit('foundations-01',stale);
 await page.reload();await openUnit('foundations-01');await resume(choice.id);
 const original=(await state()).storageRevision;
 await region().getByRole('combobox',{name:'Confidence (optional)',exact:true}).selectOption('50');
 const committed=await page.evaluate(key=>localStorage.getItem(key),key);
 await resumeButton(stale,choice.id).click();
 await stale.getByRole('region',{name:'Varied concept practice',exact:true}).getByRole('combobox',{name:'Confidence (optional)',exact:true}).selectOption('100');
 assert.equal(await stale.getByText('Course progress could not be restored or saved. Keep learning here, and export your workbook before leaving.',{exact:true}).isVisible(),true);
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),committed);assert.ok((await state()).storageRevision>original);
 await stale.close();checks.push('a stale second tab receives an unsaved warning and cannot overwrite the newer durable draft');

 const beforeQuota=await page.evaluate(key=>localStorage.getItem(key),key);
 await page.evaluate(key=>{const native=Storage.prototype.setItem;Storage.prototype.setItem=function(name,value){if(name===key||name===key+'-previous')throw new DOMException('Quota exceeded','QuotaExceededError');return native.call(this,name,value);};},key);
 await region().getByRole('combobox',{name:'Confidence (optional)',exact:true}).selectOption('100');
 assert.equal(await page.getByText('Course progress could not be restored or saved. Keep learning here, and export your workbook before leaving.',{exact:true}).isVisible(),true);
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),beforeQuota);
 const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'Export workbook',exact:true}).click();assert.ok(await (await downloaded).path());
 checks.push('quota failure retains durable bytes, shows unsaved warning and keeps workbook export available');
 assert.deepEqual(errors,[]);
 await mkdir('output/fresh-user-repairs/ticket01',{recursive:true});
 const evidence=process.argv.find(arg=>arg.startsWith('--evidence='))?.slice(11)??'browser.json';
 await writeFile(join('output/fresh-user-repairs/ticket01',evidence),JSON.stringify({production:true,headless:true,checks,errors},null,2));
 console.log(JSON.stringify({checks:checks.length,errors}));
} finally {await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
