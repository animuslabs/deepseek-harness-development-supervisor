// Explicit allowlist: do not forward raw transcripts, credentials or arbitrary workspace metadata.
const bounded=(value,max,label)=>{
  if(typeof value!=='string' || !value.trim() || value.length>max) throw new Error('invalid '+label);
  return value;
};
export function buildControllerContext({workspaceId,revision,goal,state}) {
  if(!Number.isSafeInteger(revision)||revision<0) throw new Error('invalid revision');
  if(!Array.isArray(state.tasks)||state.tasks.length>1000) throw new Error('invalid task count');
  return {
    version:1,
    workspaceId:bounded(workspaceId,256,'workspace'),
    revision,
    goal:bounded(goal,24000,'goal'),
    tasks:state.tasks.map(t=>({
      id:bounded(t.id,256,'task id'),status:t.status,
      dependencies:t.dependencies.map(d=>bounded(d,256,'dependency'))
    })),
    active:state.active?{taskId:state.active.taskId,attemptId:state.active.attemptId}:null
  };
}
