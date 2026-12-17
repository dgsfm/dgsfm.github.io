"""Cut the qualitative figures of the paper into single panels for the gallery on the page.

Reads assets/media/{eth_indoor,eth_outdoor,imc21_results}.png and writes assets/media/qual/*/*.jpg and
assets/media/gallery.json. Needs Pillow and NumPy. The numbers below are the pixel positions of the grid lines in
those files: update them if a figure is replaced.

    python scripts/export_gallery.py
"""
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image

MEDIA = Path(__file__).resolve().parent.parent / "assets/media"
GT, GLOMAP, MPSFM = "Ground truth", "GLOMAP (LoMa)", "MP-SfM (RoMa)"
VGGT, DA3 = "VGGT+BA", "DepthAnything3"
SPARSE, DENSE = "DGSfM (LoMa)", "DGSfM (RoMa)"
IMAGES = "images"
ETH_METHODS = [IMAGES, GT, GLOMAP, SPARSE, DENSE, MPSFM, VGGT, DA3]  # rows of the ETH3D figures, top to bottom
# Page order, filled row by row with four panels each; DGSfM ends up at the lower right.
ETH_ORDER = [GT, GLOMAP, MPSFM, DA3, IMAGES, VGGT, SPARSE, DENSE]
NOTE = " Cameras are shown in red; the matcher is given in brackets."

# Each line is (first, last) pixel. "methods" run along the rows for ETH3D and along the columns for IMC2021.
FIGURES = [
    dict(file="eth_indoor", label="ETH3D indoor", columns=4, shown=2, caption="Qualitative comparison on ETH3D indoor scenes." + NOTE,
         scenes=["Old Computer", "Terrains", "Exhibition Hall", "Lounge"], methods=ETH_METHODS, order=ETH_ORDER, transpose=False,
         cols=[(79, 81), (483, 486), (883, 886), (1178, 1180), (1569, 1571)],
         rows=[(72, 74), (171, 173), (468, 470), (748, 753), (1033, 1036), (1321, 1326), (1604, 1606), (1889, 1891), (2177, 2179)]),
    dict(file="eth_outdoor", label="ETH3D outdoor", columns=4, shown=2, caption="Qualitative comparison on ETH3D outdoor scenes." + NOTE,
         scenes=["Facade", "Playground", "Electro", "Boulders"], methods=ETH_METHODS, order=ETH_ORDER, transpose=False,
         cols=[(75, 77), (479, 481), (881, 883), (1276, 1278), (1679, 1681)],
         rows=[(68, 70), (167, 169), (464, 466), (744, 749), (1033, 1035), (1317, 1322), (1600, 1602), (1885, 1887), (2173, 2175)]),
    dict(file="imc21_results", label="IMC2021", columns=6, shown=3,
         caption="Qualitative comparison on IMC2021 scenes with different image bags." + NOTE,
         scenes=["Lincoln Statue", "Florence Cathedral", "British Museum", "London Bridge", "Mount Rushmore"],
         methods=[IMAGES, GT, GLOMAP, MPSFM, SPARSE, DENSE], order=[IMAGES, GT, GLOMAP, MPSFM, SPARSE, DENSE], transpose=True,
         cols=[(71, 73), (154, 156), (367, 369), (581, 583), (787, 792), (1001, 1003), (1209, 1215)],
         rows=[(92, 94), (397, 399), (701, 703), (911, 913), (1235, 1237), (1560, 1562)]),
]
INSET = 3  # skips the soft edge of the grid lines


def slug(text):
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")


def cell(image, cols, rows, column, row):
    return image.crop((cols[column][1] + 1 + INSET, rows[row][1] + 1 + INSET, cols[column + 1][0] - INSET, rows[row + 1][0] - INSET))


def trim(image):
    """Remove the white margin around a strip of input photos."""
    ink = np.asarray(image).min(axis=2) < 235
    ys, xs = np.where(ink.mean(axis=1) > 0.3)[0], np.where(ink.mean(axis=0) > 0.3)[0]
    return image.crop((int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1))


def main():
    groups, count, size = [], 0, 0
    for figure in FIGURES:
        source = Image.open(MEDIA / f"{figure['file']}.png").convert("RGBA")
        image = Image.alpha_composite(Image.new("RGBA", source.size, "white"), source).convert("RGB")
        folder = MEDIA / "qual" / figure["file"]
        folder.mkdir(parents=True, exist_ok=True)
        scenes = []
        for s, name in enumerate(figure["scenes"]):
            panels = []
            for method in figure["order"]:
                m = figure["methods"].index(method)
                crop = cell(image, figure["cols"], figure["rows"], *((m, s) if figure["transpose"] else (s, m)))
                if method == IMAGES:
                    crop = trim(crop)
                path = folder / f"{slug(name)}_{slug(method)}.jpg"
                crop.save(path, quality=90, subsampling=0, optimize=True)
                count, size = count + 1, size + path.stat().st_size
                panels.append(dict(label=method, src=path.relative_to(MEDIA.parent.parent).as_posix(), width=crop.width, height=crop.height))
            scenes.append(dict(name=name, panels=panels))
        groups.append({key: figure[key] for key in ("label", "caption", "columns", "shown")} | dict(scenes=scenes))
    (MEDIA / "gallery.json").write_text(json.dumps(dict(groups=groups), ensure_ascii=False, indent=1) + "\n")
    print(f"{count} panels, {size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
