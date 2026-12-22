(function () {
  window.GuidnicPortalUI.boot({
    page: "reports",
    charts: false,
    analytics: false,
    render: function (ctx) {
      var state = { reports: [], archives: [], error: "", archiveError: "", tab: new URLSearchParams(location.search).get("view") === "archives" ? "archives" : "reports" };
      var root = ctx.root;
      function show() {
        root.innerHTML =
          '<div class="lens-tabs" id="reportTabs">' +
          '<button type="button" class="lens-tab' + (state.tab === "reports" ? " active" : "") + '" data-tab="reports">Team reports</button>' +
          '<button type="button" class="lens-tab' + (state.tab === "archives" ? " active" : "") + '" data-tab="archives">Weekly archives</button></div>' +
          '<div id="reportBody"></div>';
        root.querySelector("#reportTabs").addEventListener("click", function (e) {
          var b = e.target.closest("button[data-tab]");
          if (!b) return;
          state.tab = b.getAttribute("data-tab");
          show();
        });
        if (state.tab === "archives") renderArchives();
        else renderReports();
      }

      function renderReports() {
        var body = document.getElementById("reportBody");
        if (state.error) {
          body.innerHTML = ctx.empty("Reports could not load", state.error, null);
          return;
        }
        var app = ctx.filters.app;
        var list = state.reports.filter(function (r) {
          if (app !== "all" && (r.app_slug || "") !== app) return false;
          return ctx.P.canReadReport(ctx.user, r);
        }).slice().sort(function (a, b) {
          if (a.priority === "Action Needed" && b.priority !== "Action Needed") return -1;
          if (b.priority === "Action Needed" && a.priority !== "Action Needed") return 1;
          return String(a.created_at) < String(b.created_at) ? 1 : -1;
        });
        var cards = list.length ? list.map(function (r) {
          var unread = !(r.reads || []).some(function (x) { return x.user_id === ctx.user.id; });
          var name = r.app_slug ? ((ctx.P.appBySlug(r.app_slug) || {}).name || r.app_slug) : "Studio";
          return '<article class="report-card' + (unread ? " unread" : "") + '" data-id="' + ctx.esc(r.id) + '">' +
            '<div class="report-meta"><span class="pill ' + (r.priority === "Action Needed" ? "pill-action" : r.priority === "Confidential" ? "pill-conf" : "pill-fyi") + '">' + ctx.esc(r.priority) + "</span><span>" + ctx.esc(name) + "</span><span>" + ctx.esc(ctx.fmtWhen(r.created_at)) + "</span></div>" +
            "<h3 class=\"report-title\">" + ctx.esc(r.title) + "</h3><p class=\"report-body\">" + ctx.esc(r.body) + "</p>" +
            '<p class="p-card-sub">' + ctx.esc(r.author_name || "") + "</p>" +
            '<form class="comment-form"><input class="p-input" name="comment" placeholder="Reply"><button class="p-btn p-btn-ghost p-btn-sm" type="submit">Reply</button></form></article>';
        }).join("") : ctx.empty("No reports", app === "all" ? "Nobody has written a report yet." : "Nobody has written a report about this app yet.", null);
        body.innerHTML = '<div style="display:flex;justify-content:flex-end;margin-bottom:12px"><button class="p-btn p-btn-amber p-btn-sm" id="composeBtn" type="button">New report</button></div><div class="reports-list">' + cards + "</div>" + composeModal();
        var btn = document.getElementById("composeBtn");
        if (btn) btn.addEventListener("click", function () { document.getElementById("composeModal").classList.add("open"); });
        var close = document.getElementById("closeCompose");
        if (close) close.addEventListener("click", function () { document.getElementById("composeModal").classList.remove("open"); });
        var form = document.getElementById("composeForm");
        if (form) form.addEventListener("submit", function (e) {
          e.preventDefault();
          var codes = Array.prototype.map.call(form.querySelectorAll('input[name="job"]:checked'), function (el) { return el.value; });
          ctx.P.createReport(ctx.user, {
            title: form.title.value,
            body: form.body.value,
            priority: form.priority.value,
            app_slug: form.app.value,
            target_job_codes: codes
          }).then(function () { location.reload(); }).catch(function (err) {
            form.querySelector(".form-msg").textContent = err.message || "Could not publish.";
            form.querySelector(".form-msg").className = "form-msg err";
          });
        });
        body.querySelectorAll(".comment-form").forEach(function (f) {
          f.addEventListener("submit", function (e) {
            e.preventDefault();
            var id = f.closest(".report-card").getAttribute("data-id");
            var text = f.comment.value.trim();
            if (!text) return;
            ctx.P.addReportComment(ctx.user, id, text).then(function () { location.reload(); }).catch(function (err) { alert(err.message || "Could not reply."); });
          });
        });
        list.forEach(function (r) {
          if (!(r.reads || []).some(function (x) { return x.user_id === ctx.user.id; })) ctx.P.markReportRead(ctx.user, r.id);
        });
      }

      function composeModal() {
        var jobs = (ctx.P.config.JOB_CODES || []).map(function (j) {
          return '<label class="check-chip"><input type="checkbox" name="job" value="' + ctx.esc(j.code) + '">' + ctx.esc(j.label) + "</label>";
        }).join("");
        var apps = '<option value="">Studio-wide</option>' + ctx.apps.filter(function (a) { return ctx.P.hasAssignment(ctx.user, a.slug); }).map(function (a) {
          return '<option value="' + ctx.esc(a.slug) + '">' + ctx.esc(a.name) + "</option>";
        }).join("");
        return '<div class="modal-backdrop" id="composeModal"><div class="modal-card"><h2>New report</h2><form id="composeForm">' +
          '<label>Title<input class="p-input" name="title" required></label>' +
          '<div class="form-grid-2"><label>Priority<select class="p-select" name="priority"><option>FYI</option><option>Action Needed</option><option>Confidential</option></select></label>' +
          '<label>App<select class="p-select" name="app">' + apps + "</select></label></div>" +
          '<div class="check-grid">' + jobs + "</div>" +
          '<label>Summary<textarea class="p-textarea" name="body" required></textarea></label>' +
          '<div class="form-msg"></div><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="p-btn p-btn-ghost" id="closeCompose">Cancel</button><button class="p-btn p-btn-primary" type="submit">Publish</button></div></form></div></div>';
      }

      function renderArchives() {
        var body = document.getElementById("reportBody");
        ctx.P.hasArchiveAccess(ctx.user).then(function (ok) {
          if (!ok) {
            body.innerHTML = ctx.empty("Archives are limited", "The CEO has not granted this account archive access.", null);
            return;
          }
          if (state.archiveError) {
            body.innerHTML = ctx.empty("Archives could not load", state.archiveError, null);
            return;
          }
          var kept = state.archives.filter(function (a) { return Number(a.report_count) > 0 && (ctx.filters.app === "all" || a.scope === ctx.filters.app); });
          var weeks = {};
          kept.forEach(function (a) {
            var app = ctx.P.appBySlug(a.scope);
            if (app) a.scope_name = app.name;
            var key = a.week_start || "undated";
            if (!weeks[key]) weeks[key] = [];
            weeks[key].push(a);
          });
          var keys = Object.keys(weeks).sort().reverse();
          var html = '<p class="p-card-sub">Each week\'s reports are filed on Mondays at noon, Eastern time. Weeks without reports are not listed.</p>';
          if (ctx.P.isCEO(ctx.user)) {
            html += '<div class="toolbar-group" style="margin:10px 0"><input class="p-input" id="runWeek" type="date"><button class="p-btn p-btn-amber p-btn-sm" id="runCatalog" type="button">File a week now</button><span id="runMsg"></span></div>';
          }
          if (!keys.length) html += ctx.empty("Nothing filed yet", ctx.filters.app === "all" ? "No week has any reports so far." : "No week has a report about this app.", null);
          keys.forEach(function (week) {
            html += '<h3>Week of ' + ctx.esc(ctx.fmtDay(week, true)) + '</h3><div class="reports-list">' + weeks[week].map(function (a) {
              return '<article class="report-card"><strong>' + ctx.esc(a.scope_name || a.scope) + '</strong><p class="p-card-sub">' + ctx.esc(a.title || "") + " · " + ctx.P.fmtInt(a.report_count) + " reports · Action needed " + ctx.P.fmtInt(a.action_needed_count || 0) + '</p><button class="p-btn p-btn-ghost p-btn-sm open-arc" data-id="' + ctx.esc(a.id) + '" type="button">Open</button></article>';
            }).join("") + "</div>";
          });
          html += '<div id="arcDoc"></div>';
          body.innerHTML = html;
          body.querySelectorAll(".open-arc").forEach(function (b) {
            b.addEventListener("click", function () {
              ctx.P.fetchArchiveDoc(ctx.user, b.getAttribute("data-id")).then(function (doc) {
                var name = (ctx.P.appBySlug(doc.scope) || {}).name || doc.scope_name;
                document.getElementById("arcDoc").innerHTML = '<article class="p-card arc-doc"><h2>' + ctx.esc(name) + "</h2><pre>" + ctx.esc(doc.content_md || "") + "</pre></article>";
              }).catch(function (err) {
                document.getElementById("arcDoc").innerHTML = ctx.empty("Could not open that document", err.message || "Try again.", null);
              });
            });
          });
          var run = document.getElementById("runCatalog");
          if (run) run.addEventListener("click", function () {
            ctx.P.runReportCatalog(ctx.user, document.getElementById("runWeek").value || null).then(function () { location.reload(); }).catch(function (err) {
              document.getElementById("runMsg").textContent = err.message || "Could not file that week.";
            });
          });
        }).catch(function (err) {
          body.innerHTML = ctx.empty("Could not check archive access", err.message || "Try again.", null);
        });
      }

      ctx.P.fetchReports(ctx.user).then(function (rows) {
        state.reports = rows || [];
        return ctx.P.hasArchiveAccess(ctx.user);
      }).then(function (ok) {
        if (!ok) return [];
        return ctx.P.fetchArchives(ctx.user);
      }).then(function (archives) {
        state.archives = archives || [];
        show();
      }).catch(function (err) {
        state.error = err.message || "Could not load reports.";
        state.archiveError = state.error;
        show();
      });
    }
  });
})();
