# Icônes de LanfiaLink Commerce : un sac de course blanc portant le « l. » de la marque, sur le bleu LanfiaLink.
# python3 scripts/make_icons.py assets   (nécessite Pillow) ; écrit icon, adaptive-icon, adaptive-monochrome, notification-icon.
import sys
from PIL import Image, ImageDraw, ImageFont
OUT = sys.argv[1]
BLUE, YELLOW, WHITE = (11, 95, 184, 255), (255, 201, 60, 255), (255, 255, 255, 255)
FONT = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"
S = 4  # suréchantillonnage pour des bords lisses

def mark(size, scale, bag=WHITE, letter=BLUE, dot=YELLOW, bg=None):
    W = size * S
    im = Image.new("RGBA", (W, W), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = W / 2
    bw, bh = W * 0.46 * scale, W * 0.52 * scale          # corps du sac, plus haut que large
    top = c - bh / 2 + W * 0.07 * scale
    x0, x1, y1 = c - bw / 2, c + bw / 2, top + bh
    # anse fine et large, posée sur deux œillets (un sac, pas un cadenas)
    hw, hh, t = bw * 0.56, bh * 0.36, W * 0.028 * scale
    d.arc([c - hw / 2, top - hh, c + hw / 2, top + hh], 180, 360, fill=bag, width=int(t))
    d.rounded_rectangle([x0, top, x1, y1], radius=W * 0.045 * scale, fill=bag)
    er = W * 0.018 * scale
    for ex in (c - hw / 2 + t / 2, c + hw / 2 - t / 2):
        d.ellipse([ex - er, top + bh * 0.09 - er, ex + er, top + bh * 0.09 + er], fill=letter or (0, 0, 0, 0))
    # « l » et point jaune de la marque, au centre du sac
    f = ImageFont.truetype(FONT, int(bh * 0.66))
    bx = d.textbbox((0, 0), "l", font=f)
    lw, lh = bx[2] - bx[0], bx[3] - bx[1]
    r = bh * 0.085
    gx = c - (lw + r * 2.6) / 2
    gy = top + (bh - lh) / 2 - bx[1] + bh * 0.08
    if letter: d.text((gx, gy), "l", font=f, fill=letter)
    if dot:
        dx, dy = gx + lw + r * 1.5, top + (bh + lh) / 2 - r + bh * 0.08
        d.ellipse([dx - r, dy - r, dx + r, dy + r], fill=dot)
    return im.resize((size, size), Image.LANCZOS)

# iOS / icône générale : fond bleu plein
mark(1024, 1.0, bg=BLUE).save(f"{OUT}/icon.png")
# Android adaptatif : premier plan transparent dans la zone sûre (66 % central), fond bleu dans app.json
mark(1024, 0.92).save(f"{OUT}/adaptive-icon.png")
# Android 13+ « icônes à thème » : silhouette d'une seule couleur (le sac, lettre et point évidés)
mono = mark(1024, 0.92, letter=(0, 0, 0, 0), dot=(0, 0, 0, 0))
mono.save(f"{OUT}/adaptive-monochrome.png")
# Notification Android : silhouette blanche sur transparent
mark(96, 1.0, letter=(0, 0, 0, 0), dot=(0, 0, 0, 0)).save(f"{OUT}/notification-icon.png")
# Aperçu : icône ronde du lanceur Android
prev = Image.new("RGBA", (1024, 1024), BLUE); prev.alpha_composite(mark(1024, 0.92))
m = Image.new("L", (1024, 1024), 0); ImageDraw.Draw(m).ellipse([0, 0, 1023, 1023], fill=255)
round_ = Image.new("RGBA", (1024, 1024), (255, 255, 255, 255)); round_.paste(prev, (0, 0), m)
sheet = Image.new("RGB", (2100, 1024), (240, 240, 240))
sheet.paste(mark(1024, 1.0, bg=BLUE).convert("RGB"), (0, 0)); sheet.paste(round_.convert("RGB"), (1076, 0))
sheet.save(f"{OUT}/preview.jpg", quality=85)
