// Pure experimental domain logic; no Harness API assumptions.
export function validateTasks(tasks) {
  if (!Array.isArray(tasks)) throw new TypeError('tasks must be an array');
  const byId = new Map();
  for (const t of tasks) {
    if (!t || typeof t.id !== 'string' || !t.id.trim() || byId.has(t.id)) throw new Error('invalid or duplicate task id');
    if (!Array.isArray(t.dependencies) || new Set(t.dependencies).size !== t.dependencies.length) throw new Error('invalid dependencies');
    if (!['pending','running','verifying','accepted','blocked','failed'].includes(t.status)) throw new Error('invalid status');
    byId.set(t.id,t);
  }
  const visiting = new Set(), visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error('dependency cycle');
    if (visited.has(id)) return;
    if (!byId.has(id)) throw new Error('unknown dependency');
    visiting.add(id);
    for (const dep of byId.get(id).dependencies) visit(dep);
    visiting.delete(id); visited.add(id);
  }
  for (const id of byId.keys()) visit(id);
  return byId;
}
export function nextTask(tasks) {
  const byId = validateTasks(tasks);
  if (tasks.some(t => ['running','verifying'].includes(t.status))) return null;
  return tasks.find(t => t.status === 'pending' && t.dependencies.every(id => byId.get(id).status === 'accepted'))?.id ?? null;
}
