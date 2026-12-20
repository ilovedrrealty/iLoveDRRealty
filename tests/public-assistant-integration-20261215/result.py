"""Validate native status plus exact finite phase evidence from isolated synthetic inputs."""
import json
from pathlib import Path
import re
import sys
phase,log,state,native,uid,network=sys.argv[1:7]
assert len(sys.argv)==7 and phase in ('install','focused','landing-tsc','landing-build-off','landing-build-on','browser','fixture')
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
 assert not any(token in text for token in ('ASSISTANT_UI_BROWSER_FAILURE','ASSISTANT_UI_FIXTURE_FAILURE'))
 if phase=='focused':
  tests=re.findall(r'^# tests ([0-9]+)$',text,re.M);passed=re.findall(r'^# pass ([0-9]+)$',text,re.M)
  assert tests==passed==['32'] and '# fail 0' in text and '# skipped 0' in text and '# cancelled 0' in text
 elif phase=='browser':
  rows=[line.removeprefix('ASSISTANT_UI_BROWSER_RESULT ') for line in text.splitlines() if line.startswith('ASSISTANT_UI_BROWSER_RESULT ')];assert len(rows)==1
  result=json.loads(rows[0]);assert result['status']=='PASS' and result['locales']==2 and len(result['journeys'])==4 and len(result['geometries'])==8
  pairs={(locale,width) for locale in ('en','es') for width in (390,1280)}
  assert {(r['locale'],r['width']) for r in result['journeys']}==pairs
  assert {(r['locale'],r['width'],r['kind']) for r in result['geometries']}=={(locale,width,kind) for locale,width in pairs for kind in ('answer','uncertain')}
  for row in result['journeys']:
   assert len(row['checks'])==12 and row['synthetic_existing_modal_probe'] is True and row['recorded_next_steps_and_focus'] is True and (row['session_calls'],row['turn_calls'],row['review_calls'],row['confirm_calls'],row['synthetic_records'])==(3,1,2,3,2)
  for row in result['geometries']:
   assert row['left']>=-1 and row['right']<=row['width']+1 and row['scroll']<=row['width']+1 and row['top']>=-1 and row['bottom']<=845
  assert len(result['screenshots'])==8 and result['contexts']==result['closed_contexts']==4
  assert all(result[k]==0 for k in ('unexpected_requests','external_writes','unexpected_owned_writes','page_errors','real_provider_calls'))
  assert result['native_backend_connected'] is False and result['visual_review_pending'] is True and result['blocked_tidio_reads']==4
  assert result['synthetic_api_calls']=={'session':12,'turn':4,'review':8,'confirm':12} and result['synthetic_records']==8 and result['controls']==8
 elif phase=='fixture':
  rows=[line.removeprefix('ASSISTANT_UI_FIXTURE_RESULT ') for line in text.splitlines() if line.startswith('ASSISTANT_UI_FIXTURE_RESULT ')];assert len(rows)==1
  result=json.loads(rows[0]);assert result['status']=='PASS' and result['refused']==result['malformed']==result['unexpected_writes']==0
  assert result['real_backend'] is False and result['real_provider'] is False
 elif phase in ('landing-build-off','landing-build-on'):assert not any(token in text for token in ('error TS','Build failed','Failed to compile'))
 print('ASSISTANT_UI_PROCESS '+json.dumps({'phase':phase,'native_exit':0,'stopped':True,'oom':False,'network':network,'memory':value['memory'],'finite_result_accepted':True},separators=(',',':')))
def failure(error):
 if phase=='install':print('ASSISTANT_UI_ISOLATED_FAILURE '+json.dumps({'phase':phase,'native_exit':native,'error_type':type(error).__name__,'install_log_private':True},separators=(',',':')));return
 clean=re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]','',raw.decode('utf-8',errors='replace'));clean=re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]','',clean)
 header='ASSISTANT_UI_ISOLATED_FAILURE '+json.dumps({'phase':phase,'native_exit':native,'error_type':type(error).__name__,'source':'isolated_public_source_and_synthetic_fixtures_only'},separators=(',',':'))+'\n'
 footer='ASSISTANT_UI_ISOLATED_ERROR_END max_emitted_bytes=131072\n';budget=128*1024-len(header.encode())-len(footer.encode());lines=[];prefix='ASSISTANT_UI_ISOLATED_ERROR '
 for line in reversed(clean.splitlines()):
  encoded=(prefix+line+'\n').encode()
  if len(encoded)>budget:break
  lines.append(encoded.decode());budget-=len(encoded)
 output=header+''.join(reversed(lines))+footer;assert len(output.encode())<=128*1024;print(output,end='',flush=True)
try:validate()
except BaseException as error:failure(error);raise SystemExit(1)
