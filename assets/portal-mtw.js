/* "Made That Way On Purpose": YouTube, TikTok, Instagram and Facebook. Own tables, own syncs, own page.
 * Nothing here is read by Home, Social, Marketing or Revenue, and this page reads no Guidnic numbers. */
(function () {
  var CHANNEL_URL = "https://www.youtube.com/@madethatwayonpurpose";
  var GOALS = [
    { label: "Subscribers for the early tier", target: 500, key: "subscribers" },
    { label: "Subscribers for ad money", target: 1000, key: "subscribers" },
    { label: "Shorts views in 90 days, early tier", target: 3000000, key: "shorts90" },
    { label: "Shorts views in 90 days, ad money", target: 20000000, key: "shorts90" }
  ];
  var HANDLE = "@madethatwayonpurpose";
  var TABS = [
    { id: "overview", label: "All accounts" },
    { id: "youtube", label: "YouTube", url: CHANNEL_URL, followerLabel: "Subscribers" },
    { id: "tiktok", label: "TikTok", url: "https://www.tiktok.com/@madethatwayonpurpose", followerLabel: "Followers", note: "TikTok does not share saves or watch time with the portal. Those are in TikTok Studio." },
    { id: "instagram", label: "Instagram", url: "https://www.instagram.com/madethatwayonpurpose/", followerLabel: "Followers", saves: true },
    { id: "facebook", label: "Facebook", url: "https://www.facebook.com/madethatwayonpurpose", followerLabel: "Followers" }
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
      load(ctx).then(function (d) {
        function show() {
          document.querySelectorAll("#pageRoot canvas").forEach(function (c) {
            var chart = window.Chart && window.Chart.getChart && window.Chart.getChart(c);
            if (chart) chart.destroy();
          });
          var tab = currentTab();
          if (tab.id === "overview") paintOverview(ctx, d);
          else if (tab.id === "youtube") paint(ctx, d.days, d.videos);
          else paintSocial(ctx, d, tab);
        }
        show();
        if (window.__mtwHash) window.removeEventListener("hashchange", window.__mtwHash);
        window.__mtwHash = function () { notice = null; show(); };
        window.addEventListener("hashchange", window.__mtwHash);
      }).catch(function (err) {
        ctx.root.innerHTML = hero(ctx, currentTab()) + ctx.empty("Could not load this channel", (err && err.message) || "Try refreshing the page.", null);
      });
    }
  });

  function currentTab() {
    var id = (window.location.hash || "").slice(1).toLowerCase();
    return TABS.filter(function (t) { return t.id === id; })[0] || TABS[0];
  }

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
    var pair = await Promise.all([all("mtw_channel_daily", "metric_date"), all("mtw_video_metrics", "published_at"),
      all("mtw_social_daily", "metric_date"), all("mtw_social_posts", "published_at"), all("mtw_social_status", "platform")]);
    return { days: pair[0], videos: pair[1], socialDays: pair[2], posts: pair[3], status: pair[4] };
  }

  function sample(ctx) {
    var days = [], today = ctx.P.todayET();
    for (var i = 11; i >= 0; i--) {
      if (i === 5) continue;
      var n = 12 - i;
      days.push({ metric_date: addDays(today, -i), subscribers_total: n * 3, views_total: n * n * 90, shorts_views_total: n * n * 80, long_views_total: n * n * 10, likes_total: n * 12, comments_total: n, video_count: n, updated_at: new Date().toISOString() });
    }
    // Sample socials: TikTok working, Instagram connected with one missing number, Facebook not connected.
    var socialDays = [], posts = [], now = new Date().toISOString();
    days.slice(-4).forEach(function (d, i) {
      socialDays.push({ platform: "tiktok", metric_date: d.metric_date, followers_total: i * 2, views_total: (i + 1) * 190, likes_total: (i + 1) * 9, comments_total: i, shares_total: i * 2, saves_total: null, post_count: i + 1, updated_at: now });
      socialDays.push({ platform: "instagram", metric_date: d.metric_date, followers_total: i, views_total: null, likes_total: (i + 1) * 2, comments_total: 0, shares_total: i, saves_total: i + 1, post_count: i + 1, updated_at: now });
    });
    posts.push({ platform: "tiktok", post_id: "1", title: "Sample TikTok <b>", published_at: now, post_url: "https://www.tiktok.com/", duration_seconds: 37, views: 760, likes: 36, comments: 3, shares: 6, saves: null });
    posts.push({ platform: "instagram", post_id: "2", title: "Sample Reel", published_at: now, post_url: "https://www.instagram.com/", duration_seconds: null, views: null, likes: 8, comments: 0, shares: 3, saves: 4 });
    return { days: days, socialDays: socialDays, posts: posts, status: [
      { platform: "tiktok", state: "ok", message: null, last_ok_at: now },
      { platform: "instagram", state: "error", message: "Meta: sample sign-in problem", last_ok_at: now },
      { platform: "facebook", state: "not_connected", message: "Facebook and Instagram are not connected yet." }
    ], videos: [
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

  function hero(ctx, tab) {
    var bar = '<div class="lens-tabs" role="tablist" aria-label="Made That Way accounts">' + TABS.map(function (t) {
      return '<a class="lens-tab' + (t === tab ? " active" : "") + '" role="tab" aria-selected="' + (t === tab) + '" href="#' + t.id + '">' + t.label + "</a>";
    }).join("") + "</div>";
    return bar + '<div class="app-hero"><div><p class="eyebrow">' + (tab.url ? tab.label : "YouTube and socials") + '</p><h1>Made That Way On Purpose</h1>' +
      '<p>' + HANDLE + (tab.url ? ' · <a href="' + tab.url + '" target="_blank" rel="noopener">Open ' + (tab.id === "youtube" ? "channel" : "profile") + "</a>" : "") + ' · Counted separately from Guidnic</p></div>' +
      (ctx.P.isCEO(ctx.user) ? '<div style="margin-left:auto"><button type="button" class="p-btn p-btn-amber p-btn-sm" id="mtwSync">Sync now</button></div>' : "") + "</div>" +
      '<div id="mtwMsg" class="form-msg' + (notice ? " " + notice.kind : "") + '" role="status" aria-live="polite" style="margin:0 0 16px;' + (notice ? "" : "display:none") + '">' + (notice ? ctx.esc(notice.text) : "") + "</div>";
  }

  function paint(ctx, days, videos) {
    var int = ctx.P.fmtInt, esc = ctx.esc, r = rangeOf(ctx), last = days[days.length - 1];
    if (!last) {
      ctx.root.innerHTML = hero(ctx, TABS[1]) + ctx.empty("No numbers yet", "The first sync has not run. It runs every hour.", null);
      wire(ctx, TABS[1]);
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

    ctx.root.innerHTML = hero(ctx, TABS[1]) +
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
    wire(ctx, TABS[1]);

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

  function daysFor(d, id) {
    return d.socialDays.filter(function (r) { return r.platform === id; });
  }

  function shown(ctx, v) {
    return v === null || v === undefined ? "—" : ctx.P.fmtInt(v);
  }

  // Null when the platform never gave us this number, so it shows as a dash and not as zero.
  function gainedOrNull(days, r, key) {
    var any = days.some(function (d) { return d.metric_date <= r.end && d[key] !== null && d[key] !== undefined; });
    return any ? gained(days, r.start, r.end, key) : null;
  }

  function statusLine(ctx, st) {
    if (!st || st.state === "ok" && !st.message) return "";
    if (st.state === "ok") {
      // Instagram never reports on posts made before the switch to a professional account, so this is not a fault.
      var text = /converted to a business account/.test(st.message)
        ? "Posts from before this became a professional account show a dash, because Instagram does not share their views, shares or saves. They are left out of those totals."
        : "Some posts are missing numbers. " + st.message;
      return '<p class="p-card-sub" style="margin:0 0 16px">' + ctx.esc(text) + "</p>";
    }
    return '<div class="form-msg err" role="status" style="margin:0 0 16px">' + ctx.esc("The last sync failed, so these numbers may be old. " + st.message) + "</div>";
  }

  function notConnected(ctx, tab, st) {
    var failed = st && st.state === "error";
    return ctx.empty(failed ? tab.label + " could not sync" : tab.label + " is not connected yet",
      failed ? st.message : "Its numbers appear here after the one-time " + (tab.id === "tiktok" ? "TikTok" : "Meta") + " sign-in. The connection is separate from Guidnic's.", null);
  }

  function paintOverview(ctx, d) {
    var esc = ctx.esc, r = rangeOf(ctx);
    var cards = TABS.slice(1).map(function (t) {
      var yt = t.id === "youtube", days = yt ? d.days : daysFor(d, t.id), last = days[days.length - 1];
      var st = d.status.filter(function (s) { return s.platform === t.id; })[0];
      var stats = last
        ? [[yt ? last.subscribers_total : last.followers_total, t.followerLabel.toLowerCase()],
           [gainedOrNull(days, r, "views_total"), "views in this range"],
           [gainedOrNull(days, r, "likes_total"), "likes in this range"],
           [yt ? last.video_count : last.post_count, yt ? "public videos" : "posts"]].map(function (s) {
            return '<p class="channel-stat">' + shown(ctx, s[0]) + " " + s[1] + "</p>";
          }).join("") + (st && st.state === "error" ? '<p class="p-card-sub">Last sync failed</p>' : "")
        : '<p class="p-card-sub">' + (st && st.state === "error" ? "Last sync failed" : yt ? "No numbers yet" : "Not connected yet") + "</p>";
      return '<article class="p-card social-col" data-href="#' + t.id + '"><h2>' + t.label + '</h2><p class="p-card-sub">' + HANDLE + "</p>" +
        '<a class="p-btn p-btn-ghost p-btn-sm" href="' + esc(t.url) + '" target="_blank" rel="noopener">Open profile</a>' + stats +
        '<a class="channel-open" href="#' + t.id + '">Open ' + t.label + " ›</a></article>";
    }).join("");
    ctx.root.innerHTML = hero(ctx, TABS[0]) + '<div class="social-columns">' + cards + "</div>" +
      '<p class="p-card-sub">Each platform counts a view its own way, so views are not added together.</p>';
    ctx.root.querySelectorAll(".social-col[data-href]").forEach(function (card) {
      card.addEventListener("click", function (e) {
        if (!e.target.closest("a")) window.location.hash = card.getAttribute("data-href");
      });
    });
    wire(ctx, TABS[0]);
  }

  function paintSocial(ctx, d, tab) {
    var int = ctx.P.fmtInt, esc = ctx.esc, r = rangeOf(ctx);
    var days = daysFor(d, tab.id), last = days[days.length - 1];
    var st = d.status.filter(function (s) { return s.platform === tab.id; })[0];
    if (!last) {
      ctx.root.innerHTML = hero(ctx, tab) + notConnected(ctx, tab, st);
      wire(ctx, tab);
      return;
    }
    var len = Math.round((Date.parse(r.end) - Date.parse(r.start)) / 864e5) + 1;
    var prev = { start: addDays(r.start, -len), end: addDays(r.start, -1) };
    var canCompare = ctx.filters.compare !== "off" && days[0].metric_date <= prev.start;
    function tile(label, key) {
      var now = gainedOrNull(days, r, key), delta = "";
      if (canCompare && now !== null) {
        var before = gained(days, prev.start, prev.end, key);
        delta = ctx.deltaHtml(before > 0 ? (now - before) / before * 100 : null);
      }
      return ctx.kpi({ label: label, value: shown(ctx, now), sub: now === null ? "Not shared by " + tab.label : "Gained in this range", deltaHtml: delta });
    }
    var followersGained = gained(days, r.start, r.end, "followers_total");

    var headers = [{ label: "Title" }, { label: "Views", num: true }, { label: "Likes", num: true }, { label: "Comments", num: true }, { label: "Shares", num: true }]
      .concat(tab.saves ? [{ label: "Saves", num: true }] : []).concat([{ label: "Published" }]);
    function num(v) { return '<td class="num" data-sort="' + (v === null ? -1 : Number(v)) + '">' + shown(ctx, v) + "</td>"; }
    var records = d.posts.filter(function (p) { return p.platform === tab.id; }).sort(function (a, b) { return (b.views || 0) - (a.views || 0); }).map(function (p) {
      var title = esc(p.title || "Untitled post");
      return { cells: ["<td>" + (/^https:\/\//.test(p.post_url || "") ? '<a href="' + esc(p.post_url) + '" target="_blank" rel="noopener">' + title + "</a>" : title) + "</td>",
        num(p.views), num(p.likes), num(p.comments), num(p.shares)].concat(tab.saves ? [num(p.saves)] : [])
        .concat(["<td>" + esc(new Date(p.published_at).toLocaleDateString("en-CA", { timeZone: "America/New_York" })) + "</td>"]) };
    });

    ctx.root.innerHTML = hero(ctx, tab) + statusLine(ctx, st) +
      '<div class="kpi-grid">' +
        ctx.kpi({ label: "Followers", value: int(last.followers_total), sub: (followersGained >= 0 ? "+" : "−") + int(Math.abs(followersGained)) + " in this range" }) +
        tile("Views", "views_total") + tile("Likes", "likes_total") + tile("Comments", "comments_total") + tile("Shares", "shares_total") +
        (tab.saves ? tile("Saves", "saves_total") : "") +
        ctx.kpi({ label: "Posts", value: int(last.post_count), sub: "Scheduled posts are not counted until they go live" }) +
      "</div>" +
      ctx.card("Daily views", "New views each day, Eastern time. The first day also holds everything before the portal was connected.", ctx.chartBox("mtwSocialViews")) +
      ctx.card("Followers", "Running total at the end of each day.", ctx.chartBox("mtwSocialFollowers")) +
      ctx.card("Posts", "All-time numbers for every public post. Click a column to sort.", records.length ? ctx.sortableTable(headers, records) : ctx.empty("No public posts yet", "Each one shows up here within an hour of going live.", null)) +
      '<p class="p-card-sub">Last synced ' + esc(ctx.fmtWhen(last.updated_at)) + ". Syncs every hour." + (tab.note ? " " + esc(tab.note) : "") + "</p>";
    if (records.length) {
      var table = Array.prototype.slice.call(ctx.root.querySelectorAll("table.sticky-first")).pop();
      ctx.bindTable(table.parentNode, headers, records);
    }
    wire(ctx, tab);

    var byDay = {}, dates = [];
    days.forEach(function (x) { byDay[x.metric_date] = x; });
    for (var day = r.start; day <= r.end; day = addDays(day, 1)) dates.push(day);
    var labels = dates.map(function (x) { return x.slice(5); });
    ctx.lineOrBar("mtwSocialViews", labels, [{ label: "Views", data: dates.map(function (x) {
      var before = byDay[addDays(x, -1)], first = x === days[0].metric_date;
      if (!byDay[x] || byDay[x].views_total === null || !first && (!before || before.views_total === null)) return null;
      return gained(days, x, x, "views_total");
    }), backgroundColor: "#14233a" }], { type: "bar" });
    ctx.lineOrBar("mtwSocialFollowers", labels, [{ label: "Followers", data: dates.map(function (x) {
      return byDay[x] ? Number(byDay[x].followers_total) : null;
    }), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.12)", fill: true }]);
  }

  // Each tab syncs only its own account; "All accounts" syncs the four together.
  function wire(ctx, tab) {
    var btn = document.getElementById("mtwSync");
    if (!btn) return;
    btn.addEventListener("click", function () {
      btn.disabled = true;
      btn.textContent = "Syncing…";
      function call(sb, name, body) {
        return sb.functions.invoke(name, { body: body }).then(function (res) {
          if (res.error) throw res.error;
          return res.data || {};
        });
      }
      function youtube(sb) {
        return call(sb, "sync-mtw-youtube", {}).then(function () { return []; }, function () { return ["YouTube could not sync."]; });
      }
      function social(sb, sources) {
        return call(sb, "sync-mtw-social", { sources: sources }).then(function (data) {
          return (data.results || []).filter(function (x) { return x.state === "error" || x.state === "not_connected" && tab.id !== "overview"; }).map(function (x) { return x.message; });
        }, function () { return ["The social accounts could not sync."]; });
      }
      var run = ctx.P.localFixture ? Promise.resolve([]) : ctx.P.getClient().then(function (sb) {
        var jobs = [];
        if (tab.id === "youtube" || tab.id === "overview") jobs.push(youtube(sb));
        if (tab.id !== "youtube") jobs.push(social(sb, tab.id === "overview" ? ["tiktok", "instagram", "facebook"] : [tab.id]));
        return Promise.all(jobs).then(function (lists) { return [].concat.apply([], lists); });
      });
      run.then(function (issues) {
        issues = issues.filter(function (m, i) { return issues.indexOf(m) === i; });
        notice = issues.length ? { kind: "err", text: issues.join(" ") } : { kind: "ok", text: tab.id === "overview" ? "All connected accounts synced." : tab.label + " synced." };
      }).catch(function () {
        notice = { kind: "err", text: "Could not sync. The hourly sync will try again." };
      }).then(function () { ctx.reload(); });
    });
  }
})();
