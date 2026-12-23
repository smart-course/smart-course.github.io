/* 云间灵田 · 冬夜「三箱藏灵契」免费开箱礼物对话框（阶段 427，2026-12-23）。
 * 老师要求：北京时间 2026 年 12 月 24 日晚上 8 点（20:00）起，给习经和政经的每位同学免费赠送一次“三箱藏灵契”的开箱机会，以礼物的形式发放。
 * 学生可见文案用“冬日礼物 · 冬夜灵契礼”，不写入学生端“更新说明”（保留节日惊喜）。
 * 三段式仪式对话框（复用 winter-gift.css 与 pet-quest.css 的启封台、三箱择一、揭晓台灵契卡）：
 *   ① 启封台（box）：朱红鎏金礼盒浮于双圈金线玉台之上，点礼盒拆开；
 *   ② 择箱台（pick）：呈现「三箱藏灵契 · 择一而启」三只立体漆金宝箱（第一箱／第二箱／第三箱），标明免费礼赠（不限境界、免集四章印记、不耗灵石与悟玉、不占原有两轮宝箱次数）与概率公示，点任一宝箱即向云函数发 openChestGift；
 *   ③ 揭晓台（reveal）：墨绿鎏金台面，宝箱升光开启、翻出地品／天品「灵契卡」（丹霞鸾、玄岳麟、沧澜蛟、桂影兔），展示附赠小绿瓶 ×5、坊市免手续费券 ×3、今日服丹修为翻倍及另外两箱结果，支持“去看看它”或“收下”。
 * 若同学在选箱前按 Esc 或点右上角暂收起，既可在“灵宠 → 灵契 / 四章宝箱”的金色礼物横幅随时打开，下次进灵田也会继续提醒，绝不会漏领。 */
(function (global) {
  'use strict';
  const doc = global.document;
  if (!doc) return;

  const STEP = 1200, TRIES = 240, HIDDEN_NAME = '神秘灵契';
  const E = value => String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const num = value => (Number.isFinite(value) ? value : Number(value) || 0);
  const fmt = value => num(value).toLocaleString('zh-CN');
  const pct = value => { const n = Math.round(num(value) * 10) / 10; return (Number.isInteger(n) ? String(n) : n.toFixed(1)) + '%'; };
  const reduced = () => { try { return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (_) { return false; } };

  // ---------- 一、朱红鎏金礼盒（独立渐变前缀 cgf-，避免与 winter-gift / star-tree-gift 重名） ----------
  const DEFS = '<defs>' +
    '<linearGradient id="cgf-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d2563d"/><stop offset=".55" stop-color="#b13f2b"/><stop offset="1" stop-color="#882b1d"/></linearGradient>' +
    '<linearGradient id="cgf-red-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#862b1e"/><stop offset="1" stop-color="#651f15"/></linearGradient>' +
    '<linearGradient id="cgf-red-top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8795d"/><stop offset="1" stop-color="#c3543d"/></linearGradient>' +
    '<linearGradient id="cgf-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff5c8"/><stop offset=".42" stop-color="#ecc76c"/><stop offset=".72" stop-color="#b98d2f"/><stop offset="1" stop-color="#f3d88c"/></linearGradient>' +
    '<linearGradient id="cgf-gold-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fcebb0"/><stop offset=".55" stop-color="#e3bc59"/><stop offset="1" stop-color="#a57b25"/></linearGradient>' +
    '</defs>';
  const spark = (x, y, r, o) => '<path d="M' + x + ' ' + (y - r) + 'L' + (x + r * .28) + ' ' + (y - r * .28) + 'L' + (x + r) + ' ' + y + 'L' + (x + r * .28) + ' ' + (y + r * .28) + 'L' + x + ' ' + (y + r) + 'L' + (x - r * .28) + ' ' + (y + r * .28) + 'L' + (x - r) + ' ' + y + 'L' + (x - r * .28) + ' ' + (y - r * .28) + 'Z" fill="#fff5d0" opacity="' + o + '"/>';
  function boxBody(cls) {
    return '<svg class="' + cls + '" viewBox="0 0 760 760" aria-hidden="true" focusable="false">' + DEFS +
      '<path d="M524 352 586 316V550L524 586Z" fill="url(#cgf-red-side)"/>' +
      '<rect x="196" y="352" width="328" height="234" rx="10" fill="url(#cgf-red)"/>' +
      '<path d="M545 340 565 328V562L545 574Z" fill="url(#cgf-gold-v)" opacity=".84"/>' +
      '<rect x="336" y="352" width="48" height="234" fill="url(#cgf-gold-v)"/>' +
      '<path d="M336 352V586M384 352V586" stroke="#997023" stroke-width="2" opacity=".55"/>' +
      spark(250, 418, 14, .72) + spark(292, 520, 10, .55) + spark(464, 412, 12, .68) + spark(480, 528, 15, .72) + spark(240, 546, 8, .48) +
      '<circle cx="436" cy="468" r="4" fill="#fff4dc" opacity=".6"/><circle cx="282" cy="466" r="3.5" fill="#fff4dc" opacity=".54"/>' +
      '<path d="M206 362H330M390 362H514" stroke="#f5a58d" stroke-width="3" stroke-linecap="round" opacity=".56"/>' +
      '</svg>';
  }
  function boxLid(cls) {
    return '<svg class="' + cls + '" viewBox="0 0 760 760" aria-hidden="true" focusable="false">' + DEFS +
      '<path d="M182 300 244 264H600L538 300Z" fill="url(#cgf-red-top)"/>' +
      '<path d="M538 300 600 264V324L538 360Z" fill="url(#cgf-red-side)"/>' +
      '<rect x="182" y="300" width="356" height="60" rx="8" fill="url(#cgf-red)"/>' +
      '<path d="M200.9 289H556.9L581.1 275H225.1Z" fill="url(#cgf-gold)"/>' +
      '<path d="M336 300 398 264H446L384 300Z" fill="url(#cgf-gold)"/>' +
      '<rect x="336" y="300" width="48" height="60" fill="url(#cgf-gold-v)"/>' +
      '<path d="M562 296 582 284V344L562 356Z" fill="url(#cgf-gold-v)" opacity=".84"/>' +
      '<path d="M186 301H536L598 265" fill="none" stroke="#f8b69d" stroke-width="3" stroke-linecap="round" opacity=".6"/>' +
      '<path d="M391 266C362 286 336 318 318 336L334 346C352 330 374 302 395 276Z" fill="url(#cgf-gold-v)" stroke="#997023" stroke-width="2"/>' +
      '<path d="M393 266C420 288 446 316 462 340L446 348C430 328 408 302 388 276Z" fill="url(#cgf-gold-v)" stroke="#997023" stroke-width="2"/>' +
      '<path d="M387 262C352 206 290 206 300 246 306 270 352 278 387 268Z" fill="url(#cgf-gold)" stroke="#997023" stroke-width="2.4"/>' +
      '<path d="M395 262C430 206 492 206 482 246 476 270 430 278 395 268Z" fill="url(#cgf-gold)" stroke="#997023" stroke-width="2.4"/>' +
      '<path d="M380 258C356 232 322 228 322 246 322 258 350 264 380 262Z" fill="#b98d2f" opacity=".55"/>' +
      '<path d="M402 258C426 232 460 228 460 246 460 258 432 264 402 262Z" fill="#b98d2f" opacity=".55"/>' +
      '<ellipse cx="391" cy="264" rx="22" ry="18" fill="url(#cgf-gold-v)" stroke="#997023" stroke-width="2.4"/>' +
      '<path d="M380 256Q391 250 402 256" fill="none" stroke="#fff5c8" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>' +
      '</svg>';
  }
  const motes = '<i class="pq-chest-mote m1"></i><i class="pq-chest-mote m2"></i><i class="pq-chest-mote m3"></i><i class="pq-chest-mote m4"></i>';
  const orbits = '<div class="pq-orbit pq-orbit-one" aria-hidden="true"></div><div class="pq-orbit pq-orbit-two" aria-hidden="true"></div>';
  const closedBox = () => '<span class="pq-chest wg-box" aria-hidden="true"><span class="pq-chest-plinth"></span><span class="pq-chest-glow"></span>' + boxBody('pq-chest-body') + boxLid('pq-chest-lid wg-lid-shut') + motes + '</span>';
  function casket(cls, view) {
    if (cls === 'is-opening') return '<span class="pq-chest is-opening" aria-hidden="true"><span class="pq-chest-glow"></span><img class="pq-chest-body" src="pet-chest/chest-body.webp" alt="" decoding="async"><span class="pq-chest-beam"></span><img class="pq-chest-lid" src="pet-chest/chest-lid.webp" alt="" decoding="async">' + motes + '</span>';
    return '<span class="pq-chest' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><span class="pq-chest-plinth"></span><span class="pq-chest-glow"></span><img class="pq-chest-img" src="pet-chest/' + (view === 'side' ? 'chest-side' : 'chest-front') + '.webp" alt="" decoding="async">' + motes + '</span>';
  }

  // ---------- 二、物种名、头像与灵契卡面 ----------
  const speciesOf = id => (global.SpiritPetCore && global.SpiritPetCore.SPECIES_MAP && global.SpiritPetCore.SPECIES_MAP[id]) || null;
  const ladderItem = (snap, id) => (((snap && snap.ext && snap.ext.ladder) || []).find(item => item.speciesId === id)) || (global.SpiritPetRules && global.SpiritPetRules.LADDER_MAP && global.SpiritPetRules.LADDER_MAP[id]) || null;
  const ownsPet = (snap, id) => (((snap && snap.pets && snap.pets.collection) || []).some(pet => (pet.speciesId || pet.id) === id));
  const isHidden = (snap, id, revealedId) => id === 'rabbit' && revealedId !== 'rabbit' && !ownsPet(snap, 'rabbit');
  function nameOf(snap, id, revealedId) {
    if (!id) return '';
    if (isHidden(snap, id, revealedId)) return HIDDEN_NAME;
    const sp = speciesOf(id), item = ladderItem(snap, id);
    return (sp && sp.name) || (item && !item.hidden && item.name) || (id === 'rabbit' ? '桂影兔' : id);
  }
  function portraitURL(id) {
    if (global.SpiritPetArt && typeof global.SpiritPetArt.url === 'function') {
      const u = global.SpiritPetArt.url(id, 1, id === 'rabbit');
      if (u) return u;
    }
    return '';
  }
  function petCard(snap, id) {
    const sp = speciesOf(id) || {}, item = ladderItem(snap, id) || {}, rare = id === 'rabbit' ? 'UR' : 'SSR';
    const element = String(sp.element || '').replace(/[\s·]/g, '').slice(0, 2) || '灵契';
    const title = nameOf(snap, id, id), pic = portraitURL(id);
    return '<div class="dz-card is-owned is-discovered pq-petcard is-revealed" data-rarity="' + rare + '" role="img" aria-label="' + E(title) + '">' +
      '<span class="dz-card-inner"><span class="dz-card-corner dz-corner-one" aria-hidden="true"></span><span class="dz-card-corner dz-corner-two" aria-hidden="true"></span>' +
      '<span class="dz-card-top"><span>灵契<small>' + E(item.title || '') + '</small></span><span class="dz-grade-badge" data-rarity="' + rare + '"><b class="dz-grade-code">' + (id === 'rabbit' ? '隐' : '契') + '</b><em>' + (id === 'rabbit' ? '隐藏' : '灵宠') + '</em></span></span>' +
      '<span class="dz-card-picture pq-petcard-pic">' + (pic ? '<img src="' + E(pic) + '" alt="" decoding="async">' : '') + '<i class="dz-card-seal">' + E(element) + '</i></span>' +
      '<span class="dz-card-title"><span class="dz-title-text">' + E(title) + '</span></span><span class="dz-card-definition">' + E(sp.tagline || sp.personality || '') + '</span>' +
      '<span class="dz-card-foot"><span>灵契 · 第' + num(item.tier || 4) + '阶</span><b><i>' + (id === 'rabbit' ? '✦✦✦✦✦' : '✦✦✦✦') + '</i><span>结缘</span></b></span></span></div>';
  }
  function summonLineOf(id) {
    const raw = global.SpiritPetStories && global.SpiritPetStories.species && global.SpiritPetStories.species[id];
    return (raw && raw.summonLine) || '';
  }
  function youngAgain() {
    const line = global.SpiritPetStories && global.SpiritPetStories.youngAgain;
    return line ? '<p class="pq-story-text pq-soft cg-young">' + E(line) + '</p>' : '';
  }
  function fitTitles(root) {
    if (!root) return;
    root.querySelectorAll('.pq-cardhost .dz-card-title').forEach(title => {
      const text = title.querySelector('.dz-title-text'), room = title.clientWidth - 2;
      title.style.removeProperty('font-size');
      if (!text || room <= 0) return;
      for (let i = 0; i < 2 && text.scrollWidth > room; i++) {
        title.style.fontSize = Math.floor(parseFloat(global.getComputedStyle(title).fontSize) * room / text.scrollWidth * 10) / 10 + 'px';
      }
    });
  }

  // ---------- 三、三段式画面 ----------
  let dialog = null, shown = false, timer = 0, tries = 0, calm = 0, latestSnap = null, boundEngine = null;
  let state = { phase: 'box', busyPick: -1, error: '', reveal: null };

  function closeBtn() {
    return '<button type="button" class="cg-close-x" data-cg="close" aria-label="先收起，稍后再开" title="先收起，稍后在灵契里也能打开">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
  }

  function renderView() {
    const snap = latestSnap || (boundEngine && boundEngine.getSnapshot && boundEngine.getSnapshot()) || {};
    const gift = (snap && snap.ext && snap.ext.chestGift) || {};
    const uid = 'cg' + Date.now().toString(36);

    if (state.phase === 'box') {
      return '<section class="pq-cine pq-cine-choose is-ready wg-stage wg-stage-box cg-stage-box">' + closeBtn() + orbits +
        '<header class="pq-cine-head"><span class="pq-eyebrow">冬 日 礼 物 · 1 2 月 2 4 日</span><h2 id="' + uid + '-t" tabindex="-1"><b>一份冬夜灵契礼</b><em>等你拆开</em></h2></header>' +
        '<button type="button" class="pq-chest-btn wg-box-btn" data-cg="unwrap" aria-label="拆开冬夜灵契礼盒">' + closedBox() + '<span class="pq-chest-name">拆开礼物</span></button>' +
        '<div class="pq-cine-caption"><span>三 箱 藏 灵 契 · 免 费 赠 礼</span><strong>免费赠送一次「三箱藏灵契」开箱结缘机会</strong><small>不限境界、免集四章印记、不耗灵石与悟玉 · 点礼盒拆开</small></div></section>';
    }

    if (state.phase === 'pick') {
      const odds = Array.isArray(gift.odds) ? gift.odds : [];
      const bonus = gift.bonus || { tonic: 5, feeCoupon: 3, doubleQi: true };
      const busy = state.busyPick >= 0;
      const oddsChips = odds.length
        ? '<ul class="cg-odds" aria-label="开箱概率公示">' + odds.map(o => '<li><span>' + E(nameOf(snap, o.speciesId, '')) + '</span><b>' + E(pct(o.pct)) + '</b></li>').join('') + '</ul>'
        : '<p class="cg-all-owned">四只宝箱灵宠均已与你结缘，任选一箱开启仍可获赠灵丹与免手续费券礼包。</p>';
      return '<section class="pq-cine pq-cine-choose is-ready wg-stage cg-stage-pick">' + (busy ? '' : closeBtn()) + orbits +
        '<header class="pq-cine-head"><span class="pq-eyebrow">冬 日 礼 物 · 免 费 开 箱 机 会</span><h2 id="' + uid + '-t" tabindex="-1"><b>三箱藏灵契</b><em>择一而启</em></h2></header>' +
        '<p class="cg-free-pill">免费开启 1 次 · 不耗灵石与悟玉 · 不占原有两轮宝箱次数</p>' +
        '<ul class="pq-chests cg-chests">' + [0, 1, 2].map(i => '<li><button type="button" class="pq-chest-btn' + (state.busyPick === i ? ' is-picking' : '') + '" data-cg="pick" data-index="' + i + '" aria-label="免费开启第' + '一二三'.charAt(i) + '只宝箱"' + (busy ? ' disabled' : '') + '>' +
          casket('', i === 1 ? 'front' : 'side') + '<span class="pq-chest-name">' + (state.busyPick === i ? '启封中…' : '第' + '一二三'.charAt(i) + '箱') + '</span></button></li>').join('') + '</ul>' +
        oddsChips +
        (state.error ? '<p class="cg-err" role="alert">' + E(state.error) + '</p>' : '') +
        '<div class="pq-cine-caption"><span>一 箱 定 一 缘</span><strong>' + (busy ? '正在为你启封第' + '一二三'.charAt(state.busyPick) + '箱……' : '任选一只宝箱开启，当场与一只高阶灵宠结缘') + '</strong>' +
        '<small>未抽中隐藏灵契时另附赠：小绿瓶 ×' + num(bonus.tonic) + '、坊市免手续费券 ×' + num(bonus.feeCoupon) + (bonus.doubleQi ? '、今日服丹修为翻倍' : '') + '</small></div></section>';
    }

    const r = state.reveal || gift;
    const petName = nameOf(snap, r.result, r.result);
    const others = (r.boxes || []).map((sp, i) => ({ sp, i })).filter(x => x.i !== r.pick);
    const b = r.bonus;
    const starter = r.starter && (num(r.starter.cloudgrain) || num(r.starter.springwater))
      ? '<p class="pq-note">另附初见宠粮：云露灵谷 ×' + fmt(r.starter.cloudgrain) + '、灵泉水 ×' + fmt(r.starter.springwater) + '。</p>' : '';
    return '<section class="pq-cine pq-cine-reveal wg-stage cg-stage-reveal" aria-live="polite">' + orbits +
      '<header class="pq-cine-head"><span class="pq-eyebrow">冬 日 礼 物 · 三 箱 藏 灵 契 · 第' + '一二三'.charAt(num(r.pick)) + '箱</span>' +
      '<h2 id="' + uid + '-t" tabindex="-1"><b>' + (r.granted === false ? '冬夜厚礼' : '灵契已成') + '</b><em>' + E(petName) + '</em></h2></header>' +
      '<div class="pq-reveal-stage"><div class="pq-reveal-casket">' + casket('is-opening') + '</div><div class="pq-reveal-card cards-host pq-cardhost">' + petCard(snap, r.result) + '</div></div>' +
      '<div class="pq-cine-caption"><span>一 箱 定 一 缘</span><strong>' + E(r.granted === false ? '四只宝箱灵宠都已在你身边，这份冬夜礼赠为你添上灵丹与福券。' : summonLineOf(r.result)) + '</strong></div>' +
      (r.granted === false ? '' : youngAgain()) + starter +
      (b ? '<ul class="pq-bonus"><li>小绿瓶 ×' + num(b.tonic) + '</li><li>坊市免手续费券 ×' + num(b.feeCoupon) + '</li>' + (b.doubleQi ? '<li>今天服丹修为翻倍</li>' : '') + '</ul>' : '') +
      '<p class="pq-note">本次为冬日免费礼赠，未消耗任何灵石与悟玉' + (others.length ? '。另外两只宝箱里：' + others.map(x => '第' + '一二三'.charAt(x.i) + '箱是' + E(x.sp ? nameOf(snap, x.sp, '') : '空的')).join('，') : '') + '。</p>' +
      '<div class="pq-actions">' +
      (global.LingtianPets && typeof global.LingtianPets.openPets === 'function' ? '<button type="button" class="pq-btn pq-btn-gold" data-cg="go-pet" data-species="' + E(r.result) + '">去看看它</button>' : '') +
      '<button type="button" class="pq-btn ' + (global.LingtianPets && typeof global.LingtianPets.openPets === 'function' ? 'pq-btn-line' : 'pq-btn-gold') + ' pq-btn-wide" data-cg="done">收下</button></div></section>';
  }

  function toast(text, type) {
    try { global.LingtianHost && global.LingtianHost.toast && global.LingtianHost.toast(text, type || 'info'); } catch (_) { /* 忽略 */ }
  }

  function paint() {
    if (!dialog) return;
    const card = dialog.querySelector('.wg-card');
    if (!card) return;
    card.innerHTML = renderView();
    const h2 = dialog.querySelector('.pq-cine-head h2');
    if (h2 && h2.id) dialog.setAttribute('aria-labelledby', h2.id);
    if (state.phase === 'reveal') {
      global.requestAnimationFrame ? global.requestAnimationFrame(() => fitTitles(dialog)) : setTimeout(() => fitTitles(dialog), 30);
    }
  }

  function close() {
    if (!dialog) return;
    const node = dialog;
    dialog = null;
    state.busyPick = -1;
    state.error = '';
    try { node.close(); } catch (_) { /* 已关 */ }
    node.remove();
  }

  function open(snapshot, engine, initialPhase) {
    if (snapshot) latestSnap = snapshot;
    if (engine) boundEngine = engine;
    const gift = latestSnap && latestSnap.ext && latestSnap.ext.chestGift;
    close();
    state = {
      phase: gift && gift.done ? 'reveal' : (initialPhase === 'pick' ? 'pick' : 'box'),
      busyPick: -1,
      error: '',
      reveal: gift && gift.done ? gift : null
    };
    // 预加载宝箱图片，点开第二阶段立即可见
    if (global.Image) {
      ['chest-front.webp', 'chest-side.webp', 'chest-body.webp', 'chest-lid.webp'].forEach(file => {
        const img = new global.Image(); img.src = 'pet-chest/' + file;
      });
    }
    dialog = doc.createElement('dialog');
    dialog.className = 'wg-gift cg-gift';
    dialog.innerHTML = '<div class="wg-card"></div>';
    doc.body.appendChild(dialog);
    paint();
    dialog.addEventListener('cancel', event => {
      if (state.busyPick >= 0) { event.preventDefault(); return; }
      setTimeout(close, 0);
    });
    dialog.addEventListener('click', async event => {
      const target = event.target.closest('[data-cg]');
      if (!target || !dialog) return;
      const act = target.dataset.cg;
      if (act === 'close') {
        if (state.busyPick >= 0) return;
        const stillPending = !(state.reveal || (latestSnap && latestSnap.ext && latestSnap.ext.chestGift && latestSnap.ext.chestGift.done));
        close();
        if (stillPending) toast('这份免费「三箱藏灵契」礼物仍在「灵宠 → 灵契」等你开启。', 'info');
        return;
      }
      if (act === 'unwrap') {
        state.phase = 'pick';
        state.error = '';
        paint();
        const head = dialog && dialog.querySelector('.pq-cine-head h2');
        if (head) head.focus({ preventScroll: true });
        return;
      }
      if (act === 'pick' && state.busyPick < 0) {
        const index = Number(target.dataset.index);
        if (!Number.isInteger(index) || index < 0 || index > 2) return;
        state.busyPick = index;
        state.error = '';
        paint();
        let res = null;
        try {
          res = boundEngine && typeof boundEngine.openChestGift === 'function' ? await boundEngine.openChestGift(index) : null;
        } catch (err) {
          res = { ok: false, message: (err && err.message) || '网络不太稳，请再点一次。' };
        }
        if (!dialog) return;
        state.busyPick = -1;
        if (!res || !res.ok) {
          state.error = (res && res.message) || '这次没能打开宝箱，请再试一次（免费机会不会丢失）。';
          paint();
          const btn = dialog && dialog.querySelector('[data-cg="pick"][data-index="' + index + '"]');
          if (btn) btn.focus({ preventScroll: true });
          return;
        }
        if (res.snapshot) latestSnap = res.snapshot;
        state.reveal = Object.assign({ pick: index }, res.result || {});
        state.phase = 'reveal';
        paint();
        const focusReveal = () => {
          const btn = dialog && (dialog.querySelector('[data-cg="go-pet"]') || dialog.querySelector('[data-cg="done"]'));
          if (btn) btn.focus({ preventScroll: true });
        };
        if (reduced()) focusReveal(); else setTimeout(focusReveal, 2950);
        return;
      }
      if (act === 'go-pet') {
        const sp = target.dataset.species;
        close();
        try { global.LingtianPets && global.LingtianPets.openPets && global.LingtianPets.openPets(sp); } catch (_) { /* 忽略 */ }
        return;
      }
      if (act === 'done') {
        const sp = state.reveal && state.reveal.result;
        const petName = sp ? nameOf(latestSnap, sp, sp) : '灵宠';
        close();
        toast('已收下冬日灵契礼，' + petName + '已与你结缘！', 'success');
      }
    });
    try { dialog.showModal(); } catch (_) { dialog.setAttribute('open', ''); }
    const first = dialog.querySelector('[data-cg="unwrap"]') || dialog.querySelector('[data-cg="pick"][data-index="1"]') || dialog.querySelector('[data-cg="done"]');
    if (first) first.focus({ preventScroll: true });
  }

  function clear() {
    const splash = doc.getElementById('game-boot-splash'), cards = doc.getElementById('cards-host'), bridge = global.LingtianBridge, body = doc.body;
    const deer = latestSnap && latestSnap.ext && latestSnap.ext.deerGift;
    if (doc.hidden || (splash && !splash.hidden) || body.classList.contains('game-booting')) return false;
    if (Array.from(doc.querySelectorAll('dialog[open]')).some(node => node !== dialog)) return false;
    if (cards && !cards.hidden) return false;
    if (body.dataset.focusOpen === '1' || body.classList.contains('lp-panel-open')) return false;
    if (body.dataset.fullscreenPage && body.dataset.fullscreenPage !== 'garden') return false;
    if (doc.querySelector('.game-sheet:not([hidden])')) return false;
    if (deer && deer.pending && !(global.SpiritWinterGift && global.SpiritWinterGift.shown && !global.SpiritWinterGift.isOpen)) return false;
    if (bridge && 'profile' in bridge) {
      const profile = bridge.profile;
      if (profile ? profile.needsAlias : tries < 16) return false;
    }
    return true;
  }

  function attempt() {
    timer = 0;
    const gift = latestSnap && latestSnap.enabled !== false && latestSnap.ext && latestSnap.ext.chestGift;
    if (!gift || !gift.pending || shown || dialog) return;
    calm = clear() ? calm + 1 : 0;
    if (calm >= 2) {
      shown = true;
      open(latestSnap, boundEngine, 'box');
      return;
    }
    if (++tries < TRIES) timer = setTimeout(attempt, STEP);
  }

  /** 收到灵宠快照：若已到 2026-12-24 20:00 且同学尚未开启免费赠送的三箱藏灵契，排队弹出礼盒 */
  function offer(snapshot, engine) {
    if (snapshot) latestSnap = snapshot;
    if (engine) boundEngine = engine;
    const gift = latestSnap && latestSnap.enabled !== false && latestSnap.ext && latestSnap.ext.chestGift;
    if (!gift || !gift.pending || shown || dialog || timer || tries >= TRIES) return;
    calm = 0;
    timer = setTimeout(attempt, 1400);
  }

  global.SpiritChestGift = Object.freeze({
    offer,
    open,
    close,
    get isOpen() { return !!dialog; },
    get shown() { return shown; },
    get pending() { return !!(latestSnap && latestSnap.enabled !== false && latestSnap.ext && latestSnap.ext.chestGift && latestSnap.ext.chestGift.pending); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
