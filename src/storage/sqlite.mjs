// Experimental local store. Node 22.13+ built-in SQLite; no SDK assumptions.
import { DatabaseSync } from 'node:sqlite';
import { initialState, applyEvent } from '../domain/execution.mjs';
const validId = id => typeof id === 'string' && id.trim().length > 0;
export class WorkspaceStore {
  #db;
  constructor(path) {
    this.#db = new DatabaseSync(path);
    try {
      this.#db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;');
      this.#db.exec('CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, checkout TEXT NOT NULL UNIQUE, revision INTEGER NOT NULL, state TEXT NOT NULL)');
    } catch (error) { this.#db.close(); throw error; }
  }
  #transaction(fn) {
    this.#db.exec('BEGIN IMMEDIATE');
    try { const result=fn(); this.#db.exec('COMMIT'); return result; }
    catch(error) { this.#db.exec('ROLLBACK'); throw error; }
  }
  create(id, checkout, tasks) {
    if (!validId(id) || !validId(checkout)) throw new Error('invalid workspace binding');
    const state=initialState(tasks);
    this.#db.prepare('INSERT INTO workspaces VALUES (?, ?, 0, ?)').run(id,checkout,JSON.stringify(state));
    return {revision:0,state};
  }
  read(id) {
    const row=this.#db.prepare('SELECT revision,state FROM workspaces WHERE id=?').get(id);
    if (!row) throw new Error('workspace not found');
    return {revision:row.revision,state:JSON.parse(row.state)};
  }
  apply(id, expectedRevision, event) {
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision<0) throw new Error('invalid revision');
    return this.#transaction(()=>{
      const current=this.read(id);
      // A repeated event can be acknowledged even if its original revision is stale.
      if (current.state.events.some(e=>e.id===event?.id)) {
        applyEvent(current.state,event); // checks conflicting payload
        return current;
      }
      if (current.revision!==expectedRevision) throw new Error('revision conflict');
      const state=applyEvent(current.state,event);
      const revision=current.revision+1;
      this.#db.prepare('UPDATE workspaces SET revision=?,state=? WHERE id=?').run(revision,JSON.stringify(state),id);
      return {revision,state};
    });
  }
  claimDispatch(id, expectedRevision, event) {
    if (event?.type !== 'dispatch') throw new Error('dispatch event required');
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision<0) throw new Error('invalid revision');
    return this.#transaction(()=>{
      const current=this.read(id);
      if (current.state.events.some(e=>e.id===event.id)) {
        applyEvent(current.state,event);
        return {claimed:false,revision:current.revision};
      }
      if (current.revision!==expectedRevision) throw new Error('revision conflict');
      const state=applyEvent(current.state,event);
      const revision=current.revision+1;
      this.#db.prepare('UPDATE workspaces SET revision=?,state=? WHERE id=?').run(revision,JSON.stringify(state),id);
      return {claimed:true,revision};
    });
  }
  close() { this.#db.close(); }
}
