import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Roll } from '../../../shared/types';
import { displayTitle, fetchRoll, filmLabel, fmtDate, processLabel } from '../api';
import { Canister } from '../components/Canister';
import { FilmStrip } from '../components/FilmStrip';
import { Lightbox } from '../components/Lightbox';
import { TopBar } from '../components/TopBar';

export function RollPage() {
  const { id = '' } = useParams();
  const [roll, setRoll] = useState<Roll | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    setRoll(null);
    fetchRoll(id)
      .then(setRoll)
      .catch((e: Error) => setError(e.message));
  }, [id]);

  useEffect(() => {
    if (roll) document.title = `${displayTitle(roll)} · 胶片架`;
    return () => {
      document.title = '胶片架 · Film Shelf';
    };
  }, [roll]);

  if (error)
    return (
      <div className="wrap">
        <TopBar back />
        <div className="notice">
          <strong>打不开这卷</strong>
          <p>{error}</p>
        </div>
      </div>
    );

  if (!roll)
    return (
      <div className="wrap">
        <TopBar back />
        <p className="state">正在取片…</p>
      </div>
    );

  const film = filmLabel(roll);
  return (
    <>
      <div className="wrap">
        <TopBar back />
        <header className="roll-head">
          <p className="roll-kicker mono">
            {[film, processLabel(roll.process), roll.developed && `冲洗 ${fmtDate(roll.developed)}`].filter(Boolean).join(' · ')}
          </p>
          <h1 className="roll-title">{displayTitle(roll)}</h1>
          <p className="roll-sub">{[`${roll.frameCount} 张`, roll.camera, roll.lens, roll.location].filter(Boolean).join(' · ')}</p>
        </header>
      </div>

      {roll.frames.length ? (
        <Stage roll={roll} open={open} onOpen={setOpen} />
      ) : (
        <div className="wrap">
          <p className="state">这卷里的照片都被设成隐藏了。</p>
        </div>
      )}

      <div className="wrap">
        <Envelope roll={roll} />
      </div>

      {open !== null && roll.frames[open] && (
        <Lightbox roll={roll} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

function Stage({ roll, open, onOpen }: { roll: Roll; open: number | null; onOpen: (i: number) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const [pos, setPos] = useState({ first: 0, last: 0, ratio: 0 });
  const lastOpen = useRef<number | null>(null);

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const frame = el.querySelector<HTMLElement>('.frame');
    const lead = el.querySelector<HTMLElement>('.seg-lead');
    if (!frame || !lead) return;
    const pitch = frame.offsetWidth;
    const n = roll.frames.length;
    const clamp = (v: number) => Math.max(0, Math.min(n - 1, v));
    const first = clamp(Math.floor((el.scrollLeft - lead.offsetWidth + pitch * 0.3) / pitch));
    const last = Math.max(first, clamp(Math.floor((el.scrollLeft + el.clientWidth - lead.offsetWidth - pitch * 0.3) / pitch)));
    const max = el.scrollWidth - el.clientWidth;
    setPos({ first, last, ratio: max > 0 ? el.scrollLeft / max : 0 });
  }, [roll.frames.length]);

  // 滚轮转横向、鼠标拖拽、方向键
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    // 页面正在上下滚动时经过片条，不要把滚轮抢过来
    let pageScrolledAt = 0;
    const onPageScroll = () => {
      pageScrolledAt = performance.now();
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (performance.now() - pageScrolledAt < 300) return;
      const max = el.scrollWidth - el.clientWidth;
      // 到头了就让页面正常上下滚
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    };
    let down = false;
    let startX = 0;
    let startLeft = 0;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true;
      dragged.current = false;
      startX = e.clientX;
      startLeft = el.scrollLeft;
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!dragged.current && Math.abs(dx) > 5) {
        dragged.current = true;
        el.classList.add('dragging');
      }
      if (dragged.current) el.scrollLeft = startLeft - dx;
    };
    const onUp = () => {
      down = false;
      el.classList.remove('dragging');
    };
    const onClickCapture = (e: MouseEvent) => {
      if (dragged.current) {
        e.stopPropagation();
        e.preventDefault();
        dragged.current = false;
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('click', onClickCapture, true);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onPageScroll, { passive: true });
    measure();
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onPageScroll);
    };
  }, [measure]);

  useEffect(() => {
    if (open !== null) return;
    const onKey = (e: KeyboardEvent) => {
      const el = scroller.current;
      if (!el || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      const pitch = el.querySelector<HTMLElement>('.frame')?.offsetWidth ?? 300;
      el.scrollBy({ left: (e.key === 'ArrowRight' ? 2 : -2) * pitch, behavior: 'smooth' });
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // 关掉大图时，把片条滚到刚才看的那一格
  useEffect(() => {
    if (open !== null) {
      lastOpen.current = open;
      return;
    }
    if (lastOpen.current === null) return;
    const target = scroller.current?.querySelector<HTMLElement>(`[data-index="${lastOpen.current}"]`);
    target?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    target?.focus({ preventScroll: true });
    lastOpen.current = null;
  }, [open]);

  const n = roll.frames.length;
  return (
    <>
      <section className="stage" aria-label="片条">
        <div className="stage-can">
          <Canister color={roll.color} iso={roll.iso} film={roll.film || roll.title} process={roll.process} />
        </div>
        <div className="stage-scroller" ref={scroller}>
          <div className="stage-track" onAnimationEnd={measure}>
            <FilmStrip
              rollId={roll.id}
              frames={roll.frames}
              edgeText={filmLabel(roll) || 'FILM'}
              developed={fmtDate(roll.developed)}
              process={roll.process}
              variant="full"
              scrollRoot={scroller}
              onOpen={onOpen}
            />
          </div>
        </div>
      </section>
      <div className="wrap scrub">
        <span className="mono">
          ▸ {roll.frames[pos.first]?.number}–{roll.frames[pos.last]?.number} · 共 {n} 张
        </span>
        <input
          type="range"
          min={0}
          max={1000}
          step={1}
          value={Math.round(pos.ratio * 1000)}
          aria-label="拖动浏览整卷"
          onChange={(e) => {
            const el = scroller.current;
            if (el) el.scrollLeft = (Number(e.target.value) / 1000) * (el.scrollWidth - el.clientWidth);
          }}
        />
        <span className="scrub-hint">滚轮 / 拖拽 / ← → 浏览，点一格看大图</span>
      </div>
    </>
  );
}

function Envelope({ roll }: { roll: Roll }) {
  const shot =
    roll.shotFrom && roll.shotTo && roll.shotFrom !== roll.shotTo
      ? `${fmtDate(roll.shotFrom)} – ${fmtDate(roll.shotTo)}`
      : fmtDate(roll.shotFrom ?? roll.shotTo);
  const rows: [string, string | undefined][] = [
    ['片种', filmLabel(roll) || undefined],
    ['工艺', roll.process ? `${roll.process}（${processLabel(roll.process)}）` : undefined],
    ['冲洗日期', fmtDate(roll.developed) || undefined],
    ['拍摄', shot || undefined],
    ['相机', roll.camera],
    ['镜头', roll.lens],
    ['地点', roll.location],
    ['冲洗店', roll.lab],
    ['张数', `${roll.frameCount} 张`],
  ];
  return (
    <section className="envelope" aria-label="这卷的信息">
      <div className="env-head">
        <span>冲洗袋 · Developing</span>
        <span>No. {roll.id.slice(0, 6).toUpperCase()}</span>
      </div>
      <dl className="env-grid">
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div className="env-row" key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      {roll.notes && <p className="env-notes">{roll.notes}</p>}
      <p className="env-folder mono">{roll.folder}</p>
      {roll.warnings?.map((w) => (
        <p className="env-warn" key={w}>
          ⚠ {w}
        </p>
      ))}
      <Link to="/" className="env-back">
        ← 放回片盒墙
      </Link>
    </section>
  );
}
