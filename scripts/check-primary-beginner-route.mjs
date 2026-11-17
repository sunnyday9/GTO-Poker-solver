import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir,readdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';
import { exerciseById } from '../src/tutorial/pilot-exercises.ts';
import { ACADEMY_KEY } from '../src/tutorial/academy-progress.ts';
let playwright;
try{playwright=createRequire(import.meta.url)('playwright');}catch{
 for(const dir of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))){try{playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',dir,'package.json'))('playwright');break;}catch{}}
}
assert(playwright,'Playwright is required.');
const server=await preview({build:{outDir:process.argv.find(a=>a.startsWith('--dist='))?.slice(7)??'dist'},preview:{host:'127.0.0.1',port:0}});
const browser=await playwright.chromium.launch({headless:true,channel:'chrome'}),errors=[],mutations=[],checks=[];
try{
 for(const locale of ['en','zh-CN'])for(const width of [1366,375]){
  const en=locale==='en',copy=(a,b)=>en?a:b,context=await browser.newContext({viewport:{width,height:812},reducedMotion:'reduce'});
  await context.addInitScript(locale=>{localStorage.setItem('riverlab-locale',locale);window.__narrations=0;if(window.speechSynthesis)window.speechSynthesis.speak=()=>{window.__narrations++;};},locale);
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',route=>{if(route.request().method()!=='GET')mutations.push(route.request().url());return route.abort('connectionrefused');});
  const learn=()=>page.getByRole('navigation',{name:copy('Application area','功能导航'),exact:true}).getByRole('button',{name:copy('Learn','学习'),exact:true}).click();
  await page.goto(server.resolvedUrls.local[0]);await learn();
  await page.getByRole('button',{name:copy('Start with poker rules','从基础规则学起'),exact:true}).click();
  const route=page.getByRole('region',{name:copy('Your next learning step','下一步学习'),exact:true});
  assert.equal(await route.getAttribute('data-route-step'),'0');
  assert.equal(await route.getByRole('button').filter({hasText:copy('Check recognition','检查识别')}).count(),1);
  await route.getByRole('radio').first().focus();await page.keyboard.press('Space');
  await route.getByRole('button',{name:copy('Check recognition','检查识别'),exact:true}).click();
  await route.getByRole('button',{name:copy('Continue to explanation','继续看讲解'),exact:true}).click();
  assert.match(await page.evaluate(()=>document.activeElement?.textContent),en?/Understand an example/:/理解例题/);
  await route.locator('summary').filter({hasText:copy('Manual demonstration','手动演示')}).click();
  const hand=route.locator('[data-hand-step]');assert.equal(await hand.getAttribute('data-hand-step'),'0');
  await hand.getByRole('button',{name:copy('Next street','下一步'),exact:true}).click();assert.equal(await hand.getAttribute('data-hand-step'),'1');
  await route.getByRole('button',{name:copy('Try a supported question','做一道引导题'),exact:true}).click();
  let practice=route.getByRole('region',{name:copy('Varied concept practice','概念练习'),exact:true});
  await practice.getByRole('button',{name:copy('Choose unseen case','开始一道新题'),exact:true}).click();
  let id=await practice.locator('.exercise-case').getAttribute('data-exercise'),exercise=exerciseById(id);assert.equal(exercise.kind,'choice');
  const answer=exercise.options.find(o=>o.id===exercise.correct).label[locale];
  await practice.getByRole('radio',{name:answer,exact:true}).check();
  const before=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),ACADEMY_KEY);
  await page.reload();await learn();
  await route.locator('.exercise-case').waitFor();
  assert.equal(await route.getAttribute('data-route-step'),'2');
  assert.equal(await practice.locator('.exercise-case').getAttribute('data-exercise'),id);
  assert(await practice.getByRole('radio',{name:answer,exact:true}).isChecked());
  const after=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),ACADEMY_KEY);
  assert.deepEqual(after.exposures,before.exposures);assert.equal(after.attempts.length,0);
  await practice.getByRole('button',{name:copy('Submit prediction','提交答案'),exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[data-route-step]')?.getAttribute('data-route-step')==='3');
  assert.match(await page.evaluate(()=>document.activeElement?.textContent),en?/Read your feedback/:/查看反馈/);
  await route.getByRole('button',{name:copy('Try an independent question','做一道独立测验题'),exact:true}).click();
  practice=route.getByRole('region',{name:copy('Varied concept practice','概念练习'),exact:true});
  for(let i=0;i<3;i++){
   await practice.getByRole('button',{name:copy('Choose unseen case','开始一道新题'),exact:true}).click();
   id=await practice.locator('.exercise-case').getAttribute('data-exercise');exercise=exerciseById(id);assert.equal(exercise.kind,'choice');
   if(i===0)await practice.getByRole('button',{name:copy('Conceptual hint','思路提示'),exact:true}).click();
   await practice.getByRole('radio',{name:exercise.options.find(o=>o.id===exercise.correct).label[locale],exact:true}).check();
   await practice.getByRole('button',{name:copy('Submit prediction','提交答案'),exact:true}).click();
   assert.equal(await practice.locator('.exercise-evidence').getAttribute('data-independent'),String(Math.max(0,i)));
  }
  await page.getByRole('combobox',{name:copy('Course view','课程呈现'),exact:true}).selectOption('full');
  assert(await page.getByRole('tab',{name:copy('3. Submit & review','3. 练习与自评'),exact:true}).isVisible());
  assert.match(await page.locator('.academy-unit-footer').innerText(),en?/Written work pending/:/书面作业待完成/);
  if(width===375)await page.getByRole('combobox',{name:copy('Choose module','选择单元'),exact:true}).selectOption({value:'foundations-02'});
  else await page.locator('.academy-week-nav li').nth(1).getByRole('button').click();
  assert.equal(await page.locator('.academy-mobile-week select').inputValue(),'foundations-02');
  await page.reload();await learn();
  await page.getByRole('button',{name:copy('Start with poker rules','从基础规则学起'),exact:true}).click();
  assert.equal(await page.getByRole('combobox',{name:copy('Course view','课程呈现'),exact:true}).inputValue(),'full');
  await page.getByRole('combobox',{name:copy('Course view','课程呈现'),exact:true}).selectOption('beginner');
  assert.equal(await route.getAttribute('data-route-step'),'4');
  assert.match(await route.innerText(),en?/two distinct unassisted cases/:/两道不同的新题/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await page.evaluate(()=>window.__narrations),0);
  checks.push(`${locale}/${width}: keyboard recognition → manual example → supported draft reload → focused feedback → assisted and two fresh independent checks; full navigation/writing retained; silent reduced motion`);
  await context.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
 await mkdir('output/fresh-user-repairs/ticket12',{recursive:true});await writeFile('output/fresh-user-repairs/ticket12/headless.json',JSON.stringify({production:true,checks,errors,mutations},null,2));console.log(JSON.stringify({checks,errors,mutations}));
}finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
