(function () {
  window.GuidnicPortalUI.boot({
    page: "marketing",
    charts: true,
    render: function (ctx) {
      var P = ctx.P, M = ctx.M, data = ctx.data, user = ctx.user;
      var site = M.siteTotals(data.siteDaily, ctx.filters.app);
      var html = '<div class="channel-grid">';
      if (P.canAccessFacebook(user)) html += channelCard(ctx, "Facebook", data.fbDaily, data.fbPosts, "followers_total", "views", "facebook-guidnic");
      if (P.canAccessTikTok(user)) html += channelCard(ctx, "TikTok", data.tiktokDaily, data.tiktokVideos, "followers_total", "views", "tiktok-guidnic");
      if (P.canAccessYouTube(user)) html += channelCard(ctx, "YouTube", data.ytDaily, data.ytVideos, "subscribers_total", "views", "youtube-guidnic");
      if (!P.canAccessAnySocial(user)) html += ctx.empty("No social channels assigned", "An executive can assign Facebook, TikTok, or YouTube in Settings.", "/portal/settings.html#team");
      html += "</div>";

      html += '<div class="panel-grid">';
      html += '<div class="p-card col-7"><div class="p-card-head"><div><h2>Website funnel</h2><p class="p-card-sub">Sessions are distinct per app per day, from site_events_daily. Store click-through uses those sessions, not pageviews.</p></div></div>';
      if (!site.sessions && !site.pageviews) html += ctx.empty("No site sessions", "No rows in site_events_daily for this range.", null);
      else {
        html += '<div class="kpi-grid">' +
          ctx.kpi({ label: "Sessions", value: P.fmtInt(site.sessions), sub: P.fmtInt(site.pageviews) + " pageviews" }) +
          ctx.kpi({ label: "Store clicks", value: P.fmtInt(site.clicks), sub: "App Store clicks" }) +
          ctx.kpi({ label: "Session CTR", value: site.ctr == null ? "—" : P.fmtPct(site.ctr), sub: "Clicks ÷ sessions" }) +
          "</div>" + ctx.chartBox("chSite");
      }
      html += "</div>";
      html += '<div class="p-card col-5"><div class="p-card-head"><div><h2>Sessions by app</h2></div></div>' + appFunnel(ctx, data) + "</div>";
      if (Object.keys(site.countries).length) {
        html += '<div class="p-card col-6"><div class="p-card-head"><div><h2>Visitor countries</h2><p class="p-card-sub">Unknown countries are left out. Older rows were stored as unknown.</p></div></div>' + bars(ctx, site.countries, false) + "</div>";
      }
      html += '<div class="p-card col-6">' + ctx.empty("Paid spend", "Guidnic is organic only, so this range has no UA spend to compare with installs. The slot stays as a note, not a $0 ROAS.", null) + "</div>";
      html += cadenceCard(ctx, data);
      html += hiddenSourceNotes(ctx, data);
      html += "</div>";
      html += insightsBlock(ctx, data);
      html += socialForm(ctx);
      ctx.root.innerHTML = html;
      paintSite(ctx, data);
      bindForm(ctx);
    }
  });

  function latestNumber(rows, key) {
    var sorted = (rows || []).slice().sort(function (a, b) { return String(a.metric_date) < String(b.metric_date) ? 1 : -1; });
    for (var i = 0; i < sorted.length; i++) {
      var n = window.GuidnicMetrics.num(sorted[i][key]);
      if (n != null && n !== 0) return n;
    }
    return null;
  }

  function channelHasMeasuredData(daily, posts) {
    if (posts && posts.length) return true;
    var keys = ["views", "followers_total", "subscribers_total", "reach", "likes", "shorts_views", "engagements"];
    return (daily || []).some(function (row) {
      return keys.some(function (key) {
        var n = window.GuidnicMetrics.num(row[key]);
        return n != null && n !== 0;
      });
    });
  }

  function channelCard(ctx, label, daily, posts, followerKey, viewKey, slug) {
    var M = ctx.M;
    var followers = latestNumber(daily, followerKey);
    var views = M.hasSignal(daily, viewKey) ? M.sum(daily, viewKey) : null;
    var top = (posts || []).slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); })[0];
    var focus = new URLSearchParams(window.location.search).get("channel") === slug;
    if (!channelHasMeasuredData(daily, posts)) {
      return '<section class="p-card" id="channel-' + ctx.esc(slug) + '">' + ctx.empty(label + " is not connected", "No follower, view, or post rows in this range.", "/portal/settings.html#sync") + "</section>";
    }
    var note = "";
    if (slug === "youtube-guidnic" && (M.allEmpty(daily, function (r) { return r.watch_minutes; }) || M.allEmpty(daily, function (r) { return r.subscribers_gained; }))) {
      note = '<p class="p-card-sub">Watch minutes and subscribers gained need a YouTube Analytics sign-in. The totals above are from the channel sync.</p>';
    }
    if (slug === "tiktok-guidnic" && M.allEmpty(daily, function (r) { return r.full_watch_rate; })) {
      note = '<p class="p-card-sub">Full-watch rate is not in the daily sync. Views and followers are measured.</p>';
    }
    return '<section class="p-card' + (focus ? " channel-focus" : "") + '" id="channel-' + ctx.esc(slug) + '"><h2>' + ctx.esc(label) + '</h2>' +
      '<p class="channel-stat">' + (followers == null ? "Followers not in this range" : (ctx.P.fmtInt(followers) + (followerKey === "subscribers_total" ? " subscribers" : " followers"))) + "</p>" +
      '<p class="channel-stat">' + (views == null ? "Views not in this range" : (ctx.P.fmtInt(views) + " views")) + "</p>" +
      (top ? ('<p class="p-card-sub">Top post: ' + ctx.esc(top.title || top.caption || "Untitled") + " · " + ctx.P.fmtInt(top.views || 0) + " views</p>") : "") +
      note + "</section>";
  }

  function appFunnel(ctx, data) {
    var map = {};
    (data.siteDaily || []).forEach(function (s) {
      Object.keys(s.by_app || {}).forEach(function (slug) {
        if (!map[slug]) map[slug] = { sessions: 0, pageviews: 0, clicks: 0 };
        map[slug].sessions += s.by_app[slug].visitors || 0;
        map[slug].pageviews += s.by_app[slug].pageviews || 0;
        map[slug].clicks += s.by_app[slug].clicks || 0;
      });
    });
    var slugs = Object.keys(map);
    if (!slugs.length) return '<p class="p-card-sub">No per-app sessions in this range.</p>';
    return '<div class="table-scroll"><table class="p-table"><thead><tr><th>App</th><th class="num">Sessions</th><th class="num">Pageviews</th><th class="num">Clicks</th><th class="num">CTR</th></tr></thead><tbody>' +
      slugs.map(function (slug) {
        var row = map[slug];
        var app = ctx.P.appBySlug(slug);
        var ctr = row.sessions ? (row.clicks / row.sessions) * 100 : null;
        return "<tr><td>" + ctx.esc(app ? app.name : slug) + '</td><td class="num">' + ctx.P.fmtInt(row.sessions) + '</td><td class="num">' + ctx.P.fmtInt(row.pageviews) + '</td><td class="num">' + ctx.P.fmtInt(row.clicks) + '</td><td class="num">' + (ctr == null ? "—" : ctx.P.fmtPct(ctr)) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  function bars(ctx, obj) {
    var entries = Object.keys(obj).map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8);
    var max = entries.reduce(function (m, e) { return Math.max(m, e[1]); }, 1);
    return '<div class="bar-list">' + entries.map(function (e) {
      return '<div><div class="bar-row-head"><span>' + ctx.esc(e[0]) + "</span><strong>" + ctx.P.fmtInt(e[1]) + '</strong></div><div class="bar-track"><div class="bar-fill" style="width:' + Math.max(4, e[1] / max * 100).toFixed(1) + '%"></div></div></div>';
    }).join("") + "</div>";
  }

  function cadenceCard(ctx, data) {
    var videos = (data.tiktokVideos || []).concat(data.ytVideos || []);
    if (!videos.length) return "";
    var cutoff = ctx.P.dateWindow(7).start;
    var posts = videos.filter(function (v) { return String(v.published_at || "").slice(0, 10) >= cutoff; });
    return '<div class="p-card col-6"><div class="p-card-head"><div><h2>Posting cadence</h2><p class="p-card-sub">TikTok and YouTube posts in the last 7 days. The plan is 2 a day.</p></div></div><p><strong>' + posts.length + "</strong> posts · plan is 14.</p></div>";
  }

  function hiddenSourceNotes(ctx, data) {
    var M = ctx.M;
    var notes = [];
    if (data.ytDaily && data.ytDaily.length && M.allEmpty(data.ytDaily, function (r) { return r.watch_minutes; })) notes.push("YouTube watch minutes are empty, so that card is hidden. Analytics OAuth is not connected.");
    if (data.ytDaily && data.ytDaily.length && M.allEmpty(data.ytDaily, function (r) { return r.subscribers_gained; }) && M.allEmpty(data.ytDaily, function (r) { return r.subscribers_lost; })) notes.push("YouTube subscribers gained and lost are empty.");
    if (data.tiktokDaily && data.tiktokDaily.length && M.allEmpty(data.tiktokDaily, function (r) { return r.full_watch_rate; })) notes.push("TikTok full-watch rate is empty.");
    if (!notes.length) return "";
    return '<div class="p-card col-12"><div class="p-card-head"><div><h2>Sources left off this page</h2><p class="p-card-sub"><a href="/portal/settings.html#sync">Connection status</a></p></div></div><ul class="plain-list">' + notes.map(function (n) { return "<li>" + ctx.esc(n) + "</li>"; }).join("") + "</ul></div>";
  }

  function insightsBlock(ctx, data) {
    var list = data.socialInsights || [];
    if (!list.length) return "";
    return ctx.card("Daily insights", "Percentages are shown only when metrics_snapshot.pct_vs_7d is present. Incomplete days are omitted.",
      '<div class="insight-list">' + list.slice(0, 8).map(function (item) {
        var snap = item.metrics_snapshot || {};
        var pct = snap.pct_vs_7d == null ? "" : ('<span class="pill pill-soon">' + ctx.esc(String(snap.pct_vs_7d)) + "% vs 7-day</span>");
        return '<article class="insight-item"><strong>' + ctx.esc(item.headline || "Insight") + "</strong> " + pct +
          '<p>' + ctx.esc(item.summary || "") + "</p><p class=\"p-card-sub\">" + ctx.esc(item.insight_date || "") + " · " + ctx.esc(item.channel || "") + "</p></article>";
      }).join("") + "</div>");
  }

  function socialForm(ctx) {
    var P = ctx.P;
    if (!P.canAdminSocialChannel(ctx.user, "facebook-guidnic") && !P.canAdminSocialChannel(ctx.user, "tiktok-guidnic") && !P.canAdminSocialChannel(ctx.user, "youtube-guidnic")) return "";
    var games = ctx.apps.map(function (a) { return '<option value="' + ctx.esc(a.slug) + '">' + ctx.esc(a.name) + "</option>"; }).join("");
    return '<section class="p-card" id="socialEntry"><div class="p-card-head"><div><h2>Add a daily note</h2><p class="p-card-sub">Blank metric fields are left unchanged. Only numbers you type are saved. YouTube uses channel ' + ctx.esc(P.config.YOUTUBE_CHANNEL_ID || "") + ".</p></div></div>" +
      '<form id="socialForm"><div class="form-grid-2">' +
      '<label>Channel<select class="p-select" id="seChannel" name="channel">' +
      (P.canAdminSocialChannel(ctx.user, "facebook-guidnic") ? '<option value="facebook-guidnic">Facebook</option>' : "") +
      (P.canAdminSocialChannel(ctx.user, "tiktok-guidnic") ? '<option value="tiktok-guidnic">TikTok</option>' : "") +
      (P.canAdminSocialChannel(ctx.user, "youtube-guidnic") ? '<option value="youtube-guidnic">YouTube</option>' : "") +
      "</select></label>" +
      '<label>Date<input class="p-input" id="seDate" type="date" required value="' + ctx.esc(P.todayET()) + '"></label></div>' +
      '<div class="form-grid-3" id="seMetrics"></div>' +
      '<label>Top game<select class="p-select" id="seGame"><option value="studio">Studio</option>' + games + "</select></label>" +
      '<label>Headline<input class="p-input" id="seHeadline" placeholder="Optional"></label>' +
      '<label>Summary<textarea class="p-textarea" id="seSummary" placeholder="Optional"></textarea></label>' +
      '<div id="seMsg" class="form-msg" role="alert"></div>' +
      '<button class="p-btn p-btn-primary" type="submit">Save note</button></form></section>';
  }

  var FIELDS = {
    "facebook-guidnic": [["views", "Views", "1"], ["reach", "Reach", "1"], ["followers_total", "Followers", "1"], ["link_clicks", "Link clicks", "1"], ["ad_spend", "Ad spend", "0.01"]],
    "tiktok-guidnic": [["views", "Views", "1"], ["followers_total", "Followers", "1"], ["likes", "Likes", "1"], ["profile_views", "Profile views", "1"]],
    "youtube-guidnic": [["views", "Views", "1"], ["subscribers_total", "Subscribers", "1"], ["watch_minutes", "Watch minutes", "0.01"], ["subscribers_gained", "Subs gained", "1"]]
  };

  function bindForm(ctx) {
    var channel = document.getElementById("seChannel");
    var box = document.getElementById("seMetrics");
    if (!channel || !box) return;
    function paintFields() {
      box.innerHTML = (FIELDS[channel.value] || []).map(function (f) {
        return '<label>' + ctx.esc(f[1]) + '<input class="p-input" name="' + f[0] + '" type="number" min="0" step="' + f[2] + '" placeholder="Leave blank to keep"></label>';
      }).join("");
    }
    paintFields();
    channel.addEventListener("change", paintFields);
    document.getElementById("socialForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var metrics = {};
      box.querySelectorAll("input").forEach(function (input) {
        if (input.value === "") return;
        metrics[input.name] = input.value;
      });
      var headline = document.getElementById("seHeadline").value.trim();
      var summary = document.getElementById("seSummary").value.trim();
      var msg = document.getElementById("seMsg");
      ctx.P.saveSocialDailyEntry(ctx.user, channel.value, {
        metric_date: document.getElementById("seDate").value,
        save_metrics: Object.keys(metrics).length > 0,
        metrics: metrics,
        headline: headline,
        summary: summary,
        top_game: document.getElementById("seGame").value,
        action_item: ""
      }).then(function () {
        msg.textContent = "Saved. Blank fields were not written.";
        msg.className = "form-msg ok";
      }).catch(function (err) {
        msg.textContent = err.message || "Could not save.";
        msg.className = "form-msg err";
      });
    });
  }

  function paintSite(ctx, data) {
    var dates = (data.window && data.window.dates) || [];
    var rows = data.siteDaily || [];
    if (!document.getElementById("chSite")) return;
    ctx.lineOrBar("chSite", dates.map(function (d) { return d.slice(5); }), [
      { label: "Sessions", data: dates.map(function (d) {
        var row = null;
        rows.forEach(function (r) { if (r.metric_date === d) row = r; });
        if (!row) return null;
        if (ctx.filters.app === "all") return row.visitors;
        var sub = row.by_app && row.by_app[ctx.filters.app];
        return sub ? sub.visitors : null;
      }), borderColor: "#2563eb", backgroundColor: "rgba(37,99,235,.15)", fill: true }
    ]);
  }
})();
