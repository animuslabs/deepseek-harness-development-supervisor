// Experimental policy: all attempts are bounded; infrastructure uncertainty requires reconciliation.
export function decideRetry({attempts, failuresInTier, tier, tierCount, maxAttempts, perTier, outcome}) {
  for (const n of [attempts, failuresInTier, tier, tierCount, maxAttempts, perTier]) {
    if (!Number.isSafeInteger(n) || n < 0) throw new TypeError('invalid counter');
  }
  if (!tierCount || tier >= tierCount || !maxAttempts || !perTier || !attempts || failuresInTier >= perTier || failuresInTier >= attempts) throw new Error('invalid retry policy');
  if (!['implementation-failed','verification-failed','owner-blocked','unknown','provider-unavailable'].includes(outcome)) throw new Error('unknown outcome');
  if (['owner-blocked','unknown','provider-unavailable'].includes(outcome)) return {action:'hold',reason:outcome,tier};
  if (attempts >= maxAttempts) return {action:'hold',reason:'attempt-limit',tier};
  if (failuresInTier + 1 < perTier) return {action:'retry',tier,failuresInTier:failuresInTier+1};
  if (tier+1 < tierCount) return {action:'escalate',tier:tier+1,failuresInTier:0};
  return {action:'hold',reason:'tiers-exhausted',tier};
}
