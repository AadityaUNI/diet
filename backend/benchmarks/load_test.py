"""Load test POST /recommend with N simultaneous requests against the stubbed app.

Usage (from backend/):
    BENCH_EMAIL=... BENCH_PASSWORD=... .venv/bin/python -m benchmarks.load_test --requests 1000 2000 5000
    ... --gemini-delay 10   # make the fake Gemini take 10 s, like the real one

Starts benchmarks.stub_app under uvicorn in a separate process. First sends requests one at a
time (the uncontended cost of a request), then for each N fires N requests at once and reports
latency percentiles, throughput and errors.
"""

import argparse
import asyncio
import os
import subprocess
import sys
import time

import httpx

from benchmarks.common import BACKEND_DIR, print_timings, save_results, signed_in_frontend_client, timing_stats

REQUEST_BODY = {
    "fitness_goals": "maintain",
    "age": 28,
    "sex": "Female",
    "height": 168,
    "weight": 64,
    "region": "AU",
    "activity_level": "moderately active",
    "health_conditions": ["rheumatoid arthritis"],
    "required_food_items": ["oats"],
    "dietary_restrictions": ["vegetarian"],
    "goal_calories": 2000,
}


def start_server(port: int, gemini_delay: float, backlog: int) -> subprocess.Popen:
    env = {**os.environ, "BENCH_GEMINI_DELAY_S": str(gemini_delay)}
    command = [
        sys.executable, "-m", "uvicorn", "benchmarks.stub_app:app",
        "--port", str(port), "--log-level", "warning", "--no-access-log", "--backlog", str(backlog),
    ]
    # app.main prints per request; discard stdout so it doesn't flood the terminal
    return subprocess.Popen(command, cwd=BACKEND_DIR, env=env, stdout=subprocess.DEVNULL)


def wait_until_up(base_url: str, server: subprocess.Popen, timeout_s: float = 60) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        if server.poll() is not None:
            raise SystemExit("Server exited during startup; see its error output above.")
        try:
            if httpx.get(f"{base_url}/docs", timeout=2).status_code == 200:
                return
        except httpx.HTTPError:
            pass
        time.sleep(0.5)
    raise SystemExit("Server did not start in time.")


async def one_request(client: httpx.AsyncClient, token: str) -> dict:
    start = time.perf_counter()
    try:
        response = await client.post("/recommend", json=REQUEST_BODY, headers={"Authorization": f"Bearer {token}"})
    except httpx.HTTPError as error:
        return {"ok": False, "error": type(error).__name__, "latency_ms": (time.perf_counter() - start) * 1000}
    latency_ms = (time.perf_counter() - start) * 1000
    result = {
        "ok": response.status_code == 200 and len(response.json().get("plans", [])) == 3,
        "status": response.status_code,
        "latency_ms": latency_ms,
        "process_ms": float(response.headers.get("X-Process-Time-Ms", "nan")),
        "work_ms": float(response.headers.get("X-Work-Time-Ms", "nan")),
    }
    if not result["ok"]:
        result["error"] = f"HTTP {response.status_code}"
    return result


async def run_burst(base_url: str, token: str, count: int, timeout_s: float) -> dict:
    limits = httpx.Limits(max_connections=count, max_keepalive_connections=count)
    async with httpx.AsyncClient(base_url=base_url, limits=limits, timeout=timeout_s) as client:
        start = time.perf_counter()
        results = await asyncio.gather(*(one_request(client, token) for _ in range(count)))
        wall_s = time.perf_counter() - start

    ok = [r for r in results if r["ok"]]
    errors: dict[str, int] = {}
    for r in results:
        if not r["ok"]:
            errors[r["error"]] = errors.get(r["error"], 0) + 1
    return {
        "requests": count,
        "succeeded": len(ok),
        "errors": errors,
        "wall_time_s": wall_s,
        "throughput_rps": len(ok) / wall_s if wall_s else 0,
        "end_to_end": timing_stats([r["latency_ms"] for r in ok]),
        "server_total": timing_stats([r["process_ms"] for r in ok]),
        "server_work": timing_stats([r["work_ms"] for r in ok if r["work_ms"] == r["work_ms"]]),
    }


async def run_sequential(base_url: str, token: str, count: int, timeout_s: float) -> dict:
    """One request at a time: the cost of a single request with no contention."""
    async with httpx.AsyncClient(base_url=base_url, timeout=timeout_s) as client:
        results = [await one_request(client, token) for _ in range(count)]
    ok = [r for r in results if r["ok"]]
    return {
        "requests": count,
        "succeeded": len(ok),
        "server_work": timing_stats([r["work_ms"] for r in ok]),
        "end_to_end": timing_stats([r["latency_ms"] for r in ok]),
    }


def print_sequential(result: dict) -> None:
    print(f"\n=== Baseline: {result['requests']} requests, one at a time ===")
    print(f"  succeeded: {result['succeeded']}   errors: {result['requests'] - result['succeeded']}")
    print_timings("Server work per request (no contention)", result["server_work"])
    print_timings("End-to-end incl. local network", result["end_to_end"])


def print_burst(result: dict) -> None:
    error_count = result["requests"] - result["succeeded"]
    print(f"\n=== {result['requests']} requests sent at once ===")
    print(f"  succeeded: {result['succeeded']}   errors: {error_count} {result['errors'] or ''}")
    print(f"  all done in {result['wall_time_s']:.2f} s  ->  {result['throughput_rps']:.1f} requests/second")
    if not result["succeeded"]:
        return
    print_timings("Server work per request (thread picks it up -> response ready)", result["server_work"])
    print_timings("Time inside the server incl. waiting for a free thread", result["server_total"])
    print_timings("End-to-end as the client sees it (incl. queueing)", result["end_to_end"])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--requests", type=int, nargs="+", default=[1000], help="burst sizes to run, e.g. 1000 2000 5000")
    parser.add_argument("--gemini-delay", type=float, default=0.0, help="seconds the fake Gemini call takes")
    parser.add_argument("--sequential", type=int, default=200, help="baseline requests sent one at a time (0 to skip)")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--backlog", type=int, default=2048, help="uvicorn listen backlog (its default is 2048)")
    parser.add_argument("--timeout", type=float, default=900.0, help="per-request client timeout in seconds")
    args = parser.parse_args()

    _, token = signed_in_frontend_client()
    base_url = f"http://127.0.0.1:{args.port}"
    server = start_server(args.port, args.gemini_delay, args.backlog)
    try:
        wait_until_up(base_url, server)
        print(f"Stubbed server up (fake Gemini delay: {args.gemini_delay} s). Warming up...")
        asyncio.run(run_burst(base_url, token, 20, args.timeout))

        baseline = None
        if args.sequential:
            baseline = asyncio.run(run_sequential(base_url, token, args.sequential, args.timeout))
            print_sequential(baseline)

        results = []
        for count in args.requests:
            result = asyncio.run(run_burst(base_url, token, count, args.timeout))
            print_burst(result)
            results.append(result)
    finally:
        server.terminate()
        server.wait(timeout=10)

    save_results("load_test", {"gemini_delay_s": args.gemini_delay, "baseline": baseline, "bursts": results})


if __name__ == "__main__":
    main()