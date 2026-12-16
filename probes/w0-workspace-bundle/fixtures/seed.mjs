import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
export const inject = ['workspaceRegistry'];
export async function apply(ctx) {
  const root = process.env.W0_ROOT;
  const registry = ctx.get('workspaceRegistry');
  const projects = [];
  for (const name of ['alpha', 'beta']) {
    const row = await registry.create(join(root, name), 'W0 ' + name);
    projects.push({ id:row.id, path:row.path, title:row.title, sessions:row.sessionIds.length });
  }
  await writeFile(join(root, 'seed.json'), JSON.stringify(projects));
}
