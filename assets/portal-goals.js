/* "Road to getting paid": what each platform asks for before it pays, for Guidnic (Social) and the channel pages.
 * Shared rules only. Each page passes in its own numbers, so the two brands are never mixed.
 * Rules read on the platforms' own help pages on CHECKED; re-check them before applying. */
(function () {
  var CHECKED = "December 20, 2026";
  var LABELS = { youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram", facebook: "Facebook", x: "X" };

  // key = a number the page passes in. A number the portal cannot read shows as a dash.
  var PROGRAMS = {
    youtube: {
      goals: [
        { program: "Early tier (fan funding)", label: "Subscribers", key: "followers", target: 500 },
        { program: "Early tier (fan funding)", label: "Shorts views in 90 days", key: "shorts90", target: 3000000 },
        { program: "Ad money", label: "Subscribers", key: "followers", target: 1000 },
        { program: "Ad money", label: "Shorts views in 90 days", key: "shorts90", target: 20000000 }
      ],
      note: "Watch hours on long videos can replace the Shorts views: 3,000 for the early tier, 8,000 for ad money. Check them in YouTube Studio. Until January 31, 2027 the ad money bar is lower: 4,000 hours or 10 million Shorts views.",
      url: "https://support.google.com/youtube/answer/12843009"
    },
    tiktok: {
      goals: [
        { program: "Creator Rewards", label: "Followers", key: "followers", target: 10000 },
        { program: "Creator Rewards", label: "Views in 30 days", key: "views30", target: 100000 },
        { program: "Creator Rewards", label: "Videos of 1 minute or longer", key: "minuteVideos", target: 1 }
      ],
      note: "Only original videos of at least 1 minute, posted after joining, earn money. Shorter ones still count toward followers and views. It must be a Personal account: Business accounts are not eligible.",
      url: "https://www.tiktok.com/support/faq_detail?id=7581821550694013452"
    },
    instagram: {
      goals: [
        { program: "Gifts on Reels", label: "Followers", key: "followers", target: 500 },
        { program: "Subscriptions", label: "Followers", key: "followers", target: 10000 }
      ],
      note: "Both need a professional account. Gifts pay 1 cent per star. Bonuses are by invitation only, so there is no number to aim for.",
      url: "https://help.instagram.com/738469380549477"
    },
    facebook: {
      goals: [
        { program: "Stars", label: "Followers, held for 30 days", key: "followers", target: 500 },
        { program: "Subscriptions", label: "Followers", key: "followers", target: 10000 }
      ],
      note: "Subscriptions also need 50,000 post engagements or 180,000 watch minutes in 60 days, and 250 returning viewers can replace the 10,000 followers. Content Monetization, which pays for Reels and videos, is by invitation only. Check Meta Business Suite for an invite.",
      url: "https://creators.facebook.com/tools/stars"
    },
    x: {
      goals: [
        { program: "Original Content Rewards", label: "Verified followers", key: "verifiedFollowers", target: 500 },
        { program: "Original Content Rewards", label: "Home Timeline views from verified users in 90 days", key: "verifiedViews90", target: 500000 }
      ],
      note: "The portal can't read either number, so check them in X Creator Studio. It also needs a paid X Premium plan. This replaced Creator Revenue Sharing, which ended September 7, 2026.",
      url: "https://help.x.com/en/using-x/original-content-rewards"
    }
  };

  function number(v) { return v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v); }

  function progress(have, target) {
    if (have === null) return null;
    return Math.max(0, Math.min(100, have / target * 100));
  }

  // Rounded down, so a goal never reads 100% before it is met.
  function pctText(pct) {
    if (pct === null) return "—";
    if (pct >= 100) return "Reached";
    return pct > 0 && pct < 0.1 ? "under 0.1%" : (Math.floor(pct * 10) / 10).toFixed(1) + "%";
  }

  function table(ctx, rows, withPlatform) {
    var int = ctx.P.fmtInt, esc = ctx.esc;
    return '<div class="table-scroll"><table class="p-table"><thead><tr>' + (withPlatform ? "<th>Platform</th>" : "") +
      '<th>Pays through</th><th>Goal</th><th class="num">Now</th><th class="num">Needed</th><th class="num">Progress</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var have = number(r.have[r.goal.key]);
        return "<tr>" + (withPlatform ? '<td><a href="#' + r.platform + '">' + LABELS[r.platform] + "</a></td>" : "") +
          "<td>" + esc(r.goal.program) + "</td><td>" + esc(r.goal.label) + '</td><td class="num">' + (have === null ? "—" : int(have)) +
          '</td><td class="num">' + int(r.goal.target) + '</td><td class="num">' + pctText(progress(have, r.goal.target)) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  function rowsFor(platform, have) {
    return PROGRAMS[platform].goals.map(function (g) { return { platform: platform, goal: g, have: have || {} }; });
  }

  window.GuidnicGoals = {
    has: function (platform) { return Boolean(PROGRAMS[platform]); },
    // One platform's card.
    card: function (ctx, platform, have) {
      var p = PROGRAMS[platform];
      if (!p) return "";
      return ctx.card("Road to getting paid", "What " + LABELS[platform] + " asks for before it pays. Rules checked " + CHECKED + ".",
        table(ctx, rowsFor(platform, have), false) + '<p class="p-card-sub">' + ctx.esc(p.note) +
        ' <a href="' + p.url + '" target="_blank" rel="noopener">Official rules</a></p>');
    },
    // The program nearest to paying. A program is only as close as its furthest goal; unknown numbers count as not close.
    closest: function (all) {
      var best = null;
      Object.keys(all).forEach(function (id) {
        var byProgram = {};
        rowsFor(id, all[id]).forEach(function (r) {
          var have = number(r.have[r.goal.key]), pct = progress(have, r.goal.target);
          var row = { name: LABELS[id] + " " + r.goal.program, now: have || 0, target: r.goal.target, what: r.goal.label.toLowerCase(), raw: pct === null ? -1 : pct, pct: pctText(pct) };
          if (!byProgram[r.goal.program] || row.raw < byProgram[r.goal.program].raw) byProgram[r.goal.program] = row;
        });
        Object.keys(byProgram).forEach(function (k) {
          var row = byProgram[k];
          if (row.raw >= 0 && row.raw < 100 && (!best || row.raw > best.raw)) best = row;
        });
      });
      return best;
    },
    // Every platform together. all = { tiktok: {followers, views30, ...}, ... }; platforms left out are not shown.
    overview: function (ctx, all) {
      var rows = [];
      Object.keys(PROGRAMS).forEach(function (id) { if (all[id]) rows = rows.concat(rowsFor(id, all[id])); });
      if (!rows.length) return "";
      return ctx.card("Road to getting paid", "What each platform asks for before it pays. Open a platform for the fine print. Rules checked " + CHECKED + ".", table(ctx, rows, true));
    }
  };
})();
