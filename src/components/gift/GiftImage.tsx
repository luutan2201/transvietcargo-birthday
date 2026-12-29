import type { GiftCatalogItem } from '../../types/entities';
import { giftCatalogService } from '../../services/gift/giftCatalogService';

interface Props {
  gift: Pick<GiftCatalogItem, 'name' | 'imagePaths'>;
  /** Index into imagePaths; defaults to the cover (first) image. */
  index?: number;
  height?: number | string;
  rounded?: number;
}

/** A gift's sample image, or a neutral placeholder when none was uploaded. */
export function GiftImage({ gift, index = 0, height = 110, rounded = 10 }: Props) {
  const path = gift.imagePaths[index];
  const box: React.CSSProperties = { width: '100%', height, borderRadius: rounded, overflow: 'hidden', background: '#e3eef1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7d949b', fontSize: 13 };
  if (!path) return <div style={box}>Chưa có ảnh</div>;
  return (
    <div style={box}>
      <img src={giftCatalogService.imageUrl(path)} alt={gift.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    </div>
  );
}

export function formatVnd(n: number): string {
  return `${n.toLocaleString('vi-VN')} đ`;
}
