# Changelog

## 27.2.006 - 2026-12-15

- Hotfix to production: add Kyle Gray's email signature headshot as a static asset at `/assets/email/kyle-gray-headshot.png` (200x200 PNG, about 27 KB) so HTML email signatures can link it by URL. Only this image ships; stg changes from 27.2.003 to 27.2.005 are not included.

## 27.2.002 - 2026-12-03

- Add the stg auto-deploy workflow to the stg branch so a push or merge to stg publishes atw-website-stg (www.stg.atw.net) from the nnm-core runner. Production deploys stay manual.

## 27.2.001 - 2026-12-03

- Publish Credits overage and 100,000-Credit block prices on /pricing/, in the pricing FAQ and JSON-LD, and in llms.txt and llms-full.txt.
- Add a Terms sentence on the stop-at-zero rule and overage billing at the rate on /pricing/. This Terms change is legal copy for Kyle to review before merge.
