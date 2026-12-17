# Web games audit: guidnic.com and the portal (2026-12-17, Claude)

## The web games

| Game | Page | Hosting | Gate (`web_games`) | Built by |
|---|---|---|---|---|
| Tik Tak Twist | `/tiktaktwist/play/` | code in this repo (released app) | `tik-tak-twist`, site, public | Claude, then Gemini (banner, themes, funnel, AdSense) |
| Tide Deck | `/tide-deck/play/` | code in this repo (released app) | `tide-deck`, site, public | Gemini, 2026-12-17 |
| Gate Slide | `/gate-slide/play/` | code in this repo (released app) | `gate-slide`, site, public | Gemini, 2026-12-17 |
| Cubed Loose Ends | `/cubed-loose-ends/play/` | code in this repo (released app) | `cubed-loose-ends`, site, public | Gemini, 2026-12-17 |
| Kingsmoor | `/kingsmoor/play/` | code in this repo (released app) | `kingsmoor`, site, public | Gemini, 2026-12-17 (was uncommitted) |
| Brass Bookmark | `/brass-bookmark/play/` | private Storage build + loader | `brass-bookmark`, storage, **public** | Gemini teaser (`Gemini Website/games/booknook-sudoku/web-launch-kit`) |
| Wordsworn | `/wordsworn/play/` | private Storage build + loader | `wordsworn`, storage, admins only | Claude |
| Casebook | `/casebook/` (untracked) | none | none | Gemini, 2026-12-07 |

Casebook is not a web game. It is a "coming soon" landing page with no game code, so it has no `web_games` row. It is still untracked: publishing it would announce an unreleased title, so that's your call.

Before today `web_games` had only Brass Bookmark and Wordsworn. The five released demos now have rows with `hosting = 'site'`. The portal shows them as "Public · released", with no switch or upload, because their code is already public.

## What changed

### 1. Web game button on each app's page (portal/app.html)
- The app header now shows **▶ Play web game** next to "Open App Store". It reads the app's row in `web_games` (`app_slug`).
- Private build that is switched off: the CEO sees "▶ Play web game (admins only)" and can open it (Storage lets only the CEO account read it). Other execs see a disabled "admins only" button.
- Private build with nothing uploaded yet: a disabled "no build yet" button.
- An app with no web game gets a disabled **No web game** button.
- Managers can now read the `web_games` row of an app assigned to them (new RLS policy `web_games assigned read`).

### 2. Web game analytics (new "Web game" tab on each app page)
- `/assets/webgame-analytics.js` is first-party and has no trackers. It's on all 5 public play pages, and `webgame-loader.js` injects it into private builds. It logs:
  - `game_view` on each page load
  - `game_start` / `game_complete` with level or mode
  - `game_time` (seconds the tab was visible, sent when the tab is hidden or closed, capped at 30 min)
  - `appstore_click` with the link's `ct=` tag
- Games report starts and completions through `window.guidnicGame.start(level)` / `.complete(level)`. That's hooked into Tide Deck, Gate Slide, Cubed, Kingsmoor, Tik Tak Twist and the Brass Bookmark teaser (the teaser change goes live after the upload below).
- The tab shows:
  - plays, unique players, average session, starts → completions (%) and App Store clicks (% of plays)
  - a daily chart
  - referrers, utm sources, devices, countries, clicks by `ct=`, and levels/modes
- The App Store links on Tide Deck, Gate Slide, Cubed and Kingsmoor now carry `pt=129916758&ct=web_play&mt=8`. Tik Tak Twist already used `web_play` / `web_lock`. Before this, `nav.js` stamped them `ct=guidnic_site`.
- `nav.js` no longer logs a second `appstore_click` on game pages, so clicks aren't counted twice.
- Team devices are skipped, the same as site traffic: a portal sign-in or `?notrack=1`.
- Privacy: `website-privacy.html` has a new "Visit and play statistics" section. Before this, the page did not mention the existing visit tracking at all, and it said "we hold no personal information" without describing `site_events`.

### Supabase SQL (applied to Guidnic-portal on 2026-12-17)
File: `guidnic-portal-backend/supabase_20261217_web_game_analytics.sql`. It was applied as migrations `web_game_analytics_20261217` and `site_events_game_event_types_20261217`.
- `site_events`: new `visitor_hash` (a random browser id, md5'd again on the server), `value_num` and `detail` columns. The event-type check now allows the four `game_*` types. New index on `(path, created_at)`.
- `log_site_event()`: 3 new optional parameters. Old callers keep working.
- `web_games.hosting` (`storage` | `site`), plus rows for the 5 released demos.
- `web_game_stats(slug, from, to)`: security invoker, so the RLS on `site_events` decides what each caller can see. Granted to `authenticated` only.
- Tested in the browser pane: every event type arrived from Tide Deck, Gate Slide, Cubed, Kingsmoor, Tik Tak Twist (a 2-player match, start → complete) and the Brass Bookmark teaser (a solved puzzle, `scorpio:classic` start → complete). The test rows were deleted afterwards.

## Audit findings, per game

| Check | TTT | Tide Deck | Gate Slide | Cubed | Kingsmoor | Brass Bookmark | Wordsworn |
|---|---|---|---|---|---|---|---|
| Loads and plays, no console errors | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | gate shows "Coming soon" to visitors ✅ |
| Mobile (375 px) | ❌→✅ fixed | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| App Store link and ID | ✅ 6844680604 | ✅ 6843144353 | ✅ 6844095977 | ✅ 6842313468 | ✅ 6843211545 | Discord launch list (app not out until 2027-01-05) | n/a |
| `ct=web_*` campaign tag | ✅ | ❌→✅ | ❌→✅ | ❌→✅ | ❌→✅ | n/a | n/a |
| Gate respected / no unreleased code in repo | ✅ released | ✅ | ✅ | ✅ | ✅ | ✅ only the loader shell is in the repo | ⚠️ see 3 below |
| No secrets in client code | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Back/home links, title, meta, canonical, OG image | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | noindex shell ✅ |
| Analytics events fire | ✅ (now incl. start/complete) | ✅ | ✅ | ✅ | ✅ | view/time/clicks ✅; start/complete after upload | view/time only |

The only secret-like value in client code is the Supabase *publishable* key in `portal-config.js`, which is meant to be public.

### Fixed
1. **Tik Tak Twist mobile overflow.** The page was 415 px wide on a 375 px phone: the title and mode pills were cut off on the left and the page scrolled sideways. The cause was `grid-template-columns: 1fr` (grid items won't shrink below their content). Changed to `minmax(0,1fr)` + `min-width:0`. It is now exactly 375 px.
2. **No `ct=web_*` tag on Gemini's four new demos.** App Store clicks from them showed up in App Store Connect as `guidnic_site`. Now tagged `web_play`.
3. **No start/completion data.** None of the games reported them. All are hooked now (one guarded line each).
4. **Tik Tak Twist** logged its own App Store clicks with no campaign tag. The shared script now handles them.
5. **Privacy page** did not describe the visit tracking. Updated.

### Open items (not changed; your call)
1. **Brass Bookmark is set to public.** `web_games.is_public` is `true`, switched on 2026-12-16 when the teaser build was uploaded. The brief assumed it was admins-only. The play page is SEO-optimized and the teaser links to the Discord launch list, so this looks deliberate. If you want it hidden until 2027-01-05, switch it off in Settings → Web games.
2. **Upload the new Brass Bookmark teaser build.** Go to Settings → Web games → Upload build and pick `Gemini Website/games/booknook-sudoku/web-launch-kit/dist/game.html`. It is the same as the live build except for the start/complete hooks. The original is backed up in `Gemini Website/backups/brass-bookmark-web-launch-kit-before-analytics-2026-12-17/`. Only the CEO account can upload.
3. **Do not upload `web-app/dist/game.html` in place of the teaser** without deciding to. It is a different, full 5 MB build of the whole game (all books), it is not the build in Storage, and it has no App Store or launch-list links. It loads fine as a page, but it would replace the 1-chapter teaser with the full game.
4. **On launch day (2027-01-05), point Brass Bookmark's "Get iOS App" buttons at the App Store.** Use `https://apps.apple.com/app/id6847785422?pt=129916758&ct=web_play&mt=8` in place of the Discord link, then rebuild and upload.
5. **Repo history.** The live site has no unreleased game code. There is one history item, covered in the private hand-over notes rather than in this public file.
6. **Wordsworn has no `apps` row,** so it has no portal app page and no button. Its stats are still collected by path. `web_game_stats('wordsworn', …)` works once an app page or row exists. Its build does not call start/complete yet.
7. **Gemini's Settings → Integrations "Sync App Store & AdMob Now" button** (uncommitted `portal-settings.js` change) was reviewed. It is CEO-only, calls the existing `sync-metrics` edge function with `appstore`, `analytics` and `admob`, and escapes its output. It was committed with this work, but the button itself was not clicked, because it triggers a live sync.
8. **Unique players and average session** start counting on 2026-12-17. Earlier days show plays only.

## Files
- Changed: `assets/webgame-analytics.js` (new), `assets/webgame-loader.js`, `assets/nav.js`, `assets/portal-apps.js`, `assets/portal-settings.js`, `assets/portal.css`, `portal/*.html` (cache versions), the 7 `*/play/index.html` pages, `website-privacy.html`.
- Gemini's uncommitted work, reviewed and committed: `kingsmoor/play/`, `kingsmoor/index.html`, `sitemap.xml`, `assets/portal-demo.js`, `assets/portal-settings.js`, `portal/settings.html`.
- Left untracked: `casebook/`.
- Backups: `Claude Website/backups/webgames-20261217/`.
