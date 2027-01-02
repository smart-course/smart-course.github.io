/* “我的课堂”（2026-12-09 阶段 377）。老师：“学生登录后再增加一个‘我的课堂’的页面，可以看到已开放的课程、知识图谱、理论知识点总结和云间灵田的入口，
 *   设计一下入口卡片的样式。”
 *   “班级启用码在同学第一次登录的时候输完口令后再输入班级启用码，假如这个同学有两门课的话，他用同一个口令登录就行了，然后登录后可以看到那两门课程，
 *   没有输入班级启用码的班级，就显示未启用，要输入后才能启用。”
 * 仍在首页 index.html（不新增不加密的页面）：登录以后（或这台设备已经登记过、打开首页时）由 live-join.js 调 ClassHub.open(数据)，换掉登录表单。
 * 数据来自后台 ck_login／ck_my_hub，不含任何章节钥匙和启用码；进课堂、看知识图谱和理论知识点总结都要点卡片，再经 ck_enter 取本章钥匙
 *   （开着的课堂记一次加入＝签到，同一天只记一次；开过课的历史课堂只给查看；还没开过课的不列）。
 * 名下每个班带 active：老班级（没有启用码）、输过启用码的、老师允许旁听或加进点名册的算已启用；未启用的班（新班级）只显示课程和班级名称，
 *   卡片上写“未启用”，输一次班级启用码（ck_activate，按班级）启用；启用以前这个班的课堂、知识图谱、总结、云间灵田都不显示，后台也不给进。
 * attach：老师后来把这位同学加进别的班，这台设备还没登记那个班——再调一次 ck_login（这台设备认得，不用口令）接上。
 * 卡片：图标方块（课程色）＋标题＋一句说明＋右箭头；手机一列、电脑两到三列；样式在 site.css 的“我的课堂”一节，和教师工作台“课堂网页”的卡片同一套画法。
 * 2026-12-10 阶段 385b（老师看过教师工作台“我的课堂”的新排法：“布局可以，学生页面也做相应的调整”）：课堂和往期课堂合成“课堂”一块排在前面
 *   （标题旁小签“开放中 N”“往期 N”，往期课堂是开放中的课堂下面一条可以展开的细分隔线）；“复习与拓展”收成一条浅底色的带子，入口是矮的横向小卡
 *   （ClassHub.card 画法不变，样子在 site.css 这一节最后“阶段 385b”一段，按 .hub-kit 里的卡片另画）。
 * 2026-12-11 阶段 387 旁听凭课堂码（老师：“为什么旁听的同学能看到所有的？以后旁听的同学也要输入课程码，只能看到该门课的。”——“课程码”就是课堂码，
 *   “该门课”就是那一堂课）：旁听的班（后台给 audit_code）不再自动列出课堂，画一张“旁听”卡片——输这堂课的课堂码（ck_audit_unlock），对上就进这堂课；
 *   输过码的课堂才出现在“课堂”里（结束以后在往期课堂，只能查看）。只旁听的班没有知识图谱、理论知识点总结、云间灵田、我的笔记这些入口。
 * 2026-12-17（阶段 396）：老师在工作台按班级选了学生能看到哪几章的（refs），“知识图谱”“理论知识点总结”卡片写明开放了哪几章，一章都没开放的变灰；
 *   没设置过的和以前一样。这份设置同时记在本机 classlive-refs，课堂页最后“复习资料”两个链接的说明照它写（不另问后台）。
 * 课程名、配色、各章编号和标题来自首页内嵌的 window.CLASS_HUB_COURSES（layout.ejs）。
 * 退出登录：ck_logout（后台忘掉这台设备）＋清掉本机的课堂身份和记住的章节钥匙＋退出这次匿名登录；公用电脑一定要退出。
 */
(function () {
  'use strict';
  const host = document.querySelector('[data-hub]');
  if (!host) return;
  // 学生登录以后，顶栏右边不显示“学生登录”“教师入口”（老师 2026-12-09：“学生登录后上面就不要再显示学生登录和教师入口了”）。
  // 页面根上的类名 hub-signed-in＝藏（电脑上 visibility，顶栏高度不变；手机上那一行不占位置，见 site.css）。layout.ejs 的 <head> 里一行小脚本按本机登录记号
  // 先加上（同时加 hub-nav-wait：4 秒内这里没运行就恢复显示）；这里一运行就接管：有记号先藏着，核对下来没登录（live-join.js 关掉“我的课堂”）再显示
  const ROOT = document.documentElement;
  // “第一次来，先看三件事”（2026-12-17 阶段 397，老师：这些话登录以后再显示）：点“知道了”收起，记在本机；以后从右上“怎么用”打开
  const GUIDE_KEY = 'classlive-hub-guide';
  let guideNow = null;
  const guideOpen = () => { if (guideNow === null) { try { guideNow = !localStorage.getItem(GUIDE_KEY); } catch (error) { guideNow = true; } } return guideNow; };
  function toggleGuide(on) {
    guideNow = Boolean(on);
    if (!guideNow) { try { localStorage.setItem(GUIDE_KEY, '1'); } catch (error) { /* 忽略 */ } }
    const box = document.querySelector('[data-hub-guide-box]');
    if (box) box.hidden = !guideNow;
    const button = document.querySelector('[data-hub-guide]');
    if (button) button.setAttribute('aria-expanded', String(guideNow));
  }
  const navSignedIn = (on) => { ROOT.classList.toggle('hub-signed-in', on); ROOT.classList.remove('hub-nav-wait'); };
  let marked = false;
  try { marked = Boolean(localStorage.getItem('classlive-hub-me') || localStorage.getItem('classlive-student')); } catch (error) { marked = false; }
  if (window.ClassIdle && window.ClassIdle.expired) marked = false;   // 公用电脑超时：马上要退出，直接按登录页的样子画（2026-12-17 阶段 397）
  navSignedIn(marked);
  const COURSES = window.CLASS_HUB_COURSES || {};
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICONS = {
    book: '<path d="M12 6.6C10.2 5.3 7.6 4.7 4 4.9v13.3c3.6-.2 6.2.4 8 1.8 1.8-1.4 4.4-2 8-1.8V4.9c-3.6-.2-6.2.4-8 1.7z"/><path d="M12 6.6V20"/>',
    bulb: '<path d="M9.2 17.5h5.6M10.2 20.5h3.6"/><path d="M12 3.5a5.8 5.8 0 0 0-3.4 10.5c.6.5 1 1.2 1 2v1.5h4.8V16c0-.8.4-1.5 1-2A5.8 5.8 0 0 0 12 3.5z"/>',
    bank: '<path d="M3.5 9 12 4l8.5 5"/><path d="M5 9.5h14"/><path d="M6.8 9.5v7.5M10.3 9.5v7.5M13.7 9.5v7.5M17.2 9.5v7.5"/><path d="M4.5 17.5h15M3.5 20.5h17"/>',
    scale: '<path d="M12 3.5v17M8 20.5h8M4.5 7h15"/><path d="M4.5 7 2 13a2.5 2.5 0 0 0 5 0z"/><path d="M19.5 7 17 13a2.5 2.5 0 0 0 5 0z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    graph: '<circle cx="12" cy="5.5" r="2.5"/><circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/><path d="M10.8 7.7 6.7 15.3M13.2 7.7l4.1 7.6M8 17.5h8"/>',
    notes: '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M14.5 3.5V7.5H18.5"/><path d="M9 11h6.5M9 14.5h6.5M9 18h4"/>',
    sprout: '<path d="M12 20.5v-7.6"/><path d="M12 12.9c-.4-3.6-2.9-5.8-6.9-5.9.1 3.9 2.6 6.2 6.9 5.9z"/><path d="M12 15.2c.4-3.9 3-6.3 7.3-6.4-.1 4.2-2.8 6.7-7.3 6.4z"/><path d="M7.5 20.5h9"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    door: '<path d="M14 4.5H6.5v15H14"/><path d="M10.5 12H20M17 8.5l3.5 3.5-3.5 3.5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    key: '<circle cx="8" cy="15" r="3.8"/><path d="m10.8 12.3 8.2-8.2M16.5 6.5l2.5 2.5M14.3 8.7l2 2"/>',
    shield: '<path d="M12 3.5 5 6v5.5c0 4.4 3 8 7 9.5 4-1.5 7-5.1 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    campus: '<path d="M3 20.5h18"/><path d="M5 20.5V9.5L12 4.5l7 5v11"/><path d="M9.2 20.5v-5.2h5.6v5.2"/><path d="M9 11.5h.01M15 11.5h.01M12 9.2h.01"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',   // 阶段 385b：“复习与拓展”小标题
  };
  const svg = (name, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ICONS.book}</svg>`;
  const TONES = { 'xjp-economy': 'rust', 'political-economy': 'teal', 'fin-default': 'gold', 'judicial-finance': 'slate', 'fin-markets': 'gold', 'fin-ethics': 'slate' };
  const courseOf = (slug) => COURSES[slug] || { title: slug, kind: '', tone: '', icon: '', units: {} };
  const toneOf = (slug) => courseOf(slug).tone || TONES[slug] || 'teal';
  const iconOf = (slug) => { const c = courseOf(slug); return c.icon || (c.kind === 'concept-html' ? 'bulb' : c.kind === 'session-html' ? 'calendar' : 'book'); };
  const withReview = (slug) => ['case-html', 'concept-html'].includes(courseOf(slug).kind);   // 有知识图谱和理论知识点总结的课（政经、习经）
  const isActive = (klass) => klass.active !== false;   // 后台还没有 active 一项时（旧数据）按已启用
  const auditOnly = (klass) => Boolean(klass.audit && klass.audit_code);   // 旁听的班（阶段 387）：每堂课输一次课堂码；后台还是旧版（没有 audit_code）时照旧
  const CN = '零一二三四五六七八九';
  const cnNumber = (n) => (n <= 10 ? (n === 10 ? '十' : CN[n]) : n < 20 ? `十${CN[n - 10]}` : `${CN[Math.floor(n / 10)]}十${n % 10 ? CN[n % 10] : ''}`);
  // 章节（案例、次课）的编号和标题；首页没带标题时按编号写（ch03 → 第三章，case05 → 案例 05，ls02 → 第 2 次课）
  function unitOf(course, chapter, caseNo) {
    const unit = (courseOf(course).units || {})[chapter];
    let cn = unit ? unit[0] : '';
    if (!cn) {
      const m = String(chapter || '').match(/^([a-z]+)(\d\d)$/);
      const n = m ? Number(m[2]) : 0;
      cn = !m ? String(chapter || '') : m[1] === 'ch' ? `第${cnNumber(n)}章` : m[1] === 'case' ? `案例 ${m[2]}` : m[1] === 'ls' ? `第 ${n} 次课`
        : m[1] === 'exam' ? '期中考查作业' : m[1] === 'qb' ? '出题／答题攻防战' : m[1] === 'mid' ? '期中' : String(chapter);
    }
    return { cn: cn + (caseNo ? ` · 案例 ${String(caseNo).padStart(2, '0')}` : ''), title: unit ? unit[1] || '' : '' };
  }
  const dayText = (value) => {
    const ms = Date.parse(value);
    if (Number.isNaN(ms)) return '';
    return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' }).format(new Date(ms));
  };

  let hub = null;
  let options = {};
  let busy = false;
  let attachTried = false;
  let refreshedAt = 0;
  const J = () => window.ClassJoin;
  const say = (text, good) => {
    const box = host.querySelector('[data-hub-status]');
    if (!box) return;
    box.textContent = text || '';
    box.classList.toggle('is-good', Boolean(good));
  };

  // ---------- 画 ----------
  const stateChip = (cls, text, dot) => `<em class="hub-state ${cls}">${dot ? '<i aria-hidden="true"></i>' : ''}${esc(text)}</em>`;
  // ---------- 待开放（2026-12-17 阶段 407） ----------
  // 老师：“发布本周课堂的时候，默认学生不可进入，学生能看到，但是不可进入。”已发布、老师还没打开“学生可进入”的课堂：卡片在，按钮是灰的；
  // 开着这一页时每 20 秒问一次，老师一开放就自己变亮。真正拦在后台（ck_entry_guard），这里只管显示；后台还没有这个函数时照旧。
  let lockedRooms = new Set();
  let lockTimer = 0;
  let lockWait = 0;
  let qbAutoTimer = 0;
  let qbAutoRoom = 0;
  let qbHubTimer = 0;
  const isQbChapter = (ch) => /^qb\d\d$/.test(String(ch || ''));
  const qbEnteredBefore = (rid) => { try { return Boolean(localStorage.getItem(`qb-auto-entered:${rid}`)); } catch (e) { return false; } };
  const markQbEntered = (rid) => { try { localStorage.setItem(`qb-auto-entered:${rid}`, String(Date.now())); } catch (e) { /* 忽略 */ } };
  function clearQbAutoBanner() {
    clearTimeout(qbAutoTimer);
    qbAutoTimer = 0;
    qbAutoRoom = 0;
    const bar = host.querySelector('[data-qb-hub-auto]');
    if (bar) bar.remove();
  }
  function maybeAutoEnterQBattle() {
    if (!hub || busy || host.hidden) return;
    if ((hub.linggen_pending && hub.linggen_pending.length) || (window.ClassLinggenTest && window.ClassLinggenTest.isOpen())) return;
    const classes = (hub.classes || []).filter((k) => isActive(k) && !auditOnly(k) && !k.audit && k.course === 'xjp-economy');
    const liveQb = classes.flatMap((k) => (k.open || []).filter((r) => isQbChapter(r.chapter) && !r.makeup && r.submissions_open !== false && !lockedRooms.has(String(r.classroom))))[0];
    if (!liveQb) return;
    const rid = Number(liveQb.classroom) || liveQb.classroom;
    if (qbEnteredBefore(rid) || String(qbAutoRoom) === String(rid)) return;
    qbAutoRoom = rid;
    let bar = host.querySelector('[data-qb-hub-auto]');
    if (!bar) {
      bar = document.createElement('div');
      bar.setAttribute('data-qb-hub-auto', String(rid));
      bar.style.cssText = 'margin:0 0 14px;padding:13px 16px;border-radius:14px;border:1.5px solid #e5bd69;background:linear-gradient(135deg,#173532,#234f49);color:#fff9ec;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;box-shadow:0 12px 28px rgba(17,45,42,.22);';
      bar.innerHTML = `<div style="font-size:15px;line-height:1.5;"><b style="color:#ffe49b;">⚔️ 老师已在全屏模式开启「出题／答题攻防战」</b><br><span style="font-size:13.5px;opacity:.9;">正在为你自动进入游戏……如未自动跳转，请点击右侧按钮。</span></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" data-qb-hub-go="${esc(rid)}" style="padding:8px 16px;border:0;border-radius:10px;background:linear-gradient(135deg,#f8d67e,#d7982c);color:#24190c;font-weight:800;font-size:14px;cursor:pointer;">▶ 立即进入</button>
          <button type="button" data-qb-hub-stay="${esc(rid)}" style="padding:8px 12px;border:1px solid rgba(255,255,255,.35);border-radius:10px;background:transparent;color:#fff;font-weight:700;font-size:13px;cursor:pointer;">暂不进入</button>
        </div>`;
      const roomsSec = host.querySelector('[data-hub-rooms]');
      if (roomsSec && roomsSec.parentNode) roomsSec.parentNode.insertBefore(bar, roomsSec);
      else host.prepend(bar);
    }
    clearTimeout(qbAutoTimer);
    qbAutoTimer = setTimeout(() => {
      if (!hub || busy || host.hidden || String(qbAutoRoom) !== String(rid)) return;
      markQbEntered(rid);
      enterRoom(rid);
    }, 1200);
  }
  async function pollQBattleHub() {
    clearTimeout(qbHubTimer);
    if (!hub || host.hidden) return;
    const hasXjp = (hub.classes || []).some((k) => isActive(k) && !auditOnly(k) && !k.audit && k.course === 'xjp-economy');
    if (!hasXjp) return;
    if (!busy && !document.hidden) {
      try {
        let res = await J().backend.rpc('ck_my_hub', { p_sid: hub.sid || null });
        if (Array.isArray(res)) res = res[0];
        if (res && res.status === 'ok') {
          const prevIds = (hub.classes || []).flatMap((k) => (k.open || []).map((r) => `${r.classroom}:${r.submissions_open ? 1 : 0}`)).join(',');
          const nextIds = (res.classes || []).flatMap((k) => (k.open || []).map((r) => `${r.classroom}:${r.submissions_open ? 1 : 0}`)).join(',');
          if (nextIds !== prevIds) {
            open(res, { ...options, notice: '', focusClass: null, focusAudit: null, done: '' });
            return;
          }
          const ids = (res.classes || []).flatMap((k) => (k.open || []).filter((r) => !r.makeup).map((r) => Number(r.classroom))).filter((x) => x > 0);
          if (ids.length) {
            let lr = await J().backend.rpc('ck_rooms_locked', { p_ids: ids });
            if (Array.isArray(lr)) lr = lr[0];
            const nextLocked = new Set(((lr && lr.locked) || []).map(String));
            const changed = nextLocked.size !== lockedRooms.size || [...nextLocked].some((id) => !lockedRooms.has(id));
            if (changed) {
              lockedRooms = nextLocked;
              open(res, { ...options, notice: '', focusClass: null, focusAudit: null, done: '' });
              return;
            }
          }
          maybeAutoEnterQBattle();
        }
      } catch (e) { /* 静默等待下轮 */ }
    }
    qbHubTimer = setTimeout(pollQBattleHub, document.hidden ? 60000 : 6000);
  }
  async function loadLocked() {
    clearTimeout(lockTimer);
    if (!hub) return;
    if (host.hidden) {   // 刚画好、还没露出来（加载动画没收）：过一会儿再问；退出登录以后一直藏着，就不再问
      lockWait += 1;
      if (lockWait < 40) lockTimer = setTimeout(loadLocked, 400);
      return;
    }
    lockWait = 0;
    const ids = (hub.classes || []).flatMap((klass) => (klass.open || []).filter((room) => !room.makeup).map((room) => Number(room.classroom))).filter((x) => x > 0);
    if (!ids.length) { qbHubTimer = setTimeout(pollQBattleHub, 6000); return; }
    try {
      let res = await J().backend.rpc('ck_rooms_locked', { p_ids: ids });
      if (Array.isArray(res)) res = res[0];
      const next = new Set(((res && res.locked) || []).map(String));
      const opened = [...lockedRooms].some((id) => !next.has(id) && ids.includes(Number(id)));
      const changed = next.size !== lockedRooms.size || [...next].some((id) => !lockedRooms.has(id));
      if (changed && !busy && hub) {
        lockedRooms = next;
        open(hub, { ...options, notice: '', focusClass: null, focusAudit: null, done: opened ? '老师开放了课堂，现在可以进入了。' : '' });
        return;
      }
      lockedRooms = next;
      maybeAutoEnterQBattle();
    } catch (problem) { console.warn('[我的课堂] 没有读到哪些课堂还没开放：', problem); return; }
    const hasLockedQb = (hub.classes || []).some((k) => (k.open || []).some((r) => isQbChapter(r.chapter) && lockedRooms.has(String(r.classroom))));
    if (lockedRooms.size) lockTimer = setTimeout(loadLocked, document.hidden ? 60000 : (hasLockedQb ? 5000 : 20000));
    qbHubTimer = setTimeout(pollQBattleHub, document.hidden ? 60000 : 6000);
  }
  function roomCard(room, klass) {
    const unit = unitOf(klass.course, room.chapter, room.case_no);
    const qb = isQbChapter(room.chapter);
    if (!room.makeup && lockedRooms.has(String(room.classroom))) {
      return `<button type="button" class="hub-card is-room is-locked" data-tone="${toneOf(klass.course)}" data-hub-locked="${esc(room.classroom)}" aria-disabled="true">
        <span class="hub-ico" aria-hidden="true">${svg(iconOf(klass.course), 26)}</span>
        <span class="hub-body"><small>${esc(courseOf(klass.course).title)} · ${esc(klass.class_name)}${stateChip('is-wait', qb ? '等老师开始全屏游戏' : '还没开放')}</small>
          <strong>${esc(unit.cn)}${unit.title ? `<span class="hub-sep"> · </span>${esc(unit.title)}` : ''}</strong>
          <span>课堂：${esc(room.name)}<br>${qb ? '老师在全屏模式点击「开始游戏」后，页面会自动带你进入。' : '老师开放以后，这里会自动变亮，不用刷新。'}</span></span>
        <span class="hub-cta">${qb ? '等老师开始' : '等老师开放'}</span></button>`;
    }
    const chips = [room.makeup ? stateChip('is-makeup', '请假补做') : stateChip('is-live', qb && room.submissions_open ? '全屏游戏进行中' : (room.submissions_open ? '开放中' : '已结束提交'), room.submissions_open)]
      .concat(klass.audit ? [stateChip('is-audit', '旁听')] : [], room.today ? [stateChip('is-done', '今天已进入')] : []);
    const note = room.makeup ? (courseOf(klass.course).plain ? '这次课你请过假：可以补交这次课的题目。' : '这次课你请过假：可以补交这次课的题目，照常计修为。')
      : !room.submissions_open ? '老师已结束提交：可以进去查看、写备注。'
        : qb ? '老师已开启本场攻防战：若未自动进入，请直接点击本卡片进入！'
          : room.deadline ? `递交截止：${esc(dayText(room.deadline))}` : '';
    return `<button type="button" class="hub-card is-room" data-tone="${toneOf(klass.course)}" data-hub-enter="${esc(room.classroom)}">
      <span class="hub-ico" aria-hidden="true">${svg(iconOf(klass.course), 26)}</span>
      <span class="hub-body"><small>${esc(courseOf(klass.course).title)} · ${esc(klass.class_name)}${chips.join('')}</small>
        <strong>${esc(unit.cn)}${unit.title ? `<span class="hub-sep"> · </span>${esc(unit.title)}` : ''}</strong>
        <span>课堂：${esc(room.name)}${note ? `<br>${note}` : ''}</span></span>
      <span class="hub-cta">${room.makeup ? '去补做' : qb ? '⚔️ 进入攻防战' : '进入课程'}<b aria-hidden="true">→</b></span></button>`;
  }
  // 未启用的班：课程、班级名称，“待输班级码”，输班级码
  function waitCard(klass) {
    const focus = options.focusClass != null && String(options.focusClass) === String(klass.class_id);
    return `<form class="hub-card is-wait${focus ? ' is-focus' : ''}" data-tone="${toneOf(klass.course)}" data-hub-activate="${esc(klass.class_id)}" novalidate>
      <span class="hub-ico is-soft" aria-hidden="true">${svg('lock')}</span>
      <span class="hub-body"><small>${esc(courseOf(klass.course).title)}${stateChip('is-wait', '待输班级码')}</small>
        <strong>${esc(klass.class_name)}</strong>
        <span>输入老师发的 6 位班级码（或直接打开老师转发的班级链接），只输一次；加入后即可进入本班课堂。</span>
        <span class="hub-code-row"><input name="code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="6 位班级码"
          aria-label="${esc(klass.class_name)}的班级码"><button type="submit">加入班级</button></span>
        <span class="hub-code-msg" data-hub-code-msg role="status"></span></span></form>`;
  }
  // 旁听的班（阶段 387）：课程、班级名称，“旁听”，输这堂课的课堂码
  function auditCard(klass) {
    const focus = options.focusAudit != null && String(options.focusAudit) === String(klass.class_id);
    return `<form class="hub-card is-wait is-audit${focus ? ' is-focus' : ''}" data-tone="${toneOf(klass.course)}" data-hub-audit="${esc(klass.class_id)}" novalidate>
      <span class="hub-ico is-soft" aria-hidden="true">${svg('key')}</span>
      <span class="hub-body"><small>${esc(courseOf(klass.course).title)}${stateChip('is-audit', '旁听')}</small>
        <strong>${esc(klass.class_name)}</strong>
        <span>旁听的同学每堂课要输一次这堂课的课堂码（老师在课上公布），只能看这一堂课；进过的课堂会列在下面“课堂”里。</span>
        <span class="hub-code-row"><input name="code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="8 位课堂码"
          aria-label="${esc(klass.class_name)}这堂课的课堂码"><button type="submit">进入这堂课</button></span>
        <span class="hub-code-msg" data-hub-code-msg role="status"></span></span></form>`;
  }
  function linkCard({ tone, icon, label, title, text, attrs, href, off }) {
    const inner = `<span class="hub-ico is-soft" aria-hidden="true">${svg(icon)}</span>
      <span class="hub-body"><small>${esc(label)}</small><strong>${esc(title)}</strong><span class="hub-desc" title="${String(text == null ? '' : text).replace(/<[^>]*>/g, '').replace(/"/g, '&quot;')}">${text}</span></span>
      <span class="hub-arrow" aria-hidden="true">${off ? '' : '→'}</span>`;
    if (off) return `<div class="hub-card is-off" data-tone="${tone}" aria-disabled="true">${inner}</div>`;
    if (href) return `<a class="hub-card" data-tone="${tone}" href="${esc(href)}" target="_blank" rel="noopener">${inner}</a>`;
    return `<button type="button" class="hub-card" data-tone="${tone}" ${attrs}>${inner}</button>`;
  }
  function render() {
    const all = hub.classes || [];
    const classes = all.filter(isActive);
    const waiting = all.filter((klass) => !isActive(klass));
    const auditing = classes.filter(auditOnly);                   // 旁听的班：每堂课输一次课堂码
    const kit = classes.filter((klass) => !auditOnly(klass));     // “复习与拓展”只看本班的班（只旁听的课程没有这些入口）
    const rooms = classes.flatMap((klass) => (klass.open || []).map((room) => roomCard(room, klass)));
    const past = classes.flatMap((klass) => (klass.past || []).map((room) => ({ ...room, klass })))
      .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    // 请假：这台设备在那个班正式进过课堂的（凭那条记录核对是本人）；旁听、两门研究生课不请假
    const leaveIds = classes.filter((klass) => klass.mine && !klass.audit && withReview(klass.course))
      .map((klass) => ({ course: klass.course, classroom: klass.mine, name: hub.name, sid: hub.sid, class_name: klass.class_name }));
    // 复习与拓展：每门课一组（同一门课有几个已启用的班时用最近有课堂的那个班）；未启用的班不显示
    const seen = new Set();
    const review = [];
    kit.forEach((klass) => {
      if (seen.has(klass.course)) return;
      seen.add(klass.course);
      const course = courseOf(klass.course);
      const tone = toneOf(klass.course);
      const from = kit.find((k) => k.course === klass.course && k.ref) || {};
      const ref = from.ref;
      const refs = from.refs || {};
      const part = (kind) => (Array.isArray(refs[kind]) ? refs[kind] : null);   // 老师选过的章；空＝全部
      const shut = (kind) => Boolean(ref && part(kind) && !part(kind).length);
      const say = (kind, text) => (!ref ? '老师开过课以后才能打开。' : shut(kind) ? '老师还没有开放。' : part(kind) ? `已开放${window.ClassLive.chapterRange(part(kind))}。${text}` : '');
      if (withReview(klass.course)) {
        const concept = course.kind === 'concept-html';
        review.push(linkCard({ tone, icon: 'graph', label: course.title, title: '知识图谱',
          text: say('graph', '按章看结构，点开看教材原文和易错提醒。') || `全书${concept ? '概念' : '知识点'}连成一张图：按章看结构，点开看教材原文和易错提醒。`,
          attrs: ref ? `data-hub-key="graph" data-hub-room="${esc(ref.classroom)}"` : '', off: !ref || shut('graph') }));
        review.push(linkCard({ tone, icon: 'notes', label: course.title, title: '理论知识点总结',
          text: say('notes', '可以导出 PDF。') || `教材原文、要点、${concept ? '易错提醒' : '记忆口诀和易错判断'}，复习考试用，可以导出 PDF。`,
          attrs: ref ? `data-hub-key="notes" data-hub-room="${esc(ref.classroom)}"` : '', off: !ref || shut('notes') }));
      }
      // 云间灵田：老师开放了这门课才显示；要凭这台设备正式进过的课堂换凭证（旁听进不去）
      const lt = kit.find((k) => k.course === klass.course && k.lingtian && k.mine) || kit.find((k) => k.course === klass.course && k.lingtian);
      if (lt) {
        review.push(linkCard({ tone: 'gold', icon: 'sprout', label: course.title, title: '云间灵田',
          text: lt.mine ? '种灵植、炼丹、到坊市交易，也能静修；拜入宗门以后才能开辟自己的灵田。'
            : '先进入一次本课程开放的课堂，才能进入云间灵田（要凭这次登录核对身份）。',
          href: lt.mine ? `/lingtian/index.html?room=${encodeURIComponent(lt.mine)}` : '', off: !lt.mine }));
      }
    });
    // 别的模块加在“复习与拓展”里的卡片（如阶段 378“我的笔记”）：往 window.ClassHubCards 里放函数 ({ hub, classes }) => 卡片 HTML（用 ClassHub.card 画，画法同上）
    (window.ClassHubCards || []).forEach((make) => {
      try { const html = make({ hub, classes: kit }); if (html) review.push(html); } catch (error) { console.warn('[我的课堂] 附加卡片没有画出来：', error); }
    });
    // 2026-12-24 阶段 433 + 2026-12-26 阶段 437：华东政法大学双校区三维数字校园（由教师工作台一键控制是否在学生课程页显示、以及校园内是否包含魁地奇游戏）
    if (kit.length && hub.campus_visible !== false) {
      const withQuid = Boolean(hub.campus_quidditch);
      review.push(linkCard({
        tone: 'rust',
        icon: 'campus',
        label: withQuid ? '三维数字校园 · 含魁地奇' : '三维数字校园',
        title: '华政双校区漫游',
        text: withQuid
          ? '松江与长宁双校区三维实景漫游，含松江校区魁地奇飞行赛与联机对战（首次打开自动缓存）。'
          : '松江与长宁双校区三维实景漫游、建筑导览、校史年表与手绘地图（首次打开自动缓存）。',
        href: `/campus/${hub.sid ? `?sid=${encodeURIComponent(hub.sid)}` : ''}`
      }));
    }
    // 阶段 385b：“课堂”标题旁的小签——开放中（这里能进的，含请假补做）几个、往期几个；没有的不写
    const notOpenYet = classes.reduce((n, klass) => n + (klass.open || []).filter((room) => !room.makeup && lockedRooms.has(String(room.classroom))).length, 0);   // 待开放的另算（阶段 407）
    const counts = [rooms.length > notOpenYet ? `<span class="hub-count is-live"><i aria-hidden="true"></i>开放中<b>${rooms.length - notOpenYet}</b></span>` : '', notOpenYet ? `<span class="hub-count">待开放<b>${notOpenYet}</b></span>` : '',
      past.length ? `<span class="hub-count is-past"><i aria-hidden="true"></i>往期<b>${past.length}</b></span>` : ''].join('');
    const direct = options.directCode && !options.notice
      ? `<div class="hub-direct"><span class="hub-direct-ico" aria-hidden="true">${svg('link', 20)}</span><div><b>你是从老师发的加入链接进来的</b><span>课堂码 ${esc(options.directCode)}</span></div>
          <button type="button" class="hub-btn is-solid" data-hub-direct>进入这个课堂 →</button></div>` : '';
    const chip = (klass) => `<span class="hub-chip${isActive(klass) ? '' : ' is-off'}" data-tone="${toneOf(klass.course)}">${svg(isActive(klass) ? iconOf(klass.course) : 'lock', 15)}${esc(courseOf(klass.course).title)} · ${esc(klass.class_name)}${klass.audit ? '（旁听）' : ''}${isActive(klass) ? '' : '（待输班级码）'}</span>`;
    host.innerHTML = `
      <header class="hub-head">
        <div class="hub-me">
          <span class="hub-seal" aria-hidden="true">${esc(String(hub.name || '').slice(0, 1))}</span>
          <div class="hub-me-text">
            <h1>我的课堂</h1>
            <p class="hub-id"><b>${esc(hub.name)}</b><span>学号 ${esc(hub.sid)}</span>${all.map(chip).join('')}</p>
          </div>
        </div>
        <div class="hub-tools">
          ${leaveIds.length && window.ClassLeave ? `<button type="button" class="hub-btn" data-hub-leave title="选择请假日期、写明原因，老师在加入名单里能看到">${svg('calendar', 18)}请假</button>` : ''}
          <button type="button" class="hub-btn is-quiet" data-hub-guide aria-expanded="${guideOpen()}">怎么用</button>
          <button type="button" class="hub-btn is-quiet" data-hub-logout title="后台忘掉这台设备，以后在这台设备上要重新输密码">${svg('door', 18)}退出登录</button>
        </div>
      </header>
      <section class="hub-guide" data-hub-guide-box${guideOpen() ? '' : ' hidden'}>
        <h2>第一次来，先看三件事</h2>
        <ul>
          <li><b>进课堂</b>${kit.length ? `点开老师开放的课堂就能作答${review.length ? `；知识图谱、理论知识点总结${review.some((c) => c.includes('云间灵田')) ? '、云间灵田' : ''}的入口在下面“复习与拓展”` : ''}。` : '旁听的同学每堂课要输一次这堂课的课堂码（老师在课上公布），只能看这一堂课。'}</li>
          ${kit.length || waiting.length ? '<li><b>加入班级</b>新学期班级显示“待输班级码”时，输一次老师发的 6 位班级码（或直接打开老师转发的班级链接）。</li>' : ''}
          <li><b>${kit.length ? '递交' : '答题'}</b>${kit.length ? '每道题选好或写好后，点题目下方的“递交”交给老师；每题只能递交一次，递交后不能修改。' : '旁听的答案只存在你自己的设备上，不交给老师、不计入统计。'}“我的备注”只存在你自己的设备上。</li>
        </ul>
        <button type="button" class="hub-btn is-solid" data-hub-guide-ok>知道了</button> <button type="button" class="hub-btn is-quiet" data-hub-terms>数据使用说明</button>
      </section>
      <p class="hub-public">${svg('shield', 18)}<span>${window.ClassIdle && !window.ClassIdle.keep
        ? `这台设备没有选“保持登录”：${window.ClassIdle.idleMinutes}分钟没有操作会自动退出；用完也请点“退出登录”。退出时会清掉这台电脑上你写的“我的备注”，要留请先在章节页左下角面板里导出。`
        : '公用电脑用完一定要点“退出登录”：不退出的话，别人在这台电脑上打开首页，看到的就是你的“我的课堂”。'}</span></p>
      ${options.notice ? `<p class="hub-notice" role="alert">${esc(options.notice)}</p>` : ''}
      ${options.done ? `<p class="hub-notice is-good" role="status">${esc(options.done)}</p>` : ''}
      ${direct}
      ${waiting.length ? `<section class="hub-sec"><h2 class="hub-h">待加入的班级<small>每个新班输一次老师发的 6 位班级码；加入后即可进入本班课堂</small></h2>
        <div class="hub-grid">${waiting.map(waitCard).join('')}</div></section>` : ''}
      ${auditing.length ? `<section class="hub-sec" data-hub-auditing><h2 class="hub-h">旁听的班级<small>每堂课输一次老师在课上公布的课堂码，只能看这一堂课</small></h2>
        <div class="hub-grid">${auditing.map(auditCard).join('')}</div></section>` : ''}
      <section class="hub-sec hub-rooms" data-hub-rooms>
        <div class="hub-h-row"><h2 class="hub-h">课堂</h2>${counts ? `<span class="hub-counts">${counts}</span>` : ''}</div>
        <p class="hub-h-note">进入开着的课堂就算这次课登录（签到），同一天只记一次</p>
        ${rooms.length ? `<div class="hub-grid is-rooms">${rooms.join('')}</div>`
          : `<p class="hub-empty">${svg('clock', 22)}<span>${classes.length && !kit.length ? '旁听的同学：在上面输入这堂课的课堂码，进过的课堂会出现在这里。'
            : classes.length ? '现在没有开放的课堂。老师上课时打开课堂以后，这里会出现“进入课程”的卡片；也可以先看下面的往期课堂和复习资料。'
            : '先在上面输入 6 位班级码加入班级。加入以后，老师开放的课堂会出现在这里。'}</span></p>`}
        ${past.length ? `<details class="hub-past"><summary>${svg('clock', 16)}<span>往期课堂</span><small>· ${past.length} 个 · 只能查看，不能递交</small><b class="hub-past-line" aria-hidden="true"></b><em class="hub-past-toggle" aria-hidden="true"></em></summary><ul>
        ${past.map((room) => { const unit = unitOf(room.klass.course, room.chapter, room.case_no); return `<li><button type="button" class="hub-past-row" data-tone="${toneOf(room.klass.course)}" data-hub-enter="${esc(room.classroom)}">
          <i class="hub-dot" aria-hidden="true"></i><span><b>${esc(unit.cn)}${unit.title ? ` · ${esc(unit.title)}` : ''}</b><small>${esc(courseOf(room.klass.course).title)} · ${esc(room.name)}${room.at ? ` · ${esc(dayText(room.at))}` : ''}</small></span><em>查看 →</em></button></li>`; }).join('')}
      </ul></details>` : ''}
      </section>
      ${review.length ? `<section class="hub-sec hub-kit" data-hub-kit><h2 class="hub-kit-h">${svg('grid', 15)}复习与拓展</h2><div class="hub-grid hub-kit-grid">${review.join('')}</div></section>` : ''}
      <p class="hub-status" data-hub-status role="status"></p>`;
    host.hidden = false;
    hub.leaveIds = leaveIds;
    if (options.focusClass != null || options.focusAudit != null) {
      const card = host.querySelector('.hub-card.is-focus');
      if (card) setTimeout(() => { card.scrollIntoView({ block: 'center', behavior: 'auto' }); const input = card.querySelector('input'); if (input) input.focus({ preventScroll: true }); }, 60);
    }
  }

  // ---------- 动作 ----------
  async function enterRoom(id) {
    if (busy) return;
    busy = true;
    say('');
    const join = J();
    join.loader.open('enter');
    let res = null;
    try {
      await join.backend.ensureAnonymous();
      join.loader.done('net');
      join.loader.now('check');
      res = await join.backend.rpc('ck_enter', { p_classroom: Number(id) || id, p_purpose: null, p_sid: hub.sid || null });
      if (Array.isArray(res)) res = res[0];
    } catch (problem) {
      console.error(problem);
      res = /还没有开放这个课堂/.test(String((problem && problem.message) || problem)) ? { status: 'locked' } : null;
    }
    const status = res && res.status;
    if (status === 'ok' || status === 'view') {
      const matchedKlass = ((hub && hub.classes) || []).find((k) =>
        [].concat(k.open || [], k.past || []).some((r) => String(r.classroom) === String(id))
      );
      const classCreatedAt = res.class_created_at || (matchedKlass && matchedKlass.created_at) || null;
      if (classCreatedAt && !res.class_created_at) res.class_created_at = classCreatedAt;
      const who = { name: hub.name, sid: hub.sid, className: res.class_name || '', groupName: res.group_name || '', code: '', classCreatedAt };
      join.loader.done('check', res.unlocked ? '课堂码对上了：你在这个班是旁听' : res.audit ? '你在这个班是旁听' : res.makeup ? '这次课你请过假' : '');
      join.loader.done('record', status === 'view' ? '历史课堂只查看，不记录登录' : res.makeup ? '请假补做：记下这次进入，可以补交这次课的题目' : '记下这次课的登录（签到）', status === 'view');
      join.loader.now('open');
      join.loader.success(res, who, status === 'view');
      setTimeout(() => (status === 'view' ? join.enterView(res) : join.enter(who, res)), 700);
      return;
    }
    join.loader.close();
    busy = false;
    if (status === 'login') { join.showForm({ notice: '这台设备的登录已经失效（退出过，或者老师重置了密码）：请重新登录。' }); return; }
    if (status === 'need_activation') { open(hub, { ...options, notice: '', focusClass: res.class_id }); say('这个班还没有启用：请先输入班级启用码。'); return; }
    if (status === 'audit_code') { await refresh(true); if (hub) { open(hub, { ...options, notice: '', focusClass: null, focusAudit: res.class_id }); say('旁听的同学要先输入这堂课的课堂码。'); } return; }
    say({ not_member: '你已经不在这个班的点名册上，进不去这个课堂。有疑问请找老师。', not_open: '这个课堂还没开过课，暂时不能进入。', locked: '老师还没有开放这个课堂。开放以后卡片会变亮，到时再点。',
      closed: '这门课暂停开放，学生暂时不能进入。恢复开放时老师会通知大家。', gone: '这个课堂已经不在了，请刷新页面。' }[status] || '没能进入课堂，请检查网络后再试一次。');
    refresh();
  }
  async function openKeyPage(room, purpose) {
    if (busy) return;
    busy = true;
    say('正在打开……', true);
    const join = J();
    let res = null;
    try {
      await join.backend.ensureAnonymous();
      res = await join.backend.rpc('ck_enter', { p_classroom: Number(room) || room, p_purpose: purpose, p_sid: hub.sid || null });
      if (Array.isArray(res)) res = res[0];
    } catch (problem) {
      console.error(problem);
    }
    if (res && res.status === 'key') {
      location.href = `/${res.course}/cases/${res.chapter}-${purpose}.html?room=${encodeURIComponent(res.classroom)}` + (res.pwd_hash ? `#staticrypt_pwd=${res.pwd_hash}&remember_me` : '');
      return;
    }
    busy = false;
    if (res && res.status === 'login') { join.showForm({ notice: '这台设备的登录已经失效：请重新登录。' }); return; }
    say(res && res.status === 'closed' ? '这门课暂停开放，暂时打不开。' : res && res.status === 'not_open' ? '老师开过课以后才能打开。'
      : res && res.status === 'need_activation' ? '这个班还没有启用：请先输入班级启用码。' : '没能打开，请检查网络后再试一次。');
  }
  async function activate(formEl) {
    const join = J();
    const input = formEl.querySelector('input[name="code"]');
    const msg = formEl.querySelector('[data-hub-code-msg]');
    const code = String(input.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{6}$/.test(code)) { msg.textContent = '班级码是 6 位字母和数字，请核对老师发的班级码。'; input.focus(); return; }
    const submit = formEl.querySelector('button[type="submit"]');
    submit.disabled = true;
    msg.textContent = '正在核对……';
    let res = null;
    try {
      await join.backend.ensureAnonymous();
      res = await join.backend.rpc('ck_activate', { p_class: Number(formEl.dataset.hubActivate), p_code: code });
      if (Array.isArray(res)) res = res[0];
    } catch (problem) {
      console.error(problem);
    }
    submit.disabled = false;
    const status = res && res.status;
    if (status === 'ok') {
      const klass = (res.classes || []).find((k) => String(k.class_id) === String(formEl.dataset.hubActivate));
      // 启用以后：顶上说一句，滚回页面顶上（标题、这句话和新出现的课堂卡片都看得见，不被吸顶的顶栏盖住）
      open(res, { ...options, notice: '', focusClass: null, done: `已加入班级${klass ? `：${courseOf(klass.course).title} · ${klass.class_name}` : ''}。老师开放的课堂在下面“课堂”里。` });
      window.scrollTo(0, 0);
      return;
    }
    if (status === 'login') { join.showForm({ notice: '这台设备的登录已经失效：请重新登录。' }); return; }
    msg.textContent = status === 'bad_join_code' ? '班级码不对：请核对老师发的 6 位班级码（不分大小写；老师换过码的话，旧码不能用）。'
      : status === 'too_many' ? '尝试次数过多，请 10 分钟后再试。' : status === 'closed' ? '这门课暂停开放，暂时不能启用。'
        : status === 'not_member' || status === 'gone' ? '你已经不在这个班的点名册上。有疑问请找老师。' : '没有成功，请检查网络后再试一次。';
    if (status === 'bad_join_code') { input.select(); input.focus(); }
  }
  // 旁听的同学输这堂课的课堂码（阶段 387）：对上就进这堂课（后台记一条旁听的加入记录，以后这堂课列在“课堂”里）
  async function auditUnlock(formEl) {
    if (busy) return;
    const join = J();
    const input = formEl.querySelector('input[name="code"]');
    const msg = formEl.querySelector('[data-hub-code-msg]');
    const code = String(input.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{8}$/.test(code)) { msg.textContent = '课堂码是 8 位字母和数字，请核对老师在课上公布的课堂码。'; input.focus(); return; }
    const submit = formEl.querySelector('button[type="submit"]');
    submit.disabled = true;
    msg.textContent = '';
    busy = true;
    say('');
    join.loader.open('enter');
    let res = null;
    try {
      await join.backend.ensureAnonymous();
      join.loader.done('net');
      join.loader.now('check');
      res = await join.backend.rpc('ck_audit_unlock', { p_code: code, p_sid: hub.sid || null });
      if (Array.isArray(res)) res = res[0];
    } catch (problem) {
      console.error(problem);
      res = /还没有开放这个课堂/.test(String((problem && problem.message) || problem)) ? { status: 'locked' } : null;
    }
    const status = res && res.status;
    if (status === 'ok' || status === 'view') {
      const who = { name: hub.name, sid: hub.sid, className: res.class_name || '', groupName: res.group_name || '', code: '' };
      join.loader.done('check', '课堂码对上了：你在这个班是旁听');
      join.loader.done('record', status === 'view' ? '历史课堂只查看，不记录登录' : '记下这次课的登录（旁听）', status === 'view');
      join.loader.now('open');
      join.loader.success(res, who, status === 'view');
      setTimeout(() => (status === 'view' ? join.enterView(res) : join.enter(who, res)), 700);
      return;
    }
    join.loader.close();
    busy = false;
    submit.disabled = false;
    if (status === 'login') { join.showForm({ notice: '这台设备的登录已经失效（退出过，或者老师重置了密码）：请重新登录。' }); return; }
    msg.textContent = status === 'bad_code' ? '课堂码不对：请核对老师在课上公布的这堂课的课堂码（8 位，不分大小写）；别的班的课堂码不能用。'
      : status === 'locked' ? '课堂码对，不过老师还没有开放这个课堂，开放以后再来输一次。' : status === 'ended' ? '这堂课已经结束，不能再凭课堂码进入。' : status === 'too_many' ? '尝试次数过多，请 10 分钟后再试。'
        : status === 'closed' ? '这门课暂停开放，学生暂时不能进入。' : status === 'audit_code' || status === 'not_member' ? '你已经不是这个班的旁听。有疑问请找老师。'
          : '没有成功，请检查网络后再试一次。';
    if (status === 'bad_code') { input.select(); input.focus(); }
  }
  // 老师后来把这位同学加进了别的班：这台设备还没登记那个班。再调一次 ck_login（认得这台设备，不用口令）接上，返回新的数据（没接上返回空）
  async function attach(data, classCode) {
    const join = J();
    if (!data || (!data.attach && !classCode) || !data.name || !data.sid || !join) return null;
    try {
      let res = await join.backend.rpc('ck_login', { p_name: data.name, p_sid: data.sid, p_pin: null, p_new_pin: null,
        p_auto: join.automated(), p_ua: join.uaKind(), p_env: join.envInfo(), p_class_code: classCode || null });
      if (Array.isArray(res)) res = res[0];
      return res && res.status === 'ok' ? res : null;
    } catch (problem) {
      console.warn('[我的课堂] 接入新班级没有完成：', problem);
      return null;
    }
  }
  async function autoAttach() {
    if (attachTried || !hub || !hub.attach) return;
    attachTried = true;
    const res = await attach(hub);
    if (res && hub) open(res, options);
  }
  async function logout() {
    const ok = window.ClassLive && window.ClassLive.confirm
      ? await window.ClassLive.confirm({
        eyebrow: '账号登录',
        title: '退出这台设备上的登录？',
        tone: 'warn',
        icon: 'logout',
        items: [
          { kind: 'fold', head: '下次需重新登录', body: '退出后，这台手机或电脑下次需要重新输入姓名、学号和个人密码才能进入。' },
          { kind: 'safe', head: '公用电脑建议退出', body: classes.length > 0 && classes.every((k) => courseOf(k.course).plain) ? '云端已提交的作答和已同步的笔记不受影响。' : '云端已提交的作答、修为和已同步的笔记不受影响。' },
        ],
        cancelText: '留在本页',
        okText: '确认退出',
        okIcon: 'logout',
      })
      : window.confirm('退出登录以后，这台手机或电脑要重新输入姓名、学号和密码才能进来。\n公用电脑用完一定要退出。确定退出吗？');
    if (!ok) return;
    const join = J();
    say('正在退出……', true);
    try { await join.backend.rpc('ck_logout', {}); } catch (problem) { console.warn('[退出登录]', problem); }
    await join.signOutLocal();
    join.showForm({ clear: true, notice: '已退出登录。下次登录要重新输入姓名、学号和密码。' });
  }
  async function refresh(force) {
    if (!hub || busy) return;
    if (!force && Date.now() - refreshedAt < 20000) return;
    refreshedAt = Date.now();
    try {
      let res = await J().backend.rpc('ck_my_hub', { p_sid: hub.sid || null });
      if (Array.isArray(res)) res = res[0];
      if (res && res.status === 'ok') { open(res, { ...options, notice: '', focusClass: null, focusAudit: null, done: '' }); return; }
      if (res && res.status === 'login') J().showForm({ notice: '这台设备的登录已经失效（退出过，或者老师重置了密码）：请重新登录。' });
      else if (res && res.status === 'closed') J().showForm({ closed: true });
    } catch (problem) { console.warn('[我的课堂] 没有刷新：', problem); }
  }

  host.addEventListener('click', (event) => {
    const guide = event.target.closest('[data-hub-guide],[data-hub-guide-ok]');
    if (guide) { toggleGuide(guide.hasAttribute('data-hub-guide-ok') ? false : !guideOpen()); return; }
    if (event.target.closest('[data-hub-terms]')) { J().showTerms(); return; }
    const qbGo = event.target.closest('[data-qb-hub-go]');
    if (qbGo) { const rid = qbGo.dataset.qbHubGo; clearQbAutoBanner(); markQbEntered(rid); enterRoom(rid); return; }
    const qbStay = event.target.closest('[data-qb-hub-stay]');
    if (qbStay) { markQbEntered(qbStay.dataset.qbHubStay); clearQbAutoBanner(); return; }
    const target = event.target.closest('[data-hub-enter],[data-hub-locked],[data-hub-key],[data-hub-leave],[data-hub-logout],[data-hub-direct]');
    if (!target) return;
    if (target.matches('[data-hub-locked]')) { say('老师还没有开放这个课堂。开放以后卡片会自动变亮，到时再点。'); return; }
    if (target.matches('[data-hub-enter]')) enterRoom(target.dataset.hubEnter);
    else if (target.matches('[data-hub-key]')) openKeyPage(target.dataset.hubRoom, target.dataset.hubKey);
    else if (target.matches('[data-hub-logout]')) logout();
    else if (target.matches('[data-hub-direct]')) J().goDirect(hub, false);
    else if (target.matches('[data-hub-leave]') && window.ClassLeave) {
      const ids = hub.leaveIds || [];
      window.ClassLeave.open(ids.length === 1 ? { backend: J().backend, identity: ids[0] } : { backend: J().backend, identities: ids });
    }
  });
  host.addEventListener('submit', (event) => {
    const auditEl = event.target.closest('[data-hub-audit]');
    if (auditEl) { event.preventDefault(); auditUnlock(auditEl); return; }
    const formEl = event.target.closest('[data-hub-activate]');
    if (!formEl) return;
    event.preventDefault();
    activate(formEl);
  });
  host.addEventListener('input', (event) => {
    if (event.target.matches('.hub-code-row input')) event.target.value = event.target.value.toUpperCase();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !host.hidden) refresh(); });

  function open(data, opts = {}) {
    setTimeout(loadLocked, 0);   // 画完再问哪些课堂还没开放（2026-12-17 阶段 407）
    hub = data;
    options = opts;
    busy = false;
    refreshedAt = Date.now();
    try { J().save({ name: hub.name, sid: hub.sid, agreed: true }, J().ME_STORE); } catch (error) { /* 忽略 */ }
    try {
      const refs = {};
      (hub.classes || []).forEach((k) => { if (k.ref && !(k.course in refs)) refs[k.course] = k.refs || {}; });
      localStorage.setItem('classlive-refs', JSON.stringify(refs));
    } catch (error) { /* 忽略 */ }
    navSignedIn(true);
    render();
    autoAttach();
    if (opts.fresh) window.scrollTo(0, 0);   // 刚登录：滚回页面顶上，“我的课堂”标题完整露在吸顶的顶栏下面（scrollIntoView 会被顶栏盖住）
    if (Array.isArray(hub.linggen_pending) && hub.linggen_pending.length && window.ClassLinggenTest && !window.ClassLinggenTest.isOpen()) {
      window.ClassLinggenTest.requirePending(hub, J().backend).then(() => {
        if (hub) refresh(true);
      });
    }
  }
  function close() {
    clearTimeout(lockTimer);
    clearTimeout(qbHubTimer);
    clearQbAutoBanner();
    hub = null;
    busy = false;
    attachTried = false;
    host.hidden = true;
    host.innerHTML = '';
    navSignedIn(false);
  }
  window.ClassHub = { open, close, attach, card: linkCard, svg, toneOf, refresh: () => { busy = false; refresh(true); } };
})();
