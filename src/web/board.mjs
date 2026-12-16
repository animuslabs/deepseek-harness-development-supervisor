import { DatabaseSync } from 'node:sqlite';
import { closeSync, lstatSync, mkdirSync, openSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { nextTask } from '../domain/tasks.mjs';

export const taskId = /^[a-z][a-z0-9-]{0,31}$/;
export const roles = Object.freeze(['controller','developer','reviewer','verifier']);
export class BoardRejection extends Error {}
const rejected = message => { throw new BoardRejection(message); };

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
  add(workspace,id,title,dependencies=[]) {
    if (typeof title !== 'string' || !title.trim() || title.length > 120 || /[\x00-\x1f\x7f]/.test(title)) {
      rejected('Enter a task title of 1–120 characters.');
    }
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
      if (!Array.isArray(dependencies) || dependencies.length>10 || new Set(dependencies).size!==dependencies.length ||
          dependencies.some(dep=>!tasks.some(task=>task.id===dep))) rejected('Use up to 10 distinct existing dependency IDs.');
      tasks.push({id,title:title.trim(),dependencies,status:'pending'});
      return automatic?'Task added.':`Added ${id}.`;
    });
  }
  done(workspace,id) {
    return this.#change(workspace,tasks=>{
      const task=tasks.find(task=>task.id===id);
      if (!task) rejected('That task does not exist in this workspace.');
      if (task.status==='done') return `${id} is already marked done manually.`;
      if (task.dependencies.some(dep=>!tasks.some(t=>t.id===dep&&t.status==='done'))) rejected('Finish this task’s dependencies first.');
      task.status='done';
      return `Marked ${id} done manually. No verification ran.`;
    });
  }
  reopen(workspace,id) {
    return this.#change(workspace,tasks=>{
      const task=tasks.find(task=>task.id===id);
      if (!task) rejected('That task does not exist in this workspace.');
      if (tasks.some(row=>row.status==='done'&&row.dependencies.includes(id))) {
        rejected('Reopen completed dependent tasks first.');
      }
      task.status='pending';
      return `Reopened ${id}.`;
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
  const next=nextTask(tasks.map(t=>({...t,status:t.status==='done'?'accepted':'pending'})));
  return [
    ...tasks.map(t=>`${t.status==='done'?'done (manual)':'pending'} | ${t.id} | ${t.title}${t.dependencies.length?' | after '+t.dependencies.join(', '):''}`),
    next ? 'Next unblocked task: '+next : 'No pending task is unblocked.',
  ].join('\n');
}
