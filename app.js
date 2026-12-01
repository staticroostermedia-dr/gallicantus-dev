/* Gallicantus (Greek-Latin Study Bible) — vanilla JS, no dependencies. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var BOOKS = null, BYID = {}, LEX = null, MORPH = null, COUNTS = null, NTC = null, cache = {}, occCache = {};
  /* Latin layer (study-bible-latin): Clementine Vulgate + Douay-Rheims, Latin lemmas, Lewis & Short short meanings, Greek->Latin word matches.
     Data from build/tools/build_latin.py: data/vulmap.json, data/vul/, data/vp/, data/latlex.json, data/latmorph.json, data/ls/, data/latsearch.json, data/latocc/. */
  var LATIN = true;
  var VULMAP = null, LATMORPH = null, LATSEARCH = null;
  var LEXRED = {"596":"217","2993":"14006","9227":"14077","11534":"14074","4064":"16062","1531":"11586","8887":"9182","9235":"851","416":"14262","11522":"15306","4700":"5440","1758":"11642","2691":"15655","6694":"15267","4152":"15133","4673":"16296","4153":"12011","9695":"12099","5446":"13083","1319":"16174","9759":"15551","9779":"14722","9780":"16208","6735":"11540","7499":"16377","6738":"13182","6745":"13220","840":"11560","2862":"15844","4159":"12298","5401":"11973","1198":"11587","8136":"16439","8188":"16443","9962":"16642","6778":"15394","6781":"13584","6784":"15297","4684":"14935","5460":"12335","3493":"15161","4164":"12055","3241":"13782","6793":"12355","3785":"12063","5469":"13853","6803":"13870","3662":"16493","1055":"16022","11330":"75","9994":"6","10135":"10","10014":"255","10049":"441","10146":"525","10000":"613","10053":"405","10062":"890","10015":"964","10505":"1712","10347":"4651","10608":"10122","10160":"2090","10101":"3204","10346":"3057","10318":"472","10255":"7539","10711":"9184","11390":"10715","10060":"465","9993":"10054","9997":"10054","10044":"1168","10749":"1168","11353":"5369","10420":"4513","16507":"928"};   /* = data/lexredirect.json (ἀπολλύω merged into ἀπόλλυμι; unused empty duplicate entries forwarded to the filled entry) */
  var GFIX = null, NTREF = null, VULW = null, LATLEX = null, NOTES = null, CHN = {}, ENSTAT = {};
  var cur = { book: null, ch: null }, selLex = null;
  /* Brenton's Greek has one form of each book, so no Version picker is needed in this build. */
  var VERS = {
  }, VBASE = {}, VIS = [];
  Object.keys(VERS).forEach(function (k) { VERS[k].v.forEach(function (x) { VBASE[x[0]] = k; }); });
  function prefOf(base) { var p = load('lxx-ver-' + base); return VERS[base].v.some(function (x) { return x[0] === p; }) ? p : VERS[base].v[0][0]; }
  function computeVis() {   /* visible book order: one entry per book */
    var seen = {}, out = [];
    BOOKS.forEach(function (b) {
      var base = VBASE[b.id];
      if (base === 'Bel' || base === 'Dan' || base === 'Sus') { if (!seen.SDB) { seen.SDB = 1; ['Sus', 'Dan', 'Bel'].forEach(function (k) { out.push(BYID[prefOf(k)]); }); } return; }
      if (!base) { out.push(b); return; }
      if (!seen[base]) { seen[base] = 1; out.push(BYID[prefOf(base)]); }
    });
    VIS = out; VIS.forEach(function (b, i) { b.vi = i; });
  }
  function bookName(b) { var base = VBASE[b.id]; return base ? VERS[base].name : b.name; }
  var APP_NAME = 'Gallicantus';
  function displayBookName(b) { return bookName(b); }
  function bookSections() {   /* same three sections on the home page and in the Books drawer */
    var sec = [['Septuagint', []], ['Apocrypha', []], ['New Testament', []]], nt = false;
    VIS.forEach(function (b) { if (b.id === 'Matt' || VBASE[b.id] === 'Matt') nt = true; sec[nt ? 2 : APOC[VBASE[b.id] || b.id] ? 1 : 0][1].push(b); });
    return sec;
  }
  /* Books (or parts) in the Greek Septuagint that are not in the Hebrew Bible. Catholic and Orthodox Bibles include most of them (deuterocanonical);
     Protestant Bibles print them apart as the Apocrypha, if at all. */
  var APOC = { Tob: 1, Jdt: 1, '1Macc': 1, '2Macc': 1, '3Macc': 1, '4Macc': 1, Wis: 1, Sir: 1, Bar: 1, EpJer: 1, Sus: 1, Bel: 1, '1Esdr': 1, '4Esdr': 1, PrMan: 1 };
  var APOCPART = { Esth: 'Includes the Greek additions to Esther (deuterocanonical / Apocrypha).', Dan: 'Daniel 3:24–90 (Prayer of Azariah and Song of the Three) is a Greek addition (deuterocanonical / Apocrypha). Susanna and Bel are listed as their own books.', Ps: 'Psalm 151 is not in the Hebrew Bible (deuterocanonical / Apocrypha).' };
  var APOCNOTE = 'Deuterocanonical / Apocrypha: in the Greek Septuagint but not in the Hebrew Bible. Catholic and Orthodox Bibles include it (the Orthodox canon is the widest; 3–4 Maccabees, 1 Esdras and the Prayer of Manasseh are not in the Catholic canon); Protestant Bibles print such books separately as the Apocrypha, or leave them out.';
  /* English for the Old Testament: one translation at a time, chosen in the small selector; Brenton is the default. The NT always uses the WEB. */
  /* English: Brenton is the only English shown (OT); WEB for the NT. LXX2012 appears only as a small line in the word pop-up, for verses where it
     differs meaningfully from Brenton (build/tools/lxx2012_pop.py). An old saved LXX2012 choice ('lxx-entr') is migrated to Brenton. */
  try { if (localStorage.getItem('lxx-entr')) localStorage.removeItem('lxx-entr'); } catch (e) {}

  function get(url) {
    if (cache[url]) return cache[url];
    return (cache[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status + ' ' + url); return r.json(); })
      .catch(function (e) { delete cache[url]; throw e; }));   /* never remember a failure (e.g. offline): retry next time */
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return s.normalize('NFD').replace(/[\u0300-\u036f\u1fbd\u1fbf\u1ffe\u02bc\u2019]/g, '').toLowerCase().replace(/ς/g, 'σ'); }
  /* 'Also in' is hidden for common words (articles, prepositions, conjunctions, particles, pronouns, interjections):
     decided by the entry's word class (lexicon, or the tapped word's grammar code when the class is blank / Latin UPOS), plus an explicit list. */
  var ALSO_KEEP = { 'Noun': 1, 'Noun (name)': 1, 'Verb': 1, 'Adjective': 1, 'Adverb': 1, 'Adverb (name)': 1, 'Numeral': 1 };
  var ALSO_KEEP_MORPH = { N: 1, V: 1, A: 1, D: 1, ADV: 1, NUM: 1 };
  var ALSO_KEEP_UPOS = { NOUN: 1, PROPN: 1, VERB: 1, AUX: 1, ADJ: 1, ADV: 1, NUM: 1 };
  var COMMON_GK = {}, COMMON_LA = {};
  ('ὁ ἡ τό καί δέ γάρ ἐν εἰς ἐκ ἐξ ἀπό πρός ἐπί κατά μετά διά περί ὑπό ὑπέρ παρά ἀντί πρό σύν ἐνώπιον ἕνεκα ἕως ἄχρι μέχρι ὡς ὥσπερ καθώς ὅτι ἵνα ὅπως ὅτε ὥστε ' +
   'ἀλλά οὐ οὐκ οὐχ οὐχί μή μήποτε οὐδέ μηδέ οὔτε μήτε τε οὖν ἄν ἐάν εἰ ἤ μέν γε δή ἄρα πλήν ἰδού ἐπεί διότι καίπερ').split(' ').forEach(function (w) { COMMON_GK[norm(w)] = 1; });
  ('et in ad de que cum ex e ab a abs per pro sub super inter ante post propter sine apud usque non ut sed autem enim ergo igitur quia quod quoniam nam ' +
   'vel aut atque ac nec neque si nisi ne quoque etiam tamen ecce sicut quasi vero itaque').split(' ').forEach(function (w) { COMMON_LA[w] = 1; });
  function alsoHidden(lemma, pos, code) {
    if (COMMON_GK[norm(lemma || '')]) return true;
    if (pos) return !ALSO_KEEP[pos];
    return !ALSO_KEEP_MORPH[String(code || '').split('.')[0].replace(/-.*$/, '')];
  }
  function alsoHiddenLat(lemma, upos) { return !!COMMON_LA[String(lemma || '').toLowerCase().replace(/^-/, '')] || !ALSO_KEEP_UPOS[upos]; }
  /* back from an 'Also in' (or any) link returns to the same place: the spot is kept in history.state of the page we leave */
  function saveSpot() {
    if (!cur.book) return;
    var ws = Array.prototype.slice.call(document.querySelectorAll('#main .w, #main .lw')), sel = document.querySelector('#main .w.sel, #main .lw.sel');
    try { history.replaceState({ y: window.scrollY, sel: sel && !$('#panel').hidden ? ws.indexOf(sel) : -1 }, '', location.href); } catch (e) {}
  }
  function restoreSpot() {   /* true when a saved spot was restored (scroll, and the word card that was open) */
    var st = history.state; if (!st || st.y == null) return false;
    window.scrollTo(0, st.y);
    if (st.sel >= 0) { var w = document.querySelectorAll('#main .w, #main .lw')[st.sel]; if (w) w.click(); window.scrollTo(0, st.y); }
    return true;
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function init() {
    Promise.all([get('data/books.json'), get('data/morph.json'), get('data/chapnotes.json').catch(function () { return {}; }), LATIN ? onceGet('data/vulmap.json') : null]).then(function (r) {
      BOOKS = r[0]; MORPH = r[1]; CHN = r[2] || {}; VULMAP = r[3] || {};
      BOOKS.forEach(function (b, i) { b.i = i; BYID[b.id] = b; }); computeVis();
      buildBookList();
      window.addEventListener('hashchange', route);
      document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (a && cur.book && !e.defaultPrevented) saveSpot(); }, true);
      route();
      get('data/lexicon.json').then(function (l) { LEX = l; }); get('data/counts.json').then(function (c) { COUNTS = c; });

    }).catch(fail);
    $('#menuBtn').onclick = function () { toggleDrawer(true); };
    $('#locBtn').onclick = function () { toggleDrawer(true, true); };
    document.querySelectorAll('[data-close]').forEach(function (b) { b.onclick = function () { toggleDrawer(false); }; });
    $('#homeLink').onclick = function () { toggleDrawer(false); };
    document.querySelectorAll('#books .dnav a').forEach(function (a) { a.addEventListener('click', function () { toggleDrawer(false); }); });
    $('#scrim').onclick = function () { toggleDrawer(false); closePanel(); };
    $('#panelClose').onclick = closePanel;
    var pfs = +(load('lxx-pfs') || 1);
    function applyPfs() { $('#panel').style.setProperty('--pfs', pfs + 'rem'); }
    applyPfs();
    if ($('#pSmaller')) $('#pSmaller').onclick = function () { pfs = Math.max(0.85, +(pfs - 0.1).toFixed(2)); store('lxx-pfs', pfs); applyPfs(); };
    if ($('#pLarger')) $('#pLarger').onclick = function () { pfs = Math.min(1.4, +(pfs + 0.1).toFixed(2)); store('lxx-pfs', pfs); applyPfs(); };
    $('#prevBtn').onclick = function () { step(-1); };
    $('#nextBtn').onclick = function () { step(1); };
    $('#searchBtn').onclick = function () { location.hash = '#/search'; };
    $('#themeBtn').onclick = function () {
      var d = document.documentElement, dark = d.dataset.theme ? d.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      d.dataset.theme = dark ? 'light' : 'dark'; store('lxx-theme', d.dataset.theme);
    };
    var sizes = ['1.1rem', '1.3rem', '1.55rem', '1.85rem'], si = +(load('lxx-size') || 1);
    function applySize() { document.documentElement.style.setProperty('--fs', sizes[si]); }
    applySize();
    $('#sizeBtn').onclick = function () { si = (si + 1) % sizes.length; store('lxx-size', si); applySize(); };
    /* English: Brenton is the only English shown (Reader tab); no English switcher. The old 'lxx-en' setting is ignored. */
    document.addEventListener('keydown', function (e) {
      if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'Escape') { closePanel(); toggleDrawer(false); }
      if (e.key === 'ArrowLeft' && cur.book) step(-1);
      if (e.key === 'ArrowRight' && cur.book) step(1);
    });
  }
  function fail(e) { $('#main').innerHTML = '<p>Could not load data: ' + esc(e.message) + '. If you opened the file directly, serve the folder over http (see README).</p>'; }

  function buildBookList() {   /* shorter side menu: the three sections are folded; the current book's section opens with the menu */
    var h = '';
    bookSections().forEach(function (x, i) {
      h += '<button type="button" class="grp" data-g="' + i + '" aria-expanded="false">' + x[0] + '</button><div class="gbody" data-g="' + i + '" hidden>';
      x[1].forEach(function (b) {
        h += '<button class="bk" data-b="' + b.id + '">' + esc(displayBookName(b)) + '</button><div class="chs" data-for="' + b.id + '" hidden></div>';
      });
      h += '</div>';
    });
    $('#bookList').innerHTML = h;
    bmDrawer();
    $('#bookList').onclick = function (e) {
      var gb = e.target.closest('.grp'); if (gb) { openGroup(gb.dataset.g, gb.getAttribute('aria-expanded') !== 'true'); return; }
      var bt = e.target.closest('.bk'); if (bt) {
        var box = $('.chs[data-for="' + bt.dataset.b + '"]'), b = BYID[bt.dataset.b];
        if (b.chapters.length === 1 || (b.latinOnly && !((VULMAP || {})[b.id + '/' + b.chapters[0]] || []).length)) { location.hash = '#/' + b.id + '/' + b.chapters[0]; return; }
        if (!box.innerHTML) box.innerHTML = b.chapters.map(function (c) { return '<a href="#/' + b.id + '/' + c + '">' + (c === 'Prolog' ? 'Prol.' : c) + '</a>'; }).join('');
        box.hidden = !box.hidden;
      }
      if (e.target.closest('.chs a')) toggleDrawer(false);
    };
  }
  function openGroup(g, on) {
    var gb = $('#bookList .grp[data-g="' + g + '"]'), body = $('#bookList .gbody[data-g="' + g + '"]'); if (!gb || !body) return;
    gb.setAttribute('aria-expanded', on ? 'true' : 'false'); body.hidden = !on;
  }
  function toggleDrawer(open, showCur) {
    $('#books').hidden = !open; $('#scrim').hidden = !open && $('#panel').hidden;
    if (open) bmDrawer();
    if (open && cur.book) {
      var cb = $('.bk[data-b="' + cur.book + '"]'), body = cb && cb.closest('.gbody'); if (body) openGroup(body.dataset.g, true);
      document.querySelectorAll('.bk').forEach(function (x) { x.classList.toggle('cur', x.dataset.b === cur.book); });
      if (showCur) { var bt = $('.bk[data-b="' + cur.book + '"]'); var box = bt.nextElementSibling; if (box.hidden) bt.click(); bt.scrollIntoView({ block: 'center' }); }
    }
  }

  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, '')), q = '';
    var qi = h.indexOf('?'); if (qi >= 0) { q = h.slice(qi + 1); h = h.slice(0, qi); }
    var rl = /(^|&)lex=(\d+)/.exec(q); if (rl && LEXRED[rl[2]]) { location.replace('#/' + h + '?' + q.replace(/(^|&)lex=\d+/, '$1lex=' + LEXRED[rl[2]])); return; }   /* merged headword: old id → new id */
    var p = h.split('/').filter(Boolean);
    closePanel(); parkOffline(); $('#main').onclick = null;
    if (p[0] === 'about') return about();
    if (p[0] === 'settings') return settings();
    if (p[0] === 'bookmarks') return bookmarks();
    if (!p[0] || p[0] === 'home') return home();
    if (p[0] === 'search') return search(new URLSearchParams(q).get('q') || '', new URLSearchParams(q).get('lex'), new URLSearchParams(q).get('lat'));
    if (p[0] && VERS[p[0]]) { var vb = BYID[prefOf(p[0])]; location.replace('#/' + vb.id + '/' + (p[1] && vb.chapters.map(String).indexOf(p[1]) >= 0 ? p[1] : vb.chapters[0]) + (p[2] ? '/' + p[2] : '') + (q ? '?' + q : '')); return; }
    if (!p[0] || !BYID[p[0]]) {
      location.replace('#/'); return;
    }
    var b = BYID[p[0]], ch = p[1] && b.chapters.map(String).indexOf(p[1]) >= 0 ? p[1] : String(b.chapters[0]);
    var params = new URLSearchParams(q);
    if (params.get('llex') && !latinFamily(MODE)) { MODE = 'latin'; store('lxx-mode', MODE); applyMode(); }   /* a Latin search result opens in a Latin mode */
    chapter(b, ch, p[2], params.get('lex'), params.get('llex'), params.get('to'));
  }
  function step(d) {
    if (!cur.book) return;
    var b = BYID[cur.book], i = b.chapters.map(String).indexOf(cur.ch) + d;
    if (i < 0) { b = VIS[b.vi - 1]; if (!b) return; i = b.chapters.length - 1; }
    else if (i >= b.chapters.length) { b = VIS[b.vi + 1]; if (!b) return; i = 0; }
    location.hash = '#/' + b.id + '/' + b.chapters[i];
  }
  function chName(b, ch) { return ch === 'Prolog' ? 'Prologue' : ch; }

  function chapter(b, ch, verse, lex, llex, to) {
    if (LATIN && (latinFamily(MODE) || b.latinOnly)) return latinChapter(b, ch, verse, llex, to);
    cur = { book: b.id, ch: ch }; store('lxx-last', b.id + '/' + ch);
    var vbase = VBASE[b.id];
    if (vbase && prefOf(vbase) !== b.id) { store('lxx-ver-' + vbase, b.id); computeVis(); buildBookList(); }
    $('#locBtn').textContent = bookName(b) + ' ' + chName(b, ch);
    document.title = b.name + ' ' + chName(b, ch) + ' — ' + APP_NAME;
    $('#main').innerHTML = '<p class="loading">Loading…</p>';
    get('data/' + b.id + '/' + ch + '.json').then(function (vs) {
      ENSTAT = {};
      if (NOTES === null) onceGet('data/notes.json').then(function (n) { NOTES = n || {}; markNotes(b.id, ch); });
      var h = modeBar() + '<h1>' + esc(bookName(b)) + ' ' + esc(chName(b, ch)) + '</h1>';
      var footNotes = [];
      if (b.id === 'Ps') footNotes.push('Greek (LXX) psalm numbering — e.g. LXX Ps 22 = Hebrew/English Ps 23.');
      if (APOC[b.id]) footNotes.push(APOCNOTE);
      else if (APOCPART[b.id] && (b.id !== 'Ps' || ch === '151')) footNotes.push(APOCPART[b.id]);
      if (vbase) {
        var vcur = VERS[vbase].v.filter(function (x) { return x[0] === b.id; })[0];
        h += '<div class="verpick"><span class="vlab">Version</span><span class="vseg" role="group" aria-label="Greek version">' + VERS[vbase].v.map(function (x) {
          var t = BYID[x[0]], has = t.chapters.map(String).indexOf(String(ch)) >= 0;
          if (x[0] === b.id) return '<span class="vopt on" aria-current="true" title="' + esc(x[2]) + '">' + esc(x[1]) + '</span>';
          if (!has) return '<span class="vopt off" title="' + esc(x[1] + ': not extant for this chapter (' + (t.chapters.length < 6 ? 'only chapters ' + t.chapters.join(', ') : 'different chapters') + '). ' + x[2]) + '">' + esc(x[1]) + '</span>';
          return '<a class="vopt" data-v="' + x[0] + '" href="#/' + x[0] + '/' + ch + '" title="' + esc(x[2]) + '">' + esc(x[1]) + '</a>';
        }).join('') + '</span><span class="vexp">' + esc(vcur[2]) + '</span></div>';
      }
      var cn = CHN[b.id + '/' + ch];
      if (cn) h += '<div class="badge">⚠ <b>English alignment note for this chapter.</b> ' + [cn.moved ? cn.moved + ' verse' + (cn.moved > 1 ? 's' : '') + ' re-matched to Brenton’s numbering (marked [Br. …])' : '', cn.hidden ? cn.hidden + ' verse' + (cn.hidden > 1 ? 's' : '') + ' with English hidden (no reliable match)' : '', cn.joined ? cn.joined + ' verse' + (cn.joined > 1 ? 's' : '') + ' whose English is included with a neighbouring verse' : '', cn.differs ? cn.differs + ' verse' + (cn.differs > 1 ? 's' : '') + ' where Brenton translated a different Greek wording (≠)' : ''].filter(Boolean).join('; ') + '. <a href="#/about">Why?</a></div>';
      vs.forEach(function (v) {
        h += '<p class="verse" id="v' + esc(v[0]) + '"><span class="gk"><span class="vn">' + esc(v[0]) + '</span>';
        v[1].forEach(function (t, i) { h += '<span class="w" data-l="' + t[1] + '" data-m="' + t[2] + '"' + (t.length > 3 ? ' data-o="' + t[3] + '"' : '') + '>' + esc(t[0]) + '</span> '; });
        h += '</span>';
        var es = v[3]; if (es) ENSTAT[v[0]] = es;
        if (b.nt) {
          if (v[2]) h += '<span class="en en3" title="World English Bible">' + esc(v[2]) + '</span>';
        } else if (v[2]) h += '<span class="en en1" title="Brenton 1844">' + esc(v[2]) + (es && es.s === 'm' ? ' <span class="enm" title="Brenton numbers this ' + esc(es.br) + '">[Br. ' + esc(es.br) + ']</span>' : '') + (es && es.s === 'r' ? ' <span class="enm" title="Brenton ends this verse at a different place. Part of his English was moved to sit under the matching Greek (automatic).">↕</span>' : '') + (es && (es.s === 'd' || es.gd) ? ' <span class="enm warn" title="Brenton translated slightly different Greek here: his Greek text has different wording or divides the verses differently, so the English may include or omit words.">≠ Greek differs</span>' : '') + '</span>';
        else if (es && (es.s === 'h' || es.s === 'j') && b.en) h += '<span class="en none">' + (es.s === 'h' ? 'English hidden — Brenton’s verse does not match this Greek (no reliable match found).' : 'English for this verse is included with v. ' + esc(es['with']) + '.') + '</span>';
        h += '</p>';
      });
      var bi = b.chapters.map(String).indexOf(ch);
      var prev = bi > 0 ? [b, b.chapters[bi - 1]] : (VIS[b.vi - 1] ? [VIS[b.vi - 1], VIS[b.vi - 1].chapters.slice(-1)[0]] : null);
      var next = bi < b.chapters.length - 1 ? [b, b.chapters[bi + 1]] : (VIS[b.vi + 1] ? [VIS[b.vi + 1], VIS[b.vi + 1].chapters[0]] : null);
      h += '<nav class="chnav">' + (prev ? '<a href="#/' + prev[0].id + '/' + prev[1] + '">‹ ' + esc(bookName(prev[0])) + ' ' + prev[1] + '</a>' : '<span></span>') +
        (next ? '<a href="#/' + next[0].id + '/' + next[1] + '">' + esc(bookName(next[0])) + ' ' + next[1] + ' ›</a>' : '') + '</nav>';
      var srcNote = b.nt
        ? 'Greek: words of the NA28 text with dictionary forms, grammar and glosses from STEPBible TAGNT (Tyndale House, Cambridge; CC BY 4.0, <a href="https://www.STEPBible.org" target="_blank" rel="noopener">STEPBible.org</a>). English: World English Bible (public domain, eBible.org).'
        : (!b.en ? (vbase ? 'No English is shown for this version: Brenton translated the ' + esc(VERS[vbase].v[0][1]) + ' version. ' : 'No Brenton English is available for this book. ') : '') +
          'Greek: Brenton’s Greek text (1851, Vaticanus-based; public domain, eBible.org). English: Brenton 1851 (public domain), translated from this same Greek. Dictionary forms and grammar are tagged automatically.';
      h += '<p class="small">' + (footNotes.length ? footNotes.map(esc).join(' ') + ' ' : '') + srcNote + ' <a href="#/about">Sources &amp; caveats</a></p>';
      var m = $('#main'); m.innerHTML = h; m.onclick = onWord;
      var wkP = onceGet('data/wk/index.json').then(function (ix) { return ix && ix.indexOf(b.id + '/' + ch) >= 0 ? onceGet('data/wk/' + b.id + '/' + ch + '.json') : null; }).then(function (wk) {   /* separate CC BY-SA layer: Wiktionary form-to-dictionary-form links */
        if (!wk || cur.book !== b.id || String(cur.ch) !== String(ch)) return;
        Object.keys(wk).forEach(function (vn) {
          var ws = document.querySelectorAll('#v' + vn + ' .w');
          Object.keys(wk[vn]).forEach(function (i) { var w = ws[+i], x = wk[vn][i]; if (w) { w.dataset.l = x[0]; w.dataset.m = x[1]; w.dataset.wk = '1'; } });
        });
      });
      var back = history.state && history.state.y != null;
      if (back) { window.scrollTo(0, history.state.y); wkP.then(function () { if (cur.book === b.id && String(cur.ch) === String(ch)) restoreSpot(); }); }
      else if (verse) { var el = verseEl(verse); if (el) { el.scrollIntoView({ block: to ? 'start' : 'center' }); if (to) window.scrollBy(0, -topEdge() - 8); el.classList.add('flash'); } }
      else window.scrollTo(0, 0);
      if (verse && to) markRange(+verse, +to, 'bmhl');
      if (lex) { highlight(lex); if (verse) document.querySelectorAll('#v' + verse.replace(/[^\w]/g, '') + ' .w[data-l="' + lex + '"]').forEach(function (x) { x.classList.add('hit'); }); }
      if (NOTES) markNotes(b.id, ch);
    }).catch(fail);
  }
  function verseEl(verse) {   /* the verse element, or the nearest earlier verse if that number is not shown (e.g. WEB-only verses removed: Matt 17:21) */
    var el = document.getElementById('v' + verse); if (el || !/^\d+$/.test(String(verse))) return el;
    var best = null; verseEls().forEach(function (x) { var n = parseInt(verseNo(x), 10); if (n < +verse && (!best || n >= parseInt(verseNo(best), 10))) best = x; });
    return best || verseEls()[0] || null;
  }
  function markNotes(bid, ch) {
    Object.keys(NOTES || {}).forEach(function (k) {
      var p = k.split('|'); if (p[0] !== bid || p[1] !== String(ch)) return;
      var el = document.getElementById('v' + p[2]); if (!el || el.querySelector('.ntm')) return;
      var m = document.createElement('span'); m.className = 'ntm'; m.title = 'Quoted in the New Testament — tap a word for details';
      m.textContent = 'NT ' + NOTES[k].map(function (x) { return x.nt; }).join(', ');
      el.querySelector('.vn').after(m);
    });
  }
  function highlight(lex) {
    selLex = lex;
    document.querySelectorAll('.w.same').forEach(function (x) { x.classList.remove('same'); });
    if (lex && lex !== '0') document.querySelectorAll('.w[data-l="' + lex + '"]').forEach(function (x) { x.classList.add('same'); });
  }
  function onWord(e) {
    var w = e.target.closest('.w'); if (!w) return;
    document.querySelectorAll('.w.sel').forEach(function (x) { x.classList.remove('sel'); });
    w.classList.add('sel'); highlight(w.dataset.l);
    var ref = w.closest('.verse').id.slice(1);
    (LEX ? Promise.resolve(LEX) : get('data/lexicon.json').then(function (l) { return (LEX = l); })).then(function () { showWord(w.textContent, w.dataset.l, +w.dataset.m, ref, w.dataset.o != null ? +w.dataset.o : null, Array.prototype.indexOf.call(w.parentNode.querySelectorAll('.w'), w), w.dataset.wk === '1'); });
  }
  /* ---------- grammar help (written for this site) ---------- */
  var GRAM = {
    present: 'Present: action viewed as ongoing or repeated, usually in present time ("is doing", "does").',
    imperfect: 'Imperfect: ongoing or repeated action in the PAST ("was doing", "used to do"). Has the augment ἐ- at the front.',
    future: 'Future: action in the future ("will do"). Often marked by -σ- before the ending.',
    aorist: 'Aorist: action viewed as a simple whole event, without focusing on duration — in the indicative usually a simple past ("did", "made"). Very common in narrative.',
    perfect: 'Perfect: a completed action whose result still stands ("has done", "stands written"). Often doubled first letter (reduplication), e.g. γέ-γραπται.',
    pluperfect: 'Pluperfect: a completed past action with a past result ("had done").',
    active: 'Active voice: the subject does the action ("he made").',
    middle: 'Middle voice: the subject acts for or on itself, or is involved in the action. Many verbs are middle in form but active in meaning ("deponent").',
    passive: 'Passive voice: the subject receives the action ("it was made").',
    indicative: 'Indicative mood: a statement or question about what is/was/will be.',
    subjunctive: 'Subjunctive mood: what may/might happen — purpose (ἵνα…), conditions (ἐάν…), "let us…", prohibitions with μή.',
    optative: 'Optative mood: a wish or remote possibility ("may it be…", μὴ γένοιτο "may it not be").',
    imperative: 'Imperative mood: a command or request ("do!", "let him do!").',
    infinitive: 'Infinitive: the verb as a noun — "to do", "doing". Often after verbs like "want", "be able", or with the article (τοῦ ποιῆσαι "in order to do").',
    participle: 'Participle: a verbal adjective — "doing", "having done", "the one who does". It has case, number and gender like an adjective.',
    nominative: 'Nominative case: usually the SUBJECT of the sentence (who/what does the action), or after "is".',
    genitive: 'Genitive case: "of" — possession, source, part ("the word OF God"). Also after some prepositions (ἐκ, ἀπό, διά "through").',
    dative: 'Dative case: "to/for" (indirect object), "in/with/by" (location, means). Also after ἐν and σύν.',
    accusative: 'Accusative case: usually the DIRECT OBJECT (who/what receives the action). Also after εἰς, πρός and others.',
    vocative: 'Vocative case: direct address ("O Lord!").',
    singular: 'Singular: one person or thing.', plural: 'Plural: more than one.', dual: 'Dual: exactly two (rare in the LXX).',
    masculine: 'Masculine grammatical gender.', feminine: 'Feminine grammatical gender.', neuter: 'Neuter grammatical gender.',
    '1st person': '1st person: I / we.', '2nd person': '2nd person: you.', '3rd person': '3rd person: he / she / it / they.',
    article: 'The article ὁ, ἡ, τό = "the". Greek has no word for "a"; an English "a" usually means no article in Greek. The article agrees with its noun in case, number and gender — useful for working out a noun\'s case.',
    lemma: 'Lemma: the dictionary form you look a word up under (for verbs, the 1st person singular present: "I do").'
  };
  var TENSE = { P: 'present', I: 'imperfect', F: 'future', A: 'aorist', X: 'perfect', Y: 'pluperfect' };
  var VOICE = { A: 'active', M: 'middle', P: 'passive', E: 'middle/passive', D: 'middle', O: 'passive', N: 'middle/passive' };
  var MOOD = { I: 'indicative', S: 'subjunctive', O: 'optative', D: 'imperative', N: 'infinitive', P: 'participle' };
  var CASE = { N: 'nominative', G: 'genitive', D: 'dative', A: 'accusative', V: 'vocative' };
  var NUM = { S: 'singular', P: 'plural', D: 'dual' }, GEN = { M: 'masculine', F: 'feminine', N: 'neuter' };
  var PN = { '1S': 'I', '2S': 'you (sg.)', '3S': 'he/she/it', '1P': 'we', '2P': 'you (pl.)', '3P': 'they' };
  function pcode(code) {   // tag code (e.g. V.AAI3S, N.DSF; made by tools/build_clean.py) -> structured parse
    var p = { code: code, pos: code.split('.')[0] }, rest = code.split('.')[1] || '';
    var v = /^V\.([PIFAXY])([AMPEDON])([ISODNP])(.*)$/.exec(code);
    if (v) {
      p.verb = true; p.t = v[1]; p.v = v[2]; p.m = v[3];
      var r = v[4], q;
      if (p.m === 'P' && (q = /^([NGDAV])([SPD])([MFN])/.exec(r))) { p.c = q[1]; p.n = q[2]; p.g = q[3]; }
      else if ((q = /^([123])([SPD])/.exec(r))) { p.pe = q[1]; p.n = q[2]; }
      return p;
    }
    var q2 = /([NGDAV])([SPD])([MFN])?/.exec(rest);
    if (q2) { p.c = q2[1]; p.n = q2[2]; p.g = q2[3] || ''; }
    return p;
  }
  function chip(term, label) { return '<button class="chip" data-g="' + esc(term) + '">' + esc(label || term) + '</button>'; }
  function parseChips(p) {
    var h = '';
    if (p.verb) {
      h += chip(TENSE[p.t]) + chip(VOICE[p.v].split('/')[0], VOICE[p.v]) + chip(MOOD[p.m]);
      if (p.pe) h += chip(p.pe + (p.pe === '1' ? 'st' : p.pe === '2' ? 'nd' : 'rd') + ' person', p.pe + (p.pe === '1' ? 'st' : p.pe === '2' ? 'nd' : 'rd') + ' pers.') + chip(NUM[p.n]);
      if (p.c) h += chip(CASE[p.c]) + chip(NUM[p.n]) + chip(GEN[p.g]);
    } else if (p.c) {
      h += chip(CASE[p.c]) + chip(NUM[p.n]) + (p.g ? chip(GEN[p.g]) : '');
    }
    return h;
  }
  function hint(p, gloss) {   // a short, honest "how to read it" line
    var g = (gloss || '').split(/[;,(]/)[0].trim();
    if (p.verb) {
      if (p.m === 'I' && p.pe) {
        var who = PN[p.pe + p.n] || '';
        var how = { P: 'is/are …-ing, …s', I: 'was/were …-ing (ongoing past)', F: 'will …', A: 'simple past (…ed)', X: 'has/have …ed (result stands)', Y: 'had …ed' }[p.t];
        return 'Reads like: <b>' + esc(who) + '</b> + ' + esc(how) + (p.v === 'P' ? ' — passive: the subject <i>receives</i> the action' : '') + '.';
      }
      if (p.m === 'D') return 'A command' + (p.pe === '3' ? ' to a third party: “let him/them …”' : ': “…!”') + '.';
      if (p.m === 'S') return 'Subjunctive: look for ἵνα (“so that”), ἐάν (“if”), ὅταν (“whenever”) or a “let us …” sense nearby.';
      if (p.m === 'O') return 'Optative: usually a wish — “may … ”.';
      if (p.m === 'N') return 'Infinitive: “to …”.';
      if (p.m === 'P') return 'Participle: “…-ing / having …ed / the one who …”. Its case (' + (CASE[p.c] || '') + ') shows which noun it describes.';
    }
    if (p.c) return { N: 'Nominative: probably the subject (or after “is”).', G: 'Genitive: often “of …”.', D: 'Dative: often “to/for …” or “in/by/with …”.', A: 'Accusative: often the direct object, or after εἰς/πρός (“into/to”).', V: 'Vocative: someone being addressed — “O …!”.' }[p.c];
    return '';
  }
  /* ---------- paradigm from forms attested in the LXX ---------- */
  function mergeForms(fd) {   /* LXX forms (f) + NT forms (nf): same spelling and grammar are counted together */
    var out = [], at = {};
    (fd.f || []).concat(fd.nf || []).forEach(function (x) { var k = x[0] + '|' + x[1]; if (at[k] != null) out[at[k]][2] += x[2]; else { at[k] = out.length; out.push(x.slice()); } });
    return { f: out, b: fd.b };
  }
  function paradigm(fd, curMi, curForm) {
    var rows = fd.f.map(function (x) { return { f: x[0], mi: x[1], n: x[2], ref: x[3], p: pcode((MORPH[x[1]] || [''])[0]) }; });
    var curF = norm(curForm);
    function fmtForms(list) {
      if (!list || !list.length) return '<span class="cg-empty">—</span>';
      return list.slice(0, 2).map(function (x) {
        var r = x.ref.split('|'), isCur = x.mi === curMi && norm(x.f) === curF;
        return '<a class="pf' + (isCur ? ' cur' : '') + '" href="#/' + r[0] + '/' + r[1] + '/' + r[2] + '" title="' + esc(r[0] + ' ' + r[1] + ':' + r[2]) + '">' + esc(x.f) + '</a>';
      }).join(' <span class="cg-sep">/</span> ');
    }
    function cell(list) {
      if (!list || !list.length) return '<td class="empty">—</td>';
      var cur = list.some(function (x) { return x.mi === curMi && norm(x.f) === curF; });
      return '<td' + (cur ? ' class="curcell"' : '') + '>' + fmtForms(list) + '</td>';
    }
    function tabbed(panes) {
      if (!panes.length) return '';
      if (panes.length === 1) return panes[0].html;
      var active = 0;
      panes.forEach(function (p, i) { if (p.hasCur) active = i; });
      return '<div class="cg-wrap"><div class="cgtabs" role="tablist">' +
        panes.map(function (p, i) { return '<button type="button" class="cgtab' + (i === active ? ' on' : '') + '" data-cg="' + i + '">' + esc(p.label) + '</button>'; }).join('') +
        '</div>' +
        panes.map(function (p, i) { return '<div class="cgpane" data-cg="' + i + '"' + (i === active ? '' : ' hidden') + '>' + p.html + '</div>'; }).join('') +
        '</div>';
    }
    var verbs = rows.filter(function (x) { return x.p.verb; });
    if (verbs.length) {
      function voiceGrid(vrows) {
        var specs = [
          ['Indicative Present', function (x) { return x.p.m === 'I' && x.p.t === 'P'; }, 'fin'],
          ['Indicative Imperfect', function (x) { return x.p.m === 'I' && x.p.t === 'I'; }, 'fin'],
          ['Indicative Aorist', function (x) { return x.p.m === 'I' && x.p.t === 'A'; }, 'fin'],
          ['Indicative Future', function (x) { return x.p.m === 'I' && x.p.t === 'F'; }, 'fin'],
          ['Indicative Perfect', function (x) { return x.p.m === 'I' && x.p.t === 'X'; }, 'fin'],
          ['Indicative Pluperfect', function (x) { return x.p.m === 'I' && x.p.t === 'Y'; }, 'fin'],
          ['Subjunctive Present', function (x) { return x.p.m === 'S' && x.p.t === 'P'; }, 'fin'],
          ['Subjunctive Aorist', function (x) { return x.p.m === 'S' && x.p.t === 'A'; }, 'fin'],
          ['Subjunctive Perfect', function (x) { return x.p.m === 'S' && x.p.t === 'X'; }, 'fin'],
          ['Imperative Present', function (x) { return x.p.m === 'D' && x.p.t === 'P'; }, 'imp'],
          ['Imperative Aorist', function (x) { return x.p.m === 'D' && x.p.t === 'A'; }, 'imp'],
          ['Imperative Perfect', function (x) { return x.p.m === 'D' && x.p.t === 'X'; }, 'imp'],
          ['Optative', function (x) { return x.p.m === 'O'; }, 'fin'],
          ['Infinitive', function (x) { return x.p.m === 'N'; }, 'inf'],
        ];
        var cards = [];
        specs.forEach(function (sp) {
          var sub = vrows.filter(sp[1]);
          if (!sub.length) return;
          var body = '';
          if (sp[2] === 'inf') {
            var byT = {};
            sub.forEach(function (x) { var tn = TENSE[x.p.t] || ''; (byT[tn] = byT[tn] || []).push(x); });
            body = '<div class="cg-rows">' + Object.keys(byT).map(function (tn) {
              return '<div class="cg-r"><span class="cg-p">' + esc(tn.slice(0, 4)) + '</span><span class="cg-f">' + fmtForms(byT[tn]) + '</span></div>';
            }).join('') + '</div>';
          } else {
            var pns = sp[2] === 'imp' ? ['2S', '3S', '2P', '3P'] : ['1S', '2S', '3S', '1P', '2P', '3P'];
            body = '<div class="cg-rows">' + pns.map(function (pn) {
              var hits = sub.filter(function (x) { return x.p.pe + x.p.n === pn; });
              var isCur = hits.some(function (x) { return x.mi === curMi && norm(x.f) === curF; });
              return '<div class="cg-r' + (isCur ? ' cg-cur' : '') + '"><span class="cg-p">' + pn[0] + (pn[1] === 'S' ? 's' : 'p') + '</span><span class="cg-f">' + fmtForms(hits) + '</span></div>';
            }).join('') + '</div>';
          }
          cards.push('<div class="cg-box' + (sp[2] === 'inf' ? ' cg-inf' : '') + '"><div class="cg-hd">' + esc(sp[0]) + '</div>' + body + '</div>');
        });
        return '<div class="cg-grid">' + cards.join('') + '</div>';
      }
      function partGrid(prows) {
        var groups = {}, order = [];
        prows.forEach(function (x) {
          var k = x.p.t + x.p.v;
          if (!groups[k]) { groups[k] = []; order.push(k); }
          groups[k].push(x);
        });
        var tOrd = 'PAFXIY', vOrd = 'AMEDPON';
        order.sort(function (a, b) { return tOrd.indexOf(a[0]) - tOrd.indexOf(b[0]) || vOrd.indexOf(a[1]) - vOrd.indexOf(b[1]); });
        return order.map(function (k) {
          var title = (TENSE[k[0]] || '') + ' ' + (VOICE[k[1]] || '');
          return '<div class="cg-box cg-full"><div class="cg-hd">' + esc(title) + '</div>' + nounTable(groups[k], cell) + '</div>';
        }).join('');
      }
      var act = verbs.filter(function (x) { return x.p.m !== 'P' && x.p.v === 'A'; });
      var mp = verbs.filter(function (x) { return x.p.m !== 'P' && x.p.v !== 'A'; });
      var pt = verbs.filter(function (x) { return x.p.m === 'P'; });
      var panes = [];
      if (act.length) panes.push({ label: 'Active', hasCur: act.some(function (x) { return x.mi === curMi; }), html: voiceGrid(act) });
      if (mp.length) panes.push({ label: 'Middle / Passive', hasCur: mp.some(function (x) { return x.mi === curMi; }), html: voiceGrid(mp) });
      if (pt.length) panes.push({ label: 'Participle', hasCur: pt.some(function (x) { return x.mi === curMi; }), html: partGrid(pt) });
      return tabbed(panes);
    }
    var nom = rows.filter(function (x) { return x.p.c; });
    if (!nom.length) return '';
    var genders = ['M', 'F', 'N'].filter(function (g) { return nom.some(function (x) { return x.p.g === g; }); });
    if (genders.length > 1) {
      var gNames = { M: 'Masculine', F: 'Feminine', N: 'Neuter' };
      return tabbed(genders.map(function (g) {
        var sub = nom.filter(function (x) { return x.p.g === g; });
        return { label: gNames[g], hasCur: sub.some(function (x) { return x.mi === curMi; }), html: '<div class="cg-box cg-full">' + nounTable(sub, cell, true) + '</div>' };
      }));
    }
    return '<div class="cg-box cg-full">' + nounTable(nom, cell, true) + '</div>';
  }
  function nounTable(list, cell, simpleCols) {
    var cols = [];
    if (simpleCols) {
      ['S', 'P', 'D'].forEach(function (n) { if (list.some(function (x) { return x.p.n === n; })) cols.push(n); });
    } else {
      ['S', 'P', 'D'].forEach(function (n) {
        ['M', 'F', 'N', ''].forEach(function (g) { if (list.some(function (x) { return x.p.n === n && (x.p.g || '') === g; })) cols.push(n + g); });
      });
    }
    var cases = ['N', 'G', 'D', 'A', 'V'].filter(function (c) { return list.some(function (x) { return x.p.c === c; }); });
    if (!cols.length) return '';
    var nLab = { S: 'Singular', P: 'Plural', D: 'Dual' };
    var h = '<table class="pd"><tr><th></th>' + cols.map(function (c) {
      return '<th>' + (simpleCols ? nLab[c] : (c[0] === 'S' ? 'sg' : c[0] === 'P' ? 'pl' : 'du') + (c[1] ? ' ' + c[1].toLowerCase() : '')) + '</th>';
    }).join('') + '</tr>';
    cases.forEach(function (c) {
      h += '<tr><th>' + CASE[c].slice(0, 3) + '.</th>' + cols.map(function (col) {
        return cell(list.filter(function (x) { return x.p.c === c && x.p.n === col[0] && (simpleCols || (x.p.g || '') === (col[1] || '')); }));
      }).join('') + '</tr>';
    });
    return h + '</table>';
  }
  /* ---------- reading modes: at most two texts each (Drake): Greek · Greek+English (Reader) · Latin · Latin+English · Latin+Greek ---------- */
  var MODES = [['greek', 'Greek', 'Greek', 'Greek only: large, clean text (tap a word for its card)'],
    ['reader', 'Greek + English', 'Gk+En', 'Greek with the English translation (Brenton; WEB in the NT)'],
    ['latin', 'Latin', 'Latin', 'Latin only: the Clementine Vulgate (tap a word for its card)'],
    ['latin-en', 'Latin + English', 'La+En', 'Latin with the Douay-Rheims English (translated from this Latin)'],
    ['latin-gk', 'Latin + Greek', 'La+Gk', 'Latin beside the Greek, verse by verse (paired by content where the numbering differs)']];
  if (!LATIN) MODES = MODES.slice(0, 2);
  var MODE = (function (m) { return MODES.some(function (x) { return x[0] === m; }) ? m : 'reader'; })(load('lxx-mode'));   /* first visit: Greek + English */
  function latinFamily(m) { return m.indexOf('latin') === 0; }
  function applyMode() {
    MODES.forEach(function (x) { document.body.classList.toggle('mode-' + x[0], MODE === x[0]); });
    document.body.classList.toggle('mode-lat', latinFamily(MODE));
    document.querySelectorAll('.modebar button').forEach(function (bt) { bt.setAttribute('aria-pressed', bt.dataset.mode === MODE ? 'true' : 'false'); });
  }
  function modeBar() {
    return '<div class="modestrip"><div class="modebar" role="group" aria-label="Reading mode">' + MODES.map(function (x) {
      return '<button type="button" data-mode="' + x[0] + '" aria-pressed="' + (MODE === x[0]) + '" aria-label="' + esc(x[1]) + '" title="' + esc(x[3]) + '"><span class="ml">' + esc(x[1]) + '</span><span class="ms">' + esc(x[2]) + '</span></button>';
    }).join('') + '</div></div>';
  }

  function topEdge() { var s = document.querySelector('.modestrip'), hdr = document.querySelector('header.top'); return Math.max(hdr ? hdr.getBoundingClientRect().bottom : 0, s ? s.getBoundingClientRect().bottom : 0); }
  function sizeStrip() { var hdr = document.querySelector('header.top'); if (hdr) document.documentElement.style.setProperty('--hh', hdr.offsetHeight + 'px'); }
  window.addEventListener('resize', sizeStrip); setTimeout(sizeStrip, 0);
  function topVerse() {   /* the verse at the top of the screen, and how far below the header + mode strip it starts */
    var y0 = topEdge(), vs = document.querySelectorAll('.verse');
    for (var i = 0; i < vs.length; i++) { var r = vs[i].getBoundingClientRect(); if (r.bottom > y0 + 4) return { el: vs[i], off: r.top - y0 }; }
    return null;
  }
  function setMode(m) {
    if (m === MODE) return;
    var tv = window.scrollY > 10 ? topVerse() : null, re = cur.book && (latinFamily(m) !== latinFamily(MODE) || latinFamily(m));
    MODE = m; store('lxx-mode', m); applyMode();
    if (re) {   /* Greek <-> Latin texts differ: render again, then return to the same verse when it exists in the new view */
      var id = tv && tv.el.id; closePanel(); chapter(BYID[cur.book], cur.ch, null, null);
      if (id) setTimeout(function () { var el = document.getElementById(id) || document.querySelector('[data-gv="' + id.slice(1) + '"]'); if (el) el.scrollIntoView({ block: 'start' }); }, 250);
      return;
    }
    if (tv) window.scrollBy(0, tv.el.getBoundingClientRect().top - topEdge() - tv.off);
  }

  document.addEventListener('click', function (e) { var bt = e.target.closest && e.target.closest('.modebar button'); if (bt) setMode(bt.dataset.mode); });
  applyMode();
  /* ---------- the word panel ---------- */
  var VB_NAMES = { Jer: 'Jeremiah (the LXX chapter order differs from the Vulgate)', Sir: 'Sirach (Vulgate follows a different text and order)', TobBA: 'Tobit (the Vulgate was made from a different original)', TobS: 'Tobit (the Vulgate was made from a different original)', Jdt: 'Judith (the Vulgate was made from a different original)' };
  function bucket(dir, lid) { return get('data/' + dir + '/' + Math.floor(lid / 100) + '.json').then(function (d) { return d[lid]; }).catch(function () { return null; }); }
  function onceGet(url) { return get(url).catch(function () { return null; }); }
  function hebLine(s) {
    if (!s) return '';
    var t = s.replace(/^in LXX (chiefly |mostly |usually |always )?(for\s*)?/i, '').split(/[\d(]|\bal\.|;/)[0].replace(/[\s,.;:]+$/, '').replace(/[,\s]+[A-Z][a-z]*\.?$/, '');
    if (!t || t.length > 45 || !/[\u0590-\u05ff]/.test(t)) return '';
    return '<div class="sub">Heb. ' + esc(t) + '</div>';
  }
  /* Which dictionary actually feeds this entry: STEPBible TBESG marks each definition (AS) = Abbott-Smith (corrected by Tyndale House)
     or (ML) = an edited Middle Liddell entry; entries without a marker are TBESG's own brief gloss. */
  function dictSrc(a) {
    var m = a && a.full ? /\((AS|ML)\)[\s\S]{0,40}$/.exec(a.full) : null, t = m ? m[1] : '';
    if (t === 'AS') return ['Abbott-Smith', 'Abbott-Smith (corrected by Tyndale House), via STEPBible TBESG · CC BY 4.0'];
    if (t === 'ML') return ['Middle Liddell', 'Middle Liddell (edited by Tyndale House; Abbott-Smith has no entry), via STEPBible TBESG · CC BY 4.0'];
    return ['STEP Bible', 'STEPBible TBESG brief definition · CC BY 4.0'];
  }
  function showWord(form, lid, mi, ref, omi, wi, wkl, part) {
    if (!LEX[lid]) {   /* no dictionary form found for this word: show the word and, if there is one, Brenton's likely word — nothing else */
      $('#panelBody').innerHTML = '<div class="sum"><div class="srow"><span class="slem" lang="grc">' + esc(form) + '</span></div><div class="sbw" id="sbw" hidden></div><div class="slx" id="slx" hidden></div></div>';
      $('#panel').hidden = false; $('#panel').scrollTop = 0; document.body.classList.add('pop'); setExp(false);
      $('#panelBody').onclick = null;
      var tk = (showWord.tok = {}); brentonWord(ref, wi, 0, '', function () { return showWord.tok === tk; }); lxxLine(ref, function () { return showWord.tok === tk; });
      return;
    }
    var L = LEX[lid] || ['', '', '', '', '', ''], M = MORPH[mi] || ['', ''], p = pcode(M[0]);
    var lemma = L[0], enc = encodeURIComponent, nChap = document.querySelectorAll('.w[data-l="' + lid + '"]').length;
    var posName = (L[2] || M[1].split(':')[0]).replace(/^Verbs$/, 'Verb');
    var st = L[5] && /^G\d+$/.test(L[5]) && +L[5].slice(1) <= 5624 ? L[5] : '';
    var lsjUrl = L[4] ? 'https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.04.0057:entry=' + enc(L[4]) : 'https://www.perseus.tufts.edu/hopper/searchresults?q=' + enc(lemma);
    var SRC = { D: 'Dodson', T: 'STEP Bible', L: 'Middle Liddell' };
    var src = L[6] || '', alts = L[7] || [], fix = src === 'R' && GFIX && GFIX[lid];
    function slab(c) { return SRC[c] ? ' <span class="gsrc">' + SRC[c] + '</span>' : ''; }
    var prs = M[1].indexOf(':') >= 0 ? M[1].replace(/^[^:]+: ?/, '') : '', pl = posName.toLowerCase() + (prs && prs.toLowerCase() !== posName.toLowerCase() ? ': ' + prs : '');
    var h = '<div class="sum"><div class="srow"><span class="slem" lang="grc">' + esc(lemma) + '</span><span class="tr">' + esc(L[3]) + '</span></div>' +
      (L[1] ? '<div class="sdef">' + esc(L[1]) + '</div>' : '') + (xrefs(L, true) ? '<div class="sxref small">See also ' + xrefs(L, true) + '</div>' : '') + '<div class="scx" id="scx" hidden></div>' +
      '<div class="sparse"><span lang="grc" class="sform">' + esc(form) + '</span> ' + esc(pl) + '</div>' +
      '<div class="sla" id="sla" hidden></div><div class="slx" id="slx" hidden></div>' +
      '<button class="more" id="moreBtn" aria-expanded="false">More ▾</button></div>' +
      '<div id="more" hidden>' +
      '<div class="tabs" id="mtabs"></div><div id="mbody" class="mbody"></div>' +
      '<div class="row" id="etyRow" hidden></div>' +
      '<div class="row" id="descRow" hidden></div>' +
      '<div class="links"><a target="_blank" rel="noopener" href="' + lsjUrl + '">Perseus</a><a target="_blank" rel="noopener" href="https://logeion.uchicago.edu/' + enc(lemma) + '">Logeion</a>' +
      (st ? '<a target="_blank" rel="noopener" href="https://www.blueletterbible.org/lexicon/' + st.toLowerCase() + '/kjv/tr/0-1/">' + esc(st) + '</a>' : '') +
      '<a target="_blank" rel="noopener" href="https://en.wiktionary.org/wiki/' + enc(lemma) + '#Ancient_Greek">Wiktionary</a></div></div>';
    $('#panelBody').innerHTML = h;
    $('#panel').hidden = false; $('#panel').scrollTop = 0; document.body.classList.add('pop');
    setExp(innerWidth >= 1000 && load('lxx-exp') === '1');
    $('#panelBody').onclick = function (e) {
      if (e.target.closest('#moreBtn')) { setExp($('#more').hidden); store('lxx-exp', $('#more').hidden ? '0' : '1'); return; }
      var c = e.target.closest('.chip[data-g]');
      if (c) {
        var g = $('#gexp'), t = GRAM[c.dataset.g] || GRAM[c.dataset.g.split('/')[0]]; if (!t) return;
        if (!g.hidden && g.dataset.k === c.dataset.g) { g.hidden = true; return; }
        g.dataset.k = c.dataset.g; g.textContent = t.replace(/^[^:]+: /, ''); g.hidden = false; return;
      }
      var cw = e.target.closest('.cxw'); if (cw) { showWord(cw.dataset.f, cw.dataset.l, 0, ref, null, wi, false, true); return; }
      var tb = e.target.closest('.tab'); if (tb) { showTab(+tb.dataset.i); return; }
      var cg = e.target.closest('.cgtab');
      if (cg) {
        var wrap = cg.closest('.cg-wrap'), idx = cg.dataset.cg;
        wrap.querySelectorAll('.cgtab').forEach(function (b) { b.classList.toggle('on', b.dataset.cg === idx); });
        wrap.querySelectorAll('.cgpane').forEach(function (p) { p.hidden = p.dataset.cg !== idx; });
        return;
      }
      var rc = e.target.closest('.rc[data-n]');
      if (rc) { var o = $('#refOpen'); if (!o.hidden && o.dataset.n === rc.dataset.n) { o.hidden = true; return; } o.dataset.n = rc.dataset.n; o.innerHTML = rc.dataset.line; o.hidden = false; }
    };
    var token = (showWord.tok = {}); function alive() { return showWord.tok === token; }
    lxxLine(ref, alive);
    if (!part) cxLine(ref, wi, L, alive);
    var TABS = [];
    function showTab(i) {
      document.querySelectorAll('#mtabs .tab').forEach(function (x, j) { x.classList.toggle('on', i === j); });
      var t = TABS[i]; if (!t) return;
      $('#mbody').innerHTML = t.html != null
        ? t.html
        : '<ol class="senses">' + t.s.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' + (t.extra || '');
      if (t.key !== 'forms') store('lxx-tab', t.key);
    }
    Promise.all([bucket('dict', lid), bucket('lsj', lid), bucket('forms', lid)]).then(function (r) {
      if (!alive()) return;
      var a = r[0], l = r[1], fd = r[2];
      var ds = dictSrc(a);
      if (a && a.s && a.s.length) TABS.push({ key: 'as', name: ds[0], s: a.s, src: ds[1], extra: hebLine(a.lxx) });
      else if (a && a.g) TABS.push({ key: 'as', name: ds[0], s: [a.g], src: ds[1] });
      if (l && l.s.length) TABS.push({ key: 'lsj', name: 'LSJ', s: l.s, src: 'STEPBible TFLSJ (LSJ) · CC BY 4.0' });
      if (fd) {
        var tbl = paradigm(mergeForms(fd), mi, form);
        if (tbl) {
          var chartName = p.verb ? 'Conjugation' : p.c ? 'Declension' : 'Forms';
          TABS.push({ key: 'forms', name: chartName, html: tbl, cls: ' tab-conj' });
        }
      }
      if (!TABS.length) { $('#mtabs').hidden = true; return; }
      $('#mtabs').innerHTML = TABS.map(function (t, i) { return '<button class="tab' + (t.cls || '') + '" data-i="' + i + '">' + esc(t.name) + '</button>'; }).join('');
      var pref = load('lxx-tab'), i0 = 0; TABS.forEach(function (t, i) { if (t.key === pref) i0 = i; });
      showTab(i0);
    });
    bucket('etym', lid).then(function (e) { if (alive()) etymRow($('#etyRow'), e); });
    bucket('desc', lid).then(function (d) { if (alive()) descRow($('#descRow'), d); });
    function addRef() {}
    var nk = cur.book + '|' + cur.ch + '|' + ref;
    (NOTES ? Promise.resolve(NOTES) : onceGet('data/notes.json')).then(function (n) {
      if (!alive()) return; NOTES = n || {};
      (NOTES[nk] || []).forEach(function (x, i) {
        addRef('nt' + i, 'NT ' + x.nt, '<b>' + (x.kind === 'allusion' ? 'Echoed' : 'Quoted') + ': ' + esc(x.nt) + '</b>' + (x.short ? ' — ' + esc(x.short) : '') + '<div class="ntg" lang="grc">' + esc(x.ntg) + '</div>');
      });
    });
    if (LATIN) latinLine(ref, wi, alive);
  }
  /* ---------- Latin layer ---------- */
  var VGNAME = { GEN: 'Genesis', EXO: 'Exodus', LEV: 'Leviticus', NUM: 'Numbers', DEU: 'Deuteronomy', JOS: 'Joshua', JDG: 'Judges', RUT: 'Ruth', '1SA': '1 Kings (= 1 Samuel)', '2SA': '2 Kings (= 2 Samuel)',
    '1KI': '3 Kings (= 1 Kings)', '2KI': '4 Kings (= 2 Kings)', '1CH': '1 Paralipomenon (= 1 Chronicles)', '2CH': '2 Paralipomenon (= 2 Chronicles)', EZR: '1 Esdras (= Ezra)', NEH: '2 Esdras (= Nehemiah)',
    EST: 'Esther', JDT: 'Judith', TOB: 'Tobias', '1MA': '1 Maccabees', '2MA': '2 Maccabees', PSA: 'Psalms', PRO: 'Proverbs', ECC: 'Ecclesiastes', SNG: 'Canticle of Canticles', JOB: 'Job', WIS: 'Wisdom',
    SIR: 'Ecclesiasticus (Sirach)', HOS: 'Osee (Hosea)', MIC: 'Micheas (Micah)', AMO: 'Amos', JOL: 'Joel', JON: 'Jonas (Jonah)', OBA: 'Abdias (Obadiah)', NAM: 'Nahum', HAB: 'Habacuc', ZEP: 'Sophonias (Zephaniah)',
    HAG: 'Aggeus (Haggai)', ZEC: 'Zacharias (Zechariah)', MAL: 'Malachias (Malachi)', ISA: 'Isaias (Isaiah)', JER: 'Jeremias (Jeremiah)', BAR: 'Baruch', LAM: 'Lamentations', EZK: 'Ezechiel', DAN: 'Daniel',
    ES3: '3 Esdras', ES4: '4 Esdras', MAN: 'Prayer of Manasseh' };
  /* Latin+Greek: books whose Latin was made from a different original or follows a different order are shown as Latin only, with a note (Drake). */
  var SINGLE = {
    Tob: 'Tobit: Jerome translated the Vulgate Tobias from an Aramaic text, so it differs too much from this Greek to set side by side. The Latin is shown alone.',
    Jdt: 'Judith: Jerome translated the Vulgate Judith from an Aramaic text, so it differs too much from this Greek to set side by side. The Latin is shown alone.',
    Sir: 'Sirach: the Vulgate keeps an older Latin version with a longer text and a different order, so it is not set beside the Greek. The Latin is shown alone.',
    Jer: 'Jeremiah: the Greek Jeremiah is shorter than the Latin (made from the Hebrew) and orders chapters 25–51 differently, so the two are not set side by side. The Latin is shown alone.'
  };
  var NOPOP = { Tob: 1, Jdt: 1 };   /* no Latin word in the Greek card where the Latin was made from a different original */
  var MISSING = {};   /* honest notes where we have no Latin (no chapter links to empty pages); 3 Esdras, 4 Esdras and PrMan now have their Latin */
  /* Vulgate appendix books (Hetzenauer 1914, proofread by the Latin Tutor; build/tools/build_esdras.py): English is the KJV Apocrypha (Douay-Rheims lacks them) */
  var KJVAPP = { ES3: 1, ES4: 1, MAN: 1 };
  var VNOTE = { 'Joel/3': 'Vulgate and KJV number these Joel 2:28–32.' };   /* chapter notes where the Vulgate numbering differs (Joel follows the Greek) */
  var LCX = {};   /* Latin pass v2: per-token fills, data/lcx/<VB>/<ch>.json → LCX['VB|ch'][verse][token] = [kind, lemma, text, li, whitaker] (build/tools/build_lcx.py) */
  function lcxGet(vb, c) {
    var k = vb + '|' + c; if (LCX[k]) return Promise.resolve(LCX[k]);
    return onceGet('data/lcx/index.json').then(function (ix) { return ix && ix.indexOf(vb + '/' + c) >= 0 ? onceGet('data/lcx/' + vb + '/' + c + '.json') : null; }).then(function (d) { return (LCX[k] = d || {}); });
  }
  function vulRows(x, rows) { return x.length > 3 ? rows.filter(function (r) { return r[0] >= x[2] && r[0] <= x[3]; }) : rows; }   /* a vulmap entry may name a verse range */
  var VULIX = null;
  function vulKey(vb, c, v) {   /* the app chapter that shows Vulgate vb c:v (vulmap entries may carry a verse range); first match in book order */
    if (!VULIX) { VULIX = {}; Object.keys(VULMAP || {}).forEach(function (k) { VULMAP[k].forEach(function (x) { (VULIX[x[0] + '|' + x[1]] = VULIX[x[0] + '|' + x[1]] || []).push([k, x]); }); }); }
    var hit = null; (VULIX[vb + '|' + c] || []).some(function (y) { var x = y[1]; if (x.length < 4 || (+v >= x[2] && +v <= x[3])) { hit = y[0]; return true; } return false; });
    return hit;
  }
  function lnorm(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/j/g, 'i').replace(/v/g, 'u'); }
  function latLex() { return LATLEX ? Promise.resolve(LATLEX) : get('data/latlex.json').then(function (d) { return (LATLEX = d); }); }
  function latMorph() { return LATMORPH ? Promise.resolve(LATMORPH) : get('data/latmorph.json').then(function (d) { return (LATMORPH = d); }); }
  function lsEntry(i) { return i == null || i < 0 ? Promise.resolve(null) : onceGet('data/ls/' + Math.floor(i / 500) + '.json').then(function (d) { return d && d[i]; }); }
  function vgRef(vb, c, v) { return (VGNAME[vb] || vb) + ' ' + c + (v ? ':' + v : ''); }
  var UDF = { Case: { Nom: 'nominative', Gen: 'genitive', Dat: 'dative', Acc: 'accusative', Abl: 'ablative', Voc: 'vocative', Loc: 'locative' }, Number: { Sing: 'singular', Plur: 'plural' },
    Gender: { Masc: 'masculine', Fem: 'feminine', Neut: 'neuter' }, Tense: { Pres: 'present', Past: '', Fut: 'future', Pqp: 'pluperfect' }, Aspect: { Perf: 'perfect', Imp: 'imperfect' },
    Mood: { Ind: 'indicative', Sub: 'subjunctive', Imp: 'imperative' }, Voice: { Act: 'active', Pass: 'passive' }, VerbForm: { Inf: 'infinitive', Part: 'participle', Ger: 'gerund', Gdv: 'gerundive', Sup: 'supine', Fin: '' },
    Degree: { Cmp: 'comparative', Sup: 'superlative', Abs: '' } };
  var UPOS = { NOUN: 'noun', PROPN: 'name', VERB: 'verb', AUX: 'verb', ADJ: 'adjective', ADV: 'adverb', ADP: 'preposition', PRON: 'pronoun', DET: 'determiner', CCONJ: 'conjunction', SCONJ: 'conjunction', PART: 'particle', NUM: 'number', INTJ: 'interjection' };
  function latParse(code) {   /* 'VERB|Aspect=Perf|Mood=Ind|...' -> 'verb: perfect active indicative, 3rd person singular' */
    var p = (code || '').split('|'), pos = UPOS[p[0]] || '', f = {};
    p.slice(1).forEach(function (kv) { var a = kv.split('='); f[a[0]] = a[1]; });
    function g(k) { return (UDF[k] && UDF[k][f[k]]) || ''; }
    var t = f.Tense === 'Past' && f.Aspect === 'Imp' ? 'imperfect' : f.Tense === 'Past' ? 'perfect' : g('Tense') || g('Aspect');
    var parts = f.VerbForm === 'Fin' || f.Mood ? [t, g('Voice'), g('Mood')].concat(f.Person ? [f.Person + (f.Person === '1' ? 'st' : f.Person === '2' ? 'nd' : 'rd') + ' person ' + g('Number')] : [])
      : f.VerbForm ? [t, g('Voice'), g('VerbForm'), g('Case'), g('Number'), g('Gender')] : [g('Case'), g('Number'), g('Gender'), g('Degree')];
    var d = parts.filter(Boolean).join(' ').replace(/ (\d)(st|nd|rd) person/, ', $1$2 person');
    return pos + (d ? ': ' + d : '');
  }
  function latWords(text, toks, cx) {   /* the verse text with each tagged word tappable; punctuation stays as printed; cx = Latin pass fills for this verse */
    var h = '', at = 0;
    (toks || []).forEach(function (t, i) {
      var k = text.indexOf(t[0], at); if (k < 0) return;
      var e = cx && cx[i], li = e ? (e[3] >= 0 ? e[3] : null) : (t.length > 2 ? t[1] : null);
      h += esc(text.slice(at, k)) + '<span class="lw' + (e ? ' cx' : '') + '" data-i="' + i + '"' + (li != null ? ' data-li="' + li + '"' : '') + (t.length > 2 ? ' data-mi="' + t[2] + '"' : '') + '>' + esc(t[0]) + '</span>'; at = k + t[0].length;
    });
    return h + esc(text.slice(at));
  }
  function latinChapter(b, ch, verse, llex, to) {
    cur = { book: b.id, ch: ch }; store('lxx-last', b.id + '/' + ch);
    $('#locBtn').textContent = bookName(b) + ' ' + chName(b, ch);
    document.title = b.name + ' ' + chName(b, ch) + ' — ' + APP_NAME;
    $('#main').innerHTML = '<p class="loading">Loading…</p>';
    var L = (VULMAP || {})[b.id + '/' + ch] || [], single = MODE === 'latin-gk' && SINGLE[b.id], withGk = MODE === 'latin-gk' && !single && !b.latinOnly && L.length > 0;
    var mode = b.latinOnly && !latinFamily(MODE) ? 'latin-en' : MODE;
    Promise.all([Promise.all(L.map(function (x) { return get('data/vul/' + x[0] + '/' + x[1] + '.json').then(function (rows) { return vulRows(x, rows); }); })),
      withGk ? get('data/' + b.id + '/' + ch + '.json') : null, withGk ? onceGet('data/vp/' + b.id + '/' + ch + '.json') : null,
      Promise.all(L.map(function (x) { return lcxGet(x[0], x[1]); }))]).then(function (r) {
      if (cur.book !== b.id || String(cur.ch) !== String(ch)) return;
      var vul = r[0], gk = r[1], vp = r[2] || {}, kjv = L.some(function (x) { return KJVAPP[x[0]]; });
      var h = modeBar() + '<h1>' + esc(bookName(b)) + ' ' + esc(chName(b, ch));
      var same = L.length === 1 && L[0].length < 4 && VGNAME[L[0][0]] && String(L[0][1]) === String(ch) && (VGNAME[L[0][0]].split(' (')[0] === bookName(b) || b.id === 'Ps' || KJVAPP[L[0][0]]);
      if (L.length && !same) h += '<small>Vulgate: ' + L.map(function (x) { return esc(vgRef(x[0], x[1]) + (x.length > 3 ? ':' + x[2] + '–' + x[3] : '')); }).join(' + ') + '</small>';
      h += '</h1>';
      var latFootNotes = [];
      if (b.id === 'Ps') latFootNotes.push('The Vulgate numbers the psalms as the Greek does (Hebrew/English numbering is often one higher).');
      if (APOC[b.id]) latFootNotes.push(APOCNOTE);
      else if (APOCPART[b.id] && (b.id !== 'Ps' || ch === '151')) latFootNotes.push(APOCPART[b.id]);
      if (b.latinOnly) latFootNotes.push('Latin only: there is no Greek text for this book.');
      if (VNOTE[b.id + '/' + ch]) latFootNotes.push(VNOTE[b.id + '/' + ch]);
      if (single) latFootNotes.push(single);
      if (!L.length) {
        var why = MISSING[b.id] || { 'Ps/151': 'Psalm 151 is not in the Vulgate.' }[b.id + '/' + ch] ||
          (b.id === '3Macc' || b.id === '4Macc' ? bookName(b) + ' is not in the Vulgate.' : 'The Latin Vulgate has no text for this chapter.');
        h += '<div class="badge lmiss">' + esc(why) + (b.latinOnly ? '' : ' <button class="obtn" data-mode="reader" id="toGreek">Read it in Greek</button>') + '</div>';
        $('#main').innerHTML = h; $('#main').onclick = function (e) { if (e.target.id === 'toGreek') setMode('reader'); }; window.scrollTo(0, 0); return;
      }
      var lat = [];   /* every Latin verse in order: [vb, c, row] */
      vul.forEach(function (rows, k) { rows.forEach(function (row) { lat.push([L[k][0], L[k][1], row, (r[3][k] || {})[row[0]]]); }); });
      function lid(x) { return 'vL' + x[0] + '_' + x[1] + '_' + x[2][0]; }
      function lnum(x) { return x[1] === +ch && L.length === 1 && x[0] === L[0][0] ? String(x[2][0]) : x[1] + ':' + x[2][0]; }
      function latHtml(x, en, byno) {
        var none = !x[2][1] && KJVAPP[x[0]];   /* 3 Esd 8:40: no Latin in Hetzenauer's Vulgate */
        return '<span class="la' + (byno ? ' byno" title="Paired by verse number (its neighbours are paired by content)' : '') + (none ? ' lnone' : '') + '" lang="la" id="' + lid(x) + '"><span class="vn">' + esc(lnum(x)) + '</span>' +
          (none ? '<span class="lnv" lang="en">Not in the Vulgate: this verse has no Latin text in the Vulgate appendix (Hetzenauer 1914).</span>' : latWords(x[2][1], x[2][3], x[3])) + '</span>' +
          (en && x[2][2] ? '<span class="en ' + (KJVAPP[x[0]] ? 'kjv" title="King James Version (1611), Apocrypha"' : 'dr" title="Douay-Rheims 1899"') + '>' + esc(x[2][2]) + '</span>' : '');
      }
      if (!withGk) {
        lat.forEach(function (x) { h += '<p class="verse lverse">' + latHtml(x, mode === 'latin-en') + '</p>'; });
      } else {
        /* pair each Greek verse with the Latin verse matched by content (data/vp); unmatched Latin verses keep their Latin order */
        var pos = {}; lat.forEach(function (x, i) { pos[x[0] + '|' + x[1] + '|' + x[2][0]] = i; });
        var used = {}, next = 0;
        var sameNum = L.length === 1 && String(L[0][1]) === String(ch);
        function byNum(v) {   /* no content pair: use the same verse number only when a neighbouring verse is content-paired to its own number */
          var n = +v; if (!sameNum || !(n > 0)) return null;
          return [n - 1, n + 1].some(function (k) { return vp[k] && vp[k][2] === k; }) ? [L[0][0], L[0][1], n, {}, 1] : null;
        }
        gk.forEach(function (v) {
          var m = vp[v[0]] || byNum(v[0]), li = m ? pos[m[0] + '|' + m[1] + '|' + m[2]] : undefined;
          if (li != null && !used[li]) { for (; next < li; next++) if (!used[next]) { used[next] = 1; h += '<p class="verse lverse lonly">' + latHtml(lat[next]) + '</p>'; } }
          h += '<p class="verse pair" id="v' + esc(v[0]) + '" data-gv="' + esc(v[0]) + '"><span class="gk"><span class="vn">' + esc(v[0]) + '</span>';
          v[1].forEach(function (t) { h += '<span class="w" data-l="' + t[1] + '" data-m="' + t[2] + '"' + (t.length > 3 ? ' data-o="' + t[3] + '"' : '') + '>' + esc(t[0]) + '</span> '; });
          h += '</span>' + (li != null && !used[li] ? latHtml(lat[li], false, m[4]) : '<span class="la none">No Latin verse matched to this Greek verse.</span>') + '</p>';
          if (li != null) { used[li] = 1; if (li >= next) next = li + 1; }
        });
        lat.forEach(function (x, i) { if (!used[i]) h += '<p class="verse lverse lonly">' + latHtml(x) + '</p>'; });
      }
      h += '<nav class="chnav">' + chNav(b, ch) + '</nav>';
      var latFootPrefix = latFootNotes.length ? latFootNotes.map(esc).join(' ') + ' ' : '';
      h += kjv ? '<p class="small">' + latFootPrefix + 'Latin: Vulgate appendix, Hetzenauer’s Clementine edition (1914; public domain), transcribed and proofread against the printed page. English: King James Version Apocrypha (1611; public domain outside the UK), whose verse division the Latin follows. ' +
        'Latin words are linked to a dictionary form only where the same form is tagged the same way elsewhere in the Vulgate. <a href="#/about">Sources &amp; caveats</a></p>'
        : '<p class="small">' + latFootPrefix + 'Latin: Clementine Vulgate (1592/1598; public domain, eBible.org latVUC). English: Douay-Rheims 1899 American edition (public domain, eBible.org engDRA). ' +
        'Latin dictionary forms are tagged automatically (LatinCy, checked against Whitaker’s Words) and hidden where the checks disagree; meanings are hand-checked short meanings linked to Lewis &amp; Short (Perseus, CC BY-SA 4.0), Whitaker’s Words, or chosen from context (marked “meaning from context”). <a href="#/about">Sources &amp; caveats</a></p>';
      var m = $('#main'); m.innerHTML = h;
      m.onclick = function (e) { if (e.target.closest('.lw')) return onLatWord(e); onWord(e); };
      if (history.state && history.state.y != null) restoreSpot();
      else if (verse) {
        var el = document.getElementById('v' + verse) || verseEls().filter(function (x) { return String(verseNo(x)) === String(verse); })[0] || (/^\d+$/.test(String(verse)) ? verseEl(verse) : null);
        if (!el && /^L/.test(verse)) { var la0 = document.getElementById('v' + verse); el = la0 && la0.closest('.verse'); }
        if (el) { el.scrollIntoView({ block: to ? 'start' : 'center' }); if (to) window.scrollBy(0, -topEdge() - 8); el.classList.add('flash'); }
      } else window.scrollTo(0, 0);
      if (verse && to) markRange(+verse, +to, 'bmhl');
      if (llex) document.querySelectorAll('.lw[data-li="' + llex + '"]').forEach(function (x) { x.classList.add('same'); });
    }).catch(fail);
  }
  function chNav(b, ch) {
    var bi = b.chapters.map(String).indexOf(String(ch));
    var prev = bi > 0 ? [b, b.chapters[bi - 1]] : (VIS[b.vi - 1] ? [VIS[b.vi - 1], VIS[b.vi - 1].chapters.slice(-1)[0]] : null);
    var next = bi < b.chapters.length - 1 ? [b, b.chapters[bi + 1]] : (VIS[b.vi + 1] ? [VIS[b.vi + 1], VIS[b.vi + 1].chapters[0]] : null);
    return (prev ? '<a href="#/' + prev[0].id + '/' + prev[1] + '">‹ ' + esc(bookName(prev[0])) + ' ' + prev[1] + '</a>' : '<span></span>') +
      (next ? '<a href="#/' + next[0].id + '/' + next[1] + '">' + esc(bookName(next[0])) + ' ' + next[1] + ' ›</a>' : '');
  }
  /* Latin word card (Latin modes): form, dictionary form, parse, hand-checked short meaning (Lewis & Short link), count */
  function onLatWord(e) {
    var w = e.target.closest('.lw'); if (!w) return;
    document.querySelectorAll('.lw.sel, .w.sel').forEach(function (x) { x.classList.remove('sel'); });
    document.querySelectorAll('.lw.same').forEach(function (x) { x.classList.remove('same'); });
    w.classList.add('sel');
    var form = w.textContent, li = w.dataset.li != null ? +w.dataset.li : null, mi = w.dataset.mi != null ? +w.dataset.mi : null;
    var la = w.closest('.la'), lp = la ? la.id.slice(2).split('_') : [], cx = lp.length === 3 && LCX[lp[0] + '|' + lp[1]], fx = cx && cx[lp[2]] && cx[lp[2]][w.dataset.i];
    var appx = lp.length === 3 && KJVAPP[lp[0]], enc = encodeURIComponent;
    if (li != null) document.querySelectorAll('.lw[data-li="' + li + '"]').forEach(function (x) { x.classList.add('same'); });
    var tk = (showWord.tok = {});
    function open(h, withExp) {
      $('#panelBody').innerHTML = h;
      $('#panelBody').onclick = function (ev) {
        if (ev.target.closest('#moreBtn')) { setExp($('#more').hidden); store('lxx-exp', $('#more').hidden ? '0' : '1'); return; }
        var lt = ev.target.closest('.ltab');
        if (lt) {
          var key = lt.dataset.lt;
          $('#panelBody').querySelectorAll('.ltab').forEach(function (b) { b.classList.toggle('on', b.dataset.lt === key); });
          $('#panelBody').querySelectorAll('.lpane').forEach(function (p) { p.hidden = p.dataset.lt !== key; });
          return;
        }
        var cg = ev.target.closest('.cgtab');
        if (cg) {
          var wrap = cg.closest('.cg-wrap'), idx = cg.dataset.cg;
          wrap.querySelectorAll('.cgtab').forEach(function (b) { b.classList.toggle('on', b.dataset.cg === idx); });
          wrap.querySelectorAll('.cgpane').forEach(function (p) { p.hidden = p.dataset.cg !== idx; });
          return;
        }
      };
      $('#panel').hidden = false; $('#panel').scrollTop = 0; document.body.classList.add('pop');
      if (withExp) setExp(innerWidth >= 1000 && load('lxx-exp') === '1');
    }
    /* Latin pass v2 fill: meaning from context / name in its KJV spelling / quæ; 'l' rows use the dictionary meaning below */
    function fillLine(f) {
      if (!f || f[0] === 'l') return '';
      if (f[0] === 'n') return '<div class="sdef">Name: <b>' + esc(f[2]) + '</b></div>';
      return '<div class="sdef">' + esc(f[2]) + '</div>';
    }
    function fillSrc(f) {
      if (!f) return '';
      return (f[4] ? ' Dictionary form: Whitaker’s Words (not in Lewis &amp; Short).' : '') +
        (f[0] === 'n' ? ' Name spelling: King James Version, as printed in this verse.' : f[0] === 'l' ? '' : ' Meaning from context: chosen to fit this verse’s Douay-Rheims English, checked against Lewis &amp; Short and Whitaker’s Words.');
    }
    if (li == null) {
      if (fx) {   /* a fill whose dictionary form is not an app lemma: lemma + meaning, no count or forms */
        var lem0 = fx[1] || form;
        open('<div class="sum lat"><div class="srow"><span class="slem" lang="la">' + esc(lem0) + '</span></div>' + fillLine(fx) +
          '<div class="src">Dictionary form: from the Latin pass (tagger checked against Whitaker’s Words).' + fillSrc(fx) + '</div>' +
          '<div class="links"><a target="_blank" rel="noopener" href="https://www.perseus.tufts.edu/hopper/morph?la=la&amp;l=' + enc(form) + '">Lewis &amp; Short (Perseus)</a><a target="_blank" rel="noopener" href="https://logeion.uchicago.edu/' + enc(lem0) + '">Logeion</a>' +
          '<a target="_blank" rel="noopener" href="https://en.wiktionary.org/wiki/' + enc(lem0) + '#Latin">Wiktionary</a></div></div>');
        return;
      }
      open('<div class="sum lat"><div class="srow"><span class="slem" lang="la">' + esc(form) + '</span></div><div class="sdef sub">' +
        (appx ? 'No dictionary form is shown for this word yet: in this newly added book, only word forms tagged the same way elsewhere in the Vulgate are linked.'
          : 'No dictionary form is shown for this word: the automatic Latin tagger and Whitaker’s Words did not agree, so nothing is guessed.') + '</div>' +
        '<div class="links"><a target="_blank" rel="noopener" href="https://www.perseus.tufts.edu/hopper/morph?la=la&amp;l=' + encodeURIComponent(form) + '">Perseus (word study)</a></div></div>');
      return;
    }
    Promise.all([latLex(), latMorph(), LATSEARCH ? LATSEARCH : onceGet('data/latsearch.json')]).then(function (r) {
      LATSEARCH = r[2] || []; var X = LATLEX[li] || ['', '', -1], n = 0;
      LATSEARCH.some(function (s) { if (s[1] === li) { n = s[2]; return true; } return false; });
      return lsEntry(X[2]).then(function (ls) {
        if (showWord.tok !== tk) return;
        var lem = (fx && fx[1]) || X[0], mean = ls && ls[1], own = fx && fx[0] !== 'l';
        var shortMean = mean ? shortLatGloss(mean) : '';
        var senses = mean ? mean.split(';').map(function (s) { return s.trim(); }).filter(Boolean) : [];
        var srcName = ls ? (ls[2] === 2 ? 'Whitaker’s Words' : 'Lewis & Short') : '';
        var hasFullDef = senses.length > 1 || (mean && shortMean && mean.length > shortMean.length + 6);
        open('<div class="sum lat"><div class="srow"><span class="slem" lang="la">' + esc(lem) + '</span>' + (ls ? '<span class="tr" lang="la">' + esc(ls[0]) + '</span>' : '') + '</div>' +
          (own ? fillLine(fx)
            : shortMean ? '<div class="sdef">' + esc(shortMean) + '</div>'
            : X[1] === 'PROPN' ? '<div class="sdef sub">Name.</div>' : '<div class="sdef sub">No short meaning shown yet.</div>') +
          '<div class="sparse"><span lang="la" class="sform">' + esc(form) + '</span> ' + esc(latParse(LATMORPH[mi])) + '</div>' +
          '<div class="sla" id="sgk" hidden></div>' +
          '<button class="more" id="moreBtn" aria-expanded="false">More ▾</button></div>' +
          '<div id="more" hidden>' +
            '<div class="tabs" id="lmtabs" hidden></div>' +
            '<div class="lpane" data-lt="defs" id="ldefsPane" hidden>' +
              (hasFullDef ? '<ol class="senses">' + senses.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '') +
            '</div>' +
            '<div class="lpane" data-lt="chart" id="lchartPane" hidden></div>' +
            '<div class="row" id="letyRow" hidden></div>' +
            '<div class="row" id="ldescRow" hidden></div>' +
            '<div class="links"><a target="_blank" rel="noopener" href="https://www.perseus.tufts.edu/hopper/morph?la=la&amp;l=' + enc(form) + '">Perseus</a><a target="_blank" rel="noopener" href="https://logeion.uchicago.edu/' + enc(lem) + '">Logeion</a>' +
            '<a target="_blank" rel="noopener" href="https://en.wiktionary.org/wiki/' + enc(lem) + '#Latin">Wiktionary</a></div>' +
          '</div>', true);
        if (lp.length === 3) greekLine(lp[0], lp[1], lp[2], +w.dataset.i, tk);
        if (hasFullDef) {
          $('#lmtabs').innerHTML = '<button type="button" class="tab ltab on" data-lt="defs">' + esc(srcName || 'Definitions') + '</button>';
          $('#lmtabs').hidden = false;
          $('#ldefsPane').hidden = false;
        }
        onceGet('data/letym/' + Math.floor(li / 500) + '.json').then(function (d) { if (showWord.tok === tk) etymRow($('#letyRow'), d && d[li]); });
        onceGet('data/ldesc/' + Math.floor(li / 500) + '.json').then(function (d) { if (showWord.tok === tk) descRow($('#ldescRow'), d && d[li]); });
        onceGet('data/lforms/' + Math.floor(li / 500) + '.json').then(function (d) {
          if (showWord.tok !== tk || !d || !d[li]) return;
          var chart = latinParadigm(d[li], mi, form, X[1]);
          if (!chart) return;
          var label = (X[1] === 'VERB' || X[1] === 'AUX') ? 'Conjugation' : 'Declension';
          $('#lchartPane').innerHTML = chart;
          var tabs = [];
          if (hasFullDef) tabs.push('<button type="button" class="tab ltab on" data-lt="defs">' + esc(srcName || 'Definitions') + '</button>');
          tabs.push('<button type="button" class="tab ltab tab-conj' + (hasFullDef ? '' : ' on') + '" data-lt="chart">' + label + '</button>');
          $('#lmtabs').innerHTML = tabs.join('');
          $('#lmtabs').hidden = false;
          if (!hasFullDef) $('#lchartPane').hidden = false;
        });
      });
    });
  }
  function shortLatGloss(mean) {
    var first = String(mean || '').split(';')[0].trim();
    // Collapse slash chains like "be amazed/surprised/bewildered (at)" to at most 2 concise synonyms
    first = first.replace(/([^,;\s]+)\/([^,;\s]+)(?:\/[^,;\s]+)+/g, '$1, $2').replace(/\//g, ', ');
    var parts = first.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    var out = parts.slice(0, 2).join(', ');
    if (out.length > 52) out = parts[0];
    return out;
  }
  /* Latin conjugation / declension chart (Cactus2000-style Voice/Gender-tabbed 2-column grid from data/lforms) */
  function latinParadigm(list, curMi, curForm, lemmaPos) {
    if (!list || !list.length) return '';
    var curF = lnorm(curForm || '');
    var rows = list.map(function (x) {
      var code = LATMORPH[x[1]] || '', parts = code.split('|'), f = { pos: parts[0] };
      parts.slice(1).forEach(function (kv) { var a = kv.split('='); f[a[0]] = a[1]; });
      return { f: x[0], mi: x[1], n: x[2], ref: x[3], p: f };
    });
    function refHref(ref) {
      var r = (ref || '').split('|'), k = r.length === 3 ? vulKey(r[0], r[1], r[2]) : null;
      return k ? '#/' + k + '/L' + r[0] + '_' + r[1] + '_' + r[2] : '#';
    }
    function fmtForms(arr) {
      if (!arr || !arr.length) return '<span class="cg-empty">—</span>';
      return arr.slice(0, 2).map(function (x) {
        var isCur = x.mi === curMi && lnorm(x.f) === curF;
        return '<a class="pf' + (isCur ? ' cur' : '') + '" lang="la" href="' + refHref(x.ref) + '">' + esc(x.f) + '</a>';
      }).join(' <span class="cg-sep">/</span> ');
    }
    function cell(arr) {
      if (!arr || !arr.length) return '<td class="empty">—</td>';
      var cur = arr.some(function (x) { return x.mi === curMi && lnorm(x.f) === curF; });
      return '<td' + (cur ? ' class="curcell"' : '') + '>' + fmtForms(arr) + '</td>';
    }
    function tabbed(panes) {
      if (!panes.length) return '';
      if (panes.length === 1) return panes[0].html;
      var active = 0;
      panes.forEach(function (p, i) { if (p.hasCur) active = i; });
      return '<div class="cg-wrap"><div class="cgtabs" role="tablist">' +
        panes.map(function (p, i) { return '<button type="button" class="cgtab' + (i === active ? ' on' : '') + '" data-cg="' + i + '">' + esc(p.label) + '</button>'; }).join('') +
        '</div>' +
        panes.map(function (p, i) { return '<div class="cgpane" data-cg="' + i + '"' + (i === active ? '' : ' hidden') + '>' + p.html + '</div>'; }).join('') +
        '</div>';
    }
    function latNounTable(arr) {
      var nums = ['Sing', 'Plur'].filter(function (n) { return arr.some(function (x) { return x.p.Number === n; }); });
      var cases = ['Nom', 'Gen', 'Dat', 'Acc', 'Abl', 'Voc'].filter(function (c) { return arr.some(function (x) { return x.p.Case === c; }); });
      if (!nums.length || !cases.length) return '';
      var nLab = { Sing: 'Singular', Plur: 'Plural' };
      var h = '<table class="pd"><tr><th></th>' + nums.map(function (n) { return '<th>' + nLab[n] + '</th>'; }).join('') + '</tr>';
      cases.forEach(function (c) {
        h += '<tr><th>' + c + '.</th>' + nums.map(function (n) {
          return cell(arr.filter(function (x) { return x.p.Case === c && x.p.Number === n; }));
        }).join('') + '</tr>';
      });
      return h + '</table>';
    }
    var isVerb = lemmaPos === 'VERB' || lemmaPos === 'AUX' || rows.some(function (x) { return x.p.Mood || x.p.VerbForm; });
    if (isVerb) {
      function latTense(p) {
        if (p.Tense === 'Pres') return 'Pres';
        if (p.Tense === 'Pqp') return 'Pqp';
        if (p.Tense === 'Fut') return p.Aspect === 'Perf' ? 'FutP' : 'Fut';
        if (p.Tense === 'Past') return p.Aspect === 'Imp' ? 'Imp' : 'Perf';
        return '';
      }
      function voiceGrid(vrows) {
        var specs = [
          ['Indicative Present', function (x) { return x.p.Mood === 'Ind' && latTense(x.p) === 'Pres'; }, 'fin'],
          ['Indicative Imperfect', function (x) { return x.p.Mood === 'Ind' && latTense(x.p) === 'Imp'; }, 'fin'],
          ['Indicative Perfect', function (x) { return x.p.Mood === 'Ind' && latTense(x.p) === 'Perf'; }, 'fin'],
          ['Indicative Pluperfect', function (x) { return x.p.Mood === 'Ind' && latTense(x.p) === 'Pqp'; }, 'fin'],
          ['Indicative Future', function (x) { return x.p.Mood === 'Ind' && latTense(x.p) === 'Fut'; }, 'fin'],
          ['Indicative Future Perfect', function (x) { return x.p.Mood === 'Ind' && latTense(x.p) === 'FutP'; }, 'fin'],
          ['Subjunctive Present', function (x) { return x.p.Mood === 'Sub' && latTense(x.p) === 'Pres'; }, 'fin'],
          ['Subjunctive Imperfect', function (x) { return x.p.Mood === 'Sub' && latTense(x.p) === 'Imp'; }, 'fin'],
          ['Subjunctive Perfect', function (x) { return x.p.Mood === 'Sub' && latTense(x.p) === 'Perf'; }, 'fin'],
          ['Subjunctive Pluperfect', function (x) { return x.p.Mood === 'Sub' && latTense(x.p) === 'Pqp'; }, 'fin'],
          ['Imperative', function (x) { return x.p.Mood === 'Imp'; }, 'imp'],
          ['Infinitive', function (x) { return x.p.VerbForm === 'Inf'; }, 'inf'],
        ];
        var cards = [];
        specs.forEach(function (sp) {
          var sub = vrows.filter(sp[1]);
          if (!sub.length) return;
          var body = '';
          if (sp[2] === 'inf') {
            var byT = {};
            sub.forEach(function (x) { var tn = latTense(x.p) || 'Pres'; (byT[tn] = byT[tn] || []).push(x); });
            body = '<div class="cg-rows">' + Object.keys(byT).map(function (tn) {
              return '<div class="cg-r"><span class="cg-p">' + esc(tn) + '</span><span class="cg-f">' + fmtForms(byT[tn]) + '</span></div>';
            }).join('') + '</div>';
          } else {
            var pns = sp[2] === 'imp' ? [['2', 'Sing', '2s'], ['3', 'Sing', '3s'], ['2', 'Plur', '2p'], ['3', 'Plur', '3p']]
              : [['1', 'Sing', '1s'], ['2', 'Sing', '2s'], ['3', 'Sing', '3s'], ['1', 'Plur', '1p'], ['2', 'Plur', '2p'], ['3', 'Plur', '3p']];
            body = '<div class="cg-rows">' + pns.map(function (pn) {
              var hits = sub.filter(function (x) { return x.p.Person === pn[0] && x.p.Number === pn[1]; });
              var isCur = hits.some(function (x) { return x.mi === curMi && lnorm(x.f) === curF; });
              return '<div class="cg-r' + (isCur ? ' cg-cur' : '') + '"><span class="cg-p">' + pn[2] + '</span><span class="cg-f">' + fmtForms(hits) + '</span></div>';
            }).join('') + '</div>';
          }
          cards.push('<div class="cg-box"><div class="cg-hd">' + esc(sp[0]) + '</div>' + body + '</div>');
        });
        return cards.length ? '<div class="cg-grid">' + cards.join('') + '</div>' : '';
      }
      var pt = rows.filter(function (x) { return x.p.VerbForm === 'Part' || x.p.VerbForm === 'Gdv'; });
      var act = rows.filter(function (x) { return x.p.VerbForm !== 'Part' && x.p.VerbForm !== 'Gdv' && x.p.Voice !== 'Pass'; });
      var pas = rows.filter(function (x) { return x.p.VerbForm !== 'Part' && x.p.VerbForm !== 'Gdv' && x.p.Voice === 'Pass'; });
      var panes = [];
      var actH = act.length ? voiceGrid(act) : '';
      var pasH = pas.length ? voiceGrid(pas) : '';
      if (actH) panes.push({ label: 'Active', hasCur: act.some(function (x) { return x.mi === curMi; }), html: actH });
      if (pasH) panes.push({ label: 'Passive', hasCur: pas.some(function (x) { return x.mi === curMi; }), html: pasH });
      if (pt.length) {
        var ptH = latNounTable(pt);
        if (ptH) panes.push({ label: 'Participle', hasCur: pt.some(function (x) { return x.mi === curMi; }), html: '<div class="cg-box cg-full"><div class="cg-hd">Participle</div>' + ptH + '</div>' });
      }
      return tabbed(panes);
    }
    var nom = rows.filter(function (x) { return x.p.Case; });
    if (!nom.length) return '';
    var genders = ['Masc', 'Fem', 'Neut'].filter(function (g) { return nom.some(function (x) { return x.p.Gender === g; }); });
    if (genders.length > 1) {
      var gNames = { Masc: 'Masculine', Fem: 'Feminine', Neut: 'Neuter' };
      return tabbed(genders.map(function (g) {
        var sub = nom.filter(function (x) { return x.p.Gender === g; });
        return { label: gNames[g], hasCur: sub.some(function (x) { return x.mi === curMi; }), html: '<div class="cg-box cg-full">' + latNounTable(sub) + '</div>' };
      }));
    }
    var tbl = latNounTable(nom);
    return tbl ? '<div class="cg-box cg-full">' + tbl + '</div>' : '';
  }
  /* Etymology: Wiktionary prose (data/etym, data/letym). Long prose folds cleanly behind '+ more'. */
  function etymRow(box, e) {
    if (!box || !e || !e.t) return;
    var t = e.t, cut = t.length > 260 ? t.lastIndexOf(' ', 230) : -1;
    var body = cut > 80
      ? esc(t.slice(0, cut)) + '<span class="edots">…</span><span class="emore" hidden>' + esc(t.slice(cut)) + '</span> <button type="button" class="dtog" aria-expanded="false">+ more</button>'
      : esc(t);
    box.innerHTML = '<span class="rl">Etym.</span> <span class="ety">' + body + '</span>';
    if (cut > 80) box.querySelector('.dtog').onclick = function (ev) {
      ev.stopPropagation();
      var m = box.querySelector('.emore'), d = box.querySelector('.edots'), open = m.hidden;
      m.hidden = !open; if (d) d.hidden = open;
      this.textContent = open ? 'fewer' : '+ more'; this.setAttribute('aria-expanded', String(open));
    };
    box.hidden = false;
  }
  /* Descendants: Wiktionary's list for this exact dictionary form (data/desc, data/ldesc). English prioritized first. */
  var DESC_PRIO = { English: 0, Spanish: 1, French: 2, Italian: 3, Portuguese: 4, German: 5, Greek: 6, Latin: 7 };
  function descRow(box, list) {
    if (!box || !list || !list.length) return;
    var langs = [], by = {};
    list.forEach(function (x) { if (!by[x[0]]) { by[x[0]] = []; langs.push(x[0]); } by[x[0]].push(x[1]); });
    langs.sort(function (a, b) {
      var pa = DESC_PRIO[a] != null ? DESC_PRIO[a] : 99, pb = DESC_PRIO[b] != null ? DESC_PRIO[b] : 99;
      return pa !== pb ? pa - pb : 0;
    });
    var items = langs.map(function (g) { return '<span class="dl"><span class="dlang">' + esc(g) + '</span> ' + by[g].map(esc).join(', ') + '</span>'; });
    var K = 4, rest = items.length - K;
    box.innerHTML = '<span class="rl">Descendants</span> <span class="desc">' + items.slice(0, K).join(' · ') +
      (rest > 0 ? '<span class="dmore" hidden> · ' + items.slice(K).join(' · ') + '</span> <button type="button" class="dtog" aria-expanded="false">+' + rest + ' more</button>' : '') +
      '</span>';
    if (rest > 0) box.querySelector('.dtog').onclick = function (e) {
      e.stopPropagation(); var m = box.querySelector('.dmore'), open = m.hidden; m.hidden = !open;
      this.textContent = open ? 'fewer' : '+' + rest + ' more'; this.setAttribute('aria-expanded', String(open));
    };
    box.hidden = false;
  }
  function latAlso(li, w, tk) {   /* 'Also in': the first three other Vulgate verses with this dictionary form, linked to our chapter */
    var la = w.closest('.la'), here = la ? la.id.slice(2) : '';

    onceGet('data/latocc/' + Math.floor(li / 500) + '.json').then(function (d) {
      var box = $('#latAlso'); if (showWord.tok !== tk || !box) return;
      var refs = [];
      ((d && d[li]) || []).forEach(function (r) {
        var p = r.split('|'), k = vulKey(p[0], p[1], p[2]), kb = k && BYID[k.split('/')[0]]; if (!kb || p.join('_') === here) return;
        refs.push([kb.i, +p[1], +p[2], k, p]);
      });
      refs.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });   /* Bible order, first three */
      var out = refs.slice(0, 3).map(function (x) { return '<a class="also" href="#/' + x[3] + '/L' + x[4].join('_') + '?llex=' + li + '">' + esc(vgRef(x[4][0], x[4][1], x[4][2])) + '</a>'; });
      if (!out.length) return;
      box.innerHTML = '<span class="rl">Also in</span> <span class="rv">' + out.join(' · ') + '</span>'; box.hidden = false;
    });
  }
  /* Latin card: the Greek word matched to the tapped Latin word (reverse lookup in data/vp) */
  function greekLine(vb, vc, vv, ti, tk) {
    var b = BYID[cur.book], box = $('#sgk'); if (!b || !box || b.latinOnly || NOPOP[b.id]) return;
    onceGet('data/vp/' + cur.book + '/' + cur.ch + '.json').then(function (vp) {
      if (showWord.tok !== tk || !vp) return null;
      var ref = null, wi = null;
      Object.keys(vp).some(function (r) {
        var m = vp[r];
        if (!m || m[0] !== vb || String(m[1]) !== String(vc) || String(m[2]) !== String(vv) || !m[3]) return false;
        return Object.keys(m[3]).some(function (k) { if (m[3][k] === ti) { ref = r; wi = +k; return true; } return false; });
      });
      if (ref == null || wi == null) return null;
      return Promise.all([onceGet('data/' + cur.book + '/' + cur.ch + '.json'), LEX ? Promise.resolve(LEX) : get('data/lexicon.json').then(function (l) { return (LEX = l); })]).then(function (r) {
        if (showWord.tok !== tk) return;
        var row = (r[0] || []).filter(function (x) { return String(x[0]) === String(ref); })[0];
        var tok = row && row[1] && row[1][wi]; if (!tok) return;
        var L = LEX && LEX[tok[1]]; if (!L) return;
        var lem = (L[0] || '').replace(/\s*\(\d+\)$/, '');
        box.innerHTML = '<span class="bwl">Greek</span> <span class="law" lang="grc">' + esc(tok[0]) + '</span>' +
          (lem && norm(lem) !== norm(tok[0]) ? ' <span class="sub">from <i lang="grc">' + esc(lem) + '</i></span>' : '') +
          (L[1] ? ' — ' + esc(L[1]) : '');
        box.hidden = false;
      });
    });
  }
  /* Greek card: the Vulgate word matched to the tapped Greek word — shown only for a confident, checked match (data/vp, build_latin.py ALIGN_T) */
  function latinLine(ref, wi, alive) {
    var b = BYID[cur.book], box = $('#sla'); if (!b || !box || NOPOP[b.id] || !((VULMAP || {})[cur.book + '/' + cur.ch] || []).length) return;
    onceGet('data/vp/' + cur.book + '/' + cur.ch + '.json').then(function (vp) {
      var m = vp && vp[ref], ti = m && m[3][wi]; if (!alive() || ti == null) return null;
      return Promise.all([onceGet('data/vul/' + m[0] + '/' + m[1] + '.json'), latLex(), lcxGet(m[0], m[1])]).then(function (r) {
        var row = (r[0] || []).filter(function (x) { return x[0] === m[2]; })[0], t = row && row[3][ti], f = ((r[2] || {})[m[2]] || {})[ti];
        if (!alive() || !t || (t.length < 3 && !f)) return;
        var lix = f ? f[3] : t[1], X = LATLEX[lix] || [(f && f[1]) || '', '', -1];
        if (f && f[1]) X = [f[1], X[1], X[2]];
        return lsEntry(X[2]).then(function (ls) {
          if (!alive()) return;
          var mean = f && f[0] !== 'l' ? f[2] : (ls && ls[1] ? shortLatGloss(ls[1]) : '');
          box.innerHTML = '<span class="bwl">Latin</span> <span class="law" lang="la">' + esc(t[0]) + '</span>' + (X[0] && lnorm(X[0]) !== lnorm(t[0]) ? ' <span class="sub">from <i lang="la">' + esc(X[0]) + '</i></span>' : '') +
            (mean ? ' — ' + esc(mean) : '');
          box.hidden = false;
        });
      });
    });
  }
  function enNote(s) {
    if (s.s === 'm') return 'Brenton numbers this verse ' + s.br + '. The English shown has been matched to this Greek verse by comparing Brenton’s own Greek text with the Greek shown (similarity ' + Math.round(s.q * 100) + '%).';
    if (s.s === 'h') return 'No English is shown: Brenton’s verse with this number does not match this Greek, and no reliable match was found.';
    if (s.s === 'j') return 'Brenton’s English for this verse is included with verse ' + s['with'] + ' (the two editions divide the verses differently).';
    if (s.s === 'd') return 'Brenton translated slightly different Greek here: his Greek has different wording or a different verse division (word overlap with the Greek shown: ' + Math.round(s.q * 100) + '%), so the English may include or omit words.';
    return '';
  }
  function setExp(on) {
    var m = $('#more'), b = $('#moreBtn'); if (!m) return;
    m.hidden = !on; b.textContent = on ? 'Less ▴' : 'More ▾'; b.setAttribute('aria-expanded', on);
    $('#panel').classList.toggle('exp', on);
  }
  (function () { /* drag the phone sheet's grip: up = expand, down = collapse / close */
    var g = document.querySelector('.panel-grip'), y0 = null; if (!g) return;
    g.addEventListener('click', function () { var on = $('#more') && $('#more').hidden; setExp(on); store('lxx-exp', on ? '1' : '0'); });
    g.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; }, { passive: true });
    g.addEventListener('touchend', function (e) {
      if (y0 == null) return; var dy = e.changedTouches[0].clientY - y0; y0 = null;
      if (dy < -30) { setExp(true); store('lxx-exp', '1'); }
      else if (dy > 30) { if ($('#more') && !$('#more').hidden) { setExp(false); store('lxx-exp', '0'); } else closePanel(); }
    });
  })();
  /* ---- "Brenton's wording": automatic likely match of the tapped Greek word in the Brenton verse (tools/brentalign.py) ---- */
  function clearBw() {
    document.querySelectorAll('mark.bw').forEach(function (m) { var p = m.parentNode; p.replaceChild(document.createTextNode(m.textContent), m); p.normalize(); });
  }
  function brentonWord(ref, wi, mi, gloss, alive) {
    clearBw();
    var code = mi && MORPH[mi] ? MORPH[mi][0].split('.')[0] : '', content = !(code[0] === 'R' || /^(C|P|X|D|I)$/.test(code) || code.indexOf('+') >= 0);
    var b = BYID[cur.book], en1 = document.querySelector('#v' + ref + ' .en1'), box = $('#sbw');
    if (!b || !b.en || b.nt || !en1 || !content || !box) return;
    onceGet('data/bw/' + cur.book + '/' + cur.ch + '.json').then(function (d) {
      if (!alive()) return;
      var o = d && d[ref] && d[ref][wi], tn = en1.firstChild;
      if (!o || !tn || tn.nodeType !== 3 || o[1] > tn.nodeValue.length) {
        box.innerHTML = ''; box.hidden = true; return;
      }
      var w = tn.nodeValue.slice(o[0], o[1]);
      box.innerHTML = '<span class="bwl">Brenton</span> <span class="bww">“' + esc(w) + '”</span>';
      box.hidden = false;
      var m = document.createElement('mark'); m.className = 'bw'; var mid = tn.splitText(o[0]); mid.splitText(o[1] - o[0]);
      en1.replaceChild(m, mid); m.appendChild(mid);
    });
  }
  /* LXX2012 line in the pop-up: only for the few verses on the reviewed allowlist, labelled 'alternate rendering' */
  /* Reviewed per-token layer (data/cx): a meaning checked against Brenton's English for this verse ('meaning from context'),
     reader notes (LXX names a different place, Hebrew word in Greek letters), and fused words (διατοῦτο = διὰ τοῦτο) kept as ONE token
     (so verse word numbering and the Latin/Brenton alignments are unchanged) with a link to each word's own dictionary entry. */
  var CX = {}, CTXT = 'Checked against Brenton’s English for this verse; not quoted from a dictionary', DERT = 'No dictionary has this word; meaning taken from related words';
  function cxLine(ref, wi, L, alive) {
    var k = cur.book + '/' + cur.ch;
    (k in CX ? Promise.resolve(CX[k]) : onceGet('data/cx/index.json').then(function (ix) { return ix && ix.indexOf(k) >= 0 ? onceGet('data/cx/' + k + '.json') : null; }).then(function (d) { CX[k] = d || null; return CX[k]; })).then(function (d) {
      var e = alive() && d && d[ref] && d[ref][wi], box = $('#scx'); if (!e || !box) return;
      var lab = '', h = '';
      if (e.p) h += '<div class="cxp">' + (e.p.length > 2 ? 'Three' : 'Two') + ' words run together: ' + e.p.map(function (p) {
        return p[1] && LEX[p[1]] ? '<button type="button" class="cxw" lang="grc" data-l="' + p[1] + '" data-f="' + esc(p[0]) + '" title="Open ' + esc(LEX[p[1]][0]) + '">' + esc(p[0]) + '</button>' : '<span lang="grc">' + esc(p[0]) + '</span>';
      }).join(' + ') + '</div>';
      if (e.m && (e.m !== L[1] || (e.c && L[6] !== 'C' && L[6] !== 'N'))) h += '<div class="cxm"><span class="bwl">In this verse</span> ' + esc(e.m) + lab + '</div>';
      if (e.n) h += '<div class="cxn">' + esc(e.n) + '</div>';
      if (!h) return; box.innerHTML = h; box.hidden = false;
    });
  }
  function lxxLine(ref, alive) {
    var b = BYID[cur.book]; if (!b || b.nt) return;
    onceGet('data/lx/index.json').then(function (ix) {
      return ix && ix.indexOf(cur.book + '/' + cur.ch) >= 0 ? onceGet('data/lx/' + cur.book + '/' + cur.ch + '.json') : null;
    }).then(function (d) {
      var box = $('#slx'); if (!alive() || !box || !d || !d[ref]) return;
      if (typeof d[ref][0] !== 'string' || d[ref][1] !== 'alternate rendering') return;   /* only reviewed allowlist entries (build/tools/lxx2012_allow.py) */
      box.innerHTML = '<span class="bwl" title="LXX2012 (Michael Paul Johnson, 2012; public domain). Shown only for a few verses reviewed against the Greek.">LXX2012 · alternate rendering</span> ' + esc(d[ref][0]);
      box.hidden = false;
    });
  }
  function closePanel() {
    clearBw();
    $('#panel').hidden = true; document.body.classList.remove('pop'); if ($('#books').hidden) $('#scrim').hidden = true;
    document.querySelectorAll('.w.sel').forEach(function (x) { x.classList.remove('sel'); }); highlight(null);
  }

  function search(q, lex, lat) {
    cur = { book: null, ch: null }; $('#locBtn').textContent = 'Search'; document.title = 'Search — ' + APP_NAME;
    $('#main').innerHTML = '<div class="search"><h1>Search the vocabulary</h1><input id="q" type="search" autocomplete="off" placeholder="Search Greek, Latin, or English…" value="' + esc(q) + '"><div class="sfilt" role="tablist"><button type="button" class="sfbtn on" data-sf="all">All</button><button type="button" class="sfbtn" data-sf="gk">Greek</button><button type="button" class="sfbtn" data-sf="la">Latin</button></div><div id="results"></div></div>';
    var sfilt = 'all';
    document.querySelectorAll('.sfbtn').forEach(function (b) {
      b.onclick = function () {
        sfilt = b.dataset.sf;
        document.querySelectorAll('.sfbtn').forEach(function (x) { x.classList.toggle('on', x.dataset.sf === sfilt); });
        if (window.__runSearch) window.__runSearch();
      };
    });
    Promise.all([LEX ? LEX : get('data/lexicon.json'), COUNTS ? COUNTS : get('data/counts.json'), NTC ? NTC : onceGet('data/ntcounts.json'),
      LATIN ? (LATSEARCH ? LATSEARCH : onceGet('data/latsearch.json')) : null, LATIN ? latLex() : null, onceGet('data/lexhide.json')]).then(function (r) {
      LEX = r[0]; COUNTS = r[1]; NTC = r[2] || {}; LATSEARCH = r[3] || [];
      var hide = (r[5] || []).map(String), keys = Object.keys(LEX).filter(function (k) { return hide.indexOf(k) < 0; }), idx = keys.map(function (k) { return [k, norm(LEX[k][0]), norm(LEX[k][3]), LEX[k][1].toLowerCase(), (LEX[k][8] || []).map(norm)]; });
      var inp = $('#q');
      function run() {
        var raw = inp.value.trim(), s = norm(raw); if (!s) { $('#results').innerHTML = ''; return; }
        var greek = /[\u0370-\u03ff\u1f00-\u1fff]/.test(s), sEn = s.replace(/[^a-z ]/g, ''), reEn = sEn ? new RegExp('\\b' + sEn) : null;
        var gh = '', lh = '';
        if (sfilt !== 'la') {
          var hits = [];
          idx.forEach(function (x) {
            var sc = greek ? (x[1] === s ? 3 : x[1].indexOf(s) === 0 ? 2 : x[4].some(function (a) { return a.indexOf(s) === 0; }) ? 2 : x[1].indexOf(s) > 0 ? 1 : 0)
              : (x[2] === s ? 3 : x[2].indexOf(s) === 0 || x[4].some(function (a) { return a.indexOf(s) === 0; }) ? 2 : (reEn && reEn.test(x[3])) ? 1 : 0);
            if (sc) hits.push([sc, (COUNTS[x[0]] || 0) + (NTC[x[0]] || 0), x[0]]);
          });
          hits.sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; });
          var gLim = sfilt === 'gk' ? 80 : 30;
          gh = hits.slice(0, gLim).map(function (hh) {
            var L = LEX[hh[2]];
            return '<a class="res" href="#/search?lex=' + hh[2] + '"><b>' + esc(L[0]) + '</b> <span class="small">' + esc(L[3]) + (L[2] ? ' · ' + esc(L[2]) : '') + (xrefs(L) ? ' · see ' + xrefs(L) : '') + '</span><br>' + esc(L[1]) + '</a>';
          }).join('');
        }
        if (sfilt !== 'gk' && !greek && LATSEARCH.length) {
          var lsKey = lnorm(raw), lhits = [];
          LATSEARCH.forEach(function (x) {
            var g = (x[3] || '').toLowerCase();
            var sc = (lsKey && x[0] === lsKey) ? 3 : (lsKey && x[0].indexOf(lsKey) === 0) ? 2 : (reEn && g && reEn.test(g)) ? 1 : 0;
            if (sc) lhits.push([sc, x[2] || 0, x]);
          });
          lhits.sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; });
          var lLim = sfilt === 'la' ? 80 : 30;
          lh = lhits.slice(0, lLim).map(function (hh) {
            var x = hh[2], X = LATLEX[x[1]] || ['', ''];
            return '<a class="res lres" href="#/search?lat=' + x[1] + '"><b lang="la">' + esc(X[0]) + '</b> <span class="small">' + esc(UPOS[X[1]] || X[1]) + '</span>' + (x[3] ? '<br>' + esc(x[3]) : '') + '</a>';
          }).join('');
        }
        var out = '';
        if (gh) out += (sfilt === 'all' && lh ? '<div class="grp">Greek</div>' : '') + gh;
        if (lh) out += (sfilt === 'all' && gh ? '<div class="grp">Latin</div>' : '') + lh;
        $('#results').innerHTML = out || '<p class="small">No matches.</p>';
      }
      window.__runSearch = run;
      inp.oninput = function () { history.replaceState(null, '', '#/search?q=' + encodeURIComponent(inp.value)); run(); };
      if (lat) showLatOcc(+lat); else if (lex) showOcc(lex); else { run(); inp.focus(); }
    }).catch(fail);
  }
  function xrefs(L, link) {   /* lexicon field 9: cross-linked entries (e.g. εἶδον → ὁράω, ἔπω → λέγω) */
    var x = (L && L[9]) || []; if (!x.length || !LEX) return '';
    return x.filter(function (k) { return LEX[k]; }).map(function (k) { return link ? '<a class="xref" href="#/search?lex=' + k + '" lang="grc">' + esc(LEX[k][0]) + '</a>' : esc(LEX[k][0]); }).join(', ');
  }
  function cnt2(k) { var a = COUNTS[k] || 0, n = NTC[k] || 0; return [a ? a + '× LXX' : '', n ? n + '× NT' : ''].filter(Boolean).join(' · ') || '0×'; }
  function showOcc(lex) {
    var L = LEX[lex]; if (!L) return;
    var bk = Math.floor(lex / 100);
    Promise.all([onceGet('data/occ/' + bk + '.json'), onceGet('data/occnt/' + bk + '.json')]).then(function (r) {
      var o1 = (r[0] || {})[lex] || [0], o2 = (r[1] || {})[lex] || [0], o = [o1[0] + o2[0]].concat(o1.slice(1), o2.slice(1)), refs = o.slice(1), by = {};
      refs.forEach(function (r) { var p = r.split('|'); (by[p[0]] = by[p[0]] || []).push(p); });
      var h = '<h1>' + esc(L[0]) + '<small>' + esc(L[3]) + ' · ' + esc(L[2]) + ' — “' + esc(L[1]) + '” — ' + o[0] + ' occurrences in ' + refs.length + ' verses (' + o1[0] + ' in the LXX, ' + o2[0] + ' in the NT)' + (xrefs(L, true) ? ' · see also ' + xrefs(L, true) : '') + '</small></h1>' +
        '<div class="links" style="margin-bottom:1rem"><a target="_blank" rel="noopener" href="https://logeion.uchicago.edu/' + encodeURIComponent(L[0]) + '">Logeion</a><a target="_blank" rel="noopener" href="https://en.wiktionary.org/wiki/' + encodeURIComponent(L[0]) + '#Ancient_Greek">Wiktionary</a></div>';
      Object.keys(by).forEach(function (b) {
        h += '<div class="grp">' + esc(BYID[b] ? BYID[b].name : b) + ' (' + by[b].length + ')</div><div class="refs">' +
          by[b].map(function (p) { return '<a href="#/' + p[0] + '/' + p[1] + '/' + p[2] + '?lex=' + lex + '">' + esc(p[1] + ':' + p[2]) + '</a>'; }).join('') + '</div>';
      });
      $('#results').innerHTML = h;
    }).catch(fail);
  }

  function showLatOcc(li) {   /* Vulgate verses for one Latin dictionary form (first 200, data/latocc), linked to our chapter in a Latin mode */
    var X = (LATLEX || [])[li]; if (!X) return;
    onceGet('data/latocc/' + Math.floor(li / 500) + '.json').then(function (d) {
      var refs = (d && d[li]) || [], n = 0, by = {}, order = [];
      LATSEARCH.some(function (s) { if (s[1] === li) { n = s[2]; return true; } return false; });
      refs.forEach(function (r) { var p = r.split('|'), k = vulKey(p[0], p[1], p[2]); if (!k) return; if (!by[p[0]]) { by[p[0]] = []; order.push(p[0]); } by[p[0]].push([k, p]); });
      var h = '<h1 lang="la">' + esc(X[0]) + '<small>' + esc(UPOS[X[1]] || X[1]) + ' — ' + n + ' occurrences in the Vulgate' + (refs.length < n ? ' (first ' + refs.length + ' verses listed)' : '') + '</small></h1>';
      order.forEach(function (vb) {
        h += '<div class="grp">' + esc(VGNAME[vb] || vb) + ' (' + by[vb].length + ')</div><div class="refs">' + by[vb].map(function (x) {
          return '<a href="#/' + x[0] + '/L' + x[1].join('_') + '?llex=' + li + '">' + esc(x[1][1] + ':' + x[1][2]) + '</a>';
        }).join('') + '</div>';
      });
      $('#results').innerHTML = h;
    });
  }
  function home() {   /* front page: continue link, quick search, table of contents (same three sections as the ☰ list) */
    cur = { book: null, ch: null }; $('#locBtn').textContent = 'Contents'; document.title = APP_NAME;
    var last = load('lxx-last'), lb = last && BYID[last.split('/')[0]], h = '<div class="home">';
    h += '<div class="votd" id="votd" hidden></div>';
    if (lb) h += '<a class="cont" id="contLink" href="#/' + esc(last) + '"><span class="small">Continue where you left off</span><b>' + esc(displayBookName(lb) + ' ' + last.split('/')[1]) + '</b></a>';
    var bms = bmAll();
    if (bms.length) h += '<a class="cont bmhome" id="bmHome" href="#/bookmarks"><span class="small">Bookmarks</span><b>' + bms.length + ' saved</b></a>';
    h += '<a class="cont wbhome" id="wbHome" href="workbook/"><span class="small">Learn Greek · All 50 lessons (Dev)</span><b>Workbook: Reading John</b></a>';
    h += '<form id="hsearch" class="hsearch" role="search"><input id="hq" type="search" autocomplete="off" placeholder="Search a Greek or Latin word, or English" aria-label="Search the vocabulary"><button class="obtn" type="submit">Search</button></form><div id="toc">';
    /* three plain sections (Drake): Septuagint (canonical OT, Rahlfs order) · Apocrypha (Rahlfs order) · New Testament */
    var sec = bookSections();
    h = '<h1 class="htitle hbanner"><img class="hlogo" src="icons/home-banner.jpg" width="1086" height="274" alt="Gallicantus (ἀλεκτοροφωνία, cock-crow): a gold rooster beneath a rising sun, with the letter alpha"><span class="hrule" aria-hidden="true"></span><span class="hsub">Greek-Latin Study Bible</span></h1>' + h;
    sec.forEach(function (x, i) {
      h += '<section class="hsec" id="hs' + i + '"><h2>' + x[0] + '</h2>';
      x[1].forEach(function (b) {
        var noLat = b.latinOnly && !((VULMAP || {})[b.id + '/' + b.chapters[0]] || []).length;
        h += '<a class="tb" data-b="' + b.id + '" href="#/' + b.id + '/' + b.chapters[0] + '"><span class="bn">' + esc(displayBookName(b)) + '</span>' + (noLat ? '<span class="bc">text in preparation</span>' : '') + '</a>';
      });
      h += '</section>';
    });
    $('#main').innerHTML = h + '</div></div>'; window.scrollTo(0, 0);
    votdCard();
    $('#hsearch').onsubmit = function (e) { e.preventDefault(); var v = $('#hq').value.trim(); location.hash = '#/search?q=' + encodeURIComponent(v); };
  }
  /* ---------- Daily Verses (replaces Verse of the Day): data/votd.json (build/votd/pick.py → build/tools/build_votd.py), 5 verses per day:
     day = day of a leap-year calendar (Jan 1 = 0 … Feb 29 = 59 … Dec 31 = 365) of the phone's local date, counted from 4 a.m. (a new set comes
     at about 4 a.m.); verses 5·day … 5·day+4. ‹ › flip through the day's five. The day is worked out again when the app comes back to the
     screen (visibilitychange), every minute and at 4 a.m., and a new day resets the arrows (no stale verse after the phone sleeps overnight).
     Settings: on/off ('gc-dv') and languages ('gc-dvlang': gk · gken · gkenla). */
  var VOTD = null, votdOff = 0, votdDay = null, DV_PER = 5, DV_HOUR = 4;
  var DV_LANGS = [['gk', 'Greek'], ['gken', 'Greek + English'], ['gkenla', 'Greek + English + Latin']];
  function dvOn() { return load('gc-dv') !== '0'; }
  function dvLang() { var l = load('gc-dvlang'); return DV_LANGS.some(function (x) { return x[0] === l; }) ? l : 'gken'; }
  function votdDayOf(now) { var d = new Date(now.getTime() - DV_HOUR * 36e5); return [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335][d.getMonth()] + d.getDate() - 1; }
  function votdCard() {
    var box = $('#votd'); if (!box) return;
    if (!dvOn()) { box.hidden = true; box.innerHTML = ''; return; }
    var day = votdDayOf(new Date()); if (day !== votdDay) { votdDay = day; votdOff = 0; }
    (VOTD ? Promise.resolve(VOTD) : onceGet('data/votd.json').then(function (d) { return (VOTD = d || []); })).then(function (d) {
      box = $('#votd'); if (!box || !d || !d.length || !dvOn()) return;
      var days = Math.floor(d.length / DV_PER) || 1, k = ((votdOff % DV_PER) + DV_PER) % DV_PER, i = (votdDay % days) * DV_PER + k, x = d[i], b = BYID[x[0]], lang = dvLang();
      var href = '#/' + x[0] + '/' + x[1] + '/' + x[2];
      box.innerHTML = '<div class="vhd"><h2 class="vlab">Daily Verses</h2><span class="vnav"><button type="button" class="vbtn" id="votdPrev" aria-label="Previous verse">‹</button>' +
        '<span class="vcount" aria-label="Verse ' + (k + 1) + ' of ' + DV_PER + '">' + (k + 1) + '/' + DV_PER + '</span><button type="button" class="vbtn" id="votdNext" aria-label="Next verse">›</button></span></div>' +
        '<a class="vref" href="' + href + '">' + esc((b ? bookName(b) : x[0]) + ' ' + x[1] + ':' + x[2]) + '</a>' +
        '<a class="vbody" href="' + href + '"><span class="vgk" lang="grc">' + esc(x[3]) + '</span>' + (lang !== 'gk' ? '<span class="ven">' + esc(x[4]) + '</span>' : '') +
        (lang === 'gkenla' && x[5] ? '<span class="vla" lang="la">' + esc(x[5]) + '</span>' : '') + '</a>';
      box.dataset.i = i; box.dataset.day = votdDay; box.dataset.k = k; box.hidden = false;
      $('#votdPrev').onclick = function () { votdOff--; votdCard(); };
      $('#votdNext').onclick = function () { votdOff++; votdCard(); };
    });
  }
  function votdRefresh() { if (votdDay !== null && votdDayOf(new Date()) !== votdDay) { if ($('#votd')) votdCard(); else { votdDay = votdDayOf(new Date()); votdOff = 0; } } }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) votdRefresh(); });
  window.addEventListener('focus', votdRefresh);
  setInterval(votdRefresh, 60000);
  (function at4() { var now = new Date(), nx = new Date(now); nx.setHours(DV_HOUR, 0, 2, 0); if (nx <= now) nx.setDate(nx.getDate() + 1); setTimeout(function () { votdRefresh(); at4(); }, Math.min(nx - now, 864e5)); })();

  /* ---------- Settings: Daily Verses switch + languages, offline download (moved out of the side menu) ---------- */
  function settings() {
    cur = { book: null, ch: null }; $('#locBtn').textContent = 'Settings'; document.title = 'Settings — ' + APP_NAME;
    var on = dvOn(), lang = dvLang();
    var h = '<div class="settings"><h1>Settings</h1>' +
      '<section class="sset" id="setDv"><h2>Daily Verses</h2>' +
      '<label class="sw"><input type="checkbox" id="dvOn" role="switch"' + (on ? ' checked' : '') + '><span class="swt" aria-hidden="true"></span><span class="swl">Show Daily Verses on the home page</span></label>' +
      '<div class="sopts' + (on ? '' : ' off') + '" role="radiogroup" aria-label="Languages for Daily Verses">' + DV_LANGS.map(function (o) {
        return '<label class="sopt"><input type="radio" name="dvlang" value="' + o[0] + '"' + (o[0] === lang ? ' checked' : '') + '><span>' + esc(o[1]) + '</span></label>';
      }).join('') + '</div>' +
      '<p class="small">Five verses a day; a new set comes at about 4 a.m. by your device’s date and time. Tap a verse to open its chapter.</p></section>' +
      '<section class="sset"><h2>Bookmarks</h2><p class="small">Press and hold a verse to bookmark it (or a run of verses from it). A bookmark opens the chapter at that verse in the view you were using.</p>' +
      '<p><a class="obtn" href="#/bookmarks">Your bookmarks</a></p></section>' +
      '<section class="sset" id="setOff"><h2>Offline &amp; app</h2></section></div>';
    $('#main').innerHTML = h; window.scrollTo(0, 0);
    var off = $('#offline'); if (off) { $('#setOff').appendChild(off); }
    try { document.dispatchEvent(new Event('gc-settings')); } catch (e) {}
    $('#dvOn').onchange = function () { store('gc-dv', this.checked ? '1' : '0'); document.querySelector('.sopts').classList.toggle('off', !this.checked); };
    document.querySelectorAll('input[name="dvlang"]').forEach(function (r) { r.onchange = function () { if (this.checked) store('gc-dvlang', this.value); }; });
  }
  function parkOffline() { var off = $('#offline'), hold = $('#offHold'); if (off && hold && off.parentNode !== hold) hold.appendChild(off); }

  /* ---------- Bookmarks: press and hold a verse (the first of a range) → name (optional) + last verse; saved on this device ('gc-bm').
     A bookmark opens the chapter at its first verse as in normal reading, in the reading mode it was saved in, with its verses highlighted.
     Built-ins (deletable like any other): the Lord's Prayer (Matthew 6:9–13) and Psalm 23 (22) = LXX/Vulgate Ps 22:1–6. ---------- */
  var BM_KEY = 'gc-bm';
  var BM_BUILTIN = [{ id: 'lords-prayer', name: 'The Lord’s Prayer', b: 'Matt', ch: '6', v1: 9, v2: 13, mode: null },
    { id: 'psalm-23', name: 'Psalm 23 (22)', b: 'Ps', ch: '22', v1: 1, v2: 6, mode: null }];
  function bmAll() {
    var raw = load(BM_KEY);
    if (raw == null) { store(BM_KEY, JSON.stringify(BM_BUILTIN)); return BM_BUILTIN.slice(); }
    try { var a = JSON.parse(raw); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function bmSave(a) { store(BM_KEY, JSON.stringify(a)); bmDrawer(); }
  function bmRef(m) { var b = BYID[m.b]; return (b ? bookName(b) : m.b) + ' ' + m.ch + ':' + m.v1 + (m.v2 && +m.v2 !== +m.v1 ? '–' + m.v2 : ''); }
  function bmHref(m) { return '#/' + m.b + '/' + m.ch + '/' + m.v1 + (m.v2 && +m.v2 !== +m.v1 ? '?to=' + m.v2 : ''); }
  function modeName(m) { var x = MODES.filter(function (y) { return y[0] === m; })[0]; return x ? x[1] : ''; }
  function bmOpen(id) {
    var m = bmAll().filter(function (x) { return x.id === id; })[0]; if (!m) return;
    if (m.mode && m.mode !== MODE && MODES.some(function (x) { return x[0] === m.mode; })) { MODE = m.mode; store('lxx-mode', MODE); applyMode(); }
    toggleDrawer(false);
    if (location.hash === bmHref(m)) { try { history.replaceState(null, '', location.href); } catch (e) {} route(); } else location.hash = bmHref(m);
  }
  function bmDel(id) { bmSave(bmAll().filter(function (x) { return x.id !== id; })); if (/^#\/bookmarks/.test(location.hash)) bookmarks(); }
  function bmItem(m, page) {
    return '<div class="bm" data-bm="' + esc(m.id) + '"><a class="bmo" href="' + esc(bmHref(m)) + '" data-bm="' + esc(m.id) + '"><span class="bmn">' + esc(m.name || bmRef(m)) + '</span>' +
      (m.name ? '<span class="bmr">' + esc(bmRef(m)) + '</span>' : '') + (page && m.mode ? '<span class="bmr">' + esc(modeName(m.mode)) + '</span>' : '') + '</a>' +
      '<button type="button" class="bmdel" data-del="' + esc(m.id) + '" aria-label="Delete bookmark ' + esc(m.name || bmRef(m)) + '" title="Delete">✕</button></div>';
  }
  function bmClick(e) {
    var d = e.target.closest('.bmdel'); if (d) { e.preventDefault(); e.stopPropagation(); bmDel(d.dataset.del); return; }
    var o = e.target.closest('.bmo'); if (o) { e.preventDefault(); bmOpen(o.dataset.bm); }
  }
  function bmDrawer() {
    var box = $('#bmList'); if (!box || !BOOKS) return;
    var a = bmAll(); box.hidden = !a.length;
    box.innerHTML = a.length ? '<div class="bmh">Bookmarks</div>' + a.map(function (m) { return bmItem(m); }).join('') : '';
    box.onclick = bmClick;
  }
  function bookmarks() {
    cur = { book: null, ch: null }; $('#locBtn').textContent = 'Bookmarks'; document.title = 'Bookmarks — ' + APP_NAME;
    var a = bmAll();
    $('#main').innerHTML = '<div class="bmpage"><h1>Bookmarks</h1>' + (a.length ? '<div class="bmlist">' + a.map(function (m) { return bmItem(m, true); }).join('') + '</div>' : '<p>No bookmarks yet.</p>') +
      '<p class="small">Press and hold a verse to bookmark it, or a run of verses starting from it.</p></div>';
    $('#main').onclick = bmClick; window.scrollTo(0, 0);
  }
  function verseNo(el) {   /* the verse number of a .verse paragraph (Greek id v12 / data-gv, or a Latin-only row vLVB_c_v) */
    if (!el) return null;
    var g = el.dataset.gv || (/^v(\d+)$/.exec(el.id || '') || [])[1]; if (g && /^\d+$/.test(g)) return +g;
    var la = el.querySelector('.la'), p = la && la.id.slice(2).split('_'); return p && p.length === 3 ? +p[2] : null;
  }
  function verseEls() { return Array.prototype.slice.call(document.querySelectorAll('#main .verse')).filter(function (x) { return verseNo(x) != null; }); }
  function markRange(v1, v2, cls) {
    document.querySelectorAll('#main .verse.' + cls).forEach(function (x) { x.classList.remove(cls); });
    verseEls().forEach(function (x) { var n = verseNo(x); if (n >= v1 && n <= v2) x.classList.add(cls); });
  }
  function toast(msg, ms) { var t = $('#toast'); if (!t) return; t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, ms || 2200); }
  function bmSheet(vEl) {
    var n = verseNo(vEl); if (n == null || !cur.book) return;
    var nums = []; verseEls().forEach(function (x) { var k = verseNo(x); if (k >= n && nums.indexOf(k) < 0 && nums.length < 60) nums.push(k); });
    var b = BYID[cur.book];
    $('#panelBody').innerHTML = '<div class="sum bmsheet"><div class="srow"><span class="slem">Bookmark</span></div>' +
      '<div class="bmref" id="bmRef">' + esc(bookName(b) + ' ' + cur.ch + ':' + n) + '</div>' +
      '<label class="bmf">Through verse <select id="bmTo">' + nums.map(function (k) { return '<option value="' + k + '">' + k + '</option>'; }).join('') + '</select></label>' +
      '<label class="bmf">Name (optional) <input id="bmName" type="text" maxlength="60" autocomplete="off" placeholder="e.g. Morning prayer"></label>' +
      '<div class="bmbtns"><button type="button" class="obtn" id="bmSaveBtn">Save bookmark</button><button type="button" class="obtn ghost" id="bmCancel">Cancel</button></div>' +
      '<p class="small">Opens ' + esc(bookName(b) + ' ' + cur.ch) + ' at this verse in ' + esc(modeName(MODE) || 'this view') + '.</p></div>';
    $('#panelBody').onclick = null; $('#panel').hidden = false; $('#panel').scrollTop = 0; document.body.classList.add('pop');
    markRange(n, n, 'bmsel');
    $('#bmTo').onchange = function () { markRange(n, +this.value, 'bmsel'); };
    $('#bmCancel').onclick = function () { markRange(0, -1, 'bmsel'); closePanel(); };
    $('#bmSaveBtn').onclick = function () {
      var to = +$('#bmTo').value, a = bmAll();
      a.push({ id: 'b' + Date.now().toString(36), name: $('#bmName').value.trim(), b: cur.book, ch: String(cur.ch), v1: n, v2: to > n ? to : n, mode: MODE });
      bmSave(a); markRange(0, -1, 'bmsel'); closePanel(); toast('Bookmark saved: ' + bmRef(a[a.length - 1]));
    };
  }
  (function () {   /* press and hold a verse (about half a second) → bookmark sheet; a tap still opens the word card */
    var t = null, x0 = 0, y0 = 0, fired = false;
    function verseOf(el) { return el && el.closest ? el.closest('#main .verse') : null; }
    document.addEventListener('pointerdown', function (e) {
      fired = false; var v = verseOf(e.target); if (!v || !cur.book || (e.pointerType === 'mouse' && e.button !== 0)) return;
      x0 = e.clientX; y0 = e.clientY; clearTimeout(t);
      t = setTimeout(function () { t = null; fired = true; try { window.getSelection().removeAllRanges(); } catch (er) {} if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) {} bmSheet(v); }, 550);
    });
    document.addEventListener('pointermove', function (e) { if (t && (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10)) { clearTimeout(t); t = null; } });
    ['pointerup', 'pointercancel'].forEach(function (ev) { document.addEventListener(ev, function () { clearTimeout(t); t = null; }, true); });
    window.addEventListener('scroll', function () { clearTimeout(t); t = null; }, { passive: true });
    document.addEventListener('click', function (e) { if (fired) { fired = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('contextmenu', function (e) { if (verseOf(e.target) && cur.book) e.preventDefault(); });
  })();
  function about() {
    cur = { book: null, ch: null }; $('#locBtn').textContent = 'About'; document.title = 'About — ' + APP_NAME;
    fetch('about.html').then(function (r) { return r.text(); }).then(function (t) {
      var m = t.match(/<article[\s\S]*<\/article>/); $('#main').innerHTML = m ? m[0] : t; window.scrollTo(0, 0);
    });
  }
  init();
})();

/* ---- PWA: service worker, offline download, install hint ---- */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  if (window.Capacitor) { /* Android app: everything is bundled, no service worker or offline download */
    var ab = $('#offline'); if (ab) { ab.innerHTML = '<p class="small">All content is built into the app.</p>'; ab.hidden = false; }
    return;
  }
  if (!('serviceWorker' in navigator) || !window.caches) return;
  var box = $('#offline'); if (box) box.hidden = false;
  function mb(n) { return (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB'; }
  function toast(html, ms) {
    var t = $('#toast'); t.innerHTML = html; t.hidden = false;
    if (ms) setTimeout(function () { t.hidden = true; }, ms);
    return t;
  }
  /* register; updates wait until the user taps Reload, so an open page never mixes old code with new data */
  navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
    function waiting(w) {
      var t = toast('A new version is ready. <button class="tbtn" id="updNow">Reload</button> <button class="tbtn ghost" id="updLater">Later</button>');
      $('#updNow').onclick = function () { w.postMessage('skipWaiting'); };
      $('#updLater').onclick = function () { t.hidden = true; };
    }
    if (reg.waiting && navigator.serviceWorker.controller) waiting(reg.waiting);
    reg.addEventListener('updatefound', function () {
      var w = reg.installing; if (!w) return;
      w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) waiting(w); });
    });
    setInterval(function () { reg.update().catch(function () {}); }, 60 * 60 * 1000);
  }).catch(function () {});
  var reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (reloaded || !window.__sbHadController) return; reloaded = true; location.reload();
  });
  window.__sbHadController = !!navigator.serviceWorker.controller;

  /* offline download */
  var LIST = null;
  function list() { return LIST ? Promise.resolve(LIST) : fetch('offline-files.json').then(function (r) { return r.json(); }).then(function (j) { return (LIST = j); }); }
  function saved() {
    return Promise.all([list(), caches.open('sb-data')]).then(function (a) {
      return a[1].keys().then(function (ks) {
        var n = 0, bytes = 0;
        (a[0].shell || []).forEach(function (k) { n++; bytes += a[0].files[k][0]; });   /* precached with the app */
        ks.forEach(function (q) { var m = q.url.match(/\/(data\/.*)$/); var f = m && a[0].files[m[1]]; if (f) { n++; bytes += f[0]; } });
        return { n: n, bytes: bytes, N: Object.keys(a[0].files).length, total: a[0].total };
      });
    });
  }
  function status() {
    return saved().then(function (s) {
      var full = s.n >= s.N;
      $('#offStat').textContent = full ? 'Everything is saved on this device (' + mb(s.total) + '). The whole Bible works offline.'
        : 'Saved for offline: ' + s.n + ' of ' + s.N + ' files (' + mb(s.bytes) + ' of about ' + mb(s.total) + '). Chapters you read are saved automatically.';
      $('#offDl').textContent = full ? 'Check for missing files' : 'Download everything (about ' + mb(s.total - s.bytes) + ')';
      $('#offClr').hidden = s.n === 0;
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(function (e) {
        if (e.quota) $('#offUse').textContent = 'This site uses ' + mb(e.usage || 0) + ' on this device; the browser allows up to ' + mb(e.quota) + '.';
      });
      return s;
    }).catch(function () {});
  }
  window.__sbOfflineStatus = status;
  var busy = false;
  $('#offDl').onclick = function () {
    if (busy) return; busy = true; var btn = this; btn.disabled = true;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(function (ok) { window.__sbPersist = ok; });
    var bar = $('.offbar'), pr = $('#offProg'); bar.hidden = false;
    Promise.all([list(), caches.open('sb-data')]).then(function (a) {
      var F = a[0].files, keys = Object.keys(F), c = a[1], i = 0, done = 0, bytes = 0, fails = 0;
      return c.keys().then(function (have) {
        var hv = {}; (a[0].shell || []).forEach(function (k) { hv[k] = 1; }); have.forEach(function (q) { var m = q.url.match(/\/(data\/.*)$/); if (m) hv[m[1]] = 1; });
        keys = keys.filter(function (k) { return !hv[k]; });
        var N = keys.length, total = keys.reduce(function (s, k) { return s + F[k][0]; }, 0);
        if (!N) { pr.style.width = '100%'; return; }
        function one() {
          if (i >= N) return Promise.resolve(); var k = keys[i++];
          return fetch(k).then(function (r) { if (!r.ok) fails++; return r.arrayBuffer(); }).catch(function () { fails++; }).then(function () {
            done++; bytes += F[k][0]; pr.style.width = (100 * done / N).toFixed(1) + '%';
            $('#offMsg').textContent = 'Downloading… ' + done + ' / ' + N + ' files (' + mb(bytes) + ' of ' + mb(total) + ')';
            return one();
          });
        }
        var w = []; for (var j = 0; j < 8; j++) w.push(one());
        return Promise.all(w).then(function () { if (fails) throw new Error(fails + ' files failed — check your connection and tap again to resume.'); });
      });
    }).then(function () {
      busy = false; btn.disabled = false; $('#offProg').style.width = '100%'; return status().then(function () { $('#offMsg').textContent = 'Done — the whole Bible is available offline.' + (window.__sbPersist === false ? ' (The browser may clear it if storage runs low.)' : ''); });
    }).catch(function (e) { busy = false; btn.disabled = false; $('#offMsg').textContent = 'Download stopped: ' + e.message; status(); });
  };
  $('#offClr').onclick = function () {
    if (!confirm('Remove the offline copy of the Bible data from this device? (Chapters will download again when you read them.)')) return;
    caches.delete('sb-data').then(function () { $('.offbar').hidden = true; status().then(function () { $('#offMsg').textContent = 'Offline data removed.'; }); });
  };
  $('#menuBtn').addEventListener('click', function () { setTimeout(status, 50); });
  document.addEventListener('gc-settings', function () { setTimeout(status, 50); });   /* the offline controls now live on the Settings page */

  /* install hint: only where the browser offers it; shown once per 30 days, never in the installed app */
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e; $('#instBtn').hidden = false;
    var last = +(localStorage.getItem('sb-inst-hint') || 0);
    if (Date.now() - last > 30 * 864e5 && +(localStorage.getItem('sb-visits') || 0) >= 2) {
      localStorage.setItem('sb-inst-hint', Date.now());
      var t = toast('Install Gallicantus as an app (works offline). <button class="tbtn" id="instToast">Install</button> <button class="tbtn ghost" id="instNo" aria-label="Dismiss">✕</button>');
      $('#instToast').onclick = function () { t.hidden = true; $('#instBtn').click(); };
      $('#instNo').onclick = function () { t.hidden = true; };
      setTimeout(function () { t.hidden = true; }, 12000);
    }
  });
  try { localStorage.setItem('sb-visits', +(localStorage.getItem('sb-visits') || 0) + 1); } catch (e) {}
  $('#instBtn').onclick = function () {
    if (!deferred) return; deferred.prompt();
    deferred.userChoice.finally(function () { deferred = null; $('#instBtn').hidden = true; });
  };
  window.addEventListener('appinstalled', function () { $('#instBtn').hidden = true; });
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'aboutOffline') { e.preventDefault(); location.hash = '#/settings'; setTimeout(function () { var o = $('#offline'); if (o) o.scrollIntoView({ block: 'center' }); }, 150); }
  });
})();
