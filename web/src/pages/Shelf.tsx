import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { RollSummary, RollsResponse } from '../../../shared/types';
import { cachedRolls, fetchRolls, filmLabel, refreshLibrary } from '../api';
import { ErrorNotice } from '../components/ErrorNotice';
import { ColorWall } from '../components/ColorWall';
import { RollCard } from '../components/RollCard';
import { TopBar } from '../components/TopBar';

let savedScroll = 0;
let savedFilter: string | null = null;

const yearOf = (r: RollSummary) => r.developed?.slice(0, 4) ?? '未标日期';

export function Shelf() {
  const [data, setData] = useState<RollsResponse | null>(cachedRolls);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<string | null>(savedFilter);

  const load = () =>
    fetchRolls()
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  // 要在页面换掉之前记下位置，换掉之后浏览器已经把滚动位置截短了
  useLayoutEffect(
    () => () => {
      savedScroll = window.scrollY;
    },
    [],
  );

  useEffect(() => {
    savedFilter = filter;
  }, [filter]);

  useLayoutEffect(() => {
    if (data && savedScroll) window.scrollTo(0, savedScroll);
    // 只在第一次有数据时恢复
  }, [data !== null]);

  const refresh = async () => {
    setBusy(true);
    try {
      await refreshLibrary();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rolls = data?.rolls ?? [];
  const films = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rolls) {
      const f = filmLabel(r) || '未知片种';
      m.set(f, (m.get(f) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [rolls]);

  const groups = useMemo(() => {
    const shown = filter ? rolls.filter((r) => (filmLabel(r) || '未知片种') === filter) : rolls;
    const m = new Map<string, RollSummary[]>();
    for (const r of shown) {
      const y = yearOf(r);
      if (!m.has(y)) m.set(y, []);
      m.get(y)!.push(r);
    }
    return [...m.entries()];
  }, [rolls, filter]);

  const info = data?.info;
  const problem = error ?? info?.error;

  return (
    <div className="wrap">
      <TopBar
        actions={
          <button type="button" className="btn" onClick={refresh} disabled={busy} title="重新读取网盘里的文件夹">
            {busy ? '读取中…' : '刷新'}
          </button>
        }
      />

      <section className="hero">
        <h1>胶片架</h1>
        {info && (
          <p className="hero-sub">
            {info.rollCount} 卷 · {info.frameCount} 张
            <span className="hero-src mono">{info.root}</span>
          </p>
        )}
        {films.length > 1 && (
          <div className="chips" role="group" aria-label="按片种筛选">
            <button type="button" className="chip" aria-pressed={filter === null} onClick={() => setFilter(null)}>
              全部<span className="n">{rolls.length}</span>
            </button>
            {films.map(([f, n]) => (
              <button
                key={f}
                type="button"
                className="chip"
                aria-pressed={filter === f}
                onClick={() => setFilter(filter === f ? null : f)}
              >
                {f}
                <span className="n">{n}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {problem && (
        <ErrorNotice
          title={rolls.length ? '没能刷新，下面是上次读到的' : '没读到胶片'}
          message={problem}
          onRetry={refresh}
          onError={setError}
        />
      )}

      {!problem && !!info?.skipped?.length && (
        <ErrorNotice
          title={`有 ${info.skipped.length} 个文件夹没读到`}
          message={info.skipped.join('、')}
          onRetry={refresh}
          onError={setError}
        />
      )}

      {!data && !error && (
        <div className="reading" role="status">
          <ColorWall busy />
          <p className="state">正在读取胶片…</p>
        </div>
      )}

      {data && !rolls.length && !info?.error && (
        <div className="empty">
          <h2>这里还没有胶片</h2>
          <p>在下面这个云盘文件夹里，一卷建一个子文件夹，把扫描好的照片放进去：</p>
          <p className="mono path">{info?.root}</p>
          <p>
            文件夹名按「冲洗日期 片种 标题」来写，例如 <code>2026-10-03 Portra400 上海</code>，然后点右上角的刷新。
          </p>
        </div>
      )}

      {groups.map(([year, list]) => (
        <section key={year} className="year">
          <div className="year-head">
            <h2 className="year-num">{year}</h2>
            <span className="year-count">
              {list.length} 卷 · {list.reduce((s, r) => s + r.frameCount, 0)} 张
            </span>
          </div>
          <div className="grid">
            {list.map((r, i) => (
              <RollCard key={r.id} roll={r} index={i} />
            ))}
          </div>
        </section>
      ))}
      <footer className="foot mono">
        FILM SHELF · 照片只从你的 Google 云盘读取 ·{' '}
        <Link to="/settings" className="foot-link">
          设置
        </Link>
      </footer>
    </div>
  );
}
