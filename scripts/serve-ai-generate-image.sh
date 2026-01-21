#!/usr/bin/env bash
set -euo pipefail

# Simple smoke-test helper for the ai-generate-image edge function.
# Usage: ./scripts/serve-ai-generate-image.sh [path-to-env-file]

ENV_FILE=${1:-supabase/.env.local}

if [ ! -f "$ENV_FILE" ]; then
  echo "Environment file '$ENV_FILE' not found. Pass a valid env file path." >&2
  exit 1
fi

echo "Starting ai-generate-image edge function with env file: $ENV_FILE"
supabase functions serve ai-generate-image --env-file "$ENV_FILE"
