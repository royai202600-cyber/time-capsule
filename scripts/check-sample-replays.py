"""Check the seven sample courses against OSM ways and multipolygons.

Run with Python and Shapely 2: python3 scripts/check-sample-replays.py /path/to/osm-cache
Missing .osm extracts are downloaded from the OpenStreetMap map API.
"""
import argparse
import json
from pathlib import Path
import urllib.request
import xml.etree.ElementTree as ET

from shapely.geometry import LineString, Point, Polygon, box, shape
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[1]
SAMPLES = ROOT / "mobile/src/services/samples/footRuns.json"
BORDERS = ROOT / "scripts/data/city-borders"
MAIN_ROADS = {
    "motorway", "trunk", "primary", "secondary", "tertiary",
    "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link",
}
# Bounds include a margin around each course so nearby polygons are loaded.
COURSES = {
    "taipei": ("taipei", (121.5556, 25.0410, 121.5662, 25.0470)),
    "hongkong": ("hong-kong", (114.1665, 22.2974, 114.1726, 22.3040)),
    "macau": ("macau", (113.5373, 22.1908, 113.5480, 22.1970)),
    "singapore": ("singapore", (103.8591, 1.2760, 103.8702, 1.2873)),
    "tokyo": ("tokyo", (139.7654, 35.7107, 139.7763, 35.7229)),
    "seoul": ("seoul", (127.0333, 37.5392, 127.0460, 37.5489)),
    "beijing": ("beijing", (116.4720, 39.9310, 116.4870, 39.9430)),
}


def read_osm(cache, key, bounds):
    cache.mkdir(parents=True, exist_ok=True)
    path = cache / f"{key}.osm"
    if not path.exists():
        bbox = ",".join(map(str, bounds))
        request = urllib.request.Request(
            f"https://api.openstreetmap.org/api/0.6/map?bbox={bbox}",
            headers={"User-Agent": "Time Capsule sample replay geometry check"},
        )
        with urllib.request.urlopen(request, timeout=45) as response:
            content = response.read()
        ET.fromstring(content)
        path.write_bytes(content)
    return ET.parse(path).getroot()


def tags(element):
    return {tag.get("k"): tag.get("v") for tag in element.findall("tag")}


def obstacle(tags):
    if any(tags.get(key) not in (None, "no") for key in ("building", "building:part")):
        return "buildings"
    if (
        tags.get("natural") in ("water", "wetland", "bay")
        or "water" in tags
        or tags.get("waterway") in ("riverbank", "dock")
        or tags.get("landuse") in ("reservoir", "basin")
    ):
        return "water"
    return None


def osm_geometry(root):
    nodes = {node.get("id"): (float(node.get("lon")), float(node.get("lat"))) for node in root.findall("node")}
    ways = {}
    shapes = {"buildings": [], "water": []}
    roads = []
    crossings = [
        Point(nodes[node.get("id")])
        for node in root.findall("node")
        if tags(node).get("highway") == "crossing"
    ]
    for way in root.findall("way"):
        refs = [node.get("ref") for node in way.findall("nd")]
        if len(refs) < 2 or any(ref not in nodes for ref in refs):
            continue
        coordinates = [nodes[ref] for ref in refs]
        ways[way.get("id")] = coordinates
        attributes = tags(way)
        if attributes.get("highway") in MAIN_ROADS:
            roads.append(LineString(coordinates))
        if attributes.get("footway") == "crossing":
            crossings.append(LineString(coordinates))
        kind = obstacle(attributes)
        if kind and len(refs) >= 4 and refs[0] == refs[-1]:
            shapes[kind].append(Polygon(coordinates).buffer(0))

    for relation in root.findall("relation"):
        attributes = tags(relation)
        kind = obstacle(attributes)
        if not kind or attributes.get("type") != "multipolygon":
            continue
        rings = {"outer": [], "inner": []}
        for member in relation.findall("member"):
            role = member.get("role") or "outer"
            coordinates = ways.get(member.get("ref"))
            if member.get("type") == "way" and role in rings and coordinates:
                rings[role].append(LineString(coordinates))
        outer = unary_union(list(polygonize(rings["outer"])))
        if not outer.is_empty:
            inner = unary_union(list(polygonize(rings["inner"])))
            shapes[kind].append(outer.difference(inner))

    return {kind: STRtree(geometries) for kind, geometries in shapes.items()}, STRtree(roads), STRtree(crossings)


def check_course(course, city, root):
    boundary = json.loads((BORDERS / f"{city}.geojson").read_text())
    covered = shape(boundary["geometry"])
    bounds = root.find("bounds")
    source = box(*(float(bounds.attrib[key]) for key in ("minlon", "minlat", "maxlon", "maxlat")))
    trees, roads, crossings = osm_geometry(root)
    counts = {"segments": 0, "buildings": 0, "water": 0, "outside": 0, "mapped_crossings": 0, "unmapped_crossings": 0}
    start_lat, start_lng = course["start"]
    for run in course["runs"]:
        compact = run["points"]
        points = [
            (start_lng + lng / 1e6, start_lat + lat / 1e6)
            for lng, lat in zip(compact[2::3], compact[1::3])
        ]
        for first, second in zip(points, points[1:]):
            segment = Point(first) if first == second else LineString([first, second])
            if not source.covers(segment):
                raise ValueError(f"{city} route leaves the OSM extract")
            counts["segments"] += 1
            counts["outside"] += not covered.covers(segment)
            for kind, tree in trees.items():
                counts[kind] += bool(tree.query(segment, predicate="intersects").size)
            for index in roads.query(segment, predicate="intersects"):
                intersection = segment.intersection(roads.geometries[index])
                # About two metres for recorded GPS wobble and rounding.
                mapped = crossings.query(intersection.buffer(0.00002), predicate="intersects").size
                counts["mapped_crossings" if mapped else "unmapped_crossings"] += 1
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("osm_cache", type=Path)
    args = parser.parse_args()
    samples = json.loads(SAMPLES.read_text())
    failed = False
    for key, (city, bounds) in COURSES.items():
        root = read_osm(args.osm_cache, key, bounds)
        counts = check_course(samples[key], city, root)
        print(city, json.dumps(counts))
        failed |= any(counts[kind] for kind in ("buildings", "water", "outside", "unmapped_crossings"))
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
