"""Only four synthetic PNGs and finite proof may leave the hosted scratch."""
import hashlib,json,struct,sys
from pathlib import Path
root=Path(sys.argv[1])
names={f'{locale}-{width}-professional-directory-repair.png' for locale in ('en','es') for width in (390,1280)}
assert root.is_dir() and not root.is_symlink()
assert {p.name for p in root.iterdir()}==names|{'professional-directory-repair-proof.json'}
raw=(root/'professional-directory-repair-proof.json').read_bytes();assert len(raw)<20000
proof=json.loads(raw)
assert proof['status']=='PASS' and proof['contexts']==proof['closed']==4
assert len(proof['cases'])==len(proof['screenshots'])==4
assert len(proof['learning_defaults'])==4 and proof['published_reading_links'] is True and proof['learning_or_editorial_writes']==0
assert {row['selected_track'] for row in proof['learning_defaults']}=={'buyer','seller','realtor','all'}
assert proof['unexpected_requests']==proof['page_errors']==proof['fixture_refused']==proof['fixture_malformed']==0
assert proof['external_provider_dispatches']==0 and not proof['production_backend_connected'] and not proof['real_credentials']
assert {row['name'] for row in proof['screenshots']}==names
total=0
for row in proof['screenshots']:
    p=root/row['name'];assert p.is_file() and not p.is_symlink()
    data=p.read_bytes();total+=len(data)
    assert data[:8]==b'\x89PNG\r\n\x1a\n' and 10000<len(data)<=5*1024*1024
    width,height=struct.unpack('>II',data[16:24])
    assert width==row['width'] and height==row['height'] and width in (390,1280) and 0<height<=14000
    assert len(data)==row['bytes'] and hashlib.sha256(data).hexdigest()==row['sha256']
assert total<=20*1024*1024
print('PROFESSIONAL_DIRECTORY_REPAIR_ARTIFACT_PASS files=5 synthetic_png=4 private_rows=0')
