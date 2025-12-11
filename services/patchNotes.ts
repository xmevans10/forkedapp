import { supabase } from '@services/supabase';

export interface PatchNote {
  id: string;
  title: string;
  body: string;
  version?: string | null;
  updatedAt: string;
  imageUrl?: string | null;
}

const TABLE_NAME = 'patch_notes';

const columnSelection = 'id,title,body,version,updated_at,image_url';
const transientMissingTableErrors = new Set(['PGRST202', '42P01', 'PGRST205']);
let hasLoggedMissingTable = false;

export async function fetchLatestPatchNotes(limit = 5): Promise<PatchNote[]> {
  try {
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select(columnSelection)
      .order('updated_at', { ascending: false })
      .limit(limit);

    if (error) {
      if (error.code && transientMissingTableErrors.has(error.code)) {
        if (!hasLoggedMissingTable) {
          console.warn('[PatchNotes] patch_notes table not available yet');
          hasLoggedMissingTable = true;
        }
        return [];
      }

      console.error('[PatchNotes] Failed to fetch latest note', error);
      return [];
    }

    if (!data) {
      return [];
    }

    return data.map((item) => ({
      id: item.id,
      title: item.title ?? 'What’s New',
      body: item.body ?? '',
      version: item.version ?? null,
      updatedAt: item.updated_at,
      imageUrl: item.image_url ?? null,
    }));
  } catch (err) {
    console.error('[PatchNotes] Unexpected error fetching latest note', err);
    return [];
  }
}



