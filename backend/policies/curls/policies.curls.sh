#!/usr/bin/env bash
# Curls for the Fraud Policies API - copy into Postman or run directly.
# Set BASE_URL to the API Gateway URL, e.g.:
#   export BASE_URL=https://<api-id>.execute-api.<region>.amazonaws.com/api/v1/policies

BASE_URL="${BASE_URL:-http://localhost:3000/api/v1/policies}"

# List all policies
curl -s -X GET "${{{BASE_URL}}}/"

# Get a policy by id
curl -s -X GET "${{{BASE_URL}}}/POL-001"

# Create a policy
curl -s -X POST "${{{BASE_URL}}}/" \
  -H "Content-Type: application/json" \
  -d '{"policy_id": "POL-001", "rule": "amount > 1000 AND country = US", "version": "1.0"}'

# Update a policy (rule and/or version)
curl -s -X PUT "${{{BASE_URL}}}/POL-001" \
  -H "Content-Type: application/json" \
  -d '{"version": "1.1"}'

# Delete a policy
curl -s -X DELETE "${{{BASE_URL}}}/POL-001"
