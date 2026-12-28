/* Social views for today (Eastern), whatever the date filter says. Used by Home, Social and the channel pages.
 * Guidnic and each channel are shown side by side and never added together.
 * fillSite does the same for page views on guidnic.com, for the Website page. */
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
  function channelItems(id) {
    return [{ id: "youtube", label: "YouTube", table: id + "_channel_daily", running: true }].concat([["tiktok", "TikTok"], ["instagram", "Instagram"], ["facebook", "Facebook"]].map(function (p) {
      return { id: p[0], label: p[1], table: id + "_social_daily", platform: p[0], running: true };
    }));
  }
  var CHANNELS = [
    { id: "mtw", name: "Made That Way On Purpose", href: "/portal/made-that-way.html" },
    { id: "tla", name: "They Loved Anyway", href: "/portal/they-loved-anyway.html" }
  ];

  // The last thing drawn in each spot, shown again while a refresh loads the new numbers.
  var drawn = {};
  function hold(key, slot, words) { slot.innerHTML = drawn[key] || '<p class="p-card-sub">' + words + "</p>"; }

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

  function panel(ctx, name, href, list, count) {
    var esc = ctx.esc;
    function text(v) { return known(v) ? ctx.P.fmtInt(v) : "—"; }
    function num(v) { return '<td class="num">' + text(v) + "</td>"; }
    function names(test) { return list.filter(test).map(function (x) { return x.item.label; }).join(", "); }
    var at = list.map(function (x) { return x.at; }).sort().pop();
    var waiting = names(function (x) { return !x.failed && !known(x.today); }), failed = names(function (x) { return x.failed; });
    var notes = (at ? "Updated " + ctx.fmtWhen(at) + ". " : "") + (waiting ? "No number for today yet: " + waiting + ". " : "") + (failed ? "Could not load: " + failed + "." : "");
    return '<div class="p-card ' + (count === 1 ? "col-12" : count === 2 ? "col-6" : "col-4") + '"><div class="p-card-head"><div><h2>' + esc(name) + '</h2><p class="p-card-sub">Social views today</p></div>' +
      (href ? '<a class="p-btn p-btn-ghost p-btn-sm" href="' + esc(href) + '">Open</a>' : "") + "</div>" +
      '<div class="kpi-value">' + text(total(list, "today")) + "</div>" +
      '<div class="table-scroll"><table class="p-table"><thead><tr><th>Platform</th><th class="num">Today so far</th><th class="num">Yesterday</th></tr></thead><tbody>' +
      list.map(function (x) { return "<tr><td>" + x.item.label + "</td>" + num(x.today) + num(x.yesterday) + "</tr>"; }).join("") +
      '</tbody><tfoot style="font-weight:700"><tr><td>Total</td>' + num(total(list, "today")) + num(total(list, "yesterday")) + "</tr></tfoot></table></div>" +
      '<p class="p-card-sub">' + esc(notes) + "</p></div>";
  }

  // brands: "guidnic", "mtw", "tla". Each person only gets the accounts they may see.
  function fill(ctx, slot, brands) {
    var P = ctx.P, user = ctx.user, groups = [];
    if (brands.indexOf("guidnic") >= 0) {
      var mine = GUIDNIC.filter(function (x) { return !x.tabOnly && P[x.access](user); });
      if (mine.length) groups.push({ name: "Guidnic", href: brands.length > 1 ? ctx.link("/portal/social.html") : "", items: mine });
    }
    CHANNELS.forEach(function (c) {
      if (brands.indexOf(c.id) >= 0 && P.isExec(user)) groups.push({ name: c.name, href: brands.length > 1 ? c.href : "", items: channelItems(c.id) });
    });
    if (!slot || !groups.length) return;
    var key = "social:" + brands.join();
    hold(key, slot, "Loading today's social views…");
    Promise.all(groups.map(function (g) {
      return Promise.all(g.items.map(function (item) { return read(ctx, item); }));
    })).then(function (lists) {
      slot.innerHTML = '<div class="panel-grid">' + groups.map(function (g, i) {
        return panel(ctx, g.name, g.href, lists[i].filter(function (x) { return !(x.item.hideEmpty && x.empty); }), groups.length);
      }).join("") + "</div>";
      drawn[key] = slot.innerHTML;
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
    if (drawn["tile:" + id]) {
      var old = document.createElement("div");
      old.innerHTML = drawn["tile:" + id];
      el.innerHTML = old.firstChild.innerHTML;
    }
    read(ctx, item).then(function (x) {
      if (!el.isConnected) return;
      var html = x.failed ? ctx.kpi({ label: "Views today", value: "—", sub: "Could not load" }) : tile(ctx, x.today, x.yesterday);
      if (!x.failed) drawn["tile:" + id] = html;
      el.outerHTML = html;
    });
  }

  // Rows from site_events_daily, which counts live. No row means nobody visited, so that is a real zero.
  function readSite(ctx) {
    if (ctx.P.localFixture) {
      var rows = [];
      [0, 1].forEach(function (n) {
        rows.push({ day_et: daysAgo(ctx, n), app_slug: null, is_total: false, pageviews: 30 + n * 6, sessions: 20, appstore_clicks: 1 });
        ctx.P.getAuthorizedApps(ctx.user).slice(0, 3).forEach(function (app, i) {
          rows.push({ day_et: daysAgo(ctx, n), app_slug: app.slug, is_total: false, pageviews: 9 - i * 2 + n, sessions: 4, appstore_clicks: 1 });
        });
      });
      return Promise.resolve(rows);
    }
    return ctx.P.getClient().then(function (sb) {
      return sb.from("site_events_daily").select("day_et, app_slug, pageviews, is_total").gte("day_et", daysAgo(ctx, 1)).lte("day_et", daysAgo(ctx, 0));
    }).then(function (res) {
      if (res.error) throw res.error;
      return res.data || [];
    });
  }

  function fillSite(ctx, slot) {
    if (!slot) return;
    var P = ctx.P, all = P.seesAllMetrics(ctx.user), today = daysAgo(ctx, 0);
    hold("site", slot, "Loading today's website views…");
    readSite(ctx).then(function (rows) {
      var pages = {}, sum = { today: 0, yesterday: 0 };
      rows.forEach(function (r) {
        if (r.is_total || !P.canAccessApp(ctx.user, r.app_slug)) return;
        var key = r.app_slug || "", day = r.day_et === today ? "today" : "yesterday", views = Number(r.pageviews || 0);
        if (!pages[key]) pages[key] = { today: 0, yesterday: 0 };
        pages[key][day] += views;
        sum[day] += views;
      });
      function cells(x) { return '<td class="num">' + P.fmtInt(x.today) + '</td><td class="num">' + P.fmtInt(x.yesterday) + "</td>"; }
      var keys = Object.keys(pages).sort(function (a, b) { return pages[b].today - pages[a].today || pages[b].yesterday - pages[a].yesterday; });
      slot.innerHTML = '<div class="panel-grid"><div class="p-card col-12"><div class="p-card-head"><div><h2>' + (all ? "guidnic.com" : "Your apps' pages") + '</h2><p class="p-card-sub">Website views today</p></div></div>' +
        '<div class="kpi-value">' + P.fmtInt(sum.today) + "</div>" +
        '<div class="table-scroll"><table class="p-table"><thead><tr><th>Page</th><th class="num">Today so far</th><th class="num">Yesterday</th></tr></thead><tbody>' +
        keys.map(function (k) {
          var app = k && P.appBySlug(k);
          return "<tr><td>" + ctx.esc(k ? (app ? app.name : k.replace(/-/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); })) : "Home and other pages") + "</td>" + cells(pages[k]) + "</tr>";
        }).join("") +
        '</tbody><tfoot style="font-weight:700"><tr><td>Total</td>' + cells(sum) + "</tr></tfoot></table></div>" +
        '<p class="p-card-sub">Pages opened, Eastern time. Team devices are not counted.</p></div></div>';
      drawn.site = slot.innerHTML;
    }).catch(function () { slot.innerHTML = '<p class="p-card-sub">Could not load today\'s website views.</p>'; });
  }

  window.GuidnicToday = { fill: fill, tile: tile, fillTile: fillTile, fillSite: fillSite };
})();
