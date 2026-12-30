/* How long people watch: the same columns, tiles and wording for Guidnic and every other channel.
 * A video is { platform, views, likes, comments, shares, saves, seconds, avg, minutes, stayed }. A number a platform does not share is a dash, never 0. */
window.GuidnicWatch = (function () {
  function has(v) { return v !== null && v !== undefined && v !== "" && isFinite(Number(v)); }
  // Older tables start these at 0, which means "not known".
  function some(v) { return has(v) && Number(v) > 0 ? Number(v) : null; }

  function item(platform, row, seconds) {
    return {
      platform: platform, views: has(row.views) ? Number(row.views) : null,
      likes: has(row.likes) ? row.likes : row.reactions, comments: row.comments, shares: row.shares, saves: row.saves,
      seconds: some(row.duration_seconds) || some(seconds),
      avg: some(row.avg_watch_seconds) || some(row.avg_view_seconds), minutes: some(row.watch_minutes),
      stayed: has(row.stayed_pct) ? Number(row.stayed_pct) : null
    };
  }

  function actions(v) {
    return ["likes", "comments", "shares", "saves"].reduce(function (n, k) { return n + (has(v[k]) ? Number(v[k]) : 0); }, 0);
  }
  function engagement(v) { return v.views > 0 ? actions(v) / v.views * 100 : null; }
  function watched(v) { return v.avg && v.seconds ? v.avg / v.seconds * 100 : null; }

  function secs(n) {
    n = Number(n);
    if (n < 60) return (n < 10 ? Math.round(n * 10) / 10 : Math.round(n)) + "s";
    n = Math.round(n);
    return Math.floor(n / 60) + "m " + String(n % 60).padStart(2, "0") + "s";
  }
  function time(min) {
    if (!has(min)) return "—";
    min = Number(min);
    if (min < 1) return Math.round(min * 60) + " sec";
    if (min < 60) return Math.round(min) + " min";
    var h = min / 60;
    return (h < 10 ? h.toFixed(1) : Math.round(h).toLocaleString("en-US")) + " hr";
  }
  function percent(v, digits) { return has(v) ? Number(v).toFixed(digits || 0) + "%" : "—"; }

  // Table columns. sort is "" when unknown, so those rows stay at the bottom.
  var COLUMNS = [
    { label: "Stayed to watch", num: true, sort: function (v) { return v.stayed; }, get: function (v) { return percent(v.stayed); } },
    { label: "Average time watched", num: true, sort: function (v) { return v.avg; }, get: function (v) { return v.avg ? secs(v.avg) + (v.seconds ? " of " + secs(v.seconds) : "") : "—"; } },
    { label: "Part watched", num: true, sort: watched, get: function (v) { return percent(watched(v)); } },
    { label: "Total watch time", num: true, sort: function (v) { return v.minutes; }, get: function (v) { return time(v.minutes); } },
    { label: "Engagement rate", num: true, sort: engagement, get: function (v) { return percent(engagement(v), 1); } }
  ].map(function (c) {
    var sort = c.sort;
    c.sort = function (v) { var n = sort(v); return has(n) ? String(n) : ""; };
    return c;
  });

  function cells(ctx, v) {
    return COLUMNS.map(function (c) { return '<td class="num" style="white-space:nowrap" data-sort="' + ctx.esc(c.sort(v)) + '">' + ctx.esc(c.get(v)) + "</td>"; });
  }

  // Averages count each video by its views, so a video with 10 views can't outweigh one with 10,000.
  function weighted(list, read) {
    var top = 0, views = 0;
    list.forEach(function (v) {
      var n = read(v);
      if (!has(n) || !(v.views > 0)) return;
      top += n * v.views;
      views += v.views;
    });
    return views ? top / views : null;
  }
  function summary(list) {
    var timed = list.filter(function (v) { return v.minutes; }), seen = list.filter(function (v) { return v.views > 0; });
    var views = seen.reduce(function (n, v) { return n + v.views; }, 0);
    return {
      videos: list.length, measured: list.filter(function (v) { return v.avg || v.minutes || has(v.stayed); }).length,
      minutes: timed.length ? timed.reduce(function (n, v) { return n + v.minutes; }, 0) : null,
      avg: weighted(list, function (v) { return v.avg; }), part: weighted(list, watched),
      stayed: weighted(list, function (v) { return v.stayed; }),
      engagement: views ? seen.reduce(function (n, v) { return n + actions(v); }, 0) / views * 100 : null
    };
  }

  var MISSING = {
    youtube: "Waiting for the YouTube sign-in", tiktok: "TikTok does not share this", instagram: "None shared yet", facebook: "None shared yet"
  };
  function tiles(ctx, platform, list, gainedMinutes) {
    var s = summary(list), none = MISSING[platform] || "None shared yet";
    function tile(label, text, known, sub, why) { return ctx.kpi({ label: label, value: text, sub: known ? sub : why || none }); }
    return tile("Total watch time", time(s.minutes), has(s.minutes), has(gainedMinutes) ? "+" + time(gainedMinutes) + " in this range" : "All videos, all time") +
      tile("Stayed to watch", percent(s.stayed), has(s.stayed), "All videos, all time", platform === "facebook" ? "Facebook does not share this" : "") +
      tile("Average time watched", s.avg ? secs(s.avg) : "—", s.avg, has(s.part) ? percent(s.part) + " of the video" : "All videos, all time") +
      ctx.kpi({ label: "Engagement rate", value: percent(s.engagement, 1), sub: "Likes, comments, shares and saves per 100 views" });
  }

  // groups = [{ label, href, videos }]
  function compare(ctx, groups) {
    var body = groups.map(function (g) {
      var s = summary(g.videos);
      function num(v) { return '<td class="num" style="white-space:nowrap">' + v + "</td>"; }
      return '<tr><td><a href="' + ctx.esc(g.href) + '">' + ctx.esc(g.label) + "</a></td>" + num(ctx.P.fmtInt(s.measured) + " of " + ctx.P.fmtInt(s.videos)) + num(percent(s.stayed)) +
        num(s.avg ? secs(s.avg) : "—") + num(percent(s.part)) + num(time(s.minutes)) + num(percent(s.engagement, 1)) + "</tr>";
    }).join("");
    return ctx.card("How long people watch", "All videos, all time. Open a platform to see each video.",
      '<div class="table-scroll"><table class="p-table"><thead><tr><th>Platform</th><th class="num">Videos with watch data</th><th class="num">Stayed to watch</th><th class="num">Average time watched</th><th class="num">Part watched</th><th class="num">Total watch time</th><th class="num">Engagement rate</th></tr></thead><tbody>' +
      body + "</tbody></table></div>" + '<p class="p-card-sub">' + ctx.esc(HOW) + "</p>");
  }

  var HOW = "“Stayed to watch” is counted differently: YouTube uses its engaged views as a share of all views, Instagram uses who was still watching at 3 seconds, and Facebook does not share a number we can trust. YouTube's average time only counts people who stayed, while Facebook and Instagram count everyone, so YouTube's looks longer. TikTok shares no watch time with the portal, only in TikTok Studio.";
  var NOTES = {
    youtube: "Stayed to watch is YouTube's engaged views as a share of all views, so it can differ a little from Studio's own figure. Average time watched only counts people who stayed. YouTube's watch numbers run 2 to 3 days behind.",
    tiktok: "TikTok does not share watch time with the portal. It is in TikTok Studio, under each video.",
    instagram: "Stayed to watch is the share still watching at 3 seconds. Instagram does not share video length, so it is taken from the same video on our other accounts.",
    facebook: "Facebook does not share how many people stayed: its own curve leaves out everyone who swiped away at once."
  };
  function note(platform) { return (NOTES[platform] || "") + (platform === "tiktok" ? "" : " Part watched can pass 100% when people replay a video."); }

  return { item: item, columns: COLUMNS, cells: cells, tiles: tiles, compare: compare, note: note, summary: summary };
})();
