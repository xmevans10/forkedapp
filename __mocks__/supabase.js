/**
 * Shared Supabase mock used across Jest suites
 */

const customResponses = new Map();

const defaultUser = {
  id: 'test-user-id',
  email: 'test@example.com',
  username: 'testuser',
  display_name: 'Test User',
};

const defaultSession = {
  user: { id: 'test-user-id', email: 'test@example.com' },
  access_token: 'test-access-token',
  refresh_token: 'test-refresh-token',
  expires_at: Date.now() + 3600_000,
};

const createQueryResult = (table) => ({
  data: table === 'users' ? { ...defaultUser } : null,
  error: null,
});

const createChannel = () => ({
  on: jest.fn().mockReturnThis(),
  subscribe: jest.fn(() => ({ unsubscribe: jest.fn() })),
});

const createQueryBuilder = (table) => {
  const key = `${table}:select`;
  const builder = {
    select: jest.fn(() => builder),
    insert: jest.fn(() => builder),
    update: jest.fn(() => builder),
    upsert: jest.fn().mockResolvedValue({ error: null }),
    delete: jest.fn(() => builder),
    eq: jest.fn(() => builder),
    filter: jest.fn(() => builder),
    order: jest.fn(() => builder),
    limit: jest.fn(() => builder),
    single: jest.fn(() => {
      if (customResponses.has(key)) {
        return Promise.resolve(customResponses.get(key));
      }
      return Promise.resolve(createQueryResult(table));
    }),
  };
  return builder;
};

const buildAuthMocks = () => ({
  onAuthStateChange: jest.fn(),
  signInWithPassword: jest.fn().mockResolvedValue({ data: { user: defaultUser, session: defaultSession }, error: null }),
  signUp: jest.fn().mockResolvedValue({ data: { user: defaultUser, session: defaultSession }, error: null }),
  signOut: jest.fn().mockResolvedValue({ error: null }),
  getUser: jest.fn().mockResolvedValue({ data: { user: defaultUser }, error: null }),
  getSession: jest.fn().mockResolvedValue({ data: { session: defaultSession }, error: null }),
  resetPasswordForEmail: jest.fn().mockResolvedValue({ error: null }),
  updateUser: jest.fn().mockResolvedValue({ data: { user: defaultUser }, error: null }),
  signInWithIdToken: jest.fn().mockResolvedValue({ data: { user: defaultUser, session: defaultSession }, error: null }),
});

const buildFunctionsMock = () => ({
  invoke: jest.fn().mockResolvedValue({ data: null, error: null }),
});

const buildStorageMock = () => ({
  from: jest.fn(() => ({
    upload: jest.fn().mockResolvedValue({ data: null, error: null }),
    download: jest.fn().mockResolvedValue({ data: null, error: null }),
    getPublicUrl: jest.fn(() => ({ data: { publicUrl: 'https://example.com/file' } })),
  })),
});

const createFromMock = () => jest.fn((table) => createQueryBuilder(table));

const mockSupabase = {
  auth: buildAuthMocks(),
  from: createFromMock(),
  rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
  functions: buildFunctionsMock(),
  storage: buildStorageMock(),
  channel: jest.fn(() => createChannel()),
  removeChannel: jest.fn(),
};

const resetSupabaseMocks = () => {
  customResponses.clear();
  mockSupabase.auth = buildAuthMocks();
  mockSupabase.from = createFromMock();
  mockSupabase.rpc = jest.fn().mockResolvedValue({ data: null, error: null });
  mockSupabase.functions = buildFunctionsMock();
  mockSupabase.storage = buildStorageMock();
  mockSupabase.channel = jest.fn(() => createChannel());
  mockSupabase.removeChannel = jest.fn();
};

mockSupabase.reset = jest.fn(() => {
  resetSupabaseMocks();
});

mockSupabase.mockAuthResponse = jest.fn((method, response) => {
  if (mockSupabase.auth[method] && mockSupabase.auth[method].mockResolvedValue) {
    mockSupabase.auth[method].mockResolvedValue(response);
  }
});

mockSupabase.mockQueryResponse = jest.fn((table, method, response) => {
  const key = `${table}:${method}`;
  customResponses.set(key, response);
});

const supabase = mockSupabase;

module.exports = {
  mockSupabase,
  supabase,
};
