/* Visits to guidnic.com and clicks through to the App Store. Social accounts live on the Social page. */
(function () {
  window.GuidnicPortalUI.boot({
    page: "website",
    charts: true,
    render: function (ctx) {
      var P = ctx.P, M = ctx.M, data = ctx.data, one = ctx.filters.app !== "all";
      var site = M.siteTotals(data.siteDaily, ctx.filters.app);
      var before = M.siteTotals(data.siteDailyPrev, ctx.filters.app);
      var app = one ? P.appBySlug(ctx.filters.app) : null;
      if (!site.sessions && !site.pageviews) {
        ctx.root.innerHTML = '<div id="siteToday"></div>' + ctx.card("Website visits", "", ctx.empty("No visits", app ? "Nobody opened the " + app.name + " page on these dates." : (P.seesAllMetrics(ctx.user) ? "Nobody visited guidnic.com on these dates." : "Nobody opened your apps' pages on these dates."), null)) + (one ? byApp(ctx, data) : "");
        window.GuidnicToday.fillSite(ctx, document.getElementById("siteToday"));
        return;
      }
      function tile(label, now, was, text, sub) {
        return ctx.kpi({ label: label, value: text, sub: sub, deltaHtml: ctx.deltaHtml(M.delta(now, was)) });
      }
      var hasCountries = Object.keys(site.countries).length > 0;
      ctx.root.innerHTML = '<div id="siteToday"></div><div class="kpi-grid">' +
          tile("Visits", site.sessions, before.sessions, P.fmtInt(site.sessions), app ? "To the " + ctx.esc(app.name) + " page" : P.seesAllMetrics(ctx.user) ? "To guidnic.com" : "To your apps' pages") +
          tile("Pages viewed", site.pageviews, before.pageviews, P.fmtInt(site.pageviews), "All pages opened") +
          tile("App Store clicks", site.clicks, before.clicks, P.fmtInt(site.clicks), "From the website") +
          tile("Clicked through", site.ctr, before.ctr, site.ctr == null ? "—" : P.fmtPct(site.ctr), "Clicks for every 100 visits") +
        "</div>" +
        '<div class="panel-grid"><div class="p-card col-12"><div class="p-card-head"><div><h2>Visits by day</h2><p class="p-card-sub">Eastern time. Team devices are not counted.</p></div></div>' + ctx.chartBox("chSite", true) + "</div>" +
        '<div class="p-card ' + (hasCountries ? "col-7" : "col-12") + '">' + byAppInner(ctx, data) + "</div>" +
        (hasCountries ? '<div class="p-card col-5"><div class="p-card-head"><div><h2>Where visitors are</h2><p class="p-card-sub">Visits by country, when we can tell.</p></div></div>' + bars(ctx, named(ctx, site.countries)) + "</div>" : "") +
        "</div>";
      bindApps(ctx);
      window.GuidnicToday.fillSite(ctx, document.getElementById("siteToday"));

      var dates = (data.window && data.window.dates) || [], byDay = {};
      (data.siteDaily || []).forEach(function (r) { byDay[r.metric_date] = r; });
      function series(whole, part) {
        return dates.map(function (d) {
          var row = byDay[d];
          if (!row) return null;
          if (!one) return row[whole];
          var sub = row.by_app && row.by_app[ctx.filters.app];
          return sub ? sub[part] : 0;
        });
      }
      ctx.lineOrBar("chSite", ctx.dayLabels(dates), [
        { label: "Visits", data: series("visitors", "visitors"), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.12)", fill: true },
        { label: "App Store clicks", data: series("appstore_clicks", "clicks"), borderColor: "#e35d3f", backgroundColor: "#e35d3f", fill: false }
      ]);
    }
  });

  function named(ctx, countries) {
    var out = {};
    Object.keys(countries).forEach(function (code) { out[ctx.countryName(code)] = countries[code]; });
    return out;
  }

  function byApp(ctx, data) { return '<section class="p-card">' + byAppInner(ctx, data) + "</section>"; }

  function byAppInner(ctx, data) {
    var map = {};
    (data.siteDaily || []).forEach(function (s) {
      Object.keys(s.by_app || {}).forEach(function (slug) {
        if (!map[slug]) map[slug] = { visits: 0, clicks: 0 };
        map[slug].visits += s.by_app[slug].visitors || 0;
        map[slug].clicks += s.by_app[slug].clicks || 0;
      });
    });
    var head = '<div class="p-card-head"><div><h2>Visits by app</h2><p class="p-card-sub">Every app page, whichever app is picked above.</p></div></div>';
    var records = Object.keys(map).sort(function (a, b) { return map[b].visits - map[a].visits; }).map(function (slug) {
      var row = map[slug], app = ctx.P.appBySlug(slug), rate = row.visits ? row.clicks / row.visits * 100 : null;
      function num(v, text) { return '<td class="num" data-sort="' + (v == null ? "" : v) + '">' + text + "</td>"; }
      return { cells: ["<td>" + ctx.esc(app ? app.name : slug) + "</td>", num(row.visits, ctx.P.fmtInt(row.visits)), num(row.clicks, ctx.P.fmtInt(row.clicks)), num(rate, rate == null ? "—" : ctx.P.fmtPct(rate))] };
    });
    if (!records.length) return head + '<p class="p-card-sub">No app pages were opened on these dates.</p>';
    return head + '<div id="siteApps">' + ctx.sortableTable([{ label: "App" }, { label: "Visits", num: true }, { label: "Store clicks", num: true }, { label: "Clicked through", num: true }], records) + "</div>";
  }

  function bindApps(ctx) {
    var box = document.getElementById("siteApps");
    if (box) ctx.bindTable(box);
  }

  function bars(ctx, obj) {
    var entries = Object.keys(obj).map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8);
    var max = entries.reduce(function (m, e) { return Math.max(m, e[1]); }, 1);
    return '<div class="bar-list">' + entries.map(function (e) {
      return '<div><div class="bar-row-head"><span>' + ctx.esc(e[0]) + "</span><strong>" + ctx.P.fmtInt(e[1]) + '</strong></div><div class="bar-track"><div class="bar-fill" style="width:' + Math.max(4, e[1] / max * 100).toFixed(1) + '%"></div></div></div>';
    }).join("") + "</div>";
  }
})();
