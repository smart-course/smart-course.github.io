/* 云间灵田 · “灵契”界面（灵宠的挑战、召唤、宝箱、灵石⇄悟玉兑换），2026-12-02。
 * 只做显示和把点击交给宿主的 engine；规则、扣费、出题判题都在后台（pet-rules.js 由云函数调用）。
 * 数据：engine.getSnapshot().ext 就是 SpiritPetRules.view() 的返回值；故事文字从 SpiritPetStories 读（网页本来就有这份脚本）。
 * 依赖的全局对象：SpiritPetStories（故事脚本）、SpiritPetCore（物种名称、形态名；没有也能显示，只是名字退回物种号）。
 * 用法：SpiritPetQuestUI.create({ engine, container, baseURL, icon, toast, openCards, openCardMarket, openFocus, openPets, onOpen, onClose }) */
(function (global) {
  'use strict';

  // ---------- 一、对照表 ----------
  // 后台快照里草药、丹药只有编号；界面自己放一张名字表（和灵田的作物、丹药名一致）
  const HERBS = { huangjing: '黄精芝', zihou: '紫猴花', tianling: '天灵果', yueyang: '养魂木', jiuqu: '九曲灵参' };
  const PILLS = { yangyuan: '养元丹', qingling: '清灵丹', juqi: '聚气丹', ningshen: '凝神丹', peiyuan: '培元丹', yusui: '玉髓丹', guizhen: '归真丹', jiuzhuan: '九转玄元丹' };
  // 卡牌稀有度配色沿用 cards.css
  const RARITY = { C: ['凡品', '#9aa78f'], R: ['灵品', '#69aa89'], SR: ['玄品', '#7b93d0'], SSR: ['地品', '#b18bce'], UR: ['天品', '#d6b36a'] };
  // 头像路径抄自 lingpets/runtime-manifest.json 的 logicalForms（相对 lingpets/）。
  // 不在运行时去读清单：少一次请求，也免得清单没读到时整页没有图。清单换图时这里要跟着改（宿主也可以传 options.portrait 覆盖）。
  const pp = (dir, fam, n) => 'pets/assets/' + dir + '/portraits/' + fam + '-' + n + '.preview.png';
  const PORTRAITS = {
    cloudfox: [pp('final-v120', 'fox', 1), pp('final-v120', 'fox', 2), pp('final-v120', 'fox', 3), pp('final-v120', 'fox', 4)],
    dragon: [pp('final-v120', 'dragon', 1), pp('lineage-v144', 'dragon', 2), pp('lineage-v144', 'dragon', 3), pp('lineage-v144', 'dragon', 3)],
    moonhare: [pp('final-v120', 'phoenix', 1), pp('final-v120', 'phoenix', 2), pp('final-v120', 'phoenix', 3), pp('final-v120', 'phoenix', 4)],
    sproutdeer: [pp('final-v120', 'qilin', 1), pp('lineage-v144', 'qilin', 2), pp('lineage-v144', 'qilin', 3), pp('lineage-v144', 'qilin', 3)],
    tiger: [pp('pet-refinement-v148', 'tiger', 1), pp('pet-refinement-v148', 'tiger', 2), pp('pet-refinement-v148', 'tiger', 3), pp('pet-refinement-v148', 'tiger', 3)],
    deer: [pp('pet-refinement-v148', 'deer', 1), pp('pet-refinement-v148', 'deer', 2), pp('pet-refinement-v148', 'deer', 3), pp('pet-refinement-v148', 'deer', 4)],
    rabbit: [pp('rabbit-gold-v153', 'rabbit', 1), pp('rabbit-gold-v153', 'rabbit', 2), pp('rabbit-gold-v153', 'rabbit', 3), pp('rabbit-gold-v153', 'rabbit', 3)]
  };
  const STATUS = { locked: '未到境界', available: '可挑战', running: '挑战中', summonable: '可召唤', cleared: '已留印记', owned: '已结缘', closed: '不再开放' };
  const STAGE_KIND = { story: '问心', duel: '论道' };
  const STAGE_STATUS = { locked: '未解锁', open: '可挑战', active: '进行中', done: '已通过' };
  const HIDDEN_NAME = '神秘灵契';
  // 阶段 363（2026-12-03）：画像改用老师给的“四态演示”图（pet-art/，pet-art.js 给地址；没有这个文件时退回原来的三维预览图）。
  // 桂影兔在灵契里一律用黑色剪影（用户：“兔子隐藏款不要出现兔子的具体形象，可以用黑色轮廓代替。”）；名字照旧没结缘时叫“神秘灵契”
  const SHADOWED = id => id === 'rabbit';
  const STAGE_NAMES = ['初生', '觉醒', '蜕变', '化境'];
  // 网络类失败：给“重试”（后台明确拒绝的不给，重试也一样）
  const NET_CODES = new Set(['network', 'network_error', 'offline', 'timeout', 'fetch_failed', 'connection']);
  // 忙的时候也能点的：只是看、不写后台
  const SAFE_ACTS = new Set(['close', 'back', 'home', 'nav', 'review', 'ex-tab', 'confirm-no', 'go-pets', 'go-cards', 'go-market', 'go-focus', 'dismiss', 'chest-gift']);

  // 宿主没给图标时的兜底（线描，跟随文字颜色）
  const svg = (body, cls) => '<svg class="pq-ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  const FALLBACK = {
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    check: svg('<path d="M5 12.5l4.2 4.2L19 7"/>'),
    spark: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>'),
    stone: svg('<path d="M7 4h10l4 6-9 11L3 10z"/><path d="M3 10h18M9 4l3 6 3-6M12 10v11"/>'),
    jade: svg('<circle cx="12" cy="13" r="8"/><circle cx="12" cy="13" r="3"/><path d="M9.5 5.5 12 2l2.5 3.5"/>'),
    chest: svg('<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 13h18M5 9a7 5 0 0 1 14 0"/><rect x="10.5" y="11.5" width="3" height="4" rx="1"/>'),
    swap: svg('<path d="M4 8h14l-3-3M20 16H6l3 3"/>'),
    book: svg('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>'),
    market: svg('<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 11z"/><path d="M6 14v6h12v-6"/>'),
    leaf: svg('<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19 13 11"/>'),
    retry: svg('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>'),
    heart: '<svg class="pq-heart-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>'
  };

  // 左上角“返回”、右上角“回灵田”（阶段 402，2026-12-17 老师：“灵宠板块里面的返回逻辑修改一下……尤其是返回灵田的时候，一会儿在左边，一会儿在右边”）：
  // 灵宠板块每一页都是这两颗，位置、大小、图标、文字一样（样式 .lp-nav 在 pets-host.css，灵宠主页 pet-ui.js 里是同样的两颗，改一处两处一起改）
  const NAV_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5.5 4.5 12l6.5 6.5M5 12h14.5"/></svg>', NAV_HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 18.5v-7.6"/><path d="M12 12.4C7.6 12.6 5 10 4.8 5.6 9.300 5.500 11.900 8 12 12.400Z"/><path d="M12 10.200c.100-3.700 2.500-6 6.800-6-.100 4.200-2.600 6.300-6.800 6Z"/><path d="M4.500 20c2-1.700 4.500-2.500 7.500-2.500s5.500.800 7.500 2.500"/></svg>';
  const E = value => String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const num = value => (Number.isFinite(value) ? value : Number(value) || 0);
  const fmt = value => num(value).toLocaleString('zh-CN');
  const pct = value => { const n = Math.round(num(value) * 10) / 10; return (Number.isInteger(n) ? String(n) : n.toFixed(1)) + '%'; };
  const copy = value => (value === undefined || value === null ? value : JSON.parse(JSON.stringify(value)));
  const pick = list => (Array.isArray(list) && list.length ? list[Math.floor(Math.random() * list.length)] : '');
  const dateText = at => { try { const d = new Date(at); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); } catch (e) { return ''; } };
  let instances = 0;

  function create(options) {
    options = options || {};
    const engine = options.engine;
    if (!engine || typeof engine.getSnapshot !== 'function' || typeof engine.subscribe !== 'function') throw new Error('灵契界面缺少 engine。');
    const doc = global.document, host = options.container || doc.body, uid = 'pq-' + (++instances);
    const baseURL = options.baseURL === undefined ? 'lingpets/' : String(options.baseURL).replace(/([^/])$/, '$1/');
    const motionQuery = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;

    const root = doc.createElement('section');
    root.className = 'pq-root'; root.hidden = true;
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', uid + '-title');
    root.innerHTML = '<div class="pq-shell"><div class="pq-scenery" data-pq-ref="scenery" style="position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none" hidden></div><header class="pq-head" data-pq-ref="head"></header>' +
      '<div class="pq-notice" data-pq-ref="notice" role="status" aria-live="polite"></div>' +
      '<main class="pq-main" data-pq-ref="main" tabindex="-1"></main>' +
      '<div class="pq-busy" data-pq-ref="busy" role="status" aria-live="polite" hidden></div>' +
      '<div class="pq-toast" data-pq-ref="toast" role="status" aria-live="polite" hidden></div></div>' +
      '<div class="pq-layer" data-pq-ref="layer" hidden></div>';
    host.appendChild(root);
    const ref = name => root.querySelector('[data-pq-ref="' + name + '"]');
    const headEl = ref('head'), noticeEl = ref('notice'), mainEl = ref('main'), busyEl = ref('busy'), toastEl = ref('toast'), layerEl = ref('layer'), sceneryEl = ref('scenery');
    // 阶段 381（2026-12-09 老师：“把问题自然地融入背景图片中，比如放在小麒麟的头顶，就好像他在跟你对话提问一样”）：问心、论道有插画时交给对话式舞台
    // （pet-quest-stage.js：题目在说话者嘴边的气泡里、旁白在画面下方、选项是答题牌、灵宠会动）；没有那个文件时照原来的排法。按钮仍由这里的 btn() 生成
    let stageUI = null;
    try { stageUI = global.SpiritPetQuestStage ? global.SpiritPetQuestStage.create({ root, main: mainEl, scenery: sceneryEl, btn, E, icon, cardFace, hearts, sealMark, scoreMeter }) : null; } catch (e) { stageUI = null; }

    let snap = engine.getSnapshot();
    let opened = false, destroyed = false, busy = '', notice = null, confirmBox = null, returnFocus = null, toastTimer = null, lastViewKey = '', loadingTried = false;
    let route = { name: 'ladder' };
    // 本地状态：故事读到哪、斗法打到哪、刚开出的宝箱……这些只在本地，快照刷新时不动它们（不打断正在看的反馈）
    const local = { story: {}, duel: {}, reveal: null, summoned: null, review: false, exSide: 'buy', exQty: { buy: 1, sell: 1 }, mkQty: {}, mkList: { qty: 1, price: '' } };

    // ---------- 二、读快照的小工具 ----------
    const ext = () => (snap && snap.ext) || null;
    const ladder = () => (ext() && Array.isArray(ext().ladder) ? ext().ladder : []);
    const itemOf = id => ladder().find(item => item.speciesId === id) || null;
    const wallet = () => (snap && snap.wallet) || { stones: 0, bag: {}, pills: {}, focusAccount: false };
    const jade = () => num(snap && snap.jade);
    // 试玩身份（2026-12-03 用户：“教师试玩版的灵田，可以挑战所有的章节，然后解锁所有的灵宠”）：老师从学生版测试页进来的测试账号，后台在 ext.trial 里说明。
    // 真正放开的事（卡池不看授课范围、不扣费、阵图自动备齐、每关不限次数、宝箱开到四只都结缘）都在后台；这里只让按钮不因为“不够”点不了，并把说明换成试玩的说法
    const trial = () => !!(ext() && ext().trial);
    const giftDeer = () => ladder().some(item => item.speciesId === 'deer' && item.gift);   // 冬日礼物以后（阶段 380）
    const triesText = n => trial() ? '试玩不限次数' : '今天还能试 ' + num(n) + ' 次';
    const collection = () => (snap && snap.pets && Array.isArray(snap.pets.collection) ? snap.pets.collection : []);
    const ownedPet = id => collection().find(pet => pet.speciesId === id || pet.id === id) || null;
    const isHidden = id => id === 'rabbit' && !ownedPet('rabbit');
    const species = id => (global.SpiritPetCore && global.SpiritPetCore.SPECIES_MAP && global.SpiritPetCore.SPECIES_MAP[id]) || null;
    const nameOf = id => (isHidden(id) ? HIDDEN_NAME : (species(id) && species(id).name) || (itemOf(id) && itemOf(id).name) || id);
    const rawStory = id => (global.SpiritPetStories && global.SpiritPetStories.species && global.SpiritPetStories.species[id]) || null;
    // 隐藏款没拥有前，故事文字里出现的物种名（如兔章引子里的“桂影兔”）换成泛称，免得从文字里露名字
    const HIDDEN_ALIAS = '月下灵兽', masked = {};
    function maskText(id, value) {
      if (typeof value !== 'string' || !isHidden(id)) return value;
      const name = species(id) && species(id).name;
      return name ? value.split(name).join(HIDDEN_ALIAS) : value;
    }
    function maskDeep(id, value) {
      if (typeof value === 'string') return maskText(id, value);
      if (Array.isArray(value)) return value.map(v => maskDeep(id, v));
      if (value && typeof value === 'object') { const out = {}; Object.keys(value).forEach(k => { out[k] = maskDeep(id, value[k]); }); return out; }
      return value;
    }
    function storyOf(id) {
      const raw = rawStory(id);
      if (!raw || !isHidden(id)) return raw;
      return masked[id] || (masked[id] = maskDeep(id, raw));
    }
    const stageScript = (id, index) => { const s = storyOf(id); return (s && s.stages && s.stages[index]) || null; };
    const stageOf = (id, index) => { const item = itemOf(id); return (item && item.quest && item.quest.stages && item.quest.stages[index]) || null; };

    function icon(name) {
      let out = '';
      try { out = typeof options.icon === 'function' ? options.icon(name) : ''; } catch (e) { out = ''; }
      return typeof out === 'string' && out ? out : (FALLBACK[name] || '');
    }
    // unit：把“灵石／悟玉”两字也显示出来（顶栏地方小，只留图标，字给读屏）
    const amount = (kind, value, unit) => '<span class="pq-amt pq-amt-' + kind + '"><span class="pq-amt-ic">' + icon(kind) + '</span><b>' + fmt(value) + '</b><span class="' + (unit ? 'pq-amt-unit' : 'pq-sr') + '">' + (kind === 'stone' ? '灵石' : '悟玉') + '</span></span>';
    const stoneAmt = (value, unit) => amount('stone', value, unit !== false);
    const jadeAmt = (value, unit) => amount('jade', value, unit !== false);
    // ----- 限时活动（阶段 402，2026-12-17 老师：“做一个划去旧价格，下面增加新价格的打折效果”） -----
    // 每一章的灵石只收一次：平时开章时收；活动期间开章不收，改到召唤（凤、麟、龙、兔是开宝箱）时收，而且打折。价都是云函数按服务器时间算好的（ext.promo、
    // 每章的 fee／feeFull／stonesLater／summon、宝箱的 cost），这里只管显示；到点结束时 pets-host.js 会重读一遍，云函数给的就是原价了。
    // 旧云函数没有 ext.promo：下面各处都按原来的样子显示
    const promo = () => { const p = ext() && ext().promo; return p && p.active ? p : null; };
    const deferring = () => !!(promo() && promo().deferStones);   // 这段时间开章不收灵石
    const labelOf = p => (/^\d/.test(p.label) ? ' ' : '') + p.label;   // 接在汉字后面：“限时半价”“限时 8 折”
    const promoTag = () => { const p = promo(); return p && p.label ? '<span class="pq-promo-tag">限时' + E(labelOf(p)) + ' · 到 ' + E(p.day) + '</span>' : ''; };
    /** 一个价：打了折的旧价划掉、下面一行新价；没打折就是一个数 */
    function price(kind, full, now) {
      if (num(full) <= num(now)) return '<span class="pq-price">' + amount(kind, now, true) + '</span>';
      return '<span class="pq-price is-cut"><s class="pq-price-old"><span class="pq-sr">原价</span>' + fmt(full) + '</s><span class="pq-price-now"><span class="pq-sr">现在</span>' + amount(kind, now, true) + '</span></span>';
    }
    const summonOf = item => item.summon || { stones: 0, jade: num(item.summonJade), full: { stones: 0, jade: num(item.summonJade) }, stonesPaid: true };
    const costText = c => [num(c.stones) ? '灵石 ' + fmt(c.stones) : '', num(c.jade) ? '悟玉 ' + fmt(c.jade) : ''].filter(Boolean).join('、');
    /** 把页面上写着的价带给云函数核对（现在更贵就不扣、先请同学看清）。旧云函数不认这几项，不带 */
    const agreed = cost => (ext() && ext().promo ? cost : undefined);
    const laterWhen = item => (item.chest ? '开宝箱时' : '召唤时');

    function portraitURL(id, stage) {
      if (typeof options.portrait === 'function') { try { const u = options.portrait(id, stage); if (u) return u; } catch (e) { /* 用自带的 */ } }
      const art = global.SpiritPetArt && global.SpiritPetArt.url(id, stage || 1, SHADOWED(id));
      if (art) return art;
      const list = PORTRAITS[id]; if (!list) return '';
      return baseURL + list[Math.max(1, Math.min(4, stage || 1)) - 1];
    }
    // 兔没拥有时只给剪影（不放图片地址，免得从页面里看出来）
    // 阶段 372（2026-12-04 老师：“灵契里面的宠物头像，鸟、麒麟和龙都没有放在正中央。”）：四态图同一只的画布一样大，小的那几态原来蹲在圆框下半截，
    // 尾巴、翅膀偏一边的头和身子也跟着偏。现在按 pet-art.js 里量好的“头和身子”的框取景（SpiritPetArt.place）：框的中心对准圆心，大小各只一致。
    // 位置用 --pa-* 变量交给 pet-quest.css 的 .is-framed（样式表还是旧的时候变量没人用，照原来的排法，不会变形）
    function portrait(id, cls, stageOverride) {
      if (isHidden(id) && !/pq-portrait-(lg|xl)/.test(cls || '')) return '<span class="pq-portrait pq-portrait-hidden ' + (cls || '') + '" role="img" aria-label="' + HIDDEN_NAME + '">' + (typeof global.SpiritMysteryArt === 'function' ? global.SpiritMysteryArt() : '<span aria-hidden="true">?</span>') + '</span>';
      const pet = ownedPet(id), stage = stageOverride || (pet ? pet.stage : 1), url = portraitURL(id, stage), art = global.SpiritPetArt;
      const own = !!(art && url && url === art.url(id, stage || 1, SHADOWED(id)));   // 宿主自己给的图（options.portrait）不套用框
      const pos = own && typeof art.place === 'function' ? art.place(id, stage || 1) : null;
      const style = pos ? ' style="--pa-l:' + pos.left + '%;--pa-t:' + pos.top + '%;--pa-w:' + pos.width + '%;--pa-h:' + pos.height + '%"' : '';
      return '<span class="pq-portrait ' + (cls || '') + (SHADOWED(id) ? ' is-shadow' : '') + (art ? ' is-art' : '') + (pos ? ' is-framed' : '') + '"><img src="' + E(url) + '" alt="' + E(nameOf(id)) + '"' + style + ' decoding="async" onerror="this.style.visibility=\'hidden\'"></span>';
    }
    // ----- 插画与成长四态（阶段 363，用户：“灵宠的挑战关卡，你能根据故事设计融入一些图画、画面吗？……在这个过程中也可以让学生看一下召唤的灵宠各成长阶段的样子。”） -----
    // 插画由 pet-scenes.js 画。阶段 373（2026-12-09 老师：“挑战任务中的环境背景照片尽量铺满整个页面。”）：故事关、论道关的场景铺在整个页面后面（.pq-scenery），
    // 灵宠、守关者照旧站在场景里，文字、题目、按钮放在半透明的底板上。页面内容整页重画时这一层不动（同一关的图不重建，动效不断、图片不闪）
    const sceneCache = new Map();
    let sceneWanted = '', sceneShown = '';
    function formLabel(id, index) {
      const sp = species(id), names = sp && (sp.visualStageNames || sp.formNames) || [], name = isHidden(id) ? '' : String(names[index] || '').replace(/\s*·\s*化境$/, '');
      return '第' + '一二三四'.charAt(index) + '关 · ' + STAGE_NAMES[index] + (name ? ' · ' + name : '');
    }
    /** 画这一页时用：这一关有插画就记下要铺哪一幅，返回有没有（没有的照原来的排法，头像放在标题旁） */
    function useScene(id, index, kind, guardianName) {
      if (!global.SpiritPetScenes || !global.SpiritPetScenes.hasScene(id, index)) return false;
      sceneWanted = [id, index, kind, guardianName || '', SHADOWED(id) ? 1 : 0, isHidden(id) ? 1 : 0].join('|');
      return true;
    }
    function mountScenery() {
      root.classList.toggle('pq-immersive', !!sceneWanted);
      sceneryEl.hidden = !sceneWanted;
      if (sceneWanted === sceneShown) return;
      sceneShown = sceneWanted;
      while (sceneryEl.firstChild) sceneryEl.removeChild(sceneryEl.firstChild);
      if (!sceneWanted) return;
      const key = sceneWanted, [id, index, kind, guardianName, shadow, hidden] = key.split('|');
      let node = sceneCache.get(key);
      if (!node) {
        const holder = doc.createElement('div');
        holder.innerHTML = global.SpiritPetScenes.scene({ speciesId: id, index: Number(index), hidden: shadow === '1', kind, guardianName, label: formLabel(id, Number(index)), petAlt: hidden === '1' ? HIDDEN_NAME : nameOf(id) });
        node = holder.firstElementChild;
        if (sceneCache.size > 12) sceneCache.delete(sceneCache.keys().next().value);
        if (node) sceneCache.set(key, node);
      }
      // 手机竖屏：画面清楚的一幅在上半页，同一张图虚化了铺满整页、接到底（地址交给 pet-quest.css）
      const art = global.SpiritPetSceneArt, bg = art ? art.url('bg', id + '-' + (Number(index) + 1)) : '';
      sceneryEl.style.setProperty('--pq-bg', bg ? 'url("' + bg + '")' : 'none');
      if (node) sceneryEl.appendChild(node);
      if (node && stageUI) stageUI.scene(node, { speciesId: id, index: Number(index), kind, guardianName, shadow: shadow === '1', hidden: hidden === '1' });   // 阶段 381：画里放上会动的灵宠
    }
    function growthSection(item) {
      if (!global.SpiritPetScenes || !global.SpiritPetArt) return '';
      const id = item.speciesId, q = item.quest, stages = (q && q.stages) || [], sp = species(id);
      const allSeen = !!ownedPet(id) || ['summonable', 'cleared', 'owned'].includes(item.status);
      const revealed = [0, 1, 2, 3].map(i => allSeen || i === 0 || !!(stages[i - 1] && stages[i - 1].status === 'done'));
      const current = q && q.status === 'running' ? runningStage(item) : -1;
      const names = isHidden(id) ? [] : ((sp && sp.visualStageNames) || []).map(n => String(n).replace(/\s*·\s*化境$/, ''));
      const caption = ['第一关', '第一关过后揭晓', '第二关过后揭晓', '第三关过后揭晓'];
      const seen = revealed.filter(Boolean).length;
      return '<section class="pq-card pq-growth-sec"><div class="pq-card-head"><h3>成长四态</h3><span class="pq-mini">' +
        (SHADOWED(id) ? '隐藏款只见剪影：每过一关，看清它下一态的轮廓' : seen >= 4 ? '初生、觉醒、蜕变、化境，它长大后的样子都在这里' : '每过一关，就能看见它下一态的模样（已看见 ' + seen + ' / 4）') + '</span></div>' +
        global.SpiritPetScenes.growth({ speciesId: id, revealed, current, hidden: SHADOWED(id), names, caption }) + '</section>';
    }
    function btn(act, label, opts) {
      opts = opts || {};
      const data = opts.data ? Object.keys(opts.data).map(k => ' data-' + k + '="' + E(opts.data[k]) + '"').join('') : '';
      const key = opts.key || (act + (opts.data ? ':' + Object.values(opts.data).join(':') : ''));
      const off = opts.disabled || (busy && !SAFE_ACTS.has(act));
      return '<button type="button" class="pq-btn ' + (opts.cls || '') + '" data-pq-act="' + act + '" data-pq-key="' + E(key) + '"' + data + (off ? ' disabled' : '') + (opts.style ? ' style="' + E(opts.style) + '"' : '') +
        (opts.label ? ' aria-label="' + E(opts.label) + '"' : '') + '>' + label + '</button>';
    }
    const chip = (text, cls) => '<span class="pq-chip ' + (cls || '') + '">' + text + '</span>';
    const rarityChip = r => { const x = RARITY[r] || RARITY.C; return '<span class="pq-rarity" style="--pq-r:' + x[1] + '">' + E(x[0]) + '</span>'; };

    // ---------- 三、写操作：同一时间只发一个；失败把后台的话原样显示；网络失败给重试 ----------
    // noRetry：换卡、兑换这类“再发一次就再扣一次”的，网络失败时不给重试，只重新读一遍让玩家看余额（万一上次其实记上了）
    function run(label, call, after, noRetry) {
      if (busy || destroyed) return Promise.resolve(null);
      busy = label || '正在记录…'; notice = null; render();
      let promise;
      try { promise = Promise.resolve(call()); } catch (err) { promise = Promise.reject(err); }
      return promise.then(res => {
        busy = '';
        if (!res || res.ok !== true) {
          const net = !res || NET_CODES.has(res.code);
          if (net && noRetry) return unsure();
          notice = { type: 'error', text: (res && res.message) || '没有记上，请稍后再试。', retry: net ? () => retry(label, call, after) : null };
          render();
          if (res && /^pet_price_/.test(res.code || '') && typeof engine.refreshPets === 'function') Promise.resolve().then(() => engine.refreshPets()).catch(() => null).then(() => render());   // 价钱变了（阶段 402）：马上换成现在的价
          return null;
        }
        try { if (after) after(res.result || {}, res); } finally { render(); }
        return res;
      }, () => {
        busy = '';
        if (noRetry) return unsure();
        notice = { type: 'error', text: '网络不太稳，这一步没记上。', retry: () => retry(label, call, after) };
        render(); return null;
      });
    }
    function unsure() {
      notice = { type: 'error', text: '网络不太稳，不确定这一步记上没有。已重新读取，请先看看余额和阵图再决定要不要再来一次。' };
      render();
      if (typeof engine.refreshPets === 'function') Promise.resolve().then(() => engine.refreshPets()).catch(() => null).then(() => render());
      return null;
    }
    // 重试前先重新读一遍：上一次可能其实已经记上了，只是回话没收到（各步自己会先看快照，已做过的不再发）
    function retry(label, call, after) {
      notice = null;
      if (typeof engine.refreshPets !== 'function') return run(label, call, after);
      busy = '正在重新读取…'; render();
      return Promise.resolve().then(() => engine.refreshPets()).catch(() => null).then(() => { busy = ''; return run(label, call, after); });
    }
    function toast(text, type) {
      // 宿主的提示条层级（z-index 100 左右）在灵宠面板之下，盖不过本层；所以本层自己显示
      toastEl.textContent = text; toastEl.className = 'pq-toast pq-toast-' + (type || 'success'); toastEl.hidden = false;
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
    }

    // 自己的小确认框（不用 confirm）；返回 Promise<boolean>
    function ask(title, bodyHTML, yes, no) {
      return new Promise(resolve => {
        if (confirmBox) confirmBox.resolve(false);
        confirmBox = { resolve, focus: doc.activeElement };
        layerEl.innerHTML = '<div class="pq-confirm" role="alertdialog" aria-modal="true" aria-labelledby="' + uid + '-ct" aria-describedby="' + uid + '-cb">' +
          '<h2 id="' + uid + '-ct">' + E(title) + '</h2><div class="pq-confirm-body" id="' + uid + '-cb">' + bodyHTML + '</div>' +
          '<div class="pq-confirm-actions"><button type="button" class="pq-btn pq-btn-quiet" data-pq-act="confirm-no">' + E(no || '再想想') + '</button>' +
          '<button type="button" class="pq-btn pq-btn-gold" data-pq-act="confirm-yes">' + E(yes || '确定') + '</button></div></div>';
        layerEl.hidden = false;
        const first = layerEl.querySelector('[data-pq-act="confirm-yes"]'); if (first) first.focus();
        moved();
      });
    }
    function closeConfirm(answer) {
      if (!confirmBox) return;
      const box = confirmBox; confirmBox = null; layerEl.hidden = true; layerEl.innerHTML = '';
      // 焦点回到点开确认框的按钮；找不到（被重画了、或点击没给焦点）就落在本页标题上，总之不能掉到本层外面
      const back = box.focus && box.focus.isConnected && root.contains(box.focus) && box.focus !== root ? box.focus : (mainEl.querySelector('[data-pq-focus]') || mainEl);
      try { back.focus({ preventScroll: true }); } catch (e) { /* 已不在页面上 */ }
      moved();
      box.resolve(answer);
    }

    // ---------- 四、画面 ----------
    function viewKey() { return route.name + ':' + (route.species || '') + ':' + (route.stage === undefined ? '' : route.stage); }
    function render() {
      if (destroyed || !opened) return;
      const active = doc.activeElement, focusKey = active && root.contains(active) && active.dataset ? active.dataset.pqKey : '';
      const key = viewKey(), sameView = key === lastViewKey, scroll = mainEl.scrollTop;
      headEl.innerHTML = renderHead();
      noticeEl.innerHTML = notice ? '<div class="pq-notice-box pq-notice-' + E(notice.type) + '"><span>' + E(notice.text) + '</span>' +
        (notice.retry ? btn('retry', icon('retry') + '<span>重试</span>', { cls: 'pq-btn-small' }) : '') + btn('dismiss', icon('close'), { cls: 'pq-btn-icon pq-btn-small', label: '知道了' }) + '</div>' : '';
      sceneWanted = '';
      const body = renderBody(), sceneKind = sceneWanted ? sceneWanted.split('|')[2] : '';
      mainEl.innerHTML = '<div class="pq-page pq-page-' + E(route.name) + (sceneKind ? ' pq-on-scene is-' + sceneKind : '') + '" data-theme="' + E(route.species || '') + '">' + body + '</div>';
      mountScenery();
      if (stageUI) stageUI.after();   // 阶段 381：舞台排版（人物、面板、气泡、尖角）和点头、表情
      fitTitles();
      setLevel();
      busyEl.hidden = !busy; busyEl.innerHTML = busy ? '<span class="pq-spinner" aria-hidden="true"></span><span>' + E(busy) + '</span>' : '';
      if (sameView) mainEl.scrollTop = scroll;
      else { mainEl.scrollTop = 0; lastViewKey = key; }
      moved();
      if (confirmBox) return;   // 确认框开着时焦点留在框里
      const again = focusKey && root.querySelector('[data-pq-key="' + (global.CSS && CSS.escape ? CSS.escape(focusKey) : focusKey) + '"]');
      if (again && !again.disabled) again.focus({ preventScroll: true });
      else if (!sameView || (focusKey && !again) || (again && again.disabled)) { const h = mainEl.querySelector('[data-pq-focus]') || mainEl; h.focus({ preventScroll: true }); }
    }
    // 手机竖着：文字短的那几页，底板往下放、场景多露一些（分四档，免得每翻一页画面都跟着动；样式在 pet-quest.css 的 --pq-level）
    function setLevel() {
      const panel = mainEl.querySelector('.pq-on-scene .pq-panel'), height = root.clientHeight;
      if (!panel || !height) return;
      const room = (height - panel.offsetHeight - 30) / height;
      root.style.setProperty('--pq-level', [74, 66, 58].find(level => room * 100 >= level) || 50);
    }
    // 卡面上的题名长的缩小字号、一行放下（同卡册 cards-ui.js 的 fitCardTitles；阶段 373 以前在灵契里两头会被切掉）
    function fitTitles() {
      mainEl.querySelectorAll('.pq-cardhost .dz-card-title').forEach(title => {
        const text = title.querySelector('.dz-title-text'), room = title.clientWidth - 2;
        title.style.removeProperty('font-size');
        if (!text || room <= 0) return;
        for (let i = 0; i < 2 && text.scrollWidth > room; i++) title.style.fontSize = Math.floor(parseFloat(global.getComputedStyle(title).fontSize) * room / text.scrollWidth * 10) / 10 + 'px';
      });
    }
    function renderHead() {
      const x = ext(), sub = route.name === 'ladder' ? '挑战 · 召唤 · 宝箱' : route.name === 'chest' ? '四章宝箱' : route.name === 'exchange' ? (x && x.exchange && num(x.exchange.dailySell) > 0 ? '灵石 ⇄ 悟玉' : '灵石换悟玉') : route.name === 'market' ? '悟玉集市' : (itemOf(route.species) ? '第' + itemOf(route.species).tier + '阶 · ' + itemOf(route.species).title : '');
      const up = route.name === 'ladder' ? (collection().length ? '灵宠主页' : '灵田') : route.name === 'stage' ? '这一章' : '灵契';   // 上一级是哪儿（给读屏和鼠标停住时看）
      return '<button type="button" class="lp-nav lp-nav-back" data-pq-act="back" data-pq-key="back" aria-label="返回' + up + '" title="返回' + up + '">' + NAV_BACK + '<span>返回</span></button>' +
        '<div class="pq-brand"><h1 id="' + uid + '-title">灵契</h1><p>' + E(sub) + '</p>' + (x && x.realmName ? '<p class="pq-brand-realm">' + E(x.realmName) + '</p>' : '') + '</div>' +
        '<div class="pq-wallet" aria-label="我的境界和余额">' + (x && x.realmName ? '<span class="pq-realm">' + E(x.realmName) + '</span>' : '') +
        stoneAmt(wallet().stones, false) + jadeAmt(jade(), false) + '</div>' +
        '<button type="button" class="lp-nav lp-nav-home" data-pq-act="home" data-pq-key="home" aria-label="回灵田" title="一步回到灵田">' + NAV_HOME + '<span>回灵田</span></button>';
    }
    function renderBody() {
      if (!snap) return '<div class="pq-empty" data-pq-focus tabindex="-1"><span class="pq-spinner" aria-hidden="true"></span><p>正在读取灵契……</p></div>';
      if (snap.enabled === false || !ext()) return '<div class="pq-empty" data-pq-focus tabindex="-1"><p>灵契还没有开放，等老师打开以后再来。</p></div>';
      if (route.name === 'quest') return itemOf(route.species) ? renderQuest(itemOf(route.species)) : renderLadder();
      if (route.name === 'stage') { const item = itemOf(route.species); if (!item || !item.quest) return renderLadder(); return item.quest.stages[route.stage] && item.quest.stages[route.stage].type === 'duel' ? renderDuel(item, route.stage) : renderStory(item, route.stage); }
      if (route.name === 'chest') return renderChest();
      if (route.name === 'exchange') return renderExchange();
      if (route.name === 'market') return renderMarket();
      return renderLadder();
    }

    // ----- 阶梯总览 -----
    function runningStage(item) { const q = item.quest; if (!q || q.status !== 'running') return -1; return q.stages.findIndex(s => s.status !== 'done'); }
    function statusLine(item) {
      if (!item.poolReady && ['available', 'locked'].includes(item.status)) return chip('等老师讲到这一章再开放', 'pq-chip-wait');
      if (item.status === 'locked') return chip(icon('lock') + '要到' + E(item.realmName), 'pq-chip-lock');
      if (item.status === 'running') { const i = runningStage(item); return chip('挑战中 · 第' + (i + 1) + '关', 'pq-chip-run'); }
      // 冬日礼物以后的鹿（阶段 380）：已经送了，这一章是入门故事
      if (item.gift && item.status === 'available') return chip('已结缘 · 入门故事', 'pq-chip-go');
      if (item.status === 'available' && item.round >= 1) return chip(item.owned ? (trial() ? '已结缘 · 可再闯' : '已结缘 · 可再闯一轮') : '可开第二轮', 'pq-chip-go');
      return chip(E(STATUS[item.status] || item.status), 'pq-chip-' + E(item.status));
    }
    function ladderCard(item) {
      return '<li><button type="button" class="pq-step pq-step-' + E(item.status) + (item.chest ? ' pq-step-top' : '') + '" data-pq-act="nav" data-view="quest" data-species="' + E(item.speciesId) + '" data-pq-key="nav:quest:' + E(item.speciesId) + '">' +
        '<span class="pq-step-pic">' + portrait(item.speciesId, 'pq-portrait-md') + '<span class="pq-tier" aria-hidden="true">' + item.tier + '</span></span>' +
        '<span class="pq-step-info"><span class="pq-step-name"><b>' + E(nameOf(item.speciesId)) + '</b><small>《' + E(item.title) + '》</small></span>' +
        '<span class="pq-step-meta">第' + item.tier + '阶 · 要' + E(item.realmName) + '</span>' + statusLine(item) + '</span></button></li>';
    }
    function trialNote() { return trial() ? '<p class="pq-trial">' + chip('试玩身份', 'pq-chip-go') + '<span>老师的测试账号：七章随时可以挑战，不看境界和本班的授课范围；不扣灵石、草药、丹药和悟玉，阵图自动备齐，每关不限次数，结缘以后还能再闯。后四只在四章都完成以后可以接着开宝箱，开到四只都结缘。不计修为，也不进任何统计。</span></p>' : ''; }
    /** 阶梯页、每一章上面的活动说明条（阶段 402） */
    function promoNote() {
      const p = promo(); if (!p) return '';
      const what = p.deferStones ? '开启一章这段时间不收灵石，先去闯一闯；召唤、开宝箱时再缴' + (p.label ? '，灵石和悟玉都' + E(labelOf(p)) : '') + '。草药、丹药照旧要缴，换阵图卡照旧收灵石。' : '召唤、开章的灵石和悟玉都' + E(labelOf(p)) + '。';
      return '<p class="pq-promo-note">' + (promoTag() || '<span class="pq-promo-tag">到 ' + E(p.day) + '</span>') + '<span>' + what + '</span></p>';
    }
    function chestGiftBanner() {
      const cg = ext() && ext().chestGift;
      if (!cg || !cg.pending) return '';
      return '<section class="pq-card pq-chest-gift-banner"><div class="pq-chest-gift-copy"><span class="pq-chip pq-chip-summonable">' + icon('chest') + '冬日礼物 · 免费开箱</span>' +
        '<b>免费赠送一次「三箱藏灵契」开箱结缘机会</b><small>不限境界、免集四章印记、不耗灵石与悟玉，也不占原有两轮宝箱次数</small></div>' +
        btn('chest-gift', '拆开礼物 · 免费开箱', { cls: 'pq-btn-gold pq-glow' }) + '</section>';
    }
    function renderLadder() {
      const list = ladder(), low = list.filter(i => !i.chest), top = list.filter(i => i.chest), chest = ext().chest || {}, cg = ext().chestGift || {};
      const done = (chest.progress || []).filter(p => p.cleared).length;
      return '<h2 class="pq-sr" data-pq-focus tabindex="-1">灵契阶梯</h2>' +
        '<p class="pq-lead">' + (giftDeer() ? '七只灵宠从低到高排成一道阶梯。瑶光鹿是冬日礼物，已经和你结缘，它那一章是入门故事；狐、虎走完一章的四关就能召唤；后四只要四章都完成，开宝箱得其中一只。' : '七只灵宠从低到高排成一道阶梯。走完一章的四关，前三只就能召唤；后四只要四章都完成，开宝箱得其中一只。') + '</p>' +
        promoNote() + chestGiftBanner() + trialNote() + '<ol class="pq-ladder">' + low.map(ladderCard).join('') + '</ol>' +
        '<section class="pq-chestgroup" aria-labelledby="' + uid + '-cg"><div class="pq-chestgroup-head"><div><h2 id="' + uid + '-cg">四章宝箱</h2><p>' + (trial() ? '四章都完成，开宝箱得其中一只；试玩身份可以接着开，开到四只都结缘。' : '四章都完成，开宝箱得其中一只。最多开两轮' + (cg.done && cg.granted ? '（另含冬日礼赠 1 只）' : '，每人最多两只') + '。') + '</p></div>' +
        btn('nav', icon('chest') + '<span>' + (cg.pending ? '宝箱 · 含免费礼' : '宝箱 ' + done + '/4') + '</span>', { data: { view: 'chest' }, cls: (chest.eligible || cg.pending) ? 'pq-btn-gold pq-glow' : 'pq-btn-dark' }) + '</div>' +
        '<ol class="pq-ladder pq-ladder-top">' + top.map(ladderCard).join('') + '</ol></section>' +
        '<div class="pq-foot">' + ((ext().jadeMarket || {}).enabled || ((ext().jadeMarket || {}).mine || []).length ? btn('nav', icon('market') + '<span>悟玉集市</span>', { data: { view: 'market' }, cls: 'pq-btn-line' }) : '') + (num((ext().exchange || {}).dailyBuy) > 0 || num((ext().exchange || {}).dailySell) > 0 ? btn('nav', icon('swap') + '<span>' + (num((ext().exchange || {}).dailySell) > 0 ? '灵石 ⇄ 悟玉' : '灵石换悟玉') + '</span>', { data: { view: 'exchange' }, cls: 'pq-btn-line' }) : '') +
        (ext().buffs && ext().buffs.doubleQi ? chip(icon('spark') + '今天服丹修为翻倍', 'pq-chip-go') : '') + '</div>' +
        '<details class="pq-card pq-guide"><summary>灵契怎么玩（点开看规则）</summary><ul class="pq-rules">' +
        '<li><b>开启一章</b>' + (deferring() ? '要缴草药、丹药，后四章另缴悟玉；到 ' + E(promo().day) + '为止灵石先不收，召唤、开宝箱时再缴（每一章的灵石只收一次）' : '要缴灵石、草药、丹药，后四章另缴悟玉') + '；缴了不退。一章四关，每关每天能试 ' + num((ext().questRules || {}).triesPerDay || 3) + ' 次，没过可以再试，不再收费。</li>' +
        '<li><b>问心</b>：读故事，读到题目时作答。第一次答对得 2 点灵契值；答错会换一题再答，答对得 1 点。灵契值到满分的 ' + num((ext().questRules || {}).storyPassPct || 60) + '% 过关。</li>' +
        '<li><b>论道</b>：出阵图里的道藏卡，每出一张答一道这张卡的题。答对削去灵障（卡的品阶越高、参悟得越深，削得越多），答错掉一颗定力；灵障削空过关，定力用完或卡出完没过。每张卡最多出两次。</li>' +
        '<li><b>阵图</b>是随机抽给你的几张本章道藏卡，要收藏到手、参悟到要求的阶段才能上场，卡不会被用掉；每轮可以花灵石换两张。缺的卡可以去坊市的“道藏”里求购，或买同学挂出来的。</li>' +
        '<li><b>完成一章</b>：第一次完成给修为（3—10 点）。' + (giftDeer() ? '狐、虎完成后' : '鹿、狐、虎完成后') + (promo() ? '用悟玉召唤，开章时没收过的灵石也在这时缴' : '用悟玉召唤') + '；后四只四章都完成后开宝箱，得其中一只，每人最多两只、最多开两轮。</li>' +
        (giftDeer() ? '<li><b>冬日礼物</b>：从 12 月 11 日起，瑶光鹿送给每位同学，以前为它付出的都原样退回；《瑶林寻踪》成了入门故事，不用缴、不用召唤，第一次走完照样给修为。</li>' : '') +
        '<li><b>悟玉</b>靠静修得：每满 5 分钟专注得 1，每天最多 ' + num((ext().focusRules || {}).dailyCap || 21) + '；也可以用灵石换。</li>' +
        '<li><b>养</b>：结缘以后用灵石买宠粮和水来喂。一天没喂没精神，三天没喂回灵契休养（不会丢，花灵石调养回来）。成长够了做突破试炼：连续答对 5、10、15 题，答错一题重新连。</li></ul></details>';
    }

    // ----- 一章详情 -----
    /** later：活动期间开章不收、留到召唤（开宝箱）时再缴的灵石（原价）；full：原价，比 need 多就是打了折 */
    function feeRows(fee, item) {
      const w = wallet(), full = (item && item.feeFull) || fee, later = num(item && item.stonesLater), rows = [{ label: '灵石', need: num(fee.stones), full: num(full.stones), have: num(w.stones), kind: 'stone', later }];
      Object.keys(fee.herbs || {}).forEach(id => rows.push({ label: HERBS[id] || id, need: num(fee.herbs[id]), have: num(w.bag && w.bag[id]) }));
      Object.keys(fee.pills || {}).forEach(id => rows.push({ label: PILLS[id] || id, need: num(fee.pills[id]), have: num(w.pills && w.pills[id]) }));
      if (num(fee.jade) > 0) rows.push({ label: '悟玉', need: num(fee.jade), full: num(full.jade), have: jade(), kind: 'jade' });
      return rows.filter(r => r.need > 0 || r.later > 0);
    }
    const isCut = r => !r.later && num(r.full) > r.need;   // 打了折的
    function feeTable(rows, free, when, head) {
      return '<table class="pq-fee"><thead><tr><th scope="col">' + E(head || '缴纳') + '</th><th scope="col">需要</th><th scope="col">现有</th></tr></thead><tbody>' + rows.map(r =>
        '<tr class="' + (!free && r.have < r.need ? 'is-short' : '') + (isCut(r) ? ' is-cut' : '') + '"><th scope="row">' + (r.kind ? '<span class="pq-amt-ic">' + icon(r.kind) + '</span>' : '') + E(r.label) + (isCut(r) ? promoTag() : '') + '</th><td>' +
        (r.later ? '<b class="pq-later">这段时间不收</b><small class="pq-later-when">' + E(when || '召唤时') + '再缴</small>' : isCut(r) ? '<s class="pq-price-old"><span class="pq-sr">原价</span>' + fmt(r.full) + '</s><b class="pq-price-new"><span class="pq-sr">现在</span>' + fmt(r.need) + '</b>' : fmt(r.need)) + '</td><td>' + fmt(r.have) +
        (!free && r.have < r.need ? '<small>差 ' + fmt(r.need - r.have) + '</small>' : '') + '</td></tr>').join('') + '</tbody></table>';
    }
    /** 完成这一章以后怎么得到它：狐、虎写召唤要缴什么，凤麟龙兔写印记和留到开宝箱时缴的灵石（阶段 402） */
    function afterText(item) {
      if (item.chest) {
        const owed = !['closed', 'owned'].includes(item.status) && (item.stonesPaid === false || (item.stonesPaid === null && deferring())), stones = num((item.feeFull || {}).stones), now = Math.ceil(stones * (promo() ? promo().pct : 100) / 100);
        return '留下一道印记（集齐四章开宝箱）' + (item.awarded ? '；修为只在第一次完成时给' : '') + (owed && stones ? '<span class="pq-price-row"><span>开宝箱时缴</span>' + price('stone', stones, now) + (stones > now ? promoTag() : '') + '</span>'
          : item.stonesPaid === true && ext().promo ? '<small class="pq-reward-more">这一章的灵石开章时已经缴过</small>' : '');
      }
      const c = summonOf(item), cut = c.full.stones > c.stones || c.full.jade > c.jade;
      if (!num(c.stones) && !cut) return '之后用 ' + jadeAmt(c.jade) + ' 召唤';
      return '之后就能召唤<span class="pq-price-row"><span>召唤要</span>' + (num(c.full.stones) ? price('stone', c.full.stones, c.stones) : '') + price('jade', c.full.jade, c.jade) + (cut ? promoTag() : '') + '</span>' +
        (item.quest && c.stonesPaid && !item.gift ? '<small class="pq-reward-more">这一章的灵石开章时已经缴过</small>' : '');
    }
    function renderQuest(item) {
      const id = item.speciesId, q = item.quest, pet = ownedPet(id), sp = species(id);
      let html = '<section class="pq-hero">' + portrait(id, 'pq-portrait-lg') +
        '<div class="pq-hero-text"><p class="pq-kicker">第' + item.tier + '阶 · 要' + E(item.realmName) + ' · ' + statusLine(item) + '</p>' +
        '<h2 data-pq-focus tabindex="-1">《' + E(item.title) + '》</h2><p class="pq-hero-name">' + E(nameOf(id)) + (!isHidden(id) && sp && sp.element ? ' · ' + E(sp.element) : '') + '</p>' +
        '<p class="pq-intro">' + E(maskText(id, item.intro)) + '</p>' +
        (item.gift && !trial() ? (item.status === 'owned' ? '' : '<p class="pq-reward">' + icon('spark') + '入门故事：不用缴、不用召唤' + (item.awarded ? '' : '，第一次走完修为 +' + fmt(item.qi)) + '</p>') :
        trial() ? (item.owned ? '' : '<p class="pq-reward">' + icon('spark') + '完成这一章：' + (item.chest ? '留下一道印记（集齐四章开宝箱）' : '之后就能召唤') + '；试玩身份不计修为、不扣悟玉</p>') : !item.chest && item.owned ? '' : '<p class="pq-reward">' + icon('spark') + '完成这一章：' + (item.awarded ? '' : '修为 +' + fmt(item.qi) + '，') + afterText(item) + '</p>') + '</div></section>';
      html += growthSection(item);
      if (local.summoned && local.summoned.speciesId === id) html += renderSummoned(id);
      const deerGiftLabel = (Date.now() >= 1801411200000) ? '免费入门体验宠' : '冬日礼物';
      if (item.gift && item.status !== 'owned') html += '<section class="pq-card pq-center pq-gift-note"><p>瑶光鹿是' + deerGiftLabel + '，已经和你结缘。这一章是入门故事：不用缴、不用召唤，' + (item.awarded ? '走一遍重温它的来历。' : '第一次走完照样给修为。') + '</p>' + (typeof options.openPets === 'function' ? btn('go-pets', '去看看它', { data: { species: id }, cls: 'pq-btn-line' }) : '') + '</section>';
      else if (item.owned && item.status !== 'owned') html += '<section class="pq-card pq-center"><p>' + (trial() ? '它已经与你结缘了。试玩身份可以再闯这一章，不影响已经结缘的灵宠。' : num((ext().chest || {}).round) >= 2 ? '它已经与你结缘了。第二轮宝箱要四章都再完成一遍，这一章也在其中。' : '它已经与你结缘了。四章宝箱要集齐四道印记，这一章也在其中。') + '</p>' + (typeof options.openPets === 'function' && !(local.summoned && local.summoned.speciesId === id) ? btn('go-pets', '去看看它', { data: { species: id }, cls: 'pq-btn-line' }) : '') + '</section>';
      if (item.status === 'owned' && local.summoned && local.summoned.speciesId === id) {
        /* 刚召唤来：上面那张“来了”的卡片已经有“去看看它” */
      } else if (item.status === 'owned') {
        html += '<section class="pq-card pq-center"><p>' + (item.gift ? '《' + E(item.title) + '》已经走完，瑶光鹿一直在你身边。' : '它已经与你结缘了。') + '</p>' + (typeof options.openPets === 'function' ? btn('go-pets', '去看看它', { data: { species: id }, cls: 'pq-btn-gold' }) : '') + '</section>';
      } else if (item.status === 'closed') {
        html += '<section class="pq-card pq-center"><p>这一章不再开放：宝箱最多开两轮，后四只每人最多拥有两只。</p></section>';
      } else if (!q || q.status !== 'running') {
        if (item.status === 'summonable') html += renderSummon(item);
        else if (item.status === 'cleared') html += '<section class="pq-card pq-center"><p>' + icon('check') + '已留下印记，集齐四章开宝箱。</p>' + btn('nav', icon('chest') + '<span>去看宝箱</span>', { data: { view: 'chest' }, cls: 'pq-btn-dark' }) + '</section>';
        else html += renderEntry(item);
      }
      if (q && q.status === 'running') html += elsewhereNote(item) + renderLineup(item) + renderStages(item);
      return html;
    }
    // 灵宠跟人走、两门课共用：这一章在另一门课开启的，题目和阵图都按那门课来，从这里也能接着闯（阶段 373）。缺的卡在那门课的卡册、坊市里，这里的按钮收起来
    function elsewhereNote(item) {
      const q = item.quest;
      if (!q.elsewhere) return '';
      const name = q.courseName ? '《' + E(q.courseName) + '》' : '另一门课';
      return '<p class="pq-trial pq-elsewhere">' + chip('跨课', 'pq-chip-run') + '<span>这一章是从' + name + '开启的：题目和阵图都按那门课的道藏来，在这里也能接着闯。' +
        (!trial() && q.lineup.some(c => !c.ready) ? '还没备齐的卡，要从' + name + '的课堂进灵田，到那边的卡册和坊市里找。' : '') + '</span></p>';
    }
    function renderEntry(item) {
      if (!item.poolReady) return '<section class="pq-card pq-center"><p>这一章要用的道藏卡还不够，等老师讲到这一章再开放。</p></section>';
      if (item.status === 'locked') return '<section class="pq-card pq-center"><p>' + icon('lock') + '修为到' + E(item.realmName) + '才能挑战这一章。你现在是' + E(ext().realmName || '—') + '。</p></section>';
      const free = trial(), rows = feeRows(item.fee, item), short = free ? [] : rows.filter(r => r.have < r.need), spec = item.lineupSpec || {};
      const intro = item.gift && !rows.length;   // 冬日礼物以后的鹿：入门故事，什么都不用缴（阶段 380）
      return '<section class="pq-card"><h3>开启这一章</h3>' + (intro ? '<p class="pq-note">入门故事：不用缴灵石、草药和丹药，走完也不用召唤。某一关没过可以再试。</p>' :
        '<p class="pq-note">' + (free ? '同学开启这一章要缴下面这些；试玩身份不扣，直接开启：' : '要缴的东西（缴了不退；某一关没过可以再试，不再收费）：') + '</p>' + feeTable(rows, free, laterWhen(item))) +
        '<p class="pq-note">阵图：随机给 ' + num(spec.high) + ' 张玄品以上、' + num(spec.low) + ' 张凡品灵品的道藏卡，斗法前要收藏到手，' + (spec.needHighName === spec.needLowName ? '都参悟到“' + E(spec.needHighName) + '”' : '玄品以上的参悟到“' + E(spec.needHighName) + '”、凡品灵品的参悟到“' + E(spec.needLowName) + '”') + '。' + (spec.requireSSR ? '其中至少一张地品以上。' : '') + '每位同学抽到的卡不一样，缺的卡可以去坊市的“道藏”里求购，或买同学挂出来的。' + (free ? '试玩身份的阵图自动备齐。' : '') + '</p>' +
        '<div class="pq-actions">' + btn('start-quest', '开启这一章', { data: { species: item.speciesId }, cls: 'pq-btn-gold pq-btn-wide', disabled: short.length > 0 }) + '</div>' +
        (short.length ? '<p class="pq-warn">还差：' + short.map(r => E(r.label) + ' ' + fmt(r.need - r.have)).join('，') + '。</p>' : '') + '</section>';
    }
    function renderSummon(item) {
      // 阶段 402：悟玉之外，活动期间开的章把灵石留到这时缴；划价和“还差多少”照开章那张表的样子
      const c = summonOf(item), w = wallet(), free = trial(), rows = [], noAccount = !free && num(c.jade) > 0 && !w.focusAccount;
      if (num(c.full.stones)) rows.push({ label: '灵石', kind: 'stone', need: num(c.stones), full: num(c.full.stones), have: num(w.stones) });
      if (num(c.full.jade)) rows.push({ label: '悟玉', kind: 'jade', need: num(c.jade), full: num(c.full.jade), have: jade() });
      const lack = free ? [] : rows.filter(r => r.have < r.need), cost = costText(c);
      return '<section class="pq-card pq-center pq-summon"><h3>四关都过了</h3><p>' + E((storyOf(item.speciesId) || {}).finale || '') + '</p>' +
        (free ? '<p class="pq-note">同学召唤要缴下面这些；试玩身份不扣：</p>' : '') + (rows.length ? feeTable(rows, free, '', '召唤要缴') : '') +
        (c.stonesPaid && !item.gift ? '<p class="pq-note">这一章的灵石开章时已经缴过，召唤只要悟玉。</p>' : '') +
        btn('summon', free ? '召唤（试玩不扣）' : '召唤' + (cost ? '（' + cost + '）' : ''), { data: { species: item.speciesId }, cls: 'pq-btn-gold pq-btn-wide', disabled: lack.length > 0 || noAccount }) +
        (noAccount ? '<p class="pq-warn">还没有悟玉账簿：先到静修里坐一坐。</p>' + (typeof options.openFocus === 'function' ? btn('go-focus', icon('leaf') + '<span>去静修</span>', { cls: 'pq-btn-line' }) : '')
          : lack.length ? '<p class="pq-warn">还差：' + lack.map(r => E(r.label) + ' ' + fmt(r.need - r.have)).join('，') + '。</p>' : '') + '</section>';
    }
    // 故事里它已经长大，结缘后从幼年养起：接一句交代
    function youngAgain() { const line = global.SpiritPetStories && global.SpiritPetStories.youngAgain; return line ? '<p class="pq-story-text pq-soft">' + E(line) + '</p>' : ''; }
    function renderSummoned(id) {
      const s = storyOf(id) || {};
      return '<section class="pq-card pq-center pq-summoned" aria-live="polite">' + portrait(id, 'pq-portrait-xl pq-pop') + '<h3>' + E(nameOf(id)) + ' 来了</h3><p class="pq-story-text">' + E(s.summonLine || '') + '</p>' + youngAgain() + paidLine(local.summoned.paid) +
        '<div class="pq-actions">' + (typeof options.openPets === 'function' ? btn('go-pets', '去看看它', { data: { species: id }, cls: 'pq-btn-gold' }) : '') + btn('dismiss-summon', '好', { cls: 'pq-btn-line' }) + '</div></section>';
    }
    /** 刚召唤、刚开箱：写清这次真收了多少（云函数结果里的 pet） */
    function paidLine(pet) { const t = pet ? costText({ stones: -num(pet.stones), jade: -num(pet.jade) }) : ''; return t ? '<p class="pq-note">这次缴了' + t + '。</p>' : ''; }
    function duelStarted(q) { return q.stages.some(s => s.type === 'duel' && (s.status === 'active' || s.status === 'done')); }
    // 道藏卡的卡面（2026-12-02 用户：“闯关中用到的卡牌跟正常的卡牌一样显示”）：结构照卡册里的写（cards-ui.js 的 cardFace），
    // 样式就是 cards.css 的 .cards-host .dz-card，所以外面包一层 .cards-host.pq-cardhost（定位等几项在 pet-quest.css 里改回普通块）
    const CARD_SEALS = { commodity: '万物', scales: '衡值', loom: '经纬', coin: '金衡', market: '通商', gate: '山门', furnace: '炼化', cycle: '周行', wheel: '流转', distribution: '分流', land: '厚土', book: '观照', crystal: '凝华', bridge: '通达' };
    const CARD_STARS = ['✦', '✦✦', '✦✦✦', '✦✦✦✦', '✦✦✦✦✦'];
    function cardFace(cardId, o) {
      o = o || {};
      const cards = global.SpiritCards, card = cards && cards.getCard ? cards.getCard(cardId) : null;
      if (!card) return '<span class="pq-nocard">《' + E(o.title || cardId) + '》</span>';
      const grade = (cards.getRarity && cards.getRarity(card.rarity)) || { name: card.rarity, rank: 0 };
      const course = cards.getCourse ? cards.getCourse(card.courseId) : null, chapter = course && (course.chapters || []).find(ch => ch.id === card.chapterId);
      const volume = chapter && chapter.number === 0 ? '导论' : '卷' + E(chapter ? chapter.number : String(card.chapterId || '').replace('ch', ''));
      const art = typeof global.spiritCardArt === 'function' ? global.spiritCardArt(card) : '';
      const serial = String(card.id || '').replace(/^([a-z]+)_/, (m, prefix) => prefix.toUpperCase() + ' · ');
      const open = o.act ? '<button type="button" data-pq-act="' + E(o.act) + '" data-card="' + E(card.id) + '" data-pq-key="' + E(o.act + ':' + card.id) + '"' + (o.disabled ? ' disabled' : '') : '<div';
      return open + ' class="dz-card ' + (o.owned === false ? 'is-unowned is-undiscovered' : 'is-owned is-discovered') + (o.cls ? ' ' + o.cls : '') + '" data-rarity="' + E(card.rarity) + '" ' + (o.act ? '' : 'role="img" ') + 'aria-label="' + E(card.title + '，' + grade.name + ' ' + card.rarity + (o.label ? '，' + o.label : '')) + '">' +
        '<span class="dz-card-inner"><span class="dz-card-corner dz-corner-one" aria-hidden="true"></span><span class="dz-card-corner dz-corner-two" aria-hidden="true"></span>' +
        '<span class="dz-card-top"><span>' + volume + '<small>' + E(card.subtitle || '万象道藏') + '</small></span><span class="dz-grade-badge" data-rarity="' + E(card.rarity) + '"><b class="dz-grade-code">' + E(card.rarity) + '</b><em>' + E(grade.name) + '</em></span></span>' +
        '<span class="dz-card-picture">' + art + '<i class="dz-card-seal">' + E(CARD_SEALS[card.art && card.art.motif] || '藏真') + '</i></span>' +
        '<span class="dz-card-title"><span class="dz-title-text">' + E(card.title) + '</span></span><span class="dz-card-definition">' + E(String(card.definition || '').replace(/\s+/g, ' ').trim()) + '</span>' +
        '<span class="dz-card-foot"><span>' + E(serial) + '</span><b><i>' + CARD_STARS[Math.min(4, grade.rank || 0)] + '</i><span>典藏</span></b></span></span>' + (o.act ? '</button>' : '</div>');
    }
    function renderLineup(item) {
      const q = item.quest, costs = q.rerollCosts || [], left = Math.max(0, costs.length - num(q.rerolls)), cost = left > 0 ? num(costs[q.rerolls]) : 0, locked = duelStarted(q);
      const ready = q.lineup.filter(c => c.ready).length;
      const canReroll = left > 0 && !locked && (trial() || num(wallet().stones) >= cost);
      const rerollNote = locked ? '斗法已经开始，阵图不能再换。' : left <= 0 ? '这一轮已经换满了。' : trial() ? '换一张：试玩身份不扣灵石，还能换 ' + left + ' 次。' : '换一张：这次 ' + fmt(cost) + ' 灵石，还能换 ' + left + ' 次。' + (num(wallet().stones) < cost ? '（灵石差 ' + fmt(cost - num(wallet().stones)) + '）' : '');
      return '<section class="pq-card pq-deck-sec"><div class="pq-card-head"><h3>阵图</h3>' + chip('备齐 ' + ready + '/' + q.lineup.length, ready === q.lineup.length ? 'pq-chip-go' : 'pq-chip-wait') + '</div>' +
        '<p class="pq-note">斗法要用这几张道藏卡：收藏到手、参悟到要求的阶段才算备齐，卡不会被用掉。' + (trial() ? '试玩身份的阵图自动备齐。' : '') + E(rerollNote) + '</p><ul class="pq-deck cards-host pq-cardhost">' + q.lineup.map(c =>
          '<li class="pq-slot ' + (c.ready ? 'is-ready' : c.owned ? 'is-study' : 'is-missing') + '">' + cardFace(c.cardId, { owned: c.owned, title: c.title, label: c.ready ? '已备齐' : c.owned ? '要参悟到' + c.needName : '还没收藏' }) +
          '<p class="pq-slot-state">' + (c.ready ? '<span class="pq-ok">' + icon('check') + '已备齐</span>' : c.owned ? '<b>要参悟到“' + E(c.needName) + '”</b><small>现在：' + E(c.stageName) + '</small>' : '<b class="pq-bad">还没收藏</b><small>要参悟到“' + E(c.needName) + '”</small>') + '</p>' +
          '<div class="pq-slot-actions">' + (!c.ready && !q.elsewhere && typeof options.openCards === 'function' ? btn('go-cards', icon('book') + '<span>' + (c.owned ? '去参悟' : '去卡册') + '</span>', { data: { card: c.cardId }, cls: 'pq-btn-small pq-btn-line' }) : '') +
          (!c.owned && !q.elsewhere && typeof options.openCardMarket === 'function' ? btn('go-market', icon('market') + '<span>去坊市</span>', { data: { card: c.cardId }, cls: 'pq-btn-small pq-btn-line' }) : '') +
          (!locked && left > 0 ? btn('reroll', '换一张', { data: { species: item.speciesId, slot: c.slot }, cls: 'pq-btn-small pq-btn-quiet', disabled: !canReroll }) : '') + '</div></li>').join('') + '</ul>' + packRow(item) + '</section>';
    }
    // 阵图里还有没收藏的卡：也可以就地买包道藏碰碰运气（和灵宠小铺里的是同一样、每天的次数合在一起算；阶段 373）
    function packRow(item) {
      const pack = ext() && ext().care && ext().care.pack, q = item.quest;
      if (!pack || !num(pack.daily) || q.elsewhere || trial() || q.lineup.every(c => c.owned) || typeof engine.buyCardPack !== 'function' || typeof options.showPack !== 'function') return '';
      const left = num(pack.left), lack = num(pack.stones) - num(wallet().stones);
      return '<div class="pq-packrow"><p class="pq-note">缺的卡也可以买包道藏碰碰运气：每包 3 张，随机开出，收进卡册' + (left ? '，今天还能买 ' + left + ' 包' : '') + '。</p>' +
        btn('buy-pack', icon('book') + '<span>' + (!pack.ready ? '本期卡牌暂未启用' : !left ? '今天的 ' + num(pack.daily) + ' 包买完了' : lack > 0 ? '灵石还差 ' + fmt(lack) : '买一包 · ' + fmt(num(pack.stones)) + ' 灵石') + '</span>',
          { data: { species: item.speciesId }, cls: 'pq-btn-line', disabled: !pack.ready || !left || lack > 0 }) + '</div>';
    }
    // 守关者的朱印（两个字，如“白鹤”）
    function sealMark(text, cls) { return '<span class="pq-seal' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + E(String(text || '论道').slice(0, 2)) + '</span>'; }
    // 四关排成一条路线（2026-12-02 用户：“闯关设置要有设计感”）：四个驿站连成一条山路，过了的盖金印，正在走的那一站亮起来，没到的锁着
    function renderStages(item) {
      const q = item.quest, id = item.speciesId, allReady = q.lineup.every(c => c.ready);
      return '<section class="pq-card pq-trail-sec"><div class="pq-card-head"><h3>四关</h3><span class="pq-mini">“问心”读故事答题 · “论道”出道藏卡答题</span></div><ol class="pq-trail">' + q.stages.map((s, i) => {
        const script = stageScript(id, i) || {}, duel = s.type === 'duel', duelBlocked = duel && s.status === 'open' && !allReady;
        let action = '';
        if (s.status === 'active') action = btn('stage', '继续', { data: { species: id, stage: i }, cls: 'pq-btn-gold' });
        else if (s.status === 'open') action = s.triesLeft > 0 ? btn('stage', duel ? '入阵' : '启卷', { data: { species: id, stage: i }, cls: 'pq-btn-gold', disabled: duelBlocked }) : '<span class="pq-mini">今天的次数用完了</span>';
        const medal = s.status === 'done' ? icon('check') : duel ? sealMark(script.seal) : s.status === 'locked' ? icon('lock') : icon('book');
        const state = s.status === 'done' ? '已通过' : s.status === 'locked' ? '走到这里再开' : (s.status === 'active' ? '进行中 · ' : '') + triesText(s.triesLeft) + (duelBlocked ? ' · 阵图备齐才能入阵' : '');
        return '<li class="pq-wp pq-wp-' + E(s.status) + (duel ? ' is-duel' : ' is-story') + '"><span class="pq-wp-medal" aria-hidden="true">' + medal + '</span>' +
          '<div class="pq-wp-text"><small>第' + '一二三四五六'.charAt(i) + '关 · ' + E(STAGE_KIND[s.type] || '') + '</small><b>' + E(s.title) + '</b>' + (duel && script.guardianName ? '<em>守关 · ' + E(script.guardianName) + '</em>' : '') +
          '<span class="pq-wp-state">' + E(state) + '</span></div>' + (action ? '<div class="pq-wp-go">' + action + '</div>' : '') + '</li>';
      }).join('') + '</ol></section>';
    }

    // ----- 故事关（问心） -----
    function storyKey(item, index) { return item.speciesId + ':' + index + ':' + (item.quest ? item.quest.runId : ''); }
    function deriveStory(stage) {
      const play = stage && stage.play;
      if (!play) return { phase: stage && stage.status === 'done' ? 'done' : 'pre', cursor: 0 };
      if (play.quiz) return { phase: 'quiz', cursor: play.node, quiz: copy(play.quiz), resumed: play.node > 0 };
      return { phase: 'node', cursor: play.node, resumed: play.node > 0 };
    }
    // 本地显示的进度要和后台对齐：后台停在题目节点（或读完）；本地只能在两道题之间的叙述里走，不越过下一道题
    function storyState(item, index) {
      const k = storyKey(item, index), stage = item.quest.stages[index];
      let st = local.story[k];
      if (!st) st = local.story[k] = deriveStory(stage);
      const play = stage.play;
      // 写操作进行中不对齐：后台的新快照会先于这一步自己的回调到达，这时对齐会把题目和反馈弄丢
      if (busy || st.phase === 'feedback' || st.phase === 'end') return st;
      if (!play) { if (st.phase !== 'pre' && st.phase !== 'done') Object.assign(st, deriveStory(stage)); else st.phase = stage.status === 'done' ? 'done' : 'pre'; return st; }
      if (st.phase === 'pre' || st.phase === 'done') return Object.assign(st, deriveStory(stage));
      if (st.phase === 'quiz' && !play.quiz) return Object.assign(st, deriveStory(stage));
      if (play.quiz && play.node < st.cursor) return Object.assign(st, deriveStory(stage));
      if (st.cursor < play.node) st.cursor = play.node;
      return st;
    }
    function scoreMeter(play) {
      if (!play) return '';
      const max = Math.max(1, num(play.max)), w = Math.min(100, num(play.score) / max * 100), need = Math.min(100, num(play.need) / max * 100);
      return '<div class="pq-meter" role="img" aria-label="灵契值 ' + num(play.score) + '/' + num(play.max) + '，过关要 ' + num(play.need) + '"><span class="pq-meter-label">灵契值 <b>' + num(play.score) + '</b>/' + num(play.max) + '</span>' +
        '<span class="pq-meter-bar"><span style="width:' + w + '%"></span><i style="left:' + need + '%"></i></span><small>过关 ' + num(play.need) + '</small></div>';
    }
    function quizBlock(quiz, fb, act) {
      const opts = (quiz.options || []).map((o, i) => {
        let cls = '', mark = '';
        if (fb) { if (o.id === fb.correctOptionId) { cls = ' is-right'; mark = '<span class="pq-opt-mark">' + icon('check') + '正确答案</span>'; } else if (o.id === fb.selectedOptionId) { cls = ' is-wrong'; mark = '<span class="pq-opt-mark">你的选择</span>'; } }
        const label = '<span class="pq-opt-no">' + String.fromCharCode(65 + i) + '</span><span class="pq-opt-text">' + E(o.text) + '</span>' + mark;
        return '<li>' + (fb ? '<div class="pq-opt' + cls + '">' + label + '</div>' : btn(act, label, { data: { opt: o.id }, cls: 'pq-opt' })) + '</li>';
      }).join('');
      return '<div class="pq-quiz"><p class="pq-quiz-src">出自《' + E(quiz.cardTitle) + '》' + (quiz.second ? '<span class="pq-half">再试一题，这题只算一半</span>' : '') + '</p>' +
        '<p class="pq-quiz-q" data-pq-focus tabindex="-1">' + E(quiz.prompt) + '</p><ol class="pq-opts">' + opts + '</ol>' +
        (fb ? '<div class="pq-verdict ' + (fb.correct ? 'is-right' : 'is-wrong') + '"><b>' + (fb.correct ? '答对了' : '没答对') + '</b>' + (fb.explanation ? '<p>' + E(fb.explanation) + '</p>' : '') + '</div>' : '') + '</div>';
    }
    function renderStory(item, index) {
      const id = item.speciesId, stage = item.quest.stages[index], script = stageScript(id, index) || { nodes: [] }, nodes = script.nodes || [], st = storyState(item, index), play = stage.play;
      const art = useScene(id, index, 'story', '');
      if (art && stageUI) return stageUI.story({ item, index, stage, script, nodes, st, play, review: local.review, trial: trial(), triesText, passPct: num((ext().questRules || {}).storyPassPct || 60),
        intro: maskText(id, item.intro), cleared: r => clearedBlock(item, r, storyOf(id) || {}) });   // 阶段 381：对话式舞台
      // 有场景：标题、灵契值、读到哪放进场景上方的小底板（.pq-hud），正文放进下面的底板（.pq-panel）；没有场景照原来的排
      const layout = (dots, content) => {
        const head = '<div class="pq-scene' + (art ? ' has-art' : '') + '">' + (art ? '' : portrait(id, 'pq-portrait-md')) + '<div class="pq-scene-title"><small>第' + (index + 1) + '关 · 问心</small><h2>' + E(stage.title) + '</h2></div>' + scoreMeter(play || (st.end ? { score: st.end.score, max: st.end.max, need: st.end.need } : null));
        return art ? '<div class="pq-hud">' + head + dots + '</div></div><div class="pq-panel">' + content + '</div>' : head + '</div>' + dots + content;
      };
      let body = '';
      if (st.phase === 'pre' || st.phase === 'done') {
        if (stage.status === 'done') body = '<div class="pq-page-card"><p class="pq-story-text" data-pq-focus tabindex="-1">这一关已经过了。</p>' + (script.outro ? '<p class="pq-story-text pq-soft">' + E(script.outro) + '</p>' : '') + '<div class="pq-actions">' + btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-gold' }) + '</div></div>';
        else body = '<div class="pq-page-card"><p class="pq-story-text" data-pq-focus tabindex="-1">' + E(index === 0 ? maskText(id, item.intro) : '翻开新的一页。') + '</p><p class="pq-note">' + (trial() ? '试玩身份不限次数。' : '开始后算今天的一次（今天还能试 ' + num(stage.triesLeft) + ' 次）。') + '读到题目时答一答：第一次答对得 2 点灵契值，答错会换一题再答、答对得 1 点；灵契值到满分的 ' + num((ext().questRules || {}).storyPassPct || 60) + '% 就过关。</p>' +
          '<div class="pq-actions">' + (stage.triesLeft > 0 ? btn('begin', '开始', { data: { species: id, stage: index }, cls: 'pq-btn-gold pq-btn-wide' }) : '<p class="pq-warn">这一关今天的次数用完了，明天早上 6 点以后再来。</p>') + '</div></div>';
        return layout('', body);
      }
      if (st.phase === 'end') return layout('', renderStoryEnd(item, index, st, script));
      // 前文随时可回看（断线重进时前面的叙述直接略过，靠这里补看）
      const reviewBtn = st.cursor > 0 ? btn('review', local.review ? '收起前文' : '回看前文', { cls: 'pq-btn-small pq-btn-quiet' }) : '';
      const reviewText = st.cursor > 0 && local.review ? '<div class="pq-review-text">' + nodes.slice(0, st.cursor).map(n => n.kind === 'quiz' ? '<p class="pq-soft">' + E(n.lead) + '</p>' : '<p>' + E(n.text) + '</p>').join('') + '</div>' : '';
      const node = nodes[st.cursor];
      if (st.phase === 'quiz' && st.quiz) {
        body = '<div class="pq-page-card">' + (node && node.kind === 'quiz' ? '<p class="pq-story-text pq-soft">' + E(node.lead) + '</p>' : '') + quizBlock(st.quiz, null, 'story-answer') + '</div>';
      } else if (st.phase === 'feedback') {
        const fb = st.fb, more = !fb.correct && !st.quiz.second;
        body = '<div class="pq-page-card">' + quizBlock(st.quiz, fb, '') + (node && node.kind === 'quiz' ? '<p class="pq-story-text pq-react">' + E(fb.correct ? node.right : node.wrong) + '</p>' : '') +
          '<div class="pq-actions">' + (more ? btn('story-second', '再试一题', { cls: 'pq-btn-gold pq-btn-wide' }) : btn('story-next', '继续', { cls: 'pq-btn-gold pq-btn-wide' })) + '</div></div>';
      } else if (!node) {
        body = '<div class="pq-page-card"><p class="pq-story-text" data-pq-focus tabindex="-1">这一段读完了，看看灵契值够不够。</p><div class="pq-actions">' + btn('story-finish', '看结果', { cls: 'pq-btn-gold pq-btn-wide' }) + '</div></div>';
      } else if (node.kind === 'choice') {
        if (st.phase === 'reply') body = '<div class="pq-page-card"><p class="pq-story-text pq-soft">' + E(node.text) + '</p><p class="pq-chosen">你：' + E((node.options[st.choice] || {}).label) + '</p><p class="pq-story-text" data-pq-focus tabindex="-1">' + E((node.options[st.choice] || {}).reply) + '</p><div class="pq-actions">' + btn('story-next', '继续', { cls: 'pq-btn-gold pq-btn-wide' }) + '</div></div>';
        else body = '<div class="pq-page-card"><p class="pq-story-text" data-pq-focus tabindex="-1">' + E(node.text) + '</p><ol class="pq-choices">' + node.options.map((o, i) => '<li>' + btn('story-choice', E(o.label), { data: { i }, cls: 'pq-choice' }) + '</li>').join('') + '</ol></div>';
      } else if (node.kind === 'quiz') {
        body = '<div class="pq-page-card"><p class="pq-story-text" data-pq-focus tabindex="-1">' + E(node.lead) + '</p><div class="pq-actions">' + btn('story-fetch', '看题', { cls: 'pq-btn-gold pq-btn-wide' }) + '</div></div>';
      } else {
        body = '<div class="pq-page-card"><p class="pq-story-text" data-pq-focus tabindex="-1">' + E(node.text) + '</p><div class="pq-actions">' + btn('story-next', '继续', { cls: 'pq-btn-gold pq-btn-wide' }) + '</div></div>';
      }
      const dots = '<p class="pq-progress" aria-label="读到第 ' + Math.min(nodes.length, st.cursor + 1) + ' 段，共 ' + nodes.length + ' 段">' + nodes.map((n, i) => '<span class="' + (i < st.cursor ? 'is-done' : i === st.cursor ? 'is-now' : '') + (n.kind === 'quiz' ? ' is-quiz' : '') + '"></span>').join('') + '</p>';
      // 有场景时“回看前文”放进上面的小底板、和进度点一行，不占正文的地方
      return art ? layout('<div class="pq-hud-row">' + dots + reviewBtn + '</div>', reviewText + body) : layout(dots, (reviewBtn ? '<div class="pq-review">' + reviewBtn + reviewText + '</div>' : '') + body);
    }
    function renderStoryEnd(item, index, st, script) {
      const r = st.end, id = item.speciesId, stage = item.quest ? item.quest.stages[index] : null, s = storyOf(id) || {};
      if (r.passed) {
        return '<div class="pq-page-card pq-pass"><p class="pq-badge-big">过关</p><p class="pq-story-text" data-pq-focus tabindex="-1">' + E(script.outro || '') + '</p>' + clearedBlock(item, r, s) +
          '<div class="pq-actions">' + btn('nav', r.cleared ? '回到本章' : '回到本章，看下一关', { data: { view: 'quest', species: id }, cls: 'pq-btn-gold pq-btn-wide' }) + '</div></div>';
      }
      const left = stage ? num(stage.triesLeft) : 0;
      return '<div class="pq-page-card pq-fail"><p class="pq-story-text" data-pq-focus tabindex="-1">灵契值 ' + num(r.score) + '/' + num(r.max) + '，过关要 ' + num(r.need) + '，还差一点。再读一遍题目会换。</p>' +
        '<div class="pq-actions">' + (left > 0 ? btn('begin', '再读一遍（' + triesText(left) + '）', { data: { species: id, stage: index }, cls: 'pq-btn-gold pq-btn-wide' }) : '<p class="pq-warn">这一关今天的次数用完了，明天早上 6 点以后再来。</p>') +
        btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-line' }) + '</div></div>';
    }
    function clearedBlock(item, r, s) {
      if (!r.cleared) return '';
      return '<div class="pq-cleared"><h3>' + icon('spark') + '《' + E(item.title) + '》完成</h3><p class="pq-story-text">' + E(s.finale || '') + '</p>' +
        (r.award && r.award.message ? '<p class="pq-note">' + E(r.award.message) + '</p>' : '') +
        (item.chest ? '<p class="pq-note">已留下印记，集齐四章开宝箱。</p>' : item.gift ? '<p class="pq-note">瑶光鹿是' + ((Date.now() >= 1801411200000) ? '免费入门体验宠' : '冬日礼物') + '，已经和你结缘，不用召唤。</p>' : '<p class="pq-note">回到本章就能召唤它' + (costText(summonOf(item)) ? '（' + costText(summonOf(item)) + '）' : '') + '。</p>') + '</div>';
    }

    // ----- 斗法关（论道） -----
    function duelKey(item, index) { return 'd:' + storyKey(item, index); }
    function duelState(item, index) {
      const k = duelKey(item, index), stage = item.quest.stages[index], play = stage.play;
      let st = local.duel[k];
      if (!st) st = local.duel[k] = { phase: 'pre', taunt: '' };
      if (busy || st.phase === 'feedback' || st.phase === 'end') return st;
      if (!play) { st.phase = stage.status === 'done' ? 'done' : 'pre'; return st; }
      if (play.quiz) { if (st.phase !== 'quiz') { st.phase = 'quiz'; st.quiz = copy(play.quiz); } return st; }
      st.phase = 'hand'; st.quiz = null; return st;
    }
    function hearts(n, max) {
      let out = ''; for (let i = 0; i < max; i++) out += '<span class="pq-heart' + (i < n ? '' : ' is-lost') + '">' + FALLBACK.heart + '</span>';
      return '<span class="pq-hearts" role="img" aria-label="定力 ' + n + '/' + max + '">' + out + '</span>';
    }
    function renderDuel(item, index) {
      const id = item.speciesId, stage = item.quest.stages[index], script = stageScript(id, index) || {}, st = duelState(item, index);
      const play = (st.phase === 'feedback' || st.phase === 'end') && st.after ? st.after : stage.play;
      const guardian = '<div class="pq-guardian"><div class="pq-guardian-face" aria-hidden="true">' + sealMark(script.seal || (script.guardianName || '').slice(-2), 'pq-seal-lg') + '</div><div class="pq-guardian-info"><small>第' + (index + 1) + '关 · 论道 · ' + E(stage.title) + '</small><h2>' + E(script.guardianName || '守关灵兽') + '</h2>' +
        (play ? '<div class="pq-barrier" role="img" aria-label="灵障 ' + num(play.barrier) + '/' + num(play.barrierMax) + '"><span class="pq-barrier-bar"><span style="width:' + Math.max(0, Math.min(100, num(play.barrier) / Math.max(1, num(play.barrierMax)) * 100)) + '%"></span></span><b>灵障 ' + fmt(play.barrier) + '/' + fmt(play.barrierMax) + '</b></div>' : '') + '</div></div>' +
        (st.taunt && st.phase === 'hand' ? '<p class="pq-taunt">“' + E(st.taunt) + '”</p>' : '');
      const art = useScene(id, index, 'duel', script.guardianName || '');
      if (art && stageUI) return stageUI.duel({ item, index, stage, script, st, play, trial: trial(), triesText, cleared: f => clearedBlock(item, f, storyOf(id) || {}) });   // 阶段 381：守关者问、灵宠陪着
      const layout = (extra, content, plain) => '<div class="pq-hud"><div class="pq-arena' + (art ? ' has-art' : '') + '">' + guardian + extra + '</div></div>' + (plain ? '<div class="pq-panel">' + content + '</div>' : '<div class="pq-panel pq-duel-body pq-sheet">' + content + '</div>');
      const me = play ? '<div class="pq-me">' + (art ? '' : portrait(id, 'pq-portrait-sm')) + '<span>定力</span>' + hearts(num(play.hearts), num(play.heartsMax)) + (art ? '<small class="pq-me-form">' + E(formLabel(id, index).replace(/^第.关 · /, '')) + '</small>' : '') + '</div>' : '';
      let body = '';
      if (st.phase === 'pre' || st.phase === 'done') {
        const ready = item.quest.lineup.every(c => c.ready);
        if (stage.status === 'done') body = '<div class="pq-page-card"><p class="pq-story-text" data-pq-focus tabindex="-1">这一关已经过了。</p><div class="pq-actions">' + btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-gold' }) + '</div></div>';
        else body = '<div class="pq-page-card"><p class="pq-story-text" data-pq-focus tabindex="-1">' + E(script.intro || '') + '</p><p class="pq-note">规则：每回合出一张阵图里的卡，答对就削去灵障（道韵越高削得越多），答错掉一颗定力。灵障打空就过关；定力用完或卡都出完就没过。每张卡最多出两次。' + (trial() ? '试玩身份不限次数。' : '开始后算今天的一次（今天还能试 ' + num(stage.triesLeft) + ' 次）。') + '</p>' +
          '<div class="pq-actions">' + (!ready ? '<p class="pq-warn">阵图还没备齐，先回本章看看缺哪几张。</p>' + btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-line' }) : stage.triesLeft > 0 ? btn('begin', '开始斗法', { data: { species: id, stage: index }, cls: 'pq-btn-gold pq-btn-wide' }) : '<p class="pq-warn">这一关今天的次数用完了，明天早上 6 点以后再来。</p>') + '</div></div>';
        return layout('', body, true);
      }
      if (st.phase === 'hand') {
        body = (num(play.round) === 0 ? '<p class="pq-story-text pq-soft">' + E(script.intro || '') + '</p>' : '') + '<h3 class="pq-hand-title" data-pq-focus tabindex="-1">出一张卡</h3><ul class="pq-handcards cards-host pq-cardhost">' + play.hand.map(c => {
          const spent = num(c.left) <= 0;
          return '<li class="' + (spent ? 'is-spent' : '') + '">' + cardFace(c.cardId, { act: 'duel-play', disabled: spent, label: '道韵 ' + num(c.power) + '，' + (spent ? '已经出完' : '还能出 ' + num(c.left) + ' 次') }) +
            '<p class="pq-hand-meta"><b>道韵 ' + num(c.power) + '</b><small>' + (spent ? '已出完' : '还能出 ' + num(c.left) + ' 次') + '</small></p></li>';
        }).join('') + '</ul>';
      } else if (st.phase === 'quiz' && st.quiz) {
        body = '<div class="pq-table"><div class="pq-played cards-host pq-cardhost">' + cardFace(st.quiz.cardId, { title: st.quiz.cardTitle }) + '</div>' + quizBlock(st.quiz, null, 'duel-answer') + '</div>';
      } else if (st.phase === 'feedback') {
        const fb = st.fb;
        body = '<p class="pq-hit ' + (fb.correct ? 'is-right' : 'is-wrong') + '" data-pq-focus tabindex="-1">' + E(st.line) + (fb.correct ? '<b>灵障 −' + fmt(fb.damage) + '</b>' : '<b>定力 −1</b>') + '</p>' + quizBlock(st.quiz, fb, '') +
          '<div class="pq-actions">' + btn('duel-next', st.finished ? '看结果' : '下一回合', { cls: 'pq-btn-gold pq-btn-wide' }) + '</div>';
      } else if (st.phase === 'end') {
        const f = st.finished || {}, s = storyOf(id) || {};
        body = f.passed ? '<div class="pq-page-card pq-pass"><p class="pq-badge-big">过关</p><p class="pq-story-text" data-pq-focus tabindex="-1">' + E(script.win || '') + '</p>' + clearedBlock(item, f, s) + '<div class="pq-actions">' + btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-gold pq-btn-wide' }) + '</div></div>'
          : '<div class="pq-page-card pq-fail"><p class="pq-story-text" data-pq-focus tabindex="-1">' + E(script.lose || '灵力不继，改日再来。') + '</p><div class="pq-actions">' +
            (num(stage.triesLeft) > 0 && stage.status === 'open' ? btn('begin', '再来一次（' + triesText(stage.triesLeft) + '）', { data: { species: id, stage: index }, cls: 'pq-btn-gold pq-btn-wide' }) : '<p class="pq-warn">这一关今天的次数用完了，明天早上 6 点以后再来。</p>') +
            btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-line' }) + '</div></div>';
      }
      return layout(me, body, st.phase === 'end');
    }

    // ----- 宝箱 -----
    function oddsText(odds) {
      if (!odds || !odds.length) return '';
      const groups = {};
      odds.forEach(o => { const k = pct(o.pct); (groups[k] = groups[k] || []).push(o.speciesId); });
      return Object.keys(groups).map(k => groups[k].map(nameOf).join('、') + ' 各 ' + k).join('；').replace(/(^|；)([^；、]+) 各 /g, '$1$2 ');
    }
    // 2026-12-02 用户：“开宝箱的环节你再重新设计一下，跟开道藏卡牌同种风格”——选箱是米色的启封台（两圈金线、衬线双色标题、小字题签），开出是墨绿的揭晓台，翻出一张灵契卡（用道藏卡的卡面）
    // 宝箱（2026-12-02 夜 用户：“三匣再设计一下，参照万象道藏卡牌封包的那种设计，要立体、精致、豪华一些”“不是让你做成卡牌封包的样子，还是得宝箱，风格还是这种风格”）：
    // 用 Blender 按道藏密封包的材质（墨绿漆面、金箔包边、圆环徽记、朱红封蜡）建模渲染的宝箱图，放在 pet-chest/：
    //   chest-front／chest-side 是合着盖的正面、侧面；chest-body＋chest-lid 是同一机位的箱身和箱盖，开箱时把箱盖抬起来
    const CHEST_BASE = options.chestBase === undefined ? 'pet-chest/' : String(options.chestBase).replace(/([^/])$/, '$1/');
    const motes = '<i class="pq-chest-mote m1"></i><i class="pq-chest-mote m2"></i><i class="pq-chest-mote m3"></i><i class="pq-chest-mote m4"></i>';
    function casket(cls, view) {
      if (cls === 'is-opening') return '<span class="pq-chest is-opening" aria-hidden="true"><span class="pq-chest-glow"></span><img class="pq-chest-body" src="' + E(CHEST_BASE) + 'chest-body.webp" alt="" decoding="async">' +
        '<span class="pq-chest-beam"></span><img class="pq-chest-lid" src="' + E(CHEST_BASE) + 'chest-lid.webp" alt="" decoding="async">' + motes + '</span>';
      return '<span class="pq-chest' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><span class="pq-chest-plinth"></span><span class="pq-chest-glow"></span><img class="pq-chest-img" src="' + E(CHEST_BASE) + (view === 'side' ? 'chest-side' : 'chest-front') + '.webp" alt="" decoding="async">' + motes + '</span>';
    }
    // 灵契卡：道藏卡的卡面，画面换成灵宠（兔按天品的卡面，其余三只按地品）
    function petCard(id, cls) {
      const sp = species(id) || {}, item = itemOf(id) || {}, rare = id === 'rabbit' ? 'UR' : 'SSR', element = String(sp.element || '').replace(/[\s·]/g, '').slice(0, 2) || '灵契';
      return '<div class="dz-card is-owned is-discovered pq-petcard' + (cls ? ' ' + cls : '') + '" data-rarity="' + rare + '" role="img" aria-label="' + E(nameOf(id)) + '">' +
        '<span class="dz-card-inner"><span class="dz-card-corner dz-corner-one" aria-hidden="true"></span><span class="dz-card-corner dz-corner-two" aria-hidden="true"></span>' +
        '<span class="dz-card-top"><span>灵契<small>' + E(item.title || '') + '</small></span><span class="dz-grade-badge" data-rarity="' + rare + '"><b class="dz-grade-code">' + (id === 'rabbit' ? '隐' : '契') + '</b><em>' + (id === 'rabbit' ? '隐藏' : '灵宠') + '</em></span></span>' +
        '<span class="dz-card-picture pq-petcard-pic"><img src="' + E(portraitURL(id, 1)) + '" alt="" decoding="async"><i class="dz-card-seal">' + E(element) + '</i></span>' +
        '<span class="dz-card-title"><span class="dz-title-text">' + E(nameOf(id)) + '</span></span><span class="dz-card-definition">' + E(sp.tagline || sp.personality || '') + '</span>' +
        '<span class="dz-card-foot"><span>灵契 · 第' + num(item.tier) + '阶</span><b><i>' + (id === 'rabbit' ? '✦✦✦✦✦' : '✦✦✦✦') + '</i><span>结缘</span></b></span></span></div>';
    }
    const orbits = '<div class="pq-orbit pq-orbit-one" aria-hidden="true"></div><div class="pq-orbit pq-orbit-two" aria-hidden="true"></div>';
    /** 开箱要缴的灵石（阶段 402）：活动期间开的章，灵石留到开宝箱时一起收。四章各是什么情形，合计划价 */
    function chestCost(c) {
      const k = c.cost, owed = (k && k.owed) || [], paid = (k && k.paid) || [];
      if (!k || c.closed || (!owed.length && !deferring())) return '';
      const free = trial(), lack = free ? 0 : num(k.stones) - num(wallet().stones);
      return '<section class="pq-card pq-chest-cost"><div class="pq-card-head"><h3>开箱要缴</h3>' + promoTag() + '</div><ul class="pq-owed">' + (c.progress || []).map(p => { const item = itemOf(p.speciesId) || {}, id = p.speciesId;
        return '<li class="' + (owed.includes(id) ? 'is-owed' : '') + '"><span><b>' + E(nameOf(id)) + '</b><small>《' + E(item.title || '') + '》</small></span><span>' + (owed.includes(id) ? '<b>' + fmt((item.feeFull || {}).stones) + '</b><small>开章时没收</small>' : paid.includes(id) ? '<small>这一章的灵石开章时已经缴过</small>' : '<small>这一轮还没开章</small>') + '</span></li>'; }).join('') + '</ul>' +
        (owed.length ? '<p class="pq-price-row pq-owed-sum"><span>合计</span>' + price('stone', k.full, k.stones) + (free ? '<small>试玩身份不扣</small>' : '<small>你有 ' + fmt(wallet().stones) + '</small>') + '</p>' : '<p class="pq-owed-sum">现在还没有要缴的。活动期间开的章，灵石在开箱时一起缴。</p>') +
        (lack > 0 ? '<p class="pq-warn">灵石还差 ' + fmt(lack) + '。</p>' : '') + '<p class="pq-note">每一章的灵石只收一次；悟玉开章时已经缴过，开箱不再收。</p></section>';
    }
    function renderChest() {
      const c = ext().chest || {}, cg = ext().chestGift || {}, progress = c.progress || [], done = progress.filter(p => p.cleared).length, bonus = c.bonus || {};
      const hist = [].concat(cg.done ? [{ gift: true, pick: cg.pick, result: cg.result, at: cg.at }] : [], c.history || []);
      const poor = !trial() && c.eligible && num((c.cost || {}).stones) > num(wallet().stones);   // 集齐了、灵石不够：先不能开
      let html = chestGiftBanner();
      if (local.reveal) html += renderReveal(local.reveal);
      else {
        const marks = '<ul class="pq-marks">' + progress.map(p => { const item = itemOf(p.speciesId) || {}; return '<li class="' + (p.cleared ? 'is-done' : '') + '">' + portrait(p.speciesId, 'pq-portrait-sm') + '<span><b>' + E(nameOf(p.speciesId)) + '</b><small>' + (p.cleared ? '印记已得' : '《' + E(item.title || '') + '》未完成') + '</small></span></li>'; }).join('') + '</ul>';
        const caption = c.closed ? (trial() ? '四只都已经结缘了' : '两轮都开过了，这四只里你最多拥有 ' + num(c.maxOwned) + ' 只') : poor ? '四道印记已集齐；灵石还差 ' + fmt(num(c.cost.stones) - num(wallet().stones)) + '，攒够了再来开' : c.eligible ? '四道印记已集齐，选一只宝箱开启' : '集齐四道印记才能开箱，还差 ' + (4 - done) + ' 章';
        html += '<section class="pq-cine pq-cine-choose' + (c.eligible ? ' is-ready' : '') + (c.closed ? ' is-closed' : '') + '">' + orbits +
          '<header class="pq-cine-head"><span class="pq-eyebrow">四章宝箱 · ' + (c.closed ? '缘分已定' : '第' + '一二三四'.charAt(Math.max(0, num(c.round) - 1)) + '轮') + '</span><h2 data-pq-focus tabindex="-1"><b>三箱藏灵契</b><em>择一而启</em></h2></header>' +
          (c.closed ? '' : marks) + '<ul class="pq-chests">' + [0, 1, 2].map(i => '<li>' + (c.eligible ? btn('chest-pick', casket('', i === 1 ? 'front' : 'side') + '<span class="pq-chest-name">第' + '一二三'.charAt(i) + '箱</span>', { data: { i }, cls: 'pq-chest-btn', label: '开第' + (i + 1) + '只宝箱', disabled: poor })
            : '<span class="pq-chest-btn is-locked">' + casket('', i === 1 ? 'front' : 'side') + '<span class="pq-chest-name">第' + '一二三'.charAt(i) + '箱</span></span>') + '</li>').join('') + '</ul>' +
          '<div class="pq-cine-caption"><span>一箱定一缘</span><strong>' + E(caption) + '</strong>' + (c.eligible ? '<small>开出哪一只由后台按下面公示的概率决定</small>' : '') + '</div></section>';
      }
      html += local.reveal ? '' : chestCost(c);
      if (c.odds && c.odds.length) html += '<section class="pq-card"><h3>概率公示</h3><p class="pq-odds">' + E(oddsText(c.odds)) + '</p><ul class="pq-oddlist">' + c.odds.map(o => '<li><span>' + E(nameOf(o.speciesId)) + '</span><span class="pq-odd-bar"><span style="width:' + Math.min(100, num(o.pct)) + '%"></span></span><b>' + pct(o.pct) + '</b></li>').join('') + '</ul></section>';
      html += '<section class="pq-card"><h3>说明</h3><ul class="pq-rules">' + (trial() ? '<li>试玩身份：四章各完成过一次就能接着开，每开一次得一只还没有结缘的，开到四只都结缘，不用重闯。</li><li>同学的规则：四章宝箱最多开两轮；第二轮要把四章再完成一次。</li>' : '<li>四章宝箱最多开两轮' + (cg.done && cg.granted ? '；连同冬日礼赠免费开启的一次，这四只里最多拥有 ' + num(c.maxOwned) + ' 只。' : '，每人最多拥有其中两只。') + '</li><li>第二轮要把四章再完成一次；抽中过的不再出。</li>') +
        '<li>没抽中' + E(nameOf('rabbit')) + '时附带：小绿瓶 ×' + num(bonus.tonic) + '、坊市免手续费券 ×' + num(bonus.feeCoupon) + (bonus.doubleQi ? '、当天服丹修为翻倍' : '') + '。</li></ul></section>';
      if (hist.length) html += '<section class="pq-card"><h3>开箱记录</h3><ul class="pq-history">' + hist.map(h => '<li><span>' + (h.gift ? '冬日礼赠（免费）' : '第' + num(h.round) + '轮') + ' · 选第' + (num(h.pick) + 1) + '箱</span><b>' + E(nameOf(h.result)) + '</b><time>' + E(dateText(h.at)) + '</time></li>').join('') + '</ul></section>';
      return html;
    }
    function renderReveal(r) {
      const others = (r.boxes || []).map((sp, i) => ({ sp, i })).filter(x => x.i !== r.pick), b = r.bonus;
      return '<section class="pq-cine pq-cine-reveal" aria-live="polite">' + orbits +
        '<header class="pq-cine-head"><span class="pq-eyebrow">四章宝箱 · 第' + '一二三四'.charAt(Math.max(0, num(r.round) - 1)) + '轮 · 第' + '一二三'.charAt(num(r.pick)) + '箱</span><h2 data-pq-focus tabindex="-1"><b>灵契已成</b><em>' + E(nameOf(r.result)) + '</em></h2></header>' +
        '<div class="pq-reveal-stage"><div class="pq-reveal-casket">' + casket('is-opening') + '</div><div class="pq-reveal-card cards-host pq-cardhost">' + petCard(r.result, 'is-revealed') + '</div></div>' +
        '<div class="pq-cine-caption"><span>一箱定一缘</span><strong>' + E((storyOf(r.result) || {}).summonLine || '') + '</strong></div>' + youngAgain() +
        (b ? '<ul class="pq-bonus"><li>小绿瓶 ×' + num(b.tonic) + '</li><li>坊市免手续费券 ×' + num(b.feeCoupon) + '</li>' + (b.doubleQi ? '<li>今天服丹修为翻倍</li>' : '') + '</ul>' : '') +
        paidLine(r.pet) + '<p class="pq-note">另外两只宝箱里：' + others.map(x => '第' + '一二三'.charAt(x.i) + '箱是' + E(x.sp ? nameOf(x.sp) : '空的')).join('，') + '。</p>' +
        '<div class="pq-actions">' + (typeof options.openPets === 'function' ? btn('go-pets', '去看看它', { data: { species: r.result }, cls: 'pq-btn-gold' }) : '') + btn('dismiss-reveal', '收下', { cls: 'pq-btn-line' }) + '</div></section>';
    }

    // ----- 悟玉集市（2026-12-02 用户：“悟玉上架坊市也做一下”）：同学之间挂单卖悟玉，价格自己定 -----
    const mk = () => ext().jadeMarket || { enabled: false, listings: [], mine: [], recent: [] };
    function mkListHint() {
      const m = mk(), q = Math.floor(Number(local.mkList.qty)), p = Math.floor(Number(local.mkList.price));
      if (!(q >= 1 && q <= num(m.maxPerListing))) return { ok: false, text: '数量填 1—' + num(m.maxPerListing) + ' 之间的整数' };
      if (q > jade()) return { ok: false, text: '你只有 ' + fmt(jade()) + ' 枚悟玉' };
      if (!(p >= num(m.minPrice) && p <= num(m.maxPrice))) return { ok: false, text: '单价填 ' + fmt(m.minPrice) + '—' + fmt(m.maxPrice) + ' 之间的整数' };
      const gross = q * p, fee = Math.floor(gross * num(m.feePct) / 100);
      return { ok: true, text: '全部卖完能得 ' + fmt(gross - fee) + ' 灵石（' + fmt(gross) + ' 扣 ' + num(m.feePct) + '% 手续费 ' + fmt(fee) + '）' };
    }
    function renderMarket() {
      const m = mk(), w = wallet(), observer = !!snap.observer, mine = m.mine || [], others = (m.listings || []).filter(l => !l.mine), last = (m.recent || [])[0];
      const title = '<h2 class="pq-sr" data-pq-focus tabindex="-1">悟玉集市</h2>';
      if (!m.enabled && !mine.length) return title + '<section class="pq-card pq-center"><p>老师没有开放悟玉集市。</p></section>';
      const onSale = others.reduce((n, l) => n + num(l.remaining), 0);
      let html = title + '<section class="pq-card pq-rate"><p class="pq-rate-main"><span>悟玉集市</span>' + (last ? '<span>最近成交</span>' + stoneAmt(last.price) + '<span>／枚</span>' : '<span>还没有成交</span>') + '</p>' +
        '<p class="pq-note"><b>同学之间自己挂单、自己定价。</b>上架时悟玉先押在单子上；卖掉了灵石到账（扣 ' + num(m.feePct) + '% 手续费），没卖掉随时可以撤回。现在在售 ' + fmt(onSale) + ' 枚。</p>' +
        (m.recent && m.recent.length ? '<p class="pq-note">最近成交：' + m.recent.slice(0, 5).map(x => fmt(x.price) + ' 灵石 ×' + num(x.jade)).join('，') + '。</p>' : '') +
        (m.enabled ? '' : '<p class="pq-warn">老师已经关闭集市：不能再上架、买入，你挂着的单可以撤回。</p>') + '</section>';
      if (!w.focusAccount) return html + '<section class="pq-card pq-center"><p>悟玉账簿还没开通：先到静修里坐一坐，再来买卖。</p>' + (typeof options.openFocus === 'function' ? btn('go-focus', icon('leaf') + '<span>去静修</span>', { cls: 'pq-btn-gold' }) : '') + '</section>';
      html += '<section class="pq-card"><div class="pq-card-head"><h3>在售</h3><span class="pq-mini">你有 ' + fmt(w.stones) + ' 灵石、' + fmt(jade()) + ' 悟玉</span></div>' + (others.length ? '<ul class="pq-mk">' + others.map(l => {
        const q = Math.min(num(l.remaining), Math.max(1, Math.floor(Number(local.mkQty[l.id])) || 1));
        return '<li><span class="pq-mk-price">' + stoneAmt(l.price) + '<small>／枚</small></span><span class="pq-mk-info"><b>还剩 ' + num(l.remaining) + ' 枚</b><small>' + E(l.seller) + ' 挂的</small></span>' +
          '<span class="pq-mk-act"><input type="number" inputmode="numeric" min="1" max="' + num(l.remaining) + '" step="1" value="' + q + '" data-pq-input="mk-qty" data-listing="' + E(l.id) + '" data-pq-key="mk-qty:' + E(l.id) + '" aria-label="买几枚">' +
          btn('mk-buy', '买入', { data: { listing: l.id }, cls: 'pq-btn-gold pq-btn-small', disabled: observer || !m.enabled }) + '</span></li>';
      }).join('') + '</ul>' : '<p class="pq-note">现在没有同学在卖。可以自己挂一单，或者过一会儿再来看。</p>') + '</section>';
      html += '<section class="pq-card"><div class="pq-card-head"><h3>我挂的单</h3><span class="pq-mini">' + mine.length + '／' + num(m.maxOpen) + ' 单</span></div>' + (mine.length ? '<ul class="pq-mk">' + mine.map(l =>
        '<li><span class="pq-mk-price">' + stoneAmt(l.price) + '<small>／枚</small></span><span class="pq-mk-info"><b>还剩 ' + num(l.remaining) + '／' + num(l.quantity) + ' 枚</b><small>已卖出 ' + (num(l.quantity) - num(l.remaining)) + ' 枚</small></span>' +
        '<span class="pq-mk-act">' + btn('mk-cancel', '撤回', { data: { listing: l.id }, cls: 'pq-btn-line pq-btn-small', disabled: observer }) + '</span></li>').join('') + '</ul>' : '<p class="pq-note">你还没有挂单。</p>');
      if (m.enabled) {
        const hint = mkListHint();
        html += '<div class="pq-mk-form"><label><span>上架几枚</span><input type="number" inputmode="numeric" min="1" max="' + num(m.maxPerListing) + '" step="1" value="' + E(local.mkList.qty) + '" data-pq-input="mk-list-qty" data-pq-key="mk-list-qty"></label>' +
          '<label><span>每枚多少灵石</span><input type="number" inputmode="numeric" min="' + num(m.minPrice) + '" max="' + num(m.maxPrice) + '" step="10" value="' + E(local.mkList.price) + '" placeholder="' + (last ? num(last.price) : '自己定') + '" data-pq-input="mk-list-price" data-pq-key="mk-list-price"></label>' +
          btn('mk-list', '上架', { cls: 'pq-btn-gold', disabled: observer || !hint.ok || mine.length >= num(m.maxOpen) }) + '</div><p class="pq-note" data-pq-out="mk-hint">' + E(mine.length >= num(m.maxOpen) ? '最多同时挂 ' + num(m.maxOpen) + ' 单，先撤掉一单或等卖完。' : hint.text) + '</p>';
      }
      html += '</section>' + (observer ? '<p class="pq-warn">测试身份只看不买卖。</p>' : '');
      return html;
    }
    async function mkBuy(id) {
      const l = (mk().listings || []).find(x => x.id === id); if (!l) { render(); return; }
      const q = Math.min(num(l.remaining), Math.max(1, Math.floor(Number(local.mkQty[id])) || 1)), cost = q * num(l.price);
      if (cost > num(wallet().stones)) { toast('灵石不够：要 ' + fmt(cost) + '，你有 ' + fmt(wallet().stones) + '。'); return; }
      if (!(await ask('买入悟玉？', '<p>用 ' + stoneAmt(cost) + ' 买 ' + jadeAmt(q) + '（每枚 ' + fmt(l.price) + ' 灵石，' + E(l.seller) + ' 挂的）。</p><p>买了不退。</p>', '买入'))) return;
      run('正在买入…', () => engine.buyJade(id, q), () => { delete local.mkQty[id]; toast('买到 ' + q + ' 枚悟玉。'); }, true);
    }
    async function mkCancel(id) {
      const l = (mk().mine || []).find(x => x.id === id); if (!l) { render(); return; }
      if (!(await ask('撤回这一单？', '<p>还没卖掉的 ' + jadeAmt(l.remaining) + ' 退回你的账簿。</p>', '撤回'))) return;
      run('正在撤回…', () => engine.cancelJadeListing(id), () => toast('已撤回，悟玉退回来了。'), true);
    }
    async function mkList() {
      const hint = mkListHint(); if (!hint.ok) { render(); return; }
      const q = Math.floor(Number(local.mkList.qty)), p = Math.floor(Number(local.mkList.price));
      if (!(await ask('上架悟玉？', '<p>挂 ' + jadeAmt(q) + '，每枚 ' + stoneAmt(p) + '。</p><p>' + E(hint.text) + '。上架后这些悟玉先押在单子上，没卖掉可以撤回。</p>', '上架'))) return;
      run('正在上架…', () => engine.listJade(q, p), () => { local.mkList = { qty: 1, price: p }; toast('已上架。'); }, true);
    }

    // ----- 兑换 -----
    function exInfo(side) {
      const x = ext().exchange || {}, spread = num(x.spreadPct) / 100, rate = num(x.rate);
      const price = n => side === 'buy' ? Math.ceil(rate * (1 + spread) * n) : Math.floor(rate * (1 - spread) * n);
      const used = side === 'buy' ? num(x.bought) : num(x.sold), limit = side === 'buy' ? num(x.dailyBuy) : num(x.dailySell), room = Math.max(0, Math.min(1000, limit - used));
      let max = room;
      if (side === 'buy') { while (max > 0 && price(max) > num(wallet().stones)) max--; } else max = Math.min(room, jade());
      return { x, price, used, limit, room, max };
    }
    function clampQty(side) { const info = exInfo(side); let q = Math.floor(num(local.exQty[side])); if (!(q >= 1)) q = 1; if (info.max >= 1 && q > info.max) q = info.max; local.exQty[side] = q; return q; }
    function exSummary(side, qty) {
      const info = exInfo(side), ok = qty >= 1 && qty <= info.max;
      let why = '';
      if (info.room <= 0) why = '今天已经换满了，明天早上 6 点以后再来。';
      else if (side === 'buy' && info.max < 1) why = '灵石不够：换 1 悟玉要 ' + fmt(info.price(1)) + '，还差 ' + fmt(info.price(1) - num(wallet().stones)) + '。';
      else if (side === 'sell' && info.max < 1) why = '悟玉不够。';
      else if (qty > info.max) why = side === 'buy' ? '灵石最多够换 ' + info.max + ' 悟玉。' : '最多能换出 ' + info.max + ' 悟玉。';
      return { ok, why, text: side === 'buy' ? '要付 ' + fmt(info.price(qty)) + ' 灵石' : '能得 ' + fmt(info.price(qty)) + ' 灵石' };
    }
    function renderExchange() {
      const x0 = ext().exchange || {};
      // 老师把每人每天的兑换上限设成 0：不开放兑换
      if (num(x0.dailyBuy) <= 0 && num(x0.dailySell) <= 0) return '<h2 class="pq-sr" data-pq-focus tabindex="-1">灵石 ⇄ 悟玉</h2><section class="pq-card pq-center"><p>老师没有开放灵石和悟玉的兑换。</p><p class="pq-note">悟玉靠静修得：每满 5 分钟专注得 1，每天最多 ' + num((ext().focusRules || {}).dailyCap || 21) + '。</p>' + (typeof options.openFocus === 'function' ? btn('go-focus', icon('leaf') + '<span>去静修</span>', { cls: 'pq-btn-line' }) : '') + '</section>';
      // 单向（2026-12-02 夜）：老师没开“悟玉换灵石”时只有“用灵石换悟玉”这一边
      const oneWay = num(x0.dailySell) <= 0;
      if (oneWay && local.exSide !== 'buy') local.exSide = 'buy';
      const side = local.exSide, x = x0, info = exInfo(side), qty = clampQty(side), sum = exSummary(side, qty), m = x.market || null, w = wallet();
      let html = '<h2 class="pq-sr" data-pq-focus tabindex="-1">' + (oneWay ? '灵石换悟玉' : '灵石 ⇄ 悟玉') + '</h2><section class="pq-card pq-rate"><p class="pq-rate-main"><span>今天牌价</span>' + jadeAmt(1) + '<span>＝</span>' + stoneAmt(x.rate) + '</p>' +
        '<p class="pq-rate-sub"><span>换悟玉 ' + fmt(x.buyPrice) + ' 灵石／枚</span>' + (oneWay ? '' : '<span>换灵石 ' + fmt(x.sellPrice) + ' 灵石／枚</span>') + '</p>' +
        (oneWay ? '<p class="pq-note"><b>只能用灵石换悟玉，悟玉不能换回灵石。</b>牌价每天早上 6 点调一次：前一天大家换入的悟玉多就涨，少就慢慢回落，一天最多涨跌 ' + num(x.stepPct) + '%。换入价比牌价高 ' + num(x.spreadPct) + '%。</p>'
          : '<p class="pq-note">每天早上 6 点按昨天大家的买卖情况调一次：换悟玉的人多就涨，换灵石的人多就跌，一天最多涨跌 ' + num(x.stepPct) + '%。换悟玉比牌价贵 ' + num(x.spreadPct) + '%，换灵石比牌价低 ' + num(x.spreadPct) + '%，所以来回倒手会亏。</p>') +
        (m ? '<p class="pq-note">所有同学今天：换入悟玉 ' + fmt(m.bought) + (oneWay ? '' : '，换出悟玉 ' + fmt(m.sold)) + (m.previous ? '；上一天（' + E(m.previous.day) + '）牌价 ' + fmt(m.previous.rate) + '，换入 ' + fmt(m.previous.bought) + (oneWay ? '' : '、换出 ' + fmt(m.previous.sold)) : '') + '。</p>' : '') + '</section>';
      if (!w.focusAccount) {
        return html + '<section class="pq-card pq-center"><p>悟玉账簿还没开通：先到静修里坐一坐，再来兑换。</p>' + (typeof options.openFocus === 'function' ? btn('go-focus', icon('leaf') + '<span>去静修</span>', { cls: 'pq-btn-gold' }) : '') + '</section>';
      }
      const observer = !!snap.observer;
      html += '<section class="pq-card">' + (oneWay ? '<h3>用灵石换悟玉</h3>' : '<div class="pq-tabs" role="tablist" aria-label="兑换方向">' +
        ['buy', 'sell'].map(s => '<button type="button" role="tab" class="pq-tab' + (s === side ? ' is-on' : '') + '" aria-selected="' + (s === side) + '" data-pq-act="ex-tab" data-side="' + s + '" data-pq-key="ex-tab:' + s + '">' + (s === 'buy' ? '用灵石换悟玉' : '用悟玉换灵石') + '</button>').join('') + '</div>') +
        '<div class="pq-exform" role="tabpanel"><p class="pq-note">今天已' + (side === 'buy' ? '换入' : '换出') + ' ' + info.used + '/' + info.limit + ' 悟玉，还能' + (side === 'buy' ? '换入' : '换出') + ' ' + info.room + '。你有 ' + stoneAmt(w.stones) + ' ' + jadeAmt(jade()) + '</p>' +
        '<label class="pq-qty"><span>' + (side === 'buy' ? '换入' : '换出') + '悟玉</span><span class="pq-qty-row">' + btn('ex-minus', '−', { cls: 'pq-btn-icon', label: '少一个', disabled: qty <= 1 }) +
        '<input type="number" inputmode="numeric" min="1" max="' + Math.max(1, info.max) + '" step="1" value="' + qty + '" data-pq-input="qty" data-pq-key="ex-qty" aria-describedby="' + uid + '-exout">' +
        btn('ex-plus', '+', { cls: 'pq-btn-icon', label: '多一个', disabled: qty >= info.max }) + btn('ex-max', '最多', { cls: 'pq-btn-small pq-btn-quiet', disabled: info.max < 1 }) + '</span></label>' +
        '<p class="pq-exout" id="' + uid + '-exout" data-pq-out="sum">' + E(sum.text) + '</p><p class="pq-warn" data-pq-out="why"' + (sum.why ? '' : ' hidden') + '>' + E(sum.why) + '</p>' +
        (observer ? '<p class="pq-warn">测试身份只看不兑换：兑换会影响全服牌价。</p>' : '') +
        '<div class="pq-actions">' + btn('ex-submit', side === 'buy' ? '换悟玉' : '换灵石', { cls: 'pq-btn-gold pq-btn-wide', disabled: !sum.ok || observer }) + '</div></div></section>';
      if ((ext().jadeMarket || {}).enabled) html += '<section class="pq-card pq-center"><p class="pq-note">想把悟玉卖给同学，或者按同学挂的价买：</p>' + btn('nav', icon('market') + '<span>去悟玉集市</span>', { data: { view: 'market' }, cls: 'pq-btn-line' }) + '</section>';
      return html;
    }

    // ---------- 五、动作 ----------
    function go(next) {
      if (route.name === 'chest' && next.name !== 'chest') local.reveal = null;   // 离开宝箱页就算看过揭晓
      route = next; notice = null;
      if (next.name === 'stage') local.review = false;
      render();
    }
    /** 返回上一级（阶段 402）：上一级由页面层级定，不看是从哪儿来的——关卡 → 这一章 → 灵契阶梯 → 灵宠主页（宿主的 onUp）→ 灵田；宝箱、灵石换悟玉、悟玉集市 → 灵契阶梯。
     *  左上角的按钮、Esc、手机的系统返回键走的都是这里。正在闯的关不用提示：读到哪、打到哪云端都记着，回来点“继续”接着来 */
    function back() {
      if (confirmBox) closeConfirm(false);
      else if (route.name === 'stage') go({ name: 'quest', species: route.species });
      else if (route.name !== 'ladder') go({ name: 'ladder' });
      else if (typeof options.onUp === 'function') options.onUp();
      else close();
    }
    function home() { if (confirmBox) closeConfirm(false); if (typeof options.onHome === 'function') options.onHome(); else close(); }
    /** 在第几级：阶梯 1，每一章、宝箱、兑换、集市 2，关卡 3；开着确认框再加一级（系统返回键先关掉它） */
    const depth = () => (!opened ? 0 : (route.name === 'ladder' ? 1 : route.name === 'stage' ? 3 : 2) + (confirmBox ? 1 : 0));
    const moved = () => { if (typeof options.onMove === 'function') try { options.onMove(); } catch (e) { /* 宿主记返回键出错不影响本层 */ } };
    function feeBody(item) {
      const rows = feeRows(item.fee, item), line = r => '<li>' + E(r.label) + (r.later ? '：这段时间不收，' + laterWhen(item) + '再缴' : ' ' + (isCut(r) ? '<s class="pq-price-old">' + fmt(r.full) + '</s> <b class="pq-price-new">' + fmt(r.need) + '</b>' : fmt(r.need))) + '</li>';
      if (item.gift && !rows.length) return '<p>开启《' + E(item.title) + '》。这一章是入门故事，什么都不用缴。</p><p class="pq-note">某一关没过可以再试。</p>';
      if (trial()) return '<p>开启《' + E(item.title) + '》。试玩身份不扣，同学开启要缴：</p><ul class="pq-confirm-list">' + rows.map(line).join('') + '</ul><p class="pq-note">某一关没过可以再试，试玩身份不限次数。</p>';
      return '<p>开启《' + E(item.title) + '》要扣：</p><ul class="pq-confirm-list">' + rows.map(line).join('') + '</ul><p class="pq-note">扣了不退。某一关没过可以再试，不再收费。</p>';
    }
    async function startQuest(id) {
      const item = itemOf(id); if (!item) return;
      if (!(await ask('开启这一章？', feeBody(item), '开启', '再想想'))) return;
      const cost = agreed({ stones: num(item.fee.stones), jade: num(item.fee.jade) });
      run('正在记录…', () => engine.startQuest(id, cost), () => toast('《' + item.title + '》开启了，先看看阵图。'));
    }
    async function reroll(id, slot) {
      const item = itemOf(id), q = item && item.quest; if (!q) return;
      const card = q.lineup[slot], cost = num((q.rerollCosts || [])[q.rerolls]), left = (q.rerollCosts || []).length - num(q.rerolls) - 1;
      if (!(await ask('换掉这张？', '<p>换掉《' + E(card ? card.title : '') + '》，同一档里随机换一张。</p><p>' + (trial() ? '试玩身份不扣灵石（同学这次要花 ' + fmt(cost) + ' 灵石）' : '这次花 ' + stoneAmt(cost)) + '，换完还能换 ' + Math.max(0, left) + ' 次。</p>', '换一张'))) return;
      run('正在记录…', () => engine.rerollQuestCard(id, slot), () => { const now = itemOf(id), c = now && now.quest && now.quest.lineup[slot]; toast(c ? '换成了《' + c.title + '》' : '换好了'); }, true);
    }
    async function buyPack(id) {
      const pack = ext() && ext().care && ext().care.pack; if (!pack) return;
      if (!(await ask('买一包道藏？', '<p>花 ' + stoneAmt(num(pack.stones)) + '，当场启封 3 张。和每天免费的三卷一样随机，不一定有阵图里缺的那张。</p><p>今天还能买 ' + num(pack.left) + ' 包。</p>', '买一包'))) return;
      run('正在取一包道藏…', () => engine.buyCardPack(), r => { if (r.pack) options.showPack(r.pack, { quest: id }); }, true);
    }
    function openStage(id, index) {
      const stage = stageOf(id, index); if (!stage) return;
      if (stage.status === 'active') { go({ name: 'stage', species: id, stage: index }); return; }
      go({ name: 'stage', species: id, stage: index });
    }
    function begin(id, index) {
      const item = itemOf(id);
      run('正在记录…', () => engine.beginQuestStage(id, index), () => {
        const now = itemOf(id) || item; delete local.story[storyKey(now, index)]; delete local.duel[duelKey(now, index)];
        if (now.quest.stages[index].type === 'duel') local.duel[duelKey(now, index)] = { phase: 'hand', taunt: '' };
        if (route.name !== 'stage') route = { name: 'stage', species: id, stage: index };
      });
    }
    function curStory() { const item = itemOf(route.species); return item && item.quest ? { item, st: storyState(item, route.stage), stage: item.quest.stages[route.stage] } : null; }
    function storyFetch() {
      const c = curStory(); if (!c) return;
      const play = c.stage.play;
      // 后台已经出了这一题（比如上次回话没收到）：直接用，不再要一道
      if (play && play.quiz && play.node === c.st.cursor) { c.st.phase = 'quiz'; c.st.quiz = copy(play.quiz); render(); return; }
      run('正在取题…', () => engine.advanceQuestStory(route.species, route.stage), r => afterAdvance(r));
    }
    function afterAdvance(r) {
      const c = curStory(); if (!c) return;
      if (r.finished) { c.st.phase = 'end'; c.st.end = r; return; }
      const play = c.stage.play;
      if (play && play.quiz) { c.st.cursor = play.node; c.st.quiz = copy(play.quiz); c.st.phase = 'quiz'; }
      else if (Number.isInteger(r.node)) { c.st.cursor = r.node; c.st.phase = 'node'; }
    }
    function storyFinish() {
      const c = curStory(); if (!c) return;
      if (!c.stage.play) { c.st.phase = 'pre'; render(); return; }
      run('正在记录…', () => engine.advanceQuestStory(route.species, route.stage), r => afterAdvance(r));
    }
    function storyAnswer(opt) {
      const c = curStory(); if (!c || c.st.phase !== 'quiz') return;
      run('正在记录…', () => engine.answerQuestStage(route.species, route.stage, opt), r => { c.st.phase = 'feedback'; c.st.fb = Object.assign({}, r.feedback || {}, { correct: !!r.correct, selectedOptionId: (r.feedback && r.feedback.selectedOptionId) || opt }); });
    }
    function storyNext() {
      const c = curStory(); if (!c) return;
      const st = c.st;
      if (st.phase === 'feedback') { st.cursor++; st.phase = 'node'; st.quiz = null; st.fb = null; }
      else if (st.phase === 'reply') { st.cursor++; st.phase = 'node'; }
      else st.cursor++;
      // 叙述节点只在本地走；走到题目节点就停（等“看题”问后台）
      render();
    }
    function storySecond() {
      const c = curStory(); if (!c) return;
      const play = c.stage.play;
      if (play && play.quiz) { c.st.quiz = copy(play.quiz); c.st.phase = 'quiz'; c.st.fb = null; render(); }
      else if (typeof engine.refreshPets === 'function') run('正在读取…', () => engine.refreshPets(), () => { const p = stageOf(route.species, route.stage); const pl = p && p.play; if (pl && pl.quiz) { c.st.quiz = copy(pl.quiz); c.st.phase = 'quiz'; c.st.fb = null; } else Object.assign(c.st, deriveStory(p)); });
    }
    function curDuel() { const item = itemOf(route.species); return item && item.quest ? { item, st: duelState(item, route.stage), stage: item.quest.stages[route.stage], script: stageScript(route.species, route.stage) || {} } : null; }
    function duelPlay(cardId) {
      const c = curDuel(); if (!c) return;
      if (c.stage.play && c.stage.play.quiz) { c.st.phase = 'quiz'; c.st.quiz = copy(c.stage.play.quiz); render(); return; }
      run('正在出牌…', () => engine.playQuestCard(route.species, route.stage, cardId), () => { const p = stageOf(route.species, route.stage); if (p && p.play && p.play.quiz) { c.st.phase = 'quiz'; c.st.quiz = copy(p.play.quiz); } });
    }
    function duelAnswer(opt) {
      const c = curDuel(); if (!c || c.st.phase !== 'quiz') return;
      const before = copy(c.stage.play);
      run('正在记录…', () => engine.answerQuestStage(route.species, route.stage, opt), r => {
        const st = c.st;
        st.fb = Object.assign({}, r.feedback || {}, { correct: !!r.correct, damage: num(r.damage), selectedOptionId: (r.feedback && r.feedback.selectedOptionId) || opt });
        st.line = pick(r.correct ? c.script.hit : c.script.miss);
        // 斗法结束后后台把这一局清掉了（play 为空），血条、定力用本地算出的最后样子显示
        const after = stageOf(route.species, route.stage);
        st.after = after && after.play ? copy(after.play) : before ? Object.assign(before, r.final ? { barrier: num(r.final.barrier), hearts: num(r.final.hearts) } : { barrier: Math.max(0, num(before.barrier) - (r.correct ? num(r.damage) : 0)), hearts: Math.max(0, num(before.hearts) - (r.correct ? 0 : 1)) }, { quiz: null }) : null;
        st.finished = r.finished ? { passed: !!r.passed, cleared: !!r.cleared, award: r.award || null } : null;
        st.phase = 'feedback';
      });
    }
    function duelNext() {
      const c = curDuel(); if (!c) return;
      if (c.st.finished) { c.st.phase = 'end'; }
      else { c.st.phase = 'hand'; c.st.after = null; c.st.quiz = null; c.st.taunt = pick(c.script.taunts); }
      render();
    }
    async function summon(id) {
      const item = itemOf(id); if (!item) return;
      const c = summonOf(item), both = '<p class="pq-price-row">' + (num(c.full.stones) ? price('stone', c.full.stones, c.stones) : '') + price('jade', c.full.jade, c.jade) + (c.full.stones > c.stones || c.full.jade > c.jade ? promoTag() : '') + '</p>';
      if (!(await ask('召唤' + nameOf(id) + '？', (trial() ? '<p>试玩身份不扣，同学召唤要缴：</p>' + both : '<p>召唤要缴：</p>' + both + (c.stonesPaid ? '<p>这一章的灵石开章时已经缴过。</p>' : '') + '<p>缴了不退。</p>'), '召唤'))) return;
      run('正在召唤…', () => engine.summonPet(id, agreed({ stones: num(c.stones), jade: num(c.jade) })), r => { local.summoned = { speciesId: id, paid: r && r.pet }; });
    }
    async function chestPick(i) {
      const k = (ext().chest || {}).cost || { stones: 0, full: 0 };
      if (!(await ask('开第' + '一二三'.charAt(i) + '箱？', (num(k.full) ? '<p>' + (trial() ? '试玩身份不扣，同学开箱要缴：' : '开箱要缴（缴了不退）：') + '</p><p class="pq-price-row">' + price('stone', k.full, k.stones) + (k.full > k.stones ? promoTag() : '') + '</p>' : '') + '<p>开出哪一只由后台按公示的概率决定，三只宝箱的机会一样。' + (trial() ? '试玩身份开完还能接着开，开到四只都结缘。' : '开过就算这一轮。') + '</p>', '开箱'))) return;
      run('正在开箱…', () => engine.openChest(i, agreed({ stones: num(k.stones) })), r => { local.reveal = r; });
    }
    async function exSubmit() {
      const side = local.exSide, qty = clampQty(side), sum = exSummary(side, qty); if (!sum.ok) return;
      const info = exInfo(side), stones = info.price(qty);
      const body = side === 'buy' ? '<p>用 ' + stoneAmt(stones) + ' 换 ' + jadeAmt(qty) + '。</p>' : '<p>用 ' + jadeAmt(qty) + ' 换 ' + stoneAmt(stones) + '。</p>';
      if (!(await ask('确认兑换？', body + '<p class="pq-note">按今天的牌价成交，换了不退。</p>', '兑换'))) return;
      run('正在兑换…', () => engine.exchange(side, qty), r => toast(side === 'buy' ? '换到 ' + fmt(r.jade || qty) + ' 悟玉，付了 ' + fmt(r.stones || stones) + ' 灵石' : '换出 ' + fmt(r.jade || qty) + ' 悟玉，得到 ' + fmt(r.stones || stones) + ' 灵石'), true);
    }
    function callHost(fn, arg) { if (typeof fn !== 'function') return; try { fn(arg); } catch (e) { toast('没能打开，请稍后再试。', 'error'); } }

    root.addEventListener('click', event => {
      const el = event.target.closest('[data-pq-act]');
      if (!el || !root.contains(el) || el.disabled) return;
      const act = el.dataset.pqAct, d = el.dataset;
      if (busy && !SAFE_ACTS.has(act) && act !== 'confirm-yes') return;
      switch (act) {
        case 'close': close(); break;
        case 'back': back(); break;
        case 'home': home(); break;
        case 'nav': go(d.view === 'quest' ? { name: 'quest', species: d.species } : { name: d.view }); break;
        case 'dismiss': notice = null; render(); break;
        case 'retry': if (notice && notice.retry) notice.retry(); break;
        case 'confirm-yes': closeConfirm(true); break;
        case 'confirm-no': closeConfirm(false); break;
        case 'start-quest': startQuest(d.species); break;
        case 'reroll': reroll(d.species, Number(d.slot)); break;
        case 'buy-pack': buyPack(d.species); break;
        case 'stage': if (stageOf(d.species, Number(d.stage)) && stageOf(d.species, Number(d.stage)).status === 'active') openStage(d.species, Number(d.stage)); else begin(d.species, Number(d.stage)); break;
        case 'begin': begin(d.species, Number(d.stage)); break;
        case 'review': local.review = !local.review; render(); break;
        case 'story-next': storyNext(); break;
        case 'story-choice': { const c = curStory(); if (c) { c.st.phase = 'reply'; c.st.choice = Number(d.i); render(); } break; }
        case 'story-fetch': storyFetch(); break;
        case 'story-answer': storyAnswer(d.opt); break;
        case 'story-second': storySecond(); break;
        case 'story-finish': storyFinish(); break;
        case 'duel-play': duelPlay(d.card); break;
        case 'duel-answer': duelAnswer(d.opt); break;
        case 'duel-next': duelNext(); break;
        case 'summon': summon(d.species); break;
        case 'dismiss-summon': local.summoned = null; render(); break;
        case 'chest-pick': chestPick(Number(d.i)); break;
        case 'chest-gift': if (global.SpiritChestGift && typeof global.SpiritChestGift.open === 'function') global.SpiritChestGift.open(snap, engine, 'pick'); break;
        case 'dismiss-reveal': local.reveal = null; render(); break;
        case 'ex-tab': local.exSide = d.side === 'sell' ? 'sell' : 'buy'; render(); break;
        case 'ex-minus': local.exQty[local.exSide] = Math.max(1, clampQty(local.exSide) - 1); render(); break;
        case 'ex-plus': local.exQty[local.exSide] = clampQty(local.exSide) + 1; render(); break;
        case 'ex-max': local.exQty[local.exSide] = Math.max(1, exInfo(local.exSide).max); render(); break;
        case 'ex-submit': exSubmit(); break;
        case 'mk-buy': mkBuy(d.listing); break;
        case 'mk-cancel': mkCancel(d.listing); break;
        case 'mk-list': mkList(); break;
        case 'go-cards': callHost(options.openCards, d.card); break;
        case 'go-market': callHost(options.openCardMarket, d.card); break;
        case 'go-focus': callHost(options.openFocus); break;
        case 'go-pets': callHost(options.openPets, d.species); break;
        default: break;
      }
    });
    // 数量框：边输边算，不整页重画（重画会让输入框丢焦点）
    root.addEventListener('input', event => {
      const el0 = event.target, kind = el0 && el0.dataset ? el0.dataset.pqInput : '';
      if (kind === 'mk-qty') { local.mkQty[el0.dataset.listing] = el0.value; return; }
      if (kind === 'mk-list-qty' || kind === 'mk-list-price') {   // 上架表单：边输边算能得多少，不整页重画
        local.mkList[kind === 'mk-list-qty' ? 'qty' : 'price'] = el0.value;
        const hint = mkListHint(), out = root.querySelector('[data-pq-out="mk-hint"]'), submit = root.querySelector('[data-pq-act="mk-list"]');
        if (out) out.textContent = hint.text; if (submit) submit.disabled = !hint.ok || !!busy || !!snap.observer;
        return;
      }
      const el = event.target; if (!el || el.dataset.pqInput !== 'qty') return;
      const side = local.exSide, info = exInfo(side), raw = Math.floor(Number(el.value));
      const qty = raw >= 1 ? raw : 0; local.exQty[side] = qty || 1;
      const sum = exSummary(side, qty), out = root.querySelector('[data-pq-out="sum"]'), why = root.querySelector('[data-pq-out="why"]'), submit = root.querySelector('[data-pq-act="ex-submit"]');
      if (out) out.textContent = qty >= 1 ? sum.text : '请填 1 到 ' + Math.max(1, info.max) + ' 之间的整数';
      if (why) { why.textContent = sum.why; why.hidden = !sum.why; }
      if (submit) submit.disabled = !sum.ok || !!busy || !!snap.observer;
    });
    root.addEventListener('change', event => { if (event.target && event.target.dataset.pqInput === 'qty') { clampQty(local.exSide); render(); } });
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); back(); return; }
      if (event.key !== 'Tab') return;
      // 焦点留在本层里（确认框开着时只在框里）
      const scope = confirmBox ? layerEl : root.querySelector('.pq-shell');
      const list = Array.from(scope.querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"]),a[href]')).filter(n => n.offsetParent !== null || n === doc.activeElement);
      if (!list.length) { event.preventDefault(); return; }
      const first = list[0], last = list[list.length - 1];
      if (event.shiftKey && (doc.activeElement === first || !scope.contains(doc.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (doc.activeElement === last || !scope.contains(doc.activeElement))) { event.preventDefault(); first.focus(); }
    });

    const unsubscribe = engine.subscribe(next => { snap = next || snap; if (opened) render(); });
    let fitFrame = 0;
    const onResize = () => { if (opened && !fitFrame) fitFrame = global.requestAnimationFrame(() => { fitFrame = 0; if (opened) { fitTitles(); setLevel(); if (stageUI) stageUI.layout(); } }); };   // 转屏、改窗口大小：卡面题名、底板的高低、舞台重新量
    global.addEventListener('resize', onResize);

    // ---------- 六、对外 ----------
    function parseView(v) {
      if (v && typeof v === 'object' && v.quest) return { name: 'quest', species: String(v.quest) };
      if (v === 'chest' || v === 'exchange' || v === 'market') return { name: v };
      return { name: 'ladder' };
    }
    function open(v) {
      if (destroyed) return;
      route = parseView(v); notice = null; lastViewKey = '';
      const reopened = !opened;
      if (!opened) {
        returnFocus = doc.activeElement; opened = true; root.hidden = false;
        root.classList.toggle('pq-reduce', !!(motionQuery && motionQuery.matches));
        if (typeof options.onOpen === 'function') try { options.onOpen(); } catch (e) { /* 宿主回调出错不影响本层 */ }
      }
      snap = engine.getSnapshot() || snap;
      render();
      if (!snap && !loadingTried && typeof engine.refreshPets === 'function') { loadingTried = true; refresh(); }
      // 每次打开都在后台重读一遍（先照手头的显示，读到了自动重画）：去卡册收了卡、去静修得了悟玉再回来，阵图和余额要是新的
      else if (reopened && snap && !busy && typeof engine.refreshPets === 'function') Promise.resolve().then(() => engine.refreshPets()).catch(() => null);
    }
    function close() {
      if (!opened) return;
      if (confirmBox) closeConfirm(false);
      opened = false; root.hidden = true; local.reveal = null; local.summoned = null;
      if (stageUI) stageUI.pause();
      if (returnFocus && returnFocus.isConnected) try { returnFocus.focus(); } catch (e) { /* 原来的元素可能已不在 */ }
      if (typeof options.onClose === 'function') try { options.onClose(); } catch (e) { /* 同上 */ }
      moved();
    }
    /** 忙的时候写一句（宿主正在载入灵宠主页时用）；空串是好了 */
    function wait(text) { busy = text || ''; render(); }
    function refresh() {
      if (typeof engine.refreshPets !== 'function' || busy) { render(); return Promise.resolve(null); }
      busy = '正在读取…'; render();
      return Promise.resolve().then(() => engine.refreshPets()).then(res => {
        busy = ''; snap = engine.getSnapshot() || snap;
        if (res && res.ok === false) notice = { type: 'error', text: res.message || '没读到，请稍后再试。', retry: () => { notice = null; refresh(); } };
        render(); return res;
      }, () => { busy = ''; notice = { type: 'error', text: '网络不太稳，没读到。', retry: () => { notice = null; refresh(); } }; render(); return null; });
    }
    function destroy() {
      if (destroyed) return;
      close(); destroyed = true; clearTimeout(toastTimer); global.removeEventListener('resize', onResize);
      if (stageUI) stageUI.destroy();
      try { unsubscribe && unsubscribe(); } catch (e) { /* 宿主的取消函数出错也照样拆 */ }
      root.remove();
    }
    return { open, close, back, depth, wait, isOpen: () => opened, refresh, destroy };
  }

  global.SpiritPetQuestUI = Object.freeze({ create });
})(typeof globalThis !== 'undefined' ? globalThis : window);
