/* 云间灵田 · 静修里的“考试计划”：规则部分（阶段 374，2026-12-09）
 * 老师：“在静修里面设置考试计划的功能，最好能一键上传考试时间以及安排表，然后生成考试复习计划等。”
 * 这个文件只管算：日期、存档的格式、排复习计划、没做完的顺延、静修完打勾、导出日历和文字。不碰页面，node 里也能跑（test/focus-exam-test.cjs）。
 *
 * 存在哪里：只存在这台设备的浏览器里（localStorage，键名见 exam-home.js），不上传。存的是：
 *   考试（课程、日期、起止时间、地点、备注、熟悉程度）、每天最多复习多久和哪几天不安排、排好的每一次复习（哪天、多少分钟、做完没有）。
 * “今天”按学习日算：北京时间早上 6 点换一天（和灵田、修炼场一样）；考试的日子和倒计时按平常的日期算。
 *
 * 怎么排（arrange）：
 *   1. 隔开复习：每门课按熟悉程度定考前第几天复习——生的排得密（考前 28、24、21……2 天），一般的 21、14、10、7、4、2 天，熟的 14、7、3 天；
 *      考前一天总复习。离考试 35 天以内的，从今天起先通读一遍。
 *   2. 同一天考几门：先考的考前一天总复习，后考的依次往前挪一天，考前一天再快速回顾；后考的那门在下午，考试当天中午再过一遍。平时的复习也跟着错开一天。
 *   3. 每天不超过自己定的时间；一天考两门以上的那天只排六成；选了不安排的日子一次也不排（总复习也往前挪）。
 *   4. 时间不够大家分时，先保证每门课的总复习，其余按“生 2.4：一般 1.6：熟 1”轮着排，不会让一门课占满；
 *      离考试太近、够不着该有的总量，就在考前几天加一段；实在排不下的不硬塞，告诉同学少排了多少、每天多留几分钟就够。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FocusExamCore = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  const BEIJING = 8 * HOUR, DAY_START = 6 * HOUR;   // 学习日早上 6 点换天
  const pad = n => String(n).padStart(2, '0');

  // ---------- 日期 ----------
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const dayNo = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / DAY);
  const isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
  const validIso = iso => typeof iso === 'string' && ISO.test(iso) && Number.isFinite(Date.parse(iso + 'T00:00:00Z')) && isoOf(dayNo(iso)) === iso
    && Number(iso.slice(0, 4)) >= 2000 && Number(iso.slice(0, 4)) <= 2100;
  const addDays = (iso, n) => isoOf(dayNo(iso) + n);
  const weekday = iso => ((dayNo(iso) + 3) % 7 + 7) % 7 + 1;   // 周一 1 … 周日 7（1970-01-01 是周四）
  const WEEK = ['一', '二', '三', '四', '五', '六', '日'];
  const weekName = iso => '周' + WEEK[weekday(iso) - 1];
  const beijingDate = ms => new Date(ms + BEIJING).toISOString().slice(0, 10);
  const studyDay = ms => beijingDate(ms - DAY_START);
  const monthDay = iso => `${Number(iso.slice(5, 7))}月${Number(iso.slice(8, 10))}日`;
  const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
  const validTime = t => typeof t === 'string' && TIME.test(t);
  const minutesOf = t => (validTime(t) ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null);
  const at = (iso, time) => Date.parse(`${iso}T${time}:00+08:00`);

  // ---------- 考试 ----------
  const examStart = e => at(e.date, validTime(e.start) ? e.start : '00:00');
  function examEnd(e) {
    if (validTime(e.end) && (!validTime(e.start) || e.end > e.start)) return at(e.date, e.end);
    if (validTime(e.start)) return at(e.date, e.start) + 2 * HOUR;
    return at(e.date, '23:59');
  }
  const isOver = (e, now) => now > examEnd(e);
  /** 倒计时：按平常的日期数天数；考试当天写几点考 */
  function countdown(e, now) {
    const days = dayNo(e.date) - dayNo(beijingDate(now));
    if (isOver(e, now)) return { over: true, days, text: '已考完', short: '考完' };
    if (days <= 0) {
      const running = validTime(e.start) && now >= examStart(e);
      return { over: false, days: 0, today: true, running, text: running ? '正在考' : validTime(e.start) ? `今天 ${clock(e.start)} 考` : '今天考', short: '今天' };
    }
    if (days === 1) return { over: false, days, text: validTime(e.start) ? `明天 ${clock(e.start)} 考` : '明天考', short: '明天' };
    return { over: false, days, text: `还有 ${days} 天`, short: `${days} 天` };
  }
  const clock = t => (validTime(t) ? `${Number(t.slice(0, 2))}:${t.slice(3)}` : '');
  const timeText = e => (validTime(e.start) ? clock(e.start) + (validTime(e.end) ? '—' + clock(e.end) : '') : '');
  const bySoon = (a, b) => (a.date + (a.start || '99:99')).localeCompare(b.date + (b.start || '99:99')) || a.course.localeCompare(b.course);
  const upcoming = (state, now) => state.exams.filter(e => !isOver(e, now)).sort(bySoon);

  // ---------- 熟悉程度 ----------
  const LEVELS = {
    3: { id: 3, name: '生', long: '还很生，多排几次', offsets: [28, 24, 21, 18, 16, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2], min: 50, final: 60, goal: 300, share: 2.4 },
    2: { id: 2, name: '一般', long: '学过、还不牢', offsets: [21, 14, 10, 7, 4, 2], min: 45, final: 60, goal: 200, share: 1.6 },
    1: { id: 1, name: '熟', long: '比较有把握，少排几次', offsets: [14, 7, 3], min: 30, final: 45, goal: 90, share: 1 },
  };
  const KINDS = {
    read: { name: '通读梳理', tip: '把各章过一遍，理出大纲和不会的地方' },
    key: { name: '重点练习', tip: '盯住重点和不会的，做题、背概念' },
    gap: { name: '查漏补缺', tip: '看错题、看大纲，哪里想不起来补哪里' },
    final: { name: '总复习', tip: '合上书把大纲讲一遍，错题再看一遍；备好证件和文具' },
    last: { name: '考前回顾', tip: '快速过一遍大纲和易错点' },
    free: { name: '复习', tip: '' },
  };
  // 十种颜色，认课程用（和静修的底色搭，字都够深）
  const COLORS = ['#4e7967', '#b06f2e', '#4c76a8', '#a85a55', '#7562a3', '#66822d', '#25817d', '#9c5c84', '#85702f', '#56698c'];

  // ---------- 存档 ----------
  const LIMITS = { exams: 40, items: 800, course: 40, place: 40, note: 60 };
  let serial = 0;
  const newId = p => p + Date.now().toString(36) + (serial++ % 1296).toString(36).padStart(2, '0') + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
  const empty = (now = Date.now()) => ({ v: 1, at: now, up: now, exams: [], prefs: { max: 120, off: [], dates: [], set: 0 }, items: [], links: {}, seen: [], day: studyDay(now), flash: null });
  const text = (value, max) => String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const int = (value, min, max, fallback) => { const n = Math.round(Number(value)); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback; };
  const okId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{2,40}$/.test(value);
  function cleanExam(raw, order = 0) {
    if (!raw || typeof raw !== 'object') return null;
    const course = text(raw.course, LIMITS.course);
    if (!course || !validIso(raw.date)) return null;
    const start = validTime(raw.start) ? raw.start : '', end = validTime(raw.end) && start && raw.end > start ? raw.end : '';
    return { id: okId(raw.id) ? raw.id : newId('e'), course, date: raw.date, start, end, place: text(raw.place, LIMITS.place), note: text(raw.note, LIMITS.note),
      level: int(raw.level, 1, 3, 2), color: int(raw.color, 0, COLORS.length - 1, order % COLORS.length) };
  }
  /** 读到的存档（或换设备带过来的）一律照格式过一遍：不认识的字段、写坏的日期、超长的字都去掉 */
  function sanitize(raw, now = Date.now()) {
    const out = empty(now);
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return out;
    out.at = int(raw.at, 0, now + DAY, now);
    out.up = int(raw.up, 0, now + DAY, now);
    const ids = new Set();
    (Array.isArray(raw.exams) ? raw.exams : []).slice(0, LIMITS.exams).forEach((e, i) => {
      const exam = cleanExam(e, i);
      if (!exam || ids.has(exam.id)) return;
      ids.add(exam.id); out.exams.push(exam);
    });
    const p = raw.prefs && typeof raw.prefs === 'object' ? raw.prefs : {};
    out.prefs = { max: int(p.max, 15, 600, 120), off: [...new Set((Array.isArray(p.off) ? p.off : []).map(Number).filter(n => n >= 1 && n <= 7))].sort(),
      dates: [...new Set((Array.isArray(p.dates) ? p.dates : []).filter(validIso))].sort().slice(0, 60), set: p.set ? 1 : 0 };
    const seen = new Set();
    (Array.isArray(raw.items) ? raw.items : []).slice(0, LIMITS.items).forEach(it => {
      if (!it || typeof it !== 'object' || !validIso(it.date)) return;
      const exam = ids.has(it.exam) ? it.exam : '', title = text(it.title, LIMITS.course);
      if (!exam && !title) return;
      const id = okId(it.id) && !seen.has(it.id) ? it.id : newId('i');
      seen.add(id);
      const item = { id, exam, date: it.date, min: int(it.min, 5, 240, 45), kind: KINDS[it.kind] ? it.kind : 'free', got: int(it.got, 0, 600, 0), done: int(it.done, 0, now + DAY, 0) };
      if (!exam) item.title = title;
      if (it.lock) item.lock = 1;
      if (it.gone) item.gone = 1;
      if (validIso(it.from)) item.from = it.from;
      out.items.push(item);
    });
    if (raw.links && typeof raw.links === 'object') Object.entries(raw.links).slice(-60).forEach(([k, v]) => { if (k.length <= 120 && seen.has(v)) out.links[k] = v; });
    out.seen = (Array.isArray(raw.seen) ? raw.seen : []).filter(x => typeof x === 'string' && x.length <= 120).slice(-300);
    out.day = validIso(raw.day) ? raw.day : studyDay(now);
    if (raw.flash && typeof raw.flash === 'object') out.flash = { moved: int(raw.flash.moved, 0, 800, 0), missed: int(raw.flash.missed, 0, 800, 0) };
    if (out.flash && !out.flash.moved && !out.flash.missed) out.flash = null;
    return out;
  }
  const examOf = (state, id) => state.exams.find(e => e.id === id) || null;
  const titleOf = (state, item) => { const e = examOf(state, item.exam); return e ? e.course : item.title || '复习'; };
  const colorOf = (state, item) => { const e = examOf(state, item.exam); return e ? COLORS[e.color % COLORS.length] : '#7d8671'; };
  const remaining = it => (it.done || it.gone ? 0 : Math.max(0, it.min - it.got));
  /** 给一门新考试挑一个还没用过的颜色 */
  function nextColor(state) {
    const used = new Set(state.exams.map(e => e.color));
    for (let i = 0; i < COLORS.length; i++) if (!used.has(i)) return i;
    return state.exams.length % COLORS.length;
  }
  const key = value => String(value || '').normalize('NFKC').replace(/[\s《》“”"'·・.,，。()\[\]{}（）【】_-]/g, '').toLowerCase();

  // ---------- 加、改、删考试 ----------
  /**
   * 加入一批考试。同一门课、同一时间的是同一场，不重复加；录过的课换了时间，算改时间。
   * 一批里同一门课有两个时间（比如口试、笔试）的算两场；fresh（手动添加）时，时间不同也算另一场。返回 { added, updated, skipped, ids, changed }
   */
  function addExams(state, list, fresh) {
    const out = { added: 0, updated: 0, skipped: 0, ids: [], changed: [] };
    const old = state.exams.slice(), rows = list.map(raw => ({ raw, exam: cleanExam(raw, state.exams.length) }));
    const slot = (a, b) => key(a.course) === key(b.course) && a.date === b.date && (!a.start || !b.start || a.start === b.start);
    rows.forEach(({ raw, exam }) => {
      if (!exam) { out.skipped++; return; }
      const same = state.exams.find(e => slot(e, exam)) || (fresh ? null : old.find(e => key(e.course) === key(exam.course)
        && Math.abs(dayNo(e.date) - dayNo(exam.date)) <= 120 && !out.ids.includes(e.id) && !rows.some(r => r.exam && slot(e, r.exam))));
      if (same) {
        const start = exam.start || (same.date === exam.date ? same.start : ''), end = exam.start ? exam.end : same.date === exam.date ? same.end : '';
        const moved = same.date !== exam.date || same.start !== start || same.end !== end;
        Object.assign(same, { date: exam.date, start, end, place: exam.place || same.place, note: exam.note || same.note });
        if (raw.level) same.level = exam.level;
        out.updated++; out.ids.push(same.id); if (moved) out.changed.push(same.id);
        return;
      }
      if (state.exams.length >= LIMITS.exams) { out.skipped++; return; }
      exam.id = newId('e'); exam.color = nextColor(state);
      state.exams.push(exam); out.added++; out.ids.push(exam.id); out.changed.push(exam.id);
    });
    return out;
  }
  function removeExam(state, id) {
    state.exams = state.exams.filter(e => e.id !== id);
    state.items = state.items.filter(it => it.exam !== id);
    state.flash = null;
    tidyLinks(state);
  }
  function clearOver(state, now) {
    const gone = state.exams.filter(e => isOver(e, now)).map(e => e.id);
    gone.forEach(id => removeExam(state, id));
    return gone.length;
  }
  function tidyLinks(state) {
    const ids = new Set(state.items.map(it => it.id));
    Object.keys(state.links).forEach(k => { if (!ids.has(state.links[k])) delete state.links[k]; });
  }

  // ---------- 排复习计划 ----------
  const down5 = n => Math.floor(n / 5) * 5;
  /** 某天最多排多少分钟 */
  function capacity(state, n, now) {
    const iso = isoOf(n), p = state.prefs;
    if (p.off.includes(weekday(iso)) || p.dates.includes(iso)) return 0;
    let cap = p.max;
    if (state.exams.filter(e => e.date === iso).length > 1) cap = down5(cap * 0.6);   // 一天考两门以上：只排六成
    const today = dayNo(studyDay(now));
    if (n < today) return 0;
    if (n === today) {
      // 今天：过了零点（学习日还没换）就不再往今天排；没过零点，最多排到零点
      const left = beijingDate(now) === isoOf(today) ? Math.floor((at(isoOf(today), '00:00') + DAY - now) / MIN) : 0;
      cap = Math.min(cap, down5(Math.max(0, left)));
    }
    return cap;
  }
  /** 一门考试理想的复习日子：[{ kind, off（考前第几天）, min, rank }] */
  function wishes(state, e, now, t0) {
    const L = LEVELS[e.level] || LEVELS[2], D = dayNo(e.date) - t0, list = [];
    const max = state.prefs.max;
    const fit = n => Math.max(15, Math.min(n, down5(max) || 15));
    const rivals = state.exams.filter(x => x.date === e.date && !isOver(x, now)).sort(bySoon);
    const rank = Math.max(0, rivals.findIndex(x => x.id === e.id));
    const noon = validTime(e.start) && e.start >= '12:30';
    if (D < 0) return list;
    if (D === 0) {   // 今天就考：离开考还有一个小时以上，排一次快速回顾
      if (validTime(e.start) && examStart(e) - now > HOUR) list.push({ kind: 'last', off: 0, min: fit(25), prio: 0 });
      return list;
    }
    const finalOff = Math.min(1 + rank, D);
    list.push({ kind: 'final', off: finalOff, min: fit(L.final), prio: 0 });
    if (finalOff > 1) list.push({ kind: 'last', off: 1, min: fit(25), prio: 1 });
    if (rank > 0 && noon) list.push({ kind: 'last', off: 0, min: fit(25), prio: 1 });
    const offs = L.offsets.map(o => o + rank).filter(o => o > finalOff && o <= D).sort((a, b) => b - a);
    // 离考试 35 天以内：第一遍从今天开始（今天排满了就往后顺）；原来的第一次就在这两天里，挪到今天，不另加
    const start = D <= 35 && D > finalOff;
    if (start && offs.length && offs[0] >= D - 2) offs.shift();
    offs.forEach(o => list.push({ kind: 'study', off: o, min: fit(L.min), prio: 2 }));
    if (start) list.push({ kind: 'study', off: D, min: fit(L.min), prio: 2, first: true });
    // 时间太紧：补足该有的总量（从考前往回加，一天最多加一段）
    let total = list.reduce((s, x) => s + x.min, 0);
    for (let o = 1; o <= D && total < Math.min(L.goal, D * max); o++) { list.push({ kind: 'study', off: o, min: fit(L.min), prio: 5, extra: true }); total += fit(L.min); }
    // 时间不够分时先排哪一次：先第一遍，再考前那一次，然后每次挑离已排的最远的（越排越匀）；各门课按熟悉程度的份额轮着来（turn 小的先排）
    const study = list.filter(x => x.prio === 2), order = [];
    const pool = study.slice().sort((a, b) => b.off - a.off);
    while (pool.length) {
      const pick = order.length === 0 ? pool[0] : order.length === 1 ? pool[pool.length - 1]
        : pool.reduce((best, x) => { const gap = y => Math.min(...order.map(o => Math.abs(Math.log(o.off + 1) - Math.log(y.off + 1)))); return gap(x) > gap(best) ? x : best; }, pool[0]);
      order.push(pick); pool.splice(pool.indexOf(pick), 1);
    }
    order.forEach((x, i) => { x.turn = (i + 1) / L.share; });
    list.filter(x => x.prio === 5).forEach((x, i) => { x.turn = (i + 1) / L.share; });
    return list;
  }
  /** 依次试的日子 */
  function candidates(w, ideal, t0, last) {
    const days = [];
    const push = n => { if (n >= t0 && n <= last && !days.includes(n)) days.push(n); };
    if (w.kind === 'last') { push(ideal); return days; }
    if (w.kind === 'final') { for (let i = 0; i <= 4; i++) push(ideal - i); return days; }
    push(ideal);
    for (let i = 1; i <= 6; i++) { if (w.first) { push(ideal + i); } else { push(ideal - i); push(ideal + i); } }
    return days;
  }
  /** 给每门课的各次复习起名：前四成通读梳理，中间重点练习，后面查漏补缺 */
  function nameKinds(state) {
    state.exams.forEach(e => {
      const list = state.items.filter(it => it.exam === e.id && !it.done && !it.gone && !it.lock && !['final', 'last'].includes(it.kind)).sort((a, b) => a.date.localeCompare(b.date));
      const past = state.items.filter(it => it.exam === e.id && it.done).length;
      const n = list.length + past;
      list.forEach((it, i) => { const k = (i + past) / Math.max(1, n); it.kind = k < 0.4 ? 'read' : k < 0.75 ? 'key' : 'gap'; });
    });
  }
  /**
   * 排（或重排）复习计划。ids：只排这几门（别的课已经排好的不动）；不给就全部重排。
   * 已经做完的、过去的、自己动手改过的（lock）都留着。返回 { placed, dropped: [{ exam, course, count }] }
   */
  function arrange(state, now, ids) {
    const t0 = dayNo(studyDay(now));
    const want = new Set(ids && ids.length ? ids : state.exams.map(e => e.id));
    const examDay = new Map(state.exams.map(e => [e.id, dayNo(e.date)]));
    state.items = state.items.filter(it => {
      if (it.done || it.gone) return true;
      const n = dayNo(it.date);
      if (it.exam && examDay.has(it.exam) && n > examDay.get(it.exam)) return false;   // 考试提前了：考完以后的不留
      if (n < t0) return !want.has(it.exam);
      return it.lock === 1 || it.got > 0 || !want.has(it.exam);
    });
    const load = new Map(), taken = new Map();   // 每天已经排了多少分钟；每天已经有哪几门课
    const note = (n, exam, min) => { load.set(n, (load.get(n) || 0) + min); if (exam) taken.set(n + '|' + exam, 1); };
    state.items.forEach(it => { const n = dayNo(it.date); if (n >= t0 && !it.gone) note(n, it.exam, it.done ? Math.max(it.got, 0) : remaining(it)); });
    const jobs = [];
    state.exams.filter(e => want.has(e.id) && !isOver(e, now)).forEach(e => {
      const kept = state.items.filter(it => it.exam === e.id && !it.gone && dayNo(it.date) >= t0);
      wishes(state, e, now, t0).forEach(w => {
        const ideal = dayNo(e.date) - w.off;
        // 自己动手排过的（或今天刚做完的）就在这一天前后：这一次不用再排
        if (kept.some(it => (w.kind === 'final' ? it.kind === 'final' : Math.abs(dayNo(it.date) - ideal) <= (w.kind === 'last' ? 0 : 1) && it.kind !== 'final'))) return;
        jobs.push({ ...w, e, ideal });
      });
    });
    jobs.sort((a, b) => a.prio - b.prio || (a.prio <= 1 ? a.ideal - b.ideal : (a.turn || 0) - (b.turn || 0)) || b.e.level - a.e.level || a.off - b.off || bySoon(a.e, b.e));
    const dropped = new Map();
    let placed = 0, short = 0;
    jobs.forEach(w => {
      const dE = dayNo(w.e.date), last = w.kind === 'last' ? w.ideal : w.kind === 'final' ? w.ideal : dE - 1;
      let pick = -1, min = 0;
      for (const n of candidates(w, w.ideal, t0, last)) {
        const left = capacity(state, n, now) - (load.get(n) || 0);
        if (left < 15) continue;
        if (w.kind === 'study' && !w.extra && taken.has(n + '|' + w.e.id)) continue;
        if (left >= w.min) { pick = n; min = w.min; break; }
        const part = down5(left);
        if (part >= 20 && part > min) { pick = n; min = part; if (w.kind === 'final' && part >= 30) break; }
      }
      // 加的一段只占空闲的整块时间，不拆成碎片
      if (pick < 0 || (w.extra && min < Math.min(w.min, 25))) { if (!w.extra) { dropped.set(w.e.id, (dropped.get(w.e.id) || 0) + 1); short += w.min; } return; }
      if (!w.extra) short += w.min - min;
      state.items.push({ id: newId('i'), exam: w.e.id, date: isoOf(pick), min, kind: w.kind === 'study' ? 'read' : w.kind, got: 0, done: 0 });
      note(pick, w.e.id, min); placed++;
    });
    nameKinds(state);
    state.prefs.set = 1; state.day = studyDay(now);
    state.items.sort(itemOrder(state));
    tidyLinks(state);
    // 没排下的：每天再多留几分钟就够（按能排的天数平摊，凑成 5 的倍数）
    const list = [...dropped].map(([exam, count]) => ({ exam, count, course: (examOf(state, exam) || {}).course || '' }));
    const end = Math.max(t0, ...state.exams.filter(e => want.has(e.id)).map(e => dayNo(e.date) - 1));
    let open = 0;
    for (let n = t0; n <= end; n++) if (capacity(state, n, now) > 0) open++;
    return { placed, dropped: list, short, more: list.length && open ? Math.max(5, Math.ceil(short / open / 5) * 5) : 0 };
  }
  /** 一天里先后：先排离考试近的；同一门的总复习放最后 */
  const KIND_RANK = { read: 1, key: 1, gap: 1, free: 2, final: 3, last: 4 };
  function itemOrder(state) {
    const soon = new Map(state.exams.map(e => [e.id, e.date + (e.start || '99:99')]));
    return (a, b) => a.date.localeCompare(b.date) || (soon.get(a.exam) || '9999').localeCompare(soon.get(b.exam) || '9999') || (KIND_RANK[a.kind] || 2) - (KIND_RANK[b.kind] || 2);
  }
  const itemsOn = (state, iso) => state.items.filter(it => it.date === iso && !it.gone).sort(itemOrder(state));

  // ---------- 没做完的顺延（每天早上 6 点以后第一次打开静修时） ----------
  /** 过去没做完的：考试还没到就挪到今天起最近的空档（不超过每天定的时间），挪不下的算没补上；考试过了的不再挪 */
  function rollover(state, now) {
    const today = studyDay(now);
    if (state.day === today) return null;
    const t0 = dayNo(today), out = { moved: [], missed: [] };
    const late = state.items.filter(it => !it.done && !it.gone && dayNo(it.date) < t0).sort((a, b) => a.date.localeCompare(b.date));
    const load = new Map();
    state.items.forEach(it => { const n = dayNo(it.date); if (n >= t0 && !it.gone) load.set(n, (load.get(n) || 0) + (it.done ? it.got : remaining(it))); });
    late.forEach(it => {
      const e = examOf(state, it.exam);
      const lastDay = e ? dayNo(e.date) - 1 : t0 + 6;
      if ((e && isOver(e, now)) || it.kind === 'last') { it.gone = 1; out.missed.push(it); return; }
      const need = remaining(it);
      for (let n = t0; n <= Math.min(lastDay, t0 + 6); n++) {
        const left = capacity(state, n, now) - (load.get(n) || 0);
        if (left < Math.min(need, 20)) continue;
        const min = Math.min(need, down5(left) || left);
        it.from = it.from || it.date; it.date = isoOf(n);
        it.min = it.got + min; load.set(n, (load.get(n) || 0) + min);
        out.moved.push(it); return;
      }
      it.gone = 1; out.missed.push(it);
    });
    state.day = today;
    state.flash = out.moved.length || out.missed.length ? { moved: out.moved.length, missed: out.missed.length } : null;
    state.items.sort(itemOrder(state));
    prune(state, now);
    return out;
  }
  /** 考完一个月以上的旧记录不留 */
  function prune(state, now) {
    const edge = dayNo(studyDay(now)) - 45;
    state.items = state.items.filter(it => dayNo(it.date) >= edge || (!it.done && !it.gone));
    tidyLinks(state);
  }

  // ---------- 静修完打勾 ----------
  /**
   * 一段静修结束（完成或提前结束）：记到对应的那一次复习上。从计划里点“开始”的按编号对上（links）；
   * 自己开始的，立愿里写了课程名、当天又正好有这门课的复习，也算。学满八成就打勾。返回记上的那一项，没有就返回 null
   */
  function credit(state, session, now) {
    if (!session || typeof session.id !== 'string' || state.seen.includes(session.id)) return null;
    const minutes = session.completed ? Number(session.minutes) || 0 : Math.floor((Number(session.elapsedMs) || 0) / MIN);
    const end = Number(session.finishedAt) || now;
    state.seen.push(session.id);
    if (state.seen.length > 300) state.seen.splice(0, state.seen.length - 300);
    if (minutes < 3) return null;
    let it = state.items.find(x => x.id === state.links[session.id]);
    if (!it && end >= state.at) {
      const target = key(session.target), day = studyDay(end);
      const hits = state.exams.filter(e => key(e.course).length >= 2 && target.includes(key(e.course))), long = Math.max(0, ...hits.map(e => key(e.course).length));
      const best = new Set(hits.filter(e => key(e.course).length === long).map(e => e.id));   // 几门都对得上的，认名字最长的（“高等数学（上）”不会记到“数学”上）
      it = state.items.find(x => best.has(x.exam) && x.date === day && !x.done && !x.gone);
    }
    if (!it) return null;
    it.got = Math.min(600, it.got + minutes);
    if (it.gone) delete it.gone;
    if (!it.done && it.got >= it.min * 0.8) it.done = end;
    return it;
  }
  function setDone(state, id, value, now) {
    const it = state.items.find(x => x.id === id);
    if (!it) return null;
    if (value) { it.done = now; delete it.gone; } else { it.done = 0; if (it.got >= it.min * 0.8) it.got = 0; }
    return it;
  }
  function moveItem(state, id, iso) {
    const it = state.items.find(x => x.id === id);
    if (!it || !validIso(iso) || it.date === iso) return null;
    it.date = iso; it.lock = 1; delete it.gone; delete it.from;
    state.items.sort(itemOrder(state));
    return it;
  }
  /** 今天的复习情况 */
  function todayView(state, now) {
    const list = itemsOn(state, studyDay(now));
    const open = list.filter(it => !it.done);
    return { list, done: list.length - open.length, total: list.length, left: open.reduce((s, it) => s + remaining(it), 0), next: open[0] || null };
  }

  // ---------- 导出 ----------
  const icsText = value => String(value || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  function fold(line) {   // 每行不超过 75 个字节，下一行开头空一格；不把一个汉字从中间切开
    const bytes = ch => (ch.codePointAt(0) < 0x80 ? 1 : ch.codePointAt(0) < 0x800 ? 2 : ch.codePointAt(0) < 0x10000 ? 3 : 4);
    let out = '', size = 0;
    for (const ch of line) { const n = bytes(ch); if (size + n > 73) { out += '\r\n '; size = 1; } out += ch; size += n; }
    return out;
  }
  const stamp = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const dateOnly = iso => iso.replace(/-/g, '');
  /** 日历文件：考试（带提前一天、提前两小时的提醒）＋ 每天的复习（全天事项） */
  function toIcs(state, now, options = {}) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//yunjian-lingtian//exam-plan//CN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:考试与复习计划', 'X-WR-TIMEZONE:Asia/Shanghai'];
    const event = (uid, body) => lines.push('BEGIN:VEVENT', `UID:${uid}@exam-plan`, `DTSTAMP:${stamp(now)}`, ...body, 'END:VEVENT');
    const alarm = (trigger, words) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(words)}`, `TRIGGER:${trigger}`, 'END:VALARM'];
    upcoming(state, now).forEach(e => {
      const body = [];
      if (validTime(e.start)) body.push(`DTSTART:${stamp(examStart(e))}`, `DTEND:${stamp(examEnd(e))}`);
      else body.push(`DTSTART;VALUE=DATE:${dateOnly(e.date)}`, `DTEND;VALUE=DATE:${dateOnly(addDays(e.date, 1))}`);
      body.push(`SUMMARY:${icsText('考试：' + e.course)}`);
      if (e.place) body.push(`LOCATION:${icsText(e.place)}`);
      if (e.note) body.push(`DESCRIPTION:${icsText(e.note)}`);
      body.push(...alarm('-P1D', `明天考${e.course}`));
      if (validTime(e.start)) body.push(...alarm('-PT2H', `两小时后考${e.course}`));
      event(e.id, body);
    });
    if (options.plan !== false) {
      const today = studyDay(now);
      state.items.filter(it => !it.done && !it.gone && it.date >= today).sort(itemOrder(state)).forEach(it => {
        const k = KINDS[it.kind] || KINDS.free;
        event(it.id, [`DTSTART;VALUE=DATE:${dateOnly(it.date)}`, `DTEND;VALUE=DATE:${dateOnly(addDays(it.date, 1))}`, 'TRANSP:TRANSPARENT',
          `SUMMARY:${icsText(`复习：${titleOf(state, it)}（${k.name} ${it.min} 分钟）`)}`, ...(k.tip ? [`DESCRIPTION:${icsText(k.tip)}`] : [])]);
      });
    }
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }
  function toText(state, now) {
    const today = studyDay(now), out = ['【考试安排】'];
    const list = upcoming(state, now);
    list.forEach(e => out.push(`${monthDay(e.date)} ${weekName(e.date)}${timeText(e) ? ' ' + timeText(e) : ''}  ${e.course}${e.place ? '  ' + e.place : ''}${e.note ? `（${e.note}）` : ''}  ${countdown(e, now).text}`));
    if (!list.length) out.push('没有还没考的考试');
    const todo = state.items.filter(it => !it.gone && it.date >= today).sort(itemOrder(state));
    if (todo.length) {
      out.push('', '【复习计划】');
      let day = '';
      todo.forEach(it => {
        if (it.date !== day) { day = it.date; out.push(`${monthDay(day)} ${weekName(day)}${day === today ? '（今天）' : ''}`); }
        out.push(`  ${it.done ? '[已完成]' : '[ ]'} ${titleOf(state, it)}  ${(KINDS[it.kind] || KINDS.free).name} ${it.min} 分钟`);
      });
    }
    return out.join('\n');
  }
  /** 换设备用的紧凑写法（再由页面压缩成一段文字） */
  const KIND_IDS = Object.keys(KINDS);
  function pack(state) {
    const base = state.exams.length ? Math.min(...state.exams.map(e => dayNo(e.date)), ...state.items.map(it => dayNo(it.date))) : 0;
    const index = new Map(state.exams.map((e, i) => [e.id, i]));
    return { v: 1, b: base, p: [state.prefs.max, state.prefs.off, state.prefs.dates, state.prefs.set], t: state.at,
      e: state.exams.map(e => [e.course, dayNo(e.date) - base, e.start, e.end, e.place, e.note, e.level, e.color]),
      i: state.items.map(it => [index.has(it.exam) ? index.get(it.exam) : -1, dayNo(it.date) - base, it.min, KIND_IDS.indexOf(it.kind), it.got, it.done ? 1 : 0, (it.lock ? 1 : 0) + (it.gone ? 2 : 0), it.exam ? 0 : it.title || '']) };
  }
  function unpack(raw, now) {
    if (!raw || raw.v !== 1 || !Array.isArray(raw.e) || !Array.isArray(raw.i) || !Number.isInteger(raw.b)) return null;
    const exams = raw.e.slice(0, LIMITS.exams).map(r => ({ id: newId('e'), course: r[0], date: safeIso(raw.b + Number(r[1])), start: r[2], end: r[3], place: r[4], note: r[5], level: r[6], color: r[7] }));
    const items = raw.i.slice(0, LIMITS.items).map(r => ({ id: newId('i'), exam: exams[r[0]] ? exams[r[0]].id : '', title: r[7] || '', date: safeIso(raw.b + Number(r[1])), min: r[2], kind: KIND_IDS[r[3]], got: r[4], done: r[5] ? now : 0, lock: r[6] & 1, gone: r[6] & 2 }));
    const p = Array.isArray(raw.p) ? raw.p : [];
    const state = sanitize({ v: 1, at: raw.t, up: now, exams, items, prefs: { max: p[0], off: p[1], dates: p[2], set: p[3] }, day: studyDay(now) }, now);
    return state.exams.length || state.items.length ? state : null;
  }
  const safeIso = n => (Number.isInteger(n) && n > 10957 && n < 47848 ? isoOf(n) : '');

  return { MIN, DAY, dayNo, isoOf, validIso, validTime, minutesOf, addDays, weekday, weekName, WEEK, monthDay, beijingDate, studyDay, at, clock, timeText,
    examStart, examEnd, isOver, countdown, bySoon, upcoming, LEVELS, KINDS, COLORS, LIMITS, newId, empty, sanitize, cleanExam, examOf, titleOf, colorOf, remaining, key,
    addExams, removeExam, clearOver, capacity, arrange, itemsOn, itemOrder, rollover, credit, setDone, moveItem, todayView, toIcs, toText, pack, unpack };
});
