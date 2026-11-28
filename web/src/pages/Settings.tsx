import { useState } from 'react';
import { clearToken, savedToken } from '../lib/drive';
import { loadSettings, saveSettings } from '../settings';
import { TopBar } from '../components/TopBar';

export function SettingsPage({ first = false }: { first?: boolean }) {
  const initial = loadSettings();
  const [clientId, setClientId] = useState(initial.clientId);
  const [folder, setFolder] = useState(initial.folder);
  const [error, setError] = useState('');

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const id = clientId.trim();
    if (!/\.apps\.googleusercontent\.com$/.test(id)) {
      setError('客户端 ID 应该以 .apps.googleusercontent.com 结尾');
      return;
    }
    if (!folder.trim()) {
      setError('填一下云盘里放胶片的文件夹名');
      return;
    }
    saveSettings({ clientId: id, folder: folder.trim() });
    window.location.hash = '#/';
    window.location.reload();
  };

  return (
    <div className="wrap">
      <TopBar back={!first} />
      <section className="settings">
        <h1>{first ? '连接 Google 云盘' : '设置'}</h1>
        <p className="settings-lead">
          胶片架只从你的 Google 云盘读取照片，不在设备上保存任何文件。第一次使用需要填一个 Google「OAuth 客户端 ID」，
          怎么获取见项目里的 <code>docs/GOOGLE_SETUP.md</code>。
        </p>
        <form onSubmit={save} noValidate>
          <label>
            <span>OAuth 客户端 ID</span>
            <input
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setError('');
              }}
              placeholder="123456789-abc.apps.googleusercontent.com"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <label>
            <span>云盘里的胶片文件夹</span>
            <input
              value={folder}
              onChange={(e) => {
                setFolder(e.target.value);
                setError('');
              }}
              placeholder="胶片"
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <div className="settings-actions">
            <button type="submit" className="btn primary">
              保存
            </button>
            {!first && savedToken() && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  clearToken();
                  window.location.hash = '#/';
                  window.location.reload();
                }}
              >
                退出 Google 登录
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
