# Contributing Guidelines

## Pre-Commit Checklist

Before committing code, ensure:

- [ ] Code compiles (`tsc --noEmit` or check TypeScript errors in IDE)
- [ ] All tests pass (`npm test`)
- [ ] No lint errors
- [ ] Import checks pass (`npm run check:imports`)
- [ ] New features have tests (if business-critical)

## Writing Good Tests

### Test What Matters
✅ **DO test**:
- Money calculations and billing
- Data validation and sanitization
- Critical user flows (sign up, payment)
- Edge cases (empty data, null values)
- Business logic and calculations

❌ **DON'T test**:
- Implementation details (test "what", not "how")
- Third-party library internals
- Framework behavior (React, Expo)

### Test Structure
```typescript
describe('FeatureName', () => {
  beforeEach(() => {
    // Setup: Clear mocks, reset state
  });

  it('should do something specific', () => {
    // Arrange: Set up test data
    // Act: Call the function/trigger action
    // Assert: Verify the result
  });
});
```

## Development Workflow

### Starting Work
1. Run `npm test` to check baseline test status
2. Create a branch for your changes
3. Make changes incrementally with tests

### While Coding
- Use `npm run test:watch` to see test results as you code
- Write tests alongside code (especially for critical paths)
- Fix failing tests before moving on

### Before Committing
1. Run full test suite: `npm test`
2. Check for TypeScript errors
3. Verify import restrictions: `npm run check:imports`
4. Review your changes

## Test Commands

```bash
# Full test suite
npm test

# Watch mode (reruns on file changes)
npm run test:watch

# Specific test file
npm test services/__tests__/recipeGeneration.test.ts

# Tests matching pattern
npm test -- --testNamePattern="billing"

# Coverage report
npm run test:coverage

# Only test changed files
npm run test:changed
```

## Getting Help

If tests are failing and you're not sure why:
1. Read the error message carefully
2. Check if the test itself has an issue
3. Ask for help - test failures are usually faster to fix with assistance than debugging in production

## Test Categories

### 🔴 Critical Tests (Must Always Pass)
- Billing and payment processing
- Money calculations
- User authentication
- Data integrity

### 🟡 Important Tests (Should Pass)
- Data validation
- Formatting utilities
- Analytics tracking
- API integrations

### 🟢 Nice to Have (Can Fail Temporarily)
- UI component rendering
- Edge cases
- Performance optimizations








