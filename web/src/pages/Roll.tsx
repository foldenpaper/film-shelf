import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Roll } from '../../../shared/types';
import { displayTitle, fetchRoll, filmLabel, fmtDate, processLabel } from '../api';
import { ErrorNotice } from '../components/ErrorNotice';
import { Canister } from '../components/Canister';
import { PhotoWall } from '../components/PhotoWall';
import { Lightbox } from '../components/Lightbox';
import { TopBar } from '../components/TopBar';
import { applyTint, filmTint } from '../theme';

export function RollPage() {
  const { id = '' } = useParams();
  const [roll, setRoll] = useState<Roll | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  // 正在看第几张写在网址里（?f=3）：手机的返回键只关大图，刷新也还在这一张
  const f = Number(params.get('f'));
  const open = roll && Number.isInteger(f) && f >= 1 && f <= roll.frames.length ? f - 1 : null;
  const pushed = (location.state as { pushed?: boolean } | null)?.pushed === true;

  // 关掉大图时，回到刚才看的那一张
  const lastOpen = useRef<number | null>(null);
  useEffect(() => {
    if (open === null && lastOpen.current !== null) {
      const tile = document.querySelector<HTMLElement>(`.tile[data-index="${lastOpen.current}"]`);
      tile?.scrollIntoView({ block: 'nearest' });
      tile?.focus({ preventScroll: true });
    }
    lastOpen.current = open;
  }, [open]);

  const onOpen = useCallback((i: number) => navigate(`?f=${i + 1}`, { state: { pushed: true } }), [navigate]);
  const onIndex = useCallback(
    (i: number) => navigate(`?f=${i + 1}`, { replace: true, state: { pushed } }),
    [navigate, pushed],
  );
  const onClose = useCallback(() => {
    if (pushed) navigate(-1);
    else navigate('?', { replace: true });
  }, [navigate, pushed]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    setRoll(null);
    setError(null);
    fetchRoll(id)
      .then((r) => !cancelled && setRoll(r))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  // 整个页面跟着这卷胶片的颜色走，离开时恢复
  const tint = roll ? filmTint(roll) : null;
  useLayoutEffect(() => {
    applyTint(tint);
    return () => applyTint(null);
  }, [tint]);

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
        <ErrorNotice title="打不开这卷" message={error} onRetry={() => setAttempt((n) => n + 1)} onError={setError} />
      </div>
    );

  if (!roll)
    return (
      <div className="wrap">
        <TopBar back />
        <p className="state">正在取片…</p>
      </div>
    );

  return (
    <div className="wrap wide">
      <TopBar back />
      <header className="roll-head">
        <Canister color={roll.color} iso={roll.iso} film={roll.film || roll.title} process={roll.process} />
        <div>
          <p className="roll-kicker mono">
            {[filmLabel(roll), processLabel(roll.process), roll.developed && `冲洗 ${fmtDate(roll.developed)}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <h1 className="roll-title">{displayTitle(roll)}</h1>
          <p className="roll-sub">{[`${roll.frameCount} 张`, roll.camera, roll.lens, roll.location].filter(Boolean).join(' · ')}</p>
        </div>
      </header>
      {roll.notes && <p className="roll-notes">{roll.notes}</p>}

      {roll.frames.length ? (
        <PhotoWall rollId={roll.id} frames={roll.frames} onOpen={onOpen} />
      ) : (
        <p className="state">这卷里的照片都被设成隐藏了。</p>
      )}

      <Details roll={roll} />

      {open !== null && <Lightbox roll={roll} index={open} onIndex={onIndex} onClose={onClose} />}
    </div>
  );
}

function Details({ roll }: { roll: Roll }) {
  const shot =
    roll.shotFrom && roll.shotTo && roll.shotFrom !== roll.shotTo
      ? `${fmtDate(roll.shotFrom)} – ${fmtDate(roll.shotTo)}`
      : fmtDate(roll.shotFrom ?? roll.shotTo);
  const rows: [string, string | undefined][] = [
    ['拍摄', shot || undefined],
    ['冲洗店', roll.lab],
    ['云盘文件夹', roll.folder],
  ];
  return (
    <footer className="details">
      {roll.warnings?.map((w) => (
        <p className="details-warn" key={w}>
          ⚠ {w}
        </p>
      ))}
      <dl>
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      <Link to="/" className="btn">
        ← 回到片盒墙
      </Link>
    </footer>
  );
}
