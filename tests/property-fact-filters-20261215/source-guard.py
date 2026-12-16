"""Compare the exact checked-out public Git commit and tracked source bytes."""
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import sys
mode, source, copy, manifest, commit = sys.argv[1:]
source, copy, manifest = map(Path, (source, copy, manifest))
assert mode in ('baseline','host','copy') and re.fullmatch(r'[a-f0-9]{40}',commit)
assert source.is_absolute() and source.resolve(strict=True)==source and not source.is_symlink()
def git(*args): return subprocess.check_output(['git','-C',str(source),*args],timeout=20)
def digest(root, names):
 result={}
 for name in names:
  parts=PurePosixPath(name).parts
  assert parts and not name.startswith('/') and all(part not in ('..','.') for part in parts)
  path=root.joinpath(*parts); info=path.lstat()
  assert stat.S_ISREG(info.st_mode) and not path.is_symlink() and info.st_size<=25*1024*1024
  assert path.resolve(strict=True).is_relative_to(root)
  result[name]=hashlib.sha256(path.read_bytes()).hexdigest()
 assert len(result)<=10000
 return result
if mode in ('baseline','host'):
 assert git('rev-parse','HEAD').decode().strip()==commit
 assert not git('status','--porcelain','--untracked-files=no')
 tree=git('ls-tree','-rz','--full-tree',commit).split(b'\0')
 names=[]
 for row in filter(None,tree):
  metadata,name=row.split(b'\t',1)
  permissions,kind,blob=metadata.split()
  assert permissions in (b'100644',b'100755') and kind==b'blob'
  names.append(name.decode('utf-8'))
 observed=digest(source,names)
 if mode=='baseline':
  assert not manifest.exists()
  with manifest.open('x',encoding='utf-8') as stream: json.dump({'commit':commit,'files':observed},stream,sort_keys=True,separators=(',',':'))
  os.chmod(manifest,0o600)
 else:
  expected=json.loads(manifest.read_bytes()); assert expected=={'commit':commit,'files':observed}
else:
 assert copy.is_absolute() and copy.resolve(strict=True)==copy and not copy.is_symlink()
 expected=json.loads(manifest.read_bytes()); assert expected['commit']==commit
 assert digest(copy,expected['files'])==expected['files']
print('PROPERTY_FACTS_SOURCE '+json.dumps({'mode':mode,'commit':commit,'tracked_bytes_exact':True},separators=(',',':')))
