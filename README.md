# newsletter-to-markdown-examples

Examples for calling the [Newsletter to Markdown](https://apify.com/duongtuanvu1111/newsletter-to-markdown) actor on Apify from curl, Python, JavaScript and n8n.

The actor takes newsletter URLs (Substack, beehiiv, Ghost, custom domains, or any blog with an RSS/Atom feed) and returns one record per post with the body as clean Markdown, plus `platform`, `newsletterTitle`, `newsletterUrl`, `postUrl`, `title`, `subtitle`, `authors`, `publishedAt`, `isPaywalled`, `wordCount`, `coverImage` and `scrapedAt`. For Substack it reads the whole public archive; for Ghost and beehiiv it adds the sitemap to the feed.

This repo contains examples only, not the actor's source code.

## Quick start

1. Create a free Apify account and copy your API token from **Console > Settings > API & Integrations**.
2. Export it (never commit it):

   ```bash
   export APIFY_TOKEN=your_token_here
   ```

3. Run one of the examples:

   ```bash
   bash examples/curl.sh

   pip install apify-client
   python examples/python_example.py

   npm install apify-client
   node examples/javascript_example.mjs
   ```

## Input

```json
{
  "urls": ["https://simonw.substack.com", "https://www.404media.co"],
  "maxPostsPerNewsletter": 20,
  "since": "30 days",
  "includeContent": true
}
```

| Field | Default | Meaning |
|---|---|---|
| `urls` | `["https://simonw.substack.com"]` | Newsletter home pages or single post URLs. Platform is detected automatically. |
| `maxPostsPerNewsletter` | 20 | Max posts per URL, newest first (1-10000). Main cost control; set it high for a full archive backfill. |
| `since` | empty | `YYYY-MM-DD` or relative (`7 days`, `2 weeks`, `3 months`, `1 year`). Older posts are skipped and not charged. |
| `includeContent` | `true` | Fetch each post body as Markdown. Off = fast list of titles, dates, authors and URLs. |
| `proxyConfiguration` | none | Apify Proxy settings, only if a site returns 403/429. |

## Paywalled posts

The actor never logs in. Paid posts come back with `isPaywalled: true` and only the public preview in `markdown`. Filter them out if you build a search index or RAG corpus. On Ghost and beehiiv the flag is read from the post page, so it is only reliable with `includeContent: true`.

## Backfill vs. monitoring

- **Backfill**: one run with a high `maxPostsPerNewsletter` and no `since`. Large archives can take longer than the 300-second limit of `run-sync` endpoints, so use `apify-client` (as in the examples) or a normal run.
- **Monitoring**: a saved task on a daily schedule with `"since": "2 days"` (a little longer than the interval, so nothing is missed). The actor keeps no memory between runs, so use `postUrl` as the unique key downstream to drop the overlap.

To call a saved task:

```
POST https://api.apify.com/v2/actor-tasks/<YOUR_TASK_ID>/run-sync-get-dataset-items
```

## Files

- `examples/curl.sh`: synchronous run, prints the dataset items as JSON.
- `examples/python_example.py`: `apify-client` for Python, prints title, authors, date, paywall flag and the first lines of Markdown.
- `examples/javascript_example.mjs`: same with `apify-client` for Node.js.
- `n8n/workflow.json`: daily Slack digest of new newsletter posts (Schedule, HTTP Request, Code, Slack). Import via **Workflows > Import from file**.
- `INTEGRATION.md`: step-by-step guides for n8n, Make, Zapier/webhooks, LangChain, LlamaIndex, Google Sheets and Notion.

## Pricing

$1.50 per 1,000 posts returned. Failed URLs and posts skipped by `since` are not charged.

## Links

- Actor page: https://apify.com/duongtuanvu1111/newsletter-to-markdown
- API reference for the actor: https://apify.com/duongtuanvu1111/newsletter-to-markdown/api
- Apify API docs: https://docs.apify.com/api/v2
