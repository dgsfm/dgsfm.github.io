"""Test camera-based upright alignment, manual fallback, and shared transforms."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE_URL = os.environ.get('SITE_URL', 'http://127.0.0.1:8000')
ROOT = Path(__file__).resolve().parents[1]

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 1000}, reduced_motion='reduce')
    source = (ROOT / 'viewer.js').read_text().replace('let sourcePositions, activeConfig;', '''let sourcePositions, activeConfig;
window.alignmentTest = {get cloud(){return cloud;}, get cones(){return cones;}, get source(){return sourcePositions;}, get transform(){return worldTransform;}, get config(){return activeConfig;}};''')
    page.route('**/viewer.js?*', lambda route: route.fulfill(content_type='text/javascript', body=source))
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE_URL, wait_until='domcontentloaded')
    expect(page.locator('#alignment-status')).to_contain_text('Aligned to camera up', timeout=30000)
    expect(page.locator('#viewer-message')).to_be_hidden()

    page.evaluate('''async () => {
      const THREE = await import('three');
      const {estimateCameraUp, sceneOrientation} = await import('./scene-orientation.js');
      const base = [[-.5,-.3,1],[.5,-.3,1],[.5,.3,1],[-.5,.3,1]];
      const expected = new THREE.Vector3(1,2,3).normalize();
      const rotate = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0), expected);
      const pose = {position:[1,2,3], corners:base.map(v=>new THREE.Vector3(...v).applyQuaternion(rotate).toArray())};
      const outlier = {position:[0,0,0], corners:pose.corners.map(v=>v.map(n=>-n))};
      const poses = [pose,pose,pose,pose,pose,outlier];
      const estimate = estimateCameraUp(poses);
      if (estimate.used !== 5 || estimate.up.distanceTo(expected)>1e-6) throw Error('Rolled camera corrupted consensus');
      const config = {alignment:'cameras',up:'z',rotation:[1,2,3]};
      const alignment = sceneOrientation(config, poses);
      if (expected.clone().transformDirection(alignment.matrix).distanceTo(new THREE.Vector3(0,1,0))>1e-6) throw Error('Camera up was not aligned');
      if (Math.abs(alignment.matrix.determinant()-1)>1e-6) throw Error('Alignment reflected the reconstruction');
      if (estimateCameraUp([pose,outlier]) !== null) throw Error('Ambiguous camera directions should fall back');
      const fallback = sceneOrientation({alignment:'cameras',up:'z'}, [pose,outlier]);
      if (new THREE.Vector3(0,0,1).transformDirection(fallback.matrix).distanceTo(new THREE.Vector3(0,1,0))>1e-6) throw Error('Fallback axis failed');
      const manual = sceneOrientation({alignment:'manual',up:[1,0,0]}, poses);
      if (new THREE.Vector3(1,0,0).transformDirection(manual.matrix).distanceTo(new THREE.Vector3(0,1,0))>1e-6) throw Error('Manual up vector was ignored');
      if (!sceneOrientation({up:'y'}, []).description.includes('fallback')) throw Error('Missing-pose fallback failed');

      // Check actual point coordinates and cone centers use the same transform.
      const state = window.alignmentTest;
      const posesFile = await (await fetch(state.config.cameras)).json();
      const expectedCenter = new THREE.Vector3(...posesFile.cameras[0].position).applyMatrix4(state.transform);
      const actualCenter = new THREE.Vector3().fromBufferAttribute(state.cones.geometry.getAttribute('position'),0);
      if (expectedCenter.distanceTo(actualCenter)>1e-5) throw Error('Camera center detached from point cloud');
      for (let i=0;i<100;i++) {
        const expectedPoint = new THREE.Vector3().fromBufferAttribute(state.source,i).applyMatrix4(state.transform);
        const actualPoint = new THREE.Vector3().fromBufferAttribute(state.cloud.geometry.getAttribute('position'),i);
        if (expectedPoint.distanceTo(actualPoint)>1e-4) throw Error('Point cloud and cameras use different transforms');
      }
    }''')
    before = page.evaluate('Array.from(alignmentTest.cloud.geometry.getAttribute("position").array.slice(0,60))')
    camera_path = page.evaluate('alignmentTest.config.cameras')
    for _ in range(2):
        page.locator('#camera-file').set_input_files(str(ROOT / camera_path))
        expect(page.locator('#camera-status')).to_contain_text('camera cones loaded.')
        expect(page.locator('#alignment-status')).to_contain_text('Aligned to camera up')
        after = page.evaluate('Array.from(alignmentTest.cloud.geometry.getAttribute("position").array.slice(0,60))')
        assert before == after, 'Reloading poses accumulated transforms'

    for button in page.locator('#scene-tabs button').all():
        name = button.inner_text()
        button.click()
        expect(page.locator('#scene-title')).to_have_text(name, timeout=30000)
        expect(page.locator('#alignment-status')).to_contain_text('Aligned to camera up', timeout=30000)
        expect(page.locator('#camera-status')).to_contain_text('camera cones loaded.')
        print('Aligned scene:', name, flush=True)
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    browser.close()
print('Alignment checks passed: camera consensus/outliers, manual/fallback axes, shared transforms, repeated JSON loads, all configured scenes, mobile layout.')
