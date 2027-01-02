/* 投屏实时结果：在教师投屏页面的互动区块下方显示学生递交的结果与对错统计。
 *   章节案例课程（课堂完整版）：前测、后测、证据—理论配对、方案推演（★ 为参考答案）；
 *   概念学习课程（讲解版，如《政治经济学》）：各概念的想一想、辨一辨、用一用（分一分 / 填一填 / 算一算 / 变一变）、
 *     一句话说清（人数），概念串联、小组辨析（人数）、出门测（每题只算学生第一次递交）。
 * 每块常显“已递交人数”，点“显示分布”才展开各选项人数、比例和正确率（由老师决定何时给全班看）。
 * “显示分布”左边的“停止递交”（点一次变“确认停止？”，3 秒内再点才生效）：本课堂这道题不再收学生递交（数据库 ck_stop_item 拒绝写入），
 *   还没递交的同学也就拿不到这道题的修为；停止后按钮变为“恢复递交”。证据—理论配对、圆桌秘密任务、政经出门测按整块停止。
 * 只显示“当前课堂”且与本页章节（案例）相同时的数据；需要教师已在同一浏览器登录教师工作台（读取需教师账号）。
 * 离线版（provider = offline，脚本内嵌在课程目录的离线完整版 HTML 里）：右下角“导入学生文件”，
 *   读取学生在离线学生版里导出的 HTML（内含作答数据），同一学号多份时每题取最早递交的，统计方式与在线相同。
 * 在线版需要页面先加载 live-core.js，并设置 window.CLASS_LIVE_CONFIG。
 */
(function () {
  'use strict';
  const config = window.CLASS_LIVE_CONFIG;
  const OFFLINE = Boolean(config && config.provider === 'offline');
  if (!config || config.provider === 'off' || (!OFFLINE && !window.ClassLive)) return;
  let backend = null;
  if (!OFFLINE) {
    try { backend = window.ClassLive.create(config); } catch (error) { return; }
  }

  const REFRESH_MS = 4000;
  const HIDDEN_MS = 30000;
  const ROOM_MS = 15000;
  const CONCEPT = config.kind === 'concept-html';
  const PLAIN = Boolean(config && config.plain);
  const chapter = config.unit || (location.pathname.match(/([a-z]{2,6}\d{2})(?:-2027)?\.html$/) || [])[1];
  const HERE = CONCEPT && config.course !== 'judicial-finance' ? '本案例' : '本章';
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = (value, total) => (total ? Math.round(value / total * 100) : 0);
  const WRONG_ALERT = 40;   // 证据—理论配对：错误率达到这一比例时标红
  const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const short = (value, size) => (value.length > size ? `${value.slice(0, size)}…` : value);

  const style = document.createElement('style');
  style.textContent = `
  .lv { margin: 14px 0 4px; padding: 10px 14px; border: 1.5px dashed var(--teal, #23655f); border-radius: 10px; background: rgba(228, 239, 235, .55); font-family: var(--sans, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif); text-align: left; }
  .lv-head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .lv-tag { padding: 2px 9px; border-radius: 12px; color: #fff; background: var(--teal, #23655f); font-weight: 800; font-size: 13px; }
  .lv-count { color: var(--ink, #201c18); font-weight: 800; font-size: 16px; }
  .lv-note { color: var(--muted, #6d6259); font-size: 14px; }
  /* 后测改选的理由（2026-11-26） */
  .lv-why { margin: 12px 0 0; padding: 10px 14px; border: 1px solid #ead9bb; border-radius: 10px; background: #fbf6ea; }
  .lv-why h5 { margin: 0 0 6px; font-size: 15px; color: #6b4a12; }
  .lv-why ul { margin: 0; padding-left: 18px; }
  .lv-why li { margin: 4px 0; line-height: 1.7; }
  .lv-why li b { margin-right: 8px; color: #8d3a20; font-variant-numeric: tabular-nums; }
  /* “登录教师工作台”（2026-11-23 晚）：不画下划线，做成墨绿小胶囊 */
  .lv-note a { display: inline-block; margin: 0 2px; padding: 0 9px; border: 1px solid rgba(35,101,95,.3); border-radius: 999px; background: rgba(35,101,95,.07); color: #23655f; font-weight: 700; text-decoration: none; }
  .lv-note a:hover { background: rgba(35,101,95,.14); border-color: rgba(35,101,95,.55); }
  .lv-acts { display: flex; gap: 8px; margin-left: auto; }
  .lv-head button { padding: 5px 12px; border: 1px solid var(--teal, #23655f); border-radius: 6px; color: var(--teal, #23655f); background: #fff; font-family: inherit; font-weight: 700; font-size: 14px; line-height: 1.2; cursor: pointer; }
  .lv-head button[hidden] { display: none; }
  .lv-head button[data-lv-stop] { border-color: #a4492d; color: #a4492d; }
  .lv-head button[data-lv-stop].is-confirm { color: #fff; background: #a4492d; }
  .lv-head button[data-lv-stop].is-on { border-color: var(--teal, #23655f); color: #fff; background: var(--teal, #23655f); }
  .lv-head button[disabled] { opacity: .6; cursor: progress; }
  /* “给学生看解答”（2026-11-26）：没放开时金棕色描边，放开后墨绿实底；答案全部发布后不能再点 */
  .lv-head button[data-lv-reveal] { border-color: #8a6a1f; color: #8a6a1f; }
  .lv-head button[data-lv-reveal].is-on { border-color: var(--teal, #23655f); color: #fff; background: var(--teal, #23655f); }
  .lv-head button[data-lv-reveal].is-on[disabled] { opacity: .8; cursor: default; }
  .lv-stopped { padding: 2px 9px; border-radius: 12px; color: #fff; background: #a4492d; font-weight: 800; font-size: 13px; }
  .lv-stopped[hidden] { display: none; }
  .lv.is-stopped { border-color: #a4492d; background: rgba(164, 73, 45, .07); }
  .lv-body { margin-top: 10px; }
  .lv-rate { margin: 0 0 6px; color: var(--teal, #23655f); font-weight: 800; font-size: 15px; }
  .lv-row { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(120px, 1fr) auto; gap: 10px; align-items: center; padding: 5px 0; font-size: 16px; }
  .lv-row.is-pair { grid-template-columns: minmax(0, 1.2fr) minmax(110px, 1fr) minmax(110px, 1fr) auto; }
  .lv-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lv-label b { margin-right: 6px; color: var(--teal, #23655f); }
  .lv-ref { color: var(--gold, #a87a2a); font-weight: 900; }
  .lv-bar { position: relative; height: 16px; border-radius: 8px; background: rgba(70, 51, 34, .12); overflow: hidden; }
  .lv-bar i { position: absolute; inset: 0 auto 0 0; background: var(--teal, #23655f); transition: width .4s ease; }
  .lv-bar.is-pre i { background: var(--gold, #a87a2a); }
  .lv-num { color: var(--muted, #6d6259); font-size: 14px; white-space: nowrap; }
  .lv-legend { display: flex; gap: 14px; margin-bottom: 4px; color: var(--muted, #6d6259); font-size: 13px; }
  .lv-legend i { display: inline-block; width: 12px; height: 10px; margin-right: 4px; border-radius: 3px; background: var(--teal, #23655f); }
  .lv-legend i.is-pre { background: var(--gold, #a87a2a); }
  .lv-table { width: 100%; border-collapse: collapse; font-size: 15px; }
  .lv-table th, .lv-table td { padding: 5px 8px; border-bottom: 1px solid rgba(70, 51, 34, .14); text-align: center; }
  .lv-table th:first-child, .lv-table td:first-child { text-align: left; }
  .lv-table th:first-child, .lv-table th:last-child, .lv-table td:last-child { white-space: nowrap; }
  .lv-table td:first-child { min-width: 6.5em; }
  .lv-table td.is-ref { color: #fff; background: var(--teal, #23655f); font-weight: 800; }
  .lv-table td.is-alt { background: rgba(35, 101, 95, .16); }
  .lv-table small { display: block; opacity: .75; font-size: 11px; }
  .lv-table td.lv-wrong.is-high { color: #a4492d; background: rgba(164, 73, 45, .12); font-weight: 800; }
  .lv-values { display: flex; flex-wrap: wrap; gap: 6px; margin: 2px 0 8px; }
  .lv-values span { padding: 3px 9px; border: 1px solid rgba(70, 51, 34, .2); border-radius: 6px; background: #fff; font-size: 14px; }
  .lv-values span.is-ok { border-color: var(--teal, #23655f); background: rgba(35, 101, 95, .12); }
  .lv-field { padding: 6px 0; border-bottom: 1px dashed rgba(70, 51, 34, .16); }
  .lv-field > div:first-child { display: flex; justify-content: space-between; gap: 10px; font-size: 15px; }
  .lv-import { position: fixed; z-index: 301; right: 22px; bottom: 22px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; max-width: min(560px, calc(100vw - 44px)); padding: 5px 8px; border-radius: 8px;
    background: rgba(32, 28, 24, .72); color: #fff; font: 700 12.5px/1.3 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; opacity: .45; transition: opacity .2s ease; }
  .lv-import:hover, .lv-import:focus-within { opacity: 1; }
  .lv-import button, .lv-import label { padding: 3px 8px; border: 1px solid rgba(255,255,255,.4); border-radius: 5px; color: #fff; background: transparent; font: inherit; cursor: pointer; }
  .lv-import input[type=file] { display: none; }
  .lv-poll-card { margin: 22px 0 8px; padding: 18px 22px; border: 1px solid rgba(70, 51, 34, .14); border-radius: 14px; background: #fffdf8; box-shadow: 0 6px 18px rgba(70, 51, 34, .08); font-family: var(--sans, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif); }
  .lv-poll-card > span { color: var(--rust, #a4492d); font-weight: 800; font-size: 13px; letter-spacing: .06em; }
  .lv-poll-card h3 { margin: 6px 0 4px; font-size: 22px; }
  .lv-poll-card p { margin: 0; color: var(--muted, #6d6259); font-size: 15px; }
  @media print { .lv, .lv-import { display: none !important; } }
  `;
  document.head.appendChild(style);

  // 线上不再手工计票（2026-11-20 用户：“线上版本不需要通过加减号显示投票数量了（离线版本保持不变），因为可以实时显示学生的投票数。”）：
  // 习经课堂版“举手投票 · 前测／后测”的加减号、手工票数条、归零按钮和“尚未计票”提示在网站上收起，只留选项和下面的“学生实时结果”；
  // 标题改成“课堂投票”。离线版不加载本脚本，照旧可以手工计票。政经讲解版本来就没有手工计票
  const tallyStyle = document.createElement('style');
  tallyStyle.textContent = `
  [data-classroom-poll] [data-poll-reset], [data-classroom-poll] .poll-count-controls, [data-classroom-poll] .poll-meter, [data-classroom-poll] [data-poll-summary],
  .ix-prepost [data-post-reset], .ix-prepost .prepost-bars, .ix-prepost .prepost-controls, .ix-prepost .prepost-delta, .ix-prepost [data-prepost-summary] { display: none !important; }
  .ix-prepost .prepost-row { display: block !important; }
  [data-classroom-poll] .poll-option { min-height: 0 !important; grid-template-rows: auto !important; }
  `;
  document.head.appendChild(tallyStyle);
  document.querySelectorAll('[data-classroom-poll] .interaction-heading span, .ix-prepost .interaction-heading span').forEach((el) => {
    if (el.children.length === 0 && el.textContent.includes('举手投票')) el.textContent = el.textContent.replace('举手投票', '课堂投票');
  });

  // ---------- 在页面上找出各互动区块 ----------
  // 解答等老师核对后才给学生看（2026-11-26，用户：“概念解答等，得等老师核对以后才在学生端显示，学生自己提前做完题不显示”）：
  //   这一块对应解答题库里的哪些题号（同 tools/explain_bank.py；末尾 * ＝同一前缀的一组题）。老师点题目上的“核对”时自动放开、点“重做”时自动收回
  //   （2026-12-03 起；“看解答”“直接看解答”“揭晓”、展开解析都不再放开，见下面 CHECK_CONTROLS），
  //   每块“学生实时结果”里也有“给学生看解答”可以手动放开、收回；课后在工作台点“发布答案”一次全放开。没有标准解答的块（投票、辩论票）和出门测不设。
  function revealOf(spec) {
    if (OFFLINE) return [];
    if (CONCEPT) {
      const key = String(spec.key || '');
      // 出门测（课后自修）学生页本来就不给解答，答案下一次课讲评，这里不设
      // 2026-11-26 起深度思考（aha，递交题、不计分）、论据卡（debate.cards：每张卡偏向哪一方，辩论流程进入“论据卡对一对”时也会自动放开）也有解答
      // 2026-12-03（阶段 370）起全屏游戏里小资料分析闯关的三题（题号“案例号:tk-N”，作答记在 ck_choices）同样有解答
      return /\.(discover|check|apply|challenge|explain)$/.test(key) || /^\d{2}:tk-\d+$/.test(key) || ['chain', 'transfer', 'aha', 'debate.cards'].includes(key) ? [key] : [];
    }
    const no = spec.case;
    if (!no) return [];
    if (spec.kind === 'quiz') return /^exit-\d+$/.test(spec.item || '') ? [] : [`${no}:${spec.item}`];   // 出门测同上，不设
    if (spec.kind === 'prepost') return [`${no}:${spec.preItem || 'pre'}`, `${no}:${spec.postItem || 'post'}`];   // 2026-12-03 起 pre2、post2
    if (spec.kind === 'match') return [`${no}:match*`, `${no}:transfer-k`, `${no}:transfer`];
    if (spec.kind === 'poll' && spec.item === 'transfer-k') return [`${no}:transfer-k`, `${no}:transfer`];
    if ((spec.kind === 'sim' || spec.kind === 'rt-sim') && /^sim-\d+$/.test(spec.item || '')) return [`${no}:${spec.item}`];
    if (spec.kind === 'versus') return [`${no}:debate-post`];
    return [];
  }
  // 一块所在的“这道题”的范围：老师在这个范围里点核对类的按钮，就算核对了这一块
  const REVEAL_SCOPE = '.cl-challenge, .cl-step, .cl-chain, .cl-transfer, .cl-exit, .cl-aha, [data-quiz], article.sim-round, [data-transfer-choice], section.ix-match, section.ix-prepost';

  const blocks = [];
  const addBlock = (anchor, spec, where = 'afterend') => {
    if (!anchor) return;
    const box = document.createElement('div');
    box.className = 'lv';
    box.setAttribute('data-ix', '');
    box.innerHTML = '<div class="lv-head"><span class="lv-tag">学生实时结果</span><span class="lv-count" data-lv-count>—</span>'
      + '<span class="lv-stopped" data-lv-stopped hidden>已停止递交</span><span class="lv-note" data-lv-note></span>'
      + '<span class="lv-acts"><button type="button" data-lv-reveal hidden>给学生看解答</button><button type="button" data-lv-stop hidden>停止递交</button><button type="button" data-lv-toggle>显示分布</button></span></div>'
      + '<div class="lv-body" data-lv-body hidden></div>';
    ['click', 'keydown'].forEach((type) => box.addEventListener(type, (event) => event.stopPropagation()));
    anchor.insertAdjacentElement(where, box);
    // 停止递交用的题号：习经“案例号:题目”，政经为作业题目编号；只统计人数的文字题（cl-count）不设
    const stop = OFFLINE || spec.kind === 'cl-count' ? null
      : spec.stop !== undefined ? spec.stop : CONCEPT ? spec.key : spec.case && spec.item ? `${spec.case}:${spec.item}` : null;
    const block = { ...spec, stop, box, open: false, confirm: false, busy: false,
      reveal: revealOf(spec), scope: anchor.closest(REVEAL_SCOPE) || anchor.parentElement, revealBusy: false };
    box.querySelector('[data-lv-reveal]').addEventListener('click', () => toggleReveal(block));
    box.querySelector('[data-lv-toggle]').addEventListener('click', () => {
      block.open = !block.open;
      box.querySelector('[data-lv-toggle]').textContent = block.open ? '隐藏分布' : '显示分布';
      box.querySelector('[data-lv-body]').hidden = !block.open;
      render();
    });
    box.querySelector('[data-lv-stop]').addEventListener('click', () => toggleStop(block));
    blocks.push(block);
  };

  if (CONCEPT) conceptBlocks(); else caseBlocks();
  if (!blocks.length) return;

  // 章节案例课程（课堂完整版）
  function caseBlocks() {
    const caseOf = (el) => {
      const own = el.getAttribute('data-prepost') || el.getAttribute('data-poll-id');
      if (own) return own.replace('case-', '');
      const section = el.closest('[id^="case-"]');
      const match = section && section.id.match(/^case-(\d{2})/);
      return match ? match[1] : null;
    };
    const refOf = (caseNo) => { const section = document.querySelector(`section.ix-prepost[data-prepost="case-${caseNo}"]`); return section ? section.dataset.reference : null; };
    document.querySelectorAll('section.classroom-poll[data-poll-id]').forEach((section) => {
      const caseNo = caseOf(section);
      addBlock(section.querySelector('.poll-options'), {
        // 2026-12-03 起前测四选一、题号 pre2（课堂版标在 data-poll-item 上；没有标的是原来的 pre）
        kind: 'poll', case: caseNo, item: section.dataset.pollItem || 'pre', ref: refOf(caseNo),
        options: Array.from(section.querySelectorAll('.poll-option-copy')).map((el, index) => ({ key: String(index + 1), label: text(el.querySelector('span')), text: text(el.querySelector('strong')) })),
      });
    });
    document.querySelectorAll('section.ix-prepost[data-prepost]').forEach((section) => {
      const preItem = section.dataset.preItem || 'pre';
      const postItem = section.dataset.postItem || 'post';
      addBlock(section.querySelector('.prepost-rows'), {
        kind: 'prepost', case: caseOf(section), stop: `${caseOf(section)}:${postItem}`, ref: section.dataset.reference || null, preItem, postItem,
        options: Array.from(section.querySelectorAll('.prepost-label')).map((el, index) => ({ key: String(index + 1), label: text(el.querySelector('span')), text: text(el.querySelector('strong')) })),
      });
    });
    document.querySelectorAll('section.ix-match[data-match]').forEach((section) => {
      addBlock(section.querySelector('.match-table-wrap, [data-match-grid]'), {
        kind: 'match', case: caseOf(section), stop: `${caseOf(section)}:match*`, head: section.closest('[data-transfer]') ? '小案例' : '事实线索',
        clues: Array.from(section.querySelectorAll('[data-match-row]')).map((row, index) => {
          // 只取标题（如“01 制度起点”“小案例 1 联席会议”），不带下方的说明文字；2026-10-29 起迁移任务的第 5 个小案例题号是 transfer-k
          const cell = (row.querySelector('[data-match-label] b') || row.cells[0]).cloneNode(true);
          cell.querySelectorAll('small, p').forEach((el) => el.remove());
          return { item: row.dataset.liveItem || `match-${index + 1}`, text: text(cell), answer: row.dataset.answer || '', accept: (row.dataset.accept || '').match(/\d/g) || [] };
        }),
      });
    });
    // 迁移任务“选一选”：参考 K 与可以成立的 K 都算对
    document.querySelectorAll('[data-transfer-choice]').forEach((box) => {
      addBlock(box.querySelector('.transfer-options'), {
        kind: 'poll', case: caseOf(box), item: 'transfer-k', ref: box.dataset.answer || null,
        accept: (box.dataset.accept || '').split(',').filter(Boolean),
        options: Array.from(box.querySelectorAll('.transfer-options li')).map((li) => ({ key: li.dataset.k, label: li.dataset.k, text: text(li.querySelector('strong')) })),
      });
    });
    // 实操改版：客观题（单选、判断、多选、论据卡）
    document.querySelectorAll('[data-quiz][data-quiz-key]').forEach((item) => {
      const [caseNo, id] = item.dataset.quizKey.split(':');
      const type = item.dataset.quizType;
      // 连线消消乐（2026-12-03）：选项是隐藏的“左-右”连法，统计按每个左卡看连对的人数（pairs），放在连线板下面
      const cardText = (el) => `${text(el.querySelector('b'))} ${text(el.querySelector('span'))}`;
      addBlock(item.querySelector(type === 'pairs' ? '.pairs-board' : '.quiz-options'), {
        kind: 'quiz', case: caseNo, item: id, type, answer: (item.dataset.quizAnswer || '').split(',').filter(Boolean),
        options: Array.from(item.querySelectorAll('[data-quiz-option]')).map((el, index) => ({
          key: el.dataset.quizOption, label: type === 'judge' || type === 'pairs' ? '' : String.fromCharCode(65 + index), text: text(el.querySelector('span')) })),
        ...(type === 'pairs' ? { lefts: Array.from(item.querySelectorAll('[data-pairs-left]')).map((el) => ({ key: el.dataset.pairsLeft, text: cardText(el) })),
          rights: Array.from(item.querySelectorAll('[data-pairs-right]')).map((el) => ({ key: el.dataset.pairsRight, text: cardText(el) })) } : {}),
      });
    });
    // 辩论赛、圆桌会议的小投票；辩后投票同时和辩前比较；圆桌表决按角色分组
    const rolesOf = (caseNo) => Array.from(document.querySelectorAll(`[data-vote-key="${caseNo}:rt-role"] [data-vote-option]`)).map((li) => li.dataset.voteOption);
    document.querySelectorAll('[data-vote-key]').forEach((box) => {
      const [caseNo, id] = box.dataset.voteKey.split(':');
      const options = Array.from(box.querySelectorAll('[data-vote-option]')).map((li) => ({ key: li.dataset.voteOption, label: text(li.querySelector('span')), text: text(li.querySelector('strong')) }));
      addBlock(box.querySelector('.vote-options'), id === 'debate-post'
        ? { kind: 'versus', case: caseNo, stop: `${caseNo}:debate-post`, options }
        : id === 'rt-vote' ? { kind: 'rt-sim', case: caseNo, item: id, options, roles: rolesOf(caseNo), ref: null }
        : { kind: 'poll', case: caseNo, item: id, options, ref: null });
    });
    // 圆桌会议各方的秘密任务：题号 rt-task-1—3 相同、题目随角色不同，按学生递交的角色核对答案；3 题全对＝完成秘密任务
    document.querySelectorAll('[data-rt-tasks]').forEach((anchor) => {
      let key = {};
      try { key = JSON.parse(anchor.dataset.rtKey || '{}'); } catch (error) { key = {}; }
      addBlock(anchor, { kind: 'rt-task', case: anchor.dataset.rtTasks, stop: `${anchor.dataset.rtTasks}:rt-task-*`, key });
    });
    // 圆桌会议的三项议程：总分布＋按学生选的角色分组
    document.querySelectorAll('.rt-agenda[data-sim]').forEach((agenda) => {
      const caseNo = caseOf(agenda);
      const roles = Array.from(document.querySelectorAll(`[data-vote-key="${caseNo}:rt-role"] [data-vote-option]`)).map((li) => li.dataset.voteOption);
      agenda.querySelectorAll('article.sim-round[data-sim-round]').forEach((round) => {
        const options = Array.from(round.querySelectorAll('.sim-option')).map((el) => ({ key: text(el.querySelector('span')), label: text(el.querySelector('span')), text: text(el.querySelector('strong')), reference: el.dataset.reference === 'true' }));
        addBlock(round.querySelector('.sim-options'), {
          kind: 'rt-sim', case: caseNo, item: `sim-${round.getAttribute('data-sim-round')}`, options, roles,
          ref: (options.find((option) => option.reference) || {}).key || null,
        });
      });
    });
    document.querySelectorAll('section.ix-sim[data-sim]').forEach((section) => {
      const caseNo = caseOf(section);
      section.querySelectorAll('article.sim-round[data-sim-round]').forEach((round) => {
        const options = Array.from(round.querySelectorAll('.sim-option')).map((el) => ({ key: text(el.querySelector('span')), label: text(el.querySelector('span')), text: text(el.querySelector('strong')), reference: el.dataset.reference === 'true' }));
        addBlock(round.querySelector('.sim-options'), {
          kind: 'sim', case: caseNo, item: `sim-${round.getAttribute('data-sim-round')}`, options,
          ref: (options.find((option) => option.reference) || {}).key || null,
        });
      });
    });
  }

  // 概念学习课程（讲解版）：参考答案取自本页数据（教师端加密页面）
  function conceptBlocks() {
    const node = document.getElementById('concept-data');
    const D = node ? JSON.parse(node.textContent) : { concepts: [], exit: [] };
    const optionsOf = (root) => Array.from(root.querySelectorAll('.cl-option')).map((el, index) => ({
      key: String(index), label: text(el.querySelector('.cl-letter')) || String.fromCharCode(65 + index), text: text(el.querySelector('.cl-option-text')) }));
    const toNumber = (value) => { const s = String(value == null ? '' : value).trim(); return s ? Number(s.replace(/[％%\s]/g, '').replace(/[０-９．]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))) : NaN; };
    const near = (a, b) => Number.isFinite(a) && Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));
    (D.concepts || []).forEach((k) => {
      const unitEl = document.querySelector(`.cl-unit[data-concept="${k.id}"]`);
      if (!unitEl) return;
      const discover = unitEl.querySelector('.cl-mcq[data-kind="discover"]');
      if (discover) addBlock(discover, { kind: 'cl-option', key: `${k.id}.discover`, options: optionsOf(discover), answer: k.discover.answer });
      const step = unitEl.querySelector('[data-step="check"]');
      const judge = step && step.querySelector('.cl-judge');
      const choice = step && step.querySelector('.cl-mcq');
      if (judge) {
        addBlock(judge, { kind: 'cl-judge', key: `${k.id}.check`, answers: (k.check.answers || []).map((a) => (a ? 1 : 0)),
          statements: Array.from(judge.querySelectorAll('.cl-item')).map((el) => text(el.querySelector('.cl-item-text'))) });
      } else if (choice) {
        addBlock(choice, { kind: 'cl-option', key: `${k.id}.check`, options: optionsOf(choice), answer: k.check.answer });
      }
      const apply = unitEl.querySelector('[data-step="apply"]');
      const spec = k.apply || {};
      const sort = apply && apply.querySelector('.cl-sort');
      const fill = apply && apply.querySelector('.cl-fill');
      const calc = apply && apply.querySelector('.cl-calc');
      if (sort && spec.type === 'sort') {
        addBlock(sort, { kind: 'cl-sort', key: `${k.id}.apply`, bins: spec.bins, answers: spec.answers,
          items: Array.from(sort.querySelectorAll('.cl-item')).map((el) => text(el.querySelector('.cl-item-text'))) });
      } else if (fill && spec.type === 'fill') {
        addBlock(fill, { kind: 'cl-values', key: `${k.id}.apply`,
          fields: spec.answers.map((answer, i) => ({ label: `第 ${i + 1} 空`, answer, ok: (v) => String(v).trim() === answer })) });
      } else if (calc && spec.type === 'calc') {
        addBlock(calc.querySelector('.cl-fields') || calc, { kind: 'cl-values', key: `${k.id}.apply`,
          fields: spec.fields.map((f) => ({ label: `${f.label}${f.unit ? `（${f.unit}）` : ''}`, answer: f.answer, ok: (v) => near(toNumber(v), f.answer) })) });
        const challenge = calc.querySelector('.cl-challenge');
        if (challenge && spec.challenge) {
          addBlock(challenge, { kind: 'cl-values', key: `${k.id}.challenge`, single: true,
            fields: [{ label: `变一变${spec.challenge.unit ? `（${spec.challenge.unit}）` : ''}`, answer: spec.challenge.answer, ok: (v) => near(toNumber(v), spec.challenge.answer) }] }, 'beforeend');
        }
      }
      const explain = unitEl.querySelector('[data-step="explain"] textarea');
      if (explain) addBlock(explain, { kind: 'cl-count', key: `${k.id}.explain`, label: '递交了“一句话说清”' });
    });
    const chain = document.querySelector('.cl-chain');
    if (chain && D.chain && Array.isArray(config.chainPerm)) {
      addBlock(chain, { kind: 'cl-chain', key: 'chain', texts: D.chain.texts || [], perm: config.chainPerm });
    }
    // 全屏游戏（2026-12-03 阶段 370，代替概念串联）：小资料分析限时闯关的三题——每题选项分布和正确率（题号“案例号:tk-N”，
    // 作答在 ck_choices：闯关交卷时后台补记，老师“直接开放”时学生页递交；读法见 loadHomework）。PK、机制图闯关有自己的大屏和看板，这里不设
    document.querySelectorAll('.tk-quest [data-quiz][data-quiz-key]').forEach((item) => {
      addBlock(item.querySelector('.quiz-options'), { kind: 'cl-option', key: item.dataset.quizKey, answer: Number(item.dataset.quizAnswer),
        options: Array.from(item.querySelectorAll('[data-quiz-option]')).map((el, index) => ({
          key: el.dataset.quizOption, label: String.fromCharCode(65 + index), text: text(el.querySelector('span')) })) });
    });
    // 迁移任务（2026-10-30）：每个小案例选了哪个概念、正确率（同“分一分”的表格）
    const transfer = document.querySelector('.cl-transfer[data-key="transfer"]');
    if (transfer && D.transfer && Array.isArray(D.transfer.answers)) {
      addBlock(transfer, { kind: 'cl-sort', key: 'transfer', head: '小案例', perfect: ' · 全部选对', answers: D.transfer.answers,
        bins: D.transfer.names.map((name, i) => `概念${i + 1} ${name}`), items: D.transfer.labels });
    }
    const disc = document.querySelector('.cl-disc-work');
    if (disc) {
      addBlock(disc.querySelector('.cl-stance'), { kind: 'cl-stance', key: 'discussion',
        stances: Array.from(disc.querySelectorAll('.cl-stance input')).map((input) => input.value) });
      const later = disc.querySelector('textarea[data-cl-text="discussion.after"]');
      if (later) addBlock(later, { kind: 'cl-count', key: 'discussion.after', label: '递交了讨论后的补充' });
    }
    // 辩论赛（2026-10-29 起代替小组辨析）：辩前票分布、论据卡被选次数、辩后票与辩前比较（题号 debate.pre / debate.cards / debate.post）
    const debate = document.querySelector('.cl-debate[data-debate]');
    if (debate) {
      const no = debate.dataset.case;
      const sides = ['pro', 'con'].map((key) => ({ key, label: key === 'pro' ? '正方' : '反方', text: text(debate.querySelector(`.cl-debate-sides .is-${key} strong`)) }));
      const pre = debate.querySelector('[data-debate-vote="pre"] fieldset');
      if (pre) addBlock(pre, { kind: 'cl-poll', key: 'debate.pre', options: sides });
      const cards = debate.querySelector('.cl-debate-cards');
      if (cards) {
        addBlock(cards, { kind: 'cl-pick', key: 'debate.cards',
          options: Array.from(cards.querySelectorAll('input[name="debate-cards"]')).map((input) => ({
            key: input.value, label: String.fromCharCode(64 + Number(input.value)), text: text(input.closest('label').querySelector('.cl-debate-card-text')) })) });
      }
      const post = debate.querySelector('[data-debate-vote="post"] fieldset');
      if (post) addBlock(post, { kind: 'cl-versus', key: 'debate.post', preKey: 'debate.pre', options: sides });
    }
    // 深度思考（2026-11-26 用户：“深度思考也要增加重做、直接看解答和给学生看解答和学生递交情况的按钮”）：学生递交（题号 aha，不计分），
    // 这里显示递交人数和分布；点“揭晓”“直接看解答”或块里的“给学生看解答”以后，学生页才能展开解答
    const aha = document.querySelector('.cl-aha[data-aha]');
    if (aha && aha.querySelector('.cl-actions')) {
      addBlock(aha.querySelector('.cl-actions'), { kind: 'cl-option', key: 'aha', options: optionsOf(aha.querySelector('.cl-aha-q')), answer: Number(aha.dataset.answer) });
    }
    // 案例 01 的课堂投票（如“说说你喜欢的授课方式”）：讲解版里没有投票区块，在学习总览后补一张卡片显示结果
    if (D.poll && Array.isArray(D.poll.options) && D.poll.options.length) {
      const anchor = document.querySelector('[data-overview]') || document.querySelector('.cl-exit');
      if (anchor) {
        const card = document.createElement('section');
        card.className = 'lv-poll-card';
        card.setAttribute('data-ix', '');
        card.innerHTML = `<span>课堂投票</span><h3>${esc(D.poll.title || '说说你喜欢的授课方式')}</h3><p>下面实时汇总全班的选择。</p>`;
        anchor.insertAdjacentElement('afterend', card);
        addBlock(card, { kind: 'cl-poll', key: 'poll', options: D.poll.options.map((o) => ({ key: String(o.value), label: '', text: o.label })) }, 'beforeend');
      }
    }
    const essay = document.querySelector('[data-essay] .cl-essay-req');
    if (essay) addBlock(essay, { kind: 'cl-count', key: 'essay', label: '递交了课后思考（全文在工作台“作业情况 → 课后思考”查看）' });
    const exitList = document.querySelector('.cl-exit .cl-exit-list');
    if (exitList) {
      addBlock(exitList, { kind: 'cl-exit', key: 'exit', stop: 'exit.*',
        questions: Array.from(exitList.querySelectorAll('.cl-exit-item')).map((el, i) => {
          // 题干去掉前面的“概念 N · 名称”标签
          const legend = el.querySelector('legend').cloneNode(true);
          legend.querySelectorAll('.cl-exit-tag').forEach((tag) => tag.remove());
          return { prompt: text(legend), options: optionsOf(el), answer: ((D.exit || [])[i] || {}).answer };
        }) });
    }
  }

  // ---------- 数据 ----------
  let room = null;
  let status = '连接中……';
  let stops = [];           // 本课堂已停止递交的题号
  let stopReady = false;    // 后台有“停止递交”功能（已执行相应 SQL）时才显示按钮
  let counts = new Map();   // 章节案例课程："案例|项目" → Map(选项 → 人数)
  let latestDocs = [];      // 章节案例课程：每人每题最新一条 {sid, case, item, choice}（圆桌会议按角色分组用）
  let answers = [];         // 概念学习课程：每位学生 {题目编号: 作答}（每题取第一次递交）
  const tally = (caseNo, item) => counts.get(`${caseNo}|${item}`) || new Map();
  let whyRows = [];   // 后测改选的理由（2026-11-26）
  const total = (map) => Array.from(map.values()).reduce((a, b) => a + b, 0);
  const valuesOf = (key) => answers.filter((row) => Object.prototype.hasOwnProperty.call(row, key)).map((row) => row[key]);

  const bar = (count, all, cls) => `<span class="lv-bar ${cls || ''}"><i style="width:${pct(count, all)}%"></i></span>`;
  const star = (on) => (on ? '<span class="lv-ref" title="参考答案">★</span> ' : '');
  const rateLine = (right, all, extra) => `<p class="lv-rate">正确率 ${pct(right, all)}%（${right}/${all}）${extra || ''}</p>`;
  const optionRows = (options, map, all, ref) => options.map((option) => {
    const n = map.get(option.key) || 0;
    return `<div class="lv-row"><span class="lv-label">${star(ref != null && String(ref) === option.key)}<b>${esc(option.label)}</b>${esc(option.text)}</span>${bar(n, all)}<span class="lv-num">${n} 人 · ${pct(n, all)}%</span></div>`;
  }).join('');
  const countMap = (list) => { const map = new Map(); list.forEach((value) => map.set(String(value), (map.get(String(value)) || 0) + 1)); return map; };

  function renderBlock(block) {
    const countEl = block.box.querySelector('[data-lv-count]');
    const noteEl = block.box.querySelector('[data-lv-note]');
    const body = block.box.querySelector('[data-lv-body]');
    const toggle = block.box.querySelector('[data-lv-toggle]');
    const setTxt = (el, v) => { const s = String(v); if (el && el.textContent !== s) el.textContent = s; };
    const setHid = (el, v) => { const b = Boolean(v); if (el && el.hidden !== b) el.hidden = b; };
    if (status) {
      setTxt(countEl, '');
      if (block._lastStatus !== status) { block._lastStatus = status; noteEl.innerHTML = status; }
      setHid(toggle, true);
      setHid(body, true);
      stopView(block);
      revealView(block);
      return;
    }
    block._lastStatus = '';
    setTxt(noteEl, block.error || '');
    setHid(toggle, block.kind === 'cl-count');
    stopView(block);
    revealView(block);
    setHid(body, !block.open);
    const countProxy = { get textContent() { return countEl.textContent; }, set textContent(v) { setTxt(countEl, v); } };
    const html = CONCEPT ? conceptView(block, countProxy) : caseView(block, countProxy);
    if (block.open && html !== null && block._lastHtml !== html) { block._lastHtml = html; body.innerHTML = html; }
  }

  function caseView(block, countEl) {
    if (block.kind === 'poll' || block.kind === 'sim') {
      const map = tally(block.case, block.item);
      const all = total(map);
      countEl.textContent = `已递交 ${all} 人`;
      if (!block.open) return null;
      const accept = block.accept || [];
      const right = (map.get(String(block.ref)) || 0) + accept.reduce((n, key) => n + (map.get(key) || 0), 0);
      return (block.ref ? rateLine(right, all, accept.length ? `　（★参考 ${esc(block.ref)}，${accept.map(esc).join('、')} 也可以成立）` : '') : '') + optionRows(block.options, map, all, block.ref);
    }
    if (block.kind === 'quiz') {
      const map = tally(block.case, block.item);
      const all = total(map);
      countEl.textContent = `已递交 ${all} 人`;
      if (!block.open) return null;
      const norm = (value) => String(value).split(',').filter(Boolean).sort().join(',');
      const key = block.answer.slice().sort().join(',');
      const per = new Map();
      map.forEach((n, choice) => String(choice).split(',').filter(Boolean).forEach((k) => per.set(k, (per.get(k) || 0) + n)));
      const right = Array.from(map.entries()).filter(([choice]) => norm(choice) === key).reduce((sum, [, n]) => sum + n, 0);
      if (block.type === 'pairs') {
        // 连线消消乐（2026-12-03）：全部连对才算对；下面按每个左卡列连对的人数，连错得多的看看都连去了哪张卡
        const rightOf = new Map(block.answer.map((pair) => pair.split('-')));
        const nameOf = new Map((block.rights || []).map((card) => [card.key, card.text]));
        return rateLine(right, all, '　（连线：全部连对才算对）') + (block.lefts || []).map((card) => {
          const good = rightOf.get(card.key);
          const n = per.get(`${card.key}-${good}`) || 0;
          const wrong = new Map();
          per.forEach((count, pair) => { const [l, r] = pair.split('-'); if (l === card.key && r !== good) wrong.set(r, (wrong.get(r) || 0) + count); });
          const most = Array.from(wrong.entries()).sort((a, b) => b[1] - a[1])[0];
          return `<div class="lv-row"><span class="lv-label">${star(true)}${esc(card.text)} → ${esc(nameOf.get(good) || good)}`
            + `${most ? `<small>　连错最多：${esc((nameOf.get(most[0]) || most[0]).slice(0, 20))}（${most[1]} 人）</small>` : ''}</span>${bar(n, all)}<span class="lv-num">连对 ${n} 人 · ${pct(n, all)}%</span></div>`;
        }).join('');
      }
      const head = key ? rateLine(right, all, block.type === 'multi' ? '　（多选：全部选对才算对）' : '')
        : `<p class="lv-rate">论据卡：每张被选的次数（每人最多选 2 张）</p>`;
      return head + block.options.map((option) => {
        const n = per.get(option.key) || 0;
        return `<div class="lv-row"><span class="lv-label">${star(block.answer.includes(option.key))}${option.label ? `<b>${esc(option.label)}</b>` : ''}${esc(option.text)}</span>${bar(n, all)}<span class="lv-num">${n} 人 · ${pct(n, all)}%</span></div>`;
      }).join('');
    }
    if (block.kind === 'versus') {
      const pre = tally(block.case, 'debate-pre');
      const post = tally(block.case, 'debate-post');
      const preAll = total(pre);
      const postAll = total(post);
      countEl.textContent = `辩前 ${preAll} 人 · 辩后 ${postAll} 人`;
      if (!block.open) return null;
      return '<div class="lv-legend"><span><i class="is-pre"></i>辩前</span><span><i></i>辩后</span></div>' + block.options.map((option) => {
        const a = pct(pre.get(option.key) || 0, preAll);
        const b = pct(post.get(option.key) || 0, postAll);
        const delta = b - a;
        return `<div class="lv-row is-pair"><span class="lv-label"><b>${esc(option.label)}</b>${esc(option.text)}</span>${bar(pre.get(option.key) || 0, preAll, 'is-pre')}${bar(post.get(option.key) || 0, postAll)}
          <span class="lv-num">${a}% → ${b}%（${delta > 0 ? '+' : ''}${delta}）</span></div>`;
      }).join('') + '<p class="lv-note">看看哪一方说服了更多同学；改变立场的同学说说是哪条论据或哪句质询让你改变了。</p>';
    }
    if (block.kind === 'rt-sim') {
      const map = tally(block.case, block.item);
      const all = total(map);
      countEl.textContent = `已递交 ${all} 人`;
      if (!block.open) return null;
      const roleOf = new Map(latestDocs.filter((doc) => doc.case === block.case && doc.item === 'rt-role').map((doc) => [doc.sid, doc.choice]));
      const votes = latestDocs.filter((doc) => doc.case === block.case && doc.item === block.item);
      const rows = block.roles.concat(['未选角色']).map((role) => {
        const mine = votes.filter((doc) => (roleOf.get(doc.sid) || '未选角色') === role);
        if (!mine.length) return '';
        const cells = block.options.map((option) => {
          const n = mine.filter((doc) => doc.choice === option.key).length;
          return `<td class="${option.key === block.ref ? 'is-ref' : ''}">${n}<small>${pct(n, mine.length)}%</small></td>`;
        }).join('');
        return `<tr><td>${esc(role)}</td>${cells}<td>${mine.length}</td></tr>`;
      }).join('');
      // 圆桌协商：选得最多的方案就是这一项的协商意见，共识度＝它占的比例；表决看接受（含有条件接受）的比例
      const ranked = block.options.map((option) => [option, map.get(option.key) || 0]).sort((a, b) => b[1] - a[1]);
      const head = !all ? '' : block.item === 'rt-vote'
        ? `<p class="lv-rate">接受（含有条件接受）${pct((map.get('accept') || 0) + (map.get('partial') || 0), all)}%，不接受 ${pct(map.get('reject') || 0, all)}%</p>`
        : `<p class="lv-rate">协商意见：${esc(ranked[0][0].label)}　共识度 ${pct(ranked[0][1], all)}%（${ranked[0][1]}/${all}）${block.ref ? (ranked[0][0].key === block.ref ? '　与参考方案一致' : '　与参考方案不同，可请分歧双方再协商一轮') : ''}</p>`;
      return head + optionRows(block.options, map, all, block.ref)
        + `<table class="lv-table"><thead><tr><th>按角色</th>${block.options.map((o) => `<th>${esc(o.label)}</th>`).join('')}<th>人数</th></tr></thead><tbody>${rows}</tbody></table>`
        + (block.item === 'rt-vote'
          ? '<p class="lv-note">哪一方选了“不接受”，就请这一方代表说出被突破的底线，回到那一项议程再协商；“有条件接受”的，请说出还要补上的那一条。</p>'
          : '<p class="lv-note">各方都选同一个方案，就是共识；共识度低、分歧大的议程，请分歧双方各说一次底线，再协商一轮。深色格为参考方案。</p>');
    }
    if (block.kind === 'rt-task') {
      const mine = latestDocs.filter((doc) => doc.case === block.case && /^rt-task-[123]$/.test(doc.item));
      countEl.textContent = `已递交 ${new Set(mine.map((doc) => doc.sid)).size} 人`;
      if (!block.open) return null;
      const roleOf = new Map(latestDocs.filter((doc) => doc.case === block.case && doc.item === 'rt-role').map((doc) => [doc.sid, doc.choice]));
      const answerOf = new Map(mine.map((doc) => [`${doc.sid}|${doc.item}`, doc.choice]));
      const rows = Object.keys(block.key).map((role) => {
        const people = Array.from(roleOf.entries()).filter(([, chosen]) => chosen === role).map(([sid]) => sid);
        const ok = (sid, i) => answerOf.get(`${sid}|rt-task-${i}`) === block.key[role][i - 1];
        const right = [1, 2, 3].map((i) => people.filter((sid) => ok(sid, i)).length);
        const done = people.filter((sid) => [1, 2, 3].every((i) => ok(sid, i))).length;
        return `<tr><td>${esc(role)}</td><td>${people.length}</td>${right.map((n) => `<td>${n}<small>${pct(n, people.length)}%</small></td>`).join('')}<td class="is-ref">${done}<small>${pct(done, people.length)}%</small></td></tr>`;
      }).join('');
      return `<table class="lv-table"><thead><tr><th>角色</th><th>人数</th><th>题1 答对</th><th>题2 答对</th><th>题3 答对</th><th>完成秘密任务</th></tr></thead><tbody>${rows}</tbody></table>`
        + '<p class="lv-note">人数＝递交了这个角色的同学；完成秘密任务＝本方 3 道题全部答对。各方的题目和答案在下方“各方秘密任务的题目与答案”里。</p>';
    }
    if (block.kind === 'prepost') {
      const preItem = block.preItem || 'pre';   // 2026-12-03 起 pre2、post2（理由 post2-why）
      const postItem = block.postItem || 'post';
      const pre = tally(block.case, preItem);
      const post = tally(block.case, postItem);
      const preAll = total(pre);
      const postAll = total(post);
      // 后测改了选项的同学写的理由（2026-11-26，题号 NN:post-why，文字作答）：只列内容和“几号 → 几号”，不显示姓名
      const whys = whyRows.filter((row) => row.case === block.case && (row.item || 'post-why') === `${postItem}-why`);
      countEl.textContent = `前测 ${preAll} 人 · 后测 ${postAll} 人${whys.length ? ` · 改选理由 ${whys.length} 条` : ''}`;
      if (!block.open) return null;
      const ref = block.ref;
      const fromTo = (sid) => {
        const pick = (item) => (latestDocs.find((doc) => doc.sid === sid && doc.case === block.case && doc.item === item) || {}).choice;
        const a = pick(preItem);
        const b = pick(postItem);
        return a && b ? `${String(a).padStart(2, '0')} → ${String(b).padStart(2, '0')}` : '';
      };
      const whyHtml = whys.length
        ? `<div class="lv-why"><h5>是什么改变了判断（${whys.length} 条，不显示姓名）</h5><ul>${whys.map((row) => `<li><b>${esc(fromTo(row.sid))}</b>${esc(row.text)}</li>`).join('')}</ul></div>`
        : '<p class="lv-note">后测改了选项的同学，递交后会写一句是哪条事实线索或哪个理论抓手改变了判断，写了的显示在这里（不显示姓名）。</p>';
      return (ref ? `<p class="lv-rate">选中参考答案：前测 ${pct(pre.get(ref) || 0, preAll)}% → 后测 ${pct(post.get(ref) || 0, postAll)}%</p>` : '')
        + '<div class="lv-legend"><span><i class="is-pre"></i>前测</span><span><i></i>后测</span></div>' + block.options.map((option) => {
          const a = pct(pre.get(option.key) || 0, preAll);
          const b = pct(post.get(option.key) || 0, postAll);
          const delta = b - a;
          return `<div class="lv-row is-pair"><span class="lv-label">${star(ref === option.key)}<b>${esc(option.label)}</b>${esc(option.text)}</span>${bar(pre.get(option.key) || 0, preAll, 'is-pre')}${bar(post.get(option.key) || 0, postAll)}
            <span class="lv-num">${a}% → ${b}%（${delta > 0 ? '+' : ''}${delta}）</span></div>`;
        }).join('') + whyHtml;
    }
    if (block.kind === 'match') {
      const answered = Math.max(0, ...block.clues.map((clue) => total(tally(block.case, clue.item))));
      countEl.textContent = `已递交 ${answered} 人`;
      if (!block.open) return null;
      return `<table class="lv-table"><thead><tr><th>${block.head || '事实线索'}</th>${[1, 2, 3, 4].map((k) => `<th>K${k}</th>`).join('')}<th>人数</th><th>对应参考</th><th>错误率</th></tr></thead><tbody>${block.clues.map((clue) => {
        const map = tally(block.case, clue.item);
        const all = total(map);
        const alt = clue.accept.reduce((sum, k) => sum + (map.get('K' + k) || 0), 0);
        // 错误：既不是参考对应、也不是可以成立的答案
        const wrong = Math.max(0, all - (map.get('K' + clue.answer) || 0) - alt);
        return `<tr><td>${esc(clue.text)}</td>${[1, 2, 3, 4].map((k) => {
          const n = map.get('K' + k) || 0;
          const cls = String(k) === clue.answer ? 'is-ref' : clue.accept.includes(String(k)) ? 'is-alt' : '';
          return `<td class="${cls}">${n}<small>${pct(n, all)}%</small></td>`;
        }).join('')}<td>${all}</td><td>${pct(map.get('K' + clue.answer) || 0, all)}%${clue.accept.length ? `<small>可成立 ${pct(alt, all)}%</small>` : ''}</td>
          <td class="lv-wrong${all && pct(wrong, all) >= WRONG_ALERT ? ' is-high' : ''}">${pct(wrong, all)}%<small>${wrong} 人</small></td></tr>`;
      }).join('')}</tbody></table><p class="lv-note">深色格为参考对应，浅色格为也可以成立的答案。错误率＝选了其他理论要点的人数比例（参考对应和可以成立的都不算错）；${WRONG_ALERT}% 及以上标红，值得重点讲评。</p>`;
    }
    return null;
  }

  function conceptView(block, countEl) {
    if (block.kind === 'cl-exit') {
      const lists = block.questions.map((_, i) => valuesOf(`exit.${i}`));
      const full = answers.filter((row) => block.questions.every((_, i) => Object.prototype.hasOwnProperty.call(row, `exit.${i}`))).length;
      countEl.textContent = `已递交 ${Math.max(0, ...lists.map((list) => list.length))} 人 · 全部 ${block.questions.length} 题都递交 ${full} 人`;
      if (!block.open) return null;
      const width = Math.max(...block.questions.map((q) => q.options.length));
      const letters = Array.from({ length: width }, (_, i) => String.fromCharCode(65 + i));
      return `<table class="lv-table"><thead><tr><th>题目</th>${letters.map((l) => `<th>${l}</th>`).join('')}<th>人数</th><th>正确率</th></tr></thead><tbody>${block.questions.map((q, i) => {
        const map = countMap(lists[i]);
        const all = lists[i].length;
        return `<tr><td>${i + 1}. ${esc(short(q.prompt, 28))}</td>${letters.map((_, j) => {
          if (j >= q.options.length) return '<td></td>';
          const n = map.get(String(j)) || 0;
          return `<td class="${j === q.answer ? 'is-ref' : ''}">${n}<small>${pct(n, all)}%</small></td>`;
        }).join('')}<td>${all}</td><td>${pct(map.get(String(q.answer)) || 0, all)}%</td></tr>`;
      }).join('')}</tbody></table><p class="lv-note">深色格为正确答案。</p>`;
    }
    const list = valuesOf(block.key);
    const all = list.length;
    countEl.textContent = block.kind === 'cl-count' ? `${all} 人${block.label}` : `已递交 ${all} 人`;
    if (!block.open || block.kind === 'cl-count') return null;
    if (block.kind === 'cl-option') {
      const map = countMap(list);
      return rateLine(map.get(String(block.answer)) || 0, all) + optionRows(block.options, map, all, block.answer);
    }
    if (block.kind === 'cl-poll') return optionRows(block.options, countMap(list), all, null);
    if (block.kind === 'cl-pick') {
      const map = countMap(list.flatMap((value) => String(value || '').split(',').filter(Boolean)));
      return '<p class="lv-rate">论据卡：每张被选的人数（每人最多选 2 张）</p>' + optionRows(block.options, map, all, null);
    }
    if (block.kind === 'cl-versus') {
      const before = valuesOf(block.preKey);
      const preMap = countMap(before);
      const postMap = countMap(list);
      countEl.textContent = `辩前 ${before.length} 人 · 辩后 ${all} 人`;
      return '<div class="lv-legend"><span><i class="is-pre"></i>辩前</span><span><i></i>辩后</span></div>' + block.options.map((option) => {
        const a = pct(preMap.get(option.key) || 0, before.length);
        const b = pct(postMap.get(option.key) || 0, all);
        const delta = b - a;
        return `<div class="lv-row is-pair"><span class="lv-label"><b>${esc(option.label)}</b>${esc(option.text)}</span>${bar(preMap.get(option.key) || 0, before.length, 'is-pre')}${bar(postMap.get(option.key) || 0, all)}
          <span class="lv-num">${a}% → ${b}%（${delta > 0 ? '+' : ''}${delta}）</span></div>`;
      }).join('') + '<p class="lv-note">看看哪一方说服了更多同学；改变立场的同学说说是哪条论据或哪句质询让你改变了。</p>';
    }
    if (block.kind === 'cl-stance') {
      const map = countMap(list.map((value) => (value && value.stance) || ''));
      return optionRows(block.stances.map((s) => ({ key: s, label: '', text: s })), map, all, null);
    }
    if (block.kind === 'cl-judge') {
      const perfect = list.filter((values) => Array.isArray(values) && block.answers.every((a, i) => values[i] === a)).length;
      return rateLine(perfect, all, ' · 全部判断正确') + '<div class="lv-legend"><span><i></i>说得对</span><span><i class="is-pre"></i>说得不对</span></div>' + block.statements.map((statement, i) => {
        const yes = list.filter((values) => Array.isArray(values) && values[i] === 1).length;
        const no = list.filter((values) => Array.isArray(values) && values[i] === 0).length;
        const right = block.answers[i] === 1 ? yes : no;
        return `<div class="lv-row is-pair"><span class="lv-label" title="${esc(statement)}"><b>${i + 1}</b><span class="lv-ref">${block.answers[i] === 1 ? '✓' : '✗'}</span> ${esc(statement)}</span>${bar(yes, yes + no)}${bar(no, yes + no, 'is-pre')}
          <span class="lv-num">对 ${yes} · 不对 ${no} · 正确率 ${pct(right, yes + no)}%</span></div>`;
      }).join('');
    }
    if (block.kind === 'cl-sort') {
      const perfect = list.filter((values) => Array.isArray(values) && block.answers.every((a, i) => values[i] === a)).length;
      return rateLine(perfect, all, block.perfect || ' · 全部分对') + `<table class="lv-table"><thead><tr><th>${esc(block.head || '项目')}</th>${block.bins.map((b) => `<th>${esc(b)}</th>`).join('')}<th>正确率</th></tr></thead><tbody>${block.items.map((item, i) => {
        const picks = list.map((values) => (Array.isArray(values) ? values[i] : null)).filter((v) => v !== null && v !== undefined);
        const map = countMap(picks);
        return `<tr><td>${esc(short(item, 24))}</td>${block.bins.map((_, j) => {
          const n = map.get(String(j)) || 0;
          return `<td class="${j === block.answers[i] ? 'is-ref' : ''}">${n}<small>${pct(n, picks.length)}%</small></td>`;
        }).join('')}<td>${pct(map.get(String(block.answers[i])) || 0, picks.length)}%</td></tr>`;
      }).join('')}</tbody></table>`;
    }
    if (block.kind === 'cl-values') {
      // 填空、计算有几个空时，先给“全部做对”的比例（只统计每个空都填了的学生）
      let whole = '';
      if (!block.single && block.fields.length > 1) {
        const complete = list.filter((values) => Array.isArray(values) && block.fields.every((_, i) => values[i] != null && String(values[i]).trim() !== ''));
        const perfect = complete.filter((values) => block.fields.every((field, i) => field.ok(values[i]))).length;
        whole = rateLine(perfect, complete.length, ' · 全部做对');
      }
      return whole + block.fields.map((field, i) => {
        const picks = list.map((values) => (block.single ? values : Array.isArray(values) ? values[i] : null)).filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
        const right = picks.filter((v) => field.ok(v)).length;
        const top = Array.from(countMap(picks.map((v) => String(v).trim())).entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);
        return `<div class="lv-field"><div><span>${esc(field.label)}　<span class="lv-ref">★ ${esc(field.answer)}</span></span><b>正确率 ${pct(right, picks.length)}%（${right}/${picks.length}）</b></div>
          <div class="lv-values">${top.map(([value, n]) => `<span class="${field.ok(value) ? 'is-ok' : ''}">${esc(value)} · ${n} 人</span>`).join('')}</div></div>`;
      }).join('');
    }
    if (block.kind === 'cl-chain') {
      // 学生页的第 i 句是正确顺序中的第 perm[i] 句
      const orders = list.filter((order) => Array.isArray(order) && order.length === block.perm.length);
      const perfect = orders.filter((order) => order.every((id, pos) => block.perm[id] === pos)).length;
      return rateLine(perfect, orders.length, ' · 全部排对') + block.texts.map((sentence, pos) => {
        const right = orders.filter((order) => block.perm[order[pos]] === pos).length;
        return `<div class="lv-row"><span class="lv-label" title="${esc(sentence)}"><b>${pos + 1}</b>${esc(sentence)}</span>${bar(right, orders.length)}<span class="lv-num">放对 ${right} 人 · ${pct(right, orders.length)}%</span></div>`;
      }).join('');
    }
    return null;
  }
  function render() { blocks.forEach(renderBlock); }

  // ---------- 停止递交 ----------
  function stopView(block) {
    const on = Boolean(block.stop) && stops.includes(block.stop);
    const hid = Boolean(status) || !stopReady || !block.stop;
    const sig = `${hid ? 1 : 0}|${block.busy ? 1 : 0}|${block.confirm ? 1 : 0}|${on ? 1 : 0}`;
    if (block._stopSig === sig) return;
    block._stopSig = sig;
    const button = block.box.querySelector('[data-lv-stop]');
    if (button.hidden !== hid) button.hidden = hid;
    if (button.disabled !== Boolean(block.busy)) button.disabled = Boolean(block.busy);
    button.classList.toggle('is-confirm', block.confirm && !on);
    button.classList.toggle('is-on', on);
    const lbl = block.busy ? '正在处理……' : on ? '恢复递交' : block.confirm ? '确认停止？' : '停止递交';
    if (button.textContent !== lbl) button.textContent = lbl;
    const tip = on ? '重新允许学生递交这道题' : PLAIN ? '停止后学生不能再递交这道题' : '停止后学生不能再递交这道题，没递交的同学拿不到这道题的修为';
    if (button.title !== tip) button.title = tip;
    const stoppedEl = block.box.querySelector('[data-lv-stopped]');
    if (stoppedEl && stoppedEl.hidden !== (hid || !on)) stoppedEl.hidden = hid || !on;
    block.box.classList.toggle('is-stopped', !hid && on);
  }
  async function toggleStop(block) {
    if (!room || status || !block.stop || block.busy) return;
    const on = stops.includes(block.stop);
    // 停止要确认：第一次点出现“确认停止？”，3 秒内再点一次才停止；恢复不用确认
    if (!on && !block.confirm) {
      block.confirm = true;
      block.error = '';
      clearTimeout(block.confirmTimer);
      block.confirmTimer = setTimeout(() => { block.confirm = false; renderBlock(block); }, 3000);
      renderBlock(block);
      return;
    }
    clearTimeout(block.confirmTimer);
    block.confirm = false;
    block.busy = true;
    renderBlock(block);
    try {
      stops = window.ClassLive.stopList(await backend.rpc('ck_stop_item', { p_classroom: Number(room.id), p_item: block.stop, p_stop: !on }));
      block.error = '';
      // 辩论赛：辩后投票停止递交后按票数公布胜负（live-debate.js 听这个事件）
      document.dispatchEvent(new CustomEvent('classlive:stops', { detail: { source: 'results', item: block.stop, stopped: !on, stops } }));
    } catch (error) {
      console.warn('[停止递交]', error);
      block.error = on ? '恢复没有成功，请再试一次' : '停止没有成功，请再试一次';
    } finally {
      block.busy = false;
      render();
    }
  }
  // 辩论流程图里“停止递交，公布胜负”停止了辩后投票：这里的按钮马上跟着变
  document.addEventListener('classlive:stops', (event) => {
    const detail = event.detail || {};
    if (detail.source === 'results' || !Array.isArray(detail.stops)) return;
    stops = detail.stops;
    render();
  });
  async function loadStops() {
    if (!room || status) { stops = []; return; }
    try {
      stops = window.ClassLive.stopList(await backend.rpc('ck_stopped_items', { p_classroom: Number(room.id) }));
      stopReady = true;
    } catch (error) {
      // 后台还没有执行“停止递交”的 SQL：不显示按钮
      stopReady = false;
      stops = [];
    }
  }

  // ---------- 解答等老师核对后才给学生看（2026-11-26） ----------
  // reveal：本课堂已经放开的题（后台 ck_revealed_items）。all＝全部放开了（工作台点过“发布答案”，或本班已经上了后面的课）
  let reveal = { all: false, items: [], published: null, passed: false };
  let revealReady = false;   // 后台有这项功能（已执行相应 SQL）时才显示按钮、才自动放开
  const applyReveal = (value) => {
    const res = (Array.isArray(value) ? value[0] : value) || {};
    reveal = { all: Boolean(res.all), items: Array.isArray(res.items) ? res.items.map(String) : [], published: res.published || null, passed: Boolean(res.passed) };
  };
  const revealed = (block) => reveal.all || (block.reveal.length > 0 && block.reveal.every((item) => reveal.items.includes(item)));
  function revealView(block) {
    const button = block.box.querySelector('[data-lv-reveal]');
    if (!button) return;
    const on = revealed(block);
    const hid = Boolean(status) || !revealReady || !block.reveal.length;
    const sig = `${hid ? 1 : 0}|${block.revealBusy ? 1 : 0}|${reveal.all ? 1 : 0}|${reveal.published ? 1 : 0}|${on ? 1 : 0}`;
    if (block._revSig === sig) return;
    block._revSig = sig;
    if (button.hidden !== hid) button.hidden = hid;
    const dis = Boolean(block.revealBusy || reveal.all);
    if (button.disabled !== dis) button.disabled = dis;
    button.classList.toggle('is-on', on);
    const lbl = block.revealBusy ? '正在处理……' : reveal.all ? '答案已全部发布' : on ? '学生已能看解答' : '给学生看解答';
    if (button.textContent !== lbl) button.textContent = lbl;
    const gateNote = PLAIN ? '（仍要先递交）' : '（仍要先递交、普通解答要到筑基）';
    const tip = reveal.all ? (reveal.published ? `已在工作台点过“发布答案”，本课堂的解答学生都能看了${gateNote}` : '本班已经上了后面的课，这次课的解答自动放开了')
      : on ? `这道题的解答学生已经能看${gateNote}。点一下收回`
        : '学生递交这道题以后，要等老师在题目上点“核对”（会自动放开；点“看解答”不放开）或点这里，才能看解答';
    if (button.title !== tip) button.title = tip;
  }
  async function sendReveal(items, on, block) {
    if (OFFLINE || !backend || !room || status || !items.length) return;
    if (block) { block.revealBusy = true; renderBlock(block); }
    try {
      applyReveal(await backend.rpc('ck_reveal_items', { p_classroom: Number(room.id), p_items: items, p_on: on }));
      revealReady = true;
      if (block) block.error = '';
    } catch (error) {
      console.warn('[给学生看解答]', error);
      if (block) block.error = on ? '没有放开成功，请再点一次' : '没有收回成功，请再点一次';
    } finally {
      if (block) block.revealBusy = false;
      render();
    }
  }
  function toggleReveal(block) {
    if (!room || status || !revealReady || !block.reveal.length || block.revealBusy || reveal.all) return;
    sendReveal(block.reveal, !revealed(block), block);
  }
  // 老师在题目上点“核对”：自动把这道题放开；点“重做”：自动把这道题收回。
  // 2026-12-03 用户：“点击重做的同时也要收回给学生看解答。点击“看解答”不会触发给学生看解答，只有核对才触发。”
  //   所以“看解答”“直接看解答”“直接看参考表述”“写好了，对照参考表述”“揭晓”“跳过，直接学概念”和展开“查看解析”“参考答案”一类折叠解析，都只在大屏上看，不再放开；
  //   要放开就点题目上的“核对”，或“学生实时结果”里的“给学生看解答”，课后在工作台点“发布答案”。
  //   以按钮上的字为准：习经同一个 data-quiz-check 也用在辩论的“看论据卡怎么用”，那个不算核对（论据卡由辩论流程放开，live-debate.js）；
  //   “重做”还包括政经概念串联的“恢复打乱”。工作台“发布答案”（全部放开）以后，逐题收回不起作用，要在工作台点“收回答案”。
  //   2026-12-03（阶段 370）政经全屏游戏的小资料闯关题（quest_games.py 的课堂版）用自己的 [data-tk-check]“核对”、[data-tk-redo]“重做”，同样算
  const CHECK_CONTROLS = '[data-action="check"], [data-action="challenge"], [data-quiz-check], [data-match-check], [data-tk-check]';
  const REDO_CONTROLS = '[data-action="reset"], [data-discover-redo], [data-aha-redo], [data-quiz-redo], [data-match-reset], [data-tk-redo]';
  const labelOf = (control) => String(control.textContent || '').replace(/\s+/g, '');
  // 这个按钮管的是哪几道题：范围包住它的块里，取最里面的（如“变一变”在“用一用”里面：点“变一变”的按钮只管“变一变”）。
  // 习经每组快问快答的“四步解析”（题号 NN:steps-qN）没有“学生实时结果”块，跟着这一组最后一道小题的“核对”“重做”走
  //   （学生页四步解析也是这一组最后一题递交完才解锁）；核心研讨题的解析（NN:qN）没有“核对”，由工作台“发布答案”放开
  function itemsOf(control) {
    const items = new Set();
    const inside = blocks.filter((block) => block.reveal.length && block.scope && block.scope.contains(control));
    inside.filter((a) => !inside.some((b) => b !== a && b.scope !== a.scope && a.scope.contains(b.scope)))
      .forEach((block) => block.reveal.forEach((item) => items.add(item)));
    if (!CONCEPT) {
      const group = control.closest('.quiz-group[id^="case-"]');
      const quizzes = group ? group.querySelectorAll('[data-quiz]') : [];
      const last = quizzes.length ? quizzes[quizzes.length - 1] : null;
      const match = ((group || {}).id || '').match(/^case-(\d{2})-q(\d{2})$/);
      if (match && last && last.contains(control)) items.add(`${match[1]}:steps-q${Number(match[2])}`);
    }
    return Array.from(items);
  }
  function autoReveal(control) {
    if (OFFLINE || !revealReady || !room || status || reveal.all) return;
    const fresh = itemsOf(control).filter((item) => !reveal.items.includes(item));
    if (fresh.length) sendReveal(fresh, true, null);
  }
  function autoRetract(control) {
    if (OFFLINE || !revealReady || !room || status || reveal.all) return;
    const shown = itemsOf(control).filter((item) => reveal.items.includes(item));
    if (shown.length) sendReveal(shown, false, null);
  }
  if (!OFFLINE) {
    document.addEventListener('click', (event) => {
      const target = event.target && event.target.closest ? event.target : null;
      if (!target || target.closest('.lv')) return;
      const check = target.closest(CHECK_CONTROLS);
      if (check) { if (/核对/.test(labelOf(check))) autoReveal(check); return; }
      const redo = target.closest(REDO_CONTROLS);
      if (redo && /重做|恢复打乱/.test(labelOf(redo))) autoRetract(redo);
    }, true);
  }
  // 辩论流程进入“论据卡对一对”时放开了论据卡的解答（live-debate.js）：重新读一次，按钮跟着变
  document.addEventListener('classlive:reveals-changed', () => { loadReveals().then(render); });
  async function loadReveals() {
    if (OFFLINE || !room || status) { reveal = { all: false, items: [], published: null, passed: false }; return; }
    try {
      applyReveal(await backend.rpc('ck_revealed_items', { p_classroom: Number(room.id) }));
      revealReady = true;
    } catch (error) {
      // 后台还没有执行“解答等老师核对”的 SQL：不显示按钮，学生端照旧（递交后就能看）
      revealReady = false;
    }
  }

  async function loadRoom() {
    try {
      const rooms = await backend.fetchAll('classrooms', { course: config.course });
      room = window.ClassLive.pickRoom(rooms, config.course, chapter);
      if (!room) status = '还没有发布课堂，发布后这里显示学生的递交结果。';
      else if (room.chapter !== chapter) status = `当前课堂“${esc(room.name)}”不是${HERE}，这里暂不显示学生结果。`;
      else status = '';
      if (!room || String(room.id) !== homeworkRoom) { homeworkRoom = room ? String(room.id) : ''; known.clear(); cursor = null; answers = []; }
      await loadStops();
      await loadReveals();
    } catch (error) {
      room = null;
      status = '请先<a href="/teacher/" target="_blank" rel="noopener">登录教师工作台</a>，再刷新本页。';
    }
  }
  let lastLoad = 0;
  // 概念学习课程：读作业（只取有变化的行）；同一学号多行时合并，每题取最早递交的
  let homeworkRoom = '';
  let cursor = null;
  const known = new Map();
  const millis = (value) => Date.parse(String(value || '').replace(/(\.\d{3})\d+/, '$1'));
  async function loadHomework() {
    const rows = await backend.fetchAll('homework', { classroom: Number(room.id) }, cursor ? { since: ['updated_at', cursor] } : {});
    rows.forEach((row) => known.set(String(row.id), row));
    const latest = Math.max(0, ...Array.from(known.values()).map((row) => millis(row.updated_at)).filter(Number.isFinite));
    cursor = latest ? new Date(latest - 60000).toISOString() : null;
    const bySid = new Map();
    Array.from(known.values()).forEach((row) => {
      const merged = bySid.get(row.sid) || {};
      Object.entries(row.payload || {}).forEach(([key, entry]) => {
        if (!entry || typeof entry !== 'object' || !('v' in entry)) return;
        if (!merged[key] || millis(entry.at) < millis(merged[key].at)) merged[key] = entry;
      });
      bySid.set(row.sid, merged);
    });
    // 全屏游戏的小资料闯关题（2026-12-03 阶段 370）：作答在 ck_choices（“案例号:tk-N”，每人每题以第一次为准），并进同一位学生的作答里
    if (blocks.some((block) => /^\d{2}:tk-\d+$/.test(String(block.key || '')))) {
      const docs = (await backend.fetchAll('choices', { classroom: Number(room.id) })).filter((doc) => /^tk-\d+$/.test(String(doc.item)))
        .sort((a, b) => (millis(a.created_at) || Number(a.ts) || 0) - (millis(b.created_at) || Number(b.ts) || 0));
      docs.forEach((doc) => {
        const merged = bySid.get(doc.sid) || {};
        const key = `${doc.case}:${doc.item}`;
        if (!merged[key]) merged[key] = { v: String(doc.choice), at: doc.created_at };
        bySid.set(doc.sid, merged);
      });
    }
    answers = Array.from(bySid.values()).map((merged) => Object.fromEntries(Object.entries(merged).map(([key, entry]) => [key, entry.v])));
  }
  async function loadChoices(force) {
    if (!room || status) return;
    // 页面在后台时降为每 30 秒一次，切回前台立即刷新
    if (!force && document.hidden && Date.now() - lastLoad < HIDDEN_MS) return;
    lastLoad = Date.now();
    if (CONCEPT) {
      try { await loadHomework(); } catch (error) { console.warn('[实时结果]', error); }
      return;
    }
    try {
      // 每题只收第一次递交；更早的旧记录可能有改选，取最新一条
      const docs = window.ClassLive.latest(
        await backend.fetchAll('choices', { classroom: Number(room.id) }),
        (doc) => `${doc.sid}|${doc.case}|${doc.item}`,
      );
      latestDocs = docs.map((doc) => ({ sid: doc.sid, case: doc.case, item: doc.item, choice: String(doc.choice) }));
      const next = new Map();
      docs.forEach((doc) => {
        const key = `${doc.case}|${doc.item}`;
        const map = next.get(key) || new Map();
        map.set(String(doc.choice), (map.get(String(doc.choice)) || 0) + 1);
        next.set(key, map);
      });
      counts = next;
      // 后测改选的理由：有“后测”的块展开着才读（文字作答里题号 post-why 的几行）
      if (blocks.some((block) => block.kind === 'prepost' && block.open)) {
        // 2026-12-03 起后测是四选一（post2），理由的题号是 post2-why；这一页用哪个题号看后测那一块（block.postItem）
        const whyItems = Array.from(new Set(blocks.filter((block) => block.kind === 'prepost').map((block) => `${block.postItem || 'post'}-why`)));
        whyRows = (await Promise.all(whyItems.map(async (item) => (await backend.fetchAll('answers', { classroom: Number(room.id), item }))
          .map((row) => ({ sid: row.sid, case: row.case, item, text: String(row.text || '') }))))).flat();
      }
    } catch (error) {
      console.warn('[实时投票]', error);
    }
  }

  // ---------- 离线版：导入学生导出的文件 ----------
  function offlineImport() {
    const STORE_KEY = `classlive-import:${config.course}:${chapter}`;
    const dataNode = document.getElementById('concept-data');
    const pollSpec = dataNode ? (JSON.parse(dataNode.textContent).poll || null) : null;
    const bar = document.createElement('div');
    bar.className = 'lv-import';
    bar.setAttribute('data-ix', '');
    bar.innerHTML = '<span data-lv-import-state></span><label>导入学生文件<input type="file" accept=".html,.htm,text/html" multiple data-lv-files></label>'
      + '<button type="button" data-lv-clear>清空</button>';
    ['click', 'keydown', 'keyup'].forEach((type) => bar.addEventListener(type, (event) => event.stopPropagation()));
    document.body.appendChild(bar);
    const stateEl = bar.querySelector('[data-lv-import-state]');
    let students = {};   // 学号 → { name, class_name, answers: {题目编号: {v, at}} }
    try { students = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (error) { students = {}; }
    const apply = (notice) => {
      const list = Object.values(students);
      if (CONCEPT) {
        answers = list.map((row) => Object.fromEntries(Object.entries(row.answers).map(([key, entry]) => [key, entry.v])));
      } else {
        // 章节案例：{"01:pre": "2", "01:match": ["1","3",…], "01:sim-1": "B", …} → 各题选项人数
        const next = new Map();
        const add = (key, value) => { const map = next.get(key) || new Map(); map.set(String(value), (map.get(String(value)) || 0) + 1); next.set(key, map); };
        list.forEach((row) => Object.entries(row.answers).forEach(([key, entry]) => {
          const [caseNo, item] = key.split(':');
          if (item === 'match' && Array.isArray(entry.v)) entry.v.forEach((value, i) => { if (value) add(`${caseNo}|match-${i + 1}`, `K${value}`); });
          // 2026-12-03：前后测 pre2、post2；连线消消乐的值是“左-右”几对（1-6,2-7,……），也收
          else if (/^(pre2?|post2?|sim-\d+|transfer-k|debate-(side|pre|post)|rt-role|biz-role)$/.test(item) || (typeof entry.v === 'string' && /^[\w,-]+$/.test(entry.v) && entry.v.length <= 40)) add(`${caseNo}|${item}`, entry.v);
        }));
        counts = next;
        latestDocs = list.flatMap((row, i) => Object.entries(row.answers).map(([key, entry]) => {
          const [caseNo, item] = key.split(':');
          return { sid: row.sid || String(i), case: caseNo, item, choice: String(entry.v) };
        }));
      }
      status = list.length ? '' : '离线统计：点右下角“导入学生文件”，选择学生发来的导出文件（可一次选多个）。';
      // 案例 01 的课堂投票（讲解版里没有投票区块，结果显示在这里）
      let poll = '';
      if (CONCEPT && pollSpec && list.length) {
        const votes = list.map((row) => row.answers.poll && row.answers.poll.v).filter(Boolean);
        poll = ` · 课堂投票：${(pollSpec.options || []).map((o) => `${o.label} ${votes.filter((v) => v === o.value).length} 人`).join('，')}`;
      }
      stateEl.textContent = list.length ? `离线统计：已导入 ${list.length} 人${poll}${notice ? ' · ' + notice : ''}` : `离线统计${notice ? '：' + notice : ''}`;
      render();
    };
    const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(students)); } catch (error) { /* 文件太多时只保留在本次打开的页面里 */ } };
    const parse = (html) => {
      const node = new DOMParser().parseFromString(html, 'text/html').getElementById('classlive-export');
      return node ? JSON.parse(node.textContent) : null;
    };
    bar.querySelector('[data-lv-files]').addEventListener('change', async (event) => {
      let added = 0;
      const skipped = [];
      for (const file of Array.from(event.target.files || [])) {
        try {
          const data = parse(await file.text());
          if (!data || data.format !== 'classlive-export') { skipped.push(`${file.name}（不是导出的作答文件）`); continue; }
          if (data.course !== config.course || data.unit !== chapter) { skipped.push(`${file.name}（不是本页的${CONCEPT ? '案例' : '章节'}）`); continue; }
          const sid = String((data.student && data.student.sid) || '').trim() || `未填学号:${(data.student && data.student.name) || file.name}`;
          const row = students[sid] || { name: (data.student && data.student.name) || '', class_name: (data.student && data.student.class_name) || '', answers: {} };
          // 每题只算第一次递交：同一学号多份文件时取最早的
          Object.entries(data.answers || {}).forEach(([key, entry]) => {
            const old = row.answers[key];
            if (!old || (entry.at && old.at && entry.at < old.at)) row.answers[key] = entry;
          });
          students[sid] = row;
          added += 1;
        } catch (error) {
          skipped.push(`${file.name}（无法读取）`);
        }
      }
      event.target.value = '';
      save();
      apply(`本次读入 ${added} 份${skipped.length ? `，跳过 ${skipped.length} 份` : ''}`);
      if (skipped.length) { if (window.ClassLive && window.ClassLive.alert) window.ClassLive.alert({ eyebrow: '离线导入', title: `有 ${skipped.length} 个文件未能导入`, bullets: skipped, tone: 'warn', icon: 'warn' }); else window.alert(`以下文件没有导入：\n${skipped.join('\n')}`); }
    });
    bar.querySelector('[data-lv-clear]').addEventListener('click', async () => {
      if (!Object.keys(students).length) return;
      const ok = window.ClassLive && window.ClassLive.confirm ? await window.ClassLive.confirm({
        eyebrow: '离线导入',
        title: '清空本页已导入的学生作答？',
        tone: 'warn',
        icon: 'trash',
        message: '仅清空本页当前的导入统计，学生发来的原始文件不受影响，随时可以重新导入。',
        cancelText: '先不清空',
        okText: '确认清空',
      }) : window.confirm('清空本页已导入的学生作答？（学生发来的文件不受影响，可以重新导入）');
      if (!ok) return;
      students = {};
      try { localStorage.removeItem(STORE_KEY); } catch (error) { /* 忽略 */ }
      apply('');
    });
    apply('');
  }

  if (OFFLINE) { offlineImport(); return; }

  (async () => {
    const session = await backend.session().catch(() => null);
    if (!session || session.anonymous) {
      status = '请先<a href="/teacher/" target="_blank" rel="noopener">登录教师工作台</a>，再刷新本页，即可显示学生的递交结果。';
      render();
      return;
    }
    await loadRoom();
    await loadChoices(true);
    render();
    document.addEventListener('visibilitychange', async () => { if (!document.hidden) { await loadChoices(true); render(); } });
    setInterval(async () => { await loadChoices(); render(); }, REFRESH_MS);
    setInterval(async () => { await loadRoom(); render(); }, ROOM_MS);
  })();
})();
