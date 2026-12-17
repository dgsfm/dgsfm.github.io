# DGSfM project website

A responsive, static academic website for **DGSfM: Depth-Guided Scale-Aware Global Structure-from-Motion**, styled to match the [Keystone](https://keystone-refine.github.io/) project page. Paper metadata comes from [arXiv:2607.09507](https://arxiv.org/abs/2607.09507). No build step or server-side application is required.

## Preview

From this directory:

```bash
python3 -m http.server 8000
```

Open **http://localhost:8000**. Use an HTTP server rather than opening `index.html` directly: browsers restrict ES modules and asset fetching over `file://`.

If the viewer fails after a site update, hard-refresh with **Ctrl+Shift+R** (or **Cmd+Shift+R**). The page now distinguishes graphics-context failures from script/module errors and shows the latter's actual message. When WebGL 2 cannot start, open the forwarded URL in your local browser with graphics acceleration enabled. Rendering runs on the computer displaying the page, not the server hosting its files.

`index.html` versions the app and stylesheet URLs; the app passes its version to the viewer module. Bump that version when updating the page and viewer together to avoid mixing cached scripts with new controls.

## Edit content

Update **project.js** for authors, affiliations, publication links, abstract, BibTeX, point-cloud scenes, and gallery media. The layout is in **index.html** and the appearance is in **styles.css**. The sample clouds are explicitly labeled synthetic demos, not DGSfM results. Replace or remove these entries when adding your results.

### Videos, GIFs, and images

Put assets in `assets/media/` and add entries to `project.media`:

```js
{
  title: 'Garden',
  caption: 'DGSfM reconstruction of Garden.',
  type: 'video',
  src: 'assets/media/garden.mp4',
  poster: 'assets/media/garden.jpg',
},
{
  title: 'Comparison',
  caption: 'Describe the methods shown.',
  type: 'image',
  src: 'assets/media/comparison.gif',
},
```

Media appears in a carousel, one item per slide, in the order listed in `project.media`. Browse using the previous/next buttons, position dots, a horizontal trackpad gesture, or a swipe on mobile. Focus the gallery and use Left/Right arrows or Home/End for keyboard navigation. Controls are hidden for a single item; an empty media list hides the carousel.

Videos use native controls, loop, and play inline. They do not autoplay, and only load when played. Switching slides pauses the previous video. MP4/H.264 is a practical cross-browser choice; WebM is also supported where the browser supports its codec. A poster provides a useful preview. GIFs use an image element. Optimize media before committing it.

### Quantitative results

The tabbed table comes from the `TABS` list in `results.js`, which holds the numbers of Table 1 in the paper. Best, second and third values are highlighted automatically within each group.

### Qualitative results

The comparison grid is built by `gallery.js` from `assets/media/gallery.json` and the panels in `assets/media/qual/`. Both are generated from the paper figures `eth_indoor.png`, `eth_outdoor.png` and `imc21_results.png` with `python scripts/export_gallery.py` (needs Pillow and NumPy). If you replace a figure, update its grid-line positions in that script and run it again.

### Interactive point clouds

Put an ASCII or binary PLY in `assets/pointclouds/`, then add:

```js
{
  id: 'garden',
  name: 'Garden',
  src: 'assets/pointclouds/garden.ply',
  cameras: 'assets/pointclouds/garden.cameras.json', // Optional camera poses.
  alignment: 'cameras',       // Estimate upright orientation from camera poses.
  up: 'z',                    // Fallback axis when camera alignment is unavailable.
  rotation: [0, 0, 0],        // Fallback/manual XYZ rotation, in radians.
  caption: 'DGSfM reconstruction of Garden.',
},
```

The viewer supports orbit, pan, zoom, adjustable point size, original point colors, optional auto-rotation, reset, fullscreen, touch gestures, and keyboard controls. “Open your .ply” previews a local file without uploading it. Local files initially use Y-up and align automatically when you open their matching camera JSON.

### Upright scene orientation

`alignment: 'cameras'` (the default for PLY scenes) estimates a common camera up direction from the ordered image-corner rays, rejects camera directions outside the dominant group, and rotates that consensus onto the viewer's positive Y axis. The point cloud and camera cones receive the same transform; centering and framing are recalculated afterward. Reloading camera poses starts from the original point coordinates so rotations do not accumulate. The status below the viewer reports whether camera alignment or the fallback is active.

This is an approximate upright orientation based on camera roll/pitch, **not measured gravity**. If poses are missing or have no majority agreement, the viewer uses `up` and `rotation` instead. Existing per-scene rotation corrections are retained for that fallback and are not applied on top of successful camera alignment.

For a known gravity direction or manual correction, use:

```js
alignment: 'manual',
up: [0, 0, 1],       // World-space direction pointing UP (opposite gravity).
rotation: [0, 0, 0], // Optional additional XYZ Euler rotation in radians.
```

`up` also accepts `'x'`, `'y'`, `'z'`, `'-x'`, `'-y'`, and `'-z'`. Manual mode preserves the chosen orientation when camera JSON is loaded. Synthetic demo scenes default to manual Y-up.

PLY vertices need `x`, `y`, `z`; `red`, `green`, `blue` are optional. Mesh faces are ignored for display. The file limit is 100 MiB; at most 500,000 vertices are displayed using deterministic stride sampling. Parsing happens on the main thread, so **pre-downsample large clouds** (around 100,000–300,000 points is a good starting point). The viewer uses the per-axis 2nd–98th percentile bounds to center and frame the reconstruction, keeping distant outliers from pulling the orbit pivot away from the scene. Clouds with fewer than 50 points use full bounds. This framing does not remove points or modify the source file; camera cones receive the same coordinate transform. **Reset view** (or **R**) restores the central orbit target, clears remaining pan/rotation motion, and fits the reconstruction to the current viewport. WebGL 2 is required, with an explanatory fallback otherwise.

Convert DGSfM's COLMAP text output using the included dependency-free utility:

```bash
python3 scripts/colmap_to_ply.py \
  /path/to/scene/ours_MoGe2_LoMaB_LoMaB/points3D.txt \
  assets/pointclouds/garden.ply \
  --max-points 300000 --min-track-length 2
```

This writes compact binary PLY, preserves RGB, and uses deterministic reservoir sampling. It refuses to overwrite an existing output. For binary COLMAP models, first export to PLY or COLMAP text using your existing COLMAP tools.

### Camera cones

Export the cloud and its camera poses together with `--cameras`:

```bash
python3 scripts/colmap_to_ply.py \
  /path/to/reconstruction/points3D.txt \
  assets/pointclouds/garden.ply \
  --cameras assets/pointclouds/garden.cameras.json
```

`cameras.txt` and `images.txt` must be beside `points3D.txt`. Use new output filenames if you have already exported the PLY. Then set the scene's `cameras` path as shown above. Camera poses are optional; PLY alone still works. For a local preview, open the PLY first, then **Open cameras.json** from the same reconstruction. Both files stay in your browser.

**Camera cones** toggles the orange camera outlines; **Cone size** changes their depth without moving their centers. The example scenes include synthetic camera poses. Camera data is cleared when a different point cloud loads. Invalid camera data leaves the point cloud usable. Up to 20,000 cameras and 10 MiB of JSON are supported.

The exporter follows [COLMAP's world-to-camera convention](https://colmap.github.io/format.html#images-txt), computing camera centers as `-Rᵀt` and rotating image-corner rays with `Rᵀ`. Width, height, focal lengths, and principal point set the frustum shape. The outlines use a pinhole approximation, omitting lens distortion (including for supported fisheye models). Unknown camera models fail with an explicit message. Camera centers receive the same orientation, centering, and normalization as the cloud, whether camera alignment or manual/fallback settings are used. Use a PLY and camera JSON in the same original coordinate system.

The JSON format is `{ "version": 1, "cameras": [...] }`. Each entry contains a `position` (world-space XYZ camera center) and four `corners` (world-space direction vectors at unit camera-Z depth, ordered around the image perimeter). Optional `id` and `name` fields identify the source image. Rays are not unit-length vectors; their lengths preserve the pinhole field of view.

## Publish on GitHub Pages

1. Add these files to your GitHub repository and push them to `main` (or your chosen publishing branch).
2. In **Settings → Pages → Build and deployment**, select **Deploy from a branch**.
3. Choose your branch and **/(root)**, then save.
4. GitHub displays the published URL, normally `https://USERNAME.github.io/REPOSITORY/`.

The `.nojekyll` file enables plain static hosting. All bundled assets use relative paths, so repository subpaths work. No GitHub Actions workflow is required. See [GitHub's publishing-source documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

This workspace has not been connected to a GitHub remote or published. Add your final media and review publication details before publishing.

## Dependencies and attribution

- Three.js **0.180.0**, OrbitControls, and PLYLoader are vendored in `assets/vendor/three/`; their MIT license is included. The viewer does not depend on an external CDN.
- Google Fonts provides Google Sans, Noto Sans and JetBrains Mono; system fonts are used when unavailable.
- Visual style: [Keystone](https://keystone-refine.github.io/), with a green accent (`--key` in `styles.css`).
- Original layout inspiration: [MILO](https://ac5113.github.io/MILO/). Its images, videos, and research results are not reused.
- `demo.js` generates synthetic sample geometry locally.
- `assets/media/paper-*.png` contains the user's figures from arXiv:2607.09507v1, with links to their original captions on the page.

## Checks

```bash
python3 -m unittest discover -s tests -p 'test_*.py'
```

The converter tests check binary output, RGB preservation, track filtering, deterministic sampling, invalid coordinates, and overwrite protection. Browser smoke checks are in `tests/browser_smoke.py`; they require Playwright and Chromium (`pip install playwright`, then `playwright install chromium`) and a local server on port 8000.

Run `python3 tests/carousel_smoke.py` with the same browser setup to check carousel buttons, dots, keyboard navigation, touch swiping, video pausing, resizing, and empty/single-item media lists.

Run `python3 tests/camera_smoke.py` to check camera transforms, cone sizing/visibility, local and hosted pose loading, scene cleanup, error recovery, and mobile layout. The Python unit tests also verify COLMAP pose inversion, intrinsics, and input validation.

Run `python3 tests/alignment_smoke.py` to verify camera-up estimation, outlier rejection, manual/fallback orientations, shared cloud/cone transforms, repeated pose loads, and upright alignment for the configured scenes.
