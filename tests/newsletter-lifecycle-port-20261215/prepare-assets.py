"""Fetch one exact public package for isolated browser-only synthetic evidence."""
import base64
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import sys
import tarfile
import urllib.request

source, target = map(Path, sys.argv[1:3])
nonce, commit = sys.argv[3:5]
assert len(sys.argv) == 5 and re.fullmatch(r'[a-f0-9]{32}', nonce) and re.fullmatch(r'[a-f0-9]{40}', commit)
assert target.is_dir() and target.resolve() == target and not target.is_symlink()
for name, version, digest in (
    ('playwright-core', '1.64.1', 'BC4s8y6SEVA6Q1rSxZTto8hI1KUI3xXlHGZgvGqP4IqPdI/a6FX9H29IDNz7vKo9l21b6LfYosScPL6M3xxyDQ=='),
):
    url = f'https://registry.npmjs.org/{name}/-/{name}-{version}.tgz'
    with urllib.request.urlopen(url, timeout=30) as response:
        assert response.geturl() == url
        raw = response.read(25 * 1024 * 1024 + 1)
    assert 0 < len(raw) <= 25 * 1024 * 1024
    assert base64.b64encode(hashlib.sha512(raw).digest()).decode() == digest
    directory = target / 'node_modules' / name
    directory.mkdir(parents=True)
    with tarfile.open(fileobj=io.BytesIO(raw), mode='r:gz') as archive:
        members = archive.getmembers()
        assert len(members) <= 6000 and sum(member.size for member in members) <= 90 * 1024 * 1024
        seen = set()
        for member in members:
            parts = PurePosixPath(member.name).parts
            assert parts and parts[0] == 'package' and '..' not in parts and (member.isdir() or member.isfile())
            assert member.name not in seen
            seen.add(member.name)
            path = directory.joinpath(*parts[1:])
            if member.isdir():
                path.mkdir(parents=True, exist_ok=True)
            else:
                path.parent.mkdir(parents=True, exist_ok=True)
                with path.open('xb') as stream:
                    stream.write(archive.extractfile(member).read())
    assert json.loads((directory / 'package.json').read_bytes())['version'] == version
canonical_hashes={'en':'4bcab133f682f711095e919f24ee36a2c1d1951a74b5d81731959f2f0fc0c566','es':'ab9f6be65e613856dafe6c2728aee0b20ad7639331cd377b482621f804f56e2b'}
api=(source/'apps/landing/src/api/newsletter.ts').read_text(encoding='utf-8')
for locale in ('en', 'es'):
    copy = {'landing': {name: json.loads((source / f'apps/landing/src/locales/{locale}/{name}.json').read_bytes())
        for name in ('blog', 'contact', 'tracking', 'common', 'public_assistant')}}
    consent=copy['landing']['blog']['newsletter']['consent']
    assert hashlib.sha256(consent.encode()).hexdigest()==canonical_hashes[locale] and f"{locale}: '{consent}'" in api
    (target / f'{locale}.json').write_text(json.dumps(copy, ensure_ascii=False), encoding='utf-8')
# Classify only finite, source-declared image paths; every request is still aborted.
images=set()
for name in ('views/Blog.tsx','views/Contact.tsx','data/blogData.ts','data/blogData.es.ts','components/Footer.tsx','components/Navbar.tsx'):
    for url in re.findall(r'https://images\.unsplash\.com/[^\s\"\'<>`]+', (source/'apps/landing/src'/name).read_text(encoding='utf-8')):
        from urllib.parse import urlsplit
        images.add(urlsplit(url).path)
assert len(images)<=100
(target/'image-paths.json').write_text(json.dumps(sorted(images)),encoding='utf-8')
(target / 'owned.json').write_text(json.dumps({'scope': 'owned-newsletter-lifecycle-port-20261215', 'nonce': nonce,
    'frontend': commit}, separators=(',', ':')), encoding='utf-8')
os.chmod(target / 'owned.json', 0o600)
