// Run in the separate pkr-all-motion Playwright CLI profile, never a user browser.
async (page) => {
 const passed=[],errors=[],mutations=[];
 const assert=(ok,label)=>{if(!ok)throw Error(label);passed.push(label);};
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD'].includes(r.method()))mutations.push(r.url());});
 await page.evaluate(()=>{localStorage.removeItem('riverlab-academy-progress-v2');localStorage.removeItem('riverlab-academy-progress-v1');localStorage.setItem('riverlab-locale','en');});await page.reload();
 await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:1440,height:1000});
 await page.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();
 const region=()=>page.getByRole('region',{name:'Interactive lesson animation',exact:true});
 const end=async()=>{const r=region().getByRole('slider',{name:'Animation progress',exact:true});await r.fill(await r.getAttribute('max'));};
 const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
 const tracks=['foundations','mathematics','tournament','solver-study'];
 for(let course=0;course<4;course++){
  if(course)await page.getByRole('button',{name:'Course catalog',exact:true}).click();
  await page.locator('.academy-course-card').nth(course).getByRole('button').click();await page.getByRole('button',{name:/Enter course/}).click();
  for(let week=1;week<=16;week++){
   await page.locator('.academy-week-nav').getByRole('button').nth(week-1).click();
   const id=`${tracks[course]}-${week}`;
   assert(await region().getAttribute('data-week')===String(week),`${id}: lesson-specific player exists`);
   assert(await region().getAttribute('data-step')==='0'&&await region().getAttribute('data-playing')==='false',`${id}: opens paused at start`);
   await region().getByRole('button',{name:'Next step',exact:true}).click();
   assert(await region().getAttribute('data-step')==='1',`${id}: manual step works`);
   if(course){
    await region().getByRole('button',{name:'Next step',exact:true}).click();
    if(await region().locator('.model-evidence-table').count())assert(await region().locator('td[data-computed=true]').allTextContents().then(c=>c.length>0&&c.every(v=>v!=='…')),`${id}: table reveals derived cells`);
    else if(await region().locator('.model-action-tree').count())assert(await region().locator('.model-action-tree').innerText().then(s=>!s.includes('…')),`${id}: tree reveals weighted branches`);
    else assert(await region().locator('.model-flow-token').evaluate(el=>el.getAnimations().some(a=>a.playState==='running')),`${id}: actual flow animation runs`);
   }
   await end();assert(await region().getByRole('button',{name:'Next step',exact:true}).isDisabled(),`${id}: ends at defined final state`);
   if(course){
    const before=(await region().locator('.course-model-diagram, .motion-caption').allTextContents()).join('\n');
    const parameter=region().locator('.motion-parameters input, .motion-parameters select').first();
    if(await parameter.evaluate(el=>el.tagName)==='SELECT'){
     const current=await parameter.inputValue(),options=await parameter.locator('option').evaluateAll(els=>els.map(el=>el.value));
     await parameter.selectOption(options.find(v=>v!==current));
    }else{const current=await parameter.inputValue(),min=await parameter.getAttribute('min'),max=await parameter.getAttribute('max');await parameter.fill(current===min?max:min);}
    assert(await region().getAttribute('data-step')==='0',`${id}: input change pauses and rewinds`);
    await end();assert((await region().locator('.course-model-diagram, .motion-caption').allTextContents()).join('\n')!==before,`${id}: parameter changes model or audit result`);
   }
   await region().getByRole('button',{name:'Reset animation',exact:true}).click();assert(await region().getAttribute('data-step')==='0',`${id}: reset works`);
   assert(await fits(),`${id}: desktop fits`);
  }
 }
 // Every course has both Chinese and narrow-screen coverage, including all 64 final states.
 await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();await page.setViewportSize({width:375,height:812});
 for(let course=0;course<4;course++){
  await page.getByRole('button',{name:'课程目录',exact:true}).click();await page.locator('.academy-course-card').nth(course).getByRole('button').click();await page.getByRole('button',{name:/进入课程/}).click();
  for(let week=1;week<=16;week++){
   await page.getByRole('combobox',{name:'选择单元',exact:true}).selectOption(`${tracks[course]}-${String(week).padStart(2,'0')}`);
   const r=page.getByRole('region',{name:'本课交互动画',exact:true});const slider=r.getByRole('slider',{name:'动画进度',exact:true});await slider.fill(await slider.getAttribute('max'));
   assert(await fits(),`${tracks[course]}-${week}: Chinese 375px fits`);
   assert(await r.getByRole('button',{name:'播放动画',exact:true}).isVisible(),`${tracks[course]}-${week}: Chinese controls visible`);
   if((course===1&&week===6)||(course===2&&week===8)||(course===3&&week===5)){await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(700);await page.screenshot({path:`output/playwright/${tracks[course]}-${week}-mobile-zh.png`,fullPage:true});}
  }
 }
 const r=page.getByRole('region',{name:'本课交互动画',exact:true});
 await r.getByRole('button',{name:'重置动画',exact:true}).click();await r.getByRole('combobox',{name:'播放速度',exact:true}).selectOption('650');await r.getByRole('button',{name:'播放动画',exact:true}).click();
 await page.waitForFunction(()=>Number(document.querySelector('.lesson-animation').dataset.step)>=1);
 await r.getByRole('button',{name:'暂停动画',exact:true}).click();const paused=await r.getAttribute('data-step');await page.waitForTimeout(800);assert(await r.getAttribute('data-step')===paused,'shared player: pause stops timer');
 await r.getByRole('button',{name:'播放动画',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.lesson-animation').dataset.playing==='false');assert(await r.getAttribute('data-step')==='3','shared player: automatic playback stops at final frame');
 await r.getByRole('button',{name:'播放动画',exact:true}).click();await page.getByRole('navigation',{name:'功能导航',exact:true}).getByRole('button',{name:'分析工作台',exact:true}).click();
 const hidden=await page.locator('.lesson-animation').getAttribute('data-step');await page.waitForTimeout(800);assert(await page.locator('.lesson-animation').getAttribute('data-step')===hidden,'shared player: leaving Learn pauses hidden timer');
 await page.getByRole('navigation',{name:'功能导航',exact:true}).getByRole('button',{name:'学习',exact:true}).click();
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>[...document.querySelectorAll('.lesson-animation button')].some(button=>button.textContent.includes('播放动画')&&button.disabled));assert(await r.getByRole('button',{name:'播放动画',exact:true}).isDisabled(),'shared player: reduced motion disables autoplay');await r.getByRole('button',{name:'下一步',exact:true}).click();assert(await r.evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length)===0,'shared player: reduced motion suppresses movement, retains stepping');
 const record=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-academy-progress-v2')));
 assert(record.checkpoints.length===0&&record.reviewed.length===0,'all 64 demonstrations leave assessment completion untouched');assert(errors.length===0,'no browser runtime errors');assert(mutations.length===0,'no backend writes or solver submissions');
 return {checks:passed.length,passed,errors,backendMutations:mutations};
}
