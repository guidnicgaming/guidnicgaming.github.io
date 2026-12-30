/* Guidnic Portal — local preview data only.
 * Production pages do not load this file. It runs only when Supabase is not
 * configured, or when a localhost fixture explicitly loads it.
 * Do not treat these numbers as measurements.
 */
(function () {
  var CFG = window.GUIDNIC_PORTAL_CONFIG = window.GUIDNIC_PORTAL_CONFIG || {};
  if (!CFG.APPS || !CFG.APPS.length) {
    CFG.APPS = [
    {
      slug: "cubed-loose-ends",
      name: "Cubed Loose Ends",
      bundleId: "com.guidnic.cubedlooseends",
      category: "Game",
      icon: "/assets/cubed-loose-ends-icon.png",
      url: "/cubed-loose-ends/",
      status: "Live",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["Pro Unlock ($4.99)", "No Ads ($4.99)", "All 25 Backgrounds ($19.99)", "Individual Cosmetics ($1.99)"]
    },
    {
      slug: "block-tide",
      name: "Pearlwave",
      bundleId: "com.guidnic.blocktide",
      category: "Game",
      icon: "/assets/block-tide-icon.png",
      url: "/block-tide/",
      status: "Prepping Submission",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["Pearlwave Pro ($4.99)", "No Ads ($4.99)", "Starter Pack ($7.99)", "Complete Collection ($14.99)", "Themes ($1.99)"]
    },
    {
      slug: "tide-deck",
      name: "Tide Deck",
      bundleId: "com.guidnic.tidedeck",
      category: "Game",
      icon: "/assets/tide-deck-icon.png",
      url: "/tide-deck/",
      status: "Prepping Submission",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["Tide Deck Pro ($4.99)", "No Ads ($4.99)", "Starter Pack ($7.99)", "Complete Collection ($14.99)"]
    },
    {
      slug: "shade-book",
      name: "Shade Book",
      bundleId: "com.guidnic.shadebook",
      category: "Game",
      icon: "/assets/shade-book-icon.png",
      url: "/shade-book/",
      status: "Coming Soon",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["Shade Book Pro ($4.99)", "No Ads ($4.99)", "Art Packs ($1.99)"]
    },
    {
      slug: "kingsmoor",
      name: "Kingsmoor",
      bundleId: "com.guidnic.kingsmoor",
      category: "Game",
      icon: "/assets/kingsmoor-icon.png",
      url: "/kingsmoor/",
      status: "Live",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["No Ads ($4.99)", "Board & Piece Sets ($1.99)", "Royal Bundle ($14.99)"]
    },
    {
      slug: "gate-slide",
      name: "Gate Slide",
      bundleId: "com.guidnic.gateslide",
      category: "Game",
      icon: "/assets/gate-slide-icon.png",
      url: "/gate-slide/",
      status: "Live",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["Gate Slide Pro ($4.99)", "No Ads ($4.99)", "Pro + No Ads ($7.99)", "Everything Bundle ($19.99)", "Theme Packs ($7.99 / $14.99)", "Themes ($1.99)"]
    },
    {
      slug: "tik-tak-twist",
      name: "Tik Tak Twist",
      bundleId: "com.guidnic.threefold",
      category: "Game",
      icon: "/assets/tiktaktwist-icon.png",
      url: "/tiktaktwist/",
      status: "Live",
      appStoreId: "6844680604",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["Pro Unlock ($4.99)", "No Ads ($4.99)", "Starter Pack ($7.99)", "Complete Collection ($14.99)", "Themes & Marks ($1.99)"]
    },
    {
      slug: "sortside",
      name: "Sortside",
      bundleId: "com.guidnic.saltwick",
      category: "Game",
      icon: "/assets/sortside-icon.png",
      url: "/sortside/",
      status: "Coming Soon",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["Sortside Pro ($4.99)", "No Ads ($4.99)", "Starter Pack ($7.99)", "Complete Collection ($14.99)"]
    },
    {
      slug: "dockside-harbor",
      name: "Dockside Harbor",
      bundleId: "com.guidnic.docksideharbor",
      category: "Game",
      icon: "/assets/dockside-harbor-icon.png",
      url: "/#games",
      status: "In Dev",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["Pro Unlock ($4.99)", "No Ads ($4.99)"]
    },
    {
      slug: "mint-scout",
      name: "MintScout",
      bundleId: "com.guidnic.mintscout",
      category: "App",
      icon: "/assets/mint-scout-icon.png",
      url: "/mint-scout/",
      status: "Coming Soon",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["MintScout Pro ($4.99)", "Show-Day Pass ($2.99)"]
    },
    {
      slug: "film-drop",
      name: "FilmDrop",
      bundleId: "com.guidnic.filmdrop",
      category: "App",
      icon: "/assets/film-drop-icon.png",
      url: "/film-drop/",
      status: "Coming Soon",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["Print Studio Pro ($9.99)", "Venue Vault Pack ($4.99)"]
    },
    {
      slug: "trail-badge",
      name: "TrailBadge",
      bundleId: "com.guidnic.trailbadge",
      category: "App",
      icon: "/assets/trail-badge-icon.png",
      url: "/trail-badge/",
      status: "Coming Soon",
      rating: 0,
      reviews: 0,
      crashFree: null,
      skus: ["Weekend Camp Pass ($3.99)", "All-Season Pro ($9.99)"]
    },
    {
      slug: "facebook-guidnic",
      name: "Facebook (Guidnic)",
      category: "Social",
      icon: "/assets/logo.svg",
      url: "https://www.facebook.com/profile.php?id=61583412989377",
      status: "Live"
    },
    {
      slug: "tiktok-guidnic",
      name: "TikTok (@guidnic7)",
      category: "Social",
      icon: "/assets/logo.svg",
      url: "https://www.tiktok.com/@guidnic7",
      status: "Live"
    },
    {
      slug: "youtube-guidnic",
      name: "YouTube (Guidnic)",
      category: "Social",
      icon: "/assets/logo.svg",
      url: "https://www.youtube.com/@Guidnic",
      status: "Live"
    },
    { slug: "x-guidnic", name: "X", category: "Social", icon: "/assets/logo.svg", status: "Live" },
    { slug: "instagram-guidnic", name: "Instagram", category: "Social", icon: "/assets/logo.svg", status: "Live" },
    { slug: "reddit-guidnic", name: "Reddit", category: "Social", icon: "/assets/logo.svg", status: "Live" },
    { slug: "discord-guidnic", name: "Discord", category: "Social", icon: "/assets/logo.svg", url: "https://discord.gg/9qEjvQqgEP", status: "Live" }
  ];
  }
  var SESSION_KEY = "guidnic_portal_session_v1";
  var STATE_KEY = "guidnic_portal_demo_state_v1";
  var SITE_LOCAL_EVENTS_KEY = "guidnic_site_local_events_v1";

  function mulberry32(seed) {
    return function () {
      var t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function isoDaysAgo(n) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  }

  function allAssignableSlugs() {
    var apps = (CFG.APPS || []).map(function (a) { return a.slug; });
    var chans = (CFG.CHANNELS || []).map(function (c) { return c.slug; });
    return apps.concat(chans);
  }

  /* ---------- Default Preview Team, Reports, Payouts & Audit Log ---------- */
  function createInitialDemoState() {
    var today = isoDaysAgo(0);
    var yesterday = isoDaysAgo(1);
    var threeDaysAgo = isoDaysAgo(3);
    var fiveDaysAgo = isoDaysAgo(5);

    return {
      users: [
        {
          id: "usr-ceo",
          email: "guidnic1@gmail.com",
          guidnic_email: "ceo@guidnic.com",
          email_routing_status: "active",
          full_name: "Timothy Bishop-Hall",
          role: "ceo",
          job_code: "EXEC-CEO",
          assigned_apps: allAssignableSlugs(),
          can_manage_accounts: true,
          active: true,
          last_login_at: today + "T14:22:00Z"
        },
        {
          id: "usr-cfo",
          email: "elena.personal@example.com",
          guidnic_email: "cfo@guidnic.com",
          email_routing_status: "active",
          full_name: "Elena Vance",
          role: "cfo",
          job_code: "EXEC-CFO",
          assigned_apps: allAssignableSlugs(),
          can_manage_accounts: false,
          active: true,
          last_login_at: today + "T11:05:00Z"
        },
        {
          id: "usr-cmo",
          email: "maya.personal@example.com",
          guidnic_email: "cmo@guidnic.com",
          email_routing_status: "active",
          full_name: "Maya Lin",
          role: "cmo",
          job_code: "EXEC-CMO",
          assigned_apps: allAssignableSlugs(),
          can_manage_accounts: false,
          active: true,
          last_login_at: yesterday + "T19:40:00Z"
        },
        {
          id: "usr-mgr-games",
          email: "marcus.personal@example.com",
          guidnic_email: "product@guidnic.com",
          email_routing_status: "active",
          full_name: "Marcus Reid",
          role: "manager",
          job_code: "MGR-PROD",
          assigned_apps: ["cubed-loose-ends", "block-tide"],
          can_manage_accounts: false,
          active: true,
          last_login_at: today + "T09:15:00Z"
        },
        {
          id: "usr-mgr-apps",
          email: "devon.personal@example.com",
          guidnic_email: "engineering@guidnic.com",
          email_routing_status: "active",
          full_name: "Devon Brooks",
          role: "manager",
          job_code: "MGR-ENG",
          assigned_apps: ["mint-scout", "film-drop", "trail-badge"],
          can_manage_accounts: false,
          active: true,
          last_login_at: yesterday + "T16:30:00Z"
        }
      ],
      reports: [
        {
          id: "rep-101",
          author_id: "usr-ceo",
          author_name: "Timothy Bishop-Hall",
          author_role: "ceo",
          author_job_code: "EXEC-CEO",
          title: "Q4 Launch Priorities & App Store Review Cadence",
          body: "Cubed Loose Ends is live and trending above 4.9 stars. Pearlwave 1.0 review notes and physical-device screen recording have been uploaded — targeting approval within 48 hours.\n\nNext priority queue: Tide Deck and Kingsmoor (with new Game Center online ratings & win streaks). Please keep daily retention and crash-free rates above 99.5%.",
          priority: "Action Needed",
          target_job_codes: ["EXEC-ALL", "MGR-PROD", "MGR-ENG"],
          app_slug: "",
          created_at: today + "T15:10:00Z",
          reads: [
            { user_id: "usr-ceo", name: "Timothy Bishop-Hall", role: "ceo", read_at: today + "T15:10:00Z" },
            { user_id: "usr-cfo", name: "Elena Vance", role: "cfo", read_at: today + "T16:04:00Z" }
          ],
          comments: [
            {
              id: "cmt-1",
              author_name: "Elena Vance",
              author_role: "cfo",
              body: "Confirmed Small Business Program 15% commission is reflected across all IAP net forecasts.",
              created_at: today + "T16:10:00Z"
            }
          ]
        },
        {
          id: "rep-102",
          author_id: "usr-cfo",
          author_name: "Elena Vance",
          author_role: "cfo",
          author_job_code: "EXEC-CFO",
          title: "Monthly Net Payout Reconciliation — Apple & AdMob",
          body: "Apple App Store payout ($3,842.10 net after 15% commission and 0.4% refund adjustment) is scheduled for settlement on the 2nd business day of next month.\n\nGoogle AdMob payout ($2,118.45, blended eCPM $14.20 with rewarded video leading at $21.80) cleared threshold cleanly. Zero chargebacks.",
          priority: "Confidential",
          target_job_codes: ["EXEC-CEO", "EXEC-CFO"],
          app_slug: "",
          created_at: yesterday + "T18:20:00Z",
          reads: [
            { user_id: "usr-cfo", name: "Elena Vance", role: "cfo", read_at: yesterday + "T18:20:00Z" },
            { user_id: "usr-ceo", name: "Timothy Bishop-Hall", role: "ceo", read_at: today + "T08:45:00Z" }
          ],
          comments: []
        },
        {
          id: "rep-103",
          author_id: "usr-cmo",
          author_name: "Maya Lin",
          author_role: "cmo",
          author_job_code: "EXEC-CMO",
          title: "Cubed Loose Ends — guidnic.com Funnel & Discord Spike",
          body: "Traffic to /cubed-loose-ends/ grew 34% WoW following the Reddit r/iosgaming showcase and Discord Daily Puzzle challenge. Site-to-App-Store click-through is 26.8% on iPhone visitors.\n\nRecommendation: add a short 8-second gameplay loop GIF above the fold once Pearlwave goes live.",
          priority: "FYI",
          target_job_codes: ["EXEC-ALL", "MGR-PROD", "MGR-GROWTH"],
          app_slug: "cubed-loose-ends",
          created_at: threeDaysAgo + "T13:05:00Z",
          reads: [
            { user_id: "usr-cmo", name: "Maya Lin", role: "cmo", read_at: threeDaysAgo + "T13:05:00Z" },
            { user_id: "usr-mgr-games", name: "Marcus Reid", role: "manager", read_at: threeDaysAgo + "T14:30:00Z" }
          ],
          comments: []
        },
        {
          id: "rep-104",
          author_id: "usr-mgr-games",
          author_name: "Marcus Reid",
          author_role: "manager",
          author_job_code: "MGR-PROD",
          title: "Pearlwave 1.0 — Sandbox IAP & Ad Schedule QA Signoff",
          body: "Verified all 25 non-consumable IAP SKUs in Sandbox including Starter Pack ($7.99) -> Upgrade to Complete ($6.99) conditional visibility. Confirmed 5-rule AdSchedule respects the 3-minute cooldown and 4-game grace period.",
          priority: "Action Needed",
          target_job_codes: ["EXEC-CEO", "MGR-PROD", "MGR-QA"],
          app_slug: "block-tide",
          created_at: yesterday + "T10:15:00Z",
          reads: [
            { user_id: "usr-mgr-games", name: "Marcus Reid", role: "manager", read_at: yesterday + "T10:15:00Z" }
          ],
          comments: []
        },
        {
          id: "rep-105",
          author_id: "usr-mgr-apps",
          author_name: "Devon Brooks",
          author_role: "manager",
          author_job_code: "MGR-ENG",
          title: "MintScout & FilmDrop — Pre-Launch Telemetry & Mac Catalyst Parity",
          body: "Offline vision pipelines for MintScout and DSLR pairing in FilmDrop both tested at 99.6%+ crash-free across iPhone 15 Pro Max, iPad Pro 13\", and Apple Silicon Mac. Ready for TestFlight external cohort.",
          priority: "FYI",
          target_job_codes: ["EXEC-CEO", "MGR-ENG"],
          app_slug: "mint-scout",
          created_at: fiveDaysAgo + "T17:40:00Z",
          reads: [
            { user_id: "usr-mgr-apps", name: "Devon Brooks", role: "manager", read_at: fiveDaysAgo + "T17:40:00Z" }
          ],
          comments: []
        }
      ],
      payouts: [
        { provider: "Apple App Store", period: "Nov 2026 (Net 85%)", amount: 3842.10, status: "Pending", expected_date: isoDaysAgo(-12) },
        { provider: "Google AdMob", period: "Nov 2026", amount: 2118.45, status: "Processing", expected_date: isoDaysAgo(-6) },
        { provider: "Apple App Store", period: "Oct 2026 (Net 85%)", amount: 3190.65, status: "Paid", expected_date: isoDaysAgo(28) },
        { provider: "Google AdMob", period: "Oct 2026", amount: 1744.90, status: "Paid", expected_date: isoDaysAgo(21) }
      ],
      audit_logs: [
        { id: "aud-1", actor: "Timothy Bishop-Hall (CEO)", action: "Updated Manager app assignments", details: "Marcus Reid -> Cubed Loose Ends, Pearlwave", created_at: today + "T14:25:00Z" },
        { id: "aud-2", actor: "Elena Vance (CFO)", action: "Exported Monthly Financial CSV", details: "30-day portfolio P&L summary", created_at: yesterday + "T18:22:00Z" },
        { id: "aud-3", actor: "Maya Lin (CMO)", action: "Published Report", details: "Cubed Loose Ends — guidnic.com Funnel & Discord Spike", created_at: threeDaysAgo + "T13:05:00Z" }
      ]
    };
  }

  function loadDemoState() {
    try {
      var raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.reports)) return parsed;
      }
    } catch (e) {}
    var init = createInitialDemoState();
    saveDemoState(init);
    return init;
  }

  function saveDemoState(state) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  /* ---------- Generate realistic 90-day app & website analytics ---------- */
  var _cachedDemoMetrics = null;
  function getDemoMetrics() {
    if (_cachedDemoMetrics) return _cachedDemoMetrics;
    var rand = mulberry32(20261204);

    // Relative scale profiles per app (Cubed Loose Ends is Live & highest; others reflect TestFlight/pre-launch/soft-launch)
    var profiles = {
      "cubed-loose-ends": { dl: 145, dau: 1180, adPerDau: 2.3, ecpm: 14.8, iapRate: 0.036, avgIap: 5.45, ret: [46, 24, 11], spend: 28, revShare: 0.35 },
      "block-tide":       { dl: 52,  dau: 340,  adPerDau: 2.7, ecpm: 15.6, iapRate: 0.031, avgIap: 5.90, ret: [44, 21, 9],  spend: 12, revShare: 0.30 },
      "tide-deck":        { dl: 34,  dau: 220,  adPerDau: 2.5, ecpm: 13.9, iapRate: 0.028, avgIap: 5.20, ret: [42, 19, 8],  spend: 8,  revShare: 0.25 },
      "shade-book":       { dl: 29,  dau: 195,  adPerDau: 2.1, ecpm: 12.8, iapRate: 0.034, avgIap: 4.99, ret: [48, 26, 12], spend: 6,  revShare: 0.20 },
      "kingsmoor":        { dl: 41,  dau: 285,  adPerDau: 2.4, ecpm: 15.1, iapRate: 0.038, avgIap: 6.10, ret: [45, 23, 10], spend: 10, revShare: 0.22 },
      "gate-slide":       { dl: 68,  dau: 490,  adPerDau: 2.5, ecpm: 15.4, iapRate: 0.035, avgIap: 5.50, ret: [47, 25, 11], spend: 14, revShare: 0.26 },
      "tik-tak-twist":    { dl: 74,  dau: 520,  adPerDau: 2.6, ecpm: 15.2, iapRate: 0.034, avgIap: 5.20, ret: [48, 26, 12], spend: 0,  revShare: 0.25 },
      "sortside":         { dl: 18,  dau: 110,  adPerDau: 2.0, ecpm: 13.5, iapRate: 0.028, avgIap: 4.99, ret: [42, 20, 9],  spend: 0,  revShare: 0.14 },
      "dockside-harbor":  { dl: 8,   dau: 44,   adPerDau: 1.4, ecpm: 11.2, iapRate: 0.015, avgIap: 4.99, ret: [38, 16, 6],  spend: 0,  revShare: 0.10 },
      "mint-scout":       { dl: 26,  dau: 165,  adPerDau: 0.9, ecpm: 16.5, iapRate: 0.052, avgIap: 5.60, ret: [41, 22, 11], spend: 9,  revShare: 0.15 },
      "film-drop":        { dl: 19,  dau: 120,  adPerDau: 0.4, ecpm: 14.0, iapRate: 0.064, avgIap: 8.50, ret: [39, 20, 10], spend: 7,  revShare: 0.10 },
      "trail-badge":      { dl: 22,  dau: 140,  adPerDau: 0.6, ecpm: 13.4, iapRate: 0.048, avgIap: 5.90, ret: [43, 25, 13], spend: 5,  revShare: 0.12 }
    };

    var appDaily = [];
    var siteDaily = [];
    var fbDaily = [];
    var tiktokDaily = [];
    var fbFollowers = 420;
    var ttFollowers = 680;
    var ttLikesTotal = 4200;
    var ytSubs = 1180;
    var ytDaily = [];

    for (var day = 89; day >= 0; day--) {
      var date = isoDaysAgo(day);
      var growth = 0.72 + ((89 - day) / 89) * 0.56; // gentle upward studio growth
      var dow = new Date(date + "T12:00:00Z").getUTCDay();
      var weekendBoost = (dow === 0 || dow === 6) ? 1.18 : 1.0;

      var totalSiteVisitors = 0;
      var totalSitePageviews = 0;
      var totalAppStoreClicks = 0;
      var pageBreakdown = {};

      CFG.APPS.forEach(function (app) {
        if (String(app.category || "").toLowerCase() === "social") return;
        var p = profiles[app.slug] || { dl: 15, dau: 90, adPerDau: 1.5, ecpm: 13.0, iapRate: 0.025, avgIap: 4.99, ret: [40, 18, 8], spend: 0, revShare: 0.12 };
        var noise = 0.84 + rand() * 0.34;
        var downloads = Math.max(1, Math.round(p.dl * growth * weekendBoost * noise));
        var redownloads = Math.round(downloads * (0.11 + rand() * 0.06));
        var dau = Math.max(5, Math.round(p.dau * growth * weekendBoost * (0.9 + rand() * 0.22)));
        var wau = Math.round(dau * (2.6 + rand() * 0.4));
        var mau = Math.round(dau * (5.4 + rand() * 0.9));

        var adImpressions = Math.round(dau * p.adPerDau * (0.88 + rand() * 0.24));
        var rewardedShare = 0.34 + rand() * 0.12;
        var rewardedImpressions = Math.round(adImpressions * rewardedShare);
        var interstitialImpressions = Math.max(0, adImpressions - rewardedImpressions);
        var ecpm = +(p.ecpm * (0.92 + rand() * 0.16)).toFixed(2);
        var fillRate = +(94.5 + rand() * 4.6).toFixed(1);
        var adRevenue = +((adImpressions / 1000) * ecpm).toFixed(2);
        // AdMob-style detail: requests -> matched -> shown impressions -> clicks.
        var showRate = 0.86 + rand() * 0.1;
        var adMatched = Math.round(adImpressions / showRate);
        var adRequests = Math.round(adMatched / (fillRate / 100));
        var adClicks = Math.round(adImpressions * (0.012 + rand() * 0.02));
        var splitCell = function (share) {
          return {
            req: Math.round(adRequests * share), matched: Math.round(adMatched * share),
            imps: Math.round(adImpressions * share), clicks: Math.round(adClicks * share),
            earn: +(adRevenue * share).toFixed(2)
          };
        };
        var rewShareOfImps = adImpressions ? rewardedImpressions / adImpressions : 0;
        var interCell = splitCell(1 - rewShareOfImps);
        var rewCell = splitCell(rewShareOfImps);
        var adFormats = { INTERSTITIAL: interCell, REWARDED: rewCell };
        var adUnits = {};
        adUnits[app.name + ' Interstitial'] = Object.assign({ format: 'INTERSTITIAL' }, interCell);
        adUnits[app.name + ' Rewarded'] = Object.assign({ format: 'REWARDED' }, rewCell);
        var adCountries = {};
        [['US', 0.52, 1.35], ['GB', 0.1, 1.1], ['CA', 0.08, 1.05], ['AU', 0.06, 1.1], ['DE', 0.06, 0.9], ['FR', 0.04, 0.7], ['BR', 0.05, 0.25], ['IN', 0.05, 0.12], ['MX', 0.04, 0.3]].forEach(function (c) {
          var share = c[1] * (0.85 + rand() * 0.3);
          adCountries[c[0]] = {
            req: 0, matched: 0, imps: Math.round(adImpressions * share),
            clicks: Math.round(adClicks * share), earn: +(adRevenue * share * c[2]).toFixed(2)
          };
        });

        var iapPurchases = Math.max(0, Math.round(downloads * p.iapRate * (1.2 + rand() * 0.9)));
        var iapGross = +(iapPurchases * p.avgIap * (0.9 + rand() * 0.2)).toFixed(2);
        var refunds = rand() < 0.16 && iapPurchases > 1 ? +(4.99).toFixed(2) : 0;
        var iapNet = +Math.max(0, (iapGross - refunds) * (1 - (CFG.APPLE_COMMISSION_RATE || 0.15))).toFixed(2);

        var skuMix = {};
        if (iapPurchases > 0 && app.skus && app.skus.length) {
          var remaining = iapPurchases;
          app.skus.forEach(function (sku, idx) {
            if (idx === app.skus.length - 1) {
              skuMix[sku] = remaining;
            } else {
              var qty = Math.round(remaining * (idx === 0 ? 0.42 : idx === 1 ? 0.38 : 0.45));
              skuMix[sku] = qty;
              remaining = Math.max(0, remaining - qty);
            }
          });
        }

        var d1 = +(p.ret[0] + (rand() * 5 - 2.5)).toFixed(1);
        var d7 = +(p.ret[1] + (rand() * 3.2 - 1.6)).toFixed(1);
        var d30 = +(p.ret[2] + (rand() * 2.0 - 1.0)).toFixed(1);
        var spend = +(p.spend * (0.85 + rand() * 0.3)).toFixed(2);

        appDaily.push({
          metric_date: date,
          app_slug: app.slug,
          downloads: downloads,
          redownloads: redownloads,
          dau: dau,
          wau: wau,
          mau: mau,
          d1_ret: d1,
          d7_ret: d7,
          d30_ret: d30,
          ad_impressions: adImpressions,
          interstitial_impressions: interstitialImpressions,
          rewarded_impressions: rewardedImpressions,
          ad_revenue: adRevenue,
          ecpm: ecpm,
          fill_rate: fillRate,
          ad_requests: adRequests,
          ad_matched_requests: adMatched,
          ad_clicks: adClicks,
          ad_format_breakdown: adFormats,
          ad_unit_breakdown: adUnits,
          ad_country_breakdown: adCountries,
          iap_purchases: iapPurchases,
          iap_gross_revenue: iapGross,
          iap_net_revenue: iapNet,
          refunds: refunds,
          iap_sku_breakdown: skuMix,
          marketing_spend: spend,
          crash_free_rate: app.crashFree,
          avg_rating: app.rating,
          review_count: app.reviews
        });

        var pageVisitors = Math.max(4, Math.round(downloads * (1.35 + rand() * 0.5)));
        var pageClicks = Math.round(pageVisitors * (0.21 + rand() * 0.1));
        totalSiteVisitors += pageVisitors;
        totalSitePageviews += Math.round(pageVisitors * (1.65 + rand() * 0.4));
        totalAppStoreClicks += pageClicks;
        pageBreakdown[app.slug] = { visitors: pageVisitors, pageviews: Math.round(pageVisitors * 1.7), clicks: pageClicks };
      });

      var homeVisitors = Math.round(totalSiteVisitors * 0.42);
      var communityVisitors = Math.round(totalSiteVisitors * 0.14);
      totalSiteVisitors += homeVisitors + communityVisitors;
      totalSitePageviews += Math.round((homeVisitors + communityVisitors) * 1.85);

      siteDaily.push({
        metric_date: date,
        visitors: totalSiteVisitors,
        pageviews: totalSitePageviews,
        appstore_clicks: totalAppStoreClicks,
        home_visitors: homeVisitors,
        community_visitors: communityVisitors,
        by_app: pageBreakdown,
        sources: {
          "Organic Search": Math.round(totalSiteVisitors * 0.36),
          "App Store / In-App": Math.round(totalSiteVisitors * 0.24),
          "Discord & Reddit": Math.round(totalSiteVisitors * 0.19),
          "Direct": Math.round(totalSiteVisitors * 0.13),
          "Social (IG / X / TikTok)": Math.round(totalSiteVisitors * 0.08)
        },
        countries: {
          "United States": Math.round(totalSiteVisitors * 0.56),
          "United Kingdom": Math.round(totalSiteVisitors * 0.12),
          "Canada": Math.round(totalSiteVisitors * 0.10),
          "Germany": Math.round(totalSiteVisitors * 0.07),
          "Australia": Math.round(totalSiteVisitors * 0.06),
          "Other": Math.round(totalSiteVisitors * 0.09)
        },
        devices: {
          iPhone: Math.round(totalSiteVisitors * 0.64),
          iPad: Math.round(totalSiteVisitors * 0.14),
          Desktop: Math.round(totalSiteVisitors * 0.22)
        }
      });

      var fbViews = Math.round((850 + rand() * 1400) * growth * weekendBoost);
      var fbReach = Math.round(fbViews * (0.68 + rand() * 0.14));
      var fbNewFollows = Math.max(1, Math.round((4 + rand() * 14) * growth));
      var fbUnfollows = Math.round(rand() * 2);
      fbFollowers += fbNewFollows - fbUnfollows;
      var fbEng = Math.round(fbReach * (0.045 + rand() * 0.04));
      var fbVidViews = Math.round(fbViews * (0.62 + rand() * 0.18));
      var fbClicks = Math.round(fbReach * (0.018 + rand() * 0.018));
      fbDaily.push({
        metric_date: date,
        page_id: "840892329111457",
        page_name: "Guidnic",
        views: fbViews,
        organic_views: fbViews,
        paid_views: 0,
        reach: fbReach,
        page_visits: Math.round(fbReach * (0.07 + rand() * 0.05)),
        engagements: fbEng,
        video_views: fbVidViews,
        video_watch_seconds: Math.round(fbVidViews * (6.2 + rand() * 4.5)),
        followers_total: fbFollowers,
        fans_total: Math.round(fbFollowers * 0.88),
        new_follows: fbNewFollows,
        unfollows: fbUnfollows,
        link_clicks: fbClicks,
        reactions_breakdown: {
          like: Math.round(fbEng * 0.56),
          love: Math.round(fbEng * 0.24),
          wow: Math.round(fbEng * 0.12),
          haha: Math.round(fbEng * 0.08)
        },
        country_breakdown: { US: 58, CA: 11, GB: 10, AU: 7, DE: 5, Other: 9 },
        ad_spend: 0,
        ad_clicks: 0
      });

      var ttViews = Math.round((1800 + rand() * 3400) * growth * weekendBoost);
      var ttLikes = Math.round(ttViews * (0.065 + rand() * 0.045));
      var ttComments = Math.round(ttViews * (0.008 + rand() * 0.012));
      var ttShares = Math.round(ttViews * (0.006 + rand() * 0.01));
      var ttSaves = Math.round(ttViews * (0.014 + rand() * 0.016));
      var ttNewFollows = Math.max(2, Math.round((8 + rand() * 24) * growth));
      ttFollowers += ttNewFollows;
      ttLikesTotal += ttLikes;
      tiktokDaily.push({
        metric_date: date,
        account_handle: "@guidnic7",
        display_name: "Guidnic",
        views: ttViews,
        profile_views: Math.round(ttViews * (0.045 + rand() * 0.03)),
        likes: ttLikes,
        comments: ttComments,
        shares: ttShares,
        saves: ttSaves,
        followers_total: ttFollowers,
        following_total: 18,
        likes_total: ttLikesTotal,
        video_count: 17,
        new_follows: ttNewFollows,
        avg_watch_seconds: +(10.4 + rand() * 5.2).toFixed(1),
        full_watch_rate: 0,
        traffic_sources: { "For You": 78, "Profile": 11, "Search": 7, "Following": 4 },
        country_breakdown: { US: 61, CA: 10, GB: 9, AU: 6, DE: 5, Other: 9 }
      });

      var ytViews = Math.round((900 + rand() * 1600) * growth * weekendBoost);
      var ytGained = 0;
      ytSubs += ytGained;
      ytDaily.push({
        metric_date: date,
        channel_id: "UCHgoIXxAlqRX3Q0WJLpw2jw",
        channel_title: "Guidnic",
        views: ytViews,
        shorts_views: Math.round(ytViews * 0.72),
        watch_minutes: 0,
        avg_view_seconds: 0,
        likes: Math.round(ytViews * 0.04),
        comments: Math.round(ytViews * 0.004),
        shares: Math.round(ytViews * 0.002),
        subscribers_total: ytSubs,
        subscribers_gained: 0,
        subscribers_lost: 0
      });
    }

    var fbPosts = [
      { post_id: "demo-fb-1", page_id: "840892329111457", post_type: "reel", game_tag: "gate-slide", published_at: isoDaysAgo(1) + "T20:00:00Z", caption: "Only 3% clear this board in 10 moves 🧠 Which color block moves FIRST?", permalink_url: "https://www.facebook.com/profile.php?id=61583412989377", views: 4820, reach: 3640, reactions: 148, comments: 64, shares: 27, clicks: 89, avg_watch_seconds: 11.4, duration_seconds: 18, watch_minutes: 916, stayed_pct: 64 },
      { post_id: "demo-fb-2", page_id: "840892329111457", post_type: "reel", game_tag: "kingsmoor", published_at: isoDaysAgo(2) + "T20:00:00Z", caption: "Only 4% spot the winning chess move in 3 seconds ♟️👑", permalink_url: "https://www.facebook.com/profile.php?id=61583412989377", views: 3910, reach: 2950, reactions: 119, comments: 51, shares: 19, clicks: 72, avg_watch_seconds: 9.8 },
      { post_id: "demo-fb-3", page_id: "840892329111457", post_type: "reel", game_tag: "cubed-loose-ends", published_at: isoDaysAgo(3) + "T20:00:00Z", caption: "Every arrow puzzle is flat & black-and-white… so we wrapped it around a 3D cube 🧊", permalink_url: "https://www.facebook.com/profile.php?id=61583412989377", views: 5410, reach: 4120, reactions: 184, comments: 73, shares: 34, clicks: 116, avg_watch_seconds: 12.6 },
      { post_id: "demo-fb-4", page_id: "840892329111457", post_type: "carousel", game_tag: "studio", published_at: isoDaysAgo(4) + "T19:00:00Z", caption: "Small games, made with care. 🧊🚪👑 Swipe through our 3 released apps.", permalink_url: "https://www.facebook.com/profile.php?id=61583412989377", views: 2180, reach: 1640, reactions: 96, comments: 28, shares: 15, clicks: 134, avg_watch_seconds: 0 }
    ];

    var tiktokVideos = [
      { video_id: "demo-tt-1", account_handle: "@guidnic7", game_tag: "gate-slide", published_at: isoDaysAgo(1) + "T17:00:00Z", title: "GS 01 Only 3%", caption: "Which block would you move first? 👇 Be honest. #puzzle #brainteaser #blockpuzzle", share_url: "https://www.tiktok.com/@guidnic7", duration_seconds: 18, views: 11420, likes: 912, comments: 148, shares: 86, saves: 214, avg_watch_seconds: 14.2, full_watch_rate: 38.4 },
      { video_id: "demo-tt-2", account_handle: "@guidnic7", game_tag: "kingsmoor", published_at: isoDaysAgo(1) + "T23:00:00Z", title: "KM 02 Boss fight", caption: "Checkers… but every realm has a boss 😳 The Bog Troll blocks squares with bog.", share_url: "https://www.tiktok.com/@guidnic7", duration_seconds: 21, views: 8940, likes: 710, comments: 94, shares: 52, saves: 146, avg_watch_seconds: 13.5, full_watch_rate: 31.2 },
      { video_id: "demo-tt-3", account_handle: "@guidnic7", game_tag: "cubed-loose-ends", published_at: isoDaysAgo(2) + "T17:00:00Z", title: "Cubed 01 Only 2%", caption: "Only 2% tap the right line first on a 3D cube 🧊 #puzzlegame #3d #brainteaser", share_url: "https://www.tiktok.com/@guidnic7", duration_seconds: 19, views: 14680, likes: 1290, comments: 196, shares: 118, saves: 312, avg_watch_seconds: 15.1, full_watch_rate: 41.6 },
      { video_id: "demo-tt-4", account_handle: "@guidnic7", game_tag: "gate-slide", published_at: isoDaysAgo(3) + "T17:00:00Z", title: "GS 04 Calm ASMR", caption: "No timer, no lives, just gates 🌙 Sound on 🔊 #asmr #satisfying #cozygames", share_url: "https://www.tiktok.com/@guidnic7", duration_seconds: 22, views: 7650, likes: 620, comments: 44, shares: 38, saves: 185, avg_watch_seconds: 16.0, full_watch_rate: 34.8 }
    ];

    var socialInsights = [
      { id: "demo-ins-fb-1", channel: "facebook-guidnic", insight_date: isoDaysAgo(1), source: "auto_sync", headline: "Meta Daily: 3D Cube & 'Only 3%' hooks lead organic reach (+18% vs 7d avg)", summary: "Guidnic Page Reels are driving 74% of non-follower discovery, with question prompts generating 3.2× more comments than standard gameplay clips.", top_game: "cubed-loose-ends", action_item: "Pin the first comment on each high-comment Reel and keep mid-day interactive board challenge cards running.", author_name: "Meta Sync Agent" },
      { id: "demo-ins-tt-1", channel: "tiktok-guidnic", insight_date: isoDaysAgo(1), source: "auto_sync", headline: "TikTok Daily: 2x/day launch cadence hitting 38%+ full-watch rate on Gate Slide & Cubed", summary: "@guidnic7 For You feed accounts for 78% of views; 3-2-1 countdown openers are outperforming calm ASMR clips by 1.5× on views while ASMR leads on saves.", top_game: "gate-slide", action_item: "Pin the App Store search comment within 5 minutes of the 12:00 PM and 7:00 PM ET drops and reply to every first-hour comment.", author_name: "TikTok Sync Agent" }
    ];

    // Fold in any locally recorded browser visits/clicks during preview
    try {
      var localEvents = JSON.parse(localStorage.getItem(SITE_LOCAL_EVENTS_KEY) || "[]");
      if (localEvents.length && siteDaily.length) {
        var todayRow = siteDaily[siteDaily.length - 1];
        localEvents.forEach(function (ev) {
          if (ev.event_type === "pageview") {
            todayRow.pageviews += 1;
            if (ev.app_slug && todayRow.by_app[ev.app_slug]) {
              todayRow.by_app[ev.app_slug].pageviews += 1;
            }
          } else if (ev.event_type === "appstore_click") {
            todayRow.appstore_clicks += 1;
            if (ev.app_slug && todayRow.by_app[ev.app_slug]) {
              todayRow.by_app[ev.app_slug].clicks += 1;
            }
          }
        });
      }
    } catch (e) {}

    var ytVideos = [
      { video_id: "demo-yt-1", title: "Gate Slide short", published_at: isoDaysAgo(1) + "T18:00:00Z", views: 4200, likes: 180, comments: 22, format: "short", duration_seconds: 18, watch_minutes: 840, avg_view_seconds: 12, stayed_pct: 68 },
      { video_id: "demo-yt-2", title: "Kingsmoor boss", published_at: isoDaysAgo(2) + "T18:00:00Z", views: 3100, likes: 140, comments: 16 }
    ];

    _cachedDemoMetrics = {
      appDaily: appDaily, siteDaily: siteDaily,
      fbDaily: fbDaily, fbPosts: fbPosts,
      tiktokDaily: tiktokDaily, tiktokVideos: tiktokVideos,
      ytDaily: ytDaily, ytVideos: ytVideos,
      igPosts: [{ post_id: "demo-ig-1", media_type: "REELS", caption: "Only 3% clear this board in 10 moves 🧠 Try it", published_at: isoDaysAgo(1) + "T20:00:00Z", permalink_url: "https://www.instagram.com/guidnic/", views: 900, likes: 30, comments: 4, shares: 5, saves: 6, watch_minutes: 150, avg_watch_seconds: 9, stayed_pct: 58.4 },
        { post_id: "demo-ig-2", media_type: "FEED", caption: "A picture post", published_at: isoDaysAgo(2) + "T20:00:00Z", permalink_url: "https://www.instagram.com/guidnic/", views: 120, likes: 9, comments: 0, shares: 0, saves: 1, watch_minutes: null, avg_watch_seconds: null, stayed_pct: null }],
      socialInsights: socialInsights
    };
    return _cachedDemoMetrics;
  }

  function getDemoSessionSync() {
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

  window.GuidnicPortalDemo = {
    loadDemoState: loadDemoState,
    saveDemoState: saveDemoState,
    getDemoMetrics: getDemoMetrics,
    getDemoSessionSync: getDemoSessionSync
  };
})();
