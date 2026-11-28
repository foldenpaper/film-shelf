export type Theme = 'darkroom' | 'lightbox';

const KEY = 'film-shelf-theme';

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'lightbox' ? 'lightbox' : 'darkroom';
}

export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* 隐私模式下存不了，下次打开回到默认主题 */
  }
}
