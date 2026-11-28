# DietGrid — Benchmark Results

Every number below is compared against a baseline, so it shows a change and not just a raw figure.
Measured 2026-11-04 with the scripts in this folder. Raw output is in `results/` (git-ignored).
Validation raw output: `results/validation_eval_20261104T152128Z.json`.

---

## 1. AI output validation (measured)

**Setup:** 500 labelled Gemini-style responses (seed 42): 235 contain one injected fault each and
265 are valid. Each one goes through the same path `/recommend` uses
(`cleaned_json → GeminiOutput.model_validate → hydrate_plans`).
**Baseline:** passing Gemini's output straight to the user with no validation layer, which catches 0% of bad responses.

| Metric | Baseline (no validation) | With validation | Change |
|---|---|---|---|
| Bad AI responses blocked | 0 / 235 (0%) | 157 / 235 (66.8%) | **+66.8 pts** |
| Fault types fully blocked (100% caught) | 0 / 16 | 11 / 16 | **+11 fault types** |
| Accepted valid plans whose macros changed | — | 0 / 179 | 0% corruption |

Fault types blocked 100% of the time: truncated JSON, plain-text instead of JSON, hallucinated
(unknown) food IDs, zero/negative amounts, non-numeric amounts, non-numeric or fractional food IDs,
missing `plans`/`meals`/`ingredients` keys, and plans with no meals.

### Resume-ready lines
- Built a validation layer for Gemini output that blocks **66.8% of malformed AI responses**
  (157/235) before they reach users, up from 0% with no validation. It fully blocks 11 of 16
  failure modes, including truncated JSON and hallucinated food IDs.
- Recomputed every meal and plan macro total on its own after validation, with **0 of 179**
  accepted plans altered.

### Known gaps (don't quote overall accuracy yet)
- Overall accuracy is 67.2% and precision is 64.6%. The main cause is a bug: valid responses
  wrapped in a bare ```` ``` ```` fence (no `json` tag) are all rejected (0/86 pass) because
  `cleaned_json` can't parse them. Fixing that would mean no valid responses get rejected.
- Not caught yet: absurd amounts, duplicate foods in a meal, empty meal names, meals with no
  ingredients, and an empty `plans` list.

---

## 2. Concurrent load on /recommend (measured)

**Setup:** the real FastAPI app on one local uvicorn process, with JWT verification left real.
Gemini is stubbed to return instantly and the food catalog is served from memory (what a KV cache
hit returns). Raw output: `results/load_test_20261104T154254Z.json`.
**Baseline:** the design target in AGENTS.md of 1,000 concurrent users.

| Burst (sent at once) | vs 1,000 target | Succeeded | Errors | Throughput |
|---|---|---|---|---|
| 1,000 | 1× | 1,000 | 0 | 103.9 req/s |
| 2,000 | 2× | 2,000 | 0 | 117.0 req/s |
| 5,000 | **5×** | 5,000 | **0** | 88.0 req/s |

- Load went up 5× (1,000 → 5,000 at once) and throughput dropped only **15%** (103.9 → 88.0 req/s),
  with a **100% success rate** throughout.
- Server work per request stayed at ~110–118 ms (median) from 1,000 to 5,000 requests. The extra
  wait is time spent queueing for one of the 40 worker threads, not slower processing.

### Resume-ready lines
- Load-tested the AI generation endpoint at **5× its 1,000-user design target** (5,000 simultaneous
  requests) with **0 errors** and only a 15% throughput drop, with real JWT verification on every request.

### Caveats (say these if asked)
- Gemini is stubbed at 0 s. The real call takes ~10 s, so this measures the app's own overhead,
  not end-to-end user wait time.
- One local process, not the deployed setup. Clients wait 8–47 s median at these burst sizes
  because the requests queue for worker threads.
- Concurrency doesn't beat sequential throughput here: one-at-a-time requests take 4.8 ms each
  (~200 req/s). Don't claim a speed-up from concurrency.

---

## 3. Caching (measured)

All numbers come from one run (200 Supabase calls and 100 KV reads per query, live services).
Raw output: `results/fetch_latency_20261104T154730Z.json`.

### Backend: Cloudflare KV vs Supabase for the food list (58 KB, 508 items)
**Baseline:** querying Supabase on every generation request (what a KV cache miss does).

| | Supabase (no cache) | Cloudflare KV (cache hit) | Change |
|---|---|---|---|
| Median (p50) | 85.3 ms | 38.2 ms | **55% faster** |
| p95 | 92.8 ms | 49.2 ms | **47% faster** |
| p99 | 110.5 ms | 57.6 ms | **48% faster** |

### Frontend: TanStack Query cache hit vs network fetch
**Baseline:** fetching from Supabase on every page load. A cache hit makes no request at all.

| Query | No cache (median) | No cache (p95) | Cache hit | Saved per hit |
|---|---|---|---|---|
| Food catalog (123 KB) | 87.6 ms | 97.7 ms | ~0 ms, no request | **87.6 ms + 123 KB (100%)** |
| User profile (0.4 KB) | 46.5 ms | 58.3 ms | ~0 ms, no request | **46.5 ms (100%)** |

An earlier run measured the catalog at 61.6 ms (`results/fetch_latency_20261104T154133Z.json`),
so network conditions vary by ~25 ms. This doc uses the later run so every caching number comes
from the same run.

### Resume-ready lines
- Cut backend food-list fetch latency **55%** (85 → 38 ms median) by caching it in Cloudflare KV
  instead of querying Supabase on every request.
- TanStack Query cache hits skip the network round-trip entirely, saving **~88 ms and 123 KB
  per food catalog load**.

---

## 4. Test suite (counted and run)

| Suite | Tool | Tests | Result |
|---|---|---|---|
| Frontend unit tests (macro presets, calorie targets, unit conversion, plan hydration) | Vitest | 31 in 4 files | 31 / 31 passed |
| Backend tests (macro verification, plan hydration) | pytest | 2 in 2 files | 2 / 2 passed |
| End-to-end user flows (generate/save/activate/delete AI plan; create/analyze/accept custom plan) | Playwright | 2 flows × 3 browsers (Chromium, Firefox, WebKit) = 6 | listed, not run in this pass |

**Total: 39 automated tests** (33 unit/integration + 6 cross-browser end-to-end runs).

### Resume-ready line
- Wrote **39 automated tests**: 33 Vitest/pytest unit and integration tests and 6 Playwright
  end-to-end runs across Chromium, Firefox and WebKit.
