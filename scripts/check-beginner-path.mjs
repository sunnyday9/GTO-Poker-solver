// Isolated pkr-beginner-04 profile only. No owner data or solver jobs.
async page=>{
 const passed=[],errors=[],mutations=[],key='riverlab-academy-progress-v2',assert=(ok,label)=>{if(!ok)throw Error(label);passed.push(label);};
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD'].includes(r.method()))mutations.push(r.url());});
 const fixtures=await(await page.request.get('http://127.0.0.1:5173/output/playwright/learning-case-fixtures.json')).json();
 await page.evaluate(()=>{for(const key of ['riverlab-academy-progress-v1','riverlab-academy-progress-v2','riverlab-academy-progress-v2-previous'])localStorage.removeItem(key);localStorage.setItem('riverlab-locale','en');});await page.reload();await page.setViewportSize({width:1440,height:1000});
 await page.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();
 await page.getByRole('button',{name:'Start with poker rules',exact:true}).focus();await page.keyboard.press('Enter');
 const route=()=>page.getByRole('region',{name:'Supported beginner route',exact:true});
 assert(await route().getAttribute('data-beginner-unit')==='foundations-01','start-from-zero opens module1 directly');
 assert(await page.getByRole('region',{name:'Complete hand ranking ladder',exact:true}).locator('li').count()===9,'all nine categories visible initially');
 assert(await page.getByRole('region',{name:'Complete hand ranking ladder',exact:true}).locator('.photo-card').count()===45,'ladder supplies 45 card pictures');
 await route().getByRole('button',{name:'2. Watch & explain',exact:true}).click();await route().getByText('One complete hand with revealed streets',{exact:true}).click();
 const hand=page.getByRole('region',{name:'One complete guided hand',exact:true});
 assert(await hand.getAttribute('data-hand-step')==='0','guided full hand begins before future streets');assert(await hand.getByRole('img',{name:'Not dealt yet',exact:true}).count()===7,'future board and opponent cards covered');
 for(let i=1;i<=4;i++){await hand.getByRole('button',{name:'Next street',exact:true}).click();assert(await hand.getAttribute('data-hand-step')===String(i),'manual full hand step'+i);}
 assert(await hand.innerText().then(s=>s.includes('net+350')),'full-hand award and net profit distinguished');
 await hand.getByRole('button',{name:'Previous street',exact:true}).click();assert(await hand.getByRole('img',{name:'Not dealt yet',exact:true}).count()===3,'rewind covers the future river and opponent cards again');
 await route().getByRole('button',{name:'1. Recognize',exact:true}).click();await route().getByRole('radio').first().check();await route().getByRole('button',{name:'Check recognition',exact:true}).click();assert(await route().getByRole('status').innerText().then(s=>s.includes('supported interpretation')),'recognition gives explanatory feedback');
 let state=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert(!state.checkpoints.length&&!state.attempts.length,'recognition does not manufacture independent evidence');
 const practice=()=>page.getByRole('region',{name:'Varied concept practice',exact:true});
 const fill=async()=>{const id=await practice().locator('.exercise-case').getAttribute('data-exercise'),e=fixtures.find(e=>e.id===id);if(e.kind==='choice')await practice().locator('input[value="'+e.answer+'"]').check();else if(e.kind==='cards'){for(const c of e.answer)await practice().locator('.exercise-card-choices label').filter({has:page.locator('span',{hasText:new RegExp('^'+c+'$')})}).getByRole('checkbox').check();}else for(const f of (e.kind==='numeric'?[e.field]:e.fields))await practice().getByRole('textbox',{name:f.label.en,exact:true}).fill(e.kind==='numeric'?e.answer.value:e.answer[f.id].value);await practice().getByRole('button',{name:'Submit prediction',exact:true}).click();assert(await practice().getByRole('status').innerText().then(s=>s.includes('Correct for this case.')),id+': submitted correct');};
 for(let week=1;week<=16;week++){
  await page.locator('.academy-week-nav').getByRole('button').nth(week-1).click();
  assert(await route().getAttribute('data-beginner-unit')==='foundations-'+String(week).padStart(2,'0'),'module'+week+': prerequisite route');
  await route().getByRole('button',{name:'3. Complete a step',exact:true}).click();assert(await route().innerText().then(s=>s.includes('____')),'module'+week+': partial worked problem supplied');
  await route().getByRole('button',{name:'4. Try independently',exact:true}).click();await route().getByRole('button',{name:'Open independent problem',exact:true}).click();assert(await practice().getByRole('button',{name:/^Independent check/}).getAttribute('aria-pressed')==='true','module'+week+': independent mode selected');
  await practice().getByRole('button',{name:'Choose unseen case',exact:true}).click();await fill();
  await route().getByRole('button',{name:'5. Change the context',exact:true}).click();await route().getByRole('button',{name:'Open changed-context problem',exact:true}).click();assert(await practice().getByRole('button',{name:/^Changed-context transfer/}).getAttribute('aria-pressed')==='true','module'+week+': transfer mode selected');await practice().getByRole('button',{name:'Choose unseen case',exact:true}).click();await fill();
 }
 state=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert(state.attempts.length===32&&state.attempts.filter(a=>a.role==='transfer').length===16,'separate independent and transfer attempts in all16 modules');assert(state.attempts.every(a=>a.grade.correct),'all32 submitted answers correct');
 await page.getByRole('button',{name:'Course catalog',exact:true}).click();await page.locator('.academy-course-card').nth(3).getByRole('button').click();await page.getByRole('button',{name:/Enter course/}).click();assert(await page.locator('.academy-unit > header').innerText().then(s=>s.includes('PKR 401')),'advanced course remains directly accessible');
 await page.getByRole('button',{name:'Course catalog',exact:true}).click();await page.getByRole('button',{name:'Start with poker rules',exact:true}).click();state=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert(state.activeCourse==='foundations'&&state.positions['solver-study']==='solver-study-01','return from advanced course preserves both course positions');
 await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});
 for(let week=1;week<=16;week++){await page.getByRole('combobox',{name:'选择单元',exact:true}).selectOption('foundations-'+String(week).padStart(2,'0'));const route=page.getByRole('region',{name:'新手渐进路线',exact:true});assert(await route.isVisible(),'module'+week+': Chinese support route');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'module'+week+': Chinese375 reflow');}
 await page.getByRole('combobox',{name:'选择单元',exact:true}).selectOption('foundations-01');await page.getByRole('region',{name:'完整牌型阶梯',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:'output/playwright/beginner-ladder-mobile-zh.png'});
 assert(errors.length===0,'no runtime errors');assert(mutations.length===0,'no backend/solver mutations');return{checks:passed.length,passed,errors,backendMutations:mutations};
}
