/* 《金融机构与市场》期中经营模拟 ·《行长的一年》2.7 线上网站接入桥接层（2026-12-23，阶段 424）。
 * 职责：
 *   1. 不含任何题库、标准答案或教师复盘讲稿（那些只内嵌在 StatiCrypt 加密页面内的 window.__FIM_BANK_RUNTIME__ 中）；
 *   2. 拦截 /api/bank/v1/* 请求（及实名 CSV 下载链接），将网站已登录的师生会话与选课名单接入 2.7 服务端逻辑：
 *        · 正式环境（provider === 'cloudbase'）：调用 PostgreSQL 安全函数 fb_context / fb_student_* / fb_teacher_*，
 *          并与期中总表 fg_saves / fg_log 实时双向同步；
 *        · 本机测试（provider === 'mock'）或教师“学生版测试页”（?preview=课堂号）：在浏览器存储中模拟完全一致的槽位与同步规则；
 *   3. 教师端读取答卷时，强制由 __FIM_BANK_RUNTIME__ 按初始种子与动作日志（actionLog）权威重放复算，杜绝客户端篡改分数；
 *   4. 在 24 页学生课件（mid01-start.html）、游戏页（mid01-bank.html）、24 页教师投屏课件（bank-lesson.html）和 2.7 实训工作台（bank-grades.html）
 *      补齐返回导航、班级切换器、章节钥匙传递（FimKey）与在线时长上报（ck_ping）。
 */
(function (root) {
  'use strict';

  // ---------- 纯 JS 同步 SHA-256 与字节安全比较（供加密页内嵌的 __FIM_BANK_RUNTIME__ 及本机模拟层共用） ----------
  const K256 = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const enc = new TextEncoder();
  function sha256Hex(input) {
    const bytes = typeof input === 'string' ? enc.encode(input) : Uint8Array.from(input);
    const bitLen = bytes.length * 8;
    const totalLen = (((bytes.length + 9 + 63) >> 6) << 6);
    const buf = new Uint8Array(totalLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(totalLen - 4, bitLen >>> 0, false);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    for (let off = 0; off < totalLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15], y = w[i - 2];
        const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map((n) => n.toString(16).padStart(8, '0')).join('');
  }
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
  if (root.crypto && typeof root.crypto.randomUUID !== 'function') {
    try { root.crypto.randomUUID = randomUUID; } catch (e) { /* 忽略只读对象 */ }
  }
  function timingSafeEqual(a, b) {
    if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  }
  const createHash = (alg) => {
    if (alg !== 'sha256') throw new Error('Unsupported hash ' + alg);
    let parts = '';
    return {
      update(chunk) { parts += String(chunk); return this; },
      digest(fmt) { if (fmt !== 'hex') throw new Error('Unsupported encoding'); return sha256Hex(parts); },
    };
  };
  const BufferShim = {
    from: (s) => enc.encode(String(s)),
    byteLength: (s) => enc.encode(String(s)).length,
  };
  const digest = (v) => sha256Hex(JSON.stringify(v));
  root.FimBankCrypto = Object.freeze({ sha256Hex, randomUUID, timingSafeEqual, createHash, BufferShim, digest });

  if (typeof module === 'object' && module.exports) {
    module.exports = { sha256Hex, randomUUID, timingSafeEqual, createHash, BufferShim, digest };
    return;
  }

  const config = root.CLASS_LIVE_CONFIG;
  if (!config || config.provider === 'off' || !root.ClassLive) return;
  const pageRole = config.bankPage || '';
  const unit = config.unit || (config.midterm && config.midterm.unit) || 'mid01';
  const MID = config.midterm || {};
  const DEFAULT_CONFIG = {
    mode: MID.bankMode || 'guided',
    months: Number(MID.months) || 12,
    difficulty: MID.difficulty || 'standard',
    seed: MID.seed || 'CLASS-01',
    allowRetake: false,
    rule: 'latest',
    pass: 60,
  };
  const DEFAULT_TITLE = '期中经营模拟 · 全年四岗带教与支行经营';
  const DEFAULT_BRIEF = '先阅读 24 页实训课件，进入支行后首月依次完成大堂、柜台、理财、信贷四岗轮岗（14 步实操）并核对交接单接任行长，随后完成第 1—12 个月支行经营与知识复盘题（综合总评＝岗位实操 60%＋支行经营 40%，受职业操守上限约束）。结算满 12 个月后请点击“交卷前核对 → 确认提交最终成绩”，看到“成绩已入册”即为完成期中递交。';

  const params = new URLSearchParams(root.location.search);
  const previewRoom = Number(params.get('preview')) || 0;
  const PREVIEW = previewRoom > 0;
  const sidKey = (s) => String(s || '').replace(/\s+/g, '').toUpperCase();
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const loadJSON = (storage, key, fallback) => { try { const v = JSON.parse(storage.getItem(key) || 'null'); return v == null ? fallback : v; } catch (e) { return fallback; } };
  const saveJSON = (storage, key, value) => { try { storage.setItem(key, JSON.stringify(value)); } catch (e) { /* 忽略 */ } };
  const keyed = (url) => (root.FimKey ? root.FimKey.href(url) : url);

  let backend = null;
  try { backend = root.ClassLive.create(config); } catch (e) { backend = null; }

  // 会话级 CSRF 令牌（32 位以上，供 2.7 service.cjs 校验同页写操作）
  const CSRF_KEY = `fim-bank-csrf:${config.course}:${pageRole || 'student'}`;
  let csrfToken = '';
  try {
    csrfToken = sessionStorage.getItem(CSRF_KEY) || '';
    if (csrfToken.length < 32) {
      csrfToken = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '');
      sessionStorage.setItem(CSRF_KEY, csrfToken);
    }
  } catch (e) {
    csrfToken = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '');
  }

  // 学生页退出回调：安全同步进度后回到期中二选一大厅 mid01.html
  if (pageRole === 'student-game') {
    const exitFn = async function () {
      root.location.href = keyed(`${unit}.html`);
    };
    exitFn.label = '← 回期中页';
    exitFn.localSave = true;
    root.BankCourseExit = exitFn;
  }

  // ---------- 学生身份与在线时长上报（ck_ping） ----------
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

  if ((pageRole === 'student-game' || pageRole === 'student-slides') && backend && !PREVIEW) {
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

  // ---------- 教师端权威重放校验（杜绝任何伪造的客户端状态与分数） ----------
  function verifyRecordWithRuntime(rt, row) {
    if (!rt || !row || row.kind === 'tasks' || row.kind === 'activity' || !row.course) return row;
    if (!Array.isArray(row.actionLog)) return row;
    try {
      let cur = { game: rt.fresh(row.course), answers: {} };
      const log = row.actionLog;
      for (let i = 0; i < log.length; i += 32) {
        cur = rt.replay(cur, log.slice(i, i + 32));
      }
      const next = { ...row, game: cur.game, answers: cur.answers };
      if (row.final && typeof row.final === 'object') {
        const authFinal = rt.result({ ...next, game: cur.game }, row.final.submittedAt || row.updatedAt || new Date().toISOString());
        const collected = Boolean(row.final.collected);
        let mark = null;
        let total = authFinal.total;
        if (row.final.mark && typeof row.final.mark === 'object' && typeof row.final.mark.feedback === 'string') {
          const reviewed = Number(row.final.total);
          const hadAdjust = Number.isFinite(reviewed) && Number.isFinite(Number(row.final.mark.original))
            && Math.abs(reviewed - Number(row.final.mark.original)) > 1e-6;
          total = hadAdjust ? Math.max(0, Math.min(authFinal.cap, Math.round(reviewed * 100) / 100)) : authFinal.total;
          mark = { original: authFinal.total, feedback: row.final.mark.feedback, reviewedAt: row.final.mark.reviewedAt || null };
        }
        next.final = { ...authFinal, total, ...(collected ? { collected: true } : {}), ...(mark ? { mark } : {}) };
      }
      return next;
    } catch (e) {
      return row;
    }
  }

  // ---------- 本机模拟存储（provider === 'mock' 与 ?preview= 学生测试页共用，规则与 PostgreSQL fb_* 完全一致） ----------
  function makeLocalBankBackend(storage, room, role, previewMode) {
    const FG_KEY = 'fim-mock:fg';
    const FB_KEY = `${previewMode ? 'fim-preview:fb27:' : 'fim-mock:fb27:'}${room}`;
    const readFg = () => loadJSON(storage, FG_KEY, { saves: {}, rooms: {}, log: [] });
    const writeFg = (db) => saveJSON(storage, FG_KEY, db);
    const readFb = () => loadJSON(storage, FB_KEY, {});
    const writeFb = (db) => saveJSON(storage, FB_KEY, db);

    const rooms = previewMode ? [] : loadJSON(localStorage, 'classlive-mock:classrooms', []);
    const classes = previewMode ? [] : loadJSON(localStorage, 'classlive-mock:classes', []);
    const roomRow = rooms.find((r) => String(r.id) === String(room)) || (previewMode ? { id: room, class_id: 1, is_current: true, submissions_open: true, deadline: null } : null);
    const classRow = roomRow ? classes.find((c) => String(c.id) === String(roomRow.class_id)) : null;
    const courseId = previewMode ? '教师测试班' : (classRow && classRow.name ? String(classRow.name).trim() : '金融机构与市场');
    const assignmentId = `mid01-${room}`;
    const isOpen = previewMode ? true : Boolean(roomRow && roomRow.is_current && roomRow.submissions_open);
    const deadline = previewMode ? null : (roomRow && roomRow.deadline) || null;
    const roomOpen = !isOpen ? 'closed' : (deadline && Date.now() > Date.parse(deadline) ? 'deadline' : 'ok');

    // 确保任务目录存在并同步课堂截止时间
    const catSlot = digest(['bank-tasks-v1', courseId, assignmentId]);
    const catGroup = digest(['task-index', courseId, assignmentId]);
    const baseCohort = digest([courseId, assignmentId]);
    const ensureCatalog = () => {
      const db = readFb();
      const due = deadline ? new Date(Date.parse(deadline)).toISOString() : null;
      if (!db[catSlot]) {
        db[catSlot] = {
          rev: 0, cohort: catGroup, kind: 'tasks', sid: null,
          state: {
            id: catSlot, group: catGroup, kind: 'tasks', revision: 0, items: [], events: [],
            base: { title: DEFAULT_TITLE, brief: DEFAULT_BRIEF, startsAt: null, dueAt: due, closed: !isOpen, revision: 0 },
          },
          summary: { kind: 'tasks' },
        };
        writeFb(db);
      } else {
        const st = db[catSlot].state;
        st.base = st.base || { title: DEFAULT_TITLE, brief: DEFAULT_BRIEF, startsAt: null, revision: 0 };
        let dirty = false;
        if (!st.base.title || st.base.title === assignmentId) {
          st.base.title = DEFAULT_TITLE;
          dirty = true;
        }
        if (st.base.dueAt !== due || Boolean(st.base.closed) !== !isOpen) {
          st.base.dueAt = due;
          st.base.closed = !isOpen;
          dirty = true;
        }
        if (dirty) writeFb(db);
      }
    };

    const getFgRow = (fg, rm, s, g) => {
      const kNew = `${rm}|${s}|${g}`;
      if (fg.saves[kNew]) return fg.saves[kNew];
      const kOld = `${rm}|${s}`;
      if (fg.saves[kOld] && fg.saves[kOld].game === g) {
        fg.saves[kNew] = fg.saves[kOld];
        delete fg.saves[kOld];
        return fg.saves[kNew];
      }
      return null;
    };

    const syncToFg = (sid, alias, rowState, rowSummary, actorKind) => {
      if (previewMode) return;
      const fg = readFg();
      let entry = getFgRow(fg, room, sid, 'bank');
      if (!entry) {
        entry = {
          classroom: Number(room), sid, name: alias || sid, game: 'bank',
          state: null, summary: {}, done: 0, ended: false, revision: 0,
          restarts: 0, restarts_allowed: 0, chosen_at: new Date().toISOString(),
          updated_at: null, submitted_at: null,
        };
        fg.saves[`${room}|${sid}|bank`] = entry;
      }
      const g = rowState.game || {};
      const done = Array.isArray(g.history) ? g.history.length : 0;
      const ended = Boolean(g.ended);
      const prev = Array.isArray(rowState.previous) ? rowState.previous : [];
      const counted = rowState.final || (prev.length ? prev[prev.length - 1] : null);
      const oldAtt = Number((entry.summary && entry.summary.attempt) || 1);
      const att = Number(rowState.attempt || 1);
      if (att > oldAtt && actorKind === 'student') {
        entry.restarts = Math.min(entry.restarts_allowed, entry.restarts + 1);
        fg.log.push({ classroom: Number(room), sid, at: new Date().toISOString(), kind: 'restart', done: 0, detail: '新任期' });
      }
      const score = counted ? Number(counted.total) : (rowSummary && rowSummary.measure && rowSummary.measure.current ? rowSummary.measure.current.score : null);
      const cap = counted && counted.cap != null ? Number(counted.cap) : 100;
      if (done > (entry.done || 0)) {
        fg.log.push({ classroom: Number(room), sid, game: 'bank', at: new Date().toISOString(), kind: 'month', done, score: Number(score) || 0 });
      }
      if (counted && counted.submittedAt && !entry.submitted_at) {
        fg.log.push({ classroom: Number(room), sid, game: 'bank', at: counted.submittedAt, kind: 'submit', done, score: Number(score) || 0, detail: actorKind === 'teacher' ? '教师代收' : '学生交卷' });
      } else if (actorKind === 'teacher' && counted && counted.mark && JSON.stringify(entry.summary && entry.summary.mark) !== JSON.stringify(counted.mark)) {
        fg.log.push({ classroom: Number(room), sid, game: 'bank', at: new Date().toISOString(), kind: 'review', done, score: Number(score) || 0, detail: '教师评阅' });
      }
      entry.done = done;
      entry.ended = ended;
      entry.submitted_at = counted ? counted.submittedAt : null;
      entry.updated_at = new Date().toISOString();
      entry.revision = (entry.revision || 0) + 1;
      entry.name = alias || entry.name;
      entry.summary = {
        version: '2.7',
        mode: (rowState.course && rowState.course.mode) || 'guided',
        months: Number(g.months) || 12,
        done, ended,
        difficulty: g.difficulty || 'standard',
        seed: g.seed || 'CLASS-01',
        attempt: att,
        score: score != null && Number.isFinite(Number(score)) ? Math.round(Number(score) * 100) / 100 : null,
        cap,
        skills: counted ? counted.skills : null,
        branch: counted ? counted.branch : null,
        parts: counted ? counted.components : null,
        collected: Boolean(counted && counted.collected),
        mark: (counted && counted.mark) || null,
        progress: (rowSummary && rowSummary.progress) || null,
        stationCount: Number(rowSummary && rowSummary.stationCount) || 0,
        appointed: Boolean(rowSummary && rowSummary.appointed),
        quizAnswered: Number(rowSummary && rowSummary.quizAnswered) || 0,
      };
      entry.state = {
        game: g,
        bank27: {
          runId: rowState.runId, revision: rowState.revision, attempt: att,
          course: rowState.course, answers: rowState.answers || {},
          actionLog: rowState.actionLog || [], final: rowState.final || null, counted,
        },
      };
      writeFg(fg);
    };

    if (role === 'teacher') {
      if (!roomRow) return { status: 'no_room' };
      ensureCatalog();
      const fg = readFg();
      const rosterArr = Array.isArray(classRow && classRow.roster) ? classRow.roster : [];
      const map = new Map();
      rosterArr.forEach((p) => {
        const id = sidKey(p.sid);
        if (!id) return;
        const hasBroker = Boolean(getFgRow(fg, room, id, 'broker'));
        const hasBank = Boolean(getFgRow(fg, room, id, 'bank'));
        if (hasBroker && !hasBank) return;
        map.set(id, { id, alias: String(p.name || id).trim() });
      });
      Object.values(fg.saves).forEach((sv) => {
        if (String(sv.classroom) === String(room) && sv.game === 'bank') {
          const id = sidKey(sv.sid);
          if (!map.has(id)) map.set(id, { id, alias: String(sv.name || id).trim() });
        }
      });
      return {
        status: 'ok',
        actor: {
          id: 'TEACHER', alias: '任课教师', role: 'teacher',
          courseId, assignmentId, csrfToken, classroom: true,
          roster: Array.from(map.values()).sort((a, b) => a.id.localeCompare(b.id)),
          config: DEFAULT_CONFIG,
        },
        makeStore(rt) {
          return {
            async get(key) {
              const rec = readFb()[key];
              if (!rec) return null;
              return structuredClone(verifyRecordWithRuntime(rt, rec.state));
            },
            async put(row, expected, gate) {
              const db = readFb();
              if (gate && (!db[gate.id] || db[gate.id].rev !== gate.revision)) return false;
              const cur = db[row.id];
              if ((cur ? cur.rev : null) !== expected) return false;
              const kind = row.kind === 'tasks' || row.kind === 'activity' ? row.kind : 'run';
              const summary = rt.indexRow(row);
              db[row.id] = { rev: row.revision, cohort: row.group, kind, sid: row.student || null, state: structuredClone(row), summary: structuredClone(summary) };
              writeFb(db);
              if (kind === 'tasks' && row.base && !previewMode) {
                const allRooms = loadJSON(localStorage, 'classlive-mock:classrooms', []);
                const target = allRooms.find((r) => String(r.id) === String(room));
                if (target) {
                  target.deadline = row.base.dueAt || null;
                  target.submissions_open = !row.base.closed;
                  saveJSON(localStorage, 'classlive-mock:classrooms', allRooms);
                }
              }
              if (kind === 'run' && row.group === baseCohort && row.student) {
                syncToFg(sidKey(row.student), row.alias, row, summary, 'teacher');
              }
              return true;
            },
            async list(group) {
              const db = readFb();
              return Object.values(db)
                .filter((r) => r.cohort === group)
                .map((r) => {
                  if (r.kind === 'run') {
                    const verified = verifyRecordWithRuntime(rt, r.state);
                    return structuredClone(rt.indexRow(verified));
                  }
                  return structuredClone(r.summary);
                });
            },
          };
        },
      };
    }

    const me = studentIdentity();
    if (!me.joined || !roomRow) return { status: 'login' };
    const fg = readFg();
    let fgRow = previewMode ? { game: 'bank', restarts: 0, restarts_allowed: 0 } : getFgRow(fg, room, me.sid, 'bank');
    if (!fgRow) {
      if (roomOpen !== 'ok') return { status: 'closed' };
      fgRow = {
        classroom: Number(room), sid: me.sid, name: me.name || me.sid, game: 'bank',
        state: null, summary: {}, done: 0, ended: false, revision: 0,
        restarts: 0, restarts_allowed: 0, chosen_at: new Date().toISOString(),
        updated_at: null, submitted_at: null,
      };
      fg.saves[`${room}|${me.sid}|bank`] = fgRow;
      fg.log.push({ classroom: Number(room), sid: me.sid, game: 'bank', at: new Date().toISOString(), kind: 'choose', done: 0, detail: 'bank' });
      writeFg(fg);
    }
    ensureCatalog();
    const restartsLeft = Math.max(0, Number(fgRow.restarts_allowed || 0) - Number(fgRow.restarts || 0));
    const baseSlot = digest([courseId, assignmentId, me.sid]);

    return {
      status: 'ok',
      restartsLeft,
      actor: {
        id: me.sid, alias: me.name || me.sid, role: 'student',
        courseId, assignmentId, csrfToken, classroom: true,
        config: { ...DEFAULT_CONFIG, allowRetake: restartsLeft > 0 },
      },
      makeStore(rt, getReqInfo) {
        return {
          async get(key) {
            const rec = readFb()[key];
            if (!rec) return null;
            if (rec.kind !== 'tasks' && rec.sid !== me.sid) throw new Error('不能读取他人记录');
            return structuredClone(rec.state);
          },
          async put(row, expected, gate) {
            const db = readFb();
            if (gate && (!db[gate.id] || db[gate.id].rev !== gate.revision)) return false;
            const cur = db[row.id];
            if ((cur ? cur.rev : null) !== expected) return false;
            const kind = row.kind === 'tasks' || row.kind === 'activity' ? row.kind : 'run';
            if (kind === 'tasks') return false;
            const nextRow = structuredClone(row);
            if (kind === 'run') {
              const req = getReqInfo();
              if (req.path === '/start' || req.path === '/retake') {
                nextRow.actionLog = [];
              } else if (req.path === '/progress' && req.body && Array.isArray(req.body.actions)) {
                const prior = (cur && cur.state && Array.isArray(cur.state.actionLog)) ? cur.state.actionLog : [];
                nextRow.actionLog = prior.concat(req.body.actions);
              } else if (cur && cur.state && Array.isArray(cur.state.actionLog)) {
                nextRow.actionLog = cur.state.actionLog;
              }
            }
            const summary = rt.indexRow(nextRow);
            db[row.id] = { rev: nextRow.revision, cohort: nextRow.group, kind, sid: me.sid, state: nextRow, summary: structuredClone(summary) };
            writeFb(db);
            const curBank = getFgRow(readFg(), room, me.sid, 'bank');
            if (kind === 'run' && (nextRow.id === baseSlot || !(curBank && curBank.state))) {
              syncToFg(me.sid, me.name, nextRow, summary, 'student');
            }
            return true;
          },
          async list() { throw new Error('学生端无权读取班级列表'); },
        };
      },
    };
  }

  // ---------- 云开发 PostgreSQL RPC 存储（provider === 'cloudbase'） ----------
  const one = (res) => (Array.isArray(res) ? res[0] : res) || {};
  let teacherState = { classes: [], klass: null, rooms: [], room: null, ready: false, error: '' };

  async function ensureTeacherClassroom() {
    if (teacherState.ready && teacherState.room) return teacherState;
    if (config.provider === 'mock') {
      const classes = loadJSON(localStorage, 'classlive-mock:classes', []).filter((c) => c.course === config.course);
      let wanted = params.get('class') || '';
      if (!wanted) { try { wanted = localStorage.getItem(`teacher:class:${config.course}`) || ''; } catch (e) { wanted = ''; } }
      const klass = classes.find((c) => String(c.id) === String(wanted)) || classes[0] || null;
      if (!klass) { teacherState = { classes, klass: null, rooms: [], room: null, ready: true, error: '这门课还没有新建班级：请先到教师工作台新建班级并导入点名册。' }; return teacherState; }
      const rooms = loadJSON(localStorage, 'classlive-mock:classrooms', [])
        .filter((r) => r.course === config.course && String(r.class_id) === String(klass.id) && r.chapter === unit)
        .sort((a, b) => Number(b.id) - Number(a.id));
      const wantedRoom = params.get('room') || '';
      const room = rooms.find((r) => String(r.id) === String(wantedRoom)) || rooms.find((r) => r.is_current) || rooms[0] || null;
      if (!room) { teacherState = { classes, klass, rooms, room: null, ready: true, error: `“${klass.name}”还没有发布期中经营模拟课堂：请先到教师工作台发布“期中　经营模拟”。` }; return teacherState; }
      teacherState = { classes, klass, rooms, room, ready: true, error: '' };
      paintTeacherNav();
      return teacherState;
    }
    const session = await backend.session();
    if (!session || session.anonymous) {
      teacherState = { classes: [], klass: null, rooms: [], room: null, ready: false, error: '请先在同一个浏览器登录教师工作台（/teacher/），再刷新本页。' };
      return teacherState;
    }
    const classes = await backend.fetchAll('classes', { course: config.course });
    let wanted = params.get('class') || '';
    if (!wanted) { try { wanted = localStorage.getItem(`teacher:class:${config.course}`) || ''; } catch (e) { wanted = ''; } }
    const klass = classes.find((c) => String(c.id) === String(wanted)) || classes[0] || null;
    if (!klass) {
      teacherState = { classes, klass: null, rooms: [], room: null, ready: true, error: '这门课还没有班级：请先到教师工作台新建班级并导入点名册。' };
      return teacherState;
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
    paintTeacherNav();
    return teacherState;
  }

  async function resolveCloudBackend(role, rt, getReqInfo) {
    let roomId = 0;
    if (role === 'teacher') {
      const ts = await ensureTeacherClassroom();
      if (ts.error || !ts.room) return { status: 'teacher_error', message: ts.error || '未找到期中课堂。' };
      roomId = Number(ts.room.id);
    } else {
      const me = studentIdentity();
      if (!me.joined || !me.room) return { status: 'login' };
      roomId = me.room;
    }
    const ctx = one(await backend.rpc('fb_context', { p_classroom: roomId }));
    if (!ctx || ctx.status !== 'ok') return ctx || { status: 'login' };

    if (role === 'teacher') {
      return {
        status: 'ok',
        roomId,
        actor: {
          id: ctx.id || 'TEACHER',
          alias: ctx.alias || '任课教师',
          role: 'teacher',
          courseId: ctx.courseId,
          assignmentId: ctx.assignmentId,
          csrfToken,
          classroom: true,
          roster: Array.isArray(ctx.roster) ? ctx.roster : [],
          config: DEFAULT_CONFIG,
        },
        store: {
          async get(key) {
            const res = one(await backend.rpc('fb_teacher_get', { p_classroom: roomId, p_slot: key }));
            if (!res.found || !res.state) return null;
            return verifyRecordWithRuntime(rt, res.state);
          },
          async put(row, expected, gate) {
            const summary = rt.indexRow(row);
            const res = one(await backend.rpc('fb_teacher_put', {
              p_classroom: roomId,
              p_slot: row.id,
              p_cohort: row.group,
              p_rev: row.revision,
              p_expected: expected == null ? null : Number(expected),
              p_state: row,
              p_summary: summary,
              p_gate_slot: gate ? gate.id : null,
              p_gate_rev: gate ? Number(gate.revision) : null,
            }));
            return Boolean(res && res.ok);
          },
          async list(group) {
            const res = one(await backend.rpc('fb_teacher_list', { p_classroom: roomId, p_cohort: group, p_with_state: true }));
            const rows = Array.isArray(res.rows) ? res.rows : [];
            return rows.map((entry) => {
              if (entry && entry.state && entry.state.kind !== 'tasks' && entry.state.kind !== 'activity') {
                const verified = verifyRecordWithRuntime(rt, entry.state);
                return rt.indexRow(verified);
              }
              return (entry && entry.summary) || entry;
            });
          },
        },
      };
    }

    const restartsLeft = Number(ctx.restartsLeft) || 0;
    return {
      status: 'ok',
      roomId,
      restartsLeft,
      actor: {
        id: ctx.id,
        alias: ctx.alias || ctx.id,
        role: 'student',
        courseId: ctx.courseId,
        assignmentId: ctx.assignmentId,
        csrfToken,
        classroom: true,
        config: { ...DEFAULT_CONFIG, allowRetake: restartsLeft > 0 },
      },
      store: {
        async get(key) {
          const res = one(await backend.rpc('fb_student_get', { p_classroom: roomId, p_slot: key }));
          return res && res.found ? res.state : null;
        },
        async put(row, expected, gate) {
          const nextRow = structuredClone(row);
          const kind = nextRow.kind === 'tasks' || nextRow.kind === 'activity' ? nextRow.kind : 'run';
          if (kind === 'run') {
            const req = getReqInfo();
            if (req.path === '/start' || req.path === '/retake') {
              nextRow.actionLog = [];
            } else if (req.path === '/progress' && req.body && Array.isArray(req.body.actions)) {
              const oldRes = expected == null ? null : one(await backend.rpc('fb_student_get', { p_classroom: roomId, p_slot: nextRow.id }));
              const prior = (oldRes && oldRes.state && Array.isArray(oldRes.state.actionLog)) ? oldRes.state.actionLog : (Array.isArray(nextRow.actionLog) ? nextRow.actionLog : []);
              nextRow.actionLog = prior.concat(req.body.actions);
            }
          }
          const summary = rt.indexRow(nextRow);
          const res = one(await backend.rpc('fb_student_put', {
            p_classroom: roomId,
            p_slot: nextRow.id,
            p_cohort: nextRow.group,
            p_rev: nextRow.revision,
            p_expected: expected == null ? null : Number(expected),
            p_state: nextRow,
            p_summary: summary,
            p_gate_slot: gate ? gate.id : null,
            p_gate_rev: gate ? Number(gate.revision) : null,
          }));
          return Boolean(res && res.ok);
        },
        async list() { throw new Error('学生端无权读取班级列表'); },
      },
    };
  }

  // ---------- 拦截 /api/bank/v1/* 并接入 2.7 service.cjs ----------
  const PREFIX = '/api/bank/v1';
  const nativeFetch = root.fetch.bind(root);
  let lastRestartsLeft = 0;
  let lastStudentRoom = 0;

  function jsonResponse(status, payload) {
    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  async function handleBankApi(urlObj, init) {
    const rt = root.__FIM_BANK_RUNTIME__;
    if (!rt || typeof rt.service !== 'function') {
      return jsonResponse(503, { ok: false, code: 'BOOT', message: '正在初始化课程引擎，请刷新重试。' });
    }
    const role = pageRole === 'teacher-grades' ? 'teacher' : 'student';
    const method = String((init && init.method) || 'GET').toUpperCase();
    const path = urlObj.pathname.slice(PREFIX.length) || '/';
    const taskArgs = urlObj.searchParams.getAll('task');
    if (taskArgs.length > 1) return jsonResponse(400, { ok: false, code: 'BAD_REQUEST', message: '任务参数重复。' });
    const taskId = taskArgs[0] || '';
    let body;
    if (method === 'POST') {
      try {
        body = init && typeof init.body === 'string' ? JSON.parse(init.body) : (init && init.body) || {};
      } catch (e) {
        return jsonResponse(400, { ok: false, code: 'JSON', message: '无法读取本批操作。' });
      }
    }
    let reqInfo = { method, path, body, taskId };
    const getReqInfo = () => reqInfo;

    let envCtx;
    try {
      if (PREVIEW) {
        const local = makeLocalBankBackend(sessionStorage, previewRoom, 'student', true);
        envCtx = { status: local.status, actor: local.actor, store: local.makeStore ? local.makeStore(rt, getReqInfo) : null, restartsLeft: 0 };
      } else if (config.provider === 'mock') {
        let roomId = 0;
        if (role === 'teacher') {
          const ts = await ensureTeacherClassroom();
          if (ts.error || !ts.room) return jsonResponse(403, { ok: false, code: 'LOGIN', message: ts.error || '请先在教师工作台登录并发布期中课堂。' });
          roomId = Number(ts.room.id);
        } else {
          const me = studentIdentity();
          roomId = me.room;
        }
        const local = makeLocalBankBackend(localStorage, roomId, role, false);
        envCtx = { status: local.status, game: local.game, actor: local.actor, store: local.makeStore ? local.makeStore(rt, getReqInfo) : null, restartsLeft: local.restartsLeft || 0, roomId };
      } else {
        envCtx = await resolveCloudBackend(role, rt, getReqInfo);
      }
    } catch (err) {
      const msg = String((err && err.message) || err || '');
      if (/fb_context|does not exist|PGRST202|42883/.test(msg)) {
        return jsonResponse(503, { ok: false, code: 'NOSQL', message: '后台尚未执行《行长的一年》数据库增量脚本，请联系老师执行后刷新。' });
      }
      return jsonResponse(503, { ok: false, code: 'NETWORK', message: '暂时无法连接课程网站后台，请检查网络后重试。' });
    }

    if (!envCtx || envCtx.status !== 'ok') {
      const st = envCtx ? envCtx.status : 'login';
      if (st === 'no_choice' && role === 'student') {
        setTimeout(() => { root.location.replace(keyed(`${unit}.html`)); }, 80);
        return jsonResponse(403, { ok: false, code: 'NO_CHOICE', message: '正在前往期中经营模拟主页选择模拟项目……' });
      }
      if (st === 'closed' && role === 'student') {
        setTimeout(() => paintBootFallback('期中经营模拟已截止', '本课堂已停止提交或已过截止时间，不能再开启新的经营模拟任期。', keyed(`${unit}.html`), '回期中页 →'), 60);
        return jsonResponse(403, { ok: false, code: 'CLOSED', message: '本课堂已停止提交或已过截止时间。' });
      }
      if (st === 'teacher_error') {
        return jsonResponse(403, { ok: false, code: 'TEACHER_SETUP', message: envCtx.message || '请先在教师工作台登录并发布期中经营模拟课堂。' });
      }
      if (role === 'student') {
        setTimeout(() => paintBootFallback('请先登录期中课堂', '请回到课程网站首页，用姓名、学号和个人密码登录，从“我的课堂 → 期中经营模拟”进入。', '/', '前往课程网站首页 →'), 60);
      }
      return jsonResponse(401, { ok: false, code: 'LOGIN', message: role === 'teacher' ? '请先在同一个浏览器打开教师工作台登录，再刷新本页。' : '请先回到课程网站首页，从“我的课堂 → 期中经营模拟”登录进入。' });
    }

    if (role === 'student') {
      lastRestartsLeft = Number(envCtx.restartsLeft) || 0;
      lastStudentRoom = Number(envCtx.roomId) || studentIdentity().room || 0;
      setTimeout(paintStudentRestartChip, 120);
    }

    const rawHeaders = (init && init.headers) || {};
    const getHeader = (name) => {
      if (typeof Headers !== 'undefined' && rawHeaders instanceof Headers) return rawHeaders.get(name) || '';
      const low = name.toLowerCase();
      for (const [k, v] of Object.entries(rawHeaders)) if (k.toLowerCase() === low) return String(v);
      return '';
    };
    const headers = { origin: root.location.origin };
    if (method === 'POST') headers['x-csrf-token'] = getHeader('x-csrf-token') || '';

    try {
      const handler = rt.service({ store: envCtx.store, origin: root.location.origin });
      const data = await handler({ method, path, actor: envCtx.actor, headers, body, taskId });
      if (path === '/results.csv') {
        return new Response(data, {
          status: 200,
          headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
      return jsonResponse(200, { ok: true, data });
    } catch (err) {
      const expected = err && Number.isInteger(err.status) && err.code;
      return jsonResponse(expected ? err.status : 500, {
        ok: false,
        code: expected ? err.code : 'INTERNAL',
        message: expected ? err.message : '暂时无法保存，请稍后重试。',
      });
    }
  }

  if (pageRole === 'student-game' || pageRole === 'teacher-grades') {
    root.fetch = function (input, init) {
      try {
        const rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
        const u = new URL(rawUrl, root.location.href);
        if (u.origin === root.location.origin && (u.pathname === PREFIX || u.pathname.startsWith(PREFIX + '/'))) {
          return handleBankApi(u, init);
        }
      } catch (e) { /* 非标准 URL 交回原生 fetch */ }
      return nativeFetch(input, init);
    };
  }

  // ---------- 辅助交互与导航条 ----------
  function paintBootFallback(title, desc, href, btnText) {
    const box = document.querySelector('#app .boot');
    if (!box || box.querySelector('[data-fim-fallback]')) return;
    const wrap = document.createElement('div');
    wrap.dataset.fimFallback = '1';
    wrap.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:6px';
    wrap.innerHTML = `<a class="button primary" href="${esc(href)}" style="text-decoration:none">${esc(btnText)}</a>`
      + (href !== keyed(`${unit}.html`) ? `<a class="button" href="${esc(keyed(`${unit}.html`))}" style="text-decoration:none">回期中页</a>` : '');
    const h1 = box.querySelector('h1');
    if (h1 && title) h1.textContent = title;
    const p = box.querySelector('p');
    if (p && desc) p.textContent = desc;
    box.appendChild(wrap);
  }

  // 学生在未交卷中途使用老师在 midterm.html 批准的重开机会
  function paintStudentRestartChip() {
    if (pageRole !== 'student-game' || PREVIEW) return;
    let btn = document.getElementById('fim-bank-restart-btn');
    const submitted = Boolean(root.BankGrade && typeof root.BankGrade.submitted === 'function' && root.BankGrade.submitted());
    if (lastRestartsLeft <= 0 || submitted) {
      if (btn) btn.remove();
      return;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'fim-bank-restart-btn';
      btn.type = 'button';
      btn.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:85;padding:8px 14px;border:1px solid #dfa74f;border-radius:999px;background:#183c37;color:#fff1d4;font:600 13px/1.3 "PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 8px 22px rgba(0,0,0,.25);cursor:pointer';
      btn.addEventListener('click', async () => {
        const ui = root.ClassLive;
        const ok = ui && ui.confirm
          ? await ui.confirm({
            eyebrow: `期中经营模拟 · 老师已批准重开（剩 ${lastRestartsLeft} 次）`,
            title: '作废当前未交卷进度，从第 1 个月重新开始？',
            tone: 'warn',
            icon: 'reset',
            items: [
              { kind: 'warn', head: '当前任期进度将清零', body: '确认后消耗 1 次老师批准的重开机会，正式任期将从首月四岗轮岗重新开始。' },
            ],
            cancelText: '继续当前进度',
            okText: '确认重新开局',
            okIcon: 'reset',
          })
          : root.confirm(`使用 1 次老师批准的重开机会（剩余 ${lastRestartsLeft} 次），作废当前未交卷进度并从头开始？`);
        if (!ok) return;
        btn.disabled = true;
        try {
          if (config.provider === 'mock') {
            const fg = loadJSON(localStorage, 'fim-mock:fg', { saves: {}, rooms: {}, log: [] });
            const me = studentIdentity();
            const row = fg.saves[`${lastStudentRoom}|${me.sid}|bank`] || (fg.saves[`${lastStudentRoom}|${me.sid}`] && fg.saves[`${lastStudentRoom}|${me.sid}`].game === 'bank' ? fg.saves[`${lastStudentRoom}|${me.sid}`] : null);
            if (row && row.restarts < row.restarts_allowed) {
              row.restarts += 1; row.state = null; row.summary = {}; row.done = 0; row.ended = false;
              saveJSON(localStorage, 'fim-mock:fg', fg);
              const fbKey = `fim-mock:fb27:${lastStudentRoom}`;
              const fb = loadJSON(localStorage, fbKey, {});
              Object.keys(fb).forEach((k) => { if (fb[k] && fb[k].sid === me.sid && fb[k].kind === 'run') delete fb[k]; });
              saveJSON(localStorage, fbKey, fb);
            }
          } else {
            await backend.rpc('fb_use_restart', { p_classroom: lastStudentRoom });
          }
          root.location.reload();
        } catch (e) {
          btn.disabled = false;
        }
      });
      document.body.appendChild(btn);
    }
    btn.textContent = `重开任期（老师已批 ${lastRestartsLeft} 次）`;
  }

  // 2.7 教师实训工作台（bank-grades.html）：顶部班级切换器、期中总表链接与实名 CSV 拦截下载
  function paintTeacherNav() {
    if (pageRole !== 'teacher-grades') return;
    const exitBox = document.getElementById('exit');
    if (!exitBox || document.body.classList.contains('projecting')) return;
    const clsOpts = (teacherState.classes || []).map((c) => (
      `<option value="${esc(c.id)}"${teacherState.klass && String(c.id) === String(teacherState.klass.id) ? ' selected' : ''}>${esc(c.name)}</option>`
    )).join('');
    const picker = (teacherState.classes || []).length > 1
      ? `<select id="fim-bank-class-pick" aria-label="切换班级" style="height:34px;padding:0 10px;border:1px solid #cdd6cc;border-radius:999px;background:#fff;color:#183c37;font:600 13px/1 inherit">${clsOpts}</select>`
      : '';
    exitBox.className = 'flex';
    exitBox.innerHTML = `${picker}<a class="outline" href="midterm.html" style="text-decoration:none">期中成绩总表</a><a class="outline" href="/teacher/" style="text-decoration:none">← 教师工作台</a>`;
    const sel = document.getElementById('fim-bank-class-pick');
    if (sel) {
      sel.addEventListener('change', () => {
        try { localStorage.setItem(`teacher:class:${config.course}`, sel.value); } catch (e) { /* 忽略 */ }
        teacherState.ready = false;
        root.location.href = 'bank-grades.html';
      });
    }
  }

  if (pageRole === 'teacher-grades') {
    document.addEventListener('click', async (event) => {
      const a = event.target && event.target.closest ? event.target.closest('a[href]') : null;
      if (!a) return;
      const raw = a.getAttribute('href') || '';
      if (!raw.startsWith('/api/bank/v1/results.csv')) return;
      event.preventDefault();
      event.stopPropagation();
      try {
        const res = await root.fetch(raw, { cache: 'no-store' });
        if (!res.ok) return;
        const text = await res.text();
        const blobUrl = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
        const dl = document.createElement('a');
        dl.href = blobUrl;
        const clsName = (teacherState.klass && teacherState.klass.name) || '金融机构与市场';
        dl.download = `行长的一年_实训成绩_${clsName}.csv`;
        document.body.appendChild(dl);
        dl.click();
        dl.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      } catch (e) { /* 忽略 */ }
    }, true);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintTeacherNav);
    else paintTeacherNav();
  }

  // 24 页学生课件（mid01-start.html）与 24 页教师投屏课件（bank-lesson.html）：嵌入顶部工具栏返回胶囊，不遮挡底部音频与讲义栏
  function mountSlideReturnPill() {
    if (pageRole !== 'student-slides' && pageRole !== 'teacher-slides') return;
    if (document.getElementById('fim-slide-back')) return;
    const bar = document.createElement('div');
    bar.id = 'fim-slide-back';
    const utils = document.querySelector('.toolbar .utils');
    const linkCss = 'display:inline-flex;align-items:center;padding:.34em .7em;border-radius:.62em;border:1px solid rgba(255,255,255,.34);background:rgba(255,255,255,.08);color:#f2fbf3;font-size:.92em;font-weight:650;line-height:1.25;text-decoration:none;white-space:nowrap';
    const goldCss = 'display:inline-flex;align-items:center;padding:.34em .72em;border-radius:.62em;border:1px solid rgba(249,211,136,.55);background:rgba(249,211,136,.16);color:#ffe7b3;font-size:.92em;font-weight:680;line-height:1.25;text-decoration:none;white-space:nowrap';
    bar.style.cssText = utils
      ? 'display:inline-flex;gap:.38em;align-items:center;margin-right:.35em'
      : 'position:fixed;right:14px;top:10px;z-index:90;display:flex;gap:8px;align-items:center;font:600 13px/1 "PingFang SC","Microsoft YaHei",sans-serif';
    if (pageRole === 'student-slides') {
      bar.innerHTML = `<a href="${esc(keyed(`${unit}.html`))}" style="${linkCss}">← 期中经营模拟</a>`
        + `<a href="${esc(keyed(`${unit}-bank.html`))}" style="${goldCss}">进入游戏 →</a>`;
    } else {
      bar.innerHTML = `<a href="bank-grades.html" style="${linkCss}">← 实训工作台</a>`
        + `<a href="midterm.html" style="${goldCss}">期中总表</a>`;
      document.addEventListener('fullscreenchange', () => { bar.hidden = Boolean(document.fullscreenElement); });
    }
    if (utils) utils.prepend(bar);
    else document.body.appendChild(bar);
    if (root.FimKey && pageRole === 'student-slides') {
      root.FimKey.wire(document);
      const launch = document.getElementById('launch');
      if (launch && launch.getAttribute('href')) launch.setAttribute('href', keyed(launch.getAttribute('href')));
    }
  }
  if (pageRole === 'student-slides' || pageRole === 'teacher-slides') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountSlideReturnPill);
    else mountSlideReturnPill();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
