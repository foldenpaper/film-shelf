import type { FrameInfo, Roll, RollSummary, RollsResponse } from '../../shared/types';
import { fallbackUrl, previewUrl, type Size } from './lib/drive';
import type { Library } from './lib/library';

export type { Size };

let library: Library | null = null;
let rollsCache: RollsResponse | null = null;

export function setLibrary(l: Library | null) {
  library = l;
  rollsCache = null;
}

function lib(): Library {
  if (!library) throw new Error('还没有登录 Google');
  return library;
}

export const cachedRolls = () => rollsCache;

export async function fetchRolls(): Promise<RollsResponse> {
  const rolls = await lib().list();
  rollsCache = { info: lib().info(), rolls };
  return rollsCache;
}

export async function fetchRoll(id: string): Promise<Roll> {
  const roll = await lib().get(id);
  if (!roll) throw new Error(lib().info().error ?? '找不到这卷胶片');
  return roll;
}

export const refreshLibrary = () => lib().ensure(true);

export const imgUrl = (_rollId: string, f: FrameInfo, size: Size) => previewUrl(f, size);

/** <img onError>：预览图链接失效时换用备用地址，备用地址也不行才算失败 */
export function imgFallback(f: FrameInfo, size: Size, onFail?: () => void) {
  return (e: { currentTarget: HTMLImageElement }) => {
    const alt = fallbackUrl(f, size);
    if (alt && e.currentTarget.src !== alt) e.currentTarget.src = alt;
    else onFail?.();
  };
}

/** 片名 + 感光度，片名里已经有感光度就不重复 */
export function filmLabel(r: Pick<RollSummary, 'film' | 'iso'>): string {
  const film = r.film.trim();
  if (!r.iso) return film;
  if (new RegExp(`(^|\\D)${r.iso}[TD]?$`, 'i').test(film)) return film;
  return film ? `${film} ${r.iso}` : `ISO ${r.iso}`;
}

export function displayTitle(r: Pick<RollSummary, 'title' | 'film' | 'iso' | 'folder'>): string {
  return r.title || filmLabel(r) || r.folder.split('/').pop() || '未命名';
}

export const fmtDate = (d?: string) => (d ? d.replaceAll('-', '.') : '');

export const processLabel = (p: string) =>
  ({ BW: '黑白', 'C-41': '彩色负片', 'E-6': '反转片', 'ECN-2': '电影卷' })[p] ?? p;
