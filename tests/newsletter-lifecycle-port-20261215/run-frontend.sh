#!/usr/bin/env bash
set -euo pipefail
umask 077
die() { printf 'NEWSLETTER_UI_FRONTEND_REFUSED %s\n' "$1" >&2; exit 1; }
bounded() { timeout --kill-after=8s "$@"; }
[[ $# == 1 && ${GITHUB_ACTIONS:-} == true && ${GITHUB_EVENT_NAME:-} == push && ${GITHUB_REPOSITORY:-} == ilovedrrealty/iLoveDRRealty &&
   ${RUNNER_ENVIRONMENT:-} == github-hosted && ${RUNNER_OS:-} == Linux && ${RUNNER_ARCH:-} == X64 &&
   ${GITHUB_RUN_ATTEMPT:-} == 1 && ${GITHUB_REF:-} == refs/heads/codex/newsletter-lifecycle-port-20261215 &&
   ${GITHUB_SHA:-} =~ ^[a-f0-9]{40}$ && ${GITHUB_RUN_ID:-} =~ ^[1-9][0-9]{0,19}$ ]] || die EXACT_HOSTED_EVENT_REQUIRED
frontend="$1"
[[ "$frontend" == "$GITHUB_WORKSPACE/source" ]] || die EXACT_PATHS_REQUIRED
recipe="$frontend/tests/newsletter-lifecycle-port-20261215"
[[ -d ${RUNNER_TEMP:-} && $(realpath "$RUNNER_TEMP") == "$RUNNER_TEMP" ]] || die HOST_SCRATCH_REQUIRED
nonce=$(python3 -I -S -B -c 'from uuid import uuid4; print(uuid4().hex)')
[[ "$nonce" =~ ^[a-f0-9]{32}$ ]] || die NONCE_REQUIRED
state=$(mktemp -d "$RUNNER_TEMP/ildr-newsletter.XXXXXXXX")
label='org.ilovedrrealty.newsletter.20261215'; run_key="$GITHUB_RUN_ID-$nonce"
owned() { [[ "$1" =~ ^[a-f0-9]{64}$ && $(bounded 15s docker inspect --format "{{index .Config.Labels \"$label\"}}" "$1") == "$run_key" ]]; }
cleanup() {
  local status=$? clean=1 ids id
  trap - EXIT
  set +e
  ids=$(bounded 15s docker ps -aq --no-trunc --filter "label=$label=$run_key") || clean=0
  for id in $ids; do if owned "$id"; then bounded 20s docker rm -f -v "$id" >/dev/null 2>&1 || clean=0; else clean=0; fi; done
  ids=$(bounded 15s docker ps -aq --no-trunc --filter "label=$label=$run_key") || clean=0
  [[ -z "$ids" ]] || clean=0
  if [[ "$state" == "$RUNNER_TEMP"/ildr-newsletter.* && $(realpath "$state") == "$state" && -O "$state" && ! -L "$state" ]]; then
    if python3 -I -S -B - "$state" "$run_key" "$GITHUB_SHA" <<'PY_OWNER'
import json,os,stat,sys
from pathlib import Path
root=Path(sys.argv[1]);marker=root/'OWNERSHIP.json';info=marker.lstat()
assert stat.S_ISREG(info.st_mode) and info.st_uid==os.getuid() and info.st_nlink==1 and stat.S_IMODE(info.st_mode)==0o600 and info.st_size<256
assert json.loads(marker.read_bytes())=={'run':sys.argv[2],'ops':sys.argv[3]}
PY_OWNER
    then bounded 40s rm --recursive --force --one-file-system -- "$state" || clean=0; else clean=0; fi
  else clean=0; fi
  [[ ! -e "$state" && "$clean" == 1 ]] || die OWNED_CLEANUP_NOT_VERIFIED
  printf 'NEWSLETTER_UI_FRONTEND_OWNED_CLEANUP operations=%s run=%s attempt=1\n' "$GITHUB_SHA" "$GITHUB_RUN_ID"
  exit "$status"
}
trap cleanup EXIT
python3 -I -S -B - "$state" "$run_key" "$GITHUB_SHA" <<'PY_MARK'
import json,os,stat,sys
from pathlib import Path
root=Path(sys.argv[1]);assert root.resolve(strict=True)==root and root.stat().st_uid==os.getuid() and stat.S_IMODE(root.stat().st_mode)==0o700
with (root/'OWNERSHIP.json').open('x') as stream:json.dump({'run':sys.argv[2],'ops':sys.argv[3]},stream,separators=(',',':'))
os.chmod(root/'OWNERSHIP.json',0o600)
PY_MARK
mkdir "$state/frontend-work" "$state/npm-cache" "$state/browser-run" "$state/landing-off" "$state/landing-on"
frontend_commit="$GITHUB_SHA"
bounded 45s python3 -I -S -B "$recipe/source-guard.py" baseline "$frontend" "$state/frontend-work" "$state/SOURCE.json" "$frontend_commit" || die EXACT_SOURCE_REQUIRED
git -C "$frontend" archive --format=tar "$frontend_commit" | tar -xf - -C "$state/frontend-work" || die SOURCE_ARCHIVE_REQUIRED
verify_copy() { bounded 45s python3 -I -S -B "$recipe/source-guard.py" copy "$frontend" "$state/frontend-work" "$state/SOURCE.json" "$frontend_commit"; }
verify_host() { bounded 45s python3 -I -S -B "$recipe/source-guard.py" host "$frontend" "$state/frontend-work" "$state/SOURCE.json" "$frontend_commit"; }
verify_copy || die COPIED_SOURCE_REQUIRED
node_image='node:24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c'
browser_image='mcr.microsoft.com/playwright@sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0'
for image in "$node_image" "$browser_image"; do
  bounded 180s docker pull --platform linux/amd64 "$image" >/dev/null || die PINNED_IMAGE_PULL_REQUIRED
  [[ $(bounded 15s docker image inspect --format '{{.Os}}/{{.Architecture}}' "$image") == linux/amd64 ]] || die PINNED_IMAGE_PLATFORM_REQUIRED
done
uid="$(id -u):$(id -g)"
inspect_state() {
  bounded 10s docker inspect --format '{"state":{{json .State}},"memory":{{.HostConfig.Memory}},"swap":{{.HostConfig.MemorySwap}},"pids":{{.HostConfig.PidsLimit}},"nano_cpus":{{.HostConfig.NanoCpus}},"read_only":{{.HostConfig.ReadonlyRootfs}},"cap_drop":{{json .HostConfig.CapDrop}},"security":{{json .HostConfig.SecurityOpt}},"network":{{json .HostConfig.NetworkMode}},"user":{{json .Config.User}}}' "$1"
}
run_node() {
  local phase="$1" seconds="$2" network="$3" id native=0
  shift 3
  local extra=()
  [[ "$phase" == install ]] && extra+=(--mount "type=bind,src=$state/npm-cache,dst=/npm-cache")
  id=$(bounded 25s docker create --label "$label=$run_key" --user "$uid" --read-only --cap-drop ALL --security-opt no-new-privileges:true \
    --memory 8g --memory-swap 8g --pids-limit 256 --cpus 2 --tmpfs /tmp:rw,exec,size=128m --workdir /work --network "$network" \
    --mount "type=bind,src=$state/frontend-work,dst=/work" "${extra[@]}" "$node_image" "$@") || die NODE_CREATE_REQUIRED
  owned "$id" || die OWNED_NODE_REQUIRED
  bounded "${seconds}s" docker start --attach "$id" >"$state/$phase.log" 2>&1 || native=$?
  if [[ $(bounded 10s docker inspect --format '{{.State.Running}}' "$id") == true ]]; then [[ "$native" != 0 ]] || native=124; bounded 20s docker stop --time 10 "$id" >/dev/null || die NODE_STOP_REQUIRED; fi
  inspect_state "$id" >"$state/$phase-state.json" || die NODE_STATE_REQUIRED
  if [[ "$phase" == landing-build-off ]]; then
    bounded 25s python3 -I -S -B - "$state/$phase.log" "$native" <<'PY_MANIFEST_TRACE' || printf '%s\n' 'NEWSLETTER_MANIFEST_RETAINED_SUMMARY {"status":"READ_FAILED_UNPROVEN","reason":"projection_process_failed"}'
import json,re,sys
from pathlib import Path

prefix=b'NEWSLETTER_MANIFEST_TRACE '
routes={'/buying/','/blog/','/newsletter/','/contact/'}
plugin='0ba3db12307085b9eb3f942b2f5eadad9dca46fb98516d28cbfe2d561cf9240b'
limit_rows,limit_bytes,limit_scan=96,65536,2097152
rows=emitted_bytes=scanned=matched=0
reasons=set()

def integer(v,maximum): return type(v) is int and 0<=v<=maximum
def module_id(v):
    if not isinstance(v,dict): return False
    kind=v.get('type')
    if kind=='null': return v=={'type':'null','value':None}
    if kind in ('undefined','other'): return v=={'type':kind}
    if kind=='number': return set(v)=={'type','value'} and type(v['value']) is int and abs(v['value'])<=9007199254740991
    if kind=='string':
        return ((set(v)=={'type','value'} and isinstance(v['value'],str) and re.fullmatch(r'[A-Za-z0-9_-]{1,48}',v['value']) is not None)
            or (set(v)=={'type','sha256'} and isinstance(v['sha256'],str) and re.fullmatch(r'[0-9a-f]{64}',v['sha256']) is not None))
    return False

def selected(v):
    if not isinstance(v,dict) or not integer(v.get('pid'),2147483647): return False
    event=v.get('event')
    common={'event','pid'}
    if event in ('observer_ready','plugin_loaded'):
        extra={'version','plugin_sha256','max_rows','max_bytes','routes'} if event=='observer_ready' else {'version','plugin_sha256','guard_unchanged'}
        return set(v)==common|extra and v['version']=='15.5.18' and v['plugin_sha256']==plugin and (
            (v['max_rows']==32 and v['max_bytes']==16384 and v['routes']==4) if event=='observer_ready' else v['guard_unchanged'] is True)
    if event=='shell_module':
        return (set(v)==common|{'entry','direct_id','connection_class','parent_id','concatenate_modules','old_fallback_would_skip_zero'}
            and isinstance(v['entry'],str) and re.fullmatch(r'[A-Za-z0-9_/().\[\]-]{1,96}',v['entry']) is not None
            and module_id(v['direct_id']) and module_id(v['parent_id'])
            and v['connection_class'] in ('ConcatenatedModule','NormalModule','ContextModule','CssModule','other')
            and (type(v['concatenate_modules']) is bool or v['concatenate_modules']=='unset-or-other')
            and type(v['old_fallback_would_skip_zero']) is bool)
    if event=='route_manifest':
        return (set(v)==common|{'route','shell_exact_present','shell_id','shell_derived_keys','shell_derived_ids','shell_ssr_mapping_present'}
            and v['route'] in routes and type(v['shell_exact_present']) is bool and module_id(v['shell_id'])
            and integer(v['shell_derived_keys'],1000000) and isinstance(v['shell_derived_ids'],list)
            and len(v['shell_derived_ids'])<=4 and all(module_id(item) for item in v['shell_derived_ids'])
            and type(v['shell_ssr_mapping_present']) is bool)
    if event=='observation_error': return set(v)==common|{'code'} and v['code']=='BOUNDED_OBSERVATION_FAILED'
    if event=='observer_summary':
        return (set(v)==common|{'exit_code','plugin_loads','shell_observations','manifest_routes','observation_errors','truncated'}
            and integer(v['exit_code'],255) and integer(v['plugin_loads'],1) and integer(v['shell_observations'],20)
            and isinstance(v['manifest_routes'],list) and len(v['manifest_routes'])<=4
            and all(item in routes for item in v['manifest_routes']) and len(set(v['manifest_routes']))==len(v['manifest_routes'])
            and integer(v['observation_errors'],1000000) and type(v['truncated']) is bool)
    return False

try:
    with Path(sys.argv[1]).open('rb') as stream:
        while scanned<limit_scan:
            line=stream.readline(min(4097,limit_scan-scanned))
            if not line: break
            scanned+=len(line)
            if len(line)>4096 or not line.endswith(b'\n'):
                reasons.add('scan_line_incomplete')
                continue
            if not line.startswith(prefix): continue
            matched+=1
            try:
                value=json.loads(line[len(prefix):])
                if not selected(value): raise ValueError()
            except (ValueError,UnicodeError,KeyError,TypeError):
                reasons.add('invalid_trace_row')
                continue
            if value['event']=='observation_error' or value.get('observation_errors',0): reasons.add('observer_error')
            if value.get('truncated') is True: reasons.add('observer_truncated')
            output=prefix+json.dumps(value,sort_keys=True,separators=(',',':')).encode('utf-8')+b'\n'
            if rows>=limit_rows-1 or emitted_bytes+len(output)>limit_bytes-1024:
                reasons.add('aggregate_output_cap')
                continue
            sys.stdout.buffer.write(output)
            rows+=1;emitted_bytes+=len(output)
        if stream.read(1): reasons.add('aggregate_scan_cap')
except Exception:
    reasons.add('projection_read_failed')
status='INCOMPLETE_UNPROVEN' if reasons else ('CAPTURED_METADATA_ONLY_UNPROVEN' if rows else 'NO_TRACE_UNPROVEN')
summary='NEWSLETTER_MANIFEST_RETAINED_SUMMARY '+json.dumps({'status':status,'build_native_exit':int(sys.argv[2]),
    'retained_rows':rows,'retained_bytes':emitted_bytes,'matched_rows':matched,'reasons':sorted(reasons),
    'aggregate_max_rows_including_summary':limit_rows,'aggregate_max_bytes_including_summary':limit_bytes},sort_keys=True,separators=(',',':'))+'\n'
assert rows+1<=limit_rows and emitted_bytes+len(summary.encode('utf-8'))<=limit_bytes
sys.stdout.buffer.write(summary.encode('utf-8'));sys.stdout.buffer.flush()
PY_MANIFEST_TRACE
  fi
  bounded 25s python3 -I -S -B "$recipe/result.py" "$phase" "$state/$phase.log" "$state/$phase-state.json" "$native" "$uid" "$network" || die NODE_PHASE_REQUIRED
  bounded 15s docker rm -v "$id" >/dev/null || die NODE_REMOVE_REQUIRED
  verify_copy || die PHASE_ALTERED_SOURCE
}
run_node install 500 bridge env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true NODE_OPTIONS=--max-old-space-size=1024 \
  npm_config_registry=https://registry.npmjs.org/ npm_config_userconfig=/tmp/owned-user.npmrc npm_config_globalconfig=/tmp/owned-global.npmrc \
  npm_config_cache=/npm-cache npm_config_update_notifier=false npm_config_audit=false npm_config_fund=false npm_config_ignore_scripts=true \
  node /usr/local/lib/node_modules/npm/bin/npm-cli.js ci --ignore-scripts --no-audit --no-fund --include=dev --include=optional
run_node focused 240 none env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true \
  node --max-old-space-size=256 --test --test-concurrency=1 --test-reporter=tap tests/newsletter.test.cjs tests/lead-tracking.test.cjs
run_node landing-tsc 360 none env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true NODE_OPTIONS=--max-old-space-size=1536 \
  node /usr/local/lib/node_modules/npm/bin/npm-cli.js run typecheck --workspace=landing
cp "$recipe/run-browser.mjs" "$state/browser-run/"
bounded 120s python3 -I -S -B "$recipe/prepare-assets.py" "$state/frontend-work" "$state/browser-run" "$nonce" "$frontend_commit" || die PINNED_BROWSER_ASSETS_REQUIRED
fixture=$(bounded 25s docker create --label "$label=$run_key" --user "$uid" --network none --read-only --init --cap-drop ALL --security-opt no-new-privileges:true \
  --memory 192m --memory-swap 192m --pids-limit 256 --cpus 2 --tmpfs /tmp:rw,size=32m \
  --mount "type=bind,src=$state/landing-off,dst=/landing-off,readonly" \
  --mount "type=bind,src=$state/landing-on,dst=/landing-on,readonly" \
  --mount "type=bind,src=$state/browser-run,dst=/browser-run,readonly" --mount "type=bind,src=$recipe/fixture.mjs,dst=/fixture.mjs,readonly" \
  "$node_image" env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp GITHUB_ACTIONS=true GITHUB_REPOSITORY=ilovedrrealty/iLoveDRRealty node /fixture.mjs) || die FIXTURE_CREATE_REQUIRED
owned "$fixture" || die OWNED_FIXTURE_REQUIRED
bounded 20s docker start "$fixture" >/dev/null || die FIXTURE_START_REQUIRED
ready=0
for _attempt in $(seq 1 30); do
  if bounded 4s docker exec "$fixture" node -e 'fetch("http://127.0.0.1:8918/health",{signal:AbortSignal.timeout(1500)}).then(r=>{if(r.status!==200)throw Error()}).catch(()=>process.exit(1))' >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
[[ "$ready" == 1 ]] || die OWNED_LOOPBACK_READY_REQUIRED
run_node landing-build-off 360 "container:$fixture" env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true \
  NODE_OPTIONS='--max-old-space-size=1536 --require=/work/tests/newsletter-lifecycle-port-20261215/trace-client-manifest.cjs' \
  NEWSLETTER_CLIENT_MANIFEST_DIAGNOSTIC=synthetic-owned-off-build-v1 NEXT_TELEMETRY_DISABLED=1 \
  NEXT_PUBLIC_API_URL=http://127.0.0.1:8918 NEXT_PUBLIC_DASHBOARD_URL=https://app.example.invalid NEXT_PUBLIC_GOOGLE_CLIENT_ID=synthetic-ci.apps.googleusercontent.com \
  NEXT_PUBLIC_PUBLIC_ASSISTANT_ENABLED=false NEXT_PUBLIC_NEWSLETTER_ENABLED=false NEXT_PUBLIC_REALTIME_ENABLED=false node /usr/local/lib/node_modules/npm/bin/npm-cli.js run build --workspace=landing
[[ -f "$state/frontend-work/apps/landing/out/blog/index.html" && -f "$state/frontend-work/apps/landing/out/newsletter/index.html" && -f "$state/frontend-work/apps/landing/out/contact/index.html" ]] || die FRESH_NEXT_PAGES_REQUIRED
bounded 20s cp -a "$state/frontend-work/apps/landing/out/." "$state/landing-off/" || die LANDING_STATIC_OUTPUT_REQUIRED
# Both outputs are disposable and owned by this run. A fresh second compilation
# checks the true branch without changing any deployment configuration.
[[ "$state" == "$RUNNER_TEMP"/ildr-newsletter.* && $(realpath "$state/frontend-work") == "$state/frontend-work" ]] || die OWNED_REBUILD_PATH_REQUIRED
bounded 25s rm --recursive --force --one-file-system -- "$state/frontend-work/apps/landing/.next" "$state/frontend-work/apps/landing/out" || die OWNED_BUILD_CACHE_RESET_REQUIRED
run_node landing-build-on 360 "container:$fixture" env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true NODE_OPTIONS=--max-old-space-size=1536 NEXT_TELEMETRY_DISABLED=1 \
  NEXT_PUBLIC_API_URL=http://127.0.0.1:8918 NEXT_PUBLIC_DASHBOARD_URL=https://app.example.invalid NEXT_PUBLIC_GOOGLE_CLIENT_ID=synthetic-ci.apps.googleusercontent.com \
  NEXT_PUBLIC_PUBLIC_ASSISTANT_ENABLED=false NEXT_PUBLIC_NEWSLETTER_ENABLED=true NEXT_PUBLIC_REALTIME_ENABLED=false node /usr/local/lib/node_modules/npm/bin/npm-cli.js run build --workspace=landing
[[ -f "$state/frontend-work/apps/landing/out/blog/index.html" && -f "$state/frontend-work/apps/landing/out/newsletter/index.html" && -f "$state/frontend-work/apps/landing/out/contact/index.html" ]] || die SECOND_FRESH_NEXT_PAGES_REQUIRED
bounded 20s cp -a "$state/frontend-work/apps/landing/out/." "$state/landing-on/" || die SECOND_LANDING_STATIC_OUTPUT_REQUIRED
evidence="$RUNNER_TEMP/ildr-newsletter-evidence-$GITHUB_RUN_ID"
[[ ! -e "$evidence" && ! -L "$evidence" ]] || die FRESH_EVIDENCE_REQUIRED
mkdir --mode=700 "$evidence"
browser=$(bounded 25s docker create --label "$label=$run_key" --user "$uid" --network "container:$fixture" --read-only --init --cap-drop ALL --security-opt no-new-privileges:true \
  --memory 2g --memory-swap 2g --pids-limit 256 --cpus 2 --shm-size 256m --tmpfs /tmp:rw,exec,size=256m --workdir /browser-run \
  --mount "type=bind,src=$state/browser-run,dst=/browser-run,readonly" --mount "type=bind,src=$evidence,dst=/synthetic-evidence" \
  "$browser_image" env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp GITHUB_ACTIONS=true GITHUB_REPOSITORY=ilovedrrealty/iLoveDRRealty \
  PLAYWRIGHT_BROWSERS_PATH=/ms-playwright node /browser-run/run-browser.mjs) || die BROWSER_CREATE_REQUIRED
owned "$browser" || die OWNED_BROWSER_REQUIRED
native=0
bounded 510s docker start --attach "$browser" >"$state/browser.log" 2>&1 || native=$?
if [[ $(bounded 10s docker inspect --format '{{.State.Running}}' "$browser") == true ]]; then [[ "$native" != 0 ]] || native=124; bounded 20s docker stop --time 10 "$browser" >/dev/null || die BROWSER_STOP_REQUIRED; fi
inspect_state "$browser" >"$state/browser-state.json" || die BROWSER_STATE_REQUIRED
bounded 25s python3 -I -S -B "$recipe/result.py" browser "$state/browser.log" "$state/browser-state.json" "$native" "$uid" "container:$fixture" || die FOCUSED_BROWSER_PROOF_REQUIRED
bounded 20s docker stop --time 10 "$fixture" >/dev/null || die FIXTURE_STOP_REQUIRED
bounded 10s docker logs "$fixture" >"$state/fixture.log" 2>&1 || die FIXTURE_LOG_REQUIRED
inspect_state "$fixture" >"$state/fixture-state.json" || die FIXTURE_STATE_REQUIRED
fixture_native=$(bounded 10s docker inspect --format '{{.State.ExitCode}}' "$fixture")
bounded 25s python3 -I -S -B "$recipe/result.py" fixture "$state/fixture.log" "$state/fixture-state.json" "$fixture_native" "$uid" none || die FIXTURE_PROOF_REQUIRED
bounded 25s python3 -I -S -B "$recipe/artifact-guard.py" "$evidence" || die SYNTHETIC_ARTIFACT_ALLOWLIST_REQUIRED
verify_copy && verify_host || die FINAL_EXACT_SOURCE_REQUIRED
printf 'NEWSLETTER_UI_FRONTEND_HOSTED_RESULT operations=%s frontend=%s focused_node_cases=26 tsc=1 next_build=2 locales=2 journeys=4 viewport_widths=390,1280 screenshots=4 visual_review_pending=true synthetic_gate_off_and_on=true native_backend_connected=false provider_calls=0 run=%s attempt=1\n' "$GITHUB_SHA" "$frontend_commit" "$GITHUB_RUN_ID"
