"""Finite synthetic assistant screenshots; the manifest hash is not review.json's byte hash."""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
root=Path(sys.argv[1]); assert len(sys.argv)==2 and root.is_absolute() and root.resolve(strict=True)==root and not root.is_symlink()
review=root/'review.json'; assert review.stat().st_size<=32768
result=json.loads(review.read_bytes()); assert result['status']=='PASS' and result['visual_review_pending'] is True
expected={f'{locale}-{width}-{view}.png' for locale in ('en','es') for width in (390,1280) for view in ('answer','uncertain')}
assert set(result['screenshots'])==expected and len(result['screenshots'])==8
expected.add('review.json');assert {p.name for p in root.iterdir()}==expected
files=[]
for name in sorted(expected):
 path=root/name;info=path.lstat();assert stat.S_ISREG(info.st_mode) and not path.is_symlink() and info.st_nlink==1 and info.st_uid==os.getuid()
 assert 0<info.st_size<=4*1024*1024
 raw=path.read_bytes()
 if name.endswith('.png'): assert raw.startswith(b'\x89PNG\r\n\x1a\n')
 else:assert name=='review.json'
 files.append((name,len(raw),hashlib.sha256(raw).hexdigest()))
assert sum(row[1] for row in files)<=12*1024*1024
print('ASSISTANT_UI_SYNTHETIC_ARTIFACTS '+json.dumps({'files':9,'screenshots':8,'bytes':sum(row[1] for row in files),'manifest_sha256':hashlib.sha256(json.dumps(files,separators=(',',':')).encode()).hexdigest(),'review_json_sha256':hashlib.sha256(review.read_bytes()).hexdigest(),'synthetic_fixture_only':True,'visual_review_pending':True,'retention_days':1},separators=(',',':')))
