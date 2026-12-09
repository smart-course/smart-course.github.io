/* 云间灵田 · 静修里的“考试计划”：把考试安排表认成一场场考试（阶段 374，2026-12-09）
 * 老师：“最好能一键上传考试时间以及安排表”。图片（拍照、截图）、Excel（.xlsx）、Word（.docx）、网页另存的 .xls、.csv、.txt 和粘贴的文字都能认。
 * 全部在这台设备的浏览器里做，文件和图片不上传：Excel、Word 自己解压读表格；图片文字识别用本站已有的 Tesseract.js（/js/vendor/tesseract/，
 * 工作台“上传校历”用的同一套），只在选了图片时才加载（约 4 MB，之后浏览器有缓存）。
 * 本文件也只在点“上传安排表”“粘贴文字”时才加载。认出来的结果交给 exam-panel.js 列成表，同学核对、改过以后再加入。
 *
 * 认的办法（各种来源最后都变成“表格”或“一行行文字”）：
 *   一、表格：找表头（课程名称、考试日期、考试时间、考场……各种叫法），按列取；合并的格子补齐；没有表头就按内容猜哪一列是什么；
 *       横着写日期、竖着写时段的课表式表格也认。
 *   二、文字：一行一场、“课程：……时间：……地点：……”、先写课程再写时间地点的几行一场，都认；日期写在上面一行的往下沿用。
 *   三、日期：2027-01-06、2027年1月6日、1月6日、1/6、20270106、第18周星期三（按校历推算）、下周三……没写年份的按离今天近的推算；
 *       写了星期几的和日期对一遍，对不上就提醒。
 *   四、图片：先把阴影刮平、歪的扶正（照片四边不齐的按表格外框拉正），找出表格线分成格子，一格一格认；没有表格线的整页认。
 */
(function (root, factory) {
  const node = typeof module !== 'undefined' && module.exports;
  const api = factory(node ? require('./exam-core.js') : root.FocusExamCore, root);
  if (node) module.exports = api;
  else root.FocusExamImport = api;
})(typeof window !== 'undefined' ? window : globalThis, function (C, global) {
  'use strict';

  // ========== 一、规整文字 ==========
  const DIGITS = '零一二三四五六七八九';
  function cnNum(text) {
    const t = String(text || '').replace(/〇/g, '零').replace(/两/g, '二');
    if (!t || /[^零一二三四五六七八九十]/.test(t)) return NaN;
    if (!t.includes('十')) return t.length === 1 ? DIGITS.indexOf(t) : Number(t.split('').map(c => DIGITS.indexOf(c)).join(''));
    const [a, b] = t.split('十');
    return (a ? DIGITS.indexOf(a) : 1) * 10 + (b ? DIGITS.indexOf(b) : 0);
  }
  const CN = '[零〇一二两三四五六七八九十]{1,3}';
  const MONTHS = 'janfebmaraprmayjunjulaugsepoctnovdec';
  /** 全角变半角，各种横线统一，中文数字的月日、点钟、第几周换成阿拉伯数字（星期几不动） */
  function norm(value) {
    let s = String(value == null ? '' : value).normalize('NFKC').replace(/\u00a0/g, ' ').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u301c\u223c]/g, '~')
      .replace(/[\u2600-\u27bf\ufe0f\u200d]|[\ud83c-\ud83e][\udc00-\udfff]/g, '  ');   // 表情符号
    const swap = (re, fn) => { s = s.replace(re, fn); };
    swap(/(\d{1,2}):(\d{2})\s*([ap])\.?m\b\.?/gi, (m, h, k, x) => `${(Number(h) % 12) + (/p/i.test(x) ? 12 : 0)}:${k}`);
    swap(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s*,?\s*(20\d{2})\b)?/gi, (m, d, a, y) => `${y ? y + '年' : ''}${MONTHS.indexOf(a.toLowerCase()) / 3 + 1}月${d}日`);
    swap(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?![\d:])(?:\s*,?\s*(20\d{2})\b)?/gi, (m, a, d, y) => `${y ? y + '年' : ''}${MONTHS.indexOf(a.toLowerCase()) / 3 + 1}月${d}日`);
    swap(new RegExp(`(${CN})月(${CN})([日号])`, 'g'), (m, a, b, c) => (Number.isNaN(cnNum(a)) || Number.isNaN(cnNum(b)) ? m : `${cnNum(a)}月${cnNum(b)}${c}`));
    swap(new RegExp(`第(${CN})(教学)?周`, 'g'), (m, a) => (Number.isNaN(cnNum(a)) ? m : `第${cnNum(a)}周`));
    swap(new RegExp(`(${CN})点(半|整|钟)?(?:(${CN})分)?`, 'g'), (m, a, b, c) => (Number.isNaN(cnNum(a)) ? m : `${cnNum(a)}点${b === '半' ? '半' : c ? cnNum(c) + '分' : ''}`));
    swap(new RegExp(`第(${CN})(?:[、,-]|至|到)?(${CN})?节`, 'g'), (m, a, b) => (Number.isNaN(cnNum(a)) ? m : `第${cnNum(a)}${b ? '-' + cnNum(b) : ''}节`));
    return s;
  }
  /** 图片认错的常见字，只在找日期、时间时用：数字中间的 O、l、I、一 */
  function fixDigits(s) {
    return s.replace(/([\d:.\-/年月日])\s*[Oo〇](?![A-Za-z])/g, '$10').replace(/(^|[^A-HJ-Za-km-z])[Oo〇](?=[\d:.\-/年月日])/g, '$10')
      .replace(/([\d:.\-/年月日\s]|^)[lI|\]](?=[\d:月日])/g, '$11').replace(/(\d)[lI|](?![A-Za-z])/g, '$11')
      .replace(/(\d)\s*一\s*(?=\d)/g, '$1-').replace(/(\d)\s*[:：]\s*(?=\d)/g, '$1:').replace(/(\d)\s*[.。]\s*(\d{2})\s*(?=[-~至到])/g, '$1.$2');
  }
  const HAN = /[一-龥]/;
  const squeeze = s => String(s || '').replace(/\s+/g, ' ').trim();

  // ========== 二、日期和时间 ==========
  // 校历上各学期第 1 周的周一（华政 2026—2027 学年，和工作台校历一致）：只写“第18周星期三”的按它推算；同学在核对页可以改
  const TERMS = [{ name: '秋季学期', monday: '2026-09-07', weeks: 20 }, { name: '春季学期', monday: '2027-02-22', weeks: 18 }, { name: '夏季学期', monday: '2027-06-28', weeks: 4 }];
  // 本校作息（每节 40 分钟）：只写“第3-4节”的按它推算
  const PERIODS = ['08:30', '09:15', '10:10', '10:55', '13:30', '14:15', '15:10', '15:55', '18:00', '18:45', '19:40', '20:25'];
  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => { const v = `${y}-${pad(m)}-${pad(d)}`; return C.validIso(v) ? v : ''; };
  const WEEKDAYS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7, 天: 7 };
  /** 没写年份：前后一年里挑离今天最近的（过去的按三倍远算，免得把下学期的认成去年） */
  function guessYear(m, d, now) {
    const today = C.dayNo(C.beijingDate(now)), y = Number(C.beijingDate(now).slice(0, 4));
    let best = '', cost = Infinity;
    [y - 1, y, y + 1].forEach(year => {
      const v = iso(year, m, d);
      if (!v) return;
      const gap = C.dayNo(v) - today, c = gap < 0 ? -gap * 3 : gap;
      if (c < cost) { cost = c; best = v; }
    });
    return best;
  }
  function termFor(now, terms) {
    const today = C.dayNo(C.beijingDate(now));
    return (terms || TERMS).find(t => today >= C.dayNo(t.monday) - 21 && today <= C.dayNo(t.monday) + t.weeks * 7) || (terms || TERMS).find(t => C.dayNo(t.monday) > today) || null;
  }
  /** 找一个日期。short：也认“1/6”“1.6”“01-06”（只在日期一栏或单独一格时用，免得把节次、分数当日期）；loose：光写“周五”的也认（最近的那个周五） */
  function findDate(raw, ctx, short, loose) {
    const s = fixDigits(norm(raw));
    let m, v;
    const weekMark = (/(?:星期|礼拜|周)\s*([一二三四五六日天])/.exec(s) || [])[1];
    const done = (date, how, hit) => ({ date, how, text: hit, weekday: weekMark ? WEEKDAYS[weekMark] : 0 });
    if ((m = /(20\d{2})\s*[-./年]\s*(\d{1,2})\s*[-./月]\s*(\d{1,2})\s*[日号]?/.exec(s)) && (v = iso(m[1], m[2], m[3]))) return done(v, 'full', m[0]);
    if ((m = /(?:^|\D)((20\d{2})(0[1-9]|1[0-2])([0-2]\d|3[01]))(?!\d)/.exec(s)) && (v = iso(m[2], m[3], m[4]))) return done(v, 'full', m[1]);
    if ((m = /(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/.exec(s)) && (v = guessYear(Number(m[1]), Number(m[2]), ctx.now))) return done(v, 'md', m[0]);
    if (short && (m = /(?:^|[^\d:.\-/])(\d{1,2})\s*[./-]\s*(\d{1,2})(?![\d:]|\s*[./节点时]|\s*周(?!\s*[一二三四五六日天]))/.exec(s)) && Number(m[1]) >= 1 && Number(m[1]) <= 12 && Number(m[2]) >= 1
      && (v = guessYear(Number(m[1]), Number(m[2]), ctx.now))) return done(v, 'md', m[0].replace(/^[^\d]/, ''));
    // “第18周星期三”“18周（周三）”；“12.28 周一”里的 28 不是周次
    if ((m = /(第\s*)?(\d{1,2})\s*(?:教学)?周([^\d一二三四五六日天]{0,6}(?:星期|礼拜|周))?\s*[(（]?\s*([一二三四五六日天])/.exec(s)) && (m[1] || m[3]) && !/[\d./:-]/.test(s[m.index - 1] || '')) {
      const term = ctx.monday ? { monday: ctx.monday, weeks: 30 } : termFor(ctx.now, ctx.terms), w = Number(m[2]);
      if (term && w >= 0 && w <= 30) return { ...done(C.addDays(term.monday, (w - 1) * 7 + WEEKDAYS[m[4]] - 1), 'week', m[0]), weekday: 0, week: w };
    }
    if ((m = /(大后天|后天|明天|今天|明日|今日|后日)/.exec(s))) return done(C.addDays(C.beijingDate(ctx.now), { 今天: 0, 今日: 0, 明天: 1, 明日: 1, 后天: 2, 后日: 2, 大后天: 3 }[m[1]]), 'rel', m[0]);
    if ((m = /(下下|下|本|这)(?:个)?(?:星期|礼拜|周)\s*([一二三四五六日天])/.exec(s))) {
      const today = C.beijingDate(ctx.now), monday = C.addDays(today, 1 - C.weekday(today));
      return { ...done(C.addDays(monday, ({ 下下: 14, 下: 7 }[m[1]] || 0) + WEEKDAYS[m[2]] - 1), 'rel', m[0]), weekday: 0 };
    }
    if (loose && (m = /(?:星期|礼拜|周)\s*([一二三四五六日天])/.exec(s))) {
      const today = C.beijingDate(ctx.now), ahead = (WEEKDAYS[m[1]] - C.weekday(today) + 7) % 7;
      return { ...done(C.addDays(today, ahead), 'rel', m[0]), weekday: 0 };
    }
    return null;
  }
  const hour = (h, mark) => {
    let n = Number(h);
    if (/下午|晚|午后|pm/i.test(mark || '') && n < 12) n += 12;
    else if (/中午/.test(mark || '') && n < 6) n += 12;
    else if (!mark && n >= 1 && n <= 6) n += 12;   // 没写上午下午的 1—6 点：考试不会在半夜
    return n;
  };
  const hm = (h, m) => { const n = Number(h), k = Number(m || 0); return n >= 0 && n <= 23 && k >= 0 && k <= 59 ? `${pad(n)}:${pad(k)}` : ''; };
  const MARK = '(上午|早上|中午|下午|午后|晚上|傍晚|晚|早|am|pm|AM|PM)?';
  const JOIN = '\\s*(?:-+|~+|至|到|一)\\s*';
  const R_COLON = new RegExp(`${MARK}\\s*(\\d{1,2}):(\\d{2})(?::\\d{2})?(?:(?:${JOIN}|\\s*(?=\\d{1,2}:\\d{2}))(上午|中午|下午|晚上|晚)?\\s*(\\d{1,2})[:.](\\d{2}))?`);
  const R_POINT = new RegExp(`${MARK}\\s*(\\d{1,2})\\s*[点时]\\s*(半|\\d{1,2})?\\s*分?(?:${JOIN}(上午|中午|下午|晚上|晚)?\\s*(\\d{1,2})\\s*[点时]\\s*(半|\\d{1,2})?\\s*分?)?`);
  const R_POINT2 = new RegExp(`${MARK}\\s*(\\d{1,2})${JOIN}(\\d{1,2})\\s*[点时](半)?`);
  const R_DOT = /(上午|中午|下午|晚上|晚)?\s*(\d{1,2})\.(\d{2})\s*(?:-+|~+|至|到)\s*(\d{1,2})\.(\d{2})/;
  const R_BARE = /(^|\D)([01]\d|2[0-3])([0-5]\d)\s*[-~.·:一至]{1,2}\s*([01]\d|2[0-3])([0-5]\d)(?!\d)/;
  const R_LOOSE = /(^|\D)(\d{1,2})\s*[:.&'’`,;·]{1,3}\s*([0-5]\d)\s*(?:[-~至到一]+|[.,:·]{1,2})\s*(\d{1,2})\s*[:.&'’`,;·]{1,3}\s*([0-5]\d)(?!\d)/;
  const R_NODE = /(?:^|[^\d])第?\s*(\d{1,2})\s*(?:(?:[-~,、]|至|到)\s*(\d{1,2})\s*)?(?:小)?节(?!\d)/;
  /** 找考试起止时间。认不出钟点但写了上午、下午、晚上的，half 里给出来 */
  function findTime(raw) {
    const s = fixDigits(norm(raw));
    let m;
    const lead = (/(上午|早上|中午|下午|晚上|傍晚)/.exec(s) || [])[1] || '';
    const make = (h1, m1, h2, m2, mark, mark2, hit) => {
      let start = hm(hour(h1, mark || lead), m1 === '半' ? 30 : m1), end = h2 !== undefined && h2 !== null && h2 !== '' ? hm(hour(h2, mark2 || mark || lead), m2 === '半' ? 30 : m2) : '';
      if (start && end && end <= start) { const later = hm(Number(end.slice(0, 2)) + 12, end.slice(3)); end = later > start ? later : ''; }
      return start ? { start, end, text: hit, half: lead } : null;
    };
    // 标点认坏了的“8&.30-10.30”“8.30.10:30”：起止都像样（七点到二十二点、半小时到五小时）才算
    const loose = () => {
      const x = R_LOOSE.exec(s), r = x && make(x[2], x[3], x[4], x[5], lead, '', x[0].slice(x[1].length));
      return r && r.end && r.start >= '07:00' && C.minutesOf(r.end) - C.minutesOf(r.start) >= 30 && C.minutesOf(r.end) - C.minutesOf(r.start) <= 300 ? r : null;
    };
    if ((m = R_COLON.exec(s))) { const r = make(m[2], m[3], m[5], m[6], m[1], m[4], m[0]); if (r) return r.end ? r : loose() || r; }
    if ((m = R_POINT2.exec(s))) { const r = make(m[2], 0, m[3], m[4], m[1], '', m[0]); if (r && r.end) return r; }
    if ((m = R_POINT.exec(s))) { const r = make(m[2], m[3], m[5], m[6], m[1], m[4], m[0]); if (r) return r; }
    if ((m = R_DOT.exec(s))) { const r = make(m[2], m[3], m[4], m[5], m[1], '', m[0]); if (r) return r; }
    if ((m = R_BARE.exec(s))) {   // 图片里冒号、短横没认出来的“0830.1030”：相隔半小时到五小时才算（“2026-2027 学年”不算）
      const a = hm(m[2], m[3]), b = hm(m[4], m[5]), gap = C.minutesOf(b) - C.minutesOf(a);
      if (a >= '07:00' && a <= '21:00' && gap >= 30 && gap <= 300) return { start: a, end: b, text: m[0].replace(/^\D/, ''), half: lead };
    }
    if ((m = loose())) return m;
    if ((m = R_NODE.exec(s)) && PERIODS[m[1] - 1]) {
      const a = PERIODS[m[1] - 1], b = PERIODS[(m[2] || m[1]) - 1];
      if (b) { const t = C.minutesOf(b) + 40; return { start: a, end: hm(Math.floor(t / 60), t % 60), text: m[0].replace(/^[^\d第]/, ''), half: lead, period: true }; }
    }
    return lead ? { start: '', end: '', text: lead, half: lead } : null;
  }

  // ========== 三、课程名、地点、备注 ==========
  const KIND_WORDS = /(半开卷|闭卷|开卷|机考|上机|口试|随堂考试|随堂考查|随堂考|随堂|课程论文|线上考试|线上|补考|缓考|重修)/;
  const SEAT = /座(?:位|次)?号?\s*[::]?\s*(?:第\s*)?([A-Za-z]?\d{1,3})(?!\d)/;
  const PLACE_LABEL = /(?:考试地点|考试教室|考试考场|地\s*点|考\s*场|教\s*室|考点)\s*[::]\s*([^\s,，;；。|]+(?:\s[A-Za-z]?-?\d{2,4}(?!\d))?)/;
  const PLACES = [/(?:[一-龥]{1,6}校区\s*)?[一-龥A-Za-z]{0,8}(?:楼|教学?楼|馆|厅|堂|院|栋|座|教)\s*[东南西北中]?\s*(?:第?\d?层)?\s*[A-Za-z]?-?\d{2,4}(?:[A-Za-z]|室|教室|阶梯)?/,
    /\d{3,4}(?:教室|室)|(?:[一-龥]{0,6})(?:体育馆|图书馆|操场|田径场|机房|报告厅|礼堂|实验室)\d{0,4}/, /[A-Z]{1,2}-?\d{3,4}(?:室)?/g];
  /** 文字里像地点的一段（楼名＋房号、体育馆、A101……）；A101 这种前后不能还连着字母数字（免得把课程代码当教室） */
  function findPlace(value) {
    const s = norm(value);
    for (const re of PLACES) {
      if (!re.global) { const m = re.exec(s); if (m) return m[0].trim(); continue; }
      re.lastIndex = 0;
      for (let m; (m = re.exec(s));) if (!/[A-Za-z0-9]/.test(s[m.index - 1] || '') && !/[A-Za-z0-9.]/.test(s[m.index + m[0].length] || '')) return m[0].trim();
    }
    return '';
  }
  // 只写了楼名、没有房号的（“明理楼”）：单独成词、旁边另有课程时才当地点
  const BUILDING = /^(?:[一-龥]{1,6}校区)?[一-龥]{0,6}(?:楼|馆|操场|田径场|运动场|球场|教室|机房|报告厅|礼堂)$/;
  const JUNK = /^(正常|无|否|是|暂无|--?|\/|—|待定|期末考试|期末|考试|统考|考查|必修|选修|公共课|专业课|本科|详见.*)$/;
  /** 课程名收拾干净：去书名号、行首编号、课程代码、结尾的教学班号 */
  function cleanCourse(raw) {
    let s = squeeze(String(raw || '').replace(/[《》〈〉“”"]/g, '').replace(/[|｜]/g, ' '));
    s = s.replace(/^(?:考试)?(?:课程名称|课程|科目)\s*[:：]\s*/, '').replace(/^[(（]?\d{1,2}[)）.、．]\s*/, '').replace(/^\[[^\]]*\]\s*/, '');
    s = s.replace(/^(?:的|要|会|是|在|有)?(?:期末|期中)?考(?![试古核研察勤证])(?=[一-龥]{2})/, '').replace(/^的(?=[一-龥]{2})/, '');
    s = s.replace(/^\d{1,3}\s+(?=[A-Za-z一-龥])/, '').replace(/^[A-Za-z]{2,}[A-Za-z0-9._-]*\d[A-Za-z0-9._-]*\s+(?=.*[一-龥])/, '').replace(/^\d{5,}[A-Za-z0-9.-]*\s*/, '').replace(/([一-龥）)])\s+\d\.\d$/, '$1');
    s = s.replace(/\s*[[(（【][A-Za-z]*\d[A-Za-z0-9._-]{2,}[\])）】]\s*$/, '').replace(/[\s,，;；:：、。·|/_-]+$/, '').replace(/^[\s,，;；:：、。·|/_-]+/, '');
    if (HAN.test(s)) s = s.replace(/\s*\(\s*/g, '（').replace(/\s*\)\s*/g, '）').replace(/([一-龥）])\s+(?=[一-龥（])/g, '$1');
    return s.slice(0, 40).trim();
  }
  // 图片里的 A101 常认成 Al01、Al101：字母后面的 l 是多出来的或是 1；本校“韬奋楼”的“韬”字识别程序不认得
  const fixRoom = s => s.replace(/[一-龥]奋楼/g, x => (/^[勤振兴]/.test(x) ? x : '韬奋楼')).replace(/([A-Z])[lI|](\d{3})(?!\d)/g, '$1$2').replace(/([A-Z])[lI|](\d{2})(?!\d)/g, '$11$2').replace(/([A-Z])[oO](\d)/g, '$10$2');
  const cleanPlace = raw => fixRoom(tidyPlace(raw));
  const tidyPlace = raw => squeeze(String(raw || '').replace(/^(?:考试地点|考场|地点|教室)\s*[:：]\s*/, '').replace(/^[在于到](?=[一-龥])/, '')).replace(/([一-龥])\s+(?=[一-龥A-Za-z0-9])/g, '$1').replace(/[,，;；。、]+$/, '').slice(0, 40);
  const looksCourse = s => {
    const t = cleanCourse(s);
    return t.length >= 2 && t.length <= 30 && (HAN.test(t) || /^[A-Za-z][A-Za-z &+#.-]{2,}$/.test(t)) && !JUNK.test(t)
      && !/^(序号|课程|科目|日期|时间|地点|考场|座位|备注|考试|上午|下午|晚上|周[一二三四五六日天]|星期[一二三四五六日天])/.test(t) && !/(?:老师|教师|学院|班级?|[一-龥]楼)$|校区/.test(t) && !/^[一-龥]{1,4}\d{4}/.test(t);
  };
  function notesOf(parts) {
    const out = [];
    parts.forEach(p => {
      const t = squeeze(p);
      if (!t || JUNK.test(t)) return;
      if (!out.includes(t)) out.push(t);
    });
    return out.join(' · ').slice(0, 60);
  }

  // ========== 四、一场考试 ==========
  /** 收拾成一行，顺便写上要同学留意的地方 */
  function make(fields, ctx) {
    const course = cleanCourse(fields.course);
    const d = fields.d || null, t = fields.t || null, warn = [];
    const row = { course, date: d ? d.date : '', start: t ? t.start : '', end: t ? t.end : '', place: cleanPlace(fields.place), klass: squeeze(fields.klass).slice(0, 60), note: '', warn, how: d ? d.how : '' };
    if (d && d.how === 'week') row.week = d.week;
    row.note = notesOf([fields.type && KIND_WORDS.test(fields.type) ? KIND_WORDS.exec(fields.type)[1] : '', fields.seat ? '座位 ' + fields.seat : '', t && !t.start && t.half ? t.half : '', fields.note]);
    if (!course) warn.push('没认出课程名，请补上');
    if (!row.date) warn.push('没认出日期，请补上');
    else {
      if (C.dayNo(row.date) < C.dayNo(C.beijingDate(ctx.now))) warn.push('这一天已经过去了，核对一下日期和年份');
      if (d.weekday && C.weekday(row.date) !== d.weekday) warn.push(`写的是周${C.WEEK[d.weekday - 1]}，但${C.monthDay(row.date)}是${C.weekName(row.date)}，核对一下日期`);
      if (d.how === 'week') warn.push(`只写了第${d.week}周，日期是按校历推算的，核对一下`);
    }
    if (fields.borrowed) warn.push('这一行没写日期，按上一行的算，核对一下');
    if (fields.unsure) warn.push('图片这里不太清楚，核对一下');
    return row;
  }
  /** 同一门课同一时间只留一行（几个考场的把考场并在一起），按日期排 */
  function finish(rows) {
    const out = [];
    rows.filter(r => r.course || r.date).forEach(r => {
      const same = out.find(x => x.course && C.key(x.course) === C.key(r.course) && x.date === r.date && x.start === r.start);
      if (!same) { out.push(r); return; }
      if (r.place && r.place !== same.place) {
        if (same.klass !== r.klass) { out.push(r); return; }   // 各班考场不同：分开列，让同学挑自己的
        if (!same.place.includes(r.place)) same.place = same.place ? `${same.place}、${r.place}`.slice(0, 40) : r.place;
      }
      if (!same.note) same.note = r.note;
    });
    return out.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.start || '99').localeCompare(b.start || '99'));
  }

  // ========== 五、表格 ==========
  // 表头的各种叫法（顺序有讲究：先认“座位”再认“考场”，先认要跳过的“课程代码”再认“课程”）
  const HEADS = [
    ['seat', /座位|座号|座次/],
    ['skip', /序号|编号|^no\.?$|代码|课程号|课序|学分|学时|监考|教师|老师|人数|学号|姓名|学院|部门|单位|联系|电话|考官|巡考/i],
    ['klass', /班级|教学班|专业|年级|对象|考生/],
    ['course', /^(?:考试)?(?:课程|科目)(?:名称|名)?$|课程名称|考试科目|考试课程|科目名称|^名称$|^课名$|^考试名称$/],
    ['campus', /^(?:所在|考试)?校区$/],
    ['building', /^(?:考试)?(?:教学)?楼(?:宇|栋|名|号)?$/],
    ['place', /考场|地点|教室|地址|场地|考点/],
    ['week', /^(?:教学)?周次?$|^星期$|^周几$|^星期几$/],
    ['date', /日期|^日子$|^月日$/],
    ['end', /(?:结束|截止|终止)(?:时间|时刻)?$/],
    ['start', /^(?:考试)?(?:开始|起始|开考)(?:时间|时刻)?$/],
    ['time', /时间|时段|场次|节次|考试安排|^安排$|几点/],
    ['type', /方式|形式|类型|类别|性质|考核/],
    ['note', /备注|说明|要求|情况/],
  ];
  function headOf(cell) {
    // 图片常认错的近形字（日其、时问、地占、考扬）先改回来
    const s = norm(cell).replace(/[\s()（）:：*]/g, '').replace(/日[其朋斯]/, '日期').replace(/时[问闻]/, '时间').replace(/地[占当]/, '地点').replace(/考[扬杨]/, '考场').replace(/课[裎桯]/, '课程');
    if (!s || s.length > 12 || /\d{2,}/.test(s)) return '';
    const hit = HEADS.find(([, re]) => re.test(s));
    return hit ? hit[0] : '';
  }
  /** 一行是不是表头：认得出两种以上的列，其中有课程，或者有日期／时间 */
  function headRow(row) {
    const map = {}, seen = new Set();
    row.forEach((cell, c) => { const k = headOf(cell); if (k && k !== 'skip' && !(k in map)) map[k] = c; if (k) seen.add(k); });
    return seen.size >= 2 && ('course' in map || 'date' in map || 'time' in map || 'start' in map) ? map : null;
  }
  /** 没有表头：按每一列的内容猜 */
  function guessColumns(rows) {
    const width = Math.max(...rows.map(r => r.length)), score = [];
    const ctx = { now: Date.now() };
    for (let c = 0; c < width; c++) {
      const cells = rows.map(r => String(r[c] || '').trim()).filter(Boolean);
      const rate = fn => (cells.length ? cells.filter(fn).length / rows.length : 0);
      score.push({ c, date: rate(x => findDate(x, ctx, true)), time: rate(x => { const t = findTime(x); return t && (t.start || t.half); }), place: rate(x => findPlace(x)),
        course: rate(x => looksCourse(x) && !findDate(x, ctx) && !findPlace(x)), len: cells.reduce((s, x) => s + x.length, 0) / Math.max(1, cells.length), kinds: new Set(cells).size });
    }
    const map = {};
    const best = (k, min, skip) => score.filter(x => !Object.values(skip || {}).includes(x.c) && x[k] >= min).sort((a, b) => b[k] - a[k] || b.kinds - a.kinds || b.len - a.len)[0];
    const d = best('date', 0.4); if (d) map.date = d.c;
    const t = best('time', 0.4, map) || (d && d.time >= 0.4 ? d : null); if (t) map.time = t.c;
    const p = best('place', 0.4, map); if (p) map.place = p.c;
    const k = score.filter(x => !Object.values(map).includes(x.c) && x.course >= 0.4).sort((a, b) => b.course * b.kinds - a.course * a.kinds || b.len - a.len)[0];
    if (k) map.course = k.c;
    return 'course' in map && ('date' in map || 'time' in map) ? map : null;
  }
  const cellAt = (row, c) => (c === undefined ? '' : squeeze(row[c]));
  /** 横着写日期（或上午下午）的课表式表格：格子里直接写课程 */
  function matrixRows(rows, ctx) {
    for (let h = 0; h < Math.min(4, rows.length - 1); h++) {
      const top = rows[h].map((x, c) => (c === 0 ? null : findDate(x, ctx, true)));
      const slots = rows[h].map((x, c) => (c === 0 ? null : findTime(x)));
      const across = top.filter(Boolean).length >= 2, down = !across && slots.filter(t => t && (t.start || t.half)).length >= 2;
      if (!across && !down) continue;
      const out = [];
      rows.slice(h + 1).forEach(row => {
        const side = across ? findTime(row[0]) : findDate(row[0], ctx, true);
        if (!side) return;
        row.forEach((cell, c) => {
          if (c === 0 || !String(cell || '').trim()) return;
          const d = across ? top[c] : side, t = across ? side : slots[c];
          if (!d) return;
          const lines = String(cell).split(/\n|[;；]/).map(squeeze).filter(Boolean);
          const own = findTime(cell);
          const place = findPlace(cell);
          const course = lines.find(x => looksCourse(x.replace(place, '')));
          if (course) out.push(make({ course: course.replace(place, ''), d, t: own && own.start ? own : t, place, type: cell }, ctx));
        });
      });
      if (out.length >= 2) return out;
    }
    return [];
  }
  /** 一张表 → 一场场考试。rows：二维数组（合并的格子已经补齐）；unsure(r, c) 这一格是不是没认清 */
  function fromTable(rows, ctx, unsure) {
    const table = rows.map(r => Array.from(r, x => String(x == null ? '' : x).replace(/[ \t]+/g, ' ').trim()));
    let map = null, from = 0;
    for (let i = 0; i < Math.min(12, table.length); i++) {
      const m = headRow(table[i]);
      if (m) { map = m; from = i + 1; const next = table[i + 1] && headRow(table[i + 1]); if (next && Object.keys(next).length >= Object.keys(m).length) { map = next; from = i + 2; } break; }
    }
    if (!map || !('course' in map)) {
      const grid = matrixRows(table, ctx);
      if (grid.length) return grid;
    }
    if (map && !('course' in map)) {   // 有表头但没写“课程”：猜课程那一列
      const g = guessColumns(table.slice(from));
      if (g && 'course' in g) map.course = g.course; else map = null;
    }
    const guessed = !map;
    if (!map) { map = guessColumns(table); from = 0; }
    if (!map) return [];
    // 表头有几列没认出来（图片认错字、叫法特别）：按内容补
    if (!('date' in map) || !('place' in map) || (!('time' in map) && !('start' in map))) {
      const used = new Set(Object.values(map)), body = table.slice(from).filter(r => r.filter(Boolean).length > 1), width = Math.max(0, ...body.map(r => r.length));
      const share = (c, fn) => body.filter(r => fn(String(r[c] || ''))).length / Math.max(1, body.length);
      for (let c = 0; c < width; c++) {
        if (used.has(c) || headOf(table[from - 1] && table[from - 1][c]) === 'skip') continue;
        if (!('date' in map) && share(c, x => findDate(x, ctx, true)) >= 0.5) { map.date = c; used.add(c); } else if (!('time' in map) && !('start' in map) && share(c, x => (findTime(x) || {}).start) >= 0.5) { map.time = c; used.add(c); } else if (!('place' in map) && share(c, x => findPlace(x)) >= 0.5) { map.place = c; used.add(c); }
      }
    }
    const out = [];
    let carry = { d: null, t: null };
    for (let r = from; r < table.length; r++) {
      const row = table[r], filled = row.filter(Boolean);
      if (!filled.length) continue;
      const again = headRow(row);
      if (again && 'course' in again && !findDate(row.join(' '), ctx)) { map = again; continue; }   // 中间又来一行表头
      if (new Set(filled).size === 1) { const d = findDate(filled[0], ctx, true), t = findTime(filled[0]); if (d) carry = { d, t: t && t.start ? t : null }; continue; }   // 整行合并的小标题（如“1月6日 上午”）
      const course = cellAt(row, map.course);
      const dateText = [cellAt(row, map.date), cellAt(row, map.week)].filter(Boolean).join(' ');
      // 开始、结束时间分两列写的，拼成一段（后一格若也带日期，只取钟点）
      const ends = 'start' in map ? [cellAt(row, map.start), (cellAt(row, map.end).match(/\d{1,2}[:：]\d{2}/) || [''])[0]].filter(Boolean).join('-') : '';
      const timeText = ends || cellAt(row, map.time);
      let d = (dateText && findDate(dateText, ctx, true)) || (timeText && findDate(timeText, ctx, false)) || null;
      let t = (timeText && findTime(timeText)) || (dateText && findTime(dateText)) || null;
      if (d && t && !t.start && timeText) { const again2 = findTime(timeText.replace(d.text, ' ')); if (again2 && again2.start) t = again2; }
      if (d && !d.weekday) { const w = /(?:星期|礼拜|周)\s*([一二三四五六日天])/.exec(`${dateText} ${timeText}`); if (w && d.how !== 'week' && d.how !== 'rel') d = { ...d, weekday: WEEKDAYS[w[1]] }; }
      const own = !!d;
      if (!d) d = row.reduce((found, cell) => found || findDate(cell, ctx, false), null);
      if (!d && !dateText && (!timeText || (t && t.start))) d = carry.d;   // 日期空着：沿用上一行的（写了但没认出来的不沿用，免得填错）
      if (!t && !timeText && !dateText) t = carry.t;
      if (own) carry = { d, t: t || null };
      if (!looksCourse(course)) continue;
      if (!d && !(t && t.start) && (guessed || (!dateText && !timeText))) continue;   // 没日期没时间：多半是认坏的表头、小计，不当考试
      const campus = cellAt(row, map.campus), room = cellAt(row, map.place), building = cellAt(row, map.building), place = building && room && !room.includes(building) ? building + room : room || building;
      const seat = cellAt(row, map.seat), unclear = unsure ? ['course', 'date', 'time', 'place'].some(k => k in map && unsure(r, map[k])) : false;
      out.push(make({ course, d, t, place: campus && place && !place.includes(campus) ? campus + place : place || campus, seat: /^[A-Za-z]?\d{1,3}$/.test(seat) ? seat : '', type: cellAt(row, map.type),
        note: cellAt(row, map.note), klass: cellAt(row, map.klass), unsure: unclear }, ctx));
    }
    return out;
  }

  // ========== 六、一行行的文字 ==========
  /** 一行分成几格：有制表符的按制表符（空格子占位），没有的按竖线、两个以上空格 */
  const split = line => {
    if (line.includes('\t')) { const cells = line.split('\t').map(x => x.trim()); while (cells.length && !cells[cells.length - 1]) cells.pop(); return cells; }
    const cells = line.split(/\s*[|｜]\s*|\s{2,}|　+/).map(x => x.trim()).filter(Boolean);
    // 图片认的表头常把两格连在一起（“序号 课程代码”）：每个词都是表头就再分开
    return cells.flatMap(x => { const words = x.split(/[\s”“"'、,，]+/).filter(Boolean); return words.length > 1 && words.every(w => headOf(w)) ? words : [x.replace(/^[”“"']+|[”“"']+$/g, '').trim()]; }).filter(Boolean);
  };
  const TITLE = /(安排表|考试安排|时间表|一览表|学年|学期|注意事项|温馨提示|考试须知|请携带|请同学|各位同学|共\s*\d+\s*[条门场]|^第\s*\d+\s*页)/;
  const NOISE = /(请(?:同学|各位|携带|大家|务必|相互|提前|考生)|携带.{0,8}证|办公室|教务处|教务科|特此通知|通知如下|转告|监考)/;
  const SKIP_LABEL = /^(?:序号|课程代码|课程号|学分|任课教师|教师|监考(?:教师|老师)?|学号|姓名|班级|人数|学院|考试状态|状态)\s*[:：]/;
  /** 从一行里抽出日期、时间、地点、座位、方式，剩下的当课程 */
  function peel(line, ctx, opts = {}) {
    let s = norm(line);
    const out = { d: null, t: null, place: '', seat: '', type: '', course: '', note: '' };
    const cut = text => { if (text) s = s.replace(text, '  '); };
    let m;
    if ((m = /(?:课程名称|考试课程|考试科目|课程|科目)\s*[::]\s*([^\t|;；]+?)(?=\s{2,}|\t|[;；|]|\s*(?:考试|日期|时间|地点|考场|座位)|$)/.exec(s))) { out.course = m[1]; cut(m[0]); }
    if ((m = /《([^》]{2,30})》/.exec(s)) && !out.course) { out.course = m[1]; cut(m[0]); }
    if ((m = SEAT.exec(s))) { out.seat = m[1]; cut(m[0]); }
    if ((m = PLACE_LABEL.exec(s))) { out.place = m[1]; cut(m[0]); }
    const fixed = fixDigits(s);
    out.d = findDate(fixed, ctx, opts.short, opts.loose);
    out.t = findTime(out.d ? fixed.replace(out.d.text, '  ') : fixed);
    // “今天、明天、周五”这种口语日期：还得写了考什么或者几点，才当考试（免得把闲话认成考试）
    if (out.d && out.d.how === 'rel' && !/[考测试]|exam/i.test(fixed) && !(out.t && out.t.start)) out.d = null;
    s = fixed;
    if (out.d) cut(out.d.text);
    if (out.t) cut(out.t.text);
    s = s.replace(/\(?\s*第?\s*(?:\d{1,2}\s*[-~至,、]\s*)?\d{1,2}\s*(?:教学)?周\s*\)?/g, '  ').replace(/[(（]?\s*(?:星期|礼拜|周)\s*[一二三四五六日天]\s*[)）]?/g, '  ');
    if (!out.place && (m = findPlace(s))) { out.place = m; cut(m); }
    if ((m = KIND_WORDS.exec(s))) { out.type = m[1]; cut(m[0]); }
    s = s.replace(/(上午|下午|晚上|中午|早上)/g, '  ').replace(/(考试日期|考试时间|考试地点|考试|日期|时间|地点|考场|座位号?|备注|方式)\s*[::]?/g, '  ').replace(/[(（]\s*[)）]/g, '  ');
    if (!out.course) {
      const parts = s.split(/\s{2,}|\t|[,，;；。|]/).map(x => x.replace(/^[\s:：、.\-~()（]+|[\s:：、.\-~（(]+$/g, '')).filter(Boolean);
      parts.forEach((x, i) => {   // “政治经济学 明理楼”：楼名分出来当地点
        if (out.place || !x) return;
        const tail = /^(.{2,}?)\s+(\S+)$/.exec(x);
        if (tail && (BUILDING.test(tail[2]) || /^[A-Z]?\d{3,4}$/.test(tail[2])) && looksCourse(tail[1])) { out.place = tail[2]; parts[i] = tail[1]; } else if (BUILDING.test(x) && parts.some((y, k) => k !== i && looksCourse(y))) { out.place = x; parts[i] = ''; }
      });
      out.course = parts.filter(looksCourse).sort((a, b) => rank(b) - rank(a))[0] || '';
      if (!out.course && out.place && (m = /^(.{2,}?)((?:[一-龥]{2}|第?[一二三四五六七八九十\d]{1,2}教学|教学)楼.*)$/.exec(out.place)) && looksCourse(m[1])) { out.course = m[1]; out.place = m[2]; }   // 连着写、没有空格的
      out.rest = parts.filter(Boolean);
    }
    return out;
  }
  const rank = s => (/(学|论|法|史|数学|英语|物理|化学|会计|金融|经济|管理|概论|原理|基础|导论|实务|统计|体育|思想|写作|设计|分析|编程|计算机)/.test(s) ? 10 : 0) + Math.min(8, s.length) - (/^[一-龥]{2,3}$/.test(s) ? 2 : 0);
  function fromLines(lines, ctx) {
    let list = lines.map(x => String(x || '').replace(/\r/g, '').replace(/\u3000/g, '  ')).filter(x => x.trim());
    if (!list.length) return [];
    // 6.1 有表头、每行按制表符或大空格分开：当表格
    const grid = list.map(split);
    const h = grid.findIndex(r => r.length >= 2 && headRow(r));
    if (h >= 0) {
      const width = grid[h].length, tabs = list[h].includes('\t');
      if (tabs) grid.forEach((r, i) => { if (i > h && list[i].includes('\t')) while (r.length < width) r.push(''); });   // 结尾的空格子补上
      const same = grid.slice(h + 1).filter(r => r.length === width).length;
      if (same >= Math.max(1, (grid.length - h - 1) * 0.5)) {
        const rows = fromTable([grid[h], ...grid.slice(h + 1).map(r => (r.length === width ? r : spread(r, grid[h], ctx)))], ctx);
        if (rows.filter(r => r.date && r.course).length) return rows;
      }
      list = list.filter((x, i) => i !== h);
    } else if (grid.filter(r => r.length >= 3).length >= Math.max(2, grid.length * 0.6)) {
      const rows = fromTable(grid.filter(r => r.length >= 3), ctx);
      if (rows.filter(r => r.date && r.course).length >= Math.max(1, grid.length * 0.5)) return rows;
    }
    // 6.2 手机上复制的表格：表头一格一行，后面也是一格一行
    const heads = [];
    let hs = list.findIndex(x => headOf(x));
    if (hs >= 0) { for (let i = hs; i < list.length && headOf(list[i]); i++) heads.push(list[i].trim()); }
    if (heads.length >= 3 && (list.length - hs - heads.length) % heads.length === 0 && list.length - hs - heads.length > 0) {
      const body = list.slice(hs + heads.length), rows = [heads];
      for (let i = 0; i < body.length; i += heads.length) rows.push(body.slice(i, i + heads.length));
      const got = fromTable(rows, ctx);
      if (got.filter(r => r.date && r.course).length) return got;
    }
    // 6.3 一行一行往下读：课程、日期、时间、地点可以在同一行，也可以分在几行
    const out = [];
    let cur = null, head = { d: null, t: null };
    const flush = () => {
      if (cur && cur.course && (cur.d || (cur.t && cur.t.start))) { out.push(make({ ...cur, d: cur.d || head.d, t: cur.t || (cur.d ? null : head.t) }, ctx)); }
      cur = null;
    };
    let seatNext = false;
    list.forEach(raw => {
      raw.split(/[;；]/).map(x => x.trim()).filter(Boolean).forEach(line => {
        if (seatNext && cur && /^[A-Za-z]?\d{1,3}$/.test(line)) { cur.seat = line; seatNext = false; return; }   // 手机上复制的：“座位号”一行，号码一行
        seatNext = /^座(?:位|次)?号?\s*[:：]?$/.test(line);
        if (seatNext || SKIP_LABEL.test(line)) return;
        const known = (cur && cur.d) || head.d, day = /(?:星期|礼拜|周)\s*([一二三四五六日天])/.exec(line);
        // 光写“周五”：前面没有日期，或者前面的日期不是周五，才按最近的周五算
        const p = peel(line, ctx, { short: /^\s*\d{1,2}[./]\d{1,2}\b/.test(line), loose: !known || (!!day && C.weekday(known.date) !== WEEKDAYS[day[1]]) });
        if (TITLE.test(line) && !p.d && !(p.t && p.t.start)) return;
        if (NOISE.test(line) && !(p.t && p.t.start)) return;   // 通知里的套话、落款
        const hasTime = p.d || (p.t && (p.t.start || p.t.half));
        if (p.course && hasTime) {   // 一行齐全
          flush();
          cur = { course: p.course, d: p.d || head.d, t: p.t || head.t, place: p.place, seat: p.seat, type: p.type, borrowed: !p.d && !!head.d && head.soft };
          if (p.d) head = { d: p.d, t: null, soft: true };   // 下一行没写日期就沿用，但提醒核对
          return;
        }
        if (p.course) {   // 只有课程（可能带地点）：新的一场
          if (cur && !cur.d && !cur.t && !cur.place && (!head.d || head.soft)) { cur.course = p.course; cur.place = p.place; return; }   // 前一行多半是标题
          flush();
          cur = { course: p.course, d: null, t: null, place: p.place || (head.soft ? '' : head.place) || '', seat: p.seat, type: p.type };
          if (head.d && !head.soft) { cur.d = head.d; cur.t = head.t; cur.lent = true; }   // 上面有单独一行日期的，才直接用它
          head.place = '';
          return;
        }
        if (hasTime) {
          // 这一行的日期、时间是上一门课的，还是下一门课的开头？上一门还没有日期（或只借了上面通知的日期、还没有时间地点）就给它；已经齐了就是新的一场
          const start = p.t && p.t.start, takes = cur && (p.d ? !cur.d || (cur.lent && !cur.t && !cur.place && start) : !(cur.t && cur.t.start));
          if (takes) { if (p.d) cur.d = p.d; if (p.t && (p.t.start || !cur.t)) cur.t = p.t; cur.lent = false; if (p.place && !cur.place) cur.place = p.place; if (p.seat) cur.seat = p.seat; if (p.type) cur.type = p.type; return; }
          flush();
          head = { d: p.d || head.d, t: p.t && (p.t.start || p.t.half) ? p.t : null, soft: !p.d && head.soft, place: p.place };   // 单独一行日期：给下面几行用
          return;
        }
        if (cur) { if (p.place && !cur.place) cur.place = p.place; if (p.seat && !cur.seat) cur.seat = p.seat; if (p.type && !cur.type) cur.type = p.type; } else if (p.place && head.d) head.place = p.place;   // 日期、时间、地点写在课程前面的
      });
    });
    flush();
    return out;
  }
  /** 一行的格数和表头对不上（图片认的文字常少一格）：按内容放进对应的列 */
  function spread(cells, head, ctx) {
    const kinds = head.map(headOf), row = head.map(() => ''), rest = [];
    cells.forEach(cell => {
      const put = k => { const i = kinds.findIndex((x, n) => x === k && !row[n]); if (i >= 0) { row[i] = cell; return true; } return false; };
      const d = findDate(cell, ctx, true), t = findTime(cell);
      if (d && (put('date') || put('time'))) return;
      if (t && t.start && (put('time') || put('date'))) return;
      if (findPlace(cell) && put('place')) return;
      if (/^[A-Za-z]?\d{1,3}$/.test(cell) && kinds.includes('seat') && cells.indexOf(cell) > 1 && put('seat')) return;
      if (KIND_WORDS.test(cell) && put('type')) return;
      rest.push(cell);
    });
    const c = rest.filter(looksCourse).sort((a, b) => rank(b) - rank(a))[0];
    const i = kinds.indexOf('course');
    if (c && i >= 0) row[i] = c;
    return row;
  }

  // ========== 七、Excel、Word、网页表格、文本文件 ==========
  const fail = (code, message) => { const e = new Error(message); e.code = code; throw e; };
  /** 解压一段（deflate）：浏览器自带的优先；旧浏览器（如 iOS 16.4 以前）用自己写的 */
  async function inflate(data) {
    if (typeof DecompressionStream === 'function') {
      try { return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch (_) { /* 不认 deflate-raw：往下走 */ }
    }
    return inflateJs(data);
  }
  function inflateJs(src) {
    let out = new Uint8Array(Math.max(1024, src.length * 4)), n = 0, at = 0, bits = 0, hold = 0;
    const need = size => { if (n + size > out.length) { const bigger = new Uint8Array(Math.max(out.length * 2, n + size)); bigger.set(out.subarray(0, n)); out = bigger; } };
    const take = count => { while (bits < count) { if (at >= src.length) fail('zip', '文件不完整'); hold |= src[at++] << bits; bits += 8; } const v = hold & ((1 << count) - 1); hold >>>= count; bits -= count; return v; };
    const table = lengths => { const count = new Uint16Array(16), symbols = new Uint16Array(lengths.length), offs = new Uint16Array(16); lengths.forEach(l => { count[l]++; }); count[0] = 0; for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + count[i - 1]; lengths.forEach((l, i) => { if (l) symbols[offs[l]++] = i; }); return { count, symbols }; };
    const read = t => { let code = 0, first = 0, index = 0; for (let l = 1; l <= 15; l++) { code |= take(1); const c = t.count[l]; if (code - c < first) return t.symbols[index + (code - first)]; index += c; first = (first + c) << 1; code <<= 1; } return fail('zip', '文件损坏'); };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
    let fixed = null;
    for (let last = 0; !last;) {
      last = take(1);
      const type = take(2);
      if (type === 0) { bits = 0; hold = 0; const len = src[at] | (src[at + 1] << 8); at += 4; need(len); out.set(src.subarray(at, at + len), n); n += len; at += len; continue; }
      if (type === 3) fail('zip', '文件损坏');
      let lit, dist;
      if (type === 1) {
        if (!fixed) { const l = new Array(288); for (let i = 0; i < 288; i++) l[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; fixed = [table(l), table(new Array(30).fill(5))]; }
        [lit, dist] = fixed;
      } else {
        const a = take(5) + 257, b = take(5) + 1, c = take(4) + 4, order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15], cl = new Array(19).fill(0);
        for (let i = 0; i < c; i++) cl[order[i]] = take(3);
        const ct = table(cl), all = [];
        while (all.length < a + b) { const s = read(ct); if (s < 16) all.push(s); else { const v = s === 16 ? all[all.length - 1] : 0; let k = s === 16 ? 3 + take(2) : s === 17 ? 3 + take(3) : 11 + take(7); while (k--) all.push(v); } }
        lit = table(all.slice(0, a)); dist = table(all.slice(a, a + b));
      }
      for (;;) {
        const s = read(lit);
        if (s < 256) { need(1); out[n++] = s; continue; }
        if (s === 256) break;
        const len = LB[s - 257] + take(LX[s - 257]), d = read(dist), back = DB[d] + take(DX[d]);
        need(len);
        for (let i = 0; i < len; i++, n++) out[n] = out[n - back];
      }
      if (n > 60e6) fail('zip', '文件太大');
    }
    return out.subarray(0, n);
  }
  /** 打开 zip（xlsx、docx 都是），返回 { names, text(name) } */
  function openZip(buffer) {
    const bytes = new Uint8Array(buffer), view = new DataView(buffer), decoder = new TextDecoder();
    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) fail('zip', '文件不完整，重新下载或另存一份再试。');
    const entries = new Map();
    let p = view.getUint32(end + 16, true);
    for (let k = view.getUint16(end + 10, true); k > 0 && p + 46 <= bytes.length; k--) {
      if (view.getUint32(p, true) !== 0x02014b50) break;
      const name = decoder.decode(bytes.subarray(p + 46, p + 46 + view.getUint16(p + 28, true))).replace(/\\/g, '/');
      entries.set(name, { flag: view.getUint16(p + 8, true), method: view.getUint16(p + 10, true), size: view.getUint32(p + 20, true), at: view.getUint32(p + 42, true) });
      p += 46 + view.getUint16(p + 28, true) + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    }
    return {
      names: [...entries.keys()],
      async text(name) {
        const e = entries.get(name);
        if (!e) return null;
        if (e.flag & 1) fail('locked', '这个文件加了密码，打不开。去掉密码再上传，或者打开后复制文字粘贴进来。');
        const from = e.at + 30 + view.getUint16(e.at + 26, true) + view.getUint16(e.at + 28, true), data = bytes.subarray(from, from + e.size);
        if (e.method !== 0 && e.method !== 8) fail('zip', '文件的压缩方式不认识。');
        return decoder.decode(e.method === 0 ? data : await inflate(data));
      },
    };
  }
  const xml = text => { const doc = new DOMParser().parseFromString(text, 'application/xml'); if (doc.getElementsByTagName('parsererror').length) fail('xml', '文件内容读不出来。'); return doc; };
  const tags = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
  const kids = (node, name) => Array.from(node.childNodes).filter(n => n.nodeType === 1 && (!name || n.localName === name));
  const attr = (node, name) => (node ? node.getAttribute(name) || Array.from(node.attributes || []).filter(a => a.localName === name).map(a => a.value)[0] || '' : '');

  // ---------- Excel（.xlsx） ----------
  const colNo = ref => { let n = 0; for (const ch of ref.replace(/[^A-Za-z]/g, '').toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  /** 这个数字格式是不是日期／时间 */
  function dateFormat(id, code) {
    if ((id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 31) || id === 36 || (id >= 50 && id <= 54) || id === 57 || id === 58) return id === 22 ? 'both' : 'date';
    if ((id >= 18 && id <= 21) || (id >= 32 && id <= 35) || (id >= 45 && id <= 47) || id === 55 || id === 56) return 'time';
    if (!code) return '';
    const c = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '').toLowerCase();
    const d = /[yd]|m+[^s:h]*d|年|月/.test(c), t = /h|s/.test(c);
    return d && t ? 'both' : d ? 'date' : t ? 'time' : '';
  }
  function serialText(value, kind, base1904) {
    const whole = Math.floor(value), part = value - whole, out = [];
    if ((kind === 'date' || kind === 'both' || whole >= 30000) && whole > 0) { const n = whole + (base1904 ? 1462 : 0); const day = C.isoOf(n - 25569); if (C.validIso(day)) out.push(day); }
    if (part > 1e-6 || kind === 'time') { const m = Math.round(part * 1440) % 1440; out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`); }
    return out.join(' ');
  }
  async function readXlsx(buffer) {
    const zip = openZip(buffer);
    const bookText = await zip.text('xl/workbook.xml');
    if (!bookText) return zip.names.includes('word/document.xml') ? readDocx(buffer) : fail('type', '这不是 Excel 文件（.xlsx）。');
    const book = xml(bookText), rels = xml((await zip.text('xl/_rels/workbook.xml.rels')) || '<a/>');
    const base1904 = /^(1|true)$/.test(attr(tags(book, 'workbookPr')[0], 'date1904'));
    const target = new Map(tags(rels, 'Relationship').map(r => [attr(r, 'Id'), attr(r, 'Target').replace(/^\//, '').replace(/^xl\//, '')]));
    const sharedText = await zip.text('xl/sharedStrings.xml');
    const shared = sharedText ? tags(xml(sharedText), 'si').map(si => tags(si, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')) : [];
    const styleText = await zip.text('xl/styles.xml'), formats = [];
    if (styleText) {
      const doc = xml(styleText), custom = new Map(tags(doc, 'numFmt').map(n => [Number(attr(n, 'numFmtId')), attr(n, 'formatCode')]));
      const xfs = tags(doc, 'cellXfs')[0];
      if (xfs) kids(xfs, 'xf').forEach(x => { const id = Number(attr(x, 'numFmtId')); formats.push(dateFormat(id, custom.get(id))); });
    }
    const tables = [];
    for (const sheet of tags(book, 'sheet')) {
      if (/hidden/i.test(attr(sheet, 'state'))) continue;
      const rid = Array.from(sheet.attributes).filter(a => a.localName === 'id' && a.name !== 'sheetId').map(a => a.value)[0];
      const path = 'xl/' + (target.get(rid) || ''), text = await zip.text(path);
      if (!text) continue;
      const doc = xml(text), rows = [];
      tags(doc, 'row').forEach((row, i) => {
        const r = (Number(attr(row, 'r')) || i + 1) - 1;
        if (r > 3000) return;
        const cells = [];
        let next = 0;
        kids(row, 'c').forEach(c => {
          const col = attr(c, 'r') ? colNo(attr(c, 'r')) : next;
          next = col + 1;
          if (col > 60) return;
          const type = attr(c, 't'), v = kids(c, 'v')[0];
          let value = '';
          if (type === 's') value = shared[Number(v && v.textContent)] || '';
          else if (type === 'inlineStr') value = tags(c, 't').map(t => t.textContent).join('');
          else if (v) {
            value = v.textContent;
            const kind = formats[Number(attr(c, 's'))] || '';
            if (!type || type === 'n') { if (kind && Number.isFinite(Number(value))) value = serialText(Number(value), kind, base1904) || value; } else if (type === 'd') value = value.replace('T', ' ').slice(0, 16);
          }
          cells[col] = String(value).trim();
        });
        rows[r] = cells;
      });
      const width = Math.max(0, ...rows.map(r => (r ? r.length : 0)));
      const full = Array.from(rows, r => Array.from({ length: width }, (_, c) => (r && r[c]) || ''));
      tags(doc, 'mergeCell').forEach(m => {   // 合并的格子：每一格都填上左上角的内容
        const [a, b] = attr(m, 'ref').split(':');
        if (!b) return;
        const r1 = Number(a.replace(/\D/g, '')) - 1, r2 = Number(b.replace(/\D/g, '')) - 1, c1 = colNo(a), c2 = colNo(b), value = full[r1] && full[r1][c1];
        if (value) for (let r = r1; r <= Math.min(r2, full.length - 1); r++) for (let c = c1; c <= Math.min(c2, width - 1); c++) full[r][c] = value;
      });
      if (full.length) tables.push({ name: attr(sheet, 'name'), rows: full });
    }
    return { tables, lines: [] };
  }

  // ---------- Word（.docx） ----------
  const owner = (node, name) => { for (let n = node.parentNode; n && n.nodeType === 1; n = n.parentNode) if (n.localName === name) return n; return null; };
  function wordText(node) {
    let out = '';
    Array.from(node.childNodes).forEach(n => {
      if (n.nodeType !== 1 || n.localName === 'tbl' || n.localName === 'del' || n.localName === 'instrText') return;
      if (n.localName === 't') out += n.textContent;
      else if (n.localName === 'tab') out += '\t';
      else if (n.localName === 'br' || n.localName === 'cr') out += '\n';
      else out += wordText(n);
    });
    return out;
  }
  async function readDocx(buffer) {
    const zip = openZip(buffer), text = await zip.text('word/document.xml');
    if (!text) return zip.names.includes('xl/workbook.xml') ? readXlsx(buffer) : fail('type', '这不是 Word 文件（.docx）。');
    const doc = xml(text), tables = [];
    tags(doc, 'tbl').forEach(tbl => {
      const rows = [];
      tags(tbl, 'tr').filter(tr => owner(tr, 'tbl') === tbl).forEach((tr, r) => {
        const cells = [], pr = kids(tr, 'trPr')[0];
        let col = Number(attr(pr && kids(pr, 'gridBefore')[0], 'val')) || 0;
        tags(tr, 'tc').filter(tc => owner(tc, 'tr') === tr).forEach(tc => {
          const p = kids(tc, 'tcPr')[0], span = Number(attr(p && kids(p, 'gridSpan')[0], 'val')) || 1, vm = p && kids(p, 'vMerge')[0];
          let value = tags(tc, 'p').filter(x => owner(x, 'tc') === tc).map(x => wordText(x).trim()).filter(Boolean).join('\n');
          if (vm && attr(vm, 'val') !== 'restart' && rows[r - 1]) value = rows[r - 1][col] || value;   // 纵向合并：沿用上一行
          for (let i = 0; i < span; i++) cells[col + i] = value;
          col += span;
        });
        rows.push(Array.from(cells, x => x || ''));
      });
      const width = Math.max(0, ...rows.map(r => r.length));
      tables.push({ rows: rows.map(r => Array.from({ length: width }, (_, c) => r[c] || '')) });
    });
    const lines = tags(doc, 'p').filter(p => !owner(p, 'tbl')).flatMap(p => wordText(p).split('\n')).map(x => x.trim()).filter(Boolean);
    return { tables, lines };
  }

  // ---------- 网页表格（教务系统导出的 .xls 常常其实是网页，复制网页、Excel 里的表格也带着它） ----------
  function readHtml(text) {
    const doc = new DOMParser().parseFromString(text, 'text/html'), tables = [];
    doc.querySelectorAll('script,style').forEach(n => n.remove());
    doc.querySelectorAll('table').forEach(table => {
      if (table.querySelector('table')) return;   // 只要最里层的表格
      const rows = [], hold = [];
      table.querySelectorAll('tr').forEach((tr, r) => {
        rows[r] = rows[r] || [];
        let c = 0;
        Array.from(tr.children).filter(td => /^(TD|TH)$/.test(td.tagName)).forEach(td => {
          while (hold[r] && hold[r][c] !== undefined) { rows[r][c] = hold[r][c]; c++; }
          const value = Array.from(td.childNodes).map(n => (n.nodeName === 'BR' ? '\n' : n.textContent)).join('').replace(/[ \t ]+/g, ' ').trim();
          const cs = Math.min(40, Number(td.getAttribute('colspan')) || 1), rs = Math.min(400, Number(td.getAttribute('rowspan')) || 1);
          for (let i = 0; i < cs; i++) { rows[r][c + i] = value; for (let k = 1; k < rs; k++) { hold[r + k] = hold[r + k] || []; hold[r + k][c + i] = value; } }
          c += cs;
        });
        while (hold[r] && hold[r][c] !== undefined) { rows[r][c] = hold[r][c]; c++; }
      });
      if (rows.length) tables.push({ rows: Array.from(rows, x => Array.from(x || [], y => y || '')) });
    });
    const lines = tables.length ? [] : (doc.body ? doc.body.textContent : '').split('\n');
    return { tables, lines };
  }
  /** Excel 2003 的 XML 表格（另一种“假 .xls”） */
  function readSheetXml(text) {
    const doc = xml(text), tables = [];
    tags(doc, 'Worksheet').forEach(sheet => {
      const rows = [], hold = [];
      tags(sheet, 'Row').forEach(row => {
        const r = attr(row, 'Index') ? Number(attr(row, 'Index')) - 1 : rows.length;
        rows[r] = [];
        let c = 0;
        kids(row, 'Cell').forEach(cell => {
          if (attr(cell, 'Index')) c = Number(attr(cell, 'Index')) - 1;
          while (hold[r] && hold[r][c] !== undefined) { rows[r][c] = hold[r][c]; c++; }
          const data = kids(cell, 'Data')[0];
          let value = data ? data.textContent.trim() : '';
          if (data && /DateTime/.test(attr(data, 'Type'))) value = value.replace('T', ' ').slice(0, 16).replace(/^1899-12-31 /, '').replace(/ 00:00$/, '');
          const cs = Number(attr(cell, 'MergeAcross')) || 0, rs = Number(attr(cell, 'MergeDown')) || 0;
          for (let i = 0; i <= cs; i++) { rows[r][c + i] = value; for (let k = 1; k <= rs; k++) { hold[r + k] = hold[r + k] || []; hold[r + k][c + i] = value; } }
          c += cs + 1;
        });
        while (hold[r] && hold[r][c] !== undefined) { rows[r][c] = hold[r][c]; c++; }
      });
      tables.push({ rows: Array.from(rows, x => Array.from(x || [], y => y || '')) });
    });
    return { tables, lines: [] };
  }
  function readCsv(text) {
    const sample = text.slice(0, 3000), count = ch => sample.split(ch).length, sep = [',', '\t', ';'].sort((a, b) => count(b) - count(a))[0];
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch; }
      else if (ch === '"' && !cell) quoted = true;
      else if (ch === sep) { row.push(cell.trim()); cell = ''; }
      else if (ch === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
      else if (ch !== '\r') cell += ch;
    }
    row.push(cell.trim()); rows.push(row);
    return { tables: [{ rows: rows.filter(r => r.some(Boolean)) }], lines: [] };
  }
  /** 文本：先按 UTF-8 读，读出乱码再按 GBK */
  function decodeText(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    const utf = new TextDecoder('utf-8').decode(bytes).replace(/^﻿/, '');
    if (!utf.includes('�')) return utf;
    try { return new TextDecoder('gbk').decode(bytes); } catch (_) { return utf; }
  }
  const OLD = '这是旧版 Office 格式，浏览器读不了。用 WPS 或 Office 打开后另存为新格式（.xlsx、.docx）再上传；或者打开后全选、复制，粘贴到“粘贴文字”里。';
  /** 一个文件是什么：image、xlsx、docx、html、csv、text、code（计划码）、old（旧格式）、pdf、other */
  async function kindOf(file) {
    const name = String(file.name || '').toLowerCase();
    if (/^image\//.test(file.type) || /\.(jpe?g|png|webp|bmp|gif|heic|heif)$/.test(name)) return 'image';
    const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    if (head[0] === 0x50 && head[1] === 0x4b) return /\.docx$/.test(name) ? 'docx' : /\.xls[xm]$/.test(name) ? 'xlsx' : /\.(docx|dotx|wps)$/.test(name) ? 'docx' : 'xlsx';
    if (head[0] === 0xd0 && head[1] === 0xcf) return 'old';
    if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return 'pdf';
    const text = decodeText(await file.slice(0, 4000).arrayBuffer());
    if (/<table|<html|<!doctype html/i.test(text)) return 'html';
    if (/urn:schemas-microsoft-com:office:spreadsheet/.test(text)) return 'sheetxml';
    if (/\.(csv|tsv)$/.test(name)) return 'csv';
    if (/\.(txt|md|json)$/.test(name) || /^text\//.test(file.type)) return 'text';
    return 'other';
  }
  /** 读一个不是图片的文件 → 一场场考试 */
  async function parseFile(file, options = {}) {
    if (file.size > 15e6) fail('size', '文件超过 15 MB，太大了。');
    const kind = await kindOf(file);
    if (kind === 'old') fail('old', OLD);
    if (kind === 'pdf') fail('pdf', 'PDF 暂时读不了：把表格那一页截图，当图片上传；或者在 PDF 里全选、复制，粘贴到“粘贴文字”里。');
    if (kind === 'other') fail('type', '这种文件不认识。可以上传图片、Excel（.xlsx）、Word（.docx），或者粘贴文字。');
    const buffer = await file.arrayBuffer();
    const got = kind === 'xlsx' ? await readXlsx(buffer) : kind === 'docx' ? await readDocx(buffer) : kind === 'html' ? readHtml(decodeText(buffer)) : kind === 'sheetxml' ? readSheetXml(decodeText(buffer))
      : kind === 'csv' ? readCsv(decodeText(buffer)) : { tables: [], lines: decodeText(buffer).split('\n') };
    const ctx = { now: options.now || Date.now(), terms: options.terms, monday: options.monday };
    let rows = got.tables.flatMap(t => fromTable(t.rows, ctx));
    if (!rows.length) rows = fromLines(got.lines.concat(got.tables.flatMap(t => t.rows.map(r => r.filter((x, i) => x && x !== r[i - 1]).join('\t')))), ctx);
    return { rows: finish(rows), kind, text: got.lines.join('\n') };
  }

  // ========== 八、图片 ==========
  const VENDOR = '/js/vendor/tesseract';
  // ---------- 8.1 读图、刮平阴影 ----------
  /** 图片画到画布上：按拍摄方向摆正；太小的放大（字太小认不清），太大的缩小 */
  async function loadPicture(file) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      img.src = url;
      await (img.decode ? img.decode() : new Promise((ok, no) => { img.onload = ok; img.onerror = no; }));
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) throw new Error('empty');
      let k = w < 1500 ? Math.min(2, 1800 / w) : w > 2800 ? 2800 / w : 1;
      k = Math.min(k, Math.sqrt(9e6 / (w * h)), 6000 / h);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * k)); canvas.height = Math.max(1, Math.round(h * k));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data, g = new Uint8ClampedArray(canvas.width * canvas.height);
      for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
      return { g, w: canvas.width, h: canvas.height };
    } catch (_) {
      return fail('image', '这张图片打不开。换一张，或者截图后再上传。');
    } finally { URL.revokeObjectURL(url); }
  }
  /** 刮平：每一小块取最亮的一成当纸的颜色，按它把整块提到一样白（拍照的阴影、发黄就没了）；深色背景的截图先反过来 */
  function flatten(pic) {
    const { w, h } = pic;
    let g = pic.g, sum = 0, count = 0;
    for (let i = 0; i < g.length; i += 97) { sum += g[i]; count++; }
    if (sum / count < 105) { g = Uint8ClampedArray.from(g, v => 255 - v); }
    const size = Math.max(16, Math.round(Math.min(w, h) / 36)), bw = Math.ceil(w / size), bh = Math.ceil(h / size), bg = new Float32Array(bw * bh);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
      const hist = new Uint16Array(32);
      let n = 0;
      for (let y = by * size; y < Math.min(h, (by + 1) * size); y += 2) for (let x = bx * size; x < Math.min(w, (bx + 1) * size); x += 2) { hist[g[y * w + x] >> 3]++; n++; }
      let left = n * 0.1, v = 31;
      while (v > 0 && (left -= hist[v]) > 0) v--;
      bg[by * bw + bx] = v * 8 + 7;
    }
    const sorted = Array.from(bg).sort((a, b) => a - b), floor = sorted[Math.floor(sorted.length * 0.8)] * 0.42;
    const soft = new Float32Array(bg.length);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
      let t = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = by + dy, xx = bx + dx; if (yy >= 0 && yy < bh && xx >= 0 && xx < bw) { t += Math.max(bg[yy * bw + xx], floor); n++; } }
      soft[by * bw + bx] = t / n;
    }
    const out = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) {
      const fy = Math.max(0, Math.min(bh - 1.001, y / size - 0.5)), y0 = Math.floor(fy), ty = fy - y0, y1 = Math.min(bh - 1, y0 + 1);
      for (let x = 0; x < w; x++) {
        const fx = Math.max(0, Math.min(bw - 1.001, x / size - 0.5)), x0 = Math.floor(fx), tx = fx - x0, x1 = Math.min(bw - 1, x0 + 1);
        const b = (soft[y0 * bw + x0] * (1 - tx) + soft[y0 * bw + x1] * tx) * (1 - ty) + (soft[y1 * bw + x0] * (1 - tx) + soft[y1 * bw + x1] * tx) * ty;
        out[y * w + x] = Math.min(255, g[y * w + x] * 255 / Math.max(40, b));
      }
    }
    return { g: out, w, h };
  }
  // ---------- 8.2 扶正 ----------
  /** 歪了多少度：墨点往一边投影，哪个角度最“一行一行”就是哪个 */
  function skew(pic) {
    const step = Math.max(1, Math.round(pic.w / 700)), pts = [];
    for (let y = 0; y < pic.h; y += step) for (let x = 0; x < pic.w; x += step) if (pic.g[y * pic.w + x] < 140) pts.push(x / step, y / step);
    if (pts.length < 400) return 0;
    const jump = Math.max(1, Math.floor(pts.length / 2 / 40000)) * 2;
    const height = Math.ceil(pic.h / step), score = deg => {
      const k = Math.tan(deg * Math.PI / 180), hist = new Float32Array(height * 3);
      for (let i = 0; i < pts.length; i += jump) { const r = Math.round(pts[i + 1] - pts[i] * k) + height; if (r >= 0 && r < hist.length) hist[r]++; }
      let t = 0;
      for (let i = 0; i < hist.length; i++) t += hist[i] * hist[i];
      return t;
    };
    let best = 0, top = score(0);
    const base = top;
    for (let d = -8; d <= 8; d += 0.5) { const v = score(d); if (v > top) { top = v; best = d; } }
    for (let d = best - 0.4; d <= best + 0.41; d += 0.1) { const v = score(d); if (v > top) { top = v; best = d; } }
    return top > base * 1.03 ? best : 0;
  }
  function rotate(pic, deg) {
    if (Math.abs(deg) < 0.15) return pic;
    const a = deg * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), { g, w, h } = pic, out = new Uint8ClampedArray(w * h).fill(255), cx = w / 2, cy = h / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x - cx, dy = y - cy, sx = cos * dx - sin * dy + cx, sy = sin * dx + cos * dy + cy;
      out[y * w + x] = sample(g, w, h, sx, sy);
    }
    return { g: out, w, h };
  }
  function sample(g, w, h, x, y) {
    if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return 255;
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), tx = x - x0, ty = y - y0;
    return (g[y0 * w + x0] * (1 - tx) + g[y0 * w + x1] * tx) * (1 - ty) + (g[y1 * w + x0] * (1 - tx) + g[y1 * w + x1] * tx) * ty;
  }
  // ---------- 8.3 找表格线 ----------
  /** 长的横线（across）或竖线：一行行找长的墨段，上下挨着的连成一条，允许有点斜。返回 [{ a, b（y＝a＋b·x）, from, to, mid, thick }] */
  function lines(pic, limit, across, minLen) {
    const W = across ? pic.w : pic.h, H = across ? pic.h : pic.w, g = pic.g, w = pic.w;
    const dark = across ? (i, j) => g[j * w + i] < limit : (i, j) => g[i * w + j] < limit;
    const groups = [];
    let prev = [];
    for (let j = 0; j < H; j++) {
      const now = [];
      let start = -1, miss = 0;
      for (let i = 0; i <= W; i++) {
        if (i < W && dark(i, j)) { if (start < 0) start = i; miss = 0; continue; }
        if (start < 0) continue;
        if (i < W && ++miss <= 2) continue;
        const end = i - miss;
        if (end - start + (i < W ? 1 : 0) >= minLen) now.push({ from: start, to: end, j, group: null });
        start = -1; miss = 0;
      }
      now.forEach(r => {
        const near = prev.filter(q => j - q.j <= 2 && q.from <= r.to + 2 && q.to >= r.from - 2);
        near.forEach(q => { if (!r.group) r.group = q.group; else if (q.group !== r.group) { const old = q.group; old.runs.forEach(x => { x.group = r.group; r.group.runs.push(x); }); old.runs = []; } });
        if (!r.group) { r.group = { runs: [] }; groups.push(r.group); }
        r.group.runs.push(r);
      });
      prev = prev.filter(q => j - q.j < 2).concat(now);
    }
    const out = [];
    groups.filter(x => x.runs.length).forEach(x => {
      const from = Math.min(...x.runs.map(r => r.from)), to = Math.max(...x.runs.map(r => r.to)), top = Math.min(...x.runs.map(r => r.j)), low = Math.max(...x.runs.map(r => r.j));
      let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
      x.runs.forEach(r => { const len = r.to - r.from + 1, m = (r.to + r.from) / 2; n += len; sx += len * m; sy += len * r.j; sxx += len * (m * m + len * len / 12); sxy += len * m * r.j; });
      const den = n * sxx - sx * sx, b = Math.abs(den) > 1 ? (n * sxy - sx * sy) / den : 0, a = (sy - b * sx) / n;
      const area = n / Math.max(1, to - from + 1);   // 平均粗细
      if (area > 14) {   // 一整块底色（如深色表头）：上下两条边各算一条线
        out.push({ a: top, b: 0, from, to, mid: top, thick: 1 }, { a: low, b: 0, from, to, mid: low, thick: 1 });
      } else if (Math.abs(b) < 0.2) out.push({ a, b, from, to, mid: a + b * (from + to) / 2, thick: area });
    });
    // 断开一点点的同一条线接起来
    out.sort((p, q) => p.from - q.from);
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const p = out[i], q = out[j], x = (p.to + q.from) / 2;
      if (q.from - p.to > 24 || q.from < p.to - 6 || Math.abs(p.a + p.b * x - q.a - q.b * x) > 4) continue;
      const n1 = p.to - p.from, n2 = q.to - q.from, y1 = p.a + p.b * p.from, y2 = q.a + q.b * q.to, b = (y2 - y1) / Math.max(1, q.to - p.from);
      out[i] = { a: y1 - b * p.from, b, from: p.from, to: q.to, mid: (y1 + y2) / 2, thick: (p.thick * n1 + q.thick * n2) / Math.max(1, n1 + n2) };
      out.splice(j, 1); j = i;
    }
    return out;
  }
  /** 真正的表格线：横线两头搭着竖线、竖线两头搭着横线（字的笔画、桌面的纹路两头是空的），取连在一起最大的一片 */
  function tableLines(pic, limit) {
    let hs = lines(pic, limit, true, Math.max(36, pic.w / 40)), vs = lines(pic, limit, false, Math.max(18, pic.h / 100));
    const NEAR = 9, put = (l, t) => l.a + l.b * t;   // 线在 t 处的位置
    const touch = (l, t, others) => { const at = put(l, t); return others.some(o => Math.abs(put(o, at) - t) <= NEAR && at >= o.from - NEAR && at <= o.to + NEAR); };
    for (let i = 0; i < 4; i++) {
      const n = hs.length + vs.length;
      vs = vs.filter(v => touch(v, v.from, hs) && touch(v, v.to, hs));
      hs = hs.filter(h => touch(h, h.from, vs) && touch(h, h.to, vs));
      if (hs.length + vs.length === n) break;
    }
    if (hs.length < 2 || vs.length < 2) return null;
    const all = [...hs.map(l => ({ l, h: true })), ...vs.map(l => ({ l, h: false }))], mark = new Map();
    const cross = (h, v) => { const [x, y] = meet(h, v); return x >= h.from - NEAR && x <= h.to + NEAR && y >= v.from - NEAR && y <= v.to + NEAR; };
    let best = null;
    all.forEach(start => {
      if (mark.has(start)) return;
      const group = [], queue = [start];
      mark.set(start, 1);
      while (queue.length) { const x = queue.pop(); group.push(x); all.forEach(y => { if (!mark.has(y) && x.h !== y.h && cross(x.h ? x.l : y.l, x.h ? y.l : x.l)) { mark.set(y, 1); queue.push(y); } }); }
      const size = group.reduce((t, x) => t + x.l.to - x.l.from, 0);
      if (!best || size > best.size) best = { size, group };
    });
    hs = best.group.filter(x => x.h).map(x => x.l); vs = best.group.filter(x => !x.h).map(x => x.l);
    return hs.length >= 2 && vs.length >= 2 ? { hs, vs } : null;
  }
  const meet = (hLine, vLine) => { const y = (hLine.a + hLine.b * vLine.a) / (1 - hLine.b * vLine.b); return [vLine.a + vLine.b * y, y]; };
  function solve(A, b) {
    const n = b.length, M = A.map((row, i) => row.concat(b[i]));
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
      if (Math.abs(M[p][i]) < 1e-9) return null;
      [M[i], M[p]] = [M[p], M[i]];
      for (let r = 0; r < n; r++) if (r !== i) { const k = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= k * M[i][c]; }
    }
    return M.map((row, i) => row[n] / row[i]);
  }
  /** 斜着拍、左右两边倾得厉害：竖线认不出来，就看横线的两头——表格各条横线的左端在一条直线上，右端也是 */
  function frameByRows(pic, limit) {
    const rows = lines(pic, limit, true, Math.max(50, pic.w / 30)).filter(l => l.to - l.from > pic.w * 0.2).map(l => ({ l, x1: l.from, y1: l.a + l.b * l.from, x2: l.to, y2: l.a + l.b * l.to }));
    let best = null;
    rows.forEach((p, i) => rows.slice(i + 1).forEach(q => {
      if (Math.abs(p.y1 - q.y1) < pic.h * 0.06 || Math.abs(p.y2 - q.y2) < pic.h * 0.06) return;
      const left = y => p.x1 + (q.x1 - p.x1) * (y - p.y1) / (q.y1 - p.y1), right = y => p.x2 + (q.x2 - p.x2) * (y - p.y2) / (q.y2 - p.y2);
      const fit = rows.filter(r => Math.abs(left(r.y1) - r.x1) < 10 && Math.abs(right(r.y2) - r.x2) < 10);
      if (fit.length >= 4 && (!best || fit.length > best.length)) best = fit;
    }));
    if (!best) return null;
    best.sort((p, q) => p.y1 - q.y1);
    const a = best[0], z = best[best.length - 1];
    return [[a.x1, a.y1], [a.x2, a.y2], [z.x2, z.y2], [z.x1, z.y1]];
  }
  /** 照片：按表格的外框四条边拉正 */
  function straighten(pic, limit) {
    const found = tableLines(pic, limit);
    if (!found) { const quad = frameByRows(pic, limit); return quad ? warp(pic, quad, 0.25, 0.1) : pic; }
    const longH = Math.max(...found.hs.map(l => l.to - l.from)), longV = Math.max(...found.vs.map(l => l.to - l.from));
    const H = found.hs.filter(l => l.to - l.from > longH * 0.7).sort((a, b) => a.mid - b.mid), V = found.vs.filter(l => l.to - l.from > longV * 0.7).sort((a, b) => a.mid - b.mid);
    if (H.length < 2 || V.length < 2) return pic;
    const [top, low, left, right] = [H[0], H[H.length - 1], V[0], V[V.length - 1]];
    const tl = meet(top, left), tr = meet(top, right), br = meet(low, right), bl = meet(low, left);
    if (low.mid - top.mid < 80 || right.mid - left.mid < 160) return pic;
    const off = Math.max(Math.abs(tl[1] - tr[1]), Math.abs(bl[1] - br[1]), Math.abs(tl[0] - bl[0]), Math.abs(tr[0] - br[0]));
    return off < 5 ? pic : warp(pic, [tl, tr, br, bl]);
  }
  /** 把一个四边形（左上、右上、右下、左下）拉成长方形；up、down：上下各多带一截（高的几成），免得漏掉没认出来的头尾两行 */
  function warp(pic, [tl, tr, br, bl], up = 0, down = 0) {
    const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    const W = Math.round((dist(tl, tr) + dist(bl, br)) / 2), Hh = Math.round((dist(tl, bl) + dist(tr, br)) / 2), pad2 = 14;
    const to = [tl, tr, br, bl], at = [[0, 0], [W, 0], [W, Hh], [0, Hh]], A = [], B = [];
    at.forEach(([u, v], i) => { const [x, y] = to[i]; A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); B.push(x); A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); B.push(y); });
    const m = solve(A, B);
    if (!m) return pic;
    const above = pad2 + Math.round(Hh * up), w2 = W + pad2 * 2, h2 = Hh + above + pad2 + Math.round(Hh * down), out = new Uint8ClampedArray(w2 * h2);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
      const u = x - pad2, v = y - above, d = m[6] * u + m[7] * v + 1;
      out[y * w2 + x] = sample(pic.g, pic.w, pic.h, (m[0] * u + m[1] * v + m[2]) / d, (m[3] * u + m[4] * v + m[5]) / d);
    }
    return { g: out, w: w2, h: h2, warped: true };
  }
  function cluster(list, gap) {
    const out = [];
    list.slice().sort((a, b) => a.at - b.at).forEach(x => { const last = out[out.length - 1]; if (last && x.at - last.max <= gap) { last.max = x.at; last.sum += x.at * x.len; last.len += x.len; } else out.push({ max: x.at, sum: x.at * x.len, len: x.len }); });
    return out.map(x => ({ at: x.sum / x.len, len: x.len }));
  }
  /** 表格：行线、列线围出的格子；中间没有线的并成一格。返回 { cells: [{ x0, y0, x1, y1, r, c, rs, cs }], rows, cols } 或 null */
  function findGrid(pic, limit) {
    const found = tableLines(pic, limit);
    if (!found || found.hs.length < 3 || found.vs.length < 3) return null;
    const { hs, vs } = found;
    let Y = cluster(hs.map(l => ({ at: l.mid, len: l.to - l.from })), 7), X = cluster(vs.map(l => ({ at: l.mid, len: l.to - l.from })), 7);
    const left = Math.min(...X.map(x => x.at)), right = Math.max(...X.map(x => x.at)), top = Math.min(...Y.map(y => y.at)), low = Math.max(...Y.map(y => y.at));
    Y = Y.filter(y => y.len >= (right - left) * 0.06).map(y => y.at); X = X.filter(x => x.len >= (low - top) * 0.08).map(x => x.at);
    if (Y.length < 3 || X.length < 3 || Y.length > 220 || X.length > 40) return null;
    const R = Y.length - 1, K = X.length - 1;
    const covered = (list, at, from, to) => { let n = 0; list.forEach(l => { if (Math.abs(l.a + l.b * (from + to) / 2 - at) <= 8 || Math.abs(l.mid - at) <= 8) n += Math.max(0, Math.min(l.to, to) - Math.max(l.from, from)); }); return n >= (to - from) * 0.55; };
    const id = new Map(), boss = n => { while (id.get(n) !== n) n = id.get(n); return n; };
    for (let r = 0; r < R; r++) for (let c = 0; c < K; c++) id.set(r * K + c, r * K + c);
    const join = (a, b) => { const x = boss(a), y = boss(b); if (x !== y) id.set(Math.max(x, y), Math.min(x, y)); };
    for (let r = 0; r < R; r++) for (let c = 0; c < K; c++) {
      if (c + 1 < K && !covered(vs, X[c + 1], Y[r], Y[r + 1])) join(r * K + c, r * K + c + 1);
      if (r + 1 < R && !covered(hs, Y[r + 1], X[c], X[c + 1])) join(r * K + c, (r + 1) * K + c);
    }
    const groups = new Map();
    for (let r = 0; r < R; r++) for (let c = 0; c < K; c++) { const b = boss(r * K + c), g = groups.get(b) || { r0: r, r1: r, c0: c, c1: c }; g.r0 = Math.min(g.r0, r); g.r1 = Math.max(g.r1, r); g.c0 = Math.min(g.c0, c); g.c1 = Math.max(g.c1, c); groups.set(b, g); }
    const cells = [...groups.values()].map(g => ({ ...g, x0: X[g.c0], x1: X[g.c1 + 1], y0: Y[g.r0], y1: Y[g.r1 + 1] }));
    if (cells.length < Math.max(6, R)) return null;   // 大半没分开：不是表格
    return { cells, R, K };
  }
  // ---------- 8.4 认字 ----------
  // 识别程序约占一两百 MB 内存：认图片时才开，闲下来 40 秒就关。中途停下也等手上这一步认完再关（硬关会留下悬着的任务）
  let engine = null, opening = null, users = 0, idle = 0;
  const script = src => new Promise((ok, no) => { const tag = document.createElement('script'); tag.src = src; tag.onload = ok; tag.onerror = () => { tag.remove(); no(new Error(src)); }; document.head.appendChild(tag); });
  let loadProgress = () => {};
  function openEngine(progress) {
    loadProgress = progress;
    if (engine) return Promise.resolve(engine);
    if (!opening) opening = (async () => {
      if (!global.Tesseract) await script(`${VENDOR}/tesseract.min.js`);
      const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
      const abs = path => new URL(path, global.location.href).href;
      engine = await within(global.Tesseract.createWorker('chi_sim', 1, { workerPath: abs(`${VENDOR}/worker.min.js`), corePath: abs(`${VENDOR}/${simd ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'}`),
        langPath: abs(`${VENDOR}/lang`), gzip: true, workerBlobURL: false, logger: m => { if (/load|initializ/i.test(m.status || '')) loadProgress(m.progress || 0); }, errorHandler: () => {} }), 120000);
      return engine;
    })().catch(() => { engine = null; fail('ocr', '文字识别程序没有加载成功，检查网络再试一次；也可以用手机自带的“提取文字”，再粘贴进来。'); }).finally(() => { opening = null; });
    return opening;
  }
  const within = (promise, ms) => new Promise((ok, no) => { const t = global.setTimeout(() => no(new Error('timeout')), ms); promise.then(v => { global.clearTimeout(t); ok(v); }, e => { global.clearTimeout(t); no(e); }); });
  async function closeEngine() { const w = engine; if (users || !w) return; engine = null; try { await w.terminate(); } catch (_) { /* 已经停了 */ } }
  /** 认一张画布，返回 [{ text, x0, y0, x1, y1, words, sure }]（一行一个） */
  async function read(canvas, mode) {
    await engine.setParameters({ tessedit_pageseg_mode: String(mode), preserve_interword_spaces: '1' });
    const { data } = await engine.recognize(canvas, {}, { text: true, blocks: true });
    const out = [];
    (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => out.push({ text: l.text.trim(), ...l.bbox, sure: l.confidence, words: (l.words || []).map(w => ({ text: w.text, ...w.bbox })) }))));
    return out;
  }
  function toCanvas(pic) {
    const canvas = document.createElement('canvas');
    canvas.width = pic.w; canvas.height = pic.h;
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(pic.w, pic.h);
    for (let i = 0, j = 0; i < pic.g.length; i++, j += 4) { img.data[j] = img.data[j + 1] = img.data[j + 2] = pic.g[i]; img.data[j + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }
  const tidy = text => text.replace(/^[\s|｜丨”“"'‘’。,，.、_\-—~·]+|[\s|｜丨”“"'‘’,，、_\-—~·]+$/g, '').replace(/([一-龥（）《》])\s+(?=[一-龥（）《》])/g, '$1').trim();
  /** 像日期、时间，可是没认全 */
  function half(text) {
    const t = findTime(text), digits = (text.match(/\d/g) || []).length;
    if (/月/.test(text) && /[日号\d]/.test(text)) return !findDate(text, { now: Date.now() });
    return (/\d\s*[:：]|\d\s*[-~]\s*\d/.test(text) && digits >= 5 && !(t && t.start)) || (!!t && !!t.start && !t.end && digits >= 6 && !findDate(text, { now: Date.now() }, true));
  }
  const worth = g => (g.text ? (half(joinLines(g.text)) ? 0 : 100) + (g.sure || 0) : -1);
  /** 一批格子从上到下排成一列（格子之间留空），一次认完，按位置放回去。返回 格子 → { text, sure } */
  async function readBoxes(src, boxes, zoom, progress) {
    const PADX = 24, GAP = 30, strips = [], out = new Map();
    let strip = null;
    boxes.forEach(x => {
      const w = Math.round((x.r - x.l + 1) * zoom), h = Math.round((x.b - x.t + 1) * zoom);
      if (!strip || strip.h + h + GAP > 3000) { strip = { h: GAP, w: 0, list: [] }; strips.push(strip); }
      strip.list.push({ x, top: strip.h, low: strip.h + h, w }); strip.h += h + GAP; strip.w = Math.max(strip.w, w + PADX * 2);
    });
    for (let i = 0; i < strips.length; i++) {
      const s = strips[i], canvas = document.createElement('canvas');
      canvas.width = Math.max(260, s.w); canvas.height = s.h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = 'high';
      s.list.forEach(({ x, top, low, w }) => {
        ctx.drawImage(src, x.l, x.t, x.r - x.l + 1, x.b - x.t + 1, PADX, top, w, low - top);
        if (x.invert) { ctx.globalCompositeOperation = 'difference'; ctx.fillRect(PADX, top, w, low - top); ctx.globalCompositeOperation = 'source-over'; }   // 深底白字的格子：黑白倒过来
      });
      (await read(canvas, 6)).forEach(line => {
        const y = (line.y0 + line.y1) / 2, q = s.list.find(b => y >= b.top - GAP / 2 && y <= b.low + GAP / 2), text = tidy(line.text);
        if (!q || !text) return;
        const g = out.get(q.x);
        if (g) { g.text += '\n' + text; g.sure = Math.min(g.sure, line.sure); } else out.set(q.x, { text, sure: line.sure });
      });
      progress((i + 1) / strips.length);
    }
    return out;
  }
  /** 表格：每一格剪下来认字 */
  async function readCells(pic, grid, progress) {
    const boxes = [];
    grid.cells.forEach(cell => {
      const x0 = Math.round(cell.x0 + 4), x1 = Math.round(cell.x1 - 4), y0 = Math.round(cell.y0 + 4), y1 = Math.round(cell.y1 - 4);
      if (x1 - x0 < 8 || y1 - y0 < 8) return;
      let sum = 0, n = 0;
      for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) { sum += pic.g[y * pic.w + x]; n++; }
      const invert = sum / n < 120, val = (x, y) => (invert ? 255 - pic.g[y * pic.w + x] : pic.g[y * pic.w + x]);
      let l = x1, r = x0, t = y1, b = y0, ink = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (val(x, y) < 150) { ink++; if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
      if (ink < 14 || r - l < 2 || b - t < 5) return;   // 空格子
      // 字有多高：按行投影，数一行字的高度
      let run = 0;
      const tall = [];
      for (let y = t; y <= b + 1; y++) { let has = 0; if (y <= b) for (let x = l; x <= r; x++) if (val(x, y) < 150) { has = 1; break; } if (has) run++; else if (run) { tall.push(run); run = 0; } }
      boxes.push({ cell, l: Math.max(x0, l - 5), r: Math.min(x1, r + 5), t: Math.max(y0, t - 4), b: Math.min(y1, b + 4), invert, tall: Math.max(...tall) });
    });
    if (!boxes.length) return null;
    const highs = boxes.map(x => x.tall).sort((a, b) => a - b), high = Math.max(8, highs[Math.floor(highs.length / 2)]), zoom = Math.max(1, Math.min(4, 34 / high));
    const src = toCanvas(pic);
    (await readBoxes(src, boxes, zoom, progress)).forEach((g, x) => { x.cell.text = g.text; x.cell.sure = g.sure; });
    // 像日期、时间却没认全的（“1月日”），没把握的，有字却什么也没认出来的：换个大小再认，取认得全、有把握的
    for (const k of [1.4, 0.75]) {
      const doubt = boxes.filter(x => !x.cell.text || x.cell.sure < 72 || half(joinLines(x.cell.text)));
      if (!doubt.length || doubt.length > 60) break;
      (await readBoxes(src, doubt, zoom * k, () => {})).forEach((g, x) => { if (worth(g) > worth(x.cell)) { x.cell.text = g.text; x.cell.sure = g.sure; } });
    }
    const rows = Array.from({ length: grid.R }, () => new Array(grid.K).fill('')), low = new Set();
    grid.cells.forEach(c => { for (let r = c.r0; r <= c.r1; r++) for (let k = c.c0; k <= c.c1; k++) { rows[r][k] = joinLines(c.text || ''); if (c.sure !== undefined && c.sure < 72) low.add(r + '|' + k); } });
    return { rows, unsure: (r, c) => low.has(r + '|' + c) };
  }
  /** 一格里折了行的：汉字之间直接连上 */
  const joinLines = text => text.split('\n').reduce((a, b) => (!a ? b : /[一-龥（）()、，:：-]$/.test(a) || /^[一-龥（）()、，:：-]/.test(b) ? a + b : a + ' ' + b), '');
  /** 没有表格线：整页认，一行里隔得远的字之间放制表符 */
  async function readPage(pic, mode) {
    const base = toCanvas(pic);
    let got = await read(base, mode);
    const highs = got.filter(l => l.text.length > 3).map(l => l.y1 - l.y0).sort((a, b) => a - b), high = highs[Math.floor(highs.length / 2)] || 0;
    if (high && high < 27) {   // 字高不到 27 像素：放大到 34 像素左右再认
      const k = Math.min(2.2, 34 / high, Math.sqrt(14e6 / (pic.w * pic.h))), big = document.createElement('canvas');
      if (k > 1.15) {
        big.width = Math.round(pic.w * k); big.height = Math.round(pic.h * k);
        const x = big.getContext('2d');
        x.imageSmoothingQuality = 'high'; x.drawImage(base, 0, 0, big.width, big.height);
        got = await read(big, mode);
      }
    }
    return got.sort((a, b) => a.y0 - b.y0).map(line => {
      const words = line.words.filter(w => w.text.trim()).sort((a, b) => a.x0 - b.x0), high = line.y1 - line.y0;
      return words.reduce((s, w, i) => { const gap = i ? w.x0 - words[i - 1].x1 : 0; return s + (i === 0 ? '' : gap > Math.max(high * 0.9, 18) ? '\t' : gap > high * 0.28 && /[A-Za-z0-9)）]$/.test(s) ? ' ' : '') + w.text; }, '');
    }).map(x => x.split('\t').map(tidy).filter(Boolean).join('\t')).filter(Boolean);
  }
  /** 几种认法里挑认得最全的：有课程、又有日期或时间的才算一场；有日期、时间、地点各加分，日期可疑的扣分；课程名不像样的（“人6晶”）打折 */
  const likely = course => (rank(course) >= 10 ? 1 : course.length >= 3 && !/\d/.test(course) ? 0.7 : 0.15);
  const good = rows => rows.reduce((n, r) => n + (r.course && (r.date || r.start) ? (1 + (r.date ? 1.2 : 0) + (r.start ? 1 : 0) + (r.place ? 0.6 : 0)) * likely(r.course) : 0) - (r.warn.some(w => /过去|写的是/.test(w)) ? 1 : 0), 0);
  /** 一张图片 → 一场场考试。progress(0—1, 说明)；signal 可以中途停下 */
  async function parseImage(file, options = {}) {
    global.clearTimeout(idle);
    users++;
    try { return await imageRows(file, options); } finally { users--; if (!users) idle = global.setTimeout(closeEngine, 40000); }
  }
  async function imageRows(file, options) {
    const ctx = { now: options.now || Date.now(), terms: options.terms, monday: options.monday }, progress = options.progress || (() => {});
    const stop = () => { if (options.signal && options.signal.aborted) fail('abort', '已停下'); };
    if (file.size > 30e6) fail('size', '图片超过 30 MB，太大了。');
    progress(0.02, '加载文字识别程序（第一次约 4 MB）');
    await openEngine(p => progress(0.02 + 0.3 * p, '加载文字识别程序（第一次约 4 MB）'));
    stop(); progress(0.34, '看图');
    let pic = flatten(await loadPicture(file));
    const deg = skew(pic);
    pic = rotate(pic, deg);
    let best = { rows: [], how: '' };
    // 先按表格线分格认
    for (const limit of [140, 190, 225]) {
      const flat = straighten(pic, limit), grid = findGrid(flat, limit);
      if (!grid) continue;
      stop(); progress(0.45, `找到表格（${grid.R} 行 ${grid.K} 列），一格一格认`);
      const table = await readCells(flat, grid, p => progress(0.45 + 0.4 * p, '认表格里的字'));
      if (!table) continue;
      const rows = finish(fromTable(table.rows, ctx, table.unsure));
      if (good(rows) > good(best.rows)) best = { rows, how: 'grid', table: table.rows };
      if (rows.filter(r => r.course && r.date).length >= Math.max(1, (grid.R - 1) * 0.5)) break;
    }
    // 没有表格线，或者分格没认好：整页认
    if (!best.rows.length || (best.table && best.rows.filter(r => r.course && r.date).length < (best.table.length - 1) * 0.5)) {
      for (const mode of [6, 3, 11]) {
        stop(); progress(0.86, '整页认字');
        const text = await readPage(pic, mode), rows = finish(fromLines(text, ctx));
        if (good(rows) > good(best.rows)) best = { rows, how: 'page' + mode, text };
        if (rows.filter(r => r.course && r.date).length >= 2) break;
      }
    }
    stop();
    progress(1, '认完了');
    return { ...best, deg };
  }

  /** 粘贴的文字（或从文件里读出的文字）→ 一场场考试 */
  function parseText(value, options = {}) {
    const ctx = { now: options.now || Date.now(), terms: options.terms, monday: options.monday };
    return finish(fromLines(String(value || '').split(/\n/), ctx));
  }
  function parseTables(tables, options = {}) {
    const ctx = { now: options.now || Date.now(), terms: options.terms, monday: options.monday };
    const rows = [];
    tables.forEach(t => { const got = fromTable(t.rows || t, ctx, t.unsure); rows.push(...got); });
    return finish(rows);
  }

  /** 复制网页、Excel 里的表格时剪贴板带着 html：里面有表格就按表格认 */
  function parseHtml(html, options = {}) {
    if (!/<table/i.test(html)) return [];
    const ctx = { now: options.now || Date.now(), terms: options.terms, monday: options.monday };
    return finish(readHtml(html).tables.flatMap(t => fromTable(t.rows, ctx)));
  }

  return { norm, cnNum, findDate, findTime, findPlace, cleanCourse, cleanPlace, looksCourse, headRow, fromTable, fromLines, peel, finish, termFor, TERMS, PERIODS,
    parseText, parseTables, parseHtml, parseFile, parseImage, kindOf, inflateJs, dateFormat, serialText,
    _image: { loadPicture, flatten, skew, rotate, straighten, findGrid, lines, tableLines, toCanvas, openEngine, readPage } };
});
