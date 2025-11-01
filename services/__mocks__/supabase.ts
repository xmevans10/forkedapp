import { jest } from '@jest/globals';

/**
 * Supabase client mock for testing
 * Provides mocked implementations of auth, database, RPC, and functions APIs
 */

export const mockSupabase = {
  // Auth methods
  auth: {
    signInWithPassword: jest.fn(),
    signInWithOAuth: jest.fn(),
    signOut: jest.fn(),
    getSession: jest.fn(),
    getUser: jest.fn(),
    updateUser: jest.fn(),
    resetPasswordForEmail: jest.fn(),
    signUpWithPassword: jest.fn(),
    onAuthStateChange: jest.fn(),
  },

  // Database query methods
  from: jest.fn(() => ({
    select: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    upsert: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    neq: jest.fn().mockReturnThis(),
    gt: jest.fn().mockReturnThis(),
    gte: jest.fn().mockReturnThis(),
    lt: jest.fn().mockReturnThis(),
    lte: jest.fn().mockReturnThis(),
    like: jest.fn().mockReturnThis(),
    ilike: jest.fn().mockReturnThis(),
    in: jest.fn().mockReturnThis(),
    contains: jest.fn().mockReturnThis(),
    or: jest.fn().mockReturnThis(),
    and: jest.fn().mockReturnThis(),
    single: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockReturnThis(),
    then: jest.fn(),
  })),

  // RPC method for stored procedures
  rpc: jest.fn(),

  // Edge functions
  functions: {
    invoke: jest.fn(),
  },

  // Storage methods
  storage: {
    from: jest.fn(() => ({
      upload: jest.fn(),
      download: jest.fn(),
      getPublicUrl: jest.fn(),
      remove: jest.fn(),
    })),
  },

  // Realtime subscriptions
  channel: jest.fn(),
  removeAllChannels: jest.fn(),
};

export const supabase = mockSupabase;


