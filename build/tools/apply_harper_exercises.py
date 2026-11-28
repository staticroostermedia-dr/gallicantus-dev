#!/usr/bin/env python3
"""Apply complete Harper & Weidner (1889, PD) Exercise 1 (Greek->English) and Exercise 2 (English->Greek)
to Lessons 1-10 in workbook/data/unit1.json and rebuild workbook/js/data.js."""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
W = os.path.join(ROOT, 'workbook')
p = os.path.join(W, 'data', 'unit1.json')
d = json.load(open(p, encoding='utf-8'))

# Streamlined 6-step lesson flow (removes duplicate Pattern and Why? steps)
d['lessonSteps'] = 6
for lid, L in d['lessons'].items():
    L.pop('steps', None)
    L.pop('quizAtStep', None)

def gk_en(pid, ref, greek, answer, distractors, yes=None, no=None):
    return {
        'id': pid, 'kind': 'choose', 'ref': ref, 'greek': greek,
        'prompt': 'Translate into English:',
        'options': [answer] + distractors,
        'answer': answer,
        'yes': yes or f'Yes. {greek} = {answer}',
        'no': no or f'Check the Greek: {greek} = {answer}',
    }

def en_gk(pid, ref, english, target_words, extra_tiles=None):
    tiles = list(target_words) + (extra_tiles or [])
    ans = ' '.join(target_words)
    return {
        'id': pid, 'kind': 'tiles', 'ref': ref, 'english': f'“{english}”',
        'prompt': 'Translate into Greek:',
        'tiles': tiles,
        'target': target_words,
        'yes': f'Yes. {ans}.',
        'no': f'Order: {ans}.',
    }

harper_practice = {
  # LESSON 1: 6 Greek->English + 5 English->Greek (11 total — ALL of Harper Lesson I)
  '1': [
    gk_en('h1_1', 'Exercise 1.1', 'Εἰμὶ ἡ ἀρχή.', 'I am the beginning.', ['He was in the beginning.', 'The Word was the beginning.', 'God is the beginning.']),
    gk_en('h1_2', 'Exercise 1.2', 'Ὁ λόγος ἦν ἐν ἀρχῇ.', 'The Word was in the beginning.', ['God was in the beginning.', 'The Word was with God.', 'This was the Word.']),
    gk_en('h1_3', 'Exercise 1.3', 'Ἐν ἀρχῇ ἦν ὁ θεός.', 'In the beginning was God.', ['In the beginning was the Word.', 'The Word was God.', 'God was with the Word.']),
    gk_en('h1_4', 'Exercise 1.4', 'Καὶ ὁ λόγος ἦν θεός.', 'And the Word was God.', ['And God was with the Word.', 'And this was the Word.', 'And in the beginning was God.']),
    gk_en('h1_5', 'Exercise 1.5', 'Ἐν ἀρχῇ ἦν ὁ λόγος οὗτος.', 'In the beginning was this Word.', ['This was in the beginning with God.', 'The Word was with this God.', 'In the beginning this was God.']),
    gk_en('h1_6', 'Exercise 1.6', 'Πρὸς τὸν θεὸν ἦν.', 'He was with God.', ['God was with him.', 'The Word was God.', 'He was in the beginning.']),
    en_gk('h1_7', 'Exercise 2.1', 'He was in [the] beginning.', ['ἐν', 'ἀρχῇ', 'ἦν']),
    en_gk('h1_8', 'Exercise 2.2', 'And the Word was God.', ['καὶ', 'ὁ', 'λόγος', 'ἦν', 'θεός']),
    en_gk('h1_9', 'Exercise 2.3', 'This was the Word.', ['οὗτος', 'ἦν', 'ὁ', 'λόγος']),
    en_gk('h1_10', 'Exercise 2.4', 'He was with God.', ['πρὸς', 'τὸν', 'θεὸν', 'ἦν']),
    en_gk('h1_11', 'Exercise 2.5', 'God was in [the] beginning.', ['ὁ', 'θεὸς', 'ἦν', 'ἐν', 'ἀρχῇ']),
  ],

  # LESSON 2: 10 Greek->English + 7 English->Greek (17 total — ALL of Harper Lesson II)
  '2': [
    gk_en('h2_1', 'Exercise 1.1', 'Πάντα ἐν ἀρχῇ ἐγένετο.', 'All things were made in the beginning.', ['All things were made through him.', 'Not one thing was made in the beginning.', 'The Word was in the beginning.']),
    gk_en('h2_2', 'Exercise 1.2', 'Ἐν ἀρχῇ ἦν οὐδὲ ἕν.', 'In the beginning there was not one thing.', ['In the beginning were all things.', 'Without him was not one thing.', 'In the beginning was life.']),
    gk_en('h2_3', 'Exercise 1.3', 'Ὁ λόγος ζωὴ ἦν.', 'The Word was life.', ['The life was the Word.', 'The Word was light.', 'Life was in the Word.']),
    gk_en('h2_4', 'Exercise 1.4', 'Ὁ ἄνθρωπος διʼ αὐτοῦ ἐγένετο.', 'The man was made through him.', ['All men were made through him.', 'The man was with him.', 'Through him was the light of men.']),
    gk_en('h2_5', 'Exercise 1.5', 'Ἐν αὐτῷ καὶ διʼ αὐτοῦ ζωὴ ἦν.', 'In him and through him was life.', ['In him was the light of men.', 'Without him there was no life.', 'Through him all things were made.']),
    gk_en('h2_6', 'Exercise 1.6', 'Αὐτόν, αὐτήν, αὐτό.', 'him, her, it.', ['of him, of her, of it.', 'to him, to her, to it.', 'he, she, it.']),
    gk_en('h2_7', 'Exercise 1.7', 'Χωρὶς τοῦ ἀνθρώπου.', 'Apart from the man.', ['Through the man.', 'In the man.', 'Of the men.']),
    gk_en('h2_8', 'Exercise 1.8', 'Ἄνθρωπος ἐγενόμην, ἄνθρωπος γέγονεν.', 'I became man, he has become man.', ['He became man, I have become man.', 'Man was made, all things were made.', 'I am man, he was man.']),
    gk_en('h2_9', 'Exercise 1.9', 'Καὶ χωρὶς αὐτοῦ ἐγένετο οὐδὲ ἕν, ὃ γέγονεν.', 'And apart from him was not one thing made that has been made.', ['And through him were all things made.', 'And in him was life, which has been made.', 'And apart from the man was not one thing made.']),
    gk_en('h2_10', 'Exercise 1.10', 'Πάντες, πάντα.', 'all (masc. pl.), all things (neut. pl.).', ['every man, every thing.', 'of all men, of all things.', 'all things, not one thing.']),
    en_gk('h2_11', 'Exercise 2.1', 'The life was the light of men.', ['ἡ', 'ζωὴ', 'ἦν', 'τὸ', 'φῶς', 'τῶν', 'ἀνθρώπων']),
    en_gk('h2_12', 'Exercise 2.2', 'All things were made through him.', ['πάντα', 'διʼ', 'αὐτοῦ', 'ἐγένετο']),
    en_gk('h2_13', 'Exercise 2.3', 'The Word was life.', ['ὁ', 'λόγος', 'ζωὴ', 'ἦν']),
    en_gk('h2_14', 'Exercise 2.4', 'Apart from him not one thing was made.', ['χωρὶς', 'αὐτοῦ', 'ἐγένετο', 'οὐδὲ', 'ἕν']),
    en_gk('h2_15', 'Exercise 2.5', 'That which hath been made was life through him.', ['ὃ', 'γέγονεν', 'διʼ', 'αὐτοῦ', 'ζωὴ', 'ἦν']),
    en_gk('h2_16', 'Exercise 2.6', 'The man, of the men; through him, in him, without him.', ['ὁ', 'ἄνθρωπος,', 'τῶν', 'ἀνθρώπων·', 'διʼ', 'αὐτοῦ,', 'ἐν', 'αὐτῷ,', 'χωρὶς', 'αὐτοῦ']),
    en_gk('h2_17', 'Exercise 2.7', 'He is made man, he was made man, he hath been made man.', ['ἄνθρωπος', 'γίνεται,', 'ἄνθρωπος', 'ἐγένετο,', 'ἄνθρωπος', 'γέγονεν']),
  ],

  # LESSON 3: 8 Greek->English + 8 English->Greek (16 total — ALL of Harper Lesson III)
  '3': [
    gk_en('h3_1', 'Exercise 1.1', 'Τὸ φῶς τῶν ἀνθρώπων ἐν τῇ ἀρχῇ φαίνει.', 'The light of men shines in the beginning.', ['The light of men shone in the darkness.', 'The darkness did not overcome the light.', 'In the beginning was the light of men.']),
    gk_en('h3_2', 'Exercise 1.2', 'Ὁ ἄνθρωπος τὸ φῶς οὐ κατέλαβεν.', 'The man did not apprehend the light.', ['The darkness did not apprehend the light.', 'The man saw the light.', 'The light did not shine on the man.']),
    gk_en('h3_3', 'Exercise 1.3', 'Ὁ θεὸς τὸν ἄνθρωπον ἀποστέλλει.', 'God sends forth the man.', ['The man was sent from God.', 'God knew the man.', 'The man came to God.']),
    gk_en('h3_4', 'Exercise 1.4', 'Παρὰ θεοῦ ἐγένετο.', 'He came from God.', ['He was with God.', 'He was sent to God.', 'Through God it was made.']),
    gk_en('h3_5', 'Exercise 1.5', 'Οὗτος ἦν ἐν τῇ σκοτίᾳ, καὶ τὴν ζωὴν οὐ κατέλαβεν.', 'This one was in the darkness, and did not apprehend the life.', ['This one was the light in the darkness.', 'He came out of darkness into life.', 'The darkness did not apprehend him.']),
    gk_en('h3_6', 'Exercise 1.6', 'Πρὸς τὸν λόγον, διὰ λόγου, χωρὶς λόγου, ἐν λόγῳ, διὰ τῶν λόγων.', 'with the Word, through a word, without a word, in a word, through the words.', ['in the Word, with a word, from a word, of the words.', 'to God, through God, without God, in God.', 'concerning the word, in the beginning, without him.']),
    gk_en('h3_7', 'Exercise 1.7', 'Οὗτος ὁ ἄνθρωπος ἀπεσταλμένος παρὰ θεοῦ ἐν τῇ σκοτίᾳ ἦν.', 'This man, sent from God, was in the darkness.', ['This man was sent from the darkness to God.', 'John was not the light in the darkness.', 'God sent this man into the light.']),
    gk_en('h3_8', 'Exercise 1.8', 'Ὄνομα αὐτῷ ἦν Ἰωάννης.', 'His name was John.', ['John was sent from God.', 'The man’s name was not John.', 'John bore witness to the name.']),
    en_gk('h3_9', 'Exercise 2.1', 'All things were made through him.', ['πάντα', 'διʼ', 'αὐτοῦ', 'ἐγένετο']),
    en_gk('h3_10', 'Exercise 2.2', 'Through him we believe.', ['διʼ', 'αὐτοῦ', 'πιστεύομεν']),
    en_gk('h3_11', 'Exercise 2.3', 'The man was in the darkness.', ['ὁ', 'ἄνθρωπος', 'ἦν', 'ἐν', 'τῇ', 'σκοτίᾳ']),
    en_gk('h3_12', 'Exercise 2.4', 'He apprehended the word of the men.', ['κατέλαβεν', 'τὸν', 'λόγον', 'τῶν', 'ἀνθρώπων']),
    en_gk('h3_13', 'Exercise 2.5', 'The light does not shine in the darkness.', ['τὸ', 'φῶς', 'ἐν', 'τῇ', 'σκοτίᾳ', 'οὐ', 'φαίνει']),
    en_gk('h3_14', 'Exercise 2.6', 'I believe, we believe, he believes, they believe.', ['πιστεύω,', 'πιστεύομεν,', 'πιστεύει,', 'πιστεύουσιν']),
    en_gk('h3_15', 'Exercise 2.7', 'His name was not John.', ['ὄνομα', 'αὐτῷ', 'οὐκ', 'ἦν', 'Ἰωάννης']),
    en_gk('h3_16', 'Exercise 2.8', 'All believe through him.', ['πάντες', 'πιστεύουσιν', 'διʼ', 'αὐτοῦ']),
  ],

  # LESSON 4: 8 Greek->English + 6 English->Greek (14 total — ALL of Harper Lesson IV)
  '4': [
    gk_en('h4_1', 'Exercise 1.1', 'Ὃ γέγονεν ζωὴ ἦν.', 'That which has been made was life.', ['All things were made through life.', 'In him was the light.', 'That which came was the Word.']),
    gk_en('h4_2', 'Exercise 1.2', 'Οὗτος ὁ ἄνθρωπος εἰς μαρτυρίαν ἦλθεν.', 'This man came for a witness.', ['That man was not the light.', 'John came to bear witness.', 'This man believed through him.']),
    gk_en('h4_3', 'Exercise 1.3', 'Διʼ αὐτοῦ ἐπίστευσα.', 'Through him I believed.', ['Through him all might believe.', 'I believe in him.', 'Through him we believed.']),
    gk_en('h4_4', 'Exercise 1.4', 'Ἦν τὸ φῶς ὃ ἐν τῇ σκοτίᾳ φαίνει, καὶ ἡ σκοτία αὐτὸ οὐ κατέλαβεν.', 'It was the light which shines in the darkness, and the darkness did not apprehend it.', ['He was not the light, but came to witness to the light.', 'The light shone in the beginning.', 'The darkness came into the light.']),
    gk_en('h4_5', 'Exercise 1.5', 'Εἰς τὸν κόσμον ἦλθον.', 'I came into the world.', ['He came into the world.', 'They came into the world.', 'We were in the world.']),
    gk_en('h4_6', 'Exercise 1.6', 'Ἰωάννης ἦλθεν εἰς μαρτυρίαν, ἵνα πᾶς ἄνθρωπος πιστεύσῃ διʼ αὐτοῦ.', 'John came for a witness, that every man might believe through him.', ['John came that he might bear witness concerning the light.', 'All men believed through John.', 'That one was not the light, but came for a witness.']),
    gk_en('h4_7', 'Exercise 1.7', 'Γινώσκω, γινώσκει, πιστεύομεν, πιστεύουσι(ν), γίνομαι, γίνεται, ἔρχομαι, ἔρχεται.', 'I know, he knows, we believe, they believe, I become, he becomes, I come, he comes.', ['I knew, he knew, we believed, they believed.', 'I believe, he believes, we know, they know.', 'I came, he came, I became, he became.']),
    gk_en('h4_8', 'Exercise 1.8', 'Ἐγένετο, γέγονα, γέγονε(ν), ἔλαβον, ἦλθον, ἔλαβε(ν), ἦλθε(ν), ἐμαρτύρησα, μαρτυρήσῃ, πιστεύσῃ, πιστεύσωσιν.', 'was made, I have become, has become, I took, I came, he took, he came, I witnessed, he may witness, he may believe, they may believe.', ['I am made, he is made, I take, I come, I witness, I believe.', 'they were made, they took, they came, they witnessed.', 'he witnesses, he believes, they witness, they believe.']),
    en_gk('h4_9', 'Exercise 2.1', 'In the beginning the Word was with God.', ['ἐν', 'ἀρχῇ', 'ὁ', 'λόγος', 'ἦν', 'πρὸς', 'τὸν', 'θεόν']),
    en_gk('h4_10', 'Exercise 2.2', 'All things were made through God.', ['πάντα', 'διὰ', 'θεοῦ', 'ἐγένετο']),
    en_gk('h4_11', 'Exercise 2.3', 'Not one thing was made without him.', ['χωρὶς', 'αὐτοῦ', 'ἐγένετο', 'οὐδὲ', 'ἕν']),
    en_gk('h4_12', 'Exercise 2.4', 'He was the life of men.', ['οὗτος', 'ἦν', 'ἡ', 'ζωὴ', 'τῶν', 'ἀνθρώπων']),
    en_gk('h4_13', 'Exercise 2.5', 'The darkness apprehended not the light.', ['ἡ', 'σκοτία', 'τὸ', 'φῶς', 'οὐ', 'κατέλαβεν']),
    en_gk('h4_14', 'Exercise 2.6', 'John came that he might bear witness concerning the light, and that all might believe.', ['Ἰωάννης', 'ἦλθεν', 'ἵνα', 'μαρτυρήσῃ', 'περὶ', 'τοῦ', 'φωτός,', 'καὶ', 'ἵνα', 'πάντες', 'πιστεύσωσιν']),
  ],

  # LESSON 5: 9 Greek->English + 6 English->Greek (15 total — ALL of Harper Lesson V)
  '5': [
    gk_en('h5_1', 'Exercise 1.1', 'Ἦν τὸ ἀληθινὸν φῶς.', 'It was the true light.', ['The light was true.', 'He was not the true light.', 'The true light came.']),
    gk_en('h5_2', 'Exercise 1.2', 'Ἦν τὸ φῶς ἐρχόμενον εἰς τὸν κόσμον.', 'The light was coming into the world.', ['The world was made through the light.', 'The light was in the world.', 'He came to his own.']),
    gk_en('h5_3', 'Exercise 1.3', 'Πάντα ἄνθρωπον φωτίζει.', 'It lightens every man.', ['Every man knows the light.', 'All men came to the light.', 'He received every man.']),
    gk_en('h5_4', 'Exercise 1.4', 'Ἐν τῷ κόσμῳ οὐκ ἦν.', 'He was not in the world.', ['He was in the world.', 'The world did not know him.', 'He came into the world.']),
    gk_en('h5_5', 'Exercise 1.5', 'Πάντα διʼ αὐτοῦ ἐγένετο.', 'All things were made through him.', ['The world was made through him.', 'Through him all might believe.', 'All men were made through him.']),
    gk_en('h5_6', 'Exercise 1.6', 'Ἐν ἀρχῇ ὁ κόσμος ἐγένετο.', 'In the beginning the world was made.', ['In the beginning was the Word.', 'The world was in the beginning.', 'Through him the world was made.']),
    gk_en('h5_7', 'Exercise 1.7', 'Οἱ ἴδιοι αὐτὸν παρέλαβον.', 'His own received him.', ['His own did not receive him.', 'He came to his own.', 'The world received him.']),
    gk_en('h5_8', 'Exercise 1.8', 'Τοῦ φωτός, τῷ κόσμῳ, τὸν κόσμον, πάντα ἄνθρωπον, τῶν ἀνθρώπων, τῇ σκοτίᾳ.', 'of the light, to/in the world, the world (acc.), every man, of men, in/to the darkness.', ['the light, the world, all men, the darkness.', 'from the light, into the world, without men.', 'in the light, of the world, to every man.']),
    gk_en('h5_9', 'Exercise 1.9', 'Γινώσκω, ἔγνω· ἔρχομαι, ἦλθε, ἐρχόμενος· κατέλαβε(ν), παρέλαβον, ἔλαβον.', 'I know, he knew; I come, he came, coming; he apprehended, they received, I/they took.', ['I knew, he knows; I came, he comes; he received, they took.', 'I believe, he believed; I send, he sent.', 'he knows, he comes, he receives, he takes.']),
    en_gk('h5_10', 'Exercise 2.1', 'The light is true.', ['τὸ', 'φῶς', 'ἀληθινόν']),
    en_gk('h5_11', 'Exercise 2.2', 'The true light lighteth every man.', ['τὸ', 'ἀληθινὸν', 'φῶς', 'φωτίζει', 'πάντα', 'ἄνθρωπον']),
    en_gk('h5_12', 'Exercise 2.3', 'The light came unto his own.', ['τὸ', 'φῶς', 'εἰς', 'τὰ', 'ἴδια', 'ἦλθεν']),
    en_gk('h5_13', 'Exercise 2.4', 'I do not know him.', ['αὐτὸν', 'οὐ', 'γινώσκω']),
    en_gk('h5_14', 'Exercise 2.5', 'He knew him and received him.', ['αὐτὸν', 'ἔγνω', 'καὶ', 'αὐτὸν', 'παρέλαβεν']),
    en_gk('h5_15', 'Exercise 2.6', 'In the beginning the world was made through him.', ['ἐν', 'ἀρχῇ', 'ὁ', 'κόσμος', 'διʼ', 'αὐτοῦ', 'ἐγένετο']),
  ],

  # LESSON 6: 8 Greek->English + 7 English->Greek (15 total — ALL of Harper Lesson VI)
  '6': [
    gk_en('h6_1', 'Exercise 1.1', 'Αὐτὸν ἔλαβεν.', 'He received him.', ['He did not receive him.', 'They received him.', 'He knew him.']),
    gk_en('h6_2', 'Exercise 1.2', 'Αὐτὸ οὐ κατέλαβεν.', 'It did not apprehend it.', ['He did not receive him.', 'They did not know it.', 'He apprehended it.']),
    gk_en('h6_3', 'Exercise 1.3', 'Αὐτὸν οὐ παρέλαβεν.', 'He did not receive him.', ['He received him.', 'His own did not receive him.', 'He did not know him.']),
    gk_en('h6_4', 'Exercise 1.4', 'Δίδωμι αὐτῷ ἐξουσίαν τέκνον θεοῦ γίνεσθαι.', 'I give to him authority to become a child of God.', ['He gave to them authority to become children of God.', 'They became children of God.', 'He gave him the name of God.']),
    gk_en('h6_5', 'Exercise 1.5', 'Ἔδωκε τοῖς πιστεύουσιν εἰς τὸ ὄνομα αὐτοῦ ἐξουσίαν τέκνα θεοῦ γενέσθαι.', 'He gave to those believing on his name authority to become children of God.', ['Those who believe on his name were born of God.', 'I give to those who believe authority to become children of God.', 'As many as received him believed on his name.']),
    gk_en('h6_6', 'Exercise 1.6', 'Ἐκ θελήματος σαρκὸς ἐγεννήθησαν.', 'They were born of the will of the flesh.', ['They were not born of the will of the flesh.', 'They were born of God.', 'They were born of the will of man.']),
    gk_en('h6_7', 'Exercise 1.7', 'Ἐξ αἱμάτων, ἐξ ἀνδρός, ἐκ θελήματος, ἐκ σαρκός, ἐκ θεοῦ.', 'of bloods, of a man, of a will, of flesh, of God.', ['in blood, with a man, through will, in flesh, to God.', 'the blood, the man, the will, the flesh, God.', 'without blood, without man, without God.']),
    gk_en('h6_8', 'Exercise 1.8', 'Γίνομαι, γίνεσθαι· ἐγένετο, γενέσθαι.', 'I become, to be becoming (pres. inf.); he became, to become (aor. inf.).', ['I came, to come; he gave, to give.', 'I am born, to be born; they were born.', 'I believe, to believe; he believed.']),
    en_gk('h6_9', 'Exercise 2.1', 'They were begotten of God.', ['ἐκ', 'θεοῦ', 'ἐγεννήθησαν']),
    en_gk('h6_10', 'Exercise 2.2', 'They were begotten of the will of the flesh, and of the will of man.', ['ἐκ', 'θελήματος', 'σαρκὸς', 'καὶ', 'ἐκ', 'θελήματος', 'ἀνδρὸς', 'ἐγεννήθησαν']),
    en_gk('h6_11', 'Exercise 2.3', 'He gave to him power to become a child of God.', ['ἔδωκεν', 'αὐτῷ', 'ἐξουσίαν', 'τέκνον', 'θεοῦ', 'γενέσθαι']),
    en_gk('h6_12', 'Exercise 2.4', 'In the beginning was the truth.', ['ἐν', 'ἀρχῇ', 'ἦν', 'ἡ', 'ἀλήθεια']),
    en_gk('h6_13', 'Exercise 2.5', 'He came into the world, and the world was made through him, but the world received him not.', ['εἰς', 'τὸν', 'κόσμον', 'ἦλθεν,', 'καὶ', 'ὁ', 'κόσμος', 'διʼ', 'αὐτοῦ', 'ἐγένετο,', 'ὁ', 'δὲ', 'κόσμος', 'αὐτὸν', 'οὐκ', 'ἔλαβεν']),
    en_gk('h6_14', 'Exercise 2.6', 'I believe on his name and know him.', ['πιστεύω', 'εἰς', 'τὸ', 'ὄνομα', 'αὐτοῦ', 'καὶ', 'αὐτὸν', 'γινώσκω']),
    en_gk('h6_15', 'Exercise 2.7', 'The true light, coming into the world, lighteth every man.', ['τὸ', 'ἀληθινὸν', 'φῶς,', 'ἐρχόμενον', 'εἰς', 'τὸν', 'κόσμον,', 'φωτίζει', 'πάντα', 'ἄνθρωπον']),
  ],

  # LESSON 7: 8 Greek->English + 6 English->Greek (14 total — ALL of Harper Lesson VII)
  '7': [
    gk_en('h7_1', 'Exercise 1.1', 'Σὰρξ ἐγένετο.', 'He became flesh.', ['He dwelt in the flesh.', 'We beheld the flesh.', 'He was born of the flesh.']),
    gk_en('h7_2', 'Exercise 1.2', 'Ἐν τῷ κόσμῳ σκηνόω.', 'I dwell in the world.', ['He dwelt in the world.', 'He dwelt among us.', 'We dwell in the world.']),
    gk_en('h7_3', 'Exercise 1.3', 'Τὴν δόξαν αὐτοῦ θεάομαι.', 'I behold his glory.', ['We beheld his glory.', 'He beheld the glory of God.', 'They beheld his glory.']),
    gk_en('h7_4', 'Exercise 1.4', 'Εἰς τὰ ἴδια ἦλθεν ἀπεσταλμένος παρὰ πατρός, καὶ ἐσκήνωσεν ἐν ἡμῖν, ἀλλʼ οἱ ἴδιοι αὐτὸν οὐκ ἔλαβον.', 'He came to his own, sent from a father, and dwelt among us, but his own received him not.', ['John came sent from God, and dwelt among us.', 'He dwelt in the world and his own received him.', 'We beheld his glory as of an only-begotten from a father.']),
    gk_en('h7_5', 'Exercise 1.5', 'Ἦν μονογενὴς παρὰ θεοῦ, πλήρης φωτὸς καὶ χάριτος.', 'He was an only-begotten from God, full of light and grace.', ['He was full of grace and truth.', 'We beheld the glory of the only-begotten.', 'John bore witness concerning the light and grace.']),
    gk_en('h7_6', 'Exercise 1.6', 'Ἰωάννης ἦλθεν ἵνα μαρτυρήσῃ περὶ αὐτοῦ.', 'John came that he might bear witness concerning him.', ['John bears witness concerning him and cries out.', 'John came that all might believe.', 'He came for a witness to the light.']),
    gk_en('h7_7', 'Exercise 1.7', 'Πάντες αὐτὸν οὐκ ἔλαβον.', 'Not all received him (or: All did not receive him).', ['All received him.', 'His own received him.', 'Not one knew him.']),
    gk_en('h7_8', 'Exercise 1.8', 'Μαρτυρεῖ, μαρτυρήσῃ· γέγονεν, κέκραγεν· λέγων, ἐρχόμενος, ἀπεσταλμένος.', 'he bears witness, he may witness; he has become, he cries out; saying, coming, having been sent.', ['he witnessed, he cried out; to say, to come, to send.', 'they witness, they cry out; said, came, sent.', 'I witness, I become, I cry out, I say.']),
    en_gk('h7_9', 'Exercise 2.1', 'This man came for a witness.', ['οὗτος', 'ὁ', 'ἄνθρωπος', 'ἦλθεν', 'εἰς', 'μαρτυρίαν']),
    en_gk('h7_10', 'Exercise 2.2', 'We beheld the glory of God.', ['ἐθεασάμεθα', 'τὴν', 'δόξαν', 'τοῦ', 'θεοῦ']),
    en_gk('h7_11', 'Exercise 2.3', 'He was the only-begotten of the father, full of life and truth.', ['ἦν', 'μονογενὴς', 'παρὰ', 'πατρός,', 'πλήρης', 'ζωῆς', 'καὶ', 'ἀληθείας']),
    en_gk('h7_12', 'Exercise 2.4', 'The Word became man and dwelt in the world, but the world knew him not.', ['ὁ', 'λόγος', 'ἄνθρωπος', 'ἐγένετο', 'καὶ', 'ἐσκήνωσεν', 'ἐν', 'τῷ', 'κόσμῳ,', 'ὁ', 'δὲ', 'κόσμος', 'αὐτὸν', 'οὐκ', 'ἔγνω']),
    en_gk('h7_13', 'Exercise 2.5', 'He came in order that all might bear witness.', ['ἦλθεν', 'ἵνα', 'πάντες', 'μαρτυρήσωσιν']),
    en_gk('h7_14', 'Exercise 2.6', 'He gave to those believing on his name power to become children of God.', ['ἔδωκεν', 'τοῖς', 'πιστεύουσιν', 'εἰς', 'τὸ', 'ὄνομα', 'αὐτοῦ', 'ἐξουσίαν', 'τέκνα', 'θεοῦ', 'γενέσθαι']),
  ],

  # LESSON 8: 8 Greek->English + 7 English->Greek (15 total — ALL of Harper Lesson VIII)
  '8': [
    gk_en('h8_1', 'Exercise 1.1', 'Ὁ εἰπών, ὁ ἐρχόμενος.', 'he who said, he who comes.', ['he said, he came.', 'saying, coming.', 'he who says, he who came.']),
    gk_en('h8_2', 'Exercise 1.2', 'Ὀπίσω μου, ἔμπροσθέν μου, πρῶτός μου.', 'after me, before me, prior to me.', ['with me, through me, from me.', 'after him, before him, first of all.', 'concerning me, in me, without me.']),
    gk_en('h8_3', 'Exercise 1.3', 'Οὗτος ἐν τῷ κόσμῳ πρῶτός μου ἦν.', 'This one was in the world before me.', ['He who comes after me is before me.', 'This one came into the world after me.', 'He was first in the world.']),
    gk_en('h8_4', 'Exercise 1.4', 'Ἐκ τοῦ πληρώματος αὐτοῦ πάντες ἐλάβομεν.', 'Of his fullness we all received.', ['Of his grace we all received.', 'We all beheld his fullness.', 'Grace and truth came of his fullness.']),
    gk_en('h8_5', 'Exercise 1.5', 'Ἐκ τῆς χάριτος αὐτοῦ ἡμεῖς πάντες ἐλάβομεν.', 'Of his grace we all received.', ['Grace upon grace we received.', 'The law was given through grace.', 'Of his fullness we received.']),
    gk_en('h8_6', 'Exercise 1.6', 'Τὸν νόμον αὐτοῖς ἔδωκεν.', 'He gave the law to them.', ['The law was given through Moses.', 'They received the law from him.', 'Moses gave them grace.']),
    gk_en('h8_7', 'Exercise 1.7', 'Τὸ φῶς καὶ ἡ ζωὴ καὶ ἡ χάρις καὶ ἡ ἀλήθεια διὰ Ἰησοῦ Χριστοῦ ἐδόθησαν.', 'The light and the life and the grace and the truth were given through Jesus Christ.', ['The law was given through Moses, but grace through Jesus Christ.', 'Jesus Christ gave light and life to the world.', 'Grace and truth came through Moses.']),
    gk_en('h8_8', 'Exercise 1.8', 'Ἐγένετο, ἔλαβον, κατέλαβεν, παρέλαβεν, ἦλθεν, ἔγνω, ἐγεννήθησαν.', 'he became, I/they took, he apprehended, he received, he came, he knew, they were born.', ['he becomes, I take, he comes, he knows, they are born.', 'he gave, was given, he dwelt, we beheld.', 'he cried out, he witnessed, they believed.']),
    en_gk('h8_9', 'Exercise 2.1', 'God gave the law.', ['ὁ', 'θεὸς', 'ἔδωκεν', 'τὸν', 'νόμον']),
    en_gk('h8_10', 'Exercise 2.2', 'The law was given to them.', ['ὁ', 'νόμος', 'ἐδόθη', 'αὐτοῖς']),
    en_gk('h8_11', 'Exercise 2.3', 'We all received grace.', ['ἡμεῖς', 'πάντες', 'ἐλάβομεν', 'χάριν']),
    en_gk('h8_12', 'Exercise 2.4', 'Truth came through Jesus Christ.', ['ἡ', 'ἀλήθεια', 'διὰ', 'Ἰησοῦ', 'Χριστοῦ', 'ἐγένετο']),
    en_gk('h8_13', 'Exercise 2.5', 'I see him, but I do not know him.', ['αὐτὸν', 'ὁρῶ,', 'ἀλλʼ', 'αὐτὸν', 'οὐ', 'γινώσκω']),
    en_gk('h8_14', 'Exercise 2.6', 'John bears witness concerning the truth.', ['Ἰωάννης', 'μαρτυρεῖ', 'περὶ', 'τῆς', 'ἀληθείας']),
    en_gk('h8_15', 'Exercise 2.7', 'He who comes after me has been before me.', ['ὁ', 'ὀπίσω', 'μου', 'ἐρχόμενος', 'ἔμπροσθέν', 'μου', 'γέγονεν']),
  ],

  # LESSON 9: All 9 Harper Greek->English + 4 English->Greek (13 total)
  '9': [
    gk_en('h9_1', 'Exercise 1.1', 'Τὸν ἄνθρωπον οὐδεὶς ἑώρακεν.', 'No one has seen the man.', ['No one has ever seen God.', 'The man has seen no one.', 'No one knew the man.']),
    gk_en('h9_2', 'Exercise 1.2', 'Ὁ Χριστὸς μονογενὴς θεός ἐστιν.', 'The Christ is the only-begotten God.', ['The Christ declared the Father.', 'The only-begotten Son is in the world.', 'John is not the Christ.']),
    gk_en('h9_3', 'Exercise 1.3', 'Εἰς τὸν κόλπον τοῦ πατρὸς ἐκεῖνος ἦν.', 'That one was in the bosom of the Father.', ['He came from the Father.', 'That one declared the Father.', 'He dwelt in the house of the Father.']),
    gk_en('h9_4', 'Exercise 1.4', 'Αὕτη ἐστὶν ἡ μαρτυρία ἡ ἀληθινή.', 'This is the true witness.', ['This is the witness of John.', 'The witness is true.', 'He came for a true witness.']),
    gk_en('h9_5', 'Exercise 1.5', 'Ἐξ Ἱεροσολύμων τοὺς ἱερεῖς πρὸς αὐτὸν ἀπέστειλαν.', 'From Jerusalem they sent the priests to him.', ['The priests sent Levites from Jerusalem.', 'He sent them to Jerusalem.', 'The Jews came from Jerusalem.']),
    gk_en('h9_6', 'Exercise 1.6', 'Ἐγὼ οὐκ εἰμὶ ὁ ἄνθρωπος.', 'I am not the man.', ['I am not the Christ.', 'You are not the man.', 'Who are you?']),
    gk_en('h9_7', 'Exercise 1.7', 'Σὺ τίς εἶ; σὺ Ἰωάννης εἶ; οὐκ εἰμί.', 'Who are you? Are you John? I am not.', ['Who is he? Is he John? He is not.', 'What do you say? I am John.', 'Are you the Christ? I am not.']),
    gk_en('h9_8', 'Exercise 1.8', 'Ὁ προφήτης εἶ σύ; λέγει· Οὐκ εἰμί.', 'Are you the prophet? He says: I am not.', ['Are you the Christ? He says: I am.', 'Who is the prophet? I do not know.', 'He says: You are the prophet.']),
    gk_en('h9_9', 'Exercise 1.9', 'Ἐσκήνωσεν, ἀπέστειλαν· ἐθεασάμεθα, ἐξηγήσατο· ἐδόθη, ἐγεννήθησαν· μαρτυρήσῃ, πιστεύσῃ· πιστεύσωσιν, ἐρωτήσωσιν.', 'he dwelt, they sent; we beheld, he declared; was given, were born; he may witness, he may believe; they may believe, they may ask.', ['he dwells, they send; we behold, he declares; is given, are born.', 'they dwelt, he sent; he beheld, they declared.', 'to dwell, to send, to behold, to ask.']),
    en_gk('h9_10', 'Exercise 2.1', 'No one has seen God at any time.', ['θεὸν', 'οὐδεὶς', 'ἑώρακεν', 'πώποτε']),
    en_gk('h9_11', 'Exercise 2.2', 'Who are you?', ['σὺ', 'τίς', 'εἶ;']),
    en_gk('h9_12', 'Exercise 2.3', 'This is the witness of John.', ['αὕτη', 'ἐστὶν', 'ἡ', 'μαρτυρία', 'τοῦ', 'Ἰωάννου']),
    en_gk('h9_13', 'Exercise 2.4', 'That they might ask him.', ['ἵνα', 'ἐρωτήσωσιν', 'αὐτόν']),
  ],
}

for lid, items in harper_practice.items():
    d['lessons'][lid]['practice'] = items
    ch = [x for x in items if x['kind'] == 'choose'][:2]
    wr = [x for x in items if x['kind'] == 'tiles'][:2]
    d['lessons'][lid]['choices'] = [
        {'key': 'c0' if idx == 0 else 'c1', 'prompt': x['prompt'], 'greek': x['greek'], 'options': x['options'], 'answer': x['answer'], 'yes': x['yes'], 'no': x['no']}
        for idx, x in enumerate(ch)
    ]
    d['lessons'][lid]['writes'] = [
        {'key': 'w0' if idx == 0 else 'w1', 'english': x['english'].strip('“”'), 'tiles': x['tiles'], 'target': x['target'], 'yes': x['yes'], 'no': x['no']}
        for idx, x in enumerate(wr)
    ]

# Lesson 10 (Unit Review): pulls fresh Harper exercises from across Lessons 1-9
d['lessons']['10']['practice'] = [
    harper_practice['1'][3], harper_practice['2'][0], harper_practice['3'][1], harper_practice['4'][5],
    harper_practice['5'][2], harper_practice['6'][4], harper_practice['7'][4], harper_practice['8'][6],
    harper_practice['9'][0], harper_practice['2'][11], harper_practice['3'][11], harper_practice['5'][11],
    harper_practice['7'][10], harper_practice['8'][10], harper_practice['9'][11],
]

json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
with open(os.path.join(W, 'js', 'data.js'), 'w', encoding='utf-8') as f:
    f.write('window.GALLICANTUS_DATA = ')
    json.dump(d, f, ensure_ascii=False, indent=2)
    f.write(';\n')

for i in range(1, 11):
    n = len(d['lessons'][str(i)]['practice'])
    print(f'Lesson {i:2d}: {n:2d} Harper exercises')
