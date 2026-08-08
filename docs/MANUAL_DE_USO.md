# Manual de Uso

Sistema Multi-Agente de Detección de Fraude — cómo usar la aplicación
desplegada, su API y el entorno local.

---

## 1. Aplicación desplegada

| Componente | URL |
|---|---|
| Frontend (backoffice) | https://d1rgsbwwnfjxj0.cloudfront.net |
| API | https://uzbxc3oi8g.execute-api.us-east-1.amazonaws.com/api/v1 |

El backoffice tiene cuatro módulos en la barra lateral: **Dashboard**,
**Transactions**, **Cases / HITL** y **Policies**.

### 1.1 Enviar una transacción a evaluación

1. Módulo **Transactions** → botón **New Transaction**.
2. Completa el formulario (`transaction_id`, `customer_id`, `amount`,
   `currency`, `country`, `channel` web/mobile, `device_id`, `timestamp` ISO,
   `merchant_id`) y presiona **Create Case**.
   - Respuesta `202`: caso nuevo creado.
   - Respuesta `200`: el caso ya existía (idempotente).
3. La transacción aparece en el listado con estado `RECEIVED`.

### 1.2 Evaluar una transacción

1. En el listado, presiona **Evaluate** en la fila.
2. El estado cambia a `ANALYZING` de inmediato (el grafo multi-agente está
   corriendo en la Lambda del agente) y el botón queda deshabilitado.
3. Mientras haya transacciones en `ANALYZING` en pantalla, el listado se
   refresca solo cada 25 s (indicador **auto-refresh 25s**).
4. Al terminar, el estado pasa a:
   - `DECIDED`: el agente alcanzó confianza suficiente (ver detalle para la
     decisión, señales y explicación), o
   - `PENDING_HUMAN`: confianza insuficiente → pasa a la cola HITL, o
   - `FAILED`: error no recuperable (se puede re-evaluar).
5. **View** abre el detalle en un modal: datos de la transacción, perfil de
   comportamiento del cliente y botón **Evaluate** para re-evaluar desde ahí.

### 1.3 Revisión humana (HITL)

1. Módulo **Cases / HITL** — el filtro por defecto es `PENDING_HUMAN`.
2. **Revisar** abre el caso en un modal: transacción, perfil del cliente,
   decisión del agente (señales, citas de políticas, debate pro-fraude /
   pro-cliente, explicación de auditoría).
3. Ingresa **Analista** y **Notas** (opcionales) y elige una acción:
   - **Aprobar** (`APPROVE`) — transacción legítima.
   - **Rechazar** (`REJECT`) — fraude confirmado.
   - **Ejecutar BLOCK** (`BLOCK`) — bloqueo de la transacción.
   - **Ejecutar CHALLENGE** (`CHALLENGE`) — desafío adicional al cliente.
4. El caso queda `RESOLVED` y la resolución aplicada se muestra al pie del
   modal (acción, analista, fecha, notas). Re-evaluar un caso resuelto
   conserva la resolución previa.

### 1.4 Políticas de fraude

1. Módulo **Policies** → **Add Policy**: `policy_id`, regla (texto) y versión.
2. **Edit** / **Delete** sobre cada fila. Las políticas se indexan con
   embeddings (Gemini + pgvector) y el agente las recupera por RAG al evaluar.

---

## 2. Uso directo de la API

Base: `https://uzbxc3oi8g.execute-api.us-east-1.amazonaws.com/api/v1`

| Método y ruta | Descripción |
|---|---|
| `GET /transactions?page=&limit=&status=&customer_id=` | Listado paginado con filtros |
| `GET /transactions/{id}` | Transacción + perfil del cliente |
| `POST /transactions/{id}/evaluate` | Encola la evaluación por el agente |
| `POST /cases` | Crea un caso desde una transacción (idempotente) |
| `GET /cases?status=&limit=&offset=` | Cola de casos |
| `GET /cases/{id}` | Detalle completo del caso (decisión, resolución) |
| `POST /cases/{id}/resolution` | Resolución humana: `{action, analyst_id, notes}` con `action` en `APPROVE\|REJECT\|BLOCK\|CHALLENGE` |
| `POST /cases/{id}/evaluate` | Re-evaluación de un caso |
| `GET/POST /policies` · `GET/PUT/DELETE /policies/{id}` | CRUD de políticas |

Ejemplos listos para ejecutar: `backend/transactions/curls/transactions.curls.sh`
y `backend/policies/curls/policies.curls.sh`.

---

## 3. Entorno local

Requisitos: Docker, [uv](https://docs.astral.sh/uv/) (Python 3.12), Node.js 24.

### 3.1 Base de datos

```bash
docker compose up -d
```

Levanta Postgres 16 con pgvector, corre las migraciones Alembic y siembra el
dataset sintético (transacciones, perfiles de clientes y ground truth).
Credenciales locales: `iagmlops / fraud_dev_pw`, base `fraud`, puerto `5432`.
Si el puerto 5432 está ocupado en tu máquina: `DB_PORT=5433 docker compose up -d`
(ajusta el puerto en las URLs de conexión de abajo).

URLs de conexión según el componente:

```bash
# Agentes (SQLAlchemy)
DATABASE_URL=postgresql+psycopg://iagmlops:fraud_dev_pw@localhost:5432/fraud
# Backend Node (pg)
DATABASE_URL=postgres://iagmlops:fraud_dev_pw@localhost:5432/fraud
```

### 3.2 Agentes

```bash
cd agents
cp .env.example .env   # DATABASE_URL ya viene para local;
                       # ANTHROPIC_API_KEY / GEMINI_API_KEY solo si usas LLM real
uv sync
uv run pytest                          # tests
uv run python scripts/smoke_graph.py   # humo del grafo
```

Índices de políticas para el RAG (requiere `GEMINI_API_KEY` en `.env`):

```bash
uv run python scripts/index_policies.py
```

### 3.3 Backend

```bash
cd backend/transactions && npm install && npm run dev   # http://localhost:3000
cd backend/policies     && npm install && npm run dev   # http://localhost:3001
```

### 3.4 Frontend

```bash
cd frontend && npm install && npm run dev
```

Con `VITE_API_URL` apuntando al backend local (por defecto usa `/api/v1`).

### 3.5 Harness de evaluación

```bash
cd agents
uv run python scripts/evaluate.py --mode comparison --sample-size 60 --seed 42
```

Modos: `deterministic` (solo agentes de lógica pura), `llm` (grafo completo)
y `comparison` (corre ambos sobre la misma muestra y los compara). Con
`MLFLOW_TRACKING_URI` configurado, cada corrida se registra en MLflow.

---

## 4. Solución de problemas

| Síntoma | Causa probable / solución |
|---|---|
| `Evaluate` no cambia el estado | La Lambda del agente consume SQS; revisa `aws logs` del grupo del agente y la cola SQS |
| Caso queda en `FAILED` | Error no capturado en el grafo; el detalle del caso y `agent_errors` indican el agente; usa **Evaluate** para reintentar |
| Error de conexión a la BD local | Verifica `docker compose ps` (servicio `db` healthy) y que `DATABASE_URL` use el esquema correcto (`+psycopg` solo en Python) |
| RAG sin resultados | Falta indexar políticas: `uv run python scripts/index_policies.py` con `GEMINI_API_KEY` |
