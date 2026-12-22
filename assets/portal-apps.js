(function () {
  var detail = /\/app\.html$/.test(window.location.pathname);
  if (detail) bootDetail();
  else bootList();

  function bootList() {
    window.GuidnicPortalUI.boot({
      page: "apps",
      charts: false,
      render: function (ctx) {
        var groups = ctx.M.byApp(ctx.data.appDaily, ctx.apps);
        var live = [], review = [], soon = [];
        groups.forEach(function (g) {
          var st = g.app.status || "";
          (/live/i.test(st) ? live : /review|pending|prep|reject/i.test(st) ? review : soon).push(g);
        });
        function num(value, text) { return '<td class="num" data-sort="' + (value == null ? "" : value) + '">' + text + "</td>"; }
        // Apple shares crash numbers only for busier apps, so the column appears once one app has them.
        var hasCrash = live.some(function (g) { return g.crash.state === "ok"; });
        function liveRow(g) {
          var href = ctx.appHref(g.app.slug), rated = g.rating && g.rating.state === "ok";
          return { href: href, cells: [
            window.GuidnicPortalUI.appCell(ctx, g.app, href),
            num(g.hasRows ? g.downloads : null, g.hasRows ? ctx.P.fmtInt(g.downloads) : "—"),
            num(g.hasRows ? g.net : null, g.hasRows ? ctx.P.fmtMoney(g.net) : "—"),
            num(rated ? g.rating.rating : null, ctx.esc(ratingText(g.rating)))
          ].concat(!hasCrash ? [] : [
            num(g.crash.state === "ok" ? g.crash.value : null, g.crash.state === "ok" ? ctx.P.fmtPct(g.crash.value) : "—")
          ]) };
        }
        function plainRow(g) {
          var href = ctx.appHref(g.app.slug);
          return { href: href, cells: [window.GuidnicPortalUI.appCell(ctx, g.app, href), "<td>" + ctx.statusPill(g.app.status) + "</td>"] };
        }
        function group(title, sub, list, headers, row) {
          return list.length ? ctx.card(title + " (" + list.length + ")", sub, ctx.sortableTable(headers, list.map(row))) : "";
        }
        ctx.root.innerHTML = groups.length
          ? group("Live", "On the App Store now. Click an app to open its page.", live, [
              { label: "App" }, { label: "Downloads", num: true }, { label: "Net revenue", num: true }, { label: "Rating", num: true }
            ].concat(hasCrash ? [{ label: "Crash-free", num: true }] : []), liveRow) +
            group("In review", "With Apple, approved and waiting for release, or almost ready to send.", review, [{ label: "App" }, { label: "Status" }], plainRow) +
            group("Coming soon", "Still being made.", soon, [{ label: "App" }, { label: "Status" }], plainRow)
          : ctx.empty("No apps to show", "No apps are assigned to this account yet.", null);
        ctx.root.querySelectorAll(".p-card").forEach(function (card) { ctx.bindTable(card); });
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
        if (!app || !ctx.P.canAccessApp(ctx.user, slug)) {
          ctx.root.innerHTML = ctx.empty("You can't see this app", "It does not exist, or it is not assigned to this account.", "/portal/apps.html");
          return;
        }
        var rows = (ctx.data.appDaily || []).filter(function (r) { return r.app_slug === slug; });
        var prev = (ctx.data.appDailyPrev || []).filter(function (r) { return r.app_slug === slug; });
        var t = ctx.M.totals(rows);
        var group = ctx.M.byApp(rows, [app])[0];
        var tab = new URLSearchParams(window.location.search).get("tab") || "summary";
        var store = app.appStoreUrl ? '<a class="p-btn p-btn-amber p-btn-sm" href="' + ctx.esc(app.appStoreUrl) + '" target="_blank" rel="noopener">Open App Store</a>' : "";
        var head = '<div class="app-hero"><img src="' + ctx.esc(app.icon) + '" alt="" onerror="this.src=\'/assets/logo.svg\'"><div><p class="eyebrow">App</p><h1>' + ctx.esc(app.name) + "</h1><p>" +
          ctx.statusPill(app.status) + " " +
          (group.rating.state === "ok" ? ("Rating " + Number(group.rating.rating).toFixed(1)) : (group.rating.state === "empty" ? "No ratings yet" : "No ratings yet")) +
          (group.crash.state === "ok" ? (" · Crash-free " + ctx.P.fmtPct(group.crash.value)) : "") +
          (app.releaseCheckedAt ? (" · Status checked " + ctx.fmtWhen(app.releaseCheckedAt)) : "") +
          "</p></div>" + '<div class="app-hero-actions">' + store + '<span id="webGameBtn"></span></div></div>';
        var tabs = ["summary", "revenue", "ads", "retention", "web", "game", "reports"];
        var labels = { summary: "Summary", revenue: "Revenue", ads: "Ads", retention: "Players", web: "Website", game: "Web game", reports: "Reports" };
        var q = new URLSearchParams(window.location.search);
        var tabBar = '<div class="lens-tabs" id="appTabs">' + tabs.map(function (id) {
          q.set("tab", id);
          return '<a class="lens-tab' + (tab === id ? " active" : "") + '" href="?' + ctx.esc(q.toString()) + '">' + labels[id] + "</a>";
        }).join("") + "</div>";
        var body = renderTab(ctx, tab, app, rows, prev, t, group);
        ctx.root.innerHTML = head + tabBar + body;
        if (tab === "summary" || tab === "revenue" || tab === "ads") paint(ctx, tab, rows, t);
        if (tab === "reports") loadAppReports(ctx, app);
        loadWebGame(ctx, app, tab === "game");
      }
    });
  }

  function ratingText(rating) {
    if (!rating || rating.state === "none") return "No ratings yet";
    if (rating.state !== "ok") return "No ratings yet";
    var n = Number(rating.rating);
    var count = rating.reviews || 0;
    if (!isFinite(n) || n <= 0) return "No ratings yet";
    return n.toFixed(1) + " · " + count + (count === 1 ? " rating" : " ratings");
  }

  function reviewsCard(ctx, group) {
    var rating = group.rating || { state: "none", items: [] };
    if (rating.state === "none") {
      return ctx.empty("No reviews yet", "Ratings and reviews show here once the app has some.", "/portal/settings.html#sync");
    }
    if (rating.state === "empty") {
      return '<div class="p-card-head"><div><h2>Reviews</h2><p class="p-card-sub">Apple has no ratings for this app yet.</p></div></div><p>No ratings yet.</p>';
    }
    var items = rating.items || [];
    var count = rating.reviews || 0;
    var summary = Number(rating.rating).toFixed(1) + " from " + ctx.P.fmtInt(count) + (count === 1 ? " rating" : " ratings") + ".";
    var head = '<div class="p-card-head"><div><h2>Reviews</h2><p class="p-card-sub">' + ctx.esc(summary) + "</p></div></div>";
    if (!items.length) return head + '<p class="p-card-sub">No written reviews yet.</p>';
    var list = '<ul class="review-list">' + items.map(function (rev) {
      var when = rev.updated ? ctx.fmtDay(rev.updated, true) : "";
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
      return ctx.card("Players", "Only counts days Apple reported players for.",
        '<div class="kpi-grid">' +
        ctx.kpi({ label: "Daily players", value: group.dau == null ? "—" : P.fmtInt(group.dau), sub: "Average a day" }) +
        ctx.kpi({ label: "Back the next day", value: group.d1 == null ? "—" : P.fmtPct(group.d1), sub: "Share of new players" }) +
        ctx.kpi({ label: "Back after a week", value: group.d7 == null ? "—" : P.fmtPct(group.d7), sub: "Share of new players" }) +
        ctx.kpi({ label: "Earned per daily player", value: group.arpdau == null ? "—" : ("$" + group.arpdau.toFixed(3)), sub: "Net revenue divided by daily players" }) +
        "</div>");
    }
    if (tab === "web") {
      var site = M.siteTotals(ctx.data.siteDaily, app.slug), before = M.siteTotals(ctx.data.siteDailyPrev, app.slug);
      if (!site.sessions && !site.pageviews) return ctx.empty("No website visits", "Nobody opened this app's page on guidnic.com on these dates.", null);
      return ctx.card("Website visits", "Visits to this app's page on guidnic.com.",
        '<div class="kpi-grid">' +
        ctx.kpi({ label: "Visits", value: P.fmtInt(site.sessions), sub: P.fmtInt(site.pageviews) + " pages viewed", deltaHtml: ctx.deltaHtml(M.delta(site.sessions, before.sessions)) }) +
        ctx.kpi({ label: "App Store clicks", value: P.fmtInt(site.clicks), sub: "From the website", deltaHtml: ctx.deltaHtml(M.delta(site.clicks, before.clicks)) }) +
        ctx.kpi({ label: "Clicked through", value: site.ctr == null ? "—" : P.fmtPct(site.ctr), sub: "Clicks for every 100 visits", deltaHtml: ctx.deltaHtml(M.delta(site.ctr, before.ctr)) }) +
        "</div>");
    }
    if (tab === "game") {
      return '<div id="webGameStats"><p class="p-card-sub">Loading web game numbers…</p></div>';
    }
    if (tab === "reports") {
      return '<div id="appReports">' + '<p class="p-card-sub">Loading reports…</p>' + "</div>";
    }
    if (tab === "ads") {
      if (!t.ad.imps && !t.ad.req) return ctx.awaiting("connect");
      return ctx.card("Ads", "From Google AdMob. Days without ads stay blank.",
        '<div class="kpi-grid">' +
        ctx.kpi({ label: "Ad earnings", value: P.fmtMoney(t.ad.earn), sub: P.fmtInt(t.ad.imps) + " ads shown", deltaHtml: ctx.deltaHtml(M.delta(t.ad.earn, M.totals(prev).ad.earn)) }) +
        ctx.kpi({ label: "Earned per 1,000 ads", value: t.rates.ecpm == null ? "—" : ("$" + t.rates.ecpm.toFixed(2)), awaiting: t.ad.imps ? null : "Awaiting data", sub: "Also called eCPM" }) +
        ctx.kpi({ label: "Requests filled", value: t.rates.match == null ? "—" : P.fmtPct(t.rates.match), awaiting: t.ad.req ? null : "Awaiting data", sub: t.ad.req ? ("Google had an ad for " + P.fmtInt(t.ad.matched) + " of " + P.fmtInt(t.ad.req)) : "" }) +
        ctx.kpi({ label: "Ads shown", value: t.rates.show == null ? "—" : P.fmtPct(t.rates.show), awaiting: t.ad.matched ? null : "Awaiting data", sub: "Share of filled requests players saw" }) +
        "</div>" + ctx.chartBox("chApp"));
    }
    if (!t.hasRows && tab !== "summary") return ctx.awaiting("connect");
    var revenueMix = t.ad.earn + t.iapNet;
    var summary = '<div class="kpi-grid">' +
      ctx.kpi({ label: "Net revenue", value: t.hasRows ? P.fmtMoney(t.net) : "—", awaiting: t.hasRows ? null : "Awaiting data", sub: "Purchases and ads", deltaHtml: t.hasRows ? ctx.deltaHtml(M.delta(t.net, M.totals(prev).net)) : "" }) +
      ctx.kpi({ label: "Downloads", value: t.hasRows ? P.fmtInt(t.downloads) : "—", awaiting: t.hasRows ? null : "Awaiting data", sub: "First-time downloads", deltaHtml: t.hasRows ? ctx.deltaHtml(M.delta(t.downloads, M.totals(prev).downloads)) : "" }) +
      ctx.kpi({ label: "Earned per daily player", awaiting: group.arpdau == null ? "Waiting on Apple" : null, value: group.arpdau == null ? "" : ("$" + group.arpdau.toFixed(3)), sub: "Shows once Apple shares player counts" }) +
      ctx.kpi({ label: "Back the next day", awaiting: group.d1 == null ? "Waiting on Apple" : null, value: group.d1 == null ? "" : P.fmtPct(group.d1), sub: "Share of new players" }) +
      ctx.kpi({ label: "Rating", awaiting: group.rating.state === "ok" ? null : (group.rating.state === "empty" ? "No ratings yet" : "No ratings yet"), value: group.rating.state === "ok" ? Number(group.rating.rating).toFixed(1) : "", sub: group.rating.state === "ok" ? (P.fmtInt(group.rating.reviews || 0) + ((group.rating.reviews || 0) === 1 ? " rating" : " ratings")) : (group.rating.state === "empty" ? "Apple has no ratings for this app yet." : "Shows once people rate the app") }) +
      "</div>";
    if (tab === "revenue") {
      summary += ctx.card("Net revenue by day", "Purchases and ads, after Apple's cut.", ctx.chartBox("chApp") + window.GuidnicPortalUI.blankDaysNote(ctx, ctx.data));
      summary += '<div class="panel-grid"><div class="p-card col-6"><div class="p-card-head"><div><h2>Where it came from</h2></div></div>' +
        (revenueMix ? ('<p>Ads ' + P.fmtMoney(t.ad.earn) + " · In-app purchases " + P.fmtMoney(t.iapNet) + "</p>") : ctx.empty("No revenue", "No ads or purchases earned money on these dates.", null)) +
        "</div><div class=\"p-card col-6\">" + (Object.keys(group.sku).length ? "<h2>Purchases sold</h2><p>" + Object.keys(group.sku).map(function (k) { return ctx.esc(k) + ": " + P.fmtInt(group.sku[k]); }).join("<br>") + "</p>" : ctx.empty("No purchases", "Nobody bought anything in this app on these dates.", null)) + "</div></div>";
      return summary;
    }
    summary += ctx.card("Day by day", "", '<div class="seg-control" id="appMetric"><button type="button" data-m="net" class="active">Net revenue</button><button type="button" data-m="dl">Downloads</button><button type="button" data-m="imps">Ads shown</button></div>' + ctx.chartBox("chApp") + window.GuidnicPortalUI.blankDaysNote(ctx, ctx.data));
    summary += '<div class="panel-grid"><div class="p-card col-6"><div class="p-card-head"><div><h2>Release status</h2></div></div><p>' + ctx.statusPill(app.status) + (app.appStoreId ? (" · App Store ID " + ctx.esc(app.appStoreId)) : "") + "</p>" +
      (app.releaseCheckedAt ? '<p class="p-card-sub">Checked with Apple ' + ctx.esc(ctx.fmtWhen(app.releaseCheckedAt)) + "</p>" : "") + "</div>" +
      '<div class="p-card col-6">' + reviewsCard(ctx, group) + "</div></div>";
    return summary;
  }

  function loadAppReports(ctx, app) {
    var box = document.getElementById("appReports");
    var all = '<a class="p-btn p-btn-ghost p-btn-sm" href="/portal/reports.html?app=' + encodeURIComponent(app.slug) + '">Open Reports</a>';
    ctx.P.fetchReports(ctx.user).then(function (rows) {
      var list = (rows || []).filter(function (r) { return r.app_slug === app.slug && ctx.P.canReadReport(ctx.user, r); })
        .sort(function (a, b) { return String(a.created_at) < String(b.created_at) ? 1 : -1; });
      box.innerHTML = ctx.card("Reports about " + app.name, list.length ? "Newest first. Reply on the Reports page." : "", list.length
        ? list.map(function (r) {
            return '<article class="insight-item"><strong>' + ctx.esc(r.title) + '</strong><p class="report-body">' + ctx.esc(r.body) + '</p><p class="p-card-sub">' +
              ctx.esc([r.priority, r.author_name, ctx.fmtWhen(r.created_at)].filter(Boolean).join(" · ")) + "</p></article>";
          }).join("")
        : '<p class="p-card-sub">Nobody has written a report about this app yet.</p>', all);
    }).catch(function (err) {
      box.innerHTML = ctx.empty("Reports could not load", err.message || "Try refreshing the page.", null);
    });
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
          statsBox.innerHTML = ctx.empty("No web game", app.name + " has no browser version yet.", null);
          return;
        }
        return renderWebGameStats(ctx, sb, g, statsBox);
      });
    }).catch(function (err) {
      if (slot) slot.innerHTML = '<button type="button" class="p-btn p-btn-ghost p-btn-sm" disabled title="' + ctx.esc(err.message || "") + '">Web game unavailable</button>';
      if (statsBox) statsBox.innerHTML = ctx.empty("Web game numbers could not load", err.message || "Try refreshing the page.", null);
    });
  }

  function webGameButton(ctx, g) {
    if (!g) return '<button type="button" class="p-btn p-btn-ghost p-btn-sm" disabled title="This app has no browser version.">No web game</button>';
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
      var gate = g.hosting === "site" ? "Open to everyone" : (g.is_public ? "Open to everyone" : "Admins only");
      var compRate = t.starts ? (t.completes / t.starts) * 100 : null;
      var ctr = t.plays ? (t.store_clicks / t.plays) * 100 : null;
      var html = '<div class="kpi-grid">' +
        ctx.kpi({ label: "Plays", value: P.fmtInt(t.plays || 0), sub: "Visits that opened the game" }) +
        ctx.kpi({ label: "Unique players", value: t.visitors ? P.fmtInt(t.visitors) : "—", sub: t.visitors ? "Different browsers" : "Counted from Dec 17 on" }) +
        ctx.kpi({ label: "Average visit", value: fmtSecs(t.avg_seconds), sub: t.timed_sessions ? ("Visible play time · " + P.fmtInt(t.timed_sessions) + " timed visits") : "Counted from Dec 17 on" }) +
        ctx.kpi({ label: "Games started → finished", value: P.fmtInt(t.starts || 0) + " → " + P.fmtInt(t.completes || 0), sub: compRate == null ? "Counted by the game" : (P.fmtPct(compRate) + " finished") }) +
        ctx.kpi({ label: "App Store clicks", value: P.fmtInt(t.store_clicks || 0), sub: ctr == null ? "From the web game" : (P.fmtPct(ctr) + " of plays") }) +
        "</div>" +
        ctx.card("Daily plays", "Eastern time. " + ctx.esc(g.name) + " · " + ctx.esc(gate) + ". Team devices are not counted.", ctx.chartBox("chWebGame")) +
        '<div class="panel-grid">' +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>Where players came from</h2><p class="p-card-sub">The site that sent them.</p></div></div>' +
            miniTable(ctx, ["Site", "Visits"], (d.referrers || []).map(function (r) { return [r.host, r.sessions]; })) + "</div>" +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>Campaign links</h2><p class="p-card-sub">Visits from links tagged with a source name.</p></div></div>' +
            miniTable(ctx, ["Source", "Visits"], (d.sources || []).map(function (r) { return [r.source, r.sessions]; })) + "</div>" +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>Devices</h2></div></div>' +
            miniTable(ctx, ["Device", "Visits"], (d.devices || []).map(function (r) { return [r.device, r.sessions]; })) + "</div>" +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>App Store clicks by link</h2><p class="p-card-sub">Which link in the game was clicked.</p></div></div>' +
            miniTable(ctx, ["Link", "Clicks"], (d.clicks_by_ct || []).map(function (r) { return [r.ct, r.n]; })) + "</div>" +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>Levels &amp; modes</h2><p class="p-card-sub">Games started and finished in each.</p></div></div>' +
            miniTable(ctx, ["Level or mode", "Started", "Finished"], (d.levels || []).map(function (r) { return [r.level, r.starts, r.completes]; })) + "</div>" +
          '<div class="p-card col-6"><div class="p-card-head"><div><h2>Countries</h2></div></div>' +
            miniTable(ctx, ["Country", "Visits"], (d.countries || []).map(function (r) { return [ctx.countryName(r.country), r.sessions]; })) + "</div>" +
        "</div>";
      box.innerHTML = html;
      var byDay = {};
      (d.daily || []).forEach(function (r) { byDay[String(r.day).slice(0, 10)] = r; });
      function col(k) { return dates.map(function (day) { return byDay[day] ? Number(byDay[day][k] || 0) : 0; }); }
      ctx.lineOrBar("chWebGame", ctx.dayLabels(dates), [
        { label: "Plays", data: col("plays"), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.12)", fill: true, tension: 0 },
        { label: "Finished", data: col("completes"), borderColor: "#1d9b72", fill: false, tension: 0 },
        { label: "App Store clicks", data: col("store_clicks"), borderColor: "#e35d3f", fill: false, tension: 0 }
      ]);
    }).catch(function (err) {
      box.innerHTML = ctx.empty("Web game numbers could not load", err.message || "Try refreshing the page.", null);
    });
  }

  function paint(ctx, tab, rows, t) {
    var dates = (ctx.data.window && ctx.data.window.dates) || [];
    var labels = ctx.dayLabels(dates);
    var M = ctx.M;
    if (tab === "ads") {
      ctx.lineOrBar("chApp", labels, [{
        label: "Earned per 1,000 ads",
        data: M.align(dates, rows, function (day) {
          var ad = { req: 0, matched: 0, imps: 0, clicks: 0, earn: 0 };
          day.forEach(function (r) { M.addAd(ad, M.adFromRow(r)); });
          return ad.imps ? (ad.earn / ad.imps) * 1000 : null;
        }),
        borderColor: "#158f77", fill: false
      }], { fmt: "money" });
      return;
    }
    var metric = "net";
    function draw() {
      var data = metric === "dl"
        ? M.align(dates, rows, function (day) { return M.sum(day, "downloads"); })
        : metric === "imps"
          ? M.align(dates, rows, function (day) { return M.sum(day, "ad_impressions"); })
          : M.align(dates, rows, function (day) { return M.sum(day, "iap_net_revenue") + M.sum(day, "ad_revenue"); });
      ctx.lineOrBar("chApp", labels, [{ label: metric === "dl" ? "Downloads" : metric === "imps" ? "Ads shown" : "Net revenue", data: data, borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.12)", fill: true }], {
        fmt: metric === "net" ? "money" : "count"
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
