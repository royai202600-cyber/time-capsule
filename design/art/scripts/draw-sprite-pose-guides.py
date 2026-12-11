#!/usr/bin/env python3
"""Draw the four grey mannequin guides for Figure 01's sprite test."""

from pathlib import Path

from PIL import Image, ImageDraw

ART = Path(__file__).resolve().parents[1]
GROUND = 900


def capsule(draw, points, width, fill):
    radius = width // 2
    draw.line(points, fill=fill, width=width, joint="curve")
    for x, y in points:
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=fill)


def draw_guide(destination, height, near_leg, far_leg, near_arm, far_arm, rise):
    image = Image.new("RGBA", (1024, 1024))
    draw = ImageDraw.Draw(image)
    draw.line((305, GROUND, 719, GROUND), fill="#d4d4d4", width=2)
    head_top = GROUND - height - rise
    shoulder = 388 - rise
    hip = 548 - rise
    far = "#999999"
    near = "#646464"

    capsule(draw, [(554, shoulder), *far_arm], 37, far)
    capsule(draw, [(546, hip), far_leg[0]], 43, far)
    capsule(draw, list(far_leg), 34, far)
    capsule(draw, [(491, hip), near_leg[0]], 48, near)
    capsule(draw, list(near_leg), 38, near)
    draw.rounded_rectangle((452, shoulder - 28, 572, hip + 34), radius=40, fill="#7c7c7c")
    capsule(draw, [(513, shoulder), (517, head_top + 139)], 40, "#7c7c7c")
    draw.ellipse((446, head_top, 583, head_top + 169), fill="#777777")
    draw.polygon([(570, head_top + 67), (598, head_top + 94), (574, head_top + 110)], fill="#777777")
    capsule(draw, [(469, shoulder), *near_arm], 39, near)
    image.save(destination, optimize=True)


def main():
    with Image.open(ART / "characters/figure-01.png") as master:
        _, top, _, bottom = master.getchannel("A").point(lambda a: 255 if a >= 64 else 0).getbbox()
    directory = ART / "sprites/walk/_raw"
    directory.mkdir(parents=True, exist_ok=True)
    # Each leg ends at the toe. The last segment gives the shoe its angle.
    poses = [
        (((542, 720), (606, 881), (660, 861)), ((470, 719), (425, 837), (446, 883)),
         ((439, 491), (414, 585)), ((584, 484), (616, 553)), 0),
        (((505, 712), (501, 881), (551, 881)), ((587, 687), (548, 790), (591, 807)),
         ((462, 488), (473, 570)), ((562, 478), (571, 559)), 15),
        (((463, 719), (412, 834), (438, 881)), ((589, 716), (625, 883), (664, 861)),
         ((509, 469), (567, 538)), ((524, 484), (481, 568)), 0),
        (((573, 686), (533, 795), (577, 813)), ((531, 709), (522, 883), (570, 883)),
         ((475, 489), (496, 569)), ((548, 484), (537, 566)), 15),
    ]
    for index, pose in enumerate(poses, 1):
        draw_guide(directory / f"figure-01-walk-b-guide-{index}.png", bottom - top, *pose)


if __name__ == "__main__":
    main()
