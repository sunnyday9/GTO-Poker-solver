async page=>{
 let checks=0;const assert=(ok,msg)=>{if(!ok)throw Error(msg);checks++;}; const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1440,height:1100});await page.reload();await page.getByRole('button',{name:'Practice',exact:true}).click();await page.locator('.practice-page').waitFor();
 await page.evaluate(()=>{const W=window.Worker;window.__queries=[];window.Worker=class extends W{postMessage(q,...rest){window.__queries.push(q);super.postMessage(q,...rest);}};});
 if(await page.getByRole('button',{name:'New session',exact:true}).isVisible())await page.getByRole('button',{name:'New session',exact:true}).click();
 await page.getByRole('combobox',{name:'Starting players',exact:true}).selectOption('6');await page.getByRole('combobox',{name:'Your seat',exact:true}).selectOption('3');
 await page.getByRole('combobox',{name:'AI objective',exact:true}).selectOption('chip-ev');await page.getByRole('button',{name:/Replace session and deal|Take my seat/}).click();
 await page.getByText('Your decision. There is no time limit.',{exact:true}).waitFor();
 assert(await page.locator('.practice-seat').count()===6,'six seats');assert(await page.locator('.sidebar:visible').count()===0,'library hidden');
 assert(await page.locator('.practice-seat:not(.hero) .photo-card[aria-label="Face-down card"]').count()===10,'opponents concealed');assert(await page.locator('.practice-board .photo-card[aria-label="Not dealt yet"]').count()===5,'future board concealed');
 const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-final-table-v1')).hands[0].moves.length);await page.getByRole('button',{name:'Pause',exact:true}).click();await page.waitForTimeout(350);
 assert(await page.getByRole('button',{name:/^Call /}).isDisabled(),'pause disables human');assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-final-table-v1')).hands[0].moves.length)===before,'pause stable');
 await page.getByRole('button',{name:'Resume',exact:true}).click();await page.getByRole('button',{name:/^Call /}).click();
 // Exercise actual workers and human calls/checks through up to five hands, retaining observed streets.
 const seen=new Set();let humanActions=1,complete=0;
 for(let tick=0;tick<250;tick++){
   const snap=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('riverlab-final-table-v1'));const h=s.hands.at(-1);return {hands:s.hands.length,moves:h.moves,hero:s.stacks[s.setup.hero]};});snap.moves.forEach(m=>seen.add(m.street));
   if(await page.locator('.practice-error').count())throw Error(await page.locator('.practice-error').innerText());
   if(await page.locator('.practice-result').isVisible()){
     complete++;assert(snap.moves.some(m=>m.policy?.engine==='outcome-cfr-abstract-v1'),'real CFR records');
     if(complete>=3||!snap.hero)break;
     const next=page.getByRole('button',{name:'Deal next hand',exact:true});if(!await next.count())break;await next.click();continue;
   }
   const call=page.getByRole('button',{name:/^Call /}),check=page.getByRole('button',{name:'Check',exact:true});
   if(await call.isVisible()&&await call.isEnabled()){await call.click();humanActions++;}else if(await check.isVisible()&&await check.isEnabled()){await check.click();humanActions++;}else await page.waitForTimeout(100);
 }
 assert(complete>0,'completed real hand');assert(humanActions>0,'human action submitted');
 const queries=await page.evaluate(()=>window.__queries);assert(queries.length>0,'worker queries captured');assert(queries.every(q=>Object.keys(q).sort().join(',')==='belief,identity,model,objective,own,payouts,pending,seed'),'DTO allowlist');assert(queries.every(q=>q.own.length===2&&!('holes' in q.model)&&!('deal' in q.model)),'no deal sent');
 if(await page.locator('.practice-result').isVisible()){
  await page.getByRole('combobox',{name:'Review a decision',exact:true}).selectOption('0');assert(await page.locator('.practice-decision-review .photo-card').count()===2,'review has decision-time board only');
  const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Export completed hands',exact:true}).click();await (await dl).saveAs('output/playwright/practice-review-download.json');checks++;
 }
 const prior=await page.evaluate(()=>localStorage.getItem('riverlab-final-table-v1'));await page.reload();await page.getByRole('button',{name:'Practice',exact:true}).click();await page.locator('.practice-table').waitFor();assert(await page.locator('.practice-table').count()===1,'reload resumed table');
 const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-final-table-v1')));assert(restored.hands.length===JSON.parse(prior).hands.length,'reload preserves hands');
 await page.locator('.practice-page').screenshot({path:'output/playwright/practice-six-desktop.png'});
 await page.getByRole('button',{name:'Study desk',exact:true}).click();assert(await page.locator('.sidebar:visible').count()===1,'study return');await page.getByRole('button',{name:'Learn',exact:true}).click();await page.locator('.academy-workspace').waitFor({state:'visible',timeout:10000}).catch(()=>{});assert(await page.locator('.practice-page:visible').count()===0,'practice hidden in learning');
 await page.getByRole('button',{name:'Practice',exact:true}).click();await page.locator('.practice-table').waitFor();assert(await page.locator('.practice-table').count()===1,'practice retained');assert(errors.length===0,'no page errors');
 return {checks,humanActions,complete,streets:[...seen].sort(),queries:queries.length,errors};
}
