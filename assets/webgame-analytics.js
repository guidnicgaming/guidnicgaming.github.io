/* Guidnic web game analytics (first-party, no third-party trackers).
 * Loaded on every /<game>/play/ page, and injected by webgame-loader.js into private builds.
 *   <script src="/assets/webgame-analytics.js" data-slug="tide-deck" defer></script>
 * Sends to public.log_site_event (Supabase):
 *   game_view      once per page load
 *   game_start     window.guidnicGame.start(level)    (called by the game)
 *   game_complete  window.guidnicGame.complete(level) (called by the game)
 *   game_time      seconds the tab was visible, sent when the tab is hidden or closed
 *   appstore_click a click on an apps.apple.com link, with its ct= campaign tag
 * Stored: a random per-tab session id, a random browser id (localStorage "guidnic_vid",
 * hashed again on the server), page path, referrer host, utm tags, device class and country.
 * No names, emails, IPs or cookies. Team devices (portal sign-in or ?notrack=1) are skipped.
 */
(function () {
  if (window.guidnicGame && window.guidnicGame.__ready) return;
  var me = document.currentScript;
  var CFG = window.GUIDNIC_PORTAL_CONFIG || {};
  var URL_BASE = CFG.SUPABASE_URL || "https://arwdpdhpfwivsfqbgfib.supabase.co";
  var KEY = CFG.SUPABASE_ANON_KEY || "sb_publishable_oxt-ni09Zrntky503aojkA_WawbPJMu";
  var slug = (me && me.getAttribute("data-slug")) || null;
  var path = window.location.pathname || "/";

  function store(kind) { try { return window[kind]; } catch (e) { return null; } }
  var ls = store("localStorage"), ss = store("sessionStorage");

  function rid() {
    var a = new Uint8Array(12);
    try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }

  function internal() {
    try {
      var nt = new URLSearchParams(window.location.search).get("notrack");
      if (nt === "1") ls.setItem("guidnic_internal", "1");
      else if (nt === "0") ls.removeItem("guidnic_internal");
      if (ls.getItem("guidnic_internal") === "1") return true;
      for (var i = 0; i < ls.length; i++) {
        var k = ls.key(i) || "";
        if (k.indexOf("sb-") === 0 && k.indexOf("-auth-token") !== -1 && (ls.getItem(k) || "").indexOf("access_token") !== -1) return true;
      }
    } catch (e) {}
    return false;
  }
  var muted = internal();

  var sid = null, vid = null;
  try { sid = ss.getItem("guidnic_sid"); if (!sid) { sid = rid(); ss.setItem("guidnic_sid", sid); } } catch (e) { sid = sid || rid(); }
  try { vid = ls.getItem("guidnic_vid"); if (!vid) { vid = rid(); ls.setItem("guidnic_vid", vid); } } catch (e) { vid = null; }

  var refHost = null;
  try { if (document.referrer) { var r = new URL(document.referrer); if (r.hostname !== window.location.hostname) refHost = r.hostname; } } catch (e) {}
  function clean(v, n) { return v ? String(v).toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, n) || null : null; }
  var q = new URLSearchParams(window.location.search);
  var utmSrc = clean(q.get("utm_source"), 32), utmCamp = clean(q.get("utm_campaign"), 40);
  try {
    if (utmSrc) ss.setItem("guidnic_utm_source", utmSrc); else utmSrc = ss.getItem("guidnic_utm_source");
    if (utmCamp) ss.setItem("guidnic_utm_campaign", utmCamp); else utmCamp = ss.getItem("guidnic_utm_campaign");
  } catch (e) {}
  var ua = navigator.userAgent || "";
  var device = /iPad/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad"
    : /Android/i.test(ua) ? "Android" : /iPhone|iPod/i.test(ua) ? "iPhone" : /Mobile/i.test(ua) ? "Other phone" : "Desktop";

  function send(type, value, detail) {
    if (muted) return;
    var body = JSON.stringify({
      p_session_hash: sid, p_event_type: type, p_path: path, p_app_slug: slug,
      p_referrer_host: refHost, p_utm_source: utmSrc || null, p_utm_campaign: utmCamp || null,
      p_device_type: device, p_visitor_hash: vid, p_value_num: value == null ? null : Math.round(value),
      p_detail: detail == null ? null : String(detail).slice(0, 60)
    });
    try {
      fetch(URL_BASE + "/rest/v1/rpc/log_site_event", {
        method: "POST", keepalive: true, credentials: "omit",
        headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + KEY },
        body: body
      }).catch(function () {});
    } catch (e) {}
  }

  // Visible play time, flushed whenever the tab is hidden (covers closing on iOS too).
  var visibleSince = document.visibilityState === "visible" ? Date.now() : null;
  function flush() {
    if (visibleSince == null) return;
    var secs = (Date.now() - visibleSince) / 1000;
    visibleSince = null;
    if (secs >= 1) send("game_time", Math.min(secs, 1800));
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
    else if (visibleSince == null) visibleSince = Date.now();
  });
  window.addEventListener("pagehide", flush);

  // App Store click-throughs, with the ct= campaign tag the link carries (web_play, web_lock…).
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href*="apps.apple.com"]') : null;
    if (!a) return;
    var ct = null;
    try { ct = new URL(a.href).searchParams.get("ct"); } catch (err) {}
    send("appstore_click", null, ct || "(none)");
  }, true);

  // Starts / completions are throttled so a game loop calling them by mistake can't flood.
  var last = {};
  function mark(type, level) {
    var k = type + ":" + (level == null ? "" : level), now = Date.now();
    if (last[k] && now - last[k] < 1500) return;
    last[k] = now;
    send(type, null, level == null ? null : level);
  }

  window.guidnicGame = {
    __ready: true,
    slug: slug,
    start: function (level) { mark("game_start", level); },
    complete: function (level) { mark("game_complete", level); }
  };
  send("game_view");
})();
