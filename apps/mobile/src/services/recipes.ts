import { getSupabaseClient } from '@/services/supabase';

export type RecipeRow = {
  id: string;
  user_id: string;
  title: string;
  prompt: string;
  description: string | null;
  image_url: string | null;
  ingredients: unknown;
  steps: unknown;
  style: string | null;
  dietary_tags: string[] | null;
  prep_time: number | null;
  cook_time: number | null;
  servings: number | null;
  is_public: boolean;
  created_at: string;
};

export type RecipeListItem = Pick<
  RecipeRow,
  'id' | 'user_id' | 'title' | 'description' | 'image_url' | 'is_public' | 'created_at'
>;

const RECIPE_LIST_SELECT = 'id,user_id,title,description,image_url,is_public,created_at';
const RECIPE_DETAIL_SELECT =
  'id,user_id,title,prompt,description,image_url,ingredients,steps,style,dietary_tags,prep_time,cook_time,servings,is_public,created_at';

export async function getPublicRecipes(): Promise<RecipeListItem[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('recipes')
    .select(RECIPE_LIST_SELECT)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) throw error;
  return (data ?? []) as RecipeListItem[];
}

export async function getRecipeById(recipeId: string): Promise<RecipeRow | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('recipes')
    .select(RECIPE_DETAIL_SELECT)
    .eq('id', recipeId)
    .single();

  if (error) throw error;
  return (data ?? null) as RecipeRow | null;
}

export async function getMyDraftRecipes(userId: string): Promise<RecipeListItem[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('recipes')
    .select(RECIPE_LIST_SELECT)
    .eq('user_id', userId)
    .eq('is_public', false)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw error;
  return (data ?? []) as RecipeListItem[];
}

export async function getMySavedRecipes(userId: string): Promise<RecipeListItem[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('saves')
    .select(`recipe:recipes(${RECIPE_LIST_SELECT})`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw error;

  const rows = (data ?? []) as unknown as Array<{ recipe: RecipeListItem | RecipeListItem[] | null }>;
  return rows
    .map((r) => (Array.isArray(r.recipe) ? r.recipe[0] : r.recipe))
    .filter(Boolean) as RecipeListItem[];
}

export async function createDraftRecipe(params: {
  userId: string;
  prompt: string;
  title: string;
  description?: string | null;
  ingredients: unknown;
  steps: unknown;
  style?: string | null;
  dietaryTags?: string[];
  prepTime?: number;
  cookTime?: number;
  servings?: number;
}): Promise<string> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('recipes')
    .insert({
      user_id: params.userId,
      prompt: params.prompt,
      title: params.title,
      description: params.description ?? null,
      ingredients: params.ingredients,
      steps: params.steps,
      style: params.style ?? null,
      dietary_tags: params.dietaryTags ?? [],
      prep_time: params.prepTime ?? null,
      cook_time: params.cookTime ?? null,
      servings: params.servings ?? null,
      is_public: false,
    })
    .select('id')
    .single();

  if (error) throw error;
  if (!data?.id) throw new Error('Failed to create recipe');
  return data.id as string;
}

export async function publishRecipe(recipeId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('recipes').update({ is_public: true }).eq('id', recipeId);
  if (error) throw error;
}

export async function isRecipeLiked(recipeId: string, userId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('likes')
    .select('id')
    .eq('recipe_id', recipeId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error && error.code !== 'PGRST116') throw error;
  return !!data;
}

export async function toggleLike(recipeId: string, userId: string, nextLiked: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  if (nextLiked) {
    const { error } = await supabase.from('likes').insert({ recipe_id: recipeId, user_id: userId });
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from('likes').delete().eq('recipe_id', recipeId).eq('user_id', userId);
  if (error) throw error;
}

export async function isRecipeSaved(recipeId: string, userId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('saves')
    .select('id')
    .eq('recipe_id', recipeId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error && error.code !== 'PGRST116') throw error;
  return !!data;
}

export async function toggleSave(recipeId: string, userId: string, nextSaved: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  if (nextSaved) {
    const { error } = await supabase.from('saves').insert({ recipe_id: recipeId, user_id: userId });
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from('saves').delete().eq('recipe_id', recipeId).eq('user_id', userId);
  if (error) throw error;
}
