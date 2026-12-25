import type { CSSProperties } from 'react';

/** 几种胶卷的颜色 */
const TILES: [color: string, ratio: number][] = [
  ['#d8392d', 1.5],
  ['#c8892e', 1.5],
  ['#6f8a3a', 0.667],
  ['#2f6f8f', 1.5],
  ['#8a4f7d', 0.667],
  ['#d0702b', 1.5],
  ['#1e7a6c', 1.5],
  ['#c2a03a', 1.5],
];

/** 登录和读取时的画面：一面还没有照片的彩色照片墙 */
export function ColorWall({ busy = false }: { busy?: boolean }) {
  return (
    <div className={`wall color-wall${busy ? ' busy' : ''}`} aria-hidden="true">
      {TILES.map(([color, ratio], i) => (
        <span key={color} className="tile" style={{ '--r': ratio, '--tint': color, '--i': i } as CSSProperties} />
      ))}
    </div>
  );
}
