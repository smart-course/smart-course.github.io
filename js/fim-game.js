/* 《金融机构与市场》期中经营模拟：银行“行长的一年”、券商“掌舵营业部”可任选一款或两款都体验，最终成绩自动取已递交游戏中的最高分。
 * 本文件用在三处：
 *   · 期中页（mid01.html）：查看两款模拟项目与规则、随时开启一款或两款游戏、实时查看各款进度与最高分核算结果；
 *   · 游戏页（mid01-broker.html 等原版 dist 游戏）：游戏源文件原样拼在页面里，这里只做“接入”——
 *       ① 本机存档按“课堂＋学号＋游戏”分开（同一台设备换人、双玩两款互不串档）；
 *       ② 进入时先向后台取该款存档（尚未开启且课堂开放中则自动开启该款槽位）：后台进度不比本机少就用后台的（换设备接着玩）；
 *       ③ 游戏每次存档，都把整份存档同步到后台对应游戏槽位；任期设置不对（不是 12 个月、标准情境、全班场景码）的不收；
 *          进度倒退、换了别的存档要老师先在工作台允许该款重开；
 *       ④ 12 个月全部结算以后，点“递交期中成绩”。递交后锁定该款成绩，不影响另一款继续体验与递交。
 *   · 教师的“期中经营模拟成绩”页：用 window.FimGame.api 读全班两款游戏的存档，用对应引擎权威重算总评并按“取最高分”汇总。
 */
(function () {
  'use strict';
  function makeMockApi(storage, SETTINGS) {
    const KEY = 'fim-mock:fg';
    const load = (key, fallback) => { try { const v = JSON.parse(storage.getItem(key) || 'null'); return v == null ? fallback : v; } catch (error) { return fallback; } };
    const normalizeDb = (db) => {
      if (!db || typeof db !== 'object') return { saves: {}, rooms: {}, log: [] };
      const saves = db.saves || {};
      Object.keys(saves).forEach((k) => {
        const parts = k.split('|');
        if (parts.length === 2 && saves[k] && saves[k].game) {
          const nk = `${parts[0]}|${parts[1].toUpperCase()}|${saves[k].game}`;
          if (!saves[nk]) saves[nk] = saves[k];
          delete saves[k];
        }
      });
      return { saves, rooms: db.rooms || {}, log: Array.isArray(db.log) ? db.log : [] };
    };
    const all = () => normalizeDb(load(KEY, { saves: {}, rooms: {}, log: [] }));
    const put = (db) => storage.setItem(KEY, JSON.stringify(db));
    const roomOf = (id) => load('classlive-mock:classrooms', []).find((r) => String(r.id) === String(id));
    const open = (id) => { const r = roomOf(id); return Boolean(r && r.is_current && r.submissions_open && (!r.deadline || Date.now() <= Date.parse(r.deadline))); };
    const sidUp = (sid) => String(sid || '').replace(/\s+/g, '').toUpperCase();
    const rowKey = (room, sid, game) => `${room}|${sidUp(sid)}|${game}`;
    const view = (row, room) => ({
      status: 'ok', game: row ? row.game : null, done: row ? row.done : 0, ended: Boolean(row && row.ended), revision: row ? row.revision : 0,
      summary: row ? row.summary : {}, submitted_at: row ? row.submitted_at : null, restarts: row ? row.restarts : 0,
      restarts_left: row ? Math.max(0, row.restarts_allowed - row.restarts) : 0,
      updated_at: row ? row.updated_at : null, deadline: (roomOf(room) || {}).deadline || null, open: open(room),
    });
    const pickPrimary = (bankRow, brokerRow) => {
      if (bankRow && brokerRow) {
        if (bankRow.submitted_at && !brokerRow.submitted_at) return bankRow;
        if (brokerRow.submitted_at && !bankRow.submitted_at) return brokerRow;
        const bs = bankRow.summary && Number.isFinite(Number(bankRow.summary.score)) ? Number(bankRow.summary.score) : -1;
        const ks = brokerRow.summary && Number.isFinite(Number(brokerRow.summary.score)) ? Number(brokerRow.summary.score) : -1;
        return ks > bs ? brokerRow : bankRow;
      }
      return bankRow || brokerRow || null;
    };
    const rowsOfSid = (db, room, sid, game) => {
      if (game) {
        const r = db.saves[rowKey(room, sid, game)];
        return r ? [r] : [];
      }
      return ['bank', 'broker'].map((g) => db.saves[rowKey(room, sid, g)]).filter(Boolean);
    };
    return {
      async my(room, me) {
        const db = all();
        const bankRow = db.saves[rowKey(room, me.sid, 'bank')] || null;
        const brokerRow = db.saves[rowKey(room, me.sid, 'broker')] || null;
        const primary = pickPrimary(bankRow, brokerRow);
        return {
          ...view(primary, room),
          games: {
            bank: bankRow ? view(bankRow, room) : null,
            broker: brokerRow ? view(brokerRow, room) : null,
          },
        };
      },
      async load(room, me, game) {
        const db = all();
        const row = game
          ? (db.saves[rowKey(room, me.sid, game)] || null)
          : pickPrimary(db.saves[rowKey(room, me.sid, 'bank')] || null, db.saves[rowKey(room, me.sid, 'broker')] || null);
        return { ...view(row, room), state: row ? row.state : null };
      },
      async choose(room, me, game) {
        if (!game || (game !== 'bank' && game !== 'broker')) throw new Error('没有这款游戏');
        const db = all();
        const k = rowKey(room, me.sid, game);
        if (db.saves[k]) return { status: 'ok', game: db.saves[k].game };
        if (!open(room)) return { status: 'closed' };
        const s = sidUp(me.sid);
        db.saves[k] = {
          classroom: Number(room), sid: s, name: me.name, game, state: null, summary: {}, done: 0, ended: false,
          revision: 0, restarts: 0, restarts_allowed: 0, chosen_at: new Date().toISOString(), updated_at: null, submitted_at: null,
        };
        db.log.push({ classroom: Number(room), sid: s, game, at: new Date().toISOString(), kind: 'choose', done: 0, detail: game });
        put(db);
        return { status: 'ok', game };
      },
      async save(room, me, game, state, summary) {
        const db = all();
        const row = db.saves[rowKey(room, me.sid, game)];
        if (!row) return { status: 'no_choice' };
        if (row.submitted_at) return { status: 'submitted' };
        if (!open(room)) return { status: roomOf(room) && roomOf(room).deadline && Date.now() > Date.parse(roomOf(room).deadline) ? 'deadline' : 'closed' };
        if (Number(summary.months) !== SETTINGS.months || summary.difficulty !== SETTINGS.difficulty || summary.seed !== SETTINGS.seed) return { status: 'settings' };
        if (Number(summary.done) < row.done) return { status: 'regress', done: row.done };
        if (Number(summary.done) > row.done) db.log.push({ classroom: Number(room), sid: row.sid, game, at: new Date().toISOString(), kind: 'month', done: Number(summary.done), score: Number(summary.score) || 0 });
        Object.assign(row, { state, summary, done: Number(summary.done) || 0, ended: Boolean(summary.ended), revision: row.revision + 1, updated_at: new Date().toISOString(), name: me.name });
        put(db);
        return { status: 'ok', revision: row.revision, done: row.done };
      },
      async restart(room, me, game) {
        const db = all();
        const row = db.saves[rowKey(room, me.sid, game)];
        if (!row) return { status: 'no_choice' };
        if (row.submitted_at) return { status: 'submitted' };
        if (row.restarts >= row.restarts_allowed) return { status: 'none', left: 0 };
        if (!open(room)) return { status: 'closed' };
        Object.assign(row, { restarts: row.restarts + 1, state: null, summary: {}, done: 0, ended: false, revision: row.revision + 1, updated_at: new Date().toISOString() });
        db.log.push({ classroom: Number(room), sid: row.sid, game, at: new Date().toISOString(), kind: 'restart', done: 0 });
        put(db);
        return { status: 'ok', left: row.restarts_allowed - row.restarts };
      },
      async submit(room, me, game) {
        const db = all();
        let row = game ? db.saves[rowKey(room, me.sid, game)] : null;
        if (!game) {
          const candidates = rowsOfSid(db, room, me.sid, null);
          row = candidates.find((r) => !r.submitted_at && r.ended) || candidates[0] || null;
        }
        if (!row) return { status: 'no_choice' };
        if (row.submitted_at) return { status: 'ok', submitted_at: row.submitted_at };
        if (!row.ended || !row.state) return { status: 'not_ended', done: row.done };
        if (!open(room)) return { status: roomOf(room) && roomOf(room).deadline && Date.now() > Date.parse(roomOf(room).deadline) ? 'deadline' : 'closed' };
        row.submitted_at = new Date().toISOString();
        db.log.push({ classroom: Number(room), sid: row.sid, game: row.game, at: row.submitted_at, kind: 'submit', done: row.done, score: Number((row.summary || {}).score) || 0 });
        put(db);
        return { status: 'ok', submitted_at: row.submitted_at };
      },
      // 以下教师用
      async board(room) {
        const db = all();
        const rows = Object.values(db.saves)
          .filter((r) => String(r.classroom) === String(room))
          .sort((a, b) => String(a.sid).localeCompare(String(b.sid)) || String(a.game).localeCompare(String(b.game)))
          .map((r) => ({ ...r, state: undefined }));
        return { status: 'ok', rows, log: db.log.filter((l) => String(l.classroom) === String(room)) };
      },
      async state(room, sid, game) {
        const db = all();
        const row = game
          ? db.saves[rowKey(room, sid, game)]
          : pickPrimary(db.saves[rowKey(room, sid, 'bank')] || null, db.saves[rowKey(room, sid, 'broker')] || null);
        return row ? { status: 'ok', game: row.game, state: row.state, summary: row.summary } : { status: 'none' };
      },
      async allowRestart(room, sid, n, game) {
        const db = all();
        const targets = rowsOfSid(db, room, sid, game || null);
        if (!targets.length) return { status: 'none' };
        targets.forEach((row) => { row.restarts_allowed = row.restarts + Math.max(0, Math.min(5, Number(n) || 0)); });
        db.log.push({ classroom: Number(room), sid: sidUp(sid), game: game || null, at: new Date().toISOString(), kind: 'allow', detail: '老师允许重开' });
        put(db);
        return { status: 'ok' };
      },
      async reset(room, sid, game) {
        const db = all();
        const up = sidUp(sid);
        if (game) delete db.saves[rowKey(room, up, game)];
        else { delete db.saves[rowKey(room, up, 'bank')]; delete db.saves[rowKey(room, up, 'broker')]; }
        if (!game || game === 'bank') {
          try {
            const fbKey = `fim-mock:fb27:${room}`;
            const fb = load(fbKey, null);
            if (fb && typeof fb === 'object') {
              Object.keys(fb).forEach((k) => { if (fb[k] && sidUp(fb[k].sid) === up) delete fb[k]; });
              storage.setItem(fbKey, JSON.stringify(fb));
            }
          } catch (e) { /* 忽略 */ }
        }
        if (!game || game === 'broker') {
          try {
            const fcKey = `fim-mock:fc52:${room}`;
            const fc = load(fcKey, null);
            if (fc && typeof fc === 'object' && Array.isArray(fc.runs)) {
              fc.runs = fc.runs.filter((r) => !(r && r.task_id === 'base' && sidUp(r.sid) === up));
              storage.setItem(fcKey, JSON.stringify(fc));
            }
          } catch (e) { /* 忽略 */ }
        }
        const detail = game === 'bank' ? '老师重置（行长的一年）' : game === 'broker' ? '老师重置（掌舵营业部）' : '老师重置';
        db.log.push({ classroom: Number(room), sid: up, game: game || null, at: new Date().toISOString(), kind: 'reset', detail });
        put(db);
        return { status: 'ok' };
      },
      async reopen(room, sid, game) {
        const db = all();
        const up = sidUp(sid);
        const targets = rowsOfSid(db, room, up, game || null);
        if (!targets.length) return { status: 'none' };
        targets.forEach((r) => { r.submitted_at = null; });
        if (!game || game === 'bank') {
          try {
            const fbKey = `fim-mock:fb27:${room}`;
            const fb = load(fbKey, null);
            if (fb && typeof fb === 'object') {
              Object.values(fb).forEach((rec) => {
                if (rec && rec.kind === 'run' && sidUp(rec.sid) === up && rec.state && rec.state.final) {
                  rec.rev = (rec.rev || 0) + 1;
                  rec.state.final = null;
                  rec.state.revision = rec.rev;
                  if (rec.summary) {
                    rec.summary.status = rec.state.game && rec.state.game.ended ? 'ready' : 'playing';
                    rec.summary.revision = rec.rev;
                    rec.summary.history = Array.isArray(rec.state.previous) ? rec.state.previous : [];
                  }
                }
              });
              storage.setItem(fbKey, JSON.stringify(fb));
            }
          } catch (e) { /* 忽略 */ }
        }
        if (!game || game === 'broker') {
          try {
            const fcKey = `fim-mock:fc52:${room}`;
            const fc = load(fcKey, null);
            if (fc && typeof fc === 'object' && Array.isArray(fc.runs)) {
              fc.runs.forEach((rec) => {
                if (rec && rec.task_id === 'base' && rec.is_live && sidUp(rec.sid) === up && rec.receipt) {
                  rec.receipt = null;
                  rec.rev = (rec.rev || 1) + 1;
                  if (rec.state && Array.isArray(rec.state.events)) {
                    while (rec.state.events.length && rec.state.events[rec.state.events.length - 1] && rec.state.events[rec.state.events.length - 1].t === 'submit') {
                      rec.state.events.pop();
                    }
                  }
                  if (rec.summary) rec.summary.signed = false;
                  const fgBrk = db.saves[rowKey(room, up, 'broker')];
                  if (fgBrk && fgBrk.state && fgBrk.state.broker52) {
                    fgBrk.state.broker52.receipt = null;
                    fgBrk.state.broker52.revision = rec.rev;
                    fgBrk.state.broker52.progress = rec.state;
                  }
                  if (fgBrk && fgBrk.summary) fgBrk.summary.receiptCode = null;
                }
              });
              storage.setItem(fcKey, JSON.stringify(fc));
            }
          } catch (e) { /* 忽略 */ }
        }
        db.log.push({ classroom: Number(room), sid: up, game: game || null, at: new Date().toISOString(), kind: 'reopen', detail: '老师撤回递交' });
        put(db);
        return { status: 'ok' };
      },
    };
  }
  function makeCloudApi(call) {
    const rpc = async (name, args) => { const res = await call(name, args); return Array.isArray(res) ? res[0] : res; };
    return {
      my: (room) => rpc('fg_my', { p_classroom: Number(room) }),
      load: (room, me, game) => rpc('fg_load', { p_classroom: Number(room), ...(game ? { p_game: game } : {}) }),
      choose: (room, me, game) => rpc('fg_choose', { p_classroom: Number(room), p_game: game }),
      save: (room, me, game, state, summary) => rpc('fg_save', { p_classroom: Number(room), p_game: game, p_state: state, p_summary: summary }),
      restart: (room, me, game) => rpc('fg_restart', { p_classroom: Number(room), p_game: game }),
      submit: (room, me, game) => rpc('fg_submit', { p_classroom: Number(room), ...(game ? { p_game: game } : {}) }),
      board: (room) => rpc('fg_board', { p_classroom: Number(room) }),
      state: (room, sid, game) => rpc('fg_state', { p_classroom: Number(room), p_sid: sid, ...(game ? { p_game: game } : {}) }),
      allowRestart: (room, sid, n, game) => rpc('fg_allow_restart', { p_classroom: Number(room), p_sid: sid, p_n: Number(n) || 0, ...(game ? { p_game: game } : {}) }),
      reset: (room, sid, game) => rpc('fg_reset', { p_classroom: Number(room), p_sid: sid, ...(game ? { p_game: game } : {}) }),
      reopen: (room, sid, game) => rpc('fg_reopen', { p_classroom: Number(room), p_sid: sid, ...(game ? { p_game: game } : {}) }),
    };
  }
  if (typeof module === 'object' && module.exports) { module.exports = { makeMockApi, makeCloudApi }; return; }

  const config = window.CLASS_LIVE_CONFIG;
  if (!config || config.provider === 'off' || !window.ClassLive) return;
  const G = window.FIM_GAME || null;                 // 游戏页才有
  if (G) window.FIM_GAME_BRIDGE = true;              // 告诉页面：等接入层取好存档再启动游戏
  const MID = config.midterm || {};
  const GAMES = MID.games || {};
  const SETTINGS = { months: Number(MID.months) || 12, difficulty: MID.difficulty || 'standard', seed: MID.seed || 'CLASS-01' };
  const params = new URLSearchParams(location.search);
  const previewRoom = Number(params.get('preview')) || 0;
  const PREVIEW = previewRoom > 0;
  if (!PREVIEW && /staticrypt_pwd=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  let backend;
  try { backend = window.ClassLive.create(config); } catch (error) { return; }
  const load = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; } catch (error) { return fallback; } };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const stamp = (at) => { const ms = Date.parse(at); return Number.isNaN(ms) ? '' : new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms)).replace(/\//g, '-'); };

  const reportsOf = (state) => (state && (state.history || state.reports)) || [];
  const doneOf = (state) => reportsOf(state).length;
  const trailOf = (state) => reportsOf(state).map((r) => [Number(r.month) || 0, Number(r.profit) || 0]);
  const sameTrail = (a, b) => a.length <= b.length && a.every((x, i) => x[0] === b[i][0] && Math.abs(x[1] - b[i][1]) < 0.005);
  const settingsOk = (state) => Number(state.months) === SETTINGS.months && state.difficulty === SETTINGS.difficulty && String(state.seed || '') === SETTINGS.seed;

  const api = config.provider === 'mock' ? makeMockApi(localStorage, SETTINGS) : makeCloudApi((name, args) => backend.rpc(name, args));
  window.FimGame = { api, backend, SETTINGS, GAMES, doneOf, trailOf, reportsOf, settingsOk };
  if (!G && !$('[data-game-pick]')) return;

  const unit = config.unit;
  const lastIdentity = PREVIEW ? {} : load('classlive-student', {});
  const unitIdentity = PREVIEW ? null : load(`classlive-student:${config.course}:${unit}`, null);
  const identity = PREVIEW ? { name: '王不凡', sid: 'WBF0001', classroom: previewRoom, course: config.course, chapter: unit, code: '' }
    : (lastIdentity.course === config.course && lastIdentity.chapter === unit) || !(unitIdentity && unitIdentity.classroom) ? lastIdentity : unitIdentity;
  const joined = Boolean(identity.classroom && identity.name && identity.sid && identity.course === config.course && identity.chapter === unit);
  const room = Number(identity.classroom) || 0;
  const me = { sid: identity.sid, name: identity.name };
  const HUB = `${unit}.html`;
  const keyed = (url) => (window.FimKey ? window.FimKey.href(url) : url);
  const joinUrl = '/' + (identity.code ? `?join=${encodeURIComponent(identity.code)}` : '');

  // =====================================================================================================
  // 期中页：单套并列双卡片（不重复渲染）、精简顶部最终成绩条与嵌入式进度面板
  // =====================================================================================================
  if (!G) {
    const mine = $('[data-game-mine]');

    const paintGamePanel = (k, row) => {
      const panel = $(`[data-game-panel="${k}"]`);
      if (!panel) return;
      if (!row) { panel.hidden = true; panel.innerHTML = ''; return; }
      const g = GAMES[k] || { name: k };
      const isBank27 = g.kind === 'bank-website-2.7';
      const isBroker52 = g.kind === 'broker-website-5.2';
      const s = row.summary || {};
      const months = Number(s.months || SETTINGS.months) || 12;
      const done = Math.max(0, Number(row.done) || 0);
      const pct = row.ended || row.submitted_at ? 100 : Math.min(100, Math.round((done / months) * 100));
      const hasScore = s.score != null && Number.isFinite(Number(s.score));
      const scoreHtml = hasScore
        ? `<span class="mid-gstat-num">${row.submitted_at ? '' : '<em>当前</em>'}${esc(String(s.score))}<small> 分</small></span>`
        : `<span class="mid-gstat-meta">${done || s.stationCount || s.stationPassed ? (isBroker52 ? '签名交卷后核定总评' : '待首月结算后计分') : '已开启，待开始'}</span>`;

      const metaParts = [];
      if (isBank27) {
        if (s.skills != null && s.branch != null) metaParts.push(`实操 ${s.skills} · 经营 ${s.branch}`);
        else if (s.stationCount) metaParts.push(`四岗实操已办 ${s.stationCount} 笔${s.appointed ? ' · 已接任' : ''}`);
      } else if (isBroker52) {
        const comp = s.grading && s.grading.components;
        if (comp && comp.first != null) {
          metaParts.push(`首过 ${comp.first} · 操作 ${comp.ops} · 决策 ${comp.decision} · 结果 ${comp.result}`);
        } else if (s.stationPassed) {
          metaParts.push(`四岗实操已过 ${s.stationPassed}/${s.stationRequired || 15} 项`);
        }
        if (s.receiptCode) metaParts.push(`回执 ${s.receiptCode}`);
      }
      if (s.cap && s.cap < 100) metaParts.push(`操守上限 ${s.cap} 分`);
      if (row.submitted_at) metaParts.push(`交卷 ${stamp(row.submitted_at)}${s.collected ? '（教师代收）' : ''}`);
      else if (row.updated_at) metaParts.push(`最近保存 ${stamp(row.updated_at)}`);

      let alertHtml = '';
      if (s.mark && s.mark.feedback) {
        alertHtml = `<p class="mid-gstat-alert is-ok">教师评语：${esc(s.mark.feedback)}</p>`;
      } else if (!row.submitted_at && row.ended) {
        const endHint = isBank27
          ? '12 个月已结算，请进入游戏点“交卷前核对 → 确认提交最终成绩”。'
          : isBroker52
            ? '12 个月已办结，请进入游戏完成任期签名并点“正式交卷”。'
            : '12 个月已结算，请进入游戏点右下角“递交期中成绩”。';
        alertHtml = `<p class="mid-gstat-alert">${endHint}</p>`;
      } else if (row.restarts_left > 0 && !row.submitted_at) {
        alertHtml = `<p class="mid-gstat-alert is-info">老师已批准本款重开 ${esc(String(row.restarts_left))} 次</p>`;
      }

      panel.hidden = false;
      panel.innerHTML = `<div class="mid-gstat-row"><span>已结算 <b>${done} / ${months}</b> 个月</span>${scoreHtml}</div>
        <div class="mid-track${row.submitted_at ? ' is-ok' : ''}"><i style="width:${pct}%"></i></div>
        ${metaParts.length ? `<p class="mid-gstat-meta">${esc(metaParts.join(' · '))}</p>` : ''}
        ${alertHtml}`;
    };

    const paintHub = (info) => {
      const gamesMap = (info && info.games && typeof info.games === 'object')
        ? info.games
        : (info && info.game ? { [info.game]: info } : {});
      const chosenKeys = Object.keys(GAMES).filter((k) => gamesMap[k] && gamesMap[k].game === k);

      const submittedList = chosenKeys
        .map((k) => {
          const r = gamesMap[k];
          const sc = r && r.submitted_at && r.summary && r.summary.score != null && Number.isFinite(Number(r.summary.score))
            ? Math.round(Number(r.summary.score) * 100) / 100
            : null;
          return sc == null ? null : { key: k, name: (GAMES[k] || {}).name || k, score: sc };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score);

      const topScore = submittedList.length ? submittedList[0].score : null;
      const dualSubmitted = submittedList.length >= 2;
      const isWinnerKey = (k) => topScore != null && submittedList.some((x) => x.key === k && Math.abs(x.score - topScore) < 0.005);

      Object.keys(GAMES).forEach((k) => {
        const row = gamesMap[k] && gamesMap[k].game === k ? gamesMap[k] : null;
        const g = GAMES[k] || { name: k };
        const isBank27 = g.kind === 'bank-website-2.7';
        const isBroker52 = g.kind === 'broker-website-5.2';
        const winner = Boolean(row && row.submitted_at && isWinnerKey(k));

        const pickBtn = $(`[data-game-pick="${k}"]`);
        if (pickBtn) pickBtn.hidden = Boolean(row) || !joined;

        const openLink = $(`[data-game-open="${k}"]`);
        if (openLink) {
          openLink.hidden = !row;
          if (row) {
            openLink.textContent = row.submitted_at ? '查看答卷 →' : '继续经营 →';
            openLink.className = row.submitted_at ? 'fim-btn mid-btn' : 'fim-btn is-clay mid-btn';
          }
        }

        const slidesLink = $(`[data-game-slides="${k}"]`);
        if (slidesLink) slidesLink.hidden = false;

        const tasksLink = $(`[data-game-tasks="${k}"]`);
        if (tasksLink) tasksLink.hidden = !row || (!isBank27 && !isBroker52);

        const badge = $(`[data-game-badge="${k}"]`);
        if (badge) {
          if (!joined) {
            badge.className = 'mid-badge is-idle';
            badge.textContent = '请先登录';
          } else if (!row) {
            badge.className = 'mid-badge is-idle';
            badge.textContent = '可随时开启';
          } else if (row.submitted_at && winner) {
            badge.className = 'mid-badge is-win';
            badge.textContent = '★ 计入最终分';
          } else if (row.submitted_at) {
            badge.className = 'mid-badge is-ok';
            badge.textContent = '✓ 已交卷';
          } else if (row.ended) {
            badge.className = 'mid-badge is-wait';
            badge.textContent = '待确认交卷';
          } else {
            badge.className = 'mid-badge is-run';
            badge.textContent = `进行中 · ${row.done || 0}/${SETTINGS.months} 月`;
          }
        }

        const card = $(`[data-game-card="${k}"]`);
        if (card) {
          card.style.opacity = '';
          card.classList.toggle('is-winner', winner);
        }
        paintGamePanel(k, row);
      });

      if (!mine) return;
      if (!joined) {
        mine.hidden = false;
        mine.innerHTML = `<div class="mid-strip is-guest"><span>请先回 <a href="/">首页</a> 用姓名、学号与个人密码登录课堂，再从“期中经营模拟”进入开启项目。</span></div>`;
        return;
      }
      if (!chosenKeys.length) { mine.hidden = true; mine.innerHTML = ''; return; }

      const deadline = info && info.deadline;
      const dlText = deadline ? `截止 ${stamp(deadline)}${Date.now() > Date.parse(deadline) ? '（已截止）' : ''}` : '';
      let statusPill = '';
      let subLine = '';
      if (dualSubmitted) {
        statusPill = '<span class="mid-badge is-ok">两款均已交卷</span>';
        subLine = `来自《${esc(submittedList[0].name)}》 · 已交总评：${submittedList.map((x) => `《${esc(x.name)}》${esc(String(x.score))} 分`).join('、')}`;
      } else if (submittedList.length === 1) {
        const otherKey = Object.keys(GAMES).find((k) => k !== submittedList[0].key);
        const otherName = otherKey && GAMES[otherKey] ? GAMES[otherKey].name : '另一款';
        const otherStarted = otherKey && chosenKeys.includes(otherKey);
        statusPill = '<span class="mid-badge is-ok">已交卷入册</span>';
        subLine = `来自《${esc(submittedList[0].name)}》 · ${otherStarted ? `《${esc(otherName)}》进行中，交卷后自动取更高分` : `截止前也可体验《${esc(otherName)}》，双款交卷自动取最高分`}`;
      } else {
        statusPill = `<span class="mid-badge is-run">已开启 ${chosenKeys.length} 款</span>`;
        subLine = `完成 ${SETTINGS.months} 个月结算并确认交卷后计入期中成绩；若两款都交卷自动取最高分。`;
      }

      const rightBox = submittedList.length
        ? `<div class="mid-final-box"><span>期中最终成绩${dualSubmitted ? '（取最高）' : ''}</span><strong>${esc(String(submittedList[0].score))}<small>分</small></strong></div>`
        : `<div class="mid-final-box is-pending"><span>期中最终成绩</span><strong>待交卷</strong></div>`;

      mine.hidden = false;
      mine.innerHTML = `<div class="mid-strip${submittedList.length ? ' is-scored' : ''}">
        <div class="mid-strip-main">
          <div class="mid-strip-top"><span class="mid-who">${esc(me.name)}</span>${statusPill}${dlText ? `<span class="mid-badge is-idle">${esc(dlText)}</span>` : ''}</div>
          <p class="mid-strip-sub">${subLine}</p>
        </div>
        ${rightBox}
      </div>`;
      if (window.FimKey) window.FimKey.wire(mine);
    };

    const refresh = async () => {
      if (!joined) { paintHub(null); return; }
      try { paintHub(await api.my(room, me)); } catch (error) { paintHub(null); }
    };
    document.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-game-pick]');
      if (!button || !joined) return;
      const k = button.dataset.gamePick;
      const g = GAMES[k] || { name: k, page: k };
      const ui = window.ClassLive;
      button.disabled = true;
      try {
        const res = await api.choose(room, me, k);
        if (res && res.status === 'ok') {
          location.href = keyed(`${unit}-${g.page}.html`);
          return;
        }
        if (res && res.status === 'closed') {
          if (ui && ui.alert) await ui.alert({ eyebrow: '期中经营模拟', title: '当前已截止或课堂已停止', message: '这个课堂已经停止或过了截止时间，不能再开启新的模拟项目。', tone: 'warn', icon: 'warn' });
          else window.alert('这个课堂已经停止或过了截止时间，不能再开启。');
        } else if (res && res.status === 'login') {
          if (ui && ui.alert) await ui.alert({ eyebrow: '期中经营模拟', title: '登录状态已失效', message: '请先返回首页重新登录。', tone: 'warn', icon: 'lock' });
          else window.alert('请回首页重新登录。');
        }
      } catch (error) {
        if (ui && ui.alert) await ui.alert({ eyebrow: '期中经营模拟', title: '没有开启成功', message: '请检查网络连接后再试一次。', tone: 'warn', icon: 'warn' });
        else window.alert('没有开启成功，请检查网络后再试。');
      } finally {
        button.disabled = false;
      }
      refresh();
    });
    refresh();
    return;
  }

  // =====================================================================================================
  // 游戏页（掌舵营业部等）：存档改键、同步、递交
  // =====================================================================================================
  const KEY = G.key;
  const MY = `fimgame:${config.course}:${room || 'guest'}:${identity.sid || 'guest'}:${G.id}`;
  const SYNCED = `${MY}:synced`;
  const mapKey = (k) => (k === KEY ? MY : k === `${KEY}-backup` ? `${MY}-backup` : null);
  const proto = Storage.prototype;
  const rawGet = proto.getItem; const rawSet = proto.setItem; const rawDel = proto.removeItem;
  let onSave = () => {};
  proto.getItem = function (k) { const m = this === window.localStorage ? mapKey(k) : null; return rawGet.call(this, m || k); };
  proto.setItem = function (k, v) { const m = this === window.localStorage ? mapKey(k) : null; rawSet.call(this, m || k, v); if (m === MY) onSave(v); };
  proto.removeItem = function (k) { const m = this === window.localStorage ? mapKey(k) : null; rawDel.call(this, m || k); };
  const readLocal = () => { try { return JSON.parse(rawGet.call(localStorage, MY) || 'null'); } catch (error) { return null; } };
  const writeLocal = (wrapper) => rawSet.call(localStorage, MY, JSON.stringify(wrapper));

  const style = document.createElement('style');
  style.textContent = `
  .fimg-bar { position: fixed; right: 12px; bottom: 12px; z-index: 2147483000; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px 10px; max-width: min(640px, calc(100vw - 24px));
    padding: 7px 10px 7px 14px; border-radius: 14px; background: rgba(20,45,42,.95); color: #fff; font: 14px/1.5 "PingFang SC","Microsoft YaHei",sans-serif; box-shadow: 0 10px 26px rgba(0,0,0,.3); }
  .fimg-bar b { color: #f5d698; }
  .fimg-bar span.is-bad { color: #ffc9b8; font-weight: 700; }
  .fimg-bar a, .fimg-bar button { min-height: 32px; padding: 0 12px; border: 1px solid rgba(255,255,255,.45); border-radius: 8px; background: transparent; color: #fff; font: 700 14px/30px inherit; text-decoration: none; cursor: pointer; white-space: nowrap; }
  .fimg-bar button.is-go { border-color: #f5d698; background: #f5d698; color: #2b2118; }
  .fimg-bar.is-min > :not([data-min]) { display: none; }
  .fimg-over { position: fixed; inset: 0; z-index: 2147483600; display: grid; place-items: center; padding: 24px; background: rgba(16,32,30,.86); color: #fff; font: 17px/1.8 "PingFang SC","Microsoft YaHei",sans-serif; text-align: center; }
  .fimg-over div { max-width: 520px; }
  .fimg-over h2 { margin: 0 0 10px; font-size: 24px; }
  .fimg-over a, .fimg-over button { display: inline-block; margin-top: 14px; padding: 8px 22px; border: 0; border-radius: 10px; background: #f5d698; color: #2b2118; font: 700 16px/1.6 inherit; text-decoration: none; cursor: pointer; }
  @media print { .fimg-bar { display: none !important; } }
  `;
  document.head.appendChild(style);
  function overlay(title, html) {
    const box = document.createElement('div');
    box.className = 'fimg-over';
    box.innerHTML = `<div><h2>${esc(title)}</h2>${html}</div>`;
    document.body.appendChild(box);
    return box;
  }

  const sync = { server: null, done: 0, trail: [], submitted: null, restartsLeft: 0, text: '', bad: false, offline: false, busy: false, again: false };
  const bar = document.createElement('div');
  bar.className = `fimg-bar${load('fimg-bar-min', false) ? ' is-min' : ''}`;
  function paintBar() {
    const local = readLocal();
    const state = local && local.game;
    const done = state ? doneOf(state) : 0;
    const ended = Boolean(state && state.ended);
    bar.innerHTML = `<span><b>${esc(me.name || '')}</b> · 已结算 ${done}/${SETTINGS.months} 个月</span>
      <span class="${sync.bad ? 'is-bad' : ''}" role="status">${esc(sync.text)}</span>
      ${ended && !sync.submitted && !PREVIEW ? '<button type="button" class="is-go" data-submit>递交期中成绩</button>' : ''}
      <a href="${esc(keyed(HUB))}">回期中页</a><button type="button" data-min title="收起或展开">${bar.classList.contains('is-min') ? '期中 ▸' : '▾'}</button>`;
  }
  const say = (text, bad) => { sync.text = text; sync.bad = Boolean(bad); paintBar(); };
  bar.addEventListener('click', async (event) => {
    if (event.target.closest('[data-min]')) { bar.classList.toggle('is-min'); try { localStorage.setItem('fimg-bar-min', JSON.stringify(bar.classList.contains('is-min'))); } catch (error) { /* 忽略 */ } paintBar(); return; }
    if (event.target.closest('[data-submit]')) {
      await push(true);
      if (sync.bad) return;
      const local = readLocal();
      const total = scoreOf(local.game).total;
      const gName = (GAMES[G.id] && GAMES[G.id].name) || G.id;
      const ok = window.ClassLive && window.ClassLive.confirm
        ? await window.ClassLive.confirm({
          eyebrow: '期中经营模拟 · 正式递交',
          title: `确认递交《${gName}》成绩（${total} 分）？`,
          tone: 'safe',
          icon: 'award',
          items: [
            { kind: 'safe', head: `本款结业总评：${total} 分`, body: '提交后本款游戏的结业总评即入册锁定；若你还体验并递交了另一款游戏，系统自动取最高分作为期中最终成绩。' },
            { kind: 'warn', head: '本款递交后不能自行重开', body: '不影响另一款模拟项目继续体验与递交（如有特殊情况需联系老师撤回本款递交）。' },
          ],
          cancelText: '暂不递交',
          okText: '确认递交成绩',
          okIcon: 'check',
        })
        : window.confirm(`递交《${gName}》期中成绩（${total} 分）？\n递交后本款锁定，若两款都交自动取最高分。`);
      if (!ok) return;
      try {
        const res = await api.submit(room, me, G.id);
        if (res.status === 'ok') { sync.submitted = res.submitted_at; say(`已递交本款成绩（${stamp(res.submitted_at)}）：${total} 分`); }
        else if (res.status === 'not_ended') say('后台记录里任期还没有结束，请稍等片刻再点一次', true);
        else say('没有递交成功：课堂已停止或已过截止时间，请联系老师', true);
      } catch (error) { say('没有递交成功，请检查网络后再点一次', true); }
    }
  });

  const scoreOf = (state) => { try { return new window[G.engine]({}, state).score(); } catch (error) { return { total: 0, cap: 100 }; } };

  let pushTimer = 0;
  async function push(force) {
    if (PREVIEW) { say('教师测试页：存档只在这台设备上'); return; }
    if (sync.submitted) { say(`已递交本款成绩（${stamp(sync.submitted)}），之后的操作不再计入`); return; }
    if (sync.busy) { sync.again = true; return; }
    const local = readLocal();
    const state = local && local.game;
    if (!state) return;
    if (!settingsOk(state)) {
      say(`这个任期不是正式任期（须为${SETTINGS.months}个月、标准情境、场景码 ${SETTINGS.seed}），不能保存到课程网站。请在“课堂与存档”里按这三项重新开启。`, true);
      return;
    }
    const done = doneOf(state);
    const trail = trailOf(state);
    const regress = done < sync.done || !sameTrail(sync.trail, trail);
    if (regress && sync.done > 0) {
      const okRestart = sync.restartsLeft > 0 && (window.ClassLive && window.ClassLive.confirm
        ? await window.ClassLive.confirm({
          eyebrow: `期中经营模拟 · 剩余重开 ${sync.restartsLeft} 次`,
          title: '用掉一次重开机会，从这份存档重新开始？',
          tone: 'warn',
          icon: 'reset',
          items: [
            { kind: 'warn', head: `存档与云端进度（已结算 ${sync.done} 个月）不一致`, body: '检测到你重开了新局或导入了其他存档。' },
            { kind: 'fold', head: '确认后消耗 1 次本款重开机会', body: '后台本款原进度将作废并改用当前存档；选“恢复原进度”则会退回后台已保存的进度。' },
          ],
          cancelText: '恢复原进度',
          okText: '确认重开',
          okIcon: 'reset',
        })
        : window.confirm(`后台记录你已经结算了 ${sync.done} 个月，现在这份存档对不上。\n用掉一次老师允许的重开机会，从这份存档重新开始？`));
      if (okRestart) {
        try {
          const res = await api.restart(room, me, G.id);
          if (res.status === 'ok') { sync.done = 0; sync.trail = []; sync.restartsLeft = res.left || 0; }
          else { restoreSynced('没有重开的机会了，已恢复到后台保存的进度。'); return; }
        } catch (error) { say('没有连上后台，暂时不能重开', true); return; }
      } else { restoreSynced(sync.restartsLeft > 0 ? '已恢复到后台保存的进度。' : '正式任期不能重开，也不能换成别的存档（要重开，请老师在工作台允许）。已恢复到后台保存的进度。'); return; }
    }
    sync.busy = true;
    say('正在保存到课程网站……');
    try {
      const score = scoreOf(state);
      const summary = {
        done, months: Number(state.months), month: Number(state.month), ended: Boolean(state.ended), difficulty: state.difficulty,
        seed: String(state.seed || ''), name: String(state.name || '').slice(0, 30), score: score.total, cap: score.cap, trail,
      };
      const res = await api.save(room, me, G.id, local, summary);
      if (res.status === 'ok') {
        sync.done = done; sync.trail = trail; sync.offline = false;
        rawSet.call(localStorage, SYNCED, JSON.stringify(local));
        say(`已保存到课程网站 ${stamp(new Date().toISOString())}${state.ended ? '；任期已结束，请递交期中成绩' : ''}`, false);
      } else if (res.status === 'submitted') { sync.submitted = sync.submitted || new Date().toISOString(); say('已递交本款成绩，之后的操作不再计入'); }
      else if (res.status === 'deadline') say('已过截止时间，后台不再保存', true);
      else if (res.status === 'closed') say('课堂已停止，后台不再保存', true);
      else if (res.status === 'regress') { sync.done = res.done || sync.done; restoreSynced('后台的进度比这份存档多，已恢复到后台保存的进度。'); }
      else if (res.status === 'settings') say('任期设置不对，后台不收这份存档', true);
      else if (res.status === 'login') say('请回首页重新登录后再继续（本机存档还在）', true);
      else say('没有保存到课程网站（本机存档还在）', true);
    } catch (error) {
      sync.offline = true;
      say('没有连上课程网站：存档暂时只在这台设备上，联网后会自动补存', true);
    }
    sync.busy = false;
    if (sync.again) { sync.again = false; push(false); }
  }
  async function restoreSynced(message) {
    const saved = load(SYNCED, null) || (sync.server && sync.server.state) || null;
    if (!saved) { say(message, true); return; }
    onSave = () => {};
    writeLocal(saved);
    if (window.ClassLive && window.ClassLive.alert) await window.ClassLive.alert({ eyebrow: '期中经营模拟 · 进度同步', title: '已恢复到后台保存的进度', message, tone: 'warn', icon: 'info', okText: '刷新页面' });
    else window.alert(message);
    location.reload();
  }

  (async function boot() {
    if (!joined && !PREVIEW) {
      overlay('先登录', `<p>请回首页，用老师公布的“期中经营模拟”课堂码登录。</p><a href="/">回首页</a>`);
      return;
    }
    let server = null;
    if (!PREVIEW) {
      try { server = await api.load(room, me, G.id); } catch (error) { sync.offline = true; }
      if (server && server.status === 'login') { overlay('请重新登录', `<p>这台设备还没有核对身份（课堂码＋点名册＋个人密码）。</p><a href="${joinUrl}">回首页登录</a>`); return; }
      if (server && !server.game) {
        if (server.open) {
          try {
            const ch = await api.choose(room, me, G.id);
            if (ch && ch.status === 'ok') server = await api.load(room, me, G.id);
          } catch (error) { /* 离线时留在本页 */ }
        }
        if (server && !server.game && !server.open) {
          overlay('期中经营模拟已截止', `<p>本课堂已停止提交或已过截止时间，不能再开启新的模拟项目。</p><a href="${esc(keyed(HUB))}">回期中页</a>`);
          return;
        }
      }
    }
    if (server) {
      sync.server = server;
      sync.done = Number(server.done) || 0;
      sync.trail = (server.summary && server.summary.trail) || [];
      sync.submitted = server.submitted_at || null;
      sync.restartsLeft = Number(server.restarts_left) || 0;
      const local = readLocal();
      const localDone = local && local.game ? doneOf(local.game) : -1;
      if (server.state && server.state.game && doneOf(server.state.game) >= localDone) { writeLocal(server.state); rawSet.call(localStorage, SYNCED, JSON.stringify(server.state)); }
    }
    window.FIM_GAME_BOOT();
    document.body.appendChild(bar);
    onSave = () => { clearTimeout(pushTimer); pushTimer = setTimeout(() => push(false), 1200); };
    if (PREVIEW) say('教师测试页：存档只在这台设备上');
    else if (sync.submitted) say(`已递交本款成绩（${stamp(sync.submitted)}），之后的操作不再计入`);
    else if (sync.offline) say('没有连上课程网站：存档暂时只在这台设备上', true);
    else { say(server && server.updated_at ? `已和课程网站同步（${stamp(server.updated_at)}）` : '开局以后，存档会自动保存到课程网站'); if (readLocal()) push(false); }
    window.addEventListener('online', () => push(false));
    setInterval(() => { if (sync.offline && document.visibilityState === 'visible') push(false); }, 30000);
    if (!PREVIEW) {
      backend.rpc('ck_checkin_today', { p_classroom: room, p_sid: identity.sid }).catch(() => { /* 忽略 */ });
      const ping = () => { if (document.visibilityState === 'visible') backend.rpc('ck_ping', { p_classroom: room }).catch(() => { /* 忽略 */ }); };
      ping();
      setInterval(ping, 45000);
    }
  })();
})();
