(function () {
  var rawHash = (window.location.hash || "").replace("#", "").toLowerCase();
  var hashTarget = { facebook: "facebook", "facebook-guidnic": "facebook", tiktok: "tiktok", "tiktok-guidnic": "tiktok", youtube: "youtube", "youtube-guidnic": "youtube", x: "x", "x-guidnic": "x", instagram: "instagram", "instagram-guidnic": "instagram", reddit: "reddit", "reddit-guidnic": "reddit" }[rawHash];
  if (hashTarget) {
    window.location.replace("/portal/social.html" + window.GuidnicPortalUI.safeSearch() + "#" + hashTarget);
    return;
  }
  window.GuidnicPortalUI.boot({
    page: "marketing",
    charts: true,
    render: function (ctx) {
      function paint() {
        document.querySelectorAll("canvas").forEach(function (canvas) {
          var existing = window.Chart && window.Chart.getChart && window.Chart.getChart(canvas);
          if (existing) existing.destroy();
        });
        var tab = channelTab();
        markChannelNav(tab);
        if (tab === "overview") paintOverview(ctx);
        else paintChannel(ctx, tab);
      }
      paint();
      if (window.__marketingHash) window.removeEventListener("hashchange", window.__marketingHash);
      window.__marketingHash = paint;
      window.addEventListener("hashchange", paint);
    }
  });

  function channelTab() {
    var hash = (window.location.hash || "").replace("#", "").toLowerCase();
    if (hash === "facebook" || hash === "facebook-guidnic") return "facebook";
    if (hash === "tiktok" || hash === "tiktok-guidnic") return "tiktok";
    if (hash === "youtube" || hash === "youtube-guidnic") return "youtube";
    return "overview";
  }

  function markChannelNav(tab) {
    document.querySelectorAll(".portal-nav a.nav-channel").forEach(function (link) {
      var on = link.getAttribute("href").indexOf("#" + tab) !== -1;
      link.classList.toggle("active", on);
    });
    var marketing = document.querySelector('.portal-nav a[href="/portal/marketing.html"]');
    if (marketing) marketing.classList.toggle("active", tab === "overview");
  }

  function tabBar(ctx, tab) {
    var P = ctx.P;
    var items = [{ id: "overview", label: "Overview", href: "#overview" }];
    if (P.canAccessFacebook(ctx.user)) items.push({ id: "facebook", label: "Facebook", href: "#facebook" });
    if (P.canAccessTikTok(ctx.user)) items.push({ id: "tiktok", label: "TikTok", href: "#tiktok" });
    if (P.canAccessYouTube(ctx.user)) items.push({ id: "youtube", label: "YouTube", href: "#youtube" });
    return '<div class="lens-tabs" role="tablist" aria-label="Marketing">' + items.map(function (item) {
      return '<a class="lens-tab' + (tab === item.id ? " active" : "") + '" role="tab" href="' + item.href + '">' + item.label + "</a>";
    }).join("") + "</div>";
  }

  function paintOverview(ctx) {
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

  var CHANNELS = {
    facebook: { slug: "facebook-guidnic", label: "Facebook", daily: "fbDaily", posts: "fbPosts", followers: "followers_total", views: "views", access: "canAccessFacebook", followerLabel: "Followers" },
    tiktok: { slug: "tiktok-guidnic", label: "TikTok", daily: "tiktokDaily", posts: "tiktokVideos", followers: "followers_total", views: "views", access: "canAccessTikTok", followerLabel: "Followers" },
    youtube: { slug: "youtube-guidnic", label: "YouTube", daily: "ytDaily", posts: "ytVideos", followers: "subscribers_total", views: "views", access: "canAccessYouTube", followerLabel: "Subscribers" }
  };

  var YT_DATE_BUCKETS = [
    { id: "this_year", label: "This year" },
    { id: "within_year", label: "Within a year" },
    { id: "two_years", label: "2 years" },
    { id: "three_plus", label: "3 years +" }
  ];
  var ytDateBucket = "this_year";

  function matchesYtBucket(post, bucket) {
    var raw = String((post && post.published_at) || "");
    var ts = Date.parse(raw);
    if (!isFinite(ts)) return false;
    var now = Date.now();
    var ageDays = (now - ts) / 86400000;
    var curYear = String(new Date(now).getFullYear());
    if (bucket === "this_year") return raw.slice(0, 4) === curYear;
    if (bucket === "within_year") return ageDays <= 365;
    if (bucket === "two_years") return ageDays > 365 && ageDays < 1095;
    if (bucket === "three_plus") return ageDays >= 1095;
    return true;
  }

  function paintChannel(ctx, tab) {
    var spec = CHANNELS[tab];
    var allowed = spec && ctx.P[spec.access](ctx.user);
    if (!spec || !allowed) {
      ctx.root.innerHTML = tabBar(ctx, "overview") + ctx.empty("That channel is not assigned", "Ask the CEO to assign it in Settings.", "/portal/settings.html#team");
      return;
    }
    var daily = ctx.data[spec.daily] || [];
    var posts = ctx.data[spec.posts] || [];
    var M = ctx.M;
    var dates = (ctx.data.window && ctx.data.window.dates) || [];
    var followers = latestNumber(daily, spec.followers);
    var views = M.hasSignal(daily, spec.views) ? M.sum(daily, spec.views) : null;
    var notes = [];
    if (tab === "youtube" && M.allEmpty(daily, function (r) { return r.watch_minutes; })) notes.push("Watch minutes need a YouTube Analytics sign-in. Views and subscribers still come from the channel sync.");
    if (tab === "youtube" && M.allEmpty(daily, function (r) { return r.subscribers_gained; })) notes.push("Subscribers gained and lost are empty until YouTube Analytics is connected.");
    if (tab === "tiktok" && M.allEmpty(daily, function (r) { return r.full_watch_rate; })) notes.push("Full-watch rate is not in the TikTok daily sync. Views and followers are measured.");
    var columns = postColumns(tab);
    var ytThisYearCount = tab === "youtube" ? posts.filter(function (p) { return matchesYtBucket(p, "this_year"); }).length : posts.length;
    var visiblePosts = tab === "youtube"
      ? posts.filter(function (p) { return matchesYtBucket(p, ytDateBucket); })
      : posts;
    var ytBucketBar = tab === "youtube"
      ? '<div class="seg-control" id="ytMktDateBuckets" role="tablist" aria-label="Filter YouTube videos by date posted" style="margin-bottom:14px;flex-wrap:wrap">' +
          YT_DATE_BUCKETS.map(function (b) {
            var count = posts.filter(function (p) { return matchesYtBucket(p, b.id); }).length;
            return '<button type="button" data-bucket="' + b.id + '" role="tab" class="' + (ytDateBucket === b.id ? "active" : "") + '">' + ctx.esc(b.label) + " (" + count + ")</button>";
          }).join("") +
        "</div>"
      : "";
    var sorted = visiblePosts.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
    var activeBucketLabel = tab === "youtube"
      ? (YT_DATE_BUCKETS.filter(function (b) { return b.id === ytDateBucket; })[0] || YT_DATE_BUCKETS[0]).label
      : "";
    var table = ytBucketBar + (sorted.length
      ? '<div class="table-scroll"><table class="p-table"><thead><tr>' + columns.map(function (c) { return "<th" + (c.num ? ' class="num"' : "") + ">" + ctx.esc(c.label) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        sorted.map(function (post) {
          return "<tr>" + columns.map(function (c) {
            var raw = c.get(post);
            return "<td" + (c.num ? ' class="num"' : "") + ">" + ctx.esc(raw) + "</td>";
          }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>"
      : ctx.empty(
          tab === "youtube" ? "No Shorts or videos in “" + activeBucketLabel + "”" : "No posts stored",
          tab === "youtube" ? "Switch categories above to view archived uploads from other periods." : "Daily totals above still come from the channel sync.",
          null
        ));
    var has = channelHasMeasuredData(daily, posts);
    ctx.root.innerHTML = tabBar(ctx, tab) +
      "<h1 style=\"margin:0 0 12px;color:var(--navy)\">" + ctx.esc(spec.label) + "</h1>" +
      (has
        ? '<div class="kpi-grid">' +
            ctx.kpi({ label: spec.followerLabel, value: followers == null ? "—" : ctx.P.fmtInt(followers), sub: "Latest stored total" }) +
            ctx.kpi({ label: "Views", value: views == null ? "—" : ctx.P.fmtInt(views), sub: "Sum of daily views in this range" }) +
            ctx.kpi({ label: "Posts", value: ctx.P.fmtInt(ytThisYearCount), sub: tab === "youtube" ? ("This year · " + ctx.P.fmtInt(posts.length) + " total stored") : "Stored in this portal" }) +
          "</div>" +
          ctx.card("Daily views and followers", "Views are the daily count. Followers are the running total. Days with no synced row are gaps.", ctx.chartBox("chChannel")) +
          ctx.card("Posts and videos", tab === "youtube" ? "Grouped by date posted so older uploads stay archived without interfering with this year's active tracking." : "Per-post metrics stored for this channel.", table) +
          (notes.length ? '<p class="p-card-sub">' + notes.map(function (n) { return ctx.esc(n); }).join(" ") + "</p>" : "")
        : ctx.empty(spec.label + " is not connected", "No follower, view, or post rows in this range.", "/portal/settings.html#sync"));
    var mktBucketWrap = document.getElementById("ytMktDateBuckets");
    if (mktBucketWrap) {
      mktBucketWrap.addEventListener("click", function (e) {
        var btn = e.target.closest("button[data-bucket]");
        if (!btn) return;
        ytDateBucket = btn.getAttribute("data-bucket") || "this_year";
        var existing = window.Chart && window.Chart.getChart && window.Chart.getChart(document.getElementById("chChannel"));
        if (existing) existing.destroy();
        paintChannel(ctx, tab);
      });
    }
    if (!has || !document.getElementById("chChannel")) return;
    ctx.lineOrBar("chChannel", dates.map(function (d) { return d.slice(5); }), [
      { label: "Views", data: M.align(dates, daily, function (day) { return M.hasSignal(day, spec.views) ? M.sum(day, spec.views) : null; }), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.12)", fill: true },
      { label: spec.followerLabel, data: M.align(dates, daily, function (day) { return latestNumber(day, spec.followers); }), borderColor: "#f2a51f", fill: false }
    ]);
  }

  function postColumns(tab) {
    function text(v) { return v == null || v === "" ? "—" : String(v); }
    function num(v) { return v == null || v === "" ? "—" : window.GuidnicPortal.fmtInt(v); }
    var title = { label: "Title", get: function (p) { return text(p.title || p.caption || "Post"); } };
    var published = { label: "Published", get: function (p) { return text(String(p.published_at || "").slice(0, 10)); } };
    var views = { label: "Views", num: true, get: function (p) { return num(p.views); } };
    if (tab === "facebook") {
      return [title, views,
        { label: "Reach", num: true, get: function (p) { return num(p.reach); } },
        { label: "Reactions", num: true, get: function (p) { return num(p.reactions); } },
        { label: "Comments", num: true, get: function (p) { return num(p.comments); } },
        { label: "Shares", num: true, get: function (p) { return num(p.shares); } },
        { label: "Clicks", num: true, get: function (p) { return num(p.clicks); } },
        published];
    }
    if (tab === "tiktok") {
      return [title, views,
        { label: "Likes", num: true, get: function (p) { return num(p.likes); } },
        { label: "Comments", num: true, get: function (p) { return num(p.comments); } },
        { label: "Shares", num: true, get: function (p) { return num(p.shares); } },
        { label: "Saves", num: true, get: function (p) { return num(p.saves); } },
        published];
    }
    return [title,
      { label: "Format", get: function (p) { return p.format === "short" ? "Short" : "Video"; } },
      views,
      { label: "Likes", num: true, get: function (p) { return num(p.likes); } },
      { label: "Comments", num: true, get: function (p) { return num(p.comments); } },
      published];
  }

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
    var href = "/portal/social.html" + ctx.esc(window.GuidnicPortalUI.safeSearch()) + "#" + slug.replace("-guidnic", "");
    if (!channelHasMeasuredData(daily, posts)) {
      return '<article class="p-card"><h2>' + ctx.esc(label) + "</h2>" + ctx.empty(label + " is not connected", "No follower, view, or post rows in this range.", "/portal/settings.html#sync") + '<a class="channel-open" href="' + href + '">Open ' + ctx.esc(label) + " ›</a></article>";
    }
    var note = "";
    if (slug === "youtube-guidnic" && (M.allEmpty(daily, function (r) { return r.watch_minutes; }) || M.allEmpty(daily, function (r) { return r.subscribers_gained; }))) {
      note = '<p class="p-card-sub">Watch minutes and subscribers gained need a YouTube Analytics sign-in. The totals above are from the channel sync.</p>';
    }
    if (slug === "tiktok-guidnic" && M.allEmpty(daily, function (r) { return r.full_watch_rate; })) {
      note = '<p class="p-card-sub">Full-watch rate is not in the daily sync. Views and followers are measured.</p>';
    }
    return '<a class="p-card channel-link" href="' + href + '" id="channel-' + ctx.esc(slug) + '"><h2>' + ctx.esc(label) + '</h2>' +
      '<p class="channel-stat">' + (followers == null ? "Followers not in this range" : (ctx.P.fmtInt(followers) + (followerKey === "subscribers_total" ? " subscribers" : " followers"))) + "</p>" +
      '<p class="channel-stat">' + (views == null ? "Views not in this range" : (ctx.P.fmtInt(views) + " views")) + "</p>" +
      (top ? ('<p class="p-card-sub">Top post: ' + ctx.esc(top.title || top.caption || "Untitled") + " · " + ctx.P.fmtInt(top.views || 0) + " views</p>") : "") +
      note + '<span class="channel-open">Open ' + ctx.esc(label) + " ›</span></a>";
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
