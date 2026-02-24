import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePatchNotesStore } from '../patchNotesStore';
import { fetchLatestPatchNotes } from '@services/patchNotes';

jest.mock('@services/patchNotes', () => ({
  fetchLatestPatchNotes: jest.fn(),
}));

const mockFetch = fetchLatestPatchNotes as jest.Mock;

describe('usePatchNotesStore', () => {
  const storage = new Map<string, string>();

  beforeEach(async () => {
    jest.clearAllMocks();
    usePatchNotesStore.getState().reset();

    storage.clear();
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(storage.has(key) ? storage.get(key) ?? null : null)
    );
    (AsyncStorage.setItem as jest.Mock).mockImplementation((key: string, value: string) => {
      storage.set(key, value);
      return Promise.resolve();
    });
    (AsyncStorage.removeItem as jest.Mock).mockImplementation((key: string) => {
      storage.delete(key);
      return Promise.resolve();
    });
    (AsyncStorage.clear as jest.Mock).mockImplementation(() => {
      storage.clear();
      return Promise.resolve();
    });
  });

  it('loads multiple notes and shows visible', async () => {
    mockFetch.mockResolvedValueOnce([
      {
        id: 'note-1',
        title: 'Fresh updates',
        body: 'A\nB',
        updatedAt: '2025-12-05T00:00:00.000Z',
        version: '1.0.0',
      },
      {
        id: 'note-2',
        title: 'Another',
        body: 'C\nD',
        updatedAt: '2025-12-06T00:00:00.000Z',
        version: '1.0.1',
      },
    ]);

    await usePatchNotesStore.getState().loadLatest();

    const state = usePatchNotesStore.getState();
    expect(state.notes.length).toBe(2);
    expect(state.currentIndex).toBe(0);
    expect(state.isVisible).toBe(true);
  });

  it('filters dismissed legacy id', async () => {
    await AsyncStorage.setItem('patch_notes:last_dismissed_id', 'note-1');
    mockFetch.mockResolvedValueOnce([
      {
        id: 'note-1',
        title: 'Fresh updates',
        body: 'A\nB',
        updatedAt: '2025-12-05T00:00:00.000Z',
        version: '1.0.0',
      },
      {
        id: 'note-2',
        title: 'Another',
        body: 'C\nD',
        updatedAt: '2025-12-06T00:00:00.000Z',
        version: '1.0.1',
      },
    ]);

    await usePatchNotesStore.getState().loadLatest();

    const state = usePatchNotesStore.getState();
    expect(state.notes.map((n) => n.id)).toEqual(['note-2']);
    expect(state.isVisible).toBe(true);
  });

  it('dismissAll stores latest timestamp and hides', async () => {
    mockFetch.mockResolvedValueOnce([
      {
        id: 'note-2',
        title: 'Patch',
        body: 'Details',
        updatedAt: '2025-12-07T00:00:00.000Z',
        version: '1.0.0',
      },
    ]);

    await usePatchNotesStore.getState().loadLatest();
    await usePatchNotesStore.getState().dismissAll();

    const state = usePatchNotesStore.getState();
    const storedTs = await AsyncStorage.getItem('patch_notes:last_dismissed_ts');

    expect(state.isVisible).toBe(false);
    expect(state.notes.length).toBe(0);
    expect(storedTs).toBe(String(new Date('2025-12-07T00:00:00.000Z').getTime()));
  });
});



