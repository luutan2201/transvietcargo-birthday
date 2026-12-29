import { supabase } from '../../lib/supabaseClient';
import { giftCatalogFromRow, giftCatalogToRow, type GiftCatalogRow } from '../supabase/rowMappers';
import type { GiftCatalogItem } from '../../types/entities';
import { RepositoryError } from '../errors';

const TABLE = 'gift_catalog';
const BUCKET = 'gift-catalog';

type GiftInput = Omit<GiftCatalogItem, 'id' | 'createdAt' | 'updatedAt'>;

export class GiftCatalogRepository {
  async list(): Promise<GiftCatalogItem[]> {
    const { data, error } = await supabase.from(TABLE).select('*').order('created_at', { ascending: false });
    if (error) throw new RepositoryError(`Failed to list gifts: ${error.message}`, error);
    return (data as GiftCatalogRow[]).map(giftCatalogFromRow);
  }

  async create(input: GiftInput): Promise<GiftCatalogItem> {
    const { data, error } = await supabase.from(TABLE).insert(giftCatalogToRow(input)).select().single();
    if (error) throw new RepositoryError(`Failed to create gift: ${error.message}`, error);
    return giftCatalogFromRow(data as GiftCatalogRow);
  }

  async update(id: string, patch: Partial<GiftInput>): Promise<GiftCatalogItem> {
    const { data, error } = await supabase
      .from(TABLE)
      .update({ ...giftCatalogToRow(patch), updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) throw new RepositoryError(`Failed to update gift: ${error.message}`, error);
    return giftCatalogFromRow(data as GiftCatalogRow);
  }

  async delete(id: string): Promise<void> {
    const { error } = await supabase.from(TABLE).delete().eq('id', id);
    if (error) throw new RepositoryError(`Failed to delete gift: ${error.message}`, error);
  }

  async uploadImage(file: File): Promise<string> {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type || 'image/jpeg' });
    if (error) throw new RepositoryError(`Failed to upload gift image: ${error.message}`, error);
    return path;
  }

  getPublicUrl(path: string): string {
    return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  async removeImages(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    await supabase.storage.from(BUCKET).remove(paths);
  }
}

export const giftCatalogRepository = new GiftCatalogRepository();
