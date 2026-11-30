#!/usr/bin/env python3
"""
Link unlinked Latin tokens (len(t) == 1) across data/vul/*/*.json to their
proper data/latlex.json lemma (and data/latmorph.json tag), and update any
matching data/lcx/ rows that had li == -1 so tapped words show their full
dictionary card (meaning, grammar, etymology, descendants, and charts).

Sources used (in priority order):
1. Most frequent (li, mi) already tagged for the same normalized form in data/vul/.
2. Direct lemma match in data/latlex.json (for forms identical to a lemma, e.g. sapiens, compositus).
3. Kaikki Latin Wiktionary inflections (/tmp/lat_kaikki.jsonl.gz form_of -> lemma in latlex.json).
4. Common Latin enclitic stripping (-que, -ve, -ne, -cum -> base form).
"""
import glob
import gzip
import json
import os
import re
import unicodedata
from collections import Counter, defaultdict

ROOT = "/Users/babble/.gemini/antigravity/scratch/septuagint-workbook"
LAT_DUMP = "/tmp/lat_kaikki.jsonl.gz"


def lnorm(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.lower().replace("æ", "ae").replace("œ", "oe").replace("j", "i").replace("v", "u")
    return re.sub(r"[^a-z]", "", s)


def main():
    latlex = json.load(open(f"{ROOT}/data/latlex.json", encoding="utf-8"))
    latmorph = json.load(open(f"{ROOT}/data/latmorph.json", encoding="utf-8"))
    ls = {}
    for p in glob.glob(f"{ROOT}/data/ls/*.json"):
        ls.update(json.load(open(p, encoding="utf-8")))

    # Map normalized lemma -> best li (prefer non-PROPN, then lowest li = more common)
    lem_to_li = {}
    for li, (lem, pos, lsid) in enumerate(latlex):
        k = lnorm(lem)
        if not k:
            continue
        prev = lem_to_li.get(k)
        if prev is None:
            lem_to_li[k] = li
        else:
            prev_pos = latlex[prev][1]
            if prev_pos == "PROPN" and pos != "PROPN":
                lem_to_li[k] = li
        # Also index ls headword without macrons
        if lsid != -1 and str(lsid) in ls:
            hk = lnorm(re.sub(r"[-^]", "", ls[str(lsid)][0]))
            if hk and hk not in lem_to_li:
                lem_to_li[hk] = li

    # Find default morph index for each POS (fallback when only lemma is known)
    pos_default_mi = {}
    for mi, code in enumerate(latmorph):
        pos = code.split("|")[0]
        if pos not in pos_default_mi or len(code) < len(latmorph[pos_default_mi[pos]]):
            pos_default_mi[pos] = mi

    # Pass 1: collect already-tagged (form -> Counter[(li, mi)]) across data/vul/
    vul_files = sorted(glob.glob(f"{ROOT}/data/vul/*/*.json"))
    form_counts = defaultdict(Counter)
    total_untagged_before = 0
    for p in vul_files:
        for row in json.load(open(p, encoding="utf-8")):
            for t in row[3] or ():
                if len(t) >= 3:
                    k = lnorm(t[0])
                    if k:
                        form_counts[k][(t[1], t[2])] += 1
                else:
                    total_untagged_before += 1

    vul_best = {k: cnt.most_common(1)[0][0] for k, cnt in form_counts.items()}
    print(f"Vulgate already-tagged unique forms: {len(vul_best)}; untagged tokens before: {total_untagged_before}")

    # Pass 2: load Kaikki Latin inflections (form -> lemma in latlex)
    print("Loading Kaikki Latin inflections...")
    kaikki_form_to_li = {}
    with gzip.open(LAT_DUMP, "rt", encoding="utf-8") as f:
        for line in f:
            if '"form_of"' not in line and '"alt_of"' not in line:
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            w = d.get("word", "")
            wk = lnorm(w)
            if not wk or wk in vul_best or wk in kaikki_form_to_li:
                continue
            # Look through senses -> form_of / alt_of
            found_li = None
            for s in d.get("senses") or ():
                for key in ("form_of", "alt_of"):
                    for ref in s.get(key) or ():
                        rw = ref.get("word") if isinstance(ref, dict) else ""
                        rk = lnorm(rw)
                        if rk in lem_to_li:
                            found_li = lem_to_li[rk]
                            break
                    if found_li is not None:
                        break
                if found_li is not None:
                    break
            if found_li is not None:
                kaikki_form_to_li[wk] = found_li
    print(f"Kaikki form->latlex mappings: {len(kaikki_form_to_li)}")

    # Special common Vulgate forms/enclitics
    SPECIAL = {
        "mecum": "ego",
        "tecum": "tu",
        "secum": "sui",
        "nobiscum": "nos",
        "uobiscum": "uos",
        "quocum": "qui",
        "quacum": "qui",
        "quibuscum": "qui",
        "cumque": "cum",
        "quicumque": "quicumque",
        "unusquisque": "unusquisque",
        "uniuscuiusque": "unusquisque",
        "unicuique": "unusquisque",
        "unumquemque": "unusquisque",
        "unoquoque": "unusquisque",
        "unaquaeque": "unusquisque",
    }

    def resolve(word: str):
        k = lnorm(word)
        if not k:
            return None
        # 1. Exact Vulgate tagged form
        if k in vul_best:
            return vul_best[k]
        # 2. Special forms
        if k in SPECIAL:
            sk = lnorm(SPECIAL[k])
            if sk in vul_best:
                return vul_best[sk]
            if sk in lem_to_li:
                li = lem_to_li[sk]
                return (li, pos_default_mi.get(latlex[li][1], 0))
        # 3. Direct lemma match in latlex
        if k in lem_to_li:
            li = lem_to_li[k]
            return (li, pos_default_mi.get(latlex[li][1], 0))
        # 4. Kaikki inflection -> latlex
        if k in kaikki_form_to_li:
            li = kaikki_form_to_li[k]
            return (li, pos_default_mi.get(latlex[li][1], 0))
        # 5. Enclitic stripping (-que, -ue, -ne)
        for enc in ("que", "ue", "ne"):
            if len(k) > len(enc) + 2 and k.endswith(enc):
                base = k[: -len(enc)]
                if base in vul_best:
                    return vul_best[base]
                if base in lem_to_li:
                    li = lem_to_li[base]
                    return (li, pos_default_mi.get(latlex[li][1], 0))
                if base in kaikki_form_to_li:
                    li = kaikki_form_to_li[base]
                    return (li, pos_default_mi.get(latlex[li][1], 0))
        return None

    # Apply across data/vul/*/*.json and sync data/lcx/*/*.json where li == -1
    linked = 0
    still_unlinked = 0
    files_changed = 0
    lcx_updated = 0
    remaining = Counter()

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
                res = resolve(t[0])
                if res is not None:
                    li, mi = res
                    row[3][idx] = [t[0], li, mi]
                    changed = True
                    linked += 1
                    # If lcx has a fill for this token with li == -1, attach li so the full card opens!
                    if vcx and str(idx) in vcx and vcx[str(idx)][3] == -1:
                        vcx[str(idx)][3] = li
                        lcx_changed = True
                        lcx_updated += 1
                else:
                    still_unlinked += 1
                    remaining[t[0].lower()] += 1

        if changed:
            json.dump(rows, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
            files_changed += 1
        if lcx_changed and lcx is not None:
            json.dump(lcx, open(lcx_p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    print(f"Linked {linked} previously unlinked tokens across {files_changed} Vulgate files (updated {lcx_updated} lcx links).")
    print(f"Still unlinked: {still_unlinked} ({len(remaining)} unique forms)")
    print("Top 20 still unlinked:", remaining.most_common(20))

    # Spot-check Job 9:2 compositus and Job 9:4 Sapiens
    job9 = json.load(open(f"{ROOT}/data/vul/JOB/9.json", encoding="utf-8"))
    for row in job9:
        if str(row[0]) in ("2", "4"):
            for t in row[3]:
                if any(w in t[0].lower() for w in ("compos", "sapien")):
                    print("Spot check Job 9:" + str(row[0]), t, "->", latlex[t[1]] if len(t) >= 3 else None)


if __name__ == "__main__":
    main()
