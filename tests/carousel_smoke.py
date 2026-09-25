"""Carousel interaction checks; requires Playwright and the local preview server."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE_URL = os.environ.get('SITE_URL', 'http://127.0.0.1:8000')
project_source = (Path(__file__).resolve().parents[1] / 'project.js').read_text()

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for width in [1440, 390]:
        context = browser.new_context(viewport={'width': width, 'height': 900}, has_touch=True, reduced_motion='reduce')
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(BASE_URL)
        expect(page.locator('#media-position')).to_have_text('1 / 2')
        expect(page.locator('#media-previous')).to_be_disabled()
        page.locator('#media-next').click()
        expect(page.locator('#media-position')).to_have_text('2 / 2')
        expect(page.locator('#media-next')).to_be_disabled()
        expect(page.locator('.carousel-dot').nth(1)).to_have_attribute('aria-current', 'true')
        page.locator('.carousel-dot').first.click()
        expect(page.locator('#media-position')).to_have_text('1 / 2')
        track = page.locator('#media-gallery')
        track.focus()
        page.keyboard.press('End')
        expect(page.locator('#media-position')).to_have_text('2 / 2')
        page.keyboard.press('ArrowLeft')
        expect(page.locator('#media-position')).to_have_text('1 / 2')

        # A playing video must stop when its slide leaves view.
        page.evaluate('''async () => {
          const canvas = document.createElement('canvas');
          canvas.getContext('2d').fillRect(0, 0, 20, 20);
          const video = document.createElement('video');
          video.muted = true;
          video.srcObject = canvas.captureStream(10);
          document.querySelector('.media-placeholder').replaceWith(video);
          await video.play();
        }''')
        assert not page.locator('.media-card video').evaluate('(video) => video.paused')
        page.locator('#media-next').click()
        expect(page.locator('#media-position')).to_have_text('2 / 2')
        assert page.locator('.media-card video').evaluate('(video) => video.paused')
        assert page.locator('.media-card').first.evaluate('(slide) => slide.inert')

        # Resizing preserves the selected slide and does not overflow the page.
        page.set_viewport_size({'width': width - 30, 'height': 900})
        page.wait_for_function('''() => {
          const track = document.getElementById('media-gallery');
          return Math.abs(track.scrollLeft - (track.scrollWidth - track.clientWidth)) < 2;
        }''')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('#media-previous').click()
        expect(page.locator('#media-position')).to_have_text('1 / 2')
        if width == 390:
            # Send actual touch events to exercise native horizontal swiping.
            track.scroll_into_view_if_needed()
            bounds = track.bounding_box()
            x, y = bounds['x'] + bounds['width'] * .85, bounds['y'] + bounds['height'] * .6
            client = context.new_cdp_session(page)
            client.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
            for step in range(1, 9):
                client.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x - step * bounds['width'] * .08, 'y': y}]})
            client.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            expect(page.locator('#media-position')).to_have_text('2 / 2')
        assert not errors, errors
        context.close()

    for count in [0, 1]:
        page = browser.new_page()
        page.route('**/project.js', lambda route, request, count=count: route.fulfill(
            content_type='text/javascript', body=project_source + '\nproject.media = project.media.slice(0, %d);' % count))
        page.goto(BASE_URL)
        expect(page.locator('#media-controls')).to_be_hidden()
        if count == 0:
            expect(page.locator('#media-carousel')).to_be_hidden()
        else:
            expect(page.locator('#media-carousel')).to_be_visible()
            expect(page.locator('.media-card')).to_have_count(1)
        page.close()
    browser.close()
print('Carousel checks passed: desktop/mobile navigation, keyboard, touch swipe, video pause, resize, empty/single-item states.')
