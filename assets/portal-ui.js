/* Portal shell: header, filters, empty states, charts, tables. */
(function () {
  var charts = [];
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
    if (kind === "apple") return empty("Awaiting Apple data", "Apple App Analytics has not delivered this measure yet. A zero here would be the column default, not a player count.", "/portal/settings.html#sync");
    if (kind === "connect") return empty("Not connected", "This source has no measurements yet.", "/portal/settings.html#sync");
    return empty("Awaiting data", "Nothing has been measured for this card in the selected range.", "/portal/settings.html#sync");
  }

  function statusPill(status) {
    var s = status || "Unknown";
    var cls = /reject/i.test(s) ? "pill-conf" : /live/i.test(s) ? "pill-live" : /review|pending/i.test(s) ? "pill-review" : /soon|prep/i.test(s) ? "pill-soon" : "pill-dev";
    return '<span class="pill ' + cls + '">' + esc(s) + "</span>";
  }

  function deltaHtml(pct) {
    if (pct == null || !isFinite(pct)) return '<span class="delta-none">No prior period</span>';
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
      return '<div class="chart-missing">Charts failed to load. The numbers on this page are still from the database. Refresh, and if it continues the Chart.js file at /assets/vendor/chart.umd.min.js did not load.</div>';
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

  function lineOrBar(id, labels, datasets, opts) {
    opts = opts || {};
    var type = opts.type || "line";
    datasets.forEach(function (ds) {
      ds.spanGaps = false;
      if (ds.tension == null) ds.tension = 0.3;
      if (type === "bar") { ds.fill = false; ds.tension = 0; }
    });
    return mountChart(id, {
      type: type,
      data: { labels: labels, datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: {
          y: {
            ticks: { callback: opts.tick || function (v) { return v; } }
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

  function writeFilters(f) {
    var q = new URLSearchParams();
    q.set("range", f.range);
    if (f.range === "custom" && f.from) q.set("from", f.from);
    if (f.range === "custom" && f.to) q.set("to", f.to);
    if (f.app && f.app !== "all") q.set("app", f.app);
    if (f.compare === "off") q.set("compare", "off");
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
      var mark = sample ? "Sample" : s.waiting ? "Awaiting approval" : (!s.ok ? "Not connected" : s.stale ? "Stale" : "Fresh");
      var title = s.error ? s.error : (s.at ? ("Updated " + fmtWhen(s.at)) : mark);
      return '<span class="source-chip ' + cls + '" title="' + esc(title) + '">' + esc(s.label) + " · " + mark + "</span>";
    }).join("") + '<span class="source-chip chip-note">Dates in Eastern time</span></div>';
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
        var dir = th.getAttribute("data-dir") === "asc" ? "desc" : "asc";
        table.querySelectorAll("th").forEach(function (other) { other.removeAttribute("data-dir"); });
        th.setAttribute("data-dir", dir);
        var rows = Array.prototype.slice.call(body.querySelectorAll("tr"));
        rows.sort(function (a, b) {
          var av = (a.children[col] && a.children[col].getAttribute("data-sort")) || (a.children[col] ? a.children[col].textContent : "");
          var bv = (b.children[col] && b.children[col].getAttribute("data-sort")) || (b.children[col] ? b.children[col].textContent : "");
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

  function csvFrom(filename, headers, rows) {
    window.GuidnicPortal.downloadCSV(filename, headers, rows);
  }

  var NAV = [
    { id: "home", label: "Home", href: "/portal/home.html" },
    { id: "revenue", label: "Revenue", href: "/portal/revenue.html" },
    { id: "apps", label: "Apps", href: "/portal/apps.html" },
    { id: "social", label: "Social", href: "/portal/social.html" },
    { id: "marketing", label: "Marketing", href: "/portal/marketing.html" },
    { id: "mtw", label: "Made That Way", href: "/portal/made-that-way.html", execOnly: true },
    { id: "reports", label: "Reports", href: "/portal/reports.html" },
    { id: "settings", label: "Settings", href: "/portal/settings.html" }
  ];

  function navLinks(user, page) {
    return NAV.filter(function (item) {
      return !item.execOnly || window.GuidnicPortal.isExec(user);
    }).map(function (item) {
      var active = page === item.id || (page === "app" && item.id === "apps");
      return '<a class="' + (active ? "active" : "") + '" href="' + item.href + '">' + item.label + "</a>";
    }).join("");
  }

  function headerHtml(user, page) {
    var P = window.GuidnicPortal;
    var role = (P.config.ROLES && P.config.ROLES[user.role]) || { label: user.role, color: "#f2a51f" };
    var name = user.full_name || user.email || "Signed in";
    return '<header class="portal-header"><div class="portal-header-inner">' +
      '<a class="brand" href="/portal/home.html"><img class="brand-logo" src="/assets/logo.svg" alt="" width="30" height="30">Guidnic Portal</a>' +
      '<nav class="portal-nav" aria-label="Portal">' +
      navLinks(user, page) +
      "</nav>" +
      '<div class="portal-header-tools">' +
      '<a class="p-btn p-btn-dark-ghost p-btn-sm" href="/">View site</a>' +
      '<span class="nav-user-pill"><span class="nav-role-dot" style="background:' + esc(role.color) + '"></span><span>' + esc(name.split(" ")[0] || role.label) + "</span>" +
      '<button type="button" class="nav-signout-btn" id="portalSignOut">Sign out</button></span>' +
      "</div></div></header>";
  }

  function filterBar(filters, apps, hideApp) {
    var P = window.GuidnicPortal;
    var today = P.todayET ? P.todayET() : "";
    return '<div class="portal-filterbar"><div class="portal-wrap filterbar-inner">' +
      '<div class="seg-control" id="rangeControl" role="group" aria-label="Date range">' +
      ["7", "30", "90"].map(function (n) {
        return '<button type="button" data-range="' + n + '"' + (filters.range === n ? ' class="active"' : "") + ">" + n + "D</button>";
      }).join("") +
      '<button type="button" data-range="custom"' + (filters.range === "custom" ? ' class="active"' : "") + ">Custom</button>" +
      "</div>" +
      '<div class="custom-range"' + (filters.range === "custom" ? "" : ' hidden') + ">" +
      '<input class="p-input" id="filterFrom" type="date" value="' + esc(filters.from) + '" aria-label="From">' +
      '<input class="p-input" id="filterTo" type="date" value="' + esc(filters.to || today) + '" aria-label="To">' +
      "</div>" +
      '<label class="filter-label">Compare <select class="p-select" id="filterCompare">' +
      '<option value="prev"' + (filters.compare !== "off" ? " selected" : "") + ">Previous period</option>" +
      '<option value="off"' + (filters.compare === "off" ? " selected" : "") + ">Off</option></select></label>" +
      (hideApp ? "" : ('<label class="filter-label">App <select class="p-select" id="filterApp">' +
      '<option value="all"' + (filters.app === "all" ? " selected" : "") + ">All apps</option>" +
      (apps || []).map(function (a) {
        return '<option value="' + esc(a.slug) + '"' + (filters.app === a.slug ? " selected" : "") + ">" + esc(a.name) + "</option>";
      }).join("") +
      "</select></label>")) +
      "</div></div>";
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
      fail("The database client failed to load, so this page cannot read Supabase.");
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
          (opts.page === "settings" ? "" : filterBar(filters, apps, opts.page === "social" || opts.page === "mtw")) +
          '<div class="portal-wrap" id="bannerSlot"></div>' +
          '<main class="portal-main"><div class="portal-wrap" id="pageRoot">Loading…</div></main>' +
          '<footer class="site-footer"><div class="wrap"><span>© ' + new Date().getFullYear() + " Guidnic LLC</span>" +
          '<span><a href="/">Guidnic Home</a><a href="/portal/home.html">Portal</a></span></div></footer>';

        document.getElementById("portalSignOut").addEventListener("click", function () {
          P.signOut().then(function () { window.location.href = "/portal/login.html"; });
        });

        function currentFilters() {
          return filters;
        }

        function applyFilters(next) {
          filters = next;
          writeFilters(filters);
          document.querySelectorAll("#rangeControl button").forEach(function (b) {
            b.classList.toggle("active", b.getAttribute("data-range") === filters.range);
          });
          var custom = document.querySelector(".custom-range");
          if (custom) custom.hidden = filters.range !== "custom";
          destroyCharts();
          draw();
        }

        if (opts.page !== "settings") {
          document.getElementById("rangeControl").addEventListener("click", function (e) {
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
          if (appSel && opts.page !== "app") {
            appSel.addEventListener("change", function () {
              filters.app = appSel.value;
              applyFilters(filters);
            });
          } else if (appSel) {
            appSel.closest("label").style.display = "none";
          }
          document.getElementById("filterCompare").addEventListener("change", function (e) {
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

        function draw() {
          destroyCharts();
          var root = document.getElementById("pageRoot");
          root.innerHTML = "Loading…";
          var banner = document.getElementById("bannerSlot");
          var notices = [];
          if (chartFailed() && opts.charts !== false) notices.push("Charts failed to load. Refresh the page. If it continues, /assets/vendor/chart.umd.min.js did not load.");
          if (P.catalogError && P.catalogError()) notices.push("App catalog: " + P.catalogError());
          var jobs = [];
          var wantAnalytics = opts.analytics !== false && opts.page !== "settings" && opts.page !== "reports";
          jobs.push(wantAnalytics ? P.fetchAnalytics(user, analyticsOpts(filters)) : Promise.resolve(null));
          jobs.push(opts.page === "reports" || opts.hideHealth ? Promise.resolve(null) : P.fetchSyncHealth(user).catch(function () { return null; }));
          jobs.push(M && M.loadAppleRatings ? M.loadAppleRatings() : Promise.resolve(null));
          Promise.all(jobs).then(function (pair) {
            var data = pair[0];
            var health = pair[1];
            if (data && data.errors) notices = notices.concat(data.errors);
            banner.innerHTML = (P.localFixture ? '<div class="mode-ribbon"><div class="portal-wrap">Local sample data for layout checks. These numbers are not live measurements.</div></div>' : "") + errorBanner(notices) + (health && !health.fixture ? sourceChips(health) : "");
            var ctx = {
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
              mountChart: mountChart,
              lineOrBar: lineOrBar,
              statusPill: statusPill,
              deltaHtml: deltaHtml,
              spark: spark,
              fmtWhen: fmtWhen,
              sortableTable: sortableTable,
              bindTable: bindTable,
              csvFrom: csvFrom,
              filterRows: filterRows,
              reload: draw,
              V: V
            };
            opts.render(ctx);
          }).catch(function (err) {
            banner.innerHTML = errorBanner(notices.concat([err.message || "Could not load this page."]));
            root.innerHTML = awaiting("connect");
          });
        }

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
              esc: esc, empty: empty, awaiting: awaiting, kpi: kpi, card: card, chartBox: chartBox,
              mountChart: mountChart, lineOrBar: lineOrBar, statusPill: statusPill, deltaHtml: deltaHtml,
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
    esc: esc,
    empty: empty,
    awaiting: awaiting,
    version: V
  };
})();
