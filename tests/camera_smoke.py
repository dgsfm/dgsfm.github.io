"""Camera cone geometry, loading, and control checks with the local preview server."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE_URL = os.environ.get('SITE_URL', 'http://127.0.0.1:8000')
ROOT = Path(__file__).resolve().parents[1]
CAMERAS = {'version': 1, 'cameras': [{'position': [0, 0, 0], 'corners': [[-.5,-.5,1],[.5,-.5,1],[.5,.5,1],[-.5,.5,1]]}]}
PLY = b'ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nend_header\n-1 -1 -1\n1 1 1\n1 0 0\n'


def upload(page, selector, name, data):
    page.locator(selector).set_input_files({'name': name, 'mimeType': 'application/octet-stream', 'buffer': data})


with sync_playwright() as p:
    browser = p.chromium.launch(args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1200, 'height': 900})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE_URL)
    expect(page.locator('#camera-status')).to_have_text('12 camera cones loaded.')
    page.locator('#show-cameras').uncheck()
    expect(page.locator('#show-cameras')).not_to_be_checked()
    page.locator('#show-cameras').check()
    page.locator('#camera-size').fill('0.6')
    page.locator('#viewer-shell').screenshot(path='/tmp/dgsfm-camera-cones.png')

    # Verify known transformed centers/corners and that cone resizing fixes centers.
    page.evaluate('''async () => {
      const THREE = await import('three');
      const { cameraLinePositions, validateCameras } = await import('./camera-cones.js');
      const data = validateCameras({version: 1, cameras: [{position: [1,2,3], corners: [[-.5,-.25,1],[.5,-.25,1],[.5,.25,1],[-.5,.25,1]]}]});
      const rotation = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
      const transform = new THREE.Matrix4().makeScale(2,2,2).multiply(new THREE.Matrix4().makeTranslation(-10,0,0)).multiply(rotation);
      const orientation = new THREE.Matrix3().setFromMatrix4(rotation);
      const small = cameraLinePositions(data, transform, orientation, .3);
      const large = cameraLinePositions(data, transform, orientation, .6);
      const expected = [-24,2,6,-23.925,1.85,6.3];
      expected.forEach((value, i) => { if (Math.abs(small[i] - value) > 1e-5) throw Error('Incorrect transformed cone geometry'); });
      for (let i=0; i<3; i++) {
        if (small[i] !== large[i]) throw Error('Cone size moved its camera center');
        if (Math.abs((large[i+3]-large[i])-2*(small[i+3]-small[i])) > 1e-5) throw Error('Incorrect cone size scaling');
      }
    }''')
    upload(page, '#point-file', 'scene.ply', PLY)
    expect(page.locator('#camera-status')).to_have_text('No camera poses loaded.')
    expect(page.locator('#show-cameras')).to_be_disabled()
    upload(page, '#camera-file', 'scene.cameras.json', json.dumps(CAMERAS).encode())
    expect(page.locator('#camera-status')).to_have_text('1 camera cones loaded.')
    expect(page.locator('#show-cameras')).to_be_enabled()
    upload(page, '#camera-file', 'invalid.json', b'{"version":1,"cameras":[{}]}')
    expect(page.locator('#camera-status')).to_contain_text('could not be loaded')
    expect(page.locator('#point-count')).to_have_text('3 points')
    page.locator('#scene-tabs button').nth(1).click()
    expect(page.locator('#camera-status')).to_have_text('12 camera cones loaded.')
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    # Hosted JSON configuration and an optional camera asset that fails to load.
    hosted = browser.new_page()
    hosted.route('**/project.js', lambda route: route.fulfill(content_type='text/javascript', body=(ROOT / 'project.js').read_text() + '''
project.scenes = [
 {id:'valid', name:'Hosted', src:'test.ply', cameras:'cameras.json', up:'z', rotation:[0,0,.3]},
 {id:'missing', name:'Missing poses', src:'test.ply', cameras:'missing.json'}
];'''))
    hosted.route('**/test.ply', lambda route: route.fulfill(body=PLY))
    hosted.route('**/cameras.json', lambda route: route.fulfill(json=CAMERAS))
    hosted.route('**/missing.json', lambda route: route.fulfill(status=404))
    hosted.goto(BASE_URL)
    expect(hosted.locator('#camera-status')).to_have_text('1 camera cones loaded.')
    hosted.locator('#scene-tabs button').nth(1).click()
    expect(hosted.locator('#camera-status')).to_contain_text('HTTP 404')
    expect(hosted.locator('#point-count')).to_have_text('3 points')
    expect(hosted.locator('#viewer-message')).to_be_hidden()
    expect(hosted.locator('#show-cameras')).to_be_disabled()
    assert not errors, errors
    browser.close()
print('Camera checks passed: transforms, size, toggle, local/hosted JSON, scene cleanup, error recovery, mobile layout.')
