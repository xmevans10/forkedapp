# PostHog Integration Plan

**Status**: 🚧 Planned  
**Focus**: End-to-end analytics (client + backend) with PostHog, aligned with Superwall + Stripe integration  
**Key Touchpoints**: `utils/telemetry.ts`, `services/posthog.ts` (planned), `app/_layout.tsx`, `contexts/SuperwallIdentityBridge.tsx`, `app/(tabs)/create.tsx`, `app/settings/index.tsx`, `supabase/functions/stripe-webhook/index.ts`

---

## 1. Objectives & Success Criteria
- Replace console-only telemetry with a production-grade analytics pipeline.
- Track core product flows (recipe discovery, creation, cooking, profile) and the Superwall paywall funnel within PostHog.
- Maintain the existing `RecipeAnalytics` and `logTelemetry` APIs so feature teams do not need to rework callers.
- Enable downstream experiments (feature flags, targeted paywalls) and PostHog session replay without degrading app performance.
- Keep user privacy, PII handling, and environment separation (dev/staging/prod) explicit.

Success looks like:
1. PostHog dashboard shows coherent events (naming taxonomy, properties) within 24 hours of launch.
2. Paywall conversion and churn insights are visible in PostHog and can be correlated with Superwall decision points.
3. Logging remains resilient offline—events buffer locally and flush when connectivity resumes.

---

## 2. Current State Assessment
- `utils/telemetry.ts` is a stub that timestamps events but does not forward them anywhere.
- `RecipeAnalytics` already normalises client events (impressions, actions, cooking, drafts) and all paywall calls go through `logTelemetry`.
- Supabase Edge Functions (`send-push-notification`, planned Stripe functions) log console output only.
- No central event schema or naming convention exists beyond current event strings.
- No environment variables for analytics are defined in `app.config.ts`.

Implication: a well-defined PostHog adapter can fit neatly behind `logTelemetry` without refactoring all callers.

---

## 3. Technical Approach

### 3.1 SDK Selection & Installation
- Use `@posthog/react-native` (new architecture ready, supports Expo SDK ≥ 50). It bundles queueing, persistent storage, and native capture.
- Install dependencies:
  ```bash
  yarn add @posthog/react-native
  ```
  _(AsyncStorage already exists; ensure Pod install + Android Gradle sync.)_
- For Expo, add the config plugin in `app.json`/`app.config.ts`:
  ```ts
  plugins: [
    // existing plugins...
    ['@posthog/react-native/expo-plugin', { ios: { capturePushNotifications: false } }]
  ]
  ```
- Regenerate native projects (`npx expo prebuild`) if managed, or run `pod install` in `ios`.

### 3.2 Configuration & Environment Management
- Add PostHog keys to `.env`/secrets and surface via `app.config.ts`:
  ```ts
  extra: {
    POSTHOG_API_KEY: readEnv('EXPO_PUBLIC_POSTHOG_API_KEY'),
    POSTHOG_HOST: readEnv('EXPO_PUBLIC_POSTHOG_HOST', 'https://us.i.posthog.com'),
    POSTHOG_DEBUG: readEnv('EXPO_PUBLIC_POSTHOG_DEBUG', 'false'),
  }
  ```
- Define per-environment projects (development, staging, production) to avoid data pollution.
- Document secret rotation and create a dedicated PostHog service account for server-side ingestion.

### 3.3 App Bootstrap & Provider
- Create `services/posthog.ts` to encapsulate the client:
  ```ts
  import PostHog from '@posthog/react-native';

  let posthog: PostHog | null = null;

  export function initPostHog() {
    if (posthog) return posthog;
    posthog = new PostHog(POSTHOG_API_KEY, {
      host: POSTHOG_HOST,
      flushAt: 20,
      flushInterval: 5000,
      captureApplicationLifecycleEvents: true,
      enableSessionReplay: false, // opt-in via config
      enable: !__DEV__ || POSTHOG_DEBUG === 'true',
    });
    return posthog;
  }
  ```
- In `app/_layout.tsx`, initialise PostHog once (before providers) and expose via context/hooks if direct access is needed.
- **Auth identity sync**: Identify/reset hooks are handled by `SuperwallIdentityBridge` which watches auth state changes. PostHog identify/reset calls can be added there or in a parallel auth effect in `app/_layout.tsx`:
  ```ts
  useEffect(() => {
    if (isAuthenticated && user?.id) {
      posthog?.identify(user.id, { email, plan: isPro ? 'pro' : 'free' });
      posthog?.alias(user.id);
    }
  }, [isAuthenticated, user?.id, isPro]);

  useEffect(() => {
    if (!isAuthenticated && user === null) {
      posthog?.reset();
    }
  }, [isAuthenticated, user]);
  ```

### 3.4 Telemetry Adapter (`logTelemetry`)
- Update `utils/telemetry.ts` to forward events:
  ```ts
  import { getPostHog } from '@services/posthog';

  export function logTelemetry(event: string, data?: Record<string, any>) {
    const timestamp = new Date().toISOString();
    const payload = { ...data, timestamp };

    if (__DEV__ && POSTHOG_DEBUG) {
      console.debug(`[Telemetry] ${event}`, payload);
    }

    try {
      const client = getPostHog();
      client?.capture(event, payload);
    } catch (error) {
      console.warn('[Telemetry] PostHog capture failed', error);
    }
  }
  ```
- Preserve console logging in dev mode for debugging.
- Add guardrails for very large payloads (>200KB) to avoid dropped events—strip nested objects or send IDs only.

### 3.5 Event Taxonomy & Mapping
- Adopt a consistent naming pattern: `entity_action[_qualifier]` (e.g., `recipe_impression`, `paywall_opened`, `cook_session_complete`).
- Create `/docs/analytics/event-catalog.md` listing current events, expected properties, and source (client vs server).
- Enrich events with:
  - `source` (`client`, `edge_function`, `superwall_sdk`).
  - `app_build` (from `Constants.expoConfig.version`).
  - `is_pro` (from auth store).
  - **For Superwall events**: `placement` (e.g., `upgrade_pro`), `paywall_reason` (e.g., `quota_exceeded`), `superwall_result` (e.g., `completed`, `cancelled`).
- Map PostHog properties to Supabase IDs for joinability (user_id, recipe_id, session_id).

### 3.6 Superwall Paywall Instrumentation
- With the Superwall SDK in place, instrument paywall events via `usePlacement` callbacks in screens that trigger paywalls:
  - **`app/(tabs)/create.tsx`** (quota-gated recipe generation):
    ```ts
    const { registerPlacement } = usePlacement({
      onPresent: (info) => logTelemetry('paywall_presented', { placement: 'upgrade_pro', ...info }),
      onDismiss: (_, result) => logTelemetry('paywall_dismissed', { placement: 'upgrade_pro', result }),
      onError: (e) => logTelemetry('paywall_error', { placement: 'upgrade_pro', message: e.message }),
    });

    // When quota exhausted:
    logTelemetry('paywall_gate_triggered', { placement: 'upgrade_pro', reason: 'quota_exceeded' });
    await registerPlacement({ placement: 'upgrade_pro' });
    ```
  - **`app/settings/index.tsx`** (upgrade button):
    ```ts
    const { registerPlacement } = usePlacement({
      onDismiss: (_, result) => logTelemetry('upgrade_flow_dismissed', { placement: 'upgrade_pro', result }),
    });
    ```
- Capture:
  - `paywall_presented` { placement, ...info }
  - `paywall_dismissed` { placement, result }
  - `paywall_error` { placement, message }
  - `paywall_gate_triggered` { placement, reason }
  - `upgrade_flow_dismissed` { placement, result }
- **SuperwallIdentityBridge events** (in `contexts/SuperwallIdentityBridge.tsx`):
  - `superwall_user_identified` { user_id }
  - `superwall_user_reset` {}
- Optionally create `services/superwallTelemetry.ts` helper to standardize event mapping and enrich paywall events with `source: 'superwall_sdk'` and `is_pro` from auth store.
- Tag paywall sessions with `posthog.sessionId` for cross-device analysis.

### 3.7 Backend & Edge Functions
- Use `posthog-node` in Supabase Edge Functions to emit server-side events (checkout webhook, quota enforcement, push notifications).
  ```bash
  npm install posthog-node --save
  ```
- Store the PostHog server API key as a Supabase secret; never ship it to clients.
- Emit events like `checkout_session_created`, `subscription_sync_success`, `push_notification_sent` with metadata (user_id, plan, payload hashes).
- Consider batching or using PostHog's `/batch/` API if functions run in tight loops.

### 3.8 Advanced Features (Optional Phases)
- **Session Replay**: Enable once privacy guardrails (redaction, opt-out toggle in Settings) are ready.
- **Feature Flags/A/B Testing**: After baseline telemetry is stable, use PostHog flags to drive Superwall variants (e.g., pricing tests).
- **Funnels & Cohorts**: Build dashboards for recipe engagement, quota hits, conversion, retention.
- **Ingestion to Supabase**: Optionally forward PostHog events to Supabase via webhooks for internal tooling.

---

## 4. Implementation Phasing

### Phase 0 – Preparation (1 day)
- ✅ Confirm PostHog project/environments, API keys, user roles.
- ✅ Decide on event naming taxonomy, required props, PII policy.
- ✅ Document privacy posture (session replay opt-in/out).

### Phase 1 – Client Foundation (2-3 days)
1. Add dependencies + config plugin.
2. Build `services/posthog.ts` and update `logTelemetry`.
3. Initialise PostHog in `app/_layout.tsx` with identify/reset hooks.
4. Smoke test in dev (React Native Debugger) to verify events reaching PostHog.

### Phase 2 – Event Coverage & Superwall Hooks (3-4 days)
1. Instrument `SuperwallIdentityBridge` for user identify/reset events.
2. Add `usePlacement` callbacks in `app/(tabs)/create.tsx` (quota-gated paywall) and `app/settings/index.tsx` (upgrade button).
3. Ensure `RecipeAnalytics` events include consistent properties (`recipe_title`, `tab`, `position`, etc.).
4. Add guard to avoid duplicate impressions (already handled) and verify dedupe works post-integration.
5. Update docs with event catalog + dashboards.

### Phase 3 – Backend & Reliability (2-3 days)
1. Wire `posthog-node` in Stripe and push notification Edge Functions.
2. Add retry/backoff (PostHog SDK handles limited buffering; wrap in try/catch).
3. Configure health monitors (PostHog ingestion alerts, Supabase logs).

### Phase 4 – Enhancements (as needed)
- Enable session replay for targeted cohorts.
- Roll out feature flags for Superwall A/B tests (price points, CTA copy).
- Automate funnel dashboards for recipe generation → paywall → conversion journey.

---

## 5. Privacy, Security & Compliance
- Do not send PII (email, full name) without hashing; prefer `user_id` and `email_hash`.
- Redact recipe prompt content if it may contain sensitive data; send derived metadata (length, tags).
- Provide an in-app toggle to opt out of analytics/session replay (`settings/privacy`).
- Ensure GDPR/CCPA compliance: implement data deletion hook that calls `posthog.deleteUser(userId)`.
- Limit PostHog access to the growth/analytics team via SSO.

---

## 6. Testing & Observability
- Unit tests for `logTelemetry` to ensure it does not throw without PostHog (mock client).
- Add an optional Jest mock for PostHog to keep existing tests passing (`__mocks__/posthog-react-native.ts`).
- Manual QA checklist:
  - Track recipe impression/action flows while offline → ensure events flush on reconnect.
  - Superwall paywall trigger → confirm `superwall_*` events appear with correct properties.
  - Logout/login → verify anonymous vs identified IDs in PostHog.
- Build dashboards:
  - **Paywall Funnel**: `superwall_paywall_presented` → `checkout_started` → `checkout_success`.
  - **Engagement**: `recipe_impression` → `recipe_view` → `cook_session_complete`.
  - **Quota Pressure**: `quota_limit_hit` vs upgrades.

---

## 7. Risks & Mitigations
- **SDK size/perf impact**: PostHog adds native code; profile app size. Mitigate via code splitting and disabling unused features (autocapture, screen recording) until needed.
- **Event schema drift**: Without documentation, properties diverge. Maintain an event catalog and add TypeScript helpers for event payloads.
- **Superwall event telemetry**: Ensure unified naming convention for `usePlacement` callbacks across all paywall entry points. All paywall events should use consistent `placement`, `reason`, `result` properties.
- **Network failures**: Rely on PostHog queue with offline storage; set `flushAt`/`flushInterval` to balance battery vs timeliness.
- **Data privacy**: Run a DPA with PostHog, disable client-side recording until opt-in UI ships.

---

## 8. Deliverables
1. Updated code (`services/posthog.ts`, `utils/telemetry.ts`, bootstrap hooks).
2. `docs/analytics/event-catalog.md` + this plan living in `docs/OVERVIEW`.
3. PostHog dashboard templates (paywall funnel, recipe engagement).
4. Monitoring/alerting runbook for ingestion failures.

Once Phase 2 is complete, the Superwall integration plan can reference PostHog events for conversion tracking, and growth experiments can start using PostHog feature flags to test pricing, messaging, or paywall entry points.
