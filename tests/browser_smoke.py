"""Run with a local server on :8000 and Playwright + Chromium installed."""
import os
import struct
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE_URL = os.environ.get('SITE_URL', 'http://127.0.0.1:8000')
OUT = Path(os.environ.get('SCREENSHOT_DIR', '/tmp/dgsfm-site-checks'))
OUT.mkdir(parents=True, exist_ok=True)
HEADER = ('ply\nformat {format} 1.0\nelement vertex 3\n'
          'property float x\nproperty float y\nproperty float z\n'
          'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n')
ASCII = (HEADER.format(format='ascii') + '0 0 0 255 0 0\n1 0 0 0 255 0\n0 1 0 0 0 255\n').encode()


def upload(page, name, buffer):
    page.locator('#point-file').set_input_files({'name': name, 'mimeType': 'application/octet-stream', 'buffer': buffer})


with sync_playwright() as p:
    browser = p.chromium.launch(args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1080}, device_scale_factor=1)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE_URL)
    expect(page.locator('#viewer-message')).to_be_hidden(timeout=30000)
    expect(page.locator('#point-count')).to_contain_text('points')
    expect(page.locator('#authors')).to_contain_text('Sithu Aung')
    expect(page.locator('#resource-links a').first).to_have_attribute('href', 'https://arxiv.org/abs/2607.09507')
    page.locator('.paper-figure img').first.scroll_into_view_if_needed()
    page.locator('.paper-figure img').first.evaluate('(img) => img.decode()')
    page.evaluate('window.scrollTo(0, 0)')
    page.screenshot(path=str(OUT / 'desktop.png'), full_page=True)
    page.locator('#reconstructions').scroll_into_view_if_needed()
    page.locator('#viewer-shell').screenshot(path=str(OUT / 'viewer.png'))
    canvas = page.locator('canvas')
    canvas.focus()
    page.keyboard.press('ArrowLeft')
    page.keyboard.press('+')
    page.locator('#rotate').click()
    expect(page.locator('#rotate')).to_have_attribute('aria-pressed', 'true')
    page.locator('#rotate').click()
    page.locator('#point-size').fill('3.5')
    page.locator('#scene-tabs button').nth(1).click()
    expect(page.locator('#scene-title')).to_have_text('Terraces')
    page.locator('#reset').click()

    upload(page, 'ascii.ply', ASCII)
    expect(page.locator('#point-count')).to_have_text('3 points')
    expect(page.locator('#scene-kind')).to_have_text('Local preview')
    for endian, encoding in [('<', 'binary_little_endian'), ('>', 'binary_big_endian')]:
        payload = HEADER.format(format=encoding).encode() + b''.join(struct.pack(endian + 'fffBBB', *v) for v in [(0,0,0,255,0,0), (1,0,0,0,255,0), (0,1,0,0,0,255)])
        upload(page, encoding + '.ply', payload)
        expect(page.locator('#scene-title')).to_have_text(encoding + '.ply')
        expect(page.locator('#viewer-message')).to_be_hidden()
    upload(page, 'broken.ply', b'not a point cloud')
    expect(page.locator('#viewer-message')).to_contain_text('valid PLY')
    page.locator('#scene-tabs button').first.click()
    expect(page.locator('#viewer-message')).to_be_hidden()
    expect(page.locator('#scene-kind')).to_have_text('Synthetic demo')
    page.locator('#copy-citation').click()
    expect(page.locator('#copy-status')).to_contain_text('Citation')
    assert not errors, errors

    mobile_context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    mobile = mobile_context.new_page()
    mobile.goto(BASE_URL)
    expect(mobile.locator('#viewer-message')).to_be_hidden(timeout=30000)
    assert mobile.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Mobile overflow'
    for figure in mobile.locator('.paper-figure img').all():
        figure.scroll_into_view_if_needed()
        expect(figure).to_be_visible()
        figure.evaluate('(img) => img.decode()')
    mobile.evaluate('window.scrollTo(0, 0)')
    mobile.screenshot(path=str(OUT / 'mobile.png'), full_page=True)
    mobile.locator('#scene-tabs button').nth(1).click()
    expect(mobile.locator('#scene-title')).to_have_text('Terraces')

    # Publication and media content must survive an unavailable graphics context.
    fallback = context.new_page()
    fallback.add_init_script("const original = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type.startsWith('webgl') ? null : original.call(this, type, ...args); };")
    fallback.goto(BASE_URL)
    expect(fallback.locator('#viewer-message')).to_contain_text('WebGL 2', timeout=30000)
    expect(fallback.locator('#citation-box')).to_be_visible()
    expect(fallback.locator('#rotate')).to_be_disabled()

    # Emulate a repository subpath on GitHub Pages, without moving site files.
    subpath = context.new_page()
    subpath.route('**/project-site/**', lambda route: route.fulfill(response=route.fetch(url=route.request.url.replace('/project-site/', '/'))))
    subpath.goto(BASE_URL + '/project-site/')
    expect(subpath.locator('#viewer-message')).to_be_hidden(timeout=30000)
    expect(subpath.locator('#point-count')).to_contain_text('points')
    browser.close()
print('Browser checks passed: desktop, mobile, keyboard, scene switching, controls, ASCII/binary PLY, invalid PLY recovery, citation, WebGL fallback, GitHub Pages subpath.')
