(function () {
  var METRICS = {
    facebook: { daily: "fbDaily", posts: "fbPosts", followers: "followers_total", views: "views", access: "canAccessFacebook", followerLabel: "Followers" },
    tiktok: { daily: "tiktokDaily", posts: "tiktokVideos", followers: "followers_total", views: "views", access: "canAccessTikTok", followerLabel: "Followers" },
    youtube: { daily: "ytDaily", posts: "ytVideos", followers: "subscribers_total", views: "views", access: "canAccessYouTube", followerLabel: "Subscribers" }
  };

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
      if (!account.metrics) return true;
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
    if (hash === "facebook" || hash === "facebook-guidnic") return "facebook";
    if (hash === "tiktok" || hash === "tiktok-guidnic") return "tiktok";
    if (hash === "youtube" || hash === "youtube-guidnic") return "youtube";
    return "overview";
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
      if (!account.metrics) {
        var profile = account.url
          ? '<a class="p-btn p-btn-ghost p-btn-sm" href="' + ctx.esc(account.url) + '" target="_blank" rel="noopener">Open profile</a>'
          : "";
        return '<article class="p-card social-col static"><h2>' + ctx.esc(account.label) + "</h2>" +
          '<p class="p-card-sub">' + ctx.esc(account.handle || "Handle not listed on guidnic.com yet") + "</p>" +
          profile + '<p class="p-card-sub">Metrics not connected yet</p></article>';
      }
      var spec = account.metrics;
      var daily = ctx.data[spec.daily] || [];
      var posts = ctx.data[spec.posts] || [];
      var followers = latestNumber(daily, spec.followers);
      var views = ctx.M.hasSignal(daily, spec.views) ? ctx.M.sum(daily, spec.views) : null;
      return '<article class="p-card social-col" data-href="#' + ctx.esc(account.id) + '">' +
        "<h2>" + ctx.esc(account.label) + "</h2>" +
        '<p class="p-card-sub">' + ctx.esc(account.handle || "Handle not listed on guidnic.com yet") + "</p>" +
        (account.url ? '<a class="p-btn p-btn-ghost p-btn-sm" href="' + ctx.esc(account.url) + '" target="_blank" rel="noopener">Open profile</a>' : "") +
        '<p class="channel-stat">' + (followers == null ? "—" : ctx.P.fmtInt(followers)) + " " + ctx.esc(spec.followerLabel.toLowerCase()) + "</p>" +
        '<p class="channel-stat">' + (views == null ? "—" : ctx.P.fmtInt(views)) + " " + ctx.esc(viewsLabel(ctx.filters).toLowerCase()) + "</p>" +
        '<p class="channel-stat">' + ctx.P.fmtInt(posts.length) + " posts</p>" +
        '<span class="channel-open">Open ' + ctx.esc(account.label) + " ›</span></article>";
    }).join("");
    ctx.root.innerHTML = tabBar(ctx, "overview") +
      '<p class="p-card-sub">Each account is its own column. X, Instagram, and Reddit have no handle or profile URL in this site, so those cards stay as placeholders until the config or the apps table has one.</p>' +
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
    var sorted = posts.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
    var table = sorted.length
      ? '<div class="table-scroll"><table class="p-table"><thead><tr>' + columns.map(function (c) { return "<th" + (c.num ? ' class="num"' : "") + ">" + c.label + "</th>"; }).join("") + "</tr></thead><tbody>" +
        sorted.map(function (post) {
          return "<tr>" + columns.map(function (c) { return "<td" + (c.num ? ' class="num"' : "") + ">" + ctx.esc(c.get(post)) + "</td>"; }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>"
      : ctx.empty("No posts stored", "Daily totals above still come from the channel sync.", null);
    var has = (followers != null) || (views != null) || posts.length > 0;
    ctx.root.innerHTML = tabBar(ctx, tab) +
      '<div class="app-hero"><div><p class="eyebrow">Social</p><h1>' + ctx.esc(account.label) + "</h1><p>" + ctx.esc(account.handle || "") +
      (account.url ? ' · <a href="' + ctx.esc(account.url) + '" target="_blank" rel="noopener">Open profile</a>' : "") + "</p></div></div>" +
      (has
        ? '<div class="kpi-grid">' +
            ctx.kpi({ label: spec.followerLabel, value: followers == null ? "—" : ctx.P.fmtInt(followers), sub: "Latest stored total" }) +
            ctx.kpi({ label: "Views", value: views == null ? "—" : ctx.P.fmtInt(views), sub: viewsLabel(ctx.filters) }) +
            ctx.kpi({ label: "Posts", value: ctx.P.fmtInt(posts.length), sub: "Stored in this portal" }) +
          "</div>" +
          ctx.card("Daily views and followers", "Views are the daily count. Followers are the running total. Days with no synced row are gaps.", ctx.chartBox("chChannel")) +
          ctx.card("Posts and videos", "Per-post metrics stored for this channel.", table) +
          (notes.length ? '<p class="p-card-sub">' + notes.map(function (n) { return ctx.esc(n); }).join(" ") + "</p>" : "")
        : ctx.empty(account.label + " is not connected", "No follower, view, or post rows in this range.", "/portal/settings.html#sync"));
    if (!has || !document.getElementById("chChannel")) return;
    ctx.lineOrBar("chChannel", dates.map(function (d) { return d.slice(5); }), [
      { label: "Views", data: M.align(dates, daily, function (day) { return M.hasSignal(day, spec.views) ? M.sum(day, spec.views) : null; }), borderColor: "#14233a", backgroundColor: "rgba(20,35,58,.12)", fill: true },
      { label: spec.followerLabel, data: M.align(dates, daily, function (day) { return latestNumber(day, spec.followers); }), borderColor: "#f2a51f", fill: false }
    ]);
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
    return [title, views,
      { label: "Likes", num: true, get: function (p) { return num(p.likes); } },
      { label: "Comments", num: true, get: function (p) { return num(p.comments); } },
      published];
  }
})();
