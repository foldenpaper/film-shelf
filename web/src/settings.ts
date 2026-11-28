/** 用户在「设置」里填的内容，存在这台设备的浏览器里 */
const KEY = 'film-shelf-settings';

export interface Settings {
  clientId: string;
  folder: string;
}

const envClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '';

export function loadSettings(): Settings {
  let saved: Partial<Settings> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    /* ignore */
  }
  return { clientId: saved.clientId || envClientId, folder: saved.folder || '胶片' };
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
