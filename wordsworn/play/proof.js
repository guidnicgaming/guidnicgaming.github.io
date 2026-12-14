/* Wordsworn · Daily Proof — puzzle core (no DOM). Guidnic LLC. */
(function (root) {
  "use strict";
  var SIZE = 6;
  var EPOCH = Date.UTC(2026, 11, 14); // puzzle #1 = 14 Dec 2026

  // [answer, theme]
  var ANSWERS = [["SPATULA","KITCHEN"],["SKILLET","KITCHEN"],["TOASTER","KITCHEN"],["KETTLE","KITCHEN"],["BLENDER","KITCHEN"],["THUNDER","WEATHER"],["DRIZZLE","WEATHER"],["BREEZE","WEATHER"],["TORNADO","WEATHER"],["RAINBOW","WEATHER"],["DOLPHIN","OCEAN"],["LOBSTER","OCEAN"],["SEAWEED","OCEAN"],["OYSTER","OCEAN"],["ANCHOVY","OCEAN"],["BLOSSOM","GARDEN"],["COMPOST","GARDEN"],["TROWEL","GARDEN"],["SPROUT","GARDEN"],["ORCHARD","GARDEN"],["GUITAR","MUSIC"],["VIOLIN","MUSIC"],["TRUMPET","MUSIC"],["MELODY","MUSIC"],["CHORUS","MUSIC"],["PIANIST","MUSIC"],["PLANET","SPACE"],["GALAXY","SPACE"],["ROCKET","SPACE"],["METEOR","SPACE"],["ECLIPSE","SPACE"],["MUFFIN","BAKERY"],["PRETZEL","BAKERY"],["CRUMPET","BAKERY"],["BISCUIT","BAKERY"],["PASTRY","BAKERY"],["LANTERN","CAMPING"],["HIKING","CAMPING"],["COMPASS","CAMPING"],["CANTEEN","CAMPING"],["SOCCER","SPORTS"],["HOCKEY","SPORTS"],["TENNIS","SPORTS"],["CRICKET","SPORTS"],["BOWLING","SPORTS"],["ARCHERY","SPORTS"],["GIRAFFE","ANIMALS"],["PENGUIN","ANIMALS"],["BUFFALO","ANIMALS"],["HAMSTER","ANIMALS"],["BADGER","ANIMALS"],["OSTRICH","ANIMALS"],["LEOPARD","ANIMALS"],["PANTHER","ANIMALS"],["LUGGAGE","TRAVEL"],["AIRPORT","TRAVEL"],["JOURNEY","TRAVEL"],["TICKET","TRAVEL"],["VOYAGE","TRAVEL"],["SNOWMAN","WINTER"],["MITTENS","WINTER"],["ICICLE","WINTER"],["FROSTY","WINTER"],["BANANA","FRUIT"],["CHERRY","FRUIT"],["APRICOT","FRUIT"],["ORANGE","FRUIT"],["COCONUT","FRUIT"],["AVOCADO","FRUIT"],["JESTER","CASTLE"],["DRAGON","CASTLE"],["TURRET","CASTLE"],["DUNGEON","CASTLE"],["PRINCE","CASTLE"],["THRONE","CASTLE"],["CHAPTER","BOOKS"],["LIBRARY","BOOKS"],["AUTHOR","BOOKS"],["POETRY","BOOKS"],["FICTION","BOOKS"],["PENCIL","SCHOOL"],["TEACHER","SCHOOL"],["LESSON","SCHOOL"],["ERASER","SCHOOL"],["RECESS","SCHOOL"],["STAPLER","OFFICE"],["FOLDER","OFFICE"],["PRINTER","OFFICE"],["MEETING","OFFICE"],["CARPET","HOME"],["WINDOW","HOME"],["CHIMNEY","HOME"],["PILLOW","HOME"],["BLANKET","HOME"],["CUSHION","HOME"],["JACKET","CLOTHES"],["SWEATER","CLOTHES"],["SNEAKER","CLOTHES"],["BUTTON","CLOTHES"],["POCKET","CLOTHES"],["HAMMER","TOOLS"],["WRENCH","TOOLS"],["CHISEL","TOOLS"],["PLIERS","TOOLS"],["LADDER","TOOLS"],["PURPLE","COLORS"],["SCARLET","COLORS"],["MAGENTA","COLORS"],["CRIMSON","COLORS"],["YELLOW","COLORS"],["PARROT","BIRDS"],["PELICAN","BIRDS"],["SPARROW","BIRDS"],["FALCON","BIRDS"],["CANARY","BIRDS"],["TOUCAN","BIRDS"],["BEETLE","INSECTS"],["HORNET","INSECTS"],["LADYBUG","INSECTS"],["FIREFLY","INSECTS"],["TRACTOR","FARM"],["CHICKEN","FARM"],["ROOSTER","FARM"],["HARVEST","FARM"],["PIGLET","FARM"],["COOKIES","DESSERT"],["PUDDING","DESSERT"],["SUNDAE","DESSERT"],["CUSTARD","DESSERT"],["CARAMEL","DESSERT"],["COFFEE","DRINKS"],["PRESENT","HOLIDAY"],["TINSEL","HOLIDAY"],["PARADE","HOLIDAY"],["CANDLE","HOLIDAY"],["KNUCKLE","BODY"],["EYEBROW","BODY"],["STOMACH","BODY"],["THUMBS","BODY"],["DOCTOR","JOBS"],["FARMER","JOBS"],["PLUMBER","JOBS"],["DENTIST","JOBS"],["BARBER","JOBS"],["JUGGLER","CIRCUS"],["ACROBAT","CIRCUS"],["CLOWNS","CIRCUS"],["CAPTAIN","PIRATE"],["CUTLASS","PIRATE"],["PLUNDER","PIRATE"],["SCOOTER","VEHICLES"],["BICYCLE","VEHICLES"],["TRAILER","VEHICLES"],["SUBWAY","VEHICLES"],["PUZZLE","GAMES"],["DOMINO","GAMES"],["WALLET","MONEY"],["SAVINGS","MONEY"],["BUDGET","MONEY"],["MINUTE","TIME"],["SECOND","TIME"],["MORNING","TIME"],["SUNSET","TIME"],["FOREST","NATURE"],["MEADOW","NATURE"],["CANYON","NATURE"],["VALLEY","NATURE"],["GLACIER","NATURE"],["VOLCANO","NATURE"],["NEEDLE","CRAFTS"],["THREAD","CRAFTS"],["STENCIL","CRAFTS"]];

  // English-ish letter weights for the filler tiles (no Q, light J/X/Z).
  var WEIGHTS = {
    E: 12, A: 9, I: 8, O: 8, T: 8, N: 7, R: 7, S: 7, L: 5, D: 4, U: 4, C: 4,
    H: 3, M: 3, P: 3, G: 3, B: 2, Y: 2, F: 2, K: 1.5, W: 1.5, V: 1, J: 0.3, X: 0.3, Z: 0.3
  };
  var BAG = [];
  Object.keys(WEIGHTS).forEach(function (k) {
    for (var i = 0; i < WEIGHTS[k] * 10; i++) BAG.push(k);
  });

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function neighbours(i) {
    var r = Math.floor(i / SIZE), c = i % SIZE, out = [];
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      var nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) out.push(nr * SIZE + nc);
    }
    return out;
  }
  function adjacent(a, b) {
    var ra = Math.floor(a / SIZE), ca = a % SIZE, rb = Math.floor(b / SIZE), cb = b % SIZE;
    return a !== b && Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1;
  }

  function Dictionary(text) {
    var words = new Set(), prefixes = new Set();
    text.split("\n").forEach(function (w) {
      w = w.trim().toUpperCase();
      if (w.length < 3) return;
      words.add(w);
      for (var i = 1; i < w.length; i++) prefixes.add(w.slice(0, i));
    });
    ANSWERS.forEach(function (a) {
      words.add(a[0]);
      for (var i = 1; i < a[0].length; i++) prefixes.add(a[0].slice(0, i));
    });
    this.has = function (w) { return words.has(w); };
    this.isPrefix = function (p) { return prefixes.has(p); };
    this.size = words.size;
  }

  function randomPath(rng, len) {
    for (var attempt = 0; attempt < 500; attempt++) {
      var start = Math.floor(rng() * SIZE * SIZE), path = [start], used = {};
      used[start] = 1;
      while (path.length < len) {
        var opts = neighbours(path[path.length - 1]).filter(function (n) { return !used[n]; });
        if (!opts.length) break;
        var n = opts[Math.floor(rng() * opts.length)];
        used[n] = 1; path.push(n);
      }
      if (path.length === len) return path;
    }
    return null;
  }

  // Every dictionary word (3–10 letters) traceable on the grid.
  function findWords(grid, dict) {
    var found = new Set();
    function dfs(i, word, seen) {
      word += grid[i];
      if (!dict.isPrefix(word) && !dict.has(word)) return;
      if (word.length >= 3 && dict.has(word)) found.add(word);
      if (word.length >= 10) return;
      seen[i] = 1;
      neighbours(i).forEach(function (n) { if (!seen[n]) dfs(n, word, seen); });
      seen[i] = 0;
    }
    for (var i = 0; i < SIZE * SIZE; i++) dfs(i, "", {});
    return found;
  }

  // Words that must never be traceable on a grid (family-friendly boards).
  var BLOCK = ["FUCK", "FUK", "SHIT", "CUNT", "COCK", "DICK", "PISS", "SLUT", "TWAT", "FAG", "TIT", "CUM", "RAPE",
    "PORN", "NAZI", "NIG", "KKK", "WANK", "SEX", "BOOB", "DYKE", "HOMO", "JIZZ", "SPIC", "KIKE", "GOOK", "COON",
    "PUSSY", "BITCH", "WHORE", "PENIS", "ANAL", "ANUS", "PUTA", "TURD"];
  function traceable(grid, word) {
    function dfs(i, k, seen) {
      if (grid[i] !== word[k]) return false;
      if (k === word.length - 1) return true;
      seen[i] = 1;
      var ok = neighbours(i).some(function (n) { return !seen[n] && dfs(n, k + 1, seen); });
      seen[i] = 0;
      return ok;
    }
    for (var i = 0; i < SIZE * SIZE; i++) if (dfs(i, 0, {})) return true;
    return false;
  }
  function clean(grid) { return !BLOCK.some(function (w) { return traceable(grid, w); }); }

  function build(seedStr, answer, theme, dict) {
    var rng = mulberry32(hash(seedStr));
    var best = null;
    for (var attempt = 0; attempt < 40; attempt++) {
      var path = randomPath(rng, answer.length);
      var grid = [];
      for (var i = 0; i < SIZE * SIZE; i++) grid.push(BAG[Math.floor(rng() * BAG.length)]);
      path.forEach(function (cell, k) { grid[cell] = answer[k]; });
      var words = dict ? findWords(grid, dict) : new Set();
      var score = clean(grid) ? words.size : -1;
      if (!best || score > best.score) best = { grid: grid, path: path, words: words, score: score };
      if (score >= 90) break;
    }
    return {
      answer: answer, theme: theme, grid: best.grid, path: best.path,
      words: Array.from(best.words), seed: seedStr
    };
  }

  function dayNumber(date) {
    var d = date || new Date();
    var utc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    return Math.floor((utc - EPOCH) / 864e5) + 1;
  }

  // A fixed shuffle of the answer list so themes don't arrive in order.
  var ORDER = (function () {
    var rng = mulberry32(hash("tilewright-order-v1")), idx = ANSWERS.map(function (_, i) { return i; });
    for (var i = idx.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    return idx;
  })();

  function daily(n, dict) {
    var a = ANSWERS[ORDER[((n - 1) % ANSWERS.length + ANSWERS.length) % ANSWERS.length]];
    return build("daily-" + n, a[0], a[1], dict);
  }
  function practice(seed, dict) {
    var rng = mulberry32(hash("practice-" + seed));
    var a = ANSWERS[Math.floor(rng() * ANSWERS.length)];
    return build("practice-" + seed, a[0], a[1], dict);
  }

  // Feedback for one traced path: 2 = on the secret path, 1 = touching it, 0 = clear.
  function judge(trace, puzzle) {
    var onPath = {}, near = {};
    puzzle.path.forEach(function (c) { onPath[c] = 1; neighbours(c).forEach(function (n) { near[n] = 1; }); });
    return trace.map(function (c) { return onPath[c] ? 2 : near[c] ? 1 : 0; });
  }

  var api = {
    SIZE: SIZE, ANSWERS: ANSWERS, Dictionary: Dictionary, daily: daily, practice: practice,
    dayNumber: dayNumber, judge: judge, clean: clean, adjacent: adjacent, neighbours: neighbours, findWords: findWords
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Proof = api;
})(this);
