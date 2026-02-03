import { getPublicEnv } from '@/config/env';

export function getRecipeShareUrl(recipeId: string): string | null {
  const env = getPublicEnv();
  if (!env.ok) return null;

  try {
    const base = new URL(env.env.supabaseUrl);
    base.pathname = `/functions/v1/recipe-share/${recipeId}`;
    base.search = '';
    return base.toString();
  } catch {
    return null;
  }
}
