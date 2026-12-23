/* 云间灵田 · 星夜圣诞树冬日礼物（阶段 418，2026-12-20）。
 * 每年北京时间 12 月 25 日 06:00 起发放给学生，持续至 12 月 31 日 24:00（与全站“冬日限定”时间窗口一致；1 月 1 日起自动收起，来年 12 月 25 日 06:00 再出现）。
 * 1. 到点后进灵田弹出两段式礼盒对话框（沿用 winter-gift.css / pet-quest.css 的启封台与揭晓台视觉语言）：
 *    ① 启封台：朱红鎏金礼盒，点击拆开；
 *    ② 揭晓台：盒盖抬起、金光升起，现出星夜圣诞树徽章，提供“立即进入星夜圣诞树”链接与“先收进乾坤袋”按钮。
 * 2. 窗口期内，“乾坤袋”的“道具”区也会显示“星夜圣诞树（冬日限定 · 还剩 N 天）”入口，点击随时进入；到期后自动隐藏。
 * 3. 时间一律采用灵田服务器校准时钟（engine.now() / SpiritClock.now()），不依赖学生设备本地时间。
 * 4. 属于节日惊喜，不写入学生端“更新说明”。 */
(function (global) {
  'use strict';
  const doc = global.document;
  if (!doc) return;

  const BEIJING = 8 * 3600000;
  const DAY = 86400000;
  const KEY = 'lingtian-star-tree-gift:';
  const STEP = 1200;
  const TRIES = 300;
  const TREE_HREF = 'star-tree/?from=lingtian';

  const E = value => String(value === undefined || value === null ? '' : value)
    .replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const reduced = () => { try { return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (_) { return false; } };

  /** 计算 ms 这一刻（按北京时间 UTC+8）的星夜圣诞树开放窗口：每年 12 月 25 日 06:00 — 12 月 31 日 24:00 */
  function info(ms) {
    const now = Number.isFinite(ms) ? ms : currentNow();
    const d = new Date(now + BEIJING);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const day = d.getUTCDate();
    const startsAt = Date.UTC(year, 11, 25, 6, 0, 0) - BEIJING;
    const endsAt = Date.UTC(year + 1, 0, 1, 0, 0, 0) - BEIJING;
    const open = now >= startsAt && now < endsAt;
    const todayStart = Date.UTC(year, month, day) - BEIJING;
    const daysLeft = open ? Math.max(1, Math.round((endsAt - todayStart) / DAY)) : 0;
    const nextOpensAt = now < startsAt ? startsAt : Date.UTC(year + 1, 11, 25, 6, 0, 0) - BEIJING;
    const tag = open
      ? (daysLeft <= 1 ? '冬日限定 · 今天是最后一天' : '冬日限定 · 还剩 ' + daysLeft + ' 天')
      : '冬日限定';
    const shortLeft = open
      ? (daysLeft <= 1 ? '今天是最后一天' : '还剩 ' + daysLeft + ' 天 · 至 12 月 31 日')
      : '';
    return { open, year, startsAt, endsAt, daysLeft, nextOpensAt, label: '冬日限定', tag, shortLeft, href: TREE_HREF };
  }

  let boundEngine = null;
  let dialog = null;
  let shown = false;
  let timer = 0;
  let unlockTimer = 0;
  let tries = 0;
  let calm = 0;

  function currentNow() {
    try {
      if (boundEngine && typeof boundEngine.now === 'function') {
        const t = boundEngine.now();
        if (Number.isFinite(t) && t > 0) return t;
      }
      if (global.SpiritClock && typeof global.SpiritClock.now === 'function') {
        const t = global.SpiritClock.now();
        if (Number.isFinite(t) && t > 0) return t;
      }
    } catch (_) { /* 退回本机时钟 */ }
    return Date.now();
  }

  function accountTag() {
    try {
      const key = boundEngine && (boundEngine.accountKey || (boundEngine.player && boundEngine.player.alias));
      return String(key || 'local').slice(0, 24);
    } catch (_) { return 'local'; }
  }

  function claimKey(year) {
    return KEY + year + ':' + accountTag();
  }

  function isClaimed(year) {
    try { return global.localStorage.getItem(claimKey(year)) === '1'; } catch (_) { return false; }
  }

  function markClaimed(year) {
    try { global.localStorage.setItem(claimKey(year), '1'); } catch (_) { /* 浏览器禁用存储时本页不再弹 */ }
  }

  // ---------- 礼盒与星夜圣诞树矢量插画 ----------
  const DEFS = '<defs>' +
    '<linearGradient id="stg-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c94b3a"/><stop offset=".55" stop-color="#a53528"/><stop offset="1" stop-color="#7c231a"/></linearGradient>' +
    '<linearGradient id="stg-red-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7e261c"/><stop offset="1" stop-color="#5d1a13"/></linearGradient>' +
    '<linearGradient id="stg-red-top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e36d57"/><stop offset="1" stop-color="#bc4b39"/></linearGradient>' +
    '<linearGradient id="stg-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff5ca"/><stop offset=".42" stop-color="#ecc86e"/><stop offset=".72" stop-color="#b88b2c"/><stop offset="1" stop-color="#f3d88e"/></linearGradient>' +
    '<linearGradient id="stg-gold-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fcebb0"/><stop offset=".55" stop-color="#e4bd5b"/><stop offset="1" stop-color="#a47a25"/></linearGradient>' +
    '</defs>';

  const starDot = (x, y, r, o) => '<path d="M' + x + ' ' + (y - r) + 'L' + (x + r * .3) + ' ' + (y - r * .3) + 'L' + (x + r) + ' ' + y + 'L' + (x + r * .3) + ' ' + (y + r * .3) + 'L' + x + ' ' + (y + r) + 'L' + (x - r * .3) + ' ' + (y + r * .3) + 'L' + (x - r) + ' ' + y + 'L' + (x - r * .3) + ' ' + (y - r * .3) + 'Z" fill="#fff5d0" opacity="' + o + '"/>';

  function boxBody(cls) {
    return '<svg class="' + cls + '" viewBox="0 0 760 760" aria-hidden="true" focusable="false">' + DEFS +
      '<path d="M524 352 586 316V550L524 586Z" fill="url(#stg-red-side)"/>' +
      '<rect x="196" y="352" width="328" height="234" rx="10" fill="url(#stg-red)"/>' +
      '<path d="M545 340 565 328V562L545 574Z" fill="url(#stg-gold-v)" opacity=".82"/>' +
      '<rect x="336" y="352" width="48" height="234" fill="url(#stg-gold-v)"/>' +
      '<path d="M336 352V586M384 352V586" stroke="#966e22" stroke-width="2" opacity=".55"/>' +
      starDot(252, 418, 14, .75) + starDot(294, 518, 10, .58) + starDot(464, 412, 12, .72) + starDot(478, 526, 15, .75) + starDot(242, 544, 8, .5) +
      '<circle cx="436" cy="468" r="4" fill="#fff5d0" opacity=".6"/><circle cx="282" cy="466" r="3.5" fill="#fff5d0" opacity=".55"/>' +
      '<path d="M206 362H330M390 362H514" stroke="#f5a68e" stroke-width="3" stroke-linecap="round" opacity=".55"/>' +
      '</svg>';
  }

  function boxLid(cls) {
    return '<svg class="' + cls + '" viewBox="0 0 760 760" aria-hidden="true" focusable="false">' + DEFS +
      '<path d="M182 300 244 264H600L538 300Z" fill="url(#stg-red-top)"/>' +
      '<path d="M538 300 600 264V324L538 360Z" fill="url(#stg-red-side)"/>' +
      '<rect x="182" y="300" width="356" height="60" rx="8" fill="url(#stg-red)"/>' +
      '<path d="M200.9 289H556.9L581.1 275H225.1Z" fill="url(#stg-gold)"/>' +
      '<path d="M336 300 398 264H446L384 300Z" fill="url(#stg-gold)"/>' +
      '<rect x="336" y="300" width="48" height="60" fill="url(#stg-gold-v)"/>' +
      '<path d="M562 296 582 284V344L562 356Z" fill="url(#stg-gold-v)" opacity=".82"/>' +
      '<path d="M186 301H536L598 265" fill="none" stroke="#f8b69d" stroke-width="3" stroke-linecap="round" opacity=".6"/>' +
      '<path d="M391 266C362 286 336 318 318 336L334 346C352 330 374 302 395 276Z" fill="url(#stg-gold-v)" stroke="#966e22" stroke-width="2"/>' +
      '<path d="M393 266C420 288 446 316 462 340L446 348C430 328 408 302 388 276Z" fill="url(#stg-gold-v)" stroke="#966e22" stroke-width="2"/>' +
      '<path d="M387 262C352 206 290 206 300 246 306 270 352 278 387 268Z" fill="url(#stg-gold)" stroke="#966e22" stroke-width="2.4"/>' +
      '<path d="M395 262C430 206 492 206 482 246 476 270 430 278 395 268Z" fill="url(#stg-gold)" stroke="#966e22" stroke-width="2.4"/>' +
      '<path d="M380 258C356 232 322 228 322 246 322 258 350 264 380 262Z" fill="#b88b2c" opacity=".55"/>' +
      '<path d="M402 258C426 232 460 228 460 246 460 258 432 264 402 262Z" fill="#b88b2c" opacity=".55"/>' +
      '<ellipse cx="391" cy="264" rx="22" ry="18" fill="url(#stg-gold-v)" stroke="#966e22" stroke-width="2.4"/>' +
      '<path d="M380 256Q391 250 402 256" fill="none" stroke="#fff5ca" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>' +
      '</svg>';
  }

  /** 揭晓台上的星夜圣诞树徽章（精致手绘风矢量，不含系统 emoji） */
  function starTreeArt(idPrefix) {
    const p = idPrefix || 'stg-art';
    return '<svg class="stg-tree-svg" viewBox="0 0 240 240" aria-hidden="true" focusable="false">' +
      '<defs>' +
      '<radialGradient id="' + p + '-bg" cx=".5" cy=".42" r=".52"><stop offset="0" stop-color="#193b5c"/><stop offset=".62" stop-color="#0b1f3a"/><stop offset="1" stop-color="#050e20"/></radialGradient>' +
      '<radialGradient id="' + p + '-halo" cx=".5" cy=".48" r=".45"><stop offset="0" stop-color="#ffe599" stop-opacity=".42"/><stop offset=".55" stop-color="#f5b856" stop-opacity=".12"/><stop offset="1" stop-color="#f5b856" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + p + '-pine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#45b58a"/><stop offset=".52" stop-color="#217257"/><stop offset="1" stop-color="#124739"/></linearGradient>' +
      '<linearGradient id="' + p + '-star" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffce2"/><stop offset=".5" stop-color="#ffd56b"/><stop offset="1" stop-color="#e59a2c"/></linearGradient>' +
      '<linearGradient id="' + p + '-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4c4"/><stop offset=".5" stop-color="#e7be62"/><stop offset="1" stop-color="#a87b22"/></linearGradient>' +
      '</defs>' +
      '<circle cx="120" cy="120" r="108" fill="url(#' + p + '-bg)" stroke="url(#' + p + '-ring)" stroke-width="3.5"/>' +
      '<circle cx="120" cy="120" r="99" fill="none" stroke="#f7e2a0" stroke-width="1" stroke-dasharray="3 5" opacity=".45"/>' +
      '<circle cx="120" cy="116" r="88" fill="url(#' + p + '-halo)"/>' +
      // 远景星点
      '<circle cx="54" cy="64" r="1.8" fill="#fff3c4" opacity=".9"/><circle cx="186" cy="60" r="2.1" fill="#ccecff" opacity=".88"/>' +
      '<circle cx="44" cy="114" r="1.4" fill="#d9f2ff" opacity=".75"/><circle cx="196" cy="108" r="1.6" fill="#ffe6a3" opacity=".82"/>' +
      '<circle cx="72" cy="44" r="1.3" fill="#fff" opacity=".8"/><circle cx="168" cy="42" r="1.5" fill="#fff5cc" opacity=".85"/>' +
      '<path d="M62 84l1.8 4.6 4.6 1.8-4.6 1.8-1.8 4.6-1.8-4.6-4.6-1.8 4.6-1.8Z" fill="#ffe69e" opacity=".85"/>' +
      '<path d="M180 86l1.5 3.8 3.8 1.5-3.8 1.5-1.5 3.8-1.5-3.8-3.8-1.5 3.8-1.5Z" fill="#bde9ff" opacity=".8"/>' +
      // 树干与雪丘
      '<ellipse cx="120" cy="196" rx="68" ry="12" fill="#e9f2ff" opacity=".16"/>' +
      '<rect x="111" y="168" width="18" height="24" rx="4" fill="#6f4627" stroke="#3c2210" stroke-width="1.5"/>' +
      // 三层松枝
      '<path d="M120 112L58 174Q120 184 182 174Z" fill="url(#' + p + '-pine)" stroke="#0c3228" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M120 82L69 141Q120 151 171 141Z" fill="url(#' + p + '-pine)" stroke="#0c3228" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M120 56L84 107Q120 116 156 107Z" fill="url(#' + p + '-pine)" stroke="#0c3228" stroke-width="1.6" stroke-linejoin="round"/>' +
      // 流光星环丝带
      '<path d="M90 95C108 104 134 103 149 93" fill="none" stroke="#ffe599" stroke-width="2.6" stroke-linecap="round" opacity=".9"/>' +
      '<path d="M77 129C104 142 138 140 163 125" fill="none" stroke="#ffd875" stroke-width="3" stroke-linecap="round" opacity=".92"/>' +
      '<path d="M66 163C102 178 142 175 174 159" fill="none" stroke="#ffe7a3" stroke-width="3.2" stroke-linecap="round" opacity=".92"/>' +
      // 彩灯与星粒
      '<circle cx="104" cy="97" r="3.4" fill="#ff7c6e"/><circle cx="136" cy="96" r="3.2" fill="#82ecff"/>' +
      '<circle cx="94" cy="132" r="3.8" fill="#ffe072"/><circle cx="122" cy="136" r="3.6" fill="#ff94c4"/><circle cx="148" cy="130" r="3.5" fill="#88f2ff"/>' +
      '<circle cx="84" cy="166" r="4" fill="#ff7c6e"/><circle cx="112" cy="170" r="3.8" fill="#ffe482"/><circle cx="138" cy="169" r="3.8" fill="#82ecff"/><circle cx="160" cy="163" r="3.5" fill="#ff9cc7"/>' +
      // 树顶启明星
      '<circle cx="120" cy="48" r="18" fill="#ffe58c" opacity=".28"/>' +
      '<path d="M120 30L124.8 42.4L138 43.2L127.6 51.4L131 64L120 56.6L109 64L112.4 51.4L102 43.2L115.2 42.4Z" fill="url(#' + p + '-star)" stroke="#9e6d18" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<circle cx="120" cy="48" r="3" fill="#fffdf2"/>' +
      '</svg>';
  }

  /** 乾坤袋道具行里的小徽章 */
  function bagIconMarkup() {
    return starTreeArt('stg-bag');
  }

  const motes = '<i class="pq-chest-mote m1"></i><i class="pq-chest-mote m2"></i><i class="pq-chest-mote m3"></i><i class="pq-chest-mote m4"></i>';
  const orbits = '<div class="pq-orbit pq-orbit-one" aria-hidden="true"></div><div class="pq-orbit pq-orbit-two" aria-hidden="true"></div>';
  const closedBox = () => '<span class="pq-chest wg-box" aria-hidden="true"><span class="pq-chest-plinth"></span><span class="pq-chest-glow"></span>' + boxBody('pq-chest-body') + boxLid('pq-chest-lid wg-lid-shut') + motes + '</span>';
  const openingBox = () => '<span class="pq-chest wg-box is-opening" aria-hidden="true"><span class="pq-chest-glow"></span>' + boxBody('pq-chest-body') + '<span class="pq-chest-beam"></span>' + boxLid('pq-chest-lid') + motes + '</span>';

  function renderDialog(win, phase) {
    const uid = 'stg' + Date.now().toString(36);
    if (phase === 'box') {
      return '<section class="pq-cine pq-cine-choose is-ready wg-stage wg-stage-box stg-stage-box">' + orbits +
        '<header class="pq-cine-head"><span class="pq-eyebrow">冬 日 惊 喜 · 1 2 月 2 5 日</span><h2 id="' + uid + '-t" tabindex="-1"><b>一份星夜礼物</b><em>等你拆开</em></h2></header>' +
        '<button type="button" class="pq-chest-btn wg-box-btn" data-stg="open" aria-label="拆开星夜礼物">' + closedBox() + '<span class="pq-chest-name">拆开礼物</span></button>' +
        '<div class="pq-cine-caption"><span>星 夜 圣 诞 树 · 冬 日 限 定</span><strong>来自 Ray 老师的节日小惊喜</strong><small>点礼盒，拆开看看</small></div></section>';
    }
    return '<section class="pq-cine pq-cine-reveal wg-stage wg-stage-open stg-stage-open">' + orbits +
      '<header class="pq-cine-head"><span class="pq-eyebrow">冬 日 限 定 · 节 日 惊 喜</span><h2 id="' + uid + '-t" tabindex="-1"><b>星夜圣诞树</b><em>点亮冬夜星光</em></h2></header>' +
      '<div class="pq-reveal-stage wg-reveal-stage stg-reveal-stage"><div class="pq-reveal-casket">' + openingBox() + '</div><div class="stg-reveal-tree">' + starTreeArt('stg-pop') + '</div></div>' +
      '<p class="pq-story-text wg-line">这是一棵可以用手势操控的 3D 星夜粒子圣诞树——握拳聚合树影、张手散作星尘、比耶飘落雪花、捏合绽放烟花；也可以直接拖动旋转、轻点放烟花。</p>' +
      '<p class="pq-note">入口已为你收进「乾坤袋」的冬日限定道具中（' + E(win.tag) + '，开放至 12 月 31 日），随时都可以再回来欣赏。</p>' +
      '<div class="pq-actions">' +
      '<a class="pq-btn pq-btn-gold pq-btn-wide stg-go-link" href="' + E(win.href) + '" target="_blank" rel="noopener" data-stg="go">立即进入星夜圣诞树 ↗</a>' +
      '<button type="button" class="pq-btn pq-btn-line" data-stg="take">先收进乾坤袋</button>' +
      '</div></section>';
  }

  function toast(text, type) {
    try { global.LingtianHost && global.LingtianHost.toast && global.LingtianHost.toast(text, type || 'info'); } catch (_) { /* 忽略 */ }
  }

  function close() {
    if (!dialog) return;
    const node = dialog;
    dialog = null;
    try { node.close(); } catch (_) { /* 已经关了 */ }
    node.remove();
  }

  function open(customNow) {
    const win = info(customNow);
    close();
    dialog = doc.createElement('dialog');
    dialog.className = 'wg-gift stg-gift';
    dialog.innerHTML = '<div class="wg-card">' + renderDialog(win, 'box') + '</div>';
    doc.body.appendChild(dialog);
    const titleOf = () => dialog && dialog.querySelector('.pq-cine-head h2');
    dialog.setAttribute('aria-labelledby', titleOf().id);
    // Esc 关闭：未点“立即进入”或“先收进乾坤袋”时不记已收，下次进灵田仍会提醒
    dialog.addEventListener('cancel', () => { setTimeout(close, 0); });
    dialog.addEventListener('click', event => {
      const target = event.target.closest('[data-stg]');
      if (!target || !dialog) return;
      const act = target.dataset.stg;
      if (act === 'open') {
        dialog.querySelector('.wg-card').innerHTML = renderDialog(win, 'open');
        dialog.setAttribute('aria-labelledby', titleOf().id);
        const focus = () => { const el = dialog && dialog.querySelector('[data-stg="go"]'); if (el) el.focus({ preventScroll: true }); };
        if (reduced()) focus(); else setTimeout(focus, 2900);
        return;
      }
      if (act === 'go') {
        markClaimed(win.year);
        close();
        return;
      }
      if (act === 'take') {
        markClaimed(win.year);
        close();
        toast('「星夜圣诞树」已放入乾坤袋，12 月 31 日前随时可打开。', 'success');
      }
    });
    try { dialog.showModal(); } catch (_) { dialog.setAttribute('open', ''); }
    const button = dialog.querySelector('[data-stg="open"]');
    if (button) button.focus({ preventScroll: true });
  }

  function clear() {
    const splash = doc.getElementById('game-boot-splash');
    const cards = doc.getElementById('cards-host');
    const bridge = global.LingtianBridge;
    const body = doc.body;
    if (doc.hidden || (splash && !splash.hidden) || body.classList.contains('game-booting')) return false;
    if (Array.from(doc.querySelectorAll('dialog[open]')).some(node => node !== dialog)) return false;
    if (cards && !cards.hidden) return false;
    if (body.dataset.focusOpen === '1' || body.classList.contains('lp-panel-open')) return false;
    if (body.dataset.fullscreenPage && body.dataset.fullscreenPage !== 'garden') return false;
    if (doc.querySelector('.game-sheet:not([hidden])')) return false;
    if (global.SpiritWinterGift && global.SpiritWinterGift.isOpen) return false;
    if (global.SpiritChestGift && global.SpiritChestGift.isOpen) return false;
    if (bridge && 'profile' in bridge) {
      const profile = bridge.profile;
      if (profile && profile.needsAlias) return false;
    }
    return true;
  }

  function attempt() {
    timer = 0;
    const win = info();
    if (!win.open || isClaimed(win.year) || shown || dialog) return;
    calm = clear() ? calm + 1 : 0;
    if (calm >= 2) {
      shown = true;
      open();
      return;
    }
    if (++tries < TRIES) timer = setTimeout(attempt, STEP);
  }

  function scheduleUnlock(win) {
    clearTimeout(unlockTimer);
    unlockTimer = 0;
    const left = win.startsAt - currentNow();
    if (left > 0 && left <= 12 * 3600000) {
      unlockTimer = setTimeout(() => {
        offer(boundEngine);
      }, left + 1200);
    }
  }

  /** 灵田启动或切回前台时调用：在 12 月 25 日 06:00 — 12 月 31 日 24:00 间且尚未领过时，安静排队弹出礼盒 */
  function offer(engine) {
    if (engine) boundEngine = engine;
    const win = info();
    if (!win.open) {
      if (currentNow() < win.startsAt) scheduleUnlock(win);
      return;
    }
    if (isClaimed(win.year) || shown || dialog || timer || tries >= TRIES) return;
    calm = 0;
    timer = setTimeout(attempt, STEP);
  }

  /** 给乾坤袋“道具”区用的 HTML（窗口外返回空串，完全不出现） */
  function bagItemMarkup(nowMs) {
    const win = info(nowMs);
    if (!win.open) return '';
    return '<li class="bag-item bag-item-winter">' +
      '<span class="bag-item-icon bag-item-icon-tree">' + bagIconMarkup() + '</span>' +
      '<div class="bag-item-body">' +
        '<div class="bag-item-head"><strong>星夜圣诞树</strong><span class="bag-winter-badge">' + E(win.label) + '</span><span class="bag-winter-left">' + E(win.shortLeft) + '</span></div>' +
        '<p>来自 Ray 老师的冬日礼物：可用手势点亮、触控旋转的 3D 星夜粒子圣诞树，12 月 31 日后自动收起。</p>' +
      '</div>' +
      '<a class="bag-tree-go" href="' + E(win.href) + '" target="_blank" rel="noopener" data-stg-bag-open="' + win.year + '">进入圣诞树 ↗</a>' +
      '</li>';
  }

  // 如果同学先从乾坤袋打开了圣诞树，也记为已收下礼物，避免关掉乾坤袋后又重复弹礼盒
  doc.addEventListener('click', event => {
    const link = event.target && event.target.closest && event.target.closest('[data-stg-bag-open]');
    if (!link) return;
    const year = Number(link.getAttribute('data-stg-bag-open')) || info().year;
    markClaimed(year);
  });

  global.SpiritStarTreeGift = Object.freeze({
    info,
    offer,
    open,
    close,
    bagItemMarkup,
    get isOpen() { return !!dialog; },
    get shown() { return shown; },
    get pending() { const w = info(); return w.open && !isClaimed(w.year); },
  });

  if (global.LingtianHost && global.LingtianHost.engine) {
    offer(global.LingtianHost.engine);
  }
})(typeof window !== 'undefined' ? window : globalThis);
