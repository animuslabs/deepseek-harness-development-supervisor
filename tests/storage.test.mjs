import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorkspaceStore} from '../src/storage/sqlite.mjs';
const tasks=[{id:'a',status:'pending',dependencies:[]}];
const event={id:'e',type:'dispatch',taskId:'a',attemptId:'x',targetId:'local',policyDigest:'p'};
test('state survives reopening and duplicate dispatch is idempotent',()=>{
 const dir=mkdtempSync(join(tmpdir(),'supervisor-'));
 try {
  const path=join(dir,'state.sqlite');
  let s=new WorkspaceStore(path);
  try {s.create('w','checkout-a',tasks);s.apply('w',0,event);} finally {s.close();}
  s=new WorkspaceStore(path);
  try {assert.equal(s.read('w').state.active.attemptId,'x');assert.equal(s.apply('w',0,event).revision,1);} finally {s.close();}
 } finally {rmSync(dir,{recursive:true,force:true});}
});
test('stale revision and invalid events do not change state',()=>{
 const s=new WorkspaceStore(':memory:');
 try {
  s.create('w','a',tasks);s.apply('w',0,event);
  assert.throws(()=>s.apply('w',0,{...event,id:'new'}),/revision conflict/);
  assert.throws(()=>s.apply('w',1,{...event,id:'new'}));
  assert.equal(s.read('w').revision,1);
 } finally {s.close();}
});
test('workspace isolation and duplicate checkout key rejection',()=>{
 const s=new WorkspaceStore(':memory:');
 try {
  s.create('w1','a',tasks);s.create('w2','b',tasks);
  assert.throws(()=>s.create('w3','a',tasks));
  s.apply('w1',0,event);
  assert.equal(s.read('w2').state.active,null);
 } finally {s.close();}
});
