/* Wordsworn · Run mode engine (no DOM). Guidnic LLC.
   A run = 4 chapters × 3 pages. Spell words from a rack drawn from YOUR bag,
   score (Ink + Length) × Mult, stack Forms and brass Ornaments, beat each target. */
(function (root) {
  "use strict";

  var VAL = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10, "?": 0 };
  var VOWELS = "AEIOU";
  var START_BAG = "EEEEEEAAAAIIIIOOOONNNRRRTTTSSSLLUUDDGBCMPFHVWYKJXZ";
  var RACK = 8, PRESSES = 4, RESETS = 3, START_COINS = 4;
  var PAGE_NAMES = ["Draft", "Galley", "Deadline"];

  // ---------- RNG (state kept in the run so a run can be saved and resumed) ----------
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rand(run) {
    var a = (run.rng = (run.rng + 0x6d2b79f5) | 0);
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function pick(run, arr) { return arr[Math.floor(rand(run) * arr.length)]; }
  function shuffle(run, arr) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rand(run) * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }

  // ---------- targets ----------
  var BASE_TARGET = [260, 400, 560];
  function target(ch, pg) { return Math.round(BASE_TARGET[pg] * Math.pow(2.1, ch) / 10) * 10; }

  // ---------- length table ----------
  function lengthBase(n) { return n <= 2 ? 0 : n === 3 ? 10 : n === 4 ? 20 : n === 5 ? 35 : n === 6 ? 50 : n === 7 ? 75 : 100 + (n - 8) * 25; }
  function lengthMult(n) { return n <= 3 ? 1 : n - 2; }

  // ---------- Word Forms ----------
  var FORMS = [
    { id: "double", name: "Double", desc: "a double letter (BOOK)", chips: 10, mult: 1 },
    { id: "vowel", name: "Vowel Lead", desc: "starts with a vowel", chips: 8, mult: 1 },
    { id: "heavy", name: "Heavy", desc: "uses J, K, Q, X or Z", chips: 15, mult: 1 },
    { id: "rhyme", name: "Rhyme", desc: "ends like your last word", chips: 15, mult: 1 },
    { id: "seven", name: "Seven+", desc: "7 or more letters", chips: 30, mult: 2 },
    { id: "mirror", name: "Mirror", desc: "a palindrome (LEVEL)", chips: 40, mult: 3 },
    { id: "clean", name: "Clean Rack", desc: "uses every tile on the rack", chips: 50, mult: 3 }
  ];
  function formById(id) { for (var i = 0; i < FORMS.length; i++) if (FORMS[i].id === id) return FORMS[i]; return null; }

  function detectForms(run, word, effLen, usedAll) {
    var f = [];
    for (var i = 1; i < word.length; i++) if (word[i] === word[i - 1]) { f.push("double"); break; }
    if (VOWELS.indexOf(word[0]) >= 0) f.push("vowel");
    if (/[JKQXZ]/.test(word)) f.push("heavy");
    var prev = run.page.lastWord;
    if (prev && prev !== word && prev.slice(-2) === word.slice(-2)) f.push("rhyme");
    if (effLen >= 7) f.push("seven");
    if (word.length >= 3 && word === word.split("").reverse().join("")) f.push("mirror");
    if (usedAll) f.push("clean");
    if (has(run, "mirrorrhyme") && f.indexOf("rhyme") >= 0 && f.indexOf("double") < 0) f.push("double");
    return f;
  }

  // ---------- Ornaments ----------
  // fn(c) → {chips, mult, x, coins} or null. Applied left to right; x multiplies the mult at that moment.
  function vowelsIn(w) { var n = 0; for (var i = 0; i < w.length; i++) if (VOWELS.indexOf(w[i]) >= 0) n++; return n; }
  var ORNAMENTS = [
    // common
    { id: "vowelsmith", name: "Vowel Smith", r: 0, glyph: "A", desc: "+4 Ink for each vowel", fn: function (c) { var v = vowelsIn(c.word); return v ? { chips: 4 * v } : null; } },
    { id: "esshook", name: "Ess Hook", r: 0, glyph: "S", desc: "Words ending in S: +3 Mult", fn: function (c) { return c.word.slice(-1) === "S" ? { mult: 3 } : null; } },
    { id: "longstick", name: "Long Stick", r: 0, glyph: "↔", desc: "6+ letter words: +30 Ink", fn: function (c) { return c.len >= 6 ? { chips: 30 } : null; } },
    { id: "shortsharp", name: "Short & Sharp", r: 0, glyph: "✂", desc: "3–4 letter words: +4 Mult", fn: function (c) { return c.len <= 4 ? { mult: 4 } : null; } },
    { id: "richink", name: "Rich Ink", r: 0, glyph: "●", desc: "+2 Mult", fn: function () { return { mult: 2 }; } },
    { id: "sparepress", name: "Spare Press", r: 0, glyph: "+1", desc: "+1 Press every page", passive: true },
    { id: "sparehands", name: "Spare Hands", r: 0, glyph: "↻", desc: "+2 Resets every page", passive: true },
    { id: "pennyjar", name: "Quoin Jar", r: 0, glyph: "◇", desc: "+2 Quoins when a page is cleared", passive: true },
    // uncommon
    { id: "echoe", name: "Echo E", r: 1, glyph: "E", desc: "+1 Mult for each E", fn: function (c) { var n = c.word.split("E").length - 1; return n ? { mult: n } : null; } },
    { id: "lastword", name: "Last Word", r: 1, glyph: "!", desc: "The last Press of a page: ×2 Mult", fn: function (c) { return c.isLast ? { x: 2 } : null; } },
    { id: "gildededge", name: "Gilded Edge", r: 1, glyph: "◆", desc: "+1 Mult for each Gilded tile", fn: function (c) { var n = c.tiles.filter(function (t) { return t.up === "gild"; }).length; return n ? { mult: n } : null; } },
    { id: "crush", name: "Consonant Crush", r: 1, glyph: "≡", desc: "3 consonants in a row: ×1.5 Mult", fn: function (c) { return /[^AEIOU]{3}/.test(c.word) ? { x: 1.5 } : null; } },
    { id: "doubledown", name: "Double Down", r: 1, glyph: "‖", desc: "Double Form: ×1.5 Mult", fn: function (c) { return c.forms.indexOf("double") >= 0 ? { x: 1.5 } : null; } },
    { id: "firstlight", name: "First Light", r: 1, glyph: "☼", desc: "First Press of a page: +40 Ink", fn: function (c) { return c.pressIndex === 0 ? { chips: 40 } : null; } },
    { id: "soup", name: "Alphabet Soup", r: 1, glyph: "∷", desc: "+1 Mult per different letter beyond 4", fn: function (c) { var d = {}; c.word.split("").forEach(function (ch) { d[ch] = 1; }); var n = Object.keys(d).length - 4; return n > 0 ? { mult: n } : null; } },
    { id: "collector", name: "Collector", r: 1, glyph: "◆", desc: "7+ letter words earn 2 Quoins", fn: function (c) { return c.len >= 7 ? { coins: 2 } : null; } },
    { id: "steady", name: "Steady Hand", r: 1, glyph: "✋", desc: "+1 Mult for each Reset left", fn: function (c) { return c.resetsLeft ? { mult: c.resetsLeft } : null; } },
    // rare
    { id: "quill", name: "Queen's Quill", r: 2, glyph: "Q", desc: "Q no longer needs U. Each J, Q, X, Z: ×2 Mult", fn: function (c) { var n = (c.word.match(/[JQXZ]/g) || []).length; return n ? { x: Math.pow(2, n) } : null; } },
    { id: "copypress", name: "Copy Press", r: 2, glyph: "⎘", desc: "5-letter words copy their last tile into your bag", passive: true },
    { id: "mirrorrhyme", name: "Mirror Rhyme", r: 2, glyph: "≈", desc: "Rhyme words also count as Double", passive: true },
    { id: "grandgalley", name: "Grand Galley", r: 2, glyph: "▣", desc: "Clean Rack words: ×3 Mult", fn: function (c) { return c.forms.indexOf("clean") >= 0 ? { x: 3 } : null; } },
    { id: "heavymetal", name: "Heavy Metal", r: 2, glyph: "⚒", desc: "Heavy words: ×2 Mult", fn: function (c) { return c.forms.indexOf("heavy") >= 0 ? { x: 2 } : null; } },
    // legendary
    { id: "golden", name: "Golden Ratio", r: 3, glyph: "φ", desc: "×2 Mult on every word", fn: function () { return { x: 2 }; } },
    { id: "lexicon", name: "The Lexicon", r: 3, glyph: "❦", desc: "+1 Mult for every Form level you own", fn: function (c) { var n = 0; for (var k in c.run.forms) n += c.run.forms[k]; return { mult: n }; } }
  ];
  var RARITY = ["Common", "Uncommon", "Rare", "Legendary"], ORN_PRICE = [4, 6, 8, 11];
  function ornById(id) { for (var i = 0; i < ORNAMENTS.length; i++) if (ORNAMENTS[i].id === id) return ORNAMENTS[i]; return null; }
  function has(run, id) { return run.orns.indexOf(id) >= 0; }

  // ---------- Inks (one-use) ----------
  var INKS = [
    { id: "goldleaf", name: "Gold Leaf", color: "#d1a046", desc: "Gild your 2 best rack tiles (+5 Ink each, for good)" },
    { id: "wild", name: "Wild Ink", color: "#7a4fb5", desc: "Turn your weakest rack tile into a Wild (any letter)" },
    { id: "fresh", name: "Fresh Ink", color: "#3f8a5b", desc: "+1 Press this page" },
    { id: "reshuffle", name: "Blue Ink", color: "#2f6fd0", desc: "+2 Resets this page" },
    { id: "formink", name: "Red Ink", color: "#c2412b", desc: "Level up your most-played Form" },
    { id: "twin", name: "Twin Ink", color: "#e07a2e", desc: "Make your best rack tile a Twin (counts as 2 letters)" }
  ];
  function inkById(id) { for (var i = 0; i < INKS.length; i++) if (INKS[i].id === id) return INKS[i]; return null; }

  // ---------- Editors (boss rules on each chapter's Deadline page) ----------
  var EDITORS = [
    { id: "stickler", name: "The Stickler", desc: "Words under 5 letters score nothing" },
    { id: "noe", name: "The Purist", desc: "Words with an E are halved" },
    { id: "short", name: "The Miser", desc: "Your rack holds only 6 tiles" },
    { id: "hush", name: "The Whisperer", desc: "Vowels are worth 0 Ink" },
    { id: "blind", name: "The Shadow", desc: "Rack tiles are face-down until you pick them" },
    { id: "noreset", name: "The Hardliner", desc: "No Resets this page" },
    { id: "repeat", name: "The Pedant", desc: "Each repeated letter halves the score" },
    { id: "tight", name: "The Clock", desc: "Only 3 Presses this page" }
  ];
  function edById(id) { for (var i = 0; i < EDITORS.length; i++) if (EDITORS[i].id === id) return EDITORS[i]; return null; }

  // ---------- run lifecycle ----------
  function newRun(seedStr, daily) {
    var run = {
      v: 1, seed: seedStr, rng: hash(seedStr) | 0, daily: daily || null,
      ch: 0, pg: 0, coins: START_COINS, nextId: 1, bag: [], draw: [], rack: [],
      orns: [], inks: [], forms: {}, phase: "play", shop: null, editors: [],
      page: null, stats: { words: 0, bestWord: "", bestScore: 0, total: 0, pages: 0 }
    };
    FORMS.forEach(function (f) { run.forms[f.id] = 1; });
    START_BAG.split("").forEach(function (ch) { run.bag.push({ id: run.nextId++, ch: ch, up: null }); });
    // one editor per chapter, no repeats
    run.editors = shuffle(run, EDITORS.map(function (e) { return e.id; })).slice(0, 4);
    run.inks.push("fresh");
    startPage(run);
    return run;
  }
  function editorFor(run) {
    if (run.pg !== 2) return null;
    return run.editors[run.ch % run.editors.length];
  }
  function rackSize(run) { return run.page && run.page.editor === "short" ? 6 : RACK; }
  function startPage(run) {
    var ed = editorFor(run);
    run.page = {
      score: 0, target: target(run.ch, run.pg), editor: ed, words: [], lastWord: "",
      presses: (ed === "tight" ? 3 : PRESSES) + (has(run, "sparepress") ? 1 : 0),
      resets: ed === "noreset" ? 0 : RESETS + (has(run, "sparehands") ? 2 : 0),
      pressIndex: 0, revealed: {}
    };
    run.draw = shuffle(run, run.bag.map(function (t) { return t.id; }));
    run.rack = [];
    refill(run);
    run.phase = "play";
  }
  function tile(run, id) { for (var i = 0; i < run.bag.length; i++) if (run.bag[i].id === id) return run.bag[i]; return null; }
  function refill(run) {
    var n = rackSize(run);
    while (run.rack.length < n && run.draw.length) run.rack.push(run.draw.shift());
  }

  // Build the word string. wild: {tileId: letter}
  function spell(run, ids, wild) {
    return ids.map(function (id) { var t = tile(run, id); return t.ch === "?" ? (wild && wild[id]) || "?" : t.ch; }).join("");
  }
  function validWord(run, word, dict) {
    if (word.length < 2 || word.indexOf("?") >= 0) return null;
    if (dict.has(word)) return word;
    if (has(run, "quill") && word.indexOf("Q") >= 0) {
      var alt = word.replace(/Q(?!U)/g, "QU");
      if (dict.has(alt)) return word;
    }
    return null;
  }

  // Full scoring breakdown (pure: does not change the run).
  function score(run, ids, wild) {
    var tiles = ids.map(function (id) { return tile(run, id); });
    var word = spell(run, ids, wild);
    var ed = run.page.editor;
    var effLen = tiles.reduce(function (n, t) { return n + (t.up === "twin" ? 2 : 1); }, 0);
    var usedAll = ids.length === run.rack.length && run.rack.length >= 6;
    var forms = detectForms(run, word, effLen, usedAll);
    var steps = [], chips = 0, mult = 0;

    tiles.forEach(function (t, i) {
      var ch = word[i];
      var v = (t.ch === "?" ? 0 : VAL[t.ch]) + (t.up === "gild" ? 5 : 0);
      if (ed === "hush" && VOWELS.indexOf(ch) >= 0) v = 0;
      if (t.up === "twin") v *= 2;
      chips += v; steps.push({ k: "tile", i: i, chips: v });
    });
    var lb = lengthBase(effLen), lm = lengthMult(effLen);
    chips += lb; mult += lm;
    steps.push({ k: "len", label: effLen + " letters", chips: lb, mult: lm });
    forms.forEach(function (fid) {
      var f = formById(fid), lv = run.forms[fid] || 1;
      var c = f.chips * lv, m = f.mult * lv;
      chips += c; mult += m;
      steps.push({ k: "form", id: fid, label: f.name + " Lv" + lv, chips: c, mult: m });
    });
    var ctx = {
      run: run, word: word, tiles: tiles, len: effLen, forms: forms, pressIndex: run.page.pressIndex,
      isLast: run.page.presses === 1, resetsLeft: run.page.resets
    };
    var coins = 0;
    run.orns.forEach(function (oid, idx) {
      var o = ornById(oid); if (!o || !o.fn) return;
      var r = o.fn(ctx); if (!r) return;
      var s = { k: "orn", idx: idx, id: oid, label: o.name };
      if (r.chips) { chips += r.chips; s.chips = r.chips; }
      if (r.mult) { mult += r.mult; s.mult = r.mult; }
      if (r.x) { mult *= r.x; s.x = r.x; }
      if (r.coins) { coins += r.coins; s.coins = r.coins; }
      steps.push(s);
    });
    tiles.forEach(function (t, i) { if (t.up === "ink") { mult *= 1.5; steps.push({ k: "ink", i: i, x: 1.5 }); } });
    if (ed === "noe" && word.indexOf("E") >= 0) { mult *= 0.5; steps.push({ k: "editor", label: "The Purist", x: 0.5 }); }
    if (ed === "repeat") {
      var seen = {}, reps = 0;
      word.split("").forEach(function (ch) { if (seen[ch]) reps++; seen[ch] = 1; });
      if (reps) { mult *= Math.pow(0.5, reps); steps.push({ k: "editor", label: "The Pedant", x: Math.pow(0.5, reps) }); }
    }
    if (ed === "stickler" && effLen < 5) { mult = 0; steps.push({ k: "editor", label: "The Stickler", x: 0 }); }
    mult = Math.round(mult * 100) / 100;
    return { word: word, forms: forms, steps: steps, chips: chips, mult: mult, total: Math.floor(chips * mult), coins: coins, len: effLen };
  }

  // Commit a press. Returns the score result, or {error}.
  function press(run, ids, wild, dict) {
    if (run.phase !== "play" || run.page.presses <= 0) return { error: "No presses left" };
    if (ids.length < 3) return { error: "Three letters at least" };
    var word = spell(run, ids, wild);
    if (word.indexOf("?") >= 0) return { error: "Pick a letter for the Wild tile" };
    if (!validWord(run, word, dict)) return { error: "Not in the type case" };
    var res = score(run, ids, wild);
    run.page.score += res.total;
    run.page.presses--;
    run.page.pressIndex++;
    run.page.lastWord = res.word;
    run.page.words.push({ w: res.word, s: res.total });
    run.coins += res.coins;
    run.stats.words++; run.stats.total += res.total;
    if (res.total > run.stats.bestScore) { run.stats.bestScore = res.total; run.stats.bestWord = res.word; }
    res.forms.forEach(function (f) { run.formUse = run.formUse || {}; run.formUse[f] = (run.formUse[f] || 0) + 1; });
    // Copy Press
    if (has(run, "copypress") && res.len === 5) {
      var last = tile(run, ids[ids.length - 1]);
      var copy = { id: run.nextId++, ch: last.ch, up: last.up };
      run.bag.push(copy); run.draw.push(copy.id); res.copied = copy.ch;
    }
    // remove used tiles from the rack (they're spent for this page) and refill
    run.rack = run.rack.filter(function (id) { return ids.indexOf(id) < 0; });
    refill(run);
    if (run.page.score >= run.page.target) { res.cleared = true; clearPage(run); }
    else if (run.page.presses <= 0 || (run.rack.length < 3 && !run.draw.length)) { res.failed = true; run.phase = "over"; }
    return res;
  }
  function reset(run, ids) {
    if (run.page.resets <= 0) return { error: "No Resets left" };
    var swap = ids.length ? ids : run.rack.slice();
    if (!run.draw.length) return { error: "Your bag is empty" };
    run.page.resets--;
    run.rack = run.rack.filter(function (id) { return swap.indexOf(id) < 0; });
    // swapped tiles go to the bottom of the draw pile
    refill(run);
    swap.forEach(function (id) { run.draw.push(id); });
    refill(run);
    return { ok: true, swapped: swap.length };
  }
  function clearPage(run) {
    var p = run.page;
    var earned = { base: [3, 4, 6][run.pg], unused: p.presses, interest: Math.min(5, Math.floor(run.coins / 5)), penny: has(run, "pennyjar") ? 2 : 0 };
    earned.total = earned.base + earned.unused + earned.interest + earned.penny;
    run.coins += earned.total;
    run.stats.pages++;
    run.lastEarned = earned;
    var lastPage = run.ch === 3 && run.pg === 2;
    run.phase = lastPage && !run.endless ? "won" : "shop";
    if (run.phase === "shop") makeShop(run);
  }
  function nextPage(run) {
    run.pg++;
    if (run.pg > 2) { run.pg = 0; run.ch++; }
    run.shop = null;
    startPage(run);
  }
  function goEndless(run) { run.endless = true; run.phase = "shop"; makeShop(run); }

  // ---------- Print Shop ----------
  function rollOrn(run) {
    var owned = run.orns.concat(run.shop ? run.shop.orns.map(function (o) { return o.id; }) : []);
    for (var tries = 0; tries < 40; tries++) {
      var x = rand(run), r = x < 0.6 ? 0 : x < 0.88 ? 1 : x < 0.98 ? 2 : 3;
      var pool = ORNAMENTS.filter(function (o) { return o.r === r && owned.indexOf(o.id) < 0; });
      if (pool.length) { var o = pick(run, pool); return { id: o.id, price: ORN_PRICE[r], sold: false }; }
    }
    return null;
  }
  function rollTile(run) {
    var x = rand(run), up = x < 0.45 ? null : x < 0.7 ? "gild" : x < 0.82 ? "ink" : x < 0.92 ? "twin" : "wild";
    var ch = up === "wild" ? "?" : pick(run, "EEAAIIOONNRRTTSSLLDDCMPBHGYFWVKJXZQ".split(""));
    return { ch: ch, up: up };
  }
  function makeShop(run) {
    run.shop = { orns: [], inks: [], crate: null, forms: [], rerolls: 0, crateBought: false, burnsLeft: 2 };
    rerollShop(run, true);
  }
  function rerollShop(run, free) {
    var s = run.shop;
    if (!free) { var cost = 2 + s.rerolls; if (run.coins < cost) return { error: "Not enough Quoins" }; run.coins -= cost; s.rerolls++; }
    s.orns = [];
    for (var i = 0; i < 3; i++) { var o = rollOrn(run); if (o) s.orns.push(o); }
    s.inks = [0, 1].map(function () { return { id: pick(run, INKS).id, price: 3, sold: false }; });
    s.crate = { price: 4, tiles: [rollTile(run), rollTile(run), rollTile(run)], sold: false };
    var fids = shuffle(run, FORMS.map(function (f) { return f.id; })).slice(0, 2);
    s.forms = fids.map(function (fid) { return { id: fid, price: 2 + run.forms[fid], sold: false }; });
    return { ok: true };
  }
  function rerollCost(run) { return 2 + run.shop.rerolls; }
  function buyOrn(run, i) {
    var o = run.shop.orns[i]; if (!o || o.sold) return { error: "Sold out" };
    if (run.orns.length >= 5) return { error: "Ornament slots full: sell one first" };
    if (run.coins < o.price) return { error: "Not enough Quoins" };
    run.coins -= o.price; o.sold = true; run.orns.push(o.id); return { ok: true };
  }
  function sellOrn(run, idx) {
    var id = run.orns[idx]; if (!id) return { error: "Nothing there" };
    var o = ornById(id); var v = Math.floor(ORN_PRICE[o.r] / 2);
    run.orns.splice(idx, 1); run.coins += v; return { ok: true, coins: v };
  }
  function moveOrn(run, idx, dir) {
    var j = idx + dir; if (j < 0 || j >= run.orns.length) return;
    var t = run.orns[idx]; run.orns[idx] = run.orns[j]; run.orns[j] = t;
  }
  function buyInk(run, i) {
    var k = run.shop.inks[i]; if (!k || k.sold) return { error: "Sold out" };
    if (run.inks.length >= 2) return { error: "Ink slots full: use one first" };
    if (run.coins < k.price) return { error: "Not enough Quoins" };
    run.coins -= k.price; k.sold = true; run.inks.push(k.id); return { ok: true };
  }
  function buyCrateTile(run, i) {
    var c = run.shop.crate; if (!c || c.sold) return { error: "Sold out" };
    if (run.coins < c.price) return { error: "Not enough Quoins" };
    var t = c.tiles[i]; run.coins -= c.price; c.sold = true;
    run.bag.push({ id: run.nextId++, ch: t.ch, up: t.up }); return { ok: true };
  }
  function buyForm(run, i) {
    var f = run.shop.forms[i]; if (!f || f.sold) return { error: "Sold out" };
    if (run.coins < f.price) return { error: "Not enough Quoins" };
    run.coins -= f.price; f.sold = true; run.forms[f.id]++; return { ok: true };
  }
  function burnTile(run, id) {
    if (run.shop.burnsLeft <= 0) return { error: "No burns left in this shop" };
    if (run.coins < 1) return { error: "Not enough Quoins" };
    if (run.bag.length <= 20) return { error: "Your bag can't go below 20 tiles" };
    run.coins -= 1; run.shop.burnsLeft--;
    run.bag = run.bag.filter(function (t) { return t.id !== id; }); return { ok: true };
  }

  // ---------- Inks in play ----------
  function useInk(run, slot) {
    var id = run.inks[slot]; if (!id || run.phase !== "play") return { error: "Can't use that now" };
    var rackTiles = run.rack.map(function (rid) { return tile(run, rid); });
    var byVal = rackTiles.slice().sort(function (a, b) { return VAL[b.ch] - VAL[a.ch]; });
    var msg = "";
    if (id === "goldleaf") { var g = byVal.filter(function (t) { return t.up !== "gild"; }).slice(0, 2); g.forEach(function (t) { t.up = "gild"; }); msg = "Gilded " + g.map(function (t) { return t.ch; }).join(" & "); }
    else if (id === "wild") { var w = byVal.filter(function (t) { return t.ch !== "?"; }).pop(); if (!w) return { error: "No tile to change" }; msg = w.ch + " became a Wild"; w.ch = "?"; w.up = "wild"; }
    else if (id === "fresh") { run.page.presses++; msg = "+1 Press"; }
    else if (id === "reshuffle") { run.page.resets += 2; msg = "+2 Resets"; }
    else if (id === "formink") {
      var use = run.formUse || {}, best = "double", bn = -1;
      FORMS.forEach(function (f) { if ((use[f.id] || 0) > bn) { bn = use[f.id] || 0; best = f.id; } });
      run.forms[best]++; msg = formById(best).name + " is now Lv" + run.forms[best];
    }
    else if (id === "twin") { var tw = byVal.filter(function (t) { return t.up !== "twin" && t.ch !== "?"; })[0]; if (!tw) return { error: "No tile to change" }; tw.up = "twin"; msg = tw.ch + " is now a Twin"; }
    run.inks.splice(slot, 1);
    return { ok: true, msg: msg };
  }

  var api = {
    VAL: VAL, FORMS: FORMS, ORNAMENTS: ORNAMENTS, INKS: INKS, EDITORS: EDITORS, RARITY: RARITY, ORN_PRICE: ORN_PRICE, PAGE_NAMES: PAGE_NAMES,
    newRun: newRun, startPage: startPage, nextPage: nextPage, goEndless: goEndless, target: target,
    tile: tile, spell: spell, validWord: validWord, score: score, press: press, reset: reset, useInk: useInk,
    rerollShop: rerollShop, rerollCost: rerollCost, buyOrn: buyOrn, sellOrn: sellOrn, moveOrn: moveOrn, buyInk: buyInk,
    buyCrateTile: buyCrateTile, buyForm: buyForm, burnTile: burnTile,
    ornById: ornById, inkById: inkById, edById: edById, formById: formById, rackSize: rackSize, hash: hash
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WS = api;
})(this);
