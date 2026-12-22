(function () {
  window.GuidnicPortalUI.boot({
    page: "settings",
    charts: false,
    analytics: false,
    render: function (ctx) {
      var tab = (location.hash || "#sync").slice(1);
      if (["team", "sync", "audit", "catalog", "webgames", "launchlist"].indexOf(tab) === -1) tab = "sync";
      var tabs = '<div class="lens-tabs">' +
        ["sync", "catalog", "webgames", "launchlist", "team", "audit"].map(function (id) {
          var label = { sync: "Sync health", catalog: "App catalog", webgames: "Web games", launchlist: "Launch list", team: "Team", audit: "Audit log" }[id];
          return '<a class="lens-tab' + (tab === id ? " active" : "") + '" href="#' + id + '">' + label + "</a>";
        }).join("") + "</div><div id=\"settingsBody\"></div>";
      ctx.root.innerHTML = tabs;
      var body = document.getElementById("settingsBody");
      if (tab === "catalog") renderCatalog(ctx, body);
      else if (tab === "team") renderTeam(ctx, body);
      else if (tab === "audit") renderAudit(ctx, body);
      else if (tab === "webgames") renderWebGames(ctx, body);
      else if (tab === "launchlist") renderLaunchList(ctx, body);
      else renderSync(ctx, body);
      window.addEventListener("hashchange", function () { location.reload(); }, { once: true });
    }
  });

  function renderSync(ctx, body) {
    var sources = (ctx.health && ctx.health.sources) || [];
    var rows = sources.map(function (s) {
      var state = s.waiting ? "Awaiting approval" : !s.ok ? "Not connected" : s.stale ? "Out of date" : "Up to date";
      return "<tr><td>" + ctx.esc(s.label) + "</td><td>" + ctx.esc(state) + "</td><td>" + ctx.esc(s.at ? ctx.fmtWhen(s.at) : "—") + "</td><td>" + ctx.esc(s.error || "") + "</td></tr>";
    }).join("");
    var logs = (ctx.health && ctx.health.syncLogs) || [];
    var syncBtn = ctx.P.isCEO(ctx.user)
      ? '<button type="button" class="p-btn p-btn-amber p-btn-sm" id="syncAppsBtn">Sync App Store &amp; AdMob Now</button>'
      : "";
    body.innerHTML = ctx.card("Where the numbers come from", "Marked out of date after 36 hours without an update. YouTube watch time is not connected yet.",
      '<div id="syncAppsMsg" class="form-msg" role="status" aria-live="polite" style="margin:0 0 12px;display:none"></div>' +
      '<div class="table-scroll"><table class="p-table"><thead><tr><th>Source</th><th>State</th><th>Last update (Eastern)</th><th>Note</th></tr></thead><tbody>' +
      (rows || "<tr><td colspan=\"4\">No updates yet.</td></tr>") + "</tbody></table></div>", syncBtn) +
      ctx.card("Sync log", "What each sync brought in. Account changes are on the Audit log tab.",
        logs.length ? auditTable(ctx, logs) : '<p class="p-card-sub">No syncs recorded yet.</p>');

    var btn = document.getElementById("syncAppsBtn");
    if (btn) {
      btn.addEventListener("click", function () {
        var msg = document.getElementById("syncAppsMsg");
        var orig = btn.textContent;
        btn.disabled = true;
        btn.textContent = "Syncing…";
        msg.style.display = "block";
        msg.className = "form-msg";
        msg.textContent = "Pulling the last 14 days from App Store Connect, Apple Analytics, and AdMob…";
        ctx.P.triggerSocialSync(ctx.user, ["appstore", "analytics", "admob"], 14).then(function (res) {
          var parts = [];
          var issues = [];
          ((res && res.results) || []).forEach(function (r) {
            if (!r || typeof r !== "object") return;
            var label = { app_store_connect: "App Store", app_store_analytics: "Apple Analytics", admob: "AdMob" }[r.source] || r.source || "Sync";
            if (r.error) { issues.push(label + ": " + r.error); return; }
            if (r.skipped) { issues.push(label + " skipped: " + r.skipped); return; }
            var detail = r.rows != null ? (ctx.P.fmtInt(r.rows) + " entries") : "ok";
            if (r.asc_apps_not_in_portal && r.asc_apps_not_in_portal.length) {
              issues.push("Not in this portal yet: " + r.asc_apps_not_in_portal.join(", "));
            }
            if (r.unmatched_apps && r.unmatched_apps.length) {
              issues.push("AdMob apps we could not match: " + r.unmatched_apps.join(", "));
            }
            parts.push(label + " (" + detail + ")");
          });
          msg.className = "form-msg " + (!parts.length && issues.length ? "err" : "ok");
          msg.textContent = (parts.length ? "Synced " + parts.join(" · ") + "." : "Sync finished.") +
            (issues.length ? " Notes: " + issues.join(" · ") : "");
          btn.disabled = false;
          btn.textContent = orig;
        }).catch(function (err) {
          msg.className = "form-msg err";
          msg.textContent = (err && err.message) || "Could not sync App Store & AdMob.";
          btn.disabled = false;
          btn.textContent = orig;
        });
      });
    }
  }

  function renderCatalog(ctx, body) {
    if (ctx.P.catalogError && ctx.P.catalogError()) {
      body.innerHTML = ctx.empty("Catalog unavailable", ctx.P.catalogError(), null);
      return;
    }
    var records = (ctx.catalog || ctx.apps).map(function (a) {
      return { cells: [
        "<td>" + ctx.esc(a.name) + "</td>",
        "<td>" + ctx.esc(a.slug) + "</td>",
        "<td>" + ctx.statusPill(a.status) + "</td>",
        "<td>" + ctx.esc(plain(a.ascState) || "—") + "</td>",
        "<td>" + ctx.esc(a.appStoreId || "—") + "</td>",
        "<td>" + ctx.esc(a.releaseCheckedAt ? ctx.fmtWhen(a.releaseCheckedAt) : "—") + "</td>"
      ] };
    });
    body.innerHTML = ctx.card("All apps", "Status comes from App Store Connect and updates by itself.",
      records.length ? ctx.sortableTable([
        { label: "Name" }, { label: "Short name" }, { label: "Status" }, { label: "Apple says" }, { label: "App Store ID" }, { label: "Last checked" }
      ], records) : ctx.empty("No apps", "No apps have been added yet.", null));
    ctx.bindTable(body);
  }

  /* ---------- Web games: public / admin-only switch + private builds ----------
   * Rows: public.web_games. Builds: private Storage bucket "web-games/<slug>/game.html".
   * The public page is a loader; Storage only serves the build when is_public is on, or to the CEO.
   * See guidnic-portal-backend/supabase_20261214_web_games_migration.sql. */
  function renderWebGames(ctx, body) {
    if (!ctx.P.isExec(ctx.user)) {
      body.innerHTML = ctx.empty("Web games are limited", "Executives can see this list. Only the CEO can change it.", "/portal/home.html");
      return;
    }
    var ceo = ctx.P.isCEO(ctx.user);
    body.innerHTML = '<p class="p-card-sub">Loading web games…</p>';
    ctx.P.getClient().then(function (sb) {
      if (!sb) throw new Error("Web games need the live database (preview mode has none).");
      return sb.from("web_games").select("*").order("name").then(function (res) {
        if (res.error) throw new Error(/relation|does not exist|schema cache/i.test(res.error.message)
          ? "Web games are not set up in the database yet."
          : res.error.message);
        draw(sb, res.data || []);
      });
    }).catch(function (err) {
      body.innerHTML = ctx.empty("Web games could not load", err.message || "Try refreshing the page.", null);
    });

    function draw(sb, rows) {
      var list = rows.map(function (g) {
        var site = g.hosting === "site";
        var state = site
          ? '<span class="wg-pill wg-on">Public · released</span>'
          : g.is_public
            ? '<span class="wg-pill wg-on">Public</span>'
            : '<span class="wg-pill wg-off">Admins only</span>';
        var build = site ? "Code on guidnic.com (released app)" : (g.build_uploaded_at ? "Build uploaded " + ctx.fmtWhen(g.build_uploaded_at) : "No build uploaded yet");
        return '<tr><td><strong>' + ctx.esc(g.name) + '</strong><div class="p-card-sub">' + ctx.esc(g.slug) + "</div></td>" +
          '<td><a href="' + ctx.esc(g.path) + '" target="_blank" rel="noopener">' + ctx.esc(g.path) + "</a></td>" +
          "<td>" + state + "</td>" +
          '<td class="p-card-sub">' + ctx.esc(build) + "</td>" +
          "<td>" + (ceo && !site
            ? '<label class="wg-switch" title="Public when on"><input type="checkbox" class="wg-toggle" data-slug="' + ctx.esc(g.slug) + '"' + (g.is_public ? " checked" : "") + '><span></span></label> ' +
              '<label class="p-btn p-btn-ghost p-btn-sm">Upload build<input type="file" accept=".html,text/html" class="wg-upload" data-slug="' + ctx.esc(g.slug) + '" hidden></label>'
            : "") + "</td></tr>";
      }).join("");
      body.innerHTML = '<style>' +
        '.wg-pill{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700}' +
        '.wg-on{background:#dff3ea;color:#16704f}.wg-off{background:#fde7df;color:#a8432b}' +
        '.wg-switch{position:relative;display:inline-block;width:44px;height:24px;vertical-align:middle;cursor:pointer}' +
        '.wg-switch input{opacity:0;width:0;height:0}' +
        '.wg-switch span{position:absolute;inset:0;border-radius:999px;background:#c9ced8;transition:.2s}' +
        '.wg-switch span:before{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:.2s}' +
        '.wg-switch input:checked+span{background:#1d9b72}.wg-switch input:checked+span:before{transform:translateX(20px)}' +
        '</style>' +
        ctx.card("Web games", "Off = only the CEO account can play it (everyone else sees “Coming soon”). On = anyone can. " +
          "Game code lives in private storage, not the public site, so “off” really hides it. Build a file with guidnic-portal-backend/build_webgame.py, then upload it here.",
          rows.length
            ? '<div class="table-scroll"><table class="p-table"><thead><tr><th>Game</th><th>Page</th><th>Who can play</th><th>Build</th><th>' + (ceo ? "Public" : "") + "</th></tr></thead><tbody>" + list + "</tbody></table></div>"
            : '<p class="p-card-sub">No web games yet.</p>') +
        '<div id="wgMsg" class="form-msg"></div>';

      function msg(text, err) { var m = document.getElementById("wgMsg"); m.textContent = text; m.className = "form-msg" + (err ? " err" : ""); }

      body.querySelectorAll(".wg-toggle").forEach(function (box) {
        box.addEventListener("change", function () {
          var slug = box.getAttribute("data-slug"), on = box.checked;
          if (on && !confirm("Make " + slug + " public? Anyone visiting the page will be able to play it and download its code.")) { box.checked = false; return; }
          box.disabled = true;
          sb.from("web_games").update({ is_public: on, updated_at: new Date().toISOString(), updated_by: ctx.user.id }).eq("slug", slug).then(function (res) {
            if (res.error) throw res.error;
            location.reload();
          }).catch(function (err) { box.checked = !on; box.disabled = false; msg(err.message || "Could not change the switch.", true); });
        });
      });

      body.querySelectorAll(".wg-upload").forEach(function (input) {
        input.addEventListener("change", function () {
          var file = input.files && input.files[0], slug = input.getAttribute("data-slug");
          if (!file) return;
          file.text().then(function (txt) {
            if (!/^\s*<!DOCTYPE html>/i.test(txt)) throw new Error("That file is not a full HTML page. Upload the game.html made by build_webgame.py.");
            msg("Uploading " + file.name + "…");
            return sb.storage.from("web-games").upload(slug + "/game.html", file, { upsert: true, contentType: "text/html", cacheControl: "60" });
          }).then(function (res) {
            if (res && res.error) throw res.error;
            return sb.from("web_games").update({ build_uploaded_at: new Date().toISOString(), updated_by: ctx.user.id }).eq("slug", slug);
          }).then(function (res) {
            if (res && res.error) throw res.error;
            location.reload();
          }).catch(function (err) { msg(err.message || "Upload failed.", true); });
        });
      });
    }
  }

  /* ---------- Launch list: emails from the "Tell me when it's out" forms (CEO only) ----------
   * Table public.launch_signups, filled by public.join_launch_list().
   * See guidnic-portal-backend/supabase_20261219_launch_list.sql. */
  function renderLaunchList(ctx, body) {
    if (!ctx.P.isCEO(ctx.user)) {
      body.innerHTML = ctx.empty("The launch list is limited", "Only the CEO account can see visitor email addresses.", "/portal/home.html");
      return;
    }
    body.innerHTML = '<p class="p-card-sub">Loading the launch list…</p>';
    ctx.P.getClient().then(function (sb) {
      if (!sb) throw new Error("The launch list needs the live database (preview mode has none).");
      return sb.from("launch_signups").select("email,games,source_path,created_at", { count: "exact" }).order("created_at", { ascending: false }).range(0, 999).then(function (res) {
        if (res.error) throw res.error;
        draw(sb, res.data || [], res.count || 0);
      });
    }).catch(function (err) {
      body.innerHTML = ctx.empty("The launch list could not load", err.message || "Try refreshing the page.", null);
    });

    function draw(sb, rows, total) {
      var by = {};
      rows.forEach(function (r) { (r.games || []).forEach(function (g) { by[g] = (by[g] || 0) + 1; }); });
      var sums = Object.keys(by).sort().map(function (g) { return ctx.esc(g) + ": <strong>" + by[g] + "</strong>"; }).join(" · ");
      var note = total + (total === 1 ? " address" : " addresses") + (total > rows.length ? " (newest " + rows.length + " shown)" : "") +
        ". Use each one only for the games it asked about, and include an unsubscribe line in every email.";
      body.innerHTML = ctx.card("Launch list", note, rows.length
        ? "<p>" + sums + '</p><p><button type="button" class="p-btn p-btn-sm" id="llCsv">Download CSV</button></p><div class="table-scroll"><table class="p-table"><thead><tr><th>Email</th><th>Games</th><th>Page</th><th>Joined</th><th></th></tr></thead><tbody>' +
          rows.map(function (r) {
            return "<tr><td>" + ctx.esc(r.email) + "</td><td>" + ctx.esc((r.games || []).join(", ")) + "</td><td>" + ctx.esc(r.source_path || "") + "</td><td>" + ctx.esc(ctx.fmtWhen(r.created_at)) +
              '</td><td><button type="button" class="p-btn p-btn-ghost p-btn-sm ll-del" data-email="' + ctx.esc(r.email) + '">Delete</button></td></tr>';
          }).join("") + "</tbody></table></div>"
        : '<p class="p-card-sub">No one has signed up yet.</p>') + '<div id="llMsg" class="form-msg"></div>';
      var csv = document.getElementById("llCsv");
      if (csv) csv.addEventListener("click", function () {
        function q(v) { v = String(v || ""); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
        var text = "email,games,page,joined\n" + rows.map(function (r) { return [r.email, (r.games || []).join(" "), r.source_path, r.created_at].map(q).join(","); }).join("\n");
        var a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
        a.download = "guidnic-launch-list.csv";
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      });
      body.querySelectorAll(".ll-del").forEach(function (b) {
        b.addEventListener("click", function () {
          var email = b.getAttribute("data-email");
          if (!confirm("Delete " + email + " from the launch list? This can't be undone.")) return;
          b.disabled = true;
          sb.from("launch_signups").delete().eq("email", email).then(function (res) {
            if (res.error) throw res.error;
            renderLaunchList(ctx, body);
          }).catch(function (err) { b.disabled = false; var m = document.getElementById("llMsg"); m.textContent = err.message || "Could not delete it."; m.className = "form-msg err"; });
        });
      });
    }
  }

  function renderAudit(ctx, body) {
    if (!ctx.P.canManageAccounts(ctx.user)) {
      body.innerHTML = ctx.empty("Audit log is limited", "Only people who can manage the team can see this.", "/portal/settings.html#sync");
      return;
    }
    body.innerHTML = "<p class=\"p-card-sub\">Loading account changes…</p>";
    ctx.P.fetchTeamAndAudit(ctx.user).then(function (res) {
      if (res.audit_error) body.innerHTML = ctx.empty("Audit log could not load", res.audit_error, null);
      else body.innerHTML = ctx.card("Account changes", "Who changed what. Sync history is on the Sync health tab.", auditTable(ctx, res.audit_logs || []));
    }).catch(function (err) {
      body.innerHTML = ctx.empty("Audit log could not load", err.message || "Try refreshing the page.", null);
    });
  }

  // "READY_FOR_SALE" -> "Ready for sale"
  function plain(text) {
    var s = String(text || "").replace(/_/g, " ").toLowerCase();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  var SOURCES = { app_store_connect: "App Store", app_store_analytics: "Apple player data", admob: "AdMob", adsense: "AdSense", facebook_meta: "Facebook", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube", x: "X", instagram: "Instagram", reddit: "Reddit", payouts: "Payouts" };
  var FIELDS = { role: "Role", email: "Personal email", guidnic_email: "Work email", job_code: "Job", assigned_apps: "Apps", active: "Active", old_alias: "Old work email", routing_status: "Email status", can_manage_accounts: "Can manage accounts", full_metrics: "Full site metrics" };

  // Turns a stored log entry into a sentence.
  function detailText(ctx, det) {
    if (typeof det === "string") { try { det = JSON.parse(det); } catch (e) { return det; } }
    if (!det || typeof det !== "object") return "";
    if (Array.isArray(det.results)) {
      return det.results.filter(Boolean).map(function (r) {
        var name = SOURCES[r.source] || plain(r.source) || "Sync", problem = r.error || r.skipped;
        if (problem) return name + ": " + (/_TOKEN|_SECRET|CLIENT_ID|not set|credentials/i.test(problem) ? "not connected" : problem);
        var n = r.videos_synced != null ? [r.videos_synced, "video"] : r.posts != null ? [r.posts, "post"] : r.daily_rows != null ? [r.daily_rows, "day"] : r.rows != null ? [r.rows, "entry"] : null;
        return name + ": " + (n ? ctx.P.fmtInt(n[0]) + " " + (Number(n[0]) === 1 ? n[1] : n[1] === "entry" ? "entries" : n[1] + "s") : "done");
      }).join(" · ");
    }
    return Object.keys(det).filter(function (k) { return !/(^|_)id$/.test(k) && det[k] != null && det[k] !== ""; }).map(function (k) {
      var v = det[k];
      if (Array.isArray(v)) v = v.map(function (s) { var item = ctx.P.itemBySlug(s); return item ? item.name : String(s); }).join(", ") || "none";
      else if (typeof v === "boolean") v = v ? "yes" : "no";
      else if (typeof v === "object") v = JSON.stringify(v);
      else if (/_status$|^role$/.test(k)) v = plain(v);
      return (FIELDS[k] || plain(k)) + ": " + v;
    }).join(" · ");
  }

  function auditTable(ctx, rows) {
    if (!rows.length) return '<p class="p-card-sub">Nothing recorded yet.</p>';
    return '<div class="table-scroll"><table class="p-table"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Details</th></tr></thead><tbody>' +
      rows.map(function (a) {
        var action = String(a.action || a.category || "").replace(/\d{4}-\d{2}-\d{2}/g, function (d) { return ctx.fmtDay(d, true); }).replace(/ \((ceo|cron|service)\)/, "");
        var who = a.actor || a.actor_name || (/\(ceo\)/.test(a.action || "") ? "Sync button" : "Automatic");
        return "<tr><td>" + ctx.esc(ctx.fmtWhen(a.created_at)) + "</td><td>" + ctx.esc(who) + "</td><td>" + ctx.esc(action) + "</td><td>" + ctx.esc(detailText(ctx, a.details)) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  function renderTeam(ctx, body) {
    if (!ctx.P.canManageAccounts(ctx.user)) {
      body.innerHTML = ctx.empty("Team management is limited", "Only the CEO, or someone they delegated, can create accounts.", "/portal/home.html");
      return;
    }
    body.innerHTML = "<p class=\"p-card-sub\">Loading roster…</p>";
    ctx.P.fetchTeamAndAudit(ctx.user).then(function (res) {
      var users = res.users || [];
      body.innerHTML = '<div style="display:flex;justify-content:flex-end;margin-bottom:12px"><button class="p-btn p-btn-amber p-btn-sm" id="addMember" type="button">Add account</button></div>' +
        '<div class="p-card"><div class="table-scroll"><table class="p-table"><thead><tr><th>Member</th><th>Role</th><th>Work email</th><th>Access</th><th>Status</th><th></th></tr></thead><tbody>' +
        users.map(function (u) {
          var apps = ctx.P.isExec(u) ? "All apps" : ((u.assigned_apps || []).map(function (s) {
            var item = ctx.P.itemBySlug(s);
            return item ? item.name : s;
          }).join(", ") || "None");
          var full = "";
          if (u.role === "manager") {
            var label = "Full site metrics for " + u.full_name;
            full = ctx.P.isCEO(ctx.user)
              ? '<label class="fm-row" title="On: sees the numbers you see for every app, all website traffic and social. Off: only the apps listed."><input type="checkbox" role="switch" class="fm-toggle" aria-label="' + ctx.esc(label) + '" data-id="' + ctx.esc(u.id) + '"' + (u.full_metrics ? " checked" : "") + '><span class="fm-track" aria-hidden="true"></span><span>Full site metrics</span></label>'
              : '<div class="p-card-sub">Full site metrics: ' + (u.full_metrics ? "on" : "off") + "</div>";
          }
          var routing = u.email_routing_status === "pending_verification" ? "Verify inbox" : (u.email_routing_status || "");
          return "<tr><td><strong>" + ctx.esc(u.full_name) + "</strong><div class=\"p-card-sub\">" + ctx.esc(u.email) + "</div></td><td>" + ctx.esc(u.role) + " · " + ctx.esc(u.job_code) + "</td><td>" + ctx.esc(u.guidnic_email || "—") + "<div class=\"p-card-sub\">" + ctx.esc(routing) + "</div></td><td>" + full + ctx.esc(apps) + "</td><td>" + (u.active ? "Active" : "Disabled") + "</td><td>" +
            '<button type="button" class="p-btn p-btn-ghost p-btn-sm edit-member" data-id="' + ctx.esc(u.id) + '">Edit</button> ' +
            (ctx.P.isCEO(ctx.user) && u.id !== ctx.user.id ? '<button type="button" class="p-btn p-btn-ghost p-btn-sm set-pw" data-id="' + ctx.esc(u.id) + '">Set password</button>' : "") +
            "</td></tr>";
        }).join("") + "</tbody></table></div></div>" +
        (ctx.P.isCEO(ctx.user) ? '<p class="p-card-sub" style="margin-top:12px">Full site metrics on: the manager sees every app\'s downloads and revenue, all website traffic, website ad earnings and every social account. Payouts, Made That Way and account settings stay private.</p>' : "") +
        '<div id="teamMsg" class="form-msg" role="status"></div>' + memberModal(ctx) + pwModal();
      wireTeam(ctx, users);
    }).catch(function (err) {
      body.innerHTML = ctx.empty("Team roster could not load", err.message || "Account management was refused.", null);
    });
  }

  function memberModal(ctx) {
    var jobs = (ctx.P.config.JOB_CODES || []).filter(function (j) { return j.code !== "ALL-STAFF" && j.code !== "EXEC-ALL"; }).map(function (j) {
      return '<option value="' + ctx.esc(j.code) + '">' + ctx.esc(j.code + " — " + j.label) + "</option>";
    }).join("");
    var catalog = ctx.catalog || ctx.apps;
    var seen = {};
    var apps = catalog.map(function (a) {
      seen[a.slug] = true;
      var tag = ctx.P.isSocialRow(a) ? " · Social" : "";
      return '<label class="check-chip"><input type="checkbox" name="assignedApps" value="' + ctx.esc(a.slug) + '">' + ctx.esc(a.name + tag) + "</label>";
    }).join("") + (ctx.P.config.CHANNELS || []).filter(function (c) { return !seen[c.slug]; }).map(function (c) {
      return '<label class="check-chip"><input type="checkbox" name="assignedApps" value="' + ctx.esc(c.slug) + '">' + ctx.esc(c.name) + " · Social</label>";
    }).join("");
    return '<div class="modal-backdrop" id="memberModal"><div class="modal-card"><h2 id="memberTitle">Account</h2><form id="memberForm">' +
      '<input type="hidden" id="mId"><div class="form-grid-2"><label>Name<input class="p-input" id="mName" required></label><label>Personal email<input class="p-input" id="mEmail" type="email" required></label></div>' +
      '<div class="form-grid-2"><label>Role<select class="p-select" id="mRole"><option value="manager">Manager</option><option value="cfo">CFO</option><option value="cmo">CMO</option><option value="ceo">CEO</option></select></label>' +
      '<label>Job code<select class="p-select" id="mJob">' + jobs + "</select></label></div>" +
      '<label>Titled email<input class="p-input" id="mAlias" type="email"></label>' +
      '<div id="assignWrap"><p class="p-card-sub">Managers see the apps and channels checked here, unless full site metrics is on for them.</p><div class="check-grid">' + apps + "</div></div>" +
      '<label class="check-chip"><input type="checkbox" id="mDelegate"> Delegate account creation</label>' +
      '<label class="check-chip"><input type="checkbox" id="mActive" checked> Account active</label>' +
      '<div id="memberMsg" class="form-msg"></div><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="p-btn p-btn-ghost" id="closeMember">Cancel</button><button class="p-btn p-btn-primary" type="submit">Save</button></div></form></div></div>';
  }

  function pwModal() {
    return '<div class="modal-backdrop" id="pwModal"><div class="modal-card"><h2>Set password</h2><form id="pwForm"><input type="hidden" id="pwUser"><label>New password<input class="p-input" id="pwNew" type="password" minlength="8" required></label><div id="pwMsg" class="form-msg"></div><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="p-btn p-btn-ghost" id="closePw">Cancel</button><button class="p-btn p-btn-primary" type="submit">Save password</button></div></form></div></div>';
  }

  function wireTeam(ctx, users) {
    function find(id) { return users.filter(function (u) { return u.id === id; })[0]; }
    function open(member) {
      document.getElementById("memberTitle").textContent = member ? ("Edit " + member.full_name) : "New account";
      document.getElementById("mId").value = member ? member.id : "";
      document.getElementById("mName").value = member ? member.full_name : "";
      document.getElementById("mEmail").value = member ? member.email : "";
      document.getElementById("mEmail").disabled = !!member;
      document.getElementById("mRole").value = member ? member.role : "manager";
      document.getElementById("mJob").value = member ? member.job_code : "MGR-PROD";
      document.getElementById("mAlias").value = member ? (member.guidnic_email || "") : "";
      document.getElementById("mDelegate").checked = member ? !!member.can_manage_accounts : false;
      document.getElementById("mActive").checked = member ? !!member.active : true;
      var assigned = (member && member.assigned_apps) || [];
      document.querySelectorAll('input[name="assignedApps"]').forEach(function (box) { box.checked = assigned.indexOf(box.value) !== -1; });
      document.getElementById("assignWrap").style.display = document.getElementById("mRole").value === "manager" ? "" : "none";
      document.getElementById("memberModal").classList.add("open");
    }
    document.getElementById("addMember").addEventListener("click", function () { open(null); });
    document.getElementById("closeMember").addEventListener("click", function () { document.getElementById("memberModal").classList.remove("open"); });
    document.getElementById("mRole").addEventListener("change", function () {
      document.getElementById("assignWrap").style.display = this.value === "manager" ? "" : "none";
    });
    document.getElementById("memberForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var assigned = Array.prototype.map.call(document.querySelectorAll('input[name="assignedApps"]:checked'), function (b) { return b.value; });
      ctx.P.saveTeamMember(ctx.user, {
        id: document.getElementById("mId").value || null,
        full_name: document.getElementById("mName").value,
        email: document.getElementById("mEmail").value,
        role: document.getElementById("mRole").value,
        job_code: document.getElementById("mJob").value,
        guidnic_email: document.getElementById("mAlias").value,
        assigned_apps: assigned,
        can_manage_accounts: document.getElementById("mDelegate").checked,
        active: document.getElementById("mActive").checked
      }).then(function () { location.reload(); }).catch(function (err) {
        var msg = document.getElementById("memberMsg");
        msg.textContent = err.message || "Could not save.";
        msg.className = "form-msg err";
      });
    });
    document.querySelectorAll(".fm-toggle").forEach(function (box) {
      box.addEventListener("change", function () {
        var on = box.checked, member = find(box.getAttribute("data-id")), msg = document.getElementById("teamMsg");
        box.disabled = true;
        ctx.P.setManagerFullMetrics(ctx.user, member.id, on).then(function () {
          member.full_metrics = on;
          msg.textContent = "Full site metrics are " + (on ? "on" : "off") + " for " + member.full_name + ". They'll see the change when they reload the portal.";
          msg.className = "form-msg";
        }).catch(function (err) {
          box.checked = !on;
          msg.textContent = err.message || "Could not change the switch.";
          msg.className = "form-msg err";
        }).then(function () { box.disabled = false; });
      });
    });
    document.querySelectorAll(".edit-member").forEach(function (b) {
      b.addEventListener("click", function () { open(find(b.getAttribute("data-id"))); });
    });
    document.querySelectorAll(".set-pw").forEach(function (b) {
      b.addEventListener("click", function () {
        document.getElementById("pwUser").value = b.getAttribute("data-id");
        document.getElementById("pwModal").classList.add("open");
      });
    });
    var closePw = document.getElementById("closePw");
    if (closePw) closePw.addEventListener("click", function () { document.getElementById("pwModal").classList.remove("open"); });
    var pw = document.getElementById("pwForm");
    if (pw) pw.addEventListener("submit", function (e) {
      e.preventDefault();
      ctx.P.setMemberPassword(ctx.user, document.getElementById("pwUser").value, document.getElementById("pwNew").value).then(function () {
        document.getElementById("pwModal").classList.remove("open");
      }).catch(function (err) {
        var msg = document.getElementById("pwMsg");
        msg.textContent = err.message || "Could not set the password.";
        msg.className = "form-msg err";
      });
    });
  }
})();
