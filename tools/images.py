"""Prépare les photos du site : versions légères .webp (480, 960 px, taille d'origine) et images de partage (1200x630).
Usage : python tools/images.py      (à relancer après l'ajout d'une photo dans assets/img/terrain)"""
import base64, glob, io, json, os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageOps
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "img")
SRC, WEB, SHARE = os.path.join(ROOT, "terrain"), os.path.join(ROOT, "terrain", "web"), os.path.join(ROOT, "share")
FOCUS = {"poing": (.5, .25), "sentier-soldats": (.5, .6), "porter2": (.5, .3), "equipe": (.5, .35), "panier": (.5, .3)}
os.makedirs(WEB, exist_ok=True); os.makedirs(SHARE, exist_ok=True)
LOGO = Image.open(os.path.join(ROOT, "logo-blanc.png")).convert("RGBA"); LOGO = LOGO.crop(LOGO.getbbox())

def one(f):
    name = os.path.splitext(os.path.basename(f))[0]
    im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
    for w in sorted({480, 960, im.width}):
        if w > im.width: continue
        r = im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        r.save(os.path.join(WEB, "%s-%d.webp" % (name, w)), "WEBP", quality=78, method=6)
    s = ImageOps.fit(im, (1200, 630), Image.LANCZOS, centering=FOCUS.get(name, (.5, .45)))
    shade = Image.new("L", (1, 630)); shade.putdata([int(max(0, y - 230) / 400 * 215) for y in range(630)])
    s = Image.composite(Image.new("RGB", s.size, (10, 63, 89)), s, shade.resize(s.size))
    h = 190; lg = LOGO.resize((round(LOGO.width * h / LOGO.height), h), Image.LANCZOS)
    s.paste(lg, (56, 630 - h - 44), lg)
    s.save(os.path.join(SHARE, name + ".jpg"), quality=82, optimize=True, progressive=True)
    return name

files = [f for f in glob.glob(os.path.join(SRC, "*.jpg")) if not f.endswith("-m.jpg")]
with ThreadPoolExecutor(6) as ex: print(len(list(ex.map(one, files))), "photos")

# une miniature floue de chaque photo, visible tout de suite pendant que la vraie se charge
tiny = {}
for f in files:
    im = ImageOps.exif_transpose(Image.open(f)).convert("RGB"); im.thumbnail((28, 28)); b = io.BytesIO(); im.save(b, "WEBP", quality=45)
    tiny[os.path.splitext(os.path.basename(f))[0]] = base64.b64encode(b.getvalue()).decode()
json.dump(tiny, open(os.path.join(WEB, "tiny.json"), "w"), indent=0, sort_keys=True)
