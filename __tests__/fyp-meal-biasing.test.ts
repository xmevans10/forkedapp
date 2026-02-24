/**
 * Test script for FYP meal-type biasing
 * Tests feed recommendations at different times of day
 */

import { getMealTypeBoost, scoreMealMatch, inferMealType, getSimpleFYPFeed } from '../services/recommendation/simple-fyp';
import { supabase } from '../services/supabase';

jest.mock('../services/supabase', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

jest.mock('../services/recommendation/simple-fyp', () => {
  const actual = jest.requireActual('../services/recommendation/simple-fyp');
  return {
    ...actual,
    getSimpleFYPFeed: jest.fn(),
  };
});

// Test hours representing different meal times
const TEST_SCENARIOS = [
    { hour: 8, name: 'Morning (Breakfast)', expectedType: 'breakfast', threshold: 0.6 },
    { hour: 12, name: 'Midday (Lunch)', expectedType: 'lunch', threshold: 0.6 },
    { hour: 19, name: 'Evening (Dinner)', expectedType: 'dinner', threshold: 0.6 },
    { hour: 23, name: 'Late Night (Snack)', expectedType: 'snack', threshold: 0.4 },
    { hour: 16, name: 'Afternoon (Snack Time)', expectedType: 'snack', threshold: 0.3 },
];

async function testMealBiasing() {
    console.log('🧪 Testing FYP Meal-Type Biasing\n');

    for (const scenario of TEST_SCENARIOS) {
        console.log(`\n${'='.repeat(60)}`);
        console.log(`📍 ${scenario.name} (Hour: ${scenario.hour})`);
        console.log('='.repeat(60));

        // Get meal boosts for this hour
        const mealBoosts = getMealTypeBoost(scenario.hour);
        console.log('\n📊 Meal Boosts:');
        for (const [mealType, boost] of mealBoosts) {
            console.log(`   ${mealType}: ${boost.toFixed(1)}x`);
        }

        // Get feed for this hour (anonymous user)
        const recipeIds = await getSimpleFYPFeed(undefined, 10, scenario.hour);

        if (recipeIds.length === 0) {
            console.log('\n⚠️  No recipes found');
            continue;
        }

        // Fetch recipe details
        const { data: recipes } = await supabase
            .from('recipes')
            .select('id, title, dietary_tags, style')
            .in('id', recipeIds);

        if (!recipes) {
            console.log('\n⚠️  Failed to fetch recipe details');
            continue;
        }

        // Order by feed ranking
        const orderedRecipes = recipeIds
            .map((id) => recipes.find((r: any) => r.id === id))
            .filter(Boolean);

        console.log(`\n🍽️  Top ${orderedRecipes.length} Results:\n`);

        const mealTypeCounts: Record<string, number> = {};
        orderedRecipes.forEach((recipe, idx) => {
            const mealTypes = inferMealType(recipe);
            const mealMatchScore = scoreMealMatch(recipe, mealBoosts);

            const mealType = mealTypes[0] || 'unknown';
            mealTypeCounts[mealType] = (mealTypeCounts[mealType] || 0) + 1;

            console.log(
                `${(idx + 1).toString().padStart(2)}. ${recipe.title.substring(0, 50).padEnd(50)} | ${mealTypes
                    .join(', ')
                    .padEnd(20)} | Boost: ${mealMatchScore.toFixed(2)}x`
            );
        });

        // Calculate percentages
        console.log(`\n📈 Meal Type Breakdown:\n`);
        const total = orderedRecipes.length;
        Object.entries(mealTypeCounts)
            .sort((a, b) => b[1] - a[1])
            .forEach(([type, count]) => {
                const percentage = (count / total) * 100;
                console.log(`   ${type.padEnd(15)}: ${count}/${total} (${percentage.toFixed(0)}%)`);
            });

        // Pass/fail check
        const expectedCount = mealTypeCounts[scenario.expectedType] || 0;
        const expectedPercentage = expectedCount / total;
        const passed = expectedPercentage >= scenario.threshold;

        console.log(
            `\n${passed ? '✅' : '❌'} ${passed ? 'PASS' : 'FAIL'}: ${(expectedPercentage * 100).toFixed(0)}% ${scenario.expectedType
            } recipes (${(scenario.threshold * 100).toFixed(0)}% threshold)`
        );
    }

    console.log('\n' + '='.repeat(60));
    console.log('✨ Testing Complete\n');
}

describe('FYP meal-type biasing', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    (getSimpleFYPFeed as jest.Mock).mockResolvedValue(['recipe-1', 'recipe-2']);

    const mockSelect = jest.fn(() => ({
      in: jest.fn().mockResolvedValue({
        data: [
          { id: 'recipe-1', title: 'Pancakes', dietary_tags: ['breakfast'], style: 'comfort' },
          { id: 'recipe-2', title: 'Salad', dietary_tags: ['lunch'], style: 'fresh' },
        ],
      }),
    }));

    (supabase.from as jest.Mock).mockReturnValue({
      select: mockSelect,
    });
  });

  it('runs scenarios without exiting', async () => {
    await testMealBiasing();
  });
});
