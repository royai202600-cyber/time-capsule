#!/usr/bin/env python3
"""Render issue #292's size, background, rim and lettering comparisons."""

import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ART = Path(__file__).resolve().parents[1]
REPO = ART.parent.parent
REVIEW = ART / "stickers" / "review"
PAPER = "#F6F8FB"
WOOD = "#8A5A3B"
NAVY = "#16263F"
PLUM = "#6E2B3F"
SIZES = (56, 90, 150)

CITIES = {
    "Taipei": ("bubble-tea", "pineapple-cake", "sky-lantern", "soup-dumplings", "beef-noodles", "taipei-101"),
    "Hong Kong": ("bolo-bun", "tram", "egg-waffle", "milk-tea", "harbour-ferry", "har-gow"),
    "Macau": ("egg-tart", "rooster", "st-pauls", "pork-chop-bun", "almond-cookie", "pedicab"),
    "Singapore": ("merlion", "kaya-toast", "chilli-crab", "orchid", "durian", "ice-kacang"),
}

# Lettering for review only. A slash in the draft marks alternative forms.
PHRASES = {
    "phrase-zan": "讚！",
    "phrase-to-sia": "多謝",
    "phrase-tsiah-pa-bue": "食飽未？",
    "phrase-koo-tsui": "古錐",
    "phrase-add-oil": "加油！",
    "phrase-m-goi": "唔該",
    "phrase-do-ze": "多謝",
    "phrase-yum-cha": "飲茶",
    "phrase-obrigado": "Obrigado\nObrigada",
    "phrase-bom-dia": "Bom dia",
    "phrase-hou-zeng": "好正！",
    "phrase-saudade": "Saudade",
    "phrase-can-lah": "Can lah!",
    "phrase-shiok": "Shiok!",
    "phrase-terima-kasih": "Terima\nkasih",
    "phrase-chope": "Chope!",
}


def load_asset(sticker_id):
    path = REPO / f"public/art/stickers/sticker-{sticker_id}.webp"
    return Image.open(path).convert("RGBA")


def label_font(size):
    path = Path("/System/Library/Fonts/Supplemental/Arial.ttf")
    return ImageFont.truetype(str(path), size) if path.exists() else ImageFont.load_default(size)


def letter(art, words, box, chinese_font, latin_font):
    x, y, w, h = [box[key] * art.width / 1024 for key in ("x", "y", "w", "h")]
    lines = words.splitlines()
    font_path = chinese_font if ord(words[0]) > 0x2E80 else latin_font
    draw = ImageDraw.Draw(art)
    spacing = max(3, int(h * 0.06))
    font_size = int(h * 0.75)
    while True:
        font = ImageFont.truetype(font_path, font_size)
        left, top, right, bottom = draw.multiline_textbbox(
            (0, 0), words, font=font, spacing=spacing, align="center"
        )
        if right - left <= w * 0.94 and bottom - top <= h * 0.92:
            break
        font_size -= 1
    draw.multiline_text(
        (x + (w - right - left) / 2, y + (h - bottom - top) / 2),
        "\n".join(lines), fill=PLUM, font=font, spacing=spacing, align="center"
    )
    return art


def tile(art, size, rim):
    art = art.resize((size, size), Image.Resampling.LANCZOS)
    if not rim:
        return art

    amount = max(1, round(size * 0.03))
    alpha = art.getchannel("A")
    rim_alpha = alpha.filter(ImageFilter.MaxFilter(2 * amount + 1))
    outline = Image.new("RGBA", art.size, "white")
    outline.putalpha(rim_alpha)
    drop_shadow = Image.new("RGBA", art.size, PLUM)
    drop_shadow.putalpha(rim_alpha.filter(ImageFilter.GaussianBlur(amount * 0.9)).point(lambda a: a // 4))
    output = Image.new("RGBA", art.size)
    output.alpha_composite(drop_shadow, (0, amount))
    output.alpha_composite(outline)
    output.alpha_composite(art)
    return output


def sheet(filename, title, groups, assets, background=PAPER, rim=False, sizes=SIZES):
    columns = max(len(ids) for _, ids in groups)
    label_width = 123
    cell_width = max(76, max(sizes) + 8)
    width = label_width + columns * cell_width + 15
    height = 60 + sum(50 + (size + 27) * len(groups) for size in sizes)
    image = Image.new("RGBA", (width, height), background)
    ink = NAVY if background == PAPER else PAPER
    draw = ImageDraw.Draw(image)
    draw.text((18, 11), title, fill=ink, font=label_font(26))
    y = 53
    for size in sizes:
        draw.text((18, y), f"{size} px", fill=ink, font=label_font(20))
        y += 32
        for city, ids in groups:
            draw.text((18, y + size / 2 - 8), city, fill=ink, font=label_font(15))
            for column, sticker_id in enumerate(ids):
                center = label_width + column * cell_width + cell_width // 2
                image.alpha_composite(tile(assets[sticker_id], size, rim), (center - size // 2, y))
                label = sticker_id.removeprefix("phrase-").replace("-", " ")
                draw.text((center, y + size + 1), label, fill=ink, font=label_font(10 if cell_width < 100 else 12), anchor="mt")
            y += size + 27
        y += 18
    image.convert("RGB").save(REVIEW / filename, quality=90, method=6)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chinese-font", required=True, help="LXGW WenKai TC Bold font file")
    parser.add_argument("--latin-font", required=True, help="Kalam Bold font file")
    args = parser.parse_args()
    manifest = json.loads((ART / "manifest.json").read_text())
    entries = {
        Path(entry["path"]).stem.removeprefix("sticker-"): entry["sticker_content"]
        for entry in manifest if "sticker_content" in entry
    }
    launch = [(city, [*base, *(key for key, data in entries.items() if data["city"] == city
                               and data["set"] == "launch")]) for city, base in CITIES.items()]
    assets = {key: load_asset(key) for key in set(entries).union(*CITIES.values())}
    for background, surface in ((PAPER, "paper"), (WOOD, "wood")):
        for rim, edge in ((False, "bare"), (True, "rim")):
            mode = "white die-cut rim" if rim else "bare artwork"
            sheet(f"sticker-content-{edge}-{surface}.webp",
                  f"City stickers · #278 on the left · {mode} on {surface}", launch, assets, background, rim)

    sheet("sticker-content-56.webp", "City stickers at 56 px · #278 on the left",
          launch, assets, WOOD, True, sizes=(56,))

    previews = {key: letter(assets[key].copy(), PHRASES[key], data["bubbleTextBox"],
                            args.chinese_font, args.latin_font)
                for key, data in entries.items() if data["kind"] == "phrase"}
    phrase_rows = [(city, [key for key in previews if entries[key]["city"] == city]) for city in CITIES]
    sheet("sticker-content-lettering.webp", "Phrase stickers · lettering preview", phrase_rows, previews)

    reserve_rows = [(city, [key for key, data in entries.items() if data["city"] == city
                            and data["set"] == "reserve"]) for city in CITIES]
    if any(ids for _, ids in reserve_rows):
        for background, surface in ((PAPER, "paper"), (WOOD, "wood")):
            for rim, edge in ((False, "bare"), (True, "rim")):
                mode = "white die-cut rim" if rim else "bare artwork"
                sheet(f"sticker-content-reserve-{edge}-{surface}.webp",
                      f"Reserve stickers · {mode} on {surface}", reserve_rows, assets, background, rim)


if __name__ == "__main__":
    main()
