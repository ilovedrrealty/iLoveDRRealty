#!/usr/bin/env bash
set -euo pipefail
umask 077
die() { printf 'RECONCILE_REFUSED %s\n' "$1" >&2; exit 1; }
bounded() { timeout --kill-after=8s "$@"; }
[[ $# == 1 && ${GITHUB_ACTIONS:-} == true && ${GITHUB_EVENT_NAME:-} == push && ${GITHUB_REPOSITORY:-} == ilovedrrealty/iLoveDRRealty &&
   ${RUNNER_ENVIRONMENT:-} == github-hosted && ${RUNNER_OS:-} == Linux && ${RUNNER_ARCH:-} == X64 &&
   ${GITHUB_RUN_ATTEMPT:-} == 1 && ${GITHUB_REF:-} == refs/heads/codex/landing-seo-reconcile-20261219 &&
   ${GITHUB_SHA:-} =~ ^[a-f0-9]{40}$ && ${GITHUB_RUN_ID:-} =~ ^[1-9][0-9]{0,19}$ ]] || die EXACT_HOSTED_EVENT_REQUIRED
frontend="$1"
[[ "$frontend" == "$GITHUB_WORKSPACE/source" ]] || die EXACT_PATH_REQUIRED
recipe="$frontend/tests/seo-release-reconcile-20261219"
[[ -d ${RUNNER_TEMP:-} && $(realpath "$RUNNER_TEMP") == "$RUNNER_TEMP" ]] || die HOST_SCRATCH_REQUIRED
nonce=$(python3 -I -S -B -c 'from uuid import uuid4; print(uuid4().hex)')
[[ "$nonce" =~ ^[a-f0-9]{32}$ ]] || die NONCE_REQUIRED
state=$(mktemp -d "$RUNNER_TEMP/ildr-seo-reconcile.XXXXXXXX")
label='org.ilovedrrealty.seo.reconcile.20261219'; run_key="$GITHUB_RUN_ID-$nonce"
owned() { [[ "$1" =~ ^[a-f0-9]{64}$ && $(bounded 15s docker inspect --format "{{index .Config.Labels \"$label\"}}" "$1") == "$run_key" ]]; }
cleanup() {
 local status=$? clean=1 ids id
 trap - EXIT; set +e
 ids=$(bounded 15s docker ps -aq --no-trunc --filter "label=$label=$run_key") || clean=0
 for id in $ids; do if owned "$id"; then bounded 20s docker rm -f -v "$id" >/dev/null 2>&1 || clean=0; else clean=0; fi; done
 ids=$(bounded 15s docker ps -aq --no-trunc --filter "label=$label=$run_key") || clean=0
 [[ -z "$ids" ]] || clean=0
 if [[ "$state" == "$RUNNER_TEMP"/ildr-seo-reconcile.* && $(realpath "$state") == "$state" && -O "$state" && ! -L "$state" ]]; then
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
 printf 'RECONCILE_OWNED_CLEANUP operations=%s run=%s attempt=1\n' "$GITHUB_SHA" "$GITHUB_RUN_ID"
 exit "$status"
}
trap cleanup EXIT
python3 -I -S -B - "$state" "$run_key" "$GITHUB_SHA" <<'PY_MARK'
import json,os,stat,sys
from pathlib import Path
root=Path(sys.argv[1]);assert root.resolve(strict=True)==root and root.stat().st_uid==os.getuid() and stat.S_IMODE(root.stat().st_mode)==0o700
with (root/'OWNERSHIP.json').open('x',encoding='utf-8') as stream:json.dump({'run':sys.argv[2],'ops':sys.argv[3]},stream,separators=(',',':'))
os.chmod(root/'OWNERSHIP.json',0o600)
PY_MARK
mkdir "$state/frontend-work" "$state/npm-cache" "$state/browser-run"
bounded 45s python3 -I -S -B "$recipe/source-guard.py" baseline "$frontend" "$state/frontend-work" "$state/SOURCE.json" "$GITHUB_SHA" || die EXACT_SOURCE_REQUIRED
git -C "$frontend" archive --format=tar "$GITHUB_SHA" | tar -xf - -C "$state/frontend-work" || die SOURCE_ARCHIVE_REQUIRED
verify_copy() { bounded 45s python3 -I -S -B "$recipe/source-guard.py" copy "$frontend" "$state/frontend-work" "$state/SOURCE.json" "$GITHUB_SHA"; }
verify_host() { bounded 45s python3 -I -S -B "$recipe/source-guard.py" host "$frontend" "$state/frontend-work" "$state/SOURCE.json" "$GITHUB_SHA"; }
verify_copy || die COPIED_SOURCE_REQUIRED
node_image='node:24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c'
browser_image='mcr.microsoft.com/playwright@sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0'
for image in "$node_image" "$browser_image"; do
 bounded 180s docker pull --platform linux/amd64 "$image" >/dev/null || die PINNED_IMAGE_PULL_REQUIRED
 [[ $(bounded 15s docker image inspect --format '{{.Os}}/{{.Architecture}}' "$image") == linux/amd64 ]] || die PINNED_IMAGE_PLATFORM_REQUIRED
done
uid="$(id -u):$(id -g)"
inspect_state() { bounded 10s docker inspect --format '{"state":{{json .State}},"memory":{{.HostConfig.Memory}},"swap":{{.HostConfig.MemorySwap}},"pids":{{.HostConfig.PidsLimit}},"nano_cpus":{{.HostConfig.NanoCpus}},"read_only":{{.HostConfig.ReadonlyRootfs}},"cap_drop":{{json .HostConfig.CapDrop}},"security":{{json .HostConfig.SecurityOpt}},"network":{{json .HostConfig.NetworkMode}},"user":{{json .Config.User}}}' "$1"; }
diagnose_owned_build() {
 [[ ${fixture:-} =~ ^[a-f0-9]{64}$ ]] && owned "$fixture" || return 0
 # Only fixture counters and exact synthetic IDs/statuses. No response bodies, headers or credentials.
 bounded 8s docker exec "$fixture" node --input-type=module -e '
  import {readFile} from "node:fs/promises";
  try { const f=JSON.parse(await readFile("/browser-run/owned.json","utf8"));
   const r=await fetch("http://127.0.0.1:8918/__ci/ledger",{headers:{"X-Owned-Fixture":f.nonce},signal:AbortSignal.timeout(2000)});
   if(r.status!==200)throw Error();const v=await r.json();
   const result={reads:v.reads,refused:v.refused,malformed:v.malformed,non_get:v.non_get,listing_queries:v.requests.length,detail_reads:v.detail_reads.slice(-12)};
   process.stdout.write("RECONCILE_BUILD_FIXTURE_DIAGNOSTIC "+JSON.stringify(result)+"\n");
  } catch { process.stdout.write("RECONCILE_BUILD_FIXTURE_DIAGNOSTIC unavailable\n"); }
 ' || true
}
run_node() {
 local phase="$1" seconds="$2" network="$3" id native=0; shift 3
 local extra=(); [[ "$phase" == install ]] && extra+=(--mount "type=bind,src=$state/npm-cache,dst=/npm-cache")
 id=$(bounded 25s docker create --label "$label=$run_key" --user "$uid" --read-only --cap-drop ALL --security-opt no-new-privileges:true \
  --memory 8g --memory-swap 8g --pids-limit 256 --cpus 2 --tmpfs /tmp:rw,exec,size=128m --workdir /work --network "$network" \
  --mount "type=bind,src=$state/frontend-work,dst=/work" "${extra[@]}" "$node_image" "$@") || die NODE_CREATE_REQUIRED
 owned "$id" || die OWNED_NODE_REQUIRED
 bounded "${seconds}s" docker start --attach "$id" >"$state/$phase.log" 2>&1 || native=$?
 if [[ $(bounded 10s docker inspect --format '{{.State.Running}}' "$id") == true ]]; then [[ "$native" != 0 ]] || native=124; bounded 20s docker stop --time 10 "$id" >/dev/null || die NODE_STOP_REQUIRED; fi
 inspect_state "$id" >"$state/$phase-state.json" || die NODE_STATE_REQUIRED
 if [[ "$phase" == landing-build && "$native" != 0 ]]; then diagnose_owned_build; fi
 bounded 25s python3 -I -S -B "$recipe/result.py" "$phase" "$state/$phase.log" "$state/$phase-state.json" "$native" "$uid" "$network" || die NODE_PHASE_REQUIRED
 bounded 15s docker rm -v "$id" >/dev/null || die NODE_REMOVE_REQUIRED
 verify_copy || die PHASE_ALTERED_SOURCE
}
run_node install 500 bridge env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true NODE_OPTIONS=--max-old-space-size=1024 \
 npm_config_registry=https://registry.npmjs.org/ npm_config_userconfig=/tmp/owned-user.npmrc npm_config_globalconfig=/tmp/owned-global.npmrc npm_config_cache=/npm-cache \
 npm_config_update_notifier=false npm_config_audit=false npm_config_fund=false npm_config_ignore_scripts=true \
 node /usr/local/lib/node_modules/npm/bin/npm-cli.js ci --ignore-scripts --no-audit --no-fund --include=dev --include=optional
run_node focused 300 none env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true \
 node --max-old-space-size=256 --test --test-concurrency=1 --test-reporter=tap \
 tests/seo-release-reconcile.test.cjs tests/landing-i18n-isolation.test.cjs tests/newsletter.test.cjs tests/listing-export.test.cjs tests/blog-articles.test.cjs tests/development-inventory-public.test.cjs \
 tests/search-area-overview.test.cjs tests/search-map.test.cjs tests/public-search-dimensions.test.cjs tests/property-fact-filters.test.cjs tests/contact-actions.test.cjs \
 tests/signup-interests-viewing-request.test.cjs tests/signup-viewing-api.test.cjs tests/signup-international-phone.test.cjs tests/property-deal.test.cjs tests/roi-calculator.test.cjs tests/public-image-url.test.cjs \
 tests/professional-contact-channels.test.cjs tests/professionals-contract.test.cjs tests/directory-map.test.cjs tests/contact-export.test.cjs tests/project-creation-continuity.test.cjs
for app in landing dashboard; do
 run_node "$app-tsc" 360 none env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true NODE_OPTIONS=--max-old-space-size=1536 \
  node /usr/local/lib/node_modules/npm/bin/npm-cli.js run typecheck --workspace="$app"
done
cp "$recipe/run-browser.mjs" "$state/browser-run/"
bounded 120s python3 -I -S -B "$recipe/prepare-assets.py" "$state/frontend-work" "$state/browser-run" "$nonce" "$GITHUB_SHA" || die PINNED_BROWSER_ASSETS_REQUIRED
fixture=$(bounded 25s docker create --label "$label=$run_key" --user "$uid" --network none --read-only --init --cap-drop ALL --security-opt no-new-privileges:true \
 --memory 768m --memory-swap 768m --pids-limit 256 --cpus 2 --tmpfs /tmp:rw,exec,size=128m --workdir /work/apps/landing \
 --mount "type=bind,src=$state/frontend-work,dst=/work" --mount "type=bind,src=$state/browser-run,dst=/browser-run,readonly" \
 --mount "type=bind,src=$recipe/fixture.mjs,dst=/fixture.mjs,readonly" \
 "$node_image" env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp GITHUB_ACTIONS=true GITHUB_REPOSITORY=ilovedrrealty/iLoveDRRealty node /fixture.mjs) || die FIXTURE_CREATE_REQUIRED
owned "$fixture" || die OWNED_FIXTURE_REQUIRED
bounded 20s docker start "$fixture" >/dev/null || die FIXTURE_START_REQUIRED
wait_owned() {
 local port="$1" path="$2" ready=0
 for _attempt in $(seq 1 30); do
  if bounded 4s docker exec "$fixture" node -e 'fetch("http://127.0.0.1:"+process.argv[1]+process.argv[2],{signal:AbortSignal.timeout(1500)}).then(r=>{if(r.status!==200)throw Error()}).catch(()=>process.exit(1))' "$port" "$path" >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
 done
 [[ "$ready" == 1 ]]
}
wait_owned 8918 /health || die OWNED_API_READY_REQUIRED
run_node landing-build 420 "container:$fixture" env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true NODE_OPTIONS=--max-old-space-size=1536 NEXT_TELEMETRY_DISABLED=1 \
 NEXT_PUBLIC_API_URL=http://127.0.0.1:8918 NEXT_PUBLIC_DASHBOARD_URL=http://127.0.0.1:4175 NEXT_PUBLIC_GOOGLE_CLIENT_ID=synthetic-ci.apps.googleusercontent.com \
 NEXT_PUBLIC_GOOGLE_MAPS_API_KEY= NEXT_PUBLIC_NEWSLETTER_ENABLED=false NEXT_PUBLIC_PUBLIC_ASSISTANT_ENABLED=false NEXT_PUBLIC_REALTIME_ENABLED=false \
 node /usr/local/lib/node_modules/npm/bin/npm-cli.js run build --workspace=landing
[[ -f "$state/frontend-work/apps/landing/.next/BUILD_ID" && ! -d "$state/frontend-work/apps/landing/out" ]] || die ACTUAL_SSR_BUILD_REQUIRED
run_node dashboard-build 360 none env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true NODE_OPTIONS=--max-old-space-size=1536 \
 VITE_API_URL=http://127.0.0.1:8918 VITE_GOOGLE_CLIENT_ID=synthetic-ci.apps.googleusercontent.com VITE_DASHBOARD_URL=http://127.0.0.1:4175 \
 VITE_INTERNAL_ASSISTANT_ENABLED=false VITE_REALTIME_ENABLED=false \
 node /usr/local/lib/node_modules/npm/bin/npm-cli.js run build --workspace=dashboard
[[ -f "$state/frontend-work/apps/dashboard/dist/index.html" ]] || die ACTUAL_VITE_BUILD_REQUIRED
# Production server shares its owned API namespace; it has no Internet route or credentials.
bounded 15s docker exec --detach --user "$uid" --workdir /work/apps/landing "$fixture" \
 sh -c 'exec "$@" > /tmp/next-server.log 2>&1' _ env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true NODE_OPTIONS=--max-old-space-size=512 NEXT_TELEMETRY_DISABLED=1 \
 NEXT_PUBLIC_API_URL=http://127.0.0.1:8918 NEXT_PUBLIC_DASHBOARD_URL=http://127.0.0.1:4175 NEXT_PUBLIC_GOOGLE_MAPS_API_KEY= \
 NEXT_PUBLIC_NEWSLETTER_ENABLED=false NEXT_PUBLIC_PUBLIC_ASSISTANT_ENABLED=false NEXT_PUBLIC_REALTIME_ENABLED=false \
 node /work/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 4176 || die NEXT_START_REQUIRED
wait_owned 4176 /robots.txt || { bounded 5s docker exec "$fixture" cat /tmp/next-server.log; die OWNED_NEXT_READY_REQUIRED; }
evidence="$RUNNER_TEMP/ildr-seo-reconcile-evidence-$GITHUB_RUN_ID"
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
bounded 25s python3 -I -S -B "$recipe/result.py" browser "$state/browser.log" "$state/browser-state.json" "$native" "$uid" "container:$fixture" || die BROWSER_PROOF_REQUIRED
bounded 20s docker stop --time 10 "$fixture" >/dev/null || die FIXTURE_STOP_REQUIRED
bounded 10s docker logs "$fixture" >"$state/fixture.log" 2>&1 || die FIXTURE_LOG_REQUIRED
inspect_state "$fixture" >"$state/fixture-state.json" || die FIXTURE_STATE_REQUIRED
fixture_native=$(bounded 10s docker inspect --format '{{.State.ExitCode}}' "$fixture")
bounded 25s python3 -I -S -B "$recipe/result.py" fixture "$state/fixture.log" "$state/fixture-state.json" "$fixture_native" "$uid" none || die FIXTURE_PROOF_REQUIRED
bounded 25s python3 -I -S -B "$recipe/artifact-guard.py" "$evidence" || die ARTIFACT_ALLOWLIST_REQUIRED
verify_copy && verify_host || die FINAL_EXACT_SOURCE_REQUIRED
printf 'RECONCILE_FRONTEND_HOSTED_RESULT operations=%s frontend=%s focused_count_from_frozen_expected=true tsc=2 next_SSR_build=1 vite_build=1 locales=2 journeys=4 viewport_widths=390,1280 screenshots=8 visual_review_pending=true native_backend_connected=false provider_calls=0 run=%s attempt=1\n' "$GITHUB_SHA" "$GITHUB_SHA" "$GITHUB_RUN_ID"
