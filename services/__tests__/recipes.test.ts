/**
 * Integration tests for recipe service functions
 * Note: These tests require a Supabase test environment or mocked client
 */

import { supabase } from '@services/supabase';
import { insertDraftRecipe } from '@services/recipes/drafts';
import type { RecipeInsert } from '@types';

const TEST_CLIENT_TEMP_PREFIX = 'integration-happy-path';

const integrationEnv = {
  url: process.env.SUPABASE_TEST_URL,
  key: process.env.SUPABASE_TEST_ANON_KEY,
  email: process.env.SUPABASE_TEST_EMAIL,
  password: process.env.SUPABASE_TEST_PASSWORD,
};

const integrationReady = Boolean(
  integrationEnv.url &&
  integrationEnv.key &&
  integrationEnv.email &&
  integrationEnv.password
);

const logIntegrationSkip = () => {
  console.log(
    'Skipping Supabase integration test: SUPABASE_TEST_URL/KEY/EMAIL/PASSWORD not configured'
  );
};

const createRecipePayload = (
  userId: string,
  title: string,
  prompt: string
): RecipeInsert => ({
  user_id: userId,
  title,
  prompt,
  description: 'Integration test recipe used to verify insertDraftRecipe happy path.',
  caption: 'Integration test draft',
  image_url: null,
  ingredients: [
    { name: 'Integration Flour', amount: '1 cup' },
    { name: 'Integration Water', amount: '1/2 cup' },
  ],
  steps: [
    { step: 1, instruction: 'Combine ingredients thoroughly.' },
    { step: 2, instruction: 'Rest briefly and serve.' },
  ],
  style: 'fusion',
  dietary_tags: ['vegan'],
  difficulty: 'easy',
  prep_time: 5,
  cook_time: 10,
  servings: 2,
  meal_type: 'Dinner',
  spice_level: 'medium',
  course_type: 'main',
  custom_tags: ['integration', 'happy-path'],
  is_public: true,
});

const deleteTestDrafts = async (userId: string) => {
  const { error } = await supabase
    .from('recipes')
    .delete()
    .eq('user_id', userId)
    .like('client_temp_id', `${TEST_CLIENT_TEMP_PREFIX}%`);

  if (error) {
    console.warn('[insertDraftRecipe test] cleanup failed:', error.message);
  }
};

describe('insertDraftRecipe', () => {
  let testUserId: string | null = null;

  beforeAll(async () => {
    if (!integrationReady) {
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: integrationEnv.email!,
      password: integrationEnv.password!,
    });

    if (error || !data.session?.user) {
      throw new Error(
        `[insertDraftRecipe test] Failed to sign in test user: ${error?.message || 'no session returned'}`
      );
    }

    testUserId = data.session.user.id;
    await deleteTestDrafts(testUserId);
  });

  afterEach(async () => {
    if (!integrationReady || !testUserId) {
      return;
    }
    await deleteTestDrafts(testUserId);
  });

  afterAll(async () => {
    if (!integrationReady || !testUserId) {
      return;
    }

    await supabase.auth.signOut();
    testUserId = null;
  });

  it('returns existing recipe on duplicate client_temp_id', async () => {
    if (!integrationReady || !testUserId) {
      logIntegrationSkip();
      return;
    }

    const clientTempId = `${TEST_CLIENT_TEMP_PREFIX}-duplicate-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const recipePayload = createRecipePayload(testUserId, 'Duplicate Test Recipe', 'Duplicate test prompt');

    // First insert should succeed
    const firstInsert = await insertDraftRecipe(testUserId, recipePayload, clientTempId);
    expect(firstInsert).not.toBeNull();
    expect(firstInsert?.id).toBeDefined();
    expect(firstInsert?.client_temp_id).toBe(clientTempId);

    // Second insert with same client_temp_id should return the existing recipe
    const secondInsert = await insertDraftRecipe(testUserId, recipePayload, clientTempId);
    expect(secondInsert).not.toBeNull();
    expect(secondInsert?.id).toBe(firstInsert?.id); // Same recipe returned
    expect(secondInsert?.client_temp_id).toBe(clientTempId);

    // Verify only one record exists in database
    const { data: allRecords, error: countError } = await supabase
      .from('recipes')
      .select('id')
      .eq('user_id', testUserId)
      .eq('client_temp_id', clientTempId);

    expect(countError).toBeNull();
    expect(allRecords).toHaveLength(1);
    expect(allRecords?.[0]?.id).toBe(firstInsert?.id);
  });

  it('inserts new draft recipe successfully', async () => {
    if (!integrationReady || !testUserId) {
      logIntegrationSkip();
      return;
    }

    const baseTitle = `Integration happy path ${'x'.repeat(220)}`;
    const basePrompt = `Integration happy path prompt ${'y'.repeat(520)}`;
    const clientTempId = `${TEST_CLIENT_TEMP_PREFIX}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const recipePayload = createRecipePayload(testUserId, baseTitle, basePrompt);
    const expectedTitle = baseTitle.slice(0, 200);
    const expectedPrompt = basePrompt.slice(0, 500);

    const inserted = await insertDraftRecipe(testUserId, recipePayload, clientTempId);

    expect(inserted).not.toBeNull();
    expect(inserted?.id).toBeDefined();
    expect(inserted?.user_id).toBe(testUserId);
    expect(inserted?.title).toBe(expectedTitle);
    expect(inserted?.prompt).toBe(expectedPrompt);
    expect(inserted?.is_public).toBe(false); // Should be forced to false for drafts
    expect(inserted?.client_temp_id).toBe(clientTempId);

    // Verify sanitization worked correctly (length caps)
    expect(inserted?.title?.length).toBeLessThanOrEqual(200);
    expect(inserted?.prompt?.length).toBeLessThanOrEqual(500);
    expect(inserted?.description?.length).toBeLessThanOrEqual(200);

    const { data: storedRow, error } = await supabase
      .from('recipes')
      .select('id, user_id, title, prompt, is_public, client_temp_id, ingredients, steps, description, style, difficulty')
      .eq('id', inserted!.id)
      .single();

    expect(error).toBeNull();
    expect(storedRow).toBeTruthy();
    expect(storedRow?.client_temp_id).toBe(clientTempId);
    expect(storedRow?.title).toBe(expectedTitle);
    expect(storedRow?.prompt).toBe(expectedPrompt);
    expect(storedRow?.is_public).toBe(false);
    expect(storedRow?.ingredients).toEqual(recipePayload.ingredients);
    expect(storedRow?.steps).toEqual(recipePayload.steps);

    // Verify only one record exists for this client_temp_id (deduplication safety)
    const { data: allRecordsForClientId, error: countError } = await supabase
      .from('recipes')
      .select('id')
      .eq('user_id', testUserId)
      .eq('client_temp_id', clientTempId);

    expect(countError).toBeNull();
    expect(allRecordsForClientId).toHaveLength(1);
    expect(allRecordsForClientId?.[0]?.id).toBe(inserted?.id);
  });
});

/**
 * Setup instructions for integration tests:
 * 
 * 1. Create a test Supabase project or use a dedicated test environment
 * 2. Run all migrations including 20250117000001_add_client_temp_id.sql
 * 3. Set environment variables:
 *    - SUPABASE_TEST_URL=<your-test-project-url>
 *    - SUPABASE_TEST_ANON_KEY=<your-test-project-anon-or-service-key>
 *    - SUPABASE_TEST_EMAIL=<email for a seeded test user>
 *    - SUPABASE_TEST_PASSWORD=<password for the seeded test user>
 * 4. Run tests: npm test -- services/__tests__/recipes.test.ts
 * 
 * Tests will be skipped if any required environment variable is missing.
 */
