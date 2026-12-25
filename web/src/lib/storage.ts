export interface Entry {
  name: string;
  isDir: boolean;
  size: number;
  /** 毫秒时间戳 */
  mtime: number;
  /** 云盘文件 ID */
  id?: string;
  /** 云盘生成的预览图链接 */
  thumb?: string;
  /** 照片摆正后的宽高（像素），云盘不一定给 */
  width?: number;
  height?: number;
}

/** 胶片的存放处。路径相对于胶片根目录，用 / 分隔，'' 表示根目录。 */
export interface StorageAdapter {
  readonly kind: string;
  readonly rootLabel: string;
  list(path: string): Promise<Entry[]>;
  read(path: string): Promise<Uint8Array>;
}

export function joinPath(...parts: string[]): string {
  return parts.filter(Boolean).join('/').replace(/\/+/g, '/');
}
