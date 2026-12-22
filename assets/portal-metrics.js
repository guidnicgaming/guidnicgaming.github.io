/* Shared portal math. Empty, zero, and schema-default values stay out of averages and charts. */
(function () {
  function num(v) {
    if (v == null || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function sum(rows, key) {
    var total = 0;
    (rows || []).forEach(function (r) {
      var n = num(r[key]);
      if (n != null) total += n;
    });
    return total;
  }

  function hasSignal(rows, key) {
    return (rows || []).some(function (r) {
      var n = num(r[key]);
      return n != null && n !== 0;
    });
  }

  function avgSignal(rows, key) {
    var vals = [];
    (rows || []).forEach(function (r) {
      var n = num(r[key]);
      if (n == null || n === 0) return;
      vals.push(n);
    });
    if (!vals.length) return null;
    return vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
  }

  function isSentinelCrash(n) {
    return n != null && Math.abs(n - 99.8) < 0.001;
  }

  function crashState(rows, app) {
    var vals = [];
    (rows || []).forEach(function (r) {
      var n = num(r.crash_free_rate);
      if (n != null) vals.push(n);
    });
    var real = vals.filter(function (n) { return !isSentinelCrash(n); });
    if (real.length) {
      return { state: "ok", value: real.reduce(function (a, b) { return a + b; }, 0) / real.length };
    }
    var fromApp = app ? num(app.crashFree) : null;
    if (fromApp != null && !isSentinelCrash(fromApp)) return { state: "ok", value: fromApp };
    return { state: "none", sentinel: vals.length > 0 };
  }

  var appleRatings = null;

  function loadAppleRatings() {
    if (loadAppleRatings._p) return loadAppleRatings._p;
    loadAppleRatings._p = fetch("/data/apple-ratings.json", { credentials: "same-origin", cache: "no-cache" })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        appleRatings = data && data.apps ? data : null;
        return appleRatings;
      })
      .catch(function () {
        appleRatings = null;
        return null;
      });
    return loadAppleRatings._p;
  }

  function normName(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  function appleEntry(app) {
    var apps = appleRatings && appleRatings.apps;
    if (!apps || !app) return null;
    var id = app.appStoreId ? String(app.appStoreId) : "";
    if (id && apps[id]) return apps[id];
    var slug = String(app.slug || "");
    var path = String(app.url || "").replace(/^\/+|\/+$/g, "").split("/")[0].toLowerCase();
    var aliases = { tiktaktwist: "tik-tak-twist", pearlwave: "block-tide" };
    var pathSlug = aliases[path] || path;
    var name = normName(app.name);
    var keys = Object.keys(apps);
    for (var i = 0; i < keys.length; i++) {
      var entry = apps[keys[i]];
      if (!entry) continue;
      if (slug && entry.slug === slug) return entry;
      if (pathSlug && entry.slug === pathSlug) return entry;
      if (name && normName(entry.name) === name) return entry;
    }
    return null;
  }

  function measuredRating(rows, app) {
    var sorted = (rows || []).slice().sort(function (a, b) {
      return String(a.metric_date) < String(b.metric_date) ? 1 : -1;
    });
    var rating = null;
    var reviews = null;
    var saw = false;
    sorted.forEach(function (r) {
      if (saw) return;
      var rt = num(r.avg_rating);
      var rv = num(r.review_count);
      if (rt == null && rv == null) return;
      saw = true;
      rating = rt;
      reviews = rv;
    });
    if (!saw && app) {
      rating = num(app.rating);
      reviews = num(app.reviews);
      if (rating != null || reviews != null) saw = true;
    }
    return { saw: saw, rating: rating, reviews: reviews };
  }

  function ratingState(rows, app) {
    var measured = measuredRating(rows, app);
    var apple = appleEntry(app);
    var items = apple && Array.isArray(apple.reviews) ? apple.reviews : [];
    var storeUrl = apple && apple.store_url ? apple.store_url : "";
    if (measured.reviews != null && measured.reviews > 0) {
      return { state: "ok", rating: measured.rating, reviews: measured.reviews, items: items, storeUrl: storeUrl };
    }
    if (apple) {
      var count = num(apple.rating_count);
      if (count == null) count = num(apple.review_count);
      var avg = num(apple.avg_rating);
      if (count != null && count > 0 && avg != null && avg > 0) {
        return { state: "ok", rating: avg, reviews: count, items: items, storeUrl: storeUrl };
      }
      return { state: "empty", rating: null, reviews: 0, items: items, storeUrl: storeUrl };
    }
    if (measured.saw && measured.reviews === 0) {
      return { state: "empty", rating: null, reviews: 0, items: [], storeUrl: "" };
    }
    return { state: "none", items: [] };
  }

  function engagementAwaiting(rows) {
    return !hasSignal(rows, "dau") && !hasSignal(rows, "mau") && !hasSignal(rows, "wau") &&
      !hasSignal(rows, "d1_ret") && !hasSignal(rows, "d7_ret") && !hasSignal(rows, "d30_ret");
  }

  function rowsOn(rows, date) {
    return (rows || []).filter(function (r) { return r.metric_date === date; });
  }

  function align(dates, rows, fn) {
    return (dates || []).map(function (d) {
      var day = rowsOn(rows, d);
      if (!day.length) return null;
      var v = fn(day);
      return v == null || !isFinite(v) ? null : v;
    });
  }

  // Days with no row for any app, between the first and last day that have one. Apple sends no report for a day without sales.
  function blankDays(data) {
    var have = {}, first = null, last = null;
    (data.appDaily || []).concat(data.appDailyPrev || []).forEach(function (r) {
      var d = r.metric_date;
      have[d] = true;
      if (!first || d < first) first = d;
      if (!last || d > last) last = d;
    });
    return ((data.window && data.window.dates) || []).filter(function (d) { return first && d > first && d < last && !have[d]; });
  }

  function delta(curr, prev) {
    if (curr == null || prev == null) return null;
    if (!isFinite(curr) || !isFinite(prev) || prev === 0) return null;
    return ((curr - prev) / Math.abs(prev)) * 100;
  }

  function adFromRow(r) {
    return {
      req: num(r.ad_requests) || 0,
      matched: num(r.ad_matched_requests) || 0,
      imps: num(r.ad_impressions) || 0,
      clicks: num(r.ad_clicks) || 0,
      earn: num(r.ad_revenue) || 0
    };
  }

  function addAd(a, b) {
    a.req += b.req || 0;
    a.matched += b.matched || 0;
    a.imps += b.imps || 0;
    a.clicks += b.clicks || 0;
    a.earn += b.earn || 0;
    return a;
  }

  function adRates(c) {
    return {
      ecpm: c.imps ? (c.earn / c.imps) * 1000 : null,
      match: c.req ? (c.matched / c.req) * 100 : null,
      show: c.matched ? Math.min(100, (c.imps / c.matched) * 100) : null,
      ctr: c.imps ? (c.clicks / c.imps) * 100 : null
    };
  }

  function totals(rows) {
    var ad = { req: 0, matched: 0, imps: 0, clicks: 0, earn: 0 };
    (rows || []).forEach(function (r) { addAd(ad, adFromRow(r)); });
    return {
      downloads: sum(rows, "downloads"),
      redownloads: sum(rows, "redownloads"),
      iapGross: sum(rows, "iap_gross_revenue"),
      iapNet: sum(rows, "iap_net_revenue"),
      iapCount: sum(rows, "iap_purchases"),
      refunds: sum(rows, "refunds"),
      adRev: sum(rows, "ad_revenue"),
      spend: sum(rows, "marketing_spend"),
      ad: ad,
      rates: adRates(ad),
      net: sum(rows, "iap_net_revenue") + sum(rows, "ad_revenue"),
      gross: sum(rows, "iap_gross_revenue") + sum(rows, "ad_revenue"),
      hasRows: (rows || []).length > 0,
      appleAwaiting: engagementAwaiting(rows || []),
      crash: crashState(rows || []),
      spendKnown: hasSignal(rows, "marketing_spend")
    };
  }

  function siteTotals(siteRows, appSlug) {
    var sessions = 0, pageviews = 0, clicks = 0, sources = {}, countries = {};
    (siteRows || []).forEach(function (s) {
      var v = s.visitors, pv = s.pageviews, clk = s.appstore_clicks, src = s.sources || {}, ctry = s.countries || {};
      if (appSlug && appSlug !== "all") {
        var sub = (s.by_app && s.by_app[appSlug]) || { visitors: 0, pageviews: 0, clicks: 0 };
        v = sub.visitors; pv = sub.pageviews; clk = sub.clicks;
        src = {}; ctry = {};
      }
      sessions += v || 0; pageviews += pv || 0; clicks += clk || 0;
      Object.keys(src).forEach(function (k) { sources[k] = (sources[k] || 0) + src[k]; });
      Object.keys(ctry).forEach(function (k) { if (k && k !== "Unknown") countries[k] = (countries[k] || 0) + ctry[k]; });
    });
    return {
      sessions: sessions,
      pageviews: pageviews,
      clicks: clicks,
      ctr: sessions ? (clicks / sessions) * 100 : null,
      sources: sources,
      countries: countries
    };
  }

  function byApp(rows, apps) {
    var map = {};
    (apps || []).forEach(function (app) {
      map[app.slug] = { app: app, rows: [], downloads: 0, net: 0, adRev: 0, iapNet: 0, imps: 0, req: 0, matched: 0, sku: {} };
    });
    (rows || []).forEach(function (r) {
      if (!map[r.app_slug]) {
        map[r.app_slug] = {
          app: { slug: r.app_slug, name: r.app_slug, status: "Unknown", icon: "/assets/logo.svg", url: "/" },
          rows: [], downloads: 0, net: 0, adRev: 0, iapNet: 0, imps: 0, req: 0, matched: 0, sku: {}
        };
      }
      var g = map[r.app_slug];
      g.rows.push(r);
      g.downloads += num(r.downloads) || 0;
      g.adRev += num(r.ad_revenue) || 0;
      g.iapNet += num(r.iap_net_revenue) || 0;
      g.imps += num(r.ad_impressions) || 0;
      g.req += num(r.ad_requests) || 0;
      g.matched += num(r.ad_matched_requests) || 0;
      g.net = g.adRev + g.iapNet;
      if (r.iap_sku_breakdown) {
        Object.keys(r.iap_sku_breakdown).forEach(function (sku) {
          g.sku[sku] = (g.sku[sku] || 0) + (num(r.iap_sku_breakdown[sku]) || 0);
        });
      }
    });
    return Object.keys(map).map(function (slug) {
      var g = map[slug];
      g.hasRows = g.rows.length > 0;
      g.ecpm = g.imps ? (g.adRev / g.imps) * 1000 : null;
      g.match = g.req ? (g.matched / g.req) * 100 : null;
      g.crash = crashState(g.rows, g.app);
      g.rating = ratingState(g.rows, g.app);
      g.dau = avgSignal(g.rows, "dau");
      g.d1 = avgSignal(g.rows, "d1_ret");
      g.d7 = avgSignal(g.rows, "d7_ret");
      g.arpdau = (g.dau && sum(g.rows.filter(function (r) { return (num(r.dau) || 0) > 0; }), "dau"))
        ? g.net / sum(g.rows, "dau")
        : null;
      if (!hasSignal(g.rows, "dau")) g.arpdau = null;
      else {
        var dauSum = 0;
        g.rows.forEach(function (r) { var n = num(r.dau); if (n) dauSum += n; });
        g.arpdau = dauSum ? g.net / dauSum : null;
      }
      return g;
    }).sort(function (a, b) { return (b.net || 0) - (a.net || 0); });
  }

  function allEmpty(rows, pick) {
    if (!rows || !rows.length) return true;
    return rows.every(function (r) {
      var v = pick(r);
      if (v == null || v === "" || v === 0) return true;
      if (typeof v === "object") return !Object.keys(v).length;
      return false;
    });
  }

  function objectSum(rows, key) {
    var out = {};
    (rows || []).forEach(function (r) {
      var obj = r[key];
      if (!obj || typeof obj !== "object") return;
      Object.keys(obj).forEach(function (k) {
        var cell = obj[k];
        var n = typeof cell === "number" ? cell : num(cell && (cell.earn != null ? cell.earn : cell));
        if (n) out[k] = (out[k] || 0) + n;
      });
    });
    return out;
  }

  window.GuidnicMetrics = {
    num: num,
    sum: sum,
    hasSignal: hasSignal,
    avgSignal: avgSignal,
    crashState: crashState,
    ratingState: ratingState,
    loadAppleRatings: loadAppleRatings,
    engagementAwaiting: engagementAwaiting,
    align: align,
    blankDays: blankDays,
    delta: delta,
    adFromRow: adFromRow,
    addAd: addAd,
    adRates: adRates,
    totals: totals,
    siteTotals: siteTotals,
    byApp: byApp,
    allEmpty: allEmpty,
    objectSum: objectSum,
    rowsOn: rowsOn
  };
})();
