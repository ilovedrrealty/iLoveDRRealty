"""Validate native status plus exact finite phase evidence from isolated synthetic inputs."""
import json
import os
from pathlib import Path
import re
import sys
phase,log,state,native,uid,network=sys.argv[1:7]
assert len(sys.argv)==7 and phase in ('install','focused','landing-tsc','landing-build-missing','landing-build-failed','browser','fixture')
raw=Path(log).read_bytes()
def validate():
 assert len(raw)<=4*1024*1024
 text=raw.decode('utf-8',errors='strict');assert native=='0'
 value=json.loads(Path(state).read_bytes())
 assert value['state']['ExitCode']==0 and not value['state']['Running'] and not value['state']['OOMKilled'] and not value['state']['Error']
 assert value['read_only'] is True and value['swap']==value['memory'] and value['network']==network and value['user']==uid
 assert value['cap_drop']==['ALL'] and 'no-new-privileges:true' in value['security'] and value['pids']==256 and value['nano_cpus']==2000000000
 memory=2*1024**3 if phase=='browser' else 192*1024**2 if phase=='fixture' else 8*1024**3
 assert value['memory']==memory
 assert not any(token in text for token in ('PUBLIC_MAP_BROWSER_FAILURE','PUBLIC_MAP_FIXTURE_FAILURE'))
 if phase=='focused':
  tests=re.findall(r'^# tests ([0-9]+)$',text,re.M);passed=re.findall(r'^# pass ([0-9]+)$',text,re.M)
  assert tests==passed==['31'] and '# fail 0' in text and '# skipped 0' in text and '# cancelled 0' in text
  assert len(raw)<=128*1024
  print(text,end='',flush=True)
 elif phase=='browser':
  rows=[line.removeprefix('PUBLIC_MAP_BROWSER_RESULT ') for line in text.splitlines() if line.startswith('PUBLIC_MAP_BROWSER_RESULT ')];assert len(rows)==1
  result=json.loads(rows[0]);assert result['status']=='PASS' and result['frontend']==os.environ['GITHUB_SHA'] and result['locales']==2
  pairs={(locale,width) for locale in ('en','es') for width in (390,1280)};reasons={'missing-key','provider-error'}
  checks={'fallback_reason','aggregate_independent_of_cards_and_cap','approximate_privacy','pan_zoom_local','keyboard','pointer_drag','resize','area_membership','filters_and_page_reset','currency_and_rental','all_mapped_honesty','spatial_preserved_clear','stale_loading_error','result_navigation','mock_sdk_boundary'}
  assert len(result['journeys'])==4 and {(x['locale'],x['width']) for x in result['journeys']}==pairs
  for journey in result['journeys']:
   assert len(journey['modes'])==2 and {x['reason'] for x in journey['modes']}==reasons
   for mode in journey['modes']:
    assert len(mode['checks'])==15 and set(mode['checks'])==checks and mode['local_view_did_not_dispatch'] is True
    assert mode['saved_map_items_limited_to']==1 and mode['aggregate_known_unmapped']==3 and mode['unknown_area_unmapped']==1
    assert mode['real_provider_runtime_proven'] is False
    assert mode['aborted_detail_reads']==1 and mode['result_navigation']=={'pathname':'/detail','listing_id':'18e0b859-d0d9-4e38-bbe0-448d332735b2','query_keys':1,'detail_read':{'pathname':'/listings/18e0b859-d0d9-4e38-bbe0-448d332735b2','method':'GET','main_frame':True,'query_empty':True,'aborted':True},'detail_render_tested':False}
    assert mode['mock_sdk_attempts_blocked']==0 if mode['reason']=='missing-key' else 1<=mode['mock_sdk_attempts_blocked']<=8
  assert result['contexts']==result['closed_contexts']==4 and result['pages']==result['closed_pages']==8
  assert len(result['geometries'])==16
  expected={(locale,(width if kind=='initial' else 430 if width==390 else 1024),reason,kind) for locale,width in pairs for reason in reasons for kind in ('initial','resized')}
  assert {(x['locale'],x['width'],x['reason'],x['kind']) for x in result['geometries']}==expected
  for row in result['geometries']:assert row['viewport']==row['width'] and row['left']>=-1 and row['right']<=row['width']+1 and row['scroll']<=row['width']+1 and row['controls_fit'] is True and 0<row['height']<=2000
  assert len(result['screenshots'])==4 and {(x['locale'],x['viewport_width']) for x in result['screenshots']}==pairs
  assert {x['name'] for x in result['screenshots']}=={f'{locale}-{width}-map.png' for locale,width in pairs}
  clicks=result['overlay_clicks'];assert 8<=len(clicks)<=16 and all((x['locale'],x['width']) in pairs and x['reason'] in reasons for x in clicks)
  assert {(x['locale'],x['width'],x['reason']) for x in clicks if x['action']=='measurement-denied'}=={(locale,width,reason) for locale,width in pairs for reason in reasons}
  assert sum(x['action']=='measurement-denied' for x in clicks)==8
  assert all(x['action'] in ('measurement-denied','lead-close') for x in clicks)
  assert len({(x['locale'],x['width'],x['reason']) for x in clicks if x['action']=='lead-close'})==sum(x['action']=='lead-close' for x in clicks)
  assert all(result[k]==0 for k in ('unexpected_requests','external_writes','owned_writes','page_errors','external_navigations','real_provider_calls'))
  assert result['aborted_detail_reads']==8
  assert result['fixture_map_errors']==8 and result['synthetic_load_failure_only'] is True and 4<=result['mock_sdk_attempts_blocked']<=32
  boundaries=[json.loads(x.removeprefix('PUBLIC_MAP_BROWSER_BOUNDARY ')) for x in text.splitlines() if x.startswith('PUBLIC_MAP_BROWSER_BOUNDARY ')];assert boundaries==[result['boundary']]
  boundary=result['boundary'];assert all(boundary[k]==result[k] for k in ('unexpected_requests','external_writes','owned_writes','page_errors','external_navigations','blocked_external_reads','mock_sdk_attempts_blocked','aborted_detail_reads'))
  assert boundary['contexts_opened']==boundary['contexts_closed']==4 and len(boundary['unknown_request_samples'])<=8 and len(boundary['page_error_samples'])<=4
  assert result['native_backend_connected'] is False and result['visual_review_pending'] is True
  assert len(raw)<=128*1024;print(text,end='',flush=True)
 elif phase=='fixture':
  rows=[line.removeprefix('PUBLIC_MAP_FIXTURE_RESULT ') for line in text.splitlines() if line.startswith('PUBLIC_MAP_FIXTURE_RESULT ')];assert len(rows)==1
  result=json.loads(rows[0]);assert result['status']=='PASS' and result['refused']==result['malformed']==result['non_get']==0
  assert result['real_backend'] is False and result['real_provider'] is False and result['map_error_responses']==8
 elif phase in ('landing-build-missing','landing-build-failed'):assert not any(token in text for token in ('error TS','Build failed','Failed to compile'))
 print('PUBLIC_MAP_PROCESS '+json.dumps({'phase':phase,'native_exit':0,'stopped':True,'oom':False,'network':network,'memory':value['memory'],'finite_result_accepted':True},separators=(',',':')))
def failure(error):
 if phase=='install':print('PUBLIC_MAP_ISOLATED_FAILURE '+json.dumps({'phase':phase,'native_exit':native,'error_type':type(error).__name__,'install_log_private':True},separators=(',',':')));return
 clean=re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]','',raw.decode('utf-8',errors='replace'));clean=re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]','',clean)
 header='PUBLIC_MAP_ISOLATED_FAILURE '+json.dumps({'phase':phase,'native_exit':native,'error_type':type(error).__name__,'source':'isolated_public_source_and_synthetic_fixtures_only'},separators=(',',':'))+'\n'
 footer='PUBLIC_MAP_ISOLATED_ERROR_END max_emitted_bytes=131072\n';budget=128*1024-len(header.encode())-len(footer.encode());lines=[];prefix='PUBLIC_MAP_ISOLATED_ERROR '
 for line in reversed(clean.splitlines()):
  encoded=(prefix+line+'\n').encode()
  if len(encoded)>budget:break
  lines.append(encoded.decode());budget-=len(encoded)
 output=header+''.join(reversed(lines))+footer;assert len(output.encode())<=128*1024;print(output,end='',flush=True)
try:validate()
except BaseException as error:failure(error);raise SystemExit(1)
