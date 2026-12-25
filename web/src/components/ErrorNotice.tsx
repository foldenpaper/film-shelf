import type { ReactNode } from 'react';
import { reauthenticate } from '../auth';

interface Props {
  title: string;
  message: string;
  /** 重试，或重新登录成功之后要做的事 */
  onRetry: () => void;
  onError: (message: string) => void;
  children?: ReactNode;
}

/** 出错提示：登录过期时给「重新登录」，其他错误给「重试」 */
export function ErrorNotice({ title, message, onRetry, onError, children }: Props) {
  const expired = /登录已过期/.test(message);
  return (
    <div className="notice" role="alert">
      <strong>{title}</strong>
      <p>{message}</p>
      <div className="notice-actions">
        <button
          type="button"
          className="btn"
          onClick={() => (expired ? reauthenticate().then(onRetry, (e: Error) => onError(e.message)) : onRetry())}
        >
          {expired ? '重新登录' : '重试'}
        </button>
        {children}
      </div>
    </div>
  );
}
