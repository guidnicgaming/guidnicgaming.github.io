/* "More free games" strip for the web games (/<game>/play/).
 *   <script src="/assets/more-games.js" data-slug="tide-deck" defer></script>
 * Game pages place it with <div data-more-games></div>; play pages get it above the footer.
 * webgame-loader.js adds it to the private builds. The current game is left out.
 * Adding a web game? Add it here and to "Play free now" on the home page.
 */
(function () {
  if (window.__guidnicMoreGames) return;
  window.__guidnicMoreGames = true;
  var GAMES = [
    ["cubed-loose-ends", "Cubed Loose Ends", "3D line puzzle"],
    ["tiktaktwist", "Tik Tak Twist", "Infinite tic tac toe"],
    ["tide-deck", "Tide Deck", "Sea-glass solitaire"],
    ["gate-slide", "Gate Slide", "Sliding block puzzle"],
    ["kingsmoor", "Kingsmoor", "Checkers & chess quests"],
    ["brass-bookmark", "Brass Bookmark", "Cozy Sudoku"]
  ];
  var CSS =
    ".gmore{box-sizing:border-box;width:100%;max-width:1040px;margin:34px auto 0;padding:20px;border-radius:18px;background:#14233a;color:#fbf7f0;text-align:left;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}" +
    ".gmore *{box-sizing:border-box}" +
    ".gmore .gmore-title{margin:0 0 14px;padding:0;font:700 19px/1.3 inherit;font-family:inherit;font-size:19px;font-weight:700;color:#fbf7f0;letter-spacing:0;text-transform:none}" +
    ".gmore ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}" +
    ".gmore li{margin:0;padding:0}" +
    ".gmore a{display:flex;align-items:center;gap:11px;height:100%;min-height:64px;padding:10px;border-radius:13px;background:rgba(255,255,255,.08);color:#fbf7f0;text-decoration:none;font-size:14px;line-height:1.3}" +
    ".gmore a:hover{background:rgba(255,255,255,.15)}" +
    ".gmore a:focus-visible{outline:3px solid #f2a51f;outline-offset:2px}" +
    ".gmore img{width:44px;height:44px;border-radius:10px;flex:none;margin:0}" +
    ".gmore b{display:block;font-weight:700;color:#fbf7f0}.gmore small{display:block;font-size:12.5px;color:#c9d2e0}" +
    ".gmore .gmore-links{display:flex;flex-wrap:wrap;gap:4px 20px;margin:12px 0 0;padding:0}.gmore .gmore-links a{display:inline-flex;min-height:44px;height:auto;padding:0;background:none;font-weight:700;color:#f6bf5c;text-decoration:underline}" +
    "@media(max-width:420px){.gmore ul{grid-template-columns:1fr}}";

  function esc(s) { return s.replace(/&/g, "&amp;"); }

  function mount() {
    if (document.querySelector(".gmore")) return;
    var here = (window.location.pathname || "").split("/")[1];
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    var box = document.createElement("nav");
    box.className = "gmore";
    box.setAttribute("aria-label", "More free games");
    box.innerHTML = '<p class="gmore-title">More free games to play now</p><ul>' +
      GAMES.filter(function (g) { return g[0] !== here; }).map(function (g) {
        return '<li><a href="/' + g[0] + '/play/"><img src="/assets/icons/' + g[0] + '-264.jpg" alt="" width="44" height="44" loading="lazy"><span><b>' +
          esc(g[1]) + "</b><small>" + esc(g[2]) + "</small></span></a></li>";
      }).join("") + '</ul><p class="gmore-links"><a href="/daily/">Today\'s Daily Four</a><a href="/guides/">Strategy guides</a></p>';
    var slot = document.querySelector("[data-more-games]");
    if (slot) { box.style.marginTop = "0"; slot.appendChild(box); return; }
    var foot = document.querySelector(".play-footer, main.seo .foot") || document.querySelector("body > footer, main > footer");
    if (foot) foot.parentNode.insertBefore(box, foot);
    else (document.querySelector("main") || document.body).appendChild(box);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
