import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Board } from '../src/web/board.mjs';
import { createSupervisorApi, apiPath } from '../src/web/api.mjs';
import { createTaskChats } from '../src/web/task-chats.mjs';

function testHost(t){
  const dir=mkdtempSync(join(tmpdir(),'supervisor-runs-'));
  const board=new Board(dir);
  t.after(()=>{board.close();rmSync(dir,{recursive:true,force:true});});
  board.add('alpha','implement','Implement');
  board.add('alpha','review','Review',['implement']);
  board.add('beta','implement','Different workspace');
  const rows=[{id:'alpha',path:'/a',sessionIds:[]},{id:'beta',path:'/b',sessionIds:['foreign']}];
  const agents=new Map();
  const stopped=[];
  let created=0;
  let delay;
  const controller={
    async create({workspaceId}){
      if(delay)await delay;
      const sessionId='session-'+(++created);
      const row=rows.find(w=>w.id===workspaceId);
      row.sessionIds.push(sessionId);
      agents.set(sessionId,{id:sessionId,session:{header:{id:sessionId}},status:'idle',cwd:row.path});
      return {sessionId};
    },
    cancel({sessionId}){
      stopped.push(sessionId);
      agents.get(sessionId).status='idle';
    },
  };
  const registry={list:()=>rows};
  const chats=createTaskChats({board,registry,workspaceFor:agent=>rows.find(w=>w.path===agent.cwd&&w.sessionIds.includes(agent.id))?.id,
    controller,agentFor:id=>agents.get(id)});
  const fetch=createSupervisorApi({board,registry,chats});
  const call=async(body,query='')=>{
    const response=await fetch(new Request('http://127.0.0.1'+apiPath+query,{method:body?'POST':'GET',
      headers:{'x-dsh-supervisor':'1','content-type':'application/json'},body:body?JSON.stringify(body):undefined}));
    return [response.status,await response.json()];
  };
  const action=(action,workspace='alpha',id='implement',extra={})=>call({action,workspace,id,revision:board.read(workspace).find(x=>x.id===id)?.revision,...extra});
  return {board,rows,agents,stopped,chats,call,action,created:()=>created,delayUntil:p=>{delay=p;}};
}
test('a task chat is unique, stays in the exact workspace and cannot accept caller-supplied session IDs',async t=>{
  const h=testHost(t);
  assert.equal((await h.action('chat','alpha','review'))[0],409);
  assert.equal((await h.action('chat','alpha','implement',{sessionId:'foreign'}))[0],400);
  const [status,data]=await h.action('chat');
  assert.equal(status,200);
  assert.equal(data.chat.sessionId,'session-1');
  assert.deepEqual(h.stopped,[]);
  assert.equal((await h.action('chat'))[1].chat.sessionId,'session-1');
  assert.equal(h.created(),1);
  assert.equal((await h.call(null,'?workspace=beta&chats=1'))[1].tasks.length,0);
  assert.equal((await h.action('stop-chat','beta','implement',{turnToken:'invalid'}))[0],409);
});
test('stop controls require a live bound chat and refuse an unrelated or moved session',async t=>{
  const h=testHost(t);
  await h.action('chat');
  const a=h.agents.get('session-1');
  assert.equal((await h.action('stop-chat','alpha','implement',{turnToken:'invalid'}))[0],409);
  a.status='running';
  assert.equal((await h.call(null,'?workspace=alpha&chats=1'))[1].tasks[0].state,'running');
  assert.equal((await h.action('delete','alpha','implement',{confirmed:true}))[0],409);
  h.chats.observeEvent(a.session,{type:'turn/start',data:{turn:1}});
  const old=h.chats.stopToken('alpha',a.id);
  h.chats.observeEvent(a.session,{type:'turn/end',data:{turn:1}});
  h.chats.observeEvent(a.session,{type:'turn/start',data:{turn:2}});
  const turnToken=h.chats.stopToken('alpha',a.id);
  assert.notEqual(turnToken,old);
  assert.equal((await h.action('stop-chat'))[0],400);
  assert.equal((await h.action('stop-chat','alpha','implement',{turnToken:old}))[0],409);
  a.cwd='/b';
  assert.equal((await h.action('stop-chat','alpha','implement',{turnToken:'invalid'}))[0],409);
  assert.deepEqual(h.stopped,[]);
  a.cwd='/a';
  assert.equal((await h.action('stop-chat','alpha','implement',{turnToken}))[0],200);
  assert.deepEqual(h.stopped,['session-1']);
  assert.equal((await h.call(null,'?workspace=alpha&chats=1'))[1].tasks[0].state,'idle');
});
test('simultaneous task chat requests never attach two real sessions',async t=>{
  const h=testHost(t);
  let release;
  h.delayUntil(new Promise(resolve=>{release=resolve;}));
  const first=h.action('chat');
  await new Promise(resolve=>setImmediate(resolve));
  const second=await h.action('chat');
  assert.equal(second[0],409);
  release();
  assert.equal((await first)[0],200);
  assert.equal(h.created(),1);
});
