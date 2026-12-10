"""Vignettes JPEG 160 px des meubles et packs pour l'e-mail de confirmation de commande.
Le WebP n'est pas affiché par tous les logiciels de messagerie (Outlook) : on garde une copie JPEG.
À lancer après l'ajout d'un meuble :  python3 seo/vignettes-mail.py   (puis node seo/stripe.js)"""
import json, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "img", "meubles")
os.makedirs(os.path.join(D, "mail"), exist_ok=True)
data = json.load(open(os.path.join(ROOT, "seo", "meubles.json"), encoding="utf-8"))
n = 0
for m in data["items"] + data.get("packs", []):
    out = os.path.join(D, "mail", m["id"] + ".jpg")
    if os.path.exists(out):
        continue
    im = Image.open(os.path.join(D, m["img"][0])).convert("RGB").resize((160, 160), Image.LANCZOS)
    im.save(out, quality=85, optimize=True, progressive=True)
    n += 1
print(f"{n} vignette(s) créée(s).")
