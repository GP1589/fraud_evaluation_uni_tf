#!/usr/bin/env bash
#
# Deploy the fraud backoffice frontend to S3 + CloudFront using Terraform
# outputs. This is the local equivalent of the (pending) GitHub Actions
# deploy job: it builds the Vite app injecting the API Gateway URL and
# publishes it without pushing anything to the remote repository.
#
# Usage:
#   scripts/deploy-frontend.sh
#
# Optional env overrides:
#   TF_DIR            Terraform directory with the outputs (default: infra/stage1)
#   BUCKET            S3 bucket name (default: terraform output s3_bucket)
#   CF_DISTRIBUTION_ID  CloudFront distribution id (default: terraform output cloudfront_distribution_id)
#   VITE_API_URL      Full API base URL including /api/v1 (default: <api_gateway_endpoint>/api/v1)

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TF_DIR="${TF_DIR:-${ROOT}/infra/stage1}"
FRONTEND_DIR="${ROOT}/frontend"

fail() {
  echo "error: $*" >&2
  exit 1
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || fail "required command not found: $1"
}

require_cmd aws
require_cmd terraform
require_cmd npm

[ -d "$TF_DIR" ] || fail "terraform directory not found: $TF_DIR"
[ -f "${FRONTEND_DIR}/package.json" ] || fail "frontend directory not found: $FRONTEND_DIR"

# Fail early if AWS credentials are not available.
aws sts get-caller-identity >/dev/null 2>&1 \
  || fail "AWS credentials not valid or not configured; run aws configure first"

# --- Resolve outputs from Terraform (unless overridden) ---
get_output() {
  local name="$1"
  (cd "$TF_DIR" && terraform output -raw "$name" 2>/dev/null)
}

BUCKET="${BUCKET:-$(get_output s3_bucket)}"
CF_DISTRIBUTION_ID="${CF_DISTRIBUTION_ID:-$(get_output cloudfront_distribution_id)}"

if [ -z "$BUCKET" ]; then
  fail "could not resolve S3 bucket (terraform output 's3_bucket' in $TF_DIR or env BUCKET)"
fi
if [ -z "$CF_DISTRIBUTION_ID" ]; then
  fail "could not resolve CloudFront distribution id (terraform output 'cloudfront_distribution_id' in $TF_DIR or env CF_DISTRIBUTION_ID)"
fi

if [ -n "${VITE_API_URL:-}" ]; then
  API_URL="$VITE_API_URL"
else
  API_GATEWAY_ENDPOINT="$(get_output api_gateway_endpoint)"
  if [ -z "$API_GATEWAY_ENDPOINT" ]; then
    fail "could not resolve API Gateway endpoint (terraform output 'api_gateway_endpoint' in $TF_DIR or env VITE_API_URL)"
  fi
  API_URL="${API_GATEWAY_ENDPOINT%/}/api/v1"
fi

echo ">> Deploying frontend"
echo "   bucket:           ${BUCKET}"
echo "   cloudfront id:    ${CF_DISTRIBUTION_ID}"
echo "   VITE_API_URL:     ${API_URL}"

# --- Build ---
echo ">> Installing dependencies"
npm ci --prefix "$FRONTEND_DIR"

echo ">> Building frontend"
(
  cd "$FRONTEND_DIR"
  VITE_API_URL="$API_URL" npm run build
)

# --- Publish ---
echo ">> Syncing dist/ to s3://${BUCKET}"
aws s3 sync "${FRONTEND_DIR}/dist/" "s3://${BUCKET}" --delete

echo ">> Invalidating CloudFront ${CF_DISTRIBUTION_ID}"
aws cloudfront create-invalidation \
  --distribution-id "$CF_DISTRIBUTION_ID" \
  --paths "/*" >/dev/null

echo ">> Done. Frontend deployed."
