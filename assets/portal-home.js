(function () {
  var UI = window.GuidnicPortalUI;
  UI.boot({
    page: "home",
    charts: true,
    render: function (ctx) {
      var P = ctx.P, M = ctx.M, data = ctx.data, f = ctx.filters;
      var rows = ctx.filterRows(data.appDaily, f.app);
      var prev = ctx.filterRows(data.appDailyPrev, f.app);
      var t = M.totals(rows);
      var tp = M.totals(prev);
      var site = M.siteTotals(data.siteDaily, f.app);
      var sitePrev = M.siteTotals(data.siteDailyPrev, f.app);
      var dates = (data.window && data.window.dates) || [];
      var labels = ctx.dayLabels(dates);
      var netSeries = M.align(dates, rows, function (day) { return M.sum(day, "iap_net_revenue") + M.sum(day, "ad_revenue"); });
      var dlSeries = M.align(dates, rows, function (day) { return M.sum(day, "downloads"); });
      var impSeries = M.align(dates, rows, function (day) { return M.sum(day, "ad_impressions"); });
      var apps = M.byApp(rows, f.app === "all" ? ctx.apps : ctx.apps.filter(function (a) { return a.slug === f.app; }));
      var socialViews = socialViewTotal(data);
      var socialPrev = socialViewTotal({ fbDaily: data.fbDailyPrev, tiktokDaily: data.tiktokDailyPrev, ytDaily: data.ytDailyPrev, instagramDaily: data.instagramDailyPrev });

      var kpis = "";
      if (!t.hasRows && !(data.errors || []).some(function (e) { return e.source === "App Store / AdMob"; })) {
        kpis += ctx.kpi({ label: "Net revenue", awaiting: "Awaiting data", sub: "No sales or ad numbers for these dates." });
        kpis += ctx.kpi({ label: "Downloads", awaiting: "Awaiting data", sub: "Apple has not sent reports for these dates." });
        kpis += ctx.kpi({ label: "Earned per 1,000 ads", awaiting: "Awaiting data", sub: "No ads were shown on these dates." });
      } else if (t.hasRows) {
        kpis += ctx.kpi({
          label: "Net revenue",
          value: P.fmtMoney(t.net),
          sub: "Purchases and ads, after Apple's cut",
          deltaHtml: ctx.deltaHtml(M.delta(t.net, tp.hasRows ? tp.net : null)),
          spark: ctx.spark(netSeries)
        });
        kpis += ctx.kpi({
          label: "Downloads",
          value: P.fmtInt(t.downloads),
          sub: "First-time App Store downloads",
          deltaHtml: ctx.deltaHtml(M.delta(t.downloads, tp.hasRows ? tp.downloads : null)),
          spark: ctx.spark(dlSeries)
        });
        kpis += ctx.kpi({
          label: "Earned per 1,000 ads",
          value: t.rates.ecpm == null ? "—" : ("$" + t.rates.ecpm.toFixed(2)),
          awaiting: t.ad.imps ? null : "Awaiting data",
          sub: t.ad.imps ? (P.fmtInt(t.ad.imps) + (t.ad.imps === 1 ? " ad shown" : " ads shown")) : "No ads were shown on these dates.",
          deltaHtml: t.rates.ecpm == null ? "" : ctx.deltaHtml(M.delta(t.rates.ecpm, tp.rates.ecpm)),
          spark: ctx.spark(M.align(dates, rows, function (day) {
            var ad = { req: 0, matched: 0, imps: 0, clicks: 0, earn: 0 };
            day.forEach(function (r) { M.addAd(ad, M.adFromRow(r)); });
            return ad.imps ? (ad.earn / ad.imps) * 1000 : null;
          }))
        });
      }
      kpis += ctx.kpi({
        label: "Website to App Store",
        value: site.sessions ? (P.fmtPct(site.ctr) ) : "—",
        awaiting: site.sessions || site.pageviews ? null : "Awaiting data",
        sub: site.sessions ? (P.fmtInt(site.clicks) + " App Store clicks from " + P.fmtInt(site.sessions) + " visits") : "No website visits on these dates.",
        deltaHtml: site.ctr == null ? "" : ctx.deltaHtml(M.delta(site.ctr, sitePrev.ctr))
      });
      if (socialViews.connected) {
        kpis += ctx.kpi({
          label: "Social views",
          value: P.fmtInt(socialViews.views),
          sub: (f.app === "all" ? "" : "All apps · ") + socialViews.label,
          deltaHtml: ctx.deltaHtml(M.delta(socialViews.views, socialPrev.connected ? socialPrev.views : null)),
          spark: ctx.spark(socialViews.series(dates))
        });
      } else if (P.canAccessAnySocial(ctx.user)) {
        kpis += ctx.kpi({ label: "Social views", awaiting: "Not connected", sub: "No views recorded for these dates." });
      }

      var attention = buildAttention(ctx, rows, t, data);
      var attentionHtml = '<div class="attention-list">' + (attention.length ? attention.map(function (item) {
        return '<a class="attention-item" href="' + ctx.esc(item.href) + '"><strong>' + ctx.esc(item.title) + '</strong><span>' + ctx.esc(item.detail) + "</span></a>";
      }).join("") : '<p class="p-card-sub">Nothing needs a closer look right now.</p>') + "</div>";

      var metric = "net";
      var root = ctx.root;
      root.innerHTML =
        '<div class="kpi-grid">' + kpis + "</div>" +
        '<div id="socialToday"></div>' +
        '<div class="panel-grid">' +
          '<div class="p-card col-8"><div class="p-card-head"><div><h2>Revenue and downloads by day</h2>' +
          '<p class="p-card-sub">' + ctx.esc(rangeLabel(ctx, data)) + ", Eastern time. The newest day or two can be missing until Apple reports them.</p></div>" +
          '<div class="seg-control" id="homeMetric"><button type="button" data-m="net" class="active">Net revenue</button><button type="button" data-m="dl">Downloads</button><button type="button" data-m="imps">Ads shown</button></div></div>' +
          ctx.chartBox("chHome", true) + blankNote(ctx, data) +
          '<div class="chart-type-slot"><div class="seg-control" id="homeType"><button type="button" data-t="line" class="active">Line</button><button type="button" data-t="bar">Bar</button></div></div></div>' +
          '<div class="p-card col-4"><div class="p-card-head"><div><h2>Needs attention</h2><p class="p-card-sub">Things worth checking</p></div></div>' + attentionHtml + "</div>" +
        "</div>" +
        appTable(ctx, apps, data) +
        marketingStrip(ctx, data);

      var chartType = "line";
      function paint() {
        var series = metric === "dl" ? dlSeries : metric === "imps" ? impSeries : netSeries;
        var label = metric === "dl" ? "Downloads" : metric === "imps" ? "Ads shown" : "Net revenue";
        ctx.lineOrBar("chHome", labels, [{
          label: label,
          data: series,
          borderColor: "#14233a",
          backgroundColor: metric === "net" ? "rgba(20,35,58,0.16)" : "rgba(242,165,31,0.35)",
          fill: chartType === "line"
        }], {
          type: chartType,
          fmt: metric === "net" ? "money" : "count"
        });
      }
      paint();
      document.getElementById("homeMetric").addEventListener("click", function (e) {
        var b = e.target.closest("button[data-m]");
        if (!b) return;
        metric = b.getAttribute("data-m");
        document.querySelectorAll("#homeMetric button").forEach(function (x) { x.classList.toggle("active", x === b); });
        paint();
      });
      document.getElementById("homeType").addEventListener("click", function (e) {
        var b = e.target.closest("button[data-t]");
        if (!b) return;
        chartType = b.getAttribute("data-t");
        document.querySelectorAll("#homeType button").forEach(function (x) { x.classList.toggle("active", x === b); });
        paint();
      });
      ctx.bindTable(root);
      window.GuidnicToday.fill(ctx, document.getElementById("socialToday"), ["guidnic", "mtw", "tla"]);
    }
  });

  function rangeLabel(ctx, data) {
    var w = data.window;
    return w ? (ctx.fmtDay(w.start, true) + " to " + ctx.fmtDay(w.end, true)) : "";
  }

  function blankNote(ctx, data) {
    return window.GuidnicPortalUI.blankDaysNote(ctx, data);
  }

  function socialViewTotal(data) {
    var parts = [];
    function add(rows, label, key) {
      if (!rows || !rows.length) return;
      if (!window.GuidnicMetrics.hasSignal(rows, key)) return;
      parts.push({ label: label, rows: rows, key: key, views: window.GuidnicMetrics.sum(rows, key) });
    }
    add(data.fbDaily, "Facebook", "views");
    add(data.tiktokDaily, "TikTok", "views");
    add(data.ytDaily, "YouTube", "views");
    add(data.instagramDaily, "Instagram", "views");
    if (!parts.length) return { connected: false, views: 0, label: "", series: function () { return []; } };
    return {
      connected: true,
      views: parts.reduce(function (n, p) { return n + p.views; }, 0),
      label: parts.map(function (p) { return p.label; }).join(" + "),
      series: function (dates) {
        return window.GuidnicMetrics.align(dates, parts.reduce(function (all, p) { return all.concat(p.rows); }, []), function (day) {
          return day.reduce(function (n, r) { return n + (window.GuidnicMetrics.num(r.views) || 0); }, 0);
        });
      }
    };
  }

  function buildAttention(ctx, rows, t, data) {
    var items = [];
    if (t.hasRows && (t.appleAwaiting || t.crash.state === "none")) {
      items.push({ title: "Apple has not sent player data yet", detail: "Daily players, return rates and crash numbers stay empty until enough people use the apps.", href: "/portal/settings.html#sync" });
    }
    syncNotes(ctx).forEach(function (n) { items.push(n); });
    if (t.ad.req >= 20 && t.rates.match != null && t.rates.match < 50) {
      items.push({ title: "Many ad requests went unfilled", detail: "Google had an ad ready for only " + t.rates.match.toFixed(1) + "% of " + ctx.P.fmtInt(t.ad.req) + " requests.", href: "/portal/revenue.html" });
    }
    (ctx.health && ctx.health.sources || []).forEach(function (s) {
      if (s.optional || s.error === "Sample data" || (ctx.health && ctx.health.fixture)) return;
      if (s.stale) items.push({ title: s.label + " is older than 36 hours", detail: s.at ? ("Last update " + ctx.fmtWhen(s.at)) : "No recent update.", href: "/portal/settings.html#sync" });
      else if (s.waiting) items.push({ title: s.label + " is waiting for Google approval", detail: s.error, href: "/portal/settings.html#sync" });
      else if (!s.ok && s.id !== "appstore") items.push({ title: s.label + " is not connected", detail: s.error || "No numbers have arrived.", href: "/portal/settings.html#sync" });
    });
    if (data.ytDaily && data.ytDaily.length && window.GuidnicMetrics.allEmpty(data.ytDaily, function (r) { return r.watch_minutes; }) && window.GuidnicMetrics.allEmpty(data.ytDaily, function (r) { return r.subscribers_gained; })) {
      items.push({ title: "YouTube Analytics is not connected", detail: "Subscriber totals still update. Watch time and new subscribers are empty.", href: "/portal/settings.html#sync" });
    }
    (ctx.health && ctx.health.pending || []).forEach(function (p) {
      items.push({ title: "Account waiting on inbox verification", detail: p.full_name || "A team account", href: "/portal/settings.html#team" });
    });
    var seen = {};
    return items.filter(function (item) {
      if (seen[item.title]) return false;
      seen[item.title] = true;
      return true;
    }).slice(0, 6);
  }

  // Setup gaps the latest daily sync reported: apps the portal doesn't know, missing Apple report requests.
  function syncNotes(ctx) {
    var notes = [], found = {};
    ((ctx.health && ctx.health.syncLogs) || []).forEach(function (log) {
      var det = log.details;
      if (typeof det === "string") { try { det = JSON.parse(det); } catch (e) { det = null; } }
      ((det && Array.isArray(det.results)) ? det.results : []).forEach(function (r) {
        if (!r || found[r.source]) return;
        if (r.source === "app_store_connect") {
          found[r.source] = true;
          (r.asc_apps_not_in_portal || []).forEach(function (id) {
            notes.push({ title: "An App Store app is missing here", detail: id + " is in App Store Connect but not in this portal, so its sales are not counted.", href: "/portal/settings.html#catalog" });
          });
        } else if (r.source === "app_store_analytics" && r.per_app) {
          found[r.source] = true;
          Object.keys(r.per_app).forEach(function (slug) {
            if (!/no ongoing report request/i.test(r.per_app[slug])) return;
            var app = ctx.P.itemBySlug(slug);
            notes.push({ title: (app ? app.name : slug) + " needs an Apple report request", detail: "Until it is set up once, Apple will not send player data for this app.", href: "/portal/settings.html#sync" });
          });
        }
      });
    });
    return notes;
  }

  function ratingText(rating) {
    if (!rating || rating.state === "none") return "No ratings yet";
    if (rating.state !== "ok") return "No ratings yet";
    var n = Number(rating.rating);
    var count = rating.reviews || 0;
    if (!isFinite(n) || n <= 0) return "No ratings yet";
    return n.toFixed(1) + " · " + count + (count === 1 ? " rating" : " ratings");
  }

  // Live apps only. The Apps page lists the rest. Picking one app in the filter always shows it.
  function appTable(ctx, apps, data) {
    var P = ctx.P;
    var site = {};
    (data.siteDaily || []).forEach(function (s) {
      Object.keys(s.by_app || {}).forEach(function (slug) {
        if (!site[slug]) site[slug] = { sessions: 0, clicks: 0 };
        site[slug].sessions += s.by_app[slug].visitors || 0;
        site[slug].clicks += s.by_app[slug].clicks || 0;
      });
    });
    var shown = ctx.filters.app === "all" ? apps.filter(function (g) { return /live/i.test(g.app.status || ""); }) : apps;
    var records = shown.map(function (g) {
      var ctr = site[g.app.slug] && site[g.app.slug].sessions ? (site[g.app.slug].clicks / site[g.app.slug].sessions) * 100 : null;
      var href = ctx.appHref(g.app.slug);
      return {
        href: href,
        cells: [
          window.GuidnicPortalUI.appCell(ctx, g.app, href),
          numCell(g.hasRows ? P.fmtInt(g.downloads) : "—", g.hasRows ? g.downloads : ""),
          numCell(g.hasRows ? P.fmtMoney(g.net) : "—", g.hasRows ? g.net : ""),
          numCell(ratingText(g.rating), g.rating && g.rating.state === "ok" ? g.rating.rating : ""),
          numCell(g.ecpm == null ? "—" : P.fmtMoney(g.ecpm), g.ecpm == null ? "" : g.ecpm),
          numCell(ctr == null ? "—" : P.fmtPct(ctr), ctr == null ? "" : ctr)
        ]
      };
    });
    var all = '<a class="p-btn p-btn-ghost p-btn-sm" href="' + ctx.esc(ctx.link("/portal/apps.html")) + '">See all ' + ctx.apps.length + " apps</a>";
    return ctx.card(ctx.filters.app === "all" ? "Live apps" : "This app", "Click an app to open its page. Click a heading to sort.",
      records.length ? ctx.sortableTable([
        { label: "App" }, { label: "Downloads", num: true }, { label: "Net revenue", num: true }, { label: "Rating", num: true },
        { label: "Per 1,000 ads", num: true }, { label: "Website to store", num: true }
      ], records) : ctx.empty("No live apps yet", "Apps show here once they are on the App Store.", null), all);
  }

  function numCell(text, sort) {
    return '<td class="num" data-sort="' + String(sort == null ? "" : sort).replace(/"/g, "") + '">' + text + "</td>";
  }

  function marketingStrip(ctx, data) {
    if (!ctx.P.canAccessAnySocial(ctx.user)) return "";
    var blocks = [];
    function top(videos, label, hash) {
      var list = (videos || []).slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
      var v = list[0];
      var title = v ? (v.title || v.caption || "Open channel") : "Open channel";
      var meta = v ? (ctx.P.fmtInt(v.views || 0) + " views") : "View the channel";
      blocks.push('<a class="market-mini" href="' + ctx.esc(ctx.link("/portal/social.html", "#" + hash)) + '"><span>' + ctx.esc(label) + "</span><strong>" + ctx.esc(title) + "</strong><em>" + ctx.esc(meta) + " ›</em></a>");
    }
    if (ctx.P.canAccessFacebook(ctx.user)) top(data.fbPosts, "Facebook", "facebook");
    if (ctx.P.canAccessTikTok(ctx.user)) top(data.tiktokVideos, "TikTok", "tiktok");
    if (ctx.P.canAccessYouTube(ctx.user)) {
      var thisYear = String(new Date().getFullYear());
      var ytThisYear = (data.ytVideos || []).filter(function (v) {
        return String((v && v.published_at) || "").slice(0, 4) === thisYear;
      });
      top(ytThisYear, "YouTube (" + thisYear + ")", "youtube");
    }
    if (!blocks.length) return ctx.card("Top posts", "The most viewed post on each account.", ctx.empty("Not connected", "There are no posts yet for the accounts you can see.", "/portal/settings.html#sync"));
    return ctx.card("Top posts", "The most viewed post on each account.", '<div class="market-row">' + blocks.join("") + '</div>');
  }
})();
