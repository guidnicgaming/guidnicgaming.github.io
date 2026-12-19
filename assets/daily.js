/* /daily/ : reads today's results that the web games save in this browser, works out the
 * streak and builds the share text. Nothing is sent anywhere. Games save stars under
 * "daily-YYYY-MM-DD" (the player's own date), so puzzles change at local midnight. */
(function () {
  var GAMES = [
    ["gate-slide", "Gate Slide", "gateslide_web_demo_v1"],
    ["cubed-loose-ends", "Cubed", "cubed_web_demo_v1"],
    ["tide-deck", "Tide Deck", "tidedeck_web_demo_v1"],
    ["kingsmoor", "Kingsmoor", "kingsmoor_web_demo_v1"]
  ];
  function key(d) { return "daily-" + d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function stars(store, k) {
    try { return Math.max(0, Math.min(3, Number(((JSON.parse(localStorage.getItem(store)) || {}).stars || {})[k]) || 0)); } catch (e) { return 0; }
  }
  function playedOn(d) { var k = key(d); return GAMES.some(function (g) { return stars(g[2], k) > 0; }); }
  function streak(today) {
    var d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12), n = 0;
    if (!playedOn(d)) d.setDate(d.getDate() - 1); // today still open: yesterday's streak stands
    while (playedOn(d)) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function $(id) { return document.getElementById(id); }
  var shown = "", text = "";

  function render() {
    var now = new Date(), k = key(now), total = 0, done = 0, lines = [];
    shown = k;
    $("dailyDate").textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    GAMES.forEach(function (g) {
      var s = stars(g[2], k), card = document.querySelector('[data-daily="' + g[0] + '"]');
      total += s; if (s) done++;
      card.classList.toggle("done", s > 0);
      var out = card.querySelector(".daily-stars");
      out.textContent = s ? "★★★".slice(0, s) + "☆☆☆".slice(s) : "Not played yet";
      if (s) out.setAttribute("aria-label", s + " of 3 stars"); else out.removeAttribute("aria-label");
      card.querySelector(".btn-sm").textContent = s === 3 ? "Play again" : s ? "Improve it" : "▶ Play";
      lines.push((s ? "⭐".repeat(s) : "▫️") + " " + g[1]);
    });
    var n = streak(now);
    $("dailyDone").textContent = done + " of 4";
    $("dailyTotal").textContent = total + " of 12";
    $("dailyStreak").textContent = n === 1 ? "1 day" : n + " days";
    $("dailyShare").disabled = !done;
    $("dailyMsg").textContent = done === 4 ? "All four done. See you tomorrow!" : done ? "" : "Clear one puzzle to start or keep your streak.";
    text = "Guidnic Daily Four · " + now.toLocaleDateString("en-US", { month: "short", day: "numeric" }) +
      "\n" + lines.join("\n") + "\n" + total + "/12 stars" + (n > 1 ? " · " + n + "-day streak" : "") + "\nhttps://guidnic.com/daily/";
  }

  function tick() {
    var now = new Date();
    if (key(now) !== shown) render();
    var left = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;
    var h = Math.floor(left / 36e5), m = Math.floor(left % 36e5 / 6e4);
    $("dailyNext").textContent = h + "h " + m + "m";
  }

  $("dailyShare").addEventListener("click", function () {
    var touch = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    if (touch && navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    var copy = navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject();
    copy.then(function () { $("dailyMsg").textContent = "Copied. Paste it anywhere."; }, function () {
      $("dailyMsg").textContent = "Copying is blocked in this browser. Here's your result:";
      var t = $("dailyText"); t.value = text; t.hidden = false; t.select();
    });
  });
  window.addEventListener("pageshow", render);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { render(); tick(); } });
  render(); tick(); setInterval(tick, 20000);
})();
