# For You (FYP) Algorithm Implementation Guide

## Overview

This document provides a comprehensive guide to the new For You Feed (FYP) personalized recommendation algorithm that has been integrated into Forked. The algorithm replaces the previous "newest first" approach with a multi-signal satisfaction-optimized ranking system.

## Architecture Overview

The FYP system consists of three main stages:

### Stage 1: Candidate Generation (Recall)

Generates ~1000 recipe candidates from multiple sources:

- **User Engagement History** (40%): Recipes similar to what user has saved/liked/cooked
- **Follow Graph** (20%): Recipes from followed users + 2-hop follows
- **Cohort Trending** (20%): Trending recipes within user's dietary/cuisine preference cohort
- **Long-tail Exploration** (15%): Lesser-known recipes for discovery
- **Fallback Recency** (5%): Recent recipes as safety fallback

**Location**: `services/recommendation/recall.ts`

### Stage 2: Ranking & Scoring

Scores candidates using a composite ranking function:

```
score = 0.30*engagement + 0.25*personalization + 0.20*freshness - 0.15*quality_risk + 0.10*diversity
```

**Components**:
- **Engagement**: Probability user will save/cook based on recipe's historical engagement
- **Personalization**: User-recipe fit based on dietary prefs, skill level, cuisine alignment
- **Freshness**: Time decay curve (1-week half-life), newer recipes boosted
- **Quality Risk**: Penalizes recipes with safety flags, high report counts
- **Diversity**: Applied during re-ranking to prevent monotony

**Location**: `services/recommendation/ranker.ts`

### Stage 3: Re-Ranking & Business Logic

Applies session-level optimization rules:

- **Creator Diversity**: Max 2 consecutive recipes from same creator
- **Session Sequencing**: Interleave 3 high-confidence familiar items, then 1 exploration
- **Serendipity Injection**: At least 1 "stretch" item (lower-scored) per screen
- **User Preference**: Respect muted cuisines, ingredients, blocked creators

**Location**: `services/recommendation/ranker.ts`

## Database Schema

### New Tables

#### `engagement_events`

Raw engagement log for FYP training:

```sql
id UUID PRIMARY KEY
user_id UUID (nullable)
recipe_id UUID (nullable)
event_type: 'impression' | 'dwell' | 'save' | 'like' | 'cook' | 'cart' | 'feedback' | 'hide' | 'report'
dwell_time_ms INTEGER (nullable)
feed_position INTEGER (nullable)
feed_tab TEXT (nullable)
satisfaction_rating 1-5 (nullable)
cook_completed_at TIMESTAMPTZ (nullable)
created_at TIMESTAMPTZ
```

#### `creator_quality`

Aggregated creator metrics (updated nightly):

```sql
id UUID PRIMARY KEY
creator_id UUID (unique, indexed)
avg_save_rate NUMERIC
avg_remix_rate NUMERIC
avg_engagement_rate NUMERIC
report_rate NUMERIC
originality_score NUMERIC (0-1)
is_verified BOOLEAN
recipes_count INTEGER
followers_count INTEGER
created_at, updated_at TIMESTAMPTZ
```

#### `user_preferences`

User controls for FYP filtering:

```sql
id UUID PRIMARY KEY
user_id UUID (unique, indexed)
muted_ingredients TEXT[] (GIN indexed)
muted_cuisines TEXT[] (GIN indexed)
muted_creators UUID[] (GIN indexed)
blocked_recipes UUID[]
exploration_mode_enabled BOOLEAN
diversity_preference: 'high' | 'balanced' | 'low'
created_at, updated_at TIMESTAMPTZ
```

### Extended Columns

**Users Table**:
- `allergens TEXT[]`: User allergens for hard filtering
- `skill_level TEXT`: beginner/intermediate/advanced
- `price_sensitivity TEXT`: budget/moderate/premium
- `home_locale TEXT`: User location for local recipes
- `preferred_time_of_day TEXT[]`: breakfast/lunch/dinner/snack/late-night
- `portion_size_preference TEXT`: typical portion size

**Recipes Table**:
- `health_score NUMERIC`: Estimated nutrition score (0-100)
- `seasonality TEXT`: spring/summer/fall/winter
- `ingredient_count INTEGER`: Number of ingredients
- `required_equipment TEXT[]`: Required kitchen equipment
- `cached_likes_count BIGINT`: Nightly cache of engagement
- `cached_saves_count BIGINT`
- `cached_remixes_count BIGINT`
- `cached_views_count BIGINT`
- `report_count INTEGER`: Moderation signal
- `safety_flags TEXT[]`: spam/duplicate/misleading/ai-generated
- `originality_score NUMERIC`: vs. reposts (0-1)

## API Reference

### Main Entry Point

```typescript
// services/recommendation/index.ts

export async function generateFYPFeed(
  userId: UUID | undefined,
  feedSize: number = 20,
  candidatePoolSize: number = 1000
): Promise<UUID[]>
```

Returns array of ranked recipe IDs, ready for display.

**Usage**:

```typescript
import { generateFYPFeed } from '@services/recommendation';

const recipeIds = await generateFYPFeed(currentUserId, 20);
// Fetch full recipe data and render
```

### Feature Computation

```typescript
// services/recommendation/features.ts

export async function getUserFeatures(userId: UUID): Promise<UserFeatureVector>
export async function getRecipeFeatures(recipeId: UUID): Promise<RecipeFeatureVector>
export function computeUserRecipeSimilarity(user, recipe): number
```

### Event Logging

```typescript
// services/recommendation/event-logger.ts

export async function logImpression(userId, recipeId, tab, position)
export async function logDwell(userId, recipeId, tab, position, dwellMs)
export async function logSave(userId, recipeId)
export async function logCook(userId, recipeId, completedAt?)
export async function logFeedback(userId, recipeId, rating, reason?, wouldCookAgain?)
export async function logHide(userId, recipeId, reason?)
export async function logReport(userId, recipeId, reason)
```

### Candidate Generation

```typescript
// services/recommendation/recall.ts

export async function generateCandidates(userId?, poolSize?): UUID[]
export async function recallByUserEngagement(userId, limit?, days?)
export async function recallByFollowGraph(userId, limit?, hops?)
export async function recallByTrending(dietaryPrefs?, cuisinePrefs?, limit?)
export async function recallExploration(excludeIds?, limit?)
```

### Ranking

```typescript
// services/recommendation/ranker.ts

export async function scoreAndRankCandidates(
  userId: UUID | undefined,
  candidateIds: UUID[],
  sessionSize: number = 20
): Promise<UUID[]>

export function sequenceForSession(rankedRecipes, sessionSize, explorationRatio)
export async function reRankForDiversity(rankedRecipes, diversityMode, sessionSize)
```

## Integration with Existing Code

### Updating Hook Usage

The FYP feed can be integrated into `useFeedData` hook:

```typescript
// hooks/useFeedData.ts

if (activeTab === 'foryou') {
  // Old: const recipes = await getRecipeFeed(userId, limit, 0);
  // New:
  const recipeIds = await generateFYPFeed(userId, RECIPES_PER_PAGE);
  // Fetch full recipe data
  const { data: recipes } = await supabase
    .from('recipes')
    .select(...)
    .in('id', recipeIds);
  setFeedRecipes(recipes);
}
```

### Analytics Integration

Existing `RecipeAnalytics` has been extended with FYP signals:

```typescript
import { useRecipeAnalytics } from '@utils/analytics';

const { 
  trackFeedDwell,
  startFeedCardTimer,
  trackPreferenceControl,
  trackSatisfactionFeedback,
} = useRecipeAnalytics();

// Track dwell time on card
const stopTimer = startFeedCardTimer(recipeId, 'foryou', position);
// User scrolls past
stopTimer('scroll_past');

// Track preference control
trackPreferenceControl({
  action: 'mute_cuisine',
  target_type: 'cuisine',
  target_id: 'italian',
  user_id: userId,
  timestamp: Date.now(),
});
```

## Configuration & Tuning

### Ranker Weights

Located in `services/recommendation/ranker.ts`, `computeRankingScore()`:

```typescript
const weights = {
  engagement: 0.30,    // How much recipe's popularity matters
  personalization: 0.25, // How much user-recipe fit matters
  freshness: 0.20,     // How much recency matters
  quality: 0.15,       // How much content quality matters
  diversity: 0.10,     // Diversity bonus impact
};
```

**Tuning Strategy**:
- Increase `engagement` if users prefer "safe" popular recipes
- Increase `personalization` if targeting hyper-personalization
- Increase `freshness` to promote new creators
- Increase `quality` if safety is primary concern

### Exploration Ratio

Located in `services/recommendation/ranker.ts`, `sequenceForSession()`:

```typescript
const explorationRatio = 0.15; // 15% exploration (currently 3:1 familiar:explore)
```

**Guidance**:
- 0.10 (10%): Conservative exploration, repeat visitor focus
- 0.15 (15%): Balanced (default)
- 0.25 (25%): Aggressive exploration, discovery-focused

### Diversity Constraints

Located in `services/recommendation/ranker.ts`:

```typescript
maxConsecutiveSameCreator: 2  // Max 2 consecutive recipes from same creator
```

## Performance Considerations

### Latency

Current implementation targets <500ms for `generateFYPFeed()`:

- Candidate generation: ~150ms (4 parallel recall strategies)
- Ranking: ~200ms (score ~200 candidates)
- Re-ranking: ~50ms (diversity, sequencing)
- Database fetches: ~100ms

**Optimization opportunities**:
- Cache user features (recompute every 30 min)
- Pre-compute candidate pools for cohorts
- Use async ranking in background

### Database Load

Engagement logging uses batched inserts (30-second flush window, max 50 events per batch).

**Estimated event volume**:
- 100k active users
- 5 feeds/user/day
- 20 recipes/feed
- 0.5 engagement events/recipe (impression + dwell)
- = ~5M events/day
- = ~58 events/second

**Retention policy**:
- Keep engagement events for 90 days
- Archive to data warehouse after 90 days
- Monthly purge of processed events

## Monitoring & Observability

### Key Metrics to Monitor

Real-time (updated 5 min):
```
fyp_feed_requests_per_minute
fyp_ranking_latency_p50/p95/p99
fyp_error_rate
fyp_fallback_rate (% resorting to recency)
```

Daily:
```
fyp_saves_per_1k_impressions
fyp_cooks_per_1k_impressions
fyp_session_engagement_rate
fyp_creator_diversity_gini
```

### Debug Endpoints

To help debug ranking decisions:

```typescript
// Get detailed ranking scores for debugging
export async function debugRankingScores(userId: UUID, limit?: number) {
  // Returns: { recipeId, totalScore, components: {...} }
}

// Get feature vectors
export async function debugUserFeatures(userId: UUID) {
  // Returns: UserFeatureVector with all computed signals
}

export async function debugRecipeFeatures(recipeId: UUID) {
  // Returns: RecipeFeatureVector with all signals
}
```

## Testing

### Unit Tests

```bash
# Run recommendation service tests
npm test -- services/recommendation/

# Test feature computation
npm test -- services/recommendation/features.test.ts

# Test ranker scoring
npm test -- services/recommendation/ranker.test.ts
```

### Integration Tests

```bash
# Test end-to-end feed generation with real data
npm test -- services/recommendation/integration.test.ts
```

### A/B Testing

Use feature flags to control exposure:

```typescript
// Check if user is in v1 FYP treatment
const fyp_enabled = getFeatureFlag('fyp_algorithm_enabled', userId);

if (fyp_enabled) {
  // Use new FYP algorithm
  recipes = await generateFYPFeed(userId);
} else {
  // Use old recency-based feed
  recipes = await getRecipeFeedRecency(userId);
}
```

## Troubleshooting

### Issue: High Latency (>1s)

**Causes**:
1. Database query slowness (check indexes)
2. Too many candidates in scoring (reduce pool size)
3. Feature computation expensive (cache user features)

**Fixes**:
```typescript
// Reduce candidate pool for faster iteration
const candidates = await generateCandidates(userId, 500); // vs 1000

// Increase cache time for user features
// (currently recomputed per request)
```

### Issue: Low Engagement Rates

**Likely causes**:
1. Personalization too strong (filter bubble)
2. Exploration ratio too low
3. Weights not well-tuned for user base

**Fixes**:
```typescript
// Increase exploration
explorationRatio = 0.25;

// Boost freshness to show new creators
weights.freshness = 0.25; // vs 0.20

// Run A/B test to validate
```

### Issue: Safety/Quality Concerns

**Steps**:
1. Check `safety_flags` in recipes table
2. Review `report_count` distribution
3. Audit trending creator quality scores
4. Consider quality threshold filter in ranking

```typescript
// Add quality gate
const qualityThreshold = 0.3;
const scores = allScores.filter(s => s.components.quality > qualityThreshold);
```

## Roadmap

### Next Iterations

**Week 6-12** (Post-Launch Optimizations):
- [ ] Weight tuning via contextual bandits
- [ ] Cold-start ranker optimization
- [ ] Real-time trending boost
- [ ] Time-of-day contextual ranking

**Week 13+** (Next Generation):
- [ ] Collaborative filtering (co-engagement)
- [ ] Weather/seasonality integration
- [ ] ML-based ranker (gradient boosted trees)
- [ ] User satisfaction surveys integration

## Support & Questions

- **Algorithm Questions**: See docs/FYP_ROLLOUT_PLAN.md
- **Integration Help**: See services/recommendation/index.ts examples
- **Bug Reports**: Create GitHub issue with `[FYP]` label
- **Performance Issues**: Check monitoring dashboard or ping #data-science

---

**Last Updated**: [Date]
**Maintained By**: [Team]





