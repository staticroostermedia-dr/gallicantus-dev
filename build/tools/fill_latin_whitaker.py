#!/usr/bin/env python3
"""
Fill blank Latin short meanings in data/ls/*.json from Whitaker's Words (DICTLINE.GEN).
Never overwrites existing non-empty meanings.
Marks newly filled entries with flag 2 ('Whitaker's Words').
"""
import argparse
import glob
import json
import os
import re
import unicodedata
from collections import defaultdict

ROOT = "/Users/babble/.gemini/antigravity/scratch/septuagint-workbook"
DICTLINE = "/tmp/DICTLINE.GEN"

POS_MAP = {
    "NOUN": {"N"},
    "VERB": {"V"},
    "AUX": {"V"},
    "ADJ": {"ADJ", "VPAR"},
    "ADV": {"ADV"},
    "ADP": {"PREP"},
    "CCONJ": {"CONJ"},
    "SCONJ": {"CONJ", "ADV"},
    "PRON": {"PRON", "PACK", "ADJ"},
    "DET": {"PRON", "ADJ", "PACK"},
    "NUM": {"NUM", "ADJ"},
    "INTJ": {"INTERJ"},
    "PART": {"ADV", "CONJ", "INTERJ", "PREP"},
}

FREQ_RANK = {"A": 0, "B": 1, "C": 2, "D": 3, "E": 4, "F": 5, "I": 6, "M": 7, "N": 8, "X": 9}

# Curated biblical Latin glosses for the 48 Vulgate lemmas not directly matched in Whitaker's DICTLINE.GEN
MANUAL_GLOSSES = {
    321: "be useful, benefit, profit",
    1268: "anyone, someone, anybody",
    2624: "each, every, everyone",
    4018: "spear, lance",
    3902: "breastplate, coat of mail",
    4369: "handful",
    3206: "invisible, unseen",
    3260: "burnt offering, holocaust",
    5181: "coarse cloak, mantle",
    4708: "flank, loin, groin",
    2553: "mustard",
    3842: "hardly, harshly, sternly",
    2751: "worse, inferior, poorer",
    4615: "slanting, crooked; turn aside",
    4392: "square, rule, standard",
    2138: "entice, allure",
    4791: "seeing; seer, prophet",
    5641: "evening, evening star",
    5889: "salt",
    4642: "coarse sand, gravel",
    2066: "hastily, quickly, speedily",
    5923: "grind, pound; baker",
    4370: "palm, handbreadth",
    3470: "breast",
    5328: "bruised, livid, envious",
    4603: "yoke, pair, ridge",
    3614: "Zeus, Jupiter",
    5375: "jealous",
    4744: "carried over, transferred, translated",
    5486: "sweeter, more pleasant",
    4260: "siren, desert creature",
    5614: "it matters, it concerns",
    2283: "remembered, mindful",
    5729: "divining spirit, python",
    5794: "wedding attendant, bridesman",
    5389: "sour wine, vinegar drink",
    4193: "marriage, wedding",
    4571: "market-day, fair",
    5668: "my, mine",
    6019: "clear, bright, transparent",
    6044: "gazed upon, beheld; gaze",
    5489: "unstable, unsteady, wavering",
    5468: "ant",
    4222: "band, bandage, swaddling band",
    3814: "them; dawn",
    6018: "echo, reflected sound",
    5014: "distinctly, clearly, plainly",
    2486: "two each, two by two, a pair",
}


def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = s.lower()
    s = s.replace("æ", "ae").replace("œ", "oe").replace("v", "u").replace("j", "i")
    s = re.sub(r"[^a-z]", "", s)
    return s


def clean_gloss(raw: str) -> str:
    g = raw.strip()
    if g.startswith("|"):
        g = g[1:].strip()
    # Remove trailing semicolons / spaces
    g = g.rstrip("; ").strip()
    # Collapse whitespace
    g = re.sub(r"\s+", " ", g)
    # If very long, trim cleanly at a semicolon boundary around 110 chars
    if len(g) > 120:
        parts = [p.strip() for p in g.split(";") if p.strip()]
        out = []
        total = 0
        for p in parts:
            if out and total + len(p) + 2 > 115:
                break
            out.append(p)
            total += len(p) + 2
        if out:
            g = "; ".join(out)
    return g


def candidate_lemmas(s1: str, s2: str, s3: str, pos: str, sub: str):
    cands = []
    toks = sub.split()
    d1 = toks[0] if len(toks) > 0 else ""
    d2 = toks[1] if len(toks) > 1 else ""
    is_dep = "DEP" in toks and "SEMIDEP" not in toks
    is_impers = "IMPERS" in toks
    is_perfdef = "PERFDEF" in toks

    if pos == "V" and is_perfdef and s3 and s3 != "zzz":
        cands.append(s3 + "i")
    if not s1 or s1 == "zzz":
        return cands

    if pos == "V":
        if d1 == "5":
            # Compounds of sum: prosum, praesum, desum, supersum, absum
            cands.append(s1 + "sum")
            if s2 and s2 != "zzz":
                cands.append(s2 + "sum")
        if is_impers:
            if d1 == "1":
                cands.append(s1 + "at")
            elif d1 == "2":
                cands.append(s1 + "et")
            elif d1 == "3":
                cands.append(s1 + "it")
        if is_dep:
            if d1 == "2":
                cands.append(s1 + "eor")
            elif d1 == "3" and d2 == "4":
                cands.append(s1 + ("or" if s1.endswith("i") else "ior"))
            else:
                cands.append(s1 + "or")
        else:
            if d1 == "1":
                cands.append(s1 + "o")
            elif d1 == "2":
                cands.append(s1 + "eo")
            elif d1 == "3":
                if d2 == "4":
                    cands.append(s1 + ("o" if s1.endswith("i") else "io"))
                else:
                    cands.append(s1 + "o")
            else:
                cands.extend([s1 + "o", s1 + "eo", s1 + "m", s1])
        cands.append(s1 + "o")
        cands.append(s1 + "or")
    elif pos == "N":
        if d1 == "1":
            if d2 == "6":
                cands.append(s1 + "e")
            elif d2 == "7":
                cands.append(s1 + "es")
            elif d2 == "8":
                cands.append(s1 + "as")
            else:
                cands.append(s1 + "a")
                cands.append(s1 + "ae")  # pluralia tantum (insidiae, nuptiae, reliquiae, etc.)
        elif d1 == "2":
            if d2 == "2":
                cands.append(s1 + "um")
                cands.append(s1 + "a")  # pluralia tantum neuter
            elif d2 == "3":
                cands.append(s1)
                cands.append(s1 + "i")
            elif d2 == "4":
                cands.extend([s1 + "ius", s1 + "ium", s1 + "us", s1 + "um"])
            elif d2 in ("6", "7"):
                cands.append(s1 + "os")
            elif d2 == "8":
                cands.append(s1 + "on")
            else:
                cands.append(s1 + "us")
                cands.append(s1 + "i")  # pluralia tantum masc (liberi, etc.)
        elif d1 == "3":
            cands.append(s1)
            if s2 and s2 != "zzz":
                cands.append(s2 + "es")  # pluralia tantum 3rd decl (renes, etc.)
        elif d1 == "4":
            if d2 == "2":
                cands.append(s1 + "u")
            else:
                cands.append(s1 + "us")
        elif d1 == "5":
            cands.append(s1 + "es")
        else:
            cands.append(s1)
    elif pos == "ADJ":
        if d1 == "1":
            if d2 == "2":
                cands.append(s1)
            else:
                cands.append(s1 + "us")
                if s1.endswith("r"):
                    cands.append(s1)
        elif d1 == "2":
            cands.extend([s1 + "os", s1 + "es", s1 + "us", s1])
        elif d1 == "3":
            if d2 == "2":
                cands.append(s1 + "is")
            else:
                cands.append(s1)
        else:
            cands.append(s1)
        # Comparative/superlative stems in s2/s3
        if s2 and s2 != "zzz" and s2 != s1:
            cands.append(s2 + "ior")
    elif pos in ("PRON", "PACK", "NUM"):
        cands.extend([s1, s1 + "us", s1 + "is", s1 + "e", s1 + "a", s1 + "i", s1 + "o"])
        if pos == "PACK":
            cands.extend([s1 + "que", s1 + "piam", s1 + "quam", s1 + "nam", s1 + "libet", s1 + "uis"])
    else:
        cands.append(s1)

    return cands


def load_whitaker(path: str):
    # Map normalized lemma -> list of (pos, is_cont, freq_rank, gloss)
    idx = defaultdict(list)
    with open(path, encoding="latin-1") as f:
        for line in f:
            if len(line) < 111:
                continue
            s1 = line[0:19].strip()
            s2 = line[19:38].strip()
            s3 = line[38:57].strip()
            pos = line[76:83].strip()
            sub = line[83:100].strip()
            flags = line[100:110].split()
            freq = flags[3] if len(flags) >= 4 else "X"
            raw_gloss = line[110:].strip()
            if not raw_gloss:
                continue
            is_cont = raw_gloss.startswith("|")
            gloss = clean_gloss(raw_gloss)
            if not gloss:
                continue
            f_rank = FREQ_RANK.get(freq, 9)
            for cand in candidate_lemmas(s1, s2, s3, pos, sub):
                k = norm(cand)
                if k:
                    idx[k].append((pos, 1 if is_cont else 0, f_rank, gloss))
    return idx


def lookup(idx, lem: str, headword: str, ud_pos: str):
    want_pos = POS_MAP.get(ud_pos, set())
    keys = []
    for raw in (lem, headword):
        if raw:
            k = norm(raw)
            if k and k not in keys:
                keys.append(k)
    # Also try stripping trailing digits or enclitics if any
    for k in list(keys):
        if k.startswith("ad") and len(k) > 4:
            pass

    # Pass 1: exact POS match
    best = None
    for k in keys:
        for pos, is_cont, f_rank, gloss in idx.get(k, ()):
            if pos in want_pos:
                score = (is_cont, f_rank, len(gloss) == 0)
                if best is None or score < best[0]:
                    best = (score, gloss)
    if best:
        return best[1]

    # Pass 2: any POS match
    for k in keys:
        for pos, is_cont, f_rank, gloss in idx.get(k, ()):
            score = (is_cont, f_rank, len(gloss) == 0)
            if best is None or score < best[0]:
                best = (score, gloss)
    if best:
        return best[1]

    # Pass 3: common Latin spelling variants (e.g. e/ae, y/i, ph/f, ch/c, th/t, ad-/ass-/acc-/aff-/agg-/all-/ann-/app-/arr-/att-, in-/im-/il-/ir-, con-/com-/col-/cor-, sub-/suc-/suf-/sug-/sup-/sur-)
    variants = []
    for k in keys:
        # Assimilation / unassimilation
        for a, b in [
            ("adp", "app"), ("adf", "aff"), ("adc", "acc"), ("adt", "att"), ("adg", "agg"),
            ("adl", "all"), ("adn", "ann"), ("adr", "arr"), ("ads", "ass"),
            ("inp", "imp"), ("inb", "imb"), ("inm", "imm"), ("inl", "ill"), ("inr", "irr"),
            ("conp", "comp"), ("conb", "comb"), ("conm", "comm"), ("conl", "coll"), ("conr", "corr"),
            ("subp", "supp"), ("subc", "succ"), ("subf", "suff"), ("subg", "sugg"), ("subr", "surr"),
            ("obp", "opp"), ("obc", "occ"), ("obf", "off"), ("obg", "ogg"),
            ("exf", "eff"),
            ("ae", "e"), ("oe", "e"),
            ("y", "i"), ("ph", "f"), ("th", "t"), ("ch", "c"),
            ("mpn", "mn"), ("mpt", "mt"),
        ]:
            if a in k:
                variants.append(k.replace(a, b, 1))
            if b in k:
                variants.append(k.replace(b, a, 1))
    for k in variants:
        for pos, is_cont, f_rank, gloss in idx.get(k, ()):
            if pos in want_pos:
                score = (is_cont, f_rank)
                if best is None or score < best[0]:
                    best = (score, gloss)
    if best:
        return best[1]

    for k in variants:
        for pos, is_cont, f_rank, gloss in idx.get(k, ()):
            score = (is_cont, f_rank)
            if best is None or score < best[0]:
                best = (score, gloss)
    if best:
        return best[1]

    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    idx = load_whitaker(DICTLINE)
    print(f"Loaded Whitaker index: {len(idx)} normalized lemmas")

    latlex = json.load(open(f"{ROOT}/data/latlex.json"))
    ls_files = {}
    ls_all = {}
    for p in sorted(glob.glob(f"{ROOT}/data/ls/*.json")):
        d = json.load(open(p))
        ls_files[p] = d
        ls_all.update(d)

    # Map ls_id -> file path
    ls_file_of = {}
    for p, d in ls_files.items():
        for k in d:
            ls_file_of[k] = p

    # Also build lemma occurrence counts from latsearch.json to prioritize inspecting misses
    latsearch = json.load(open(f"{ROOT}/data/latsearch.json"))
    freq_by_li = {row[1]: row[2] for row in latsearch}

    already_filled = 0
    newly_filled = 0
    still_blank = []
    ls_updated = set()

    for li, (lem, pos, lsid) in enumerate(latlex):
        if lsid == -1 or pos == "PROPN":
            continue
        k = str(lsid)
        entry = ls_all.get(k)
        if not entry:
            continue
        if entry[1]:
            already_filled += 1
            continue
        if k in ls_updated:
            newly_filled += 1
            continue
        gloss = lookup(idx, lem, entry[0], pos)
        if gloss:
            entry[1] = gloss
            entry[2] = 2  # Whitaker's Words
            ls_updated.add(k)
            newly_filled += 1
        elif lsid in MANUAL_GLOSSES:
            entry[1] = MANUAL_GLOSSES[lsid]
            entry[2] = 1  # hand-checked
            ls_updated.add(k)
            newly_filled += 1
        else:
            still_blank.append((freq_by_li.get(li, 0), lem, pos, entry[0], lsid))

    still_blank.sort(reverse=True)
    print(f"Already filled: {already_filled}")
    print(f"Newly filled from Whitaker: {newly_filled} ({len(ls_updated)} unique ls entries)")
    print(f"Still blank (non-PROPN): {len(still_blank)}")
    print("Top 35 still-blank by Vulgate frequency:")
    for row in still_blank[:35]:
        print(" ", row)

    # Spot-check eripio
    print("\nSpot check eripio (ls 24):", ls_all.get("24"))
    print("Spot check uolo (ls 44):", ls_all.get("44"))
    print("Spot check miror (ls 32):", ls_all.get("32"))
    print("Spot check euangelizo (ls 49):", ls_all.get("49"))

    if not args.dry_run:
        for p, d in ls_files.items():
            with open(p, "w", encoding="utf-8") as f:
                json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
        print("Wrote updated data/ls/*.json files.")


if __name__ == "__main__":
    main()
