import { useState } from 'react';
import type { FrameInfo } from '../../../shared/types';
import { imgFallback, imgUrl, type Size } from '../api';

interface Props {
  rollId: string;
  frame: FrameInfo;
  size: Size;
  /** 图片加载后报告真实宽高比 */
  onRatio?: (ratio: number) => void;
}

/** 一张懒加载的照片：加载前是底色，加载好了淡入 */
export function Photo({ rollId, frame, size, onRatio }: Props) {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  if (state === 'failed') return <span className="photo-failed">没加载出来</span>;
  return (
    <img
      className={`photo${state === 'loaded' ? ' loaded' : ''}`}
      src={imgUrl(rollId, frame, size)}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={imgFallback(frame, size, () => setState('failed'))}
      onLoad={(e) => {
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
        if (w && h) onRatio?.(w / h);
        setState('loaded');
      }}
    />
  );
}
