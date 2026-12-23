/* 《金融机构与市场》期中经营模拟 ·《掌舵营业部》新版线上网站接入桥接层（2026-12-24，阶段 432）。
 * 职责：
 *   1. 不含任何题库或复盘底稿（均内嵌于 StatiCrypt 加密页面内的 window.__FIM_BROKER_RUNTIME__ 与页面脚本中）；
 *   2. 将网站已登录的师生会话、班级点名册与重开审批接入《掌舵营业部》任务与事件流重放体系：
 *        · 正式环境（provider === 'cloudbase'）：调用 PostgreSQL 安全函数 fc_student_* / fc_teacher_*，
 *          并与期中双游戏总表 fg_saves (game = 'broker') / fg_log 实时双向同步；
 *        · 本机测试（provider === 'mock'）或教师“学生测试版”（?preview=课堂号）：在浏览器存储中模拟完全一致的规则；
 *   3. 学生端提交进度或签名交卷时，先由 __FIM_BROKER_RUNTIME__.grade 按完整事件流重放核验并生成回执，再写入后台；
 *      教师端读取答卷时，强制由 Run.load 按事件流权威重放复算，杜绝任何客户端伪造分数；
 *   4. 提供 ?view=tasks 实训任务与自由练习大厅（含正式期中任期、教师增设的营业部／总部专项任务、24 页课件、交易实验台与总部四线练习），
 *      并在课件、练习页与教师工作台补齐返回导航、班级切换器、章节钥匙传递（FimKey）及在线时长上报（ck_ping）。
 */
(function (root) {
  'use strict';

  function randomUUID() {
    if (root.crypto && typeof root.crypto.randomUUID === 'function') return root.crypto.randomUUID();
    const b = new Uint8Array(16);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(b);
    else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const hex = Array.from(b, (v) => v.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  function deepEqual(a, b) {
    if (Object.is(a, b)) return true;
    if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
      return true;
    }
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (let i = 0; i < ka.length; i++) {
      const k = ka[i];
      if (!Object.prototype.hasOwnProperty.call(b, k) || !deepEqual(a[k], b[k])) return false;
    }
    return true;
  }
  root.FimBrokerCrypto = Object.freeze({ randomUUID, deepEqual });

  if (typeof module === 'object' && module.exports) {
    module.exports = { randomUUID, deepEqual };
    return;
  }

  const config = root.CLASS_LIVE_CONFIG;
  if (!config || config.provider === 'off' || !root.ClassLive) return;
  const pageRole = config.brokerPage || '';
  if (!pageRole) return;

  const unit = config.unit || (config.midterm && config.midterm.unit) || 'mid01';
  const MID = config.midterm || {};
  const DEFAULT_TASK_CFG = {
    mode: 'guided',
    months: Number(MID.months) || 12,
    difficulty: MID.difficulty || 'standard',
    seed: MID.seed || 'CLASS-01',
  };
  const DEFAULT_TASK_TITLE = '期中经营模拟 · 营业部轮岗与全年经营';
  const API_PREFIX = '/api/broker/v1';

  const params = new URLSearchParams(root.location.search);
  const previewRoom = Number(params.get('preview')) || 0;
  const PREVIEW = previewRoom > 0;
  const sidKey = (s) => String(s || '').replace(/\s+/g, '').toUpperCase();
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const loadJSON = (storage, key, fallback) => { try { const v = JSON.parse(storage.getItem(key) || 'null'); return v == null ? fallback : v; } catch (e) { return fallback; } };
  const saveJSON = (storage, key, value) => { try { storage.setItem(key, JSON.stringify(value)); } catch (e) { /* 忽略 */ } };
  const keyed = (url) => (root.FimKey ? root.FimKey.href(url) : url);
  const one = (res) => (Array.isArray(res) ? res[0] : res) || {};

  let backend = null;
  try { backend = root.ClassLive.create(config); } catch (e) { backend = null; }

  function studentIdentity() {
    if (PREVIEW) {
      return {
        joined: true, preview: true, room: previewRoom,
        sid: 'WBF0001', name: '王不凡（教师测试）', code: '',
      };
    }
    const last = loadJSON(localStorage, 'classlive-student', {});
    const own = loadJSON(localStorage, `classlive-student:${config.course}:${unit}`, null);
    const id = (last.course === config.course && last.chapter === unit) || !(own && own.classroom) ? last : own;
    const viewFlag = loadJSON(localStorage, `classlive-view:${config.course}:${unit}`, null);
    const viewing = Boolean(viewFlag && (!id.joined_at || Number(viewFlag.at) > Number(id.joined_at)));
    const joined = !viewing && Boolean(id.classroom && id.name && id.sid && id.course === config.course && id.chapter === unit);
    return {
      joined, viewing, preview: false,
      room: Number(id.classroom) || 0,
      sid: sidKey(id.sid),
      name: String(id.name || '').trim(),
      code: id.code || '',
    };
  }

  // 学生页在线时长心跳（ck_ping）
  if ((pageRole === 'student-game' || pageRole === 'student-slides' || pageRole === 'student-practice') && backend && !PREVIEW) {
    const me = studentIdentity();
    if (me.joined && me.room) {
      let pingOff = false;
      const ping = (force) => {
        if (pingOff || (!force && document.hidden)) return;
        Promise.resolve().then(() => backend.rpc('ck_ping', { p_classroom: me.room })).catch((err) => {
          if (/PGRST202|42883|未知的后台函数/.test(String((err && err.message) || err))) pingOff = true;
        });
      };
      setTimeout(() => ping(false), 4000);
      setInterval(() => ping(false), 30000);
      document.addEventListener('visibilitychange', () => ping(document.hidden));
      root.addEventListener('pagehide', () => ping(true));
    }
  }

  function whenDomReady() {
    if (document.readyState !== 'loading') return Promise.resolve();
    return new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }

  function runDeferredApp() {
    const boot = () => {
      const holder = document.querySelector('script[type="text/plain"][data-broker-app]');
      if (!holder || holder.dataset.ran) return;
      holder.dataset.ran = '1';
      const s = document.createElement('script');
      s.textContent = holder.textContent;
      document.body.appendChild(s);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
    else boot();
  }

  function paintErrorScreen(title, message, primaryHref, primaryText) {
    const paint = () => {
      const box = document.getElementById('screen');
      if (!box) return;
      const hubHref = keyed(`${unit}.html`);
      box.innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;padding:24px;background:#f4efe6;color:#1b2e2b;font:16px/1.7 'PingFang SC','Microsoft YaHei',sans-serif">
        <div style="max-width:520px;width:100%;background:#fff;border:1px solid #dfd7c8;border-radius:18px;padding:28px 30px;box-shadow:0 14px 36px rgba(24,52,46,.08);text-align:center">
          <div style="font-size:12px;font-weight:700;letter-spacing:.08em;color:#8a6a2f;margin-bottom:6px">金融机构与市场 · 掌舵营业部</div>
          <h1 style="margin:0 0 10px;font-size:22px;line-height:1.35">${esc(title)}</h1>
          <p style="margin:0 0 20px;color:#556562;font-size:15px">${esc(message)}</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            ${primaryHref ? `<a href="${esc(primaryHref)}" style="display:inline-flex;align-items:center;padding:9px 20px;border-radius:999px;background:#1d5b53;color:#fff;font-weight:700;font-size:14px;text-decoration:none">${esc(primaryText || '返回')}</a>` : ''}
            ${primaryHref !== hubHref && pageRole.startsWith('student') ? `<a href="${esc(hubHref)}" style="display:inline-flex;align-items:center;padding:9px 18px;border-radius:999px;border:1px solid #c9c1b2;background:#faf7f1;color:#1b2e2b;font-weight:600;font-size:14px;text-decoration:none">回期中页</a>` : ''}
          </div>
        </div>
      </div>`;
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint, { once: true });
    else paint();
  }

  // ---------- 本机模拟存储（provider === 'mock' 与 ?preview= 学生测试页共用，与 PostgreSQL fc_* 完全一致） ----------
  function makeLocalBrokerStore(storage, room, previewMode) {
    const FG_KEY = 'fim-mock:fg';
    const FC_KEY = `${previewMode ? 'fim-preview:fc52:' : 'fim-mock:fc52:'}${room}`;
    const readFg = () => loadJSON(storage, FG_KEY, { saves: {}, rooms: {}, log: [] });
    const writeFg = (db) => saveJSON(storage, FG_KEY, db);
    const readFc = () => {
      const raw = loadJSON(storage, FC_KEY, null);
      if (raw && typeof raw === 'object' && raw.tasks && Array.isArray(raw.runs)) return raw;
      return { tasks: {}, runs: [] };
    };
    const writeFc = (db) => saveJSON(storage, FC_KEY, db);

    const rooms = previewMode ? [] : loadJSON(localStorage, 'classlive-mock:classrooms', []);
    const classes = previewMode ? [] : loadJSON(localStorage, 'classlive-mock:classes', []);
    const roomRow = rooms.find((r) => String(r.id) === String(room))
      || (previewMode ? { id: room, class_id: 1, is_current: true, submissions_open: true, deadline: null } : null);
    const classRow = roomRow ? classes.find((c) => String(c.id) === String(roomRow.class_id)) : null;
    const isOpen = previewMode ? true : Boolean(roomRow && roomRow.is_current && roomRow.submissions_open);
    const deadline = previewMode ? null : (roomRow && roomRow.deadline) || null;
    const roomOpen = !isOpen ? 'closed' : (deadline && Date.now() > Date.parse(deadline) ? 'deadline' : 'ok');

    const getFgRow = (fg, s, g) => {
      const kNew = `${room}|${s}|${g}`;
      if (fg.saves[kNew]) return fg.saves[kNew];
      const kOld = `${room}|${s}`;
      if (fg.saves[kOld] && fg.saves[kOld].game === g) {
        fg.saves[kNew] = fg.saves[kOld];
        delete fg.saves[kOld];
        return fg.saves[kNew];
      }
      return null;
    };

    const taskJson = (t) => ({
      ...(t.config || {}),
      id: t.task_id,
      title: t.title,
      restartPolicy: t.policy || 'locked',
      open: Boolean(t.is_open && (!t.due_at || Date.now() <= Date.parse(t.due_at))),
      due: t.due_at || null,
      version: t.rev || 1,
    });

    const ensureBaseTask = (fc) => {
      const due = deadline ? new Date(Date.parse(deadline)).toISOString() : null;
      if (!fc.tasks.base) {
        fc.tasks.base = {
          task_id: 'base',
          title: DEFAULT_TASK_TITLE,
          config: { ...DEFAULT_TASK_CFG },
          policy: 'locked',
          is_open: isOpen,
          due_at: due,
          rev: 1,
          created_at: new Date().toISOString(),
        };
      } else {
        const b = fc.tasks.base;
        if (b.is_open !== isOpen || b.due_at !== due) {
          b.is_open = isOpen;
          b.due_at = due;
          b.rev = (b.rev || 1) + 1;
        }
      }
      return fc.tasks.base;
    };

    const makeSlot = (taskId, round, sid) => `cc_${String(room)}_${taskId}_${round}_${sid}`.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 48);

    const syncToFg = (sid, studentName, runRow, actorKind) => {
      if (previewMode) return;
      const fg = readFg();
      let entry = getFgRow(fg, sid, 'broker');
      if (!entry) {
        entry = {
          classroom: Number(room), sid, name: studentName || sid, game: 'broker',
          state: null, summary: {}, done: 0, ended: false, revision: 0,
          restarts: 0, restarts_allowed: 0, chosen_at: new Date().toISOString(),
          updated_at: null, submitted_at: null,
        };
        fg.saves[`${room}|${sid}|broker`] = entry;
      }
      const sum = runRow.summary || {};
      const done = Math.max(0, Number(sum.completed) || 0);
      const months = Math.max(1, Number(sum.months || (runRow.state && runRow.state.cfg && runRow.state.cfg.months)) || 12);
      const signed = Boolean(runRow.receipt && typeof runRow.receipt === 'object');
      const ended = Boolean(signed || done >= months);
      const subAt = signed ? (runRow.receipt.at || entry.submitted_at || new Date().toISOString()) : null;
      const rawScore = signed && runRow.receipt.score != null ? Number(runRow.receipt.score) : (sum.score != null ? Number(sum.score) : null);
      const score = rawScore != null && Number.isFinite(rawScore) ? Math.round(rawScore * 100) / 100 : null;
      const cap = sum.cap != null && Number.isFinite(Number(sum.cap)) ? Math.round(Number(sum.cap) * 100) / 100 : 100;
      const comment = String(runRow.comment || '').trim();
      const mark = comment ? { feedback: comment, reviewedAt: runRow.reviewed_at || null } : null;

      if (done > (entry.done || 0)) {
        fg.log.push({ classroom: Number(room), sid, game: 'broker', at: new Date().toISOString(), kind: 'month', done, score: score || 0 });
      }
      if (subAt && !entry.submitted_at) {
        fg.log.push({ classroom: Number(room), sid, game: 'broker', at: subAt, kind: 'submit', done, score: score || 0, detail: '学生交卷' });
      } else if (actorKind === 'teacher' && JSON.stringify(entry.summary && entry.summary.mark) !== JSON.stringify(mark)) {
        fg.log.push({ classroom: Number(room), sid, game: 'broker', at: new Date().toISOString(), kind: 'review', done, score: score || 0, detail: '教师评语' });
      }

      entry.done = done;
      entry.ended = ended;
      entry.submitted_at = subAt;
      entry.updated_at = new Date().toISOString();
      entry.revision = (entry.revision || 0) + 1;
      entry.name = studentName || entry.name;
      entry.summary = {
        version: '5.2',
        mode: (runRow.state && runRow.state.cfg && runRow.state.cfg.mode) || 'guided',
        months,
        done,
        ended,
        difficulty: (runRow.state && runRow.state.cfg && runRow.state.cfg.difficulty) || 'standard',
        seed: (runRow.state && runRow.state.cfg && runRow.state.cfg.seed) || 'CLASS-01',
        attempt: (runRow.round || 0) + 1,
        score,
        cap,
        stage: sum.stage || '',
        practical: sum.practical ?? null,
        manager: sum.manager ?? null,
        grading: sum.grading || null,
        parts: sum.parts || null,
        stationPassed: Number(sum.passed) || 0,
        stationRequired: Number(sum.required) || 15,
        firstRate: sum.firstRate ?? null,
        quizRate: sum.quizRate ?? null,
        profit: sum.profit ?? null,
        integrity: sum.integrity ?? null,
        trust: sum.trust ?? null,
        incidents: sum.incidents ?? null,
        seconds: sum.seconds ?? null,
        returns: sum.returns ?? null,
        intercepts: sum.intercepts ?? null,
        receiptCode: signed ? (runRow.receipt.code || null) : null,
        mark,
      };
      entry.state = {
        broker52: {
          slot: runRow.slot,
          round: runRow.round || 0,
          revision: runRow.rev || 1,
          progress: structuredClone(runRow.state),
          receipt: runRow.receipt ? structuredClone(runRow.receipt) : null,
          comment: runRow.comment || '',
          reviewedAt: runRow.reviewed_at || null,
          startedAt: runRow.started_at,
          updatedAt: runRow.updated_at,
        },
      };
      writeFg(fg);
    };

    return {
      studentContext(me, wantedTask) {
        if (!me.joined || !roomRow) return { status: 'login' };
        const fg = readFg();
        let fgRow = previewMode ? { game: 'broker', restarts: 0, restarts_allowed: 0 } : getFgRow(fg, me.sid, 'broker');
        if (!fgRow) {
          if (roomOpen !== 'ok') return { status: 'closed' };
          fgRow = {
            classroom: Number(room), sid: me.sid, name: me.name || me.sid, game: 'broker',
            state: null, summary: {}, done: 0, ended: false, revision: 0,
            restarts: 0, restarts_allowed: 0, chosen_at: new Date().toISOString(),
            updated_at: null, submitted_at: null,
          };
          fg.saves[`${room}|${me.sid}|broker`] = fgRow;
          fg.log.push({ classroom: Number(room), sid: me.sid, game: 'broker', at: new Date().toISOString(), kind: 'choose', done: 0, detail: 'broker' });
          writeFg(fg);
        }
        const fc = readFc();
        const base = ensureBaseTask(fc);
        writeFc(fc);
        const tid = (wantedTask && fc.tasks[wantedTask]) ? wantedTask : base.task_id;
        const task = fc.tasks[tid];
        const myRuns = fc.runs.filter((r) => r.task_id === tid && r.sid === me.sid);
        const liveRun = myRuns.find((r) => r.is_live) || null;
        const nextRound = liveRun ? liveRun.round : (myRuns.length ? Math.max(...myRuns.map((r) => r.round)) + 1 : 0);
        const slot = liveRun ? liveRun.slot : makeSlot(tid, nextRound, me.sid);
        const taskList = Object.values(fc.tasks)
          .sort((a, b) => (b.task_id === 'base' ? 1 : 0) - (a.task_id === 'base' ? 1 : 0) || String(a.created_at).localeCompare(String(b.created_at)))
          .map((t) => {
            const lr = fc.runs.find((r) => r.task_id === t.task_id && r.sid === me.sid && r.is_live) || null;
            return {
              ...taskJson(t),
              myStage: lr ? ((lr.summary && lr.summary.stage) || '进行中') : '未开始',
              mySigned: Boolean(lr && lr.receipt),
              myScore: lr && lr.receipt ? lr.receipt.score : null,
            };
          });
        const open = taskJson(task).open && (tid !== 'base' || roomOpen === 'ok');
        return {
          status: 'ok',
          sid: me.sid,
          name: me.name,
          open,
          roomOpen,
          restartsLeft: Math.max(0, Number(fgRow.restarts_allowed || 0) - Number(fgRow.restarts || 0)),
          slot,
          round: nextRound,
          task: taskJson(task),
          tasks: taskList,
          prior: liveRun ? {
            progress: structuredClone(liveRun.state),
            receipt: liveRun.receipt ? structuredClone(liveRun.receipt) : null,
            comment: liveRun.comment || '',
            reviewedAt: liveRun.reviewed_at || null,
            startedAt: liveRun.started_at,
            updatedAt: liveRun.updated_at,
            revision: liveRun.rev,
            round: liveRun.round,
          } : null,
        };
      },

      studentPut(me, { taskId, slot, final, progress, summary, receipt }) {
        if (!me.joined || !roomRow) return { ok: false, status: 401, message: '请先登录课堂。' };
        const fc = readFc();
        ensureBaseTask(fc);
        const task = fc.tasks[taskId || 'base'];
        if (!task) return { ok: false, status: 404, message: '未找到该实训任务。' };
        const fg = readFg();
        const fgRow = previewMode ? null : getFgRow(fg, me.sid, 'broker');
        let cur = fc.runs.find((r) => r.task_id === task.task_id && r.sid === me.sid && r.is_live) || null;
        if (cur) {
          if (slot && cur.slot !== slot) return { ok: false, status: 409, message: '该进度已归档，请重新进入课堂。' };
          if (cur.receipt) {
            if (final && Array.isArray(progress.events) && progress.events.length === cur.state.events.length) {
              return {
                ok: true, revision: cur.rev, updatedAt: cur.updated_at,
                seconds: Number(cur.state.seconds) || 0, signed: true,
                receipt: cur.receipt, score: cur.receipt.score,
              };
            }
            return { ok: false, status: 409, message: '本任务已有交卷回执，正式记录已锁定。' };
          }
          if (progress.events.length < cur.state.events.length) {
            return { ok: false, status: 409, message: '后台已有更新的正式进度，请刷新页面载入原记录。' };
          }
        }
        const canWrite = taskJson(task).open && (task.task_id !== 'base' || (roomOpen === 'ok' && !(fgRow && fgRow.submitted_at)));
        if (!canWrite) return { ok: false, status: 423, message: '当前课堂已停止提交或已过截止时间。' };

        const nowIso = new Date().toISOString();
        const startedIso = cur ? cur.started_at : nowIso;
        const prevSec = cur ? (Number(cur.state.seconds) || 0) : 0;
        const repSec = Math.max(0, Number(progress.seconds) || 0);
        const maxSec = Math.max(0, Math.floor((Date.parse(nowIso) - Date.parse(startedIso)) / 1000) + 15);
        const credSec = Math.max(prevSec, Math.min(repSec, maxSec));
        const nextProgress = { ...structuredClone(progress), seconds: credSec };
        const nextSummary = { ...structuredClone(summary || {}), seconds: credSec };
        const nextReceipt = final && receipt ? {
          code: receipt.code,
          at: nowIso,
          score: Math.round(Number(receipt.score) * 100) / 100,
        } : (cur ? cur.receipt : null);

        if (!cur) {
          const myRuns = fc.runs.filter((r) => r.task_id === task.task_id && r.sid === me.sid);
          const round = myRuns.length ? Math.max(...myRuns.map((r) => r.round)) + 1 : 0;
          cur = {
            task_id: task.task_id, sid: me.sid, round, is_live: true,
            slot: slot || makeSlot(task.task_id, round, me.sid),
            alias: (progress.cfg && progress.cfg.alias) || me.name || me.sid,
            rev: 1, state: nextProgress, summary: nextSummary, receipt: nextReceipt,
            comment: '', reviewed_at: null, started_at: startedIso, updated_at: nowIso,
          };
          fc.runs.push(cur);
        } else {
          cur.rev = (cur.rev || 1) + 1;
          cur.alias = (progress.cfg && progress.cfg.alias) || cur.alias;
          cur.state = nextProgress;
          cur.summary = nextSummary;
          cur.receipt = nextReceipt;
          cur.updated_at = nowIso;
        }
        writeFc(fc);
        if (task.task_id === 'base') syncToFg(me.sid, me.name, cur, 'student');
        return {
          ok: true, revision: cur.rev, updatedAt: cur.updated_at, seconds: credSec,
          signed: Boolean(cur.receipt), receipt: cur.receipt, score: cur.receipt ? cur.receipt.score : null,
        };
      },

      studentRestart(me, { taskId, slot, progress, summary }) {
        if (!me.joined || !roomRow) return { ok: false, status: 401, message: '请先登录课堂。' };
        const fc = readFc();
        ensureBaseTask(fc);
        const task = fc.tasks[taskId || 'base'];
        if (!task) return { ok: false, status: 404, message: '未找到该实训任务。' };
        if (!taskJson(task).open) return { ok: false, status: 423, message: '当前任务已关闭或已过截止时间。' };

        const fg = readFg();
        const fgRow = previewMode ? { restarts: 0, restarts_allowed: 1 } : getFgRow(fg, me.sid, 'broker');
        const cur = fc.runs.find((r) => r.task_id === task.task_id && r.sid === me.sid && r.is_live) || null;
        if (cur && slot && cur.slot !== slot) return { ok: false, status: 409, message: '该进度已归档，请重新进入课堂。' };

        if (task.task_id === 'base') {
          if (roomOpen !== 'ok') return { ok: false, status: 423, message: '期中课堂已停止或已过截止时间。' };
          if (!fgRow || fgRow.submitted_at || (cur && cur.receipt)) {
            return { ok: false, status: 403, message: '正式期中答卷已交卷锁定，不能自行重开。' };
          }
          if (Number(fgRow.restarts || 0) >= Number(fgRow.restarts_allowed || 0)) {
            return { ok: false, status: 403, message: '正式任期默认 1 次机会；确需重开请联系老师在期中成绩总表批准。' };
          }
        } else if (task.policy === 'locked' || (task.policy === 'practice' && cur && cur.receipt)) {
          return { ok: false, status: 403, message: '教师未开放本任务重开。' };
        }

        if (cur) {
          cur.is_live = false;
          if (progress && typeof progress === 'object') cur.state = structuredClone(progress);
          if (summary && typeof summary === 'object') cur.summary = structuredClone(summary);
          cur.updated_at = new Date().toISOString();
          cur.rev = (cur.rev || 1) + 1;
        }
        const myRuns = fc.runs.filter((r) => r.task_id === task.task_id && r.sid === me.sid);
        const nextRound = myRuns.length ? Math.max(...myRuns.map((r) => r.round)) + 1 : 0;
        const nextSlot = makeSlot(task.task_id, nextRound, me.sid);
        writeFc(fc);

        if (task.task_id === 'base' && !previewMode && fgRow) {
          fgRow.restarts = (fgRow.restarts || 0) + 1;
          fgRow.state = null;
          fgRow.summary = {};
          fgRow.done = 0;
          fgRow.ended = false;
          fgRow.revision = (fgRow.revision || 0) + 1;
          fgRow.updated_at = new Date().toISOString();
          fg.log.push({ classroom: Number(room), sid: me.sid, game: 'broker', at: fgRow.updated_at, kind: 'restart', done: 0, detail: '使用老师允许的重开' });
          writeFg(fg);
        }
        return {
          ok: true,
          slot: nextSlot,
          round: nextRound,
          attempt: nextRound + 1,
          restartsLeft: fgRow ? Math.max(0, Number(fgRow.restarts_allowed || 0) - Number(fgRow.restarts || 0)) : 0,
        };
      },

      teacherData(wantedTask) {
        if (!roomRow) return { ok: false, status: 404, message: '未找到期中课堂。' };
        const fc = readFc();
        const base = ensureBaseTask(fc);
        writeFc(fc);
        const tid = (wantedTask && fc.tasks[wantedTask]) ? wantedTask : base.task_id;
        const task = fc.tasks[tid];
        const tasks = Object.values(fc.tasks)
          .sort((a, b) => (b.task_id === 'base' ? 1 : 0) - (a.task_id === 'base' ? 1 : 0) || String(a.created_at).localeCompare(String(b.created_at)))
          .map(taskJson);
        const fg = readFg();
        const people = new Map();
        const rosterArr = Array.isArray(classRow && classRow.roster) ? classRow.roster : [];
        rosterArr.forEach((p) => {
          const id = sidKey(p.sid);
          if (!id) return;
          const hasBank = Boolean(getFgRow(fg, id, 'bank'));
          const hasBrk = Boolean(getFgRow(fg, id, 'broker'));
          const hasRun = fc.runs.some((r) => r.task_id === tid && r.sid === id);
          if (hasBank && !hasBrk && !hasRun) return;
          people.set(id, { id, name: String(p.name || id).trim() });
        });
        Object.values(fg.saves).forEach((sv) => {
          if (String(sv.classroom) === String(room) && sv.game === 'broker') {
            const id = sidKey(sv.sid);
            if (!people.has(id)) people.set(id, { id, name: String(sv.name || id).trim() });
          }
        });
        fc.runs.filter((r) => r.task_id === tid).forEach((r) => {
          if (!people.has(r.sid)) people.set(r.sid, { id: r.sid, name: String(r.alias || r.sid).trim() });
        });

        const rows = Array.from(people.values())
          .sort((a, b) => a.id.localeCompare(b.id))
          .map((p) => {
            const lr = fc.runs.find((r) => r.task_id === tid && r.sid === p.id && r.is_live) || null;
            const archCount = fc.runs.filter((r) => r.task_id === tid && r.sid === p.id && !r.is_live).length;
            return {
              id: p.id,
              alias: `${p.name} (${p.id})`,
              name: p.name,
              round: archCount,
              entry: lr ? {
                progress: structuredClone(lr.state),
                receipt: lr.receipt ? structuredClone(lr.receipt) : null,
                comment: lr.comment || '',
                reviewedAt: lr.reviewed_at || null,
                startedAt: lr.started_at,
                updatedAt: lr.updated_at,
                revision: lr.rev,
              } : null,
            };
          });

        const history = fc.runs
          .filter((r) => r.task_id === tid && !r.is_live)
          .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
          .map((ar) => {
            const p = people.get(ar.sid);
            const nm = (p && p.name) || ar.alias || ar.sid;
            return {
              id: ar.sid,
              alias: `${nm} (${ar.sid})`,
              attempt: (ar.round || 0) + 1,
              stamp: ar.updated_at,
              receipt: ar.receipt ? structuredClone(ar.receipt) : null,
              stage: (ar.summary && ar.summary.stage) || '历史归档',
              comment: ar.comment || '',
            };
          });

        const taskRuns = fc.runs.filter((r) => r.task_id === tid);
        const revSum = taskRuns.reduce((s, r) => s + (Number(r.rev) || 1), 0);
        return {
          ok: true,
          epoch: `${tid}:${task.rev}:${taskRuns.length}:${revSum}`,
          task: taskJson(task),
          tasks,
          rows,
          history,
        };
      },

      teacherAttempt(taskId, sid, attempt) {
        const fc = readFc();
        const up = sidKey(sid);
        const wantRound = Math.max(0, (Number(attempt) || 1) - 1);
        const row = fc.runs.find((r) => r.task_id === (taskId || 'base') && r.sid === up && r.round === wantRound && !r.is_live);
        if (!row) return { ok: false, status: 404, message: '未找到该次历史尝试记录。' };
        return {
          ok: true,
          entry: {
            progress: structuredClone(row.state),
            receipt: row.receipt ? structuredClone(row.receipt) : null,
            comment: row.comment || '',
            reviewedAt: row.reviewed_at || null,
            startedAt: row.started_at,
            updatedAt: row.updated_at,
            revision: row.rev,
          },
        };
      },

      teacherCreate(title, cfg, policy) {
        const fc = readFc();
        ensureBaseTask(fc);
        const cleanTitle = String(title || '').trim().slice(0, 40);
        if (!cleanTitle) return { ok: false, status: 422, message: '请输入课堂任务标题。' };
        const tid = 'cc_' + randomUUID().replace(/-/g, '').slice(0, 8);
        const pol = ['locked', 'practice', 'allow'].includes(policy) ? policy : 'practice';
        const row = {
          task_id: tid, title: cleanTitle, config: structuredClone(cfg),
          policy: pol, is_open: true, due_at: null, rev: 1, created_at: new Date().toISOString(),
        };
        fc.tasks[tid] = row;
        writeFc(fc);
        return { ok: true, task: taskJson(row) };
      },

      teacherComment(taskId, sid, comment, expectedComment) {
        const fc = readFc();
        const tid = taskId || 'base';
        const up = sidKey(sid);
        const cur = fc.runs.find((r) => r.task_id === tid && r.sid === up && r.is_live);
        if (!cur || !cur.receipt) return { ok: false, status: 409, message: '该同学当前尚未交卷。' };
        if (expectedComment != null && (cur.comment || '') !== expectedComment) {
          return { ok: false, status: 409, message: '评语已在其他页面更新，请刷新后核对。' };
        }
        cur.comment = String(comment || '').trim().slice(0, 600);
        cur.reviewed_at = new Date().toISOString();
        cur.rev = (cur.rev || 1) + 1;
        writeFc(fc);
        if (tid === 'base') {
          const fg = readFg();
          const fgRow = getFgRow(fg, up, 'broker');
          syncToFg(up, (fgRow && fgRow.name) || cur.alias, cur, 'teacher');
        }
        return { ok: true, comment: cur.comment, reviewedAt: cur.reviewed_at };
      },
    };
  }

  // ---------- 教师端当前班级与期中课堂定位 ----------
  let teacherState = { classes: [], klass: null, rooms: [], room: null, ready: false, error: '' };

  async function ensureTeacherClassroom() {
    if (teacherState.ready && teacherState.room) return teacherState;
    if (config.provider === 'mock') {
      const classes = loadJSON(localStorage, 'classlive-mock:classes', []).filter((c) => c.course === config.course);
      let wanted = params.get('class') || '';
      if (!wanted) { try { wanted = localStorage.getItem(`teacher:class:${config.course}`) || ''; } catch (e) { wanted = ''; } }
      const klass = classes.find((c) => String(c.id) === String(wanted)) || classes[0] || null;
      if (!klass) {
        teacherState = { classes, klass: null, rooms: [], room: null, ready: true, error: '这门课还没有新建班级：请先到教师工作台新建班级并导入点名册。' };
        return teacherState;
      }
      if (params.get('class')) {
        try { localStorage.setItem(`teacher:class:${config.course}`, String(klass.id)); } catch (e) { /* 忽略 */ }
      }
      const rooms = loadJSON(localStorage, 'classlive-mock:classrooms', [])
        .filter((r) => r.course === config.course && String(r.class_id) === String(klass.id) && r.chapter === unit)
        .sort((a, b) => Number(b.id) - Number(a.id));
      const wantedRoom = params.get('room') || '';
      const room = rooms.find((r) => String(r.id) === String(wantedRoom)) || rooms.find((r) => r.is_current) || rooms[0] || null;
      if (!room) {
        teacherState = { classes, klass, rooms, room: null, ready: true, error: `“${klass.name}”还没有发布期中经营模拟课堂：请先到教师工作台发布“期中　经营模拟”。` };
        return teacherState;
      }
      teacherState = { classes, klass, rooms, room, ready: true, error: '' };
      return teacherState;
    }

    const session = await backend.session();
    if (!session || session.anonymous) {
      teacherState = { classes: [], klass: null, rooms: [], room: null, ready: false, error: '请先在同一个浏览器打开教师工作台（/teacher/）登录，再刷新本页。' };
      return teacherState;
    }
    const classes = await backend.fetchAll('classes', { course: config.course });
    let wanted = params.get('class') || '';
    if (!wanted) { try { wanted = localStorage.getItem(`teacher:class:${config.course}`) || ''; } catch (e) { wanted = ''; } }
    const klass = classes.find((c) => String(c.id) === String(wanted)) || classes[0] || null;
    if (!klass) {
      teacherState = { classes, klass: null, rooms: [], room: null, ready: true, error: '这门课还没有新建班级：请先到教师工作台新建班级并导入点名册。' };
      return teacherState;
    }
    if (params.get('class')) {
      try { localStorage.setItem(`teacher:class:${config.course}`, String(klass.id)); } catch (e) { /* 忽略 */ }
    }
    const rooms = (await backend.fetchAll('classrooms', { course: config.course }))
      .filter((r) => String(r.class_id) === String(klass.id) && r.chapter === unit)
      .sort((a, b) => Number(b.id) - Number(a.id));
    const wantedRoom = params.get('room') || '';
    const room = rooms.find((r) => String(r.id) === String(wantedRoom)) || rooms.find((r) => r.is_current) || rooms[0] || null;
    if (!room) {
      teacherState = { classes, klass, rooms, room: null, ready: true, error: `“${klass.name}”还没有发布期中经营模拟课堂：请先到教师工作台发布“期中　经营模拟”。` };
      return teacherState;
    }
    teacherState = { classes, klass, rooms, room, ready: true, error: '' };
    return teacherState;
  }

  function jsonResponse(status, payload) {
    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const nativeFetch = root.fetch.bind(root);

  function resolveFetchUrl(input) {
    if (typeof input === 'string') return new URL(input, root.location.href);
    if (input instanceof URL) return new URL(input.href, root.location.href);
    if (input && typeof input.url === 'string') return new URL(input.url, root.location.href);
    if (input && typeof input.href === 'string') return new URL(input.href, root.location.href);
    return null;
  }

  // =========================================================================
  // 1. 独立自由练习页（mid01-bex.html 交易实验台 / mid01-bhq.html 总部四线练习）
  // =========================================================================
  if (pageRole === 'student-practice') {
    const mountPracticeBar = () => {
      if (document.getElementById('fim-broker-practice-nav')) return;
      const bar = document.createElement('div');
      bar.id = 'fim-broker-practice-nav';
      bar.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:95;display:inline-flex;gap:8px;align-items:center;padding:6px 10px;border-radius:999px;background:rgba(22,52,47,.92);border:1px solid rgba(245,214,152,.45);box-shadow:0 10px 24px rgba(0,0,0,.24);font:600 13px/1.3 "PingFang SC","Microsoft YaHei",sans-serif';
      bar.innerHTML = `<span style="color:#d6e7e2;padding-left:4px">自由练习（不改动期中正式答卷）</span>`
        + `<a href="${esc(keyed(`${unit}-broker.html?view=tasks`))}" style="padding:5px 11px;border-radius:999px;background:rgba(255,255,255,.12);color:#fff;text-decoration:none">实训任务</a>`
        + `<a href="${esc(keyed(`${unit}-broker.html`))}" style="padding:5px 12px;border-radius:999px;background:#f5d698;color:#231b10;font-weight:700;text-decoration:none">正式任期 →</a>`
        + `<a href="${esc(keyed(`${unit}.html`))}" style="padding:5px 11px;border-radius:999px;border:1px solid rgba(255,255,255,.32);color:#fff;text-decoration:none">← 期中页</a>`;
      document.body.appendChild(bar);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountPracticeBar, { once: true });
    else mountPracticeBar();
    return;
  }

  // =========================================================================
  // 2. 24 页互动课件（学生 mid01-bstart.html & 教师投屏 broker-lesson.html）
  // =========================================================================
  if (pageRole === 'student-slides' || pageRole === 'teacher-slides') {
    const taskParam = params.get('task') || '';
    const modeParam = params.get('mode') || 'guided';
    if (pageRole === 'student-slides') {
      const me = studentIdentity();
      const gameTarget = `${unit}-broker.html${taskParam ? `?task=${encodeURIComponent(taskParam)}` : ''}`;
      root.CCSite = {
        slot: `slides-${me.sid || 'guest'}`,
        title: '掌舵营业部',
        student: me.name || '同学',
        demo: false,
        task: { mode: modeParam },
        home: keyed(`${unit}.html`),
        entry: keyed(gameTarget),
        topEntry: keyed(gameTarget),
        exchangeUrl: keyed(`${unit}-bex.html`),
        hqUrl: `${unit}-bhq.html`,
      };
    } else {
      root.CCSite = {
        projector: true,
        slot: 'teacher-projector',
        title: '掌舵营业部',
        demo: false,
        task: { mode: modeParam },
        home: 'broker-grades.html',
        entry: `/fin-markets/cases/${unit}-broker.html`,
        topEntry: 'midterm.html',
        exchangeUrl: `/fin-markets/cases/${unit}-bex.html`,
        hqUrl: `/fin-markets/cases/${unit}-bhq.html`,
      };
    }
    runDeferredApp();
    return;
  }

  // =========================================================================
  // 3. 学生游戏主页与实训任务大厅（mid01-broker.html）
  // =========================================================================
  if (pageRole === 'student-game') {
    const MODE_LABELS = {
      guided: '营业部四岗轮岗带教＋经营',
      classic: '营业部经理经营',
      assess: '营业部独立考核',
      ipo: '证券总部 · 股票投行（IPO）',
      bond: '证券总部 · 债券承销',
      prop: '证券总部 · 自营投资与风控',
      am: '证券总部 · 集合资管产品',
      hqAll: '证券总部 · 四条线综合实训',
    };

    const fetchStudentCtx = async (me, taskId) => {
      if (PREVIEW) return makeLocalBrokerStore(sessionStorage, previewRoom, true).studentContext(me, taskId);
      if (config.provider === 'mock') return makeLocalBrokerStore(localStorage, me.room, false).studentContext(me, taskId);
      return one(await backend.rpc('fc_student_context', { p_classroom: me.room, p_task: taskId || 'base' }));
    };

    const renderTasksHub = (me, ctx) => {
      const paint = () => {
        const box = document.getElementById('screen');
        if (!box) return;
        const tasks = Array.isArray(ctx.tasks) && ctx.tasks.length ? ctx.tasks : [ctx.task];
        const taskCards = tasks.map((t) => {
          const isBase = t.id === 'base';
          const modeText = MODE_LABELS[t.mode] || t.mode || '综合实训';
          const spanText = ['ipo', 'bond', 'prop', 'am', 'hqAll'].includes(t.mode) ? '总部工单实训' : `${Number(t.months) || 12} 个月任期`;
          const diffText = t.difficulty === 'stress' ? '压力情境' : '标准情境';
          const badge = t.mySigned
            ? `<span style="padding:3px 10px;border-radius:999px;background:#e4f4ec;color:#176347;font-size:12px;font-weight:700">✓ 已交卷${t.myScore != null ? ` · ${esc(String(t.myScore))} 分` : ''}</span>`
            : `<span style="padding:3px 10px;border-radius:999px;background:${t.myStage && t.myStage !== '未开始' ? '#fff3d9;color:#8c5a12' : '#eef1ef;color:#5a6a66'};font-size:12px;font-weight:700">${esc(t.myStage || '未开始')}</span>`;
          const href = keyed(`${unit}-broker.html${isBase ? '' : `?task=${encodeURIComponent(t.id)}`}`);
          return `<article style="background:#fff;border:1.5px solid ${isBase ? '#2a6f64' : '#ded6c7'};border-radius:16px;padding:20px 22px;display:flex;flex-direction:column;gap:10px;box-shadow:0 8px 22px rgba(24,52,46,.05)">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <span style="font-size:12px;font-weight:700;color:${isBase ? '#1d5b53' : '#7b6334'}">${isBase ? '★ 期中正式考核任务（计入最高分）' : '课堂专项／拓展任务'}</span>
              ${badge}
            </div>
            <h3 style="margin:0;font-size:19px;color:#182b28">${esc(t.title || DEFAULT_TASK_TITLE)}</h3>
            <p style="margin:0;font-size:13.5px;color:#566663">${esc(modeText)} · ${esc(spanText)} · ${esc(diffText)} · 场景码 <code>${esc(t.seed || 'CLASS-01')}</code></p>
            <div style="margin-top:auto;padding-top:6px;display:flex;gap:10px;flex-wrap:wrap">
              <a href="${esc(href)}" style="display:inline-flex;align-items:center;padding:8px 18px;border-radius:999px;background:${isBase ? '#1d5b53' : '#8c5f2b'};color:#fff;font-weight:700;font-size:13.5px;text-decoration:none">${t.mySigned ? '查看答卷 →' : (t.myStage && t.myStage !== '未开始' ? '继续办理 →' : '进入任务 →')}</a>
              ${isBase ? `<a href="${esc(keyed(`${unit}-bstart.html`))}" style="display:inline-flex;align-items:center;padding:8px 15px;border-radius:999px;border:1px solid #cfc6b5;background:#faf7f1;color:#1c2e2b;font-weight:600;font-size:13.5px;text-decoration:none">24 页课件</a>` : ''}
            </div>
          </article>`;
        }).join('');

        box.innerHTML = `<div style="min-height:100vh;background:#f4efe6;color:#1b2e2b;font:15px/1.65 'PingFang SC','Microsoft YaHei',sans-serif;padding:28px 18px 48px">
          <div style="max-width:1040px;margin:0 auto">
            <header style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:22px">
              <div>
                <div style="font-size:12px;font-weight:700;letter-spacing:.08em;color:#8a6a2f">金融机构与市场 · 证券公司模拟经营</div>
                <h1 style="margin:4px 0 0;font-size:26px">掌舵营业部 · 实训任务与拓展练习</h1>
              </div>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <span style="padding:6px 12px;border-radius:999px;background:#e8e1d3;color:#3d3527;font-size:13px;font-weight:600">${esc(me.name || me.sid)}</span>
                <a href="${esc(keyed(`${unit}.html`))}" style="display:inline-flex;align-items:center;padding:8px 16px;border-radius:999px;border:1px solid #c6bdb0;background:#fff;color:#1b2e2b;font-weight:700;font-size:13.5px;text-decoration:none">← 回期中经营模拟主页</a>
              </div>
            </header>
            <section style="margin-bottom:26px">
              <h2 style="margin:0 0 12px;font-size:17px;color:#1d443e">一、课堂实训任务</h2>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px">${taskCards}</div>
            </section>
            <section>
              <h2 style="margin:0 0 12px;font-size:17px;color:#1d443e">二、课件与自由练习工具（不改动期中正式成绩）</h2>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px">
                <article style="background:#fff;border:1px solid #ded6c7;border-radius:16px;padding:18px 20px;display:flex;flex-direction:column;gap:8px">
                  <strong style="font-size:16.5px">24 页互动实训课件</strong>
                  <p style="margin:0;font-size:13.5px;color:#586764">系统梳理营业部四岗规范、适当性匹配、集合竞价撮合、两融担保计算与综合评分机制。</p>
                  <div style="margin-top:auto;padding-top:6px"><a href="${esc(keyed(`${unit}-bstart.html`))}" style="display:inline-flex;padding:7px 15px;border-radius:999px;border:1px solid #c8bfb0;background:#faf7f1;color:#1b2e2b;font-weight:600;font-size:13px;text-decoration:none">打开 24 页课件 →</a></div>
                </article>
                <article style="background:#fff;border:1px solid #ded6c7;border-radius:16px;padding:18px 20px;display:flex;flex-direction:column;gap:8px">
                  <strong style="font-size:16.5px">交易实验台</strong>
                  <p style="margin:0;font-size:13.5px;color:#586764">独立演练开盘集合竞价、连续竞价订单簿撮合、做市商双边报价与融券保证金风险测算。</p>
                  <div style="margin-top:auto;padding-top:6px"><a href="${esc(keyed(`${unit}-bex.html`))}" style="display:inline-flex;padding:7px 15px;border-radius:999px;border:1px solid #c8bfb0;background:#faf7f1;color:#1b2e2b;font-weight:600;font-size:13px;text-decoration:none">进入交易实验台 →</a></div>
                </article>
                <article style="background:#fff;border:1px solid #ded6c7;border-radius:16px;padding:18px 20px;display:flex;flex-direction:column;gap:8px">
                  <strong style="font-size:16.5px">证券公司总部四线自由练习</strong>
                  <p style="margin:0;font-size:13.5px;color:#586764">自由体验股票投行 IPO、债券承销配售、自营投资风控与集合资管四条总部业务线工单。</p>
                  <div style="margin-top:auto;padding-top:6px"><a href="${esc(keyed(`${unit}-bhq.html`))}" style="display:inline-flex;padding:7px 15px;border-radius:999px;border:1px solid #c8bfb0;background:#faf7f1;color:#1b2e2b;font-weight:600;font-size:13px;text-decoration:none">打开总部自由练习 →</a></div>
                </article>
              </div>
            </section>
          </div>
        </div>`;
        if (root.FimKey) root.FimKey.wire(box);
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint, { once: true });
      else paint();
    };

    (async function bootStudentBroker() {
      await whenDomReady();
      const rt = root.__FIM_BROKER_RUNTIME__;
      if (!rt) {
        paintErrorScreen('正在载入实训引擎', '课程模拟引擎未能完成初始化，请刷新本页重试。', root.location.href, '刷新重试');
        return;
      }
      const me = studentIdentity();
      if (!me.joined || !me.room) {
        paintErrorScreen('请先登录期中课堂', '请回到课程网站首页，用姓名、学号和个人密码登录，从“我的课堂 → 期中经营模拟”进入。', '/', '前往课程网站首页 →');
        return;
      }
      const wantedTask = params.get('task') || 'base';
      let ctx;
      try {
        ctx = await fetchStudentCtx(me, wantedTask);
      } catch (err) {
        const msg = String((err && err.message) || err || '');
        if (/fc_student_context|does not exist|PGRST202|42883/.test(msg)) {
          paintErrorScreen('后台尚未执行《掌舵营业部》数据库脚本', '请先在云开发 PostgreSQL 编辑器执行最新增量 SQL 脚本后刷新本页。', keyed(`${unit}.html`), '回期中页');
          return;
        }
        paintErrorScreen('暂时无法连接课堂后台', '请检查网络连接后刷新页面重试。', root.location.href, '刷新重试');
        return;
      }

      if (!ctx || ctx.status !== 'ok') {
        if (ctx && ctx.status === 'closed') {
          paintErrorScreen('期中经营模拟已截止', '本课堂已停止提交或已过截止时间，不能再开启新的模拟项目。', keyed(`${unit}.html`), '回期中页 →');
          return;
        }
        paintErrorScreen('请先登录期中课堂', '这台设备尚未完成课堂身份核验，请回到课程网站首页重新登录进入。', '/', '前往课程网站首页 →');
        return;
      }

      if (params.get('view') === 'tasks') {
        renderTasksHub(me, ctx);
        return;
      }

      const task = ctx.task;
      const taskId = task.id || 'base';
      const priorAlias = ctx.prior && ctx.prior.progress && ctx.prior.progress.cfg && ctx.prior.progress.cfg.alias;
      const safeAlias = priorAlias || rt.config({ alias: ctx.name || me.name || me.sid || '学员' }).alias;
      const restartsLeft = Number(ctx.restartsLeft) || 0;
      const baseCanRestart = taskId === 'base' && restartsLeft > 0 && !(ctx.prior && ctx.prior.receipt);
      const restartEnabled = taskId === 'base' ? baseCanRestart : (task.restartPolicy !== 'locked');
      const effectivePolicy = taskId === 'base' ? (baseCanRestart ? 'practice' : 'locked') : (task.restartPolicy || 'locked');

      const enrollment = {
        schoolId: 'fim',
        userId: me.sid,
        slot: ctx.slot,
        alias: safeAlias,
        open: Boolean(ctx.open),
        restartEnabled,
        task: { ...task, restartPolicy: effectivePolicy },
      };

      let page;
      try {
        page = rt.pageFor({
          session: { role: 'student', schoolId: 'fim', userId: me.sid },
          taskId,
          enrollment,
          prior: ctx.prior,
          lesson: false,
        });
      } catch (err) {
        paintErrorScreen('任务记录校验提示', String((err && err.message) || err || '无法打开该任务记录'), keyed(`${unit}.html`), '回期中页');
        return;
      }

      const routeQuery = `?task=${encodeURIComponent(taskId)}&slot=${encodeURIComponent(ctx.slot)}`;
      page.home = keyed(taskId === 'base' ? `${unit}.html` : `${unit}-broker.html?view=tasks`);
      page.syncUrl = `${API_PREFIX}/sync${routeQuery}`;
      page.submitUrl = `${API_PREFIX}/submit${routeQuery}`;
      if (restartEnabled) {
        page.restartUrl = `${API_PREFIX}/restart${routeQuery}`;
        page.restartPolicy = ctx.open ? effectivePolicy : 'locked';
      } else if (taskId === 'base') {
        page.restartReason = '正式期中任期默认 1 次机会；确需重开请联系老师在工作台批准。';
      }

      let livePrior = ctx.prior ? structuredClone(ctx.prior) : null;
      const expectedCfg = rt.config({ ...task, alias: safeAlias });

      root.fetch = function (input, init) {
        try {
          const u = resolveFetchUrl(input);
          if (u && u.origin === root.location.origin && u.pathname.startsWith(API_PREFIX + '/')) {
            return (async () => {
              const action = u.pathname.slice(API_PREFIX.length);
              const reqTask = u.searchParams.get('task') || taskId;
              const reqSlot = u.searchParams.get('slot') || ctx.slot;
              let body = {};
              try {
                body = init && typeof init.body === 'string' ? JSON.parse(init.body) : (init && init.body) || {};
              } catch (e) {
                return jsonResponse(400, { ok: false, message: '请求格式无效。' });
              }

              if (action === '/sync' || action === '/submit') {
                const isFinal = action === '/submit';
                let graded;
                try {
                  graded = rt.grade({
                    expected: expectedCfg,
                    prior: livePrior,
                    snapshot: body.progress,
                    final: isFinal,
                    receivedAt: new Date().toISOString(),
                  });
                } catch (err) {
                  return jsonResponse((err && err.status) || 422, { ok: false, message: (err && err.message) || '经营记录核验未通过。' });
                }
                const summary = rt.metricRow(graded);
                let saved;
                if (PREVIEW) {
                  saved = makeLocalBrokerStore(sessionStorage, previewRoom, true).studentPut(me, {
                    taskId: reqTask, slot: reqSlot, final: isFinal,
                    progress: graded.progress, summary, receipt: graded.receipt,
                  });
                } else if (config.provider === 'mock') {
                  saved = makeLocalBrokerStore(localStorage, me.room, false).studentPut(me, {
                    taskId: reqTask, slot: reqSlot, final: isFinal,
                    progress: graded.progress, summary, receipt: graded.receipt,
                  });
                } else {
                  saved = one(await backend.rpc('fc_student_put', {
                    p_classroom: me.room,
                    p_task: reqTask,
                    p_slot: reqSlot,
                    p_final: isFinal,
                    p_progress: graded.progress,
                    p_summary: summary,
                    p_receipt: graded.receipt,
                  }));
                }
                if (!saved || !saved.ok) {
                  return jsonResponse((saved && saved.status) || 409, { ok: false, message: (saved && saved.message) || '未能保存到课堂后台。' });
                }
                livePrior = {
                  progress: structuredClone(graded.progress),
                  receipt: saved.receipt || graded.receipt || null,
                  comment: (livePrior && livePrior.comment) || '',
                  reviewedAt: (livePrior && livePrior.reviewedAt) || null,
                  startedAt: (livePrior && livePrior.startedAt) || graded.startedAt,
                  updatedAt: saved.updatedAt || graded.updatedAt,
                  revision: saved.revision || graded.revision,
                };
                if (isFinal) {
                  const chip = document.getElementById('fim-broker-restart-btn');
                  if (chip) chip.remove();
                }
                return jsonResponse(200, {
                  ok: true,
                  revision: saved.revision,
                  updatedAt: saved.updatedAt,
                  seconds: saved.seconds,
                  signed: Boolean(saved.signed),
                  receipt: saved.receipt,
                  score: saved.score,
                });
              }

              if (action === '/restart') {
                let snap = body.progress || (livePrior && livePrior.progress) || null;
                let sum = null;
                if (snap) {
                  try {
                    const g = rt.grade({ expected: expectedCfg, prior: livePrior, snapshot: snap, final: Boolean(livePrior && livePrior.receipt) });
                    snap = g.progress;
                    sum = rt.metricRow(g);
                  } catch (e) { /* 保留最后通过核验的记录 */ }
                }
                let res;
                if (PREVIEW) {
                  res = makeLocalBrokerStore(sessionStorage, previewRoom, true).studentRestart(me, { taskId: reqTask, slot: reqSlot, progress: snap, summary: sum });
                } else if (config.provider === 'mock') {
                  res = makeLocalBrokerStore(localStorage, me.room, false).studentRestart(me, { taskId: reqTask, slot: reqSlot, progress: snap, summary: sum });
                } else {
                  res = one(await backend.rpc('fc_student_restart', {
                    p_classroom: me.room, p_task: reqTask, p_slot: reqSlot, p_progress: snap, p_summary: sum,
                  }));
                }
                if (!res || !res.ok) {
                  return jsonResponse((res && res.status) || 403, { ok: false, message: (res && res.message) || '当前任务未开放重开。' });
                }
                const nextUrl = `${unit}-broker.html?${reqTask !== 'base' ? `task=${encodeURIComponent(reqTask)}&` : ''}slot=${encodeURIComponent(res.slot)}`;
                return jsonResponse(200, { ok: true, attempt: res.attempt, entry: keyed(nextUrl) });
              }

              return jsonResponse(404, { ok: false, message: '未知的课堂接口。' });
            })();
          }
        } catch (e) { /* 非同源标准 URL 交回原生 fetch */ }
        return nativeFetch(input, init);
      };

      root.CCSite = page;
      runDeferredApp();

      // 若老师在期中总表批准了重开，显示显眼的右下角快捷重开胶囊（也可在游戏“设置”内重开）
      if (baseCanRestart && !PREVIEW) {
        const mountRestartPill = () => {
          if (document.getElementById('fim-broker-restart-btn')) return;
          const btn = document.createElement('button');
          btn.id = 'fim-broker-restart-btn';
          btn.type = 'button';
          btn.textContent = `重开任期（老师已批 ${restartsLeft} 次）`;
          btn.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:85;padding:8px 14px;border:1px solid #dfa74f;border-radius:999px;background:#183c37;color:#fff1d4;font:600 13px/1.3 "PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 8px 22px rgba(0,0,0,.25);cursor:pointer';
          btn.addEventListener('click', async () => {
            const ui = root.ClassLive;
            const ok = ui && ui.confirm
              ? await ui.confirm({
                eyebrow: `期中经营模拟 · 老师已批准重开（剩 ${restartsLeft} 次）`,
                title: '归档当前未交卷进度，从第 1 个月重新开始？',
                tone: 'warn',
                icon: 'reset',
                items: [{ kind: 'warn', head: '当前任期将归档并开启新局', body: '确认后消耗 1 次老师批准的重开机会，正式任期将从首月四岗轮岗重新开始。' }],
                cancelText: '继续当前进度',
                okText: '确认重新开局',
                okIcon: 'reset',
              })
              : root.confirm(`使用 1 次老师批准的重开机会（剩余 ${restartsLeft} 次），从头重新开局？`);
            if (!ok) return;
            btn.disabled = true;
            try {
              const r = await root.fetch(page.restartUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CC-Class': '2' },
                body: JSON.stringify({ progress: livePrior ? livePrior.progress : null }),
              });
              const d = await r.json();
              if (r.ok && d && d.ok && d.entry) {
                root.location.assign(d.entry);
                return;
              }
            } catch (e) { /* 忽略 */ }
            btn.disabled = false;
          });
          document.body.appendChild(btn);
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountRestartPill, { once: true });
        else mountRestartPill();
      }
    })();
    return;
  }

  // =========================================================================
  // 4. 教师《掌舵营业部》专属实训工作台与匿名复盘（teacher/fin-markets/broker-grades.html）
  // =========================================================================
  if (pageRole === 'teacher-grades') {
    const sanitizeTeacherPayload = (rt, data) => {
      if (!data || !Array.isArray(data.rows)) return data;
      const cleanRows = data.rows.map((r) => {
        if (!r || !r.entry || !r.entry.progress) return r;
        try {
          const verified = rt.Run.load(r.entry.progress);
          const st = verified.stats();
          const nextEntry = { ...r.entry, progress: verified.save() };
          if (r.entry.receipt && typeof r.entry.receipt === 'object') {
            nextEntry.receipt = { ...r.entry.receipt, score: st.score };
          }
          return { ...r, entry: nextEntry };
        } catch (e) {
          return { ...r, entry: null };
        }
      });
      return { ...data, rows: cleanRows };
    };

    const loadTeacherTaskData = async (roomId, taskId) => {
      if (config.provider === 'mock') {
        return makeLocalBrokerStore(localStorage, roomId, false).teacherData(taskId);
      }
      return one(await backend.rpc('fc_teacher_data', { p_classroom: roomId, p_task: taskId || 'base' }));
    };

    const mountTeacherClassPicker = () => {
      const host = document.getElementById('fim-broker-nav');
      if (!host || host.querySelector('#fim-broker-class-pick')) return;
      if ((teacherState.classes || []).length > 1) {
        const sel = document.createElement('select');
        sel.id = 'fim-broker-class-pick';
        sel.setAttribute('aria-label', '切换班级');
        sel.style.cssText = 'height:34px;padding:0 10px;border:1px solid #c9d2cd;border-radius:999px;background:#fff;color:#183c37;font:600 13px/1 inherit';
        sel.innerHTML = teacherState.classes.map((c) => (
          `<option value="${esc(c.id)}"${teacherState.klass && String(c.id) === String(teacherState.klass.id) ? ' selected' : ''}>${esc(c.name)}</option>`
        )).join('');
        sel.addEventListener('change', () => {
          try { localStorage.setItem(`teacher:class:${config.course}`, sel.value); } catch (e) { /* 忽略 */ }
          root.location.href = `broker-grades.html?class=${encodeURIComponent(sel.value)}`;
        });
        host.prepend(sel);
      } else if (teacherState.klass && !host.querySelector('[data-fim-class-tag]')) {
        const badge = document.createElement('span');
        badge.dataset.fimClassTag = '1';
        badge.style.cssText = 'padding:5px 11px;border-radius:999px;background:rgba(24,60,55,.08);color:#183c37;font-size:12.5px;font-weight:700';
        badge.textContent = teacherState.klass.name;
        host.prepend(badge);
      }
    };

    (async function bootTeacherBroker() {
      await whenDomReady();
      const rt = root.__FIM_BROKER_RUNTIME__;
      if (!rt) {
        paintErrorScreen('正在载入工作台引擎', '实训复算引擎未能初始化，请刷新重试。', root.location.href, '刷新页面');
        return;
      }
      const ts = await ensureTeacherClassroom();
      if (ts.error || !ts.room) {
        paintErrorScreen('请先登录并发布期中经营模拟课堂', ts.error || '请先前往教师工作台登录并发布期中经营模拟课堂。', '/teacher/', '前往教师工作台 →');
        return;
      }
      const roomId = Number(ts.room.id);
      const wantedTask = params.get('task') || 'base';
      let initData;
      try {
        initData = sanitizeTeacherPayload(rt, await loadTeacherTaskData(roomId, wantedTask));
      } catch (err) {
        const msg = String((err && err.message) || err || '');
        if (/fc_teacher_data|does not exist|PGRST202|42883/.test(msg)) {
          paintErrorScreen('后台尚未执行《掌舵营业部》数据库脚本', '请先在云开发 PostgreSQL SQL 编辑器执行 tools/cloudbase-pg-20261224-金融机构与市场掌舵营业部.sql，再刷新本页。', '/teacher/', '返回教师工作台');
          return;
        }
        paintErrorScreen('读取课堂记录失败', msg || '请确认已在教师工作台登录且网络连接正常。', root.location.href, '刷新重试');
        return;
      }

      if (!initData || !initData.ok) {
        paintErrorScreen('未找到该课堂数据', (initData && initData.message) || '请返回教师工作台核对期中课堂状态。', '/teacher/', '返回教师工作台');
        return;
      }

      root.fetch = function (input, init) {
        try {
          const u = resolveFetchUrl(input);
          if (u && u.origin === root.location.origin) {
            if (u.pathname === `${API_PREFIX}/teacher` || u.pathname === '/api/teacher') {
              return (async () => {
                const tid = u.searchParams.get('task') || wantedTask;
                const d = sanitizeTeacherPayload(rt, await loadTeacherTaskData(roomId, tid));
                return jsonResponse(d && d.ok ? 200 : ((d && d.status) || 500), d);
              })();
            }
            if (u.pathname === '/api/attempt') {
              return (async () => {
                const tid = u.searchParams.get('task') || 'base';
                const sid = u.searchParams.get('id') || '';
                const att = Number(u.searchParams.get('attempt')) || 1;
                const res = config.provider === 'mock'
                  ? makeLocalBrokerStore(localStorage, roomId, false).teacherAttempt(tid, sid, att)
                  : one(await backend.rpc('fc_teacher_attempt', { p_classroom: roomId, p_task: tid, p_sid: sid, p_attempt: att }));
                return jsonResponse(res && res.ok ? 200 : ((res && res.status) || 404), res);
              })();
            }
            if (u.pathname === '/api/create') {
              return (async () => {
                const body = init && typeof init.body === 'string' ? JSON.parse(init.body) : {};
                const normCfg = rt.config({
                  mode: body.mode || 'guided',
                  months: body.months || 1,
                  difficulty: body.difficulty || 'standard',
                  seed: body.seed || 'CLASS-01',
                  coaching: body.coaching,
                });
                const cleanCfg = {
                  mode: normCfg.mode,
                  months: normCfg.months,
                  difficulty: normCfg.difficulty,
                  seed: normCfg.seed,
                  ...(normCfg.coaching ? { coaching: normCfg.coaching } : {}),
                };
                const policy = ['locked', 'practice', 'allow'].includes(body.restartPolicy) ? body.restartPolicy : 'practice';
                const res = config.provider === 'mock'
                  ? makeLocalBrokerStore(localStorage, roomId, false).teacherCreate(body.title, cleanCfg, policy)
                  : one(await backend.rpc('fc_teacher_create', {
                    p_classroom: roomId, p_task_id: '', p_title: String(body.title || ''), p_config: cleanCfg, p_policy: policy,
                  }));
                return jsonResponse(res && res.ok ? 200 : ((res && res.status) || 422), res);
              })();
            }
            if (u.pathname === '/api/comment') {
              return (async () => {
                const tid = u.searchParams.get('task') || 'base';
                const sid = u.searchParams.get('id') || '';
                const body = init && typeof init.body === 'string' ? JSON.parse(init.body) : {};
                const exp = Object.prototype.hasOwnProperty.call(body, 'expectedComment') ? body.expectedComment : null;
                const res = config.provider === 'mock'
                  ? makeLocalBrokerStore(localStorage, roomId, false).teacherComment(tid, sid, body.comment, exp)
                  : one(await backend.rpc('fc_teacher_comment', {
                    p_classroom: roomId, p_task: tid, p_sid: sid, p_comment: String(body.comment || ''), p_expected: exp,
                  }));
                return jsonResponse(res && res.ok ? 200 : ((res && res.status) || 409), res);
              })();
            }
          }
        } catch (e) { /* 非同源标准 URL 交回原生 fetch */ }
        return nativeFetch(input, init);
      };

      root.CCSite = {
        live: true,
        demo: false,
        hosted: false,
        task: initData.task,
        tasks: initData.tasks,
        teacherUrl: `${API_PREFIX}/teacher`,
      };
      runDeferredApp();

      const observeNav = () => {
        const screen = document.getElementById('screen');
        if (!screen) return;
        mountTeacherClassPicker();
        if (typeof MutationObserver !== 'undefined') {
          new MutationObserver(() => mountTeacherClassPicker()).observe(screen, { childList: true, subtree: true });
        }
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observeNav, { once: true });
      else observeNav();
    })();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
