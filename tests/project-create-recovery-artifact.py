"""Only finite synthetic recovery layouts and a bounded receipt leave scratch."""
import hashlib,json,struct,sys
from pathlib import Path
root=Path(sys.argv[1])
names={f'{language}-{width}-{view}.png' for language in ('en','es') for width in (390,1280) for view in ('retained','reference-only')}
assert root.is_dir() and not root.is_symlink()
assert {p.name for p in root.iterdir()}==names|{'project-create-recovery-proof.json'}
raw=(root/'project-create-recovery-proof.json').read_bytes();assert len(raw)<25000
proof=json.loads(raw)
assert proof['status']=='PASS' and proof['contexts']==proof['closed']==4
assert len(proof['cases'])==4 and len(proof['screenshots'])==8
assert proof['unexpected_requests']==proof['page_errors']==proof['fixture_refused']==proof['fixture_malformed']==0
assert proof['compiled_dashboard'] is True and not proof['production_backend_connected'] and not proof['real_credentials']
assert proof['external_provider_dispatches']==0
for row in proof['cases']:
    for check in ('committed_reload_GET_only','absent_reload_explicit_identical_retry','actor_change_retires_private_text','opaque_reference_resolves_without_resend','corrupt_storage_blocks_new_save','no_horizontal_overflow'):
        assert row[check] is True
assert {row['name'] for row in proof['screenshots']}==names
total=0
for row in proof['screenshots']:
    p=root/row['name'];assert p.is_file() and not p.is_symlink()
    data=p.read_bytes();total+=len(data)
    assert data[:8]==b'\x89PNG\r\n\x1a\n' and 10000<len(data)<=5*1024*1024
    width,height=struct.unpack('>II',data[16:24])
    assert width==row['width'] and height==row['height'] and width in (390,1280) and 0<height<=16000
    assert len(data)==row['bytes'] and hashlib.sha256(data).hexdigest()==row['sha256']
assert total<=40*1024*1024
print('PROJECT_CREATE_RECOVERY_ARTIFACT_PASS files=9 synthetic_png=8 real_rows=0')
