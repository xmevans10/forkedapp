# Plan: Monetization & Usage-Based Pricing Strategy

## Overview
Forked’s AI-powered recipe experience now incurs real variable costs (Gemini text + image generation, Supabase, Sentry). We need a sustainable monetization strategy that covers expenses, scales with usage, and remains fair to hobbyists. This plan establishes cost baselines, packages the product into paid tiers, implements the billing stack, and rolls out monetization with telemetry-informed adjustments.

## Key Cost Assumptions (2025 Q1 – verify quarterly)
- **Gemini 2.0 Flash Lite (text generation)**: ~$0.35 per 1M input tokens, ~$0.53 per 1M output tokens. Our average recipe prompt/response ≈ 12K tokens total → ~$0.010 per recipe.
- **Gemini 2.5 Flash Image Preview (image generation)**: ~$0.40 per request (first retries included). We currently average 0.7 images/request after quota skips → effective ~$0.28 per recipe when enabled.
- **Supabase**: Pro tier baseline $25/mo; incremental row storage negligible for first 5K recipes.
- **Sentry**: Ignored for now (DSN disabled); assume $0 until activated.

These are directional; final pricing must use live telemetry + vendor invoices.

## Objectives
1. Quantify per-user cost and revenue targets using real telemetry (recipes generated, token counts, image attempts).
2. Define monetization packaging (free tier limits, subscription tiers, potential add-ons).
3. Implement usage gating, billing integration (Stripe in-app + web), and entitlement enforcement across web/mobile.
4. Roll out pricing with communication, migration for existing users, and anti-churn safeguards.
5. Continuously monitor profitability, adjust thresholds, and surface insights to ops.

## Workstreams

### A. Cost Modeling & Telemetry (Week 1-2)
- Add fine-grained telemetry capturing tokens generated per recipe (input/output) and image attempts/success/fail (already partly available via `logGeminiRequest`).
- Build a BigQuery/Supabase materialized view aggregating per-user daily costs.
- Validate assumptions with a 2-week baseline (simulate high usage).
- Produce a Cost Dashboard in Looker/Supabase Studio showing: cost per user, per recipe, total monthly burn.

### B. Product Packaging & Pricing (Week 2-3)
- Define tiers:
  - **Free**: 10 AI recipes/month, images disabled beyond 3 attempts, community features limited.
  - **Plus** (~$7.99/mo): 100 recipes/month, 30 images, unlimited captions/remixes.
  - **Pro** (~$14.99/mo): 500 recipes/month, unlimited images (soft limited via fair-use), priority retries.
  - Consider annual discounts (2 months free).
- Map features to tiers (caption editing, advanced sharing, diagnostics access).
- Draft Terms of Service updates and billing FAQs.

### C. Billing Infrastructure (Week 3-5)
- Choose Stripe for web + App Store / Play Store for native.
- Implement Stripe customer portal & web checkout (Next.js or hosted).
- Add purchase flow inside React Native via `expo-in-app-payments` or RevenueCat (evaluate time vs build).
- Build backend webhook handler (Supabase Edge Function) for subscription events and store entitlements in `user_entitlements` table.
- Add billing state to `useAuthStore` and protect AI invocation endpoints.

### D. Usage Enforcement & UX (Week 4-6)
- Update recipe creation flows to check remaining quota before starting generation; show friendly paywall when exceeded.
- Add “Quota” component (progress bar, renewal date) on Create screen + Diagnostics.
- Provide top-up packs (one-time image bundle) if telemetry shows demand.
- Implement grace period (48h) for expired subscriptions to reduce churn.

### E. Marketing & Communication (Week 5-6)
- Prepare launch messaging: blog post, in-app modals, email to existing users (export from Supabase).
- Offer “Founders’ discount” to existing users for first 3 months.
- Update onboarding to highlight value of Plus/Pro features (captions, advanced sharing).

### F. Compliance & Tooling
- Coordinate with legal on updated Privacy Policy and Refund policy.
- Ensure tax handling in Stripe (enable automatic VAT/GST).
- Add customer support flows (billing inquiries) in Zendesk/Notion.

### G. Rollout & Iteration (Week 7+)
- Soft launch with invite code to 5% of active users; monitor conversion and support load.
- Expand to all users once churn < 5% and costs are within plan.
- Add A/B tests for tier pricing ($6.99 vs $7.99) with gating toggles.
- Schedule monthly reviews of cost vs revenue; adjust quotas or price as needed.

## Deliverables
- Cost telemetry dashboard + reports.
- Pricing & packaging spec approved by stakeholders.
- Billing integration (Stripe + app stores) with automated entitlements.
- Paywall + quota UX across mobile/web.
- Updated legal documents & user communications.
- Launch analytics (conversion, ARPU, churn) with alerting.

## Dependencies
- Telemetry improvements from Platform Resilience plan.
- Recipe creation gating from Content Experience plan.
- Engineering support for backend webhooks (Supabase Edge functions).
- Design assets for paywall/marketing.

## Risks & Mitigations
- **Vendor pricing changes** → Automate monthly pricing sync (script pulling from vendor APIs docs).
- **High churn due to paywall** → Generous free tier & grandfather existing recipes.
- **App Store rejection** → Follow Apple/Google guidelines for in-app subscriptions; QA receipts handling.
- **Underestimated costs** → Launch with conservative limits, increase once data confirms margin.

## Timeline (Aggressive)
| Week | Milestone |
|------|-----------|
| 1-2  | Cost telemetry live, baseline collected |
| 3    | Pricing tiers finalized; legal review |
| 4-5  | Stripe + entitlement infrastructure complete |
| 6    | Paywall UX + communications ready |
| 7    | Soft launch to pilot cohort |
| 8+   | Full launch, monitoring, iteration |

## Success Metrics
- Break-even on AI costs within two months of full launch.
- ≥ 3% conversion of active creators to Plus/Pro.
- Maintain recipe generation NPS > 45 after monetization.
- Quota-related support tickets < 5 per 1K users (monitored weekly).
