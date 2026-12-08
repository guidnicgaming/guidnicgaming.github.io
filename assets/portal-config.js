/* Guidnic Executive & Manager Portal — Configuration & Catalog
 * ------------------------------------------------------------
 * To switch from Preview Mode to Live Production Mode:
 * 1. Run `guidnic-portal-backend/supabase_schema.sql` in your Supabase project.
 * 2. Paste your Project URL and Publishable/Anon Key below (both are safe for client-side use;
 *    all data access is enforced server-side by Postgres Row-Level Security).
 * 3. NEVER place your Supabase service_role key or Apple/AdMob API secrets in this file.
 */
window.GUIDNIC_PORTAL_CONFIG = {
  SUPABASE_URL: "https://arwdpdhpfwivsfqbgfib.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_oxt-ni09Zrntky503aojkA_WawbPJMu",
  APPLE_COMMISSION_RATE: 0.15, // Apple Small Business Program (15%)
  APPLE_PROVIDER_TOKEN: "129916758", // Apple App Store Connect Campaign Provider Token (pt=)

  ROLES: {
    ceo: { label: "CEO", badge: "CEO · Admin", isExec: true, isAdmin: true, color: "#f2a51f" },
    cfo: { label: "CFO", badge: "CFO · Exec", isExec: true, isAdmin: false, color: "#1d9b72" },
    cmo: { label: "CMO", badge: "CMO · Exec", isExec: true, isAdmin: false, color: "#e35d3f" },
    manager: { label: "Manager", badge: "Manager", isExec: false, isAdmin: false, color: "#3b82f6" }
  },

  JOB_CODES: [
    { code: "EXEC-ALL", label: "All Executives (CEO / CFO / CMO)", group: "exec", defaultEmail: "" },
    { code: "EXEC-CEO", label: "CEO — Founder & Studio Lead", group: "exec", defaultEmail: "ceo@guidnic.com" },
    { code: "EXEC-CFO", label: "CFO — Finance & Payouts", group: "exec", defaultEmail: "cfo@guidnic.com" },
    { code: "EXEC-CMO", label: "CMO — Growth & Marketing", group: "exec", defaultEmail: "cmo@guidnic.com" },
    { code: "MGR-PROD", label: "Manager — Product & Game Ops", group: "manager", defaultEmail: "product@guidnic.com" },
    { code: "MGR-GROWTH", label: "Manager — Social & UA Growth", group: "manager", defaultEmail: "growth@guidnic.com" },
    { code: "MGR-ENG", label: "Manager — Engineering & LiveOps", group: "manager", defaultEmail: "engineering@guidnic.com" },
    { code: "MGR-QA", label: "Manager — QA & App Store Release", group: "manager", defaultEmail: "qa@guidnic.com" },
    { code: "MGR-CREATIVE", label: "Manager — Creative Developer", group: "manager", defaultEmail: "creativedev@guidnic.com" },
    { code: "ALL-STAFF", label: "All Logged-In Team", group: "all", defaultEmail: "" }
  ],

  APPS: [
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
    }
  ],

  CHANNELS: [
    {
      slug: "facebook-guidnic",
      name: "Facebook (Guidnic)",
      shortTag: "Meta",
      category: "Social",
      platform: "Meta / Facebook Page",
      pageId: "840892329111457",
      profileId: "61583412989377",
      icon: "/assets/logo.svg",
      url: "https://www.facebook.com/profile.php?id=61583412989377",
      businessSuiteUrl: "https://business.facebook.com/latest/insights/overview?asset_id=840892329111457",
      status: "Live"
    },
    {
      slug: "tiktok-guidnic",
      name: "TikTok (@guidnic7)",
      shortTag: "TikTok",
      category: "Social",
      platform: "TikTok Creator / Studio",
      handle: "@guidnic7",
      icon: "/assets/logo.svg",
      url: "https://www.tiktok.com/@guidnic7",
      studioUrl: "https://www.tiktok.com/tiktokstudio/analytics",
      status: "Live"
    },
    {
      slug: "youtube-guidnic",
      name: "YouTube (Guidnic)",
      shortTag: "YouTube",
      category: "Social",
      platform: "YouTube Channel & Shorts",
      handle: "@Guidnic",
      icon: "/assets/logo.svg",
      url: "https://www.youtube.com/@Guidnic",
      studioUrl: "https://studio.youtube.com",
      status: "Live"
    }
  ]
};
