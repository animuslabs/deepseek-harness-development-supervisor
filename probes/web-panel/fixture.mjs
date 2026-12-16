import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
export const inject=['workspaceRegistry','agents'];
export async function apply(ctx){
  const root=process.env.SUPERVISOR_PROBE_ROOT;
  for (const [dir,title] of [['alpha','Supervisor Alpha'],['beta','Supervisor Beta']]) {
    const workspace=await ctx.workspaceRegistry.create(join(root,dir),title);
    if(dir==='alpha'&&!workspace.sessionIds.length){
      const handle=await ctx.agents.create({sessionId:randomUUID(),meta:{cwd:workspace.path}});
      await workspace.attachSession(handle.agent.id);
      ctx.effect(()=>()=>handle.dispose());
    }
    if(dir==='alpha')ctx.on('workspace/session-activity',async ({sessionId},next)=>{
      const other=await next();
      return workspace.sessionIds.includes(sessionId)?[{kind:'subagent',items:[{id:'fixture-only'}]},...other]:other;
    });
  }
}
