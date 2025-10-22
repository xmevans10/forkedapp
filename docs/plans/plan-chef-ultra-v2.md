# Plan V2: “Chef Ultra” Tier – Step-by-Step Image Generation

## Goal
Introduce a premium “Chef Ultra” subscription that generates an AI image for every instruction step, enhancing recipe storytelling for power users and professional creators.

---

## Phase 0 – Product Definition (0.5 day)
1. **Value Proposition**
   - Chef Ultra delivers a gallery of step-by-step visuals per recipe (e.g., 6–10 images per recipe).
   - Bundle additional perks (priority support, export packs, brand templates).
2. **Pricing & Tier Positioning**
   - Suggested price: $24.99/month (or $199/year).
   - Limit to 200 recipes/month with up to 1,200 step images (6 per recipe).
3. **Success Metrics**
   - ≥10% conversion from Pro to Chef Ultra within six months.
   - Increase average recipe engagement (views/shares) by 30% for Chef Ultra users.
4. **Design Deliverables**
   - Update pricing table and marketing copy.
   - UX mocks showing step-photo gallery and paywall messaging.

---

## Phase 1 – Data & Billing Foundation (1 day)
1. **Schema Updates**
   - Extend `user_entitlements` with `step_images_quota` and `step_images_used`.
   - Add `step_image_generated` events to `usage_logs`.
2. **Billing Config**
   - Update `constants/config.ts` `BILLING.TIERS` with `CHEF_ULTRA`.
   - Add Stripe price IDs (`EXPO_PUBLIC_STRIPE_CHEF_ULTRA_PRICE_ID`).
3. **Supabase Functions**
   - Modify `can_user_generate_recipe` / `can_user_generate_image` to include step images.
   - New RPC `can_user_generate_step_image(user_id, remaining_steps)` returning allowance & suggested fallback.

---

## Phase 2 – Step Image Generation Pipeline (2 days)
1. **Prompt & Model Strategy**
   - Generate prompts combining step text, ingredient subset, and previous image context.
   - Decide on model: `gemini-2.0-flash-exp-image-generation` or alternative.
2. **Service Layer**
   - Implement `generateStepImages(userId, recipe, steps)` returning array of `{stepIndex, imageUrl, reason}`.
   - Integrate quota checks (billing + API) per step; skip gracefully when limits hit.
   - Batch log usage for each image (cost, latency).
3. **Async Processing**
   - Add queueing for long-running generation (e.g., background job per recipe).
   - Provide status updates via `usage_logs` or a new `step_image_jobs` table.

---

## Phase 3 – UI/UX Integration (2 days)
1. **Create Flow**
   - After recipe generation, show progress bar “Creating step-by-step visuals…”.
   - Allow user to opt-in/out for each recipe (to control quota).
2. **Recipe Detail**
   - Add carousel or step list with thumbnail images.
   - Provide retry per step if image missing or user wants alternative.
3. **Paywall & Marketing**
   - Update PaywallModal with Chef Ultra tier details, highlight “Every step illustrated”.
   - Add sample gallery preview.
4. **Diagnostics**
   - Extend diagnostics screen with step-image quota usage and API status.

---

## Phase 4 – Testing & Rollout (1.5 days)
1. **QA Checklist**
   - Generate recipe with 6 steps → confirm 6 unique images stored.
   - Hit step image quota to ensure paywall triggers properly.
   - Validate fallback behavior (missing step images still display default placeholder).
2. **Telemetry**
   - Events: `step_image_generated`, `step_image_failed`, `step_image_quota_exceeded`, `chef_ultra_conversion`.
3. **Rollout Strategy**
   - Beta group (invitation only) for first month.
   - Monitor `usage_logs` to ensure costs align with revenue.
4. **Support/Docs**
   - Update runbooks with recovery steps for step-image pipeline.
   - Prepare customer-facing FAQ and marketing page.

---

## Timeline & Owners
| Day | Deliverable | Owner |
|-----|-------------|-------|
| Day 0.5 | Pricing & design brief | Product + Design |
| Day 1.5 | Schema + billing updates | Backend |
| Day 3.5 | Step-image pipeline | Backend + ML |
| Day 5.5 | UI integration | Frontend |
| Day 7 | QA + beta launch prep | QA + Support |

---

## Risks & Mitigations
- **Cost Overruns**: Step images could be expensive; enforce quotas and monitor usage logs closely.
- **Latency**: Generating multiple images may delay recipe completion. Provide async status updates and allow deferral.
- **User Confusion**: Communicate clearly when step images are pending vs. unavailable.

