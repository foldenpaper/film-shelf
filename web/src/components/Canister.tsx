import { memo, useId } from 'react';
import { LuckyC200, isLuckyC200 } from './canisters/LuckyC200';

interface Props {
  color: string;
  iso?: number;
  film: string;
  process: string;
  className?: string;
}

const mix = (c: string, other: string, pct: number) => `color-mix(in srgb, ${c}, ${other} ${pct}%)`;

/** 135 暗盒侧视图。通用造型：彩色筒身 + 白色标签，片从右侧的绒布口出来。 */
export const Canister = memo(function Canister({ color, iso, film, process, className = '' }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const body = `cb${uid}`;
  const metal = `cm${uid}`;
  const shade = `cs${uid}`;
  const name = film.toUpperCase();
  const long = name.length > 13;
  if (isLuckyC200(film)) {
    return (
      <svg viewBox="0 0 64 104" className={`canister ${className}`} aria-hidden="true">
        <LuckyC200 uid={uid} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 104" className={`canister ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={body} x1="0" x2="1">
          <stop offset="0" stopColor={mix(color, 'black', 50)} />
          <stop offset="0.16" stopColor={mix(color, 'black', 12)} />
          <stop offset="0.36" stopColor={mix(color, 'white', 24)} />
          <stop offset="0.6" stopColor={color} />
          <stop offset="1" stopColor={mix(color, 'black', 55)} />
        </linearGradient>
        <linearGradient id={metal} x1="0" x2="1">
          <stop offset="0" stopColor="#4a453f" />
          <stop offset="0.34" stopColor="#d6d0c5" />
          <stop offset="0.62" stopColor="#968f85" />
          <stop offset="1" stopColor="#3a3631" />
        </linearGradient>
        <linearGradient id={shade} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.38" />
          <stop offset="0.3" stopColor="#000" stopOpacity="0" />
          <stop offset="0.4" stopColor="#fff" stopOpacity="0.18" />
          <stop offset="0.7" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      {/* 出片口 */}
      <rect x="47" y="19" width="13" height="66" rx="2.6" fill="#1a1714" />
      <rect x="57.2" y="21" width="2.2" height="62" rx="1" fill="#3b2723" />
      {/* 轴头 */}
      <rect x="24" y="1" width="14" height="9" rx="1.6" fill="#221e1a" />
      <path d="M27 2.2v6.6M30 2.2v6.6M33 2.2v6.6M36 2.2v6.6" stroke="#4b453e" strokeWidth="0.9" />
      <rect x="6" y="9" width="48" height="8" rx="2.6" fill={`url(#${metal})`} />
      <rect x="8" y="16" width="44" height="72" fill={`url(#${body})`} />
      <rect x="6" y="87" width="48" height="8" rx="2.6" fill={`url(#${metal})`} />
      <rect x="26" y="95" width="10" height="6" rx="1.4" fill="#221e1a" />
      {/* 标签 */}
      <rect x="8" y="34" width="44" height="34" fill="#f4f0e7" />
      <rect x="8" y="34" width="44" height="34" fill={`url(#${shade})`} />
      <text x="30" y="27.5" textAnchor="middle" className="can-proc">
        {process}
      </text>
      <text x="30" y="55.5" textAnchor="middle" className="can-iso" fill={mix(color, 'black', 30)}>
        {iso ?? '135'}
      </text>
      <text
        x="30"
        y="63.6"
        textAnchor="middle"
        className="can-film"
        {...(long ? { textLength: 38, lengthAdjust: 'spacingAndGlyphs' } : {})}
      >
        {name.slice(0, 22)}
      </text>
      <text x="30" y="80" textAnchor="middle" className="can-proc">
        135
      </text>
    </svg>
  );
});
