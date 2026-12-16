/* Harness Web client bundle entry (0.3.0-rc.2 module registration format). */
window.__ModuleLoader__.load({
  id:'deepseek-harness-development-supervisor',
  factory:require=>{
    const {createElement:h,useEffect,useRef,useState}=require('react');
    const key='development-supervisor';
    const roles=[['controller','Controller'],['developer','Developer'],['reviewer','Reviewer'],['verifier','Verifier']];
    const statuses={ready:'Ready',blocked:'Blocked','done-manual':'Done manually'};
    const block={padding:16,border:'1px solid color-mix(in srgb, currentColor 18%, transparent)',borderRadius:12};
    const stack={display:'grid',gap:12};
    const row={display:'flex',flexWrap:'wrap',alignItems:'center',gap:8};
    const control={font:'inherit',color:'inherit',background:'transparent',padding:'6px 10px',border:'1px solid color-mix(in srgb, currentColor 35%, transparent)',borderRadius:7,maxWidth:'100%'};
    const button=(label,props={})=>h('button',{type:'button',style:control,...props},label);
    const warning={borderInlineStart:'3px solid currentColor',paddingInlineStart:8};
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
      const [taskId,setTaskId]=useState('');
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
      function select(event){
        pending.current?.abort();pending.current=null;setBusy(false);
        activityRequest.current?.abort();activityRequest.current=null;setActivity(null);setActivityBusy(false);
        active.current=event.target.value;setId(active.current);setView(null);
        setError('');setNotice('');setTaskId('');setTitle('');setDeps([]);
      }
      async function change(action,data={},after){
        if(!id||pending.current)return;
        const controller=new AbortController();pending.current=controller;
        setBusy(true);setError('');setNotice('');
        try{
          const result=await request('',{action,workspace:id,...data},controller.signal);
          if(!controller.signal.aborted&&active.current===id){
            setView(result);setNotice(result.message);after?.();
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
        return h('section',{style:{...stack,...block},'aria-label':'Harness activity'},
          h('h2',{style:{margin:0,fontSize:17}},'Harness activity'),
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
      const totals=visible?['ready','blocked','done-manual'].map(state=>h('div',{style:block,key:state},
        h('strong',null,visible.tasks.filter(task=>task.state===state).length),' ',statuses[state])):[];
      function board(){
        if(!visible)return null;
        return h('section',{style:stack,'aria-label':'Task board'},
          h('div',{style:row},...totals),
          h('p',null,visible.next?'Next unblocked task: '+visible.next:'No pending task is unblocked.'),
          visible.tasks.length===0?h('p',null,'No tasks yet. Add the first task below.'):
            h('ul',{style:{...stack,padding:0,listStyle:'none'}},...visible.tasks.map(task=>h('li',{style:{...block,...stack},key:task.id},
              h('div',{style:row},h('strong',{style:{overflowWrap:'anywhere'}},task.title),h('code',null,task.id),h('span',null,'· '+statuses[task.state])),
              task.dependencies.length?h('span',null,'Depends on: '+task.dependencies.join(', ')):null,
              task.state==='done-manual'?button('Reopen',{disabled:busy,onClick:()=>change('reopen',{id:task.id}),'aria-label':'Reopen '+task.id}):
                button('Mark done manually',{disabled:busy||task.state==='blocked',onClick:()=>change('done',{id:task.id}),'aria-label':'Mark '+task.id+' done manually'})))),
          h('form',{style:{...block,...stack},onSubmit:event=>{
            event.preventDefault();change('add',{id:taskId,title,dependencies:deps},()=>{setTaskId('');setTitle('');setDeps([]);});
          }},
            h('h2',{style:{margin:0,fontSize:17}},'Add a task'),
            h('label',null,'Task ID ',h('input',{style:control,required:true,'aria-label':'Task ID',pattern:'[a-z][a-z0-9\\-]{0,31}',value:taskId,onChange:e=>setTaskId(e.target.value),maxLength:32,placeholder:'review'})),
            h('label',null,'Title ',h('input',{style:control,required:true,'aria-label':'Title',value:title,onChange:e=>setTitle(e.target.value),maxLength:120,placeholder:'Review the changes'})),
            visible.tasks.length?h('details',null,h('summary',null,'Dependencies (optional)'),...visible.tasks.map(task=>h('label',{key:task.id,style:{display:'block'}},
              h('input',{type:'checkbox',checked:deps.includes(task.id),disabled:!deps.includes(task.id)&&deps.length>=10,onChange:e=>setDeps(previous=>e.target.checked?[...previous,task.id]:previous.filter(x=>x!==task.id))}),' '+task.title))):null,
            button('Add task',{type:'submit',disabled:busy})));
      }
      function settings(){
        if(!visible)return null;
        return h('section',{style:{...stack,...block},'aria-label':'Workspace model settings'},
          h('h2',{style:{margin:0,fontSize:17}},'Model preferences by role'),
          h('p',null,'These choices are saved for this workspace. They don’t start agents, change the Harness default, or authorize paid usage.'),
          button(catalog?'Refresh model catalog':'Load Harness model catalog',{disabled:catalogBusy,onClick:refreshCatalog}),
          catalogBusy?h('p',{role:'status'},'Loading available models…'):null,
          catalog?.unavailableProviders?h('p',null,'Some providers could not be listed. Existing preferences are preserved.'):null,
          catalog&&!catalog.groups.length?h('p',null,'Harness did not report any available models.'):null,
          ...roles.map(([role,name])=>{
            const saved=visible.routes[role];
            const value=routeValue(saved);
            const available=catalog?.groups.some(g=>g.id===saved?.provider&&g.models.some(m=>m.id===saved?.model));
            return h('div',{key:role,style:row},
              h('label',null,name+' model ',h('select',{style:control,'aria-label':name+' model',value,disabled:busy||catalogBusy||!catalog,onChange:e=>{
                if(!e.target.value){change('route',{role,route:null});return;}
                const [provider,model]=JSON.parse(e.target.value);change('route',{role,route:{provider,model}});
              }},option('','Not assigned'),
              saved&&!available?option(value,saved.provider+' / '+saved.model+(catalog?' (unavailable)':'')):null,
              ...(catalog?.groups??[]).map(g=>h('optgroup',{key:g.id,label:g.name},...g.models.map(m=>option(routeValue({provider:g.id,model:m.id}),m.name)))))),
              saved?button('Clear '+name.toLowerCase(),{disabled:busy,onClick:()=>change('route',{role,route:null})}):null);
          }));
      }
      return h('main',{style:{boxSizing:'border-box',overflow:'auto',height:'100%',padding:'22px clamp(12px, 4vw, 40px)',color:'inherit'}},
        h('div',{style:{...stack,maxWidth:960,margin:'0 auto'}},
          h('h1',{style:{margin:0,fontSize:25}},'Supervisor'),
          h('p',{style:{margin:0}},'Manual mode. No agent runs or independent verification in this build.'),
          h('div',{style:row},
            h('label',null,'Workspace ',h('select',{style:control,'aria-label':'Workspace',value:id,onChange:select,disabled:!workspaces?.length},
              workspaces?.length?workspaces.map(w=>option(w.id,w.title)):option('',workspaces?'No registered workspaces':'Loading workspaces…'))),
            button('Refresh',{disabled:busy,onClick:()=>{setError('');setGeneration(generation+1);}})),
          error?h('p',{role:'alert',style:warning},error):null,
          notice?h('p',{role:'status'},notice):null,
          workspaces?.length===0?h('p',null,'Register a workspace in the Harness sidebar to get started.'):null,
          id&&!visible&&!error?h('p',{role:'status'},'Loading workspace…'):null,
          visible?h('nav',{style:row,'aria-label':'Supervisor views'},
            button('Task board',{'aria-pressed':tab==='board',onClick:()=>setTab('board')}),
            button('Model settings',{'aria-pressed':tab==='settings',onClick:()=>setTab('settings')}),
            button('Harness activity',{'aria-pressed':tab==='activity',onClick:()=>setTab('activity')})):null,
          tab==='board'?board():tab==='settings'?settings():activityPanel()));
    }
    function apply(ctx){
      ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key},Panel));
      ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:key,order:8,label:'Supervisor'},icon));
    }
    return {apply,inject:['slots']};
  },
});
