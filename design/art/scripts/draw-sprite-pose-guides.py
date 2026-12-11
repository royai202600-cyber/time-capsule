#!/usr/bin/env python3
"""Build the grey pose guides and the fight rig's standing references."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

ART = Path(__file__).resolve().parents[1]
REFERENCES = ART / "sprites/_references"
GROUND = 900
ALPHA = 64
IDS = tuple(f"{i:02}" for i in range(1, 9))

# Anatomical right and left, as seen from the rear. In the walk view
# anatomical right is the near side. Each limb lists middle, end and shoe/toe.
WALK = (
    (((542, 720), (606, 881), (660, 861)), ((470, 719), (425, 837), (446, 883)),
     ((439, 491), (414, 585)), ((584, 484), (616, 553)), 0),
    (((505, 712), (501, 881), (551, 881)), ((587, 687), (548, 790), (591, 807)),
     ((462, 488), (473, 570)), ((562, 478), (571, 559)), 15),
    (((463, 719), (412, 834), (438, 881)), ((589, 716), (625, 883), (664, 861)),
     ((509, 469), (567, 538)), ((524, 484), (481, 568)), 0),
    (((573, 686), (533, 795), (577, 813)), ((531, 709), (522, 883), (570, 883)),
     ((475, 489), (496, 569)), ((548, 484), (537, 566)), 15),
)
KEEPER = {
    "talk-2": (((478, 730), (457, 881), (431, 875)), ((551, 727), (548, 883), (584, 881)),
               ((438, 498), (431, 590)), ((580, 500), (623, 524)), 0),
    "yay-1": (((441, 738), (456, 881), (427, 872)), ((580, 740), (558, 883), (597, 874)),
              ((441, 547), (476, 450)), ((594, 544), (552, 454)), -37),
    "yay-3": (((482, 730), (453, 881), (428, 873)), ((547, 730), (557, 883), (584, 875)),
              ((426, 421), (384, 389)), ((609, 429), (651, 391)), -12),
    "oops-1": (((469, 727), (453, 881), (431, 872)), ((550, 727), (554, 883), (582, 874)),
               ((435, 493), (484, 430)), ((591, 490), (542, 426)), -15),
}

# Back-view guides give the kicked sole a broad oval and distinguish the
# shorter receding arm from the elbow returning toward the viewer.
# Plans 4–6 are drawn independently. Their shoulder, elbow and shoe offsets
# preserve the counter-swing and avoid flipping any rendered character.
RUN = (
    (((574, 735), (591, 700), (585, 675)), ((476, 716), (471, 881), (474, 880)),
     ((571, 452), (564, 404)), ((436, 485), (463, 536)), 0, "right"),
    (((566, 752), (589, 769), (591, 744)), ((453, 729), (474, 881), (480, 881)),
     ((567, 466), (563, 412)), ((434, 506), (462, 554)), -32, "right"),
    (((566, 700), (574, 660), (567, 636)), ((468, 707), (452, 856), (451, 854)),
     ((578, 459), (562, 415)), ((450, 467), (478, 515)), 25, "right"),
    (((546, 716), (553, 881), (549, 880)), ((449, 737), (426, 700), (433, 676)),
     ((591, 487), (569, 537)), ((453, 448), (459, 399)), 0, "left"),
    (((571, 732), (550, 881), (544, 881)), ((460, 753), (434, 773), (431, 744)),
     ((586, 505), (562, 561)), ((458, 466), (464, 416)), -32, "left"),
    (((552, 708), (571, 856), (574, 854)), ((455, 701), (448, 661), (453, 635)),
     ((581, 467), (551, 515)), ((447, 458), (464, 413)), 25, "left"),
)
HIT = (
    (((553, 721), (557, 881), (561, 878)), ((470, 720), (467, 881), (462, 878)),
     ((565, 474), (540, 434)), ((458, 475), (483, 435)), -43, ""),
    (((551, 721), (565, 881), (567, 878)), ((473, 709), (464, 849), (461, 846)),
     ((587, 477), (563, 526)), ((446, 476), (465, 532)), -10, ""),
)


def rgba(path):
    with Image.open(path) as source:
        return source.convert("RGBA")


def bounds(image):
    return image.getchannel("A").point(lambda v: 255 if v >= ALPHA else 0).getbbox()


def capsule(draw, points, width, fill):
    radius = width // 2
    draw.line(points, fill=fill, width=width, joint="curve")
    for x, y in points:
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=fill)


def draw_pose(path, height, pose, back=False):
    right_leg, left_leg, right_arm, left_arm, rise, *kicked = pose
    ratio = height / 730

    def point(x, y):
        return x, round(GROUND - (GROUND - y) * ratio)

    def limb(points, width, color):
        capsule(draw, [point(*xy) for xy in points], width, color)

    image = Image.new("RGBA", (1024, 1024))
    draw = ImageDraw.Draw(image)
    path.parent.mkdir(parents=True, exist_ok=True)
    draw.line((307, GROUND, 717, GROUND), fill="#d4d4d4", width=2)
    shoulder = 388 - rise
    hip = 548 - rise
    crown = 170 - rise
    right_hip, left_hip = (548, 476) if back else (491, 546)
    right_shoulder, left_shoulder = (566, 458) if back else (469, 554)
    for side, x, leg, shade in (("left", left_hip, left_leg, "#999999"),
                                ("right", right_hip, right_leg, "#646464")):
        limb([(x, hip), leg[0]], 44, shade)
        limb(leg, 36, shade)
        if back and kicked == [side]:
            sx, sy = point(*leg[-1])
            draw.ellipse((sx - 23, sy - 26, sx + 22, sy + 25), fill="#b7b7b7", outline=shade, width=3)
    limb([(left_shoulder, shoulder), *left_arm], 37, "#999999")
    draw.rounded_rectangle((*point(452, shoulder - 28), *point(572, hip + 34)), radius=38, fill="#7c7c7c")
    limb([(512, shoulder), (512, crown + 139)], 40, "#7c7c7c")
    draw.ellipse((*point(446, crown), *point(583, crown + 169)), fill="#777777")
    if not back:
        draw.polygon([point(570, crown + 67), point(598, crown + 94), point(574, crown + 110)], fill="#777777")
    limb([(right_shoulder, shoulder), *right_arm], 39, "#646464")

    image.save(path, optimize=True)


def standing_rig(identity, rig):
    path = REFERENCES / f"fight-{identity}-standing.png"
    image = Image.new("RGBA", (1024, 1024))
    for layer in rig["pose_layers"]["idle"]:
        image.alpha_composite(rgba(ART / f"characters/fight-{identity}-{layer}.png"))
    image.save(path, optimize=True)
    return image


def main():
    REFERENCES.mkdir(parents=True, exist_ok=True)
    entries = {entry["path"]: entry for entry in json.loads((ART / "manifest.json").read_text())}
    for identity in IDS:
        figure = rgba(ART / f"characters/figure-{identity}.png")
        _, top, _, bottom = bounds(figure)
        if identity != "01":  # The original four Walk B guides are kept byte-for-byte.
            for index, pose in enumerate(WALK, 1):
                draw_pose(REFERENCES / f"figure-{identity}-walk-{index}-guide.png", bottom - top, pose)
        rig = entries[f"design/art/characters/fight-{identity}.png"]
        _, top, _, bottom = bounds(standing_rig(identity, rig))
        for clip, poses in (("run", RUN), ("hit", HIT)):
            for index, pose in enumerate(poses, 1):
                draw_pose(REFERENCES / f"fight-{identity}-{clip}-{index}-guide.png", bottom - top, pose, back=True)
    _, top, _, bottom = bounds(rgba(ART / "characters/keeper.png"))
    for name, pose in KEEPER.items():
        draw_pose(REFERENCES / f"keeper-{name}-guide.png", bottom - top, pose)


if __name__ == "__main__":
    main()
