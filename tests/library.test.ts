import { describe, expect, it } from 'vitest';
import { Library } from '../web/src/lib/library';
import { AuthExpiredError } from '../web/src/lib/drive';
import type { Entry, StorageAdapter } from '../web/src/lib/storage';

/** 内存里的假云盘：路径 → 文件内容（目录用 null） */
class MemoryAdapter implements StorageAdapter {
  kind = 'memory';
  rootLabel = '测试';
  constructor(private files: Record<string, string | null>) {}
  async list(path: string): Promise<Entry[]> {
    const prefix = path ? path + '/' : '';
    const names = new Map<string, boolean>();
    for (const [p, v] of Object.entries(this.files)) {
      if (!p.startsWith(prefix) || p === path) continue;
      const rest = p.slice(prefix.length);
      const [head, ...more] = rest.split('/');
      names.set(head, (names.get(head) ?? false) || more.length > 0 || v === null);
    }
    if (path && !names.size && !(path in this.files)) throw new Error('not found');
    return [...names].map(([name, isDir]) => ({ name, isDir, size: 100, mtime: 1, id: `id:${prefix}${name}`, thumb: `https://lh3.example/t/${name}=s220` }));
  }
  async read(path: string) {
    const v = this.files[path];
    if (typeof v !== 'string') throw new Error('not found');
    return new TextEncoder().encode(v);
  }
}

const files = {
  '2026.11.24-乐凯c200/000018820001.tif': '',
  '2026.11.24-乐凯c200/000018820002.tif': '',
  '2026.11.24-乐凯c200/000018820003.tif': '',
  '2026.11.24-乐凯c200/roll.json': '﻿' + JSON.stringify({ camera: 'FM2', frames: { '000018820002.tif': { hidden: true } } }),
  '2025/2025-01-02 HP5 400/IMG_9001.jpg': '',
  '2025/2025-01-02 HP5 400/IMG_9002.jpg': '',
  '2026-03-01 坏配置/1.jpg': '',
  '2026-03-01 坏配置/roll.json': '{ not json',
  '空文件夹': null,
  '说明.txt': '',
};

describe('Library', () => {
  it('扫描、排序、合并 roll.json、带上云盘 ID 和预览图', async () => {
    const lib = new Library(new MemoryAdapter(files));
    const rolls = await lib.list();
    expect(rolls.map((r) => r.folder)).toEqual(['2026.11.24-乐凯c200', '2026-03-01 坏配置', '2025/2025-01-02 HP5 400']);
    const lucky = (await lib.get(rolls[0].id))!;
    expect(lucky).toMatchObject({ film: '乐凯 C200', iso: 200, process: 'C-41', camera: 'FM2', developed: '2026-11-24', frameCount: 2 });
    expect(lucky.frames.map((f) => f.number)).toEqual([1, 3]);
    expect(lucky.frames[0]).toMatchObject({ id: 'id:2026.11.24-乐凯c200/000018820001.tif', thumb: 'https://lh3.example/t/000018820001.tif=s220' });
    expect(lib.info()).toMatchObject({ rollCount: 3, frameCount: 5 });
  });

  it('roll.json 写坏了只给警告', async () => {
    const bad = (await new Library(new MemoryAdapter(files)).list()).find((r) => r.folder.includes('坏配置'))!;
    expect(bad.warnings?.[0]).toMatch(/roll\.json/);
    expect(bad.frameCount).toBe(1);
  });

  it('黑白卷和流水号文件名', async () => {
    const hp5 = (await new Library(new MemoryAdapter(files)).list()).find((r) => r.folder.startsWith('2025/'))!;
    expect(hp5).toMatchObject({ film: 'HP5 400', process: 'BW', frameCount: 2 });
  });

  it('某一卷没读到时说出来，并保留上次的内容', async () => {
    const adapter = new MemoryAdapter(files);
    const list = adapter.list.bind(adapter);
    const lib = new Library(adapter);
    await lib.list();
    adapter.list = (p) => (p.startsWith('2026.11.24') ? Promise.reject(new Error('503')) : list(p));
    await lib.ensure(true);
    expect((await lib.list()).map((r) => r.folder)).toContain('2026.11.24-乐凯c200');
    expect(lib.info()).toMatchObject({ rollCount: 3, skipped: ['2026.11.24-乐凯c200'] });
    adapter.list = list;
    await lib.ensure(true);
    expect(lib.info().skipped).toBeUndefined();
  });

  it('扫描中途登录过期不当成空文件夹，之后可以马上重试', async () => {
    const adapter = new MemoryAdapter(files);
    const list = adapter.list.bind(adapter);
    const lib = new Library(adapter);
    adapter.list = (p) => (p ? Promise.reject(new AuthExpiredError()) : list(p));
    expect(await lib.list()).toEqual([]);
    expect(lib.info().error).toMatch(/登录已过期/);
    adapter.list = list;
    expect(await lib.list()).toHaveLength(3);
  });

  it('读不到根目录时报错而不是崩溃', async () => {
    const broken: StorageAdapter = { kind: 'x', rootLabel: 'x', list: () => Promise.reject(new Error('Google 登录已过期')), read: () => Promise.reject(new Error()) };
    const lib = new Library(broken);
    expect(await lib.list()).toEqual([]);
    expect(lib.info().error).toMatch(/登录已过期/);
  });
});
