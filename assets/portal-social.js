(function () {
  var METRICS = {
    facebook: { daily: "fbDaily", posts: "fbPosts", followers: "followers_total", views: "views", access: "canAccessFacebook", followerLabel: "Followers" },
    tiktok: { daily: "tiktokDaily", posts: "tiktokVideos", followers: "followers_total", views: "views", access: "canAccessTikTok", followerLabel: "Followers" },
    youtube: { daily: "ytDaily", posts: "ytVideos", followers: "subscribers_total", views: "views", access: "canAccessYouTube", followerLabel: "Subscribers" },
    x: { daily: "xDaily", followers: "followers", views: "views", postsField: "posts", engagement: "engagement", followerLabel: "Followers" },
    instagram: { daily: "instagramDaily", followers: "followers", views: "views", postsField: "posts", engagement: "engagement", followerLabel: "Followers" },
    reddit: { daily: "redditDaily", followers: "followers", views: "views", postsField: "posts", engagement: "engagement", followerLabel: "Followers" }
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

  function httpUrl(value) {
    return /^https?:\/\//i.test(String(value || "")) ? String(value) : "";
  }

  function accounts(ctx) {
    var list = (window.GUIDNIC_PORTAL_CONFIG && window.GUIDNIC_PORTAL_CONFIG.SOCIAL_ACCOUNTS) || [];
    return list.map(function (item) {
      var row = (ctx.catalog || []).filter(function (a) { return a.slug === item.slug; })[0];
      var metrics = item.metrics ? METRICS[item.metrics] : null;
      var handle = (row && row.handle) || item.handle || "";
      var url = httpUrl(row && row.url) || httpUrl(item.url);
      return {
        id: item.id,
        slug: item.slug,
        label: (row && row.name) || item.label,
        handle: handle,
        url: url,
        metrics: metrics,
        missingProfile: !handle && !url
      };
    }).filter(function (account) {
      if (!account.metrics || !account.metrics.access) return true;
      return ctx.P[account.metrics.access](ctx.user);
    });
  }

  window.GuidnicPortalUI.boot({
    page: "social",
    charts: true,
    render: function (ctx) {
      function paint() {
        document.querySelectorAll("canvas").forEach(function (canvas) {
          var existing = window.Chart && window.Chart.getChart && window.Chart.getChart(canvas);
          if (existing) existing.destroy();
        });
        var tab = channelTab();
        if (tab === "overview") paintColumns(ctx);
        else paintChannel(ctx, tab);
      }
      paint();
      if (window.__socialHash) window.removeEventListener("hashchange", window.__socialHash);
      window.__socialHash = paint;
      window.addEventListener("hashchange", paint);
    }
  });

  function channelTab() {
    var hash = (window.location.hash || "").replace("#", "").toLowerCase();
    var list = (window.GUIDNIC_PORTAL_CONFIG && window.GUIDNIC_PORTAL_CONFIG.SOCIAL_ACCOUNTS) || [];
    var found = list.filter(function (item) {
      return item.metrics && (item.id === hash || item.slug === hash);
    })[0];
    return found ? found.id : "overview";
  }

  function tabBar(ctx, tab) {
    var items = [{ id: "overview", label: "All accounts", href: "#overview" }];
    accounts(ctx).forEach(function (account) {
      if (!account.metrics) return;
      items.push({ id: account.id, label: account.label, href: "#" + account.id });
    });
    return '<div class="lens-tabs" role="tablist" aria-label="Social accounts">' + items.map(function (item) {
      return '<a class="lens-tab' + (tab === item.id ? " active" : "") + '" role="tab" href="' + item.href + '">' + ctx.esc(item.label) + "</a>";
    }).join("") + "</div>";
  }

  function viewsLabel(filters) {
    return filters.range === "30" ? "Views, last 30 days" : "Views in this range";
  }

  function paintColumns(ctx) {
    var cards = accounts(ctx).map(function (account) {
      var spec = account.metrics;
      var daily = spec ? (ctx.data[spec.daily] || []) : [];
      var posts = spec && spec.posts ? (ctx.data[spec.posts] || []) : [];
      var connected = daily.length > 0 || posts.length > 0;
      var profile = account.url
        ? '<a class="p-btn p-btn-ghost p-btn-sm" href="' + ctx.esc(account.url) + '" target="_blank" rel="noopener">Open profile</a>'
        : "";
      if (!spec || !connected) {
        return '<article class="p-card social-col static"><h2>' + ctx.esc(account.label) + "</h2>" +
          '<p class="p-card-sub">' + ctx.esc(account.handle || "Handle not listed on guidnic.com yet") + "</p>" +
          profile + '<p class="p-card-sub">Metrics not connected yet</p></article>';
      }
      var followers = latestPresent(daily, spec.followers);
      var views = spec.views && !ctx.M.allEmpty(daily, function (r) { return r[spec.views]; }) ? ctx.M.sum(daily, spec.views) : null;
      var ytYearPosts = account.id === "youtube" ? posts.filter(function (p) { return matchesYtBucket(p, "this_year"); }) : null;
      var postCount = spec.postsField ? sumNullable(daily, spec.postsField) : (ytYearPosts ? ytYearPosts.length : posts.length);
      var postSuffix = ytYearPosts ? " posts this year" : " posts";
      return '<article class="p-card social-col" data-href="#' + ctx.esc(account.id) + '">' +
        "<h2>" + ctx.esc(account.label) + "</h2>" +
        '<p class="p-card-sub">' + ctx.esc(account.handle || "Handle not listed on guidnic.com yet") + "</p>" +
        (account.url ? '<a class="p-btn p-btn-ghost p-btn-sm" href="' + ctx.esc(account.url) + '" target="_blank" rel="noopener">Open profile</a>' : "") +
        '<p class="channel-stat">' + (followers == null ? "—" : ctx.P.fmtInt(followers)) + " " + ctx.esc(spec.followerLabel.toLowerCase()) + "</p>" +
        '<p class="channel-stat">' + (views == null ? "—" : ctx.P.fmtInt(views)) + " " + ctx.esc(viewsLabel(ctx.filters).toLowerCase()) + "</p>" +
        '<p class="channel-stat">' + (postCount == null ? "—" : ctx.P.fmtInt(postCount)) + postSuffix + "</p>" +
        '<span class="channel-open">Open ' + ctx.esc(account.label) + " ›</span></article>";
    }).join("");
    ctx.root.innerHTML = tabBar(ctx, "overview") +
      '<p class="p-card-sub">Each account is its own column. X, Instagram, and Reddit stay on “Metrics not connected yet” until their daily tables have rows.</p>' +
      '<div class="social-columns">' + (cards || ctx.empty("No social accounts assigned", "Ask the CEO to assign a channel in Settings.", "/portal/settings.html#team")) + "</div>";
    ctx.root.querySelectorAll(".social-col[data-href]").forEach(function (card) {
      card.addEventListener("click", function (e) {
        if (e.target.closest("a")) return;
        window.location.hash = card.getAttribute("data-href");
      });
    });
  }

  function paintChannel(ctx, tab) {
    var account = accounts(ctx).filter(function (item) { return item.id === tab; })[0];
    var spec = account && account.metrics;
    if (!account || !spec) {
      ctx.root.innerHTML = tabBar(ctx, "overview") + ctx.empty("That channel is not assigned", "Ask the CEO to assign it in Settings.", "/portal/settings.html#team");
      return;
    }
    var daily = ctx.data[spec.daily] || [];
    var posts = spec.posts ? (ctx.data[spec.posts] || []) : [];
    var M = ctx.M;
    var dates = (ctx.data.window && ctx.data.window.dates) || [];
    var followers = latestPresent(daily, spec.followers);
    var views = spec.views && !M.allEmpty(daily, function (r) { return r[spec.views]; }) ? M.sum(daily, spec.views) : null;
    var notes = [];
    if (tab === "youtube" && M.allEmpty(daily, function (r) { return r.watch_minutes; })) notes.push("Watch minutes need a YouTube Analytics sign-in. Views and subscribers still come from the channel sync.");
    if (tab === "youtube" && M.allEmpty(daily, function (r) { return r.subscribers_gained; })) notes.push("Subscribers gained and lost are empty until YouTube Analytics is connected.");
    if (tab === "tiktok" && M.allEmpty(daily, function (r) { return r.full_watch_rate; })) notes.push("Full-watch rate is not in the TikTok daily sync. Views and followers are measured.");
    var columns = spec.posts ? postColumns(tab) : dailyColumns();
    var ytThisYearCount = tab === "youtube" ? posts.filter(function (p) { return matchesYtBucket(p, "this_year"); }).length : posts.length;
    var visiblePosts = tab === "youtube"
      ? posts.filter(function (p) { return matchesYtBucket(p, ytDateBucket); })
      : posts;
    var ytBucketBar = tab === "youtube"
      ? '<div class="seg-control" id="ytDateBuckets" role="tablist" aria-label="Filter YouTube videos by date posted" style="margin-bottom:14px;flex-wrap:wrap">' +
          YT_DATE_BUCKETS.map(function (b) {
            var count = posts.filter(function (p) { return matchesYtBucket(p, b.id); }).length;
            return '<button type="button" data-bucket="' + b.id + '" role="tab" class="' + (ytDateBucket === b.id ? "active" : "") + '">' + ctx.esc(b.label) + " (" + count + ")</button>";
          }).join("") +
        "</div>"
      : "";
    var sorted = spec.posts
      ? visiblePosts.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); })
      : daily.slice().sort(function (a, b) { return String(a.metric_date) < String(b.metric_date) ? 1 : -1; }).slice(0, 30);
    var activeBucketLabel = tab === "youtube"
      ? (YT_DATE_BUCKETS.filter(function (b) { return b.id === ytDateBucket; })[0] || YT_DATE_BUCKETS[0]).label
      : "";
    var table = ytBucketBar + (sorted.length
      ? '<div class="table-scroll"><table class="p-table"><thead><tr>' + columns.map(function (c) { return "<th" + (c.num ? ' class="num"' : "") + ">" + c.label + "</th>"; }).join("") + "</tr></thead><tbody>" +
        sorted.map(function (post) {
          return "<tr>" + columns.map(function (c) { return "<td" + (c.num ? ' class="num"' : "") + ">" + ctx.esc(c.get(post)) + "</td>"; }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>"
      : ctx.empty(
          tab === "youtube" ? "No Shorts or videos in “" + activeBucketLabel + "”" : "No posts stored",
          tab === "youtube" ? "Switch categories above to view archived uploads from other periods." : "Daily totals above still come from the channel sync.",
          null
        ));
    var has = daily.length > 0 || posts.length > 0;
    ctx.root.innerHTML = tabBar(ctx, tab) +
      '<div class="app-hero"><div><p class="eyebrow">Social</p><h1>' + ctx.esc(account.label) + "</h1><p>" + ctx.esc(account.handle || "") +
      (account.url ? ' · <a href="' + ctx.esc(account.url) + '" target="_blank" rel="noopener">Open profile</a>' : "") + "</p></div></div>" +
      (has
        ? '<div class="kpi-grid">' +
            ctx.kpi({ label: spec.followerLabel, value: followers == null ? "—" : ctx.P.fmtInt(followers), sub: "Latest stored total" }) +
            ctx.kpi({ label: "Views", value: views == null ? "—" : ctx.P.fmtInt(views), sub: viewsLabel(ctx.filters) }) +
            ctx.kpi({ label: "Posts", value: ctx.P.fmtInt(ytThisYearCount), sub: tab === "youtube" ? ("This year · " + ctx.P.fmtInt(posts.length) + " total stored") : "Stored in this portal" }) +
          "</div>" +
          ctx.card("Daily views and followers", "Views are the daily count. Followers are the running total. Days with no synced row are gaps.", ctx.chartBox("chChannel")) +
          ctx.card("Posts and videos", tab === "youtube" ? "Grouped by date posted so older uploads stay archived without interfering with this year's active tracking." : "Per-post metrics stored for this channel.", table) +
          (notes.length ? '<p class="p-card-sub">' + notes.map(function (n) { return ctx.esc(n); }).join(" ") + "</p>" : "")
        : ctx.empty(account.label + " is not connected", "No follower, view, or post rows in this range.", "/portal/settings.html#sync"));
    var bucketWrap = document.getElementById("ytDateBuckets");
    if (bucketWrap) {
      bucketWrap.addEventListener("click", function (e) {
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

  function latestPresent(rows, key) {
    var sorted = (rows || []).slice().sort(function (a, b) { return String(a.metric_date) < String(b.metric_date) ? 1 : -1; });
    for (var i = 0; i < sorted.length; i++) {
      var n = window.GuidnicMetrics.num(sorted[i][key]);
      if (n != null) return n;
    }
    return null;
  }

  function sumNullable(rows, key) {
    var total = 0;
    var any = false;
    (rows || []).forEach(function (row) {
      var n = window.GuidnicMetrics.num(row[key]);
      if (n == null) return;
      any = true;
      total += n;
    });
    return any ? total : null;
  }

  function dailyColumns() {
    function text(v) { return v == null || v === "" ? "—" : String(v); }
    function num(v) { return v == null || v === "" ? "—" : window.GuidnicPortal.fmtInt(v); }
    return [
      { label: "Date", get: function (r) { return text(r.metric_date); } },
      { label: "Followers", num: true, get: function (r) { return num(r.followers); } },
      { label: "Posts", num: true, get: function (r) { return num(r.posts); } },
      { label: "Views", num: true, get: function (r) { return num(r.views); } },
      { label: "Engagement", num: true, get: function (r) { return num(r.engagement); } }
    ];
  }

  function latestNumber(rows, key) {
    var sorted = (rows || []).slice().sort(function (a, b) { return String(a.metric_date) < String(b.metric_date) ? 1 : -1; });
    for (var i = 0; i < sorted.length; i++) {
      var n = window.GuidnicMetrics.num(sorted[i][key]);
      if (n != null && n !== 0) return n;
    }
    return null;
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
})();
