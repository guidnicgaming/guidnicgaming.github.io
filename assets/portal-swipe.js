/* The swipeable chart: one card, Day / Week / Month bars, and a window of dates you swipe through.
 * It has its own dates, so the page's date range does not move it. The totals on the buttons are for the dates on screen.
 *
 * mount(ctx, el, opts)
 *   key      remembers the picked number, the size of the bars and the window, across refreshes and filter changes
 *   dataKey  changes when the same chart shows other data (another app)
 *   load     () -> Promise of raw rows. Returning the same object twice draws once.
 *   build    raw -> { metrics, cutoff, updated }
 * metric: { id, label, fmt: "count" | "money" | "pct", kind: "sum" | "rate" | "last", cutoff, series }
 * series: { label, color, days: { "2026-12-21": number } }, or num and den (and scale) instead of days for a rate. */
(function () {
  var SIZE = { day: 14, week: 8, month: 6 };
  var LEVELS = [["day", "Days"], ["week", "Weeks"], ["month", "Months"]];
  var CAPTION = {
    day: "Each bar is one day.",
    week: "Each bar is one week, Monday to Sunday, named by its Monday.",
    month: "Each bar is one month."
  };
  var states = {}, raws = {}, count = 0;

  function known(v) { return v !== null && v !== undefined && isFinite(v); }
  function addDays(day, n) {
    var d = new Date(day + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function between(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }

  function startOf(level, day) {
    if (level === "week") return addDays(day, -((new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7));
    return level === "month" ? day.slice(0, 8) + "01" : day;
  }
  function shift(level, start, n) {
    if (level !== "month") return addDays(start, n * (level === "week" ? 7 : 1));
    var d = new Date(start + "T12:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + n);
    return d.toISOString().slice(0, 10);
  }

  // The bars on screen when you are `back` windows into the past.
  function windowOf(level, back, today) {
    var last = shift(level, startOf(level, today), -back * SIZE[level]), bars = [];
    for (var i = SIZE[level] - 1; i >= 0; i--) {
      var start = shift(level, last, -i);
      bars.push({ start: start, end: addDays(shift(level, start, 1), -1) });
    }
    var end = bars[bars.length - 1].end;
    return { bars: bars, start: bars[0].start, end: end > today ? today : end };
  }

  function sum(days, start, end) {
    var total = null;
    for (var d in days) if (d >= start && d <= end && known(days[d])) total = (total || 0) + Number(days[d]);
    return total;
  }
  function last(days, start, end) {
    var at = "", v = null;
    for (var d in days) if (d >= start && d <= end && d > at && known(days[d])) { at = d; v = Number(days[d]); }
    return v;
  }
  function value(metric, s, start, end) {
    // A running total holds its last known number, so a missed sync is not drawn as a drop.
    if (metric.kind === "last") return last(s.days, "", end);
    if (metric.kind !== "rate") return sum(s.days, start, end);
    var den = sum(s.den, start, end);
    return den ? (sum(s.num, start, end) || 0) / den * (s.scale || 1) : null;
  }
  function total(metric, start, end) {
    return metric.series.reduce(function (t, s) {
      var v = value(metric, s, start, end);
      return known(v) ? (t || 0) + v : t;
    }, null);
  }
  function firstDay(metrics) {
    var first = "";
    metrics.forEach(function (m) {
      m.series.forEach(function (s) {
        [s.days, s.den].forEach(function (days) {
          for (var d in days || {}) if (known(days[d]) && (!first || d < first)) first = d;
        });
      });
    });
    return first;
  }

  function stateFor(key) {
    if (states[key]) return states[key];
    var s = { level: "day", metric: "", back: 0 };
    try {
      var old = JSON.parse(sessionStorage.getItem("guidnicSwipe:" + key) || "null");
      if (old && SIZE[old.level]) { s.level = old.level; s.metric = String(old.metric || ""); }
    } catch (e) {}
    states[key] = s;
    return s;
  }
  function save(key) {
    try { sessionStorage.setItem("guidnicSwipe:" + key, JSON.stringify({ level: states[key].level, metric: states[key].metric })); } catch (e) {}
  }

  function mount(ctx, el, opts) {
    if (!el) return;
    if (opts.raw) { paint(ctx, el, opts, opts.raw); return; }
    var cacheKey = opts.key + "|" + (opts.dataKey || ""), had = raws[cacheKey];
    if (had) paint(ctx, el, opts, had);
    else el.innerHTML = '<section class="p-card swipe swipe-wait"><h2>' + ctx.esc(opts.title) + '</h2><p class="p-card-sub">Loading…</p></section>';
    opts.load().then(function (raw) {
      raws[cacheKey] = raw;
      if (raw !== had && el.isConnected) paint(ctx, el, opts, raw);
    }).catch(function (err) {
      if (had || !el.isConnected) return;
      el.innerHTML = ctx.card(opts.title, "", ctx.empty("This chart could not load", (err && err.message) || "Try refreshing the page.", null));
    });
  }

  function paint(ctx, el, opts, raw) {
    var data = opts.build(raw), esc = ctx.esc, today = ctx.P.todayET(), state = stateFor(opts.key), id = "swipe" + (++count);
    var metrics = data.metrics, first = firstDay(metrics), made = {}, slides = 0, timer = null;
    var cutoffAll = data.cutoff || addDays(today, -1);
    if (!first) {
      el.innerHTML = ctx.card(opts.title, "", ctx.empty(opts.emptyTitle || "Nothing to chart yet", opts.emptyText || "Numbers show up here after they first arrive.", null));
      return;
    }
    function metric() { return metrics.filter(function (m) { return m.id === state.metric; })[0] || metrics[0]; }
    function cutoff(m) { return m.cutoff || cutoffAll; }
    function text(m, v) { return known(v) ? ctx.chartNumber(m.fmt || "count", v) : "—"; }
    function countSlides() {
      for (slides = 1; slides < 60 && windowOf(state.level, slides - 1, today).start > first; slides++);
      if (state.back > slides - 1) state.back = slides - 1;
    }
    function rangeText(w) { return ctx.fmtDay(w.start, true) + " – " + ctx.fmtDay(w.end, true); }

    // Finished days only, against the same number of days in the window before.
    function change(m, w) {
      var before = windowOf(state.level, state.back + 1, today), end = cutoff(m) < w.end ? cutoff(m) : w.end;
      if (end < w.start) return "";
      var prevEnd = addDays(before.start, between(w.start, end)), limit = addDays(w.start, -1);
      if (prevEnd > limit) prevEnd = limit;
      if (m.kind === "last") {
        // Only accounts that already had a number then, so a newly connected one is not counted as growth.
        var now = null, was = null;
        m.series.forEach(function (s) {
          var a = value(m, s, "", limit), b = value(m, s, "", w.end);
          if (known(a) && known(b)) { was = (was || 0) + a; now = (now || 0) + b; }
        });
        if (!known(now) || ctx.filters.compare === "off") return "";
        return '<span class="' + (now > was ? "delta-up" : now < was ? "delta-down" : "delta-none") + '">' + (now > was ? "+" : now < was ? "−" : "") + ctx.P.fmtInt(Math.abs(now - was)) + "</span>";
      }
      if (first > addDays(before.start, 3)) return "";
      return ctx.deltaHtml(ctx.M.delta(total(m, w.start, end), total(m, before.start, prevEnd)));
    }

    el.innerHTML = '<section class="p-card swipe" aria-label="' + esc(opts.title) + '">' +
      '<div class="p-card-head"><div><h2>' + esc(opts.title) + "</h2>" + (opts.sub ? '<p class="p-card-sub">' + esc(opts.sub) + "</p>" : "") + "</div>" +
      '<div class="seg-control swipe-levels" role="group" aria-label="Size of each bar">' + LEVELS.map(function (l) {
        return '<button type="button" data-level="' + l[0] + '">' + l[1] + "</button>";
      }).join("") + "</div></div>" +
      '<div class="swipe-metrics" role="group" aria-label="Number to chart"></div>' +
      '<div class="swipe-bar"><button type="button" class="swipe-arrow" data-step="1" aria-label="Earlier dates">‹</button>' +
      '<strong class="swipe-range" aria-live="polite"></strong>' +
      '<button type="button" class="swipe-arrow" data-step="-1" aria-label="Later dates">›</button></div>' +
      '<div class="swipe-track" tabindex="0" role="group" aria-label="Chart. Swipe, or use the left and right arrow keys, to change dates."></div>' +
      '<div class="swipe-dots" aria-hidden="true"></div>' +
      '<p class="p-card-sub swipe-note"></p></section>';
    var track = el.querySelector(".swipe-track"), box = el.querySelector(".swipe-metrics");

    function head() {
      var w = windowOf(state.level, state.back, today), m = metric(), compares = false;
      el.querySelectorAll("[data-level]").forEach(function (b) {
        var on = b.getAttribute("data-level") === state.level;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      var focused = document.activeElement && box.contains(document.activeElement) ? document.activeElement.getAttribute("data-metric") : null;
      box.innerHTML = metrics.map(function (x) {
        var delta = change(x, w);
        if (/%/.test(delta)) compares = true;
        return '<button type="button" class="swipe-metric' + (x === m ? " active" : "") + '" aria-pressed="' + (x === m) + '" data-metric="' + esc(x.id) + '"><span>' + esc(x.label) + "</span><strong>" +
          esc(text(x, total(x, w.start, w.end))) + "</strong><em>" + (delta || "&nbsp;") + "</em></button>";
      }).join("");
      if (focused) { var again = box.querySelector('[data-metric="' + focused + '"]'); if (again) again.focus({ preventScroll: true }); }
      el.querySelector(".swipe-range").textContent = rangeText(w);
      el.querySelector('[data-step="1"]').disabled = state.back >= slides - 1;
      el.querySelector('[data-step="-1"]').disabled = state.back <= 0;
      var dots = "";
      if (slides > 1 && slides <= 12) for (var i = slides - 1; i >= 0; i--) dots += '<i class="' + (i === state.back ? "on" : "") + '"></i>';
      el.querySelector(".swipe-dots").innerHTML = dots;
      var span = SIZE[state.level] + " " + state.level + "s";
      el.querySelector(".swipe-note").textContent = CAPTION[state.level] + (cutoff(m) < w.end && m.kind !== "last" ? " Lighter bars are not finished yet." : "") +
        (compares ? " Changes compare finished days with the " + span + " before." : "") +
        (m.note ? " " + m.note : "") + (data.updated ? " Updated " + ctx.fmtWhen(data.updated) + "." : "");
    }

    function draw(index) {
      if (index < 0 || index >= slides || made[index]) return;
      var m = metric(), w = windowOf(state.level, slides - 1 - index, today), rate = m.kind === "rate", many = m.series.length > 1;
      var line = rate || (m.kind === "last" && !many);
      function open(b) { return m.kind !== "last" && b.end > cutoff(m); }
      var canvas = track.children[index].querySelector("canvas");
      if (!canvas) return;
      canvas.setAttribute("aria-label", m.label + ", " + rangeText(w) + ". Total " + text(m, total(m, w.start, w.end)) + ".");
      made[index] = ctx.mountChart(canvas.id, {
        type: line ? "line" : "bar",
        data: {
          labels: w.bars.map(function (b) {
            return state.level === "month" ? new Date(b.start + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }) : ctx.fmtDay(b.start);
          }),
          datasets: m.series.map(function (s) {
            return {
              label: s.label, data: w.bars.map(function (b) { return b.start > today ? null : value(m, s, b.start, b.end); }),
              backgroundColor: line ? s.color + "26" : w.bars.map(function (b) { return open(b) ? s.color + "80" : s.color; }),
              borderColor: s.color, borderWidth: line ? 2.5 : 0, borderRadius: line ? 0 : 3, fill: line, spanGaps: line,
              pointRadius: 3, pointBackgroundColor: s.color, cubicInterpolationMode: "monotone", maxBarThickness: 56
            };
          })
        },
        options: {
          responsive: true, maintainAspectRatio: false, animation: ctx.quiet ? false : { duration: 250 },
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { display: many, position: "bottom", labels: { boxWidth: 12, font: { size: 12 }, generateLabels: function (c) {
              return c.data.datasets.map(function (ds, i) { return { text: ds.label, fillStyle: ds.borderColor, strokeStyle: ds.borderColor, lineWidth: 0, hidden: !c.isDatasetVisible(i), datasetIndex: i }; });
            } } },
            tooltip: { callbacks: {
              title: function (items) {
                var b = w.bars[items[0].dataIndex], end = b.end > today ? today : b.end;
                return (state.level === "day" ? ctx.fmtDay(b.start, true) : ctx.fmtDay(b.start) + " – " + ctx.fmtDay(end, true)) + (open(b) ? " (not finished)" : "");
              },
              label: function (item) { return " " + item.dataset.label + ": " + text(m, item.parsed.y); },
              footer: function (items) {
                return many ? "Total: " + text(m, items.reduce(function (n, x) { return n + (x.parsed.y || 0); }, 0)) : "";
              }
            } }
          },
          scales: {
            x: { stacked: !line, grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, autoSkipPadding: 10 } },
            y: { stacked: !line, beginAtZero: true, suggestedMax: m.fmt === "pct" ? 100 : undefined,
              ticks: { precision: !m.fmt || m.fmt === "count" ? 0 : undefined, maxTicksLimit: 6, callback: function (v) { return ctx.chartNumber(m.fmt || "count", v, true); } } }
          }
        }
      });
    }
    function drawNear() {
      var i = slides - 1 - state.back;
      draw(i); draw(i - 1); draw(i + 1);
    }
    function redraw() {
      Object.keys(made).forEach(function (i) { if (made[i]) made[i].destroy(); });
      made = {};
      drawNear();
    }
    function go(smooth) {
      track.scrollTo({ left: (slides - 1 - state.back) * track.clientWidth, behavior: smooth && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" });
    }
    function build() {
      countSlides();
      Object.keys(made).forEach(function (i) { if (made[i]) made[i].destroy(); });
      made = {};
      var html = "";
      for (var i = 0; i < slides; i++) html += '<div class="swipe-slide">' + ctx.chartBox(id + "-" + i, true) + "</div>";
      track.innerHTML = html;
      track.querySelectorAll("canvas").forEach(function (c) { c.setAttribute("role", "img"); });
      head();
      go(false);
      drawNear();
    }
    function step(n) {
      var back = Math.max(0, Math.min(slides - 1, state.back + n));
      if (back === state.back) return;
      state.back = back;
      head();
      drawNear();
      go(true);
    }

    el.querySelector(".swipe-levels").addEventListener("click", function (e) {
      var b = e.target.closest("[data-level]");
      if (!b || b.getAttribute("data-level") === state.level) return;
      // Stay on the same dates when the bars change size.
      var end = windowOf(state.level, state.back, today).end;
      state.level = b.getAttribute("data-level");
      for (state.back = 0; state.back < 60 && windowOf(state.level, state.back, today).start > end; state.back++);
      save(opts.key);
      build();
    });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-metric]");
      if (!b) return;
      state.metric = b.getAttribute("data-metric");
      save(opts.key);
      head();
      redraw();
    });
    el.querySelector(".swipe-bar").addEventListener("click", function (e) {
      var b = e.target.closest("[data-step]");
      if (b) step(Number(b.getAttribute("data-step")));
    });
    track.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      step(e.key === "ArrowLeft" ? 1 : -1);
    });
    track.addEventListener("scroll", function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (!track.isConnected || !track.clientWidth) return;
        var back = slides - 1 - Math.round(track.scrollLeft / track.clientWidth);
        if (back === state.back || back < 0 || back >= slides) return;
        state.back = back;
        head();
        drawNear();
      }, 90);
    }, { passive: true });
    // Turning the phone or resizing the window must not leave the chart between two slides.
    if (window.ResizeObserver) {
      var width = track.clientWidth;
      new ResizeObserver(function () {
        if (track.clientWidth === width) return;
        width = track.clientWidth;
        go(false);
      }).observe(track);
    }
    build();
  }

  // Social accounts, from GuidnicZoom.platform. One color per platform, stacked.
  function social(platforms, followerLabel, note) {
    var list = platforms.filter(function (p) { return p.first; }), colors = window.GuidnicSwipe.colors;
    function series(field) {
      return list.map(function (p) {
        var days = {};
        for (var d in p.days) if (known(p.days[d][field])) days[d] = p.days[d][field];
        return { label: p.label, color: p.color || colors[p.id] || colors.x, days: days };
      }).filter(function (s) { return Object.keys(s.days).length; });
    }
    return [
      { id: "views", label: "Views", note: note, series: series("views") },
      { id: "likes", label: "Interactions", note: "Interactions are likes, comments and shares, plus saves where the platform shares them.", series: series("interactions") },
      { id: "followers", label: followerLabel || "Followers", kind: "last", note: "Each bar shows the total at its end.", series: series("total") }
    ].filter(function (m) { return m.series.length; });
  }

  // Adds up what pick(row) returns for each day. A day without rows stays empty, not zero.
  function byDay(rows, pick) {
    var out = {};
    (rows || []).forEach(function (r) {
      var v = pick(r);
      if (known(v)) out[r.metric_date] = (out[r.metric_date] || 0) + Number(v);
    });
    return out;
  }
  function column(rows, name) {
    return byDay(rows, function (r) { return r[name] === null || r[name] === undefined || r[name] === "" ? null : Number(r[name]); });
  }
  // The newest sync time in the rows, or the time the page read them.
  function updated(raw, rows) {
    return (rows || []).reduce(function (at, r) { return r.updated_at && r.updated_at > at ? r.updated_at : at; }, "") || raw.loadedAt || new Date().toISOString();
  }

  var NAVY = "#14233a", AMBER = "#f2a51f", GREEN = "#158f77", CORAL = "#e35d3f";
  var LATE = "Apple can be a day or two late, and sends nothing for a day without sales.";

  function money(rows, web) {
    return { id: "net", label: "Net revenue", fmt: "money", note: LATE, series: [
      { label: "Purchases", color: NAVY, days: column(rows, "iap_net_revenue") }, { label: "App ads", color: AMBER, days: column(rows, "ad_revenue") }
    ].concat(web && web.length ? [{ label: "Website ads", color: GREEN, days: column(web, "estimated_earnings") }] : []) };
  }
  function downloads(rows) {
    return { id: "dl", label: "Downloads", note: LATE, series: [{ label: "Downloads", color: NAVY, days: column(rows, "downloads") }] };
  }
  function adsShown(rows) {
    return { id: "imps", label: "Ads shown", series: [{ label: "Ads shown", color: AMBER, days: column(rows, "ad_impressions") }] };
  }
  function adMetrics(rows) {
    return [
      { id: "earn", label: "Ad earnings", fmt: "money", series: [{ label: "Ad earnings", color: AMBER, days: column(rows, "ad_revenue") }] },
      adsShown(rows),
      { id: "ecpm", label: "Per 1,000 ads", fmt: "money", kind: "rate", series: [{ label: "Earned per 1,000 ads", color: NAVY, num: column(rows, "ad_revenue"), den: column(rows, "ad_impressions"), scale: 1000 }] },
      { id: "fill", label: "Requests filled", fmt: "pct", kind: "rate", series: [{ label: "Requests filled", color: GREEN, num: column(rows, "ad_matched_requests"), den: column(rows, "ad_requests"), scale: 100 }] }
    ];
  }

  // Website numbers, for the whole site ("all") or one app's page.
  function site(raw, app) {
    function days(whole, part) {
      return byDay(raw.siteDaily, function (r) { return app === "all" ? r[whole] : ((r.by_app || {})[app] || {})[part] || 0; });
    }
    var visits = days("visitors", "visitors"), clicks = days("appstore_clicks", "clicks");
    return { updated: raw.loadedAt, metrics: [
      { id: "visits", label: "Visits", series: [{ label: "Visits", color: NAVY, days: visits }] },
      { id: "pages", label: "Pages viewed", series: [{ label: "Pages viewed", color: AMBER, days: days("pageviews", "pageviews") }] },
      { id: "clicks", label: "App Store clicks", series: [{ label: "App Store clicks", color: CORAL, days: clicks }] },
      { id: "ctr", label: "Clicked through", fmt: "pct", kind: "rate", series: [{ label: "Clicks for every 100 visits", color: GREEN, num: clicks, den: visits, scale: 100 }] }
    ] };
  }

  window.GuidnicSwipe = {
    mount: mount, byDay: byDay, column: column, updated: updated, addDays: addDays,
    money: money, downloads: downloads, adsShown: adsShown, adMetrics: adMetrics, site: site, social: social,
    colors: { navy: NAVY, amber: AMBER, green: GREEN, coral: CORAL,
      youtube: "#e35d3f", tiktok: "#14233a", instagram: "#f2a51f", facebook: "#3b82f6", x: "#6b7280", reddit: "#8b5cf6" }
  };
})();
