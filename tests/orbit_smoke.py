"""Check robust PLY centering and mouse orbit/reset behavior in Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE_URL = os.environ.get('SITE_URL', 'http://127.0.0.1:8000')
ROOT = Path(__file__).resolve().parents[1]

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce')
    # Inspect the actual controls only in this test response; no debug globals ship.
    source = (ROOT / 'viewer.js').read_text().replace(
        'controls.enableDamping = true;',
        'window.orbitTest = { camera, controls, scene }; controls.enableDamping = true;', 1)
    page.route('**/viewer.js?*', lambda route: route.fulfill(content_type='text/javascript', body=source))
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE_URL, wait_until='domcontentloaded')
    expect(page.locator('#viewer-message')).to_be_hidden(timeout=30000)

    page.evaluate('''async () => {
      const THREE = await import('three');
      const {pointCloudFrame, fitOrbitDistance} = await import('./point-cloud-frame.js');
      const points = [];
      for (let x=10; x<=14; x++) for (let y=20; y<=24; y++) for (let z=30; z<=34; z++) points.push(x,y,z);
      points.push(100000,100000,100000);
      const attribute = new THREE.Float32BufferAttribute(points,3);
      const frame = pointCloudFrame(attribute);
      if (frame.center.distanceTo(new THREE.Vector3(12,22,32)) > 1e-5 || Math.abs(frame.scale-2) > 1e-5) throw Error('Outlier displaced orbit center/scale');
      if (attribute.count !== 126 || attribute.getX(125) !== 100000) throw Error('Framing changed source points');
      const single = pointCloudFrame(new THREE.Float32BufferAttribute([8,9,10],3));
      if (single.center.distanceTo(new THREE.Vector3(8,9,10)) > 1e-5 || !Number.isFinite(single.radius)) throw Error('Single-point framing failed');
      if (fitOrbitDistance(frame.radius,42,.6) <= fitOrbitDistance(frame.radius,42,2)) throw Error('Portrait view was not fitted');
      const {controls, scene} = window.orbitTest;
      const cloud = scene.children.find(child => child.isPoints);
      const displayedFrame = pointCloudFrame(cloud.geometry.getAttribute('position'));
      if (displayedFrame.center.length() > 1e-4 || controls.target.length() > 1e-6) throw Error('Loaded PLY is not centered on orbit target');
    }''')

    canvas = page.locator('#point-viewer canvas')
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    start = page.evaluate('orbitTest.camera.position.toArray()')
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 110, y + 35, steps=8)
    page.mouse.up()
    page.wait_for_function('(start) => orbitTest.camera.position.toArray().some((v,i) => Math.abs(v-start[i]) > .1)', arg=start)
    assert page.evaluate('orbitTest.controls.target.length() < 1e-6')

    # Pan changes the target; reset must flush damping and restore a stable center.
    page.mouse.move(x, y)
    page.mouse.down(button='right')
    page.mouse.move(x + 90, y, steps=4)
    page.mouse.up(button='right')
    page.wait_for_function('orbitTest.controls.target.length() > .01')
    page.locator('#reset').click()
    page.evaluate('''() => {
      for(let i=0;i<30;i++) orbitTest.controls.update(.016);
      if (orbitTest.controls.target.length() > 1e-6) throw Error('Reset left a drifting orbit pivot');
    }''')
    page.set_viewport_size({'width': 390, 'height': 844})
    page.locator('#reset').click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    browser.close()
print('Orbit checks passed: outlier-resistant PLY center, mouse orbit, pan/reset damping, portrait framing, original points preserved.')
