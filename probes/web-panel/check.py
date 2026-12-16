"""Offline native Web browser check. Requires installed Harness, pnpm and Playwright Chromium."""
import json, os, re, shutil, subprocess, tempfile, time
from pathlib import Path
src=Path(__file__).resolve().parent
def run(root):
    root=root.resolve()
    for name in ['home','dsh','cache','alpha','beta','bin']:
        (root/name).mkdir()
    pnpm_home=Path.home()/'.cache/node/corepack/v1/pnpm'
    pnpm=next((pnpm_home/v/'bin/pnpm.cjs' for v in ['10.34.5','10.11.0']
        if (pnpm_home/v/'bin/pnpm.cjs').is_file()),None)
    if not pnpm: raise SystemExit('Install or cache pnpm offline first.')
    node=shutil.which('node')
    if not node: raise SystemExit('Node not found.')
    shim=root/'bin/pnpm'
    import shlex
    shim.write_text('#!/bin/sh\nexec '+shlex.quote(node)+' '+shlex.quote(str(pnpm))+' "$@"\n')
    shim.chmod(0o700)
    env={'HOME':str(root/'home'),'DSH_HOME':str(root/'dsh'),'XDG_CACHE_HOME':str(root/'cache'),
         'PATH':str(root/'bin')+os.pathsep+os.environ['PATH'],'SUPERVISOR_PROBE_ROOT':str(root),
         'npm_config_offline':'true','npm_config_ignore_scripts':'true','COREPACK_ENABLE_NETWORK':'0',
         'SUPERVISOR_FIXTURE_TOKEN':'not-a-real-credential'}
    shutil.copyfile(src/'fixture.mjs',root/'fixture.mjs')
    profile_overlay=[
        {'id':'llm-deepseek','disabled':True},{'id':'llm-deepseek-account','disabled':True},
        {'id':'ui-settings-models','config':{'credentialOnboarding':False}},
        {'id':'agent-default-model','config':{'provider':'panel-local','model':'panel-model'}},
        {'insert':[{'id':'panel-fixture-model','name':'@deepseek-ai/dsh-llm-pi-ai/provider',
             'config':{'provider':'panel-local','displayName':'Fixture Local','api':'openai-completions',
                'apiKeyEnv':'SUPERVISOR_FIXTURE_TOKEN','baseURL':'http://127.0.0.1:1/v1',
                'models':[{'id':'panel-model','contextWindow':8192,'maxTokens':512}]}},
             {'id':'panel-fixture-workspaces','name':'./fixture.mjs'}]}]
    overlay=root/'fixture.yml'
    overlay.write_text(json.dumps(profile_overlay))
    bundle=subprocess.check_output(['npm','pack',str(src.parent.parent),'--offline','--ignore-scripts','--pack-destination',str(root),'--json'],cwd=root,env=env,text=True)
    file=root/json.loads(bundle)[0]['filename']
    subprocess.run(['dsh','plugin','--profile','web','add','--offline','--ignore-scripts',str(file)],cwd=root,env=env,
        check=True,stdout=subprocess.DEVNULL)
    for phase in ['first','restart']:
        with (root/(phase+'.log')).open('w+') as log:
            host=subprocess.Popen(['dsh','--profile','web','--patch',str(overlay),'--host','127.0.0.1','--port','0','--no-open'],
                cwd=root,env=env,stdout=log,stderr=log)
            try:
                limit=time.monotonic()+15
                while time.monotonic()<limit:
                    log.seek(0)
                    out=log.read()
                    matches=re.findall(r'http://127\.0\.0\.1:[1-9]\d*/\?token=[^\s\x1b]+',out)
                    if matches: break
                    if host.poll() is not None: break
                    time.sleep(.15)
                else: matches=[]
                if not matches:
                    safe=re.sub(r'([?&]token=)[^\s\x1b]+',r'\1[redacted]',out)
                    raise RuntimeError(safe[-3200:])
                browser_env={**env,'PLAYWRIGHT_MODULE':os.environ['PLAYWRIGHT_MODULE'],
                    'PLAYWRIGHT_BROWSERS_PATH':os.environ['PLAYWRIGHT_BROWSERS_PATH']}
                if 'SUPERVISOR_SCREENSHOTS' in os.environ:
                    browser_env['SUPERVISOR_SCREENSHOTS']=os.environ['SUPERVISOR_SCREENSHOTS']
                subprocess.run([node,str(src/'browser.mjs'),phase],input=matches[-1],text=True,
                    env=browser_env,check=True,timeout=40)
            finally:
                if host.poll() is None:
                    host.terminate()
                    try:host.wait(6)
                    except subprocess.TimeoutExpired:host.kill();host.wait()
if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='supervisor-native-panel-') as name:
        run(Path(name))
