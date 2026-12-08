"""Exercise real CLI TTY consent against a local HTTP capture server; no external calls."""
import http.server
import json
import os
import pathlib
import pty
import select
import subprocess
import tempfile
import threading
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
requests = []


class Capture(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        payload = json.loads(self.rfile.read(int(self.headers['content-length'])))
        requests.append(payload)
        self.send_response(201)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps({'url': f'http://127.0.0.1:{self.server.server_port}/u/abcdefghij', 'deleteToken': 'a' * 64}).encode())

    def log_message(self, *_):
        pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Capture)
threading.Thread(target=server.serve_forever, daemon=True).start()
env = dict(os.environ, AGENTWRAPPED_URL=f'http://127.0.0.1:{server.server_port}')
command = ['node', str(ROOT / 'dist/cli.js'), '--no-open', '--import', str(ROOT / 'test/fixtures/demo.json')]


def run_tty(answer):
    master, slave = pty.openpty()
    with tempfile.TemporaryDirectory() as cwd:
        child = subprocess.Popen(command, stdin=slave, stdout=slave, stderr=slave, env=env, cwd=cwd, start_new_session=True)
        os.close(slave)
        output = b''
        answered = False
        deadline = time.monotonic() + 30
        while child.poll() is None and time.monotonic() < deadline:
            ready, _, _ = select.select([master], [], [], 0.1)
            if not ready:
                continue
            try:
                output += os.read(master, 65536)
            except OSError:
                break
            if b'Type yes to confirm:' in output and not answered:
                os.write(master, answer.encode() + b'\n')
                answered = True
        child.wait(timeout=5)
        os.close(master)
        assert child.returncode == 0, output.decode(errors='replace')[-2000:]
        assert answered, 'No consent prompt was shown'
        assert b'Exact stats JSON that would be sent' in output
        return output.decode(errors='replace')


assert 'Not published' in run_tty('')
assert not requests, 'Enter sent a request'
assert 'Not published' in run_tty('y')
assert not requests, 'Single-letter y must not bypass the hard yes rule'
run_tty('yes')
assert len(requests) == 1
payload = requests[0]
assert set(payload) == {'stats', 'cardPng', 'squarePng', 'storyPng'}
serialized = json.dumps(payload['stats'])


def object_keys(value):
    if isinstance(value, dict):
        for key, child in value.items():
            yield key
            yield from object_keys(child)
    elif isinstance(value, list):
        for child in value:
            yield from object_keys(child)


for forbidden_key in ['topicHint', 'cwd', 'events', 'start', 'end', 'models']:
    assert forbidden_key not in set(object_keys(payload['stats'])), forbidden_key
for forbidden in ['private-', 'fictional', 'import-', '/fake/']:
    assert forbidden not in serialized, forbidden
assert 'topProjects' not in payload['stats']
with tempfile.TemporaryDirectory() as cwd:
    piped = subprocess.run(command + ['--publish'], input='yes\n', text=True, capture_output=True, env=env, cwd=cwd, timeout=30)
    assert piped.returncode == 0
    assert 'non-interactive runs never publish' in piped.stdout
assert len(requests) == 1, 'Piped input sent a request'
server.shutdown()
print('PASS: Enter and y decline; typed yes sends one stats+three-PNG payload; piped yes never publishes.')
