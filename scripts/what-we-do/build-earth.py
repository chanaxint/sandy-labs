"""
The earth under the valley painting (the bots page goes on below the painting as if under its
hill, down into the dark): public/media/what-we-do/earth.webp, as wide as the painting's frame.

Its top is the painting's own hill, carried on (the village layer's rows just below where the
painting ends once the village has risen), so the page has no cut; it melts into soil drawn
here: a dark topsoil with fine roots, paler bands of subsoil with stones, then rock strata that
go darker and darker into black. Everything is generated (noise, bands, stones), seeded so the
picture is the same each time.

Run: python3 scripts/what-we-do/build-earth.py
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / "public/media/what-we-do"
OUT = MEDIA / "earth.webp"

W = 2000
H = 1500
# Where the painting ends once the village has risen (lib/site/whatWeDo.ts: frame 1250 rows,
# rise 0.05 of the village's 1750): the village row the earth starts from.
START = 1250 + round(0.05 * 1750)
# How much of the hill to carry on before it becomes the drawn soil (rows below the village
# picture's own bottom are smeared, so stop well before them), and how long they cross-fade.
HILL = 250
FADE = 140

rng = np.random.default_rng(7)


def noise(h: int, w: int, cell: int) -> np.ndarray:
    """Smooth value noise in 0..1: a coarse random grid enlarged with bicubic filtering."""
    gh, gw = max(2, h // cell + 2), max(2, w // cell + 2)
    grid = (rng.random((gh, gw)) * 255).astype(np.uint8)
    big = Image.fromarray(grid, "L").resize((gw * cell, gh * cell), Image.BICUBIC)
    return np.asarray(big, dtype=np.float32)[:h, :w] / 255.0


def streaks(h: int, w: int, cells=((480, 40), (240, 18), (120, 8), (60, 4)), falloff=0.6) -> np.ndarray:
    """Noise stretched across: the fine bands of sediment laid down over time."""
    total = np.zeros((h, w), np.float32)
    amp, norm = 1.0, 0.0
    for cx, cy in cells:
        gh, gw = h // cy + 2, w // cx + 2
        grid = (rng.random((gh, gw)) * 255).astype(np.uint8)
        big = Image.fromarray(grid, "L").resize((gw * cx, gh * cy), Image.BICUBIC)
        total += np.asarray(big, np.float32)[:h, :w] / 255.0 * amp
        norm += amp
        amp *= falloff
    return total / norm


def fractal(h: int, w: int, cells=(220, 110, 55, 24, 10, 4), falloff=0.55) -> np.ndarray:
    total = np.zeros((h, w), np.float32)
    amp, norm = 1.0, 0.0
    for c in cells:
        total += noise(h, w, c) * amp
        norm += amp
        amp *= falloff
    return total / norm


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


# 1. The hill, carried on from the village layer (over the valley, though it is opaque there).
village = Image.open(MEDIA / "village.webp").convert("RGBA")
hill = np.asarray(village.crop((0, START, W, START + HILL)).convert("RGB"), np.float32)

# 2. The soil, drawn.
y = np.arange(H, dtype=np.float32)[:, None] / H  # 0 at the top, 1 at the bottom
x = np.arange(W, dtype=np.float32)[None, :] / W

# Strata follow gentle waves across, like layers under a hill.
warp = (fractal(H, W, (400, 180, 80)) - 0.5) * 0.06 + np.sin(x * 6.0 + 1.3) * 0.012 + np.sin(x * 15.0) * 0.004
depth = np.clip(y + warp, 0, 1)

# Colours by depth: topsoil (the hill's own olive-brown), a paler clay band, stony subsoil,
# grey rock, then the dark.
stops = [
    (0.00, (78, 76, 66)),
    (0.10, (66, 60, 50)),
    (0.17, (92, 82, 66)),  # clay band
    (0.22, (70, 63, 52)),
    (0.31, (84, 78, 68)),  # stony subsoil
    (0.40, (60, 57, 52)),
    (0.48, (66, 64, 61)),  # rock
    (0.58, (42, 41, 39)),
    (0.70, (24, 24, 23)),
    (0.84, (11, 11, 11)),
    (1.00, (7, 7, 7)),
]
soil = np.zeros((H, W, 3), np.float32)
for (d0, c0), (d1, c1) in zip(stops, stops[1:]):
    t = np.clip((depth - d0) / (d1 - d0), 0, 1)
    inside = (depth >= d0) & (depth <= d1)
    for k in range(3):
        soil[..., k] = np.where(inside, lerp(c0[k], c1[k], t), soil[..., k])

# Mottling and sediment: earth is never flat, and it lies in fine bands.
mott = fractal(H, W) - 0.5
band = streaks(H, W) - 0.5
fine = fractal(H, W, (12, 6, 3, 2), 0.7) - 0.5
soil *= (1 + mott[..., None] * 0.28 + band[..., None] * 0.34 + fine[..., None] * 0.12)

# The strata's edges: broken, faint darker lines where one layer meets the next.
for d in (0.165, 0.215, 0.305, 0.395, 0.475, 0.565):
    breaks = smooth((noise(H, W, 90) - 0.35) * 3)
    seam = np.exp(-(((depth - d + (noise(H, W, 30) - 0.5) * 0.006) / 0.004) ** 2)) * breaks
    soil *= (1 - seam[..., None] * 0.22)

# Stones: irregular, low-contrast pebbles and a few larger rocks, most in the subsoil and rock.
from PIL import ImageDraw  # noqa: E402

stone_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
shadow_layer = Image.new("L", (W, H), 0)
sd, shd = ImageDraw.Draw(stone_layer), ImageDraw.Draw(shadow_layer)
palette = [(86, 81, 72), (72, 68, 62), (96, 88, 74), (60, 58, 54), (80, 73, 61)]
for _ in range(1100):
    d = rng.beta(2.0, 2.6) * 0.62 + 0.13
    cy, cx = d * H + rng.normal(0, 10), rng.random() * W
    r = max(1.5, rng.gamma(1.6, 3.0) * (1.25 - d) + (8 if rng.random() < 0.03 else 0))
    n = rng.integers(6, 10)
    angs = np.sort(rng.random(n)) * 2 * np.pi
    rad = r * rng.uniform(0.7, 1.15, n)
    flat = rng.uniform(0.5, 0.8)
    pts = [(cx + np.cos(a) * q, cy + np.sin(a) * q * flat) for a, q in zip(angs, rad)]
    shd.polygon([(px + r * 0.25, py + r * 0.35) for px, py in pts], fill=110)
    depth_dark = 1.0 - smooth((d - 0.45) / 0.4) * 0.75
    base = np.array(palette[rng.integers(len(palette))], np.float32) * rng.uniform(0.85, 1.12) * depth_dark
    sd.polygon(pts, fill=tuple(int(v) for v in base) + (255,))
    # A faint lit edge on top.
    top = [(px, py - r * 0.12) for px, py in pts if py < cy]
    if len(top) >= 2:
        sd.line(top, fill=tuple(int(min(255, v * 1.1)) for v in base) + (140,), width=1)
shadow = np.asarray(shadow_layer.filter(ImageFilter.GaussianBlur(2.2)), np.float32)[..., None] / 255.0
soil *= 1 - shadow * 0.45
stones = np.asarray(stone_layer.filter(ImageFilter.GaussianBlur(0.7)), np.float32)
alpha = stones[..., 3:] / 255.0
# Stones take some of the soil's own grain so they sit in it rather than on it.
soil = lerp(soil, stones[..., :3] * (1 + fine[..., None] * 0.3), alpha * 0.9)

# Fine roots in the topsoil, hanging down from the hill.
roots = Image.new("L", (W, H), 0)
draw = ImageDraw.Draw(roots)
for _ in range(260):
    px, py = rng.random() * W, HILL - FADE * 0.6 + rng.random() * 60
    length = rng.gamma(2.0, 45)
    ang = np.pi / 2 + rng.normal(0, 0.35)
    pts = [(px, py)]
    for _ in range(int(length // 6)):
        ang += rng.normal(0, 0.25)
        px += np.cos(ang) * 6
        py += np.sin(ang) * 6
        pts.append((px, py))
    draw.line(pts, fill=int(rng.uniform(60, 140)), width=1)
roots = np.asarray(roots.filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255.0
soil = lerp(soil, soil * 0.55 + np.array([38, 34, 28], np.float32) * 0.45, roots[..., None] * 0.6)

# A painterly finish, like the painting above it: small brush-like smoothing, then grain.
img = Image.fromarray(np.clip(soil, 0, 255).astype(np.uint8), "RGB").filter(ImageFilter.ModeFilter(3)).filter(ImageFilter.GaussianBlur(0.5))
soil = np.asarray(img, np.float32)
soil += rng.normal(0, 2.5, (H, W, 1)).astype(np.float32)

# 3. The hill melts into the soil (the drawn soil sits under it from the top).
out = soil.copy()
fade = smooth((np.arange(HILL, dtype=np.float32) - (HILL - FADE)) / FADE)[:, None, None]
# Match the soil's top to the hill's own colour first, so the cross-fade has nothing to show.
hill_bottom = hill[-FADE:].mean(axis=(0, 1))
soil_top = soil[HILL - FADE : HILL].mean(axis=(0, 1))
out[:HILL] = lerp(hill, soil[:HILL] * (hill_bottom / np.maximum(soil_top, 1)), fade)
# The soil below the cross-fade keeps that colour match, easing back to its own over a while.
ease = (1 - smooth((np.arange(H - HILL, dtype=np.float32)) / 300))[:, None, None]
out[HILL:] = lerp(soil[HILL:], soil[HILL:] * (hill_bottom / np.maximum(soil_top, 1)), ease)

Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB").save(OUT, "WEBP", quality=82, method=6)
print(OUT, f"{OUT.stat().st_size / 1024:.0f} KB")
