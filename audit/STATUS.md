# Shopify 429 recovery — verified private handoff

**Completed on the private test Actor. Five consecutive fresh default/prefill/API-example runs succeeded with three useful rows each. Real pagination returned 11 variants from two products on two distinct sitemap pages. Production was not deployed or modified in this follow-up.**

Repository/branch: [QuickLifeSolutions/shopifyproducts_scraper — codex/shopify-store-readiness](https://github.com/QuickLifeSolutions/shopifyproducts_scraper/tree/codex/shopify-store-readiness). Follow-up baseline 489b3e0; runtime commit [71313f6](https://github.com/QuickLifeSolutions/shopifyproducts_scraper/commit/71313f660658f7110326427a35dd8a30ba70a853). Previous blocked handoff is retained in [rate-limit-followup/PRIOR-STATUS.md](rate-limit-followup/PRIOR-STATUS.md); its readiness limitations are superseded by the evidence below.

## What changed

- Kept CheerioCrawler/SDK 3, the **same automatic Apify proxy strategy**, configured groups/country/custom-proxy overrides, healthy-session reuse and original 401/403/429 blocked-session retirement. No residential/direct substitution, gateway override, cloud credential replacement or permissions change.
- Switched the HTTP client to the matching Crawlee 3.18.4 Impit adapter, using a consistent browser-compatible network profile. This is still HTTP extraction, not JavaScript rendering. HTTP/3/direct fallback disabled; TLS certificate checks enabled. The native request receives the cancellation signal; redirects remain manually validated and bodies capped at8 MiB.
- Fixed the main recovery faults: the previous 15-second ceiling rejected actual **Retry-After: 60**, and retaining a repeatedly throttled session did not restore access. Cooldowns now happen outside the 30-second crawler handler timeout, blocked sessions retire within the same proxy configuration, and retries share the actual-attempt/work budget.
- One logical request per origin, one-second pacing, at most initial attempt plus maxRequestRetries. Up to 195 seconds of cumulative cooldown permits three 60-second waits. Exhaustion remains an explicit FAILED/rate_limited outcome with pending work retained. Summaries expose rateLimitResponses/rateLimitWaitMillis; upstream429s are not hidden.
- Added sitemap provenance to the filter hook and output context for real pagination verification. Only verification hooks add source_sitemap/source_variant_count to rows; the default row contract is unchanged.
- **Default URL/input unchanged**: Death Wish Coffee product, product cap 1, rows 3, requests 20, sitemaps 10, concurrency 1, retries 3, automatic Apify proxy. Runtime, schema/default/prefill, README and examples align. The private API example matches the maintained sample.
- Private Actor timeout is now **300 seconds**, memory remains 256 MB. README API request uses300 seconds. Production timeout/configuration unchanged.

Native-client changes alone were insufficient: candidate 1.0.13 still failed while retaining a throttled session. Final 1.0.14 combines the client, pacing, correct cooldown placement and restored rotation. No claim that TLS alone was the universal cause of blocking.

## Private build and actual rows

Actor **EcVXdeCli75Lqff51 / dainty_screw/shopify-products-audit-20261123**, still private/LIMITED_PERMISSIONS. Final [build 1.0.14](https://console.apify.com/actors/EcVXdeCli75Lqff51/builds/1.0.14): **8fDUwakBxq50keEQc**, SUCCEEDED. Seventeen uploaded runtime/build/schema/document files match the verified source; [manifest](rate-limit-followup/runtime-manifest.json), [source verification](rate-limit-followup/source-verification.json). Later evidence/CI-only edits do not change that runtime.

Fresh runs used independent datasets/KV stores, 256 MB, 300-second timeouts and $0.10 event-charge caps. The event cap is not a universal compute/proxy ceiling.

| Input | Run | Rows | Application time | Recovered429s |
| --- | --- | --- | --- | --- |
| Empty API input1 |[GMsmvbdMLSG3gVdDQ](https://console.apify.com/actors/runs/GMsmvbdMLSG3gVdDQ)|3|191.193s|3 |
| Actual built-schema prefill1 |[xXYjHMi0EKTvg1Yka](https://console.apify.com/actors/runs/xXYjHMi0EKTvg1Yka)|3|2.682s|0 |
| Stored private API example |[2O4TUSFrOJRlBuzUg](https://console.apify.com/actors/runs/2O4TUSFrOJRlBuzUg)|3|2.531s|0 |
| Actual built-schema prefill2 |[XjPLoXJCfAUZ8MAAl](https://console.apify.com/actors/runs/XjPLoXJCfAUZ8MAAl)|3|3.240s|0 |
| Empty API input2 |[49tlORHzACXJue8EV](https://console.apify.com/actors/runs/49tlORHzACXJue8EV)|3|2.745s|0 |

All five **SUCCEEDED**, with zero unresolved failures, product 263612097 / Dark Roast Coffee, distinct variant IDs and USD prices **19.99, 39.98, 59.97**. The slow case made five actual requests: metadata plus four product attempts, with three respected cooldowns totaling 179.942 seconds. This is recovered throttling, not elimination of every upstream429.

Additional final-build checks:

- **Strict row cap:** [65K9UZgkEPtAsunZ0](https://console.apify.com/actors/runs/65K9UZgkEPtAsunZ0), SUCCEEDED, exactly **one row from eight actual source variants**, two requests.
- **Real pagination:** [HQHbTwWgSDWk85Xnu](https://console.apify.com/actors/runs/HQHbTwWgSDWk85Xnu), SUCCEEDED, **11 rows / two products / two distinct ranged sitemap pages**. Fetched eight sitemap documents, recognized seven product pages, made 14 requests, recovered two 429s with 119.947 seconds of cooldown. Application 155.065 s. A trusted test filter selected one product per distinct page; the two selected products contained six and five variants, all eleven saved. This is a bounded cross-page verification, not a claim to have extracted the entire store.
- **Active cancellation:** [gQXT0LWobAXMiAj4M](https://console.apify.com/actors/runs/gQXT0LWobAXMiAj4M), ABORTED after actual HTTP navigation. Final summary/checkpoint both ABORTED; one pending task retained. Summary saved 15:06:36.342Z after abort request 15:06:35.649Z; platform completed 15:07:05.951Z. Application persistence under a second; platform graceful window approximately 30 seconds. Hard kills differ.

[Cloud evidence](rate-limit-followup/cloud-evidence.json) and associated *-rows.json files record actual rows, summaries, timings, storage IDs, costs and sanitized output URLs. Dataset item lists and settled metadata counts agree: 3 for each default, 1 for strict cap, 11 for pagination. Every row validates, identities are unique within a run, and no technical error rows are emitted. Early metadata reads lagged writes; final assertions use settled reads.

## Local checks, CI and cost

**30 tests pass**, including real custom-proxy forwarding, session retirement/reuse, Retry-After parsing/delay, cancellation during cooldown, startup/active cancellation, strict limits, write/resume, typed extraction, safe redirects,8 MiB cap and two-page provenance. Clean npm ci, lint, input/example validation, all four applicable Apify schemas and npm audit pass; **zero vulnerabilities**.

[Runtime CI for 71313f6](https://github.com/QuickLifeSolutions/shopifyproducts_scraper/actions/runs/53156695923) passed Linux Node 22/24, including native dependency installation. Final evidence-only CI adds scripts/verify-rate-limit-evidence.mjs; its exact link is in the final response. Historical evidence is now checked against its recorded Git commit rather than incorrectly comparing it with changed runtime files.

Actual local **apify run** with the same automatic proxy input succeeded: three rows, two requests, zero retries, 4.018 s application time, exit0. The stale local proxy password was replaced only in the child test environment with the active account's existing proxy credential. No Registry/global credential changes, direct fallback or cloud credential override. [Local proof](rate-limit-followup/local-proxy-result.json).

Additional observed usage for this follow-up: **17 runs $0.02291288 + three builds $0.00434667 = $0.02725954**, about 2.7 US cents, including diagnostics and failed candidates. Combined with the preceding audit's reported usage: approximately **$0.06321**. Latest API-reported run/build usage, not settled invoices; storage/API charges may accrue separately. [Cost evidence](rate-limit-followup/cost-summary.json). No paid competitor or production runs.

## Production boundary and reproduction

Production **RTtOrCLuwbdkujaID** remains version 0.0, Git `https://github.com/QuickLifeSolutions/shopifyproducts_scraper#master`, latest **mLgIXEyCRA9f2k1Tb / 0.0.10**. Source, tags, pricing, permissions, run defaults, publication and SEO settings compare unchanged; **no production mutations in this follow-up**. [Proof](rate-limit-followup/production-unchanged.json). The prior production API example already matches the unchanged input sample. Store publication remains pending owner rollout; this task did not relist production.

To reproduce on the private Actor:

1. Open **EcVXdeCli75Lqff51 → Input → JSON**. Replace the whole saved input with **examples/input.json**, save, and start a **new** run using **build 1.0.14**, 256 MB and **300-second timeout**. Its private default timeout/API example are already aligned. Saved tasks/old run inputs are not reset by rebuilding.
2. A fresh API body `{}` also works; the separately tested schema prefill and private example normalize to the same defaults. Keep proxyConfig unchanged unless deliberately selecting your own supported proxy settings.
3. Locally provide a valid active-account Apify proxy credential through the secret environment, use fresh CRAWLEE_STORAGE_DIR/APIFY_LOCAL_STORAGE_DIR, then run **apify run --purge --input-file examples/input.json**. On Windows include Windows PowerShell in PATH. Verification: npm ci; npm test; npm run lint; npm run validate; apify validate-schema; npm audit --audit-level=moderate; node scripts/verify-rate-limit-evidence.mjs.

Production rollout is deliberately pending. If later approved, review/merge this branch into master and rebuild production version 0.0. Its buildTag is already latest, so rebuilding can automatically advance production. Do not run an unqualified production push. After deployment, replace saved Input JSON explicitly; update customer tasks individually rather than overwriting them automatically.

## Remaining limits

Five successful fresh runs are evidence for this build/input/proxy configuration, not a universal storefront SLA. Upstream throttling still exists and can add minutes; budget exhaustion remains visible and finite. No login/challenge solver, JavaScript rendering, collection filtering, private inventory or enrichment added. Dataset/checkpoint writes are not atomic; hard kills can duplicate rows after resurrection, so consumers should deduplicate hostname + id + variant_id.

The [Store/competitor report](STORE-AND-COMPETITORS.md) and [other 15-Actor queue](DELISTING-QUEUE.md) remain separate; no Store publication, pricing or permission changes were made.
