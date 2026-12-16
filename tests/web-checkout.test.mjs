import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Board } from '../src/web/board.mjs';
import { checkoutIdentity } from '../src/web/checkout.mjs';

const run=(id,key)=>({requestId:'request-'+id,sessionId:'chat-'+id,selection:{provider:'fixture',model:'fixture'},checkoutKey:key});
function setup(t){
  const root=realpathSync(mkdtempSync(join(tmpdir(),'supervisor-checkout-')));
  const board=new Board(join(root,'state'));
  t.after(()=>{board.close();rmSync(root,{recursive:true,force:true});});
  return {board,root};
}
const find=(board,workspace,id)=>board.read(workspace).find(x=>x.id===id);
const reserve=(board,workspace,id,key)=>{
  board.add(workspace,id,id);
  const rev=board.linkChat(workspace,id,find(board,workspace,id).revision,'chat-'+id);
  return board.reserveRun(workspace,id,rev,run(id,key));
};
test('checkout identity converges on one canonical Git root across its directories and symlink aliases',async t=>{
  const {root}=setup(t);
  const a=join(root,'repo'), child=join(a,'subdir'), alias=join(root,'alias'), plain=join(root,'plain');
  mkdirSync(child,{recursive:true});mkdirSync(plain);symlinkSync(child,alias);
  execFileSync('git',['init','-q',a]);
  assert.equal(await checkoutIdentity(a),a);
  assert.equal(await checkoutIdentity(child),a);
  assert.equal(await checkoutIdentity(alias),a);
  assert.equal(await checkoutIdentity(plain),plain);
  await assert.rejects(checkoutIdentity(join(root,'does-not-exist')),/checkout identity/);
});
test('checkout writer lease is transactional across workspaces and handles overlap, restart and uncertain completion',t=>{
  const {board,root}=setup(t);
  const key=join(root,'repo');
  reserve(board,'a','first',key);
  assert.throws(()=>reserve(board,'b','same',key),/already has.*run|checkout is already/i);
  assert.throws(()=>reserve(board,'b','nested',join(key,'nested')),/already has.*run|checkout is already/i);
  reserve(board,'b','independent',join(root,'other'));
  board.updateRun('a','first','request-first','attention',{holdLease:true});
  assert.equal(board.findRun('chat-first','request-first').task.run.phase,'attention');
  const opened=new Board(join(root,'state'));
  try{
    assert.throws(()=>reserve(opened,'c','restarted',key),/already has.*run|checkout is already/i);
    assert.equal(opened.releaseRunLease('a','first','wrong'),false);
    assert.equal(opened.releaseRunLease('a','first','request-first'),true);
    reserve(opened,'d','after',key);
    assert.equal(opened.releaseRunLease('d','after','request-after'),false);
    opened.updateRun('d','after','request-after','review');
    reserve(opened,'e','next',key);
  } finally {opened.close();}
});
test('native running or starting tasks protect prerequisites transactionally',t=>{
  const {board,root}=setup(t);
  const details={description:'',acceptance:'',note:''};
  board.add('alpha','prereq','Prerequisite');
  board.add('alpha','main','Main',['prereq']);
  board.add('alpha','other','Other');
  board.done('alpha','prereq');
  const rev=board.linkChat('alpha','main',find(board,'alpha','main').revision,'chat-main');
  board.reserveRun('alpha','main',rev,run('main',join(root,'repo')));
  assert.equal(find(board,'alpha','main').status,'pending');
  assert.throws(()=>board.reopen('alpha','prereq'),/dependent/);
  assert.throws(()=>board.edit('alpha','main',find(board,'alpha','main').revision,'Main',['other'],details),/prerequisites/);
  board.updateRun('alpha','main','request-main','running');
  assert.throws(()=>board.reopen('alpha','prereq'),/dependent/);
  assert.deepEqual(find(board,'alpha','main').dependencies,['prereq']);
});
