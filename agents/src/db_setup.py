import os
import json
import logging
from datetime import datetime, date

from dotenv import load_dotenv
import pandas as pd
from sqlalchemy import (
    create_engine, text, Column, Integer, String, Float, Text,
    Date, DateTime, JSON, ForeignKey
)
from sqlalchemy.orm import declarative_base, Session
from pgvector.sqlalchemy import Vector

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
log = logging.getLogger("db_setup")

DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = os.getenv("DB_NAME", "iagmlops")
DB_USER = os.getenv("DB_USER", "iagmlops")
DB_PASSWORD = os.getenv("DB_PASSWORD", "Blitz2026$")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "gemini-embedding-2")
EMBEDDING_DIM = int(os.getenv("EMBEDDING_DIM", "768"))

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "..", "data")

DATABASE_URL = f"postgresql+psycopg2://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"

Base = declarative_base()


class CustomerBehavior(Base):
    __tablename__ = "customer_behavior"
    customer_id = Column(String, primary_key=True)
    usual_amount_avg = Column(Float)
    usual_hours = Column(String)
    usual_countries = Column(String)
    usual_devices = Column(String)
    usual_channel = Column(String)
    account_creation_date = Column(Date)
    last_profile_update = Column(DateTime)
    issuer_bank = Column(String)
    daily_limit = Column(Float)


class Transaction(Base):
    __tablename__ = "transactions"
    id = Column(Integer, primary_key=True, autoincrement=True)
    transaction_id = Column(String, unique=True, nullable=False)
    customer_id = Column(String, ForeignKey("customer_behavior.customer_id"))
    amount = Column(Float)
    currency = Column(String)
    country = Column(String)
    channel = Column(String)
    device_id = Column(String)
    timestamp = Column(DateTime)
    merchant_id = Column(String)
    issuer_bank = Column(String)
    status = Column(String, default="PENDING")
    created_at = Column(DateTime, default=datetime.utcnow)


class FraudPolicy(Base):
    __tablename__ = "fraud_policies"
    id = Column(Integer, primary_key=True, autoincrement=True)
    policy_id = Column(String, unique=True, nullable=False)
    rule = Column(Text)
    version = Column(String)
    embedding = Column(Vector(EMBEDDING_DIM))
    created_at = Column(DateTime, default=datetime.utcnow)


class AgentEvaluation(Base):
    __tablename__ = "agent_evaluations"
    id = Column(Integer, primary_key=True, autoincrement=True)
    transaction_id = Column(String, ForeignKey("transactions.transaction_id"))
    policy_agent_vote = Column(JSON)
    behavioral_agent_vote = Column(JSON)
    velocity_agent_vote = Column(JSON)
    risk_advocate_vote = Column(JSON)
    cx_advocate_vote = Column(JSON)
    arbiter_decision = Column(JSON)
    final_status = Column(String)
    confidence = Column(Float)
    reason = Column(Text)
    evaluated_at = Column(DateTime, default=datetime.utcnow)


class BackofficeAudit(Base):
    __tablename__ = "backoffice_audit"
    id = Column(Integer, primary_key=True, autoincrement=True)
    transaction_id = Column(String)
    action = Column(String)
    performed_by = Column(String)
    details = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)


def get_engine():
    log.info("Connecting to PostgreSQL: %s:%s/%s", DB_HOST, DB_PORT, DB_NAME)
    engine = create_engine(DATABASE_URL, pool_pre_ping=True)
    with engine.connect() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
        conn.commit()
    log.info("pgvector extension enabled")
    return engine


def create_tables(engine):
    Base.metadata.create_all(engine)
    log.info("All tables created (if not existed)")


def seed_customer_behavior(session: Session):
    path = os.path.join(DATA_DIR, "customer_behavior.csv")
    if not os.path.exists(path):
        log.warning("File not found: %s", path)
        return
    existing = session.query(CustomerBehavior).count()
    if existing > 0:
        log.info("customer_behavior already has %d rows, skipping", existing)
        return
    df = pd.read_csv(path)
    df["account_creation_date"] = pd.to_datetime(
        df["account_creation_date"], errors="coerce"
    ).dt.date
    df["last_profile_update"] = pd.to_datetime(
        df["last_profile_update"], errors="coerce"
    )
    rows = []
    for _, row in df.iterrows():
        rows.append(
            CustomerBehavior(
                customer_id=row["customer_id"],
                usual_amount_avg=row["usual_amount_avg"],
                usual_hours=row["usual_hours"],
                usual_countries=row["usual_countries"],
                usual_devices=row["usual_devices"],
                usual_channel=row["usual_channel"],
                account_creation_date=row["account_creation_date"],
                last_profile_update=row["last_profile_update"],
                issuer_bank=row["issuer_bank"],
                daily_limit=row["daily_limit"],
            )
        )
    session.add_all(rows)
    session.commit()
    log.info("Seeded %d customer_behavior rows", len(rows))


def seed_transactions(session: Session):
    path = os.path.join(DATA_DIR, "transactions.csv")
    if not os.path.exists(path):
        log.warning("File not found: %s", path)
        return
    existing = session.query(Transaction).count()
    if existing > 0:
        log.info("transactions already has %d rows, skipping", existing)
        return
    df = pd.read_csv(path)
    df.rename(columns={"chanel": "channel"}, inplace=True)
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    rows = []
    for _, row in df.iterrows():
        rows.append(
            Transaction(
                transaction_id=row["transaction_id"],
                customer_id=row["customer_id"],
                amount=row["amount"],
                currency=row["currency"],
                country=row["country"],
                channel=row["channel"],
                device_id=row["device_id"],
                timestamp=row["timestamp"],
                merchant_id=row["merchant_id"],
                issuer_bank=row["issuer_bank"],
                status="PENDING",
            )
        )
    session.add_all(rows)
    session.commit()
    log.info("Seeded %d transaction rows", len(rows))


def seed_fraud_policies(session: Session):
    path = os.path.join(DATA_DIR, "fraud_policies.json")
    if not os.path.exists(path):
        log.warning("File not found: %s", path)
        return
    existing = session.query(FraudPolicy).count()
    if existing > 0:
        log.info("fraud_policies already has %d rows, skipping", existing)
        return
    with open(path) as f:
        policies = json.load(f)

    embedder = _get_embedder()

    rows = []
    for p in policies:
        vec = embedder(p["rule"])
        rows.append(
            FraudPolicy(
                policy_id=p["policy_id"],
                rule=p["rule"],
                version=p["version"],
                embedding=vec,
            )
        )
    session.add_all(rows)
    session.commit()
    log.info(
        "Seeded %d fraud_policies with embeddings (dim=%d)",
        len(rows),
        EMBEDDING_DIM,
    )


def _get_embedder():
    if not GEMINI_API_KEY:
        log.warning("GEMINI_API_KEY not set; using zero vectors")
        return lambda text: [0.0] * EMBEDDING_DIM

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=GEMINI_API_KEY)
        log.info(
            "Using Gemini embedder: %s (dim=%d)",
            EMBEDDING_MODEL,
            EMBEDDING_DIM,
        )

        def embed(text: str) -> list[float]:
            result = client.models.embed_content(
                model=EMBEDDING_MODEL,
                contents=text,
                config=types.EmbedContentConfig(
                    output_dimensionality=EMBEDDING_DIM,
                ),
            )
            return result.embeddings[0].values

        return embed

    except ImportError:
        log.warning("google-genai not installed; install with: uv pip install google-genai")
        return lambda text: [0.0] * EMBEDDING_DIM


def seed_audit_marker(session: Session):
    marker = (
        session.query(BackofficeAudit)
        .filter_by(action="DB_SEEDED")
        .first()
    )
    if marker:
        log.info("Audit marker DB_SEEDED already exists, skipping")
        return
    session.add(
        BackofficeAudit(
            transaction_id="N/A",
            action="DB_SEEDED",
            performed_by="system",
            details={"timestamp": datetime.utcnow().isoformat()},
        )
    )
    session.commit()
    log.info("Audit marker DB_SEEDED inserted")


def main():
    log.info("=== Hito 1: DB Setup & Seeding ===")
    engine = get_engine()
    create_tables(engine)

    with Session(engine) as session:
        seed_customer_behavior(session)
        seed_transactions(session)
        seed_fraud_policies(session)
        seed_audit_marker(session)

    log.info("=== Setup complete ===")


if __name__ == "__main__":
    main()
