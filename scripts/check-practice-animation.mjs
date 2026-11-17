async page=>{
 let checks=0;const assert=(ok,msg)=>{if(!ok)throw Error(msg);checks++;};const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:1440,height:1100});
 await page.locator('.practice-setup').waitFor();
 await page.evaluate(()=>{window.Worker=class{onmessage=null;dead=false;postMessage(q){let action=q.model.recordedAction;if(q.model.data.street===0&&q.model.actor===4)action='fold';else if(q.model.data.street===1&&q.model.actor===1&&q.model.data.currentBet===0)action='r:50';setTimeout(()=>{if(!this.dead)this.onmessage?.({data:{ok:true,identity:q.identity,action,record:{engine:'outcome-cfr-abstract-v1',objective:q.objective,episodes:1,passes:1,elapsedMs:1,fallback:1,rootVisits:1,quality:'unmeasured',distribution:[{id:action,frequency:1}]}}});},20);}terminate(){this.dead=true;}};});
 await page.getByRole('combobox',{name:'Your seat',exact:true}).selectOption({value:'3'});await page.getByRole('button',{name:'Take my seat',exact:true}).click();await page.getByRole('button',{name:'Continue now',exact:true}).waitFor();assert((await page.locator('.practice-status').innerText()).includes('Posting blinds'),'posts explained');assert(await page.getByRole('button',{name:/^Call /}).isDisabled(),'posts block actions');await page.getByRole('button',{name:'Continue now',exact:true}).click();
 const field=page.getByRole('spinbutton',{name:'Raise-to chips',exact:true});await field.fill('100');await field.press('Enter');await page.locator('.practice-chip-flight').waitFor();
 assert((await page.locator('.practice-status').innerText()).includes('Raise to 2 BB'),'raise total explained');assert((await page.locator('.practice-status').innerText()).includes('Adds to pot 2 BB'),'moved chips explained');
 await page.getByRole('button',{name:'Pause',exact:true}).click();const saved=await page.evaluate(()=>localStorage.getItem('riverlab-final-table-v1'));await page.waitForTimeout(1750);assert(await page.locator('.practice-chip-flight').evaluate(el=>getComputedStyle(el).animationPlayState)==='paused','motion paused');assert(await page.evaluate(()=>localStorage.getItem('riverlab-final-table-v1'))===saved,'no actions during pause');assert(await page.getByRole('button',{name:'Continue now',exact:true}).isDisabled(),'skip paused');
 await page.locator('.practice-page').screenshot({path:'output/playwright/practice-action-paused.png'});await page.getByRole('button',{name:'Resume',exact:true}).click();
 const kinds=new Set(),streets=new Set();let repeats=0;
 for(let i=0;i<220;i++){
  if(await page.locator('.practice-result').isVisible())break;
  if(await page.getByRole('button',{name:'Continue now',exact:true}).isVisible()){
   const performing=page.locator('.practice-seat.is-performing');
   if(await performing.count()){
    const cls=await performing.getAttribute('class');for(const k of ['raise','call','check','bet','fold','all-in'])if(cls.includes('is-'+k))kinds.add(k);
    const publicState=await page.evaluate(()=>{const h=JSON.parse(localStorage.getItem('riverlab-final-table-v1')).hands.at(-1);return h.moves.at(-1);});streets.add(publicState.street);
    assert(await page.locator('.practice-board .photo-card:not([aria-label="Not dealt yet"])').count()===[0,3,4,5][publicState.street],'future board withheld during action');
   }
   await page.getByRole('button',{name:'Continue now',exact:true}).click();repeats++;continue;
  }
  const call=page.getByRole('button',{name:/^Call /}),check=page.getByRole('button',{name:'Check',exact:true});
  const street=await page.locator('.practice-board>.eyebrow').innerText();
  if(street==='RIVER'&&await page.getByRole('button',{name:/^All-in /}).isVisible()&&await page.getByRole('button',{name:/^All-in /}).isEnabled())await page.getByRole('button',{name:/^All-in /}).click();
  else if(await call.isVisible()&&await call.isEnabled())await call.click();else if(await check.isVisible()&&await check.isEnabled())await check.click();else await page.waitForTimeout(35);
 }
 assert(await page.locator('.practice-result').isVisible(),'full hand complete');assert(kinds.size===6,'all six action cues');assert(streets.size===4,'four streets');assert(repeats>10,'each action staged');
 assert(errors.length===0,'no page errors');return {checks,kinds:[...kinds],streets:[...streets],fixture:'controlled replies, presentation coverage only',errors};
}
