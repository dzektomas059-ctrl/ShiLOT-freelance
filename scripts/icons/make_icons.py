"""Generate Minilit PWA icons (192/512, regular + maskable).

Design:
- Square canvas
- Dark gradient background (#0f0f0f → #1a1a1a) matching theme_color
- Centered rounded square card (top-left rounded shield shape) in green #1DBF73
- Bold "M" monogram in white on the green card
- Soft outer glow for depth
- For maskable variant: ensure ALL content fits inside central 80% safe zone
"""
import math
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT_DIR = "."
GREEN = (29, 191, 115, 255)
GREEN_DARK = (18, 158, 92, 255)
WHITE = (245, 247, 250, 255)
BG_TOP = (15, 15, 15, 255)
BG_BOTTOM = (30, 30, 30, 255)


def vgradient(size, top, bottom):
    """Vertical gradient image."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = img.load()
    for y in range(size):
        t = y / max(1, size - 1)
        r = int(top[0] * (1 - t) + bottom[0] * t)
        g = int(top[1] * (1 - t) + bottom[1] * t)
        b = int(top[2] * (1 - t) + bottom[2] * t)
        for x in range(size):
            px[x, y] = (r, g, b, 255)
    return img


def find_font(size):
    """Try several common font paths; fall back to default."""
    paths = [
        "/usr/share/fonts/truetype/dejavu/DejaVu-Sans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
    ]
    for p in paths:
        try:
            return ImageFont.truetype(p, size)
        except Exception:
            continue
    return ImageFont.load_default()


def make_icon(size: int, maskable: bool = False) -> Image.Image:
    """Render a single icon at the given pixel size."""
    img = vgradient(size, BG_TOP, BG_BOTTOM)
    draw = ImageDraw.Draw(img)

    # Safe-zone fraction: maskable needs content inside central 80% (~78%).
    safe = 0.78 if maskable else 0.92
    inset = int(size * (1 - safe) / 2)
    card_size = size - inset * 2
    card_box = (inset, inset, inset + card_size, inset + card_size)
    radius = int(card_size * 0.22)

    # --- soft outer glow behind the card ---
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    glow_pad = int(card_size * 0.05)
    gdraw.rounded_rectangle(
        (card_box[0] - glow_pad, card_box[1] - glow_pad,
         card_box[2] + glow_pad, card_box[3] + glow_pad),
        radius=radius + glow_pad,
        fill=(29, 191, 115, 110),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(radius=max(8, size // 32)))
    img = Image.alpha_composite(img, glow)
    draw = ImageDraw.Draw(img)

    # --- gradient card (lighter top, deeper bottom) ---
    card = Image.new("RGBA", (card_size, card_size), (0, 0, 0, 0))
    cdraw = ImageDraw.Draw(card)
    # Solid fill with the brand green, then overlay a vertical sheen.
    cdraw.rounded_rectangle((0, 0, card_size, card_size), radius=radius, fill=GREEN)
    sheen = Image.new("RGBA", (card_size, card_size), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(sheen)
    sdraw.rounded_rectangle((0, 0, card_size, card_size), radius=radius, fill=(255, 255, 255, 0))
    # Build a vertical fade overlay
    fade = Image.new("RGBA", (card_size, card_size), (0, 0, 0, 0))
    fpx = fade.load()
    for y in range(card_size):
        t = y / max(1, card_size - 1)
        # darker at the bottom for depth
        a = int(60 * t)
        for x in range(card_size):
            fpx[x, y] = (0, 0, 0, a)
    # Mask the fade to the rounded card shape
    mask = Image.new("L", (card_size, card_size), 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.rounded_rectangle((0, 0, card_size, card_size), radius=radius, fill=255)
    card.paste(fade, (0, 0), mask)

    # subtle inner top highlight
    hi = Image.new("RGBA", (card_size, card_size), (0, 0, 0, 0))
    hpx = hi.load()
    for y in range(int(card_size * 0.55)):
        t = y / max(1, int(card_size * 0.55) - 1)
        a = int(60 * (1 - t))
        for x in range(card_size):
            hpx[x, y] = (255, 255, 255, a)
    card.paste(hi, (0, 0), mask)

    img.paste(card, (card_box[0], card_box[1]), card)

    # --- "M" monogram centered on the card ---
    # We'll render the "M" with a chunky bold font, then ensure it visually centers.
    font_size = int(card_size * 0.62)
    font = find_font(font_size)
    text = "M"
    # Measure with a temp image for accurate bbox (textbbox accounts for ascent/descent)
    tmp = Image.new("RGBA", (1, 1))
    tdraw = ImageDraw.Draw(tmp)
    bbox = tdraw.textbbox((0, 0), text, font=font, stroke_width=0)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    tx = card_box[0] + (card_size - tw) / 2 - bbox[0]
    ty = card_box[1] + (card_size - th) / 2 - bbox[1] - card_size * 0.02

    # Soft text shadow
    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow)
    sdraw.text((tx + size * 0.005, ty + size * 0.008), text, font=font, fill=(0, 0, 0, 90))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=max(2, size // 96)))
    img = Image.alpha_composite(img, shadow)

    draw = ImageDraw.Draw(img)
    draw.text((tx, ty), text, font=font, fill=WHITE)

    return img


def save(size, maskable=False, name=None):
    img = make_icon(size, maskable=maskable)
    out = f"{OUT_DIR}/{name or f'icon-{size}.png'}"
    img.save(out, "PNG", optimize=True)
    print(f"wrote {out}  ({size}x{size}, maskable={maskable})")


save(192, maskable=False, name="icon-192.png")
save(512, maskable=False, name="icon-512.png")
save(512, maskable=True,  name="icon-512-maskable.png")
save(192, maskable=True,  name="icon-192-maskable.png")
# Apple touch icon variants (same content, no maskable safe zone needed)
save(180, maskable=False, name="apple-touch-icon.png")
print("done")
