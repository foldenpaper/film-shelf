import { memo, useState, type CSSProperties } from 'react';
import type { FrameInfo } from '../../../shared/types';
import { Photo } from './Photo';

/** 135 画幅；云盘没给尺寸时先按它占位 */
const DEFAULT_RATIO = 3 / 2;

interface Props {
  rollId: string;
  frames: FrameInfo[];
  onOpen: (index: number) => void;
}

/** 照片墙：每行等高、左右对齐，照片按原比例显示不裁切（排版见 .wall） */
export const PhotoWall = memo(function PhotoWall({ rollId, frames, onOpen }: Props) {
  return (
    <div className="wall">
      {frames.map((f, i) => (
        <Tile key={f.file} rollId={rollId} frame={f} index={i} onOpen={onOpen} />
      ))}
    </div>
  );
});

function Tile({ rollId, frame, index, onOpen }: { rollId: string; frame: FrameInfo; index: number; onOpen: (i: number) => void }) {
  const [ratio, setRatio] = useState(frame.ratio ?? DEFAULT_RATIO);
  return (
    <button
      type="button"
      className="tile"
      style={{ '--r': ratio } as CSSProperties}
      data-index={index}
      aria-label={`第 ${frame.number} 张${frame.note ? `，${frame.note}` : ''}，打开大图`}
      onClick={() => onOpen(index)}
    >
      <Photo
        rollId={rollId}
        frame={frame}
        size="thumb"
        // 差一点点是缩放取整，不值得重排
        onRatio={(r) => Math.abs(r / ratio - 1) > 0.02 && setRatio(r)}
      />
      <span className="tile-label" aria-hidden="true">
        <b className="mono">{frame.number}</b>
        {frame.note}
      </span>
    </button>
  );
}
