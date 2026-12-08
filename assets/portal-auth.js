/* Guidnic Executive & Manager Portal — Auth, RBAC, Analytics & Reports Engine
 * Supports Live Supabase Mode (Postgres RLS + Supabase Auth) and Local Preview Mode
 * when SUPABASE_URL / SUPABASE_ANON_KEY are not yet configured.
 */
(function () {
  var CFG = window.GUIDNIC_PORTAL_CONFIG || {};
  var SESSION_KEY = "guidnic_portal_session_v1";
  var STATE_KEY = "guidnic_portal_demo_state_v1";
  var SITE_LOCAL_EVENTS_KEY = "guidnic_site_local_events_v1";

  var isLive = Boolean(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
  var sbClient = null;
  var sbLoadPromise = null;

  /* ---------- Deterministic PRNG for realistic 90-day demo data ---------- */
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
        full_watch_rate: +(24.0 + rand() * 14.0).toFixed(1),
        traffic_sources: { "For You": 78, "Profile": 11, "Search": 7, "Following": 4 },
        country_breakdown: { US: 61, CA: 10, GB: 9, AU: 6, DE: 5, Other: 9 }
      });
    }

    var fbPosts = [
      { post_id: "demo-fb-1", page_id: "840892329111457", post_type: "reel", game_tag: "gate-slide", published_at: isoDaysAgo(1) + "T20:00:00Z", caption: "Only 3% clear this board in 10 moves 🧠 Which color block moves FIRST?", permalink_url: "https://www.facebook.com/profile.php?id=61583412989377", views: 4820, reach: 3640, reactions: 148, comments: 64, shares: 27, clicks: 89, avg_watch_seconds: 11.4 },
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

    _cachedDemoMetrics = {
      appDaily: appDaily, siteDaily: siteDaily,
      fbDaily: fbDaily, fbPosts: fbPosts,
      tiktokDaily: tiktokDaily, tiktokVideos: tiktokVideos,
      socialInsights: socialInsights
    };
    return _cachedDemoMetrics;
  }

  /* ---------- Supabase Loader (only used when SUPABASE_URL is set) ---------- */
  function ensureSupabase() {
    if (!isLive) return Promise.resolve(null);
    if (sbClient) return Promise.resolve(sbClient);
    if (sbLoadPromise) return sbLoadPromise;

    sbLoadPromise = new Promise(function (resolve, reject) {
      function initClient() {
        try {
          sbClient = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
            auth: { persistSession: true, autoRefreshToken: true }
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
      s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js";
      s.async = true;
      s.onload = initClient;
      s.onerror = function () { reject(new Error("Could not load Supabase SDK")); };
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

  function isCEO(user) {
    return Boolean(user && user.role === "ceo");
  }

  function canManageAccounts(user) {
    return Boolean(user && (user.role === "ceo" || user.can_manage_accounts === true));
  }

  function getAuthorizedApps(user) {
    if (!user) return [];
    if (isExec(user)) return CFG.APPS.slice();
    var assigned = user.assigned_apps || [];
    return CFG.APPS.filter(function (a) { return assigned.indexOf(a.slug) !== -1; });
  }

  function canAccessApp(user, slug) {
    if (!user) return false;
    if (isExec(user)) return true;
    return (user.assigned_apps || []).indexOf(slug) !== -1;
  }

  function canAccessChannel(user, slug) {
    if (!user) return false;
    if (isExec(user)) return true;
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
    return Boolean(user && canAccessChannel(user, channel) && (isExec(user) || canManageAccounts(user)));
  }

  function getAuthorizedChannels(user) {
    if (!user) return [];
    var chans = CFG.CHANNELS || [];
    if (isExec(user)) return chans.slice();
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
    return canAccessApp(user, report.app_slug);
  }

  /* ---------- Public API: window.GuidnicPortal ---------- */
  var Portal = {
    isLive: isLive,
    config: CFG,
    isExec: isExec,
    isCEO: isCEO,
    canManageAccounts: canManageAccounts,
    getAuthorizedApps: getAuthorizedApps,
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

    getCurrentUser: async function () {
      if (!isLive) return getDemoSessionSync();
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
      var assigned = allAssignableSlugs();
      if (profile.role === "manager") {
        var asgRes = await sb
          .from("manager_app_assignments")
          .select("app_slug")
          .eq("user_id", session.user.id);
        assigned = (asgRes.data || []).map(function (r) { return r.app_slug; });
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
      return await Portal.getCurrentUser();
    },

    signOut: async function () {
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
    fetchAnalytics: async function (user, days) {
      days = days || 30;
      var cutoff = isoDaysAgo(days - 1);
      var allowedSlugs = getAuthorizedApps(user).map(function (a) { return a.slug; });

      if (!isLive) {
        var demo = getDemoMetrics();
        var st = loadDemoState();
        var appRows = demo.appDaily.filter(function (r) {
          return r.metric_date >= cutoff && allowedSlugs.indexOf(r.app_slug) !== -1;
        });
        var siteRows = demo.siteDaily.filter(function (r) { return r.metric_date >= cutoff; }).map(function (row) {
          if (isExec(user)) return row;
          // Manager only sees website traffic & clicks for their assigned apps
          var filteredByApp = {};
          var v = 0, pv = 0, clk = 0;
          allowedSlugs.forEach(function (slug) {
            if (row.by_app[slug]) {
              filteredByApp[slug] = row.by_app[slug];
              v += row.by_app[slug].visitors;
              pv += row.by_app[slug].pageviews;
              clk += row.by_app[slug].clicks;
            }
          });
          return {
            metric_date: row.metric_date,
            visitors: v,
            pageviews: pv,
            appstore_clicks: clk,
            home_visitors: 0,
            community_visitors: 0,
            by_app: filteredByApp,
            sources: row.sources,
            countries: row.countries,
            devices: row.devices
          };
        });
        var fbAllowed = canAccessFacebook(user);
        var ttAllowed = canAccessTikTok(user);
        var ytAllowed = canAccessYouTube(user);
        var extraFb = (st.fb_daily_overrides || []);
        var extraTt = (st.tiktok_daily_overrides || []);
        var extraYt = (st.yt_daily_overrides || []);
        var mergeDaily = function (base, ovs, key) {
          var map = {};
          base.forEach(function (r) { map[r[key]] = r; });
          ovs.forEach(function (r) { map[r[key]] = Object.assign({}, map[r[key]] || {}, r); });
          return Object.keys(map).sort().map(function (k) { return map[k]; }).filter(function (r) { return r.metric_date >= cutoff; });
        };
        var allIns = (st.social_insights_custom || []).concat(demo.socialInsights || []).filter(function (i) {
          return (i.channel === "facebook-guidnic" && fbAllowed) || (i.channel === "tiktok-guidnic" && ttAllowed) || (i.channel === "youtube-guidnic" && ytAllowed);
        }).sort(function (a, b) { return a.insight_date < b.insight_date ? 1 : -1; });
        return {
          appDaily: appRows,
          siteDaily: siteRows,
          payouts: isExec(user) ? st.payouts : [],
          fbDaily: fbAllowed ? mergeDaily(demo.fbDaily || [], extraFb, "metric_date") : [],
          fbPosts: fbAllowed ? (demo.fbPosts || []).slice() : [],
          fbError: null,
          tiktokDaily: ttAllowed ? mergeDaily(demo.tiktokDaily || [], extraTt, "metric_date") : [],
          tiktokVideos: ttAllowed ? (demo.tiktokVideos || []).slice() : [],
          tiktokError: null,
          ytDaily: ytAllowed ? mergeDaily(demo.ytDaily || [], extraYt, "metric_date") : [],
          ytVideos: ytAllowed ? (demo.ytVideos || []).slice() : [],
          ytError: null,
          socialInsights: allIns
        };
      }

      var sb = await ensureSupabase();
      // Server-side Postgres RLS automatically restricts Managers to assigned apps
      var appRes = await sb
        .from("app_daily_metrics")
        .select("*")
        .gte("metric_date", cutoff)
        .order("metric_date", { ascending: true });
      if (appRes.error) throw appRes.error;

      var payoutRows = [];
      if (isExec(user)) {
        var payRes = await sb.from("payouts").select("*").order("expected_date", { ascending: false });
        if (!payRes.error) payoutRows = payRes.data || [];
      }

      // Facebook / Meta Page Insights (RLS gated by `facebook-guidnic` assignment)
      var fbDaily = [], fbPosts = [], fbError = null;
      if (canAccessFacebook(user)) {
        var fbDRes = await sb
          .from("fb_page_daily_metrics")
          .select("*")
          .gte("metric_date", cutoff)
          .order("metric_date", { ascending: true });
        if (fbDRes.error) {
          fbError = fbDRes.error.message || "Facebook metrics table not migrated yet.";
        } else {
          fbDaily = fbDRes.data || [];
        }
        var fbPRes = await sb
          .from("fb_post_metrics")
          .select("*")
          .order("published_at", { ascending: false })
          .limit(50);
        if (!fbPRes.error) fbPosts = fbPRes.data || [];
      }

      // TikTok (@guidnic7) Account & Video Insights (RLS gated by `tiktok-guidnic` assignment)
      var tiktokDaily = [], tiktokVideos = [], tiktokError = null;
      if (canAccessTikTok(user)) {
        var ttDRes = await sb
          .from("tiktok_account_daily_metrics")
          .select("*")
          .gte("metric_date", cutoff)
          .order("metric_date", { ascending: true });
        if (ttDRes.error) {
          tiktokError = ttDRes.error.message || "TikTok metrics table not migrated yet.";
        } else {
          tiktokDaily = ttDRes.data || [];
        }
        var ttVRes = await sb
          .from("tiktok_video_metrics")
          .select("*")
          .order("published_at", { ascending: false })
          .limit(60);
        if (!ttVRes.error) tiktokVideos = ttVRes.data || [];
      }

      // YouTube (Guidnic) Channel & Shorts Insights (RLS gated by `youtube-guidnic` assignment)
      var ytDaily = [], ytVideos = [], ytError = null;
      if (canAccessYouTube(user)) {
        var ytDRes = await sb
          .from("yt_channel_daily_metrics")
          .select("*")
          .gte("metric_date", cutoff)
          .order("metric_date", { ascending: true });
        if (ytDRes.error) {
          ytError = ytDRes.error.message || "YouTube metrics table not migrated yet.";
        } else {
          ytDaily = ytDRes.data || [];
        }
        var ytVRes = await sb
          .from("yt_video_metrics")
          .select("*")
          .order("published_at", { ascending: false })
          .limit(60);
        if (!ytVRes.error) ytVideos = ytVRes.data || [];
      }

      // Shared Daily Insights Feed (RLS gated per channel)
      var socialInsights = [];
      if (canAccessFacebook(user) || canAccessTikTok(user) || canAccessYouTube(user)) {
        var insRes = await sb
          .from("social_daily_insights")
          .select("*")
          .order("insight_date", { ascending: false })
          .order("updated_at", { ascending: false })
          .limit(80);
        if (!insRes.error) socialInsights = insRes.data || [];
      }

      var evRes = await sb
        .from("site_events")
        .select("created_at, session_hash, event_type, path, app_slug, referrer_host, utm_source, country, device_type")
        .gte("created_at", cutoff + "T00:00:00Z");

      var siteMap = {};
      (evRes.data || []).forEach(function (ev) {
        var d = (ev.created_at || "").slice(0, 10);
        if (!siteMap[d]) {
          siteMap[d] = {
            metric_date: d,
            _sessions: {},
            visitors: 0,
            pageviews: 0,
            appstore_clicks: 0,
            home_visitors: 0,
            community_visitors: 0,
            by_app: {},
            sources: {},
            countries: {},
            devices: {}
          };
        }
        var row = siteMap[d];
        if (ev.session_hash && !row._sessions[ev.session_hash]) {
          row._sessions[ev.session_hash] = true;
          row.visitors += 1;
          var src = ev.utm_source || ev.referrer_host || "Direct";
          row.sources[src] = (row.sources[src] || 0) + 1;
          var ctry = ev.country || "Unknown";
          row.countries[ctry] = (row.countries[ctry] || 0) + 1;
          var dev = ev.device_type || "Desktop";
          row.devices[dev] = (row.devices[dev] || 0) + 1;
        }
        if (ev.event_type === "pageview") row.pageviews += 1;
        if (ev.event_type === "appstore_click") row.appstore_clicks += 1;
        if (ev.app_slug) {
          if (!row.by_app[ev.app_slug]) row.by_app[ev.app_slug] = { visitors: 0, pageviews: 0, clicks: 0 };
          if (ev.event_type === "pageview") {
            row.by_app[ev.app_slug].pageviews += 1;
            row.by_app[ev.app_slug].visitors += 1;
          }
          if (ev.event_type === "appstore_click") row.by_app[ev.app_slug].clicks += 1;
        }
      });

      var siteDaily = Object.keys(siteMap).sort().map(function (k) { return siteMap[k]; });
      return {
        appDaily: appRes.data || [],
        siteDaily: siteDaily,
        payouts: payoutRows,
        fbDaily: fbDaily,
        fbPosts: fbPosts,
        fbError: fbError,
        tiktokDaily: tiktokDaily,
        tiktokVideos: tiktokVideos,
        tiktokError: tiktokError,
        ytDaily: ytDaily,
        ytVideos: ytVideos,
        ytError: ytError,
        socialInsights: socialInsights
      };
    },

    triggerSocialSync: async function (user, source, days) {
      if (!isCEO(user)) throw new Error("Only the CEO can trigger a live sync.");
      if (!isLive) return { ok: true, results: [{ source: source, note: "Preview Mode sample data refreshed." }] };
      var sb = await ensureSupabase();
      var res = await sb.functions.invoke("sync-metrics", {
        body: { days: days || 14, sources: [source] }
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

      if (!isLive) {
        var st = loadDemoState();
        if (entry.save_metrics) {
          if (isFb) {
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
              metric_date: date, channel_id: "guidnic", channel_title: "Guidnic",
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
      if (entry.save_metrics) {
        if (isFb) {
          var fbRow = {
            metric_date: date,
            page_id: "840892329111457",
            page_name: "Guidnic",
            views: Math.max(0, Math.round(Number(entry.views || 0))),
            organic_views: Math.max(0, Math.round(Number(entry.views || 0))),
            reach: Math.max(0, Math.round(Number(entry.reach || 0))),
            page_visits: Math.max(0, Math.round(Number(entry.page_visits || 0))),
            engagements: Math.max(0, Math.round(Number(entry.engagements || 0))),
            video_views: Math.max(0, Math.round(Number(entry.video_views || 0))),
            followers_total: Math.max(0, Math.round(Number(entry.followers_total || 0))),
            new_follows: Math.max(0, Math.round(Number(entry.new_follows || 0))),
            unfollows: Math.max(0, Math.round(Number(entry.unfollows || 0))),
            link_clicks: Math.max(0, Math.round(Number(entry.link_clicks || 0))),
            ad_spend: Number(Number(entry.ad_spend || 0).toFixed(2)),
            updated_at: new Date().toISOString()
          };
          var fbSave = await sb.from("fb_page_daily_metrics").upsert(fbRow, { onConflict: "metric_date,page_id" });
          if (fbSave.error) throw fbSave.error;
        } else if (isYt) {
          var ytRow = {
            metric_date: date,
            channel_id: "guidnic",
            channel_title: "Guidnic",
            views: Math.max(0, Math.round(Number(entry.views || 0))),
            shorts_views: Math.max(0, Math.round(Number(entry.shorts_views || 0))),
            watch_minutes: Number(Number(entry.watch_minutes || 0).toFixed(2)),
            avg_view_seconds: Number(Number(entry.avg_view_seconds || 0).toFixed(2)),
            likes: Math.max(0, Math.round(Number(entry.likes || 0))),
            comments: Math.max(0, Math.round(Number(entry.comments || 0))),
            shares: Math.max(0, Math.round(Number(entry.shares || 0))),
            subscribers_total: Math.max(0, Math.round(Number(entry.subscribers_total || 0))),
            subscribers_gained: Math.max(0, Math.round(Number(entry.subscribers_gained || 0))),
            subscribers_lost: Math.max(0, Math.round(Number(entry.subscribers_lost || 0))),
            updated_at: new Date().toISOString()
          };
          var ytSave = await sb.from("yt_channel_daily_metrics").upsert(ytRow, { onConflict: "metric_date,channel_id" });
          if (ytSave.error) throw ytSave.error;
        } else {
          var ttRow = {
            metric_date: date,
            account_handle: "@guidnic7",
            display_name: "Guidnic",
            views: Math.max(0, Math.round(Number(entry.views || 0))),
            profile_views: Math.max(0, Math.round(Number(entry.profile_views || 0))),
            likes: Math.max(0, Math.round(Number(entry.likes || 0))),
            comments: Math.max(0, Math.round(Number(entry.comments || 0))),
            shares: Math.max(0, Math.round(Number(entry.shares || 0))),
            saves: Math.max(0, Math.round(Number(entry.saves || 0))),
            followers_total: Math.max(0, Math.round(Number(entry.followers_total || 0))),
            new_follows: Math.max(0, Math.round(Number(entry.new_follows || 0))),
            avg_watch_seconds: Number(Number(entry.avg_watch_seconds || 0).toFixed(2)),
            full_watch_rate: Number(Number(entry.full_watch_rate || 0).toFixed(2)),
            updated_at: new Date().toISOString()
          };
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
      var res = await sb
        .from("reports")
        .select("*, author:profiles!reports_author_id_fkey(full_name, role, job_code), report_reads(user_id, read_at, reader:profiles!report_reads_user_id_fkey(full_name, role)), report_comments(id, body, created_at, commenter:profiles!report_comments_author_id_fkey(full_name, role))")
        .order("created_at", { ascending: false });
      if (res.error) throw res.error;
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
      var lRes = await sb.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(40);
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
          active: p.active,
          last_login_at: p.last_login_at
        };
      });
      return { users: users, audit_logs: lRes.data || [] };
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
        (CFG.APPS || []).map(function (a) { return { scope: a.slug, name: a.name }; }),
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
          var meta = scope === "website" ? { name: "Guidnic.com Website & General" } : ((CFG.APPS || []).find(function (a) { return a.slug === scope; }) || { name: scope });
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
        if (window.location.pathname.indexOf("/portal/") === 0) return; // Don't count internal portal visits as public traffic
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
        var deviceType = /iPad|Tablet/i.test(ua) ? "iPad" : /iPhone|Mobile|Android/i.test(ua) ? "iPhone" : "Desktop";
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
      var dl = 0, adRev = 0, iapNet = 0, imps = 0, dauSum = 0, d1Sum = 0;
      rows.forEach(function (r) {
        dl += Number(r.downloads || 0);
        adRev += Number(r.ad_revenue || 0);
        iapNet += Number(r.iap_net_revenue || 0);
        imps += Number(r.ad_impressions || 0);
        dauSum += Number(r.dau || 0);
        d1Sum += Number(r.d1_ret || 0);
      });
      return {
        downloads30d: dl,
        totalNet30d: +(adRev + iapNet).toFixed(2),
        adRev30d: +adRev.toFixed(2),
        iapNet30d: +iapNet.toFixed(2),
        impressions30d: imps,
        avgDau: Math.round(dauSum / rows.length),
        avgD1: +(d1Sum / rows.length).toFixed(1)
      };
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
      return (CFG.APPS || []).find(function (a) { return a.slug === slug; }) || null;
    },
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
