#!/usr/bin/env python3
"""Align the generated sprite test and build the offline review assets."""

import argparse
import json
from pathlib import Path
from statistics import median

from PIL import Image, ImageDraw, ImageFont

ART = Path(__file__).resolve().parents[1]
ROOT = ART.parents[1]
CHECKS = ART / "_checks/sprites"
WALK = ART / "sprites/walk"
KEEPER = ART / "sprites/keeper"
CANVAS = 1024
BASELINE = 900
FPS = 10
ALPHA_THRESHOLD = 64
PAPER = "#F6F8FB"
NAVY = "#16263F"
WALK_MASTER = ART / "characters/figure-01.png"
KEEPER_MASTER = ART / "characters/keeper.png"
WALK_POSES = ("Contact A", "Passing A", "Contact B", "Passing B")
KEEPER_POSES = ("Talk", "Yay", "Oops")
KEEPER_NAMES = ("keeper-talk-1", "keeper-yay-2", "keeper-oops-2")
PALETTE_POINTS = {
    # Hair, top and trousers, measured on the filled midtones of each pose.
    "figure-01.png": ((480, 218), (522, 422), (473, 679)),
    "figure-01-walk-a-1.png": ((480, 218), (523, 422), (542, 679)),
    "figure-01-walk-a-2.png": ((480, 204), (527, 408), (474, 679)),
    "figure-01-walk-a-3.png": ((480, 218), (526, 416), (552, 679)),
    "figure-01-walk-a-4.png": ((480, 204), (527, 408), (474, 679)),
    "figure-01-walk-b-1.png": ((480, 218), (523, 422), (542, 679)),
    "figure-01-walk-b-2.png": ((480, 204), (527, 408), (478, 679)),
    "figure-01-walk-b-3.png": ((480, 218), (526, 416), (557, 679)),
    "figure-01-walk-b-4.png": ((480, 204), (530, 408), (523, 678)),
    "keeper.png": ((459, 248), (443, 433), (473, 736)),
    "keeper-talk-1.png": ((454, 248), (444, 433), (475, 736)),
    "keeper-yay-2.png": ((451, 229), (455, 409), (475, 736)),
    "keeper-oops-2.png": ((473, 241), (448, 437), (471, 736)),
}


def read_image(path):
    with Image.open(path) as image:
        return image.convert("RGBA")


def alpha_bounds(image):
    return image.getchannel("A").point(lambda value: 255 if value >= ALPHA_THRESHOLD else 0).getbbox()


def raised_foot(pose):
    return 20 if pose == "Yay" else 0


def height(image):
    _, top, _, bottom = alpha_bounds(image)
    return bottom - top


def clean_alpha(image):
    # The generated fill is opaque. Remove speckle below 8/255 without
    # discarding the stronger antialias pixels along the ink outlines.
    alpha = image.getchannel("A").point(lambda value: value if value >= 8 else 0)
    image.putalpha(alpha)
    return image


def align(image, torso_x, target_height, baseline):
    image = clean_alpha(image)
    left, top, right, bottom = image.getchannel("A").getbbox()
    scale = target_height / height(image)
    if scale > 1:
        raise ValueError(f"Source silhouette cannot reach {target_height}px without upscaling")
    crop = image.crop((left, top, right, bottom))
    width, crop_height = (round(edge * scale) for edge in crop.size)
    resized = crop.resize((width, crop_height), Image.Resampling.LANCZOS)
    _, _, _, sole = alpha_bounds(resized)
    x = round(CANVAS / 2 - (torso_x - left) * scale)
    y = baseline - sole
    if x < 0 or y < 0 or x + width > CANVAS or y + crop_height > CANVAS:
        raise ValueError(f"Frame does not fit on the shared canvas at {x}, {y}")
    frame = Image.new("RGBA", (CANVAS, CANVAS))
    frame.alpha_composite(resized, (x, y))
    return frame, {"native_scale": round(scale, 4), "source_torso_x": torso_x, "torso_x": CANVAS // 2}


def sprite_name(method, index):
    return f"figure-01-walk-{method}-{index}.png"


def write_json(path, content):
    path.write_text(json.dumps(content, indent=2, ensure_ascii=False) + "\n")


def write_specs():
    common = {"canvas": CANVAS, "feet": [512, BASELINE], "facing": "right"}
    names = {method: [sprite_name(method, i) for i in range(1, 5)] for method in ("a", "b")}
    write_json(WALK / "figure-01-walk.json", {
        "frames": names["a"] + names["b"], "fps": FPS, "loop": True, **common,
        "variants": {method: {"frames": files, "webp_strip": f"figure-01-walk-{method}.webp"}
                     for method, files in names.items()},
    })
    write_json(KEEPER / "keeper.json", {
        "frames": [name + ".png" for name in KEEPER_NAMES], "loop": False, **common,
    })


def contact_sheet(path, title, images, labels):
    tile = 200
    sheet = Image.new("RGB", (tile * len(images), tile + 76), PAPER)
    draw = ImageDraw.Draw(sheet)
    heading = ImageFont.load_default(size=20)
    body = ImageFont.load_default(size=15)
    draw.text((16, 12), title, font=heading, fill=NAVY)
    for index, (frame, label) in enumerate(zip(images, labels, strict=True)):
        x = index * tile
        y = 35
        ground = y + round(BASELINE * tile / CANVAS)
        draw.line((x + 14, ground, x + tile - 14, ground), fill="#CCD7E4", width=1)
        resized = frame.resize((tile, tile), Image.Resampling.LANCZOS)
        sheet.paste(resized, (x, y), resized)
        draw.text((x + tile // 2, tile + 51), label, fill=NAVY, font=body, anchor="mm")
    sheet.save(path, optimize=True)


def walk_gif(images, path):
    width = 144
    tile = 240
    frames = []
    for frame in images:
        resized = frame.resize((tile, tile), Image.Resampling.LANCZOS)
        background = Image.new("RGB", (width, 205), PAPER)
        background.paste(resized, ((width - tile) // 2, -25), resized)
        frames.append(background)

    palette_source = Image.new("RGB", (width * len(frames), frames[0].height), PAPER)
    for index, frame in enumerate(frames):
        palette_source.paste(frame, (index * width, 0))
    palette = palette_source.quantize(colors=256)
    palette_frames = [frame.quantize(palette=palette, dither=Image.Dither.NONE) for frame in frames]
    palette_frames[0].save(path, save_all=True, append_images=palette_frames[1:],
                           duration=1000 // FPS, loop=0, optimize=False, disposal=2)


def webp_strip(images, path):
    cell = 256
    strip = Image.new("RGBA", (cell * len(images), cell))
    for index, frame in enumerate(images):
        strip.alpha_composite(frame.resize((cell, cell), Image.Resampling.LANCZOS), (index * cell, 0))
    path.parent.mkdir(parents=True, exist_ok=True)
    strip.save(path, quality=85, method=5)


def audit_geometry(image, master, baseline, alignment):
    left, top, right, bottom = alpha_bounds(image)
    alpha = image.getchannel("A")
    corners = [alpha.getpixel((x, y)) for y in (0, CANVAS - 1) for x in (0, CANVAS - 1)]
    master_height = height(master)
    delta = round(100 * (height(image) - master_height) / master_height, 3)
    assert image.size == (CANVAS, CANVAS) and corners == [0] * 4
    assert abs(delta) <= 2 and abs(bottom - baseline) <= 1
    assert abs(bottom - alpha_bounds(master)[3] + (BASELINE - baseline)) <= BASELINE * 0.02
    return {
        "size_px": list(image.size), "corners_alpha": corners,
        "visible_bounds_px": [left, top, right, bottom], "sole_line_px": bottom,
        "master_height_px": master_height, "height_px": height(image), "height_delta_percent": delta,
        **alignment,
    }


def palette_samples(image, name):
    regions = ("hair", "top", "trousers")
    samples = {}
    for region, (x, y) in zip(regions, PALETTE_POINTS[name], strict=True):
        patch = image.crop((x - 6, y - 6, x + 7, y + 7))
        pixels = [patch.getpixel((x, y)) for y in range(patch.height) for x in range(patch.width)]
        pixels = [pixel for pixel in pixels if pixel[3] >= 224]
        if len(pixels) < 160:
            raise ValueError(f"{name}: {region} palette sample spills outside the figure")
        samples[region] = {
            "center_px": [x, y],
            "rgb": [round(median(pixel[channel] for pixel in pixels)) for channel in range(3)],
        }
    return samples


def compare_palette(frame, filename, master_samples):
    samples = palette_samples(frame, filename)
    for region, sample in samples.items():
        sample["delta_rgb"] = [actual - original for actual, original in
                               zip(sample["rgb"], master_samples[region]["rgb"], strict=True)]
    return samples


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sources", type=Path, help="JSON map of image paths and measured torso x coordinates")
    args = parser.parse_args()
    sources = json.loads(args.sources.read_text())
    walk_master = read_image(WALK_MASTER)
    keeper_master = read_image(KEEPER_MASTER)
    strip = read_image(WALK / "_raw/figure-01-walk-a-strip.png")
    width, strip_height = strip.size
    assert (width, strip_height) == (1536, 1024)
    audit = {"alpha_threshold": ALPHA_THRESHOLD, "baseline_px": BASELINE, "frames": {}}
    walk_palette = palette_samples(walk_master, WALK_MASTER.name)
    keeper_palette = palette_samples(keeper_master, KEEPER_MASTER.name)
    palette = {"patch_size_px": 13, "masters": {"figure-01": walk_palette, "keeper": keeper_palette},
               "frames": {}}

    for method in ("a", "b"):
        frames = []
        for index, pose in enumerate(WALK_POSES, 1):
            filename = sprite_name(method, index)
            source = sources[Path(filename).stem]
            if method == "a":
                left = (index - 1) * width // 4
                right = index * width // 4
                raw = strip.crop((left, 0, right, strip_height))
            else:
                raw = read_image(source["path"])
            lift = 14 if pose.startswith("Passing") else 0
            frame, alignment = align(raw, source["torso_x"], height(walk_master) + lift, BASELINE)
            frame.save(WALK / filename, optimize=True)
            audit["frames"][filename] = audit_geometry(frame, walk_master, BASELINE, alignment)
            palette["frames"][filename] = compare_palette(frame, filename, walk_palette)
            frames.append(frame)
        contact_sheet(CHECKS / f"walk-{method}-contact.png", f"Figure 01 · Walk {method.upper()}",
                      [walk_master, *frames], ["Master", *WALK_POSES])
        walk_gif(frames, CHECKS / f"walk-{method}.gif")
        webp_strip(frames, ROOT / f"public/art/sprites/walk/figure-01-walk-{method}.webp")

    reactions = []
    for name, pose in zip(KEEPER_NAMES, KEEPER_POSES, strict=True):
        source = sources[name]
        baseline = BASELINE - raised_foot(pose)
        frame, alignment = align(read_image(source["path"]), source["torso_x"], height(keeper_master), baseline)
        filename = name + ".png"
        frame.save(KEEPER / filename, optimize=True)
        audit["frames"][filename] = audit_geometry(frame, keeper_master, baseline, alignment)
        palette["frames"][filename] = compare_palette(frame, filename, keeper_palette)
        reactions.append(frame)
    contact_sheet(CHECKS / "keeper-contact.png", "Letter Keeper",
                  [keeper_master, *reactions], ["Master", *KEEPER_POSES])
    write_specs()
    write_json(CHECKS / "geometry.json", audit)
    write_json(CHECKS / "palette.json", palette)


if __name__ == "__main__":
    main()
