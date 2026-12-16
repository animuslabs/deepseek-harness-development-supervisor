// Targets are references to existing authorized integrations, never credentials.
export function selectTarget({role, assignments, targets, allowPaid = false, excludedIdentities = []}) {
  if (typeof role !== 'string' || !Object.hasOwn(assignments,role)) return {status:'blocked',reason:'role-unassigned'};
  const id = assignments[role];
  const matches = targets.filter(t => t.id === id);
  if (matches.length !== 1) return {status:'blocked',reason:'target-missing-or-ambiguous'};
  const t = matches[0];
  if (t.available !== true || t.authorized !== true) return {status:'blocked',reason:'target-unavailable'};
  if (!['local','subscription','paid-api'].includes(t.billing)) return {status:'blocked',reason:'billing-unknown'};
  if (t.billing === 'paid-api' && allowPaid !== true) return {status:'blocked',reason:'paid-not-authorized'};
  if (typeof t.identity !== 'string' || !t.identity.trim() || excludedIdentities.includes(t.identity)) return {status:'blocked',reason:'identity-conflict'};
  return {status:'selected',targetId:id};
}
