"""Rebuild the 112 s RGB-D sample from three published renders (NumPy, SciPy, Pillow)."""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, uniform_filter, median_filter
from scipy.spatial.transform import Rotation

out = Path(__file__).resolve().parent
source = out.parent / "pipeline/ibr/report-chase"
width, height = 400, 250
views = []
for angle in [0, -30, 30]:
    # The first panel is the baseline static rendering, under a 28 px caption.
    panel = Image.open(source / f"112-{angle:+d}.jpg").crop((0, 28, 1440, 928))
    rgb = np.asarray(panel.resize((width, height), Image.Resampling.LANCZOS))
    name = "chase" if angle == 0 else f"orbit-{angle}"
    poses = json.loads((source / f"poses/{name}.json").read_text())
    frame = min(poses["frames"], key=lambda f: abs(f["t"] - 112))
    assert abs(frame["t"] - 112) < 0.02
    views.append((rgb, np.array(frame["pos"]), Rotation.from_quat(frame["quat"]).as_matrix()))

rgb, origin, rotation = views[0]
focal = height / (2 * np.tan(np.deg2rad(poses["vfov"] / 2)))
y, x = np.indices((height, width))
rays = np.stack(((x + .5 - width/2)/focal, -(y + .5 - height/2)/focal, -np.ones_like(x)), axis=-1)
best = np.full(x.shape, np.inf)
depths = np.geomspace(4, 150, 120)
indices = np.zeros_like(x, dtype=np.uint8)
for i, depth in enumerate(depths):
    world = (rays * depth) @ rotation.T + origin
    costs = []
    for other, eye, axes in views[1:]:
        local = (world - eye) @ axes
        z = -local[:, :, 2]
        u = width/2 - .5 + focal * local[:, :, 0] / z
        v = height/2 - .5 - focal * local[:, :, 1] / z
        sample = np.stack([map_coordinates(ch.astype(float), [v, u], order=1, mode="nearest")
                           for ch in other.transpose(2, 0, 1)], axis=-1)
        cost = np.abs(sample-rgb).mean(axis=2)
        cost[(z <= 0) | (u < 0) | (v < 0) | (u >= width-1) | (v >= height-1)] = 255
        costs.append(uniform_filter(cost, size=5))
    score = np.minimum(*costs) + .15 * np.maximum(*costs)
    better = score < best
    indices[better], best[better] = i, score[better]
indices = median_filter(indices, size=5)
indices[best >= 55] = 255
# Each sample stores RGB and a logarithmic depth index. A value of 255 means missing.
import base64
packed = np.dstack((rgb, indices)).tobytes()
encoded = base64.b64encode(packed).decode("ascii")
(out / "sample.js").write_text(f'const sample = "{encoded}";\n')
