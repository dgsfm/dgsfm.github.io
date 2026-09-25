"""Check viewer startup, asset revisions, and distinct graphics/script errors."""
import os
from playwright.sync_api import sync_playwright, expect

BASE_URL = os.environ.get('SITE_URL', 'http://127.0.0.1:8000')
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page()
    errors, viewer_requests = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: viewer_requests.append(request.url) if '/viewer.js' in request.url else None)
    page.goto(BASE_URL, wait_until='domcontentloaded')
    expect(page.locator('#viewer-message')).to_be_hidden(timeout=30000)
    expect(page.locator('#point-count')).to_contain_text('points')
    assert viewer_requests and '?v=' in viewer_requests[0], viewer_requests
    assert not errors, errors
    print('Current scene loads:', page.locator('#point-count').inner_text())

    # A stale, unversioned viewer should never be requested by the current page.
    cached = browser.new_page()
    cached.route('**/viewer.js', lambda route: route.fulfill(content_type='text/javascript', body='throw new Error("Old cached viewer");'))
    cached.goto(BASE_URL, wait_until='domcontentloaded')
    expect(cached.locator('#viewer-message')).to_be_hidden(timeout=30000)

    script_error = browser.new_page()
    script_error.route('**/viewer.js?*', lambda route: route.fulfill(content_type='text/javascript', body='export function createViewer() { throw new Error("Missing toolbar control"); }'))
    script_error.goto(BASE_URL, wait_until='domcontentloaded')
    expect(script_error.locator('#viewer-message')).to_contain_text('Missing toolbar control')
    expect(script_error.locator('#viewer-message')).not_to_contain_text('WebGL 2')
    expect(script_error.locator('#point-size')).to_be_disabled()

    no_graphics = browser.new_page()
    no_graphics.add_init_script("const original = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type.startsWith('webgl') ? null : original.call(this, type, ...args); };")
    no_graphics.goto(BASE_URL, wait_until='domcontentloaded')
    expect(no_graphics.locator('#viewer-message')).to_contain_text('could not start WebGL 2')
    expect(no_graphics.locator('#rotate')).to_be_disabled()
    expect(no_graphics.locator('#citation-box')).to_be_visible()
    browser.close()
print('Startup checks passed: current scene, versioned viewer, script error details, genuine WebGL fallback.')
