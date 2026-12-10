/* 云间笔记（教师工作台；2026-12-09 阶段 376）
 * 老师（2026-12-09）：“同时制作一个类似于 mac 记事本的功能页面接入到教师控制台中，我主要用来记 prompt、备忘和笔记等。……一级标题……搜索一级标题下面的所有内容……
 *   每条 prompt 前面都有个核对清单的按钮……已完成的自动放到未完成下方，按照最近完成的放最上面……按照日期设置备忘……二级标题是班级……
 *   风格可以参照苹果系统自带的备忘录……跟课表、日程和校历结合起来，实现联动……撤销和恢复……自动保存。”
 *
 * 样子：工作台里的一块全屏工作区（同“课表／日程／校历”的开法），三栏——文件夹与搜索｜笔记列表（置顶、今天、昨天、过去 7 天、更早）｜编辑区；手机上逐层进入。
 * 入口：顶栏“笔记”（[data-memo-open]）、“我的课堂”的“云间笔记”卡片（live-teacher.js 的 renderHub）、“日程”某一天详情里列出的笔记条目。
 *
 * 编辑器（自己写的分块编辑器，不用外部库）：一个可编辑的大框（contenteditable）里一段一块：一级／二级／三级标题、正文、核对清单、项目符号、编号、分隔线；
 *   行内有加粗、斜体、高亮、链接。打字、中文输入法交给浏览器；回车拆块、退格并块、跨块选中后删除或输入、粘贴（只按纯文本）、剪切由这里接管，改的是数据，再画出来。
 *   输入法正在拼写时绝不重画；浏览器自己改出不认识的结构时，按“读回”的规则把字一个不落地收进数据（宁可少做功能也不丢字、不乱序）。
 *   勾选框、复制、拖动把手、“展开全部”、日期和班级小牌画在正文上面一层（不在可编辑框里），点它们不会把光标弄乱。
 * 核对清单：勾上＝已完成，沉到同一组未完成的下面，已完成的按完成时间从新到旧；取消勾选回到未完成的末尾；一项可以多行（⇧回车换行，粘贴的多行留在一项里），
 *   长的默认收起；每项右边“复制”；已完成的整组可以收起（“已完成 N 项”）；未完成的可以拖动排序（也可以 ⌥⇧↑／↓ 上下移）。
 * 搜索：右边目录里每个一级标题可以“在这个标题下搜索”，只在它下面找，命中的高亮、没命中的清单项暂时收起；⌘F 在本篇里找；左上角搜索全部笔记。
 * 撤销、恢复：⌘Z、⇧⌘Z（Windows：Ctrl+Z、Ctrl+Y）和工具栏；自己记操作历史（连着打字合成一步，勾选、沉底、拖动、插入、删除都是一步），每篇最多 500 步。
 * 保存：停笔约 1 秒存到这台电脑（IndexedDB，按教师账号分开），随后同步到课程后台（ck_memo_list／ck_memo_save／ck_memo_trash／ck_memo_versions，
 *   见 tools/cloudbase-pg-20261209-云间笔记.sql）；状态写“已保存／正在保存／离线，稍后同步”。
 *   两台设备同时改同一篇（2026-12-09 下午老师：“两台设备同时改同一篇时，以最新改动的版本为准。”）：后台比改动时刻，新的留下，没采用的、被盖掉的那一份进“旧版本”可以找回，
 *   页面轻提示一句；正在打字、输入法拼写中先不换正文，等这一下输入结束再换，光标留在原来那一段。只改了置顶、文件夹的一边和另一边合在一起（不算改动时刻）。
 *   关页面前把没存的先存进 localStorage（下次打开补上），再尽量同步；离线照常写，联网后补传。后台还没执行这份 SQL 时只存在这台电脑上，页面写明。
 * 和课表、日程、校历联动（live-planner.js 的只读接口 ClassLivePlanner.peek）：插入“日期标题”“班级标题”；“按课表生成下周备课”；日期小牌显示教学周和节假日，
 *   点它打开“日程”的这一天；班级小牌显示下次上课时间；“日程”某一天的详情里列出笔记里这一天标题下的条目（classlive:planner-day 事件），点了回到笔记对应位置。
 * 其他：置顶、文件夹、删除进“最近删除”（30 天后不再显示）、后台每篇留最近 20 个旧版本可回看恢复、导出 Markdown／Word（ClassLive.office）、打印。
 * 字数（2026-12-09 下午，老师：“云间笔记要能够统计每篇笔记的字数”）：口径同 Word 的“字数”（wordStats 纯函数）；编辑区顶上那行时间后面“共N字”，选中时“已选N字／共M字”，
 *   点开是“字数统计”小面板（字数、字符数、段落数、核对清单、各一级标题下的字数）；列表每篇的时间后面也写字数。只在网页上算，不存后台；按段、按篇缓存，不拖慢打字。
 * 对外：window.ClassLiveMemo = { ready(backend, { courses }), open({ memo, block, day }), close(), leave(), paintSummary(), summary(), dayItems(day), debug }。
 * “我的课堂”入口卡片的补充样式也写在这里（.tw-hub，卡片本身照“课堂网页”的 .tw-page）。
 */
(function () {
  'use strict';
  if (window.ClassLiveMemo) return;
  // 2026-12-11（阶段 391）老师：“教师控制台打开云间笔记，是打开一个新的浏览器链接，跟云间灵田一样。”
  //   工作台里点“笔记”、“我的课堂”的“云间笔记”卡片、“日程”里某一天的笔记条目：在新的标签页打开工作台地址加 ?memo=1（标签页名 classlive-memo，
  //   再点一次回到同一个标签页，不会越开越多），那个标签页里登录好以后直接进云间笔记（TAB）；原来的工作台标签页不动。
  //   笔记标签页里左上角“←”关掉这个标签页（浏览器不让关时回到工作台）。浏览器拦了弹出窗口时照旧就地打开。
  const TAB = (() => { try { return new URLSearchParams(location.search).has('memo'); } catch (error) { return false; } })();
  const TAB_NAME = 'classlive-memo';
  const tabUrl = (opts = {}) => {
    const q = new URLSearchParams({ memo: '1' });
    if (opts.memo) q.set('note', opts.memo);
    if (opts.block) q.set('block', opts.block);
    if (opts.day) q.set('day', opts.day);
    return `${location.pathname}?${q.toString()}`;
  };
  // 笔记在另一个标签页里改了：那边存上云端以后喊一声，这边（工作台标签页卡片上的数字、“日程”里的笔记条目）隔 1 秒多跟着读一次
  let bc = null;
  let bcTimer = 0;
  try {
    bc = new BroadcastChannel('classlive-memo');
    bc.onmessage = () => { clearTimeout(bcTimer); bcTimer = setTimeout(() => { if (S.loaded) pull(); }, 1200); };
  } catch (error) { bc = null; }
  const shout = () => { try { if (bc) bc.postMessage('saved'); } catch (error) { /* 忽略 */ } };

  // ---------------- 常量与小工具 ----------------
  const SQL = 'tools/cloudbase-pg-20261209-云间笔记.sql';
  const MAX_BYTES = 512 * 1024;
  const WARN_BYTES = 480 * 1024;
  const HISTORY_MAX = 500;
  const TRASH_DAYS = 30;
  const LONG_LINES = 5;          // 清单项超过这么多行默认收起
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const one = (value) => (Array.isArray(value) ? value[0] : value) || {};
  const IS_MAC = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || '') || /Mac OS X/.test(navigator.userAgent || '');
  const MOD = IS_MAC ? '⌘' : 'Ctrl+';
  const SHIFT_MOD = IS_MAC ? '⇧⌘' : 'Ctrl+Shift+';
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseDay = (text) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const dayDiff = (a, b) => Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000);
  const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const WEEK = '日一二三四五六';
  const weekName = (d) => `星期${WEEK[d.getDay()]}`;
  const md = (d) => `${d.getMonth() + 1}月${d.getDate()}日`;
  const tight = (text) => String(text || '').replace(/([\u4e00-\u9fff）】」』]) (?=\d)/g, '$1').replace(/(\d) (?=[\u4e00-\u9fff（【「『])/g, '$1');
  const stamp = () => { const d = new Date(); return `${d.getFullYear()}年${md(d)}${hm(d.getTime())}`; };
  const hm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const rand = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
  const newMemoId = () => `m${Date.now().toString(36)}${rand(5)}`;
  const bid = () => `b${rand(8)}`;
  const utf8len = (text) => new TextEncoder().encode(text).length;
  const missingFn = (e) => /PGRST202|42883|Could not find the function|未知的后台函数|does not exist/i.test(String((e && (e.message || e.code)) || e));
  const deniedFn = (e) => /42501|只有教师|permission denied/i.test(String((e && [e.code, e.message].filter(Boolean).join(' ')) || e));
  const netFn = (e) => /fetch|network|timeout|Failed to|ECONN|abort|offline|网络|连不上/i.test(String((e && [e.code, e.message, e.name].filter(Boolean).join(' ')) || e));
  async function sha256hex(text) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch (error) {   // 不是安全来源时没有 crypto.subtle：退回简单的散列（只用来给本机存储起名）
      let h = 2166136261;
      for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
      return h.toString(16).padStart(8, '0').repeat(4);
    }
  }
  function deviceId() {
    try {
      let id = localStorage.getItem('cloud-memo-device');
      if (!id) { id = `d${rand(9)}`; localStorage.setItem('cloud-memo-device', id); }
      return id;
    } catch (error) { return 'd-nostore'; }
  }

  const I = (() => {
    const svg = (body, extra = '') => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${body}</svg>`;
    return {
      undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
      redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
      check: svg('<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.4 2.4 4.6-4.8"/>'),
      marker: svg('<path d="M4 20.5h8"/><path d="m14.6 4.4 5 5-8.4 8.4H6.2v-5z"/><path d="m12.1 6.9 5 5"/>'),
      link: svg('<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>'),
      plus: svg('<path d="M12 5v14M5 12h14"/>'),
      toc: svg('<path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="M4 6.5h.01M4 12h.01M4 17.5h.01" stroke-width="2.6"/>'),
      more: svg('<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>'),
      search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'),
      compose: svg('<path d="M12 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V12"/><path d="M18.3 3.7a2 2 0 0 1 2.9 2.9l-8.8 8.8-3.7.8.8-3.7z"/>'),
      folder: svg('<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
      notes: svg('<path d="M6 3.5h9l4 4v13H6z"/><path d="M15 3.5v4h4"/><path d="M9 11.5h7M9 15h7M9 18.5h4"/>'),
      trash: svg('<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5M14 11v5.5"/>'),
      pin: svg('<path d="M9.5 3.5h5l-.8 5.6 3.3 3.4H7l3.3-3.4z"/><path d="M12 12.5v8"/>'),
      back: svg('<path d="m14.5 5-7 7 7 7"/>'),
      copy: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>'),
      copied: svg('<path d="m5 12.5 4.2 4.2L19 7"/>'),
      calendar: svg('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', ' width="14" height="14"'),
      clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', ' width="14" height="14"'),
      grip: svg('<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>', ' width="16" height="16"'),
      history: svg('<path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v4.5h4.5"/><path d="M12 8v4.5l3 2"/>'),
      download: svg('<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>'),
      print: svg('<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>'),
      x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
      week: svg('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5"/>'),
      users: svg('<path d="M15.5 19v-1.4a3.6 3.6 0 0 0-3.6-3.6H7.1a3.6 3.6 0 0 0-3.6 3.6V19"/><circle cx="9.5" cy="7.8" r="3.3"/><path d="M20.5 19v-1.4a3.6 3.6 0 0 0-2.6-3.45"/><path d="M15.4 4.65a3.3 3.3 0 0 1 0 6.3"/>'),
      hr: svg('<path d="M4 12h16"/><path d="M4 7h4M4 17h4M16 7h4M16 17h4" stroke-width="1.2"/>'),
      up: svg('<path d="m6 14 6-6 6 6"/>'),
      down: svg('<path d="m6 10 6 6 6-6"/>'),
      next: svg('<path d="m9.5 5 7 7-7 7"/>'),
    };
  })();

  // ---------------- 行内文字（runs）：[{ t 文字（换行写 \n）, b 加粗, i 斜体, m 高亮, a 链接 }] ----------------
  // 数据里每段存成规范的小段 HTML（h）：只有 <b> <i> <mark> <a href> <br> 和转义过的文字；读的时候按自己的规则解析，不认识的标签一律当文字
  const sameMarks = (x, y) => !x.b === !y.b && !x.i === !y.i && !x.m === !y.m && (x.a || '') === (y.a || '');
  function normRuns(list) {
    const out = [];
    list.forEach((r) => {
      if (!r || !r.t) return;
      const last = out[out.length - 1];
      if (last && sameMarks(last, r)) last.t += r.t;
      else { const n = { t: r.t }; if (r.b) n.b = 1; if (r.i) n.i = 1; if (r.m) n.m = 1; if (r.a) n.a = r.a; out.push(n); }
    });
    return out;
  }
  const safeHref = (href) => { const v = String(href || '').trim(); return /^(https?:\/\/|mailto:)/i.test(v) && !/[\s"<>]/.test(v) ? v.slice(0, 1000) : ''; };
  const decode = (s) => s.replace(/&(lt|gt|quot|#39|nbsp|amp);/g, (m, e) => ({ lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ', amp: '&' }[e]));
  const escText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escAttr = (s) => escText(s).replace(/"/g, '&quot;');
  const TAG_RE = /<(\/?)(b|i|mark|a|br)\b([^>]*)>/gi;
  const runsCache = new Map();
  function runsOf(h) {
    const key = String(h || '');
    const hit = runsCache.get(key);
    if (hit) return hit;
    const out = [];
    const st = { b: 0, i: 0, m: 0, a: [] };
    const marks = () => ({ b: st.b > 0, i: st.i > 0, m: st.m > 0, a: st.a[st.a.length - 1] || '' });
    const text = (raw) => { if (raw) out.push({ t: decode(raw), ...marks() }); };
    let last = 0;
    let m;
    TAG_RE.lastIndex = 0;
    while ((m = TAG_RE.exec(key))) {
      text(key.slice(last, m.index));
      last = TAG_RE.lastIndex;
      const close = m[1] === '/';
      const tag = m[2].toLowerCase();
      if (tag === 'br') { if (!close) out.push({ t: '\n', ...marks() }); continue; }
      if (tag === 'a') {
        if (close) st.a.pop();
        else { const href = /href="([^"]*)"/i.exec(m[3] || ''); st.a.push(safeHref(decode(href ? href[1] : ''))); }
        continue;
      }
      const k = tag === 'mark' ? 'm' : tag;
      st[k] = Math.max(0, st[k] + (close ? -1 : 1));
    }
    text(key.slice(last));
    const runs = normRuns(out.map((r) => ({ t: r.t, b: r.b, i: r.i, m: r.m, a: r.a })));
    if (runsCache.size > 4000) runsCache.clear();
    runsCache.set(key, runs);
    return runs;
  }
  function htmlOf(runs) {
    return runs.map((r) => {
      let s = r.t.split('\n').map(escText).join('<br>');
      if (r.m) s = `<mark>${s}</mark>`;
      if (r.i) s = `<i>${s}</i>`;
      if (r.b) s = `<b>${s}</b>`;
      if (r.a) s = `<a href="${escAttr(r.a)}">${s}</a>`;
      return s;
    }).join('');
  }
  const plain = (runs) => runs.map((r) => r.t).join('');
  const runsLen = (runs) => runs.reduce((n, r) => n + r.t.length, 0);
  // ---- 字数（纯函数；_云间笔记/wordcount376.test.cjs 按这两行标记截出来单独测）开始 ----
  // 口径同 Word 的“字数”：汉字、中文标点、全角符号每个算 1；其余文字按空白切开，每一串算 1（英文单词、数字、3.14、2024-2025、U.S.A. 各算 1）；空格、换行不算。
  // “全角”按 Unicode 的宽字符、全角字符（东亚宽度 W、F）算，朝鲜文（Word 按词数）和表情符号除外；中文标点里的弯引号、破折号、省略号、间隔号也算。
  // 夹在两个英文字母或数字中间的弯单引号当撇号（don’t 算 1）。还给两个字符数：不计空格、计空格（换行不算）；按码位数（生僻字的两个代理项算一个字）
  const WC_EAST = /[\u2E80-\u2FFF\u3001-\u303F\u3040-\u30FF\u3105-\u312F\u3190-\u31FF\u3200-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE10-\uFE19\uFE30-\uFE6B\uFF01-\uFF60\uFFE0-\uFFE6\u00B7\u2014\u2015\u2018\u2019\u201C\u201D\u2026\u2027\u{20000}-\u{2FFFD}\u{30000}-\u{3FFFD}]/u;
  const WC_SPACE = /\s/u;
  const WC_LATIN = /^[A-Za-z0-9]$/;
  function wordStats(text) {
    const cs = Array.from(String(text == null ? '' : text));
    let words = 0;
    let chars = 0;
    let charsAll = 0;
    let inRun = false;
    for (let i = 0; i < cs.length; i += 1) {
      const ch = cs[i];
      if (ch === '\n' || ch === '\r') { inRun = false; continue; }
      charsAll += 1;
      const code = ch.codePointAt(0);
      if (code < 128 ? ch === ' ' || ch === '\t' || ch === '\v' || ch === '\f' : WC_SPACE.test(ch)) { inRun = false; continue; }
      chars += 1;
      const east = code >= 128 && WC_EAST.test(ch) && !((code === 0x2019 || code === 0x2018) && inRun && WC_LATIN.test(cs[i - 1]) && WC_LATIN.test(cs[i + 1] || ''));
      if (east) { words += 1; inRun = false; } else if (!inRun) { words += 1; inRun = true; }
    }
    return { words, chars, charsAll };
  }
  // ---- 字数（纯函数）结束 ----
  function sliceRuns(runs, a, b) {
    const out = [];
    let pos = 0;
    for (const r of runs) {
      const end = pos + r.t.length;
      const s = Math.max(a, pos);
      const e = Math.min(b, end);
      if (s < e) out.push({ ...r, t: r.t.slice(s - pos, e - pos) });
      pos = end;
      if (pos >= b) break;
    }
    return out;
  }
  const concatRuns = (...parts) => normRuns([].concat(...parts));
  const insertRuns = (runs, at, ins) => concatRuns(sliceRuns(runs, 0, at), ins, sliceRuns(runs, at, Infinity));
  const deleteRuns = (runs, a, b) => concatRuns(sliceRuns(runs, 0, a), sliceRuns(runs, b, Infinity));
  function markRuns(runs, a, b, key, value) {
    return concatRuns(sliceRuns(runs, 0, a), sliceRuns(runs, a, b).map((r) => { const n = { ...r }; if (value) n[key] = value; else delete n[key]; return n; }), sliceRuns(runs, b, Infinity));
  }
  const allMarked = (runs, a, b, key) => { const part = sliceRuns(runs, a, b).filter((r) => r.t.replace(/\n/g, '')); return part.length > 0 && part.every((r) => r[key]); };
  // 可编辑框里的一段读回成 runs：浏览器插进来的 span、strong、em、div 等按样子认；读的规则和画的规则配对：末尾多一个 <br>（空行占位）不算
  const BLOCKISH = /^(DIV|P|LI|H[1-6]|UL|OL|BLOCKQUOTE|PRE|TR|SECTION|ARTICLE)$/;
  function domRuns(node, opts = {}) {
    const out = [];
    const walk = (parent, st) => {
      parent.childNodes.forEach((n) => {
        if (n.nodeType === 3) { const t = n.data.replace(/ /g, ' ').replace(/[​﻿]/g, ''); if (t) out.push({ t, ...st }); return; }
        if (n.nodeType !== 1) return;
        const tag = n.nodeName;
        if (tag === 'BR') { out.push({ t: '\n', ...st }); return; }
        if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'IMG' || tag === 'INPUT' || tag === 'BUTTON' || tag === 'SVG' || n.getAttribute('contenteditable') === 'false') return;
        const s2 = { ...st };
        const style = n.style || {};
        if (tag === 'B' || tag === 'STRONG' || /^(bold|bolder|[6-9]00)$/.test(style.fontWeight || '')) s2.b = 1;
        if (tag === 'I' || tag === 'EM' || style.fontStyle === 'italic') s2.i = 1;
        if (tag === 'MARK') s2.m = 1;
        if (tag === 'A' && n.getAttribute('href')) s2.a = safeHref(n.getAttribute('href'));
        if (BLOCKISH.test(tag) && out.length && !/\n$/.test(out[out.length - 1].t)) out.push({ t: '\n', ...st });
        walk(n, s2);
      });
    };
    walk(node, {});
    if (!opts.keepTail && out.length && /\n$/.test(out[out.length - 1].t)) {
      const last = out[out.length - 1];
      if (last.t === '\n') out.pop(); else out[out.length - 1] = { ...last, t: last.t.slice(0, -1) };
    }
    return normRuns(out);
  }

  // ---------------- 段落（block）：{ id, t 种类, h 文字, c 已完成, d 完成时刻, f 已完成一组收起, date 日期标题, k 班级标题 } ----------------
  const TYPES = ['p', 'h1', 'h2', 'h3', 'todo', 'ul', 'ol', 'hr'];
  const TYPE_NAMES = { p: '正文', h1: '一级标题', h2: '二级标题', h3: '三级标题', todo: '核对清单', ul: '项目符号', ol: '编号', hr: '分隔线' };
  const isList = (t) => t === 'todo' || t === 'ul' || t === 'ol';
  const isHead = (t) => t === 'h1' || t === 'h2' || t === 'h3';
  const levelOf = (t) => (t === 'h1' ? 1 : t === 'h2' ? 2 : t === 'h3' ? 3 : 9);
  const newBlock = (t = 'p', h = '', extra = {}) => ({ id: bid(), t, h, ...extra });
  const textOf = (b) => (b && b.t !== 'hr' ? plain(runsOf(b.h)) : '');
  function cleanBlock(b, seen) {
    const t = TYPES.includes(b && b.t) ? b.t : 'p';
    let id = b && /^[A-Za-z0-9_-]{2,24}$/.test(String(b.id || '')) ? String(b.id) : bid();
    if (seen) { while (seen.has(id)) id = bid(); seen.add(id); }
    const out = { id, t, h: t === 'hr' ? '' : htmlOf(runsOf(String((b && b.h) || ''))) };
    if (t === 'todo' && b.c) { out.c = 1; out.d = Number(b.d) || Date.now(); if (b.f) out.f = 1; }
    if (isHead(t) && /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || ''))) out.date = b.date;
    if (isHead(t) && b.k != null && String(b.k) && String(b.k).length <= 40) out.k = String(b.k);
    return out;
  }
  const cleanBlocks = (list) => { const seen = new Set(); const out = (Array.isArray(list) ? list : []).slice(0, 5000).map((b) => cleanBlock(b, seen)); return out.length ? out : [newBlock('h1')]; };
  // 比两份正文是不是一样（键的先后不同也算一样）；m.base 存的就是这个
  const canon = (blocks) => JSON.stringify((blocks || []).map((b) => [b.id, b.t, b.h || '', b.c ? 1 : 0, b.c ? Number(b.d) || 0 : 0, b.f ? 1 : 0, b.date || '', b.k == null ? '' : String(b.k)]));
  // 字数：一段一个缓存（段落对象改了就是新对象，同一段不重算），一篇一个缓存（这一篇改了才是新的段落数组，才重新加）
  const WC_ZERO = Object.freeze({ words: 0, chars: 0, charsAll: 0 });
  const wcBlocks = new WeakMap();
  const wcMemos = new WeakMap();
  function blockStats(b) {
    if (!b || b.t === 'hr') return WC_ZERO;
    let st = wcBlocks.get(b);
    if (!st) { st = wordStats(textOf(b)); wcBlocks.set(b, st); }
    return st;
  }
  function memoStats(blocks) {
    let st = wcMemos.get(blocks);
    if (st) return st;
    st = { words: 0, chars: 0, charsAll: 0, paras: 0, open: 0, done: 0 };
    blocks.forEach((b) => {
      const x = blockStats(b);
      st.words += x.words;
      st.chars += x.chars;
      st.charsAll += x.charsAll;
      if (x.chars) {
        st.paras += 1;
        if (b.t === 'todo') { if (b.c) st.done += 1; else st.open += 1; }
      }
    });
    wcMemos.set(blocks, st);
    return st;
  }
  // 每个一级标题下的字数（含标题这一行，到下一个一级标题为止）；第一个一级标题以前有字的另列一行；一个一级标题也没有就不列
  function sectionStats(blocks) {
    const out = [];
    let cur = null;
    blocks.forEach((b) => {
      if (b.t === 'h1') { cur = { id: b.id, title: textOf(b).split('\n')[0].trim(), words: 0 }; out.push(cur); } else if (!cur) { cur = { id: '', title: '', words: 0, lead: true }; out.push(cur); }
      cur.words += blockStats(b).words;
    });
    if (!out.some((x) => !x.lead)) return [];
    return out.filter((x) => !x.lead || x.words);
  }
  function memoTitle(blocks) {
    for (const b of blocks) { const line = textOf(b).split('\n').map((s) => s.trim()).find(Boolean); if (line) return line.slice(0, 120); }
    return '';
  }
  function memoSnippet(blocks) {
    let seenTitle = false;
    for (const b of blocks) {
      const lines = textOf(b).split('\n').map((s) => s.trim()).filter(Boolean);
      for (const line of lines) { if (!seenTitle) { seenTitle = true; continue; } return line.slice(0, 120); }
    }
    return '';
  }
  // 一组核对清单：连着的清单项；已完成的一截在组的末尾
  function groupRange(blocks, i) {
    if (!blocks[i] || blocks[i].t !== 'todo') return null;
    let s = i;
    let e = i;
    while (s > 0 && blocks[s - 1].t === 'todo') s -= 1;
    while (e < blocks.length - 1 && blocks[e + 1].t === 'todo') e += 1;
    return [s, e];
  }
  const doneTail = (blocks, s, e) => { let k = e; while (k >= s && blocks[k].c) k -= 1; return k + 1; };
  function sortGroup(blocks, s, e) {
    const items = blocks.slice(s, e + 1);
    const open = items.filter((b) => !b.c);
    const done = items.map((b, k) => ({ b, k })).filter((x) => x.b.c).sort((x, y) => (Number(y.b.d) || 0) - (Number(x.b.d) || 0) || x.k - y.k).map((x) => x.b);
    return blocks.slice(0, s).concat(open, done, blocks.slice(e + 1));
  }
  // 标题下面的一节：到下一个同级或更高级的标题为止
  function sectionEnd(blocks, i) {
    const lv = levelOf(blocks[i].t);
    let k = i + 1;
    while (k < blocks.length && !(isHead(blocks[k].t) && levelOf(blocks[k].t) <= lv)) k += 1;
    return k;   // 不含
  }

  // ---------------- 数据（这台电脑＋云端） ----------------
  const S = {
    backend: null, courses: [], uid: '', key: '', device: '',
    store: null, memos: new Map(),
    folders: { names: [], ver: 0, dirty: false, removed: [] },
    loaded: false, loading: null, since: null,
    cloud: 'wait', cloudNote: '',
    pushing: false, pushTimer: 0, retry: 0, pulling: false, lastPull: 0,
    unwritten: new Set(), writeTimer: 0,
    ui: { folder: '*all', q: '', memo: '', toc: null },
    plannerDay: null,
    deferred: new Map(),   // 输入法拼写时到的云端新版本，拼完再合
    switching: new Map(),  // 后台说另一台设备的改动更新（superseded）、等这一下输入结束再换成后台那一份的笔记
    pushQueued: false,
  };
  const liveMemos = () => Array.from(S.memos.values()).filter((m) => !m.gone && !m.trashed);
  const trashMemos = () => Array.from(S.memos.values()).filter((m) => !m.gone && m.trashed && Date.now() - m.trashed < TRASH_DAYS * 86400000);

  // 本机存储：IndexedDB（一个教师账号一个库），打不开时退回 localStorage
  function idbStore(name) {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('memos')) db.createObjectStore('memos', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'k' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB 打不开'));
      req.onblocked = () => reject(new Error('IndexedDB 被占用'));
    }));
    const tx = async (store, mode, fn) => {
      const db = await open();
      return new Promise((resolve, reject) => {
        const t = db.transaction(store, mode);
        const req = fn(t.objectStore(store));
        let out;
        if (req) req.onsuccess = () => { out = req.result; };
        t.oncomplete = () => resolve(out);
        t.onerror = () => reject(t.error || new Error('IndexedDB 写不进去'));
        t.onabort = () => reject(t.error || new Error('IndexedDB 写不进去'));
      });
    };
    return {
      kind: 'idb',
      ready: () => open().then(() => true),
      all: () => tx('memos', 'readonly', (s) => s.getAll()),
      put: (m) => tx('memos', 'readwrite', (s) => s.put(m)),
      del: (id) => tx('memos', 'readwrite', (s) => s.delete(id)),
      getMeta: (k) => tx('meta', 'readonly', (s) => s.get(k)).then((r) => (r ? r.v : undefined)),
      setMeta: (k, v) => tx('meta', 'readwrite', (s) => s.put({ k, v })),
    };
  }
  function lsStore(name) {
    const P = `${name}:`;
    const get = (k) => { try { return JSON.parse(localStorage.getItem(P + k) || 'null'); } catch (error) { return null; } };
    const set = (k, v) => localStorage.setItem(P + k, JSON.stringify(v));
    return {
      kind: 'ls',
      ready: async () => true,
      all: async () => (get('ids') || []).map((id) => get(`m:${id}`)).filter(Boolean),
      put: async (m) => { set(`m:${m.id}`, m); const ids = new Set(get('ids') || []); ids.add(m.id); set('ids', Array.from(ids)); },
      del: async (id) => { localStorage.removeItem(`${P}m:${id}`); set('ids', (get('ids') || []).filter((x) => x !== id)); },
      getMeta: async (k) => get(`meta:${k}`) || undefined,
      setMeta: async (k, v) => set(`meta:${k}`, v),
    };
  }
  async function openStore(name) {
    if (window.indexedDB) {
      try { const s = idbStore(name); await s.ready(); return s; } catch (error) { console.warn('[云间笔记] IndexedDB 不能用，改存 localStorage：', error); }
    }
    return lsStore(name);
  }
  const fixMemo = (m) => ({
    id: String(m.id), folder: String(m.folder || ''), pinned: Boolean(m.pinned), blocks: cleanBlocks(m.blocks),
    title: String(m.title || ''), created: Number(m.created) || Date.now(), edited: Number(m.edited) || Date.now(), changed: Number(m.changed) || Number(m.edited) || 0,
    ver: Number(m.ver) || 0, base: m.base == null ? null : String(m.base), baseMeta: m.baseMeta || null,
    dirty: Boolean(m.dirty), trashed: m.trashed ? Number(m.trashed) : null, op: m.op || '', gone: Boolean(m.gone), tag: String(m.tag || ''), err: '', snap: Boolean(m.snap),
  });
  const backupKey = () => `cloud-memo-pending:${S.key}`;
  async function persist(m) {
    if (!S.store) return;
    try { await S.store.put(JSON.parse(JSON.stringify(m))); } catch (error) { console.warn('[云间笔记] 存本机没有成功', error); backupNow(); }
  }
  function touch(m) {
    m.edited = Date.now();
    m.changed = m.edited;
    m.dirty = true;
    m.err = '';
    m.title = memoTitle(m.blocks);
    S.unwritten.add(m.id);
    clearTimeout(S.writeTimer);
    S.writeTimer = setTimeout(flushWrite, 1000);
    paintStatus();
    listSoon();
    summarySoon();
  }
  // 只改了置顶、文件夹：不算“改动时刻”（两台设备比新旧只看正文的改动；列表也不因此挪位置），照样存这台电脑、同步到云端
  function touchMeta(m) {
    m.changed = Date.now();
    m.dirty = true;
    m.err = '';
    S.unwritten.add(m.id);
    clearTimeout(S.writeTimer);
    S.writeTimer = setTimeout(flushWrite, 1000);
    paintStatus();
    listSoon();
    summarySoon();
  }
  async function flushWrite() {
    clearTimeout(S.writeTimer);
    const ids = Array.from(S.unwritten);
    S.unwritten.clear();
    for (const id of ids) { const m = S.memos.get(id); if (m) await persist(m); }
    paintStatus();
    schedulePush(0);
  }
  function backupNow() {
    if (!S.key) return;
    try {
      if (ed.memo && ed.root) syncDom('type');
      const list = Array.from(S.memos.values()).filter((m) => m.dirty || m.op || S.unwritten.has(m.id));
      if (!list.length && !S.folders.dirty) { localStorage.removeItem(backupKey()); return; }
      let json = JSON.stringify({ at: Date.now(), memos: list, folders: S.folders.dirty ? S.folders : null });
      if (json.length > 4500000 && ed.memo) json = JSON.stringify({ at: Date.now(), memos: list.filter((m) => m.id === ed.memo.id), folders: null });
      localStorage.setItem(backupKey(), json);
    } catch (error) { console.warn('[云间笔记] 关页面前没能备份', error); }
  }
  async function restoreBackup() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(backupKey()) || 'null'); } catch (error) { data = null; }
    if (!data) return;
    for (const raw of data.memos || []) {
      const m = fixMemo(raw);
      const local = S.memos.get(m.id);
      if (!local || m.edited > local.edited || (m.changed || 0) > (local.changed || 0) || (m.op && !local.op)) { S.memos.set(m.id, m); await persist(m); }
    }
    if (data.folders && data.folders.dirty) { S.folders = { ...S.folders, ...data.folders }; await S.store.setMeta('folders', S.folders); }
    try { localStorage.removeItem(backupKey()); } catch (error) { /* 忽略 */ }
  }

  async function load() {
    if (S.loading) return S.loading;
    S.loading = (async () => {
      const session = S.backend ? await S.backend.session().catch(() => null) : null;
      S.uid = session && session.uid ? String(session.uid) : 'local';
      const override = S.backend && S.backend.name === 'mock' ? String(new URLSearchParams(location.search).get('memo-device') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12) : '';
      S.key = (await sha256hex(`cloud-memo:${S.uid}`)).slice(0, 16) + (override ? `-${override}` : '');
      S.device = override ? `test-${override}` : deviceId();
      S.store = await openStore(`cloud-memo-${S.key}`);
      const rows = await S.store.all().catch(() => []);
      (rows || []).forEach((raw) => { if (raw && raw.id) S.memos.set(String(raw.id), fixMemo(raw)); });
      const f = await S.store.getMeta('folders').catch(() => null);
      if (f && Array.isArray(f.names)) S.folders = { names: f.names.slice(0, 60), ver: Number(f.ver) || 0, dirty: Boolean(f.dirty), removed: f.removed || [] };
      S.since = (await S.store.getMeta('since').catch(() => null)) || null;
      const ui = await S.store.getMeta('ui').catch(() => null);
      if (ui && typeof ui === 'object') S.ui = { ...S.ui, folder: ui.folder || '*all', memo: ui.memo || '', toc: ui.toc == null ? null : Boolean(ui.toc) };
      await restoreBackup();
      S.loaded = true;
      if (!S.backend) setCloud('local');
      summarySoon();
      refreshAll();
      pull();
    })().catch((error) => { console.error('[云间笔记] 读本机笔记没有完成', error); S.loaded = true; refreshAll(); });
    return S.loading;
  }
  const saveUi = () => { if (S.store) S.store.setMeta('ui', { folder: S.ui.folder, memo: S.ui.memo, toc: S.ui.toc }).catch(() => {}); };

  // ---------------- 同步 ----------------
  function setCloud(state, note = '') {
    S.cloud = state;
    S.cloudNote = note;
    paintStatus();
  }
  function fail(error) {
    if (!navigator.onLine || netFn(error)) setCloud('offline');
    else if (missingFn(error)) setCloud('nosql');
    else if (deniedFn(error)) setCloud('login');
    else { console.warn('[云间笔记] 同步没有完成', error); setCloud('error', String((error && error.message) || error).slice(0, 80)); }
  }
  function schedulePush(ms = 400) { clearTimeout(S.pushTimer); S.pushTimer = setTimeout(() => { push(); }, ms); }
  // 读云端（pull）和往云端存（push）排队，一个做完再做另一个：免得读回来的正好是自己刚存、还没收到回音的那一版，被当成别处改的
  let chain = Promise.resolve();
  const exclusive = (fn) => { const run = chain.then(fn, fn); chain = run.catch(() => {}); return run; };
  const anyPending = () => Array.from(S.memos.values()).some((m) => (m.dirty && !m.gone && !m.err && (m.ver || m.blocks.some((b) => b.t === 'hr' || textOf(b).trim()))) || m.op) || S.folders.dirty;
  async function pull() {
    if (!S.backend || !S.loaded || S.pulling) return;
    S.pulling = true;
    try { await exclusive(pullNow); } finally { S.pulling = false; }
  }
  async function pullNow() {
    if (!navigator.onLine) { setCloud('offline'); return; }
    try {
      const res = one(await S.backend.rpc('ck_memo_list', { p_since: S.since ? Math.max(0, Number(S.since) - 30000) : null }));
      if (res.status !== 'ok') throw new Error('读取云间笔记没有成功');
      const changed = await mergeRemote(res);
      S.since = Number(res.now) || Date.now();
      await S.store.setMeta('since', S.since).catch(() => {});
      S.lastPull = Date.now();
      setCloud('ok');
      if (changed) refreshAll();
      if (anyPending()) schedulePush(0);
    } catch (error) { fail(error); }
  }
  function reloadOpenMemo() {
    if (!ed.memo || !ed.root) return;
    const had = document.activeElement === ed.root ? getSel() : null;
    const old = ed.blocks;
    const top = ed.scroll ? ed.scroll.scrollTop : 0;
    ed.blocks = ed.memo.blocks;
    histories.delete(ed.memo.id);
    renderDoc();
    if (ed.scroll) ed.scroll.scrollTop = top;
    const sel = keepCaret(had, old);
    if (sel) setSel(sel, { scroll: false });
    paintWhen();
    paintNotice();
    paintUndo();
  }
  // 换了正文以后光标尽量留在原来那一段：那一段还在就放回原处（超出就放到段尾）；不在了就放到原来那个位置上的一段
  function keepCaret(sel, old) {
    if (!sel || !sel.focus) return null;
    const p = sel.focus;
    let b = blockOf(p.id);
    if (!b) {
      const i = (old || []).findIndex((x) => x.id === p.id);
      b = ed.blocks[Math.max(0, Math.min(ed.blocks.length - 1, i))] || null;
    }
    if (b && b.t === 'hr') b = ed.blocks.slice(idx(b.id)).find((x) => x.t !== 'hr') || ed.blocks.find((x) => x.t !== 'hr') || null;
    if (!b) return null;
    return caretAt(point(b.id, Math.min(p.off, runsLen(runsOf(b.h)))));
  }
  async function mergeRemote(res) {
    let changed = false;
    for (const r of res.memos || []) {
      if (r.id === '_folders') { if (mergeFolders(r)) changed = true; continue; }
      const blocks = cleanBlocks(r.body && r.body.blocks);
      const local = S.memos.get(r.id);
      const remoteTrash = r.trashed_at == null ? null : Number(r.trashed_at);
      if (!local) {
        const m = fixMemo({ id: r.id, folder: r.folder, pinned: r.pinned, blocks, title: r.title, created: r.created_at, edited: r.edited_at, ver: r.version, dirty: false, trashed: remoteTrash, tag: (r.body && r.body.tag) || '' });
        m.base = canon(m.blocks);
        m.baseMeta = { folder: m.folder, pinned: m.pinned };
        S.memos.set(m.id, m);
        await persist(m);
        changed = true;
        continue;
      }
      if (Number(r.version) <= (local.ver || 0)) {
        if (!local.op && (local.trashed || null) !== remoteTrash) { local.trashed = remoteTrash; await persist(local); changed = true; }
        continue;
      }
      const job = S.switching.get(local.id);
      if (job) { if (Number(r.version) > Number(job.remote.version || 0)) job.remote = { ...r, body: { ...(r.body || {}), blocks } }; continue; }   // 正等着换成后台那一份：换的时候用最新的
      if (ed.memo && ed.memo.id === local.id) {
        if (ed.composing) { S.deferred.set(local.id, r); continue; }
        syncDom('type');
      }
      if (!local.dirty) {
        takeRemote(local, r, blocks);
        if (!local.op) local.trashed = remoteTrash;
        await persist(local);
        if (ed.memo && ed.memo.id === local.id) reloadOpenMemo();
        changed = true;
      } else if (await mergeDirty(local, r, blocks)) changed = true;
    }
    for (const id of res.gone || []) {
      const local = S.memos.get(id);
      if (!local) continue;
      if (local.dirty && local.op !== 'purge') await reborn(local);
      else { S.memos.delete(id); await S.store.del(id).catch(() => {}); if (ed.memo && ed.memo.id === id) closeMemo(); }
      changed = true;
    }
    return changed;
  }
  function mergeFolders(r) {
    const remote = Array.isArray(r.body && r.body.folders) ? r.body.folders.map(String) : [];
    if (Number(r.version) <= S.folders.ver) return false;
    if (!S.folders.dirty) S.folders.names = remote.slice(0, 60);
    else S.folders.names = Array.from(new Set(remote.concat(S.folders.names))).filter((n) => !S.folders.removed.includes(n)).slice(0, 60);
    S.folders.ver = Number(r.version);
    S.store.setMeta('folders', S.folders).catch(() => {});
    return true;
  }
  async function push() {
    if (!S.backend || S.pushQueued || !S.loaded) return;
    S.pushQueued = true;
    try { await exclusive(async () => { S.pushQueued = false; await pushNow(); }); } finally { S.pushQueued = false; }
  }
  // 网络断了、后台没开通、没登录：整批停下（报给页面）；别的错（这一篇太长、内容不对）只记在这一篇上，别的照常存
  const globalErr = (e) => !navigator.onLine || netFn(e) || missingFn(e) || deniedFn(e);
  async function pushNow() {
    if (!navigator.onLine) { setCloud('offline'); return; }
    S.pushing = true;
    paintStatus();
    const had = anyPending();   // 这一趟有东西要存（存好以后告诉别的标签页，阶段 391）
    try {
      // 只改了置顶、文件夹的：先读一下云端，有新版本就先把正文换成新的、这两项合进去，免得拿着旧正文去比改动时刻
      if (Array.from(S.memos.values()).some((m) => m.dirty && m.ver && !m.err && !m.gone && !m.op && !S.switching.has(m.id) && m.base != null && canon(m.blocks) === m.base)) await pullNow();
      for (const m of Array.from(S.memos.values())) {
        if (m.op === 'purge' && !m.ver) { S.memos.delete(m.id); await S.store.del(m.id).catch(() => {}); continue; }
        try {
          if (m.dirty && !m.gone && !m.err && m.op !== 'purge' && !S.switching.has(m.id)) await pushMemo(m);
          const now = S.memos.get(m.id);
          if (now && now.op && now.ver) await pushOp(now);
        } catch (error) {
          if (globalErr(error)) throw error;
          m.err = `没有存到云端：${String((error && error.message) || error).slice(0, 120)}`;
          if (m.op) m.op = '';
          await persist(m);
          console.warn('[云间笔记] 这一篇没有存上', m.id, error);
        }
      }
      if (S.folders.dirty) await pushFolders();
      S.retry = 0;
      if (S.cloud !== 'ok') setCloud('ok');
      if (had) shout();
    } catch (error) {
      fail(error);
      if (S.cloud === 'offline' || S.cloud === 'error') { S.retry = Math.min(60000, Math.max(5000, S.retry * 2)); schedulePush(S.retry); }
    } finally {
      S.pushing = false;
      paintStatus();
      listSoon();
    }
    if (S.cloud === 'ok' && anyPending() && Array.from(S.memos.values()).some((m) => m.dirty && !m.err && !m.gone && !S.switching.has(m.id))) schedulePush(600);   // 存的时候又改了几个字
  }
  const hasText = (m) => m.blocks.some((b) => b.t === 'hr' || textOf(b).trim());
  const savePayload = (m, edited) => ({ p_id: m.id, p_base: m.ver || 0, p_folder: m.folder || '', p_title: (m.title || '').slice(0, 200), p_pinned: Boolean(m.pinned),
    p_body: m.tag ? { v: 1, blocks: m.blocks, tag: m.tag } : { v: 1, blocks: m.blocks }, p_edited: edited, p_device: S.device, p_snap: Boolean(m.snap) });
  const sentOf = (m) => ({ edited: m.edited, json: canon(m.blocks), folder: m.folder, pinned: m.pinned, tag: m.tag, base: m.base, baseMeta: m.baseMeta || null, ver: m.ver || 0 });
  async function pushMemo(m) {
    if (!m.ver && !hasText(m) && !m.tag) return;   // 还是空白的新笔记：先不存到云端
    const payload = savePayload(m, m.edited);
    if (utf8len(JSON.stringify(payload.p_body)) > MAX_BYTES) { m.err = '这篇太长了（超过512KB），存不到云端，请分成两篇。'; paintStatus(); return; }
    const sent = sentOf(m);
    const res = one(await S.backend.rpc('ck_memo_save', payload));
    const now = S.memos.get(m.id) || m;
    if (res.status === 'ok') { savedOk(now, sent, res); await persist(now); }
    else if (res.status === 'superseded') await superseded(now, sent, res.memo || {});
    else if (res.status === 'gone') await reborn(now);
    else throw new Error(`保存没有成功（${res.status || '没有回应'}）`);
  }
  function savedOk(now, sent, res) {
    now.ver = Number(res.memo && res.memo.version) || (now.ver || 0) + 1;
    now.base = sent.json;
    now.baseMeta = { folder: sent.folder, pinned: sent.pinned };
    now.snap = false;
    now.err = '';
    if (now.edited === sent.edited && canon(now.blocks) === sent.json && now.folder === sent.folder && now.pinned === sent.pinned && now.tag === sent.tag) now.dirty = false;
    if (res.replaced) replacedOther(now, sent, res.replaced);
  }
  async function pushOp(m) {
    if (m.op === 'purge') {
      const first = one(await S.backend.rpc('ck_memo_trash', { p_id: m.id, p_action: 'trash' }));
      if (first.status === 'gone') { S.memos.delete(m.id); await S.store.del(m.id).catch(() => {}); return; }
    }
    const res = one(await S.backend.rpc('ck_memo_trash', { p_id: m.id, p_action: m.op }));
    if (res.status === 'gone' || (res.memo && res.memo.gone)) { S.memos.delete(m.id); await S.store.del(m.id).catch(() => {}); return; }
    if (res.status !== 'ok') throw new Error('整理笔记没有成功');
    m.trashed = res.memo.trashed_at == null ? null : Number(res.memo.trashed_at);
    m.op = '';
    await persist(m);
  }
  async function pushFolders() {
    const send = async () => one(await S.backend.rpc('ck_memo_save', { p_id: '_folders', p_base: S.folders.ver || 0, p_folder: '', p_title: '', p_pinned: false,
      p_body: { v: 1, folders: S.folders.names }, p_edited: Date.now(), p_device: S.device, p_snap: false }));
    let res = await send();
    if (res.status === 'conflict' && res.memo) {
      const remote = Array.isArray(res.memo.body && res.memo.body.folders) ? res.memo.body.folders.map(String) : [];
      S.folders.names = Array.from(new Set(remote.concat(S.folders.names))).filter((n) => !S.folders.removed.includes(n)).slice(0, 60);
      S.folders.ver = Number(res.memo.version) || 0;
      res = await send();
    }
    if (res.status !== 'ok') throw new Error('文件夹名单没有存上');
    S.folders.ver = Number(res.memo.version) || S.folders.ver + 1;
    S.folders.dirty = false;
    S.folders.removed = [];
    await S.store.setMeta('folders', S.folders).catch(() => {});
    paintFolders();
  }
  // ---- 两台设备同时改同一篇：以最新改动的版本为准（后台比改动时刻）；只改了置顶、文件夹的一边和另一边合在一起 ----
  // 两项里这台设备改了的用这台的，没改的用另一边的
  function mergedMeta(mine, base, other) {
    const out = {};
    ['folder', 'pinned'].forEach((k) => { out[k] = base && mine[k] === base[k] ? other[k] : mine[k]; });
    return out;
  }
  function takeRemote(local, r, blocks) {
    Object.assign(local, { folder: r.folder || '', pinned: Boolean(r.pinned), blocks, title: r.title || memoTitle(blocks), edited: Number(r.edited_at) || local.edited,
      ver: Number(r.version), base: canon(blocks), baseMeta: { folder: r.folder || '', pinned: Boolean(r.pinned) }, tag: (r.body && r.body.tag) || '' });
  }
  // 读到后台有新版本、这台设备又有没存上去的改动：一边只改了置顶、文件夹的合在一起；两边正文都改了的不动，照常推上去，由后台比改动时刻
  async function mergeDirty(local, r, blocks) {
    const rJson = canon(blocks);
    const lJson = canon(local.blocks);
    const rMeta = { folder: r.folder || '', pinned: Boolean(r.pinned) };
    const mine = { folder: local.folder, pinned: local.pinned };
    if (local.base != null && rJson === local.base) {            // 另一边只改了置顶、文件夹：正文用这台的
      Object.assign(local, mergedMeta(mine, local.baseMeta, rMeta), { ver: Number(r.version), baseMeta: rMeta });
    } else if (rJson === lJson) {                                // 两边正文一样
      Object.assign(local, mergedMeta(mine, local.baseMeta, rMeta), { ver: Number(r.version), base: rJson, baseMeta: rMeta });
      local.dirty = local.folder !== rMeta.folder || local.pinned !== rMeta.pinned;
    } else if (local.base != null && lJson === local.base) {     // 这台只改了置顶、文件夹：正文用另一边的
      const want = mergedMeta(mine, local.baseMeta, rMeta);
      takeRemote(local, r, blocks);
      Object.assign(local, want);
      local.dirty = want.folder !== rMeta.folder || want.pinned !== rMeta.pinned;
      if (ed.memo && ed.memo.id === local.id) reloadOpenMemo();
    } else {
      return false;                                              // 两边正文都改了：交给后台比改动时刻
    }
    await persist(local);
    return true;
  }
  // 这一份比后台那一份新、盖掉了它（它已进“旧版本”）：另一边只改了置顶、文件夹的，合进来再存一次；正文真被盖掉的，轻提示一句
  function replacedOther(now, sent, rep) {
    const rBlocks = cleanBlocks(rep.body && rep.body.blocks);
    const rJson = canon(rBlocks);
    const rMeta = { folder: rep.folder || '', pinned: Boolean(rep.pinned) };
    if (sent.base != null && rJson === sent.base) {
      const want = mergedMeta({ folder: sent.folder, pinned: sent.pinned }, sent.baseMeta, rMeta);
      if (now.folder === sent.folder && want.folder !== now.folder) { now.folder = want.folder; now.dirty = true; }
      if (now.pinned === sent.pinned && want.pinned !== now.pinned) { now.pinned = want.pinned; now.dirty = true; }
      if (now.dirty) { listSoon(); if (ed.memo === now) paintWhen(); }
      return;
    }
    if (rJson === sent.json || (rep.device && rep.device === S.device)) return;
    toast(`${ed.memo && ed.memo.id === now.id ? '' : `“${now.title || '新笔记'}”`}已保存（盖掉了另一台设备上较早的改动，在“旧版本”里）`, null, 6000);
  }
  // 后台那一份比这一份新（superseded）：这一份已经放进“旧版本”，这篇换成后台那一份。
  //   正开着、正在打字或输入法拼写中：先不换，等这一下输入结束（停笔约 1 秒、拼完）再换，最多等 4 秒（拼写中一直等）；换完光标留在原来那一段。
  //   等着的时候又打的字，也先放进“旧版本”再换（改动时刻按后台那一份记，免得反过来盖掉它）。等着的时候这一篇不往上推。
  //   这台设备只改了置顶、文件夹：正文用后台的，这两项谁改了用谁的，再存一次，不提示。
  async function superseded(local, sent, remote) {
    S.switching.set(local.id, { sent, remote, at: Date.now(), timer: 0 });
    return switchNow(local.id);
  }
  function switchLater(id, ms) {
    const job = S.switching.get(id);
    if (!job) return;
    clearTimeout(job.timer);
    job.timer = setTimeout(() => { exclusive(() => switchNow(id)).then((c) => { if (c) refreshAll(); }); }, ms);
  }
  async function switchNow(id) {
    const job = S.switching.get(id);
    const local = S.memos.get(id);
    if (!job || !local) { S.switching.delete(id); return false; }
    clearTimeout(job.timer);
    const open = Boolean(ed.memo && ed.memo.id === id && ed.root);
    if (open && (ed.composing || (Date.now() - (ed.lastKey || 0) < 900 && Date.now() - job.at < 4000))) { switchLater(id, 950); return false; }
    if (open) syncDom('type');
    const { sent } = job;
    let { remote } = job;
    const lJson = canon(local.blocks);
    if (lJson !== sent.json && lJson !== canon(cleanBlocks(remote.body && remote.body.blocks))) {
      const sent2 = { ...sentOf(local), ver: sent.ver };
      try {
        const res = one(await S.backend.rpc('ck_memo_save', { ...savePayload(local, Math.min(local.edited, Number(remote.edited_at) || local.edited)), p_base: sent.ver, p_snap: false }));
        if (res.status === 'ok') { S.switching.delete(id); savedOk(local, sent2, res); await persist(local); return true; }
        if (res.status === 'gone') { S.switching.delete(id); await reborn(local); return true; }
        if (res.status === 'superseded' && res.memo) remote = res.memo;
      } catch (error) {
        if (globalErr(error)) { fail(error); switchLater(id, 15000); return false; }
        console.warn('[云间笔记] 等着换的时候又打的字没能放进旧版本', error);
      }
    }
    S.switching.delete(id);
    const blocks = cleanBlocks(remote.body && remote.body.blocks);
    const rJson = canon(blocks);
    const rMeta = { folder: remote.folder || '', pinned: Boolean(remote.pinned) };
    const metaOnly = sent.base != null && sent.json === sent.base && lJson === sent.json;
    const want = metaOnly ? mergedMeta({ folder: local.folder, pinned: local.pinned }, sent.baseMeta, rMeta) : rMeta;
    takeRemote(local, remote, blocks);
    Object.assign(local, want);
    local.dirty = want.folder !== rMeta.folder || want.pinned !== rMeta.pinned;
    local.snap = false;
    local.err = '';
    if (!local.op) local.trashed = remote.trashed_at == null ? null : Number(remote.trashed_at);
    await persist(local);
    const isOpen = Boolean(ed.memo && ed.memo.id === id);
    if (isOpen) reloadOpenMemo();
    if (!metaOnly && rJson !== sent.json) {
      const where = remote.device && remote.device === S.device ? '另一个窗口里' : '另一台设备上';
      toast(`${isOpen ? '这篇' : `“${local.title || '新笔记'}”`}在${where}有更新的改动，已换成最新的；这台设备上的改动放进了“旧版本”，可以找回`,
        { label: '看旧版本', run: () => { if (!S.memos.has(id)) return; if (!ed.memo || ed.memo.id !== id) selectMemo(id); showVersions(); } }, 10000);
    }
    return true;
  }
  async function reborn(local) {
    const copy = fixMemo({ ...local, id: newMemoId(), ver: 0, base: null, dirty: true, op: '', trashed: null, tag: '这篇在另一台设备上已彻底删除，这是这台电脑上改过的一份' });
    S.memos.delete(local.id);
    await S.store.del(local.id).catch(() => {});
    S.memos.set(copy.id, copy);
    await persist(copy);
    if (ed.memo && ed.memo.id === local.id) selectMemo(copy.id, { keepView: true });
    toast('有一篇在另一台设备上已经彻底删除了；这台电脑上改过的内容另存成了一篇新笔记。', null, 8000);
  }
  function statusText(m) {
    const offline = !navigator.onLine || S.cloud === 'offline';
    if (m && m.err) return { text: '没有存到云端', tip: m.err, cls: 'is-bad' };
    const pendingHere = m ? ((m.dirty && (m.ver || hasText(m) || m.tag)) || S.unwritten.has(m.id) || m.op) : anyPending();
    if (S.cloud === 'nosql') return { text: '只存在这台电脑上', tip: `后台还没开通云间笔记（要先在云开发执行 ${SQL}）。现在写的都存在这台电脑上，开通以后自动补传。`, cls: 'is-warn' };
    if (S.cloud === 'login') return { text: '只存在这台电脑上', tip: '没有以教师账号登录，云端不收。重新登录工作台以后自动同步。', cls: 'is-warn' };
    if (S.cloud === 'local') return { text: '已存这台电脑', tip: '没有连接课程后台，只存在这台电脑上。', cls: '' };
    if (m && S.unwritten.has(m.id)) return { text: '正在保存…', tip: '停笔约1秒存到这台电脑，随后同步到云端。', cls: 'is-busy' };
    if (pendingHere && offline) return { text: '离线，稍后同步', tip: '已经存在这台电脑上；联网以后自动同步到云端。', cls: 'is-warn' };
    if (pendingHere && S.cloud === 'error') return { text: '离线，稍后同步', tip: `已经存在这台电脑上；云端暂时没连上（${S.cloudNote}），过一会儿自动再试。`, cls: 'is-warn' };
    if (pendingHere) return { text: '正在保存…', tip: '已经存在这台电脑上，正在同步到云端。', cls: 'is-busy' };
    if (S.cloud === 'wait') return { text: '已存这台电脑', tip: '正在连接云端……', cls: '' };
    return { text: '已保存', tip: '已经存在这台电脑上，也同步到了云端，换电脑也能看到。', cls: 'is-ok' };
  }

  // ---------------- 和课表、日程、校历联动（live-planner.js 的只读接口） ----------------
  const PL = () => (window.ClassLivePlanner && window.ClassLivePlanner.peek) || null;
  const TONES = { rust: ['#a4492d', '#f5e7df'], teal: ['#23655f', '#e4efeb'], gold: ['#84601f', '#f5ecd9'], slate: ['#3a5779', '#e6edf4'] };
  function courseTone(slug) {
    const c = (S.courses || []).find((x) => x.slug === slug);
    const tone = c && c.picker && c.picker.tone;
    return TONES[tone] || null;
  }
  function plannerClasses() {
    const p = PL();
    return p ? p.classes() : [];
  }
  function classInfo(id) {
    const list = plannerClasses();
    return list.find((c) => String(c.id) === String(id)) || null;
  }
  function classColor(info) {
    const tone = info && info.course ? courseTone(info.course) : null;
    return tone || (info && info.c ? [info.c, info.s] : ['#6d6259', '#ece6de']);
  }
  function dateTitle(key) {
    const d = parseDay(key);
    if (!d) return key;
    const p = PL();
    const info = p ? p.day(key) : null;
    const year = d.getFullYear() !== today().getFullYear() ? `${d.getFullYear()}年` : '';
    return `${year}${md(d)} · ${weekName(d)}${info && info.week ? ` · 第${info.week}周` : ''}`;
  }
  function relDay(key) {
    const d = parseDay(key);
    if (!d) return '';
    const n = dayDiff(d, today());
    return n === 0 ? '今天' : n === 1 ? '明天' : n === 2 ? '后天' : n === -1 ? '昨天' : n > 0 ? `还有${n}天` : '已过';
  }
  function dateChip(key) {
    const p = PL();
    const info = p ? p.day(key) : null;
    const parts = [];
    if (info && info.week) parts.push(`第${info.week}周`);
    if (info && info.holiday && info.holiday.type === 'off') parts.push(`${info.holiday.name}放假`);
    else if (info && info.holiday && info.holiday.type === 'break') parts.push(info.holiday.name);
    else if (info && info.work) parts.push(`调休上班 · 补周${WEEK[info.work.as % 7]}`);
    else if (info && info.festivals && info.festivals.length) parts.push(info.festivals[0]);
    const rel = relDay(key);
    if (rel && rel !== '已过') parts.push(rel);
    return { text: parts.join(' · ') || md(parseDay(key) || today()), tip: `${dateTitle(key)}：点开“日程”看这一天${info && info.sessions && info.sessions.length ? `（${info.sessions.filter((s) => !s.off && !s.away).length}次课）` : ''}`, off: Boolean(info && info.off) };
  }
  const periodWords = (s) => (s.final ? (s.time || '期末考试') : s.from === s.to ? `第${s.from}节` : `第${s.from}—${s.to}节`);
  function classChip(id) {
    const p = PL();
    const info = classInfo(id);
    if (!p) return { text: '课表还没读到', tip: '课表还没有读到', color: classColor(info) };
    if (!info) return { text: '课表里没有这个班', tip: '课表里没有这个班的上课时间（在“课表”里给班级填上课时间以后，这里显示下次上课）', color: classColor(null) };
    const next = p.next(id);
    if (!next) return { text: '这学期没有课了', tip: `${info.name}：课表里这学期剩下的日子没有课`, color: classColor(info) };
    const d = parseDay(next.key);
    const rel = relDay(next.key);
    return { text: `下次：${md(d)} 周${WEEK[d.getDay()]} ${periodWords(next)}${rel === '今天' || rel === '明天' ? `（${rel}）` : ''}`, tip: tight(`${info.name}下次上课：${dateTitle(next.key)} ${periodWords(next)}${next.time ? `（${next.time}）` : ''}${next.room ? ` · ${next.room}` : ''}${next.note ? `（${next.note}）` : ''}。点开“日程”看那一天`), color: classColor(info), key: next.key };
  }
  // 某一周的备课骨架：每个上课日一个一级标题（日期），当天各班一个二级标题（班级、节次、教室），下面一条空的核对清单
  function weekPlan(monday) {
    const p = PL();
    const blocks = [];
    const days = [];
    let sessions = 0;
    const skipped = [];
    const dates = new Set(ed.blocks.filter((b) => b.date).map((b) => b.date));
    for (let i = 0; i < 7; i += 1) {
      const d = addDays(monday, i);
      const key = ymd(d);
      const info = p ? p.day(key) : null;
      const list = info ? info.sessions.filter((s) => !s.away && !s.off) : [];
      if (!list.length) continue;
      if (dates.has(key)) { skipped.push(key); continue; }
      days.push(key);
      blocks.push(newBlock('h1', htmlOf([{ t: dateTitle(key) }]), { date: key }));
      list.forEach((s) => {
        sessions += 1;
        const extra = [s.final ? '期末考试' : '', s.exam === 'midterm' ? '期中考试' : '', s.makeup ? '调休补课' : '', s.moved ? '调课' : ''].filter(Boolean).join('、');
        const text = [s.name, periodWords(s), s.room].filter(Boolean).join(' · ') + (extra ? `（${extra}）` : '');
        blocks.push(newBlock('h2', htmlOf([{ t: text }]), s.klass ? { k: String(s.klass) } : {}));
        blocks.push(newBlock('todo'));
      });
    }
    return { blocks, days, sessions, skipped };
  }
  const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));

  // ---------------- 编辑器状态 ----------------
  const ed = {
    view: null, root: null, ov: null, scroll: null, paper: null, mo: null,
    memo: null, blocks: [], byId: new Map(),
    composing: false, compEnd: 0, rendering: false,
    dirtyIds: new Set(), structDirty: false,
    hidden: new Set(), filtered: new Set(), long: new Set(), expanded: new Set(),
    ctl: new Map(), layoutReq: 0, lineH: new Map(),
    sel: null, selBefore: null,
    search: null,
    readonly: false,
    drag: null,
  };
  const histories = new Map();
  const reindex = () => { ed.byId = new Map(ed.blocks.map((b, i) => [b.id, i])); };
  const idx = (id, blocks = ed.blocks) => (blocks === ed.blocks ? (ed.byId.has(id) ? ed.byId.get(id) : -1) : blocks.findIndex((b) => b.id === id));
  const blockOf = (id) => ed.blocks[idx(id)] || null;
  const blockEl = (id) => (ed.root ? ed.root.querySelector(`.mm-b[data-id="${id}"]`) : null);
  const point = (id, off) => ({ id, off });
  const caretAt = (p) => ({ anchor: p, focus: p, collapsed: true });

  // DOM 位置 ↔ 段落里的第几个字
  function countBefore(block, node, offset) {
    try {
      const range = document.createRange();
      range.setStart(block, 0);
      range.setEnd(node, offset);
      return plain(domRuns(range.cloneContents(), { keepTail: true })).length;
    } catch (error) { return 0; }
  }
  const isBlockEl = (n) => n && n.nodeType === 1 && n.classList.contains('mm-b') && n.dataset.id && n.parentNode === ed.root;
  function endPoint(el) { return { id: el.dataset.id, off: el.dataset.type === 'hr' ? 0 : plain(domRuns(el)).length }; }
  function pointFromDom(node, offset) {
    const root = ed.root;
    if (!root || !node || !root.contains(node)) return null;
    if (node === root) {
      const kids = root.childNodes;
      for (let k = Math.min(offset, kids.length); k < kids.length; k += 1) if (isBlockEl(kids[k])) return { id: kids[k].dataset.id, off: 0 };
      for (let k = Math.min(offset, kids.length) - 1; k >= 0; k -= 1) if (isBlockEl(kids[k])) return endPoint(kids[k]);
      return null;
    }
    const el = node.nodeType === 1 ? node : node.parentNode;
    let block = el.closest('.mm-b');
    if (block && block.parentNode !== root) block = null;
    if (!block) {
      let top = el;
      while (top && top.parentNode !== root) top = top.parentNode;
      if (!top) return null;
      let n = top.nextSibling;
      while (n && !isBlockEl(n)) n = n.nextSibling;
      if (n) return { id: n.dataset.id, off: 0 };
      n = top.previousSibling;
      while (n && !isBlockEl(n)) n = n.previousSibling;
      return n ? endPoint(n) : null;
    }
    if (block.dataset.type === 'hr') return { id: block.dataset.id, off: 0 };
    const total = plain(domRuns(block)).length;
    return { id: block.dataset.id, off: Math.min(countBefore(block, node, offset), total) };
  }
  function getSel() {
    const s = window.getSelection();
    if (!s || !s.rangeCount || !ed.root || !ed.root.contains(s.anchorNode) || !ed.root.contains(s.focusNode)) return null;
    const a = pointFromDom(s.anchorNode, s.anchorOffset);
    const f = pointFromDom(s.focusNode, s.focusOffset);
    if (!a || !f) return null;
    return { anchor: a, focus: f, collapsed: a.id === f.id && a.off === f.off };
  }
  function ordered(sel) {
    const ia = idx(sel.anchor.id);
    const ib = idx(sel.focus.id);
    return ia < ib || (ia === ib && sel.anchor.off <= sel.focus.off) ? [sel.anchor, sel.focus] : [sel.focus, sel.anchor];
  }
  function pointAt(el, off) {
    let rest = Math.max(0, off);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 3) {
        const len = n.data.length;
        if (rest <= len) return { node: n, offset: rest };
        rest -= len;
      } else if (n.nodeName === 'BR') {
        const at = Array.prototype.indexOf.call(n.parentNode.childNodes, n);
        if (rest === 0) return { node: n.parentNode, offset: at };
        rest -= 1;
        if (rest === 0) return { node: n.parentNode, offset: at + 1 };
      }
    }
    const last = el.lastChild;
    return { node: el, offset: el.childNodes.length - (last && last.nodeName === 'BR' ? 1 : 0) };
  }
  // 要放光标的段落被收起或滤掉了：放到最近的看得见的段落
  function visibleNear(id, dir = -1) {
    let i = idx(id);
    if (i < 0) return null;
    const ok = (b) => b && b.t !== 'hr' && !ed.hidden.has(b.id);
    for (let k = i; k >= 0 && k < ed.blocks.length; k += dir) if (ok(ed.blocks[k])) return ed.blocks[k];
    for (let k = i; k >= 0 && k < ed.blocks.length; k -= dir) if (ok(ed.blocks[k])) return ed.blocks[k];
    return null;
  }
  function domPoint(p) {
    if (!p) return null;
    let b = blockOf(p.id);
    let off = p.off;
    if (!b || b.t === 'hr' || ed.hidden.has(b.id)) {
      const near = b ? visibleNear(b.id, b.t === 'hr' ? 1 : -1) : ed.blocks.find((x) => x.t !== 'hr' && !ed.hidden.has(x.id));
      if (!near) return null;
      off = near.id === (b && b.id) ? off : idx(near.id) < idx(p.id) ? runsLen(runsOf(near.h)) : 0;
      b = near;
    }
    const el = blockEl(b.id);
    if (!el) return null;
    return pointAt(el, Math.min(off, runsLen(runsOf(b.h))));
  }
  function setSel(sel, opts = {}) {
    if (!sel || !ed.root) return;
    const a = domPoint(sel.anchor);
    const f = domPoint(sel.focus || sel.anchor);
    if (!a || !f) return;
    if (opts.focus !== false && document.activeElement !== ed.root) { try { ed.root.focus({ preventScroll: true }); } catch (error) { ed.root.focus(); } }
    const s = window.getSelection();
    try { s.setBaseAndExtent(a.node, a.offset, f.node, f.offset); } catch (error) { /* 位置失效：不动 */ }
    ed.sel = getSel() || sel;
    if (opts.scroll !== false) caretIntoView();
  }
  function caretIntoView() {
    const s = window.getSelection();
    if (!s || !s.rangeCount || !ed.scroll) return;
    let rect = s.getRangeAt(0).getBoundingClientRect();
    if (!rect || (!rect.height && !rect.top)) {
      const node = s.focusNode && (s.focusNode.nodeType === 1 ? s.focusNode : s.focusNode.parentNode);
      rect = node && node.getBoundingClientRect ? node.getBoundingClientRect() : null;
    }
    if (!rect) return;
    const box = ed.scroll.getBoundingClientRect();
    if (rect.bottom > box.bottom - 24) ed.scroll.scrollTop += rect.bottom - box.bottom + 48;
    else if (rect.top < box.top + 12) ed.scroll.scrollTop -= box.top - rect.top + 48;
  }

  // ---------------- 画正文 ----------------
  function computeHidden() {
    ed.hidden = new Set(ed.filtered);
    const b = ed.blocks;
    for (let i = 0; i < b.length; i += 1) {
      if (b[i].t !== 'todo' || (i > 0 && b[i - 1].t === 'todo')) continue;
      const [s, e] = groupRange(b, i);
      const t = doneTail(b, s, e);
      if (t <= e && b.slice(t, e + 1).every((x) => x.f)) for (let k = t; k <= e; k += 1) ed.hidden.add(b[k].id);
      i = e;
    }
  }
  function blockHtml(b, o) {
    const cls = ['mm-b', `mm-${b.t}`];
    if (b.c) cls.push('is-done');
    if (ed.hidden.has(b.id)) cls.push('is-hidden');
    if (b.date) cls.push('has-date');
    if (b.k) cls.push('has-class');
    if (ed.long.has(b.id) && !ed.expanded.has(b.id)) cls.push('is-clamp');
    const data = ` data-id="${b.id}" data-type="${b.t}"${o.n ? ` data-n="${o.n}"` : ''}`;
    if (b.t === 'hr') return `<div class="${cls.join(' ')}"${data} contenteditable="false"><hr></div>`;
    return `<div class="${cls.join(' ')}"${data}>${innerOf(b)}</div>`;
  }
  const innerOf = (b) => { const inner = htmlOf(runsOf(b.h)); return !inner || inner.endsWith('<br>') ? `${inner}<br>` : inner; };
  function renderDoc() {
    if (!ed.root) return;
    ed.renders = (ed.renders || 0) + 1;
    reindex();
    computeHidden();
    const b = ed.blocks;
    const parts = [];
    let n = 0;
    for (let i = 0; i < b.length; i += 1) {
      const x = b[i];
      if (x.t === 'todo' && !(i > 0 && b[i - 1].t === 'todo')) {
        const [s, e] = groupRange(b, i);
        const t = doneTail(b, s, e);
        if (t <= e) {
          const tail = b.slice(t, e + 1);
          const folded = tail.every((y) => y.f);
          const shown = tail.filter((y) => !ed.filtered.has(y.id));
          if (shown.length || (folded && !ed.search)) {
            const bar = `<div class="mm-donebar${folded ? ' is-folded' : ''}" contenteditable="false" data-bar="${b[t].id}" role="button" tabindex="-1" aria-expanded="${!folded}">`
              + `<span>已完成${tail.length}项</span><i>${folded ? '展开' : '收起'}</i></div>`;
            for (let k = i; k <= e; k += 1) {
              if (k === t) parts.push(bar);
              parts.push(blockHtml(b[k], {}));
            }
            i = e;
            continue;
          }
        }
      }
      n = x.t === 'ol' ? (i > 0 && b[i - 1].t === 'ol' ? n + 1 : 1) : 0;
      parts.push(blockHtml(x, { n }));
    }
    ed.rendering = true;
    ed.root.innerHTML = parts.join('');
    if (ed.mo) ed.mo.takeRecords();
    ed.rendering = false;
    ed.dirtyIds.clear();
    ed.structDirty = false;
    ed.root.classList.toggle('is-blank', b.length === 1 && !textOf(b[0]));
    measureLong();
    layout();
    tocSoon();
    if (ed.search) highlightSoon();
  }
  // 只重画一段（打字时浏览器改出了不规范的写法）
  function rerenderBlock(id) {
    const el = blockEl(id);
    const b = blockOf(id);
    if (!el || !b || b.t === 'hr') return;
    ed.rendering = true;
    el.innerHTML = innerOf(b);
    if (ed.mo) ed.mo.takeRecords();
    ed.rendering = false;
  }
  function measureLong() {
    ed.long = new Set();
    const els = $$('.mm-todo', ed.root).filter((el) => !el.classList.contains('is-hidden'));
    if (!els.length) return;
    const lh = parseFloat(getComputedStyle(els[0]).lineHeight) || 26;
    // 先全部量（收起的也量得到全高），再一起改，免得每改一次就重新排一次版
    const heights = els.map((el) => el.scrollHeight);
    els.forEach((el, i) => { if (heights[i] > lh * LONG_LINES + 12) ed.long.add(el.dataset.id); });
    els.forEach((el) => el.classList.toggle('is-clamp', ed.long.has(el.dataset.id) && !ed.expanded.has(el.dataset.id)));
  }

  // ---------------- 正文上面一层：勾选框、复制、拖动把手、展开全部、日期和班级小牌 ----------------
  function layoutSoon() { if (!ed.layoutReq) ed.layoutReq = requestAnimationFrame(() => { ed.layoutReq = 0; layout(); }); }
  function control(key, make, used) {
    let n = ed.ctl.get(key);
    if (!n) { n = make(); ed.ctl.set(key, n); ed.ov.appendChild(n); }
    used.add(key);
    return n;
  }
  const mkBtn = (cls, html, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; if (label) b.setAttribute('aria-label', label); b.tabIndex = -1; return b; };
  function layout() {
    if (!ed.ov || !ed.root || !ed.root.isConnected || ed.view.hidden) return;
    const used = new Set();
    const els = $$('.mm-b', ed.root).filter((el) => !el.classList.contains('is-hidden'));
    const items = els.map((el) => ({ el, b: blockOf(el.dataset.id) })).filter((x) => x.b);
    // 第一遍：标题上的小牌——先填好字（只写），再一起量宽（只读），再一起改标题右边的留白（只写）
    const chips = [];
    items.forEach(({ el, b }) => {
      if (!isHead(b.t) || (!b.date && !b.k)) { if (el.style.paddingRight) el.style.paddingRight = ''; return; }
      const chip = control(`${b.id}:chip`, () => mkBtn('mm-chip', ''), used);
      let html;
      if (b.date) {
        const c = dateChip(b.date);
        chip.className = `mm-chip is-date${c.off ? ' is-off' : ''}`;
        chip.dataset.chipDate = b.date;
        delete chip.dataset.chipClass;
        chip.style.removeProperty('--c');
        chip.style.removeProperty('--s');
        html = `${I.calendar}<span>${esc(c.text)}</span>`;
        chip.title = c.tip;
      } else {
        const c = classChip(b.k);
        chip.className = 'mm-chip is-class';
        chip.dataset.chipClass = b.k;
        chip.dataset.chipDay = c.key || '';
        delete chip.dataset.chipDate;
        chip.style.setProperty('--c', c.color[0]);
        chip.style.setProperty('--s', c.color[1]);
        html = `${I.clock}<span>${esc(c.text)}</span>`;
        chip.title = c.tip;
      }
      if (chip.innerHTML !== html) chip.innerHTML = html;
      chips.push({ el, chip });
    });
    const widths = chips.map((x) => x.chip.offsetWidth);
    chips.forEach((x, i) => { const want = `${Math.ceil(widths[i]) + 16}px`; if (x.el.style.paddingRight !== want) x.el.style.paddingRight = want; });
    // 第二遍：先把每段的位置一起量出来（只读），再一起写
    const narrow = ed.paper.clientWidth < 520;
    const geo = items.map(({ el, b }) => {
      let lh = ed.lineH.get(b.t);
      if (!lh) { const cs = getComputedStyle(el); lh = { lh: parseFloat(cs.lineHeight) || 26, pt: parseFloat(cs.paddingTop) || 0 }; ed.lineH.set(b.t, lh); }
      return { el, b, top: el.offsetTop, h: el.offsetHeight, left: el.offsetLeft, width: el.offsetWidth, lh: lh.lh, pt: lh.pt, clamped: el.classList.contains('is-clamp') };
    });
    const chipH = chips.map((x) => x.chip.offsetHeight);
    geo.forEach(({ b, top, h, left, width, lh, pt, clamped }) => {
      const right = left + width;
      if (b.t !== 'todo') return;
      const ck = control(`${b.id}:ck`, () => mkBtn('mm-ck', I.copied), used);
      ck.dataset.ck = b.id;
      ck.style.top = `${top + pt + (lh - 22) / 2}px`;
      ck.style.left = `${left + 2}px`;
      ck.setAttribute('aria-pressed', String(Boolean(b.c)));
      ck.setAttribute('aria-label', b.c ? '标为未完成' : '标为已完成');
      ck.title = b.c ? `已完成${b.d ? `（${md(new Date(b.d))} ${hm(b.d)}）` : ''}，点一下改回未完成` : '标为已完成';
      const cp = control(`${b.id}:cp`, () => mkBtn('mm-cp', I.copy, '复制这一项'), used);
      cp.dataset.cp = b.id;
      cp.title = '复制这一项的文字';
      cp.style.top = `${top + pt + (lh - 26) / 2}px`;
      cp.style.left = `${right - 30}px`;
      if (!b.c && !ed.search && !ed.readonly) {
        const gr = control(`${b.id}:gr`, () => mkBtn('mm-grip', I.grip, '拖动调整顺序'), used);
        gr.dataset.grip = b.id;
        gr.title = '按住拖动，调整顺序（也可以按 ⌥⇧↑／↓）';
        gr.style.top = `${top + pt + (lh - 24) / 2}px`;
        gr.style.left = `${left - (narrow ? 20 : 26)}px`;
      }
      if (ed.long.has(b.id)) {
        const mo = control(`${b.id}:more`, () => mkBtn('mm-more', ''), used);
        mo.dataset.more = b.id;
        const label = clamped ? '展开全部' : '收起';
        if (mo.textContent !== label) mo.textContent = label;
        mo.style.top = `${top + h - 24}px`;
        mo.style.left = `${right - 96}px`;
      }
    });
    const geoOf = new Map(geo.map((g) => [g.el, g]));
    chips.forEach((x, i) => {
      const g = geoOf.get(x.el);
      if (!g) return;
      x.chip.style.top = `${g.top + g.pt + (g.lh - chipH[i]) / 2}px`;
      x.chip.style.left = `${g.left + g.width - widths[i] - 4}px`;
    });
    for (const [key, n] of ed.ctl) if (!used.has(key)) { n.remove(); ed.ctl.delete(key); }
    ed.ov.style.height = `${ed.root.offsetTop + ed.root.offsetHeight}px`;
  }

  // ---------------- 读回浏览器改过的正文 ----------------
  function noteMutation(r) {
    if (ed.rendering) return;
    const t = r.target;
    if (t === ed.root) { ed.structDirty = true; return; }
    const el = (t.nodeType === 1 ? t : t.parentNode);
    const block = el && el.closest ? el.closest('.mm-b') : null;
    if (!block || block.parentNode !== ed.root) { ed.structDirty = true; return; }
    ed.dirtyIds.add(block.dataset.id);
  }
  function parseAll() {
    const out = [];
    const seen = new Set();
    let carry = null;
    let messy = false;
    Array.from(ed.root.childNodes).forEach((node) => {
      if (node.nodeType === 1 && node.classList.contains('mm-donebar')) return;
      if (isBlockEl(node)) {
        let id = node.dataset.id;
        const old = blockOf(id);
        if (seen.has(id) || !old) { id = bid(); messy = true; }
        seen.add(id);
        const type = old ? old.t : (TYPES.includes(node.dataset.type) ? node.dataset.type : 'p');
        if (type === 'hr') { out.push(old || newBlock('hr')); return; }
        let runs = domRuns(node);
        if (carry) { runs = concatRuns(carry, runs); carry = null; messy = true; }
        out.push({ ...(old || { t: type }), id, h: htmlOf(runs) });
        return;
      }
      const runs = node.nodeType === 3 ? normRuns([{ t: node.data.replace(/ /g, ' ') }]) : node.nodeType === 1 ? domRuns(node) : [];
      messy = true;
      if (!plain(runs)) return;
      const last = out[out.length - 1];
      if (last && last.t !== 'hr') out[out.length - 1] = { ...last, h: htmlOf(concatRuns(runsOf(last.h), runs)) };
      else carry = concatRuns(carry || [], runs);
    });
    if (carry) out.push(newBlock('p', htmlOf(carry)));
    if (!out.length) { out.push(newBlock('p')); messy = true; }
    // 浏览器删掉的、被收起看不见的段落不会出现在正文里：只有看得见的段落才可能被删，看不见的照旧留着
    ed.blocks.forEach((b, i) => {
      if (seen.has(b.id) || !ed.hidden.has(b.id)) return;
      let at = out.length;
      for (let k = i - 1; k >= 0; k -= 1) { const j = out.findIndex((x) => x.id === ed.blocks[k].id); if (j >= 0) { at = j + 1; break; } }
      out.splice(at, 0, b);
      seen.add(b.id);
    });
    return { next: out, messy };
  }
  function syncDom(kind = 'type') {
    if (!ed.root || !ed.memo || ed.readonly) return false;
    if (ed.mo) ed.mo.takeRecords().forEach(noteMutation);
    if (!ed.structDirty && !ed.dirtyIds.size) return false;
    const before = ed.blocks;
    let next = before;
    let messy = false;
    let caretBlock = '';
    if (!ed.structDirty) {
      for (const id of ed.dirtyIds) {
        const i = idx(id);
        const el = blockEl(id);
        if (i < 0 || !el) { ed.structDirty = true; break; }
        const b = next[i];
        if (b.t === 'hr') continue;
        const h = htmlOf(domRuns(el));
        if (h !== b.h) { if (next === before) next = before.slice(); next[i] = { ...b, h }; caretBlock = id; }
        if (el.innerHTML !== innerOf(next[i])) messy = true;
      }
    }
    if (ed.structDirty) ({ next, messy } = parseAll());
    ed.dirtyIds.clear();
    ed.structDirty = false;
    if (next === before) return false;
    const changedIt = next.length !== before.length || next.some((b, i) => b !== before[i]);
    if (!changedIt) return false;
    const sel = getSel();
    record(kind, caretBlock || (sel && sel.focus.id) || '', before, ed.selBefore);
    ed.blocks = next;
    reindex();
    afterChange();
    if (messy && !ed.composing) {
      if (next.length !== before.length || next.some((b, i) => !before[i] || b.id !== before[i].id)) renderDoc();
      else next.forEach((b, i) => { if (b !== before[i]) rerenderBlock(b.id); });
      if (sel) setSel(sel, { scroll: false });
    } else {
      ed.root.classList.toggle('is-blank', next.length === 1 && !textOf(next[0]));
      layoutSoon();
    }
    if (kind === 'type' && sel && sel.collapsed) autoFormat(sel.focus);
    return true;
  }
  // 段首打 “- ”“1. ”“[] ”“# ” 等自动变成列表、清单、标题（单独一步，撤销一下就回到原样）
  const AUTO = [[/^[-*•·]\s$/, 'ul'], [/^\d{1,3}[.、．]\s$/, 'ol'], [/^(\[\s?\]|【\s?】)\s$/, 'todo'], [/^#\s$/, 'h1'], [/^##\s$/, 'h2'], [/^###\s$/, 'h3']];
  function autoFormat(p) {
    const i = idx(p.id);
    const b = ed.blocks[i];
    if (!b || b.t !== 'p') return;
    const text = textOf(b);
    for (const [re, type] of AUTO) {
      const m = re.exec(text.slice(0, p.off));
      if (!m || m[0].length !== p.off) continue;
      const rest = sliceRuns(runsOf(b.h), p.off, Infinity);
      const next = ed.blocks.slice();
      next[i] = { id: b.id, t: type, h: htmlOf(rest) };
      commit('format', next, caretAt(point(b.id, 0)));
      return;
    }
  }

  // ---------------- 操作历史（撤销、恢复） ----------------
  function hist() {
    const id = ed.memo ? ed.memo.id : '';
    let h = histories.get(id);
    if (!h) { h = { undo: [], redo: [], kind: '', at: 0, start: 0, block: '' }; histories.set(id, h); }
    return h;
  }
  function record(kind, blockId, prevBlocks, prevSel) {
    const h = hist();
    const now = Date.now();
    const merge = kind === 'type' && h.kind === 'type' && h.block === blockId && now - h.at < 1500 && now - h.start < 5000 && h.undo.length > 0;
    if (!merge) {
      h.undo.push({ blocks: prevBlocks, sel: prevSel || null });
      if (h.undo.length > HISTORY_MAX) h.undo.shift();
      h.start = now;
    }
    h.redo = [];
    h.kind = kind;
    h.at = now;
    h.block = blockId;
  }
  function undo() {
    if (!ed.memo || ed.readonly) return;
    syncDom('type');
    const h = hist();
    const e = h.undo.pop();
    if (!e) { toast('没有可以撤销的了'); return; }
    h.redo.push({ blocks: ed.blocks, sel: getSel() || ed.sel });
    h.kind = '';
    ed.blocks = e.blocks;
    renderDoc();
    if (e.sel) setSel(e.sel);
    afterChange();
    paintUndo();
  }
  function redo() {
    if (!ed.memo || ed.readonly) return;
    syncDom('type');
    const h = hist();
    const e = h.redo.pop();
    if (!e) { toast('没有可以恢复的了'); return; }
    h.undo.push({ blocks: ed.blocks, sel: getSel() || ed.sel });
    h.kind = '';
    ed.blocks = e.blocks;
    renderDoc();
    if (e.sel) setSel(e.sel);
    afterChange();
    paintUndo();
  }
  function paintUndo() {
    if (!ed.view) return;
    const h = ed.memo ? hist() : { undo: [], redo: [] };
    const u = $('[data-mm-cmd="undo"]', ed.view);
    const r = $('[data-mm-cmd="redo"]', ed.view);
    if (u) u.disabled = !h.undo.length || ed.readonly;
    if (r) r.disabled = !h.redo.length || ed.readonly;
  }

  // ---------------- 改数据的操作（每个都是一步，可以撤销） ----------------
  function afterChange() {
    if (!ed.memo) return;
    ed.memo.blocks = ed.blocks;
    touch(ed.memo);
    ed.lastKey = Date.now();
    wcSoon();
    paintUndo();
    tocSoon();
    if (ed.search) highlightSoon();
    const bytes = utf8len(JSON.stringify(ed.blocks));
    const warn = $('[data-mm-size]', ed.view);
    if (warn) { warn.hidden = bytes < WARN_BYTES; warn.textContent = bytes >= MAX_BYTES ? '这篇已经超过512KB，存不到云端了，请把一部分剪到新笔记里。' : '这篇快到512KB的上限了，可以分成两篇。'; }
  }
  function commit(kind, next, sel, opts = {}) {
    const prev = ed.blocks;
    record(kind, (sel && sel.focus && sel.focus.id) || '', prev, opts.prevSel || ed.selBefore || ed.sel);
    ed.blocks = next;
    renderDoc();
    if (sel) setSel(sel, { focus: opts.focus !== false });
    ed.selBefore = getSel() || sel;
    afterChange();
  }
  const replaceAt = (blocks, i, list) => blocks.slice(0, i).concat(list, blocks.slice(i + 1));
  const toPara = (b) => ({ id: b.id, t: 'p', h: b.h });
  function hint(text) { toast(text, null, 3500); }
  function deleteSelection(blocks, sel) {
    const [a, b] = ordered(sel);
    const i = idx(a.id, blocks);
    const j = idx(b.id, blocks);
    if (i < 0 || j < 0) return null;
    if (i === j) {
      const x = blocks[i];
      if (x.t === 'hr') return { blocks: blocks.length > 1 ? blocks.filter((y, n) => n !== i) : [newBlock('p')], sel: caretAt(point((blocks[i + 1] || blocks[i - 1] || {}).id, 0)) };
      return { blocks: replaceAt(blocks, i, [{ ...x, h: htmlOf(deleteRuns(runsOf(x.h), a.off, b.off)) }]), sel: caretAt(a) };
    }
    for (let k = i; k <= j; k += 1) if (ed.hidden.has(blocks[k].id)) return null;   // 收起、滤掉的段落在里面：不删（看不见的不能被顺手删掉）
    const first = blocks[i];
    const last = blocks[j];
    let merged;
    let caret;
    if (first.t === 'hr' && last.t === 'hr') { merged = newBlock('p'); caret = point(merged.id, 0); }
    else if (first.t === 'hr') { merged = { ...last, h: htmlOf(sliceRuns(runsOf(last.h), b.off, Infinity)) }; caret = point(last.id, 0); }
    else if (last.t === 'hr') { merged = { ...first, h: htmlOf(sliceRuns(runsOf(first.h), 0, a.off)) }; caret = point(first.id, a.off); }
    else { merged = { ...first, h: htmlOf(concatRuns(sliceRuns(runsOf(first.h), 0, a.off), sliceRuns(runsOf(last.h), b.off, Infinity))) }; caret = point(first.id, a.off); }
    return { blocks: blocks.slice(0, i).concat([merged], blocks.slice(j + 1)), sel: caretAt(caret) };
  }
  // 选中的字数：和复制出来的文字一致（selectedText），分隔线不算；整段选中的用缓存，只选了一部分的数那一截
  function selectionWords(sel) {
    const [a, b] = ordered(sel);
    const i = idx(a.id);
    const j = idx(b.id);
    if (i < 0 || j < 0) return 0;
    let words = 0;
    for (let k = i; k <= j; k += 1) {
      const x = ed.blocks[k];
      if (x.t === 'hr') continue;
      const text = textOf(x);
      const from = k === i ? a.off : 0;
      const to = k === j ? b.off : text.length;
      words += from === 0 && to >= text.length ? blockStats(x).words : wordStats(text.slice(from, to)).words;
    }
    return words;
  }
  function selectedText(sel) {
    const [a, b] = ordered(sel);
    const i = idx(a.id);
    const j = idx(b.id);
    if (i < 0 || j < 0) return '';
    return ed.blocks.slice(i, j + 1).map((x, n) => {
      if (x.t === 'hr') return '———';
      const runs = runsOf(x.h);
      return plain(sliceRuns(runs, n === 0 ? a.off : 0, i + n === j ? b.off : Infinity));
    }).join('\n');
  }
  function splitAtSel() {
    let sel = getSel();
    if (!sel) return;
    let blocks = ed.blocks;
    if (!sel.collapsed) {
      const r = deleteSelection(blocks, sel);
      if (!r) { hint('选中的范围里有收起的内容，先展开再改。'); return; }
      blocks = r.blocks;
      sel = r.sel;
    }
    const i = idx(sel.focus.id, blocks);
    const b = blocks[i];
    if (!b) return;
    if (b.t === 'hr') { const nb = newBlock('p'); commit('split', blocks.slice(0, i + 1).concat([nb], blocks.slice(i + 1)), caretAt(point(nb.id, 0))); return; }
    const runs = runsOf(b.h);
    const len = runsLen(runs);
    const off = Math.min(sel.focus.off, len);
    if (isList(b.t) && len === 0) { commit('split', replaceAt(blocks, i, [toPara(b)]), caretAt(point(b.id, 0))); return; }
    if (b.t === 'p' && plain(runs).trim() === '---') {
      const nb = newBlock('p');
      commit('split', replaceAt(blocks, i, [{ id: b.id, t: 'hr', h: '' }, nb]), caretAt(point(nb.id, 0)));
      return;
    }
    if (isHead(b.t) && off === 0 && len > 0) {
      const nb = newBlock('p');
      commit('split', blocks.slice(0, i).concat([nb], blocks.slice(i)), caretAt(point(b.id, 0)));
      return;
    }
    const left = sliceRuns(runs, 0, off);
    const right = sliceRuns(runs, off, len);
    const nb = newBlock(isHead(b.t) ? 'p' : b.t, htmlOf(right));
    commit('split', replaceAt(blocks, i, [{ ...b, h: htmlOf(left) }, nb]), caretAt(point(nb.id, 0)));
  }
  function backspaceAtStart(sel) {
    const blocks = ed.blocks;
    const i = idx(sel.focus.id);
    const b = blocks[i];
    if (!b) return;
    if (b.t !== 'p' && b.t !== 'hr') { commit('format', replaceAt(blocks, i, [toPara(b)]), caretAt(point(b.id, 0))); return; }
    let k = i - 1;
    while (k >= 0 && ed.hidden.has(blocks[k].id)) k -= 1;
    if (k < 0) return;
    const prev = blocks[k];
    if (prev.t === 'hr') { commit('delete', blocks.filter((x, n) => n !== k), caretAt(point(b.id, 0))); return; }
    if (!textOf(prev) && prev.t === 'p') { commit('delete', blocks.filter((x, n) => n !== k), caretAt(point(b.id, 0))); return; }
    const off = runsLen(runsOf(prev.h));
    const next = blocks.slice();
    next[k] = { ...prev, h: htmlOf(concatRuns(runsOf(prev.h), runsOf(b.h))) };
    next.splice(i, 1);
    commit('merge', next, caretAt(point(prev.id, off)));
  }
  function deleteAtEnd(sel) {
    const blocks = ed.blocks;
    const i = idx(sel.focus.id);
    const b = blocks[i];
    if (!b) return;
    let k = i + 1;
    while (k < blocks.length && ed.hidden.has(blocks[k].id)) k += 1;
    if (k >= blocks.length) return;
    const nx = blocks[k];
    if (nx.t === 'hr') { commit('delete', blocks.filter((x, n) => n !== k), caretAt(sel.focus)); return; }
    if (!textOf(b) && b.t === 'p') { commit('delete', blocks.filter((x, n) => n !== i), caretAt(point(nx.id, 0))); return; }
    const off = runsLen(runsOf(b.h));
    const next = blocks.slice();
    next[i] = { ...b, h: htmlOf(concatRuns(runsOf(b.h), runsOf(nx.h))) };
    next.splice(k, 1);
    commit('merge', next, caretAt(point(b.id, off)));
  }
  function deleteSel() {
    const sel = getSel();
    if (!sel || sel.collapsed) return;
    const r = deleteSelection(ed.blocks, sel);
    if (!r) { hint('选中的范围里有收起的内容，先展开再删。'); return; }
    commit('delete', r.blocks, r.sel);
  }
  function insertText(text, kind = 'type') {
    let sel = getSel() || ed.sel;
    if (!sel) return;
    let blocks = ed.blocks;
    if (!sel.collapsed) {
      const r = deleteSelection(blocks, sel);
      if (!r) { hint('选中的范围里有收起的内容，先展开再改。'); return; }
      blocks = r.blocks;
      sel = r.sel;
    }
    let i = idx(sel.focus.id, blocks);
    let b = blocks[i];
    if (!b) return;
    if (b.t === 'hr') { const nb = newBlock('p'); blocks = blocks.slice(0, i + 1).concat([nb], blocks.slice(i + 1)); i += 1; b = nb; sel = caretAt(point(nb.id, 0)); }
    const off = Math.min(sel.focus.off, runsLen(runsOf(b.h)));
    const next = replaceAt(blocks, i, [{ ...b, h: htmlOf(insertRuns(runsOf(b.h), off, [{ t: text }])) }]);
    commit(kind, next, caretAt(point(b.id, off + text.length)));
  }
  function pasteText(raw) {
    const text = String(raw || '').replace(/\r\n?/g, '\n').replace(/ /g, ' ');
    if (!text) return;
    let sel = getSel() || ed.sel;
    if (!sel) return;
    let blocks = ed.blocks;
    if (!sel.collapsed) {
      const r = deleteSelection(blocks, sel);
      if (!r) { hint('选中的范围里有收起的内容，先展开再粘贴。'); return; }
      blocks = r.blocks;
      sel = r.sel;
    }
    let i = idx(sel.focus.id, blocks);
    let b = blocks[i];
    if (!b) return;
    if (b.t === 'hr') { const nb = newBlock('p'); blocks = blocks.slice(0, i + 1).concat([nb], blocks.slice(i + 1)); i += 1; b = nb; sel = caretAt(point(nb.id, 0)); }
    const runs = runsOf(b.h);
    const off = Math.min(sel.focus.off, runsLen(runs));
    const lines = text.split('\n');
    let next;
    let caret;
    if (lines.length === 1 || isList(b.t)) {
      // 一行，或者粘进清单、列表的一项：整段留在这一项里（多行就是一项里的几行）
      next = replaceAt(blocks, i, [{ ...b, h: htmlOf(insertRuns(runs, off, [{ t: text }])) }]);
      caret = point(b.id, off + text.length);
    } else {
      const left = sliceRuns(runs, 0, off);
      const right = sliceRuns(runs, off, Infinity);
      const first = { ...b, h: htmlOf(concatRuns(left, [{ t: lines[0] }])) };
      const middle = lines.slice(1, -1).map((line) => newBlock('p', htmlOf([{ t: line }])));
      const tail = lines[lines.length - 1];
      const last = newBlock('p', htmlOf(concatRuns([{ t: tail }], right)));
      next = replaceAt(blocks, i, [first, ...middle, last]);
      caret = point(last.id, tail.length);
    }
    commit('paste', next, caretAt(caret));
    if (utf8len(JSON.stringify(ed.blocks)) > MAX_BYTES) hint('这篇超过512KB了，存不到云端：请把一部分剪到新笔记里。');
  }
  function toggleCheck(id) {
    if (ed.readonly) return;
    syncDom('type');
    const blocks = ed.blocks;
    const i = idx(id);
    const b = blocks[i];
    if (!b || b.t !== 'todo') return;
    const [s, e] = groupRange(blocks, i);
    let next;
    if (b.c) {
      const nb = { id: b.id, t: 'todo', h: b.h };
      const rest = blocks.slice(s, e + 1).filter((x) => x.id !== id);
      next = blocks.slice(0, s).concat(rest.filter((x) => !x.c), [nb], rest.filter((x) => x.c), blocks.slice(e + 1));
    } else {
      const folded = (() => { const t = doneTail(blocks, s, e); return t <= e && blocks.slice(t, e + 1).every((x) => x.f); })();
      const nb = { ...b, c: 1, d: Date.now() };
      if (folded) nb.f = 1;
      next = sortGroup(replaceAt(blocks, i, [nb]), s, e);
    }
    const sel = getSel() || ed.sel;
    flip(() => commit('check', next, sel, { focus: document.activeElement === ed.root }));
  }
  function toggleFold(firstDoneId) {
    syncDom('type');
    const blocks = ed.blocks;
    const i = idx(firstDoneId);
    const g = groupRange(blocks, i);
    if (!g) return;
    const [s, e] = g;
    const t = doneTail(blocks, s, e);
    if (t > e) return;
    const fold = !blocks.slice(t, e + 1).every((x) => x.f);
    const next = blocks.map((x, n) => {
      if (n < t || n > e) return x;
      if (fold) return { ...x, f: 1 };
      const y = { ...x };
      delete y.f;
      return y;
    });
    let sel = getSel() || ed.sel;
    if (sel && fold) { const k = idx(sel.focus.id); if (k >= t && k <= e) sel = null; }
    commit('fold', next, sel, { focus: false });
  }
  function selRange() {
    const sel = getSel() || ed.sel;
    if (!sel) return null;
    const [a, b] = ordered(sel);
    return { sel, a, b, i: idx(a.id), j: idx(b.id) };
  }
  function setType(type) {
    if (ed.readonly) return;
    syncDom('type');
    const r = selRange();
    if (!r || r.i < 0) return;
    const next = ed.blocks.map((x, n) => {
      if (n < r.i || n > r.j || x.t === 'hr' || ed.hidden.has(x.id) || x.t === type) return x;
      const out = { id: x.id, t: type, h: x.h };
      if (isHead(type) && x.date) out.date = x.date;
      if (isHead(type) && x.k) out.k = x.k;
      return out;
    });
    commit('format', next, r.sel);
  }
  function toggleChecklist() {
    const r = selRange();
    if (!r || r.i < 0) return;
    const all = ed.blocks.slice(r.i, r.j + 1).filter((x) => x.t !== 'hr').every((x) => x.t === 'todo');
    setType(all ? 'p' : 'todo');
  }
  function toggleMark(key, value) {
    if (ed.readonly) return;
    syncDom('type');
    const r = selRange();
    if (!r || r.i < 0) return;
    if (r.sel.collapsed) { hint('先选中要改的文字。'); return; }
    const ranges = [];
    for (let k = r.i; k <= r.j; k += 1) {
      const x = ed.blocks[k];
      if (x.t === 'hr') continue;
      const len = runsLen(runsOf(x.h));
      const s = k === r.i ? r.a.off : 0;
      const e = k === r.j ? r.b.off : len;
      if (s < e) ranges.push([k, s, e]);
    }
    if (!ranges.length) return;
    const on = value !== undefined ? Boolean(value) : !ranges.every(([k, s, e]) => allMarked(runsOf(ed.blocks[k].h), s, e, key));
    const next = ed.blocks.slice();
    ranges.forEach(([k, s, e]) => { next[k] = { ...next[k], h: htmlOf(markRuns(runsOf(next[k].h), s, e, key, on ? (key === 'a' ? value : 1) : 0)) }; });
    commit('format', next, r.sel);
  }
  function moveBlock(dir) {
    if (ed.readonly) return;
    syncDom('type');
    const sel = getSel() || ed.sel;
    if (!sel) return;
    const i = idx(sel.focus.id);
    if (i < 0) return;
    let k = i + dir;
    while (k >= 0 && k < ed.blocks.length && ed.hidden.has(ed.blocks[k].id)) k += dir;
    if (k < 0 || k >= ed.blocks.length) return;
    const next = ed.blocks.slice();
    const [b] = next.splice(i, 1);
    next.splice(k, 0, b);
    flip(() => commit('move', next, sel));
  }
  // 拖动：把一项放到 beforeId 前面（null＝最后）；落在一组已完成的里面时，放到这一组未完成的末尾
  function moveTo(id, beforeId) {
    syncDom('type');
    const blocks = ed.blocks.slice();
    const i = idx(id);
    if (i < 0) return;
    const [b] = blocks.splice(i, 1);
    let at = beforeId ? blocks.findIndex((x) => x.id === beforeId) : blocks.length;
    if (at < 0) at = blocks.length;
    const prev = blocks[at - 1];
    const nxt = blocks[at];
    if (b.t === 'todo' && !b.c && nxt && nxt.t === 'todo' && nxt.c && prev && prev.t === 'todo') {
      let k = at;
      while (k > 0 && blocks[k - 1].t === 'todo' && blocks[k - 1].c) k -= 1;
      at = k;
    }
    blocks.splice(at, 0, b);
    if (blocks.every((x, n) => x === ed.blocks[n])) return;
    const sel = getSel() || ed.sel;
    flip(() => commit('move', blocks, sel, { focus: false }));
  }
  function insertBlocks(list, opts = {}) {
    if (ed.readonly) return;
    syncDom('type');
    const sel = getSel() || ed.sel;
    const next = ed.blocks.slice();
    let at = opts.at;
    if (at == null) {
      const i = sel ? idx(sel.focus.id) : -1;
      if (i < 0) at = next.length;
      else if (next[i].t === 'p' && !textOf(next[i]) && opts.replaceEmpty !== false) { next.splice(i, 1); at = i; }
      else at = i + 1;
    }
    next.splice(at, 0, ...list);
    const target = opts.caret || list[list.length - 1];
    commit('insert', next, caretAt(point(target.id, runsLen(runsOf(target.h)))));
    if (opts.flash) flash(opts.flash);
  }
  function flip(fn) {
    if (!ed.root || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { fn(); return; }
    const before = new Map();
    $$('.mm-b', ed.root).forEach((el) => before.set(el.dataset.id, el.getBoundingClientRect().top));
    fn();
    $$('.mm-b', ed.root).forEach((el) => {
      const t0 = before.get(el.dataset.id);
      if (t0 == null || !el.animate) return;
      const dy = t0 - el.getBoundingClientRect().top;
      if (Math.abs(dy) > 2) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.7,.3,1)' });
    });
  }
  function flash(id) {
    const el = blockEl(id);
    if (!el) return;
    el.classList.remove('is-flash');
    void el.offsetWidth;
    el.classList.add('is-flash');
    setTimeout(() => el.classList.remove('is-flash'), 1800);
  }

  // ---------------- 键盘和输入 ----------------
  function wireEditor() {
    const root = ed.root;
    ed.mo = new MutationObserver((records) => { if (!ed.rendering) records.forEach(noteMutation); });
    ed.mo.observe(root, { childList: true, characterData: true, subtree: true });
    root.addEventListener('compositionstart', () => { ed.composing = true; });
    root.addEventListener('compositionend', () => {
      ed.composing = false;
      ed.compEnd = Date.now();
      setTimeout(() => {
        syncDom('type');
        if (S.deferred.size) { const list = Array.from(S.deferred.values()); S.deferred.clear(); exclusive(() => mergeRemote({ memos: list, gone: [] }).then((c) => { if (c) refreshAll(); })); }
        if (S.switching.size) Array.from(S.switching.keys()).forEach((id) => switchLater(id, 950));   // 拼完、停笔约 1 秒再换成后台那一份
      }, 0);
    });
    root.addEventListener('input', (event) => { ed.lastKey = Date.now(); if (ed.composing || event.isComposing) return; syncDom('type'); });
    root.addEventListener('beforeinput', (event) => {
      if (ed.readonly) { event.preventDefault(); return; }
      const t = event.inputType || '';
      if (t === 'historyUndo') { event.preventDefault(); undo(); return; }
      if (t === 'historyRedo') { event.preventDefault(); redo(); return; }
      if (ed.composing || event.isComposing) return;
      const sel = getSel();
      if (!sel) return;
      ed.selBefore = sel;
      const cross = sel.anchor.id !== sel.focus.id;
      if (t === 'insertParagraph') { event.preventDefault(); syncDom('type'); splitAtSel(); return; }
      if (t === 'insertLineBreak') { event.preventDefault(); syncDom('type'); insertText('\n', 'split'); return; }
      if (t === 'insertFromPaste' || t === 'insertFromPasteAsQuotation' || t === 'insertFromDrop' || t === 'deleteByDrag' || t === 'insertFromYank') { event.preventDefault(); return; }
      if (t.startsWith('format')) {
        event.preventDefault();
        if (t === 'formatBold') toggleMark('b');
        else if (t === 'formatItalic') toggleMark('i');
        return;
      }
      if (t === 'insertText' || t === 'insertReplacementText') {
        const block = blockOf(sel.focus.id);
        if (cross || (block && block.t === 'hr')) {
          event.preventDefault();
          syncDom('type');
          const data = event.data != null ? event.data : event.dataTransfer ? event.dataTransfer.getData('text/plain') : '';
          if (data) insertText(data, 'type'); else deleteSel();
        }
        return;
      }
      if (t.startsWith('delete')) {
        if (cross) { event.preventDefault(); syncDom('type'); deleteSel(); return; }
        if (!sel.collapsed) return;
        const b = blockOf(sel.focus.id);
        if (!b) return;
        const backward = /Backward/.test(t) || t === 'deleteContent';
        if (b.t === 'hr') { event.preventDefault(); syncDom('type'); commit('delete', ed.blocks.length > 1 ? ed.blocks.filter((x) => x.id !== b.id) : [newBlock('p')], caretAt(point((visibleNear(b.id, 1) || {}).id || '', 0))); return; }
        if (backward && sel.focus.off === 0) { event.preventDefault(); syncDom('type'); backspaceAtStart(sel); return; }
        if (!backward && sel.focus.off >= runsLen(runsOf(b.h))) { event.preventDefault(); syncDom('type'); deleteAtEnd(sel); }
      }
    });
    root.addEventListener('keydown', (event) => {
      if (event.isComposing || event.keyCode === 229) {
        // 输入法开始拼写时，选中的范围跨了几段：先按这里的规则删掉，免得浏览器自己合并出乱的结构
        const sel = getSel();
        if (sel && !sel.collapsed && sel.anchor.id !== sel.focus.id && !ed.composing) { syncDom('type'); deleteSel(); }
        return;
      }
      const key = event.key || '';
      const lower = key.toLowerCase();
      const mod = IS_MAC ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
      if (key === 'Enter' && Date.now() - ed.compEnd < 40 && !mod) { event.preventDefault(); return; }   // 有的浏览器输入法确认时多送一个回车
      if (mod && !event.altKey && lower === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
      if (!IS_MAC && event.ctrlKey && !event.shiftKey && lower === 'y') { event.preventDefault(); redo(); return; }
      if (mod && !event.shiftKey && !event.altKey && lower === 'b') { event.preventDefault(); toggleMark('b'); return; }
      if (mod && !event.shiftKey && !event.altKey && lower === 'i') { event.preventDefault(); toggleMark('i'); return; }
      if (mod && !event.shiftKey && !event.altKey && lower === 'k') { event.preventDefault(); askLink(); return; }
      if (mod && event.shiftKey && !event.altKey) {
        const map = { t: 'h1', h: 'h2', j: 'h3', b: 'p' };
        if (map[lower]) { event.preventDefault(); setType(map[lower]); return; }
        if (lower === 'l') { event.preventDefault(); toggleChecklist(); return; }
        if (lower === 'u') { event.preventDefault(); const sel = getSel(); if (sel) toggleCheck(sel.focus.id); return; }
        if (lower === 'e') { event.preventDefault(); toggleMark('m'); return; }
      }
      if (mod && key === 'Enter') { event.preventDefault(); const sel = getSel(); if (sel) toggleCheck(sel.focus.id); return; }
      if (event.altKey && event.shiftKey && (key === 'ArrowUp' || key === 'ArrowDown')) { event.preventDefault(); moveBlock(key === 'ArrowUp' ? -1 : 1); return; }
      if (key === 'Tab' && !mod && !event.altKey) { event.preventDefault(); insertText('\t', 'type'); }
    });
    root.addEventListener('paste', (event) => {
      event.preventDefault();
      if (ed.readonly) return;
      syncDom('type');
      const data = event.clipboardData || window.clipboardData;
      pasteText(data ? data.getData('text/plain') || data.getData('text') : '');
    });
    root.addEventListener('copy', (event) => {
      const sel = getSel();
      if (!sel || sel.collapsed || !event.clipboardData) return;
      syncDom('type');
      event.preventDefault();
      event.clipboardData.setData('text/plain', selectedText(sel));
    });
    root.addEventListener('cut', (event) => {
      const sel = getSel();
      if (!sel || sel.collapsed || !event.clipboardData) return;
      event.preventDefault();
      if (ed.readonly) return;
      syncDom('type');
      event.clipboardData.setData('text/plain', selectedText(sel));
      deleteSel();
    });
    root.addEventListener('dragstart', (event) => event.preventDefault());
    root.addEventListener('drop', (event) => event.preventDefault());
    root.addEventListener('click', (event) => {
      const bar = event.target.closest('.mm-donebar');
      if (bar) { toggleFold(bar.dataset.bar); return; }
      const a = event.target.closest('a[href]');
      if (a && (IS_MAC ? event.metaKey : event.ctrlKey)) { event.preventDefault(); window.open(a.getAttribute('href'), '_blank', 'noopener'); }
    });
    root.addEventListener('mousedown', (event) => { if (event.target.closest('.mm-donebar')) event.preventDefault(); });
    root.addEventListener('focusout', () => { syncDom('type'); });
    document.addEventListener('selectionchange', () => {
      if (!ed.root || !ed.view || ed.view.hidden || ed.composing) return;
      const s = window.getSelection();
      if (!s || !s.rangeCount || !ed.root.contains(s.anchorNode)) return;
      const sel = getSel();
      if (!sel) return;
      ed.sel = sel;
      ed.selBefore = sel;
      const id = sel.focus.id;
      // 长的清单项：光标进去时自动展开，离开时收回（点“展开全部”展开的不收）
      if (ed.autoOpen && ed.autoOpen !== id && sel.anchor.id !== ed.autoOpen) {
        const was = ed.autoOpen;
        ed.autoOpen = '';
        ed.expanded.delete(was);
        const el = blockEl(was);
        if (el && ed.long.has(was)) el.classList.add('is-clamp');
        layoutSoon();
      }
      if (ed.long.has(id) && !ed.expanded.has(id)) {
        ed.expanded.add(id);
        ed.autoOpen = id;
        const el = blockEl(id);
        if (el) el.classList.remove('is-clamp');
        layoutSoon();
      }
      paintStyleName();
    });
    // 选中、取消选中时更新“已选N字／共M字”（只改顶上那一行，不碰正文；输入法拼写中不动）
    document.addEventListener('selectionchange', () => { if (ed.view && !ed.view.hidden && ed.memo && !ed.composing) wcSoon(); });
    if (window.ResizeObserver) new ResizeObserver(() => { ed.lineH.clear(); layoutSoon(); }).observe(root);
    window.addEventListener('resize', () => { ed.lineH.clear(); layoutSoon(); });
    // 上面一层的按钮：不抢光标（mousedown 不让可编辑框失去焦点）
    ed.ov.addEventListener('mousedown', (event) => { if (event.target.closest('button')) event.preventDefault(); });
    ed.ov.addEventListener('click', (event) => {
      const ck = event.target.closest('[data-ck]');
      if (ck) { toggleCheck(ck.dataset.ck); return; }
      const cp = event.target.closest('[data-cp]');
      if (cp) { copyItem(cp.dataset.cp, cp); return; }
      const more = event.target.closest('[data-more]');
      if (more) {
        const id = more.dataset.more;
        if (ed.autoOpen === id) ed.autoOpen = '';
        if (ed.expanded.has(id)) ed.expanded.delete(id); else ed.expanded.add(id);
        const el = blockEl(id);
        if (el) el.classList.toggle('is-clamp', !ed.expanded.has(id));
        layoutSoon();
        return;
      }
      const chipDate = event.target.closest('[data-chip-date]');
      if (chipDate) { openPlannerDay(chipDate.dataset.chipDate); return; }
      const chipClass = event.target.closest('[data-chip-class]');
      if (chipClass) { if (chipClass.dataset.chipDay) openPlannerDay(chipClass.dataset.chipDay); else { close(); if (window.ClassLivePlanner) window.ClassLivePlanner.open('timetable'); } }
    });
    ed.ov.addEventListener('pointerdown', (event) => {
      const grip = event.target.closest('[data-grip]');
      if (!grip || ed.readonly) return;
      event.preventDefault();
      startDrag(grip.dataset.grip, event, grip);
    });
  }
  function copyItem(id, button) {
    const b = blockOf(id);
    if (!b) return;
    const text = textOf(b);
    const done = () => {
      button.innerHTML = I.copied;
      button.classList.add('is-copied');
      setTimeout(() => { button.innerHTML = I.copy; button.classList.remove('is-copied'); }, 1300);
      toast('已复制这一项的文字');
    };
    const fallback = () => {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (error) { ok = false; }
      area.remove();
      if (ok) done(); else toast('没能复制，请选中文字后按 ' + MOD + 'C');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }
  // 拖动排序（鼠标、手指都行）：按住把手上下拖，松开放到横线的位置
  function startDrag(id, event, grip) {
    syncDom('type');
    const el = blockEl(id);
    if (!el) return;
    const line = document.createElement('div');
    line.className = 'mm-dropline';
    ed.ov.appendChild(line);
    el.classList.add('is-dragging');
    ed.drag = { id, target: undefined, line, el };
    try { grip.setPointerCapture(event.pointerId); } catch (error) { /* 忽略 */ }
    const move = (e) => {
      const list = $$('.mm-b', ed.root).filter((x) => !x.classList.contains('is-hidden') && x !== el);
      let before = null;
      for (const x of list) { const r = x.getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { before = x; break; } }
      ed.drag.target = before ? before.dataset.id : null;
      const ref = before || list[list.length - 1];
      if (ref) line.style.top = `${before ? ref.offsetTop - 3 : ref.offsetTop + ref.offsetHeight + 1}px`;
      line.style.left = `${el.offsetLeft}px`;
      line.style.width = `${el.offsetWidth}px`;
      const box = ed.scroll.getBoundingClientRect();
      if (e.clientY < box.top + 40) ed.scroll.scrollTop -= 14; else if (e.clientY > box.bottom - 40) ed.scroll.scrollTop += 14;
    };
    const up = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', up);
      line.remove();
      el.classList.remove('is-dragging');
      const target = ed.drag && ed.drag.target;
      ed.drag = null;
      if (target !== undefined) moveTo(id, target);
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
    move(event);
  }

  // ---------------- 目录、本篇搜索 ----------------
  let tocTimer = 0;
  function tocSoon() { clearTimeout(tocTimer); tocTimer = setTimeout(paintToc, 250); }
  function paintToc() {
    const host = ed.view && $('[data-mm-toc]', ed.view);
    if (!host || host.hidden || !ed.memo) return;
    const b = ed.blocks;
    const heads = [];
    b.forEach((x, i) => {
      if (!isHead(x.t)) return;
      const end = sectionEnd(b, i);
      const todos = b.slice(i + 1, end).filter((y) => y.t === 'todo');
      heads.push({ x, open: todos.filter((y) => !y.c).length, all: todos.length });
    });
    host.innerHTML = `<div class="mm-toc-head"><b>目录</b><button type="button" class="mm-iconbtn" data-mm-cmd="toc" aria-label="收起目录" title="收起目录">${I.x}</button></div>`
      + (heads.length ? `<ol>${heads.map(({ x, open, all }) => `<li class="mm-toc-${x.t}${ed.search && ed.search.scope === x.id ? ' is-on' : ''}">
          <button type="button" class="mm-toc-go" data-toc-go="${x.id}" title="${esc(textOf(x))}">${esc(textOf(x).split('\n')[0] || '（空标题）')}${all ? `<small>${open ? `${open}／${all}` : '✓'}</small>` : ''}</button>
          ${x.t === 'h1' ? `<button type="button" class="mm-toc-find" data-toc-search="${x.id}" title="在这个标题下搜索" aria-label="在“${esc(textOf(x).slice(0, 30))}”下搜索">${I.search}</button>` : ''}</li>`).join('')}</ol>`
        : '<p class="mm-quiet">这篇还没有标题。把一行设成一级标题（文字样式，或在段首打“# ”），就会列在这里；一级标题旁边可以“在这个标题下搜索”。</p>');
  }
  function openSearch(scope) {
    if (!ed.memo) return;
    syncDom('type');
    ed.search = { scope: scope || null, q: (ed.search && ed.search.q) || '', hits: [], i: -1 };
    const bar = $('[data-mm-sbar]', ed.view);
    bar.hidden = false;
    const head = scope ? blockOf(scope) : null;
    $('[data-sb-scope]', bar).innerHTML = head ? `在“<b>${esc(textOf(head).split('\n')[0].slice(0, 40))}</b>”下搜索` : '在本篇里搜索';
    const input = $('[data-sb-q]', bar);
    input.value = ed.search.q;
    applySearch(true);
    input.focus();
    input.select();
    paintToc();
  }
  function closeSearch() {
    if (!ed.search) return;
    ed.search = null;
    ed.filtered = new Set();
    $('[data-mm-sbar]', ed.view).hidden = true;
    if (window.CSS && CSS.highlights) { CSS.highlights.delete('mm-hit'); CSS.highlights.delete('mm-hit-now'); }
    renderDoc();
    paintToc();
  }
  const fold = (s) => s.toLowerCase();
  function applySearch(scrollFirst) {
    const s = ed.search;
    if (!s) return;
    const q = fold(s.q.trim());
    const b = ed.blocks;
    const filtered = new Set();
    if (s.scope) {
      const i = idx(s.scope);
      if (i < 0) { closeSearch(); return; }
      const end = sectionEnd(b, i);
      b.forEach((x, n) => { if (n < i || n >= end) filtered.add(x.id); });
      if (q) {
        const match = (x) => fold(textOf(x)).includes(q);
        // 段落、清单项没命中就收起；标题下面有命中的标题照样显示，给命中的那几条一个出处
        const keep = new Set([s.scope]);
        for (let n = i + 1; n < end; n += 1) if (b[n].t !== 'hr' && !isHead(b[n].t) && match(b[n])) keep.add(b[n].id);
        for (let n = i + 1; n < end; n += 1) {
          if (!isHead(b[n].t)) continue;
          const e2 = sectionEnd(b, n);
          if (match(b[n]) || b.slice(n + 1, Math.min(e2, end)).some((y) => keep.has(y.id))) keep.add(b[n].id);
        }
        for (let n = i + 1; n < end; n += 1) if (!keep.has(b[n].id)) filtered.add(b[n].id);
      }
    }
    ed.filtered = filtered;
    renderDoc();
    highlight(scrollFirst);
  }
  let hlTimer = 0;
  function highlightSoon() { clearTimeout(hlTimer); hlTimer = setTimeout(() => highlight(false), 150); }
  function highlight(scrollFirst) {
    const s = ed.search;
    const count = $('[data-sb-count]', ed.view);
    if (!s) return;
    const q = fold(s.q.trim());
    const ranges = [];
    if (q) {
      $$('.mm-b', ed.root).forEach((el) => {
        if (el.classList.contains('is-hidden') || el.dataset.type === 'hr') return;
        const nodes = [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let n;
        let text = '';
        while ((n = walker.nextNode())) { nodes.push({ n, at: text.length }); text += n.data; }
        const low = fold(text);
        let k = low.indexOf(q);
        while (k >= 0) {
          const end = k + q.length;
          const a = nodes.findLast ? nodes.findLast((x) => x.at <= k) : nodes.filter((x) => x.at <= k).pop();
          const z = nodes.findLast ? nodes.findLast((x) => x.at < end) : nodes.filter((x) => x.at < end).pop();
          if (a && z) {
            const r = document.createRange();
            r.setStart(a.n, k - a.at);
            r.setEnd(z.n, end - z.at);
            ranges.push(r);
          }
          k = low.indexOf(q, end);
        }
      });
    }
    s.hits = ranges;
    if (s.i >= ranges.length) s.i = ranges.length - 1;
    if (scrollFirst) s.i = ranges.length ? 0 : -1;
    if (count) count.textContent = q ? (ranges.length ? `${s.i + 1}／${ranges.length}处` : '没有找到') : '';
    if (window.CSS && CSS.highlights && window.Highlight) {
      CSS.highlights.set('mm-hit', new Highlight(...ranges));
      if (s.i >= 0 && ranges[s.i]) CSS.highlights.set('mm-hit-now', new Highlight(ranges[s.i])); else CSS.highlights.delete('mm-hit-now');
    }
    if (scrollFirst && s.i >= 0) hitIntoView(ranges[s.i]);
  }
  function hitIntoView(range) {
    if (!range || !ed.scroll) return;
    const rect = range.getBoundingClientRect();
    const box = ed.scroll.getBoundingClientRect();
    if (rect.top < box.top + 60 || rect.bottom > box.bottom - 40) ed.scroll.scrollTop += rect.top - box.top - box.height / 3;
  }
  function stepHit(dir) {
    const s = ed.search;
    if (!s || !s.hits.length) return;
    s.i = (s.i + dir + s.hits.length) % s.hits.length;
    highlight(false);
    hitIntoView(s.hits[s.i]);
  }

  // ---------------- 界面 ----------------
  const CSS_TEXT = `
  body.is-memo .tw-main > section:not(.mm), body.is-memo .tw-nav { display: none !important; }
  body.is-memo .tw-main { width: auto; max-width: none; margin: 0; }
  body.is-memo { overflow: hidden; }
  .mm { --mm-bg: #fbf8f2; --mm-side: #f3ede3; --mm-line: rgba(70, 51, 34, .12); --mm-sel: #f1e2bd; --mm-sel-ink: #4f3b0f; --mm-hover: rgba(168, 122, 42, .09);
    --mm-ink: #201c18; --mm-muted: #7a6f65; --mm-teal: #23655f; --mm-gold: #a87a2a; --mm-font: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
    display: grid; grid-template-columns: 232px 312px minmax(0, 1fr); height: calc(100vh - var(--tw-top-h, 58px)); height: calc(100dvh - var(--tw-top-h, 58px));
    background: var(--mm-bg); color: var(--mm-ink); font: 15px/1.55 var(--mm-font); }
  .mm[hidden] { display: none !important; }
  .mm :where(button) { font: inherit; color: inherit; }
  .mm .tw-primary, .mm-dialog .tw-primary { color: #fff; font: 800 15px/1 var(--mm-font); }
  .mm-iconbtn { display: inline-grid; place-items: center; min-width: 34px; height: 34px; padding: 0 7px; border: 0; border-radius: 9px; background: transparent; color: var(--mm-muted); cursor: pointer; }
  .mm-iconbtn:hover:not([disabled]) { background: var(--mm-hover); color: var(--mm-ink); }
  .mm-iconbtn[disabled] { opacity: .35; cursor: default; }
  .mm-iconbtn[aria-pressed="true"] { background: rgba(35, 101, 95, .12); color: var(--mm-teal); }
  .mm-iconbtn:focus-visible, .mm-item:focus-visible, .mm-fold:focus-visible { outline: 2px solid var(--mm-teal); outline-offset: 1px; }
  /* 左栏：文件夹 */
  .mm-side { display: flex; flex-direction: column; gap: 10px; min-height: 0; padding: 14px 12px; border-right: 1px solid var(--mm-line); background: var(--mm-side); overflow: auto; }
  .mm-side-head { display: flex; align-items: center; gap: 6px; padding: 0 2px; }
  .mm-side-head b { font-size: 18px; letter-spacing: .04em; }
  .mm-exit { margin-left: -6px; }
  .mm-search { display: flex; align-items: center; gap: 6px; padding: 0 10px; height: 36px; border-radius: 10px; background: rgba(255, 255, 255, .75); border: 1px solid var(--mm-line); color: var(--mm-muted); }
  .mm-search:focus-within { border-color: var(--mm-teal); box-shadow: 0 0 0 3px rgba(35, 101, 95, .14); }
  .mm-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font: inherit; color: var(--mm-ink); }
  .mm-folders { display: grid; gap: 2px; }
  .mm-fold { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; align-items: center; gap: 8px; width: 100%; padding: 8px 10px; border: 0; border-radius: 9px; background: transparent; text-align: left; cursor: pointer; }
  .mm-fold:hover { background: var(--mm-hover); }
  .mm-fold[aria-current="true"] { background: var(--mm-sel); color: var(--mm-sel-ink); font-weight: 700; }
  .mm-fold svg { color: var(--mm-gold); }
  .mm-fold span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mm-fold small { color: var(--mm-muted); font-size: 12.5px; font-variant-numeric: tabular-nums; }
  .mm-fold-sep { margin: 8px 10px 2px; color: var(--mm-muted); font-size: 12px; font-weight: 700; letter-spacing: .08em; }
  .mm-fold-row { position: relative; }
  .mm-fold-hr { width: calc(100% - 20px); margin: 8px 10px; border: 0; border-top: 1px solid var(--mm-line); }
  .mm-fold-row .mm-fold-more { position: absolute; right: 30px; top: 4px; opacity: 0; height: 28px; min-width: 28px; }
  .mm-fold-row:hover .mm-fold-more, .mm-fold-row .mm-fold-more:focus-visible { opacity: 1; }
  .mm-newfolder { display: flex; align-items: center; gap: 6px; padding: 7px 10px; border: 0; border-radius: 9px; background: transparent; color: var(--mm-teal); font-weight: 700; cursor: pointer; text-align: left; }
  .mm-newfolder:hover { background: rgba(35, 101, 95, .08); }
  .mm-sync { margin: auto 2px 0; color: var(--mm-muted); font-size: 12.5px; line-height: 1.5; }
  .mm-sync.is-warn { color: #8a5a10; }
  .mm-sync.is-bad { color: #a4492d; }
  /* 中栏：笔记列表 */
  .mm-list { display: flex; flex-direction: column; min-height: 0; border-right: 1px solid var(--mm-line); background: #fffdf8; }
  .mm-list-head { display: flex; align-items: center; gap: 6px; padding: 12px 10px 8px 16px; border-bottom: 1px solid var(--mm-line); }
  .mm-list-title { flex: 1; min-width: 0; }
  .mm-list-title h2 { margin: 0; font-size: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mm-list-title small { color: var(--mm-muted); font-size: 12.5px; }
  .mm-back { display: none; }
  .mm-items { flex: 1; min-height: 0; overflow: auto; padding: 6px 8px 24px; }
  .mm-gh { margin: 14px 10px 4px; color: var(--mm-muted); font-size: 12.5px; font-weight: 800; letter-spacing: .06em; }
  .mm-item { display: grid; gap: 2px; width: 100%; padding: 10px 12px; border: 0; border-radius: 10px; background: transparent; text-align: left; cursor: pointer; position: relative; }
  .mm-item + .mm-item::before { content: ""; position: absolute; left: 12px; right: 12px; top: 0; border-top: 1px solid var(--mm-line); }
  .mm-item:hover { background: var(--mm-hover); }
  .mm-item[aria-current="true"] { background: var(--mm-sel); }
  .mm-item[aria-current="true"]::before, .mm-item[aria-current="true"] + .mm-item::before { display: none; }
  .mm-item b { display: flex; align-items: center; gap: 5px; overflow: hidden; font-size: 15.5px; white-space: nowrap; text-overflow: ellipsis; }
  .mm-item b svg { flex: 0 0 auto; width: 14px; height: 14px; color: var(--mm-gold); }
  .mm-item b span { overflow: hidden; text-overflow: ellipsis; }
  .mm-item > span { display: flex; gap: 8px; overflow: hidden; color: var(--mm-muted); font-size: 13px; white-space: nowrap; }
  .mm-item time { flex: 0 0 auto; color: var(--mm-ink); font-variant-numeric: tabular-nums; }
  .mm-item em { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-style: normal; }
  .mm-item .mm-wc { flex: 0 0 auto; color: var(--mm-muted); font-variant-numeric: tabular-nums; }
  .mm-item mark { background: #ffe39a; color: inherit; border-radius: 2px; }
  .mm-item .mm-tag { flex: 0 0 auto; padding: 0 6px; border-radius: 6px; background: #f6e1d6; color: #8e3434; font-size: 11.5px; font-weight: 700; }
  .mm-item .mm-in { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--mm-gold); }
  .mm-list-empty { margin: 28px 16px; color: var(--mm-muted); font-size: 14px; text-align: center; line-height: 1.8; }
  /* 右栏：编辑区 */
  .mm-edit { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; background: #fffdf8; }
  .mm-tb { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 8px 12px; border-bottom: 1px solid var(--mm-line); background: rgba(255, 253, 248, .96); }
  .mm-tools { display: flex; align-items: center; gap: 2px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; }
  .mm-tools::-webkit-scrollbar { display: none; }
  .mm-tools .mm-iconbtn { flex: 0 0 auto; }
  .mm-tools .mm-txt { gap: 4px; display: inline-flex; align-items: center; font-weight: 700; font-size: 14px; }
  .mm-sep { flex: 0 0 auto; width: 1px; height: 20px; margin: 0 4px; background: var(--mm-line); }
  .mm-status { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 6px; color: var(--mm-muted); font-size: 12.5px; white-space: nowrap; }
  .mm-status::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #b9afa4; }
  .mm-status.is-ok::before { background: #2f9e6a; }
  .mm-status.is-busy::before { background: var(--mm-gold); animation: mm-pulse 1s ease-in-out infinite; }
  .mm-status.is-warn { color: #8a5a10; }
  .mm-status.is-warn::before { background: #d39a2c; }
  .mm-status.is-bad { color: #a4492d; }
  .mm-status.is-bad::before { background: #a4492d; }
  @keyframes mm-pulse { 50% { opacity: .3; } }
  .mm-sbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 14px; border-bottom: 1px solid var(--mm-line); background: #fbf3e2; font-size: 14px; }
  .mm-sbar [data-sb-scope] { color: #6b4d14; }
  .mm-sbar input { flex: 1; min-width: 140px; height: 32px; padding: 0 10px; border: 1px solid rgba(168, 122, 42, .4); border-radius: 8px; background: #fff; font: inherit; }
  .mm-sbar input:focus { outline: none; border-color: var(--mm-gold); box-shadow: 0 0 0 3px rgba(168, 122, 42, .16); }
  .mm-sbar [data-sb-count] { color: var(--mm-muted); font-variant-numeric: tabular-nums; min-width: 64px; }
  .mm-notice { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 9px 16px; border-bottom: 1px solid var(--mm-line); background: #f6ecd6; color: #5c4512; font-size: 13.5px; }
  .mm-notice.is-trash { background: #efe9e1; color: #5b5047; }
  .mm-notice button { padding: 4px 12px; border: 1px solid rgba(92, 69, 18, .25); border-radius: 999px; background: #fffdf8; font-size: 13px; font-weight: 700; cursor: pointer; }
  .mm-notice button:hover { border-color: rgba(92, 69, 18, .55); }
  .mm-notice button.is-danger { color: #a4492d; border-color: rgba(164, 73, 45, .35); }
  .mm-size { margin: 0; padding: 6px 16px; background: #f6e1d6; color: #8e3434; font-size: 13px; }
  .mm-body { flex: 1; display: flex; min-height: 0; }
  .mm-toc { flex: 0 0 236px; min-height: 0; overflow: auto; padding: 12px 10px 24px; border-right: 1px solid var(--mm-line); background: #faf6ee; font-size: 13.5px; }
  .mm-toc-head { display: flex; align-items: center; justify-content: space-between; padding: 0 2px 6px 8px; color: var(--mm-muted); }
  .mm-toc ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 1px; }
  .mm-toc li { display: flex; align-items: center; gap: 2px; border-radius: 8px; }
  .mm-toc li.is-on { background: #f1e2bd; }
  .mm-toc-go { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 6px 8px; border: 0; border-radius: 8px; background: transparent; text-align: left; cursor: pointer; overflow: hidden; }
  .mm-toc-go:hover { background: var(--mm-hover); }
  .mm-toc-go small { margin-left: auto; flex: 0 0 auto; padding: 0 6px; border-radius: 999px; background: rgba(35, 101, 95, .1); color: var(--mm-teal); font-size: 11.5px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .mm-toc-h1 .mm-toc-go { font-weight: 800; }
  .mm-toc-h2 .mm-toc-go { padding-left: 20px; }
  .mm-toc-h3 .mm-toc-go { padding-left: 32px; color: var(--mm-muted); }
  .mm-toc-find { flex: 0 0 auto; display: grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: 8px; background: transparent; color: var(--mm-muted); cursor: pointer; }
  .mm-toc-find:hover { background: rgba(168, 122, 42, .16); color: #6b4d14; }
  .mm-toc-find svg { width: 15px; height: 15px; }
  .mm-quiet { color: var(--mm-muted); font-size: 13px; line-height: 1.7; padding: 0 8px; }
  .mm-scroll { flex: 1; min-width: 0; overflow: auto; overscroll-behavior: contain; }
  .mm-paper { position: relative; max-width: 780px; margin: 0 auto; padding: 18px 48px 160px; }
  .mm-when { margin: 0 0 10px; color: var(--mm-muted); font-size: 12.5px; text-align: center; }
  .mm-when[hidden] { display: none; }
  .mm-wcbtn { margin-left: 2px; padding: 1px 8px; border: 1px solid transparent; border-radius: 999px; background: transparent; color: var(--mm-muted); font: inherit; font-variant-numeric: tabular-nums; cursor: pointer; }
  .mm-wcbtn:hover, .mm-wcbtn[aria-expanded="true"] { border-color: rgba(35, 101, 95, .3); background: rgba(35, 101, 95, .06); color: var(--mm-teal); }
  .mm-wcbtn.is-sel { color: var(--mm-teal); font-weight: 700; }
  .mm-wcpop { position: fixed; z-index: 61; width: min(340px, calc(100vw - 24px)); padding: 14px 16px 12px; border: 1px solid rgba(70, 51, 34, .14); border-radius: 14px; background: #fffdf8;
    box-shadow: 0 14px 36px rgba(53, 38, 24, .18); color: #201c18; font: 14px/1.55 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .mm-wcpop[hidden] { display: none; }
  .mm-wcpop h3 { margin: 0 0 8px; font-size: 16px; }
  .mm-wcpop dl { display: grid; gap: 2px; margin: 0; }
  .mm-wcpop dl div { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; border-bottom: 1px dashed rgba(70, 51, 34, .12); }
  .mm-wcpop dt { color: #6d6259; }
  .mm-wcpop dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
  .mm-wcpop h4 { margin: 12px 0 4px; color: #6d6259; font-size: 13px; }
  .mm-wcpop ol { list-style: none; max-height: 34vh; margin: 0; padding: 0; overflow: auto; }
  .mm-wcpop li button { display: flex; justify-content: space-between; gap: 10px; width: 100%; padding: 4px 6px; border: 0; border-radius: 7px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .mm-wcpop li button:hover:not([disabled]) { background: rgba(168, 122, 42, .1); }
  .mm-wcpop li button[disabled] { cursor: default; color: #6d6259; }
  .mm-wcpop li span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mm-wcpop li b { flex: 0 0 auto; font-variant-numeric: tabular-nums; }
  .mm-wcpop .mm-wc-sel { margin: 0 0 8px; padding: 6px 10px; border-radius: 8px; background: #eef5f2; color: #1f5a50; }
  .mm-wcpop .mm-wc-rule { margin: 10px 0 0; color: #7a6f65; font-size: 12px; line-height: 1.6; }
  /* 工具栏放不下时：右边渐隐，再加一个“往右还有”的小箭头（点它往右滑）；滑过去以后左边也渐隐 */
  .mm-tools.is-more-right { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 44px), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 44px), transparent); }
  .mm-tools.is-more-left { -webkit-mask-image: linear-gradient(to right, transparent, #000 30px); mask-image: linear-gradient(to right, transparent, #000 30px); }
  .mm-tools.is-more-left.is-more-right { -webkit-mask-image: linear-gradient(to right, transparent, #000 30px, #000 calc(100% - 44px), transparent); mask-image: linear-gradient(to right, transparent, #000 30px, #000 calc(100% - 44px), transparent); }
  .mm-morehint { flex: 0 0 auto; min-width: 30px; margin-left: -6px; padding: 0 4px; color: var(--mm-teal); }
  .mm-morehint[hidden] { display: none; }
  .mm-doc { outline: none; white-space: pre-wrap; overflow-wrap: anywhere; word-break: normal; tab-size: 4; caret-color: var(--mm-teal); font-size: 16px; line-height: 1.7; min-height: 40vh; }
  .mm-doc[contenteditable="false"] { caret-color: transparent; }
  .mm-b { position: relative; margin: 0; padding: 2px 0; min-height: 1.7em; }
  .mm-b.is-hidden { display: none; }
  .mm-h1 { font-size: 26px; line-height: 1.4; font-weight: 800; margin-top: 14px; padding-top: 4px; padding-bottom: 4px; }
  .mm-h1:first-child { margin-top: 0; }
  .mm-h2 { font-size: 20px; line-height: 1.45; font-weight: 750; margin-top: 12px; padding-bottom: 2px; }
  .mm-h3 { font-size: 17px; line-height: 1.5; font-weight: 750; margin-top: 8px; color: #3b332c; }
  .mm-ul, .mm-ol { padding-left: 28px; }
  .mm-ul::before { content: "•"; position: absolute; left: 10px; top: 2px; color: var(--mm-gold); font-weight: 800; }
  .mm-ol::before { content: attr(data-n) "."; position: absolute; left: 0; width: 22px; top: 2px; text-align: right; color: var(--mm-muted); font-variant-numeric: tabular-nums; }
  .mm-todo { padding-left: 32px; padding-right: 34px; }
  .mm-todo.is-done { color: #8a7f74; }
  .mm-todo.is-clamp { max-height: calc(1.7em * 3 + 4px); overflow: hidden; -webkit-mask-image: linear-gradient(#000 55%, transparent); mask-image: linear-gradient(#000 55%, transparent); }
  .mm-hr { padding: 10px 0; min-height: 0; cursor: default; user-select: none; }
  .mm-hr hr { margin: 0; border: 0; border-top: 1.5px solid rgba(70, 51, 34, .18); }
  .mm-b.is-flash { animation: mm-flash 1.6s ease-out; border-radius: 6px; }
  @keyframes mm-flash { 0%, 30% { background: rgba(168, 122, 42, .22); } 100% { background: transparent; } }
  .mm-b.is-dragging { opacity: .45; }
  .mm-doc.is-blank > .mm-b:first-child::after { content: "标题"; position: absolute; left: 0; top: 4px; color: #c1b6aa; pointer-events: none; }
  .mm-doc mark { background: #ffe9a8; color: inherit; border-radius: 3px; padding: 0 1px; }
  .mm-doc a { color: var(--mm-teal); text-decoration: underline; text-underline-offset: 3px; }
  .mm-doc b { font-weight: 750; }
  ::highlight(mm-hit) { background-color: #ffe08a; color: inherit; }
  ::highlight(mm-hit-now) { background-color: #f3b544; color: #201c18; }
  .mm-donebar { display: flex; align-items: center; gap: 8px; margin: 6px 0 2px 32px; padding: 3px 10px; width: fit-content; border-radius: 999px; background: #f1ebe2; color: #7a6f65;
    font-size: 12.5px; font-weight: 700; cursor: pointer; user-select: none; -webkit-user-select: none; }
  .mm-donebar:hover { background: #e9e0d3; color: #4f453c; }
  .mm-donebar i { font-style: normal; color: var(--mm-teal); }
  .mm-donebar::before { content: ""; width: 0; height: 0; border-left: 5px solid currentColor; border-top: 4px solid transparent; border-bottom: 4px solid transparent; transform: rotate(90deg); transition: transform .15s; }
  .mm-donebar.is-folded::before { transform: none; }
  /* 正文上面一层的按钮 */
  .mm-ov { position: absolute; left: 0; top: 0; width: 100%; pointer-events: none; }
  .mm-ov > * { position: absolute; pointer-events: auto; }
  .mm-ck { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 1.6px solid #b9afa4; border-radius: 50%; background: #fffdf8; color: transparent; cursor: pointer;
    transition: background-color .15s, border-color .15s, transform .1s; }
  .mm-ck svg { width: 14px; height: 14px; stroke-width: 2.6; }
  .mm-ck:hover { border-color: var(--mm-teal); color: rgba(35, 101, 95, .35); }
  .mm-ck:active { transform: scale(.9); }
  .mm-ck[aria-pressed="true"] { border-color: var(--mm-teal); background: var(--mm-teal); color: #fff; }
  .mm-cp { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 7px; background: transparent; color: #b3a89c; cursor: pointer; opacity: .55; }
  .mm-cp:hover, .mm-cp.is-copied { opacity: 1; color: var(--mm-teal); background: rgba(35, 101, 95, .08); }
  .mm-cp svg { width: 15px; height: 15px; }
  .mm-grip { display: grid; place-items: center; width: 20px; height: 24px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: #c4b9ad; cursor: grab; touch-action: none; opacity: 0; transition: opacity .15s; }
  .mm-paper:hover .mm-grip, .mm-grip:focus-visible { opacity: 1; }
  .mm-grip:hover { color: var(--mm-ink); background: var(--mm-hover); }
  .mm-grip:active { cursor: grabbing; }
  @media (hover: none) { .mm-grip { opacity: .8; } .mm-cp { opacity: .8; } }
  .mm-more { height: 22px; padding: 0 9px; border: 1px solid rgba(35, 101, 95, .3); border-radius: 999px; background: #fffdf8; color: var(--mm-teal); font-size: 12px !important; font-weight: 700; cursor: pointer; }
  .mm-more:hover { background: #eef5f2; }
  .mm-chip { display: inline-flex; align-items: center; gap: 5px; max-width: 300px; height: 24px; padding: 0 10px; border: 1px solid rgba(132, 96, 31, .22); border-radius: 999px;
    background: #f6ecd6; color: #84601f; font-size: 12.5px !important; font-weight: 700; white-space: nowrap; cursor: pointer; }
  .mm-chip span { overflow: hidden; text-overflow: ellipsis; }
  .mm-chip svg { flex: 0 0 auto; }
  .mm-chip:hover { border-color: rgba(132, 96, 31, .55); }
  .mm-chip.is-off { background: #f6e1e1; color: #8e3434; border-color: rgba(142, 52, 52, .25); }
  .mm-chip.is-class { background: var(--s, #ece6de); color: var(--c, #6d6259); border-color: color-mix(in srgb, var(--c, #6d6259) 30%, transparent); }
  .mm-dropline { height: 3px; border-radius: 3px; background: var(--mm-teal); box-shadow: 0 0 0 2px rgba(35, 101, 95, .15); }
  .mm-empty { display: grid; place-items: center; height: 100%; padding: 40px 24px; color: var(--mm-muted); text-align: center; }
  .mm-empty b { display: block; margin: 12px 0 6px; color: var(--mm-ink); font-size: 17px; }
  .mm-empty button { margin-top: 14px; }
  .mm-toast { position: absolute; left: 50%; bottom: 22px; z-index: 5; display: flex; align-items: center; gap: 12px; max-width: min(560px, calc(100% - 32px)); padding: 10px 16px; border-radius: 12px;
    background: rgba(32, 28, 24, .92); color: #fff; font-size: 13.5px; line-height: 1.55; transform: translateX(-50%); box-shadow: 0 10px 28px rgba(0, 0, 0, .22); }
  .mm-toast button { flex: 0 0 auto; padding: 3px 10px; border: 1px solid rgba(255, 255, 255, .45); border-radius: 999px; background: transparent; color: #ffd98a; font-weight: 700; cursor: pointer; }
  /* 弹出菜单 */
  .mm-pop { position: fixed; z-index: 60; display: grid; min-width: 196px; max-width: 320px; padding: 6px; border: 1px solid var(--mm-line); border-radius: 12px; background: #fffdf8;
    box-shadow: 0 14px 36px rgba(53, 38, 24, .18); font: 14px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; color: #201c18; }
  .mm-pop[hidden] { display: none; }
  .mm-pop button { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; align-items: center; gap: 8px; width: 100%; padding: 7px 10px; border: 0; border-radius: 8px; background: transparent; text-align: left; cursor: pointer; font: inherit; color: inherit; }
  .mm-pop button:hover, .mm-pop button:focus-visible { background: rgba(168, 122, 42, .12); outline: none; }
  .mm-pop button[disabled] { opacity: .4; cursor: default; }
  .mm-pop button.is-on { color: var(--teal, #23655f); font-weight: 700; }
  .mm-pop button.is-danger { color: #a4492d; }
  .mm-pop kbd { color: #8a7f74; font: 12px/1 -apple-system, BlinkMacSystemFont, sans-serif; }
  .mm-pop hr { width: 100%; margin: 4px 0; border: 0; border-top: 1px solid rgba(70, 51, 34, .12); }
  .mm-pop .mm-pop-h { padding: 4px 10px 2px; color: #8a7f74; font-size: 12px; font-weight: 700; }
  .mm-pop .mm-p1 { font-size: 18px; font-weight: 800; }
  .mm-pop .mm-p2 { font-size: 16px; font-weight: 750; }
  .mm-pop .mm-p3 { font-size: 15px; font-weight: 700; }
  /* 对话框 */
  .mm-dialog { width: min(560px, calc(100vw - 32px)); }
  .mm-dialog h2 { margin: 0 0 6px; }
  .mm-dialog .tw-hint { margin: 0 0 12px; }
  .mm-dialog label { display: block; margin: 10px 0 0; font-weight: 700; }
  .mm-dialog input[type=date], .mm-dialog input[type=text], .mm-dialog input[type=url] { display: block; width: 100%; box-sizing: border-box; margin-top: 4px; padding: 9px 11px; border: 1.5px solid rgba(70, 51, 34, .16); border-radius: 8px; font: inherit; }
  .mm-quick { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 0; }
  .mm-quick button { padding: 5px 12px; border: 1px solid rgba(70, 51, 34, .16); border-radius: 999px; background: #fffdf8; font: 700 13px/1.4 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; cursor: pointer; }
  .mm-quick button:hover, .mm-quick button[aria-pressed="true"] { border-color: #23655f; color: #23655f; background: #eef5f2; }
  .mm-preview { margin: 12px 0 0; padding: 10px 14px; border-radius: 10px; background: #faf6ee; color: #201c18; font-weight: 800; }
  .mm-preview small { display: block; margin-top: 2px; color: #7a6f65; font-weight: 600; }
  .mm-classes { display: grid; gap: 8px; max-height: 52vh; overflow: auto; margin: 4px 0 0; padding: 2px; }
  .mm-class { display: grid; grid-template-columns: 6px minmax(0, 1fr); gap: 12px; align-items: stretch; width: 100%; padding: 10px 12px; border: 1px solid rgba(70, 51, 34, .14); border-radius: 12px; background: #fffdf8; text-align: left; cursor: pointer; font: inherit; }
  .mm-class:hover { border-color: var(--c); box-shadow: 0 6px 16px rgba(53, 38, 24, .08); }
  .mm-class i { border-radius: 4px; background: var(--c); }
  .mm-class b { display: block; font-size: 15.5px; }
  .mm-class span { display: block; color: #7a6f65; font-size: 13px; line-height: 1.5; }
  .mm-plan { max-height: 46vh; overflow: auto; margin: 10px 0 0; padding: 10px 14px; border-radius: 10px; background: #faf6ee; font-size: 14px; line-height: 1.7; }
  .mm-plan h3 { margin: 6px 0 2px; font-size: 15px; }
  .mm-plan ul { margin: 0 0 6px; padding-left: 18px; }
  .mm-plan .is-skip { color: #8a7f74; }
  .mm-vers { display: grid; grid-template-columns: minmax(0, 220px) minmax(0, 1fr); gap: 12px; min-height: 300px; }
  .mm-vers ol { list-style: none; margin: 0; padding: 0; max-height: 52vh; overflow: auto; display: grid; gap: 4px; align-content: start; }
  .mm-vers li button { display: grid; width: 100%; padding: 8px 10px; border: 1px solid transparent; border-radius: 9px; background: transparent; text-align: left; cursor: pointer; font: inherit; }
  .mm-vers li button:hover { background: rgba(168, 122, 42, .1); }
  .mm-vers li button[aria-pressed="true"] { border-color: rgba(35, 101, 95, .4); background: #eef5f2; }
  .mm-vers li small { color: #7a6f65; font-size: 12px; }
  .mm-vers-view { max-height: 52vh; overflow: auto; padding: 10px 14px; border: 1px solid rgba(70, 51, 34, .12); border-radius: 10px; background: #fffdf8; font-size: 14px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
  .mm-vers-view .mm-v-h1 { font-size: 18px; font-weight: 800; margin-top: 6px; }
  .mm-vers-view .mm-v-h2 { font-size: 16px; font-weight: 750; margin-top: 4px; }
  .mm-vers-view .mm-v-h3 { font-weight: 700; }
  .mm-vers-view .mm-v-done { color: #8a7f74; }
  .mm-dlg-list { display: grid; gap: 6px; max-height: 50vh; overflow: auto; }
  .mm-dlg-list button { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border: 1px solid rgba(70, 51, 34, .14); border-radius: 10px; background: #fffdf8; text-align: left; cursor: pointer; font: inherit; }
  .mm-dlg-list button:hover { border-color: #23655f; }
  .mm-dlg-list button[aria-current="true"] { border-color: #23655f; background: #eef5f2; font-weight: 700; }
  .mm-dlg-list svg { color: #a87a2a; }
  /* “日程”某一天的详情：笔记里这一天的条目 */
  .pl-memo { margin: 14px 0 6px; padding: 12px 14px; border: 1px solid rgba(168, 122, 42, .22); border-radius: 12px; background: #fbf6ea; }
  .pl-memo h3 { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; margin: 0 0 8px; font-size: 16px; }
  .pl-memo h3 small { flex: 1 1 100%; padding-left: 26px; }
  .pl-memo h3 svg { color: #a87a2a; }
  .pl-memo h3 small { color: #7a6f65; font-size: 12.5px; font-weight: 600; }
  .pl-memo-note { padding: 8px 0; border-top: 1px dashed rgba(70, 51, 34, .14); }
  .pl-memo-note:first-of-type { border-top: 0; }
  .pl-memo-head { display: block; width: 100%; padding: 2px 0; border: 0; background: transparent; color: #23655f; font: 700 13.5px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; text-align: left; cursor: pointer; }
  .pl-memo-head:hover { text-decoration: underline; }
  .pl-memo ul { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 2px; }
  .pl-memo li button { display: flex; gap: 6px; width: 100%; padding: 3px 6px; border: 0; border-radius: 7px; background: transparent; color: #201c18; font: 13.5px/1.55 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; text-align: left; cursor: pointer; }
  .pl-memo li button:hover { background: rgba(168, 122, 42, .1); }
  .pl-memo li i { flex: 0 0 auto; width: 13px; height: 13px; margin-top: 4px; border: 1.5px solid #b9afa4; border-radius: 50%; }
  .pl-memo li.is-done i { border-color: #23655f; background: #23655f; }
  .pl-memo li.is-done span { color: #8a7f74; }
  .pl-memo li.is-h span { font-weight: 750; color: #3b332c; }
  .pl-memo li span { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .pl-memo .pl-memo-more { color: #7a6f65; font-size: 12.5px; padding-left: 6px; }
  .pl-memo-new { margin-top: 8px; padding: 6px 12px; border: 1px solid rgba(35, 101, 95, .3); border-radius: 999px; background: #eef5f2; color: #23655f; font: 700 13px/1.4 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; cursor: pointer; }
  .pl-memo-new:hover { border-color: #23655f; }
  /* “我的课堂”入口卡片（live-teacher.js 的 renderHub；卡片本身照“课堂网页”的 .tw-page） */
  .tw-pages.tw-hub { grid-template-columns: repeat(auto-fit, minmax(236px, 1fr)); gap: 12px; margin: 0 0 22px; }
  .tw-hub .tw-page { width: 100%; padding: 14px 16px; background: var(--white, #fffdf8); color: var(--ink, #201c18); font: inherit; text-align: left; cursor: pointer; }
  .tw-hub .tw-page .tw-page-no { width: 44px; height: 44px; border-radius: 13px; background: var(--tone-soft); color: var(--tone); }
  .tw-hub .tw-page .tw-page-body strong { display: block; }
  .tw-hub .tw-page .tw-page-body strong em { margin-left: 5px; font-style: normal; color: var(--tone-ink); font-size: 14px; }
  .tw-hub .tw-hub-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  .tw-hub .tw-hub-btn { display: inline-flex; align-items: center; gap: 4px; padding: 3px 11px; white-space: nowrap; border: 1px solid color-mix(in srgb, var(--tone) 35%, transparent); border-radius: 999px; background: var(--tone-soft);
    color: var(--tone-ink); font: 700 13px/1.5 var(--sans, -apple-system, sans-serif); text-decoration: none; cursor: pointer; }
  .tw-hub .tw-hub-btn:hover { border-color: var(--tone); }
  .tw-hub .tw-hub-btn[aria-disabled="true"] { opacity: .5; cursor: not-allowed; pointer-events: none; }
  .tw-hub .tw-hub-card.is-lt { cursor: default; }
  .tw-hub [data-memo-summary] { color: var(--tone-ink); font-weight: 700; }
  @media (max-width: 560px) {
    .tw-pages.tw-hub { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-bottom: 16px; }
    .tw-hub .tw-page { grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 9px; padding: 10px 11px; border-radius: 12px; }
    .tw-hub .tw-page .tw-page-no { width: 34px; height: 34px; border-radius: 10px; }
    .tw-hub .tw-page .tw-page-no svg { width: 19px; height: 19px; }
    .tw-hub .tw-page-body > small, .tw-hub .tw-page-body > span.tw-hub-sub { display: none; }
    .tw-hub .tw-page .tw-page-body strong { font-size: 15px; line-height: 1.35; }
    .tw-hub .tw-hub-acts { margin-top: 5px; gap: 5px; }
    .tw-hub .tw-hub-btn { padding: 2px 8px; font-size: 12.5px; }
    .tw-hub [data-memo-summary] { font-size: 12px; line-height: 1.4; }
  }
  /* 打印：只印这一篇 */
  .mm-print { display: none; }
  @media print {
    body.mm-printing > *:not(.mm-print) { display: none !important; }
    body.mm-printing .mm-print { display: block !important; color: #000; font: 12pt/1.7 "Songti SC", SimSun, serif; }
    .mm-print h1 { font-size: 20pt; margin: 0 0 4pt; }
    .mm-print .mm-p-meta { color: #444; font-size: 10pt; margin: 0 0 14pt; }
    .mm-print .mm-p-h1 { font: 700 16pt/1.5 "Heiti SC", SimHei, sans-serif; margin: 14pt 0 4pt; }
    .mm-print .mm-p-h2 { font: 700 14pt/1.5 "Heiti SC", SimHei, sans-serif; margin: 10pt 0 2pt; }
    .mm-print .mm-p-h3 { font: 700 12pt/1.5 "Heiti SC", SimHei, sans-serif; margin: 8pt 0 2pt; }
    .mm-print p { margin: 0 0 3pt; white-space: pre-wrap; }
    .mm-print .mm-p-item { padding-left: 1.6em; text-indent: -1.6em; }
    .mm-print .mm-p-done { color: #555; }
    .mm-print hr { border: 0; border-top: 1px solid #999; margin: 8pt 0; }
    .mm-print mark { background: #eee; }
  }
  /* 平板：左栏收起，点“文件夹”再出来 */
  @media (max-width: 1100px) {
    .mm { grid-template-columns: 300px minmax(0, 1fr); }
    .mm-side { display: none; }
    .mm[data-view="folders"] .mm-side { display: flex; position: absolute; z-index: 8; top: 0; bottom: 0; left: 0; width: 260px; box-shadow: 12px 0 30px rgba(53, 38, 24, .15); }
    .mm { position: relative; }
    .mm-back[data-mm-go="folders"] { display: inline-flex; gap: 2px; align-items: center; }
    .mm-toc { position: absolute; z-index: 6; top: 0; bottom: 0; left: 0; box-shadow: 10px 0 26px rgba(53, 38, 24, .14); }
    .mm-body { position: relative; }
    .mm-paper { padding: 16px 36px 140px; }
  }
  /* 手机：一栏一栏进 */
  @media (max-width: 760px) {
    body.is-memo .mm { position: fixed; inset: 0; z-index: 40; height: 100%; height: 100dvh; grid-template-columns: 100%; }
    .mm-side, .mm-list, .mm-edit { display: none; }
    .mm[data-view="folders"] .mm-side { display: flex; position: static; width: auto; box-shadow: none; }
    .mm[data-view="list"] .mm-list, .mm[data-view="editor"] .mm-edit { display: flex; }
    .mm-back { display: inline-flex; gap: 2px; align-items: center; color: var(--mm-teal); font-weight: 700; padding-left: 2px; }
    .mm-list-head { padding-left: 8px; }
    .mm-tb { gap: 4px; padding: 6px 8px; }
    .mm-tb .mm-back span { display: none; }
    .mm-status { font-size: 0; }
    .mm-status::before { width: 9px; height: 9px; }
    .mm-paper { padding: 12px 18px 140px 30px; }
    .mm-toc { width: 82%; flex-basis: auto; }
    .mm-doc { font-size: 16.5px; }
    .mm-h1 { font-size: 23px; }
    .mm-chip { max-width: 200px; }
    .mm-items { padding-bottom: 80px; }
    .mm-fold { padding: 11px 12px; }
    .mm-item { padding: 12px; }
    .mm-vers { grid-template-columns: 1fr; }
  }
  @media (min-width: 761px) { .mm-edit .mm-back { display: none; } }
  @media (prefers-reduced-motion: reduce) { .mm-ck, .mm-grip, .mm-donebar::before { transition: none; } .mm-b.is-flash { animation: none; } }
  `;
  function addStyle() {
    if (document.querySelector('style[data-memo-style]')) return;
    const style = document.createElement('style');
    style.dataset.memoStyle = '';
    style.textContent = CSS_TEXT;
    document.head.appendChild(style);
  }
  addStyle();

  function build() {
    if (ed.view) return;
    const main = $('.tw-main') || document.body;
    const view = document.createElement('section');
    view.className = 'mm';
    view.dataset.memoView = '';
    view.dataset.view = 'list';
    view.hidden = true;
    view.setAttribute('aria-label', '云间笔记');
    view.innerHTML = `
      <aside class="mm-side" aria-label="文件夹">
        <div class="mm-side-head"><button type="button" class="mm-iconbtn mm-exit" data-mm-exit title="${TAB ? '关闭云间笔记（回到工作台的标签页）' : '回到工作台'}" aria-label="${TAB ? '关闭云间笔记' : '回到工作台'}">${I.back}</button><b>云间笔记</b></div>
        <label class="mm-search">${I.search}<input type="search" data-mm-q placeholder="搜索全部笔记" aria-label="搜索全部笔记" autocomplete="off"></label>
        <nav class="mm-folders" data-mm-folders aria-label="文件夹"></nav>
        <button type="button" class="mm-newfolder" data-mm-newfolder>${I.plus}<span>新建文件夹</span></button>
        <p class="mm-sync" data-mm-sync role="status"></p>
      </aside>
      <section class="mm-list" aria-label="笔记列表">
        <header class="mm-list-head">
          <button type="button" class="mm-iconbtn mm-back" data-mm-go="folders" aria-label="文件夹">${I.back}<span>文件夹</span></button>
          <div class="mm-list-title"><h2 data-mm-list-title>全部笔记</h2><small data-mm-list-count></small></div>
          <button type="button" class="mm-iconbtn" data-mm-new title="新建笔记" aria-label="新建笔记">${I.compose}</button>
        </header>
        <div class="mm-items" data-mm-items></div>
      </section>
      <section class="mm-edit" aria-label="编辑区">
        <header class="mm-tb">
          <button type="button" class="mm-iconbtn mm-back" data-mm-go="list" aria-label="回到笔记列表">${I.back}<span>笔记</span></button>
          <div class="mm-tools" role="toolbar" aria-label="编辑工具">
            <button type="button" class="mm-iconbtn" data-mm-cmd="undo" title="撤销（${MOD}Z）" aria-label="撤销">${I.undo}</button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="redo" title="恢复（${IS_MAC ? '⇧⌘Z' : 'Ctrl+Y'}）" aria-label="恢复">${I.redo}</button>
            <span class="mm-sep" aria-hidden="true"></span>
            <button type="button" class="mm-iconbtn mm-txt" data-mm-menu="style" title="文字样式" aria-haspopup="true"><span data-mm-style-name>Aa</span>${I.down}</button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="todo" title="核对清单（${SHIFT_MOD}L）" aria-label="核对清单">${I.check}</button>
            <button type="button" class="mm-iconbtn mm-txt" data-mm-cmd="bold" title="加粗（${MOD}B）" aria-label="加粗"><b>B</b></button>
            <button type="button" class="mm-iconbtn mm-txt" data-mm-cmd="italic" title="斜体（${MOD}I）" aria-label="斜体"><i style="font-family:Georgia,serif">I</i></button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="mark" title="高亮（${SHIFT_MOD}E）" aria-label="高亮">${I.marker}</button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="link" title="链接（${MOD}K）" aria-label="链接">${I.link}</button>
            <span class="mm-sep" aria-hidden="true"></span>
            <button type="button" class="mm-iconbtn mm-txt" data-mm-menu="insert" title="插入日期标题、班级标题、分隔线，按课表生成下周备课" aria-haspopup="true">${I.plus}<span>插入</span></button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="toc" title="目录（一级标题下搜索）" aria-label="目录" aria-pressed="false">${I.toc}</button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="find" title="在本篇里搜索（${MOD}F）" aria-label="在本篇里搜索">${I.search}</button>
            <button type="button" class="mm-iconbtn" data-mm-menu="more" title="置顶、移到文件夹、旧版本、导出、打印、删除" aria-label="更多" aria-haspopup="true">${I.more}</button>
          </div>
          <button type="button" class="mm-iconbtn mm-morehint" data-mm-moretools hidden title="还有更多工具（插入、目录、搜索、更多）：向右滑，或点这里" aria-label="还有更多工具，往右滑">${I.next}</button>
          <span class="mm-status" data-mm-status role="status"></span>
        </header>
        <div class="mm-sbar" data-mm-sbar hidden>
          <span data-sb-scope></span>
          <input type="search" data-sb-q placeholder="输入要找的字" aria-label="要找的字" autocomplete="off">
          <span data-sb-count></span>
          <button type="button" class="mm-iconbtn" data-sb-step="-1" title="上一处" aria-label="上一处">${I.up}</button>
          <button type="button" class="mm-iconbtn" data-sb-step="1" title="下一处" aria-label="下一处">${I.down}</button>
          <button type="button" class="mm-iconbtn" data-sb-close title="结束搜索（Esc）" aria-label="结束搜索">${I.x}</button>
        </div>
        <div class="mm-notice" data-mm-notice hidden></div>
        <p class="mm-size" data-mm-size hidden></p>
        <div class="mm-body">
          <nav class="mm-toc" data-mm-toc hidden aria-label="本篇的标题"></nav>
          <div class="mm-scroll" data-mm-scroll>
            <div class="mm-paper" data-mm-paper>
              <p class="mm-when" data-mm-when hidden><span data-mm-when-text></span><span aria-hidden="true"> · </span><button type="button" class="mm-wcbtn" data-mm-wc aria-haspopup="dialog" aria-expanded="false" title="点开看字数统计"></button></p>
              <div class="mm-doc" data-mm-doc contenteditable="true" spellcheck="false" autocapitalize="off" role="textbox" aria-multiline="true" aria-label="笔记正文"></div>
              <div class="mm-ov" data-mm-ov></div>
            </div>
            <div class="mm-empty" data-mm-empty hidden></div>
          </div>
        </div>
        <div class="mm-toast" data-mm-toast hidden role="status"></div>
      </section>`;
    main.appendChild(view);
    ed.view = view;
    ed.root = $('[data-mm-doc]', view);
    ed.ov = $('[data-mm-ov]', view);
    ed.scroll = $('[data-mm-scroll]', view);
    ed.paper = $('[data-mm-paper]', view);
    const pop = document.createElement('div');
    pop.className = 'mm-pop';
    pop.hidden = true;
    pop.setAttribute('role', 'menu');
    document.body.appendChild(pop);
    ed.pop = pop;
    const wcPop = document.createElement('div');
    wcPop.className = 'mm-wcpop';
    wcPop.hidden = true;
    wcPop.setAttribute('role', 'dialog');
    wcPop.setAttribute('aria-label', '字数统计');
    document.body.appendChild(wcPop);
    ed.wcPop = wcPop;
    const dialog = document.createElement('dialog');
    dialog.className = 'tw-dialog mm-dialog';
    document.body.appendChild(dialog);
    ed.dialog = dialog;
    wireEditor();
    wireUi();
  }

  // ---------------- 列表、文件夹、状态 ----------------
  let listTimer = 0;
  function listSoon() { clearTimeout(listTimer); listTimer = setTimeout(() => { paintList(); paintFolders(); }, 250); }
  const folderLabel = (f) => (f === '*all' ? '全部笔记' : f === '*trash' ? '最近删除' : f === '' ? '笔记' : f);
  function paintFolders() {
    if (!ed.view) return;
    const host = $('[data-mm-folders]', ed.view);
    const live = liveMemos();
    const count = (f) => live.filter((m) => m.folder === f).length;
    const names = S.folders.names.filter((n) => n);
    live.forEach((m) => { if (m.folder && !names.includes(m.folder)) names.push(m.folder); });
    const row = (key, icon, label, n, extra = '') => `<div class="mm-fold-row"><button type="button" class="mm-fold" data-folder="${esc(key)}" aria-current="${S.ui.folder === key}">${icon}<span>${esc(label)}</span><small>${n}</small></button>${extra}</div>`;
    host.innerHTML = row('*all', I.notes, '全部笔记', live.length)
      + '<p class="mm-fold-sep">文件夹</p>'
      + row('', I.folder, '笔记', count(''))
      + names.map((n) => row(n, I.folder, n, count(n), `<button type="button" class="mm-iconbtn mm-fold-more" data-folder-menu="${esc(n)}" title="重命名、删除文件夹" aria-label="文件夹“${esc(n)}”的操作">${I.more}</button>`)).join('')
      + `<hr class="mm-fold-hr">${row('*trash', I.trash, '最近删除', trashMemos().length)}`;
  }
  function groupOf(m) {
    if (m.pinned) return '置顶';
    const d = new Date(m.edited);
    const n = dayDiff(today(), new Date(d.getFullYear(), d.getMonth(), d.getDate()));
    return n <= 0 ? '今天' : n === 1 ? '昨天' : n < 7 ? '过去7天' : '更早';
  }
  function whenText(ms) {
    const d = new Date(ms);
    const n = dayDiff(today(), new Date(d.getFullYear(), d.getMonth(), d.getDate()));
    if (n <= 0) return hm(ms);
    if (n === 1) return '昨天';
    if (n < 7) return weekName(d);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  }
  function markHit(text, q) {
    if (!q) return esc(text);
    const low = text.toLowerCase();
    const k = low.indexOf(q.toLowerCase());
    if (k < 0) return esc(text);
    return `${esc(text.slice(0, k))}<mark>${esc(text.slice(k, k + q.length))}</mark>${esc(text.slice(k + q.length))}`;
  }
  function searchSnippet(m, q) {
    const low = q.toLowerCase();
    for (const b of m.blocks) {
      const t = textOf(b);
      const k = t.toLowerCase().indexOf(low);
      if (k >= 0) { const s = Math.max(0, k - 12); return (s ? '…' : '') + t.slice(s, k + q.length + 40).replace(/\n/g, ' '); }
    }
    return '';
  }
  function listedMemos() {
    const q = S.ui.q.trim();
    if (q) {
      const low = q.toLowerCase();
      return liveMemos().filter((m) => m.title.toLowerCase().includes(low) || m.blocks.some((b) => textOf(b).toLowerCase().includes(low)) || (m.folder || '').toLowerCase().includes(low))
        .sort((a, b) => b.edited - a.edited);
    }
    if (S.ui.folder === '*trash') return trashMemos().sort((a, b) => b.trashed - a.trashed);
    return liveMemos().filter((m) => S.ui.folder === '*all' || m.folder === S.ui.folder).sort((a, b) => (b.pinned - a.pinned) || (b.edited - a.edited));
  }
  function paintList() {
    if (!ed.view) return;
    const host = $('[data-mm-items]', ed.view);
    const q = S.ui.q.trim();
    const list = listedMemos();
    $('[data-mm-list-title]', ed.view).textContent = q ? '搜索结果' : folderLabel(S.ui.folder);
    $('[data-mm-list-count]', ed.view).textContent = !S.loaded ? '正在读取……' : `${list.length}篇${S.ui.folder === '*trash' && !q ? '，30天后不再显示' : ''}`;
    $('[data-mm-new]', ed.view).hidden = S.ui.folder === '*trash' && !q;
    if (!S.loaded) { host.innerHTML = '<p class="mm-list-empty">正在读取……</p>'; return; }
    if (!list.length) {
      host.innerHTML = `<p class="mm-list-empty">${q ? `没有找到含“${esc(q)}”的笔记。` : S.ui.folder === '*trash' ? '“最近删除”是空的。删掉的笔记在这里放30天，可以恢复。' : '这里还没有笔记。<br>点右上角的笔形按钮新建一篇。'}</p>`;
      return;
    }
    let html = '';
    let group = '';
    list.forEach((m) => {
      const g = q ? `搜索结果（${list.length}篇）` : S.ui.folder === '*trash' ? '最近删除' : groupOf(m);
      if (g !== group) { html += `<h3 class="mm-gh">${esc(g)}</h3>`; group = g; }
      const left = m.trashed ? Math.max(0, TRASH_DAYS - Math.floor((Date.now() - m.trashed) / 86400000)) : 0;
      const snippet = q ? searchSnippet(m, q) : memoSnippet(m.blocks);
      html += `<button type="button" class="mm-item" data-memo="${esc(m.id)}" aria-current="${ed.memo && ed.memo.id === m.id}">
        <b>${m.pinned && !m.trashed ? I.pin : ''}<span>${markHit(m.title || '新笔记', q)}</span></b>
        <span><time>${m.trashed ? `还剩${left}天` : whenText(m.edited)}</time><span class="mm-wc">${memoStats(m.blocks).words}字</span>${(S.ui.folder === '*all' || q) && m.folder ? `<span class="mm-in">${esc(m.folder)}</span>` : ''}<em>${markHit(snippet || '没有更多文字', q)}</em></span></button>`;
    });
    host.innerHTML = html;
  }
  function paintStatus() {
    if (!ed.view) return;
    const st = statusText(ed.memo);
    const el = $('[data-mm-status]', ed.view);
    el.textContent = st.text;
    el.title = st.tip;
    el.className = `mm-status ${st.cls}`;
    const all = statusText(null);
    const sync = $('[data-mm-sync]', ed.view);
    const pend = Array.from(S.memos.values()).filter((m) => m.dirty || m.op).length;
    sync.textContent = S.cloud === 'ok' && !pend ? `已同步到云端${S.lastPull ? `（${hm(S.lastPull)}）` : ''}` : pend ? `${all.text.replace(/…$/, '')}：${pend}篇还没同步` : all.tip;
    sync.className = `mm-sync ${all.cls}`;
  }
  function paintStyleName() {
    if (!ed.view) return;
    const sel = ed.sel;
    const b = sel ? blockOf(sel.focus.id) : null;
    const el = $('[data-mm-style-name]', ed.view);
    if (el) el.textContent = b ? ({ h1: '一级标题', h2: '二级标题', h3: '三级标题', p: 'Aa', todo: 'Aa', ul: 'Aa', ol: 'Aa', hr: 'Aa' }[b.t] || 'Aa') : 'Aa';
  }
  let toastTimer = 0;
  function toast(text, action, ms = 4200) {
    if (!ed.view) return;
    const el = $('[data-mm-toast]', ed.view);
    el.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button" data-toast-act>${esc(action.label)}</button>` : ''}`;
    el.hidden = false;
    if (action) $('[data-toast-act]', el).onclick = () => { el.hidden = true; action.run(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }
  function paintNotice() {
    const el = $('[data-mm-notice]', ed.view);
    const m = ed.memo;
    if (!m) { el.hidden = true; return; }
    if (m.trashed) {
      const left = Math.max(0, TRASH_DAYS - Math.floor((Date.now() - m.trashed) / 86400000));
      el.className = 'mm-notice is-trash';
      el.innerHTML = `<span>这篇在“最近删除”里，还剩${left}天，到期后不再显示。要改的话先恢复。</span><button type="button" data-mm-act="restore">恢复</button><button type="button" class="is-danger" data-mm-act="purge">彻底删除</button>`;
      el.hidden = false;
      return;
    }
    if (m.tag) {
      el.className = 'mm-notice';
      el.innerHTML = `<span>${esc(m.tag)}。</span><button type="button" data-mm-act="untag">知道了，去掉标记</button>`;
      el.hidden = false;
      return;
    }
    el.hidden = true;
  }
  function paintWhen() {
    clearTimeout(wcTimer);
    const el = $('[data-mm-when]', ed.view);
    const m = ed.memo;
    if (!el) return;
    if (!m) { el.hidden = true; closeWc(); return; }
    el.hidden = false;
    const d = new Date(m.edited);
    const when = `${d.getFullYear()}年${md(d)}${hm(m.edited)}${m.folder ? ` · ${m.folder}` : ''}`;
    const t = $('[data-mm-when-text]', el);
    if (t.textContent !== when) t.textContent = when;
    paintWc();
  }
  // ---------------- 字数（时间后面“共N字”，选中时“已选N字／共M字”；点开是“字数统计”小面板） ----------------
  let wcTimer = 0;
  function wcSoon(ms = 150) { clearTimeout(wcTimer); wcTimer = setTimeout(paintWhen, ms); }
  function paintWc() {
    const btn = ed.view && $('[data-mm-wc]', ed.view);
    if (!btn || !ed.memo) return;
    const total = memoStats(ed.blocks).words;
    let picked = 0;
    const s = window.getSelection();
    if (!ed.composing && s && s.rangeCount && !s.isCollapsed && ed.root.contains(s.anchorNode) && ed.root.contains(s.focusNode)) {
      const sel = getSel();
      if (sel && !sel.collapsed) picked = selectionWords(sel);
    }
    ed.wcPicked = picked;
    const text = picked ? `已选${picked}字／共${total}字` : `共${total}字`;
    if (btn.textContent !== text) btn.textContent = text;
    btn.classList.toggle('is-sel', picked > 0);
    btn.setAttribute('aria-label', `字数统计：${text}，点开看详细`);
    if (ed.wcPop && !ed.wcPop.hidden) fillWc();
  }
  const WC_RULE = '算法同 Word 的“字数”：汉字、中文标点和全角符号每个算1，英文单词、数字等按空格分开、每串算1，空格和换行不算；标题和核对清单都算，日期小牌、班级小牌、“已完成N项”和分隔线不算。';
  function fillWc() {
    const st = memoStats(ed.blocks);
    const secs = sectionStats(ed.blocks);
    const picked = ed.wcPicked || 0;
    ed.wcPop.innerHTML = `<h3>字数统计</h3>${picked ? `<p class="mm-wc-sel">选中的文字：<b>${picked}</b>字</p>` : ''}<dl>`
      + `<div><dt>字数</dt><dd data-wc="words">${st.words}</dd></div>`
      + `<div><dt>字符数（不计空格）</dt><dd data-wc="chars">${st.chars}</dd></div>`
      + `<div><dt>字符数（计空格）</dt><dd data-wc="charsAll">${st.charsAll}</dd></div>`
      + `<div><dt>段落数</dt><dd data-wc="paras">${st.paras}</dd></div>`
      + `<div><dt>核对清单</dt><dd data-wc="todos">未完成${st.open}项、已完成${st.done}项</dd></div></dl>`
      + (secs.length ? `<h4>各一级标题下（含标题这一行）</h4><ol>${secs.map((x) => `<li><button type="button"${x.id ? ` data-wc-go="${esc(x.id)}" title="跳到这个标题"` : ' disabled'}><span>${esc(x.id ? x.title || '（空标题）' : '第一个一级标题以前')}</span><b>${x.words}字</b></button></li>`).join('')}</ol>` : '')
      + `<p class="mm-wc-rule">${esc(WC_RULE)}</p>`;
  }
  function openWc() {
    const btn = $('[data-mm-wc]', ed.view);
    if (!btn || !ed.memo) return;
    closeMenu();
    paintWc();
    fillWc();
    const pop = ed.wcPop;
    pop.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    const r = btn.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    pop.style.top = `${r.bottom + 8 + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 8) : r.bottom + 8}px`;
  }
  function closeWc() {
    if (!ed.wcPop || ed.wcPop.hidden) return;
    ed.wcPop.hidden = true;
    const btn = ed.view && $('[data-mm-wc]', ed.view);
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  // 手机上工具栏放不下：右边渐隐、带一个小箭头；滑到头就不显示
  function toolHints() {
    if (!ed.view) return;
    const tools = $('.mm-tools', ed.view);
    const hint = $('[data-mm-moretools]', ed.view);
    if (!tools || !hint) return;
    const more = tools.scrollWidth - tools.clientWidth - tools.scrollLeft > 4;
    tools.classList.toggle('is-more-right', more);
    tools.classList.toggle('is-more-left', tools.scrollLeft > 4);
    hint.hidden = !more;
  }
  function refreshAll() {
    if (!ed.view) { summarySoon(); return; }
    paintFolders();
    paintList();
    paintStatus();
    if (ed.memo && !S.memos.has(ed.memo.id)) closeMemo();
    if (!ed.memo) showEmpty();
    summarySoon();
    replanDay();
  }

  // ---------------- 打开、新建、切换 ----------------
  function showEmpty() {
    const empty = $('[data-mm-empty]', ed.view);
    ed.paper.hidden = true;
    empty.hidden = false;
    empty.innerHTML = `<div>${I.notes.replace('width="18" height="18"', 'width="46" height="46"')}<b>${S.loaded ? '选一篇笔记，或者新建一篇' : '正在读取……'}</b><span>记 prompt、备忘和备课笔记：一级标题写日期，二级标题写班级，下面用核对清单。</span><br><button type="button" class="tw-primary" data-mm-new>新建笔记</button></div>`;
    $('[data-mm-notice]', ed.view).hidden = true;
    $('[data-mm-toc]', ed.view).hidden = true;
    $('[data-mm-cmd="toc"]', ed.view).setAttribute('aria-pressed', 'false');
    ed.readonly = true;
    paintStatus();
    paintUndo();
  }
  function closeMemo() {
    if (ed.memo) { syncDom('type'); }
    ed.memo = null;
    ed.blocks = [];
    if (ed.root) { ed.rendering = true; ed.root.innerHTML = ''; ed.rendering = false; }
    ed.ctl.forEach((n) => n.remove());
    ed.ctl.clear();
    if (ed.view) showEmpty();
  }
  // 离开一篇从没存到云端、一个字也没有的新笔记：直接丢掉（同苹果备忘录）
  function dropIfBlank(m) {
    if (!m || m.ver || m.tag || m.op || hasText(m)) return false;
    S.memos.delete(m.id);
    S.unwritten.delete(m.id);
    if (S.store) S.store.del(m.id).catch(() => {});
    histories.delete(m.id);
    return true;
  }
  function selectMemo(id, opts = {}) {
    const m = S.memos.get(id);
    if (!m) return;
    if (ed.memo && ed.memo.id !== id) { syncDom('type'); if (!dropIfBlank(ed.memo) && S.unwritten.size) flushWrite(); }
    if (ed.search) { ed.search = null; ed.filtered = new Set(); $('[data-mm-sbar]', ed.view).hidden = true; }
    closeWc();
    ed.memo = m;
    ed.blocks = m.blocks;
    ed.expanded = new Set();
    ed.autoOpen = '';
    ed.readonly = Boolean(m.trashed);
    S.ui.memo = id;
    saveUi();
    ed.paper.hidden = false;
    $('[data-mm-empty]', ed.view).hidden = true;
    ed.root.setAttribute('contenteditable', ed.readonly ? 'false' : 'true');
    renderDoc();
    ed.scroll.scrollTop = 0;
    if (S.ui.toc && window.innerWidth > 1100 && $('[data-mm-toc]', ed.view).hidden) toggleToc(true);
    paintNotice();
    paintWhen();
    paintStatus();
    paintUndo();
    paintToc();
    $$('.mm-item', ed.view).forEach((el) => el.setAttribute('aria-current', String(el.dataset.memo === id)));
    if (!opts.keepView) setView('editor');
    if (opts.block) {
      const b = blockOf(opts.block);
      if (b) {
        if (ed.hidden.has(b.id)) { const g = groupRange(ed.blocks, idx(b.id)); if (g) toggleFoldOpen(g); }
        requestAnimationFrame(() => {
          const el = blockEl(b.id);
          if (el) { ed.scroll.scrollTop = Math.max(0, el.offsetTop - 80); flash(b.id); }
          if (!ed.readonly && b.t !== 'hr') setSel(caretAt(point(b.id, runsLen(runsOf(b.h)))), { scroll: false });
        });
      }
    } else if (opts.focusEnd && !ed.readonly) {
      const last = ed.blocks[ed.blocks.length - 1];
      setSel(caretAt(point(last.id, runsLen(runsOf(last.h)))));
    }
    if (S.ui.q.trim() && !opts.block) { const q = S.ui.q.trim(); ed.search = { scope: null, q, hits: [], i: -1 }; const bar = $('[data-mm-sbar]', ed.view); bar.hidden = false; $('[data-sb-scope]', bar).textContent = '在本篇里搜索'; $('[data-sb-q]', bar).value = q; applySearch(true); }
  }
  // 打开一组收起的已完成（跳到其中一项时）
  function toggleFoldOpen([s, e]) {
    const t = doneTail(ed.blocks, s, e);
    ed.blocks = ed.blocks.map((x, n) => { if (n < t || n > e || !x.f) return x; const y = { ...x }; delete y.f; return y; });
    renderDoc();
    afterChange();
  }
  function newMemo(opts = {}) {
    const m = fixMemo({ id: newMemoId(), folder: opts.folder != null ? opts.folder : (S.ui.folder.startsWith('*') ? '' : S.ui.folder), pinned: false, blocks: opts.blocks || [newBlock('h1')], created: Date.now(), edited: Date.now(), ver: 0, dirty: true });
    m.title = memoTitle(m.blocks);
    S.memos.set(m.id, m);
    S.unwritten.add(m.id);
    if (S.ui.q) { S.ui.q = ''; const q = $('[data-mm-q]', ed.view); if (q) q.value = ''; }
    if (S.ui.folder === '*trash') S.ui.folder = '*all';
    paintFolders();
    paintList();
    selectMemo(m.id, { focusEnd: true });
    flushWrite();
    return m;
  }
  function setView(v) {
    if (!ed.view) return;
    ed.view.dataset.view = v;
    closeWc();
    requestAnimationFrame(toolHints);
  }

  // ---------------- 工具栏、菜单、对话框 ----------------
  function wireUi() {
    const view = ed.view;
    view.addEventListener('mousedown', (event) => {
      // 工具栏、目录、提示里的按钮不抢正文的光标
      if (event.target.closest('.mm-tools button, .mm-toc button, [data-mm-status], [data-mm-wc], [data-mm-moretools]')) event.preventDefault();
    });
    view.addEventListener('click', (event) => {
      const t = event.target;
      const go = t.closest('[data-mm-go]');
      if (go) { setView(go.dataset.mmGo); return; }
      if (t.closest('[data-mm-exit]')) { if (TAB) exitTab(); else close(); return; }
      if (t.closest('[data-mm-new]')) { newMemo(); return; }
      if (t.closest('[data-mm-newfolder]')) { askFolderName(''); return; }
      const fm = t.closest('[data-folder-menu]');
      if (fm) { folderMenu(fm, fm.dataset.folderMenu); return; }
      const folder = t.closest('[data-folder]');
      if (folder) {
        S.ui.folder = folder.dataset.folder;
        S.ui.q = '';
        $('[data-mm-q]', view).value = '';
        saveUi();
        paintFolders();
        paintList();
        setView('list');
        return;
      }
      const item = t.closest('.mm-item[data-memo]');
      if (item) { selectMemo(item.dataset.memo); return; }
      const cmd = t.closest('[data-mm-cmd]');
      if (cmd) { runCmd(cmd.dataset.mmCmd); return; }
      const menu = t.closest('[data-mm-menu]');
      if (menu) { openMenu(menu, menu.dataset.mmMenu); return; }
      const act = t.closest('[data-mm-act]');
      if (act) { runAct(act.dataset.mmAct); return; }
      const tocGo = t.closest('[data-toc-go]');
      if (tocGo) { goBlock(tocGo.dataset.tocGo); return; }
      const wcBtn = t.closest('[data-mm-wc]');
      if (wcBtn) { if (ed.wcPop.hidden) openWc(); else closeWc(); return; }
      if (t.closest('[data-mm-moretools]')) { const tools = $('.mm-tools', view); tools.scrollBy({ left: Math.max(80, tools.clientWidth * 0.7), behavior: 'smooth' }); return; }
      const tocFind = t.closest('[data-toc-search]');
      if (tocFind) { openSearch(tocFind.dataset.tocSearch); return; }
      const step = t.closest('[data-sb-step]');
      if (step) { stepHit(Number(step.dataset.sbStep)); return; }
      if (t.closest('[data-sb-close]')) { closeSearch(); }
    });
    $('[data-mm-q]', view).addEventListener('input', (event) => {
      S.ui.q = event.target.value;
      paintList();
      if (window.matchMedia('(max-width: 760px)').matches && S.ui.q) setView('list');
    });
    $('[data-sb-q]', view).addEventListener('input', (event) => { if (!ed.search) return; ed.search.q = event.target.value; applySearch(true); });
    $('[data-sb-q]', view).addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); stepHit(event.shiftKey ? -1 : 1); }
      if (event.key === 'Escape') { event.preventDefault(); closeSearch(); }
    });
    document.addEventListener('keydown', (event) => {
      if (!ed.view || ed.view.hidden) return;
      if (event.key === 'Escape') { if (!ed.wcPop.hidden) { closeWc(); event.preventDefault(); } else if (!ed.pop.hidden) { closeMenu(); event.preventDefault(); } else if (ed.search && !ed.dialog.open) { closeSearch(); event.preventDefault(); } return; }
      const mod = IS_MAC ? event.metaKey : event.ctrlKey;
      if (mod && !event.shiftKey && !event.altKey && (event.key || '').toLowerCase() === 'f' && ed.memo && !ed.dialog.open) { event.preventDefault(); openSearch(null); }
    });
    document.addEventListener('mousedown', (event) => { if (!ed.pop.hidden && !ed.pop.contains(event.target) && !event.target.closest('[data-mm-menu], [data-folder-menu]')) closeMenu(); });
    document.addEventListener('mousedown', (event) => { if (!ed.wcPop.hidden && !ed.wcPop.contains(event.target) && !event.target.closest('[data-mm-wc]')) closeWc(); });
    document.addEventListener('touchstart', (event) => { if (!ed.wcPop.hidden && !ed.wcPop.contains(event.target) && !event.target.closest('[data-mm-wc]')) closeWc(); }, { passive: true });
    ed.wcPop.addEventListener('click', (event) => { const go = event.target.closest('[data-wc-go]'); if (go) { closeWc(); goBlock(go.dataset.wcGo); } });
    const tools = $('.mm-tools', view);
    tools.addEventListener('scroll', toolHints, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(toolHints).observe(tools);
    window.addEventListener('resize', toolHints);
    ed.pop.addEventListener('mousedown', (event) => event.preventDefault());
    ed.pop.addEventListener('click', (event) => {
      const b = event.target.closest('button[data-pop]');
      if (!b || b.disabled) return;
      const run = ed.popRun;
      closeMenu();
      if (run) run(b.dataset.pop);
    });
    ed.pop.addEventListener('keydown', (event) => {
      const items = $$('button:not([disabled])', ed.pop);
      const k = items.indexOf(document.activeElement);
      if (event.key === 'ArrowDown') { event.preventDefault(); (items[k + 1] || items[0]).focus(); }
      if (event.key === 'ArrowUp') { event.preventDefault(); (items[k - 1] || items[items.length - 1]).focus(); }
      if (event.key === 'Escape') { event.preventDefault(); closeMenu(); }
    });
  }
  function goBlock(id) {
    const b = blockOf(id);
    if (!b) return;
    const el = blockEl(id);
    if (el && !el.classList.contains('is-hidden')) { ed.scroll.scrollTop = Math.max(0, el.offsetTop - 70); flash(id); }
    if (!ed.readonly) setSel(caretAt(point(id, runsLen(runsOf(b.h)))), { scroll: false });
    if (window.matchMedia('(max-width: 1100px)').matches) toggleToc(false);
  }
  function toggleToc(on) {
    const host = $('[data-mm-toc]', ed.view);
    const show = on == null ? host.hidden : on;
    host.hidden = !show;
    $('[data-mm-cmd="toc"]', ed.view).setAttribute('aria-pressed', String(show));
    if (on == null) { S.ui.toc = show; saveUi(); }
    if (show) paintToc();
    layoutSoon();
  }
  function runCmd(cmd) {
    if (cmd === 'toc') { toggleToc(); return; }
    if (!ed.memo) return;
    if (cmd === 'undo') undo();
    else if (cmd === 'redo') redo();
    else if (cmd === 'find') { if (ed.search && !ed.search.scope) closeSearch(); else openSearch(null); }
    else if (ed.readonly) toast('这篇在“最近删除”里，先恢复才能改。');
    else if (cmd === 'todo') toggleChecklist();
    else if (cmd === 'bold') toggleMark('b');
    else if (cmd === 'italic') toggleMark('i');
    else if (cmd === 'mark') toggleMark('m');
    else if (cmd === 'link') askLink();
  }
  function openMenu(button, kind, run) {
    syncDom('type');
    let html = '';
    if (kind === 'style') {
      const cur = ed.sel ? blockOf(ed.sel.focus.id) : null;
      const item = (t, label, key, cls = '') => `<button type="button" role="menuitem" data-pop="${t}" class="${cur && cur.t === t ? 'is-on' : ''}"><span></span><span class="${cls}">${label}</span><kbd>${key}</kbd></button>`;
      html = item('h1', '一级标题', `${SHIFT_MOD}T`, 'mm-p1') + item('h2', '二级标题', `${SHIFT_MOD}H`, 'mm-p2') + item('h3', '三级标题', `${SHIFT_MOD}J`, 'mm-p3')
        + item('p', '正文', `${SHIFT_MOD}B`) + '<hr>' + item('todo', '核对清单', `${SHIFT_MOD}L`) + item('ul', '• 项目符号', '- 空格') + item('ol', '1. 编号', '1. 空格');
      run = (t) => { if (ed.readonly) { toast('这篇在“最近删除”里，先恢复才能改。'); return; } setType(t); };
    } else if (kind === 'insert') {
      html = `<button type="button" role="menuitem" data-pop="date">${I.calendar}<span>日期标题…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="class">${I.users}<span>班级标题…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="hr">${I.hr}<span>分隔线</span><kbd>--- 回车</kbd></button><hr>`
        + `<button type="button" role="menuitem" data-pop="week">${I.week}<span>按课表生成下周备课…</span><kbd></kbd></button>`;
      run = (t) => {
        if (ed.readonly) { toast('这篇在“最近删除”里，先恢复才能改。'); return; }
        if (t === 'date') askDate();
        else if (t === 'class') askClass();
        else if (t === 'hr') { const hr = newBlock('hr'); const after = newBlock('p'); insertBlocks([hr, after], { caret: after, replaceEmpty: false }); }
        else if (t === 'week') askWeek();
      };
    } else if (kind === 'more') {
      const m = ed.memo;
      const dis = !m ? ' disabled' : '';
      html = `<button type="button" role="menuitem" data-pop="pin"${dis || (m.trashed ? ' disabled' : '')}>${I.pin}<span>${m && m.pinned ? '取消置顶' : '置顶'}</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="move"${dis || (m.trashed ? ' disabled' : '')}>${I.folder}<span>移到文件夹…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="versions"${dis}>${I.history}<span>旧版本…</span><kbd></kbd></button><hr>`
        + `<button type="button" role="menuitem" data-pop="md"${dis}>${I.download}<span>导出 Markdown</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="docx"${dis}>${I.download}<span>导出 Word</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="print"${dis}>${I.print}<span>打印</span><kbd></kbd></button><hr>`
        + (m && m.trashed ? `<button type="button" role="menuitem" data-pop="restore">${I.undo}<span>恢复这篇</span><kbd></kbd></button><button type="button" role="menuitem" data-pop="purge" class="is-danger">${I.trash}<span>彻底删除</span><kbd></kbd></button>`
          : `<button type="button" role="menuitem" data-pop="trash" class="is-danger"${dis}>${I.trash}<span>删除这篇</span><kbd></kbd></button>`);
      run = (t) => runAct(t);
    }
    ed.pop.innerHTML = html;
    ed.popRun = run;
    ed.pop.hidden = false;
    const r = button.getBoundingClientRect();
    const w = ed.pop.offsetWidth;
    const h = ed.pop.offsetHeight;
    let left = Math.min(r.left, window.innerWidth - w - 8);
    if (left < 8) left = 8;
    let top = r.bottom + 6;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
    ed.pop.style.left = `${left}px`;
    ed.pop.style.top = `${top}px`;
    const first = $('button:not([disabled])', ed.pop);
    if (first && !matchMedia('(hover: none)').matches) first.focus({ preventScroll: true });
  }
  function closeMenu() {
    if (!ed.pop || ed.pop.hidden) return;
    ed.pop.hidden = true;
    ed.popRun = null;
    if (ed.memo && !ed.readonly && ed.sel && document.activeElement && ed.pop.contains(document.activeElement)) setSel(ed.sel, { scroll: false });
  }
  function folderMenu(button, name) {
    ed.pop.innerHTML = `<button type="button" data-pop="rename">${I.compose}<span>重命名</span><kbd></kbd></button><button type="button" data-pop="delete" class="is-danger">${I.trash}<span>删除文件夹</span><kbd></kbd></button>`;
    ed.popRun = (t) => { if (t === 'rename') askFolderName(name); else deleteFolder(name); };
    ed.pop.hidden = false;
    const r = button.getBoundingClientRect();
    ed.pop.style.left = `${Math.min(r.left, window.innerWidth - 220)}px`;
    ed.pop.style.top = `${r.bottom + 4}px`;
  }
  async function runAct(act) {
    const m = ed.memo;
    if (act === 'untag' && m) { m.tag = ''; touch(m); paintNotice(); listSoon(); return; }
    if (!m) return;
    if (act === 'pin') { m.pinned = !m.pinned; touchMeta(m); paintList(); toast(m.pinned ? '已置顶' : '已取消置顶'); return; }
    if (act === 'move') { askMove(); return; }
    if (act === 'versions') { showVersions(); return; }
    if (act === 'md') { exportMarkdown(m); return; }
    if (act === 'docx') { exportWord(m); return; }
    if (act === 'print') { printMemo(m); return; }
    if (act === 'trash') {
      syncDom('type');
      m.trashed = Date.now();
      m.op = 'trash';
      S.unwritten.add(m.id);
      flushWrite();
      const id = m.id;
      const next = listedMemos().find((x) => x.id !== id);
      if (next) selectMemo(next.id, { keepView: true }); else closeMemo();
      paintFolders();
      paintList();
      setView('list');
      toast('已移到“最近删除”（30天内可以恢复）', { label: '撤销', run: () => restoreMemo(id) });
      return;
    }
    if (act === 'restore') { restoreMemo(m.id); return; }
    if (act === 'purge') {
      if (!window.confirm(`彻底删除“${m.title || '新笔记'}”？\n\n删除后在“最近删除”里也看不到了，不能撤销。`)) return;
      m.op = 'purge';
      m.gone = true;
      S.unwritten.add(m.id);
      await flushWrite();
      closeMemo();
      paintFolders();
      paintList();
      toast('已彻底删除');
    }
  }
  function restoreMemo(id) {
    const m = S.memos.get(id);
    if (!m) return;
    m.trashed = null;
    m.op = 'restore';
    S.unwritten.add(m.id);
    flushWrite();
    if (S.ui.folder === '*trash') S.ui.folder = m.folder || '';
    paintFolders();
    paintList();
    selectMemo(id);
    toast('已恢复');
  }
  function dlg(html, wire) {
    const d = ed.dialog;
    if (d.open) { d.onclose = null; d.close(); }
    d.innerHTML = html;
    d.dataset.token = rand(6);
    d.onclose = () => { d.innerHTML = ''; if (ed.memo && !ed.readonly && ed.sel) setSel(ed.sel, { scroll: false }); };
    d.showModal();
    $$('[data-dlg-close]', d).forEach((b) => b.addEventListener('click', () => d.close()));
    if (wire) wire(d);
    return d;
  }
  function askFolderName(old) {
    dlg(`<form method="dialog" data-f novalidate><h2>${old ? '重命名文件夹' : '新建文件夹'}</h2><p class="tw-hint">文件夹用来分开放不同的笔记，比如“备课”“prompt”“教研”。最多30个字。</p>
      <label>名称<input type="text" maxlength="30" required value="${esc(old)}" data-name></label><p class="tw-error" data-err></p>
      <div class="tw-actions"><button type="submit" class="tw-primary">${old ? '改好了' : '新建'}</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div></form>`, (d) => {
      const input = $('[data-name]', d);
      input.focus();
      input.select();
      $('[data-f]', d).addEventListener('submit', (event) => {
        event.preventDefault();
        const name = input.value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 30);
        if (!name || name.startsWith('*')) { $('[data-err]', d).textContent = '请写一个名称。'; return; }
        if (name === '笔记' || (name !== old && S.folders.names.includes(name))) { $('[data-err]', d).textContent = '已经有这个名称的文件夹了。'; return; }
        if (old) {
          S.folders.names = S.folders.names.map((n) => (n === old ? name : n));
          S.folders.removed = Array.from(new Set(S.folders.removed.concat(old)));
          S.memos.forEach((m) => { if (m.folder === old) { m.folder = name; touchMeta(m); } });
          if (S.ui.folder === old) S.ui.folder = name;
        } else {
          S.folders.names = S.folders.names.concat(name);
          S.folders.removed = S.folders.removed.filter((n) => n !== name);
          S.ui.folder = name;
        }
        S.folders.dirty = true;
        S.store.setMeta('folders', S.folders).catch(() => {});
        saveUi();
        d.close();
        paintFolders();
        paintList();
        paintWhen();
        schedulePush(0);
      });
    });
  }
  function deleteFolder(name) {
    const n = Array.from(S.memos.values()).filter((m) => m.folder === name && !m.gone).length;
    if (!window.confirm(`删除文件夹“${name}”？${n ? `\n\n里面的${n}篇笔记不会删除，挪回“笔记”。` : ''}`)) return;
    S.folders.names = S.folders.names.filter((x) => x !== name);
    S.folders.removed = Array.from(new Set(S.folders.removed.concat(name)));
    S.folders.dirty = true;
    S.memos.forEach((m) => { if (m.folder === name) { m.folder = ''; touchMeta(m); } });
    if (S.ui.folder === name) S.ui.folder = '';
    S.store.setMeta('folders', S.folders).catch(() => {});
    saveUi();
    paintFolders();
    paintList();
    schedulePush(0);
  }
  function askMove() {
    const m = ed.memo;
    const names = [''].concat(S.folders.names);
    dlg(`<h2>移到文件夹</h2><p class="tw-hint">“${esc(m.title || '新笔记')}”现在在“${esc(folderLabel(m.folder))}”。</p>
      <div class="mm-dlg-list">${names.map((n) => `<button type="button" data-to="${esc(n)}" aria-current="${m.folder === n}">${I.folder}<span>${esc(folderLabel(n))}</span></button>`).join('')}</div>
      <div class="tw-actions"><button type="button" class="tw-secondary" data-newf>＋ 新建文件夹</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div>`, (d) => {
      $$('[data-to]', d).forEach((b) => b.addEventListener('click', () => {
        m.folder = b.dataset.to;
        touchMeta(m);
        d.close();
        paintFolders();
        paintList();
        paintWhen();
        toast(`已移到“${folderLabel(m.folder)}”`);
      }));
      $('[data-newf]', d).addEventListener('click', () => { d.close(); askFolderName(''); });
    });
  }
  function askLink() {
    if (ed.readonly) return;
    syncDom('type');
    const sel = getSel() || ed.sel;
    if (!sel || sel.collapsed) { hint('先选中要加链接的文字。'); return; }
    const saved = sel;
    const [a] = ordered(sel);
    const b = blockOf(a.id);
    const cur = b ? (sliceRuns(runsOf(b.h), a.off, a.off + 1)[0] || {}).a || '' : '';
    dlg(`<form method="dialog" data-f novalidate><h2>链接</h2><p class="tw-hint">只认 http、https 开头的网址（和 mailto）。在笔记里按住 ${IS_MAC ? '⌘' : 'Ctrl'} 点链接，在新标签页打开。</p>
      <label>网址<input type="url" placeholder="https://" value="${esc(cur)}" data-url></label><p class="tw-error" data-err></p>
      <div class="tw-actions"><button type="submit" class="tw-primary">加上链接</button>${cur ? '<button type="button" class="tw-secondary" data-unlink>去掉链接</button>' : ''}<button type="button" class="tw-secondary" data-dlg-close>取消</button></div></form>`, (d) => {
      const input = $('[data-url]', d);
      input.focus();
      $('[data-f]', d).addEventListener('submit', (event) => {
        event.preventDefault();
        let url = input.value.trim();
        if (url && !/^[a-z]+:/i.test(url)) url = `https://${url}`;
        const ok = safeHref(url);
        if (!ok) { $('[data-err]', d).textContent = '网址要以 http:// 或 https:// 开头，不能有空格。'; return; }
        d.onclose = null;
        d.close();
        ed.sel = saved;
        setSel(saved, { scroll: false });
        toggleMark('a', ok);
      });
      const un = $('[data-unlink]', d);
      if (un) un.addEventListener('click', () => { d.onclose = null; d.close(); setSel(saved, { scroll: false }); toggleMark('a', ''); });
    });
  }
  function askDate() {
    const p = PL();
    let nextClass = null;
    if (p) for (let i = 0; i < 60 && !nextClass; i += 1) { const key = ymd(addDays(today(), i)); const info = p.day(key); if (info && info.sessions.some((s) => !s.off && !s.away)) nextClass = key; }
    const quick = [['今天', ymd(today())], ['明天', ymd(addDays(today(), 1))]].concat(nextClass ? [[`下一个上课日（${md(parseDay(nextClass))}）`, nextClass]] : []);
    dlg(`<form method="dialog" data-f><h2>插入日期标题</h2><p class="tw-hint">写成一级标题，如“12月15日 · 星期二 · 第15周”。标题旁边的小牌显示教学周和节假日，点它打开“日程”的这一天；“日程”里这一天也会列出这个标题下面的条目。</p>
      <label>日期<input type="date" required value="${esc(nextClass || ymd(today()))}" data-date></label>
      <div class="mm-quick">${quick.map(([l, k]) => `<button type="button" data-q="${k}">${esc(l)}</button>`).join('')}</div>
      <p class="mm-preview" data-pre></p>
      <div class="tw-actions"><button type="submit" class="tw-primary">插入</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div></form>`, (d) => {
      const input = $('[data-date]', d);
      const pre = () => { const k = input.value; const c = parseDay(k) ? dateChip(k) : null; $('[data-pre]', d).innerHTML = parseDay(k) ? `${esc(dateTitle(k))}<small>${esc(c ? c.text : '')}${ed.blocks.some((b) => b.date === k) ? ' · 这篇里已经有这一天的标题' : ''}</small>` : ''; $$('[data-q]', d).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.q === k))); };
      input.addEventListener('input', pre);
      $$('[data-q]', d).forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.q; pre(); }));
      pre();
      $('[data-f]', d).addEventListener('submit', (event) => {
        event.preventDefault();
        const key = input.value;
        if (!parseDay(key)) return;
        d.onclose = null;
        d.close();
        if (ed.sel) setSel(ed.sel, { scroll: false });
        const h = newBlock('h1', htmlOf([{ t: dateTitle(key) }]), { date: key });
        const after = newBlock('p');
        insertBlocks([h, after], { caret: after, flash: h.id });
      });
    });
  }
  function askClass() {
    const p = PL();
    const list = plannerClasses();
    const body = list.length ? list.map((c) => {
      const color = classColor(c);
      const chip = classChip(c.id);
      return `<button type="button" class="mm-class" data-k="${esc(c.id)}" style="--c:${color[0]}"><i></i><div><b>${esc(c.name)}</b><span>${esc(tight([c.courseTitle, c.summary].filter(Boolean).join(' · ')))}</span><span>${esc(chip.text)}</span></div></button>`;
    }).join('') : `<p class="tw-hint">${p ? '课表里还没有本学期的班级。先在顶栏“课表”里给班级填上课时间（新建班级时也可以填），这里就能选了。' : '课表还没有读到，请稍后再试。'}</p>`;
    dlg(`<h2>插入班级标题</h2><p class="tw-hint">写成二级标题（班级 · 课程），颜色跟课程；标题旁边的小牌显示这个班下次上课的时间。</p>
      <div class="mm-classes">${body}</div>
      <div class="tw-actions"><button type="button" class="tw-secondary" data-dlg-close>取消</button></div>`, (d) => {
      $$('[data-k]', d).forEach((b) => b.addEventListener('click', () => {
        const c = classInfo(b.dataset.k);
        d.onclose = null;
        d.close();
        if (ed.sel) setSel(ed.sel, { scroll: false });
        const h = newBlock('h2', htmlOf([{ t: [c.name, c.courseTitle].filter(Boolean).join(' · ') }]), { k: String(c.id) });
        const after = newBlock('todo');
        insertBlocks([h, after], { caret: after, flash: h.id });
      }));
    });
  }
  async function askWeek() {
    const p = PL();
    if (!p) { toast('课表还没有读到，请稍后再试。'); return; }
    if (!p.loaded()) { toast('正在读取课表……'); await p.load().catch(() => {}); }
    const t0 = today();
    const plans = { next: mondayOf(addDays(t0, 7)), this: t0 };
    const render = (which) => {
      const start = which === 'next' ? plans.next : t0;
      const end = which === 'next' ? addDays(plans.next, 6) : addDays(mondayOf(t0), 6);
      const plan = weekPlanRange(start, end);
      const info = p.day(ymd(start));
      return { plan, start, end, html: `<p class="mm-preview">${which === 'next' ? '下周' : '本周剩下的几天'}${info && info.week ? `（第${info.week}周）` : ''}：${md(start)}—${md(end)}<small>${plan.days.length ? `${plan.days.length}个上课日、${plan.sessions}次课` : '这几天课表里没有课（或都放假、停课）'}${plan.skipped.length ? `；${plan.skipped.map((k) => md(parseDay(k))).join('、')}这篇里已经有了，不重复生成` : ''}</small></p>`
        + (plan.days.length ? `<div class="mm-plan">${plan.preview}</div>` : '') };
    };
    let which = 'next';
    let cur = render(which);
    dlg(`<h2>按课表生成备课</h2><p class="tw-hint">每个上课日生成一个一级标题（日期、星期、第几周），当天各班一个二级标题（班级、节次、教室），下面一条空的核对清单。放假、停课、调课、调休补课照课表调整和校历处理。生成的放在这篇里按日期该在的位置。</p>
      <div class="mm-quick"><button type="button" data-w="next" aria-pressed="true">下周</button><button type="button" data-w="this" aria-pressed="false">本周剩下的几天</button></div>
      <div data-body>${cur.html}</div>
      <div class="tw-actions"><button type="button" class="tw-primary" data-go${cur.plan.days.length ? '' : ' disabled'}>生成</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div>`, (d) => {
      $$('[data-w]', d).forEach((b) => b.addEventListener('click', () => {
        which = b.dataset.w;
        cur = render(which);
        $('[data-body]', d).innerHTML = cur.html;
        $$('[data-w]', d).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        $('[data-go]', d).disabled = !cur.plan.days.length;
      }));
      $('[data-go]', d).addEventListener('click', () => {
        const plan = weekPlanRange(cur.start, cur.end);
        d.onclose = null;
        d.close();
        if (!plan.blocks.length) return;
        // 放在这篇里按日期该在的位置：第一个比这一周晚的日期标题前面，没有就放在最后
        const lastDay = plan.days[plan.days.length - 1];
        let at = ed.blocks.findIndex((b) => b.date && b.date > lastDay && isHead(b.t));
        if (at < 0) at = ed.blocks.length;
        if (at === ed.blocks.length && ed.blocks.length === 1 && !textOf(ed.blocks[0])) at = 0;
        const replaceBlank = ed.blocks.length === 1 && !textOf(ed.blocks[0]);
        const next = replaceBlank ? plan.blocks.slice() : ed.blocks.slice(0, at).concat(plan.blocks, ed.blocks.slice(at));
        const first = plan.blocks[0];
        const firstTodo = plan.blocks.find((b) => b.t === 'todo') || first;
        commit('insert', next, caretAt(point(firstTodo.id, 0)));
        requestAnimationFrame(() => { const el = blockEl(first.id); if (el) { ed.scroll.scrollTop = Math.max(0, el.offsetTop - 70); flash(first.id); } });
        toast(`已生成${plan.days.length}天、${plan.sessions}次课的备课标题${plan.skipped.length ? `（${plan.skipped.length}天这篇里已经有了，没有重复）` : ''}`);
      });
    });
  }
  function weekPlanRange(start, end) {
    const p = PL();
    const blocks = [];
    const days = [];
    const skipped = [];
    let sessions = 0;
    let preview = '';
    const dates = new Set(ed.blocks.filter((b) => b.date).map((b) => b.date));
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const key = ymd(d);
      const info = p ? p.day(key) : null;
      const list = info ? info.sessions.filter((s) => !s.away && !s.off) : [];
      const offs = info ? info.sessions.filter((s) => s.off && !s.away) : [];
      if (!list.length) {
        if (offs.length) preview += `<h3 class="is-skip">${esc(dateTitle(key))}</h3><ul class="is-skip">${offs.map((s) => `<li>${esc(s.name)}：不上课（${esc(tight(s.off))}）</li>`).join('')}</ul>`;
        continue;
      }
      if (dates.has(key)) { skipped.push(key); continue; }
      days.push(key);
      blocks.push(newBlock('h1', htmlOf([{ t: dateTitle(key) }]), { date: key }));
      preview += `<h3>${esc(dateTitle(key))}${info.holiday && info.holiday.type === 'off' ? `（${esc(info.holiday.name)}）` : info.work ? '（调休上班）' : ''}</h3><ul>`;
      list.forEach((s) => {
        sessions += 1;
        const extra = [s.final ? '期末考试' : '', s.exam === 'midterm' ? '期中考试' : '', s.makeup ? '调休补课' : '', s.moved ? '调课' : ''].filter(Boolean).join('、');
        const text = [s.name, periodWords(s), s.room].filter(Boolean).join(' · ') + (extra ? `（${extra}）` : '');
        blocks.push(newBlock('h2', htmlOf([{ t: text }]), s.klass ? { k: String(s.klass) } : {}));
        blocks.push(newBlock('todo'));
        preview += `<li>${esc(text)}</li>`;
      });
      offs.forEach((s) => { preview += `<li class="is-skip">${esc(s.name)}：不上课（${esc(tight(s.off))}）</li>`; });
      preview += '</ul>';
    }
    return { blocks, days, sessions, skipped, preview };
  }
  async function showVersions() {
    const m = ed.memo;
    if (!m) return;
    syncDom('type');
    if (!S.backend || !m.ver) { toast(m.ver ? '没有连接课程后台，看不了旧版本。' : '这篇还没有存到云端，还没有旧版本。'); return; }
    const d = dlg(`<h2>旧版本 · ${esc(m.title || '新笔记')}</h2><p class="tw-hint">云端为每篇留最近20个旧版本（同一篇10分钟内最多留一份）。两台设备同时改同一篇时以最新改动的版本为准，没采用的那一份、被盖掉的那一份也在这里。点一个先看看，“恢复这一版”以后现在的内容也会先留一份，可以再换回来。</p>
      <div class="mm-vers"><ol data-list><li class="mm-quiet">正在读取……</li></ol><div class="mm-vers-view" data-view>选左边的一个版本看看。</div></div>
      <div class="tw-actions"><button type="button" class="tw-primary" data-restore disabled>恢复这一版</button><button type="button" class="tw-secondary" data-dlg-close>关闭</button></div>`);
    let picked = null;
    const token = d.dataset.token;
    const alive = () => d.open && d.dataset.token === token;
    try {
      const res = one(await S.backend.rpc('ck_memo_versions', { p_id: m.id, p_version: null }));
      const list = Array.isArray(res.versions) ? res.versions : [];
      if (!alive()) return;
      $('[data-list]', d).innerHTML = list.length ? list.map((v) => `<li><button type="button" data-v="${v.version}" aria-pressed="false"><b>${md(new Date(Number(v.saved_at)))}${hm(Number(v.saved_at))}</b><small>${verLabel(v)}（${Math.max(1, Math.round(Number(v.size) / 1024))}KB）</small></button></li>`).join('')
        : '<li class="mm-quiet">还没有旧版本：改动满10分钟以后才开始留。</li>';
      $$('[data-v]', d).forEach((b) => b.addEventListener('click', async () => {
        $$('[data-v]', d).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        $('[data-view]', d).textContent = '正在读取……';
        try {
          const one1 = one(await S.backend.rpc('ck_memo_versions', { p_id: m.id, p_version: Number(b.dataset.v) }));
          if (!alive()) return;
          if (one1.status !== 'ok') throw new Error('这一版已经不在了');
          picked = one1.version;
          $('[data-view]', d).innerHTML = versionHtml(cleanBlocks(picked.body && picked.body.blocks));
          $('[data-restore]', d).disabled = false;
        } catch (error) { $('[data-view]', d).textContent = `读不到：${(error && error.message) || error}`; }
      }));
    } catch (error) {
      if (alive()) $('[data-list]', d).innerHTML = `<li class="mm-quiet">${esc(missingFn(error) ? `后台还没开通云间笔记（${SQL}）。` : netFn(error) ? '离线中，联网以后再看。' : `读不到：${(error && error.message) || error}`)}</li>`;
    }
    if (!alive()) return;
    $('[data-restore]', d).addEventListener('click', () => {
      if (!picked || ed.memo !== m) return;
      const blocks = cleanBlocks(picked.body && picked.body.blocks);
      d.onclose = null;
      d.close();
      m.snap = true;
      commit('restore', blocks, null, { focus: false });
      toast(`已恢复到${md(new Date(Number(picked.saved_at)))}${hm(Number(picked.saved_at))}的一版（${MOD}Z 可以撤销）`);
    });
  }
  // 旧版本列表上的说明：没采用的那一份（lost，版本号是负数）、被较新的改动盖掉的那一份（replaced）都写明
  function verLabel(v) {
    const other = v.device && v.device !== S.device;
    if (v.kind === 'lost') return `${other ? '另一台设备' : '这台设备'}上较早的改动（${md(new Date(Number(v.edited_at)))}${hm(Number(v.edited_at))}改的），没有采用`;
    if (v.kind === 'replaced') return `第${v.version}版，后来被较新的改动盖掉${other ? '（另一台设备存的）' : ''}`;
    return `第${v.version}版${other ? '，另一台设备存的' : ''}`;
  }
  function versionHtml(blocks) {
    if (!blocks.some((b) => b.t === 'hr' || textOf(b).trim())) return '<p class="mm-quiet">（这一版是空的：刚新建、还没写字的时候）</p>';
    return blocks.map((b) => {
      if (b.t === 'hr') return '<hr>';
      const text = esc(textOf(b));
      if (isHead(b.t)) return `<div class="mm-v-${b.t}">${text}</div>`;
      if (b.t === 'todo') return `<div class="${b.c ? 'mm-v-done' : ''}">${b.c ? '☑' : '☐'} ${text}</div>`;
      if (b.t === 'ul') return `<div>• ${text}</div>`;
      if (b.t === 'ol') return `<div>· ${text}</div>`;
      return `<div>${text || '&nbsp;'}</div>`;
    }).join('');
  }

  // ---------------- 导出、打印 ----------------
  const fileStem = (m) => `云间笔记_${(m.title || '新笔记').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40)}_${ymd(today()).replace(/-/g, '')}`;
  function mdInline(runs) {
    return runs.map((r) => {
      let s = r.t.replace(/([\\`*_[\]])/g, '\\$1');
      if (r.m) s = `==${s}==`;
      if (r.i) s = `*${s}*`;
      if (r.b) s = `**${s}**`;
      if (r.a) s = `[${s}](${r.a})`;
      return s;
    }).join('');
  }
  function toMarkdown(m) {
    const lines = [];
    let n = 0;
    m.blocks.forEach((b, i) => {
      n = b.t === 'ol' ? (i > 0 && m.blocks[i - 1].t === 'ol' ? n + 1 : 1) : 0;
      if (b.t === 'hr') { lines.push('', '---', ''); return; }
      const parts = mdInline(runsOf(b.h)).split('\n');
      const cont = (indent) => parts.slice(1).map((l) => `${indent}${l}`);
      if (isHead(b.t)) { lines.push('', `${'#'.repeat(levelOf(b.t))} ${parts.join(' ')}`, ''); return; }
      if (b.t === 'todo') { lines.push(`- [${b.c ? 'x' : ' '}] ${parts[0]}`, ...cont('  ')); return; }
      if (b.t === 'ul') { lines.push(`- ${parts[0]}`, ...cont('  ')); return; }
      if (b.t === 'ol') { lines.push(`${n}. ${parts[0]}`, ...cont('   ')); return; }
      lines.push(parts.join('  \n'), '');
    });
    return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
  }
  function exportMarkdown(m) {
    syncDom('type');
    const O = window.ClassLive && window.ClassLive.office;
    const blob = new Blob([toMarkdown(m)], { type: 'text/markdown;charset=utf-8' });
    if (O) O.save(blob, `${fileStem(m)}.md`);
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${fileStem(m)}.md`; a.click(); }
    toast('已导出 Markdown');
  }
  // Word：汉字宋体、英文数字 Times New Roman、标题黑体，两端对齐，A4、1 英寸页边距、1.5 倍行距；直引号按段落奇偶换成弯引号，弯引号单独一段文字设宋体（ClassLive.office 同一做法）
  function wordRuns(O, runs, base = {}) {
    const SONG = '<w:rFonts w:ascii="宋体" w:hAnsi="宋体" w:eastAsia="宋体" w:cs="宋体"/>';
    const fonts = (east) => `<w:rFonts w:ascii="Times New Roman" w:hAnsi="${east}" w:eastAsia="${east}" w:cs="Times New Roman"/>`;
    const text = runs.map((r) => r.t).join('');
    const curled = O.curly(text);   // 按整段的奇偶换引号，再按原来的分段切回去
    let pos = 0;
    return runs.map((r) => {
      const t = curled.slice(pos, pos + r.t.length);
      pos += r.t.length;
      const props = (font) => `<w:rPr>${font}${r.b || base.bold ? '<w:b/><w:bCs/>' : ''}${r.i ? '<w:i/><w:iCs/>' : ''}${r.a ? '<w:color w:val="1F5A50"/>' : base.color ? `<w:color w:val="${base.color}"/>` : ''}`
        + `<w:sz w:val="${base.size || 24}"/><w:szCs w:val="${base.size || 24}"/>${r.m ? '<w:highlight w:val="yellow"/>' : ''}${r.a ? '<w:u w:val="single"/>' : ''}</w:rPr>`;
      return t.split(/([“”‘’]|\n)/).filter(Boolean).map((part) => {
        if (part === '\n') return '<w:r><w:br/></w:r>';
        if (/^[“”‘’]$/.test(part)) return `<w:r>${props(SONG)}<w:t xml:space="preserve">${O.xml(part)}</w:t></w:r>`;
        return `<w:r>${props(fonts(base.east || '宋体'))}<w:t xml:space="preserve">${O.xml(part)}</w:t></w:r>`;
      }).join('');
    }).join('');
  }
  function wordPara(inner, { jc = 'both', before = 0, after = 60, indent = '', keep = false, border = false } = {}) {
    return `<w:p><w:pPr>${keep ? '<w:keepNext/>' : ''}${border ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="4" w:color="999999"/></w:pBdr>' : ''}<w:spacing w:before="${before}" w:after="${after}" w:line="360" w:lineRule="auto"/>${indent}<w:jc w:val="${jc}"/></w:pPr>${inner}</w:p>`;
  }
  function toWordXml(m) {
    const O = window.ClassLive.office;
    let body = O.para(m.title || '云间笔记', 'title');
    body += O.para(`云间笔记${m.folder ? ` · ${m.folder}` : ''} · 导出时间：${stamp()}`, 'subtitle');
    let n = 0;
    m.blocks.forEach((b, i) => {
      n = b.t === 'ol' ? (i > 0 && m.blocks[i - 1].t === 'ol' ? n + 1 : 1) : 0;
      if (b.t === 'hr') { body += wordPara('', { border: true, after: 120 }); return; }
      const runs = runsOf(b.h);
      if (b === m.blocks[0] && isHead(b.t) && plain(runs).trim() === (m.title || '').trim()) return;   // 第一行就是标题：上面已经写了
      if (b.t === 'h1') { body += wordPara(wordRuns(O, runs, { bold: true, size: 32, east: '黑体' }), { jc: 'left', before: 240, after: 120, keep: true }); return; }
      if (b.t === 'h2') { body += wordPara(wordRuns(O, runs, { bold: true, size: 28, east: '黑体' }), { jc: 'left', before: 180, after: 80, keep: true }); return; }
      if (b.t === 'h3') { body += wordPara(wordRuns(O, runs, { bold: true, size: 24, east: '黑体' }), { jc: 'left', before: 120, after: 60, keep: true }); return; }
      const hang = '<w:ind w:left="480" w:hanging="480"/>';
      if (b.t === 'todo') { body += wordPara(wordRuns(O, [{ t: b.c ? '☑ ' : '☐ ' }].concat(runs), { color: b.c ? '6D6259' : '' }), { indent: hang }); return; }
      if (b.t === 'ul') { body += wordPara(wordRuns(O, [{ t: '• ' }].concat(runs)), { indent: hang }); return; }
      if (b.t === 'ol') { body += wordPara(wordRuns(O, [{ t: `${n}. ` }].concat(runs)), { indent: hang }); return; }
      body += wordPara(wordRuns(O, runs), { indent: plain(runs).trim() ? '<w:ind w:firstLine="480"/>' : '' });
    });
    return body;
  }
  function exportWord(m) {
    syncDom('type');
    const O = window.ClassLive && window.ClassLive.office;
    if (!O) { toast('导出 Word 要用到工作台的导出工具，没有加载到。'); return; }
    O.save(O.docx(toWordXml(m)), `${fileStem(m)}.docx`);
    toast('已导出 Word');
  }
  function printMemo(m) {
    syncDom('type');
    let box = $('.mm-print');
    if (!box) { box = document.createElement('div'); box.className = 'mm-print'; document.body.appendChild(box); }
    let n = 0;
    box.innerHTML = `<h1>${esc(m.title || '云间笔记')}</h1><p class="mm-p-meta">云间笔记${m.folder ? ` · ${esc(m.folder)}` : ''} · 打印时间：${stamp()}</p>`
      + m.blocks.map((b, i) => {
        n = b.t === 'ol' ? (i > 0 && m.blocks[i - 1].t === 'ol' ? n + 1 : 1) : 0;
        if (b.t === 'hr') return '<hr>';
        const inner = htmlOf(runsOf(b.h));
        if (i === 0 && isHead(b.t) && textOf(b).trim() === (m.title || '').trim()) return '';
        if (isHead(b.t)) return `<p class="mm-p-${b.t}">${inner}</p>`;
        if (b.t === 'todo') return `<p class="mm-p-item${b.c ? ' mm-p-done' : ''}">${b.c ? '☑' : '☐'} ${inner}</p>`;
        if (b.t === 'ul') return `<p class="mm-p-item">• ${inner}</p>`;
        if (b.t === 'ol') return `<p class="mm-p-item">${n}. ${inner}</p>`;
        return `<p>${inner || '&nbsp;'}</p>`;
      }).join('');
    document.body.classList.add('mm-printing');
    const done = () => { document.body.classList.remove('mm-printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => { window.print(); setTimeout(done, 1500); }, 50);
  }

  // ---------------- “日程”某一天：笔记里这一天的条目 ----------------
  function dayItems(key) {
    const out = [];
    liveMemos().forEach((m) => {
      m.blocks.forEach((b, i) => {
        if (!isHead(b.t) || b.date !== key) return;
        const end = sectionEnd(m.blocks, i);
        const items = m.blocks.slice(i + 1, end).filter((x) => x.t !== 'hr' && textOf(x).trim()).map((x) => ({ id: x.id, t: x.t, c: Boolean(x.c), text: textOf(x).replace(/\n+/g, ' ').slice(0, 160) }));
        out.push({ memo: m.id, title: m.title || '新笔记', head: b.id, headText: textOf(b).split('\n')[0], items, edited: m.edited });
      });
    });
    return out.sort((a, b) => b.edited - a.edited);
  }
  function renderPlannerDay(side, key) {
    if (!side || !key || !side.isConnected) return;
    let box = side.querySelector('[data-pl-memo]');
    if (!box) {
      box = document.createElement('section');
      box.className = 'pl-memo';
      box.dataset.plMemo = '';
      const day = side.querySelector('.pl-day');
      const form = day && day.querySelector('[data-pl-ev-form]');
      if (form) day.insertBefore(box, form); else if (day && day.nextSibling) side.insertBefore(box, day.nextSibling); else side.appendChild(box);
      box.addEventListener('click', (event) => {
        const go = event.target.closest('[data-memo-goto]');
        if (go) { const [memo, block] = go.dataset.memoGoto.split('|'); openEntry({ memo, block }); return; }
        const add = event.target.closest('[data-memo-newday]');
        if (add) openEntry({ day: add.dataset.memoNewday });
      });
    }
    box.dataset.day = key;
    if (!S.loaded) { box.innerHTML = `<h3>${I.notes}云间笔记<small>正在读取……</small></h3>`; return; }
    const list = dayItems(key);
    const MAX = 10;
    box.innerHTML = `<h3>${I.notes}云间笔记<small>${list.length ? '这一天标题下的条目，点了回到笔记' : '这一天'}</small></h3>`
      + (list.length ? list.map((g) => `<div class="pl-memo-note"><button type="button" class="pl-memo-head" data-memo-goto="${esc(g.memo)}|${esc(g.head)}">《${esc(g.title)}》${esc(g.headText)}</button>
          ${g.items.length ? `<ul>${g.items.slice(0, MAX).map((it) => `<li class="${it.t === 'todo' ? `is-todo${it.c ? ' is-done' : ''}` : isHead(it.t) ? 'is-h' : ''}"><button type="button" data-memo-goto="${esc(g.memo)}|${esc(it.id)}">${it.t === 'todo' ? '<i aria-hidden="true"></i>' : ''}<span>${esc(it.text)}</span></button></li>`).join('')}</ul>${g.items.length > MAX ? `<p class="pl-memo-more">还有${g.items.length - MAX}条</p>` : ''}` : '<p class="pl-memo-more">标题下面还没有写东西。</p>'}</div>`).join('')
        : `<p class="pl-quiet">云间笔记里还没有这一天的标题。</p><button type="button" class="pl-memo-new" data-memo-newday="${esc(key)}">在云间笔记里记这一天</button>`);
  }
  function replanDay() {
    const d = S.plannerDay;
    if (d && d.side && d.side.isConnected) renderPlannerDay(d.side, d.day);
  }
  document.addEventListener('classlive:planner-day', (event) => {
    const d = event.detail || {};
    S.plannerDay = d;
    renderPlannerDay(d.side, d.day);
  });
  function openPlannerDay(key) {
    const P = window.ClassLivePlanner;
    if (!P || !P.peek || !parseDay(key)) { toast('日程还没有加载。'); return; }
    close();
    P.peek.openDay(key);
  }
  // 从“日程”点“在云间笔记里记这一天”：加到最近改过的、有日期标题的那篇（没有就新建一篇），按日期放好
  function addDay(key) {
    const cand = liveMemos().filter((m) => m.blocks.some((b) => b.date)).sort((a, b) => b.edited - a.edited)[0];
    const h = newBlock('h1', htmlOf([{ t: dateTitle(key) }]), { date: key });
    const after = newBlock('todo');
    if (!cand) { newMemo({ blocks: [newBlock('h1', htmlOf([{ t: '备课与备忘' }])), h, after] }); setSel(caretAt(point(after.id, 0))); flash(h.id); return; }
    selectMemo(cand.id);
    const exist = ed.blocks.find((b) => b.date === key);
    if (exist) { goBlock(exist.id); flash(exist.id); return; }
    let at = ed.blocks.findIndex((b) => b.date && b.date > key && isHead(b.t));
    if (at < 0) at = ed.blocks.length;
    insertBlocks([h, after], { at, caret: after, flash: h.id });
    requestAnimationFrame(() => { const el = blockEl(h.id); if (el) ed.scroll.scrollTop = Math.max(0, el.offsetTop - 70); });
  }

  // ---------------- 入口卡片上的一句话 ----------------
  let sumTimer = 0;
  function summarySoon() { clearTimeout(sumTimer); sumTimer = setTimeout(paintSummary, 300); }
  function summary() {
    if (!S.loaded) return { notes: 0, today: 0, loaded: false };
    const key = ymd(today());
    const notes = liveMemos().length;
    let open = 0;
    liveMemos().forEach((m) => m.blocks.forEach((b, i) => {
      if (!isHead(b.t) || b.date !== key) return;
      const end = sectionEnd(m.blocks, i);
      open += m.blocks.slice(i + 1, end).filter((x) => x.t === 'todo' && !x.c && textOf(x).trim()).length;
    }));
    return { notes, today: open, loaded: true };
  }
  function paintSummary() {
    const s = summary();
    const text = !s.loaded ? '记 prompt、备忘和备课笔记' : s.notes ? `共${s.notes}篇${s.today ? `；今天还有${s.today}项没勾` : ''}` : '还没有笔记，点开新建一篇';
    $$('[data-memo-summary]').forEach((el) => { el.textContent = text; });
    replanDay();
  }

  // ---------------- 打开、关上 ----------------
  // 入口（阶段 391）：笔记标签页里就地打开；工作台标签页里开（或回到）笔记标签页，开不了（浏览器拦了弹出窗口）就地打开
  function openEntry(opts = {}) {
    if (TAB) { open(opts); return; }
    let win = null;
    try { win = window.open(tabUrl(opts), TAB_NAME); } catch (error) { win = null; }
    if (win) { try { win.focus(); } catch (error) { /* 忽略 */ } } else open(opts);
  }
  // 笔记标签页：登录好、笔记读进来以后按地址里的参数打开（note／block 跳到某篇某段，day 记这一天）；一次性的参数用过就从地址里去掉，刷新不会重复“记这一天”
  function openFromUrl() {
    const opts = {};
    try {
      const q = new URLSearchParams(location.search);
      if (q.get('note')) opts.memo = q.get('note');
      if (q.get('block')) opts.block = q.get('block');
      if (parseDay(q.get('day') || '')) opts.day = q.get('day');
      if (opts.memo || opts.block || opts.day) history.replaceState(history.state, '', `${location.pathname}?memo=1${location.hash}`);
    } catch (error) { /* 忽略 */ }
    try { window.name = TAB_NAME; } catch (error) { /* 忽略 */ }   // 手动输地址、右键“在新标签页打开”来的：也认作那个笔记标签页
    open(opts);
  }
  // 笔记标签页里点左上角“←”：存好、关掉这个标签页；浏览器不让关（不是点出来的标签页）就留在这一页、回到工作台
  function exitTab() {
    close();
    backupNow();
    try { window.close(); } catch (error) { /* 忽略 */ }
    setTimeout(() => { if (!window.closed) { try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (error) { /* 忽略 */ } } }, 300);
  }
  function open(opts = {}) {
    build();
    if (window.ClassLivePlanner && document.body.classList.contains('is-planner')) window.ClassLivePlanner.close();
    document.body.classList.add('is-memo');
    ed.view.hidden = false;
    if (TAB) { if (!S.pageTitle) S.pageTitle = document.title; document.title = '云间笔记'; }
    $$('[data-memo-open]').forEach((b) => { if (b.classList.contains('tw-plan-btn')) b.setAttribute('aria-pressed', 'true'); });
    window.scrollTo(0, 0);
    try { sessionStorage.setItem('teacher:memo-open', '1'); } catch (error) { /* 忽略 */ }
    const go = () => {
      paintFolders();
      paintList();
      paintStatus();
      if (S.ui.toc == null) S.ui.toc = window.innerWidth >= 1280;
      toggleToc(Boolean(S.ui.toc) && window.innerWidth > 1100);
      if (opts.day) { addDay(opts.day); return; }
      const target = opts.memo && S.memos.has(opts.memo) ? opts.memo : (ed.memo && S.memos.has(ed.memo.id) ? ed.memo.id : S.ui.memo && S.memos.has(S.ui.memo) && !S.memos.get(S.ui.memo).gone ? S.ui.memo : '');
      if (opts.memo) {
        const m = S.memos.get(opts.memo);
        if (m && m.trashed) S.ui.folder = '*trash'; else if (m && S.ui.folder !== '*all' && S.ui.folder !== m.folder) S.ui.folder = '*all';
        S.ui.q = '';
        $('[data-mm-q]', ed.view).value = '';
        paintFolders();
        paintList();
      }
      if (target) selectMemo(target, { block: opts.block, keepView: !opts.memo && window.matchMedia('(max-width: 760px)').matches });
      else showEmpty();
      if (!target && window.matchMedia('(max-width: 760px)').matches) setView('list');
      layoutSoon();
      requestAnimationFrame(toolHints);
      if (S.lastPull && Date.now() - S.lastPull > 15000) pull();
      const p = PL();
      if (p && !p.loaded()) p.load().then(() => { layoutSoon(); }).catch(() => {});
    };
    if (S.loaded) go(); else { showEmpty(); paintList(); (S.loading || load()).then(go); }
  }
  function close() {
    if (!ed.view || ed.view.hidden) return;
    if (TAB && S.pageTitle) document.title = S.pageTitle;
    syncDom('type');
    if (S.unwritten.size) flushWrite();
    closeMenu();
    closeWc();
    if (ed.dialog.open) ed.dialog.close();
    document.body.classList.remove('is-memo');
    ed.view.hidden = true;
    $$('[data-memo-open]').forEach((b) => { if (b.classList.contains('tw-plan-btn')) b.setAttribute('aria-pressed', 'false'); });
    try { sessionStorage.removeItem('teacher:memo-open'); } catch (error) { /* 忽略 */ }
    summarySoon();
  }
  async function leave() {
    // 退出登录前：把没存的存好、尽量传上去（最多等 4 秒）；已经同步到云端的从这台电脑上清掉，没同步的留着下次登录补传
    try {
      if (ed.memo) syncDom('type');
      await flushWrite();
      if (S.backend && navigator.onLine) await Promise.race([push(), new Promise((r) => setTimeout(r, 4000))]);
      if (!S.store) return;
      for (const m of Array.from(S.memos.values())) if (!m.dirty && !m.op && m.ver) await S.store.del(m.id).catch(() => {});
      await S.store.setMeta('since', null).catch(() => {});
      backupNow();
    } catch (error) { console.warn('[云间笔记] 退出前没有收拾完', error); }
  }

  document.addEventListener('click', (event) => {
    const openBtn = event.target.closest('[data-memo-open]');
    if (openBtn) {
      if (!TAB) {
        // 工作台标签页：开（或回到）笔记标签页。链接上按着 ⌘／Ctrl／⇧ 点、用中键点的，交给浏览器自己开
        if (openBtn.matches('a[href]') && (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1)) return;
        event.preventDefault();
        openEntry();
        return;
      }
      event.preventDefault();
      if (ed.view && !ed.view.hidden && openBtn.classList.contains('tw-plan-btn')) close(); else open();
      return;
    }
    if (event.target.closest('[data-planner-open]') && ed.view && !ed.view.hidden) close();
  }, true);
  window.addEventListener('online', () => { if (S.loaded) { setCloud(S.cloud === 'offline' ? 'wait' : S.cloud); pull(); schedulePush(0); } });
  window.addEventListener('offline', () => { setCloud('offline'); });
  document.addEventListener('visibilitychange', () => {
    if (!S.loaded) return;
    if (document.hidden) { backupNow(); flushWrite(); push(); }
    else if (Date.now() - S.lastPull > 20000) pull();
  });
  window.addEventListener('pagehide', () => { backupNow(); if (S.unwritten.size) flushWrite(); if (anyPending()) push(); });
  setInterval(() => { if (S.loaded && ed.view && !ed.view.hidden && !document.hidden && Date.now() - S.lastPull > 60000) pull(); }, 15000);

  // 工作台标签页顶栏的“笔记”按钮现在只是入口（在新标签页打开），不再有“按下”的样子
  if (!TAB) $$('.tw-plan-btn[data-memo-open]').forEach((b) => { b.removeAttribute('aria-pressed'); b.title = '云间笔记：记 prompt、备忘和备课笔记（在新标签页打开）'; });
  window.ClassLiveMemo = {
    ready(backend, opts = {}) {
      S.backend = backend || null;
      S.courses = Array.isArray(opts.courses) ? opts.courses : [];
      load().then(() => {
        if (TAB) { openFromUrl(); return; }
        let reopen = false;
        try { reopen = sessionStorage.getItem('teacher:memo-open') === '1'; } catch (error) { reopen = false; }
        if (reopen) open();
      });
    },
    open,
    close,
    leave,
    summary,
    paintSummary,
    dayItems,
    // 测试用：读数据、直接调内部函数（不改变正式的行为）
    debug: {
      S, ed,
      runsOf, htmlOf, domRuns, plain, sortGroup, groupRange,
      sync: () => syncDom('type'), push, pull, flushWrite, backupNow,
      wordStats, memoStats, sectionStats, selectionWords, renders: () => ed.renders || 0, canon, mergedMeta, switching: () => Array.from(S.switching.keys()),
      toMarkdown, toWordXml, weekPlanRange: (a, b) => weekPlanRange(parseDay(a), parseDay(b)), dateTitle, dateChip, classChip,
      undo, redo, toggleCheck, toggleFold, moveTo, setType, toggleMark, openSearch, closeSearch, newMemo, selectMemo, getSel, setSel,
      history: () => { const h = ed.memo ? histories.get(ed.memo.id) : null; return h ? { undo: h.undo.length, redo: h.redo.length } : { undo: 0, redo: 0 }; },
    },
  };
})();
