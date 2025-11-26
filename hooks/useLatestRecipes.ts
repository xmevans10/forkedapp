import { useState, useEffect } from 'react';
import { useAuthStore } from '@stores/authStore';

export function useLatestRecipes(limit: number = 3) {
  const { user } = useAuthStore();
  const [latestRecipes, setLatestRecipes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchLatestRecipes = async () => {
    if (!user?.id) return;

    setIsLoading(true);
    try {
      const { getLatestRecipes } = await import('@services/recipes');
      const recipes = await getLatestRecipes(limit);
      setLatestRecipes(recipes);
    } catch (err) {
      console.error('Failed to fetch latest recipes:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLatestRecipes();
  }, [user?.id, limit]);

  const refreshLatestRecipes = async () => {
    await fetchLatestRecipes();
  };

  return {
    latestRecipes,
    isLoading,
    refreshLatestRecipes,
  };
}


