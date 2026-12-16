// Untrusted AI output is a proposal, never an executable command.
import {nextTask} from '../domain/tasks.mjs';
const actions=new Set(['develop','hold','request-decision']);
const fields=new Set(['action','taskId','reason']);
export function validateProposal(value,state) {
  if (!value || typeof value!=='object' || Array.isArray(value) || Object.getPrototypeOf(value)!==Object.prototype) throw new Error('invalid proposal');
  if (Object.keys(value).some(k=>!fields.has(k)) || Object.keys(value).length!==3) throw new Error('unexpected proposal fields');
  const {action,taskId,reason}=value;
  if (!actions.has(action) || typeof reason!=='string' || !reason.trim() || reason.length>4000) throw new Error('invalid proposal action or reason');
  if (action==='hold') {
    if(taskId!==null) throw new Error('hold must not target task');
    return {action,taskId,reason};
  }
  if(typeof taskId!=='string' || !state.tasks.some(t=>t.id===taskId)) throw new Error('unknown task');
  if(state.active || nextTask(state.tasks)!==taskId) throw new Error('task not eligible');
  return {action,taskId,reason};
}
export function parseProposal(raw,state) {
  if(typeof raw!=='string' || Buffer.byteLength(raw,'utf8')>16384) throw new Error('invalid proposal payload');
  return validateProposal(JSON.parse(raw),state);
}
