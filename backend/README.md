# Backend (Node.js / TypeScript)

Backend migrado de FastAPI/Python a **Node.js 24 + TypeScript + NestJS**, desplegado como dos Lambdas independientes:

| Servicio | Paquete | Descripción |
| --- | --- | --- |
| `policies` | `backend/policies/` | API de políticas de fraude (CRUD + embeddings Gemini) |
| `transactions` | `backend/transactions/` | API de transacciones (listado/filtros, evaluaciones, enqueue SQS) |

Ambos servicios usan **arquitectura hexagonal** (dominio → aplicación → infraestructura → adaptadores HTTP) y comparten el esquema PostgreSQL con pgvector.

## Stack

- Node.js 24 (runtime `nodejs24.x` en Lambda) + TypeScript
- NestJS sobre Express
- Drizzle ORM + `pg` (PostgreSQL / pgvector)
- `@codegenie/serverless-express` (handler Lambda)
- Gemini (`@google/genai`) para embeddings en policies; AWS SDK para SQS en transactions
- Build con `esbuild` a un único `dist/index.js` por servicio

## Comandos (ejecutar dentro de cada paquete)

```bash
npm run dev        # arranca en modo watch (tsx)
npm run build      # tsc + bundle esbuild a dist/index.js
npm start          # ejecuta el bundle compilado (dist/index.js)
npm test           # tests con jest
npm run typecheck  # typecheck con tsc --noEmit
npm run lint       # alias de typecheck
```

Ejemplo:

```bash
cd backend/policies
npm run dev
```

## Variables de entorno

Cada servicio lee su configuración desde `.env` (en `dev`) o desde las variables inyectadas por Terraform en Lambda:

- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` — conexión PostgreSQL (RDS)
- `GEMINI_API_KEY`, `EMBEDDING_MODEL`, `EMBEDDING_DIM` — embeddings de policies
- `SQS_QUEUE_URL` — cola SQS de transactions (si está vacía se omite el enqueue)

## Evaluación de fraude (agente Python)

El agente de evaluación vive en `agents/` (FastAPI + LangGraph) y consume la cola SQS:
el backend `transactions` encola el `transaction_id` y el worker del agente procesa la
transacción y persiste la evaluación en `agent_evaluations` (el backend solo la lee).

Además del canal asíncrono por SQS, el agente expone su propia API síncrona
(`POST /evaluate` y `GET /evaluations/{transaction_id}`). El backend NO depende de
esos endpoints: si se quiere evaluar de forma síncrona desde el frontend, se puede
invocar directamente al agente, sin cambios en este servicio.

## Rutas HTTP

- `policies` → prefijo `/api/v1/policies`: `GET /`, `GET /{policy_id}`, `POST /`, `PUT /{policy_id}`, `DELETE /{policy_id}`
- `transactions` → prefijo `/api/v1/transactions`: `GET /`, `GET /{transaction_id}`, `GET /{transaction_id}/evaluations`, `POST /evaluate`

## Documentación

- OpenAPI: `backend/policies/openapi/policies.openapi.yaml`, `backend/transactions/openapi/transactions.openapi.yaml`
- Curls: `backend/policies/curls/policies.curls.sh`, `backend/transactions/curls/transactions.curls.sh`

## Infraestructura

Definida en `infra/stage2/lambda.tf` (runtime `nodejs24.x`, handler `index.handler`, bundle `dist` de cada servicio).
