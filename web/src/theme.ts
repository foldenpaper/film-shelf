import { isLuckyC200 } from './components/canisters/LuckyC200';
import type { RollSummary } from '../../shared/types';

export type Theme = 'lightbox' | 'darkroom';

const KEY = 'film-shelf-theme';

/** 和 theme.css 的 --bg-base、--tint-amount 一致，用来算手机状态栏的颜色 */
const BASE: Record<Theme, { bg: string; tint: number }> = {
  lightbox: { bg: '#f1e6d5', tint: 0.14 },
  darkroom: { bg: '#3b2a1f', tint: 0.17 },
};

let tint: string | null = null;

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** 等同于 CSS 的 color-mix(in srgb, a, b amount) */
export function mixHex(a: string, b: string, amount: number): string {
  const [x, y] = [channels(a), channels(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * amount).toString(16).padStart(2, '0')).join('')}`;
}

/** 状态栏颜色跟着页面背景走 */
function syncStatusBar() {
  const { bg, tint: amount } = BASE[getTheme()];
  const color = tint && /^#[0-9a-f]{6}$/i.test(tint) ? mixHex(bg, tint, amount) : bg;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'darkroom' ? 'darkroom' : 'lightbox';
}

export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  syncStatusBar();
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* 隐私模式下存不了，下次打开回到默认主题 */
  }
}

/** 这卷胶片的主色：跟暗盒走；黑白卷用暖灰 */
export function filmTint(r: Pick<RollSummary, 'film' | 'title' | 'process' | 'color'>): string {
  if (isLuckyC200(r.film || r.title)) return '#d8392d';
  return r.process === 'BW' ? '#8c8075' : r.color;
}

/** 让整个页面染上这卷胶片的颜色；传 null 恢复 */
export function applyTint(color: string | null) {
  tint = color;
  const root = document.documentElement;
  if (color) {
    root.style.setProperty('--tint', color);
    root.dataset.tinted = '';
  } else {
    root.style.removeProperty('--tint');
    delete root.dataset.tinted;
  }
  syncStatusBar();
}
