/* 《金融机构与市场》教师用的“期中经营模拟成绩”页。
 *   · 支持学生单选一款（《行长的一年》或《掌舵营业部》）或两款都体验：每位同学汇总为一个成绩词条（双玩学生上下并列展示两款明细），
 *     最终期中成绩自动取该同学“已递交游戏”中的最高重算总评（均分也按每位已交卷同学的最终最高分统计，不重复计人）；
 *   · 总评由本页用对应游戏引擎从后台存档权威重算（《行长的一年》按初始种子＋动作日志重放复算并识别教师复核分），不采信客户端自报分数；
 *   · 支持按款独立执行“允许重开”“下载存档”“撤回递交”“重置该款”（不影响该同学另一款游戏的存档与成绩）；
 *   · 导出成绩表（CSV，每位同学严格一行：含期中最终成绩、计分来源，以及两款游戏各自的结算月数、重算总评与递交时间）。
 */
(function () {
  'use strict';
  const config = window.CLASS_LIVE_CONFIG;
  const host = document.querySelector('[data-midterm-console]');
  if (!config || !host || !window.FimGame) return;
  const { api, backend, SETTINGS, GAMES, doneOf, settingsOk } = window.FimGame;
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const stamp = (at) => { const ms = Date.parse(at); return !at || Number.isNaN(ms) ? '' : new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms)).replace(/\//g, '-'); };
  const sidKey = (sid) => String(sid || '').replace(/\s+/g, '').toUpperCase();
  const checkKey = (sid, game) => `${sidKey(sid)}|${game}`;
  const GAME_ORDER = ['bank', 'broker'];
  const params = new URLSearchParams(location.search);
  const state = { klass: null, rooms: [], room: null, rows: [], log: [], checked: new Map(), problem: '正在连接课堂后台……', note: '', search: '', filter: 'all' };
  const ENGINES = { bank: window.BankGame, broker: window.BrokerGame };
  const fmt1 = (v) => {
    const n = Number(v);
    if (v == null || !Number.isFinite(n)) return '—';
    return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
  };

  function recheck(row, wrapper) {
    const out = { ok: false, total: null, cap: null, parts: null, brokerComp: null, skills: null, branch: null, note: '', flags: [] };
    const b52 = row.game === 'broker' && wrapper && wrapper.broker52 && typeof wrapper.broker52 === 'object' ? wrapper.broker52 : null;
    const brt = window.__FIM_BROKER_RUNTIME__ || null;
    if (b52 && brt && b52.progress) {
      try {
        const run = brt.Run.load(b52.progress);
        const st = run.stats();
        const total = Math.round(Number(st.score) * 100) / 100;
        const cap = st.cap != null ? Number(st.cap) : 100;
        const comp = st.assessment && st.assessment.parts
          ? Object.fromEntries(Object.entries(st.assessment.parts).map(([k, p]) => [k, p.earned]))
          : null;
        const comment = (b52.comment && String(b52.comment).trim()) || (row.summary && row.summary.mark && row.summary.mark.feedback) || '';
        if (comment) out.note = '已评阅';
        out.ok = true;
        out.total = total;
        out.cap = cap;
        out.brokerComp = comp;
        out.parts = st.parts || null;
        if (Number(run.cfg.months) !== SETTINGS.months || run.cfg.difficulty !== SETTINGS.difficulty || String(run.cfg.seed || '') !== SETTINGS.seed) {
          out.flags.push('任期设置不对');
        }
        if (Number(st.completed) !== Number(row.done)) out.flags.push('月数与后台记录不一致');
        if (row.submitted_at && !run.signed) out.flags.push('缺少交卷签名事件');
        if (row.summary && row.summary.score != null && Math.abs(Number(row.summary.score) - total) > 0.011) {
          out.flags.push(`记录分是 ${row.summary.score} 分`);
        }
      } catch (error) {
        out.flags.push(`存档无效：${String(error.message || error).slice(0, 40)}`);
      }
      return out;
    }

    const Engine = ENGINES[row.game] || (row.game === 'bank' && window.__FIM_BANK_RUNTIME__ && window.__FIM_BANK_RUNTIME__.BankGame);
    const b27 = row.game === 'bank' && wrapper && wrapper.bank27 && typeof wrapper.bank27 === 'object' ? wrapper.bank27 : null;
    const rt = window.__FIM_BANK_RUNTIME__ || null;
    let s = wrapper && wrapper.game;
    if (!s && !b27) { out.flags.push('后台没有存档'); return out; }
    try {
      if (b27 && rt && b27.course && Array.isArray(b27.actionLog)) {
        let cur = { game: rt.fresh(b27.course), answers: {} };
        for (let i = 0; i < b27.actionLog.length; i += 32) {
          cur = rt.replay(cur, b27.actionLog.slice(i, i + 32));
        }
        s = cur.game;
      }
      const game = new Engine({}, JSON.parse(JSON.stringify(s)));
      const score = game.score();
      let finalTotal = score.total;
      const mark = (b27 && b27.counted && b27.counted.mark) || (row.summary && row.summary.mark) || null;
      const collected = Boolean((b27 && b27.counted && b27.counted.collected) || (row.summary && row.summary.collected));
      if (mark && typeof mark === 'object' && typeof mark.feedback === 'string') {
        const rep = Number(row.summary && row.summary.score);
        if (Number.isFinite(rep) && Math.abs(rep - score.total) > 0.011 && rep >= 0 && rep <= score.cap) {
          finalTotal = Math.round(rep * 100) / 100;
          out.note = `已复核（原${score.total}）`;
        } else {
          out.note = '已评阅';
        }
      } else if (collected) {
        out.note = '教师代收';
      }
      out.ok = true;
      out.total = finalTotal;
      out.cap = score.cap;
      out.skills = score.skills != null ? score.skills : null;
      out.branch = score.branchScore != null ? score.branchScore : null;
      out.parts = score.parts || { operating: score.operating, customer: score.customer, risk: score.risk, compliance: score.compliance, learning: score.learning };
      if (!settingsOk(s)) out.flags.push('任期设置不对');
      if (doneOf(s) !== Number(row.done)) out.flags.push('月数与后台记录不一致');
      if (!mark && row.summary && row.summary.score != null && Math.abs(Number(row.summary.score) - score.total) > 0.011) {
        out.flags.push(`记录分是 ${row.summary.score} 分`);
      }
    } catch (error) { out.flags.push(`存档无效：${String(error.message || error).slice(0, 40)}`); }
    return out;
  }

  const people = () => {
    const roster = (state.klass && Array.isArray(state.klass.roster) ? state.klass.roster : [])
      .map((p) => ({ sid: sidKey(p.sid), name: p.name, extra: Boolean(p.extra) }));
    const bySid = new Map(roster.map((p) => [p.sid, { ...p, games: {}, gameList: [] }]));
    state.rows.forEach((row) => {
      const k = sidKey(row.sid);
      if (!bySid.has(k)) bySid.set(k, { sid: k, name: row.name, outside: true, games: {}, gameList: [] });
      const entry = bySid.get(k);
      if (!entry.name && row.name) entry.name = row.name;
      entry.games[row.game] = row;
    });
    bySid.forEach((entry) => {
      entry.gameList = GAME_ORDER.filter((g) => Boolean(entry.games[g]));
    });
    return Array.from(bySid.values()).sort((a, b) => (a.gameList.length ? 1 : 0) - (b.gameList.length ? 1 : 0) || a.sid.localeCompare(b.sid));
  };

  // 计算某位同学的最终期中成绩（在已递交的游戏中取最高重算总评）
  function bestOf(person) {
    const submitted = [];
    let pendingSub = false;
    person.gameList.forEach((g) => {
      const r = person.games[g];
      if (!r || !r.submitted_at) return;
      const c = state.checked.get(checkKey(person.sid, g));
      if (!c) { pendingSub = true; return; }
      if (c.total != null && Number.isFinite(Number(c.total))) {
        submitted.push({ game: g, name: (GAMES[g] || {}).name || g, total: Number(c.total), check: c, row: r });
      }
    });
    submitted.sort((a, b) => b.total - a.total);
    if (!submitted.length) {
      return { total: null, game: null, name: '', check: null, row: null, submittedCount: 0, pendingSub };
    }
    const top = submitted[0];
    const tie = submitted.length > 1 && Math.abs(submitted[0].total - submitted[1].total) < 0.005;
    return {
      total: top.total,
      game: top.game,
      name: tie ? `${submitted[0].name}／${submitted[1].name}（同分）` : top.name,
      check: top.check,
      row: top.row,
      submittedCount: submitted.length,
      tie,
      pendingSub,
    };
  }

  function statusOf(person) {
    if (!person.gameList.length) return 'none';
    if (person.gameList.some((g) => Boolean(person.games[g].submitted_at))) return 'submitted';
    return 'active';
  }

  function paint() {
    if (state.problem) { host.innerHTML = `<div class="fim-card"><p>${state.problem}</p></div>`; return; }
    const room = state.room;
    const allPeople = people();
    const submittedStudents = allPeople.filter((p) => statusOf(p) === 'submitted');
    const activeStudents = allPeople.filter((p) => statusOf(p) === 'active');
    const unstartedCount = allPeople.filter((p) => statusOf(p) === 'none').length;
    const bankCount = allPeople.filter((p) => Boolean(p.games.bank)).length;
    const bankSubCount = allPeople.filter((p) => Boolean(p.games.bank && p.games.bank.submitted_at)).length;
    const brokerCount = allPeople.filter((p) => Boolean(p.games.broker)).length;
    const brokerSubCount = allPeople.filter((p) => Boolean(p.games.broker && p.games.broker.submitted_at)).length;
    const bothCount = allPeople.filter((p) => Boolean(p.games.bank && p.games.broker)).length;

    const list = allPeople.filter((p) => {
      if (state.filter !== 'all' && statusOf(p) !== state.filter) return false;
      return !state.search || `${p.sid}${p.name}`.includes(state.search);
    });

    const finalScores = submittedStudents.map((p) => bestOf(p).total).filter((v) => v != null);
    const avg = finalScores.length ? (finalScores.reduce((t, v) => t + v, 0) / finalScores.length).toFixed(1) : '—';
    const deadlineLocal = room.deadline ? new Date(Date.parse(room.deadline) - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
    const bankQuery = `?class=${encodeURIComponent(state.klass.id)}&room=${encodeURIComponent(state.room.id)}`;
    const roomStatus = room.is_current ? (room.submissions_open ? { cls: 'is-ok', text: '开放中' } : { cls: 'is-warn', text: '已结束提交' }) : { cls: 'is-muted', text: '已停止' };

    const renderStudentRows = (p) => {
      if (!p.gameList.length) {
        return `<tr class="is-first is-none"><td class="mid-sid">${esc(p.sid)}</td><td class="mid-name">${esc(p.name || '')}</td><td>—</td><td colspan="4"><span class="mid-pill is-muted">尚未开启</span></td></tr>`;
      }
      const best = bestOf(p);
      const n = p.gameList.length;
      let finalCell = '—';
      if (best.total != null) {
        finalCell = `<span class="mid-final-num">${best.total}</span>${best.submittedCount > 1 ? `<span class="mid-subline">取最高 · ${esc(best.name)}</span>` : ''}`;
      } else if (best.pendingSub) {
        finalCell = '<span class="mid-subline">正在重算…</span>';
      } else if (p.gameList.some((g) => p.games[g].ended)) {
        finalCell = '<span class="mid-pill is-warn">待交卷</span>';
      }

      return p.gameList.map((g, idx) => {
        const r = p.games[g];
        const c = state.checked.get(checkKey(r.sid, g));
        const gName = (GAMES[g] || {}).name || g;
        const isWinner = best.total != null && (best.tie || best.game === g) && Boolean(r.submitted_at);
        const mutedSecondary = n > 1 && best.submittedCount > 1 && !isWinner;
        const winBadge = n > 1 && isWinner ? ' <span class="mid-pill is-win">★ 最高</span>' : '';

        let statePill = '<span class="mid-pill is-run">进行中</span>';
        if (r.submitted_at) statePill = '<span class="mid-pill is-ok">已交卷</span>';
        else if (r.ended) statePill = '<span class="mid-pill is-warn">待交卷</span>';
        const restartTag = (r.restarts > 0 || r.restarts_allowed > 0)
          ? ` <span class="mid-pill is-muted" title="已用重开 / 批准重开次数">重开 ${r.restarts}/${r.restarts_allowed}</span>`
          : '';
        const timeText = r.submitted_at
          ? `交卷 ${stamp(r.submitted_at)}`
          : (r.updated_at ? `保存 ${stamp(r.updated_at)}` : '刚开启');
        const stInfo = g === 'bank' && r.summary && r.summary.stationCount && !r.ended
          ? ` · 轮岗${r.summary.stationCount}笔`
          : (g === 'broker' && r.summary && r.summary.stationPassed && !r.ended ? ` · 轮岗${r.summary.stationPassed}/${r.summary.stationRequired || 15}项` : '');

        const subParts = c && c.parts
          ? Object.entries({ operating: '营', customer: '客', risk: '风', compliance: '合', learning: '学' })
            .map(([k, label]) => `${label}${fmt1(c.parts[k])}`).join(' ')
          : '';
        const brokerParts = c && c.brokerComp
          ? `首过 ${fmt1(c.brokerComp.first)} · 操作 ${fmt1(c.brokerComp.ops)} · 决策 ${fmt1(c.brokerComp.decision)} · 结果 ${fmt1(c.brokerComp.result)}`
          : '';
        const breakdown = brokerParts
          ? brokerParts
          : (c && c.skills != null && c.branch != null
            ? `实操 ${fmt1(c.skills)} · 经营 ${fmt1(c.branch)}（${subParts}）`
            : subParts);
        const capTag = c && c.cap != null && c.cap < 100 ? ` <span class="mid-pill is-warn">封顶 ${c.cap}</span>` : '';
        const noteTag = c && c.note ? ` <span class="mid-pill is-run">${esc(c.note)}</span>` : '';
        const flags = c ? c.flags.map((f) => `<em class="mid-flag">${esc(f)}</em>`).join('') : '';
        let scoreCell = '—';
        if (c && c.total != null) {
          scoreCell = `<b>${c.total}</b>${capTag}${noteTag}${flags}${breakdown ? `<span class="mid-subline">${esc(breakdown)}</span>` : ''}`;
        } else if (!c && (r.done || (r.summary && (r.summary.stationCount || r.summary.stationPassed)))) {
          scoreCell = '<span class="mid-subline">正在重算…</span>';
        } else if (flags) {
          scoreCell = flags;
        }

        const leadCells = idx === 0
          ? `<td class="mid-sid" rowspan="${n}">${esc(p.sid)}</td><td class="mid-name" rowspan="${n}">${esc(p.name || r.name || '')}${p.outside ? '<em class="mid-flag">名单外</em>' : ''}</td><td rowspan="${n}">${finalCell}</td>`
          : '';
        const rowCls = [idx === 0 ? 'is-first' : 'is-sub', mutedSecondary ? 'is-muted-row' : ''].filter(Boolean).join(' ');
        return `<tr class="${rowCls}">${leadCells}
          <td style="white-space:nowrap"><b>${esc(gName)}</b>${winBadge}</td>
          <td style="white-space:nowrap"><b>${r.done}/${SETTINGS.months}</b> 月 ${statePill}${restartTag}<span class="mid-subline">${esc(timeText + stInfo)}</span></td>
          <td>${scoreCell}</td>
          <td class="mid-acts"><button type="button" data-act="allow" data-sid="${esc(r.sid)}" data-game="${esc(g)}" title="批准重开一次《${esc(gName)}》">重开</button><button type="button" data-act="json" data-sid="${esc(r.sid)}" data-game="${esc(g)}" title="下载《${esc(gName)}》存档 JSON">存档</button>${r.submitted_at ? `<button type="button" data-act="reopen" data-sid="${esc(r.sid)}" data-game="${esc(g)}" title="撤回《${esc(gName)}》交卷锁定">撤回</button>` : ''}<button type="button" class="is-warn" data-act="reset" data-sid="${esc(r.sid)}" data-game="${esc(g)}" title="清空《${esc(gName)}》存档记录（不影响另一款）">重置</button></td></tr>`;
      }).join('');
    };

    host.innerHTML = `
      <div class="fim-card mid-head-card">
        <div class="mid-head-top">
          <div class="mid-head-title">
            <strong>${esc(room.name)}</strong>
            <span class="mid-pill ${roomStatus.cls}">${roomStatus.text}</span>
            <span class="mid-head-meta">课堂码 <b>${esc(room.code)}</b> · ${SETTINGS.months}个月标准任期（${esc(SETTINGS.seed)}） · 单选或双玩自动取最高分</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <a class="fim-btn is-clay mid-btn-sub" style="color:#fff !important;border:0" href="bank-grades.html${esc(bankQuery)}">行长的一年工作台 →</a>
            <a class="fim-btn mid-btn-sub" style="color:#fff !important;border:0" href="broker-grades.html${esc(bankQuery)}">掌舵营业部工作台 →</a>
          </div>
        </div>
        <div class="mid-head-sub">
          <div class="mid-deadline"><label>递交截止 <input type="datetime-local" data-deadline value="${esc(deadlineLocal)}"></label>
            <button type="button" class="mid-mini-btn" data-deadline-save>保存</button>
            <button type="button" class="mid-mini-btn" data-deadline-clear>不设截止</button>
            <span class="mid-head-meta">${room.deadline ? `当前截止：${esc(stamp(room.deadline))}${Date.now() > Date.parse(room.deadline) ? '（已截止）' : ''}` : '当前未设截止'}</span>
          </div>
          ${state.note ? `<span class="mid-ok">${esc(state.note)}</span>` : '<span class="mid-head-meta">导出 CSV 严格一人一行（含最高最终分与两款明细）</span>'}
        </div>
      </div>
      <div class="mid-tiles">
        <div class="is-accent"><span class="mid-kpi-label">最终成绩均分（取最高）</span><b>${avg}<small>分</small></b><span class="mid-kpi-sub">按已交卷 ${submittedStudents.length} 人个人最高分统计</span></div>
        <div><span class="mid-kpi-label">全班交卷进度</span><b>${submittedStudents.length}<small>/ ${allPeople.length} 人</small></b><span class="mid-kpi-sub">进行中 ${activeStudents.length} 人 · 未开启 ${unstartedCount} 人</span></div>
        <div><span class="mid-kpi-label">行长的一年（银行）</span><b>${bankCount}<small>人开启</small></b><span class="mid-kpi-sub">已交卷 ${bankSubCount} 人</span></div>
        <div><span class="mid-kpi-label">掌舵营业部（券商）</span><b>${brokerCount}<small>人开启</small></b><span class="mid-kpi-sub">已交卷 ${brokerSubCount} 人 · 两款都玩 ${bothCount} 人</span></div>
      </div>
      <div class="fim-card" style="padding:16px 20px">
        <div class="mid-bar">
          <div class="mid-filters">
            <button type="button" data-mid-filter="all" class="${state.filter === 'all' ? 'is-on' : ''}">全部 ${allPeople.length}</button>
            <button type="button" data-mid-filter="submitted" class="${state.filter === 'submitted' ? 'is-on' : ''}">已交卷 ${submittedStudents.length}</button>
            <button type="button" data-mid-filter="active" class="${state.filter === 'active' ? 'is-on' : ''}">进行中 ${activeStudents.length}</button>
            <button type="button" data-mid-filter="none" class="${state.filter === 'none' ? 'is-on' : ''}">未开启 ${unstartedCount}</button>
          </div>
          <div class="mid-bar-right">
            <input type="search" placeholder="搜索学号或姓名…" data-search value="${esc(state.search)}">
            <button type="button" class="fim-btn is-ghost mid-btn-sub" data-refresh>刷新</button>
            <button type="button" class="fim-btn mid-btn-sub" style="border:0" data-export>导出成绩表（CSV）</button>
          </div>
        </div>
        <div class="mid-scroll"><table class="mid-table"><thead><tr><th>学号</th><th>姓名</th><th>最终成绩</th><th>模拟项目</th><th>进度与状态</th><th>单项重算与分项</th><th style="text-align:right">操作</th></tr></thead><tbody>
        ${list.map(renderStudentRows).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--fim-soft);padding:24px">暂无符合筛选条件的记录。</td></tr>'}</tbody></table></div>
      </div>`;
  }

  async function checkAll() {
    for (const row of state.rows) {
      const k = checkKey(row.sid, row.game);
      const tag = `${row.revision}|${row.submitted_at || ''}`;
      const old = state.checked.get(k);
      const hasWork = Boolean(row.done || row.ended || row.submitted_at || (row.summary && (row.summary.stationCount || row.summary.stationPassed)));
      if (!hasWork) { state.checked.set(k, { tag, ok: false, total: null, cap: null, parts: null, flags: [] }); continue; }
      if (old && old.tag === tag) continue;
      try {
        const res = await api.state(state.room.id, row.sid, row.game);
        state.checked.set(k, { tag, wrapper: res.state, ...recheck(row, res.state) });
      } catch (error) { state.checked.set(k, { tag: '', ok: false, total: null, cap: null, parts: null, flags: ['没有读到存档'] }); }
    }
    paint();
  }

  async function load() {
    try {
      const session = await backend.session();
      if (!session || session.anonymous) { state.problem = '请先在同一个浏览器打开<a href="/teacher/" target="_blank" rel="noopener">教师工作台</a>登录，再刷新本页。'; paint(); return; }
      const classes = await backend.fetchAll('classes', { course: config.course });
      let wanted = params.get('class');
      if (!wanted) { try { wanted = localStorage.getItem(`teacher:class:${config.course}`); } catch (error) { wanted = null; } }
      state.klass = classes.find((c) => String(c.id) === String(wanted)) || classes[0] || null;
      if (!state.klass) { state.problem = '这门课还没有班级：先到教师工作台新建班级、导入点名册。'; paint(); return; }
      const rooms = (await backend.fetchAll('classrooms', { course: config.course })).filter((r) => String(r.class_id) === String(state.klass.id) && r.chapter === (config.midterm || {}).unit);
      state.rooms = rooms.sort((a, b) => Number(b.id) - Number(a.id));
      state.room = state.rooms.find((r) => String(r.id) === params.get('room')) || state.rooms.find((r) => r.is_current) || state.rooms[0] || null;
      if (!state.room) { state.problem = `“${esc(state.klass.name)}”还没有发布期中经营模拟：到教师工作台“发布本周课堂”，选“期中　经营模拟”，勾上“本班其他开放中的课堂保持开放”。`; paint(); return; }
      const board = await api.board(state.room.id);
      state.rows = board.rows || [];
      state.log = board.log || [];
      state.problem = '';
      paint();
      checkAll();
    } catch (error) {
      state.problem = /fg_|does not exist|PGRST202|42883/.test(String(error && error.message)) ? '后台还没有建好期中经营模拟的表和函数（需要先执行这门课的 SQL）。' : '读不到数据：请确认已在教师工作台登录，网络正常。';
      paint();
    }
  }

  const csv = (rows) => '\ufeff' + rows.map((row) => row.map((cell) => { const t = cell == null ? '' : String(cell); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(',')).join('\r\n') + '\r\n';
  const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

  host.addEventListener('input', (event) => { if (event.target.matches('[data-search]')) { state.search = event.target.value.trim(); paint(); const box = $('[data-search]', host); box.focus(); box.setSelectionRange(box.value.length, box.value.length); } });
  host.addEventListener('click', async (event) => {
    const filterBtn = event.target.closest('[data-mid-filter]');
    if (filterBtn) { state.filter = filterBtn.dataset.midFilter || 'all'; paint(); return; }
    const room = state.room;
    if (event.target.closest('[data-refresh]')) { state.note = ''; load(); return; }
    if (event.target.closest('[data-deadline-save]') || event.target.closest('[data-deadline-clear]')) {
      const clear = Boolean(event.target.closest('[data-deadline-clear]'));
      const value = $('[data-deadline]', host).value;
      if (!clear && !value) { if (window.ClassLive && window.ClassLive.alert) await window.ClassLive.alert({ eyebrow: '期中经营模拟', title: '请先选择截止时间', message: '请先选好截止的日期和时间，再保存。', tone: 'info', icon: 'info' }); else window.alert('先选好截止的日期和时间。'); return; }
      try {
        await backend.rpc('ck_set_deadline', { p_classroom: Number(room.id), p_deadline: clear ? null : new Date(value).toISOString() });
        state.note = clear ? '已取消截止时间。' : `截止时间已设为 ${stamp(new Date(value).toISOString())}。`;
        load();
      } catch (error) { const m = String((error && error.message) || error).slice(0, 80); if (window.ClassLive && window.ClassLive.alert) await window.ClassLive.alert({ eyebrow: '期中经营模拟', title: '没有保存成功', message: m, tone: 'warn', icon: 'warn' }); else window.alert('没有保存成功：' + m); }
      return;
    }
    if (event.target.closest('[data-export]')) {
      const head = [
        '学号', '姓名', '期中最终成绩（取最高，重算）', '计分来源', '参与游戏',
        '行长的一年·已结算月数', '行长的一年·重算总评', '行长的一年·是否递交', '行长的一年·递交时间',
        '掌舵营业部·已结算月数', '掌舵营业部·重算总评', '掌舵营业部·是否递交', '掌舵营业部·递交时间',
        '采用项总评封顶', '经营', '客户', '风险', '合规', '学习', '需要留意',
      ];
      const lines = people().map((p) => {
        if (!p.gameList.length) {
          return [p.sid, p.name || '', '', '', '尚未开启', '', '', '否', '', '', '', '否', '', '', '', '', '', '', '', ''];
        }
        const best = bestOf(p);
        const bk = p.games.bank || null;
        const br = p.games.broker || null;
        const cBk = bk ? (state.checked.get(checkKey(p.sid, 'bank')) || {}) : {};
        const cBr = br ? (state.checked.get(checkKey(p.sid, 'broker')) || {}) : {};
        const winParts = (best.check && best.check.parts) || {};
        const winCap = best.check && best.check.cap != null ? best.check.cap : '';
        const allFlags = []
          .concat((cBk.flags || []).map((f) => `行长的一年:${f}`))
          .concat((cBr.flags || []).map((f) => `掌舵营业部:${f}`));
        const joinedNames = p.gameList.map((g) => (GAMES[g] || {}).name || g).join('＋');
        return [
          p.sid,
          p.name || (bk && bk.name) || (br && br.name) || '',
          best.total != null ? best.total : '',
          best.total != null ? (best.submittedCount > 1 ? `取最高（${best.name}）` : best.name) : '',
          joinedNames,
          bk ? bk.done : '',
          bk && cBk.total != null ? cBk.total : '',
          bk && bk.submitted_at ? '是' : '否',
          bk ? stamp(bk.submitted_at) : '',
          br ? br.done : '',
          br && cBr.total != null ? cBr.total : '',
          br && br.submitted_at ? '是' : '否',
          br ? stamp(br.submitted_at) : '',
          winCap,
          winParts.operating, winParts.customer, winParts.risk, winParts.compliance, winParts.learning,
          allFlags.join('；'),
        ];
      });
      download(`期中经营模拟成绩_${state.klass.name}.csv`, csv([head].concat(lines)), 'text/csv;charset=utf-8');
      return;
    }
    const button = event.target.closest('[data-act]');
    if (!button) return;
    const sid = button.dataset.sid;
    const game = button.dataset.game || '';
    const row = state.rows.find((r) => sidKey(r.sid) === sidKey(sid) && (!game || r.game === game));
    if (!row) return;
    const gName = (GAMES[row.game] || {}).name || row.game;
    const who = `${row.name || ''}（${row.sid}）`;
    try {
      const ui = window.ClassLive;
      if (button.dataset.act === 'allow') {
        const ok = ui && ui.confirm
          ? await ui.confirm({ eyebrow: '期中经营模拟 · 允许重开', title: `允许 ${who} 重开一次《${gName}》？`, tone: 'warn', icon: 'reset', message: `批准后，该生可重新开启一局《${gName}》；该款现在的云端进度会在重开时作废（不影响另一款游戏）。`, cancelText: '暂不允许', okText: '确认允许重开' })
          : window.confirm(`允许 ${who} 重开一次《${gName}》？`);
        if (!ok) return;
        await api.allowRestart(room.id, sid, 1, row.game);
        state.note = `已允许 ${who} 重开一次《${gName}》。`;
      } else if (button.dataset.act === 'reset') {
        const typed = ui && ui.prompt
          ? await ui.prompt({
            eyebrow: '期中经营模拟 · 重置单款记录',
            title: `重置 ${who} 的《${gName}》记录？`,
            tone: 'danger',
            icon: 'trash',
            items: [{ kind: 'warn', head: `仅删除《${gName}》的存档与递交记录`, body: '删除后该生在《' + gName + '》的原有进度无法找回，但不影响另一款游戏的进度与成绩。' }],
            inputLabel: `请输入该生学号（${row.sid}）以确认重置`,
            placeholder: String(row.sid),
            match: String(row.sid),
            matchError: '学号不一致，请核对后再确认。',
            cancelText: '先不重置',
            okText: '确认重置',
            okIcon: 'trash',
          })
          : window.prompt(`重置 ${who} 的《${gName}》存档记录（不影响另一款游戏）。确认请输入学号：`);
        if (typed === null || String(typed).trim() !== String(row.sid)) return;
        await api.reset(room.id, sid, row.game);
        state.checked.delete(checkKey(sid, row.game));
        state.note = `已重置 ${who} 的《${gName}》记录。`;
      } else if (button.dataset.act === 'reopen') {
        const ok = ui && ui.confirm
          ? await ui.confirm({ eyebrow: '期中经营模拟 · 撤回递交', title: `撤回 ${who} 的《${gName}》期中递交？`, tone: 'warn', icon: 'undo', message: `撤回后该生可以继续经营《${gName}》，完成后需重新点击递交（不影响另一款游戏）。`, cancelText: '先不撤回', okText: '确认撤回' })
          : window.confirm(`撤回 ${who} 的《${gName}》递交？`);
        if (!ok) return;
        await api.reopen(room.id, sid, row.game);
        state.note = `已撤回 ${who} 的《${gName}》递交。`;
      } else if (button.dataset.act === 'json') {
        const res = await api.state(room.id, sid, row.game);
        if (!res || !res.state) {
          if (ui && ui.alert) await ui.alert({ eyebrow: '期中经营模拟', title: '尚无存档', message: `后台还没有这位同学《${gName}》的经营存档。`, tone: 'info', icon: 'info' });
          else window.alert('后台还没有这位同学的存档。');
          return;
        }
        download(`${gName}_${row.sid}_${row.name || ''}.json`, JSON.stringify(res.state, null, 2), 'application/json');
        return;
      }
      load();
    } catch (error) {
      const m = String((error && error.message) || error).slice(0, 80);
      if (window.ClassLive && window.ClassLive.alert) await window.ClassLive.alert({ eyebrow: '期中经营模拟', title: '操作没有成功', message: m, tone: 'warn', icon: 'warn' });
      else window.alert('没有成功：' + m);
    }
  });

  load();
  setInterval(() => { if (document.visibilityState === 'visible' && !state.problem && !document.activeElement.matches('input')) load(); }, 20000);
})();
