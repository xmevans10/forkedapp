# FYP Algorithm Launch Checklist

## Pre-Launch (Week 1)

### Database Setup
- [ ] Review all 4 migrations (030-033)
- [ ] Test migrations on staging database
- [ ] Verify all indexes are created:
  - [ ] `users_allergens_idx`
  - [ ] `recipes_health_score_idx`
  - [ ] `engagement_events_user_id_idx`
  - [ ] `creator_quality_engagement_rate_idx`
  - [ ] `user_preferences_muted_ingredients_idx`
- [ ] Backup production database
- [ ] Apply migrations to production in maintenance window

### Code Deployment
- [ ] Pull latest code with all FYP services
- [ ] Verify compilation:
  ```bash
  npm run build
  # Check for no TypeScript errors
  ```
- [ ] Run linting:
  ```bash
  npm run lint
  # Should show 0 errors
  ```
- [ ] Verify test suite (if exists):
  ```bash
  npm test -- services/recommendation/
  ```
- [ ] Deploy to production (behind feature flag, disabled by default)

### Feature Flags Setup
- [ ] Create feature flags in your flag system:
  - [ ] `fyp_algorithm_enabled` (percentage flag, default 0%)
  - [ ] `fyp_algorithm_use_v1` (boolean flag, default true)
- [ ] Verify feature flag can be toggled
- [ ] Test that `fyp_algorithm_enabled = 0%` routes to recency feed

### Monitoring Setup
- [ ] Create Grafana dashboard with:
  - [ ] `fyp_feed_requests_per_minute`
  - [ ] `fyp_ranking_latency_p50/p95/p99`
  - [ ] `fyp_error_rate`
  - [ ] `fyp_fallback_rate`
  - [ ] `fyp_saves_per_1k_impressions`
  - [ ] `fyp_cooks_per_1k_impressions`
- [ ] Set up alerts:
  - [ ] Error rate > 1% → Page oncall
  - [ ] Latency p95 > 2000ms → Page oncall
  - [ ] Fallback rate > 5% → Page oncall
- [ ] Create Looker/Analytics dashboard for daily metrics
- [ ] Set up Slack notifications for key metrics

### Documentation Review
- [ ] Read `FYP_IMPLEMENTATION_SUMMARY.md`
- [ ] Read `docs/FYP_ROLLOUT_PLAN.md`
- [ ] Read `docs/FYP_ALGORITHM_IMPLEMENTATION.md`
- [ ] Create runbook for:
  - [ ] How to increase/decrease traffic
  - [ ] How to kill switch if needed
  - [ ] How to debug scoring issues
  - [ ] How to check engagement event volume

### Testing (Shadow Mode)
- [ ] Enable `fyp_algorithm_enabled = 0%` (no user traffic)
- [ ] Run test suite to generate sample feeds
- [ ] Verify ranking scores are in expected range (0-1)
- [ ] Check engagement event logging:
  ```sql
  SELECT COUNT(*) FROM engagement_events WHERE created_at > NOW() - interval '1 hour';
  ```
- [ ] Spot-check ranking decisions manually (debug endpoints)
- [ ] Compare v1 ranking vs v0 (recency) on sample cohort
- [ ] Monitor error logs for issues

### Load Testing
- [ ] Simulate peak load (target: <500ms p95)
- [ ] Generate 1000 concurrent FYP requests
- [ ] Check database connection pool
- [ ] Monitor CPU/memory on app server

### Team Alignment
- [ ] Brief product team on algorithm + metrics
- [ ] Brief support team on new engagement_events table
- [ ] Brief data warehouse team on event logging
- [ ] Identify oncall engineer for launch day

---

## Launch Day (Phase 1: Shadow Mode)

### Pre-Canary Checklist
- [ ] Verify all systems healthy (no errors in prod logs)
- [ ] Confirm all team members available (oncall + PMs)
- [ ] Slack channel #fyp-launch created and ready
- [ ] Kill-switch procedure rehearsed and documented

### Enable Shadow Mode (Days 1-3)
- [ ] Keep `fyp_algorithm_enabled = 0%` (no user impact)
- [ ] Run nightly shadow jobs to generate feeds for analysis
- [ ] Compare scoring distribution vs v0
- [ ] Check for data anomalies
- [ ] Verify event logging volume and quality

### Monitoring During Shadow
- [ ] Hourly review of error logs
- [ ] Check database connection pool health
- [ ] Monitor engagement event throughput
- [ ] Verify feature flag can toggle smoothly

### Post-Shadow Review (Days 4-7)
- [ ] Aggregate metrics from shadow week
- [ ] Compare ranking quality vs recency baseline:
  - [ ] Score distribution stats
  - [ ] Creator diversity comparison
  - [ ] Common recipes surfaced
  - [ ] Edge cases / anomalies
- [ ] Pass/fail decision for Phase 2 (canary)
- [ ] Document findings in #fyp-launch

---

## Phase 2: Canary Release (Days 8-14)

### Pre-Canary Setup
- [ ] Verify success criteria defined (see FYP_ROLLOUT_PLAN.md)
- [ ] Set baseline metrics from v0 (recency)
- [ ] Configure A/B test harness with CUPED variance reduction

### Enable Canary (Day 8)
- [ ] Set `fyp_algorithm_enabled = 1%` (1% of users)
- [ ] Monitor metrics every 30 minutes for first 2 hours
- [ ] Check error rate (target: <1%)
- [ ] Check latency p95 (target: <1000ms)
- [ ] Review engagement event logging volume

### Daily Canary Monitoring (Days 8-14)
- [ ] Review daily metrics dashboard
- [ ] Compare primary metrics vs baseline:
  - [ ] Saves per 1k impressions
  - [ ] Cooks per 1k impressions
  - [ ] 7-day retention (early signal)
- [ ] Check guardrails:
  - [ ] Creator diversity maintained
  - [ ] No safety incident spike
  - [ ] Allergen incidents: 0
- [ ] Spot-check user feedback (if available)
- [ ] Verify ranking quality hasn't degraded

### Canary Alerts & Escalation
- **If error rate > 1%**: Investigate immediately, may trigger rollback
- **If latency p95 > 2000ms**: Check ranking pipeline bottleneck
- **If saves decline >10%**: Investigate ranking weights
- **If safety incidents spike**: Investigate quality score component
- **If creator complaints**: Audit diversity enforcement

### Day 14 Go/No-Go Decision
- [ ] Review all success criteria
- [ ] Check: Saves/cooks/retention within -5% of baseline or better
- [ ] Check: 0 safety incidents
- [ ] Check: Latency < 1000ms
- [ ] Check: Error rate < 0.5%
- [ ] Check: Creator diversity maintained/improved
- [ ] **IF ALL PASS**: Proceed to Phase 3 ramp
- [ ] **IF ANY FAIL**: Rollback to v0, investigate root cause

---

## Phase 3: Ramp (Days 15-35)

### Ramp Schedule
- [ ] Days 15-18: `fyp_algorithm_enabled = 5%`
  - [ ] Daily metric checks
  - [ ] Alert thresholds still apply
- [ ] Days 19-24: `fyp_algorithm_enabled = 25%`
  - [ ] 2-day metric check intervals
- [ ] Days 25-28: `fyp_algorithm_enabled = 50%`
  - [ ] 3-day metric check intervals
- [ ] Days 29-35: `fyp_algorithm_enabled = 75%`
  - [ ] Weekly metric summaries

### Ramp Monitoring
- [ ] Update monitoring dashboard to show % breakdown
- [ ] Compare v1 users vs v0 users on all metrics
- [ ] Spot-check ranking quality for different user cohorts
- [ ] Watch for potential issues:
  - [ ] Latency degradation as % increases
  - [ ] Creator diversity changes
  - [ ] New safety concerns
  - [ ] Regional differences

### Escalation During Ramp
- **Minor regression (-3 to -5%)**: Continue ramp, investigate next day
- **Major regression (-10%+)**: Pause ramp, investigate, may rollback
- **Safety concern**: Pause ramp immediately, emergency review
- **Technical issue**: Revert flag to last known good %

---

## Phase 4: Full Rollout (Day 36+)

### Pre-100% Checklist
- [ ] Verify 75% cohort metrics healthy for 5+ days
- [ ] All team trained on monitoring
- [ ] Runbooks updated with v1 context

### Enable Full Rollout
- [ ] Set `fyp_algorithm_enabled = 100%`
- [ ] Monitor intensively for first 24 hours:
  - [ ] Metrics every 30 minutes
  - [ ] Error logs real-time
  - [ ] Database health
- [ ] Send Slack update to team

### Post-Rollout Monitoring
- [ ] Daily metrics reviews for first week
- [ ] Weekly metrics reviews thereafter
- [ ] Begin planning post-launch optimizations:
  - [ ] Weight tuning A/B tests
  - [ ] Cold-start ranker improvements
  - [ ] Contextual bandit setup

---

## Rollback Procedure (If Needed)

**Trigger Conditions**:
- Error rate > 5% for >30 minutes
- Retention drop >10% (if available)
- Safety incident spike
- Unrecoverable latency issue (p95 > 5000ms)

**Immediate Actions** (< 5 min):
1. Set `fyp_algorithm_enabled = 0%`
2. Page oncall engineer + product lead
3. Start incident doc in Slack #incidents
4. Verify users back on v0 (recency feed)

**Investigation** (30-60 min):
1. Check error logs for exceptions
2. Verify database health + query performance
3. Review ranking score distribution
4. Check feature computation for anomalies
5. Validate engagement event table health

**Root Cause Analysis** (varies):
- Database connection issue? Restart pool
- Ranking timeout? Reduce candidate pool size
- Feature computation expensive? Cache longer
- Bad data? Investigate data quality

**Re-Launch** (after fix verified):
1. Deploy fix to staging
2. Run shadow mode again (1 day)
3. Start canary at 1% again
4. Proceed through phases more cautiously

---

## Success Checkpoints

### End of Shadow Mode (Day 7)
- ✅ Algorithm runs cleanly, 0 errors
- ✅ Ranking quality baseline established
- ✅ Event logging working
- ✅ No major anomalies

### End of Canary (Day 14)
- ✅ Primary metrics meet success criteria
- ✅ Guardrails all passing
- ✅ Latency acceptable
- ✅ Creator diversity maintained
- ✅ 0 safety incidents
- ✅ Ready to ramp

### End of Ramp (Day 35)
- ✅ 75% cohort metrics healthy vs v0
- ✅ No increasing latency as traffic grows
- ✅ Team confident in monitoring
- ✅ Ready for 100%

### Post-Rollout (Week 6)
- ✅ 100% of users on v1
- ✅ Metrics stable for 2+ weeks
- ✅ No incidents requiring rollback
- ✅ Begin weight tuning experiments

---

## Contact Information

- **Algorithm Owner**: [Name, email@company.com]
- **On-Call Engineer**: [Rotation link or Slack group]
- **Product Lead**: [Name, email@company.com]
- **Data Science Lead**: [Name, email@company.com]
- **Emergency Escalation**: VP Engineering

## Emergency Contacts

- **Slack Channels**: #fyp-launch, #incidents
- **War Room**: [Zoom link or phone bridge]
- **Status Page**: [URL for public updates, if needed]

---

**Last Updated**: [Date]
**Launch Target Date**: [Date]




