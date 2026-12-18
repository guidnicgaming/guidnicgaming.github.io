/* "Made That Way On Purpose" YouTube channel. Its own tables, its own sync, its own page.
 * Nothing here is read by Home, Social, Marketing or Revenue, and this page reads no Guidnic numbers. */
(function () {
  var CHANNEL_URL = "https://www.youtube.com/@madethatwayonpurpose";
  var GOALS = [
    { label: "Subscribers for the early tier", target: 500, key: "subscribers" },
    { label: "Subscribers for ad money", target: 1000, key: "subscribers" },
    { label: "Shorts views in 90 days, early tier", target: 3000000, key: "shorts90" },
    { label: "Shorts views in 90 days, ad money", target: 20000000, key: "shorts90" }
  ];
  var notice = null;

  window.GuidnicPortalUI.boot({
    page: "mtw",
    charts: true,
    analytics: false,
    hideHealth: true,
    render: function (ctx) {
      if (!ctx.P.isExec(ctx.user)) {
        ctx.root.innerHTML = ctx.empty("Executives only", "This channel's numbers are visible to executives.", null);
        return;
      }
      load(ctx).then(function (d) { paint(ctx, d.days, d.videos); }).catch(function (err) {
        ctx.root.innerHTML = hero(ctx) + ctx.empty("Could not load this channel", (err && err.message) || "Try refreshing the page.", null);
      });
    }
  });

  function addDays(day, n) {
    var d = new Date(day + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  async function load(ctx) {
    if (ctx.P.localFixture) return sample(ctx);
    var sb = await ctx.P.getClient();
    async function all(table, order) {
      var out = [], page = 1000;
      for (var from = 0; ; from += page) {
        var res = await sb.from(table).select("*").order(order, { ascending: true }).range(from, from + page - 1);
        if (res.error) throw new Error(res.error.message);
        out = out.concat(res.data || []);
        if ((res.data || []).length < page) return out;
      }
    }
    var pair = await Promise.all([all("mtw_channel_daily", "metric_date"), all("mtw_video_metrics", "published_at")]);
    return { days: pair[0], videos: pair[1] };
  }

  function sample(ctx) {
    var days = [], today = ctx.P.todayET();
    for (var i = 11; i >= 0; i--) {
      if (i === 5) continue;
      var n = 12 - i;
      days.push({ metric_date: addDays(today, -i), subscribers_total: n * 3, views_total: n * n * 90, shorts_views_total: n * n * 80, long_views_total: n * n * 10, likes_total: n * 12, comments_total: n, video_count: n, updated_at: new Date().toISOString() });
    }
    return { days: days, videos: [
      { video_id: "a", format: "short", title: "Sample Short", published_at: today + "T16:00:00Z", duration_seconds: 37, views: 9000, likes: 120, comments: 8, video_url: CHANNEL_URL },
      { video_id: "b", format: "video", title: "Sample long video <b>", published_at: today + "T17:00:00Z", duration_seconds: 471, views: 1440, likes: 24, comments: 4, video_url: CHANNEL_URL }
    ] };
  }

  function rangeOf(ctx) {
    var f = ctx.filters, today = ctx.P.todayET();
    if (f.range === "custom" && f.from && f.to) return f.from <= f.to ? { start: f.from, end: f.to } : { start: f.to, end: f.from };
    return { start: addDays(today, 1 - (Number(f.range) || 30)), end: today };
  }

  // Rows hold running totals. The channel started at zero, so "before the first row" is 0.
  function totalAt(days, day, key) {
    var v = 0;
    for (var i = 0; i < days.length && days[i].metric_date <= day; i++) v = Number(days[i][key]) || 0;
    return v;
  }

  function gained(days, start, end, key) {
    return totalAt(days, end, key) - totalAt(days, addDays(start, -1), key);
  }

  function hero(ctx) {
    return '<div class="app-hero"><div><p class="eyebrow">YouTube channel</p><h1>Made That Way On Purpose</h1>' +
      '<p>@madethatwayonpurpose · <a href="' + CHANNEL_URL + '" target="_blank" rel="noopener">Open channel</a> · Counted separately from Guidnic</p></div>' +
      (ctx.P.isCEO(ctx.user) ? '<div style="margin-left:auto"><button type="button" class="p-btn p-btn-amber p-btn-sm" id="mtwSync">Sync now</button></div>' : "") + "</div>" +
      '<div id="mtwMsg" class="form-msg' + (notice ? " " + notice.kind : "") + '" role="status" aria-live="polite" style="margin:0 0 16px;' + (notice ? "" : "display:none") + '">' + (notice ? ctx.esc(notice.text) : "") + "</div>";
  }

  function paint(ctx, days, videos) {
    var int = ctx.P.fmtInt, esc = ctx.esc, r = rangeOf(ctx), last = days[days.length - 1];
    if (!last) {
      ctx.root.innerHTML = hero(ctx) + ctx.empty("No numbers yet", "The first sync has not run. It runs every hour.", null);
      wire(ctx);
      return;
    }
    var len = Math.round((Date.parse(r.end) - Date.parse(r.start)) / 864e5) + 1;
    var prevEnd = addDays(r.start, -1), prevStart = addDays(r.start, -len);
    var canCompare = ctx.filters.compare !== "off" && days[0].metric_date <= prevStart;
    function tile(label, key, sub) {
      var now = gained(days, r.start, r.end, key), delta = "";
      if (canCompare) {
        var before = gained(days, prevStart, prevEnd, key);
        delta = ctx.deltaHtml(before > 0 ? (now - before) / before * 100 : null);
      }
      return ctx.kpi({ label: label, value: int(now), sub: sub, deltaHtml: delta });
    }
    var subsGained = gained(days, r.start, r.end, "subscribers_total");
    var have = { subscribers: Number(last.subscribers_total) || 0, shorts90: gained(days, addDays(ctx.P.todayET(), -89), ctx.P.todayET(), "shorts_views_total") };

    var goals = '<div class="table-scroll"><table class="p-table"><thead><tr><th>Goal</th><th class="num">Now</th><th class="num">Needed</th><th class="num">Progress</th></tr></thead><tbody>' +
      GOALS.map(function (g) {
        var pct = Math.min(100, have[g.key] / g.target * 100);
        return "<tr><td>" + esc(g.label) + '</td><td class="num">' + int(have[g.key]) + '</td><td class="num">' + int(g.target) + '</td><td class="num">' + (pct > 0 && pct < 0.1 ? "under 0.1" : pct.toFixed(1)) + "%</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="p-card-sub">Watch hours are the other way to qualify (3,000 early tier, 8,000 for ad money from February 1, 2027). They are private to the channel owner, so check them in YouTube Studio.</p>';

    var headers = [{ label: "Title" }, { label: "Format" }, { label: "Views", num: true }, { label: "Likes", num: true }, { label: "Comments", num: true }, { label: "Length" }, { label: "Published" }];
    function cell(v, num) { return "<td" + (num ? ' class="num"' : "") + ">" + v + "</td>"; }
    var records = videos.slice().sort(function (a, b) { return b.views - a.views; }).map(function (v) {
      var s = Number(v.duration_seconds) || 0;
      return { cells: [
        cell('<a href="' + esc(v.video_url) + '" target="_blank" rel="noopener">' + esc(v.title) + "</a>"),
        cell(v.format === "short" ? "Short" : "Video"), cell(int(v.views), true), cell(int(v.likes), true), cell(int(v.comments), true),
        '<td data-sort="' + s + '">' + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + "</td>",
        cell(esc(new Date(v.published_at).toLocaleDateString("en-CA", { timeZone: "America/New_York" })))
      ] };
    });

    ctx.root.innerHTML = hero(ctx) +
      '<div class="kpi-grid">' +
        ctx.kpi({ label: "Subscribers", value: int(last.subscribers_total), sub: (subsGained >= 0 ? "+" : "−") + int(Math.abs(subsGained)) + " in this range" }) +
        tile("Views", "views_total", "Gained in this range") +
        tile("Shorts views", "shorts_views_total", "Gained in this range") +
        tile("Long video views", "long_views_total", "Gained in this range") +
        tile("Likes", "likes_total", "Gained in this range") +
        tile("Comments", "comments_total", "Gained in this range") +
        ctx.kpi({ label: "Public videos", value: int(last.video_count), sub: "Scheduled videos are not counted until they go live" }) +
      "</div>" +
      ctx.card("Daily views", "New views each day, Eastern time. Days without a sync are gaps.", ctx.chartBox("mtwViews")) +
      ctx.card("Subscribers", "Running total at the end of each day.", ctx.chartBox("mtwSubs")) +
      ctx.card("Road to getting paid", "YouTube's own bars, from the channel plan.", goals) +
      ctx.card("Videos", "All-time numbers for every public video. Click a column to sort.", records.length ? ctx.sortableTable(headers, records) : ctx.empty("No public videos yet", "Each one shows up here within an hour of going live.", null)) +
      '<p class="p-card-sub">Last synced ' + esc(ctx.fmtWhen(last.updated_at)) + ". Syncs every hour. YouTube rounds public subscriber counts once a channel passes 1,000.</p>";
    if (records.length) {
      var tableCard = Array.prototype.slice.call(ctx.root.querySelectorAll("table.sticky-first")).pop();
      ctx.bindTable(tableCard.parentNode, headers, records);
    }
    wire(ctx);

    var byDay = {}, dates = [];
    days.forEach(function (d) { byDay[d.metric_date] = d; });
    for (var day = r.start; day <= r.end; day = addDays(day, 1)) dates.push(day);
    var labels = dates.map(function (d) { return d.slice(5); });
    function series(key) {
      // A day after a missed day would hold two days of views, so it stays a gap too (except day one, which starts at 0).
      return dates.map(function (d) { return byDay[d] && (byDay[addDays(d, -1)] || d === days[0].metric_date) ? gained(days, d, d, key) : null; });
    }
    ctx.lineOrBar("mtwViews", labels, [
      { label: "Shorts", data: series("shorts_views_total"), backgroundColor: "#14233a" },
      { label: "Long videos", data: series("long_views_total"), backgroundColor: "#f2a51f" }
    ], { type: "bar" });
    ctx.lineOrBar("mtwSubs", labels, [
      { label: "Subscribers", data: dates.map(function (d) { return byDay[d] ? Number(byDay[d].subscribers_total) : null; }), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.12)", fill: true }
    ]);
  }

  function wire(ctx) {
    var btn = document.getElementById("mtwSync");
    if (!btn) return;
    btn.addEventListener("click", function () {
      btn.disabled = true;
      btn.textContent = "Syncing…";
      var run = ctx.P.localFixture ? Promise.resolve({ data: {} }) : ctx.P.getClient().then(function (sb) { return sb.functions.invoke("sync-mtw-youtube", { body: {} }); });
      run.then(function (res) {
        if (res.error) throw res.error;
        notice = { kind: "ok", text: "Channel synced." };
      }).catch(function () {
        notice = { kind: "err", text: "Could not sync the channel. The hourly sync will try again." };
      }).then(function () { ctx.reload(); });
    });
  }
})();
