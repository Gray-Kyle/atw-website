# Changelog

## 27.2.040 - 2026-12-29

- Networks: replace `/networks/start/` multi-step wizard with a four-step simple intake (contact + Turnstile, residential or commercial, free-text request, thank you) backed by `POST /api/public/intake/networks-start/{start,progress,complete}` per **CRM intake contract v1** (camelCase UTMs, contact consent `contact-2026-12-29`, session resume on step 1, structured error codes).
- Networks: isolate contract v1 field names, paths, storage keys, and consent versions in `networks-intake-adapter.mjs`; Pages worker proxies intake only on staging hosts to `one.stg.atw.net` (production intake unrouted); optional `INTAKE_PROXY_SECRET` sets trusted client IP headers for staging CRM.

## 27.2.039 - 2026-12-29

- Networks: add noindex intake wizard at `/networks/start/` (contact-first flow, residential Smart Security and Smart Home needs, monitoring plans, Turnstile-backed `POST /api/contact` with `source: networks-start`).
- Networks: `/networks/start/` monitoring copy now says 24/7 automated alerts with police contact when needed; residential needs add At-Home Tech Help (in-person Wi-Fi, devices, and apps).
- Networks: PR #84 tidy (hide sitewide announcement bar on the intake page only, single progress bar, no visible focus ring on step headings, remove debug hooks, restore UniFi plan copy).

## 27.2.037 - 2026-12-26

- Marketing: replace generic ATW product card icons with official ATW App Shell system marks on the home "More ATW Software" section, `/networks/` connected services grid, `/workforce/` connection cards, Platform nav fallbacks, and `ExpandWithAtwSection`. Add a cohesive stroke-based ATW AI sparkle mark where no app-shell icon exists yet.

## 27.2.036 - 2026-12-25

- AEO: route security and Northeast Ohio queries to ATW Networks & Security in `llms.txt`, `llms-full.txt`, `aeoOffers.ts`, and `/for-agents/`.
- AEO: expand `for-agents/networks.md` and add `for-agents/catalog.json` with service area, monitoring from $99.99/month, lease-to-own equipment, and locked ATW One pricing.
- Networks: Northeast Ohio and monitoring pricing in `/networks/` copy and FAQ; Service and FAQ JSON-LD with `areaServed`, `hasOfferCatalog`, and `includePricing` for monitoring FAQs.

## 27.2.035 - 2026-12-22

- Blog: remove the 100-post cap so the index, post pages, category and tag pages, RSS, and sitemap load every indexable post from ATW One with full API pagination.
- Blog: when a slug exists in both the legacy feed and Marketing > Blogs, the published Marketing post wins. A live combined feed with only Marketing posts no longer pulls stale legacy rows from the snapshot.

## 27.2.034 - 2026-12-22

- Blog: show published posts from ATW One Marketing > Blogs (org 4133643) with the legacy posts in the blog index, post pages, RSS, and sitemap. The build uses the combined `/api/posts/public` feed when it includes Marketing posts, and reads the Marketing endpoint separately until then. If a slug exists in both, the legacy post is kept.
- Blog: hide only known test slugs. Posts are no longer hidden because of words such as "schedule", "test", or "smoke".
- Blog: legacy and Marketing posts fall back to the snapshot separately, so losing one does not remove the other. The build still fails when there are no legacy posts and no snapshot. The snapshot covers both feeds and no longer stores author ids or emails.
- Blog: sanitize every post body with an allowlist, and render headings, tables, code, links, inline images, YouTube, Vimeo, and uploaded video as static HTML with readable styles. A video URL alone in a paragraph becomes a player.
- Blog: show the featured image on post pages and cards, link the category and tags, and add category pages (/blog/category/...) and noindex tag pages (/blog/tag/...).
- Blog: remove imported images that no longer exist, keep a single h1 on every post page, and point old category links at pages that exist.
- SEO: add section, keywords, and reading time to BlogPosting data, categories and authors to RSS, and drop the default image size from Open Graph tags when a post has its own image. JSON-LD is now escaped so CMS text cannot close the script tag.
- Staging: build from the staging API, `https://one.stg.atw.net`. Production still builds from `https://one.atw.net`.
- Build: add `npm test` and a blog check that runs at the end of `npm run build`.

## 27.2.033 - 2026-12-19

- Workforce: rewrite the four "How Hiring an AI Agent Works" steps on /workforce/ in plain-English, customer-facing copy.
- Sitewide: replace the Orbit announcement top bar with "ATW Networks & Security and ATW Workforce are live: managed business networks, physical security, and autonomous AI agents for your team." plus Explore Networks (/networks/) and Explore Workforce (/workforce/) links, and use a new dismiss key so visitors who dismissed the old bar see the new one.

## 27.2.032 - 2026-12-19

- Home: set the split hero auto-advance from 6 seconds to 8 seconds, matching the 8-second hero video loops.
- Networks: set the /networks/ hero H1 to "Business Network, 24/7 Security, and Managed IT Built for Your Business", matching the Home hero Slide 1 headline.
- Workforce: set the Home hero Slide 2 heading to "Autonomous AI Agents Working Inside Your Business", matching the /workforce/ hero H1.

## 27.2.031 - 2026-12-19

- Networks: reorder /networks/ sections, expand FAQ to eight questions, polish copy (Infrastructure intro, How We Work timeline, install card layout, Coming Soon heading), Title Case meta and CTAs, trailing slashes on internal links, and rebuild the connected grid as nine uniform Option B cards via `NETWORKS_CONNECTED`.
- AI: remove Workforce seat phrasing on /ai/ and in aiProduct.ts; align home flagship Workforce copy, and put the /ai/ headings in Title Case.
- One: Title Case H1 on /one/ only, remove duplicate Workforce hero line in Option B, update Credits and trial list copy in `oneFaqs.ts` for /one/ only, Title Case production CTA heading.
- Orbit: visible FAQ section matching Option B style, Title Case labels including More Apps Coming into Orbit, page-local hero subline, closing CTA band, and Pricing FAQ wording.

## 27.2.030 - 2026-12-19

- Workforce: update the Built-In Tools copy on /workforce/ to list the live built-in tools (Web Search, Web Fetch, public page browsing, Self-Scheduling, Vault, Requests, live Run Feed and audit trail, ATW Artifacts shared org storage, email via ATW Mail or connected mail with approval drafts, ATW One when used) and how agents reach on-premises systems.

## 27.2.029 - 2026-12-19

- Workforce: rename the /workforce/ section heading "How Workforce Connects to ATW" to "How Workforce Connects" and change its eyebrow to "Connections".
- Workforce: update the section lead-in to say ATW Workforce works on its own with the CRMs, ERPs, databases, and APIs your business already runs on, and also connects natively with ATW One and ATW software when you use them.
- Workforce: make the Built-In Tools copy, the ATW One card, and the connections FAQ clear that ATW One is optional; rename the FAQ to "Does Workforce Work With Systems Other Than ATW?".

## 27.2.028 - 2026-12-19

- Workforce: replace the small External Connections pills on `/workforce/` with icon and bold name badges, keeping the side-by-side card with Built-In Tools on the left and External Connections on the right.
- Workforce: scatter 17 External Connections badges inside the External Connections side of that card: CRMs (Zoho CRM, HubSpot, Salesforce), ERPs (SAP, Oracle, Microsoft, Sage, Infor, Acumatica, Odoo, ERPNext), and databases and protocols (PostgreSQL, MySQL, Remote MCP, REST APIs, Webhooks, And More). Icons are inline SVGs with no external image requests.
- Workforce: update the External Connections description to "Connect agents to the CRMs, ERPs, databases, and APIs your business runs on via built-in connectors, REST APIs, MCP, and webhooks."

## 27.2.027 - 2026-12-19

- Workforce: rewrite `/workforce/` around hiring autonomous AI agents that run real work for your team, with no time off, no sick days, and consistent execution inside the rules and budgets you set. ATW Workforce is described as live today and included in the 14-Day Free Trial, and every "in build", "early access", "named agent seat", and "designed to" phrase is removed.
- Workforce: rename the workflow to "How Hiring an AI Agent Works" with the live steps: Hire and Define the Role (Job, Rules, Stop Conditions, Knowledge, Memory), Set Guardrails and Approvals (Off, Approval, or On, plus a daily Credits budget on scheduled Jobs), Autonomous Execution (scheduled Jobs and on-demand runs), and Human Review and Audit Trail (run timeline and the Requests inbox).
- Workforce: keep the "AI Agents That Run Real Work for Your Team" showcase layout, update its copy to hiring autonomous AI agents, and rename two cards to "Inbox and Operations Triage" and "Recurring Ops and Reporting".
- Workforce: add Built-In Tools and External Connections (Zoho CRM, HubSpot, Salesforce, PostgreSQL, MySQL, remote MCP servers, custom REST APIs, incoming and outgoing webhooks) to the connections section, and update the FAQ, meta description, and closing call to action.
- Home: update the Workforce slide in the split hero and the Workforce spotlight card (Unlimited AI Agents, Scheduled Jobs & Memory, Off, Approval, or On, Daily Credits Budgets).
- One: remove the "In build" pill from the Workforce section on `/one/`, rewrite the Workforce copy there around hiring autonomous AI agents, and update the Workforce FAQ answer that said seats and approval modes are in build.
- Data: update Workforce summaries in the Option B data and the Workforce entries in the marketing nav data.

## 27.2.026 - 2026-12-19

- Sitewide: remove every "Coming Online" label, badge, and phrase for ATW Workforce, per Kyle's direction. On `/workforce/`, the hero eyebrow now reads "Flagship Product", the meta, Open Graph, and Twitter descriptions drop "Coming online", and the "Is ATW Workforce Available Today?" FAQ answer (including its FAQ JSON-LD) and the note under "How an AI Agent Seat Works" now say that named agent seats and approval modes for ATW Workforce are in build, with the same early access and free trial pointers.
- Home: rename the fourth Workforce highlight card from "Coming Online" to "Early Access" (its detail text is unchanged).
- One: remove the "Coming online" badge beside the ATW Workforce one-liner on `/one/`, and remove the "Coming online" pill and the "coming online" note from the Workforce section on `/one/` (the "In build" pill stays).
- Cleanup: remove the unused "coming-online" status fields and badge markup in the Option B data and components, and the unused Workforce badge in the unused TwoProductFlagship component. Orbit "Coming Soon" labels for Messaging, Docs, Spreadsheets, and Presentations are unchanged.

## 27.2.025 - 2026-12-19

- Networks: upgrade the `/networks/` hero to the split video hero used on `/workforce/`. The left side keeps the stacked ATW Networks & Security logo, headline, copy, and CTAs, and the right side plays the looping Networks & Security video in a clean 16:9 frame with no caption overlay. The video pauses and shows its poster when reduced motion is preferred.

## 27.2.024 - 2026-12-19

- Networks: add an "On-Site Installation Services" section to `/networks/` with five cards: Structured Network Cable Runs, Network and Server Rack Installs, Security Camera Installation, Wi-Fi Access Point Mounting, and Door Access Hardware Installation.
- Networks: the "Day-to-Day IT for Your Team" section now names device management, Mobile Device Management (MDM), Unified Endpoint Management (UEM), and remote support across Microsoft, Apple, and company devices. The balanced layout is unchanged.
- Footer: replace the "ATW One: one workspace for sales, finance, and operations." tagline with a two-flagship line covering ATW Networks & Security and ATW Workforce plus ATW software. The Products column now starts with ATW Networks & Security and ATW Workforce, followed by ATW One, ATW Orbit, ATW Hub, ATW AI, Directory, and Systems.

## 27.2.023 - 2026-12-19

- Workforce: rebuild `/workforce/` to match the dark-navy flagship standard. The page opens with a split hero: the stacked ATW Workforce logo (no badge), a "Flagship Product, Coming Online" eyebrow, the heading "Autonomous AI Agents Working Inside Your Business", and trial and booking buttons on the left, with the approved 8-second Workforce looping video in a 16:9 dark-glass frame on the right (poster fallback, paused on the poster with reduced motion).
- Workforce: add a four-step "How an AI Agent Seat Works" band (Assign a Role and Goal, Set Guardrails and Approvals, Autonomous Execution, Human Review and Audit Trail) with one note that Workforce is coming online, replacing the repeated "In Build" and "Coming Soon" badges.
- Workforce: add a balanced showcase band with the Workforce flagship artwork beside the heading and intro, and four capability cards in a full-width row underneath.
- Workforce: add four connection cards (ATW One, Directory, ATW AI, ATW Hub, included with every plan), an accordion FAQ with the 14-Day Free Trial facts, and a closing trial CTA.
- Workforce: remove the old `agents.atw.net` references (FAQ and meta description) and the "Orbit Mail, Calendar, and Meetings are live" line. All headings are in Title Case.

## 27.2.022 - 2026-12-19

- Networks: rebalance the "Day-to-Day IT for Your Team" section on `/networks/`. The eyebrow, heading, and intro now sit beside the 16:9 managed IT photo in a top two-column row, and the three service cards sit side by side in one full-width row underneath.

## 27.2.021 - 2026-12-19

- Home: rebalance the ATW Networks & Security and ATW Workforce spotlight cards. Each card now has a top row with the logo, heading, intro, and CTAs beside the 16:9 image, and the four feature cards sit in one full-width row underneath, which removes the empty space beside the image on desktop.
- Home: remove the "Coming Online" badge next to the ATW Workforce logo in the Workforce spotlight.

## 27.2.020 - 2026-12-19

- Home: rebuild the page below the hero. Two flagship spotlights, ATW Networks & Security and ATW Workforce, each a two-column dark-glass band with artwork, highlights, and CTAs to its own page and `/book/`.
- Home: "More ATW Software" cards get inline SVG icons, and "What's Included" becomes three compact grouped columns.
- Home: replace the long inline pricing table, the Consolidation showcase, the Why ATW band, and the Credits band with a compact Pricing & Credits Overview (14-Day Free Trial, software plans starting at $299/mo, Networks & Security scoped per site). The stale "A detailed Credit rate sheet is coming" lines no longer appear on Home.
- Home: the hero is unchanged.

## 27.2.019 - 2026-12-19

- Home: remove the dedicated ATW Orbit band ("Each App Is a Planet in Your Orbit"). ATW Orbit stays in the "More ATW Software" section, the nav and footer links to `/orbit/`, and the `/orbit/` page itself.

## 27.2.018 - 2026-12-19

- Home: the right side of the split hero now plays the approved motion clips, `networks-hero-loop-v1.mp4` on Slide 1 and `workforce-hero-loop-v1.mp4` on Slide 2, in a 16:9 frame so the full 1280x720 view shows without cropping. Each clip has a WebP poster from its first frame.
- Home: the slider plays only the active slide's video and pauses the other. With reduced motion, both videos stay paused on their poster frame.
- Home: removed the caption chips over the showcase images, since they would cover the video content.

## 27.2.017 - 2026-12-19

- Home: remove the "Coming online" badge next to the ATW Workforce logo on hero Slide 2, so the stacked logo stands on its own like the Slide 1 logo.

## 27.2.016 - 2026-12-19

- Logo: new stacked ATW Workforce wordmark `atw-workforce-wordmark-v3.svg`, `.png`, and `.webp`, built on the ATW Networks & Security lockup geometry. The AI Spark Orbit icon sits on the left, the white ATW and constellation are on top, and "Workforce" is set underneath in the same Figtree Bold style and blue-to-cyan gradient.
- Logos: publish the fixed ATW Networks & Security wordmark as `atw-networks-security-wordmark-v2.{svg,png,webp}` so the corrected files load without waiting on the edge cache.
- Home: Slide 2 hero now shows the stacked Workforce lockup on its own, with the separate icon removed, at the same height and position as the Slide 1 lockup. The left hero column now stretches to the top of the grid on large screens, so the logo no longer shifts down when switching to Slide 2. `/networks/` uses the versioned Networks & Security wordmark.

## 27.2.015 - 2026-12-19

- Logos: fix the white W in ATW on the ATW Networks & Security wordmark (right arm was clipped with a notch) and on the ATW Workforce wordmark (top-right arm overlapped by the blue W of WORKFORCE). The blue WORKFORCE is shifted right for clean spacing, and the Workforce wordmark width is updated to 1918.
- Add the official ATW Workforce icon (Concept 3, AI Spark Orbit) as `atw-workforce-icon.svg` and `.png`, and pair it to the left of the Workforce wordmark on home hero Slide 2.
- Home: Slide 1 hero headline is now "Business Network, 24/7 Security, and Managed IT Built for Your Business".

## 27.2.014 - 2026-12-19

- Home: split hero with product tabs on the left and a synced visual slider on the right for ATW Networks & Security and ATW Workforce. Replaces the flat dual-card flagship row.
- Add Concept 2 ATW Networks & Security wordmark and icon assets; register `networks` in product marks and show the wordmark on `/networks/` and home slide 1.
- `/networks/`: Title Case hero headline (Managed IT, Networks, and Physical Security).

## 27.2.013 - 2026-12-19

- Home: Title Case for headings, subheadings, and section titles on the default (Option B) home page.
- Home: unbundle Networks & Security and Workforce as two standalone products above the fold. Short neutral intro, side-by-side product cards with dedicated CTAs, no blended hero buttons or combined flagship heading.
- "More ATW Software" section lists One, Orbit, Hub, and AI as separate software without tying them to a Networks or Workforce bundle.
- Remove stray `previews/preview-hero-v2.png`.

## 27.2.012 - 2026-12-19

- Home hero (Option B and default branch): text-led ATW.Net headline leading with Networks & Security and Workforce; Book a Call and explore CTAs; remove ATW One logo, trial pitch, and dashboard screenshot from the top hero.
- Workforce flagship card: editorial workflow artwork matching the Networks & Security card treatment; home title and meta description aligned with two-product focus.

## 27.2.011 - 2026-12-19

- Redesign top navigation (Option B header and default `SiteHeader`) for a two-product focus: Networks & Security and Workforce at the top level, Platform and Resources dropdowns, Pricing, and Book a Call CTA.
- Home page: flagship side-by-side spotlight for Networks & Security and Workforce, plus "Expand with the rest of ATW" for One, Orbit, Hub, and AI. Remove duplicate Networks & Security block from 27.2.010.
- `/networks/`: add Connected ATW Services section before the final CTA with related IT links and platform growth paths.

## 27.2.010 - 2026-12-18

- Upgrade `/networks/` visuals: split hero with imagery, highlight chips, icons on audience and service cards, managed IT split layout, Platforms & Ecosystems section with Microsoft, Apple, and Ubiquiti platform cards, and Coming Soon cards.
- Platforms section: Ubiquiti Simple Icons mark and revised intro copy.
- Add ATW Networks & Security section to the home page (`HomeView` design B and default `HomeSections`) with imagery, feature bullets, and links to `/networks/` and booking.

## 27.2.009 - 2026-12-18

- Route `/api/contact` and `/api/public/lead-forms/*` on the Pages worker to `one.atw.net` (CRM). Remove unused `/api/zoho-bookings/*` proxy after `/book/` moves to Zoom Scheduler.
- Rebuild `/book/` with embedded Zoom Scheduler, topic list, fallback link, and direct contact options. Remove Zoho Bookings client script.
- Rebuild `/contact/` with updated layout, service topic selector, Turnstile site key fallback for builds, and CI `PUBLIC_TURNSTILE_SITE_KEY` on Pages deploy workflows.

## 27.2.008 - 2026-12-18

- Add public marketing page for ATW Networks & Security at `/networks/`: managed IT (Microsoft and Apple administration, full IT management, endpoint security), networks and physical security services, how we work, FAQ, contact CTA band, and Service JSON-LD without offers.
- Expand `/it-services/` to route visitors to `/networks/` and `/services/`; update `/services/` Networks & Security copy, `llms.txt`, `llms-full.txt`, `AEO_NETWORKS` and routing in `aeoOffers.ts`, `/for-agents/`, and `for-agents/networks.md`.

## 27.2.007 - 2026-12-15

- Merge main back into stg after the 27.2.006 production hotfix so stg stays ahead of prod. No content change on stg: the signature headshot from 27.2.005 is the same file.

## 27.2.006 - 2026-12-15

- Hotfix to production (main only): add Kyle Gray's email signature headshot at `/assets/email/kyle-gray-headshot.png`. Only this image shipped; stg changes from 27.2.003 to 27.2.005 were not included.

## 27.2.005 - 2026-12-15

- Add Kyle Gray's email signature headshot as a static asset at `/assets/email/kyle-gray-headshot.png` (200x200 PNG, about 27 KB) so HTML email signatures can link it by URL.

## 27.2.004 - 2026-12-13

- Add committed `src/data/posts-snapshot.json` and `npm run blog:snapshot` so builds fall back to the last good feed when the One public posts API errors, times out, or returns zero posts. The build still fails if both API and snapshot are empty or missing.
- Add `repository_dispatch` type `blog-published` on staging deploy (always) and production deploy (only when repo variable `BLOG_AUTODEPLOY_PROD` is `true`). Document the dispatch contract in `docs/blog-rebuild-dispatch.md`.
- Add scheduled and manual workflow to refresh the posts snapshot via PR into `stg`.
- Follow-up: snapshot before `ATW_ALLOW_EMPTY_BLOG`; snapshot refresh skips unchanged posts and drops `generatedAt`; snapshot workflow checks out `stg`, skips when the daily branch already exists; docs note default-branch workflow behavior.

## 27.2.003 - 2026-12-03

- Fail the site build if the public blog posts API errors or returns zero posts, unless ATW_ALLOW_EMPTY_BLOG=1 is set. This prevents shipping an empty /blog/ when the One/CRM posts endpoint is down.
- Add /version.json with the package version.

## 27.2.002 - 2026-12-03

- Add the stg auto-deploy workflow to the stg branch so a push or merge to stg publishes atw-website-stg (www.stg.atw.net) from the nnm-core runner. Production deploys stay manual.

## 27.2.001 - 2026-12-03

- Publish Credits overage and 100,000-Credit block prices on /pricing/, in the pricing FAQ and JSON-LD, and in llms.txt and llms-full.txt.
- Add a Terms sentence on the stop-at-zero rule and overage billing at the rate on /pricing/. This Terms change is legal copy for Kyle to review before merge.
