// Export a newsletter archive with Newsletter to Markdown and print each post.
// npm install apify-client
// export APIFY_TOKEN=...
// node javascript_example.mjs
import { ApifyClient } from 'apify-client';

if (!process.env.APIFY_TOKEN) throw new Error('Set APIFY_TOKEN first');
const client = new ApifyClient({ token: process.env.APIFY_TOKEN });

// .call() waits for the run to finish, so it also works for large archives (no 300 s limit).
const run = await client.actor('duongtuanvu1111~newsletter-to-markdown').call({
    urls: ['https://simonw.substack.com', 'https://www.404media.co'],
    maxPostsPerNewsletter: 10, // raise it (up to 10000) to back up a whole archive
    includeContent: true,
    // since: '30 days', // or '2026-01-01'; use a relative period on scheduled runs
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const post of items) {
    const paywall = post.isPaywalled ? ' [PAYWALLED, preview only]' : '';
    console.log(`# ${post.title}${paywall}`);
    console.log(`${post.newsletterTitle} (${post.platform}) | ${post.authors.join(', ')} | ${post.publishedAt}`);
    console.log(`${post.postUrl} (${post.wordCount} words)`);
    console.log((post.markdown || '').slice(0, 300), '\n');
}
