# Sentry Setup Instructions

## ⚠️ Action Required: Get Sentry DSN

Sentry is installed but needs configuration. Follow these steps:

### Step 1: Create Sentry Account
1. Go to https://sentry.io/signup/
2. Sign up (free tier available)
3. Create an organization

### Step 2: Create Project
1. In Sentry dashboard, click "Create Project"
2. Select platform: **React Native**
3. Set alert frequency (default is fine)
4. Name your project: "Forked"
5. Click "Create Project"

### Step 3: Get DSN
1. After project creation, you'll see setup instructions
2. Copy the **DSN** (looks like: `https://abc123@o123456.ingest.sentry.io/123456`)
3. Save it securely

### Step 4: Add DSN to App
Add to `app.json` under `extra`:

```json
{
  "expo": {
    "extra": {
      "GEMINI_API_KEY": "...",
      "SUPABASE_URL": "...",
      "SUPABASE_ANON_KEY": "...",
      "SENTRY_DSN": "https://your-dsn-here@sentry.io/project-id"
    }
  }
}
```

### Step 5: Initialize in App
Already done! Sentry initializes automatically in `app/_layout.tsx`.

---

## What Sentry Tracks

✅ **Crashes**: Native and JavaScript crashes  
✅ **Errors**: Unhandled exceptions and promise rejections  
✅ **Performance**: Screen load times, API calls, slow operations  
✅ **Breadcrumbs**: User actions before errors (navigation, clicks, API calls)  
✅ **User Context**: Which users experienced errors (privacy-safe)  

---

## Testing Sentry

After adding DSN, test it works:

```typescript
// In any component, trigger a test error:
import { captureMessage } from '@services/sentry';

captureMessage('Sentry test message', 'info');
```

Check your Sentry dashboard - the message should appear within seconds.

---

## Best Practices

### 1. Set User Context on Login
```typescript
import { setSentryUser, clearSentryUser } from '@services/sentry';

// On login:
setSentryUser(user.id, user.email, user.username);

// On logout:
clearSentryUser();
```

### 2. Add Breadcrumbs for Key Actions
```typescript
import { addBreadcrumb } from '@services/sentry';

// When user creates recipe:
addBreadcrumb('recipe', 'Recipe created', {
  recipeId: recipe.id,
  recipeTitle: recipe.title
});
```

### 3. Wrap Critical Operations
```typescript
try {
  await riskyOperation();
} catch (error) {
  captureException(error, {
    operation: 'riskyOperation',
    userId: user.id
  });
}
```

---

## Production Considerations

### Reduce Sample Rates
In production, reduce tracing to 10%:

```typescript
// services/sentry.ts
tracesSampleRate: __DEV__ ? 1.0 : 0.1,
```

### Filter Sensitive Data
Update `beforeSend` hook to redact:
- User passwords
- API keys
- Personal information

### Set Up Alerts
In Sentry dashboard:
1. Go to Alerts > Create Alert
2. Set conditions (e.g., "error count > 10 in 1 hour")
3. Configure notifications (email, Slack, etc.)

---

## Cost Management

**Free Tier** (sufficient for MVP):
- 5,000 errors/month
- 10,000 performance transactions/month
- 1 GB attachment storage
- 30 days data retention

**Upgrade** when you exceed limits or need:
- More retention (90+ days)
- More team members
- Advanced features (custom alerts, data scrubbing)

---

## Documentation

- Sentry React Native Docs: https://docs.sentry.io/platforms/react-native/
- Performance Monitoring: https://docs.sentry.io/platforms/react-native/performance/
- Source Maps: https://docs.sentry.io/platforms/react-native/sourcemaps/

---

**Next Steps After Setup**:
1. Add DSN to app.json
2. Rebuild app (`npx expo start --clear`)
3. Trigger test error
4. Verify in Sentry dashboard
5. Set up alerts



