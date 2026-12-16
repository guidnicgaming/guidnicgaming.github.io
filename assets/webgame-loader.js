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

  function comingSoon() {
    document.documentElement.classList.add("ready");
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
        document.open();
        document.write(html);
        document.close();
      });
    })
    .catch(comingSoon);
})();
