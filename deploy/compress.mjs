// 构建后预先压缩文本文件，服务器直接发送
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';

const root = new URL('../dist', import.meta.url);
for (const name of readdirSync(root, { recursive: true })) {
  if (!/\.(html|js|css|svg|webmanifest)$/.test(name)) continue;
  const file = join(decodeURIComponent(root.pathname), name);
  const raw = readFileSync(file);
  writeFileSync(`${file}.br`, brotliCompressSync(raw));
  writeFileSync(`${file}.gz`, gzipSync(raw, { level: 9 }));
}
