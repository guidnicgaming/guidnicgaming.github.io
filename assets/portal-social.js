(function () {
  var METRICS = {
    facebook: { daily: "fbDaily", posts: "fbPosts", followers: "followers_total", views: "views", access: "canAccessFacebook", followerLabel: "Followers" },
    tiktok: { daily: "tiktokDaily", posts: "tiktokVideos", followers: "followers_total", views: "views", access: "canAccessTikTok", followerLabel: "Followers" },
    youtube: { daily: "ytDaily", posts: "ytVideos", followers: "subscribers_total", views: "views", access: "canAccessYouTube", followerLabel: "Subscribers" },
    x: { daily: "xDaily", followers: "followers", views: "views", postsField: "posts", engagement: "engagement", followerLabel: "Followers" },
    instagram: { daily: "instagramDaily", posts: "igPosts", followers: "followers", views: "views", postsField: "posts", engagement: "engagement", followerLabel: "Followers" },
    reddit: { daily: "redditDaily", followers: "followers", views: "views", postsField: "posts", engagement: "engagement", followerLabel: "Followers" }
  };

  var YT_DATE_BUCKETS = [
    { id: "this_year", label: "This year" },
    { id: "within_year", label: "Within a year" },
    { id: "two_years", label: "2 years" },
    { id: "three_plus", label: "3 years +" }
  ];
  var ytDateBucket = "this_year";
  var lastSyncNotice = null;

  var SOURCE_LABELS = {
    facebook: "Facebook",
    facebook_meta: "Facebook",
    tiktok: "TikTok",
    youtube: "YouTube",
    x: "X",
    instagram: "Instagram",
    reddit: "Reddit"
  };

  function syncWindowDays(ctx) {
    var r = Number(ctx.filters && ctx.filters.range);
    return isFinite(r) && r > 0 ? Math.min(Math.max(Math.round(r), 1), 31) : 14;
  }

  function formatSyncSummary(res, label, isMulti, fmtInt) {
    var results = (res && Array.isArray(res.results)) ? res.results : [];
    if (!results.length) return { kind: "ok", text: label + " synced. Metrics updated." };
    var okParts = [];
    var issues = [];
    results.forEach(function (r) {
      if (!r || typeof r !== "object") return;
      var name = SOURCE_LABELS[r.source] || r.source || label;
      if (r.error) {
        issues.push(name + ": " + r.error);
        return;
      }
      if (r.skipped) {
        issues.push(name + " skipped: " + r.skipped);
        return;
      }
      if (r.note) {
        okParts.push(isMulti ? (name + ": " + r.note) : r.note);
        return;
      }
      var stats = [];
      if (r.followers != null) stats.push(fmtInt(r.followers) + " followers");
      if (r.subscribers != null) stats.push(fmtInt(r.subscribers) + " subscribers");
      if (r.daily_rows != null) stats.push(fmtInt(r.daily_rows) + " days");
      if (r.analytics_days != null && r.analytics_days > 0) stats.push(fmtInt(r.analytics_days) + " analytics days");
      if (r.post_rows != null) stats.push(fmtInt(r.post_rows) + " posts");
      if (r.videos_synced != null) stats.push(fmtInt(r.videos_synced) + " videos");
      if (r.posts != null) stats.push(fmtInt(r.posts) + " posts");
      okParts.push(name + (stats.length ? " (" + stats.join(", ") + ")" : " synced"));
    });
    if (!okParts.length && issues.length) return { kind: "err", text: issues.join(" · ") };
    if (issues.length) return { kind: "ok", text: "Updated " + okParts.join(", ") + ". Issues: " + issues.join(" · ") };
    return { kind: "ok", text: (isMulti ? "Synced " : "Updated ") + okParts.join(" · ") + "." };
  }

  function renderSyncMessage(ctx, tab) {
    var notice = lastSyncNotice && lastSyncNotice.tab === tab ? lastSyncNotice : null;
    return '<div id="socialSyncMsg" class="form-msg' + (notice ? " " + notice.kind : "") + '" role="status" aria-live="polite" style="' +
      (notice ? "margin:0 0 16px" : "margin:0 0 16px;display:none") + '">' +
      (notice ? ctx.esc(notice.text) : "") + "</div>";
  }

  function wireSyncButton(btnId, msgId, ctx, tab, sources, label) {
    var btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener("click", function () {
      var msg = document.getElementById(msgId);
      var orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Syncing…";
      if (msg) {
        msg.style.display = "none";
        msg.className = "form-msg";
        msg.textContent = "";
      }
      ctx.P.triggerSocialSync(ctx.user, sources, syncWindowDays(ctx)).then(function (res) {
        var summary = formatSyncSummary(res, label, Array.isArray(sources) && sources.length > 1, ctx.P.fmtInt);
        lastSyncNotice = { tab: tab, kind: summary.kind, text: summary.text };
        if (typeof ctx.reload === "function") {
          ctx.reload();
          return;
        }
        if (msg) {
          msg.style.display = "block";
          msg.className = "form-msg " + summary.kind;
          msg.textContent = summary.text;
        }
        btn.disabled = false;
        btn.textContent = orig;
      }).catch(function (err) {
        var text = (err && err.message) ? err.message : ("Could not sync " + label + ".");
        lastSyncNotice = { tab: tab, kind: "err", text: text };
        if (msg) {
          msg.style.display = "block";
          msg.className = "form-msg err";
          msg.textContent = text;
        }
        btn.disabled = false;
        btn.textContent = orig;
      });
    });
  }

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
      goalRows = {};
      zoomData = null;
      function paint() {
        document.querySelectorAll("canvas").forEach(function (canvas) {
          var existing = window.Chart && window.Chart.getChart && window.Chart.getChart(canvas);
          if (existing) existing.destroy();
        });
        var tab = channelTab();
        window.GuidnicZoom.syncFilterBar();
        if (tab === "overview") paintColumns(ctx);
        else if (tab === "zoom") paintZoom(ctx);
        else paintChannel(ctx, tab);
      }
      paint();
      if (window.__socialHash) window.removeEventListener("hashchange", window.__socialHash);
      window.__socialHash = paint;
      window.addEventListener("hashchange", paint);
    }
  });

  function channelTab() {
    if (window.GuidnicZoom.isOpen()) return "zoom";
    var hash = (window.location.hash || "").replace("#", "").toLowerCase();
    var list = (window.GUIDNIC_PORTAL_CONFIG && window.GUIDNIC_PORTAL_CONFIG.SOCIAL_ACCOUNTS) || [];
    var found = list.filter(function (item) {
      return item.metrics && (item.id === hash || item.slug === hash);
    })[0];
    return found ? found.id : "overview";
  }

  function tabBar(ctx, tab) {
    var items = [{ id: "overview", label: "All accounts", href: "#overview" }, { id: "zoom", label: "Month, week, day", href: "#zoom" }];
    accounts(ctx).forEach(function (account) {
      if (!account.metrics) return;
      items.push({ id: account.id, label: account.label, href: "#" + account.id });
    });
    return '<div class="lens-tabs" role="tablist" aria-label="Social accounts">' + items.map(function (item) {
      return '<a class="lens-tab' + (tab === item.id ? " active" : "") + '" role="tab" href="' + item.href + '">' + ctx.esc(item.label) + "</a>";
    }).join("") + "</div>";
  }

  // The platforms count fixed 30 and 90 day windows, so this reads its own rows and ignores the page's date filter.
  var GOAL_TABLES = { youtube: "yt_channel_daily_metrics", tiktok: "tiktok_account_daily_metrics", facebook: "fb_page_daily_metrics", instagram: "instagram_account_daily_metrics" };
  var goalRows = {}, goalHtml = {};

  function etDaysAgo(ctx, n) {
    var d = new Date(ctx.P.todayET() + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
  }

  function loadGoalRows(ctx, id) {
    if (!GOAL_TABLES[id]) return Promise.resolve([]);
    if (!goalRows[id]) {
      var from = etDaysAgo(ctx, 89);
      goalRows[id] = ctx.P.localFixture
        ? Promise.resolve((window.GuidnicPortalDemo.getDemoMetrics()[METRICS[id].daily] || []).filter(function (r) { return r.metric_date >= from; }))
        : ctx.P.getClient().then(function (sb) {
            return sb.from(GOAL_TABLES[id]).select("*").gte("metric_date", from).order("metric_date", { ascending: true });
          }).then(function (res) {
            if (res.error) throw new Error(res.error.message);
            return res.data || [];
          });
    }
    return goalRows[id];
  }

  function goalNumbers(ctx, id) {
    return loadGoalRows(ctx, id).then(function (rows) {
      var out = { followers: latestPresent(rows, METRICS[id].followers) };
      if (id === "youtube") out.shorts90 = sumNullable(rows, "shorts_views");
      if (id === "tiktok") {
        var from = etDaysAgo(ctx, 29);
        out.views30 = sumNullable(rows.filter(function (r) { return r.metric_date >= from; }), "views");
        out.minuteVideos = (ctx.data.tiktokVideos || []).filter(function (v) { return Number(v.duration_seconds) >= 60; }).length;
      }
      return out;
    });
  }

  // ids = one platform for its own card, or every platform this person may see for the overview table.
  function fillGoals(ctx, ids, overview) {
    var box = document.getElementById("socialGoals");
    ids = ids.filter(function (id) { return window.GuidnicGoals.has(id); });
    if (!box || !ids.length) return;
    var key = overview ? "all" : ids[0];
    if (goalHtml[key]) box.innerHTML = goalHtml[key];
    Promise.all(ids.map(function (id) { return goalNumbers(ctx, id); })).then(function (list) {
      var all = {};
      ids.forEach(function (id, i) { all[id] = list[i]; });
      box.innerHTML = overview ? window.GuidnicGoals.overview(ctx, all) : window.GuidnicGoals.card(ctx, ids[0], all[ids[0]]);
      goalHtml[key] = box.innerHTML;
    }).catch(function () {
      box.innerHTML = ctx.card("Road to getting paid", "", '<p class="p-card-sub">Could not load these numbers. Try refreshing the page.</p>');
    });
  }

  // "Month, week, day" can go back further than the page's date filter, so it reads its own rows.
  var ZOOM = {
    youtube: { daily: "yt_channel_daily_metrics", interactions: ["likes", "comments", "shares"], posts: "yt_video_metrics", url: "video_url", since: "2026-12-01T00:00:00Z" },
    tiktok: { daily: "tiktok_account_daily_metrics", interactions: ["likes", "comments", "shares", "saves"], posts: "tiktok_video_metrics", url: "share_url" },
    instagram: { daily: "instagram_account_daily_metrics", interactions: ["engagement"], posts: "ig_post_metrics", url: "permalink_url", optional: true },
    facebook: { daily: "fb_page_daily_metrics", interactions: ["engagements"], posts: "fb_post_metrics", url: "permalink_url" },
    x: { daily: "x_account_daily_metrics", interactions: ["engagement"] },
    reddit: { daily: "reddit_account_daily_metrics", interactions: [] }
  };
  var zoomData = null;

  function loadZoom(ctx) {
    if (zoomData) return zoomData;
    var mine = accounts(ctx).filter(function (a) { return a.metrics && ZOOM[a.id]; });
    async function all(sb, table, order, since, optional) {
      for (var out = [], from = 0; ; from += 1000) {
        var q = sb.from(table).select("*").order(order, { ascending: true });
        if (since) q = q.gte(order, since);
        var res = await q.range(from, from + 999);
        if (res.error && optional) return [];
        if (res.error) throw new Error(res.error.message);
        out = out.concat(res.data || []);
        if ((res.data || []).length < 1000) return out;
      }
    }
    async function read(a) {
      var z = ZOOM[a.id], rows, posts;
      if (ctx.P.localFixture) {
        var demo = window.GuidnicPortalDemo.getDemoMetrics();
        rows = demo[a.metrics.daily] || [];
        posts = demo[a.metrics.posts] || [];
      } else {
        var sb = await ctx.P.getClient();
        rows = await all(sb, z.daily, "metric_date");
        posts = z.posts ? await all(sb, z.posts, "published_at", z.since, z.optional) : [];
      }
      var p = window.GuidnicZoom.platform(a.id, a.label, rows, {
        views: a.metrics.views, followers: a.metrics.followers, interactions: z.interactions, posts: z.posts && !z.optional ? null : a.metrics.postsField
      });
      p.listed = !!z.posts;
      return { platform: p, posts: posts.map(function (x) {
        return { platform: a.id, title: x.title || x.caption, url: x[z.url], views: x.views, likes: a.id === "facebook" ? x.reactions : x.likes, at: x.published_at };
      }) };
    }
    zoomData = Promise.all(mine.map(read)).then(function (list) {
      return { platforms: list.map(function (x) { return x.platform; }), posts: [].concat.apply([], list.map(function (x) { return x.posts; })) };
    });
    return zoomData;
  }

  function paintZoom(ctx) {
    if (!zoomData && !document.getElementById("zoomChart")) ctx.root.innerHTML = tabBar(ctx, "zoom") + '<p class="p-card-sub">Loading…</p>';
    loadZoom(ctx).then(function (d) {
      if (!window.GuidnicZoom.isOpen()) return;
      var has = {};
      d.platforms.forEach(function (p) { if (p.first) has[p.id] = true; });
      var notes = [];
      if (has.instagram) notes.push("Instagram counts its days in Pacific time, so its day starts and ends at 3 AM Eastern.");
      if (has.youtube) notes.push("YouTube rounds subscriber counts above 1,000, so small gains may not show.");
      window.GuidnicZoom.paint(ctx, { head: tabBar(ctx, "zoom"), platforms: d.platforms, posts: d.posts, notes: notes });
    }).catch(function (err) {
      zoomData = null;
      if (window.GuidnicZoom.isOpen()) ctx.root.innerHTML = tabBar(ctx, "zoom") + ctx.empty("Could not load these numbers", (err && err.message) || "Try refreshing the page.", null);
    });
  }

  function viewsLabel(filters) {
    return filters.range === "custom" ? "Views on these dates" : "Views, last " + filters.range + " days";
  }

  // Change against the period before, for a daily count ("sum") or a running total ("latest").
  function change(ctx, spec, key, kind) {
    var read = kind === "latest" ? latestPresent : sumNullable;
    if (!key) return "";
    return ctx.deltaHtml(ctx.M.delta(read(ctx.data.done[spec.daily], key), read(ctx.data[spec.daily + "Prev"], key)));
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
        return '<article class="p-card social-col' + (spec ? '" data-href="#' + ctx.esc(account.id) : " static") + '"><h2>' + ctx.esc(account.label) + "</h2>" +
          '<p class="p-card-sub">' + ctx.esc(account.handle || "Handle not listed on guidnic.com yet") + "</p>" +
          profile + '<p class="p-card-sub">' + (spec ? "No numbers for these dates" : "No numbers to show") + "</p>" +
          (spec ? '<span class="channel-open">Open ' + ctx.esc(account.label) + " ›</span>" : "") + "</article>";
      }
      var followers = latestPresent(daily, spec.followers);
      var views = spec.views && !ctx.M.allEmpty(daily, function (r) { return r[spec.views]; }) ? ctx.M.sum(daily, spec.views) : null;
      var ytYearPosts = account.id === "youtube" ? posts.filter(function (p) { return matchesYtBucket(p, "this_year"); }) : null;
      var postCount = spec.postsField ? latestPresent(daily, spec.postsField) : (ytYearPosts ? ytYearPosts.length : posts.length);
      var postSuffix = ytYearPosts ? " posts this year" : " posts";
      return '<article class="p-card social-col" data-href="#' + ctx.esc(account.id) + '">' +
        "<h2>" + ctx.esc(account.label) + "</h2>" +
        '<p class="p-card-sub">' + ctx.esc(account.handle || "Handle not listed on guidnic.com yet") + "</p>" +
        (account.url ? '<a class="p-btn p-btn-ghost p-btn-sm" href="' + ctx.esc(account.url) + '" target="_blank" rel="noopener">Open profile</a>' : "") +
        '<p class="channel-stat">' + (followers == null ? "—" : ctx.P.fmtInt(followers)) + " " + ctx.esc(spec.followerLabel.toLowerCase()) + "</p>" +
        '<p class="channel-stat">' + (views == null ? "—" : ctx.P.fmtInt(views)) + " " + ctx.esc(viewsLabel(ctx.filters).toLowerCase()) + (views == null ? "" : ' <span class="stat-delta">' + change(ctx, spec, spec.views, "sum") + "</span>") + "</p>" +
        '<p class="channel-stat">' + (postCount == null ? "—" : ctx.P.fmtInt(postCount)) + postSuffix + "</p>" +
        '<span class="channel-open">Open ' + ctx.esc(account.label) + " ›</span></article>";
    }).join("");
    var syncableIds = accounts(ctx).filter(function (a) { return !!a.metrics; }).map(function (a) { return a.id; });
    var canSyncAll = ctx.P.isCEO(ctx.user) && syncableIds.length > 0;
    ctx.root.innerHTML = tabBar(ctx, "overview") +
      '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between;margin-bottom:14px">' +
        '<p class="p-card-sub" style="margin:0">Click an account to see its charts and posts.</p>' +
        (canSyncAll ? '<button type="button" class="p-btn p-btn-amber p-btn-sm" id="syncAllSocialBtn">Sync All Social Now</button>' : "") +
      "</div>" +
      renderSyncMessage(ctx, "overview") +
      '<div id="socialChart" class="card-gap"></div>' +
      '<div id="socialToday"></div>' +
      '<div class="social-columns">' + (cards || ctx.empty("No social accounts assigned", "Ask the CEO to assign a channel in Settings.", "/portal/settings.html#team")) + "</div>" + cadence(ctx) + watchCompare(ctx) +
      '<div id="socialGoals"></div>' + insights(ctx) + socialForm(ctx);
    bindForm(ctx);
    paintSwipe(ctx, null);
    window.GuidnicToday.fill(ctx, document.getElementById("socialToday"), ["guidnic"]);
    fillGoals(ctx, accounts(ctx).map(function (a) { return a.id; }), true);
    if (canSyncAll) wireSyncButton("syncAllSocialBtn", "socialSyncMsg", ctx, "overview", syncableIds, "All social channels");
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
    var followers = latestPresent(daily, spec.followers);
    var views = spec.views && !M.allEmpty(daily, function (r) { return r[spec.views]; }) ? M.sum(daily, spec.views) : null;
    var postTotal = spec.postsField ? latestPresent(daily, spec.postsField) : null;
    // Instagram and X engagement are counts per entry; Reddit's is a running total.
    var engagement = !spec.engagement ? null : tab === "reddit" ? latestPresent(daily, spec.engagement) : sumNullable(daily, spec.engagement);
    var notes = [];
    if (tab === "youtube" && M.allEmpty(daily, function (r) { return r.watch_minutes; })) notes.push("Watch time needs the one-time YouTube sign-in.");
    if (spec.posts) notes.push(window.GuidnicWatch.note(tab));
    var columns = spec.posts ? postColumns(tab, ctx) : dailyColumns();
    var ytThisYearCount = tab === "youtube" ? posts.filter(function (p) { return matchesYtBucket(p, "this_year"); }).length : posts.length;
    // YouTube's older uploads are tutorials from before the games, so the tiles only count what the table's first group shows.
    var watchList = (tab === "youtube" ? posts.filter(function (p) { return matchesYtBucket(p, "this_year"); }) : posts).map(function (p) { return watchItem(ctx, tab, p); });
    var watchMinutes = tab === "youtube" ? sumNullable(daily, "watch_minutes") : tab === "facebook" ? sumNullable(daily, "video_watch_seconds") / 60 : null;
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
      ? '<div id="postTable">' + ctx.sortableTable(columns, sorted.map(function (post) {
          return { cells: columns.map(function (c) {
            return "<td" + (c.num ? ' class="num"' : "") + (c.sort ? ' data-sort="' + ctx.esc(c.sort(post)) + '"' : "") + ">" + ctx.esc(c.get(post)) + "</td>";
          }) };
        })) + "</div>"
      : ctx.empty(
          tab === "youtube" ? "No Shorts or videos in “" + activeBucketLabel + "”" : "No posts yet",
          tab === "youtube" ? "Pick another group above to see older uploads." : "Posts show here after the next sync.",
          null
        ));
    var has = daily.length > 0 || posts.length > 0;
    var canSync = ctx.P.isCEO(ctx.user);
    var canEnter = tab === "x" && ctx.P.canAdminSocialChannel(ctx.user, account.slug);
    ctx.root.innerHTML = tabBar(ctx, tab) +
      '<div class="app-hero"><div><p class="eyebrow">Guidnic</p><h1>' + ctx.esc(account.label) + "</h1><p>" + ctx.esc(account.handle || "") +
      (account.url ? ' · <a href="' + ctx.esc(account.url) + '" target="_blank" rel="noopener">Open profile</a>' : "") + "</p></div>" +
      (canSync ? '<div style="margin-left:auto"><button type="button" class="p-btn p-btn-amber p-btn-sm" id="syncChannelBtn">Sync ' + ctx.esc(account.label) + " Now</button></div>" : "") +
      "</div>" +
      renderSyncMessage(ctx, tab) +
      (canEnter ? '<div style="margin-bottom:18px">' + xEntryForm(ctx) + "</div>" : "") +
      (has
        ? '<div class="kpi-grid">' +
            '<div class="kpi-card" id="viewsToday"><div class="kpi-label">Views today</div><div class="kpi-value">…</div></div>' +
            ctx.kpi({ label: spec.followerLabel, value: followers == null ? "—" : ctx.P.fmtInt(followers), sub: "Total now", deltaHtml: followers == null ? "" : change(ctx, spec, spec.followers, "latest") }) +
            ctx.kpi({ label: "Views", value: views == null ? "—" : ctx.P.fmtInt(views), sub: viewsLabel(ctx.filters).replace("Views, last", "Last").replace("Views on", "On"), deltaHtml: views == null ? "" : change(ctx, spec, spec.views, "sum") }) +
            (spec.postsField
              ? ctx.kpi({ label: "Posts", value: postTotal == null ? "—" : ctx.P.fmtInt(postTotal), sub: "Total now" }) +
                ctx.kpi({ label: "Engagement", value: engagement == null ? "—" : ctx.P.fmtInt(engagement), sub: tab === "reddit" ? "Total now" : "Likes, comments and shares", deltaHtml: engagement == null ? "" : change(ctx, spec, spec.engagement, tab === "reddit" ? "latest" : "sum") })
              : ctx.kpi({ label: "Posts", value: ctx.P.fmtInt(ytThisYearCount), sub: tab === "youtube" ? ("This year · " + ctx.P.fmtInt(posts.length) + " in all") : "All posts we have" })) +
            (spec.posts ? window.GuidnicWatch.tiles(ctx, tab, watchList, watchMinutes || null) : "") +
          "</div>" +
          '<div id="socialChart" class="card-gap"></div>' +
          ctx.card(spec.posts ? "Posts and videos" : "Daily totals", !spec.posts ? (tab === "x" ? "One row per day you saved numbers." : "One row per day, newest first.") : "All-time numbers. Click a heading to sort.", table) +
          (notes.length ? '<p class="p-card-sub page-note">' + notes.map(function (n) { return ctx.esc(n); }).join(" ") + "</p>" : "")
        : ctx.empty("No " + account.label + " numbers in this range", canEnter ? "Add today's numbers above to start your chart." : "Try a wider date range, or run a sync.", "/portal/settings.html#sync")) +
      '<div id="socialGoals"></div>';
    fillGoals(ctx, [tab], false);
    window.GuidnicToday.fillTile(ctx, document.getElementById("viewsToday"), tab);
    if (document.getElementById("postTable")) ctx.bindTable(document.getElementById("postTable"));
    if (canEnter) wireXEntry(ctx, account.slug);
    if (canSync) wireSyncButton("syncChannelBtn", "socialSyncMsg", ctx, tab, tab, account.label);
    var bucketWrap = document.getElementById("ytDateBuckets");
    if (bucketWrap) {
      bucketWrap.addEventListener("click", function (e) {
        var btn = e.target.closest("button[data-bucket]");
        if (!btn) return;
        ytDateBucket = btn.getAttribute("data-bucket") || "this_year";
        paintChannel(ctx, tab);
      });
    }
    if (has) paintSwipe(ctx, account);
  }

  // The swipe chart, for one account or for all of them together.
  function paintSwipe(ctx, account) {
    window.GuidnicSwipe.mount(ctx, document.getElementById("socialChart"), {
      key: account ? "social-one" : "social", dataKey: account ? account.id : "", title: account ? account.label + " over time" : "Every account over time",
      sub: "Swipe the chart or tap the arrows for other dates.",
      load: function () { return loadZoom(ctx); },
      build: function (d) {
        var list = d.platforms.filter(function (p) { return !account || p.id === account.id; });
        return { metrics: window.GuidnicSwipe.social(list, account && account.metrics.followerLabel, account && account.id === "x" ? "Views are what you gained since your last entry." : ""),
          updated: list.reduce(function (at, p) { return (p.updated || "") > at ? p.updated : at; }, "") };
      }
    });
  }

  function cadence(ctx) {
    var videos = (ctx.data.tiktokVideos || []).concat(ctx.data.ytVideos || []);
    if (!videos.length) return "";
    var from = ctx.P.dateWindow(7).start;
    var count = videos.filter(function (v) { return String(v.published_at || "").slice(0, 10) >= from; }).length;
    return '<p class="p-card-sub page-note"><strong>' + ctx.P.fmtInt(count) + "</strong> TikTok and YouTube posts in the last 7 days. The plan is 14, two a day.</p>";
  }

  function insights(ctx) {
    var list = (ctx.data.socialInsights || []).slice(0, 6);
    if (!list.length) return "";
    return ctx.card("Daily notes", "Written by each sync, or added by the team. Newest first.", '<div class="insight-list">' + list.map(function (item) {
      var pct = (item.metrics_snapshot || {}).pct_vs_7d, head = item.headline || "Note";
      var change = pct == null || /%/.test(head) ? "" : ' <span class="pill pill-soon">' + (pct > 0 ? "Up " : "Down ") + Math.abs(pct) + "% on the 7-day average</span>";
      return '<article class="insight-item"><strong>' + ctx.esc(head) + "</strong>" + change + "<p>" + ctx.esc(item.summary || "") + '</p><p class="p-card-sub">' + ctx.esc(ctx.fmtDay(item.insight_date, true)) + "</p></article>";
    }).join("") + "</div>");
  }

  function socialForm(ctx) {
    var P = ctx.P;
    if (!P.canAdminSocialChannel(ctx.user, "facebook-guidnic") && !P.canAdminSocialChannel(ctx.user, "tiktok-guidnic") && !P.canAdminSocialChannel(ctx.user, "youtube-guidnic")) return "";
    var games = ctx.apps.map(function (a) { return '<option value="' + ctx.esc(a.slug) + '">' + ctx.esc(a.name) + "</option>"; }).join("");
    return '<details class="p-card" id="socialEntry"><summary>Add a daily note</summary><p class="p-card-sub">Only what you fill in is saved. Blank boxes change nothing.</p>' +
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
      '<button class="p-btn p-btn-primary" type="submit">Save note</button></form></details>';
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
        msg.textContent = "Saved.";
        msg.className = "form-msg ok";
      }).catch(function (err) {
        msg.textContent = err.message || "Could not save.";
        msg.className = "form-msg err";
      });
    });
  }

  function xEntryForm(ctx) {
    function field(name, label) {
      return "<label>" + label + '<input class="p-input" name="' + name + '" type="number" min="0" max="2000000000" step="1" inputmode="numeric" placeholder="Optional"></label>';
    }
    var today = ctx.esc(ctx.P.todayET());
    return ctx.card("Add today's numbers", "Copy these from your X profile. Views and engagement are what you gained since your last entry. Leave anything you don't know blank.",
      '<form id="xEntryForm"><div class="form-grid-3">' +
        '<label>Date<input class="p-input" name="metric_date" type="date" required max="' + today + '" value="' + today + '"></label>' +
        field("followers", "Followers") + field("posts", "Total posts") + field("views", "New views") + field("engagement", "New engagement") +
      '</div><button class="p-btn p-btn-primary" type="submit">Save numbers</button>' +
      '<div id="xEntryMsg" class="form-msg" role="alert"></div></form>');
  }

  function wireXEntry(ctx, slug) {
    var form = document.getElementById("xEntryForm");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = document.getElementById("xEntryMsg");
      var btn = form.querySelector("button[type=submit]");
      var metrics = {};
      ["followers", "posts", "views", "engagement"].forEach(function (name) {
        var value = form.elements[name].value;
        if (value !== "") metrics[name] = Number(value);
      });
      if (!Object.keys(metrics).length) {
        msg.className = "form-msg err";
        msg.textContent = "Enter at least one number.";
        return;
      }
      var date = form.elements.metric_date.value;
      btn.disabled = true;
      ctx.P.saveSocialDailyEntry(ctx.user, slug, { metric_date: date, save_metrics: true, metrics: metrics }).then(function () {
        lastSyncNotice = { tab: "x", kind: "ok", text: "Saved your X numbers for " + date + "." };
        ctx.reload();
      }).catch(function (err) {
        btn.disabled = false;
        msg.className = "form-msg err";
        msg.textContent = (err && err.message) || "Could not save your X numbers.";
      });
    });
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
      { label: "Date", sort: function (r) { return r.metric_date; }, get: function (r) { return window.GuidnicPortalUI.fmtDay(r.metric_date, true); } },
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

  // Instagram never says how long a video is, so use the same video on another account. Captions open the same way everywhere.
  function captionKey(p) { return String(p.caption || p.title || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 32); }
  function watchItem(ctx, tab, p) {
    var match = null, key = tab === "instagram" ? captionKey(p) : "";
    if (key.length >= 12) match = (ctx.data.fbPosts || []).concat(ctx.data.tiktokVideos || [], ctx.data.ytVideos || []).filter(function (x) { return Number(x.duration_seconds) > 0 && captionKey(x) === key; })[0];
    return window.GuidnicWatch.item(tab, p, match && match.duration_seconds);
  }

  function watchCompare(ctx) {
    var groups = accounts(ctx).filter(function (a) { return a.metrics && a.metrics.posts; }).map(function (a) {
      return { label: a.label, href: "#" + a.id, videos: (ctx.data[a.metrics.posts] || []).map(function (p) { return watchItem(ctx, a.id, p); }) };
    }).filter(function (g) { return g.videos.length; });
    return groups.length ? window.GuidnicWatch.compare(ctx, groups) : "";
  }

  function postColumns(tab, ctx) {
    var watch = window.GuidnicWatch.columns.map(function (c) {
      return { label: c.label, num: true, sort: function (p) { return c.sort(watchItem(ctx, tab, p)); }, get: function (p) { return c.get(watchItem(ctx, tab, p)); } };
    });
    function text(v) { return v == null || v === "" ? "—" : String(v); }
    function num(v) { return v == null || v === "" ? "—" : window.GuidnicPortal.fmtInt(v); }
    var title = { label: "Title", get: function (p) { return text(p.title || p.caption || "Post"); } };
    var published = { label: "Published", sort: function (p) { return String(p.published_at || "").slice(0, 10); }, get: function (p) { return text(window.GuidnicPortalUI.fmtDay(p.published_at, true)); } };
    var views = { label: "Views", num: true, get: function (p) { return num(p.views); } };
    if (tab === "facebook") {
      return [title, views].concat(watch, [
        { label: "Reach", num: true, get: function (p) { return num(p.reach); } },
        { label: "Reactions", num: true, get: function (p) { return num(p.reactions); } },
        { label: "Comments", num: true, get: function (p) { return num(p.comments); } },
        { label: "Shares", num: true, get: function (p) { return num(p.shares); } },
        { label: "Clicks", num: true, get: function (p) { return num(p.clicks); } },
        published]);
    }
    if (tab === "tiktok" || tab === "instagram") {
      return [title, views].concat(watch, [
        { label: "Likes", num: true, get: function (p) { return num(p.likes); } },
        { label: "Comments", num: true, get: function (p) { return num(p.comments); } },
        { label: "Shares", num: true, get: function (p) { return num(p.shares); } },
        { label: "Saves", num: true, get: function (p) { return num(p.saves); } },
        published]);
    }
    return [title,
      { label: "Format", get: function (p) { return p.format === "short" ? "Short" : "Video"; } },
      views].concat(watch, [
      { label: "Likes", num: true, get: function (p) { return num(p.likes); } },
      { label: "Comments", num: true, get: function (p) { return num(p.comments); } },
      published]);
  }
})();
