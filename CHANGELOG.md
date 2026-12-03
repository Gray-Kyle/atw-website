# Changelog

## 27.2.003 - 2026-12-03

- Fail the site build if the public blog posts API errors or returns zero posts, unless ATW_ALLOW_EMPTY_BLOG=1 is set. This prevents shipping an empty /blog/ when the One/CRM posts endpoint is down.
- Add /version.json with the package version.

## 27.2.002 - 2026-12-03

- Add the stg auto-deploy workflow to the stg branch so a push or merge to stg publishes atw-website-stg (www.stg.atw.net) from the nnm-core runner. Production deploys stay manual.

## 27.2.001 - 2026-12-03

- Publish Credits overage and 100,000-Credit block prices on /pricing/, in the pricing FAQ and JSON-LD, and in llms.txt and llms-full.txt.
- Add a Terms sentence on the stop-at-zero rule and overage billing at the rate on /pricing/. This Terms change is legal copy for Kyle to review before merge.
