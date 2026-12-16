import { DatabaseSync } from 'node:sqlite';
import { closeSync, lstatSync, mkdirSync, openSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { nextTask } from '../domain/tasks.mjs';

export const taskId = /^[a-z][a-z0-9-]{0,31}$/;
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
    if (typeof id !== 'string' || !taskId.test(id) || typeof title !== 'string' || !title.trim() ||
        title.length > 120 || /[\x00-\x1f\x7f]/.test(title)) rejected('Use a lowercase task ID and a title of 1–120 characters.');
    return this.#change(workspace,tasks=>{
      if (tasks.length>=100) rejected('This workspace already has 100 tasks.');
      if (tasks.some(task=>task.id===id)) rejected('That task ID already exists here.');
      if (dependencies.length>10 || new Set(dependencies).size!==dependencies.length ||
          dependencies.some(dep=>!tasks.some(task=>task.id===dep))) rejected('Use up to 10 distinct existing dependency IDs.');
      tasks.push({id,title:title.trim(),dependencies,status:'pending'});
      return `Added ${id}.`;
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
