import { useEffect, useRef, useState, type RefObject } from 'react';
import type { FrameInfo } from '../../../shared/types';
import { imgFallback, imgUrl } from '../api';

interface Props {
  rollId: string;
  frames: FrameInfo[];
  /** 片边上印的片名，如 PORTRA 400 */
  edgeText: string;
  /** 冲洗日期 2026.10.03 */
  developed?: string;
  process: string;
  variant: 'full' | 'mini';
  /** 懒加载用的横向滚动容器 */
  scrollRoot?: RefObject<HTMLElement | null>;
  onOpen?: (index: number) => void;
}

/**
 * 135 片条。尺寸都按真实底片的毫米数换算：片宽 35、画面 36×24、
 * 帧距 38（正好 8 个齿孔，孔距 4.75）。CSS 里 --u = 片条高度 / 35。
 */
export function FilmStrip({ rollId, frames, edgeText, developed, process, variant, scrollRoot, onOpen }: Props) {
  const edge = edgeText.toUpperCase();
  return (
    <div className={`strip strip-${variant} ${process === 'BW' ? 'edge-bw' : 'edge-color'}`}>
      <div className="seg seg-lead">{variant === 'full' && <span className="edge edge-top">{edge}</span>}</div>
      {frames.map((f, i) => (
        <Frame
          key={f.file}
          rollId={rollId}
          frame={f}
          index={i}
          variant={variant}
          topText={i % 2 === 0 || !developed ? edge : `DEV ${developed}`}
          scrollRoot={scrollRoot}
          onOpen={onOpen}
        />
      ))}
      <div className="seg seg-tail" />
    </div>
  );
}

interface FrameProps {
  rollId: string;
  frame: FrameInfo;
  index: number;
  variant: 'full' | 'mini';
  topText: string;
  scrollRoot?: RefObject<HTMLElement | null>;
  onOpen?: (index: number) => void;
}

function Frame({ rollId, frame, index, variant, topText, scrollRoot, onOpen }: FrameProps) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(variant === 'mini');
  const [portrait, setPortrait] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (visible || !ref.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { root: scrollRoot?.current ?? null, rootMargin: '0px 1400px' },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [visible, scrollRoot]);

  const content = (
    <>
      <span className={`pic${portrait ? ' portrait' : ''}${loaded ? ' loaded' : ''}`}>
        {visible && (
          <img
            src={imgUrl(rollId, frame, variant === 'mini' ? 'mini' : 'thumb')}
            alt=""
            loading={variant === 'mini' ? 'lazy' : undefined}
            decoding="async"
            draggable={false}
            onError={imgFallback(frame, variant === 'mini' ? 'mini' : 'thumb')}
            onLoad={(e) => {
              const im = e.currentTarget;
              setPortrait(im.naturalHeight > im.naturalWidth * 1.05);
              setLoaded(true);
            }}
          />
        )}
      </span>
      {variant === 'full' && (
        <>
          <span className="edge edge-top">{topText}</span>
          <span className="edge edge-bot">
            <b>▸{frame.number}</b>
            {index % 2 === 1 && <i className="dx" />}
            <em>{frame.number}A</em>
          </span>
        </>
      )}
    </>
  );

  if (onOpen) {
    return (
      <button
        ref={ref as RefObject<HTMLButtonElement>}
        type="button"
        className="seg frame"
        data-index={index}
        aria-label={`第 ${frame.number} 张，打开大图`}
        onClick={() => onOpen(index)}
      >
        {content}
      </button>
    );
  }
  return (
    <div ref={ref as RefObject<HTMLDivElement>} className="seg frame" data-index={index}>
      {content}
    </div>
  );
}
