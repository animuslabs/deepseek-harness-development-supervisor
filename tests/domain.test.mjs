import test from 'node:test';
import assert from 'node:assert/strict';
import {nextTask} from '../src/domain/tasks.mjs';
import {decideRetry} from '../src/domain/retry.mjs';
import {selectTarget} from '../src/routing/targets.mjs';
import {reserveBudget} from '../src/policy/budget.mjs';
const task=(id,status='pending',dependencies=[])=>({id,status,dependencies});
test('blocked branch does not stop independent work',()=>assert.equal(nextTask([task('a','blocked'),task('b','pending',['a']),task('c')]),'c'));
test('accepted dependency unlocks task',()=>assert.equal(nextTask([task('a','accepted'),task('b','pending',['a'])]),'b'));
test('active writer prevents another dispatch',()=>assert.equal(nextTask([task('a','running'),task('b')]),null));
test('cycle, missing and duplicate dependencies rejected',()=>{
 for(const tasks of [[task('a','pending',['a'])],[task('a','pending',['b'])],[task('a'),task('a')],[task('a','pending',['b','b']),task('b')]]) assert.throws(()=>nextTask(tasks));
});
const retry={attempts:2,failuresInTier:1,tier:0,tierCount:2,maxAttempts:4,perTier:2,outcome:'verification-failed'};
test('escalation bounded by tiers and attempts',()=>{
 assert.equal(decideRetry(retry).action,'escalate');
 assert.equal(decideRetry({...retry,attempts:4}).reason,'attempt-limit');
 assert.equal(decideRetry({...retry,tier:1}).reason,'tiers-exhausted');
});
test('uncertain attempt never retried automatically',()=>assert.equal(decideRetry({...retry,outcome:'unknown'}).action,'hold'));
const target={id:'a',identity:'model-a',billing:'subscription',authorized:true,available:true};
const route={role:'controller',assignments:{controller:'a'},targets:[target]};
test('controller uses existing subscription reference',()=>assert.deepEqual(selectTarget(route),{status:'selected',targetId:'a'}));
test('paid fallback and same-model review blocked',()=>{
 assert.equal(selectTarget({...route,targets:[{...target,billing:'paid-api'}]}).reason,'paid-not-authorized');
 assert.equal(selectTarget({...route,excludedIdentities:['model-a']}).reason,'identity-conflict');
});
test('missing or ambiguous targets fail closed',()=>{
 assert.equal(selectTarget({...route,targets:[]}).status,'blocked');
 assert.equal(selectTarget({...route,targets:[target,target]}).status,'blocked');
});
test('budget exact boundary and invalid input',()=>{
 const b={usedCalls:0,usedUnits:2,maxCalls:1,maxUnits:3,requestedUnits:1};
 assert.deepEqual(reserveBudget(b),{allowed:true,usedCalls:1,usedUnits:3});
 assert.equal(reserveBudget({...b,requestedUnits:2}).allowed,false);
 assert.throws(()=>reserveBudget({...b,requestedUnits:NaN}));
});
