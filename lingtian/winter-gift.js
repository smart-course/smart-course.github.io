/* 云间灵田 · 冬日礼物对话框（阶段 380，2026-12-09）。
 * 老师 12-09 的要求：瑶光鹿默认送给每位同学，以前为召唤鹿付出的灵石、悟玉等按原样退回；退回的东西用礼物形式的对话框弹给学生看，并说明一下。
 * 学生看得到的文字叫“冬日礼物”，不用宗教的元素。生效时刻：12-09 定为 12 月 10 日 0:00，同日老师又改为“鹿在 12 月 11 日上午 6 点以后送”。
 * 后台（pets/pet-service.ts 的 giveDeerIfDue）办好以后，灵宠快照 ext.deerGift 里有一份 pending（还没点“收下”）的礼物，进灵田后弹出这个对话框：
 *   ① 米色的启封台上放着一只礼盒（照“启封道藏”“开宝箱”的画法：两圈金线、衬线双色标题、小字题签），点礼盒或“拆开礼物”；
 *   ② 换成墨绿的揭晓台：礼盒晃一晃、盒盖抬起、金光升起（和开宝箱同一套动作），瑶光鹿出来；下面一句说明、退回清单（逐项带图标和数目，
 *      没有退回的不显示这一段）、“收下”按钮。点“收下”才算看过（engine.ackDeerGift），没点、关掉了，下次进灵田还弹。
 * 用法：pets-host.js 每收到一份灵宠快照就调 SpiritWinterGift.offer(snapshot, engine)；要不要弹、什么时候弹由这里判断
 * （开场画面、别的对话框、道藏开着时等它们关了再弹；这一页里只弹一次）。样式在 winter-gift.css，借用 pet-quest.css 里宝箱那一套（.pq-cine 等）。 */
(function (global) {
  'use strict';
  const doc = global.document;
  if (!doc) return;
  const HERBS = { huangjing: '黄精芝', zihou: '紫猴花', tianling: '天灵果', yueyang: '养魂木', jiuqu: '九曲灵参' };
  const PILLS = { yangyuan: '养元丹', qingling: '清灵丹', juqi: '聚气丹', ningshen: '凝神丹', peiyuan: '培元丹', yusui: '玉髓丹', guizhen: '归真丹', jiuzhuan: '九转玄元丹' };
  const E = value => String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const num = value => (Number.isFinite(value) ? value : Number(value) || 0);
  const fmt = value => num(value).toLocaleString('zh-CN');
  const nameOf = (list, map, id) => { try { const found = (global.SpiritGame && global.SpiritGame[list] || []).find(item => item.id === id); if (found && found.name) return found.name; } catch (_) { /* 用下面的表 */ } return map[id] || id; };
  const reduced = () => { try { return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };

  // ---------- 礼盒（和 pet-chest/ 的宝箱图同一个 760×760 的画布、同样的位置，好借用 .pq-chest 那一套摆放和开箱动作） ----------
  // 朱红盒身、鎏金丝带、雪花小点；盒盖单独一层，开的时候抬起来
  const DEFS = '<defs>' +
    '<linearGradient id="wgf-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d0583f"/><stop offset=".55" stop-color="#b4442f"/><stop offset="1" stop-color="#8f3223"/></linearGradient>' +
    '<linearGradient id="wgf-red-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a2f21"/><stop offset="1" stop-color="#6c2419"/></linearGradient>' +
    '<linearGradient id="wgf-red-top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e57a5e"/><stop offset="1" stop-color="#c55a42"/></linearGradient>' +
    '<linearGradient id="wgf-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c2"/><stop offset=".42" stop-color="#e8c46a"/><stop offset=".72" stop-color="#b98d2f"/><stop offset="1" stop-color="#f1d58a"/></linearGradient>' +
    '<linearGradient id="wgf-gold-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe9ad"/><stop offset=".55" stop-color="#e2bb58"/><stop offset="1" stop-color="#a77d27"/></linearGradient>' +
    '</defs>';
  const flake = (x, y, r, o) => '<g transform="translate(' + x + ' ' + y + ')" stroke="#fff3e6" stroke-width="3" stroke-linecap="round" opacity="' + o + '"><path d="M0 -' + r + 'V' + r + 'M-' + (r * .87).toFixed(1) + ' -' + (r / 2) + 'L' + (r * .87).toFixed(1) + ' ' + (r / 2) + 'M-' + (r * .87).toFixed(1) + ' ' + (r / 2) + 'L' + (r * .87).toFixed(1) + ' -' + (r / 2) + '"/></g>';
  function boxBody(cls) {
    return '<svg class="' + cls + '" viewBox="0 0 760 760" aria-hidden="true" focusable="false">' + DEFS +
      '<path d="M524 352 586 316V550L524 586Z" fill="url(#wgf-red-side)"/>' +
      '<rect x="196" y="352" width="328" height="234" rx="10" fill="url(#wgf-red)"/>' +
      '<path d="M545 340 565 328V562L545 574Z" fill="url(#wgf-gold-v)" opacity=".82"/>' +
      '<rect x="336" y="352" width="48" height="234" fill="url(#wgf-gold-v)"/>' +
      '<path d="M336 352V586M384 352V586" stroke="#9c7426" stroke-width="2" opacity=".55"/>' +
      flake(250, 420, 13, .55) + flake(292, 520, 10, .45) + flake(462, 410, 11, .5) + flake(480, 530, 14, .55) + flake(240, 548, 8, .4) +
      '<circle cx="436" cy="470" r="4" fill="#fff3e6" opacity=".55"/><circle cx="282" cy="466" r="3.5" fill="#fff3e6" opacity=".5"/><circle cx="500" cy="470" r="3" fill="#fff3e6" opacity=".45"/>' +
      '<path d="M206 362H330M390 362H514" stroke="#f3a48c" stroke-width="3" stroke-linecap="round" opacity=".55"/>' +
      '</svg>';
  }
  function boxLid(cls) {
    return '<svg class="' + cls + '" viewBox="0 0 760 760" aria-hidden="true" focusable="false">' + DEFS +
      '<path d="M182 300 244 264H600L538 300Z" fill="url(#wgf-red-top)"/>' +
      '<path d="M538 300 600 264V324L538 360Z" fill="url(#wgf-red-side)"/>' +
      '<rect x="182" y="300" width="356" height="60" rx="8" fill="url(#wgf-red)"/>' +
      '<path d="M200.9 289H556.9L581.1 275H225.1Z" fill="url(#wgf-gold)"/>' +
      '<path d="M336 300 398 264H446L384 300Z" fill="url(#wgf-gold)"/>' +
      '<rect x="336" y="300" width="48" height="60" fill="url(#wgf-gold-v)"/>' +
      '<path d="M562 296 582 284V344L562 356Z" fill="url(#wgf-gold-v)" opacity=".82"/>' +
      '<path d="M186 301H536L598 265" fill="none" stroke="#f7b39a" stroke-width="3" stroke-linecap="round" opacity=".6"/>' +
      // 蝴蝶结：两只耳朵、中间的结、两条垂下的带子
      '<path d="M391 266C362 286 336 318 318 336L334 346C352 330 374 302 395 276Z" fill="url(#wgf-gold-v)" stroke="#9c7426" stroke-width="2"/>' +
      '<path d="M393 266C420 288 446 316 462 340L446 348C430 328 408 302 388 276Z" fill="url(#wgf-gold-v)" stroke="#9c7426" stroke-width="2"/>' +
      '<path d="M387 262C352 206 290 206 300 246 306 270 352 278 387 268Z" fill="url(#wgf-gold)" stroke="#9c7426" stroke-width="2.4"/>' +
      '<path d="M395 262C430 206 492 206 482 246 476 270 430 278 395 268Z" fill="url(#wgf-gold)" stroke="#9c7426" stroke-width="2.4"/>' +
      '<path d="M380 258C356 232 322 228 322 246 322 258 350 264 380 262Z" fill="#b98d2f" opacity=".55"/>' +
      '<path d="M402 258C426 232 460 228 460 246 460 258 432 264 402 262Z" fill="#b98d2f" opacity=".55"/>' +
      '<ellipse cx="391" cy="264" rx="22" ry="18" fill="url(#wgf-gold-v)" stroke="#9c7426" stroke-width="2.4"/>' +
      '<path d="M380 256Q391 250 402 256" fill="none" stroke="#fff3c2" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>' +
      '</svg>';
  }
  const motes = '<i class="pq-chest-mote m1"></i><i class="pq-chest-mote m2"></i><i class="pq-chest-mote m3"></i><i class="pq-chest-mote m4"></i>';
  const orbits = '<div class="pq-orbit pq-orbit-one" aria-hidden="true"></div><div class="pq-orbit pq-orbit-two" aria-hidden="true"></div>';
  const closedBox = () => '<span class="pq-chest wg-box" aria-hidden="true"><span class="pq-chest-plinth"></span><span class="pq-chest-glow"></span>' + boxBody('pq-chest-body') + boxLid('pq-chest-lid wg-lid-shut') + motes + '</span>';
  const openingBox = () => '<span class="pq-chest wg-box is-opening" aria-hidden="true"><span class="pq-chest-glow"></span>' + boxBody('pq-chest-body') + '<span class="pq-chest-beam"></span>' + boxLid('pq-chest-lid') + motes + '</span>';

  // ---------- 退回清单 ----------
  function refundItems(refund) {
    const items = [];
    const icon = name => '<svg class="wg-ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
    const art = (kind, id) => {
      try {
        if (kind === 'herb' && typeof global.spiritPlantArt === 'function') return global.spiritPlantArt(id, 44, 'mature');
        if (kind === 'pill' && typeof global.spiritPillArt === 'function') return global.spiritPillArt(id, { size: 44, className: 'wg-pill-art' });
      } catch (_) { /* 用文字 */ }
      return '<b class="wg-ic-text">' + (kind === 'herb' ? '草' : '丹') + '</b>';
    };
    if (num(refund.stones) > 0) items.push({ pic: icon('stone'), name: '灵石', value: num(refund.stones) });
    Object.keys(refund.herbs || {}).forEach(id => items.push({ pic: art('herb', id), name: nameOf('CROPS', HERBS, id), value: num(refund.herbs[id]) }));
    Object.keys(refund.pills || {}).forEach(id => items.push({ pic: art('pill', id), name: nameOf('PILLS', PILLS, id), value: num(refund.pills[id]) }));
    if (num(refund.jade) > 0) items.push({ pic: icon('jade'), name: '悟玉', value: num(refund.jade) });
    return items.filter(item => item.value > 0);
  }

  // ---------- 对话框 ----------
  let dialog = null, shown = false, waiting = 0;
  const CLOSED_TEXT = { eyebrow: '冬 日 礼 物', title: '一份冬日礼物', sub: '等你拆开' };
  function deerArt() {
    const url = global.SpiritPetArt && global.SpiritPetArt.url ? global.SpiritPetArt.url('deer', 1) : '';
    return url ? '<img class="wg-deer" src="' + E(url) + '" alt="瑶光鹿" decoding="async">' : '<span class="wg-deer wg-deer-text">瑶光鹿</span>';
  }
  function chapterDone(snapshot) {
    const deer = ((snapshot && snapshot.ext && snapshot.ext.ladder) || []).find(item => item.speciesId === 'deer');
    return !!deer && deer.status === 'owned';
  }
  const ECONOMY_2027_AT = 1801411200000;   // 北京时间 2027-02-01 00:00:00
  function isStarterMode(snapshot, gift) {
    const at = Number((snapshot && (snapshot.serverTime || snapshot.now || (snapshot.ext && snapshot.ext.now))) || (gift && gift.at) || Date.now());
    return Number.isFinite(at) && at >= ECONOMY_2027_AT;
  }
  function render(gift, snapshot, phase) {
    const trial = !!(snapshot && (snapshot.trial || (snapshot.ext && snapshot.ext.trial)));
    const starter2027 = isStarterMode(snapshot, gift);
    const items = refundItems(gift.refund || {}), uid = 'wg' + Date.now().toString(36);
    if (phase === 'box') {
      const head = starter2027 ? { eyebrow: '初 入 灵 契', title: '入门灵宠礼', sub: '等你开启' } : CLOSED_TEXT;
      const capSpan = starter2027 ? '瑶 光 鹿 · 入 门 灵 宠' : '瑶 光 鹿 · 冬 日 礼 物';
      const capStrong = starter2027 ? '瑶光鹿将作为入门体验灵宠免费与你结缘' : '从 12 月 11 日起，瑶光鹿送给每位同学';
      return '<section class="pq-cine pq-cine-choose is-ready wg-stage wg-stage-box">' + orbits +
        '<header class="pq-cine-head"><span class="pq-eyebrow">' + head.eyebrow + '</span><h2 id="' + uid + '-t" tabindex="-1"><b>' + head.title + '</b><em>' + head.sub + '</em></h2></header>' +
        '<button type="button" class="pq-chest-btn wg-box-btn" data-wg="open" aria-label="拆开礼物">' + closedBox() + '<span class="pq-chest-name">拆开礼物</span></button>' +
        '<div class="pq-cine-caption"><span>' + capSpan + '</span><strong>' + capStrong + '</strong><small>点礼盒，拆开看看</small></div></section>';
    }
    const granted = gift.granted !== false;
    const starter = gift.starter && (num(gift.starter.cloudgrain) || num(gift.starter.springwater))
      ? '另附云露灵谷 ×' + fmt(gift.starter.cloudgrain) + '、灵泉水 ×' + fmt(gift.starter.springwater) + '，先给它备着。' : '';
    const list = items.length ? '<section class="wg-refund" aria-labelledby="' + uid + '-r"><h3 id="' + uid + '-r">原样退回给你的</h3><ul class="wg-refund-list">' +
      items.map(item => '<li><span class="wg-refund-pic">' + item.pic + '</span><span class="wg-refund-name">' + E(item.name) + '</span><b>' + fmt(item.value) + '</b></li>').join('') +
      '</ul><p class="wg-refund-note">灵石、草药、丹药已经放回乾坤袋，悟玉回到了静修账簿。</p></section>' : '';
    const chapter = chapterDone(snapshot) ? '' : '<p class="pq-note">《瑶林寻踪》这一章为入门故事：不收灵石与悟玉、不用召唤，第一次走完照样给修为。</p>';
    const leadLine = starter2027
      ? '瑶光鹿作为入门体验灵宠免费赠予每位同学，陪你一起照料灵田、开启修行之旅。'
      : '从 12 月 11 日起，瑶光鹿送给每位同学；此前为它付出的灵石、草药、丹药、悟玉都原样退回。';
    return '<section class="pq-cine pq-cine-reveal wg-stage wg-stage-open">' + orbits +
      '<header class="pq-cine-head"><span class="pq-eyebrow">' + (starter2027 ? '入 门 灵 宠' : '冬 日 礼 物') + '</span><h2 id="' + uid + '-t" tabindex="-1"><b>瑶光鹿</b><em>' + (granted ? '与你结缘' : '一直在你身边') + '</em></h2></header>' +
      '<div class="pq-reveal-stage wg-reveal-stage"><div class="pq-reveal-casket">' + openingBox() + '</div><div class="wg-reveal-deer">' + deerArt() + '</div></div>' +
      '<p class="pq-story-text wg-line">' + leadLine + '</p>' +
      (granted ? '<p class="pq-note">它从幼年开始陪你，记得到灵宠小屋里喂食、喂水，常来摸摸它。' + starter + '</p>' : '<p class="pq-note">它早就和你结了缘，这份礼物是把以前为它付出的，原样还给你。</p>') +
      list + (trial ? '<p class="pq-note wg-trial">试玩身份本来就不扣东西，所以没有要退的；同学们看到的是同一份礼物，退回清单按各自当时实际交的列出来。</p>' : '') + chapter +
      '<div class="pq-actions">' + '<button type="button" class="pq-btn pq-btn-gold pq-btn-wide" data-wg="take">收下</button>' +
      (global.LingtianPets && typeof global.LingtianPets.openPets === 'function' ? '<button type="button" class="pq-btn pq-btn-line" data-wg="take-go">收下，去看看它</button>' : '') + '</div></section>';
  }
  function busyElsewhere() {
    const splash = doc.getElementById('game-boot-splash');
    if (splash && !splash.hidden) return true;
    if (Array.from(doc.querySelectorAll('dialog[open]')).some(node => node !== dialog)) return true;
    const cards = doc.getElementById('cards-host');
    if (cards && !cards.hidden) return true;
    return !!doc.hidden;
  }
  function close() {
    if (!dialog) return;
    try { dialog.close(); } catch (_) { /* 已经关了 */ }
    dialog.remove(); dialog = null;
  }
  function toast(text, type) { try { global.LingtianHost && global.LingtianHost.toast && global.LingtianHost.toast(text, type || 'info'); } catch (_) { /* 忽略 */ } }
  function open(gift, snapshot, engine) {
    close();
    dialog = doc.createElement('dialog');
    dialog.className = 'wg-gift';
    dialog.innerHTML = '<div class="wg-card">' + render(gift, snapshot, 'box') + '</div>';
    doc.body.appendChild(dialog);
    const titleOf = () => dialog && dialog.querySelector('.pq-cine-head h2');
    dialog.setAttribute('aria-labelledby', titleOf().id);
    // Esc 关掉也行（没点“收下”，下次进灵田还会再弹）
    dialog.addEventListener('cancel', () => { setTimeout(close, 0); });
    let taking = false;
    dialog.addEventListener('click', async event => {
      const target = event.target.closest('[data-wg]');
      if (!target || !dialog) return;
      const act = target.dataset.wg;
      if (act === 'open') {
        dialog.querySelector('.wg-card').innerHTML = render(gift, snapshot, 'open');
        dialog.setAttribute('aria-labelledby', titleOf().id);
        const focus = () => { const button = dialog && dialog.querySelector('[data-wg="take"]'); if (button) button.focus({ preventScroll: true }); };
        if (reduced()) focus(); else setTimeout(focus, 3000);
        return;
      }
      if ((act === 'take' || act === 'take-go') && !taking) {
        taking = true;
        dialog.querySelectorAll('[data-wg]').forEach(node => { node.disabled = true; });
        let ok = false;
        try { const result = engine && typeof engine.ackDeerGift === 'function' ? await engine.ackDeerGift() : null; ok = !!(result && result.ok); } catch (_) { ok = false; }
        close();
        if (!ok) toast('这次没能记上“收下”，下次进灵田还会再给你看一次。', 'info');
        if (act === 'take-go') { try { global.LingtianPets.openPets('deer'); } catch (_) { /* 忽略 */ } }
      }
    });
    try { dialog.showModal(); } catch (_) { dialog.setAttribute('open', ''); }
    const button = dialog.querySelector('[data-wg="open"]');
    if (button) button.focus({ preventScroll: true });
  }
  /** 收到一份灵宠快照：有还没“收下”的冬日礼物，就等合适的时候弹出来（这一页里只弹一次） */
  function offer(snapshot, engine) {
    const gift = snapshot && snapshot.enabled !== false && snapshot.ext && snapshot.ext.deerGift;
    if (!gift || !gift.pending || shown || waiting) return;
    let tries = 0;
    const attempt = () => {
      waiting = 0;
      if (shown) return;
      if (busyElsewhere()) { if (++tries < 150) waiting = setTimeout(attempt, 1200); return; }
      shown = true;
      open(gift, snapshot, engine);
    };
    waiting = setTimeout(attempt, 1500);
  }
  global.SpiritWinterGift = Object.freeze({ offer, open, close, get isOpen() { return !!dialog; }, get shown() { return shown; } });   // shown：这一页里弹过了（阶段 402 的活动弹窗排在它后面）
})(typeof window !== 'undefined' ? window : globalThis);
