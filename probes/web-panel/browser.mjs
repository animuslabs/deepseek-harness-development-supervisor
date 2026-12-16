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
  const page=await browser.newPage({viewport:{width:1250,height:840}});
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
  if(mode==='first'){
    await page.getByLabel('Task ID',{exact:true}).fill('build');
    await page.getByLabel('Title',{exact:true}).fill('Create the test artifact');
    await page.getByRole('button',{name:'Add task',exact:true}).click();
    await page.getByText('Added build.',{exact:true}).waitFor();
    await page.getByLabel('Task ID',{exact:true}).fill('review');
    await page.getByLabel('Title',{exact:true}).fill('Review the test artifact');
    await page.getByText('Dependencies (optional)',{exact:true}).click();
    await page.getByRole('checkbox',{name:'Create the test artifact'}).check();
    await page.getByRole('button',{name:'Add task',exact:true}).click();
    await page.getByText('Added review.',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Mark review done manually'}).isDisabled(),true);
    await page.getByRole('button',{name:'Mark build done manually'}).click();
    await page.getByText('Marked build done manually. No verification ran.',{exact:true}).waitFor();
    await page.getByText('Next unblocked task: review',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Model settings',exact:true}).click();
    await page.getByRole('button',{name:'Load Harness model catalog'}).click();
    await page.getByLabel('Controller model').selectOption({value:JSON.stringify(['panel-local','panel-model'])});
    await page.getByText('Preference saved. No model was started.',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Harness activity',exact:true}).click();
    await page.getByRole('button',{name:'Check Harness activity'}).click();
    await page.getByText('Active subagents: 1',{exact:true}).waitFor();
    await page.getByLabel('Workspace',{exact:true}).selectOption({label:'Supervisor Beta'});
    await page.getByRole('button',{name:'Check Harness activity'}).click();
    await page.getByText('Active subagents: 0',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Model settings',exact:true}).click();
    await page.getByLabel('Controller model').waitFor();
    assert.equal(await page.getByLabel('Controller model').inputValue(),'');
    await page.getByRole('button',{name:'Task board',exact:true}).click();
    await page.getByText('No tasks yet. Add the first task below.',{exact:true}).waitFor();
  } else {
    await page.getByText('Next unblocked task: review',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Model settings',exact:true}).click();
    assert.equal(await page.getByLabel('Controller model').inputValue(),JSON.stringify(['panel-local','panel-model']));
    await page.getByRole('button',{name:'Clear controller'}).click();
    await page.getByText('Preference saved. No model was started.',{exact:true}).waitFor();
    assert.equal(await page.getByLabel('Controller model').inputValue(),'');
    await page.setViewportSize({width:410,height:820});
    assert.equal(await page.getByRole('heading',{name:'Supervisor',exact:true}).isVisible(),true);
  }
  assert.deepEqual(errors,[]);
  console.log(mode==='first'?'Browser board, native catalog, activity, workspace isolation and API authentication: PASS':'Browser restart persistence, clearing route and narrow viewport: PASS');
} finally {await browser.close();}
