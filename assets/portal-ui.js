/* Portal shell: header, filters, empty states, charts, tables. */
(function () {
  var charts = [];
  // True while the page redraws itself with fresh numbers: charts appear without an animation.
  var quiet = false;
  var V = (window.GUIDNIC_PORTAL_CONFIG && window.GUIDNIC_PORTAL_CONFIG.ASSET_VERSION) || "20261210f";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function destroyCharts() {
    charts.forEach(function (c) { try { c.destroy(); } catch (e) {} });
    charts = [];
  }

  function chartFailed() {
    return !window.Chart || document.documentElement.getAttribute("data-chart-failed") === "1";
  }

  function empty(title, detail, href) {
    return '<div class="empty-state"><strong>' + esc(title) + '</strong><p>' + esc(detail) + '</p>' +
      (href ? '<a class="p-btn p-btn-ghost p-btn-sm" href="' + esc(href) + '">Open Settings</a>' : "") +
      "</div>";
  }

  function awaiting(kind) {
    if (kind === "apple") return empty("Awaiting Apple data", "Apple only shares player numbers once enough people use the app. They will show up here by themselves.", "/portal/settings.html#sync");
    if (kind === "connect") return empty("Not connected", "There are no numbers for this yet.", "/portal/settings.html#sync");
    return empty("Awaiting data", "There is nothing to show for these dates.", "/portal/settings.html#sync");
  }

  function statusPill(status) {
    var s = status || "Unknown";
    var cls = /reject/i.test(s) ? "pill-conf" : /live/i.test(s) ? "pill-live" : /review|pending/i.test(s) ? "pill-review" : /soon|prep/i.test(s) ? "pill-soon" : "pill-dev";
    return '<span class="pill ' + cls + '">' + esc(s) + "</span>";
  }

  function deltaHtml(pct) {
    if (pct == null || !isFinite(pct)) return '<span class="delta-none">No earlier data</span>';
    var up = pct > 0.05;
    var down = pct < -0.05;
    var cls = up ? "delta-up" : down ? "delta-down" : "delta-none";
    var arrow = up ? "▲" : down ? "▼" : "–";
    return '<span class="' + cls + '">' + arrow + " " + Math.abs(pct).toFixed(1) + "%</span>";
  }

  function spark(values) {
    var nums = (values || []).map(function (v) { return v == null ? null : Number(v); });
    var present = nums.filter(function (v) { return v != null && isFinite(v); });
    if (present.length < 2) return "";
    var min = Math.min.apply(null, present);
    var max = Math.max.apply(null, present);
    var span = max - min || 1;
    var w = 88, h = 28;
    var step = w / Math.max(nums.length - 1, 1);
    var d = "";
    var started = false;
    nums.forEach(function (v, i) {
      if (v == null || !isFinite(v)) { started = false; return; }
      var x = (i * step).toFixed(1);
      var y = (h - 3 - ((v - min) / span) * (h - 6)).toFixed(1);
      d += (started ? "L" : "M") + x + " " + y;
      started = true;
    });
    return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"></path></svg>';
  }

  function kpi(opts) {
    var value = opts.awaiting
      ? '<span class="kpi-await">' + esc(opts.awaiting) + "</span>"
      : esc(opts.value);
    return '<div class="kpi-card">' +
      '<div class="kpi-label">' + esc(opts.label) + "</div>" +
      '<div class="kpi-value">' + value + "</div>" +
      '<div class="kpi-sub"><span>' + (opts.sub || "") + "</span>" + (opts.deltaHtml || "") + "</div>" +
      (opts.spark ? '<div class="kpi-spark">' + opts.spark + "</div>" : "") +
      "</div>";
  }

  function card(title, sub, body, extra) {
    return '<section class="p-card">' +
      '<div class="p-card-head"><div><h2>' + esc(title) + "</h2>" +
      (sub ? '<p class="p-card-sub">' + sub + "</p>" : "") +
      "</div>" + (extra || "") + "</div>" + body + "</section>";
  }

  function chartBox(id, tall) {
    if (chartFailed()) {
      return '<div class="chart-missing">The charts could not load. The numbers on this page are still right. Refresh to try again.</div>';
    }
    return '<div class="chart-box' + (tall ? " tall" : "") + '"><canvas id="' + esc(id) + '"></canvas></div>';
  }

  function mountChart(id, config) {
    if (chartFailed()) return null;
    var canvas = document.getElementById(id);
    if (!canvas) return null;
    charts = charts.filter(function (c) {
      if (c.canvas && c.canvas.id === id) {
        try { c.destroy(); } catch (e) {}
        return false;
      }
      return true;
    });
    var chart = new window.Chart(canvas, config);
    charts.push(chart);
    return chart;
  }

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // "2026-12-04" -> "Dec 4", or "Dec 4, 2025" outside this year when withYear is set.
  function fmtDay(value, withYear) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
    if (!m || !MONTHS[Number(m[2]) - 1]) return String(value || "");
    var text = MONTHS[Number(m[2]) - 1] + " " + Number(m[3]);
    var now = window.GuidnicPortal && window.GuidnicPortal.todayET ? window.GuidnicPortal.todayET().slice(0, 4) : "";
    return withYear && m[1] !== now ? text + ", " + m[1] : text;
  }

  function dayLabels(dates) {
    return (dates || []).map(function (d) { return fmtDay(d); });
  }

  function countryName(code) {
    if (!/^[A-Za-z]{2}$/.test(String(code || ""))) return String(code || "");
    try { return new Intl.DisplayNames(["en"], { type: "region" }).of(String(code).toUpperCase()) || code; } catch (e) { return code; }
  }

  function chartNumber(fmt, v, axis) {
    var n = Number(v);
    if (fmt === "money" && axis && n === 0) return "$0";
    if (fmt === "money") return "$" + n.toLocaleString("en-US", { minimumFractionDigits: axis && Math.abs(n) >= 10 ? 0 : 2, maximumFractionDigits: 2 });
    if (fmt === "pct") return n.toLocaleString("en-US", { maximumFractionDigits: 1 }) + "%";
    return n.toLocaleString("en-US");
  }

  // opts.fmt: "count" (default), "money" or "pct". Every chart starts at zero so small moves stay small.
  function lineOrBar(id, labels, datasets, opts) {
    opts = opts || {};
    var type = opts.type || "line";
    var fmt = opts.fmt || "count";
    datasets.forEach(function (ds) {
      ds.spanGaps = false;
      if (ds.tension == null) ds.tension = 0.3;
      if (type !== "bar") {
        ds.cubicInterpolationMode = "monotone";
        ds.pointRadius = labels.length > 45 ? 0 : 2.5;
      }
      if (type === "bar") { ds.fill = false; ds.tension = 0; }
    });
    return mountChart(id, {
      type: type,
      data: { labels: labels, datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: quiet ? false : undefined,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: datasets.length > 1, position: "bottom", labels: { boxWidth: 12, font: { size: 12 } } },
          tooltip: { callbacks: { label: function (item) { return " " + item.dataset.label + ": " + chartNumber(fmt, item.parsed.y); } } }
        },
        scales: {
          x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, autoSkipPadding: 16 } },
          y: {
            beginAtZero: true,
            suggestedMax: fmt === "pct" ? 100 : undefined,
            ticks: { precision: fmt === "count" ? 0 : undefined, maxTicksLimit: 6, callback: function (v) { return chartNumber(fmt, v, true); } }
          }
        }
      }
    });
  }

  function readFilters() {
    var q = new URLSearchParams(window.location.search);
    var range = q.get("range") || "30";
    if (["7", "30", "90", "custom"].indexOf(range) === -1) range = "30";
    return {
      range: range,
      from: q.get("from") || "",
      to: q.get("to") || "",
      app: q.get("app") || "all",
      compare: q.get("compare") === "off" ? "off" : "prev"
    };
  }

  function safeSearch() {
    var src = new URLSearchParams(window.location.search);
    var q = new URLSearchParams();
    ["range", "from", "to", "app", "compare"].forEach(function (key) {
      var value = src.get(key);
      if (value == null || value === "") return;
      q.set(key, String(value).slice(0, 40));
    });
    var text = q.toString();
    return text ? "?" + text : "";
  }

  // The filters to carry to another page, so picking 7 days on one page keeps 7 days on the next.
  function filterQuery(f, dropApp) {
    var q = new URLSearchParams();
    q.set("range", f.range);
    if (f.range === "custom" && f.from) q.set("from", f.from);
    if (f.range === "custom" && f.to) q.set("to", f.to);
    if (!dropApp && f.app && f.app !== "all") q.set("app", f.app);
    if (f.compare === "off") q.set("compare", "off");
    if (window.GuidnicPortal && window.GuidnicPortal.localFixture) q.set("fixture", "1");
    return q;
  }

  // An app's own page, keeping the dates and comparison in use.
  function appHref(slug, f) {
    var q = filterQuery(f, true);
    q.set("app", slug);
    return "/portal/app.html?" + q.toString();
  }

  function updateNavLinks(f, page) {
    var text = "?" + filterQuery(f, page === "app").toString();
    document.querySelectorAll(".portal-header a[data-nav]").forEach(function (a) {
      a.setAttribute("href", a.getAttribute("data-nav") + text);
    });
  }

  function writeFilters(f) {
    var q = filterQuery(f);
    var old = new URLSearchParams(window.location.search);
    ["tab", "view"].forEach(function (key) { if (old.get(key)) q.set(key, old.get(key)); });
    var next = window.location.pathname + "?" + q.toString() + (window.location.hash || "");
    window.history.replaceState(null, "", next);
  }

  function analyticsOpts(f) {
    if (f.range === "custom" && f.from && f.to) return { start: f.from, end: f.to, compare: f.compare !== "off" };
    return { days: Number(f.range) || 30, compare: f.compare !== "off" };
  }

  function filterRows(rows, app) {
    if (!app || app === "all") return rows || [];
    return (rows || []).filter(function (r) { return r.app_slug === app; });
  }

  function fmtWhen(iso) {
    if (!iso) return "No timestamp";
    try {
      return new Date(iso).toLocaleString("en-US", {
        timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short"
      });
    } catch (e) { return String(iso); }
  }

  function sourceChips(health) {
    var sources = ((health && health.sources) || []).filter(function (s) { return !s.optional; });
    if (!sources.length) return "";
    return '<div class="source-chips" aria-label="Data freshness">' + sources.map(function (s) {
      var sample = s.error === "Sample data";
      var cls = sample ? "chip-note" : s.waiting ? "chip-warn" : (!s.ok ? "chip-bad" : s.stale ? "chip-warn" : "chip-ok");
      var mark = sample ? "Sample" : s.waiting ? "Awaiting approval" : (!s.ok ? "Not connected" : s.stale ? "Out of date" : "Up to date");
      var title = s.error ? s.error : (s.at ? ("Updated " + fmtWhen(s.at)) : mark);
      return '<span class="source-chip ' + cls + '" title="' + esc(title) + '">' + esc(s.label) + " · " + mark + "</span>";
    }).join("") + '<span class="source-chip chip-note">Dates in Eastern time</span></div>';
  }

  // One line that says what the percent changes compare.
  function fairNote(data, filters, page) {
    if (filters.compare === "off" || (FILTERS[page] || []).indexOf("compare") === -1) return "";
    // The video channels load their own numbers.
    if (!data) return "Percent changes count finished days only, against the same number of days before.";
    if (data.window.end <= data.salesEnd) return "";
    var sales = fmtDay(data.salesEnd), other = fmtDay(data.otherEnd);
    if (page === "website" || page === "social" || sales === other) return "Percent changes count finished days only, through " + other + ", against the same number of days before.";
    return "Percent changes count finished days only: sales and app ads through " + sales + ", everything else through " + other + ".";
  }

  function errorBanner(items) {
    var rows = (items || []).filter(Boolean);
    if (!rows.length) return "";
    return '<div class="error-banner" role="alert">' + rows.map(function (item) {
      var text = typeof item === "string" ? item : (item.source ? item.source + ": " + item.message : item.message);
      return "<p>" + esc(text) + "</p>";
    }).join("") + "</div>";
  }

  function sortableTable(headers, records, opts) {
    opts = opts || {};
    var id = opts.id || ("tbl-" + Math.random().toString(36).slice(2, 7));
    var html = '<div class="table-scroll"><table class="p-table sticky-first" id="' + id + '"><thead><tr>' +
      headers.map(function (h, i) {
        return '<th data-col="' + i + '"' + (h.num ? ' class="num"' : "") + ">" + esc(h.label) + "</th>";
      }).join("") +
      "</tr></thead><tbody>" +
      records.map(function (rec) {
        return "<tr" + (rec.href ? ' data-href="' + esc(rec.href) + '"' : "") + ">" + rec.cells.join("") + "</tr>";
      }).join("") +
      "</tbody></table></div>";
    return html;
  }

  function bindTable(root, headers, records) {
    var table = root.querySelector("table.p-table");
    if (!table) return;
    var body = table.querySelector("tbody");
    table.querySelectorAll("th").forEach(function (th) {
      th.addEventListener("click", function () {
        var col = Number(th.getAttribute("data-col"));
        var was = th.getAttribute("data-dir");
        var dir = was ? (was === "asc" ? "desc" : "asc") : (th.classList.contains("num") ? "desc" : "asc");
        table.querySelectorAll("th").forEach(function (other) { other.removeAttribute("data-dir"); });
        th.setAttribute("data-dir", dir);
        var rows = Array.prototype.slice.call(body.querySelectorAll("tr"));
        rows.sort(function (a, b) {
          var av = (a.children[col] && a.children[col].getAttribute("data-sort")) || (a.children[col] ? a.children[col].textContent : "");
          var bv = (b.children[col] && b.children[col].getAttribute("data-sort")) || (b.children[col] ? b.children[col].textContent : "");
          var ae = av === "" || av === "—", be = bv === "" || bv === "—";
          if (ae || be) return ae && be ? 0 : ae ? 1 : -1;
          var an = Number(String(av).replace(/[$,%]/g, ""));
          var bn = Number(String(bv).replace(/[$,%]/g, ""));
          var cmp = (!isNaN(an) && !isNaN(bn) && String(av) !== "" && String(bv) !== "") ? an - bn : String(av).localeCompare(String(bv));
          return dir === "asc" ? cmp : -cmp;
        });
        rows.forEach(function (r) { body.appendChild(r); });
      });
    });
    body.addEventListener("click", function (e) {
      var tr = e.target.closest ? e.target.closest("tr[data-href]") : null;
      if (!tr || e.target.closest("a,button")) return;
      window.location.href = tr.getAttribute("data-href");
    });
  }

  function appCell(ctx, app, href) {
    return '<td data-sort="' + esc(app.name) + '"><a class="app-cell" href="' + esc(href) + '"><img src="' + esc(app.icon) + '" alt="" onerror="this.src=\'/assets/logo.svg\'"><span>' + esc(app.name) + '</span><span class="row-go" aria-hidden="true">›</span></a></td>';
  }

  function csvFrom(filename, headers, rows) {
    window.GuidnicPortal.downloadCSV(filename, headers, rows);
  }

  var NAV = [
    { id: "home", label: "Home", href: "/portal/home.html" },
    { id: "revenue", label: "Revenue", href: "/portal/revenue.html" },
    { id: "apps", label: "Apps", href: "/portal/apps.html" },
    { id: "social", label: "Guidnic", href: "/portal/social.html" },
    { id: "website", label: "Website", href: "/portal/website.html" },
    { id: "mtw", label: "Made That Way", href: "/portal/made-that-way.html", execOnly: true },
    { id: "tla", label: "They Loved Anyway", href: "/portal/they-loved-anyway.html", execOnly: true },
    { id: "reports", label: "Reports", href: "/portal/reports.html" },
    { id: "settings", label: "Settings", href: "/portal/settings.html" }
  ];

  function navLinks(user, page) {
    return NAV.filter(function (item) {
      return !item.execOnly || window.GuidnicPortal.isExec(user);
    }).map(function (item) {
      var active = page === item.id || (page === "app" && item.id === "apps");
      return '<a class="' + (active ? "active" : "") + '"' + (active ? ' aria-current="page"' : "") + ' data-nav="' + item.href + '" href="' + item.href + '">' + item.label + "</a>";
    }).join("");
  }

  function headerHtml(user, page) {
    var P = window.GuidnicPortal;
    var role = (P.config.ROLES && P.config.ROLES[user.role]) || { label: user.role, color: "#f2a51f" };
    var name = user.full_name || user.email || "Signed in";
    return '<header class="portal-header"><div class="portal-header-inner">' +
      '<a class="brand" data-nav="/portal/home.html" href="/portal/home.html"><img class="brand-logo" src="/assets/logo.svg" alt="" width="30" height="30">Guidnic Portal</a>' +
      '<nav class="portal-nav" aria-label="Portal">' +
      navLinks(user, page) +
      "</nav>" +
      '<div class="portal-header-tools">' +
      '<a class="p-btn p-btn-dark-ghost p-btn-sm" href="/">View site</a>' +
      '<span class="nav-user-pill"><span class="nav-role-dot" style="background:' + esc(role.color) + '"></span><span>' + esc(name.split(" ")[0] || role.label) + "</span>" +
      '<button type="button" class="nav-signout-btn" id="portalSignOut">Sign out</button></span>' +
      "</div></div></header>";
  }

  // Only the filters that change something on that page.
  var FILTERS = {
    home: ["range", "compare", "app"],
    revenue: ["range", "compare", "app"],
    website: ["range", "compare", "app"],
    app: ["range", "compare"],
    social: ["range", "compare"],
    mtw: ["range", "compare"],
    tla: ["range", "compare"],
    apps: ["range"],
    reports: ["app"]
  };

  function filterBar(filters, apps, page) {
    var P = window.GuidnicPortal;
    var today = P.todayET ? P.todayET() : "";
    var show = FILTERS[page] || [];
    if (page === "app") {
      var tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "reports") return "";
      if (tab === "retention" || tab === "game") show = ["range"];
    }
    if (!show.length) return "";
    function has(name) { return show.indexOf(name) !== -1; }
    return '<div class="portal-filterbar' + (has("range") && (has("compare") || has("app")) ? " has-more" : "") + '"><div class="portal-wrap"><div class="filterbar-inner">' +
      (!has("range") ? "" : '<div class="seg-control" id="rangeControl" role="group" aria-label="Date range">' +
      ["7", "30", "90"].map(function (n) {
        return '<button type="button" data-range="' + n + '"' + (filters.range === n ? ' class="active"' : "") + ">" + n + "D</button>";
      }).join("") +
      '<button type="button" data-range="custom"' + (filters.range === "custom" ? ' class="active"' : "") + ">Custom</button>" +
      "</div>" +
      '<div class="custom-range"' + (filters.range === "custom" ? "" : ' hidden') + ">" +
      '<input class="p-input" id="filterFrom" type="date" value="' + esc(filters.from) + '" aria-label="From">' +
      '<input class="p-input" id="filterTo" type="date" value="' + esc(filters.to || today) + '" aria-label="To">' +
      "</div>") +
      (!has("compare") ? "" : '<label class="filter-label"><span>Compare</span> <select class="p-select" id="filterCompare" aria-label="Compare with">' +
      '<option value="prev"' + (filters.compare !== "off" ? " selected" : "") + ">vs previous period</option>" +
      '<option value="off"' + (filters.compare === "off" ? " selected" : "") + ">No comparison</option></select></label>") +
      (!has("app") ? "" : ('<label class="filter-label"><span>App</span> <select class="p-select" id="filterApp" aria-label="App">' +
      '<option value="all"' + (filters.app === "all" ? " selected" : "") + ">All apps</option>" +
      (apps || []).map(function (a) {
        return '<option value="' + esc(a.slug) + '"' + (filters.app === a.slug ? " selected" : "") + ">" + esc(a.name) + "</option>";
      }).join("") +
      "</select></label>")) +
      "</div></div></div>";
  }

  function boot(opts) {
    var P = window.GuidnicPortal;
    var M = window.GuidnicMetrics;
    var mount = document.getElementById("portalMount");
    if (!P || !mount) return;

    function fail(message) {
      mount.innerHTML = '<div class="portal-wrap" style="padding:40px 0">' + errorBanner([message]) + "</div>";
    }

    if (window.__supabaseFailed) {
      fail("This page could not connect to the database. Refresh to try again.");
      return;
    }

    P.getCurrentUser().then(function (user) {
      if (!user) {
        var back = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.replace("/portal/login.html?next=" + back);
        return;
      }
      return P.ensureCatalog().then(function () {
        var filters = readFilters();
        var apps = P.getAuthorizedApps(user);
        if (opts.page === "app") {
          filters.app = new URLSearchParams(window.location.search).get("app") || new URLSearchParams(window.location.search).get("slug") || filters.app;
        }
        if (filters.app !== "all" && !apps.some(function (a) { return a.slug === filters.app; }) && opts.page !== "app") {
          filters.app = "all";
        }
        mount.innerHTML = headerHtml(user, opts.page) +
          filterBar(filters, apps, opts.page) +
          '<div class="portal-wrap" id="bannerSlot"></div>' +
          '<main class="portal-main"><div class="portal-wrap" id="pageRoot">Loading…</div></main>' +
          '<footer class="site-footer"><div class="wrap"><span>© ' + new Date().getFullYear() + " Guidnic LLC</span>" +
          '<span><a href="/">Guidnic Home</a><a href="/portal/home.html">Portal</a></span></div></footer>';

        updateNavLinks(filters, opts.page);
        // On a phone the menu is one row that slides, so bring the open page into view.
        var nav = document.querySelector(".portal-nav"), here = nav && nav.querySelector("a.active");
        if (here) nav.scrollLeft = here.offsetLeft - nav.offsetLeft - (nav.clientWidth - here.offsetWidth) / 2;
        // Links inside the page keep the filters too.
        mount.addEventListener("click", function (e) {
          var a = e.target.closest ? e.target.closest('a[href^="/portal/"]') : null;
          if (!a) return;
          var url = new URL(a.href);
          if (url.pathname === "/portal/login.html" || url.searchParams.has("range")) return;
          filterQuery(filters, opts.page === "app").forEach(function (value, key) { if (!url.searchParams.has(key)) url.searchParams.set(key, value); });
          a.setAttribute("href", url.pathname + url.search + url.hash);
        }, true);
        document.getElementById("portalSignOut").addEventListener("click", function () {
          P.signOut().then(function () { window.location.href = "/portal/login.html"; });
        });

        function currentFilters() {
          return filters;
        }

        function applyFilters(next) {
          filters = next;
          writeFilters(filters);
          updateNavLinks(filters, opts.page);
          document.querySelectorAll("#rangeControl button").forEach(function (b) {
            b.classList.toggle("active", b.getAttribute("data-range") === filters.range);
          });
          var custom = document.querySelector(".custom-range");
          if (custom) custom.hidden = filters.range !== "custom";
          draw("filter");
        }

        if (opts.page !== "settings") {
          var rangeEl = document.getElementById("rangeControl");
          if (rangeEl) rangeEl.addEventListener("click", function (e) {
            var btn = e.target.closest("button[data-range]");
            if (!btn) return;
            filters.range = btn.getAttribute("data-range");
            if (filters.range === "custom" && !filters.to && P.todayET) filters.to = P.todayET();
            if (filters.range === "custom" && !filters.from && P.todayET && P.dateWindow) {
              filters.from = P.dateWindow(30).start;
            }
            applyFilters(filters);
          });
          var appSel = document.getElementById("filterApp");
          if (appSel) {
            appSel.addEventListener("change", function () {
              filters.app = appSel.value;
              applyFilters(filters);
            });
          }
          var compareEl = document.getElementById("filterCompare");
          if (compareEl) compareEl.addEventListener("change", function (e) {
            filters.compare = e.target.value;
            applyFilters(filters);
          });
          var fromEl = document.getElementById("filterFrom");
          var toEl = document.getElementById("filterTo");
          function customChanged() {
            filters.range = "custom";
            filters.from = fromEl.value;
            filters.to = toEl.value;
            if (filters.from && filters.to) applyFilters(filters);
          }
          if (fromEl) fromEl.addEventListener("change", customChanged);
          if (toEl) toEl.addEventListener("change", customChanged);
        }

        var REFRESH = 5 * 60e3, lastDrawn = 0, drawing = 0, dirty = false;
        document.getElementById("pageRoot").addEventListener("input", function (e) { if (e.target.closest("form")) dirty = true; });

        // A refresh never interrupts someone who is typing, picking, selecting text or waiting for a sync.
        function busy() {
          var root = document.getElementById("pageRoot"), at = document.activeElement;
          var picked = window.getSelection && String(window.getSelection());
          return dirty || !!picked || !!document.querySelector(".modal-backdrop") ||
            !!(at && /^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName) && root.contains(at)) ||
            Array.prototype.some.call(root.querySelectorAll("button:disabled"), function (b) { return /^Syncing/.test(b.textContent); });
        }

        function liveNote(text, bad) {
          var el = document.getElementById("liveNote");
          if (!el) return;
          el.textContent = text || "Checked " + new Date().toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }) + " · checks again every 5 minutes";
          el.classList.toggle("bad", !!bad);
        }

        function refresh() {
          if (document.hidden || drawing || busy()) return;
          P.getCurrentUser().then(function (now) {
            if (!now) { liveNote("Could not get new numbers. Reload the page to sign in again.", true); return; }
            if (P.clearHistory) P.clearHistory();
            draw("refresh");
          }).catch(function () { liveNote("Could not get new numbers. Still trying.", true); });
        }
        if (opts.page !== "settings" && opts.page !== "reports") {
          setInterval(function () { if (lastDrawn && Date.now() - lastDrawn >= REFRESH) refresh(); }, 30e3);
          document.addEventListener("visibilitychange", function () { if (!document.hidden && lastDrawn && Date.now() - lastDrawn > 60e3) refresh(); });
        }

        // Which heading each table is sorted by, so a redraw can sort it the same way again.
        function sorts(root) {
          return Array.prototype.map.call(root.querySelectorAll("table.p-table"), function (t) {
            var th = t.querySelector("th[data-dir]"), first = t.querySelector("thead");
            return { head: first ? first.textContent.replace(/[▲▼]/g, "") : "", col: th ? th.getAttribute("data-col") : null, dir: th ? th.getAttribute("data-dir") : null };
          });
        }
        function sortAgain(root, old) {
          root.querySelectorAll("table.p-table").forEach(function (t) {
            var head = t.querySelector("thead"), was = old.filter(function (o) { return o.col !== null && head && o.head === head.textContent; })[0];
            var th = was && t.querySelector('th[data-col="' + was.col + '"]');
            for (var i = 0; th && i < 2 && th.getAttribute("data-dir") !== was.dir; i++) th.click();
          });
        }

        // The old numbers stay on screen until the new ones are ready, so the page never jumps back to the top.
        function draw(why) {
          var root = document.getElementById("pageRoot"), silent = why === "refresh", turn = ++draw.turn, first = !lastDrawn;
          drawing = turn;
          if (first) root.innerHTML = "Loading…";
          else if (!silent) root.classList.add("is-loading");
          var banner = document.getElementById("bannerSlot");
          var notices = [];
          if (chartFailed() && opts.charts !== false) notices.push("Charts failed to load. Refresh the page. If it continues, /assets/vendor/chart.umd.min.js did not load.");
          if (P.catalogError && P.catalogError()) notices.push("App catalog: " + P.catalogError());
          var jobs = [];
          var wantAnalytics = opts.analytics !== false && opts.page !== "settings" && opts.page !== "reports";
          jobs.push(wantAnalytics ? P.fetchAnalytics(user, analyticsOpts(filters)) : Promise.resolve(null));
          jobs.push(opts.hideHealth ? Promise.resolve(null) : P.fetchSyncHealth(user).catch(function () { return null; }));
          jobs.push(M && M.loadAppleRatings ? M.loadAppleRatings() : Promise.resolve(null));
          Promise.all(jobs).then(function (pair) {
            if (turn !== draw.turn) return;
            drawing = 0;
            var data = pair[0];
            var health = pair[1];
            if (silent && busy()) return;
            if (silent && data && data.errors && data.errors.length) {
              lastDrawn = Date.now() - REFRESH + 60e3;
              liveNote("Could not get new numbers. Trying again in a minute.", true);
              return;
            }
            var order = sorts(root), top = window.scrollY;
            root.style.minHeight = first ? "" : root.offsetHeight + "px";
            destroyCharts();
            if (data && data.errors) notices = notices.concat(data.errors);
            banner.innerHTML = (P.localFixture ? '<div class="mode-ribbon"><div class="portal-wrap">Local sample data for layout checks. These numbers are not live measurements.</div></div>' : "") + errorBanner(notices) + (health && !health.fixture ? sourceChips(health) : "") +
              '<p class="live-line"><span id="liveNote"></span>' + (fairNote(data, filters, opts.page) ? "<span>" + esc(fairNote(data, filters, opts.page)) + "</span>" : "") + "</p>";
            liveNote();
            var ctx = {
              quiet: silent,
              chartNumber: chartNumber,
              user: user,
              P: P,
              M: M,
              root: root,
              filters: currentFilters(),
              apps: P.getAuthorizedApps(user),
              catalog: P.getCatalog ? P.getCatalog(user) : P.getAuthorizedApps(user),
              data: data,
              health: health,
              esc: esc,
              empty: empty,
              awaiting: awaiting,
              kpi: kpi,
              card: card,
              chartBox: chartBox,
              fmtDay: fmtDay,
              dayLabels: dayLabels,
              countryName: countryName,
              appHref: function (slug) { return appHref(slug, filters); },
              link: function (path, hash) { return path + "?" + filterQuery(filters, opts.page === "app").toString() + (hash || ""); },
              mountChart: mountChart,
              lineOrBar: lineOrBar,
              statusPill: statusPill,
              deltaHtml: function (pct) { return filters.compare === "off" ? "" : deltaHtml(pct); },
              spark: spark,
              fmtWhen: fmtWhen,
              sortableTable: sortableTable,
              bindTable: bindTable,
              csvFrom: csvFrom,
              filterRows: filterRows,
              reload: function () { if (P.clearHistory) P.clearHistory(); draw("reload"); },
              V: V
            };
            quiet = silent;
            try { opts.render(ctx); } finally { quiet = false; }
            root.classList.remove("is-loading");
            lastDrawn = Date.now();
            dirty = false;
            sortAgain(root, order);
            if (!first) window.scrollTo({ top: top, behavior: "instant" });
            // Parts that load on their own fill in after this, so the page keeps its height until they have.
            setTimeout(function () { if (turn === draw.turn) root.style.minHeight = ""; }, 3000);
          }).catch(function (err) {
            if (turn !== draw.turn) return;
            drawing = 0;
            root.classList.remove("is-loading");
            if (silent) { liveNote("Could not get new numbers. Still trying.", true); return; }
            lastDrawn = lastDrawn || Date.now();
            banner.innerHTML = errorBanner(notices.concat([err.message || "Could not load this page."]));
            root.innerHTML = awaiting("connect");
          });
        }

        draw.turn = 0;

        if (opts.page === "settings" || opts.page === "reports") {
          var banner = document.getElementById("bannerSlot");
          var notices = [];
          if (P.catalogError && P.catalogError()) notices.push("App catalog: " + P.catalogError());
          var healthJob = P.fetchSyncHealth(user).catch(function () { return null; });
          healthJob.then(function (health) {
            banner.innerHTML = (P.localFixture ? '<div class="mode-ribbon"><div class="portal-wrap">Local sample data for layout checks. These numbers are not live measurements.</div></div>' : "") + errorBanner(notices) + (health && !health.fixture ? sourceChips(health) : "");
            opts.render({
              user: user, P: P, M: M, root: document.getElementById("pageRoot"),
              filters: currentFilters(), apps: P.getAuthorizedApps(user),
              catalog: P.getCatalog ? P.getCatalog(user) : P.getAuthorizedApps(user),
              data: null, health: health,
              esc: esc, empty: empty, awaiting: awaiting, kpi: kpi, card: card, chartBox: chartBox, fmtDay: fmtDay, dayLabels: dayLabels, countryName: countryName,
              appHref: function (slug) { return appHref(slug, filters); },
              link: function (path, hash) { return path + "?" + filterQuery(filters).toString() + (hash || ""); },
              mountChart: mountChart, lineOrBar: lineOrBar, statusPill: statusPill, deltaHtml: function (pct) { return filters.compare === "off" ? "" : deltaHtml(pct); },
              spark: spark, fmtWhen: fmtWhen, sortableTable: sortableTable, bindTable: bindTable,
              csvFrom: csvFrom, filterRows: filterRows, reload: draw, V: V
            });
          });
          return;
        }
        draw();
      });
    }).catch(function (err) {
      fail(err.message || "Could not start the portal.");
    });
  }

  window.GuidnicPortalUI = {
    boot: boot,
    safeSearch: safeSearch,
    fmtDay: fmtDay,
    appCell: appCell,
    esc: esc,
    empty: empty,
    awaiting: awaiting,
    version: V
  };
})();
