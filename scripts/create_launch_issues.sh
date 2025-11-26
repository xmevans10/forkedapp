#!/usr/bin/env bash
set -euo pipefail

# Phase 1: Critical Fixes
gh issue create \
  --title "[Paywall] Design Superwall upgrade_pro placement to match in-app requirements" \
  --body "### Context
**File:** \`hooks/useRecipeGenerationFlow.ts\` (Line 63)
**Priority:** High

### Task Description
// TODO: Design paywall in Superwall dashboard for 'upgrade_pro' placement
// Requirements:
// - Show current usage: \"3 of 3 free recipes used this month\"
// - Pro plan offer: \"\$9.99/month - Unlimited recipes & images\"
// - Upgrade CTA button that triggers purchaseFromAppStore/purchaseFromGooglePlay
// - Handle pending/purchased/failed states from purchase controller

### Technical Assessment
The React Native hook already registers the \`upgrade_pro\` placement via expo-superwall, but no actual template exists, so quota-exhausted users see only banners; design and publish the paywall so StoreKit flows can run for launch." \
  --label "High" \
  --label "launch-sprint"

gh issue create \
  --title "[Supabase Workers] Implement Flux image job execution" \
  --body "### Context
**File:** \`supabase/functions/process-generation-jobs/index.ts\` (Line 130)
**Priority:** High

### Task Description
// TODO: Implement Flux API call for image generation
// For now, return placeholder

### Technical Assessment
Image jobs dequeued by the Supabase worker always fail because the Flux call is a stub; wire this to the same edge function the React Native app uses so queued generations complete and quota accounting stays accurate." \
  --label "High" \
  --label "launch-sprint"

# Phase 2: Core Systems Hardening
gh issue create \
  --title "[Testing] Rebuild onboarding integration coverage with Supabase/Auth mocks" \
  --body "### Context
**File:** \`__tests__/onboarding.test.tsx\` (Line 2)
**Priority:** Medium

### Task Description
// TODO: Implement proper integration tests when test infrastructure is updated

### Technical Assessment
Onboarding still relies on AsyncStorage state and Supabase auth flags, and without end-to-end Jest coverage the React Native router flow can regress silently; add mocks or a Supabase test harness so onboarding screens stay stable." \
  --label "Medium" \
  --label "launch-sprint"

gh issue create \
  --title "[Feed] Populate is_liked flag in getFollowingFeed results" \
  --body "### Context
**File:** \`services/recipes.ts\` (Line 696)
**Priority:** Medium

### Task Description
is_liked: false, // TODO: Check if current user liked this

### Technical Assessment
Personalized like state is missing, so the React Native UI always renders the default button; hydrate this field by joining user likes or post-processing with the viewer's user_id so CTA states stay accurate." \
  --label "Medium" \
  --label "launch-sprint"

gh issue create \
  --title "[Feed] Populate is_saved flag in getFollowingFeed results" \
  --body "### Context
**File:** \`services/recipes.ts\` (Line 697)
**Priority:** Medium

### Task Description
is_saved: false, // TODO: Check if current user saved this

### Technical Assessment
\`getFollowingFeed\` never reflects whether a viewer saved a recipe, so bookmark icons never highlight; include the viewer's saves when building the payload so the React Native list can show the correct affordance." \
  --label "Medium" \
  --label "launch-sprint"

gh issue create \
  --title "[Testing] Add duplicate client_temp_id integration test for insertDraftRecipe" \
  --body "### Context
**File:** \`services/__tests__/recipes.test.ts\` (Line 8)
**Priority:** Medium

### Task Description
// TODO: Requires test Supabase instance with constraint deployed

### Technical Assessment
The duplicate-client-id safeguard relies on a Supabase unique constraint, and without an integration test the React Native client could regress and double-insert drafts; stand up a Supabase test project or a dockerized instance for CI." \
  --label "Medium" \
  --label "launch-sprint"

gh issue create \
  --title "[Testing] Verify insertDraftRecipe happy path against Supabase" \
  --body "### Context
**File:** \`services/__tests__/recipes.test.ts\` (Line 28)
**Priority:** Medium

### Task Description
// TODO: Requires test Supabase instance

### Technical Assessment
We skip the success-path integration test entirely, so schema or RPC changes could break publishing without notice; add a real Supabase-backed test (guarded by SUPABASE_TEST_URL/KEY) to keep the React Native compose screen dependable." \
  --label "Medium" \
  --label "launch-sprint"
