import test from 'node:test';
import assert from 'node:assert/strict';
import {WorkspaceStore} from '../src/storage/sqlite.mjs';
import {DispatchCoordinator} from '../src/application/dispatch.mjs';
const event={id:'e',type:'dispatch',taskId:'a',attemptId:'x',targetId:'local',policyDigest:'p'};
function setup(t) {
 const store=new WorkspaceStore(':memory:');t.after(()=>store.close());
 store.create('w','checkout',[{id:'a',status:'pending',dependencies:[]}]);return store;
}
test('duplicate dispatch submits once',async t=>{
 const store=setup(t);let calls=0;
 const c=new DispatchCoordinator(store,{start:async()=>{calls++},status:async()=> 'running'});
 assert.equal((await c.dispatch('w',0,event)).status,'submitted');
 assert.equal((await c.dispatch('w',0,event)).status,'reconcile-required');
 assert.equal(calls,1);
});
test('transport failure retains active intent and prevents resend',async t=>{
 const store=setup(t);let calls=0;
 const c=new DispatchCoordinator(store,{start:async()=>{calls++;throw Error('timeout')},status:async()=> 'unknown'});
 assert.equal((await c.dispatch('w',0,event)).status,'reconcile-required');
 assert.equal((await c.dispatch('w',0,event)).status,'reconcile-required');
 assert.equal((await c.reconcile('w')).status,'reconcile-required');
 assert.equal(store.read('w').state.active.attemptId,'x');assert.equal(calls,1);
});
test('crash after claim before launch is held, not resent',async t=>{
 const store=setup(t);store.claimDispatch('w',0,event);let calls=0;
 const c=new DispatchCoordinator(store,{start:async()=>{calls++},status:async()=> 'unknown'});
 assert.equal((await c.dispatch('w',0,event)).status,'reconcile-required');assert.equal(calls,0);
});
test('finished observation does not accept or release attempt',async t=>{
 const store=setup(t);store.claimDispatch('w',0,event);
 const c=new DispatchCoordinator(store,{status:async()=> 'finished'});
 assert.equal((await c.reconcile('w')).status,'finished');
 assert.equal(store.read('w').state.active.attemptId,'x');
});
test('concurrent submissions claim once',async t=>{
 const store=setup(t);let calls=0;
 const c=new DispatchCoordinator(store,{start:async()=>{calls++}});
 await Promise.all([c.dispatch('w',0,event),c.dispatch('w',0,event)]);
 assert.equal(calls,1);
});
