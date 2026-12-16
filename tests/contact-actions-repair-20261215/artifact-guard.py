"""Four synthetic Contact previews plus review.json, with separate byte hashes."""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import struct
import sys

root = Path(sys.argv[1])
assert len(sys.argv) == 2 and root.is_absolute() and root.resolve(strict=True) == root and not root.is_symlink()
review = root / 'review.json'
assert review.stat().st_size <= 32768
result = json.loads(review.read_bytes())
assert result['status'] == 'PASS' and result['visual_review_pending'] is True
assert result['frontend'] == os.environ['GITHUB_SHA']
expected = {f'{locale}-{width}-contact.png' for locale in ('en', 'es') for width in (390, 1280)}
assert set(result['screenshots']) == expected and len(result['screenshots']) == 4
expected.add('review.json')
assert {p.name for p in root.iterdir()} == expected
files = []
for name in sorted(expected):
    path = root / name
    info = path.lstat()
    assert stat.S_ISREG(info.st_mode) and not path.is_symlink() and info.st_nlink == 1 and info.st_uid == os.getuid()
    assert 0 < info.st_size <= 4 * 1024 * 1024
    raw = path.read_bytes()
    if name.endswith('.png'):
        assert raw.startswith(b'\x89PNG\r\n\x1a\n')
        width, height = struct.unpack('>II', raw[16:24])
        assert width == int(re.fullmatch(r'(en|es)-(390|1280)-contact\.png', name).group(2)) and 0 < height <= 6000 and width * height <= 8000000
    else:
        assert name == 'review.json'
    files.append((name, len(raw), hashlib.sha256(raw).hexdigest()))
assert sum(row[1] for row in files) <= 12 * 1024 * 1024
print('CONTACT_ACTIONS_UI_SYNTHETIC_ARTIFACTS ' + json.dumps({'files': 5, 'screenshots': 4, 'bytes': sum(row[1] for row in files), 'manifest_sha256': hashlib.sha256(json.dumps(files, separators=(',', ':')).encode()).hexdigest(), 'review_json_sha256': hashlib.sha256(review.read_bytes()).hexdigest(), 'synthetic_fixture_only': True, 'visual_review_pending': True, 'retention_days': 1}, separators=(',', ':')))
