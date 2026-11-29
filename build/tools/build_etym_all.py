#!/usr/bin/env python3
"""
Build comprehensive Greek (data/etym/*.json) and Latin (data/letym/*.json)
etymology + related/derived-word buckets from Kaikki.org Wiktionary JSONL.gz dumps
(CC BY-SA 4.0). Preserves full root/cognate breakdowns (up to 1200 chars) instead
of truncating at 260 chars; app.js folds entries >240 chars behind a '+ more' toggle.
"""
import glob
import gzip
import json
import os
import re
import unicodedata
from collections import defaultdict

ROOT = "/Users/babble/.gemini/antigravity/scratch/septuagint-workbook"
GRC_DUMP = "/tmp/grc_kaikki.jsonl.gz"
LAT_DUMP = "/tmp/lat_kaikki.jsonl.gz"

MAX_CHARS = 1200

TREE_START = re.compile(
    r"^(Proto-[\w-]+|Ancient Greek|Mycenaean Greek|Latin|Old Latin|Vulgar Latin|Late Latin|Medieval Latin|Ecclesiastical Latin) \S"
)


def nw(s: str) -> str:
    return unicodedata.normalize(
        "NFC",
        "".join(c for c in unicodedata.normalize("NFD", s) if c not in "\u0304\u0306"),
    )


def loose_grc(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return s.lower().replace("ς", "σ").strip()


def loose_lat(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.lower().replace("æ", "ae").replace("œ", "oe").replace("v", "u").replace("j", "i")
    return re.sub(r"[^a-z]", "", s)


def gk_clean_marks(t: str) -> str:
    """Drop vowel-length macrons/breves on Greek letters only."""
    t = unicodedata.normalize("NFD", t)
    t = re.sub(r"(?<=[\u0370-\u03ff\u1f00-\u1fff])([\u0300-\u036f]*)[\u0304\u0306]", r"\1", t)
    t = re.sub(r"([\u0370-\u03ff][\u0300-\u036f]*)[\u0304\u0306]", r"\1", t)
    return unicodedata.normalize("NFC", t)


def is_tree_line(s: str) -> bool:
    s = s.strip()
    if not s or s == "▲":
        return True
    s = re.sub(
        r"(?<=\S)(der|influ|inh|bor|lbor|slbor|ubor|obor|calq|clq|sl|af|lg|psm|translit|ono|abbrev)\.?$",
        "",
        s,
    )
    s0 = s
    s = re.sub(r"(?:^| )[*-]\S*", " ", s)
    if re.search(
        r"\b(from|of|with|and|the|is|see|cognate|related|whence|compare|probably|perhaps|uncertain|from|borrowed)\b",
        s,
        re.I,
    ):
        return False
    if "“" in s0 or (s0.endswith((".", ":", ";")) and not re.search(r"\*\S*\.$", s0)):
        return False
    return len(s0.split()) <= 7


def strip_tree(t: str, lang_name: str, head: str = None) -> str:
    if head and t.startswith(("Etymology tree", "PIE word")):
        ls = t.split("\n")
        target = lang_name + " " + nw(head)
        for i, ln in enumerate(ls):
            if nw(ln.strip()) == target:
                return "\n".join(ls[i + 1 :]).strip()
    lines = t.split("\n")
    out = []
    lead = True
    for ln in lines:
        s = ln.strip()
        if lead and (
            re.match(r"^(PIE word|Etymology tree)\b", s)
            or ("Etymology tree" in t and is_tree_line(s))
            or (len(lines) > 1 and TREE_START.match(s) and is_tree_line(s))
        ):
            continue
        lead = False
        out.append(ln)
    return "\n".join(out).strip()


def clean_etym(raw: str, lang_name: str, head: str = None, is_greek: bool = False) -> str:
    t = strip_tree(raw, lang_name, head)
    if not t:
        return ""
    if is_greek:
        t = gk_clean_marks(t)
    # Convert Wiktionary '#' list items into clean (1), (2), (3) numbering
    if "# " in t:
        parts = t.split("# ")
        out = [parts[0].strip()] if parts[0].strip() else []
        for idx, part in enumerate(parts[1:], 1):
            p = part.strip()
            if p:
                out.append(f"({idx}) {p}")
        t = " ".join(out)
    # Collapse whitespace cleanly while keeping numbered lists readable
    t = re.sub(r"\s+", " ", t).strip()
    if len(t) > MAX_CHARS:
        t = t[: MAX_CHARS - 1].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return t


def extract_related(entry: dict, head_norm: str, norm_fn, max_n: int = 8):
    out = []
    seen = {head_norm}
    for field in ("derived", "related"):
        for item in entry.get(field) or ():
            w = item.get("word") if isinstance(item, dict) else (item if isinstance(item, str) else "")
            if not w or len(w) > 35 or " " in w.strip():
                continue
            w = nw(w.strip())
            wn = norm_fn(w)
            if not wn or wn in seen:
                continue
            seen.add(wn)
            out.append(w)
            if len(out) >= max_n:
                return out
    return out


def load_kaikki(path: str, lang_name: str, exact_fn, loose_fn, is_greek: bool):
    exact_map = {}
    loose_map = {}
    with gzip.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            if '"etymology_text"' not in line:
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            raw_etym = d.get("etymology_text")
            if not raw_etym:
                continue
            w = d.get("word", "")
            if not w:
                continue
            # Skip non-lemma / inflected-form-only entries when a real etymology exists
            t = clean_etym(raw_etym, lang_name, w, is_greek=is_greek)
            if not t:
                continue
            rel = extract_related(d, loose_fn(w), loose_fn)
            ek = exact_fn(w)
            lk = loose_fn(w)
            # Prefer richer (longer) prose etymology if multiple senses/entries exist for the same headword
            prev = exact_map.get(ek)
            if not prev or len(t) > len(prev["t"]):
                exact_map[ek] = {"t": t, "d": rel or (prev["d"] if prev else [])}
            elif rel and not prev["d"]:
                prev["d"] = rel

            prev_l = loose_map.get(lk)
            if not prev_l or len(t) > len(prev_l["t"]):
                loose_map[lk] = {"t": t, "d": rel or (prev_l["d"] if prev_l else [])}
            elif rel and not prev_l["d"]:
                prev_l["d"] = rel
    return exact_map, loose_map


def build_greek():
    print("Loading Kaikki Ancient Greek...")
    exact_map, loose_map = load_kaikki(GRC_DUMP, "Ancient Greek", nw, loose_grc, is_greek=True)
    print(f"  Kaikki Greek index: {len(exact_map)} exact, {len(loose_map)} loose")

    lex = json.load(open(f"{ROOT}/data/lexicon.json", encoding="utf-8"))
    # Load existing data/etym so we never lose anything not in Kaikki
    existing = {}
    for p in glob.glob(f"{ROOT}/data/etym/*.json"):
        existing.update(json.load(open(p, encoding="utf-8")))

    buckets = defaultdict(dict)
    matched_exact = matched_loose = kept_existing = 0
    for lid, row in lex.items():
        head = re.sub(r"\s*\(\d+\)$", "", row[0]).strip()
        hit = exact_map.get(nw(head))
        if hit:
            matched_exact += 1
        else:
            hit = loose_map.get(loose_grc(head))
            if hit:
                matched_loose += 1
        if hit:
            buckets[int(lid) // 500][lid] = hit
        elif lid in existing:
            buckets[int(lid) // 500][lid] = existing[lid]
            kept_existing += 1

    out_dir = f"{ROOT}/data/etym"
    os.makedirs(out_dir, exist_ok=True)
    for bnum, bdata in buckets.items():
        with open(f"{out_dir}/{bnum}.json", "w", encoding="utf-8") as f:
            json.dump(bdata, f, ensure_ascii=False, separators=(",", ":"))

    total = matched_exact + matched_loose + kept_existing
    print(
        f"Greek etymology: {total}/{len(lex)} ({100*total/len(lex):.1f}%) "
        f"[exact={matched_exact}, loose={matched_loose}, kept_existing={kept_existing}]"
    )
    ep = buckets[10045 // 500].get("10045")
    print("Spot check ἐπιούσιος (10045):", ep)


def build_latin():
    print("Loading Kaikki Latin...")
    exact_map, loose_map = load_kaikki(LAT_DUMP, "Latin", lambda s: nw(s).lower(), loose_lat, is_greek=False)
    print(f"  Kaikki Latin index: {len(exact_map)} exact, {len(loose_map)} loose")

    latlex = json.load(open(f"{ROOT}/data/latlex.json", encoding="utf-8"))
    ls = {}
    for p in glob.glob(f"{ROOT}/data/ls/*.json"):
        ls.update(json.load(open(p, encoding="utf-8")))

    buckets = defaultdict(dict)
    matched_exact = matched_loose = 0
    sample_super = None
    for li, (lem, pos, lsid) in enumerate(latlex):
        hw = ""
        if lsid != -1 and str(lsid) in ls:
            hw = re.sub(r"[-^]", "", ls[str(lsid)][0])
        hit = None
        for cand in (hw, lem):
            if cand and nw(cand).lower() in exact_map:
                hit = exact_map[nw(cand).lower()]
                matched_exact += 1
                break
        if not hit:
            for cand in (hw, lem):
                if cand and loose_lat(cand) in loose_map:
                    hit = loose_map[loose_lat(cand)]
                    matched_loose += 1
                    break
        if hit:
            buckets[li // 500][str(li)] = hit
            if loose_lat(lem) == "supersubstantialis":
                sample_super = (li, lem, hit)

    out_dir = f"{ROOT}/data/letym"
    os.makedirs(out_dir, exist_ok=True)
    for bnum, bdata in buckets.items():
        with open(f"{out_dir}/{bnum}.json", "w", encoding="utf-8") as f:
            json.dump(bdata, f, ensure_ascii=False, separators=(",", ":"))

    total = matched_exact + matched_loose
    print(
        f"Latin etymology: {total}/{len(latlex)} ({100*total/len(latlex):.1f}%) "
        f"[exact={matched_exact}, loose={matched_loose}]"
    )
    print("Spot check supersubstantialis:", sample_super)


if __name__ == "__main__":
    build_greek()
    build_latin()
