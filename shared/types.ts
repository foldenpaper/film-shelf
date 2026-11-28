/** 一格底片 */
export interface FrameInfo {
  /** 卷文件夹里的文件名 */
  file: string;
  /** 片边上印的帧号 */
  number: number;
  /** 文件版本（大小+修改时间），用于浏览器缓存 */
  v: string;
  /** 云盘文件 ID */
  id?: string;
  /** 云盘预览图链接 */
  thumb?: string;
  note?: string;
}

export interface RollSummary {
  id: string;
  /** 相对于胶片根目录的文件夹路径 */
  folder: string;
  title: string;
  film: string;
  iso?: number;
  /** C-41 / BW / E-6 / ECN-2 */
  process: string;
  developed?: string;
  shotFrom?: string;
  shotTo?: string;
  camera?: string;
  lens?: string;
  location?: string;
  lab?: string;
  notes?: string;
  /** 暗盒颜色 */
  color: string;
  frameCount: number;
  cover: FrameInfo | null;
  /** 片盒墙卡片上露出来的前几格 */
  preview: FrameInfo[];
  warnings?: string[];
}

export interface Roll extends RollSummary {
  frames: FrameInfo[];
}

export interface LibraryInfo {
  source: string;
  root: string;
  rollCount: number;
  frameCount: number;
  scannedAt: number;
  error?: string;
}

export interface RollsResponse {
  info: LibraryInfo;
  rolls: RollSummary[];
}
