"""Allow only finite synthetic downloads, every rendered page, and the fixed review manifest."""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
root=Path(sys.argv[1]); assert len(sys.argv)==2 and root.is_absolute() and root.resolve(strict=True)==root and not root.is_symlink()
review=root/'review.json'; assert review.stat().st_size<=65536
result=json.loads(review.read_bytes()); assert result['status']=='PASS' and result['visual_review_pending'] is True
assert len(result['pdfs'])==12 and len(result['fault_pdfs'])==4
expected={'review.json'}
for row in result['pdfs']+result['fault_pdfs']:
 assert re.fullmatch(r'(en|es)-(listing|partial|complete|fault-cors|fault-oversize)-(basic|detailed)',row['preview_base'])
 assert type(row['pages']) is int and 1<=row['pages']<=12 and row['saved_page_previews']==row['pages'] and row['human_visual_review_pending'] is True
 if row['retained_for_review']:
  assert row['name']==row['preview_base']+'.pdf'; expected.add(row['name'])
 for page in range(1,row['pages']+1): expected.add(row['preview_base']+f'-page-{page:02d}.png')
assert {path.name for path in root.iterdir()}==expected
files=[]
for name in sorted(expected):
 path=root/name; value=path.lstat()
 assert stat.S_ISREG(value.st_mode) and not path.is_symlink() and value.st_nlink==1 and value.st_uid==os.getuid()
 assert 0<value.st_size<=5*1024*1024
 raw=path.read_bytes()
 if path.suffix=='.pdf': assert raw.startswith(b'%PDF-1.')
 elif path.suffix=='.png': assert raw.startswith(b'\x89PNG\r\n\x1a\n')
 else: assert name=='review.json'
 files.append((name,len(raw),hashlib.sha256(raw).hexdigest()))
assert 29<=len(files)<=205 and sum(row[1] for row in files)<=20*1024*1024
print('CUSTOMER_SYNTHETIC_ARTIFACTS '+json.dumps({'files':len(files),'pdfs':12,'fault_pdf_previews':4,'pages':len(files)-13,'bytes':sum(row[1] for row in files),'manifest_sha256':hashlib.sha256(json.dumps(files,separators=(',',':')).encode()).hexdigest(),'synthetic_fixture_only':True,'visual_review_pending':True,'retention_days':1},separators=(',',':')))
