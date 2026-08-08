"""Tests del handler de Lambda del agente (consumidor SQS).

Las pruebas de `_extract_transaction_ids` son puras. Las de `_evaluate` usan
la base local (`compose.yml`) con el esquema migrado y siembran sus propios
datos, como los smoke tests del motor.
"""

import json
from datetime import UTC, datetime
from decimal import Decimal

import pytest
from sqlalchemy import delete, func, select

import lambda_handler
from src.db.models import Case, Decision, Signal, Transaction
from src.db.session import AsyncSessionLocal
from src.enums import CaseStatus, Channel

# --- Seeds ---


async def _limpiar(tx_id: str) -> None:
    async with AsyncSessionLocal() as session:
        async with session.begin():
            case = await session.scalar(
                select(Case).where(Case.transaction_id == tx_id)
            )
            if case is not None:
                await session.execute(
                    delete(Case).where(Case.case_id == case.case_id)
                )
            await session.execute(
                delete(Transaction).where(Transaction.transaction_id == tx_id)
            )


async def _sembrar_transaccion(tx_id: str) -> None:
    async with AsyncSessionLocal() as session:
        async with session.begin():
            session.add(
                Transaction(
                    transaction_id=tx_id,
                    customer_id="CU-HANDLER",
                    amount=Decimal("9500.00"),
                    currency="PEN",
                    country="PE",
                    channel=Channel.MOBILE,
                    device_id="D-HANDLER",
                    timestamp=datetime(2025, 12, 17, 23, 45, tzinfo=UTC),
                    merchant_id="M-HANDLER",
                )
            )


async def _sembrar_caso(tx_id: str, status: CaseStatus = CaseStatus.RECEIVED) -> None:
    await _limpiar(tx_id)
    await _sembrar_transaccion(tx_id)
    async with AsyncSessionLocal() as session:
        async with session.begin():
            case = Case(transaction_id=tx_id, status=status)
            session.add(case)


async def _caso(tx_id: str) -> Case:
    async with AsyncSessionLocal() as session:
        return (
            await session.execute(
                select(Case).where(Case.transaction_id == tx_id)
            )
        ).scalar_one()


# --- Extracción de mensajes (pura) ---


def _evento(*bodies) -> dict:
    return {
        "Records": [
            {"body": b if isinstance(b, str) else json.dumps(b)} for b in bodies
        ]
    }


def test_extrae_transaction_ids_validos():
    ids = lambda_handler._extract_transaction_ids(
        _evento({"transaction_id": "T-1"}, {"transaction_id": "T-2"})
    )
    assert ids == ["T-1", "T-2"]


def test_descarta_mensaje_malformado_y_sin_id():
    ids = lambda_handler._extract_transaction_ids(
        _evento("no-json", {"otro": "campo"})
    )
    assert ids == []


# --- Evaluación contra la base (requiere Postgres + migraciones) ---


@pytest.mark.asyncio
async def test_caso_nuevo_w0_defensivo():
    tx_id = "T-HANDLER-NEW"
    await _limpiar(tx_id)
    await _sembrar_transaccion(tx_id)

    await lambda_handler._evaluate(tx_id)

    case = await _caso(tx_id)
    assert case.status in (CaseStatus.DECIDED, CaseStatus.PENDING_HUMAN)
    async with AsyncSessionLocal() as session:
        decision = (
            await session.execute(
                select(Decision).where(Decision.case_id == case.case_id)
            )
        ).scalar_one()
    assert decision.decision is not None
    await _limpiar(tx_id)


@pytest.mark.asyncio
async def test_re_evaluacion_no_duplica():
    tx_id = "T-HANDLER-RE"
    await _sembrar_caso(tx_id)

    await lambda_handler._evaluate(tx_id)
    await lambda_handler._evaluate(tx_id)

    case = await _caso(tx_id)
    async with AsyncSessionLocal() as session:
        decisions = (
            await session.execute(
                select(func.count())
                .select_from(Decision)
                .where(Decision.case_id == case.case_id)
            )
        ).scalar()
        signals = (
            await session.execute(
                select(func.count())
                .select_from(Signal)
                .where(Signal.case_id == case.case_id)
            )
        ).scalar()
    assert (decisions, signals) == (1, 1), (decisions, signals)
    await _limpiar(tx_id)


@pytest.mark.asyncio
async def test_excepcion_no_capturada_marca_failed(monkeypatch):
    tx_id = "T-HANDLER-FAIL"
    await _sembrar_caso(tx_id)

    class _Explota:
        async def ainvoke(self, *args, **kwargs):
            raise RuntimeError("boom")

    monkeypatch.setattr(lambda_handler, "build_graph", lambda: _Explota())

    with pytest.raises(RuntimeError):
        await lambda_handler._evaluate(tx_id)

    case = await _caso(tx_id)
    assert case.status is CaseStatus.FAILED
    await _limpiar(tx_id)
