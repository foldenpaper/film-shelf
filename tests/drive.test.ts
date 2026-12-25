import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthExpiredError, DriveAdapter, fallbackUrl, findFolder, previewUrl } from '../web/src/lib/drive';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('DriveAdapter', () => {
  it('分页列目录、记住子文件夹 ID、带 token', async () => {
    const calls: { url: URL; auth: string | null }[] = [];
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      const url = new URL(input);
      calls.push({ url, auth: new Headers(init?.headers).get('Authorization') });
      if (url.pathname.endsWith('/files/J')) return new Response('{"camera":"FM2"}');
      const q = url.searchParams.get('q') ?? '';
      if (q.startsWith("'ROOT'")) {
        return url.searchParams.get('pageToken')
          ? json({ files: [{ id: 'F2', name: '000018820002.tif', mimeType: 'image/tiff', size: '18212572', modifiedTime: '2026-11-28T09:21:08Z', thumbnailLink: 'https://lh3.googleusercontent.com/drive-storage/abc=s220', imageMediaMetadata: { width: 3000, height: 2000, rotation: 1 } }] })
          : json({ nextPageToken: 'p2', files: [
              { id: 'D1', name: '2026.11.24-乐凯c200', mimeType: 'application/vnd.google-apps.folder' },
              { id: 'X', name: '.DS_Store', mimeType: 'application/octet-stream' },
            ] });
      }
      if (q.startsWith("'D1'")) return json({ files: [{ id: 'J', name: 'roll.json', mimeType: 'application/json', size: '10' }] });
      if (url.pathname.endsWith('/files/J')) return new Response('{"camera":"FM2"}');
      return json({ error: { message: 'unexpected' } }, 500);
    });
    const a = new DriveAdapter(() => 'tok', 'ROOT', '胶片');
    const root = await a.list('');
    expect(root.map((e) => [e.name, e.isDir])).toEqual([['2026.11.24-乐凯c200', true], ['000018820002.tif', false]]);
    expect(root[1]).toMatchObject({ size: 18212572, id: 'F2', thumb: 'https://lh3.googleusercontent.com/drive-storage/abc=s220', width: 2000, height: 3000 });
    await a.list('2026.11.24-乐凯c200');
    expect(new TextDecoder().decode(await a.read('2026.11.24-乐凯c200/roll.json'))).toContain('FM2');
    expect(calls.every((c) => c.auth === 'Bearer tok')).toBe(true);
    expect(calls[1].url.searchParams.get('pageToken')).toBe('p2');
  });

  it('限流和临时故障会自动重试', async () => {
    const replies = [json({}, 503), json({}, 429), json({ files: [] })];
    let calls = 0;
    vi.stubGlobal('fetch', async () => replies[calls++]);
    expect(await new DriveAdapter(() => 'tok', 'ROOT', '胶片').list('')).toEqual([]);
    expect(calls).toBe(3);
  });

  it('401 变成“登录已过期”', async () => {
    vi.stubGlobal('fetch', async () => json({ error: { message: 'Invalid Credentials' } }, 401));
    await expect(new DriveAdapter(() => 'tok', 'ROOT', '胶片').list('')).rejects.toBeInstanceOf(AuthExpiredError);
  });

  it('按名字找胶片文件夹，名字里的引号要转义', async () => {
    const qs: string[] = [];
    vi.stubGlobal('fetch', async (input: string) => {
      qs.push(new URL(input).searchParams.get('q')!);
      return json({ files: qs.length === 1 ? [] : [{ id: 'R', name: "Tom's 胶片" }] });
    });
    expect(await findFolder('tok', "Tom's 胶片")).toEqual({ id: 'R', name: "Tom's 胶片" });
    expect(qs[0]).toContain("name = 'Tom\\'s 胶片'");
    expect(qs[0]).toContain("'root' in parents");
    expect(qs[1]).not.toContain("'root' in parents");
  });
});

describe('预览图地址', () => {
  const f = { file: 'a.tif', number: 1, v: 'x', id: 'F1', thumb: 'https://lh3.googleusercontent.com/drive-storage/abc=s220' };
  it('换成需要的尺寸并要 JPEG', () => {
    expect(previewUrl(f, 'mini')).toBe('https://lh3.googleusercontent.com/drive-storage/abc=s400-rj');
    expect(previewUrl(f, 'preview')).toBe('https://lh3.googleusercontent.com/drive-storage/abc=s2400-rj');
  });
  it('没有预览图链接时用备用地址', () => {
    expect(previewUrl({ ...f, thumb: undefined }, 'thumb')).toBe(fallbackUrl(f, 'thumb'));
    expect(fallbackUrl(f, 'thumb')).toBe('https://drive.google.com/thumbnail?id=F1&sz=s800');
  });
});
