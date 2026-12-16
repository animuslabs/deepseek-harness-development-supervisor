// Structural binding only. This does NOT authenticate the receipt or execute checks.
export function validReceipt(receipt, attempt) {
  return !!receipt && !!attempt &&
    receipt.attemptId === attempt.attemptId &&
    receipt.taskId === attempt.taskId &&
    typeof attempt.candidateDigest === 'string' && attempt.candidateDigest.length > 0 &&
    receipt.candidateDigest === attempt.candidateDigest &&
    typeof attempt.policyDigest === 'string' && attempt.policyDigest.length > 0 &&
    receipt.policyDigest === attempt.policyDigest &&
    receipt.result === 'pass' &&
    Number.isSafeInteger(receipt.exitCode) && receipt.exitCode === 0;
}
