async page=>{
 let checks=0;const assert=(ok,msg)=>{if(!ok)throw Error(msg);checks++;};const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.reload();await page.getByRole('button',{name:'Practice',exact:true}).click();await page.locator('.practice-page').waitFor();
 // Controlled worker fixture verifies UI progression, not solver quality. Separate suite runs real CFR.
 await page.evaluate(()=>{window.__NativeWorker=window.Worker;window.__fixtureQueries=[];window.Worker=class{onmessage=null;onerror=null;cancelled=false;postMessage(q){window.__fixtureQueries.push(q);setTimeout(()=>{if(!this.cancelled)this.onmessage?.({data:{ok:true,identity:q.identity,action:q.model.recordedAction,record:{engine:'outcome-cfr-abstract-v1',objective:q.objective,episodes:1,passes:1,elapsedMs:1,fallback:1,rootVisits:1,quality:'unmeasured',distribution:[{id:q.model.recordedAction,frequency:1}]}}});},45);}terminate(){this.cancelled=true;}};});
 await page.getByRole('button',{name:'New session',exact:true}).click();await page.getByRole('combobox',{name:'Starting players',exact:true}).selectOption('9');await page.getByRole('combobox',{name:'Your seat',exact:true}).selectOption('3');
 await page.getByRole('combobox',{name:'AI objective',exact:true}).selectOption('icm');
 await page.getByRole('button',{name:'Replace session and deal',exact:true}).click();await page.getByText('Your decision. There is no time limit.',{exact:true}).waitFor();assert(await page.locator('.practice-seat').count()===9,'nine seats');
 // Keyboard wager, then calls/checks through all four streets.
 const amount=page.getByRole('spinbutton',{name:'Raise-to chips',exact:true});await amount.fill('100');await amount.press('Enter');let humanActions=1;
 for(let i=0;i<150;i++){
  if(await page.locator('.practice-result').isVisible())break;
  const advance=page.getByRole('button',{name:'Continue now',exact:true});if(await advance.isVisible()&&await advance.isEnabled()){await advance.click();continue;}
  const call=page.getByRole('button',{name:/^Call /}),check=page.getByRole('button',{name:'Check',exact:true});
  if(await call.isVisible()&&await call.isEnabled()){await call.click();humanActions++;}else if(await check.isVisible()&&await check.isEnabled()){await check.click();humanActions++;}else await page.waitForTimeout(45);
 }
 await page.locator('.practice-result').waitFor();const original=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-final-table-v1')));assert(new Set(original.hands[0].moves.map(m=>m.street)).size===4,'four streets through real UI');assert(original.stacks.reduce((a,b)=>a+b,0)===18000,'nine seat conservation');
 await page.getByRole('combobox',{name:'Review a decision',exact:true}).selectOption('0');assert(await page.locator('.practice-decision-review .photo-card').count()===2,'preflop review hides runout');
 await page.getByRole('button',{name:'Reveal cards for review',exact:true}).click();assert(await page.locator('.practice-seat .photo-card[aria-label="Face-down card"]').count()===0,'explicit post-hand reveal');
 assert(await page.getByRole('button',{name:'Deal next hand',exact:true}).isVisible(),'next hand exists');await page.getByRole('button',{name:'Deal next hand',exact:true}).click();await page.getByRole('button',{name:'Pause',exact:true}).click();
 const count=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-final-table-v1')).hands.at(-1).moves.length);await page.waitForTimeout(200);assert(count===await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-final-table-v1')).hands.at(-1).moves.length),'cancelled worker does not advance hand');
 const second=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-final-table-v1')));assert(second.hands.length===2,'continued second hand');assert(second.button===1,'button moved');
 await page.reload();await page.getByRole('button',{name:'Practice',exact:true}).click();await page.locator('.practice-table').waitFor();assert((await page.locator('.practice-status').innerText()).includes('Paused'),'reload paused');assert(await page.getByRole('button',{name:'Resume',exact:true}).isEnabled(),'resume available');
 await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();assert(await page.getByRole('heading',{name:'坐上决赛桌。',exact:true}).isVisible(),'Chinese heading');assert((await page.locator('.practice-toolbar').first().innerText()).includes('奖金权益'),'Chinese objective');
 await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:375,height:950});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'375 reflow');assert(await page.locator('.practice-seat').count()===9,'nine mobile seats');await page.locator('.practice-page').screenshot({path:'output/playwright/practice-nine-zh-mobile.png'});
 await page.setViewportSize({width:320,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'320 reflow');await page.setViewportSize({width:720,height:500});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'landscape reflow');
 await page.setViewportSize({width:1440,height:1100});await page.locator('.practice-page').screenshot({path:'output/playwright/practice-nine-zh-desktop.png'});
 await page.getByRole('button',{name:'切换为英语',exact:true}).click();assert(await page.getByRole('button',{name:'Resume',exact:true}).isVisible(),'English return');
 await page.getByRole('button',{name:'Resume',exact:true}).focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');assert(await page.getByRole('button',{name:'Resume',exact:true}).evaluate(el=>getComputedStyle(el).outlineStyle!=='none'),'keyboard focus visible');
 assert(errors.length===0,'no page errors');return {checks,humanActions,fixture:'check-call worker, UI coverage only',errors};
}
