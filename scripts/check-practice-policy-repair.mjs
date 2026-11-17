async page=>{
  const errors=[],results=[];page.on('pageerror',e=>errors.push(e.message));
  const assert=(ok,message)=>{if(!ok)throw new Error(message);};
  await page.evaluate(()=>{const Native=window.Worker;window.__repairQueries=[];window.Worker=class extends Native{postMessage(q){window.__repairQueries.push(q);super.postMessage(q);}};});
  for(const seats of [6,9]){
    if(seats===9)await page.getByRole('button',{name:'New session',exact:true}).click();
    await page.getByRole('combobox',{name:'Starting players',exact:true}).selectOption(String(seats));
    await page.getByRole('combobox',{name:'Your seat',exact:true}).selectOption('3');
    await page.getByRole('combobox',{name:'AI objective',exact:true}).selectOption(seats===6?'chip-ev':'icm');
    await page.getByRole('button',{name:seats===6?'Take my seat':'Replace session and deal',exact:true}).click();
    await page.getByRole('combobox',{name:'Action speed',exact:true}).selectOption('fast');
    const fold=page.getByRole('button',{name:'Fold',exact:true});await fold.waitFor();await fold.click();
    const deadline=Date.now()+55000;
    while(Date.now()<deadline&&!await page.locator('.practice-result').isVisible()){
      if(await page.locator('.practice-error').count())throw new Error(await page.locator('.practice-error').innerText());
      await page.waitForTimeout(100);
    }
    assert(await page.locator('.practice-result').isVisible(),'actual worker hand completes');
    const s=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-final-table-v1'))),h=s.hands.at(-1),records=h.moves.filter(m=>m.policy);
    assert(records.length>0,'real worker decisions recorded');
    assert(records.every(m=>m.policy.revision==='shared-general-profile-v3'),'repaired policy revision used');
    assert(s.stacks.reduce((a,b)=>a+b,0)===seats*2000,'chip conservation');
    assert(h.belief?.cursor===h.moves.length,'posterior reaches completed hand');
    const queries=await page.evaluate(()=>window.__repairQueries);
    assert(queries.some(q=>q.pending?.some(e=>e.action==='fold')),'human fold is public range evidence');
    assert(queries.every(q=>!JSON.stringify(q.pending).includes('hole')&&!('deal' in q.model)),'pending prefix excludes private deals');
    results.push({seats,moves:h.moves.length,policies:records.length,beliefCursor:h.belief.cursor,maxElapsedMs:Math.max(...records.map(m=>m.policy.elapsedMs)),fallback:records.map(m=>m.policy.fallback)});
  }
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-final-table-v1')));
  await page.reload();await page.getByRole('button',{name:'Practice',exact:true}).click();await page.locator('.practice-result').waitFor();
  const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-final-table-v1')));
  assert(JSON.stringify(restored.hands.at(-1).belief)===JSON.stringify(before.hands.at(-1).belief),'public posterior restores');
  assert(restored.hands.at(-1).moves.every(m=>!m.policy||m.policy.supplied),'restored policy evidence remains labeled');
  await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();
  await page.getByText('策略说明、规则与隐私',{exact:true}).click();
  assert((await page.locator('.practice-method').innerText()).includes('不再限制主动加注次数'),'Chinese method updated');
  assert(errors.length===0,'no page errors');
  return {results,reload:true,zh:true,errors};
}
