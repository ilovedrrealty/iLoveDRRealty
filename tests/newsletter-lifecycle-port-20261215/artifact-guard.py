"""Exactly four raw synthetic crops and one manifest; no real user or token files."""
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
assert result['frontend'] == os.environ['GITHUB_SHA'] and re.fullmatch(r'[a-f0-9]{40}', result['frontend'])
expected = {'en-390-signup.png', 'es-390-signup.png', 'en-1280-preferences.png', 'es-1280-preferences.png'}
assert len(result['screenshots']) == 4 and {row['file'] for row in result['screenshots']} == expected
metadata = {row['file']: row for row in result['screenshots']}
expected.add('review.json')
assert {path.name for path in root.iterdir()} == expected
files = []
for name in sorted(expected):
    path = root / name
    info = path.lstat()
    assert stat.S_ISREG(info.st_mode) and not path.is_symlink() and info.st_nlink == 1 and info.st_uid == os.getuid()
    assert 0 < info.st_size <= 4 * 1024 * 1024
    raw = path.read_bytes()
    if name.endswith('.png'):
        assert raw.startswith(b'\x89PNG\r\n\x1a\n') and raw[12:16] == b'IHDR'
        width, height = struct.unpack('>II', raw[16:24])
        assert 0 < width <= 1280 and 0 < height <= 1400 and width * height <= 2000000
        assert (width, height, info.st_size) == (metadata[name]['width'], metadata[name]['height'], metadata[name]['bytes'])
    files.append((name, len(raw), hashlib.sha256(raw).hexdigest()))
assert sum(row[1] for row in files) <= 8 * 1024 * 1024
print('NEWSLETTER_UI_SYNTHETIC_ARTIFACTS ' + json.dumps({'files': 5, 'screenshots': 4, 'bytes': sum(row[1] for row in files), 'manifest_sha256': hashlib.sha256(json.dumps(files, separators=(',', ':')).encode()).hexdigest(), 'review_json_sha256': hashlib.sha256(review.read_bytes()).hexdigest(), 'synthetic_fixture_only': True, 'visual_review_pending': True, 'visual_sample_scope': result['visual_sample_scope'], 'retention_days': 1}, separators=(',', ':')))
