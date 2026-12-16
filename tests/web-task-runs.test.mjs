import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Board } from '../src/web/board.mjs';
import { createTaskRuns } from '../src/web/task-runs.mjs';
import { createTaskChats } from '../src/web/task-chats.mjs';

function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'supervisor-turn-'));
  const board=new Board(dir);
  t.after(()=>{board.close();rmSync(dir,{recursive:true,force:true});});
  board.add('alpha','implement','Implement it',[],{description:'Change the app.',acceptance:'Run tests.',note:'No rollout.'});
  board.add('beta','implement','Another task');
  const workspace={id:'alpha',sessionIds:[]};
  const registry={list:()=>[workspace,{id:'beta',sessionIds:[]}]};
  const call=[];
  let clock=1,selected,agent,modelAvailable=true;
  const controller={
    async create(){workspace.sessionIds.push('exact-chat');agent={
      id:'exact-chat',session:{header:{id:'exact-chat'}},status:'idle',inbox:{nextStep:[],nextTurn:[]},
      model:{select:route=>{selected=route;}},runMaintenance:fn=>fn(),
    };return {sessionId:agent.id};},
    async prompt(input){call.push(input);return {accepted:true};},
  };
  const host={board,controller,workspaceFor:()=>workspace.id,agentFor:()=>agent,
    catalog:async()=>({default:{provider:'p',model:'default'},groups:[{id:'p',models:modelAvailable?[{id:'default'},{id:'developer'}]:[]}]}),
    resolveRoute:async(route)=>{if(!modelAvailable)throw Error('not available');},now:()=>clock};
  host.chats=createTaskChats({...host,registry});
  const runs=createTaskRuns(host);
  const task=()=>board.read('alpha')[0];
  const preview=()=>runs.preview('alpha','implement',task().revision);
  const start=p=>runs.start('alpha','implement',task().revision,p.token);
  return {runs,host,task,preview,start,board,call,agent:()=>agent,selected:()=>selected,
    advance:ms=>{clock+=ms;},unavailable:()=>{modelAvailable=false;}};
}
test('preview sends nothing, honors workspace model, and confirmation admits the exact prompt once',async t=>{
  const f=fixture(t);
  f.board.saveRoute('alpha','developer',{provider:'p',model:'developer'});
  const p=await f.preview();
  assert.equal(p.source,'workspace Developer preference');
  assert.match(p.brief,/Change the app/);
  assert.match(p.brief,/Run tests/);
  assert.equal(f.call.length,0);
  assert.equal(f.agent(),undefined);
  await assert.rejects(f.runs.start('beta','implement',f.task().revision,p.token),/expired/);
  const result=await f.start(p);
  assert.equal(result.sessionId,'exact-chat');
  assert.deepEqual(f.selected(),{provider:'p',model:'developer'});
  assert.equal(f.call[0].content[0].text,p.brief);
  assert.equal(f.runs.state(f.task()).phase,'starting');
  await assert.rejects(f.start(p),/expired/);
  assert.equal(f.call.length,1);
});
test('stale task edits, expired tokens and unavailable routes never submit a prompt',async t=>{
  const f=fixture(t);
  const old=await f.preview();
  f.board.edit('alpha','implement',f.task().revision,'Updated',[],f.task().details);
  await assert.rejects(f.start(old),/expired/);
  const expired=await f.preview();
  f.advance(5*60*1000);
  await assert.rejects(f.start(expired),/expired/);
  const last=await f.preview();
  f.unavailable();
  await assert.rejects(f.start(last),/not available/);
  assert.deepEqual(f.call,[]);
});
test('only a correlated native step and turn can mark a run as running or ready for review',async t=>{
  const f=fixture(t);
  await f.start(await f.preview());
  const agent=f.agent();
  f.runs.observeClaim(agent,{source:{rpcId:'unrelated'}},13);
  f.runs.observeEvent(agent.session,{type:'turn/end',data:{turn:13,reason:{kind:'completed'}}});
  assert.equal(f.runs.state(f.task()).phase,'starting');
  f.runs.observeClaim(agent,{source:{rpcId:f.call[0].requestId}},14);
  assert.equal(f.runs.allowStep(agent,14,{provider:'p',model:'unapproved'}),false);
  assert.equal(f.runs.allowStep(agent,14,f.selected()),true);
  f.runs.observeEvent(agent.session,{type:'step/start',data:{turn:14}});
  assert.equal(f.runs.state(f.task()).phase,'running');
  f.runs.observeEvent(agent.session,{type:'turn/end',data:{turn:14,reason:{kind:'completed'}}});
  assert.equal(f.runs.state(f.task()).phase,'review');
  assert.notEqual(f.task().status,'done');
  await assert.rejects(f.preview(),/already has an agent attempt/);
});
test('an interrupted host does not replay; acknowledgement never marks work done',async t=>{
  const f=fixture(t);
  await f.start(await f.preview());
  const fresh=createTaskRuns(f.host);
  assert.equal(fresh.state(f.task()).needsAcknowledgment,true);
  fresh.acknowledge('alpha','implement',f.task().revision);
  assert.equal(fresh.state(f.task()).phase,'attention');
  assert.equal(fresh.state(f.task()).needsAcknowledgment,false);
  assert.notEqual(f.task().status,'done');
  assert.equal(f.call.length,1);
});
test('an uncertain submission keeps a fail-closed guard for its queued prompt',async t=>{
  const f=fixture(t);
  let captured;
  f.host.controller.prompt=async input=>{
    captured=input;
    f.agent().inbox.nextTurn.push({source:{rpcId:input.requestId}});
    throw Error('reply lost');
  };
  await assert.rejects(f.start(await f.preview()),/did not confirm/);
  const a=f.agent();
  f.runs.observeClaim(a,{source:{rpcId:captured.requestId}},3);
  assert.equal(f.runs.allowStep(a,3,f.selected()),false);
  assert.equal(f.runs.allowStep(a,4,f.selected()),true);
  assert.equal(f.runs.state(f.task()).phase,'attention');
});
test('a completed turn without an entered step is not ready for review',async t=>{
  const f=fixture(t);
  await f.start(await f.preview());
  const a=f.agent();
  f.runs.observeClaim(a,{source:{rpcId:f.call[0].requestId}},12);
  f.runs.observeEvent(a.session,{type:'turn/end',data:{turn:12,reason:{kind:'completed'}}});
  assert.equal(f.runs.state(f.task()).phase,'attention');
});
test('a matching native inbox discard settles a starting run',async t=>{
  const f=fixture(t);
  await f.start(await f.preview());
  const a=f.agent();
  f.runs.observeDiscard(a,{source:{rpcId:'another request'}});
  assert.equal(f.runs.state(f.task()).phase,'starting');
  f.runs.observeDiscard(a,{source:{rpcId:f.call[0].requestId}});
  assert.equal(f.runs.state(f.task()).phase,'stopped');
});
test('durable run lookup rejects a restored prompt without blocking another turn',async t=>{
  const f=fixture(t);
  await f.start(await f.preview());
  const a=f.agent(),requestId=f.call[0].requestId;
  const fresh=createTaskRuns(f.host);
  assert.equal(fresh.allowStep(a,3,f.selected(),[{source:{rpcId:requestId}}]),false);
  assert.equal(fresh.allowStep(a,4,f.selected(),[{source:{rpcId:'ordinary chat'}}]),true);
  fresh.observeEvent(a.session,{type:'turn/end',data:{turn:3,reason:{kind:'blocked'}}});
  assert.equal(fresh.state(f.task()).phase,'attention');
});
test('disposal retains the checkout lease until the linked native queue is empty and acknowledged',async t=>{
  const f=fixture(t);
  const runs=createTaskRuns({...f.host,checkoutFor:()=>'/fixture/repo'});
  const p=await runs.preview('alpha','implement',f.task().revision);
  await runs.start('alpha','implement',f.task().revision,p.token);
  const a=f.agent();
  const requestId=f.call[0].requestId;
  a.inbox.nextTurn.push({source:{rpcId:requestId}});
  runs.observeDisposal(a);
  assert.equal(f.board.hasRunLease(requestId),true);
  assert.equal(runs.state(f.task()).needsAcknowledgment,true);
  assert.throws(()=>runs.acknowledge('alpha','implement',f.task().revision),/check the native queue/);
  a.inbox.nextTurn.length=0;
  runs.acknowledge('alpha','implement',f.task().revision);
  assert.equal(f.board.hasRunLease(requestId),false);
  assert.equal(runs.state(f.task()).needsAcknowledgment,false);
});
test('discard after a native claim cannot release a still-running checkout lease',async t=>{
  const f=fixture(t);
  const runs=createTaskRuns({...f.host,checkoutFor:()=>'/fixture/repo'});
  const p=await runs.preview('alpha','implement',f.task().revision);
  await runs.start('alpha','implement',f.task().revision,p.token);
  const a=f.agent();
  const requestId=f.call[0].requestId;
  const message={source:{rpcId:requestId}};
  runs.observeClaim(a,message,8);
  runs.observeEvent(a.session,{type:'step/start',data:{turn:8}});
  runs.observeDiscard(a,message);
  assert.equal(runs.state(f.task()).phase,'running');
  assert.equal(f.board.hasRunLease(requestId),true);
  runs.observeEvent(a.session,{type:'turn/end',data:{turn:8,reason:{kind:'aborted'}}});
  assert.equal(f.board.hasRunLease(requestId),false);
});
