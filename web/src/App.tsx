import { useCallback, useEffect, useRef, useState } from 'react';
import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import { setLibrary } from './api';
import { setReauth, setToken, currentToken } from './auth';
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
    prepareSignIn(settings.clientId)
      .then((fn) => {
        if (cancelled) return;
        signIn.current = fn;
        // 登录过期后，界面里的“重新登录”按钮走这里，拿到新 token 后不用重新扫描
        setReauth(async () => {
          setToken(await fn());
        });
        const t = savedToken();
        if (t) connect(t);
        else setPhase({ name: 'signedOut' });
      })
      .catch((err) => !cancelled && setPhase({ name: 'error', error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [settings.clientId, connect]);

  const onSignIn = () => {
    if (!signIn.current) return;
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
          <div className="wrap">
            <TopBar />
            <section className="signin">
              <h1>胶片架</h1>
              {phase.name === 'preparing' && <p className="state">正在准备…</p>}
              {phase.name === 'connecting' && <p className="state">正在打开 Google 云盘里的「{settings.folder}」…</p>}
              {phase.name === 'signedOut' && (
                <>
                  <p className="signin-lead">用 Google 账号登录，只读取云盘「{settings.folder}」文件夹里的胶片。</p>
                  <button type="button" className="btn primary big" onClick={onSignIn}>
                    用 Google 登录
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
        }
      />
    </Routes>
  );
}
