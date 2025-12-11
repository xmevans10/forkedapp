import { getFollowingFeed } from '@services/recipes';
import { supabase } from '@services/supabase';

jest.mock('@services/supabase', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

const VIEWER_ID = '123e4567-e89b-12d3-a456-426614174000';

const buildFollowsQuery = (followingIds: string[]) => {
  const query: any = {};
  query.select = jest.fn(() => query);
  query.eq = jest.fn().mockResolvedValue({
    data: followingIds.map((id) => ({ following_id: id })),
    error: null,
  });
  return query;
};

const buildRecipesQuery = (recipes: any[]) => {
  const query: any = {};
  query.select = jest.fn(() => query);
  query.eq = jest.fn(() => query);
  query.in = jest.fn(() => query);
  query.order = jest.fn(() => query);
  query.range = jest.fn().mockResolvedValue({
    data: recipes,
    error: null,
  });
  return query;
};

describe('getFollowingFeed', () => {
  beforeEach(() => {
    (supabase.from as jest.Mock).mockReset();
  });

  it('marks recipes as liked when the viewer has liked them', async () => {
    const followsQuery = buildFollowsQuery(['followed-user']);
    const recipesQuery = buildRecipesQuery([
      {
        id: 'recipe-1',
        user_id: 'followed-user',
        title: 'Recipe 1',
        users: [{ username: 'chef', display_name: 'Chef', avatar_url: 'avatar.png' }],
        likes: [{ id: 'like-1', user_id: VIEWER_ID }],
        saves: [],
      },
    ]);

    (supabase.from as jest.Mock).mockImplementation((table: string) => {
      if (table === 'follows') {
        return followsQuery;
      }
      if (table === 'recipes') {
        return recipesQuery;
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await getFollowingFeed(VIEWER_ID, 10, 0);
    expect(result).toHaveLength(1);
    expect(result[0].likes_count).toBe(1);
    expect(result[0].is_liked).toBe(true);
    expect(result[0].author_username).toBe('chef');
  });

  it('returns is_liked=false when viewer has not liked the recipe', async () => {
    const followsQuery = buildFollowsQuery(['followed-user']);
    const recipesQuery = buildRecipesQuery([
      {
        id: 'recipe-2',
        user_id: 'followed-user',
        title: 'Recipe 2',
        users: [{ username: 'chef', display_name: 'Chef', avatar_url: 'avatar.png' }],
        likes: [{ id: 'like-2', user_id: 'different-user' }],
        saves: [],
      },
    ]);

    (supabase.from as jest.Mock).mockImplementation((table: string) => {
      if (table === 'follows') {
        return followsQuery;
      }
      if (table === 'recipes') {
        return recipesQuery;
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await getFollowingFeed(VIEWER_ID, 5, 0);
    expect(result).toHaveLength(1);
    expect(result[0].is_liked).toBe(false);
  });

  it('marks recipes as saved when the viewer has saved them', async () => {
    const followsQuery = buildFollowsQuery(['followed-user']);
    const recipesQuery = buildRecipesQuery([
      {
        id: 'recipe-3',
        user_id: 'followed-user',
        title: 'Recipe 3',
        users: [{ username: 'chef', display_name: 'Chef', avatar_url: 'avatar.png' }],
        likes: [],
        saves: [{ id: 'save-1', user_id: VIEWER_ID }],
      },
    ]);

    (supabase.from as jest.Mock).mockImplementation((table: string) => {
      if (table === 'follows') {
        return followsQuery;
      }
      if (table === 'recipes') {
        return recipesQuery;
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await getFollowingFeed(VIEWER_ID, 10, 0);
    expect(result).toHaveLength(1);
    expect(result[0].is_saved).toBe(true);
    expect(result[0].author_username).toBe('chef');
  });

  it('returns is_saved=false when viewer has not saved the recipe', async () => {
    const followsQuery = buildFollowsQuery(['followed-user']);
    const recipesQuery = buildRecipesQuery([
      {
        id: 'recipe-4',
        user_id: 'followed-user',
        title: 'Recipe 4',
        users: [{ username: 'chef', display_name: 'Chef', avatar_url: 'avatar.png' }],
        likes: [],
        saves: [{ id: 'save-2', user_id: 'different-user' }],
      },
    ]);

    (supabase.from as jest.Mock).mockImplementation((table: string) => {
      if (table === 'follows') {
        return followsQuery;
      }
      if (table === 'recipes') {
        return recipesQuery;
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const result = await getFollowingFeed(VIEWER_ID, 5, 0);
    expect(result).toHaveLength(1);
    expect(result[0].is_saved).toBe(false);
  });
});
