import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

export const inject=['workspaceRegistry','commands','agents'];
export async function apply(ctx) {
  const root=process.env.W0_ROOT;
  const phase=process.env.W0_PHASE;
  const [a,b]=await Promise.all(['alpha','beta'].map(name=>ctx.workspaceRegistry.create(join(root,name),name)));
  const handles=[];
  async function open(path,workspace) {
    const handle=await ctx.agents.create({sessionId:randomUUID(),meta:{cwd:path}});
    handles.push(handle);
    if (workspace) await workspace.attachSession(handle.agent.id);
    return handle.agent;
  }
  async function cmd(agent,line,kind='success') {
    const exec=await ctx.commands.execute(agent,'/supervisor '+line,[],new AbortController().signal);
    assert.ok(exec, 'slash command missing');
    assert.equal(exec.result.kind,kind,JSON.stringify(exec.result));
    return exec.result.text ?? '';
  }
  try {
    const alpha=await open(a.path,a), beta=await open(b.path,b);
    assert.ok(ctx.commands.list(alpha).some(entry=>entry.name==='supervisor'));
    if (phase==='first') {
      assert.match(await cmd(alpha,'list'),/No tasks yet/);
      await cmd(alpha,'add first Draft');
      await cmd(alpha,'add later after:first Review');
      await cmd(beta,'add first Distinct work');
      assert.match(await cmd(alpha,'done later','error'),/dependencies first/);
      assert.match(await cmd(alpha,'done first'),/No verification ran/);
      assert.match(await cmd(alpha,'list'),/Next unblocked task: later/);
      const unregistered=await open(join(root,'other'));
      assert.match(await cmd(unregistered,'list','error'),/registered Harness workspace/);
    } else {
      const first=await cmd(alpha,'list'), second=await cmd(beta,'list');
      assert.match(first,/done \(manual\) \| first \| Draft/);
      assert.match(first,/pending \| later \| Review/);
      assert.doesNotMatch(first,/Distinct work/);
      assert.match(second,/pending \| first \| Distinct work/);
      assert.doesNotMatch(second,/Draft|Review/);
    }
    await writeFile(join(root,phase+'.json'),JSON.stringify({result:'pass',phase,modelCalls:0}));
  } catch(error) {
    await writeFile(join(root,phase+'.json'),JSON.stringify({result:'fail',phase,error:String(error),stack:error.stack}));
  } finally {
    await Promise.all(handles.map(handle=>handle.dispose()));
  }
}
