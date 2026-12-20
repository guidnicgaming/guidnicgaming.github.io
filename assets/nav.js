(function () {
  var header = document.querySelector('.site-header');
  var wrap = header ? header.querySelector('.wrap') : null;
  var nav = header ? header.querySelector('.nav') : null;

  /* ---------- Existing mobile hamburger menu ---------- */
  if (header && wrap && nav) {
    var btn = header.querySelector('.nav-toggle');
    if (!btn) {
      btn = document.createElement('button');
      btn.className = 'nav-toggle';
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Toggle navigation');
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML = '<span></span><span></span><span></span>';
      wrap.insertBefore(btn, nav);
    }

    function setOpen(open) {
      header.classList.toggle('nav-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!header.classList.contains('nav-open'));
    });

    nav.addEventListener('click', function (e) {
      if (e.target && e.target.tagName === 'A') setOpen(false);
    });

    document.addEventListener('click', function (e) {
      if (header.classList.contains('nav-open') && !header.contains(e.target)) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('nav-open')) {
        setOpen(false);
        btn.focus();
      }
    });
  }

  /* ---------- Portal Integration (Auth Tabs, App Quick-Bar & Visit Beacon) ---------- */
  function loadCSS(href) {
    if (document.querySelector('link[href="' + href + '"]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = href;
    document.head.appendChild(l);
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (document.querySelector('script[src="' + src + '"]')) {
        resolve();
        return;
      }
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function detectAppSlug() {
    var portal = window.GuidnicPortal;
    if (portal && portal.resolveSlugFromPath) return portal.resolveSlugFromPath(window.location.pathname);
    var seg = String(window.location.pathname || '').replace(/^\/+|\/+$/g, '').split('/')[0].toLowerCase();
    var aliases = { pearlwave: 'block-tide', tiktaktwist: 'tik-tak-twist', saltwick: 'sortside' };
    return aliases[seg] || null;
  }

  function addFooterSocialLinks() {
    var footer = document.querySelector('.site-footer .wrap');
    if (!footer || footer.querySelector('.footer-social')) return;
    if (document.querySelector('.follow-row')) return; // the page already lists them
    var span = document.createElement('span');
    span.className = 'footer-social';
    [
      ['YouTube', 'https://www.youtube.com/@Guidnic'],
      ['TikTok', 'https://www.tiktok.com/@guidnic7'],
      ['Instagram', 'https://www.instagram.com/guidnic/'],
      ['Facebook', 'https://www.facebook.com/840892329111457'],
      ['X', 'https://x.com/GuidnicGaming'],
      ['Reddit', 'https://www.reddit.com/user/Guidnic']
    ].forEach(function (pair) {
      var a = document.createElement('a');
      a.href = pair[1];
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = pair[0];
      span.appendChild(a);
    });
    var loginWrap = footer.querySelector('.footer-login');
    if (loginWrap) footer.insertBefore(span, loginWrap);
    else footer.appendChild(span);
  }

  function addFooterLoginLink(isLoggedIn) {
    var footer = document.querySelector('.site-footer .wrap');
    if (!footer) return;
    var a = footer.querySelector('.footer-login-link');
    if (!a) {
      var span = document.createElement('span');
      span.className = 'footer-login';
      a = document.createElement('a');
      a.className = 'footer-login-link';
      span.appendChild(a);
      footer.appendChild(span);
    }
    a.href = isLoggedIn ? '/portal/home.html' : '/portal/login.html';
    a.textContent = isLoggedIn ? 'Exec Portal' : 'Exec Login';
  }

  function renderPortalNav(user, portal) {
    if (!nav || nav.querySelector('.nav-portal')) return;
    var path = window.location.pathname || '';
    var roleMeta = (portal.config.ROLES && portal.config.ROLES[user.role]) || { label: user.role, color: '#f2a51f' };

    var sep = document.createElement('span');
    sep.className = 'nav-sep';
    sep.setAttribute('aria-hidden', 'true');
    nav.appendChild(sep);

    var portalLink = document.createElement('a');
    portalLink.className = 'nav-portal' + (path.indexOf('/portal/') === 0 ? ' active' : '');
    portalLink.href = '/portal/home.html';
    portalLink.textContent = 'Admin Portal';
    nav.appendChild(portalLink);

    var pill = document.createElement('span');
    pill.className = 'nav-user-pill';
    pill.innerHTML =
      '<span class="nav-role-dot" style="background:' + roleMeta.color + '"></span>' +
      '<span>' + roleMeta.label + '</span>' +
      '<button type="button" class="nav-signout-btn">Sign out</button>';
    pill.querySelector('.nav-signout-btn').addEventListener('click', function () {
      portal.signOut().then(function () {
        if (window.location.pathname.indexOf('/portal/') === 0) {
          window.location.href = '/portal/login.html';
        } else {
          window.location.reload();
        }
      });
    });
    nav.appendChild(pill);
  }

  function injectAppQuickBar(user, portal, slug) {
    var hero = document.querySelector('.game-hero');
    if (!hero || document.querySelector('.exec-quickbar')) return;
    var app = portal.appBySlug(slug);
    if (!app) return;

    portal.getAppQuickSummary(user, slug).then(function (sum) {
      if (!sum) return;
      var roleMeta = portal.config.ROLES[user.role] || { label: user.role };
      var bar = document.createElement('div');
      bar.className = 'exec-quickbar';
      bar.innerHTML =
        '<div class="wrap exec-quickbar-inner">' +
          '<div class="exec-quickbar-title"><span>●</span> ' + roleMeta.label + ' View · ' + app.name + ' (30d)</div>' +
          '<div class="exec-quickbar-metrics">' +
            '<div class="exec-qm"><span>Net Revenue</span><strong>' + portal.fmtMoney(sum.totalNet30d) + '</strong></div>' +
            '<div class="exec-qm"><span>Ad Impressions</span><strong>' + portal.fmtInt(sum.impressions30d) + '</strong></div>' +
            '<div class="exec-qm"><span>Downloads</span><strong>' + portal.fmtInt(sum.downloads30d) + '</strong></div>' +
            '<div class="exec-qm"><span>Avg DAU</span><strong>' + (sum.avgDau == null ? 'Awaiting data' : portal.fmtInt(sum.avgDau)) + '</strong></div>' +
            '<div class="exec-qm"><span>D1 Retention</span><strong>' + (sum.avgD1 == null ? 'Awaiting data' : portal.fmtPct(sum.avgD1)) + '</strong></div>' +
          '</div>' +
          '<div class="exec-quickbar-actions">' +
            '<a href="/portal/app.html?app=' + encodeURIComponent(slug) + '">App page</a>' +
            '<a class="secondary" href="/portal/reports.html?app=' + encodeURIComponent(slug) + '">Reports</a>' +
          '</div>' +
        '</div>';
      hero.insertAdjacentElement('afterend', bar);
    });
  }

  function resolveAttributionSource() {
    var src = '';
    try {
      var params = new URLSearchParams(window.location.search);
      var qSrc = (params.get('utm_source') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24);
      if (qSrc) {
        sessionStorage.setItem('guidnic_utm_source', qSrc);
        return qSrc;
      }
      src = sessionStorage.getItem('guidnic_utm_source') || '';
      if (!src && document.referrer) {
        var host = (new URL(document.referrer).hostname || '').toLowerCase();
        if (host.indexOf('tiktok.') !== -1) src = 'tiktok';
        else if (host.indexOf('facebook.') !== -1 || host.indexOf('fb.com') !== -1 || host.indexOf('fb.me') !== -1) src = 'facebook';
        else if (host.indexOf('instagram.') !== -1) src = 'instagram';
        else if (host.indexOf('youtube.') !== -1 || host.indexOf('youtu.be') !== -1) src = 'youtube';
        else if (host.indexOf('reddit.') !== -1) src = 'reddit';
        else if (host.indexOf('discord.') !== -1) src = 'discord';
        if (src) sessionStorage.setItem('guidnic_utm_source', src);
      }
    } catch (e) {}
    return src || 'site';
  }

  var storeLinkConfig = null;
  function decorateAppStoreLinks(config) {
    if (config) storeLinkConfig = config;
    else config = storeLinkConfig;
    if (!config) return;
    var pt = config.APPLE_PROVIDER_TOKEN || '129916758';
    if (!pt) return;
    var src = resolveAttributionSource();
    var ct = ('guidnic_' + src).slice(0, 40);
    var links = document.querySelectorAll('a[href*="apps.apple.com"]');
    for (var i = 0; i < links.length; i++) {
      try {
        var u = new URL(links[i].getAttribute('href'), window.location.origin);
        if (u.hostname.indexOf('apps.apple.com') === -1) continue;
        if (!u.searchParams.get('pt')) u.searchParams.set('pt', pt);
        if (!u.searchParams.get('ct')) u.searchParams.set('ct', ct);
        if (!u.searchParams.get('mt')) u.searchParams.set('mt', '8');
        links[i].setAttribute('href', u.toString());
      } catch (e) {}
    }
  }

  window.guidnicDecorateStoreLinks = function () {
    decorateAppStoreLinks(null);
  };

  function initPortalIntegration() {
    var portal = window.GuidnicPortal;
    if (!portal) return;

    decorateAppStoreLinks(portal.config || {});

    var slug = detectAppSlug();
    portal.logSiteEvent('pageview', slug);

    // Track outbound App Store clicks for guidnic.com -> App Store conversion funnel
    document.addEventListener('click', function (e) {
      var link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!link) return;
      var href = link.getAttribute('href') || '';
      // Web game pages log their own store clicks (with the ct= tag) in webgame-analytics.js.
      if (href.indexOf('apps.apple.com') !== -1 && !window.guidnicGame) {
        // On the home page, credit the game whose card was clicked.
        var main = link.closest('.store-card') && link.closest('.store-card').querySelector('.game-card-main');
        var cardSlug = main && portal.resolveSlugFromPath ? portal.resolveSlugFromPath(main.getAttribute('href')) : null;
        portal.logSiteEvent('appstore_click', slug || cardSlug);
      }
    });

    portal.getCurrentUser().then(function (user) {
      addFooterLoginLink(Boolean(user));
      if (!user) return;
      loadCSS('/assets/portal.css?v=20261220a'); // only the signed-in bar needs it
      renderPortalNav(user, portal);
      if (slug && portal.canAccessApp(user, slug)) {
        injectAppQuickBar(user, portal, slug);
      }
    }).catch(function () {
      addFooterLoginLink(false);
    });
  }

  addFooterSocialLinks();
  addFooterLoginLink(false);
  var boot = window.GuidnicPortal
    ? Promise.resolve()
    : loadScript('/assets/portal-config.js').then(function () {
        return loadScript('/assets/portal-auth.js?v=20261220a');
      });
  boot.then(initPortalIntegration).catch(function () {});
})();
