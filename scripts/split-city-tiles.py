"""Extract the ten pilot archives locally from the verified combined archive."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

CITIES = ("macau", "hong-kong", "taipei", "tokyo", "kyoto", "seoul",
          "singapore", "bangkok", "beijing", "kuala-lumpur")
EXPECTED = "8d690333d07a0da418ae1f18558ad6f912aa71828977c20963f9c475121c34fa"

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if hashlib.sha256(args.archive.read_bytes()).hexdigest() != EXPECTED:
        parser.error("Input differs from the documented November 7 pilot archive")
    polygons = json.loads((Path(__file__).resolve().parents[1] / "docs/design/public-sea-cities.geojson").read_text())["coordinates"]
    if len(polygons) != len(CITIES):
        parser.error("Coverage list changed")
    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.output) as staging:
        for city, polygon in zip(CITIES, polygons):
            region = Path(staging) / "coverage.geojson"
            region.write_text(json.dumps({"type": "Polygon", "coordinates": polygon}))
            archive = Path(staging) / (city + ".pmtiles")
            subprocess.run(["pmtiles", "extract", str(args.archive.resolve()), str(archive), "--region", str(region)], check=True)
            subprocess.run(["pmtiles", "verify", str(archive)], check=True)
            archive.replace(args.output / archive.name)
            print(city, (args.output / archive.name).stat().st_size)

if __name__ == "__main__":
    main()
