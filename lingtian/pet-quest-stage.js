/* 云间灵田 · 灵契的对话式舞台（阶段 381，2026-12-09）。
 * 老师原话：“灵宠挑战任务中，能不能把问题自然地融入背景图片中，比如放在小麒麟的头顶，就好像他在跟你对话提问一样？其它文字也要自然地融入，
 *          但是能够看清字体。你也可以增加一些动态的效果，比如动漫或者卡片插画的形式，可以参照网上的一些做法。”
 * 参照的做法：多邻国答题页（角色站一旁、题目在嘴边的气泡里、选项是下面的卡片）、视觉小说的对话画面（立绘有呼吸、台词逐字出现、点一下出全、选项依次滑入）、卡牌游戏的翻牌和发光。
 *   问心关：题目是灵宠说的话，放进它嘴边的气泡（尖角指向它的脸，按这一幕里它脸的位置算）；“出自《……》”是气泡上的小签；
 *           旁白是画面下方一条边缘渐隐的纸纹底，一句一句淡入；选项是带 A／B／C 小印的答题牌；答完，讲解回到灵宠的气泡里说。
 *   论道关：故事里写着守关者“你每打出一张道藏卡，它就问一道题”，所以题目和讲解在守关者的气泡里；灵宠在另一边陪你，答对跳一下、答错歪头。
 *   灵宠是活的：呼吸起伏、轻微摇晃、说话时点头；冬日红绒帽和图放在同一个做动画的容器里（帽子的位置用 SpiritPetHat.overlay 按图的百分比摆），跟着一起动。
 *   背景很慢地推近，飘几片花瓣、光点、气泡（按章节），数量有上限；减少动态效果时只留淡入；页面不在前台时停掉；跑不动的设备自动减掉背景动效。
 * 只管显示：按钮都由 pet-quest-ui.js 的 btn() 生成，data-pq-act、data-opt、data-card 不变；答题、计分、取题、后台接口一概不碰。
 * 用法（pet-quest-ui.js 里）：const stage = SpiritPetQuestStage.create({ root, main, scenery, btn, E, icon, cardFace, hearts, sealMark, scoreMeter });
 *   stage.story(数据)／stage.duel(数据) 给出这一页的 HTML；stage.scene(插画节点, 这一幕) 在插画里放上会动的灵宠；
 *   stage.after() 每次画完调用（排版、尖角、表情）；stage.layout() 改窗口大小时调用；stage.pause()／stage.destroy()。 */
(function (global) {
  'use strict';
  const doc = global.document;

  // ---------- 一、灵宠和守关者的脸在图上的位置 ----------
  // 四态图（pet-art/<物种>-<阶段>.webp）上“脸”（含耳朵，不含高高的鹿角、犄角尖）的框：[左, 上, 右, 下]，占画布宽、高的比例。
  // 逐张对着图量的（test/stage381/ 里有叠好框的总览图）：气泡不盖住这个框，尖角指向它，表情符号冒在它头顶。和冬日红绒帽的位置数据互不相干。
  const FACE = {
    'deer-1': [0.30, 0.27, 0.58, 0.41], 'deer-2': [0.18, 0.25, 0.47, 0.42], 'deer-3': [0.17, 0.18, 0.40, 0.37], 'deer-4': [0.17, 0.18, 0.40, 0.36],
    'cloudfox-1': [0.26, 0.32, 0.66, 0.62], 'cloudfox-2': [0.12, 0.28, 0.46, 0.56], 'cloudfox-3': [0.15, 0.22, 0.42, 0.47], 'cloudfox-4': [0.20, 0.20, 0.50, 0.47],
    'tiger-1': [0.28, 0.22, 0.70, 0.58], 'tiger-2': [0.18, 0.15, 0.50, 0.47], 'tiger-3': [0.10, 0.04, 0.42, 0.37], 'tiger-4': [0.12, 0.03, 0.48, 0.37],
    'moonhare-1': [0.22, 0.38, 0.62, 0.66], 'moonhare-2': [0.30, 0.24, 0.56, 0.45], 'moonhare-3': [0.40, 0.15, 0.58, 0.30], 'moonhare-4': [0.39, 0.12, 0.58, 0.28],
    'sproutdeer-1': [0.25, 0.43, 0.72, 0.70], 'sproutdeer-2': [0.28, 0.27, 0.62, 0.52], 'sproutdeer-3': [0.24, 0.22, 0.48, 0.45], 'sproutdeer-4': [0.33, 0.14, 0.56, 0.33],
    'dragon-1': [0.27, 0.45, 0.62, 0.68], 'dragon-2': [0.25, 0.30, 0.53, 0.52], 'dragon-3': [0.15, 0.18, 0.45, 0.42], 'dragon-4': [0.15, 0.17, 0.45, 0.42],
    'rabbit-1': [0.25, 0.42, 0.72, 0.65], 'rabbit-2': [0.25, 0.30, 0.56, 0.48], 'rabbit-3': [0.22, 0.27, 0.52, 0.47], 'rabbit-4': [0.22, 0.27, 0.52, 0.47]
  };
  // 守关者（pet-scene-art/guard/<图名>.webp，都朝右站在左边）的脸
  const GUARD_FACE = {
    crane: [0.55, 0.00, 0.88, 0.12], owl: [0.25, 0.03, 0.90, 0.38], 'thunder-tiger': [0.62, 0.02, 0.97, 0.30], 'fire-luan': [0.58, 0.04, 0.84, 0.20],
    'rock-spirit': [0.36, 0.02, 0.82, 0.30], 'moss-qilin': [0.60, 0.10, 0.90, 0.36], 'coral-crab': [0.35, 0.25, 0.75, 0.52], 'silver-ray': [0.72, 0.38, 0.97, 0.60],
    'moon-rabbit': [0.45, 0.16, 0.92, 0.45]
  };
  const FACE_DEFAULT = [0.25, 0.15, 0.65, 0.45];
  // 四态图“头和身子”的框（同 pet-art.js 的 boxes，换成比例；不含尾巴、翅膀、特效和玉台）：面板、气泡尽量不压在上面
  const BODY = {
    'cloudfox-1': [.23, .28, .68, .88], 'cloudfox-2': [.13, .29, .68, .88], 'cloudfox-3': [.16, .22, .68, .90], 'cloudfox-4': [.18, .21, .68, .90], 'moonhare-1': [.34, .34, .62, .89], 'moonhare-2': [.32, .21, .56, .89],
    'moonhare-3': [.42, .17, .67, .75], 'moonhare-4': [.42, .17, .67, .75], 'tiger-1': [.27, .22, .69, .89], 'tiger-2': [.16, .16, .77, .89], 'tiger-3': [.10, .07, .78, .90], 'tiger-4': [.15, .07, .83, .89],
    'deer-1': [.28, .16, .87, .89], 'deer-2': [.27, .09, .89, .89], 'deer-3': [.20, .02, .83, .89], 'deer-4': [.18, .02, .81, .88], 'sproutdeer-1': [.25, .38, .75, .90], 'sproutdeer-2': [.24, .23, .73, .88],
    'sproutdeer-3': [.19, .06, .75, .89], 'sproutdeer-4': [.25, .02, .75, .87], 'dragon-1': [.29, .35, .64, .89], 'dragon-2': [.25, .16, .64, .89], 'dragon-3': [.13, .02, .65, .89], 'dragon-4': [.13, .02, .65, .89],
    'rabbit-1': [.23, .27, .79, .89], 'rabbit-2': [.24, .08, .73, .89], 'rabbit-3': [.15, .05, .64, .91], 'rabbit-4': [.15, .05, .64, .91]
  };
  // 背景里飘的东西（按章节的气质）：fall 往下飘、rise 往上升、drift 横着飘；n 是电脑上的个数，手机上打六折
  const AMBIENT = {
    deer: { move: 'fall', shape: 'petal', n: 9, colors: ['#ffe3ec', '#fff8f1', '#f7cfdf'] },
    cloudfox: { move: 'drift', shape: 'fluff', n: 8, colors: ['#effff6', '#fffbe8', '#d9f4e8'] },
    tiger: { move: 'rise', shape: 'spark', n: 9, colors: ['#e7dbff', '#cbb6ff', '#fff4ff'] },
    moonhare: { move: 'rise', shape: 'ember', n: 10, colors: ['#ffd47e', '#ffb562', '#fff1cc'] },
    sproutdeer: { move: 'drift', shape: 'leaf', n: 8, colors: ['#f4e3a0', '#e3efbe', '#fff8dc'] },
    dragon: { move: 'rise', shape: 'bubble', n: 9, colors: ['#ecfcff', '#c4f1ff', '#ffffff'] },
    rabbit: { move: 'fall', shape: 'snow', n: 10, colors: ['#ffffff', '#fff4c8', '#f1d36d'] }
  };
  const POP_MS = 420, TYPE_START = 240, SENT_STEP = 300, CARD_STEP = 90;

  /** 一句一句：按句末标点（含后面跟着的右引号、右括号）切开 */
  function sentences(text) {
    const s = String(text || '').trim();
    if (!s) return [];
    const out = s.match(/[^。！？!?…]+(?:[。！？!?]+|…+)?[”’」』）)]*|[。！？!?…]+[”’」』）)]*/g) || [s];
    return out.filter(part => part.trim());
  }
  const hash = text => { let h = 2166136261; for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function create(opt) {
    const root = opt.root, main = opt.main, scenery = opt.scenery, btn = opt.btn, E = opt.E, icon = opt.icon || (() => '');
    if (!root || !main || !scenery || typeof btn !== 'function' || typeof E !== 'function') throw new Error('灵契舞台缺少参数。');
    const mqReduce = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const mqT = global.matchMedia ? global.matchMedia('(orientation: portrait)') : null;
    const mqL = global.matchMedia ? global.matchMedia('(max-height: 520px) and (orientation: landscape)') : null;
    const reduced = () => !!((mqReduce && mqReduce.matches) || root.classList.contains('pq-reduce'));
    let destroyed = false, active = false, talkTimer = 0, talkWho = '', fpsChecked = false;
    const born = new Map(), reacted = new Set(), done = new Set();
    const now = () => (global.performance && global.performance.now ? global.performance.now() : Date.now());
    /** 这一段动画开始了多久（第一次画出来时记下时刻；整页重画时接着播，不从头再来） */
    function age(key) {
      const t = now();
      if (done.has(key)) return 1e9;
      if (!born.has(key)) { born.set(key, t); if (born.size > 240) born.delete(born.keys().next().value); }
      return t - born.get(key);
    }

    // ---------- 二、文字：逐字、逐句 ----------
    /** 气泡里的话逐字出现：每个字一个 <i>，用负的延迟接着上次播到的地方；读屏读的是前面那份整句 */
    function typed(key, text, start) {
      const chars = Array.from(String(text || ''));
      const per = chars.length ? clamp(Math.round(1500 / chars.length), 9, 22) : 0;
      const total = start + chars.length * per;
      const a = age(key);
      if (reduced() || a >= total + 80 || !chars.length) return { html: '<span class="pq-st-type is-done">' + E(text) + '</span>', left: 0 };
      return { html: '<span class="pq-sr">' + E(text) + '</span><span class="pq-st-type" aria-hidden="true">' +
        chars.map((c, i) => '<i style="animation-delay:' + Math.round(start + i * per - a) + 'ms">' + E(c) + '</i>').join('') + '</span>', left: total - a };
    }
    /** 动画的状态：播完了给 is-done（不再播）；没播完给负的延迟（接着播）。base 是这一个元素自己的起点，span 是它播多久 */
    function timing(a, base, span) {
      const delay = Math.round(base - a);
      return delay + (span || 600) < 0 ? { cls: ' is-done', style: '' } : { cls: '', style: ' style="animation-delay:' + delay + 'ms"' };
    }
    /** 旁白一句一句淡入；返回 HTML 和全部出完还要多久 */
    function faded(key, parts) {
      const a = age(key);
      let i = 0;
      const html = parts.map(part => {
        if (!part || !part.text) return '';
        const inner = sentences(part.text).map(s => { const t = timing(a, i++ * SENT_STEP, 700); return '<span class="pq-st-sen' + t.cls + '"' + t.style + '>' + E(s) + '</span>'; }).join('');
        return '<p class="' + (part.cls || 'pq-st-line') + '"' + (part.focus ? ' data-pq-focus tabindex="-1"' : '') + '>' + (part.lead || '') + inner + '</p>';
      }).join('');
      return { html, left: Math.max(0, i * SENT_STEP + 600 - a) };
    }

    // ---------- 三、各块的样子 ----------
    let bubbleTalk = null;   // 这一页气泡里的字还要打多久（给“说话时点头”用）
    function narration(n) {
      if (!n) return '';
      const f = faded(n.key, n.parts);
      return '<div class="pq-st-narr' + (n.soft ? ' is-soft' : '') + (f.left <= 0 ? ' is-settled' : '') + '" data-pq-st-skip="' + E(n.key) + '">' + f.html + (n.note ? '<p class="pq-st-note">' + n.note + '</p>' : '') + '</div>';
    }
    /** 对话气泡：who＝pet（灵宠）／guard（守关者）；explain 时说的是讲解，上面留一行原题 */
    function bubble(s) {
      if (!s) return '';
      const a = age(s.key + ':pop'), popped = reduced() || a > POP_MS + 60;
      const say = s.explain ? (s.explain.text || '') : s.text;
      const t = typed(s.key + ':type', say, s.explain ? 160 : TYPE_START);
      const tags = s.src ? '<p class="pq-st-tags"><span class="pq-st-src">出自《' + E(s.src) + '》</span>' + (s.half ? '<span class="pq-half">再试一题，这题只算一半</span>' : '') + '</p>' : '';
      const verdict = s.explain ? '<p class="pq-st-verdict ' + (s.explain.correct ? 'is-right' : 'is-wrong') + '"><span class="pq-st-vmark" aria-hidden="true">' + (s.explain.correct ? icon('check') : '') + '</span><b>' + (s.explain.correct ? '答对了' : '没答对') + '</b></p>' : '';
      bubbleTalk = { who: s.who, left: t.left };
      return '<section class="pq-st-say is-' + s.who + (s.small ? ' is-small' : '') + (s.explain ? ' is-explain' : '') + (popped ? ' is-in' : '') + (t.left > 0 ? '' : ' is-typed') + '" data-pq-st-skip="' + E(s.key) + '"' +
        (popped ? '' : ' style="animation-delay:' + Math.round(-a) + 'ms"') + '>' +
        '<svg class="pq-st-tail" aria-hidden="true" focusable="false"><path class="pq-st-tail-fill"/><path class="pq-st-tail-edge"/></svg>' + tags +
        '<div class="pq-st-say-in">' + (s.explain && s.asked ? '<p class="pq-st-asked">' + E(s.asked) + '</p>' : '') + verdict +
        (say ? '<p class="pq-st-say-text"' + (s.noFocus ? '' : ' data-pq-focus tabindex="-1"') + '>' + t.html + '</p>' : '') + '</div></section>';
    }
    /** 答题牌：作答前是按钮（data-pq-act、data-opt 照旧），答完是标好对错的牌（选对的发光翻面、选错的晃一下，只播一次） */
    function answerCards(key, options, act, fb, withPlayed) {
      const a = age(key + (fb ? ':judge' : ':cards')), base = POP_MS - 60;
      const list = (options || []).map((o, i) => {
        const t = timing(a, fb ? 0 : base + i * CARD_STEP, fb ? 1300 : 500);
        const seal = '<span class="pq-st-seal" aria-hidden="true">' + String.fromCharCode(65 + i) + '</span>';
        let cls = '', mark = '';
        if (fb) {
          if (o.id === fb.correctOptionId) { cls = ' is-right' + (o.id === fb.selectedOptionId ? ' is-picked' : ''); mark = '<span class="pq-st-mark">' + icon('check') + '正确答案</span>'; }
          else if (o.id === fb.selectedOptionId) { cls = ' is-wrong is-picked'; mark = '<span class="pq-st-mark">你的选择</span>'; }
          else cls = ' is-other';
        }
        const inner = seal + '<span class="pq-st-cardtext"><span class="pq-sr">' + String.fromCharCode(65 + i) + '．</span>' + E(o.text) + '</span>' + mark;
        // 答完：动画在牌上（翻面、晃一下、扫过一道光），延迟用 --st-d 交给牌和它的光
        return '<li class="pq-st-cardli' + cls + t.cls + '"' + (fb ? '' : t.style) + '>' + (fb ? '<div class="pq-st-card' + cls + '"' + t.style.replace('animation-delay:', '--st-d:') + '>' + inner + '</div>' : btn(act, inner, { data: { opt: o.id }, cls: 'pq-st-card' })) + '</li>';
      }).join('');
      return '<div class="pq-st-answers' + (withPlayed ? ' has-played' : '') + '">' + (withPlayed || '') + '<ol class="pq-st-cards' + (fb ? ' is-judged' : '') + '" data-count="' + (options || []).length + '">' + list + '</ol></div>';
    }
    /** 故事里的选择（不是题）：同样的牌，只是没有 A／B／C 小印 */
    function choiceCards(key, options) {
      const a = age(key + ':choices');
      return '<ol class="pq-st-cards is-choices" data-count="' + options.length + '">' + options.map((o, i) => {
        const t = timing(a, SENT_STEP + i * CARD_STEP, 500);
        return '<li class="pq-st-cardli' + t.cls + '"' + t.style + '>' + btn('story-choice', '<span class="pq-st-cardtext">' + E(o.label) + '</span>', { data: { i }, cls: 'pq-st-card pq-choice' }) + '</li>';
      }).join('') + '</ol>';
    }
    function stamp(text, key, cls) {
      const t = timing(age(key + ':stamp'), 0, 900);
      return '<p class="pq-st-stamp' + (cls ? ' ' + cls : '') + t.cls + '"' + t.style + '><span>' + E(text) + '</span></p>';
    }
    function acts(html) { return html ? '<div class="pq-st-acts">' + html + '</div>' : ''; }
    function shell(kind, phase, hud, extra, say, panel, fx) {
      return '<div class="pq-st is-' + kind + '" data-pq-st="' + kind + '" data-phase="' + phase + '"' + (fx || '') + '>' + hud + (extra || '') + say + '<div class="pq-st-panel">' + panel + '</div></div>';
    }
    const fxAttrs = (react, talk) => (react ? ' data-st-react="' + E(react.key) + '|' + react.kind + '|' + (react.who || 'pet') + '"' : '') + (talk && talk.left > 0 ? ' data-st-talk="' + talk.who + '|' + Math.round(talk.left) + '"' : '');

    // ---------- 四、问心关 ----------
    function story(d) {
      const item = d.item, index = d.index, stage = d.stage, script = d.script || {}, nodes = d.nodes || [], st = d.st, play = d.play, id = item.speciesId;
      const base = 'st:' + id + ':' + index + ':' + (item.quest ? item.quest.runId : '');
      const meter = opt.scoreMeter ? opt.scoreMeter(play || (st.end ? { score: st.end.score, max: st.end.max, need: st.end.need } : null)) : '';
      const hudTop = '<div class="pq-st-plaque"><small>第' + (index + 1) + '关 · 问心</small><h2>' + E(stage.title) + '</h2></div>';
      bubbleTalk = null;
      if (st.phase === 'pre' || st.phase === 'done') {
        const hud = '<header class="pq-st-hud">' + hudTop + meter + '</header>';
        if (stage.status === 'done') {
          return shell('story', 'done', hud, '', '', narration({ key: base + ':done', parts: [{ text: '这一关已经过了。', focus: true }, { text: script.outro, cls: 'pq-st-line is-soft' }] }) +
            acts(btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-gold' })));
        }
        const note = (d.trial ? '试玩身份不限次数。' : '开始后算今天的一次（今天还能试 ' + Number(stage.triesLeft || 0) + ' 次）。') + '读到题目时答一答：第一次答对得 2 点灵契值，答错会换一题再答、答对得 1 点；灵契值到满分的 ' + d.passPct + '% 就过关。';
        return shell('story', 'pre', hud, '', '', narration({ key: base + ':pre', parts: [{ text: index === 0 ? d.intro : '翻开新的一页。', focus: true }], note: E(note) }) +
          acts(stage.triesLeft > 0 ? btn('begin', '开始', { data: { species: id, stage: index }, cls: 'pq-btn-gold pq-btn-wide' }) : '<p class="pq-warn">这一关今天的次数用完了，明天早上 6 点以后再来。</p>'));
      }
      if (st.phase === 'end') {
        const r = st.end || {}, hud = '<header class="pq-st-hud">' + hudTop + meter + '</header>', key = base + ':end:' + (r.passed ? 'pass' : 'fail');
        if (r.passed) {
          return shell('story', 'end-pass', hud, '', '', stamp('过关', key) + narration({ key, parts: [{ text: script.outro, focus: true }] }) + (d.cleared ? d.cleared(r) : '') +
            acts(btn('nav', r.cleared ? '回到本章' : '回到本章，看下一关', { data: { view: 'quest', species: id }, cls: 'pq-btn-gold pq-btn-wide' })), fxAttrs({ key, kind: 'pass' }));
        }
        const left = Number(stage.triesLeft || 0);
        return shell('story', 'end-fail', hud, '', '', narration({ key, parts: [{ text: '灵契值 ' + Number(r.score || 0) + '/' + Number(r.max || 0) + '，过关要 ' + Number(r.need || 0) + '，还差一点。再读一遍题目会换。', focus: true }] }) +
          acts((left > 0 ? btn('begin', '再读一遍（' + E(d.triesText(left)) + '）', { data: { species: id, stage: index }, cls: 'pq-btn-gold pq-btn-wide' }) : '<p class="pq-warn">这一关今天的次数用完了，明天早上 6 点以后再来。</p>') +
            btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-line' })), fxAttrs({ key, kind: 'fail' }));
      }
      // 读到一半：进度点、回看前文
      const reviewBtn = st.cursor > 0 ? btn('review', d.review ? '收起前文' : '回看前文', { cls: 'pq-btn-small pq-btn-quiet pq-st-review-btn' }) : '';
      const dots = '<p class="pq-progress" aria-label="读到第 ' + Math.min(nodes.length, st.cursor + 1) + ' 段，共 ' + nodes.length + ' 段">' + nodes.map((n, i) => '<span class="' + (i < st.cursor ? 'is-done' : i === st.cursor ? 'is-now' : '') + (n.kind === 'quiz' ? ' is-quiz' : '') + '"></span>').join('') + '</p>';
      const hud = '<header class="pq-st-hud">' + hudTop + meter + '<div class="pq-st-hud-row">' + dots + reviewBtn + '</div></header>';
      const review = st.cursor > 0 && d.review ? '<div class="pq-st-review">' + nodes.slice(0, st.cursor).map(n => n.kind === 'quiz' ? '<p class="is-soft">' + E(n.lead) + '</p>' : '<p>' + E(n.text) + '</p>').join('') + '</div>' : '';
      const node = nodes[st.cursor];
      if (st.phase === 'quiz' && st.quiz) {
        const q = st.quiz, qk = base + ':q:' + st.cursor + ':' + (q.second ? 2 : 1) + ':' + hash(q.prompt);
        const say = bubble({ key: qk, who: 'pet', src: q.cardTitle, half: q.second, text: q.prompt });
        const lead = node && node.kind === 'quiz' ? narration({ key: base + ':lead:' + st.cursor, soft: true, parts: [{ text: node.lead }] }) : '';
        return shell('story', 'quiz', hud, review, say, answerCards(qk, q.options, 'story-answer', null) + lead, fxAttrs(null, bubbleTalk));
      }
      if (st.phase === 'feedback') {
        const q = st.quiz || {}, fb = st.fb || {}, more = !fb.correct && !q.second, qk = base + ':q:' + st.cursor + ':' + (q.second ? 2 : 1) + ':' + hash(q.prompt);
        const say = bubble({ key: qk + ':fb', who: 'pet', explain: { correct: !!fb.correct, text: fb.explanation }, asked: q.prompt, src: q.cardTitle });
        const react = node && node.kind === 'quiz' ? narration({ key: qk + ':react', parts: [{ text: fb.correct ? node.right : node.wrong }] }) : '';
        return shell('story', 'feedback', hud, review, say, answerCards(qk, q.options, '', fb) + react +
          acts(more ? btn('story-second', '再试一题', { cls: 'pq-btn-gold pq-btn-wide' }) : btn('story-next', '继续', { cls: 'pq-btn-gold pq-btn-wide' })),
          fxAttrs({ key: qk + ':fb', kind: fb.correct ? 'right' : 'wrong' }, bubbleTalk));
      }
      if (!node) {
        return shell('story', 'finish', hud, review, '', narration({ key: base + ':finish', parts: [{ text: '这一段读完了，看看灵契值够不够。', focus: true }] }) + acts(btn('story-finish', '看结果', { cls: 'pq-btn-gold pq-btn-wide' })));
      }
      const nk = base + ':n:' + st.cursor;
      if (node.kind === 'choice') {
        if (st.phase === 'reply') {
          const pick = node.options[st.choice] || {};
          return shell('story', 'reply', hud, review, '', narration({ key: nk + ':reply', parts: [{ text: node.text, cls: 'pq-st-line is-soft' }, { text: pick.label, cls: 'pq-st-you', lead: '<b>你</b>' }, { text: pick.reply, focus: true }] }) +
            acts(btn('story-next', '继续', { cls: 'pq-btn-gold pq-btn-wide' })));
        }
        return shell('story', 'choice', hud, review, '', narration({ key: nk, parts: [{ text: node.text, focus: true }] }) + choiceCards(nk, node.options || []));
      }
      if (node.kind === 'quiz') {
        return shell('story', 'lead', hud, review, '', narration({ key: nk, parts: [{ text: node.lead, focus: true }] }) + acts(btn('story-fetch', '看题', { cls: 'pq-btn-gold pq-btn-wide' })));
      }
      return shell('story', 'text', hud, review, '', narration({ key: nk, parts: [{ text: node.text, focus: true }] }) + acts(btn('story-next', '继续', { cls: 'pq-btn-gold pq-btn-wide' })));
    }

    // ---------- 五、论道关 ----------
    function duel(d) {
      const item = d.item, index = d.index, stage = d.stage, script = d.script || {}, st = d.st, play = d.play, id = item.speciesId;
      const base = 'du:' + id + ':' + index + ':' + (item.quest ? item.quest.runId : '');
      bubbleTalk = null;
      const name = script.guardianName || '守关灵兽';
      const barrier = play ? '<div class="pq-barrier pq-st-barrier" role="img" aria-label="灵障 ' + Number(play.barrier) + '/' + Number(play.barrierMax) + '"><span class="pq-barrier-bar"><span style="transform:scaleX(' + Math.max(0, Math.min(1, Number(play.barrier) / Math.max(1, Number(play.barrierMax)))).toFixed(3) + ')"></span></span><b>灵障 ' + Number(play.barrier).toLocaleString('zh-CN') + '/' + Number(play.barrierMax).toLocaleString('zh-CN') + '</b></div>' : '';
      const mine = play && opt.hearts ? '<div class="pq-st-mine"><span>定力</span>' + opt.hearts(Number(play.hearts), Number(play.heartsMax)) + '</div>' : '';
      const hud = '<header class="pq-st-hud is-duel"><div class="pq-st-foe">' + (opt.sealMark ? opt.sealMark(script.seal || name.slice(-2), 'pq-st-foe-seal') : '') + '<div class="pq-st-plaque"><small>第' + (index + 1) + '关 · 论道 · ' + E(stage.title) + '</small><h2>' + E(name) + '</h2></div>' + barrier + '</div>' + mine + '</header>';
      if (st.phase === 'pre' || st.phase === 'done') {
        if (stage.status === 'done') return shell('duel', 'done', hud, '', '', narration({ key: base + ':done', parts: [{ text: '这一关已经过了。', focus: true }] }) + acts(btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-gold' })));
        const ready = item.quest.lineup.every(c => c.ready);
        const note = '规则：每回合出一张阵图里的卡，答对就削去灵障（道韵越高削得越多），答错掉一颗定力。灵障打空就过关；定力用完或卡都出完就没过。每张卡最多出两次。' + (d.trial ? '试玩身份不限次数。' : '开始后算今天的一次（今天还能试 ' + Number(stage.triesLeft || 0) + ' 次）。');
        return shell('duel', 'pre', hud, '', '', narration({ key: base + ':pre', parts: [{ text: script.intro, focus: true }], note: E(note) }) +
          acts(!ready ? '<p class="pq-warn">阵图还没备齐，先回本章看看缺哪几张。</p>' + btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-line' }) : stage.triesLeft > 0 ? btn('begin', '开始斗法', { data: { species: id, stage: index }, cls: 'pq-btn-gold pq-btn-wide' }) : '<p class="pq-warn">这一关今天的次数用完了，明天早上 6 点以后再来。</p>'));
      }
      const round = play ? Number(play.round) || 0 : 0;
      if (st.phase === 'hand' && play) {
        const say = st.taunt ? bubble({ key: base + ':taunt:' + round + ':' + hash(st.taunt), who: 'guard', text: st.taunt, small: true, noFocus: true }) : '';
        const hk = base + ':hand:' + round, a = age(hk);
        const hand = '<ul class="pq-handcards cards-host pq-cardhost pq-st-hand">' + play.hand.map((c, i) => {
          const spent = Number(c.left) <= 0, t = timing(a, 120 + i * 70, 500);
          return '<li class="' + (spent ? 'is-spent' : '') + t.cls + '"' + t.style + '>' + opt.cardFace(c.cardId, { act: 'duel-play', disabled: spent, label: '道韵 ' + Number(c.power) + '，' + (spent ? '已经出完' : '还能出 ' + Number(c.left) + ' 次') }) +
            '<p class="pq-hand-meta"><b>道韵 ' + Number(c.power) + '</b><small>' + (spent ? '已出完' : '还能出 ' + Number(c.left) + ' 次') + '</small></p></li>';
        }).join('') + '</ul>';
        const intro = round === 0 && script.intro ? narration({ key: base + ':intro', soft: true, parts: [{ text: script.intro }] }) : '';
        return shell('duel', 'hand', hud, '', say, '<h3 class="pq-hand-title pq-st-hand-title" data-pq-focus tabindex="-1">出一张卡</h3>' + hand + intro, fxAttrs(null, bubbleTalk));
      }
      const q = st.quiz || {}, qk = base + ':q:' + round + ':' + hash(q.prompt || '') + ':' + (q.cardId || '');
      const played = q.cardId ? '<div class="pq-played cards-host pq-cardhost pq-st-played">' + opt.cardFace(q.cardId, { title: q.cardTitle }) + '</div>' : '';
      if (st.phase === 'quiz' && st.quiz) {
        return shell('duel', 'quiz', hud, '', bubble({ key: qk, who: 'guard', src: q.cardTitle, text: q.prompt }), answerCards(qk, q.options, 'duel-answer', null, played), fxAttrs(null, bubbleTalk));
      }
      if (st.phase === 'feedback') {
        const fb = st.fb || {};
        const say = bubble({ key: qk + ':fb', who: 'guard', explain: { correct: !!fb.correct, text: fb.explanation }, asked: q.prompt, src: q.cardTitle });
        const hitTag = '<b class="pq-st-hit ' + (fb.correct ? 'is-right' : 'is-wrong') + '">' + (fb.correct ? '灵障 −' + Number(fb.damage || 0).toLocaleString('zh-CN') : '定力 −1') + '</b>';
        return shell('duel', 'feedback', hud, '', say, answerCards(qk, q.options, '', fb, played) + narration({ key: qk + ':line', parts: [{ text: st.line, lead: hitTag }] }) +
          acts(btn('duel-next', st.finished ? '看结果' : '下一回合', { cls: 'pq-btn-gold pq-btn-wide' })), fxAttrs({ key: qk + ':fb', kind: fb.correct ? 'right' : 'wrong', who: 'both' }, bubbleTalk));
      }
      if (st.phase === 'end') {
        const f = st.finished || {}, key = base + ':end:' + (f.passed ? 'pass' : 'fail');
        if (f.passed) return shell('duel', 'end-pass', hud, '', '', stamp('过关', key) + narration({ key, parts: [{ text: script.win, focus: true }] }) + (d.cleared ? d.cleared(f) : '') +
          acts(btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-gold pq-btn-wide' })), fxAttrs({ key, kind: 'pass' }));
        return shell('duel', 'end-fail', hud, '', '', narration({ key, parts: [{ text: script.lose || '灵力不继，改日再来。', focus: true }] }) +
          acts((Number(stage.triesLeft) > 0 && stage.status === 'open' ? btn('begin', '再来一次（' + E(d.triesText(stage.triesLeft)) + '）', { data: { species: id, stage: index }, cls: 'pq-btn-gold pq-btn-wide' }) : '<p class="pq-warn">这一关今天的次数用完了，明天早上 6 点以后再来。</p>') +
            btn('nav', '回到本章', { data: { view: 'quest', species: id }, cls: 'pq-btn-line' })), fxAttrs({ key, kind: 'fail' }));
      }
      return shell('duel', 'wait', hud, '', '', '');
    }

    // ---------- 六、插画里会动的灵宠、守关者，背景的动静 ----------
    let fig = null, figInfo = null;
    const HAT_KEY = '__pqStHat';
    function scene(node, info) {
      fig = node || null; figInfo = info || null;
      if (!fig || !info) return;
      fig.classList.add('pq-st-fig');
      const art = global.SpiritPetArt, stageNo = (Number(info.index) || 0) + 1;
      const url = art && art.url ? art.url(info.speciesId, stageNo, !!info.shadow) : '', size = art && art.size ? art.size(info.speciesId, stageNo, !!info.shadow) : null;
      let actor = fig.querySelector(':scope > .pq-actor');
      if (url && size) {
        if (!actor) {
          actor = doc.createElement('div');
          actor.className = 'pq-actor';
          actor.setAttribute('aria-hidden', 'true');
          actor.innerHTML = '<div class="pq-actor-sway"><div class="pq-actor-breathe"><div class="pq-actor-react"><div class="pq-actor-nod"><div class="pq-actor-pic"></div><div class="pq-actor-hat"></div></div></div></div></div><div class="pq-actor-fx"></div>';
          fig.insertBefore(actor, fig.querySelector(':scope > .ps-fg, :scope > .ps-fore, :scope > .ps-label'));
        }
        const key = info.speciesId + '-' + stageNo, face = FACE[key] || FACE_DEFAULT;
        actor.dataset.key = key;
        actor.style.aspectRatio = size[0] + ' / ' + size[1];
        actor.style.setProperty('--fx-x', ((face[0] + face[2]) / 2 * 100).toFixed(1) + '%');
        actor.style.setProperty('--fx-y', (face[1] * 100).toFixed(1) + '%');
        actor.style.setProperty('--fx-w', ((face[2] - face[0]) * 100).toFixed(1) + '%');
        // 玉台不跟着跳：图在脚底下面截掉（平时那一截本来就被前景的草地、沙地盖着）
        const body = BODY[key];
        actor.style.setProperty('--pq-feet-cut', body ? Math.max(0, (1 - body[3]) * 100 - 1.2).toFixed(1) + '%' : '0%');
        const pic = actor.querySelector('.pq-actor-pic'), want = 'url("' + url + '")';
        if (pic.style.backgroundImage !== want) pic.style.backgroundImage = want;
        actor.classList.toggle('is-shadow', !!info.shadow);
        dressHat(actor, info);
        fig.classList.add('has-actor');
      } else if (actor) { actor.remove(); fig.classList.remove('has-actor'); }
      // 守关者：图外面包一层做呼吸（.ps-guard 自己的位置不动，量位置时量它）
      const guard = fig.querySelector(':scope > .ps-guard');
      if (guard && !guard.querySelector('.pq-guard-anim')) {
        const wrap = doc.createElement('div');
        wrap.className = 'pq-guard-anim';
        while (guard.firstChild) wrap.appendChild(guard.firstChild);
        guard.appendChild(wrap);
      }
      ambient(fig, info);
    }
    /** 冬日红绒帽：和图在同一个做动画的容器里（.pq-actor-nod），位置是图的百分比，所以灵宠怎么动帽子就怎么动；戴不戴照 winter-hat.js 的状态 */
    function dressHat(actor, info) {
      const holder = actor && actor.querySelector('.pq-actor-hat'), hat = global.SpiritPetHat;
      if (!holder) return;
      let html = '';
      try { html = !info.shadow && hat && typeof hat.overlay === 'function' ? hat.overlay(info.speciesId, (Number(info.index) || 0) + 1, null) || '' : ''; } catch (e) { html = ''; }
      if (holder[HAT_KEY] !== html) { holder.innerHTML = html; holder[HAT_KEY] = html; }
    }
    // 表情、光屑放在文字那一层上面（不被气泡盖住），按灵宠脸的位置摆；只是一闪而过，不跟着跳
    const shellEl = root.querySelector('.pq-shell') || root;
    const fxLayer = doc.createElement('div');
    fxLayer.className = 'pq-st-fxlayer';
    fxLayer.setAttribute('aria-hidden', 'true');
    shellEl.appendChild(fxLayer);
    let unHat = null;
    if (global.SpiritPetHat && typeof global.SpiritPetHat.onChange === 'function') {
      try { unHat = global.SpiritPetHat.onChange(() => { const actor = fig && fig.querySelector(':scope > .pq-actor'); if (actor && figInfo) dressHat(actor, figInfo); }); } catch (e) { unHat = null; }
    }
    function ambient(node, info) {
      const cfg = AMBIENT[info.speciesId];
      let layer = node.querySelector(':scope > .pq-st-amb');
      if (!cfg) { if (layer) layer.remove(); return; }
      if (layer) return;
      layer = doc.createElement('div');
      layer.className = 'pq-st-amb is-' + cfg.move + ' is-' + cfg.shape;
      layer.setAttribute('aria-hidden', 'true');
      let seed = 0;
      for (const c of info.speciesId + info.index) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
      const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      let html = '';
      for (let i = 0; i < cfg.n; i++) {
        const dur = 10 + rand() * 9;
        html += '<i class="pq-st-p' + (i >= Math.ceil(cfg.n * 0.6) ? ' is-extra' : '') + '" style="--x:' + (4 + rand() * 92).toFixed(1) + '%;--y:' + (8 + rand() * 70).toFixed(1) + '%;--s:' + (0.6 + rand() * 0.8).toFixed(2) +
          ';--dx:' + Math.round(-60 + rand() * 120) + 'px;--r:' + Math.round(rand() * 360) + 'deg;--c:' + cfg.colors[i % cfg.colors.length] + ';animation-duration:' + dur.toFixed(1) + 's;animation-delay:' + (-rand() * dur).toFixed(1) + 's"></i>';
      }
      layer.innerHTML = html;
      node.insertBefore(layer, node.querySelector(':scope > .ps-label'));
    }

    // ---------- 七、排版：灵宠站哪、面板放哪、气泡放哪、尖角指哪 ----------
    function modeNow() { return mqT && mqT.matches ? 't' : mqL && mqL.matches ? 'l' : 'w'; }
    const rectOf = el => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const hits = (a, b, m) => a.l < b.r + m && a.r > b.l - m && a.t < b.b + m && a.b > b.t - m;
    const sizeOf = key => { const p = key.split(/-(?=\d)/); return global.SpiritPetArt && global.SpiritPetArt.size ? global.SpiritPetArt.size(p[0], Number(p[1])) : null; };
    const inBox = (r, f) => ({ l: r.l + f[0] * r.w, t: r.t + f[1] * r.h, r: r.l + f[2] * r.w, b: r.t + f[3] * r.h });
    const aboveWidth = (mode, S) => Math.round(mode === 't' ? S.w - 20 : Math.min(mode === 'l' ? 520 : 560, S.w * (mode === 'l' ? 0.5 : 0.44)));
    const sideWidth = (mode, S) => Math.round(mode === 't' ? S.w : mode === 'l' ? Math.min(520, S.w * 0.56) : 520);
    function layout() {
      if (!active || destroyed) return;
      const stEl = main.querySelector('.pq-page > .pq-st'), figure = scenery.querySelector(':scope > .ps-scene');
      if (!stEl || !figure || scenery.hidden) return;
      const mode = modeNow(), duelMode = stEl.dataset.pqSt === 'duel';
      stEl.dataset.mode = mode;
      const sh = rectOf(root), S = rectOf(stEl);
      if (!S.w || !S.h) return;
      const M = mode === 'w' ? 14 : 10, TAIL = mode === 'w' ? 24 : 18;
      const actor = figure.querySelector(':scope > .pq-actor'), key = actor ? actor.dataset.key : '', size = key ? sizeOf(key) : null, aspect = size ? size[0] / size[1] : 0.8;
      const hud = stEl.querySelector(':scope > .pq-st-hud'), panel = stEl.querySelector(':scope > .pq-st-panel'), say = stEl.querySelector(':scope > .pq-st-say');
      const guard = figure.querySelector(':scope > .ps-guard');
      let hudR = hud ? rectOf(hud) : null;
      const hudBottom = hudR && hudR.h ? hudR.b - S.t : 0;
      const setVar = (name, value) => figure.style.setProperty(name, value);
      // 1. 场景：手机竖着时画面在上半页，人物脚底的玉台落在 ground 一带；其余时候铺满整页
      let F = sh.h, ground = 0;
      if (mode === 't') {
        ground = Math.round(clamp(S.h * (duelMode ? 0.54 : 0.47), Math.min(S.h - 150, hudBottom + 210), S.h * 0.6));
        F = (S.t - sh.t + ground) / (1 - 0.105);
        setVar('--pq-st-fig-h', Math.round(F) + 'px');
      } else figure.style.removeProperty('--pq-st-fig-h');
      const at = (x, y, h, asp) => { const cx = sh.l + sh.w * x, b = sh.t + F * (1 - y), w = h * asp; return { l: cx - w / 2, r: cx + w / 2, t: b - h, b, w, h }; };
      const put = (who, x, y, h) => { setVar('--ps-' + who + '-x', (x * 100).toFixed(2) + '%'); setVar('--ps-' + who + '-y', (y * 100).toFixed(2) + '%'); setVar('--ps-' + who + '-h', (h / F * 100).toFixed(2) + '%'); };
      const face = FACE[key] || FACE_DEFAULT, body = BODY[key] || [0.15, 0.1, 0.85, 0.9];
      // 2. 人物的位置和高度
      let pet, ph;
      if (!duelMode) {
        let x, y;
        if (mode === 't') {
          // 竖屏：灵宠靠右站，宽不超过屏宽的四成多（老虎、狐狸这种宽的也给气泡留出脸左边的地方），头顶留一点空
          y = 0.105; ph = clamp(Math.min(ground - hudBottom - 46, S.w * 0.44 / aspect), 110, 560);
          x = 1 - (ph * aspect / 2 + 6) / sh.w;
        }
        else if (mode === 'l') { x = 0.83; y = 0.03; ph = Math.min(F * 0.74, sh.w * 0.3 / aspect); }
        else { x = 0.785; y = 0.03; ph = Math.min(F * 0.64, sh.w * 0.36 / aspect); }
        // 电脑、手机横着：气泡放在头顶，先量它要多高，灵宠矮一点给它让地方（最矮到舞台的四成多）
        if (mode === 'w' && say) {
          const need = measure(say, aboveWidth(mode, S)) + TAIL + M + 6, feetY = sh.t + F * (1 - y);
          ph = Math.max(Math.min(ph, (feetY - (S.t + need)) / (1 - face[1])), S.h * (mode === 'l' ? 0.52 : 0.46));
        }
        put('pet', x, y, ph); pet = at(x, y, ph, aspect);
      } else {
        const gAsp = guard ? guardAspect(guard) : 0.7;
        let g, p;
        if (mode === 't') {
          // 竖屏论道：守关者头顶要给气泡留地方（气泡最多留 150px 高，再长就在气泡里滚动）
          const sayH = say ? Math.min(measure(say, S.w - 20), 170) : 80, roomTop = hudBottom + 8 + sayH + TAIL + 6, room = ground - hudBottom - 10;
          const gBottom = F * (1 - 0.14) - (S.t - sh.t);
          g = [0.25, 0.14, Math.max(90, Math.min(room * 0.74, S.w * 0.42 / gAsp, gBottom - roomTop))]; p = [0.75, 0.105, Math.min(room * 0.78, S.w * 0.4 / aspect)];
        }
        else if (mode === 'l') { g = [0.115, 0.06, Math.min(F * 0.5, sh.w * 0.2 / gAsp)]; p = [0.885, 0.04, Math.min(F * 0.52, sh.w * 0.19 / aspect)]; }
        else { g = [0.123, 0.076, Math.min(F * 0.48, sh.w * 0.23 / gAsp)]; p = [0.875, 0.046, Math.min(F * 0.52, sh.w * 0.24 / aspect)]; }
        put('guard', g[0], g[1], g[2]); put('pet', p[0], p[1], p[2]);
        ph = p[2]; pet = at(p[0], p[1], p[2], aspect);
      }
      if (actor) { actor.style.height = Math.round(ph) + 'px'; actor.style.width = Math.round(ph * aspect) + 'px'; }
      const petBody = inBox(pet, body);
      const foe = guard ? rectOf(guard) : null;
      const foeBody = foe ? { l: foe.l + foe.w * 0.06, r: foe.r - foe.w * 0.04, t: foe.t + foe.h * 0.02, b: foe.b } : null;
      // 3. 面板：电脑和横屏在灵宠左边（论道在两位中间），竖屏在画面下方
      let col = null;
      if (mode === 't') {
        const feet = Math.max(pet.t + body[3] * pet.h, foe ? foe.t + foe.h * 0.9 : 0) - S.t;
        stEl.style.setProperty('--st-pt', Math.round(Math.min(feet + 6, S.h - 150)) + 'px');
        stEl.style.removeProperty('--st-pl'); stEl.style.removeProperty('--st-pw');
      } else {
        let left, right;
        if (!duelMode) { left = clamp(S.w * 0.035, 12, 56); right = petBody.l - S.l - Math.max(14, S.w * 0.02); }
        else { left = (foeBody ? foeBody.r - S.l : S.w * 0.25) + 10; right = petBody.l - S.l - 10; }
        let width = Math.min(duelMode ? 760 : 700, right - left);
        if (width < 300) { width = Math.min(S.w - 2 * M, 300); left = clamp(duelMode ? (left + right - width) / 2 : Math.min(left, right - width), M, S.w - M - width); }
        else if (duelMode) left += (right - left - width) / 2;
        stEl.style.setProperty('--st-pl', Math.round(left) + 'px'); stEl.style.setProperty('--st-pw', Math.round(width) + 'px'); stEl.style.removeProperty('--st-pt');
        col = { l: S.l + left, r: S.l + left + width };
      }
      stEl.style.removeProperty('--st-ptop');
      stEl.classList.remove('is-flow');
      // 4. 气泡：说话的是谁、脸在哪；两个候选（头顶上、脸朝着的那一侧），挑不压脸、不压面板、不用滚动的那个
      if (!say) return;
      const byGuard = say.classList.contains('is-guard') && !!foe;
      const faceR = byGuard ? inBox(foe, GUARD_FACE[guardKey(guard)] || FACE_DEFAULT) : inBox(pet, face);
      const speakerBody = byGuard ? foeBody : petBody, facing = byGuard ? 1 : -1;
      // 头顶最高处：鹿角、耳朵、犄角（“头和身子”框的上沿），戴着红绒帽时算到帽尖；放在头顶的气泡不压它们
      let crown = Math.min(faceR.t, speakerBody.t);
      const hatEl = !byGuard && actor ? actor.querySelector('.pq-actor-hat .wh-hat') : null;
      if (hatEl) { const hr = rectOf(hatEl); if (hr.h) crown = Math.min(crown, hr.t); }
      if (hud) hudR = rectOf(hud);   // 面板的宽度变了，顶上的小牌（和面板同宽）可能折成两行：重新量
      const blocks = [];   // 不能压的：顶栏、面板（竖屏问心关的面板会让到气泡下面，不算）
      const panelMoves = mode === 't' && !duelMode;
      if (hudR && hudR.h) blocks.push(hudR);
      if (panel && !panelMoves) { const p = rectOf(panel); if (p.h > 2) blocks.push(p); }
      const soft = [];     // 尽量不压的：另一位的身子
      if (byGuard) soft.push(petBody); else if (foeBody) soft.push(foeBody);
      const box = { l: S.l + M, t: S.t + M, r: S.r - M, b: panelMoves ? S.b - Math.min(220, S.h * 0.3) : S.b - M };
      const cands = [], order = mode === 't' && !byGuard ? ['side', 'above'] : ['above', 'side'];
      const clip = (c, top, bottom) => {   // 和气泡同高的东西挡在横向上：气泡收窄到它外面
        for (const o of blocks.concat(soft)) {
          if (!(o.t < bottom && o.b > top)) continue;
          if (facing < 0) { if (o.r <= faceR.l + 4 && o.r > c.l && o.l < c.l + 40) c.l = o.r + 8; else if (o.l >= c.l && o.l < c.r && o.l > faceR.r) c.r = o.l - 8; }
          else { if (o.l >= faceR.r - 4 && o.l < c.r && o.r > c.r - 40) c.r = o.l - 8; else if (o.r <= c.r && o.r > c.l && o.r < faceR.l) c.l = o.r + 8; }
        }
        c.w = c.r - c.l;
        return c;
      };
      // 候选一：头顶上（往它看的方向偏一点）
      {
        const w = Math.min(aboveWidth(mode, S), box.r - box.l), cx = (faceR.l + faceR.r) / 2, anchor = crown - Math.max(10, TAIL * 0.6);
        const l = clamp(facing < 0 ? cx - w * 0.64 : cx - w * 0.36, box.l, box.r - w);
        const c = clip({ kind: 'above', l, r: l + w, anchor }, anchor - 160, anchor);
        if (c.w >= 200) cands.push(fit(Object.assign(c, { h: measure(say, c.w) })));
      }
      // 候选二：脸的一侧
      {
        const anchor = (faceR.t + faceR.b) / 2;
        const c = facing < 0 ? { kind: 'side', r: faceR.l - TAIL, l: Math.max(box.l, faceR.l - TAIL - sideWidth(mode, S)), anchor } : { kind: 'side', l: faceR.r + TAIL, r: Math.min(box.r, faceR.r + TAIL + sideWidth(mode, S)), anchor };
        clip(c, anchor - 60, anchor + 60);
        if (c.w >= 180) cands.push(fit(Object.assign(c, { h: measure(say, c.w) })));
      }
      function fit(c) {
        // 竖直方向能用的一段：不碰顶栏、面板；头顶上的不低过脸
        let lo = box.t, hi = box.b, blocked = false;
        for (const o of blocks) {
          if (!(c.l < o.r + 6 && c.r > o.l - 6)) continue;
          if (o.b <= c.anchor + 4) lo = Math.max(lo, o.b + 8);
          else if (o.t >= c.anchor - 4) hi = Math.min(hi, o.t - 8);
          else blocked = true;
        }
        if (c.kind === 'above') hi = Math.min(hi, c.anchor);
        const room = hi - lo, h = Math.max(0, Math.min(c.h, room));
        const t = c.kind === 'above' ? hi - h : clamp(c.anchor - c.h * 0.7, lo, Math.max(lo, hi - h));
        const r = { l: c.l, r: c.r, t, b: t + h };
        let bad = (c.h - h) * 3 + (blocked ? 5000 : 0) + (room < 90 ? 2000 : 0);
        if (hits(r, faceR, 2)) bad += 3000;
        for (const o of soft) if (hits(r, o, 0)) bad += 80;
        if (hits(r, { l: speakerBody.l, r: speakerBody.r, t: faceR.b, b: speakerBody.b }, -10)) bad += 30;   // 压到身子
        if (hits(r, { l: speakerBody.l, r: speakerBody.r, t: crown, b: faceR.t }, -6)) bad += 6;              // 压到鹿角、耳朵尖、帽子：差一点点
        if (c.kind === 'above') bad += Math.max(0, faceR.t - (t + h) - 60) * 0.25;                          // 头顶上的气泡离脸太远（鹿角、兔耳朵很高）：尖角太长，不如放在脸旁边
        if (c.kind !== order[0]) bad += 12;                                                                  // 这种屏幕上优先的放法
        return Object.assign(c, { t, shown: h, cut: c.h - h, bad });
      }
      cands.sort((a, b) => (a.bad - b.bad) || (order.indexOf(a.kind) - order.indexOf(b.kind)));
      let best = cands[0];
      // 手机横着（矮屏）一律、电脑上实在放不下时：气泡放在文字那一栏的顶上（顶上小牌下面），面板接在它下面，尖角横着伸向脸
      if (col && (mode === 'l' || !best || best.bad >= 2000)) { flow(); return; }
      if (global.SpiritPetQuestStage && global.SpiritPetQuestStage.debug) say.dataset.debug = JSON.stringify(cands.map(c => ({ k: c.kind, l: Math.round(c.l), w: Math.round(c.w), t: Math.round(c.t), h: Math.round(c.h), cut: Math.round(c.cut), bad: Math.round(c.bad) })).concat([{ face: [faceR.l, faceR.t, faceR.r, faceR.b].map(Math.round) }]));
      if (!best) { say.classList.add('is-free'); return; }
      say.classList.remove('is-free');
      say.style.left = Math.round(best.l - S.l) + 'px';
      say.style.top = Math.round(best.t - S.t) + 'px';
      say.style.width = Math.round(best.w) + 'px';
      say.style.maxHeight = best.cut > 1 ? Math.max(90, Math.round(best.shown)) + 'px' : '';
      say.classList.toggle('is-scroll', best.cut > 1);
      say.dataset.place = best.kind;
      const sayB = best.t + say.offsetHeight;
      tail(say, { l: best.l, t: best.t, r: best.l + best.w, b: sayB }, faceR);
      // 竖屏问心关：气泡长到人物脚下时，面板接在气泡下面（人物和画面不动）
      if (panelMoves) stEl.style.setProperty('--st-pt', Math.round(Math.max(parseFloat(stEl.style.getPropertyValue('--st-pt')) || 0, sayB - S.t + 12)) + 'px');
      function flow() {
        let l = col.l, r = col.r;
        if (facing < 0) r = Math.min(r, faceR.l - TAIL); else l = Math.max(l, faceR.r + TAIL);
        if (r - l < 220) { l = col.l; r = col.r; }
        const w = r - l, tags = say.querySelector('.pq-st-tags') ? 14 : 4;
        const top = (hudR && hudR.h && hudR.l < r && hudR.r > l ? hudR.b : S.t) + 8 + tags;
        const h = measure(say, w);
        let need = 0;
        if (panel) { const keep = panel.style.maxHeight; panel.style.maxHeight = 'none'; need = Math.min(panel.scrollHeight, say.classList.contains('is-explain') ? 96 : mode === 'l' ? 132 : 220); panel.style.maxHeight = keep; }
        const shown = Math.min(h, Math.max(84, S.b - 8 - need - 10 - top));
        say.classList.remove('is-free');
        say.style.left = Math.round(l - S.l) + 'px'; say.style.top = Math.round(top - S.t) + 'px'; say.style.width = Math.round(w) + 'px';
        say.style.maxHeight = shown < h - 1 ? Math.round(shown) + 'px' : '';
        say.classList.toggle('is-scroll', shown < h - 1);
        say.dataset.place = 'flow';
        stEl.classList.add('is-flow');
        stEl.style.setProperty('--st-ptop', Math.round(top - S.t + shown + 12) + 'px');
        tail(say, { l, t: top, r: l + w, b: top + say.offsetHeight }, faceR);
      }
    }
    function measure(el, w) {
      const keepW = el.style.width, keepH = el.style.maxHeight;
      el.style.width = Math.round(w) + 'px'; el.style.maxHeight = 'none';
      const h = el.offsetHeight;
      el.style.width = keepW; el.style.maxHeight = keepH;
      return h;
    }
    function guardKey(guard) { const img = guard.querySelector('img'), m = img && /guard\/([a-z-]+)\.webp/.exec(img.getAttribute('src') || ''); return m ? m[1] : ''; }
    function guardAspect(guard) { const k = guardKey(guard), s = global.SpiritPetSceneArt && k ? global.SpiritPetSceneArt.size('guard', k) : null; return s ? s[0] / s[1] : 0.7; }
    /** 画尖角：底边在气泡朝脸的那一边上，尖儿停在脸外 6px；稍微弯一点，像漫画里的对话框 */
    function tail(say, box, face) {
      const svg = say.querySelector('.pq-st-tail');
      if (!svg) return;
      const w = box.r - box.l, h = box.b - box.t;
      const fx = clamp((box.l + box.r) / 2, face.l - 6, face.r + 6), fy = clamp((box.t + box.b) / 2, face.t - 6, face.b + 6);
      const tip = { x: fx - box.l, y: fy - box.t };
      // 哪一条边朝着脸
      const dx = tip.x < 0 ? -tip.x : tip.x > w ? tip.x - w : 0, dy = tip.y < 0 ? -tip.y : tip.y > h ? tip.y - h : 0;
      const R = 22, half = clamp(Math.min(w, h) * 0.08, 8, 13);
      let b1, b2, side;
      if (dy >= dx && tip.y > h) { side = 'bottom'; const x = clamp(tip.x, R + half, w - R - half); b1 = { x: x - half, y: h - 3 }; b2 = { x: x + half, y: h - 3 }; }
      else if (dy >= dx && tip.y < 0) { side = 'top'; const x = clamp(tip.x, R + half, w - R - half); b1 = { x: x + half, y: 3 }; b2 = { x: x - half, y: 3 }; }
      else if (tip.x > w) { side = 'right'; const y = clamp(tip.y, R + half, h - R - half); b1 = { x: w - 3, y: y + half }; b2 = { x: w - 3, y: y - half }; }
      else { side = 'left'; const y = clamp(tip.y, R + half, h - R - half); b1 = { x: 3, y: y - half }; b2 = { x: 3, y: y + half }; }
      // 尖儿离底边太近（脸几乎贴着气泡）时往外伸一点，至少 12px
      const mid = { x: (b1.x + b2.x) / 2, y: (b1.y + b2.y) / 2 };
      let vx = tip.x - mid.x, vy = tip.y - mid.y, len = Math.hypot(vx, vy);
      if (len < 12) { const n = side === 'bottom' ? [0, 1] : side === 'top' ? [0, -1] : side === 'right' ? [1, 0] : [-1, 0]; vx = n[0] * 14; vy = n[1] * 14; len = 14; }
      const cap = say.dataset.place === 'above' ? 66 : say.dataset.place === 'flow' ? 120 : 52;   // 尖角最长：脸离得远（鹿角、兔耳朵很高）时尖儿朝着脸、停在半路
      if (len > cap) { vx *= cap / len; vy *= cap / len; len = cap; }
      const t = { x: mid.x + vx, y: mid.y + vy };
      const bend = Math.min(10, len * 0.18), nx = -vy / len * bend, ny = vx / len * bend;
      const c1 = { x: (b1.x + t.x) / 2 + nx, y: (b1.y + t.y) / 2 + ny }, c2 = { x: (b2.x + t.x) / 2 + nx * 0.4, y: (b2.y + t.y) / 2 + ny * 0.4 };
      const f = n => n.toFixed(1);
      const d = 'M' + f(b1.x) + ' ' + f(b1.y) + ' Q' + f(c1.x) + ' ' + f(c1.y) + ' ' + f(t.x) + ' ' + f(t.y) + ' Q' + f(c2.x) + ' ' + f(c2.y) + ' ' + f(b2.x) + ' ' + f(b2.y);
      svg.querySelector('.pq-st-tail-fill').setAttribute('d', d + ' Z');
      svg.querySelector('.pq-st-tail-edge').setAttribute('d', d);
      say.dataset.tail = side;
      say.style.setProperty('--st-ox', f(mid.x) + 'px'); say.style.setProperty('--st-oy', f(mid.y) + 'px');
    }

    // ---------- 八、动作：说话点头、答对跳一下、答错歪头、光屑 ----------
    function talk(who, ms) {
      clearTimeout(talkTimer);
      const el = who === 'guard' ? scenery.querySelector('.ps-scene > .ps-guard') : scenery.querySelector('.ps-scene > .pq-actor');
      scenery.querySelectorAll('.is-talking').forEach(n => { if (n !== el) n.classList.remove('is-talking'); });
      if (!el || reduced() || ms <= 0) { if (el) el.classList.remove('is-talking'); talkWho = ''; return; }
      el.classList.add('is-talking'); talkWho = who;
      talkTimer = setTimeout(() => { el.classList.remove('is-talking'); talkWho = ''; }, Math.min(ms, 4000));
    }
    function stopTalk() { clearTimeout(talkTimer); scenery.querySelectorAll('.is-talking').forEach(n => n.classList.remove('is-talking')); talkWho = ''; }
    const EMOTE = {
      right: '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d="M24 41s-15-8.6-15-19.4A8.3 8.3 0 0 1 24 16a8.3 8.3 0 0 1 15 5.6C39 32.4 24 41 24 41z" fill="#ff8a8a" stroke="#fff7ef" stroke-width="3" stroke-linejoin="round"/><path d="M16 21.5a4.4 4.4 0 0 1 4-3.6" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".85"/></svg>',
      pass: '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d="M24 4l5.6 12.2 13.3 1.5-9.9 9 2.8 13.1L24 33.2l-11.8 6.6 2.8-13.1-9.9-9 13.3-1.5z" fill="#ffd970" stroke="#fff7df" stroke-width="3" stroke-linejoin="round"/></svg>',
      wrong: '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="19" fill="#fffdf5" stroke="#8aa2c8" stroke-width="3"/><path d="M18.6 19a5.6 5.6 0 1 1 8.2 5c-2 1.1-2.8 2.2-2.8 4.4" stroke="#4d6a9a" stroke-width="3.6" stroke-linecap="round" fill="none"/><circle cx="24" cy="34.2" r="2.4" fill="#4d6a9a"/></svg>',
      fail: '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="19" fill="#fffdf5" stroke="#9aa6b8" stroke-width="3"/><circle cx="16" cy="25" r="2.8" fill="#5d6b80"/><circle cx="24" cy="25" r="2.8" fill="#5d6b80"/><circle cx="32" cy="25" r="2.8" fill="#5d6b80"/></svg>'
    };
    const keep = () => !!(global.SpiritPetQuestStage && global.SpiritPetQuestStage.keepFx);   // 出连拍图时让表情、光屑留着（只给测试页用）
    function react(kind, who) {
      const actor = scenery.querySelector('.ps-scene > .pq-actor'), guard = scenery.querySelector('.ps-scene > .ps-guard');
      if (!actor) return;
      const good = kind === 'right' || kind === 'pass';
      const cls = good ? 'is-happy' : 'is-puzzled';
      const motion = !reduced();
      if (motion) {
        actor.classList.remove('is-happy', 'is-puzzled');
        void actor.offsetWidth;   // 重新触发动画
        actor.classList.add(cls);
        if (!keep()) setTimeout(() => actor.classList.remove(cls), 1300);
        if (who === 'both' && guard && good) { guard.classList.remove('is-hit'); void guard.offsetWidth; guard.classList.add('is-hit'); setTimeout(() => guard.classList.remove('is-hit'), 700); }
      }
      const a = actor.getBoundingClientRect(), sr = shellEl.getBoundingClientRect(), f = FACE[actor.dataset.key] || FACE_DEFAULT;
      if (!a.width) return;
      // 冒在脸的右上角（灵宠朝左看，气泡在左边、上边，右上角空着）
      const fx = a.left + f[2] * a.width - sr.left, fy = a.top + f[1] * a.height - sr.top, cx = a.left + (f[0] + f[2]) / 2 * a.width - sr.left;
      const size = Math.round(clamp(a.width * 0.2, 34, 58));
      const em = doc.createElement('span');
      em.className = 'pq-st-emote is-' + kind;
      em.style.cssText = 'left:' + Math.round(fx - size * 0.3) + 'px;top:' + Math.round(fy - size * 0.9) + 'px;width:' + size + 'px;height:' + size + 'px';
      em.innerHTML = EMOTE[kind] || '';
      fxLayer.appendChild(em);
      if (!keep()) setTimeout(() => em.remove(), 1700);
      if (good && motion && !root.classList.contains('pq-st-lite')) {
        const n = kind === 'pass' ? 12 : 8;
        for (let i = 0; i < n; i++) {
          const p = doc.createElement('i');
          const ang = (i / n) * Math.PI * 2 + Math.random() * 0.5, dist = 46 + Math.random() * 40;
          p.className = 'pq-st-spark';
          p.style.cssText = 'left:' + Math.round(cx) + 'px;top:' + Math.round(fy) + 'px;--tx:' + Math.round(Math.cos(ang) * dist) + 'px;--ty:' + Math.round(Math.sin(ang) * dist * 0.8 - 18) + 'px;animation-delay:' + Math.round(Math.random() * 120) + 'ms';
          fxLayer.appendChild(p);
          if (!keep()) setTimeout(() => p.remove(), 1100);
        }
      }
    }

    // ---------- 九、每次画完：排版、点头、表情 ----------
    function after() {
      if (destroyed) return;
      const stEl = main.querySelector('.pq-page > .pq-st');
      const was = active;
      active = !!stEl && !scenery.hidden;
      root.classList.toggle('pq-st-active', active);
      if (was !== active) { try { global.dispatchEvent(new Event('lingtian:layer')); } catch (_) { /* 没有灵田宿主时不用管 */ } }   // release-1211：舞台开、关时告诉灵田重新摆提示（让开或先收起，关了接着出）
      scenery.classList.toggle('pq-st-scenery', active);
      if (!active) { if (was) stopTalk(); return; }
      stEl.parentElement.classList.add('pq-st-on');
      layout();
      const r = stEl.dataset.stReact;
      if (r) { const [key, kind, who] = r.split('|'); if (!reacted.has(key)) { reacted.add(key); if (reacted.size > 120) reacted.delete(reacted.values().next().value); react(kind, who); } }
      const t = stEl.dataset.stTalk;
      if (t) { const [who, ms] = t.split('|'); if (who !== talkWho || !talkTimer) talk(who, Number(ms)); }
      else if (talkWho) stopTalk();
      probe();
    }
    /** 跑不动的设备（软件渲染、老手机）：开场时看一秒的帧率，低于 30 帧就把背景动效（推近、飘落）去掉，只留人物和文字的动作 */
    function probe() {
      if (fpsChecked || reduced()) return;
      fpsChecked = true;
      const forced = global.SpiritPetQuestStage && global.SpiritPetQuestStage.lite;
      if (forced === true || forced === false) { root.classList.toggle('pq-st-lite', forced); return; }
      if (!global.requestAnimationFrame) return;
      let frames = 0, start = 0;
      const tick = t => {
        if (!start) start = t;
        frames++;
        if (t - start < 1200) { global.requestAnimationFrame(tick); return; }
        if (doc.hidden) { fpsChecked = false; return; }
        if (frames / ((t - start) / 1000) < 30) root.classList.add('pq-st-lite');
      };
      global.requestAnimationFrame(tick);
    }
    // 点气泡、旁白：逐字、逐句的一下出全
    root.addEventListener('click', event => {
      const box = event.target.closest && event.target.closest('[data-pq-st-skip]');
      if (!box || event.target.closest('button, a, input')) return;
      const key = box.dataset.pqStSkip;
      [key, key + ':pop', key + ':type', key + ':cards'].forEach(k => done.add(k));
      box.classList.add('is-settled', 'is-typed', 'is-in');
      if (box.classList.contains('pq-st-say')) { stopTalk(); main.querySelectorAll('.pq-st-cardli').forEach(n => n.classList.add('is-done')); }
    });
    const onVisible = () => root.classList.toggle('pq-st-paused', !!doc.hidden);
    doc.addEventListener('visibilitychange', onVisible);
    if (doc.fonts && doc.fonts.addEventListener) doc.fonts.addEventListener('loadingdone', () => { if (active) layout(); });
    // 守关者的图晚到（网慢、第一次见）：没到以前量不出它多宽，手牌那一栏会摆到它身上；图一到就重摆一次（阶段 402）
    scenery.addEventListener('load', event => { if (active && event.target.closest && event.target.closest('.ps-guard')) layout(); }, true);
    function pause() { stopTalk(); fxLayer.textContent = ''; }
    function destroy() {
      destroyed = true; stopTalk();
      doc.removeEventListener('visibilitychange', onVisible);
      try { unHat && unHat(); } catch (e) { /* 忽略 */ }
      fxLayer.remove();
    }
    return { story, duel, scene, after, layout, pause, destroy };
  }

  global.SpiritPetQuestStage = { create, FACE, GUARD_FACE, lite: 'auto' };
})(typeof globalThis !== 'undefined' ? globalThis : window);
