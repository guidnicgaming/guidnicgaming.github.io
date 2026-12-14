/* Wordsworn · Run mode UI. Guidnic LLC. Needs run-engine.js (window.WS) and a dictionary (window.wsDict). */
(function () {
  "use strict";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  var RCOL = ["#c9973a", "#4f8a5b", "#2f6fd0", "#e35d3f"];
  var R = { run: null, sel: [], wild: {}, busy: false, dict: null };
  var view = null;
  // Quoins: the in-game currency (a quoin is the wedge that locks type in a printer's frame). Not real money.
  function Q(n) { return '<i class="qn" aria-hidden="true"></i>' + n + '<span class="sr"> Quoins</span>'; }
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function save() { if (R.run) LS.set("ws-run", R.run); }
  function dayN() { return window.Proof ? window.Proof.dayNumber() : 0; }

  // ---------------- sound (synthesised, no files) ----------------
  var AC = null, muted = LS.get("ws-mute", false);
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === "suspended") AC.resume(); return AC; }
  function clack(pitch, vol) {
    if (muted) return; var a = ac(); if (!a) return;
    var len = 0.06, buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
    var src = a.createBufferSource(); src.buffer = buf;
    var f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = pitch || 1800; f.Q.value = 4;
    var g = a.createGain(); g.gain.value = vol || 0.5;
    src.connect(f); f.connect(g); g.connect(a.destination); src.start();
  }
  function tone(freq, dur, type, vol, when) {
    if (muted) return; var a = ac(); if (!a) return;
    var t = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || "triangle"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  var SFX = {
    pick: function () { clack(2200, 0.35); },
    drop: function () { clack(1400, 0.3); },
    step: function (n) { tone(330 * Math.pow(1.06, Math.min(n, 30)), 0.09, "triangle", 0.12); clack(2600, 0.15); },
    big: function () { tone(523, 0.18, "triangle", 0.2); tone(659, 0.18, "triangle", 0.2, 0.08); tone(784, 0.3, "triangle", 0.22, 0.16); },
    coin: function () { tone(988, 0.08, "square", 0.06); tone(1319, 0.16, "square", 0.06, 0.07); },
    bad: function () { tone(150, 0.25, "sawtooth", 0.08); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.35, "triangle", 0.2, i * 0.1); }); },
    lose: function () { [392, 330, 262].forEach(function (f, i) { tone(f, 0.4, "sine", 0.18, i * 0.18); }); }
  };
  function buzz(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }

  // ---------------- helpers ----------------
  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("show"); }, 1700); }
  function popAt(el, text, cls) {
    if (!el) return; var r = el.getBoundingClientRect(), p = document.createElement("span");
    p.className = "pop " + (cls || ""); p.textContent = text;
    p.style.left = (r.left + r.width / 2) + "px"; p.style.top = (r.top + window.scrollY - 4) + "px";
    document.body.appendChild(p); setTimeout(function () { p.remove(); }, 1000);
  }
  function tileHTML(t, opts) {
    opts = opts || {};
    var ch = t.ch === "?" ? (R.wild[t.id] || "?") : t.ch;
    var face = opts.hidden ? "" : ch;
    var val = t.ch === "?" ? 0 : WS.VAL[t.ch];
    var cls = "rtile" + (t.up ? " up-" + t.up : "") + (opts.hidden ? " back" : "") + (opts.cls ? " " + opts.cls : "");
    var badge = t.up === "ink" ? '<i class="bd">×1.5</i>' : t.up === "twin" ? '<i class="bd">×2</i>' : t.up === "gild" ? '<i class="bd">+5</i>' : "";
    return '<button class="' + cls + '" data-id="' + t.id + '" aria-label="' + (opts.hidden ? "Hidden tile" : ch + ", " + val + " points") + '">' +
      face + (opts.hidden ? "" : '<sub>' + (t.ch === "?" ? "★" : val) + "</sub>") + badge + "</button>";
  }
  function ornHTML(id, idx, extra) {
    if (!id) return '<div class="orn empty" aria-hidden="true"></div>';
    var o = WS.ornById(id);
    return '<button class="orn" data-orn="' + idx + '" style="--rc:' + RCOL[o.r] + '" aria-label="' + esc(o.name + ": " + o.desc) + '">' +
      '<span>' + esc(o.glyph) + "</span>" + (extra || "") + "</button>";
  }
  function inkHTML(id, idx) {
    if (!id) return '<div class="ink empty" aria-hidden="true"></div>';
    var k = WS.inkById(id);
    return '<button class="ink" data-ink="' + idx + '" style="--ic:' + k.color + '" aria-label="' + esc(k.name + ": " + k.desc) + '"><span></span></button>';
  }

  // ---------------- bottom sheet ----------------
  function sheet(html, bind) {
    var o = $("#sheet"); o.querySelector(".card").innerHTML = '<button class="close" data-close aria-label="Close">✕</button>' + html;
    o.classList.add("open"); if (bind) bind(o);
  }
  function closeSheet() { $("#sheet").classList.remove("open"); }

  // ---------------- main render ----------------
  function render() {
    view = $("#runView"); if (!view) return;
    var run = R.run;
    if (!run) return renderStart();
    if (run.phase === "play") return renderPlay();
    if (run.phase === "shop") return renderShop();
    return renderEnd();
  }

  function records() { return LS.get("ws-run-records", { runs: 0, wins: 0, bestPages: 0, bestWord: "", bestScore: 0 }); }

  function renderStart() {
    var rec = records(), dn = dayN(), dr = LS.get("ws-drun-" + dn, null);
    view.innerHTML =
      '<div class="start">' +
      '<div class="start-orns"><span class="orn deco" style="--rc:#c9973a"><span>A</span></span><span class="orn deco" style="--rc:#4f8a5b"><span>!</span></span><span class="orn deco" style="--rc:#e35d3f"><span>φ</span></span></div>' +
      '<h2>Spell. Stack. Survive.</h2>' +
      '<p>Draw wooden type from <b>your own bag</b>, spell words, and stack brass <b>Ornaments</b> that bend the scoring rules. Beat 12 pages, and the Editors on every Deadline.</p>' +
      '<div class="start-btns"><button class="btn primary big" id="rsNew">New Run</button>' +
      '<button class="btn brass big" id="rsDaily">Today\'s Run #' + dn + (dr ? " ✓" : "") + '</button>' +
      '<button class="btn" id="rsHelp">How a Run works</button></div>' +
      '<div class="records"><div><b>' + rec.runs + '</b><span>Runs</span></div><div><b>' + rec.wins + '</b><span>Wins</span></div>' +
      '<div><b>' + rec.bestPages + '</b><span>Best pages</span></div><div><b>' + (rec.bestWord || "—") + '</b><span>Best word' + (rec.bestScore ? " · " + fmt(rec.bestScore) : "") + '</span></div></div>' +
      (dr ? '<p class="small">Today\'s Run: you cleared ' + dr.pages + ' pages. Replays don\'t count toward today\'s result.</p>' : "") +
      "</div>";
    $("#rsNew").onclick = function () { begin("run-" + Date.now() + "-" + Math.floor(Math.random() * 1e6), null); };
    $("#rsDaily").onclick = function () { begin("drun-" + dn, dn); };
    $("#rsHelp").onclick = showHelp;
  }
  function begin(seed, daily) {
    ac(); SFX.big();
    R.run = WS.newRun(seed, daily); R.sel = []; R.wild = {};
    save(); render(); window.scrollTo({ top: 0 });
    if (!LS.get("ws-seen-runhelp", false)) { LS.set("ws-seen-runhelp", true); showHelp(); }
  }

  // ---------------- play ----------------
  function hud(run) {
    var p = run.page, ed = p.editor ? WS.edById(p.editor) : null;
    var pct = Math.min(100, p.score / p.target * 100);
    var dots = ""; for (var i = 0; i < p.presses; i++) dots += '<i class="pd"></i>';
    return '<div class="hud">' +
      '<div class="hud-top"><div><div class="hud-pg">Chapter ' + (run.ch + 1) + ' · ' + WS.PAGE_NAMES[run.pg] + (run.daily ? ' · <span class="dr">Today\'s Run</span>' : "") + '</div>' +
      (ed ? '<div class="hud-ed">' + esc(ed.name) + ': ' + esc(ed.desc) + '</div>' : '') + '</div>' +
      '<div class="hud-right"><button class="icon-btn sm" id="rMute" aria-label="' + (muted ? "Sound on" : "Sound off") + '">' + (muted ? "🔇" : "🔊") + '</button><div class="coins" title="Quoins: in-game currency">' + Q(run.coins) + '</div></div></div>' +
      '<div class="hud-score"><div class="hs-num"><b id="rScore">' + fmt(p.score) + '</b><span>/ ' + fmt(p.target) + '</span></div>' +
      '<div class="bar-wrap"><div class="bar-fill" id="rBar" style="width:' + pct + '%"></div></div></div>' +
      '<div class="hud-meta"><span>Presses <span class="pdots">' + dots + '</span></span><span>Resets <b>' + p.resets + '</b></span>' +
      '<button class="link-btn" id="rBag">Bag ' + run.draw.length + ' · Forms</button></div>' +
      "</div>";
  }
  function rails(run, shop) {
    var o = ""; for (var i = 0; i < 5; i++) o += ornHTML(run.orns[i], i);
    var k = ""; for (var j = 0; j < 2; j++) k += inkHTML(run.inks[j], j);
    return '<div class="rails"><div class="orn-rail" id="rOrns">' + o + '</div><div class="ink-rail">' + k + "</div></div>";
  }

  function renderPlay() {
    var run = R.run, p = run.page;
    R.sel = R.sel.filter(function (id) { return run.rack.indexOf(id) >= 0; });
    var blind = p.editor === "blind";
    var rack = run.rack.filter(function (id) { return R.sel.indexOf(id) < 0; }).map(function (id) {
      var t = WS.tile(run, id); return tileHTML(t, { hidden: blind && !p.revealed[id] });
    }).join("");
    var stick = R.sel.map(function (id) { return tileHTML(WS.tile(run, id), { cls: "in-stick" }); }).join("");
    view.innerHTML = hud(run) + rails(run) +
      '<div class="preview" id="rPrev"></div>' +
      '<div class="stick-rail" id="rStick">' + (stick || '<span class="hint">Tap tiles to set a word</span>') + '</div>' +
      '<div class="rack" id="rRack">' + rack + '</div>' +
      '<div class="controls run-controls"><button class="btn" id="rReset">Reset' + (R.sel.length ? " " + R.sel.length : " all") + '</button>' +
      '<button class="btn" id="rClear">Clear</button><button class="btn primary" id="rPress">Press</button></div>' +
      (p.words.length ? '<div class="played">' + p.words.map(function (w) { return '<span><b>' + w.w + '</b> ' + fmt(w.s) + "</span>"; }).join("") + "</div>" : "") +
      '<div class="run-foot"><button class="link-btn" id="rAbandon">Abandon run</button></div>';
    bindPlay();
    updatePreview();
  }
  function updatePreview() {
    var run = R.run, el = $("#rPrev"); if (!el) return;
    var btn = $("#rPress");
    if (!R.sel.length) {
      el.innerHTML = '<div class="plates"><div class="plate chips"><small>INK</small><b>0</b></div><span class="x">×</span><div class="plate mult"><small>MULT</small><b>0</b></div></div><div class="pv-word muted">Spell a word of 3+ letters</div>';
      if (btn) btn.disabled = true; return;
    }
    var res = WS.score(run, R.sel, R.wild);
    var word = res.word, hasWild = word.indexOf("?") >= 0;
    var ok = !hasWild && R.sel.length >= 3 && WS.validWord(run, word, R.dict);
    var forms = res.forms.map(function (f) { return '<span class="fchip">' + WS.formById(f).name + "</span>"; }).join("");
    el.innerHTML = '<div class="plates"><div class="plate chips"><small>INK</small><b id="pvC">' + fmt(res.chips) + '</b></div><span class="x">×</span>' +
      '<div class="plate mult"><small>MULT</small><b id="pvM">' + (Math.round(res.mult * 10) / 10) + '</b></div>' +
      '<div class="pv-total" id="pvT">' + (ok ? "= " + fmt(res.total) : "") + "</div></div>" +
      '<div class="pv-word ' + (ok ? "ok" : "muted") + '">' + (hasWild ? "Tap the ★ tile to choose its letter" : R.sel.length < 3 ? "Keep going…" : ok ? "✓ " + word : word + " isn't in the type case") + "</div>" +
      (forms ? '<div class="pv-forms" id="pvF">' + forms + "</div>" : '<div class="pv-forms" id="pvF"></div>');
    if (btn) btn.disabled = !ok;
  }
  function bindPlay() {
    var run = R.run;
    $("#rRack").onclick = function (e) {
      var b = e.target.closest(".rtile"); if (!b || R.busy) return;
      var id = +b.dataset.id; R.sel.push(id); run.page.revealed[id] = 1; SFX.pick(); buzz(5);
      var t = WS.tile(run, id);
      if (t.ch === "?") { renderPlay(); save(); return pickWild(id); }
      renderPlay(); save();
    };
    $("#rStick").onclick = function (e) {
      var b = e.target.closest(".rtile"); if (!b || R.busy) return;
      var id = +b.dataset.id, t = WS.tile(run, id);
      if (t.ch === "?" && !R.wild[id]) return pickWild(id);
      R.sel.splice(R.sel.indexOf(id), 1); SFX.drop(); renderPlay();
    };
    $("#rClear").onclick = function () { if (R.busy) return; R.sel = []; SFX.drop(); renderPlay(); };
    $("#rPress").onclick = doPress;
    $("#rReset").onclick = function () {
      if (R.busy) return;
      var r = WS.reset(run, R.sel.slice()); if (r.error) { toast(r.error); SFX.bad(); return; }
      R.sel = []; SFX.drop(); setTimeout(SFX.pick, 90); save(); renderPlay();
      document.querySelectorAll("#rRack .rtile").forEach(function (el, i) { el.style.animationDelay = (i * 30) + "ms"; el.classList.add("deal"); });
    };
    $("#rBag").onclick = showBag;
    $("#rMute").onclick = function () { muted = !muted; LS.set("ws-mute", muted); renderPlay(); if (!muted) SFX.pick(); };
    $("#rAbandon").onclick = function () {
      sheet('<h2>Abandon this run?</h2><p>Your run ends here and counts as finished.</p><div class="row-btns"><button class="btn" data-close>Keep playing</button><button class="btn primary" id="shAb">Abandon</button></div>', function () {
        $("#shAb").onclick = function () { closeSheet(); R.run.phase = "over"; finishRun(); };
      });
    };
    bindRails(false);
  }
  function bindRails(inShop) {
    var run = R.run;
    $("#rOrns").onclick = function (e) {
      var b = e.target.closest(".orn"); if (!b || b.classList.contains("empty")) return;
      var idx = +b.dataset.orn, o = WS.ornById(run.orns[idx]);
      var acts = inShop ? '<div class="row-btns"><button class="btn" id="oL">◀ Move</button><button class="btn" id="oR">Move ▶</button><button class="btn primary" id="oSell">Sell ' + Q(Math.floor(WS.ORN_PRICE[o.r] / 2)) + "</button></div>" :
        '<p class="small">Ornaments fire left to right. You can reorder or sell them in the Print Shop.</p>';
      sheet(ornCard(o) + acts, function () {
        if (!inShop) return;
        $("#oL").onclick = function () { WS.moveOrn(run, idx, -1); save(); closeSheet(); render(); };
        $("#oR").onclick = function () { WS.moveOrn(run, idx, 1); save(); closeSheet(); render(); };
        $("#oSell").onclick = function () { var r = WS.sellOrn(run, idx); SFX.coin(); toast("Sold for " + r.coins + " Quoins"); save(); closeSheet(); render(); };
      });
    };
    document.querySelectorAll(".ink-rail .ink:not(.empty)").forEach(function (b) {
      b.onclick = function () {
        var slot = +b.dataset.ink, k = WS.inkById(run.inks[slot]);
        sheet('<div class="item-head"><span class="ink big" style="--ic:' + k.color + '"><span></span></span><div><h2>' + esc(k.name) + '</h2><div class="sub">One-use Ink</div></div></div><p>' + esc(k.desc) + "</p>" +
          (inShop ? '<p class="small">Use Inks during a page.</p>' : '<div class="row-btns"><button class="btn primary" id="inkUse">Use it</button></div>'), function () {
          if (inShop) return;
          $("#inkUse").onclick = function () {
            var r = WS.useInk(run, slot); closeSheet();
            if (r.error) { toast(r.error); SFX.bad(); return; }
            toast(r.msg); SFX.big(); save(); renderPlay();
          };
        });
      };
    });
  }
  function ornCard(o) {
    return '<div class="item-head"><span class="orn big" style="--rc:' + RCOL[o.r] + '"><span>' + esc(o.glyph) + '</span></span><div><h2>' + esc(o.name) + '</h2><div class="sub" style="color:' + RCOL[o.r] + '">' + WS.RARITY[o.r] + ' Ornament</div></div></div><p>' + esc(o.desc) + "</p>";
  }
  function pickWild(id) {
    var keys = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(function (c) { return '<button class="kbtn" data-k="' + c + '">' + c + "</button>"; }).join("");
    sheet('<h2>Choose a letter</h2><div class="sub">Your Wild tile can be any letter (worth 0 Ink).</div><div class="kgrid">' + keys + "</div>", function (o) {
      o.querySelector(".kgrid").onclick = function (e) {
        var b = e.target.closest(".kbtn"); if (!b) return;
        R.wild[id] = b.dataset.k; closeSheet(); SFX.pick(); renderPlay();
      };
    });
  }

  async function doPress() {
    var run = R.run; if (R.busy) return;
    var ids = R.sel.slice(), stickEls = Array.prototype.slice.call(document.querySelectorAll("#rStick .rtile"));
    var res = WS.press(run, ids, R.wild, R.dict);
    if (res.error) { toast(res.error); SFX.bad(); var s = $("#rStick"); s.classList.remove("shake"); void s.offsetWidth; s.classList.add("shake"); return; }
    R.busy = true; save();
    document.querySelectorAll(".run-controls .btn").forEach(function (b) { b.disabled = true; });
    // animate the breakdown
    var cEl = $("#pvC"), mEl = $("#pvM"), tEl = $("#pvT"), fEl = $("#pvF"), orns = document.querySelectorAll("#rOrns .orn");
    var chips = 0, mult = 0, n = 0, dt = Math.max(70, Math.min(150, 1500 / res.steps.length));
    cEl.textContent = "0"; mEl.textContent = "0"; tEl.textContent = ""; fEl.innerHTML = "";
    for (var i = 0; i < res.steps.length; i++) {
      var st = res.steps[i], target = null, label = "";
      if (st.chips) chips += st.chips;
      if (st.mult) mult += st.mult;
      if (st.x != null) mult *= st.x;
      if (st.k === "tile") { target = stickEls[st.i]; label = "+" + st.chips; }
      else if (st.k === "len" || st.k === "form") { target = cEl; label = st.label; fEl.insertAdjacentHTML("beforeend", '<span class="fchip in">' + esc(st.label) + "</span>"); }
      else if (st.k === "orn") { target = orns[st.idx]; label = st.x != null ? "×" + st.x : st.mult ? "+" + st.mult + " Mult" : st.chips ? "+" + st.chips + " Ink" : "+" + st.coins + " Quoins"; if (target) { target.classList.remove("fire"); void target.offsetWidth; target.classList.add("fire"); } }
      else if (st.k === "ink") { target = stickEls[st.i]; label = "×1.5"; }
      else if (st.k === "editor") { target = mEl; label = st.label + " ×" + st.x; }
      cEl.textContent = fmt(chips); mEl.textContent = Math.round(mult * 10) / 10;
      cEl.parentNode.classList.remove("bump"); void cEl.offsetWidth; if (st.chips) cEl.parentNode.classList.add("bump");
      mEl.parentNode.classList.remove("bump"); void mEl.offsetWidth; if (st.mult || st.x != null) mEl.parentNode.classList.add("bump");
      if (target) { if (st.k === "tile") target.classList.add("lit"); popAt(target, label, st.k === "orn" ? "orn-pop" : st.k === "editor" ? "bad-pop" : st.x != null || st.mult ? "mult-pop" : ""); }
      SFX.step(n++); buzz(3);
      await sleep(dt);
    }
    tEl.textContent = "= " + fmt(res.total); tEl.classList.add("stamp"); SFX.big(); buzz(20);
    if (res.total >= 1000) popAt(tEl, res.total >= 10000 ? "WORDSWORN!" : "Magnificent!", "orn-pop");
    if (res.copied) toast("Copy Press added another " + res.copied + " to your bag");
    await sleep(650);
    // count the page score up
    var sEl = $("#rScore"), bar = $("#rBar"), from = run.page.score - res.total, to = run.page.score, t0 = performance.now();
    await new Promise(function (done) {
      function f(now) {
        var k = Math.min(1, (now - t0) / 450), v = from + (to - from) * (1 - Math.pow(1 - k, 3));
        sEl.textContent = fmt(v); bar.style.width = Math.min(100, v / run.page.target * 100) + "%";
        if (k < 1) requestAnimationFrame(f); else done();
      }
      requestAnimationFrame(f);
    });
    R.sel = []; R.wild = {}; R.busy = false;
    if (res.cleared) {
      SFX.win(); buzz(40); save();
      await sleep(350);
      if (run.phase === "won") return finishRun(true);
      render(); toast("Page cleared!");
      return;
    }
    if (res.failed) { SFX.lose(); await sleep(400); return finishRun(false); }
    save(); renderPlay();
    document.querySelectorAll("#rRack .rtile").forEach(function (el, i) { el.style.animationDelay = (i * 30) + "ms"; el.classList.add("deal"); });
  }

  // ---------------- Print Shop ----------------
  function renderShop() {
    var run = R.run, s = run.shop, e = run.lastEarned;
    var nextCh = run.pg === 2 ? run.ch + 1 : run.ch, nextPg = (run.pg + 1) % 3;
    var nextEd = nextPg === 2 ? WS.edById(run.editors[nextCh % run.editors.length]) : null;
    var ornCards = s.orns.map(function (it, i) {
      var o = WS.ornById(it.id);
      return '<div class="sitem' + (it.sold ? " sold" : "") + '">' + '<span class="orn big" style="--rc:' + RCOL[o.r] + '"><span>' + esc(o.glyph) + '</span></span>' +
        '<div class="si-txt"><b>' + esc(o.name) + '</b><small style="color:' + RCOL[o.r] + '">' + WS.RARITY[o.r] + '</small><p>' + esc(o.desc) + '</p></div>' +
        '<button class="btn buy" data-buy="orn" data-i="' + i + '"' + (it.sold ? " disabled" : "") + '>' + (it.sold ? "Sold" : Q(it.price)) + "</button></div>";
    }).join("");
    var inkCards = s.inks.map(function (it, i) {
      var k = WS.inkById(it.id);
      return '<div class="sitem' + (it.sold ? " sold" : "") + '"><span class="ink big" style="--ic:' + k.color + '"><span></span></span>' +
        '<div class="si-txt"><b>' + esc(k.name) + '</b><small>Ink · one use</small><p>' + esc(k.desc) + '</p></div>' +
        '<button class="btn buy" data-buy="ink" data-i="' + i + '"' + (it.sold ? " disabled" : "") + '>' + (it.sold ? "Sold" : Q(it.price)) + "</button></div>";
    }).join("");
    var formCards = s.forms.map(function (it, i) {
      var f = WS.formById(it.id), lv = run.forms[it.id];
      return '<div class="sitem' + (it.sold ? " sold" : "") + '"><span class="formbadge">Lv' + (it.sold ? lv : lv + 1) + '</span>' +
        '<div class="si-txt"><b>' + esc(f.name) + '</b><small>Form level-up</small><p>When a word ' + esc(f.desc) + ': +' + f.chips + ' Ink and +' + f.mult + ' Mult per level</p></div>' +
        '<button class="btn buy" data-buy="form" data-i="' + i + '"' + (it.sold ? " disabled" : "") + '>' + (it.sold ? "Done" : Q(it.price)) + "</button></div>";
    }).join("");
    var crate = s.crate;
    var crateTiles = crate.tiles.map(function (t, i) { return '<button class="crate-pick" data-crate="' + i + '"' + (crate.sold ? " disabled" : "") + ">" + tileHTML({ id: -1 - i, ch: t.ch, up: t.up }) + "</button>"; }).join("");
    view.innerHTML =
      '<div class="shop-head"><div><div class="hud-pg">The Print Shop</div><h2>Chapter ' + (run.ch + 1) + ' · ' + WS.PAGE_NAMES[run.pg] + ' cleared</h2></div><div class="coins big" title="Quoins: in-game currency">' + Q(run.coins) + '</div></div>' +
      (e ? '<div class="earned">Quoins earned: +' + e.base + ' page' + (e.unused ? ' · +' + e.unused + ' unused presses' : '') + (e.interest ? ' · +' + e.interest + ' stash bonus' : '') + (e.penny ? ' · +' + e.penny + ' Quoin Jar' : '') + '</div>' : '') +
      rails(run, true) +
      '<h3 class="sh">Ornaments</h3>' + ornCards +
      '<h3 class="sh">Type Crate <small>pick 1 tile for your bag · ' + Q(crate.price) + '</small></h3><div class="crate">' + crateTiles + (crate.sold ? '<span class="small">Bought</span>' : "") + "</div>" +
      '<h3 class="sh">Inks</h3>' + inkCards +
      '<h3 class="sh">Forms</h3>' + formCards +
      '<div class="shop-foot"><button class="btn" id="sReroll">Reroll ' + Q(WS.rerollCost(run)) + '</button><button class="btn" id="sBag">Bag · Burn tiles</button></div>' +
      '<div class="next-card"><div><small>Next: Chapter ' + (nextCh + 1) + ' · ' + WS.PAGE_NAMES[nextPg] + '</small><b>Target ' + fmt(WS.target(nextCh, nextPg)) + '</b>' +
      (nextEd ? '<div class="hud-ed">' + esc(nextEd.name) + ': ' + esc(nextEd.desc) + "</div>" : "") + '</div><button class="btn primary big" id="sNext">Next page →</button></div>';
    view.onclick = function (ev) {
      var b = ev.target.closest("[data-buy]"); if (b && !b.disabled) {
        var i = +b.dataset.i, r = b.dataset.buy === "orn" ? WS.buyOrn(run, i) : b.dataset.buy === "ink" ? WS.buyInk(run, i) : WS.buyForm(run, i);
        if (r.error) { toast(r.error); SFX.bad(); return; }
        SFX.coin(); buzz(10); save(); renderShop(); return;
      }
      var c = ev.target.closest("[data-crate]"); if (c && !c.disabled) {
        var r2 = WS.buyCrateTile(run, +c.dataset.crate);
        if (r2.error) { toast(r2.error); SFX.bad(); return; }
        SFX.coin(); toast("Added to your bag"); save(); renderShop();
      }
    };
    $("#sReroll").onclick = function () { var r = WS.rerollShop(run, false); if (r.error) { toast(r.error); SFX.bad(); return; } SFX.pick(); save(); renderShop(); };
    $("#sBag").onclick = showBag;
    $("#sNext").onclick = function () { view.onclick = null; WS.nextPage(run); R.sel = []; R.wild = {}; SFX.big(); save(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); };
    bindRails(true);
  }

  // ---------------- bag + forms sheet ----------------
  function showBag() {
    var run = R.run, inShop = run.phase === "shop";
    var inDraw = {}; run.draw.forEach(function (id) { inDraw[id] = 1; });
    var tiles = run.bag.slice().sort(function (a, b) { return a.ch < b.ch ? -1 : a.ch > b.ch ? 1 : 0; });
    var grid = tiles.map(function (t) { return tileHTML(t, { cls: "mini" + (!inShop && !inDraw[t.id] ? " used" : "") }); }).join("");
    var forms = WS.FORMS.map(function (f) { var lv = run.forms[f.id]; return '<tr><td><b>' + f.name + '</b><br><small>' + f.desc + '</small></td><td>Lv' + lv + '</td><td>+' + (f.chips * lv) + ' / +' + (f.mult * lv) + "</td></tr>"; }).join("");
    sheet('<h2>Your bag <small>(' + run.bag.length + ' tiles' + (inShop ? "" : ", " + run.draw.length + " left to draw") + ')</small></h2>' +
      (inShop ? '<div class="sub">Tap a tile to burn it for 1 Quoin (' + run.shop.burnsLeft + ' burns left in this shop). A thinner bag draws your best tiles more often.</div>' : '<div class="sub">Faded tiles have been drawn this page.</div>') +
      '<div class="baggrid" id="bagGrid">' + grid + '</div>' +
      '<h3 class="sh">Word Forms <small>Ink / Mult added</small></h3><table class="ftable">' + forms + "</table>", function () {
      if (!inShop) return;
      $("#bagGrid").onclick = function (e) {
        var b = e.target.closest(".rtile"); if (!b) return;
        var r = WS.burnTile(run, +b.dataset.id);
        if (r.error) { toast(r.error); SFX.bad(); return; }
        SFX.drop(); save(); showBag(); renderShop();
      };
    });
  }

  // ---------------- end of run ----------------
  function finishRun(won) {
    var run = R.run;
    run.phase = won ? "won" : "over";
    var rec = records(), pages = run.stats.pages;
    if (!run.recorded) {
      run.recorded = true;
      rec.runs++; if (won) rec.wins++;
      rec.bestPages = Math.max(rec.bestPages, pages);
      if (run.stats.bestScore > rec.bestScore) { rec.bestScore = run.stats.bestScore; rec.bestWord = run.stats.bestWord; }
      LS.set("ws-run-records", rec);
      if (run.daily && !LS.get("ws-drun-" + run.daily, null)) LS.set("ws-drun-" + run.daily, { pages: pages, best: run.stats.bestScore, word: run.stats.bestWord, won: !!won });
    }
    save(); renderEnd();
  }
  function shareText() {
    var run = R.run, s = run.stats;
    return "Wordsworn " + (run.daily ? "Today's Run #" + run.daily : "Run") + " · " +
      (run.phase === "won" ? "All 12 pages cleared! 🏆" : "Chapter " + (run.ch + 1) + ", " + WS.PAGE_NAMES[run.pg]) +
      "\nBest word: " + (s.bestWord || "—") + " (" + fmt(s.bestScore) + ")\nOrnaments: " + (run.orns.map(function (id) { return WS.ornById(id).glyph; }).join(" ") || "none") +
      "\nguidnic.com/wordsworn/play";
  }
  function renderEnd() {
    var run = R.run, s = run.stats, won = run.phase === "won";
    view.innerHTML = '<div class="end ' + (won ? "won" : "") + '">' +
      '<div class="end-stamp">' + (won ? "EDITION COMPLETE" : "OUT OF PRESSES") + '</div>' +
      '<h2>' + (won ? "You cleared all 12 pages!" : "Your run ended on Chapter " + (run.ch + 1) + " · " + WS.PAGE_NAMES[run.pg]) + '</h2>' +
      (!won ? '<p class="small">' + fmt(run.page.score) + ' of ' + fmt(run.page.target) + ' on the last page.</p>' : '') +
      '<div class="records"><div><b>' + s.pages + '</b><span>Pages</span></div><div><b>' + s.words + '</b><span>Words</span></div>' +
      '<div><b>' + (s.bestWord || "—") + '</b><span>Best word</span></div><div><b>' + fmt(s.bestScore) + '</b><span>Best score</span></div></div>' +
      '<div class="end-orns">' + run.orns.map(function (id, i) { return ornHTML(id, i); }).join("") + '</div>' +
      '<div class="start-btns">' + (won ? '<button class="btn brass big" id="eEndless">Keep going (Endless)</button>' : '') +
      '<button class="btn primary big" id="eShare">Share result</button><button class="btn big" id="eNew">New Run</button></div>' +
      (window.wsMoreGames ? window.wsMoreGames("ws_web_run") : "") + '</div>';
    $("#eShare").onclick = function () {
      var t = shareText();
      if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) navigator.share({ text: t }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast("Copied! Paste it anywhere"); });
    };
    $("#eNew").onclick = function () { R.run = null; LS.del("ws-run"); render(); };
    if ($("#eEndless")) $("#eEndless").onclick = function () { WS.goEndless(run); save(); render(); };
    document.querySelectorAll(".end-orns .orn").forEach(function (b) { b.onclick = function () { sheet(ornCard(WS.ornById(run.orns[+b.dataset.orn]))); }; });
  }

  // ---------------- help ----------------
  function showHelp() {
    sheet('<h2>How a Run works</h2><div class="sub">12 pages: 4 chapters × Draft, Galley and Deadline.</div>' +
      '<ol><li><b>Spell words</b> from the 8 tiles on your rack. Tap tiles to set them, then <b>Press</b>.</li>' +
      '<li>Each word scores <b>(Ink + length bonus) × Mult</b>. Ink is the tiles\' values; longer words add more Ink and Mult.</li>' +
      '<li>Reach the page\'s <b>target</b> within your Presses. Unhappy with your rack? <b>Reset</b> swaps tiles back into the bag.</li>' +
      '<li>Words that fit a <b>Form</b> (Double letters, Vowel Lead, Heavy letters, Rhyme, Seven+, Mirror, Clean Rack) add bonus Ink and Mult.</li>' +
      '<li>Between pages, spend <b>Quoins</b> <i class="qn"></i> (the shop\'s play currency, not real money) in the <b>Print Shop</b>: brass <b>Ornaments</b> (they fire left to right, so order matters), one-use <b>Inks</b>, new tiles for your bag, and Form level-ups. Burn weak tiles to thin your bag.</li>' +
      '<li>Every <b>Deadline</b> has an <b>Editor</b> with a nasty rule. Beat all 12 pages to win, then keep going in Endless.</li></ol>' +
      '<p class="small">Today\'s Run gives everyone the same bag, shop and Editors. Compare with friends!</p>' +
      '<div class="row-btns"><button class="btn primary" data-close>Got it</button></div>');
  }

  // ---------------- boot ----------------
  window.WSRun = {
    show: function () { render(); },
    help: showHelp,
    records: records
  };
  document.addEventListener("click", function (e) { if (e.target.closest("#sheet [data-close]") || e.target.id === "sheet") closeSheet(); });
  function boot() {
    R.dict = window.wsDict;
    var saved = LS.get("ws-run", null);
    if (saved && saved.v === 1 && saved.phase !== "over" && saved.phase !== "won") R.run = saved;
    else if (saved && (saved.phase === "over" || saved.phase === "won")) R.run = saved;
    render();
  }
  if (window.wsDict) boot(); else document.addEventListener("ws-dict", boot, { once: true });
})();
