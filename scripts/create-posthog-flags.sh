#!/bin/bash
# Script to create PostHog feature flags via API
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

# Feature flags to create based on constants/config.ts
declare -A FLAGS=(
  ["ENABLE_ANALYTICS"]="false"
  ["ENABLE_PUSH_NOTIFICATIONS"]="false"
  ["ENABLE_BIOMETRIC_AUTH"]="true"
  ["VISUAL_EXTRACTION_V2"]="true"
  ["USE_JOB_BASED_GENERATION"]="true"
)

create_flag() {
  local key=$1
  local enabled=$2
  local name=$(echo "$key" | sed 's/_/ /g')
  
  echo "Creating feature flag: $key (enabled: $enabled)"
  
  curl -X POST "${POSTHOG_HOST}/api/projects/${POSTHOG_PROJECT_ID}/feature_flags/" \
    -H "Authorization: Bearer ${POSTHOG_PERSONAL_API_KEY}" \
    -H "Content-Type: application/json" \
    -d "{
      \"name\": \"${name}\",
      \"key\": \"${key}\",
      \"filters\": {
        \"groups\": [
          {
            \"properties\": [],
            \"rollout_percentage\": $([ "$enabled" = "true" ] && echo "100" || echo "0")
          }
        ],
        \"multivariate\": false
      },
      \"active\": $enabled,
      \"ensure_experience_continuity\": true
    }" 2>/dev/null | jq '.' || echo "Failed to create $key"
  
  echo ""
}

# Create all flags
for key in "${!FLAGS[@]}"; do
  create_flag "$key" "${FLAGS[$key]}"
done

echo "Done! Created ${#FLAGS[@]} feature flags in PostHog."
