/* Public App Store ratings from /data/apple-ratings.json. Hides itself if that file fails. */
(function () {
  var MAX_REVIEWS = 3;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function hasRating(app) {
    var count = Number(app && app.rating_count);
    var avg = Number(app && app.avg_rating);
    return count > 0 && avg > 0;
  }

  function stars(rating) {
    var n = Math.round(Number(rating));
    if (!isFinite(n) || n < 0) n = 0;
    if (n > 5) n = 5;
    if (!n) return "";
    return '<span class="stars" aria-hidden="true"><span class="star-on">' +
      "★★★★★".slice(0, n) + '</span><span class="star-off">' + "★★★★★".slice(n) + "</span></span>";
  }

  function countLabel(avg, count) {
    var n = Number(count) || 0;
    return Number(avg).toFixed(1) + " · " + n + (n === 1 ? " rating" : " ratings");
  }

  function formatDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    } catch (e) {
      return "";
    }
  }

  function storeUrl(app, id) {
    if (app && app.store_url) return app.store_url;
    return "https://apps.apple.com/us/app/id" + id;
  }

  function emptyLine(url) {
    return 'No ratings yet. <a href="' + esc(url) + '" target="_blank" rel="noopener">Be the first to rate it!</a>';
  }

  function decorate() {
    if (typeof window.guidnicDecorateStoreLinks === "function") window.guidnicDecorateStoreLinks();
  }

  function reviewList(app) {
    var list = (app.reviews || []).filter(function (rev) {
      return rev && (rev.content || rev.title);
    }).slice(0, MAX_REVIEWS);
    if (!list.length) return "";
    return '<ul class="store-reviews">' + list.map(function (rev) {
      var when = formatDate(rev.updated);
      var by = esc(rev.author || "App Store") + (when ? " · " + esc(when) : "");
      var title = rev.title ? '<span class="store-review-title">' + esc(rev.title) + "</span>" : "";
      return '<li class="store-review"><p class="store-review-top">' + stars(rev.rating) + title +
        '</p><p class="store-review-body">' + esc(rev.content || "") +
        '</p><p class="store-review-by">' + by + "</p></li>";
    }).join("") + "</ul>";
  }

  function mountGame(app, id) {
    var btn = document.querySelector(".game-hero .btn");
    if (!btn || !btn.parentNode || btn.parentNode.querySelector(".store-ratings")) return;
    var block = document.createElement("div");
    block.className = "store-ratings";
    block.setAttribute("aria-label", "App Store ratings");
    var heroLink = document.querySelector(".game-hero a.btn[href*='apps.apple.com']");
    var url = heroLink ? heroLink.getAttribute("href") : storeUrl(app, id);
    if (!hasRating(app)) {
      block.innerHTML = '<p class="store-rating-empty">' + emptyLine(url) + "</p>";
    } else {
      block.innerHTML = '<p class="store-rating-line">' + stars(app.avg_rating) +
        "<span>" + esc(countLabel(app.avg_rating, app.rating_count)) + "</span></p>" + reviewList(app);
    }
    btn.insertAdjacentElement("afterend", block);
  }

  function mountCard(card, app, id) {
    if (card.querySelector(".card-rating")) return;
    var line = document.createElement("p");
    line.className = "card-rating";
    if (!hasRating(app)) {
      line.innerHTML = emptyLine(storeUrl(app, id));
    } else {
      line.innerHTML = stars(app.avg_rating) + " " + esc(countLabel(app.avg_rating, app.rating_count));
    }
    card.insertBefore(line, card.querySelector(".card-actions"));
  }

  function pageAppId() {
    var meta = document.querySelector('meta[name="apple-itunes-app"]');
    if (!meta) return "";
    var match = /app-id=(\d+)/.exec(meta.getAttribute("content") || "");
    return match ? match[1] : "";
  }

  function boot(data) {
    var apps = (data && data.apps) || {};
    var pageId = pageAppId();
    if (pageId && apps[pageId] && document.querySelector(".game-hero")) mountGame(apps[pageId], pageId);
    var cards = document.querySelectorAll(".game-card[data-app-id]");
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].getAttribute("data-app-id");
      if (id && apps[id]) mountCard(cards[i], apps[id], id);
    }
    decorate();
  }

  fetch("/data/apple-ratings.json", { credentials: "same-origin", cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("ratings");
      return res.json();
    })
    .then(boot)
    .catch(function () {});
})();
