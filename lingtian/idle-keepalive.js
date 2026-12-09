/* 云间灵田 · 不碰设备也算“有人在用”（2026-12-09）。
 * 老师的要求（原话）：“你帮学生再设置一个自动退出的机制，比如多少时间没有操作的话就自动退出登录，防止有的学生在公用电脑上登录后忘记了退出”。
 * 自动退出由网站的 /js/live-idle.js 管（没选“保持登录”的设备 30 分钟没有操作就退出登录；鼠标、键盘、触摸它自己听），游戏页用
 * <script src="/js/live-idle.js" defer> 载入。灵田这边只做一件事：有些时候学生本来就不碰设备、但确实在用——静修计时进行中——
 * 就每分钟告诉它一声 ClassIdle.touch()；计时停了（暂停、完成、结束）就不再说。
 * 不依赖 live-idle.js：页面上没有 ClassIdle（本机开发、离线练习、那个文件还没上线、载入失败）时什么都不做，也不报错。
 * 用法：LingtianIdleKeep.set('focus', true / false)（focus-host.js 按静修的计时状态调）。几件事可以分别登记，任何一件在进行就每分钟说一声；
 * 开始的那一刻先说一声。LingtianIdleKeep.create({ win, every, setInterval, clearInterval }) 另起一份（测试用）。 */
(function (global) {
  'use strict';
  const EVERY = 60 * 1000;
  function create(options = {}) {
    const win = options.win || global, every = options.every > 0 ? options.every : EVERY;
    const startTimer = options.setInterval || ((fn, ms) => global.setInterval(fn, ms));
    const stopTimer = options.clearInterval || (handle => global.clearInterval(handle));
    const reasons = new Set();
    let timer = null;
    /** 告诉 live-idle.js “现在有人在用”；没有它、或者它出错，都当没这回事 */
    function touch() {
      const idle = win && win.ClassIdle;
      if (!idle || typeof idle.touch !== 'function') return false;
      try { idle.touch(); return true; } catch (_) { return false; }
    }
    function set(reason, on) {
      const key = String(reason || 'default'), before = reasons.size > 0;
      if (on) reasons.add(key); else reasons.delete(key);
      const now = reasons.size > 0;
      if (now && !before) { touch(); if (timer === null) timer = startTimer(() => { if (reasons.size) touch(); }, every); }
      else if (!now && timer !== null) { stopTimer(timer); timer = null; }
      return now;
    }
    return { set, touch, active: () => [...reasons] };
  }
  const main = create();
  global.LingtianIdleKeep = Object.freeze({ set: main.set, touch: main.touch, active: main.active, create });
})(typeof window !== 'undefined' ? window : globalThis);
