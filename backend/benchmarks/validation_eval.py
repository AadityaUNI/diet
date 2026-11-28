"""Score the AI-output validation pipeline on a labelled dataset of good and bad Gemini-style responses.

Usage (from backend/):
    .venv/bin/python -m benchmarks.validation_eval              # score the saved dataset
    .venv/bin/python -m benchmarks.validation_eval --generate   # rebuild the dataset first (--n 500 --seed 42)

Every response goes through exactly what /recommend runs on Gemini's text:
    cleaned_json -> GeminiOutput.model_validate -> hydrate_plans
A response counts as REJECTED if any step raises, or if hydrate_plans drops a plan (how unknown
food ids are handled). Good responses that pass are also checked for being left intact: every
meal's and plan's macros are recomputed independently from the catalog and compared.

"Bad" is the positive class: recall = share of bad responses rejected, precision = share of
rejections that were really bad.
"""

import argparse
import json
import random
from collections import Counter, defaultdict
from pathlib import Path

from app.models.outputModels import GeminiOutput
from app.utils.jsonUtils import cleaned_json
from app.utils.verifyMacros import hydrate_plans
from benchmarks.common import backend_client, fetch_catalog, save_results

DATA_DIR = Path(__file__).resolve().parent / "data"
DATASET_PATH = DATA_DIR / "ai_responses.jsonl"
CATALOG_PATH = DATA_DIR / "catalog_snapshot.json"
MACROS = ("calories", "protein", "carbs", "fat", "fibre")
MEAL_NAMES = ["Breakfast", "Morning snack", "Lunch", "Afternoon snack", "Dinner", "Supper"]


# ---------- dataset generation ----------

def good_plan_output(rng: random.Random, food_ids: list[int]) -> dict:
    plans = []
    for plan_number in range(1, rng.randint(1, 3) + 1):
        meals = []
        for meal_name in MEAL_NAMES[: rng.randint(3, 6)]:
            ingredients = []
            for food_id in rng.sample(food_ids, rng.randint(2, 6)):
                amount = rng.randint(30, 400) if rng.random() < 0.6 else round(rng.uniform(30, 400), 1)
                ingredients.append({"id": food_id, "amount": amount})
            meals.append({"name": meal_name, "ingredients": ingredients})
        plans.append({"name": f"Plan {plan_number} - Balanced", "meals": meals})
    skipped = rng.choice([[], [], ["chai"], ["kombucha", "tempeh"]])
    return {"skipped_items": skipped, "plans": plans}


# Formatting quirks seen in real LLM JSON output; all harmless, so a good response must still pass.
WRAPPERS = {
    "plain": lambda text: text,
    "json_code_fence": lambda text: f"```json\n{text}\n```",
    "bare_code_fence": lambda text: f"```\n{text}\n```",
    "surrounding_whitespace": lambda text: f"\n\n  {text}  \n",
}


def render(rng: random.Random, output: dict, wrappers: list[str] = list(WRAPPERS)) -> tuple[str, str]:
    text = json.dumps(output, indent=rng.choice([None, 2]))
    wrapper = rng.choice(wrappers)
    return WRAPPERS[wrapper](text), wrapper


# Bad responses skip the bare fence: cleaned_json can't parse it, so a fenced bad response would be
# rejected for its fence rather than its fault, overstating recall.
BAD_WRAPPERS = [name for name in WRAPPERS if name != "bare_code_fence"]


def pick_meal(rng, output):
    plan = rng.choice(output["plans"])
    return plan, rng.choice(plan["meals"])


def pick_ingredient(rng, output):
    _, meal = pick_meal(rng, output)
    return meal, rng.choice(meal["ingredients"])


def fault_truncated_json(rng, output, food_ids):
    text = json.dumps(output)
    return text[: int(len(text) * rng.uniform(0.3, 0.9))]


def fault_plain_text(rng, output, food_ids):
    return rng.choice([
        "I'm sorry, but I can't create a meal plan that satisfies all of these constraints.",
        "Here is a balanced plan: oats with berries for breakfast, a lentil salad for lunch and grilled fish for dinner.",
        "Plan 1 - High Protein\nBreakfast: eggs and toast\nLunch: chicken and rice\nDinner: salmon and greens",
    ])


def fault_missing_plans_key(rng, output, food_ids):
    output.pop("plans")
    return output


def fault_missing_meals_key(rng, output, food_ids):
    rng.choice(output["plans"]).pop("meals")
    return output


def fault_missing_ingredients_key(rng, output, food_ids):
    pick_meal(rng, output)[1].pop("ingredients")
    return output


def fault_amount_not_number(rng, output, food_ids):
    pick_ingredient(rng, output)[1]["amount"] = rng.choice(["two cups", "a handful", "1 medium", "to taste"])
    return output


def fault_id_not_number(rng, output, food_ids):
    pick_ingredient(rng, output)[1]["id"] = rng.choice(["chicken breast", "abc", "oats", "id_42"])
    return output


def fault_id_fractional(rng, output, food_ids):
    ingredient = pick_ingredient(rng, output)[1]
    ingredient["id"] = ingredient["id"] + 0.5
    return output


def fault_empty_meals_list(rng, output, food_ids):
    rng.choice(output["plans"])["meals"] = []
    return output


def fault_unknown_food_id(rng, output, food_ids):
    known = set(food_ids)
    candidate = rng.randint(1, max(food_ids) + 5000)
    while candidate in known:
        candidate = rng.randint(1, max(food_ids) + 5000)
    pick_ingredient(rng, output)[1]["id"] = candidate
    return output


def fault_zero_or_negative_amount(rng, output, food_ids):
    pick_ingredient(rng, output)[1]["amount"] = rng.choice([0, -50, -120.5, -1])
    return output


def fault_absurd_amount(rng, output, food_ids):
    pick_ingredient(rng, output)[1]["amount"] = rng.randint(3000, 10000)
    return output


def fault_meal_without_ingredients(rng, output, food_ids):
    pick_meal(rng, output)[1]["ingredients"] = []
    return output


def fault_empty_meal_name(rng, output, food_ids):
    pick_meal(rng, output)[1]["name"] = ""
    return output


def fault_duplicate_food_in_meal(rng, output, food_ids):
    meal = pick_meal(rng, output)[1]
    meal["ingredients"].append(dict(rng.choice(meal["ingredients"])))
    return output


def fault_no_plans(rng, output, food_ids):
    output["plans"] = []
    return output


# fault name -> (group, function). Faults returning a str are already raw text; dicts get rendered.
FAULTS = {
    "truncated_json": ("structural", fault_truncated_json),
    "plain_text_instead_of_json": ("structural", fault_plain_text),
    "missing_plans_key": ("structural", fault_missing_plans_key),
    "missing_meals_key": ("structural", fault_missing_meals_key),
    "missing_ingredients_key": ("structural", fault_missing_ingredients_key),
    "amount_not_a_number": ("structural", fault_amount_not_number),
    "food_id_not_a_number": ("structural", fault_id_not_number),
    "food_id_fractional": ("structural", fault_id_fractional),
    "plan_with_no_meals": ("structural", fault_empty_meals_list),
    "unknown_food_id": ("hallucination", fault_unknown_food_id),
    "zero_or_negative_amount": ("hallucination", fault_zero_or_negative_amount),
    "absurd_amount": ("plausible_but_wrong", fault_absurd_amount),
    "meal_with_no_ingredients": ("plausible_but_wrong", fault_meal_without_ingredients),
    "empty_meal_name": ("plausible_but_wrong", fault_empty_meal_name),
    "duplicate_food_in_meal": ("plausible_but_wrong", fault_duplicate_food_in_meal),
    "no_plans_returned": ("plausible_but_wrong", fault_no_plans),
}


def generate_dataset(n: int, seed: int, catalog: list[dict]) -> list[dict]:
    rng = random.Random(seed)
    food_ids = [food["id"] for food in catalog]
    samples = []
    for index in range(n):
        output = good_plan_output(rng, food_ids)
        if rng.random() < 0.5:
            raw, wrapper = render(rng, output)
            samples.append({"id": index, "label": "good", "kind": wrapper, "raw": raw, "source": output})
            continue
        fault = rng.choice(list(FAULTS))
        mutated = FAULTS[fault][1](rng, output, food_ids)
        raw = mutated if isinstance(mutated, str) else render(rng, mutated, BAD_WRAPPERS)[0]
        samples.append({"id": index, "label": "bad", "kind": fault, "group": FAULTS[fault][0], "raw": raw})
    return samples


# ---------- evaluation ----------

def run_pipeline(raw: str, catalog: list[dict]) -> tuple[bool, str | None, list[dict] | None]:
    """Returns (accepted, rejection_reason, hydrated_plans) using the same steps as /recommend."""
    try:
        output = GeminiOutput.model_validate(cleaned_json(raw))
        plans = hydrate_plans(output, catalog)
    except Exception as error:
        return False, type(error).__name__, None
    if len(plans) < len(output.plans):
        return False, "plan dropped by hydrate_plans", None
    return True, None, plans


def intact_problems(source: dict, plans: list[dict], catalog_by_id: dict[int, dict]) -> list[str]:
    """Independently recompute macros for a good response and compare with the pipeline's output."""
    problems = []
    if len(plans) != len(source["plans"]):
        return [f"plan count {len(plans)} != {len(source['plans'])}"]
    for plan_src, plan_out in zip(source["plans"], plans):
        if len(plan_out["meals"]) != len(plan_src["meals"]):
            problems.append(f"{plan_src['name']}: meal count changed")
            continue
        plan_totals = dict.fromkeys(MACROS, 0.0)
        for meal_src, meal_out in zip(plan_src["meals"], plan_out["meals"]):
            got = [(int(i["id"]), float(i["amount"])) for i in meal_out["ingredients"]]
            want = [(int(i["id"]), float(i["amount"])) for i in meal_src["ingredients"]]
            if got != want:
                problems.append(f"{meal_src['name']}: ingredients changed")
            for macro in MACROS:
                expected = sum(float(catalog_by_id[i]["fibre" if macro == "fibre" else macro] or 0) * a / 100 for i, a in want)
                plan_totals[macro] += expected
                key = "total_fats" if macro == "fat" else f"total_{macro}"
                if abs(meal_out[key] - expected) > 0.01:
                    problems.append(f"{meal_src['name']}: {macro} {meal_out[key]} != {expected:.2f}")
        for macro in MACROS:
            key = "total_fats" if macro == "fat" else f"total_{macro}"
            if abs(plan_out[key] - plan_totals[macro]) > 0.05:
                problems.append(f"{plan_src['name']}: plan {macro} {plan_out[key]} != {plan_totals[macro]:.2f}")
    return problems


def evaluate(samples: list[dict], catalog: list[dict]) -> dict:
    catalog_by_id = {int(food["id"]): food for food in catalog}
    counts = Counter()
    per_kind = defaultdict(lambda: Counter())
    altered_examples = []
    rejected_good_examples = []

    for sample in samples:
        accepted, reason, plans = run_pipeline(sample["raw"], catalog)
        kind = per_kind[(sample["label"], sample["kind"])]
        kind["total"] += 1
        if sample["label"] == "bad":
            counts["true_positive" if not accepted else "false_negative"] += 1
            kind["rejected" if not accepted else "missed"] += 1
            continue
        if not accepted:
            counts["false_positive"] += 1
            kind["wrongly_rejected"] += 1
            rejected_good_examples.append({"id": sample["id"], "kind": sample["kind"], "reason": reason})
            continue
        problems = intact_problems(sample["source"], plans, catalog_by_id)
        if problems:
            counts["good_altered"] += 1
            kind["altered"] += 1
            altered_examples.append({"id": sample["id"], "problems": problems[:3]})
        else:
            counts["true_negative"] += 1
            kind["passed_intact"] += 1

    tp, fn, fp = counts["true_positive"], counts["false_negative"], counts["false_positive"]
    tn, altered = counts["true_negative"], counts["good_altered"]
    total_bad, total_good = tp + fn, fp + tn + altered
    return {
        "samples": len(samples),
        "bad": total_bad,
        "good": total_good,
        "confusion": {"bad_rejected": tp, "bad_accepted": fn, "good_rejected": fp, "good_passed_intact": tn, "good_passed_but_altered": altered},
        "accuracy": (tp + tn) / len(samples),
        "recall": tp / total_bad if total_bad else float("nan"),
        "precision": tp / (tp + fp) if tp + fp else float("nan"),
        "good_pass_rate": tn / total_good if total_good else float("nan"),
        "per_kind": {f"{label}:{kind}": dict(c) for (label, kind), c in sorted(per_kind.items())},
        "wrongly_rejected_good_examples": rejected_good_examples[:10],
        "altered_good_examples": altered_examples[:10],
    }


def print_report(report: dict) -> None:
    c = report["confusion"]
    print(f"\n=== Validation pipeline on {report['samples']} labelled AI responses "
          f"({report['bad']} bad, {report['good']} good) ===")
    print(f"  accuracy (all classified correctly) ......... {report['accuracy']:7.1%}")
    print(f"  recall (bad responses caught) ................ {report['recall']:7.1%}  ({c['bad_rejected']}/{report['bad']})")
    print(f"  precision (rejections that were really bad) .. {report['precision']:7.1%}")
    print(f"  good responses passed untouched .............. {report['good_pass_rate']:7.1%}  ({c['good_passed_intact']}/{report['good']})")
    print(f"  good responses passed but altered ............ {c['good_passed_but_altered']}")

    print("\n  Bad responses, by fault type:")
    for key, stats in report["per_kind"].items():
        label, kind = key.split(":", 1)
        if label == "bad":
            caught = stats.get("rejected", 0)
            flag = "" if caught == stats["total"] else "   <-- slips through"
            print(f"    {kind:30s} caught {caught:3d}/{stats['total']:<3d}{flag}")

    print("\n  Good responses, by formatting:")
    for key, stats in report["per_kind"].items():
        label, kind = key.split(":", 1)
        if label == "good":
            ok = stats.get("passed_intact", 0)
            flag = "" if ok == stats["total"] else "   <-- valid output rejected/altered"
            print(f"    {kind:30s} passed {ok:3d}/{stats['total']:<3d}{flag}")

    for example in report["wrongly_rejected_good_examples"][:3]:
        print(f"  e.g. good sample {example['id']} ({example['kind']}) rejected: {example['reason']}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--generate", action="store_true", help="rebuild the dataset and catalog snapshot")
    parser.add_argument("--n", type=int, default=500)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    if args.generate or not DATASET_PATH.exists():
        DATA_DIR.mkdir(exist_ok=True)
        catalog = fetch_catalog(backend_client(), "AU")
        CATALOG_PATH.write_text(json.dumps(catalog))
        samples = generate_dataset(args.n, args.seed, catalog)
        DATASET_PATH.write_text("".join(json.dumps(sample) + "\n" for sample in samples))
        print(f"Generated {len(samples)} samples (seed {args.seed}) from a {len(catalog)}-item catalog snapshot.")
    catalog = json.loads(CATALOG_PATH.read_text())
    samples = [json.loads(line) for line in DATASET_PATH.read_text().splitlines()]

    report = evaluate(samples, catalog)
    print_report(report)
    save_results("validation_eval", report)


if __name__ == "__main__":
    main()
