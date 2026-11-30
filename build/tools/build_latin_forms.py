#!/usr/bin/env python3
"""
Build Latin conjugation/declension form buckets (data/lforms/<li // 500>.json)
from all tagged tokens in data/vul/*/*.json.
Format per lemma li: [[form, mi, count, "VB|ch|v"], ...]
"""
import glob
import json
import os
import re
import unicodedata
from collections import defaultdict

ROOT = "/Users/babble/.gemini/antigravity/scratch/septuagint-workbook"


def lnorm(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.lower().replace("æ", "ae").replace("œ", "oe").replace("j", "i").replace("v", "u")
    return re.sub(r"[^a-z]", "", s)


def main():
    latlex = json.load(open(f"{ROOT}/data/latlex.json", encoding="utf-8"))
    latmorph = json.load(open(f"{ROOT}/data/latmorph.json", encoding="utf-8"))

    # Per li -> (mi, norm_form) -> [display_form, count, first_ref]
    by_li = defaultdict(dict)
    vul_files = sorted(glob.glob(f"{ROOT}/data/vul/*/*.json"))
    for p in vul_files:
        parts = p.split("/")
        vb, ch = parts[-2], parts[-1][:-5]
        for row in json.load(open(p, encoding="utf-8")):
            v = str(row[0])
            ref = f"{vb}|{ch}|{v}"
            for t in row[3] or ():
                if len(t) < 3:
                    continue
                form, li, mi = t[0], t[1], t[2]
                if li is None or mi is None or li < 0 or li >= len(latlex):
                    continue
                if latlex[li][1] == "PROPN":
                    continue
                nf = lnorm(form)
                if not nf:
                    continue
                key = (mi, nf)
                slot = by_li[li].get(key)
                if slot is None:
                    by_li[li][key] = [form.lower(), 1, ref]
                else:
                    slot[1] += 1

    buckets = defaultdict(dict)
    lemmas_with_charts = 0
    for li, slots in by_li.items():
        # Group by mi, keep top 2 spelling variants per morph tag
        by_mi = defaultdict(list)
        for (mi, nf), (form, cnt, ref) in slots.items():
            by_mi[mi].append((cnt, form, mi, ref))
        out = []
        for mi, items in by_mi.items():
            items.sort(reverse=True)
            for cnt, form, mi, ref in items[:2]:
                out.append([form, mi, cnt, ref])
        if out:
            buckets[li // 500][str(li)] = out
            lemmas_with_charts += 1

    out_dir = f"{ROOT}/data/lforms"
    os.makedirs(out_dir, exist_ok=True)
    for bnum, bdata in buckets.items():
        with open(f"{out_dir}/{bnum}.json", "w", encoding="utf-8") as f:
            json.dump(bdata, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Built data/lforms/ across {len(buckets)} buckets for {lemmas_with_charts} Latin lemmas.")


if __name__ == "__main__":
    main()
