"""Native W0 test. Uses only synthetic workspaces and an offline local bundle."""
import json, os, shlex, shutil, subprocess, tempfile, time
from pathlib import Path

here = Path(__file__).parent.resolve()
package = "@animuslabs/development-supervisor-w0-probe"
dsh = shutil.which("dsh")
npm = shutil.which("npm")

def phase(name,disabled=False):
    override=w/(name+".yml")
    p=[{"insert":[{"id":"w0-test-"+name,"name":"./"+name+".mjs"}]}]
    if disabled: p.insert(0,{"id":"development-supervisor-w0-probe","disabled":True})
    override.write_text(json.dumps(p))
    result=w/(name+".json")
    result.unlink(missing_ok=True)
    with (w/(name+".log")).open("w+") as f:
        proc=subprocess.Popen([dsh,"--profile","web","--patch",str(override),"--host","127.0.0.1","--port","0","--no-open"],cwd=w,env=env,stdout=f,stderr=f)
        try:
            end=time.monotonic()+15
            while time.monotonic()<end and proc.poll() is None:
                if result.exists():
                    try:
                        return json.loads(result.read_text())
                    except json.JSONDecodeError:
                        pass
                time.sleep(0.1)
            f.seek(0)
            raise RuntimeError(f.read()[-5000:])
        finally:
            if proc.poll() is None:
                proc.terminate()
                try: proc.wait(timeout=8)
                except subprocess.TimeoutExpired: proc.kill(); proc.wait(timeout=8)
def run(root):
    global w, env, scopes
    w = root.resolve()
    dsh_home = w / "dsh"
    for name in ("home", "corepack", "cache", "alpha", "beta", "dsh"):
        (w / name).mkdir()
    env = {
        "HOME": str(w/"home"), "DSH_HOME": str(dsh_home), "XDG_CACHE_HOME": str(w/"cache"),
        "COREPACK_HOME": str(w/"corepack"), "COREPACK_ENABLE_NETWORK": "0",
        "PATH": os.environ["PATH"], "W0_ROOT": str(w),
        "npm_config_offline": "true", "npm_config_ignore_scripts": "true",
    }
    # Reuse the already installed package manager, copying its code only.
    src = Path(os.environ.get("COREPACK_HOME", str(Path.home()/".cache/node/corepack"))) / "v1/pnpm/10.11.0"
    if not (src / "bin/pnpm.cjs").is_file():
        raise SystemExit("Cached pnpm 10.11.0 not found; no network install attempted.")
    cached = w/"corepack/v1/pnpm/10.11.0"
    shutil.copytree(src, cached)
    bin_dir = w/"bin"
    bin_dir.mkdir()
    shim = bin_dir/"pnpm"
    node = shutil.which("node")
    if not node:
        raise SystemExit("Node is not on PATH.")
    shim.write_text("#!/bin/sh\nexec " + shlex.quote(node) + " " + shlex.quote(str(cached/"bin/pnpm.cjs")) + ' "$@"\n')
    shim.chmod(0o700)
    env["PATH"] = str(bin_dir) + os.pathsep + env["PATH"]
    for fixture in (here/"fixtures").glob("*.mjs"):
        shutil.copyfile(fixture, w/fixture.name)
    subprocess.run([dsh, "--profile", "web", "--help"], cwd=w, env=env, check=True, stdout=subprocess.DEVNULL)
    subprocess.run([npm, "pack", str(here/"package"), "--offline", "--ignore-scripts", "--pack-destination", str(w)],
                   cwd=w, env=env, check=True, capture_output=True)
    bundle = w/"animuslabs-development-supervisor-w0-probe-0.0.0.tgz"
    subprocess.run([dsh, "plugin", "--profile", "web", "add", "--offline", "--ignore-scripts", str(bundle)],
                   cwd=w, env=env, check=True, stdout=subprocess.DEVNULL)
    scopes = dsh_home/"profiles/web/package.json"
    before=json.loads(scopes.read_text())
    assert package in before["dsh"]["profile"]["bundles"]
    seed=phase("seed",True)
    assert len(seed)==2
    print(json.dumps(phase("observe")),flush=True)
    subprocess.run([dsh,"plugin","--profile","web","remove",package],cwd=w,env=env,check=True)
    after=json.loads(scopes.read_text())
    assert package not in after["dsh"]["profile"]["bundles"]
    assert package not in after.get("dependencies", {})
    print(json.dumps(phase("post-remove")),flush=True)
if __name__=="__main__":
    if not __debug__:
        raise SystemExit("Run without Python optimization so assertions execute.")
    if not dsh or not npm:
        raise SystemExit("dsh and npm must be on PATH.")
    with tempfile.TemporaryDirectory(prefix="w0-supervisor-bundle-") as directory:
        run(Path(directory))
