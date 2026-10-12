"""Verify PLY counts and refreshing an export at an already-cached URL."""
import re
import struct
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PLY_PATH = '/assets/pointclouds/dancing_house.ply'
CAMERA_PATH = '/assets/pointclouds/dancing_house.json'
current_ply = (ROOT / PLY_PATH.lstrip('/')).read_bytes()
header, _ = current_ply.split(b'end_header\n', 1)
count = int(re.search(rb'element vertex (\d+)', header)[1])
old_header = re.sub(rb'element vertex \d+', b'element vertex 300000', header)
old_ply = old_header + b'end_header\n' + struct.pack('<fffBBB', 0, 0, 0, 0, 0, 0) * 300000
current_cameras = (ROOT / CAMERA_PATH.lstrip('/')).read_bytes()
updated = False
asset_requests = []


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path not in (PLY_PATH, CAMERA_PATH):
            return super().do_GET()
        etag = '"updated"' if updated else '"old"'
        asset_requests.append((path, etag))
        if self.headers.get('If-None-Match') == etag:
            self.send_response(304)
            self.send_header('ETag', etag)
            self.end_headers()
            return
        body = (current_ply if updated else old_ply) if path == PLY_PATH else (
            current_cameras if updated else b'{"version":1,"cameras":[]}'
        )
        self.send_response(200)
        self.send_header('Cache-Control', 'public, max-age=3600')
        self.send_header('ETag', etag)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        page = browser.new_page(locale='en-US')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto('http://127.0.0.1:{}'.format(server.server_port), wait_until='domcontentloaded')
        expect(page.locator('#viewer-message')).to_be_hidden(timeout=30000)
        # Cache the old exports with a full hour of freshness remaining.
        page.evaluate('''async paths => {
            for (const path of paths) await (await fetch(path)).arrayBuffer();
        }''', [PLY_PATH, CAMERA_PATH])
        updated = True
        page.locator('#scene-tabs button[data-scene="dancing_house"]').click()
        expect(page.locator('#point-count')).to_have_text('{:,} points'.format(count), timeout=30000)
        expect(page.locator('#scene-title')).to_have_text('Dancing House')
        expect(page.locator('#camera-status')).to_contain_text('camera cones loaded.', timeout=30000)
        for path in (PLY_PATH, CAMERA_PATH):
            assert (path, '"updated"') in asset_requests, asset_requests
        assert not errors, errors
        print('PLY checks passed: stale 300,000-point export replaced with {:,} points; camera JSON refreshed.'.format(count))
        browser.close()
finally:
    server.shutdown()
    server.server_close()
