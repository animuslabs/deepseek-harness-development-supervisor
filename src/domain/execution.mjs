// Pure reducer. Persistence and trusted event ingestion are adapter responsibilities.
import { nextTask } from './tasks.mjs';
import { validReceipt } from '../verification/receipt.mjs';

export function initialState(tasks) {
  nextTask(tasks); // validate graph
  if (tasks.some(t => t.status !== 'pending')) throw new Error('initial tasks must be pending');
  return {tasks:structuredClone(tasks),active:null,events:[],attemptIds:[]};
}
const nonempty = v => typeof v === 'string' && v.trim().length > 0;
export function applyEvent(state,event) {
  if (!event || !nonempty(event.id)) throw new Error('event id required');
  const fingerprint = JSON.stringify(event);
  const previous = state.events.find(e => e.id === event.id);
  if (previous) {
    if (previous.fingerprint !== fingerprint) throw new Error('event id conflict');
    return state;
  }
  const s = structuredClone(state);
  const task = s.tasks.find(t => t.id === event.taskId);
  if (!task) throw new Error('unknown task');
  if (event.type === 'dispatch') {
    if (s.active || nextTask(s.tasks) !== task.id) throw new Error('dispatch not eligible');
    if (!nonempty(event.attemptId) || s.attemptIds.includes(event.attemptId)) throw new Error('invalid attempt id');
    if (!nonempty(event.targetId) || !nonempty(event.policyDigest)) throw new Error('missing dispatch binding');
    s.attemptIds.push(event.attemptId);
    s.active = {taskId:task.id,attemptId:event.attemptId,targetId:event.targetId,policyDigest:event.policyDigest};
    task.status = 'running';
  } else {
    const a = s.active;
    if (!a || a.taskId !== task.id || a.attemptId !== event.attemptId) throw new Error('stale attempt');
    switch(event.type) {
      case 'worker-finished':
        if (task.status !== 'running' || !nonempty(event.candidateDigest)) throw new Error('invalid completion');
        a.candidateDigest = event.candidateDigest;
        task.status = 'verifying';
        break;
      case 'verification-passed':
        if (task.status !== 'verifying' || !validReceipt(event.receipt,a)) throw new Error('invalid verification receipt');
        task.status = 'accepted'; s.active = null;
        break;
      case 'verification-failed':
        if (task.status !== 'verifying') throw new Error('not verifying');
        task.status = 'failed'; s.active = null;
        break;
      case 'confirmed-stopped':
        if (!['running','verifying'].includes(task.status)) throw new Error('not active');
        task.status = 'blocked'; s.active = null;
        break;
      default: throw new Error('unknown event type');
    }
  }
  s.events.push({id:event.id,fingerprint});
  return s;
}
