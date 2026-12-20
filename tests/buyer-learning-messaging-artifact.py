"""Only eight synthetic PNGs and bounded proof leave hosted scratch."""
import hashlib,json,struct,sys
from pathlib import Path
root=Path(sys.argv[1])
names={f'{locale}-{width}-{view}.png' for locale in ('en','es') for width in (390,1280) for view in ('inbox','learning')}
assert root.is_dir() and not root.is_symlink()
assert {p.name for p in root.iterdir()}==names|{'buyer-learning-messaging-proof.json'}
raw=(root/'buyer-learning-messaging-proof.json').read_bytes();assert len(raw)<25000
proof=json.loads(raw)
assert proof['status']=='PASS' and proof['contexts']==proof['closed']==4
assert len(proof['cases'])==4 and len(proof['screenshots'])==8
assert proof['unexpected_requests']==proof['page_errors']==proof['fixture_refused']==proof['fixture_malformed']==0
assert proof['external_provider_dispatches']==0 and not proof['production_backend_connected'] and not proof['real_credentials']
assert proof['compiled_dashboard'] is True and proof['all_six_workshops_per_context'] is True
assert proof['synthetic_conversation_opens']==4 and proof['synthetic_entries_created']==4 and proof['synthetic_learning_saves']==24
for row in proof['cases']:
    assert row['recipient_count']==25 and row['one_click_composer'] and row['no_entry_before_explicit_submit']
    assert row['thread_persisted_on_reload'] and row['workshops_saved']==6 and row['legacy_progress_preserved']
    assert row['reflection_keyboard_toggle'] and row['learning_defaults_preserved'] and row['glossary_search']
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
print('BUYER_LEARNING_MESSAGING_ARTIFACT_PASS files=9 synthetic_png=8 real_rows=0')
