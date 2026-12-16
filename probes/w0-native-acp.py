import os, json, select, subprocess, shutil, time
from pathlib import Path
import tempfile

exe = shutil.which("dsh")
if not exe:
    raise SystemExit("dsh is not on PATH")

def start():
    return subprocess.Popen(
        [exe, "--profile", "acp"], cwd=w, env=env,
        stdin=subprocess.PIPE, stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL, text=False, bufsize=0,
    )
ident=0
def call(proc,method,params):
    global ident
    ident+=1
    proc.stdin.write((json.dumps({"jsonrpc":"2.0","id":ident,"method":method,"params":params})+"\n").encode())
    proc.stdin.flush()
    deadline = time.monotonic() + 12
    while select.select([proc.stdout], [], [], max(0, deadline - time.monotonic()))[0] and time.monotonic() < deadline:
        raw=proc.stdout.readline()
        if not raw: raise RuntimeError("exited: "+str(proc.poll()))
        v=json.loads(raw)
        if v.get("id")==ident:
            if "error" in v:
                return {"rpcError": v["error"].get("code")}
            return v["result"]
    raise RuntimeError(method+" response timeout")
def start_session():
    proc=start()
    r=call(proc,"initialize",{"protocolVersion":1,"clientCapabilities":{},"clientInfo":{"name":"supervisor-w0","version":"0"}})
    assert r["protocolVersion"] == 1
    return proc
def selection(result,key):
    return next(x["currentValue"] for x in result["configOptions"] if x["id"] == key)
def create(p,name):
    return call(p,"session/new",{"cwd":str(w/name),"mcpServers":[]})
def stop(p):
    p.stdin.close()
    try: assert p.wait(timeout=8) == 0
    except subprocess.TimeoutExpired: p.terminate(); p.wait(timeout=8); raise
def main():
    global w, env
    # Fresh home/profile/data on every run. Only PATH is inherited.
    with tempfile.TemporaryDirectory(prefix="supervisor-acp-") as directory:
        w = Path(directory).resolve()
        names = {
            "HOME": "home", "DSH_HOME": "dsh", "XDG_CONFIG_HOME": "config",
            "XDG_DATA_HOME": "data", "XDG_CACHE_HOME": "cache"
        }
        for name in (*names.values(), "one", "two"):
            (w / name).mkdir()
        env = {key: str(w / name) for key, name in names.items()}
        env.update(USER="supervisor-w0", PATH=os.environ["PATH"])
        print(json.dumps({"dshVersion": subprocess.check_output(
            [exe, "--version"], env=env, cwd=w, text=True, timeout=10).strip()}))
        p=start_session()
        try:
            one=create(p,"one")
            two=create(p,"two")
            a,b=one["sessionId"],two["sessionId"]
            assert a != b
            default=selection(one,"reasoning_effort")
            assert selection(two,"reasoning_effort") == default
            chosen=next(x["value"] for group in one["configOptions"] if group["id"]=="reasoning_effort" for x in group["options"] if x["value"] != default)
            r=call(p,"session/set_config_option",{"sessionId":a,"configId":"reasoning_effort","value":chosen})
            assert selection(r,"reasoning_effort")==chosen
            r=call(p,"session/set_config_option",{"sessionId":a,"configId":"model","value":'["w0-absent","never-present"]'})
            assert r == {"rpcError": -32602}
            for sid in (a,b):
                assert call(p,"session/close",{"sessionId":sid}) == {}
        finally:
            stop(p)
        p=start_session()
        try:
            for name,sid in (("one",a),("two",b)):
                r=call(p,"session/list",{"cwd":str(w/name)})
                ids={x["sessionId"] for x in r["sessions"]}
                assert sid in ids and (b if sid==a else a) not in ids
            wrong=call(p,"session/resume",{"sessionId":a,"cwd":str(w/"two"),"mcpServers":[]})
            assert wrong == {"rpcError": -32602}
            resumed=call(p,"session/resume",{"sessionId":a,"cwd":str(w/"one"),"mcpServers":[]})
            assert selection(resumed,"reasoning_effort")==chosen
            other=create(p,"two")
            assert selection(other,"reasoning_effort")==default
            print(json.dumps({"result":"pass","two_workspaces":True,"cwd_filtered_persistence":True,"wrong_cwd_rejected":True,"session_setting_survived_restart":True,"fresh_session_default_unchanged":True,"missing_route_rejected":True,"prompt_count":0}))
        finally:
            stop(p)

if __name__ == "__main__":
    main()
