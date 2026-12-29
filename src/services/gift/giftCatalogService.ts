import { giftCatalogRepository } from '../../data/repositories/GiftCatalogRepository';
import { compressImage } from '../../utils/compressImage';
import { ValidationError } from '../../data/errors';
import type { Customer, GiftCatalogItem } from '../../types/entities';

export interface GiftFilters {
  query?: string;
  category?: string;
  region?: string;
  supplier?: string;
  /** Inclusive price range in VND. */
  minPrice?: number;
  maxPrice?: number;
}

export function filterGifts(gifts: GiftCatalogItem[], f: GiftFilters): GiftCatalogItem[] {
  const q = (f.query ?? '').trim().toLowerCase();
  return gifts.filter((g) =>
    (!q || `${g.name} ${g.supplier}`.toLowerCase().includes(q)) &&
    (!f.category || g.category === f.category) &&
    (!f.region || g.region === f.region) &&
    (!f.supplier || g.supplier === f.supplier) &&
    (f.minPrice === undefined || g.price >= f.minPrice) &&
    (f.maxPrice === undefined || g.price <= f.maxPrice));
}

/** Guesses the gift category from the sales note ("Lan 6 cành" → Lan) so the
 * picker opens on the most likely category. */
export function guessCategory(note?: string): string {
  const t = (note ?? '').toLowerCase();
  if (t.includes('nến')) return 'Nến thơm';
  if (t.includes('lan')) return 'Lan';
  if (t.includes('trái cây')) return 'Giỏ trái cây';
  if (t.includes('hoa')) return 'Hoa cắm';
  if (t.includes('caravat') || t.includes('cà vạt')) return 'Caravat';
  if (t.includes('bánh')) return 'Bánh kem';
  if (t.includes('rượu')) return 'Rượu';
  return '';
}

/** Samples that suit a customer: same station, within the budget (when set). */
export function giftsForCustomer(gifts: GiftCatalogItem[], c: Pick<Customer, 'station' | 'giftBudget'>, opts: { category?: string; sameStation?: boolean; withinBudget?: boolean } = {}): GiftCatalogItem[] {
  return filterGifts(gifts, {
    category: opts.category,
    region: opts.sameStation === false ? undefined : c.station,
    maxPrice: opts.withinBudget === false || !c.giftBudget ? undefined : c.giftBudget,
  }).sort((a, b) => b.price - a.price);
}

export const giftCatalogService = {
  list: () => giftCatalogRepository.list(),
  imageUrl: (path: string) => giftCatalogRepository.getPublicUrl(path),

  async uploadImages(files: File[]): Promise<string[]> {
    const paths: string[] = [];
    for (const f of files) {
      if (!f.type.startsWith('image/')) throw new ValidationError('Vui lòng chọn file ảnh (PNG/JPG).');
      paths.push(await giftCatalogRepository.uploadImage(await compressImage(f)));
    }
    return paths;
  },

  create: (input: Omit<GiftCatalogItem, 'id' | 'createdAt' | 'updatedAt'>) => {
    validate(input);
    return giftCatalogRepository.create(input);
  },

  update: (id: string, patch: Partial<Omit<GiftCatalogItem, 'id' | 'createdAt' | 'updatedAt'>>) => {
    validate(patch);
    return giftCatalogRepository.update(id, patch);
  },

  async remove(gift: GiftCatalogItem) {
    await giftCatalogRepository.delete(gift.id);
    await giftCatalogRepository.removeImages(gift.imagePaths);
  },

  removeImageFiles: (paths: string[]) => giftCatalogRepository.removeImages(paths),
};

function validate(g: { name?: string; price?: number }) {
  if (g.name !== undefined && !g.name.trim()) throw new ValidationError('Nhập tên món quà');
  if (g.price !== undefined && (!Number.isFinite(g.price) || g.price < 0)) throw new ValidationError('Giá tiền không hợp lệ');
}
