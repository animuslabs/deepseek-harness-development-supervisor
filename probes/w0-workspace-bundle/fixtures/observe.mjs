import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
export const inject = ['workspaceRegistry', 'developmentSupervisorW0'];
export async function apply(ctx) {
  const root=process.env.W0_ROOT;
  const seed=JSON.parse(await readFile(join(root,'seed.json'), 'utf8'));
  const registry=ctx.get('workspaceRegistry');
  const probe=ctx.get('developmentSupervisorW0');
  assert.equal(new Set(seed.map(x=>x.id)).size,2);
  const before=registry.list().map(row=>({ id:row.id,path:row.path,title:row.title,sessions:row.sessionIds.length }));
  for (const row of seed) {
    assert.ok(before.some(entry=>JSON.stringify(entry)===JSON.stringify(row)));
    assert.deepEqual(await probe.binding(row.id), { id:row.id, path:row.path });
  }
  assert.equal(await probe.binding(seed[0].path), null);
  assert.equal(await probe.binding('unknown-w0-workspace'), null);
  assert.deepEqual(registry.list().map(row=>({ id:row.id,path:row.path,title:row.title,sessions:row.sessionIds.length })),before);
  await writeFile(join(root,'observe.json'), JSON.stringify({result:'pass',existingWorkspaces:2,readOnly:true,unknownAndPathOnlyRejected:true}));
}
