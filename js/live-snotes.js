/* 学生笔记：划线、批注、插入笔记（2026-12-09 阶段 378）
 * 老师（2026-12-09）：“你看看能不能在学生端做一个笔记功能：支持在页面划线批注、插入笔记，笔记自动绑定对应课程 / 知识点，支持导出，
 *   你思考一下如何实现，可以参照一下网上的一些做法。”
 * 在哪里：政经、习经两门课的学生课堂页（caseNN.html、chNN.html）和理论知识点总结页（caseNN-notes.html、chNN-notes.html）；
 *   首页“我的课堂”（阶段 377，有 live-hub.js 时）“复习与拓展”一栏末尾一张“我的笔记”卡片，打开看这位同学各门课的全部笔记。
 *   期中考查作业页、两门研究生课、云间灵田都不加载或不启用。
 *   2026-12-17 阶段 396（老师：“把笔记功能也加入到这两部分，学生可以自行标记重点。”）：知识图谱页（caseNN-graph.html、chNN-graph.html）也启用——
 *     正文是右边（手机上是底部）的卡片：卡片上的字能划线、批注，标题旁“＋笔记”；知识点的卡片多一行“标为重点”（四种颜色），给整个知识点上色，
 *     图上带颜色的圈和小星，工具栏“我的标记”只亮出自己标过、记过的。图谱上的笔记 page＝graph，data 里多记 node（知识点）、ch（第几章）、whole（标的是整个知识点）。
 *     这两页的正文由 live-ref.js 放好（老师按班级选开放哪几章），这里等它放好再开始；老师后来收起的章，笔记和原文照样留在“我的笔记”里，
 *     标“老师现在没有开放这一章”，不到别的章里乱找，重新开放后自动回到原处。教师端的图谱、总结两页也启用，记在 TEACHER 名下（同课堂完整版）。
 *   2026-12-11 阶段 390（老师：“课堂完整版中也要有笔记功能”）：课堂完整版（投屏页，/teacher/课程/章.html）也启用，同一套划线、批注、板块笔记、右下角“笔记”按钮和导出；
 *     笔记是老师自己的——记在固定的名下 TEACHER，登录着教师工作台时同步到课程后台（ck_snotes_sync 认教师账号，tools/cloudbase-pg-20261211-课堂完整版笔记.sql），
 *     换电脑登录教师工作台也能看到；试讲中（live-trial.js）不连云端，先存这台电脑，退出试讲后自动同步。学生看不到老师的笔记。
 * 怎么用：
 *   · 选中正文里的一段字，弹出小工具条：四种颜色划线、“批注”、“复制”。点已有的划线弹出小卡片：换颜色、写或改批注、删除（删除后几秒内可“撤销”）。
 *     带批注的划线下面多一条点线，末尾一个小记号。电脑上工具条在选区上方；手机上在选区下方（让开系统自带的“拷贝／全选”小条），放不下就贴在屏幕底部。
 *   · 每个板块标题旁一个不显眼的“＋笔记”：不选字也能在这个位置记一条笔记（已有笔记的写着条数，点开能看、能改）。
 *   · 右下角“笔记”按钮（课堂页、复习资料页都有，2026-12-10 补丁 b；见“入口”一节）和学生面板里“我的笔记”一行：
 *     鼠标停在按钮上就展开“我的笔记”（2026-12-11 阶段 391 起贴着页面右边、上下铺满；之前立在按钮上方），点按钮固定打开。抽屉里先列“本页”，可切到“这门课全部”；按章／案例 → 知识点归档，
 *     可搜索、按颜色筛选；点一条回到原文并闪一下（在别的页面的：同一章的课堂页和复习资料页直接跳；别的章节经 ck_enter（阶段 377）取钥匙再跳，
 *     没有 ck_enter 时只显示出处）；可以在这里改批注、删除。每道题下面原来的“我的备注”也只读地列在“本页”里（存法不变，点一条跳到那道题）。
 *   · 导出：Markdown、Word（ClassLive.office，弯引号、宋体、两端对齐，同网站别的导出）、打印成 PDF；可以只导本页或这门课全部。
 * 不改页面原文的结构（答题、拖动排序、一题一屏、全屏看题、字号、老师核对后放开解答都靠现有结构）：
 *   着色用 CSS Custom Highlight API（CSS.highlights）；不支持的浏览器改用盖在文字上的色块层（跟着滚动，换行、字号、板块展开收起时重新摆）。
 *   点划线靠坐标换算（caretPositionFromPoint／caretRangeFromPoint＋Range.isPointInRange），不往正文里塞标签；“＋笔记”、批注记号也在单独的一层里。
 * 定位（参照 W3C 网页批注数据模型、Hypothesis 的做法）：每条划线存“原文＋前后文＋位置”（位置只当提示），按板块（有 id 的最近一块）分开算：
 *   重新打开时先按位置核对原文 → 对不上就在所在板块里按原文和前后文找 → 再不行在整页里找 → 原文改了几个字的按前后文和相似度找（“原文有改动”）
 *   → 实在找不到标成“原文有改动，找不到位置”，原文照样留着，不丢。比较时不看空白。
 * 只认此刻看得见的字：选区跨过没显示的内容（老师还没放开的解答、收起的块、别的步骤、另一个案例）时，划线只落在看得见的几段上；
 *   存下来的原文、前后文、笔记面板、导出里都不带没显示的字。划过的内容后来被收起时不画，重新显示时再画上（Highlight API 本来就这样）。
 *   输入框、答题框、可编辑区域、按钮、弹幕和聊天室、表情盘、面板里的选中不弹工具条。
 * 出处：自动记课程、章或案例、所在板块、知识点或题号，例如“政治经济学 · 案例07 · 绝对剩余价值 · 辨一辨 · 第2条”。
 *   知识点：政经课堂页＝概念那一节（概念名同知识图谱）；习经课堂页＝研讨题 Qn 对应的知识点（“重点概念”“去教材哪里找依据”里写的，同理论知识点总结的知识点名）；
 *   理论知识点总结页＝知识点编号和名称（如“5.2 劳动力商品”）；对不上的用最近的板块标题。
 * 存法与同步：先存本机（IndexedDB classlive-snotes，按课程＋学号分开；打不开时退到本页内存），再同步到课程后台 ck_snotes_sync
 *   （tools/cloudbase-pg-20261209-学生笔记.sql：只有本人能读写，以改动时刻晚的为准，删除只做标记）。离线能继续记，联网后补传；
 *   旁听、学生版测试页只存本机（页面上写明）；后台还没执行那份 SQL、课程“学生登录”关着、这台设备没登录时也只存本机，以后再补传。
 *   退出登录（首页“退出登录”、章节页“注销登录”都发 classlive:signout）：没同步上去的先尽量推一次，推不上去的留着（下次同一位同学登录再补传），
 *   已同步的从这台设备上清掉。
 * 不拖慢页面：页面显示以后（空闲时）再初始化；没有笔记时只挂几个事件。
 *   2026-12-10：“页面显示以后”不再只等 load（加密页自动解密时不发 load，笔记一直不启动），见文件末尾。
 * 接口：window.ClassLiveSnotes = { open(选项), leave(), list(课程), state() }。
 */
(function () {
  'use strict';
  if (window.ClassLiveSnotes) return;
  const config = window.CLASS_LIVE_CONFIG || {};
  const Live = window.ClassLive;
  if (!Live || !config.provider || config.provider === 'off' || config.provider === 'offline') return;
  const COURSES = {
    'political-economy': { short: '政治经济学', title: '马克思主义政治经济学', review: '理论知识点总结', unitWord: '案例' },
    'fin-default': { short: '金融违约', title: '金融违约纠纷案例研习', review: '核心概念与裁判规则总结', unitWord: '案例' },
    'judicial-finance': { short: '司法金融', title: '司法金融案例与法律文书撰写', review: '理论知识点总结', unitWord: '章' },
    'xjp-economy': { short: '习近平经济思想概论', title: '习近平经济思想概论', review: '理论知识点总结', unitWord: '章' },
    'fin-markets': { short: '金融机构与市场', title: '金融机构与市场', review: '', unitWord: '次课' },
    'fin-ethics': { short: '金融伦理与项目实操', title: '金融伦理与项目实操', review: '', unitWord: '次课' },
  };
  const HOME = !config.course && Boolean(document.querySelector('[data-hub]'));
  const course = HOME ? '' : config.course;
  if (!HOME && !COURSES[course]) return;
  const SESSION = !HOME && config.kind === 'session-html';
  const unit = HOME ? '' : String(config.unit || (Live.unitOf && Live.unitOf()) || '');
  const HERE_FILE = HOME ? '' : (location.pathname.split('/').pop() || `${unit}.html`);
  const SUB_FILE = SESSION && HERE_FILE !== `${unit}.html` ? HERE_FILE : '';
  const REF = HOME || config.kind ? null : window.ClassRef || null;                           // 阶段 396：知识图谱、理论知识点总结两页（live-ref.js 放正文）
  const GRAPH = Boolean(REF && REF.kind === 'graph');                                        // 知识图谱页
  const REVIEW = !HOME && !config.kind && !GRAPH && (Boolean(REF) || Boolean(document.querySelector('.nt-chapter')));   // 理论知识点总结页
  const CLASS = !HOME && Boolean(config.kind) && (/^(ch|case)\d\d$/.test(unit)
    || (SESSION && /^(ls|mid)\d\d$/.test(unit) && !config.bankPage && !/-(sim|bank|broker|start)\.html$/.test(HERE_FILE)));   // 学生课堂页（期中考查作业页 examNN、模拟与游戏页不做）
  if (!HOME && !REVIEW && !GRAPH && !CLASS) return;
  const PAGE = GRAPH ? 'graph' : REVIEW ? 'review' : 'class';   // 笔记上的 page
  const titleOf = (page, c) => (page === 'graph' ? '知识图谱' : (COURSES[c] || {}).review || '');
  const PE = course === 'political-economy' || course === 'fin-default' || course === 'judicial-finance';
  const PREVIEW = !HOME && Number(new URLSearchParams(location.search).get('preview')) > 0;   // 学生版测试页（老师以“王不凡”身份看）
  const OVERLAY = !HOME && /^\/teacher\//.test(location.pathname);   // 课堂完整版（投屏页）、教师端的图谱和总结：老师自己的笔记（阶段 390、396）
  const TRIAL = OVERLAY && Boolean(window.ClassTrial && window.ClassTrial.on);   // 试讲中：不连云端

  // ---------------- 小工具 ----------------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const squash = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const noWs = (v) => String(v == null ? '' : v).replace(/\s+/g, '');
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 存不下就算了 */ } };
  const one = (v) => (Array.isArray(v) ? v[0] : v) || {};
  const newId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmtTime = (ms) => { if (!ms) return ''; const d = new Date(ms); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const hhmm = (ms) => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const stampDay = () => { const d = new Date(); return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`; };
  const missingFn = (p) => /PGRST202|42883|Could not find the function|未知的后台函数/.test(String((p && p.message) || p));
  const coarse = () => window.matchMedia('(pointer: coarse)').matches || (window.innerWidth < 700 && 'ontouchstart' in window);
  const idle = (fn, wait = 1500) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: wait }) : setTimeout(fn, 200));
  const CN = '零一二三四五六七八九';
  const cnNum = (n) => (n <= 10 ? (n === 10 ? '十' : CN[n]) : n < 20 ? `十${CN[n - 10]}` : `${CN[Math.floor(n / 10)]}十${n % 10 ? CN[n % 10] : ''}`);
  const unitName = (u, c) => {
    const s = String(u || '');
    if (/^mid\d\d$/.test(s)) return '期中经营模拟';
    const ls = s.match(/^ls(\d\d)$/);
    if (ls) return `第${Number(ls[1])}次课`;
    const m = s.match(/^(ch|case)(\d\d)$/);
    if (!m) return s;
    if (m[1] === 'ch') return Number(m[2]) === 0 ? '导论' : `第${cnNum(Number(m[2]))}章`;
    const uw = (COURSES[c || course] || {}).unitWord;
    return uw === '章' ? `第${m[2]}章` : `案例${m[2]}`;
  };
  const unitOrder = (u) => { const m = String(u || '').match(/(\d+)/); return m ? Number(m[1]) : 999; };

  // 四种划线颜色（和网站的墨绿、朱红、金、米白相配；划线上的字保持原来的深色）
  const COLORS = [
    { id: 'y', name: '金黄', bg: 'rgba(242, 196, 64, .42)', solid: '#e9b831', line: '#8a5f00', word: 'C9A227', print: '#f8e3a3' },
    { id: 'g', name: '青绿', bg: 'rgba(63, 168, 141, .30)', solid: '#3fa88d', line: '#1f6455', word: '3FA88D', print: '#cfe9e0' },
    { id: 'b', name: '天蓝', bg: 'rgba(86, 146, 214, .30)', solid: '#5692d6', line: '#2c5d9e', word: '5692D6', print: '#d4e3f5' },
    { id: 'r', name: '赭红', bg: 'rgba(205, 104, 78, .30)', solid: '#cd684e', line: '#9a3a22', word: 'C0583A', print: '#f2d2c8' },
  ];
  const colorOf = (id) => COLORS.find((c) => c.id === id) || COLORS[0];
  const LIMIT = { quote: 1000, body: 2000, notes: 2000, push: 200 };
  const KEY = { intro: 'classlive-snote-intro', color: 'classlive-snote-color', goto: 'classlive-snote-goto', purge: 'classlive-snote-purge', overlay: 'classlive-snote-overlay' };

  // ---------------- 本机存储：IndexedDB（打不开时退到本页内存） ----------------
  const memory = { notes: new Map(), meta: new Map() };
  let dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      setTimeout(() => finish(null), 5000);
      try {
        const req = window.indexedDB.open('classlive-snotes', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'k' }).createIndex('o', 'o');
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'k' });
        };
        req.onsuccess = () => finish(req.result);
        req.onerror = () => finish(null);
        req.onblocked = () => finish(null);
      } catch (error) { finish(null); }
    });
    return dbp;
  }
  const tx = async (store, mode, fn) => {
    const db = await idb();
    if (!db) return fn(null);
    return new Promise((resolve) => {
      let out;
      try {
        const t = db.transaction(store, mode);
        out = fn(t.objectStore(store));
        t.oncomplete = () => resolve(out && out.result !== undefined && out.readyState ? out.result : out);
        t.onerror = () => resolve(null);
        t.onabort = () => resolve(null);
      } catch (error) { resolve(fn(null)); }
    });
  };
  const store = {
    async all(owner) {
      const db = await idb();
      if (!db) return Array.from(memory.notes.values()).filter((r) => r.o === owner);
      return new Promise((resolve) => {
        try {
          const req = db.transaction('notes', 'readonly').objectStore('notes').index('o').getAll(owner);
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        } catch (error) { resolve([]); }
      });
    },
    async put(records) {
      if (!records.length) return;
      await tx('notes', 'readwrite', (s) => { records.forEach((r) => (s ? s.put(r) : memory.notes.set(r.k, r))); });
    },
    async remove(keys) {
      if (!keys.length) return;
      await tx('notes', 'readwrite', (s) => { keys.forEach((k) => (s ? s.delete(k) : memory.notes.delete(k))); });
    },
    async every() {
      const db = await idb();
      if (!db) return Array.from(memory.notes.values());
      return new Promise((resolve) => {
        try {
          const req = db.transaction('notes', 'readonly').objectStore('notes').getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        } catch (error) { resolve([]); }
      });
    },
    async meta(owner, value) {
      const db = await idb();
      if (value === undefined) {
        if (!db) return memory.meta.get(owner) || {};
        return new Promise((resolve) => {
          try {
            const req = db.transaction('meta', 'readonly').objectStore('meta').get(owner);
            req.onsuccess = () => resolve((req.result && req.result.v) || {});
            req.onerror = () => resolve({});
          } catch (error) { resolve({}); }
        });
      }
      if (!db) { memory.meta.set(owner, value); return value; }
      await tx('meta', 'readwrite', (s) => { s.put({ k: owner, v: value }); });
      return value;
    },
  };

  // ---------------- 后台 ----------------
  let backendCache = null;
  function backend() {
    if (HOME) return window.ClassJoin && window.ClassJoin.backend;
    if (!backendCache) { try { backendCache = Live.create(config); } catch (error) { backendCache = null; } }
    return backendCache;
  }

  // ---------------- 这台设备上的这位同学（和 live-student.js、live-presence.js 同一套认法） ----------------
  function pageIdentity() {
    if (OVERLAY) return { sid: 'TEACHER', name: '老师', mode: TRIAL ? 'trial' : 'sync', classroom: 0, chapter: unit };   // 课堂完整版：老师的笔记本
    if (PREVIEW) return { sid: 'WBF0001', name: '王不凡', mode: 'preview', classroom: Number(new URLSearchParams(location.search).get('preview')) || 0 };
    const last = load('classlive-student', {}) || {};
    const mine = load(`classlive-student:${course}:${unit}`, null);
    const view = load(`classlive-view:${course}:${unit}`, null);
    let id = (last.course === course && last.chapter === unit) || !(mine && mine.classroom) ? last : mine;
    if (!(id && id.sid && id.course === course)) {
      // 这一章没在这台设备上登录过（只查看、或从“我的笔记”跳过来）：找本机这门课最近一次的身份
      let best = null;
      try {
        Object.keys(localStorage).filter((k) => k.indexOf(`classlive-student:${course}:`) === 0).forEach((k) => {
          const v = load(k, null);
          if (v && v.sid && (!best || Number(v.joined_at || 0) > Number(best.joined_at || 0))) best = v;
        });
      } catch (error) { best = null; }
      const ids = (load('classlive-leave-ids', {}) || {})[course];
      const me = load('classlive-hub-me', null);
      id = best || (ids && ids.sid ? ids : null) || (me && me.sid ? { ...me, course } : null) || {};
    }
    const viewing = Boolean(view && view.classroom && (!id.joined_at || Number(view.at) > Number(id.joined_at)));
    // 记在笔记上的课堂（以后从别的页面跳回来时凭它取钥匙）：只查看的那个课堂，或这一章登录的课堂；复习资料页各章是同一份，这门课的哪个课堂都行
    const room = viewing ? Number(view.classroom) || 0 : id.course === course && (PAGE !== 'class' || id.chapter === unit) ? Number(id.classroom) || 0 : 0;
    return { sid: String(id.sid || '').replace(/\s+/g, '').toUpperCase(), name: id.name || '', mode: id.audit ? 'audit' : id.sid ? 'sync' : 'guest', classroom: room, chapter: id.chapter || '' };
  }

  // ---------------- 笔记本：每门课＋学号一本（本机一份，和后台同步） ----------------
  const books = new Map();
  const listeners = new Set();
  const changed = (book, ids) => listeners.forEach((fn) => { try { fn(book, ids); } catch (error) { console.warn('[我的笔记]', error); } });
  function getBook(courseId, sid, mode) {
    const owner = `${courseId}|${sid || '~local'}`;
    let book = books.get(owner);
    if (!book) {
      book = { owner, course: courseId, sid: sid || '', mode, notes: new Map(), meta: {}, status: 'idle', note: '', timer: 0, busy: false, lastCall: 0, ready: null, full: false };
      book.ready = (async () => {
        const [rows, meta] = await Promise.all([store.all(owner), store.meta(owner)]);
        rows.forEach((r) => book.notes.set(r.id, r));
        book.meta = meta || {};
      })();
      books.set(owner, book);
    }
    if (mode && book.mode !== mode) book.mode = mode;
    return book;
  }
  const liveNotes = (book) => Array.from(book.notes.values()).filter((n) => !n.del);
  const record = (book, fields) => ({ k: `${book.owner}|${fields.id}`, o: book.owner, course: book.course, sid: book.sid, s: 0, rev: 0, ...fields });
  async function upsert(book, note, opts = {}) {
    const rec = record(book, { ...note, err: '', at: opts.keepAt ? note.at : Date.now(), s: opts.synced ? 1 : 0 });
    book.notes.set(rec.id, rec);
    await store.put([rec]);
    if (!opts.synced) schedule(book, opts.delay == null ? 1500 : opts.delay);
    changed(book, [rec.id]);
    return rec;
  }

  // ---------------- 同步 ----------------
  const STATUS_TEXT = {
    idle: '笔记存在这台设备上',
    ok: '已同步到课程后台',
    saving: '正在同步……',
    pending: '已存在这台设备上，稍后同步',
    offline: '离线：已存在这台设备上，联网后自动同步',
    preview: '学生版测试页：笔记只存在这台设备上',
    audit: '旁听：笔记只存在这台设备上，不同步到课程后台',
    guest: '还没有登录：笔记只存在这台设备上',
    login: '只存在这台设备上：从“我的课堂”进入本课程的课堂以后自动同步',
    closed: '这门课暂停开放：笔记只存在这台设备上，恢复开放后自动同步',
    nosql: '课程后台还没开通笔记同步：笔记只存在这台设备上',
    busy: '同步太频繁，稍后自动再试',
    error: '这次没同步上：已存在这台设备上，稍后再试',
    full: '这门课的笔记已到 2000 条上限：新的只存在这台设备上',
  };
  // 课堂完整版：同样的状态，说法换成老师的
  if (OVERLAY) Object.assign(STATUS_TEXT, {
    idle: '笔记存在这台电脑上', ok: '已同步到教师账号', pending: '已存在这台电脑上，稍后同步', offline: '离线：已存在这台电脑上，联网后自动同步',
    trial: '试讲中：笔记先存在这台电脑上，退出试讲后自动同步',
    login: '只存在这台电脑上：登录教师工作台以后自动同步（后台要先执行过 tools/cloudbase-pg-20261211-课堂完整版笔记.sql）',
    nosql: '课程后台还没开通笔记同步：笔记只存在这台电脑上', error: '这次没同步上：已存在这台电脑上，稍后再试',
    full: '这门课的笔记已到 2000 条上限：新的只存在这台电脑上',
  });
  function statusOf(book) {
    if (book.mode === 'preview' || book.mode === 'audit' || book.mode === 'guest' || book.mode === 'trial') return book.mode;
    if (book.status === 'ok' && Array.from(book.notes.values()).some((n) => !n.s)) return 'pending';
    return book.status;
  }
  function schedule(book, delay) {
    if (book.mode !== 'sync') { changed(book, []); return; }
    clearTimeout(book.timer);
    const wait = Math.max(delay, 3000 - (Date.now() - book.lastCall));
    book.timer = setTimeout(() => runSync(book), wait);
  }
  function adopt(book, row) {
    const local = book.notes.get(row.id);
    if (local && !local.s && Number(local.at) > Number(row.at)) return null;   // 本机改得更晚、还没传上去：留本机的（下次推上去）
    if (row.del) {
      if (!local) return null;
      return record(book, { ...local, del: true, at: Number(row.at), s: 1, rev: Number(row.rev) || 0 });
    }
    return record(book, { id: row.id, unit: row.unit || '', page: row.page || 'class', kind: row.kind || 'mark', color: row.color || '', quote: row.quote || '',
      body: row.body || '', data: row.data || {}, at: Number(row.at) || 0, made: Number(row.made) || Number(row.at) || 0, del: false, s: 1, rev: Number(row.rev) || 0 });
  }
  async function runSync(book, opts = {}) {
    if (book.mode !== 'sync' || book.busy) return;
    await book.ready;
    if (navigator.onLine === false) { book.status = 'offline'; changed(book, []); return; }
    const api = backend();
    if (!api) { book.status = 'login'; changed(book, []); return; }
    book.busy = true;
    book.status = 'saving';
    changed(book, []);
    let rounds = 0;
    try {
      const session = await Promise.resolve(api.session ? api.session() : {}).catch(() => null);
      if (!session) { book.status = 'login'; return; }
      for (;;) {
        rounds += 1;
        const dirty = Array.from(book.notes.values()).filter((n) => !n.s);
        // 还没同步过就删掉的：后台本来没有，不用传
        const drop = dirty.filter((n) => n.del && !n.rev);
        if (drop.length) { drop.forEach((n) => { n.s = 1; }); await store.put(drop); }
        // 刚点“＋笔记”、还一个字没写的：先不传
        const push = dirty.filter((n) => !(n.del && !n.rev) && !(n.kind === 'note' && !noWs(n.body) && !n.rev) && !n.err).slice(0, LIMIT.push);
        const changes = push.map((n) => ({ id: n.id, unit: n.unit, page: n.page, kind: n.kind, color: n.color, quote: n.quote, body: n.body, data: n.data, at: n.at, made: n.made, del: Boolean(n.del) }));
        book.lastCall = Date.now();
        const res = one(await api.rpc('ck_snotes_sync', { p_course: book.course, p_sid: book.sid, p_since: Number(book.meta.since) || 0, p_changes: changes }));
        if (res.status === 'busy') { book.status = 'busy'; clearTimeout(book.timer); book.timer = setTimeout(() => runSync(book), (Number(res.wait) || 20) * 1000 + 500); return; }
        if (res.status !== 'ok') { book.status = ['login', 'closed', 'invalid'].includes(res.status) ? (res.status === 'invalid' ? 'error' : res.status) : 'error'; return; }
        const writes = [];
        const sent = new Map(push.map((n) => [n.id, n]));
        (res.saved || []).forEach((s) => {
          const n = book.notes.get(s.id);
          const was = sent.get(s.id);
          if (n && was && Number(n.at) === Number(was.at)) { n.s = 1; n.rev = Number(s.rev) || n.rev || 0; writes.push(n); }
        });
        (res.rejected || []).forEach((r) => {
          const n = book.notes.get(r.id);
          if (!n) return;
          if (r.why === 'full') book.full = true;
          n.err = r.why;
          writes.push(n);
        });
        const touched = [];
        (res.stale || []).concat(res.notes || []).forEach((row) => {
          const rec = adopt(book, row);
          if (rec) { book.notes.set(rec.id, rec); writes.push(rec); touched.push(rec.id); }
        });
        await store.put(writes);
        book.meta = { ...book.meta, since: Number(res.since) || Number(book.meta.since) || 0, at: Date.now() };
        await store.meta(book.owner, book.meta);
        if (touched.length) changed(book, touched);
        const moreDirty = Array.from(book.notes.values()).some((n) => !n.s && !n.err);
        if (!res.more && !(moreDirty && push.length === LIMIT.push)) break;
        if (rounds >= 20) break;
        await new Promise((r) => setTimeout(r, 1200));
      }
      book.status = book.full ? 'full' : 'ok';
      book.syncedAt = Date.now();
    } catch (problem) {
      book.status = missingFn(problem) ? 'nosql' : navigator.onLine === false ? 'offline' : 'error';
      if (book.status === 'error') console.warn('[我的笔记] 同步没有完成', problem);
    } finally {
      book.busy = false;
      changed(book, []);
    }
    // 同步的时候又改了：再传一次
    if (book.status === 'ok' && Array.from(book.notes.values()).some((n) => !n.s && !n.err)) schedule(book, 1500);
  }
  window.addEventListener('online', () => books.forEach((b) => { if (b.mode === 'sync') schedule(b, 200); }));
  window.addEventListener('offline', () => books.forEach((b) => { if (b.mode === 'sync') { b.status = 'offline'; changed(b, []); } }));
  document.addEventListener('visibilitychange', () => {
    books.forEach((b) => {
      if (b.mode !== 'sync') return;
      if (document.hidden) { if (Array.from(b.notes.values()).some((n) => !n.s)) runSync(b); }
      else if (!b.lastCall || Date.now() - b.lastCall > 60000) schedule(b, 300);
    });
  });
  setInterval(() => { if (!document.hidden) books.forEach((b) => { if (b.mode === 'sync' && Date.now() - b.lastCall > 180000) schedule(b, 0); }); }, 60000);

  // 退出登录：没同步上去的先尽量推一次（推不上去的留着），已同步的从这台设备上清掉
  async function purgeSynced() {
    const rows = await store.every();
    const keys = rows.filter((r) => r.s).map((r) => r.k);
    await store.remove(keys);
    const owners = new Set(rows.map((r) => r.o));
    for (const o of owners) await store.meta(o, {});   // 下次登录从头取
    books.forEach((b) => { Array.from(b.notes.values()).forEach((n) => { if (n.s) b.notes.delete(n.id); }); b.meta = {}; changed(b, []); });
    save(KEY.purge, 0);
    return keys.length;
  }
  async function leave() {
    save(KEY.purge, Date.now());   // 页面马上要跳走时，下次打开任何一页先把这件事做完
    const pending = Array.from(books.values()).filter((b) => b.mode === 'sync');
    await Promise.all(pending.map((b) => Promise.race([runSync(b), new Promise((r) => setTimeout(r, 2500))])));
    return purgeSynced();
  }
  window.addEventListener('classlive:signout', () => { leave().catch(() => {}); });
  // 点“退出登录”“注销登录”的那一刻（还没确认、后台还没忘掉这台设备）先推一次，免得退出以后推不上去
  document.addEventListener('click', (event) => {
    const hit = event.target && event.target.closest && event.target.closest('[data-cl-switch], [data-hub-logout]');
    if (hit) books.forEach((b) => { if (b.mode === 'sync' && Array.from(b.notes.values()).some((n) => !n.s)) runSync(b); });
  }, true);
  if (Number(load(KEY.purge, 0)) > 0) purgeSynced().catch(() => {});

  // ---------------- 样式 ----------------
  let styled = false;
  function addStyle() {
    if (styled) return;
    styled = true;
    const st = document.createElement('style');
    st.dataset.readable = 'panel';
    const hl = COLORS.map((c) => `::highlight(sn-${c.id}) { background-color: ${c.bg}; color: inherit; }
  ::highlight(sn-${c.id}c) { background-color: ${c.bg}; color: inherit; text-decoration: underline dotted 2px ${c.line}; text-underline-offset: 4px; }`).join('\n  ');
    st.textContent = `
  ${hl}
  ::highlight(sn-act) { text-decoration: underline solid 2px #201c18; text-underline-offset: 4px; }
  ::highlight(sn-flash) { background-color: rgba(255, 171, 64, .75); color: inherit; }
  .sn-root { display: contents; }
  .sn-layer { position: absolute; left: 0; top: 0; width: 0; height: 0; z-index: 4; pointer-events: none; }   /* 盖在正文上、压在吸顶的目录和顶栏（z-index 5 以上）下面 */
  .sn-mlayer { position: fixed; inset: 0; z-index: 2147483020; pointer-events: none; overflow: hidden; }   /* 阶段 410：修炼场、闯关结果幕等弹层内的批注记号与兼容色块 */
  .sn-block { position: absolute; border-radius: 2px; mix-blend-mode: multiply; pointer-events: none; }
  .sn-mlayer .sn-block.is-dark { mix-blend-mode: screen; }
  .sn-block.is-flash { background: rgba(255, 171, 64, .75) !important; }
  .sn-block.is-act { box-shadow: inset 0 -2px 0 #201c18; }
  .sn-badge { position: absolute; display: grid; place-items: center; width: 17px; height: 17px; margin: 0; padding: 0; border: 1.5px solid #fff; border-radius: 50% 50% 50% 3px;
    background: var(--sn-c, #8a5f00); color: #fff; box-shadow: 0 1px 4px rgba(0,0,0,.25); cursor: pointer; pointer-events: auto; font: 700 10px/1 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .sn-badge svg { width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; }
  .sn-add { position: absolute; display: inline-flex; align-items: center; gap: 3px; height: 24px; margin: 0; padding: 0 9px 0 7px; border: 1px dashed rgba(35, 101, 95, .5); border-radius: 999px;
    background: rgba(255, 253, 248, .92); color: #23655f; font: 700 12.5px/1 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; letter-spacing: .02em;
    white-space: nowrap; cursor: pointer; pointer-events: auto; transition: background .15s, border-color .15s; }   /* 2026-12-10 补丁 b：原来半透明（0.5）太不显眼，改成不透明 */
  .sn-add:hover, .sn-add:focus-visible { border-style: solid; background: #eef6f2; outline: none; }
  .sn-add.has-notes { border-style: solid; background: #f1f7f4; }
  .sn-add b { font-weight: 800; }
  html.clp-fs .sn-add, html.cl-st .sn-add { display: none !important; }
  html.clp-fs-rot .sn-layer, html.st-on .sn-layer, html.sn-printing .sn-layer, html.sn-printing .sn-mlayer { display: none !important; }
  .sn-bar, .sn-card, .sn-toast, .sn-drawer, .sn-fab { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; color: #201c18; }
  .sn-bar { position: fixed; z-index: 2147483100; display: flex; align-items: center; gap: 4px; padding: 5px 6px; border-radius: 12px; background: rgba(32, 28, 24, .94);
    box-shadow: 0 8px 24px rgba(0,0,0,.28); user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  .sn-bar[hidden], .sn-card[hidden], .sn-drawer[hidden], .sn-toast[hidden], .sn-fab[hidden] { display: none !important; }
  .sn-bar button { display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 32px; min-width: 32px; margin: 0; padding: 0 9px; border: 0; border-radius: 8px;
    background: transparent; color: #fff; font: 700 13.5px/1 inherit; font-family: inherit; cursor: pointer; }
  .sn-bar button:hover, .sn-bar button:focus-visible { background: rgba(255,255,255,.14); outline: none; }
  .sn-bar .sn-dot { width: 32px; padding: 0; }
  .sn-dot i { display: block; width: 19px; height: 19px; border: 2px solid rgba(255,255,255,.85); border-radius: 50%; background: var(--sn-c); }
  .sn-bar .sn-sep { width: 1px; height: 22px; margin: 0 3px; background: rgba(255,255,255,.22); }
  .sn-bar svg, .sn-card svg, .sn-drawer svg, .sn-fab svg, .sn-panelbtn svg, .sn-add svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: 0 0 auto; }
  .sn-panelbtn svg, .sn-add svg { width: 14px; height: 14px; }
  .sn-card { position: fixed; z-index: 2147483100; width: min(360px, calc(100vw - 20px)); box-sizing: border-box; padding: 12px 14px 12px; border: 1px solid rgba(35,101,95,.28); border-radius: 14px;
    background: #fffdf8; box-shadow: 0 14px 40px rgba(40,30,20,.22); font-size: 14px; line-height: 1.6; }
  .sn-card-top { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
  .sn-card-top .sn-dot { width: 28px; height: 28px; padding: 0; border: 0; background: none; cursor: pointer; display: grid; place-items: center; border-radius: 50%; }
  .sn-card-top .sn-dot i { width: 20px; height: 20px; border-color: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.15); }
  .sn-card-top .sn-dot[aria-pressed="true"] i { box-shadow: 0 0 0 2px #201c18; }
  .sn-card-top .sn-grow { flex: 1 1 auto; }
  .sn-icon { display: inline-grid; place-items: center; width: 30px; height: 30px; margin: 0; padding: 0; border: 1px solid rgba(70,51,34,.16); border-radius: 8px; background: #fff; color: #4a443c; cursor: pointer; }
  .sn-icon:hover, .sn-icon:focus-visible { border-color: #23655f; color: #23655f; outline: none; }
  .sn-icon.is-danger:hover { border-color: #a4492d; color: #a4492d; }
  .sn-card-quote { margin: 0 0 8px; padding: 6px 10px; border-left: 3px solid var(--sn-c, #c9a227); border-radius: 0 8px 8px 0; background: #fbf6ea;
    font: 14.5px/1.7 "Songti SC", "STSong", "SimSun", serif; color: #201c18; max-height: 7.2em; overflow: auto; }
  .sn-card textarea { display: block; box-sizing: border-box; width: 100%; min-height: 76px; margin: 0; padding: 8px 10px; border: 1.5px solid rgba(35,101,95,.28); border-radius: 10px;
    background: #fff; color: #201c18; font: 14.5px/1.65 inherit; font-family: inherit; resize: vertical; }
  .sn-card textarea:focus { outline: none; border-color: #23655f; box-shadow: 0 0 0 3px rgba(35,101,95,.14); }
  .sn-card-src { margin: 8px 0 0; color: #6d6259; font-size: 12.5px; line-height: 1.5; }
  .sn-card-len { float: right; margin-left: 8px; color: #23655f; font-weight: 700; font-variant-numeric: tabular-nums; }
  .sn-card-len.is-near { color: #c47a12; }
  .sn-card-state { margin: 4px 0 0; color: #6d6259; font-size: 12px; }
  .sn-card-state.is-warn { color: #a4492d; }
  .sn-card-head { margin: 0 0 8px; color: #23655f; font-weight: 800; font-size: 14px; }
  .sn-card-list { display: grid; gap: 6px; max-height: 40vh; overflow: auto; margin: 0 0 8px; padding: 0; list-style: none; }
  .sn-card-list li { padding: 7px 9px; border: 1px solid rgba(70,51,34,.14); border-radius: 9px; background: #fff; font-size: 13.5px; }
  .sn-card-list li small { display: block; color: #8a7f74; font-size: 11.5px; }
  .sn-card-list li button { margin: 4px 6px 0 0; padding: 2px 9px; border: 1px solid rgba(35,101,95,.35); border-radius: 999px; background: #fff; color: #23655f; font: 700 12px/1.6 inherit; font-family: inherit; cursor: pointer; }
  .sn-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 8px; }
  .sn-mine { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; margin: 2px 0 10px; padding: 3px 6px 3px 11px; border: 1px solid rgba(70,51,34,.14); border-radius: 999px; width: fit-content;
    background: #fbf6ea; color: #5d5347; font: 700 13.5px/1.4 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; user-select: none; -webkit-user-select: none; }
  .sn-mine span { margin-right: 5px; }
  .sn-mine .sn-dot { display: grid; place-items: center; width: 32px; height: 32px; margin: 0; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; }
  .sn-mine .sn-dot i { border-color: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.15); }
  .sn-mine .sn-dot[aria-pressed="true"] i { box-shadow: 0 0 0 2.5px #201c18; }
  .sn-mine-note { margin: 0 2px 0 4px; padding: 5px 11px; border: 1px solid rgba(35,101,95,.4); border-radius: 999px; background: #fff; color: #23655f; font: 700 13px/1.3 inherit; font-family: inherit; cursor: pointer; }
  @media print { .sn-mine { display: none !important; } }
  .sn-btn { display: inline-flex; align-items: center; gap: 5px; min-height: 32px; margin: 0; padding: 0 12px; border: 1px solid rgba(35,101,95,.45); border-radius: 999px; background: #fff;
    color: #23655f; font: 700 13px/1 inherit; font-family: inherit; cursor: pointer; text-decoration: none; }
  .sn-btn:hover, .sn-btn:focus-visible { background: #eef6f2; outline: none; }
  .sn-btn.is-main { border-color: #23655f; background: #23655f; color: #fff; }
  .sn-btn.is-main:hover { background: #1c524c; }
  .sn-btn[disabled] { opacity: .45; cursor: default; }
  .sn-toast { position: fixed; left: 50%; bottom: calc(22px + env(safe-area-inset-bottom, 0px)); z-index: 2147483200; transform: translateX(-50%); display: flex; align-items: center; gap: 10px;
    max-width: min(560px, calc(100vw - 24px)); box-sizing: border-box; padding: 9px 14px; border-radius: 12px; background: rgba(32,28,24,.94); color: #fff; font-size: 13.5px; line-height: 1.55;
    box-shadow: 0 10px 28px rgba(0,0,0,.3); }
  .sn-toast button { flex: 0 0 auto; padding: 4px 10px; border: 1px solid rgba(255,255,255,.4); border-radius: 999px; background: transparent; color: #ffd98a; font: 700 13px/1.2 inherit; font-family: inherit; cursor: pointer; }
  /* 右下角“笔记”按钮（2026-12-10 补丁 b）：叠在右下角那一摞（使用说明、测试页、回到顶部……）最上面，样子同“使用说明”的胶囊（圆形图标＋两个字），
     配色用笔记的青绿；位置、高度、圆角、要不要收成圆钮由脚本照着下面那颗按钮算好，写进这几个变量（placeFab）。
     收成圆钮时（手机上、政经页目录栏挡着时）不用文档图标，圆钮里直接写“笔记”两个字（白字青绿底；单独一个图标看不出是笔记——主会话 12-10 转老师意见） */
  .sn-fab { position: fixed; right: var(--sn-fab-r, 18px); bottom: var(--sn-fab-b, 22px); z-index: 79; display: inline-flex; align-items: center; gap: 10px;
    box-sizing: border-box; height: var(--sn-fab-h, 46px); min-width: var(--sn-fab-h, 46px); margin: 0; padding: 0 18px 0 7px;
    border: 1px solid rgba(35, 101, 95, .3); border-radius: 999px; background: rgba(255, 253, 248, .95); color: #1f6455;
    box-shadow: 0 8px 22px rgba(40, 30, 20, .13), inset 0 1px 0 rgba(255, 255, 255, .8);
    font: 800 var(--sn-fab-f, 16px)/1 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; letter-spacing: .03em; white-space: nowrap;
    cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .sn-fab > i { display: grid; place-items: center; flex: none; width: var(--sn-fab-i, 34px); height: var(--sn-fab-i, 34px); border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #9fe3cc, #3fa88d 55%, #2a7d69); color: #f2fffa; box-shadow: 0 2px 6px rgba(31, 100, 85, .32); }
  .sn-fab > i svg { width: 60%; height: 60%; stroke-width: 2; }
  .sn-fab:hover, .sn-fab:focus-visible { border-color: #23655f; background: #f1f8f5; outline: none; }
  .sn-fab:focus-visible { box-shadow: 0 0 0 3px rgba(35, 101, 95, .28), 0 8px 22px rgba(40, 30, 20, .13); }
  .sn-fab.is-open { border-color: #23655f; background: #23655f; color: #fff; }   /* 抽屉开着（立在按钮上方）：按钮填满青绿，再点一下关上 */
  .sn-fab.is-compact { justify-content: center; width: var(--sn-fab-w, 42px); min-width: 0; padding: 0; border-color: #1f6455; border-radius: var(--sn-fab-rad, 999px);
    background: radial-gradient(circle at 35% 30%, #9fe3cc, #3fa88d 55%, #2a7d69); color: #fff; box-shadow: 0 6px 16px rgba(31, 100, 85, .3); }
  .sn-fab.is-compact > i { display: none; }
  .sn-fab.is-compact > span { font-size: var(--sn-fab-cf, 13px); letter-spacing: .02em; text-shadow: 0 1px 1px rgba(10, 60, 48, .55); }
  .sn-fab.is-compact:hover, .sn-fab.is-compact:focus-visible { border-color: #174f44; background: radial-gradient(circle at 35% 30%, #8fd9c0, #33997f 55%, #23705d); }
  .sn-fab.is-compact.is-open { border-color: #174f44; background: #23655f; }
  .sn-fab > b { position: absolute; top: -6px; right: -6px; min-width: 19px; height: 19px; padding: 0 5px; box-sizing: border-box; border: 2px solid #fff; border-radius: 999px;
    background: #a4492d; color: #fff; font: 800 11px/15px -apple-system, "PingFang SC", sans-serif; letter-spacing: 0; text-align: center; }
  .sn-fab > b:empty { display: none; }
  /* 全屏答题（手机一题一屏、电脑放大全屏看题）、锁定、打印笔记时不显示；大屏弹层、投票等弹窗开着时、手机上展开的学生面板压到它时由脚本加 is-covered／is-under-panel */
  .sn-fab.is-covered, .sn-fab.is-under-panel, html.clp-fs .sn-fab, html.cl-st .sn-fab, html.st-on .sn-fab, html.tw-locking .sn-fab, html.sn-printing .sn-fab,
  html.clp-fs .sn-tip, html.cl-st .sn-tip, html.st-on .sn-tip, html.tw-locking .sn-tip, html.sn-printing .sn-tip { display: none !important; }
  @media (max-width: 700px) {
    .sn-fab { transition: opacity .25s ease; }
    html.clp-scrolling .sn-fab { opacity: .28; }   /* 同右下角别的圆按钮：手机上往下翻时先变淡 */
  }
  /* 第一次的小提示（每台设备一次）：按钮左边一个小气泡，约 6 秒自己消失，点一下也消失 */
  .sn-tip { position: fixed; z-index: 80; box-sizing: border-box; max-width: 260px; margin: 0; padding: 9px 13px; border-radius: 12px; background: #2a2521; color: #fff;
    box-shadow: 0 10px 28px rgba(0, 0, 0, .28); font: 700 13.5px/1.55 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; cursor: pointer;
    animation: sn-tip-in .28s ease-out; }
  .sn-tip::after { content: ''; position: absolute; top: 50%; right: -5px; width: 11px; height: 11px; margin-top: -5.5px; background: #2a2521; transform: rotate(45deg); border-radius: 0 2px 0 0; }
  @keyframes sn-tip-in { from { opacity: 0; transform: translateX(8px); } }
  /* 从右下角按钮打开时，抽屉立在按钮正上方（右边和按钮对齐），不盖住按钮和下面那一摞；手机上、窗口太矮时照旧是整屏高的抽屉 */
  .sn-drawer.is-anchored { top: 12px; right: var(--sn-dr-r, 18px); bottom: var(--sn-dr-b, 200px); width: min(440px, calc(100vw - 24px)); border: 1px solid rgba(35, 101, 95, .25);
    border-radius: 16px; overflow: hidden; box-shadow: 0 18px 48px rgba(40, 30, 20, .22); transform-origin: 100% 100%; animation: sn-pop .18s ease-out; }
  @keyframes sn-pop { from { opacity: 0; transform: translateY(12px); } }
  html.sn-dr-open .clp-pv-pop:not([hidden]) { visibility: hidden; }   /* 学生版测试页“测试页”上方的小卡片层级比抽屉高：抽屉开着时先藏起来，关上再出来 */
  @media (prefers-reduced-motion: reduce) { .sn-drawer.is-anchored, .sn-tip { animation: none; } .sn-fab { transition: none !important; } }
  @media print { .sn-fab, .sn-tip, .sn-bar, .sn-card, .sn-toast, .sn-drawer, .sn-layer { display: none !important; } }
  .sn-panelrow { padding: 0 14px 10px; }
  .clp-progress[hidden] + .sn-panelrow, .clp-body > .sn-panelrow:first-child { padding-top: 10px; }
  .clp-gate .sn-panelrow, .is-gate .sn-panelrow { padding: 8px 0 0; }
  .sn-panelbtn { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; min-height: 34px; box-sizing: border-box; padding: 3px 12px; border: 1px solid #9cc7bb;
    border-radius: 10px; background: linear-gradient(180deg, #f3faf7, #dcefe8); color: #1f6455; box-shadow: inset 0 1px 0 rgba(255,255,255,.9);
    font: 800 12.5px/1.4 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; white-space: nowrap; cursor: pointer; }
  .sn-panelbtn:hover, .sn-panelbtn:focus-visible { border-color: #23655f; background: linear-gradient(180deg, #e9f5f0, #cfe7de); outline: none; }
  .sn-panelbtn small { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: #4f7f73; font-size: 11.5px; font-weight: 700; }
  .sn-panelbtn em { font-style: normal; padding: 0 6px; border-radius: 999px; background: #23655f; color: #fff; font-size: 11px; }
  .sn-drawer { position: fixed; top: 0; right: 0; bottom: 0; z-index: 2147483050; display: flex; flex-direction: column; width: min(440px, 100vw); box-sizing: border-box;
    border-left: 1px solid rgba(35,101,95,.25); background: #faf6ee; box-shadow: -18px 0 40px rgba(40,30,20,.18); font-size: 14px; line-height: 1.6; }
  .sn-dr-head { display: flex; align-items: center; gap: 10px; padding: 14px 16px 10px; border-bottom: 1px solid rgba(70,51,34,.12); background: #fffdf8; }
  .sn-dr-head h2 { flex: 1 1 auto; margin: 0; color: #201c18; font: 800 19px/1.3 "Songti SC", "STSong", serif; }
  .sn-dr-head h2 small { display: block; margin-top: 2px; color: #6d6259; font: 600 12px/1.4 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .sn-dr-state { display: inline-flex; align-items: center; gap: 5px; max-width: 46%; color: #23655f; font-size: 12px; font-weight: 700; line-height: 1.35; text-align: right; }
  .sn-dr-state.is-warn { color: #a4492d; }
  .sn-dr-state i { flex: 0 0 auto; width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
  .sn-dr-body { flex: 1 1 auto; overflow: auto; padding: 10px 16px 16px; overscroll-behavior: contain; }
  .sn-intro { margin: 0 0 10px; padding: 9px 12px; border: 1px solid rgba(184,128,26,.35); border-radius: 10px; background: #fff7e2; color: #5a3a00; font-size: 13px; line-height: 1.6; }
  .sn-intro button { margin-left: 6px; padding: 1px 9px; border: 1px solid rgba(90,58,0,.35); border-radius: 999px; background: #fff; color: #5a3a00; font: 700 12px/1.6 inherit; font-family: inherit; cursor: pointer; }
  .sn-tabs { display: flex; gap: 4px; margin: 0 0 10px; padding: 3px; border-radius: 11px; background: rgba(70,51,34,.07); }
  .sn-tabs button { flex: 1 1 0; min-width: 0; min-height: 34px; padding: 0 8px; border: 0; border-radius: 9px; background: transparent; color: #4a443c; font: 700 13.5px/1.2 inherit; font-family: inherit;
    cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sn-tabs button[aria-pressed="true"] { background: #fff; color: #23655f; box-shadow: 0 1px 4px rgba(0,0,0,.12); }
  .sn-tabs button em { font-style: normal; color: #8a7f74; font-size: 12px; font-weight: 600; }
  .sn-search { display: flex; align-items: center; gap: 6px; margin: 0 0 8px; padding: 0 10px; border: 1.5px solid rgba(35,101,95,.25); border-radius: 10px; background: #fff; }
  .sn-search input { flex: 1 1 auto; min-width: 0; height: 36px; border: 0; background: transparent; color: #201c18; font: 14px/1 inherit; font-family: inherit; outline: none; }
  .sn-search:focus-within { border-color: #23655f; }
  .sn-filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 12px; }
  .sn-filters button { display: inline-flex; align-items: center; gap: 5px; min-height: 28px; padding: 0 10px; border: 1px solid rgba(70,51,34,.18); border-radius: 999px; background: #fff;
    color: #4a443c; font: 700 12.5px/1 inherit; font-family: inherit; cursor: pointer; }
  .sn-filters button i { width: 12px; height: 12px; border-radius: 50%; background: var(--sn-c); box-shadow: 0 0 0 1px rgba(0,0,0,.1); }
  .sn-filters button[aria-pressed="true"] { border-color: #23655f; background: #23655f; color: #fff; }
  .sn-group { margin: 0 0 14px; }
  .sn-group > h3 { margin: 0 0 6px; padding: 4px 0; border-bottom: 1.5px solid rgba(35,101,95,.25); color: #1f5a50; font: 800 15.5px/1.4 "Songti SC", "STSong", serif; }
  .sn-group > h3 small { margin-left: 6px; color: #8a7f74; font: 600 12px/1 -apple-system, "PingFang SC", sans-serif; }
  .sn-kgroup > h4 { margin: 8px 0 6px; color: #a4492d; font-size: 13.5px; font-weight: 800; }
  .sn-item { margin: 0 0 8px; padding: 9px 11px; border: 1px solid rgba(70,51,34,.13); border-left: 4px solid var(--sn-c, #c9a227); border-radius: 10px; background: #fffdf8; }
  .sn-item.is-note { border-left-color: #23655f; }
  .sn-item.is-memo { border-left-color: #a4492d; background: #fffaf6; }
  .sn-item blockquote { margin: 0 0 4px; color: #201c18; font: 14.5px/1.7 "Songti SC", "STSong", "SimSun", serif; word-break: break-word; }
  .sn-item .sn-body { margin: 2px 0 4px; color: #23453f; font-size: 13.5px; white-space: pre-wrap; word-break: break-word; }
  .sn-item .sn-body b { color: #23655f; }
  .sn-item .sn-meta { color: #8a7f74; font-size: 11.5px; line-height: 1.5; }
  .sn-item .sn-warn { display: inline-block; margin: 2px 0; padding: 0 7px; border-radius: 999px; background: #fbe9e3; color: #a4492d; font-size: 11.5px; font-weight: 700; }
  .sn-item .sn-tag { display: inline-block; margin: 2px 0; padding: 0 7px; border-radius: 999px; background: #eef6f2; color: #23655f; font-size: 11.5px; font-weight: 700; }
  .sn-item .sn-acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .sn-item .sn-acts button { min-height: 26px; padding: 0 10px; border: 1px solid rgba(35,101,95,.35); border-radius: 999px; background: #fff; color: #23655f; font: 700 12px/1 inherit; font-family: inherit; cursor: pointer; }
  .sn-item .sn-acts button.is-danger { border-color: rgba(164,73,45,.35); color: #a4492d; }
  .sn-item textarea { display: block; box-sizing: border-box; width: 100%; min-height: 64px; margin: 6px 0 0; padding: 7px 9px; border: 1.5px solid rgba(35,101,95,.3); border-radius: 8px; background: #fff;
    color: #201c18; font: 14px/1.6 inherit; font-family: inherit; resize: vertical; }
  .sn-empty { margin: 18px 0; color: #8a7f74; font-size: 13.5px; text-align: center; }
  .sn-more { display: block; margin: 6px auto 12px; }
  .sn-dr-foot { padding: 10px 16px calc(12px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid rgba(70,51,34,.12); background: #fffdf8; }
  .sn-dr-foot p { margin: 0 0 6px; color: #6d6259; font-size: 12px; }
  .sn-dr-foot label { display: inline-flex; align-items: center; gap: 4px; margin-right: 10px; font-size: 13px; color: #4a443c; }
  .sn-dr-foot .sn-row { margin-top: 6px; }
  .sn-dr-foot .sn-link { padding: 0; border: 0; background: none; color: #6d6259; font: 12px/1.6 inherit; font-family: inherit; text-decoration: underline; cursor: pointer; }
  .sn-backdrop { position: fixed; inset: 0; z-index: 2147483040; background: rgba(32,28,24,.28); }
  .sn-backdrop[hidden] { display: none; }
  @media (max-width: 700px) {
    .sn-drawer { width: 100vw; border-left: 0; }
    .sn-card { left: 8px !important; right: 8px; width: auto; bottom: calc(10px + env(safe-area-inset-bottom, 0px)); top: auto !important; max-height: 62vh; overflow: auto; }
  }
  #sn-print-view { display: none; }
  @media print {
    html.sn-printing body > *:not(#sn-print-view) { display: none !important; }
    html.sn-printing #sn-print-view { display: block !important; }
  }
  `;
    document.head.appendChild(st);
  }
  const ICON = {
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M14.5 3.5V7.5H18.5"/><path d="M9 11h6.5M9 14.5h6.5M9 18h4"/></svg>',
    pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5M14 11v5.5"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    go: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    bubble: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14v9H10l-4 3.5V15H5z"/></svg>',
  };
  // 我的 UI 一律放在 .sn-root（display: contents）里：一题一屏进入时 live-student.js 会把 body 下看得见的直接子元素藏起来，contents 的容器不算
  let uiRoot = null;
  function ui() {
    if (uiRoot && uiRoot.isConnected) return uiRoot;
    addStyle();
    uiRoot = document.createElement('div');
    uiRoot.className = 'sn-root';
    uiRoot.setAttribute('data-sn-ui', '');
    uiRoot.setAttribute('data-ix', '');
    // 点、按键、输入都不传给页面（页面自己的“点空白翻页”“方向键翻页”、作答的自动保存都不会碰到）
    ['click', 'keydown', 'keyup', 'input', 'change', 'mouseup', 'touchend', 'wheel'].forEach((type) => uiRoot.addEventListener(type, (event) => event.stopPropagation()));
    document.body.appendChild(uiRoot);
    return uiRoot;
  }

  // ---------------- 轻提示 ----------------
  let toastBox = null;
  let toastTimer = 0;
  function toast(text, action, ms = 3200) {
    if (!toastBox) {
      toastBox = document.createElement('div');
      toastBox.className = 'sn-toast';
      toastBox.setAttribute('role', 'status');
      toastBox.hidden = true;
      ui().appendChild(toastBox);
    }
    toastBox.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
    if (action) toastBox.querySelector('button').addEventListener('click', () => { toastBox.hidden = true; action.run(); });
    toastBox.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastBox.hidden = true; }, ms);
  }
  function introOnce() {
    if (load(KEY.intro, 0)) return;
    save(KEY.intro, Date.now());
    toast(introText(), null, 7000);
  }
  function introText(book) {
    const mode = book ? book.mode : pageBookMode();
    if (OVERLAY) return mode === 'trial' ? '试讲中：笔记先存在这台电脑上，退出试讲后自动同步到教师账号。'
      : '老师的笔记：学生看不到；存在这台电脑上，并同步到教师账号，换电脑登录教师工作台也能看到。';
    if (mode === 'audit') return '你是旁听：笔记只有你自己看得到，只存在这台设备上，不同步到课程后台。';
    if (mode === 'preview') return '学生版测试页：笔记只存在这台设备上，不同步。';
    return '笔记只有你自己看得到；存在这台设备上，并同步到课程后台，换设备登录也能看到。';
  }

  // =====================================================================
  //                         课堂页、复习资料页
  // =====================================================================
  let pageBook = null;
  let who = null;
  const pageBookMode = () => (pageBook ? pageBook.mode : 'sync');
  const ROOT = HOME ? null : ((GRAPH && $('.kg-card')) || $('main') || $('.nt-wrap') || document.body);
  // 不算正文的：脚本样式、表单控件、按钮、导航、对话框、面板、递交条、备注框、弹幕和聊天室、表情盘、使用说明、课堂工具、状态提示……
  // 阶段 410：放行政经解析框 .cl-feedback（带 aria-live/role="status"）、修炼场弹窗 .lp-modal 与闯关交卷结果幕 .clp-act[data-act-view="result"]
  const EXCLUDE = ['script', 'style', 'noscript', 'template', 'textarea', 'input', 'select', 'option', 'button', 'svg', 'canvas', 'iframe', 'video', 'audio', 'object', 'nav', 'dialog',
    '[contenteditable]:not([contenteditable="false"])', '[role="dialog"]:not(.lp-modal):not(.clp-act[data-act-view="result"])',
    '[aria-live]:not(.cl-feedback)', '[role="status"]:not(.cl-feedback)', '[aria-hidden="true"]', '[data-sn-ui]',
    '.clp-panel', '.clp-q-row', '.clp-note', '.clp-ex-note', '.tn-note', '.clp-watermark', '.clp-fs-ui', '.clp-poll', '.clp-stk-box', '.clp-pzd',
    '.dbr', '.dm-slot', '.dmq-card', '.peg-modal', '.guide-modal', '.reader-modal', '.classroom-toolbox', '.ctb-box', '.nt-actions', '.page-counter', '.rail', '.section-rail', '.topbar',
    '.rm-bar', '.dm-bar', '.cl-st-bar',   // 课堂完整版的课堂控件条、弹幕条、全屏顶栏（阶段 390）
    '.fim-top', '.fim-bar', '.fim-banner', '.fim-clockbar', '.fim-live-bar', '.fq-foot', '.fq-live', '.fim-mood', '.clp-fb',
    '.mq-full', '.clp-act:not([data-act-view="result"])', '.clp-tl', '.wgx-pop',
    '.lp-head', '.lp-top', '.lp-actions', '.lp-tags', '.lp-note', '.lp-methods', '.lp-units', '.lp-fb-bar', '.clp-act-head', '.clp-act-foot'].join(', ');
  const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
  const NO_BAR = `${FIELD}, button, .clp-panel, .dbr, .dm-slot, .dmq-card, .clp-stk-box, .clp-poll, .clp-pzd, .clt-root, .tn-note, .clp-note, [data-sn-ui], .peg-modal, .guide-modal, .reader-modal, .classroom-toolbox, .ctb-box, .rm-bar, .dm-bar, .cl-st-bar, .fim-top, .fim-bar, .fim-banner, .fim-clockbar, .fim-live-bar, .fq-foot, .fq-live, .fim-mood, .clp-fb, .mq-full, .clp-act:not([data-act-view="result"]), .clp-tl, .wgx-pop, .lp-head, .lp-top, .lp-actions, .lp-tags, .lp-fb-bar, dialog`;
  const SCOPE = 'article.kg-doc[id], article.nt-point[id], section.nt-chapter[id], .nt-wrap > section[id], section.page[id], section.page-section[id], section.fim-sec[id], section[id], article[id]';
  const DYN_SCOPE = '.clp-ex[data-sn-ex] > .clp-ex-body, .clp-hw-card[data-hw-item], .clp-act-done.is-detail[data-act-key]';
  const ALL_SCOPES = `${SCOPE}, ${DYN_SCOPE}`;
  const FB_SEL = '.cl-feedback, .cl-item-feedback, .cl-model, .cl-xl-explain, .cl-xl-answer, .quiz-explain, .answer-panel, [data-kp-truth]';
  const isExcluded = (el) => Boolean(el && el.closest && el.closest(EXCLUDE));
  const modalRootOf = (node) => {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest) return null;
    const lpq = el.closest('.lp-modal:not([hidden]) .lp-q[data-lp-key]');
    if (lpq) return lpq;
    const actRes = el.closest('.clp-act[data-act-view="result"]:not([hidden]) .clp-act-body');
    if (actRes) return actRes;
    return null;
  };
  const modalScrollerOf = (node) => {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    return (el && el.closest && (el.closest('.lp-body') || el.closest('.clp-act-body'))) || null;
  };
  const inAnyRoot = (node) => Boolean(node && ((ROOT && ROOT.contains(node)) || modalRootOf(node)));
  const activePracticeKey = () => {
    const q = $('.lp-modal:not([hidden]) .lp-q[data-lp-key]');
    return q ? q.dataset.lpKey || '' : '';
  };
  const dynKeyOf = (scope) => {
    if (!scope || scope === ROOT) return '';
    if (scope.matches('.lp-q[data-lp-key]')) return `pr:${scope.dataset.lpKey}`;
    if (scope.matches('.clp-act-body')) {
      const ov = scope.closest('.clp-act[data-act-key]');
      return ov ? `act:${ov.dataset.actKey}` : '';
    }
    if (scope.matches('.clp-act-done[data-act-key]')) return `act:${scope.dataset.actKey}`;
    if (scope.matches('.clp-ex-body')) {
      const ex = scope.closest('.clp-ex[data-sn-ex]');
      return ex ? `ex:${ex.dataset.snEx}` : '';
    }
    if (scope.matches('.clp-hw-card[data-hw-item]')) return `hw:${scope.dataset.hwItem}`;
    return '';
  };
  const dynMetaOf = (node) => {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest) return {};
    const lpq = el.closest('.lp-modal:not([hidden]) .lp-q[data-lp-key]');
    if (lpq) return { dyn: 'pr', pr: lpq.dataset.lpKey };
    const actOv = el.closest('.clp-act[data-act-view="result"][data-act-key]');
    if (actOv) return { dyn: 'act', act: actOv.dataset.actKey };
    const actDone = el.closest('.clp-act-done.is-detail[data-act-key]');
    if (actDone) return { dyn: 'act', act: actDone.dataset.actKey };
    const ex = el.closest('.clp-ex[data-sn-ex]');
    if (ex && el.closest('.clp-ex-body')) return { dyn: 'ex', ex: ex.dataset.snEx };
    const hw = el.closest('.clp-hw-card[data-hw-item]');
    if (hw) return { dyn: 'hw', hw: hw.dataset.hwItem };
    if (el.closest(FB_SEL)) return { dyn: 'fb' };
    return {};
  };
  function resolveDynScope(dk) {
    if (!dk) return null;
    const cut = dk.indexOf(':');
    const kind = dk.slice(0, cut);
    const val = dk.slice(cut + 1);
    if (!val) return null;
    const qVal = CSS.escape(val);
    if (kind === 'pr') return $(`.lp-modal:not([hidden]) .lp-q[data-lp-key="${qVal}"]`) || null;
    if (kind === 'ex') {
      const body = $(`.clp-ex[data-sn-ex="${qVal}"] > .clp-ex-body`, ROOT);
      return body && !body.hidden && noWs(body.textContent) ? body : null;
    }
    if (kind === 'hw') return $(`#huiwen .clp-hw-card[data-hw-item="${qVal}"]`, ROOT) || null;
    if (kind === 'act') {
      const ov = $(`.clp-act[data-act-view="result"][data-act-key="${qVal}"]:not([hidden]) .clp-act-body`);
      if (ov && noWs(ov.textContent)) return ov;
      const done = $(`.clp-act-done.is-detail[data-act-key="${qVal}"]:not([hidden])`, ROOT);
      return done && noWs(done.textContent) ? done : null;
    }
    return null;
  }

  // ---------- 正文的字（一块一块地算，缓存到下一次页面变动） ----------
  let version = 0;
  const streams = new WeakMap();
  function streamOf(scope) {
    const hit = streams.get(scope);
    if (hit && hit.v === version) return hit;
    const nodes = [];
    const starts = [];
    let raw = '';
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === 1) return node.matches(EXCLUDE) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
        return node.data.length ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      },
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) { nodes.push(n); starts.push(raw.length); raw += n.data; }
    const n2r = new Int32Array(raw.length + 1);
    let norm = '';
    let k = 0;
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw.charCodeAt(i);
      if (ch === 32 || ch === 10 || ch === 9 || ch === 13 || ch === 12 || ch === 160 || ch === 0x3000 || ch === 0x200b) continue;
      norm += raw[i];
      n2r[k] = i;
      k += 1;
    }
    n2r[k] = raw.length;
    const index = new Map(nodes.map((n, i) => [n, i]));
    const out = { v: version, scope, nodes, starts, raw, norm, n2r, index };
    streams.set(scope, out);
    return out;
  }
  // 原始位置 ↔ 去空白后的位置
  const normStart = (c, rawPos) => { let lo = 0; let hi = c.norm.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (c.n2r[mid] < rawPos) lo = mid + 1; else hi = mid; } return lo; };
  const normEnd = (c, rawPos) => normStart(c, rawPos);   // 去空白后在 rawPos 之前的字数
  function nodeAt(c, rawPos, isEnd) {
    let lo = 0;
    let hi = c.nodes.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (c.starts[mid] <= rawPos - (isEnd ? 1 : 0)) lo = mid; else hi = mid - 1; }
    return lo;
  }
  function rangeFromNorm(c, a, b) {
    if (!(b > a) || !c.nodes.length) return null;
    const rawA = c.n2r[a];
    const rawB = c.n2r[b - 1] + 1;
    const i = nodeAt(c, rawA, false);
    const j = nodeAt(c, rawB, true);
    const r = document.createRange();
    try {
      r.setStart(c.nodes[i], rawA - c.starts[i]);
      r.setEnd(c.nodes[j], rawB - c.starts[j]);
    } catch (error) { return null; }
    return r;
  }
  const scopeOf = (node) => {
    const m = modalRootOf(node);
    if (m) return m;
    const el = node.nodeType === 1 ? node : node.parentElement;
    return (el && (el.closest(DYN_SCOPE) || el.closest(SCOPE))) || ROOT;
  };
  const scopeId = (scope) => {
    if (!scope || scope === ROOT) return '';
    if (scope.id) return scope.id;
    const p = scope.closest && scope.closest(SCOPE);
    return (p && p.id) || '';
  };
  let scopeOrder = null;
  const orderOf = (scope) => {
    if (GRAPH) return graphAt(scope.id).order;
    if (modalRootOf(scope)) return 9000;
    if (!scopeOrder) { scopeOrder = new Map(); $$(SCOPE, ROOT).forEach((el, i) => scopeOrder.set(el, i + 1)); }
    const base = (scope && scope.closest && scope.closest(SCOPE)) || scope;
    return scopeOrder.get(base) || 0;
  };

  // ---------- 知识图谱：卡片编号（kgn-知识点、kgg-章-组、kgc-章）→ 第几章、叫什么、排在第几 ----------
  const KG = () => window.KnowledgeGraph || null;
  function graphAt(id) {
    const out = { ch: null, node: '', chapter: '', name: '', group: null, order: 0 };
    const G = KG();
    const m = String(id || '').match(/^kg([ngc])-(.+)$/);
    if (!G || !m) return out;
    const node = m[1] === 'n' ? G.node(m[2]) : null;
    if (m[1] === 'n' && !node) return out;
    out.ch = node ? node.ch : Number(m[2].split('-')[0]);
    const chapter = G.graph.chapters.find((c) => c.no === out.ch);
    if (!chapter) return { ...out, ch: null };
    out.chapter = G.chapterName(chapter);
    if (node) { out.node = node.id; out.name = node.name; out.order = 100 + G.graph.nodes.indexOf(node); }
    else if (m[1] === 'g') { out.group = Number(m[2].split('-')[1]); const g = chapter.groups[out.group]; out.name = g ? `${g.tag} ${g.name}` : ''; }
    out.order += out.ch * 1000;
    return out;
  }
  const spotOf = (aid) => { if (!GRAPH) return {}; const at = graphAt(aid); return { ch: at.ch, ...(at.node ? { node: at.node } : {}) }; };
  const docId = () => { const doc = ROOT && $('article.kg-doc', ROOT); return doc ? doc.id : ''; };   // 现在显示的是哪张卡片

  // ---------- 老师收起了的章：笔记留着，不标“原文有改动”，也不到别的章里去找 ----------
  function shut(n) {
    const d = n.data || {};
    let kind = '';
    let ch = null;
    if (n.page === 'graph') { kind = 'graph'; ch = d.ch; } else if (n.page === 'review') {
      const m = String(d.aid || ((d.seg || [])[0] || {}).s || '').match(/^(?:p(\d+)-\d+|ch(\d+))$/);
      kind = 'notes'; ch = m ? Number(m[1] || m[2]) : null;
    }
    if (!kind || ch == null) return false;
    if (REF) return !REF.isOpen(kind, ch);
    if (!HOME || !hubData) return false;
    const sets = (hubData.classes || []).filter((k) => k.course === n.course && k.active !== false && !k.audit).map((k) => (k.refs || {})[kind]);
    return sets.length > 0 && sets.every((list) => Array.isArray(list) && !list.includes(Number(ch)));
  }
  const SHUT_TEXT = '老师现在没有开放这一章';

  // ---------- 看得见吗 ----------
  // 这个节点此刻有没有画出来：收起的 <details>（新版 Chrome 收起时内容还有布局框，getClientRects 量得出来，不能只看框）、display:none、
  // content-visibility:hidden 里的都不算
  function rendered(node) {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.isConnected) return false;
    if (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
    for (let d = el.closest('details:not([open])'); d; d = d.parentElement && d.parentElement.closest('details:not([open])')) {
      const sum = el.closest('summary');
      if (!(sum && sum.parentElement === d)) return false;
    }
    return true;
  }
  function shownPiece(node, s, e) {
    const el = node.parentElement;
    if (!el || !rendered(el)) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible' || Number(cs.opacity) === 0) return false;
    const r = document.createRange();
    try { r.setStart(node, s); r.setEnd(node, e); } catch (error) { return false; }
    const rect = Array.from(r.getClientRects()).find((x) => x.width > 0 && x.height > 0);
    if (!rect) return false;
    // 被收起的框（高度为 0、overflow 藏起来）裁掉的也不算
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (/(hidden|clip)/.test(ps.overflowX + ps.overflowY)) {
        const box = p.getBoundingClientRect();
        if (box.width < 1 || box.height < 1 || rect.bottom <= box.top || rect.top >= box.bottom || rect.right <= box.left || rect.left >= box.right) return false;
      }
    }
    return true;
  }
  const shownNode = (node) => shownPiece(node, 0, node.data.length);

  // ---------- 选区 → 只取看得见的几段 ----------
  function pieceFromBoundary(c, container, offset, isEnd) {
    if (container.nodeType === 3 && c.index.has(container)) return c.starts[c.index.get(container)] + offset;
    // 边界在元素上（或在不算正文的节点里）：找边界后面第一个（或前面最后一个）正文字
    const probe = document.createRange();
    try { probe.setStart(container, offset); } catch (error) { return null; }
    probe.collapse(true);
    let lo = 0;
    let hi = c.nodes.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (probe.comparePoint(c.nodes[mid], 0) < 0) lo = mid + 1; else hi = mid; }
    if (!isEnd) return lo < c.nodes.length ? c.starts[lo] : c.raw.length;
    const prev = lo - 1;
    return prev >= 0 ? c.starts[prev] + c.nodes[prev].data.length : 0;
  }
  function segmentsFromSelection(sel) {
    const pieces = [];
    for (let i = 0; i < sel.rangeCount; i += 1) {
      const R = sel.getRangeAt(i);
      if (R.collapsed) continue;
      const startScope = scopeOf(R.startContainer);
      const endScope = scopeOf(R.endContainer);
      const mRoot = modalRootOf(R.startContainer) || modalRootOf(R.endContainer);
      const scopes = startScope === endScope ? [startScope]
        : mRoot ? [mRoot]
          : $$(ALL_SCOPES, ROOT).filter((el) => R.intersectsNode(el) && el === scopeOf(el));
      (scopes.length ? scopes : [mRoot || ROOT]).forEach((scope) => {
        let c = streamOf(scope);
        const stale = (nd) => nd && nd.nodeType === 3 && scope.contains(nd) && !isExcluded(nd.parentElement) && !c.index.has(nd);
        if (stale(R.startContainer) || stale(R.endContainer)) { version += 1; c = streamOf(scope); }
        let from = scope.contains(R.startContainer) ? pieceFromBoundary(c, R.startContainer, R.startOffset, false) : 0;
        let to = scope.contains(R.endContainer) ? pieceFromBoundary(c, R.endContainer, R.endOffset, true) : c.raw.length;
        if (from == null || to == null || to <= from) return;
        // 一个个正文字节点，看得见的连成一段，中间夹着看不见的就断开
        let run = null;
        const flush = () => { if (run) { pieces.push(run); run = null; } };
        for (let n = nodeAt(c, from, false); n < c.nodes.length && c.starts[n] < to; n += 1) {
          const node = c.nodes[n];
          const s = Math.max(0, from - c.starts[n]);
          const e = Math.min(node.data.length, to - c.starts[n]);
          if (e <= s) continue;
          if (!noWs(node.data.slice(s, e))) { if (run) run.b = c.starts[n] + e; continue; }   // 只有空白的：不断开
          if (scopeOf(node) !== scope || !shownPiece(node, s, e)) { flush(); continue; }
          if (run && run.b === c.starts[n] + s) run.b = c.starts[n] + e;
          else if (run && !noWs(c.raw.slice(run.b, c.starts[n] + s))) run.b = c.starts[n] + e;
          else { flush(); run = { scope, c, a: c.starts[n] + s, b: c.starts[n] + e }; }
        }
        flush();
      });
    }
    // 跨了几块（板块里套着知识点）时按页面上的先后排
    const firstNode = (p) => p.c.nodes[nodeAt(p.c, p.a, false)];
    pieces.sort((x, y) => (firstNode(x) === firstNode(y) ? x.a - y.a : firstNode(x).compareDocumentPosition(firstNode(y)) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    return pieces.map((p) => {
      const a = normStart(p.c, p.a);
      const b = normEnd(p.c, p.b);
      if (b <= a) return null;
      return { scope: p.scope, c: p.c, a, b, x: squash(p.c.raw.slice(p.c.n2r[a], p.c.n2r[b - 1] + 1)), node: p.c.nodes[nodeAt(p.c, p.c.n2r[a], false)] };
    }).filter(Boolean);
  }
  // 前后文：只取看得见的字（去空白），各 24 个
  function context(seg) {
    const c = seg.c;
    let pre = '';
    for (let n = nodeAt(c, c.n2r[seg.a], false); n >= 0 && pre.length < 24; n -= 1) {
      const node = c.nodes[n];
      const cut = Math.min(node.data.length, c.n2r[seg.a] - c.starts[n]);
      if (cut <= 0) continue;
      if (!shownPiece(node, 0, cut)) break;
      pre = noWs(node.data.slice(0, cut)) + pre;
    }
    let suf = '';
    const endRaw = c.n2r[seg.b - 1] + 1;
    for (let n = nodeAt(c, endRaw, true); n < c.nodes.length && suf.length < 24; n += 1) {
      const node = c.nodes[n];
      const from = Math.max(0, endRaw - c.starts[n]);
      if (from >= node.data.length) continue;
      if (!shownPiece(node, from, node.data.length)) break;
      suf += noWs(node.data.slice(from));
    }
    return { p: pre.slice(-24), f: suf.slice(0, 24) };
  }

  // ---------- 存下来的位置 → 页面上的范围 ----------
  const common = (a, b, fromEnd) => { let i = 0; const n = Math.min(a.length, b.length); while (i < n && (fromEnd ? a[a.length - 1 - i] === b[b.length - 1 - i] : a[i] === b[i])) i += 1; return i; };
  function findAll(hay, needle, max = 60) {
    const out = [];
    if (!needle) return out;
    for (let i = hay.indexOf(needle); i >= 0 && out.length < max; i = hay.indexOf(needle, i + 1)) out.push(i);
    return out;
  }
  function bestHit(c, xN, seg, hits, hinted) {
    let best = null;
    hits.forEach((i) => {
      const score = common(c.norm.slice(Math.max(0, i - 24), i), seg.p || '', true) + common(c.norm.slice(i + xN.length, i + xN.length + 24), seg.f || '', false)
        - (hinted ? Math.abs(i - (Number(seg.a) || 0)) / 4000 : 0);
      if (!best || score > best.score) best = { i, score };
    });
    return best;
  }
  function bigrams(s) { const m = new Map(); for (let i = 0; i < s.length - 1; i += 1) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; }
  function similar(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    const A = bigrams(a);
    const B = bigrams(b);
    let inter = 0;
    A.forEach((n, g) => { inter += Math.min(n, B.get(g) || 0); });
    return (2 * inter) / (a.length - 1 + b.length - 1);
  }
  function fuzzy(c, xN, seg) {
    const L = xN.length;
    if (L < 4) return null;
    const pk = (seg.p || '').slice(-8);
    const sk = (seg.f || '').slice(0, 8);
    const cands = [];
    const preHits = pk.length >= 4 ? findAll(c.norm, pk, 40) : [];
    const sufHits = sk.length >= 4 ? findAll(c.norm, sk, 40) : [];
    preHits.forEach((p) => {
      const s = p + pk.length;
      const end = sufHits.find((q) => q >= s + Math.floor(L * 0.5) && q <= s + Math.ceil(L * 1.5) + 4);
      cands.push([s, end != null ? end : s + L, end != null]);
    });
    sufHits.forEach((q) => { if (!cands.some((x) => x[1] === q)) cands.push([Math.max(0, q - L), q, false]); });
    let best = null;
    cands.forEach(([s, e, both]) => {
      if (e <= s) return;
      const sim = similar(xN, c.norm.slice(s, e));
      if (sim >= (both ? 0.4 : 0.6) && (!best || sim > best.sim)) best = { a: s, b: e, sim };
    });
    return best;
  }
  function locateSeg(seg, noteData) {
    const xN = noWs(seg.x);
    if (!xN) return null;
    const d = noteData || {};
    const dk = seg.dk || (d.dyn === 'ex' && d.ex ? `ex:${d.ex}` : d.dyn === 'pr' && d.pr ? `pr:${d.pr}` : d.dyn === 'hw' && d.hw ? `hw:${d.hw}` : d.dyn === 'act' && d.act ? `act:${d.act}` : '');
    if (dk) {
      const box = resolveDynScope(dk);
      if (!box) return { collapsed: true };
      const c = streamOf(box);
      if (c.norm.substr(Number(seg.a) || 0, xN.length) === xN) return { c, a: Number(seg.a) || 0, b: (Number(seg.a) || 0) + xN.length, how: 'pos' };
      const hit = bestHit(c, xN, seg, findAll(c.norm, xN), true);
      if (hit) return { c, a: hit.i, b: hit.i + xN.length, how: 'quote' };
      const fz = fuzzy(c, xN, seg);
      if (fz) return { c, a: fz.a, b: fz.b, how: 'fuzzy' };
      // 修炼场或回温卡片尚在作答中（解析框尚未展开）：不判为“原文改动”
      if ((dk.startsWith('pr:') && !box.querySelector('.lp-fb')) || (dk.startsWith('hw:') && !box.querySelector('.clp-hw-why'))) return { collapsed: true };
      return null;
    }
    const scope = (seg.s && document.getElementById(seg.s)) || null;
    const tries = scope && ROOT.contains(scope) ? [scope, ROOT] : [ROOT];
    for (const where of tries) {
      const c = streamOf(where);
      if (where === scope && c.norm.substr(Number(seg.a) || 0, xN.length) === xN) return { c, a: Number(seg.a) || 0, b: (Number(seg.a) || 0) + xN.length, how: 'pos' };
      const hit = bestHit(c, xN, seg, findAll(c.norm, xN), where === scope);
      if (hit) return { c, a: hit.i, b: hit.i + xN.length, how: where === scope ? 'quote' : 'page' };
    }
    for (const where of tries) {
      const c = streamOf(where);
      const hit = fuzzy(c, xN, seg);
      if (hit) return { c, a: hit.a, b: hit.b, how: 'fuzzy' };
    }
    return null;
  }

  // ---------- 出处：课程、章或案例、板块、知识点、题号 ----------
  // 只取正文的字：标题里后来插进去的按钮（如“⤢ 全屏”）、装饰图标不算
  function textOf(el) {
    if (!el) return '';
    let out = '';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) { if (node.nodeType === 1) return node !== el && node.matches(EXCLUDE) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP; return NodeFilter.FILTER_ACCEPT; },
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) out += n.data;
    return squash(out);
  }
  const docTitle = () => {
    const parts = String(document.title || '').split(' · ');
    if (SESSION) return { u: /^mid/.test(unit) ? '期中经营模拟' : (/选讲/.test(textOf($('.fim-top strong'))) ? '选讲' : unitName(unit)), ut: String(config.title || '').trim() };
    if (PE) return { u: unitName(unit), ut: (parts[1] || '').trim() };
    const m = (parts[0] || '').match(/^(第[一二三四五六七八九十]+章|导论)\s*(.*)$/);
    return { u: unitName(unit), ut: m ? m[2] : '' };
  };
  const STEPS = { discover: '先想一想', check: '辨一辨', apply: '用一用', explain: '一句话说清', learn: '学习概念' };
  function xjpKnowledge(caseNo, q) {
    if (!caseNo || !q) return '';
    const group = document.getElementById(`case-${caseNo}-q${String(q).padStart(2, '0')}`);
    const concept = group && group.querySelector('.quiz-group-concept');
    if (concept) return textOf(concept).replace(/^重点概念\s*/, '');
    const box = $(`section.rf-box[data-case="${caseNo}"]`);
    const item = box && $$('details.rf-more li b', box).find((b) => new RegExp(`^Q${q}\\s*·`).test(textOf(b)));
    if (item) { const t = textOf(item); return t.slice(t.lastIndexOf('：') + 1) || ''; }
    const mark = box && box.querySelector(`.rf-mark[data-rf-item="q${q}"]`);
    if (mark) return textOf(mark.firstChild && mark.firstChild.nodeType === 3 ? mark.firstChild : mark).replace(/^Q\d+\s*·\s*/, '').replace(/掌握了.*$/, '').trim();
    return '';
  }
  function prevStepTitle(el, within) {
    if (SESSION) {
      if (SUB_FILE) {
        const h1 = $('h1', ROOT) || $('h1');
        if (h1) out.cs = textOf(h1).slice(0, 36);
      }
      const fsec = el.closest('section.fim-sec[id], section[id], article[id]');
      if (fsec && ROOT.contains(fsec)) {
        out.aid = fsec.id;
        const h = fsec.querySelector(':scope > h2, :scope > header h2, h2, h3');
        if (h) out.b = textOf(h).slice(0, 36);
      }
      const fq = el.closest('.fq[id], .fq[data-fq]');
      if (fq) out.q = textOf(fq.querySelector('.fq-top b')) || fq.dataset.fq || '';
      if (el.closest('.fq-ref')) out.q = `${out.q ? `${out.q} · ` : ''}参考答案与依据`;
      return out;
    }
    // 习经：步骤卡（.ix-step）在它管的内容前面；往上一层层找前面的兄弟
    for (let p = el; p && p !== within && p !== ROOT; p = p.parentElement) {
      for (let s = p.previousElementSibling; s; s = s.previousElementSibling) {
        if (s.matches('.ix-step')) return textOf(s.querySelector('.ix-step-title strong'));
        const inner = s.querySelector && $$('.ix-step', s).pop();
        if (inner) return textOf(inner.querySelector('.ix-step-title strong'));
      }
    }
    return '';
  }
  function sourceOf(node) {
    const el = !node ? ROOT : node.nodeType === 1 ? node : node.parentElement;
    const info = COURSES[course];
    const t = docTitle();
    const out = { c: info.short, u: t.u, ut: t.ut, cs: '', k: '', b: '', q: '', aid: '' };
    if (!el) return out;
    // 修炼场（阶段 410）：出处按题目所属单元与概念归档
    const lpq = el.closest('.lp-modal .lp-q[data-lp-key]');
    if (lpq) {
      const lu = lpq.dataset.lpUnit || '';
      const part = lpq.dataset.lpPart || '';
      const topic = lpq.dataset.lpTopic || lpq.dataset.lpTitle || '';
      out.u = /^(ch|case)\d\d$/.test(lu) ? unitName(lu) : '修炼场';
      out.ut = '';
      out.b = part ? `修炼场 · ${part}` : '修炼场';
      out.k = topic;
      out.q = el.closest('.lp-fb') ? '答案与解析' : el.closest('.lp-model') ? '参考说法' : '题目';
      out.aid = `lp:${lpq.dataset.lpKey}`;
      return out;
    }
    // 小资料分析闯关结果（大屏结果幕或页面留存结果）
    const actStage = el.closest('.clp-act-stage');
    if (actStage && (el.closest('.clp-act[data-act-view="result"]') || el.closest('.clp-act-done'))) {
      const h4 = textOf(actStage.querySelector('h4')).replace(/[✓✗].*$/, '').trim();
      const actHost = el.closest('[data-act-key]');
      const caseNo = ((actHost && actHost.dataset.actKey) || '').split(':')[0];
      if (!PE && /^\d\d$/.test(caseNo)) out.cs = `案例${caseNo}`;
      out.b = '小资料分析闯关';
      out.q = `${h4 ? `${h4} · ` : ''}${el.closest('.clp-act-explain') ? '解析' : '答案'}`;
      const holderAct = el.closest('[id]');
      out.aid = holderAct && ROOT && ROOT.contains(holderAct) ? holderAct.id : '';
      return out;
    }
    // 回温（错题重做）
    const hwCard = el.closest('.clp-hw-card[data-hw-item]');
    if (hwCard) {
      const tag = textOf(hwCard.querySelector('.clp-hw-tag')).replace(/^(课堂|课后自修|修炼场|云间灵田)\s*/, '');
      out.b = '回温';
      if (tag) out.k = tag.slice(0, 32);
      out.q = el.closest('.clp-hw-why') ? '答案与讲解' : '错题';
      out.aid = 'huiwen';
      return out;
    }
    const holder = el.closest('[id]');
    out.aid = holder && ROOT.contains(holder) ? holder.id : '';
    if (GRAPH) {
      const doc = el.closest('article.kg-doc');
      const at = graphAt(doc ? doc.id : '');
      Object.assign(out, { u: titleOf(PAGE, course), ut: '', aid: doc ? doc.id : '', b: at.chapter, k: at.name });
      const h = doc && $$('h3', doc).filter((x) => x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
      if (h) out.q = textOf(h).replace(/（\d.*$/, '');
      return out;
    }
    if (REVIEW) {
      out.u = info.review;
      out.ut = '';
      const point = el.closest('article.nt-point');
      const sec = el.closest('section.nt-chapter, .nt-wrap > section[id]');
      if (sec) out.b = textOf(sec.querySelector(':scope > h2'));
      if (point) {
        const h = point.querySelector('h4');
        out.k = h ? squash(Array.from(h.childNodes).filter((n) => !(n.nodeType === 1 && (n.matches('.nt-tag') || n.matches(EXCLUDE)))).map((n) => (n.nodeType === 1 && n.matches('.nt-no') ? `${n.textContent} ` : n.nodeType === 1 ? textOf(n) : n.textContent)).join('')) : '';
        out.aid = point.id;
        const block = el.closest('.nt-quote, .nt-keys, .nt-memo, .nt-trap, .nt-formula');
        const label = block && block.querySelector('.nt-label, b');
        if (label && block !== el.closest('h4')) out.q = textOf(label);
      } else if (sec) {
        out.aid = sec.id;
        const h3 = $$('h3', sec).filter((h) => h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
        if (h3) out.q = textOf(h3).replace(/^[一二三四五六七八九十]+、/, '');
        const qa = el.closest('details.nt-qa');
        if (qa) out.q = '课后思考';
      }
      return out;
    }
    if (PE) {
      const pg = el.closest('section.page[data-label]');
      if (pg) {
        const label = pg.dataset.label || '';
        const m = label.match(/^概念\s*\d+\s*(.+)$/);
        if (m) out.k = m[1].trim(); else out.b = label;
        out.aid = pg.id;
        if (/^线索/.test(label)) { const h = pg.querySelector('.story-card h3, h2'); if (h) out.b = `${label}：${textOf(h)}`; }
      }
      const step = el.closest('section.cl-step[data-step]');
      if (step) out.b = STEPS[step.dataset.step] || textOf(step.querySelector('.cl-step-label strong'));
      const clue = el.closest('.cl-clue');
      if (clue) out.q = textOf(clue.querySelector('header span')) || '线索';
      const item = el.closest('.cl-items > .cl-item[data-index], .cl-fields > .cl-field[data-index]');
      if (item) out.q = `第${Number(item.dataset.index) + 1}${item.matches('.cl-field') ? '空' : item.closest('.cl-tk-list') ? '个小案例' : '条'}`;
      const exit = el.closest('.cl-exit-item');
      if (exit) out.q = `出门测第${$$('.cl-exit-item').indexOf(exit) + 1}题`;
      const block = el.closest('.cl-xl-block');
      if (block && !exit) out.q = textOf(block.querySelector('h3, h4, header strong, .cl-xl-tag')).slice(0, 16);
      const kp = el.closest('.cl-kp');
      if (kp) out.q = '本节课重点';
      const ex = el.closest('.clp-ex-body');
      if (ex) out.q = `${out.q ? `${out.q} · ` : ''}${el.closest('.clp-ex-learn') ? '概念讲解' : '解答'}`;
      else if (el.closest('.cl-feedback, .cl-item-feedback, .cl-xl-explain')) out.q = `${out.q ? `${out.q} · ` : ''}解析`;
      else if (el.closest('.cl-model')) out.q = `${out.q ? `${out.q} · ` : ''}参考表述`;
      else if (el.closest('.cl-xl-answer')) out.q = `${out.q ? `${out.q} · ` : ''}参考答案`;
      return out;
    }
    if (SESSION) {
      if (SUB_FILE) {
        const h1 = $('h1', ROOT) || $('h1');
        if (h1) out.cs = textOf(h1).slice(0, 36);
      }
      const fsec = el.closest('section.fim-sec[id], section[id], article[id]');
      if (fsec && ROOT.contains(fsec)) {
        out.aid = fsec.id;
        const h = fsec.querySelector(':scope > h2, :scope > header h2, h2, h3');
        if (h) out.b = textOf(h).slice(0, 36);
      }
      const fq = el.closest('.fq[id], .fq[data-fq]');
      if (fq) out.q = textOf(fq.querySelector('.fq-top b')) || fq.dataset.fq || '';
      if (el.closest('.fq-ref')) out.q = `${out.q ? `${out.q} · ` : ''}参考答案与依据`;
      return out;
    }
    // 习经
    const sec = el.closest('section.page-section[id]');
    const caseEl = el.closest('[id^="case-"]');
    const caseNo = ((caseEl && caseEl.id.match(/^case-(\d\d)/)) || (sec && sec.id.match(/^case-(\d\d)/)) || [])[1]
      || ((el.closest('[data-case], [data-kp-case], [data-practice]') || {}).dataset || {}).case
      || ((el.closest('[data-kp-case]') || {}).dataset || {}).kpCase || ((el.closest('[data-practice]') || {}).dataset || {}).practice || '';
    if (caseNo) out.cs = `案例${caseNo}`;
    let q = 0;
    const group = el.closest('.quiz-group[id]');
    if (group) q = Number((group.id.match(/-q0*(\d+)$/) || [])[1]) || 0;
    const qi = el.closest('article.question-item[id]');
    if (qi) q = Number((qi.id.match(/-q0*(\d+)$/) || [])[1]) || q;
    const quiz = el.closest('[data-quiz-title]');
    if (quiz) { out.q = quiz.dataset.quizTitle || ''; const m = out.q.match(/^Q(\d+)/); if (m) q = Number(m[1]); }
    const truth = el.closest('[data-kp-need]');
    if (truth && !q) q = Number(((truth.dataset.kpNeed || '').match(/:q(\d+)/) || [])[1]) || 0;
    const rf = el.closest('.rf-mark[data-rf-item]');
    if (rf && !q) q = Number((rf.dataset.rfItem || '').replace(/\D/g, '')) || 0;
    if (q && caseNo) out.k = xjpKnowledge(caseNo, q);
    if (qi && !out.q) out.q = `研讨题 Q${q}`;
    const thread = el.closest('.thread-item');
    if (thread) out.k = textOf(thread.querySelector('strong'));
    const step = prevStepTitle(el, sec);
    if (el.closest('.lesson-kp')) out.b = '本节课重点';
    else if (el.closest('.rf-box')) out.b = '课后心得';
    else if (el.closest('.chapter-takeaway, .chapter-thread')) out.b = '本章知识点小结';
    else if (step) out.b = step;
    else if (sec) out.b = textOf(sec.querySelector('.section-heading h2')) || sec.dataset.nav || '';
    if (sec && /^chapter-sources$/.test(sec.id)) { const box = el.closest('.reading-box'); out.b = '资料与延伸阅读'; if (box) out.q = textOf(box.querySelector('h3')).slice(0, 16); }
    if (el.closest('.clp-steps .clp-ex-body, .answer-panel')) out.q = `${out.q ? `${out.q} · ` : ''}四步解析`;
    else if (el.closest('.clp-ex-body, .quiz-explain')) out.q = `${out.q ? `${out.q} · ` : ''}解答`;
    else if (el.closest('[data-kp-truth]')) out.q = `${out.q ? `${out.q} · ` : ''}重点概念解析`;
    return out;
  }
  function sourceText(n, withCourse = true) {
    const s = (n.data && n.data.src) || {};
    const review = n.page !== 'class';
    return [withCourse ? s.c || (COURSES[n.course || course] || {}).short : '', review ? titleOf(n.page, n.course || course) || s.u : s.u || unitName(n.unit, n.course || course), s.cs,
      review ? s.b : '', s.k || (review ? '' : s.b), s.k && !review ? s.b : '', s.q].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' · ');
  }

  // ---------- 着色：CSS Custom Highlight API；不支持时盖色块 ----------
  const HL_OK = Boolean(window.CSS && CSS.highlights && window.Highlight) && !load(KEY.overlay, 0);
  const HL = {};
  if (HL_OK) {
    COLORS.forEach((c) => { HL[c.id] = new Highlight(); HL[`${c.id}c`] = new Highlight(); });
    HL.act = new Highlight();
    HL.flash = new Highlight();
    HL.flash.priority = 3;
    HL.act.priority = 2;
  }
  const placed = new Map();   // 笔记编号 → { ranges, how }
  let activeId = '';
  let flashRanges = [];
  let layer = null;
  let mlayer = null;
  function paint() {
    if (HOME) return;
    if (HL_OK) {
      Object.values(HL).forEach((h) => h.clear());
      placed.forEach((p, id) => {
        const n = pageBook && pageBook.notes.get(id);
        if (!n || n.del || n.kind !== 'mark') return;
        const h = HL[`${colorOf(n.color).id}${noWs(n.body) ? 'c' : ''}`];
        p.ranges.forEach((r) => h.add(r));
        if (id === activeId) p.ranges.forEach((r) => HL.act.add(r));
      });
      flashRanges.forEach((r) => HL.flash.add(r));
      Object.entries(HL).forEach(([name, h]) => { if (!CSS.highlights.has(`sn-${name}`)) CSS.highlights.set(`sn-${name}`, h); });
    }
    relayout(true);
  }
  // 盖在上面的一层：没有 Highlight API 时的色块、批注小记号、“＋笔记”
  function layerEl() {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement('div');
    layer.className = 'sn-layer';
    layer.setAttribute('aria-hidden', 'false');
    ui().appendChild(layer);
    layer.addEventListener('click', (event) => {
      const badge = event.target.closest('[data-sn-badge]');
      if (badge) { event.preventDefault(); openCard(badge.dataset.snBadge, badge.getBoundingClientRect()); return; }
      const add = event.target.closest('[data-sn-add]');
      if (add) { event.preventDefault(); openHeadCard(add.dataset.snAdd, add.getBoundingClientRect()); }
    });
    return layer;
  }
  function mlayerEl() {
    if (mlayer && mlayer.isConnected) return mlayer;
    mlayer = document.createElement('div');
    mlayer.className = 'sn-mlayer';
    mlayer.setAttribute('aria-hidden', 'false');
    ui().appendChild(mlayer);
    mlayer.addEventListener('click', (event) => {
      const badge = event.target.closest('[data-sn-badge]');
      if (badge) { event.preventDefault(); event.stopPropagation(); openCard(badge.dataset.snBadge, badge.getBoundingClientRect()); }
    });
    return mlayer;
  }
  let relayoutTimer = 0;
  function relayout(soon) {
    clearTimeout(relayoutTimer);
    relayoutTimer = setTimeout(() => requestAnimationFrame(drawLayer), soon ? 30 : 160);
  }
  const stats = { place: [], draw: [] };   // 最近几次安放、重摆各用了多少毫秒（排查卡不卡用）
  const timed = (list, t0) => { list.push(Math.round((performance.now() - t0) * 10) / 10); if (list.length > 30) list.shift(); };
  function drawLayer() {
    if (HOME || !pageBook) return;
    const t0 = performance.now();
    const box = layerEl();
    const mbox = mlayerEl();
    const origin = box.getBoundingClientRect();
    const html = [];
    const mhtml = [];
    const ox = -origin.left;
    const oy = -origin.top;
    const clip = GRAPH ? ROOT.getBoundingClientRect() : null;
    const gone = (r, c) => Boolean(c) && (r.top < c.top - 3 || r.bottom > c.bottom + 3);
    placed.forEach((p, id) => {
      const n = pageBook.notes.get(id);
      if (!n || n.del || n.kind !== 'mark') return;
      if (HL_OK && !noWs(n.body)) return;   // 用 Highlight API 着色、又没有批注的：这一层里没它的东西
      const col = colorOf(n.color);
      let last = null;
      let lastModal = false;
      p.ranges.forEach((r) => {
        if (!rendered(r.startContainer) && !rendered(r.endContainer)) return;   // 收起来的：不画色块、不放小记号
        const inM = Boolean(modalRootOf(r.startContainer));
        const sc = inM ? modalScrollerOf(r.startContainer) : null;
        const cRect = inM ? (sc ? sc.getBoundingClientRect() : null) : clip;
        const rects = Array.from(r.getClientRects()).filter((x) => x.width > 0.5 && x.height > 0.5 && !gone(x, cRect));
        if (!HL_OK) {
          const dark = inM && Boolean(r.startContainer.parentElement && r.startContainer.parentElement.closest('.clp-act'));
          const dst = inM ? mhtml : html;
          const dx = inM ? 0 : ox;
          const dy = inM ? 0 : oy;
          rects.forEach((x) => dst.push(`<i class="sn-block${id === activeId ? ' is-act' : ''}${dark ? ' is-dark' : ''}" style="left:${(x.left + dx).toFixed(1)}px;top:${(x.top + dy).toFixed(1)}px;width:${x.width.toFixed(1)}px;height:${x.height.toFixed(1)}px;background:${col.bg}"></i>`));
        }
        if (rects.length) { last = rects[rects.length - 1]; lastModal = inM; }
      });
      if (last && noWs(n.body)) {
        const dst = lastModal ? mhtml : html;
        const dx = lastModal ? 0 : ox;
        const dy = lastModal ? 0 : oy;
        dst.push(`<button type="button" class="sn-badge" data-sn-badge="${esc(id)}" title="看批注" aria-label="看批注" style="--sn-c:${col.line};left:${(last.right + dx + 1).toFixed(1)}px;top:${(last.top + dy - 8).toFixed(1)}px">${ICON.bubble}</button>`);
      }
    });
    if (!HL_OK) flashRanges.forEach((r) => {
      const inM = Boolean(modalRootOf(r.startContainer));
      const dst = inM ? mhtml : html;
      const dx = inM ? 0 : ox;
      const dy = inM ? 0 : oy;
      Array.from(r.getClientRects()).forEach((x) => dst.push(`<i class="sn-block is-flash" style="left:${(x.left + dx).toFixed(1)}px;top:${(x.top + dy).toFixed(1)}px;width:${x.width.toFixed(1)}px;height:${x.height.toFixed(1)}px"></i>`));
    });
    mbox.innerHTML = mhtml.join('');
    const vw = document.documentElement.clientWidth;
    const counts = new Map();
    liveNotes(pageBook).forEach((n) => { if (n.kind === 'note' && onThisPage(n)) { const k = `${(n.data || {}).aid}#${(n.data || {}).h}`; counts.set(k, (counts.get(k) || 0) + 1); } });
    heads.forEach((h) => {
      if (!h.el.isConnected || !rendered(h.el)) return;
      const rects = (() => { const r = document.createRange(); r.selectNodeContents(h.el); return Array.from(r.getClientRects()).filter((x) => x.width > 0.5 && x.height > 0.5); })();
      if (!rects.length || gone(rects[rects.length - 1])) return;
      // 最后一行：按位置算（标题里的“重点”“难点”小标签带内边距，range 给的最后一块不一定是最靠下、最靠右的那块；2026-12-10 补丁 b：
      //   “＋笔记”改成不透明以后，原来放到标题下面时压着小标签下沿 2px 看得出来）
      const bottom = Math.max(...rects.map((q) => q.bottom));
      const row = rects.filter((q) => q.bottom > bottom - 6);
      const lastLine = { top: Math.min(...row.map((q) => q.top)), bottom, right: Math.max(...row.map((q) => q.right)) };
      lastLine.height = lastLine.bottom - lastLine.top;
      const cell = h.el.getBoundingClientRect();
      const count = counts.get(h.key) || 0;
      const width = count ? 78 : 62;
      // 放在标题最后一行的末尾；那一行放不下，就放到标题下面靠右
      const limit = Math.min(vw - 8, Math.max(cell.right, (h.el.parentElement || h.el).getBoundingClientRect().right));
      let x = lastLine.right + 10;
      let y = lastLine.top + (lastLine.height - 24) / 2;
      if (x + width > limit) { x = Math.max(cell.left, limit - width); y = lastLine.bottom + 4; }
      html.push(`<button type="button" class="sn-add${count ? ' has-notes' : ''}" data-sn-add="${esc(h.key)}" title="在这里记一条笔记（不用选字）" style="left:${(x + ox).toFixed(1)}px;top:${(y + oy).toFixed(1)}px">`
        + `${count ? `${ICON.note}<b>笔记 ${count}</b>` : '<b>＋</b>笔记'}</button>`);
    });
    box.innerHTML = html.join('');
    timed(stats.draw, t0);
  }

  // ---------- “＋笔记”：板块标题 ----------
  let heads = [];
  const noteSub = (n) => ((n && n.data && n.data.sub) || '');
  const HEAD_SEL = GRAPH ? 'article.kg-doc:not(#kg-all) > h2' : REVIEW ? '.nt-wrap > section[id] > h2, article.nt-point > h4'
    : SESSION ? 'section.fim-sec[id] > h2, section[id] > h2, section[id] > header h2, article[id] > h2, article[id] > header h2'
      : PE ? 'section.page[id] header.page-head h2, section.page[id] header.cl-unit-head > h2'
        : 'section.page-section[id] header.section-heading h2, .ix-step .ix-step-title';
  function collectHeads() {
    heads = $$(HEAD_SEL, ROOT).map((el) => {
      const holder = el.closest('.ix-step[id]') || el.closest('[id]');
      const label = el.matches('.ix-step-title') ? el.querySelector('strong') || el : el;   // 习经步骤卡：按钮放在“阅读案例 6 分钟 · 案例细读”整行后面，名字只取“阅读案例”
      const text = noWs(el.matches('h4') ? Array.from(el.childNodes).filter((n) => !(n.nodeType === 1 && (n.matches('.nt-tag') || n.matches(EXCLUDE)))).map((n) => (n.nodeType === 1 ? textOf(n) : n.textContent)).join('') : textOf(label)).slice(0, 40);
      return { el, aid: holder ? holder.id : '', h: text, key: `${holder ? holder.id : ''}#${text}` };
    }).filter((h) => h.aid && h.h);
  }
  const headNotes = (h) => (pageBook ? liveNotes(pageBook).filter((n) => n.kind === 'note' && n.page === PAGE && (PAGE !== 'class' || (n.unit === unit && (!SESSION || noteSub(n) === SUB_FILE)))
    && (n.data || {}).aid === h.aid && (n.data || {}).h === h.h) : []);

  // ---------- 安放：把本页的笔记对到页面上 ----------
  const onThisPage = (n) => !n.del && n.page === PAGE && (PAGE !== 'class' || (n.unit === unit && (!SESSION || noteSub(n) === SUB_FILE)));
  function place(ids) {
    if (!pageBook) return;
    const t0 = performance.now();
    const activePr = activePracticeKey();
    const list = ids ? ids.map((id) => pageBook.notes.get(id)).filter(Boolean) : Array.from(pageBook.notes.values());
    list.forEach((n) => {
      const d = n.data || {};
      const isActivePr = Boolean(activePr && !n.del && n.kind === 'mark' && d.dyn === 'pr' && d.pr === activePr);
      if ((!onThisPage(n) && !isActivePr) || n.kind !== 'mark') { placed.delete(n.id); return; }
      if (shut(n)) { placed.set(n.id, { ranges: [], how: 'shut' }); return; }
      if (GRAPH && (d.whole || d.aid !== docId())) { placed.set(n.id, { ranges: [], how: 'away' }); return; }   // 标的是整个知识点；或者在别的卡片上（图谱一次只有一张卡片）
      const segs = (d.seg || []);
      const ranges = [];
      let how = 'pos';
      let collapsed = false;
      segs.forEach((seg) => {
        const hit = locateSeg(seg, d);
        if (!hit) { how = how === 'pos' ? 'part' : how; return; }
        if (hit.collapsed) { collapsed = true; return; }
        const r = rangeFromNorm(hit.c, hit.a, hit.b);
        if (r) ranges.push(r);
        if (hit.how === 'fuzzy') how = 'fuzzy';
        else if (hit.how !== 'pos' && how === 'pos') how = 'moved';
      });
      if (ranges.length) placed.set(n.id, { ranges, how: ranges.length < segs.length ? (collapsed ? 'collapsed' : 'part') : how, xs: segs.map((s) => noWs(s.x)).join('') });
      else placed.set(n.id, { ranges: [], how: collapsed || d.dyn ? 'collapsed' : 'lost' });
    });
    timed(stats.place, t0);
    paint();
  }
  // 页面变了（老师放开解答、板块重画、修炼场切题……）：核对已安放的范围还对不对，不对的重新找
  function recheck() {
    if (!pageBook) return;
    version += 1;
    scopeOrder = null;
    const activePr = activePracticeKey();
    const bad = [];
    placed.forEach((p, id) => {
      const n = pageBook.notes.get(id);
      if (!n) return;
      if (p.how === 'shut' || p.how === 'away') return;
      if (p.how === 'lost' || p.how === 'part' || p.how === 'collapsed') { bad.push(id); return; }
      const ok = p.ranges.every((r) => r.startContainer.isConnected && r.endContainer.isConnected && !r.collapsed)
        && p.ranges.map((r) => noWs(r.toString())).join('') === p.xs;
      if (!ok) bad.push(id);
    });
    // 修炼场切到别的单元的题：把该题已有的笔记也一并安放进来
    if (activePr) {
      pageBook.notes.forEach((n, id) => {
        if (!n.del && n.kind === 'mark' && (n.data || {}).dyn === 'pr' && (n.data || {}).pr === activePr && !bad.includes(id)) bad.push(id);
      });
    }
    if (bad.length) place(bad); else relayout();
  }

  // ---------- 新建、修改、删除 ----------
  function currentRoom() { return (who && who.classroom) || 0; }
  async function createFromSegments(segs, color, opts = {}) {
    if (!pageBook) return null;
    await pageBook.ready;
    if (liveNotes(pageBook).length >= LIMIT.notes) { toast(`这门课的笔记已经有 ${LIMIT.notes} 条了：先删掉一些不要的再记。`); return null; }
    const quote = segs.map((s) => s.x).join(' … ');
    if (Array.from(quote).length > LIMIT.quote) { toast(`一次最多划 ${LIMIT.quote} 字：请分几段划。`); return null; }
    const src = sourceOf(segs[0].node);
    const dm = dynMetaOf(segs[0].node);
    const lpq = segs[0].node && segs[0].node.parentElement && segs[0].node.parentElement.closest('.lp-modal .lp-q[data-lp-key]');
    const noteUnit = lpq && /^(ch|case)\d\d$/.test(lpq.dataset.lpUnit || '') ? lpq.dataset.lpUnit : unit;
    const note = {
      id: newId(), unit: noteUnit, page: PAGE, kind: 'mark', color, quote, body: '', made: Date.now(), del: false,
      data: { seg: segs.map((s) => { const ctx = context(s); const dk = dynKeyOf(s.scope); return { s: scopeId(s.scope), ...(dk ? { dk } : {}), a: s.a, b: s.b, x: s.x, p: ctx.p, f: ctx.f }; }), src, aid: src.aid, ...spotOf(src.aid), ...dm,
        ...(SUB_FILE ? { sub: SUB_FILE } : {}), o: orderOf(segs[0].scope) * 1e6 + segs[0].a, room: currentRoom() },
    };
    const rec = await upsert(pageBook, note);
    placed.set(rec.id, { ranges: segs.map((s) => rangeFromNorm(s.c, s.a, s.b)).filter(Boolean), how: 'pos', xs: segs.map((s) => noWs(s.x)).join('') });
    paint();
    introOnce();
    return rec;
  }
  async function updateNote(book, id, change) {
    const n = book.notes.get(id);
    if (!n) return null;
    const rec = await upsert(book, { ...n, ...change }, { delay: change.del ? 6500 : 1500 });
    if (book === pageBook) { if (change.del) placed.delete(id); paint(); }
    return rec;
  }
  async function removeNote(book, id) {
    const before = book.notes.get(id);
    if (!before) return;
    await updateNote(book, id, { del: true });
    closeCard();
    toast(before.kind === 'note' ? '已删除这条笔记' : '已删除这条划线', { label: '撤销', run: async () => {
      await upsert(book, { ...before, del: false });
      if (book === pageBook) place([id]);
    } }, 6000);
  }

  // ---------- 选中文字的小工具条 ----------
  let bar = null;
  let barSegs = null;
  function barEl() {
    if (bar) return bar;
    bar = document.createElement('div');
    bar.className = 'sn-bar';
    bar.hidden = true;
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', '划线和批注');
    bar.innerHTML = COLORS.map((c) => `<button type="button" class="sn-dot" data-sn-color="${c.id}" title="划线（${c.name}）" aria-label="划线（${c.name}）" style="--sn-c:${c.solid}"><i></i></button>`).join('')
      + `<span class="sn-sep" aria-hidden="true"></span><button type="button" data-sn-comment title="划线并写批注">${ICON.pen}批注</button>`
      + `<button type="button" data-sn-copy title="复制选中的字（只复制看得见的）">${ICON.copy}复制</button>`;
    // 点工具条不能把选区弄丢：鼠标按下时不让浏览器挪选区；手指点的时候不能拦 touchstart（拦了就没有 click），
    // 选区万一被系统收起，也有工具条弹出时记下的那几段（barSegs）
    bar.addEventListener('mousedown', (event) => { event.preventDefault(); event.stopPropagation(); });
    bar.addEventListener('pointerdown', (event) => { if (event.pointerType === 'mouse') event.preventDefault(); event.stopPropagation(); });
    bar.addEventListener('touchstart', (event) => { event.stopPropagation(); }, { passive: true });
    bar.addEventListener('click', async (event) => {
      const button = event.target.closest('button');
      if (!button || !barSegs) return;
      const segs = barSegs;
      if (button.dataset.snColor) {
        save(KEY.color, button.dataset.snColor);
        hideBar(true);
        await createFromSegments(segs, button.dataset.snColor);
      } else if (button.hasAttribute('data-sn-comment')) {
        const rect = segs[segs.length - 1].c && rangeFromNorm(segs[segs.length - 1].c, segs[segs.length - 1].a, segs[segs.length - 1].b);
        const at = rect ? rect.getBoundingClientRect() : null;
        hideBar(true);
        const rec = await createFromSegments(segs, colorOf(load(KEY.color, 'y')).id);
        if (rec) openCard(rec.id, at, true);
      } else if (button.hasAttribute('data-sn-copy')) {
        const text = segs.map((s) => s.x).join(' … ');
        let done = false;
        try { await navigator.clipboard.writeText(text); done = true; } catch (error) {
          const t = document.createElement('textarea');
          t.value = text; t.style.cssText = 'position:fixed;left:-9999px;top:0';
          document.body.appendChild(t); t.select();
          try { done = document.execCommand('copy'); } catch (e) { done = false; }
          t.remove();
        }
        hideBar(true);
        toast(done ? '已复制（只复制了看得见的字）' : '没能复制：请用系统的“拷贝”');
      }
    });
    ui().appendChild(bar);
    return bar;
  }
  function hideBar(clear) {
    if (bar) bar.hidden = true;
    barSegs = null;
    if (clear) { try { window.getSelection().removeAllRanges(); } catch (error) { /* 忽略 */ } }
  }
  function placeBar(segs) {
    const el = barEl();
    const rects = [];
    segs.forEach((s) => { const r = rangeFromNorm(s.c, s.a, s.b); if (r) rects.push(...Array.from(r.getClientRects()).filter((x) => x.width > 0 && x.height > 0)); });
    if (!rects.length) { hideBar(); return; }
    el.hidden = false;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const first = rects[0];
    const last = rects[rects.length - 1];
    let x;
    let y;
    if (coarse()) {
      // 手机：放在选区下方（让开系统自带的“拷贝／全选”小条和选区两头的拖动柄），放不下就贴在屏幕底部
      x = Math.min(Math.max(8, last.left + last.width / 2 - w / 2), vw - w - 8);
      y = last.bottom + 34;
      if (y + h > vh - 12) { y = vh - h - 14; x = Math.max(8, (vw - w) / 2); }
    } else {
      const top = Math.min(...rects.map((r) => r.top));
      const left = Math.min(...rects.map((r) => r.left));
      const right = Math.max(...rects.map((r) => r.right));
      x = Math.min(Math.max(8, (left + right) / 2 - w / 2), vw - w - 8);
      y = top - h - 10;
      if (y < 8) y = last.bottom + 10;
      if (y + h > vh - 8) y = Math.max(8, first.top + 12);
      y = Math.min(Math.max(8, y), Math.max(8, vh - h - 8));
    }
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
  }
  let selTimer = 0;
  let pointerDown = false;
  function checkSelection() {
    clearTimeout(selTimer);
    selTimer = setTimeout(() => {
      if (pointerDown) return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount || !pageBook) { hideBar(); return; }
      const anchor = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
      const focus = sel.focusNode && (sel.focusNode.nodeType === 1 ? sel.focusNode : sel.focusNode.parentElement);
      const active = document.activeElement;
      if (!anchor || !focus || !inAnyRoot(anchor) || !inAnyRoot(focus) || anchor.closest(NO_BAR) || focus.closest(NO_BAR) || (active && active !== document.body && active.matches && active.matches(FIELD))) { hideBar(); return; }
      if (document.documentElement.classList.contains('clp-fs-rot')) { hideBar(); return; }   // 手机竖着拿、画面转了 90 度的全屏答题：工具条方向对不上，先不弹
      let segs = [];
      try { segs = segmentsFromSelection(sel); } catch (error) { console.warn('[我的笔记]', error); segs = []; }
      if (!segs.length) { hideBar(); return; }
      barSegs = segs;
      placeBar(segs);
    }, coarse() ? 320 : 160);
  }

  // ---------- 点划线：坐标换算 ----------
  function caretAt(x, y) {
    if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); return p ? { node: p.offsetNode, offset: p.offset } : null; }
    if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); return r ? { node: r.startContainer, offset: r.startOffset } : null; }
    return null;
  }
  function hitNote(x, y) {
    const caret = caretAt(x, y);
    let best = null;
    placed.forEach((p, id) => {
      const n = pageBook && pageBook.notes.get(id);
      if (!n || n.del || n.kind !== 'mark') return;
      p.ranges.forEach((r) => {
        if (!rendered(r.startContainer)) return;
        const inRect = Array.from(r.getClientRects()).some((q) => x >= q.left - 1 && x <= q.right + 1 && y >= q.top - 1 && y <= q.bottom + 1);
        if (!inRect) return;
        let inside = true;
        if (caret && caret.node) { try { inside = r.isPointInRange(caret.node, caret.offset) || r.comparePoint(caret.node, caret.offset) === 0; } catch (error) { inside = true; } }
        const len = r.toString().length;
        if (inside && (!best || len < best.len)) best = { id, len, rect: Array.from(r.getClientRects()).find((q) => y >= q.top - 1 && y <= q.bottom + 1) };
      });
    });
    return best;
  }
  const INTERACTIVE = 'a, button, label, input, select, textarea, summary, [role="button"]:not(.story-card), [data-action], [draggable="true"], [contenteditable]:not([contenteditable="false"]), .quiz-option, .cl-seg';
  let downAt = null;
  function onClick(event) {
    if (!pageBook || !placed.size || event.button !== 0 || event.defaultPrevented) return;
    if (!window.getSelection().isCollapsed) return;
    if (downAt && Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > 6) return;   // 拖动（排序、滑动）完松手，不算点
    const t = event.target;
    if (!t || !t.closest || t.closest('[data-sn-ui]') || !inAnyRoot(t) || t.closest(INTERACTIVE)) return;
    const html = document.documentElement;
    if (html.classList.contains('st-on')) return;   // 2026-12-11：电脑全屏看题（cl-st）时鼠标左键已不再翻页（阶段 389），点划线照常打开小卡片
    const hit = hitNote(event.clientX, event.clientY);
    if (!hit) return;
    event.preventDefault();
    event.stopPropagation();
    openCard(hit.id, hit.rect || { left: event.clientX, right: event.clientX, top: event.clientY, bottom: event.clientY, width: 0, height: 0 });
  }

  // ---------- 小卡片：换颜色、写批注、删除 ----------
  let card = null;
  let cardId = '';
  let cardBook = null;
  let cardTimer = 0;
  function cardEl() {
    if (card) return card;
    card = document.createElement('div');
    card.className = 'sn-card';
    card.hidden = true;
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', '笔记');
    ui().appendChild(card);
    document.addEventListener('mousedown', (event) => { if (card && !card.hidden && !card.contains(event.target) && !(event.target.closest && event.target.closest('[data-sn-badge], [data-sn-add]'))) closeCard(); }, true);
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && card && !card.hidden) { event.stopPropagation(); closeCard(); } }, true);
    return card;
  }
  function positionCard(rect) {
    const el = cardEl();
    if (window.innerWidth <= 700 || !rect) { el.style.left = ''; el.style.top = ''; return; }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    let x = Math.min(Math.max(10, rect.left), vw - w - 10);
    let y = rect.bottom + 10;
    if (y + h > vh - 10) y = Math.max(10, rect.top - h - 10);
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
  }
  function closeCard() {
    if (card) card.hidden = true;
    if (cardId && cardBook) { const n = cardBook.notes.get(cardId); if (n && n.kind === 'note' && !noWs(n.body) && !n.rev && !n.s) { updateNote(cardBook, cardId, { del: true }); } }
    cardId = '';
    cardBook = null;
    if (activeId) { activeId = ''; paint(); }
  }
  function cardState(book) {
    const s = statusOf(book);
    const warn = ['offline', 'login', 'closed', 'nosql', 'error', 'full', 'busy'].includes(s);
    return `<p class="sn-card-state${warn ? ' is-warn' : ''}" data-sn-state>${esc(s === 'ok' ? `已保存，已同步${book.syncedAt ? `（${hhmm(book.syncedAt)}）` : ''}` : STATUS_TEXT[s] || '')}</p>`;
  }
  function openCard(id, rect, focus, book = pageBook) {
    const n = book && book.notes.get(id);
    if (!n || n.del) return;
    hideBar();
    const el = cardEl();
    cardId = id;
    cardBook = book;
    activeId = book === pageBook && n.kind === 'mark' ? id : '';
    const col = colorOf(n.color);
    el.style.setProperty('--sn-c', n.kind === 'mark' ? col.solid : '#23655f');
    el.innerHTML = `<div class="sn-card-top">${n.kind === 'mark' ? COLORS.map((c) => `<button type="button" class="sn-dot" data-sn-recolor="${c.id}" aria-pressed="${c.id === col.id}" title="换成${c.name}" style="--sn-c:${c.solid}"><i></i></button>`).join('') : `<span class="sn-card-head">${ICON.note} 板块笔记</span>`}
        <span class="sn-grow"></span><button type="button" class="sn-icon" data-sn-copyq title="复制">${ICON.copy}</button><button type="button" class="sn-icon is-danger" data-sn-del title="删除">${ICON.trash}</button><button type="button" class="sn-icon" data-sn-x title="关闭">${ICON.close}</button></div>
      ${n.kind === 'mark' ? `<blockquote class="sn-card-quote">${esc(n.quote)}</blockquote>` : ''}
      <textarea maxlength="${LIMIT.body}" rows="3" data-no-count placeholder="${n.kind === 'mark' ? '写批注：自己的理解、疑问、联想到的例子……（自动保存）' : '在这个位置记一条笔记……（自动保存）'}" aria-label="批注">${esc(n.body)}</textarea>
      <p class="sn-card-src">出处：${esc(sourceText(n))}<span class="sn-card-len" data-sn-len>${Array.from(n.body || '').length} / ${LIMIT.body} 字</span></p>${cardState(book)}`;
    el.hidden = false;
    positionCard(rect);
    paint();
    const area = el.querySelector('textarea');
    // 字数：网站别处有字数上限的框点进去会在框下面浮出“已写／最多”（live-student.js 的字数提示），这张卡片下面紧挨着出处，改成写在出处那一行末尾
    area.addEventListener('input', () => {
      const len = el.querySelector('[data-sn-len]');
      if (len) { len.textContent = `${Array.from(area.value).length} / ${LIMIT.body} 字`; len.classList.toggle('is-near', area.value.length >= LIMIT.body * 0.9); }
      clearTimeout(cardTimer);
      const value = area.value.slice(0, LIMIT.body);
      cardTimer = setTimeout(() => updateNote(book, id, { body: value }).then(() => { const st = el.querySelector('[data-sn-state]'); if (st) st.outerHTML = cardState(book); }), 500);
    });
    el.onclick = (event) => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.dataset.snRecolor) { save(KEY.color, b.dataset.snRecolor); updateNote(book, id, { color: b.dataset.snRecolor }).then(() => openCard(id, rect, false, book)); }
      else if (b.hasAttribute('data-sn-del')) removeNote(book, id);
      else if (b.hasAttribute('data-sn-x')) closeCard();
      else if (b.hasAttribute('data-sn-copyq')) {
        const cur = book.notes.get(id);
        const text = cur.kind === 'mark' ? `${cur.quote}${noWs(cur.body) ? `\n批注：${cur.body}` : ''}\n（${sourceText(cur)}）` : `${cur.body}\n（${sourceText(cur)}）`;
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('已复制'), () => toast('没能复制：请长按文字用系统的“拷贝”'));
      }
    };
    if (focus) setTimeout(() => area.focus({ preventScroll: true }), 30);
  }
  // “＋笔记”：这个板块已有的笔记＋写一条新的
  async function openHeadCard(key, rect) {
    const h = heads.find((x) => x.key === key);
    if (!h || !pageBook) return;
    await pageBook.ready;
    const old = headNotes(h);
    if (!old.length) {
      if (liveNotes(pageBook).length >= LIMIT.notes) { toast(`这门课的笔记已经有 ${LIMIT.notes} 条了：先删掉一些不要的再记。`); return; }
      const src = sourceOf(h.el);
      const rec = await upsert(pageBook, { id: newId(), unit, page: PAGE, kind: 'note', color: '', quote: '', body: '', made: Date.now(), del: false,
        data: { ...spotOf(h.aid), aid: h.aid, h: h.h, src, ...(SUB_FILE ? { sub: SUB_FILE } : {}), o: orderOf(scopeOf(h.el)) * 1e6, room: currentRoom() } }, { delay: 4000 });
      relayout(true);
      openCard(rec.id, rect, true);
      introOnce();
      return;
    }
    const el = cardEl();
    cardId = '';
    cardBook = pageBook;
    el.style.setProperty('--sn-c', '#23655f');
    el.innerHTML = `<div class="sn-card-top"><span class="sn-card-head">${ICON.note} ${esc(textOf(h.el).slice(0, 24))} · 板块笔记 ${old.length} 条</span><span class="sn-grow"></span><button type="button" class="sn-icon" data-sn-x title="关闭">${ICON.close}</button></div>
      <ul class="sn-card-list">${old.map((n) => `<li><span>${esc(n.body || '（空）')}</span><small>${esc(fmtTime(n.at))}</small><button type="button" data-sn-edit="${esc(n.id)}">改</button><button type="button" data-sn-rm="${esc(n.id)}">删除</button></li>`).join('')}</ul>
      <div class="sn-row"><button type="button" class="sn-btn is-main" data-sn-new>＋ 再记一条</button></div>${cardState(pageBook)}`;
    el.hidden = false;
    positionCard(rect);
    el.onclick = async (event) => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-sn-x')) closeCard();
      else if (b.dataset.snEdit) openCard(b.dataset.snEdit, rect, true);
      else if (b.dataset.snRm) removeNote(pageBook, b.dataset.snRm);
      else if (b.hasAttribute('data-sn-new')) {
        const src = sourceOf(h.el);
        const rec = await upsert(pageBook, { id: newId(), unit, page: PAGE, kind: 'note', color: '', quote: '', body: '', made: Date.now(), del: false,
          data: { ...spotOf(h.aid), aid: h.aid, h: h.h, src, ...(SUB_FILE ? { sub: SUB_FILE } : {}), o: orderOf(scopeOf(h.el)) * 1e6, room: currentRoom() } }, { delay: 4000 });
        relayout(true);
        openCard(rec.id, rect, true);
      }
    };
  }

  // 修炼场当前题“＋记笔记”（阶段 410：不用选字，直接为当前修炼题与解析记笔记）
  const practiceNotesOf = (prKey) => (pageBook && prKey ? liveNotes(pageBook).filter((n) => (n.data || {}).dyn === 'pr' && (n.data || {}).pr === prKey) : []);
  async function openPracticeNoteCard(meta, rect) {
    if (!pageBook || !meta || !meta.key) return;
    await pageBook.ready;
    const old = practiceNotesOf(meta.key).filter((n) => n.kind === 'note');
    const noteUnit = /^(ch|case)\d\d$/.test(meta.unit || '') ? meta.unit : unit;
    const src = { c: COURSES[course].short, u: /^(ch|case)\d\d$/.test(meta.unit || '') ? unitName(meta.unit) : '修炼场', ut: '', cs: '',
      k: meta.topic || meta.title || '', b: meta.part ? `修炼场 · ${meta.part}` : '修炼场', q: '答案与解析', aid: `lp:${meta.key}` };
    const make = async () => {
      if (liveNotes(pageBook).length >= LIMIT.notes) { toast(`这门课的笔记已经有 ${LIMIT.notes} 条了：先删掉一些不要的再记。`); return; }
      const rec = await upsert(pageBook, { id: newId(), unit: noteUnit, page: PAGE, kind: 'note', color: '', quote: '', body: '', made: Date.now(), del: false,
        data: { dyn: 'pr', pr: meta.key, aid: `lp:${meta.key}`, h: meta.topic || meta.title || '修炼场', src, o: 9e9, room: currentRoom() } }, { delay: 4000 });
      openCard(rec.id, rect, true);
      introOnce();
    };
    if (!old.length) { await make(); return; }
    const el = cardEl();
    cardId = '';
    cardBook = pageBook;
    el.style.setProperty('--sn-c', '#23655f');
    el.innerHTML = `<div class="sn-card-top"><span class="sn-card-head">${ICON.note} 本题解析笔记 ${old.length} 条</span><span class="sn-grow"></span><button type="button" class="sn-icon" data-sn-x title="关闭">${ICON.close}</button></div>
      <ul class="sn-card-list">${old.map((n) => `<li><span>${esc(n.body || '（空）')}</span><small>${esc(fmtTime(n.at))}</small><button type="button" data-sn-edit="${esc(n.id)}">改</button><button type="button" data-sn-rm="${esc(n.id)}">删除</button></li>`).join('')}</ul>
      <div class="sn-row"><button type="button" class="sn-btn is-main" data-sn-new>＋ 再记一条</button></div>${cardState(pageBook)}`;
    el.hidden = false;
    positionCard(rect);
    el.onclick = async (event) => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-sn-x')) closeCard();
      else if (b.dataset.snEdit) openCard(b.dataset.snEdit, rect, true);
      else if (b.dataset.snRm) removeNote(pageBook, b.dataset.snRm);
      else if (b.hasAttribute('data-sn-new')) await make();
    };
  }

  // ---------- 回到原文、闪一下 ----------
  function flash(ranges) {
    flashRanges = ranges;
    paint();
    setTimeout(() => { flashRanges = []; paint(); }, 1700);
  }
  function scrollToRect(rect, container) {
    if (container) { const box = container.getBoundingClientRect(); container.scrollTop += rect.top - box.top - box.height * 0.3; return; }
    if (GRAPH) { const box = ROOT.getBoundingClientRect(); ROOT.scrollTop += rect.top - box.top - box.height * 0.3; return; }
    const html = document.documentElement;
    const old = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo({ top: Math.max(0, window.scrollY + rect.top - window.innerHeight * 0.32), behavior: 'auto' });
    html.style.scrollBehavior = old;
  }
  function openDetailsAround(node) {
    for (let p = node.nodeType === 1 ? node : node.parentElement; p; p = p.parentElement) {
      if (p.tagName === 'DETAILS' && !p.open) p.open = true;
      // 阶段 410：教师完整版或已生成的解析块如果处于 hidden，点“回到原文”时自动展开
      if (p.hidden && p.matches && p.matches('.quiz-explain, .cl-item-feedback, .cl-model, .cl-xl-explain, .cl-xl-answer, .cl-feedback') && noWs(p.textContent)) p.hidden = false;
    }
  }
  function waitAndReveal(n, checkReady, fallbackEl, fallbackMsg) {
    const start = Date.now();
    const step = () => {
      if (checkReady()) {
        version += 1;
        place([n.id]);
        const p = placed.get(n.id);
        if (p && p.ranges.length) {
          openDetailsAround(p.ranges[0].startContainer);
          const rect = rendered(p.ranges[0].startContainer) && Array.from(p.ranges[0].getClientRects()).find((x) => x.width > 0 && x.height > 0);
          if (rect) { scrollToRect(rect, modalScrollerOf(p.ranges[0].startContainer)); setTimeout(() => flash(p.ranges), 60); return; }
        }
      }
      if (Date.now() - start < 2600) { setTimeout(step, 140); return; }
      if (fallbackEl && fallbackEl.getClientRects().length) scrollToRect(fallbackEl.getBoundingClientRect());
      if (fallbackMsg) toast(fallbackMsg, null, 4500);
    };
    setTimeout(step, 120);
  }
  // 图谱：先到那张卡片，等卡片出来（手机上从底部升起）再找
  function revealOnGraph(n) {
    const G = KG();
    const d = n.data || {};
    const node = G && d.node ? G.node(d.node) || G.graph.nodes.find((x) => x.name === (d.src || {}).k) : null;
    const m = String(d.aid || '').match(/^kg[gc]-(\d+)(?:-(\d+))?$/);
    if (!G || !(node || (m && G.graph.chapters.some((c) => c.no === Number(m[1]))))) { toast('找不到这条笔记所在的知识点了（图谱改过）。'); return false; }
    if (node) G.go(node.ch, node.id, { sheet: true }); else G.go(Number(m[1]), null, { sheet: true, group: m[2] == null ? null : Number(m[2]) });
    setTimeout(() => {
      const h2 = $('article.kg-doc > h2', ROOT);
      if (!d.whole) { revealNote(n, true); return; }
      if (h2) { const r = document.createRange(); r.selectNodeContents(h2); flash([r]); openCard(n.id, h2.getBoundingClientRect()); }
    }, 280);
    return true;
  }
  function revealNote(n, there) {
    if (shut(n)) { toast(`${SHUT_TEXT}：笔记和划的原文都还留着，开放以后能跳回去。`, null, 5000); return false; }
    if (GRAPH && !there) return revealOnGraph(n);
    const d = n.data || {};
    const p = placed.get(n.id);
    if (n.kind === 'mark' && p && p.ranges.length) {
      openDetailsAround(p.ranges[0].startContainer);
      const rect = rendered(p.ranges[0].startContainer) && Array.from(p.ranges[0].getClientRects()).find((x) => x.width > 0 && x.height > 0);
      if (!rect) { toast('这条划线所在的内容现在没有显示（收起的部分、另一个案例，或老师还没放开的解答）。'); return false; }
      scrollToRect(rect, modalScrollerOf(p.ranges[0].startContainer));
      setTimeout(() => flash(p.ranges), 60);
      return true;
    }
    // 阶段 410：解答 / 四步解析未展开时，自动定位并点开对应“展开解答”按钮
    if (d.dyn === 'ex' && d.ex) {
      const exBox = $(`.clp-ex[data-sn-ex="${CSS.escape(d.ex)}"]`, ROOT);
      if (exBox) {
        const body = exBox.querySelector('.clp-ex-body');
        const btn = exBox.querySelector('.clp-ex-btn');
        if (exBox.getClientRects().length) scrollToRect(exBox.getBoundingClientRect());
        if (body && body.hidden && btn && !btn.disabled && !btn.classList.contains('is-wait')) {
          btn.click();
          waitAndReveal(n, () => !body.hidden && noWs(body.textContent) && !body.querySelector('.clp-ex-note'), exBox, '已展开这道题的解答。');
          return true;
        }
        toast('请先解锁或等老师核对后，点开这道题的解答即可看到高光。', null, 4500);
        return false;
      }
    }
    if (d.dyn === 'pr') {
      toast('这条笔记记在修炼场题目解析里：再次练到这道题并展开解析时会自动亮出高光。', null, 4500);
      return false;
    }
    if (d.dyn === 'hw') {
      const hw = document.getElementById('huiwen');
      if (hw && hw.getClientRects().length) scrollToRect(hw.getBoundingClientRect());
      const toggle = hw && hw.querySelector('[data-hw-toggle]');
      if (toggle && toggle.getAttribute('aria-expanded') === 'false') {
        toggle.click();
        waitAndReveal(n, () => Boolean(d.hw && hw.querySelector(`.clp-hw-card[data-hw-item="${CSS.escape(d.hw)}"] .clp-hw-why`)), hw, '已展开回温板块：如该题已答对移出清单，笔记与原文仍完整保存在这里。');
        return true;
      }
      toast('这条笔记记在“回温”错题解析里：若该题已答对移出清单，笔记与原文仍完整保存在这里。', null, 4500);
      return false;
    }
    const target = n.kind === 'note' ? (heads.find((h) => h.aid === d.aid && h.h === d.h) || {}).el || document.getElementById(d.aid || '')
      : document.getElementById(d.aid || '');
    if (target && target.getClientRects().length) {
      openDetailsAround(target);
      scrollToRect(target.getBoundingClientRect());
      if (n.kind === 'note') setTimeout(() => openCard(n.id, target.getBoundingClientRect()), 120);
      else if (d.dyn === 'fb' || d.dyn === 'act' || d.dyn === 'ex') toast('完成或核对这道题并展开解析后，高光会自动显示。', null, 4000);
      else toast('原文有改动，找不到这条划线的位置：已跳到它原来所在的板块。');
      return true;
    }
    toast(n.kind === 'mark' ? (d.dyn ? '展开对应的答案解析后会自动显示高光。' : '原文有改动，找不到这条划线的位置。') : '找不到这条笔记所在的板块了（页面改过）。');
    return false;
  }

  // =====================================================================
  //                              我的笔记（抽屉）
  // =====================================================================
  let drawer = null;
  let backdrop = null;
  const view = { tab: HOME ? '' : 'page', q: '', color: '', limit: 300, courses: [] };
  function drawerEl() {
    if (drawer) return drawer;
    backdrop = document.createElement('div');
    backdrop.className = 'sn-backdrop';
    backdrop.hidden = true;
    backdrop.addEventListener('click', () => closeDrawer());
    drawer = document.createElement('aside');
    drawer.className = 'sn-drawer';
    drawer.hidden = true;
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', '我的笔记');
    ui().append(backdrop, drawer);
    // 阶段 391：鼠标停在右下角按钮上、抽屉打开（盖住了按钮），0.8 秒内在按钮原来的位置点一下——本意是点按钮：固定打开（pointerdown 时已经 pin），这一下不往抽屉里传
    drawer.addEventListener('click', (event) => {
      if (!hoverAt || Date.now() - hoverAt > 800 || !fabGeo) return;
      if (event.clientX < fabGeo.left || event.clientX > fabGeo.right || event.clientY < fabGeo.top || event.clientY > fabGeo.bottom) return;
      hoverAt = 0;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    drawer.addEventListener('click', onDrawerClick);
    // 悬停打开的：在抽屉里点过、输入框有了焦点、打过字，就算“用上了”，不再自动收起（见“入口”一节的 pin）
    drawer.addEventListener('pointerdown', (event) => { if (!(event.target.closest && event.target.closest('[data-sn-close]'))) pin(); });
    drawer.addEventListener('focusin', (event) => { if (event.target.matches && event.target.matches('input, textarea, select')) pin(); });
    drawer.addEventListener('input', (event) => {
      pin();
      if (event.target.matches('[data-sn-q]')) { view.q = event.target.value; view.limit = 300; renderList(); }
      const area = event.target.closest('[data-sn-edit-area]');
      if (area) {
        clearTimeout(area.timer);
        area.timer = setTimeout(() => { const b = bookOfItem(area.dataset.snBook); if (b) updateNote(b, area.dataset.snEditArea, { body: area.value.slice(0, LIMIT.body) }); }, 600);
      }
    });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && drawer && !drawer.hidden && (!card || card.hidden)) { event.stopPropagation(); closeDrawer(true); } }, true);
    return drawer;
  }
  const bookOfItem = (owner) => books.get(owner) || null;
  function drawerBooks() {
    if (!HOME) return pageBook ? [pageBook] : [];
    return view.courses.map((c) => c.book).filter(Boolean);
  }
  function currentBook() {
    if (!HOME) return pageBook;
    const c = view.courses.find((x) => x.course === view.tab) || view.courses[0];
    return c ? c.book : null;
  }
  function memoItems() {
    // 每道题下面原来的“我的备注”（live-student.js 存在本机），只读地列出来
    if (!CLASS) return [];
    return $$('.clp-q', ROOT).map((bar, i) => {
      const area = bar.querySelector('.clp-note textarea');
      const text = area ? area.value.trim() : '';
      if (!text) return null;
      const src = sourceOf(bar.previousElementSibling || bar.parentElement || bar);
      return { id: `memo-${i}`, memo: true, bar, kind: 'memo', body: text, unit, page: 'class', data: { src, o: orderOf(scopeOf(bar)) * 1e6 + i }, course };
    }).filter(Boolean);
  }
  function filtered(book) {
    const tab = HOME ? 'course' : view.tab;
    let list = liveNotes(book).filter((n) => (tab === 'page' ? onThisPage(n) : true));
    if (tab === 'page') list = list.concat(memoItems());
    if (view.color === 'note') list = list.filter((n) => n.kind === 'note');
    else if (view.color === 'body') list = list.filter((n) => noWs(n.body) && n.kind !== 'memo');
    else if (view.color === 'memo') list = list.filter((n) => n.kind === 'memo');
    else if (view.color) list = list.filter((n) => n.kind === 'mark' && colorOf(n.color).id === view.color);
    const q = noWs(view.q).toLowerCase();
    if (q) list = list.filter((n) => noWs(`${n.quote || ''}${n.body || ''}${sourceText(n)}`).toLowerCase().includes(q));
    return list;
  }
  // 按章／案例 → 知识点归档
  function grouped(list) {
    const units = new Map();
    list.forEach((n) => {
      const review = n.page !== 'class';
      const ukey = review ? `~${n.page}` : n.unit;
      if (!units.has(ukey)) {
        const s = (n.data || {}).src || {};
        units.set(ukey, { key: ukey, title: review ? titleOf(n.page, n.course || course) : `${s.u || unitName(n.unit)}${s.ut ? ` · ${s.ut}` : ''}`, order: review ? (n.page === 'graph' ? 9998 : 9999) : unitOrder(n.unit), ks: new Map() });
      }
      const g = units.get(ukey);
      const s = (n.data || {}).src || {};
      const k = review ? [s.b, s.k].filter(Boolean).join(' · ') || '其他' : [s.cs, s.k || s.b].filter(Boolean).join(' · ') || '其他';
      if (!g.ks.has(k)) g.ks.set(k, []);
      g.ks.get(k).push(n);
    });
    return Array.from(units.values()).sort((a, b) => a.order - b.order).map((g) => ({
      ...g, ks: Array.from(g.ks.entries()).map(([k, items]) => [k, items.sort((a, b) => (Number((a.data || {}).o) || 0) - (Number((b.data || {}).o) || 0) || (a.made || 0) - (b.made || 0))])
        .sort((a, b) => (Number((a[1][0].data || {}).o) || 0) - (Number((b[1][0].data || {}).o) || 0)),
    }));
  }
  function itemHtml(n, book) {
    if (n.kind === 'memo') {
      return `<article class="sn-item is-memo"><div class="sn-body"><b>我的备注</b>　${esc(n.body)}</div><div class="sn-meta">${esc(sourceText(n))} · 每道题下面的备注只存在这台设备上</div>`
        + `<div class="sn-acts"><button type="button" data-sn-memo="${esc(n.id)}">${ICON.go}跳到这道题</button></div></article>`;
    }
    const d = n.data || {};
    const p = placed.get(n.id);
    const here = book === pageBook && (onThisPage(n) || (d.dyn === 'pr' && d.pr && d.pr === activePracticeKey()));
    const collapsed = here && n.kind === 'mark' && p && p.how === 'collapsed';
    const DYN_TAG = { ex: '展开解答后显示高光', fb: '核对解析后显示高光', pr: '修炼场题目解析', hw: '回温错题解析', act: '闯关交卷后显示高光' };
    const tag = collapsed ? (DYN_TAG[d.dyn] || '展开解析后显示高光') : '';
    const warn = shut(n) ? SHUT_TEXT : here && n.kind === 'mark' && p && !collapsed ? (p.how === 'lost' ? '原文有改动，找不到位置' : p.how === 'fuzzy' ? '原文有改动，已按前后文找到' : p.how === 'part' ? '原文有改动，只找到一部分' : '') : '';
    const col = colorOf(n.color);
    return `<article class="sn-item${n.kind === 'note' ? ' is-note' : ''}" style="--sn-c:${col.solid}" data-sn-item="${esc(n.id)}">`
      + (n.kind === 'mark' ? `<blockquote>${esc(n.quote)}</blockquote>` : '')
      + (noWs(n.body) ? `<div class="sn-body">${n.kind === 'mark' ? '<b>批注</b>　' : '<b>笔记</b>　'}${esc(n.body)}</div>` : n.kind === 'note' ? '<div class="sn-body"><b>笔记</b>　（还没写字）</div>' : '')
      + (tag ? `<span class="sn-tag">${esc(tag)}</span>` : '')
      + (warn ? `<span class="sn-warn">${esc(warn)}</span>` : '')
      + (n.err === 'full' ? '<span class="sn-warn">这门课的笔记满 2000 条了，这一条没同步上去</span>' : n.err ? '<span class="sn-warn">这一条没同步上去（内容太长）</span>' : '')
      + `<div class="sn-meta">${esc(sourceText(n))} · ${esc(fmtTime(n.at || n.made))}${n.s ? '' : ' · 还没同步'}</div>`
      + `<div class="sn-acts"><button type="button" data-sn-go="${esc(n.id)}" data-sn-book="${esc(book.owner)}">${ICON.go}回到原文</button>`
      + `<button type="button" data-sn-editb="${esc(n.id)}" data-sn-book="${esc(book.owner)}">${n.kind === 'mark' ? (noWs(n.body) ? '改批注' : '写批注') : '改'}</button>`
      + `<button type="button" class="is-danger" data-sn-rmb="${esc(n.id)}" data-sn-book="${esc(book.owner)}">删除</button></div></article>`;
  }
  function renderHead() {
    const book = currentBook();
    const box = drawer.querySelector('[data-sn-head-state]');
    if (!box || !book) return;
    const s = statusOf(book);
    const warn = ['offline', 'login', 'closed', 'nosql', 'error', 'full', 'busy'].includes(s);
    box.className = `sn-dr-state${warn ? ' is-warn' : ''}`;
    box.innerHTML = `<i aria-hidden="true"></i><span>${esc(s === 'ok' ? `已同步${book.syncedAt ? ` · ${hhmm(book.syncedAt)}` : ''}` : STATUS_TEXT[s] || '')}</span>`;
    box.title = STATUS_TEXT[s] || '';
  }
  function renderDrawer() {
    const d = drawerEl();
    const book = currentBook();
    const tabs = HOME
      ? view.courses.map((c) => `<button type="button" data-sn-tab="${esc(c.course)}" aria-pressed="${c.course === view.tab}">${esc(COURSES[c.course].short)} <em>${c.book ? liveNotes(c.book).length : 0}</em></button>`).join('')
      : `<button type="button" data-sn-tab="page" aria-pressed="${view.tab === 'page'}">本页 <em>${pageBook ? liveNotes(pageBook).filter(onThisPage).length + memoItems().length : 0}</em></button>`
        + `<button type="button" data-sn-tab="all" aria-pressed="${view.tab === 'all'}">这门课全部 <em>${pageBook ? liveNotes(pageBook).length : 0}</em></button>`;
    const intro = load(KEY.intro + '-drawer', 0) ? '' : `<p class="sn-intro">${esc(introText(book))}<button type="button" data-sn-intro-ok>知道了</button></p>`;
    const subtitle = HOME ? '各门课的划线、批注和笔记' : `${COURSES[course].short} · ${PAGE !== 'class' ? titleOf(PAGE, course) : `${docTitle().u}${docTitle().ut ? ` ${docTitle().ut}` : ''}`}`;
    d.innerHTML = `<header class="sn-dr-head"><h2>我的笔记<small>${esc(subtitle)}</small></h2><span class="sn-dr-state" data-sn-head-state></span>
        <button type="button" class="sn-icon" data-sn-close title="关闭" aria-label="关闭我的笔记">${ICON.close}</button></header>
      <div class="sn-dr-body">${intro}
        ${tabs ? `<div class="sn-tabs" role="group" aria-label="范围">${tabs}</div>` : ''}
        <label class="sn-search">${ICON.search}<input type="search" data-sn-q placeholder="搜索划线原文、批注、出处" value="${esc(view.q)}" aria-label="搜索笔记"></label>
        <div class="sn-filters" role="group" aria-label="按颜色筛选"><button type="button" data-sn-color-f="" aria-pressed="${!view.color}">全部</button>`
        + COLORS.map((c) => `<button type="button" data-sn-color-f="${c.id}" aria-pressed="${view.color === c.id}" style="--sn-c:${c.solid}"><i></i>${c.name}</button>`).join('')
        + `<button type="button" data-sn-color-f="body" aria-pressed="${view.color === 'body'}">有批注</button><button type="button" data-sn-color-f="note" aria-pressed="${view.color === 'note'}">板块笔记</button>`
        + (CLASS && view.tab === 'page' ? `<button type="button" data-sn-color-f="memo" aria-pressed="${view.color === 'memo'}">我的备注</button>` : '')
        + `</div><div data-sn-list></div></div>
      <footer class="sn-dr-foot"><p>导出${HOME ? '这门课的全部笔记' : ''}：划线原文、批注、出处，按${(COURSES[course] || {}).unitWord || (PE ? '案例' : '章')}和知识点排好</p>
        ${HOME ? '' : `<div><label><input type="radio" name="sn-scope" value="page"${view.tab === 'page' ? ' checked' : ''}>本页</label><label><input type="radio" name="sn-scope" value="all"${view.tab === 'all' ? ' checked' : ''}>这门课全部</label></div>`}
        <div class="sn-row"><button type="button" class="sn-btn is-main" data-sn-export="word">导出 Word</button><button type="button" class="sn-btn" data-sn-export="md">导出 Markdown</button>
          <button type="button" class="sn-btn" data-sn-export="pdf">打印成 PDF</button></div>
        <div class="sn-row"><button type="button" class="sn-link" data-sn-resync title="把后台的笔记从头再取一遍">重新同步</button></div></footer>`;
    renderHead();
    renderList();
  }
  function renderList() {
    if (!drawer) return;
    const box = drawer.querySelector('[data-sn-list]');
    if (!box) return;
    const book = currentBook();
    if (!book) { box.innerHTML = '<p class="sn-empty">这里还没有笔记。</p>'; return; }
    const list = filtered(book);
    if (!list.length) {
      box.innerHTML = `<p class="sn-empty">${view.q || view.color ? '没有找到对得上的笔记。' : HOME ? '这门课还没有笔记：在课堂页、知识图谱或理论知识点总结页选中文字，就能划线、写批注。' : view.tab === 'page' && GRAPH ? '知识图谱上还没有笔记：点开一个知识点，选中卡片上的字就能划线、写批注，点颜色给它标重点。' : view.tab === 'page' ? '本页还没有笔记：选中一段文字试试划线、写批注；或者点板块标题旁的“＋笔记”。' : '这门课还没有笔记。'}</p>`;
      return;
    }
    let shown = 0;
    const html = grouped(list).map((g) => `<section class="sn-group"><h3>${esc(g.title)}<small>${g.ks.reduce((s, [, items]) => s + items.length, 0)} 条</small></h3>`
      + g.ks.map(([k, items]) => `<div class="sn-kgroup"><h4>${esc(k)}</h4>${items.map((n) => { shown += 1; return shown > view.limit ? '' : itemHtml(n, book); }).join('')}</div>`).join('') + '</section>').join('');
    box.innerHTML = html + (shown > view.limit ? `<button type="button" class="sn-btn sn-more" data-sn-more>再显示 300 条（共 ${shown} 条）</button>` : '');
  }
  async function onDrawerClick(event) {
    const b = event.target.closest('button, input[type=radio]');
    if (!b) return;
    if (b.hasAttribute('data-sn-close')) { closeDrawer(true); return; }
    if (b.hasAttribute('data-sn-intro-ok')) { save(KEY.intro + '-drawer', Date.now()); save(KEY.intro, Date.now()); renderDrawer(); return; }
    if (b.dataset.snTab !== undefined) { view.tab = b.dataset.snTab; view.limit = 300; if (view.color === 'memo' && view.tab !== 'page') view.color = ''; renderDrawer(); return; }
    if (b.dataset.snColorF !== undefined) { view.color = b.dataset.snColorF; view.limit = 300; renderDrawer(); return; }
    if (b.hasAttribute('data-sn-more')) { view.limit += 300; renderList(); return; }
    if (b.name === 'sn-scope') return;
    if (b.dataset.snExport) { exportNotes(b.dataset.snExport, HOME ? 'all' : ((drawer.querySelector('input[name=sn-scope]:checked') || {}).value || 'page')); return; }
    if (b.hasAttribute('data-sn-resync')) {
      const book = currentBook();
      if (!book || book.mode !== 'sync') { toast(STATUS_TEXT[book ? statusOf(book) : 'login']); return; }
      book.meta = { ...book.meta, since: 0 };
      await store.meta(book.owner, book.meta);
      runSync(book);
      toast('正在从课程后台重新取一遍……');
      return;
    }
    if (b.dataset.snMemo) {
      const m = memoItems().find((x) => x.id === b.dataset.snMemo);
      if (m) { closeDrawer(); scrollToRect(m.bar.getBoundingClientRect()); const det = m.bar.querySelector('.clp-note'); if (det) det.open = true; }
      return;
    }
    const book = b.dataset.snBook ? bookOfItem(b.dataset.snBook) : null;
    if (!book) return;
    if (b.dataset.snGo) { goTo(book, b.dataset.snGo); return; }
    if (b.dataset.snRmb) {
      const id = b.dataset.snRmb;
      const before = book.notes.get(id);
      await updateNote(book, id, { del: true });
      renderDrawer();
      toast(before && before.kind === 'note' ? '已删除这条笔记' : '已删除这条划线', { label: '撤销', run: async () => { await upsert(book, { ...before, del: false }); if (book === pageBook) place([id]); renderDrawer(); } }, 6000);
      return;
    }
    if (b.dataset.snEditb) {
      const item = b.closest('.sn-item');
      if (!item || item.querySelector('textarea')) return;
      const n = book.notes.get(b.dataset.snEditb);
      const area = document.createElement('textarea');
      area.maxLength = LIMIT.body;
      area.setAttribute('data-no-count', '');
      area.value = n.body || '';
      area.placeholder = n.kind === 'mark' ? '写批注（自动保存）' : '写笔记（自动保存）';
      area.dataset.snEditArea = n.id;
      area.dataset.snBook = book.owner;
      item.insertBefore(area, item.querySelector('.sn-meta'));
      area.focus();
    }
  }
  function openDrawer(opts = {}) {
    addStyle();
    if (!HOME && fab && overlayOpen(true)) { toast('大屏游戏或弹窗开着的时候先不打开笔记，结束后再看。'); return; }   // 阶段 391：不和游戏同时显示
    const d = drawerEl();
    if (opts.tab) view.tab = opts.tab;
    if (HOME && !view.courses.some((c) => c.course === view.tab)) view.tab = (view.courses[0] || {}).course || '';
    renderDrawer();
    d.hidden = false;
    // opts.via：'hover' 鼠标停在右下角按钮上打开（还没动过，离开就收起）；其余（点按钮、面板里那一行、首页卡片、跳转回来）都是固定打开
    const hover = opts.via === 'hover';
    openedBy = hover ? 'hover' : 'pin';
    hoverAt = hover ? Date.now() : 0;
    const anchored = anchorDrawer();
    // 暗幕：照旧只在电脑上整屏高的抽屉、点开的时候有；立在按钮上方的不加（不挡页面，点“×”、Esc、再点按钮关）
    backdrop.hidden = hover || anchored || window.innerWidth <= 700;
    closeCard();
    hideBar();
    hideTip(true);
    if (fab) { fab.classList.add('is-open'); fab.setAttribute('aria-expanded', 'true'); }
    document.documentElement.classList.add('sn-dr-open');
    watchHover(hover);
    drawerBooks().forEach((b) => { if (b.mode === 'sync' && (!b.lastCall || Date.now() - b.lastCall > 20000)) schedule(b, 0); });
    const input = d.querySelector('[data-sn-q]');
    if (!hover && input && window.innerWidth > 700) setTimeout(() => { if (!d.hidden) input.focus({ preventScroll: true }); }, 50);
  }
  // back：按 Esc、点“×”关的时候，焦点在抽屉里（或者抽屉里点过页签、筛选，重画以后焦点掉回了页面最外层）就把焦点还给右下角按钮
  function closeDrawer(back) {
    const a = document.activeElement;
    const had = Boolean(back && drawer && !drawer.hidden && (!a || a === document.body || drawer.contains(a)));
    if (drawer && !drawer.hidden) closedAt = Date.now();
    if (drawer) drawer.hidden = true;
    if (backdrop) backdrop.hidden = true;
    openedBy = '';
    watchHover(false);
    clearTimeout(hoverTimer);
    if (fab) { fab.classList.remove('is-open'); fab.setAttribute('aria-expanded', 'false'); }
    document.documentElement.classList.remove('sn-dr-open');
    if (had && fabShown()) fab.focus({ preventScroll: true });
  }
  listeners.add((book) => {
    if (drawer && !drawer.hidden && drawerBooks().includes(book)) {
      const editing = drawer.querySelector('textarea[data-sn-edit-area]');
      const typing = document.activeElement && drawer.contains(document.activeElement) && document.activeElement.matches('input, textarea');
      if (!editing && !typing) renderDrawer(); else renderHead();
    }
    if (card && !card.hidden && cardBook === book) { const st = card.querySelector('[data-sn-state]'); if (st) st.outerHTML = cardState(book); }
    paintEntry();
  });

  // ---------- 跳到别的页面（同一章：直接跳；别的章节：经 ck_enter 取钥匙） ----------
  function setGoto(book, n) { try { sessionStorage.setItem(KEY.goto, JSON.stringify({ course: book.course, unit: n.unit, page: n.page, sub: noteSub(n), id: n.id, t: Date.now() })); } catch (error) { /* 忽略 */ } }
  const ENTER_TEXT = {
    need_activation: '那个班还没有启用：请回“我的课堂”输入班级启用码。', not_open: '那一课老师还没开过课，暂时打不开。',
    login: '这台设备的登录已经失效：请回首页重新登录。', not_member: '你已经不在那个班的点名册上，打不开那一课。', closed: '这门课暂停开放，暂时打不开。',
    gone: '那一课的课堂已经不在了。', invalid: '没能打开那一课。',
  };
  let hubData = null;
  function roomsFor(book, n) {
    const list = [];
    const add = (id) => { const v = Number(id) || 0; if (v && !list.includes(v)) list.push(v); };
    (hubData && hubData.classes ? hubData.classes : []).filter((k) => k.course === book.course && k.active !== false).forEach((k) => {
      if (n.page !== 'class') { if (k.ref) add(k.ref.classroom); (k.open || []).forEach((r) => add(r.classroom)); (k.past || []).forEach((r) => add(r.classroom)); }
      else { (k.open || []).concat(k.past || []).filter((r) => r.chapter === n.unit).forEach((r) => add(r.classroom)); if (k.ref && k.ref.chapter === n.unit) add(k.ref.classroom); }
    });
    add((n.data || {}).room);
    return list;
  }
  const SUFFIX = { class: '', review: '-notes', graph: '-graph' };
  async function goTo(book, id) {
    const n = book.notes.get(id);
    if (!n) return;
    if (!HOME && book === pageBook && (onThisPage(n) || ((n.data || {}).dyn === 'pr' && (n.data || {}).pr === activePracticeKey()))) { closeDrawer(); revealNote(n); return; }
    if ((n.data || {}).dyn === 'pr') { toast('这条笔记记在修炼场题目解析里：在修炼场练到这道题并展开解析时会自动亮出高光。', null, 4500); return; }
    if (shut(n)) { toast(`${SHUT_TEXT}：笔记和划的原文都还留着，开放以后能跳回去。`, null, 5000); return; }
    if (OVERLAY) {
      setGoto(book, n);
      const targetFile = n.page === 'class' ? (noteSub(n) || `${n.unit}.html`) : `${n.page === 'graph' ? 'graph' : 'notes'}.html`;
      location.href = `/teacher/${book.course}/${targetFile}`;
      return;
    }   // 课堂完整版各章都用教师密码，直接跳到那一章的课堂完整版
    // 同一章（案例、次课）的课堂页、附页和复习资料页同一把钥匙：直接跳；复习资料页各章是同一份，从任何一章的复习资料页都能看
    if (!HOME && book === pageBook && (n.unit === unit || n.page !== 'class')) {
      setGoto(book, n);
      const from = new URLSearchParams(location.search);   // 学生版测试页的参数、从哪个课堂来的，带过去
      const keep = ['preview', 'staticrypt_pwd', 'room'].filter((k) => from.get(k)).map((k) => `${k}=${encodeURIComponent(from.get(k))}`).join('&');
      const target = n.page === 'class' ? (noteSub(n) || `${n.unit}.html`) : `${unit}${SUFFIX[n.page]}.html`;
      const withKeep = `${target}${keep ? `?${keep}` : ''}`;
      location.href = SESSION && window.FimKey ? window.FimKey.href(withKeep) : withKeep;
      return;
    }
    const api = backend();
    const where = n.page === 'class' ? unitName(n.unit, book.course) : titleOf(n.page, book.course);
    const fallback = `这条笔记在${where}：请从“我的课堂”进入那一课，再在“我的笔记”里点它回到原文。`;
    if (!api) { toast(fallback, null, 6000); return; }
    toast('正在打开……', null, 8000);
    let rooms = roomsFor(book, n);
    let res = null;
    try {
      if (!HOME && api.rpc && rooms.length <= 1) {
        // 章节页上没有“我的课堂”的数据：问一次 ck_my_hub，看这位同学名下这一章还有哪些课堂
        const hub = one(await api.rpc('ck_my_hub', { p_sid: book.sid || null }).catch(() => null));
        if (hub && hub.status === 'ok') { hubData = hub; rooms = roomsFor(book, n); }
      }
      for (const room of rooms) {
        res = one(await api.rpc('ck_enter', { p_classroom: room, p_purpose: n.page === 'graph' ? 'graph' : 'notes', p_sid: book.sid || null }));
        if (res.status === 'key' && (n.page !== 'class' || res.chapter === n.unit)) break;
        if (res.status === 'key') res = { status: 'invalid' };
      }
    } catch (problem) {
      if (missingFn(problem)) { toast(fallback, null, 6000); return; }
      res = { status: 'error' };
    }
    if (res && res.status === 'key' && res.course && res.chapter) {
      setGoto(book, n);
      const classFile = (n.page === 'class' && Live.chapterPageFile)
        ? Live.chapterPageFile(res.course, res.chapter, res.class_created_at)
        : `${res.chapter}${SUFFIX[n.page]}.html`;
      const targetFile = n.page === 'class' && noteSub(n) && res.chapter === n.unit ? noteSub(n) : classFile;
      location.href = `/${res.course}/cases/${targetFile}${n.page === 'class' ? '' : `?room=${encodeURIComponent(res.classroom)}`}${res.pwd_hash ? `#staticrypt_pwd=${res.pwd_hash}&remember_me` : ''}`;
      return;
    }
    toast(res && ENTER_TEXT[res.status] ? ENTER_TEXT[res.status] : !rooms.length ? fallback : '没能打开那一课，请检查网络后再试一次。', null, 6000);
  }
  function takeGoto() {
    let g = null;
    try { g = JSON.parse(sessionStorage.getItem(KEY.goto) || 'null'); } catch (error) { g = null; }
    if (!g) return;
    if (!pageBook || g.course !== course || Date.now() - Number(g.t) > 300000) { try { sessionStorage.removeItem(KEY.goto); } catch (error) { /* 忽略 */ } return; }
    if (g.page !== PAGE || (PAGE === 'class' && (g.unit !== unit || (SESSION && (g.sub || '') !== SUB_FILE)))) return;
    try { sessionStorage.removeItem(KEY.goto); } catch (error) { /* 忽略 */ }
    const n = pageBook.notes.get(g.id);
    if (n) setTimeout(() => revealNote(n), 400);
  }

  // ---------- 导出：Markdown、Word、打印成 PDF ----------
  function exportList(scope) {
    const book = currentBook();
    if (!book) return { book: null, list: [] };
    let list = liveNotes(book);
    if (!HOME && scope === 'page') list = list.filter(onThisPage).concat(memoItems());
    return { book, list };
  }
  function exportHead(book, scope) {
    const info = COURSES[book.course];
    const where = HOME || scope === 'all' ? '全部笔记' : PAGE !== 'class' ? titleOf(PAGE, course) : `${docTitle().u}${docTitle().ut ? ` ${docTitle().ut}` : ''}`;
    const person = HOME ? hubData && hubData.name ? `${hubData.name} ${hubData.sid || ''}`.trim() : '' : who && who.name ? `${who.name} ${who.sid}`.trim() : '';
    return { info, where, person };
  }
  function fileName(book, scope, ext) {
    const { info, where, person } = exportHead(book, scope);
    return `${person ? `${person.replace(/\s+/g, '_')}_` : ''}我的笔记_${info.short}_${where}_${stampDay()}.${ext}`.replace(/[\\/:*?"<>|\s·]+/g, '_');
  }
  function exportNotes(kind, scope) {
    const { book, list } = exportList(scope);
    if (!book || !list.length) { toast(scope === 'page' ? '本页还没有笔记可以导出。' : '这门课还没有笔记可以导出。'); return; }
    const groups = grouped(list);
    const { info, where, person } = exportHead(book, scope);
    const when = new Date().toLocaleString('zh-CN', { hour12: false });
    const count = list.length;
    const label = (n) => (n.kind === 'memo' ? '我的备注' : n.kind === 'note' ? '笔记' : '批注');
    if (kind === 'md') {
      const out = [`# 我的笔记 · ${info.short}`, '', `${where}${person ? `　${person}` : ''}　导出时间：${when}　共 ${count} 条`, ''];
      groups.forEach((g) => {
        out.push(`## ${g.title}`, '');
        g.ks.forEach(([k, items]) => {
          out.push(`### ${k}`, '');
          items.forEach((n) => {
            if (n.kind === 'mark') out.push(...String(n.quote).split(/\n/).map((line) => `> ${line}`), '');
            if (noWs(n.body)) out.push(`**${label(n)}**：${String(n.body).trim()}`, '');
            out.push(`出处：${sourceText(n)}${n.at || n.made ? `（${fmtTime(n.at || n.made)}）` : ''}`, '');
          });
        });
      });
      Live.office.save(new Blob(['﻿' + out.join('\n')], { type: 'text/markdown;charset=utf-8' }), fileName(book, scope, 'md'));
      toast('已生成 Markdown 文件（在“下载”里找到）');
      return;
    }
    if (kind === 'word') {
      const O = Live.office;
      const quotePara = (text, col) => `<w:p><w:pPr><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="${col.word}"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="F7F2E6"/>`
        + `<w:spacing w:before="60" w:after="60" w:line="360" w:lineRule="auto"/><w:ind w:left="360" w:right="120"/><w:jc w:val="both"/></w:pPr>${O.runs(text, { east: '楷体', size: 24 })}</w:p>`;
      let body = O.para('我的笔记', 'title') + O.para(`${info.title} · ${where}`, 'subtitle') + O.para(`${person ? `${person}　` : ''}导出时间：${when}　共 ${count} 条`, 'note');
      groups.forEach((g) => {
        body += O.para(g.title, 'h');
        g.ks.forEach(([k, items]) => {
          body += O.para([{ text: k, bold: true, east: '黑体' }], 'plain');
          items.forEach((n) => {
            if (n.kind === 'mark') String(n.quote).split(/\n/).forEach((line) => { body += quotePara(line, colorOf(n.color)); });
            if (noWs(n.body)) String(n.body).trim().split(/\r?\n/).forEach((line, i) => { body += O.para(i ? [line] : [{ text: `${label(n)}：`, bold: true }, line], 'body'); });
            body += O.para(`出处：${sourceText(n)}${n.at || n.made ? `（${fmtTime(n.at || n.made)}）` : ''}`, 'note');
            body += O.para('', 'plain');
          });
        });
      });
      O.save(O.docx(body), fileName(book, scope, 'docx'));
      toast('已生成 Word 文件（在“下载”里找到）');
      return;
    }
    // 打印成 PDF：只打印笔记，在打印对话框里选“存储为 PDF”
    let printView = document.getElementById('sn-print-view');
    if (!printView) { printView = document.createElement('div'); printView.id = 'sn-print-view'; document.body.appendChild(printView); }
    const css = `#sn-print-view{font:12pt/1.75 "Songti SC","STSong","SimSun",serif;color:#000}#sn-print-view h1{margin:0 0 2mm;font:700 20pt/1.3 "Heiti SC","STHeiti","SimHei",sans-serif;text-align:center}
      #sn-print-view .sub{margin:0 0 6mm;text-align:center;font:500 10.5pt/1.5 "Kaiti SC","STKaiti","KaiTi",serif}#sn-print-view h2{margin:7mm 0 3mm;padding-bottom:1.5mm;border-bottom:1.2pt solid #000;font:700 14pt/1.4 "Heiti SC","STHeiti","SimHei",sans-serif;break-after:avoid}
      #sn-print-view h3{margin:4mm 0 2mm;font:700 12pt/1.4 "Heiti SC","STHeiti","SimHei",sans-serif;break-after:avoid}#sn-print-view .it{margin:0 0 4mm;break-inside:avoid}
      #sn-print-view blockquote{margin:0 0 1.5mm;padding:1mm 0 1mm 4mm;border-left:3pt solid;font-family:"Kaiti SC","STKaiti","KaiTi",serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      #sn-print-view .b{margin:0 0 1mm;font-weight:500}#sn-print-view .m{margin:0;font:500 9.5pt/1.5 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#000}`;
    printView.innerHTML = `<style>@media print{@page{size:A4;margin:20mm 18mm}${css}}</style><h1>我的笔记</h1><p class="sub">${esc(info.title)} · ${esc(where)}${person ? `　${esc(person)}` : ''}　导出时间：${esc(when)}　共 ${count} 条</p>`
      + groups.map((g) => `<h2>${esc(g.title)}</h2>` + g.ks.map(([k, items]) => `<h3>${esc(k)}</h3>` + items.map((n) => `<div class="it">${n.kind === 'mark' ? `<blockquote style="border-color:${colorOf(n.color).solid};background:${colorOf(n.color).print}">${esc(n.quote)}</blockquote>` : ''}`
        + `${noWs(n.body) ? `<p class="b"><b>${label(n)}：</b>${esc(n.body)}</p>` : ''}<p class="m">出处：${esc(sourceText(n))}${n.at || n.made ? `（${esc(fmtTime(n.at || n.made))}）` : ''}</p></div>`).join('')).join('')).join('');
    const html = document.documentElement;
    html.classList.add('sn-printing');
    const done = () => { html.classList.remove('sn-printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    toast(/MicroMessenger/i.test(navigator.userAgent) ? '微信里可能无法打印：请点右上角“…”，在浏览器中打开后再导出。' : '在打印窗口的“目标打印机”里选“存储为 PDF”（手机上选“打印”后再分享或存储）。', null, 6000);
    try { window.print(); } catch (error) { done(); }
    setTimeout(done, 60000);
  }

  // ---------- 入口：右下角“笔记”按钮（课堂页、复习资料页）、学生面板里一项（课堂页） ----------
  // 2026-12-10（阶段 378 补丁 b）老师：“笔记按钮放在页面的右下角，鼠标放到上面就自动展开显示截图中的笔记。”原来课堂页只有面板里一行
  //   （面板平时收起，看不到），复习资料页是左下角一个小圆钮；现在两种页面一样：
  //   · 按钮叠在右下角那一摞固定按钮（使用说明、学生版测试页的“测试页”、回到顶部……）最上面，右边对齐、隔 10px；样子同下面那颗“使用说明”：
  //     胶囊、圆形图标＋“笔记”，同样高；那颗在手机上只剩图标时它也收成圆钮（同样宽、同样圆角），圆钮里直接写“笔记”两个字（白字青绿底，
  //     12-10 老师意见：单独一个文档图标看不出是笔记）。本页有笔记时右上角一个数字。
  //   · 鼠标停在按钮上约 150 毫秒，展开“我的笔记”（内容不变；阶段 391 起贴着页面右边、上下铺满，会盖住按钮）；鼠标离开“按钮＋抽屉”这一片约 400 毫秒自动收起。
  //     在抽屉里点过、输入框有焦点、正在写批注、打过字，就算用上了，不再自动收起：点“×”、按 Esc 或再点按钮才关。点按钮＝固定打开，再点关上。
  //     触摸屏没有悬停：点一下打开，再点（手机上抽屉占满屏幕，点“×”）关上。键盘：Tab 到按钮，回车／空格打开，Esc 关上、焦点回到按钮。
  //   · 全屏答题、锁定、打印时不显示（样式）；大屏弹层、投票等弹窗开着时不显示。手机上学生面板展开时，面板照它原来的规矩让到右下角这些按钮上面
  //     （live-student.js 的 dodge 也把这颗算进去，面板会再高出一截）；万一还是压到了（比如面板先展开、按钮后出来），按钮先不显示，面板里那一行看得到。
  //   · 第一次（每台设备一次，记在 classlive-snotes-tip，不是学生内容，退出登录不清）按钮左边冒一个小提示，约 6 秒消失，点一下也消失；
  //     按钮看不见、抽屉开着、正在划线、手机上学生面板展开着时不冒，等合适的时候再冒；打开过“我的笔记”就不再冒。
  //   学生面板里那一行“我的笔记”保留（展开面板的人两处都能进）。
  const entries = [];
  let fab = null;
  function paintEntry() {
    if (!pageBook) return;
    const here = liveNotes(pageBook).filter(onThisPage).length;
    entries.forEach((el) => { const badge = el.querySelector('[data-sn-count]'); if (badge) badge.textContent = here ? String(here) : ''; });
    if (fab) fab.setAttribute('aria-label', here ? `我的笔记（本页 ${here} 条）` : '我的笔记');
    const lpBtn = $('.lp-modal:not([hidden]) [data-lp-notes]');
    if (lpBtn) {
      lpBtn.hidden = false;
      const total = liveNotes(pageBook).length;
      const em = lpBtn.querySelector('[data-lp-notes-n]');
      if (em) em.textContent = total ? String(total) : '';
    }
    const prKey = activePracticeKey();
    const lpAdd = prKey && $('.lp-modal:not([hidden]) [data-lp-addnote]');
    if (lpAdd) {
      const cnt = practiceNotesOf(prKey).length;
      lpAdd.classList.toggle('has-notes', cnt > 0);
      lpAdd.textContent = cnt ? `笔记 ${cnt}` : '＋记笔记';
    }
  }
  function addEntry() {
    addFab();
    if (PAGE !== 'class') return;
    const panel = $('.clp-panel');
    if (!panel) return;
    const put = () => {
      if (panel.querySelector('.sn-panelrow')) return;
      const body = panel.querySelector('.clp-body') || panel;
      const row = document.createElement('div');
      row.className = 'sn-panelrow';
      row.setAttribute('data-sn-ui', '');
      row.innerHTML = `<button type="button" class="sn-panelbtn" data-sn-open title="我的笔记：本页和这门课的划线、批注、板块笔记，可搜索、导出">${ICON.note}<b>我的笔记</b><small>划线 · 批注 · 导出</small><em data-sn-count></em></button>`;
      row.querySelector('button').addEventListener('click', (event) => { event.stopPropagation(); openDrawer(); });
      ['click', 'keydown', 'mousedown', 'touchstart'].forEach((type) => row.addEventListener(type, (event) => event.stopPropagation()));
      const after = body.querySelector(':scope > .clp-fbrow') || body.querySelector(':scope > .clp-progress');
      if (after) after.insertAdjacentElement('afterend', row);
      else body.appendChild(row);
      for (let i = entries.length - 1; i >= 0; i -= 1) if (entries[i] !== fab && !entries[i].isConnected) entries.splice(i, 1);
      entries.push(row);
      paintEntry();
    };
    put();
    new MutationObserver(() => { if (!panel.querySelector('.sn-panelrow')) put(); }).observe(panel, { childList: true });
  }

  // 右下角那一摞：已知的几颗＋body 下面别的固定定位小按钮（以后新加的也算）
  const STACK = '.peg-toggle, .guide-toggle, .classroom-tools-toggle, .clp-pv-btn, .back-top, .back-to-top, .nt-top';
  const LABELED = '.peg-toggle, .guide-toggle, .classroom-tools-toggle, .clp-pv-btn';   // 带字的胶囊：手机上只剩图标时，“笔记”也收成圆钮
  const TRANSIENT = '.back-top, .back-to-top, .nt-top';   // 回到顶部：往下翻才出来
  const NOT_STACK = '.clp-panel, .clp-toast, .toast, .ix-toast, .sn-root, .clt-root, script, style, link, template';
  // 开着时不显示按钮的弹层：大屏（抢答、闯关、PK、猜词、猜谜、时间轴、投票大屏）、弹窗（投票、请假、境界、练习场……）、法宝画面、使用说明、模态对话框。
  //   学生版测试页“测试页”上方的小卡片（.clp-pv-pop）不算：这台浏览器没登录教师工作台时它一打开页面就弹出来、一直开着，
  //   老师正是在测试版里找笔记入口——按钮照常显示，只是摆的时候让开这张卡片
  const OVERLAYS = ['.clp-poll', '.clp-pzd', '.clp-act:not([data-act-view="result"])', '.clp-tl', '.clp-realm-modal', '.clp-egg', '.clp-dwarn', '.cl-leave', '.lp-modal', '.cl-ascend', '.cl-idle',
    '.tw-jc-screen', '.jl-load', '.wgx-pop', '.wgx-stage', '.act-stage', '.pv-stage', '.dm-gifts', '.pk-stage', '.mq-full', '.ix-stage', '.peg-modal', '.guide-modal', '.reader-modal',
    '.cl-st-bar', '.clp-fs-ui', 'dialog[open]'].join(', ');
  const phoneMq = window.matchMedia('(max-width: 700px), (orientation: landscape) and (max-height: 520px)');
  let fabGeo = null;
  let stackBox = null;      // 右下角那一摞最上面一颗的上边、整摞最右边（抽屉立在这一摞上方）
  const fabShown = () => Boolean(fab && fab.isConnected && fab.getClientRects().length && getComputedStyle(fab).visibility !== 'hidden');
  function addFab() {
    if (fab) return;
    fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'sn-fab';
    fab.setAttribute('data-sn-fab', '');
    fab.setAttribute('aria-label', '我的笔记');
    fab.setAttribute('aria-haspopup', 'dialog');
    fab.setAttribute('aria-expanded', 'false');
    fab.innerHTML = `<i aria-hidden="true">${ICON.note}</i><span>笔记</span><b data-sn-count aria-hidden="true"></b>`;
    ui().appendChild(fab);
    entries.push(fab);
    fab.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      pointer = { x: event.clientX, y: event.clientY };
      hideTip();
      if (Date.now() - closedAt < 350) skipHover = true;   // 抽屉刚关上，按钮在鼠标底下重新露出来：不算移上来，鼠标移开再回来才悬停打开（阶段 391）
      if (skipHover || (drawer && !drawer.hidden)) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => { if (!skipHover && (!drawer || drawer.hidden) && fab.matches(':hover') && fabShown()) openDrawer({ via: 'hover' }); }, HOVER.open);
    });
    fab.addEventListener('pointerleave', (event) => {
      clearTimeout(hoverTimer);
      if (event.pointerType === 'mouse') skipHover = false;
    });
    fab.addEventListener('click', () => {
      clearTimeout(hoverTimer);
      hideTip();
      if (drawer && !drawer.hidden) {
        if (openedBy === 'hover') { pin(); return; }   // 悬停已经打开了：这一下算“固定打开”
        closeDrawer();
        skipHover = true;   // 鼠标还停在按钮上：移开以前不再悬停打开
        return;
      }
      openDrawer({ via: 'click' });
    });
    // 什么时候重新摆、要不要藏：窗口大小、字号、右下角加了或去了按钮、弹层开关、面板展开收起
    window.addEventListener('resize', queueSync);
    if (phoneMq.addEventListener) phoneMq.addEventListener('change', queueSync);
    if (window.ClassReadable && window.ClassReadable.onChange) window.ClassReadable.onChange(queueSync);
    const watched = `${OVERLAYS}, ${STACK}`;
    let lateSync = 0;
    let lastBodyCls = (document.body.className || '').replace(/\b(nav-hidden|clp-scrolling)\b/g, '').trim();
    new MutationObserver((records) => {
      if (records.some((r) => {
        const t = r.target;
        if (!t || t.nodeType !== 1) return false;
        if (t === document.body) {
          if (r.type === 'attributes' && r.attributeName === 'class') {
            const cur = (document.body.className || '').replace(/\b(nav-hidden|clp-scrolling)\b/g, '').trim();
            if (cur === lastBodyCls) return false;
            lastBodyCls = cur;
            return true;
          }
          if (r.type === 'childList') {
            return Array.from(r.addedNodes).concat(Array.from(r.removedNodes)).some((n) => n.nodeType === 1 && n.matches && n.matches(watched));
          }
          return true;
        }
        if (t === document.documentElement) return false;
        if (t.closest('[data-sn-ui]')) return false;
        if (r.type === 'attributes') return t.matches(watched);
        if (t.matches('.dm-gifts')) return true;   // 法宝画面开始、放完（往这一层里加、去画面）：再看一次要不要藏（阶段 390）
        return Array.from(r.addedNodes).concat(Array.from(r.removedNodes)).some((n) => n.nodeType === 1 && n.matches && n.matches(watched));
      })) {
        queueSync();
        clearTimeout(lateSync);
        lateSync = setTimeout(queueSync, 450);   // 弹层、面板有进出动画：动画放完再看一次
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'class'] });
    const panel = $('.clp-panel');
    if (panel && 'ResizeObserver' in window) new ResizeObserver(queueSync).observe(panel);
    // 面板挪位置（live-student.js 的 dodge 改 style.bottom，窗口变了以后 0.2 秒才挪）：再看一次压没压到
    if (panel) new MutationObserver(queueSync).observe(panel, { attributes: true, attributeFilter: ['style', 'class'] });
    window.addEventListener('resize', () => { clearTimeout(lateSync); lateSync = setTimeout(queueSync, 450); });
    syncFab();
    [600, 2000, 6000].forEach((ms) => setTimeout(queueSync, ms));
    setTimeout(() => { tryTip(); if (!load(TIP_KEY, 0)) tipWatch = setInterval(tryTip, 1500); }, 1200);
  }
  // 摆到右下角：先试那一摞最上面一颗的上方（右边对齐、隔 10px，高度和要不要收成圆钮照着那一颗）；那里碰到别的固定元素
  //   （比如政经页右边的目录栏，在 1366×860 这类屏幕上一直排到 680 左右）就试每一颗的左边（从下往上，先收成圆钮、再带图标的胶囊）。
  //   第一轮还要求不压正文那一栏（电脑上右边留白够的时候），都不行再放宽；全都不行就照第一种摆。
  // 图谱页：按钮放在右下角“放大、缩小”那一摞上面（卡片左边）；手机上卡片升起来时，放到卡片上沿的上面
  function placeFabOnGraph(vw, vh) {
    const narrow = vw < 900;
    const panel = $('.kg-panel');
    const zoom = $('.kg-zoom');
    const sheet = narrow && panel && panel.classList.contains('is-open');
    const z = zoom ? zoom.getBoundingClientRect() : null;
    const h = narrow ? 40 : 42;
    const base = sheet ? vh - (vh - Math.min(panel.offsetHeight, vh * 0.8)) : z && z.height ? vh - z.top : 60;
    const right = sheet || !z || !z.width ? 10 : Math.max(8, vw - z.right);
    Object.entries({ r: `${Math.round(right)}px`, b: `${Math.round(base + 10)}px`, h: `${h}px`, i: `${h - 14}px`, w: `${h + 4}px`, rad: '999px', f: '15px', cf: '12px' })
      .forEach(([k, v]) => { if (fab.style.getPropertyValue(`--sn-fab-${k}`) !== v) fab.style.setProperty(`--sn-fab-${k}`, v); });
    fab.classList.toggle('is-compact', narrow);
    stackBox = null;
    const real = fab.getBoundingClientRect();
    fabGeo = { left: real.left, right: real.right, top: real.top, bottom: real.bottom };
  }
  function placeFab() {
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    if (GRAPH) { placeFabOnGraph(vw, vh); return; }
    const pool = new Set($$(`${STACK}, .rail, .section-rail`));
    Array.from(document.body.children).forEach((el) => pool.add(el));
    const stack = [];
    const blocks = [];
    pool.forEach((el) => {
      if (el.matches(NOT_STACK) || el.closest('[data-sn-ui]')) return;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' || cs.visibility === 'hidden') return;
      let r;
      if (cs.display === 'none') {
        // “回到顶部”往下翻了才出来（政经页是 display:none → block）：照它出来时的位置先留出来，按钮不会翻一下页就挪地方
        if (!el.matches(TRANSIENT)) return;
        const [rt, bt, w, h] = [cs.right, cs.bottom, cs.width, cs.height].map((v) => (/px$/.test(v) ? parseFloat(v) : NaN));
        if ([rt, bt, w, h].some((v) => !Number.isFinite(v))) return;
        r = { left: vw - rt - w, right: vw - rt, top: vh - bt - h, bottom: vh - bt, width: w, height: h };
      } else r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) return;
      if (r.width >= vw * 0.6 && r.height >= vh * 0.5) return;   // 铺满屏幕的层（弹幕层、大屏）不算
      blocks.push(r);
      if (r.width <= Math.min(240, vw * 0.45) && r.height <= 120 && r.right >= vw - 90 && r.left >= vw / 2 && r.top >= vh * 0.3) stack.push({ el, r });
    });
    stack.sort((a, b) => b.r.bottom - a.r.bottom);   // 从下往上
    const top = stack.reduce((m, s) => (!m || s.r.top < m.r.top ? s : m), null);
    const labeled = Boolean(top && top.el.matches(LABELED));
    const prefCompact = labeled ? top.r.width < top.r.height * 1.6 : phoneMq.matches;
    const h = Math.round(Math.min(52, Math.max(38, top ? top.r.height : 46)));
    const acs = top ? getComputedStyle(top.el) : null;
    const f = labeled && parseFloat(acs.fontSize) ? Math.min(19, Math.max(14, parseFloat(acs.fontSize))) : 16;
    const cw = prefCompact && labeled ? Math.round(Math.max(h, Math.min(top.r.width, 60))) : h;   // 收成圆钮时多宽（圆钮里写“笔记”）
    const pw = Math.round(h + 23 + 2.06 * f);   // 带字时多宽：左右留白、图标（高减 14）、间隔、两个字
    const slots = [];
    if (top) {
      slots.push({ compact: prefCompact, right: vw - top.r.right, bottom: vh - top.r.top + 10 });
      if (!prefCompact) slots.push({ compact: true, right: vw - top.r.right, bottom: vh - top.r.top + 10 });
      [true, false].forEach((compact) => stack.forEach((s) => slots.push({ compact, right: vw - s.r.left + 10, bottom: vh - s.r.bottom + (s.r.height - h) / 2 })));
    } else slots.push({ compact: phoneMq.matches, right: 18, bottom: 22 });
    let contentRight = 0;
    $$('.page > .inner, .page-section > .section-inner, .nt-wrap').forEach((box) => { const r = box.getBoundingClientRect(); if (r.width > 300 && r.height > 0) contentRight = Math.max(contentRight, r.right); });
    const rectOf = (s) => { const w = s.compact ? cw : pw; return { left: vw - s.right - w, right: vw - s.right, top: vh - s.bottom - h, bottom: vh - s.bottom }; };
    const fits = (q, strict) => q.left >= 6 && q.top >= 6 && (!strict || q.left >= contentRight)
      && !blocks.some((b) => q.left < b.right + 4 && q.right > b.left - 4 && q.top < b.bottom + 4 && q.bottom > b.top - 4);
    const pick = slots.find((s) => fits(rectOf(s), true)) || slots.find((s) => fits(rectOf(s), false)) || slots[0];
    const set = (k, v) => { if (fab.style.getPropertyValue(k) !== v) fab.style.setProperty(k, v); };
    set('--sn-fab-r', `${Math.round(pick.right)}px`);
    set('--sn-fab-b', `${Math.round(pick.bottom)}px`);
    set('--sn-fab-h', `${h}px`);
    set('--sn-fab-i', `${Math.max(22, h - 14)}px`);
    set('--sn-fab-w', `${cw}px`);
    set('--sn-fab-rad', pick.compact && prefCompact && labeled ? acs.borderRadius : '999px');
    set('--sn-fab-f', `${f}px`);
    set('--sn-fab-cf', `${Math.min(cw, h) >= 40 ? 13 : 12}px`);   // 圆钮里“笔记”两个字：13px，圆钮小于 40px 时 12px（不撑大圆钮）
    fab.classList.toggle('is-compact', pick.compact);
    fabGeo = rectOf(pick);
    stackBox = top ? { top: top.r.top, right: Math.max(...stack.map((s) => s.r.right)) } : null;
    const real = fab.getBoundingClientRect();
    if (real.width && real.height) fabGeo = { left: real.left, right: real.right, top: real.top, bottom: real.bottom };
  }
  // 弹层开着吗：已知的那些看得见（有大小、没藏起来；淡入时透明度还是 0 也算），或者 body 下面有别的铺满大半个屏幕、压在面板上面、能点的固定层
  // games＝true：只问“游戏、弹窗这类弹层出来了没有”——全屏看题、全屏答题自己的控件条（FS_UI）不算（那时按钮不显示，但选字小条、划线小卡片照常用）
  const FS_UI = '.cl-st-bar, .clp-fs-ui, .lp-modal, .clp-act[data-act-view="result"]';
  function overlayOpen(games) {
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const shown = (el) => {
      if (el.closest('[data-sn-ui]')) return false;
      if (el.matches('.dm-gifts') && !el.firstElementChild) return false;   // 法宝画面那一层：没在播放时是空的（投屏页一直铺着；学生页放过一次以后也留着），不算弹层（阶段 390）
      if (el.matches('dialog')) { try { if (!el.matches(':modal')) return false; } catch (error) { /* 老浏览器不认 :modal：开着的对话框都算 */ } }
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) return false;
      if (el.checkVisibility) return el.checkVisibility({ visibilityProperty: true });
      return getComputedStyle(el).visibility !== 'hidden';
    };
    if ($$(OVERLAYS).some((el) => !(games && el.matches(FS_UI)) && shown(el))) return true;
    return Array.from(document.body.children).some((el) => {
      if (el.matches(NOT_STACK) || (games && el.matches(FS_UI))) return false;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none' || !(Number(cs.zIndex) > 90)) return false;
      const r = el.getBoundingClientRect();
      return r.width >= vw * 0.6 && r.height >= vh * 0.5;
    });
  }
  // 学生面板（展开时手机上几乎占满屏幕）压到按钮没有。按排版的位置算（offset*，不算展开时的缩放动画，免得动画刚开始量成一小块）
  function panelOverlaps() {
    const panel = $('.clp-panel');
    if (!panel || !fabGeo || !panel.offsetWidth || !panel.offsetHeight || getComputedStyle(panel).visibility === 'hidden') return false;
    const p = panel.offsetParent ? panel.getBoundingClientRect()
      : { left: panel.offsetLeft, top: panel.offsetTop, right: panel.offsetLeft + panel.offsetWidth, bottom: panel.offsetTop + panel.offsetHeight };
    return p.left < fabGeo.right && p.right > fabGeo.left && p.top < fabGeo.bottom && p.bottom > fabGeo.top;
  }
  // 2026-12-11（阶段 391）老师：“老师开始机制图 · 闯关、PK 对决等大屏类游戏的时候，学生端的笔记功能自动缩回，不和此类游戏同时显示。”
  //   弹层（抢答、闯关、机制图闯关、PK 答题框、猜谜、猜词、投票、大屏……）一出来：抽屉、划线小卡片、选字小条都收起（正在写的批注照常自动保存）；
  //   按钮照旧藏起来，弹层关了再出来。弹层开着的时候也不打开抽屉（见 openDrawer）。
  function retract() {
    if (drawer && !drawer.hidden) closeDrawer();
    if (card && !card.hidden) closeCard();
    if (bar && !bar.hidden) hideBar();
  }
  let syncQueued = false;
  function queueSync() {
    if (syncQueued || !fab) return;
    syncQueued = true;
    requestAnimationFrame(syncFab);
  }
  function syncFab() {
    syncQueued = false;
    if (!fab) return;
    placeFab();
    const covered = overlayOpen();
    if (covered && overlayOpen(true)) retract();
    fab.classList.toggle('is-covered', covered);
    fab.classList.toggle('is-under-panel', !covered && panelOverlaps());
    if (tip) { if (fabShown()) placeTip(); else hideTip(); }
    if (drawer && !drawer.hidden && drawer.classList.contains('is-anchored')) anchorDrawer();
  }
  // 抽屉立在右下角那一摞（连同按钮）正上方，右边和那一摞对齐（电脑、平板；窗口太矮放不下时照旧整屏高）
  // 2026-12-11（阶段 391）老师：“笔记功能显示的时候，是铺满右侧上下一整条的，跟一开始最早的那个版本一样。”——不再立在按钮上方，一律是贴着右边、上下铺满的抽屉
  //   （悬停打开的不加暗幕；点开的在电脑上加暗幕，点暗幕、“×”、Esc 关）。下面“立在按钮上方”的摆法留着不用。
  const ANCHOR_DRAWER = false;
  function anchorDrawer() {
    if (!drawer) return false;
    let fit = false;
    if (ANCHOR_DRAWER && fab && !phoneMq.matches && fabShown()) {
      const r = fab.getBoundingClientRect();
      const vh = window.innerHeight;
      const top = Math.min(r.top, stackBox ? stackBox.top : r.top);
      const right = Math.max(r.right, stackBox ? stackBox.right : r.right);
      const bottom = Math.round(vh - top + 10);
      fit = vh - bottom - 12 >= 380;
      if (fit) {
        drawer.style.setProperty('--sn-dr-b', `${bottom}px`);
        drawer.style.setProperty('--sn-dr-r', `${Math.max(8, Math.round(document.documentElement.clientWidth - right))}px`);
      }
    }
    drawer.classList.toggle('is-anchored', fit);
    return fit;
  }

  // 悬停展开、离开收起
  const HOVER = { open: 150, close: 400, pad: 12 };
  let openedBy = '';        // 'hover' 悬停打开、还没动过；'pin' 固定打开；'' 关着
  let closedAt = 0;         // 抽屉上一次关上的时刻（阶段 391：抽屉盖着按钮，关上时按钮在鼠标底下重新露出来，那一下“移入”不算，见 addFab）
  let hoverAt = 0;          // 悬停打开的时刻（阶段 391：抽屉铺满右侧后盖住了按钮，刚打开就在按钮原来的位置点一下算“点了按钮”，见 drawerEl）
  let hoverTimer = 0;
  let leaveTimer = 0;
  let pointer = null;       // 鼠标最后在哪儿
  let skipHover = false;    // 刚点按钮关上：鼠标移开按钮以前不再悬停打开
  // “按钮＋抽屉”这一片：两者合起来的外框（按钮在那一摞左边时，中间隔着“使用说明”也算在里面），四周再宽 12px
  const inZone = () => {
    if (!pointer) return false;
    const boxes = [fab, drawer].filter((el) => el && !el.hidden && el.getClientRects().length).map((el) => el.getBoundingClientRect());
    if (!boxes.length) return false;
    const p = HOVER.pad;
    return pointer.x >= Math.min(...boxes.map((b) => b.left)) - p && pointer.x <= Math.max(...boxes.map((b) => b.right)) + p
      && pointer.y >= Math.min(...boxes.map((b) => b.top)) - p && pointer.y <= Math.max(...boxes.map((b) => b.bottom)) + p;
  };
  function onPointerMove(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    pointer = { x: event.clientX, y: event.clientY };
    if (openedBy !== 'hover') return;
    if (inZone()) { clearTimeout(leaveTimer); leaveTimer = 0; } else if (!leaveTimer) armLeave();
  }
  function onLeaveWindow() {
    pointer = null;
    if (openedBy === 'hover' && !leaveTimer) armLeave();
  }
  function armLeave() {
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => {
      leaveTimer = 0;
      if (openedBy !== 'hover' || inZone()) return;
      if (drawerUsed()) pin(); else closeDrawer();
    }, HOVER.close);
  }
  function watchHover(on) {
    document.removeEventListener('pointermove', onPointerMove, true);
    document.documentElement.removeEventListener('mouseleave', onLeaveWindow);
    clearTimeout(leaveTimer);
    leaveTimer = 0;
    if (!on) return;
    document.addEventListener('pointermove', onPointerMove, true);
    document.documentElement.addEventListener('mouseleave', onLeaveWindow);
  }
  // 用上了没有：输入框有焦点、正在写批注（pointerdown、focusin、input 时已经直接 pin 了，这里是兜底）
  function drawerUsed() {
    if (!drawer || drawer.hidden) return false;
    const a = document.activeElement;
    return Boolean(drawer.querySelector('textarea[data-sn-edit-area]') || (a && drawer.contains(a) && a.matches('input, textarea, select')));
  }
  function pin() {
    if (!drawer || drawer.hidden || openedBy !== 'hover') return;
    openedBy = 'pin';
    watchHover(false);
  }

  // 第一次的小提示
  const TIP_KEY = 'classlive-snotes-tip';
  let tip = null;
  let tipTimer = 0;
  let tipWatch = 0;
  function hideTip(seen) {
    if (tip) { tip.remove(); tip = null; }
    clearTimeout(tipTimer);
    if (seen && fab) {   // 打开过“我的笔记”：已经找到了，不用再提示
      if (!load(TIP_KEY, 0)) save(TIP_KEY, Date.now());
      clearInterval(tipWatch);
    }
  }
  function tryTip() {
    if (tip) return;
    if (load(TIP_KEY, 0)) { clearInterval(tipWatch); return; }
    if (document.visibilityState !== 'visible' || !fabShown()) return;
    if ((drawer && !drawer.hidden) || (bar && !bar.hidden) || (card && !card.hidden)) return;
    if (document.documentElement.classList.contains('clp-scrolling')) return;
    const panel = $('.clp-panel');
    if (phoneMq.matches && panel && !panel.classList.contains('is-folded')) return;   // 手机上学生面板展开着（占了大半个屏幕）：等收起再冒
    save(TIP_KEY, Date.now());
    clearInterval(tipWatch);
    tip = document.createElement('div');
    tip.className = 'sn-tip';
    tip.setAttribute('role', 'note');
    tip.textContent = '选中文字可以划线、写批注；这里看全部笔记';
    tip.addEventListener('click', () => hideTip());
    ui().appendChild(tip);
    placeTip();
    tipTimer = setTimeout(() => hideTip(), 6000);
  }
  function placeTip() {
    if (!tip || !fab) return;
    const r = fab.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    tip.style.maxWidth = `${Math.round(Math.max(140, Math.min(260, r.left - 22)))}px`;
    tip.style.right = `${Math.round(vw - r.left + 11)}px`;
    tip.style.bottom = `${Math.max(6, Math.round(window.innerHeight - r.bottom + (r.height - tip.offsetHeight) / 2))}px`;
  }

  // ---------- 知识图谱：标为重点、图上的“我的标记” ----------
  const wholeMark = (node) => liveNotes(pageBook).find((n) => n.page === 'graph' && n.kind === 'mark' && (n.data || {}).whole && (n.data || {}).node === node);
  function paintMine() {
    const doc = $('article.kg-doc', ROOT);
    if (!pageBook || !doc || !/^kgn-/.test(doc.id)) return;
    let row = $('.sn-mine', doc);
    if (!row) {
      row = document.createElement('div');
      row.className = 'sn-mine';
      row.setAttribute('data-sn-ui', '');
      const h2 = $(':scope > h2', doc);
      if (h2) h2.insertAdjacentElement('afterend', row); else doc.prepend(row);
      row.addEventListener('click', onMine);
    }
    const mine = wholeMark(graphAt(doc.id).node);
    const on = mine ? colorOf(mine.color).id : '';
    row.innerHTML = `<span>${on ? '我标的重点' : '标为重点'}</span>`
      + COLORS.map((c) => `<button type="button" class="sn-dot" data-sn-mine="${c.id}" aria-pressed="${c.id === on}" title="${c.id === on ? '再点一下取消' : `标为重点（${c.name}）`}" aria-label="标为重点（${c.name}）" style="--sn-c:${c.solid}"><i></i></button>`).join('')
      + (mine ? `<button type="button" class="sn-mine-note" data-sn-mine-note>${noWs(mine.body) ? '看批注' : '写批注'}</button>` : '');
  }
  async function onMine(event) {
    const b = event.target.closest('button');
    const doc = b && b.closest('article.kg-doc');
    if (!doc) return;
    event.stopPropagation();
    await pageBook.ready;
    const at = graphAt(doc.id);
    const mine = wholeMark(at.node);
    if (b.hasAttribute('data-sn-mine-note')) { if (mine) openCard(mine.id, b.getBoundingClientRect(), true); return; }
    const color = b.dataset.snMine;
    if (mine && colorOf(mine.color).id === color) { removeNote(pageBook, mine.id); return; }   // 再点一下同一个颜色：取消（能撤销）
    save(KEY.color, color);
    if (mine) { updateNote(pageBook, mine.id, { color }); return; }
    if (liveNotes(pageBook).length >= LIMIT.notes) { toast(`这门课的笔记已经有 ${LIMIT.notes} 条了：先删掉一些不要的再记。`); return; }
    const h2 = $(':scope > h2', doc);
    const src = { ...sourceOf(h2), q: '' };
    await upsert(pageBook, { id: newId(), unit, page: PAGE, kind: 'mark', color, quote: at.name, body: '', made: Date.now(), del: false,
      data: { whole: 1, node: at.node, ch: at.ch, aid: doc.id, seg: [], src, o: at.order * 1e6 - 1, room: currentRoom() } });
    introOnce();
  }
  function syncMarks() {
    const G = KG();
    if (!G || !pageBook) return;
    const map = {};
    liveNotes(pageBook).forEach((n) => {
      const d = n.data || {};
      if (n.page !== 'graph' || !d.node) return;
      if (d.whole) map[d.node] = { color: colorOf(n.color).solid, star: true };
      else if (!map[d.node]) map[d.node] = { color: '#23655f', star: false };
    });
    G.setMarks(map);
  }
  function onGraphCard() {   // 换了一张卡片
    version += 1;
    scopeOrder = null;
    if (card && !card.hidden) closeCard();
    hideBar();
    paintMine();
    collectHeads();
    place();
    queueSync();
  }

  // ---------- 课堂页、复习资料页的初始化（页面显示以后、空闲时） ----------
  async function initPage() {
    who = pageIdentity();
    const mode = PREVIEW ? 'preview' : who.mode;
    pageBook = getBook(course, mode === 'guest' ? '' : (mode === 'preview' ? 'PREVIEW' : who.sid), mode === 'guest' ? 'guest' : mode);
    addStyle();
    if (REF) await REF.ready;   // 阶段 396：等正文放好（打不开的也会有个了结，“我的笔记”照样能看）
    addEntry();
    await pageBook.ready;
    if (GRAPH && KG()) {
      document.addEventListener('kg:card', onGraphCard);
      listeners.add((book) => { if (book === pageBook) { paintMine(); syncMarks(); } });
      ROOT.addEventListener('scroll', () => relayout(true), { passive: true });
      KG().panel.addEventListener('transitionend', () => { relayout(true); queueSync(); });
      paintMine();
      syncMarks();
    }
    collectHeads();
    place();
    takeGoto();
    listeners.add((book, ids) => { if (book === pageBook && ids && ids.length) place(ids.filter((id) => { const n = pageBook.notes.get(id); return n && (onThisPage(n) || placed.has(id)); })); });
    if (pageBook.mode === 'sync') schedule(pageBook, 2500);
    // 选中文字
    document.addEventListener('selectionchange', checkSelection);
    document.addEventListener('pointerdown', (event) => {
      downAt = { x: event.clientX, y: event.clientY };
      if (!(event.target.closest && event.target.closest('[data-sn-ui]'))) pointerDown = true;
    }, true);
    const up = () => { pointerDown = false; checkSelection(); };
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    document.addEventListener('keyup', (event) => { if (event.shiftKey || /Arrow/.test(event.key)) checkSelection(); }, true);
    window.addEventListener('scroll', (event) => { if (bar && !bar.hidden && barSegs) placeBar(barSegs); if (event.target && event.target.matches && event.target.matches('.lp-body, .clp-act-body')) relayout(true); }, { passive: true, capture: true });
    // 点划线
    window.addEventListener('click', onClick, true);
    // 位置跟着页面走：大小、字号、展开收起、页面内容变化
    window.addEventListener('resize', () => relayout());
    if (window.ClassReadable && window.ClassReadable.onChange) window.ClassReadable.onChange(() => { version += 1; relayout(); });
    document.addEventListener('toggle', () => relayout(), true);
    if ('ResizeObserver' in window) new ResizeObserver(() => relayout()).observe(document.body);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => relayout());
    let mutTimer = 0;
    new MutationObserver((records) => {
      if (!records.some((r) => {
        const t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
        if (!t || t === document.body || t === document.documentElement) return false;
        return !t.closest('[data-sn-ui], .clp-panel, .clp-q-row, .clp-note, [aria-live]:not(.cl-feedback), .clp-watermark, .top-nav, .topbar, .section-rail, .rail, .progress, .back-top, .page-indicator, .rm-bar, .dm-bar, .dm-stage, .dm-demo');
      })) return;
      version += 1;   // 阶段 410：DOM 一变立即失效旧文本流缓存，展开解析后 0ms 即可选字画高光
      clearTimeout(mutTimer);
      mutTimer = setTimeout(() => { recheck(); if (heads.some((h) => !h.el.isConnected)) collectHeads(); }, 260);
    }).observe(ROOT, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'open', 'class'] });
    const refreshNow = () => { version += 1; recheck(); queueSync(); };
    document.addEventListener('classlive:snotes-refresh', refreshNow);
    document.addEventListener('classlive:practice-render', () => {
      if (card && !card.hidden) closeCard();
      hideBar();
      refreshNow();
    });
    // 比 load 早开始时（加密页自动解密不发 load，见文件末尾）：图片、字体晚到让版面变了，上面的监听不一定都碰得到（比如正文挪了位置、页面总高没变）——
    //   load 来了（如果来）、开始后 2 秒、6 秒各重摆一次“＋笔记”、批注记号和色块
    window.addEventListener('load', () => relayout(), { once: true });
    setTimeout(() => relayout(), 2000);
    setTimeout(() => relayout(), 6000);
    paintEntry();
  }

  // =====================================================================
  //                         首页“我的课堂”的入口卡片
  // =====================================================================
  function initHome() {
    const cards = window.ClassHubCards || (window.ClassHubCards = []);
    cards.push(({ hub, classes }) => {
      hubData = hub;
      const mine = Array.from(new Set((classes || []).filter((k) => COURSES[k.course]).map((k) => k.course)));
      if (!mine.length || !window.ClassHub) return '';
      view.courses = mine.map((c) => {
        const all = (classes || []).filter((k) => k.course === c);
        const audit = all.length && all.every((k) => k.audit);
        return { course: c, book: getBook(c, String(hub.sid || '').toUpperCase(), audit ? 'audit' : 'sync') };
      });
      return window.ClassHub.card({ tone: 'teal', icon: 'notes', label: mine.map((c) => COURSES[c].short).join(' · '), title: '我的笔记',
        text: '划线、批注和板块笔记，按课程、章节和知识点整理；可以搜索，导出 Word、Markdown 或 PDF。', attrs: 'data-sn-hub-open' });
    });
    document.addEventListener('click', (event) => {
      const t = event.target.closest && event.target.closest('[data-sn-hub-open]');
      if (!t) return;
      event.preventDefault();
      if (!view.courses.length) return;
      openDrawer();
      Promise.all(view.courses.map((c) => c.book.ready)).then(() => renderDrawer());
    });
    // 已经画好的“我的课堂”（这份脚本比卡片晚到时）重画一次
    const host = document.querySelector('[data-hub]');
    if (host && !host.hidden && window.ClassHub && window.ClassHub.refresh) window.ClassHub.refresh();
  }

  let readyDone;
  const ready = new Promise((resolve) => { readyDone = resolve; });
  window.ClassLiveSnotes = {
    open: (opts) => openDrawer(opts || {}),
    leave,
    ready,
    refresh: () => { version += 1; recheck(); },
    notePractice: (meta, rect) => openPracticeNoteCard(meta, rect),
    practiceCount: (prKey) => practiceNotesOf(prKey).length,
    list: (courseId) => { const b = Array.from(books.values()).find((x) => x.course === (courseId || course)); return b ? liveNotes(b) : []; },
    state: () => Array.from(books.values()).map((b) => ({ course: b.course, sid: b.sid, mode: b.mode, status: statusOf(b), notes: liveNotes(b).length, placed: placed.size })),
    // 只读的核对信息（测试、排查用）：本页每条划线找到了没有、怎么找到的（pos 按位置、moved 按原文、page 整页里找到、fuzzy 原文有改动、part 只找到一部分、lost 找不到）
    placement: () => Object.fromEntries(Array.from(placed.entries()).map(([id, p]) => [id, { how: p.how, text: p.ranges.map((r) => r.toString()).join(' … ') }])),
    highlights: HL_OK ? 'css' : 'overlay',
    stats: () => ({ place: stats.place.slice(), draw: stats.draw.slice(), placed: placed.size }),
  };

  if (HOME) { initHome(); readyDone(true); return; }
  // 什么时候开始（2026-12-10 修）：原来只等 window 的 load。老师在政经案例08 的学生测试版里发现面板里没有“我的笔记”、选中文字也不出小条——
  //   章节页是 StatiCrypt 加密的，自动解密打开时（地址里带解密值：学生测试版 ?preview=…&staticrypt_pwd=…、首页“我的课堂”点进来的 #staticrypt_pwd=…；
  //   或者勾过“30 天内记住”），外壳页在自己的 onload 里用 document.write 写出正文，Chrome 之后不再发 load，start 就永远不执行
  //   （手动输密码解密时 load 会再发一次，所以那条路是好的；本机测试版不加密，测不出来）。DOMContentLoaded 自动解密时照样会发（live-core.js 靠它启动）。
  //   现在三条路谁先到谁开始，只开始一次：load；DOMContentLoaded 之后再等 1.5 秒（让版面先排好）；脚本执行后 6 秒兜底。
  //   开始以后照旧空闲时再初始化；比 load 早开始时图片、字体还可能让版面再变，initPage 末尾补了几次重摆。
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    idle(() => { initPage().then(() => readyDone(true), (error) => { console.warn('[我的笔记] 没有启用：', error); readyDone(false); }); }, 2500);
  };
  if (document.readyState === 'complete') start();
  else {
    window.addEventListener('load', start, { once: true });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 1500), { once: true });
    else setTimeout(start, 1500);   // 已经过了 DOMContentLoaded（interactive）
    setTimeout(start, 6000);
  }
})();
