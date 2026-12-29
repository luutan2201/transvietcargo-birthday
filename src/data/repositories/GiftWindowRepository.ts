import { supabase } from '../../lib/supabaseClient';
import { RepositoryError } from '../errors';

const TABLE = 'app_settings';
const FROM = 'gift_window_from';
const TO = 'gift_window_to';

/** Dates "YYYY-MM-DD", both inclusive. */
export interface GiftWindow { from: string; to: string }

/** Used until MKT saves a window (or if the table is not there yet). */
export const DEFAULT_GIFT_WINDOW: GiftWindow = { from: '2026-11-01', to: '2026-12-31' };

export class GiftWindowRepository {
  async get(): Promise<GiftWindow> {
    const { data, error } = await supabase.from(TABLE).select('key,value').in('key', [FROM, TO]);
    if (error) throw new RepositoryError(`Failed to load gift window: ${error.message}`, error);
    const map = Object.fromEntries((data as { key: string; value: string }[]).map((r) => [r.key, r.value]));
    return { from: map[FROM] ?? DEFAULT_GIFT_WINDOW.from, to: map[TO] ?? DEFAULT_GIFT_WINDOW.to };
  }

  async save(w: GiftWindow): Promise<void> {
    const { error } = await supabase.from(TABLE).upsert([
      { key: FROM, value: w.from, updated_at: new Date().toISOString() },
      { key: TO, value: w.to, updated_at: new Date().toISOString() },
    ]);
    if (error) throw new RepositoryError(`Failed to save gift window: ${error.message}`, error);
  }
}

export const giftWindowRepository = new GiftWindowRepository();
