(function () {
  window.GuidnicPortalUI.boot({
    page: "revenue",
    charts: true,
    render: function (ctx) {
      var P = ctx.P, M = ctx.M, data = ctx.data, rows = ctx.filterRows(data.appDaily, ctx.filters.app);
      var t = M.totals(rows);
      var tp = M.totals(ctx.filterRows(data.appDailyPrev, ctx.filters.app));
      var asPrev = P.seesAllMetrics(ctx.user) ? adsenseTotals(M, data.adsenseDailyPrev || []) : { earn: 0 };
      var dates = (data.window && data.window.dates) || [];
      var labels = ctx.dayLabels(dates);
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
      var webPrev = includeWebInTop ? asPrev.earn : 0;
      var feePrev = Math.max(0, (tp.iapGross - tp.refunds) - tp.iapNet);
      var netAll = t.net + (includeWebInTop ? asTot.earn : 0);
      var afterUa = netAll - t.spend;
      var sku = {};
      rows.forEach(function (r) {
        Object.keys(r.iap_sku_breakdown || {}).forEach(function (k) {
          sku[k] = (sku[k] || 0) + (M.num(r.iap_sku_breakdown[k]) || 0);
        });
      });
      var html = '<div class="kpi-grid">' +
        ctx.kpi({ label: "Gross revenue", value: P.fmtMoney(grossAll), sub: includeWebInTop ? "What players paid, plus app and website ads" : "What players paid, plus ads", deltaHtml: ctx.deltaHtml(M.delta(grossAll, tp.gross + webPrev)) }) +
        ctx.kpi({ label: "Apple fee + taxes", value: P.fmtMoney(fee), sub: "Taken before Apple pays us. Refunds: " + P.fmtMoney(t.refunds), deltaHtml: ctx.deltaHtml(M.delta(fee, feePrev)) }) +
        ctx.kpi({ label: "Net revenue", value: P.fmtMoney(netAll), sub: includeWebInTop ? ("What we keep. Website ads: " + P.fmtMoney(asTot.earn)) : "What we keep: purchases and ads", deltaHtml: ctx.deltaHtml(M.delta(netAll, tp.net + webPrev)) }) +
        ctx.kpi({ label: "Purchases sold", value: P.fmtInt(t.iapCount), sub: "In-app purchases", deltaHtml: ctx.deltaHtml(M.delta(t.iapCount, tp.iapCount)) }) +
        (t.spendKnown ? ctx.kpi({ label: "Left after advertising", value: P.fmtMoney(afterUa), sub: "We spent " + P.fmtMoney(t.spend) + " on ads" }) : "") +
        "</div>";

      html += '<div class="panel-grid"><div class="p-card col-7"><div class="p-card-head"><div><h2>Net revenue by day</h2><p class="p-card-sub">Eastern time. The newest day or two can be missing until Apple reports them.</p></div></div>' +
        ctx.chartBox("chRev") + window.GuidnicPortalUI.blankDaysNote(ctx, data) + "</div>";
      html += '<div class="p-card col-5"><div class="p-card-head"><div><h2>What people bought</h2><p class="p-card-sub">Number sold of each in-app purchase.</p></div></div>' +
        (Object.keys(sku).length ? barList(ctx, sku) : ctx.empty("No purchases", "Nobody bought an in-app purchase on these dates.", null)) +
        "</div>";

      if (P.isExec(ctx.user)) {
        html += payoutsBlock(ctx, data.payouts || []);
      }
      html += "</div>";
      html += adsBlock(ctx, rows, t, tp);
      if (P.seesAllMetrics(ctx.user)) html += adsenseBlock(ctx, asRows, asTot);
      ctx.root.innerHTML = html;

      var revSeries = [
        { label: "Purchases", data: M.align(dates, rows, function (day) { return M.sum(day, "iap_net_revenue"); }), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.15)", fill: true },
        { label: "App ads", data: M.align(dates, rows, function (day) { return M.sum(day, "ad_revenue"); }), borderColor: "#f2a51f", backgroundColor: "rgba(242,165,31,.2)", fill: true }
      ];
      if (includeWebInTop) {
        revSeries.push({
          label: "Website ads",
          data: M.align(dates, asRows, function (day) { return M.sum(day, "estimated_earnings"); }),
          borderColor: "#158f77",
          backgroundColor: "rgba(21,143,119,.18)",
          fill: true
        });
      }
      ctx.lineOrBar("chRev", labels, revSeries, { fmt: "money" });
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
      '<p class="p-card-sub">What Apple and Google owe us or have paid, month by month.</p></div>' + syncBtn + '</div>' +
      '<div id="syncPayoutsMsg" class="form-msg" role="status" aria-live="polite" style="margin:0 0 12px;display:none"></div>';

    if (!payouts.length) {
      return head + ctx.empty(
        "No payouts yet",
        "Click Sync Payouts Now to load them.",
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
        "</td><td>" + ctx.esc(p.expected_date ? ctx.fmtDay(p.expected_date, true) : "—") +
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

  function adsBlock(ctx, rows, t, tp) {
    var r = t.rates;
    var hasReq = t.ad.req > 0;
    var low = hasReq && r.match != null && r.match < 50 && t.ad.req >= 20;
    var html = '<div class="p-card" style="margin-bottom:18px"><div class="p-card-head"><div><h2>Ads</h2><p class="p-card-sub">From Google AdMob. ' +
      (low ? "<strong>Many requests went unfilled.</strong>" : "") + "</p></div></div><div class=\"kpi-grid\">" +
      ctx.kpi({ label: "Ad earnings", value: ctx.P.fmtMoney(t.ad.earn), sub: ctx.P.fmtInt(t.ad.imps) + " ads shown", deltaHtml: ctx.deltaHtml(ctx.M.delta(t.ad.earn, tp.ad.earn)) }) +
      ctx.kpi({ label: "Earned per 1,000 ads", value: r.ecpm == null ? "—" : ("$" + r.ecpm.toFixed(2)), awaiting: t.ad.imps ? null : "Awaiting data", sub: "Also called eCPM", deltaHtml: ctx.deltaHtml(ctx.M.delta(r.ecpm, tp.rates.ecpm)) }) +
      ctx.kpi({ label: "Requests filled", value: r.match == null ? "—" : ctx.P.fmtPct(r.match), awaiting: hasReq ? null : "Awaiting data", sub: hasReq ? ("Google had an ad for " + ctx.P.fmtInt(t.ad.matched) + " of " + ctx.P.fmtInt(t.ad.req)) : "No ad requests on these dates.", deltaHtml: hasReq ? ctx.deltaHtml(ctx.M.delta(r.match, tp.rates.match)) : "" }) +
      ctx.kpi({ label: "Ads shown", value: r.show == null ? "—" : ctx.P.fmtPct(r.show), awaiting: t.ad.matched ? null : "Awaiting data", sub: "Share of filled requests players saw", deltaHtml: t.ad.matched ? ctx.deltaHtml(ctx.M.delta(r.show, tp.rates.show)) : "" }) +
      "</div>" + ctx.chartPair([{ id: "chEcpm", title: "Earned per 1,000 ads" }, { id: "chMatch", title: "Requests filled" }]) + "</div>";
    html += '<div class="panel-grid">';
    html += breakdownCard(ctx, rows, "ad_format_breakdown", "Earnings by ad type");
    html += breakdownCard(ctx, rows, "ad_country_breakdown", "Earnings by country");
    html += breakdownCard(ctx, rows, "ad_unit_breakdown", "Earnings by ad spot");
    html += "</div>";
    return html;
  }

  // "REWARDED_INTERSTITIAL" -> "Rewarded interstitial"
  function sentence(text) {
    var s = String(text || "").replace(/_/g, " ").toLowerCase();
    return s.charAt(0).toUpperCase() + s.slice(1);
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
    var named = {};
    Object.keys(obj).forEach(function (k) {
      var name = /country/.test(key) ? ctx.countryName(k) : key === "ad_format_breakdown" ? sentence(k) : k;
      named[name] = (named[name] || 0) + obj[k];
    });
    return '<div class="p-card col-4"><div class="p-card-head"><div><h2>' + ctx.esc(title) + '</h2></div></div>' + barList(ctx, named, true) + "</div>";
  }

  function paintAds(ctx, rows, dates, labels) {
    var M = ctx.M;
    ctx.lineOrBar("chMatch", labels, [
      { label: "Requests filled", data: M.align(dates, rows, function (day) {
        var ad = { req: 0, matched: 0, imps: 0, clicks: 0, earn: 0 };
        day.forEach(function (r) { M.addAd(ad, M.adFromRow(r)); });
        return ad.req ? (ad.matched / ad.req) * 100 : null;
      }), borderColor: "#158f77", backgroundColor: "rgba(21,143,119,.15)", fill: true }
    ], { fmt: "pct" });
    ctx.lineOrBar("chEcpm", labels, [
      { label: "Earned per 1,000 ads", data: M.align(dates, rows, function (day) {
        var ad = { req: 0, matched: 0, imps: 0, clicks: 0, earn: 0 };
        day.forEach(function (r) { M.addAd(ad, M.adFromRow(r)); });
        return ad.imps ? (ad.earn / ad.imps) * 1000 : null;
      }), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.12)", fill: true }
    ], { fmt: "money" });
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
    var head = '<div class="p-card" style="margin-top:18px;margin-bottom:18px"><div class="p-card-head"><div><h2>Website ads</h2>' +
      '<p class="p-card-sub">Google AdSense on guidnic.com and the web games.</p></div>' + syncBtn + '</div>' +
      '<div id="syncAdSenseMsg" class="form-msg" role="status" aria-live="polite" style="margin:0 0 12px;display:none"></div>';

    if (!a.hasRows) {
      return head + ctx.empty(
        "No website ad earnings yet",
        "This stays empty until Google approves guidnic.com. You can check that in AdSense under Sites.",
        "/portal/settings.html#sync"
      ) + "</div>";
    }

    var html = head + '<div class="kpi-grid">' +
      ctx.kpi({ label: "Website ad earnings", value: ctx.P.fmtMoney(a.earn), sub: "Google's estimate" }) +
      ctx.kpi({ label: "Earned per 1,000 pages", value: a.pageRpm == null ? "—" : ("$" + a.pageRpm.toFixed(2)), awaiting: a.pageViews ? null : "Awaiting data", sub: a.impRpm == null ? "Pages with ads" : ("$" + a.impRpm.toFixed(2) + " per 1,000 ads") }) +
      ctx.kpi({ label: "Ads shown", value: ctx.P.fmtInt(a.imps), sub: a.ctr == null ? "None on these dates" : (ctx.P.fmtInt(a.clicks) + " clicks (" + ctx.P.fmtPct(a.ctr) + ")") }) +
      ctx.kpi({ label: "Pages with ads", value: ctx.P.fmtInt(a.pageViews), sub: "Website and web games" }) +
      "</div>" + ctx.chartPair([{ id: "chAdSense", title: "Earnings" }, { id: "chAdSenseRpm", title: "Earned per 1,000 pages" }]) + "</div>";

    var unitsCard = breakdownCard(ctx, rows, "ad_unit_breakdown", "Website ads by spot");
    var countriesCard = breakdownCard(ctx, rows, "country_breakdown", "Website ads by country");
    if (unitsCard || countriesCard) {
      html += '<div class="panel-grid">' + unitsCard + countriesCard + "</div>";
    }
    return html;
  }

  function paintAdSense(ctx, rows, dates, labels) {
    var M = ctx.M;
    ctx.lineOrBar("chAdSense", labels, [
      {
        label: "Website ad earnings",
        data: M.align(dates, rows, function (day) { return M.sum(day, "estimated_earnings"); }),
        borderColor: "#158f77",
        backgroundColor: "rgba(21,143,119,.18)",
        fill: true
      }
    ], { fmt: "money" });
    ctx.lineOrBar("chAdSenseRpm", labels, [
      {
        label: "Earned per 1,000 pages",
        data: M.align(dates, rows, function (day) {
          var e = M.sum(day, "estimated_earnings") || 0;
          var pv = M.sum(day, "page_views") || 0;
          return pv > 0 ? (e / pv) * 1000 : null;
        }),
        borderColor: "#f2a51f",
        fill: false
      }
    ], { fmt: "money" });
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
          msg.textContent = "Synced AdSense (" + ctx.P.fmtInt(r.rows || 0) + " days). Refreshing…";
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
