"""Prepare one accepted browser package for hosted synthetic-only use."""
import base64, hashlib, io, json, os, sys, tarfile, urllib.request
from pathlib import Path, PurePosixPath
target=Path(sys.argv[1])
assert len(sys.argv)==2 and target.is_dir() and target.resolve()==target and not target.is_symlink()
url='https://registry.npmjs.org/playwright-core/-/playwright-core-1.64.1.tgz'
with urllib.request.urlopen(url,timeout=30) as response:
    assert response.geturl()==url
    raw=response.read(25*1024*1024+1)
assert 0<len(raw)<=25*1024*1024
assert base64.b64encode(hashlib.sha512(raw).digest()).decode()=='BC4s8y6SEVA6Q1rSxZTto8hI1KUI3xXlHGZgvGqP4IqPdI/a6FX9H29IDNz7vKo9l21b6LfYosScPL6M3xxyDQ=='
directory=target/'node_modules/playwright-core'
directory.mkdir(parents=True)
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as archive:
    members=archive.getmembers(); seen=set()
    assert len(members)<=6000 and sum(m.size for m in members)<=90*1024*1024
    for member in members:
        parts=PurePosixPath(member.name).parts
        assert parts and parts[0]=='package' and '..' not in parts and (member.isdir() or member.isfile())
        assert member.name not in seen
        seen.add(member.name); path=directory.joinpath(*parts[1:])
        if member.isdir():path.mkdir(parents=True,exist_ok=True)
        else:
            path.parent.mkdir(parents=True,exist_ok=True)
            with path.open('xb') as stream:stream.write(archive.extractfile(member).read())
assert json.loads((directory/'package.json').read_bytes())['version']=='1.64.1'
print('PROFESSIONAL_DIRECTORY_REPAIR_BROWSER_PACKAGE_PIN_PASS version=1.64.1')
