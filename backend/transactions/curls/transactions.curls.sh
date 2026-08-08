#!/usr/bin/env bash
# Curls for the Transactions + Cases API - copy into Postman or run directly.
# Set BASE_URL to the API Gateway URL, e.g.:
#   export BASE_URL=https://<api-id>.execute-api.<region>.amazonaws.com/api/v1

BASE_URL="${BASE_URL:-http://localhost:3001/api/v1}"

# Health / readiness
curl -s -X GET "${BASE_URL/\/api\/v1}/health"
curl -s -X GET "${BASE_URL/\/api\/v1}/ready"

# List transactions
curl -s -X GET "${BASE_URL}/transactions"
curl -s -X GET "${BASE_URL}/transactions?status=PENDING_HUMAN&page=1&limit=50"

# Get a transaction by id
curl -s -X GET "${BASE_URL}/transactions/TXN-001"

# Re-evaluate an existing transaction (enqueue to SQS, 202 / 404 si no existe)
curl -s -X POST "${BASE_URL}/transactions/TXN-001/evaluate"

# Create a case (W0): 202 nuevo / 200 reintento idempotente
curl -s -X POST "${BASE_URL}/cases" \
  -H "Content-Type: application/json" \
  -d '{"transaction_id": "TXN-001", "customer_id": "CUST-001", "amount": "250.50", "currency": "USD", "country": "US", "channel": "web", "device_id": "DEV-001", "timestamp": "2026-01-01T00:00:00Z", "merchant_id": "MER-001"}'

# List cases (cola HITL)
curl -s -X GET "${BASE_URL}/cases?status=PENDING_HUMAN"

# Get case detail
curl -s -X GET "${BASE_URL}/cases/CASE-001"

# Resolve a pending case (W3): APPROVE / REJECT / BLOCK / CHALLENGE
curl -s -X POST "${BASE_URL}/cases/CASE-001/resolution" \
  -H "Content-Type: application/json" \
  -d '{"action": "APPROVE", "analyst_id": "analyst-1", "notes": "ok"}'

curl -s -X POST "${BASE_URL}/cases/CASE-001/resolution" \
  -H "Content-Type: application/json" \
  -d '{"action": "REJECT", "analyst_id": "analyst-1", "notes": "no confiable"}'

curl -s -X POST "${BASE_URL}/cases/CASE-001/resolution" \
  -H "Content-Type: application/json" \
  -d '{"action": "BLOCK", "analyst_id": "analyst-1", "notes": "merchant fraudulento"}'

curl -s -X POST "${BASE_URL}/cases/CASE-001/resolution" \
  -H "Content-Type: application/json" \
  -d '{"action": "CHALLENGE", "analyst_id": "analyst-1", "notes": "requiere verificación"}'

# Re-enqueue an existing case for evaluation
curl -s -X POST "${BASE_URL}/cases/CASE-001/evaluate"
