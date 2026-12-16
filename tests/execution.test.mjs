import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,applyEvent} from '../src/domain/execution.mjs';
import {MockHarness} from '../src/adapters/mock-harness.mjs';
const init=()=>initialState([{id:'a',status:'pending',dependencies:[]},{id:'b',status:'pending',dependencies:['a']}]);
const dispatch={id:'1',type:'dispatch',taskId:'a',attemptId:'x',targetId:'local',policyDigest:'policy'};
const finish={id:'2',type:'worker-finished',taskId:'a',attemptId:'x',candidateDigest:'candidate'};
const pass={id:'3',type:'verification-passed',taskId:'a',attemptId:'x',receipt:{taskId:'a',attemptId:'x',candidateDigest:'candidate',policyDigest:'policy',result:'pass',exitCode:0}};
test('simulated workflow requires verification before dependency unlock',()=>{
 const mock=new MockHarness();
 let s=applyEvent(init(),dispatch); mock.start(dispatch);
 assert.throws(()=>applyEvent(s,{...dispatch,id:'other',taskId:'b',attemptId:'y'}));
 mock.finish('x'); s=applyEvent(s,finish);
 assert.equal(s.tasks[0].status,'verifying');
 s=applyEvent(s,pass);
 assert.equal(s.tasks[0].status,'accepted');
 s=applyEvent(s,{...dispatch,id:'4',taskId:'b',attemptId:'y'});
 assert.equal(s.active.taskId,'b');
});
test('duplicate event is idempotent and conflicting event rejected',()=>{
 const s=applyEvent(init(),dispatch);
 assert.equal(applyEvent(s,dispatch),s);
 assert.throws(()=>applyEvent(s,{...dispatch,targetId:'different'}));
});
test('stale or mismatched receipts cannot accept',()=>{
 const s=applyEvent(applyEvent(init(),dispatch),finish);
 for(const patch of [{candidateDigest:'other'},{policyDigest:'other'},{attemptId:'old'},{exitCode:1},{result:'fail'}])
 assert.throws(()=>applyEvent(s,{...pass,receipt:{...pass.receipt,...patch}}));
 assert.throws(()=>applyEvent(s,{...pass,attemptId:'old'}));
 assert.equal(s.tasks[0].status,'verifying');
});
test('worker report alone cannot accept',()=>assert.throws(()=>applyEvent(applyEvent(init(),dispatch),pass)));
test('confirmed stop blocks task and rejects late completion',()=>{
 const s=applyEvent(applyEvent(init(),dispatch),{id:'stop',type:'confirmed-stopped',taskId:'a',attemptId:'x'});
 assert.equal(s.tasks[0].status,'blocked');
 assert.throws(()=>applyEvent(s,finish));
});
test('mock rejects duplicate launch',()=>{
 const m=new MockHarness();m.start(dispatch);assert.throws(()=>m.start(dispatch));
});
