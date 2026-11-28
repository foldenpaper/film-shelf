/** 当前登录状态，给界面里“重新登录”按钮用 */
let token: string | null = null;
let reauth: (() => Promise<void>) | null = null;

export const currentToken = () => {
  if (!token) throw new Error('还没有登录 Google');
  return token;
};

export function setToken(t: string | null) {
  token = t;
}

export function setReauth(fn: (() => Promise<void>) | null) {
  reauth = fn;
}

/** 必须在点击事件里调用 */
export function reauthenticate(): Promise<void> {
  return reauth ? reauth() : Promise.reject(new Error('请刷新页面后重新登录'));
}
