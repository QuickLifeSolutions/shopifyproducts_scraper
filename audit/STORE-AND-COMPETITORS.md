# Store readiness and competitor comparison

Refreshed 2027-01-01. These are advertised competitor capabilities from public listings; no paid competitor runs or private backend assumptions.

| Capability | autofacts/shopify | dhrumil/shopify-products-scraper | This feature branch / verification |
| --- | --- | --- | --- |
| Source scope | Stores, collections, products, filters and headless-store resolution advertised | Stores, collections and direct product URLs advertised | Store-wide product sitemaps and direct product JSON; collection URLs warn that collection filtering is absent |
| Output unit | Nested product or flat SKU rows; billed once per product advertised | Structured products, variants and collection membership advertised | One variant per dataset row, stable product/variant IDs; strict global row and product caps |
| Inventory/media | Real stock, barcodes, video, subscriptions and localized Markets pricing advertised | Public inventory flags, media and selling plans advertised | Public availability or observed stock only; unknown/null when absent; no video, subscriptions or contextual Markets-price promise |
| Monitoring | Stateful price history and webhook alerts advertised | Monitoring use cases advertised | Snapshot extraction; users can configure Apify schedules separately; no built-in comparison/alerts |
| Reliability | Residential proxies bundled, broad coverage advertised | Broad public-store coverage advertised | Original automatic/custom proxy strategy and session reuse retained; JSON negotiation corrected; actual private-run evidence in current/cloud-evidence.json |
| Diagnostics | Public listing reviewed | Public listing reviewed | Typed rows, independent HTTP/sitemap budgets, failure summary and cancellation checkpoint; fixtures test overlapping sitemap pages |
| Cost comparison | Page displays from $0.70/1,000 products | Page displays from $0.56/1,000 enterprise-tier product units | Production pricing unchanged: default-dataset-item events count variant rows. Different units/tiers; no claim of lower cost or superior speed |

Sources: [Autofacts](https://apify.com/autofacts/shopify), [Dhrumil](https://apify.com/dhrumil/shopify-products-scraper). No equivalent-input performance benchmark purchased.

## Prepared Store text — not published

Title: **Shopify Products Scraper — Variants, Prices & SKUs**

Description: Extract public Shopify product variants from store sitemaps or product URLs. Collect prices, SKUs, descriptions and images with bounded work and failure summaries. HTTP-only; availability depends on the store.

SEO title: **Shopify Product Variant Scraper | Prices, SKUs & Images**

SEO description: Export public Shopify product variants to JSON, CSV or Excel. Use store roots or product URLs, configurable proxies and limits, with clear partial-failure reports.

Suggested categories: E-commerce, Automation, subject to the current Console taxonomy. Suggested private task: one-product price snapshot using examples/input.json, 256 MB, 120 seconds; no task created or published.

README removes universal/unrestricted scraping, JavaScript rendering and real-time monitoring promises, and invalid input fields. Output schemas describe actual variant rows and RUN_SUMMARY; they do not add unsupported capabilities. Stock enumeration, browser challenge solving, collection/keyword filtering, alerts, video and enrichment remain out of scope.

## Schema inventory and delisting

| Schema | Repository | Production |
| --- | --- | --- |
| Input | Referenced input schema; runtime/default/prefill/examples validated together | Still old master build until owner merges and rebuilds |
| Actor output | .actor/output_schema.json with actorOutputSchemaVersion 1; dataset and RUN_SUMMARY links | Missing in old deployed build; exact delisting issue addressed in feature branch |
| Dataset | Typed fields including variant IDs, nullable currency and timestamps; readable table | Rebuild needed |
| Key-value store | RUN_SUMMARY collection, JSON content type and typed status/counters | Rebuild needed |
| Web server | Not applicable: batch Actor, no HTTP server or Standby interface | No fabricated OpenAPI schema |

Authenticated metadata on 2027-01-01: Actor RTtOrCLuwbdkujaID isListed=false, delistedAt=2026-12-22T13:20:58.627Z, FULL_PERMISSIONS, no dedicated SEO title/description. Public web search's cached page is stale and is not proof of live listing eligibility. No Store publication, price/permission changes, or production build/source changes performed. A rebuild of corrected production code is necessary for the automatic recheck; passing this audit is not a ranking or relisting guarantee.

Official specifications consulted: [input](https://docs.apify.com/actors/development/actor-definition/input-schema), [output](https://docs.apify.com/actors/development/actor-definition/output-schema), [dataset](https://docs.apify.com/storage/dataset-schema), [KV](https://docs.apify.com/storage/key-value-store-schema), [publishing](https://docs.apify.com/actors/publishing), [graceful abort](https://docs.apify.com/api/v2/actor-run-abort-post).

Publisher verification, account-only quality recommendations, icon/banner quality and public-task recommendations remain owner Console review items. No unseen dashboard findings are invented. Current test results and remaining reliability limitations are recorded in STATUS.md.

Follow-up: private build 1.0.14 verified five fresh default/prefill/API runs and eleven rows across two real sitemap pages, including successful 429 recovery. See STATUS.md for the current evidence and timeout requirement. Production deployment/publication remain pending.
