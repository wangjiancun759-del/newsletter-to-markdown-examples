#!/usr/bin/env bash
# Runs the actor synchronously and prints the dataset items.
# Usage: export APIFY_TOKEN=...; bash curl.sh
# Note: run-sync endpoints wait at most 300 seconds; for a full archive backfill use a normal run instead.
set -euo pipefail
: "${APIFY_TOKEN:?Set APIFY_TOKEN first}"

curl -sS -X POST \
  "https://api.apify.com/v2/acts/duongtuanvu1111~newsletter-to-markdown/run-sync-get-dataset-items?format=json" \
  -H "Authorization: Bearer ${APIFY_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "urls": ["https://simonw.substack.com", "https://www.404media.co"],
    "maxPostsPerNewsletter": 5,
    "since": "30 days",
    "includeContent": true
  }'
