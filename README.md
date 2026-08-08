# Sistema Multi-Agente de Detección de Fraude

Proyecto final del programa de especialización en IA Generativa.

Analiza transacciones financieras con señales ambiguas —montos inusuales,
horarios atípicos, dispositivos desconocidos— y produce una decisión trazable:
`APPROVE`, `CHALLENGE`, `BLOCK` o `ESCALATE_TO_HUMAN`. Un equipo de agentes
orquestados con LangGraph evalúa la transacción contra el perfil histórico del
cliente, consulta las políticas internas por RAG (pgvector), busca inteligencia
externa de amenazas mediante búsqueda web gobernada, debate la evidencia desde
dos posturas opuestas y arbitra un veredicto. Cada decisión queda con sus
señales, sus citas y su ruta de agentes en la base de datos; las que no
alcanzan confianza suficiente pasan a una cola de revisión humana (HITL).

---

## Arquitectura

```
                     ┌─────────────────────────────────────────────┐
                     │                    AWS                      │
 Usuario ──► Frontend React (S3 + CloudFront)                     │
                     │        │                                    │
                     │        ▼                                    │
                     │   API Gateway (HTTP)                        │
                     │        │                                    │
                     │   ┌────┴─────────────┐                      │
                     │   ▼                  ▼                      │
                     │ Lambda           Lambda                     │
                     │ transactions     policies                   │
                     │ (NestJS)         (NestJS)                   │
                     │   │                  │                      │
                     │   │ enqueue          │ embeddings (Gemini)  │
                     │   ▼                  ▼                      │
                     │  SQS ──────► Lambda agente (LangGraph)      │
                     │                  │                          │
                     │                  ▼                          │
                     │        RDS PostgreSQL + pgvector            │
                     └─────────────────────────────────────────────┘
 Observabilidad: LangSmith (trazas por corrida) · MLflow (experimentos)
```

- **Frontend**: React + Vite + TanStack Table. Backoffice con listado de
  transacciones, evaluación on-demand, cola HITL con 4 acciones de resolución
  y CRUD de políticas.
- **Backend**: Node.js 24 + TypeScript + NestJS con arquitectura hexagonal,
  desplegado como dos Lambdas (transactions y policies).
- **Agente**: Python 3.12 + LangGraph. Grafo de 10 nodos en 7 supersteps con
  paralelismo derivado de las dependencias de datos y degradación elegante:
  si un agente falla, el grafo continúa y lo registra en `agent_errors`.
- **Infraestructura**: Terraform en dos stages (red/BD/frontend → Lambdas/API).
  CI/CD con GitHub Actions y despliegue real en AWS.

## Estructura del repositorio

| Carpeta | Contenido |
|---|---|
| `agents/` | Sistema multi-agente (Python/LangGraph), migraciones Alembic, dataset sintético, harness de evaluación, Dockerfiles |
| `backend/` | APIs NestJS: `transactions/` y `policies/` (Lambda) |
| `frontend/` | Backoffice React (S3 + CloudFront) |
| `infra/` | Terraform: `stage1/` (VPC, RDS, SQS, S3/CloudFront, ECR) y `stage2/` (Lambdas, API Gateway) |
| `scripts/` | Scripts de despliegue local |
| `openspec/` | Especificaciones por componente |
| `docker-compose.yml` | Entorno local: Postgres + pgvector + migraciones + seed |
| `MANUAL_DE_USO.md` | Manual de uso de la aplicación y del entorno local |

## Despliegue en la nube

| Componente | URL |
|---|---|
| Frontend (CloudFront) | https://d1rgsbwwnfjxj0.cloudfront.net |
| API (API Gateway) | https://uzbxc3oi8g.execute-api.us-east-1.amazonaws.com/api/v1 |
| MLflow | https://mlflow.chris-co.net (experimento `fraud_evaluation`) |

## Quickstart local

Requisitos: Docker, [uv](https://docs.astral.sh/uv/), Node.js 24.

```bash
# 1. Base de datos lista (Postgres + pgvector + migraciones + dataset)
docker compose up -d   # si el puerto 5432 está ocupado: DB_PORT=5433 docker compose up -d

# 2. Agentes (tests y scripts contra la base local)
cd agents
cp .env.example .env    # completa las claves si usas LLM/embeddings
uv sync
uv run pytest

# 3. Backend
cd backend/transactions && npm install && npm run dev   # puerto 3000
cd backend/policies    && npm install && npm run dev   # puerto 3001

# 4. Frontend
cd frontend && npm install && npm run dev
```

Ver [MANUAL_DE_USO.md](MANUAL_DE_USO.md) para el flujo completo de uso.

## Evaluación

El harness (`agents/scripts/evaluate.py`) corre el grafo sobre una muestra del
dataset sintético con ground truth y mide precisión, recall y F1 por decisión
y por política, más recall@k del retrieval. Modos: `deterministic`, `llm` y
`comparison` (corre ambos y compara). Cada corrida se registra en MLflow.

```bash
cd agents
uv run python scripts/evaluate.py --mode comparison --sample-size 60 --seed 42
```

## CI/CD

| Workflow | Disparo | Qué hace |
|---|---|---|
| `deploy-agents.yml` | push a `main` (`agents/**`, `infra/**`) | Imagen Docker → ECR → Lambda del agente |
| `deploy-backend.yml` | push a `main` (`backend/**`) | Build esbuild → Lambdas transactions/policies |
| `deploy-frontend.yml` | push a `main` (`frontend/**`) | Build Vite → S3 → invalidación CloudFront |
| `evaluate-harness.yml` | manual (`workflow_dispatch`) | Valida dataset y corre el harness contra la BD de AWS |

## Documentación

- [agents/README.md](agents/README.md) — diseño del grafo y topología
- [backend/README.md](backend/README.md)
- [frontend/README.md](frontend/README.md)
