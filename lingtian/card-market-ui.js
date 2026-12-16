/* 道藏坊市（2026-12-17 阶段 398，老师：“坊市里面的道藏交易，根据卡牌的品级进行分类和排序。同时增加一个卡牌求购的功能，和丹药一样做成买卖的形式，要有k线图。”）
 * 只负责画界面；状态、读取、下单都在 cards-ui.js（marketView、tradeSide、listingDraft、confirmation）。
 *   · 行情页：一张卡一行，写最低卖价、最高求购价、最近成交价；上面按品级分类（绝品到常品），默认按品级从高到低排，也可以按价钱、按最近成交排；
 *     每个品级先列有人挂单的卡，没人挂单的收在“还有 N 张没有人挂单”里，点开才列。
 *   · 买卖页（点一行进去）：同丹药坊市——行情数字、成交 K 线、买入／卖出下单、买卖盘口、最近成交。买入就是求购：够便宜的卖单先买下，剩下的挂着等人来卖。
 *   · 我的挂单：卖单和求购单放在一起，各带“撤回”。
 */
(function (global) {
  'use strict';
  const ORDER = ['UR', 'SSR', 'SR', 'R', 'C'];
  const SORTS = [['grade', '品级从高到低'], ['ask', '卖价从低到高'], ['bid', '求购价从高到低'], ['last', '最近成交在前']];
  const SHOWS = [['all', '全部'], ['ask', '有人在卖'], ['bid', '有人求购'], ['mine', '我有的']];
  const DEFAULT_VIEW = () => ({ rarity: 'all', sort: 'grade', show: 'all', search: '', open: {} });
  const rank = card => { const i = ORDER.indexOf(card.rarity); return i < 0 ? ORDER.length : i; };
  const quoteOf = (m, id) => (m.summary && m.summary[id]) || {};
  const quoted = q => q.ask != null || q.bid != null;

  /** 手续费照后台的算法：每一张单各自算 3%、向上取整、最低 1 灵石；同一价位有几张单按平均张数估 */
  function feeOf(ctx, price, units, orders) {
    if (ctx.marketDay || !units) return 0;
    const deals = Math.max(1, Math.min(units, orders || 1)), base = Math.floor(units / deals), more = units % deals, one = n => n ? Math.max(ctx.rules.minimumFee || 1, Math.ceil(price * n * (ctx.rules.feePercent || 3) / 100)) : 0;
    return more * one(base + 1) + (deals - more) * one(base);
  }
  /** 盘口去掉自己的单子：自己不能和自己成交，估算、自动填价都不能算进去 */
  function othersBook(ctx, kind) {
    const m = ctx.market, mine = (kind === 'asks' ? m.myListings : m.myBids) || [], own = new Map();
    mine.forEach(o => { if (o.status === 'open' && o.cardId === ctx.cardId) { const x = own.get(o.price) || { q: 0, n: 0 }; x.q += o.remaining; x.n += 1; own.set(o.price, x); } });
    return ((m.book || {})[kind] || []).map(l => { const x = own.get(l.price); return x ? { price: l.price, quantity: l.quantity - x.q, orderCount: (l.orderCount || 1) - x.n } : l; }).filter(l => l.quantity > 0);
  }
  const ownPrices = (ctx, kind) => ((kind === 'asks' ? ctx.market.myListings : ctx.market.myBids) || []).filter(o => o.status === 'open' && o.cardId === ctx.cardId).map(o => o.price);
  /** 自动填的单价：求购填别人的最低卖价，卖出填别人的最高求购价；没有就填另一边的；都没有就空着 */
  function suggest(ctx) {
    if (!ctx.cardId) return null;
    const q = quoteOf(ctx.market, ctx.cardId), best = kind => { if (ctx.market.book) { const l = othersBook(ctx, kind)[0]; return l ? l.price : null; } const p = kind === 'asks' ? q.ask : q.bid; return p == null || ownPrices(ctx, kind).includes(p) ? null : p; };
    return ctx.side === 'buy' ? best('asks') ?? best('bids') : best('bids') ?? best('asks');
  }
  /** 按现在的盘口估一下：马上能成交几张、花多少（卖：收多少），剩下的几张挂着 */
  function estimate(ctx) {
    const { draft, side } = ctx, price = Number(draft.price), quantity = Number(draft.quantity);
    if (!Number.isSafeInteger(price) || price < 1 || !Number.isSafeInteger(quantity) || quantity < 1) return null;
    const levels = othersBook(ctx, side === 'buy' ? 'asks' : 'bids').filter(l => (side === 'buy' ? l.price <= price : l.price >= price));
    let left = quantity, gross = 0, fee = 0;
    for (const level of levels) { if (!left) break; const units = Math.min(left, level.quantity); gross += units * level.price; left -= units; if (side === 'sell') fee += feeOf(ctx, level.price, units, level.orderCount); }
    return { price, quantity, now: quantity - left, gross, rest: left, freeze: side === 'buy' ? price * quantity : 0, hold: side === 'buy' ? price * left : left, fee };
  }
  function problem(ctx) {
    const { draft, side, rules } = ctx, price = Number(draft.price), quantity = Number(draft.quantity), max = rules.maximumPrice || 1000000, most = rules.maximumQuantity || 99;
    if (!ctx.cardId) return '请先选一张卡。';
    if (String(draft.price).trim() === '' || !Number.isSafeInteger(price) || price < (rules.minimumPrice || 1) || price > max) return `单价要填 1 到 ${ctx.money(max)} 的整数灵石。`;
    if (String(draft.quantity).trim() === '' || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > most) return `数量要填 1 到 ${most} 的整数。`;
    const open = list => (list || []).filter(o => o.status === 'open').length;
    const clash = ownPrices(ctx, side === 'buy' ? 'asks' : 'bids').filter(p => side === 'buy' ? p <= price : p >= price);
    if (clash.length) return side === 'buy' ? `你自己正在卖这张卡（${ctx.money(Math.min(...clash))} 灵石），不能买自己的：出价低一点，或先在“我的挂单”里撤回。` : `你自己正在求购这张卡（${ctx.money(Math.max(...clash))} 灵石），不能卖给自己：要价高一点，或先在“我的挂单”里撤回。`;
    if (side === 'buy') {
      if (price * quantity > ctx.stones) return `灵石不够：求购要先冻结 ${ctx.money(price * quantity)} 灵石，你现在有 ${ctx.money(ctx.stones)}。`;
      if (open(ctx.market.myBids) >= (rules.maximumOpenBids || 10)) return `最多同时求购 ${rules.maximumOpenBids || 10} 笔，请先撤回不需要的。`;
    } else {
      if (!ctx.own(ctx.cardId)) return '你手里没有这张卡，不能卖。';
      if (quantity > ctx.own(ctx.cardId)) return `你可以卖的只有 ${ctx.own(ctx.cardId)} 张。`;
      if (open(ctx.market.myListings) >= (rules.maximumOpenListings || 10)) return `最多同时挂 ${rules.maximumOpenListings || 10} 笔卖单，请先撤回不需要的。`;
    }
    return '';
  }

  function estimateMarkup(ctx) {
    const e = estimate(ctx), { money } = ctx, unit = '张';
    if (e && !ctx.market.book && ctx.online) return '正在读取盘口，马上算给你看……';
    if (!e) return ctx.side === 'buy' ? '填好单价和数量，这里会算出要冻结多少灵石。' : '填好单价和数量，这里会算出大约能收多少灵石。';
    const parts = ctx.side === 'buy'
      ? [e.now ? `现在就能买到 <b>${e.now}</b> ${unit}，约 <b>${money(e.gross)}</b> 灵石` : '现在没有这个价以内的卖单', e.rest ? `其余 <b>${e.rest}</b> ${unit}挂着求购，冻结 <b>${money(e.hold)}</b> 灵石（撤回就退）` : '']
      : [e.now ? `现在就能卖掉 <b>${e.now}</b> ${unit}，约收 <b>${money(e.gross - e.fee)}</b> 灵石${e.fee ? `（手续费约 ${money(e.fee)}）` : '（免手续费）'}` : '现在没有出价够的求购', e.rest ? `其余 <b>${e.rest}</b> ${unit}挂着卖，卡先存在坊市（撤回就退）` : ''];
    return parts.filter(Boolean).join('；') + '。';
  }

  // ---------- 行情页 ----------
  function cardRows(ctx) {
    const { cards, market: m, view } = ctx, words = String(view.search || '').trim().toLowerCase();
    const list = cards.filter(card => {
      const q = quoteOf(m, card.id);
      if (view.rarity !== 'all' && card.rarity !== view.rarity) return false;
      if (view.show === 'ask' && q.ask == null || view.show === 'bid' && q.bid == null || view.show === 'mine' && !ctx.own(card.id)) return false;
      return !words || (card.title + ' ' + ctx.chapterName(card)).toLowerCase().includes(words);
    }).map((card, index) => ({ card, index, q: quoteOf(m, card.id) }));
    const none = Number.MAX_SAFE_INTEGER, byGrade = (a, b) => rank(a.card) - rank(b.card);
    const compare = {
      grade: (a, b) => byGrade(a, b) || Number(quoted(b.q)) - Number(quoted(a.q)) || (a.q.ask ?? none) - (b.q.ask ?? none) || (b.q.bid ?? 0) - (a.q.bid ?? 0),
      ask: (a, b) => (a.q.ask ?? none) - (b.q.ask ?? none) || byGrade(a, b),
      bid: (a, b) => (b.q.bid ?? -1) - (a.q.bid ?? -1) || byGrade(a, b),
      last: (a, b) => (b.q.lastAt ?? 0) - (a.q.lastAt ?? 0) || byGrade(a, b),
    }[view.sort] || byGrade;
    return list.sort((a, b) => compare(a, b) || a.index - b.index);
  }
  function rowMarkup(ctx, { card, q }) {
    const { E, money, attr } = ctx, mine = ctx.own(card.id);
    const cell = (label, cls, price, note) => `<span class="dzm-cell ${cls}"><small>${label}</small><b>${price == null ? '—' : money(price)}</b><em>${note}</em></span>`;
    return `<button type="button" class="dzm-row" data-cards-action="market-open" ${attr('card-id', card.id)} data-rarity="${E(card.rarity)}" aria-label="${E(card.title)}，${E(ctx.rarity(card.rarity).name)}；${q.ask == null ? '没人卖' : `最低卖价 ${money(q.ask)} 灵石`}，${q.bid == null ? '没人求购' : `最高求购 ${money(q.bid)} 灵石`}${mine ? `，我有 ${mine} 张` : ''}；打开买卖">
      <span class="dzm-art" aria-hidden="true">${ctx.art(card)}</span>
      <span class="dzm-name"><strong>${E(card.title)}</strong><small>${E(ctx.chapterName(card))}${mine ? ` · 我有 ${mine} 张` : ''}</small></span>
      ${cell('最低卖价', 'is-ask', q.ask, q.ask == null ? '没人卖' : `${money(q.askQuantity)} 张`)}${cell('最高求购', 'is-bid', q.bid, q.bid == null ? '没人求' : `${money(q.bidQuantity)} 张`)}${cell('最近成交', 'is-last', q.last, q.last == null ? '还没有' : '灵石')}
      <span class="dzm-go" aria-hidden="true"></span></button>`;
  }
  function listMarkup(ctx) {
    const { E, view, cards, market: m } = ctx, rows = cardRows(ctx), counts = {};
    cards.forEach(card => { if (quoted(quoteOf(m, card.id))) counts[card.rarity] = (counts[card.rarity] || 0) + 1; });
    const total = Object.values(counts).reduce((a, b) => a + b, 0), present = ORDER.filter(id => cards.some(card => card.rarity === id));
    const tab = (id, label, n) => `<button type="button" class="dzm-tab" data-cards-action="market-rarity" data-rarity="${E(id)}" aria-pressed="${view.rarity === id}">${label}<i>${n || 0}</i></button>`;
    const filtered = view.show !== 'all' || String(view.search || '').trim() !== '';
    let body = '';
    if (m.unread) return `<p class="dzm-quiet" role="status">${m.unread === 'failed' ? '行情没有读到，点右上角“刷新行情”再试。' : '正在读取行情……'}</p>`;
    if (!rows.length) body = `<div class="dz-empty dz-empty-small"><h3>没有找到</h3><p>${view.show === 'ask' ? '现在没有人在卖这一类卡。想要的话，选“全部”，点一张卡挂求购。' : view.show === 'bid' ? '现在没有人求购这一类卡。' : '换个品级或关键词试试。'}</p></div>`;
    else if (view.sort !== 'grade') body = `<div class="dzm-rows">${rows.filter(row => filtered || quoted(row.q) || row.q.last != null).map(row => rowMarkup(ctx, row)).join('') || '<p class="dzm-quiet">还没有人挂单，也没有成交过。选一张卡，先挂一笔试试。</p>'}</div>`;
    else body = present.filter(id => rows.some(row => row.card.rarity === id)).map(id => {
      const all = rows.filter(row => row.card.rarity === id), shown = filtered ? all : all.filter(row => quoted(row.q)), quiet = filtered ? [] : all.filter(row => !quoted(row.q)), open = !!view.open[id];
      return `<section class="dzm-group" data-rarity="${E(id)}"><h4><span class="dz-rarity-chip" data-rarity="${E(id)}"><b>${E(id)}</b> ${E(ctx.rarity(id).name)}</span><small>${all.length} 张卡，${all.filter(row => quoted(row.q)).length} 张有人挂单</small></h4>
        <div class="dzm-rows">${shown.map(row => rowMarkup(ctx, row)).join('')}${open ? quiet.map(row => rowMarkup(ctx, row)).join('') : ''}</div>
        ${quiet.length ? `<button type="button" class="dzm-more" data-cards-action="market-more" data-rarity="${E(id)}" aria-expanded="${open}">${open ? '收起没有人挂单的' : `还有 ${quiet.length} 张没有人挂单，点开可以挂求购`}</button>` : ''}</section>`;
    }).join('');
    return `<div class="dzm-tabs" role="group" aria-label="按品级看">${tab('all', '全部品级', total)}${present.map(id => tab(id, `<b>${E(id)}</b>${E(ctx.rarity(id).name)}`, counts[id])).join('')}</div>
      <div class="dzm-tools"><div class="dzm-shows" role="group" aria-label="只看">${SHOWS.map(([id, label]) => `<button type="button" data-cards-action="market-show" data-show="${id}" aria-pressed="${view.show === id}">${label}</button>`).join('')}</div>
        <label class="dzm-sort">排序<select data-dzm-sort aria-label="排序">${SORTS.map(([id, label]) => `<option value="${id}"${view.sort === id ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
        <label class="dzm-search"><span class="dz-sr-only">找卡牌</span><input type="search" data-dzm-search value="${E(view.search || '')}" placeholder="找卡名、章节" autocomplete="off" maxlength="30"></label></div>${body}`;
  }

  // ---------- 一张卡的买卖页 ----------
  function tradeMarkup(ctx) {
    const { E, money, button, attr, market: m, side, draft, rules } = ctx, card = ctx.card, stats = m.stats || {}, book = m.book || { asks: [], bids: [] }, mine = ctx.own(card.id);
    const num = value => value == null ? '—' : Number.isInteger(value) ? money(value) : Number(value).toFixed(2);
    const stat = (label, value, note) => `<div class="dzm-stat"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`;
    const level = (kind, entry, index) => `<button type="button" class="dzm-level" data-cards-action="market-quote" ${attr('side', kind === 'ask' ? 'buy' : 'sell')} ${attr('price', entry.price)} aria-label="${kind === 'ask' ? '卖' : '求购'}${index + 1}：${money(entry.price)} 灵石，${entry.quantity} 张，填进下单框"><span>${kind === 'ask' ? '卖' : '求'}${index + 1}</span><b>${money(entry.price)}</b><em>${money(entry.quantity)} 张</em></button>`;
    const levels = (kind, list) => list.length ? list.slice(0, 5).map((entry, index) => level(kind, entry, index)) : [`<p class="dzm-quiet">${!m.book && ctx.online ? '正在读取……' : kind === 'ask' ? '没有人在卖' : '没有人求购'}</p>`];
    const review = ctx.confirmation && ctx.confirmation.type === 'trade' ? ctx.confirmation : null, issue = problem(ctx);
    const confirm = review ? `<section class="dz-confirm" role="region" aria-label="核对"><h4>${review.side === 'buy' ? '求购' : '卖出'} ${E(card.title)}</h4><p>${review.quantity} 张，每张 <strong>${money(review.price)}</strong> 灵石。</p><small>${estimateMarkup({ ...ctx, side: review.side, draft: review })}</small><div class="dz-actions">${button('confirm-trade', review.side === 'buy' ? '确认求购' : '确认卖出', '', ctx.busy, 'primary')}${button('dismiss-confirm', '再改改', '', ctx.busy)}</div></section>` : '';
    return `<button type="button" class="dzm-back" data-cards-action="market-back">全部道藏</button>
      <header class="dzm-card" data-rarity="${E(card.rarity)}"><button type="button" class="dzm-art" data-cards-action="detail" ${attr('card-id', card.id)} aria-label="研读${E(card.title)}">${ctx.art(card)}</button>
        <div><span class="dz-rarity-chip" data-rarity="${E(card.rarity)}"><b>${E(card.rarity)}</b> ${E(ctx.rarity(card.rarity).name)}</span><h4>${E(card.title)}</h4><small>${E(ctx.chapterName(card))} · 我有 ${mine} 张可用</small></div></header>
      <div class="dzm-stats">${stat('最新成交', num(stats.lastPrice), stats.lastPrice == null ? '还没有成交' : '灵石／张')}${stat('24 小时均价', num(stats.vwap24h), '按张数加权')}${stat('24 小时成交', money(stats.volume24h || 0), '张')}${stat('买卖价差', num(stats.spread), stats.spread == null ? '等两边都有报价' : '最低卖价减最高求购')}</div>
      ${ctx.chart}
      <div class="dzm-trade"><section class="dzm-order" data-side="${side}"><div class="dzm-sides" role="group" aria-label="买还是卖"><button type="button" data-cards-action="trade-side" data-side="buy" aria-pressed="${side === 'buy'}">求购</button><button type="button" data-cards-action="trade-side" data-side="sell" aria-pressed="${side === 'sell'}">卖出</button></div>
          <div class="dz-form-row"><label>单价<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="7" autocomplete="off" data-cards-draft="price" value="${E(draft.price)}" placeholder="灵石／张" aria-label="单价"></label><label>数量<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" data-cards-draft="quantity" value="${E(draft.quantity)}" aria-label="数量"></label></div>
          <p class="dzm-estimate" data-dzm-estimate>${estimateMarkup(ctx)}</p>
          ${review ? '' : button('prepare-trade', ctx.submitting ? '正在提交……' : side === 'buy' ? '核对求购' : '核对卖出', '', ctx.busy || !ctx.online, 'primary')}${ctx.tradeError && issue ? `<p class="dzm-issue" role="alert">${E(issue)}</p>` : ''}${confirm}
          <p class="dz-market-rules">${side === 'buy' ? '求购先冻结灵石；价钱合适的卖单先买下，差价退回。' : '出价够的求购单先成交，按对方出的价算。'}手续费卖家付 ${rules.feePercent || 3}%${ctx.marketDay ? '，今天集市日免收' : '，周一、三、五集市日免收'}。</p></section>
        <section class="dzm-book" aria-label="买卖盘口"><h5>买卖盘口<small>点一个价填进左边</small></h5><div class="is-ask">${levels('ask', book.asks).reverse().join('')}</div><p class="dzm-spread">${stats.spread == null ? '还没有两边报价' : `价差 ${num(stats.spread)} 灵石`}</p><div class="is-bid">${levels('bid', book.bids).join('')}</div></section></div>
      <details class="dzm-deals"${(m.trades || []).length ? '' : ' hidden'}><summary>最近成交 ${(m.trades || []).length} 笔</summary><table><thead><tr><th scope="col">时间</th><th scope="col">单价</th><th scope="col">张数</th></tr></thead><tbody>${(m.trades || []).map(deal => `<tr><td>${E(ctx.timeLabel(deal.createdAt))}</td><td>${money(deal.price)}</td><td>${deal.quantity}</td></tr>`).join('')}</tbody></table></details>`;
  }

  // ---------- 我的挂单 ----------
  function ordersMarkup(ctx) {
    const { E, money, button, attr, market: m } = ctx, all = [...(m.myListings || []).map(o => ({ ...o, side: 'sell' })), ...(m.myBids || []).map(o => ({ ...o, side: 'buy' }))].sort((a, b) => b.createdAt - a.createdAt);
    const open = all.filter(o => o.status === 'open'), done = all.filter(o => o.status !== 'open').slice(0, 12), name = o => ctx.cardTitle(o.cardId), state = { filled: '已成交', cancelled: '已撤回', expired: '已到期' };
    const row = o => { const asking = ctx.confirmation && ctx.confirmation.type === 'cancel' && ctx.confirmation.id === o.id, live = o.status === 'open';
      return `<article><div><strong><i class="dzm-side is-${o.side}">${o.side === 'buy' ? '求购' : '卖出'}</i>${E(name(o))}</strong><span>${money(o.price)} 灵石 · ${live ? `余 ${o.remaining}／${o.quantity} 张${o.side === 'buy' ? `，冻结 ${money(o.price * o.remaining)}` : ''}` : `${o.quantity} 张，${state[o.status] || '已结束'}`}</span><small>${E(ctx.timeLabel(o.createdAt))} 挂出</small></div>${live && !asking ? button('prepare-cancel', '撤回', attr('order-id', o.id) + ' ' + attr('side', o.side), ctx.busy || !ctx.online) : ''}${asking ? `<section class="dz-confirm" role="region" aria-label="确认撤回"><p>${o.side === 'buy' ? `撤回后退回 ${money(o.price * o.remaining)} 灵石。` : `撤回后 ${o.remaining} 张卡回到卡册。`}</p><div class="dz-actions">${button('confirm-cancel', '确认撤回', '', ctx.busy, 'primary')}${button('dismiss-confirm', '留着', '', ctx.busy)}</div></section>` : ''}</article>`; };
    return `<section class="dz-my-listings dzm-mine"><h4>我的挂单<span>${open.length}</span></h4>${open.length ? open.map(row).join('') : '<p class="dz-muted">没有在挂的单子</p>'}${done.length ? `<details><summary>最近结束的 ${done.length} 笔</summary>${done.map(row).join('')}</details>` : ''}</section>`;
  }

  function markup(ctx) {
    const notice = !ctx.online ? '<div class="dz-notice">离线练习不连接道友。联网并关联课程后，可以用灵石买卖卡牌。</div>' : '';
    return `<section class="dz-market dzm" data-card="${ctx.E(ctx.cardId || '')}"><div class="dz-section-title"><div><h3>道藏</h3></div>${ctx.button('refresh-market', ctx.loading ? '正在刷新…' : '刷新行情', '', ctx.loading)}</div>${notice}<div class="dzm-layout"><div class="dzm-main">${ctx.cardId && ctx.card ? tradeMarkup(ctx) : listMarkup(ctx)}</div>${ordersMarkup(ctx)}</div></section>`;
  }
  global.SpiritCardMarket = Object.freeze({ markup, estimate, estimateMarkup, problem, suggest, DEFAULT_VIEW, ORDER });
})(typeof window === 'undefined' ? globalThis : window);
