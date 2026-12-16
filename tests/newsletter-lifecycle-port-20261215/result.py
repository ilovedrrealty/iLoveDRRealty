"""Require native exits and exact finite evidence; synthetic failures remain bounded."""
import json
import os
from pathlib import Path
import re
import sys

phase, log, state, native, uid, network = sys.argv[1:7]
assert len(sys.argv) == 7 and phase in ('install', 'focused', 'landing-tsc', 'landing-build-off', 'landing-build-on', 'browser', 'fixture')
raw = Path(log).read_bytes()


def validate():
    assert len(raw) <= 4 * 1024 * 1024
    text = raw.decode('utf-8', errors='strict')
    assert native == '0'
    value = json.loads(Path(state).read_bytes())
    assert value['state']['ExitCode'] == 0 and not value['state']['Running'] and not value['state']['OOMKilled'] and not value['state']['Error']
    assert value['read_only'] is True and value['swap'] == value['memory'] and value['network'] == network and value['user'] == uid
    assert value['cap_drop'] == ['ALL'] and 'no-new-privileges:true' in value['security'] and value['pids'] == 256 and value['nano_cpus'] == 2000000000
    memory = 2 * 1024 ** 3 if phase == 'browser' else 192 * 1024 ** 2 if phase == 'fixture' else 8 * 1024 ** 3
    assert value['memory'] == memory
    assert 'NEWSLETTER_UI_BROWSER_FAILURE' not in text and 'NEWSLETTER_UI_FIXTURE_FAILURE' not in text
    if phase == 'focused':
        assert re.findall(r'^# tests ([0-9]+)$', text, re.M) == re.findall(r'^# pass ([0-9]+)$', text, re.M) == ['26']
        for field in ('fail', 'skipped', 'cancelled', 'todo'):
            assert re.findall(r'^# ' + field + r' ([0-9]+)$', text, re.M) == ['0']
    elif phase in ('browser', 'fixture'):
        prefix = 'NEWSLETTER_UI_' + ('BROWSER' if phase == 'browser' else 'FIXTURE') + '_RESULT '
        rows = [line.removeprefix(prefix) for line in text.splitlines() if line.startswith(prefix)]
        assert len(rows) == 1
        result = json.loads(rows[0])
        assert result['status'] == 'PASS' and re.fullmatch(r'[a-f0-9]{40}', result['frontend']) and result['frontend'] == os.environ['GITHUB_SHA']
        if phase == 'fixture':
            assert result['refused'] == result['malformed'] == result['unexpected_writes'] == 0
            assert result['real_backend'] is False and result['real_provider'] is False
            assert result['calls'] == {'subscribe': 8, 'confirm': 20, 'unsubscribe': 8} and result['records'] == 4
            assert len(result['subscribe_digests']) == len(result['subscribe_locales']) == 8
            for index in range(0, 8, 2):
                assert re.fullmatch(r'[a-f0-9]{64}', result['subscribe_digests'][index])
                assert result['subscribe_digests'][index] == result['subscribe_digests'][index + 1]
            assert result['subscribe_locales'] == ['en'] * 4 + ['es'] * 4
        else:
            pairs = {(locale, width) for locale in ('en', 'es') for width in (390, 1280)}
            kinds = ('signup_initial', 'signup_unknown', 'signup_recorded', 'preferences_unknown', 'preferences_stop')
            assert result['locales'] == 2 and len(result['journeys']) == 4 and len(result['geometries']) == 20
            assert {(row['locale'], row['width']) for row in result['journeys']} == pairs
            assert {(row['locale'], row['width'], row['kind']) for row in result['geometries']} == {(locale, width, kind) for locale, width in pairs for kind in kinds}
            for row in result['journeys']:
                assert len(row['checks']) == len(set(row['checks'])) == 15
                assert (row['subscribe_calls'], row['confirm_calls'], row['unsubscribe_calls']) == (2, 5, 2)
                assert row['contact_form_submissions'] == row['private_optional_provider_attempts'] == 0
                assert row['canonical_override_isolation'] is True and row['original_attempt_retained'] is True
            for row in result['geometries']:
                assert row['left'] >= -1 and row['right'] <= row['width'] + 1 and row['scroll'] <= row['width'] + 1
                assert 0 < row['height'] <= 1400 and row['control_height'] >= 44
            assert result['contexts'] == result['closed_contexts'] == 4 and result['pages'] == result['closed_pages'] == 8
            assert len(result['screenshots']) == 4
            assert {row['file'] for row in result['screenshots']} == {'en-390-signup.png', 'es-390-signup.png', 'en-1280-preferences.png', 'es-1280-preferences.png'}
            for key in ('unexpected_requests', 'external_writes', 'unexpected_owned_writes', 'page_errors', 'external_navigations', 'private_external_attempts', 'private_api_reads', 'real_provider_calls'):
                assert result[key] == 0
            assert result['blocked_exact_tidio_reads'] >= 4 and result['native_backend_connected'] is False and result['visual_review_pending'] is True
            assert result['synthetic_api_calls'] == {'subscribe': 8, 'confirm': 20, 'unsubscribe': 8} and result['synthetic_records'] == 4
    elif phase in ('landing-build-off', 'landing-build-on'):
        assert not any(token in text for token in ('error TS', 'Build failed', 'Failed to compile'))
    print('NEWSLETTER_UI_PROCESS ' + json.dumps({'phase': phase, 'native_exit': 0, 'stopped': True, 'oom': False, 'network': network, 'memory': value['memory'], 'finite_result_accepted': True}, separators=(',', ':')))


def failure(error):
    if phase == 'install':
        print('NEWSLETTER_UI_ISOLATED_FAILURE ' + json.dumps({'phase': phase, 'native_exit': native, 'error_type': type(error).__name__, 'install_log_private': True}, separators=(',', ':')))
        return
    clean = re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', raw.decode('utf-8', errors='replace'))
    clean = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]', '', clean)
    header = 'NEWSLETTER_UI_ISOLATED_FAILURE ' + json.dumps({'phase': phase, 'native_exit': native, 'error_type': type(error).__name__, 'source': 'isolated_public_source_and_synthetic_fixtures_only'}, separators=(',', ':')) + '\n'
    footer = 'NEWSLETTER_UI_ISOLATED_ERROR_END max_emitted_bytes=131072\n'
    budget = 128 * 1024 - len(header.encode()) - len(footer.encode())
    lines = []
    for line in reversed(clean.splitlines()):
        encoded = ('NEWSLETTER_UI_ISOLATED_ERROR ' + line + '\n').encode()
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
