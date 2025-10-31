// Barrel export for TypeScript types

// Re-export database types
export * from './database';

// Re-export billing types
export * from './billing';

// Base types
export type UUID = string;

// Recipe types
// Note: RecipeDifficulty is now the canonical type from database.ts (string-based)
// Use: RecipeDifficulty, RECIPE_DIFFICULTY_LEVELS, DIFFICULTY_LABELS, isValidDifficulty
export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

// Theme types
export type ThemeMode = 'light' | 'dark' | 'auto';

// Navigation types
export type TabRoute = 'index' | 'create' | 'explore' | 'profile';

// API Response types
export interface ApiResponse<T> {
  data?: T;
  error?: ApiError;
}

export interface ApiError {
  message: string;
  code?: string;
  details?: unknown;
}

// Pagination types
export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  hasMore: boolean;
}

export interface PaginationParams {
  limit: number;
  offset: number;
}

