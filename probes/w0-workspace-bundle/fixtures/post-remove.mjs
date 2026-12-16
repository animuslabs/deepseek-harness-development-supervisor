import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
export const inject = ['workspaceRegistry'];
export async function apply(ctx) {
  const root=process.env.W0_ROOT;
  const seed=JSON.parse(await readFile(join(root,'seed.json'), 'utf8'));
  const registry=ctx.get('workspaceRegistry');
  assert.equal(ctx.get('developmentSupervisorW0'), undefined);
  for (const old of seed) {
    const row=registry.get(old.id);
    assert.ok(row);
    assert.equal(row.path, old.path);
    assert.equal(row.title, old.title);
    assert.equal(row.sessionIds.length, old.sessions);
  }
  await writeFile(join(root,'post-remove.json'), JSON.stringify({result:'pass',serviceRemoved:true,workspacesRetained:2}));
}
