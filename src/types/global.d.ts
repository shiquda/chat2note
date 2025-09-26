// 扩展全局 chrome 和 browser 类型
declare const chrome: typeof import('chrome');
declare const browser: typeof import('browser');

// 扩展 Window 接口以包含 browser 对象
declare global {
  interface Window {
    browser?: typeof browser;
  }
}