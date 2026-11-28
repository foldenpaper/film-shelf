import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { applyTheme, getTheme, type Theme } from '../theme';

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(getTheme);
  const next: Theme = theme === 'darkroom' ? 'lightbox' : 'darkroom';
  return (
    <button
      type="button"
      className="btn"
      onClick={() => {
        applyTheme(next);
        setTheme(next);
      }}
      title={next === 'lightbox' ? '切换到看片台（亮色）' : '切换到暗房（深色）'}
    >
      <span className={`theme-dot ${theme}`} aria-hidden="true" />
      {theme === 'darkroom' ? '暗房' : '看片台'}
    </button>
  );
}

export function TopBar({ back, actions }: { back?: boolean; actions?: ReactNode }) {
  return (
    <header className="topbar">
      {back ? (
        <Link to="/" className="btn back">
          ← 片盒墙
        </Link>
      ) : (
        <Link to="/" className="brand">
          <img src="favicon.svg" alt="" width={22} height={22} />
          <span>胶片架</span>
          <span className="brand-en">FILM SHELF</span>
        </Link>
      )}
      <div className="topbar-actions">
        {actions}
        <ThemeToggle />
      </div>
    </header>
  );
}
