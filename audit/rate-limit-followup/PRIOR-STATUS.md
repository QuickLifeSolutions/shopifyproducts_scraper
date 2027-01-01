# Shopify audit — final handoff, 2027-01-01

**Implemented/pushed on `codex/shopify-store-readiness`; production code unchanged. Fresh-run readiness remains BLOCKED by storefront HTTP 429 / long Retry-After responses.** Passing tests/schemas is not a clean default-run certification or relisting guarantee.

## Identity and scope

User confirmed Shopify after resolving the Expedia link-text ambiguity: **RTtOrCLuwbdkujaID / dainty_screw/shopify-products-scraper**, [repository](https://github.com/QuickLifeSolutions/shopifyproducts_scraper). Clean master baseline `6d74af50fdc5a60ad94fe075a3c8ab93dd95942a`; fetched origin before branching. Reviewed/integrated prior crawler correction through 9d30c79, preserving sessions rather than the earlier bare-HTTP transport. Historical report retained in [PRIOR-SESSION-STATUS.md](PRIOR-SESSION-STATUS.md).

Runtime commits: [da43e1a](https://github.com/QuickLifeSolutions/shopifyproducts_scraper/commit/da43e1a893bdd31cae5eaf8c93b2a9c74efccbfa), [77d21a6](https://github.com/QuickLifeSolutions/shopifyproducts_scraper/commit/77d21a65462286841c011a4746c821a0b48c23df).

Production: version 0.0, Git `https://github.com/QuickLifeSolutions/shopifyproducts_scraper#master`, latest **mLgIXEyCRA9f2k1Tb / 0.0.10**, beta **QaBhADIYeamBY3Y3M**. Source, tags, run defaults, pricing, permissions, publication and SEO metadata compare unchanged. No production run/build performed. Only authorized mutation: **exampleRunInput** aligned with examples/api-input.json and read back. This does not deploy code or reset saved inputs. [Before/after evidence](current/production-unchanged.json).

Production remains isListed=false, delisted 2026-12-22, FULL_PERMISSIONS. No Store publication. Other 15 Actors are pending individually in [DELISTING-QUEUE.md](DELISTING-QUEUE.md).

## Implemented fixes

- Actor output definition links to actual dataset and RUN_SUMMARY; typed variant dataset/view; exact-key KV summary collection. Input defaults/prefill/bounds align with runtime, README and maintained input/API samples. Web-server schema **not applicable**: batch Actor, no HTTP/Standby server.
- Preserved automatic Apify/custom proxies, explicit residential groups/country, session-aware proxy assignment, blocked-session retirement and persistCookiesPerSession:false. No direct fallback or proxy-type substitution.
- JSON endpoints request application/json over HTTP/1.1 while retaining Crawlee sessions. Diagnostics found document-style HTTP/2 challenges where JSON negotiation returned products; access is still not guaranteed.
- HTTP 429 respects Retry-After up to 15 seconds, otherwise stops with rate_limited and retains pending work. Missing headers use abortable 1–5 second backoff. Actual attempts share the work budget.
- Fixed canonical seed deduplication, inventory string/zero handling, option names overwriting reserved typed fields, extension/customData validation and explicit failure reasons. No invented currency/availability.
- Retained separate product/row/request/sitemap budgets, serialized output caps, checkpoints, safe URL/DNS/redirect/body boundaries and migration documentation. Failures remain summaries, not product rows.
- Old Smyle sample verified to be WooCommerce. Current sample is `https://www.deathwishcoffee.com/products/death-wish-coffee`: product cap 1, rows 3, attempts 20, sitemaps 10, concurrency 1, retries 3, automatic Apify proxy. It returned useful data before subsequent throttling; **exact-default clean reliability is not verified**.
- Clean lockfile/Docker installs, Node 22.13+/24, read-only CI. Updated Crawlee within major3 and vulnerable dependencies. Small domutils adapter restores removed DOM predicates while using patched upstream algorithms; direct forcing was rejected by extraction tests. Docker copies the adapter before npm ci. **Zero current npm vulnerabilities.**

## Verification

**26 tests pass**, covering overlapping/nested sitemap pagination, typed extraction, concurrent caps, independent work budgets, blocked/malformed/404/empty responses, real crawler sessions, redirects,8 MiB body bounds, write failure/resume, cancellation and Retry-After. Clean npm ci, lint, maintained-input validation, all four Apify schemas, saved-evidence checks and npm audit pass.

[Runtime CI](https://github.com/QuickLifeSolutions/shopifyproducts_scraper/actions/runs/53150754563) passed Linux Node 22/24 for 77d21a6. Final evidence-only CI additionally verifies current saved evidence; final response supplies its link. No auto-deployment added.

Actual local apify run, isolated stores:

| Case | Result |
| --- | --- |
| Default automatic proxy | Exit91, FAILED/proxy_error. Saved local proxy password rejected: User not found. No fallback or unchanged credential retry. |
| Direct diagnostic before JSON correction | FAILED/request_budget at15 attempts,0 rows; endpoint403s. |
| Direct diagnostic after correction, Death Wish catalog | **SUCCEEDED**,3 typed rows,1 product,5 attempts,2 sitemap documents,0 retries, application **2.622 s**, exit0. |

Direct diagnostics are separate from local proxy readiness. Summaries/rows saved as current/local-*.json. Valid local proxy credentials remain required.

## Private cloud evidence

Reused private Actor **EcVXdeCli75Lqff51 / dainty_screw/shopify-products-audit-20261123**, still private/LIMITED_PERMISSIONS. Runs used256 MB,120-second timeout, $0.10 event-charge cap and bounded work. Event cap is not a compute/proxy/build ceiling. No competitor paid runs.

Final [build 1.0.11](https://console.apify.com/actors/EcVXdeCli75Lqff51/builds/1.0.11), **pF5YkQxq8lFrbWvrx**, SUCCEEDED. Seventeen uploaded runtime/build/schema/document files match current source: [manifest](current/runtime-manifest.json), [verification](current/source-verification.json). Later audit/CI edits do not alter these files.

| Case | Build | Run evidence | Actual outcome |
| --- | --- | --- | --- |
| Stale prefill / empty |1.0.8|[prefill](https://console.apify.com/actors/runs/hUQQI3e5djiut6cXY), [empty](https://console.apify.com/actors/runs/bUWGu4nnC7MgzWwCK)|FAILED,0 rows: no longer Shopify |
| Corrected catalog prefill / empty |1.0.9|[prefill](https://console.apify.com/actors/runs/dnaU5MuFczQmOzP8c), [empty](https://console.apify.com/actors/runs/UKc4zZomaheci36gL)|3 valid rows each, but FAILED for earlier429s; partial rows retained |
| Direct product strict cap |1.0.10|[Bx7TBleoMhvvNzHy9](https://console.apify.com/actors/runs/Bx7TBleoMhvvNzHy9)|**SUCCEEDED**, exactly 1 row from 8 actual variants,2 attempts, application2.601 s. Trusted test hook records source_variant_count; not default output |
| Final exact prefill / empty |1.0.11|[prefill](https://console.apify.com/actors/runs/QKMxZ75aQTUqF8fGl), [empty](https://console.apify.com/actors/runs/J0Vlmpxv8pCXrttqB)|FAILED/rate_limited,0 rows,2 attempts each. Long Retry-After stopped retries; **readiness blocker** |
| One-attempt budget |1.0.11|[d5bUwEYYHMv93lyOQ](https://console.apify.com/actors/runs/d5bUwEYYHMv93lyOQ)|FAILED/request_budget, exactly 1 attempt,0 rows |
| Missing product / alternate store |1.0.11|[missing](https://console.apify.com/actors/runs/G2iHXXuGd7m9yB4Rr), [alternate](https://console.apify.com/actors/runs/H4hqk6jvLphqgo0Pi)|FAILED/rate_limited,0 rows; real404 response not verified |
| Tentree pagination |1.0.9|[uICg1pXBUcRVCSRdr](https://console.apify.com/actors/runs/uICg1pXBUcRVCSRdr)|8 sitemap documents fetched,7 product pages recognized;0 rows, TIMED-OUT amid429s. Positive overlap/deduplication verified in controlled tests; no full cloud completion claim |
| Active HTTP graceful abort |1.0.11|[zLWfsOdjfjJSCE0nI](https://console.apify.com/actors/runs/zLWfsOdjfjJSCE0nI)|ABORTED; summary/checkpoint ABORTED,1 pending task. Real Fetching log observed before abort |

Abort requested14:19:19.783Z; summary saved14:19:20.453Z; platform finished14:19:50.061Z. Persistence under a second; platform completion used its approximately 30-second graceful window. Hard kills are different.

[All 21 runs](current/cloud-evidence.json) record options, timing, summaries, storage IDs/output paths and costs. Associated *-rows.json files contain actual rows: all validate, identities unique, no technical error rows. Signed access queries removed before committing; output paths/records checked.

Observed2027-01-01T14:21:46Z: **runs $0.02725815 +4 builds $0.00869511 = $0.03595326**, about3.6 US cents. Latest reported usage, not settled invoice totals; storage/API usage may accrue separately. [Costs](current/cost-summary.json). No active runs remain.

## Limitations and exact owner steps

**Open gates:** exact-default cloud runs throttled; clean useful defaults and positive cloud pagination unverified. Further unchanged probes stopped. Respect source cooldown before retesting. No proxy-type/geography switch, browser challenge solving or paid provider introduced to force a pass. Local default credentials need repair.

Collections retain legacy store-wide discovery with warning; collection filtering, keyword search, JavaScript rendering, private/full stock, subscriptions, videos, enrichment and built-in alerts unsupported. DNS/proxy rebinding races remain. Dataset pushes/checkpoints are not atomic; hard kills can duplicate rows after resurrection. Deduplicate hostname + id + variant_id. Timed-out pagination retained a RUNNING checkpoint, not a completed summary; forced termination is not graceful abort.

[Store/competitors](STORE-AND-COMPETITORS.md) refreshes two relevant listings, truthful SEO/Store drafts, feature gaps and all five schema statuses. No paid competitor run/benchmark.

1. Review [the feature branch](https://github.com/QuickLifeSolutions/shopifyproducts_scraper/tree/codex/shopify-store-readiness), resolve/accept throttling before rollout, merge into **master**. Do not deploy the earlier bare-HTTP audit branch alone.
2. Console Actor **RTtOrCLuwbdkujaID → Source → version 0.0**: confirm Git `https://github.com/QuickLifeSolutions/shopifyproducts_scraper#master`; record previous latest **mLgIXEyCRA9f2k1Tb**. **buildTag is already latest: rebuilding can automatically advance production latest. Click Build only when ready to deploy.** No production build done here. Then inspect exact commit, schemas, logs, output links/useful rows and Publication automatic recheck. Schema presence does not guarantee runtime checks pass.
3. Production **Input → JSON**: replace the entire saved body with **examples/input.json**, save, start a **new** run on the reviewed build after cooldown. Rebuild does not reset saved Actor/run/task inputs. Individually update intended saved tasks; none overwritten here. API example already matches examples/api-input.json.
4. Locally supply valid proxy credentials through your secret environment, use fresh storage rather than SDK2 FILTERED/STATS, include Windows PowerShell in PATH. Run npm ci; npm test; npm run lint; npm run validate; apify validate-schema; npm audit --audit-level=moderate; node scripts/verify-evidence.mjs; node scripts/verify-current-evidence.mjs. Set fresh CRAWLEE_STORAGE_DIR and APIFY_LOCAL_STORAGE_DIR, then **apify run --purge --input-file examples/input.json**. Never use an unqualified production push.
5. Other 15 Actors require separate identity/output inspection and private tests; YouTube also needs README/input schema. No Actor relisted or Store changes published in this session.

Private Actor/evidence retained. Production rollout, relisting and fresh-input reliability are separate pending states. Feature-branch implementation and verification evidence are complete.
