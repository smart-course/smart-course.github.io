/* 教师备注（课堂完整版投屏页：习经章节页、政经讲解版；2026-12-04 阶段 371）
 * 老师：“课堂完整版每道题目增加一个“教师备注”的选项，可以跟学生版的“我的备注”一样让教师进行记录。”
 *   · 每道题下面一个“教师备注”（同学生页“我的备注”：点开写字、自动保存）。投屏时一律收起；有备注的题，按钮上有一个金色小圆点。
 *     哪些算“一道题”、题号怎么写，同学生页（live-student.js 的 caseQuestions／conceptQuestions），只是从投屏页的写法里找：
 *     习经——课堂投票前测、后测，客观题（材料归纳、四步台阶、论据卡、纠错诊断、小资料、出门测……），辩论和圆桌的小投票，方案推演各轮，
 *       证据—理论配对、迁移任务，核心研讨题 Q4；
 *     政经——每个概念的先猜一猜、辨一辨、用一用（变一变单独一条）、一句话说清，小资料闯关三题，迁移任务，辩论赛三项，深度思考，出门测各题，课后思考。
 *   · 保存：本机一份（localStorage，键 classlive-tnote:课程:页面，每题 { 文字 t, 改动时刻 at, 已同步 s, 题目名 title, 先后 seq }）；
 *     另外同步到云端（ck_tnote_save／ck_tnote_list，只有教师账号能读写，见 tools/cloudbase-pg-20261204-试讲复原与教师备注.sql），换电脑也能看到：
 *     打开本页时读一次云端（回到这个标签页时再读一次），哪边改得晚用哪边；停笔 1.2 秒后传上去。
 *     后台还没执行这份 SQL、没有登录教师工作台时只存本机，不报错（说明写在备注框下面），以后打开本页自动补传。
 *   · 试讲模式里也能写（live-trial.js 不隔离 classlive-tnote:），照常存本机；试讲时不连云端，退出试讲以后打开本页自动同步。
 *   · 导出：左下角“课堂”控件里的“备注”——本页有几条，“导出本页”“导出本课程”（Word，格式同网站别的导出：宋体、两端对齐、弯引号），也可以导出纯文本。
 *     本课程＝这台电脑上记过的各页和云端的合在一起。
 *   · 学生页不加载本脚本，学生页和学生版的源码里都没有教师备注。
 * 2026-12-10（阶段 383）老师：“大屏游戏的卡片下面也要有‘教师备注’。”——游戏卡片（PK 对决、辩论赛、随机抢答、限时闯关、机制图闯关、
 *   经营沙盘、分组讨论、情境猜谜、猜词游戏；12-10 阶段 386 加经营游戏 · 向新之城）最下面也有一个“教师备注 · 玩法名”，题号“案例号:game.玩法”（见下面的 gameItems）；
 *   大屏打开以后，右下角一枚半透明的“备注”小钮，点开只读地看这张卡片的备注（见下面“大屏开着时”）。
 */
(function () {
  'use strict';
  const config = window.CLASS_LIVE_CONFIG;
  if (!config || config.provider === 'off' || config.provider === 'offline' || !window.ClassLive) return;
  const CONCEPT = config.kind === 'concept-html';
  const unit = config.unit || window.ClassLive.unitOf();
  if (!unit || !/^[a-z]{2,8}\d{2}$/.test(unit) || !config.course) return;
  const TRIAL = Boolean(window.ClassTrial && window.ClassTrial.on);
  let backend = null;
  if (!TRIAL) { try { backend = window.ClassLive.create(config); } catch (error) { backend = null; } }
  const SQL = 'tools/cloudbase-pg-20261204-试讲复原与教师备注.sql';
  const PREFIX = `classlive-tnote:${config.course}:`;
  const KEY = PREFIX + unit;
  const COURSE_NAME = { 'xjp-economy': '习近平经济思想概论', 'political-economy': '马克思主义政治经济学', 'fin-default': '金融违约纠纷案例研习', 'judicial-finance': '司法金融案例与法律文书撰写' }[config.course] || config.course;
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const short = (value, n) => (value.length > n ? `${value.slice(0, n)}…` : value);
  const hhmm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const missing = (problem) => /PGRST202|42883|Could not find the function|未知的后台函数/.test(String((problem && problem.message) || problem));
  const denied = (problem) => /42501|只有教师|permission|只有教师账号/.test(String((problem && problem.message) || problem));
  const one = (value) => (Array.isArray(value) ? value[0] : value) || {};

  // ---------- 本机记录 ----------
  const readBook = (key) => { try { const v = JSON.parse(localStorage.getItem(key) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (error) { return {}; } };
  let book = readBook(KEY);
  const saveBook = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (error) { /* 存不下：只在本次打开有效 */ } };
  const hasText = (entry) => Boolean(entry && String(entry.t || '').trim());

  // ---------- 找出本页的题 ----------
  // 每道题：{ key, title, el（题目所在的块）, put（把备注放进去） }
  function caseItems() {
    const out = [];
    const caseOf = (el) => {
      const own = el.getAttribute('data-prepost') || el.getAttribute('data-poll-id');
      if (own) return own.replace('case-', '');
      const section = el.closest('[id^="case-"]');
      return (section && (section.id.match(/^case-(\d{2})/) || [])[1]) || '';
    };
    const add = (el, key, name, prompt, put) => { if (el && /^\d{2}:/.test(key)) out.push({ el, key, title: `案例 ${key.slice(0, 2)} · ${name}${prompt ? `：${short(prompt, 40)}` : ''}`, put: put || ((box) => el.appendChild(box)) }); };
    $$('section.classroom-poll[data-poll-id]').forEach((s) => add(s, `${caseOf(s)}:${s.dataset.pollItem || 'pre'}`, '课堂投票 · 前测', textOf(s.querySelector('.interaction-heading h3'))));
    $$('section.ix-prepost[data-prepost]').forEach((s) => add(s, `${caseOf(s)}:${s.dataset.postItem || 'post'}`, '课堂投票 · 后测', textOf(s.querySelector('.interaction-heading h3, h3'))));
    $$('[data-quiz][data-quiz-key]').forEach((el) => add(el, el.dataset.quizKey, el.dataset.quizTitle || '客观题', textOf(el.querySelector('.quiz-q')).replace(/^(单选|多选|判断|连线|选 \d+ 张)/, '')));
    const VOTE = { 'debate-pre': '辩论赛 · 辩前投票', 'debate-post': '辩论赛 · 辩后投票', 'debate-side': '辩论赛 · 选立场', 'rt-role': '我代表的角色', 'biz-role': '经营沙盘 · 我加入的角色组', 'rt-vote': '表决' };
    $$('[data-vote-key]').forEach((el) => { const id = el.dataset.voteKey.split(':')[1] || ''; add(el, el.dataset.voteKey, VOTE[id] || '小投票', textOf(el.querySelector('h4'))); });
    $$('section.ix-match[data-match]').forEach((s) => add(s, `${caseOf(s)}:match`, s.closest('[data-transfer]') ? '迁移任务 · 小案例' : '证据—理论配对', textOf(s.querySelector('h3'))));
    $$('[data-transfer-choice]').forEach((el) => add(el, `${caseOf(el)}:transfer-k`, '迁移任务 · 选一选', textOf(el.querySelector('h3, h4, p'))));
    $$('article.sim-round[data-sim-round]').forEach((el) => add(el, `${caseOf(el)}:sim-${el.getAttribute('data-sim-round')}`,
      `${el.closest('[data-roundtable]') ? '圆桌会议 · 议程' : '方案推演'} ${el.getAttribute('data-sim-round')}`, textOf(el.querySelector('h4'))));
    $$('article.question-item[id^="case-"]').forEach((el) => {
      const m = el.id.match(/^case-(\d{2})-q0*(\d+)$/);
      if (!m) return;
      const body = el.querySelector(':scope > div:not(.question-number)') || el;
      add(el, `${m[1]}:q${m[2]}`, `核心研讨题 Q${m[2]}`, textOf(el.querySelector('.question-prompt, h3')), (box) => body.appendChild(box));
    });
    return out;
  }
  function conceptItems() {
    const out = [];
    const add = (el, key, title, put) => { if (el) out.push({ el, key, title, put: put || ((box) => el.appendChild(box)) }); };
    const promptOf = (el) => short(textOf(el.querySelector('legend, .cl-prompt, .quiz-q, h3, h4')).replace(/^(单选|多选|判断)/, ''), 40);
    const conceptOf = (el) => { const page = el.closest('section.page[data-label]'); return page ? page.dataset.label : ''; };
    // 学生实时结果（.lv）和辩论结果（.dbr）紧跟在题后面时，备注放在它们后面
    const after = (el) => (box) => { let ref = el; while (ref.nextElementSibling && ref.nextElementSibling.matches('.lv, .dbr')) ref = ref.nextElementSibling; ref.insertAdjacentElement('afterend', box); };
    const STEP = { discover: '先猜一猜', check: '辨一辨', apply: '用一用' };
    $$('[data-key]').forEach((el) => {
      const key = el.dataset.key;
      const m = key.match(/^(k\d+)\.(discover|check|apply)$/);
      if (m) {
        const step = el.closest('section.cl-step');
        add(el, key, `${conceptOf(el)} · ${STEP[m[2]]}：${promptOf(el)}`, step ? (box) => step.appendChild(box) : null);
        const challenge = m[2] === 'apply' && el.querySelector('.cl-challenge');
        if (challenge) add(challenge, `${m[1]}.challenge`, `${conceptOf(el)} · 变一变：${promptOf(challenge)}`);
      } else if (key === 'transfer') add(el, key, `迁移任务：${promptOf(el)}`);
      else if (key === 'debate.pre') add(el, key, '辩论赛 · 辩前投票', after(el));
      else if (key === 'debate.cards') add(el, key, '辩论赛 · 论据卡', after(el));
      else if (key === 'debate.post') add(el, key, '辩论赛 · 辩后投票', after(el));
    });
    $$('textarea[data-cl-text]').forEach((t) => {
      const m = (t.dataset.clText || '').match(/^(k\d+)\.explain$/);
      const step = t.closest('section.cl-step');
      if (m && step) add(t, `${m[1]}.explain`, `${conceptOf(t)} · 一句话说清`, (box) => step.appendChild(box));
    });
    $$('[data-quiz][data-quiz-key]').forEach((el) => { if (/^\d{2}:tk-\d+$/.test(el.dataset.quizKey)) add(el, el.dataset.quizKey, `${el.dataset.quizTitle || '小资料'}：${promptOf(el)}`); });
    $$('.cl-aha[data-aha]').forEach((el) => add(el, 'aha', `深度思考：${promptOf(el)}`));
    $$('.cl-exit .cl-exit-item').forEach((el, i) => {
      const legend = el.querySelector('legend') ? el.querySelector('legend').cloneNode(true) : null;
      if (legend) legend.querySelectorAll('.cl-exit-tag').forEach((tag) => tag.remove());
      add(el, `exit.${i}`, `课后自修 · 出门测第 ${i + 1} 题：${short(textOf(legend), 40)}`);
    });
    $$('[data-essay]').forEach((el) => { if (el.tagName !== 'SCRIPT') add(el, 'essay', '课后思考'); });
    return out;
  }
  // ---------- 大屏游戏的卡片（2026-12-10 阶段 383）----------
  // 老师（2026-12-10）：“大屏游戏的卡片下面也要有‘教师备注’。”——每张游戏卡片最下面一个“教师备注 · 玩法名”：样子、存法（本机＋云端）、
  //   投屏时收起、只有老师看得到、试讲时只存本机，都同题目下面的；卡片里原有的题目备注（辩论三项、分组讨论的议程、小资料三题……）照旧，题号不变。
  //   哪些卡片（两门课课堂完整版上实际有的）：PK 对决（擂台抢答、时间轴排排站、因果链拼图、数据猜猜猜）、辩论赛、随机抢答（材料归纳）、
  //   限时闯关（小资料分析）、机制图闯关、经营沙盘、分组讨论、情境猜谜、猜词游戏。弹幕小问题不算（不是大屏游戏）。
  //   题号：两门课都写“案例号:game.玩法”——NN:game.pk-arena／pk-timeline／pk-chain／pk-numbers、NN:game.debate、NN:game.rush、NN:game.quest、
  //   NN:game.mech、NN:game.biz、NN:game.disc、NN:game.puzzle、NN:game.words、NN:game.city（经营游戏 · 向新之城，2026-12-10 阶段 386）；同一案例同一种玩法有第二块时加 -2。只看案例号和玩法：
  //   页面重新生成、卡片挪了位置都不变；和题目的题号（NN:q1、k1.check、debate.pre……）不会重名；符合后台 ck_tnote_save 原有的题号格式（不用改 SQL）。
  //   放在卡片自己的边框里、最后面：抢答、闯关开局前题目是遮着的（live-acts.js 的 .act-veil），卡片的备注在遮着的部分外面，开局前也看得到。
  function gameItems() {
    const out = [];
    const here = (unit.match(/^case(\d{2})$/) || [])[1] || '';   // 政经一页一个案例
    const caseNo = (el, names) => {
      for (const name of names) { const v = el && el.getAttribute(name); if (/^\d{2}$/.test(v || '')) return v; }
      return here;
    };
    // 卡片的标题：卡片自己的标题；政经“情境猜谜”“猜词游戏”的标题在这一页的页头上
    const headOf = (...roots) => {
      for (const root of roots) {
        if (!root) continue;
        const h = root.matches('section.page') ? root.querySelector('.page-head h2')
          : root.querySelector('.interaction-heading h3, .pk-box-head h3, [data-debate-motion], :scope > h3');
        if (h && textOf(h)) return textOf(h);
      }
      return '';
    };
    const count = new Map();
    const add = (el, nn, kind, name, head) => {
      if (!el || !/^\d{2}$/.test(nn || '')) return;
      let key = `${nn}:game.${kind}`;
      const n = (count.get(key) || 0) + 1;
      count.set(key, n);
      if (n > 1) key += `-${n}`;
      const what = !head ? name : head.startsWith(name) ? short(head, 48) : `${name} · ${short(head, 40)}`;
      out.push({ el, key, game: name, base: kind.split('-')[0], title: `${CONCEPT ? '' : `案例 ${nn} · `}${what}`, put: (box) => el.appendChild(box) });
    };
    $$('[data-pk][data-pk-type]').forEach((el) => add(el, caseNo(el, ['data-practice']), `pk-${String(el.dataset.pkType || '').replace(/[^a-z]/g, '') || 'pk'}`, 'PK 对决', headOf(el)));
    $$('[data-debate]').forEach((el) => add(el, caseNo(el, ['data-practice', 'data-case']), 'debate', '辩论赛', headOf(el)));
    $$('[data-act="rush"]').forEach((el) => add(el, caseNo(el, ['data-act-case']), 'rush', '随机抢答', headOf(el)));
    $$('[data-act="quest"]').forEach((el) => add(el, caseNo(el, ['data-act-case']), 'quest', '限时闯关', headOf(el)));
    $$('[data-mech-board]').forEach((board) => {   // 政经：整块 [data-mq-root]（机制图连同闯关看板）；习经：机制图下面的闯关看板
      const el = board.closest('[data-mq-root]') || board;
      add(el, caseNo(board, ['data-case']), 'mech', '机制图闯关', headOf(el.matches('[data-mq-root]') ? el : board.closest('[data-mechanism]')));
    });
    $$('[data-biz][data-practice]').forEach((el) => add(el, caseNo(el, ['data-practice']), 'biz', '经营沙盘', headOf(el)));
    $$('[data-city][data-practice]').forEach((el) => add(el, caseNo(el, ['data-practice']), 'city', '经营游戏', headOf(el)));   // 经营游戏 · 向新之城（2026-12-10 阶段 386）
    $$('[data-discuss][data-practice]').forEach((el) => add(el, caseNo(el, ['data-practice']), 'disc', '分组讨论', headOf(el)));
    $$('section.ix-puzzle, .cl-pz').forEach((el) => add(el, caseNo(el, ['data-practice']), 'puzzle', '情境猜谜', headOf(el, el.closest('section.page'))));
    $$('[data-wgx]').forEach((el) => add(el, caseNo(el, ['data-wgx']), 'words', '猜词游戏', headOf(el, el.closest('section.page'))));
    return out;
  }
  const seen = new Set();
  const items = (CONCEPT ? conceptItems() : caseItems()).concat(gameItems())
    .filter((it) => /^[A-Za-z0-9][A-Za-z0-9:._-]{0,47}$/.test(it.key) && !seen.has(it.key) && seen.add(it.key))
    .sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  items.forEach((it, i) => { it.seq = i + 1; it.title = it.title.slice(0, 160); });
  // 2026-12-10（阶段 383）多了游戏卡片，后面题目的先后号会往后挪：本机记录里的先后号按现在的排法改过来（导出时排序用；不算改动，不重新上传）
  items.forEach((it) => { const e = book[it.key]; if (e && typeof e === 'object' && e.seq !== it.seq) e.seq = it.seq; });

  // ---------- 样式 ----------
  const style = document.createElement('style');
  style.dataset.readable = 'panel';
  style.textContent = `
  .tn-note { margin: 10px 0 2px; text-align: right; clear: both; }
  .tn-note > summary { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 12px; box-sizing: border-box; border: 1px dashed rgba(35,101,95,.5); border-radius: 999px;
    background: #f7fbf8; color: #23655f; font: 700 13px/1.4 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; cursor: pointer; list-style: none; user-select: none; }
  .tn-note > summary::-webkit-details-marker { display: none; }
  .tn-note > summary svg { width: 14px; height: 14px; }
  .tn-note > summary:hover { border-style: solid; background: #eaf4ef; }
  .tn-note > summary i { display: none; width: 8px; height: 8px; border-radius: 50%; background: #d39a2c; box-shadow: 0 0 0 2px rgba(211,154,44,.22); }
  .tn-note.has-note > summary { border-style: solid; border-color: rgba(35,101,95,.6); }
  .tn-note.has-note > summary i { display: inline-block; }
  .tn-note[open] > summary { border-style: solid; background: #e3f0ea; }
  .tn-note-body { margin-top: 8px; padding: 10px 12px; border: 1px solid rgba(35,101,95,.25); border-radius: 10px; background: #fbfdfb; text-align: left; }
  .tn-note-body b { display: block; margin-bottom: 6px; color: #23655f; font: 700 12.5px/1.5 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .tn-note textarea { display: block; box-sizing: border-box; width: 100%; min-height: 84px; padding: 8px 10px; border: 1.5px solid rgba(35,101,95,.28); border-radius: 8px; background: #fff;
    color: #201c18; font: 15px/1.65 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; resize: vertical; }
  .tn-note textarea:focus { outline: none; border-color: #23655f; box-shadow: 0 0 0 3px rgba(35,101,95,.14); }
  .tn-note-state { margin: 6px 0 0; color: #6d6259; font: 12.5px/1.5 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .tn-note-state.is-warn { color: #a4492d; }
  .rm-bar .tn-pop { position: absolute; right: 0; bottom: calc(100% + 10px); z-index: 8; display: grid; gap: 8px; min-width: 280px; padding: 11px 13px;
    border: 1.5px solid rgba(168, 128, 60, .42); border-radius: 14px; background: linear-gradient(180deg, rgba(255, 255, 255, .92) 0%, rgba(251, 247, 239, .86) 100%);
    -webkit-backdrop-filter: blur(28px) saturate(190%); backdrop-filter: blur(28px) saturate(190%);
    box-shadow: 0 22px 48px -6px rgba(32, 22, 10, .25), 0 8px 18px -3px rgba(32, 22, 10, .14), 0 2px 0 rgba(154, 118, 58, .24), inset 0 1.5px 0 rgba(255, 255, 255, .98), inset 0 -2px 0 rgba(154, 118, 58, .15); font-weight: 600; line-height: 1.5; white-space: normal;
    opacity: 0; transform: translateY(8px) scale(.97); transform-origin: right bottom; pointer-events: none;
    transition: opacity .2s cubic-bezier(.22, 1, .36, 1), transform .22s cubic-bezier(.22, 1, .36, 1); }
  .rm-bar .tn-pop::before { content: ""; position: absolute; inset: -1.5px; padding: 1.8px; border-radius: inherit; pointer-events: none;
    background: conic-gradient(from var(--cl-beam), transparent 0deg 34deg, #f0be4a 80deg, #fffdf4 92deg, #d89b2d 106deg, transparent 142deg 216deg, #3ab09e 262deg, #e8fff9 274deg, transparent 318deg 360deg);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
    animation: cl-beam-spin 5.8s linear infinite paused; }
  .rm-bar .tn-pop.is-open::before { animation-play-state: running; }
  .rm-bar .tn-pop::after { content: ""; position: absolute; left: 0; right: 0; top: 100%; height: 14px; }
  .rm-bar .tn-pop.is-open { opacity: 1; transform: none; pointer-events: auto; }
  .rm-bar .tn-pop[hidden] { display: none; }
  .rm-bar .tn-pop p { margin: 0; color: #524940; font-size: 12.5px; }
  .rm-bar .tn-pop strong { color: #8c6218; }
  .rm-bar .tn-pop div { display: flex; flex-wrap: wrap; gap: 6px; }
  .rm-bar .tn-pop button { border: 1px solid rgba(36, 30, 22, .12); background: rgba(255, 255, 255, .66); color: #2b251f; }
  .rm-bar .tn-pop button:hover { background: rgba(255, 255, 255, .96); border-color: rgba(164, 114, 34, .42); }
  .rm-bar [data-tn-menu].has-note::after { content: ""; display: inline-block; width: 6px; height: 6px; margin-left: 4px; border-radius: 50%; background: #c68d28; vertical-align: 1px; }
  /* 游戏卡片的备注（阶段 383）：按钮上带玩法名；大屏开着时右下角的“备注”小钮和只读的备注（备注框抬高到大屏底部按钮那一行上面，不挡按钮） */
  .tn-note > summary .tn-game { font-weight: 600; opacity: .88; }
  .tn-stage-pill { position: fixed; z-index: 2147483300; right: 16px; bottom: 14px; display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 12px;
    box-sizing: border-box; border: 1px solid rgba(255,255,255,.3); border-radius: 999px; background: rgba(20,17,24,.55); color: rgba(255,244,224,.85);
    font: 700 13px/1.3 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; cursor: pointer; opacity: .5; transition: opacity .15s ease, background .15s ease; }
  .tn-stage-pill:hover, .tn-stage-pill:focus-visible, .tn-stage-pill[aria-expanded="true"] { opacity: 1; background: rgba(20,17,24,.92); }
  .tn-stage-pill svg { width: 14px; height: 14px; }
  .tn-stage-pill i { width: 7px; height: 7px; border-radius: 50%; background: #ffd98a; box-shadow: 0 0 0 2px rgba(255,217,138,.25); }
  .tn-stage-pill[hidden], .tn-stage-pop[hidden] { display: none; }
  .tn-stage-pop { position: fixed; z-index: 2147483300; right: 16px; bottom: 96px; width: min(400px, calc(100vw - 32px)); max-height: min(50vh, 520px); overflow-y: auto; box-sizing: border-box;
    padding: 10px 14px 12px; border: 1px solid rgba(255,217,138,.3); border-radius: 12px; background: rgba(32,28,24,.96); box-shadow: 0 12px 32px rgba(0,0,0,.45); color: #fff4e0;
    font: 600 13px/1.6 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; text-align: left; }
  .tn-stage-pop header { display: flex; align-items: baseline; gap: 8px; }
  .tn-stage-pop header b { color: #ffd98a; white-space: nowrap; }
  .tn-stage-pop header span { flex: 1; min-width: 0; color: rgba(255,255,255,.7); font-size: 12.5px; }
  .tn-stage-pop header button { border: 0; padding: 0 2px; background: none; color: #d9cbb4; font-size: 20px; line-height: 1; cursor: pointer; }
  .tn-stage-pop h5 { margin: 10px 0 2px; color: #e7c98c; font-size: 12.5px; }
  .tn-stage-pop p { margin: 0; color: #fff; font-weight: 500; font-size: 15px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
  .tn-stage-pop footer { margin-top: 10px; color: rgba(255,255,255,.55); font-size: 12px; }
  @media print { .tn-note:not(.has-note), .rm-bar .tn-pop, .tn-stage-pill, .tn-stage-pop { display: none !important; } }`;
  document.head.appendChild(style);

  // ---------- 每道题下面的备注框 ----------
  const PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
  let cloud = TRIAL ? 'trial' : backend ? 'wait' : 'local';   // trial 试讲中、wait 正在连、ok 已连上、nosql 后台没更新、login 没登录教师工作台、local 只存本机、error 连不上
  let syncedAt = 0;
  const stateText = (it) => {
    const e = book[it.key];
    if (cloud === 'trial') return '试讲中：备注照常保存在这台电脑上，退出试讲以后再同步到云端。';
    if (cloud === 'nosql') return `只存在这台电脑上：云端还没开通（后台还没执行 ${SQL}）。`;
    if (cloud === 'login') return '只存在这台电脑上：没有登录教师工作台。登录以后打开本页，会自动同步到云端。';
    if (cloud === 'local' || cloud === 'error') return '已保存在这台电脑上；暂时连不上云端，过一会儿再同步。';
    if (!e || !String(e.t || '').length) return '只给老师看，学生页没有。停笔后自动保存，并同步到云端（换电脑也能看到）。';
    return e.s ? `已保存，已同步到云端${syncedAt ? `（${hhmm(syncedAt)}）` : ''}。` : '已保存在这台电脑上，正在同步到云端……';
  };
  function paintItem(it) {
    const e = book[it.key];
    it.box.classList.toggle('has-note', hasText(e));
    if (document.activeElement !== it.area && it.area.value !== String((e && e.t) || '')) it.area.value = String((e && e.t) || '');
    it.state.textContent = stateText(it);
    it.state.classList.toggle('is-warn', ['nosql', 'login', 'error'].includes(cloud));
  }
  const paintAll = () => { items.forEach(paintItem); paintMenu(); };
  items.forEach((it) => {
    const box = document.createElement('details');
    box.className = 'tn-note';
    box.setAttribute('data-ix', '');
    box.dataset.tnote = it.key;
    // 游戏卡片（阶段 383）：按钮上写明是哪个游戏的备注（卡片里还有题目自己的“教师备注”），提示语换成组织游戏的
    if (it.game) box.classList.add('is-game');
    box.innerHTML = `<summary title="只给老师看的备注（学生页没有）">${PEN}教师备注${it.game ? `<span class="tn-game"> · ${esc(it.game)}</span>` : ''}<i aria-hidden="true"></i></summary>`
      + `<div class="tn-note-body"><b>${esc(it.title)}</b><textarea rows="3" maxlength="4000" placeholder="${it.game ? '只给老师看：这个游戏怎么组织、开局前要讲清的规则、时间怎么控制、下次想改的地方……（停笔后自动保存）'
        : '只给老师看：讲到这道题要提醒的点、学生容易错在哪、下次上课想改的地方……（停笔后自动保存）'}"></textarea>`
      + '<p class="tn-note-state" aria-live="polite"></p></div>';
    // 点击、按键、输入都不传给页面（页面自己的“点空白翻页”“方向键翻页”、作答的自动保存都不会碰到备注）
    ['click', 'keydown', 'keyup', 'input', 'change'].forEach((type) => box.addEventListener(type, (event) => event.stopPropagation()));
    it.box = box;
    it.area = box.querySelector('textarea');
    it.state = box.querySelector('.tn-note-state');
    it.area.addEventListener('input', () => {
      book[it.key] = { t: it.area.value, at: Date.now(), s: 0, title: it.title, seq: it.seq };
      saveBook();
      paintItem(it);
      paintMenu();
      later();
    });
    try { it.put(box); } catch (error) { console.warn('[教师备注]', it.key, error); }
    paintItem(it);
  });
  // 题目块被页面脚本整块重画时，备注框会跟着没了：隔几秒看一次，没了就放回去
  setInterval(() => items.forEach((it) => { if (!it.box.isConnected) { try { it.put(it.box); } catch (error) { /* 题目块也没了 */ } } }), 4000);

  // ---------- 云端同步 ----------
  let timer = 0;
  let syncing = false;
  const later = () => { clearTimeout(timer); timer = setTimeout(push, 1200); };
  const adopt = (note) => {
    book[note.item] = { t: String(note.body || ''), at: Number(note.at) || Date.now(), s: 1, title: note.title || (book[note.item] && book[note.item].title) || '', seq: Number(note.seq) || 0 };
  };
  async function push() {
    if (!backend || !['ok', 'wait'].includes(cloud) || syncing) { paintAll(); return; }
    syncing = true;
    try {
      const dirty = Object.keys(book).filter((key) => book[key] && !book[key].s);
      for (const key of dirty) {
        const e = book[key];
        const res = one(await backend.rpc('ck_tnote_save', { p_course: config.course, p_unit: unit, p_item: key, p_title: e.title || '', p_seq: Number(e.seq) || 0,
          p_body: String(e.t || ''), p_at: Number(e.at) || Date.now() }));
        const now = book[key];
        if (res.status === 'ok' && now && now.at === e.at) { now.s = 1; syncedAt = Date.now(); }
        else if (res.status === 'stale' && res.note && (!now || now.at === e.at)) { adopt(res.note); syncedAt = Date.now(); }   // 别的电脑后来又改过：用云端那一条
      }
      cloud = 'ok';
      saveBook();
    } catch (problem) {
      cloud = missing(problem) ? 'nosql' : denied(problem) ? 'login' : 'error';
      if (cloud === 'error') console.warn('[教师备注] 同步没有完成', problem);
    } finally {
      syncing = false;
    }
    paintAll();
    if (cloud === 'ok' && Object.keys(book).some((key) => book[key] && !book[key].s)) later();   // 同步时又改了：再传一次
  }
  async function pull() {
    if (!backend || TRIAL) { paintAll(); return; }
    try {
      const session = await backend.session().catch(() => null);
      if (!session || session.anonymous) { cloud = 'login'; paintAll(); return; }
      const res = one(await backend.rpc('ck_tnote_list', { p_course: config.course, p_unit: unit }));
      const notes = Array.isArray(res.notes) ? res.notes : [];
      const remote = new Map(notes.map((n) => [n.item, n]));
      remote.forEach((note, key) => {
        const e = book[key];
        const editing = items.some((it) => it.key === key && document.activeElement === it.area);
        if (!e || (Number(note.at) > Number(e.at) && !editing)) adopt(note);   // 云端的比本机新（另一台电脑改过）
      });
      Object.keys(book).forEach((key) => { if (book[key] && book[key].s && !remote.has(key)) book[key].s = 0; });   // 云端没有这一条：补传
      cloud = 'ok';
      syncedAt = Date.now();
      saveBook();
    } catch (problem) {
      cloud = missing(problem) ? 'nosql' : denied(problem) ? 'login' : 'error';
      if (cloud === 'error') console.warn('[教师备注] 读云端没有完成', problem);
    }
    paintAll();
    if (cloud === 'ok') push();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !TRIAL) { book = { ...readBook(KEY), ...book }; pull(); } });
  window.addEventListener('storage', (event) => {   // 同一台电脑另一个标签页改了这一页的备注
    if (event.key !== KEY) return;
    const fresh = readBook(KEY);
    Object.keys(fresh).forEach((key) => { if (!book[key] || Number(fresh[key].at) > Number(book[key].at)) book[key] = fresh[key]; });
    paintAll();
  });

  // ---------- 导出（左下角“课堂”控件里的“备注”） ----------
  const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十'];
  const unitLabel = (u) => {
    const ch = u.match(/^ch(\d+)$/);
    if (ch) return `第${CN[Number(ch[1])] || Number(ch[1])}章`;
    const cs = u.match(/^case(\d+)$/);
    return cs ? `案例 ${cs[1]}` : u;
  };
  const stamp = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  const pageTitle = () => textOf(document.querySelector('h1')) || document.title || unitLabel(unit);
  // 本课程各页的备注：这台电脑上记过的 ＋ 云端的（哪边改得晚用哪边）
  async function courseNotes() {
    const pages = new Map();
    const take = (u, key, e) => {
      if (!hasText(e)) return;
      const list = pages.get(u) || new Map();
      const old = list.get(key);
      if (!old || Number(e.at) > Number(old.at)) list.set(key, e);
      pages.set(u, list);
    };
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) { const u = k.slice(PREFIX.length); const b = u === unit ? book : readBook(k); Object.keys(b).forEach((key) => take(u, key, b[key])); }
      }
    } catch (error) { /* 读不了本机记录 */ }
    let note = '';
    if (backend && !TRIAL && cloud !== 'nosql') {
      try {
        const res = one(await backend.rpc('ck_tnote_list', { p_course: config.course, p_unit: null }));
        // 2026-12-09 工作台的“课堂备注”（live-rnotes.js）也存在这张表里，页面名写 room00：在工作台另外导出，这里不要
        (res.notes || []).filter((n) => !/^room\d\d$/.test(n.unit)).forEach((n) => take(n.unit, n.item, { t: n.body, at: n.at, title: n.title, seq: n.seq }));
      } catch (problem) { note = missing(problem) ? '（云端还没开通，只导出了这台电脑上的）' : '（没连上云端，只导出了这台电脑上的）'; }
    } else note = TRIAL ? '（试讲中不连云端，只导出了这台电脑上的）' : '（只导出了这台电脑上的）';
    return { pages, note };
  }
  const order = (list) => Array.from(list.entries()).sort((a, b) => (Number(a[1].seq) || 0) - (Number(b[1].seq) || 0) || (a[0] < b[0] ? -1 : 1));
  async function exportNotes(scope, kind) {
    let pages;
    let note = '';
    if (scope === 'page') {
      const list = new Map(Object.keys(book).filter((key) => hasText(book[key])).map((key) => [key, book[key]]));
      pages = new Map(list.size ? [[unit, list]] : []);
    } else ({ pages, note } = await courseNotes());
    const units = Array.from(pages.keys()).sort();
    const count = units.reduce((n, u) => n + pages.get(u).size, 0);
    if (!count) { const m = scope === 'page' ? '本页还没有写教师备注。' : `本课程还没有教师备注${note}。`; if (window.ClassLive && window.ClassLive.alert) await window.ClassLive.alert({ eyebrow: '教师备注', title: '暂无可导出的备注', message: m, tone: 'info', icon: 'info' }); else window.alert(m); return; }
    const head = `${COURSE_NAME} · ${scope === 'page' ? `${unitLabel(unit)} ${pageTitle()}` : '全部页面'}`;
    const when = new Date().toLocaleString('zh-CN', { hour12: false });
    const name = `教师备注_${COURSE_NAME}_${scope === 'page' ? unitLabel(unit).replace(/\s+/g, '') : '全部'}_${stamp()}`;
    if (kind === 'text') {
      const lines = [`教师备注 · ${head}`, `导出时间：${when}　共 ${count} 条${note}`, ''];
      units.forEach((u) => {
        if (scope !== 'page') lines.push(`【${unitLabel(u)}】`, '');
        order(pages.get(u)).forEach(([key, e]) => { lines.push(`■ ${e.title || key}`, String(e.t).trim(), ''); });
      });
      window.ClassLive.office.save(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/plain;charset=utf-8' }), `${name}.txt`);
      return;
    }
    const O = window.ClassLive.office;
    let body = O.para('教师备注', 'title') + O.para(head, 'subtitle') + O.para(`导出时间：${when}　共 ${count} 条${note}`, 'note');
    units.forEach((u) => {
      if (scope !== 'page') body += O.para(unitLabel(u), 'h');
      order(pages.get(u)).forEach(([key, e]) => {
        body += O.para([{ text: e.title || key, bold: true }], 'plain');
        String(e.t).trim().split(/\r?\n/).forEach((line) => { body += O.para(line, 'body'); });
        body += O.para('', 'plain');
      });
    });
    O.save(O.docx(body), `${name}.docx`);
  }
  let menuButton = null;
  let pop = null;
  function paintMenu() {
    if (!menuButton) return;
    const n = Object.keys(book).filter((key) => hasText(book[key])).length;
    menuButton.classList.toggle('has-note', n > 0);
    menuButton.title = `教师备注：本页 ${n} 条（导出本页或本课程）`;
    if (pop && !pop.hidden) {
      const where = { trial: '试讲中，只存在这台电脑上', nosql: '云端还没开通，只存在这台电脑上', login: '没有登录教师工作台，只存在这台电脑上', local: '只存在这台电脑上', error: '暂时连不上云端', ok: '已同步到云端', wait: '正在连接云端' }[cloud];
      const g = Object.keys(book).filter((key) => /:game\./.test(key) && hasText(book[key])).length;   // 游戏卡片的（阶段 383）
      pop.querySelector('[data-tn-info]').innerHTML = `本页有 <strong>${n - g}</strong> 道题${g ? `、<strong>${g}</strong> 张游戏卡片` : ''}写了教师备注（${esc(where)}）。投屏时备注都收起，学生页没有。`;
    }
  }
  const bar = document.querySelector('.rm-bar');
  if (bar) {
    menuButton = document.createElement('button');
    menuButton.type = 'button';
    menuButton.setAttribute('data-tn-menu', '');
    menuButton.setAttribute('aria-haspopup', 'true');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.textContent = '备注';
    pop = document.createElement('div');
    pop.className = 'tn-pop';
    pop.hidden = true;
    pop.setAttribute('role', 'group');
    pop.setAttribute('aria-label', '教师备注');
    pop.innerHTML = '<p data-tn-info></p><div><button type="button" data-tn-export="page">导出本页（Word）</button><button type="button" data-tn-export="course">导出本课程（Word）</button></div>'
      + '<div><button type="button" data-tn-export="page-text">本页存为文本</button><button type="button" data-tn-export="course-text">本课程存为文本</button><button type="button" data-tn-open>展开本页的备注</button></div>';
    const ops = bar.querySelector('[data-rm-ops]');
    const host = (ops && ops.parentNode) || bar;
    const tray = bar.querySelector('[data-rm-tray]');
    host.insertBefore(menuButton, ops || null);
    (tray || bar).appendChild(pop);
    let popTimer = 0;
    const showPop = (open) => {
      clearTimeout(popTimer);
      menuButton.setAttribute('aria-expanded', String(open));
      if (open) {
        pop.hidden = false;
        paintMenu();
        void pop.offsetWidth;
        pop.classList.add('is-open');
      } else {
        pop.classList.remove('is-open');
        popTimer = setTimeout(() => { pop.hidden = true; }, 210);
      }
    };
    menuButton.addEventListener('click', () => showPop(pop.hidden || !pop.classList.contains('is-open')));
    pop.addEventListener('pointerleave', () => {
      setTimeout(() => {
        if (!pop.matches(':hover') && !menuButton.matches(':hover')) showPop(false);
      }, 100);
    });
    window.addEventListener('cl-dock-pop', (event) => {
      const who = event && event.detail && event.detail.who;
      if (who && who !== 'rm-tools' && who !== 'tn-pop' && !pop.hidden) showPop(false);
    });
    document.addEventListener('pointerdown', (event) => { if (!pop.hidden && !pop.contains(event.target) && !menuButton.contains(event.target)) showPop(false); }, true);
    document.addEventListener('pointerleave', () => { if (!pop.hidden) showPop(false); });
    window.addEventListener('blur', () => { if (!pop.hidden) showPop(false); });
    pop.addEventListener('click', (event) => {
      const button = event.target.closest('[data-tn-export]');
      if (button) {
        const [scope, kind] = button.dataset.tnExport.split('-');
        exportNotes(scope, kind === 'text' ? 'text' : 'word').catch((problem) => { const m = String((problem && problem.message) || problem); if (window.ClassLive && window.ClassLive.alert) window.ClassLive.alert({ eyebrow: '教师备注', title: '导出没有成功', message: m, tone: 'warn', icon: 'warn' }); else window.alert(`没有导出：${m}`); });
        return;
      }
      if (event.target.closest('[data-tn-open]')) {
        const opened = items.filter((it) => hasText(book[it.key]));
        opened.forEach((it) => { it.box.open = true; });
        if (opened[0]) opened[0].box.scrollIntoView({ block: 'center', behavior: 'smooth' });
        else if (window.ClassLive && window.ClassLive.alert) window.ClassLive.alert({ eyebrow: '教师备注', title: '本页还没有写教师备注', message: '在各板块下方点击“教师备注”即可随手记录授课要点。', tone: 'info', icon: 'info' }); else window.alert('本页还没有写教师备注。');
      }
    });
  }

  // ---------- 大屏开着时（2026-12-10 阶段 383）：右下角一枚“备注”小钮，点开只读地看这张卡片的备注 ----------
  // 游戏的大屏盖住整页，卡片下面的备注看不到。大屏开着、这张卡片（连同卡片里的题目）写过备注时，右下角出现一枚半透明的“备注”；
  //   点开是这张卡片的备注（卡片自己的在前，卡片里各题的在后），再点一下或点“×”收起；大屏关掉，小钮和备注一起收起。没写过备注的卡片不出现小钮。
  //   只看不改：大屏开着时键盘归游戏（PK 的 A／L、猜谜的 1／2／3、方向键……各个大屏都在窗口最前面接管按键），在大屏上打字会被当成游戏的按键；
  //   要改，关掉大屏回到卡片下面的“教师备注”里改。大屏上点开，学生也看得到：小钮平时半透明，点开才显示内容。
  //   哪个大屏是哪张卡片的：记下老师最后点过哪张卡片里的按钮（“打开……大屏”都在卡片里）；从右下角“课堂工具”打开的（猜词、情境猜谜），
  //   用本页这一种卡片里看得见的、离屏幕中间最近的那张。放在右下角：左下角是页码和课堂控件条认的位置（live-room.js 的 dockAnchor），
  //   各个大屏的按钮在中间、关闭钮在右上角。经营沙盘、PK、抢答闯关、机制图闯关、猜词、情境猜谜有大屏；辩论赛、分组讨论在页面上进行，不用小钮。
  const gameCards = items.filter((it) => it.game);
  const STAGE_SEL = [
    ['.pk-stage', () => 'pk'], ['.act-stage', (el) => ({ 机制图闯关大屏: 'mech', 抢答大屏: 'rush', 闯关大屏: 'quest' }[el.getAttribute('aria-label')] || '')],
    ['.wgx-stage', () => 'words'], ['.pz-stage', () => 'puzzle'], ['.bzx', () => 'biz'],
  ];
  const lastCard = {};
  const stageShown = (el) => Boolean(el && !el.hidden && el.getClientRects().length);
  function stageNow() {
    let found = null;
    STAGE_SEL.forEach(([selector, kindOf]) => $$(selector).forEach((el) => { if (stageShown(el)) { const kind = kindOf(el); if (kind) found = { el, kind }; } }));
    if (!found) return null;
    let card = lastCard[found.kind];
    if (!card || !card.el.isConnected || !card.el.getClientRects().length) {
      const mid = innerHeight / 2;
      const dist = (it) => { const r = it.el.getBoundingClientRect(); return r.bottom < mid ? mid - r.bottom : r.top > mid ? r.top - mid : 0; };
      const near = gameCards.filter((it) => it.base === found.kind && it.el.getClientRects().length).sort((a, b) => dist(a) - dist(b));
      card = near[0] || gameCards.find((it) => it.base === found.kind) || null;
    }
    return card ? { kind: found.kind, key: card.key, card } : null;
  }
  const notesOf = (card) => [card, ...items.filter((it) => !it.game && card.el.contains(it.el))].filter((it) => hasText(book[it.key]));
  let stagePill = null;
  let stagePop = null;
  let stageSig = '';
  function stageUi() {
    stagePill = document.createElement('button');
    stagePill.type = 'button';
    stagePill.className = 'tn-stage-pill';
    stagePill.hidden = true;
    stagePill.setAttribute('data-ix', '');
    stagePill.setAttribute('aria-expanded', 'false');
    stagePill.innerHTML = `${PEN}备注<i aria-hidden="true"></i>`;
    stagePop = document.createElement('div');
    stagePop.className = 'tn-stage-pop';
    stagePop.hidden = true;
    stagePop.setAttribute('data-ix', '');
    stagePop.setAttribute('role', 'region');
    stagePop.setAttribute('aria-label', '这张卡片的教师备注');
    // 点击、按键不传给页面和大屏（页面的“点空白翻节”、大屏的按键都不会碰到）
    [stagePill, stagePop].forEach((el) => ['click', 'pointerdown', 'mousedown', 'keydown', 'keyup', 'wheel'].forEach((type) => el.addEventListener(type, (event) => event.stopPropagation())));
    const showPop = (open) => { stagePop.hidden = !open; stagePill.setAttribute('aria-expanded', String(open)); };
    stagePill.addEventListener('click', () => showPop(stagePop.hidden));
    stagePop.addEventListener('click', (event) => { if (event.target.closest('[data-tn-stage-x]')) showPop(false); });
    document.body.append(stagePill, stagePop);
  }
  function stagePaint() {
    const now = stageNow();
    const list = now ? notesOf(now.card) : [];
    if (!list.length) {
      if (stagePill && !stagePill.hidden) { stagePill.hidden = true; stagePop.hidden = true; stagePill.setAttribute('aria-expanded', 'false'); }
      stageSig = '';
      return;
    }
    if (!stagePill) stageUi();
    const sig = `${now.key}|${list.map((it) => `${it.key}:${book[it.key].at}`).join(',')}`;
    if (sig !== stageSig) {
      if (!stageSig.startsWith(`${now.key}|`)) { stagePop.hidden = true; stagePill.setAttribute('aria-expanded', 'false'); }   // 换了一个大屏：先收起
      stageSig = sig;
      stagePill.title = `教师备注：${now.card.title}（只读；大屏上点开，学生也看得到）`;
      stagePop.innerHTML = `<header><b>教师备注</b><span>${esc(now.card.title)}</span><button type="button" data-tn-stage-x aria-label="收起备注" title="收起">×</button></header>`
        + list.map((it) => `<h5>${esc(it === now.card ? `游戏：${it.game}` : short(it.title.replace(/^案例 \d{2} · /, ''), 46))}</h5><p>${esc(String(book[it.key].t).trim())}</p>`).join('')
        + '<footer>只读。要改：关掉大屏，在卡片下面的“教师备注”里改。</footer>';
    }
    stagePill.hidden = false;
  }
  if (gameCards.length) {
    document.addEventListener('click', (event) => {   // 捕获阶段：卡片里的按钮自己会拦住冒泡
      const t = event.target;
      if (!t || !t.closest) return;
      const card = gameCards.find((it) => it.el.contains(t));
      if (card) lastCard[card.base] = card;
    }, true);
    setInterval(stagePaint, 500);
  }

  window.ClassTeacherNotes = { items: () => items.map((it) => ({ key: it.key, title: it.title, seq: it.seq, game: it.game || '' })), book: () => ({ ...book }), state: () => cloud, export: exportNotes,
    stage: () => { const now = stageNow(); return now ? { kind: now.kind, key: now.key } : null; } };
  paintAll();
  if (!TRIAL && backend) pull(); else paintAll();
})();
