import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchLatestPatchNotes, type PatchNote } from '@services/patchNotes';

interface PatchNotesState {
  notes: PatchNote[];
  currentIndex: number;
  isVisible: boolean;
  isLoading: boolean;
  error: string | null;
  loadLatest: () => Promise<void>;
  dismissAll: () => Promise<void>;
  setIndex: (index: number) => void;
  reset: () => void;
}

const LAST_DISMISSED_TS_KEY = 'patch_notes:last_dismissed_ts';
const LEGACY_LAST_DISMISSED_ID = 'patch_notes:last_dismissed_id';

export const usePatchNotesStore = create<PatchNotesState>((set, get) => ({
  notes: [],
  currentIndex: 0,
  isVisible: false,
  isLoading: false,
  error: null,

  loadLatest: async () => {
    const { isLoading } = usePatchNotesStore.getState();
    if (isLoading) return;

    set({ isLoading: true, error: null });

    try {
      const [notes, lastDismissedTs, legacyDismissedId] = await Promise.all([
        fetchLatestPatchNotes(),
        AsyncStorage.getItem(LAST_DISMISSED_TS_KEY),
        AsyncStorage.getItem(LEGACY_LAST_DISMISSED_ID),
      ]);

      // Legacy compatibility: if we only have a dismissed ID, suppress that single note
      const filteredByLegacy = legacyDismissedId
        ? notes.filter((n) => n.id !== legacyDismissedId)
        : notes;

      const dismissedTs = lastDismissedTs ? Number(lastDismissedTs) : 0;
      const freshNotes = filteredByLegacy.filter((n) => {
        const ts = new Date(n.updatedAt).getTime();
        return Number.isFinite(ts) ? ts > dismissedTs : true;
      });

      if (!freshNotes.length) {
        set({ notes: [], isVisible: false, isLoading: false, currentIndex: 0 });
        return;
      }

      set({
        notes: freshNotes,
        currentIndex: 0,
        isVisible: true,
        isLoading: false,
      });
    } catch (error) {
      console.error('[PatchNotesStore] Failed to load patch notes', error);
      set({
        error: 'Unable to load patch notes right now.',
        isVisible: false,
        isLoading: false,
      });
    }
  },

  dismissAll: async () => {
    const { notes } = get();
    if (!notes.length) {
      set({ isVisible: false });
      return;
    }

    const latestTs = Math.max(
      ...notes
        .map((n) => new Date(n.updatedAt).getTime())
        .filter((v) => Number.isFinite(v)),
      0,
    );

    try {
      await Promise.all([
        AsyncStorage.setItem(LAST_DISMISSED_TS_KEY, String(latestTs || Date.now())),
        AsyncStorage.removeItem(LEGACY_LAST_DISMISSED_ID),
      ]);
    } catch (error) {
      console.warn('[PatchNotesStore] Failed to persist dismissal', error);
    }

    set({ isVisible: false, notes: [], currentIndex: 0 });
  },

  setIndex: (index) => {
    const { notes } = get();
    if (index < 0 || index >= notes.length) return;
    set({ currentIndex: index });
  },

  reset: () => {
    set({
      notes: [],
      currentIndex: 0,
      isVisible: false,
      isLoading: false,
      error: null,
    });
  },
}));



