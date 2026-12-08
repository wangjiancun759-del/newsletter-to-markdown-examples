# Integration guide

How to connect [Newsletter to Markdown](https://apify.com/duongtuanvu1111/newsletter-to-markdown) to the tools around it. Every recipe uses the same idea: run the actor (on a schedule or from your tool), then read the run's dataset, one item per newsletter post.

## Before you start

1. Get your Apify API token from **Console > Settings > API & Integrations**. Store it as a credential or environment variable in your tool. Never paste it into a URL that ends up in logs or a shared sheet.
2. Create a **saved task** per pipeline: open the actor page, set your input, click **Save as a new task**. For monitoring, set `since` to a relative period a little longer than your schedule (for example `"2 days"` for a daily run). The actor has no memory between runs, so use `postUrl` as the unique key in the destination to skip posts you already have.
3. Pick the endpoint:
   - Task, wait for results (simplest): `POST https://api.apify.com/v2/actor-tasks/<TASK_ID>/run-sync-get-dataset-items`
   - Actor, wait for results: `POST https://api.apify.com/v2/acts/duongtuanvu1111~newsletter-to-markdown/run-sync-get-dataset-items`
   - Results of the last successful task run: `GET https://api.apify.com/v2/actor-tasks/<TASK_ID>/runs/last/dataset/items?status=SUCCEEDED`

   Send the token as the header `Authorization: Bearer <token>`. The `run-sync` endpoints wait at most 300 seconds. That is fine for daily monitoring of a few newsletters; for a full archive backfill, schedule or start the task in Apify and read the last run instead.

Each item has `platform`, `newsletterTitle`, `newsletterUrl`, `postUrl`, `title`, `subtitle`, `authors` (a list), `publishedAt`, `isPaywalled`, `wordCount`, `markdown`, `coverImage`, `scrapedAt`. URLs that fail are logged and produce no item. A run with no new posts returns an empty list.

## n8n

A ready workflow is in [`n8n/workflow.json`](n8n/workflow.json) (daily Slack digest of new posts).

1. In n8n, go to **Workflows > Import from file** and choose `workflow.json`.
2. Create a credential of type **Header Auth**: name `Authorization`, value `Bearer <your Apify token>`. Select it in the **Run Newsletter to Markdown** node.
3. In the same node, edit the JSON body: your `urls`, `maxPostsPerNewsletter` and `since`. The sample uses `includeContent: false` because a digest only needs titles and subtitles; set it to `true` if a later node needs the full text or a reliable paywall flag on Ghost/beehiiv. To use a saved task instead, change the URL to `https://api.apify.com/v2/actor-tasks/<TASK_ID>/run-sync-get-dataset-items` and send an empty body `{}`.
4. Open the **Post to Slack** node, select your Slack credential and channel.
5. Click **Execute workflow** once to test, then activate it.

Variations:

- **Notion**: replace the Slack node with a Notion node, **Create database page**. Map `title` to the title property, `postUrl` to a URL property, `publishedAt` to a date, `newsletterTitle` and `isPaywalled` to select/checkbox properties. Notion limits a text property to 2,000 characters, so put `markdown` in page content blocks or trim it.
- **LLM summary**: turn `includeContent` on, add an OpenAI / Anthropic / other LLM node after the HTTP node, and summarize `{{ $json.markdown }}` per post. Skip items where `isPaywalled` is true, since they only contain the preview.
- **Email**: replace Slack with a **Send Email** or Gmail node, body `{{ $json.text }}`.

## Make (HTTP module)

1. Create a scenario and set its schedule (clock icon) to daily.
2. Add **HTTP > Make a request**:
   - URL: `https://api.apify.com/v2/actor-tasks/<TASK_ID>/run-sync-get-dataset-items` (or the actor URL above)
   - Method: `POST`
   - Headers: `Authorization` = `Bearer <your token>`, `Content-Type` = `application/json`
   - Body type: **Raw**, content type **JSON (application/json)**
   - Request content: `{}` for a task, or your input JSON for the actor
   - Parse response: **Yes**
   - Timeout: 300
3. Add **Flow control > Iterator** and map the response body array, so each post becomes one bundle.
4. Optional: add a **Filter** after the iterator with `isPaywalled` equal to `false`.
5. Add the destination: **Notion > Create a database item**, **Google Sheets > Add a row**, **Slack > Create a message**, or an AI module. `authors` is an array; use `join(authors; ", ")` to put it in one field.
6. Run once to check the mapping, then turn the scenario on.

Make also has an official Apify app (**Run a task**, **Get dataset items**) if you prefer modules over raw HTTP.

## Zapier, Make or any webhook via Apify integrations

Here Apify does the scheduling and pushes an event when a run finishes.

1. Open your saved task, go to **Schedule**, and set daily (or weekly for slow newsletters).
2. Go to the task's **Integrations** tab.
3. For **Zapier**: add the Zapier integration (or in Zapier choose the **Apify** app, trigger **Finished Task Run**, and select your task). Add **Apify > Fetch Dataset Items** with the run's dataset ID, then your action (Slack, Gmail, Notion, Airtable...).
4. For a **generic webhook**: add **HTTP webhook**, event type **Run succeeded**, and your URL. Apify sends a POST with the run details; the default dataset ID is in `resource.defaultDatasetId`. Your receiver then calls `GET https://api.apify.com/v2/datasets/<defaultDatasetId>/items` with the token header.
5. Tip: runs with nothing new still succeed with 0 items, so make your next step skip empty datasets.

## LangChain

Install `pip install langchain-apify` (it pulls in `apify-client`) and set `APIFY_API_TOKEN` in the environment.

```python
from langchain_apify import ApifyWrapper
from langchain_core.documents import Document

apify = ApifyWrapper()
loader = apify.call_actor(
    actor_id="duongtuanvu1111~newsletter-to-markdown",
    run_input={"urls": ["https://simonw.substack.com"], "maxPostsPerNewsletter": 100},
    dataset_mapping_function=lambda item: Document(
        page_content="" if item["isPaywalled"] else (item["markdown"] or ""),
        metadata={
            "source": item["postUrl"],
            "title": item["title"],
            "authors": ", ".join(item["authors"]),
            "published": item["publishedAt"],
            "newsletter": item["newsletterTitle"],
        },
    ),
)
docs = [d for d in loader.load() if d.page_content]
```

Then split with a Markdown header splitter and add to your vector store, with `postUrl` as the ID so re-runs do not create duplicates.

## LlamaIndex

Install `pip install llama-index-readers-apify` and set your token.

```python
import os
from llama_index.core import Document, VectorStoreIndex
from llama_index.readers.apify import ApifyActor

reader = ApifyActor(os.environ["APIFY_TOKEN"])
documents = reader.load_data(
    actor_id="duongtuanvu1111~newsletter-to-markdown",
    run_input={"urls": ["https://www.404media.co"], "maxPostsPerNewsletter": 50},
    dataset_mapping_function=lambda item: Document(
        text="" if item["isPaywalled"] else (item["markdown"] or ""),
        doc_id=item["postUrl"],
        metadata={"title": item["title"], "published": item["publishedAt"], "newsletter": item["newsletterTitle"]},
    ),
)
index = VectorStoreIndex.from_documents([d for d in documents if d.text])
```

## Plain apify-client (any framework)

See [`examples/python_example.py`](examples/python_example.py) and [`examples/javascript_example.mjs`](examples/javascript_example.mjs). For a scheduled task, read its latest run:

```python
import os
from apify_client import ApifyClient

client = ApifyClient(os.environ["APIFY_TOKEN"])
run = client.task("<TASK_ID>").last_run(status="SUCCEEDED").get()
for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    ...
```

To save an archive as one `.md` file per post, write `item["markdown"]` to a file named after the last part of `postUrl`, with `title`, `authors` and `publishedAt` as front matter.

## Google Sheets

Two ways, both keep the token out of the sheet.

**With n8n or Make.** Use the HTTP step from the sections above, then:

1. n8n: add a **Google Sheets** node, operation **Append or update row**, matching column `postUrl` (so the overlap from `since` does not add duplicates). Map `publishedAt`, `newsletterTitle`, `title`, `subtitle`, `authors`, `isPaywalled`, `wordCount`, `postUrl`. Skip `markdown` unless you need it, since a cell holds at most 50,000 characters.
2. Make: after the **Iterator**, add **Google Sheets > Add a row** (or search rows by `postUrl` first to skip existing ones) with the same mapping.

**With an Apify integration.** In the task's **Integrations** tab, search for a Google Sheets integration (for example the Google Sheets export actor in the Apify Store), connect your Google account, choose the spreadsheet, and set it to append rows on **Run succeeded**.

## Notion

A good fit for a reading library: one database page per post.

1. Create a Notion database with properties **Title** (title), **URL** (url), **Newsletter** (select), **Authors** (text), **Published** (date), **Paywalled** (checkbox), **Words** (number).
2. In n8n or Make, after the HTTP step, add Notion **Create database page / item** and map the fields above.
3. Put the post body in the page content: split `markdown` into paragraphs of under 2,000 characters (Notion's limit per text block).
4. To avoid duplicates on overlapping `since` windows, first search the database by URL and only create the page if none exists.

## Cost reminders

- $1.50 per 1,000 posts returned. Posts skipped by `since` and URLs that fail are free; a run with nothing new costs nothing.
- `maxPostsPerNewsletter` caps each URL. For a full backfill, set it above the archive size you expect, and set **Max charge per run** in the run options as a hard limit; the actor stops cleanly when it is reached.
- `includeContent: false` costs the same per post, but runs much faster. Use it for digests and indexes.
