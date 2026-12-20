"""Exact native process status and finite synthetic evidence; no production reads."""
import json,os,re,sys
from pathlib import Path
phase,log,state,native,uid,network=sys.argv[1:7]
assert len(sys.argv)==7 and phase in ('install','focused','landing-tsc','dashboard-tsc','landing-build','dashboard-build','browser','fixture')
raw=Path(log).read_bytes()
def validate():
 assert len(raw)<=4*1024*1024 and native=='0'
 text=raw.decode('utf-8',errors='strict');value=json.loads(Path(state).read_bytes())
 assert value['state']['ExitCode']==0 and not value['state']['Running'] and not value['state']['OOMKilled'] and not value['state']['Error']
 assert value['read_only'] is True and value['swap']==value['memory'] and value['network']==network and value['user']==uid
 assert value['cap_drop']==['ALL'] and 'no-new-privileges:true' in value['security'] and value['pids']==256 and value['nano_cpus']==2000000000
 assert value['memory']==(2*1024**3 if phase=='browser' else 768*1024**2 if phase=='fixture' else 8*1024**3)
 assert not any(token in text for token in ('RECONCILE_BROWSER_FAILURE','RECONCILE_FIXTURE_FAILURE'))
 if phase=='focused':
  expected=json.loads(Path(__file__).with_name('expected.json').read_bytes())['node_cases']
  assert isinstance(expected,int) and expected>0
  assert re.findall(r'^# tests ([0-9]+)$',text,re.M)==re.findall(r'^# pass ([0-9]+)$',text,re.M)==[str(expected)]
  assert all(token in text for token in ('# fail 0','# skipped 0','# cancelled 0'))
  assert len(raw)<256*1024;print(text,end='',flush=True)
 elif phase=='browser':
  rows=[json.loads(line.removeprefix('RECONCILE_BROWSER_RESULT ')) for line in text.splitlines() if line.startswith('RECONCILE_BROWSER_RESULT ')];assert len(rows)==1
  result=rows[0];assert result['status']=='PASS' and result['frontend']==os.environ['GITHUB_SHA']
  pairs={(locale,width) for locale in ('en','es') for width in (390,1280)}
  assert result['contexts']==result['closed_contexts']==4 and len(result['journeys'])==4
  checks={'search_facts_dimensions','list_map_parity','map_aggregate_fallback','pan_zoom_keyboard_local','coordinate_privacy','explicit_area_selection','complete_buyer_guide','guide_anchor_navigation','guide_geometry','seller_query_form_alignment','contact_draft_language_retention','approved_contact_actions','contact_keyboard_without_send','SSR_canonical_hreflang','hydrated_Spanish_html','compiled_dashboard_contact_filter','draft_apply_list_map_parity','selected_public_CSV'}
  assert {(r['locale'],r['width']) for r in result['journeys']}==pairs
  for row in result['journeys']:assert set(row['checks'])==checks and len(row['checks'])==len(checks) and row['cms_copy_updated'] is True and row['contact_draft_retained'] is True and row['form_submissions']==row['real_messages']==0
  assert len(result['screenshots'])==8 and {(r['locale'],r['width'],r['view']) for r in result['screenshots']}=={(locale,width,view) for locale,width in pairs for view in ('map','guide')}
  assert len(result['geometries'])==16 and {(r['locale'],r['width'],r['view']) for r in result['geometries']}=={(locale,width,view) for locale,width in pairs for view in ('search','buying','contact','directory')}
  for row in result['geometries']:assert row['scroll']<=row['width']+1
  seo=result['seo'];assert seo['spanish_initial_html_lang'] in ('en','es')
  assert set(seo['freshness'])=={'property','location_en','location_es'}
  for values in seo['freshness'].values():assert isinstance(values,list) and len(values)==2 and all(isinstance(v,int) and 1<=v<=1000 for v in values) and values[0]!=values[1]
  assert {k:v for k,v in seo.items() if k not in ('spanish_initial_html_lang','freshness')}=={'robots':True,'sitemap_active_only':True,'listing_server_HTML':True,'hidden_identity_metadata_JSONLD':True,'inactive_404':True,'location_metadata_HTTP':True,'loaded_Detail_not_tested':True}
  assert result['SSR_Next'] is True and result['compiled_dashboard'] is True and result['native_backend_connected'] is False and result['real_provider_calls']==0 and result['visual_review_pending'] is True
  b=result['boundary'];assert all(b[k]==0 for k in ('unexpected_requests','writes','page_errors','external_navigation')) and b['unknown']==[]
  boundaries=[json.loads(line.removeprefix('RECONCILE_BROWSER_BOUNDARY ')) for line in text.splitlines() if line.startswith('RECONCILE_BROWSER_BOUNDARY ')];assert boundaries==[b]
  assert len(raw)<128*1024;print(text,end='',flush=True)
 elif phase=='fixture':
  rows=[json.loads(line.removeprefix('RECONCILE_FIXTURE_RESULT ')) for line in text.splitlines() if line.startswith('RECONCILE_FIXTURE_RESULT ')];assert len(rows)==1
  r=rows[0];assert r['status']=='PASS' and r['refused']==r['malformed']==r['non_get']==r['map_error_responses']==0 and r['real_backend'] is False and r['real_provider'] is False
 elif phase in ('landing-build','dashboard-build'):
  assert not any(token in text for token in ('error TS','Build failed','Failed to compile'))
 print('RECONCILE_PROCESS '+json.dumps({'phase':phase,'native_exit':0,'stopped':True,'oom':False,'network':network,'memory':value['memory'],'finite_result_accepted':True},separators=(',',':')))
def failure(error):
 if phase=='install':print('RECONCILE_ISOLATED_FAILURE '+json.dumps({'phase':phase,'native_exit':native,'type':type(error).__name__,'install_log_private':True}));return
 clean=re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]','',raw.decode('utf-8',errors='replace'));clean=re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]','',clean)
 print('RECONCILE_ISOLATED_FAILURE '+json.dumps({'phase':phase,'native_exit':native,'type':type(error).__name__,'synthetic_only':True}))
 print(clean.encode('utf-8')[-120*1024:].decode('utf-8',errors='replace'),end='\n',flush=True)
try:validate()
except BaseException as error:failure(error);raise SystemExit(1)
