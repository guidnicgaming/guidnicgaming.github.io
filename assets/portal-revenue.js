(function () {
  window.GuidnicPortalUI.boot({
    page: "revenue",
    charts: true,
    render: function (ctx) {
      var P = ctx.P, M = ctx.M, data = ctx.data, rows = ctx.filterRows(data.appDaily, ctx.filters.app);
      var t = M.totals(rows);
      var dates = (data.window && data.window.dates) || [];
      var labels = dates.map(function (d) { return d.slice(5); });
      if (!t.hasRows) {
        ctx.root.innerHTML = ctx.awaiting("connect");
        return;
      }
      var fee = Math.max(0, (t.iapGross - t.refunds) - t.iapNet);
      var afterUa = t.net - t.spend;
      var sku = {};
      rows.forEach(function (r) {
        Object.keys(r.iap_sku_breakdown || {}).forEach(function (k) {
          sku[k] = (sku[k] || 0) + (M.num(r.iap_sku_breakdown[k]) || 0);
        });
      });
      var html = '<div class="kpi-grid">' +
        ctx.kpi({ label: "Gross revenue", value: P.fmtMoney(t.gross), sub: "IAP customer price + ad earnings" }) +
        ctx.kpi({ label: "Apple fee + taxes", value: P.fmtMoney(fee), sub: "Customer price minus proceeds. Tax can push this above 15%. Refunds " + P.fmtMoney(t.refunds) + "." }) +
        ctx.kpi({ label: "Net revenue", value: P.fmtMoney(t.net), sub: "IAP proceeds + AdMob" }) +
        ctx.kpi({ label: "Net after UA spend", value: P.fmtMoney(afterUa), sub: t.spendKnown ? ("Ad spend " + P.fmtMoney(t.spend) + ". Developer fees are not included.") : "No paid spend in this range. Developer fees are not included." }) +
        "</div>";

      html += '<div class="panel-grid"><div class="p-card col-7"><div class="p-card-head"><div><h2>Net revenue by day</h2><p class="p-card-sub">Gaps are days the sync has not written. Source: app_daily_metrics · Eastern window.</p></div></div>' +
        ctx.chartBox("chRev") + "</div>";
      html += '<div class="p-card col-5"><div class="p-card-head"><div><h2>IAP units by SKU</h2><p class="p-card-sub">Units already stored on each sales row. Revenue by SKU is not a separate column.</p></div></div>' +
        (Object.keys(sku).length ? barList(ctx, sku) : ctx.empty("No IAP units", "No SKU breakdown in this range. That matches a period with no purchases.", null)) +
        "</div>";

      if ((data.payouts || []).length && P.isExec(ctx.user)) {
        html += '<div class="p-card col-12"><div class="p-card-head"><div><h2>Payouts</h2><p class="p-card-sub">Rows from the payouts table.</p></div></div>' +
          '<div class="table-scroll"><table class="p-table"><thead><tr><th>Provider</th><th>Period</th><th class="num">Amount</th><th>Status</th><th>Expected</th></tr></thead><tbody>' +
          data.payouts.map(function (p) {
            return "<tr><td>" + ctx.esc(p.provider) + "</td><td>" + ctx.esc(p.period) + '</td><td class="num">' + P.fmtMoney(p.amount) + "</td><td>" + ctx.esc(p.status) + "</td><td>" + ctx.esc(p.expected_date) + "</td></tr>";
          }).join("") + "</tbody></table></div></div>";
      } else if (P.isExec(ctx.user)) {
        html += '<div class="p-card col-12">' + ctx.empty("Payouts are not connected", "The payouts table is empty and the daily sync does not write Apple financial reports yet.", "/portal/settings.html#sync") + "</div>";
      }
      html += "</div>";
      html += adsBlock(ctx, rows, dates, labels, t);
      ctx.root.innerHTML = html;
      ctx.lineOrBar("chRev", labels, [
        { label: "IAP net ($)", data: M.align(dates, rows, function (day) { return M.sum(day, "iap_net_revenue"); }), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.15)", fill: true },
        { label: "Ad revenue ($)", data: M.align(dates, rows, function (day) { return M.sum(day, "ad_revenue"); }), borderColor: "#f2a51f", backgroundColor: "rgba(242,165,31,.2)", fill: true }
      ], { tick: function (v) { return "$" + v; } });
      paintAds(ctx, rows, dates, labels);
    }
  });

  function barList(ctx, obj, money) {
    var entries = Object.keys(obj).map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8);
    var max = entries.reduce(function (m, e) { return Math.max(m, e[1]); }, 1);
    return '<div class="bar-list">' + entries.map(function (e) {
      var pct = Math.max(4, (e[1] / max) * 100);
      var label = money ? ctx.P.fmtMoney(e[1]) : ctx.P.fmtInt(e[1]);
      return '<div><div class="bar-row-head"><span>' + ctx.esc(e[0]) + "</span><strong>" + label + '</strong></div><div class="bar-track"><div class="bar-fill" style="width:' + pct.toFixed(1) + '%"></div></div></div>';
    }).join("") + "</div>";
  }

  function adsBlock(ctx, rows, dates, labels, t) {
    var r = t.rates;
    var hasReq = t.ad.req > 0;
    var low = hasReq && r.match != null && r.match < 50 && t.ad.req >= 20;
    var html = '<div class="p-card" style="margin-bottom:18px"><div class="p-card-head"><div><h2>Ads</h2><p class="p-card-sub">AdMob earnings, match, and show rate. ' +
      (low ? "<strong>Match rate is low.</strong>" : "") + "</p></div></div><div class=\"kpi-grid\">" +
      ctx.kpi({ label: "Ad earnings", value: ctx.P.fmtMoney(t.ad.earn), sub: "Estimated AdMob revenue" }) +
      ctx.kpi({ label: "eCPM", value: r.ecpm == null ? "—" : ("$" + r.ecpm.toFixed(2)), awaiting: t.ad.imps ? null : "Awaiting data", sub: "Per 1,000 impressions" }) +
      ctx.kpi({ label: "Match rate", value: r.match == null ? "—" : ctx.P.fmtPct(r.match), awaiting: hasReq ? null : "Awaiting data", sub: hasReq ? (ctx.P.fmtInt(t.ad.matched) + " of " + ctx.P.fmtInt(t.ad.req) + " requests") : "No ad requests in this range." }) +
      ctx.kpi({ label: "Show rate", value: r.show == null ? "—" : ctx.P.fmtPct(r.show), awaiting: t.ad.matched ? null : "Awaiting data", sub: "Shown ads divided by matched requests" }) +
      "</div>" + ctx.chartBox("chAds") + "</div>";
    html += '<div class="panel-grid">';
    html += breakdownCard(ctx, rows, "ad_format_breakdown", "Earnings by format");
    html += breakdownCard(ctx, rows, "ad_country_breakdown", "Earnings by country");
    html += breakdownCard(ctx, rows, "ad_unit_breakdown", "Earnings by ad unit");
    html += "</div>";
    return html;
  }

  function breakdownCard(ctx, rows, key, title) {
    var obj = {};
    var any = false;
    rows.forEach(function (r) {
      var bag = r[key];
      if (!bag || typeof bag !== "object" || !Object.keys(bag).length) return;
      any = true;
      Object.keys(bag).forEach(function (k) {
        var cell = bag[k];
        var earn = typeof cell === "number" ? cell : window.GuidnicMetrics.num(cell && cell.earn);
        if (!earn) return;
        obj[k] = (obj[k] || 0) + earn;
      });
    });
    if (!any || !Object.keys(obj).length) return "";
    return '<div class="p-card col-4"><div class="p-card-head"><div><h2>' + ctx.esc(title) + '</h2><p class="p-card-sub">Hidden when the source column is empty.</p></div></div>' + barList(ctx, obj, true) + "</div>";
  }

  function paintAds(ctx, rows, dates, labels) {
    var M = ctx.M;
    ctx.lineOrBar("chAds", labels, [
      { label: "Match rate %", data: M.align(dates, rows, function (day) {
        var ad = { req: 0, matched: 0, imps: 0, clicks: 0, earn: 0 };
        day.forEach(function (r) { M.addAd(ad, M.adFromRow(r)); });
        return ad.req ? (ad.matched / ad.req) * 100 : null;
      }), borderColor: "#158f77", backgroundColor: "rgba(21,143,119,.15)", fill: false },
      { label: "eCPM ($)", data: M.align(dates, rows, function (day) {
        var ad = { req: 0, matched: 0, imps: 0, clicks: 0, earn: 0 };
        day.forEach(function (r) { M.addAd(ad, M.adFromRow(r)); });
        return ad.imps ? (ad.earn / ad.imps) * 1000 : null;
      }), borderColor: "#e35d3f", fill: false }
    ]);
  }
})();
