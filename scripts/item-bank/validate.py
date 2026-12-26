#!/usr/bin/env python3
"""Machine checks for the item bank (question pool JSON and Mandarin SQL seeds).

Usage:
  python3 -I validate.py --pool <question-pool.json> --mandarin <mandarin migration .sql> [--today YYYY-MM-DD]

Read-only. Prints every finding as: SEVERITY CODE ID message. Exit code 1 if any ERROR.
Limits and city boxes are stated constants below; each one says where it comes from.
"""
import argparse
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import date, timedelta

# Limits. The app's only written limits: custom route questions at most 280 characters
# and answers at most 120 (docs/… decisions log, HL-C3 / C5). Used here for prompts and choices.
MAX_PROMPT = 280
MAX_CHOICE = 120
MAX_AGE_DAYS = 180  # recheck_within_six_months in the seed means about six months

# Rough city boxes (lat_min, lat_max, lng_min, lng_max). Estimates from general geography,
# not from a source file. They catch swapped or gross errors, not wrong districts.
CITY_BOX = {
    "taipei": (24.96, 25.21, 121.44, 121.67),
    "hongkong": (22.15, 22.57, 113.80, 114.45),
    "macau": (22.10, 22.22, 113.52, 113.60),
    "singapore": (1.15, 1.48, 103.60, 104.10),
}

findings = []


def add(sev, code, ident, msg):
    findings.append((sev, code, ident, msg))


def norm(s):
    s = unicodedata.normalize("NFKC", s or "")
    s = re.sub(r"[\s\u3000.,，。!?！？、:：;；'\"“”‘’()（）\-]", "", s)
    return s.lower()


# ---------- question pool (JSON) ----------

def check_pool(path, today):
    items = json.load(open(path, encoding="utf-8"))
    ids = Counter(i["id"] for i in items)
    for k, v in ids.items():
        if v > 1:
            add("ERROR", "DUP_ID", k, f"id used {v} times")

    seen_prompt = defaultdict(list)
    for it in items:
        iid = it["id"]
        city = it.get("city")
        # Missing source: the admin screen refuses to publish without these (canPublish).
        if not it.get("source_url"):
            add("ERROR", "NO_SOURCE", iid, "source_url missing (cannot publish)")
        elif not re.match(r"^https://\S+$", it["source_url"]):
            add("ERROR", "BAD_SOURCE", iid, f"source_url not https: {it['source_url']}")
        if not it.get("checked_on"):
            add("ERROR", "NO_CHECKED_ON", iid, "checked_on missing (cannot publish)")

        # Coordinates: present and inside the city box.
        lat, lng = it.get("location_lat"), it.get("location_lng")
        if lat is None or lng is None:
            add("ERROR", "NO_COORDS", iid, "no location")
        elif city in CITY_BOX:
            a, b, c, d = CITY_BOX[city]
            if not (a <= lat <= b and c <= lng <= d):
                add("ERROR", "OUTSIDE_CITY_BOX", iid, f"({lat},{lng}) outside rough {city} box")
        if it.get("outside_coverage"):
            add("WARN", "OUTSIDE_MAP_COVERAGE", iid, "flagged outside_coverage (no map tiles)")

        # Prompt and choice length.
        for lang in ("prompt_en", "prompt_zh"):
            if len(it.get(lang) or "") > MAX_PROMPT:
                add("ERROR", "TOO_LONG", iid, f"{lang} {len(it[lang])} chars > {MAX_PROMPT}")

        if it.get("type") == "question":
            if it.get("kind") == "choice":
                ch = it.get("choices") or []
                ans = it.get("answer")
                if not (isinstance(ans, int) and 0 <= ans < len(ch)):
                    add("ERROR", "BAD_ANSWER", iid, f"answer {ans!r} not an index of {len(ch)} choices")
                for c in ch:
                    for lang in ("zh", "en"):
                        if len(c.get(lang, "")) > MAX_CHOICE:
                            add("ERROR", "TOO_LONG", iid, f"choice {lang} {len(c[lang])} chars > {MAX_CHOICE}")
                # Two right answers: the same option text (either language) twice.
                for lang in ("zh", "en"):
                    vals = [norm(c.get(lang, "")) for c in ch]
                    if len(set(vals)) != len(vals):
                        add("ERROR", "DUP_CHOICE", iid, f"two choices read the same in {lang}")
                # Two right answers: the right answer also appears as another choice.
                if isinstance(ans, int) and 0 <= ans < len(ch):
                    right = norm(ch[ans].get("en", ""))
                    for j, c in enumerate(ch):
                        if j != ans and norm(c.get("en", "")) == right:
                            add("ERROR", "TWO_RIGHT", iid, f"choice {j} matches the answer")
                if len(ch) < 2:
                    add("ERROR", "FEW_CHOICES", iid, f"{len(ch)} choices")
            elif it.get("kind") == "text":
                pass
        elif it.get("type") == "price":
            if not it.get("currency") or not (it.get("rate") or 0) > 0:
                add("ERROR", "BAD_PRICE", iid, "currency or rate missing")
            else:
                usd = round((it.get("local_amount") or 0) / it["rate"], 2)
                if it.get("usd") is None or abs(it["usd"] - usd) > 0.011:
                    add("ERROR", "USD_MISMATCH", iid, f"usd {it.get('usd')} != local/rate {usd}")
            # Stale: any dated check older than MAX_AGE_DAYS.
            for key in ("checked_on", "location_checked_on", "fx_checked_on"):
                v = it.get(key)
                if v and (today - date.fromisoformat(v)) > timedelta(days=MAX_AGE_DAYS):
                    add("WARN", "STALE", iid, f"{key} {v} older than {MAX_AGE_DAYS} days")

        # Duplicate: same city, place and prompt (English).
        key = (city, norm(it.get("place_en", "")), norm(it.get("prompt_en", "")))
        seen_prompt[key].append(iid)

    for key, lst in seen_prompt.items():
        if len(lst) > 1:
            add("WARN", "DUP_ASK", ",".join(lst), f"same place and prompt: {key[1]}")


# ---------- Mandarin (SQL seed inside the migration) ----------

def tokenize_tuple(body):
    """Parse a comma-separated SQL value list: quoted strings, array[...], null, numbers."""
    vals, i, n = [], 0, len(body)
    while i < n:
        c = body[i]
        if c in " ,\n\t":
            i += 1
            continue
        if c == "'":
            j, buf = i + 1, []
            while True:
                if body[j] == "'":
                    if j + 1 < n and body[j + 1] == "'":
                        buf.append("'")
                        j += 2
                        continue
                    break
                buf.append(body[j])
                j += 1
            vals.append("".join(buf))
            i = j + 1
        elif body.startswith("array[", i):
            j = body.index("]", i)
            inner = body[i + 6:j]
            vals.append(re.findall(r"'((?:[^']|'')*)'", inner))
            i = j + 1
        else:
            m = re.match(r"[^,\s]+", body[i:])
            tok = m.group(0)
            vals.append(None if tok.lower() == "null" else tok)
            i += len(tok)
    return vals


def split_tuples(block):
    out, depth, start, in_q = [], 0, None, False
    i = 0
    while i < len(block):
        c = block[i]
        if c == "'":
            # skip string, honouring doubled quotes
            i += 1
            while True:
                if block[i] == "'":
                    if i + 1 < len(block) and block[i + 1] == "'":
                        i += 2
                        continue
                    break
                i += 1
        elif c == "(":
            if depth == 0:
                start = i + 1
            depth += 1
        elif c == ")":
            depth -= 1
            if depth == 0:
                out.append(block[start:i])
        i += 1
    return out


def insert_blocks(sql, table):
    blocks = []
    for m in re.finditer(r"insert into private\.%s\s*\([^)]*\)\s*values(.*?);" % table, sql, re.S):
        blocks.append(m.group(1))
    return blocks


def check_mandarin(path):
    sql = open(path, encoding="utf-8").read()
    words = {}
    for blk in insert_blocks(sql, "mandarin_words"):
        for t in split_tuples(blk):
            wid, zh, pinyin, en, picture = tokenize_tuple(t)
            if wid in words:
                add("ERROR", "DUP_ID", wid, "word id used twice")
            words[wid] = dict(zh=zh, pinyin=pinyin, en=en, picture=picture)
    # Two words with the same English gloss make a second right answer.
    by_en = defaultdict(list)
    for wid, w in words.items():
        by_en[norm(w["en"])].append(wid)
    for en, lst in by_en.items():
        if len(lst) > 1:
            add("ERROR", "DUP_GLOSS", ",".join(lst), f"same English gloss: {en}")

    lessons = {}
    for blk in insert_blocks(sql, "mandarin_lessons"):
        for t in split_tuples(blk):
            v = tokenize_tuple(t)
            lid, kind, p_zh, p_en, text_zh, text_py, answer, options = v
            if lid in lessons:
                add("ERROR", "DUP_ID", lid, "lesson id used twice")
            lessons[lid] = dict(kind=kind, prompt_zh=p_zh, prompt_en=p_en, text_zh=text_zh,
                                text_py=text_py, answer=answer, options=options)

    for lid, L in lessons.items():
        ans, opts = L["answer"], L["options"]
        if len(set(opts)) != len(opts):
            add("ERROR", "DUP_CHOICE", lid, "same option twice")
        if not set(ans) <= set(opts):
            add("ERROR", "ANSWER_NOT_IN_OPTIONS", lid, f"answer {ans} not in options")
        for o in opts:
            if o not in words:
                add("ERROR", "UNKNOWN_WORD", lid, f"option '{o}' is not a word")
        if L["kind"] == "listen":
            if len(ans) != 1 or ans[0] not in words:
                add("ERROR", "BAD_ANSWER", lid, "listen lesson needs one known word")
            else:
                w = words[ans[0]]
                if L["text_zh"] != w["zh"]:
                    add("ERROR", "TEXT_MISMATCH", lid, f"text_zh {L['text_zh']} != word {w['zh']}")
                if L["text_py"] != w["pinyin"]:
                    add("ERROR", "TEXT_MISMATCH", lid, f"pinyin {L['text_py']} != word {w['pinyin']}")
        # Two right answers: an option that reads the same as the answer in English.
        if ans and all(a in words for a in ans):
            right = {norm(words[a]["en"]) for a in ans}
            for o in opts:
                if o not in ans and o in words and norm(words[o]["en"]) in right:
                    add("ERROR", "TWO_RIGHT", lid, f"option {o} reads the same as the answer")
    return words, lessons


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pool", required=True)
    ap.add_argument("--mandarin", required=True)
    ap.add_argument("--today", default="2026-12-25")
    a = ap.parse_args()
    today = date.fromisoformat(a.today)

    check_pool(a.pool, today)
    words, lessons = check_mandarin(a.mandarin)

    order = {"ERROR": 0, "WARN": 1}
    for sev, code, ident, msg in sorted(findings, key=lambda f: (order[f[0]], f[1], f[2])):
        print(f"{sev} {code} {ident} {msg}")
    counts = Counter((s, c) for s, c, _, _ in findings)
    print("---")
    print(f"pool items: {len(json.load(open(a.pool, encoding='utf-8')))}; words: {len(words)}; lessons: {len(lessons)}")
    for (s, c), n in sorted(counts.items()):
        print(f"{s} {c}: {n}")
    sys.exit(1 if any(s == "ERROR" for s, *_ in findings) else 0)


if __name__ == "__main__":
    main()
