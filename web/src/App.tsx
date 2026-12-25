import { useCallback, useEffect, useRef, useState } from 'react';
import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import { setLibrary } from './api';
import { setReauth, setToken, currentToken } from './auth';
import { ColorWall } from './components/ColorWall';
import { TopBar } from './components/TopBar';
import { AuthExpiredError, DriveAdapter, findFolder, prepareSignIn, savedToken } from './lib/drive';
import { errorMessage } from './lib/hash';
import { Library } from './lib/library';
import { RollPage } from './pages/Roll';
import { SettingsPage } from './pages/Settings';
import { Shelf } from './pages/Shelf';
import { loadSettings } from './settings';

type Phase =
  | { name: 'preparing' }
  | { name: 'signedOut'; error?: string }
  | { name: 'connecting' }
  | { name: 'ready' }
  | { name: 'error'; error: string };

function NotFound() {
  return (
    <div className="wrap state">
      <p>这个页面不存在。</p>
      <Link className="btn" to="/">
        回到片盒墙
      </Link>
    </div>
  );
}

export function App() {
  const settings = loadSettings();
  return <HashRouter>{settings.clientId ? <Gate /> : <SettingsPage first />}</HashRouter>;
}

function Gate() {
  const settings = loadSettings();
  const [phase, setPhase] = useState<Phase>({ name: 'preparing' });
  const signIn = useRef<(() => Promise<string>) | null>(null);
  const [canSignIn, setCanSignIn] = useState(false);

  const connect = useCallback(
    async (token: string) => {
      setToken(token);
      setPhase({ name: 'connecting' });
      try {
        const root = await findFolder(token, settings.folder);
        setLibrary(new Library(new DriveAdapter(currentToken, root.id, root.name)));
        setPhase({ name: 'ready' });
      } catch (err) {
        if (err instanceof AuthExpiredError) setPhase({ name: 'signedOut' });
        else setPhase({ name: 'error', error: errorMessage(err) });
      }
    },
    [settings.folder],
  );

  useEffect(() => {
    let cancelled = false;
    // 有没过期的登录就直接读云盘，不等 Google 登录组件加载
    const t = savedToken();
    if (t) connect(t);
    prepareSignIn(settings.clientId)
      .then((fn) => {
        if (cancelled) return;
        signIn.current = fn;
        // 登录过期后，界面里的“重新登录”按钮走这里，拿到新 token 后不用重新扫描
        setReauth(async () => {
          setToken(await fn());
        });
        setCanSignIn(true);
        if (!t) setPhase({ name: 'signedOut' });
      })
      .catch((err) => {
        if (cancelled) return;
        // 已经用旧登录打开了就不打断；正停在登录页的话说明按钮为什么不能用
        setPhase((p) =>
          p.name === 'ready' || p.name === 'connecting' ? p : { name: 'error', error: errorMessage(err) },
        );
      });
    return () => {
      cancelled = true;
    };
  }, [settings.clientId, connect]);

  const onSignIn = () => {
    if (!signIn.current) return;
    setPhase({ name: 'signedOut' });
    signIn.current()
      .then(connect)
      .catch((err) => setPhase({ name: 'signedOut', error: errorMessage(err) }));
  };

  if (phase.name === 'ready')
    return (
      <Routes>
        <Route path="/" element={<Shelf />} />
        <Route path="/roll/:id" element={<RollPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    );

  return (
    <Routes>
      <Route path="/settings" element={<SettingsPage />} />
      <Route
        path="*"
        element={
          <>
            <div className="wrap">
              <TopBar />
            </div>
            <div className="wrap">
              <ColorWall busy={phase.name === 'preparing' || phase.name === 'connecting'} />
            </div>
            <div className="wrap">
              <section className="signin">
                <h1>胶片架</h1>
                {phase.name === 'preparing' && <p className="state">正在准备…</p>}
                {phase.name === 'connecting' && <p className="state">正在打开 Google 云盘里的「{settings.folder}」…</p>}
                {phase.name === 'signedOut' && (
                  <>
                    <p className="signin-lead">用 Google 账号登录，只读取云盘「{settings.folder}」文件夹里的胶片。</p>
                    <button type="button" className="btn primary big" onClick={onSignIn} disabled={!canSignIn}>
                      {canSignIn ? '用 Google 登录' : '正在准备登录…'}
                    </button>
                    {phase.error && <p className="form-error">{phase.error}</p>}
                  </>
                )}
                {phase.name === 'error' && (
                  <div className="notice">
                    <strong>打不开云盘</strong>
                    <p>{phase.error}</p>
                    <p className="signin-links">
                      <button type="button" className="btn" onClick={() => window.location.reload()}>
                        重试
                      </button>
                      <Link className="btn" to="/settings">
                        检查设置
                      </Link>
                    </p>
                  </div>
                )}
              </section>
            </div>
          </>
        }
      />
    </Routes>
  );
}
