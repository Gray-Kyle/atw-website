# Blog rebuild dispatch (ATW One to atw-website)

When a post is published in ATW One, One can ask GitHub to rebuild the marketing site so `/blog/`, post pages, RSS, and sitemap pick up the latest public feed.

## Workflow files must be on the default branch

GitHub runs `repository_dispatch` and `schedule` triggers using the workflow definitions on the repository **default branch** (`main`), not the branch you are developing on. The `blog-published` dispatch handler and the daily **Refresh blog posts snapshot** job only take effect after those workflow files are merged to `main`. Until then, a dispatch may return HTTP **204** but no workflow run will start.

## Staging (default path)

The workflow **Deploy staging** (`.github/workflows/pages-deploy-stg.yml`) listens for `repository_dispatch` with event type `blog-published`. It checks out the `stg` branch and runs the normal `npm ci` / `npm run build` / Pages deploy to `atw-website-stg`.

Push to `stg` and manual `workflow_dispatch` behave as before.

## Production (opt-in)

The production workflow (`.github/workflows/pages-deploy.yml`) accepts the same `repository_dispatch` event only when the repository variable **`BLOG_AUTODEPLOY_PROD`** is set to **`true`**. It is off by default; production deploys stay manual via `workflow_dispatch` unless you enable that variable.

When prod auto-deploy runs from dispatch, checkout uses **`main`**.

## HTTP contract

**Endpoint**

`POST https://api.github.com/repos/Gray-Kyle/atw-website/dispatches`

**Headers**

| Header | Value |
|--------|--------|
| `Accept` | `application/vnd.github+json` |
| `Authorization` | `Bearer <token>` |
| `X-GitHub-Api-Version` | `2022-11-28` |

**Body (JSON)**

```json
{
  "event_type": "blog-published",
  "client_payload": {
    "slug": "your-post-slug",
    "published_at": "2026-12-13T15:00:00.000Z",
    "source": "atw-one"
  }
}
```

`client_payload` fields are informational for logs; the workflows do not branch on them today.

**Success**

HTTP **204** with an empty body.

**Token**

Use a fine-grained PAT or GitHub App installation token scoped to **only** `Gray-Kyle/atw-website`, with **Contents: Read and write** (required for `repository_dispatch`). Do not use a classic PAT with broader org access unless policy allows it.

## Build-time feeds and snapshot fallback

At build time, `src/lib/blogFeed.mjs` reads `GET /api/posts/public` from ATW One. The response contract is `docs/atw-website-feed.md` in `Gray-Kyle/atw-one-crm`.

- When posts have a `source` field, the feed already includes Marketing > Blogs posts and nothing else is read.
- When they do not (older ATW One versions, or an empty feed), the build also reads `/api/marketing/blogs/public/orgs/4133643/publications/default/posts`. If that list has no post bodies, each post is read from `<list URL>/<slug>`.
- There is one page per slug. If a slug is in both, the published Marketing post is kept.
- The feed's `images`, `videos`, and `links` arrays are not rendered, because the body already contains them. The build prints a warning if a listed video is not on the page.

| Build | API |
|-------|-----|
| Production, local, and the snapshot refresh | `https://one.atw.net` |
| Staging | `https://one.stg.atw.net`, from `BLOG_API_ORIGIN` in `pages-deploy-stg.yml` |

A `blog-published` dispatch runs the copy of the staging workflow on `main`. Until that copy also sets `BLOG_API_ORIGIN`, the build recognizes the `deploy-stg` job name. The `[blog]` log line shows which API was used.

Staging ATW One has no legacy posts, so staging builds take them from the snapshot and print a warning. This is expected.

| Env | Purpose |
|-----|---------|
| `BLOG_MARKETING_API_URL` | Replace the Marketing list URL. Accepts several comma-separated URLs, one per publication. |
| `BLOG_API_URL` | Replace the public posts feed URL. |
| `BLOG_API_ORIGIN` | Replace the API host for both default URLs. |
| `BLOG_SNAPSHOT_PATH` | Path to a JSON snapshot file (default `src/data/posts-snapshot.json`). |

`limit` and `offset` query params are added to every list URL.

| Situation | Result |
|-----------|--------|
| Public feed errors, times out (20s), or returns zero posts | Legacy and Marketing posts come from the snapshot when needed, with a `[blog] WARNING` line. |
| No Marketing posts could be read (request failed or timed out) | Marketing posts come from the snapshot, with a `[blog] WARNING` line. |
| A working feed has no Marketing posts | Accepted. It means nothing is published there. |
| No posts in the API or the snapshot | The build **fails**. `ATW_ALLOW_EMPTY_BLOG=1` is a last resort that continues with an empty blog. A successful combined feed with only Marketing posts does not load legacy rows from the snapshot. |

Posts are loaded once per build so each page does not refetch the feeds.

## Post content

`src/lib/blogContent.mjs` turns each body (HTML or Markdown) into sanitized HTML. Only listed tags and attributes are kept. Notes for authors:

- YouTube and Vimeo work as an iframe or as a URL alone in a paragraph. Other iframes are removed.
- Uploaded video works as a `<video>` tag or as an `.mp4`, `.webm`, `.mov`, `.m4v`, or `.ogv` URL alone in a paragraph.
- Images need a public URL that does not expire, because pages are built once and served for a long time.
- Classes and most inline styles are removed from Marketing posts.
- Known test slugs, such as `test-post` and `new-post`, are built but not listed. The full list is `TEST_SLUGS` in `src/lib/blogFeed.mjs`. The build prints a warning for each Marketing post this affects.

## Tests

- `npm test` covers the combined feed, fallback, sanitizing, and a full site build from mock feeds.
- `npm run build` ends with `scripts/check-blog-build.mjs`, which stops the build when a listed post has no page, is missing from the sitemap, or has unsafe markup.

### Refreshing the snapshot

- Locally: `npm run blog:snapshot` (writes `src/data/posts-snapshot.json`; refuses when a feed fails or has no legacy posts).
- CI: workflow **Refresh blog posts snapshot** (daily schedule + `workflow_dispatch`) runs on the `atw-website` self-hosted runner, commits to a branch `chore/posts-snapshot-YYYYMMDD`, and opens a PR into **`stg`** (never pushes to `main` or `stg` directly).

Commit snapshot updates on the marketing repo when the live feed changes materially so fallback content stays current.