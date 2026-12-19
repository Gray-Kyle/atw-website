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

## Build-time posts feed and snapshot fallback

At build time, `src/lib/blog.ts` loads posts from the One public API (`https://one.atw.net/api/posts/public` by default). Overrides:

| Env | Purpose |
|-----|---------|
| `BLOG_API_URL` | Replace the API URL (e.g. full path to `/api/posts/public`; `limit` and `offset` query params are appended). |
| `BLOG_SNAPSHOT_PATH` | Path to a JSON snapshot file (default `src/data/posts-snapshot.json`). |

If the API errors, times out (20s), returns non-200, or returns zero posts, the build loads the committed snapshot first and logs a line starting with `[blog] WARNING: using posts snapshot`. If the snapshot is also missing or empty, the build **fails**. Set `ATW_ALLOW_EMPTY_BLOG=1` only as a last resort after the snapshot path is exhausted (warns and builds with zero posts).

Posts are cached once per build so each page does not refetch the API.

### Refreshing the snapshot

- Locally: `npm run blog:snapshot` (writes `src/data/posts-snapshot.json`; refuses when the API returns zero posts).
- CI: workflow **Refresh blog posts snapshot** (daily schedule + `workflow_dispatch`) runs on the `atw-website` self-hosted runner, commits to a branch `chore/posts-snapshot-YYYYMMDD`, and opens a PR into **`stg`** (never pushes to `main` or `stg` directly).

Commit snapshot updates on the marketing repo when the live feed changes materially so fallback content stays current.