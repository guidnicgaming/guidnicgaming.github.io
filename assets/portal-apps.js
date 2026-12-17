(function () {
  var detail = /\/app\.html$/.test(window.location.pathname);
  if (detail) bootDetail();
  else bootList();

  function bootList() {
    window.GuidnicPortalUI.boot({
      page: "apps",
      charts: false,
      render: function (ctx) {
        var groups = ctx.M.byApp(ctx.filterRows(ctx.data.appDaily, "all"), ctx.apps);
        var records = groups.map(function (g) {
          var href = "/portal/app.html?app=" + encodeURIComponent(g.app.slug) + "&range=" + encodeURIComponent(ctx.filters.range);
          return {
            href: href,
            cells: [
              '<td data-sort="' + ctx.esc(g.app.name) + '"><a class="app-cell" href="' + href + '"><img src="' + ctx.esc(g.app.icon) + '" alt="" onerror="this.src=\'/assets/logo.svg\'"><span>' + ctx.esc(g.app.name) + '</span><span class="row-go" aria-hidden="true">›</span></a></td>',
              "<td>" + ctx.statusPill(g.app.status) + "</td>",
              '<td class="num" data-sort="' + (g.hasRows ? g.downloads : "") + '">' + (g.hasRows ? ctx.P.fmtInt(g.downloads) : "—") + "</td>",
              '<td class="num" data-sort="' + (g.hasRows ? g.net : "") + '">' + (g.hasRows ? ctx.P.fmtMoney(g.net) : "—") + "</td>",
              "<td>" + ctx.esc(ratingText(g.rating)) + "</td>",
              "<td>" + (g.crash.state === "ok" ? ctx.P.fmtPct(g.crash.value) : "Awaiting data") + "</td>"
            ]
          };
        });
        ctx.root.innerHTML = ctx.card("App catalog", "Loaded from the apps table at sign-in. Release status is the database value, not a label baked into the page.",
          records.length ? ctx.sortableTable([
            { label: "App" }, { label: "Status" }, { label: "Downloads", num: true }, { label: "Net revenue", num: true }, { label: "Rating" }, { label: "Crash-free" }
          ], records) : ctx.empty("No apps in the catalog", "The apps table did not return any rows you can see.", "/portal/settings.html#catalog"));
        ctx.bindTable(ctx.root);
      }
    });
  }

  function socialHash(slug) {
    slug = String(slug || "").toLowerCase();
    if (slug.indexOf("facebook") === 0) return "facebook";
    if (slug.indexOf("tiktok") === 0) return "tiktok";
    if (slug.indexOf("youtube") === 0) return "youtube";
    if (slug === "x" || slug.indexOf("x-") === 0) return "x";
    if (slug.indexOf("instagram") === 0) return "instagram";
    if (slug.indexOf("reddit") === 0) return "reddit";
    return "";
  }

  function bootDetail() {
    var params = new URLSearchParams(window.location.search);
    var social = socialHash(params.get("app") || params.get("slug"));
    if (social) {
      params.delete("app");
      params.delete("slug");
      var qs = params.toString();
      window.location.replace("/portal/social.html" + (qs ? "?" + qs : "") + "#" + social);
      return;
    }
    window.GuidnicPortalUI.boot({
      page: "app",
      charts: true,
      render: function (ctx) {
        var slug = ctx.filters.app;
        var app = ctx.P.appBySlug(slug);
        if (app && ctx.P.isSocialRow(app)) {
          renderSocialChannel(ctx, app);
          return;
        }
        if (!app || !ctx.P.canAccessApp(ctx.user, slug)) {
          ctx.root.innerHTML = ctx.empty("This app is not in your catalog", "It is missing from the apps table, or it is not assigned to this account.", "/portal/apps.html");
          return;
        }
        var rows = (ctx.data.appDaily || []).filter(function (r) { return r.app_slug === slug; });
        var prev = (ctx.data.appDailyPrev || []).filter(function (r) { return r.app_slug === slug; });
        var t = ctx.M.totals(rows);
        var group = ctx.M.byApp(rows, [app])[0];
        var tab = new URLSearchParams(window.location.search).get("tab") || "summary";
        var store = app.appStoreUrl ? '<a class="p-btn p-btn-amber p-btn-sm" href="' + ctx.esc(app.appStoreUrl) + '" target="_blank" rel="noopener">Open App Store</a>' : "";
        var head = '<div class="app-hero"><img src="' + ctx.esc(app.icon) + '" alt="" onerror="this.src=\'/assets/logo.svg\'"><div><p class="eyebrow">Apps · ' + ctx.esc(app.name) + '</p><h1>' + ctx.esc(app.name) + "</h1><p>" +
          ctx.statusPill(app.status) + " " +
          (group.rating.state === "ok" ? ("Rating " + Number(group.rating.rating).toFixed(1)) : (group.rating.state === "empty" ? "No ratings yet" : "Rating not connected")) + " · " +
          (group.crash.state === "ok" ? ("Crash-free " + ctx.P.fmtPct(group.crash.value)) : "Crash-free awaiting data") +
          (app.releaseCheckedAt ? (" · Status checked " + ctx.fmtWhen(app.releaseCheckedAt)) : "") +
          (app.ascState && app.ascState !== "REJECTED" ? (" · Apple " + ctx.esc(app.ascState)) : "") +
          "</p></div>" + '<div class="app-hero-actions">' + store + '<span id="webGameBtn"></span></div></div>';
        var tabs = ["summary", "revenue", "ads", "retention", "web", "game", "reports"];
        var labels = { summary: "Summary", revenue: "Revenue", ads: "Ads", retention: "Retention & quality", web: "Web & store", game: "Web game", reports: "Reports" };
        var q = new URLSearchParams(window.location.search);
        var tabBar = '<div class="lens-tabs" id="appTabs">' + tabs.map(function (id) {
          q.set("tab", id);
          return '<a class="lens-tab' + (tab === id ? " active" : "") + '" href="?' + ctx.esc(q.toString()) + '">' + labels[id] + "</a>";
        }).join("") + "</div>";
        var body = renderTab(ctx, tab, app, rows, prev, t, group);
        ctx.root.innerHTML = head + tabBar + body;
        if (tab === "summary" || tab === "revenue" || tab === "ads") paint(ctx, tab, rows, t);
        loadWebGame(ctx, app, tab === "game");
      }
    });
  }

  var SOCIAL = {
    "facebook-guidnic": { daily: "fbDaily", posts: "fbPosts", followers: "followers_total", views: "views", access: "canAccessFacebook" },
    "tiktok-guidnic": { daily: "tiktokDaily", posts: "tiktokVideos", followers: "followers_total", views: "views", access: "canAccessTikTok" },
    "youtube-guidnic": { daily: "ytDaily", posts: "ytVideos", followers: "subscribers_total", views: "views", access: "canAccessYouTube" }
  };

  function latestValue(rows, key) {
    var sorted = (rows || []).slice().sort(function (a, b) { return String(a.metric_date) < String(b.metric_date) ? 1 : -1; });
    for (var i = 0; i < sorted.length; i++) {
      var n = window.GuidnicMetrics.num(sorted[i][key]);
      if (n != null && n !== 0) return n;
    }
    return null;
  }

  function renderSocialChannel(ctx, app) {
    var spec = SOCIAL[app.slug] || { daily: "", posts: "", followers: "followers_total", views: "views", access: "" };
    if (spec.access && !ctx.P[spec.access](ctx.user)) {
      ctx.root.innerHTML = ctx.empty("This channel is not assigned", "Ask the CEO to assign " + app.name + " in Settings.", "/portal/settings.html#team");
      return;
    }
    var daily = (ctx.data && ctx.data[spec.daily]) || [];
    var posts = (ctx.data && ctx.data[spec.posts]) || [];
    var M = ctx.M;
    var dates = (ctx.data.window && ctx.data.window.dates) || [];
    var followers = latestValue(daily, spec.followers);
    var views = M.hasSignal(daily, spec.views) ? M.sum(daily, spec.views) : null;
    var hasChannel = followers != null || views != null || posts.length > 0 || (daily && daily.length && !M.allEmpty(daily, function (r) { return r[spec.views]; }));
    var notes = [];
    if (app.slug === "youtube-guidnic" && M.allEmpty(daily, function (r) { return r.watch_minutes; })) {
      notes.push("Watch minutes need a YouTube Analytics sign-in. Views and subscribers still come from the channel sync.");
    }
    if (app.slug === "youtube-guidnic" && M.allEmpty(daily, function (r) { return r.subscribers_gained; })) {
      notes.push("Subscribers gained and lost are empty until YouTube Analytics is connected.");
    }
    if (app.slug === "tiktok-guidnic" && M.allEmpty(daily, function (r) { return r.full_watch_rate; })) {
      notes.push("Full-watch rate is not in the TikTok daily sync. Views and followers above are measured.");
    }
    var postRows = posts.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); }).slice(0, 12).map(function (v) {
      var title = v.title || v.caption || "Post";
      return "<tr><td>" + ctx.esc(title) + "</td><td class=\"num\">" + ctx.P.fmtInt(v.views || 0) + "</td><td>" + ctx.esc(String(v.published_at || "").slice(0, 10)) + "</td></tr>";
    }).join("");
    ctx.root.innerHTML =
      '<div class="app-hero"><img src="' + ctx.esc(app.icon) + '" alt="" onerror="this.src=\'/assets/logo.svg\'"><div><p class="eyebrow">Channel</p><h1>' + ctx.esc(app.name) + '</h1><p><span class="pill pill-review">Social</span></p></div>' +
      '<a class="p-btn p-btn-ghost p-btn-sm" href="/portal/marketing.html?channel=' + encodeURIComponent(app.slug) + '">All channels</a></div>' +
      (hasChannel
        ? '<div class="kpi-grid">' +
            ctx.kpi({ label: spec.followers === "subscribers_total" ? "Subscribers" : "Followers", value: followers == null ? "—" : ctx.P.fmtInt(followers), sub: "Latest stored total" }) +
            ctx.kpi({ label: "Views", value: views == null ? "—" : ctx.P.fmtInt(views), sub: "Sum of daily views in this range" }) +
          "</div>" +
          ctx.card("Daily views", "Studio-wide channel series. Days with no synced row are gaps.", ctx.chartBox("chChannel")) +
          ctx.card("Posts and videos", "Stored posts for this channel, highest views first.",
            postRows ? '<div class="table-scroll"><table class="p-table"><thead><tr><th>Title</th><th class="num">Views</th><th>Published</th></tr></thead><tbody>' + postRows + "</tbody></table></div>" : ctx.empty("No posts stored", "The daily totals above are still from the channel sync.", null)) +
          (notes.length ? '<p class="p-card-sub">' + notes.map(ctx.esc).join(" ") + "</p>" : "")
        : ctx.empty("Not connected", "No daily rows or posts are stored for this channel yet.", "/portal/settings.html#sync"));
    if (!hasChannel || !document.getElementById("chChannel")) return;
    var series = M.align(dates, daily, function (day) {
      return M.hasSignal(day, spec.views) ? M.sum(day, spec.views) : null;
    });
    ctx.lineOrBar("chChannel", dates.map(function (d) { return d.slice(5); }), [{
      label: "Views",
      data: series,
      borderColor: "#14233a",
      backgroundColor: "rgba(20,35,58,.12)",
      fill: true
    }]);
  }

  function ratingText(rating) {
    if (!rating || rating.state === "none") return "Not connected";
    if (rating.state !== "ok") return "No ratings yet";
    var n = Number(rating.rating);
    var count = rating.reviews || 0;
    if (!isFinite(n) || n <= 0) return "No ratings yet";
    return n.toFixed(1) + " · " + count + (count === 1 ? " rating" : " ratings");
  }

  function reviewsCard(ctx, group) {
    var rating = group.rating || { state: "none", items: [] };
    if (rating.state === "none") {
      return ctx.empty("Reviews are not connected", "No sync writes App Store reviews into avg_rating or review_count yet.", "/portal/settings.html#sync");
    }
    if (rating.state === "empty") {
      return '<div class="p-card-head"><div><h2>Reviews</h2><p class="p-card-sub">Apple has no ratings for this app yet.</p></div></div><p>No ratings yet.</p>';
    }
    var items = rating.items || [];
    var count = rating.reviews || 0;
    var summary = Number(rating.rating).toFixed(1) + " from " + ctx.P.fmtInt(count) + (count === 1 ? " rating" : " ratings") + ".";
    var head = '<div class="p-card-head"><div><h2>Reviews</h2><p class="p-card-sub">' + ctx.esc(summary) + "</p></div></div>";
    if (!items.length) return head + '<p class="p-card-sub">No written reviews are stored yet.</p>';
    var list = '<ul class="review-list">' + items.map(function (rev) {
      var when = rev.updated ? String(rev.updated).slice(0, 10) : "";
      return "<li><div class=\"review-top\"><strong>" + ctx.esc(rev.title || "Review") + "</strong><span class=\"review-stars\">" +
        ctx.esc(rev.rating) + " ★</span></div><p>" + ctx.esc(rev.content || "") + "</p><p class=\"p-card-sub\">" +
        ctx.esc(rev.author || "App Store") + (when ? " · " + ctx.esc(when) : "") + "</p></li>";
    }).join("") + "</ul>";
    return head + list;
  }

  function renderTab(ctx, tab, app, rows, prev, t, group) {
    var P = ctx.P, M = ctx.M;
    var dates = (ctx.data.window && ctx.data.window.dates) || [];
    if (tab === "retention") {
      if (!t.hasRows || t.appleAwaiting) {
        return ctx.awaiting("apple");
      }
      return ctx.card("Retention and ARPDAU", "Averages skip zero rows. A column that is all zeros is treated as not delivered.",
        '<div class="kpi-grid">' +
        ctx.kpi({ label: "DAU", value: group.dau == null ? "—" : P.fmtInt(group.dau), sub: "Average of days Apple reported a non-zero DAU" }) +
        ctx.kpi({ label: "D1 retention", value: group.d1 == null ? "—" : P.fmtPct(group.d1), sub: "Install-day cohort" }) +
        ctx.kpi({ label: "D7 retention", value: group.d7 == null ? "—" : P.fmtPct(group.d7), sub: "Install-day cohort" }) +
        ctx.kpi({ label: "ARPDAU", value: group.arpdau == null ? "—" : ("$" + group.arpdau.toFixed(3)), sub: "Net revenue divided by reported DAU" }) +
        "</div>");
    }
    if (tab === "web") {
      var site = M.siteTotals(ctx.data.siteDaily, app.slug);
      if (!site.sessions && !site.pageviews) return ctx.empty("No website sessions", "No pageviews for this app in the selected range. Sessions are distinct browser tabs per day, not raw pageviews.", null);
      return ctx.card("Web funnel", "Sessions are distinct session ids. Click-through uses sessions, not pageviews.",
        '<div class="kpi-grid">' +
        ctx.kpi({ label: "Sessions", value: P.fmtInt(site.sessions), sub: P.fmtInt(site.pageviews) + " pageviews" }) +
        ctx.kpi({ label: "Store clicks", value: P.fmtInt(site.clicks), sub: "apps.apple.com clicks" }) +
        ctx.kpi({ label: "Session CTR", value: site.ctr == null ? "—" : P.fmtPct(site.ctr), sub: "Clicks divided by sessions" }) +
        "</div>");
    }
    if (tab === "game") {
      return '<div id="webGameStats"><p class="p-card-sub">Loading web game analytics…</p></div>';
    }
    if (tab === "reports") {
      return '<div id="appReports">' + ctx.empty("Open reports", "Team reports for this app are on the Reports page.", "/portal/reports.html?app=" + encodeURIComponent(app.slug)) + "</div>";
    }
    if (tab === "ads") {
      if (!t.ad.imps && !t.ad.req) return ctx.awaiting("connect");
      return ctx.card("Ads", "Match and show rate need ad requests. Empty request days stay blank.",
        '<div class="kpi-grid">' +
        ctx.kpi({ label: "Earnings", value: P.fmtMoney(t.ad.earn), sub: "AdMob" }) +
        ctx.kpi({ label: "eCPM", value: t.rates.ecpm == null ? "—" : ("$" + t.rates.ecpm.toFixed(2)), awaiting: t.ad.imps ? null : "Awaiting data", sub: "Per 1,000 impressions" }) +
        ctx.kpi({ label: "Match rate", value: t.rates.match == null ? "—" : P.fmtPct(t.rates.match), awaiting: t.ad.req ? null : "Awaiting data", sub: t.ad.req ? (P.fmtInt(t.ad.req) + " requests") : "" }) +
        ctx.kpi({ label: "Show rate", value: t.rates.show == null ? "—" : P.fmtPct(t.rates.show), awaiting: t.ad.matched ? null : "Awaiting data", sub: "Filled ads that were shown" }) +
        "</div>" + ctx.chartBox("chApp"));
    }
    if (!t.hasRows && tab !== "summary") return ctx.awaiting("connect");
    var revenueMix = t.ad.earn + t.iapNet;
    var summary = '<div class="kpi-grid">' +
      ctx.kpi({ label: "Net revenue", value: t.hasRows ? P.fmtMoney(t.net) : "—", awaiting: t.hasRows ? null : "Awaiting data", sub: "IAP + ads", deltaHtml: t.hasRows ? ctx.deltaHtml(M.delta(t.net, ctx.M.totals(prev).net)) : "" }) +
      ctx.kpi({ label: "Downloads", value: t.hasRows ? P.fmtInt(t.downloads) : "—", awaiting: t.hasRows ? null : "Awaiting data", sub: "App Store sales reports" }) +
      ctx.kpi({ label: "ARPDAU", awaiting: group.arpdau == null ? "Awaiting Apple data" : null, value: group.arpdau == null ? "" : ("$" + group.arpdau.toFixed(3)), sub: "Needs delivered DAU" }) +
      ctx.kpi({ label: "D1 retention", awaiting: group.d1 == null ? "Awaiting Apple data" : null, value: group.d1 == null ? "" : P.fmtPct(group.d1), sub: "Zeros are excluded" }) +
      ctx.kpi({ label: "Rating", awaiting: group.rating.state === "ok" ? null : (group.rating.state === "empty" ? "No ratings yet" : "Not connected"), value: group.rating.state === "ok" ? Number(group.rating.rating).toFixed(1) : "", sub: group.rating.state === "ok" ? (P.fmtInt(group.rating.reviews || 0) + ((group.rating.reviews || 0) === 1 ? " rating" : " ratings")) : (group.rating.state === "empty" ? "Apple has no ratings for this app yet." : "avg_rating and review_count are empty") }) +
      "</div>";
    if (tab === "revenue") {
      summary += ctx.card("Daily net", "Missing days are gaps.", ctx.chartBox("chApp"));
      summary += '<div class="panel-grid"><div class="p-card col-6"><div class="p-card-head"><div><h2>Revenue mix</h2></div></div>' +
        (revenueMix ? ('<p>Ads ' + P.fmtMoney(t.ad.earn) + " · IAP net " + P.fmtMoney(t.iapNet) + "</p>") : ctx.empty("No revenue", "No ad earnings or IAP proceeds in this range.", null)) +
        "</div><div class=\"p-card col-6\">" + (Object.keys(group.sku).length ? "<h2>IAP units</h2><p>" + Object.keys(group.sku).map(function (k) { return ctx.esc(k) + ": " + P.fmtInt(group.sku[k]); }).join("<br>") + "</p>" : ctx.empty("No SKU units", "No in-app purchases were stored for this app.", null)) + "</div></div>";
      return summary;
    }
    summary += ctx.card("Daily chart", "Pick a measured series. Apple metrics stay off this chart until they are non-zero.", '<div class="seg-control" id="appMetric"><button type="button" data-m="net" class="active">Net revenue</button><button type="button" data-m="dl">Downloads</button><button type="button" data-m="imps">Ad impressions</button></div>' + ctx.chartBox("chApp"));
    summary += '<div class="panel-grid"><div class="p-card col-6"><div class="p-card-head"><div><h2>Release status</h2><p class="p-card-sub">From the apps table.</p></div></div><p>' + ctx.statusPill(app.status) + (app.appStoreId ? (" · App Store ID " + ctx.esc(app.appStoreId)) : "") + "</p>" +
      '<p class="p-card-sub">Days in review need a submitted-at column, which this table does not expose to the portal yet.</p></div>' +
      '<div class="p-card col-6">' + reviewsCard(ctx, group) + "</div></div>";
    summary += ctx.card("Launch checklist", "", ctx.empty("Not connected", "A checklist table linked to release status does not exist yet, so this card stays empty instead of inventing tasks.", null));
    return summary;
  }

  /* ---------- Web game: play button + analytics (public.web_games, public.web_game_stats) ---------- */
  function loadWebGame(ctx, app, withStats) {
    var slot = document.getElementById("webGameBtn");
    var statsBox = document.getElementById("webGameStats");
    ctx.P.getClient().then(function (sb) {
      if (!sb) throw new Error("Web games need the live database (preview mode has none).");
      return sb.from("web_games").select("slug,name,path,is_public,hosting,build_uploaded_at").eq("app_slug", app.slug).limit(1).then(function (res) {
        if (res.error) throw res.error;
        var g = (res.data || [])[0] || null;
        if (slot) slot.innerHTML = webGameButton(ctx, g);
        if (!statsBox) return;
        if (!g) {
          statsBox.innerHTML = ctx.empty("No web game", app.name + " has no row in web_games, so there is no browser version to measure.", null);
          return;
        }
        return renderWebGameStats(ctx, sb, g, statsBox);
      });
    }).catch(function (err) {
      if (slot) slot.innerHTML = '<button type="button" class="p-btn p-btn-ghost p-btn-sm" disabled title="' + ctx.esc(err.message || "") + '">Web game unavailable</button>';
      if (statsBox) statsBox.innerHTML = ctx.empty("Web game analytics could not load", err.message || "The database refused the request.", null);
    });
  }

  function webGameButton(ctx, g) {
    if (!g) return '<button type="button" class="p-btn p-btn-ghost p-btn-sm" disabled title="This app has no web game in web_games.">No web game</button>';
    var open = g.hosting === "site" || g.is_public;
    var ceo = ctx.P.isCEO(ctx.user);
    var label = "▶ Play web game";
    if (g.hosting === "storage" && !g.build_uploaded_at) {
      return '<button type="button" class="p-btn p-btn-ghost p-btn-sm" disabled title="No build uploaded yet: Settings → Web games.">Web game: no build yet</button>';
    }
    if (!open && !ceo) {
      return '<button type="button" class="p-btn p-btn-ghost p-btn-sm" disabled title="Admins only: the CEO account can open it until it is switched public in Settings → Web games.">▶ Web game (admins only)</button>';
    }
    if (!open) label = "▶ Play web game (admins only)";
    return '<a class="p-btn p-btn-ghost p-btn-sm" href="' + ctx.esc(g.path) + '" target="_blank" rel="noopener" title="' + (open ? "Public web game, opens in a new tab" : "Admins only: opens for the CEO account") + '">' + ctx.esc(label) + "</a>";
  }

  function fmtSecs(n) {
    if (n == null) return "—";
    n = Math.round(Number(n));
    var m = Math.floor(n / 60), s = n % 60;
    return m ? (m + "m " + (s < 10 ? "0" : "") + s + "s") : (s + "s");
  }

  function miniTable(ctx, head, rows) {
    if (!rows || !rows.length) return '<p class="p-card-sub">Nothing recorded in this range.</p>';
    return '<div class="table-scroll"><table class="p-table"><thead><tr><th>' + ctx.esc(head[0]) + '</th>' +
      head.slice(1).map(function (h) { return '<th class="num">' + ctx.esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) {
        return "<tr><td>" + ctx.esc(r[0]) + "</td>" + r.slice(1).map(function (v) { return '<td class="num">' + ctx.P.fmtInt(v || 0) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
  }

  function renderWebGameStats(ctx, sb, g, box) {
    var dates = (ctx.data.window && ctx.data.window.dates) || [];
    if (!dates.length) { box.innerHTML = ctx.empty("No date range", "Pick a range above.", null); return; }
    var from = dates[0], to = dates[dates.length - 1];
    return sb.rpc("web_game_stats", { p_slug: g.slug, p_from: from, p_to: to }).then(function (res) {
      if (res.error) throw res.error;
      var d = res.data || {}, t = d.totals || {}, P = ctx.P;
      var gate = g.hosting === "site" ? "Public (code on guidnic.com)" : (g.is_public ? "Public (private build, switch on)" : "Admins only (switch off)");
      var compRate = t.starts ? (t.completes / t.starts) * 100 : null;
      var ctr = t.plays ? (t.store_clicks / t.plays) * 100 : null;
      var html = '<div class="kpi-grid">' +
        ctx.kpi({ label: "Plays", value: P.fmtInt(t.plays || 0), sub: "Browser sessions that opened " + ctx.esc(g.path) }) +
        ctx.kpi({ label: "Unique players", value: t.visitors ? P.fmtInt(t.visitors) : "—", sub: t.visitors ? "Distinct anonymous browser ids" : "Counted from 2026-12-17 on" }) +
        ctx.kpi({ label: "Avg session", value: fmtSecs(t.avg_seconds), sub: t.timed_sessions ? ("Visible play time · " + P.fmtInt(t.timed_sessions) + " timed sessions") : "Counted from 2026-12-17 on" }) +
        ctx.kpi({ label: "Starts → completions", value: P.fmtInt(t.starts || 0) + " → " + P.fmtInt(t.completes || 0), sub: compRate == null ? "Reported by the game" : (P.fmtPct(compRate) + " completion") }) +
        ctx.kpi({ label: "App Store clicks", value: P.fmtInt(t.store_clicks || 0), sub: ctr == null ? "ct=web_* links" : (P.fmtPct(ctr) + " of plays") }) +
        "</div>" +
        ctx.card("Daily plays", "Eastern days. " + ctx.esc(g.name) + " · " + ctx.esc(gate) + ". Team devices are not counted.", ctx.chartBox("chWebGame")) +
        '<div class="panel-grid">' +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>Referrers</h2><p class="p-card-sub">Site that sent the player (sessions).</p></div></div>' +
            miniTable(ctx, ["Referrer", "Sessions"], (d.referrers || []).map(function (r) { return [r.host, r.sessions]; })) + "</div>" +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>Campaigns (utm_source)</h2><p class="p-card-sub">From ?utm_source= links.</p></div></div>' +
            miniTable(ctx, ["Source", "Sessions"], (d.sources || []).map(function (r) { return [r.source, r.sessions]; })) + "</div>" +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>Devices</h2></div></div>' +
            miniTable(ctx, ["Device", "Sessions"], (d.devices || []).map(function (r) { return [r.device, r.sessions]; })) + "</div>" +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>App Store clicks by ct=</h2><p class="p-card-sub">Campaign tag on the link that was clicked.</p></div></div>' +
            miniTable(ctx, ["ct", "Clicks"], (d.clicks_by_ct || []).map(function (r) { return [r.ct, r.n]; })) + "</div>" +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>Levels &amp; modes</h2><p class="p-card-sub">What the game reported on start and completion.</p></div></div>' +
            miniTable(ctx, ["Level / mode", "Starts", "Completions"], (d.levels || []).map(function (r) { return [r.level, r.starts, r.completes]; })) + "</div>" +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>Countries</h2></div></div>' +
            miniTable(ctx, ["Country", "Sessions"], (d.countries || []).map(function (r) { return [r.country, r.sessions]; })) + "</div>" +
        "</div>";
      box.innerHTML = html;
      var byDay = {};
      (d.daily || []).forEach(function (r) { byDay[String(r.day).slice(0, 10)] = r; });
      function col(k) { return dates.map(function (day) { return byDay[day] ? Number(byDay[day][k] || 0) : 0; }); }
      ctx.lineOrBar("chWebGame", dates.map(function (x) { return x.slice(5); }), [
        { label: "Plays", data: col("plays"), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.12)", fill: true, tension: 0 },
        { label: "Completions", data: col("completes"), borderColor: "#1d9b72", fill: false, tension: 0 },
        { label: "App Store clicks", data: col("store_clicks"), borderColor: "#e35d3f", fill: false, tension: 0 }
      ]);
    }).catch(function (err) {
      box.innerHTML = ctx.empty("Web game analytics could not load", err.message || "web_game_stats() refused the request.", null);
    });
  }

  function paint(ctx, tab, rows, t) {
    var dates = (ctx.data.window && ctx.data.window.dates) || [];
    var labels = dates.map(function (d) { return d.slice(5); });
    var M = ctx.M;
    if (tab === "ads") {
      ctx.lineOrBar("chApp", labels, [{
        label: "eCPM",
        data: M.align(dates, rows, function (day) {
          var ad = { req: 0, matched: 0, imps: 0, clicks: 0, earn: 0 };
          day.forEach(function (r) { M.addAd(ad, M.adFromRow(r)); });
          return ad.imps ? (ad.earn / ad.imps) * 1000 : null;
        }),
        borderColor: "#158f77", fill: false
      }]);
      return;
    }
    var metric = "net";
    function draw() {
      var data = metric === "dl"
        ? M.align(dates, rows, function (day) { return M.sum(day, "downloads"); })
        : metric === "imps"
          ? M.align(dates, rows, function (day) { return M.sum(day, "ad_impressions"); })
          : M.align(dates, rows, function (day) { return M.sum(day, "iap_net_revenue") + M.sum(day, "ad_revenue"); });
      ctx.lineOrBar("chApp", labels, [{ label: metric, data: data, borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.12)", fill: true }], {
        tick: function (v) { return metric === "net" ? "$" + v : v; }
      });
    }
    draw();
    var box = document.getElementById("appMetric");
    if (box) box.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-m]");
      if (!b) return;
      metric = b.getAttribute("data-m");
      box.querySelectorAll("button").forEach(function (x) { x.classList.toggle("active", x === b); });
      draw();
    });
  }
})();
