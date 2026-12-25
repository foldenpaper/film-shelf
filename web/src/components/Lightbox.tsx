import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Roll } from '../../../shared/types';
import { filmLabel, fmtDate, imgFallback, imgUrl } from '../api';
import { driveViewUrl } from '../lib/drive';

interface Props {
  roll: Roll;
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}

/** 手指划过这么多像素就翻页 */
const SWIPE_PX = 56;

export function Lightbox({ roll, index, onIndex, onClose }: Props) {
  const frame = roll.frames[index];
  const last = roll.frames.length - 1;
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const photo = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ id: number; x: number } | null>(null);
  const swiped = useRef(false);
  // 记住“哪一张”加载好了，切换时不用重置，也不会和缓存图片的 onLoad 抢先后
  const [loadedFile, setLoadedFile] = useState<string | null>(null);
  const [failedFile, setFailedFile] = useState<string | null>(null);
  const loaded = loadedFile === frame.file;
  const failed = failedFile === frame.file;

  const go = useCallback(
    (step: number) => {
      const next = index + step;
      if (next >= 0 && next <= last) onIndex(next);
    },
    [index, last, onIndex],
  );

  // 原生模态框：焦点留在里面，Esc 和系统返回手势都走 close 事件
  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    closeButton.current?.focus({ preventScroll: true });
    document.body.classList.add('no-scroll');
    return () => document.body.classList.remove('no-scroll');
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  // 当前这张加载完再预加载前后，不和它抢带宽
  useEffect(() => {
    if (!loaded) return;
    for (const i of [index + 1, index - 1]) {
      const f = roll.frames[i];
      if (f) new Image().src = imgUrl(roll.id, f, 'preview');
    }
  }, [loaded, index, roll]);

  const close = () => dialog.current?.close();

  const shift = (px: number) => {
    photo.current?.style.setProperty('--swipe', `${px}px`);
    photo.current?.classList.toggle('swiping', px !== 0);
  };
  const onPointerDown = (e: PointerEvent) => {
    swiped.current = false;
    // 双指放大之后单指是用来移动画面的，不翻页
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
    swipe.current = e.pointerType === 'mouse' || !e.isPrimary || zoomed ? null : { id: e.pointerId, x: e.clientX };
    if (!swipe.current) shift(0);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (swipe.current?.id !== e.pointerId) return;
    const dx = e.clientX - swipe.current.x;
    if (Math.abs(dx) > 8) swiped.current = true;
    const atEnd = (dx > 0 && index === 0) || (dx < 0 && index === last);
    shift(atEnd ? dx / 4 : dx);
  };
  const onPointerEnd = (e: PointerEvent) => {
    if (swipe.current?.id !== e.pointerId) return;
    const dx = e.clientX - swipe.current.x;
    swipe.current = null;
    shift(0);
    if (e.type === 'pointerup' && Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
  };
  const onBackdrop = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget && !swiped.current) close();
  };

  const rows: [string, string | undefined][] = [
    ['片种', filmLabel(roll) || undefined],
    ['冲洗', fmtDate(roll.developed) || undefined],
    ['相机', roll.camera],
    ['镜头', roll.lens],
    ['地点', roll.location],
  ];

  return (
    <dialog ref={dialog} className="lb" aria-label={`第 ${frame.number} 张`} onClose={onClose}>
      <div
        className="lb-stage"
        onClick={onBackdrop}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <div className="lb-photo" ref={photo} onClick={onBackdrop}>
          <img
            key={`${frame.file}-ph`}
            className={`lb-ph${loaded ? ' done' : ''}`}
            src={imgUrl(roll.id, frame, 'thumb')}
            alt=""
            draggable={false}
            onError={imgFallback(frame, 'thumb')}
          />
          <img
            key={frame.file}
            className={`lb-img${loaded ? ' loaded' : ''}`}
            src={imgUrl(roll.id, frame, 'preview')}
            alt={frame.note ?? `第 ${frame.number} 张`}
            draggable={false}
            onLoad={() => setLoadedFile(frame.file)}
            onError={imgFallback(frame, 'preview', () => setFailedFile(frame.file))}
          />
          {failed && <p className="lb-failed">这张没有加载出来，可以试试「在云盘打开」</p>}
        </div>
        {!loaded && !failed && <span className="lb-progress" role="status" aria-label="正在加载大图" />}
        <button type="button" className="lb-nav prev" disabled={index === 0} onClick={() => go(-1)} aria-label="上一张">
          <Chevron d="M15 4 7 12l8 8" />
        </button>
        <button type="button" className="lb-nav next" disabled={index === last} onClick={() => go(1)} aria-label="下一张">
          <Chevron d="m9 4 8 8-8 8" />
        </button>
      </div>
      <aside className="lb-side">
        <p className="lb-no mono">
          ▸{frame.number}
          <span className="lb-count" aria-label={`第 ${index + 1} 张，共 ${roll.frames.length} 张`}>
            {index + 1} / {roll.frames.length}
          </span>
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
      <button ref={closeButton} type="button" className="lb-close" onClick={close} aria-label="关闭">
        <Chevron d="M5 5l14 14M19 5 5 19" />
      </button>
    </dialog>
  );
}

function Chevron({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
