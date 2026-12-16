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
# Bound to the author's final source freeze before Root can run this lane.
PRODUCT_PINS = {'apps/landing/src/components/SearchAreaOverviewMap.tsx': {'git_blob': 'd2d1c8d08c9b06a866681f38920ff2eb4ffff491', 'sha256_git_bytes': 'de9147565b326eba8d6da06806663452db75d9322fb9011a17abd08ddd495ce3'}, 'apps/landing/src/components/SearchInventoryMap.tsx': {'git_blob': 'de2fedfc3c83d425bcfbd170bfaadcee62068eb2', 'sha256_git_bytes': '403c61a330d5b4e3a8daa271b746002aca882551c12fc63f09a09ce5c9c29154'}, 'apps/landing/src/components/SearchMapSidebar.tsx': {'git_blob': '16f636512292ecd7fc0007d99b30676e85cd7008', 'sha256_git_bytes': 'ea17e13441f6fb5d97fe91d38be50e60f1bcfa1f4e321f3a73fe0cc1f740b606'}, 'apps/landing/src/data/searchAreaOverview.ts': {'git_blob': '6d61796a1d9bb80f8fb22870921b142b857062a0', 'sha256_git_bytes': '40c807661ea52389a870eaafecc03b675ab6b6eb9cf326bcce9c95c777e05398'}, 'apps/landing/src/data/natural-earth-countries-110m-v5.1.2.json': {'git_blob': 'aba2ad79b1c8336262505a5fae73e7371d021433', 'sha256_git_bytes': '0e63cc1512ccfd5a6b9febe578abff1588e74fdb2cc735c31c2f8fd3ad93bfa5'}, 'apps/landing/src/locales/en/search.json': {'git_blob': 'd80e066e85d83cbfd91990b7e97765f4657b0a3d', 'sha256_git_bytes': '273c2cb0e784c32887a8cc6fa611570580515e9f4ec36d0a0c3c258fd6cbdadf'}, 'apps/landing/src/locales/es/search.json': {'git_blob': 'fff0bff45f18ef070bd8b55142ff2a78867933df', 'sha256_git_bytes': 'fe5dcf0648f3cdfeb897cc53d779643b70a71814b02766847cf6e23453ad1706'}, 'tests/search-area-overview.test.cjs': {'git_blob': '9734379f67b21aba7980bcc69abf6fa7710a374a', 'sha256_git_bytes': '0e8995a06186601f8cae8aa6e89ae2501c45ca38f7676ad349bdd1a320aee342'}}
assert PRODUCT_PINS, 'Product pins must be frozen before hosted execution'
for relative, expected in PRODUCT_PINS.items():
    parts = PurePosixPath(relative).parts
    assert parts and not relative.startswith('/') and all(part not in ('..', '.') for part in parts)
    path = source.joinpath(*parts)
    assert path.is_file() and not path.is_symlink() and path.resolve().is_relative_to(source)
    raw = path.read_bytes()
    assert 0 < len(raw) <= 4 * 1024 * 1024
    assert hashlib.sha256(raw).hexdigest() == expected['sha256_git_bytes']
    assert hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest() == expected['git_blob']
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
for locale in ('en', 'es'):
    copy = {'landing': {name: json.loads((source / f'apps/landing/src/locales/{locale}/{name}.json').read_bytes())
        for name in ('search', 'tracking', 'lead_capture')}}
    (target / f'{locale}.json').write_text(json.dumps(copy, ensure_ascii=False), encoding='utf-8')
(target / 'owned.json').write_text(json.dumps({'scope': 'owned-public-map-resilience-20261216', 'nonce': nonce,
    'frontend': commit}, separators=(',', ':')), encoding='utf-8')
os.chmod(target / 'owned.json', 0o600)
