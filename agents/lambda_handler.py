"""Handler de Lambda del agente: consumidor SQS (solo cola, sin HTTP).

Recibe eventos SQS con `{"transaction_id": ...}`, garantiza el caso si no
existe (W0 defensivo), lo marca `ANALYZING` (W1), corre el grafo multi-agente
y persiste la decisión (W2: `DECIDED`/`PENDING_HUMAN`; `FAILED` ante una
excepción no capturada, con semántica de reemplazo del agregado).

El agente NO expone API HTTP: el backend crea el caso (W0) y encola a SQS;
este handler solo ejecuta la operación pedida por la cola.

Vive en la raíz de `agents/`, FUERA del paquete `src`: carga los secretos
antes de importar `src.*` (cuyo `__init__` requiere `DATABASE_URL`).
"""

import asyncio
import json
import logging

from agent_secrets import load_secrets_into_env  # raíz de agents/, sin imports de src

log = logging.getLogger("lambda_handler")

# Primero los secretos (arma DATABASE_URL y las claves LLM), después `src.*`.
load_secrets_into_env()

from sqlalchemy import select, update  # noqa: E402

from src.config.settings import settings  # noqa: E402
from src.db.models import Case, Transaction  # noqa: E402
from src.db.session import AsyncSessionLocal  # noqa: E402
from src.enums import CaseStatus  # noqa: E402
from src.graph.builder import build_graph  # noqa: E402
from src.graph.context import GraphContext  # noqa: E402
from src.llm.providers import build_embeddings, build_llm  # noqa: E402
from src.schemas.transaction import TransactionRead  # noqa: E402


def _extract_transaction_ids(event: dict) -> list[str]:
    """Extrae los `transaction_id` de un evento SQS, descartando los inválidos."""
    ids: list[str] = []
    for record in event.get("Records", []):
        try:
            body = json.loads(record.get("body", ""))
        except (json.JSONDecodeError, TypeError):
            log.error("Skipping malformed message: %s", record.get("body"))
            continue
        tx_id = body.get("transaction_id")
        if not tx_id:
            log.warning("Skipping message without transaction_id: %s", body)
            continue
        ids.append(tx_id)
    return ids


def _build_context() -> GraphContext:
    """Dependencias de runtime del grafo; sin claves no hay LLM ni embeddings."""
    llm = build_llm() if settings.anthropic_api_key else None
    embeddings = build_embeddings() if settings.gemini_api_key else None
    return GraphContext(
        session_factory=AsyncSessionLocal,
        llm=llm,
        embeddings=embeddings,
        llm_provider=settings.llm_provider,
        threat_intel_offline=settings.threat_intel_offline,
    )


async def _evaluate(tx_id: str) -> None:
    """W0 defensivo + W1 + grafo + W2 para un `transaction_id`."""
    async with AsyncSessionLocal() as session:
        tx_row = await session.scalar(
            select(Transaction).where(Transaction.transaction_id == tx_id)
        )
        if tx_row is None:
            log.error("transaction %s not found; nothing to evaluate", tx_id)
            return

        case_row = await session.scalar(
            select(Case).where(Case.transaction_id == tx_id)
        )
        if case_row is None:
            # W0 defensivo: el backend normalmente ya creó el caso; si no,
            # lo garantizamos apuntando a la transacción existente.
            case_row = Case(transaction_id=tx_id, status=CaseStatus.RECEIVED)
            session.add(case_row)
            await session.commit()
            await session.refresh(case_row)
        case_id = case_row.case_id

        # W1: ANALYZING — distingue "aceptado" de "corriendo".
        await session.execute(
            update(Case)
            .where(Case.case_id == case_id)
            .values(status=CaseStatus.ANALYZING)
        )
        await session.commit()

    transaction = TransactionRead.model_validate(tx_row)
    graph = build_graph()
    try:
        await graph.ainvoke(
            {"case_id": case_id, "transaction": transaction},
            context=_build_context(),
        )
    except Exception as exc:  # noqa: BLE001 - FAILED lo escribe el worker
        log.exception("failed to evaluate %s", tx_id)
        async with AsyncSessionLocal() as session:
            await session.execute(
                update(Case)
                .where(Case.case_id == case_id)
                .values(status=CaseStatus.FAILED)
            )
            await session.commit()
        raise


def _process(tx_id: str) -> None:
    asyncio.run(_evaluate(tx_id))


def handler(event: dict, context=None) -> dict:
    for tx_id in _extract_transaction_ids(event):
        log.info("Processing transaction: %s", tx_id)
        _process(tx_id)
        log.info("Completed transaction: %s", tx_id)
    return {"statusCode": 200}
