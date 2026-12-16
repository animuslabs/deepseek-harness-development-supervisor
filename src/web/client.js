/* Harness Web client bundle entry (0.3.0-rc.2 module registration format). */
window.__ModuleLoader__.load({
  id:'deepseek-harness-development-supervisor',
  factory:require=>{
    const {createElement:h,useEffect,useRef,useState}=require('react');
    const {Button}=require('@deepseek-ai/dsh-client-ui-primitives/client');
    const key='development-supervisor';
    const roles=[['controller','Controller'],['developer','Developer'],['reviewer','Reviewer'],['verifier','Verifier']];
    const statuses={ready:'Ready',blocked:'Blocked','done-manual':'Done manually'};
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
      .suv :where(button,select,input,summary,[tabindex]):focus-visible { outline:2px solid Highlight; outline-offset:2px }
      .suv-status:empty { position:absolute; width:1px; height:1px; overflow:hidden }
      .suv-error { border-inline-start:3px solid currentColor; padding-inline-start:10px }
      .suv-pill { font-size:12px; white-space:nowrap; padding:2px 6px; border-radius:5px; background:color-mix(in srgb,currentColor 8%,transparent) }
      .suv-pref-row { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:end; gap:8px; min-width:0 }
      .suv-check { display:flex; align-items:center; gap:7px; min-height:40px; overflow-wrap:anywhere; cursor:pointer }
      .suv [aria-pressed=true] { box-shadow:inset 0 -2px currentColor }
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
    function Panel(){
      const [workspaces,setWorkspaces]=useState(null);
      const [id,setId]=useState('');
      const [view,setView]=useState(null);
      const [tab,setTab]=useState('board');
      const [activity,setActivity]=useState(null);
      const [activityBusy,setActivityBusy]=useState(false);
      const [catalog,setCatalog]=useState(null);
      const [catalogBusy,setCatalogBusy]=useState(false);
      const [busy,setBusy]=useState(false);
      const [error,setError]=useState('');
      const [notice,setNotice]=useState('');
      const [generation,setGeneration]=useState(0);
      const [adding,setAdding]=useState(false);
      const addButton=useRef(null);
      const titleInput=useRef(null);
      const taskHeading=useRef(null);
      const [title,setTitle]=useState('');
      const [deps,setDeps]=useState([]);
      const active=useRef(id);
      const pending=useRef(null);
      const catalogRequest=useRef(null);
      const activityRequest=useRef(null);
      const visible=view?.workspace===id?view:null;
      const showError=e=>{if(e?.name!=='AbortError')setError(e.message);};
      useEffect(()=>{
        const controller=new AbortController();
        request('',undefined,controller.signal).then(result=>{
          setWorkspaces(result.workspaces);
          setId(previous=>result.workspaces.some(w=>w.id===previous)?previous:result.workspaces[0]?.id||'');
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
      useEffect(()=>()=>{pending.current?.abort();catalogRequest.current?.abort();activityRequest.current?.abort();},[]);
      useEffect(()=>{if(adding)titleInput.current?.focus();},[adding]);
      function closeComposer(){
        setAdding(false);setTitle('');setDeps([]);
        addButton.current?.focus();
      }
      function select(event){
        pending.current?.abort();pending.current=null;setBusy(false);
        activityRequest.current?.abort();activityRequest.current=null;setActivity(null);setActivityBusy(false);
        active.current=event.target.value;setId(active.current);setView(null);
        setError('');setNotice('');setAdding(false);setTitle('');setDeps([]);
      }
      async function change(action,data={},after){
        if(!id||pending.current)return;
        const controller=new AbortController();pending.current=controller;
        setBusy(true);setError('');setNotice('');
        try{
          const result=await request('',{action,workspace:id,...data},controller.signal);
          if(!controller.signal.aborted&&active.current===id){
            setView(result);setNotice(action==='done'?'Task marked done. No verification ran.':action==='reopen'?'Task reopened.':result.message);after?.();
          }
        }catch(e){if(!controller.signal.aborted&&active.current===id)showError(e);}
        finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
      }
      async function refreshCatalog(){
        if(catalogRequest.current)return;
        const controller=new AbortController();catalogRequest.current=controller;
        setCatalogBusy(true);setError('');
        try{const result=await request('?catalog=1',undefined,controller.signal);if(!controller.signal.aborted)setCatalog(result);}
        catch(e){if(!controller.signal.aborted)showError(e);}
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
        const ready=tasks.filter(t=>t.state==='ready');
        const waiting=tasks.filter(t=>t.state==='blocked');
        const item=task=>h('li',{className:'suv-task',key:task.id},
          h('div',{className:'suv-task-info'},
            h('strong',null,titleOf(task.id)),
            task.dependencies.length?h('span',{className:'suv-muted'},
              (task.state==='blocked'?'Waiting for: ':'After: ')+task.dependencies
                .filter(id=>task.state!=='blocked'||byId.get(id)?.state!=='done-manual').map(titleOf).join(', ')):null),
          h('div',{className:'suv-row'},
            h('span',{className:'suv-pill'},statuses[task.state]),
            task.state==='blocked'?null:button(task.state==='done-manual'?'Reopen':'Mark done',{
              variant:'ghost',disabled:busy,
              'aria-label':(task.state==='done-manual'?'Reopen ':'Mark done: ')+titleOf(task.id),
              onClick:()=>change(task.state==='done-manual'?'reopen':'done',{id:task.id},()=>taskHeading.current?.focus())})));
        const group=(name,rows)=>rows.length?h('section',{className:'suv-stack',key:name},
          h('h2',null,name),h('ul',{className:'suv-tasks'},...rows.map(item))):null;
        return h('section',{className:'suv-grid','aria-label':'Task board'},
          h('div',{className:'suv-row suv-split'},h('h2',{ref:taskHeading,tabIndex:-1},'Tasks'),
            button('Add task',{ref:addButton,variant:'primary','aria-expanded':adding,'aria-controls':adding?'suv-add-task':undefined,
              onClick:()=>{if(adding)titleInput.current?.focus();else {setNotice('');setError('');setAdding(true);}}})),
          adding?h('form',{id:'suv-add-task',className:'suv-panel suv-stack',onKeyDown:event=>{if(event.key==='Escape'&&!busy){event.stopPropagation();closeComposer();}},
            onSubmit:event=>{event.preventDefault();if(title.trim())change('add',{title,dependencies:deps},closeComposer);}},
            h('label',{className:'suv-field'},'Task title',h('input',{className:'suv-control',ref:titleInput,
              required:true,'aria-label':'Task title',value:title,onChange:e=>setTitle(e.target.value),maxLength:120,placeholder:'e.g. Build the feature'})),
            tasks.length?h('details',null,h('summary',null,'Wait for another task (optional)'),...tasks.map(task=>h('label',{key:task.id,className:'suv-check'},
              h('input',{type:'checkbox',checked:deps.includes(task.id),disabled:busy||(!deps.includes(task.id)&&deps.length>=10),
                onChange:e=>setDeps(previous=>e.target.checked?[...previous,task.id]:previous.filter(x=>x!==task.id))}),titleOf(task.id)))):null,
            h('div',{className:'suv-row'},button('Save task',{type:'submit',variant:'primary',disabled:busy||!title.trim()}),
              button('Cancel',{disabled:busy,onClick:closeComposer}))):null,
          tasks.length? h('div',{className:'suv-stack'},
            h('p',{className:'suv-muted'},finished.length+' of '+tasks.length+' done'),
            h('progress',{className:'suv-progress',max:tasks.length,value:finished.length,'aria-label':'Tasks done'}),
            h('p',{className:'suv-next'},visible.next?h('span',null,h('strong',null,'Up next: '),titleOf(visible.next)):
              waiting.length?'No task is ready yet. Check what each task is waiting for.':'All tasks are done.')) :
            h('div',{className:'suv-panel suv-stack'},h('strong',null,'No tasks yet'),h('p',{className:'suv-muted'},'Add the first piece of work you want to track.')),
          group('Ready to work on',ready),group('Waiting',waiting),
          finished.length?h('details',null,h('summary',null,'Done ('+finished.length+')'),h('ul',{className:'suv-tasks'},...finished.map(item))):null);
      }
      function settings(){
        if(!visible)return null;
        return h('section',{className:'suv-panel suv-stack','aria-label':'Workspace model settings'},
          h('h2',null,'Model preferences by role'),
          h('p',null,'These choices are saved for this workspace. They don’t start agents, change the Harness default, or authorize paid usage.'),
          button(catalog?'Refresh model catalog':'Load Harness model catalog',{disabled:catalogBusy,onClick:refreshCatalog}),
          catalogBusy?h('p',{role:'status'},'Loading available models…'):null,
          catalog?.unavailableProviders?h('p',null,'Some providers could not be listed. Existing preferences are preserved.'):null,
          catalog&&!catalog.groups.length?h('p',null,'Harness did not report any available models.'):null,
          ...roles.map(([role,name])=>{
            const saved=visible.routes[role];
            const value=routeValue(saved);
            const available=catalog?.groups.some(g=>g.id===saved?.provider&&g.models.some(m=>m.id===saved?.model));
            return h('div',{key:role,className:'suv-pref-row'},
              h('label',{className:'suv-field'},name+' model',h('select',{className:'suv-control','aria-label':name+' model',value,disabled:busy||catalogBusy||!catalog,onChange:e=>{
                if(!e.target.value){change('route',{role,route:null});return;}
                const [provider,model]=JSON.parse(e.target.value);change('route',{role,route:{provider,model}});
              }},option('','Not assigned'),
              saved&&!available?option(value,saved.provider+' / '+saved.model+(catalog?' (unavailable)':'')):null,
              ...(catalog?.groups??[]).map(g=>h('optgroup',{key:g.id,label:g.name},...g.models.map(m=>option(routeValue({provider:g.id,model:m.id}),m.name)))))),
              saved?button('Clear '+name.toLowerCase(),{disabled:busy,onClick:()=>change('route',{role,route:null})}):null);
          }));
      }
      return h('main',{className:'suv'},
        h('style',null,css),
        h('div',{className:'suv-inner'},
          h('header',{className:'suv-stack'},
            h('div',{className:'suv-header'},h('h1',null,'Supervisor'),h('span',{className:'suv-pill'},'Manual tracking')),
            h('p',{className:'suv-muted'},'Track work in a workspace. Marking a task done won’t run an agent or check its work.'),
            h('div',{className:'suv-row'},
              h('label',{className:'suv-field'},'Workspace',h('select',{className:'suv-control','aria-label':'Workspace',value:id,onChange:select,disabled:!workspaces?.length},
                workspaces?.length?workspaces.map(w=>option(w.id,w.title)):option('',workspaces?'No registered workspaces':'Loading workspaces…'))))),
          error?h('p',{role:'alert',className:'suv-error'},error,' ',button('Refresh board',{onClick:()=>{setError('');setGeneration(generation+1);}})):null,
          h('div',{role:'status','aria-live':'polite',className:'suv-status'},notice),
          workspaces?.length===0?h('p',null,'Add a workspace in the Harness sidebar to get started.'):null,
          id&&!visible&&!error?h('p',{role:'status'},'Loading tasks…'):null,
          board(),
          id?h('details',{className:'suv-panel'},
            h('summary',null,'Models and activity'),
            h('div',{className:'suv-stack'},
              h('div',{className:'suv-row'},
                button('Model settings',{'aria-pressed':tab==='settings',onClick:()=>setTab(tab==='settings'?'board':'settings')}),
                button('Harness activity',{'aria-pressed':tab==='activity',onClick:()=>setTab(tab==='activity'?'board':'activity')}),
                button('Refresh board',{disabled:busy,onClick:()=>{setError('');setGeneration(generation+1);}})),
              tab==='settings'?settings():tab==='activity'?activityPanel():null)):null));
    }

    function apply(ctx){
      ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key},Panel));
      ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:key,order:8,label:'Supervisor'},icon));
    }
    return {apply,inject:['slots']};
  },
});
