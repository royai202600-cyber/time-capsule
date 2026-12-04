"""Build local PMTiles from the city outlines. Requires go-pmtiles and local PostGIS."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

BORDERS = Path(__file__).resolve().parent / "data" / "city-borders"
SOURCE = "https://build.protomaps.com/20261203.pmtiles"

def extract(border, output, source):
    geometry = json.loads(border.read_text())["geometry"]
    sql = "SELECT extensions.ST_AsGeoJSON(extensions.ST_Buffer(extensions.ST_SetSRID(extensions.ST_GeomFromGeoJSON($geo$" + json.dumps(geometry) + "$geo$),4326)::extensions.geography, 500)::extensions.geometry, 9);"
    region = subprocess.check_output(
        ["docker", "exec", "-i", "supabase_db_time-capsule", "psql", "-XAtq", "-v", "ON_ERROR_STOP=1", "-U", "postgres"],
        input=sql.encode(),
    )
    with tempfile.TemporaryDirectory(dir=output) as temp:
        boundary = Path(temp) / "region.geojson"
        boundary.write_bytes(region)
        archive = Path(temp) / (border.stem + ".pmtiles")
        subprocess.run(["pmtiles", "extract", source, str(archive), "--region", str(boundary)], check=True)
        subprocess.run(["pmtiles", "verify", str(archive)], check=True)
        archive.replace(output / archive.name)
        print(border.stem, (output / archive.name).stat().st_size, flush=True)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--source", default=SOURCE)
    parser.add_argument("--city", choices=sorted(p.stem for p in BORDERS.glob("*.geojson")))
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    for border in sorted(BORDERS.glob((args.city or "*") + ".geojson")):
        extract(border, args.output, args.source)

if __name__ == "__main__":
    main()
