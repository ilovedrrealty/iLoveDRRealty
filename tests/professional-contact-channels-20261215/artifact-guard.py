"""Allow only eight synthetic layouts plus a bounded contact/CSV proof receipt."""
import hashlib,json,struct,sys
from pathlib import Path
root=Path(sys.argv[1]);assert len(sys.argv)==2 and root.is_dir() and not root.is_symlink()
names={f'{language}-{width}-{view}.png' for language in ('en','es') for width in (390,1280) for view in ('filtered','export')}
assert {p.name for p in root.iterdir()}==names|{'contact-channel-proof.json'}
raw=(root/'contact-channel-proof.json').read_bytes();assert len(raw)<25000
proof=json.loads(raw);assert proof['status']=='PASS' and proof['contexts']==proof['closed']==4
assert len(proof['cases'])==4 and len(proof['screenshots'])==8 and len(proof['downloads'])==8
assert proof['unexpected_requests']==proof['page_errors']==proof['fixture_refused']==proof['fixture_malformed']==proof['fixture_writes']==0
assert proof['compiled_dashboard'] is True and proof['visual_review_pending'] is True
assert not proof['production_backend_connected'] and not proof['real_credentials'] and proof['external_provider_dispatches']==0
pairs={(language,width) for language in ('en','es') for width in (390,1280)}
assert {(r['language'],r['width']) for r in proof['cases']}==pairs
for row in proof['cases']:
    for check in ('draft_does_not_apply','applied_list_map_parity','selected_download_scope','checked_columns_only','channel_change_clears_selection','explicit_whatsapp_unmapped','reset_clears_channel','url_restores_channel','filtered_download_scope','website_label_semantics','invalid_repeated_refused','no_horizontal_overflow'):
        assert row[check] is True
assert {(r['language'],r['width'],r['kind']) for r in proof['downloads']}=={(language,width,kind) for language,width in pairs for kind in ('selected','filtered')}
for row in proof['downloads']:
    assert row['rows']==(1 if row['kind']=='selected' else 2) and row['columns']==3 and row['fresh_scope'] is True
    assert 0<row['bytes']<250000 and len(row['sha256'])==64
assert {row['name'] for row in proof['screenshots']}==names
total=0
for row in proof['screenshots']:
    p=root/row['name'];assert p.is_file() and not p.is_symlink()
    data=p.read_bytes();total+=len(data);assert data[:8]==b'\x89PNG\r\n\x1a\n' and 10000<len(data)<=5*1024*1024
    width,height=struct.unpack('>II',data[16:24]);assert width==row['width'] and height==row['height'] and width in (390,1280) and 0<height<=16000
    assert len(data)==row['bytes'] and hashlib.sha256(data).hexdigest()==row['sha256']
assert total<=40*1024*1024
print('PROFESSIONAL_CONTACT_CHANNELS_ARTIFACT_PASS files=9 synthetic_png=8 synthetic_csv_downloads=8 real_rows=0')
