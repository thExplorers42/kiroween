import type { BBox } from '../lib/types'

/** A circular crop of one item from the meal photo, using the model's bounding box. */
export function FoodCrop({ src, bbox, aspect = 1, size = 56, className }: { src?: string; bbox: BBox | null; aspect?: number; size?: number; className?: string }) {
  const [x, y, w, h] = bbox ?? [0.15, 0.15, 0.7, 0.7]
  // work in units where image width = 1 and height = 1/aspect
  const bw = w
  const bh = h / aspect
  const side = Math.max(bw, bh) * 1.05
  const imgW = size / side
  const imgH = imgW / aspect
  const cx = (x + w / 2) * imgW
  const cy = (y + h / 2) * imgH
  return (
    <span className={`crop ${className ?? ''}`} style={{ width: size, height: size }} aria-hidden="true">
      {src && (
        <img
          src={src}
          alt=""
          draggable={false}
          style={{ width: imgW, height: imgH, left: size / 2 - cx, top: size / 2 - cy }}
        />
      )}
    </span>
  )
}
