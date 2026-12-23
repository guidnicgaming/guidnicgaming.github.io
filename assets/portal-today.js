/* Social views for today (Eastern), whatever the date filter says. Used by Home, Social and Made That Way.
 * Guidnic and Made That Way are shown side by side and never added together. */
(function () {
  var GUIDNIC = [
    { id: "youtube", label: "YouTube", table: "yt_channel_daily_metrics", access: "canAccessYouTube" },
    { id: "tiktok", label: "TikTok", table: "tiktok_account_daily_metrics", access: "canAccessTikTok" },
    { id: "instagram", label: "Instagram", table: "instagram_account_daily_metrics", access: "canAccessAnySocial", hideEmpty: true },
    { id: "facebook", label: "Facebook", table: "fb_page_daily_metrics", access: "canAccessFacebook" },
    { id: "x", label: "X", table: "x_account_daily_metrics", tabOnly: true },
    { id: "reddit", label: "Reddit", table: "reddit_account_daily_metrics", tabOnly: true }
  ];
  // These tables hold running totals, so a day's views are that day minus the day before.
  var MTW = [
    { id: "youtube", label: "YouTube", table: "mtw_channel_daily", running: true },
    { id: "tiktok", label: "TikTok", table: "mtw_social_daily", platform: "tiktok", running: true },
    { id: "instagram", label: "Instagram", table: "mtw_social_daily", platform: "instagram", running: true },
    { id: "facebook", label: "Facebook", table: "mtw_social_daily", platform: "facebook", running: true }
  ];

  function known(v) { return v !== null && v !== undefined; }

  function daysAgo(ctx, n) {
    var d = new Date(ctx.P.todayET() + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
  }

  // -> { item, today, yesterday, at, empty, failed }. A missing number is null, never zero.
  function read(ctx, item) {
    var out = { item: item, today: null, yesterday: null, at: "" };
    if (ctx.P.localFixture) {
      out.today = item.id === "facebook" && !item.running ? null : item.label.length * 40;
      out.yesterday = item.label.length * 55;
      out.at = new Date().toISOString();
      return Promise.resolve(out);
    }
    var col = item.running ? "views_total" : "views";
    return ctx.P.getClient().then(function (sb) {
      var q = sb.from(item.table).select("metric_date, updated_at, " + col).gte("metric_date", daysAgo(ctx, 2)).lte("metric_date", daysAgo(ctx, 0));
      return item.platform ? q.eq("platform", item.platform) : q;
    }).then(function (res) {
      if (res.error) throw res.error;
      var by = {};
      (res.data || []).forEach(function (r) {
        by[r.metric_date] = known(r[col]) ? Number(r[col]) : null;
        if (r.updated_at > out.at) out.at = r.updated_at;
      });
      function views(n) {
        var now = by[daysAgo(ctx, n)], before = by[daysAgo(ctx, n + 1)];
        if (!known(now)) return null;
        if (!item.running) return now;
        return known(before) ? Math.max(0, now - before) : null;
      }
      out.today = views(0);
      out.yesterday = views(1);
      out.empty = !(res.data || []).length;
      return out;
    }).catch(function () { out.failed = true; return out; });
  }

  function total(list, key) {
    var got = list.filter(function (x) { return known(x[key]); });
    return got.length ? got.reduce(function (n, x) { return n + x[key]; }, 0) : null;
  }

  function panel(ctx, name, href, list, wide) {
    var esc = ctx.esc;
    function text(v) { return known(v) ? ctx.P.fmtInt(v) : "—"; }
    function num(v) { return '<td class="num">' + text(v) + "</td>"; }
    function names(test) { return list.filter(test).map(function (x) { return x.item.label; }).join(", "); }
    var at = list.map(function (x) { return x.at; }).sort().pop();
    var waiting = names(function (x) { return !x.failed && !known(x.today); }), failed = names(function (x) { return x.failed; });
    var notes = (at ? "Updated " + ctx.fmtWhen(at) + ". " : "") + (waiting ? "No number for today yet: " + waiting + ". " : "") + (failed ? "Could not load: " + failed + "." : "");
    return '<div class="p-card ' + (wide ? "col-12" : "col-6") + '"><div class="p-card-head"><div><h2>' + esc(name) + '</h2><p class="p-card-sub">Social views today</p></div>' +
      (href ? '<a class="p-btn p-btn-ghost p-btn-sm" href="' + esc(href) + '">Open</a>' : "") + "</div>" +
      '<div class="kpi-value">' + text(total(list, "today")) + "</div>" +
      '<div class="table-scroll"><table class="p-table"><thead><tr><th>Platform</th><th class="num">Today so far</th><th class="num">Yesterday</th></tr></thead><tbody>' +
      list.map(function (x) { return "<tr><td>" + x.item.label + "</td>" + num(x.today) + num(x.yesterday) + "</tr>"; }).join("") +
      '</tbody><tfoot style="font-weight:700"><tr><td>Total</td>' + num(total(list, "today")) + num(total(list, "yesterday")) + "</tr></tfoot></table></div>" +
      '<p class="p-card-sub">' + esc(notes) + "</p></div>";
  }

  // brands: "guidnic", "mtw". Each person only gets the accounts they may see.
  function fill(ctx, slot, brands) {
    var P = ctx.P, user = ctx.user, groups = [];
    if (brands.indexOf("guidnic") >= 0) {
      var mine = GUIDNIC.filter(function (x) { return !x.tabOnly && P[x.access](user); });
      if (mine.length) groups.push({ name: "Guidnic", href: brands.length > 1 ? ctx.link("/portal/social.html") : "", items: mine });
    }
    if (brands.indexOf("mtw") >= 0 && P.isExec(user)) groups.push({ name: "Made That Way On Purpose", href: brands.length > 1 ? "/portal/made-that-way.html" : "", items: MTW });
    if (!slot || !groups.length) return;
    slot.innerHTML = '<p class="p-card-sub">Loading today\'s social views…</p>';
    Promise.all(groups.map(function (g) {
      return Promise.all(g.items.map(function (item) { return read(ctx, item); }));
    })).then(function (lists) {
      slot.innerHTML = '<div class="panel-grid">' + groups.map(function (g, i) {
        return panel(ctx, g.name, g.href, lists[i].filter(function (x) { return !(x.item.hideEmpty && x.empty); }), groups.length === 1);
      }).join("") + "</div>";
    });
  }

  function tile(ctx, today, yesterday) {
    return ctx.kpi({ label: "Views today", value: known(today) ? ctx.P.fmtInt(today) : "—",
      sub: (known(today) ? "So far" : "No number for today yet") + (known(yesterday) ? " · " + ctx.P.fmtInt(yesterday) + " yesterday" : "") });
  }

  // Swaps the waiting tile on one Guidnic platform's tab for the real number.
  function fillTile(ctx, el, id) {
    var item = GUIDNIC.filter(function (x) { return x.id === id; })[0];
    if (!el || !item) return;
    read(ctx, item).then(function (x) {
      if (!el.isConnected) return;
      el.outerHTML = x.failed ? ctx.kpi({ label: "Views today", value: "—", sub: "Could not load" }) : tile(ctx, x.today, x.yesterday);
    });
  }

  window.GuidnicToday = { fill: fill, tile: tile, fillTile: fillTile };
})();
