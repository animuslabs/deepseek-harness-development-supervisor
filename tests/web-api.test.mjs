import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Board } from '../src/web/board.mjs';
import { createSupervisorApi, apiPath } from '../src/web/api.mjs';

const rows = [{id:'native-alpha',title:'Alpha',path:'/private/alpha'}, {id:'native-beta',title:'Beta',path:'/private/beta'}];
function setup(t, catalog=async()=>({groups:[{id:'p',name:'Provider',models:[{id:'m',name:'Model',description:'DO NOT EXPOSE'}]}],failures:[{id:'q',message:'DO NOT EXPOSE'}]})){
  const dir=mkdtempSync(join(tmpdir(),'supervisor-api-'));
  const board=new Board(dir);
  t.after(()=>{board.close();rmSync(dir,{recursive:true,force:true});});
  const api=createSupervisorApi({board,registry:{list:()=>rows},catalog});
  const call=async(query='',body,headers={'x-dsh-supervisor':'1','content-type':'application/json'})=>{
    const response=await api(new Request('http://127.0.0.1'+apiPath+query,
      {method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)}));
    return [response.status,await response.json()];
  };
  return {call,board,dir};
}
test('exact native workspace IDs only; board separates matching task IDs across workspaces',async t=>{
  const {call,board}=setup(t);
  const [,list]=await call();
  assert.deepEqual(list.workspaces,[{id:'native-alpha',title:'Alpha'},{id:'native-beta',title:'Beta'}]);
  assert.equal((await call('?workspace=%2Fprivate%2Falpha'))[0],404);
  assert.equal((await call('?workspace=native-alpha&workspace=native-beta'))[0],400);
  const add= (workspace,title)=>call('',{action:'add',workspace,id:'build',title,dependencies:[]});
  assert.equal((await add('native-alpha','Build A'))[0],200);
  assert.equal((await add('native-beta','Build B'))[0],200);
  board.add('native-alpha','review','Review A',['build']);
  const [,a]=await call('?workspace=native-alpha');
  assert.deepEqual(a.tasks.map(t=>[t.id,t.state]),[['build','ready'],['review','blocked']]);
  assert.equal(a.next,'build');
  const [,b]=await call('?workspace=native-beta');
  assert.equal(b.tasks[0].title,'Build B');
});
test('mutations reject cross-site forms, unknown fields, and oversized input without writes',async t=>{
  const {call,board}=setup(t);
  const data={action:'add',workspace:'native-alpha',id:'build',title:'Build',dependencies:[]};
  assert.equal((await call('',data,{'content-type':'application/x-www-form-urlencoded'}))[0],403);
  assert.equal((await call('',data,{'content-type':'application/json','x-dsh-supervisor':'1','sec-fetch-site':'cross-site'}))[0],403);
  assert.equal((await call('',{...data,path:'/private/alpha'}))[0],400);
  assert.equal((await call('',{...data,title:'x'.repeat(25000)}))[0],413);
  assert.deepEqual(board.read('native-alpha'),[]);
});
test('role routes are workspace preferences, validated by catalog without exposing provider errors or model secrets',async t=>{
  const {call,board,dir}=setup(t);
  const [,view]=await call('?catalog=1');
  assert.deepEqual(view.groups,[{id:'p',name:'Provider',models:[{id:'m',name:'Model'}]}]);
  assert.equal(view.unavailableProviders,1);
  const save=(role,route)=>call('',{action:'route',workspace:'native-alpha',role,route});
  assert.equal((await save('controller',{provider:'p',model:'unknown'}))[0],409);
  assert.equal((await save('invalid',{provider:'p',model:'m'}))[0],400);
  assert.equal((await save('controller',{provider:'p',model:'m'}))[0],200);
  assert.equal((await save('reviewer',{provider:'p',model:'m'}))[0],200);
  const second=new Board(dir);
  try {
    assert.deepEqual(second.preferences('native-alpha'),{controller:{provider:'p',model:'m'},reviewer:{provider:'p',model:'m'}});
    assert.deepEqual(second.preferences('native-beta'),{});
  } finally {second.close();}
  assert.equal((await save('reviewer',null))[0],200);
  assert.deepEqual(board.preferences('native-alpha'),{controller:{provider:'p',model:'m'}});
});
test('model settings show only a read-only safe Harness default, even when its model is unavailable',async t=>{
  const {call}=setup(t,async()=>({
    default:{provider:'fixture-provider',model:'fixture-model',apiKey:'never-return-this'},
    groups:[],failures:[{id:'p',message:'never-return-this'}],
  }));
  const [status,view]=await call('?catalog=1');
  assert.equal(status,200);
  assert.deepEqual(view,{groups:[],unavailableProviders:1,defaultRoute:{provider:'fixture-provider',model:'fixture-model'}});
});
test('reopen refuses to invalidate completed dependants; displays the explicit manual status',async t=>{
  const {call,board}=setup(t);
  board.add('native-alpha','build','Build');
  board.add('native-alpha','review','Review',['build']);
  const act=(action,id)=>call('',{workspace:'native-alpha',action,id});
  assert.equal((await act('done','review'))[0],409);
  assert.equal((await act('done','build'))[0],200);
  const [,done]=await act('done','review');
  assert.deepEqual(done.tasks.map(t=>t.state),['done-manual','done-manual']);
  assert.equal((await act('reopen','build'))[0],409);
  assert.equal((await act('reopen','review'))[0],200);
  const [,reopened]=await act('reopen','build');
  assert.deepEqual(reopened.tasks.map(t=>t.state),['ready','blocked']);
  assert.equal(reopened.mode,'manual');
});
test('opening v0.1.0 storage retains its task board while creating model preferences',async t=>{
  const {DatabaseSync}=await import('node:sqlite');
  const dir=mkdtempSync(join(tmpdir(),'supervisor-upgrade-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const db=new DatabaseSync(join(dir,'manual-board.sqlite3'));
  db.exec('CREATE TABLE manual_board(workspace TEXT PRIMARY KEY NOT NULL,tasks TEXT NOT NULL)');
  const oldTask={id:'legacy',title:'Keep this old task',dependencies:[],status:'pending'};
  db.prepare('INSERT INTO manual_board VALUES (?,?)').run('native-alpha',JSON.stringify([oldTask]));
  db.close();
  const upgraded=new Board(dir);
  t.after(()=>upgraded.close());
  assert.deepEqual(upgraded.read('native-alpha'),[oldTask]);
  assert.deepEqual(upgraded.preferences('native-alpha'),{});
});
test('activity projects only native signals in the selected workspace and labels capped results',async t=>{
  const {board}=setup(t);
  const known=Array.from({length:101},(_,index)=>'a'+index);
  const inspected=[];
  const api=createSupervisorApi({board,registry:{list:()=>[
    {id:'alpha',sessionIds:known},{id:'beta',sessionIds:['b0']},
  ]},activity:async id=>{
    inspected.push(id);
    return id==='a0'?[{kind:'turn'},{kind:'subagent',items:[{id:'one'},{id:'two'}]},{kind:'secret'}]:[];
  }});
  const response=await api(new Request('http://127.0.0.1'+apiPath+'?workspace=alpha&activity=1',{headers:{'x-dsh-supervisor':'1'}}));
  assert.deepEqual(await response.json(),{workspace:'alpha',counts:{turn:1,subagent:2,job:0,schedule:0},scanned:100,total:101});
  assert.equal(inspected.includes('b0'),false);
});
test('the task board accepts titles without IDs and allocates stable unique IDs without breaking explicit IDs',async t=>{
  const {call,board}=setup(t);
  const title='Build the feature';
  const create=(workspace,deps=[])=>call('',{action:'add',workspace,title,dependencies:deps});
  assert.equal((await create('native-alpha'))[0],200);
  assert.equal((await create('native-alpha',['build-the-feature']))[0],200);
  assert.equal((await create('native-beta'))[0],200);
  assert.deepEqual(board.read('native-alpha').map(t=>[t.id,t.dependencies]),[
    ['build-the-feature',[]],['build-the-feature-2',['build-the-feature']],
  ]);
  assert.equal(board.read('native-beta')[0].id,'build-the-feature');
  assert.equal((await call('',{action:'add',workspace:'native-alpha',title:'✦',dependencies:[]}))[0],200);
  assert.equal(board.read('native-alpha')[2].id,'task');
  assert.equal((await call('',{action:'add',workspace:'native-alpha',title:'No',id:null,dependencies:[]}))[0],409);
});
test('task details, manual lifecycle, and guarded deletion are persisted with workspace isolation',async t=>{
  const {call,board,dir}=setup(t);
  const fields={description:'Implement changes.\nKeep the API stable.',acceptance:'Tests pass.',note:'Starting with the API.'};
  const get=async()=> (await call('?workspace=native-alpha'))[1];
  const act=(action,id,extra={})=>call('',{action,id,workspace:'native-alpha',...extra});
  assert.equal((await call('',{action:'add',workspace:'native-alpha',title:'Build',dependencies:[],details:fields}))[0],200);
  assert.equal((await call('',{action:'add',workspace:'native-alpha',title:'Review',dependencies:['build']}))[0],200);
  const first=(await get()).tasks[0];
  assert.deepEqual(first.details,fields);
  const second=await act('start','review',{revision:(await get()).tasks[1].revision});
  assert.equal(second[0],409);
  assert.equal((await act('start','build',{revision:first.revision}))[0],200);
  assert.equal((await get()).tasks[0].state,'in-progress');
  assert.equal((await act('pause','build',{revision:first.revision}))[0],409);
  let current=(await get()).tasks[0];
  assert.equal((await act('pause','build',{revision:current.revision}))[0],200);
  current=(await get()).tasks[0];
  assert.equal(current.state,'paused');
  assert.deepEqual(current.details,fields);
  assert.equal((await act('delete','build',{revision:current.revision,confirmed:true}))[0],409);
  assert.equal((await act('resume','build',{revision:current.revision}))[0],200);
  current=(await get()).tasks[0];
  assert.equal((await act('done','build',{revision:current.revision}))[0],200);
  assert.equal((await get()).tasks[1].state,'ready');
  const review=(await get()).tasks[1];
  const edited={...fields,note:'Review started'};
  assert.equal((await act('edit','review',{revision:review.revision,title:'Review changes',dependencies:[],details:edited}))[0],200);
  assert.equal((await act('delete','review',{revision:review.revision,confirmed:true}))[0],409);
  current=(await get()).tasks[1];
  assert.equal((await act('delete','review',{revision:current.revision,confirmed:false}))[0],400);
  assert.equal((await act('delete','review',{revision:current.revision,confirmed:true}))[0],200);
  assert.equal((await get()).tasks.length,1);
  assert.deepEqual(board.read('native-beta'),[]);
  const reopened=new Board(dir);
  try {assert.deepEqual(reopened.read('native-alpha')[0].details,fields);} finally {reopened.close();}
});

test('editing dependencies is atomic: cycles and invalidating active work are rejected',async t=>{
  const {board,call}=setup(t);
  board.add('native-alpha','build','Build');
  board.add('native-alpha','review','Review',['build']);
  const fieldset={description:'',acceptance:'',note:''};
  const send=dependencies=>call('',{action:'edit',workspace:'native-alpha',id:'build',revision:board.read('native-alpha')[0].revision,
    title:'Build',dependencies,details:fieldset});
  assert.equal((await send(['review']))[0],409);
  assert.deepEqual(board.read('native-alpha')[0].dependencies,[]);
  board.add('native-alpha','other','Other');
  const build=board.read('native-alpha')[0];
  assert.equal((await call('',{action:'start',workspace:'native-alpha',id:'build',revision:build.revision}))[0],200);
  assert.equal((await send(['other']))[0],409);
  assert.equal(board.read('native-alpha')[0].status,'in-progress');
});
