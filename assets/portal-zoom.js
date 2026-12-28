/* The "Month, week, day" tab on Social and the channel pages. Each page passes in only its own accounts, so the two are never added together.
 * The address holds what is open (#zoom/week/2026-12-21), so Back and reload work. Weeks run Monday to Sunday, Eastern time. */
(function () {
  var LEVELS = [["month", "Month"], ["week", "Week"], ["day", "Day"]];
  var COLORS = { youtube: "#e35d3f", tiktok: "#14233a", instagram: "#f2a51f", facebook: "#3b82f6", x: "#6b7280", reddit: "#8b5cf6" };
  var FIELDS = ["views", "interactions", "followers", "posts"];

  function known(v) { return v !== null && v !== undefined; }
  function addDays(day, n) {
    var d = new Date(day + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function etDay(when) { return new Date(when).toLocaleDateString("en-CA", { timeZone: "America/New_York" }); }
  function sum(list) {
    var got = list.filter(known);
    return got.length ? got.reduce(function (n, v) { return n + Number(v); }, 0) : null;
  }

  function isOpen() { return /^#zoom(\/|$)/i.test(window.location.hash || ""); }

  // The date range at the top of the page does nothing on this tab, so it is hidden here.
  function syncFilterBar() {
    var bar = document.querySelector(".portal-filterbar");
    if (bar) bar.hidden = isOpen();
  }

  function periodOf(level, day) {
    if (level === "day") return { level: level, start: day, end: day };
    if (level === "week") {
      var monday = addDays(day, -((new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7));
      return { level: level, start: monday, end: addDays(monday, 6) };
    }
    var first = day.slice(0, 8) + "01";
    return { level: level, start: first, end: addDays(addDays(first, 31).slice(0, 8) + "01", -1) };
  }

  function readHash(today) {
    var parts = (window.location.hash || "").toLowerCase().split("/");
    var level = LEVELS.some(function (l) { return l[0] === parts[1]; }) ? parts[1] : "month";
    var day = parts[2] || "", real = /^\d{4}-\d{2}-\d{2}$/.test(day) && isFinite(Date.parse(day)) && addDays(day, 0) === day;
    return periodOf(level, real && day <= today ? day : today);
  }

  function hashFor(level, day) { return "#zoom/" + level + "/" + day; }

  function title(ctx, p) {
    var d = new Date(p.start + "T12:00:00Z");
    if (p.level === "month") return d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
    if (p.level === "week") return ctx.fmtDay(p.start) + " – " + ctx.fmtDay(p.end, true);
    return d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }) + ", " + ctx.fmtDay(p.start, true);
  }

  // opts.running: numbers are totals so far, and the account started from zero.
  // opts.views, opts.followers, opts.posts: column names. opts.interactions: columns to add up.
  // -> { id, label, first, days: { "2026-12-21": { views, interactions, followers, posts } } }, all as gained that day.
  function platform(id, label, rows, opts) {
    var out = { id: id, label: label, days: {}, first: rows.length ? rows[0].metric_date : null, gaps: [] };
    var before = {}, previousDay = null;
    function gain(name, value, fromZero) {
      if (!known(value)) return null;
      var had = known(before[name]) ? before[name] : fromZero ? 0 : null;
      before[name] = Number(value);
      return had === null ? null : Number(value) - had;
    }
    rows.forEach(function (r) {
      var interactions = sum(opts.interactions.map(function (k) { return r[k]; }));
      var followers = r[opts.followers];
      // Guidnic's older rows hold 0 followers where the number was not known.
      if (!opts.running && !Number(followers)) followers = null;
      out.days[r.metric_date] = {
        views: opts.running ? gain("views", r[opts.views], true) : known(r[opts.views]) ? Number(r[opts.views]) : null,
        interactions: opts.running ? gain("interactions", interactions, true) : interactions,
        total: known(followers) ? Number(followers) : null,
        followers: gain("followers", followers, opts.running),
        posts: opts.posts ? gain("posts", r[opts.posts], false) : null
      };
      if (opts.running && previousDay && addDays(previousDay, 1) !== r.metric_date) out.gaps.push(r.metric_date);
      previousDay = r.metric_date;
      if (r.updated_at && r.updated_at > (out.updated || "")) out.updated = r.updated_at;
    });
    return out;
  }

  function total(platforms, field, start, end) {
    return sum(platforms.map(function (p) {
      var list = [];
      for (var d = start; d <= end; d = addDays(d, 1)) if (p.days[d]) list.push(p.days[d][field]);
      return sum(list);
    }));
  }

  /* data: { platforms, posts: [{ platform, title, url, views, likes, at }], notes: [text], head: html } */
  function paint(ctx, data) {
    var esc = ctx.esc, int = ctx.P.fmtInt, today = ctx.P.todayET(), p = readHash(today);
    var platforms = data.platforms.filter(function (x) { return x.first; });
    if (!platforms.length) {
      ctx.root.innerHTML = data.head + ctx.empty("No numbers yet", "They show up here after the first sync.", null);
      return;
    }
    // Count the posts we have a list for. The others already carry a daily count.
    var posts = data.posts.map(function (x) { return Object.assign({ day: etDay(x.at) }, x); });
    function count(id, start, end) {
      return posts.filter(function (x) { return x.platform === id && x.day >= start && x.day <= end; }).length;
    }
    function value(list, field, start, end) {
      if (field !== "posts") return total(list, field, start, end);
      return sum(list.map(function (x) { return x.listed ? count(x.id, start, end) : total([x], "posts", start, end); }));
    }

    var first = platforms.map(function (x) { return x.first; }).sort()[0];
    var before = periodOf(p.level, addDays(p.start, -1)), after = addDays(p.end, 1);
    var running = p.end >= today, shownEnd = running ? today : p.end;

    // Finished days only, and the same number of them on both sides, so a period still going is compared fairly.
    var doneEnd = running ? addDays(today, -1) : p.end, prevEnd = before.end;
    if (running) {
      prevEnd = addDays(before.start, Math.round((Date.parse(doneEnd) - Date.parse(p.start)) / 864e5));
      if (prevEnd > before.end) prevEnd = before.end;
    }
    var active = platforms.filter(function (x) { return known(total([x], "views", before.start, p.end)); });
    var canCompare = doneEnd >= p.start && active.length > 0 && active.every(function (x) { return x.first <= before.start; });

    function shown(v) { return known(v) ? int(v) : "—"; }
    function signed(v) { return known(v) ? (v > 0 ? "+" : v < 0 ? "−" : "") + int(Math.abs(v)) : "—"; }
    function tile(label, field, sub) {
      var delta = "";
      if (canCompare && field !== "followers") {
        var now = value(platforms, field, p.start, doneEnd), old = value(platforms, field, before.start, prevEnd);
        delta = ctx.deltaHtml(old > 0 && known(now) ? (now - old) / old * 100 : null);
      }
      var v = value(platforms, field, p.start, shownEnd);
      return ctx.kpi({ label: label, value: field === "followers" ? signed(v) : shown(v), sub: sub, deltaHtml: delta });
    }
    function num(v) { return '<td class="num">' + v + "</td>"; }
    function cells(list, start, end) {
      return FIELDS.map(function (f) {
        var v = value(list, f, start, end);
        return num(f === "followers" ? signed(v) : shown(v));
      }).join("");
    }
    function table(firstHead, rows, foot) {
      return '<div class="table-scroll"><table class="p-table"><thead><tr><th>' + firstHead + '</th><th class="num">Views</th><th class="num">Interactions</th><th class="num">New followers</th><th class="num">Posts</th></tr></thead><tbody>' +
        rows + "</tbody>" + (foot ? '<tfoot style="font-weight:700"><tr><td>Total</td>' + cells(platforms, p.start, shownEnd) + "</tr></tfoot>" : "") + "</table></div>";
    }

    // One step closer: a month opens into weeks, a week into days.
    var steps = "";
    if (p.level !== "day") {
      var rows = "";
      for (var s = p.start; s <= shownEnd;) {
        var inner = periodOf(p.level === "month" ? "week" : "day", s);
        var from = s, to = inner.end < p.end ? inner.end : p.end;
        var name = p.level === "month" ? (from === to ? ctx.fmtDay(from) : ctx.fmtDay(from) + " – " + ctx.fmtDay(to)) : title(ctx, inner);
        rows += '<tr><td><a href="' + hashFor(inner.level, from) + '">' + esc(name) + "</a></td>" + cells(platforms, from, to < today ? to : today) + "</tr>";
        s = addDays(to, 1);
      }
      steps = ctx.card(p.level === "month" ? "Week by week" : "Day by day", p.level === "month" ? "Only the days inside this month. Click a week to open it." : "Click a day to open it.", table(p.level === "month" ? "Week" : "Day", rows, true));
    }

    var byPlatform = platforms.map(function (x) { return "<tr><td>" + esc(x.label) + "</td>" + cells([x], p.start, shownEnd) + "</tr>"; }).join("");

    var headers = [{ label: "Title" }, { label: "Platform" }, { label: "Views", num: true }, { label: "Likes", num: true }, { label: "Published" }];
    var labels = {};
    platforms.forEach(function (x) { labels[x.id] = x.label; });
    var records = posts.filter(function (x) { return x.day >= p.start && x.day <= p.end; }).sort(function (a, b) { return (b.views || 0) - (a.views || 0); }).map(function (x) {
      var name = esc(x.title || "Untitled post");
      function n(v) { return '<td class="num" data-sort="' + (known(v) ? Number(v) : -1) + '">' + shown(v) + "</td>"; }
      return { cells: ["<td>" + (/^https:\/\//.test(x.url || "") ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + name + "</a>" : name) + "</td>",
        "<td>" + esc(labels[x.platform] || x.platform) + "</td>", n(x.views), n(x.likes), '<td data-sort="' + esc(x.at) + '">' + esc(ctx.fmtWhen(x.at)) + "</td>"] };
    });
    var unlisted = platforms.filter(function (x) { return !x.listed; }).map(function (x) { return x.label; });

    var notes = ["Interactions are likes, comments and shares, plus saves where the platform shares them."].concat(data.notes || []);
    if (canCompare) notes.push("The change is against the " + p.level + " before" + (running ? ", using finished days only." : "."));
    if (platforms.some(function (x) { return x.gaps.some(function (d) { return d >= p.start && d <= p.end; }); })) notes.push("A sync was missed in this period, so the next day also holds the missed day's numbers.");

    var chart = p.level === "day" ? periodOf("week", p.start) : p;
    var word = { month: "This month", week: "This week", day: "Today" }[p.level];
    ctx.root.innerHTML = data.head +
      '<div class="zoom-bar" style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:18px">' +
        '<div class="seg-control" id="zoomLevel" role="group" aria-label="Zoom">' + LEVELS.map(function (l) {
          return '<button type="button" data-level="' + l[0] + '" aria-pressed="' + (l[0] === p.level) + '"' + (l[0] === p.level ? ' class="active"' : "") + ">" + l[1] + "</button>";
        }).join("") + "</div>" +
        '<div style="display:flex;gap:10px;align-items:center"><button type="button" class="p-btn p-btn-ghost p-btn-sm" data-go="' + before.start + '" aria-label="Previous ' + p.level + '"' + (before.end < first ? ' disabled style="opacity:.35;cursor:default"' : "") + ">‹</button>" +
        '<h2 id="zoomTitle" style="margin:0;font-size:20px">' + esc(title(ctx, p)) + "</h2>" +
        '<button type="button" class="p-btn p-btn-ghost p-btn-sm" data-go="' + after + '" aria-label="Next ' + p.level + '"' + (after > today ? ' disabled style="opacity:.35;cursor:default"' : "") + ">›</button></div>" +
        (running ? "" : '<button type="button" class="p-btn p-btn-ghost p-btn-sm" data-go="' + today + '">' + word + "</button>") +
        '<label class="filter-label" style="margin:0 0 0 auto"><span>Go to</span> <input class="p-input" id="zoomDate" type="date" style="width:auto;margin:0" min="' + first + '" max="' + today + '" value="' + p.start + '" aria-label="Go to date"></label>' +
      "</div>" +
      '<div class="kpi-grid">' +
        tile("Views", "views", running ? "So far" : "All accounts") + tile("Interactions", "interactions", running ? "So far" : "All accounts") +
        tile("New followers", "followers", running ? "So far" : "All accounts") + tile("Posts", "posts", p.level === "day" ? "Published that day" : "Published in this " + p.level) +
      "</div>" +
      ctx.card(p.level === "day" ? "Views that week" : "Views by day", p.level === "day" ? "The open day is in full color. Click another day to open it." : "Click a day to open it, or swipe for other dates.", ctx.chartBox("zoomChart", true)) +
      steps +
      ctx.card("By platform", "", table("Platform", byPlatform, true)) +
      ctx.card("Posts from this " + p.level, "Views and likes are all-time, not only from this " + p.level + "." + (unlisted.length ? " " + esc(unlisted.join(" and ")) + " posts are counted above but not listed." : ""),
        records.length ? '<div id="zoomPosts">' + ctx.sortableTable(headers, records) + "</div>" : ctx.empty("No posts listed", "Nothing we have a post list for went out in this " + p.level + ".", null)) +
      '<p class="p-card-sub page-note">' + esc(notes.join(" ")) + "</p>";

    if (records.length) ctx.bindTable(document.getElementById("zoomPosts"), headers, records);
    ctx.root.querySelectorAll("[data-go]").forEach(function (b) {
      b.addEventListener("click", function () { window.location.hash = hashFor(p.level, b.getAttribute("data-go")); });
    });
    document.getElementById("zoomLevel").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-level]");
      if (b) window.location.hash = hashFor(b.getAttribute("data-level"), p.start <= today && p.end >= today ? today : p.start);
    });
    document.getElementById("zoomDate").addEventListener("change", function (e) {
      if (e.target.value && e.target.value <= today) window.location.hash = hashFor(p.level, e.target.value);
    });

    // Swiping the chart sideways does the same as the arrows beside the dates.
    var from = null, area = document.getElementById("zoomChart") && document.getElementById("zoomChart").parentNode;
    if (area) {
      area.style.touchAction = "pan-y";
      area.addEventListener("touchstart", function (e) { from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
      area.addEventListener("touchend", function (e) {
        var t = e.changedTouches[0], x = from ? t.clientX - from.x : 0, y = from ? t.clientY - from.y : 0;
        from = null;
        if (Math.abs(x) < 50 || Math.abs(x) < Math.abs(y) * 1.5) return;
        var b = ctx.root.querySelector(x > 0 ? '[aria-label="Previous ' + p.level + '"]' : '[aria-label="Next ' + p.level + '"]');
        if (b && !b.disabled) b.click();
      });
    }

    var dates = [];
    for (var d = chart.start; d <= chart.end; d = addDays(d, 1)) dates.push(d);
    var made = ctx.lineOrBar("zoomChart", ctx.dayLabels(dates), platforms.map(function (x) {
      var color = COLORS[x.id] || "#6b7280";
      return { label: x.label, data: dates.map(function (day) { return x.days[day] ? x.days[day].views : null; }),
        backgroundColor: p.level === "day" ? dates.map(function (day) { return day === p.start ? color : color + "40"; }) : color };
    }), { type: "bar" });
    if (!made) return;
    made.options.scales.x.stacked = true;
    made.options.scales.y.stacked = true;
    // A day's faded bars would otherwise set the legend color.
    made.options.plugins.legend.labels.generateLabels = function (c) {
      return c.data.datasets.map(function (ds, i) {
        var color = COLORS[platforms[i].id] || "#6b7280";
        return { text: ds.label, fillStyle: color, strokeStyle: color, lineWidth: 0, hidden: !c.isDatasetVisible(i), datasetIndex: i };
      });
    };
    made.options.onClick = function (e, _, c) {
      var hit = c.getElementsAtEventForMode(e, "index", { intersect: false }, true)[0];
      if (hit && dates[hit.index] <= today) window.location.hash = hashFor("day", dates[hit.index]);
    };
    made.options.onHover = function (e, hits) { e.native.target.style.cursor = hits.length ? "pointer" : "default"; };
    made.update();
  }

  window.GuidnicZoom = { isOpen: isOpen, syncFilterBar: syncFilterBar, platform: platform, paint: paint };
})();
