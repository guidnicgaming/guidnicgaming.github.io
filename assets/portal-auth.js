/* Guidnic Executive & Manager Portal — Auth, RBAC, Analytics & Reports Engine
 * Supports Live Supabase Mode (Postgres RLS + Supabase Auth) and Local Preview Mode
 * when SUPABASE_URL / SUPABASE_ANON_KEY are not yet configured.
 */
(function () {
  var CFG = window.GUIDNIC_PORTAL_CONFIG || {};
  var SESSION_KEY = "guidnic_portal_session_v1";
  var STATE_KEY = "guidnic_portal_demo_state_v1";
  var SITE_LOCAL_EVENTS_KEY = "guidnic_site_local_events_v1";

  var localFixture = false;
  try {
    localFixture = (location.hostname === "localhost" || location.hostname === "127.0.0.1") &&
      /(?:\?|&)fixture=1(?:&|$)/.test(location.search);
  } catch (e) {}
  var isLive = Boolean(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY) && !localFixture;
  var sbClient = null;
  var sbLoadPromise = null;
  var TZ = CFG.REPORTING_TIME_ZONE || "America/New_York";
  var catalog = [];
  var catalogError = null;
  var catalogReady = false;
  var aliasMap = {
    pearlwave: "block-tide",
    tiktaktwist: "tik-tak-twist",
    "tik-tak-twist": "tik-tak-twist",
    saltwick: "sortside"
  };
  // Small icons made for the website (the full-size ones made the Apps page load 4 MB).
  var ICON_BY_SLUG = {
    "block-tide": "/assets/icons/block-tide-264.jpg",
    "tik-tak-twist": "/assets/icons/tiktaktwist-264.jpg",
    "cubed-loose-ends": "/assets/icons/cubed-loose-ends-264.jpg",
    "tide-deck": "/assets/icons/tide-deck-264.jpg",
    "shade-book": "/assets/icons/shade-book-264.jpg",
    "kingsmoor": "/assets/icons/kingsmoor-264.jpg",
    "gate-slide": "/assets/icons/gate-slide-264.jpg",
    "dockside-harbor": "/assets/icons/dockside-harbor-264.jpg",
    "brass-bookmark": "/assets/icons/brass-bookmark-264.jpg",
    "mint-scout": "/assets/icons/mint-scout-264.png",
    "film-drop": "/assets/icons/film-drop-264.png",
    "trail-badge": "/assets/icons/trail-badge-264.png",
    "sortside": "/assets/icons/sortside-264.jpg"
  };
  var PATH_BY_SLUG = {
    "block-tide": "/pearlwave/",
    "tik-tak-twist": "/tiktaktwist/",
    "dockside-harbor": "/#games"
  };
  var NAME_FALLBACK = {
    "block-tide": "Pearlwave",
    "tik-tak-twist": "Tik Tak Twist",
    "sortside": "Sortside"
  };

  function firstDefined() {
    for (var i = 0; i < arguments.length; i++) {
      if (arguments[i] != null && arguments[i] !== "") return arguments[i];
    }
    return null;
  }

  function ymdInTimeZone(date, tz) {
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(date);
    var y = "", m = "", d = "";
    parts.forEach(function (p) {
      if (p.type === "year") y = p.value;
      if (p.type === "month") m = p.value;
      if (p.type === "day") d = p.value;
    });
    return y + "-" + m + "-" + d;
  }

  function todayET() {
    return ymdInTimeZone(new Date(), TZ);
  }

  function addIsoDays(iso, n) {
    var p = String(iso || "").split("-");
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    dt.setUTCDate(dt.getUTCDate() + n);
    return dt.toISOString().slice(0, 10);
  }

  function dateWindow(days, opts) {
    opts = opts || {};
    var end = opts.end || todayET();
    var start = opts.start || addIsoDays(end, -((days || 30) - 1));
    if (start > end) { var swap = start; start = end; end = swap; }
    var dates = [];
    for (var d = start; d <= end && dates.length < 400; d = addIsoDays(d, 1)) dates.push(d);
    var len = dates.length || 1;
    var compareEnd = addIsoDays(start, -1);
    var compareStart = addIsoDays(compareEnd, -(len - 1));
    return { start: start, end: end, dates: dates, compareStart: compareStart, compareEnd: compareEnd, tz: TZ };
  }

  function iconFor(slug) {
    return ICON_BY_SLUG[slug] || ("/assets/" + slug + "-icon.png");
  }

  function pathFor(slug) {
    return PATH_BY_SLUG[slug] || ("/" + slug + "/");
  }

  function numOrNull(v) {
    if (v == null || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function normalizeApp(row) {
    row = row || {};
    var slug = String(firstDefined(row.slug, row.app_slug) || "").trim();
    if (!slug) return null;
    var storeId = firstDefined(row.app_store_id, row.apple_app_id, row.store_id);
    var sitePath = firstDefined(row.site_path, row.public_path, row.website_path, row.url);
    var asc = String(row.asc_state || "").toUpperCase();
    var status = asc === "REJECTED" ? "Rejected" : String(firstDefined(row.release_status, row.status) || "Unknown");
    return {
      slug: slug,
      name: String(firstDefined(row.name, row.display_name, row.title, NAME_FALLBACK[slug], slug)),
      bundleId: String(firstDefined(row.bundle_id, row.bundleId) || ""),
      category: String(firstDefined(row.category, row.kind) || "Game"),
      icon: String(firstDefined(row.icon_url, row.icon_path, row.icon) || iconFor(slug)).replace(/^\/assets\/[a-z-]+-icon\.png$/, function (big) { return ICON_BY_SLUG[slug] || big; }),
      url: String(sitePath || pathFor(slug)),
      status: status,
      handle: String(firstDefined(row.handle, row.account_handle) || ""),
      ascState: asc,
      releaseCheckedAt: row.release_checked_at || null,
      appStoreId: storeId ? String(storeId) : "",
      appStoreUrl: String(firstDefined(row.app_store_url) || (storeId ? ("https://apps.apple.com/app/id" + storeId) : "")),
      rating: numOrNull(firstDefined(row.avg_rating, row.rating)),
      reviews: numOrNull(firstDefined(row.review_count, row.reviews)),
      crashFree: numOrNull(firstDefined(row.crash_free_rate, row.crash_free, row.crashFree)),
      keywords: row.keywords || row.tags || [],
      skus: Array.isArray(row.skus) ? row.skus : []
    };
  }

  function currentApps() {
    return catalog;
  }

  function isSocialRow(app) {
    return String(app && app.category || "").toLowerCase() === "social";
  }

  function productApps(list) {
    return (list || []).filter(function (a) { return !isSocialRow(a); });
  }

  function allAssignableSlugs() {
    var seen = {};
    var out = [];
    currentApps().concat(CFG.CHANNELS || []).forEach(function (item) {
      var slug = item && item.slug;
      if (!slug || seen[slug]) return;
      seen[slug] = true;
      out.push(slug);
    });
    return out;
  }

  function resolveSlugFromPath(path) {
    var seg = String(path || "").split("?")[0].replace(/^\/+|\/+$/g, "").split("/")[0].toLowerCase();
    if (!seg || seg === "portal" || seg === "community" || seg === "assets") return null;
    if (aliasMap[seg]) return aliasMap[seg];
    var direct = catalog.find(function (a) {
      if (String(a.slug).toLowerCase() === seg) return true;
      var u = String(a.url || "").replace(/^\/+|\/+$/g, "").split("/")[0].toLowerCase();
      return u && u === seg;
    });
    return direct ? direct.slug : null;
  }

  function hydrateCatalogCache() {
    try {
      var raw = sessionStorage.getItem("guidnic_apps_catalog_v1");
      if (raw && !catalog.length) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) catalog = parsed;
      }
      var aliases = sessionStorage.getItem("guidnic_app_aliases_v1");
      if (aliases) {
        var extra = JSON.parse(aliases) || {};
        Object.keys(extra).forEach(function (k) { aliasMap[k] = extra[k]; });
      }
    } catch (e) {}
  }

  function persistCatalogCache() {
    try {
      sessionStorage.setItem("guidnic_apps_catalog_v1", JSON.stringify(catalog));
      sessionStorage.setItem("guidnic_app_aliases_v1", JSON.stringify(aliasMap));
    } catch (e) {}
  }

  async function fetchAllRows(makeQuery, maxRows) {
    var pageSize = 1000;
    var cap = maxRows || 20000;
    var from = 0;
    var all = [];
    while (all.length < cap) {
      var end = Math.min(from + pageSize, cap) - 1;
      var res = await makeQuery().range(from, end);
      if (res.error) return { data: all, error: res.error };
      var batch = res.data || [];
      all = all.concat(batch);
      if (batch.length < (end - from + 1)) return { data: all, error: null };
      from += pageSize;
    }
    return { data: all, error: all.length >= cap ? { message: "Results were capped at " + cap + " rows." } : null, truncated: all.length >= cap };
  }

  async function loadCatalog(sb) {
    var res = await fetchAllRows(function () { return sb.from("apps").select("*"); });
    if (res.error) {
      if (!catalog.length) catalogError = res.error.message || "Could not read the apps table.";
      return;
    }
    catalog = (res.data || []).map(normalizeApp).filter(Boolean);
    catalog.sort(function (a, b) { return a.name.localeCompare(b.name); });
    catalogError = catalog.length ? null : "The apps table has no rows yet.";
    var aliasRes = await sb.from("app_slug_aliases").select("*");
    if (!aliasRes.error && aliasRes.data) {
      aliasRes.data.forEach(function (row) {
        var from = row.alias || row.path_slug || row.from_slug || row.source_slug || row.path;
        var to = row.app_slug || row.canonical_slug || row.slug;
        if (from && to) aliasMap[String(from).replace(/^\/+|\/+$/g, "").toLowerCase()] = String(to);
      });
    }
    persistCatalogCache();
  }

  function markInternal() {
    try { localStorage.setItem("guidnic_internal", "1"); } catch (e) {}
  }

  function clearInternal() {
    try { localStorage.removeItem("guidnic_internal"); } catch (e) {}
  }

  function isInternalVisitor() {
    try {
      // Open any page with ?notrack=1 once to stop counting this device; ?notrack=0 to count it again.
      var nt = new URLSearchParams(window.location.search).get("notrack");
      if (nt === "1") markInternal();
      else if (nt === "0") clearInternal();
      if (localStorage.getItem("guidnic_internal") === "1") return true;
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i) || "";
        if (key.indexOf("sb-") === 0 && key.indexOf("-auth-token") !== -1) {
          var raw = localStorage.getItem(key) || "";
          if (raw.indexOf("access_token") !== -1) return true;
        }
      }
    } catch (e) {}
    return false;
  }

  function isSyncAudit(row) {
    var action = String((row && row.action) || "");
    var low = action.toLowerCase();
    if (/sign|password|account|access|role|delegat|report|archive|member|login/.test(low)) return false;
    var blob = low + " " + (typeof row.details === "string" ? row.details : JSON.stringify(row.details || {}));
    return /sync|metric|cron/.test(blob);
  }

  var historyCache = {};

  function splitWindow(rows, dateKey, win) {
    var cur = [], prev = [];
    (rows || []).forEach(function (r) {
      var d = r[dateKey];
      if (d >= win.start && d <= win.end) cur.push(r);
      else if (d >= win.compareStart && d <= win.compareEnd) prev.push(r);
    });
    return { current: cur, previous: prev };
  }

  hydrateCatalogCache();


  function demoApi() {
    if (!window.GuidnicPortalDemo) {
      throw new Error("Preview data is not part of the production portal.");
    }
    return window.GuidnicPortalDemo;
  }
  function loadDemoState() { return demoApi().loadDemoState(); }
  function saveDemoState(state) { return demoApi().saveDemoState(state); }
  function getDemoMetrics() { return demoApi().getDemoMetrics(); }

  /* ---------- Supabase Loader (only used when SUPABASE_URL is set) ---------- */
  var authLockChain = Promise.resolve();
  function inTabAuthLock(_name, _acquireTimeout, fn) {
    var next = authLockChain.then(fn, fn);
    authLockChain = next.then(function () {}, function () {});
    return next;
  }

  function ensureSupabase() {
    if (!isLive) return Promise.resolve(null);
    if (sbClient) return Promise.resolve(sbClient);
    if (sbLoadPromise) return sbLoadPromise;

    sbLoadPromise = new Promise(function (resolve, reject) {
      function initClient() {
        try {
          sbClient = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
            auth: { persistSession: true, autoRefreshToken: true, lock: inTabAuthLock }
          });
          resolve(sbClient);
        } catch (err) {
          reject(err);
        }
      }
      if (window.supabase && window.supabase.createClient) {
        initClient();
        return;
      }
      var s = document.createElement("script");
      s.src = "/assets/vendor/supabase.min.js?v=" + (CFG.ASSET_VERSION || "20261210f");
      s.async = true;
      s.onload = initClient;
      s.onerror = function () {
        window.__supabaseFailed = true;
        reject(new Error("Could not load the database client. Refresh the page. If this keeps happening, the portal's Supabase library failed to load."));
      };
      document.head.appendChild(s);
    });
    return sbLoadPromise;
  }

  /* ---------- Session & Permission Helpers ---------- */
  function getDemoSessionSync() {
    if (isLive) return null;
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var sess = JSON.parse(raw);
      if (!sess || !sess.user_id) return null;
      var st = loadDemoState();
      var u = st.users.find(function (x) { return x.id === sess.user_id && x.active; });
      return u || null;
    } catch (e) {
      return null;
    }
  }

  // Turn a failed functions.invoke() into the server's real error text
  // (instead of "Edge Function returned a non-2xx status code").
  async function edgeFnError(err, fallback) {
    var msg = "";
    try {
      if (err && err.context && typeof err.context.json === "function") {
        var body = await err.context.clone().json();
        msg = (body && (body.error || body.message)) || "";
      }
    } catch (e) { /* body wasn't JSON */ }
    if (!msg) msg = (err && err.message) || fallback;
    if (/rate limit/i.test(msg)) {
      msg = "Supabase's email limit was reached (about 2 emails per hour on the built-in sender), so the invite email couldn't be sent. Nothing was created. Please try again in an hour.";
    }
    return new Error(msg);
  }

  function isExec(user) {
    if (!user) return false;
    return user.role === "ceo" || user.role === "cfo" || user.role === "cmo";
  }

  // Executives, plus managers the CEO switched on in Settings > Team (table manager_full_metrics).
  function seesAllMetrics(user) {
    return Boolean(user && (isExec(user) || (user.role === "manager" && user.full_metrics)));
  }

  function hasAssignment(user, slug) {
    return Boolean(user && (isExec(user) || (user.assigned_apps || []).indexOf(slug) !== -1));
  }

  function isCEO(user) {
    return Boolean(user && user.role === "ceo");
  }

  function canManageAccounts(user) {
    return Boolean(user && (user.role === "ceo" || user.can_manage_accounts === true));
  }

  function visibleCatalog(user) {
    if (!user) return [];
    if (seesAllMetrics(user)) return currentApps().slice();
    var assigned = user.assigned_apps || [];
    return currentApps().filter(function (a) { return assigned.indexOf(a.slug) !== -1; });
  }

  function getAuthorizedApps(user) {
    return productApps(visibleCatalog(user));
  }

  function canAccessApp(user, slug) {
    if (!user) return false;
    if (seesAllMetrics(user)) return true;
    return (user.assigned_apps || []).indexOf(slug) !== -1;
  }

  function canAccessChannel(user, slug) {
    if (!user) return false;
    if (seesAllMetrics(user)) return true;
    return (user.assigned_apps || []).indexOf(slug) !== -1;
  }

  function canAccessFacebook(user) {
    return canAccessChannel(user, "facebook-guidnic");
  }

  function canAccessTikTok(user) {
    return canAccessChannel(user, "tiktok-guidnic");
  }

  function canAccessYouTube(user) {
    return canAccessChannel(user, "youtube-guidnic");
  }

  function canAccessAnySocial(user) {
    return canAccessFacebook(user) || canAccessTikTok(user) || canAccessYouTube(user);
  }

  function canAdminSocialChannel(user, channel) {
    return Boolean(user && hasAssignment(user, channel) && (isExec(user) || canManageAccounts(user)));
  }

  function getAuthorizedChannels(user) {
    if (!user) return [];
    var chans = CFG.CHANNELS || [];
    if (seesAllMetrics(user)) return chans.slice();
    var assigned = user.assigned_apps || [];
    return chans.filter(function (c) { return assigned.indexOf(c.slug) !== -1; });
  }

  function canReadReport(user, report) {
    if (!user || !report) return false;
    if (isExec(user)) return true;
    if (report.author_id === user.id) return true;
    var targets = report.target_job_codes || [];
    var jobMatch = targets.indexOf("ALL-STAFF") !== -1 || targets.indexOf(user.job_code) !== -1;
    if (!jobMatch) return false;
    if (!report.app_slug) return true;
    return hasAssignment(user, report.app_slug);
  }

  /* ---------- Public API: window.GuidnicPortal ---------- */
  var Portal = {
    isLive: isLive,
    config: CFG,
    isExec: isExec,
    isCEO: isCEO,
    getClient: ensureSupabase,
    canManageAccounts: canManageAccounts,
    getAuthorizedApps: getAuthorizedApps,
    getCatalog: visibleCatalog,
    seesAllMetrics: seesAllMetrics,
    hasAssignment: hasAssignment,
    isSocialRow: isSocialRow,
    getAuthorizedChannels: getAuthorizedChannels,
    canAccessApp: canAccessApp,
    canAccessChannel: canAccessChannel,
    canAccessFacebook: canAccessFacebook,
    canAccessTikTok: canAccessTikTok,
    canAccessYouTube: canAccessYouTube,
    canAccessAnySocial: canAccessAnySocial,
    canAdminSocialChannel: canAdminSocialChannel,
    canReadReport: canReadReport,
    getDemoSessionSync: getDemoSessionSync,

    ensureCatalog: async function () {
      if (!isLive) {
        catalog = (CFG.APPS || []).map(normalizeApp).filter(Boolean);
        catalogError = catalog.length ? null : "No preview catalog is loaded.";
        catalogReady = true;
        return catalog;
      }
      try {
        var sb = await ensureSupabase();
        await loadCatalog(sb);
      } catch (err) {
        if (!catalog.length) catalogError = (err && err.message) || "Could not load the app catalog.";
      }
      catalogReady = true;
      return catalog;
    },

    getCurrentUser: async function () {
      if (!isLive) {
        await Portal.ensureCatalog();
        var previewUser = getDemoSessionSync();
        if (previewUser) return previewUser;
        if (localFixture) {
          var st = loadDemoState();
          var ceo = (st.users || []).filter(function (u) { return u.role === "ceo" && u.active; })[0];
          if (ceo) {
            localStorage.setItem(SESSION_KEY, JSON.stringify({ user_id: ceo.id }));
            markInternal();
            return ceo;
          }
        }
        return null;
      }
      var sb = await ensureSupabase();
      var res = await sb.auth.getSession();
      var session = res.data && res.data.session;
      if (!session || !session.user) return null;

      var profRes = await sb
        .from("profiles")
        .select("user_id, email, guidnic_email, email_routing_status, full_name, role, job_code, can_manage_accounts, active, last_login_at")
        .eq("user_id", session.user.id)
        .single();
      if (profRes.error || !profRes.data || !profRes.data.active) return null;

      var profile = profRes.data;
      await Portal.ensureCatalog();
      markInternal();
      var assigned = allAssignableSlugs();
      var fullMetrics = false;
      if (profile.role === "manager") {
        var asgRes = await sb
          .from("manager_app_assignments")
          .select("app_slug")
          .eq("user_id", session.user.id);
        assigned = (asgRes.data || []).map(function (r) { return r.app_slug; });
        var fullRes = await sb.from("manager_full_metrics").select("enabled").eq("user_id", session.user.id).maybeSingle();
        fullMetrics = Boolean(!fullRes.error && fullRes.data && fullRes.data.enabled);
      }
      return {
        id: profile.user_id,
        email: profile.email,
        guidnic_email: profile.guidnic_email || "",
        email_routing_status: profile.email_routing_status || "manual_dns",
        full_name: profile.full_name,
        role: profile.role,
        job_code: profile.job_code,
        can_manage_accounts: Boolean(profile.role === "ceo" || profile.can_manage_accounts),
        assigned_apps: assigned,
        full_metrics: fullMetrics,
        active: profile.active,
        last_login_at: profile.last_login_at
      };
    },

    signIn: async function (email, password) {
      email = (email || "").trim().toLowerCase();
      if (!isLive) {
        var st = loadDemoState();
        var user = st.users.find(function (u) {
          return u.email.toLowerCase() === email || (u.guidnic_email && u.guidnic_email.toLowerCase() === email);
        });
        if (!user) throw new Error("Account not found in Preview Mode. Try one of the quick persona buttons below.");
        if (!user.active) throw new Error("This account has been disabled by the CEO.");
        user.last_login_at = new Date().toISOString();
        st.audit_logs.unshift({
          id: "aud-" + Date.now(),
          actor: user.full_name + " (" + (CFG.ROLES[user.role] ? CFG.ROLES[user.role].label : user.role) + ")",
          action: "Signed in",
          details: "Portal session started",
          created_at: new Date().toISOString()
        });
        saveDemoState(st);
        localStorage.setItem(SESSION_KEY, JSON.stringify({ user_id: user.id }));
        markInternal();
        return user;
      }
      var sb = await ensureSupabase();
      var res;
      if (/@guidnic\.com$/.test(email)) {
        // Titled alias: resolved server-side by the alias-login Edge Function, which only returns a
        // session when the password is correct (so the alias never reveals the personal email).
        var fn = await sb.functions.invoke("alias-login", { body: { alias: email, password: password } });
        if (fn.error || !fn.data || !fn.data.access_token) throw new Error("Invalid login credentials");
        res = await sb.auth.setSession({ access_token: fn.data.access_token, refresh_token: fn.data.refresh_token });
      } else {
        res = await sb.auth.signInWithPassword({ email: email, password: password });
      }
      if (res.error) throw res.error;
      await sb.from("profiles").update({ last_login_at: new Date().toISOString() }).eq("user_id", res.data.user.id);
      markInternal();
      return await Portal.getCurrentUser();
    },

    signOut: async function () {
      // Keep guidnic_internal: a team device stays excluded from site traffic after sign-out.
      if (!isLive) {
        localStorage.removeItem(SESSION_KEY);
        return;
      }
      var sb = await ensureSupabase();
      await sb.auth.signOut();
    },

    resetPassword: async function (email) {
      // Returns { ok, message }. The alias-login Edge Function checks the address (titled
      // @guidnic.com alias OR personal email) against active team accounts server-side and
      // sends the reset link to the personal email on file.
      if (!isLive) {
        return { ok: true, message: "Preview Mode: password reset emails are sent automatically once Supabase is connected." };
      }
      var sb = await ensureSupabase();
      email = (email || "").trim().toLowerCase();
      var fn = await sb.functions.invoke("alias-login", { body: { action: "reset", email: email } });
      var d = fn.data || {};
      if (fn.error && !fn.data) throw new Error("Couldn't reach the reset service. Please try again in a minute.");
      if (!d.found && d.reason) {
        return { ok: false, message: "Couldn't check that account right now (" + d.reason + "). Please try again later or contact the CEO." };
      }
      if (!d.found) {
        return { ok: false, message: "No active Guidnic team account uses " + email + ". Check the spelling, or ask the CEO to set up your account." };
      }
      if (!d.sent) {
        return { ok: false, message: "Account found, but the reset email couldn't be sent" + (d.reason ? " (" + d.reason + ")" : "") + ". Please try again in a few minutes." };
      }
      return { ok: true, message: "Account found. A reset link was sent to " + (d.to || "the personal email on file") + " — check that inbox (and spam)." };
    },

    updatePassword: async function (newPassword) {
      if (!isLive) return true;
      var sb = await ensureSupabase();
      var res = await sb.auth.updateUser({ password: newPassword });
      if (res.error) throw res.error;
      return true;
    },

    hasAuthRedirectToken: function () {
      var h = (window.location.hash || "") + "&" + (window.location.search || "");
      return /(type=invite|type=recovery|access_token=|code=)/i.test(h);
    },

    /* ---------- Analytics Fetch ---------- */
    fetchAnalytics: async function (user, daysOrOpts) {
      var opts = (daysOrOpts && typeof daysOrOpts === "object") ? daysOrOpts : { days: daysOrOpts || 30 };
      await Portal.ensureCatalog();
      var win = dateWindow(opts.days || 30, { start: opts.start || null, end: opts.end || null });
      if (opts.only) win.compareStart = win.start;
      function want(group) { return !opts.only || opts.only.indexOf(group) !== -1; }
      var allowedSlugs = getAuthorizedApps(user).map(function (a) { return a.slug; });
      var errors = [];

      function scrubFixture(rows) {
        if (!localFixture) return rows;
        var today = todayET();
        return (rows || []).filter(function (r) { return r.metric_date !== today; }).map(function (r) {
          var copy = Object.assign({}, r);
          copy.dau = 0;
          copy.wau = 0;
          copy.mau = 0;
          copy.d1_ret = 0;
          copy.d7_ret = 0;
          copy.d30_ret = 0;
          copy.crash_free_rate = null;
          copy.avg_rating = 0;
          copy.review_count = 0;
          copy.marketing_spend = 0;
          return copy;
        });
      }

      function aggregateSite(events) {
        var siteMap = {};
        (events || []).forEach(function (ev) {
          if (!ev.created_at) return;
          var slug = ev.app_slug || resolveSlugFromPath(ev.path);
          if (!seesAllMetrics(user) && (!slug || allowedSlugs.indexOf(slug) === -1)) return;
          var d = ymdInTimeZone(new Date(ev.created_at), TZ);
          if (!d || d < win.compareStart || d > win.end) return;
          if (!siteMap[d]) {
            siteMap[d] = {
              metric_date: d, visitors: 0, pageviews: 0, appstore_clicks: 0,
              by_app: {}, sources: {}, countries: {}, devices: {},
              _sessions: {}, _appSessions: {}
            };
          }
          var row = siteMap[d];
          if (ev.session_hash && !row._sessions[ev.session_hash]) {
            row._sessions[ev.session_hash] = true;
            row.visitors += 1;
            var src = ev.utm_source || ev.referrer_host || "Direct";
            row.sources[src] = (row.sources[src] || 0) + 1;
            if (ev.country) row.countries[ev.country] = (row.countries[ev.country] || 0) + 1;
            var dev = ev.device_type || "Desktop";
            row.devices[dev] = (row.devices[dev] || 0) + 1;
          }
          if (ev.event_type === "pageview") row.pageviews += 1;
          if (ev.event_type === "appstore_click") row.appstore_clicks += 1;
          if (slug) {
            if (!row.by_app[slug]) row.by_app[slug] = { visitors: 0, pageviews: 0, clicks: 0 };
            if (ev.event_type === "pageview") {
              row.by_app[slug].pageviews += 1;
              if (ev.session_hash && !row._appSessions[slug + "|" + ev.session_hash]) {
                row._appSessions[slug + "|" + ev.session_hash] = true;
                row.by_app[slug].visitors += 1;
              }
            }
            if (ev.event_type === "appstore_click") row.by_app[slug].clicks += 1;
          }
        });
        return Object.keys(siteMap).sort().map(function (k) {
          var row = siteMap[k];
          delete row._sessions;
          delete row._appSessions;
          return row;
        });
      }

      function keepSiteRow(r) {
        if (seesAllMetrics(user)) return true;
        return !!(r.app_slug && allowedSlugs.indexOf(r.app_slug) !== -1);
      }

      function rollupSiteDaily(dailyRows, countryRows) {
        var map = {};
        function bucket(d) {
          if (!map[d]) {
            map[d] = {
              metric_date: d, visitors: 0, pageviews: 0, appstore_clicks: 0,
              by_app: {}, sources: {}, countries: {}, devices: {},
              _nullSessions: null, _nullViews: null, _nullClicks: null,
              _total: null
            };
          }
          return map[d];
        }
        (dailyRows || []).forEach(function (r) {
          if (!keepSiteRow(r) && r.app_slug) return;
          if (!seesAllMetrics(user) && !r.app_slug) return;
          var d = r.day_et;
          if (!d || d < win.compareStart || d > win.end) return;
          var row = bucket(d);
          var sessions = Number(r.sessions || 0);
          var pv = Number(r.pageviews || 0);
          var clicks = Number(r.appstore_clicks || 0);
          // is_total rows are the whole-site daily total (distinct sessions across every page).
          if (r.is_total) {
            row._total = { sessions: sessions, pageviews: pv, clicks: clicks };
            return;
          }
          // app_slug null (not a total) = pages that belong to no app, such as the homepage.
          if (!r.app_slug) {
            row._nullSessions = sessions;
            row._nullViews = pv;
            row._nullClicks = clicks;
          } else {
            if (!row.by_app[r.app_slug]) row.by_app[r.app_slug] = { visitors: 0, pageviews: 0, clicks: 0 };
            row.by_app[r.app_slug].visitors += sessions;
            row.by_app[r.app_slug].pageviews += pv;
            row.by_app[r.app_slug].clicks += clicks;
          }
          if (r.utm_source) row.sources[r.utm_source] = (row.sources[r.utm_source] || 0) + sessions;
        });
        (countryRows || []).forEach(function (r) {
          if (!keepSiteRow(r)) return;
          var country = String(r.country || "").trim().toLowerCase();
          if (!country || country === "unknown") return;
          var d = r.day_et;
          if (!d || !map[d]) return;
          var label = country.toUpperCase();
          map[d].countries[label] = (map[d].countries[label] || 0) + Number(r.sessions || r.pageviews || 0);
        });
        return {
          rows: Object.keys(map).sort().map(function (k) {
            var row = map[k];
            if (row._total) {
              // Whole-site total from the view: distinct sessions, no double counting.
              row.visitors = row._total.sessions;
              row.pageviews = row._total.pageviews;
              row.appstore_clicks = row._total.clicks;
            } else {
              // Fallback (e.g. a non-exec who only sees their apps): non-app pages + each app.
              if (row._nullSessions != null) {
                row.visitors = row._nullSessions;
                row.pageviews = row._nullViews;
                row.appstore_clicks = row._nullClicks;
              }
              Object.keys(row.by_app).forEach(function (slug) {
                row.visitors += row.by_app[slug].visitors;
                row.pageviews += row.by_app[slug].pageviews;
                row.appstore_clicks += row.by_app[slug].clicks;
              });
            }
            delete row._nullSessions;
            delete row._nullViews;
            delete row._nullClicks;
            delete row._total;
            return row;
          })
        };
      }

      function hideIncompleteInsights(list) {
        var today = todayET();
        return (list || []).filter(function (item) {
          if (!item) return false;
          var snap = item.metrics_snapshot || null;
          if (snap && snap.completed_day === false) return false;
          var src = String(item.source || "");
          if (src !== "admin_entry" && item.insight_date === today) return false;
          return true;
        }).map(function (item) {
          var snap = item.metrics_snapshot || {};
          var headline = String(item.headline || "");
          if (snap.pct_vs_7d == null) {
            headline = headline
              .replace(/\s*\((?:up|down)\s+[0-9.,]+\s*%[^)]*\)/ig, "")
              .replace(/\b(?:up|down)\s+[0-9.,]+\s*%(?:\s+vs\s+[^.,)]*)?/ig, "")
              .replace(/\s{2,}/g, " ")
              .trim();
          }
          return Object.assign({}, item, { headline: headline });
        });
      }

      function finish(appRows, siteRows, extra) {
        extra = extra || {};
        // Percent changes only use finished days, against the same number of days before.
        // Today is never finished, and Apple can be up to three days behind.
        var yesterday = addIsoDays(todayET(), -1), oldest = addIsoDays(todayET(), -3), salesEnd = "";
        (appRows || []).forEach(function (r) {
          if (r.metric_date > salesEnd && (Number(r.downloads) || Number(r.redownloads) || Number(r.iap_purchases) || Number(r.iap_gross_revenue))) salesEnd = r.metric_date;
        });
        salesEnd = !salesEnd || salesEnd > yesterday ? yesterday : salesEnd < oldest ? oldest : salesEnd;
        function fair(rows, lastDone) {
          var split = splitWindow(rows, "metric_date", win), end = lastDone < win.end ? lastDone : win.end;
          var days = Math.round((Date.parse(end) - Date.parse(win.start)) / 864e5) + 1;
          var first = (rows || []).reduce(function (d, r) { return !d || r.metric_date < d ? r.metric_date : d; }, "");
          // Numbers that began partway through the earlier period would make growth look bigger than it is.
          var full = days > 0 && first && first <= addIsoDays(win.compareStart, 3), prevEnd = addIsoDays(win.compareStart, days - 1);
          split.done = split.current.filter(function (r) { return r.metric_date <= end; });
          split.previous = full ? split.previous.filter(function (r) { return r.metric_date <= prevEnd; }) : [];
          return split;
        }
        var appsSplit = fair(appRows, salesEnd);
        var siteSplit = fair(siteRows, yesterday);
        function splitExtra(rows) { return fair(rows || [], yesterday); }
        var fb = splitExtra(extra.fbDaily);
        var tt = splitExtra(extra.tiktokDaily);
        var yt = splitExtra(extra.ytDaily);
        var xSplit = splitExtra(extra.xDaily);
        var igSplit = splitExtra(extra.instagramDaily);
        var rdSplit = splitExtra(extra.redditDaily);
        var asSplit = splitExtra(extra.adsenseDaily);
        return {
          appDaily: appsSplit.current,
          appDailyPrev: appsSplit.previous,
          siteDaily: siteSplit.current,
          siteDailyPrev: siteSplit.previous,
          adsenseDaily: asSplit.current,
          adsenseDailyPrev: asSplit.previous,
          payouts: extra.payouts || [],
          fbDaily: fb.current,
          fbDailyPrev: fb.previous,
          fbPosts: extra.fbPosts || [],
          fbError: extra.fbError || null,
          tiktokDaily: tt.current,
          tiktokDailyPrev: tt.previous,
          tiktokVideos: extra.tiktokVideos || [],
          tiktokError: extra.tiktokError || null,
          ytDaily: yt.current,
          ytDailyPrev: yt.previous,
          ytVideos: extra.ytVideos || [],
          ytError: extra.ytError || null,
          xDaily: xSplit.current,
          xDailyPrev: xSplit.previous,
          instagramDaily: igSplit.current,
          igPosts: extra.igPosts || [],
          instagramDailyPrev: igSplit.previous,
          redditDaily: rdSplit.current,
          redditDailyPrev: rdSplit.previous,
          socialInsights: hideIncompleteInsights(extra.socialInsights),
          done: {
            appDaily: appsSplit.done, siteDaily: siteSplit.done, adsenseDaily: asSplit.done, fbDaily: fb.done, tiktokDaily: tt.done,
            ytDaily: yt.done, xDaily: xSplit.done, instagramDaily: igSplit.done, redditDaily: rdSplit.done
          },
          salesEnd: salesEnd,
          otherEnd: yesterday,
          loadedAt: new Date().toISOString(),
          window: win,
          errors: errors,
          catalogError: catalogError,
          reportingTimeZone: TZ
        };
      }

      if (!isLive) {
        var demo = getDemoMetrics();
        var st = loadDemoState();
        var appRows = scrubFixture((demo.appDaily || []).filter(function (r) {
          return allowedSlugs.indexOf(r.app_slug) !== -1;
        }));
        var siteEvents = [];
        (demo.siteDaily || []).forEach(function (row) {
          Object.keys(row.by_app || {}).forEach(function (slug) {
            var cell = row.by_app[slug];
            var sessions = cell.visitors || 0;
            for (var i = 0; i < sessions; i++) {
              siteEvents.push({
                created_at: row.metric_date + "T16:00:00Z",
                session_hash: slug + "-" + row.metric_date + "-" + i,
                event_type: "pageview",
                path: "/" + slug + "/",
                app_slug: slug,
                utm_source: null,
                referrer_host: null,
                country: null,
                device_type: "Desktop"
              });
            }
            var views = Math.max(0, (cell.pageviews || 0) - sessions);
            for (var p = 0; p < views; p++) {
              siteEvents.push({
                created_at: row.metric_date + "T16:00:00Z",
                session_hash: slug + "-" + row.metric_date + "-0",
                event_type: "pageview",
                path: "/" + slug + "/",
                app_slug: slug,
                device_type: "Desktop"
              });
            }
            for (var c = 0; c < (cell.clicks || 0); c++) {
              siteEvents.push({
                created_at: row.metric_date + "T16:00:00Z",
                session_hash: slug + "-" + row.metric_date + "-" + (c % Math.max(sessions, 1)),
                event_type: "appstore_click",
                path: "/" + slug + "/",
                app_slug: slug,
                device_type: "Desktop"
              });
            }
          });
        });
        var fbAllowed = canAccessFacebook(user);
        var ttAllowed = canAccessTikTok(user);
        var ytAllowed = canAccessYouTube(user);
        return finish(appRows, aggregateSite(siteEvents), {
          payouts: isExec(user) ? (st.payouts || []) : [],
          fbDaily: fbAllowed ? (demo.fbDaily || []) : [],
          fbPosts: fbAllowed ? (demo.fbPosts || []).slice() : [],
          tiktokDaily: ttAllowed ? (demo.tiktokDaily || []) : [],
          tiktokVideos: ttAllowed ? (demo.tiktokVideos || []).slice() : [],
          ytDaily: ytAllowed ? (demo.ytDaily || []) : [],
          ytVideos: ytAllowed ? (demo.ytVideos || []).slice() : [],
          igPosts: (demo.igPosts || []).slice(),
          xDaily: st.x_daily_overrides || [],
          socialInsights: (demo.socialInsights || []).filter(function (i) {
            return (i.channel === "facebook-guidnic" && fbAllowed) || (i.channel === "tiktok-guidnic" && ttAllowed) || (i.channel === "youtube-guidnic" && ytAllowed);
          })
        });
      }

      var sb = await ensureSupabase();
      var fetchFrom = addIsoDays(win.compareStart, -1);

      var appRes = !want("app") ? { data: [] } : await fetchAllRows(function () {
        return sb.from("app_daily_metrics").select("*").gte("metric_date", fetchFrom).order("metric_date", { ascending: true });
      });
      if (appRes.error) errors.push({ source: "App Store / AdMob", message: appRes.error.message || "Could not load daily app metrics." });

      var payoutRows = [];
      if (want("payouts") && isExec(user)) {
        var payRes = await fetchAllRows(function () {
          return sb.from("payouts").select("*").order("expected_date", { ascending: false });
        });
        if (payRes.error) errors.push({ source: "Payouts", message: payRes.error.message || "Could not load payouts." });
        else payoutRows = payRes.data || [];
      }

      async function loadSocial(allowed, table, dateCol, orderCol) {
        if (!allowed || !want("social")) return { rows: [], error: null };
        var res = await fetchAllRows(function () {
          return sb.from(table).select("*").gte(dateCol, fetchFrom).order(orderCol || dateCol, { ascending: true });
        });
        if (res.error) return { rows: [], error: res.error.message || (table + " is not available.") };
        return { rows: res.data || [], error: null };
      }

      var fb = await loadSocial(canAccessFacebook(user), "fb_page_daily_metrics", "metric_date");
      var tt = await loadSocial(canAccessTikTok(user), "tiktok_account_daily_metrics", "metric_date");
      var yt = await loadSocial(canAccessYouTube(user), "yt_channel_daily_metrics", "metric_date");
      async function loadOptionalDaily(table, group) {
        if (!want(group || "social")) return [];
        try {
          var res = await fetchAllRows(function () {
            return sb.from(table).select("*").gte("metric_date", fetchFrom).order("metric_date", { ascending: true });
          });
          if (res.error) return [];
          return res.data || [];
        } catch (e) {
          return [];
        }
      }
      var xDaily = await loadOptionalDaily("x_account_daily_metrics");
      var instagramDaily = await loadOptionalDaily("instagram_account_daily_metrics");
      var redditDaily = await loadOptionalDaily("reddit_account_daily_metrics");
      var adsenseDaily = seesAllMetrics(user) ? await loadOptionalDaily("adsense_daily_metrics", "adsense") : [];
      if (fb.error) errors.push({ source: "Meta", message: fb.error });
      if (tt.error) errors.push({ source: "TikTok", message: tt.error });
      if (yt.error) errors.push({ source: "YouTube", message: yt.error });

      var fbPosts = [], tiktokVideos = [], ytVideos = [];
      if (want("posts") && canAccessFacebook(user)) {
        var fbP = await fetchAllRows(function () {
          return sb.from("fb_post_metrics").select("*").order("published_at", { ascending: false });
        });
        if (!fbP.error) fbPosts = (fbP.data || []).slice(0, 80);
      }
      if (want("posts") && canAccessTikTok(user)) {
        var ttV = await fetchAllRows(function () {
          return sb.from("tiktok_video_metrics").select("*").order("published_at", { ascending: false });
        });
        if (!ttV.error) tiktokVideos = (ttV.data || []).slice(0, 120);
      }
      if (want("posts") && canAccessYouTube(user)) {
        var ytV = await fetchAllRows(function () {
          // Only Guidnic-era uploads; the channel also holds 2010-2014 tutorials that would otherwise top every list.
          return sb.from("yt_video_metrics").select("*").gte("published_at", "2026-12-01T00:00:00Z").order("published_at", { ascending: false });
        });
        if (!ytV.error) ytVideos = (ytV.data || []).slice(0, 120);
      }

      // Who may read these is decided in the database; without access it simply comes back empty.
      var igPosts = [];
      if (want("posts")) {
        var igP = await fetchAllRows(function () {
          return sb.from("ig_post_metrics").select("*").order("published_at", { ascending: false });
        });
        if (!igP.error) igPosts = (igP.data || []).slice(0, 120);
      }

      var socialInsights = [];
      if (want("posts") && canAccessAnySocial(user)) {
        var insRes = await fetchAllRows(function () {
          return sb.from("social_daily_insights").select("*").order("insight_date", { ascending: false });
        });
        if (insRes.error) errors.push({ source: "Social insights", message: insRes.error.message || "Could not load insights." });
        else socialInsights = insRes.data || [];
      }

      var dayRes = !want("site") ? { data: [] } : await fetchAllRows(function () {
        return sb.from("site_events_daily").select("*").gte("day_et", fetchFrom).order("day_et", { ascending: true });
      });
      var countryRes = !want("site") || opts.only ? { data: [] } : await fetchAllRows(function () {
        return sb.from("site_events_country_daily").select("*").gte("day_et", fetchFrom).order("day_et", { ascending: true });
      });
      if (dayRes.error) errors.push({ source: "guidnic.com", message: dayRes.error.message || "Could not load website visits." });
      if (countryRes.error) errors.push({ source: "Visitor countries", message: countryRes.error.message || "Could not load visitor countries." });
      var rolled = rollupSiteDaily(dayRes.error ? [] : dayRes.data, countryRes.error ? [] : countryRes.data);

      return finish(appRes.data || [], rolled.rows, {
        payouts: payoutRows,
        adsenseDaily: adsenseDaily,
        fbDaily: fb.rows, fbPosts: fbPosts, fbError: fb.error,
        tiktokDaily: tt.rows, tiktokVideos: tiktokVideos, tiktokError: tt.error,
        ytDaily: yt.rows, ytVideos: ytVideos, ytError: yt.error,
        xDaily: xDaily, instagramDaily: instagramDaily, igPosts: igPosts, redditDaily: redditDaily,
        socialInsights: socialInsights
      });
    },

    triggerSocialSync: async function (user, source, days) {
      if (!isCEO(user)) throw new Error("Only the CEO can trigger a live sync.");
      var sources = Array.isArray(source) ? source.filter(Boolean) : (source ? [source] : []);
      if (!sources.length) throw new Error("No social source specified for sync.");
      if (!isLive) {
        return {
          ok: true,
          results: sources.map(function (s) {
            return { source: s, note: "Preview Mode sample data refreshed." };
          })
        };
      }
      var sb = await ensureSupabase();
      var res = await sb.functions.invoke("sync-metrics", {
        body: { days: days || 14, sources: sources }
      });
      if (res.error) throw await edgeFnError(res.error, "Could not reach sync-metrics Edge Function.");
      if (res.data && res.data.error) throw new Error(res.data.error);
      return res.data;
    },

    triggerMetaSync: async function (user, days) {
      return Portal.triggerSocialSync(user, "facebook", days);
    },

    saveSocialDailyEntry: async function (user, channel, entry) {
      if (!canAdminSocialChannel(user, channel)) {
        throw new Error("Admin access to this channel is required to add daily metrics & insights.");
      }
      var date = String(entry.metric_date || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Please select a valid date (YYYY-MM-DD).");
      var isFb = channel === "facebook-guidnic";
      var isYt = channel === "youtube-guidnic";
      var isX = channel === "x-guidnic";
      if (isX && date > todayET()) throw new Error("Pick today or an earlier date.");

      if (!isLive) {
        var st = loadDemoState();
        if (entry.save_metrics) {
          if (isX) {
            var xOld = (st.x_daily_overrides || []).filter(function (r) { return r.metric_date === date; })[0];
            st.x_daily_overrides = (st.x_daily_overrides || []).filter(function (r) { return r.metric_date !== date; });
            st.x_daily_overrides.push(Object.assign({ followers: null, posts: null, views: null, engagement: null }, xOld, entry.metrics, { metric_date: date }));
          } else if (isFb) {
            st.fb_daily_overrides = (st.fb_daily_overrides || []).filter(function (r) { return r.metric_date !== date; });
            st.fb_daily_overrides.push({
              metric_date: date, page_id: "840892329111457", page_name: "Guidnic",
              views: Number(entry.views || 0), organic_views: Number(entry.views || 0), paid_views: 0,
              reach: Number(entry.reach || 0), page_visits: Number(entry.page_visits || 0),
              engagements: Number(entry.engagements || 0), video_views: Number(entry.video_views || 0),
              video_watch_seconds: Number(entry.video_watch_seconds || 0),
              followers_total: Number(entry.followers_total || 0), new_follows: Number(entry.new_follows || 0),
              unfollows: Number(entry.unfollows || 0), link_clicks: Number(entry.link_clicks || 0),
              ad_spend: Number(entry.ad_spend || 0), ad_clicks: 0
            });
          } else if (isYt) {
            st.yt_daily_overrides = (st.yt_daily_overrides || []).filter(function (r) { return r.metric_date !== date; });
            st.yt_daily_overrides.push({
              metric_date: date, channel_id: CFG.YOUTUBE_CHANNEL_ID || "UCHgoIXxAlqRX3Q0WJLpw2jw", channel_title: "Guidnic",
              views: Number(entry.views || 0), shorts_views: Number(entry.shorts_views || 0),
              watch_minutes: Number(entry.watch_minutes || 0), avg_view_seconds: Number(entry.avg_view_seconds || 0),
              likes: Number(entry.likes || 0), comments: Number(entry.comments || 0), shares: Number(entry.shares || 0),
              subscribers_total: Number(entry.subscribers_total || 0),
              subscribers_gained: Number(entry.subscribers_gained || 0), subscribers_lost: Number(entry.subscribers_lost || 0)
            });
          } else {
            st.tiktok_daily_overrides = (st.tiktok_daily_overrides || []).filter(function (r) { return r.metric_date !== date; });
            st.tiktok_daily_overrides.push({
              metric_date: date, account_handle: "@guidnic7", display_name: "Guidnic",
              views: Number(entry.views || 0), profile_views: Number(entry.profile_views || 0),
              likes: Number(entry.likes || 0), comments: Number(entry.comments || 0),
              shares: Number(entry.shares || 0), saves: Number(entry.saves || 0),
              followers_total: Number(entry.followers_total || 0), new_follows: Number(entry.new_follows || 0),
              avg_watch_seconds: Number(entry.avg_watch_seconds || 0), full_watch_rate: Number(entry.full_watch_rate || 0)
            });
          }
        }
        if (entry.headline && entry.summary) {
          st.social_insights_custom = (st.social_insights_custom || []).filter(function (i) {
            return !(i.channel === channel && i.insight_date === date && i.source === "admin_entry");
          });
          st.social_insights_custom.unshift({
            id: "ins-" + Date.now(), channel: channel, insight_date: date, source: "admin_entry",
            headline: entry.headline.trim(), summary: entry.summary.trim(),
            top_game: entry.top_game || "studio", action_item: (entry.action_item || "").trim(),
            author_name: user.full_name
          });
        }
        saveDemoState(st);
        return { ok: true };
      }

      var sb = await ensureSupabase();
      var metrics = entry.metrics || {};
      function takeMetrics(keys, kind) {
        var out = {};
        keys.forEach(function (key) {
          if (!Object.prototype.hasOwnProperty.call(metrics, key)) return;
          var raw = metrics[key];
          if (raw === "" || raw == null) return;
          var n = Number(raw);
          if (!isFinite(n)) return;
          out[key] = kind === "int" ? Math.max(0, Math.round(n)) : Number(Math.max(0, n).toFixed(2));
        });
        return out;
      }
      if (entry.save_metrics && Object.keys(metrics).length) {
        var nowIso = new Date().toISOString();
        if (isFb) {
          var fbRow = Object.assign({
            metric_date: date,
            page_id: "840892329111457",
            page_name: "Guidnic",
            updated_at: nowIso
          }, takeMetrics(["views", "reach", "page_visits", "engagements", "video_views", "followers_total", "new_follows", "unfollows", "link_clicks"], "int"), takeMetrics(["ad_spend"], "num"));
          var fbSave = await sb.from("fb_page_daily_metrics").upsert(fbRow, { onConflict: "metric_date,page_id" });
          if (fbSave.error) throw fbSave.error;
        } else if (isX) {
          var xRow = Object.assign({ metric_date: date, updated_at: nowIso }, takeMetrics(["followers", "posts", "views", "engagement"], "int"));
          var xSave = await sb.from("x_account_daily_metrics").upsert(xRow, { onConflict: "metric_date" });
          if (xSave.error) throw xSave.error;
        } else if (isYt) {
          var ytRow = Object.assign({
            metric_date: date,
            channel_id: CFG.YOUTUBE_CHANNEL_ID || "UCHgoIXxAlqRX3Q0WJLpw2jw",
            channel_title: "Guidnic",
            updated_at: nowIso
          }, takeMetrics(["views", "shorts_views", "likes", "comments", "shares", "subscribers_total", "subscribers_gained", "subscribers_lost"], "int"), takeMetrics(["watch_minutes", "avg_view_seconds"], "num"));
          var ytSave = await sb.from("yt_channel_daily_metrics").upsert(ytRow, { onConflict: "metric_date,channel_id" });
          if (ytSave.error) throw ytSave.error;
        } else {
          var ttRow = Object.assign({
            metric_date: date,
            account_handle: "@guidnic7",
            display_name: "Guidnic",
            updated_at: nowIso
          }, takeMetrics(["views", "profile_views", "likes", "comments", "shares", "saves", "followers_total", "new_follows"], "int"), takeMetrics(["avg_watch_seconds", "full_watch_rate"], "num"));
          var ttSave = await sb.from("tiktok_account_daily_metrics").upsert(ttRow, { onConflict: "metric_date,account_handle" });
          if (ttSave.error) throw ttSave.error;
        }
      }

      if (entry.headline && entry.summary) {
        var insRow = {
          channel: channel,
          insight_date: date,
          source: "admin_entry",
          headline: entry.headline.trim(),
          summary: entry.summary.trim(),
          top_game: entry.top_game || "studio",
          action_item: (entry.action_item || "").trim(),
          author_id: user.id,
          author_name: user.full_name,
          updated_at: new Date().toISOString()
        };
        var insSave = await sb.from("social_daily_insights").upsert(insRow, { onConflict: "channel,insight_date,source" });
        if (insSave.error) throw insSave.error;
      }

      return { ok: true };
    },

    /* ---------- Reports CRUD ---------- */
    fetchReports: async function (user) {
      if (!isLive) {
        var st = loadDemoState();
        return st.reports.filter(function (r) { return canReadReport(user, r); });
      }
      var sb = await ensureSupabase();
      var res = await fetchAllRows(function () {
        return sb
          .from("reports")
          .select("*, author:profiles!reports_author_id_fkey(full_name, role, job_code), report_reads(user_id, read_at, reader:profiles!report_reads_user_id_fkey(full_name, role)), report_comments(id, body, created_at, commenter:profiles!report_comments_author_id_fkey(full_name, role))")
          .order("created_at", { ascending: false });
      }, 2000);
      if (res.error) throw new Error(res.error.message || "Could not load reports.");
      return (res.data || []).map(function (r) {
        return {
          id: r.id,
          author_id: r.author_id,
          author_name: r.author ? r.author.full_name : "Team Member",
          author_role: r.author ? r.author.role : "manager",
          author_job_code: r.author ? r.author.job_code : "",
          title: r.title,
          body: r.body,
          priority: r.priority,
          target_job_codes: r.target_job_codes || [],
          app_slug: r.app_slug || "",
          created_at: r.created_at,
          reads: (r.report_reads || []).map(function (rr) {
            return {
              user_id: rr.user_id,
              name: rr.reader ? rr.reader.full_name : "User",
              role: rr.reader ? rr.reader.role : "",
              read_at: rr.read_at
            };
          }),
          comments: (r.report_comments || []).map(function (c) {
            return {
              id: c.id,
              author_name: c.commenter ? c.commenter.full_name : "User",
              author_role: c.commenter ? c.commenter.role : "",
              body: c.body,
              created_at: c.created_at
            };
          })
        };
      });
    },

    createReport: async function (user, payload) {
      if (!isLive) {
        var st = loadDemoState();
        var rep = {
          id: "rep-" + Date.now(),
          author_id: user.id,
          author_name: user.full_name,
          author_role: user.role,
          author_job_code: user.job_code,
          title: payload.title.trim(),
          body: payload.body.trim(),
          priority: payload.priority || "FYI",
          target_job_codes: payload.target_job_codes.length ? payload.target_job_codes : ["EXEC-ALL"],
          app_slug: payload.app_slug || "",
          created_at: new Date().toISOString(),
          reads: [{ user_id: user.id, name: user.full_name, role: user.role, read_at: new Date().toISOString() }],
          comments: []
        };
        st.reports.unshift(rep);
        st.audit_logs.unshift({
          id: "aud-" + Date.now(),
          actor: user.full_name + " (" + CFG.ROLES[user.role].label + ")",
          action: "Published Report",
          details: rep.title + " -> " + rep.target_job_codes.join(", "),
          created_at: new Date().toISOString()
        });
        saveDemoState(st);
        return rep;
      }
      var sb = await ensureSupabase();
      // Make the id here and insert WITHOUT .select(): the reports SELECT policy looks the
      // row up by id (can_read_report), which can't see a row still being inserted, so
      // "insert ... returning" was refused with "new row violates row-level security policy".
      var row = {
        id: window.crypto.randomUUID(),
        author_id: user.id,
        title: payload.title.trim(),
        body: payload.body.trim(),
        priority: payload.priority || "FYI",
        target_job_codes: payload.target_job_codes && payload.target_job_codes.length ? payload.target_job_codes : ["EXEC-ALL"],
        app_slug: payload.app_slug || null
      };
      var res = await sb.from("reports").insert(row);
      if (res.error) throw res.error;
      await sb.from("report_reads").upsert({ report_id: row.id, user_id: user.id });
      row.created_at = new Date().toISOString();
      return row;
    },

    markReportRead: async function (user, reportId) {
      if (!isLive) {
        var st = loadDemoState();
        var rep = st.reports.find(function (r) { return r.id === reportId; });
        if (rep && !rep.reads.some(function (x) { return x.user_id === user.id; })) {
          rep.reads.push({ user_id: user.id, name: user.full_name, role: user.role, read_at: new Date().toISOString() });
          saveDemoState(st);
        }
        return;
      }
      var sb = await ensureSupabase();
      await sb.from("report_reads").upsert({ report_id: reportId, user_id: user.id, read_at: new Date().toISOString() });
    },

    addReportComment: async function (user, reportId, body) {
      if (!isLive) {
        var st = loadDemoState();
        var rep = st.reports.find(function (r) { return r.id === reportId; });
        if (!rep) return;
        rep.comments.push({
          id: "cmt-" + Date.now(),
          author_name: user.full_name,
          author_role: user.role,
          body: body.trim(),
          created_at: new Date().toISOString()
        });
        saveDemoState(st);
        return;
      }
      var sb = await ensureSupabase();
      var res = await sb.from("report_comments").insert({
        report_id: reportId,
        author_id: user.id,
        body: body.trim()
      });
      if (res.error) throw res.error;
    },

    /* ---------- CEO / Delegated Account Admin ---------- */
    fetchTeamAndAudit: async function (user) {
      if (!canManageAccounts(user)) throw new Error("Account management permission required (CEO or delegated admin).");
      if (!isLive) {
        var st = loadDemoState();
        return { users: st.users, audit_logs: st.audit_logs };
      }
      var sb = await ensureSupabase();
      var pRes = await sb.from("profiles").select("*").order("role", { ascending: true });
      var aRes = await sb.from("manager_app_assignments").select("*");
      var fRes = await sb.from("manager_full_metrics").select("user_id,enabled");
      var fullOn = {};
      (fRes.data || []).forEach(function (r) { fullOn[r.user_id] = r.enabled; });
      var lRes = await fetchAllRows(function () {
        return sb.from("audit_logs_security").select("*").order("created_at", { ascending: false });
      }, 400);
      var sRes = await fetchAllRows(function () {
        return sb.from("audit_logs_system").select("*").order("created_at", { ascending: false });
      }, 200);
      var byUser = {};
      (aRes.data || []).forEach(function (r) {
        if (!byUser[r.user_id]) byUser[r.user_id] = [];
        byUser[r.user_id].push(r.app_slug);
      });
      var users = (pRes.data || []).map(function (p) {
        return {
          id: p.user_id,
          email: p.email,
          guidnic_email: p.guidnic_email || "",
          email_routing_status: p.email_routing_status || "manual_dns",
          full_name: p.full_name,
          role: p.role,
          job_code: p.job_code,
          can_manage_accounts: Boolean(p.role === "ceo" || p.can_manage_accounts),
          assigned_apps: p.role === "manager" ? (byUser[p.user_id] || []) : allAssignableSlugs(),
          full_metrics: p.role === "manager" && Boolean(fullOn[p.user_id]),
          active: p.active,
          last_login_at: p.last_login_at
        };
      });
      var auditError = lRes.error ? (lRes.error.message || "Could not load the security audit.") : null;
      if (sRes.error) auditError = (auditError ? auditError + " " : "") + (sRes.error.message || "Could not load the sync log.");
      return {
        users: users,
        audit_logs: lRes.data || [],
        sync_logs: sRes.data || [],
        audit_error: auditError
      };
    },

    setManagerFullMetrics: async function (actor, userId, on) {
      if (!isCEO(actor)) throw new Error("Only the CEO can change full site metrics.");
      if (!isLive) {
        var st = loadDemoState();
        st.users.forEach(function (u) { if (u.id === userId) u.full_metrics = on; });
        saveDemoState(st);
        return;
      }
      var sb = await ensureSupabase();
      var res = await sb.from("manager_full_metrics").upsert({ user_id: userId, enabled: on, updated_at: new Date().toISOString(), updated_by: actor.id }, { onConflict: "user_id" });
      if (res.error) throw new Error(res.error.message || "Could not change the switch.");
    },

    defaultEmailForJobCode: function (jobCode) {
      var found = (CFG.JOB_CODES || []).find(function (j) { return j.code === jobCode; });
      return (found && found.defaultEmail) || "";
    },

    saveTeamMember: async function (actor, member) {
      if (!canManageAccounts(actor)) throw new Error("Account management permission required.");
      if (!isCEO(actor) && member.role === "ceo") {
        throw new Error("Only the CEO can assign or modify the CEO role.");
      }
      var titledEmail = (member.guidnic_email || Portal.defaultEmailForJobCode(member.job_code) || "").trim().toLowerCase();

      if (!isLive) {
        var st = loadDemoState();
        var existing = st.users.find(function (u) { return u.id === member.id; });
        if (existing && existing.role === "ceo" && !isCEO(actor)) {
          throw new Error("Only the CEO can modify the CEO account.");
        }
        var apps = member.role === "manager" ? (member.assigned_apps || []) : allAssignableSlugs();
        var allowManage = existing ? Boolean(existing.can_manage_accounts) : false;
        if (isCEO(actor) && typeof member.can_manage_accounts === "boolean") {
          allowManage = member.role === "ceo" ? true : member.can_manage_accounts;
        }
        // Automatically transfer titled @guidnic.com email from any previous holder
        var prevHolder = null;
        if (titledEmail && member.active !== false) {
          prevHolder = st.users.find(function (u) {
            return u.guidnic_email && u.guidnic_email.toLowerCase() === titledEmail && (!existing || u.id !== existing.id);
          });
          if (prevHolder) {
            prevHolder.guidnic_email = "";
            prevHolder.email_routing_status = "disabled";
          }
        }
        var actorLabel = actor.full_name + " (" + (CFG.ROLES[actor.role] ? CFG.ROLES[actor.role].label : actor.role) + ")";
        if (existing) {
          existing.full_name = member.full_name;
          existing.role = member.role;
          existing.job_code = member.job_code;
          existing.guidnic_email = titledEmail;
          existing.email_routing_status = titledEmail && member.active ? "active" : "disabled";
          existing.assigned_apps = apps;
          existing.can_manage_accounts = allowManage;
          existing.active = member.active;
          st.audit_logs.unshift({
            id: "aud-" + Date.now(),
            actor: actorLabel,
            action: prevHolder ? "Moved " + titledEmail + " from " + prevHolder.full_name + " to " + member.full_name : "Updated access for " + member.full_name,
            details: member.role.toUpperCase() + " · " + member.job_code + (titledEmail ? " · " + titledEmail + " -> " + existing.email : "") + (member.role === "manager" ? " · Apps: " + (apps.join(", ") || "None") : " · All Apps"),
            created_at: new Date().toISOString()
          });
        } else {
          if (st.users.some(function (u) { return u.email.toLowerCase() === member.email.trim().toLowerCase(); })) {
            throw new Error("An account with that email already exists.");
          }
          st.users.push({
            id: "usr-" + Date.now(),
            email: member.email.trim().toLowerCase(),
            guidnic_email: titledEmail,
            email_routing_status: titledEmail ? "active" : "disabled",
            full_name: member.full_name.trim(),
            role: member.role,
            job_code: member.job_code,
            assigned_apps: apps,
            can_manage_accounts: allowManage,
            active: true,
            last_login_at: null
          });
          st.audit_logs.unshift({
            id: "aud-" + Date.now(),
            actor: actorLabel,
            action: prevHolder ? "Created " + member.full_name + " & moved " + titledEmail + " from " + prevHolder.full_name : "Created account for " + member.full_name,
            details: member.email + " (" + member.role.toUpperCase() + " / " + member.job_code + (titledEmail ? " · " + titledEmail : "") + ")",
            created_at: new Date().toISOString()
          });
        }
        saveDemoState(st);
        return;
      }

      var sb = await ensureSupabase();
      var fnBody = member.id
        ? {
            action: "update_member",
            user_id: member.id,
            full_name: member.full_name.trim(),
            role: member.role,
            job_code: member.job_code,
            guidnic_email: titledEmail,
            assigned_apps: member.role === "manager" ? (member.assigned_apps || []) : [],
            can_manage_accounts: isCEO(actor) ? Boolean(member.can_manage_accounts) : undefined,
            active: Boolean(member.active)
          }
        : {
            action: "create",
            email: member.email.trim().toLowerCase(),
            full_name: member.full_name.trim(),
            role: member.role,
            job_code: member.job_code,
            guidnic_email: titledEmail,
            assigned_apps: member.role === "manager" ? (member.assigned_apps || []) : [],
            can_manage_accounts: isCEO(actor) ? Boolean(member.can_manage_accounts) : false
          };

      var fnRes = await sb.functions.invoke("create-team-account", { body: fnBody });
      if (fnRes.error) {
        throw await edgeFnError(fnRes.error, "Edge Function error — make sure the updated `create-team-account` function is deployed.");
      }
      if (fnRes.data && fnRes.data.error) {
        throw new Error(fnRes.data.error);
      }
      return fnRes.data;
    },

    syncMemberEmail: async function (actor, userId, guidnicEmail) {
      if (!canManageAccounts(actor)) throw new Error("Account management permission required.");
      if (!isLive) return { ok: true, status: "active", note: "Preview Mode: forwarding active." };
      var sb = await ensureSupabase();
      var res = await sb.functions.invoke("create-team-account", {
        body: { action: "sync_email", user_id: userId, guidnic_email: guidnicEmail }
      });
      if (res.error) throw await edgeFnError(res.error, "Could not sync email routing.");
      if (res.data && res.data.error) throw new Error(res.data.error);
      return res.data;
    },

    /* ---------- Report Archives (weekly per-app catalog; CEO-controlled access) ---------- */
    archiveScopes: function () {
      return [{ scope: "website", name: "Guidnic.com Website & General" }].concat(
        currentApps().map(function (a) { return { scope: a.slug, name: a.name }; }),
        (CFG.CHANNELS || []).map(function (c) { return { scope: c.slug, name: c.name }; })
      );
    },

    hasArchiveAccess: async function (user) {
      if (!user) return false;
      if (isCEO(user)) return true;
      if (!isLive) {
        var st = loadDemoState();
        return (st.archive_access || []).some(function (g) { return g.user_id === user.id; });
      }
      var sb = await ensureSupabase();
      var res = await sb.from("report_archive_access").select("scope").eq("user_id", user.id).limit(1);
      return !res.error && res.data && res.data.length > 0;
    },

    fetchArchives: async function (user) {
      if (!isLive) {
        var st = loadDemoState();
        var grants = (st.archive_access || []).filter(function (g) { return g.user_id === user.id; }).map(function (g) { return g.scope; });
        return (st.report_archives || []).filter(function (a) {
          return isCEO(user) || grants.indexOf("*") !== -1 || grants.indexOf(a.scope) !== -1;
        }).map(function (a) { var c = Object.assign({}, a); delete c.content_md; return c; });
      }
      var sb = await ensureSupabase();
      var res = await sb.from("report_archives")
        .select("id, scope, scope_name, week_start, week_end, title, report_count, reply_count, action_needed_count, confidential_count, generated_at, generated_by")
        .order("week_start", { ascending: false })
        .order("scope_name", { ascending: true });
      if (res.error) throw res.error;
      return res.data || [];
    },

    fetchArchiveDoc: async function (user, id) {
      if (!isLive) {
        var st = loadDemoState();
        var doc = (st.report_archives || []).find(function (a) { return a.id === id; });
        if (!doc) throw new Error("Archive not found or you don't have access.");
        return doc;
      }
      var sb = await ensureSupabase();
      var res = await sb.from("report_archives").select("*").eq("id", id).maybeSingle();
      if (res.error) throw res.error;
      if (!res.data) throw new Error("Archive not found or you don't have access.");
      return res.data;
    },

    // CEO only: run the catalog agent now for the week containing weekDate (YYYY-MM-DD), or last week if empty.
    runReportCatalog: async function (user, weekDate) {
      if (!isCEO(user)) throw new Error("Only the CEO can run the report catalog.");
      if (!isLive) {
        var st = loadDemoState();
        var base = weekDate ? new Date(weekDate + "T12:00:00") : new Date(Date.now() - 7 * 86400000);
        var monday = new Date(base); monday.setDate(base.getDate() - ((base.getDay() + 6) % 7)); monday.setHours(0, 0, 0, 0);
        var next = new Date(monday); next.setDate(monday.getDate() + 7);
        var sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
        var ymd = function (d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
        var groups = {};
        (st.reports || []).forEach(function (r) {
          var t = new Date(r.created_at);
          if (t >= monday && t < next) { var k = r.app_slug || "website"; (groups[k] = groups[k] || []).push(r); }
        });
        st.report_archives = st.report_archives || [];
        var written = 0;
        Object.keys(groups).forEach(function (scope) {
          var list = groups[scope].sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
          var meta = scope === "website" ? { name: "Guidnic.com Website & General" } : (currentApps().find(function (a) { return a.slug === scope; }) || { name: scope });
          var replies = list.reduce(function (n, r) { return n + (r.comments || []).length; }, 0);
          var cnt = function (p) { return list.filter(function (r) { return r.priority === p; }).length; };
          var md = "# " + meta.name + " — Weekly Report Catalog\n\n**Week:** " + monday.toDateString() + " – " + sunday.toDateString() +
            "\n\n_Compiled by the Report Catalog Agent (run by CEO) — Preview Mode._\n\n## Summary\n\n- Reports: " + list.length +
            " (Action Needed: " + cnt("Action Needed") + " · Confidential: " + cnt("Confidential") + " · FYI: " + cnt("FYI") + ")\n- Replies: " + replies +
            "\n\n## Reports\n\n" + list.map(function (r) {
              return "### " + r.title + "\n\n**" + r.priority + "** · " + r.author_name + " (" + String(r.author_role).toUpperCase() + " · " + r.author_job_code + ") · " +
                new Date(r.created_at).toLocaleString() + "\n\nAudience: " + (r.target_job_codes || []).join(", ") + "\n\n" + r.body + "\n" +
                ((r.comments || []).length ? "\n#### Replies\n\n" + r.comments.map(function (c) { return "- **" + c.author_name + "** (" + new Date(c.created_at).toLocaleString() + "): " + c.body; }).join("\n") + "\n" : "") + "\n---\n";
            }).join("\n");
          var doc = {
            id: "arc-" + scope + "-" + ymd(monday), scope: scope, scope_name: meta.name, week_start: ymd(monday), week_end: ymd(sunday),
            title: meta.name + " — Week of " + monday.toDateString().slice(4), content_md: md, report_count: list.length, reply_count: replies,
            action_needed_count: cnt("Action Needed"), confidential_count: cnt("Confidential"), generated_at: new Date().toISOString(),
            generated_by: "Report Catalog Agent (run by CEO)"
          };
          st.report_archives = st.report_archives.filter(function (a) { return a.id !== doc.id; });
          st.report_archives.unshift(doc);
          written++;
        });
        st.report_archives.sort(function (a, b) { return a.week_start < b.week_start ? 1 : -1; });
        saveDemoState(st);
        return written;
      }
      var sb = await ensureSupabase();
      var res = await sb.rpc("catalog_reports_week", { p_week_start: weekDate || null });
      if (res.error) throw new Error(res.error.message || "Could not run the report catalog. Make sure the archives SQL has been run.");
      return res.data;
    },

    fetchArchiveAccess: async function (user) {
      if (!isCEO(user)) throw new Error("Only the CEO can manage archive access.");
      if (!isLive) return (loadDemoState().archive_access || []).slice();
      var sb = await ensureSupabase();
      var res = await sb.from("report_archive_access").select("user_id, scope, granted_at");
      if (res.error) throw res.error;
      return res.data || [];
    },

    setArchiveAccess: async function (user, targetUserId, scope, allowed) {
      if (!isCEO(user)) throw new Error("Only the CEO can manage archive access.");
      if (!isLive) {
        var st = loadDemoState();
        st.archive_access = (st.archive_access || []).filter(function (g) { return !(g.user_id === targetUserId && g.scope === scope); });
        if (allowed) st.archive_access.push({ user_id: targetUserId, scope: scope, granted_at: new Date().toISOString() });
        saveDemoState(st);
        return;
      }
      var sb = await ensureSupabase();
      var res = allowed
        ? await sb.from("report_archive_access").upsert({ user_id: targetUserId, scope: scope, granted_by: user.id }, { onConflict: "user_id,scope", ignoreDuplicates: true })
        : await sb.from("report_archive_access").delete().eq("user_id", targetUserId).eq("scope", scope);
      if (res.error) throw res.error;
    },

    // CEO ONLY: set a team member's password directly (no email needed).
    // The server re-checks that the caller is the CEO; this check only hides the UI path.
    setMemberPassword: async function (actor, userId, newPassword) {
      if (!isCEO(actor)) throw new Error("Only the CEO can set another account's password.");
      if (!newPassword || newPassword.length < 8) throw new Error("Password must be at least 8 characters.");
      if (!isLive) return { ok: true };
      var sb = await ensureSupabase();
      var res = await sb.functions.invoke("create-team-account", {
        body: { action: "set_password", user_id: userId, password: newPassword }
      });
      if (res.error) throw await edgeFnError(res.error, "Could not set the password. Make sure the updated `create-team-account` function is deployed.");
      if (res.data && res.data.error) throw new Error(res.data.error);
      return res.data;
    },

    /* ---------- Privacy-First Site Visit & App Store Click Beacon ---------- */
    logSiteEvent: function (eventType, appSlug) {
      try {
        if (window.location.pathname.indexOf("/portal/") === 0) return;
        if (isInternalVisitor()) return;
        if (!appSlug) appSlug = resolveSlugFromPath(window.location.pathname);
        var sid = sessionStorage.getItem("guidnic_sid");
        if (!sid) {
          sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
          sessionStorage.setItem("guidnic_sid", sid);
        }
        var refHost = "";
        try {
          if (document.referrer) {
            var u = new URL(document.referrer);
            if (u.hostname !== window.location.hostname) refHost = u.hostname;
          }
        } catch (e) {}
        var params = new URLSearchParams(window.location.search);
        var utmSrc = params.get("utm_source");
        var utmCamp = params.get("utm_campaign");
        try {
          if (utmSrc) sessionStorage.setItem("guidnic_utm_source", utmSrc.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32));
          else utmSrc = sessionStorage.getItem("guidnic_utm_source") || null;
          if (utmCamp) sessionStorage.setItem("guidnic_utm_campaign", utmCamp.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40));
          else utmCamp = sessionStorage.getItem("guidnic_utm_campaign") || null;
        } catch (e) {}
        var ua = navigator.userAgent || "";
        // Same rules as webgame-analytics.js. iPadOS Safari calls itself a Mac, hence the touch check.
        var deviceType = /iPad/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad"
          : /Android/i.test(ua) ? "Android" : /iPhone|iPod/i.test(ua) ? "iPhone" : /Mobile/i.test(ua) ? "Other phone" : "Desktop";
        var payload = {
          p_session_hash: sid,
          p_event_type: eventType,
          p_path: window.location.pathname || "/",
          p_app_slug: appSlug || null,
          p_referrer_host: refHost || null,
          p_utm_source: utmSrc || null,
          p_utm_campaign: utmCamp || null,
          p_device_type: deviceType
        };

        if (!isLive) {
          var list = JSON.parse(localStorage.getItem(SITE_LOCAL_EVENTS_KEY) || "[]");
          list.push({ event_type: eventType, app_slug: appSlug || null, path: payload.p_path, ts: Date.now() });
          if (list.length > 200) list = list.slice(-200);
          localStorage.setItem(SITE_LOCAL_EVENTS_KEY, JSON.stringify(list));
          return;
        }
        ensureSupabase().then(function (sb) {
          // supabase-js query builders only send the request once awaited / .then()-ed
          if (sb) sb.rpc("log_site_event", payload).then(function () {}, function () {});
        });
      } catch (e) {}
    },

    /* ---------- Quick App Summary for In-Page Exec Snapshot Bar ---------- */
    getAppQuickSummary: async function (user, slug) {
      if (!canAccessApp(user, slug)) return null;
      var data = await Portal.fetchAnalytics(user, 30);
      var rows = data.appDaily.filter(function (r) { return r.app_slug === slug; });
      if (!rows.length) return null;
      var dl = 0, adRev = 0, iapNet = 0, imps = 0, dauSum = 0, dauN = 0, d1Sum = 0, d1N = 0;
      rows.forEach(function (r) {
        dl += Number(r.downloads || 0);
        adRev += Number(r.ad_revenue || 0);
        iapNet += Number(r.iap_net_revenue || 0);
        imps += Number(r.ad_impressions || 0);
        var dau = Number(r.dau || 0);
        var d1 = Number(r.d1_ret || 0);
        if (dau > 0) { dauSum += dau; dauN += 1; }
        if (d1 > 0) { d1Sum += d1; d1N += 1; }
      });
      return {
        downloads30d: dl,
        totalNet30d: +(adRev + iapNet).toFixed(2),
        adRev30d: +adRev.toFixed(2),
        iapNet30d: +iapNet.toFixed(2),
        impressions30d: imps,
        avgDau: dauN ? Math.round(dauSum / dauN) : null,
        avgD1: d1N ? +(d1Sum / d1N).toFixed(1) : null
      };
    },

    updatePayoutStatus: async function (user, payoutId, status) {
      if (!isCEO(user)) throw new Error("Only the CEO can update payout status.");
      if (["Pending", "Processing", "Paid"].indexOf(status) === -1) throw new Error("Invalid payout status.");
      if (!isLive) return true;
      var sb = await ensureSupabase();
      var res = await sb.from("payouts").update({ status: status, updated_at: new Date().toISOString() }).eq("id", payoutId);
      if (res.error) throw new Error(res.error.message || "Could not update payout status.");
      return true;
    },

    // Thirteen months of daily rows for the swipe charts, whatever the page's date filter says.
    // groups: "app", "adsense", "social", "site". Kept until clearHistory, so changing a filter does not load it again.
    fetchHistory: function (user, groups) {
      var key = groups.join("+");
      if (!historyCache[key]) {
        var today = todayET();
        historyCache[key] = Portal.fetchAnalytics(user, { start: addIsoDays(today, -398), end: today, only: groups }).then(function (data) {
          if (data.errors.length) throw new Error(data.errors[0].message);
          return data;
        });
        historyCache[key].catch(function () { delete historyCache[key]; });
      }
      return historyCache[key];
    },
    clearHistory: function () { historyCache = {}; },

    fetchSyncHealth: async function (user) {
      if (!isLive) {
        return {
          sources: [
            { id: "appstore", label: "App Store", at: null, ok: false, stale: false, error: "Sample data" },
            { id: "admob", label: "AdMob", at: null, ok: false, stale: false, error: "Sample data" },
            { id: "adsense", label: "AdSense (Web)", at: null, ok: false, stale: false, error: "Sample data" },
            { id: "meta", label: "Meta", at: null, ok: false, stale: false, error: "Sample data" },
            { id: "tiktok", label: "TikTok", at: null, ok: false, stale: false, error: "Sample data" },
            { id: "youtube", label: "YouTube", at: null, ok: false, stale: false, error: "Sample data" },
            { id: "site", label: "Site", at: null, ok: false, stale: false, error: "Sample data" }
          ],
          pending: [],
          syncLogs: [],
          checkedAt: new Date().toISOString(),
          fixture: true
        };
      }
      var sb = await ensureSupabase();
      var specs = [
        { id: "appstore", label: "App Store", table: "app_daily_metrics" },
        { id: "admob", label: "AdMob", table: "app_daily_metrics" },
        { id: "adsense", label: "AdSense (Web)", table: "adsense_daily_metrics" },
        { id: "meta", label: "Meta", table: "fb_page_daily_metrics" },
        { id: "tiktok", label: "TikTok", table: "tiktok_account_daily_metrics" },
        { id: "youtube", label: "YouTube", table: "yt_channel_daily_metrics" },
        { id: "site", label: "Site", table: "site_events_daily" },
        { id: "instagram", label: "Instagram", table: "instagram_account_daily_metrics" },
        // optional: shown on Settings > Sync health, but not raised on Home
        { id: "x", label: "X", table: "x_account_daily_metrics", optional: true },
        { id: "reddit", label: "Reddit", table: "reddit_account_daily_metrics", optional: true }
      ];
      if (user && isExec(user)) {
        specs.push({ id: "mtw-youtube", label: "Made That Way: YouTube", table: "mtw_channel_daily" });
        specs.push({ id: "mtw-social", label: "Made That Way: TikTok, Instagram, Facebook", table: "mtw_social_daily" });
        specs.push({ id: "tla-youtube", label: "They Loved Anyway: YouTube", table: "tla_channel_daily" });
        // Not raised on Home until its first numbers arrive.
        specs.push({ id: "tla-social", label: "They Loved Anyway: TikTok, Instagram, Facebook", table: "tla_social_daily", optionalUntilConnected: true });
      }
      var sources = [];
      for (var i = 0; i < specs.length; i++) {
        var spec = specs[i];
        var stamp = spec.id === "site" ? "day_et" : "updated_at";
        var day = spec.id === "site" ? "day_et" : "metric_date";
        var res = await sb.from(spec.table).select(stamp + "," + day).order(stamp, { ascending: false }).limit(1);
        if (res.error) res = await sb.from(spec.table).select(day).order(day, { ascending: false }).limit(1);
        var row = res.data && res.data[0];
        var at = row ? (row[stamp] || row[day] || null) : null;
        if (at && String(at).length === 10) at = at + "T16:00:00Z";
        var ageH = at ? (Date.now() - new Date(at).getTime()) / 36e5 : null;
        sources.push({
          id: spec.id,
          label: spec.label,
          optional: !!spec.optional || (!!spec.optionalUntilConnected && !row),
          at: at,
          ok: !res.error && !!row,
          stale: ageH != null && ageH > 36,
          error: res.error ? (res.error.message || "Unavailable") : (!row ? "No rows yet" : null)
        });
      }
      var pending = [];
      if (user && canManageAccounts(user)) {
        var prof = await sb.from("profiles").select("full_name, email_routing_status, last_login_at, active");
        if (!prof.error) {
          pending = (prof.data || []).filter(function (p) {
            return p.active !== false && p.email_routing_status === "pending_verification";
          });
        }
      }
      var syncLogs = [];
      var logRes = await sb.from("audit_logs_system").select("*").order("created_at", { ascending: false }).limit(40);
      if (!logRes.error) syncLogs = logRes.data || [];
      // A source with no rows whose latest sync ran cleanly is connected, just waiting on data
      // (AdSense returns 0 rows until Google approves the site).
      sources.forEach(function (s) {
        if (!s.optional && (s.ok || s.id !== "adsense")) return;
        for (var j = 0; j < syncLogs.length; j++) {
          var det = syncLogs[j].details;
          if (typeof det === "string") { try { det = JSON.parse(det); } catch (e) { det = null; } }
          var hit = det && Array.isArray(det.results) && det.results.find(function (r) { return r && r.source === s.id; });
          if (!hit) continue;
          if (s.optional) {
            if (hit.error || hit.skipped) s.error = hit.error || hit.skipped;
          } else if (!hit.error && !hit.skipped) {
            s.waiting = true;
            s.error = "Connected. Syncs run fine; no earnings until Google approves guidnic.com.";
          }
          break;
        }
      });
      return { sources: sources, pending: pending, syncLogs: syncLogs, checkedAt: new Date().toISOString(), fixture: false };
    },

    /* ---------- Utilities ---------- */
    fmtMoney: function (n) {
      return "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },
    fmtInt: function (n) {
      return Math.round(Number(n || 0)).toLocaleString("en-US");
    },
    fmtPct: function (n) {
      return Number(n || 0).toFixed(1) + "%";
    },
    appBySlug: function (slug) {
      var found = currentApps().find(function (a) { return a.slug === slug; }) || null;
      if (found || !slug) return found;
      if (NAME_FALLBACK[slug] || ICON_BY_SLUG[slug]) return normalizeApp({ slug: slug, name: NAME_FALLBACK[slug] || slug, status: "Unknown" });
      return null;
    },
    todayET: todayET,
    dateWindow: dateWindow,
    resolveSlugFromPath: resolveSlugFromPath,
    catalogError: function () { return catalogError; },
    localFixture: localFixture,
    channelBySlug: function (slug) {
      return (CFG.CHANNELS || []).find(function (c) { return c.slug === slug; }) || null;
    },
    itemBySlug: function (slug) {
      return Portal.appBySlug(slug) || Portal.channelBySlug(slug);
    },
    downloadCSV: function (filename, headers, rows) {
      var esc = function (v) {
        var s = String(v == null ? "" : v);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      var lines = [headers.map(esc).join(",")].concat(rows.map(function (r) { return r.map(esc).join(","); }));
      var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  window.GuidnicPortal = Portal;
})();
