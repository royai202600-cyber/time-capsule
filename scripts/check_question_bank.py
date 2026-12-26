#!/usr/bin/env python3
"""Validate the review CSVs without network access or database credentials."""

import argparse
from collections import Counter, defaultdict
import csv
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from difflib import SequenceMatcher
from hashlib import sha1
import json
from math import asin, cos, isfinite, radians, sin, sqrt
from pathlib import Path
import re
import sys
import unicodedata
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


ROOT = Path(__file__).resolve().parents[1]
# Visible, game-enabled hosted rows read on 2026-12-04. HKUST is the Hong Kong reference.
LANDMARKS = {
    "taipei": (25.0336639781528, 121.564564329133),
    "hongkong": (22.3374255, 114.2629606),
    "macau": (22.193683, 113.53989),
    "singapore": (1.286798, 103.854301),
}
CURRENCIES = dict(zip(LANDMARKS, ("TWD", "HKD", "MOP", "SGD")))
SOURCE_TYPES = {
    "official_tourism", "government", "operator", "menu", "museum", "dictionary",
    "news", "encyclopedia", "other",
}
PRICE_SOURCES = {"government", "operator", "menu", "museum", "official_tourism"}
TRACKING = {"fbclid", "gclid", "dclid", "msclkid", "mc_cid", "mc_eid", "igshid", "_ga", "_gl", "srsltid"}
SHARES = {
    "question": dict(history=15, architecture=15, food=15, language=20, customs=15, nature=10, daily_life=10),
    "price": dict(meals=20, snacks_desserts=15, drinks=15, transport=15, attractions=15, souvenirs=10, everyday=10),
}
TOTALS = {"question": 700, "price": 300}
MIN_PRICE_DATE = date(2026, 6, 1)

COMMON = (
    "id city category difficulty place_zh place_en location_lat location_lng osm_ref "
    "landmark_distance_m prompt_zh prompt_en"
)
AUTHOR = "written_by written_session written_at unsure notes"
HEADERS = {
    "sources": (
        "source_id url domain title publisher source_type language found_at found_by "
        "checked_on page_date archive_url notes"
    ).split(),
    "question-items": (
        COMMON.replace("difficulty ", "difficulty kind ") +
        " choice1_zh choice1_en choice2_zh choice2_en choice3_zh choice3_en choice4_zh choice4_en"
        " answer_index answer_zh answer_en aliases romanization explain_zh explain_en source_id"
        " source_id_2 fact_checked_on stable " + AUTHOR
    ).split(),
    "price-items": (
        COMMON + " currency local_amount usd_rate usd rate_date rate_source_id explain_zh explain_en"
        " source_id source_id_2 price_seen_on volatile " + AUTHOR
    ).split(),
}


def normalized_url(url):
    parts = urlsplit(url)
    query = [
        (key, value) for key, value in parse_qsl(parts.query, keep_blank_values=True)
        if not key.lower().startswith("utm_") and key.lower() not in TRACKING
    ]
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), parts.path, urlencode(query), ""))


def normalized_text(value):
    return "".join(ch for ch in unicodedata.normalize("NFKC", value).casefold() if ch.isalnum())


def iso_date(value):
    result = date.fromisoformat(value)
    if result.isoformat() != value:
        raise ValueError(value)
    return result


def dated_timestamp(value):
    if not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)", value):
        raise ValueError(value)
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def inside_ring(x, y, ring):
    inside = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        cross = (x - x1) * (y2 - y1) - (y - y1) * (x2 - x1)
        if abs(cross) < 1e-11 and min(x1, x2) <= x <= max(x1, x2) and min(y1, y2) <= y <= max(y1, y2):
            return True
        if (y1 > y) != (y2 > y) and x < x1 + (x2 - x1) * (y - y1) / (y2 - y1):
            inside = not inside
    return inside


def inside_polygon(lng, lat, polygon):
    return inside_ring(lng, lat, polygon[0]) and not any(
        inside_ring(lng, lat, hole) for hole in polygon[1:]
    )


def landmark_distance(a, b):
    lat, lng, other_lat, other_lng = map(radians, (*a, *b))
    h = sin((other_lat - lat) / 2) ** 2 + cos(lat) * cos(other_lat) * sin((other_lng - lng) / 2) ** 2
    return 2 * 6371000 * asin(sqrt(min(h, 1)))


def read_rows(path, header, errors):
    try:
        with path.open(encoding="utf-8", newline="") as handle:
            reader = csv.reader(handle, strict=True)
            if next(reader, None) != header:
                errors.append(f"{path.name}: header is missing or differs from the requested schema")
                return []
            rows = []
            for cells in reader:
                if len(cells) != len(header):
                    errors.append(f"{path.name}:{reader.line_num}: expected {len(header)} fields, got {len(cells)}")
                    continue
                rows.append(dict(zip(header, cells)))
            return rows
    except (OSError, UnicodeError, csv.Error) as exc:
        errors.append(f"{path.name}: {exc}")
        return []


def check_sources(rows, shared_urls, errors):
    sources = {}
    for row in rows:
        sid = row["source_id"]
        if sid in sources:
            errors.append(f"duplicate source ID {sid}")
        sources[sid] = row
        for field in ("url", "domain", "title", "publisher", "language", "found_at", "found_by", "checked_on"):
            if not row[field].strip():
                errors.append(f"{sid}: missing {field}")
        try:
            url = normalized_url(row["url"])
            parts = urlsplit(url)
            if parts.scheme not in {"https", "http"} or not parts.hostname or parts.username:
                raise ValueError(row["url"])
            if parts.hostname != row["domain"].lower():
                errors.append(f"{sid}: domain differs from URL host")
            if sid != sha1(url.encode()).hexdigest()[:12]:
                errors.append(f"{sid}: source ID does not match normalized URL {url}")
            if shared_urls.setdefault(url, sid) != sid:
                errors.append(f"{sid}: normalized URL has inconsistent source IDs across cities")
        except ValueError:
            errors.append(f"{sid}: invalid URL")
        if row["source_type"] not in SOURCE_TYPES:
            errors.append(f"{sid}: invalid source_type")
        try:
            found = dated_timestamp(row["found_at"])
            checked = iso_date(row["checked_on"])
            if checked < found.date():
                errors.append(f"{sid}: checked_on precedes found_at")
            if row["page_date"]:
                iso_date(row["page_date"])
        except ValueError:
            errors.append(f"{sid}: invalid source date or timestamp")
        archive = row["archive_url"]
        if archive:
            archive_parts = urlsplit(archive)
            if archive_parts.scheme != "https" or archive_parts.netloc != "web.archive.org" or not re.match(
                r"^/web/\d{14}(?:[a-z_]+)?/", archive_parts.path
            ):
                errors.append(f"{sid}: archive_url must point to a dated Wayback capture")
        elif not re.search(r"wayback|archiv|存檔|封存", row["notes"], re.I):
            errors.append(f"{sid}: missing archive_url and archive failure note")
    return sources


def check_question(row, require):
    by_language = {
        lang: [row[f"choice{i}_{lang}"] for i in range(1, 5)] for lang in ("zh", "en")
    }
    if row["kind"] == "choice":
        require(row["answer_index"] in {"0", "1", "2", "3"}, "invalid answer_index")
        for lang, choices in by_language.items():
            keys = [normalized_text(choice) for choice in choices]
            require(all(keys) and len(set(keys)) == 4, f"expected four distinct {lang} choices")
            if row["answer_index"] in {"0", "1", "2", "3"}:
                require(row[f"answer_{lang}"] == choices[int(row["answer_index"])], f"{lang} answer differs from selected choice")
    elif row["kind"] == "text":
        require(not row["answer_index"] and not any(sum(by_language.values(), [])), "text row has choices or answer_index")
        aliases = row["aliases"].split("|")
        require(all(alias.strip() for alias in aliases), "text row needs nonempty pipe-separated aliases")
        require(len(row["answer_en"].split()) <= 3 and len(row["answer_zh"].split()) <= 3, "text answer exceeds three words")
    else:
        require(False, "invalid kind")
    require(row["stable"] in {"yes", "no"}, "invalid stable value")
    if row["category"] == "language":
        require(row["romanization"].strip(), "language item needs romanization")
    try:
        iso_date(row["fact_checked_on"])
    except ValueError:
        require(False, "invalid fact_checked_on")


def check_price(row, currency, rates, require):
    require(row["currency"] == currency, f"currency must be {currency}")
    require(row["volatile"] in {"yes", "no"}, "invalid volatile value")
    try:
        amount, rate, usd = (Decimal(row[key]) for key in ("local_amount", "usd_rate", "usd"))
        if all(value.is_finite() and value > 0 for value in (amount, rate, usd)):
            require(usd == (amount * rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP), "USD conversion differs from local_amount × usd_rate")
            require(re.fullmatch(r"\d+\.\d\d", row["usd"]), "usd must have two decimal places")
            rates.add((rate, row["rate_date"], row["rate_source_id"]))
        else:
            require(False, "price fields must be positive and finite")
    except (InvalidOperation, ValueError):
        require(False, "invalid numeric price fields")
    try:
        seen = iso_date(row["price_seen_on"])
        require(seen >= MIN_PRICE_DATE, "price was seen before 2026-06-01")
        require(iso_date(row["rate_date"]) <= seen, "rate date is after price check date")
    except ValueError:
        require(False, "invalid price_seen_on or rate_date")


def check_item(row, city, kind, polygon, sources, usage, ids, rates, errors):
    item_id = row["id"]

    def require(condition, message):
        if not condition:
            errors.append(f"{item_id or '<missing id>'}: {message}")

    require(re.fullmatch(fr"{city}-{kind[0]}-\d{{4}}", item_id) and not item_id.endswith("-0000"),
            "invalid ID")
    require(item_id not in ids, "duplicate ID")
    ids.add(item_id)
    require(row["city"] == city, "city differs from folder")
    require(row["category"] in SHARES[kind], "invalid category")
    require(row["difficulty"] in {"1", "2", "3"}, "invalid difficulty")
    for field in ("place_zh", "place_en", "prompt_zh", "prompt_en", "explain_zh", "explain_en"):
        require(row[field].strip(), f"missing {field}")
    limits = {"prompt_zh": 80, "prompt_en": 140, "explain_zh": 60, "explain_en": 120}
    if kind == "question":
        for lang in ("zh", "en"):
            require(row[f"answer_{lang}"].strip(), f"missing answer_{lang}")
            for field in [f"answer_{lang}", *(f"choice{i}_{lang}" for i in range(1, 5))]:
                limits[field] = 120
    for field, limit in limits.items():
        require(len(unicodedata.normalize("NFC", row[field])) <= limit, f"{field} exceeds {limit} characters")

    require(row["written_by"] == "codex", "written_by must be codex")
    require(row["written_session"].strip(), "missing written_session")
    require(row["unsure"] in {"yes", "no"}, "invalid unsure value")
    require(row["unsure"] != "yes" or row["notes"].strip(), "unsure item needs a review note")
    try:
        dated_timestamp(row["written_at"])
    except ValueError:
        require(False, "invalid written_at")
    require(re.fullmatch(r"(?:osm:)?(?:way|node)/[1-9]\d*", row["osm_ref"]), "invalid OSM way/node reference")

    distance = None
    try:
        lat, lng = float(row["location_lat"]), float(row["location_lng"])
        if not (isfinite(lat) and isfinite(lng) and -90 <= lat <= 90 and -180 <= lng <= 180):
            raise ValueError("coordinate range")
        require(inside_polygon(lng, lat, polygon), "outside city coverage")
        distance = landmark_distance((lat, lng), LANDMARKS[city])
        require(abs(int(row["landmark_distance_m"]) - round(distance)) <= 1, f"Landmark distance should be {round(distance)} m")
    except ValueError:
        require(False, "invalid coordinates or Landmark distance")

    if kind == "question":
        check_question(row, require)
    else:
        check_price(row, CURRENCIES[city], rates, require)
    require(row["source_id"] and row["source_id"] != row["source_id_2"], "missing primary source or repeated source")
    for field in ("source_id", "source_id_2", "rate_source_id"):
        sid = row.get(field, "")
        if not sid:
            require(field != "rate_source_id" or kind != "price", "missing rate source")
            continue
        require(sid in sources, f"unknown {field} {sid}")
        if sid in sources:
            usage[sid].add(item_id)
            source_type = sources[sid]["source_type"]
            if field == "source_id":
                require(source_type != "encyclopedia", "encyclopedia can only be a second source")
                if kind == "price":
                    require(source_type in PRICE_SOURCES, "price needs a primary venue or government fare source")
            if field == "rate_source_id":
                require(source_type in {"government", "operator"}, "rate needs an official source")

    return distance is not None and distance <= 1500


def check_distribution(rows, kind, partial, errors):
    cats = Counter(row["category"] for row in rows)
    difficulties = Counter(row["difficulty"] for row in rows)
    print(f"  {kind} categories: " + ", ".join(f"{name} {cats[name]}" for name in SHARES[kind]))
    print(f"  {kind} difficulty: " + ", ".join(f"{name} {difficulties[name]}" for name in ("1", "2", "3")))
    if kind == "question":
        types = Counter(row["kind"] for row in rows)
        positions = Counter(row["answer_index"] for row in rows if row["kind"] == "choice")
        print("  answer positions: " + "/".join(str(positions[str(i)]) for i in range(4)) +
              f" (text: {types['text']})")
        if rows and not partial:
            if types["text"] / len(rows) > 0.15:
                errors.append("more than 15% of questions are text questions")
            if any(abs(positions[str(i)] - types["choice"] / 4) > max(1, types["choice"] * 0.02)
                   for i in range(4)):
                errors.append("choice answer positions are more than 2 percentage points from 25%")
    if rows and not partial:
        for label, counts, targets in (
            ("category", cats, SHARES[kind]),
            ("difficulty", difficulties, {"1": 50, "2": 35, "3": 15}),
        ):
            for name, target in targets.items():
                share = 100 * counts[name] / len(rows)
                if abs(share - target) > 3:
                    errors.append(f"{kind} {label} {name}: {share:.1f}% differs from target {target}% by more than 3 points")


def scan_duplicates(rows, errors):
    exact = {}
    candidates = defaultdict(list)
    duplicates = set()
    near = set()
    cross = set()
    prompts = {}
    place_counts = defaultdict(Counter)
    for row in rows:
        place = tuple(normalized_text(row[f"place_{lang}"]) for lang in ("zh", "en"))
        for lang, place_key in zip(("zh", "en"), place):
            place_counts[(row["city"], lang)][place_key] += 1
            prompt = normalized_text(row[f"prompt_{lang}"])
            if not place_key or not prompt:
                continue
            key = (place_key, prompt, lang)
            if key in exact:
                duplicates.add(tuple(sorted((exact[key], row["id"]))))
            exact[key] = row["id"]
            for other_prompt, other_id in candidates[(lang, place_key)]:
                if prompt != other_prompt and len(prompt) >= 12 and len(other_prompt) >= 12:
                    score = SequenceMatcher(None, prompt, other_prompt, autojunk=False).ratio()
                    if score >= 0.86:
                        near.add((*sorted((other_id, row["id"])), lang))
            candidates[(lang, place_key)].append((prompt, row["id"]))
            if (lang, prompt) in prompts:
                other_city, other_id = prompts[(lang, prompt)]
                if other_city != row["city"]:
                    cross.add((*sorted((other_id, row["id"])), lang))
            prompts.setdefault((lang, prompt), (row["city"], row["id"]))
    for (city, lang), counts in sorted(place_counts.items()):
        for place_key, count in counts.items():
            if place_key and count > 10:
                errors.append(f"{city}: {count} items at normalized {lang} place {place_key!r}, maximum 10")
    for first, second in sorted(duplicates):
        errors.append(f"duplicate place and prompt: {first} / {second}")
    print(f"Duplicate scan: {len(duplicates)} exact place + prompt, {len(near)} same-place similar pairs, "
          f"{len(cross)} identical cross-city prompt candidates")
    for first, second, lang in sorted(near):
        print(f"  same-place {lang}: {first} / {second}")
    for first, second, lang in sorted(cross):
        print(f"  cross-city {lang}: {first} / {second}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("city", nargs="*", metavar="CITY", help=", ".join(LANDMARKS))
    parser.add_argument("--partial", action="store_true", help="check rows without enforcing final counts or shares")
    args = parser.parse_args()
    if len(set(args.city)) != len(args.city) or any(city not in LANDMARKS for city in args.city):
        parser.error("specify distinct cities from " + ", ".join(LANDMARKS))
    geo = json.loads((ROOT / "docs/design/public-sea-cities.geojson").read_text(encoding="utf-8"))
    errors = []
    shared_urls, ids = {}, set()
    all_rows = []
    for city in args.city or LANDMARKS:
        lat, lng = LANDMARKS[city]
        polygon, = [p for p in geo["coordinates"] if inside_polygon(lng, lat, p)]
        directory = ROOT / "data/question-bank" / city
        city_errors = []
        tables = {name: read_rows(directory / f"{name}.csv", fields, city_errors)
                  for name, fields in HEADERS.items()}
        sources = check_sources(tables["sources"], shared_urls, city_errors)
        print(f"{city}: {len(tables['question-items'])}/700 questions, {len(tables['price-items'])}/300 prices, {len(sources)} sources")
        usage = defaultdict(set)
        rates = set()
        near = 0
        city_rows = []
        for kind, total in TOTALS.items():
            rows = tables[f"{kind}-items"]
            if (not args.partial and len(rows) != total) or len(rows) > total:
                city_errors.append(f"expected {total} {kind} items, got {len(rows)}")
            kind_near = sum(check_item(row, city, kind, polygon, sources, usage, ids, rates, city_errors)
                            for row in rows)
            near += kind_near
            print(f"  {kind} within 1.5 km: {kind_near}/{len(rows)}")
            check_distribution(rows, kind, args.partial, city_errors)
            city_rows.extend(rows)
        if len(rates) > 1:
            city_errors.append("prices use more than one rate, rate date or rate source")
        if city_rows:
            share = 100 * near / len(city_rows)
            print(f"  within 1.5 km: {near}/{len(city_rows)} ({share:.1f}%, target ≥25%)")
        print(f"  unsure: {sum(row['unsure'] == 'yes' for row in city_rows)}")
        for sid in sorted(sources.keys() - usage.keys()):
            city_errors.append(f"unused source {sid}")
        for sid, items in sorted(usage.items(), key=lambda entry: (-len(entry[1]), entry[0])):
            if len(items) > 50:
                print(f"  concentrated source: {len(items)} items · {sid} · {sources[sid]['url']}")
        errors.extend(f"{city}: {message}" for message in city_errors)
        all_rows.extend(city_rows)
    scan_duplicates(all_rows, errors)
    for error in errors:
        print(error, file=sys.stderr)
    print(f"{'FAIL' if errors else 'PASS'} · {len(all_rows)} items · {len(errors)} errors" +
          (" · partial counts" if args.partial else ""), flush=True)
    return bool(errors)


if __name__ == "__main__":
    sys.exit(main())
