/* Harness Web client bundle entry (0.3.0-rc.2 module registration format). */
window.__ModuleLoader__.load({
  id:'deepseek-harness-development-supervisor',
  factory:require=>{
    const {createElement:h,useEffect,useRef,useState}=require('react');
    const {Button}=require('@deepseek-ai/dsh-client-ui-primitives/client');
    const key='development-supervisor';
    const workspaceKey=key+':workspace';
    const lastWorkspace=()=>{try{return sessionStorage.getItem(workspaceKey);}catch{return null;}};
    const rememberWorkspace=id=>{try{sessionStorage.setItem(workspaceKey,id);}catch{/* Optional preference. */}};
    const roles=[
      ['controller','Controller','Plans and sequences the work. Look for strong long-context reasoning, dependency analysis, and reliable structured output. Prioritize sound decisions and knowing when to ask for clarification over speed.'],
      ['developer','Developer','Implements the task. Choose a model strong at editing code, using tools, and following workspace instructions. It should keep changes in scope, diagnose failures from logs, and recover when a first fix fails.'],
      ['reviewer','Reviewer','Challenges the implementation. Look for precise diff reading, edge-case and regression reasoning, and the ability to explain why an issue matters. A different model family from the Developer can reduce shared blind spots.'],
      ['verifier','Verifier','Evaluates whether the evidence meets the acceptance criteria. Choose a model that reads logs precisely, checks which revision was tested, and distinguishes failed, skipped, and unrun checks. It interprets evidence; it does not replace tests.'],
    ];
    const statuses={ready:'Ready',blocked:'Waiting','in-progress':'In progress',paused:'Paused','done-manual':'Done manually'};
    const runLabels={starting:'Sending to Harness',running:'Agent running',review:'Ready for review',stopped:'Agent stopped',attention:'Check linked chat'};
    const emptyDetails={description:'',acceptance:'',note:''};
    function taskPrompt(task){
      const parts=['Task: '+task.title];
      for(const [key,label] of [['description','Description'],['acceptance','Acceptance criteria'],['note','Progress notes']]){
        if(task.details[key])parts.push(label+':\n'+task.details[key]);
      }
      return parts.join('\n\n');
    }
    const css=`
      .suv { height:100%; min-width:0; overflow:auto; background:var(--dsw-alias-bg-base,Canvas); color:var(--dsw-alias-label-primary,CanvasText); font-size:14px; line-height:1.55 }
      .suv * { box-sizing:border-box }
      .suv-inner { width:min(100%,760px); margin:auto; padding:24px clamp(14px,4vw,36px) 42px; display:grid; gap:18px }
      .suv-header,.suv-row { display:flex; align-items:center; flex-wrap:wrap; gap:10px; min-width:0 }
      .suv-header,.suv-split { justify-content:space-between }
      .suv-header h1 { font-size:24px; font-weight:600; letter-spacing:-.02em; margin:0 }
      .suv h2 { font-size:16px; margin:0; font-weight:600 }
      .suv p { margin:0 }
      .suv-muted { color:var(--dsw-alias-label-secondary,CanvasText) }
      .suv-stack { display:grid; gap:10px; min-width:0 }
      .suv-grid { display:grid; gap:18px; min-width:0 }
      .suv-panel { padding:14px; border:1px solid var(--dsw-alias-line-primary, color-mix(in srgb,currentColor 22%,transparent)); border-radius:12px; min-width:0 }
      .suv-next { background:var(--dsw-alias-bg-card, color-mix(in srgb,currentColor 5%,transparent)); padding:12px 14px; border-radius:10px; overflow-wrap:anywhere }
      .suv-progress { width:100%; height:5px; margin:0; accent-color:var(--dsw-alias-label-primary,Highlight) }
      .suv-tasks { list-style:none; margin:0; padding:0 }
      .suv-task { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; padding:9px 0; border-top:1px solid var(--dsw-alias-line-primary, color-mix(in srgb,currentColor 18%,transparent)); min-width:0 }
      .suv-task-info { flex:1 1 190px; min-width:0; overflow-wrap:anywhere; display:grid; gap:2px }
      .suv-control { font:inherit; min-width:0; max-width:100%; min-height:40px; padding:6px 10px; border-radius:8px; border:1px solid var(--dsw-alias-line-primary,GrayText); color:inherit; background:var(--dsw-alias-bg-base,Canvas) }
      .suv-field { display:grid; gap:4px; min-width:0; overflow-wrap:anywhere }
      .suv-field select { width:min(100%, 300px) }
      .suv-control option { background:Canvas; color:CanvasText }
      .suv-button,.suv summary { min-height:40px }
      .suv summary { cursor:pointer; padding:8px 0; overflow-wrap:anywhere }
      .suv textarea { width:100%; min-height:72px; resize:vertical }
      .suv-confirm { border-inline-start:3px solid currentColor; padding-inline-start:10px }
      .suv :where(button,select,input,textarea,summary,[tabindex]):focus-visible { outline:2px solid Highlight; outline-offset:2px }
      .suv-status:empty { position:absolute; width:1px; height:1px; overflow:hidden }
      .suv-error { border-inline-start:3px solid currentColor; padding-inline-start:10px }
      .suv-pill { font-size:12px; white-space:nowrap; padding:2px 6px; border-radius:5px; background:color-mix(in srgb,currentColor 8%,transparent) }
      .suv-pref-row { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:end; gap:8px; min-width:0 }
      .suv-check { display:flex; align-items:center; gap:7px; min-height:40px; overflow-wrap:anywhere; cursor:pointer }
      .suv [aria-pressed=true] { box-shadow:inset 0 -2px currentColor }
      .suv-run-brief { margin:0; max-height:min(42vh,360px); overflow:auto; white-space:pre-wrap; overflow-wrap:anywhere; font:inherit; padding:12px; border-radius:8px; background:var(--dsw-alias-bg-card,color-mix(in srgb,currentColor 6%,transparent)) }
      .suv-manual {font-size:13px}
      .suv-manual summary { min-height:32px;padding:5px 0 }
      .suv-dashboard { display:grid; gap:12px; min-width:0 }
      .suv-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; margin:0 }
      .suv-metric { display:grid; gap:4px; min-width:0; padding:10px 12px; border:1px solid var(--dsw-alias-line-primary, color-mix(in srgb,currentColor 22%,transparent)); border-radius:10px }
      .suv-metric dd { margin:0; font-size:24px; font-weight:600; line-height:1 }
      .suv-metric dt { color:var(--dsw-alias-label-secondary,CanvasText); font-size:12px; line-height:1.35 }
      .suv-live { font-weight:600 }
      .suv-search { margin-block:0; gap:8px; display:flex; flex-wrap:wrap; align-items:end }
      .suv-search label:first-child { flex:1 1 190px }
      .suv-settings { background:var(--dsw-alias-bg-base,Canvas); padding:16px; gap:14px }
      .suv-settings .suv-pref-row { grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto; align-items:center;
        padding-block:8px; border-top:1px solid var(--dsw-alias-line-primary,color-mix(in srgb,currentColor 18%,transparent)) }
      .suv-settings .suv-pref-row:last-child { padding-bottom:0 }
      .suv-role-meta { display:flex; align-items:center; gap:6px; min-width:0 }
      .suv-role-help { position:relative }
      .suv-role-help summary { display:grid; place-items:center; list-style:none; cursor:pointer; padding:0; width:24px; min-height:24px; border:1px solid currentColor; border-radius:50%; font-size:12px }
      .suv-role-help summary::-webkit-details-marker { display:none }
      .suv-role-help p { position:absolute; inset-inline-start:0; inset-block-start:100%; z-index:2; width:min(240px,66vw); padding:8px; background:var(--dsw-alias-bg-base,Canvas); border:1px solid currentColor; border-radius:8px; font-size:12px }
      .suv-settings .suv-pref-row { grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) minmax(92px,auto); padding-block:4px }
      .suv-settings .suv-pref-row select { min-height:32px }
      .suv-settings .suv-pref-row .suv-button { min-height:32px; justify-self:end }
      .suv-settings .suv-pref-row select { width:100% }
      .suv-settings-scope { overflow-wrap:anywhere }
      @media(max-width:480px){ .suv-settings .suv-pref-row {grid-template-columns:minmax(0,1fr) minmax(85px,auto)}
        .suv-settings .suv-role-meta {grid-column:1 / -1}.suv-settings .suv-pref-row select {grid-column:1} }
      @media(max-width:570px) { .suv-metrics {grid-template-columns:repeat(2,minmax(0,1fr))} }
      @media(max-width:480px) { .suv-pref-row { grid-template-columns:minmax(0,1fr) }.suv-header h1 {font-size:22px} }
    `;
    const button=(label,props={})=>h(Button,{type:'button',className:'suv-button',...props},label);
    const icon=({size=20})=>h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.75,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':'true'},
      h('rect',{x:4,y:4,width:16,height:16,rx:3}),h('path',{d:'m7.5 10 1.5 1.5 2.5-3M13 10h3.5M7.5 15h9'}));
    const option=(value,text)=>h('option',{key:value,value,style:{color:'CanvasText',backgroundColor:'Canvas'}},text);
    const routeValue=route=>route?JSON.stringify([route.provider,route.model]):'';
    const endpoint=(query='')=>new URL('api/development-supervisor'+query,document.baseURI);
    async function request(query='',body,signal){
      const res=await fetch(endpoint(query),{
        credentials:'same-origin',cache:'no-store',signal,
        method:body===undefined?'GET':'POST',
        headers:{'x-dsh-supervisor':'1',...(body===undefined?{}:{'content-type':'application/json'})},
        body:body===undefined?undefined:JSON.stringify(body),
      });
      if ([401,403].includes(res.status)) throw Error('Supervisor requires owner access to this Harness server.');
      if (!res.headers.get('content-type')?.includes('application/json')) throw Error('Supervisor host endpoint did not respond. Check the installed plugin and reload.');
      const data=await res.json();
      if (!res.ok) throw Error(data.error||'Supervisor request failed.');
      return data;
    }
    function Panel({openDraft}){
      const [workspaces,setWorkspaces]=useState(null);
      const [id,setId]=useState('');
      const [view,setView]=useState(null);
      const [showSettings,setShowSettings]=useState(false);
      const [showActivity,setShowActivity]=useState(false);
      const [catalogError,setCatalogError]=useState('');
      const settingsTrigger=useRef(null);
      const settingsHeading=useRef(null);
      const [activity,setActivity]=useState(null);
      const [activityBusy,setActivityBusy]=useState(false);
      const [catalog,setCatalog]=useState(null);
      const [catalogBusy,setCatalogBusy]=useState(false);
      const [busy,setBusy]=useState(false);
      const [error,setError]=useState('');
      const [notice,setNotice]=useState('');
      const [generation,setGeneration]=useState(0);
      const [runPreview,setRunPreview]=useState(null);
      const [previewBusy,setPreviewBusy]=useState(false);
      const previewRequest=useRef(null);
      const previewHeading=useRef(null);
      const previewOpener=useRef(null);
      const [editor,setEditor]=useState(null);
      const [confirmDelete,setConfirmDelete]=useState(false);
      const [confirmStop,setConfirmStop]=useState(false);
      const [chatStatus,setChatStatus]=useState(null);
      const [filter,setFilter]=useState('all');
      const [search,setSearch]=useState('');
      const addButton=useRef(null);
      const titleInput=useRef(null);
      const taskHeading=useRef(null);
      const opener=useRef(null);
      const editingId=editor?.id;
      const active=useRef(id);
      const pending=useRef(null);
      const catalogRequest=useRef(null);
      const activityRequest=useRef(null);
      const visible=view?.workspace===id?view:null;
      const hasLinked=visible?.tasks.some(t=>t.chatLinked)??false;
      const chatStates=chatStatus?.workspace===id?chatStatus.tasks:[];
      const chatInfo=task=>chatStates.find(c=>c.id===task.id);
      const chatState=task=>chatInfo(task)?.state;
      const runInfo=task=>chatInfo(task)?.run??task.run;
      const latestRevision=task=>chatInfo(task)?.revision??task.revision;
      const visualState=task=>task.state==='done-manual'?task.state:(runInfo(task)?.phase??task.state);
      const canRun=task=>!runInfo(task)&&['ready','in-progress'].includes(task.state)&&chatState(task)!=='running';
      const showError=e=>{if(e?.name!=='AbortError')setError(e.message);};
      useEffect(()=>{
        const controller=new AbortController();
        request('',undefined,controller.signal).then(result=>{
          setWorkspaces(result.workspaces);
          setId(previous=>{
            const preferred=previous||lastWorkspace();
            return result.workspaces.some(w=>w.id===preferred)?preferred:result.workspaces[0]?.id||'';
          });
        }).catch(showError);
        return ()=>controller.abort();
      },[generation]);
      useEffect(()=>{
        active.current=id;
        const controller=new AbortController();
        if(id) request('?'+new URLSearchParams({workspace:id}),undefined,controller.signal)
          .then(result=>{if(!controller.signal.aborted)setView(result);}).catch(showError);
        return ()=>controller.abort();
      },[id,generation]);
      useEffect(()=>()=>{pending.current?.abort();catalogRequest.current?.abort();activityRequest.current?.abort();previewRequest.current?.abort();},[]);
      useEffect(()=>{
        if(!id||!hasLinked)return;
        const controller=new AbortController();
        let inFlight=false;
        async function refreshChatStates(){
          if(inFlight||document.visibilityState==='hidden')return;
          inFlight=true;
          try {
            const result=await request('?'+new URLSearchParams({workspace:id,chats:'1'}),undefined,controller.signal);
            if(!controller.signal.aborted)setChatStatus(previous=>JSON.stringify(previous)===JSON.stringify(result)?previous:result);
          } catch {
            if(!controller.signal.aborted)setChatStatus(null);
          } finally {inFlight=false;}
        }
        void refreshChatStates();
        document.addEventListener('visibilitychange',refreshChatStates);
        const timer=window.setInterval(refreshChatStates,2500);
        return ()=>{controller.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',refreshChatStates);};
      },[id,hasLinked,generation]);
      useEffect(()=>{if(editingId!==undefined)titleInput.current?.focus();},[editingId]);
      useEffect(()=>{if(showSettings)settingsHeading.current?.focus();},[showSettings]);
      useEffect(()=>{if(runPreview)previewHeading.current?.focus();},[runPreview]);
      function closePreview(){
        setRunPreview(null);
        if(previewOpener.current?.isConnected)previewOpener.current.focus();
      }
      async function previewRun(task,trigger){
        if(!id||previewRequest.current||!canRun(task))return;
        const controller=new AbortController();previewRequest.current=controller;previewOpener.current=trigger;
        setPreviewBusy(true);setError('');setNotice('');
        try{
          const data=await request('',{action:'preview-run',workspace:id,id:task.id,revision:task.revision},controller.signal);
          if(!controller.signal.aborted&&active.current===id)setRunPreview({...data.preview,id:task.id,revision:task.revision,title:task.title});
        }catch(e){if(!controller.signal.aborted&&active.current===id)showError(e);}
        finally{if(previewRequest.current===controller){previewRequest.current=null;setPreviewBusy(false);}}
      }
      function runConfirmation(){
        if(!runPreview)return null;
        const {id:taskId,revision,token,brief,selection,source,title}=runPreview;
        return h('section',{className:'suv-panel suv-stack','aria-labelledby':'suv-run-heading',
          onKeyDown:event=>{if(event.key==='Escape'&&!busy){event.stopPropagation();closePreview();}}},
          h('div',{className:'suv-row suv-split'},h('h2',{id:'suv-run-heading',ref:previewHeading,tabIndex:-1},'Review before running'),
            button('Cancel run preview',{disabled:busy,onClick:closePreview})),
          h('p',null,h('strong',null,'Task: '),title),
          h('p',null,h('strong',null,'Model: '),selection.provider+' / '+selection.model+
            (selection.reasoningEffort?' · '+selection.reasoningEffort:''),' · '+source),
          h('p',null,'This sends one turn to the linked Harness chat. The selected model applies to that turn. Separately configured Harness features can make their own calls; normal charges and permission prompts apply.'),
          h('pre',{className:'suv-run-brief','aria-label':'Exact brief to send',tabIndex:0},brief),
          h('div',{className:'suv-row'},button(busy?'Sending…':'Confirm and run',{variant:'primary',disabled:busy,
            onClick:()=>change('run',{id:taskId,revision,token},()=>setRunPreview(null))})));
      }
      function closeSettings(){
        setShowSettings(false);
        settingsTrigger.current?.focus();
      }
      function openEditor(task,trigger){
        opener.current=trigger;
        setError('');setNotice('');setConfirmDelete(false);setConfirmStop(false);
        setEditor(task?{id:task.id,title:task.title,dependencies:task.dependencies,details:task.details,revision:task.revision}:
          {id:null,title:'',dependencies:[],details:emptyDetails,revision:null});
      }
      function closeEditor(deleted=false){
        setEditor(null);setConfirmDelete(false);setConfirmStop(false);
        if (!deleted&&opener.current?.isConnected) opener.current.focus();
        else taskHeading.current?.focus();
      }
      function select(event){
        previewRequest.current?.abort();previewRequest.current=null;setPreviewBusy(false);setRunPreview(null);
        pending.current?.abort();pending.current=null;setBusy(false);
        activityRequest.current?.abort();activityRequest.current=null;setActivity(null);setActivityBusy(false);setChatStatus(null);setSearch('');setFilter('all');
        active.current=event.target.value;rememberWorkspace(active.current);setId(active.current);setView(null);
        setError('');setNotice('');setEditor(null);setConfirmDelete(false);setConfirmStop(false);
      }
      async function change(action,data={},after){
        if(!id||pending.current)return;
        const controller=new AbortController();pending.current=controller;
        setBusy(true);setError('');setNotice('');
        try{
          const result=await request('',{action,workspace:id,...data},controller.signal);
          if(!controller.signal.aborted&&active.current===id){
            setView(result);setNotice(action==='done'?'Task marked done. No verification ran.':action==='reopen'?'Task reopened.':result.message);await after?.(result);
          }
        }catch(e){if(!controller.signal.aborted&&active.current===id)showError(e);}
        finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
      }
      async function refreshCatalog(){
        if(catalogRequest.current)return;
        const controller=new AbortController();catalogRequest.current=controller;
        setCatalogBusy(true);setCatalogError('');
        try{const result=await request('?catalog=1',undefined,controller.signal);if(!controller.signal.aborted)setCatalog(result);}
        catch(e){if(!controller.signal.aborted)setCatalogError(e.message);}
        finally{if(catalogRequest.current===controller){catalogRequest.current=null;setCatalogBusy(false);}}
      }
      async function refreshActivity(){
        if(activityRequest.current||!id)return;
        const controller=new AbortController();activityRequest.current=controller;
        setActivityBusy(true);setError('');setActivity(null);
        try{
          const result=await request('?'+new URLSearchParams({workspace:id,activity:'1'}),undefined,controller.signal);
          if(!controller.signal.aborted&&active.current===id)setActivity(result);
        }catch(e){if(!controller.signal.aborted&&active.current===id)showError(e);}
        finally{if(activityRequest.current===controller){activityRequest.current=null;setActivityBusy(false);}}
      }
      function activityPanel(){
        if(!visible)return null;
        return h('section',{className:'suv-panel suv-stack','aria-label':'Harness activity'},
          h('h2',null,'Harness activity'),
          h('p',null,'A snapshot of activity reported by native Harness sessions in this workspace. Supervisor did not start or verify these runs.'),
          button(activity?'Refresh Harness activity':'Check Harness activity',{onClick:refreshActivity,disabled:activityBusy}),
          activityBusy?h('p',{role:'status'},'Checking Harness sessions…'):null,
          activity?.workspace===id?h('div',null,
            h('p',null,'Checked '+activity.scanned+' of '+activity.total+' registered sessions.'+
              (activity.total>activity.scanned?' Counts below are partial.':'')),
            h('ul',{'aria-label':'Activity counts'},
              ...[['turn','Active agent turns'],['subagent','Active subagents'],['job','Background jobs'],['schedule','Active schedules']]
                .map(([kind,label])=>h('li',{key:kind},label+': '+activity.counts[kind])))):null);
      }
      function board(){
        if(!visible)return null;
        const tasks=visible.tasks;
        const byId=new Map(tasks.map(task=>[task.id,task]));
        const duplicateTitles=new Set(tasks.map(task=>task.title).filter((title,i,all)=>all.indexOf(title)!==i));
        const titleOf=id=>{
          const task=byId.get(id);
          return task?(duplicateTitles.has(task.title)?task.title+' ('+id+')':task.title):id;
        };
        const finished=tasks.filter(t=>t.state==='done-manual');
        const ready=tasks.filter(t=>visualState(t)==='ready');
        const waiting=tasks.filter(t=>visualState(t)==='blocked');
        const doing=tasks.filter(t=>visualState(t)==='in-progress');
        const agentWorking=tasks.filter(t=>['starting','running'].includes(visualState(t)));
        const review=tasks.filter(t=>visualState(t)==='review');
        const help=tasks.filter(t=>['stopped','attention'].includes(visualState(t)));
        const paused=tasks.filter(t=>visualState(t)==='paused');
        const selected=editor?.id?byId.get(editor.id):null;
        const matches=task=>(filter==='all'||filter===visualState(task))&&
          (!search.trim()||[task.title,task.details.description,task.details.note].some(text=>text.toLowerCase().includes(search.trim().toLowerCase())));
        const running=tasks.filter(task=>chatState(task)==='running');
        const next=byId.get(visible.next);
        const focus=running[0]??agentWorking[0]??doing[0]??next??review[0];
        const focusKind=running[0]?'Agent working':agentWorking[0]?'Sending':doing[0]?'In progress':next?'Up next':'Ready for review';
        const chatLabels={running:'Agent running',idle:'Chat idle','not-attached':'Chat not loaded',unavailable:'Chat unavailable'};
        const linkedLabel=task=>task.chatLinked?(chatLabels[chatState(task)]??'Chat linked · checking status'):null;
        function chat(task){
          change('chat',{id:task.id,revision:latestRevision(task)},async result=>{
            const updated=result.tasks.find(t=>t.id===task.id);
            if(updated)setEditor(current=>current?.id===updated.id&&current.revision===task.revision?
              {...current,revision:updated.revision}:current);
            await openDraft(result.chat.sessionId,result.chat.created?taskPrompt(task):undefined);
          });
        }

        const dependencyCandidates=tasks.filter(task=>task.id!==editor?.id);
        const attention=task=>task.waitingOn.length?'Waiting for: '+task.waitingOn.map(titleOf).join(', '):
          task.dependencies.length?'After: '+task.dependencies.map(titleOf).join(', '):null;
        function act(action,task,after){
          change(action,{id:task.id,revision:latestRevision(task)},result=>{
            const updated=result.tasks.find(t=>t.id===task.id);
            if(updated)setEditor(current=>current?.id===task.id&&current.revision===task.revision?
              {...current,revision:updated.revision}:current);
            after?.();
          });
        }
        function captureStop(task){
          const observed=chatInfo(task);
          return observed?.state==='running'&&typeof observed.stopToken==='string'&&observed.stopToken?
            {id:task.id,revision:observed.revision??task.revision,turnToken:observed.stopToken}:null;
        }
        const item=task=>{
          const state=visualState(task);
          const primary={ready:['start','Start tracking'],'in-progress':['pause','Pause tracking'],
            paused:['resume','Resume tracking'],'done-manual':['reopen','Reopen']}[state];
          return h('li',{className:'suv-task',key:task.id},
            h('div',{className:'suv-task-info'},
              h('strong',null,titleOf(task.id)),
              attention(task)?h('span',{className:'suv-muted'},attention(task)):null,
              task.details.note?h('span',{className:'suv-muted'},'Progress: '+task.details.note.slice(0,160)+(task.details.note.length>160?'…':'')):null),
            h('div',{className:'suv-row'},
              h('span',{className:'suv-pill'},runLabels[state]??statuses[state]),
              task.chatLinked?h('span',{className:'suv-pill '+(chatState(task)==='running'?'suv-live':'' )},linkedLabel(task)):null,
              canRun(task)?button('Run task',{variant:'primary',disabled:busy||previewBusy,
                'aria-label':'Run task: '+titleOf(task.id),onClick:event=>previewRun(task,event.currentTarget)}):null,
              state==='running'&&captureStop(task)?button('Stop agent…',{variant:'outline',
                'aria-label':'Stop agent: '+titleOf(task.id),onClick:event=>{const target=captureStop(task);if(target){openEditor(task,event.currentTarget);setConfirmStop(target);}}}):null,
              runInfo(task)&&task.chatLinked&&!['starting'].includes(state)?button(
                ['review','stopped','attention'].includes(state)?'Continue in chat':'Open chat',{
                  variant:'outline',disabled:busy,onClick:()=>chat(task)}):null,
              primary?h('details',{className:'suv-manual'},h('summary',{'aria-label':'Manual tracking: '+titleOf(task.id)},'Manual tracking'),
                button(primary[1],{variant:'ghost',disabled:busy||task.waitingOn.length>0,
                  'aria-label':primary[1]+': '+titleOf(task.id),onClick:()=>act(primary[0],task,()=>taskHeading.current?.focus())})):null,
              button('Details',{variant:'outline','aria-label':'Details: '+titleOf(task.id),
                onClick:event=>openEditor(task,event.currentTarget)})));
        };
        const group=(name,rows)=>{
          const filtered=rows.filter(matches);
          return filtered.length?h('section',{className:'suv-stack',key:name},
            h('h2',null,name),h('ul',{className:'suv-tasks'},...filtered.map(item))):null;
        };
        const metrics=()=>h('section',{className:'suv-dashboard','aria-label':'Workspace overview'},
          h('h2',null,'Workspace overview'),
          h('dl',{className:'suv-metrics'},
            ...[['Ready',ready.length],['Underway',doing.length+agentWorking.length],['Paused or waiting',paused.length+waiting.length+help.length],['Ready for review',review.length]]
              .map(([label,count])=>h('div',{key:label,className:'suv-metric'},h('dt',null,label),h('dd',null,count)))),
          h('div',{className:'suv-next suv-stack'},
            h('div',{className:'suv-row suv-split'},h('p',null,focus?
              h('span',null,h('strong',null,focusKind+': '),titleOf(focus.id)):
              tasks.length===0?'Add a task to get started.':finished.length===tasks.length?'All tasks are done.':'No task is ready to start.'),
              focus? button('Open task',{variant:'outline',onClick:event=>openEditor(focus,event.currentTarget)}):null),
            tasks.length?h('div',{className:'suv-stack'},
              h('p',{className:'suv-muted'},finished.length+' of '+tasks.length+' done · '+running.length+' linked '+(running.length===1?'chat running':'chats running')),
              h('progress',{className:'suv-progress',max:tasks.length,value:finished.length,'aria-label':'Tasks done'})):null));
        const toolbar=()=>tasks.length>1?h('div',{className:'suv-search'},
          h('label',{className:'suv-field'},'Find tasks',h('input',{className:'suv-control',type:'search',value:search,placeholder:'Search title, details, or notes',
            onChange:event=>setSearch(event.target.value)})),
          h('label',{className:'suv-field'},'Status',h('select',{className:'suv-control','aria-label':'Filter task status',value:filter,
            onChange:event=>setFilter(event.target.value)},option('all','All statuses'),...Object.entries({...statuses,...runLabels}).map(([v,label])=>option(v,label))))):null;
        const taskDetails=()=>editor?h('section',{id:'suv-task-editor',className:'suv-panel suv-stack','aria-label':editor.id?'Task details':'New task',
          onKeyDown:event=>{if(event.key==='Escape'&&!busy){event.stopPropagation();if(confirmDelete)setConfirmDelete(false);else if(confirmStop)setConfirmStop(false);else closeEditor();}}},
          h('h2',null,editor.id?'Task details':'New task'),
          selected?h('p',{className:'suv-muted'},(runLabels[visualState(selected)]??statuses[selected.state])+(attention(selected)?' · '+attention(selected):'')):null,
          editor.id&&!selected?h('p',null,'This task no longer exists. Close these details and refresh the board.'):null,
          h('form',{className:'suv-stack',onSubmit:event=>{
            event.preventDefault();
            if(!editor.title.trim())return;
            const data={title:editor.title,dependencies:editor.dependencies,details:editor.details};
            if(editor.id)change('edit',{...data,id:editor.id,revision:editor.revision},result=>{
              const updated=result.tasks.find(task=>task.id===editor.id);
              if(updated)setEditor({id:updated.id,title:updated.title,dependencies:updated.dependencies,details:updated.details,revision:updated.revision});
            });
            else change('add',data,()=>closeEditor());
          }},
            h('label',{className:'suv-field'},'Task title',h('input',{className:'suv-control',ref:titleInput,
              required:true,'aria-label':'Task title',value:editor.title,disabled:busy,onChange:e=>setEditor({...editor,title:e.target.value}),
              maxLength:120,placeholder:'e.g. Build the feature'})),
            ...[['description','Description',3000,'What should be done?'],['acceptance','Acceptance criteria',2000,'How will you know it’s done?'],
               ['note','Progress notes',1000,'What changed, or what’s holding it up?']].map(([key,label,max,placeholder])=>
                h('label',{className:'suv-field',key},label,h('textarea',{className:'suv-control','aria-label':label,value:editor.details[key],
                  disabled:busy,maxLength:max,placeholder,onChange:e=>setEditor({...editor,details:{...editor.details,[key]:e.target.value}})}))),
            dependencyCandidates.length?h('details',null,h('summary',null,'Wait for another task (optional)'),...dependencyCandidates.map(task=>
              h('label',{key:task.id,className:'suv-check'},
                h('input',{type:'checkbox',checked:editor.dependencies.includes(task.id),
                  disabled:busy||(!editor.dependencies.includes(task.id)&&editor.dependencies.length>=10),
                  onChange:e=>setEditor({...editor,dependencies:e.target.checked?
                    [...editor.dependencies,task.id]:editor.dependencies.filter(x=>x!==task.id)})}),titleOf(task.id)))):null,
            h('div',{className:'suv-row'},
              button(editor.id?'Save changes':'Save task',{type:'submit',variant:'primary',disabled:busy||!editor.title.trim()||(editor.id&&!selected)}),
              button(editor.id?'Close details':'Cancel',{disabled:busy,onClick:()=>closeEditor()}))),
          selected?h('div',{className:'suv-stack'},
            h('div',{className:'suv-row'},
              canRun(selected)?button('Run task',{variant:'primary',disabled:busy||previewBusy,
                onClick:event=>previewRun(selected,event.currentTarget)}):null,
              button(selected.chatLinked?(runInfo(selected)?'Continue in chat':'Open linked chat'):'Open chat draft',{
                disabled:busy||(selected.chatLinked?chatState(selected)==='unavailable':!['ready','in-progress'].includes(selected.state)),
                onClick:()=>chat(selected)}),
              captureStop(selected)&&runInfo(selected)?.phase!=='starting'?button('Stop agent turn…',{variant:'outline',disabled:busy,onClick:()=>{setConfirmStop(captureStop(selected));setConfirmDelete(false);}}):null,
              button('Mark done',{disabled:busy||selected.state==='done-manual'||selected.waitingOn.length>0||['starting','running'].includes(visualState(selected))||runInfo(selected)?.needsAcknowledgment,
                onClick:()=>act('done',selected)}),
              button('Delete task…',{disabled:busy,onClick:()=>{setConfirmDelete(true);setConfirmStop(false);}})),
            runInfo(selected)?.needsAcknowledgment?button('Acknowledge interrupted run',{disabled:busy,
              onClick:()=>act('ack-run',selected)}):null,
            visualState(selected)==='review'?h('p',null,'The agent finished its turn. Review the changes and run the acceptance checks before marking done.'):null,
            h('p',{className:'suv-muted'},selected.chatLinked?linkedLabel(selected)+'. Tracking status and Harness execution are separate.':
              'Creates one linked chat with the saved brief as a draft. You decide when to send it.'),
            confirmStop?h('div',{className:'suv-confirm suv-stack',role:'group','aria-label':'Confirm stopping the linked chat'},
              h('strong',null,'Stop the current agent turn?'),
              h('p',{className:'suv-muted'},'This stops only the observed turn. If that turn has changed, reopen this confirmation. It does not undo work or stop other chats.'),
              h('div',{className:'suv-row'},button('Stop current turn',{variant:'outline',disabled:busy,
                onClick:()=>change('stop-chat',confirmStop,()=>setConfirmStop(false))}),
                button('Keep running',{disabled:busy,onClick:()=>setConfirmStop(false)}))):null,
            confirmDelete?h('div',{className:'suv-confirm suv-stack',role:'group','aria-label':'Confirm task deletion'},
              h('strong',null,'Permanently delete '+selected.title+'?'),
              h('p',{className:'suv-muted'},'This removes it from Supervisor, not your Harness chats. This can’t be undone.'),
              h('div',{className:'suv-row'},
                button('Delete permanently',{variant:'outline',disabled:busy,
                  onClick:()=>change('delete',{id:selected.id,revision:editor.revision,confirmed:true},()=>closeEditor(true))}),
                button('Keep task',{disabled:busy,onClick:()=>setConfirmDelete(false)}))):null):null):null;
        return h('section',{className:'suv-grid','aria-label':'Task board'},
          metrics(),
          h('div',{className:'suv-row suv-split'},h('h2',{ref:taskHeading,tabIndex:-1},'Tasks'),
            button('Add task',{ref:addButton,variant:'primary','aria-expanded':editor?.id===null,'aria-controls':editor?'suv-task-editor':undefined,
              onClick:event=>{if(editor?.id===null)titleInput.current?.focus();else openEditor(null,event.currentTarget);}})),
          taskDetails(),
          toolbar(),
          !tasks.length?h('div',{className:'suv-panel suv-stack'},h('strong',null,'No tasks yet'),h('p',{className:'suv-muted'},'Add the first piece of work you want to track.')):null,
          tasks.length&&!tasks.some(matches)?h('p',null,'No tasks match those filters.'):null,
          group('Agent runs',agentWorking),group('Ready for review',review),group('Needs attention',help),group('Manually in progress',doing),group('Ready to work on',ready),group('Paused',paused),group('Waiting',waiting),
          finished.filter(matches).length?(filter==='done-manual'?group('Done',finished):
            h('details',null,h('summary',null,'Done ('+finished.filter(matches).length+')'),h('ul',{className:'suv-tasks'},...finished.filter(matches).map(item)))):null);
      }
      function settings(){
        if(!showSettings)return null;
        const workspaceName=workspaces?.find(workspace=>workspace.id===id)?.title;
        const fallback=catalog?.defaultRoute;
        const defaultProvider=catalog?.groups.find(g=>g.id===fallback?.provider);
        const defaultModel=defaultProvider?.models.find(m=>m.id===fallback?.model);
        const defaultName=fallback?(defaultProvider?.name??fallback.provider)+' / '+(defaultModel?.name??fallback.model):null;
        return h('section',{id:'suv-settings',className:'suv-panel suv-stack suv-settings','aria-labelledby':'suv-settings-title',
          onKeyDown:event=>{if(event.key==='Escape'){event.stopPropagation();closeSettings();}}},
          h('header',{className:'suv-row suv-split'},h('h2',{id:'suv-settings-title',ref:settingsHeading,tabIndex:-1},'Supervisor settings'),
            button('Close settings',{onClick:closeSettings})),
          h('p',{className:'suv-muted suv-settings-scope'},h('strong',null,'Workspace: '),workspaceName??'None selected'),
          h('div',{className:'suv-next suv-stack'},
            h('p',null,h('strong',null,'Current Harness default: '),defaultName??(catalogBusy?'Loading…':'Not reported')),
            h('p',{className:'suv-muted'},'Run task uses the saved Developer preference when one is set. The other roles are saved for future workflows. This does not change the Harness default. To choose a model for a manual chat, use Harness; manage providers and credentials in Harness Settings.')),
          h('div',{className:'suv-row suv-split'},h('h2',null,'Model preferences'),
            button(catalogBusy?'Loading models…':'Refresh models',{variant:'outline',disabled:catalogBusy,onClick:refreshCatalog})),
          catalogError?h('p',{role:'alert',className:'suv-error'},catalogError,' You can retry with Refresh models.'):null,
          catalog?.unavailableProviders?h('p',null,'Some providers couldn’t be listed. Saved preferences are unchanged.'):null,
          catalog&&!catalog.groups.length?h('p',null,'No models are available. Configure a provider in Harness Settings, then refresh.'):null,
          !visible?h('p',{role:'status'},'Loading workspace preferences…'):h('div',{className:'suv-stack'},
            ...roles.map(([role,name,description])=>{
              const saved=visible.routes[role];
              const value=routeValue(saved);
              const available=catalog?.groups.some(g=>g.id===saved?.provider&&g.models.some(m=>m.id===saved?.model));
              return h('div',{key:role,className:'suv-pref-row'},
                h('div',{className:'suv-role-meta'},
                  h('label',{htmlFor:'suv-role-'+role},h('strong',null,name)),
                  h('details',{className:'suv-role-help',onKeyDown:event=>{
                    if(event.key==='Escape'&&event.currentTarget.open){
                      event.stopPropagation();event.currentTarget.open=false;event.currentTarget.querySelector('summary')?.focus();
                    }
                  }},h('summary',{'aria-label':'Help choosing a '+name+' model'},'?'),h('p',null,description))),
                h('select',{id:'suv-role-'+role,className:'suv-control','aria-label':name+' model',value,disabled:busy||catalogBusy||!catalog,onChange:e=>{
                  if(!e.target.value){change('route',{role,route:null});return;}
                  const [provider,model]=JSON.parse(e.target.value);change('route',{role,route:{provider,model}});
                }},option('','Not assigned'),
                  saved&&!available?option(value,saved.provider+' / '+saved.model+(catalog?' (unavailable)':'')):null,
                  ...(catalog?.groups??[]).map(g=>h('optgroup',{key:g.id,label:g.name},...g.models.map(m=>option(routeValue({provider:g.id,model:m.id}),m.name))))),
                saved?button('Clear '+name.toLowerCase(),{disabled:busy,onClick:()=>change('route',{role,route:null})}):null);
            })),
          h('p',{className:'suv-muted'},'Changes save to this workspace as you make them.'));
      }
      return h('main',{className:'suv'},
        h('style',null,css),
        h('div',{className:'suv-inner'},
          h('header',{className:'suv-stack'},
            h('div',{className:'suv-header'},h('h1',null,'Supervisor'),
              h('div',{className:'suv-row'},h('span',{className:'suv-pill'},'One turn at a time'),
                button('Settings',{ref:settingsTrigger,variant:'outline',disabled:!id,'aria-controls':showSettings?'suv-settings':undefined,
                  'aria-expanded':showSettings,onClick:()=>{
                    if(showSettings){closeSettings();return;}
                    setShowSettings(true);if(!catalog)void refreshCatalog();
                  }}))),
            h('p',{className:'suv-muted'},'Run a task with one confirmed Harness turn, or track work you’re doing yourself.'),
            h('div',{className:'suv-row'},
              h('label',{className:'suv-field'},'Workspace',h('select',{className:'suv-control','aria-label':'Workspace',value:id,onChange:select,disabled:!workspaces?.length},
                workspaces?.length?workspaces.map(w=>option(w.id,w.title)):option('',workspaces?'No registered workspaces':'Loading workspaces…'))))),
          error?h('p',{role:'alert',className:'suv-error'},error,' ',button('Refresh board',{onClick:()=>{setError('');setGeneration(generation+1);}})):null,
          h('div',{role:'status','aria-live':'polite',className:'suv-status'},notice),
          workspaces?.length===0?h('p',null,'Add a workspace in the Harness sidebar to get started.'):null,
          id&&!visible&&!error?h('p',{role:'status'},'Loading tasks…'):null,
          settings(),
          runConfirmation(),
          board(),
          id?h('details',{className:'suv-panel'},
            h('summary',null,'Activity and refresh'),
            h('div',{className:'suv-stack'},
              h('div',{className:'suv-row'},
                button('Harness activity',{'aria-pressed':showActivity,onClick:()=>setShowActivity(!showActivity)}),
                button('Refresh board',{disabled:busy,onClick:()=>{setError('');setGeneration(generation+1);}})),
              showActivity?activityPanel():null)):null));
    }

    function apply(ctx){
      ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key,inject:()=>({
        async openDraft(sessionId,prompt){
          if(prompt===undefined){ctx.uiWorkspace.openSession(sessionId);return;}
          await ctx.sessions.using(sessionId,{source:'workspaceOperation'},async reference=>{
            const binding=await reference.ready;
            const result=ctx.conversation.input.requestDraftInitialization(binding,{prompt,whenDraftExists:'keep'});
            if(result==='blocked')throw Error('The task chat was linked, but the draft could not be filled. Reopen the linked chat.');
            ctx.uiWorkspace.openSession(sessionId);
          });
        },
      })},Panel));
      ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:key,order:8,label:'Supervisor'},icon));
    }
    return {apply,inject:['slots','uiWorkspace','sessions','conversation']};
  },
});
