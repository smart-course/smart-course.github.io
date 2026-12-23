/* 《金融机构与市场》教师工作台 ·“期中考查”标签页（2026-12-24，阶段 432）。
 * 职责：
 *   1. 在教师工作台“加入名单”同一标签栏展示“期中考查”（[data-tab="fim-midterm"]），实时汇总本班《行长的一年》（商业银行）
 *      与《掌舵营业部》（证券公司营业部）两款模拟经营游戏的学习进度与权威重算得分；
 *   2. 学生单选一款或两款都体验时，系统在已正式交卷的项目中自动取最高重算得分核定为期中最终成绩；
 *   3. 基于后台权威重放提取的四岗实操首过率、各考核维度分项、12 个月累计经营利润、客户信任度、风险与合规操守、月度复盘答题正确率等指标，
 *      自动生成“全班模拟经营总体分析报告”与每位学生的“个人模拟经营结果分析报告”；
 *   4. 支持一键导出“全班成绩与分析总表（Excel 多工作表）”与“全班成绩与逐人分析报告（Word 公文排版）”，以及单人 Word 报告归档。
 */
(function () {
  'use strict';
  if (window.ClassLiveFimMidterm) return;

  const GAME_ORDER = ['bank', 'broker'];
  const GAME_META = {
    bank: { name: '行长的一年', short: '银行', kindLabel: '商业银行支行经营' },
    broker: { name: '掌舵营业部', short: '券商', kindLabel: '证券公司营业部经营' },
  };

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sidKey = (s) => String(s || '').replace(/\s+/g, '').toUpperCase();
  const one = (res) => (Array.isArray(res) ? res[0] : res) || {};
  const fmt2 = (v) => {
    const n = Number(v);
    if (v == null || v === '' || !Number.isFinite(n)) return '—';
    return Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, '');
  };
  const fmt1 = (v) => {
    const n = Number(v);
    if (v == null || v === '' || !Number.isFinite(n)) return '—';
    return Number.isInteger(n) ? String(n) : (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '');
  };
  const stamp = (at) => {
    const ms = Date.parse(at);
    if (!at || Number.isNaN(ms)) return '';
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
    }).format(new Date(ms)).replace(/\//g, '-');
  };
  const safeFile = (s) => String(s || '').replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '') || '未命名';

  const S = {
    ctx: null,
    bound: false,
    loading: false,
    selectedRoomId: '',
    midRooms: [],
    activeRoom: null,
    rows: [],
    log: [],
    checked: new Map(), // `${roomId}|${sid}|${game}` -> analysis object
    openSids: new Set(),
    showClassReport: true,
    search: '',
    filter: 'all',
    sortKey: 'no',
    sortDir: 1,
    error: '',
    loadedAt: 0,
  };

  // ---------- 读取本机模拟模式或云开发 PostgreSQL 数据 ----------
  function readMockFg() {
    try {
      const raw = JSON.parse(localStorage.getItem('fim-mock:fg') || 'null');
      if (!raw || typeof raw !== 'object') return { saves: {}, log: [] };
      const saves = raw.saves || {};
      Object.keys(saves).forEach((k) => {
        const parts = k.split('|');
        if (parts.length === 2 && saves[k] && saves[k].game) {
          const nk = `${parts[0]}|${parts[1].toUpperCase()}|${saves[k].game}`;
          if (!saves[nk]) saves[nk] = saves[k];
          delete saves[k];
        }
      });
      return { saves, log: Array.isArray(raw.log) ? raw.log : [] };
    } catch (e) {
      return { saves: {}, log: [] };
    }
  }

  async function fetchBoard(backend, roomId) {
    if (backend.name === 'mock') {
      const db = readMockFg();
      const rows = Object.values(db.saves)
        .filter((r) => String(r.classroom) === String(roomId))
        .sort((a, b) => String(a.sid).localeCompare(String(b.sid)) || String(a.game).localeCompare(String(b.game)))
        .map((r) => ({ ...r, state: undefined }));
      return { status: 'ok', rows, log: db.log.filter((l) => String(l.classroom) === String(roomId)) };
    }
    return one(await backend.rpc('fg_board', { p_classroom: Number(roomId) }));
  }

  async function fetchSaveState(backend, roomId, sid, game) {
    if (backend.name === 'mock') {
      const db = readMockFg();
      const r = db.saves[`${roomId}|${sidKey(sid)}|${game}`];
      return r ? { status: 'ok', game: r.game, state: r.state, summary: r.summary } : { status: 'none' };
    }
    return one(await backend.rpc('fg_state', { p_classroom: Number(roomId), p_sid: sid, p_game: game }));
  }

  // ---------- 单款游戏权威重放与多维经营指标提取 ----------
  function analyzeGame(gameKey, row, wrapper, settings) {
    const sum = (row && row.summary) || {};
    const out = {
      ok: false,
      game: gameKey,
      gameName: (GAME_META[gameKey] && GAME_META[gameKey].name) || gameKey,
      done: Number(row && row.done) || 0,
      months: Number(sum.months || settings.months) || 12,
      ended: Boolean(row && row.ended),
      submitted: Boolean(row && row.submitted_at),
      submittedAt: (row && row.submitted_at) || null,
      updatedAt: (row && row.updated_at) || null,
      restarts: Number(row && row.restarts) || 0,
      restartsAllowed: Number(row && row.restarts_allowed) || 0,
      total: null,
      cap: 100,
      capWhy: '',
      skills: null,
      branch: null,
      brokerComp: null, // { first, ops, decision, result } 各 25
      parts: null, // { operating, customer, risk, compliance, learning }
      partMax: gameKey === 'bank'
        ? { operating: 30, customer: 20, risk: 20, compliance: 20, learning: 10 }
        : { operating: 25, customer: 20, risk: 20, compliance: 25, learning: 10 },
      stationsDone: 0,
      stationsTotal: gameKey === 'bank' ? 14 : 15,
      stationsFirst: null,
      stationErrors: 0,
      firstRate: null,
      quizRight: null,
      quizTotal: null,
      quizRate: null,
      profit: null,
      trust: null,
      integrity: null,
      incidents: 0,
      receiptCode: sum.receiptCode || '',
      feedback: (sum.mark && sum.mark.feedback) ? String(sum.mark.feedback).trim() : '',
      collected: Boolean(sum.collected),
      note: '',
      flags: [],
    };

    if (!row) return out;

    // 1. 券商《掌舵营业部》新版事件流重放
    const b52 = gameKey === 'broker' && wrapper && wrapper.broker52 && typeof wrapper.broker52 === 'object' ? wrapper.broker52 : null;
    const brt = window.__FIM_BROKER_RUNTIME__ || null;
    if (b52 && brt && b52.progress) {
      try {
        const run = brt.Run.load(b52.progress);
        const st = run.stats();
        out.ok = true;
        out.total = Math.round(Number(st.score) * 100) / 100;
        out.cap = st.cap != null ? Number(st.cap) : 100;
        out.capWhy = (st.assessment && st.assessment.capWhy) || '';
        out.done = Number(st.completed) || 0;
        out.months = Number(st.months) || 12;
        out.ended = Boolean(run.done || out.done >= out.months);
        out.brokerComp = st.assessment && st.assessment.parts
          ? Object.fromEntries(Object.entries(st.assessment.parts).map(([k, p]) => [k, Math.round(Number(p.earned) * 100) / 100]))
          : null;
        out.parts = st.parts || null;
        out.stationsDone = Number(st.passed) || 0;
        out.stationsTotal = Number(st.required) || 15;
        out.stationsFirst = st.first != null ? Number(st.first) : null;
        out.stationErrors = (Number(st.returns) || 0) + (Number(st.intercepts) || 0);
        out.firstRate = st.firstRate != null ? Math.round(Number(st.firstRate)) : null;
        out.quizRight = st.correct != null ? Number(st.correct) : null;
        out.quizTotal = st.quiz != null ? Number(st.quiz) : null;
        out.quizRate = st.quizRate != null ? Math.round(Number(st.quizRate)) : null;
        out.profit = st.profit != null ? Math.round(Number(st.profit) * 10) / 10 : null;
        out.trust = st.trust != null ? Math.round(Number(st.trust) * 10) / 10 : null;
        out.integrity = st.integrity != null ? Math.round(Number(st.integrity) * 10) / 10 : null;
        out.incidents = Number(st.incidents) || 0;
        out.receiptCode = (b52.receipt && b52.receipt.code) || out.receiptCode;
        out.feedback = String(b52.comment || out.feedback || '').trim();
        if (out.feedback) out.note = '已评阅';
        if (Number(run.cfg.months) !== settings.months || run.cfg.difficulty !== settings.difficulty || String(run.cfg.seed || '') !== settings.seed) {
          out.flags.push('任期配置不符');
        }
        if (out.submitted && !run.signed) out.flags.push('缺少交卷签名');
        return out;
      } catch (err) {
        out.flags.push(`记录校验异常：${String((err && err.message) || err).slice(0, 36)}`);
      }
    }

    // 2. 银行《行长的一年》动作流重放（或旧版存档兼容重算）
    const bankRt = window.__FIM_BANK_RUNTIME__ || null;
    const BankEngine = window.BankGame || (bankRt && bankRt.BankGame);
    const Engine = gameKey === 'bank' ? BankEngine : window.BrokerGame;
    const b27 = gameKey === 'bank' && wrapper && wrapper.bank27 && typeof wrapper.bank27 === 'object' ? wrapper.bank27 : null;
    let gameState = wrapper && wrapper.game;

    if (!gameState && !b27) {
      // 仅有开启槽位、尚未落盘具体月份时用 summary 兜底
      if (sum.score != null && Number.isFinite(Number(sum.score))) out.total = Math.round(Number(sum.score) * 100) / 100;
      out.stationsDone = Number(sum.stationCount || sum.stationPassed) || 0;
      return out;
    }

    try {
      if (b27 && bankRt && b27.course && Array.isArray(b27.actionLog)) {
        let cur = { game: bankRt.fresh(b27.course), answers: {} };
        for (let i = 0; i < b27.actionLog.length; i += 32) {
          cur = bankRt.replay(cur, b27.actionLog.slice(i, i + 32));
        }
        gameState = cur.game;
      }
      if (!Engine || !gameState) {
        if (sum.score != null && Number.isFinite(Number(sum.score))) {
          out.ok = true;
          out.total = Math.round(Number(sum.score) * 100) / 100;
        }
        return out;
      }
      const inst = new Engine({}, JSON.parse(JSON.stringify(gameState)));
      const sc = inst.score();
      let finalTotal = Math.round(Number(sc.total) * 100) / 100;
      const mark = (b27 && b27.counted && b27.counted.mark) || sum.mark || null;
      if (mark && typeof mark === 'object' && typeof mark.feedback === 'string') {
        out.feedback = mark.feedback.trim();
        const rep = Number(sum.score);
        if (Number.isFinite(rep) && Math.abs(rep - finalTotal) > 0.011 && rep >= 0 && rep <= sc.cap) {
          out.note = `已复核（原${finalTotal}）`;
          finalTotal = Math.round(rep * 100) / 100;
        } else if (out.feedback) {
          out.note = '已评阅';
        }
      } else if (out.collected) {
        out.note = '教师代收';
      }
      out.ok = true;
      out.total = finalTotal;
      out.cap = sc.cap != null ? Number(sc.cap) : 100;
      out.skills = sc.skills != null ? Math.round(Number(sc.skills) * 100) / 100 : null;
      out.branch = sc.branchScore != null ? Math.round(Number(sc.branchScore) * 100) / 100 : null;
      out.parts = sc.parts || {
        operating: sc.operating, customer: sc.customer, risk: sc.risk, compliance: sc.compliance, learning: sc.learning,
      };
      const tr = sc.training || {};
      if (tr.total != null) {
        out.stationsDone = Number(tr.total) || 0;
        out.stationsTotal = 14;
      } else {
        out.stationsDone = Number(sum.stationCount) || 0;
        out.stationsTotal = 4;
      }
      out.stationsFirst = tr.first != null ? Number(tr.first) : null;
      out.stationErrors = Number(tr.errors) || 0;
      out.firstRate = out.stationsDone > 0 && out.stationsFirst != null
        ? Math.min(100, Math.round((out.stationsFirst / out.stationsDone) * 100))
        : null;
      out.quizRight = sc.correct != null ? Number(sc.correct) : null;
      out.quizTotal = sc.answered != null ? Number(sc.answered) : null;
      out.quizRate = out.quizTotal > 0 && out.quizRight != null
        ? Math.round((out.quizRight / out.quizTotal) * 100)
        : null;
      const hist = Array.isArray(gameState.history) ? gameState.history : (Array.isArray(gameState.reports) ? gameState.reports : []);
      out.done = hist.length || out.done;
      out.months = Number(gameState.months) || 12;
      out.ended = Boolean(gameState.ended || out.done >= out.months);
      const rawProfit = gameState.profit != null ? Number(gameState.profit) : (gameState.cumulativeProfit != null ? Number(gameState.cumulativeProfit) : null);
      out.profit = rawProfit != null && Number.isFinite(rawProfit) ? Math.round(rawProfit * 10) / 10 : null;
      out.trust = gameState.trust != null ? Math.round(Number(gameState.trust) * 10) / 10 : null;
      out.integrity = gameState.integrity != null ? Math.round(Number(gameState.integrity) * 10) / 10 : null;
      out.incidents = Array.isArray(sc.outstanding) ? sc.outstanding.length : 0;
      if (Number(gameState.months) !== settings.months || gameState.difficulty !== settings.difficulty || String(gameState.seed || '') !== settings.seed) {
        out.flags.push('任期配置不符');
      }
    } catch (err) {
      out.flags.push(`重算异常：${String((err && err.message) || err).slice(0, 36)}`);
    }
    return out;
  }

  function tierOf(score) {
    if (score == null || !Number.isFinite(Number(score))) return { label: '未核定', tone: 'mute' };
    const n = Number(score);
    if (n >= 90) return { label: '优秀', tone: 'ok' };
    if (n >= 80) return { label: '良好', tone: 'ok' };
    if (n >= 70) return { label: '中等', tone: 'info' };
    if (n >= 60) return { label: '及格', tone: 'warn' };
    return { label: '待提升', tone: 'bad' };
  }

  // ---------- 自动生成单名学生的模拟经营结果分析报告 ----------
  function buildStudentReport(person, roomId) {
    const bankRow = person.games.bank || null;
    const brokerRow = person.games.broker || null;
    const bank = bankRow ? (S.checked.get(`${roomId}|${person.sid}|bank`) || analyzeGame('bank', bankRow, null, person.settings)) : null;
    const broker = brokerRow ? (S.checked.get(`${roomId}|${person.sid}|broker`) || analyzeGame('broker', brokerRow, null, person.settings)) : null;

    const submitted = [];
    if (bank && bank.submitted && bank.total != null) submitted.push(bank);
    if (broker && broker.submitted && broker.total != null) submitted.push(broker);
    submitted.sort((a, b) => b.total - a.total);

    const active = [bank, broker].filter(Boolean);
    const top = submitted[0] || null;
    const tie = submitted.length === 2 && Math.abs(submitted[0].total - submitted[1].total) < 0.005;
    const finalScore = top ? top.total : null;
    const winnerKey = top ? (tie ? 'both' : top.game) : null;
    const winnerName = !top
      ? ''
      : (tie ? '《行长的一年》／《掌舵营业部》（同分最高）' : `《${top.gameName}》`);
    const tier = finalScore != null ? tierOf(finalScore) : (active.length ? { label: '进行中', tone: 'warn' } : { label: '未参与', tone: 'mute' });

    if (!active.length) {
      return {
        finalScore: null,
        winnerKey: null,
        winnerName: '',
        tier,
        bank: null,
        broker: null,
        tags: ['尚未开启模拟经营'],
        strengths: [],
        weaknesses: ['尚未进入任一模拟经营项目'],
        brief: '该生目前尚未开启《行长的一年》或《掌舵营业部》模拟经营项目。',
        paragraphs: [
          `${person.name}（学号 ${person.sid}）目前尚未开启《金融机构与市场》期中经营模拟中的任一项目，暂无正式经营得分记录。`,
          '建议督促该生尽快登录课程网站进入“期中经营模拟”，在商业银行《行长的一年》或证券公司《掌舵营业部》中至少选择一款完成首月四岗实操轮岗与 12 个月经营结算，并在截止时间前确认正式交卷。',
        ],
      };
    }

    // 针对单个已开启项目提炼强弱维度与诊断语句
    const diagnoseOne = (g) => {
      const dims = [];
      if (g.game === 'bank') {
        if (g.skills != null) dims.push({ name: '四岗实操流程', pct: Math.round(g.skills), raw: `${fmt2(g.skills)}/100` });
        if (g.parts) {
          [['operating', '存贷经营与盈利', 30], ['customer', '客户服务与信任', 20], ['risk', '流动性与信用风险', 20], ['compliance', '内控与合规管理', 20], ['learning', '月度理论复盘', 10]].forEach(([k, label, max]) => {
            if (g.parts[k] != null && Number.isFinite(Number(g.parts[k]))) {
              dims.push({ name: label, pct: Math.round((Number(g.parts[k]) / max) * 100), raw: `${fmt1(g.parts[k])}/${max}` });
            }
          });
        }
      } else if (g.brokerComp) {
        [['first', '轮岗首过质量'], ['ops', '业务终端操作规范'], ['decision', '风险合规与业务决策'], ['result', '营业部经营结果']].forEach(([k, label]) => {
          if (g.brokerComp[k] != null) {
            dims.push({ name: label, pct: Math.round((Number(g.brokerComp[k]) / 25) * 100), raw: `${fmt2(g.brokerComp[k])}/25` });
          }
        });
      } else if (g.parts) {
        [['operating', '营业部经营表现', 25], ['customer', '客户适当性与信任', 20], ['risk', '两融与风险控制', 20], ['compliance', '合规执业文化', 25], ['learning', '月度知识复盘', 10]].forEach(([k, label, max]) => {
          if (g.parts[k] != null && Number.isFinite(Number(g.parts[k]))) {
            dims.push({ name: label, pct: Math.round((Number(g.parts[k]) / max) * 100), raw: `${fmt1(g.parts[k])}/${max}` });
          }
        });
      }
      const sorted = dims.slice().sort((a, b) => b.pct - a.pct);
      const goods = sorted.filter((d) => d.pct >= 80).slice(0, 2).map((d) => `${d.name}（${d.raw}）`);
      const weak = sorted.slice().reverse().filter((d) => d.pct < 75).slice(0, 2).map((d) => `${d.name}（${d.raw}）`);
      if (g.cap < 100) weak.unshift(`触发职业操守红线封顶（上限 ${g.cap} 分）`);
      if (g.stationErrors >= 4) weak.push(`岗位复核退回／拦截偏多（${g.stationErrors} 次）`);
      return { dims, goods, weak };
    };

    const primary = top || active.slice().sort((a, b) => (Number(b.total) || -1) - (Number(a.total) || -1) || b.done - a.done)[0];
    const pDiag = diagnoseOne(primary);
    const secondary = active.length === 2 ? active.find((x) => x.game !== primary.game) : null;
    const sDiag = secondary ? diagnoseOne(secondary) : null;

    const strengths = pDiag.goods.length ? pDiag.goods : (pDiag.dims[0] ? [`${pDiag.dims[0].name}表现相对突出（${pDiag.dims[0].raw}）`] : []);
    const weaknesses = pDiag.weak.length ? pDiag.weak : [];

    // 段落 1：参与情况与最高分核定
    let p1 = '';
    if (active.length === 2) {
      const bDesc = bank.submitted
        ? `已正式交卷（${stamp(bank.submittedAt)}），权威重算总评 ${fmt2(bank.total)} 分`
        : `进行至 ${bank.done}/${bank.months} 个月（尚未正式交卷${bank.total != null ? `，当前暂计 ${fmt2(bank.total)} 分` : ''}）`;
      const kDesc = broker.submitted
        ? `已正式交卷（${stamp(broker.submittedAt)}），权威重算总评 ${fmt2(broker.total)} 分`
        : `进行至 ${broker.done}/${broker.months} 个月（尚未正式交卷${broker.total != null ? `，当前暂计 ${fmt2(broker.total)} 分` : ''}）`;
      p1 = `${person.name}（学号 ${person.sid}）同时体验了商业银行与证券营业部两款模拟经营项目：其中《行长的一年》${bDesc}；《掌舵营业部》${kDesc}。`
        + (finalScore != null
          ? `按课程“单选或双玩自动取已交卷最高分”考核规则，系统自动采用${winnerName}核定期中考查最终成绩为 ${fmt2(finalScore)} 分（综合评定：${tier.label}）。`
          : '目前两款项目均尚未确认正式交卷，待完成 12 个月结算并交卷后系统将自动取最高分入册。');
    } else {
      const only = active[0];
      p1 = `${person.name}（学号 ${person.sid}）选择《${only.gameName}》（${GAME_META[only.game].kindLabel}）参加期中经营模拟，`
        + (only.submitted
          ? `已完成 ${only.done}/${only.months} 个月经营并于 ${stamp(only.submittedAt)} 正式交卷，经后台动作事件流权威重算，核定期中考查最终成绩为 ${fmt2(finalScore)} 分（综合评定：${tier.label}）。`
          : `当前已完成 ${only.done}/${only.months} 个月经营（岗位实操已办 ${only.stationsDone}/${only.stationsTotal} 项），尚未确认正式交卷${only.total != null ? `（过程暂计 ${fmt2(only.total)} 分）` : ''}。`);
    }

    // 段落 2：岗位实操与 12 个月全周期经营表现
    const describeGameBody = (g) => {
      if (g.game === 'bank') {
        const partsText = g.parts
          ? `五维支行经营分项为：存贷经营 ${fmt1(g.parts.operating)}/30、客户信任 ${fmt1(g.parts.customer)}/20、风险管理 ${fmt1(g.parts.risk)}/20、合规内控 ${fmt1(g.parts.compliance)}/20、月度复盘学习 ${fmt1(g.parts.learning)}/10`
          : '';
        return `在商业银行《行长的一年》中，首月大堂、柜台、理财、信贷四岗实操完成 ${g.stationsDone}/${g.stationsTotal} 步`
          + `${g.firstRate != null ? `（一次通过率 ${g.firstRate}%，退回订正 ${g.stationErrors} 次）` : ''}，`
          + `${g.skills != null ? `岗位实操折算 ${fmt2(g.skills)} 分（权重 60%），支行经营折算 ${fmt2(g.branch)} 分（权重 40%）` : '尚在实操与经营推进阶段'}。`
          + `${partsText ? `${partsText}；` : ''}`
          + `${g.profit != null ? `任期内累计实现税后利润 ${fmt1(g.profit)} 万元` : ''}`
          + `${g.trust != null ? `，期末客户信任度 ${fmt1(g.trust)}` : ''}`
          + `${g.quizRate != null ? `，月度政策与业务知识复盘正确率 ${g.quizRate}%（${g.quizRight}/${g.quizTotal}）` : ''}。`;
      }
      const compText = g.brokerComp
        ? `四项核心考核得分为：轮岗首过 ${fmt2(g.brokerComp.first)}/25、操作规范 ${fmt2(g.brokerComp.ops)}/25、业务决策 ${fmt2(g.brokerComp.decision)}/25、经营结果 ${fmt2(g.brokerComp.result)}/25`
        : (g.parts ? `五维经营得分为：经营 ${fmt1(g.parts.operating)}/25、客户 ${fmt1(g.parts.customer)}/20、风险 ${fmt1(g.parts.risk)}/20、合规 ${fmt1(g.parts.compliance)}/25、学习 ${fmt1(g.parts.learning)}/10` : '');
      return `在证券公司《掌舵营业部》中，首月开户、适当性匹配、回访与两融风控四岗轮岗完成 ${g.stationsDone}/${g.stationsTotal} 项`
        + `${g.firstRate != null ? `（首过率 ${g.firstRate}%，复核退回与终端拦截共 ${g.stationErrors} 次）` : ''}。`
        + `${compText ? `${compText}；` : ''}`
        + `${g.profit != null ? `12 个月营业部累计净利润 ${fmt1(g.profit)} 万元` : ''}`
        + `${g.trust != null ? `，客户信任度 ${fmt1(g.trust)}` : ''}`
        + `${g.quizRate != null ? `，月度资本市场知识首答正确率 ${g.quizRate}%（${g.quizRight}/${g.quizTotal}）` : ''}`
        + `${g.receiptCode ? `（交卷回执 ${g.receiptCode}）` : ''}。`;
    };
    let p2 = describeGameBody(primary);
    if (secondary && (secondary.done > 0 || secondary.stationsDone > 0)) {
      p2 += '此外，' + describeGameBody(secondary);
      if (bank && broker && bank.total != null && broker.total != null) {
        const diff = Math.round((bank.total - broker.total) * 100) / 100;
        p2 += Math.abs(diff) < 2
          ? '对比可见，该生在间接融资（商业银行资产负债管理）与直接融资中介（证券营业部经纪、适当性与两融管理）两类机构情境下均保持了高度均衡的业务把控力。'
          : (diff > 0
            ? '跨机构横向对比显示，该生在商业银行存贷头寸配置与信贷风控上的熟练度高于证券营业部柜台规范与两融风控环节。'
            : '跨机构横向对比显示，该生在证券市场交易机制、投资者适当性匹配及营业部合规管理上的表现更为突出。');
      }
    }

    // 段落 3：风险合规评估、短板诊断与学习建议
    const adviceParts = [];
    if (primary.cap < 100 || (secondary && secondary.cap < 100)) {
      adviceParts.push('模拟过程中曾触发严重违规或风险预警红线，导致该款总评受操守上限（59 分）封顶约束，后续需重点复盘金融机构内控红线、投资者适当性义务及审慎经营边界');
    } else {
      adviceParts.push(`全程坚守金融机构合规与职业操守底线（主计分项目职业操守 ${fmt1(primary.integrity ?? 100)}，无红线封顶扣减）`);
    }
    if (strengths.length) adviceParts.push(`优势集中体现在${strengths.join('、')}`);
    if (weaknesses.length) {
      adviceParts.push(`可进一步提升的环节为${weaknesses.join('、')}，建议结合课堂案例复盘凭证核验细节、流动性／担保比例动态测算与政策传导应对策略`);
    } else if (sDiag && sDiag.weak.length) {
      adviceParts.push(`主计分项目各维度发展均衡；另一体验项目可留意${sDiag.weak.join('、')}`);
    } else {
      adviceParts.push('岗位实操严谨度、盈利稳健性与风险合规约束协调良好，建议继续结合衍生品对冲与跨市场风险传染案例深化综合研判');
    }
    if (!top) {
      adviceParts.push('请留意在截止时间前完成剩余月份结算并在游戏内确认正式交卷，以免影响期中成绩入册');
    }
    let p3 = adviceParts.join('；') + '。';
    const comments = [bank && bank.feedback ? `《行长的一年》教师评语：“${bank.feedback}”` : '', broker && broker.feedback ? `《掌舵营业部》教师评语：“${broker.feedback}”` : ''].filter(Boolean);
    if (comments.length) p3 += `（${comments.join('；')}）`;

    const tags = [];
    if (finalScore != null) tags.push(`评定：${tier.label}`);
    if (active.length === 2) tags.push('双项目体验');
    if (primary.firstRate != null) tags.push(`四岗首过 ${primary.firstRate}%`);
    if (primary.cap < 100) tags.push(`操守封顶 ${primary.cap}分`);
    else if (strengths[0]) tags.push(strengths[0].replace(/（.*）/, '突出'));

    const brief = strengths.length && weaknesses.length
      ? `强项：${strengths[0]}；待加强：${weaknesses[0]}`
      : strengths.length
        ? `优势：${strengths.join('、')} · 各维均衡稳健`
        : weaknesses.length
          ? `留意：${weaknesses.join('、')}`
          : (top ? '已完成任期交卷，各项经营与合规指标正常' : `正在推进《${primary.gameName}》（${primary.done}/${primary.months}月）`);

    return {
      finalScore,
      winnerKey,
      winnerName,
      tier,
      bank,
      broker,
      tags,
      strengths,
      weaknesses: weaknesses.length ? weaknesses : ['无明显短板'],
      brief,
      comments: comments.join('；'),
      paragraphs: [p1, p2, p3],
    };
  }

  // ---------- 自动生成全班模拟经营总体分析报告 ----------
  function buildClassReport(list, klass, room, settings) {
    const totalStudents = list.length;
    const started = list.filter((p) => p.gameList.length > 0);
    const submitted = list.filter((p) => p.report.finalScore != null);
    const unstarted = list.filter((p) => !p.gameList.length);
    const dualStarted = list.filter((p) => p.gameList.length === 2);
    const dualSubmitted = list.filter((p) => p.report.bank && p.report.bank.submitted && p.report.broker && p.report.broker.submitted);

    const bankStarted = list.filter((p) => Boolean(p.report.bank));
    const bankSub = list.filter((p) => Boolean(p.report.bank && p.report.bank.submitted && p.report.bank.total != null));
    const brokerStarted = list.filter((p) => Boolean(p.report.broker));
    const brokerSub = list.filter((p) => Boolean(p.report.broker && p.report.broker.submitted && p.report.broker.total != null));

    const statsOf = (nums) => {
      if (!nums.length) return { n: 0, avg: null, med: null, max: null, min: null, sd: null };
      const sorted = nums.slice().sort((a, b) => a - b);
      const sum = sorted.reduce((a, b) => a + b, 0);
      const avg = sum / sorted.length;
      const mid = Math.floor(sorted.length / 2);
      const med = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const variance = sorted.reduce((acc, v) => acc + (v - avg) ** 2, 0) / sorted.length;
      return {
        n: sorted.length,
        avg: Math.round(avg * 100) / 100,
        med: Math.round(med * 100) / 100,
        max: sorted[sorted.length - 1],
        min: sorted[0],
        sd: Math.round(Math.sqrt(variance) * 100) / 100,
      };
    };

    const finalStats = statsOf(submitted.map((p) => p.report.finalScore));
    const bankStats = statsOf(bankSub.map((p) => p.report.bank.total));
    const brokerStats = statsOf(brokerSub.map((p) => p.report.broker.total));

    const bands = [
      { label: '[90, 100] 优秀', short: '90–100', min: 90, max: 100.001, tone: 'ok' },
      { label: '[80, 90) 良好', short: '80–89', min: 80, max: 90, tone: 'good' },
      { label: '[70, 80) 中等', short: '70–79', min: 70, max: 80, tone: 'info' },
      { label: '[60, 70) 及格', short: '60–69', min: 60, max: 70, tone: 'warn' },
      { label: '[0, 60) 待提升', short: '<60', min: -999, max: 60, tone: 'bad' },
    ].map((b) => {
      const cnt = submitted.filter((p) => p.report.finalScore >= b.min && p.report.finalScore < b.max).length;
      const pct = submitted.length ? Math.round((cnt / submitted.length) * 1000) / 10 : 0;
      return { ...b, count: cnt, pct };
    });

    const bankWinners = submitted.filter((p) => p.report.winnerKey === 'bank').length;
    const brokerWinners = submitted.filter((p) => p.report.winnerKey === 'broker').length;
    const tieWinners = submitted.filter((p) => p.report.winnerKey === 'both').length;
    const cappedCount = submitted.filter((p) => (p.report.bank && p.report.bank.submitted && p.report.bank.cap < 100) || (p.report.broker && p.report.broker.submitted && p.report.broker.cap < 100)).length;

    const avgOr = (arr) => (arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null);
    const avgFirstRate = avgOr(
      submitted.flatMap((p) => [p.report.bank && p.report.bank.firstRate, p.report.broker && p.report.broker.firstRate]).filter((v) => v != null),
    );
    const avgQuizRate = avgOr(
      submitted.flatMap((p) => [p.report.bank && p.report.bank.quizRate, p.report.broker && p.report.broker.quizRate]).filter((v) => v != null),
    );

    const p1 = `一、参与结构与最高分总体分布：本班（${(klass && klass.name) || '当前班级'}）应参评 ${totalStudents} 人，已开启期中模拟经营 ${started.length} 人（参与率 ${totalStudents ? Math.round((started.length / totalStudents) * 100) : 0}%），已完成 ${settings.months} 个月任期并正式交卷 ${submitted.length} 人（交卷率 ${totalStudents ? Math.round((submitted.length / totalStudents) * 100) : 0}%）`
      + `${unstarted.length ? `，另有 ${unstarted.length} 人尚未开启` : ''}${started.length - submitted.length > 0 ? `、${started.length - submitted.length} 人尚在经营推进中` : ''}。`
      + (finalStats.n
        ? `按“单选一款或两款都体验、系统自动取已交卷最高分”规则核定后，全班已交卷同学最终成绩均分为 ${fmt2(finalStats.avg)} 分，中位数 ${fmt2(finalStats.med)} 分，最高分 ${fmt2(finalStats.max)} 分，最低分 ${fmt2(finalStats.min)} 分（标准差 ${fmt2(finalStats.sd)}）。其中 90 分及以上（优秀）${bands[0].count} 人（${bands[0].pct}%），80—89 分（良好）${bands[1].count} 人（${bands[1].pct}%），70—79 分（中等）${bands[2].count} 人（${bands[2].pct}%），60—69 分（及格）${bands[3].count} 人（${bands[3].pct}%），60 分以下 ${bands[4].count} 人（${bands[4].pct}%）。`
        : '目前尚无已正式交卷记录，待学生交卷后自动汇总分布指标。');

    const p2 = `二、商业银行与证券营业部双项目对比：《行长的一年》（商业银行支行经营）共有 ${bankStarted.length} 人开启、${bankSub.length} 人正式交卷`
      + `${bankStats.n ? `（已交卷均分 ${fmt2(bankStats.avg)} 分，最高 ${fmt2(bankStats.max)} 分）` : ''}；`
      + `《掌舵营业部》（证券公司营业部经营）共有 ${brokerStarted.length} 人开启、${brokerSub.length} 人正式交卷`
      + `${brokerStats.n ? `（已交卷均分 ${fmt2(brokerStats.avg)} 分，最高 ${fmt2(brokerStats.max)} 分）` : ''}。`
      + `全班共有 ${dualStarted.length} 位同学主动跨机构体验了两款项目（其中 ${dualSubmitted.length} 人完成双款交卷）；在已核定的最终成绩中，由《行长的一年》计入最高分 ${bankWinners} 人，由《掌舵营业部》计入最高分 ${brokerWinners} 人${tieWinners ? `，双款同分并列 ${tieWinners} 人` : ''}，充分体现了间接融资中介与直接融资资本市场实训互补的教学设计效果。`;

    const p3 = `三、岗位实操、经营决策与合规风控诊断：`
      + (submitted.length
        ? `${avgFirstRate != null ? `已交卷学生在首月四岗轮岗（银行大堂／柜台／理财／信贷 14 步、券商开户／适当性／回访／两融风控 15 项）的平均一次通过率为 ${avgFirstRate}%；` : ''}`
          + `${avgQuizRate != null ? `12 个月任期内月度金融政策与业务复盘问答平均正确率为 ${avgQuizRate}%；` : ''}`
          + (cappedCount > 0
            ? `有 ${cappedCount} 人次在经营情境中因触碰审慎合规或投资者适当性红线触发了职业操守上限封顶（59 分），反映出个别同学在业绩增长压力下对合规内控边界仍需强化警觉。`
            : '全部已交卷答卷均严守商业银行与证券公司职业操守底线，未出现严重违规封顶情形，风险收益权衡意识较为成熟。')
        : '随着学生推进首月四岗实操与月度经营决策，本栏将自动提炼全班共性薄弱环节与合规预警数据。');

    const p4 = '四、教学讲评与课程衔接建议：建议在课堂复盘中围绕两条主线展开对照讲评——其一，对比商业银行净息差、LCR／NSFR 流动性头寸管理与证券公司集合竞价撮合、融资融券维持担保比例监控的风控逻辑异同；其二，抽取首月四岗高频退回工单与管理信箱典型两难情境进行匿名复盘，引导学生将模拟经营中的微观体感转化为《金融机构与市场》后续衍生品风险定价与综合案例分析的系统框架。';

    return {
      totalStudents,
      startedCount: started.length,
      submittedCount: submitted.length,
      unstartedCount: unstarted.length,
      activeCount: started.length - submitted.length,
      dualStartedCount: dualStarted.length,
      dualSubmittedCount: dualSubmitted.length,
      bankStartedCount: bankStarted.length,
      bankSubCount: bankSub.length,
      brokerStartedCount: brokerStarted.length,
      brokerSubCount: brokerSub.length,
      finalStats,
      bankStats,
      brokerStats,
      bands,
      paragraphs: [p1, p2, p3, p4],
    };
  }

  // ---------- 汇总本班点名册与模拟存档 ----------
  function buildPeopleList() {
    const ctx = S.ctx;
    if (!ctx || !ctx.klass || !S.activeRoom) return [];
    const mid = (ctx.course && ctx.course.midterm) || {};
    const settings = {
      months: Number(mid.months) || 12,
      difficulty: mid.difficulty || 'standard',
      seed: mid.seed || 'CLASS-01',
    };
    const roster = Array.isArray(ctx.klass.roster) ? ctx.klass.roster : [];
    const bySid = new Map();
    roster.forEach((p, idx) => {
      const k = sidKey(p.sid);
      if (!k) return;
      bySid.set(k, {
        no: idx + 1,
        sid: k,
        name: String(p.name || '').trim(),
        className: String(p.class_name || p.class || ctx.klass.name || '').trim(),
        outside: false,
        extra: Boolean(p.extra),
        games: {},
        gameList: [],
        settings,
      });
    });
    S.rows.forEach((row) => {
      const k = sidKey(row.sid);
      if (!k) return;
      if (!bySid.has(k)) {
        bySid.set(k, {
          no: null,
          sid: k,
          name: String(row.name || '').trim(),
          className: String((ctx.klass && ctx.klass.name) || '').trim(),
          outside: true,
          extra: false,
          games: {},
          gameList: [],
          settings,
        });
      }
      const item = bySid.get(k);
      if (!item.name && row.name) item.name = String(row.name).trim();
      item.games[row.game] = row;
    });

    const roomId = S.activeRoom.id;
    const list = Array.from(bySid.values());
    list.forEach((p) => {
      p.gameList = GAME_ORDER.filter((g) => Boolean(p.games[g]));
      p.report = buildStudentReport(p, roomId);
    });
    return list;
  }

  // ---------- 一键导出：Excel 多工作表 & Word 规范排版分析报告 ----------
  function exportExcel(allPeople, classRep) {
    const ctx = S.ctx;
    const O = (ctx && ctx.office) || (window.ClassLive && window.ClassLive.office);
    if (!O) return;
    const numCell = (v) => (v == null || !Number.isFinite(Number(v)) ? '' : Number(v));

    const sheet1 = [[
      '序号', '学号', '姓名', '班级', '期中最终成绩（取最高）', '等级评定', '计分来源项目', '参与项目数',
      '行长的一年·进度', '行长的一年·重算得分', '行长的一年·是否交卷', '行长的一年·交卷时间',
      '掌舵营业部·进度', '掌舵营业部·重算得分', '掌舵营业部·是否交卷', '掌舵营业部·交卷时间',
      '突出优势维度', '待加强与风险提示', '自动生成个人模拟经营结果分析报告', '教师评语',
    ]];
    allPeople.forEach((p) => {
      const rep = p.report;
      const bk = rep.bank;
      const br = rep.broker;
      sheet1.push([
        p.no != null ? p.no : '名单外',
        p.sid,
        p.name,
        p.className,
        numCell(rep.finalScore),
        rep.tier.label,
        rep.winnerName ? rep.winnerName.replace(/[《》]/g, '') : (p.gameList.length ? '进行中未交卷' : '未开启'),
        p.gameList.length,
        bk ? `${bk.done}/${bk.months}月` : '未开启',
        bk ? numCell(bk.total) : '',
        bk && bk.submitted ? '已交卷' : (bk ? '未交卷' : ''),
        bk && bk.submittedAt ? stamp(bk.submittedAt) : '',
        br ? `${br.done}/${br.months}月` : '未开启',
        br ? numCell(br.total) : '',
        br && br.submitted ? '已交卷' : (br ? '未交卷' : ''),
        br && br.submittedAt ? stamp(br.submittedAt) : '',
        rep.strengths.join('；'),
        rep.weaknesses.join('；'),
        rep.paragraphs.join('\n'),
        rep.comments || '',
      ]);
    });

    const sheet2 = [[
      '学号', '姓名', '模拟项目', '是否计入最终最高分', '递交状态', '结算月数', '权威重算总评', '操守上限',
      '四岗实操进度', '四岗首过率(%)', '复核退回／拦截次数', '分项得分明细', '累计利润(万元)', '客户信任度', '职业操守', '月度答题正确率(%)', '交卷回执／备注', '交卷时间', '教师评语',
    ]];
    allPeople.forEach((p) => {
      ['bank', 'broker'].forEach((gk) => {
        const g = p.report[gk];
        if (!g) return;
        const isWin = p.report.finalScore != null && (p.report.winnerKey === 'both' || p.report.winnerKey === gk) && g.submitted;
        const detail = gk === 'bank'
          ? [g.skills != null ? `实操${fmt2(g.skills)}` : '', g.branch != null ? `经营${fmt2(g.branch)}` : '', g.parts ? `营${fmt1(g.parts.operating)}/客${fmt1(g.parts.customer)}/风${fmt1(g.parts.risk)}/合${fmt1(g.parts.compliance)}/学${fmt1(g.parts.learning)}` : ''].filter(Boolean).join(' · ')
          : (g.brokerComp
            ? `首过${fmt2(g.brokerComp.first)}/操作${fmt2(g.brokerComp.ops)}/决策${fmt2(g.brokerComp.decision)}/结果${fmt2(g.brokerComp.result)}`
            : (g.parts ? `营${fmt1(g.parts.operating)}/客${fmt1(g.parts.customer)}/风${fmt1(g.parts.risk)}/合${fmt1(g.parts.compliance)}/学${fmt1(g.parts.learning)}` : ''));
        sheet2.push([
          p.sid, p.name, g.gameName, isWin ? '是（最高分）' : '否',
          g.submitted ? '已交卷' : (g.ended ? '待确认交卷' : '进行中'),
          `${g.done}/${g.months}`,
          numCell(g.total),
          numCell(g.cap),
          `${g.stationsDone}/${g.stationsTotal}`,
          numCell(g.firstRate),
          g.stationErrors,
          detail,
          numCell(g.profit),
          numCell(g.trust),
          numCell(g.integrity),
          numCell(g.quizRate),
          [g.receiptCode, g.note, ...(g.flags || [])].filter(Boolean).join('；'),
          g.submittedAt ? stamp(g.submittedAt) : '',
          g.feedback || '',
        ]);
      });
    });

    const sheet3 = [
      ['《金融机构与市场》期中考查（模拟经营游戏）全班总体分析报告', ''],
      ['课程／班级', `${ctx.course.title} · ${ctx.klass.name}`],
      ['期中课堂', `${S.activeRoom.name}（课堂码 ${S.activeRoom.code}）`],
      ['计分规则', '《行长的一年》（商业银行）、《掌舵营业部》（证券公司）任选一款或两款都玩，系统自动取已交卷最高分为最终成绩（满分 100 分）'],
      ['应参评人数', classRep.totalStudents],
      ['已开启人数', classRep.startedCount],
      ['已正式交卷人数', classRep.submittedCount],
      ['两款均体验人数', `${classRep.dualStartedCount}（双交卷 ${classRep.dualSubmittedCount} 人）`],
      ['最终成绩均分（取最高）', classRep.finalStats.avg != null ? classRep.finalStats.avg : '—'],
      ['最终成绩中位数／最高／最低', classRep.finalStats.n ? `中位数 ${classRep.finalStats.med} ／ 最高 ${classRep.finalStats.max} ／ 最低 ${classRep.finalStats.min}` : '—'],
      ['行长的一年（银行）概况', `开启 ${classRep.bankStartedCount} 人，已交卷 ${classRep.bankSubCount} 人${classRep.bankStats.n ? `，均分 ${classRep.bankStats.avg}` : ''}`],
      ['掌舵营业部（券商）概况', `开启 ${classRep.brokerStartedCount} 人，已交卷 ${classRep.brokerSubCount} 人${classRep.brokerStats.n ? `，均分 ${classRep.brokerStats.avg}` : ''}`],
      ['', ''],
      ['分数段', '人数（占比）'],
      ...classRep.bands.map((b) => [b.label, `${b.count} 人（${b.pct}%）`]),
      ['', ''],
      ['总体诊断与教学建议', '内容'],
      ...classRep.paragraphs.map((para, idx) => [`分析要点 ${idx + 1}`, para]),
    ];

    const stem = `${safeFile(ctx.course.title)}_${safeFile(ctx.klass.name)}_期中考查成绩与模拟经营分析报告_${window.ClassLive.today()}`;
    O.save(O.xlsxBook([
      { name: '最终成绩与个人分析', rows: sheet1, widths: [8, 15, 10, 16, 16, 10, 16, 10, 12, 14, 12, 18, 12, 14, 12, 18, 28, 28, 72, 32] },
      { name: '分项目经营明细', rows: sheet2, widths: [15, 10, 14, 14, 12, 10, 12, 10, 12, 12, 14, 34, 14, 12, 12, 14, 22, 18, 30] },
      { name: '全班总体分析', rows: sheet3, widths: [26, 84] },
    ]), `${stem}.xlsx`);
  }

  function renderStudentWordBlock(O, p, pageBreak) {
    const rep = p.report;
    const bk = rep.bank;
    const br = rep.broker;
    const label = (text) => ({ text, bold: true, east: '黑体' });
    const rows = [
      ['学号／姓名', `${p.sid}　${p.name}`, '所属班级', p.className || '—'],
      ['最终成绩（取最高）', rep.finalScore != null ? `${fmt2(rep.finalScore)} 分（${rep.tier.label}）` : (p.gameList.length ? '进行中（待交卷）' : '未开启'),
        '计分来源', rep.winnerName || (p.gameList.length ? '待正式交卷后核定' : '无')],
      ['行长的一年（银行）',
        bk ? `${bk.submitted ? `已交卷 · ${fmt2(bk.total)} 分` : `进行中 ${bk.done}/${bk.months} 月${bk.total != null ? `（暂计 ${fmt2(bk.total)} 分）` : ''}`}${bk.skills != null ? `｜实操 ${fmt2(bk.skills)} · 经营 ${fmt2(bk.branch)}` : ''}` : '未开启',
        '掌舵营业部（券商）',
        br ? `${br.submitted ? `已交卷 · ${fmt2(br.total)} 分` : `进行中 ${br.done}/${br.months} 月${br.total != null ? `（暂计 ${fmt2(br.total)} 分）` : ''}`}${br.brokerComp ? `｜首${fmt1(br.brokerComp.first)}/操${fmt1(br.brokerComp.ops)}/决${fmt1(br.brokerComp.decision)}/果${fmt1(br.brokerComp.result)}` : ''}` : '未开启'],
      ['优势维度', rep.strengths.length ? rep.strengths.join('、') : '—', '薄弱与风险提示', rep.weaknesses.join('、')],
    ];
    return O.para(`${p.no != null ? `${p.no}. ` : ''}${p.name}（${p.sid}）模拟经营结果分析报告`, 'h', { pageBreak })
      + O.table(rows, [1600, 2913, 1600, 2913], { head: false })
      + rep.paragraphs.map((para) => O.para(para, 'body')).join('')
      + (rep.comments ? O.para([label('教师批阅评语：'), rep.comments], 'plain') : '');
  }

  function exportAllWord(allPeople, classRep) {
    const ctx = S.ctx;
    const O = (ctx && ctx.office) || (window.ClassLive && window.ClassLive.office);
    if (!O) return;

    const metaTable = [
      ['课程与班级', `${ctx.course.title} · ${ctx.klass.name}`],
      ['期中课堂', `${S.activeRoom.name}（课堂码 ${S.activeRoom.code}）`],
      ['考核与取分规则', '商业银行《行长的一年》、证券公司《掌舵营业部》任选一款或两款均体验；系统对各款存档按初始种子与动作事件流权威重算，自动取已正式交卷项目的最高分作为期中考查最终成绩（满分 100 分）。'],
      ['参评与交卷统计', `应参评 ${classRep.totalStudents} 人；已开启 ${classRep.startedCount} 人（其中两款均体验 ${classRep.dualStartedCount} 人）；已正式交卷 ${classRep.submittedCount} 人${classRep.finalStats.n ? `；最终成绩均分 ${fmt2(classRep.finalStats.avg)} 分（中位数 ${fmt2(classRep.finalStats.med)} 分，最高 ${fmt2(classRep.finalStats.max)} 分，最低 ${fmt2(classRep.finalStats.min)} 分）` : ''}。`],
      ['生成时间', stamp(new Date().toISOString())],
    ];

    const bandTable = [['分数区间与等级', '人数', '占已交卷比例']].concat(
      classRep.bands.map((b) => [b.label, `${b.count} 人`, `${b.pct}%`]),
    );

    const rosterTable = [['序号', '学号', '姓名', '行长的一年', '掌舵营业部', '最终成绩（取最高）', '计分来源']].concat(
      allPeople.map((p) => {
        const rep = p.report;
        const bk = rep.bank;
        const br = rep.broker;
        return [
          p.no != null ? String(p.no) : '外',
          p.sid,
          p.name,
          bk ? (bk.submitted ? `${fmt2(bk.total)}` : `进行中(${bk.done}/${bk.months})`) : '—',
          br ? (br.submitted ? `${fmt2(br.total)}` : `进行中(${br.done}/${br.months})`) : '—',
          rep.finalScore != null ? `${fmt2(rep.finalScore)}` : (p.gameList.length ? '待交卷' : '未参与'),
          rep.winnerName ? rep.winnerName.replace(/[《》]/g, '') : '—',
        ];
      }),
    );

    let body = O.para(`${ctx.course.title} · 期中考查成绩与模拟经营分析报告`, 'title')
      + O.para(`${ctx.klass.name} · 商业银行与证券公司双轨模拟经营实训`, 'subtitle')
      + O.table(metaTable, [2000, 7026], { head: false })
      + O.para('第一部分　全班模拟经营总体情况分析', 'h')
      + O.table(bandTable, [3626, 2700, 2700])
      + classRep.paragraphs.map((para) => O.para(para, 'body')).join('')
      + O.para('第二部分　全班期中考查成绩一览表（自动取最高分）', 'h', { pageBreak: true })
      + O.table(rosterTable, [750, 1650, 1250, 1300, 1300, 1400, 1376])
      + O.para('第三部分　学生个人模拟经营结果分析报告', 'h', { pageBreak: true })
      + allPeople.map((p) => renderStudentWordBlock(O, p, false)).join('');

    const stem = `${safeFile(ctx.course.title)}_${safeFile(ctx.klass.name)}_期中考查成绩与模拟经营分析报告_${window.ClassLive.today()}`;
    O.save(O.docx(body), `${stem}.docx`);
  }

  function exportOneWord(person) {
    const ctx = S.ctx;
    const O = (ctx && ctx.office) || (window.ClassLive && window.ClassLive.office);
    if (!O || !person) return;
    const body = O.para(`${ctx.course.title} · 期中模拟经营个人分析报告`, 'title')
      + O.para(`${ctx.klass.name} · ${person.name}（${person.sid}）`, 'subtitle')
      + renderStudentWordBlock(O, person, false);
    const stem = `${safeFile(ctx.course.title)}_期中模拟经营分析_${safeFile(person.sid)}_${safeFile(person.name)}`;
    O.save(O.docx(body), `${stem}.docx`);
  }

  // ---------- 界面渲染 ----------
  function renderGameDetailCard(g, isWinner) {
    if (!g) return '';
    const dimBars = [];
    if (g.game === 'bank') {
      if (g.skills != null) dimBars.push(['四岗实操（60%）', g.skills, 100]);
      if (g.branch != null) dimBars.push(['支行经营（40%）', g.branch, 100]);
      if (g.parts) {
        [['operating', '存贷盈利', 30], ['customer', '客户信任', 20], ['risk', '风险管理', 20], ['compliance', '合规内控', 20], ['learning', '月度复盘', 10]]
          .forEach(([k, label, m]) => { if (g.parts[k] != null) dimBars.push([label, Number(g.parts[k]), m]); });
      }
    } else if (g.brokerComp) {
      [['first', '轮岗首过', 25], ['ops', '操作规范', 25], ['decision', '业务决策', 25], ['result', '经营结果', 25]]
        .forEach(([k, label, m]) => { if (g.brokerComp[k] != null) dimBars.push([label, Number(g.brokerComp[k]), m]); });
    } else if (g.parts) {
      [['operating', '经营表现', 25], ['customer', '客户信任', 20], ['risk', '风险控制', 20], ['compliance', '合规文化', 25], ['learning', '月度首答', 10]]
        .forEach(([k, label, m]) => { if (g.parts[k] != null) dimBars.push([label, Number(g.parts[k]), m]); });
    }

    const metrics = [
      `进度：<b>${g.done}/${g.months} 月</b>`,
      `四岗实操：<b>${g.stationsDone}/${g.stationsTotal}</b>${g.firstRate != null ? `（首过 ${g.firstRate}%）` : ''}`,
      g.profit != null ? `累计利润：<b>${fmt1(g.profit)} 万元</b>` : '',
      g.trust != null ? `客户信任：<b>${fmt1(g.trust)}</b>` : '',
      g.integrity != null ? `职业操守：<b>${fmt1(g.integrity)}</b>` : '',
      g.quizRate != null ? `月度答题：<b>${g.quizRate}%</b>` : '',
      g.receiptCode ? `回执：<code>${esc(g.receiptCode)}</code>` : '',
    ].filter(Boolean).map((m) => `<span>${m}</span>`).join('');

    return `<div class="tw-fmid-gcard${isWinner ? ' is-win' : ''}">
      <div class="tw-fmid-gcard-head">
        <div>
          <strong>《${esc(g.gameName)}》</strong>
          <small>${esc(GAME_META[g.game].kindLabel)}</small>
        </div>
        <div class="tw-fmid-gcard-score">
          ${isWinner ? '<span class="tw-tag is-ok">★ 计入最终分</span>' : ''}
          ${g.submitted ? '<span class="tw-tag is-ok">已交卷</span>' : (g.ended ? '<span class="tw-tag is-warn">待确认交卷</span>' : '<span class="tw-tag is-info">进行中</span>')}
          ${g.cap < 100 ? `<span class="tw-tag is-bad">封顶 ${g.cap}</span>` : ''}
          <b>${g.total != null ? `${fmt2(g.total)}<small>分</small>` : '—'}</b>
        </div>
      </div>
      <div class="tw-fmid-gmeta">${metrics}</div>
      ${dimBars.length ? `<div class="tw-fmid-dims">${dimBars.map(([label, val, max]) => {
        const pct = Math.max(0, Math.min(100, Math.round((val / max) * 100)));
        return `<div class="tw-fmid-dim"><span>${esc(label)}</span><div class="tw-fmid-bar"><i style="width:${pct}%"></i></div><b>${fmt1(val)}<small>/${max}</small></b></div>`;
      }).join('')}</div>` : ''}
      ${g.feedback ? `<p class="tw-fmid-comment"><b>教师评语：</b>${esc(g.feedback)}</p>` : ''}
    </div>`;
  }

  function paint() {
    const panel = document.querySelector('[data-panel="fim-midterm"]');
    if (!panel || !S.ctx) return;

    if (!S.midRooms.length || !S.activeRoom) {
      panel.innerHTML = `<div class="tw-card wide" style="margin-top:8px">
        <h3>尚未发布“期中经营模拟”课堂</h3>
        <p class="tw-hint">请先点击本页上方“本班课堂”右侧的 <b>＋ 发布本周课堂</b>，单元选择 <b>期中 · 经营模拟（银行／券商任选或双玩取最高分）</b> 并开启“学生可进入”。学生登录进行《行长的一年》或《掌舵营业部》后，本栏将自动汇总最高分并生成全班与个人模拟经营分析报告。</p>
      </div>`;
      return;
    }

    if (S.error) {
      panel.innerHTML = `<div class="tw-card wide" style="margin-top:8px"><p class="tw-error">${esc(S.error)}</p><button type="button" class="tw-secondary" data-fmid-refresh>重新读取</button></div>`;
      return;
    }

    const allPeople = buildPeopleList();
    const classRep = buildClassReport(allPeople, S.ctx.klass, S.activeRoom, (allPeople[0] && allPeople[0].settings) || { months: 12 });

    const q = S.search.toLowerCase();
    const filtered = allPeople.filter((p) => {
      if (S.filter === 'submitted' && p.report.finalScore == null) return false;
      if (S.filter === 'active' && !(p.gameList.length > 0 && p.report.finalScore == null)) return false;
      if (S.filter === 'dual' && p.gameList.length < 2) return false;
      if (S.filter === 'none' && p.gameList.length > 0) return false;
      if (q && !`${p.sid} ${p.name} ${p.className}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const sorted = filtered.slice().sort((a, b) => {
      const dir = S.sortDir;
      if (S.sortKey === 'final') {
        const av = a.report.finalScore;
        const bv = b.report.finalScore;
        if (av == null && bv == null) return (a.no || 9999) - (b.no || 9999);
        if (av == null) return 1;
        if (bv == null) return -1;
        return (av - bv) * dir;
      }
      if (S.sortKey === 'bank') {
        const av = a.report.bank && a.report.bank.total;
        const bv = b.report.bank && b.report.bank.total;
        if (av == null && bv == null) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        return (av - bv) * dir;
      }
      if (S.sortKey === 'broker') {
        const av = a.report.broker && a.report.broker.total;
        const bv = b.report.broker && b.report.broker.total;
        if (av == null && bv == null) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        return (av - bv) * dir;
      }
      if (S.sortKey === 'sid') return a.sid.localeCompare(b.sid) * dir;
      const an = a.no != null ? a.no : 999999;
      const bn = b.no != null ? b.no : 999999;
      return (an - bn) * dir || a.sid.localeCompare(b.sid);
    });

    const sortArrow = (k) => (S.sortKey === k ? (S.sortDir > 0 ? ' ↑' : ' ↓') : '');
    const linkQuery = `?class=${encodeURIComponent(S.ctx.klass.id)}&room=${encodeURIComponent(S.activeRoom.id)}`;
    const slug = S.ctx.course.slug;
    const roomSelectHtml = S.midRooms.length > 1
      ? `<select data-fmid-room aria-label="选择期中课堂">${S.midRooms.map((r) => `<option value="${esc(r.id)}"${String(r.id) === String(S.activeRoom.id) ? ' selected' : ''}>${esc(r.name)}（${esc(r.code)}）</option>`).join('')}</select>`
      : `<span class="tw-fmid-room-tag">期中课堂：<b>${esc(S.activeRoom.name)}</b>（<code>${esc(S.activeRoom.code)}</code>）</span>`;

    const gameCell = (g, isWin) => {
      if (!g) return '<span class="tw-muted">未开启</span>';
      const sc = g.total != null ? `<b class="tw-fmid-gscore${isWin ? ' is-win' : ''}">${fmt2(g.total)}</b>` : '<span class="tw-muted">待计分</span>';
      const st = g.submitted
        ? `<span class="tw-tag is-${isWin ? 'ok' : 'mute'}">${isWin ? '★ 最高' : '已交卷'}</span>`
        : `<span class="tw-tag is-warn">${g.done}/${g.months}月</span>`;
      return `<div class="tw-fmid-cell">${sc} ${st}</div>`;
    };

    const rowsHtml = sorted.map((p) => {
      const rep = p.report;
      const isOpen = S.openSids.has(p.sid);
      const bankWin = rep.finalScore != null && (rep.winnerKey === 'bank' || rep.winnerKey === 'both') && Boolean(rep.bank && rep.bank.submitted);
      const brokerWin = rep.finalScore != null && (rep.winnerKey === 'broker' || rep.winnerKey === 'both') && Boolean(rep.broker && rep.broker.submitted);
      const finalHtml = rep.finalScore != null
        ? `<div class="tw-fmid-final"><strong>${fmt2(rep.finalScore)}</strong><span class="tw-tag is-${rep.tier.tone}">${esc(rep.tier.label)}</span>${p.gameList.length > 1 ? `<small>取最高 · ${esc(rep.winnerName.replace(/[《》]/g, ''))}</small>` : ''}</div>`
        : (p.gameList.length ? '<span class="tw-tag is-warn">进行中未交卷</span>' : '<span class="tw-muted">—</span>');

      const detailRow = isOpen ? `<tr class="tw-fmid-detail-row"><td colspan="8">
        <div class="tw-fmid-report-box">
          <div class="tw-fmid-report-head">
            <div>
              <strong>${esc(p.name)}（${esc(p.sid)}）· 模拟经营结果分析报告</strong>
              <span>${rep.tags.map((t) => `<em>${esc(t)}</em>`).join('')}</span>
            </div>
            <div class="tw-fmid-report-acts">
              <button type="button" class="tw-secondary tw-btn-xs" data-fmid-copy="${esc(p.sid)}">复制报告正文</button>
              <button type="button" class="tw-secondary tw-btn-xs" data-fmid-one-docx="${esc(p.sid)}">导出个人报告（Word）</button>
            </div>
          </div>
          ${(rep.bank || rep.broker) ? `<div class="tw-fmid-gcards">${renderGameDetailCard(rep.bank, bankWin)}${renderGameDetailCard(rep.broker, brokerWin)}</div>` : ''}
          <div class="tw-fmid-prose">${rep.paragraphs.map((para) => `<p>${esc(para)}</p>`).join('')}</div>
        </div>
      </td></tr>` : '';

      return `<tr class="tw-fmid-row${isOpen ? ' is-open' : ''}" data-fmid-toggle="${esc(p.sid)}">
        <td>${p.no != null ? p.no : '<span class="tw-tag is-mute">外</span>'}</td>
        <td class="tw-nowrap"><code>${esc(p.sid)}</code></td>
        <td class="tw-nowrap"><b>${esc(p.name || '—')}</b></td>
        <td>${gameCell(rep.bank, bankWin)}</td>
        <td>${gameCell(rep.broker, brokerWin)}</td>
        <td>${finalHtml}</td>
        <td class="tw-fmid-brief">${esc(rep.brief)}</td>
        <td class="tw-nowrap tw-fmid-ops">
          <button type="button" class="tw-secondary tw-btn-xs" data-fmid-toggle="${esc(p.sid)}">${isOpen ? '收起报告' : '分析报告'}</button>
          <button type="button" class="tw-secondary tw-btn-xs" data-fmid-one-docx="${esc(p.sid)}" title="导出该生模拟经营分析报告 Word">Word</button>
        </td>
      </tr>${detailRow}`;
    }).join('');

    panel.innerHTML = `
      <details class="tw-intro">
        <summary><span class="tw-intro-lead">自动汇总《行长的一年》与《掌舵营业部》权威重算得分，按“取已交卷最高分”核定最终成绩，并同步生成全班与个人模拟经营分析报告。</span></summary>
        <ul>
          <li><b>最高分自动核定：</b>学生可任选一款或两款均体验；后台按初始种子与操作事件流权威重放复算总评，两款均交卷时自动取更高分计为期中最终成绩（满分 100 分）。</li>
          <li><b>智能诊断分析报告：</b>结合四岗实操首过率、各维度分项得分、12 个月经营利润、客户信任度、风险合规操守与月度答题正确率，为全班及每位同学自动生成模拟经营诊断分析。</li>
          <li><b>一键归档导出：</b>支持一键导出包含全部学生成绩、分项明细与个人分析报告的 Excel 工作簿（<code>.xlsx</code>）及标准公文排版 Word 报告（<code>.docx</code>）；重开审批、截止时间与单款重置可在右侧“期中成绩管理专页”操作。</li>
        </ul>
      </details>

      <div class="tw-bar tw-bar-split">
        ${roomSelectHtml}
        <select data-fmid-filter aria-label="按状态筛选">
          <option value="all"${S.filter === 'all' ? ' selected' : ''}>全部学生（${allPeople.length}）</option>
          <option value="submitted"${S.filter === 'submitted' ? ' selected' : ''}>已交卷核定（${classRep.submittedCount}）</option>
          <option value="active"${S.filter === 'active' ? ' selected' : ''}>进行中未交卷（${classRep.activeCount}）</option>
          <option value="dual"${S.filter === 'dual' ? ' selected' : ''}>两款均体验（${classRep.dualStartedCount}）</option>
          <option value="none"${S.filter === 'none' ? ' selected' : ''}>尚未开启（${classRep.unstartedCount}）</option>
        </select>
        <input type="search" placeholder="按姓名、学号或班级查找…" data-fmid-search value="${esc(S.search)}">
        <span class="tw-bar-end">
          <button type="button" class="tw-secondary" data-fmid-refresh>${S.loading ? '正在重算…' : '刷新重算'}</button>
          <button type="button" class="tw-primary" data-fmid-xlsx>导出成绩与报告（Excel）</button>
          <button type="button" class="tw-primary" data-fmid-docx>导出成绩与报告（Word）</button>
        </span>
      </div>

      <div class="tw-strip tw-fmid-strip">
        <div class="tw-stat"><b>${classRep.totalStudents}</b><span>应参评人数</span></div>
        <div class="tw-stat is-done"><b>${classRep.submittedCount}</b><span>已交卷（进行中 ${classRep.activeCount}）</span></div>
        <div class="tw-stat is-good"><b>${classRep.finalStats.avg != null ? fmt2(classRep.finalStats.avg) : '—'}</b><span>最终均分（取最高）</span></div>
        <div class="tw-stat"><b>${classRep.bankSubCount}<small>/${classRep.bankStartedCount}</small></b><span>行长的一年（交卷/开启）</span></div>
        <div class="tw-stat"><b>${classRep.brokerSubCount}<small>/${classRep.brokerStartedCount}</small></b><span>掌舵营业部（交卷/开启）</span></div>
        <div class="tw-stat"><b>${classRep.dualStartedCount}</b><span>两款均体验</span></div>
      </div>

      <section class="tw-fmid-class-box">
        <div class="tw-fmid-class-head">
          <div>
            <h3>全班模拟经营总体分析报告</h3>
            <small>${S.loadedAt ? `按后台存档权威重算于 ${new Date(S.loadedAt).toLocaleTimeString('zh-CN', { hour12: false })}` : '正在读取存档…'}</small>
          </div>
          <div class="tw-fmid-links">
            <a class="tw-secondary tw-btn-xs" href="/teacher/${esc(slug)}/bank-grades.html${esc(linkQuery)}" target="_blank" rel="noopener">行长的一年工作台 ↗</a>
            <a class="tw-secondary tw-btn-xs" href="/teacher/${esc(slug)}/broker-grades.html${esc(linkQuery)}" target="_blank" rel="noopener">掌舵营业部工作台 ↗</a>
            <a class="tw-secondary tw-btn-xs" href="/teacher/${esc(slug)}/midterm.html${esc(linkQuery)}" target="_blank" rel="noopener">重开与截止管理 ↗</a>
            <button type="button" class="tw-secondary tw-btn-xs" data-fmid-class-toggle>${S.showClassReport ? '收起总体报告' : '展开总体报告'}</button>
          </div>
        </div>
        ${S.showClassReport ? `
          <div class="tw-fmid-bands">
            ${classRep.bands.map((b) => `<div class="tw-fmid-band is-${b.tone}"><span>${esc(b.label)}</span><strong>${b.count}<small>人 (${b.pct}%)</small></strong></div>`).join('')}
          </div>
          <div class="tw-fmid-prose">${classRep.paragraphs.map((para) => `<p>${esc(para)}</p>`).join('')}</div>
        ` : ''}
      </section>

      <div class="tw-scroll">
        <table class="tw-table tw-fmid-table">
          <thead>
            <tr>
              <th data-fmid-sort="no" style="cursor:pointer">#${sortArrow('no')}</th>
              <th data-fmid-sort="sid" style="cursor:pointer">学号${sortArrow('sid')}</th>
              <th>姓名</th>
              <th data-fmid-sort="bank" style="cursor:pointer">行长的一年（银行）${sortArrow('bank')}</th>
              <th data-fmid-sort="broker" style="cursor:pointer">掌舵营业部（券商）${sortArrow('broker')}</th>
              <th data-fmid-sort="final" style="cursor:pointer">最终成绩（取最高）${sortArrow('final')}</th>
              <th>模拟经营诊断摘要（点行展开完整报告）</th>
              <th style="text-align:right">操作</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="8" class="empty">没有符合筛选条件的学生记录。</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  }

  async function loadData(force) {
    const ctx = S.ctx;
    const panel = document.querySelector('[data-panel="fim-midterm"]');
    if (!ctx || !ctx.backend || !ctx.klass || !panel || S.loading) return;

    const midUnit = (ctx.course && ctx.course.midterm && ctx.course.midterm.unit) || 'mid01';
    S.midRooms = (ctx.rooms || [])
      .filter((r) => r.chapter === midUnit)
      .sort((a, b) => (b.is_current ? 1 : 0) - (a.is_current ? 1 : 0) || Number(b.id) - Number(a.id));

    if (ctx.room && ctx.room.chapter === midUnit && !S.selectedRoomId) {
      S.selectedRoomId = String(ctx.room.id);
    }
    S.activeRoom = S.midRooms.find((r) => String(r.id) === String(S.selectedRoomId)) || S.midRooms[0] || null;
    if (!S.activeRoom) {
      paint();
      return;
    }
    S.selectedRoomId = String(S.activeRoom.id);

    if (!force && S.loadedAt && S.lastLoadedRoom === S.selectedRoomId && Date.now() - S.loadedAt < 3000) {
      paint();
      return;
    }

    S.loading = true;
    S.error = '';
    paint();

    try {
      const board = await fetchBoard(ctx.backend, S.activeRoom.id);
      S.rows = Array.isArray(board && board.rows) ? board.rows : [];
      S.log = Array.isArray(board && board.log) ? board.log : [];
      const mid = (ctx.course && ctx.course.midterm) || {};
      const settings = { months: Number(mid.months) || 12, difficulty: mid.difficulty || 'standard', seed: mid.seed || 'CLASS-01' };

      for (const row of S.rows) {
        const cacheKey = `${S.activeRoom.id}|${sidKey(row.sid)}|${row.game}`;
        const tag = `${row.revision}|${row.submitted_at || ''}|${(row.summary && row.summary.mark && row.summary.mark.feedback) || ''}`;
        const old = S.checked.get(cacheKey);
        if (old && old._tag === tag && !force) continue;
        const hasActivity = Boolean(row.done || row.ended || row.submitted_at || (row.summary && (row.summary.stationCount || row.summary.stationPassed)));
        if (!hasActivity) {
          const emptyAnalysis = analyzeGame(row.game, row, null, settings);
          emptyAnalysis._tag = tag;
          S.checked.set(cacheKey, emptyAnalysis);
          continue;
        }
        try {
          const stRes = await fetchSaveState(ctx.backend, S.activeRoom.id, row.sid, row.game);
          const analyzed = analyzeGame(row.game, row, stRes && stRes.state, settings);
          analyzed._tag = tag;
          S.checked.set(cacheKey, analyzed);
        } catch (e) {
          const fallback = analyzeGame(row.game, row, null, settings);
          fallback.flags.push('存档读取失败');
          S.checked.set(cacheKey, fallback);
        }
      }
      S.loadedAt = Date.now();
      S.lastLoadedRoom = S.selectedRoomId;
    } catch (err) {
      const msg = String((err && err.message) || err || '');
      S.error = /fg_board|does not exist|PGRST202|42883/.test(msg)
        ? '后台尚未初始化《金融机构与市场》期中经营模拟数据表，请先执行云开发 PostgreSQL 脚本。'
        : `读取期中模拟经营成绩失败：${msg}`;
    } finally {
      S.loading = false;
      paint();
    }
  }

  function bindPanelEvents() {
    if (S.bound) return;
    const tab = document.querySelector('[data-tab="fim-midterm"]');
    const panel = document.querySelector('[data-panel="fim-midterm"]');
    if (!tab || !panel) return;
    S.bound = true;

    tab.addEventListener('click', () => loadData(false));

    panel.addEventListener('input', (ev) => {
      if (ev.target.matches('[data-fmid-search]')) {
        S.search = ev.target.value.trim();
        const pos = ev.target.selectionStart || S.search.length;
        paint();
        const box = panel.querySelector('[data-fmid-search]');
        if (box) { box.focus(); box.setSelectionRange(pos, pos); }
      }
    });

    panel.addEventListener('change', (ev) => {
      if (ev.target.matches('[data-fmid-filter]')) {
        S.filter = ev.target.value || 'all';
        paint();
      } else if (ev.target.matches('[data-fmid-room]')) {
        S.selectedRoomId = ev.target.value;
        S.openSids.clear();
        loadData(true);
      }
    });

    panel.addEventListener('click', async (ev) => {
      if (ev.target.closest('[data-fmid-refresh]')) {
        loadData(true);
        return;
      }
      if (ev.target.closest('[data-fmid-class-toggle]')) {
        S.showClassReport = !S.showClassReport;
        paint();
        return;
      }
      const sortTh = ev.target.closest('[data-fmid-sort]');
      if (sortTh) {
        const k = sortTh.dataset.fmidSort;
        if (S.sortKey === k) S.sortDir *= -1;
        else { S.sortKey = k; S.sortDir = k === 'no' || k === 'sid' ? 1 : -1; }
        paint();
        return;
      }
      if (ev.target.closest('[data-fmid-xlsx]')) {
        const people = buildPeopleList();
        const classRep = buildClassReport(people, S.ctx.klass, S.activeRoom, (people[0] && people[0].settings) || { months: 12 });
        exportExcel(people, classRep);
        return;
      }
      if (ev.target.closest('[data-fmid-docx]')) {
        const people = buildPeopleList();
        const classRep = buildClassReport(people, S.ctx.klass, S.activeRoom, (people[0] && people[0].settings) || { months: 12 });
        exportAllWord(people, classRep);
        return;
      }
      const oneDocBtn = ev.target.closest('[data-fmid-one-docx]');
      if (oneDocBtn) {
        const sid = oneDocBtn.dataset.fmidOneDocx;
        const person = buildPeopleList().find((p) => p.sid === sid);
        if (person) exportOneWord(person);
        return;
      }
      const copyBtn = ev.target.closest('[data-fmid-copy]');
      if (copyBtn) {
        const sid = copyBtn.dataset.fmidCopy;
        const person = buildPeopleList().find((p) => p.sid === sid);
        if (person && navigator.clipboard) {
          try {
            await navigator.clipboard.writeText(person.report.paragraphs.join('\n\n'));
            copyBtn.textContent = '已复制 ✓';
            setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = '复制报告正文'; }, 1600);
          } catch (e) { /* 忽略 */ }
        }
        return;
      }
      const toggleEl = ev.target.closest('[data-fmid-toggle]');
      if (toggleEl) {
        const sid = toggleEl.dataset.fmidToggle;
        if (S.openSids.has(sid)) S.openSids.delete(sid);
        else S.openSids.add(sid);
        paint();
      }
    });
  }

  function teacherRoom(ctx) {
    const tab = document.querySelector('[data-tab="fim-midterm"]');
    const panel = document.querySelector('[data-panel="fim-midterm"]');
    if (!tab || !panel) return;
    const on = Boolean(ctx && ctx.course && ctx.course.midterm);
    tab.hidden = !on;
    if (!on) {
      if (tab.getAttribute('aria-selected') === 'true') {
        const first = document.querySelector('[data-tab="checkins"]');
        if (first) first.click();
      }
      return;
    }
    const prevKlassId = S.ctx && S.ctx.klass ? String(S.ctx.klass.id) : '';
    const nextKlassId = ctx.klass ? String(ctx.klass.id) : '';
    S.ctx = ctx;
    if (prevKlassId !== nextKlassId) {
      S.selectedRoomId = '';
      S.loadedAt = 0;
      S.openSids.clear();
    } else if (ctx.room && ctx.course.midterm && ctx.room.chapter === ctx.course.midterm.unit) {
      S.selectedRoomId = String(ctx.room.id);
    }
    bindPanelEvents();
    if (!panel.hidden) loadData(false);
  }

  window.ClassLiveFimMidterm = Object.freeze({
    teacherRoom,
    reload: () => loadData(true),
  });
})();
