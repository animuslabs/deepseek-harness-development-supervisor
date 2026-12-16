import { randomUUID } from 'node:crypto';
import { BoardRejection } from './board.mjs';

const reject=message=>{throw new BoardRejection(message);};

/** A task chat is always minted by the native Session Controller; callers cannot supply a Session ID. */
export function createTaskChats({board,registry,workspaceFor,controller,agentFor,isArchived=()=>false}){
  const creating=new Set();
  const turns=new Map();
  const taskFor=(workspace,id)=>board.read(workspace).find(task=>task.id===id);
  function member(workspace,sessionId){
    if(isArchived(sessionId))return false;
    const matches=registry.list().filter(row=>row.sessionIds.includes(sessionId));
    return matches.length===1&&matches[0].id===workspace;
  }
  function status(workspace,sessionId){
    if(!member(workspace,sessionId))return 'unavailable';
    const agent=agentFor(sessionId);
    if(!agent)return 'not-attached';
    if(agent.id!==sessionId||workspaceFor(agent)!==workspace)return 'unavailable';
    return agent.status==='running'?'running':agent.status==='idle'?'idle':'unavailable';
  }
  return {
    snapshot(workspace){
      return board.read(workspace).filter(task=>task.chatId).map(task=>({
        id:task.id,state:status(workspace,task.chatId),
        stopToken:this.stopToken(workspace,task.chatId),
      }));
    },
    observeEvent(session,event){
      const id=session.header.id;
      if(event.type==='turn/start')turns.set(id,{session,turn:event.data.turn,token:randomUUID()});
      if(event.type==='turn/end'){
        const current=turns.get(id);
        if(current?.session===session&&current.turn===event.data.turn)turns.delete(id);
      }
    },
    observeDisposal(agent){
      if(turns.get(agent.id)?.session===agent.session)turns.delete(agent.id);
    },
    stopToken(workspace,sessionId){
      if(status(workspace,sessionId)!=='running')return null;
      const current=turns.get(sessionId);
      return current&&current.session===agentFor(sessionId)?.session?current.token:null;
    },
    async open(workspace,id,revision,signal){
      const task=taskFor(workspace,id);
      if(!task)reject('That task does not exist in this workspace.');
      if((task.revision??null)!==revision)reject('This task changed. Refresh the board and try again.');
      if(task.chatId){
        if(status(workspace,task.chatId)==='unavailable')reject('The linked chat is no longer available in this workspace.');
        return {sessionId:task.chatId,created:false,revision:task.revision??null};
      }
      if(!['pending','in-progress'].includes(task.status)||task.dependencies.some(dep=>taskFor(workspace,dep)?.status!=='done')){
        reject('Finish prerequisites or resume tracking before creating a task chat.');
      }
      const key=JSON.stringify([workspace,id]);
      if(creating.has(key))reject('A chat is already being created for this task.');
      if(signal?.aborted)reject('Request cancelled.');
      creating.add(key);
      try {
        const {sessionId}=await controller.create({workspaceId:workspace});
        if(typeof sessionId!=='string'||!member(workspace,sessionId))reject('Harness didn’t attach the new chat to this workspace.');
        const chatRevision=board.linkChat(workspace,id,revision,sessionId);
        return {sessionId,created:true,revision:chatRevision};
      } finally {creating.delete(key);}
    },
    isRunning(workspace,task){return !!task.chatId&&status(workspace,task.chatId)==='running';},
    stop(workspace,id,revision,turnToken){
      const task=taskFor(workspace,id);
      if(!task||(task.revision??null)!==revision)reject('This task changed. Refresh the board and try again.');
      if(task.run?.phase==='starting')reject('The submitted turn is still starting. Wait for Agent running, or check the linked chat.');
      if(!task.chatId||status(workspace,task.chatId)!=='running'){
        reject('No active turn found in this task’s linked chat.');
      }
      if(!turnToken||this.stopToken(workspace,task.chatId)!==turnToken)
        reject('The active turn changed. Close the confirmation and check the linked chat.');
      controller.cancel({sessionId:task.chatId});
      return 'Stop requested in the linked Harness chat. This does not undo work already done.';
    },
  };
}
