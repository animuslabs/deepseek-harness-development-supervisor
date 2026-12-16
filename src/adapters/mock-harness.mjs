// Simulation only; no real sessions, tools, credentials or filesystem writes.
export class MockHarness {
  #attempts = new Map();
  start({attemptId,targetId}) {
    if (typeof attemptId !== 'string' || !attemptId || typeof targetId !== 'string' || !targetId) throw new Error('invalid dispatch');
    if (this.#attempts.has(attemptId)) throw new Error('duplicate start');
    this.#attempts.set(attemptId,{targetId,status:'running'});
  }
  finish(attemptId) {
    const a = this.#attempts.get(attemptId);
    if (!a || a.status !== 'running') throw new Error('not running');
    a.status = 'finished';
  }
  status(attemptId) { return this.#attempts.get(attemptId)?.status ?? 'unknown'; }
}
