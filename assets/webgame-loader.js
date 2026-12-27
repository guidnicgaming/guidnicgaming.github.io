/* Guidnic web game loader.
 * The game itself is not in this public site. Its build lives in the private Supabase
 * Storage bucket "web-games" as <slug>/game.html. Storage policies only hand it out when
 * the game is switched on in the portal (public.web_games.is_public), or to the CEO.
 * Usage: <script src="/assets/webgame-loader.js" data-slug="wordsworn"></script>
 */
(function () {
  var me = document.currentScript;
  var slug = me && me.getAttribute("data-slug");
  var CFG = window.GUIDNIC_PORTAL_CONFIG || {};
  // Read now: document.open() wipes the shell before the game is written.
  var shellTitle = document.title;
  var shellDescEl = document.querySelector('meta[name="description"]');
  var shellDesc = shellDescEl ? shellDescEl.content : "";
  // "How to play" text in the shell page. It moves below the game once the game loads.
  var guideEl = document.getElementById("playGuide");
  var guide = guideEl ? '<link rel="stylesheet" href="/assets/play-guide.css?v=20261227a">' + guideEl.outerHTML : "";

  function comingSoon() {
    // Game switched off (or unreachable): keep this placeholder out of search results.
    if (!document.querySelector('meta[name="robots"]')) {
      var m = document.createElement("meta");
      m.name = "robots"; m.content = "noindex, nofollow";
      document.head.appendChild(m);
    }
    document.documentElement.classList.add("ready");
  }

  // The build ships with noindex so a preview never gets indexed. Storage only hands it to
  // anonymous visitors (and search crawlers) once the game is public, so drop it here and
  // point the canonical at this page.
  function prepareForSearch(html) {
    var canonical = window.location.origin + window.location.pathname;
    html = html.replace(/<meta[^>]+name=["']robots["'][^>]*>\s*/ig, "");
    // Keep the shell page's search title and description (the build's own are longer).
    function attr(v) { return String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }
    if (shellTitle) html = html.replace(/<title>[\s\S]*?<\/title>/i, "<title>" + attr(shellTitle) + "</title>");
    if (shellDesc) html = html.replace(/<meta[^>]+name=["']description["'][^>]*>/i, '<meta name="description" content="' + attr(shellDesc) + '">');
    if (!/<link[^>]+rel=["']canonical["']/i.test(html)) {
      html = html.replace(/<head([^>]*)>/i, '<head$1>\n<link rel="canonical" href="' + canonical + '">');
    }
    if (guide) {
      var end = html.lastIndexOf("</main>");
      var foot = end < 0 ? -1 : html.lastIndexOf("<footer", end);
      var at = foot >= 0 ? foot : end;
      if (at >= 0) html = html.slice(0, at) + guide + html.slice(at);
    }
    return html;
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  if (!slug || !CFG.SUPABASE_URL) return comingSoon();

  loadScript("/assets/vendor/supabase.min.js?v=" + (CFG.ASSET_VERSION || "1"))
    .then(function () {
      var sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: false,
          lock: function (_name, _timeout, fn) { return fn(); }
        }
      });
      // Make sure a saved portal session is loaded (and refreshed) before asking for the file.
      return sb.auth.getSession().then(function () {
        return sb.storage.from("web-games").download(slug + "/game.html");
      });
    })
    .then(function (res) {
      if (!res || res.error || !res.data) return comingSoon();
      return res.data.text().then(function (html) {
        if (!/^\s*<!DOCTYPE html>/i.test(html)) return comingSoon();
        html = prepareForSearch(html);
        // Web game analytics (plays, play time, store clicks). The build can call
        // window.guidnicGame.start(level) / .complete(level) for starts and completions.
        var tag = '<script src="/assets/portal-config.js"><\/script>' +
          '<script src="/assets/webgame-analytics.js?v=20261219a" data-slug="' + slug + '"><\/script>' +
          '<script src="/assets/more-games.js?v=20261219b" defer><\/script>';
        html = /<head[^>]*>/i.test(html) ? html.replace(/<head([^>]*)>/i, "<head$1>\n" + tag) : tag + html;
        document.open();
        document.write(html);
        document.close();
      });
    })
    .catch(comingSoon);
})();
