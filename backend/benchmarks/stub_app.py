"""The real FastAPI app with Gemini and the catalog cache stubbed, for load testing.

- Gemini: replaced by a fake that returns realistic plans built from real catalog ids.
- get_list: returns the real catalog, fetched from Supabase once at startup
  (what a Cloudflare KV cache hit returns in production).
- JWT verification: left REAL; requests must carry a valid Supabase token.

Env vars:
  BENCH_GEMINI_DELAY_S  seconds the fake Gemini call sleeps, to mimic AI latency (default 0)
  BENCH_REGION          catalog region to load (default AU)
"""

import os
import random
import time
from contextvars import ContextVar

from fastapi import Request

from benchmarks.common import backend_client, fetch_catalog
import app.main as main

GEMINI_DELAY_S = float(os.environ.get("BENCH_GEMINI_DELAY_S", "0"))
CATALOG = fetch_catalog(backend_client(), os.environ.get("BENCH_REGION", "AU"))
FOOD_IDS = [food["id"] for food in CATALOG]
MEAL_NAMES = ["Breakfast", "Lunch", "Snack", "Dinner", "Evening snack"]


def fake_gemini_output(rng: random.Random) -> dict:
    """3 plans x 4-5 meals x 3-5 ingredients, shaped like Gemini's real output."""
    plans = []
    for plan_number in range(1, 4):
        meals = []
        for meal_name in MEAL_NAMES[: rng.randint(4, 5)]:
            ingredients = [
                {"id": food_id, "amount": rng.randint(30, 300)}
                for food_id in rng.sample(FOOD_IDS, rng.randint(3, 5))
            ]
            meals.append({"name": meal_name, "ingredients": ingredients})
        plans.append({"name": f"Plan {plan_number} - Benchmark", "meals": meals})
    return {"skipped_items": [], "plans": plans}


def fake_call_gemini(constraints, regional_list, gemini):
    if GEMINI_DELAY_S:
        time.sleep(GEMINI_DELAY_S)
    return fake_gemini_output(random.Random())


# Shared per-request dict; the threadpool copies the context, so the handler thread sees the same dict.
request_timing: ContextVar[dict] = ContextVar("request_timing")
real_verify_jwt = main.verify_jwt


def timed_verify_jwt(jwk_client, authorization):
    # verify_jwt is the first thing /recommend does, so this marks when a thread started on the request
    request_timing.get()["handler_start"] = time.perf_counter()
    return real_verify_jwt(jwk_client, authorization)


main.get_list = lambda *args, **kwargs: CATALOG
main.call_gemini = fake_call_gemini
main.verify_jwt = timed_verify_jwt

app = main.app


@app.middleware("http")
async def time_request(request: Request, call_next):
    """Adds two server-side timings to every response:
    X-Process-Time-Ms  total time inside the app, including waiting for a free worker thread
    X-Work-Time-Ms     time from a thread picking the request up to the response being ready
    """
    timing = {}
    request_timing.set(timing)
    start = time.perf_counter()
    response = await call_next(request)
    end = time.perf_counter()
    response.headers["X-Process-Time-Ms"] = f"{(end - start) * 1000:.3f}"
    if "handler_start" in timing:
        response.headers["X-Work-Time-Ms"] = f"{(end - timing['handler_start']) * 1000:.3f}"
    return response