/* One page per video channel outside Guidnic: YouTube, TikTok, Instagram and Facebook.
 * The page picks its channel with <body data-channel="mtw">. Each channel has its own tables (mtw_*, tla_*) and its own syncs (sync-mtw-*, sync-tla-*).
 * Home shows today's views in a panel per channel (portal-today.js), never added together. Otherwise nothing here is read elsewhere, and this page reads no Guidnic numbers. */
(function () {
  // plan: shown when an account goes quiet; leave it out if the channel has no daily schedule.
  // stories: posts carry the couple they are about (the topic column), because titles differ on every platform.
  var CHANNELS = {
    mtw: { name: "Made That Way On Purpose", handle: "madethatwayonpurpose", plan: "The plan is one Short every day at 12 PM Eastern." },
    tla: { name: "They Loved Anyway", handle: "theylovedanyway", stories: true }
  };
  var ID = document.body.getAttribute("data-channel"), CHANNEL = CHANNELS[ID];
  var CHANNEL_URL = "https://www.youtube.com/@" + CHANNEL.handle;
  var HANDLE = "@" + CHANNEL.handle;
  var TABS = [
    { id: "overview", label: "All accounts" },
    { id: "zoom", label: "Month, week, day" },
    { id: "youtube", label: "YouTube", url: CHANNEL_URL, followerLabel: "Subscribers" },
    { id: "tiktok", label: "TikTok", url: "https://www.tiktok.com/@" + CHANNEL.handle, followerLabel: "Followers", note: "TikTok does not share saves with the portal either." },
    { id: "instagram", label: "Instagram", url: "https://www.instagram.com/" + CHANNEL.handle + "/", followerLabel: "Followers", saves: true },
    { id: "facebook", label: "Facebook", url: "https://www.facebook.com/" + CHANNEL.handle, followerLabel: "Followers" }
  ];
  // The four platforms, without the two tabs that show them together.
  var PLATFORMS = TABS.slice(2);
  var notice = null, W = window.GuidnicWatch;

  window.GuidnicPortalUI.boot({
    page: ID,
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
          window.GuidnicZoom.syncFilterBar();
          if (tab.id === "overview") paintOverview(ctx, d);
          else if (tab.id === "zoom") paintZoom(ctx, d, tab);
          else if (tab.id === "youtube") paint(ctx, d.days, d.videos);
          else paintSocial(ctx, d, tab);
        }
        show();
        if (window.__channelHash) window.removeEventListener("hashchange", window.__channelHash);
        window.__channelHash = function () { notice = null; show(); };
        window.addEventListener("hashchange", window.__channelHash);
      }).catch(function (err) {
        if (ctx.quiet) return;
        ctx.root.innerHTML = hero(ctx, currentTab()) + ctx.empty("Could not load this channel", (err && err.message) || "Try refreshing the page.", null);
      });
    }
  });

  function currentTab() {
    var id = (window.location.hash || "").slice(1).toLowerCase().split("/")[0];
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
    var pair = await Promise.all([all(ID + "_channel_daily", "metric_date"), all(ID + "_video_metrics", "published_at"),
      all(ID + "_social_daily", "metric_date"), all(ID + "_social_posts", "published_at"), all(ID + "_social_status", "platform")]);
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
    var hoursAgo = function (h) { return new Date(Date.now() - h * 36e5).toISOString(); };
    posts.push({ platform: "tiktok", post_id: "1", title: "Why do sample pens have holes? It's <b>not</b> for the ink. #pens", published_at: hoursAgo(50), post_url: "https://www.tiktok.com/", duration_seconds: 37, views: 500, likes: 30, comments: 3, shares: 6, saves: null });
    posts.push({ platform: "tiktok", post_id: "3", title: "Why are sample signs red? They were yellow.", published_at: hoursAgo(10), post_url: "https://www.tiktok.com/", duration_seconds: 41, views: 260, likes: 6, comments: 0, shares: 0, saves: null });
    posts.push({ platform: "tiktok", post_id: "4", title: "What's the sample hook? A clip.", published_at: hoursAgo(28), post_url: "https://www.tiktok.com/", duration_seconds: 33, views: 90, likes: 0, comments: 0, shares: 0, saves: null });
    posts.push({ platform: "instagram", post_id: "2", title: "Why do sample pens have holes? Safety. #pens", published_at: hoursAgo(20), post_url: "https://www.instagram.com/", duration_seconds: null, views: 310, likes: 8, comments: 0, shares: 3, saves: 4, watch_minutes: 74, avg_watch_seconds: 14.3, stayed_pct: 61.5 });
    return { days: days, socialDays: socialDays, posts: posts, status: [
      { platform: "tiktok", state: "ok", message: null, last_ok_at: now },
      { platform: "instagram", state: "error", message: "Meta: sample sign-in problem", last_ok_at: now },
      { platform: "facebook", state: "not_connected", message: "Facebook and Instagram are not connected yet." }
    ], videos: [
      { video_id: "a", format: "short", title: "Why do sample pens have holes? Not for ink", published_at: hoursAgo(50), duration_seconds: 37, views: 9000, likes: 120, comments: 8, shares: 14, watch_minutes: 3150, avg_watch_seconds: 21, stayed_pct: 71.2, video_url: CHANNEL_URL },
      { video_id: "c", format: "short", title: "Why are sample signs red? Once yellow", published_at: hoursAgo(10), duration_seconds: 41, views: 700, likes: 9, comments: 1, video_url: CHANNEL_URL },
      { video_id: "d", format: "short", title: "Why do sample cans hiss?", published_at: hoursAgo(6), duration_seconds: 39, views: 50, likes: 1, comments: 0, video_url: CHANNEL_URL },
      { video_id: "b", format: "video", title: "What's the sample hook? (+10 <b>reasons</b>)", published_at: hoursAgo(30), duration_seconds: 471, views: 1440, likes: 24, comments: 4, shares: 6, watch_minutes: 4320, avg_watch_seconds: 180, stayed_pct: 98, video_url: CHANNEL_URL }
    ] };
  }

  function rangeOf(ctx) {
    var f = ctx.filters, today = ctx.P.todayET();
    if (f.range === "custom" && f.from && f.to) return f.from <= f.to ? { start: f.from, end: f.to } : { start: f.to, end: f.from };
    return { start: addDays(today, 1 - (Number(f.range) || 30)), end: today };
  }

  // Finished days in the range, and the same number of days before it. Today is never finished. Null when nothing can be compared.
  function fairRange(ctx, r) {
    var yesterday = addDays(ctx.P.todayET(), -1), end = r.end > yesterday ? yesterday : r.end;
    if (end < r.start || ctx.filters.compare === "off") return null;
    var start = addDays(r.start, -Math.round((Date.parse(r.end) - Date.parse(r.start)) / 864e5) - 1);
    return { now: { start: r.start, end: end }, prev: { start: start, end: addDays(start, Math.round((Date.parse(end) - Date.parse(r.start)) / 864e5)) } };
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

  function dayCell(ctx, when) {
    var day = new Date(when).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    return '<td data-sort="' + ctx.esc(day) + '">' + ctx.esc(ctx.fmtDay(day, true)) + "</td>";
  }

  function hero(ctx, tab) {
    var bar = '<div class="lens-tabs" role="tablist" aria-label="' + CHANNEL.name + ' accounts">' + TABS.map(function (t) {
      return '<a class="lens-tab' + (t === tab ? " active" : "") + '" role="tab" aria-selected="' + (t === tab) + '" href="#' + t.id + '">' + t.label + "</a>";
    }).join("") + "</div>";
    return bar + '<div class="app-hero"><div><p class="eyebrow">' + (tab.url ? tab.label : "YouTube and socials") + '</p><h1>' + CHANNEL.name + "</h1>" +
      '<p>' + HANDLE + (tab.url ? ' · <a href="' + tab.url + '" target="_blank" rel="noopener">Open ' + (tab.id === "youtube" ? "channel" : "profile") + "</a>" : "") + ' · Counted separately from Guidnic</p></div>' +
      (ctx.P.isCEO(ctx.user) ? '<div style="margin-left:auto"><button type="button" class="p-btn p-btn-amber p-btn-sm" id="channelSync">Sync now</button></div>' : "") + "</div>" +
      '<div id="channelMsg" class="form-msg' + (notice ? " " + notice.kind : "") + '" role="status" aria-live="polite" style="margin:0 0 16px;' + (notice ? "" : "display:none") + '">' + (notice ? ctx.esc(notice.text) : "") + "</div>";
  }

  // Today and yesterday, whatever the date filter says. lists = one { rows, key } per platform.
  function todayTile(ctx, lists) {
    var today = ctx.P.todayET(), dates = [today, addDays(today, -1)];
    var got = lists.map(function (x) { return x.rows.length ? dailySeries(x.rows, x.key, dates, false) : [null, null]; });
    return window.GuidnicToday.tile(ctx, sumOrNull(got.map(function (g) { return g[0]; })), sumOrNull(got.map(function (g) { return g[1]; })));
  }

  function paint(ctx, days, videos) {
    var int = ctx.P.fmtInt, esc = ctx.esc, r = rangeOf(ctx), last = days[days.length - 1];
    if (!last) {
      ctx.root.innerHTML = hero(ctx, PLATFORMS[0]) + ctx.empty("No numbers yet", "The first sync has not run. It runs every hour.", null);
      wire(ctx, PLATFORMS[0]);
      return;
    }
    var fair = fairRange(ctx, r), canCompare = fair && days[0].metric_date <= fair.prev.start;
    function tile(label, key, sub) {
      var now = gained(days, r.start, r.end, key), delta = "";
      if (canCompare) {
        var before = gained(days, fair.prev.start, fair.prev.end, key), done = gained(days, fair.now.start, fair.now.end, key);
        delta = ctx.deltaHtml(before > 0 ? (done - before) / before * 100 : null);
      }
      return ctx.kpi({ label: label, value: int(now), sub: sub, deltaHtml: delta });
    }
    var subsGained = gained(days, r.start, r.end, "subscribers_total");

    var headers = [{ label: "Title" }, { label: "Format" }, { label: "Views", num: true }].concat(W.columns, [{ label: "Likes", num: true }, { label: "Comments", num: true }, { label: "Shares", num: true }, { label: "Length" }, { label: "Published" }]);
    function cell(v, num) { return "<td" + (num ? ' class="num"' : "") + ">" + v + "</td>"; }
    var records = videos.slice().sort(function (a, b) { return b.views - a.views; }).map(function (v) {
      var s = Number(v.duration_seconds) || 0;
      return { cells: [
        cell('<a href="' + esc(v.video_url) + '" target="_blank" rel="noopener">' + esc(v.title) + "</a>"),
        cell(v.format === "short" ? "Short" : "Video"), cell(int(v.views), true)].concat(W.cells(ctx, W.item("youtube", v)), [cell(int(v.likes), true), cell(int(v.comments), true), cell(shown(ctx, v.shares), true),
        '<td data-sort="' + s + '">' + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + "</td>",
        dayCell(ctx, v.published_at)
      ]) };
    });

    ctx.root.innerHTML = hero(ctx, PLATFORMS[0]) +
      '<div class="kpi-grid">' +
        ctx.kpi({ label: "Subscribers", value: int(last.subscribers_total), sub: (subsGained >= 0 ? "+" : "−") + int(Math.abs(subsGained)) + " in this range" }) +
        todayTile(ctx, [{ rows: days, key: "views_total" }]) +
        tile("Views", "views_total", "Gained in this range") +
        tile("Shorts views", "shorts_views_total", "Gained in this range") +
        tile("Long video views", "long_views_total", "Gained in this range") +
        tile("Likes", "likes_total", "Gained in this range") +
        tile("Comments", "comments_total", "Gained in this range") +
        W.tiles(ctx, "youtube", videos.map(function (v) { return W.item("youtube", v); }), watchGained(days, r)) +
        ctx.kpi({ label: "Public videos", value: int(last.video_count), sub: "Scheduled videos are not counted until they go live" }) +
      "</div>" +
      '<div id="channelChart" class="card-gap"></div>' +
      window.GuidnicGoals.card(ctx, "youtube", goalNumbers(ctx, { days: days }, "youtube")) +
      ctx.card("Videos", "All-time numbers for every public video. Click a column to sort.", records.length ? ctx.sortableTable(headers, records) : ctx.empty("No public videos yet", "Each one shows up here within an hour of going live.", null)) +
      '<p class="p-card-sub">Last synced ' + esc(ctx.fmtWhen(last.updated_at)) + ". Syncs every hour. YouTube rounds public subscriber counts once a channel passes 1,000. " + esc(W.note("youtube")) + "</p>";
    if (records.length) {
      var tableCard = Array.prototype.slice.call(ctx.root.querySelectorAll("table.sticky-first")).pop();
      ctx.bindTable(tableCard.parentNode, headers, records);
    }
    wire(ctx, PLATFORMS[0]);

    function part(id, label, color, key) {
      var p = window.GuidnicZoom.platform(id, label, days, { running: true, views: key, followers: "subscribers_total", interactions: [] });
      p.color = color;
      return p;
    }
    var both = window.GuidnicSwipe.social([part("youtube", "Shorts", "#14233a", "shorts_views_total"), part("youtube", "Long videos", "#f2a51f", "long_views_total")], "", FIRST_DAY)
      .filter(function (m) { return m.id === "views"; });
    swipe(ctx, "youtube", "YouTube over time", last.updated_at, both.concat(window.GuidnicSwipe.social([channelPlatform({ days: days }, PLATFORMS[0])], "Subscribers").slice(1)));
  }

  var FIRST_DAY = "The first day also holds everything from before the portal was connected.";

  function channelPlatform(d, t) {
    return window.GuidnicZoom.platform(t.id, t.label, platformRows(d, t), {
      running: true, views: "views_total", followers: columnFor(t.id, "followers"),
      interactions: ["likes_total", "comments_total"].concat(t.id === "youtube" ? [] : ["shares_total", "saves_total"])
    });
  }

  function swipe(ctx, key, title, updated, metrics) {
    window.GuidnicSwipe.mount(ctx, document.getElementById("channelChart"), {
      key: ID + "-" + key, title: title, sub: "Swipe the chart or tap the arrows for other dates.", raw: true,
      build: function () { return { metrics: metrics, updated: updated }; }
    });
  }

  function daysFor(d, id) {
    return d.socialDays.filter(function (r) { return r.platform === id; });
  }

  // Fixed 30 and 90 day windows: the date filter must not move the platforms' own bars.
  function goalNumbers(ctx, d, id) {
    var today = ctx.P.todayET(), yt = id === "youtube", days = yt ? d.days : daysFor(d, id), last = days[days.length - 1];
    if (!last) return {};
    if (yt) return { followers: last.subscribers_total, shorts90: gained(days, addDays(today, -89), today, "shorts_views_total") };
    return {
      followers: last.followers_total,
      views30: gainedOrNull(days, { start: addDays(today, -29), end: today }, "views_total"),
      minuteVideos: d.posts.filter(function (p) { return p.platform === id && Number(p.duration_seconds) >= 60; }).length
    };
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

  // ---- All accounts: the four platforms added together, laid out like the portal Home page.

  function platformRows(d, t) {
    return t.id === "youtube" ? d.days : daysFor(d, t.id);
  }

  // YouTube's table names two columns differently and has no shares.
  function columnFor(id, metric) {
    if (metric === "followers") return id === "youtube" ? "subscribers_total" : "followers_total";
    return id === "youtube" && metric === "shares" ? null : metric + "_total";
  }

  function hasNumber(v) { return v !== null && v !== undefined; }

  // One value per day. Followers are a running total, the rest are new that day. Days without a sync are gaps.
  function dailySeries(rows, key, dates, running) {
    var byDay = {};
    rows.forEach(function (x) { byDay[x.metric_date] = x; });
    return dates.map(function (day) {
      var now = byDay[day], before = byDay[addDays(day, -1)];
      if (!key || !now || !hasNumber(now[key])) return null;
      if (running) return Number(now[key]);
      if (day !== rows[0].metric_date && (!before || !hasNumber(before[key]))) return null;
      return gained(rows, day, day, key);
    });
  }

  function sumOrNull(list) {
    var got = list.filter(hasNumber);
    return got.length ? got.reduce(function (n, v) { return n + Number(v); }, 0) : null;
  }

  // The sync names the story where it can. Otherwise titles and captions open with the same question on every platform, so the question is the topic.
  function topicOf(p) {
    var text = String(p.topic || p.title || "").trim(), end = p.topic ? -1 : text.indexOf("?");
    return end > 0 ? text.slice(0, end + 1) : text;
  }

  // Instagram never says how long a video is, so use the same Short on another account, posted closest in time.
  function lengthOf(d, p) {
    if (Number(p.duration_seconds) || p.platform !== "instagram") return null;
    var key = topicKey(p), best = null;
    allPosts(d).forEach(function (x) {
      var s = Number(x.seconds), gap = Math.abs(Date.parse(x.at) - Date.parse(p.published_at));
      if (key && s > 0 && s <= 180 && topicKey(x) === key && (!best || gap < best.gap)) best = { seconds: s, gap: gap };
    });
    return best && best.seconds;
  }

  function watchItems(d, id) {
    if (id === "youtube") return d.videos.map(function (v) { return W.item(id, v); });
    return d.posts.filter(function (p) { return p.platform === id; }).map(function (p) { return W.item(id, p, lengthOf(d, p)); });
  }

  // Minutes added in the range. Watch time was first recorded partway through, and everything before that is not "gained".
  function watchGained(days, r) {
    var got = days.filter(function (x) { return hasNumber(x.watch_minutes_total) && x.metric_date <= r.end; });
    var before = got.filter(function (x) { return x.metric_date < r.start; }).pop() || got[0], last = got[got.length - 1];
    return !last || last === before ? null : Math.max(0, last.watch_minutes_total - before.watch_minutes_total);
  }

  function topicKey(p) {
    return topicOf(p).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function allPosts(d) {
    return d.videos.map(function (v) {
      return { platform: "youtube", short: v.format === "short", title: v.title, topic: v.topic, url: v.video_url, views: v.views, likes: v.likes, seconds: v.duration_seconds, at: v.published_at };
    }).concat(d.posts.map(function (p) {
      return { platform: p.platform, short: true, title: p.title, topic: p.topic, url: p.post_url, views: p.views, likes: p.likes, seconds: p.duration_seconds, at: p.published_at };
    }));
  }

  // One row per topic with its views on each platform. Likes are only compared where views are known.
  function topicsOf(posts) {
    var map = {};
    posts.forEach(function (p) {
      var key = topicKey(p);
      if (!key) return;
      var t = map[key] || (map[key] = { key: key, title: topicOf(p), on: {}, total: 0, likes: 0, first: p.at });
      var slot = t.on[p.platform] || (t.on[p.platform] = { views: null, url: p.url });
      if (hasNumber(p.views)) {
        slot.views = (slot.views || 0) + Number(p.views);
        t.total += Number(p.views);
        t.likes += Number(p.likes) || 0;
      }
      if (Date.parse(p.at) < Date.parse(t.first)) t.first = p.at;
    });
    return Object.keys(map).map(function (k) {
      var t = map[k];
      t.perDay = t.total / Math.max(1, (Date.now() - Date.parse(t.first)) / 864e5);
      t.likeRate = t.total ? t.likes / t.total * 100 : null;
      return t;
    }).sort(function (a, b) { return b.total - a.total; });
  }

  // Clips cut from a long video are extras, not part of a daily plan. A story has a Short and a long film, and its Short goes everywhere.
  function shouldBeEverywhere(posts) {
    return posts[CHANNEL.stories ? "some" : "every"](function (p) { return p.short; });
  }

  // What this channel can act on: failed syncs, a daily Short that did not go out, TikTok's length rule, the AI label.
  function warnings(ctx, all, posts, topics) {
    var items = [], hour = 36e5, now = Date.now();
    function add(id, title, text) { items.push('<a class="attention-item" href="#' + id + '"><strong>' + ctx.esc(title) + "</strong><span>" + ctx.esc(text) + "</span></a>"); }
    all.forEach(function (a) {
      var t = a.tab, failed = a.status && a.status.state === "error";
      if (failed || !a.last) {
        add(t.id, t.label + (failed ? " did not sync" : " has no numbers yet"), failed ? (a.last ? "Its numbers here may be old. " : "") + (a.status.message || "") : "It is left out of these totals.");
        return;
      }
      var mine = posts.filter(function (p) { return p.platform === t.id; });
      // Two weeks back, and a few hours of grace so the hourly sync can catch up.
      var missing = topics.filter(function (x) {
        var age = now - Date.parse(x.first);
        return age > 3 * hour && age < 14 * 24 * hour && !x.on[t.id] &&
          shouldBeEverywhere(posts.filter(function (p) { return topicKey(p) === x.key; })) &&
          (t.id !== "youtube" || Object.keys(x.on).length > 1);
      });
      if (missing.length) {
        add(t.id, (missing.length === 1 ? "1 Short is" : missing.length + " Shorts are") + " not on " + t.label, missing.slice(0, 3).map(function (x) { return x.title; }).join(" ") + (missing.length > 3 ? " and more." : ""));
      } else {
        var newest = Math.max.apply(null, mine.map(function (p) { return Date.parse(p.at); }));
        if (CHANNEL.plan && mine.length && now - newest > 30 * hour) add(t.id, "Nothing new on " + t.label + " for over a day", CHANNEL.plan);
      }
      if (t.id === "tiktok" && mine.length && !mine.some(function (p) { return Number(p.seconds) >= 60; })) {
        add("tiktok", "TikTok can't pay for our videos yet", "Only videos of 1 minute or longer earn. None of our " + mine.length + " are that long.");
      }
    });
    var unlabeled = ["instagram", "facebook"].filter(function (id) {
      return posts.some(function (p) { return p.platform === id && now - Date.parse(p.at) < 24 * hour; });
    });
    if (unlabeled.length) add(unlabeled[0], "Check the AI label on today's post", "It has to be added by hand on " + unlabeled.map(function (id) { return id === "instagram" ? "Instagram" : "Facebook"; }).join(" and ") + " after the post goes live.");
    return items.join("") || '<p class="p-card-sub">Every account is syncing and every Short went out.</p>';
  }

  function paintOverview(ctx, d) {
    var esc = ctx.esc, int = ctx.P.fmtInt, r = rangeOf(ctx), dates = [];
    for (var day = r.start; day <= r.end; day = addDays(day, 1)) dates.push(day);
    var fair = fairRange(ctx, r);

    var all = PLATFORMS.map(function (t) {
      var rows = platformRows(d, t), last = rows[rows.length - 1], yt = t.id === "youtube";
      var out = { tab: t, rows: rows, last: last, status: d.status.filter(function (x) { return x.platform === t.id; })[0] };
      if (!last) return out;
      out.followers = Number(last[columnFor(t.id, "followers")]) || 0;
      out.posts = Number(yt ? last.video_count : last.post_count) || 0;
      ["followers", "views", "likes", "comments", "shares"].forEach(function (m) {
        var key = columnFor(t.id, m);
        out[m + "Gained"] = key ? gainedOrNull(rows, r, key) : null;
      });
      return out;
    });
    var live = all.filter(function (a) { return a.last; });
    if (!live.length) {
      ctx.root.innerHTML = hero(ctx, TABS[0]) + ctx.empty("No numbers yet", "The first sync has not run. It runs every hour.", null);
      wire(ctx, TABS[0]);
      return;
    }
    // A platform with less history than the earlier period would make growth look bigger than it is.
    var canCompare = fair && live.every(function (a) { return a.rows[0].metric_date <= fair.prev.start; });

    function total(field) { return sumOrNull(live.map(function (a) { return a[field]; })); }
    function combined(metric) {
      var lists = live.map(function (a) { return dailySeries(a.rows, columnFor(a.tab.id, metric), dates, metric === "followers"); });
      return dates.map(function (_, i) { return sumOrNull(lists.map(function (l) { return l[i]; })); });
    }
    function from(metric) {
      return live.filter(function (a) { return hasNumber(a[metric + "Gained"]); }).map(function (a) { return a.tab.label; }).join(" + ");
    }
    function tile(label, metric) {
      var now = total(metric + "Gained"), delta = "";
      if (canCompare && now !== null) {
        var over = function (range) { return sumOrNull(live.map(function (a) { var key = columnFor(a.tab.id, metric); return key ? gainedOrNull(a.rows, range, key) : null; })); };
        var before = over(fair.prev);
        delta = ctx.deltaHtml(before > 0 ? (over(fair.now) - before) / before * 100 : null);
      }
      return ctx.kpi({ label: label, value: shown(ctx, now), sub: from(metric) || "Not shared yet", deltaHtml: delta, spark: ctx.spark(combined(metric)) });
    }
    function signed(v) { return hasNumber(v) ? (v >= 0 ? "+" : "−") + int(Math.abs(v)) : "—"; }

    var posts = allPosts(d), topics = topicsOf(posts);

    var viewsTotal = total("viewsGained");
    function row(name, a) {
      function num(v) { return '<td class="num">' + v + "</td>"; }
      return "<tr>" + name + num(shown(ctx, a.followers)) + num(signed(a.followersGained)) + num(shown(ctx, a.viewsGained)) +
        num(viewsTotal > 0 && hasNumber(a.viewsGained) ? (a.viewsGained / viewsTotal * 100).toFixed(0) + "%" : "—") +
        num(shown(ctx, a.likesGained)) + num(shown(ctx, a.commentsGained)) + num(shown(ctx, a.sharesGained)) + num(shown(ctx, a.posts)) + "</tr>";
    }
    var sums = {};
    ["followers", "followersGained", "viewsGained", "likesGained", "commentsGained", "sharesGained", "posts"].forEach(function (f) { sums[f] = total(f); });
    var platforms = '<div class="table-scroll"><table class="p-table"><thead><tr><th>Platform</th><th class="num">Followers</th><th class="num">New</th><th class="num">Views</th><th class="num">Share of views</th><th class="num">Likes</th><th class="num">Comments</th><th class="num">Shares</th><th class="num">Posts</th></tr></thead><tbody>' +
      all.map(function (a) { return row('<td><a href="#' + a.tab.id + '">' + a.tab.label + "</a></td>", a); }).join("") +
      '</tbody><tfoot style="font-weight:700">' + row("<td>All together</td>", sums) + "</tfoot></table></div>";

    var headers = [{ label: CHANNEL.stories ? "Story" : "Topic" }].concat(PLATFORMS.map(function (t) { return { label: t.label, num: true }; }))
      .concat([{ label: "All views", num: true }, { label: "Views a day", num: true }, { label: "Likes per 100 views", num: true }]);
    function numCell(v, text) { return '<td class="num" data-sort="' + (hasNumber(v) ? v : -1) + '">' + text + "</td>"; }
    var records = topics.map(function (t) {
      return { cells: ['<td style="min-width:150px">' + esc(t.title) + "</td>"].concat(PLATFORMS.map(function (tab) {
        var slot = t.on[tab.id], text = slot ? shown(ctx, slot.views) : '<span class="p-card-sub">Not posted</span>';
        return numCell(slot ? slot.views : null, slot && /^https:\/\//.test(slot.url || "") ? '<a href="' + esc(slot.url) + '" target="_blank" rel="noopener">' + text + "</a>" : text);
      })).concat([numCell(t.total, "<strong>" + int(t.total) + "</strong>"), numCell(t.perDay, int(t.perDay)), numCell(t.likeRate, t.likeRate === null ? "—" : t.likeRate.toFixed(1))]) };
    });
    var goals = PLATFORMS.reduce(function (o, t) { o[t.id] = goalNumbers(ctx, d, t.id); return o; }, {});
    var next = window.GuidnicGoals.closest(goals);

    ctx.root.innerHTML = hero(ctx, TABS[0]) +
      '<div class="panel-grid">' +
        '<div class="col-8" id="channelChart"></div>' +
        '<div class="p-card col-4"><div class="p-card-head"><div><h2>Needs attention</h2><p class="p-card-sub">' + (CHANNEL.plan ? "Checked against the daily plan" : "Syncs and missing posts") + '</p></div></div><div class="attention-list">' + warnings(ctx, all, posts, topics) + "</div></div>" +
      "</div>" +
      '<div id="socialToday"></div>' +
      '<div class="kpi-grid">' +
        ctx.kpi({ label: "Total followers", value: int(sums.followers), sub: signed(sums.followersGained) + " in this range", spark: ctx.spark(combined("followers")) }) +
        todayTile(ctx, live.map(function (a) { return { rows: a.rows, key: "views_total" }; })) +
        tile("Total views", "views") + tile("Total likes", "likes") + tile("Total comments", "comments") + tile("Total shares", "shares") +
        ctx.kpi({ label: "Total posts", value: int(sums.posts), sub: "Live now. Scheduled posts are not counted" }) +
        (next ? ctx.kpi({ label: "Closest to paying", value: next.pct, sub: esc(next.name + ": " + int(next.now) + " of " + int(next.target) + " " + next.what) }) : "") +
      "</div>" +
      ctx.card("Platform by platform", "Followers and posts are totals today. The rest was gained in this range. Open a platform for its full page.", platforms) +
      W.compare(ctx, PLATFORMS.map(function (t) { return { label: t.label, href: "#" + t.id, videos: watchItems(d, t.id) }; })) +
      ctx.card(CHANNEL.stories ? "Which stories win" : "Which topics win", "Every " + (CHANNEL.stories ? "story" : "topic") + " with its views on all platforms added up, all time. Views a day is fairer to new ones. Click a column to sort.", records.length ? '<div id="channelTop">' + ctx.sortableTable(headers, records) + "</div>" : ctx.empty("No public posts yet", "Each one shows up here within an hour of going live.", null)) +
      window.GuidnicGoals.overview(ctx, goals) +
      '<p class="p-card-sub">Each platform counts a view its own way, and one person can follow on more than one, so read the totals as a guide. YouTube shares are only counted for each video, on its own page.</p>';
    window.GuidnicToday.fill(ctx, document.getElementById("socialToday"), [ID]);
    if (records.length) ctx.bindTable(document.getElementById("channelTop"), headers, records);
    wire(ctx, TABS[0]);

    swipe(ctx, "all", "Every platform over time", live.reduce(function (at, a) { return a.last.updated_at > at ? a.last.updated_at : at; }, ""),
      window.GuidnicSwipe.social(PLATFORMS.map(function (t) { return channelPlatform(d, t); }), "", FIRST_DAY.replace("The", "Each platform's")));
  }

  function paintZoom(ctx, d, tab) {
    window.GuidnicZoom.paint(ctx, {
      head: hero(ctx, tab),
      platforms: PLATFORMS.map(function (t) {
        var p = channelPlatform(d, t);
        p.listed = true;
        return p;
      }),
      posts: allPosts(d),
      notes: ["Each platform's first day also holds everything from before it was connected."]
    });
    wire(ctx, tab);
  }

  function paintSocial(ctx, d, tab) {
    var int = ctx.P.fmtInt, esc = ctx.esc, r = rangeOf(ctx);
    var days = daysFor(d, tab.id), last = days[days.length - 1];
    var st = d.status.filter(function (s) { return s.platform === tab.id; })[0];
    if (!last) {
      ctx.root.innerHTML = hero(ctx, tab) + notConnected(ctx, tab, st) + window.GuidnicGoals.card(ctx, tab.id, {});
      wire(ctx, tab);
      return;
    }
    var fair = fairRange(ctx, r), canCompare = fair && days[0].metric_date <= fair.prev.start;
    function tile(label, key) {
      var now = gainedOrNull(days, r, key), delta = "";
      if (canCompare && now !== null) {
        var before = gained(days, fair.prev.start, fair.prev.end, key), done = gained(days, fair.now.start, fair.now.end, key);
        delta = ctx.deltaHtml(before > 0 ? (done - before) / before * 100 : null);
      }
      return ctx.kpi({ label: label, value: shown(ctx, now), sub: now === null ? "Not shared by " + tab.label : "Gained in this range", deltaHtml: delta });
    }
    var followersGained = gained(days, r.start, r.end, "followers_total");

    var headers = [{ label: "Title" }, { label: "Views", num: true }].concat(W.columns, [{ label: "Likes", num: true }, { label: "Comments", num: true }, { label: "Shares", num: true }])
      .concat(tab.saves ? [{ label: "Saves", num: true }] : []).concat([{ label: "Published" }]);
    function num(v) { return '<td class="num" data-sort="' + (v === null ? -1 : Number(v)) + '">' + shown(ctx, v) + "</td>"; }
    var records = d.posts.filter(function (p) { return p.platform === tab.id; }).sort(function (a, b) { return (b.views || 0) - (a.views || 0); }).map(function (p) {
      var title = esc(p.title || "Untitled post");
      return { cells: ["<td>" + (/^https:\/\//.test(p.post_url || "") ? '<a href="' + esc(p.post_url) + '" target="_blank" rel="noopener">' + title + "</a>" : title) + "</td>",
        num(p.views)].concat(W.cells(ctx, W.item(tab.id, p, lengthOf(d, p))), [num(p.likes), num(p.comments), num(p.shares)]).concat(tab.saves ? [num(p.saves)] : [])
        .concat([dayCell(ctx, p.published_at)]) };
    });

    ctx.root.innerHTML = hero(ctx, tab) + statusLine(ctx, st) +
      '<div class="kpi-grid">' +
        ctx.kpi({ label: "Followers", value: int(last.followers_total), sub: (followersGained >= 0 ? "+" : "−") + int(Math.abs(followersGained)) + " in this range" }) +
        todayTile(ctx, [{ rows: days, key: "views_total" }]) +
        tile("Views", "views_total") + tile("Likes", "likes_total") + tile("Comments", "comments_total") + tile("Shares", "shares_total") +
        (tab.saves ? tile("Saves", "saves_total") : "") +
        W.tiles(ctx, tab.id, watchItems(d, tab.id), watchGained(days, r)) +
        ctx.kpi({ label: "Posts", value: int(last.post_count), sub: "Scheduled posts are not counted until they go live" }) +
      "</div>" +
      '<div id="channelChart" class="card-gap"></div>' +
      window.GuidnicGoals.card(ctx, tab.id, goalNumbers(ctx, d, tab.id)) +
      ctx.card("Posts", "All-time numbers for every public post. Click a column to sort.", records.length ? ctx.sortableTable(headers, records) : ctx.empty("No public posts yet", "Each one shows up here within an hour of going live.", null)) +
      '<p class="p-card-sub">Last synced ' + esc(ctx.fmtWhen(last.updated_at)) + ". Syncs every hour." + (tab.note ? " " + esc(tab.note) : "") + " " + esc(W.note(tab.id)) + "</p>";
    if (records.length) {
      var table = Array.prototype.slice.call(ctx.root.querySelectorAll("table.sticky-first")).pop();
      ctx.bindTable(table.parentNode, headers, records);
    }
    wire(ctx, tab);

    swipe(ctx, tab.id, tab.label + " over time", last.updated_at, window.GuidnicSwipe.social([channelPlatform(d, tab)], "", FIRST_DAY));
  }

  // Each tab syncs only its own account; "All accounts" and "Month, week, day" sync the four together.
  function wire(ctx, tab) {
    var btn = document.getElementById("channelSync");
    if (!btn) return;
    var everything = tab.id === "overview" || tab.id === "zoom";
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
        return call(sb, "sync-" + ID + "-youtube", {}).then(function () { return []; }, function () { return ["YouTube could not sync."]; });
      }
      function social(sb, sources) {
        return call(sb, "sync-" + ID + "-social", { sources: sources }).then(function (data) {
          return (data.results || []).filter(function (x) { return x.state === "error" || x.state === "not_connected" && !everything; }).map(function (x) { return x.message; });
        }, function () { return ["The social accounts could not sync."]; });
      }
      var run = ctx.P.localFixture ? Promise.resolve([]) : ctx.P.getClient().then(function (sb) {
        var jobs = [];
        if (tab.id === "youtube" || everything) jobs.push(youtube(sb));
        if (tab.id !== "youtube") jobs.push(social(sb, everything ? ["tiktok", "instagram", "facebook"] : [tab.id]));
        return Promise.all(jobs).then(function (lists) { return [].concat.apply([], lists); });
      });
      run.then(function (issues) {
        issues = issues.filter(function (m, i) { return issues.indexOf(m) === i; });
        notice = issues.length ? { kind: "err", text: issues.join(" ") } : { kind: "ok", text: everything ? "All connected accounts synced." : tab.label + " synced." };
      }).catch(function () {
        notice = { kind: "err", text: "Could not sync. The hourly sync will try again." };
      }).then(function () { ctx.reload(); });
    });
  }
})();
