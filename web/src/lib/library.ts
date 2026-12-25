import type { FrameInfo, LibraryInfo, Roll, RollSummary } from '../../../shared/types';
import { joinPath, type Entry, type StorageAdapter } from './storage';
import {
  IMAGE_EXT,
  assignFrameNumbers,
  canisterColor,
  extractIso,
  naturalSort,
  normalizeDate,
  normalizeProcess,
  parseFolderName,
} from './parse';
import { AuthExpiredError } from './drive';
import { errorMessage, hash, mapLimit } from './hash';

/** roll.json 里可以写的字段 */
export interface RollMeta {
  title?: string;
  film?: string;
  iso?: number | string;
  process?: string;
  developed?: string;
  shotFrom?: string;
  shotTo?: string;
  camera?: string;
  lens?: string;
  location?: string;
  lab?: string;
  notes?: string;
  cover?: string;
  color?: string;
  frames?: Record<string, { note?: string; hidden?: boolean }>;
}

interface RollRecord {
  roll: Roll;
}

const MAX_DEPTH = 2;
const PREVIEW_FRAMES = 3;
/** 同时向云盘发出的请求数 */
const CONCURRENCY = 8;

const str = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : undefined);
const num = (x: unknown) => {
  if (x === null || x === undefined || x === '') return undefined;
  const n = Number(x);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const COLOR_RE = /^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%]+\))$/i;

export class Library {
  private records = new Map<string, RollRecord>();
  private order: string[] = [];
  private scannedAt = 0;
  private error?: string;
  private skipped: string[] = [];
  private pending?: Promise<void>;

  constructor(
    private readonly adapter: StorageAdapter,
    private readonly ttlMs = 5 * 60_000,
  ) {}

  /** 第一次会等扫描完成；之后过期了就后台重新扫描，先返回旧结果 */
  async ensure(force = false): Promise<void> {
    if (this.pending) return force || !this.scannedAt ? this.pending : undefined;
    const stale = Date.now() - this.scannedAt > this.ttlMs;
    if (!force && this.scannedAt && !stale) return;
    this.pending = this.scan().finally(() => {
      this.pending = undefined;
    });
    if (force || !this.scannedAt) return this.pending;
  }

  info(): LibraryInfo {
    let frameCount = 0;
    for (const r of this.records.values()) frameCount += r.roll.frameCount;
    return {
      source: this.adapter.kind,
      root: this.adapter.rootLabel,
      rollCount: this.records.size,
      frameCount,
      scannedAt: this.scannedAt,
      ...(this.error ? { error: this.error } : {}),
      ...(this.skipped.length ? { skipped: this.skipped } : {}),
    };
  }

  async list(): Promise<RollSummary[]> {
    await this.ensure();
    return this.order.map((id) => {
      const { frames: _frames, ...summary } = this.records.get(id)!.roll;
      return summary;
    });
  }

  async get(id: string): Promise<Roll | undefined> {
    await this.ensure();
    return this.records.get(id)?.roll;
  }

  private async scan(): Promise<void> {
    try {
      const found: { folder: string; entries: Entry[] }[] = [];
      const skipped: string[] = [];
      await this.walk('', 0, found, skipped);
      const built = await mapLimit(found, CONCURRENCY, (f) => this.buildRoll(f.folder, f.entries));
      // 这次没读到的文件夹，上次读到过就先留着旧的
      for (const r of this.records.values()) {
        if (skipped.some((p) => r.roll.folder === p || r.roll.folder.startsWith(`${p}/`))) built.push(r);
      }
      built.sort((a, b) => {
        const da = a.roll.developed ?? '';
        const db = b.roll.developed ?? '';
        if (da !== db) return da < db ? 1 : -1;
        return naturalSort(b.roll.folder, a.roll.folder);
      });
      this.records = new Map(built.map((r) => [r.roll.id, r]));
      this.order = built.map((r) => r.roll.id);
      this.error = undefined;
      this.skipped = skipped.sort(naturalSort);
      this.scannedAt = Date.now();
    } catch (err) {
      this.error = `读取胶片目录失败：${errorMessage(err)}`;
      console.error(`[library] ${this.error}`);
    }
  }

  /** 有照片的文件夹就是一卷；没有的话往下找一层（支持 胶片/2026/某一卷 这种按年份分的结构） */
  private async walk(path: string, depth: number, out: { folder: string; entries: Entry[] }[], skipped: string[]): Promise<void> {
    let entries: Entry[];
    try {
      entries = await this.adapter.list(path);
    } catch (err) {
      if (!path || err instanceof AuthExpiredError) throw err;
      skipped.push(path);
      console.warn(`[library] 跳过 ${path}：${errorMessage(err)}`);
      return;
    }
    if (path && entries.some((e) => !e.isDir && IMAGE_EXT.test(e.name))) {
      out.push({ folder: path, entries });
      return;
    }
    if (depth >= MAX_DEPTH) return;
    const dirs = entries.filter((e) => e.isDir && !e.name.startsWith('.') && !e.name.startsWith('_'));
    await mapLimit(dirs, CONCURRENCY, (d) => this.walk(joinPath(path, d.name), depth + 1, out, skipped));
  }

  private async buildRoll(folder: string, entries: Entry[]): Promise<RollRecord> {
    const name = folder.split('/').pop()!;
    const parsed = parseFolderName(name);
    const warnings: string[] = [];

    let meta: RollMeta = {};
    const metaEntry = entries.find((e) => !e.isDir && e.name.toLowerCase() === 'roll.json');
    if (metaEntry) {
      try {
        const text = new TextDecoder().decode(await this.adapter.read(joinPath(folder, metaEntry.name))).replace(/^\uFEFF/, '');
        const json = JSON.parse(text);
        if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('内容应该是一个 { } 对象');
        meta = json;
      } catch (err) {
        if (err instanceof AuthExpiredError) throw err;
        warnings.push(`roll.json 没有读进来：${errorMessage(err)}`);
      }
    }

    const images = entries.filter((e) => !e.isDir && IMAGE_EXT.test(e.name)).sort((a, b) => naturalSort(a.name, b.name));
    const numbers = assignFrameNumbers(images.map((i) => i.name));
    const frameMeta = meta.frames && typeof meta.frames === 'object' ? meta.frames : {};

    const frames: FrameInfo[] = [];
    images.forEach((img, i) => {
      const fm = frameMeta[img.name] ?? {};
      if (fm.hidden) return;
      const note = str(fm.note);
      frames.push({
        file: img.name,
        number: numbers[i],
        v: hash(`${img.size}:${img.mtime}`).slice(0, 8),
        ...(img.id ? { id: img.id } : {}),
        ...(img.thumb ? { thumb: img.thumb } : {}),
        ...(img.width && img.height ? { ratio: img.width / img.height } : {}),
        ...(note ? { note } : {}),
      });
    });

    const film = str(meta.film) ?? parsed.film;
    const process = normalizeProcess(str(meta.process), film);
    const coverName = str(meta.cover);
    const cover = (coverName && frames.find((f) => f.file === coverName)) || frames[0] || null;
    if (coverName && cover?.file !== coverName) warnings.push(`封面 ${coverName} 不在这卷里`);
    const color = str(meta.color);

    const roll: Roll = {
      id: hash(folder).slice(0, 10),
      folder,
      title: str(meta.title) ?? (parsed.developed ? parsed.title : name),
      film,
      iso: num(meta.iso) ?? extractIso(film) ?? parsed.iso,
      process,
      developed: normalizeDate(str(meta.developed)) ?? parsed.developed,
      shotFrom: normalizeDate(str(meta.shotFrom)) ?? str(meta.shotFrom),
      shotTo: normalizeDate(str(meta.shotTo)) ?? str(meta.shotTo),
      camera: str(meta.camera),
      lens: str(meta.lens),
      location: str(meta.location),
      lab: str(meta.lab),
      notes: str(meta.notes),
      color: color && COLOR_RE.test(color) ? color : canisterColor(film || name, process),
      frameCount: frames.length,
      cover,
      preview: cover ? [cover, ...frames.filter((f) => f !== cover)].slice(0, PREVIEW_FRAMES) : [],
      frames,
      ...(warnings.length ? { warnings } : {}),
    };
    for (const k of Object.keys(roll) as (keyof Roll)[]) if (roll[k] === undefined) delete roll[k];
    return { roll };
  }
}
