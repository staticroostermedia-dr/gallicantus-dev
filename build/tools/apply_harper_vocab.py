#!/usr/bin/env python3
"""
Replace Lessons 1–10 `words` (and `phrases` where Harper has Vocabulary B)
in workbook/data/unit1.json and workbook/js/data.js with the EXACT Vocabulary
lists from Harper & Weidner (1889), An Introductory New Testament Greek Method.
No extra words added; nothing from Harper's Vocabulary omitted.
"""
import json

ROOT = "/Users/babble/.gemini/antigravity/scratch/septuagint-workbook"
UNIT_JSON = f"{ROOT}/workbook/data/unit1.json"
DATA_JS = f"{ROOT}/workbook/js/data.js"

# Exact Harper & Weidner (1889) Vocabularies for Lessons I–X
HARPER_VOCAB = {
    "1": {
        "words": [
            ["ἡ ἀρχή", "the beginning"],
            ["ἀρχῇ", "in beginning"],
            ["εἰμί", "I am"],
            ["ἐν", "in"],
            ["ἦν", "he was"],
            ["ὁ θεός", "the God"],
            ["καί", "and"],
            ["ὁ λόγος", "the word"],
            ["ὁ (m.), ἡ (f.), τό (n.)", "the"],
            ["οὗτος", "this (nom. masc.)"],
            ["ὁ λόγος οὗτος", "this word"],
            ["οὗτος ὁ λόγος", "this word"],
            ["πρός", "with"],
            ["τόν", "the (acc. masc.)"],
        ],
        "phrases": None,
    },
    "2": {
        "words": [
            ["ἄνθρωπος, ὁ", "man"],
            ["αὐτοῦ, αὐτῷ", "of him, to him"],
            ["αὐτόν", "him"],
            ["αὐτήν", "her"],
            ["αὐτό", "it"],
            ["διά", "through"],
            ["εἷς, μία, ἕν", "one"],
            ["ζωή, ἡ", "life"],
            ["οὐδέ", "not"],
            ["ὅς, ἥ, ὅ", "who, which"],
            ["πάντα", "all things"],
            ["πάντες", "all (men)"],
            ["τῶν", "of the (plur.)"],
            ["φῶς, τό", "light"],
            ["χωρίς", "apart from"],
            ["οὗτος ὁ ἄνθρωπος", "this man"],
        ],
        "phrases": [
            ["γίνομαι", "I am, become, am made"],
            ["γίνεται", "he is, becomes, is made"],
            ["ἐγενόμην", "I became, was made"],
            ["ἐγένετο", "he became, was made"],
            ["γέγονα", "I have become, been made"],
            ["γέγονε(ν)", "he (it) has become, been made"],
        ],
    },
    "3": {
        "words": [
            ["Ἰωάννης, -ου, ὁ", "John"],
            ["λαμβάνω", "I take, receive"],
            ["κατα-λαμβάνω", "I grasp, apprehend"],
            ["ὄνομα, -τος, τό", "name"],
            ["οὐ", "no, not"],
            ["παρά", "with gen., from (indicates source)"],
            ["σκοτία, -ας, ἡ", "darkness"],
            ["στέλλω", "I send, set"],
            ["ἀπο-στέλλω", "I send forth"],
            ["φαίνω", "I shine"],
        ],
        "phrases": [
            ["πιστεύω, πιστεύεις, πιστεύει", "I believe, thou believest, he believes"],
            ["πιστεύομεν, πιστεύετε, πιστεύουσι(ν)", "we believe, you believe, they believe"],
            ["ἔλαβον, ἔλαβες, ἔλαβε(ν)", "I took, thou tookest, he took"],
            ["ἐλάβομεν, ἐλάβετε, ἔλαβον", "we took, you took, they took"],
            ["ἐγενόμην, ἐγένου, ἐγένετο", "I was/became, thou wast, he was"],
            ["ἐγενόμεθα, ἐγένεσθε, ἐγένοντο", "we were, you were, they were"],
        ],
    },
    "4": {
        "words": [
            ["ἀλλά", "but"],
            ["εἰς", "for, into, unto"],
            ["ἐκεῖνος", "that one (yonder)"],
            ["ἔρχομαι", "I come"],
            ["ἵνα", "that"],
            ["μαρτυρία, -ας, ἡ", "witness, testimony"],
            ["μαρτυρέω, -ῶ", "I witness"],
            ["οὐ, οὐκ", "not"],
            ["οὗτος", "this (near)"],
            ["πᾶς, πᾶσα, πᾶν", "all, every (sing.)"],
            ["πάντες, πᾶσαι, πάντα", "all (plur.)"],
            ["περί", "concerning (gen.), around (acc.)"],
            ["πιστεύω", "I believe"],
            ["φῶς, φωτός, τό", "light"],
        ],
        "phrases": [
            ["οὗτος ὁ ἄνθρωπος", "this man"],
            ["αὕτη ἡ μαρτυρία", "this testimony"],
            ["τοῦτο τὸ φῶς", "this light"],
            ["οὗτος, αὕτη, τοῦτο", "this (near)"],
            ["ἦλθεν", "he came (2 aor.)"],
            ["μαρτυρήσω", "I might witness (1 aor. subj.)"],
            ["πιστεύσω", "I might believe"],
            ["ἐπίστευσα", "I believed"],
            ["γινώσκω", "I know"],
        ],
    },
    "5": {
        "words": [
            ["ἀληθινός, -ή, -όν", "true, genuine"],
            ["γινώσκω", "I know"],
            ["ἐρχόμενος, -η, -ον", "coming"],
            ["ἴδιος, ἰδία, ἴδιον", "one’s own"],
            ["κόσμος, -ου, ὁ", "world"],
            ["ὅς, ἥ, ὅ", "who, which"],
            ["παρα-λαμβάνω", "I take to myself, receive"],
            ["φωτίζω", "I give light"],
        ],
        "phrases": [
            ["τὸ φῶς τὸ ἀληθινόν / τὸ ἀληθινὸν φῶς", "the true light (attributive position)"],
            ["ἀληθινὸν τὸ φῶς / τὸ φῶς ἀληθινόν", "the light is true (predicate position)"],
        ],
    },
    "6": {
        "words": [
            ["αἷμα, αἵματος, τό", "blood"],
            ["ἀνήρ, ἀνδρός, ὁ", "man"],
            ["γεννάω, -ῶ", "I beget"],
            ["δέ", "but, moreover"],
            ["δίδωμι", "I give"],
            ["ἐξουσία, -ας, ἡ", "power"],
            ["θέλημα, θελήματος, τό", "will"],
            ["ὅσος, -η, -ον", "as many as"],
            ["πιστεύων, -ουσα, -ον", "believing"],
            ["σάρξ, σαρκός, ἡ", "flesh"],
            ["τέκνον, -ου, τό", "child"],
        ],
        "phrases": None,
    },
    "7": {
        "words": [
            ["ἀλήθεια, -ας, ἡ", "truth"],
            ["δόξα, -ης, ἡ", "glory"],
            ["ἐγώ", "I"],
            ["ἡμεῖς", "we"],
            ["ἡμῖν", "to us"],
            ["ἡμῶν", "of us, our"],
            ["θεάομαι", "I behold, look upon"],
            ["κράζω", "I cry aloud"],
            ["λέγω", "I say"],
            ["μονογενής, -ές", "only-begotten"],
            ["πατήρ, πατρός, ὁ", "father"],
            ["πλήρης, -ες", "full"],
            ["σκηνόω, -ῶ", "I dwell"],
            ["χάρις, χάριτος, ἡ", "grace"],
        ],
        "phrases": None,
    },
    "8": {
        "words": [
            ["εἶπον", "I said"],
            ["εἰπών", "having said"],
            ["ἔμπροσθεν", "before"],
            ["μοῦ", "my"],
            ["Μωϋσῆς, -έως", "Moses"],
            ["νόμος, ὁ", "law"],
            ["ὀπίσω", "after"],
            ["ὅτι", "for, because"],
            ["πλήρωμα, -τος, τό", "fullness"],
            ["πρῶτος, -η, -ον", "first"],
        ],
        "phrases": None,
    },
    "9": {
        "words": [
            ["εἰμί", "I am"],
            ["ἐκεῖνος", "that one, he"],
            ["ἐξηγέομαι", "I lead out, declare"],
            ["ἐρωτάω, -ῶ", "I ask"],
            ["ἑώρακεν", "he has seen"],
            ["ἡγέομαι", "I lead, rule"],
            ["ἱερεύς, -έως, ὁ", "priest"],
            ["κόλπος, -ου, ὁ", "bosom"],
            ["ὁράω, -ῶ", "I see"],
            ["ὅτε", "when"],
            ["οὐδείς", "no one"],
            ["πώποτε", "at any time"],
            ["τίς, τίς, τί", "who? which?"],
            ["υἱός, -οῦ, ὁ", "son"],
            ["ὤν", "being"],
        ],
        "phrases": None,
    },
    "10": {
        # Exact Harper Lesson X Review Vocabulary (Verbs, Nouns, Adjectives, Pronouns, Prepositions, Adverbs, Conjunctions)
        "words": [
            # Verbs (22)
            ["ἀπο-στέλλω", "I send forth"],
            ["γεννάω, -ῶ", "I beget"],
            ["γίνομαι", "I become, am made"],
            ["γινώσκω", "I know"],
            ["δίδωμι", "I give"],
            ["εἰμί", "I am"],
            ["εἶπον", "I said"],
            ["ἔρχομαι", "I come"],
            ["ἐρωτάω, -ῶ", "I ask"],
            ["θεάομαι", "I behold, look upon"],
            ["ἡγέομαι", "I lead, rule"],
            ["ἐξηγέομαι", "I lead out, declare"],
            ["κράζω", "I cry aloud"],
            ["λαμβάνω", "I take, receive"],
            ["κατα-λαμβάνω", "I grasp, apprehend"],
            ["παρα-λαμβάνω", "I take to myself, receive"],
            ["λέγω", "I say"],
            ["μαρτυρέω, -ῶ", "I witness"],
            ["ὁράω, -ῶ", "I see"],
            ["πιστεύω", "I believe"],
            ["σκηνόω, -ῶ", "I dwell"],
            ["φαίνω", "I shine"],
            ["φωτίζω", "I give light"],
            # Nouns (32)
            ["τὸ αἷμα", "blood"],
            ["ἡ ἀλήθεια", "truth"],
            ["ὁ ἄνθρωπος", "man"],
            ["ὁ ἀνήρ", "man"],
            ["ἡ ἀρχή", "beginning"],
            ["ἡ δόξα", "glory"],
            ["ἡ ἐξουσία", "power"],
            ["τὸ θέλημα", "will"],
            ["ὁ θεός", "God"],
            ["ἡ ζωή", "life"],
            ["ὁ ἱερεύς", "priest"],
            ["τὰ Ἱεροσόλυμα", "Jerusalem"],
            ["ὁ Ἰησοῦς", "Jesus"],
            ["ὁ Ἰουδαῖος", "Jew"],
            ["ὁ Ἰωάννης", "John"],
            ["ὁ κόλπος", "bosom"],
            ["ὁ κόσμος", "world"],
            ["ὁ Λευίτης", "Levite"],
            ["ὁ λόγος", "word"],
            ["ἡ μαρτυρία", "witness, testimony"],
            ["ὁ Μωϋσῆς", "Moses"],
            ["ὁ νόμος", "law"],
            ["τὸ ὄνομα", "name"],
            ["ὁ πατήρ", "father"],
            ["τὸ πλήρωμα", "fullness"],
            ["ἡ σάρξ", "flesh"],
            ["ἡ σκοτία", "darkness"],
            ["τὸ τέκνον", "child"],
            ["ὁ υἱός", "son"],
            ["τὸ φῶς", "light"],
            ["ἡ χάρις", "grace"],
            ["ὁ Χριστός", "Christ"],
            # Adjectives (9)
            ["ἀληθινός", "true, genuine"],
            ["εἷς", "one"],
            ["ἴδιος", "one’s own"],
            ["ὁ, ἡ, τό", "the"],
            ["μονογενής", "only-begotten"],
            ["οὐδείς", "no one"],
            ["πᾶς", "all, every"],
            ["πλήρης", "full"],
            ["πρῶτος", "first"],
            # Pronouns (8)
            ["αὐτός", "he, she, it"],
            ["ἐγώ", "I"],
            ["ἐκεῖνος", "that one"],
            ["ὅς, ἥ, ὅ", "who, which"],
            ["ὅσος", "as many as"],
            ["οὗτος", "this"],
            ["σύ", "you (sg.)"],
            ["τίς", "who? which?"],
            # Prepositions (10)
            ["διά", "through"],
            ["εἰς", "into, for"],
            ["ἐκ", "out of, from"],
            ["ἔμπροσθεν", "before"],
            ["ἐν", "in"],
            ["ὀπίσω", "after"],
            ["παρά", "from"],
            ["περί", "concerning"],
            ["πρός", "with, toward"],
            ["χωρίς", "apart from"],
            # Adverbs (5)
            ["ὅτε", "when"],
            ["οὐ", "not"],
            ["οὐδέ", "not even"],
            ["πώποτε", "at any time"],
            ["ὡς", "as"],
            # Conjunctions (5)
            ["ἀλλά", "but"],
            ["δέ", "but, moreover"],
            ["ἵνα", "that"],
            ["καί", "and"],
            ["ὅτι", "for, because"],
        ],
        "phrases": None,
    },
}


def main():
    data = json.load(open(UNIT_JSON, encoding="utf-8"))
    for lid, spec in HARPER_VOCAB.items():
        L = data["lessons"][lid]
        L["words"] = spec["words"]
        if spec["phrases"]:
            L["phrases"] = spec["phrases"]
        elif "phrases" in L:
            del L["phrases"]
        print(f"Lesson {lid}: {len(L['words'])} vocab words" + (f" + {len(L['phrases'])} Vocab B forms/phrases" if spec["phrases"] else ""))

    with open(UNIT_JSON, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    with open(DATA_JS, "w", encoding="utf-8") as f:
        f.write("window.GALLICANTUS_DATA = ")
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write(";\n")
    print("Updated workbook/data/unit1.json and workbook/js/data.js.")


if __name__ == "__main__":
    main()
