#!/usr/bin/env python3
"""Align, palette-match and validate sprite masters; render the review media.

Run with a folder of built-in renders and a folder containing the seven original
test PNGs under their final names. Pillow, NumPy and SciPy are art-tool dependencies.
"""
import argparse
import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

ART = Path(__file__).resolve().parents[1]
REPO = ART.parents[1]
CHECKS = ART / "_checks/sprites"
CANVAS = 1024
BASELINE = 900
THRESHOLD = 64
PAPER = "#F6F8FB"
NAVY = "#16263F"
REGIONS = ("hair", "top", "trousers", "shoes")
RETAINED = {"figure-01-walk-1", "figure-01-walk-2", "figure-01-walk-3", "figure-01-walk-4",
            "keeper-talk-1", "keeper-yay-2", "keeper-oops-2"}
IDS = tuple(f"{i:02}" for i in range(1, 9))
KEEPER_CLIPS = (("talk", 2, 6, True), ("yay", 3, 5, False), ("oops", 2, 3, False))


@dataclass(frozen=True)
class Frame:
    clip: str
    name: str
    reference: str
    baseline: int = BASELINE
    height_offset: int = 0

    @property
    def path(self):
        return ART / "sprites" / self.clip / (self.name + ".png")


def batch_frames():
    for identity in IDS:
        for index in range(1, 5):
            yield Frame("walk", f"figure-{identity}-walk-{index}", f"characters/figure-{identity}.png",
                        height_offset=14 if index % 2 == 0 else 0)
        for index in range(1, 7):
            lift = 25 if index in (3, 6) else 0
            compress = -13 if index in (2, 5) else 0
            yield Frame("run", f"fight-{identity}-run-{index}", f"sprites/_references/fight-{identity}-standing.png",
                        BASELINE - lift, compress)
        for index in (1, 2):
            yield Frame("hit", f"fight-{identity}-hit-{index}", f"sprites/_references/fight-{identity}-standing.png",
                        height_offset=-13 if index == 1 else -3)
    for pose, count, _, _ in KEEPER_CLIPS:
        for index in range(1, count + 1):
            lift = 20 if pose == "yay" and index == 2 else 0
            compress = -14 if (pose, index) in {("yay", 1), ("oops", 1)} else 0
            yield Frame("keeper", f"keeper-{pose}-{index}", "characters/keeper.png", BASELINE - lift, compress)


def read(path):
    with Image.open(path) as image:
        return image.convert("RGBA")


def bounds(image):
    pixels = image.getchannel("A").point(lambda value: 255 if value >= THRESHOLD else 0)
    bbox = pixels.getbbox()
    if bbox is None:
        raise ValueError("Empty frame silhouette")
    return bbox


def height(image):
    _, top, _, bottom = bounds(image)
    return bottom - top


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def remove_alpha_noise(image):
    alpha = np.asarray(image.getchannel("A"))
    if np.any(alpha[[0, -1]][:, [0, -1]] >= THRESHOLD):
        raise ValueError("Generated background is opaque")
    labels, count = ndimage.label(alpha >= 32)
    if not count:
        raise ValueError("Generated sprite has empty alpha")
    areas = np.bincount(labels.ravel())
    areas[0] = 0
    foreground = ndimage.binary_dilation(labels == areas.argmax(), iterations=2)
    image.putalpha(Image.fromarray(np.where(foreground & (alpha >= 8), alpha, 0).astype(np.uint8)))
    return image


def torso_center(image):
    left, top, right, bottom = bounds(image)
    band = np.asarray(image.getchannel("A"))[
        top + round((bottom - top) * .42):top + round((bottom - top) * .54), left:right
    ] >= THRESHOLD
    centers = []
    for row in band:
        occupied = np.flatnonzero(row)
        if not len(occupied):
            continue
        spans = np.split(occupied, np.flatnonzero(np.diff(occupied) > 1) + 1)
        body = max(spans, key=len)
        centers.append((body[0] + body[-1]) / 2 + left)
    if not centers:
        raise ValueError("The torso crosses an empty band")
    return round(float(np.median(centers)))


def align(image, goal, baseline, center_override=None):
    image = remove_alpha_noise(image)
    source_height = height(image)
    # Very small rounding differences are acceptable within the measured
    # tolerance. Never enlarge a native image or its character.
    scale = min(goal / source_height, 1)
    if source_height < goal - 8:
        raise ValueError(f"Native silhouette {source_height}px is too short for a {goal}px pose without enlarging")
    center = center_override if center_override is not None else torso_center(image)
    left, top, right, bottom = image.getchannel("A").getbbox()
    cropped = image.crop((left, top, right, bottom))
    resized = cropped.resize(tuple(round(edge * scale) for edge in cropped.size), Image.Resampling.LANCZOS)
    x = round(CANVAS / 2 - (center - left) * scale)
    y = baseline - bounds(resized)[3]
    if x < 0 or y < 0 or x + resized.width > CANVAS or y + resized.height > CANVAS:
        raise ValueError(f"Could not fit silhouette and anchors on {CANVAS}px canvas")
    frame = Image.new("RGBA", (CANVAS, CANVAS))
    frame.alpha_composite(resized, (x, y))
    return frame, {"native_scale": round(scale, 5), "source_torso_x": center, "torso_x": CANVAS // 2}


def posed_sleeves(body, left, right, template):
    """Retain the same figure and neckline, using its own opposite arm gestures."""
    def keep(image, polygon):
        stencil = Image.new("L", image.size)
        ImageDraw.Draw(stencil).polygon([tuple(point) for point in polygon], fill=255)
        cutout = image.copy()
        cutout.putalpha(ImageChops.multiply(image.getchannel("A"), stencil.filter(ImageFilter.GaussianBlur(1))))
        return cutout

    result = Image.new("RGBA", body.size)
    result.alpha_composite(keep(left, template["left_arm"]), tuple(template["left_offset"]))
    result.alpha_composite(keep(right, template["right_arm"]), tuple(template["right_offset"]))
    result.alpha_composite(keep(body, template["body"]))
    return result


def join_counter_swing(target, donor, cut, dx):
    """Join a same-figure, same-side shoulder pose across the trousers."""
    dy = bounds(target)[1] - bounds(donor)[1]
    overlay = Image.new("RGBA", target.size)
    overlay.alpha_composite(donor, (dx, dy))
    weights = np.clip((cut + 6 - np.arange(CANVAS)) / 12, 0, 1)
    mask = np.broadcast_to(np.round(weights[:, None] * 255).astype(np.uint8), (CANVAS, CANVAS))
    return Image.composite(overlay, target, Image.fromarray(mask.copy()))


def join_support_leg(target, donor, repair):
    """Retain the new upper pose and seat the correct same-figure down step."""
    cut = repair["cut_y"]
    ground = bounds(target)[3]
    source_ground = bounds(donor)[3]
    scale = 1 - repair["compression_px"] / (source_ground - cut)
    shifted = donor.transform(donor.size, Image.Transform.AFFINE,
                              (1, 0, -repair["dx"], 0, 1 / scale, source_ground - ground / scale),
                              Image.Resampling.BICUBIC)
    source = np.asarray(shifted)
    x, y = np.meshgrid(np.arange(CANVAS), np.arange(CANVAS))
    leg_curve = np.exp(-np.square((y - (ground - 170)) / 70)) * 13
    if repair["left"]:
        delta = -leg_curve * np.clip((512 - x) / 28, 0, 1)
    else:
        delta = leg_curve * np.clip((x - 512) / 28, 0, 1)
    moved = np.stack([ndimage.map_coordinates(source[..., channel], (y, x - delta),
                                              order=1, mode="constant", prefilter=False)
                      for channel in range(4)], axis=-1)
    weight = np.clip((y - cut + 6) / 12, 0, 1)
    mask = Image.fromarray(np.round(weight * 255).astype(np.uint8))
    return Image.composite(Image.fromarray(moved), target, mask)


def sample_zones(box, keeper=False):
    left, top, right, bottom = box
    size = bottom - top
    bands = {
        "hair": (.025, .114, 414, 607),
        "top": (.315, .455, 449, 578),
        "trousers": (.65, .82, 403, 622),
        "shoes": (.935, .996, left, right),
    }
    if keeper:
        bands["hair"] = (.088, .161, 433, 490)
        bands["top"] = (.315, .465, 420, 494)
    return {name: (start_x, top + round(lo * size), end_x, top + round(hi * size))
            for name, (lo, hi, start_x, end_x) in bands.items()}


def zone_data(array, box, offset_x=0, offset_y=0):
    left, top, right, bottom = box
    left, right = max(0, left - offset_x), min(array.shape[1], right - offset_x)
    top, bottom = max(0, top - offset_y), min(array.shape[0], bottom - offset_y)
    patch = array[top:bottom, left:right]
    solid = np.nonzero(patch[..., 3] >= 220)
    if len(solid[0]) < 20:
        raise ValueError(f"No usable opaque color sample at {box}")
    return patch[solid][:, :3].astype(np.float32), (solid[0] + top, solid[1] + left)


def material_samples(array, box, name, offset_x=0, offset_y=0):
    colors, coords = zone_data(array, box, offset_x, offset_y)
    if name == "shoes":
        # Swatch the leather or canvas uppers. Light toe caps, laces,
        # sock/ankle pixels and the lowest ink do not describe that material.
        lightness = colors.mean(axis=1)
        shoe_upper = (lightness > 44) & (lightness < 145)
        if np.count_nonzero(shoe_upper) >= 20:
            colors = colors[shoe_upper]
            coords = tuple(axis[shoe_upper] for axis in coords)
    return colors, coords


def master_palette(master, keeper):
    rgba = np.asarray(master)
    return {name: np.median(material_samples(rgba, box, name)[0], axis=0)
            for name, box in sample_zones(bounds(master), keeper).items()}


def vertical_weight(rows, lo, hi, feather):
    return np.clip(np.minimum((rows - lo + feather) / feather, (hi + feather - rows) / feather), 0, 1)


def patch_match(frame, reference_colors, keeper):
    box = bounds(frame)
    left, top, right, bottom = frame.getchannel("A").getbbox()
    cropped = np.array(frame.crop((left, top, right, bottom)))
    colors = cropped[..., :3].astype(np.float32)
    y = (np.arange(top, bottom)[:, None] - box[1]) / (box[3] - box[1])
    weight_bands = ((0, .20, .035), (.22, .57, .065), (.51, .93, .06), (.77, 1.005, .04))
    accum = np.zeros_like(colors)
    weights = np.zeros(colors.shape[:2], dtype=np.float32)
    measurements = {}
    zones = sample_zones(box, keeper)
    points = {}
    for name, band in zip(REGIONS, weight_bands, strict=True):
        goal = reference_colors[name]
        samples, coords = material_samples(cropped, zones[name], name, left, top)
        distances = np.linalg.norm(samples - goal, axis=1)
        # Use a broad subset. Taking only the nearest individual pixels
        # would ignore a systematically darker garment with a few highlights.
        subset = distances <= np.quantile(distances, .64)
        original = np.median(samples[subset], axis=0)
        change = np.clip(goal - original, -36, 36)
        distance_to_material = np.linalg.norm(colors - original, axis=2)
        color_weight = np.clip((72 - distance_to_material) / 37, 0, 1)
        weight = (vertical_weight(y, *band) * color_weight).astype(np.float32)
        accum += weight[..., None] * change
        weights += weight
        points[name] = (coords[0][subset], coords[1][subset])
        measurements[name] = {
            "master_rgb": goal.round().astype(int).tolist(),
            "before_rgb": original.round().astype(int).tolist(),
            "sample_box_px": list(zones[name]),
            "offset_rgb": change.round().astype(int).tolist(),
        }
    corrected = colors + accum / np.maximum(weights[..., None], 1)
    cropped[..., :3] = np.clip(np.round(corrected), 0, 255).astype(np.uint8)
    for name, coords in points.items():
        after = np.median(cropped[coords][:, :3], axis=0)
        measurements[name]["after_rgb"] = after.round().astype(int).tolist()
        measurements[name]["residual_rgb"] = (after - reference_colors[name]).round().astype(int).tolist()
    output = Image.new("RGBA", frame.size)
    output.paste(Image.fromarray(cropped), (left, top))
    return output, measurements


def geometry(frame, spec, master, positioning):
    left, top, right, bottom = bounds(frame)
    alpha = frame.getchannel("A")
    corner_alpha = [alpha.getpixel((x, y)) for y in (0, CANVAS - 1) for x in (0, CANVAS - 1)]
    delta = 100 * (bottom - top - height(master)) / height(master)
    if frame.size != (CANVAS, CANVAS) or any(corner_alpha) or abs(delta) > 2 or abs(bottom - spec.baseline) > 1:
        raise ValueError(f"{spec.name}: canvas, height or sole mismatch: {frame.size}, {delta:.2f}%, {bottom}px")
    return {"size_px": list(frame.size), "corners_alpha": corner_alpha,
            "visible_bounds_px": [left, top, right, bottom], "sole_line_px": bottom,
            "height_px": bottom - top, "master_height_px": height(master), "height_delta_percent": round(delta, 3),
            **positioning}


def frame_names(prefix, count):
    return [f"{prefix}-{i}.png" for i in range(1, count + 1)]


def spec_data(frames, fps, loop, facing):
    return {"frames": frames, "fps": fps, "loop": loop, "canvas": CANVAS, "feet": [512, BASELINE],
            "facing": facing}


def export_specs():
    for identity in IDS:
        for clip, prefix, count, fps, loop, facing in (
                ("walk", f"figure-{identity}-walk", 4, 10, True, "right"),
                ("run", f"fight-{identity}-run", 6, 18, True, "back"),
                ("hit", f"fight-{identity}-hit", 2, 8, False, "back")):
            write_json(ART / "sprites" / clip / (prefix + ".json"),
                       spec_data(frame_names(prefix, count), fps, loop, facing))
    keep = {pose: {"frames": frame_names("keeper-" + pose, count), "fps": fps, "loop": loop}
            for pose, count, fps, loop in KEEPER_CLIPS}
    keep["oops"]["hold_last"] = True
    write_json(ART / "sprites/keeper/keeper.json", {
        "clips": keep, "canvas": CANVAS, "feet": [512, BASELINE], "facing": "right",
    })


def image_at_scale(frame, width, canvas_size, background):
    resized = frame.resize((canvas_size, canvas_size), Image.Resampling.LANCZOS)
    shoe_y = round(BASELINE * canvas_size / CANVAS)
    background.paste(resized, ((width - canvas_size) // 2, background.height - 12 - shoe_y), resized)


def contact_sheet(path, title, rows):
    columns = max(len(images) for _, images in rows)
    tile = 156
    tile_height = 148
    sheet = Image.new("RGB", (100 + columns * tile, 70 + len(rows) * tile_height), PAPER)
    draw = ImageDraw.Draw(sheet)
    draw.text((16, 12), title, font=ImageFont.load_default(size=23), fill=NAVY)
    labels = ImageFont.load_default(size=14)
    for index, (name, images) in enumerate(rows):
        row_y = 68 + index * tile_height
        draw.text((16, row_y + 56), name, font=labels, fill=NAVY)
        ratio = 110 / height(images[0][1])
        for column, (label, frame) in enumerate(images):
            x = 100 + tile * column
            backdrop = Image.new("RGB", (tile, tile_height - 21), PAPER)
            ImageDraw.Draw(backdrop).line((12, backdrop.height - 12, tile - 12, backdrop.height - 12),
                                         fill="#CFD9E6", width=1)
            image_at_scale(frame, tile, round(CANVAS * ratio), backdrop)
            sheet.paste(backdrop, (x, row_y))
            draw.text((x + tile // 2, row_y + tile_height - 20), label, fill=NAVY, font=labels, anchor="mt")
    sheet.save(path, optimize=True)


def export_gif(path, frames, fps, loop, dark=False, master_height=None):
    width, frame_height = (164, 202) if dark else (140, 138)
    standing_height = 174 if dark else 110
    edge = round(CANVAS * standing_height / (master_height or height(frames[0])))
    palette_source = Image.new("RGB", (width * len(frames), frame_height), PAPER)
    rendered = []
    for index, frame in enumerate(frames):
        background = Image.new("RGB", (width, frame_height), "#27354D" if dark else PAPER)
        image_at_scale(frame, width, edge, background)
        rendered.append(background)
        palette_source.paste(background, (index * width, 0))
    palette = palette_source.quantize(colors=256)
    quantized = [frame.quantize(palette=palette, dither=Image.Dither.NONE) for frame in rendered]
    durations = [10 * (round(100 * i / fps) - round(100 * (i - 1) / fps)) for i in range(1, len(frames) + 1)]
    quantized[0].save(path, save_all=True, append_images=quantized[1:], duration=durations,
                     optimize=False, disposal=2, **({"loop": 0} if loop else {}))


def export_media():
    gif_dir = CHECKS / "gifs"
    gif_dir.mkdir(exist_ok=True)
    for clip, count, fps, loop, labels in (
            ("walk", 4, 10, True, ("R contact", "R passing", "L contact", "L passing")),
            ("run", 6, 18, True, ("L contact", "L down", "Flight", "R contact", "R down", "Flight")),
            ("hit", 2, 8, False, ("Jolt", "Recover"))):
        rows = []
        for identity in IDS:
            prefix = f"figure-{identity}-walk" if clip == "walk" else f"fight-{identity}-{clip}"
            ref = (f"characters/figure-{identity}.png" if clip == "walk"
                   else f"sprites/_references/fight-{identity}-standing.png")
            master = read(ART / ref)
            frames = [read(ART / "sprites" / clip / name) for name in frame_names(prefix, count)]
            rows.append((f"Figure {identity}", [("Master", master), *zip(labels, frames, strict=True)]))
            export_gif(gif_dir / f"{prefix}.gif", frames, fps, loop, dark=clip != "walk", master_height=height(master))
            if clip == "walk":
                strip = Image.new("RGBA", (256 * count, 256))
                for index, frame in enumerate(frames):
                    strip.alpha_composite(frame.resize((256, 256), Image.Resampling.LANCZOS), (index * 256, 0))
                output = REPO / "public/art/sprites/walk" / f"{prefix}.webp"
                output.parent.mkdir(parents=True, exist_ok=True)
                strip.save(output, quality=85, method=5)
        contact_sheet(CHECKS / f"{clip}-contact.png", f"Time Capsule · {clip.title()}", rows)

    keeper = read(ART / "characters/keeper.png")
    keeper_row = [("Master", keeper)]
    for pose, count, fps, loop in KEEPER_CLIPS:
        frames = [read(ART / "sprites/keeper" / name) for name in frame_names("keeper-" + pose, count)]
        keeper_row.extend((f"{pose.title()} {index}", image) for index, image in enumerate(frames, 1))
        export_gif(gif_dir / f"keeper-{pose}.gif", frames, fps, loop, master_height=height(keeper))
    contact_sheet(CHECKS / "keeper-contact.png", "Time Capsule · Letter Keeper", [("Keeper", keeper_row)])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("generated", type=Path)
    parser.add_argument("retained", type=Path)
    parser.add_argument("--center-overrides", type=Path)
    parser.add_argument("--available-only", action="store_true")
    args = parser.parse_args()

    overrides = json.loads(args.center_overrides.read_text()) if args.center_overrides else {}
    adjustments_file = CHECKS / "pose-adjustments.json"
    adjustments = json.loads(adjustments_file.read_text()) if adjustments_file.is_file() else {}
    sleeve_templates = adjustments.get("sleeve_templates", {})
    counter_swings = adjustments.get("counter_swings", {})
    support_legs = adjustments.get("support_legs", {})
    measurements = {}
    colors = {}
    issues = []
    references = {}
    specs = {frame.name: frame for frame in batch_frames()}

    def input_path(spec):
        retained = spec.name in RETAINED
        return (args.retained if retained else args.generated) / (spec.name + ".png")

    def align_input(spec, master):
        image = read(input_path(spec))
        if spec.name in RETAINED:
            return image, {"native_scale": 1, "torso_x": 512, "retained_test_frame": True}
        standing_height = height(master)
        # Reserve two pixels for the resampler's alpha-bound rounding.
        allowed_offset = int(standing_height * .02) - 2
        offset = max(-allowed_offset, min(allowed_offset, spec.height_offset))
        return align(image, standing_height + offset, spec.baseline, overrides.get(spec.name))

    for spec in specs.values():
        if not input_path(spec).is_file():
            if not args.available_only:
                issues.append(f"{spec.name}: generated input missing")
            continue
        try:
            keeper = spec.clip == "keeper"
            if spec.reference not in references:
                master = read(ART / spec.reference)
                references[spec.reference] = (master, master_palette(master, keeper))
            master, reference_colors = references[spec.reference]
            aligned, positioning = align_input(spec, master)
            if repair := counter_swings.get(spec.name):
                donor_spec = specs[repair["donor"]]
                if donor_spec.reference != spec.reference:
                    raise ValueError("Counter-swing donor must use the same character")
                donor, _ = align_input(donor_spec, master)
                if sleeve_name := repair.get("sleeves"):
                    template = sleeve_templates[sleeve_name]
                    left, _ = align_input(specs[template["left_pose"]], master)
                    right, _ = align_input(specs[template["right_pose"]], master)
                    donor = posed_sleeves(donor, left, right, template)
                    positioning["arm_pose_sources"] = [template["left_pose"], template["right_pose"]]
                aligned = join_counter_swing(aligned, donor, repair["cut_y"], repair["dx"])
                positioning["counter_swing_donor"] = donor_spec.name
            if repair := support_legs.get(spec.name):
                donor_spec = specs[repair["donor"]]
                if donor_spec.reference != spec.reference:
                    raise ValueError("Support-leg donor must use the same character")
                donor, _ = align_input(donor_spec, master)
                aligned = join_support_leg(aligned, donor, repair)
                positioning["support_leg_donor"] = donor_spec.name
            frame, sampled = patch_match(aligned, reference_colors, keeper)
            measured = geometry(frame, spec, master, positioning)
            spec.path.parent.mkdir(parents=True, exist_ok=True)
            frame.save(spec.path, optimize=True)
            measurements[spec.name] = measured
            colors[spec.name] = sampled
        except (ValueError, OSError) as error:
            issues.append(f"{spec.name}: {error}")

    checks = {"threshold_alpha": THRESHOLD, "ground_y_px": BASELINE, "frames": measurements, "issues": issues}
    write_json(CHECKS / "geometry.json", checks)
    write_json(CHECKS / "palette.json", {"regions": list(REGIONS), "frames": colors})
    print(f"{len(measurements)} aligned and sampled; {len(issues)} geometry or source errors")
    for issue in issues:
        print(issue)
    if issues:
        raise SystemExit(1)
    if not args.available_only:
        export_specs()
        export_media()


if __name__ == "__main__":
    main()
