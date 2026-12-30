import { useState } from 'react';
import type { GiftCatalogItem } from '../../types/entities';
import { giftCatalogService } from '../../services/gift/giftCatalogService';
import { ImageLightbox } from '../common/ImageLightbox';

interface Props {
  gift: Pick<GiftCatalogItem, 'name' | 'imagePaths'>;
  /** Index into imagePaths; defaults to the cover (first) image. */
  index?: number;
  rounded?: number;
  /** Click to see the picture full size. */
  zoomable?: boolean;
}

/** A gift's sample image in portrait (3:4), or a neutral placeholder when none was uploaded. */
export function GiftImage({ gift, index = 0, rounded = 10, zoomable = true }: Props) {
  const [open, setOpen] = useState(false);
  const path = gift.imagePaths[index];
  const box: React.CSSProperties = { width: '100%', aspectRatio: '3 / 4', borderRadius: rounded, overflow: 'hidden', background: '#e3eef1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7d949b', fontSize: 13, textAlign: 'center' };
  if (!path) return <div style={box}>Chưa có ảnh</div>;
  const url = giftCatalogService.imageUrl(path);
  return (
    <>
      <div
        style={{ ...box, cursor: zoomable ? 'zoom-in' : undefined }}
        onClick={zoomable ? (e) => { e.stopPropagation(); setOpen(true); } : undefined}
        title={zoomable ? 'Bấm để xem ảnh lớn' : undefined}
      >
        <img src={url} alt={gift.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
      {open && <ImageLightbox src={url} alt={gift.name} onClose={() => setOpen(false)} />}
    </>
  );
}

export function formatVnd(n: number): string {
  return `${n.toLocaleString('vi-VN')} đ`;
}
