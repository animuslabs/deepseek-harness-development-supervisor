// Integer units avoid floating point accounting; this is a pure admission check, not a ledger.
export function reserveBudget({usedCalls, usedUnits, maxCalls, maxUnits, requestedUnits}) {
  for (const n of [usedCalls,usedUnits,maxCalls,maxUnits,requestedUnits]) {
    if (!Number.isSafeInteger(n) || n < 0) throw new TypeError('invalid budget');
  }
  if (usedCalls >= maxCalls || usedUnits > maxUnits || requestedUnits > maxUnits-usedUnits) return {allowed:false};
  return {allowed:true,usedCalls:usedCalls+1,usedUnits:usedUnits+requestedUnits};
}
