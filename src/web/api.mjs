import { BoardRejection, roles, taskId, emptyDetails, nextBoardTask } from './board.mjs';

export const apiPath='/api/development-supervisor';
const maxBody=24576;
const known=(value,keys)=>value!==null && typeof value==='object' && !Array.isArray(value) &&
  Object.keys(value).length===keys.length && keys.every(key=>Object.hasOwn(value,key));
const validId=value=>typeof value==='string' && value.length>0 && value.length<=256 && !/[\x00-\x1f\x7f]/.test(value);
const taskRef=body=>typeof body.id==='string' && taskId.test(body.id);
const revisionToken=body=>body.revision===null || (typeof body.revision==='string' &&
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(body.revision));
const sameRoute=(a,b)=>a?.provider===b?.provider && a?.model===b?.model;
const json=(value,status=200)=>Response.json(value,{status,headers:{
  'cache-control':'no-store','x-content-type-options':'nosniff',
}});
const fail=(status,error)=>json({error},status);

function project(board,id,runs) {
  const tasks=board.read(id);
  const completed=new Set(tasks.filter(t=>t.status==='done').map(t=>t.id));
  const next=nextBoardTask(tasks)??null;
  return {mode:'manual', workspace:id, next, routes:board.preferences(id),
    tasks:tasks.map(task=>{const {id,title,dependencies,status,details,revision,updatedAt,chatId}=task;return {
      id,title,dependencies,run:runs?.state(task)??null,chatLinked:!!chatId,revision:revision??null,updatedAt:updatedAt??null,details:details??emptyDetails,
      waitingOn:dependencies.filter(d=>!completed.has(d)),
      state:status==='done'?'done-manual':status==='paused'||status==='in-progress'?status:
        dependencies.every(d=>completed.has(d))?'ready':'blocked',
    };})};
}

async function parseBody(request) {
  if (request.headers.get('content-type')?.split(';')[0]!=='application/json') return {status:415};
  if (Number(request.headers.get('content-length'))>maxBody) return {status:413};
  const reader=request.body?.getReader();
  if (!reader) return {status:400};
  let length=0;
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let text='';
  try {
    while (true) {
      const item=await reader.read();
      if (item.done) break;
      length+=item.value.length;
      if (length>maxBody) { void reader.cancel().catch(()=>{}); return {status:413}; }
      text+=decoder.decode(item.value,{stream:true});
    }
    return {value:JSON.parse(text+decoder.decode())};
  } catch { return {status:400}; }
  finally { reader.releaseLock(); }
}

function publicCatalog(native) {
  const groups=(native.groups??[]).filter(g=>validId(g.id)).map(g=>({
    id:g.id, name:String(g.name??g.id).slice(0,160),
    models:(g.models??[]).filter(m=>validId(m.id)).map(m=>({id:m.id,name:String(m.name??m.id).slice(0,160)})),
  })).filter(group=>group.models.length);
  const current=native.default;
  const defaultRoute=validId(current?.provider)&&validId(current?.model)?{provider:current.provider,model:current.model}:null;
  return {groups,unavailableProviders:native.failures?.length??0,defaultRoute};
}

// Mounted only through Harness's owner-only /api Fetch registry, never as a public web resource.
export function createSupervisorApi({board,registry,catalog,activity,chats,runs}) {
  const record=id=>{
    if (!validId(id)) return null;
    const matches=registry.list().filter(row=>row.id===id);
    return matches.length===1 ? matches[0] : null;
  };
  const workspace=id=>record(id)!==null;
  return async request=>{
    const url=new URL(request.url);
    const site=request.headers.get('sec-fetch-site');
    if (request.headers.get('x-dsh-supervisor')!=='1' || (site!==null&&site!=='same-origin')) {
      return fail(403,'Open Supervisor inside Harness Web.');
    }
    try {
      if (request.method==='GET'){
        const keys=[...url.searchParams.keys()];
        if (!keys.length) return json({workspaces:registry.list().map(row=>({id:row.id,title:row.title}))});
        if (keys.length===1 && url.searchParams.get('catalog')==='1') return json(publicCatalog(await catalog()));
        if (keys.length===2 && keys.includes('workspace') && url.searchParams.get('chats')==='1'){
          const id=url.searchParams.get('workspace');
          if (!workspace(id)) return fail(404,'This Harness workspace is not registered.');
          const byId=new Map(board.read(id).map(task=>[task.id,task]));
          return json({workspace:id,tasks:(chats?.snapshot(id)??[]).map(row=>({...row,run:runs?.state(byId.get(row.id))??null,revision:byId.get(row.id)?.revision??null}))});
        }
        if (keys.length===2 && keys.includes('workspace') && url.searchParams.get('activity')==='1'){
          const row=record(url.searchParams.get('workspace'));
          if (!row) return fail(404,'This Harness workspace is not registered.');
          const sessionIds=[...new Set(row.sessionIds??[])];
          const scanned=sessionIds.slice(0,100);
          const counts={turn:0,subagent:0,job:0,schedule:0};
          // Bound concurrent status reads; do not start, resume or stop any Session.
          for (let offset=0;offset<scanned.length;offset+=10){
            if (request.signal.aborted) return fail(409,'Request cancelled.');
            const states=await Promise.all(scanned.slice(offset,offset+10).map(id=>activity(id)));
            for (const entries of states) for(const entry of entries){
              if(Object.hasOwn(counts,entry.kind))counts[entry.kind]+=entry.items?.length??1;
            }
          }
          return json({workspace:row.id,counts,scanned:scanned.length,total:sessionIds.length});
        }
        if (keys.length!==1 || keys[0]!=='workspace') return fail(400,'Unknown Supervisor query.');
        const id=url.searchParams.get('workspace');
        return workspace(id)?json(project(board,id,runs)):fail(404,'This Harness workspace is not registered.');
      }
      if (request.method!=='POST' || url.search) return fail(400,'Unknown Supervisor operation.');
      const parsed=await parseBody(request);
      if (parsed.status) return fail(parsed.status,'Invalid or oversized Supervisor request.');
      if (request.signal.aborted) return fail(409,'Request cancelled.');
      const body=parsed.value;
      if (!body || typeof body!=='object' || Array.isArray(body) || !validId(body.workspace)) {
        return fail(400,'Select a registered Harness workspace.');
      }
      const id=body.workspace;
      if (!workspace(id)) return fail(404,'This Harness workspace is not registered.');
      let message;
      if (body.action==='add' && [
          ['action','workspace','id','title','dependencies'],
          ['action','workspace','title','dependencies'],
          ['action','workspace','title','dependencies','details'],
        ].some(keys=>known(body,keys))){
        message=board.add(id,body.id,body.title,body.dependencies,body.details);
      } else if (body.action==='edit' && known(body,['action','workspace','id','revision','title','dependencies','details']) &&
          taskRef(body) && revisionToken(body)){
        message=board.edit(id,body.id,body.revision,body.title,body.dependencies,body.details);
      } else if (['preview-run','ack-run'].includes(body.action) &&
          known(body,['action','workspace','id','revision']) && taskRef(body) && revisionToken(body)){
        if(!runs)return fail(503,'Task runs are unavailable in this Harness profile.');
        if(body.action==='preview-run')return json({preview:await runs.preview(id,body.id,body.revision,request.signal)});
        message=runs.acknowledge(id,body.id,body.revision);
      } else if (body.action==='run' && known(body,['action','workspace','id','revision','token']) &&
          taskRef(body) && revisionToken(body) && validId(body.token)){
        if(!runs)return fail(503,'Task runs are unavailable in this Harness profile.');
        const chat=await runs.start(id,body.id,body.revision,body.token,request.signal);
        return json({...project(board,id,runs),chat,message:'Task sent to Harness. Waiting for the native agent status.'});
      } else if (((body.action==='chat' && known(body,['action','workspace','id','revision'])) ||
          (body.action==='stop-chat' && known(body,['action','workspace','id','revision','turnToken']) && validId(body.turnToken))) &&
          taskRef(body) && revisionToken(body)){
        if(!chats)return fail(503,'Task chat controls aren’t available in this Harness profile.');
        if(body.action==='chat'){
          const chat=await chats.open(id,body.id,body.revision,request.signal);
          return json({...project(board,id,runs),chat,message:'Task chat ready. No prompt sent.'});
        }
        message=chats.stop(id,body.id,body.revision,body.turnToken);
      } else if (['start','pause','resume','done','reopen'].includes(body.action) && taskRef(body) &&
          ((known(body,['action','workspace','id','revision']) && revisionToken(body)) ||
          (['done','reopen'].includes(body.action)&&known(body,['action','workspace','id'])))){
        message=board.transition(id,body.id,body.action,body.revision);
      } else if (body.action==='delete' && known(body,['action','workspace','id','revision','confirmed']) &&
          taskRef(body) && revisionToken(body) && body.confirmed===true){
        const task=board.read(id).find(row=>row.id===body.id);
        if(task&&chats?.isRunning(id,task))return fail(409,'Stop the linked chat’s active turn before deleting this task.');
        message=board.transition(id,body.id,'delete',body.revision);
      } else if (body.action==='route' && known(body,['action','workspace','role','route']) && roles.includes(body.role)){
        const route=body.route;
        if (route!==null){
          if (!known(route,['provider','model']) || !validId(route.provider) || !validId(route.model)) return fail(400,'Select a catalog model.');
          const {groups}=publicCatalog(await catalog());
          if (!groups.some(g=>g.models.some(m=>sameRoute(route,{provider:g.id,model:m.id})))) {
            return fail(409,'That model is no longer available. Refresh the catalog.');
          }
          if (request.signal.aborted || !workspace(id)) return fail(409,'Workspace changed or request was cancelled.');
        }
        board.saveRoute(id,body.role,route);
        message='Preference saved. No model was started.';
      } else return fail(400,'Unknown Supervisor action or fields.');
      return json({...project(board,id,runs),message});
    } catch (error) {
      if (error instanceof BoardRejection) return fail(409,error.message);
      return fail(503,'Supervisor could not complete this request. Refresh and retry.');
    }
  };
}
