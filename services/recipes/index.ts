/**
 * Recipe Services Index
 * Re-exports all recipe-related functions for backward compatibility
 */

// CRUD operations
export {
  getRecipeById,
  createRecipe,
  updateRecipe,
  deleteRecipe,
  bulkDeleteRecipes,
  bulkPublishRecipes,
} from './crud';

// Social interactions
export {
  likeRecipe,
  unlikeRecipe,
  isRecipeLiked,
  saveRecipe,
  unsaveRecipe,
  isRecipeSaved,
  getRecipeLikeCount,
} from './social';

// Feed queries
export {
  getRecipeFeed,
  getFollowingFeed,
  searchRecipes,
  getTrendingRecipes,
} from './feed';

// Draft management
export {
  getDraftRecipes,
  insertDraftRecipe,
  publishRecipe,
} from './drafts';

// Forks / remixes
export {
  createFork,
  getForkCount,
  getForkSource,
  getForks,
} from './forks';





// TODO: These functions still live only in services/recipes.ts (the old monolith).
// Complete the migration by moving them into the appropriate modular files:
//   - bulkUnsaveRecipes → social.ts
//   - getSavedRecipes → social.ts
//   - getLatestRecipes → feed.ts
//   - getTrendingRecipesByGrowth → feed.ts
// Then remove services/recipes.ts entirely.
