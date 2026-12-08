"""Export a newsletter archive with Newsletter to Markdown and print each post.

pip install apify-client
export APIFY_TOKEN=...
python python_example.py
"""
import os

from apify_client import ApifyClient

client = ApifyClient(os.environ["APIFY_TOKEN"])

# .call() waits for the run to finish, so it also works for large archives (no 300 s limit).
run = client.actor("duongtuanvu1111~newsletter-to-markdown").call(run_input={
    "urls": ["https://simonw.substack.com", "https://www.404media.co"],
    "maxPostsPerNewsletter": 10,  # raise it (up to 10000) to back up a whole archive
    "includeContent": True,
    # "since": "30 days",  # or "2026-01-01"; use a relative period on scheduled runs
})

for post in client.dataset(run["defaultDatasetId"]).iterate_items():
    paywall = " [PAYWALLED, preview only]" if post["isPaywalled"] else ""
    print(f"# {post['title']}{paywall}")
    print(f"{post['newsletterTitle']} ({post['platform']}) | {', '.join(post['authors'])} | {post['publishedAt']}")
    print(f"{post['postUrl']} ({post['wordCount']} words)")
    print((post["markdown"] or "")[:300], "\n")
