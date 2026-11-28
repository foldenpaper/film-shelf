import { useEffect, useState } from 'react';
import type { Roll } from '../../../shared/types';
import { filmLabel, fmtDate, imgFallback, imgUrl } from '../api';
import { driveViewUrl } from '../lib/drive';

interface Props {
  roll: Roll;
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}

export function Lightbox({ roll, index, onIndex, onClose }: Props) {
  const frame = roll.frames[index];
  const last = roll.frames.length - 1;
  // 记住“哪一张”加载好了，切换时不用重置，也不会和缓存图片的 onLoad 抢先后
  const [loadedFile, setLoadedFile] = useState<string | null>(null);
  const loaded = loadedFile === frame.file;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
      else if (e.key === 'ArrowRight' && index < last) onIndex(index + 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, last, onIndex, onClose]);

  // 预加载前后两张
  useEffect(() => {
    for (const i of [index + 1, index - 1, index + 2]) {
      const f = roll.frames[i];
      if (f) new Image().src = imgUrl(roll.id, f, 'preview');
    }
  }, [index, roll]);

  useEffect(() => {
    document.body.classList.add('no-scroll');
    return () => document.body.classList.remove('no-scroll');
  }, []);

  const rows: [string, string | undefined][] = [
    ['片种', filmLabel(roll) || undefined],
    ['冲洗', fmtDate(roll.developed) || undefined],
    ['相机', roll.camera],
    ['镜头', roll.lens],
    ['地点', roll.location],
  ];

  return (
    <div className="lb" role="dialog" aria-modal="true" aria-label={`第 ${frame.number} 张`}>
      <div className="lb-stage" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="lb-photo" onClick={(e) => e.target === e.currentTarget && onClose()}>
          <img className="lb-ph" src={imgUrl(roll.id, frame, 'thumb')} alt="" onError={imgFallback(frame, 'thumb')} />
          <img
            key={frame.file}
            className={`lb-img${loaded ? ' loaded' : ''}`}
            src={imgUrl(roll.id, frame, 'preview')}
            alt={frame.note ?? `第 ${frame.number} 张`}
            onLoad={() => setLoadedFile(frame.file)}
            onError={imgFallback(frame, 'preview')}
          />
        </div>
        <button type="button" className="lb-nav prev" disabled={index === 0} onClick={() => onIndex(index - 1)} aria-label="上一张">
          ‹
        </button>
        <button type="button" className="lb-nav next" disabled={index === last} onClick={() => onIndex(index + 1)} aria-label="下一张">
          ›
        </button>
      </div>
      <aside className="lb-side">
        <p className="lb-no mono">No. {frame.number}</p>
        <p className="lb-count">
          第 {index + 1} 张，共 {roll.frames.length} 张
        </p>
        {frame.note && <p className="lb-note">{frame.note}</p>}
        <dl className="lb-meta">
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
        <div className="lb-actions">
          <a className="btn" href={imgUrl(roll.id, frame, 'full')} target="_blank" rel="noreferrer">
            查看原图
          </a>
          {driveViewUrl(frame) && (
            <a className="btn" href={driveViewUrl(frame)} target="_blank" rel="noreferrer">
              在云盘打开
            </a>
          )}
        </div>
        <p className="lb-file mono">{frame.file}</p>
        <p className="lb-hint">← → 切换 · Esc 关闭</p>
      </aside>
      <button type="button" className="lb-close" onClick={onClose} aria-label="关闭">
        ×
      </button>
    </div>
  );
}
