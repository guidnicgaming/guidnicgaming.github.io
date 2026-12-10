(function () {
  window.GuidnicPortalUI.boot({
    page: "settings",
    charts: false,
    analytics: false,
    render: function (ctx) {
      var tab = (location.hash || "#sync").slice(1);
      if (["team", "sync", "audit", "catalog"].indexOf(tab) === -1) tab = "sync";
      var tabs = '<div class="lens-tabs">' +
        ["sync", "catalog", "team", "audit"].map(function (id) {
          var label = { sync: "Sync health", catalog: "App catalog", team: "Team", audit: "Audit log" }[id];
          return '<a class="lens-tab' + (tab === id ? " active" : "") + '" href="#' + id + '">' + label + "</a>";
        }).join("") + "</div><div id=\"settingsBody\"></div>";
      ctx.root.innerHTML = tabs;
      var body = document.getElementById("settingsBody");
      if (tab === "catalog") renderCatalog(ctx, body);
      else if (tab === "team") renderTeam(ctx, body);
      else if (tab === "audit") renderAudit(ctx, body);
      else renderSync(ctx, body);
      window.addEventListener("hashchange", function () { location.reload(); }, { once: true });
    }
  });

  function renderSync(ctx, body) {
    var sources = (ctx.health && ctx.health.sources) || [];
    var rows = sources.map(function (s) {
      var state = !s.ok ? "Not connected" : s.stale ? "Stale" : "Fresh";
      return "<tr><td>" + ctx.esc(s.label) + "</td><td>" + ctx.esc(state) + "</td><td>" + ctx.esc(s.at ? ctx.fmtWhen(s.at) : "—") + "</td><td>" + ctx.esc(s.error || "") + "</td></tr>";
    }).join("");
    var logs = (ctx.health && ctx.health.syncLogs) || [];
    body.innerHTML = ctx.card("Integrations", "A source turns stale after 36 hours. YouTube watch time still needs Analytics OAuth on the server.",
      '<div class="table-scroll"><table class="p-table"><thead><tr><th>Source</th><th>State</th><th>Last update (Eastern)</th><th>Note</th></tr></thead><tbody>' +
      (rows || "<tr><td colspan=\"4\">No sync timestamps.</td></tr>") + "</tbody></table></div>") +
      ctx.card("Sync log", "System rows from audit_logs_system. Security events stay on the Audit tab.",
        logs.length ? auditTable(ctx, logs) : '<p class="p-card-sub">No system sync rows were returned.</p>');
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
        "<td>" + ctx.esc(a.ascState || "—") + "</td>",
        "<td>" + ctx.esc(a.appStoreId || "—") + "</td>",
        "<td>" + ctx.esc(a.releaseCheckedAt ? ctx.fmtWhen(a.releaseCheckedAt) : "—") + "</td>"
      ] };
    });
    body.innerHTML = ctx.card("Apps table", "This is the only catalog the portal uses. Rejected is shown when asc_state is REJECTED.",
      records.length ? ctx.sortableTable([
        { label: "Name" }, { label: "Slug" }, { label: "Release status" }, { label: "Apple state" }, { label: "App Store ID" }, { label: "Last checked" }
      ], records) : ctx.empty("No apps", "The apps table returned no rows.", null));
    ctx.bindTable(body);
  }

  function renderAudit(ctx, body) {
    if (!ctx.P.canManageAccounts(ctx.user)) {
      body.innerHTML = ctx.empty("Audit log is limited", "Security events are loaded for accounts that can manage the team.", "/portal/settings.html#sync");
      return;
    }
    body.innerHTML = "<p class=\"p-card-sub\">Loading the security view…</p>";
    ctx.P.fetchTeamAndAudit(ctx.user).then(function (res) {
      if (res.audit_error) body.innerHTML = ctx.empty("Audit log could not load", res.audit_error, null);
      else body.innerHTML = ctx.card("Security audit", "Read from audit_logs_security. Sync noise is on the Sync tab.", auditTable(ctx, res.audit_logs || []));
    }).catch(function (err) {
      body.innerHTML = ctx.empty("Audit log could not load", err.message || "The security view refused this account.", null);
    });
  }

  function auditTable(ctx, rows) {
    if (!rows.length) return '<p class="p-card-sub">No rows.</p>';
    return '<div class="table-scroll"><table class="p-table"><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Details</th></tr></thead><tbody>' +
      rows.map(function (a) {
        var det = typeof a.details === "object" ? JSON.stringify(a.details) : (a.details || "");
        return "<tr><td>" + ctx.esc(ctx.fmtWhen(a.created_at)) + "</td><td>" + ctx.esc(a.actor || a.actor_name || "") + "</td><td>" + ctx.esc(a.action || a.category || "") + "</td><td>" + ctx.esc(det) + "</td></tr>";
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
        '<div class="table-scroll"><table class="p-table"><thead><tr><th>Member</th><th>Role</th><th>Alias</th><th>Access</th><th>Status</th><th></th></tr></thead><tbody>' +
        users.map(function (u) {
          var apps = ctx.P.isExec(u) ? "All apps" : ((u.assigned_apps || []).map(function (s) {
            var item = ctx.P.itemBySlug(s);
            return item ? item.name : s;
          }).join(", ") || "None");
          var routing = u.email_routing_status === "pending_verification" ? "Verify inbox" : (u.email_routing_status || "");
          return "<tr><td><strong>" + ctx.esc(u.full_name) + "</strong><div class=\"p-card-sub\">" + ctx.esc(u.email) + "</div></td><td>" + ctx.esc(u.role) + " · " + ctx.esc(u.job_code) + "</td><td>" + ctx.esc(u.guidnic_email || "—") + "<div class=\"p-card-sub\">" + ctx.esc(routing) + "</div></td><td>" + ctx.esc(apps) + "</td><td>" + (u.active ? "Active" : "Disabled") + "</td><td>" +
            '<button type="button" class="p-btn p-btn-ghost p-btn-sm edit-member" data-id="' + ctx.esc(u.id) + '">Edit</button> ' +
            (ctx.P.isCEO(ctx.user) && u.id !== ctx.user.id ? '<button type="button" class="p-btn p-btn-ghost p-btn-sm set-pw" data-id="' + ctx.esc(u.id) + '">Set password</button>' : "") +
            "</td></tr>";
        }).join("") + "</tbody></table></div>" + memberModal(ctx) + pwModal();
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
      '<div id="assignWrap"><p class="p-card-sub">Managers only see the apps and channels checked here.</p><div class="check-grid">' + apps + "</div></div>" +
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
