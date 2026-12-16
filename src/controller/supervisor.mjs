import {buildControllerContext} from './context.mjs';
import {parseProposal} from './proposals.mjs';
import {selectTarget} from '../routing/targets.mjs';
// Simulation seam only: caller must authorize and budget actual inference.
export async function proposeNext({snapshot,workspaceId,goal,assignments,targets,adapter,allowPaid=false}) {
  const route=selectTarget({role:'controller',assignments,targets,allowPaid});
  if(route.status!=='selected') return route;
  const context=buildControllerContext({workspaceId,revision:snapshot.revision,goal,state:snapshot.state});
  const raw=await adapter.propose({targetId:route.targetId,context});
  const proposal=parseProposal(raw,snapshot.state);
  return {status:'proposed',revision:snapshot.revision,targetId:route.targetId,proposal};
}
