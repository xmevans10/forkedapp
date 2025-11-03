# Testing & Quality

## Test Infrastructure Status

- ✅ Jest configured for Expo 54 Winter architecture (ESM support)
- ✅ All 18 test suites can now load successfully
- ✅ 92+ tests passing (79% pass rate)
- ⚠️ 14 test suites need attention (real bugs, not infrastructure)
- 📝 See `../../TESTING/JEST_EXPO54_FIX.md` for configuration details

## Automated Tests (Current Coverage)

| Layer | Files | Focus |
| --- | --- | --- |
| Root utilities | `__tests__/analytics.test.ts`, `__tests__/formatting.test.ts`, `__tests__/recipeTokens.test.ts`, `__tests__/imports.test.ts` | Analytics event helpers, formatting utilities, design tokens, dependency import smoke test. |
| Services | `services/__tests__/auth.test.ts`, `recipeGeneration.test.ts`, `recipes.test.ts`, `quotaState.test.ts`, `configModels.test.ts` | Supabase auth mocks, recipe generation flow, feed/draft operations, quota state behaviour, config validation. |
| Stores | `stores/__tests__/recipeStore.test.ts`, `stores/__tests__/authStore.test.ts` | Recipe store generation success path, auth store initialisation/session handling. |
| Utils | `utils/__tests__/validation.test.ts` | Recipe sanitisation/validation edge cases. |
| Components | `components/recipe/__tests__/DifficultyDots.test.tsx`, `ServingsScaler.test.tsx` | UI component rendering tests. |
| **Screens (Hook Order Regression)** | **`app/user/__tests__/[username].test.tsx`**, **`app/recipe/__tests__/[id].test.tsx`**, **`app/followers-following/__tests__/[userId].test.tsx`**, **`app/(tabs)/__tests__/profile.test.tsx`**, **`app/(tabs)/__tests__/cookbook.test.tsx`** | **Redirect guards, conditional hook execution, loading → loaded → error state transitions, tab switches, pagination, dependency changes.** |
| **Custom Hooks** | **`hooks/__tests__/useProfileData.test.ts`**, **`hooks/__tests__/useDrafts.test.ts`**, **`hooks/__tests__/useRecipeCounts.test.ts`** | **Guarded data fetches, error handling, refetch callbacks, state composition, userId changes.** |

## Test Execution Commands

```bash
# Full test suite
npm test

# Watch mode (reruns on file changes)
npm run test:watch

# Specific test file
npm test services/__tests__/recipeGeneration.test.ts

# Tests matching pattern
npm test -- --testNamePattern="hook order|redirect"

# Coverage report
npm run test:coverage

# Only test changed files (in git)
npm run test:changed

# Screen component tests only
npm test -- --testNamePattern="Screen.*Hook Order"

# Custom hooks tests only
npm test -- --testNamePattern="Hook.*Guarded"
```

## Testing Workflow

### Daily Development
- Run `npm test` before starting work to ensure baseline
- Use `npm run test:watch` while coding to see failures immediately
- Before committing, run `npm test -- --testNamePattern="hook order"` to verify no regressions

### When Adding New Screens or Hooks
1. Check if component uses early returns before all hooks are declared
2. If yes, follow the pattern in `app/user/[username].tsx`:
   - Compute guard condition early (e.g., `isViewingOwnProfile`)
   - Ensure ALL hooks run unconditionally
   - Move early return/guard after hook section
3. Add regression tests covering:
   - Hook order consistency (rerenders with same/different props)
   - Guarded data fetches (null checks before API calls)
   - State transitions (loading → loaded → error)

### Test Priority
1. **🔴 Critical**: Billing, money handling, payment processing
2. **🟡 Important**: Data validation, formatting, analytics tracking, hook order regressions
3. **🟢 Nice to have**: UI component rendering, edge cases

## What's Missing

- ~~No screen/component-level tests with React Native Testing Library~~ ✅ **Added: 5 screen tests + test utilities**
- ~~No hook order validation~~ ✅ **Added: Regression tests covering conditional hook execution**
- No integration tests hitting real Supabase (existing tests rely on heavy mocking).
- No end-to-end coverage (Detox/Appium/EAS) for sign-in → create → publish flows.
- `bot` scripts and Supabase Edge Functions have no automated validation.

## Quality Tooling

- `check:imports` catches deprecated/forbidden modules before merging.
- Strict TypeScript configuration surfaces many type issues, though services still rely on `any` in spots.
- **ESLint rule `react-hooks/rules-of-hooks`** enabled and catches violations at lint time.
- Telemetry (`utils/telemetry`) and Sentry (when configured) provide runtime visibility but are console-only by default.
- Manual QA evidence is stored under `qa-evidence/` (screenshots, reports) indicating heavy manual verification.

## Recommendations

1. **UI Tests** – ✅ **Added for key screens (profile, recipe detail, followers, cookbook)** – More coverage for feed, create, notifications as needed.
2. **Integration Layer** – Mock Supabase via MSW or spin up a test project to exercise recipes/notifications/entitlements end-to-end.
3. **E2E Automation** – Implement Detox smoke tests to cover sign-up, recipe generation, publishing, remixing.
4. **CI Pipeline** – Establish GitHub Actions to run `npm test`, `npm run check:imports`, and `tsc --noEmit`.
5. **Coverage Tracking** – Enable Jest coverage reports to monitor improvements (especially around quota/store logic).
6. **Bot Scripts** – Add lightweight tests or dry-run mode for `bot-api-server` and `bot-recipe-generator-v2` to avoid production regressions.

## Hook Order Violation Prevention

**Common Pattern that Causes Violations:**
```typescript
export default function MyScreen() {
  const user = useAuthStore().user;

  if (!user) return null; // ❌ WRONG: Early return before other hooks

  const data = useProfileData(user.id);
  const [ expanded, setExpanded ] = useState(false);
  // ...
}
```

**Correct Pattern:**
```typescript
export default function MyScreen() {
  const user = useAuthStore().user;
  const isUnauthenticated = !user;

  // ✅ All hooks run unconditionally
  const data = useProfileData(user?.id);
  const [ expanded, setExpanded ] = useState(false);

  // Guard logic after all hooks
  if (isUnauthenticated) return null;
  // ...
}
```

See `app/user/[username].tsx` for a production example.
