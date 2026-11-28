/** 从文件夹名、文件名里读出胶片信息的纯函数 */

export const IMAGE_EXT = /\.(jpe?g|png|tiff?|webp|avif)$/i;

const DATE_RE = /^(\d{4})(?:([-.])(\d{1,2})(?:\2(\d{1,2}))?|(\d{2})(\d{2})?)$/;
const ISO_TOKEN = /^(\d{2,4})[TD]?$/i;

/** 2026-10-03 / 2026.10.03 / 20261003 / 2026-10 → 2026-10-03 / 2026-10 */
export function normalizeDate(s: string | undefined): string | undefined {
  if (!s) return undefined;
  const m = DATE_RE.exec(String(s).trim());
  if (!m) return undefined;
  const y = m[1];
  const mo = m[3] ?? m[5];
  const d = m[3] !== undefined ? m[4] : m[6];
  const month = Number(mo);
  if (month < 1 || month > 12) return undefined;
  const mm = mo.padStart(2, '0');
  if (d === undefined) return `${y}-${mm}`;
  const day = Number(d);
  if (day < 1 || day > 31) return undefined;
  return `${y}-${mm}-${d.padStart(2, '0')}`;
}

const ISO_VALUES = new Set([
  3, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50, 64, 80, 100, 125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250, 1600,
  3200, 6400,
]);

function isIsoValue(n: number): boolean {
  return ISO_VALUES.has(n);
}

/** Portra400 → Portra 400，HP5Plus400 → HP5 Plus 400，乐凯c200 → 乐凯 C200 */
export function prettifyFilm(s: string): string {
  return s
    .replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2')
    .replace(/([A-Za-z0-9])([\u4e00-\u9fff])/g, '$1 $2')
    .replace(/(\d)([A-Z][a-z])/g, '$1 $2')
    .replace(/(^|\s)([a-z]{1,2})(\d{2,4})(?=\s|$)/g, (_, a, l, n) => `${a}${l.toUpperCase()}${n}`)
    .replace(/([A-Za-z]{3,})(\d{2,4}[TD]?)$/, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 片名末尾的感光度：Portra 400 → 400，Vision3 500T → 500，HP5 → undefined */
export function extractIso(film: string): number | undefined {
  const m = /(?:^|[^\d])(\d{2,4})[TD]?$/i.exec(film.trim());
  if (!m) return undefined;
  const n = Number(m[1]);
  return isIsoValue(n) ? n : undefined;
}

const BW =
  /(hp5|fp4|delta|tri-?x|t-?max|acros|fomapan|kentmere|ortho|retro|double-?x|\bpan ?f\b|rpx|apx|gp3|shd|黑白|\bbw\b|b&w|b\/w)/i;
const E6 = /(velvia|provia|astia|ektachrome|e100|rdp|rvp|反转|slide|chrome)/i;
const ECN2 = /(vision ?3|52(0[37]|1[39])|250d|500t|\b50d\b|ecn)/i;

export function inferProcess(film: string): string {
  if (BW.test(film)) return 'BW';
  if (E6.test(film)) return 'E-6';
  if (ECN2.test(film)) return 'ECN-2';
  return 'C-41';
}

export function normalizeProcess(p: string | undefined, film: string): string {
  if (!p) return inferProcess(film);
  const s = p.trim().toUpperCase().replace(/\s+/g, '');
  if (['BW', 'B&W', 'B/W', '黑白'].includes(s)) return 'BW';
  if (s === 'C41' || s === 'C-41') return 'C-41';
  if (s === 'E6' || s === 'E-6') return 'E-6';
  if (s === 'ECN2' || s === 'ECN-2') return 'ECN-2';
  return p.trim();
}

export interface ParsedName {
  developed?: string;
  film: string;
  iso?: number;
  title: string;
}

/**
 * 「2026-10-03 Portra400 上海」或「2026-10-03_HP5 Plus 400_京都」
 * 有下划线时按下划线分段（每段里可以有空格），否则按空格分段。
 */
export function parseFolderName(name: string): ParsedName {
  const trimmed = name.trim();
  // 日期和后面的内容之间可以用空格、下划线或短横线隔开
  const m = /^(\d{4}[-.]\d{1,2}[-.]\d{1,2}|\d{8}|\d{4}[-.]\d{1,2})(?:[\s_-]+|$)(.*)$/.exec(trimmed);
  const developed = m ? normalizeDate(m[1]) : undefined;
  if (!m || !developed) return { film: '', title: trimmed };
  const rest = m[2];
  const sep = rest.includes('_') ? /_+/ : /\s/.test(rest) ? /\s+/ : /-+/;
  const tokens = rest.split(sep).map((t) => t.trim()).filter(Boolean);
  let filmToken = tokens.shift() ?? '';
  const next = tokens[0] ? ISO_TOKEN.exec(tokens[0]) : null;
  if (next && isIsoValue(Number(next[1]))) filmToken += ' ' + tokens.shift();
  const film = prettifyFilm(filmToken);
  return { developed, film, iso: extractIso(film), title: tokens.join(' ') };
}

export function naturalSort(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * 帧号：文件名里最后一段数字（00–40 之间且不重复）就用它，
 * 否则（比如 IMG_4567.jpg）按顺序 1、2、3…
 */
export function assignFrameNumbers(files: string[]): number[] {
  const digits = files.map((f) => /(\d+)(?!.*\d)/.exec(f.replace(/\.[^.]+$/, ''))?.[1] ?? '');
  const valid = (nums: number[]) =>
    nums.every((n) => Number.isInteger(n) && n >= 0 && n <= 40) && new Set(nums).size === nums.length;
  let nums = digits.map((d) => (d ? Number(d) : Number.NaN));
  if (valid(nums)) return nums;
  // 冲扫机的命名：000018820001 = 卷号 00001882 + 帧号 01，取最后两位
  if (digits.every((d) => d.length >= 4) && new Set(digits.map((d) => d.slice(0, -2))).size === 1) {
    nums = digits.map((d) => Number(d.slice(-2)));
    if (valid(nums)) return nums;
  }
  return files.map((_, i) => i + 1);
}

const PALETTES: Record<string, string[]> = {
  'C-41': ['#c8892e', '#b4492f', '#2f6f8f', '#6f8a3a', '#c2a03a', '#8a4f7d', '#d0702b'],
  BW: ['#3b3936', '#55524c', '#2a2d31', '#6a655d'],
  'E-6': ['#2c5aa3', '#1e7a6c', '#6e3f99'],
  'ECN-2': ['#8c2f2f', '#4d3b2a', '#a04428'],
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 暗盒颜色：同一种片总是同一个颜色 */
export function canisterColor(film: string, process: string): string {
  const pal = PALETTES[process] ?? PALETTES['C-41'];
  return pal[hash(film.toLowerCase().replace(/\s+/g, '')) % pal.length];
}
