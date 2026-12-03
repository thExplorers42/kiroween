"""Cut a FLUX render on a flat white backdrop into a transparent sprite.
The backdrop is found by flood fill from the image border (light, unsaturated pixels), so white details
inside the figure (eye sparkles, the photo print) survive. The grey contact shadow becomes a soft translucent
shadow. usage: python cutout.py in.png out.webp [size]"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 640
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(np.float32)
mx, mn = a.max(2), a.min(2)
lum = a.mean(2)
bg_l = np.median(np.concatenate([lum[:8].ravel(), lum[-8:].ravel(), lum[:, :8].ravel(), lum[:, -8:].ravel()]))
cand = (mx - mn < 20) & (lum > bg_l - 70)
lab, _ = ndimage.label(cand)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(edge))
bg = ndimage.binary_opening(bg, iterations=1)
# Enclosed pockets of backdrop (e.g. between a horn and a leaf) are not reached by the border flood
# fill. Clear the ones that are solid, backdrop-coloured and not thin (thin white = teeth, photo borders).
strict = (mx - mn < 12) & (lum > bg_l - 14) & ~bg
core = ndimage.binary_opening(strict, iterations=7)
plab, pn = ndimage.label(core)
for i in range(1, pn + 1):
    comp = plab == i
    if comp.sum() < 600:
        continue
    grown = ndimage.binary_dilation(comp, iterations=8) & strict
    bg |= grown
alpha = np.where(bg, 0.0, 1.0)
# translucent shadow from how much darker than the backdrop a background pixel is
shadow = np.clip((bg_l - lum) / 60.0, 0, 1) * 0.55
alpha = np.where(bg, shadow, alpha)
rgb = np.where(bg[..., None], np.array([60, 30, 15], np.float32), a)
# soften the cut line by a pixel
A = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
img = Image.fromarray(rgb.astype(np.uint8)).convert('RGBA')
img.putalpha(A)
bbox = A.point(lambda v: 255 if v > 8 else 0).getbbox()
img = img.crop(bbox)
# square canvas, figure bottom-aligned, so every pose shares the same footprint
w, h = img.size
side = max(w, h) + 20
canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
canvas.paste(img, ((side - w) // 2, side - h - 6), img)
canvas = canvas.resize((size, size), Image.LANCZOS)
canvas.save(out, 'WEBP', quality=88, method=6)
print(out, canvas.size)
