// Barrel export for TypeScript types

// Base types
export type UUID = string;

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

