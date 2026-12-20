"""Four synthetic control crops and one receipt; no real data or build output."""
import hashlib
import json
import os
from pathlib import Path
import stat
import struct
import sys

root = Path(sys.argv[1])
assert len(sys.argv) == 2 and root.is_absolute() and root.resolve(strict=True) == root and not root.is_symlink()
pairs = {(locale, width) for locale in ('en', 'es') for width in (390, 1280)}
names = {f'{locale}-{width}-controls.png' for locale, width in pairs}
assert {p.name for p in root.iterdir()} == names | {'review.json'}
files = {}
for name in sorted(names | {'review.json'}):
    path = root / name
    info = path.lstat()
    assert stat.S_ISREG(info.st_mode) and not path.is_symlink() and info.st_nlink == 1 and info.st_uid == os.getuid()
    assert 0 < info.st_size <= (32768 if name == 'review.json' else 2 * 1024 * 1024)
    files[name] = path.read_bytes()
assert sum(map(len, files.values())) <= 8 * 1024 * 1024
result = json.loads(files['review.json'])
assert result['status'] == 'PASS' and result['visual_review_pending'] is True
assert result['frontend'] == os.environ['GITHUB_SHA']
assert result['contexts'] == result['closed_contexts'] == 4 and len(result['journeys']) == len(result['geometries']) == 4
assert result['native_backend_connected'] is False
assert all(result[key] == 0 for key in ('unexpected_requests', 'external_writes', 'owned_writes', 'page_errors', 'external_navigations', 'real_provider_calls'))
assert len(result['screenshots']) == 4 and {row['name'] for row in result['screenshots']} == names
assert {(row['locale'], row['viewport_width']) for row in result['screenshots']} == pairs
for row in result['screenshots']:
    png = files[row['name']]
    assert png[:8] == b'\x89PNG\r\n\x1a\n' and len(png) > 8000
    width, height = struct.unpack('>II', png[16:24])
    assert width == row['width'] and height == row['height'] and 0 < width <= row['viewport_width'] and 0 < height <= 2000
    assert len(png) == row['bytes'] and hashlib.sha256(png).hexdigest() == row['sha256']
manifest = [(name, len(raw), hashlib.sha256(raw).hexdigest()) for name, raw in sorted(files.items())]
print('PROPERTY_FACTS_SYNTHETIC_ARTIFACTS ' + json.dumps({
    'files': 5, 'screenshots': 4, 'bytes': sum(map(len, files.values())),
    'manifest_sha256': hashlib.sha256(json.dumps(manifest, separators=(',', ':')).encode()).hexdigest(),
    'review_json_sha256': hashlib.sha256(files['review.json']).hexdigest(),
    'synthetic_fixture_only': True, 'visual_review_pending': True, 'retention_days': 1,
}, separators=(',', ':')))
