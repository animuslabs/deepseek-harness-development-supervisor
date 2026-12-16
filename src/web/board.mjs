import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { closeSync, lstatSync, mkdirSync, openSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { nextTask, validateTasks } from '../domain/tasks.mjs';

export const taskId = /^[a-z][a-z0-9-]{0,31}$/;
export const roles = Object.freeze(['controller','developer','reviewer','verifier']);
export class BoardRejection extends Error {}
const rejected = message => { throw new BoardRejection(message); };

const detailLimits = {description:3000,acceptance:2000,note:1000};
export const emptyDetails = Object.freeze({description:'',acceptance:'',note:''});
const normalizedDetails = input => {
  if (!input || typeof input!=='object' || Array.isArray(input) ||
      Object.keys(input).length!==3 || Object.keys(detailLimits).some(key=>!Object.hasOwn(input,key))) {
    rejected('Enter task details as plain text.');
  }
  return Object.fromEntries(Object.entries(detailLimits).map(([field,limit])=>{
    const value=input[field];
    if(typeof value!=='string'||value.length>limit||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) rejected('One of the task details is too long or contains unsupported characters.');
    return [field,value.trim()];
  }));
};
function validateTitle(title){
  if (typeof title!=='string' || !title.trim() || title.length>120 || /[\x00-\x1f\x7f]/.test(title)) {
    rejected('Enter a task title of 1–120 characters.');
  }
}
function checkDependencies(tasks,dependencies){
  if (!Array.isArray(dependencies) || dependencies.length>10 || new Set(dependencies).size!==dependencies.length ||
      dependencies.some(dep=>!tasks.some(task=>task.id===dep))) rejected('Choose up to 10 existing prerequisites.');
}
function checkRevision(task,revision){
  if(revision!==undefined&&(task.revision??null)!==revision) rejected('This task changed. Refresh the board and try again.');
}
function touch(task){
  task.revision=randomUUID();
  task.updatedAt=new Date().toISOString();
}
function needsWork(tasks,task){
  return task.dependencies.some(dep=>!tasks.some(t=>t.id===dep&&t.status==='done'));
}
const runInFlight=task=>['starting','running'].includes(task.run?.phase);
const overlaps=(a,b)=>a===b||a.startsWith(b.endsWith('/')?b:b+'/')||b.startsWith(a.endsWith('/')?a:a+'/');
const mapTask = t=>({...t,status:t.status==='done'?'accepted':t.status==='pending'&&!t.run?'pending':'blocked'});
export const nextBoardTask=tasks=>nextTask(tasks.map(mapTask));

export class Board {
  #db;
  constructor(dir) {
    if (typeof dir !== 'string' || !isAbsolute(dir)) throw new Error('absolute stateDir required');
    mkdirSync(dir, {recursive:true, mode:0o700});
    if (!lstatSync(dir).isDirectory()) throw new Error('stateDir must not be a symlink');
    const file=join(dir, 'manual-board.sqlite3');
    try { closeSync(openSync(file,'wx',0o600)); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    if (!lstatSync(file).isFile()) throw new Error('board must be a regular file');
    this.#db=new DatabaseSync(file);
    try {
      this.#db.exec(`PRAGMA busy_timeout=2000;
        CREATE TABLE IF NOT EXISTS manual_board (
          workspace TEXT PRIMARY KEY NOT NULL,
          tasks TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS workspace_routes (
          workspace TEXT NOT NULL, role TEXT NOT NULL,
          provider TEXT NOT NULL, model TEXT NOT NULL,
          PRIMARY KEY(workspace,role)
        );
        CREATE TABLE IF NOT EXISTS checkout_leases (
          checkout TEXT PRIMARY KEY NOT NULL,
          workspace TEXT NOT NULL, task TEXT NOT NULL, request_id TEXT NOT NULL UNIQUE
        );`);
    } catch (error) { this.#db.close(); throw error; }
  }
  read(workspace) {
    const row=this.#db.prepare('SELECT tasks FROM manual_board WHERE workspace = ?').get(workspace);
    return row ? JSON.parse(row.tasks) : [];
  }
  #change(workspace, action) {
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const tasks=this.read(workspace);
      const message=action(tasks);
      this.#db.prepare(`INSERT INTO manual_board(workspace,tasks) VALUES (?,?)
        ON CONFLICT(workspace) DO UPDATE SET tasks=excluded.tasks`).run(workspace,JSON.stringify(tasks));
      this.#db.exec('COMMIT');
      return message;
    } catch(error) {
      this.#db.exec('ROLLBACK');
      throw error;
    }
  }
  add(workspace,id,title,dependencies=[],details=emptyDetails) {
    validateTitle(title);
    const fields=normalizedDetails(details);
    if (id!==undefined && (typeof id!=='string' || !taskId.test(id))) rejected('Use a lowercase task ID.');
    return this.#change(workspace,tasks=>{
      if (tasks.length>=100) rejected('This workspace already has 100 tasks.');
      const used=new Set(tasks.map(task=>task.id));
      const automatic=id===undefined;
      if (automatic) {
        const base=title.normalize('NFKD').replace(/\p{Mark}+/gu,'').toLowerCase()
          .replace(/[^a-z0-9]+/g,'-').replace(/^[^a-z]+/,'').slice(0,32).replace(/-+$/,'') || 'task';
        id=base;
        for(let n=2;used.has(id);n++){
          const suffix='-'+n;
          id=base.slice(0,32-suffix.length).replace(/-+$/,'')+suffix;
        }
      } else if (used.has(id)) rejected('That task ID already exists here.');
      checkDependencies(tasks,dependencies);
      const task={id,title:title.trim(),dependencies,status:'pending',details:fields};
      touch(task);
      tasks.push(task);
      return automatic?'Task added.':`Added ${id}.`;
    });
  }
  edit(workspace,id,revision,title,dependencies,details) {
    validateTitle(title);
    const fields=normalizedDetails(details);
    return this.#change(workspace,tasks=>{
      const task=tasks.find(t=>t.id===id);
      if(!task) rejected('That task does not exist in this workspace.');
      checkRevision(task,revision);
      checkDependencies(tasks,dependencies);
      if(runInFlight(task) && (dependencies.length!==task.dependencies.length||
          dependencies.some(dep=>!task.dependencies.includes(dep)))) rejected('Wait for the agent turn to settle before editing its prerequisites.');
      Object.assign(task,{title:title.trim(),dependencies,details:fields});
      try { validateTasks(tasks.map(mapTask)); } catch { rejected('These prerequisites would create a dependency loop.'); }
      if(['done','in-progress'].includes(task.status)&&needsWork(tasks,task)) rejected('Pause or reopen this task before giving it unfinished prerequisites.');
      touch(task);
      return 'Task saved.';
    });
  }
  transition(workspace,id,action,revision) {
    return this.#change(workspace,tasks=>{
      const task=tasks.find(task=>task.id===id);
      if(!task) rejected('That task does not exist in this workspace.');
      checkRevision(task,revision);
      if(['starting','running'].includes(task.run?.phase) && ['done','delete','start','pause','resume','reopen'].includes(action)) {
        rejected('The linked agent turn has not settled yet. Check its chat before changing the task status.');
      }
      switch(action){
        case 'start':
          if(task.status!=='pending') rejected('Only a ready task can be started.');
          if(needsWork(tasks,task)) rejected('Finish this task’s prerequisites first.');
          task.status='in-progress';
          break;
        case 'pause':
          if(task.status!=='in-progress') rejected('Only an in-progress task can be paused.');
          task.status='paused';
          break;
        case 'resume':
          if(task.status!=='paused') rejected('Only a paused task can be resumed.');
          if(needsWork(tasks,task)) rejected('Finish this task’s prerequisites first.');
          task.status='in-progress';
          break;
        case 'done':
          if(task.status==='done') return `${id} is already marked done manually.`;
          if(needsWork(tasks,task)) rejected('Finish this task’s dependencies first.');
          task.status='done';
          break;
        case 'reopen':
          if(tasks.some(row=>(['done','in-progress'].includes(row.status)||runInFlight(row))&&row.dependencies.includes(id))) {
            rejected('Reopen completed dependent tasks first, or pause dependent work that has started.');
          }
          task.status='pending';
          break;
        case 'delete':
          if(task.run&&this.#db.prepare('SELECT 1 FROM checkout_leases WHERE request_id=?').get(task.run.requestId)){
            rejected('Reconcile the unfinished checkout lease before deleting this task.');
          }
          if(task.status==='in-progress') rejected('Pause tracking before deleting this task.');
          if(tasks.some(row=>row.dependencies.includes(id))) rejected('Another task is waiting on this one. Remove the dependency from that task first.');
          tasks.splice(tasks.indexOf(task),1);
          return 'Task deleted.';
        default:
          rejected('Unknown task action.');
      }
      touch(task);
      return {start:'Tracking started. No agent was launched.',pause:'Tracking paused. Harness chats were not stopped.',
        resume:'Tracking resumed. No agent was launched.',done:`Marked ${id} done manually. No verification ran.`,
        reopen:`Reopened ${id}.`}[action];
    });
  }
  done(workspace,id) { return this.transition(workspace,id,'done'); }
  reopen(workspace,id) { return this.transition(workspace,id,'reopen'); }
  reserveRun(workspace,id,revision,run){
    return this.#change(workspace,tasks=>{
      const task=tasks.find(t=>t.id===id);
      if(!task)rejected('This task no longer exists.');
      checkRevision(task,revision);
      if(task.run)rejected('This task already has an agent attempt. Continue in its linked chat.');
      if(!['pending','in-progress'].includes(task.status)||needsWork(tasks,task))rejected('Only a ready or in-progress task can run.');
      if(task.chatId!==run.sessionId)rejected('This task is not linked to that chat.');
      if(run.checkoutKey!==undefined) {
        if(typeof run.checkoutKey!=='string'||!isAbsolute(run.checkoutKey)) rejected('No canonical checkout identity is available for this run.');
        const leased=this.#db.prepare('SELECT checkout FROM checkout_leases').all();
        if(leased.some(row=>overlaps(row.checkout,run.checkoutKey))) rejected('This checkout is already held by a Supervisor run. Wait for it to settle or reconcile it first.');
        // Upgrades cannot infer a checkout key for old active runs. Refuse new managed writers
        // until any unkeyed attempt still marked active has been reconciled.
        const old=this.#db.prepare(`SELECT 1 FROM manual_board, json_each(manual_board.tasks) AS task
          WHERE json_extract(task.value,'$.run.phase') IN ('starting','running')
            AND json_extract(task.value,'$.run.checkoutKey') IS NULL LIMIT 1`).get();
        if(old)rejected('Reconcile an unfinished run from before checkout locking before starting a new run.');
        this.#db.prepare('INSERT INTO checkout_leases VALUES (?,?,?,?)').run(run.checkoutKey,workspace,id,run.requestId);
      }
      task.run={...run,phase:'starting',startedAt:new Date().toISOString()};
      touch(task);
      return task.revision;
    });
  }
  updateRun(workspace,id,requestId,phase,{holdLease=false}={}){
    return this.#change(workspace,tasks=>{
      const task=tasks.find(t=>t.id===id);
      if(!task||task.run?.requestId!==requestId||!['starting','running'].includes(task.run.phase))return false;
      if(task.run.phase===phase)return false;
      task.run.phase=phase;
      if(phase!=='running')task.run.settledAt=new Date().toISOString();
      if(['review','stopped'].includes(phase)&&!holdLease) {
        this.#db.prepare('DELETE FROM checkout_leases WHERE workspace=? AND task=? AND request_id=?').run(workspace,id,requestId);
      }
      touch(task);
      return true;
    });
  }
  findRun(sessionId,requestId){
    const hits=this.#db.prepare(`SELECT manual_board.workspace AS workspace,task.value AS record
      FROM manual_board, json_each(manual_board.tasks) AS task
      WHERE json_extract(task.value,'$.run.sessionId')=? AND json_extract(task.value,'$.run.requestId')=? LIMIT 2`).all(sessionId,requestId);
    return hits.length===1?{workspace:hits[0].workspace,task:JSON.parse(hits[0].record)}:null;
  }
  hasRunLease(requestId){
    return !!this.#db.prepare('SELECT 1 FROM checkout_leases WHERE request_id=?').get(requestId);
  }
  releaseRunLease(workspace,id,requestId){
    return this.#change(workspace,tasks=>{
      const task=tasks.find(t=>t.id===id);
      if(!task||task.run?.requestId!==requestId||runInFlight(task))return false;
      const result=this.#db.prepare('DELETE FROM checkout_leases WHERE workspace=? AND task=? AND request_id=?').run(workspace,id,requestId);
      return result.changes===1;
    });
  }
  linkChat(workspace,id,revision,sessionId){
    return this.#change(workspace,tasks=>{
      const task=tasks.find(t=>t.id===id);
      if(!task)rejected('This task was removed before its new chat could be linked.');
      checkRevision(task,revision);
      if(task.chatId)rejected('This task already has a linked chat.');
      if(tasks.some(other=>other.chatId===sessionId))rejected('That chat is already linked to another task.');
      task.chatId=sessionId;
      touch(task);
      return task.revision;
    });
  }
  preferences(workspace) {
    return Object.fromEntries(this.#db.prepare('SELECT role,provider,model FROM workspace_routes WHERE workspace = ? ORDER BY role')
      .all(workspace).map(({role,provider,model})=>[role,{provider,model}]));
  }
  saveRoute(workspace,role,route) {
    if (!roles.includes(role)) rejected('Unknown Supervisor role.');
    if (route===null) this.#db.prepare('DELETE FROM workspace_routes WHERE workspace = ? AND role = ?').run(workspace,role);
    else this.#db.prepare(`INSERT INTO workspace_routes(workspace,role,provider,model) VALUES (?,?,?,?)
      ON CONFLICT(workspace,role) DO UPDATE SET provider=excluded.provider,model=excluded.model`).run(workspace,role,route.provider,route.model);
  }
  close() { this.#db.close(); }
}

export function boardText(tasks) {
  if (!tasks.length) return 'No tasks yet. Use /supervisor add <id> <title>.';
  const next=nextBoardTask(tasks);
  return [
    ...tasks.map(t=>`${t.status==='done'?'done (manual)':t.status} | ${t.id} | ${t.title}${t.dependencies.length?' | after '+t.dependencies.join(', '):''}`),
    next ? 'Next unblocked task: '+next : 'No pending task is unblocked.',
  ].join('\n');
}
