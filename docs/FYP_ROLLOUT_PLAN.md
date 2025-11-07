# For You (FYP) Algorithm Rollout Plan

## Overview

This document outlines the phased rollout strategy for the new FYP personalized recommendation algorithm, moving from a recency-based ("newest first") approach to a multi-signal satisfaction-optimized ranking system.

## Success Metrics

### Primary Metrics (North Star)

- **Session-Level Satisfied Time**: Average engaged session duration
- **7-Day Retention**: % users active on day 7 post-visit
- **Saves per 1k Impressions**: High-intent engagement signal
- **Cooks per 1k Impressions**: Conversion to real-world action

### Guardrail Metrics (Quality & Safety)

- **Creator Diversity (Gini Index)**: Ensure content doesn't concentrate on few creators
- **Topic Diversity**: % of sessions with 3+ distinct cuisines/meal types
- **Safety Incident Rate**: Reports per 1k impressions (target: <2)
- **Allergen Incident Rate**: Users reporting allergen exposure (target: 0)

### Engagement Metrics

- **Like Rate**: Likes per 1k impressions
- **Comment Rate**: Comments per 1k impressions
- **Share Rate**: Shares per 1k impressions
- **Skip Rate**: Cards swiped past without engagement (target: decrease)

### Creator Health

- **New Creator Win Rate**: % of impressions going to creators <30 days old
- **Creator Retention**: % creators active in month N vs month N+1
- **Exposure Distribution**: Ratio of top 10% creators' impressions vs bottom 50%

## Rollout Strategy

### Phase 1: Shadow Mode (Days 1-7)

**Objective**: Validate algorithm quality and monitor for regressions without impacting users

- Deploy v1 FYP algorithm in parallel
- Log all ranking decisions and scores
- Compare with production (recency-based) feed
- Monitor latency, error rates, cold-start performance
- **No Traffic**: Algorithm runs offline for analysis

**Actions**:
1. Deploy recommendation services to production (gated behind feature flag)
2. Run nightly job to generate FYP feeds for 1% of users (cached, not served)
3. Compare ranking distribution vs recency baseline
4. Check for data quality issues, anomalies

### Phase 2: Canary Release (Days 8-14)

**Objective**: Release to small % of users, monitor production behavior

- Release to 1% of users randomly selected
- Monitor core metrics vs control group (99% on recency)
- Alert thresholds:
  - Skip rate +20%
  - Retention -15%
  - Safety incidents >5 per day
- Maintain ability to kill switch if guardrails fail

**Actions**:
1. Enable feature flag for 1% of users by region/cohort
2. Instrument session-level A/B test with CUPED variance reduction
3. Daily metric reviews with oncall engineer
4. Prepare rollback plan if major regressions detected

### Phase 3: Ramp (Days 15-35)

**Objective**: Gradually increase exposure while validating positive results

**Ramp Schedule**:
- Day 15-18: 5% of users
- Day 19-24: 25% of users
- Day 25-28: 50% of users
- Day 29-35: 75% of users

**Metrics Checks (Every 2-3 days)**:
- Primary metrics: Should match or beat recency baseline
- Guardrails: No regressions
- Creator health: Verify diversity maintained or improved

### Phase 4: Full Rollout (Day 36+)

**Objective**: 100% of users on new FYP algorithm

- Sunset feature flag, make v1 default
- Keep recency endpoint for comparison/debugging
- Establish nightly model retraining + bandit weight updates

## Technical Controls

### Feature Flags

```
fyp_algorithm_enabled: % traffic to receive personalized ranking
  Type: percentageFlag
  Default: 0
  Stages: [0, 1, 5, 25, 50, 75, 100]

fyp_algorithm_use_v1: Use new algorithm vs fallback
  Type: booleanFlag
  Default: true
  Fallback: recency-based feed (getRecipeFeedRecency)
```

### Guardrail Alerts

Set up monitoring for:

| Metric | Alert Threshold | Action |
|--------|-----------------|--------|
| Safety reports/1k impressions | >5 | Page oncall, investigate |
| Allergen incidents/day | >0 | Page oncall, emergency review |
| P95 latency (FYP generation) | >2000ms | Investigate ranker bottleneck |
| Error rate (ranking) | >1% | Fallback to recency |
| Session retention drop | -15% vs baseline | Kill switch to recency |

### Kill Switch Procedure

If primary metrics regress significantly:

1. Set `fyp_algorithm_enabled` to 0 (revert to recency)
2. Page oncall engineer + product lead
3. Investigate root cause (ranker weights, candidate generation, data quality)
4. Post-mortem within 24 hours
5. Fix and re-test in shadow mode before relaunch

## Success Criteria (End of Canary Phase)

To proceed to Phase 3 ramp, verify:

- [ ] Saves per 1k impressions ≥ recency baseline (or within -5%)
- [ ] Cooks per 1k impressions ≥ recency baseline (or within -5%)
- [ ] 7-day retention ≥ recency baseline (or within -3%)
- [ ] No safety incidents attributed to algorithm
- [ ] P95 latency < 1000ms
- [ ] Error rate < 0.5%
- [ ] Creator diversity (Gini) ≥ recency baseline (more diverse = good)
- [ ] New creator win rate > recency baseline (algorithm surfaces new creators)

## Metrics Dashboard

Create a Grafana/Looker dashboard tracking:

### Real-Time (Updated every 5 min)

- Requests/min to FYP endpoint
- P50, P95, P99 latency
- Error rate (exceptions, fallbacks)
- Feature flag exposure %

### Hourly

- Impressions by algorithm version (v1 vs recency)
- Engagement rates (save/cook/like) by cohort
- Top creators, cuisines, meal types

### Daily

- Retention metrics (session count, DAU/MAU)
- Quality metrics (skips, negative feedback)
- Creator diversity distribution
- New creator exposure %
- Safety incident count

### Weekly

- Cumulative saves, cooks, likes
- User satisfaction (from post-cook surveys)
- Ranker performance (calibration, score distribution)
- A/B test statistical significance

## Post-Rollout Operations

### Nightly Jobs

1. **Engagement Cache Update** (11 PM UTC)
   - Compute cached likes/saves/remixes/views for recipes table
   - Update `creator_quality` aggregates
   - Duration: ~10-15 min

2. **Embedding Refresh** (2 AM UTC)
   - Re-train recipe/user embeddings if data volume warrants
   - Compute new user cohorts
   - Duration: ~30 min

3. **Bandit Weight Tuning** (4 AM UTC)
   - Update ranker weights based on contextual bandit results
   - A/B test winner becomes new baseline
   - Duration: ~5 min

### Weekly Tasks

- Review top/bottom performers (creators, cuisines, recipes)
- Audit safety flags and report resolutions
- Update exploration pool with cold-start recipes
- Spot-check ranking scores for outliers

### Monthly Tasks

- Full model retraining (if data distribution shifts)
- Competitive feature audit (compare vs Instagram/TikTok)
- Creator interview cohort study (sample of top/emerging creators)
- Experiment design review for next iteration

## Experimentation Roadmap

### Post-Launch Optimizations (Weeks 6-12)

1. **Weight Tuning**
   - A/B test different weights for engagement/personalization/freshness components
   - Use contextual bandit to learn optimal weights online
   - Expected uplift: 3-8% on satisfaction metrics

2. **Cold-Start Improvements**
   - Dedicated cold-start ranker for new users (first 50 impressions)
   - Aggressive exploration phase
   - Expected: faster initial retention curve

3. **Session Sequencing**
   - Test different exploration ratios (currently 15%)
   - Test interleaving pattern (currently 3:1 familiar:exploration)
   - Expected: better long-term engagement

4. **Diversity Constraints**
   - Test impact of varying max consecutive same-creator
   - Test cuisine diversity enforcement
   - Expected: improved creator retention

### Next Iteration Candidates (Weeks 13+)

- Time-of-day contextual ranking (breakfast recipes at 8 AM)
- Weather/seasonality integration
- Real-time trending boost (viral recipes)
- Collaborative filtering (co-engagement patterns)
- Microlearning feedback loop (quick satisfaction surveys)

## Rollback Plan

### Scenarios

| Scenario | Action |
|----------|--------|
| Latency >2s, errors >1% | Revert to recency immediately |
| Safety incident spike | Kill switch + investigation |
| Retention drops >10% | Kill switch + post-mortem |
| Creator complaints (fairness) | Pause, audit diversity scores |

### Procedure

1. **Immediate** (< 5 min)
   - Set `fyp_algorithm_enabled = 0`
   - Alert oncall engineer + product
   - Start post-mortem incident doc

2. **Investigation** (30-60 min)
   - Review error logs, metric dashboard
   - Check ranking score distribution
   - Validate data quality (engagement events table)

3. **Fix & Retest** (varies)
   - Fix root cause
   - Deploy shadow mode again
   - Iterate on fix until valid

4. **Re-Launch** (when ready)
   - Start at 1% again
   - Tighter monitoring for 48 hours
   - Proceed with caution through ramp phases

## FAQ

**Q: Why not use ML model from day 1?**
A: Rule-based ranker is interpretable, debuggable, and ship-able in weeks. ML models need significant data collection + training time.

**Q: How do we avoid filter bubbles?**
A: Exploration ratio (15%), diversity constraints on creators/cuisines, user controls to mute topics.

**Q: What if a user doesn't want personalization?**
A: User preference: "Diversity Preference" slider (High/Balanced/Low) or toggle exploration mode entirely.

**Q: Can creators game the algorithm?**
A: Quality score penalizes low originality, high report counts, safety flags. Verify against ground truth + audit high-engagement recipes.

**Q: How do we measure "satisfaction"?**
A: Proxy: saves + cooks + cook completion rate. Explicit: post-cook survey (1-5 rating) on random 5% of cooked recipes.

## Contact & Escalation

- **Algorithm Owner**: [Name, team@company.com]
- **On-Call**: [Rotation link]
- **Product Lead**: [Name, product@company.com]
- **Escalation**: VP Engineering if major regression

---

**Last Updated**: [Date]
**Next Review**: 2 weeks post-full-rollout (Week 38)




