# Benchmarks

Scripts that measure the numbers used to describe DietGrid's performance. Gemini is never
called (it's stubbed or replaced by a fixed dataset); Supabase calls are real.

Run everything from `backend/` with the project venv. Scripts that log in need a test account:

```bash
export BENCH_EMAIL=...  BENCH_PASSWORD=...   # e.g. the e2e test user in frontend/e2e/helpers.ts
```

Each script prints a results table and saves JSON to `benchmarks/results/` (git-ignored).
Timings are shown as median (p50: half of requests were faster), p95 (95% were faster) and
p99 (99% were faster).

| Claim | Command |
|---|---|
| Concurrent generation requests, per-request server time, errors | `.venv/bin/python -m benchmarks.load_test --requests 1000 2000 5000` |
| Same, with Gemini's real latency simulated | `... -m benchmarks.load_test --requests 1000 --gemini-delay 10` |
| Fetch time saved by TanStack Query cache hits | `.venv/bin/python -m benchmarks.fetch_latency --runs 200` |
| Cloudflare KV vs Supabase for the backend food list | `... -m benchmarks.fetch_latency --runs 200 --kv` (needs the `r-<region>` KV key to exist) |
| AI-output validation accuracy / recall / precision | `.venv/bin/python -m benchmarks.validation_eval` |
| Test counts | `pytest --collect-only -q`, `npx vitest list`, `npx playwright test --list` |

## What each one measures

- **`load_test`** runs the real FastAPI app (`stub_app.py`) with Gemini faked and the food
  catalog served from memory (what a KV cache hit returns). JWT verification is real. It first
  sends requests one at a time (the true cost of one request), then fires each burst at once.
  "Server work" excludes time spent waiting for one of FastAPI's 40 worker threads.
- **`fetch_latency`** times the two queries TanStack caches (food catalog, user profile) the
  way the browser makes them. A cache hit makes no request, so each timing is what a hit saves.
  `--kv` reads the backend's KV key through the Cloudflare API (read-only) and compares it to the
  Supabase query used on a cache miss.
- **`validation_eval`** scores `cleaned_json -> GeminiOutput.model_validate -> hydrate_plans` on
  `data/ai_responses.jsonl`: 500 Gemini-style responses (seed 42), about half valid and half with
  one injected fault each. Valid responses that pass are re-checked by recomputing every macro
  total from `data/catalog_snapshot.json`. `--generate` rebuilds the dataset from the live catalog.
