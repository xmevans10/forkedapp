const mockLimit = jest.fn();
const mockOrder = jest.fn(() => ({ limit: mockLimit }));
const mockSelect = jest.fn(() => ({ order: mockOrder }));
const mockFrom = jest.fn(() => ({ select: mockSelect }));

jest.mock('@services/supabase', () => ({
  supabase: {
    from: mockFrom,
  },
}));

const { fetchLatestPatchNotes } = require('../patchNotes');

describe('fetchLatestPatchNote', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns mapped patch notes when available', async () => {
    mockLimit.mockResolvedValueOnce({
      data: [
        {
          id: 'note-1',
          title: 'New in Forked',
          body: 'Fresh recipes\nBetter grocery lists',
          version: '1.4.0',
          updated_at: '2025-12-05T00:00:00.000Z',
          image_url: 'https://example.com/img.png',
        },
      ],
      error: null,
    });

    const result = await fetchLatestPatchNotes();

    expect(result).toEqual([
      {
        id: 'note-1',
        title: 'New in Forked',
        body: 'Fresh recipes\nBetter grocery lists',
        version: '1.4.0',
        updatedAt: '2025-12-05T00:00:00.000Z',
        imageUrl: 'https://example.com/img.png',
      },
    ]);
    expect(mockFrom).toHaveBeenCalledWith('patch_notes');
  });

  it('returns empty array when table is missing', async () => {
    mockLimit.mockResolvedValueOnce({
      data: null,
      error: { code: 'PGRST202' },
    });

    const result = await fetchLatestPatchNotes();

    expect(result).toEqual([]);
  });

  it('returns empty array on unexpected failure', async () => {
    mockLimit.mockRejectedValueOnce(new Error('network'));

    const result = await fetchLatestPatchNotes();

    expect(result).toEqual([]);
  });
});



