/**
 * Mock Supabase client for testing
 * Used by services/auth.test.ts and services/pushNotifications.test.ts
 */

// Track custom responses set by tests
const customResponses = new Map<string, any>();

export const mockSupabase = {
  auth: {
    onAuthStateChange: jest.fn(),
    signInWithPassword: jest.fn().mockResolvedValue({
      data: { 
        user: { id: 'test-user-id', email: 'test@example.com', user_metadata: { username: 'testuser' } },
        session: { access_token: 'test-token', user: { id: 'test-user-id', email: 'test@example.com' } }
      },
      error: null,
    }),
    signUp: jest.fn().mockResolvedValue({
      data: { 
        user: { id: 'test-user-id', email: 'test@example.com', user_metadata: { username: 'testuser' } },
        session: { access_token: 'test-token', user: { id: 'test-user-id', email: 'test@example.com' } }
      },
      error: null,
    }),
    signOut: jest.fn().mockResolvedValue({ error: null }),
    getUser: jest.fn().mockResolvedValue({
      data: { user: { id: 'test-user-id', email: 'test@example.com' } },
      error: null,
    }),
    getSession: jest.fn().mockResolvedValue({
      data: { session: { user: { id: 'test-user-id', email: 'test@example.com' } } },
      error: null,
    }),
    resetPasswordForEmail: jest.fn().mockResolvedValue({ error: null }),
    updateUser: jest.fn().mockResolvedValue({
      data: { user: { id: 'test-user-id', email: 'test@example.com' } },
      error: null,
    }),
    signInWithIdToken: jest.fn().mockResolvedValue({
      data: { 
        user: { id: 'test-user-id', email: 'test@example.com', user_metadata: { username: 'testuser' } },
        session: { access_token: 'test-token', user: { id: 'test-user-id', email: 'test@example.com' } }
      },
      error: null,
    }),
  },
  from: jest.fn((table) => {
    const key = `${table}:select`;
    return {
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      upsert: jest.fn().mockResolvedValue({ error: null }),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      filter: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue(() => {
        // Check if a custom response was set
        if (customResponses.has(key)) {
          return customResponses.get(key);
        }
        // Default response
        return {
          data: table === 'users' ? { id: 'test-user-id', email: 'test@example.com', username: 'testuser', display_name: 'Test User' } : null, 
          error: null
        };
      }).mockImplementation(() => {
        // Check if a custom response was set
        if (customResponses.has(key)) {
          return Promise.resolve(customResponses.get(key));
        }
        // Default response
        return Promise.resolve({
          data: table === 'users' ? { id: 'test-user-id', email: 'test@example.com', username: 'testuser', display_name: 'Test User' } : null, 
          error: null
        });
      }),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
    };
  }),
  rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
  functions: {
    invoke: jest.fn().mockResolvedValue({
      data: null,
      error: null,
    }),
  },
  storage: {
    from: jest.fn(() => ({
      upload: jest.fn().mockResolvedValue({ data: null, error: null }),
      download: jest.fn().mockResolvedValue({ data: null, error: null }),
      getPublicUrl: jest.fn(() => ({ data: { publicUrl: 'https://example.com/file' } })),
    })),
  },
  // Realtime functionality
  channel: jest.fn((_name: string) => ({
    on: jest.fn().mockReturnThis(),
    subscribe: jest.fn(() => ({
      unsubscribe: jest.fn(),
    })),
  })),
  removeChannel: jest.fn(),
  // Helper methods for tests
  reset: jest.fn().mockImplementation(function(this: any) {
    customResponses.clear();
    jest.clearAllMocks();
  }),
  mockAuthResponse: jest.fn().mockImplementation(function(this: any, method: string, response: any) {
    if (method === 'getSession') {
      this.auth.getSession.mockResolvedValue(response);
    } else if (method === 'signUp') {
      this.auth.signUp.mockResolvedValue(response);
    } else if (method === 'signInWithPassword') {
      this.auth.signInWithPassword.mockResolvedValue(response);
    } else if (method === 'signOut') {
      this.auth.signOut.mockResolvedValue(response);
    } else if (method === 'signInWithIdToken') {
      this.auth.signInWithIdToken.mockResolvedValue(response);
    }
  }),
  mockQueryResponse: jest.fn().mockImplementation(function(_table: string, method: string, response: any) {
    const key = `${_table}:${method}`;
    customResponses.set(key, response);
  }),
};

// Add reset function to clear all mocks
(mockSupabase as any).reset = () => {
  Object.values(mockSupabase.auth).forEach(mock => {
    if (typeof mock === 'function' && mock.mockClear) {
      mock.mockClear();
    }
  });
  if (mockSupabase.from.mockClear) mockSupabase.from.mockClear();
  if (mockSupabase.rpc.mockClear) mockSupabase.rpc.mockClear();
  if (mockSupabase.functions.invoke.mockClear) mockSupabase.functions.invoke.mockClear();
  if (mockSupabase.storage.from.mockClear) mockSupabase.storage.from.mockClear();
};

export const supabase = mockSupabase;
