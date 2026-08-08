"""Benchmark reproducible de modelos OpenCode Go con reasoning high.

Ejemplo:
    uv run python scripts/benchmark_models.py --sample-size 20 --seed 42

El benchmark usa exactamente la misma muestra y el mismo grafo para cada
modelo. Cada modelo genera un run separado en MLflow y un resumen JSON local.
Los modelos se eligieron del catálogo OpenCode Go evitando variantes `max` y
priorizando proveedores/modelos orientados a razonamiento:

    qwen3.6-plus, qwen3.7-plus, deepseek-v4-pro, kimi-k3 y glm-5.2

La selección inicial es una hipótesis de candidatos, no el resultado final. El
ganador debe definirse con las métricas registradas por este script.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import time
from pathlib import Path

from src.enums import DecisionType
from src.llm.mlflow_tracking import mlflow_run
from scripts.evaluate import DECISIONES, POLITICAS, correr_modo, muestrear
import pandas as pd


DATA_DIR = Path(__file__).resolve().parents[1] / "data"
DEFAULT_MODELS = [
    "qwen3.6-plus",
    "qwen3.7-plus",
    "deepseek-v4-pro",
    "kimi-k3",
    "glm-5.2",
]


def _prf(tp: int, fp: int, fn: int) -> tuple[float, float, float]:
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return precision, recall, f1


def decision_metrics(results) -> dict:
    """Métricas multicategoría correctas con matriz de confusión implícita."""
    labels = [DecisionType(value) for value in DECISIONES]
    matrix = {expected.value: {predicted.value: 0 for predicted in labels} for expected in labels}
    for result in results:
        matrix[result.esperado.value][result.emitido.value] += 1

    per_class = {}
    f1_values = []
    for label in labels:
        tp = matrix[label.value][label.value]
        fp = sum(row[label.value] for name, row in matrix.items() if name != label.value)
        fn = sum(value for name, value in matrix[label.value].items() if name != label.value)
        precision, recall, f1 = _prf(tp, fp, fn)
        per_class[label.value] = {"precision": precision, "recall": recall, "f1": f1}
        f1_values.append(f1)

    accuracy = sum(
        matrix[label.value][label.value] for label in labels
    ) / len(results) if results else 0.0
    return {
        "accuracy": accuracy,
        "macro_f1": sum(f1_values) / len(f1_values),
        "per_class": per_class,
        "confusion_matrix": matrix,
    }


def policy_metrics(results) -> dict:
    per_policy = {}
    f1_values = []
    for policy in POLITICAS:
        tp = fp = fn = 0
        for result in results:
            expected = policy in result.politicas_esperadas
            detected = policy in result.politicas_detectadas
            if expected and detected:
                tp += 1
            elif expected:
                fn += 1
            elif detected:
                fp += 1
        precision, recall, f1 = _prf(tp, fp, fn)
        per_policy[policy] = {"precision": precision, "recall": recall, "f1": f1}
        f1_values.append(f1)
    return {"macro_f1": sum(f1_values) / len(f1_values), "per_policy": per_policy}


def retrieval_metrics(results, k: int = 5) -> dict:
    """Precision/recall@k, hit-rate, MRR y nDCG sobre políticas esperadas."""
    queries = [result for result in results if result.politicas_esperadas]
    if not queries:
        return {"queries": 0, "precision_at_k": 0.0, "recall_at_k": 0.0, "hit_rate_at_k": 0.0, "mrr": 0.0, "ndcg_at_k": 0.0}

    precisions = []
    recalls = []
    hits = []
    reciprocal_ranks = []
    ndcgs = []
    for result in queries:
        expected = result.politicas_esperadas
        ranked = result.retrieval_ranked[:k]
        relevant = [policy for policy in ranked if policy in expected]
        precisions.append(len(relevant) / len(ranked) if ranked else 0.0)
        recalls.append(len(set(relevant)) / len(expected))
        hits.append(1.0 if relevant else 0.0)
        reciprocal_ranks.append(1.0 / (ranked.index(relevant[0]) + 1) if relevant else 0.0)
        dcg = sum(1.0 / __import__("math").log2(index + 2) for index, policy in enumerate(ranked) if policy in expected)
        ideal = sum(1.0 / __import__("math").log2(index + 2) for index in range(min(len(expected), k)))
        ndcgs.append(dcg / ideal if ideal else 0.0)

    return {
        "queries": len(queries),
        "precision_at_k": sum(precisions) / len(precisions),
        "recall_at_k": sum(recalls) / len(recalls),
        "hit_rate_at_k": sum(hits) / len(hits),
        "mrr": sum(reciprocal_ranks) / len(reciprocal_ranks),
        "ndcg_at_k": sum(ndcgs) / len(ndcgs),
    }


async def run_model(model: str, ground_truth, transactions, sample, seed: int, sample_size: int) -> dict:
    started = time.perf_counter()
    results = await correr_modo(
        ground_truth,
        transactions,
        sample,
        "llm",
        seed,
        model_name=model,
        provider="openai-compatible",
        reasoning_effort="high",
        temperature=1.0,
    )
    elapsed = time.perf_counter() - started
    decisions = decision_metrics(results)
    policies = policy_metrics(results)
    retrieval = retrieval_metrics(results)
    degraded_rate = sum(1 for result in results if result.degradado) / len(results)
    execution_failed_rate = sum(1 for result in results if result.execution_failed) / len(results)
    hitl_rate = sum(1 for result in results if result.emitido == DecisionType.ESCALATE_TO_HUMAN) / len(results)

    summary = {
        "model": model,
        "provider": "opencode-go",
        "reasoning_effort": "high",
        "sample_size": sample_size,
        "seed": seed,
        "elapsed_seconds": elapsed,
        "latency_mean_seconds": elapsed / len(results) if results else 0.0,
        "degraded_rate": degraded_rate,
        "execution_failed_rate": execution_failed_rate,
        "hitl_rate": hitl_rate,
        "decisions": decisions,
        "policies": policies,
        "retrieval": retrieval,
    }

    with mlflow_run(
        f"opencode_{model}_high_seed_{seed}",
        params={
            "model_name": model,
            "provider": "opencode-go",
            "reasoning_effort": "high",
            "temperature": 1.0,
            "sample_size": sample_size,
            "seed": seed,
            "retrieval_k": 5,
            "scoring_version": "2026.1",
        },
    ) as run:
        if run is not None:
            run.log_param("metrics_version", "benchmark-v1")
            for name, value in {
                "accuracy": decisions["accuracy"],
                "macro_f1_decision": decisions["macro_f1"],
                "macro_f1_policy": policies["macro_f1"],
                "precision_at_5": retrieval["precision_at_k"],
                "recall_at_5": retrieval["recall_at_k"],
                "hit_rate_at_5": retrieval["hit_rate_at_k"],
                "mrr": retrieval["mrr"],
                "ndcg_at_5": retrieval["ndcg_at_k"],
                "degraded_rate": degraded_rate,
                "execution_failed_rate": execution_failed_rate,
                "hitl_rate": hitl_rate,
                "elapsed_seconds": elapsed,
                "latency_mean_seconds": summary["latency_mean_seconds"],
            }.items():
                run.log_metric(name, value)

    return summary


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sample-size", type=int, default=20)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--out", default="evaluation_results/opencode_model_benchmark.json")
    parser.add_argument("--models", nargs="+", default=DEFAULT_MODELS)
    args = parser.parse_args()

    ground_truth = pd.read_csv(DATA_DIR / "ground_truth.csv", dtype=str, keep_default_na=False)
    transactions = pd.read_csv(DATA_DIR / "transactions.csv", dtype=str, keep_default_na=False)
    sample = muestrear(ground_truth, transactions, args.sample_size, args.seed)
    summaries = []
    for index, model in enumerate(args.models, 1):
        print(f"[{index}/{len(args.models)}] {model} reasoning_effort=high")
        summaries.append(await run_model(model, ground_truth, transactions, sample, args.seed, len(sample)))

    output = Path(args.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"sample": len(sample), "seed": args.seed, "runs": summaries}, indent=2), encoding="utf-8")
    print(f"Benchmark terminado. Reporte: {output}")


if __name__ == "__main__":
    asyncio.run(main())
