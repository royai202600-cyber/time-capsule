"""Cuts the three app fonts into small web pieces, so a browser only downloads the ones holding characters on screen.
The first piece holds every character the player screens use; the rest follow by how common they are (Big5 order).
Characters outside Big5 that we never use are left to the device's own font.
Only needed again if a font changes: a new character in the app simply comes from a later piece.

    python3 -m venv /tmp/fonts && /tmp/fonts/bin/pip install fonttools brotli
    /tmp/fonts/bin/python mobile/scripts/web-fonts.py
"""
import pathlib
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "fonts"
FONTS = {"NotoSerifTC": "noto-serif-tc", "NotoSansTC": "noto-sans-tc", "LXGWWenKaiTC": "lxgw-wenkai-tc"}


def chars(folder, pattern, skip=None):
    return {ord(c) for f in folder.rglob(pattern) if not (skip and skip in f.parts) for c in f.read_text("utf8")}


def big5(first, last):
    out = []
    for hi in range(first, last):
        for lo in [*range(0x40, 0x7F), *range(0xA1, 0xFF)]:
            try: out.append(ord(bytes([hi, lo]).decode("big5")))
            except (UnicodeDecodeError, TypeError): pass
    return out


latin = set(range(0x20, 0x250)) | set(range(0x2000, 0x2070)) | set(range(0x3000, 0x3040)) | set(range(0xFF00, 0xFF66))
screens = chars(ROOT / "src", "*.ts*", "admin")
content = chars(ROOT / "src", "*.ts*") | chars(ROOT.parent / "supabase" / "migrations", "*.sql")


def pieces(have):
    left = set(have)
    def take(want):
        got = [c for c in want if c in left]
        left.difference_update(got)
        return got
    yield take(sorted(latin | screens))
    yield take(sorted(content))
    for group, size in ((big5(0xA4, 0xC7), 300), (big5(0xC9, 0xFA), 600)):
        rest = take(dict.fromkeys(group))
        for i in range(0, len(rest), size): yield rest[i:i + size]


def ranges(codes):
    out, start, prev = [], None, None
    for c in sorted(codes) + [None]:
        if start is not None and c != prev + 1:
            out.append(f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}")
            start = c
        start = c if start is None else start
        prev = c
    return ",".join(out)


OUT.mkdir(parents=True, exist_ok=True)
for old in OUT.glob("*.woff2"): old.unlink()
css = []
for family, package in FONTS.items():
    source = next((ROOT / "node_modules" / "@expo-google-fonts" / package / "400Regular").glob("*.ttf"))
    for i, codes in enumerate(p for p in pieces(TTFont(source).getBestCmap()) if p):
        options = subset.Options(flavor="woff2", hinting=False, layout_features=["kern", "liga", "ccmp", "locl", "mark", "mkmk"])
        options.drop_tables += ["meta"]
        font = subset.load_font(str(source), options)
        cut = subset.Subsetter(options)
        cut.populate(unicodes=codes)
        cut.subset(font)
        name = f"{family}-{i}.woff2"
        subset.save_font(font, str(OUT / name), options)
        css.append(f"@font-face{{font-family:{family};font-display:swap;src:url(/fonts/{name}) format('woff2');unicode-range:{ranges(codes)}}}")
(OUT / "fonts.css").write_text("\n".join(css) + "\n")
