import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir,readdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';
import { act,current,defaults,PRACTICE_KEY,start,stateOf } from '../src/practice/session.ts';
import { ACADEMY_KEY } from '../src/tutorial/academy-progress.ts';
import { Random } from '../src/solver/game.ts';

let playwright;
try{playwright=createRequire(import.meta.url)('playwright');}catch{
 const cache=join(process.env.LOCALAPPDATA,'npm-cache','_npx');
 for(const directory of await readdir(cache)){try{playwright=createRequire(join(cache,directory,'package.json'))('playwright');break;}catch{}}
}
assert(playwright,'Playwright is required.');
let session=start({...defaults(),hero:3},new Random(17),41);
while(stateOf(current(session)).player>=0){const at=stateOf(current(session));session=act(session,at.callCost?'call':'check');}
const server=await preview({build:{outDir:process.argv.find(a=>a.startsWith('--dist='))?.slice(7)??'dist'},preview:{host:'127.0.0.1',port:0}});
const browser=await playwright.chromium.launch({headless:true,channel:'chrome'}),errors=[],mutations=[],checks=[];
try{
 for(const locale of ['en','zh-CN']){
  const context=await browser.newContext({viewport:{width:locale==='en'?1366:375,height:812},reducedMotion:'reduce'});
  await context.addInitScript(({key,value,locale})=>{localStorage.setItem(key,value);localStorage.setItem('riverlab-locale',locale);},{key:PRACTICE_KEY,value:JSON.stringify(session),locale});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',route=>{if(route.request().method()!=='GET')mutations.push(route.request().url());return route.abort('connectionrefused');});
  const en=locale==='en',copy=(a,b)=>en?a:b;
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('navigation',{name:copy('Application area','功能导航'),exact:true}).getByRole('button',{name:copy('Practice','决赛桌练习'),exact:true}).click();
  await page.getByRole('combobox',{name:copy('Review a decision','回看决策'),exact:true}).selectOption({value:'0'});
  const coaching=page.getByRole('region',{name:copy('Learn from this decision','从这次决策学习'),exact:true});
  assert.match(await coaching.innerText(),en?/UTG.*ICM prize equity/s:/UTG.*ICM 奖金权益/s);
  assert.match(await coaching.innerText(),en?/Strategy grade unavailable/:/策略评分暂不可用/);
  const before=await page.evaluate(key=>localStorage.getItem(key),PRACTICE_KEY);
  await coaching.getByRole('button',{name:new RegExp('^'+copy('Try guided practice','做一道引导练习'))}).click();
  const follow=page.getByRole('region',{name:copy('Practice follow-up','实战练习后续'),exact:true});
  await follow.waitFor();
  const practice=page.getByRole('region',{name:copy('Varied concept practice','概念练习'),exact:true});
  assert.equal(await practice.locator('[data-role="guided"]').getAttribute('aria-pressed'),'true');
  await page.waitForFunction(()=>document.querySelector('.academy-mobile-week select')?.value==='tournament-08');
  assert.equal(await page.locator('.academy-mobile-week select').inputValue(),'tournament-08');
  const progress=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),ACADEMY_KEY);
  assert.equal(progress.attempts.length,0);assert.deepEqual(progress.checkpoints,[]);
  await practice.getByRole('button',{name:copy('Choose unseen case','开始一道新题'),exact:true}).click();
  assert.match(await practice.locator('.exercise-case').getAttribute('data-exercise'),/^tournament-08-/);
  if(en)await page.locator('.academy-week-nav li').first().getByRole('button').click();
  else await page.getByRole('combobox',{name:'选择单元',exact:true}).selectOption({value:'tournament-01'});
  await follow.getByRole('button',{name:copy('Return to paused table','返回已暂停的牌桌'),exact:true}).click();
  assert.equal(await page.getByRole('combobox',{name:copy('Review a decision','回看决策'),exact:true}).inputValue(),'0');
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),PRACTICE_KEY),before);
  assert.match(await page.locator('.practice-table').getAttribute('class'),/motion-paused/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await coaching.getByRole('button',{name:new RegExp('^'+copy('Try guided practice','做一道引导练习'))}).click();
  await page.waitForFunction(()=>document.querySelector('.academy-mobile-week select')?.value==='tournament-08');
  assert.equal(await page.locator('.academy-mobile-week select').inputValue(),'tournament-08');
  await follow.getByRole('button',{name:copy('Return to paused table','返回已暂停的牌桌'),exact:true}).click();
  checks.push(`${locale}: offline completed human decision → rules explanation → relevant guided exercise → same paused table; no invented attempt or grade; reflow`);
  await context.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
 await mkdir('output/fresh-user-repairs/ticket11',{recursive:true});
 await writeFile('output/fresh-user-repairs/ticket11/headless.json',JSON.stringify({production:true,checks,errors,mutations},null,2));
 console.log(JSON.stringify({checks,errors,mutations}));
}finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
