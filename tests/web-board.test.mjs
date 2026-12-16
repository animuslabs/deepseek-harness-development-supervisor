import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Board, boardText } from '../src/web/board.mjs';
import { handler } from '../src/web/index.mjs';

test('manual board survives reopen, enforces dependencies, and isolates equal task IDs',t=>{
  const dir=mkdtempSync(join(tmpdir(),'supervisor-board-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  let board=new Board(dir);
  board.add('alpha','first','Draft');
  board.add('alpha','second','Review',['first']);
  assert.throws(()=>board.done('alpha','second'),/dependencies first/);
  assert.throws(()=>board.add('alpha','first','Duplicate'),/already exists/);
  board.add('beta','first','Separate list');
  board.done('alpha','first');
  board.close();
  board=new Board(dir);
  t.after(()=>board.close());
  assert.match(boardText(board.read('alpha')),/Next unblocked task: second/);
  assert.deepEqual(board.read('beta').map(task=>task.title),['Separate list']);
  assert.deepEqual(board.read('unregistered'),[]);
});

test('native handler binds to the same registered session and directory',t=>{
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'supervisor-command-test-')));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const board=new Board(dir);
  t.after(()=>board.close());
  const agent={id:'a',session:{header:{id:'a',cwd:dir}}};
  const rows=[{id:'workspace',path:dir,sessionIds:['a']}];
  const registry={list:()=>rows};
  assert.equal(handler(registry,board,{agent,rawInput:'add first Title'}).kind,'success');
  assert.equal(handler(registry,board,{agent,rawInput:'add second after:first Check it'}).kind,'success');
  assert.equal(handler(registry,board,{agent,rawInput:'done second'}).kind,'error');
  assert.match(handler(registry,board,{agent,rawInput:'done first'}).text,/No verification ran/);
  assert.equal(handler(registry,board,{agent:{...agent,id:'other'},rawInput:'list'}).kind,'error');
  rows.push({...rows[0],id:'ambiguous'});
  assert.equal(handler(registry,board,{agent,rawInput:'add unsafe Not admitted'}).kind,'error');
  assert.equal(board.read('workspace').length,2);
});

test('cancelled commands leave the board unchanged',t=>{
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'supervisor-abort-test-')));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const board=new Board(dir);
  t.after(()=>board.close());
  const registry={list:()=>[{id:'workspace',path:dir,sessionIds:['a']}]};
  const agent={id:'a',session:{header:{id:'a',cwd:dir}}};
  assert.equal(handler(registry,board,{agent,rawInput:'add skipped Not written',signal:AbortSignal.abort()}).kind,'error');
  assert.equal(handler(registry,board,{agent,rawInput:'add malformed after:missing Not written'}).kind,'error');
  assert.deepEqual(board.read('workspace'),[]);
});
