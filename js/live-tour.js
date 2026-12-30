/* 学生端交互式框选引导模式（2026-12-27 阶段 438）
 * 参照《向新之城》第一座教学城市（制造城）的暖玉描金框选重点引导样式：
 *   · 首次进入学生课堂页面时自动开启（本科习经／政经与研究生金市／金伦各自记一次，完成或跳过后不再打扰）；
 *   · 自动在习经（.guide-modal / .guide-hint）、政经（.peg-modal）的「使用说明」及左下角学生控制台底部注入「开启引导模式」按钮，学生随时可再次开启；
 *   · 逐步框选高亮页面导航、学生控制台顶栏、修为成长区（本科专属）、发弹幕与表情包、作答进度与导出、匿名建议箱、题目递交与备注、划线记笔记与导出、右下角「使用说明」；
 *   · 零数据库依赖、不触碰教师投屏页／离线页／期中考试页／攻防战页。
 */
(function () {
  'use strict';
  if (window.ClassLiveTour) return;
  const path = location.pathname || '';
  if (/\/teacher\//i.test(path)) return;
  if (/\/(?:exam\d+|qb\d+|mid01-[a-z0-9-]+)\.html$/i.test(path)) return;
  const config = window.CLASS_LIVE_CONFIG || {};
  if (config.provider === 'off') return;

  const isSessionGrad = config.kind === 'session-html' || /\/(?:fin-markets|fin-ethics)\//i.test(path);
  const isGrad = isSessionGrad || Boolean(config.plain);
  const STORAGE_KEY = `classlive-tour-seen:v1:${isGrad ? 'grad' : 'undergrad'}`;
  const isSeen = () => { try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch (e) { return false; } };
  const markSeen = () => { try { localStorage.setItem(STORAGE_KEY, '1'); } catch (e) { /* 忽略无痕模式 */ } };
  const clearSeen = () => { try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* 忽略 */ } };

  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const visibleEl = (el) => {
    if (!el || !el.isConnected) return false;
    if (el.hidden) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4;
  };

  // ---------- 样式注入（暖象牙×青玉×鎏金，对齐《向新之城》第一城市教学框选风） ----------
  const style = document.createElement('style');
  style.dataset.readable = 'skip';
  style.textContent = `
  /* 使用说明弹窗内「开启引导模式」主横幅与顶栏快捷按钮 */
  .clt-entry-banner {
    grid-column: 1 / -1;
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 18px;
    padding: 14px 18px; border: 1.5px solid #e4bc62; border-radius: 14px;
    background: linear-gradient(135deg, #fffaf0 0%, #f1f6ea 62%, #e6f2ec 100%);
    box-shadow: 0 6px 20px rgba(24, 66, 54, .09), inset 0 1px 0 rgba(255, 255, 255, .92);
    color: #1f473a; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
  }
  .clt-entry-copy { flex: 1 1 280px; min-width: 0; }
  .clt-entry-tag {
    display: inline-flex; align-items: center; gap: 6px; margin-bottom: 4px;
    color: #8c6018; font-size: 12px; font-weight: 800; letter-spacing: .06em;
  }
  .clt-entry-tag::before {
    content: ""; width: 7px; height: 7px; border-radius: 50%;
    background: #dfa234; box-shadow: 0 0 0 3px rgba(223, 162, 52, .28);
  }
  .clt-entry-copy strong { display: block; font-size: 17px; line-height: 1.38; color: #194538; font-weight: 800; }
  .clt-entry-copy p { margin: 4px 0 0; font-size: 13.5px; line-height: 1.6; color: #3d5d50; }
  .clt-entry-go {
    flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; gap: 7px;
    min-height: 44px; padding: 0 20px; border: 1.5px solid #c98f24; border-radius: 999px;
    background: linear-gradient(180deg, #ffe7a3 0%, #f1be4f 58%, #dfa12d 100%);
    color: #2f2008; font: 800 15px/1 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
    letter-spacing: .03em; cursor: pointer;
    box-shadow: 0 4px 12px rgba(196, 136, 26, .32), inset 0 1px 0 rgba(255, 255, 255, .75);
    transition: transform .15s ease, filter .15s ease;
  }
  .clt-entry-go:hover { filter: brightness(1.05); transform: translateY(-1px); }
  .clt-entry-go:active { transform: translateY(0); }
  .clt-entry-go:focus-visible { outline: 2.5px solid #23655f; outline-offset: 2px; }
  .clt-head-acts { display: inline-flex; align-items: center; gap: 10px; flex-shrink: 0; }
  .guide-head button.clt-head-btn,
  .peg-head button.clt-head-btn,
  .clt-head-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    width: auto; min-width: 0; height: 36px; padding: 0 14px;
    border: 1.5px solid #f0c663; border-radius: 999px;
    background: linear-gradient(180deg, #fff5d6, #f4c861); color: #362409;
    font: 800 13.5px/1 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
    letter-spacing: .02em; cursor: pointer; white-space: nowrap;
    box-shadow: 0 2px 8px rgba(0, 0, 0, .14);
    transition: transform .14s ease, filter .14s ease;
  }
  .guide-head button.clt-head-btn:hover,
  .peg-head button.clt-head-btn:hover,
  .clt-head-btn:hover { filter: brightness(1.05); transform: translateY(-1px); }
  .peg-head button.clt-head-btn { height: 34px; font-size: 13px; border-color: #d9a742; box-shadow: 0 2px 6px rgba(180, 125, 24, .18); }
  .clt-hint-btn {
    display: inline-flex; align-items: center; gap: 5px; margin-left: 8px; padding: 9px 16px;
    border: 1.5px solid #d59d30; border-radius: 8px;
    background: linear-gradient(180deg, #fff4d1, #f3c456); color: #352307;
    font: 800 14px/1.2 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
    cursor: pointer; vertical-align: middle; box-shadow: 0 3px 10px rgba(186, 130, 26, .22);
  }
  .clt-hint-btn:hover { filter: brightness(1.05); }
  .clp-foot .clt-panel-link {
    --clp-chip-ink: #7a4e08; --clp-chip-bg: rgba(242, 198, 79, .22); --clp-chip-line: rgba(196, 140, 26, .45);
    --clp-chip-bg-hover: rgba(242, 198, 79, .36); --clp-chip-line-hover: rgba(176, 120, 16, .68);
  }

  /* 框选引导全屏浮层 */
  html.clt-active body.nav-hidden .topbar,
  html.clt-active body.nav-hidden .top-nav { transform: none !important; opacity: 1 !important; pointer-events: auto !important; }
  .clt-root {
    position: fixed; inset: 0; z-index: 2147483400;
    pointer-events: auto;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
    color: #1f473a;
  }
  .clt-root[hidden] { display: none !important; }
  .clt-scrim {
    position: fixed; inset: 0; width: 100%; height: 100%; display: block;
    pointer-events: auto;
  }
  .clt-ring {
    position: fixed; pointer-events: none; box-sizing: border-box;
    border-radius: 14px; border: 2.5px solid #f6ca63;
    box-shadow: 0 0 0 4px rgba(246, 202, 99, .28), 0 0 26px rgba(246, 202, 99, .42), inset 0 0 0 1px rgba(255, 252, 232, .7);
    will-change: transform, opacity;
  }
  .clt-ring::before, .clt-ring::after {
    content: ""; position: absolute; inset: -6px; border-radius: 18px;
    border: 2px solid rgba(255, 224, 138, .65); pointer-events: none;
    animation: clt-pulse 2.2s ease-in-out infinite;
  }
  .clt-ring::after { inset: -10px; border-radius: 21px; border-color: rgba(255, 224, 138, .28); animation-delay: .55s; }
  @keyframes clt-pulse {
    0%, 100% { opacity: .75; transform: scale(1); }
    50% { opacity: .2; transform: scale(1.018); }
  }
  .clt-ring-badge {
    position: absolute; top: -13px; left: 12px;
    padding: 2px 10px; border-radius: 999px;
    background: linear-gradient(180deg, #ffe7a3, #eab13f); color: #362205;
    border: 1px solid #fff7d6; box-shadow: 0 3px 10px rgba(0, 0, 0, .28);
    font-size: 11.5px; font-weight: 900; letter-spacing: .04em; white-space: nowrap;
  }

  /* 暖玉描金引导卡片（向新之城 .coach-card 同源配色体系） */
  .clt-card {
    position: fixed; z-index: 2; box-sizing: border-box;
    width: min(392px, calc(100vw - 24px)); max-height: calc(100dvh - 24px);
    display: flex; flex-direction: column; overflow: hidden;
    border: 2px solid #eab955; border-radius: 18px;
    background: linear-gradient(148deg, #fffaf0 0%, #f4f7ea 60%, #eaf3ec 100%);
    box-shadow: 0 22px 54px rgba(6, 26, 20, .5), 0 0 0 1px rgba(255, 250, 225, .85) inset;
    transition: left .24s cubic-bezier(.22, 1, .36, 1), top .24s cubic-bezier(.22, 1, .36, 1);
  }
  .clt-card-body { padding: 15px 18px 14px; overflow-y: auto; }
  .clt-top {
    display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px;
  }
  .clt-step-label {
    display: inline-flex; align-items: center; gap: 7px;
    color: #8b5f19; font-size: 12px; font-weight: 800; letter-spacing: .06em;
  }
  .clt-step-label::before {
    content: ""; width: 8px; height: 8px; border-radius: 50%;
    background: #d89a2c; box-shadow: 0 0 0 3px rgba(216, 154, 44, .28);
  }
  .clt-close {
    flex: 0 0 auto; width: 30px; height: 30px; border: 1px solid rgba(56, 86, 73, .22);
    border-radius: 50%; background: rgba(255, 255, 255, .8); color: #476257;
    font-size: 18px; line-height: 1; cursor: pointer;
    display: grid; place-items: center;
  }
  .clt-close:hover { background: #fff; color: #194538; border-color: rgba(35, 101, 95, .45); }
  .clt-title { margin: 0 0 8px; font-size: 19px; line-height: 1.38; font-weight: 800; color: #1a473a; }
  .clt-desc { margin: 0; font-size: 14.5px; line-height: 1.68; color: #2d473d; font-weight: 500; }
  .clt-swatch-demo {
    display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
    margin: 10px 0 2px; padding: 7px 10px; border-radius: 10px;
    background: rgba(255, 255, 255, .86); border: 1px solid #d4dfcd;
    font-size: 12px; font-weight: 700; color: #2f5446;
  }
  .clt-swatch-demo i {
    display: inline-block; width: 14px; height: 14px; border-radius: 50%;
    border: 1.5px solid rgba(0, 0, 0, .14); vertical-align: -2px;
  }
  .clt-swatch-demo span {
    margin-left: auto; padding: 1px 8px; border-radius: 999px;
    background: #23655f; color: #fff; font-size: 11.5px; font-weight: 800;
  }
  .clt-why {
    margin-top: 10px; padding: 9px 11px; border-radius: 11px;
    background: #e7f0e2; border: 1px solid #c9dbbf;
    font-size: 12.8px; line-height: 1.58; color: #2b5444;
  }
  .clt-why b { color: #835a14; font-weight: 800; margin-right: 4px; }
  .clt-prog {
    display: flex; gap: 4px; margin: 12px 0 0;
  }
  .clt-prog i {
    flex: 1 1 0; height: 4px; border-radius: 999px;
    background: rgba(35, 101, 95, .16); transition: background .2s ease;
  }
  .clt-prog i.is-done { background: #4b9c85; }
  .clt-prog i.is-now { background: #e09e27; }
  .clt-foot {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 10px 16px 12px; border-top: 1px solid rgba(56, 86, 73, .14);
    background: rgba(255, 253, 246, .78);
  }
  .clt-skip {
    padding: 6px 8px; border: 0; background: transparent; color: #5b7267;
    font: 700 13px/1 inherit; cursor: pointer; border-radius: 8px;
  }
  .clt-skip:hover { background: rgba(35, 101, 95, .08); color: #1f473a; }
  .clt-nav { display: flex; align-items: center; gap: 8px; }
  .clt-btn {
    min-height: 38px; padding: 0 15px; border-radius: 10px;
    font: 800 14px/1 inherit; cursor: pointer; transition: transform .12s ease, filter .12s ease;
  }
  .clt-btn.is-prev {
    border: 1.5px solid rgba(35, 101, 95, .36); background: #fff; color: #23655f;
  }
  .clt-btn.is-prev:hover { background: #eef6f2; }
  .clt-btn.is-prev[hidden] { display: none; }
  .clt-btn.is-next {
    border: 1.5px solid #1d574f;
    background: linear-gradient(180deg, #2d7d73 0%, #215e57 100%);
    color: #fff; box-shadow: 0 3px 10px rgba(33, 94, 87, .28);
  }
  .clt-btn.is-next:hover { filter: brightness(1.07); transform: translateY(-1px); }
  .clt-btn.is-done {
    border-color: #c58a1c;
    background: linear-gradient(180deg, #ffe59c 0%, #eab13e 100%);
    color: #2f1f06; box-shadow: 0 3px 12px rgba(196, 136, 26, .32);
  }
  .clt-btn:focus-visible, .clt-close:focus-visible, .clt-skip:focus-visible {
    outline: 2.5px solid #23655f; outline-offset: 2px;
  }
  .clt-keys {
    display: block; margin-top: 6px; font-size: 11.5px; color: #6c8176; text-align: right;
  }
  @media (max-width: 680px) {
    .clt-entry-banner { padding: 12px 14px; }
    .clt-entry-go { width: 100%; }
    .clt-head-btn span { display: none; }
    .clt-card { width: calc(100vw - 20px); border-radius: 16px; }
    .clt-card-body { padding: 12px 14px 10px; }
    .clt-title { font-size: 17px; }
    .clt-desc { font-size: 13.8px; line-height: 1.6; }
    .clt-keys { display: none; }
    .clt-foot { padding: 8px 12px 10px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .clt-ring::before, .clt-ring::after { animation: none; }
    .clt-card { transition: none; }
  }
  @media print { .clt-root, .clt-entry-banner, .clt-head-btn, .clt-hint-btn, .clt-panel-link { display: none !important; } }
  `;
  document.head.appendChild(style);

  // ---------- 辅助：展开／折叠左下角学生控制台（不污染学生保存的偏好） ----------
  let panelOrigFolded = null;
  function getPanel() {
    return $('.clp-panel');
  }
  function setPanelExpanded(wantOpen) {
    const panel = getPanel();
    if (!panel || panel.classList.contains('is-gate')) return;
    if (panelOrigFolded === null) panelOrigFolded = panel.classList.contains('is-folded');
    const foldBtn = panel.querySelector('[data-cl-fold]');
    panel.classList.toggle('is-folded', !wantOpen);
    if (foldBtn) foldBtn.textContent = wantOpen ? '收起' : '展开';
  }
  function restorePanel() {
    const panel = getPanel();
    if (!panel || panelOrigFolded === null) return;
    const foldBtn = panel.querySelector('[data-cl-fold]');
    panel.classList.toggle('is-folded', panelOrigFolded);
    if (foldBtn) foldBtn.textContent = panelOrigFolded ? '展开' : '收起';
    panelOrigFolded = null;
  }
  function scrollPanelTo(el) {
    const panel = getPanel();
    const body = panel && panel.querySelector('.clp-body');
    if (!body || !el || !body.contains(el)) return;
    const br = body.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    if (er.top < br.top + 8 || er.bottom > br.bottom - 8) {
      const next = body.scrollTop + (er.top - br.top) - Math.max(12, (br.height - er.height) / 2);
      body.scrollTop = Math.max(0, next);
    }
  }

  // ---------- 动态生成适配当前课程页面的引导步骤 ----------
  function buildSteps() {
    const panel = getPanel();
    const hasLivePanel = Boolean(panel && !panel.classList.contains('is-gate'));
    const hasRealm = Boolean(hasLivePanel && panel.querySelector('.clp-realm:not([hidden]), .clp-acts'));
    const steps = [];

    // 1. 顶部页面导航
    const navEl = () => $('.top-nav') || $('.topbar') || $('.fim-top') || $('.page-head');
    if (navEl()) {
      steps.push({
        id: 'nav',
        badge: '页面导航',
        title: '顺着目录栏，一步步跟上课堂节奏',
        desc: `页面按本堂课的推进顺序排布。顶部目录栏可以一键跳转到各个${config.course === 'judicial-finance' ? '章节' : '案例'}、知识点或互动环节；在电脑上按键盘 ↑ ↓ ← → 方向键也能顺着切换。`,
        why: '第一次进入课堂会自动开启本引导，随时可点「跳过」；以后随时可在右下角「使用说明」里重新打开。',
        panelState: 'fold-mobile',
        prepare() {
          document.body.classList.remove('nav-hidden');
          if (window.scrollY > 120) window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
        },
        target: navEl,
        pad: 6,
      });
    }

    // 2. 学生控制台顶栏（字号、请假、收起）
    if (hasLivePanel && panel.querySelector('.clp-head')) {
      steps.push({
        id: 'panel-head',
        badge: '学生控制台 · 顶栏',
        title: '左下角学生控制台：状态、字号与请假',
        desc: '这里显示你的姓名、学号与当前课堂。点右上角「字号」可随时放大页面字体，点「请假」可在线提交请假说明；阅读正文时点「收起」缩成小圆钮，鼠标移上去或轻点就能再次展开。',
        why: hasRealm
          ? '姓名旁的彩色徽章就是你当前的「修为境界」，下方进度条显示距离突破下一境界的进度。'
          : '面板最下方可一键回到「我的课堂」，使用公用电脑后记得点「注销登录」。',
        panelState: 'open',
        prepare() {
          const b = panel.querySelector('.clp-body');
          if (b) b.scrollTop = 0;
        },
        target: () => panel.querySelector('.clp-head'),
        pad: 6,
      });
    }

    // 3. 本科修为成长四按钮（修为榜、灵根、修炼场、宗门）
    if (hasLivePanel && panel.querySelector('.clp-acts')) {
      steps.push({
        id: 'panel-acts',
        badge: '修为成长',
        title: '修为榜、灵根、修炼场与宗门灵田',
        desc: '点「修为榜」看本班修为排行；「灵根」查看八维学习画像与每日修为增量；「修炼场」平时刷题攒修为；达到「筑基」境界后，还能点「宗门」拜入四大宗门并开启「云间灵田」。',
        why: '课上认真答题、发优质弹幕、写课后心得与平时练题都会积累修为值，修为值会折算计入平时成绩参考！',
        panelState: 'open',
        prepare() {
          const b = panel.querySelector('.clp-body');
          if (b) b.scrollTop = 0;
        },
        target: () => panel.querySelector('.clp-acts'),
        pad: 7,
      });
    }

    // 4. 发弹幕与表情包
    if (hasLivePanel && panel.querySelector('.clp-dm-wrap') && !panel.querySelector('.clp-dm-wrap').hidden) {
      steps.push({
        id: 'danmaku',
        badge: '互动弹幕',
        title: '怎么发弹幕与趣味表情包',
        desc: '在输入框写一句话（最多 40 字）点「发送」，弹幕就会实时飘上教室大屏幕与全班交流；点击右上角「表情」按钮，还可以一键发送动图表情包活跃气氛！',
        why: hasRealm
          ? '即使大屏开启匿名模式，老师后台仍能看到发送人，请文明发言；高质量观点弹幕被老师点赞还能额外收获修为。'
          : '即使大屏开启匿名模式，老师后台仍能看到发送人，请文明发言。',
        panelState: 'open',
        prepare() { scrollPanelTo(panel.querySelector('.clp-dm-wrap')); },
        target: () => panel.querySelector('.clp-dm-wrap'),
        pad: 7,
      });
    }

    // 5. 课堂作答进度与导出复习
    if (hasLivePanel && panel.querySelector('.clp-progress') && !panel.querySelector('.clp-progress').hidden) {
      steps.push({
        id: 'progress',
        badge: '进度与导出',
        title: '查看已交题数、一键跳题与导出复习',
        desc: '这里实时统计本页已递交的题数与进度条：点「下一道未递交」直接跳到还没做的题目，避免漏题；课后可一键导出本页作答与备注用于复习。',
        why: '递交记录保存在云端，换设备登录也不会丢失；个人备注和草稿存在本机浏览器，建议用 Chrome 等浏览器登录。',
        panelState: 'open',
        prepare() { scrollPanelTo(panel.querySelector('.clp-progress')); },
        target: () => panel.querySelector('.clp-progress'),
        pad: 7,
      });
    }

    // 6. 匿名建议箱
    if (hasLivePanel && panel.querySelector('.clp-fbrow') && !panel.querySelector('.clp-fbrow').hidden) {
      steps.push({
        id: 'feedback',
        badge: '匿名建议箱',
        title: '匿名提建议、问问题，还能看老师回复',
        desc: '对讲课节奏有想法、或有没听懂的疑问，点这里随时匿名发给老师（可选「课程共建」「课程疑问」「纯唠嗑」标签）；老师回复后信封右上角会冒红点提醒，点开即可继续对话。',
        why: hasRealm
          ? '全程匿名不用拘束；提出的「课程共建」建议若被老师点赞采纳，还会悄悄奖励修为值！'
          : '全程匿名，老师回复后可直接在同一对话框中查看并追问。',
        panelState: 'open',
        prepare() { scrollPanelTo(panel.querySelector('.clp-fbrow')); },
        target: () => panel.querySelector('.clp-fbrow'),
        pad: 7,
      });
    }

    // 7. 课堂互动题递交与我的备注
    const findQuestion = () => {
      const list = $$('.clp-q, [data-fq-foot]');
      return list.find((el) => {
        if (el.hidden || el.closest('[hidden]')) return false;
        const r = el.getBoundingClientRect();
        return r.width > 40 && r.height > 16;
      }) || null;
    };
    if (findQuestion()) {
      steps.push({
        id: 'question',
        badge: '随堂作答',
        title: '每题下方点「递交」，还能写「我的备注」',
        desc: isSessionGrad
          ? '选好或写好答案后，点击题目下方的「递交」即可提交给老师（递交后不能修改），提交时间会实时显示在按钮旁。'
          : '选好或写好答案后，点击「递交」即可锁定提交给老师；点「⤢ 全屏」可一题一屏专注作答；展开「我的备注」还能随手记下自己的理解或课堂讲评要点。',
        why: hasRealm
          ? '达到「筑基」且老师课上核对题目后，已递交题目的下方还会解锁「展开解答」按钮，方便课后对照复盘。'
          : '记得全部选好或写好后再点「递交」，交卷后不能修改。',
        panelState: 'fold',
        scrollTarget: true,
        target: findQuestion,
        pad: 8,
      });
    }

    // 8. 怎么记笔记（划线批注 ＋ 右下角笔记抽屉）
    const findNotesBtn = () => {
      const fab = $('[data-sn-fab]');
      if (visibleEl(fab)) return fab;
      const row = panel && panel.querySelector('.sn-panelrow');
      if (row) return row;
      return null;
    };
    steps.push({
      id: 'notes',
      badge: '怎么记笔记',
      title: '正文划选随时批注，点「笔记」检索导出',
      desc: '阅读正文时，直接用鼠标拖选（手机长按选中）任意文字，就会弹出四色荧光笔与「批注」工具条；章节标题旁也可点「＋笔记」记板块心得。点亮框这颗「笔记」按钮可打开笔记抽屉，按章节与知识点查找并一键导出 Word、Markdown 或 PDF！',
      swatchDemo: true,
      why: '笔记会自动保存并同步云端；平时尽量使用 Chrome、Edge 或系统自带浏览器，避免微信自带浏览器清缓存导致草稿丢失。',
      panelState: () => (visibleEl($('[data-sn-fab]')) ? 'fold' : 'open'),
      prepare() {
        const fab = $('[data-sn-fab]');
        if (!visibleEl(fab) && panel) scrollPanelTo(panel.querySelector('.sn-panelrow'));
      },
      target: findNotesBtn,
      pad: 8,
    });

    // 9. 右下角「使用说明」随时再次开启
    const findGuideBtn = () => {
      const g = $('.guide-toggle, .peg-toggle');
      if (visibleEl(g)) return g;
      return panel && panel.querySelector('[data-clt-start]');
    };
    if (findGuideBtn()) {
      const hasGuideToggle = visibleEl($('.guide-toggle, .peg-toggle'));
      steps.push({
        id: 'guide-reopen',
        badge: '随时重温',
        title: hasGuideToggle ? '以后随时在右下角「使用说明」重新开启' : '以后随时在面板底部重新开启引导',
        desc: hasGuideToggle
          ? '如果之后忘了某个按钮怎么用，随时点右下角这颗「? 使用说明」：里面既有完整的文字步骤说明，也可以点顶部的「开启引导模式」重新走一遍今天的框选指引。'
          : '如果之后忘了某个按钮怎么用，随时展开左下角学生控制台，点击底部的「新手引导」即可重新走一遍今天的框选指引。',
        why: '引导到此结束，点击下方「开始上课」即可正式投入本堂课学习，祝你学习愉快！',
        panelState: hasGuideToggle ? 'fold' : 'open',
        prepare() {
          if (!hasGuideToggle && panel) scrollPanelTo(panel.querySelector('[data-clt-start]'));
        },
        target: findGuideBtn,
        pad: 8,
      });
    }

    return steps;
  }

  // ---------- 向「使用说明」与学生控制台注入入口按钮 ----------
  function closeGuideModals() {
    const gModal = $('.guide-modal[data-guide]');
    if (gModal && !gModal.hidden) {
      const btn = gModal.querySelector('[data-guide-close]');
      if (btn) btn.click();
      else gModal.hidden = true;
    }
    const pModal = $('.peg-modal[data-peg]');
    if (pModal && !pModal.hidden) {
      const btn = pModal.querySelector('[data-peg-close]');
      if (btn) btn.click();
      else pModal.hidden = true;
    }
  }

  function injectEntryButtons() {
    // 1) 习经 .guide-modal & 政经 .peg-modal
    [
      { modal: '.guide-modal[data-guide]', head: '.guide-head', body: '.guide-body', close: '[data-guide-close]' },
      { modal: '.peg-modal[data-peg]', head: '.peg-head', body: '.peg-body', close: '[data-peg-close]' },
    ].forEach((spec) => {
      const modal = $(spec.modal);
      if (!modal || modal.dataset.cltWired) return;
      modal.dataset.cltWired = '1';
      const head = modal.querySelector(spec.head);
      const closeBtn = head && head.querySelector(spec.close);
      if (head && closeBtn && !head.querySelector('[data-clt-start]')) {
        const wrap = document.createElement('div');
        wrap.className = 'clt-head-acts';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'clt-head-btn';
        btn.setAttribute('data-clt-start', '');
        btn.innerHTML = '▶ <span>引导模式</span>';
        btn.title = '开启框选式互动引导，1 分钟熟悉课堂页面';
        closeBtn.parentNode.insertBefore(wrap, closeBtn);
        wrap.appendChild(btn);
        wrap.appendChild(closeBtn);
      }
      const body = modal.querySelector(spec.body);
      if (body && !body.querySelector('.clt-entry-banner')) {
        const banner = document.createElement('section');
        banner.className = 'clt-entry-banner';
        banner.innerHTML = `<div class="clt-entry-copy">
            <span class="clt-entry-tag">互动框选引导 · 1 分钟上手</span>
            <strong>第一次使用课堂网页？开启引导模式逐项认识功能</strong>
            <p>逐一框选高亮页面导航、左下角学生控制台、发弹幕与表情包、题目递交、匿名建议箱及划线记笔记导出，随时可跳过或重温。</p>
          </div>
          <button type="button" class="clt-entry-go" data-clt-start>▶ 开启引导模式</button>`;
        body.insertAdjacentElement('afterbegin', banner);
      }
    });

    // 2) 习经页内「第一次使用这个网页？」提示条
    const hint = $('.guide-hint');
    if (hint && !hint.querySelector('[data-clt-start]')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'clt-hint-btn';
      btn.setAttribute('data-clt-start', '');
      btn.textContent = '▶ 启动引导模式';
      hint.appendChild(btn);
    }

    // 3) 学生控制台底部快捷入口（本科 & 研究生均支持）
    const panel = getPanel();
    if (panel && !panel.classList.contains('is-gate') && !panel.querySelector('[data-clt-start]')) {
      const footLinks = panel.querySelector('.clp-foot-links');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'clp-link clt-panel-link';
      btn.setAttribute('data-clt-start', '');
      btn.title = '重新开启框选式课堂页面引导模式';
      btn.textContent = '新手引导';
      if (footLinks) {
        footLinks.appendChild(btn);
      } else {
        const foot = panel.querySelector('.clp-foot');
        if (foot) {
          const row = document.createElement('span');
          row.className = 'clp-foot-links';
          row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px;';
          row.appendChild(btn);
          const out = foot.querySelector('.clp-out');
          if (out) foot.insertBefore(row, out);
          else foot.appendChild(row);
        }
      }
    }
  }

  document.addEventListener('click', (event) => {
    const trigger = event.target && event.target.closest && event.target.closest('[data-clt-start]');
    if (!trigger) return;
    event.preventDefault();
    event.stopPropagation();
    closeGuideModals();
    startTour({ manual: true });
  }, true);

  // ---------- 浮层 DOM 与 60fps 镂空框选引擎 ----------
  let root = null;
  let maskRect = null;
  let ring = null;
  let ringBadge = null;
  let card = null;
  let stepLabel = null;
  let titleEl = null;
  let descEl = null;
  let swatchEl = null;
  let whyEl = null;
  let progEl = null;
  let prevBtn = null;
  let nextBtn = null;
  let active = false;
  let activeSteps = [];
  let idx = 0;
  let curRect = null;
  let animRaf = 0;
  let syncRaf = 0;
  let settleTimer = 0;

  function ensureUI() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'clt-root';
    root.hidden = true;
    root.setAttribute('data-ix', '');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', '课堂网页新手引导');
    const maskId = 'clt-spot-mask';
    root.innerHTML = `
      <svg class="clt-scrim" aria-hidden="true">
        <defs>
          <mask id="${maskId}">
            <rect width="100%" height="100%" fill="#fff"></rect>
            <rect data-clt-hole x="0" y="0" width="0" height="0" rx="14" ry="14" fill="#000"></rect>
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(10, 26, 22, 0.62)" mask="url(#${maskId})"></rect>
      </svg>
      <div class="clt-ring" data-clt-ring hidden><span class="clt-ring-badge" data-clt-badge></span></div>
      <section class="clt-card" data-clt-card>
        <div class="clt-card-body">
          <div class="clt-top">
            <span class="clt-step-label" data-clt-step-label></span>
            <button type="button" class="clt-close" data-clt-close aria-label="退出引导">×</button>
          </div>
          <h3 class="clt-title" data-clt-title></h3>
          <p class="clt-desc" data-clt-desc></p>
          <div class="clt-swatch-demo" data-clt-swatch hidden>
            <i style="background:#ffe780"></i><i style="background:#a7e8be"></i><i style="background:#a6d8ff"></i><i style="background:#ffc2d8"></i>
            拖选文字即弹划线条<span>✎ 批注</span>
          </div>
          <div class="clt-why" data-clt-why></div>
          <div class="clt-prog" data-clt-prog aria-hidden="true"></div>
          <span class="clt-keys">键盘 ← / → 切换步骤 · Esc 退出</span>
        </div>
        <footer class="clt-foot">
          <button type="button" class="clt-skip" data-clt-skip>跳过引导</button>
          <div class="clt-nav">
            <button type="button" class="clt-btn is-prev" data-clt-prev>上一步</button>
            <button type="button" class="clt-btn is-next" data-clt-next>下一步 →</button>
          </div>
        </footer>
      </section>`;
    document.body.appendChild(root);
    maskRect = root.querySelector('[data-clt-hole]');
    ring = root.querySelector('[data-clt-ring]');
    ringBadge = root.querySelector('[data-clt-badge]');
    card = root.querySelector('[data-clt-card]');
    stepLabel = root.querySelector('[data-clt-step-label]');
    titleEl = root.querySelector('[data-clt-title]');
    descEl = root.querySelector('[data-clt-desc]');
    swatchEl = root.querySelector('[data-clt-swatch]');
    whyEl = root.querySelector('[data-clt-why]');
    progEl = root.querySelector('[data-clt-prog]');
    prevBtn = root.querySelector('[data-clt-prev]');
    nextBtn = root.querySelector('[data-clt-next]');

    root.querySelector('[data-clt-close]').addEventListener('click', () => stopTour());
    root.querySelector('[data-clt-skip]').addEventListener('click', () => stopTour());
    prevBtn.addEventListener('click', () => { if (idx > 0) showStep(idx - 1); });
    nextBtn.addEventListener('click', () => {
      if (idx + 1 < activeSteps.length) showStep(idx + 1);
      else stopTour();
    });
  }

  function applyBox(r) {
    if (!r || r.w <= 0 || r.h <= 0) {
      maskRect.setAttribute('width', '0');
      maskRect.setAttribute('height', '0');
      ring.hidden = true;
      return;
    }
    maskRect.setAttribute('x', String(r.x));
    maskRect.setAttribute('y', String(r.y));
    maskRect.setAttribute('width', String(r.w));
    maskRect.setAttribute('height', String(r.h));
    ring.hidden = false;
    ring.style.left = `${r.x}px`;
    ring.style.top = `${r.y}px`;
    ring.style.width = `${r.w}px`;
    ring.style.height = `${r.h}px`;
    // 顶部贴近视口时把小徽章挪到底边，免得顶出屏幕上沿
    ringBadge.style.top = r.y < 24 ? `${r.h - 10}px` : '-13px';
  }

  function tweenBox(targetRect) {
    cancelAnimationFrame(animRaf);
    if (!curRect || !targetRect || reducedMotion()) {
      curRect = targetRect;
      applyBox(targetRect);
      return;
    }
    const from = { ...curRect };
    const start = performance.now();
    const DUR = 230;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / DUR);
      const e = 1 - Math.pow(1 - t, 3);
      curRect = {
        x: from.x + (targetRect.x - from.x) * e,
        y: from.y + (targetRect.y - from.y) * e,
        w: from.w + (targetRect.w - from.w) * e,
        h: from.h + (targetRect.h - from.h) * e,
      };
      applyBox(curRect);
      if (t < 1) animRaf = requestAnimationFrame(tick);
      else curRect = targetRect;
    };
    animRaf = requestAnimationFrame(tick);
  }

  function measureTarget(step) {
    const el = typeof step.target === 'function' ? step.target() : null;
    if (!visibleEl(el)) return null;
    const raw = el.getBoundingClientRect();
    const pad = Number(step.pad) || 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // 若目标在 .clp-body 内，将框选裁切在面板可视范围内，防止框到面板外部
    const panel = getPanel();
    let x1 = raw.left - pad;
    let y1 = raw.top - pad;
    let x2 = raw.right + pad;
    let y2 = raw.bottom + pad;
    if (panel && panel.contains(el) && el !== panel) {
      const pr = panel.getBoundingClientRect();
      x1 = Math.max(x1, pr.left - 3);
      y1 = Math.max(y1, pr.top - 3);
      x2 = Math.min(x2, pr.right + 3);
      y2 = Math.min(y2, pr.bottom + 3);
    }
    x1 = Math.max(6, Math.min(vw - 26, x1));
    y1 = Math.max(6, Math.min(vh - 26, y1));
    x2 = Math.max(x1 + 20, Math.min(vw - 6, x2));
    y2 = Math.max(y1 + 20, Math.min(vh - 6, y2));
    return { x: Math.round(x1), y: Math.round(y1), w: Math.round(x2 - x1), h: Math.round(y2 - y1) };
  }

  function placeCard(spot) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = vw <= 680 ? 10 : 14;
    const gap = 16;
    const cw = Math.min(392, vw - margin * 2);
    card.style.width = `${cw}px`;
    const ch = Math.min(card.offsetHeight || 260, vh - margin * 2);

    if (!spot) {
      card.style.left = `${Math.round((vw - cw) / 2)}px`;
      card.style.top = `${Math.round(Math.max(margin, (vh - ch) / 2))}px`;
      return;
    }

    const clampX = (x) => Math.round(Math.max(margin, Math.min(vw - cw - margin, x)));
    const clampY = (y) => Math.round(Math.max(margin, Math.min(vh - ch - margin, y)));
    const cx = spot.x + spot.w / 2 - cw / 2;
    const cy = spot.y + spot.h / 2 - ch / 2;

    const candidates = [
      { ok: spot.x + spot.w + gap + cw + margin <= vw, x: spot.x + spot.w + gap, y: clampY(cy) },
      { ok: spot.x - gap - cw >= margin, x: spot.x - gap - cw, y: clampY(cy) },
      { ok: spot.y + spot.h + gap + ch + margin <= vh, x: clampX(cx), y: spot.y + spot.h + gap },
      { ok: spot.y - gap - ch >= margin, x: clampX(cx), y: spot.y - gap - ch },
    ];
    const hit = candidates.find((c) => c.ok);
    if (hit) {
      card.style.left = `${Math.round(hit.x)}px`;
      card.style.top = `${Math.round(hit.y)}px`;
      return;
    }
    // 窄屏高目标兜底：选上下净空更大的一侧放置
    const topSpace = spot.y - margin;
    const botSpace = vh - (spot.y + spot.h) - margin;
    card.style.left = `${clampX(cx)}px`;
    card.style.top = `${botSpace >= topSpace ? clampY(spot.y + spot.h + 10) : margin}px`;
  }

  function syncPosition(animate) {
    if (!active || !activeSteps[idx]) return;
    const spot = measureTarget(activeSteps[idx]);
    if (animate) tweenBox(spot);
    else { curRect = spot; applyBox(spot); }
    placeCard(spot);
  }

  function showStep(n) {
    clearTimeout(settleTimer);
    idx = Math.max(0, Math.min(activeSteps.length - 1, n));
    const step = activeSteps[idx];
    const total = activeSteps.length;

    // 1. 按步骤需要自动展开／收起学生控制台
    const pState = typeof step.panelState === 'function' ? step.panelState() : step.panelState;
    if (pState === 'open') setPanelExpanded(true);
    else if (pState === 'fold') setPanelExpanded(false);
    else if (pState === 'fold-mobile' && window.innerWidth <= 820) setPanelExpanded(false);

    // 2. 执行步骤前置动作（显露顶栏、滚动面板或滚动页面至目标）
    if (typeof step.prepare === 'function') step.prepare();
    if (step.scrollTarget) {
      const el = typeof step.target === 'function' ? step.target() : null;
      if (el && el.scrollIntoView) {
        el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
      }
    }

    // 3. 渲染卡片内容
    stepLabel.textContent = `第 ${idx + 1} / ${total} 步 · ${step.badge}`;
    ringBadge.textContent = `${idx + 1}/${total} ${step.badge}`;
    titleEl.textContent = step.title;
    descEl.textContent = step.desc;
    swatchEl.hidden = !step.swatchDemo;
    whyEl.innerHTML = `<b>小贴士：</b>${esc(step.why)}`;
    progEl.innerHTML = activeSteps.map((_, i) => `<i class="${i < idx ? 'is-done' : i === idx ? 'is-now' : ''}"></i>`).join('');
    prevBtn.hidden = idx === 0;
    const isLast = idx === total - 1;
    nextBtn.textContent = isLast ? '开始上课 ✓' : '下一步 →';
    nextBtn.classList.toggle('is-done', isLast);

    // 4. 测量并定位（等待滚动或面板展开稳定后再校准一次）
    requestAnimationFrame(() => {
      syncPosition(true);
      settleTimer = setTimeout(() => syncPosition(true), step.scrollTarget ? 340 : 120);
      nextBtn.focus({ preventScroll: true });
    });
  }

  function onKeyDown(event) {
    if (!active) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      stopTour();
    } else if (event.key === 'ArrowRight' || (event.key === 'Enter' && !event.target.closest('button'))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (idx + 1 < activeSteps.length) showStep(idx + 1);
      else stopTour();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (idx > 0) showStep(idx - 1);
    }
  }

  function onViewportChange() {
    if (!active) return;
    cancelAnimationFrame(syncRaf);
    syncRaf = requestAnimationFrame(() => syncPosition(false));
  }

  function startTour(opts) {
    injectEntryButtons();
    activeSteps = buildSteps();
    if (!activeSteps.length) return false;
    ensureUI();
    window.__cltAutoQueued = false;
    active = true;
    curRect = null;
    document.documentElement.classList.add('clt-active');
    root.hidden = false;
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onViewportChange, { passive: true });
    window.addEventListener('scroll', onViewportChange, { passive: true });
    showStep((opts && Number(opts.step)) || 0);
    return true;
  }

  function stopTour() {
    if (!active) return;
    active = false;
    clearTimeout(settleTimer);
    cancelAnimationFrame(animRaf);
    cancelAnimationFrame(syncRaf);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('resize', onViewportChange);
    window.removeEventListener('scroll', onViewportChange);
    document.documentElement.classList.remove('clt-active');
    if (root) root.hidden = true;
    restorePanel();
    markSeen();
  }

  // ---------- 首次进入课堂自动开启（温和等待笔记按钮就绪且绝不抢占课堂游戏／模态弹窗） ----------
  const BUSY_SEL = [
    '.clg-root:not([hidden])',
    '.clp-pzd:not([hidden])', '.clp-tl:not([hidden])', '.clp-poll:not([hidden])',
    '.clp-act:not([hidden])', '.clp-realm-modal:not([hidden])', '.clp-egg',
    '.guide-modal:not([hidden])', '.peg-modal:not([hidden])', 'dialog[open]',
  ].join(', ');

  function scheduleAutoStart() {
    injectEntryButtons();
    if (isSeen()) return;
    window.__cltAutoQueued = true;
    let tries = 0;
    const poll = () => {
      if (active || isSeen()) { window.__cltAutoQueued = false; return; }
      // 新生灵根测试仪式进行中：无限耐心等待完成后再弹出引导，不消耗重试次数
      if ((window.ClassLinggenTest && window.ClassLinggenTest.isOpen()) || $('.clg-root:not([hidden])')) {
        setTimeout(poll, 500);
        return;
      }
      tries += 1;
      injectEntryButtons();
      const panel = getPanel();
      if (panel && panel.classList.contains('is-gate')) { window.__cltAutoQueued = false; return; }
      // 等待学生控制台异步挂载完成（研究生页 fim-student.js 在核对后创建面板）
      if (!panel) {
        if (tries < 15) setTimeout(poll, 200);
        else window.__cltAutoQueued = false;
        return;
      }
      // 有实时课堂游戏或弹窗打开时暂停自动弹出，避免打断
      if ($(BUSY_SEL)) {
        if (tries < 30) setTimeout(poll, 400);
        else window.__cltAutoQueued = false;
        return;
      }
      // 等待「笔记」悬浮钮就绪（最多等 1.8 秒），确保全部重点区域均已挂上 DOM
      const hasFab = visibleEl($('[data-sn-fab]'));
      if (!hasFab && tries < 9) {
        setTimeout(poll, 200);
        return;
      }
      startTour({ manual: false });
    };
    setTimeout(poll, 450);
  }

  // 页面就绪后挂载入口按钮并检查是否首次进入
  function boot() {
    injectEntryButtons();
    setTimeout(injectEntryButtons, 900);
    setTimeout(injectEntryButtons, 2200);   // 兼容研究生异步挂载的学生控制台
    scheduleAutoStart();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();

  window.ClassLiveTour = {
    start: startTour,
    stop: stopTour,
    active: () => active,
    steps: () => activeSteps.map((s) => ({ id: s.id, badge: s.badge, title: s.title })),
    reset: clearSeen,
    key: STORAGE_KEY,
  };
})();
