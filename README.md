# guidnic.com

Static site for Guidnic LLC. The public pages live at the repo root. The team portal lives in `portal/` and reads Supabase directly with the anon key in `assets/portal-config.js`. Row-level security decides what each signed-in role can see.

Daily App Store, AdMob, and social sync runs in the `sync-metrics` edge function on a schedule. This site does not run a local sync script. The portal shows an empty or "Awaiting data" state when a measure has not been delivered, and it loads the app catalog from the `apps` table at login.

`CNAME` and `app-ads.txt` stay as they are for GitHub Pages and ad attribution.
