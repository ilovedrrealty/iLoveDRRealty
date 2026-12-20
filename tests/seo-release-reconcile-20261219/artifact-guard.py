"""Allow exactly eight original bounded PNGs and their finite review receipt."""
import hashlib,json,re,stat,struct,sys,zlib
from pathlib import Path
root=Path(sys.argv[1]);assert len(sys.argv)==2 and root.resolve(strict=True)==root and not root.is_symlink()
pairs={(locale,width,view) for locale in ('en','es') for width in (390,1280) for view in ('map','guide')}
names={f'{locale}-{width}-{view}.png' for locale,width,view in pairs}
assert {p.name for p in root.iterdir()}==names|{'review.json'}
for file in root.iterdir():assert file.is_file() and not file.is_symlink() and file.stat().st_nlink==1 and file.stat().st_size<4*1024*1024
review=json.loads((root/'review.json').read_bytes());assert review['status']=='PASS' and review['visual_review_pending'] is True and len(review['screenshots'])==8
assert re.fullmatch(r'[a-f0-9]{40}',review['frontend'])
for row in review['screenshots']:
 assert (row['locale'],row['width'],row['view']) in pairs
 name=f"{row['locale']}-{row['width']}-{row['view']}.png";assert row['name']==name
 raw=(root/name).read_bytes();assert 8000<len(raw)<4*1024*1024 and raw[:8]==b'\x89PNG\r\n\x1a\n'
 offset=8;dimensions=None;ended=False
 while offset<len(raw):
  size=struct.unpack('>I',raw[offset:offset+4])[0];kind=raw[offset+4:offset+8];data=raw[offset+8:offset+8+size];crc=raw[offset+8+size:offset+12+size]
  assert size<=4*1024*1024 and len(data)==size and len(crc)==4 and zlib.crc32(kind+data)==struct.unpack('>I',crc)[0]
  if kind==b'IHDR':assert dimensions is None and offset==8 and size==13;dimensions=struct.unpack('>II',data[:8])
  if kind==b'IEND':assert size==0;ended=True
  offset+=12+size
  if ended:break
 assert ended and offset==len(raw) and dimensions==(row['png_width'],row['png_height'])
 assert 0<dimensions[0]<=row['width'] and 0<dimensions[1]<=4000 and row['bytes']==len(raw) and row['sha256']==hashlib.sha256(raw).hexdigest()
print('RECONCILE_ARTIFACTS '+json.dumps({'png':8,'json':1,'exact_allowlist':True,'visual_review_pending':True},separators=(',',':')))
