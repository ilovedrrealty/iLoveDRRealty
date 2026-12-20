#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ ${GITHUB_ACTIONS:-} == true && ${GITHUB_REPOSITORY:-} == ilovedrrealty/iLoveDRRealty &&
   ${RUNNER_ENVIRONMENT:-} == github-hosted && ${RUNNER_OS:-} == Linux && ${RUNNER_ARCH:-} == X64 &&
   ${GITHUB_REF:-} == refs/heads/codex/professional-contact-channels-20261215 &&
   ${GITHUB_EVENT_NAME:-} == push && ${GITHUB_RUN_ATTEMPT:-} == 1 &&
   ${GITHUB_SHA:-} =~ ^[a-f0-9]{40}$ && ${GITHUB_RUN_ID:-} =~ ^[1-9][0-9]+$ ]] || exit 2
repo="$GITHUB_WORKSPACE"
[[ $(git -C "$repo" rev-parse HEAD) == "$GITHUB_SHA" && -z $(git -C "$repo" status --porcelain) ]] || exit 2
[[ -d "$RUNNER_TEMP" && $(realpath "$RUNNER_TEMP") == "$RUNNER_TEMP" ]] || exit 2
state=$(mktemp -d "$RUNNER_TEMP/ildr-professional-contact-channels.XXXXXXXX")
nonce=$(python3 -I -S -B -c 'from uuid import uuid4;print(uuid4().hex)')
label=org.ilovedrrealty.professionalcontactchannels.20261215
owner="$GITHUB_RUN_ID-$nonce"
printf '%s\n' "$owner" >"$state/OWNER"
mkdir "$state/work" "$state/browser-deps" "$state/evidence" "$state/npm-cache"
git -C "$repo" archive --format=tar "$GITHUB_SHA" | tar -xf - -C "$state/work"
git -C "$repo" ls-files -z | while IFS= read -r -d '' p; do sha256sum "$repo/$p"; done >"$state/source-before"
cleanup(){
 local code=$? id ids
 trap - EXIT
 set +e
 ids=$(timeout 15s docker ps -aq --no-trunc --filter "label=$label=$owner") || code=2
 for id in $ids;do
  [[ "$id" =~ ^[a-f0-9]{64}$ && $(timeout 10s docker inspect --format "{{index .Config.Labels \"$label\"}}" "$id") == "$owner" ]] || { code=2;continue; }
  timeout 20s docker rm -f -v "$id" >/dev/null 2>&1 || code=2
 done
 ids=$(timeout 15s docker ps -aq --no-trunc --filter "label=$label=$owner") || code=2
 [[ -z "$ids" ]] || code=2
 [[ "$state" == "$RUNNER_TEMP"/ildr-professional-contact-channels.* && $(realpath "$state") == "$state" && ! -L "$state" && $(cat "$state/OWNER") == "$owner" ]] || code=2
 # Synthetic hosted scratch only. Evidence is copied into a separate job artifact folder first.
 if [[ $code == 0 ]];then
  timeout 30s rm -rf --one-file-system -- "$state" || code=2
  [[ ! -e "$state" ]] || code=2
 fi
 printf 'PROFESSIONAL_CONTACT_CHANNELS_OWNED_CLEANUP status=%s run=%s\n' "$code" "$GITHUB_RUN_ID"
 exit "$code"
}
trap cleanup EXIT
node_image='node:24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c'
browser_image='mcr.microsoft.com/playwright@sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0'
for image in "$node_image" "$browser_image";do
 timeout 180s docker pull --platform linux/amd64 "$image" >/dev/null
 [[ $(docker image inspect --format '{{.Os}}/{{.Architecture}}' "$image") == linux/amd64 ]]
done
uid="$(id -u):$(id -g)"
run_node(){
 local phase="$1" network="$2" seconds="$3" id native=0
 shift 3
 id=$(timeout 20s docker create --label "$label=$owner" --user "$uid" --read-only --cap-drop ALL --security-opt no-new-privileges:true \
  --memory 8g --memory-swap 8g --cpus 2 --pids-limit 256 --tmpfs /tmp:rw,exec,size=128m --network "$network" --workdir /work \
  --mount "type=bind,src=$state/work,dst=/work" --mount "type=bind,src=$state/npm-cache,dst=/npm-cache" \
  "$node_image" env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp CI=true NODE_OPTIONS=--max-old-space-size=1536 \
  npm_config_registry=https://registry.npmjs.org/ npm_config_userconfig=/tmp/owned-user.npmrc npm_config_globalconfig=/tmp/owned-global.npmrc \
  npm_config_cache=/npm-cache npm_config_update_notifier=false npm_config_audit=false npm_config_fund=false npm_config_ignore_scripts=true \
  VITE_API_URL=http://127.0.0.1:8918 VITE_LANDING_URL=http://127.0.0.1:4175 VITE_GOOGLE_CLIENT_ID=synthetic-ci.apps.googleusercontent.com \
  VITE_INTERNAL_ASSISTANT_ENABLED=false VITE_INTERNAL_ASSISTANT_ACTIONS_ENABLED=false "$@")
 timeout --kill-after=8s "${seconds}s" docker start --attach "$id" >"$state/$phase.log" 2>&1 || native=$?
 if [[ $(docker inspect --format '{{.State.Running}}' "$id") == true ]];then timeout 20s docker stop --time 8 "$id" >/dev/null; native=124; fi
 [[ "$native" == 0 && $(docker inspect --format '{{.State.ExitCode}}' "$id") == 0 && $(docker inspect --format '{{.State.OOMKilled}}' "$id") == false ]] || { tail -60 "$state/$phase.log";exit 1; }
 cat "$state/$phase.log"
 timeout 15s docker rm -v "$id" >/dev/null
 printf 'PROFESSIONAL_CONTACT_CHANNELS_PHASE_PASS phase=%s native=0 oom=false network=%s\n' "$phase" "$network"
}
run_node install bridge 500 node /usr/local/lib/node_modules/npm/bin/npm-cli.js ci --ignore-scripts --no-audit --no-fund --include=dev --include=optional
run_node browser-source-parse none 30 node --check /work/tests/professional-contact-channels-20261215/run-browser.mjs
run_node focused-tests none 180 node --max-old-space-size=256 --test --test-concurrency=1 --test-reporter=tap /work/tests/professional-contact-channels.test.cjs /work/tests/professionals-contract.test.cjs /work/tests/directory-map.test.cjs /work/tests/contact-export.test.cjs
python3 -I -S -B - "$state/focused-tests.log" <<'PY'
from pathlib import Path
import re,sys
raw=Path(sys.argv[1]).read_bytes();assert len(raw)<4*1024*1024
text=raw.decode('utf-8');assert re.findall(r'^# tests ([0-9]+)$',text,re.M)==['44']
assert re.findall(r'^# pass ([0-9]+)$',text,re.M)==['44']
assert all(re.findall(r'^# '+key+r' ([0-9]+)$',text,re.M)==['0'] for key in ('fail','skipped','cancelled'))
print('PROFESSIONAL_CONTACT_CHANNELS_FOCUSED44_PASS')
PY
run_node strict-dashboard-tsc none 180 node /usr/local/lib/node_modules/npm/bin/npm-cli.js exec --workspace=dashboard -- tsc --noEmit --strict
run_node dashboard-vite none 360 node /usr/local/lib/node_modules/npm/bin/npm-cli.js run build --workspace=dashboard
timeout 90s python3 -I -S -B "$repo/tests/professional-contact-channels-20261215/prepare-assets.py" "$state/browser-deps"
browser=$(timeout 20s docker create --label "$label=$owner" --user "$uid" --read-only --init --cap-drop ALL --security-opt no-new-privileges:true \
 --memory 2g --memory-swap 2g --cpus 2 --pids-limit 256 --shm-size 256m --tmpfs /tmp:rw,exec,size=256m --network none \
 --mount "type=bind,src=$state/work,dst=/work,readonly" --mount "type=bind,src=$state/browser-deps,dst=/browser-deps,readonly" \
 --mount "type=bind,src=$state/evidence,dst=/evidence" --workdir /work "$browser_image" \
 env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
 GITHUB_ACTIONS=true GITHUB_REPOSITORY=ilovedrrealty/iLoveDRRealty GITHUB_SHA="$GITHUB_SHA" node /work/tests/professional-contact-channels-20261215/run-browser.mjs)
native=0
timeout --kill-after=8s 420s docker start --attach "$browser" >"$state/browser.log" 2>&1 || native=$?
if [[ $(docker inspect --format '{{.State.Running}}' "$browser") == true ]];then timeout 20s docker stop --time 8 "$browser" >/dev/null;native=124;fi
cat "$state/browser.log"
[[ "$native" == 0 && $(docker inspect --format '{{.State.ExitCode}}' "$browser") == 0 && $(docker inspect --format '{{.State.OOMKilled}}' "$browser") == false ]]
timeout 15s docker rm -v "$browser" >/dev/null
evidence="$RUNNER_TEMP/ildr-professional-contact-channels-evidence-$GITHUB_RUN_ID"
[[ ! -e "$evidence" && ! -L "$evidence" ]]
mkdir -m 700 "$evidence"
timeout 20s python3 -I -S -B "$repo/tests/professional-contact-channels-20261215/artifact-guard.py" "$state/evidence"
cp "$state/evidence/"* "$evidence/"
git -C "$repo" ls-files -z | while IFS= read -r -d '' p; do sha256sum "$repo/$p"; done >"$state/source-after"
cmp "$state/source-before" "$state/source-after"
printf 'PROFESSIONAL_CONTACT_CHANNELS_HOSTED_PASS source=%s dashboard_tsc=1 dashboard_vite=1 locales=2 viewports=2 synthetic_png=8 providers=0 backend=false contact_channels_only=true run=%s\n' "$GITHUB_SHA" "$GITHUB_RUN_ID"
