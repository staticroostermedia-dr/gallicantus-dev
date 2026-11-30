#!/usr/bin/env python3
"""
Pass 2 for unlinked Vulgate Latin tokens:
For any still-unlinked non-name Latin word (like compositus, sanctum, cunctis,
valde, quidam, unusquisque, quatuor, castra, amen, similiter, amplius, singulos)
whose lemma wasn't in data/latlex.json yet:
1. Resolve inflected form -> lemma via Kaikki Latin (/tmp/lat_kaikki.jsonl.gz)
   (with u/v, i/j, ae/e, tt/t normalization).
2. Look up the lemma's concise English meaning from Whitaker's Words (or Kaikki gloss)
   and etymology from Kaikki.
3. Append new lemma to data/latlex.json, new entry to data/ls/*.json, and etymology
   to data/letym/*.json, then link all matching tokens in data/vul/*/*.json!
"""
import glob
import gzip
import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict

ROOT = "/Users/babble/.gemini/antigravity/scratch/septuagint-workbook"
sys.path.insert(0, f"{ROOT}/build/tools")
import fill_latin_whitaker as fw
import build_etym_all as bea

LAT_DUMP = "/tmp/lat_kaikki.jsonl.gz"

KAIKKI_POS = {
    "noun": "NOUN",
    "verb": "VERB",
    "adj": "ADJ",
    "adv": "ADV",
    "pron": "PRON",
    "det": "DET",
    "num": "NUM",
    "prep": "ADP",
    "conj": "CCONJ",
    "intj": "INTJ",
    "particle": "PART",
    "name": "PROPN",
}


def lnorm(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.lower().replace("æ", "ae").replace("œ", "oe").replace("j", "i").replace("v", "u")
    return re.sub(r"[^a-z]", "", s)


def main():
    latlex = json.load(open(f"{ROOT}/data/latlex.json", encoding="utf-8"))
    latmorph = json.load(open(f"{ROOT}/data/latmorph.json", encoding="utf-8"))
    pos_default_mi = {}
    for mi, code in enumerate(latmorph):
        pos = code.split("|")[0]
        if pos not in pos_default_mi or len(code) < len(latmorph[pos_default_mi[pos]]):
            pos_default_mi[pos] = mi

    # Collect currently unlinked forms in data/vul/
    vul_files = sorted(glob.glob(f"{ROOT}/data/vul/*/*.json"))
    need_forms = set()
    for p in vul_files:
        for row in json.load(open(p, encoding="utf-8")):
            for t in row[3] or ():
                if len(t) < 3:
                    k = lnorm(t[0])
                    if k:
                        need_forms.add(k)
    print(f"Need to resolve {len(need_forms)} unique unlinked forms...")

    # Load Whitaker index for clean definitions
    whitaker = fw.load_whitaker(fw.DICTLINE)

    # Scan Kaikki Latin for (a) form_of/alt_of for our needed forms, (b) lemma info (headword, pos, gloss, etym)
    form_to_lemma = {}  # lnorm(form) -> lnorm(lemma)
    lemma_info = {}  # lnorm(lemma) -> {word, pos, gloss, etym, is_propn}
    with gzip.open(LAT_DUMP, "rt", encoding="utf-8") as f:
        for line in f:
            try:
                d = json.loads(line)
            except Exception:
                continue
            w = d.get("word", "")
            wk = lnorm(w)
            if not wk:
                continue
            pos = KAIKKI_POS.get(d.get("pos", ""), "NOUN")
            senses = d.get("senses") or ()
            # Check if this is an inflected form of a lemma
            ref_lem = None
            first_gloss = ""
            for s in senses:
                if not first_gloss and s.get("glosses"):
                    g = s["glosses"][0]
                    if not re.match(r"^(inflection|form|alternative|dative|ablative|genitive|accusative|nominative|vocative|plural|singular|feminine|masculine|neuter|first|second|third|present|past|future|perfect|imperfect|pluperfect|subjunctive|imperative|passive|active|participle)\b", g, re.I):
                        first_gloss = g
                for key in ("form_of", "alt_of"):
                    for ref in s.get(key) or ():
                        rw = ref.get("word") if isinstance(ref, dict) else ""
                        rk = lnorm(rw)
                        if rk and rk != wk:
                            ref_lem = rk
                            break
                    if ref_lem:
                        break
                if ref_lem:
                    break

            if wk in need_forms and ref_lem and wk not in form_to_lemma:
                form_to_lemma[wk] = ref_lem

            # Store lemma info if it's a real lemma (has a non-inflection gloss or etymology)
            if first_gloss or d.get("etymology_text"):
                raw_e = d.get("etymology_text") or ""
                etym = bea.clean_etym(raw_e, "Latin", w, is_greek=False) if raw_e else ""
                prev = lemma_info.get(wk)
                if prev is None or (prev["pos"] == "PROPN" and pos != "PROPN") or (not prev["gloss"] and first_gloss):
                    lemma_info[wk] = {
                        "word": w,
                        "pos": pos,
                        "gloss": first_gloss[:120],
                        "etym": etym,
                    }

    # Load existing latlex lookup, ls buckets, letym buckets
    lem_to_li = {}
    for li, (lem, pos, lsid) in enumerate(latlex):
        k = lnorm(lem)
        if k and k not in lem_to_li:
            lem_to_li[k] = li

    ls_files = {}
    max_lsid = 0
    for p in sorted(glob.glob(f"{ROOT}/data/ls/*.json")):
        d = json.load(open(p, encoding="utf-8"))
        ls_files[p] = d
        for k in d:
            if int(k) > max_lsid:
                max_lsid = int(k)

    letym_files = {}
    for p in sorted(glob.glob(f"{ROOT}/data/letym/*.json")):
        letym_files[p] = json.load(open(p, encoding="utf-8"))

    def get_or_create_li(lk: str):
        if lk in lem_to_li:
            return lem_to_li[lk]
        info = lemma_info.get(lk)
        if not info or info["pos"] == "PROPN":
            return None
        w_gloss = fw.lookup(whitaker, lk, info["word"], info["pos"])
        gloss = w_gloss or info["gloss"]
        if not gloss:
            return None
        # Add to ls
        nonlocal max_lsid
        max_lsid += 1
        lsid = max_lsid
        bpath = f"{ROOT}/data/ls/{lsid // 500}.json"
        if bpath not in ls_files:
            ls_files[bpath] = {}
        ls_files[bpath][str(lsid)] = [info["word"], gloss, 2 if w_gloss else 0]
        # Add to latlex
        li = len(latlex)
        latlex.append([lk, info["pos"], lsid])
        lem_to_li[lk] = li
        # Add etymology if present
        if info["etym"]:
            epath = f"{ROOT}/data/letym/{li // 500}.json"
            if epath not in letym_files:
                letym_files[epath] = {}
            letym_files[epath][str(li)] = {"t": info["etym"], "d": []}
        return li

    # Resolve all remaining unlinked tokens
    linked = 0
    still = 0
    new_lemmas_start = len(latlex)
    for p in vul_files:
        rows = json.load(open(p, encoding="utf-8"))
        changed = False
        parts = p.split("/")
        vb, ch = parts[-2], parts[-1][:-5]
        lcx_p = f"{ROOT}/data/lcx/{vb}/{ch}.json"
        lcx = json.load(open(lcx_p, encoding="utf-8")) if os.path.exists(lcx_p) else None
        lcx_changed = False

        for row in rows:
            v = str(row[0])
            vcx = lcx.get(v) if lcx else None
            for idx, t in enumerate(row[3] or ()):
                if len(t) >= 3:
                    continue
                k = lnorm(t[0])
                # Try direct lemma, then Kaikki form_of lemma, then common spelling tweaks (quatuor->quattuor)
                cands = [k]
                if k in form_to_lemma:
                    cands.append(form_to_lemma[k])
                if k == "quatuor":
                    cands.append("quattuor")
                li = None
                for c in cands:
                    li = get_or_create_li(c)
                    if li is not None:
                        break
                if li is not None:
                    mi = pos_default_mi.get(latlex[li][1], 0)
                    row[3][idx] = [t[0], li, mi]
                    changed = True
                    linked += 1
                    if vcx and str(idx) in vcx and vcx[str(idx)][3] == -1:
                        vcx[str(idx)][3] = li
                        lcx_changed = True
                else:
                    still += 1

        if changed:
            json.dump(rows, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        if lcx_changed and lcx is not None:
            json.dump(lcx, open(lcx_p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    # Write updated latlex, ls, letym
    json.dump(latlex, open(f"{ROOT}/data/latlex.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for p, d in ls_files.items():
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for p, d in letym_files.items():
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    print(f"Pass 2: added {len(latlex) - new_lemmas_start} new Latin lemmas; linked {linked} more tokens; still unlinked (mostly proper names): {still}")
    job9 = json.load(open(f"{ROOT}/data/vul/JOB/9.json", encoding="utf-8"))
    for row in job9:
        if str(row[0]) in ("2", "4"):
            for t in row[3]:
                if any(w in t[0].lower() for w in ("compos", "sapien")):
                    li = t[1] if len(t) >= 3 else None
                    lsid = latlex[li][2] if li is not None else -1
                    entry = ls_files.get(f"{ROOT}/data/ls/{lsid // 500}.json", {}).get(str(lsid)) if lsid != -1 else None
                    print("Spot check Job 9:" + str(row[0]), t, "->", latlex[li] if li is not None else None, "ls:", entry)


if __name__ == "__main__":
    main()
