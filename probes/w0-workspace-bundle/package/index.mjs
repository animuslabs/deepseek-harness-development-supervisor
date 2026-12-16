// Disposable W0 probe only. No agent tools, writes, credentials or model calls.
import { realpath, stat } from 'node:fs/promises';
import { isAbsolute } from 'node:path';

export const inject = ['workspaceRegistry'];

export function apply(ctx) {
  const registry = ctx.get('workspaceRegistry');
  ctx.provide('developmentSupervisorW0', Object.freeze({
    async binding(id) {
      if (typeof id !== 'string' || id.length === 0) return null;
      const row = registry.get(id);
      if (!row || row.id !== id || !isAbsolute(row.path)) return null;
      try {
        const path = await realpath(row.path);
        if (path !== row.path || !(await stat(path)).isDirectory()) return null;
        // A later operation would still need to revalidate this binding at use.
        return Object.freeze({ id, path });
      } catch {
        return null;
      }
    },
  }));
}
