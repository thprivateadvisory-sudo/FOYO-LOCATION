"""Prépare les images des vidéos « achat » : versions nuit des lits LED, friteuse détourée. python images.py <dossier>"""
import sys, os, numpy as np
from PIL import Image, ImageFilter, ImageDraw
O = sys.argv[1]; I = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../img/meubles/"); os.makedirs(O, exist_ok=True)
def nuit(n):
    im = Image.open(I + n + ".webp").convert("RGB"); a = np.asarray(im).astype(float) / 255
    mx, mn = a.max(2), a.min(2); sat = (mx - mn) / np.maximum(mx, .01); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    froid = (b > r * 1.12) | (g > r * 1.25)                     # bleu, violet, vert : la LED, pas le bois
    m = np.clip((sat - .3) * 4, 0, 1) * np.clip((mx - .32) * 4, 0, 1) * froid
    if "neon" in n: m = np.maximum(m, np.clip((np.minimum(r, b) - g - .12) * 9, 0, 1))
    M = Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.MedianFilter(5))
    if "neon" in n: M = M.filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.MinFilter(25))  # coeur blanc du tube
    m = np.asarray(M.filter(ImageFilter.GaussianBlur(2))) / 255.
    led = a * m[..., None]; L = Image.fromarray((led * 255).astype("uint8"))
    halo = sum(np.asarray(L.filter(ImageFilter.GaussianBlur(s))).astype(float) / 255 * k for s, k in ((14, .8), (60, 1.3), (160, 1.8)))
    base = (a ** 1.25) * np.array([.21, .23, .35]); x = base * (1 + 5 * halo) + led * 1.15 + halo * .32
    Image.fromarray((np.clip(x, 0, 1) * 255).astype("uint8")).save(f"{O}/{n}-nuit.jpg", quality=95)
for n in ("lit-galaxie-2", "lit-galaxie-3", "lit-neon-2", "lit-neon-3", "lit-led-140-1"): nuit(n)
im = Image.open(I + "friteuse-8l-duo-2.webp").convert("RGB"); f = im.copy()
for p in ((2, 2), (im.width - 3, 2), (2, im.height - 3), (im.width - 3, im.height - 3)): ImageDraw.floodfill(f, p, (255, 0, 255), thresh=26)
k = np.all(np.asarray(f) == (255, 0, 255), 2); A = Image.fromarray(np.where(k, 0, 255).astype("uint8")).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
im.putalpha(A); im = im.crop(A.point(lambda v: 255 * (v > 128)).getbbox()); im = im.crop((4, 14, im.width - 4, im.height - 16)); im.save(O + "/friteuse.png"); print(im.size)
