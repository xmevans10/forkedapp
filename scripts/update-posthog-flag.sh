#!/bin/bash
# Script to update a PostHog feature flag via API
# Requires POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID environment variables

set -e

POSTHOG_HOST="https://us.i.posthog.com"
POSTHOG_PERSONAL_API_KEY="${POSTHOG_PERSONAL_API_KEY:-}"
POSTHOG_PROJECT_ID="${POSTHOG_PROJECT_ID:-}"

if [ -z "$POSTHOG_PERSONAL_API_KEY" ]; then
  echo "Error: POSTHOG_PERSONAL_API_KEY environment variable is required"
  echo "Get your personal API key from: https://us.i.posthog.com/personal-api-keys"
  exit 1
fi

if [ -z "$POSTHOG_PROJECT_ID" ]; then
  echo "Error: POSTHOG_PROJECT_ID environment variable is required"
  echo "Find your project ID in PostHog project settings"
  exit 1
fi

FLAG_KEY="${1:-DEV_TOOLS}"
ENABLED="${2:-true}"

echo "Updating feature flag: $FLAG_KEY (enabled: $ENABLED)"

# First, get the flag ID
FLAG_ID=$(curl -s "${POSTHOG_HOST}/api/projects/${POSTHOG_PROJECT_ID}/feature_flags/" \
  -H "Authorization: Bearer ${POSTHOG_PERSONAL_API_KEY}" \
  | jq -r ".results[] | select(.key == \"${FLAG_KEY}\") | .id")

if [ -z "$FLAG_ID" ] || [ "$FLAG_ID" = "null" ]; then
  echo "Error: Flag $FLAG_KEY not found"
  exit 1
fi

echo "Found flag ID: $FLAG_ID"

# Update the flag
curl -X PATCH "${POSTHOG_HOST}/api/projects/${POSTHOG_PROJECT_ID}/feature_flags/${FLAG_ID}/" \
  -H "Authorization: Bearer ${POSTHOG_PERSONAL_API_KEY}" \
  -H "Content-Type: application/json" \
  -d "{
    \"active\": ${ENABLED},
    \"filters\": {
      \"groups\": [
        {
          \"properties\": [],
          \"rollout_percentage\": $([ "$ENABLED" = "true" ] && echo "100" || echo "0")
        }
      ],
      \"multivariate\": false
    }
  }" | jq '.' || echo "Failed to update $FLAG_KEY"

echo ""
echo "Done! Updated $FLAG_KEY flag."
