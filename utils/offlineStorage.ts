import AsyncStorage from '@react-native-async-storage/async-storage';
import { GeneratedRecipe } from '@services/recipeGeneration';

const OFFLINE_RECIPES_KEY = 'offline_recipes';
const OFFLINE_QUEUE_KEY = 'offline_queue';

export interface OfflineRecipe extends GeneratedRecipe {
  id: string;
  savedAt: number;
  isOffline: boolean;
}

export interface OfflineAction {
  id: string;
  type: 'save' | 'unsave' | 'like' | 'unlike';
  recipeId: string;
  userId: string;
  timestamp: number;
  data?: any;
}

/**
 * Offline storage utilities for recipes and actions
 */
export class OfflineStorage {
  /**
   * Save a recipe for offline access
   */
  static async saveRecipeOffline(recipe: GeneratedRecipe): Promise<void> {
    try {
      const recipeId = (recipe as { id?: string }).id ?? `offline_${Date.now()}`;
      const offlineRecipe: OfflineRecipe = {
        ...recipe,
        id: recipeId,
        savedAt: Date.now(),
        isOffline: true,
      };

      const existingRecipes = await this.getOfflineRecipes();
      const updatedRecipes = [...existingRecipes, offlineRecipe];
      
      await AsyncStorage.setItem(OFFLINE_RECIPES_KEY, JSON.stringify(updatedRecipes));
    } catch (error) {
      console.error('Failed to save recipe offline:', error);
      throw error;
    }
  }

  /**
   * Get all offline recipes
   */
  static async getOfflineRecipes(): Promise<OfflineRecipe[]> {
    try {
      const recipesJson = await AsyncStorage.getItem(OFFLINE_RECIPES_KEY);
      return recipesJson ? JSON.parse(recipesJson) : [];
    } catch (error) {
      console.error('Failed to get offline recipes:', error);
      return [];
    }
  }

  /**
   * Remove a recipe from offline storage
   */
  static async removeRecipeOffline(recipeId: string): Promise<void> {
    try {
      const recipes = await this.getOfflineRecipes();
      const updatedRecipes = recipes.filter(recipe => recipe.id !== recipeId);
      await AsyncStorage.setItem(OFFLINE_RECIPES_KEY, JSON.stringify(updatedRecipes));
    } catch (error) {
      console.error('Failed to remove recipe from offline storage:', error);
      throw error;
    }
  }

  /**
   * Check if a recipe is available offline
   */
  static async isRecipeOffline(recipeId: string): Promise<boolean> {
    try {
      const recipes = await this.getOfflineRecipes();
      return recipes.some(recipe => recipe.id === recipeId);
    } catch (error) {
      console.error('Failed to check if recipe is offline:', error);
      return false;
    }
  }

  /**
   * Queue an action for when online
   */
  static async queueAction(action: Omit<OfflineAction, 'id' | 'timestamp'>): Promise<void> {
    try {
      const queue = await this.getOfflineQueue();
      const newAction: OfflineAction = {
        ...action,
        id: `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        timestamp: Date.now(),
      };
      
      const updatedQueue = [...queue, newAction];
      await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(updatedQueue));
    } catch (error) {
      console.error('Failed to queue action:', error);
      throw error;
    }
  }

  /**
   * Get all queued actions
   */
  static async getOfflineQueue(): Promise<OfflineAction[]> {
    try {
      const queueJson = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
      return queueJson ? JSON.parse(queueJson) : [];
    } catch (error) {
      console.error('Failed to get offline queue:', error);
      return [];
    }
  }

  /**
   * Clear the offline queue
   */
  static async clearOfflineQueue(): Promise<void> {
    try {
      await AsyncStorage.removeItem(OFFLINE_QUEUE_KEY);
    } catch (error) {
      console.error('Failed to clear offline queue:', error);
      throw error;
    }
  }

  /**
   * Remove specific actions from queue
   */
  static async removeActionsFromQueue(actionIds: string[]): Promise<void> {
    try {
      const queue = await this.getOfflineQueue();
      const updatedQueue = queue.filter(action => !actionIds.includes(action.id));
      await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(updatedQueue));
    } catch (error) {
      console.error('Failed to remove actions from queue:', error);
      throw error;
    }
  }

  /**
   * Get offline storage stats
   */
  static async getStorageStats(): Promise<{
    recipeCount: number;
    queueCount: number;
    totalSize: number;
  }> {
    try {
      const recipes = await this.getOfflineRecipes();
      const queue = await this.getOfflineQueue();
      
      const recipesSize = JSON.stringify(recipes).length;
      const queueSize = JSON.stringify(queue).length;
      
      return {
        recipeCount: recipes.length,
        queueCount: queue.length,
        totalSize: recipesSize + queueSize,
      };
    } catch (error) {
      console.error('Failed to get storage stats:', error);
      return { recipeCount: 0, queueCount: 0, totalSize: 0 };
    }
  }

  /**
   * Clear all offline data
   */
  static async clearAllOfflineData(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([OFFLINE_RECIPES_KEY, OFFLINE_QUEUE_KEY]);
    } catch (error) {
      console.error('Failed to clear offline data:', error);
      throw error;
    }
  }
}

/**
 * Hook for offline storage functionality
 */
export function useOfflineStorage() {
  return {
    saveRecipeOffline: OfflineStorage.saveRecipeOffline,
    getOfflineRecipes: OfflineStorage.getOfflineRecipes,
    removeRecipeOffline: OfflineStorage.removeRecipeOffline,
    isRecipeOffline: OfflineStorage.isRecipeOffline,
    queueAction: OfflineStorage.queueAction,
    getOfflineQueue: OfflineStorage.getOfflineQueue,
    clearOfflineQueue: OfflineStorage.clearOfflineQueue,
    removeActionsFromQueue: OfflineStorage.removeActionsFromQueue,
    getStorageStats: OfflineStorage.getStorageStats,
    clearAllOfflineData: OfflineStorage.clearAllOfflineData,
  };
}
