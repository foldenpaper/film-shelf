/**
 * 乐凯 C200 暗盒，照实物画：黑色盖子；左边一条红色竖带（DX 135-36）和浅绿细线；
 * 白色区域上是红色乐凯标志、「彩色胶卷 Process C-41」；下方红底上大号绿色 200。
 * 坐标和通用暗盒一致（viewBox 0 0 64 104，筒身 x 8–52、y 16–88），可以直接替换。
 */
export function LuckyC200({ uid }: { uid: string }) {
  const shade = `lks${uid}`;
  const clip = `lkc${uid}`;
  const cap = `lkm${uid}`;
  return (
    <>
      <defs>
        <linearGradient id={shade} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.42" />
          <stop offset="0.22" stopColor="#000" stopOpacity="0.05" />
          <stop offset="0.4" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id={cap} x1="0" x2="1">
          <stop offset="0" stopColor="#0b0b0b" />
          <stop offset="0.35" stopColor="#4a4a4a" />
          <stop offset="0.6" stopColor="#1e1e1e" />
          <stop offset="1" stopColor="#050505" />
        </linearGradient>
        <clipPath id={clip}>
          <rect x="8" y="16" width="44" height="72" />
        </clipPath>
      </defs>
      {/* 出片口 */}
      <rect x="47" y="19" width="13" height="66" rx="2.6" fill="#111" />
      <rect x="57.2" y="21" width="2.2" height="62" rx="1" fill="#2a1f1c" />
      {/* 轴头、上下盖（黑色） */}
      <rect x="24" y="1" width="14" height="9" rx="1.6" fill="#141414" />
      <path d="M27 2.2v6.6M30 2.2v6.6M33 2.2v6.6M36 2.2v6.6" stroke="#3a3a3a" strokeWidth="0.9" />
      <rect x="6" y="9" width="48" height="8" rx="2.6" fill={`url(#${cap})`} />
      <rect x="6" y="87" width="48" height="8" rx="2.6" fill={`url(#${cap})`} />
      <rect x="26" y="95" width="10" height="6" rx="1.4" fill="#141414" />

      {/* 筒身标签 */}
      <g clipPath={`url(#${clip})`}>
        <rect x="8" y="16" width="44" height="72" fill="#e3242b" />
        {/* 白色区域，下沿斜切 */}
        <path d="M18.6 16H52V58L18.6 70Z" fill="#fbfaf6" />
        {/* 左侧红带与浅绿线 */}
        <rect x="17.2" y="16" width="1.4" height="72" fill="#a9d86e" />
        <text x="12.6" y="58" textAnchor="middle" className="lk-dx">
          DX
        </text>
        <text x="12.6" y="63" textAnchor="middle" className="lk-dx">
          135-
        </text>
        <text x="12.6" y="72" textAnchor="middle" className="lk-36">
          36
        </text>
        <text transform="translate(20.6 66) rotate(-90)" className="lk-side">
          乐凯200 36 ISO200/24°
        </text>

        {/* 乐凯标志：红色 L 形标 + 字 */}
        <g transform="translate(22.5 24.5)">
          <path d="M0 0h2.6v7.2h5.2l-1.2 2.4H0Z" fill="#e3242b" />
          <path d="M3.6 3.4l4.8-2.2v1.9l-4.8 2.2Z M3.6 6.1l4.8-2.2v1.9l-4.8 2.2Z" fill="#e3242b" />
        </g>
        <text x="32.6" y="33.6" className="lk-logo">
          乐凯
        </text>
        <text x="22.6" y="40.6" className="lk-sub">
          彩色胶卷
        </text>
        <text x="22.6" y="45" className="lk-proc">
          Process C-41
        </text>

        {/* 绿色 200 */}
        <text x="49.5" y="81" textAnchor="end" className="lk-200">
          200
        </text>
        <rect x="8" y="16" width="44" height="72" fill={`url(#${shade})`} />
      </g>
    </>
  );
}

export const isLuckyC200 = (film: string) => /(乐凯|lucky)/i.test(film) && /200/.test(film);
