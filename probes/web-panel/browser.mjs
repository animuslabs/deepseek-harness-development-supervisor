import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
const url=readFileSync(0,'utf8').trim();
const root=new URL(url).origin;
const mode=process.argv[2];
try {
  const anonymous=await browser.newContext();
  const noAuth=await anonymous.request.get(root+'/api/development-supervisor',{headers:{'x-dsh-supervisor':'1'}});
  assert.equal(noAuth.status(),401);
  await anonymous.close();
  const page=await browser.newPage({viewport:{width:1250,height:840},reducedMotion:'reduce'});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const preview=page.getByRole('button',{name:'Continue',exact:true});
  if(mode==='first'){
    await preview.waitFor();
    await preview.click();
    await preview.waitFor({state:'hidden'});
  }
  try {await page.getByRole('button',{name:'Supervisor',exact:true}).click();}
  catch {
    const text=await page.locator('body').innerText().catch(()=>'');
    throw Error('Supervisor sidebar missing. Visible text: '+text.slice(0,600)+' Errors: '+errors.join('; '));
  }
  await page.getByRole('heading',{name:'Supervisor',exact:true}).waitFor();
  try {await page.getByLabel('Workspace',{exact:true}).selectOption({label:'Supervisor Alpha'});}
  catch {
    const body=await page.locator('body').innerText().catch(()=>'');
    throw Error('Workspace selector did not load. '+body.slice(-1100)+' Errors: '+errors.join('; '));
  }
  const api=await page.evaluate(async ()=>(await fetch('/api/development-supervisor')).status);
  assert.equal(api,403);
  const exact=(text)=>page.getByText(text,{exact:true});
  const add=page.getByRole('button',{name:'Add task',exact:true});
  const title=page.getByRole('textbox',{name:'Task title'});
  const more=exact('Models and activity');
  if(mode==='first'){
    await exact('No tasks yet').waitFor();
    assert.equal(await page.getByRole('button',{name:'Model settings',exact:true}).isVisible(),false);
    await add.focus();
    await page.keyboard.press('Enter');
    await title.waitFor();
    assert.equal(await title.evaluate(e=>document.activeElement===e),true);
    await page.keyboard.press('Escape');
    await title.waitFor({state:'hidden'});
    assert.equal(await add.evaluate(e=>document.activeElement===e),true);
    await page.keyboard.press('Enter');
    await title.fill('Build the feature');
    await page.keyboard.press('Enter');
    await exact('Up next: Build the feature').waitFor();
    await add.click();
    await title.fill('Review the changes');
    await exact('Wait for another task (optional)').click();
    await page.getByRole('checkbox',{name:'Build the feature'}).check();
    await page.getByRole('button',{name:'Save task',exact:true}).click();
    await exact('Waiting for: Build the feature').waitFor();
    assert.equal(await page.getByRole('button',{name:'Mark done: Review the changes',exact:true}).count(),0);
    if(process.env.SUPERVISOR_SCREENSHOTS) await page.locator('.suv').screenshot({path:process.env.SUPERVISOR_SCREENSHOTS+'/desktop.png'});
    await page.getByRole('button',{name:'Mark done: Build the feature',exact:true}).click();
    await exact('Up next: Review the changes').waitFor();
    await exact('Done (1)').click();
    await page.getByRole('button',{name:'Reopen Build the feature',exact:true}).click();
    await exact('Waiting for: Build the feature').waitFor();
    await page.getByRole('button',{name:'Mark done: Build the feature',exact:true}).click();
    await exact('Up next: Review the changes').waitFor();
    await more.click();
    await page.getByRole('button',{name:'Model settings',exact:true}).click();
    await page.getByRole('button',{name:'Load Harness model catalog'}).click();
    await page.getByLabel('Controller model').selectOption({value:JSON.stringify(['panel-local','panel-model'])});
    await exact('Preference saved. No model was started.').waitFor();
    await page.getByRole('button',{name:'Harness activity',exact:true}).click();
    await page.getByRole('button',{name:'Check Harness activity'}).click();
    await exact('Active subagents: 1').waitFor();
    await page.getByLabel('Workspace',{exact:true}).selectOption({label:'Supervisor Beta'});
    await page.getByRole('button',{name:'Check Harness activity'}).click();
    await exact('Active subagents: 0').waitFor();
    await page.getByRole('button',{name:'Model settings',exact:true}).click();
    await page.getByLabel('Controller model').waitFor();
    assert.equal(await page.getByLabel('Controller model').inputValue(),'');
    await exact('No tasks yet').waitFor();
  } else {
    await exact('Up next: Review the changes').waitFor();
    await more.click();
    await page.getByRole('button',{name:'Model settings',exact:true}).click();
    assert.equal(await page.getByLabel('Controller model').inputValue(),JSON.stringify(['panel-local','panel-model']));
    await page.getByRole('button',{name:'Clear controller'}).click();
    await exact('Preference saved. No model was started.').waitFor();
    assert.equal(await page.getByLabel('Controller model').inputValue(),'');
    await more.click();
    await page.setViewportSize({width:390,height:820});
    const collapse=page.getByRole('button',{name:'Collapse sidebar',exact:true});
    await collapse.waitFor({state:'hidden'});
    await add.click();
    assert.equal(await title.evaluate(e=>document.activeElement===e),true);
    assert.equal(await page.locator('.suv').evaluate(e=>e.scrollWidth<=e.clientWidth),true);
    if(process.env.SUPERVISOR_SCREENSHOTS) await page.locator('.suv').screenshot({path:process.env.SUPERVISOR_SCREENSHOTS+'/mobile.png',animations:'disabled'});
  }
  assert.deepEqual(errors,[]);
  console.log(mode==='first'?'Browser keyboard task flow, dependencies, native catalog, activity and workspace isolation: PASS':'Browser restart persistence, narrow viewport and overflow: PASS');
} finally {await browser.close();}
