// Experimental at-most-once launch coordinator. Never automatically resends uncertain launches.
export class DispatchCoordinator {
  constructor(store, adapter) { this.store=store; this.adapter=adapter; }
  async dispatch(workspaceId, revision, event) {
    if (event?.type !== 'dispatch') throw new Error('dispatch event required');
    // Claim and record the intent atomically before any external side effect.
    const claim=this.store.claimDispatch(workspaceId,revision,event);
    if (!claim.claimed) return {status:'reconcile-required',attemptId:event.attemptId};
    try {
      await this.adapter.start({workspaceId,attemptId:event.attemptId,targetId:event.targetId});
    } catch {
      // A transport failure is not proof that the agent did not start.
      return {status:'reconcile-required',attemptId:event.attemptId};
    }
    return {status:'submitted',attemptId:event.attemptId};
  }
  async reconcile(workspaceId) {
    const {state}=this.store.read(workspaceId);
    if (!state.active) return {status:'idle'};
    const {attemptId}=state.active;
    let observed;
    try { observed=await this.adapter.status(attemptId,workspaceId); }
    catch { observed='unknown'; }
    // Even a finished session needs trusted candidate collection; never release here.
    return {status:['running','finished'].includes(observed)?observed:'reconcile-required',attemptId};
  }
}
