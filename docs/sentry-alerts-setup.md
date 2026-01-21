# Sentry Alerts Setup Guide

This guide explains how to configure Sentry alerts for error rate thresholds and performance degradation.

## Accessing Sentry Dashboard

1. Navigate to [sentry.io](https://sentry.io) and log in
2. Select your organization: **forked-app**
3. Select your project: **forked-app**

## Setting Up Alerts

### 1. Error Rate Alerts

**Path**: Alerts → Create Alert

#### Critical Error Rate Alert
- **Name**: "High Error Rate - Critical"
- **Conditions**:
  - When the number of events in an issue is greater than **100** in **1 hour**
  - OR when the number of events in an issue is greater than **500** in **24 hours**
- **Actions**: 
  - Send email notification
  - Send Slack notification (if configured)
  - Send PagerDuty alert (if configured)

#### Warning Error Rate Alert
- **Name**: "Elevated Error Rate - Warning"
- **Conditions**:
  - When the number of events in an issue is greater than **50** in **1 hour**
  - OR when the number of events in an issue is greater than **200** in **24 hours**
- **Actions**: 
  - Send email notification

### 2. Performance Degradation Alerts

**Path**: Performance → Alerts → Create Alert

#### Slow Recipe Generation Alert
- **Name**: "Recipe Generation Performance Degradation"
- **Conditions**:
  - Transaction: `recipe_generation`
  - When the p95 latency is greater than **10 seconds**
  - OR when the p99 latency is greater than **20 seconds**
- **Actions**: 
  - Send email notification
  - Send Slack notification

#### Slow Image Generation Alert
- **Name**: "Image Generation Performance Degradation"
- **Conditions**:
  - Transaction: `image_generation`
  - When the p95 latency is greater than **30 seconds**
  - OR when the p99 latency is greater than **60 seconds**
- **Actions**: 
  - Send email notification
  - Send Slack notification

#### Slow API Calls Alert
- **Name**: "API Call Performance Degradation"
- **Conditions**:
  - Transaction: `gemini_api_call` OR `flux_api_call`
  - When the p95 latency is greater than **15 seconds**
  - OR when the p99 latency is greater than **30 seconds**
- **Actions**: 
  - Send email notification

### 3. Crash-Free Session Alerts

**Path**: Releases → [Version] → Alerts → Create Alert

#### Low Crash-Free Rate Alert
- **Name**: "Low Crash-Free Session Rate"
- **Conditions**:
  - When crash-free session rate is less than **95%** in **1 hour**
  - OR when crash-free session rate is less than **97%** in **24 hours**
- **Actions**: 
  - Send email notification
  - Send Slack notification

### 4. New Issue Alerts

**Path**: Issues → Alerts → Create Alert

#### Critical New Issues Alert
- **Name**: "New Critical Issues"
- **Conditions**:
  - When a new issue is created with level **error** or **fatal**
  - AND the issue affects more than **10 users** in **1 hour**
- **Actions**: 
  - Send email notification
  - Send Slack notification

## Alert Configuration Steps

1. **Navigate to Alerts**:
   - Go to Settings → Alerts → Create Alert
   - Or use the "Create Alert" button in the Issues/Performance dashboard

2. **Configure Alert Conditions**:
   - Select the metric (error count, latency, crash-free rate, etc.)
   - Set thresholds based on the recommendations above
   - Choose time window (1 hour, 24 hours, etc.)

3. **Set Up Notifications**:
   - **Email**: Automatically configured for project members
   - **Slack**: 
     - Go to Settings → Integrations → Slack
     - Connect your Slack workspace
     - Select channels for different alert types
   - **PagerDuty** (optional):
     - Go to Settings → Integrations → PagerDuty
     - Connect your PagerDuty account
     - Configure escalation policies

4. **Test Alerts**:
   - Use the "Test Alert" button to verify notifications work
   - Check that team members receive alerts correctly

## Recommended Alert Thresholds Summary

| Alert Type | Metric | Threshold | Time Window |
|------------|--------|-----------|-------------|
| Critical Errors | Event count | > 100 | 1 hour |
| Warning Errors | Event count | > 50 | 1 hour |
| Recipe Generation | p95 latency | > 10s | 1 hour |
| Image Generation | p95 latency | > 30s | 1 hour |
| API Calls | p95 latency | > 15s | 1 hour |
| Crash-Free Rate | Percentage | < 95% | 1 hour |

## Monitoring Best Practices

1. **Review Alerts Weekly**: Check alert effectiveness and adjust thresholds
2. **Triage Issues**: Assign issues to team members based on severity
3. **Track Trends**: Use Sentry's Discover feature to identify patterns
4. **Set Up Dashboards**: Create custom dashboards for key metrics
5. **Regular Reviews**: Schedule weekly reviews of error trends and performance

## Accessing Sentry Data

### Key Views:
- **Issues**: `https://sentry.io/organizations/forked-app/issues/`
- **Performance**: `https://sentry.io/organizations/forked-app/performance/`
- **Releases**: `https://sentry.io/organizations/forked-app/releases/`
- **Users**: `https://sentry.io/organizations/forked-app/users/`
- **Alerts**: `https://sentry.io/organizations/forked-app/alerts/`

### Useful Queries:
- **All Errors**: `is:unresolved`
- **Recipe Generation Errors**: `recipe_generation OR recipeGeneration`
- **Auth Errors**: `authFlow:oauth OR authFlow:google_oauth`
- **Subscription Errors**: `subscriptionSync:true OR subscriptionFetch:true`
- **Performance Issues**: `transaction.duration:>10s`

## Next Steps

1. Set up the alerts listed above
2. Configure Slack/PagerDuty integrations (optional)
3. Test alerts to ensure notifications work
4. Review existing issues and prioritize fixes
5. Set up custom dashboards for monitoring
