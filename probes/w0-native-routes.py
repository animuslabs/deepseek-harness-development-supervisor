"""W0 only: exercise the installed Harness with two local fixture routes."""
import contextlib
import http.server
import json
import os
from pathlib import Path
import queue
import shutil
import subprocess
import tempfile
import threading
import time

class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        label = self.path.split('/')[1]
        req = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        model = req.get('model')
        self.server.requests.put((self.path, model))
        if label not in ('controller', 'developer') or model != f'w0-{label}':
            self.send_error(400)
            return
        if self.server.hold_developer and label == 'developer':
            self.server.release.wait(timeout=5)
            return
        if self.server.fail_developer and label == 'developer':
            body = json.dumps({'error': {'message': 'W0 local rate limit', 'type': 'rate_limit_error'}}).encode()
            self.send_response(429)
            self.send_header('Content-Type', 'application/json')
        else:
            base = {'id': 'w0-local', 'object': 'chat.completion.chunk', 'created': 1, 'model': model}
            events = (
                {**base, 'choices': [{'index': 0, 'delta': {'role': 'assistant', 'content': f'W0_{label}_OK'}, 'finish_reason': None}]},
                {**base, 'choices': [{'index': 0, 'delta': {}, 'finish_reason': 'stop'}],
                 'usage': {'prompt_tokens': 1, 'completion_tokens': 1, 'total_tokens': 2}},
            )
            body = (''.join('data: ' + json.dumps(event) + '\n\n' for event in events) + 'data: [DONE]\n\n').encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

class Acp:
    def __init__(self, process):
        self.process = process
        self.inbox = queue.Queue()
        self.seq = 0
        self.updates = []
        def read():
            try:
                for line in process.stdout:
                    self.inbox.put(json.loads(line))
            finally:
                self.inbox.put(None)
        threading.Thread(target=read, daemon=True).start()

    def send(self, method, params, *, notification=False):
        msg = {'jsonrpc':'2.0', 'method':method, 'params':params}
        if not notification:
            self.seq += 1
            msg['id'] = self.seq
        self.process.stdin.write(json.dumps(msg)+'\n')
        self.process.stdin.flush()
        return msg.get('id')

    def call(self, method, params):
        return self.wait(self.send(method, params), method)

    def wait(self, ident, method):
        self.updates.clear()
        until = time.monotonic() + 15
        while True:
            msg = self.inbox.get(timeout=max(0.01, until-time.monotonic()))
            if msg is None or time.monotonic() > until:
                raise RuntimeError(f'{method}: closed or timed out')
            if msg.get('id') == ident and ('result' in msg or 'error' in msg):
                return msg
            if msg.get('method') == 'session/update':
                self.updates.append(msg['params'])

    def ok(self, method, params):
        response = self.call(method, params)
        if 'error' in response:
            raise RuntimeError(f'{method}: {response["error"]}')
        return response['result']

@contextlib.contextmanager
def process(dsh, w, env, patch=None):
    cmd = [dsh, '--profile', 'acp'] + (['--patch', str(patch)] if patch else [])
    log = w/'logs.txt'
    with log.open('w+') as stderr:
        p = subprocess.Popen(cmd, cwd=w, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=stderr, text=True)
        try:
            a = Acp(p)
            a.ok('initialize', {'protocolVersion':1,'clientCapabilities':{}})
            yield a
        except Exception:
            stderr.seek(0)
            print(stderr.read()[-4000:], flush=True)
            raise
        finally:
            p.stdin.close()
            try:
                rc = p.wait(timeout=8)
            except subprocess.TimeoutExpired:
                p.kill()
                p.wait(timeout=8)
                raise
            if rc:
                raise RuntimeError(f'ACP exited {rc}')

def value(result, key):
    return next(x['currentValue'] for x in result['configOptions'] if x['id']==key)

def run(w, dsh, port, requests, server):
    names = { 'HOME':'home','DSH_HOME':'dsh','XDG_CONFIG_HOME':'cfg','XDG_DATA_HOME':'data','XDG_CACHE_HOME':'cache' }
    for directory in (*names.values(), 'one', 'two'):
        (w/directory).mkdir()
    env = {k:str(w/v) for k,v in names.items()}
    env.update(PATH=os.environ['PATH'], USER='supervisor-w0', SUPERVISOR_FIXTURE_TOKEN='not-a-real-credential')
    marker = w/'lifecycle'
    (w/'fixture.mjs').write_text(
        "import { appendFileSync } from 'node:fs';\n"
        "export function apply(ctx) {\n"
        f"  const marker = {json.dumps(str(marker))};\n"
        "  appendFileSync(marker, 'load\\n');\n"
        "  ctx.effect(() => () => appendFileSync(marker, 'dispose\\n'));\n"
        "}\n"
    )
    patch = w/'fixture.yml'
    def route(label):
        return {'id':f'w0-{label}', 'name':'@deepseek-ai/dsh-llm-pi-ai/provider',
                'config':{'provider':f'w0-{label}', 'displayName':f'W0 {label}',
                          'api':'openai-completions', 'apiKeyEnv':'SUPERVISOR_FIXTURE_TOKEN',
                          'baseURL':f'http://127.0.0.1:{port}/{label}/v1',
                          'retryPolicy':{'mode':'normal','maxRetries':0},
                          'models':[{'id':f'w0-{label}','contextWindow':8192,'maxTokens':512}]}}
    cfg = [
        {'id':'llm-deepseek','disabled':True},
        {'id':'llm-deepseek-account','disabled':True},
        {'id':'agent-default-model','config':{'provider':'w0-controller','model':'w0-controller'}},
        {'id':'acp','config':{'provider':'w0-controller','model':'w0-controller'}},
        {'insert':[route('controller'),route('developer'),{'id':'w0-lifecycle','name':'./fixture.mjs'}]},
    ]
    # JSON is a valid YAML representation.
    patch.write_text(json.dumps(cfg))
    def create(a,name):
        return a.ok('session/new',{'cwd':str(w/name),'mcpServers':[]})
    def choose(a,sid,label):
        return a.ok('session/set_config_option', {'sessionId':sid,'configId':'model','value':json.dumps([f'w0-{label}',f'w0-{label}'],separators=(',',':'))})
    def prompt(a,sid,label):
        result=a.ok('session/prompt',{'sessionId':sid,'prompt':[{'type':'text','text':'Synthetic routing check. Return the fixture marker.'}]})
        assert result.get('stopReason') == 'end_turn', result
        assert f'W0_{label}_OK' in json.dumps(a.updates), a.updates
        assert requests.get(timeout=2)==(f'/{label}/v1/chat/completions',f'w0-{label}')
        assert requests.empty()
    with process(dsh,w,env,patch) as a:
        assert marker.read_text()=='load\n'
        r1,r2=create(a,'one'),create(a,'two')
        a1,a2=r1['sessionId'],r2['sessionId']
        default=value(r1,'model')
        assert json.loads(default)==['w0-controller','w0-controller']
        options=next(x['options'] for x in r2['configOptions'] if x['id']=='model')
        assert {'w0-controller','w0-developer'} <= {x['group'] for x in options}
        assert json.loads(value(choose(a,a2,'developer'),'model'))==['w0-developer','w0-developer']
        prompt(a,a1,'controller')
        prompt(a,a2,'developer')
        assert value(create(a,'one'),'model')==default
        for sid in (a1,a2):
            a.ok('session/close',{'sessionId':sid})
    assert marker.read_text()=='load\ndispose\n', marker.read_text()
    with process(dsh,w,env,patch) as a:
        r=a.ok('session/resume',{'sessionId':a2,'cwd':str(w/'two'),'mcpServers':[]})
        assert json.loads(value(r,'model'))==['w0-developer','w0-developer']
        prompt(a,a2,'developer')
        server.fail_developer=True
        failure=a.call('session/prompt',{'sessionId':a2,'prompt':[{'type':'text','text':'Synthetic rate limit check'}]})
        assert ('error' in failure or failure.get('result',{}).get('stopReason')!='end_turn'), failure
        assert requests.get(timeout=2)==('/developer/v1/chat/completions','w0-developer')
        assert requests.empty(), 'unexpected retry or fallback'
        assert value(create(a,'one'),'model')==default
        server.fail_developer=False
        server.hold_developer=True
        ident = a.send('session/prompt', {'sessionId':a2,'prompt':[{'type':'text','text':'Synthetic cancellation check'}]})
        assert requests.get(timeout=5)==('/developer/v1/chat/completions','w0-developer')
        a.send('session/cancel', {'sessionId':a2}, notification=True)
        try:
            cancelled = a.wait(ident, 'session/prompt after cancel')
            assert cancelled.get('result',{}).get('stopReason') == 'cancelled', cancelled
        finally:
            server.release.set()
            server.hold_developer=False
        assert requests.empty(), 'unexpected retry after cancel'
        # An explicit next turn uses the same session and route, not a new job.
        prompt(a,a2,'developer')
    assert marker.read_text()=='load\ndispose\nload\ndispose\n'
    with process(dsh,w,env):
        assert marker.read_text()=='load\ndispose\nload\ndispose\n'
    print(json.dumps({'result':'pass','fixturePluginLoadedAndDisposed':True,'twoObservedRoutes':True,
                      'routeSurvivedRestart':True,'freshDefaultUnchanged':True,'rateLimitNoFallback':True,
                      'cancelSettledWithoutRetry':True,'sameSessionFollowup':True,'providerCalls':'loopback fixtures only'}))

def main():
    if not __debug__: raise SystemExit('Run without Python optimization so assertions execute')
    dsh = shutil.which('dsh')
    if not dsh: raise SystemExit('dsh must be on PATH')
    with tempfile.TemporaryDirectory(prefix='supervisor-routes-') as name, http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
        server.requests=queue.Queue()
        server.fail_developer=False
        server.hold_developer=False
        server.release=threading.Event()
        thread=threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        try:
            run(Path(name).resolve(),dsh,server.server_address[1],server.requests,server)
        finally:
            server.shutdown()
            thread.join(timeout=5)

if __name__=='__main__':
    main()
