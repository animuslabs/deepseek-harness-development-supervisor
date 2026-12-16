// The approved task contract, not the AI's rationale, defines developer authority.
import {validateProposal} from './proposals.mjs';
const strings=(v,max)=>Array.isArray(v)&&v.length>0&&v.length<=100&&v.every(s=>typeof s==='string'&&s.trim()&&s.length<=max);
export function buildDeveloperInstruction({proposal,state,contract,revision}) {
  const p=validateProposal(proposal,state);
  if(p.action!=='develop') throw new Error('not a development proposal');
  if(!Number.isSafeInteger(revision)||revision<0) throw new Error('invalid revision');
  if(!contract||contract.taskId!==p.taskId||contract.approved!==true||
     typeof contract.objective!=='string'||!contract.objective.trim()||contract.objective.length>12000||
     !strings(contract.scope,1024)||!strings(contract.acceptance,4000)) throw new Error('invalid approved contract');
  return {
    version:1,taskId:p.taskId,revision,
    objective:contract.objective,
    scope:[...contract.scope],
    acceptance:[...contract.acceptance],
    constraints:['Do not expand approved scope.','Do not alter verification policy.','Do not push, merge or deploy.','Report blockers and evidence; do not self-certify completion.']
  };
}
