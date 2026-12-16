"""Validate native status plus exact finite phase evidence from isolated synthetic inputs."""
import json
import os
from pathlib import Path
import re
import sys
phase,log,state,native,uid,network=sys.argv[1:7]
assert len(sys.argv)==7 and phase in ('install','focused','landing-tsc','landing-build','browser','fixture')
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
 assert not any(token in text for token in ('PROPERTY_FACTS_BROWSER_FAILURE','PROPERTY_FACTS_FIXTURE_FAILURE'))
 if phase=='focused':
  tests=re.findall(r'^# tests ([0-9]+)$',text,re.M);passed=re.findall(r'^# pass ([0-9]+)$',text,re.M)
  assert tests==passed==['35'] and '# fail 0' in text and '# skipped 0' in text and '# cancelled 0' in text
  assert len(raw)<=128*1024
  print(text,end='',flush=True)
 elif phase=='browser':
  rows=[line.removeprefix('PROPERTY_FACTS_BROWSER_RESULT ') for line in text.splitlines() if line.startswith('PROPERTY_FACTS_BROWSER_RESULT ')];assert len(rows)==1
  result=json.loads(rows[0]);assert result['status']=='PASS' and result['frontend']==os.environ['GITHUB_SHA'] and result['locales']==2 and len(result['journeys'])==4 and len(result['geometries'])==4
  pairs={(locale,width) for locale in ('en','es') for width in (390,1280)}
  assert {(r['locale'],r['width']) for r in result['journeys']}==pairs
  assert {(r['locale'],r['width']) for r in result['geometries']}==pairs
  checks={'four_positive_controls','draft_before_apply','page_reset','positive_counts','known_stages','map_list_parity','oceanfront_dimensions','current_map_panel','removable_chips','global_reset_unsaved_draft','url_restore','invalid_repeated_bracket_zero_dispatch','explicit_bracket_recovery'}
  for row in result['journeys']:assert row['real_map_provider'] is False and len(row['checks'])==13 and set(row['checks'])==checks
  for row in result['geometries']:assert row['viewport']==row['width'] and row['left']>=-1 and row['right']<=row['width']+1 and row['scroll']<=row['width']+1 and row['controls'] is True
  assert len(result['screenshots'])==4 and result['contexts']==result['closed_contexts']==4
  assert {(r['locale'],r['viewport_width']) for r in result['screenshots']}==pairs
  clicks=result['overlay_clicks'];assert 4<=len(clicks)<=8 and all((row['locale'],row['width']) in pairs for row in clicks)
  assert {(row['locale'],row['width']) for row in clicks if row['action']=='measurement-denied'}==pairs
  assert sum(row['action']=='measurement-denied' for row in clicks)==4
  assert all(row['action'] in ('measurement-denied','lead-dialog-close') for row in clicks)
  assert len({(row['locale'],row['width']) for row in clicks if row['action']=='lead-dialog-close'})==sum(row['action']=='lead-dialog-close' for row in clicks)
  assert all(result[k]==0 for k in ('unexpected_requests','external_writes','owned_writes','page_errors','external_navigations','real_provider_calls'))
  boundaries=[json.loads(line.removeprefix('PROPERTY_FACTS_BROWSER_BOUNDARY ')) for line in text.splitlines() if line.startswith('PROPERTY_FACTS_BROWSER_BOUNDARY ')]
  assert boundaries==[result['boundary']]
  boundary=result['boundary']
  assert all(boundary[k]==result[k] for k in ('unexpected_requests','external_writes','owned_writes','page_errors','external_navigations','blocked_external_reads'))
  assert boundary['contexts_opened']==result['contexts'] and boundary['contexts_closed']==result['closed_contexts']
  assert len(boundary['unknown_request_samples'])<=8 and len(boundary['page_error_samples'])<=4
  assert all(set(row)=={'origin','pathname','method','resource','navigation'} and len(row['origin'])<=160 and len(row['pathname'])<=240 and len(row['method'])<=12 and len(row['resource'])<=24 and isinstance(row['navigation'],bool) for row in boundary['unknown_request_samples'])
  assert all(set(row)=={'name','message'} and len(row['name'])<=60 and len(row['message'])<=400 for row in boundary['page_error_samples'])
  assert result['native_backend_connected'] is False and result['visual_review_pending'] is True
  assert len(raw)<=128*1024
  print(text,end='',flush=True)
 elif phase=='fixture':
  rows=[line.removeprefix('PROPERTY_FACTS_FIXTURE_RESULT ') for line in text.splitlines() if line.startswith('PROPERTY_FACTS_FIXTURE_RESULT ')];assert len(rows)==1
  result=json.loads(rows[0]);assert result['status']=='PASS' and result['refused']==result['malformed']==result['non_get']==0
  assert result['real_backend'] is False and result['real_provider'] is False
 elif phase=='landing-build':assert not any(token in text for token in ('error TS','Build failed','Failed to compile'))
 print('PROPERTY_FACTS_PROCESS '+json.dumps({'phase':phase,'native_exit':0,'stopped':True,'oom':False,'network':network,'memory':value['memory'],'finite_result_accepted':True},separators=(',',':')))
def failure(error):
 if phase=='install':print('PROPERTY_FACTS_ISOLATED_FAILURE '+json.dumps({'phase':phase,'native_exit':native,'error_type':type(error).__name__,'install_log_private':True},separators=(',',':')));return
 clean=re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]','',raw.decode('utf-8',errors='replace'));clean=re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]','',clean)
 header='PROPERTY_FACTS_ISOLATED_FAILURE '+json.dumps({'phase':phase,'native_exit':native,'error_type':type(error).__name__,'source':'isolated_public_source_and_synthetic_fixtures_only'},separators=(',',':'))+'\n'
 footer='PROPERTY_FACTS_ISOLATED_ERROR_END max_emitted_bytes=131072\n';budget=128*1024-len(header.encode())-len(footer.encode());lines=[];prefix='PROPERTY_FACTS_ISOLATED_ERROR '
 for line in reversed(clean.splitlines()):
  encoded=(prefix+line+'\n').encode()
  if len(encoded)>budget:break
  lines.append(encoded.decode());budget-=len(encoded)
 output=header+''.join(reversed(lines))+footer;assert len(output.encode())<=128*1024;print(output,end='',flush=True)
try:validate()
except BaseException as error:failure(error);raise SystemExit(1)
