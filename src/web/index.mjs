import { checkoutIdentity } from './checkout.mjs';
import { realpathSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { Board, BoardRejection, boardText, taskId } from './board.mjs';

import { createTaskRuns } from './task-runs.mjs';
import { createTaskChats } from './task-chats.mjs';
import { apiPath, createSupervisorApi } from './api.mjs';

export const inject=['commands','workspaceRegistry'];
const usage='Usage: /supervisor [list | add <id> [after:<id>,<id>] <title> | done <id>]';
const result=(kind,text)=>({kind,text});

export function workspaceFor(registry,agent) {
  const header=agent?.session?.header;
  const id=agent?.id;
  if (typeof id!=='string' || header?.id!==id || typeof header?.cwd!=='string' || !isAbsolute(header.cwd)) return null;
  let cwd;
  try { cwd=realpathSync(header.cwd); } catch { return null; }
  const matches=registry.list().filter(row=>row.path===cwd&&row.sessionIds.includes(id));
  return matches.length===1 ? matches[0].id : null;
}

export function handler(registry,board,{agent,rawInput='',signal}) {
  if (signal?.aborted) return result('error','Command cancelled.');
  const input=rawInput.trim();
  if (input.length>512 || /[\x00-\x1f\x7f]/.test(input)) return result('error',usage);
  const workspace=workspaceFor(registry,agent);
  if (!workspace) return result('error','Open a session in a registered Harness workspace first.');
  if (!input || input==='list') return result('success',boardText(board.read(workspace)));
  const [verb,id,...rest]=input.split(/ +/);
  if (!id || !taskId.test(id)) return result('error',usage);
  try {
    if (verb==='done' && !rest.length) return result('success',board.done(workspace,id));
    if (verb==='add' && rest.length) {
      const dependencies=rest[0].startsWith('after:') ? rest.shift().slice(6).split(',') : [];
      return result('success',board.add(workspace,id,rest.join(' '),dependencies));
    }
  } catch (error) {
    if (error instanceof BoardRejection) return result('error',error.message);
    throw error;
  }
  return result('error',usage);
}

export function apply(ctx,config) {
  const board=new Board(config?.stateDir);
  ctx.effect(()=>()=>board.close());
  ctx.inject(['connection','modelController','sessionController','agents','llm'], scope=>{
    const chats=createTaskChats({board,registry:scope.workspaceRegistry,
      workspaceFor:agent=>workspaceFor(scope.workspaceRegistry,agent),
      controller:scope.sessionController,agentFor:id=>scope.agents.get(id),
      isArchived:id=>scope.workspaceRegistry.archivedSessionIds.includes(id),
    });
    const runs=createTaskRuns({board,chats,workspaceFor:agent=>workspaceFor(scope.workspaceRegistry,agent),
      agentFor:id=>scope.agents.get(id), controller:scope.sessionController,
      checkoutFor:agent=>checkoutIdentity(agent.session.header.cwd),
      catalog:()=>scope.modelController.catalog(),resolveRoute:(selection,signal)=>scope.llm.resolveCallConfig(selection,signal),
    });
    scope.on('agent/inbox/claimed',({agent,message,turn})=>runs.observeClaim(agent,message,turn));
    scope.on('agent/inbox/discarded',({agent,message})=>runs.observeDiscard(agent,message));
    scope.on('agent/pre-step',({agent,turn,modelSelection,messages},next)=>runs.allowStep(agent,turn,modelSelection,messages)?
      next():Promise.resolve({kind:'reject'}));
    scope.on('session/event',(session,event)=>{chats.observeEvent(session,event);runs.observeEvent(session,event);});
    scope.on('agent/disposed',({agent})=>{chats.observeDisposal(agent);runs.observeDisposal(agent);});
    scope.connection.fetch.register({
      path:apiPath, methods:['GET','POST'], requestBody:'streaming',
      fetch:createSupervisorApi({
        board,registry:scope.workspaceRegistry,chats,runs,catalog:()=>scope.modelController.catalog(),
        activity:sessionId=>scope.waterfall('workspace/session-activity',{sessionId},()=>Promise.resolve([])),
      }),
    });
  });
  ctx.commands.register({
    definitionId:'deepseek-harness-development-supervisor/manual',
    name:'supervisor',
    description:'Track work manually in the current Harness workspace',
    input:{hint:'[list | add <id> [after:<ids>] <title> | done <id>]'},
    recordInput:false,
    handler: invocation=>handler(ctx.workspaceRegistry,board,invocation),
  });
}
