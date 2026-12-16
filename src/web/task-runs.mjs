import { randomUUID } from 'node:crypto';
import { BoardRejection } from './board.mjs';

const deny=message=>{throw new BoardRejection(message);};
const sameRoute=(a,b)=>a?.provider===b?.provider&&a?.model===b?.model&&
  (a?.reasoningEffort??null)===(b?.reasoningEffort??null);
const terminalPhase=kind=>kind==='completed'?'review':kind==='aborted'?'stopped':'attention';
const validEffort=value=>typeof value==='string'&&value.length>0&&value.length<=80&&/^[a-zA-Z0-9._-]+$/.test(value);
export function formatTaskBrief(task){
  const sections=[`Task: ${task.title}`, 'Implement the task in this Harness workspace. Respect the workspace’s instructions and permission prompts. Report what changed, the exact checks you ran, and any failures or blockers. Do not mark the Supervisor task done.'];
  for(const [key,label] of [['description','Description'],['acceptance','Acceptance criteria'],['note','Progress notes']]){
    if(task.details?.[key])sections.push(label+':\n'+task.details[key]);
  }
  return sections.join('\n\n');
}

export function createTaskRuns({board,chats,workspaceFor,agentFor,controller,catalog,resolveRoute,checkoutFor,now=Date.now}){
  const previews=new Map();
  const active=new Map();
  const stale=new Map();
  const queued=(agent,requestId)=>[...agent.inbox.nextTurn,...agent.inbox.nextStep].some(message=>message.source?.rpcId===requestId);
  function recover(agent,message,turn){
    const requestId=message.source?.rpcId;
    if(!requestId)return;
    const run=board.findRun?.(agent.id,requestId);
    if(run)stale.set(agent.id,{...run,agent,turn,requestId});
  }
  const taskFor=(workspace,id)=>board.read(workspace).find(t=>t.id===id);
  function checkedTask(workspace,id,rev){
    const task=taskFor(workspace,id);
    if(!task||(task.revision??null)!==rev)deny('The task changed. Open a fresh run preview.');
    if(task.run)deny('This task already has an agent attempt. Continue in its linked chat.');
    if(!['pending','in-progress'].includes(task.status)||task.dependencies.some(d=>taskFor(workspace,d)?.status!=='done')){
      deny('Finish prerequisites or resume tracking before running this task.');
    }
    return task;
  }
  async function checkedRoute(selection,available){
    const provider=available.groups?.find(p=>p.id===selection?.provider);
    const model=provider?.models.find(m=>m.id===selection.model);
    if(!model)deny('The selected model is not available. Update the Developer model in Supervisor Settings or the default in Harness.');
    return {provider:provider.id,model:model.id,
      ...(validEffort(selection.reasoningEffort)?{reasoningEffort:selection.reasoningEffort}:{}),
    };
  }
  function finish(entry,phase){
    board.updateRun(entry.workspace,entry.id,entry.requestId,phase);
    active.delete(entry.sessionId);
  }
  function relevant(entry,agent){return entry&&entry.agent===agent&&workspaceFor(agent)===entry.workspace;}
  return {
    async preview(workspace,id,revision,signal){
      const task=checkedTask(workspace,id,revision);
      const available=await catalog();
      const pref=board.preferences(workspace).developer;
      const selection=await checkedRoute(pref??available.default,available);
      checkedTask(workspace,id,revision);
      if(signal?.aborted)deny('Request cancelled.');
      const time=now();
      for(const [k,v] of previews)if(v.expires<=time)previews.delete(k);
      if(previews.size>=64)previews.delete(previews.keys().next().value);
      const token=randomUUID();
      const entry={workspace,id,revision,selection,brief:formatTaskBrief(task),expires:time+5*60*1000};
      previews.set(token,entry);
      return {token,brief:entry.brief,selection,source:pref?'workspace Developer preference':'Harness default',expiresAt:new Date(entry.expires).toISOString()};
    },
    async start(workspace,id,revision,token,signal){
      const ticket=previews.get(token);
      if(!ticket||ticket.workspace!==workspace||ticket.id!==id||ticket.revision!==revision||ticket.expires<=now()){
        deny('This run preview expired. Preview the task again.');
      }
      // A token can produce at most one admission attempt. No background replay on an ambiguous result.
      previews.delete(token);
      checkedTask(workspace,id,revision);
      await checkedRoute(ticket.selection,await catalog());
      await resolveRoute(ticket.selection,signal);
      if(signal?.aborted)deny('Request cancelled before sending.');
      const chat=await chats.open(workspace,id,revision,signal);
      const agent=agentFor(chat.sessionId);
      if(!agent||workspaceFor(agent)!==workspace)deny('Open the linked chat in Harness first, then preview the run again.');
      const requestId=randomUUID();
      const entry={workspace,id,requestId,agent,sessionId:chat.sessionId,selection:ticket.selection,turn:null};
      if(active.has(chat.sessionId))deny('This chat already has a Supervisor run.');
      // Maintenance claims the genuinely idle native agent while the specific prompt is admitted.
      // Harness will start the queued input only after this call releases the idle reservation.
      const checkoutKey=checkoutFor?await checkoutFor(agent):undefined;
      if(checkoutFor&&!checkoutKey)deny('Could not establish a canonical checkout for this task.');
      await agent.runMaintenance(async maintenanceSignal=>{
        const admissionSignal=AbortSignal.any([signal,maintenanceSignal].filter(Boolean));
        if(admissionSignal.aborted)deny('Request cancelled before sending.');
        if(agentFor(chat.sessionId)!==agent||workspaceFor(agent)!==workspace||
           agent.inbox.nextTurn.length||agent.inbox.nextStep.length)deny('The linked chat has other pending work. Open it in Harness before trying again.');
        board.reserveRun(workspace,id,chat.revision,{requestId,sessionId:chat.sessionId,selection:ticket.selection,checkoutKey});
        active.set(chat.sessionId,entry);
        try{
          agent.model.select(ticket.selection);
          const receipt=await controller.prompt({sessionId:chat.sessionId,requestId,mode:'queue',
            content:[{type:'text',text:ticket.brief}]},admissionSignal);
          if(receipt?.accepted!==true)throw Error('Native admission was not confirmed');
        } catch {
          // Native acceptance may be uncertain. Keep a rejection guard for any matching
          // input already in the inbox; another task or chat input is never rejected.
          entry.rejectUncertain=true;
          const uncertain=queued(agent,entry.requestId)||entry.turn!==null;
          board.updateRun(entry.workspace,entry.id,entry.requestId,'attention',{holdLease:uncertain});
          if(!uncertain){
            active.delete(entry.sessionId);
            board.releaseRunLease?.(entry.workspace,entry.id,entry.requestId);
          }
          deny('Harness did not confirm the submission. Check the linked chat; Supervisor will not resend this task automatically.');
        }
      });
      return {sessionId:chat.sessionId};
    },
    observeClaim(agent,message,turn){
      const entry=active.get(agent.id);
      if(entry?.agent===agent&&message.source?.rpcId===entry.requestId){entry.turn=turn;return;}
      recover(agent,message,turn);
    },
    observeDiscard(agent,message){
      const entry=active.get(agent.id);
      if(entry?.agent===agent&&message.source?.rpcId===entry.requestId){
        if(entry.turn===null){
          finish(entry,'stopped');
          board.releaseRunLease?.(entry.workspace,entry.id,entry.requestId);
        }
        // Once the native turn is claimed, only its own terminal event can settle it.
        return;
      }
      if(message.source?.rpcId){
        const persisted=board.findRun?.(agent.id,message.source.rpcId);
        if(persisted){
          board.updateRun(persisted.workspace,persisted.task.id,message.source.rpcId,'attention');
          board.releaseRunLease?.(persisted.workspace,persisted.task.id,message.source.rpcId);
        }
      }
    },
    allowStep(agent,turn,selection,messages=[]){
      if(!stale.has(agent.id)){
        const entry=active.get(agent.id);
        for(const message of messages){
          if(entry?.agent===agent&&message.source?.rpcId===entry.requestId){entry.turn=turn;continue;}
          recover(agent,message,turn);
        }
      }
      const old=stale.get(agent.id);
      if(old?.agent===agent&&old.turn===turn)return false;
      const entry=active.get(agent.id);
      if(!entry||entry.turn!==turn)return true;
      return !entry.rejectUncertain&&relevant(entry,agent)&&sameRoute(entry.selection,selection);
    },
    observeEvent(session,event){
      const old=stale.get(session.header.id);
      if(old?.agent.session===session&&event.type==='turn/end'&&old.turn===event.data.turn){
        board.updateRun(old.workspace,old.task.id,old.requestId,'attention',{holdLease:true});
        if(!queued(old.agent,old.requestId))board.releaseRunLease?.(old.workspace,old.task.id,old.requestId);
        stale.delete(session.header.id);
      }
      const entry=active.get(session.header.id);
      if(!entry||entry.agent.session!==session||entry.turn!==event.data?.turn)return;
      if(event.type==='step/start'){
        entry.entered=true;
        board.updateRun(entry.workspace,entry.id,entry.requestId,'running');
      }
      if(event.type==='turn/end'){
        const phase=entry.rejectUncertain||event.data.reason?.kind==='completed'&&!entry.entered?
          'attention':terminalPhase(event.data.reason?.kind);
        if(queued(entry.agent,entry.requestId)){
          board.updateRun(entry.workspace,entry.id,entry.requestId,phase,{holdLease:true});
          active.delete(entry.sessionId);
        }else{
          finish(entry,phase);
          board.releaseRunLease?.(entry.workspace,entry.id,entry.requestId);
        }
      }
    },
    observeDisposal(agent){
      const entry=active.get(agent.id);
      if(entry?.agent===agent){
        board.updateRun(entry.workspace,entry.id,entry.requestId,'attention',{holdLease:true});
        active.delete(agent.id);
      }
      if(stale.get(agent.id)?.agent===agent)stale.delete(agent.id);
    },
    state(task){
      const run=task.run;
      if(!run)return null;
      const detached=['starting','running'].includes(run.phase)&&!active.has(run.sessionId);
      const phase=detached?'attention':run.phase;
      const needsAcknowledgment=detached||(phase==='attention'&&
        !!board.hasRunLease?.(run.requestId));
      return {phase,needsAcknowledgment,selection:run.selection,startedAt:run.startedAt,settledAt:run.settledAt??null};
    },
    acknowledge(workspace,id,revision){
      const task=taskFor(workspace,id);
      if(!task||task.revision!==revision||!task.run||this.state(task).phase!=='attention'){
        deny('Only an interrupted run can be acknowledged.');
      }
      if(active.has(task.chatId)||chats.isRunning(workspace,task)){
        deny('The linked chat still has an active turn. Check the chat first.');
      }
      const agent=agentFor(task.chatId);
      if(agent?.status!=='idle'||workspaceFor(agent)!==workspace||queued(agent,task.run.requestId)){
        deny('Open the linked chat to check the native queue before acknowledging this run.');
      }
      board.updateRun(workspace,id,task.run.requestId,'attention');
      board.releaseRunLease?.(workspace,id,task.run.requestId);
      return 'Interrupted state acknowledged. Continue in the linked chat when ready.';
    }
  };
}
