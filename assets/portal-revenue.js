(function () {
  window.GuidnicPortalUI.boot({
    page: "revenue",
    charts: true,
    render: function (ctx) {
      var P = ctx.P, M = ctx.M, data = ctx.data, rows = ctx.filterRows(data.appDaily, ctx.filters.app);
      var t = M.totals(rows);
      var dates = (data.window && data.window.dates) || [];
      var labels = dates.map(function (d) { return d.slice(5); });
      var asRows = P.seesAllMetrics(ctx.user) ? (data.adsenseDaily || []) : [];
      var asTot = adsenseTotals(M, asRows);
      var includeWebInTop = P.seesAllMetrics(ctx.user) && (!ctx.filters.app || ctx.filters.app === "all") && asTot.hasRows;

      if (!t.hasRows && !asTot.hasRows) {
        ctx.root.innerHTML = ctx.awaiting("connect") + (P.seesAllMetrics(ctx.user) ? adsenseBlock(ctx, asRows, asTot) : "");
        bindAdSenseSync(ctx);
        return;
      }
      var fee = Math.max(0, (t.iapGross - t.refunds) - t.iapNet);
      var grossAll = t.gross + (includeWebInTop ? asTot.earn : 0);
      var netAll = t.net + (includeWebInTop ? asTot.earn : 0);
      var afterUa = netAll - t.spend;
      var sku = {};
      rows.forEach(function (r) {
        Object.keys(r.iap_sku_breakdown || {}).forEach(function (k) {
          sku[k] = (sku[k] || 0) + (M.num(r.iap_sku_breakdown[k]) || 0);
        });
      });
      var html = '<div class="kpi-grid">' +
        ctx.kpi({ label: "Gross revenue", value: P.fmtMoney(grossAll), sub: includeWebInTop ? "IAP customer price + AdMob + AdSense" : "IAP customer price + ad earnings" }) +
        ctx.kpi({ label: "Apple fee + taxes", value: P.fmtMoney(fee), sub: "Customer price minus proceeds. Tax can push this above 15%. Refunds " + P.fmtMoney(t.refunds) + "." }) +
        ctx.kpi({ label: "Net revenue", value: P.fmtMoney(netAll), sub: includeWebInTop ? ("IAP proceeds + AdMob + AdSense (" + P.fmtMoney(asTot.earn) + ")") : "IAP proceeds + AdMob" }) +
        ctx.kpi({ label: "Net after UA spend", value: P.fmtMoney(afterUa), sub: t.spendKnown ? ("Ad spend " + P.fmtMoney(t.spend) + ". Developer fees are not included.") : "No paid spend in this range. Developer fees are not included." }) +
        "</div>";

      html += '<div class="panel-grid"><div class="p-card col-7"><div class="p-card-head"><div><h2>Net revenue by day</h2><p class="p-card-sub">Gaps are days the sync has not written. Source: app_daily_metrics' + (includeWebInTop ? " + adsense_daily_metrics" : "") + ' · Eastern window.</p></div></div>' +
        ctx.chartBox("chRev") + "</div>";
      html += '<div class="p-card col-5"><div class="p-card-head"><div><h2>IAP units by SKU</h2><p class="p-card-sub">Units already stored on each sales row. Revenue by SKU is not a separate column.</p></div></div>' +
        (Object.keys(sku).length ? barList(ctx, sku) : ctx.empty("No IAP units", "No SKU breakdown in this range. That matches a period with no purchases.", null)) +
        "</div>";

      if (P.isExec(ctx.user)) {
        html += payoutsBlock(ctx, data.payouts || []);
      }
      html += "</div>";
      html += adsBlock(ctx, rows, dates, labels, t);
      if (P.seesAllMetrics(ctx.user)) html += adsenseBlock(ctx, asRows, asTot);
      ctx.root.innerHTML = html;

      var revSeries = [
        { label: "IAP net ($)", data: M.align(dates, rows, function (day) { return M.sum(day, "iap_net_revenue"); }), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.15)", fill: true },
        { label: "AdMob ($)", data: M.align(dates, rows, function (day) { return M.sum(day, "ad_revenue"); }), borderColor: "#f2a51f", backgroundColor: "rgba(242,165,31,.2)", fill: true }
      ];
      if (includeWebInTop) {
        revSeries.push({
          label: "AdSense Web ($)",
          data: M.align(dates, asRows, function (day) { return M.sum(day, "estimated_earnings"); }),
          borderColor: "#158f77",
          backgroundColor: "rgba(21,143,119,.18)",
          fill: true
        });
      }
      ctx.lineOrBar("chRev", labels, revSeries, { tick: function (v) { return "$" + v; } });
      paintAds(ctx, rows, dates, labels);
      if (P.seesAllMetrics(ctx.user) && asTot.hasRows) paintAdSense(ctx, asRows, dates, labels);
      bindPayoutControls(ctx);
      bindAdSenseSync(ctx);
    }
  });

  function payoutsBlock(ctx, payouts) {
    var P = ctx.P;
    var isCeo = P.isCEO(ctx.user);
    var syncBtn = isCeo
      ? '<button type="button" class="p-btn p-btn-amber p-btn-sm" id="syncPayoutsBtn">Sync Payouts Now</button>'
      : "";
    var head = '<div class="p-card col-12"><div class="p-card-head"><div><h2>Payouts</h2>' +
      '<p class="p-card-sub">Monthly Apple App Store net proceeds, Google AdMob / AdSense accruals, and official Google Payments API balances.</p></div>' + syncBtn + '</div>' +
      '<div id="syncPayoutsMsg" class="form-msg" role="status" aria-live="polite" style="margin:0 0 12px;display:none"></div>';

    if (!payouts.length) {
      return head + ctx.empty(
        "No payout rows synced yet",
        "Click Sync Payouts Now (after running the payouts SQL migration) to populate monthly Apple App Store, AdMob, and Google Payments payout rows automatically.",
        null
      ) + "</div>";
    }

    var rowsHtml = payouts.map(function (p) {
      var st = String(p.status || "Pending");
      var pillCls = st === "Paid" ? "pill-live" : st === "Processing" ? "pill-review" : "pill-soon";
      var statusCell = isCeo && p.id
        ? '<select class="p-input payout-status-sel" data-payout-id="' + ctx.esc(p.id) + '" style="padding:4px 8px;font-size:12px;min-width:108px">' +
          ["Pending", "Processing", "Paid"].map(function (opt) {
            return '<option value="' + opt + '"' + (opt === st ? " selected" : "") + ">" + opt + "</option>";
          }).join("") + "</select>"
        : '<span class="pill ' + pillCls + '">' + ctx.esc(st) + "</span>";
      return "<tr><td><strong>" + ctx.esc(p.provider) + "</strong></td><td>" + ctx.esc(p.period) +
        '</td><td class="num"><strong>' + P.fmtMoney(p.amount) + "</strong></td><td>" + statusCell +
        "</td><td>" + ctx.esc(p.expected_date || "—") +
        '</td><td style="font-size:12px;color:var(--muted)">' + ctx.esc(p.note || "") + "</td></tr>";
    }).join("");

    return head + '<div class="table-scroll"><table class="p-table"><thead><tr>' +
      '<th>Provider</th><th>Period</th><th class="num">Amount</th><th>Status</th><th>Expected</th><th>Notes</th>' +
      "</tr></thead><tbody>" + rowsHtml + "</tbody></table></div></div>";
  }

  function bindPayoutControls(ctx) {
    var btn = document.getElementById("syncPayoutsBtn");
    var msg = document.getElementById("syncPayoutsMsg");
    if (btn) {
      btn.addEventListener("click", function () {
        var orig = btn.textContent;
        btn.disabled = true;
        btn.textContent = "Syncing…";
        msg.style.display = "block";
        msg.className = "form-msg";
        msg.textContent = "Syncing Apple App Store, AdMob, and Google Payments payouts…";
        ctx.P.triggerSocialSync(ctx.user, ["payouts"], 30).then(function (res) {
          var r = ((res && res.results) || [])[0] || {};
          if (r.error) {
            msg.className = "form-msg err";
            msg.textContent = "Payouts sync error: " + r.error;
          } else {
            msg.className = "form-msg ok";
            msg.textContent = "Synced " + ctx.P.fmtInt(r.rows || 0) + " payout rows (Google Payments: " + (r.google_payments || "ok") + "). Refreshing…";
            setTimeout(function () { window.location.reload(); }, 900);
          }
          btn.disabled = false;
          btn.textContent = orig;
        }).catch(function (err) {
          msg.className = "form-msg err";
          msg.textContent = (err && err.message) || "Could not sync payouts right now.";
          btn.disabled = false;
          btn.textContent = orig;
        });
      });
    }
    document.querySelectorAll(".payout-status-sel").forEach(function (sel) {
      sel.addEventListener("change", function () {
        var id = sel.getAttribute("data-payout-id");
        var status = sel.value;
        sel.disabled = true;
        ctx.P.updatePayoutStatus(ctx.user, id, status).then(function () {
          if (msg) {
            msg.style.display = "block";
            msg.className = "form-msg ok";
            msg.textContent = "Updated payout status to " + status + ".";
          }
          sel.disabled = false;
        }).catch(function (err) {
          if (msg) {
            msg.style.display = "block";
            msg.className = "form-msg err";
            msg.textContent = (err && err.message) || "Could not update payout status.";
          }
          sel.disabled = false;
        });
      });
    });
  }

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

  function adsenseTotals(M, rows) {
    var out = { hasRows: (rows || []).length > 0, earn: 0, pageViews: 0, imps: 0, clicks: 0, pageRpm: null, impRpm: null, ctr: null };
    (rows || []).forEach(function (r) {
      out.earn += M.num(r.estimated_earnings) || 0;
      out.pageViews += M.num(r.page_views) || 0;
      out.imps += M.num(r.impressions) || 0;
      out.clicks += M.num(r.clicks) || 0;
    });
    if (out.pageViews > 0) out.pageRpm = (out.earn / out.pageViews) * 1000;
    if (out.imps > 0) {
      out.impRpm = (out.earn / out.imps) * 1000;
      out.ctr = (out.clicks / out.imps) * 100;
    }
    return out;
  }

  function adsenseBlock(ctx, rows, a) {
    var syncBtn = ctx.P.isCEO(ctx.user)
      ? '<button type="button" class="p-btn p-btn-amber p-btn-sm" id="syncAdSenseBtn">Sync AdSense Now</button>'
      : "";
    var head = '<div class="p-card" style="margin-top:18px;margin-bottom:18px"><div class="p-card-head"><div><h2>AdSense (Website &amp; Web Games)</h2>' +
      '<p class="p-card-sub">Google AdSense earnings, RPM, impressions, and clicks for guidnic.com. Source: adsense_daily_metrics.</p></div>' + syncBtn + '</div>' +
      '<div id="syncAdSenseMsg" class="form-msg" role="status" aria-live="polite" style="margin:0 0 12px;display:none"></div>';

    if (!a.hasRows) {
      return head + ctx.empty(
        "Awaiting AdSense data",
        "Google has not reported any ad activity for guidnic.com in this range. Until Google approves the site, AdSense reports stay empty. Check approval in AdSense under Sites.",
        "/portal/settings.html#sync"
      ) + "</div>";
    }

    var html = head + '<div class="kpi-grid">' +
      ctx.kpi({ label: "AdSense earnings", value: ctx.P.fmtMoney(a.earn), sub: "Estimated website & web-game ad revenue" }) +
      ctx.kpi({ label: "Page RPM", value: a.pageRpm == null ? "—" : ("$" + a.pageRpm.toFixed(2)), awaiting: a.pageViews ? null : "Awaiting data", sub: a.impRpm == null ? "Per 1,000 pageviews" : ("Impression RPM $" + a.impRpm.toFixed(2)) }) +
      ctx.kpi({ label: "Ad impressions", value: ctx.P.fmtInt(a.imps), sub: a.ctr == null ? "No impressions in this range" : ("CTR " + ctx.P.fmtPct(a.ctr) + " · " + ctx.P.fmtInt(a.clicks) + " clicks") }) +
      ctx.kpi({ label: "Monetized pageviews", value: ctx.P.fmtInt(a.pageViews), sub: "Across guidnic.com & web games" }) +
      "</div>" + ctx.chartBox("chAdSense") + "</div>";

    var unitsCard = breakdownCard(ctx, rows, "ad_unit_breakdown", "AdSense by ad unit");
    var countriesCard = breakdownCard(ctx, rows, "country_breakdown", "AdSense by country");
    if (unitsCard || countriesCard) {
      html += '<div class="panel-grid">' + unitsCard + countriesCard + "</div>";
    }
    return html;
  }

  function paintAdSense(ctx, rows, dates, labels) {
    var M = ctx.M;
    ctx.lineOrBar("chAdSense", labels, [
      {
        label: "AdSense earnings ($)",
        data: M.align(dates, rows, function (day) { return M.sum(day, "estimated_earnings"); }),
        borderColor: "#158f77",
        backgroundColor: "rgba(21,143,119,.18)",
        fill: true
      },
      {
        label: "Page RPM ($)",
        data: M.align(dates, rows, function (day) {
          var e = M.sum(day, "estimated_earnings") || 0;
          var pv = M.sum(day, "page_views") || 0;
          return pv > 0 ? (e / pv) * 1000 : null;
        }),
        borderColor: "#f2a51f",
        fill: false
      }
    ], { tick: function (v) { return "$" + v; } });
  }

  function bindAdSenseSync(ctx) {
    var btn = document.getElementById("syncAdSenseBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var msg = document.getElementById("syncAdSenseMsg");
      var orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Syncing…";
      msg.style.display = "block";
      msg.className = "form-msg";
      msg.textContent = "Pulling the last 14 days from Google AdSense…";
      ctx.P.triggerSocialSync(ctx.user, ["adsense"], 14).then(function (res) {
        var r = ((res && res.results) || [])[0] || {};
        if (r.error) {
          msg.className = "form-msg err";
          msg.textContent = "AdSense sync error: " + r.error;
        } else if (r.skipped) {
          msg.className = "form-msg err";
          msg.textContent = "AdSense not connected yet: " + r.skipped + ". Run adsense_connect.py once to save credentials.";
        } else {
          msg.className = "form-msg ok";
          msg.textContent = "Synced AdSense (" + ctx.P.fmtInt(r.rows || 0) + " daily rows). Refreshing…";
          setTimeout(function () { window.location.reload(); }, 900);
        }
        btn.disabled = false;
        btn.textContent = orig;
      }).catch(function (err) {
        msg.className = "form-msg err";
        msg.textContent = (err && err.message) || "Could not sync AdSense right now.";
        btn.disabled = false;
        btn.textContent = orig;
      });
    });
  }
})();
