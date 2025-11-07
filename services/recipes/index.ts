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

// Remixes
export {
  createRemix,
  getRemixCount,
  getRemixSource,
  getRemixes,
} from './remixes';





