/* 灵宠图鉴（课堂完整版投屏页“试用特效”里的一项；2026-12-10 阶段 383）
 * 老师（2026-12-10）：“把灵宠的效果图放在课堂完整版的试用特效中，可以让学生看下灵宠有哪几种形态。”
 *   · 左下角弹幕条“试用特效”面板里，“法宝”下面一行“灵宠”：点“灵宠图鉴”，大屏上一只一屏，初生、觉醒、蜕变、化境四态从小到大排开，
 *     带灵宠的名字、五行（如“木 · 瑶”）、在灵契里是第几阶哪一章，每一态写阶段名和这一态的名称（都沿用云间灵田灵宠界面的叫法）；
 *     进场时四张卡片依次升起、依次亮一下，换一只时从翻的方向滑进来（系统设置了“减少动态效果”就不动）。
 *   · 切换：←／→、PageUp／PageDown（翻页笔）、空格、屏幕上的“上一只／下一只”和下面的七个圆点；1—7 直接跳到第几只；Esc 或右上角“×”关闭。
 *     用的是网页自带的模态对话框（dialog），开着时页面上别的按键（翻节、全屏看题的换题）都不响应；关掉以后页面原样、焦点回到“灵宠图鉴”按钮。
 *   · 图用云间灵田现成的成长四态图（/lingtian/pet-art/，同一只的四张画布一样大、底部对齐，所以排在一起就看得出从小到大）：
 *     地址和版本号由那里的 pet-art.js 给，名字由灵宠界面的 pet-core.js（SpiritPetCore.SPECIES）给——都是打开图鉴时才去取；
 *     图也只取正在看的这只，看清以后再顺手取下一只。图没载入时卡片上是淡淡的占位（一道微光扫过），载入失败等一秒再试一次，再不行就留着占位、
 *     写“图暂时没有载入”，不出现破图。两个小脚本都取不到时，名字用下面 BACKUP 这一份（2026-12-10 抄自 pet-core.js），图按 pet-art/ 的文件名直接取。
 *   · 隐藏款（桂影兔）同灵契里一样：只给剪影（rabbit-N-shadow.webp），名字写“神秘灵契”，不写四态的名称。
 *   · 只在政经、习经的投屏页有（这两门课开了云间灵田；build_courses.py 只给这两门课的投屏页加载本脚本，这里再认一次课程）；学生页不加载。
 *     只在这台电脑上放：不连后台、不写任何记录；投屏上没有学生姓名。
 */
(function () {
  'use strict';
  const config = window.CLASS_LIVE_CONFIG;
  if (!config || config.provider === 'off' || config.provider === 'offline') return;
  if (!['political-economy', 'fin-default', 'xjp-economy', 'judicial-finance'].includes(config.course) || window.ClassPetDex) return;

  const ART_JS = '/lingtian/pet-art/pet-art.js';
  const CORE_JS = '/lingtian/lingpets/pets/pet-core.js';
  // 灵契里的先后（云间灵田 pet-rules.js 的 LADDER：鹿、狐、虎、凤、麟、龙、兔，第 1—7 阶）和每一章的名字
  const ORDER = ['deer', 'cloudfox', 'tiger', 'moonhare', 'sproutdeer', 'dragon', 'rabbit'];
  const CHAPTER = { deer: '瑶林寻踪', cloudfox: '青丘听风', tiger: '雷泽试胆', moonhare: '丹穴朝霞', sproutdeer: '玄岳问道', dragon: '沧海伏波', rabbit: '广寒寻月' };
  // 读不到 pet-core.js 时用的名字（2026-12-10 抄自 pet-core.js；四态的名称同灵宠界面“成长四态”：第四态和第三态同名）
  const BACKUP = {
    deer: { name: '瑶光鹿', element: '木 · 瑶', color: '#a8c98c', forms: ['金芽幼鹿', '流金瑞鹿', '瑶光天鹿', '瑶光天鹿'] },
    cloudfox: { name: '青岚狐', element: '木 · 风', color: '#79e6bc', forms: ['青露幼狐', '三尾岚狐', '九华狐后', '九华狐后'] },
    tiger: { name: '紫霄虎', element: '雷 · 霆', color: '#b8a1ff', forms: ['紫电幼虎', '踏雷玄虎', '紫霄天虎', '紫霄天虎'] },
    moonhare: { name: '丹霞鸾', element: '火 · 阳', color: '#ff9b68', forms: ['丹绒雏鸾', '流焰朱鸾', '丹霄凤皇', '丹霄凤皇'] },
    sproutdeer: { name: '玄岳麟', element: '土 · 山', color: '#e5c477', forms: ['玉角幼麟', '承岳瑞麟', '玄岳麟尊', '玄岳麟尊'] },
    dragon: { name: '沧澜蛟', element: '水 · 潮', color: '#66d9ef', forms: ['沧波幼蛟', '逐浪白蛟', '沧海白龙', '沧海白龙'] },
    rabbit: { name: '桂影兔', element: '月 · 幻', color: '#d8b9df', forms: ['桂芽幼兔', '抱月玉兔', '广寒月兔', '广寒月兔'] },
  };
  const STAGE = ['初生', '觉醒', '蜕变', '化境'];
  const HIDDEN_NAME = '神秘灵契';   // 同灵契：隐藏款结缘以前的叫法
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = document.documentElement;

  // ---------- 样式：同投屏页别的大屏（深色底、金色小标题、右上角“×”），四态卡片用灵宠界面“成长四态”的米色卡面 ----------
  const style = document.createElement('style');
  style.dataset.readable = 'skip';   // 大屏按窗口大小（vw、vh）排，不跟投屏字号档位走（live-readable.js）
  style.textContent = `
  dialog.pd-stage { --pd-sans: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; --pd-kai: "Kaiti SC", STKaiti, KaiTi, "楷体", serif;
    position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; border: 0; box-sizing: border-box;
    padding: clamp(14px, 2.6vh, 26px) clamp(18px, 2.6vw, 38px) clamp(12px, 2.2vh, 22px); display: flex; flex-direction: column; overflow: hidden; overscroll-behavior: contain;
    color: #fff; background: radial-gradient(ellipse at 50% 0%, #2a2238 0%, #17131d 60%, #0e0c12 100%); font-family: var(--pd-sans); text-align: left; outline: none; }
  dialog.pd-stage:not([open]) { display: none; }
  dialog.pd-stage::backdrop { background: rgba(8, 6, 12, .6); }
  html.pd-open, html.pd-open body { overflow: hidden !important; }
  .pd-x { position: absolute; top: 18px; right: 22px; display: grid; place-items: center; width: 50px; height: 50px; padding: 0; border: 1px solid rgba(255,255,255,.45); border-radius: 8px;
    color: #fff; background: transparent; font: 400 30px/1 var(--pd-sans); cursor: pointer; }
  .pd-x:hover, .pd-x:focus-visible { background: rgba(255,255,255,.12); }
  .pd-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 22px; padding-right: 70px; font-weight: 800; font-size: clamp(17px, 1.6vw, 22px); line-height: 1.4; }
  .pd-kicker { color: #e7c98c; letter-spacing: .06em; }
  .pd-info { color: rgba(255,255,255,.72); font-size: .82em; }
  .pd-head { --pd-c: #e7c98c; margin: clamp(2px, 1vh, 12px) 0 clamp(8px, 1.8vh, 20px); text-align: center; }
  .pd-title { display: inline-flex; align-items: center; gap: clamp(10px, 1.2vw, 16px); }
  .pd-name { font: 700 clamp(34px, 4.4vw, 62px)/1.15 var(--pd-kai); letter-spacing: .14em; color: #fff6e3; text-shadow: 0 0 22px color-mix(in srgb, var(--pd-c) 60%, transparent); }
  .pd-chip { padding: .18em .75em; border: 1px solid color-mix(in srgb, var(--pd-c) 75%, #fff); border-radius: 999px; color: #fff; background: color-mix(in srgb, var(--pd-c) 28%, transparent);
    font-weight: 800; font-size: clamp(14px, 1.3vw, 19px); letter-spacing: .08em; white-space: nowrap; }
  .pd-sub { margin: 6px 0 0; color: rgba(255,255,255,.72); font-weight: 700; font-size: clamp(14px, 1.3vw, 19px); letter-spacing: .04em; }
  .pd-row { --pd-gap: clamp(14px, 2.2vw, 34px); flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--pd-gap);
    width: min(1560px, 100%); margin: 0 auto; padding: 0; list-style: none; }
  .pd-card { --pd-shadow: 0 10px 28px rgba(0,0,0,.35); position: relative; display: flex; flex-direction: column; min-height: 0; border: 1px solid #e6dcc0; border-radius: 18px;
    background: linear-gradient(180deg, #fffdf6, #f3ecd8); box-shadow: var(--pd-shadow); color: #3b2a07; }
  .pd-card:not(:first-child)::before { content: ""; position: absolute; left: calc(var(--pd-gap) / -2); top: 44%; width: 11px; height: 11px;
    border-top: 3px solid rgba(231,201,140,.85); border-right: 3px solid rgba(231,201,140,.85); transform: translate(-70%, -50%) rotate(45deg); }
  .pd-frame { position: relative; flex: 1; min-height: 0; margin: 10px 10px 0; border-radius: 12px; overflow: hidden;
    background: radial-gradient(ellipse 72% 32% at 50% 95%, color-mix(in srgb, var(--pd-c) 36%, transparent), transparent 72%),
      radial-gradient(circle at 50% 40%, rgba(255,255,255,.95), rgba(255,255,255,0) 64%); }
  .pd-frame img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; object-position: 50% 100%; opacity: 0; transition: opacity .45s ease;
    -webkit-user-drag: none; user-select: none; }
  .pd-frame.is-ready img { opacity: 1; }
  .pd-frame.is-broken img { display: none; }
  .pd-frame.is-loading::after, .pd-frame.is-broken::after { content: ""; position: absolute; left: 50%; bottom: 6%; width: 52%; height: 9%; border-radius: 50%;
    transform: translateX(-50%); background: rgba(120, 96, 48, .14); }
  .pd-frame.is-loading::before { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,.7) 50%, transparent 70%);
    background-size: 220% 100%; animation: pd-shimmer 1.4s linear infinite; }
  .pd-frame.is-broken::before { content: "图暂时没有载入"; position: absolute; left: 0; right: 0; top: 44%; text-align: center; color: #9a8a6a; font-weight: 700; font-size: 14px; }
  .pd-label { padding: clamp(6px, 1.2vh, 12px) 8px clamp(8px, 1.4vh, 14px); text-align: center; }
  .pd-label b { display: block; font: 700 clamp(20px, 2.1vw, 30px)/1.25 var(--pd-kai); letter-spacing: .14em; color: #3b5a3f; }
  .pd-label small { display: block; margin-top: 2px; color: #6d6450; font-weight: 700; font-size: clamp(13px, 1.25vw, 18px); line-height: 1.35; }
  .pd-foot { margin: clamp(8px, 1.6vh, 16px) auto 0; max-width: 1120px; text-align: center; color: rgba(255,244,224,.82); font-weight: 700; font-size: clamp(14px, 1.35vw, 19px); line-height: 1.5; }
  .pd-nav { display: flex; align-items: center; justify-content: center; gap: clamp(12px, 1.6vw, 22px); margin-top: clamp(8px, 1.4vh, 14px); }
  .pd-go { min-width: 128px; min-height: 46px; padding: 6px 18px; border: 1px solid rgba(255,255,255,.45); border-radius: 12px; color: #fff; background: rgba(255,255,255,.08);
    font: 800 16px/1.2 var(--pd-sans); cursor: pointer; }
  .pd-go:hover, .pd-go:focus-visible { background: rgba(255,255,255,.18); }
  .pd-dots { display: flex; align-items: center; gap: 10px; }
  .pd-dot { width: 14px; height: 14px; padding: 0; border: 2px solid rgba(255,255,255,.35); border-radius: 50%; background: var(--c); opacity: .55; cursor: pointer; transition: transform .2s ease, opacity .2s ease; }
  .pd-dot[aria-current="true"] { opacity: 1; transform: scale(1.35); border-color: #fff; box-shadow: 0 0 0 3px rgba(255,217,138,.35); }
  .pd-count { min-width: 3em; color: rgba(255,255,255,.72); font-weight: 800; font-variant-numeric: tabular-nums; text-align: center; }
  @keyframes pd-open { from { opacity: 0; } to { opacity: 1; } }
  @keyframes pd-fade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  @keyframes pd-in { from { opacity: 0; transform: translateY(18px) scale(.97); } to { opacity: 1; transform: none; } }
  @keyframes pd-in-r { from { opacity: 0; transform: translateX(40px); } to { opacity: 1; transform: none; } }
  @keyframes pd-in-l { from { opacity: 0; transform: translateX(-40px); } to { opacity: 1; transform: none; } }
  @keyframes pd-lit { 0%, 100% { box-shadow: var(--pd-shadow); } 45% { box-shadow: 0 0 0 3px #f3e2a6, 0 0 32px rgba(255,214,110,.6), var(--pd-shadow); } }
  @keyframes pd-shimmer { from { background-position: 120% 0; } to { background-position: -120% 0; } }
  dialog.pd-stage[open] { animation: pd-open .28s ease both; }
  .pd-head > * { animation: pd-fade .42s ease both; }
  .pd-card { animation: pd-in .52s cubic-bezier(.2, .8, .2, 1) both, pd-lit 1.05s ease both; animation-delay: calc(var(--i) * 110ms + 80ms), calc(var(--i) * 230ms + 560ms); }
  .pd-row[data-dir="next"] .pd-card { animation-name: pd-in-r, pd-lit; }
  .pd-row[data-dir="prev"] .pd-card { animation-name: pd-in-l, pd-lit; }
  @media (prefers-reduced-motion: reduce) { dialog.pd-stage[open], .pd-head > *, .pd-card, .pd-frame.is-loading::before { animation: none !important; } .pd-frame img { transition: none; } }
  @media (max-height: 560px) { .pd-foot { display: none; } }
  @media print { dialog.pd-stage { display: none !important; } }`;
  document.head.appendChild(style);

  // ---------- 打开图鉴时才去取云间灵田的两个小脚本 ----------
  const fetched = {};
  const loadScript = (src, ready) => fetched[src] || (fetched[src] = new Promise((resolve) => {
    if (ready()) { resolve(true); return; }
    const tag = document.createElement('script');
    tag.src = src;
    tag.async = true;
    tag.onload = () => resolve(ready());
    tag.onerror = () => resolve(false);
    document.head.appendChild(tag);
    setTimeout(() => resolve(ready()), 8000);
  }));
  const art = () => (window.SpiritPetArt && typeof window.SpiritPetArt.url === 'function' ? window.SpiritPetArt : null);
  const core = () => (window.SpiritPetCore && window.SpiritPetCore.SPECIES_MAP ? window.SpiritPetCore : null);
  const isHidden = (id) => {
    const list = art() && Array.isArray(art().hidden) ? art().hidden : ['rabbit'];
    const s = core() && core().SPECIES_MAP[id];
    return list.includes(id) || Boolean(s && s.hiddenUntilAdopted);
  };
  function spec(id) {
    const b = BACKUP[id];
    const s = core() && core().SPECIES_MAP[id];
    if (!s) return b;
    const names = Array.isArray(s.visualStageNames) && s.visualStageNames.length >= 4 ? s.visualStageNames
      : Array.isArray(s.formNames) && s.formNames.length >= 3 ? [...s.formNames.slice(0, 3), s.formNames[2]] : b.forms;
    return { name: s.name || b.name, element: s.element || b.element, color: s.color || b.color, forms: names.slice(0, 4).map((n) => String(n || '').replace(/\s*·\s*化境$/, '')) };
  }
  const urlOf = (id, stage, hidden) => (art() ? art().url(id, stage, hidden) : '') || `/lingtian/pet-art/${id}-${stage}${hidden ? '-shadow' : ''}.webp`;

  // ---------- 图：载入失败等一秒再试一次，再不行留着占位 ----------
  const good = new Set();
  function setImage(frame, url) {
    const img = frame.querySelector('img');
    let tries = 0;
    frame.classList.remove('is-ready', 'is-broken');
    frame.classList.add('is-loading');
    img.onload = () => { good.add(url); frame.classList.remove('is-loading', 'is-broken'); frame.classList.add('is-ready'); };
    img.onerror = () => {
      tries += 1;
      if (tries === 1) { setTimeout(() => { if (img.isConnected) img.src = `${url}${url.includes('?') ? '&' : '?'}r=1`; }, 1000); return; }
      frame.classList.remove('is-loading');
      frame.classList.add('is-broken');
    };
    img.src = url;
  }
  const warm = (id) => { const hidden = isHidden(id); STAGE.forEach((_, i) => { const u = urlOf(id, i + 1, hidden); if (!good.has(u)) { const pre = new Image(); pre.decoding = 'async'; pre.onload = () => good.add(u); pre.src = u; } }); };

  // ---------- 大屏 ----------
  let dlg = null;
  let at = 0;
  let trigger = null;
  let warmTimer = 0;
  const $ = (selector) => dlg.querySelector(selector);
  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'pd-stage';
    dlg.tabIndex = -1;
    dlg.setAttribute('aria-label', '灵宠图鉴');
    dlg.setAttribute('data-ix', '');
    dlg.innerHTML = '<button type="button" class="pd-x" data-pd-close aria-label="关闭灵宠图鉴" title="关闭（Esc）">×</button>'
      + '<div class="pd-top"><span class="pd-kicker">灵宠图鉴</span><span class="pd-info">云间灵田 · 七只灵宠的成长四态</span></div>'
      + '<div class="pd-head" data-pd-head></div><ol class="pd-row" data-pd-row></ol>'
      + '<p class="pd-foot">灵宠在云间灵田的“灵契”里结缘，一章对应一只；结缘以后喂养、静修、通过突破试炼，它会从初生一步步长到化境。</p>'
      + '<nav class="pd-nav" aria-label="换一只灵宠"><button type="button" class="pd-go" data-pd-prev title="上一只（键盘 ←、翻页笔）">← 上一只</button>'
      + `<span class="pd-dots">${ORDER.map((id, i) => `<button type="button" class="pd-dot" data-pd-dot="${i}" style="--c:${esc(BACKUP[id].color)}"></button>`).join('')}</span>`
      + '<span class="pd-count" data-pd-count aria-live="polite"></span>'
      + '<button type="button" class="pd-go" data-pd-next title="下一只（键盘 →、翻页笔、空格）">下一只 →</button></nav>';
    // 点击、按键都在大屏里处理完，不传给页面（页面的“点空白翻节”“方向键翻节”等）
    dlg.addEventListener('click', (event) => {
      event.stopPropagation();
      const t = event.target.closest('button');
      if (!t) return;
      if (t.matches('[data-pd-close]')) close();
      else if (t.matches('[data-pd-prev]')) show(at - 1, 'prev');
      else if (t.matches('[data-pd-next]')) show(at + 1, 'next');
      else if (t.matches('[data-pd-dot]')) { const i = Number(t.dataset.pdDot); if (i !== at) show(i, i > at ? 'next' : 'prev'); }
    });
    dlg.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key;
      event.stopPropagation();
      if ((key === 'Enter' || key === ' ') && event.target.closest && event.target.closest('button')) return;   // 按钮上的回车、空格照常点按钮
      let handled = true;
      if (key === 'Escape') close();
      else if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(key)) show(at + 1, 'next');
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(key)) show(at - 1, 'prev');
      else if (key === 'Home') show(0, 'prev');
      else if (key === 'End') show(ORDER.length - 1, 'next');
      else if (/^[1-7]$/.test(key)) { const i = Number(key) - 1; if (i !== at) show(i, i > at ? 'next' : 'prev'); }
      else handled = false;
      if (handled) event.preventDefault();
    });
    ['keyup', 'pointerdown', 'mousedown', 'wheel'].forEach((type) => dlg.addEventListener(type, (event) => event.stopPropagation()));
    dlg.addEventListener('cancel', (event) => { event.preventDefault(); close(); });   // 浏览器自带的 Esc
    dlg.addEventListener('close', () => {
      root.classList.remove('pd-open');
      clearTimeout(warmTimer);
      if (dlg) { dlg.remove(); dlg = null; }
      if (trigger && trigger.isConnected) { try { trigger.focus({ preventScroll: true }); } catch (error) { /* 忽略 */ } }
    });
    document.body.appendChild(dlg);
  }
  function show(index, dir) {
    if (!dlg) return;
    at = (index + ORDER.length) % ORDER.length;
    const id = ORDER[at];
    const hidden = isHidden(id);
    const s = spec(id);
    const head = $('[data-pd-head]');
    head.style.setProperty('--pd-c', s.color);
    head.innerHTML = `<div class="pd-title"><b class="pd-name">${esc(hidden ? HIDDEN_NAME : s.name)}</b><span class="pd-chip">${esc(hidden ? '隐藏款' : s.element)}</span></div>`
      + `<p class="pd-sub">灵契 · 第${at + 1}阶《${esc(CHAPTER[id])}》${hidden ? ' · 结缘以前只见剪影' : ''}</p>`;
    const row = $('[data-pd-row]');
    row.dataset.dir = dir || 'in';
    row.style.setProperty('--pd-c', s.color);
    const label = hidden ? HIDDEN_NAME : s.name;
    row.innerHTML = STAGE.map((stage, i) => `<li class="pd-card" style="--i:${i};--pd-c:${esc(s.color)}"><div class="pd-frame is-loading">`
      + `<img alt="${esc(`${label} · ${stage}${hidden ? '（剪影）' : `：${s.forms[i] || ''}`}`)}" decoding="async" draggable="false"></div>`
      + `<div class="pd-label"><b>${esc(stage)}</b><small>${esc(hidden ? '剪影' : s.forms[i] || '')}</small></div></li>`).join('');
    row.querySelectorAll('.pd-frame').forEach((frame, i) => setImage(frame, urlOf(id, i + 1, hidden)));
    dlg.querySelectorAll('[data-pd-dot]').forEach((dot, i) => {
      dot.setAttribute('aria-current', String(i === at));
      const other = ORDER[i];
      dot.setAttribute('aria-label', `第${i + 1}只：${isHidden(other) ? HIDDEN_NAME : spec(other).name}`);
      dot.title = dot.getAttribute('aria-label');
    });
    $('[data-pd-count]').textContent = `${at + 1}／${ORDER.length}`;
    // 看清这一只以后，顺手取下一只的四张（往回翻的就取上一只）
    clearTimeout(warmTimer);
    warmTimer = setTimeout(() => warm(ORDER[(at + (dir === 'prev' ? ORDER.length - 1 : 1)) % ORDER.length]), 1200);
  }
  // from：从哪个按钮打开的（关掉以后焦点回到它；鼠标点按钮时有的浏览器不给按钮焦点，所以由调用的地方告诉）
  async function open(start, from) {
    if (dlg) return;
    trigger = from || (document.activeElement && document.activeElement !== document.body ? document.activeElement : null);
    build();
    root.classList.add('pd-open');
    try { dlg.showModal(); } catch (error) { dlg.setAttribute('open', ''); }
    try { dlg.focus({ preventScroll: true }); } catch (error) { /* 忽略 */ }
    at = Number.isInteger(start) ? start : at;
    // 先等一小会儿云间灵田的两个小脚本（多半很快），等不到就先用备用的名字和直接的图片地址，脚本到了再换
    const ready = Promise.all([loadScript(ART_JS, () => Boolean(art())), loadScript(CORE_JS, () => Boolean(core()))]);
    const first = await Promise.race([ready, new Promise((resolve) => setTimeout(() => resolve(null), 1500))]);
    if (!dlg) return;
    show(at, 'in');
    if (!first) ready.then(() => { if (dlg) show(at, 'same'); });
  }
  function close() {
    if (!dlg) return;
    if (dlg.open) dlg.close(); else dlg.dispatchEvent(new Event('close'));
  }
  window.ClassPetDex = { open, close, isOpen: () => Boolean(dlg), at: () => at, order: ORDER.slice() };

  // ---------- “试用特效”面板里的一行（live-danmaku.js 建的 .dm-demo，放在“法宝”那一行下面） ----------
  function addRow() {
    const panel = document.querySelector('.dm-demo');
    if (!panel) return false;
    if (panel.querySelector('[data-demo-pets]')) return true;
    const row = document.createElement('div');
    row.className = 'dm-demo-row';
    row.setAttribute('data-demo-pets', '');
    // 2026-12-11（阶段 391）面板重排：按钮后面的小字写成小徽标，操作提示放在下面一行（.dm-demo-hint，样式在 live-danmaku.js）
    row.innerHTML = '<b>灵宠</b><button type="button" class="dm-demo-btn" data-demo-petdex title="在大屏上看七只灵宠的成长四态（初生、觉醒、蜕变、化境）；只在这台电脑上放">灵宠图鉴<small>七只 · 成长四态</small></button>'
      + '<p class="dm-demo-hint">←／→、翻页笔切换，Esc 关闭。</p>';
    const gifts = panel.querySelector('[data-demo-gifts]');
    if (gifts) gifts.insertAdjacentElement('afterend', row); else panel.appendChild(row);
    const button = row.querySelector('[data-demo-petdex]');
    button.addEventListener('click', () => open(at, button));
    return true;
  }
  if (!addRow()) {
    document.addEventListener('DOMContentLoaded', addRow);
    setTimeout(addRow, 1500);
  }
})();
