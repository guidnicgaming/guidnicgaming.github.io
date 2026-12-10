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

  // The app catalog (names, statuses, store ids, filters) is read from the
  // Supabase `apps` table at login. Do not add a second list here.
  ASSET_VERSION: "20261210b",
  YOUTUBE_CHANNEL_ID: "UCHgoIXxAlqRX3Q0WJLpw2jw",
  REPORTING_TIME_ZONE: "America/New_York",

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
