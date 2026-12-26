#!/usr/bin/env python3
"""Give the app a new name everywhere it is shown:

    python3 scripts/rename-app.py "新名字" "New Name"

The screens read mobile/src/appName.json. The pages and settings below can't, so this rewrites them.
It doesn't touch the web address, the app store id (app.timecapsule.mobile) or the timecapsule:// link.
Those need a decision of their own, and the store id can never change after the first release.
Letters are still called 時光膠囊 / time capsules in the letter screens: that is the thing, not the app.
"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
NAME = ROOT / "mobile/src/appName.json"
FILES = ["mobile/app.json", "mobile/public/index.html", "mobile/public/privacy/index.html", "mobile/public/terms/index.html",
         "mobile/public/support/index.html", "supabase/templates/code.html", "supabase/config.toml"]

if len(sys.argv) != 3 or not all(a.strip() for a in sys.argv[1:]):
    sys.exit(__doc__)
old, new = json.loads(NAME.read_text()), {"zh": sys.argv[1].strip(), "en": sys.argv[2].strip()}
if any(c in n for n in new.values() for c in "<>\"&\\"):
    sys.exit("The name can't contain < > & \" or \\.")
for name in FILES:
    path = ROOT / name
    text = path.read_text()
    changed = text.replace(old["zh"], new["zh"]).replace(old["en"].upper(), new["en"].upper()).replace(old["en"], new["en"])
    path.write_text(changed)
    print(f"{name}: {'changed' if changed != text else 'nothing to change'}")
NAME.write_text(json.dumps(new, ensure_ascii=False) + "\n")
print("Next: python3 mobile/scripts/web-fonts.py if the name uses a new character, then run the tests.")
