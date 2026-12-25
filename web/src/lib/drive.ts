/**
 * Google 登录 + Google Drive 只读访问，全部在浏览器里完成。
 * 照片不下载原图：用云盘自己生成的预览图（thumbnailLink），按需要的尺寸取。
 */
import type { FrameInfo } from '../../../shared/types';
import type { Entry, StorageAdapter } from './storage';

const SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const API = 'https://www.googleapis.com/drive/v3';
const FOLDER = 'application/vnd.google-apps.folder';
const TOKEN_KEY = 'film-shelf-token';

export class AuthExpiredError extends Error {
  constructor() {
    super('Google 登录已过期，请重新登录');
  }
}

// ---------- 登录 ----------

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken(opts?: { prompt?: string }): void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(cfg: {
            client_id: string;
            scope: string;
            callback: (r: TokenResponse) => void;
            error_callback?: (e: { type: string; message?: string }) => void;
          }): TokenClient;
          revoke(token: string, done?: () => void): void;
        };
      };
    };
  }
}

interface SavedToken {
  token: string;
  expiresAt: number;
}

export function savedToken(): string | null {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null') as SavedToken | null;
    return t && t.expiresAt > Date.now() + 60_000 ? t.token : null;
  } catch {
    return null;
  }
}

function saveToken(token: string, expiresIn: number) {
  try {
    localStorage.setItem(TOKEN_KEY, JSON.stringify({ token, expiresAt: Date.now() + expiresIn * 1000 }));
  } catch {
    /* 存不了就每次打开重新登录 */
  }
}

export function clearToken() {
  const t = savedToken();
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
  if (t) window.google?.accounts.oauth2.revoke(t);
}

let gisPromise: Promise<void> | null = null;
function loadGis(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve();
  gisPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      gisPromise = null;
      reject(new Error('加载 Google 登录组件失败，检查网络'));
    };
    document.head.appendChild(s);
  });
  return gisPromise;
}

/**
 * 先准备好登录组件；返回的 signIn 必须在点击事件里同步调用，否则弹窗会被浏览器拦截。
 */
export async function prepareSignIn(clientId: string): Promise<() => Promise<string>> {
  await loadGis();
  let pending: { resolve: (t: string) => void; reject: (e: Error) => void } | null = null;
  const client = window.google!.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPE,
    callback: (r) => {
      if (r.access_token) {
        saveToken(r.access_token, r.expires_in ?? 3600);
        pending?.resolve(r.access_token);
      } else pending?.reject(new Error(r.error_description || r.error || '登录失败'));
      pending = null;
    },
    error_callback: (e) => {
      // 有些浏览器（隔离策略）会误报 popup_closed，其实登录窗口还开着；
      // 这时不放弃，登录完成后 callback 照样会拿到 token
      if (e.type === 'popup_closed') return;
      pending?.reject(new Error(e.message || e.type));
      pending = null;
    },
  });
  return () =>
    new Promise<string>((resolve, reject) => {
      pending = { resolve, reject };
      client.requestAccessToken({ prompt: '' });
    });
}

// ---------- Drive API ----------

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  thumbnailLink?: string;
  imageMediaMetadata?: { width?: number; height?: number; rotation?: number };
}

/** 云盘记的是未旋转的宽高，rotation 是顺时针转了几个 90° */
function uprightSize(m: DriveFile['imageMediaMetadata']): { width: number; height: number } | undefined {
  if (!m?.width || !m.height) return undefined;
  return (m.rotation ?? 0) % 2 ? { width: m.height, height: m.width } : { width: m.width, height: m.height };
}

const RETRIES = 3;
const TIMEOUT_MS = 20_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 断网、限流（429）和云盘临时故障（5xx）会自动重试，不让一次抖动弄丢一整卷 */
async function driveFetch(token: string, url: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const last = attempt >= RETRIES;
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status === 401) throw new AuthExpiredError();
      if (last || (res.status !== 429 && res.status < 500)) return res;
    } catch (err) {
      if (err instanceof AuthExpiredError) throw err;
      if (last) throw new Error('连不上 Google 云盘，检查网络');
    }
    await sleep(300 * 2 ** attempt + Math.random() * 200);
  }
}

export async function driveGet<T>(token: string, url: string): Promise<T> {
  const res = await driveFetch(token, url);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(`Google 云盘返回错误（${res.status}）：${body?.error?.message ?? res.statusText}`);
  }
  return res.json() as Promise<T>;
}

const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** 在「我的云端硬盘」里按名字找胶片文件夹，优先找根目录下的 */
export async function findFolder(token: string, name: string): Promise<{ id: string; name: string }> {
  const base = `name = ${q(name)} and mimeType = '${FOLDER}' and trashed = false`;
  for (const extra of [" and 'root' in parents", '']) {
    const params = new URLSearchParams({ q: base + extra, fields: 'files(id,name)', pageSize: '10' });
    const data = await driveGet<{ files: { id: string; name: string }[] }>(token, `${API}/files?${params}`);
    if (data.files.length) return data.files[0];
  }
  throw new Error(`在 Google 云盘里没找到名为「${name}」的文件夹`);
}

export class DriveAdapter implements StorageAdapter {
  readonly kind = 'drive';
  readonly rootLabel: string;
  private readonly ids = new Map<string, string>();

  constructor(
    private readonly getToken: () => string,
    rootId: string,
    rootName: string,
  ) {
    this.ids.set('', rootId);
    this.rootLabel = `Google 云盘 · ${rootName}`;
  }

  private idOf(path: string): string {
    const id = this.ids.get(path);
    if (!id) throw new Error(`云盘里找不到 ${path}`);
    return id;
  }

  async list(path: string): Promise<Entry[]> {
    const parent = this.idOf(path);
    const out: Entry[] = [];
    let pageToken = '';
    do {
      const params = new URLSearchParams({
        q: `${q(parent)} in parents and trashed = false`,
        fields: 'nextPageToken, files(id,name,mimeType,size,modifiedTime,thumbnailLink,imageMediaMetadata(width,height,rotation))',
        pageSize: '1000',
        ...(pageToken ? { pageToken } : {}),
      });
      const data = await driveGet<{ files: DriveFile[]; nextPageToken?: string }>(this.getToken(), `${API}/files?${params}`);
      for (const f of data.files) {
        if (f.name.startsWith('.')) continue;
        const isDir = f.mimeType === FOLDER;
        this.ids.set(path ? `${path}/${f.name}` : f.name, f.id);
        out.push({
          name: f.name,
          isDir,
          size: Number(f.size ?? 0),
          mtime: Date.parse(f.modifiedTime ?? '') || 0,
          id: f.id,
          ...(f.thumbnailLink ? { thumb: f.thumbnailLink } : {}),
          ...uprightSize(f.imageMediaMetadata),
        });
      }
      pageToken = data.nextPageToken ?? '';
    } while (pageToken);
    return out;
  }

  /** 只用来读 roll.json 这种小文件 */
  async read(path: string): Promise<Uint8Array> {
    const res = await driveFetch(this.getToken(), `${API}/files/${this.idOf(path)}?alt=media`);
    if (!res.ok) throw new Error(`读取 ${path} 失败（${res.status}）`);
    return new Uint8Array(await res.arrayBuffer());
  }
}

// ---------- 预览图 ----------

export type Size = 'mini' | 'thumb' | 'preview' | 'full';

/** 长边像素。full 取云盘能给的最大预览（一般就是扫描原始分辨率） */
const EDGE: Record<Size, number> = { mini: 400, thumb: 800, preview: 2400, full: 6000 };

/** 云盘预览图链接末尾的 =s220 换成需要的尺寸，-rj 让它返回 JPEG（比 PNG 小得多） */
export function previewUrl(f: FrameInfo, size: Size): string {
  const edge = EDGE[size];
  if (f.thumb) {
    const base = f.thumb.replace(/=[^=/]*$/, '');
    return `${base}=s${edge}-rj`;
  }
  return fallbackUrl(f, size);
}

/** 预览图链接过期或取不到时，用云盘网页版的缩略图地址（依赖浏览器里的 Google 登录） */
export function fallbackUrl(f: FrameInfo, size: Size): string {
  return f.id ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(f.id)}&sz=s${EDGE[size]}` : '';
}

export const driveViewUrl = (f: FrameInfo) => (f.id ? `https://drive.google.com/file/d/${f.id}/view` : '');
