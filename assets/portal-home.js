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
      var labels = dates.map(function (d) { return d.slice(5); });
      var netSeries = M.align(dates, rows, function (day) { return M.sum(day, "iap_net_revenue") + M.sum(day, "ad_revenue"); });
      var dlSeries = M.align(dates, rows, function (day) { return M.sum(day, "downloads"); });
      var impSeries = M.align(dates, rows, function (day) { return M.sum(day, "ad_impressions"); });
      var apps = M.byApp(rows, f.app === "all" ? ctx.apps : ctx.apps.filter(function (a) { return a.slug === f.app; }));
      var socialViews = socialViewTotal(data);
      var socialPrev = socialViewTotal({ fbDaily: data.fbDailyPrev, tiktokDaily: data.tiktokDailyPrev, ytDaily: data.ytDailyPrev, instagramDaily: data.instagramDailyPrev });

      var kpis = "";
      if (!t.hasRows && !(data.errors || []).some(function (e) { return e.source === "App Store / AdMob"; })) {
        kpis += ctx.kpi({ label: "Net revenue", awaiting: "Awaiting data", sub: "No App Store or AdMob rows in this range." });
        kpis += ctx.kpi({ label: "Downloads", awaiting: "Awaiting data", sub: "Sales reports have not landed for these days." });
        kpis += ctx.kpi({ label: "Ad eCPM", awaiting: "Awaiting data", sub: "No ad impressions in this range." });
      } else if (t.hasRows) {
        kpis += ctx.kpi({
          label: "Net revenue",
          value: P.fmtMoney(t.net),
          sub: "IAP proceeds + AdMob",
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
          label: "Ad eCPM",
          value: t.rates.ecpm == null ? "—" : ("$" + t.rates.ecpm.toFixed(2)),
          awaiting: t.ad.imps ? null : "Awaiting data",
          sub: t.ad.imps ? (P.fmtInt(t.ad.imps) + " impressions") : "No impressions in this range.",
          deltaHtml: t.rates.ecpm == null ? "" : ctx.deltaHtml(M.delta(t.rates.ecpm, tp.rates.ecpm)),
          spark: ctx.spark(M.align(dates, rows, function (day) {
            var ad = { req: 0, matched: 0, imps: 0, clicks: 0, earn: 0 };
            day.forEach(function (r) { M.addAd(ad, M.adFromRow(r)); });
            return ad.imps ? (ad.earn / ad.imps) * 1000 : null;
          }))
        });
      }
      kpis += ctx.kpi({
        label: "Site → Store",
        value: site.sessions ? (P.fmtPct(site.ctr) ) : "—",
        awaiting: site.sessions || site.pageviews ? null : "Awaiting data",
        sub: site.sessions ? (P.fmtInt(site.sessions) + " sessions · " + P.fmtInt(site.clicks) + " store clicks") : "No site sessions in this range.",
        deltaHtml: site.ctr == null ? "" : ctx.deltaHtml(M.delta(site.ctr, sitePrev.ctr))
      });
      if (socialViews.connected) {
        kpis += ctx.kpi({
          label: "Social views",
          value: P.fmtInt(socialViews.views),
          sub: socialViews.label,
          deltaHtml: ctx.deltaHtml(M.delta(socialViews.views, socialPrev.connected ? socialPrev.views : null)),
          spark: ctx.spark(socialViews.series(dates))
        });
      } else if (P.canAccessAnySocial(ctx.user)) {
        kpis += ctx.kpi({ label: "Social views", awaiting: "Not connected", sub: "No channel has view counts in this range." });
      }

      var attention = buildAttention(ctx, rows, t, data);
      var attentionHtml = '<div class="attention-list">' + (attention.length ? attention.map(function (item) {
        return '<a class="attention-item" href="' + ctx.esc(item.href) + '"><strong>' + ctx.esc(item.title) + '</strong><span>' + ctx.esc(item.detail) + "</span></a>";
      }).join("") : '<p class="p-card-sub">Nothing in this range needs a closer look.</p>') + "</div>";

      var metric = "net";
      var root = ctx.root;
      root.innerHTML =
        '<div class="kpi-grid">' + kpis + "</div>" +
        '<div class="panel-grid">' +
          '<div class="p-card col-8"><div class="p-card-head"><div><h2>Revenue and downloads by day</h2>' +
          '<p class="p-card-sub">Eastern dates. Days with no synced row are gaps, not zeros. Source: App Store sales + AdMob · ' + ctx.esc(rangeLabel(data)) + "</p></div>" +
          '<div class="seg-control" id="homeMetric"><button type="button" data-m="net" class="active">Net revenue</button><button type="button" data-m="dl">Downloads</button><button type="button" data-m="imps">Ad impressions</button></div></div>' +
          ctx.chartBox("chHome", true) +
          '<div class="chart-type-slot"><div class="seg-control" id="homeType"><button type="button" data-t="line" class="active">Line</button><button type="button" data-t="bar">Bar</button></div></div></div>' +
          '<div class="p-card col-4"><div class="p-card-head"><div><h2>Needs attention</h2><p class="p-card-sub">Only items this range can support</p></div></div>' + attentionHtml + "</div>" +
        "</div>" +
        appTable(ctx, apps, data) +
        marketingStrip(ctx, data);

      var chartType = "line";
      function paint() {
        var series = metric === "dl" ? dlSeries : metric === "imps" ? impSeries : netSeries;
        var label = metric === "dl" ? "Downloads" : metric === "imps" ? "Ad impressions" : "Net revenue ($)";
        ctx.lineOrBar("chHome", labels, [{
          label: label,
          data: series,
          borderColor: "#14233a",
          backgroundColor: metric === "net" ? "rgba(20,35,58,0.16)" : "rgba(242,165,31,0.35)",
          fill: chartType === "line"
        }], {
          type: chartType,
          tick: function (v) { return metric === "net" ? "$" + v : v; }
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
    }
  });

  function rangeLabel(data) {
    var w = data.window;
    return w ? (w.start + " – " + w.end) : "";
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
      items.push({ title: "Apple has not sent player data yet", detail: "Daily players, retention and crash-free stay empty until Apple has enough activity to report.", href: "/portal/settings.html#sync" });
    }
    syncNotes(ctx).forEach(function (n) { items.push(n); });
    if (t.ad.req >= 20 && t.rates.match != null && t.rates.match < 50) {
      items.push({ title: "AdMob match rate is low", detail: t.rates.match.toFixed(1) + "% of " + ctx.P.fmtInt(t.ad.req) + " requests matched.", href: "/portal/revenue.html" });
    }
    (ctx.health && ctx.health.sources || []).forEach(function (s) {
      if (s.optional || s.error === "Sample data" || (ctx.health && ctx.health.fixture)) return;
      if (s.stale) items.push({ title: s.label + " is older than 36 hours", detail: s.at ? ("Last update " + ctx.fmtWhen(s.at)) : "No fresh timestamp.", href: "/portal/settings.html#sync" });
      else if (s.waiting) items.push({ title: s.label + " is waiting for Google approval", detail: s.error, href: "/portal/settings.html#sync" });
      else if (!s.ok && s.id !== "appstore") items.push({ title: s.label + " is not connected", detail: s.error || "No rows.", href: "/portal/settings.html#sync" });
    });
    if (data.ytDaily && data.ytDaily.length && window.GuidnicMetrics.allEmpty(data.ytDaily, function (r) { return r.watch_minutes; }) && window.GuidnicMetrics.allEmpty(data.ytDaily, function (r) { return r.subscribers_gained; })) {
      items.push({ title: "YouTube Analytics is not connected", detail: "Subscriber totals can still sync. Watch time and subs gained are empty.", href: "/portal/settings.html#sync" });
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
            notes.push({ title: "An App Store app is missing here", detail: id + " is in App Store Connect but not in the app catalog, so its sales are not counted.", href: "/portal/settings.html#catalog" });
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
    if (!rating || rating.state === "none") return "Not connected";
    if (rating.state !== "ok") return "No ratings yet";
    var n = Number(rating.rating);
    var count = rating.reviews || 0;
    if (!isFinite(n) || n <= 0) return "No ratings yet";
    return n.toFixed(1) + " · " + count + (count === 1 ? " rating" : " ratings");
  }

  function appTable(ctx, apps, data) {
    var P = ctx.P, M = ctx.M;
    var site = {};
    (data.siteDaily || []).forEach(function (s) {
      Object.keys(s.by_app || {}).forEach(function (slug) {
        if (!site[slug]) site[slug] = { sessions: 0, clicks: 0 };
        site[slug].sessions += s.by_app[slug].visitors || 0;
        site[slug].clicks += s.by_app[slug].clicks || 0;
      });
    });
    var records = apps.map(function (g) {
      var ctr = site[g.app.slug] && site[g.app.slug].sessions ? (site[g.app.slug].clicks / site[g.app.slug].sessions) * 100 : null;
      var href = "/portal/app.html?app=" + encodeURIComponent(g.app.slug) + "&range=" + encodeURIComponent(ctx.filters.range);
      return {
        href: href,
        cells: [
          '<td data-sort="' + ctx.esc(g.app.name) + '"><a class="app-cell" href="' + href + '"><img src="' + ctx.esc(g.app.icon) + '" alt="" onerror="this.src=\'/assets/logo.svg\'"><span>' + ctx.esc(g.app.name) + '</span><span class="row-go" aria-hidden="true">›</span></a></td>',
          "<td>" + ctx.statusPill(g.app.status) + "</td>",
          numCell(g.hasRows ? P.fmtInt(g.downloads) : "—", g.hasRows ? g.downloads : ""),
          numCell(g.hasRows ? P.fmtMoney(g.net) : "—", g.hasRows ? g.net : ""),
          numCell(g.ecpm == null ? "—" : ("$" + g.ecpm.toFixed(2)), g.ecpm == null ? "" : g.ecpm),
          numCell(ratingText(g.rating), g.rating && g.rating.state === "ok" ? g.rating.rating : ""),
          numCell(g.crash.state === "ok" ? P.fmtPct(g.crash.value) : "Awaiting data", g.crash.state === "ok" ? g.crash.value : ""),
          numCell(ctr == null ? "—" : P.fmtPct(ctr), ctr == null ? "" : ctr)
        ]
      };
    });
    return ctx.card("Apps", "Click an app to open its page.",
      ctx.sortableTable([
        { label: "App" }, { label: "Status" }, { label: "Downloads", num: true }, { label: "Net rev", num: true },
        { label: "eCPM", num: true }, { label: "Rating", num: true }, { label: "Crash-free", num: true }, { label: "Store CTR", num: true }
      ], records));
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
      blocks.push('<a class="market-mini" href="/portal/social.html' + ctx.esc(window.GuidnicPortalUI.safeSearch()) + '#' + hash + '"><span>' + ctx.esc(label) + "</span><strong>" + ctx.esc(title) + "</strong><em>" + ctx.esc(meta) + " ›</em></a>");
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
    if (!blocks.length) return ctx.card("Latest from Marketing", "Top post per channel", ctx.empty("Not connected", "No posts are stored for the channels you can see.", "/portal/settings.html#sync"));
    return ctx.card("Latest from Marketing", "Highest-view post currently stored for each channel you can open.", '<div class="market-row">' + blocks.join("") + '</div><p class="p-card-sub" style="margin-top:12px"><a href="/portal/marketing.html">Open Marketing</a></p>');
  }
})();
