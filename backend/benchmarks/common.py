"""Shared helpers for the benchmark scripts: env, Supabase clients, test-user login, stats."""

import json
import os
import statistics
from datetime import datetime, timezone
from pathlib import Path

from dotenv import dotenv_values, load_dotenv
from supabase import Client, create_client

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BACKEND_DIR.parent
RESULTS_DIR = Path(__file__).resolve().parent / "results"

load_dotenv(BACKEND_DIR / "app" / ".env")
FRONTEND_ENV = dotenv_values(REPO_DIR / "frontend" / ".env.local")


def backend_client() -> Client:
    """Supabase client with the backend's secret key, as FastAPI uses it."""
    return create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SECRET_KEY"])


def frontend_client() -> Client:
    """Supabase client with the publishable key, as the browser uses it."""
    return create_client(FRONTEND_ENV["VITE_SUPABASE_URL"], FRONTEND_ENV["VITE_SUPABASE_PUBLISHABLE_KEY"])


def signed_in_frontend_client() -> tuple[Client, str]:
    """Frontend client logged in as the benchmark test user. Returns (client, access_token)."""
    email = os.environ.get("BENCH_EMAIL")
    password = os.environ.get("BENCH_PASSWORD")
    if not email or not password:
        raise SystemExit("Set BENCH_EMAIL and BENCH_PASSWORD to a test account (e.g. the e2e test user).")
    client = frontend_client()
    session = client.auth.sign_in_with_password({"email": email, "password": password}).session
    return client, session.access_token


def fetch_catalog(client: Client, region: str = "AU") -> list[dict]:
    """Same query as get_list() in app/services/cfService.py."""
    return (
        client.table("FoodItems")
        .select("id, name, protein, carbs, fat, calories, fibre")
        .or_(f"region.eq.GLOBAL,region.eq.{region}")
        .execute()
        .data
    )


def percentile(sorted_values: list[float], pct: float) -> float:
    if not sorted_values:
        return float("nan")
    index = min(len(sorted_values) - 1, max(0, round(pct / 100 * len(sorted_values)) - 1))
    return sorted_values[index]


def timing_stats(values_ms: list[float]) -> dict:
    values = sorted(values_ms)
    return {
        "count": len(values),
        "p50_ms": percentile(values, 50),
        "p95_ms": percentile(values, 95),
        "p99_ms": percentile(values, 99),
        "max_ms": values[-1] if values else float("nan"),
        "mean_ms": statistics.fmean(values) if values else float("nan"),
    }


def print_timings(label: str, stats: dict) -> None:
    print(f"  {label} ({stats['count']} samples)")
    print(f"    typical (median, p50) ............. {stats['p50_ms']:9.2f} ms")
    print(f"    95% faster than (p95) ............. {stats['p95_ms']:9.2f} ms")
    print(f"    99% faster than (p99) ............. {stats['p99_ms']:9.2f} ms")
    print(f"    slowest ........................... {stats['max_ms']:9.2f} ms")


def save_results(name: str, data: dict) -> Path:
    RESULTS_DIR.mkdir(exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    path = RESULTS_DIR / f"{name}_{stamp}.json"
    path.write_text(json.dumps(data, indent=2))
    print(f"\nSaved results to {path.relative_to(REPO_DIR)}")
    return path