"""Native status and finite Contact evidence from isolated synthetic inputs only."""
import json
import os
from pathlib import Path
import re
import sys

phase, log, state, native, uid, network = sys.argv[1:7]
assert len(sys.argv) == 7 and phase in ('install', 'focused', 'landing-tsc', 'landing-build-off', 'browser', 'fixture')
raw = Path(log).read_bytes()

def validate():
    assert len(raw) <= 4 * 1024 * 1024
    text = raw.decode('utf-8', errors='strict')
    assert native == '0'
    value = json.loads(Path(state).read_bytes())
    assert value['state']['ExitCode'] == 0 and not value['state']['Running'] and not value['state']['OOMKilled'] and not value['state']['Error']
    assert value['read_only'] is True and value['swap'] == value['memory'] and value['network'] == network and value['user'] == uid
    assert value['cap_drop'] == ['ALL'] and 'no-new-privileges:true' in value['security'] and value['pids'] == 256 and value['nano_cpus'] == 2000000000
    memory = 2 * 1024**3 if phase == 'browser' else 192 * 1024**2 if phase == 'fixture' else 8 * 1024**3
    assert value['memory'] == memory
    assert not any(token in text for token in ('CONTACT_ACTIONS_UI_BROWSER_FAILURE', 'CONTACT_ACTIONS_UI_FIXTURE_FAILURE'))
    if phase == 'focused':
        assert re.findall(r'^# tests ([0-9]+)$', text, re.M) == re.findall(r'^# pass ([0-9]+)$', text, re.M) == ['5']
        assert '# fail 0' in text and '# skipped 0' in text and '# cancelled 0' in text
    elif phase == 'browser':
        rows = [line.removeprefix('CONTACT_ACTIONS_UI_BROWSER_RESULT ') for line in text.splitlines() if line.startswith('CONTACT_ACTIONS_UI_BROWSER_RESULT ')]
        assert len(rows) == 1
        result = json.loads(rows[0])
        assert result['status'] == 'PASS' and result['frontend'] == os.environ['GITHUB_SHA'] and result['locales'] == 2
        pairs = {(locale, width) for locale in ('en', 'es') for width in (390, 1280)}
        assert len(result['journeys']) == 4 and {(r['locale'], r['width']) for r in result['journeys']} == pairs
        for row in result['journeys']:
            assert len(row['checks']) == 8 and len(set(row['checks'])) == 8
            assert row['keyboard_focus_checks'] == 5 and row['action_links'] == 3
            assert row['draft_preserved'] is True and row['consent_unchanged'] is True and row['old_overrides_applied_and_ignored'] is True
            assert row['external_links_activated'] == row['form_submissions'] == 0
        assert len(result['geometries']) == 12
        assert {(r['locale'], r['width'], r['action']) for r in result['geometries']} == {(locale, width, action) for locale, width in pairs for action in ('whatsapp', 'call', 'directions')}
        for row in result['geometries']:
            assert row['left'] >= -1 and row['right'] <= row['width'] + 1 and row['height'] >= 44 and row['scroll'] <= row['width'] + 1
        assert result['contexts'] == result['closed_contexts'] == 4
        assert set(result['screenshots']) == {f'{locale}-{width}-contact.png' for locale, width in pairs} and len(result['screenshots']) == 4
        assert all(result[key] == 0 for key in ('unexpected_requests', 'external_writes', 'unexpected_owned_writes', 'page_errors', 'external_navigations', 'form_submissions', 'fixture_writes', 'real_provider_calls'))
        assert result['native_backend_connected'] is False and result['visual_review_pending'] is True
    elif phase == 'fixture':
        rows = [line.removeprefix('CONTACT_ACTIONS_UI_FIXTURE_RESULT ') for line in text.splitlines() if line.startswith('CONTACT_ACTIONS_UI_FIXTURE_RESULT ')]
        assert len(rows) == 1
        result = json.loads(rows[0])
        assert result['status'] == 'PASS' and result['refused'] == result['malformed'] == result['unexpected_writes'] == 0
        assert result['real_backend'] is False and result['real_provider'] is False and result['settings_reads'] >= 4
    elif phase == 'landing-build-off':
        assert not any(token in text for token in ('error TS', 'Build failed', 'Failed to compile'))
    print('CONTACT_ACTIONS_UI_PROCESS ' + json.dumps({'phase': phase, 'native_exit': 0, 'stopped': True, 'oom': False, 'network': network, 'memory': value['memory'], 'finite_result_accepted': True}, separators=(',', ':')))

def failure(error):
    if phase == 'install':
        print('CONTACT_ACTIONS_UI_ISOLATED_FAILURE ' + json.dumps({'phase': phase, 'native_exit': native, 'error_type': type(error).__name__, 'install_log_private': True}, separators=(',', ':')))
        return
    clean = re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', raw.decode('utf-8', errors='replace'))
    clean = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]', '', clean)
    header = 'CONTACT_ACTIONS_UI_ISOLATED_FAILURE ' + json.dumps({'phase': phase, 'native_exit': native, 'error_type': type(error).__name__, 'source': 'isolated_public_source_and_synthetic_fixtures_only'}, separators=(',', ':')) + '\n'
    footer = 'CONTACT_ACTIONS_UI_ISOLATED_ERROR_END max_emitted_bytes=131072\n'
    budget = 128 * 1024 - len(header.encode()) - len(footer.encode())
    lines = []
    for line in reversed(clean.splitlines()):
        encoded = ('CONTACT_ACTIONS_UI_ISOLATED_ERROR ' + line + '\n').encode()
        if len(encoded) > budget:
            break
        lines.append(encoded.decode())
        budget -= len(encoded)
    output = header + ''.join(reversed(lines)) + footer
    assert len(output.encode()) <= 128 * 1024
    print(output, end='', flush=True)

try:
    validate()
except BaseException as error:
    failure(error)
    raise SystemExit(1)
