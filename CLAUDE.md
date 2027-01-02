# midgarcorp.cc

Astro static site (blog, app landing pages, /apps, /linux, /opensource, /open, /blackwall) on Cloudflare Pages. A Go CLI (`ct`) runs pre-build and post-build tasks. It deploys on every push to its mirror and daily.

## Layout
- `src/content/blog/` MDX posts; schemas in `src/content/config.ts` (required `title`, `description`, `pubDate`; optional `updatedDate`, `image`, `tags`, `draft`, `series`).
- `src/pages/` (`[app].astro` landing pages, `linux.astro`, standalone `<slug>.astro` product pages), `src/components/` (+ `landing/`), `src/lib/`, `src/utils/`, `src/data/`.
- `scripts/` generators, `internal/` Go code for `ct` (`internal/github/fetch.go`, `internal/appstore/fetch.go`), `cmd/`, `tests/unit/` (aliases `@utils`, `@components`), `public/`, `.github/workflows/`.

## Commands
- `make build` builds `ct` (required for the build); `./ct help`.
- `npm run dev` (http://localhost:4321, no Pagefind index), `npm run build` (includes Pagefind), `npm run preview`.
- `npm test`, `npm run test:run` (CI mode), `npm run test:ui`.
- `npx prettier --check "src/**/*.{js,ts,astro,css}"`; fix with `--write`.
- Before any push that deploys, run prettier check, `npm test`, `npm run build`. CI enforces all three and fails the deploy otherwise.

## Deploy and data freshness
- `.github/workflows/test.yml` deploys to Cloudflare Pages on push to master AND on a daily cron (plus `workflow_dispatch`), so new repos and apps appear without a commit. The same workflow runs `ct audit-store` daily.
- `src/data/opensource.json`: `ct fetch-github` (needs `GITHUB_TOKEN`, else the file is kept). Refresh locally with `GITHUB_TOKEN=$(gh auth token) ./ct fetch-github`; the committed copy goes stale. The fetch also reads each repo's language byte mix (one REST call per repo) into `languages`, so a project written in two languages names both.
- `src/data/apps.json`: `ct fetch-appstore` every build. Taglines, colors and features come from `appEnhancements` in `internal/appstore/fetch.go`, keyed by track ID; add an entry when shipping a new app. `Platforms` override is used for `solar-beam`.
- `src/data/landing-live.json`: `ct fetch-appstore` too, from the per-app iTunes lookup: everything the store alone decides, the listing's name and description included; `src/data/landing.ts` overlays it onto `landing-facts.json`.
- `ct audit-store` fails on drift in the platform class, category or price between `landing-facts.json` and the live App Store.
- `src/data/github-activity.json`: `scripts/fetch-github-activity.mjs` (in `ct prebuild`); live route `src/pages/api/activity.json.ts` uses the Pages `GITHUB_TOKEN` secret. No commit messages, branches or diff sizes on the board. Heatmap classes `.act-c0` to `.act-c4` stay outside `@layer` in `global.css`.
- `src/data/open-stats.json`: `scripts/fetch-open-stats.mjs` (in `ct prebuild`) writes the body of `https://api.midgarcorp.cc/v1/ops/public/stats` for `/open`; it fails soft and keeps the committed file, and refuses a body of the wrong shape or one still marked as a sample. The committed file is a sample (`rules.note` starts with "SAMPLE DATA", and the page says so) until the first live fetch is committed. `src/generated/signals-catalog.json` and `metrics-catalog.json` are `midgar gen` copies (`site-signals-catalog`, `site-metrics-catalog`) of the registry catalogs, so `/open` builds without the monorepo; never edit them by hand.
- `src/data/landing-next/<slug>.json`: the page of a version the store does not have yet, as `{ from, submitted, content }`. `src/data/landing.ts` takes `content` over `landing/<slug>.json` in the first build after the iPhone listing reaches `from` (`hasNext`), so nobody flips a page by hand; `submitted: true` (the day the version goes to App Review) switches only the privacy page, which the reviewer reads. See it with `LANDING_NEXT=<slug> npx astro dev`. Once it is live, move `content` into `landing/<slug>.json`, drop the `hasNext` branches and delete the file.
- `src/data/ratings.json`: `scripts/fetch-ratings.mjs` (in `ct prebuild`) takes the newest usable copy of `https://api.midgarcorp.cc/v1/ops/public/ratings` (storebot's sweep of every App Store country, the one Libra reads), the live site's own `/ratings.json` and the committed file. `src/data/landing.ts` puts it over the American storefront's stars (`withWorldRating`), so `rating` and `ratingCount` are worldwide everywhere, the share cards and JSON-LD included. A page shows `WorldRatings.astro` (map and countries, `#ratings`) from `MIN_RATINGS` ratings in two countries on; a page that asks for `ratingShown` must also show the stars. `ct audit-store` fails when the sweep is over two days old or counts fewer American ratings than the store shows. `public/world-dots.svg` and `src/data/countries.json` come from Libra's map (`node scripts/generate-world-map.mjs`, monorepo only).
- Other prebuild-generated data: `app-work.json` (`scripts/fetch-app-work.mjs`, add a new app's repo to `APP_REPOS`), `webb-live.json`, `blackwall.json`, `screenshot-variants.json`, `duo-combos.json` (generated manifest). Fetchers fail soft and keep the committed file.
- `linux-apps.json`: `node scripts/fetch-linux-releases.mjs` (uses `gh`); each row carries a `languages` mix read from the repo's byte counts, lead language first — the language the Linux build is written in, then any other over 8% of the code; `.github/workflows/refresh-linux-apps.yml` runs weekly and opens a PR. `.github/workflows/refresh-store-assets.yml` (weekly, dormant until repo secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_PRIVATE_KEY` are set) opens a PR with the screenshot diff. Both PRs land on the mirror: fold their files in here and close them, never merge them there. Both need the repo setting Allow GitHub Actions to create and approve pull requests.
- Pages compute featured selections from data. Never hardcode project lists.

## Rules that break things
- `scripts/fetch-store-assets.py` needs `source ~/.config/midgar/credentials.env` when run locally.
- `public/_redirects`: every rule stays above the `/* /index.html 200` catch-all, every target is a page's canonical trailing-slash URL (a slashless target chains a second 308) or a sibling site `site-quality.test.ts` lists, and the file ends in a newline.
- Canonical URLs use a trailing slash; internal links must match or every click 308s.
- `BaseLayout` wraps `<body>` in `<!--email_off-->`: Cloudflare's Email Address Obfuscation otherwise rewrites every `mailto:` link to `/cdn-cgi/l/email-protection`, which Search Console reports as a 404.
- Free apps with IAP must set `pricing` in their landing copy JSON (the store price chip only knows the download price). A tier that renews carries a `period`; a changed store price means changing the tier too, or `registry/check.py` fails the monorepo's CI.
- Pictures are cached for a week. A picture or clip in `public/screenshots`, `public/duo` or `public/solid` is cited through `screenshotUrl` (`src/data/landing.ts`), whose `?v=` comes from the file's bytes (`src/data/picture-revisions.json`, written by `scripts/generate-picture-revisions.mjs` in every build), so nothing is raised by hand. A new share card needs a bump of the page's `OG_REV`, and a changed font needs a new filename.
- Never label Solar Beam's `webb-live` sunshield temperatures as live (frozen commissioning readings).
- `DuoCombo` copy says only what the picture shows (both displays), never "optimised for iPhone Duo".
- `generate-linux-og.js`, `generate-page-og.js` and `generate-apps-og-grid.js` repeat `workScore` without the recency term; keep them in step with `src/lib/work.ts`.
- Safari color-scheme triad stays in sync: `html`/`html.dark` background in `global.css`, `THEME_COLORS` in `src/utils/theme.ts`, the inline pre-paint script in `BaseHead.astro` that alone applies a theme (`window.paintTheme`).
- `<body>` carries no background (MatrixRain canvas colour lives on `html`).
- Safari on iOS 18 paints a black block into the page's top left corner for an element with a `filter` (a shadow on a cut-out phone), so the `@supports` rule in `global.css` leaves those shadows out there: it covers pictures and films, and a filter on a wrapper has to be added to its list (`.icon-turn`, `.light-stage`). Chromium and the iOS 27 simulator never show it, only a real phone on iOS 18 does. The extension Dark Reader turns a word coloured by a gradient (`background-clip: text`) black on black: give it a plain colour under `html[data-darkreader-scheme]`, as Flaccy's and Embr's titles have.
- Cloudflare adapter refuses `node:fs` in bundled code, so components read manifests, not the filesystem. `tests/unit/screenshot-variants.test.ts`, `duo-combos.test.ts` and `linux-data.test.ts` guard those manifests and files.
- `/cli-tools` is retired. Standalone product pages stay out of the nav; set the repo's GitHub homepage to the page.

## Legal pages and deploys
- Each app's policy is `src/content/legal/<slug>/privacy.html` (and `terms.html`), served at `midgarcorp.cc/legal/<slug>/privacy/`. The page must say what the shipped app does: a promise that only a future release keeps (a deletion that release adds) waits on a branch until that release ships, as the Helia and Pay Day policies did before their releases.
- What several policies say in the same words is one file in `src/content/legal/shared/`, put into a policy by a marker of its own line, `<!-- shared: bug-board, Report a Bug -->` (the file, then the title it goes by in that app); `src/utils/shared-policy.ts` fills it in. The pages for Tailscode and Crucible call `sharedParagraphs` instead. Solar Beam's policy lives in `apps/solar-beam/web/privacy-policy/`, and a test holds it to the same text.
- `tests/unit/legal-pages.test.ts` reads the built `dist/`: run `npx astro build` before `npx vitest run`.
- The site deploys from its mirror on every push and daily. Inside the monorepo, `.github/workflows/publish-site.yml` publishes the mirror on every push to master that touches `web/midgarcorp/` (`midgar sync midgarcorp --push --no-rejoin` on an arch runner with the mirror's deploy key), so a change is live about ten minutes after its push; the 04:30 nightly records the join. A mirror with commits of its own stops that job until the nightly merges them, so no job over there pushes to its master (`tests/unit/workflows.test.ts`): the weekly refreshes open PRs, and versions come from `landing-live.json`. The one push that changed the mirror's own `.github/workflows/` was refused to that key as well (2026-12-22) and went through once its commits were on the mirror: push `git subtree split --prefix=web/midgarcorp HEAD` to a throwaway branch there with your own key, rerun the job, delete the branch.

## Passes and gifts
- `src/components/PassLetter.astro` is what a friend sees behind `midgarcorp.cc/pass/<app>/<token>#<giver>` or `/gift/<app>/…` when the app is not there to open the link itself. It is one static page per kind and app in `src/data/pass-apps.json`; a `_redirects` rewrite answers every token with it, above the catch-all. The token and the giver's name are read in the browser only, and the name goes nowhere: keep it out of requests, analytics and errors.
- The page sends no canonical address and no `og:url`: Safari and Messages would share those instead of the pass.
- Words: `src/generated/pass-words.json` is a `midgar gen` copy of the app's own sentences (`site-pass-words`, from the Kit's `MidgarPortal` catalogue); `src/data/pass-steps.json` holds the two only the page says, the first with the button's own word put in. Both in 26 languages, picked by `languageFor`.
- `public/rings/<app>*` is one lap of the ring the app draws, filmed on a Mac by `packages/MidgarKit/scripts/ring-lap.sh`. A film that changes needs a new name, since browsers keep it for a week.
- On a Mac a gift also offers the App Store and the app itself (`mac` in `pass-apps.json`); a pass does not, since taking one needs a device App Attest vouches for.
- Another app that lends: a row in `pass-apps.json`, its films, its two rewrite lines; `tests/unit/pass-page.test.ts` names whatever is missing. Its `applinks:midgarcorp.cc` entitlement is the app's half (the association file already lists both paths).

## Conventions
- Rank everything with `workScore` in `src/lib/work.ts`; commits and releases decide the order, stars barely count.
- New app landing page: add to `APPS` in `scripts/fetch-store-assets.py` and run it; author `src/data/landing/<slug>.json` (schema in `src/data/landing.ts`, or `scripts/content-workflow.js`), with the `line` the home page lists it by; model its icon in `tools/icons` (its README, then `build.py site <slug>`; until then the pages show the store's flat one); run `node scripts/generate-app-og.js <slug>`. The route appears once facts and copy exist.
- Language marks are Simple Icons paths in `src/lib/lang-icons.ts`, rendered by `LanguageMix.astro` (mix) and `LangIcon.astro` (one mark); never hand-draw a logo, and never show a language bare when a mark exists.
- Language stats count each language once per app, lead or secondary, through `tallyLanguages`/`tallyWithRest` in `src/lib/languages.ts`: the bar fills, similar languages are not listed twice, and the legend stops at five plus "more".
- New Linux tool: no page edit; use `FORCE_INCLUDE`, `EXCLUDE`, `OVERRIDES`, `SCOPES`, `THEMES` in `scripts/fetch-linux-releases.mjs` only for exceptions; add a `LINUX_SHOWCASE` screenshot to upgrade its tier.
- Layout: use `.shell`, `.flow`, `CardGrid.astro` with container queries, never viewport breakpoints inside cards.
- Design: token classes (`term.*`, `paper.*`) only, never raw `blue-*` or `gray-*`. An app's accent as text goes through `.accent-text` or `.accent-btn`; a small link takes `.tap`; a modal is a `<dialog>`.
- Search: `BaseLayout` `searchable={false}` keeps a page out of Pagefind; ranking and excerpts live in `src/utils/search.ts` and `pagefind.yml`.
- Progressive enhancement: features work without JavaScript.
- Tests cover pure functions in `tests/unit/`.

## More in docs/agent-notes.md
Common Commands; Content Management; Core Features (search, bionic reading); Build Process; Data Freshness (GitHub activity board detail, curation rules); App Landing Pages (facts and copy split, icon unmasking, responsive variants, iPhone Duo picture, Solar Beam panel); Ranking by Work (/opensource, /apps, homepage tiers); Linux Apps Page (auto-discovery, install channels, ranking tiers, ship log, screenshots); Standalone Product Pages (/blackwall data-driven page); Layout System; Design System (PHOSPHOR tokens); Testing Strategy; Key Patterns; Pre-deployment Checklist.

## Share cards

Cards that show icons place the models of `public/solid` with `scripts/og-icons.mjs`. `og/unrager.png` has no generator: it was put together by hand.
