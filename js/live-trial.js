/* 试讲模式（课堂完整版投屏页，2026-12-04 阶段 371）
 * 老师：“课堂完整版页面增加一个试讲模式，在该模式下点击核对，玩游戏等都是试讲，一旦关闭该模式，课堂完整版页面恢复初始状态。方便老师在上课之前先走一遍流程。”
 * 本脚本放在投屏页 <head> 最前面（build_courses.py 的 with_readable，screen 页面才有），先于页面里所有脚本运行：
 *   · 进入试讲（左下角“课堂”控件的“试讲”，live-room.js 调 ClassTrial.enter）：在本标签页的 sessionStorage 记下“这一页在试讲”，重新打开本页；
 *   · 试讲中：
 *     1. 本页的本机记录（localStorage）改存到本标签页的 sessionStorage（前缀 classlive-trial-ls:），读也只读这里——
 *        页面上的作答、核对、辩论流程计时、大屏游戏进度等都从空白开始，试讲期间写的都不碰真实的本机记录，也不影响同一台电脑上别的标签页；
 *        例外（照常读写真实的本机记录）：锁定页（classlive-teacher-lock*）、加密页记住的密码（staticrypt_*）、字号、“操作提示”开关、控件收起、
 *        全屏看题的放大倍数、弹幕循环开关——这些是老师的设置；还有老师的题目备注（classlive-tnote:，试讲里写的备注照常保存）；
 *     2. live-core.js 的 ClassLive.create 看到 ClassTrial.on，就给本页所有脚本一个只在这台电脑上的模拟课堂（试讲课堂、8 位虚拟同学），
 *        不初始化云开发 SDK，不往云端写、也不从云端读（见 live-core.js 的 trialProvider）；
 *     3. 页面顶上一枚“试讲中”的标签和一圈金色细边框（不挡内容，大屏游戏打开时也看得见），标签上有“退出试讲”；
 *   · 退出试讲（ClassTrial.exit）：丢掉本标签页里试讲期间的全部记录和标记，重新打开本页——页面回到进入试讲以前的样子，再连回正式课堂；
 *   · 只认这一页、这一个标签页：换到别的页面不试讲；关掉标签页试讲就没了；超过 4 小时没退出的，下次打开时自动回到正式课堂。
 */
(function () {
  'use strict';
  const FLAG = 'classlive-trial';
  const BOX = 'classlive-trial-ls:';
  const MAX_MS = 4 * 3600 * 1000;
  const PASS = [/^classlive-teacher-lock/, /^staticrypt_/, /^classlive-font/, /^classlive-hide-ops$/, /^classlive-room-bar-min$/, /-stage-zoom$/, /^danmaku:/, /^classlive-tnote:/];
  let ss = null;
  try { ss = window.sessionStorage; } catch (error) { ss = null; }
  const ssKeys = (test) => {
    const out = [];
    try { for (let i = 0; i < ss.length; i += 1) { const key = ss.key(i); if (key && test(key)) out.push(key); } } catch (error) { /* 读不了就当没有 */ }
    return out;
  };
  // 丢掉本标签页里的试讲记录和标记（进入新的一次试讲、退出试讲、试讲过期时）
  const drop = () => ssKeys((key) => key === FLAG || key.startsWith(BOX)).forEach((key) => { try { ss.removeItem(key); } catch (error) { /* 忽略 */ } });
  const reopen = () => {
    try { history.scrollRestoration = 'manual'; } catch (error) { /* 忽略 */ }
    location.replace(location.pathname + location.search);   // 回到页面最上面，同刚打开的样子
  };
  let info = null;
  try { info = JSON.parse((ss && ss.getItem(FLAG)) || 'null'); } catch (error) { info = null; }
  if (info && Date.now() - (Number(info.at) || 0) > MAX_MS) { drop(); info = null; }   // 超过 4 小时：自动回到正式课堂
  const on = Boolean(ss && info && info.path === location.pathname);

  window.ClassTrial = {
    on,
    info: on ? info : null,
    MAX_HOURS: MAX_MS / 3600000,
    // meta：{ course, unit, caseNo }——当前正式课堂只上一章里的一个案例时，试讲课堂也只上这个案例
    enter(meta) {
      if (!ss) { if (window.ClassLive && window.ClassLive.alert) window.ClassLive.alert({ eyebrow: '试讲模式', title: '当前浏览器不支持试讲模式', message: '浏览器禁用了 sessionStorage，无法保存试讲状态。', tone: 'warn', icon: 'warn' }); else window.alert('这个浏览器不能用试讲模式（无法使用 sessionStorage）。'); return; }
      drop();
      try { ss.setItem(FLAG, JSON.stringify({ ...(meta || {}), path: location.pathname, at: Date.now() })); } catch (error) { if (window.ClassLive && window.ClassLive.alert) window.ClassLive.alert({ eyebrow: '试讲模式', title: '没有进入试讲', message: '浏览器存不下试讲标记，请检查无痕模式或存储空间。', tone: 'warn', icon: 'warn' }); else window.alert('没有进入试讲：浏览器存不下试讲标记。'); return; }
      reopen();
    },
    exit() { drop(); reopen(); },
  };
  if (!on) return;

  // ---------- 本页的本机记录改存到本标签页（试讲期间） ----------
  let real = null;
  try { real = window.localStorage; } catch (error) { real = null; }
  if (real && typeof Storage !== 'undefined') {
    const proto = Storage.prototype;
    const orig = { get: proto.getItem, set: proto.setItem, remove: proto.removeItem, key: proto.key, clear: proto.clear };
    const lengthOf = Object.getOwnPropertyDescriptor(proto, 'length').get;
    const pass = (key) => PASS.some((re) => re.test(String(key)));
    const boxKeys = () => {
      const out = [];
      for (let i = 0; i < lengthOf.call(ss); i += 1) { const key = orig.key.call(ss, i); if (key && key.startsWith(BOX)) out.push(key.slice(BOX.length)); }
      return out;
    };
    const keys = () => {
      const out = [];
      for (let i = 0; i < lengthOf.call(real); i += 1) { const key = orig.key.call(real, i); if (key != null && pass(key)) out.push(key); }
      return out.concat(boxKeys().filter((key) => !pass(key)));
    };
    proto.getItem = function getItem(key) { return this !== real || pass(key) ? orig.get.call(this, key) : orig.get.call(ss, BOX + key); };
    proto.setItem = function setItem(key, value) { return this !== real || pass(key) ? orig.set.call(this, key, value) : orig.set.call(ss, BOX + key, String(value)); };
    proto.removeItem = function removeItem(key) { return this !== real || pass(key) ? orig.remove.call(this, key) : orig.remove.call(ss, BOX + key); };
    proto.key = function key(index) {
      if (this !== real) return orig.key.call(this, index);
      const list = keys();
      return index >= 0 && index < list.length ? list[index] : null;
    };
    proto.clear = function clear() {   // 只清试讲期间的记录，真实的本机记录不动
      if (this !== real) return orig.clear.call(this);
      return boxKeys().forEach((key) => orig.remove.call(ss, BOX + key));
    };
    Object.defineProperty(proto, 'length', { configurable: true, enumerable: true, get() { return this === real ? keys().length : lengthOf.call(this); } });
  }

  // ---------- “试讲中”标签和边框 ----------
  document.documentElement.classList.add('cl-trial');
  const show = () => {
    if (document.querySelector('.ctl-pill')) return;
    const style = document.createElement('style');
    style.dataset.readable = 'skip';
    style.textContent = `
    .ctl-frame { position: fixed; inset: 0; z-index: 2147483600; border: 3px solid #d9902a; box-shadow: inset 0 0 0 1px rgba(255,255,255,.55); pointer-events: none; }
    /* 贴着窗口上边的一枚小标签（高约 24px）：不压住页面和大屏的标题、按钮 */
    .ctl-pill { position: fixed; z-index: 2147483601; top: 0; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; max-width: calc(100vw - 24px);
      padding: 2px 4px 3px 10px; border-radius: 0 0 12px 12px; background: linear-gradient(180deg, #c27a1e, #9c5a10); color: #fff; box-shadow: 0 4px 12px rgba(80,44,6,.3);
      font: 700 12.5px/1.4 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; letter-spacing: .02em; white-space: nowrap; }
    .ctl-pill b { padding: 0 7px; border-radius: 999px; background: #fff3d6; color: #8a4b08; font-weight: 800; }
    .ctl-pill span { overflow: hidden; text-overflow: ellipsis; opacity: .95; }
    .ctl-pill button { flex: 0 0 auto; padding: 1px 10px; border: 1px solid rgba(255,255,255,.7); border-radius: 999px; background: rgba(255,255,255,.16); color: #fff; font: inherit; cursor: pointer; }
    .ctl-pill button:hover { background: rgba(255,255,255,.3); }
    @media (max-width: 720px) { .ctl-pill span { display: none; } }
    @media print { .ctl-frame, .ctl-pill { display: none !important; } }`;
    document.head.appendChild(style);
    const frame = document.createElement('div');
    frame.className = 'ctl-frame';
    frame.setAttribute('aria-hidden', 'true');
    const pill = document.createElement('div');
    pill.className = 'ctl-pill';
    pill.setAttribute('role', 'status');
    pill.setAttribute('data-ix', '');
    pill.innerHTML = '<b>试讲中</b><span>只在这台电脑上演示，不影响学生和计分</span><button type="button" data-ctl-exit>退出试讲</button>';
    ['click', 'keydown', 'keyup'].forEach((type) => pill.addEventListener(type, (event) => event.stopPropagation()));
    pill.querySelector('[data-ctl-exit]').addEventListener('click', async () => {
      const ok = window.ClassLive && window.ClassLive.confirm ? await window.ClassLive.confirm({
        eyebrow: '试讲模式',
        title: '退出试讲并连回正式课堂？',
        tone: 'warn',
        icon: 'logout',
        items: [
          { kind: 'fold', head: '清空试讲演示记录', body: '试讲期间产生的模拟作答与大屏进度会清掉，页面回到进入试讲前的样子。' },
          { kind: 'safe', head: '教师备注照常保留', body: '试讲期间写下的教师备注不会丢失。' },
        ],
        cancelText: '继续试讲',
        okText: '退出试讲',
      }) : window.confirm('退出试讲？\n试讲期间的记录都会清掉，页面回到进入试讲以前的样子，再连回正式课堂。\n（试讲里写的教师备注照常保留。）');
      if (ok) window.ClassTrial.exit();
    });
    document.body.appendChild(frame);
    document.body.appendChild(pill);
  };
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
