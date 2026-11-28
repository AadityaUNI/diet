"""Time the data fetches that caching saves, against real Supabase (and optionally Cloudflare KV).

Usage (from backend/):
    BENCH_EMAIL=... BENCH_PASSWORD=... .venv/bin/python -m benchmarks.fetch_latency --runs 200
    ... --kv     # also time the backend's Cloudflare KV read vs its Supabase query (reads KV --kv-runs times)

TanStack part: times the two queries the frontend caches with TanStack Query, made the way the
browser makes them (publishable key, signed in as the test user):
  - food catalog   fetchFoodCatalog() in frontend/src/auth/MealService.tsx (staleTime 1 h)
  - user profile   currUserDetails() in frontend/src/auth/UserService.tsx
A TanStack cache hit makes no request at all, so these timings are what each cache hit saves.

KV part: times get_list()'s two paths in app/services/cfService.py:
  - cache hit      read key r-<region> from Cloudflare KV via the Cloudflare API
  - cache miss     the Supabase query get_list() falls back to
"""

import argparse
import json
import os
import time

from cloudflare import Cloudflare

from benchmarks.common import backend_client, fetch_catalog, print_timings, save_results, signed_in_frontend_client, timing_stats


def time_calls(call, runs: int) -> tuple[list[float], int]:
    """Runs call() once to warm up, then `runs` times. Returns (timings in ms, payload size in bytes)."""
    payload = call()
    timings = []
    for _ in range(runs):
        start = time.perf_counter()
        call()
        timings.append((time.perf_counter() - start) * 1000)
    return timings, len(json.dumps(payload).encode())


def tanstack_queries(runs: int, region: str) -> dict:
    client, _ = signed_in_frontend_client()

    def food_catalog():
        return client.table("FoodItems").select("*").or_(f"region.eq.GLOBAL,region.eq.{region}").execute().data

    def user_profile():
        return client.table("UserProfiles").select("*").single().execute().data

    results = {}
    for name, call in (("food_catalog", food_catalog), ("user_profile", user_profile)):
        timings, size = time_calls(call, runs)
        results[name] = {"payload_bytes": size, **timing_stats(timings)}
    return results


def kv_vs_supabase(runs: int, kv_runs: int, region: str) -> dict:
    cloudflare = Cloudflare(api_token=os.environ["CLOUDFLARE_API_TOKEN"])
    account_id = os.environ["CLOUDFLARE_ACCOUNT_ID"]
    namespace_id = os.environ["CLOUDFLARE_NAMESPACE_ID"]
    key = f"r-{region}"

    def kv_read():
        return json.loads(cloudflare.kv.namespaces.values.get(key, account_id=account_id, namespace_id=namespace_id).read())

    try:
        kv_read()
    except Exception as error:
        raise SystemExit(
            f"KV key {key} isn't there ({type(error).__name__}). It's filled on the next /recommend or /analyze "
            "call and expires after 5 h; make one of those calls, then rerun. (This script never writes to KV.)"
        )

    supabase = backend_client()
    kv_timings, kv_size = time_calls(kv_read, kv_runs)
    db_timings, db_size = time_calls(lambda: fetch_catalog(supabase, region), runs)
    return {
        "kv": {"payload_bytes": kv_size, **timing_stats(kv_timings)},
        "supabase": {"payload_bytes": db_size, **timing_stats(db_timings)},
    }


def percent_change(before: float, after: float) -> float:
    return (after - before) / before * 100


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--runs", type=int, default=200, help="timed Supabase calls per query")
    parser.add_argument("--region", default="AU")
    parser.add_argument("--kv", action="store_true", help="also compare Cloudflare KV against Supabase")
    parser.add_argument("--kv-runs", type=int, default=100, help="timed Cloudflare KV reads")
    args = parser.parse_args()

    results = {"region": args.region, "tanstack": tanstack_queries(args.runs, args.region)}
    print("\n=== Queries TanStack caches (a cache hit skips all of this: 0 ms, no request) ===")
    for name, stats in results["tanstack"].items():
        print_timings(f"{name.replace('_', ' ')} from Supabase, {stats['payload_bytes'] / 1024:.1f} KB", stats)

    if args.kv:
        results["kv_vs_supabase"] = kv = kv_vs_supabase(args.runs, args.kv_runs, args.region)
        print("\n=== Backend food list: Cloudflare KV (cache hit) vs Supabase (cache miss) ===")
        print_timings(f"Cloudflare KV read, {kv['kv']['payload_bytes'] / 1024:.1f} KB", kv["kv"])
        print_timings(f"Supabase query, {kv['supabase']['payload_bytes'] / 1024:.1f} KB", kv["supabase"])
        change = percent_change(kv["supabase"]["p50_ms"], kv["kv"]["p50_ms"])
        direction = "faster" if change < 0 else "SLOWER"
        print(f"  -> typical KV read is {abs(change):.0f}% {direction} than Supabase")
        results["kv_vs_supabase"]["typical_change_pct"] = change

    save_results("fetch_latency", results)


if __name__ == "__main__":
    main()
