/* 云间笔记（教师工作台；2026-12-09 阶段 376）
 * 老师（2026-12-09）：“同时制作一个类似于 mac 记事本的功能页面接入到教师控制台中，我主要用来记 prompt、备忘和笔记等。……一级标题……搜索一级标题下面的所有内容……
 *   每条 prompt 前面都有个核对清单的按钮……已完成的自动放到未完成下方，按照最近完成的放最上面……按照日期设置备忘……二级标题是班级……
 *   风格可以参照苹果系统自带的备忘录……跟课表、日程和校历结合起来，实现联动……撤销和恢复……自动保存。”
 *
 * 样子：工作台里的一块全屏工作区（同“课表／日程／校历”的开法），三栏——文件夹与搜索｜笔记列表（置顶、今天、昨天、过去 7 天、更早）｜编辑区；手机上逐层进入。
 * 入口：顶栏“笔记”（[data-memo-open]）、“我的课堂”的“云间笔记”卡片（live-teacher.js 的 renderHub）、“日程”某一天详情里列出的笔记条目。
 *
 * 编辑器（自己写的分块编辑器，不用外部库）：一个可编辑的大框（contenteditable）里一段一块：一级／二级／三级标题、正文、核对清单、项目符号、编号、分隔线；
 *   行内有加粗、斜体、下划线、删除线、高亮、链接。打字、中文输入法交给浏览器；回车拆块、退格并块、跨块选中后删除或输入、粘贴（只按纯文本）、剪切由这里接管，改的是数据，再画出来。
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
 * 和课表、日程、校历联动（live-planner.js 的只读接口 ClassLivePlanner.peek）：插入“日期标题”“班级标题”；“按课表生成备课”；日期小牌显示教学周和节假日，
 *   点它打开“日程”的这一天；班级小牌显示下次上课时间；“日程”某一天的详情里列出笔记里这一天标题下的条目（classlive:planner-day 事件），点了回到笔记对应位置。
 * 其他：置顶、文件夹、删除进“最近删除”（30 天后不再显示）、后台每篇留最近 20 个旧版本可回看恢复、导出 Markdown／Word（ClassLive.office）、打印。
 * 字数（2026-12-09 下午，老师：“云间笔记要能够统计每篇笔记的字数”）：口径同 Word 的“字数”（wordStats 纯函数）；编辑区顶上那行时间后面“共N字”，选中时“已选N字／共M字”，
 *   点开是“字数统计”小面板（字数、字符数、段落数、核对清单、各一级标题下的字数）；列表每篇的时间后面也写字数。只在网页上算，不存后台；按段、按篇缓存，不拖慢打字。
 * 2026-12-17（阶段 401）老师：“云间笔记再设置一个隐私模式，可以对里面的每篇笔记（右上角可以上锁，可以再加一层密码），需要输入4位或6位数密码才能打开并看到这篇笔记。
 *   加入下划线和删除线选项，插入班级标题可以设置想要的周数，而不是只有下一周。笔记本为什么有时候不能用回车键插入标记内容？创建新笔记的时候分几种类型……”
 *   · 单独上锁：见“每篇笔记单独上锁”一段（后台 ck_memo_open／ck_memo_lock，tools/cloudbase-pg-20261217-云间笔记上锁.sql）；这台电脑上只存密文，锁着的时候内存里也没有正文；
 *     标题锁着也看得见，所以没写标题的（平时拿第一行字当标题）锁上以后写“没写标题的笔记”（headTitle、titleOf；后台 ck_memo_titled 同一个规矩）；
 *   · 三种笔记：prompt 清单、上课内容、普通笔记（KINDS、fitKind），记在正文 JSON 的 kind 里；以前写的没有 kind，照旧；一组清单全用完收起来了，上面出一行“＋ 写一条”（addLine、addOpen）；
 *   · 班级标题可以指定第几周（段落上的 w、wm；见“第几周”一段）；
 *   · 回车（sticky、nextType、splitAtSel）和输入法拼写的收尾（finishComp、settleComp、endIme）；
 *   · 同一台电脑几个标签页共用一份本机存储：每一条记着是哪一页写的、包含了哪几页的内容（wb、wt、seen；holds、setAside、settleAside），都断着网改了同一篇也不互相盖掉。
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
    if (opts.todos) q.set('todos', typeof opts.todos === 'string' ? opts.todos : '1');
    if (opts.tag) q.set('tag', opts.tag);
    return `${location.pathname}?${q.toString()}`;
  };
  // 笔记在另一个标签页里改了：那边存上云端以后喊一声，这边（工作台标签页卡片上的数字、“日程”里的笔记条目）隔 1 秒多跟着读一次
  let bc = null;
  let bcTimer = 0;
  try {
    bc = new BroadcastChannel('classlive-memo');
    // 那边刚给一篇上了锁、换了密码（'lock'）：不等，马上读一次云端，把这边的明文清掉
    bc.onmessage = (event) => { clearTimeout(bcTimer); bcTimer = setTimeout(() => { if (S.loaded) pull(); }, event.data === 'lock' ? 0 : 1200); };
  } catch (error) { bc = null; }
  const shout = (what = 'saved') => { try { if (bc) bc.postMessage(what); } catch (error) { /* 忽略 */ } };

  // ---------------- 常量与小工具 ----------------
  const SQL = 'tools/cloudbase-pg-20261209-云间笔记.sql';
  const LOCK_SQL = 'tools/cloudbase-pg-20261217-云间笔记上锁.sql';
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
  const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent || '') || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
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
  // ---- 本机加密（纯函数；测试/gcm401.test.cjs 按这两行标记截出来，和系统自带的 AES-GCM 对着测）开始 ----
  // 上了锁的笔记存在这台电脑上的是密文：AES-256-GCM，钥匙由密码派生（PBKDF2-SHA256）。解密用浏览器自带的 crypto.subtle；
  // 加密自己算一份同步的：关页面那一刻（pagehide）等不到异步的 crypto.subtle，最后一两秒打的字也要存得下来，又不能存明文
  const AES = (() => {
    const S = new Uint8Array(256);
    const T = new Uint32Array(256);
    const rotl8 = (x, n) => ((x << n) | (x >>> (8 - n))) & 255;
    let p = 1;
    let q = 1;
    do {
      p = (p ^ (p << 1) ^ (p & 128 ? 0x11b : 0)) & 255;
      q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255;
      if (q & 128) q ^= 9;
      S[p] = q ^ rotl8(q, 1) ^ rotl8(q, 2) ^ rotl8(q, 3) ^ rotl8(q, 4) ^ 0x63;
    } while (p !== 1);
    S[0] = 0x63;
    for (let i = 0; i < 256; i += 1) { const s = S[i]; const s2 = ((s << 1) ^ (s & 128 ? 0x11b : 0)) & 255; T[i] = ((s2 << 24) | (s << 16) | (s << 8) | (s2 ^ s)) >>> 0; }
    const sub = (w) => ((S[w >>> 24] << 24) | (S[(w >>> 16) & 255] << 16) | (S[(w >>> 8) & 255] << 8) | S[w & 255]) >>> 0;
    const ror = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
    function expand(raw) {
      const w = new Uint32Array(60);
      for (let i = 0; i < 8; i += 1) w[i] = ((raw[4 * i] << 24) | (raw[4 * i + 1] << 16) | (raw[4 * i + 2] << 8) | raw[4 * i + 3]) >>> 0;
      let rc = 1;
      for (let i = 8; i < 60; i += 1) {
        let t = w[i - 1];
        if (i % 8 === 0) { t = (sub(ror(t, 24)) ^ (rc << 24)) >>> 0; rc <<= 1; } else if (i % 8 === 4) t = sub(t);
        w[i] = (w[i - 8] ^ t) >>> 0;
      }
      return w;
    }
    // 加密一个 16 字节的块（四个 32 位数，大端），结果写进 out
    function block(w, a, b, c, d, out) {
      let s0 = a ^ w[0]; let s1 = b ^ w[1]; let s2 = c ^ w[2]; let s3 = d ^ w[3];
      for (let r = 4; r < 56; r += 4) {
        const t0 = T[s0 >>> 24] ^ ror(T[(s1 >>> 16) & 255], 8) ^ ror(T[(s2 >>> 8) & 255], 16) ^ ror(T[s3 & 255], 24) ^ w[r];
        const t1 = T[s1 >>> 24] ^ ror(T[(s2 >>> 16) & 255], 8) ^ ror(T[(s3 >>> 8) & 255], 16) ^ ror(T[s0 & 255], 24) ^ w[r + 1];
        const t2 = T[s2 >>> 24] ^ ror(T[(s3 >>> 16) & 255], 8) ^ ror(T[(s0 >>> 8) & 255], 16) ^ ror(T[s1 & 255], 24) ^ w[r + 2];
        const t3 = T[s3 >>> 24] ^ ror(T[(s0 >>> 16) & 255], 8) ^ ror(T[(s1 >>> 8) & 255], 16) ^ ror(T[s2 & 255], 24) ^ w[r + 3];
        s0 = t0; s1 = t1; s2 = t2; s3 = t3;
      }
      out[0] = (((S[s0 >>> 24] << 24) | (S[(s1 >>> 16) & 255] << 16) | (S[(s2 >>> 8) & 255] << 8) | S[s3 & 255]) ^ w[56]) >>> 0;
      out[1] = (((S[s1 >>> 24] << 24) | (S[(s2 >>> 16) & 255] << 16) | (S[(s3 >>> 8) & 255] << 8) | S[s0 & 255]) ^ w[57]) >>> 0;
      out[2] = (((S[s2 >>> 24] << 24) | (S[(s3 >>> 16) & 255] << 16) | (S[(s0 >>> 8) & 255] << 8) | S[s1 & 255]) ^ w[58]) >>> 0;
      out[3] = (((S[s3 >>> 24] << 24) | (S[(s0 >>> 16) & 255] << 16) | (S[(s1 >>> 8) & 255] << 8) | S[s2 & 255]) ^ w[59]) >>> 0;
    }
    // GHASH 的表：第 j 个半字节取值 n 时要异或进来的 128 位数
    function table(h) {
      const M = new Uint32Array(32 * 16 * 4);
      let v0 = h[0]; let v1 = h[1]; let v2 = h[2]; let v3 = h[3];
      for (let i = 0; i < 128; i += 1) {
        const j = i >> 2;
        const bit = 8 >> (i & 3);
        for (let n = 0; n < 16; n += 1) if (n & bit) { const k = (j * 16 + n) * 4; M[k] ^= v0; M[k + 1] ^= v1; M[k + 2] ^= v2; M[k + 3] ^= v3; }
        const low = v3 & 1;
        v3 = ((v3 >>> 1) | (v2 << 31)) >>> 0; v2 = ((v2 >>> 1) | (v1 << 31)) >>> 0; v1 = ((v1 >>> 1) | (v0 << 31)) >>> 0; v0 = v0 >>> 1;
        if (low) v0 = (v0 ^ 0xe1000000) >>> 0;
      }
      return M;
    }
    function key(raw) {
      const w = expand(raw);
      const h = new Uint32Array(4);
      block(w, 0, 0, 0, 0, h);
      return { w, M: table(h) };
    }
    // 加密：iv 12 字节；返回 密文＋16 字节校验（和 crypto.subtle.encrypt 的 AES-GCM 一样的排法）
    function seal(k, iv, data) {
      const n = data.length;
      const out = new Uint8Array(n + 16);
      const { w, M } = k;
      const i0 = ((iv[0] << 24) | (iv[1] << 16) | (iv[2] << 8) | iv[3]) >>> 0;
      const i1 = ((iv[4] << 24) | (iv[5] << 16) | (iv[6] << 8) | iv[7]) >>> 0;
      const i2 = ((iv[8] << 24) | (iv[9] << 16) | (iv[10] << 8) | iv[11]) >>> 0;
      const ks = new Uint32Array(4);
      let y0 = 0; let y1 = 0; let y2 = 0; let y3 = 0;
      const mul = () => {
        let z0 = 0; let z1 = 0; let z2 = 0; let z3 = 0;
        for (let j = 0; j < 32; j += 1) {
          const word = j < 8 ? y0 : j < 16 ? y1 : j < 24 ? y2 : y3;
          const at = (j * 16 + ((word >>> (28 - 4 * (j & 7))) & 15)) * 4;
          z0 ^= M[at]; z1 ^= M[at + 1]; z2 ^= M[at + 2]; z3 ^= M[at + 3];
        }
        y0 = z0 >>> 0; y1 = z1 >>> 0; y2 = z2 >>> 0; y3 = z3 >>> 0;
      };
      let ctr = 2;
      for (let pos = 0; pos < n; pos += 16, ctr += 1) {
        block(w, i0, i1, i2, ctr >>> 0, ks);
        const m = Math.min(16, n - pos);
        for (let j = 0; j < m; j += 1) out[pos + j] = data[pos + j] ^ ((ks[j >> 2] >>> (24 - 8 * (j & 3))) & 255);
        let c0 = 0; let c1 = 0; let c2 = 0; let c3 = 0;
        for (let j = 0; j < m; j += 1) { const b = out[pos + j] << (24 - 8 * (j & 3)); if (j < 4) c0 |= b; else if (j < 8) c1 |= b; else if (j < 12) c2 |= b; else c3 |= b; }
        y0 = (y0 ^ c0) >>> 0; y1 = (y1 ^ c1) >>> 0; y2 = (y2 ^ c2) >>> 0; y3 = (y3 ^ c3) >>> 0;
        mul();
      }
      y2 = (y2 ^ Math.floor(n / 0x20000000)) >>> 0;   // 长度（按位数）：高 32 位、低 32 位
      y3 = (y3 ^ (n << 3)) >>> 0;
      mul();
      block(w, i0, i1, i2, 1, ks);
      [y0 ^ ks[0], y1 ^ ks[1], y2 ^ ks[2], y3 ^ ks[3]].forEach((x, i) => { for (let j = 0; j < 4; j += 1) out[n + 4 * i + j] = (x >>> (24 - 8 * j)) & 255; });
      return out;
    }
    return { key, seal };
  })();
  const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (text) => Uint8Array.from(atob(String(text || '')), (c) => c.charCodeAt(0));
  // ---- 本机加密（纯函数）结束 ----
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
      pinFill: svg('<path d="M9.5 3.5h5l-.8 5.6 3.3 3.4H7l3.3-3.4z" fill="currentColor"/><path d="M12 12.5v8"/>'),
      flag: svg('<path d="M5.5 3.5v17"/><path d="M5.5 4.5h12l-2.6 3.8 2.6 3.7h-12"/>'),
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
      lock: svg('<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/>'),
      unlock: svg('<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.2 10.5V7.6a3.8 3.8 0 0 1 7.3-1.5"/>'),
      prompt: svg('<circle cx="6" cy="7" r="2.6"/><path d="m4.9 7 .9.9 1.5-1.7" stroke-width="1.3"/><circle cx="6" cy="17" r="2.6"/><path d="M12 7h8.5M12 17h8.5"/>'),
      lesson: svg('<rect x="3.5" y="4.5" width="17" height="11.5" rx="1.8"/><path d="M8 20l2.4-4M16 20l-2.4-4"/><path d="M7.5 8.5h6M7.5 12h9"/>'),
      tag: svg('<path d="M12.3 3.5H6.2a2.7 2.7 0 0 0-2.7 2.7v6.1a2.2 2.2 0 0 0 .64 1.56l6.9 6.9a2.2 2.2 0 0 0 3.12 0l6.2-6.2a2.2 2.2 0 0 0 0-3.12l-6.9-6.9a2.2 2.2 0 0 0-1.56-.64z"/><circle cx="7.8" cy="7.8" r="1.4" fill="currentColor"/>'),
      tasks: svg('<rect x="4.5" y="3.5" width="15" height="17" rx="2.4"/><path d="m8 9.4 1.6 1.6 3-3.2"/><path d="M14.6 9.5h2.4M8 14.8h8.8"/>'),
      star: svg('<path d="m12 3.6 2.55 5.18 5.72.83-4.14 4.03.98 5.7L12 16.65l-5.11 2.69.98-5.7L3.73 9.61l5.72-.83z"/>'),
      starFill: svg('<path d="m12 3.6 2.55 5.18 5.72.83-4.14 4.03.98 5.7L12 16.65l-5.11 2.69.98-5.7L3.73 9.61l5.72-.83z" fill="currentColor"/>'),
      jump: svg('<path d="M7 17 17 7M9 7h8v8"/>', ' width="13" height="13"'),
      eye: svg('<path d="M2.2 12s3.5-6.5 9.8-6.5 9.8 6.5 9.8 6.5-3.5 6.5-9.8 6.5S2.2 12 2.2 12z"/><circle cx="12" cy="12" r="2.8"/>'),
      globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.7 12h16.6M12 3.5c2.4 2.4 3.7 5.4 3.7 8.5s-1.3 6.1-3.7 8.5c-2.4-2.4-3.7-5.4-3.7-8.5s1.3-6.1 3.7-8.5z"/>'),
      expand: svg('<path d="M15 4h5v5M9 20H4v-5M20 4l-6 6M4 20l6-6"/>'),
      shrink: svg('<path d="M4 14h6v6M20 10h-6V4M14 10l6-6M10 14l-6 6"/>'),
      mail: svg('<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 6.5 8 6 8-6"/>'),
      github: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.04 1.53 1.04.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.64-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.5 9.5 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.94.36.31.68.92.68 1.86v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2z"/></svg>',
      fork: svg('<circle cx="7" cy="6" r="2.2"/><circle cx="17" cy="6" r="2.2"/><circle cx="12" cy="18" r="2.2"/><path d="M7 8.2v1.6a2.6 2.6 0 0 0 2.6 2.6h4.8A2.6 2.6 0 0 0 17 9.8V8.2M12 12.4v3.4"/>', ' width="14" height="14"'),
      camera: svg('<path d="M4 8.5A2 2 0 0 1 6 6.5h2.2l1.3-2h5l1.3 2H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.8" r="3.4"/>', ' width="14" height="14"'),
    };
  })();

  // ---------------- 行内文字（runs）：[{ t 文字（换行写 \n）, b 加粗, i 斜体, u 下划线, s 删除线, m 高亮, a 链接 }] ----------------
  // 数据里每段存成规范的小段 HTML（h）：只有 <b> <i> <u> <s> <mark> <a href> <br> 和转义过的文字；读的时候按自己的规则解析，不认识的标签一律当文字
  const sameMarks = (x, y) => !x.b === !y.b && !x.i === !y.i && !x.u === !y.u && !x.s === !y.s && !x.m === !y.m && (x.a || '') === (y.a || '');
  function normRuns(list) {
    const out = [];
    list.forEach((r) => {
      if (!r || !r.t) return;
      const last = out[out.length - 1];
      if (last && sameMarks(last, r)) last.t += r.t;
      else { const n = { t: r.t }; if (r.b) n.b = 1; if (r.i) n.i = 1; if (r.u) n.u = 1; if (r.s) n.s = 1; if (r.m) n.m = 1; if (r.a) n.a = r.a; out.push(n); }
    });
    return out;
  }
  const safeHref = (href) => { const v = String(href || '').trim(); return /^(https?:\/\/|mailto:)/i.test(v) && !/[\s"<>]/.test(v) ? v.slice(0, 1000) : ''; };
  const decode = (s) => s.replace(/&(lt|gt|quot|#39|nbsp|amp);/g, (m, e) => ({ lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ', amp: '&' }[e]));
  const escText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escAttr = (s) => escText(s).replace(/"/g, '&quot;');
  const TAG_RE = /<(\/?)(b|i|u|s|mark|a|br)\b([^>]*)>/gi;
  const runsCache = new Map();
  function runsOf(h) {
    const key = String(h || '');
    const hit = runsCache.get(key);
    if (hit) return hit;
    const out = [];
    const st = { b: 0, i: 0, u: 0, s: 0, m: 0, a: [] };
    const marks = () => ({ b: st.b > 0, i: st.i > 0, u: st.u > 0, s: st.s > 0, m: st.m > 0, a: st.a[st.a.length - 1] || '' });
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
    const runs = normRuns(out.map((r) => ({ t: r.t, b: r.b, i: r.i, u: r.u, s: r.s, m: r.m, a: r.a })));
    if (runsCache.size > 4000) runsCache.clear();
    runsCache.set(key, runs);
    return runs;
  }
  function htmlOf(runs) {
    return runs.map((r) => {
      let s = r.t.split('\n').map(escText).join('<br>');
      if (r.m) s = `<mark>${s}</mark>`;
      if (r.s) s = `<s>${s}</s>`;
      if (r.u) s = `<u>${s}</u>`;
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
        const line = tag === 'A' ? '' : `${style.textDecorationLine || ''} ${style.textDecoration || ''}`;
        if (tag === 'U' || tag === 'INS' || /underline/.test(line)) s2.u = 1;
        if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL' || /line-through/.test(line)) s2.s = 1;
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

  // ---------------- 段落（block）：{ id, t 种类, h 文字, c 已完成, d 完成时刻, f 已完成一组收起, date 日期标题, k 班级标题, w 班级标题指定第几周, wm 那一周的第一天 } ----------------
  const TYPES = ['p', 'h1', 'h2', 'h3', 'todo', 'ul', 'ol', 'hr'];
  const TYPE_NAMES = { p: '正文', h1: '一级标题', h2: '二级标题', h3: '三级标题', todo: '核对清单', ul: '项目符号', ol: '编号', hr: '分隔线' };
  // 核对清单重要性颜色（阶段 422）：4 档语义色彩 ＋ 默认无色；记在 todo 段落的 pr 字段（置顶记在 pin: 1）
  const TODO_PRIOS = {
    red: { key: 'red', label: '紧急', desc: '最高重要 · 朱砂红', color: '#c83e31', wordHex: 'C83E31', rank: 4 },
    amber: { key: 'amber', label: '重要', desc: '重点跟进 · 琥珀橙', color: '#cf8518', wordHex: 'CF8518', rank: 3 },
    blue: { key: 'blue', label: '关注', desc: '阶段事项 · 霁蓝', color: '#2b6cb0', wordHex: '2B6CB0', rank: 2 },
    green: { key: 'green', label: '常规', desc: '日常备忘 · 松石绿', color: '#237a57', wordHex: '237A57', rank: 1 },
  };
  const TODO_PRIO_KEYS = ['red', 'amber', 'blue', 'green'];
  const cleanPrio = (p) => (Object.prototype.hasOwnProperty.call(TODO_PRIOS, String(p || '')) ? String(p) : '');
  const prioRank = (p) => (TODO_PRIOS[p] ? TODO_PRIOS[p].rank : 0);
  const todoBadgePrefix = (b) => {
    if (!b || b.t !== 'todo') return '';
    const parts = [];
    if (b.pin) parts.push('[置顶]');
    if (b.pr && TODO_PRIOS[b.pr]) parts.push(`[${TODO_PRIOS[b.pr].label}]`);
    return parts.length ? `${parts.join('')} ` : '';
  };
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
    if (t === 'todo' && cleanPrio(b && b.pr)) out.pr = cleanPrio(b.pr);
    if (t === 'todo' && b && b.pin) out.pin = 1;
    if (isHead(t) && /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || ''))) out.date = b.date;
    if (isHead(t) && b.k != null && String(b.k) && String(b.k).length <= 40) out.k = String(b.k);
    if (out.k && Number(b.w) >= 1 && Number(b.w) <= 40 && /^\d{4}-\d{2}-\d{2}$/.test(String(b.wm || ''))) { out.w = Math.floor(Number(b.w)); out.wm = String(b.wm); }
    return out;
  }
  const cleanBlocks = (list) => { const seen = new Set(); const out = (Array.isArray(list) ? list : []).slice(0, 5000).map((b) => cleanBlock(b, seen)); return out.length ? out : [newBlock('h1')]; };
  // ---- 标签与待办事项清洗工具（2026-12-23 阶段 422） ----
  const cleanTag = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f]/g, '').trim().replace(/^[#＃]+/, '').replace(/[,，;；]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24);
  function cleanTags(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      const t = cleanTag(item);
      if (!t) continue;
      const low = t.toLowerCase();
      if (seen.has(low)) continue;
      seen.add(low);
      out.push(t);
      if (out.length >= 20) break;
    }
    return out;
  }
  const newTodoId = () => `td${Date.now().toString(36)}${rand(5)}`;
  function cleanTodoItem(it) {
    if (!it || typeof it !== 'object') return null;
    const text = String(it.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 400);
    if (!text) return null;
    const id = /^[A-Za-z0-9_-]{3,36}$/.test(String(it.id || '')) ? String(it.id) : newTodoId();
    const done = Boolean(it.done);
    const created = Number(it.created) || Date.now();
    const edited = Number(it.edited) || created;
    return {
      id,
      text,
      note: String(it.note || '').replace(/\r\n?/g, '\n').trim().slice(0, 1000),
      done,
      doneAt: done ? (Number(it.doneAt) || edited) : 0,
      due: /^\d{4}-\d{2}-\d{2}$/.test(String(it.due || '')) ? String(it.due) : '',
      star: Boolean(it.star),
      tag: cleanTag(it.tag || ''),
      memoId: /^[A-Za-z0-9_-]{4,40}$/.test(String(it.memoId || '')) ? String(it.memoId) : '',
      blockId: /^[A-Za-z0-9_-]{2,24}$/.test(String(it.blockId || '')) ? String(it.blockId) : '',
      created,
      edited,
    };
  }
  function cleanTodoTomb(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    const cutoff = Date.now() - 60 * 86400000;
    Object.entries(raw).forEach(([k, v]) => {
      const ts = Number(v) || 0;
      if (/^[A-Za-z0-9_-]{3,36}$/.test(k) && ts > cutoff) out[k] = ts;
    });
    return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 500));
  }
  function mergeTodosData(a, b) {
    const tomb = cleanTodoTomb({ ...((a && a.tomb) || {}), ...((b && b.tomb) || {}) });
    if (a && a.tomb && b && b.tomb) {
      Object.keys(tomb).forEach((k) => { tomb[k] = Math.max(Number(a.tomb[k]) || 0, Number(b.tomb[k]) || 0); });
    }
    const map = new Map();
    const put = (raw) => {
      const it = cleanTodoItem(raw);
      if (!it) return;
      const prev = map.get(it.id);
      if (!prev || it.edited >= prev.edited) map.set(it.id, it);
    };
    ((a && a.items) || []).forEach(put);
    ((b && b.items) || []).forEach(put);
    const items = [];
    map.forEach((it) => {
      const delAt = Number(tomb[it.id]) || 0;
      if (delAt >= it.edited) return;
      if (delAt) delete tomb[it.id];
      items.push(it);
    });
    items.sort((x, y) => (y.created - x.created) || (x.id < y.id ? -1 : 1));
    return { items: items.slice(0, 2000), tomb };
  }
  const todosCanon = (td) => JSON.stringify({
    i: ((td && td.items) || []).slice().sort((a, b) => (a.id < b.id ? -1 : 1)),
    t: Object.entries((td && td.tomb) || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1)),
  });

  // ---- 访达风格笔记颜色标签（2027-01-02 阶段 449：7 色圆点、多色叠放、自定义颜色含义名称、独立 _colors 云同步） ----
  const FINDER_COLORS = [
    { key: 'red',    def: '红色', eg: '核心Prompt / 紧急事项', dot: '#e5483b', bg: '#fdecea', ink: '#a82a20', tint: 'rgba(229, 72, 59, .058)', ring: 'rgba(229, 72, 59, .24)' },
    { key: 'orange', def: '橙色', eg: '本周备课 / 教学设计',   dot: '#ef871d', bg: '#fef2e2', ink: '#a65609', tint: 'rgba(239, 135, 29, .062)', ring: 'rgba(239, 135, 29, .26)' },
    { key: 'yellow', def: '黄色', eg: '待核实想法 / 随手备忘', dot: '#e0af14', bg: '#fdf7de', ink: '#8a6604', tint: 'rgba(224, 175, 20, .068)', ring: 'rgba(224, 175, 20, .28)' },
    { key: 'green',  def: '绿色', eg: '已完成教案 / 课程总结', dot: '#2ea853', bg: '#e8f7ec', ink: '#1b7137', tint: 'rgba(46, 168, 83, .056)',  ring: 'rgba(46, 168, 83, .24)' },
    { key: 'blue',   def: '蓝色', eg: '科研课题 / 论文写作',   dot: '#2b79ef', bg: '#eaf2fe', ink: '#1c55b0', tint: 'rgba(43, 121, 239, .056)', ring: 'rgba(43, 121, 239, .24)' },
    { key: 'purple', def: '紫色', eg: '课堂互动 / 游戏灵感',   dot: '#9850db', bg: '#f3ebfc', ink: '#6b2fa6', tint: 'rgba(152, 80, 219, .056)', ring: 'rgba(152, 80, 219, .24)' },
    { key: 'gray',   def: '灰色', eg: '参考资料 / 历史归档',   dot: '#8c857c', bg: '#f0ece6', ink: '#575049', tint: 'rgba(140, 133, 124, .062)', ring: 'rgba(140, 133, 124, .26)' },
  ];
  const COLOR_MAP = Object.fromEntries(FINDER_COLORS.map((c) => [c.key, c]));
  const cleanColorKey = (k) => (Object.prototype.hasOwnProperty.call(COLOR_MAP, String(k || '')) ? String(k) : '');
  function cleanColorList(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const raw of list) {
      const k = cleanColorKey(raw);
      if (k && !out.includes(k)) out.push(k);
    }
    return out;
  }
  const cleanColorName = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 14);
  function mergeColorsData(a, b) {
    const names = {};
    FINDER_COLORS.forEach(({ key, def }) => {
      const na = a && a.names && typeof a.names[key] === 'object' ? a.names[key] : null;
      const nb = b && b.names && typeof b.names[key] === 'object' ? b.names[key] : null;
      const pick = (!na && !nb) ? null : (!na ? nb : !nb ? na : (Number(nb.at) || 0) >= (Number(na.at) || 0) ? nb : na);
      if (pick) {
        const v = cleanColorName(pick.v);
        const at = Number(pick.at) || 0;
        if (v || at) names[key] = { v: v === def ? '' : v, at };
      }
    });
    const notes = {};
    const cutoff = Date.now() - 60 * 86400000;
    const putNotes = (src) => {
      if (!src || !src.notes || typeof src.notes !== 'object' || Array.isArray(src.notes)) return;
      Object.entries(src.notes).forEach(([id, rec]) => {
        if (!/^[A-Za-z0-9_-]{4,40}$/.test(id) || id.startsWith('_')) return;
        const c = Array.isArray(rec) ? cleanColorList(rec) : cleanColorList(rec && rec.c);
        const at = Number(rec && rec.at) || 0;
        if (!c.length && at < cutoff) return;
        const prev = notes[id];
        if (!prev || at >= prev.at) notes[id] = { c, at };
      });
    };
    putNotes(a);
    putNotes(b);
    const trimmedEntries = Object.entries(notes).sort((x, y) => (y[1].at - x[1].at) || (x[0] < y[0] ? -1 : 1)).slice(0, 3500);
    return { names, notes: Object.fromEntries(trimmedEntries) };
  }
  const colorsCanon = (col) => JSON.stringify({
    na: Object.entries((col && col.names) || {}).sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([k, o]) => [k, cleanColorName(o && o.v), Number(o && o.at) || 0]),
    no: Object.entries((col && col.notes) || {}).sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([id, o]) => [id, cleanColorList(o && o.c), Number(o && o.at) || 0]),
  });

  // 比两份正文是不是一样（键的先后不同也算一样）；m.base 存的就是这个。2026-12-17 加的“第几周”只在有的时候才排进来，笔记的类型（kind）、标签（tags）与核对清单重要性/置顶（pr/pin，阶段 422）只在有的时候接在后面：旧笔记算出来和以前一模一样
  const canon = (blocks, kind, tags) => {
    const t = cleanTags(tags);
    return JSON.stringify((blocks || []).map((b) => [b.id, b.t, b.h || '', b.c ? 1 : 0, b.c ? Number(b.d) || 0 : 0, b.f ? 1 : 0, b.date || '', b.k == null ? '' : String(b.k)].concat(b.w ? [b.w, b.wm] : []).concat(b.pr || b.pin ? ['p', cleanPrio(b.pr), b.pin ? 1 : 0] : [])))
      + (kind ? `|${kind}` : '')
      + (t.length ? `#${t.join('\u001f')}` : '');
  };
  const canonOf = (m) => canon(m.blocks, m.kind, m.tags);
  // ---- 笔记的类型（2026-12-17 阶段 401）：记在正文 JSON 的 kind 里；以前的笔记没有，样子和行为照旧 ----
  // 老师：“创建新笔记的时候分几种类型，一种是记录prompt的，里面都是标记内容，点击前面的标记自动归入已完成并隐藏。一种是记录上课班级要讲的内容。
  //   还有一种就是目前没有的正常的笔记功能（就是什么都没有，跟mac的笔记一样，第一行是大号标题，下面是正文，中间有分割线。）”
  const KINDS = { prompt: 'prompt 清单', class: '上课内容', note: '普通笔记' };
  const cleanKind = (k) => (Object.prototype.hasOwnProperty.call(KINDS, String(k || '')) ? String(k) : '');
  // prompt 清单：第一行是标题，下面每一段都带标记（标题、分隔线除外）；普通笔记：第一行是标题。不合的改过来（字一个不动），本来就合的原样返回
  function fitKind(blocks, kind) {
    if (kind !== 'prompt' && kind !== 'note') return blocks;
    let out = blocks;
    const put = (i, b) => { if (out === blocks) out = blocks.slice(); out[i] = b; };
    if (!out.length || out[0].t === 'hr' || isList(out[0].t)) out = [newBlock('h1')].concat(out);
    if (out[0].t !== 'h1') put(0, { id: out[0].id, t: 'h1', h: out[0].h, ...(out[0].date ? { date: out[0].date } : {}), ...(out[0].k ? { k: out[0].k } : {}), ...(out[0].w ? { w: out[0].w, wm: out[0].wm } : {}) });
    if (kind === 'prompt') for (let i = 1; i < out.length; i += 1) if (out[i].t === 'p' || out[i].t === 'ul' || out[i].t === 'ol') put(i, { id: out[i].id, t: 'todo', h: out[i].h });
    return out;
  }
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
  // 上了锁的一篇，标题锁着也看得见（列表、“已上锁”的画面、云端标题那一栏），所以只认真正的标题：第一行有字的是正文、清单（没写标题）就不拿它当，免得从这里漏出一行正文来
  const headTitle = (blocks) => { const b = (blocks || []).find((x) => textOf(x).trim()); return b && isHead(b.t) ? memoTitle([b]) : ''; };
  const titleOf = (m, blocks = m.blocks) => (m.lock ? headTitle(blocks) : memoTitle(blocks));
  const nameOf = (m) => m.title || (m.lock ? '没写标题的笔记' : '新笔记');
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
    const pinnedOpen = items.filter((b) => !b.c && b.pin);
    const normalOpen = items.filter((b) => !b.c && !b.pin);
    const done = items.map((b, k) => ({ b, k })).filter((x) => x.b.c).sort((x, y) => (Number(y.b.d) || 0) - (Number(x.b.d) || 0) || x.k - y.k).map((x) => x.b);
    return blocks.slice(0, s).concat(pinnedOpen, normalOpen, done, blocks.slice(e + 1));
  }
  // from 到 to 这几段所在的各组清单：未完成置顶项始终排在最前、普通未完成居中、已完成排在末尾（本来就对的原样返回）
  function tidyGroups(blocks, from = 0, to = blocks.length - 1, pinOnly = false) {
    let out = blocks;
    for (let i = Math.max(0, from); i <= Math.min(to, out.length - 1); i += 1) {
      const g = groupRange(out, i);
      if (!g) continue;
      const slice = out.slice(g[0], g[1] + 1);
      let seenUnpinned = false;
      let seenDone = false;
      let needSort = false;
      for (const b of slice) {
        if (b.c) {
          seenDone = true;
        } else if (b.pin) {
          if (seenUnpinned || seenDone) { needSort = true; break; }
        } else {
          seenUnpinned = true;
          if (!pinOnly && seenDone) { needSort = true; break; }
        }
      }
      if (needSort) out = sortGroup(out, g[0], g[1]);
      i = g[1];
    }
    return out;
  }
  const sinks = (kind) => kind === 'prompt' || kind === 'class';   // 这两类笔记，已完成的一直在未完成下面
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
    todos: { items: [], tomb: {}, ver: 0, dirty: false },
    colors: { names: {}, notes: {}, ver: 0, dirty: false },
    loaded: false, loading: null, since: null,
    cloud: 'wait', cloudNote: '',
    pushing: false, pushTimer: 0, retry: 0, pulling: false, lastPull: 0,
    unwritten: new Set(), writeTimer: 0,
    ui: { folder: '*all', q: '', memo: '', toc: null, tags: [], colors: [], tdFilter: 'all', tdTag: '', tdQ: '', tdSort: 'due', tdDoneOpen: false, tdIncPrompt: false },
    plannerDay: null,
    deferred: new Map(),   // 输入法拼写时到的云端新版本，拼完再合
    switching: new Map(),  // 后台说另一台设备的改动更新（superseded）、等这一下输入结束再换成后台那一份的笔记
    pushQueued: false,
    canLock: false,        // 后台执行过上锁那份 SQL（ck_memo_list 带回 locks）
    relist: false,         // 输入法拼写时得知正开着的这篇在别处上了锁：拼完再读一次
    fullAt: 0,             // 上一次为了补齐而整个重读的时刻
    held: new Set(),       // 本机那一条写着有锁、这边没有锁，先没写的：读一次云端，真没有锁再写
    rewrite: [],           // 旧脚本写的本机记录，读好云端以后改写一遍
    scrubbed: false,       // 这次打开页面以后，关页面前的备份收拾过了没有（scrubBackups）
    aside: false,          // 有放在一边的：另一个标签页断着网改的、这边没有包含的那一份（setAside），联上网交给后台
    alien: new Set(),      // 放在一边的密文里，试过、不是用现在这个密码锁的（要老师输原来的密码）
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
      get: (id) => tx('memos', 'readonly', (s) => s.get(id)),
      put: (m) => tx('memos', 'readwrite', (s) => s.put(m)),
      // 先读出现在的一条交给 fn，它返回要写的（不返回就不写）：读和写在同一个事务里
      swap: async (id, fn) => {
        const db = await open();
        return new Promise((resolve, reject) => {
          const t = db.transaction('memos', 'readwrite');
          const s = t.objectStore('memos');
          let failed = null;
          const req = s.get(id);
          req.onsuccess = () => { try { const row = fn(req.result || null); if (row) s.put(row); } catch (error) { failed = error; t.abort(); } };
          t.oncomplete = () => resolve();
          t.onerror = () => reject(failed || t.error || new Error('IndexedDB 写不进去'));
          t.onabort = () => reject(failed || t.error || new Error('IndexedDB 写不进去'));
        });
      },
      del: (id) => tx('memos', 'readwrite', (s) => s.delete(id)),
      getMeta: (k) => tx('meta', 'readonly', (s) => s.get(k)).then((r) => (r ? r.v : undefined)),
      setMeta: (k, v) => tx('meta', 'readwrite', (s) => s.put({ k, v })),
    };
  }
  function lsStore(name) {
    const P = `${name}:`;
    const get = (k) => { try { return JSON.parse(localStorage.getItem(P + k) || 'null'); } catch (error) { return null; } };
    const set = (k, v) => localStorage.setItem(P + k, JSON.stringify(v));
    const put = (m) => { set(`m:${m.id}`, m); const ids = new Set(get('ids') || []); ids.add(m.id); set('ids', Array.from(ids)); };
    return {
      kind: 'ls',
      ready: async () => true,
      all: async () => (get('ids') || []).map((id) => get(`m:${id}`)).filter(Boolean),
      get: async (id) => get(`m:${id}`),
      put: async (m) => put(m),
      swap: async (id, fn) => { const row = fn(get(`m:${id}`)); if (row) put(row); },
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
  // 上了锁的（lock）：内存里只有打开着的时候才有 blocks／base／kind，存进这台电脑的一律是密文（seal）；
  //   stale＝放在一边的、还没传到云端的密文：换密码以前锁着的（记得原来的密码可以取回）、另一个标签页断着网写的（打开的时候自动合）
  // wb、wt、seen：这一条是哪个标签页、什么时候写的，里面已经包含了哪几个标签页写到什么时候的内容（见下面 holds）
  const fixMemo = (m) => {
    const lock = lockInfo(m.lock);
    return {
      id: String(m.id), folder: String(m.folder || ''), pinned: Boolean(m.pinned), blocks: lock ? [] : cleanBlocks(m.blocks), kind: lock ? '' : cleanKind(m.kind), tags: lock ? [] : cleanTags(m.tags),
      title: String(m.title || ''), created: Number(m.created) || Date.now(), edited: Number(m.edited) || Date.now(), changed: Number(m.changed) || Number(m.edited) || 0,
      ver: Number(m.ver) || 0, base: lock || m.base == null ? null : String(m.base), baseMeta: m.baseMeta || null,
      dirty: Boolean(m.dirty), trashed: m.trashed ? Number(m.trashed) : null, op: m.op || '', gone: Boolean(m.gone), tag: String(m.tag || ''), err: '', snap: Boolean(m.snap),
      lock, seal: lock && m.seal && m.seal.ct ? m.seal : null, stale: (Array.isArray(m.stale) ? m.stale : []).filter((x) => x && x.ct).slice(-8), md: Boolean(lock && m.md), tries: (lock && m.tries) || null,
      wb: String(m.wb || ''), wt: Number(m.wt) || 0, seen: m.seen && typeof m.seen === 'object' && !Array.isArray(m.seen) ? m.seen : {},
    };
  };
  // 关页面前的备份：一个标签页一份（工作台标签页和笔记标签页各写各的，免得一边没有要备份的就把另一边刚写的去掉），下次打开时全部补上
  const BACKUP_ID = rand(6);
  const backupRoot = () => `cloud-memo-pending:${S.key}`;
  const backupKey = () => `${backupRoot()}:${BACKUP_ID}`;
  const backupKeys = () => { const root = backupRoot(); try { return Object.keys(localStorage).filter((k) => k === root || k.startsWith(`${root}:`)); } catch (error) { return []; } };
  const readBackup = (key) => { try { const d = JSON.parse(localStorage.getItem(key) || 'null'); return d && Array.isArray(d.memos) ? d : null; } catch (error) { return null; } };
  // ---- 这台电脑上几个标签页共用一份本机存储 ----
  // 两个标签页都断着网改了同一篇：后写的发现上面那一条是对方写的、有没传上去的改动、自己又没有包含，就把那一份放到一边（明文的 setAside，密文的放进 stale），
  //   联上网交给后台，按改动时刻的老规矩合（更新的换上、更旧的进“旧版本”），不直接盖掉。
  let wroteAt = 0;
  const tick = () => { wroteAt = Math.max(wroteAt + 1, Date.now()); return wroteAt; };
  const holds = (seen, row) => !row || !row.wb || Number((seen || {})[row.wb]) >= Number(row.wt);   // 旧脚本写的没有记号：当已经包含了
  function learn(m, row) {
    if (!row || !row.wb) return;
    const s = { ...(m.seen || {}) };
    Object.entries({ ...(row.seen || {}), [row.wb]: row.wt }).forEach(([k, t]) => { s[k] = Math.max(Number(s[k]) || 0, Number(t) || 0); });
    m.seen = Object.fromEntries(Object.entries(s).sort((a, b) => b[1] - a[1]).slice(0, 8));
  }
  const addStale = (list, seal) => (!seal || !seal.ct || list.some((x) => x.iv === seal.iv) ? list : list.concat(seal).slice(-8));
  const unsent = (row) => Boolean(row && (row.dirty || (row.seal && row.seal.dirty)));
  function setAside(row) {
    localStorage.setItem(`${backupRoot()}:a${row.wb || rand(6)}${row.wt || ''}`, JSON.stringify({ at: Date.now(), aside: 1, memos: [row], folders: null }));
    S.aside = true;
    schedulePush(500);
  }
  // 没打开着的一篇，另一个标签页存过的密文（同一把锁）：手里的已经包含它就不动；它包含手里的、或者手里的没有没传的改动，就换成它；两边各有各的，留改得晚的，另一份放一边
  function adoptSeal(m, cur) {
    if (!m.lock || vault.has(m.id) || !cur || !cur.seal || cur.seal.at !== m.lock.at || holds(m.seen, cur)) return;
    const mine = m.seal;
    if (mine && mine.dirty && mine.iv !== cur.seal.iv && !holds(cur.seen, m)) {
      if (!cur.seal.dirty) { learn(m, cur); return; }
      if (Number(mine.edited) > Number(cur.seal.edited)) { m.stale = addStale(m.stale, cur.seal); learn(m, cur); return; }
      m.stale = addStale(m.stale, mine);
    }
    m.seal = cur.seal;
    m.dirty = Boolean(cur.seal.dirty);
    learn(m, cur);
  }
  // 从这台电脑上去掉一条：上面要是有别的标签页没传上去的改动，就留着
  async function dropRow(m) {
    if (!S.store) return;
    const cur = await S.store.get(m.id).catch(() => null);
    if (cur && (unsent(cur) || cur.op) && !holds(m.seen, cur)) return;
    await S.store.del(m.id).catch(() => {});
  }
  // 存进这台电脑（IndexedDB、关页面前的备份）的样子：上了锁的去掉正文，只留密文和标题、文件夹、时间这些
  function storable(m) {
    if (m.lock && vault.has(m.id)) sealMemo(m);
    m.wb = BACKUP_ID;
    m.wt = tick();
    learn(m, m);
    const row = { ...m };
    delete row.closing;
    if (m.lock) { delete row.blocks; delete row.base; delete row.kind; delete row.tags; }
    return JSON.parse(JSON.stringify(row));
  }
  // force＝刚取消了上锁（本机那一条还写着有锁，照样换成明文）
  async function persist(m, force) {
    const listed = () => S.memos.get(m.id) === m;   // 已经不在册的（彻底删除了、另存成新的一篇）不再写回本机
    if (!S.store || !listed()) return;
    const again = () => { S.since = null; setTimeout(pull, 0); };
    try {
      await S.store.swap(m.id, (cur) => {
        if (!listed()) return null;
        if (cur && cur.lock && !m.lock && !force) { S.held.add(m.id); again(); return null; }   // 这台电脑的另一个标签页刚给它上了锁：不拿明文盖回去，重读一次云端就知道了
        if (cur && cur.lock && m.lock && Number(cur.lock.at) > Number(m.lock.at)) { again(); return null; }   // 另一个标签页已经换了密码：同上
        if (cur && !holds(m.seen, cur)) {   // 上面这一条是别的标签页写的，这边还没有包含它的内容
          if (m.lock && !vault.has(m.id)) adoptSeal(m, cur);
          else if (unsent(cur)) {
            if (!m.dirty && !m.op && !m.md && !m.lock && !cur.lock) return null;   // 这边没有要存的：不拿云端的样子盖掉它没传上去的字
            if (cur.lock) m.stale = addStale(m.stale, cur.seal); else setAside(cur);
          }
          (Array.isArray(cur.stale) ? cur.stale : []).forEach((x) => { m.stale = addStale(m.stale, x); });
          learn(m, cur);
        }
        return storable(m);
      });
    } catch (error) { console.warn('[云间笔记] 存本机没有成功', error); backupNow(); }
  }
  function touch(m) {
    m.edited = Date.now();
    m.changed = m.edited;
    m.dirty = true;
    m.err = '';
    m.title = titleOf(m);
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
    if (shut(m)) m.md = true; else m.dirty = true;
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
      const list = Array.from(S.memos.values()).filter((m) => m.dirty || m.op || m.md || S.unwritten.has(m.id)).map(storable);   // 上了锁的写进来的是密文
      if (!list.length && !S.folders.dirty && !S.todos.dirty && !S.colors.dirty) { localStorage.removeItem(backupKey()); return; }
      let json = JSON.stringify({ at: Date.now(), memos: list, folders: S.folders.dirty ? S.folders : null, todos: S.todos.dirty ? S.todos : null, colors: S.colors.dirty ? S.colors : null });
      if (json.length > 4500000 && ed.memo) json = JSON.stringify({ at: Date.now(), memos: list.filter((m) => m.id === ed.memo.id), folders: null, todos: S.todos.dirty ? S.todos : null, colors: S.colors.dirty ? S.colors : null });
      localStorage.setItem(backupKey(), json);
    } catch (error) { console.warn('[云间笔记] 关页面前没能备份', error); }
  }
  async function restoreBackup() {
    for (const key of backupKeys()) {
      const data = readBackup(key);
      if (data && data.aside) { S.aside = true; continue; }   // 早就放在一边的：等联上网交给后台
      const left = [];   // 先不拿出来的，联上网交给后台（settleAside）：两个标签页都断着网改过、改得早的那一份；已经上了锁、备份里却是明文的（上锁以前关掉的标签页留下的，也不显示）
      if (data) {
        for (const raw of data.memos || []) {
          const m = fixMemo(raw);
          const local = S.memos.get(m.id);
          if (local && local.lock && !m.lock) { left.push(raw); continue; }
          if (local && raw.wb && holds(local.seen, raw)) continue;   // 本机那一条里已经有了
          if (!local || m.edited > local.edited || (m.changed || 0) > (local.changed || 0) || (m.op && !local.op)) { S.memos.set(m.id, m); await persist(m); continue; }   // 本机那一条里有它没包含的改动时，persist 会先放到一边
          if (!raw.wb || !m.dirty) continue;
          if (!m.lock) left.push(raw); else if (m.seal && m.seal.dirty) { local.stale = addStale(local.stale, m.seal); await persist(local); }
        }
        if (data.folders && data.folders.dirty) { S.folders = { ...S.folders, ...data.folders }; await S.store.setMeta('folders', S.folders); }
        if (data.todos && data.todos.dirty) {
          const merged = mergeTodosData(S.todos, data.todos);
          S.todos = { items: merged.items, tomb: merged.tomb, ver: Math.max(Number(S.todos.ver) || 0, Number(data.todos.ver) || 0), dirty: true };
          await S.store.setMeta('todos', S.todos);
        }
        if (data.colors && data.colors.dirty) {
          const merged = mergeColorsData(S.colors, data.colors);
          S.colors = { names: merged.names, notes: merged.notes, ver: Math.max(Number(S.colors.ver) || 0, Number(data.colors.ver) || 0), dirty: true };
          await S.store.setMeta('colors', S.colors);
        }
      }
      if (left.length) S.aside = true;
      try { if (left.length) localStorage.setItem(key, JSON.stringify({ at: data.at, aside: 1, memos: left, folders: null })); else localStorage.removeItem(key); } catch (error) { /* 忽略 */ }
    }
  }
  // 已经在别处彻底删除了的一篇，这台电脑上还有没传过的一份：另存成一篇新的（没有上锁）
  async function saveAsNew(old) {
    const copy = fixMemo({ ...old, id: newMemoId(), ver: 0, base: null, dirty: true, op: '', trashed: null, lock: null, seal: null, stale: [], tag: '这篇在另一台设备上已彻底删除，这是这台电脑上改过的一份' });
    S.memos.set(copy.id, copy);
    await persist(copy);
    listSoon();
  }
  // 放在一边的（明文）交给后台：更新的换上、更旧的进“旧版本”；已经彻底删除了的另存成一篇。在 exclusive 里调用
  async function settleAside() {
    S.aside = false;
    let did = false;
    for (const key of backupKeys()) {
      const data = readBackup(key);
      if (!data || !data.aside) continue;
      try {
        for (const raw of data.memos) {
          const old = fixMemo(raw);
          if (old.lock || !(old.ver || hasText(old))) continue;
          const m = S.memos.get(old.id);
          if (m && pushable(m) && !S.switching.has(m.id)) await pushMemo(m);   // 这边自己的先存上
          const payload = { ...savePayload(old, old.edited), ...(m && m.lock ? { p_title: headTitle(old.blocks).slice(0, 200) } : {}), p_folder: m ? m.folder || '' : old.folder, p_pinned: Boolean(m ? m.pinned : old.pinned), p_snap: true };
          let st = 'locked';
          if (!(m && m.lock && !vault.has(m.id))) st = one(await S.backend.rpc('ck_memo_save', payload)).status;
          if (st === 'locked') st = await handOver(old, payload);
          if (st === 'gone') await saveAsNew(old); else if (!['ok', 'superseded', 'current', 'version'].includes(st)) throw new Error(`没有存上（${st || '没有回应'}）`);
        }
        localStorage.removeItem(key);
        did = true;
      } catch (error) {
        if (globalErr(error)) { S.aside = true; throw error; }
        console.warn('[云间笔记] 放在一边的一份没有存上，下次打开页面再试', error);
      }
    }
    if (did) setTimeout(pull, 0);   // 换上了的，读回来
  }
  // 上了锁的，各个标签页（有的早关掉了）留下的关页面前的备份里不能还有明文：还没传过的字先交给后台（更新的换上、更旧的进“旧版本”），再从备份里去掉。没连上就留到下次
  async function scrubBackups() {
    const bare = (x) => { const m = x && !x.lock ? S.memos.get(String(x.id)) : null; return Boolean(m && m.lock); };
    for (const key of backupKeys()) {
      try {
        const data = readBackup(key);
        const keep = new Set();
        for (const raw of data ? data.memos.filter(bare) : []) {
          const old = fixMemo(raw);
          if (old.dirty && (old.ver || hasText(old)) && await handOver(old, savePayload(old, old.edited)) === 'open') keep.add(old.id);
        }
        const now = readBackup(key);   // 等回应的时候那个标签页可能又写过
        if (!now || !now.memos.some((x) => bare(x) && !keep.has(String(x.id)))) continue;
        now.memos = now.memos.filter((x) => !bare(x) || keep.has(String(x.id)));
        if (now.memos.length || now.folders) localStorage.setItem(key, JSON.stringify(now)); else localStorage.removeItem(key);
      } catch (error) { console.warn('[云间笔记] 关页面前的备份没有收拾完，下次再来', error); }
    }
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
      (rows || []).forEach((raw) => { if (raw && raw.id && !String(raw.id).startsWith('_')) S.memos.set(String(raw.id), fixMemo(raw)); });
      // 旧脚本写的（没有 kind 这一项）：这一次整个重读，读好以后都改写一遍，下次打开就不用再整读了
      const oldRows = (rows || []).filter((raw) => raw && raw.id && !String(raw.id).startsWith('_') && !('kind' in raw) && !raw.lock).map((raw) => String(raw.id));
      S.rewrite = oldRows;
      const f = await S.store.getMeta('folders').catch(() => null);
      if (f && Array.isArray(f.names)) S.folders = { names: f.names.slice(0, 60), ver: Number(f.ver) || 0, dirty: Boolean(f.dirty), removed: f.removed || [] };
      const td = await S.store.getMeta('todos').catch(() => null);
      if (td && typeof td === 'object') {
        const cleaned = mergeTodosData(null, td);
        S.todos = { items: cleaned.items, tomb: cleaned.tomb, ver: Number(td.ver) || 0, dirty: Boolean(td.dirty) };
      }
      const cl = await S.store.getMeta('colors').catch(() => null);
      if (cl && typeof cl === 'object') {
        const cleaned = mergeColorsData(null, cl);
        S.colors = { names: cleaned.names, notes: cleaned.notes, ver: Number(cl.ver) || 0, dirty: Boolean(cl.dirty) };
      }
      S.since = oldRows.length ? null : (await S.store.getMeta('since').catch(() => null)) || null;
      const ui = await S.store.getMeta('ui').catch(() => null);
      if (ui && typeof ui === 'object') {
        S.ui = {
          ...S.ui,
          folder: ui.folder || '*all',
          memo: ui.memo || '',
          toc: ui.toc == null ? null : Boolean(ui.toc),
          tags: cleanTags(ui.tags),
          colors: cleanColorList(ui.colors),
          tdFilter: ['all', 'today', 'upcoming', 'star', 'notes', 'done'].includes(ui.tdFilter) ? ui.tdFilter : 'all',
          tdSort: ['due', 'star', 'new'].includes(ui.tdSort) ? ui.tdSort : 'due',
          tdIncPrompt: Boolean(ui.tdIncPrompt),
        };
      }
      await restoreBackup();
      S.loaded = true;
      if (!S.backend) setCloud('local');
      summarySoon();
      refreshAll();
      pull();
    })().catch((error) => { console.error('[云间笔记] 读本机笔记没有完成', error); S.loaded = true; refreshAll(); });
    return S.loading;
  }
  const saveUi = () => {
    if (S.store) {
      S.store.setMeta('ui', {
        folder: S.ui.folder, memo: S.ui.memo, toc: S.ui.toc, tags: S.ui.tags, colors: S.ui.colors,
        tdFilter: S.ui.tdFilter, tdSort: S.ui.tdSort, tdIncPrompt: S.ui.tdIncPrompt,
      }).catch(() => {});
    }
  };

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
  // 现在就能往云端存的：锁着的没有正文也没有密码，等下次打开再传；后台说要等一会儿的（别人连着输错了密码）到时候再试
  const pushable = (m) => m.dirty && !m.gone && !m.err && !shut(m) && !(m.hold > Date.now());
  const anyPending = () => Array.from(S.memos.values()).some((m) => (pushable(m) && (m.ver || (m.tags && m.tags.length) || m.blocks.some((b) => b.t === 'hr' || textOf(b).trim()))) || m.op || (m.md && !m.err)) || S.folders.dirty || S.todos.dirty || S.colors.dirty || S.aside;
  async function pull() {
    if (!S.backend || !S.loaded || S.pulling) return;
    S.pulling = true;
    try { await exclusive(pullNow); } finally { S.pulling = false; }
  }
  async function pullNow() {
    if (!navigator.onLine) { setCloud('offline'); return; }
    try {
      const res = one(await S.backend.rpc('ck_memo_list', { p_since: S.since ? Math.max(0, Number(S.since) - 30000) : S.memos.size ? 0 : null }));
      if (res.status !== 'ok') throw new Error('读取云间笔记没有成功');
      const before = S.since;
      const changed = await mergeRemote(res);
      S.since = before != null && S.since == null ? null : Number(res.now) || Date.now();   // 合的时候发现要整个重读（since 被清掉）就留着空
      await S.store.setMeta('since', S.since).catch(() => {});
      S.lastPull = Date.now();
      setCloud('ok');
      if (changed) refreshAll();
      for (const id of S.rewrite.splice(0)) { const m = S.memos.get(id); if (m && !S.unwritten.has(id)) await persist(m); }
      if (S.canLock && !S.scrubbed) { S.scrubbed = true; await scrubBackups(); }   // 这次打开页面第一次对上云端：收拾别的标签页留下的明文备份
      if (anyPending()) schedulePush(0);
    } catch (error) { fail(error); }
  }
  function reloadOpenMemo() {
    if (!ed.memo || !ed.root) return;
    if (shut(ed.memo)) { showShut(); return; }
    if (ed.paper.hidden) return;   // 正在凭密码打开：打开好了会整个画一遍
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
    paintTagBar();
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
  const kindOf = (r) => cleanKind(r && r.body && r.body.kind);
  const tagsOf = (r) => cleanTags(r && r.body && r.body.tags);
  // 旧脚本把 <u>、<s> 当文字读进来的样子
  const asOld = (h) => htmlOf(runsOf(String(h || '').replace(/<(\/?)(u|s)>/g, '&lt;$1$2&gt;')));
  // 这台电脑上的一条是旧脚本写的、和云端是同一版、内容却不一样：没有没存的改动就整个换成云端的；有的话只把走了样的段落改回来，刚写的字不动
  async function healOld(local, r, blocks) {
    if (!S.rewrite.includes(local.id) || Number(r.version) !== (local.ver || 0) || local.lock) return false;
    if (ed.memo === local) { if (ed.composing) return false; syncDom('type'); }
    const rJson = canon(blocks, kindOf(r), tagsOf(r));
    if (canonOf(local) === rJson) return false;
    if (!local.dirty) takeRemote(local, r, blocks);
    else {
      const twins = new Map(blocks.map((b) => [b.id, b]));
      local.blocks = local.blocks.map((b) => {
        const t = twins.get(b.id);
        if (!t) return b;
        const same = b.h !== t.h && b.h === asOld(t.h);
        const week = t.w && !b.w && b.k && b.k === t.k;
        return same || week ? { ...b, ...(same ? { h: t.h } : {}), ...(week ? { w: t.w, wm: t.wm } : {}) } : b;
      });
      if (!local.kind) local.kind = kindOf(r);
      if (!local.tags || !local.tags.length) local.tags = tagsOf(r);
      local.base = rJson;
    }
    if (ed.memo === local) reloadOpenMemo();   // 先刷新编辑器、再存：存的当口打的字才接在新内容上
    await persist(local);
    return true;
  }
  async function mergeRemote(res) {
    let changed = false;
    const locks = Array.isArray(res.locks) ? new Map(res.locks.map((x) => [String(x.id), x])) : null;   // 全部上了锁的（后台执行过上锁那份 SQL 才有）
    if (locks) S.canLock = true;
    const seenIds = new Set();
    for (const row of res.memos || []) {
      let r = row;
      if (r.id === '_folders') { if (mergeFolders(r)) changed = true; continue; }
      if (r.id === '_todos') { if (mergeRemoteTodos(r)) changed = true; continue; }
      if (r.id === '_colors') { if (mergeRemoteColors(r)) changed = true; continue; }
      const local = S.memos.get(r.id);
      seenIds.add(r.id);
      if (r.locked && !r.body) {   // 上了锁的：没有正文。正开着、别处又改过的，凭密码去取带正文的那一行，照平常的规矩合
        const got = await mergeLocked(local, r);
        if (!got || got === true) { if (got) changed = true; continue; }
        r = got;
      } else if (local && local.lock && !r.locked) {   // 别的设备取消了上锁
        if (ed.memo === local && ed.composing) { S.deferred.set(local.id, r); continue; }
        if (await unlockedElsewhere(local, r)) { changed = true; continue; }
      }
      const blocks = cleanBlocks(r.body && r.body.blocks);
      const remoteTrash = r.trashed_at == null ? null : Number(r.trashed_at);
      if (!local) {
        const m = fixMemo({ id: r.id, folder: r.folder, pinned: r.pinned, blocks, kind: kindOf(r), tags: tagsOf(r), title: r.title, created: r.created_at, edited: r.edited_at, ver: r.version, dirty: false, trashed: remoteTrash, tag: (r.body && r.body.tag) || '' });
        m.base = canonOf(m);
        m.baseMeta = { folder: m.folder, pinned: m.pinned };
        if (!m.title) m.title = titleOf(m);
        S.memos.set(m.id, m);
        await persist(m);
        changed = true;
        continue;
      }
      if (Number(r.version) <= (local.ver || 0)) {
        if (!local.op && (local.trashed || null) !== remoteTrash) { local.trashed = remoteTrash; await persist(local); changed = true; }
        if (await healOld(local, r, blocks)) changed = true;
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
        if (ed.memo && ed.memo.id === local.id) reloadOpenMemo();   // 先刷新编辑器、再存这台电脑：反过来的话，存的当口打的字会把旧内容连同新版本号一起存上去，盖掉另一台设备的字
        await persist(local);
        changed = true;
      } else if (await mergeDirty(local, r, blocks)) changed = true;
    }
    for (const id of res.gone || []) {
      const local = S.memos.get(id);
      if (!local) continue;
      if (ed.memo === local) { endIme(); syncDom('type'); }   // 正在打、正在拼的字也算进来
      if ((local.dirty || local.stale.length) && local.op !== 'purge') await reborn(local);
      else { vault.delete(id); S.memos.delete(id); if (ed.memo && ed.memo.id === id) closeMemo(); await dropRow(local); }
      changed = true;
    }
    if (locks) {
      for (const m of Array.from(S.memos.values())) {
        const info = lockInfo(locks.get(m.id));
        if (info && !m.gone && (!m.lock || m.lock.at !== info.at)) { if (await lockedElsewhere(m, info, null)) changed = true; } else if (!info && m.lock && m.ver && !m.gone && !seenIds.has(m.id) && S.memos.has(m.id) && Date.now() - S.fullAt > 60000) {
          S.fullAt = Date.now();   // 后台已经没有这把锁了，这次又没给正文：整个重读一遍
          S.since = null;
          setTimeout(pull, 50);
        }
      }
      for (const id of Array.from(S.held)) { S.held.delete(id); const m = S.memos.get(id); if (m && !m.lock && !m.gone && !locks.has(id)) await persist(m, true); }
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
  function mergeRemoteTodos(r) {
    if (Number(r.version) <= S.todos.ver && !S.todos.dirty) return false;
    const rBody = (r && r.body) || {};
    const before = todosCanon(S.todos);
    const merged = S.todos.dirty ? mergeTodosData(S.todos, rBody) : mergeTodosData(null, rBody);
    const rCanon = todosCanon(mergeTodosData(null, rBody));
    const mCanon = todosCanon(merged);
    S.todos.items = merged.items;
    S.todos.tomb = merged.tomb;
    S.todos.ver = Math.max(Number(S.todos.ver) || 0, Number(r.version) || 0);
    S.todos.dirty = S.todos.dirty && mCanon !== rCanon;
    if (S.store) S.store.setMeta('todos', S.todos).catch(() => {});
    return mCanon !== before;
  }
  function mergeRemoteColors(r) {
    if (Number(r.version) <= S.colors.ver && !S.colors.dirty) return false;
    const rBody = (r && r.body) || {};
    const before = colorsCanon(S.colors);
    const merged = S.colors.dirty ? mergeColorsData(S.colors, rBody) : mergeColorsData(null, rBody);
    const rCanon = colorsCanon(mergeColorsData(null, rBody));
    const mCanon = colorsCanon(merged);
    S.colors.names = merged.names;
    S.colors.notes = merged.notes;
    S.colors.ver = Math.max(Number(S.colors.ver) || 0, Number(r.version) || 0);
    S.colors.dirty = S.colors.dirty && mCanon !== rCanon;
    if (S.store) S.store.setMeta('colors', S.colors).catch(() => {});
    return mCanon !== before;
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
      if (Array.from(S.memos.values()).some((m) => pushable(m) && m.ver && !m.op && !S.switching.has(m.id) && m.base != null && canonOf(m) === m.base)) await pullNow();
      for (const m of Array.from(S.memos.values())) {
        if (m.op === 'purge' && !m.ver) { S.memos.delete(m.id); await S.store.del(m.id).catch(() => {}); continue; }
        try {
          if (pushable(m) && m.op !== 'purge' && !S.switching.has(m.id)) await pushMemo(m);
          if (m.md && m.lock && !m.gone && !m.err && m.op !== 'purge') await pushMeta(m);
          if (m.stale.length && vault.has(m.id) && !m.closing && !S.switching.has(m.id)) await mergeStale(m);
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
      if (S.todos.dirty) await pushTodos();
      if (S.colors.dirty) await pushColors();
      if (S.aside) await settleAside();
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
    if (S.cloud === 'ok' && anyPending() && Array.from(S.memos.values()).some((m) => pushable(m) && !S.switching.has(m.id))) schedulePush(600);   // 存的时候又改了几个字
  }
  const hasText = (m) => (m.tags && m.tags.length > 0) || m.blocks.some((b) => b.t === 'hr' || textOf(b).trim());
  const bodyOf = (m) => ({ v: 1, ...(m.kind ? { kind: m.kind } : {}), ...(m.tags && m.tags.length ? { tags: m.tags } : {}), blocks: m.blocks, ...(m.tag ? { tag: m.tag } : {}) });
  // 上了锁、正开着的：密码放在正文里带上（后台核对以后去掉再存）
  const savePayload = (m, edited) => ({ p_id: m.id, p_base: m.ver || 0, p_folder: m.folder || '', p_title: (m.lock ? headTitle(m.blocks) : m.title || '').slice(0, 200), p_pinned: Boolean(m.pinned),
    p_body: vault.has(m.id) ? { ...bodyOf(m), lock: vault.get(m.id).code } : bodyOf(m), p_edited: edited, p_device: S.device, p_snap: Boolean(m.snap) });
  const sentOf = (m) => ({ edited: m.edited, json: canonOf(m), folder: m.folder, pinned: m.pinned, tag: m.tag, base: m.base, baseMeta: m.baseMeta || null, ver: m.ver || 0 });
  // force＝空白的新笔记也存（给它上锁以前要先在云端有这一篇）
  async function pushMemo(m, force) {
    if (m.lock && !vault.has(m.id)) return;
    if (!m.ver && !hasText(m) && !m.tag && !force) return;   // 还是空白的新笔记：先不存到云端
    const payload = savePayload(m, m.edited);
    if (utf8len(JSON.stringify(payload.p_body)) > MAX_BYTES) { m.err = '这篇太长了（超过512KB），存不到云端，请分成两篇。'; paintStatus(); return; }
    const sent = sentOf(m);
    const res = one(await S.backend.rpc('ck_memo_save', payload));
    const now = S.memos.get(m.id) || m;
    if (now.lock && !vault.has(now.id)) { await sealedResult(now, sent, res, payload); return; }   // 等回应的时候这一篇已经锁上了
    if (res.status === 'ok') { savedOk(now, sent, res); await persist(now); }
    else if (res.status === 'superseded') await superseded(now, sent, res.memo || {});
    else if (res.status === 'gone') await reborn(now);
    else if (res.status === 'locked') await saveRefused(now, res);
    else throw new Error(`保存没有成功（${res.status || '没有回应'}）`);
  }
  function savedOk(now, sent, res) {
    now.ver = Number(res.memo && res.memo.version) || (now.ver || 0) + 1;
    now.base = sent.json;
    now.baseMeta = { folder: sent.folder, pinned: sent.pinned };
    now.snap = false;
    now.err = '';
    if (now.edited === sent.edited && canonOf(now) === sent.json && now.folder === sent.folder && now.pinned === sent.pinned && now.tag === sent.tag) now.dirty = false;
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
  async function pushTodos() {
    const send = async (at) => one(await S.backend.rpc('ck_memo_save', {
      p_id: '_todos', p_base: S.todos.ver || 0, p_folder: '', p_title: '', p_pinned: false,
      p_body: { v: 1, items: S.todos.items, tomb: S.todos.tomb }, p_edited: at, p_device: S.device, p_snap: false,
    }));
    const sentCanon = todosCanon(S.todos);
    let res = await send(Date.now());
    if ((res.status === 'superseded' || res.status === 'conflict') && res.memo) {
      const rBody = res.memo.body || {};
      const merged = mergeTodosData(S.todos, rBody);
      S.todos.items = merged.items;
      S.todos.tomb = merged.tomb;
      S.todos.ver = Number(res.memo.version) || 0;
      if (todosCanon(merged) !== todosCanon(mergeTodosData(null, rBody))) {
        res = await send(Math.max(Date.now(), (Number(res.memo.edited_at) || 0) + 1));
      } else {
        S.todos.dirty = false;
        await S.store.setMeta('todos', S.todos).catch(() => {});
        paintFolders();
        if (S.ui.folder === '*todos') { paintList(); paintTodoBoard(); }
        summarySoon();
        return;
      }
    }
    if (res.status === 'ok' && res.replaced && res.replaced.body) {
      const merged = mergeTodosData(S.todos, res.replaced.body);
      if (todosCanon(merged) !== todosCanon(S.todos)) {
        S.todos.items = merged.items;
        S.todos.tomb = merged.tomb;
        S.todos.ver = Number(res.memo && res.memo.version) || (S.todos.ver + 1);
        res = await send(Date.now() + 1);
      }
    }
    if (res.status !== 'ok') throw new Error('待办事项没有存上');
    S.todos.ver = Number(res.memo && res.memo.version) || (S.todos.ver + 1);
    if (todosCanon(S.todos) === sentCanon || !(res.replaced && res.replaced.body)) S.todos.dirty = false;
    await S.store.setMeta('todos', S.todos).catch(() => {});
    paintFolders();
    if (S.ui.folder === '*todos') { paintList(); paintTodoBoard(); }
    summarySoon();
  }
  async function pushColors() {
    const send = async (at) => one(await S.backend.rpc('ck_memo_save', {
      p_id: '_colors', p_base: S.colors.ver || 0, p_folder: '', p_title: '', p_pinned: false,
      p_body: { v: 1, names: S.colors.names, notes: S.colors.notes }, p_edited: at, p_device: S.device, p_snap: false,
    }));
    const sentCanon = colorsCanon(S.colors);
    let res = await send(Date.now());
    if ((res.status === 'superseded' || res.status === 'conflict') && res.memo) {
      const rBody = res.memo.body || {};
      const merged = mergeColorsData(S.colors, rBody);
      S.colors.names = merged.names;
      S.colors.notes = merged.notes;
      S.colors.ver = Number(res.memo.version) || 0;
      if (colorsCanon(merged) !== colorsCanon(mergeColorsData(null, rBody))) {
        res = await send(Math.max(Date.now(), (Number(res.memo.edited_at) || 0) + 1));
      } else {
        S.colors.dirty = false;
        await S.store.setMeta('colors', S.colors).catch(() => {});
        paintFolders();
        paintList();
        paintTagBar();
        paintToolbarColor();
        return;
      }
    }
    if (res.status === 'ok' && res.replaced && res.replaced.body) {
      const merged = mergeColorsData(S.colors, res.replaced.body);
      if (colorsCanon(merged) !== colorsCanon(S.colors)) {
        S.colors.names = merged.names;
        S.colors.notes = merged.notes;
        S.colors.ver = Number(res.memo && res.memo.version) || (S.colors.ver + 1);
        res = await send(Date.now() + 1);
      }
    }
    if (res.status !== 'ok') throw new Error('颜色标签没有存上');
    S.colors.ver = Number(res.memo && res.memo.version) || (S.colors.ver + 1);
    if (colorsCanon(S.colors) === sentCanon || !(res.replaced && res.replaced.body)) S.colors.dirty = false;
    await S.store.setMeta('colors', S.colors).catch(() => {});
    paintFolders();
    paintList();
    paintTagBar();
    paintToolbarColor();
  }
  // ---- 两台设备同时改同一篇：以最新改动的版本为准（后台比改动时刻）；只改了置顶、文件夹的一边和另一边合在一起 ----
  // 两项里这台设备改了的用这台的，没改的用另一边的
  function mergedMeta(mine, base, other) {
    const out = {};
    ['folder', 'pinned'].forEach((k) => { out[k] = base && mine[k] === base[k] ? other[k] : mine[k]; });
    return out;
  }
  function takeRemote(local, r, blocks) {
    Object.assign(local, { folder: r.folder || '', pinned: Boolean(r.pinned), blocks, kind: kindOf(r), tags: tagsOf(r), title: r.title || titleOf(local, blocks), edited: Number(r.edited_at) || local.edited,
      ver: Number(r.version), base: canon(blocks, kindOf(r), tagsOf(r)), baseMeta: { folder: r.folder || '', pinned: Boolean(r.pinned) }, tag: (r.body && r.body.tag) || '' });
  }
  // 读到后台有新版本、这台设备又有没存上去的改动：一边只改了置顶、文件夹的合在一起；两边正文都改了的不动，照常推上去，由后台比改动时刻
  async function mergeDirty(local, r, blocks) {
    const rJson = canon(blocks, kindOf(r), tagsOf(r));
    const lJson = canonOf(local);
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
    const rJson = canon(rBlocks, kindOf(rep), tagsOf(rep));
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
  async function switchNow(id, force) {
    const job = S.switching.get(id);
    const local = S.memos.get(id);
    if (!job || !local) { S.switching.delete(id); return false; }
    clearTimeout(job.timer);
    if (local.lock && !vault.has(id)) { S.switching.delete(id); return false; }
    const here = () => Boolean(ed.memo && ed.memo.id === id && ed.root && !force && !shut(local));   // 正开着这一篇、能打字；force、shut＝正在锁上：不等打字停下来，马上换，也不去动编辑区
    if (here() && (ed.composing || (Date.now() - (ed.lastKey || 0) < 900 && Date.now() - job.at < 4000))) { switchLater(id, 950); return false; }
    if (here()) syncDom('type');
    const { sent } = job;
    let { remote } = job;
    const theirs = () => canon(cleanBlocks(remote.body && remote.body.blocks), kindOf(remote), tagsOf(remote));
    let lJson = canonOf(local);
    // 等着的时候又打的字先放进“旧版本”。等回应的那一会儿里可能又打了几个字：换以前再看一眼，又打了就再放一次（job.kept＝已经放好的那一份），第二次起先不让再打，免得没完没了
    for (let i = 0; lJson !== sent.json && lJson !== job.kept && lJson !== theirs(); i += 1) {
      if (i >= 6) { switchLater(id, 950); return false; }
      const sent2 = { ...sentOf(local), ver: sent.ver };
      const when = Math.min(local.edited, Number(remote.edited_at) || local.edited);
      const mine = { blocks: local.blocks, kind: local.kind, tags: local.tags };   // 交出去的就是这一份
      const hold = i > 0 && here() && !ed.readonly;
      if (hold) ed.readonly = true;
      let res = null;
      let wrong = null;
      try { res = one(await S.backend.rpc('ck_memo_save', { ...savePayload(local, when), p_base: sent.ver, p_snap: false })); } catch (error) { wrong = error; }
      if (hold && here()) ed.readonly = Boolean(local.trashed);
      if (wrong && globalErr(wrong)) { fail(wrong); switchLater(id, 15000); return false; }
      if (res && res.status === 'gone') { S.switching.delete(id); await reborn(local); return true; }
      if (local.lock && !vault.has(id)) {   // 等回应的时候锁上了：没传的在密文里
        S.switching.delete(id);
        if (!res) return false;
        await sealedResult(local, sent2, res, null);
        return true;
      }
      if (res && res.status === 'ok') { S.switching.delete(id); savedOk(local, sent2, res); await persist(local); return true; }
      if (res && res.status === 'locked' && res.why === 'wait') { switchLater(id, (Number(res.wait) || 60) * 1000 + 800); return false; }
      if (res && res.status === 'locked') { S.switching.delete(id); await saveRefused(local, res); return true; }
      if (res && res.status === 'superseded') { if (res.memo) remote = job.remote = res.memo; } else {   // 后台出错、回应不认识：先放在一边，过一会儿自动再交，不因此丢掉
        console.warn('[云间笔记] 等着换的时候又打的字没能放进旧版本，先放在一边，过一会儿再交', wrong || res);
        keepApart(local, mine, sent.ver, when);
      }
      job.kept = lJson;
      if (here() && ed.composing) { switchLater(id, 950); return false; }
      if (here()) syncDom('type');
      lJson = canonOf(local);
    }
    S.switching.delete(id);
    const blocks = cleanBlocks(remote.body && remote.body.blocks);
    const rJson = canon(blocks, kindOf(remote), tagsOf(remote));
    const rMeta = { folder: remote.folder || '', pinned: Boolean(remote.pinned) };
    const metaOnly = sent.base != null && sent.json === sent.base && lJson === sent.json;
    const want = metaOnly ? mergedMeta({ folder: local.folder, pinned: local.pinned }, sent.baseMeta, rMeta) : rMeta;
    takeRemote(local, remote, blocks);
    Object.assign(local, want);
    local.dirty = want.folder !== rMeta.folder || want.pinned !== rMeta.pinned;
    local.snap = false;
    local.err = '';
    if (!local.op) local.trashed = remote.trashed_at == null ? null : Number(remote.trashed_at);
    const isOpen = Boolean(ed.memo && ed.memo.id === id);
    if (isOpen) reloadOpenMemo();   // 先刷新编辑器、再存（同 mergeRemote）
    await persist(local);
    if (!metaOnly && rJson !== sent.json) {
      const where = remote.device && remote.device === S.device ? '另一个窗口里' : '另一台设备上';
      toast(`${isOpen ? '这篇' : `“${local.title || '新笔记'}”`}在${where}有更新的改动，已换成最新的；这台设备上的改动放进了“旧版本”，可以找回`,
        { label: '看旧版本', run: () => { if (!S.memos.has(id)) return; if (!ed.memo || ed.memo.id !== id) selectMemo(id); showVersions(); } }, 10000);
    }
    return true;
  }
  // 一时放不进“旧版本”的一份（o＝正文、类型）先放在一边（上了锁的存密文），过后自动交给后台
  function keepApart(m, o, ver, edited) {
    const v = m.lock ? vault.get(m.id) : null;
    if (v) { m.stale = addStale(m.stale, sealUp(v, { ...o, base: null }, { ver, edited, dirty: true, at: m.lock.at })); schedulePush(1500); return; }
    const row = { ...m, ...o, ver, edited, base: null, dirty: true, op: '', seal: null, stale: [], wb: '', wt: 0 };
    delete row.closing;
    setAside(JSON.parse(JSON.stringify(row)));
  }
  async function reborn(local) {
    if (ed.memo === local) { endIme(); syncDom('type'); }
    // 上了锁、没打开的：密文原样留成一篇（打开时凭原来的密码）；打开着的：另存成没上锁的一篇
    const kept = local.lock && !vault.has(local.id) ? { lock: local.lock, seal: local.seal } : { lock: null, seal: null, title: memoTitle(local.blocks) };
    const copy = fixMemo({ ...local, ...kept, id: newMemoId(), ver: 0, base: null, dirty: true, op: '', trashed: null, tag: `这篇在另一台设备上已彻底删除，这是这台电脑上改过的一份${local.lock && !kept.lock ? '（没有上锁，要的话重新上一次锁）' : ''}` });
    vault.delete(local.id);
    S.memos.delete(local.id);
    S.memos.set(copy.id, copy);
    if (ed.memo && ed.memo.id === local.id) selectMemo(copy.id, { keepView: true });   // 先换编辑器，再动本机存储：存的当口打的字才落在新的一篇里
    await persist(copy);
    await dropRow(local);
    toast('有一篇在另一台设备上已经彻底删除了；这台电脑上改过的内容另存成了一篇新笔记。', null, 8000);
  }
  function statusText(m) {
    const offline = !navigator.onLine || S.cloud === 'offline';
    if (m && m.err) return { text: '没有存到云端', tip: m.err, cls: 'is-bad' };
    if (m && shut(m) && m.dirty) return { text: '有改动没同步', tip: '这一篇锁着，里面有几处改动还没传到云端；下次输密码打开的时候自动补传。', cls: 'is-warn' };
    if (m && shut(m) && !m.md && !m.op) return { text: '已上锁', tip: '这一篇上了锁，输密码才能打开。', cls: '' };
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

  // ---------------- 每篇笔记单独上锁（2026-12-17 阶段 401） ----------------
  // 老师：“云间笔记再设置一个隐私模式，可以对里面的每篇笔记（右上角可以上锁，可以再加一层密码），需要输入4位或6位数密码才能打开并看到这篇笔记。”
  //   · 密码只在内存里（vault）；后台存摘要（ck_memo_lock／ck_memo_open，见 tools/cloudbase-pg-20261217-云间笔记上锁.sql），没有密码不给正文，也不收改动；
  //   · 这台电脑上存的是密文（seal）：钥匙由密码派生（PBKDF2-SHA256，次数取到本机约 0.3 秒），所以断网也能凭密码打开，没传上去的改动也不丢；
  //   · 重新锁上：点“现在锁上”、这一篇 10 分钟没有操作、关掉或刷新页面、工作台整体“锁定”。锁上以前先把没存完的存好，然后正文、撤销历史、钥匙都从内存里丢掉；
  //   · 锁着的时候正文不从别处漏出来：总搜索只按标题找，列表不显示预览和字数，“日程”、入口卡片的数字不算它，不能导出、打印、看旧版本，关页面前的备份也是密文；
  //   · 别的设备上了锁或换了密码：这边正开着、还有没存上的字，先交给后台（ck_memo_lock 的 hand，按改动时刻的老规矩），再锁上；
  //   · 忘记密码：输教师工作台的登录密码核对本人，再设新密码；云端的内容都在。
  const vault = new Map();           // 打开着的：编号 → { code 密码, k 钥匙表, salt, n 派生次数, used 最后一次操作的时刻, last 上次加密的是哪一份 }
  let lockIdle = 10 * 60000;         // 这么久没有操作就自动锁上
  let lockWait = 8000;               // 锁上以前等没存完的传到云端，最多等这么久；没传完的留在本机的密文里，下次打开再传
  const shut = (m) => Boolean(m && m.lock && (m.closing || !vault.has(m.id)));
  const lockInfo = (x) => (x && (Number(x.len) === 4 || Number(x.len) === 6) ? { len: Number(x.len), at: Number(x.at) || 0 } : null);
  async function deriveRaw(code, salt, n) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(code)), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: n }, k, 256));
  }
  let pbTimes = 0;
  async function pbRounds() {        // 在这台电脑上量一下，取到约 0.3 秒
    if (pbTimes) return pbTimes;
    const salt = new Uint8Array(16);
    await deriveRaw('0000', salt, 1000);
    const t0 = performance.now();
    await deriveRaw('0000', salt, 100000);
    const ms = Math.max(1, performance.now() - t0);
    pbTimes = Math.max(120000, Math.min(6000000, Math.round((100000 * 300) / ms / 10000) * 10000));
    return pbTimes;
  }
  async function newKey(code) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const n = await pbRounds();
    return { code: String(code), k: AES.key(await deriveRaw(code, salt, n)), salt: b64(salt), n, used: Date.now(), last: null };
  }
  // 按现在的内容重新加密一份（同步算，关页面那一刻也来得及）；和上次一样的不重算
  function sealMemo(m) {
    const v = vault.get(m.id);
    if (!v || !m.lock) return;
    const s = m.seal;
    const tagsKey = (m.tags || []).join('\u001f');
    if (s && v.last && v.last.blocks === m.blocks && v.last.base === m.base && v.last.kind === m.kind && v.last.tagsKey === tagsKey && s.s === v.salt && s.ver === (m.ver || 0) && s.edited === m.edited && s.dirty === Boolean(m.dirty) && s.at === m.lock.at) return;
    m.seal = sealUp(v, m, { ver: m.ver || 0, edited: m.edited, dirty: Boolean(m.dirty), at: m.lock.at });
    v.last = { blocks: m.blocks, base: m.base, kind: m.kind, tagsKey };
  }
  // 用钥匙 v 封一份：o＝正文这些，marks＝写在外面的记号（第几版、改动时刻、有没有没传的、哪一把锁）
  function sealUp(v, o, marks) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const tags = cleanTags(o.tags);
    const text = JSON.stringify({ blocks: o.blocks, base: o.base, kind: o.kind || '', ...(tags.length ? { tags } : {}) });
    return { v: 1, s: v.salt, n: v.n, iv: b64(iv), ct: b64(AES.seal(v.k, iv, new TextEncoder().encode(text))), ...marks, t: Date.now() };
  }
  // 凭密码解开本机的密文；解不开（密码不对）返回 null
  async function openSeal(seal, code) {
    try {
      const raw = await deriveRaw(code, unb64(seal.s), Number(seal.n));
      const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
      const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(seal.iv) }, k, unb64(seal.ct))));
      return { raw, seal, blocks: cleanBlocks(o.blocks), base: o.base == null ? null : String(o.base), kind: cleanKind(o.kind), tags: cleanTags(o.tags) };
    } catch (error) { return null; }
  }
  // 把一篇的正文、撤销历史、钥匙从内存和画面上去掉
  function wipe(m) {
    const job = S.switching.get(m.id);
    if (job) clearTimeout(job.timer);
    S.switching.delete(m.id);
    S.deferred.delete(m.id);
    vault.delete(m.id);
    histories.delete(m.id);
    m.blocks = [];
    m.base = null;
    m.kind = '';
    m.tags = [];
    runsCache.clear();
    const box = $('.mm-print');
    if (box) box.innerHTML = '';
    if (ed.memo === m) { ed.blocks = m.blocks; reindex(); ed.sel = null; ed.selBefore = null; ed.comp = null; }
  }
  const metaFrom = (m, r) => {
    const trashed = r.trashed_at == null ? null : Number(r.trashed_at);
    if (!m.op) m.trashed = trashed;
    if (!m.md) { m.folder = r.folder || ''; m.pinned = Boolean(r.pinned); }
    m.baseMeta = { folder: r.folder || '', pinned: Boolean(r.pinned) };
    if (!(m.seal && m.seal.dirty)) { m.title = String(r.title || ''); m.edited = Number(r.edited_at) || m.edited; }
    if (r.lock && Number(r.lock.ver)) m.ver = Number(r.lock.ver);
  };
  // 读云端读到一行上了锁的（没有正文）。返回 true＝改了、false＝没变；正开着、别处又存过新内容的，凭密码取回带正文的那一行交回去，照平常的规矩合
  async function mergeLocked(local, r) {
    const info = lockInfo(r.lock);
    if (!info) return false;
    if (!local) {
      const m = fixMemo({ id: r.id, folder: r.folder, pinned: r.pinned, title: r.title, created: r.created_at, edited: r.edited_at, ver: Number(r.lock.ver) || 0, dirty: false, lock: info });
      metaFrom(m, r);
      S.memos.set(m.id, m);
      await persist(m);
      return true;
    }
    if (!local.lock || local.lock.at !== info.at) return lockedElsewhere(local, info, r);
    const v = vault.get(local.id);
    if (v && !local.closing) {
      if ((Number(r.lock.ver) || 0) > (local.ver || 0)) {
        if (ed.memo === local && ed.composing) { S.relist = true; S.since = null; return false; }
        const res = one(await S.backend.rpc('ck_memo_open', { p_id: local.id, p_code: v.code, p_version: null }));
        if (vault.get(local.id) !== v || local.closing) return false;   // 取的时候已经锁上了：下次打开再说
        if (res.status === 'ok' && res.memo && res.memo.body) return res.memo;
        if (res.status === 'wrong') return lockedElsewhere(local, lockInfo(res.lock) || info, r);
        return false;
      }
      const trashed = r.trashed_at == null ? null : Number(r.trashed_at);
      if (local.op || (local.trashed || null) === trashed) return false;
      local.trashed = trashed;
      await persist(local);
      return true;
    }
    if (local.closing) return false;
    metaFrom(local, r);
    await persist(local);
    if (ed.memo === local) showShut();
    return true;
  }
  // 别的设备（或者这台电脑的另一个标签页）给这一篇上了锁、换了密码
  async function lockedElsewhere(m, info, r) {
    if ((ed.memo === m && ed.composing) || m.closing) { S.relist = true; S.since = null; return false; }   // 输入法拼写中、正在锁上：这一下过去再来
    let told = '';
    if (!shut(m)) {
      // 先不让再打字，免得交接的时候又打进几个字（这一篇可能是交接的当中才打开的，所以每一步都现看）
      const hush = () => { if (ed.memo === m && !ed.readonly) { syncDom('type'); ed.readonly = true; if (ed.root) ed.root.setAttribute('contenteditable', 'false'); } };
      hush();
      try {
        if (m.dirty && m.base != null && canonOf(m) === m.base) m.md = true;   // 只改了置顶、文件夹
        else {
          for (let i = 0; i < 5 && m.dirty && (m.ver || hasText(m)); i += 1) {
            const at = m.edited;
            const kept = await handOver(m, savePayload(m, m.edited));
            if (kept === 'open') { S.since = null; reopenEditor(m); return false; }   // 又取消了上锁
            if (kept === 'gone') { await reborn(m); return true; }
            told = kept === 'version' ? '刚才打的字放进了“旧版本”，打开以后可以找回。' : '刚才打的字已经存上了。';
            hush();
            if (m.edited === at) break;
          }
        }
      } catch (error) { reopenEditor(m); throw error; }   // 断网了：先不动，下次再来
    } else if (m.seal && m.seal.dirty) m.stale = addStale(m.stale, m.seal);   // 换了密码，这边还有没传上去的旧密文：先放一边
    const cur = S.store ? await S.store.get(m.id).catch(() => null) : null;   // 这台电脑的另一个标签页已经存好的密文（同一把锁）留着用
    const changed = Boolean(m.lock);
    const name = m.blocks.length ? headTitle(m.blocks) : m.title;
    wipe(m);
    m.title = name;
    m.lock = info;
    m.seal = cur && cur.seal && cur.seal.at === info.at ? cur.seal : null;
    m.dirty = Boolean(m.seal && m.seal.dirty);
    m.tries = null;
    m.err = '';
    if (r) metaFrom(m, r);
    S.unwritten.delete(m.id);
    if (ed.memo === m) { showShut(); toast(`这一篇在别处${changed ? '换了密码' : '上了锁'}，这边也锁上了。${told}`, null, 8000); }   // 先把画面、列表、“日程”换掉，再存、再交备份（网络慢的时候要好几秒）
    paintList();
    replanDay();
    await persist(m);
    await scrubBackups();
    listSoon();
    return true;
  }
  const reopenEditor = (m) => { if (ed.memo !== m || shut(m)) return; ed.readonly = Boolean(m.trashed); ed.root.setAttribute('contenteditable', ed.readonly ? 'false' : 'true'); };
  // 交接：不知道密码也能把这边没存上的字交给后台（后台按改动时刻决定换上还是放进旧版本，换上以前一定留旧版本）
  async function handOver(m, payload) {
    const body = { ...payload.p_body };
    delete body.lock;
    const more = { base: payload.p_base, title: headTitle(body.blocks).slice(0, 200), edited: payload.p_edited, device: S.device, body };
    if (!m.baseMeta || m.baseMeta.folder !== payload.p_folder) more.folder = payload.p_folder;
    if (!m.baseMeta || m.baseMeta.pinned !== payload.p_pinned) more.pinned = payload.p_pinned;
    const res = one(await S.backend.rpc('ck_memo_lock', { p_id: m.id, p_action: 'hand', p_code: null, p_new: JSON.stringify(more) }));
    if (res.status === 'ok') return res.kept || 'current';
    if (res.status === 'open' || res.status === 'gone') return res.status;
    throw new Error(`交接没有成功（${res.status || '没有回应'}）`);
  }
  // 别的设备取消了上锁。返回 true＝已经换好；false＝正文本来就在手里，去掉锁以后照平常的规矩接着合
  async function unlockedElsewhere(m, r) {
    if (m.closing) { S.relist = true; S.since = null; return true; }
    m.tries = null;
    if (vault.has(m.id)) {
      vault.delete(m.id);
      m.lock = null;
      m.seal = null;
      m.title = titleOf(m);
      await persist(m, true);
      if (ed.memo === m) paintLock();
      listSoon();
      return false;
    }
    if (m.seal && m.seal.dirty) m.stale = addStale(m.stale, m.seal);
    const want = m.md ? { folder: m.folder, pinned: m.pinned } : null;
    m.lock = null;
    m.seal = null;
    m.md = false;
    takeRemote(m, r, cleanBlocks(r.body && r.body.blocks));
    m.dirty = false;
    if (want) { Object.assign(m, want); m.dirty = want.folder !== m.baseMeta.folder || want.pinned !== m.baseMeta.pinned; }
    if (!m.op) m.trashed = r.trashed_at == null ? null : Number(r.trashed_at);
    await persist(m, true);
    if (ed.memo === m) selectMemo(m.id, { keepView: true });
    return true;
  }
  // 存的时候后台说这一篇上了锁、或者密码不对了（别处换过）；连着输错太多次要等一会儿的，到时候再试
  async function saveRefused(m, res) {
    if (res.why === 'wait') {
      m.hold = Date.now() + (Number(res.wait) || 60) * 1000 + 500;
      setTimeout(() => schedulePush(0), m.hold - Date.now() + 100);
      paintStatus();
      return;
    }
    await lockedElsewhere(m, lockInfo(res.memo && res.memo.lock) || { len: (m.lock && m.lock.len) || 4, at: Date.now() }, null);
  }
  // 存的回应回来的时候这一篇已经锁上、内存里没有正文了：只改密文上的记号
  async function sealedResult(m, sent, res, payload) {
    // 送出去的那一份后台已经收好，本机的密文用不着了；送出去以后又打过字的（密文更新）先放一边，下次打开自动合进来
    const drop = () => { if (m.seal && m.seal.dirty && m.seal.edited !== sent.edited) m.stale = addStale(m.stale, m.seal); m.seal = null; m.dirty = false; };
    if (res.status === 'ok') {
      m.ver = Number(res.memo && res.memo.version) || m.ver;
      m.baseMeta = { folder: sent.folder, pinned: sent.pinned };
      if (m.seal && m.seal.edited === sent.edited) { m.seal = { ...m.seal, ver: m.ver, dirty: false, t: Date.now() }; m.dirty = false; }
    } else if (res.status === 'superseded') drop();   // 这一份已经进了“旧版本”，下次打开取云端的
    else if (res.status === 'locked' && res.why !== 'wait' && payload) { await handOver(m, payload); drop(); S.since = null; }
    await persist(m);
    listSoon();
    paintStatus();
  }
  // 锁着的时候改了文件夹、置顶：不用密码
  async function pushMeta(m) {
    const want = { folder: m.folder || '', pinned: Boolean(m.pinned) };
    const res = one(await S.backend.rpc('ck_memo_lock', { p_id: m.id, p_action: 'meta', p_code: null, p_new: JSON.stringify(want) }));
    if (res.status === 'ok') {
      if (m.folder === want.folder && Boolean(m.pinned) === want.pinned) m.md = false;
      m.baseMeta = want;
      if (shut(m)) m.ver = Number(res.memo && res.memo.version) || m.ver;
    } else if (res.status === 'open') { m.md = false; S.since = null; } else if (res.status === 'gone') { m.md = false; S.since = null; } else throw new Error(`整理笔记没有成功（${res.status || '没有回应'}）`);
    await persist(m);
  }

  // ---- 锁上、打开 ----
  // 锁上一篇：画面马上换成“已上锁”，没存完的先存好（这台电脑存密文、云端照常存，最多等 8 秒），再把内存里的正文丢掉。why：'set' 刚上锁、'idle' 10 分钟没有操作、'desk' 工作台锁定
  function relock(id, why = '') {
    const m = S.memos.get(id);
    if (!m || !m.lock || !vault.has(id)) return Promise.resolve();
    if (m.closing) return m.closing;
    const open = ed.memo === m;
    if (open) { endIme(); syncDom('type'); }
    let finish;
    m.closing = new Promise((resolve) => { finish = resolve; });
    if (open) showShut(why);
    const online = S.backend && navigator.onLine && S.cloud !== 'nosql' && S.cloud !== 'login';
    const work = (async () => {
      await persist(m);
      await exclusive(async () => {
        if (online && m.dirty && !m.err && vault.has(id)) await pushMemo(m);
        if (S.switching.has(id)) await switchNow(id, true);
      });
    })().catch((error) => { console.warn('[云间笔记] 锁上以前没有全传到云端，下次打开再传', error); });
    Promise.race([work, new Promise((resolve) => setTimeout(resolve, lockWait))]).then(async () => {
      if (!m.lock) {   // 等的时候取消上锁办成了：不锁了，正文留着
        delete m.closing;
        if (ed.memo === m) selectMemo(m.id, { keepView: true });
        return;
      }
      if (memoClip && memoClip.memoId === id) memoClip = null;
      sealMemo(m);
      wipe(m);
      delete m.closing;
      S.unwritten.delete(id);
      await persist(m);
    }).catch((error) => { console.error('[云间笔记] 锁上时出错', error); if (m.lock) wipe(m); delete m.closing; }).then(() => {
      finish();
      paintList();
      paintStatus();
      summarySoon();
      if (S.relist) { S.relist = false; pull(); }
    });
    paintList();
    paintStatus();
    return m.closing;
  }
  const relockAll = (why) => Promise.all(Array.from(vault.keys()).map((id) => relock(id, why)));
  // 凭密码打开。返回 { state: 'ok'｜'wrong'（left 还能试几次、old 这是换密码以前的）｜'wait'（wait 还要等几秒）｜'msg'（text） }
  async function unlockMemo(m, code) {
    if (m.closing) await m.closing;
    if (!m.lock) return { state: 'ok' };
    const cur = S.store ? await S.store.get(m.id).catch(() => null) : null;
    adoptSeal(m, cur);   // 另一个标签页刚存过的
    const seal = m.seal;
    const mine = seal ? openSeal(seal, code) : Promise.resolve(null);
    let res = null;
    if (m.ver && S.backend && navigator.onLine) {
      const late = new Promise((resolve, reject) => { setTimeout(() => reject(new Error('timeout')), 7000); });
      try { res = one(await Promise.race([S.backend.rpc('ck_memo_open', { p_id: m.id, p_code: String(code), p_version: null }), late])); } catch (error) {
        if (!globalErr(error)) throw error;
        fail(error);   // 没连上：凭本机的密文打开
      }
    }
    if (res && res.status === 'wait') return { state: 'wait', wait: Number(res.wait) || 60 };
    if (res && res.status === 'wrong') return { state: 'wrong', left: Number(res.left) || 0, old: Boolean(await mine) };
    if (res && res.status === 'gone') {   // 已经在别处彻底删除了：这台电脑上有没传上去的改动，就凭密码打开、另存成一篇；没有就从这里去掉
      if (seal && seal.dirty) {
        const left = await mine;
        if (!left) return { state: 'msg', text: '这一篇已经在别处彻底删除了。这台电脑上还有没传上去的改动，要输上次打开时的密码。' };
        m.ver = 0;
        await openWith(m, { code: String(code), k: AES.key(left.raw), salt: seal.s, n: seal.n, used: Date.now(), last: null }, left, null);
        foldStale(m, code);
        schedulePush(0);
        return { state: 'ok' };
      }
      for (const x of m.stale.slice()) {   // 放在一边的几份：这个密码解得开的另存成一篇
        const bit = await openSeal(x, code);
        if (!bit) continue;
        await saveAsNew({ ...m, blocks: bit.blocks, kind: bit.kind, title: memoTitle(bit.blocks), edited: Number(x.edited) || Date.now() });
        m.stale = m.stale.filter((y) => y.iv !== x.iv);
        schedulePush(0);
      }
      if (m.stale.length) { await persist(m); return { state: 'msg', text: '这一篇已经在别处彻底删除了。这台电脑上还有没传上去的改动，要输上次打开时的密码。' }; }
      S.memos.delete(m.id);
      await S.store.del(m.id).catch(() => {});
      if (ed.memo === m) closeMemo();
      listSoon();
      toast('这一篇已经在别处彻底删除了。', null, 6000);
      return { state: 'msg', text: '' };
    }
    if (res && res.status !== 'ok') return { state: 'msg', text: `打不开（${res.status || '没有回应'}），请再试一次。` };
    if (!res) {   // 断网：凭本机的密文，连错也要等
      const t = m.tries || { n: 0, until: 0 };
      if (t.until > Date.now()) return { state: 'wait', wait: Math.ceil((t.until - Date.now()) / 1000) };
      if (!seal) return { state: 'msg', text: '现在没有联网，这台电脑上也没有存这一篇的内容。联网以后再打开。' };
      if (!await mine) {
        const n = t.n + 1;
        const wait = n % 5 === 0 ? Math.min(1800, 60 * 2 ** Math.min(n / 5 - 1, 10)) : 0;
        m.tries = { n, until: wait ? Date.now() + wait * 1000 : 0 };
        await persist(m);
        return wait ? { state: 'wait', wait } : { state: 'wrong', left: 5 - (n % 5), old: false };
      }
    }
    const got = await mine;
    const key = got ? { code: String(code), k: AES.key(got.raw), salt: seal.s, n: seal.n, used: Date.now(), last: null } : await newKey(code);
    await openWith(m, key, got, res && res.memo);
    foldStale(m, code);
    schedulePush(0);
    return { state: 'ok' };
  }
  // 打开以后已经不上锁了的（云端没有了、另存成的那一篇）：放在一边的几份，用刚才输的密码解得开的也合进来
  function foldStale(m, code) {
    if (m.lock || !m.stale.length) return;
    exclusive(async () => {
      for (const x of m.stale.slice()) { const bit = await openSeal(x, code); if (bit) await takeBack(m, x, bit); }
    }).catch((error) => { console.warn('[云间笔记] 放在一边的还没有合进来，可以再输一次原来的密码取回', error); }).then(() => { if (ed.memo === m) paintNotice(); });
  }
  async function openWith(m, key, got, remote) {
    if (!m.lock || S.memos.get(m.id) !== m) return;   // 等的时候别处取消了上锁（正文已经有了）、或者这一篇没有了
    vault.set(m.id, key);
    m.tries = null;
    const orphan = !remote && !m.ver;   // 云端没有的一篇（别处已经彻底删除、这台电脑上还有没传的改动）：打开以后就是没上锁的一篇新笔记
    const want = m.md ? { folder: m.folder, pinned: m.pinned } : null;
    if (got) Object.assign(m, { blocks: got.blocks, kind: got.kind, tags: cleanTags(got.tags), ver: Number(got.seal.ver) || 0, edited: Number(got.seal.edited) || m.edited, dirty: Boolean(got.seal.dirty), base: got.seal.dirty ? got.base : canon(got.blocks, got.kind, got.tags) });
    if (remote) {
      const blocks = cleanBlocks(remote.body && remote.body.blocks);
      if (got && m.dirty) { m.title = titleOf(m); if (Number(remote.version) > m.ver) await mergeDirty(m, remote, blocks); else if (m.base == null) m.base = canon(blocks, kindOf(remote), tagsOf(remote)); } else {
        if (!got && m.seal && m.seal.dirty) m.stale = addStale(m.stale, m.seal);   // 没传上去的那一份是用换密码以前的密码锁着的
        takeRemote(m, remote, blocks);
        m.dirty = false;
      }
      if (!m.op) m.trashed = remote.trashed_at == null ? null : Number(remote.trashed_at);
      const info = lockInfo(remote.lock);
      if (info) m.lock = info; else { vault.delete(m.id); m.lock = null; m.seal = null; }   // 这会儿别处刚取消了上锁
    }
    if (orphan) { vault.delete(m.id); Object.assign(m, { lock: null, seal: null, ver: 0, base: null, dirty: true }); }
    if (want) { Object.assign(m, want); m.md = false; m.dirty = true; m.changed = Date.now(); }
    if (m.dirty || !m.lock) m.title = titleOf(m);
    await persist(m, !m.lock);
  }
  // 给一篇上锁：先把内容存到云端，后台上锁，本机换成密文，再锁上
  async function setLock(m, code) {
    syncDom('type');
    const key = await newKey(code);
    await exclusive(async () => {
      for (let i = 0; i < 4 && (m.dirty || !m.ver) && !m.lock; i += 1) { m.err = ''; await pushMemo(m, true); if (m.err) throw new Error(m.err); if (S.switching.has(m.id)) await switchNow(m.id, true); }
      if (m.lock) throw new Error('这一篇刚才在别处上了锁。');
      if (m.dirty || !m.ver) throw new Error('这篇还没存好，过一会儿再试。');
      const res = one(await S.backend.rpc('ck_memo_lock', { p_id: m.id, p_action: 'lock', p_code: null, p_new: String(code) }));
      if (res.status === 'locked') { await lockedElsewhere(m, lockInfo(res.memo.lock), null); throw new Error('这一篇刚才在别处上了锁。'); }
      if (res.status !== 'ok') throw new Error(res.status === 'gone' ? '这一篇已经在别处彻底删除了。' : `没有锁上（${res.status || '没有回应'}）`);
      vault.set(m.id, key);
      m.lock = lockInfo(res.memo.lock);   // 回应里的版本号不照抄：这一瞬间别的设备要是又存过一版，手里的并不是那一版（对不上就不抄，下一次同步自然会合）
      m.title = titleOf(m);
      S.unwritten.delete(m.id);
      await persist(m);   // 这台电脑上原来的明文马上换成密文
    });
    backupNow();          // 关页面前的备份里要是有明文，也马上换掉（这个标签页的；别的标签页留下的在下一句）
    shout('lock');
    replanDay();          // “日程”里列着的条目马上去掉，不等锁上以前的那一次存
    await relock(m.id, 'set');
    await scrubBackups();
  }
  // 改密码：返回 null＝改好了，或 { state:'wrong'｜'wait'… }
  async function changeLock(m, code, next) {
    const key = await newKey(next);
    let bad = null;
    await exclusive(async () => {
      const res = one(await S.backend.rpc('ck_memo_lock', { p_id: m.id, p_action: 'change', p_code: String(code), p_new: String(next) }));
      if (res.status !== 'ok') { bad = refusal(res); return; }
      const info = lockInfo(res.memo.lock);
      const got = !vault.has(m.id) && m.seal ? await openSeal(m.seal, code) : null;
      if (vault.has(m.id)) {
        key.used = Date.now();
        vault.set(m.id, key);
        m.seal = null;
      } else if (got && got.seal === m.seal) m.seal = sealUp(key, got, { ver: m.seal.ver, edited: m.seal.edited, dirty: m.seal.dirty, at: info.at });   // 等回应的时候又锁上了，手里没有正文：凭刚核对过的密码解开本机那一份，用新密码再封上
      else { if (m.seal && m.seal.dirty) m.stale = addStale(m.stale, m.seal); m.seal = null; m.dirty = false; }
      S.alien.clear();
      m.lock = info;
      await persist(m);
    });
    if (!bad) { backupNow(); shout('lock'); if (ed.memo === m && shut(m)) showShut(); }
    return bad;
  }
  async function removeLock(m, code) {
    let bad = null;
    let bare = false;
    await exclusive(async () => {
      const res = one(await S.backend.rpc('ck_memo_lock', { p_id: m.id, p_action: 'unlock', p_code: String(code), p_new: null }));
      if (res.status !== 'ok' && res.status !== 'open') { bad = refusal(res); return; }
      bare = !vault.has(m.id);
      if (bare) return;   // 等回应的时候又锁上了，手里没有正文：下面整个重读，照“别处取消了上锁”换回来
      vault.delete(m.id);
      m.lock = null;
      m.seal = null;
      if (m.title !== titleOf(m)) { m.title = titleOf(m); m.dirty = true; }
      await persist(m, true);
    });
    if (bad) return bad;
    if (m.dirty) schedulePush(0);
    if (bare) { S.since = null; await exclusive(pullNow); if (S.memos.get(m.id) === m) foldStale(m, code); }   // 没传过的那一份用刚核对过的密码解开，合进来
    shout('lock');
    return null;
  }
  // 忘记密码：登录密码核对过以后设新密码（云端的内容都在；这台电脑上没传上去的那一份还锁在原来的密码里，放一边）
  async function resetLock(m, next) {
    if (vault.has(m.id)) await relock(m.id);   // 正开着的先照规矩锁上，没传完的先封好
    await exclusive(async () => {
      const res = one(await S.backend.rpc('ck_memo_lock', { p_id: m.id, p_action: 'reset', p_code: null, p_new: String(next) }));
      if (res.status !== 'ok') throw new Error(res.status === 'gone' ? '这一篇已经在别处彻底删除了。' : res.status === 'open' ? '这一篇已经没有上锁了，刷新页面就能看到。' : `没有设好（${res.status || '没有回应'}）`);
      if (m.seal && m.seal.dirty) m.stale = addStale(m.stale, m.seal);
      S.alien.clear();
      wipe(m);
      m.lock = lockInfo(res.memo.lock);
      m.seal = null;
      m.dirty = false;
      m.tries = null;
      await persist(m);
    });
    shout('lock');
    return unlockMemo(m, next);
  }
  // 用教师工作台的登录密码核对本人：还是登录同一个账号，登录状态不变；输错了也不会退出
  async function checkLogin(user, password) {
    const KEY = 'teacher:login-fails';   // 和工作台登录共用一份连错记录：30 分钟里错 5 次要等
    const fails = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter((t) => Date.now() - t < 30 * 60000); } catch (error) { return []; } })();
    const until = fails.length < 5 ? 0 : fails[fails.length - 1] + Math.min(15 * 60, 30 * 2 ** (fails.length - 5)) * 1000;
    if (until > Date.now()) return `输错太多次，请${waitWords(Math.ceil((until - Date.now()) / 1000))}后再试。`;
    const before = await S.backend.session().catch(() => null);
    if (!before || before.anonymous) return '现在没有以教师账号登录，请先重新登录工作台。';
    try {
      const after = await S.backend.signInTeacher(user, password);
      if (!after || after.anonymous) return '登录密码不对，请再输一次。';
      if (String(after.uid) !== String(before.uid)) {
        S.backend = null;
        setTimeout(() => location.reload(), 2600);
        return '这是另一个教师账号，工作台现在换成它登录了，页面马上刷新。要回到原来的账号，请退出以后重新登录。';
      }
      try { localStorage.setItem(KEY, '[]'); } catch (error) { /* 忽略 */ }
      return '';
    } catch (error) {
      if (!navigator.onLine || netFn(error)) return '没有连上，联网以后再试。';
      try { localStorage.setItem(KEY, JSON.stringify(fails.concat(Date.now()).slice(-20))); } catch (e2) { /* 忽略 */ }
      return '登录密码不对，请再输一次。';
    }
  }
  const waitWords = (sec) => (sec < 60 ? `${Math.max(1, sec)}秒` : `${Math.ceil(sec / 60)}分钟`);
  const refusal = (res) => (res.status === 'wrong' ? { state: 'wrong', left: Number(res.left) || 0 } : res.status === 'wait' ? { state: 'wait', wait: Number(res.wait) || 60 } : { state: 'msg', text: `没有成功（${res.status || '没有回应'}），请再试一次。` });
  const badWords = (bad, what = '密码') => (bad.state === 'wrong' ? `${what}不对，还能试${bad.left}次。` : bad.state === 'wait' ? `输错太多次，请${waitWords(bad.wait)}后再试。` : bad.text);
  // 放在一边的一份密文（解开以后是 got）合进来：按改动时刻的老规矩，更新的换上、更旧的进“旧版本”。返回 'current'｜'version'。在 exclusive 里调用
  async function takeBack(m, seal, got) {
    if (pushable(m)) await pushMemo(m);
    const gotTags = cleanTags(got.tags);
    const payload = { p_id: m.id, p_base: Number(seal.ver) || 0, p_folder: m.folder || '', p_title: titleOf(m, got.blocks).slice(0, 200), p_pinned: Boolean(m.pinned),
      p_body: { v: 1, ...(got.kind ? { kind: got.kind } : {}), ...(gotTags.length ? { tags: gotTags } : {}), blocks: got.blocks, ...(vault.has(m.id) ? { lock: vault.get(m.id).code } : {}) }, p_edited: Number(seal.edited) || Date.now(), p_device: S.device, p_snap: true };
    const res = m.lock && !vault.has(m.id) ? { status: 'locked' } : one(await S.backend.rpc('ck_memo_save', payload));
    let st = res.status;
    if (st === 'locked' && res.why !== 'wait') st = await handOver({ id: m.id, baseMeta: { folder: payload.p_folder, pinned: payload.p_pinned } }, payload);   // 正好又锁上了：不带密码交过去
    if (st === 'gone') await saveAsNew({ ...m, blocks: got.blocks, kind: got.kind, tags: gotTags, title: memoTitle(got.blocks), edited: Number(seal.edited) || Date.now() });
    else if (!['ok', 'superseded', 'current', 'version'].includes(st)) throw new Error(st === 'locked' ? '刚才连着输错太多次密码，过一会儿再来取。' : `没有取回（${st || '没有回应'}）`);
    const here = ed.memo === m;
    if (here && !ed.composing) syncDom('type');
    // 换上了：这边没有又改过（也没有正在拼写）就跟着换；又改过的不动，下一次存的时候版本号对不上，后台照时刻比，两份都留得住
    if (st === 'ok' && !m.dirty && !shut(m) && !(here && ed.composing)) {
      Object.assign(m, { blocks: got.blocks, kind: got.kind, tags: gotTags, title: titleOf(m, got.blocks), edited: Number(seal.edited) || m.edited, ver: Number(res.memo && res.memo.version) || m.ver });
      m.base = canonOf(m);
      if (here) reloadOpenMemo();
    }
    m.stale = m.stale.filter((x) => x.iv !== seal.iv);
    await persist(m);
    return st === 'ok' || st === 'current' ? 'current' : 'version';
  }
  // 打开着的一篇，放在一边的密文里能用现在的密码解开的（另一个标签页断着网写的）：不用问，自动合进来；解不开的是换密码以前锁着的，提示老师输原来的密码
  async function mergeStale(m) {
    for (const seal of m.stale.slice()) {
      const v = vault.get(m.id);
      if (!v) return;
      if (S.alien.has(seal.iv)) continue;
      const got = await openSeal(seal, v.code);
      if (!got) { S.alien.add(seal.iv); continue; }
      try { await takeBack(m, seal, got); } catch (error) {
        if (globalErr(error)) throw error;
        console.warn('[云间笔记] 另一个标签页写的一份还没有合进来，下次再来', error);
        return;
      }
    }
    if (ed.memo === m) paintNotice();
  }
  // 要老师输原来的密码才取得回的那一份（最近的一份）
  const oldStale = (m) => (m && !shut(m) && m.stale ? m.stale.filter((x) => !m.lock || S.alien.has(x.iv)).pop() : null) || null;
  async function recoverStale(m, code) {
    for (const seal of m.stale.slice().reverse()) {
      const got = await openSeal(seal, code);
      if (!got) continue;
      let kept = '';
      await exclusive(async () => { kept = await takeBack(m, seal, got); });
      return kept;
    }
    return '';
  }
  // 自动锁上：这一篇 10 分钟没有操作；工作台整体锁定（live-lock.js）
  function checkIdle() {
    if (!vault.size) return;
    const desk = Boolean(window.ClassLiveLock && window.ClassLiveLock.locked && window.ClassLiveLock.locked());
    const now = Date.now();
    Array.from(vault.entries()).forEach(([id, v]) => { if (desk) relock(id, 'desk'); else if (now - v.used >= lockIdle) relock(id, 'idle'); });
  }
  const touchLock = () => { const v = ed.memo && vault.get(ed.memo.id); if (v) v.used = Date.now(); };
  ['keydown', 'pointerdown', 'wheel', 'touchmove', 'input', 'compositionupdate', 'paste'].forEach((n) => document.addEventListener(n, () => { if (vault.size) { checkIdle(); touchLock(); } }, { capture: true, passive: true }));
  setInterval(checkIdle, 1000);
  document.addEventListener('visibilitychange', checkIdle);   // 切回来、从睡眠醒来：先看该不该锁上
  window.addEventListener('focus', checkIdle);
  document.addEventListener('classlive:locked', () => relockAll('desk'));
  window.addEventListener('storage', (event) => { if (event.key === 'classlive-teacher-lock' && event.newValue) relockAll('desk'); });
  // 页面被浏览器整个存起来（后退、前进时原样拿回来）：走的时候先遮住正文，回来马上锁上
  window.addEventListener('pageshow', (event) => { if (event.persisted) relockAll('back'); if (ed.view) ed.view.classList.remove('is-veil'); });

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
    return { text: parts.join(' · ') || md(parseDay(key) || today()), tip: `${dateTitle(key)}：点开可以换一周，也可以去“日程”看这一天${info && info.sessions && info.sessions.length ? `（${info.sessions.filter((s) => !s.off && !s.away).length}次课）` : ''}`, off: Boolean(info && info.off) };
  }
  const periodWords = (s) => (s.final ? (s.time || '期末考试') : s.from === s.to ? `第${s.from}节` : `第${s.from}—${s.to}节`);
  // b＝这条班级标题：指定了第几周（w、wm）的写那一周的上课时间，没指定的写下次上课
  function classChip(id, b) {
    const p = PL();
    const info = classInfo(id);
    if (b && b.w) {
      const from = parseDay(b.wm);
      const span = `第${b.w}周（${spanText(from, addDays(from, 6))}）`;
      if (!p || !info) return { text: span, tip: `${p && p.loaded() ? '现在的课表里没有这个班' : '课表还没有读到'}。点开可以换一周`, color: classColor(info), week: true };
      if (!termWeeks().some((x) => x.mon === b.wm)) return { text: span, tip: `${info.name}${span}，不在课表现在这个学期里。点开可以换一周`, color: classColor(info), week: true };
      const r = classWeek(id, b.wm);
      const why = r.off.map(offText).join('、');
      if (!r.on.length) return { text: `第${b.w}周没有课`, tip: `${info.name}${span}没有课${why ? `：${why}` : ''}。点开可以换一周`, color: classColor(info), week: true, none: true };
      return { text: r.on.map(sessionText).join('、'), parts: r.on.map(sessionText), tip: tight(`${info.name}${span}：${r.on.map((x) => `${sessionText(x)}${x.s.time ? `（${x.s.time}）` : ''}${x.s.room ? ` · ${x.s.room}` : ''}`).join('；')}${why ? `；${why}` : ''}。点开可以换一周`), color: classColor(info), key: r.on[0].key, week: true };
    }
    if (!p) return { text: '课表还没读到', tip: '课表还没有读到', color: classColor(info) };
    if (!info) return { text: '课表里没有这个班', tip: '课表里没有这个班的上课时间（在“课表”里给班级填上课时间以后，这里显示下次上课）', color: classColor(null) };
    const next = p.next(id);
    if (!next) return { text: '这学期没有课了', tip: `${info.name}：课表里这学期剩下的日子没有课`, color: classColor(info) };
    const d = parseDay(next.key);
    const rel = relDay(next.key);
    return { text: `下次：${md(d)} 周${WEEK[d.getDay()]} ${periodWords(next)}${rel === '今天' || rel === '明天' ? `（${rel}）` : ''}`, tip: tight(`${info.name}下次上课：${dateTitle(next.key)} ${periodWords(next)}${next.time ? `（${next.time}）` : ''}${next.room ? ` · ${next.room}` : ''}${next.note ? `（${next.note}）` : ''}。点开可以换成指定的某一周，或者看“日程”里的那一天`), color: classColor(info), key: next.key };
  }
  // ---------------- 第几周（2026-12-17 阶段 401） ----------------
  // 老师：“插入班级标题可以设置想要的周数，而不是只有下一周。”班级标题可以指定第几周（段落上的 w、wm），小牌写这个班那一周的上课时间；没指定的照旧写“下次上课”
  // 本学期各周（按课表的学期设置）：[{ w 第几周, mon 第一天, from, to, tag 本周／下周 }]
  function termWeeks() {
    const p = PL();
    const t = p && p.term ? p.term() : null;
    const start = t ? parseDay(t.start) : null;
    if (!start || !(Number(t.weeks) >= 1)) return [];
    const now = Math.floor(dayDiff(today(), start) / 7) + 1;
    return Array.from({ length: Math.min(40, Number(t.weeks)) }, (_, i) => {
      const d = addDays(start, i * 7);
      return { w: i + 1, mon: ymd(d), from: d, to: addDays(d, 6), tag: i + 1 === now ? '本周' : i + 1 === now + 1 ? '下周' : '' };
    });
  }
  const spanText = (from, to) => `${md(from)}—${md(to)}`;
  const spanShort = (from, to) => (from.getMonth() === to.getMonth() ? `${md(from)}—${to.getDate()}日` : spanText(from, to));
  // 一个班某一周（从 mon 起 7 天）的课：on 上的、off 不上的（放假、停课），调课、调休补课已经按课表调整和校历算好
  function classWeek(id, mon) {
    const p = PL();
    const out = { on: [], off: [] };
    const start = parseDay(mon);
    if (!p || !start) return out;
    for (let i = 0; i < 7; i += 1) {
      const key = ymd(addDays(start, i));
      const info = p.day(key);
      (info ? info.sessions : []).forEach((s) => { if (String(s.klass) === String(id) && !s.away) (s.off ? out.off : out.on).push({ key, s }); });
    }
    return out;
  }
  const sessionText = ({ key, s }) => {
    const d = parseDay(key);
    const more = [s.exam === 'midterm' ? '期中考试' : '', s.moved ? '调课' : s.makeup ? '调休补课' : ''].filter(Boolean).join('、');
    return tight(`${md(d)} 周${WEEK[d.getDay()]} ${s.final ? `期末考试 ${s.time || ''}`.trim() : periodWords(s)}${more ? `（${more}）` : ''}`);
  };
  const offText = ({ key, s }) => { const d = parseDay(key); return `${md(d)} 周${WEEK[d.getDay()]}${tight(String(s.off))}`; };
  // 下拉里的各周；id 给了班级，就把那一周没有课的标出来
  function weekOptions(cur, id) {
    const list = termWeeks();
    const known = list.some((x) => x.mon === cur);
    return `${cur && !known ? `<option value="${esc(cur)}" selected>原来选的那一周</option>` : ''}${list.map((x) => `<option value="${x.mon}"${x.mon === cur ? ' selected' : ''}>第${x.w}周（${spanShort(x.from, x.to)}）${[x.tag, id && !classWeek(id, x.mon).on.length ? '没有课' : ''].filter(Boolean).join('，')}</option>`).join('')}`;
  }
  // 给一条班级标题换一周（x 为空＝改回“下次上课”）：标题里写着的“第N周”跟着换；老师自己改过、找不到了的，换周时补在后面
  function setClassWeek(id, x) {
    if (ed.readonly) return;
    syncDom('type');
    const i = idx(id);
    const b = ed.blocks[i];
    if (!b || !b.k) return;
    const { w: oldWeek, wm: oldDay, ...nb } = b;
    let runs = runsOf(b.h);
    const text = plain(runs);
    const old = oldWeek && oldDay ? `第${oldWeek}周` : '';
    const want = x ? `第${x.w}周` : '';
    const at = old ? text.indexOf(old) : -1;
    if (at >= 0 && want) {
      const style = sliceRuns(runs, at, at + 1)[0] || {};
      runs = concatRuns(sliceRuns(runs, 0, at), [{ ...style, t: want }], sliceRuns(runs, at + old.length, Infinity));
    } else if (at >= 0) {
      const from = text.slice(Math.max(0, at - 3), at) === ' · ' ? at - 3 : at;
      const to = from === at && text.slice(at + old.length, at + old.length + 3) === ' · ' ? at + old.length + 3 : at + old.length;
      runs = deleteRuns(runs, from, to);
    } else if (want && !text.includes(want)) runs = concatRuns(runs, [{ t: `${text.trim() ? ' · ' : ''}${want}` }]);
    nb.h = htmlOf(runs);
    if (x) { nb.w = x.w; nb.wm = x.mon; }
    commit('format', replaceAt(ed.blocks, i, [nb]), getSel() || ed.sel, { focus: false });
  }
  // 一节课写成班级标题的那一行字（按课表生成备课、日期标题换周共用）
  const sessionHead = (s) => {
    const extra = [s.final ? '期末考试' : '', s.exam === 'midterm' ? '期中考试' : '', s.makeup ? '调休补课' : '', s.moved ? '调课' : ''].filter(Boolean).join('、');
    return [s.name, periodWords(s), s.room].filter(Boolean).join(' · ') + (extra ? `（${extra}）` : '');
  };
  // ---------------- 日期标题换一周（2026-12-17 阶段 406） ----------------
  // 老师：“笔记里面按课表生成备课后，点击截图这里还是可以改周次。”点日期小牌换一周：日期换成那一周的同一个星期几，标题里的日期、第几周跟着换；
  // 这一天下面各班的标题（指定了第几周的）一起换到那一周，那一周节次、教室不一样的也改过来。写好的内容一个字不动，一次撤销全退回去。
  const weekOfDay = (key) => { const d = parseDay(key); return (d && termWeeks().find((x) => d >= x.from && d <= x.to)) || null; };
  const dayInWeek = (key, x) => {
    const d = parseDay(key);
    for (let i = 0; d && i < 7; i += 1) { const y = addDays(x.from, i); if (y.getDay() === d.getDay()) return ymd(y); }
    return '';
  };
  // 一行字里把 old 换成 next，样式照旧；找不到返回 null
  function swapRuns(runs, old, next) {
    const at = old ? plain(runs).indexOf(old) : -1;
    if (at < 0) return null;
    const style = sliceRuns(runs, at, at + 1)[0] || {};
    return concatRuns(sliceRuns(runs, 0, at), [{ ...style, t: next }], sliceRuns(runs, at + old.length, Infinity));
  }
  // 换好以后的日期标题：整句找得到就整句换；老师改过的，日期、第几周各自找得到就换，都找不到就不动他写的字（小牌照样换）
  function dayTitleRuns(b, key) {
    const runs = runsOf(b.h);
    const whole = swapRuns(runs, dateTitle(b.date), dateTitle(key));
    if (whole) return whole;
    const a = weekOfDay(b.date);
    const z = weekOfDay(key);
    return [[md(parseDay(b.date)), md(parseDay(key))], [a ? `第${a.w}周` : '', z ? `第${z.w}周` : '']]
      .reduce((r, [from, to]) => (from && to && swapRuns(r, from, to)) || r, runs);
  }
  // 这几条日期标题换到 x 这一周，各变成哪天、下面各班那天上不上课
  function dayMoves(ids, x) {
    const p = PL();
    const sessions = (key, k) => { const info = p ? p.day(key) : null; return (info ? info.sessions : []).filter((s) => String(s.klass) === String(k) && !s.away); };
    return ids.map((id) => {
      const i = idx(id);
      const b = ed.blocks[i];
      const key = dayInWeek(b.date, x);
      const heads = [];
      for (let j = i + 1; j < ed.blocks.length; j += 1) {
        const h = ed.blocks[j];
        if (isHead(h.t) && (h.date || h.t === 'h1')) break;
        if (!isHead(h.t) || !h.k || !h.w) continue;
        const text = textOf(h);
        const olds = sessions(b.date, h.k).filter((s) => !s.off);
        const all = sessions(key, h.k);
        const news = all.filter((s) => !s.off);
        const n = olds.findIndex((s) => text.includes(sessionHead(s)));
        heads.push({ id: h.id, k: h.k, old: n >= 0 ? sessionHead(olds[n]) : '', next: n >= 0 && news[n] ? sessionHead(news[n]) : '', on: news.length > 0, off: all.filter((s) => s.off).map((s) => tight(String(s.off)))[0] || '' });
      }
      return { id, old: b.date, key, heads };
    });
  }
  function setDayWeek(ids, x) {
    if (ed.readonly) return 0;
    syncDom('type');
    const patch = new Map();
    const moves = dayMoves(ids.filter((id) => blockOf(id)), x).filter((m) => m.key && m.key !== m.old);
    moves.forEach((m) => {
      const b = blockOf(m.id);
      patch.set(m.id, { ...b, date: m.key, h: htmlOf(dayTitleRuns(b, m.key)) });
      m.heads.forEach((c) => {
        const h = blockOf(c.id);
        let runs = runsOf(h.h);
        if (c.old && c.next && c.old !== c.next) runs = swapRuns(runs, c.old, c.next) || runs;
        runs = swapRuns(runs, `第${h.w}周`, `第${x.w}周`) || runs;
        patch.set(c.id, { ...h, w: x.w, wm: x.mon, h: htmlOf(runs) });
      });
    });
    if (patch.size) commit('format', ed.blocks.map((b) => patch.get(b.id) || b), getSel() || ed.sel, { focus: false });
    return moves.length;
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
    comp: null, compData: '',      // 输入法拼写：开始时的样子（正文、光标）、现在拼着或已经上屏的字
    imeKey: '', imeKeyAt: 0, enterKey: null,
    joinNext: false,               // 下一次记历史时并进上一步（选中几段用输入法替换：删和写算一步）
    doneOpen: new Set(),           // prompt 清单：这次看的时候点开了哪几组的“已完成”（记这一组前面那一段的编号）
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
        if (rest === 0) {
          if (n.classList && n.classList.contains('mm-sub-sep') && n.previousSibling && n.previousSibling.nodeType === 1) {
            const head = n.previousSibling;
            return { node: head, offset: head.childNodes.length };
          }
          return { node: n.parentNode, offset: at };
        }
        rest -= 1;
        if (rest === 0) {
          if (n.classList && n.classList.contains('mm-sub-sep') && n.nextSibling && n.nextSibling.nodeType === 1) {
            const sub = n.nextSibling;
            if (sub.firstChild && sub.firstChild.nodeType === 3) return { node: sub.firstChild, offset: 0 };
            return { node: sub, offset: 0 };
          }
          return { node: n.parentNode, offset: at + 1 };
        }
      }
    }
    const last = el.lastChild;
    if (last && last.nodeType === 1 && last.classList && last.classList.contains('mm-todo-sub')) {
      const subLast = last.lastChild;
      return { node: last, offset: last.childNodes.length - (subLast && subLast.nodeName === 'BR' ? 1 : 0) };
    }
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
  // 一组末尾的已完成现在收着没有：prompt 清单里一直收着，点开只管这次看（不改数据）；别的笔记照旧记在各项的 f 上
  const doneKey = (blocks, s) => (s > 0 ? blocks[s - 1].id : '*');
  const tailFolded = (blocks, s, t, e) => (ed.memo && ed.memo.kind === 'prompt' ? !ed.doneOpen.has(doneKey(blocks, s)) : blocks.slice(t, e + 1).every((x) => x.f));
  function computeHidden() {
    ed.hidden = new Set(ed.filtered);
    const b = ed.blocks;
    const q = ed.search ? fold(ed.search.q.trim()) : '';
    for (let i = 0; i < b.length; i += 1) {
      if (b[i].t !== 'todo' || (i > 0 && b[i - 1].t === 'todo')) continue;
      const [s, e] = groupRange(b, i);
      const t = doneTail(b, s, e);
      if (t <= e && tailFolded(b, s, t, e)) for (let k = t; k <= e; k += 1) if (!(q && fold(textOf(b[k])).includes(q))) ed.hidden.add(b[k].id);   // 正在本篇里找：收起的已完成里命中的也露出来
      i = e;
    }
  }
  // 占位字：有类型的笔记第一行空着写“标题”，下面只有一段空的写“正文”（prompt 清单写“写一条 prompt”）
  function paintBlank() {
    if (!ed.root) return;
    const b = ed.blocks;
    const kind = ed.memo ? ed.memo.kind : '';
    if (ed.root.dataset.kind !== kind) ed.root.dataset.kind = kind;
    ed.root.classList.toggle('is-blank', !kind && b.length === 1 && !textOf(b[0]));
    ed.root.classList.toggle('no-title', Boolean(kind) && b.length > 0 && b[0].t === 'h1' && !textOf(b[0]));
    ed.root.classList.toggle('no-body', Boolean(kind) && b.length === 2 && (b[1].t === 'p' || b[1].t === 'todo') && !textOf(b[1]));
  }
  function blockHtml(b, o) {
    const cls = ['mm-b', `mm-${b.t}`];
    if (b.c) cls.push('is-done');
    if (b.t === 'todo' && b.pin) cls.push('is-pinned');
    if (b.t === 'todo' && textOf(b).includes('\n')) cls.push('has-sub');
    if (ed.hidden.has(b.id)) cls.push('is-hidden');
    if (b.date) cls.push('has-date');
    if (b.k) cls.push('has-class');
    if (ed.long.has(b.id) && !ed.expanded.has(b.id)) cls.push('is-clamp');
    const pr = b.t === 'todo' ? cleanPrio(b.pr) : '';
    const data = ` data-id="${b.id}" data-type="${b.t}"${o.n ? ` data-n="${o.n}"` : ''}${pr ? ` data-pr="${pr}"` : ''}`;
    if (b.t === 'hr') return `<div class="${cls.join(' ')}"${data} contenteditable="false"><hr></div>`;
    return `<div class="${cls.join(' ')}"${data}>${innerOf(b)}</div>`;
  }
  // 一组里没有未完成的了（都用完、收起来了）：上面出一行“＋ 写一条”，画出来的，不是内容里的一段；id＝这一组第一条（空着＝一条带标记的都没有）
  const addLine = (id) => `<div class="mm-addline" contenteditable="false" data-add="${id}" role="button" tabindex="-1">${I.plus}<span>写一条</span></div>`;
  function innerOf(b) {
    const runs = runsOf(b.h);
    if (b.t === 'todo') {
      const text = plain(runs);
      const nl = text.indexOf('\n');
      if (nl >= 0) {
        const headRuns = sliceRuns(runs, 0, nl);
        const subRuns = sliceRuns(runs, nl + 1, Infinity);
        const subLast = subRuns.length ? subRuns[subRuns.length - 1].t : '';
        const subHtml = !subLast || subLast.endsWith('\n') ? `${htmlOf(subRuns)}<br>` : htmlOf(subRuns);
        return `<span class="mm-todo-head">${htmlOf(headRuns)}</span><br class="mm-sub-sep"><span class="mm-todo-sub${!subRuns.length ? ' is-empty' : ''}">${subHtml}</span>`;
      }
    }
    const last = runs.length ? runs[runs.length - 1].t : '';
    return !last || last.endsWith('\n') ? `${htmlOf(runs)}<br>` : htmlOf(runs);   // 空的、最后是换行的：末尾多画一个 <br> 占位
  }
  function renderDoc() {
    if (!ed.root) return;
    ed.renders = (ed.renders || 0) + 1;
    reindex();
    computeHidden();
    const b = ed.blocks;
    const parts = [];
    const kind = ed.memo ? ed.memo.kind : '';
    const adds = sinks(kind) && !ed.readonly && !ed.search;
    let n = 0;
    for (let i = 0; i < b.length; i += 1) {
      const x = b[i];
      if (x.t === 'todo' && !(i > 0 && b[i - 1].t === 'todo')) {
        const [s, e] = groupRange(b, i);
        const t = doneTail(b, s, e);
        if (t <= e) {
          const tail = b.slice(t, e + 1);
          const folded = tailFolded(b, s, t, e);
          const shown = tail.filter((y) => !ed.filtered.has(y.id));
          if (shown.length || (folded && !ed.search)) {
            const doneActs = !ed.readonly && !ed.search
              ? `<div class="mm-doneacts">`
                + `<button type="button" class="mm-doneact" data-done-after="line" data-bar-id="${b[t].id}" tabindex="-1" title="在已完成事项下方新起一行">＋ 下方换行</button>`
                + `<button type="button" class="mm-doneact" data-done-after="hr" data-bar-id="${b[t].id}" tabindex="-1" title="在已完成事项下方插入分隔线并开启新内容">― 插入分隔线</button>`
                + `</div>`
              : '';
            const bar = `<div class="mm-donerow" contenteditable="false" data-donerow="${b[t].id}">`
              + `<div class="mm-donebar${folded ? ' is-folded' : ''}" data-bar="${b[t].id}" role="button" tabindex="-1" aria-expanded="${!folded}">`
              + `<span>已完成${tail.length}项</span><i>${folded ? '展开' : '收起'}</i></div>`
              + `${doneActs}</div>`;
            for (let k = i; k <= e; k += 1) {
              if (k === t) parts.push(adds && t === s && (folded || kind === 'prompt') ? addLine(b[s].id) : '', bar);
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
    if (adds && kind === 'prompt' && !b.some((x) => x.t === 'todo')) parts.push(addLine(''));
    ed.rendering = true;
    ed.root.innerHTML = parts.join('');
    if (ed.mo) ed.mo.takeRecords();
    ed.rendering = false;
    ed.dirtyIds.clear();
    ed.structDirty = false;
    paintBlank();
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
    if (b.t === 'todo') el.classList.toggle('has-sub', textOf(b).includes('\n'));
    el.innerHTML = innerOf(b);
    if (ed.mo) ed.mo.takeRecords();
    ed.rendering = false;
  }
  function measureLong() {
    ed.long = new Set();
    if (!ed.root) return;
    const els = $$('.mm-todo', ed.root).filter((el) => !el.classList.contains('is-hidden'));
    if (!els.length) return;
    const lh = parseFloat(getComputedStyle(els[0]).lineHeight) || 26;
    // 先全部量（收起的也量得到全高：带子笔记的核对清单量 .mm-todo-sub，超过 2 行自动收起子笔记并完整保留标题），再一起改
    const metrics = els.map((el) => {
      const sub = el.classList.contains('has-sub') ? el.querySelector('.mm-todo-sub') : null;
      if (sub) {
        const subLh = parseFloat(getComputedStyle(sub).lineHeight) || 22.4;
        return { sub: true, long: sub.scrollHeight > subLh * 2 + 14 };
      }
      return { sub: false, long: el.scrollHeight > lh * LONG_LINES + 12 };
    });
    els.forEach((el, i) => { if (metrics[i].long) ed.long.add(el.dataset.id); });
    const curSel = ed.pendingSel || (document.activeElement === ed.root ? (getSel() || ed.sel) : null);
    const activeIds = curSel ? new Set([curSel.focus && curSel.focus.id, curSel.anchor && curSel.anchor.id].filter(Boolean)) : null;
    if (activeIds) {
      activeIds.forEach((aid) => {
        if (ed.long.has(aid) && !ed.expanded.has(aid)) {
          ed.expanded.add(aid);
          ed.autoOpen = aid;
        }
      });
    }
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
  let ruler = null;
  function headWidth(b, font) {
    if (!ruler) ruler = document.createElement('canvas').getContext('2d');
    if (!ruler) return 0;
    ruler.font = font;
    return Math.max(...textOf(b).split('\n').map((line) => ruler.measureText(line).width));
  }
  function layout() {
    if (!ed.ov || !ed.root || !ed.root.isConnected || ed.view.hidden) return;
    const used = new Set();
    const els = $$('.mm-b', ed.root).filter((el) => !el.classList.contains('is-hidden'));
    const items = els.map((el) => ({ el, b: blockOf(el.dataset.id) })).filter((x) => x.b);
    // 第一遍：标题上的小牌——先填好字（只写），再一起量宽（只读），再一起改标题右边的留白（只写）
    const chips = [];
    items.forEach(({ el, b }) => {
      if (!isHead(b.t) || (!b.date && !b.k)) { if (el.style.paddingRight) el.style.paddingRight = ''; if (el.style.paddingBottom) el.style.paddingBottom = ''; return; }
      const chip = control(`${b.id}:chip`, () => mkBtn('mm-chip', ''), used);
      let html;
      if (b.date) {
        const c = dateChip(b.date);
        chip.className = `mm-chip is-date${c.off ? ' is-off' : ''}`;
        chip.dataset.chipDate = b.date;
        chip.dataset.chipBlock = b.id;
        delete chip.dataset.chipClass;
        chip.style.removeProperty('--c');
        chip.style.removeProperty('--s');
        html = `${I.calendar}<span>${esc(c.text)}</span>`;
        chip.title = c.tip;
      } else {
        const c = classChip(b.k, b);
        chip.className = `mm-chip is-class${c.week ? ' is-week' : ''}${c.none ? ' is-none' : ''}`;
        chip.dataset.chipClass = b.k;
        chip.dataset.chipBlock = b.id;
        chip.dataset.chipDay = c.key || '';
        delete chip.dataset.chipDate;
        chip.style.setProperty('--c', c.color[0]);
        chip.style.setProperty('--s', c.color[1]);
        html = `${I.clock}<span>${c.parts && c.parts.length > 1 ? c.parts.map((x, n) => `<span class="mm-nb">${esc(x)}${n < c.parts.length - 1 ? '、' : ''}</span>`).join('') : esc(c.text)}</span>`;
        chip.title = c.tip;
      }
      if (chip.innerHTML !== html) chip.innerHTML = html;
      chips.push({ el, b, chip });
    });
    const widths = chips.map((x) => x.chip.offsetWidth);
    const narrow = ed.paper.clientWidth < 520;
    const room = ed.root.clientWidth;
    // 标题和小牌一行放得下的并排，放不下的小牌放到标题下面
    const fonts = chips.map((x) => { const cs = getComputedStyle(x.el); return `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; });
    chips.forEach((x, i) => { x.below = headWidth(x.b, fonts[i]) + widths[i] + 22 > room; x.chip.classList.toggle('is-below', x.below); });
    const tall = chips.map((x) => (x.below ? x.chip.offsetHeight : 0));
    chips.forEach((x, i) => {
      const want = x.below ? '' : `${Math.ceil(widths[i]) + 16}px`;
      const low = x.below ? `${tall[i] + 8}px` : '';
      if (x.el.style.paddingRight !== want) x.el.style.paddingRight = want;
      if (x.el.style.paddingBottom !== low) x.el.style.paddingBottom = low;
    });
    // 第二遍：先把每段的位置一起量出来（只读），再一起写
    const geo = items.map(({ el, b }) => {
      let lh = ed.lineH.get(b.t);
      if (!lh) { const cs = getComputedStyle(el); lh = { lh: parseFloat(cs.lineHeight) || 26, pt: parseFloat(cs.paddingTop) || 0 }; ed.lineH.set(b.t, lh); }
      return { el, b, top: el.offsetTop, h: el.offsetHeight, left: el.offsetLeft, width: el.offsetWidth, lh: lh.lh, pt: lh.pt, clamped: el.classList.contains('is-clamp') };
    });
    const chipH = chips.map((x) => x.chip.offsetHeight);
    geo.forEach(({ b, top, h, left, width, lh, pt, clamped }) => {
      const right = left + width;
      if (b.t !== 'todo') return;
      const pr = cleanPrio(b.pr);
      const pInfo = pr ? TODO_PRIOS[pr] : null;
      const pinned = Boolean(b.pin);
      const ck = control(`${b.id}:ck`, () => mkBtn('mm-ck', I.copied), used);
      ck.dataset.ck = b.id;
      if (pr) ck.dataset.pr = pr; else delete ck.dataset.pr;
      ck.style.top = `${top + pt + (lh - 22) / 2}px`;
      ck.style.left = `${left + 7}px`;
      ck.setAttribute('aria-pressed', String(Boolean(b.c)));
      ck.setAttribute('aria-label', b.c ? '标为未完成' : '标为已完成');
      ck.title = b.c ? `已完成${b.d ? `（${md(new Date(b.d))} ${hm(b.d)}）` : ''}，点一下改回未完成` : `${pInfo ? `【${pInfo.label}】` : ''}${pinned ? '【已置顶】' : ''}标为已完成（右键可设颜色与置顶）`;
      const cp = control(`${b.id}:cp`, () => mkBtn('mm-cp', I.copy, '复制这一项'), used);
      cp.dataset.cp = b.id;
      cp.title = '复制这一项的文字';
      cp.style.top = `${top + pt + (lh - 24) / 2}px`;
      cp.style.left = `${right - 28}px`;
      if (!ed.readonly || pinned) {
        const pinBtn = control(`${b.id}:pin`, () => mkBtn('mm-pinbtn', ''), used);
        pinBtn.dataset.todoPin = b.id;
        pinBtn.setAttribute('aria-pressed', String(pinned));
        const pinHtml = pinned ? I.pinFill : I.pin;
        if (pinBtn.innerHTML !== pinHtml) pinBtn.innerHTML = pinHtml;
        const pinTip = pinned ? '已置顶核对清单（点击取消置顶）' : '置顶这条核对清单';
        pinBtn.title = pinTip;
        pinBtn.setAttribute('aria-label', pinTip);
        pinBtn.style.top = `${top + pt + (lh - 24) / 2}px`;
        pinBtn.style.left = `${right - 54}px`;
      }
      if (!ed.readonly || pInfo) {
        const prioBtn = control(`${b.id}:prio`, () => mkBtn('mm-priobtn', ''), used);
        prioBtn.dataset.todoPrio = b.id;
        if (pr) prioBtn.dataset.pr = pr; else delete prioBtn.dataset.pr;
        const prHtml = pInfo ? `<i class="mm-pdot"></i><span>${esc(pInfo.label)}</span>` : I.flag;
        if (prioBtn.innerHTML !== prHtml) prioBtn.innerHTML = prHtml;
        const prTip = pInfo ? `重要性：${pInfo.label}（点击切换颜色或置顶）` : '设置重要性颜色与置顶';
        prioBtn.title = prTip;
        prioBtn.setAttribute('aria-label', prTip);
        prioBtn.style.top = `${top + pt + (lh - 24) / 2}px`;
        const pW = pInfo && !narrow ? 46 : 24;
        prioBtn.style.left = `${right - ((!ed.readonly || pinned) ? 56 : 30) - pW}px`;
      }
      if (!b.c && !ed.search && !ed.readonly) {
        const gr = control(`${b.id}:gr`, () => mkBtn('mm-grip', I.grip, '拖动调整顺序'), used);
        gr.dataset.grip = b.id;
        gr.title = '按住拖动，调整顺序（也可以按 ⌥⇧↑／↓）';
        gr.style.top = `${top + pt + (lh - 24) / 2}px`;
        gr.style.left = `${left - (narrow ? 20 : 25)}px`;
      }
      if (ed.long.has(b.id)) {
        const mo = control(`${b.id}:more`, () => mkBtn('mm-more', ''), used);
        mo.dataset.more = b.id;
        const hasSub = b.t === 'todo' && textOf(b).includes('\n');
        const label = hasSub ? (clamped ? '展开子笔记' : '收起子笔记') : (clamped ? '展开全部' : '收起');
        if (mo.textContent !== label) mo.textContent = label;
        mo.style.top = `${top + h - 24}px`;
        mo.style.left = `${right - (hasSub ? 104 : 96)}px`;
      }
    });
    const geoOf = new Map(geo.map((g) => [g.el, g]));
    chips.forEach((x, i) => {
      const g = geoOf.get(x.el);
      if (!g) return;
      x.chip.style.top = x.below ? `${g.top + g.h - chipH[i] - 4}px` : `${g.top + g.pt + (g.lh - chipH[i]) / 2}px`;
      x.chip.style.left = x.below ? `${g.left}px` : `${g.left + g.width - widths[i] - 4}px`;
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
    let fromDone = '';
    const st = sticky();
    Array.from(ed.root.childNodes).forEach((node) => {
      if (node.nodeType === 1 && (node.classList.contains('mm-donerow') || node.classList.contains('mm-donebar') || node.classList.contains('mm-addline'))) return;
      if (isBlockEl(node)) {
        let id = node.dataset.id;
        const old = blockOf(id);
        const twin = seen.has(id);   // 浏览器自己把一段拆成了两段：后一段照这里的回车规矩定种类，不带日期、班级、已完成；新编号写回页面上，光标才认得准
        if (twin || !old) { id = bid(); node.dataset.id = id; messy = true; }
        seen.add(id);
        if (twin && old && old.t !== 'hr') {
          let runs = domRuns(node);
          if (carry) { runs = concatRuns(carry, runs); carry = null; }
          out.push({ id, t: nextType(old.t, !plain(runs).trim(), st), h: htmlOf(runs) });
          if (old.c) fromDone = id;
          return;
        }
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
    if (fromDone) { const i = out.findIndex((x) => x.id === fromDone); const g = groupRange(out, i); if (g) return { next: sortGroup(out, g[0], g[1]), messy }; }   // 从已完成的一条里拆出来的：放到未完成的最后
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
    const kept = fitKind(next, ed.memo.kind);
    const fit = tidyGroups(kept, 0, kept.length - 1, !sinks(ed.memo.kind));
    if (fit !== next) { next = fit; messy = true; }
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
      paintBlank();
      next.forEach((b, i) => {
        if (b !== before[i] && b.t === 'todo') {
          const el = blockEl(b.id);
          const sub = el && el.querySelector('.mm-todo-sub');
          if (sub) {
            const txt = textOf(b);
            const nl = txt.indexOf('\n');
            sub.classList.toggle('is-empty', nl < 0 || nl === txt.length - 1);
          }
        }
      });
      measureLong();
      layoutSoon();
    }
    if (kind === 'type' && sel && sel.collapsed) autoFormat(sel.focus);
    return true;
  }
  // 段首打 “- ”“1. ”“[] ”“# ” 等自动变成列表、清单、标题（单独一步，撤销一下就回到原样）
  const AUTO = [[/^[-*•·]\s$/, 'ul'], [/^\d{1,3}[.、．]\s$/, 'ol'], [/^(\[\s?\]|【\s?】)\s$/, 'todo'], [/^#\s$/, 'h1'], [/^##\s$/, 'h2'], [/^###\s$/, 'h3']];
  function autoFormat(p) {
    if (ed.memo && ed.memo.kind === 'note') return;   // 普通笔记：什么都不自动变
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
    const merge = h.undo.length > 0 && (ed.joinNext || (kind === 'type' && h.kind === 'type' && h.block === blockId && now - h.at < 1500 && now - h.start < 5000));
    ed.joinNext = false;
    if (!merge) {
      h.undo.push({ blocks: prevBlocks, sel: prevSel || null, mk: ed.memo ? ed.memo.kind : '', mt: ed.memo ? cleanTags(ed.memo.tags) : [] });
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
    endIme();
    syncDom('type');
    const h = hist();
    const e = h.undo.pop();
    if (!e) { toast('没有可以撤销的了'); return; }
    h.redo.push({ blocks: ed.blocks, sel: getSel() || ed.sel, mk: ed.memo.kind, mt: cleanTags(ed.memo.tags) });
    h.kind = '';
    ed.blocks = e.blocks;
    ed.memo.kind = e.mk || '';
    if (e.mt) ed.memo.tags = cleanTags(e.mt);
    renderDoc();
    paintTagBar();
    if (e.sel) setSel(e.sel);
    afterChange();
    paintUndo();
  }
  function redo() {
    if (!ed.memo || ed.readonly) return;
    endIme();
    syncDom('type');
    const h = hist();
    const e = h.redo.pop();
    if (!e) { toast('没有可以恢复的了'); return; }
    h.undo.push({ blocks: ed.blocks, sel: getSel() || ed.sel, mk: ed.memo.kind, mt: cleanTags(ed.memo.tags) });
    h.kind = '';
    ed.blocks = e.blocks;
    ed.memo.kind = e.mk || '';
    if (e.mt) ed.memo.tags = cleanTags(e.mt);
    renderDoc();
    paintTagBar();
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
    if (!ed.memo || shut(ed.memo)) return;   // 锁着的：正文不在手里，绝不拿空的去换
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
    if (!ed.memo || shut(ed.memo)) return;
    const prev = ed.blocks;
    record(kind, (sel && sel.focus && sel.focus.id) || '', prev, opts.prevSel || ed.selBefore || ed.sel);
    if (opts.mk !== undefined) ed.memo.kind = opts.mk;   // 换笔记的类型：和正文的改动是同一步，一起撤销
    if (opts.mt !== undefined) { ed.memo.tags = cleanTags(opts.mt); paintTagBar(); }
    const fit = fitKind(next, ed.memo.kind);
    ed.blocks = tidyGroups(fit, 0, fit.length - 1, !sinks(ed.memo.kind));
    if (ed.autoOpen && (!sel || (sel.focus.id !== ed.autoOpen && sel.anchor.id !== ed.autoOpen))) {
      ed.expanded.delete(ed.autoOpen);
      ed.autoOpen = '';
    }
    ed.pendingSel = sel || null;
    renderDoc();
    ed.pendingSel = null;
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
  const CLIP_MIME = 'application/x-classlive-memo';
  const CLIP_KEY = 'classlive-memo:clip';
  const CLIP_TYPES = new Set(['h1', 'h2', 'h3', 'p', 'todo', 'ul', 'ol', 'hr']);
  let memoClip = null;
  const normClipText = (raw) => String(raw || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  const cloneRuns = (list) => (Array.isArray(list) ? list : []).map((r) => ({ ...r }));
  function selectedSlice(sel) {
    const [a, b] = ordered(sel);
    const i = idx(a.id);
    const j = idx(b.id);
    if (i < 0 || j < 0) return { text: '', items: [] };
    const items = [];
    for (let k = i; k <= j; k += 1) {
      const x = ed.blocks[k];
      if (x.t === 'hr') { items.push({ t: 'hr', runs: [], text: '———', whole: true }); continue; }
      const all = runsOf(x.h);
      const total = runsLen(all);
      const from = k === i ? a.off : 0;
      const to = k === j ? b.off : total;
      const runs = sliceRuns(all, from, to);
      const whole = j > i || (from === 0 && to >= total);
      items.push({ t: x.t, runs, text: plain(runs), whole, ...(x.t === 'todo' && whole && x.pr ? { pr: cleanPrio(x.pr) } : {}), ...(x.t === 'todo' && whole && x.pin ? { pin: 1 } : {}) });
    }
    return { text: items.map((it) => it.text).join('\n'), items };
  }
  function saveClip(slice, event) {
    const norm = normClipText(slice.text);
    const items = (slice.items || []).map((it) => ({ t: it.t, runs: cloneRuns(it.runs), text: String(it.text || ''), whole: Boolean(it.whole), ...(it.pr ? { pr: cleanPrio(it.pr) } : {}), ...(it.pin ? { pin: 1 } : {}) }));
    memoClip = { text: norm, items, at: Date.now(), memoId: ed.memo ? ed.memo.id : '' };
    if (event && event.clipboardData) {
      event.clipboardData.setData('text/plain', slice.text);
      try { event.clipboardData.setData(CLIP_MIME, JSON.stringify({ text: norm, items })); } catch (error) { /* 忽略 */ }
    }
    // 上锁笔记绝不把明文写进 localStorage，只留内存（且 relock 时清掉）
    if (!(ed.memo && ed.memo.lock)) {
      try { localStorage.setItem(CLIP_KEY, JSON.stringify({ text: norm, items, at: memoClip.at })); } catch (error) { /* 忽略 */ }
    }
  }
  function readClip(rawNorm, data) {
    const parse = (raw) => {
      if (!raw) return null;
      try {
        const obj = JSON.parse(raw);
        if (obj && Array.isArray(obj.items) && obj.items.length && normClipText(obj.text) === rawNorm) return obj.items;
      } catch (error) { /* 忽略 */ }
      return null;
    };
    const fromEvent = data ? parse(data.getData(CLIP_MIME)) : null;
    if (fromEvent) return fromEvent;
    if (memoClip && memoClip.text === rawNorm && memoClip.items.length) return memoClip.items;
    try {
      const stored = JSON.parse(localStorage.getItem(CLIP_KEY) || 'null');
      if (stored && Date.now() - Number(stored.at || 0) < 600000 && Array.isArray(stored.items) && stored.items.length && normClipText(stored.text) === rawNorm) return stored.items;
    } catch (error) { /* 忽略 */ }
    return null;
  }
  function selectedText(sel) { return selectedSlice(sel).text; }
  // ---- 回车（2026-12-17 老师：“笔记本为什么有时候不能用回车键插入标记内容？”） ----
  // “prompt 清单”“上课内容”，和没有类型的旧笔记里清单占大多数的：回车总是出下一条带标记的（空的一条上、标题末尾也是），在空的一条开头按退格才去掉标记；
  // 别的旧笔记、普通笔记：清单项末尾回车照出下一条，空的一条上回车退出清单（同苹果备忘录）
  function sticky() {
    const kind = ed.memo ? ed.memo.kind : '';
    if (kind) return kind !== 'note';
    const n = { todo: 0, other: 0, todo0: 0, other0: 0 };   // 带 0 的是空着的
    ed.blocks.forEach((b) => {
      if (b.t === 'hr' || isHead(b.t)) return;
      n[`${b.t === 'todo' ? 'todo' : 'other'}${textOf(b).trim() ? '' : '0'}`] += 1;
    });
    return n.todo + n.other ? n.todo > n.other : n.todo0 > n.other0;   // 除了标题还一个字没写（刚按课表生成好的）：看空着的是标记多还是正文多
  }
  // 在一段里回车，新出来的是什么：清单、项目符号、编号接着是同一种；正文从中间拆开还是正文
  const nextType = (t, atEnd, st) => (isList(t) ? t : st && (atEnd || isHead(t)) ? 'todo' : 'p');
  // 核对清单末尾紧跟该组“已完成 N 项”时，若要插入或转成非清单段落（如分隔线、正文、标题），应排到已完成事项之后，避免把已完成事项拆到分隔线下方
  function todoGroupDoneTail(blocks, i) {
    if (i < 0 || !blocks[i] || blocks[i].t !== 'todo') return null;
    const g = groupRange(blocks, i);
    if (!g) return null;
    const [s, e] = g;
    const t = doneTail(blocks, s, e);
    return t <= e && i >= t - 1 ? { s, t, e } : null;
  }
  function splitAtSel() {
    let sel = getSel();
    if (!sel) return;
    const kind = ed.memo.kind;
    const st = sticky();
    const fresh = st ? 'todo' : 'p';
    let blocks = ed.blocks;
    let cut = false;
    if (!sel.collapsed) {
      const r = deleteSelection(blocks, sel);
      if (!r) { hint('选中的范围里有收起的内容，先展开再改。'); return; }
      blocks = r.blocks;
      sel = r.sel;
      cut = true;
    }
    const i = idx(sel.focus.id, blocks);
    const b = blocks[i];
    if (!b) return;
    if (b.t === 'hr') { const nb = newBlock(fresh); commit('split', blocks.slice(0, i + 1).concat([nb], blocks.slice(i + 1)), caretAt(point(nb.id, 0))); return; }
    const runs = runsOf(b.h);
    const len = runsLen(runs);
    const off = Math.min(sel.focus.off, len);
    const goTo = (x) => { const c = caretAt(point(x.id, 0)); if (cut) commit('split', blocks, c); else setSel(c); };
    if (isList(b.t) && len === 0 && !(st && b.t === 'todo')) {
      const tail = b.t === 'todo' ? todoGroupDoneTail(blocks, i) : null;
      const converted = { id: b.id, t: fresh, h: b.h };
      const next = tail && i === tail.t - 1
        ? blocks.slice(0, i).concat(blocks.slice(i + 1, tail.e + 1), [converted], blocks.slice(tail.e + 1))
        : replaceAt(blocks, i, [converted]);
      commit('split', next, caretAt(point(b.id, 0)));
      return;
    }
    if ((b.t === 'p' || b.t === 'todo') && kind !== 'note' && plain(runs).trim() === '---') {
      const nb = newBlock(fresh);
      const hr = { id: b.id, t: 'hr', h: '' };
      const tail = b.t === 'todo' ? todoGroupDoneTail(blocks, i) : null;
      const next = tail && i < tail.t
        ? blocks.slice(0, i).concat(blocks.slice(i + 1, tail.e + 1), [hr, nb], blocks.slice(tail.e + 1))
        : replaceAt(blocks, i, [hr, nb]);
      commit('split', next, caretAt(point(nb.id, 0)));
      return;
    }
    // 核对清单（阶段 445）：第一次回车进入本条核对清单的子笔记（核对清单首行成为标题），在空的子笔记行再按一次回车才退出子笔记并新建下一条核对清单
    if (b.t === 'todo') {
      const text = plain(runs);
      const nl = text.indexOf('\n');
      const emitNextTodo = (keptRuns, rightRuns) => {
        if (b.c) {
          const [s, e] = groupRange(blocks, i);
          let at = s;
          for (let k = s; k <= e; k += 1) if (!blocks[k].c) at = k + 1;
          const hasRight = rightRuns.length > 0;
          const last = at > s ? blocks[at - 1] : null;
          const baseBlocks = replaceAt(blocks, i, [{ ...b, h: htmlOf(keptRuns) }]);
          if (!hasRight && last && !textOf(last)) { commit('split', baseBlocks, caretAt(point(last.id, 0))); return; }
          const nb = newBlock('todo', htmlOf(rightRuns));
          const next = baseBlocks.slice();
          next.splice(at, 0, nb);
          flip(() => commit('split', next, caretAt(point(nb.id, 0))));
          return;
        }
        const nb = newBlock('todo', htmlOf(rightRuns));
        commit('split', replaceAt(blocks, i, [{ ...b, h: htmlOf(keptRuns) }, nb]), caretAt(point(nb.id, 0)));
      };
      if (len === 0) {
        emitNextTodo([], []);
        return;
      }
      if (off === 0) {
        if (b.c) { emitNextTodo(runs, []); return; }
        const nb = newBlock('todo');
        commit('split', blocks.slice(0, i).concat([nb], blocks.slice(i)), caretAt(point(nb.id, 0)));
        return;
      }
      if (nl < 0) {
        // 尚无子笔记：第一次按回车 → 开启子笔记区域（首行升级为核对清单标题）
        const nextRuns = insertRuns(runs, off, [{ t: '\n' }]);
        commit('split', replaceAt(blocks, i, [{ ...b, h: htmlOf(nextRuns) }]), caretAt(point(b.id, off + 1)));
        return;
      }
      if (off < nl) {
        const nextRuns = insertRuns(runs, off, [{ t: '\n' }]);
        commit('split', replaceAt(blocks, i, [{ ...b, h: htmlOf(nextRuns) }]), caretAt(point(b.id, off + 1)));
        return;
      }
      if (off === nl) {
        if (len === nl + 1) { emitNextTodo(sliceRuns(runs, 0, nl), []); return; }
        const c = caretAt(point(b.id, nl + 1));
        if (cut) commit('split', blocks, c); else setSel(c);
        return;
      }
      const lineStart = text.lastIndexOf('\n', off - 1) + 1;
      const nextNl = text.indexOf('\n', off);
      const lineEnd = nextNl < 0 ? len : nextNl;
      if (lineStart === lineEnd) {
        // 当前子笔记行为空（连续第二次按回车）：收掉末尾空行，换到下一条新的核对清单
        const kept = sliceRuns(runs, 0, lineStart - 1);
        const rest = lineEnd < len ? sliceRuns(runs, lineEnd + 1, len) : [];
        emitNextTodo(kept, rest);
        return;
      }
      const nextRuns = insertRuns(runs, off, [{ t: '\n' }]);
      commit('split', replaceAt(blocks, i, [{ ...b, h: htmlOf(nextRuns) }]), caretAt(point(b.id, off + 1)));
      return;
    }
    const isTitle = i === 0 && (kind === 'prompt' || kind === 'note');
    if (isHead(b.t) && off === 0 && len > 0 && !isTitle) {
      const nb = newBlock(fresh);
      commit('split', blocks.slice(0, i).concat([nb], blocks.slice(i)), caretAt(point(b.id, 0)));
      return;
    }
    if (isHead(b.t) && off === len && (st || isTitle)) {
      const nx = blocks[i + 1];   // 标题下面已经有一条空的（刚插好的班级标题、刚新建的笔记）：光标直接过去，不多出一段
      if (nx && nx.t === fresh && !nx.c && !textOf(nx) && !ed.hidden.has(nx.id)) { goTo(nx); return; }
    }
    const left = sliceRuns(runs, 0, off);
    const right = sliceRuns(runs, off, len);
    const nb = newBlock(nextType(b.t, off === len, st), htmlOf(right));
    commit('split', replaceAt(blocks, i, [{ ...b, h: htmlOf(left) }, nb]), caretAt(point(nb.id, 0)));
  }
  function backspaceAtStart(sel) {
    const blocks = ed.blocks;
    const i = idx(sel.focus.id);
    const b = blocks[i];
    if (!b) return;
    const kind = ed.memo.kind;
    if (i === 0 && (kind === 'prompt' || kind === 'note')) return;   // 第一行就是标题，不变成别的
    if (kind === 'prompt' && b.t === 'todo') {
      // prompt 清单里每一段都带标记：空的一条直接删掉，有字的接到上一条后面（已完成的和未完成的不并在一起）
      let k = i - 1;
      while (k >= 0 && ed.hidden.has(blocks[k].id)) k -= 1;
      const prev = blocks[k];
      if (!prev) return;
      if (prev.t === 'hr') { commit('delete', blocks.filter((x, n) => n !== k), caretAt(point(b.id, 0))); return; }
      const text = textOf(b);
      if (text && Boolean(prev.c) !== Boolean(b.c)) return;
      const off = runsLen(runsOf(prev.h));
      const next = blocks.slice();
      if (text) next[k] = { ...prev, h: htmlOf(concatRuns(runsOf(prev.h), runsOf(b.h))) };
      next.splice(i, 1);
      commit(text ? 'merge' : 'delete', next, caretAt(point(prev.id, off)));
      return;
    }
    if (b.t !== 'p' && b.t !== 'hr') {
      const tail = b.t === 'todo' && !textOf(b) ? todoGroupDoneTail(blocks, i) : null;
      const converted = toPara(b);
      const next = tail && i === tail.t - 1
        ? blocks.slice(0, i).concat(blocks.slice(i + 1, tail.e + 1), [converted], blocks.slice(tail.e + 1))
        : replaceAt(blocks, i, [converted]);
      commit('format', next, caretAt(point(b.id, 0)));
      return;
    }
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
  function plainRunsWithLinks(str) {
    const s = String(str || '');
    if (!s) return [];
    const out = [];
    const re = /https?:\/\/[^\s<>"'）)】\]}]+/gi;
    let last = 0;
    let m;
    while ((m = re.exec(s))) {
      let url = m[0];
      const trail = /[.,;:!?，。；：！？、]+$/.exec(url);
      if (trail) url = url.slice(0, -trail[0].length);
      const ok = safeHref(url);
      if (!ok) continue;
      if (m.index > last) out.push({ t: s.slice(last, m.index) });
      out.push({ t: url, a: ok });
      last = m.index + url.length;
      re.lastIndex = last;
    }
    if (last < s.length) out.push({ t: s.slice(last) });
    return out.length ? normRuns(out) : [{ t: s }];
  }
  function pasteText(raw, clipItems = null) {
    const text = normClipText(raw);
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
    const len = runsLen(runs);
    const off = Math.min(sel.focus.off, len);
    const left = sliceRuns(runs, 0, off);
    const right = sliceRuns(runs, off, Infinity);
    let next;
    let caret;
    // 阶段 411：云间笔记内部复制了核对清单（todo）项时——
    //   · 粘贴目标已有核对清单圆形按钮（b.t === 'todo'）：不重复加圆形按钮，直接并入当前项（多条时后续项各自保持 todo）
    //   · 粘贴目标没有核对清单圆形按钮（b.t !== 'todo'）：把核对清单属性（t: 'todo'）一并带过去（标题行保留标题并在其下方插入 todo）
    const items = Array.isArray(clipItems) && clipItems.some((it) => it && it.t === 'todo')
      ? clipItems.map((it) => ({
        t: CLIP_TYPES.has(it.t) ? it.t : 'p',
        runs: Array.isArray(it.runs) && it.runs.length ? cloneRuns(it.runs) : (it.text ? [{ t: String(it.text) }] : []),
        whole: Boolean(it.whole),
        pr: it.t === 'todo' ? cleanPrio(it.pr) : '',
        pin: it.t === 'todo' && it.pin ? 1 : 0,
      }))
      : null;
    if (items && items.length) {
      const todoExtra = (it) => (it.t === 'todo' ? { ...(it.pr ? { pr: it.pr } : {}), ...(it.pin ? { pin: 1 } : {}) } : {});
      const buildBlock = (it, extraRight = []) => (it.t === 'hr'
        ? newBlock('hr')
        : newBlock(it.t, htmlOf(extraRight.length ? concatRuns(it.runs, extraRight) : it.runs), todoExtra(it)));
      const appendList = (headBlocks, listItems, tailRuns) => {
        const out = headBlocks.slice();
        listItems.forEach((it, idxItem) => {
          const isLast = idxItem === listItems.length - 1;
          if (isLast && tailRuns.length && it.t === 'hr') {
            out.push(newBlock('hr'));
            out.push(newBlock(b.t === 'todo' ? 'todo' : 'p', htmlOf(tailRuns)));
          } else {
            out.push(buildBlock(it, isLast ? tailRuns : []));
          }
        });
        const lastNonHr = [...out].reverse().find((x) => x.t !== 'hr') || out[out.length - 1];
        const lastItem = listItems[listItems.length - 1];
        const caretOff = lastItem && lastItem.t !== 'hr' ? runsLen(lastItem.runs) : 0;
        return { list: out, caret: point(lastNonHr.id, caretOff) };
      };
      if (b.t === 'todo') {
        if (items.length === 1 && items[0].t !== 'hr') {
          next = replaceAt(blocks, i, [{ ...b, h: htmlOf(insertRuns(runs, off, items[0].runs)) }]);
          caret = point(b.id, off + runsLen(items[0].runs));
        } else if (items.length === 1) {
          const hr = newBlock('hr');
          const after = right.length ? [newBlock('todo', htmlOf(right))] : [];
          next = replaceAt(blocks, i, [{ ...b, h: htmlOf(left) }, hr, ...after]);
          caret = point((after[0] || hr).id, 0);
        } else {
          const first = items[0];
          const firstBlock = first.t === 'hr'
            ? (left.length ? [{ ...b, h: htmlOf(left) }, newBlock('hr')] : [{ id: b.id, t: 'hr', h: '' }])
            : [{ ...(len === 0 && first.t !== 'todo' ? { id: b.id, t: first.t } : b), h: htmlOf(concatRuns(left, first.runs)) }];
          const res = appendList(firstBlock, items.slice(1), right);
          next = replaceAt(blocks, i, res.list);
          caret = res.caret;
        }
      } else if (isHead(b.t)) {
        if (items.length === 1 && !items[0].whole && items[0].t !== 'hr' && (off < len || len === 0)) {
          next = replaceAt(blocks, i, [{ ...b, h: htmlOf(insertRuns(runs, off, items[0].runs)) }]);
          caret = point(b.id, off + runsLen(items[0].runs));
        } else {
          const keepHead = { ...b, h: htmlOf(off === 0 && len > 0 ? runs : left) };
          const tail = off === 0 && len > 0 ? [] : right;
          const res = appendList([keepHead], items, tail);
          next = replaceAt(blocks, i, res.list);
          caret = res.caret;
        }
      } else if (items.length === 1) {
        if (items[0].t === 'hr') {
          const hr = newBlock('hr');
          next = replaceAt(blocks, i, len === 0 ? [{ id: b.id, t: 'hr', h: '' }] : [{ ...b, h: htmlOf(left) }, hr, ...(right.length ? [newBlock('p', htmlOf(right))] : [])]);
          caret = point(len === 0 ? b.id : hr.id, 0);
        } else {
          // 目标没有核对清单圆形按钮：转换成 todo 把圆形按钮、重要性颜色和置顶属性一并带过来
          next = replaceAt(blocks, i, [{ id: b.id, t: 'todo', h: htmlOf(insertRuns(runs, off, items[0].runs)), ...todoExtra(items[0]) }]);
          caret = point(b.id, off + runsLen(items[0].runs));
        }
      } else if (len === 0 || left.length === 0) {
        const first = items[0];
        const firstBlock = first.t === 'hr'
          ? [{ id: b.id, t: 'hr', h: '' }]
          : [{ id: b.id, t: first.t, h: htmlOf(first.runs), ...todoExtra(first) }];
        const res = appendList(firstBlock, items.slice(1), right);
        next = replaceAt(blocks, i, res.list);
        caret = res.caret;
      } else {
        const res = appendList([{ ...b, h: htmlOf(left) }], items, right);
        next = replaceAt(blocks, i, res.list);
        caret = res.caret;
      }
      commit('paste', next, caretAt(caret));
      if (utf8len(JSON.stringify(ed.blocks)) > MAX_BYTES) hint('这篇超过512KB了，存不到云端：请把一部分剪到新笔记里。');
      return;
    }
    const lines = text.split('\n');
    if (lines.length === 1 || isList(b.t)) {
      // 一行，或者粘进清单、列表的一项：整段留在这一项里（多行就是一项里的几行；网址自动转为可点击预览链接）
      next = replaceAt(blocks, i, [{ ...b, h: htmlOf(insertRuns(runs, off, plainRunsWithLinks(text))) }]);
      caret = point(b.id, off + text.length);
    } else if (isHead(b.t) && sticky()) {
      // 清单为主的笔记里往标题粘多行：第一行接在标题上，其余留在下面带标记的一条里
      const rest = lines.slice(1).join('\n');
      const item = newBlock('todo', htmlOf(concatRuns(plainRunsWithLinks(rest), right)));
      next = replaceAt(blocks, i, [{ ...b, h: htmlOf(concatRuns(left, plainRunsWithLinks(lines[0]))) }, item]);
      caret = point(item.id, rest.length);
    } else {
      const first = { ...b, h: htmlOf(concatRuns(left, plainRunsWithLinks(lines[0]))) };
      const middle = lines.slice(1, -1).map((line) => newBlock('p', htmlOf(plainRunsWithLinks(line))));
      const tail = lines[lines.length - 1];
      const last = newBlock('p', htmlOf(concatRuns(plainRunsWithLinks(tail), right)));
      next = replaceAt(blocks, i, [first, ...middle, last]);
      caret = point(last.id, tail.length);
    }
    commit('paste', next, caretAt(caret));
    if (utf8len(JSON.stringify(ed.blocks)) > MAX_BYTES) hint('这篇超过512KB了，存不到云端：请把一部分剪到新笔记里。');
  }
  function toggleCheck(id) {
    if (ed.readonly) return;
    endIme();
    syncDom('type');
    const blocks = ed.blocks;
    const i = idx(id);
    const b = blocks[i];
    if (!b || b.t !== 'todo') return;
    const [s, e] = groupRange(blocks, i);
    const inPrompt = ed.memo.kind === 'prompt';
    let away = false;   // 勾上以后这一条就收起来看不见了
    let next;
    if (b.c) {
      const nb = { id: b.id, t: 'todo', h: b.h, ...(b.pr ? { pr: cleanPrio(b.pr) } : {}), ...(b.pin ? { pin: 1 } : {}) };
      const rest = blocks.slice(s, e + 1).filter((x) => x.id !== id);
      next = sortGroup(blocks.slice(0, s).concat(rest.filter((x) => !x.c), [nb], rest.filter((x) => x.c), blocks.slice(e + 1)), s, e);
    } else {
      const folded = inPrompt || (() => { const t = doneTail(blocks, s, e); return t <= e && blocks.slice(t, e + 1).every((x) => x.f); })();
      const nb = { ...b, c: 1, d: Date.now() };
      if (folded) nb.f = 1;
      away = folded && !(inPrompt && ed.doneOpen.has(doneKey(blocks, s)));
      next = sortGroup(replaceAt(blocks, i, [nb]), s, e);
    }
    let sel = getSel() || ed.sel;
    if (away && sel && sel.focus.id === id) {
      // 光标正在收起来的这一条里：挪到后面一条未完成的（没有就前面一条），不跳到标题上去——跳过去再回车，出来的就不是标记了
      let near = null;
      for (let k = i + 1; k <= e && !near; k += 1) if (!blocks[k].c) near = blocks[k];
      for (let k = i - 1; k >= s && !near; k -= 1) if (!blocks[k].c) near = blocks[k];
      if (near) sel = caretAt(point(near.id, runsLen(runsOf(near.h))));
    }
    flip(() => commit('check', next, sel, { focus: document.activeElement === ed.root }));
    if (inPrompt && !b.c) toast('已收进已完成', { label: '撤销', run: undoThis(() => { const x = blockOf(id); if (x && x.c) toggleCheck(id); }) }, 5000);
  }
  function toggleFold(firstDoneId) {
    endIme();
    syncDom('type');
    const blocks = ed.blocks;
    const i = idx(firstDoneId);
    const g = groupRange(blocks, i);
    if (!g) return;
    if (ed.memo.kind === 'prompt') {   // prompt 清单：点开只管这次看，不改数据；下次打开还是收着
      const sel = getSel();
      const key = doneKey(blocks, g[0]);
      if (ed.doneOpen.has(key)) ed.doneOpen.delete(key); else ed.doneOpen.add(key);
      renderDoc();
      if (sel && document.activeElement === ed.root) setSel(sel, { scroll: false });
      return;
    }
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
  // “＋ 写一条”：在这一组的最上面添一条空的，光标进去
  function addOpen(id) {
    if (!ed.memo || ed.readonly) return;
    endIme();
    syncDom('type');
    const i = id ? idx(id) : -1;
    const g = i >= 0 ? groupRange(ed.blocks, i) : null;
    const nb = newBlock('todo');
    const next = ed.blocks.slice();
    next.splice(g ? g[0] : next.length, 0, nb);
    flip(() => commit('split', next, caretAt(point(nb.id, 0))));
  }
  function selRange() {
    const sel = getSel() || ed.sel;
    if (!sel) return null;
    const [a, b] = ordered(sel);
    return { sel, a, b, i: idx(a.id), j: idx(b.id) };
  }
  function setType(type) {
    if (ed.readonly) return;
    endIme();
    syncDom('type');
    const r = selRange();
    if (!r || r.i < 0) return;
    const titled = ed.memo.kind === 'prompt' || ed.memo.kind === 'note';   // 第一行固定是标题
    if (titled && r.j === 0) { if (type !== 'h1') hint('第一行是标题，样子不变。'); return; }
    if (ed.memo.kind === 'prompt' && !isHead(type) && type !== 'todo') { hint('prompt 清单里每一段都带标记。要写正文，可以在“更多”里换成别的类型。'); return; }
    if (r.i === r.j && type !== 'todo') {
      const cur = ed.blocks[r.i];
      const tail = cur && cur.t === 'todo' && !textOf(cur) ? todoGroupDoneTail(ed.blocks, r.i) : null;
      if (tail && r.i === tail.t - 1) {
        const converted = { id: cur.id, t: type, h: cur.h };
        const moved = ed.blocks.slice(0, r.i).concat(ed.blocks.slice(r.i + 1, tail.e + 1), [converted], ed.blocks.slice(tail.e + 1));
        commit('format', moved, caretAt(point(cur.id, 0)));
        return;
      }
    }
    const next = ed.blocks.map((x, n) => {
      if (n < r.i || n > r.j || x.t === 'hr' || ed.hidden.has(x.id) || x.t === type || (titled && n === 0)) return x;
      const out = { id: x.id, t: type, h: x.h };
      if (isHead(type) && x.date) out.date = x.date;
      if (isHead(type) && x.k) out.k = x.k;
      if (isHead(type) && x.w) { out.w = x.w; out.wm = x.wm; }
      return out;
    });
    commit('format', type === 'todo' ? tidyGroups(next, r.i, r.j) : next, r.sel);
  }
  function toggleChecklist() {
    const r = selRange();
    if (!r || r.i < 0) return;
    const all = ed.blocks.slice(r.i, r.j + 1).filter((x) => x.t !== 'hr').every((x) => x.t === 'todo');
    setType(all ? 'p' : 'todo');
  }
  function toggleMark(key, value) {
    if (ed.readonly) return;
    endIme();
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
    endIme();
    syncDom('type');
    const sel = getSel() || ed.sel;
    if (!sel) return;
    const i = idx(sel.focus.id);
    if (i < 0) return;
    let k = i + dir;
    while (k >= 0 && k < ed.blocks.length && ed.hidden.has(ed.blocks[k].id)) k += dir;
    if (k < 0 || k >= ed.blocks.length) return;
    if ((i === 0 || k === 0) && (ed.memo.kind === 'prompt' || ed.memo.kind === 'note')) return;   // 第一行固定是标题，别的不挪到它上面
    let next = ed.blocks.slice();
    const [b] = next.splice(i, 1);
    next.splice(k, 0, b);
    next = tidyGroups(next, k, k);
    if (next.every((x, n) => x === ed.blocks[n])) return;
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
    if (at === 0 && (ed.memo.kind === 'prompt' || ed.memo.kind === 'note')) at = 1;   // 第一行固定是标题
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
  // 阶段 422：核对清单置顶与重要性颜色（红=紧急、橙=重要、蓝=关注、绿=常规、默认无色），支持单项点按或跨多行批量设置，全过程可 ⌘Z 撤销
  function toggleTodoBlockPin(id) {
    if (!ed.memo || shut(ed.memo)) return false;
    if (ed.readonly) { toast('这篇在“最近删除”里，先恢复才能改。'); return false; }
    endIme();
    syncDom('type');
    const blocks = ed.blocks;
    const i = idx(id);
    const b = blocks[i];
    if (!b || b.t !== 'todo') return false;
    const [s, e] = groupRange(blocks, i);
    const nextPin = !b.pin;
    const nb = { ...b };
    if (nextPin) nb.pin = 1; else delete nb.pin;
    let next;
    if (nb.c) {
      next = replaceAt(blocks, i, [nb]);
    } else {
      const rest = blocks.slice(s, e + 1).filter((x) => x.id !== id);
      const pOpen = rest.filter((x) => !x.c && x.pin);
      const nOpen = rest.filter((x) => !x.c && !x.pin);
      const done = rest.filter((x) => x.c);
      next = blocks.slice(0, s).concat(nextPin ? [nb, ...pOpen] : pOpen, nextPin ? nOpen : [nb, ...nOpen], done, blocks.slice(e + 1));
    }
    flip(() => commit('todopin', next, getSel() || ed.sel, { focus: false }));
    toast(nextPin ? '已置顶这条核对清单' : '已取消置顶', { label: '撤销', run: undoThis() });
    return true;
  }
  function resolveTodoTargets(blockId) {
    if (blockId) {
      const i = idx(blockId);
      return i >= 0 && ed.blocks[i].t === 'todo' ? [i] : [];
    }
    const r = selRange();
    if (!r || r.i < 0) return [];
    const titled = ed.memo && (ed.memo.kind === 'prompt' || ed.memo.kind === 'note');
    const idxs = [];
    for (let k = r.i; k <= r.j; k += 1) {
      const x = ed.blocks[k];
      if (!x || x.t === 'hr' || ed.hidden.has(x.id) || (titled && k === 0) || isHead(x.t)) continue;
      if (x.t === 'todo' || x.t === 'p' || x.t === 'ul' || x.t === 'ol') idxs.push(k);
    }
    return idxs;
  }
  function setTodoBlockPrio(targetIdxs, rawPr) {
    if (!ed.memo || shut(ed.memo)) return false;
    if (ed.readonly) { toast('这篇在“最近删除”里，先恢复才能改。'); return false; }
    endIme();
    syncDom('type');
    if (!targetIdxs || !targetIdxs.length) { hint('请先把光标放在一条核对清单里。'); return false; }
    const pr = cleanPrio(rawPr);
    const set = new Set(targetIdxs);
    const next = ed.blocks.map((x, n) => {
      if (!set.has(n)) return x;
      const base = x.t === 'todo' ? { ...x } : { id: x.id, t: 'todo', h: x.h };
      if (pr) base.pr = pr; else delete base.pr;
      return base;
    });
    commit('todoprio', next, getSel() || ed.sel, { focus: false });
    const info = pr ? TODO_PRIOS[pr] : null;
    toast(info ? `已标为“${info.label}”重要性` : '已清除重要性颜色', { label: '撤销', run: undoThis() });
    return true;
  }
  function toggleTodoTargetsPin(targetIdxs) {
    if (!ed.memo || shut(ed.memo)) return false;
    if (ed.readonly) { toast('这篇在“最近删除”里，先恢复才能改。'); return false; }
    if (!targetIdxs || !targetIdxs.length) { hint('请先把光标放在一条核对清单里。'); return false; }
    if (targetIdxs.length === 1 && ed.blocks[targetIdxs[0]] && ed.blocks[targetIdxs[0]].t === 'todo') {
      return toggleTodoBlockPin(ed.blocks[targetIdxs[0]].id);
    }
    endIme();
    syncDom('type');
    const allPinned = targetIdxs.every((n) => ed.blocks[n] && ed.blocks[n].t === 'todo' && ed.blocks[n].pin);
    const set = new Set(targetIdxs);
    let next = ed.blocks.map((x, n) => {
      if (!set.has(n)) return x;
      const base = x.t === 'todo' ? { ...x } : { id: x.id, t: 'todo', h: x.h };
      if (!allPinned) base.pin = 1; else delete base.pin;
      return base;
    });
    next = tidyGroups(next, 0, next.length - 1, !sinks(ed.memo.kind));
    flip(() => commit('todopin', next, getSel() || ed.sel, { focus: false }));
    toast(!allPinned ? `已置顶 ${targetIdxs.length} 条核对清单` : '已取消置顶', { label: '撤销', run: undoThis() });
    return true;
  }
  function openTodoPrioMenu(button, blockId = null) {
    if (!ed.memo || shut(ed.memo)) { if (shutState.pin) shutState.pin.focus(); toast('先输密码打开这一篇。'); return; }
    if (ed.readonly) { toast('这篇在“最近删除”里，先恢复才能改。'); return; }
    endIme();
    syncDom('type');
    const idxs = resolveTodoTargets(blockId);
    if (!idxs.length) { hint('请把光标放在核对清单或正文行内，再设置重要性颜色与置顶。'); return; }
    const targets = idxs.map((n) => ed.blocks[n]);
    const allPinned = targets.every((x) => x.t === 'todo' && x.pin);
    const firstPr = cleanPrio(targets[0].pr);
    const samePr = targets.every((x) => cleanPrio(x.pr) === firstPr) ? firstPr : null;
    const head = `<p class="mm-pop-h">核对清单${targets.length > 1 ? `（已选 ${targets.length} 项）` : ' · 重要性与置顶'}</p>`;
    const pinRow = `<button type="button" role="menuitem" data-pop="pin" class="${allPinned ? 'is-on' : ''}">${allPinned ? I.pinFill : I.pin}<span>${allPinned ? '取消置顶核对清单' : '置顶核对清单（排在最前）'}</span><kbd>${allPinned ? '✓' : ''}</kbd></button><hr><p class="mm-pop-h">重要性颜色</p>`;
    const colorRows = TODO_PRIO_KEYS.map((k) => {
      const p = TODO_PRIOS[k];
      const on = samePr === k;
      return `<button type="button" role="menuitemradio" aria-checked="${on}" data-pop="pr:${k}" class="${on ? 'is-on' : ''}"><span class="mm-pop-dot is-${k}"></span><span><b>${esc(p.label)}</b><small style="margin-left:6px;color:var(--mm-muted);font-size:12px">${esc(p.desc.split(' · ')[0])}</small></span><kbd>${on ? '✓' : ''}</kbd></button>`;
    }).join('') + `<button type="button" role="menuitemradio" aria-checked="${samePr === ''}" data-pop="pr:" class="${samePr === '' ? 'is-on' : ''}"><span class="mm-pop-dot is-none"></span><span>默认（无重要性颜色）</span><kbd>${samePr === '' ? '✓' : ''}</kbd></button>`;
    openMenu(button, 'custom', (act) => {
      const curIdxs = blockId ? resolveTodoTargets(blockId) : idxs;
      if (act === 'pin') toggleTodoTargetsPin(curIdxs);
      else if (act.startsWith('pr:')) setTodoBlockPrio(curIdxs, act.slice(3));
    }, head + pinRow + colorRows);
  }
  function insertBlocks(list, opts = {}) {
    if (ed.readonly) return;
    endIme();
    syncDom('type');
    const sel = getSel() || ed.sel;
    const next = ed.blocks.slice();
    let at = opts.at;
    if (at == null) {
      const i = sel ? idx(sel.focus.id) : -1;
      const blank = (x) => !textOf(x) && (x.t === 'p' || (x.t === 'todo' && !x.c && sticky()));   // 光标停在一段空的上：换掉它，不留一条空的标记
      const tail = i >= 0 && list.length && list[0].t !== 'todo' ? todoGroupDoneTail(next, i) : null;
      if (i < 0) at = next.length;
      else if (tail) {
        // 光标在该组最后一条未完成（或已完成组内）插入分隔线／标题／正文时：整组“已完成 N 项”保留在上方，新内容插到已完成事项之后
        if (!textOf(next[i]) && next[i].t === 'todo' && !next[i].c && i < tail.t && (tail.t - tail.s > 1 || opts.replaceEmpty !== false)) {
          next.splice(i, 1);
          at = tail.e;
        } else {
          at = tail.e + 1;
        }
      } else if (blank(next[i]) && opts.replaceEmpty !== false) { next.splice(i, 1); at = i; }
      else at = i + 1;
    }
    next.splice(at, 0, ...list);
    const target = opts.caret || list[list.length - 1];
    commit('insert', next, caretAt(point(target.id, runsLen(runsOf(target.h)))));
    if (opts.flash) flash(opts.flash);
  }
  // 在“已完成 N 项”下方一键换行或插入分隔线（保留已完成事项归属前一部分）
  function insertAfterDone(firstDoneId, mode = 'line') {
    if (!ed.memo || shut(ed.memo) || ed.readonly) return;
    endIme();
    syncDom('type');
    const i = firstDoneId ? idx(firstDoneId) : -1;
    const g = i >= 0 ? groupRange(ed.blocks, i) : null;
    if (!g) return;
    const [, e] = g;
    if (mode === 'hr') {
      const hr = newBlock('hr');
      const after = newBlock(sticky() ? 'todo' : 'p');
      insertBlocks([hr, after], { at: e + 1, caret: after, replaceEmpty: false });
      return;
    }
    const nx = ed.blocks[e + 1];
    if (nx && !ed.hidden.has(nx.id) && nx.t !== 'hr' && !textOf(nx)) {
      setSel(caretAt(point(nx.id, 0)));
      return;
    }
    if (ed.memo.kind === 'prompt') {
      const hr = newBlock('hr');
      const after = newBlock('todo');
      insertBlocks([hr, after], { at: e + 1, caret: after, replaceEmpty: false });
      return;
    }
    const after = newBlock('p');
    insertBlocks([after], { at: e + 1, caret: after, replaceEmpty: false });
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

  // ---------------- 输入法拼写的收尾 ----------------
  // 2026-12-17 查出的两处毛病，都会让回车以后“没有标记”：
  //   · 拼写到一半点了圆圈、按了撤销：页面重画，Chrome 就不再送 compositionend，这里以为还在拼写，以后的回车、打字都不归这里管——新的一行没有圆圈，也不存。
  //     现在动正文以前先让输入法把字交出来（endIme）；就算漏了，下一次按键、输入也会发现已经不在拼写、当场收尾（settleComp）。
  //   · 苹果内核（Safari、iPhone、iPad）：刚回车出来的空的一条里用中文输入法，上屏的时候浏览器先删掉拼写的字，这一条变空、整条被它删掉，字掉到上一条后面。
  //     现在记着拼写开始时的样子，发现那一条没了，就照原样放回去，再把上屏的字写在里面。
  function finishComp(data) {
    finishInput(data);
    ed.joinNext = false;
  }
  function finishInput(data) {
    const comp = ed.comp;
    ed.composing = false;
    ed.comp = null;
    ed.compData = '';
    if (ed.root) ed.root.classList.remove('is-typing');
    if (comp && comp.blocks === ed.blocks && comp.blocks.length && !blockEl(comp.sel.focus.id)) {
      let blocks = comp.blocks;
      let at = comp.sel.focus;
      if (!comp.sel.collapsed) { const r = deleteSelection(blocks, comp.sel); if (r) { blocks = r.blocks; at = r.sel.focus; } }
      const i = idx(at.id, blocks);
      const b = blocks[i];
      if (b && b.t !== 'hr') {
        if (ed.mo) ed.mo.takeRecords();
        ed.dirtyIds.clear();
        ed.structDirty = false;
        const text = String(data || '');
        ed.selBefore = comp.sel;
        if (text || blocks !== comp.blocks) commit('type', replaceAt(blocks, i, [{ ...b, h: htmlOf(insertRuns(runsOf(b.h), at.off, text ? [{ t: text }] : [])) }]), caretAt(point(b.id, at.off + text.length)));
        else { renderDoc(); setSel(caretAt(at), { scroll: false }); }
        return;
      }
    }
    syncDom('type');
  }
  function settleComp(event) {
    if (!ed.composing && !ed.comp) return;
    if (ed.composing && (event.isComposing || event.keyCode === 229 || /Composition/.test(event.inputType || ''))) return;
    finishComp(ed.compData);
  }
  function endIme() {
    if (!ed.root || (!ed.composing && !ed.comp)) return;
    const had = document.activeElement === ed.root;
    const before = getSel();   // 拼着的字的末尾
    if (had && ed.composing) ed.root.blur();
    if (ed.composing || ed.comp) finishComp(ed.compData);
    if (had && document.activeElement !== ed.root) { const sel = getSel() || before || ed.sel; if (sel) setSel(sel, { scroll: false }); else ed.root.focus({ preventScroll: true }); }
  }

  // ---------------- 键盘和输入 ----------------
  function wireEditor() {
    const root = ed.root;
    ed.mo = new MutationObserver((records) => { if (!ed.rendering) records.forEach(noteMutation); });
    ed.mo.observe(root, { childList: true, characterData: true, subtree: true });
    root.addEventListener('compositionstart', () => {
      if (ed.comp && !ed.composing) finishComp(ed.compData);   // 上一段刚拼完还没收尾，紧接着又拼
      let sel = getSel();
      if (sel && !sel.collapsed && sel.anchor.id !== sel.focus.id) { syncDom('type'); const had = hist().undo.length; deleteSel(); ed.joinNext = hist().undo.length > had; sel = getSel(); }   // 选中的跨了几段：先按这里的规矩删掉，不让浏览器自己合并；删和后面拼的字算一步
      ed.composing = true;
      ed.comp = sel ? { blocks: ed.blocks, sel } : null;
      ed.compData = '';
      root.classList.add('is-typing');
    });
    root.addEventListener('compositionupdate', (event) => { ed.compData = event.data || ''; });
    root.addEventListener('compositionend', (event) => {
      ed.composing = false;
      ed.compEnd = Date.now();
      ed.compData = event.data || '';
      const comp = ed.comp;
      setTimeout(() => {
        if (ed.composing) return;   // 已经又在拼下一段了
        if (ed.comp === comp) finishComp(ed.compData); else syncDom('type');
        if (S.relist) { S.relist = false; pull(); }   // 拼写的时候得知这一篇在别处上了锁
        if (S.deferred.size) { const list = Array.from(S.deferred.values()); S.deferred.clear(); exclusive(() => mergeRemote({ memos: list, gone: [] }).then((c) => { if (c) refreshAll(); })); }
        if (S.switching.size) Array.from(S.switching.keys()).forEach((id) => switchLater(id, 950));   // 拼完、停笔约 1 秒再换成后台那一份
      }, 0);
    });
    root.addEventListener('input', (event) => { ed.lastKey = Date.now(); settleComp(event); if (ed.composing || event.isComposing) return; syncDom('type'); });
    root.addEventListener('beforeinput', (event) => {
      if (ed.readonly) { event.preventDefault(); return; }
      const t = event.inputType || '';
      settleComp(event);
      if (t === 'historyUndo') { event.preventDefault(); undo(); return; }
      if (t === 'historyRedo') { event.preventDefault(); redo(); return; }
      if (ed.composing || event.isComposing) return;
      const sel = getSel();
      if (!sel) return;
      ed.selBefore = sel;
      const cross = sel.anchor.id !== sel.focus.id;
      if (t === 'insertParagraph') { event.preventDefault(); syncDom('type'); splitAtSel(); return; }
      // 按的是回车、没按 ⇧，浏览器却说成“换行”（有的键盘和输入法会）：照回车算；真按 ⇧回车的、从菜单来的，还是在这一条里换行
      if (t === 'insertLineBreak') { event.preventDefault(); syncDom('type'); const k = ed.enterKey; if (k && Date.now() - k.at < 400 && k.bare) splitAtSel(); else insertText('\n', 'split'); return; }
      // 听写、文字替换、自动化输入送来的换行：单独一个换行照回车算；带着换行的一段字照粘贴算
      if ((t === 'insertText' || t === 'insertReplacementText') && /[\r\n]/.test(event.data || '')) {
        event.preventDefault();
        syncDom('type');
        if (/^(\r\n?|\n)$/.test(event.data)) splitAtSel(); else pasteText(event.data);
        return;
      }
      if (t === 'insertFromPaste' || t === 'insertFromPasteAsQuotation' || t === 'insertFromDrop' || t === 'deleteByDrag' || t === 'insertFromYank') { event.preventDefault(); return; }
      if (t.startsWith('format')) {
        event.preventDefault();
        if (t === 'formatBold') toggleMark('b');
        else if (t === 'formatItalic') toggleMark('i');
        else if (t === 'formatUnderline') toggleMark('u');
        else if (t === 'formatStrikeThrough') toggleMark('s');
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
        if (b.t === 'todo') {
          const txt = textOf(b);
          const nl = txt.indexOf('\n');
          if (nl >= 0 && ((backward && sel.focus.off === nl + 1) || (!backward && sel.focus.off === nl))) {
            event.preventDefault();
            syncDom('type');
            const curB = blockOf(b.id);
            if (!curB) return;
            const curNl = textOf(curB).indexOf('\n');
            if (curNl >= 0) commit('delete', replaceAt(ed.blocks, idx(curB.id), [{ ...curB, h: htmlOf(deleteRuns(runsOf(curB.h), curNl, curNl + 1)) }]), caretAt(point(curB.id, curNl)));
            return;
          }
        }
        if (backward && sel.focus.off === 0) { event.preventDefault(); syncDom('type'); backspaceAtStart(sel); return; }
        if (!backward && sel.focus.off >= runsLen(runsOf(b.h))) { event.preventDefault(); syncDom('type'); deleteAtEnd(sel); }
      }
    });
    root.addEventListener('keydown', (event) => {
      settleComp(event);
      if (event.isComposing || event.keyCode === 229) {
        ed.imeKey = event.code || event.key || '';
        ed.imeKeyAt = Date.now();
        // 输入法开始拼写时，选中的范围跨了几段：先按这里的规则删掉，免得浏览器自己合并出乱的结构
        const sel = getSel();
        if (sel && !sel.collapsed && sel.anchor.id !== sel.focus.id && !ed.composing) { syncDom('type'); deleteSel(); }
        return;
      }
      const key = event.key || '';
      const lower = key.toLowerCase();
      const mod = IS_MAC ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
      if (key === 'Enter') ed.enterKey = { at: Date.now(), bare: !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey };
      // 有的浏览器用回车确认拼写时多送一个回车：只有刚才确实是用回车确认的才不算；选好字马上按的回车照常出下一条
      if (key === 'Enter' && !mod && Date.now() - ed.compEnd < 40 && /Enter/.test(ed.imeKey) && Date.now() - ed.imeKeyAt < 500) { event.preventDefault(); return; }
      // ⇧回车：在这一条里换行。苹果电脑的 Safari 把 ⇧回车也说成“另起一段”，所以在按键这里就定下来（手机、平板的屏幕键盘常常自己带着 ⇧，不这样算）
      if (key === 'Enter' && event.shiftKey && !mod && !event.altKey && !event.ctrlKey && !IS_IOS && !ed.readonly) { event.preventDefault(); syncDom('type'); insertText('\n', 'split'); return; }
      if (mod && !event.altKey && lower === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
      if (!IS_MAC && event.ctrlKey && !event.shiftKey && lower === 'y') { event.preventDefault(); redo(); return; }
      if (mod && !event.shiftKey && !event.altKey && lower === 'b') { event.preventDefault(); toggleMark('b'); return; }
      if (mod && !event.shiftKey && !event.altKey && lower === 'i') { event.preventDefault(); toggleMark('i'); return; }
      if (mod && !event.shiftKey && !event.altKey && lower === 'u') { event.preventDefault(); toggleMark('u'); return; }
      if (mod && !event.shiftKey && !event.altKey && lower === 'k') { event.preventDefault(); askLink(); return; }
      if (mod && event.shiftKey && !event.altKey) {
        const map = { t: 'h1', h: 'h2', j: 'h3', b: 'p' };
        if (map[lower]) { event.preventDefault(); setType(map[lower]); return; }
        if (lower === 'l') { event.preventDefault(); toggleChecklist(); return; }
        if (lower === 'u') { event.preventDefault(); const sel = getSel(); if (sel) toggleCheck(sel.focus.id); return; }
        if (lower === 'e') { event.preventDefault(); toggleMark('m'); return; }
        if (lower === 'x') { event.preventDefault(); toggleMark('s'); return; }
      }
      if (mod && key === 'Enter') { event.preventDefault(); const sel = getSel(); if (sel) toggleCheck(sel.focus.id); return; }
      if (event.altKey && event.shiftKey && (key === 'ArrowUp' || key === 'ArrowDown')) { event.preventDefault(); moveBlock(key === 'ArrowUp' ? -1 : 1); return; }
      if (key === 'ArrowDown' && !mod && !event.shiftKey && !event.altKey && !ed.readonly) {
        const sel = getSel();
        if (sel && sel.collapsed) {
          const i = idx(sel.focus.id);
          const cur = ed.blocks[i];
          const tail = cur && cur.t === 'todo' ? todoGroupDoneTail(ed.blocks, i) : null;
          if (tail && i === tail.t - 1 && tailFolded(ed.blocks, tail.s, tail.t, tail.e)
              && sel.focus.off >= runsLen(runsOf(cur.h))
              && !ed.blocks.slice(tail.e + 1).some((x) => !ed.hidden.has(x.id))) {
            event.preventDefault();
            insertAfterDone(ed.blocks[tail.t].id, 'line');
            return;
          }
        }
      }
      if (key === 'Tab' && !mod && !event.altKey) { event.preventDefault(); insertText('\t', 'type'); }
    });
    root.addEventListener('paste', (event) => {
      event.preventDefault();
      if (ed.readonly) return;
      syncDom('type');
      const data = event.clipboardData || window.clipboardData;
      const raw = data ? data.getData('text/plain') || data.getData('text') : '';
      pasteText(raw, readClip(normClipText(raw), data));
    });
    root.addEventListener('copy', (event) => {
      const sel = getSel();
      if (!sel || sel.collapsed || !event.clipboardData) return;
      syncDom('type');
      event.preventDefault();
      saveClip(selectedSlice(sel), event);
    });
    root.addEventListener('cut', (event) => {
      const sel = getSel();
      if (!sel || sel.collapsed || !event.clipboardData) return;
      event.preventDefault();
      if (ed.readonly) return;
      syncDom('type');
      saveClip(selectedSlice(sel), event);
      deleteSel();
    });
    root.addEventListener('dragstart', (event) => event.preventDefault());
    root.addEventListener('drop', (event) => event.preventDefault());
    let linkDown = null;
    root.addEventListener('pointerdown', (event) => {
      linkDown = event.button === 0 ? { x: event.clientX, y: event.clientY, t: Date.now() } : null;
    });
    root.addEventListener('click', (event) => {
      const doneAct = event.target.closest('[data-done-after]');
      if (doneAct) { insertAfterDone(doneAct.dataset.barId, doneAct.dataset.doneAfter); return; }
      const bar = event.target.closest('.mm-donebar');
      if (bar) { toggleFold(bar.dataset.bar); return; }
      const add = event.target.closest('.mm-addline');
      if (add) { addOpen(add.dataset.add); return; }
      if (event.target === root) {   // 点在正文下面的空白处：若最后可见的是“已完成 N 项”，在它下方新起一行；若整组已空出“＋ 写一条”，则照旧添一条
        const s = window.getSelection();
        if (!s || s.isCollapsed) {
          const lastDone = $$('.mm-donerow', root).pop();
          const hasAfterDone = lastDone ? $$('.mm-b', root).some((el) => !el.classList.contains('is-hidden') && (lastDone.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) : true;
          const lastAdd = $$('.mm-addline', root).pop();
          const addBelowDone = lastAdd && lastDone && (lastDone.compareDocumentPosition(lastAdd) & Node.DOCUMENT_POSITION_FOLLOWING);
          if (lastDone && !hasAfterDone && !addBelowDone && event.clientY > lastDone.getBoundingClientRect().bottom + 6) {
            insertAfterDone(lastDone.dataset.donerow, 'line');
            return;
          }
          const after = lastAdd ? $$('.mm-b', root).some((el) => !el.classList.contains('is-hidden') && (lastAdd.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) : true;
          if (!after && event.clientY > lastAdd.getBoundingClientRect().bottom) { addOpen(lastAdd.dataset.add); return; }
        }
      }
      const a = event.target.closest('a[href]');
      if (a) {
        if (IS_MAC ? event.metaKey : event.ctrlKey) {
          event.preventDefault();
          window.open(a.getAttribute('href'), '_blank', 'noopener');
          return;
        }
        const dragged = Boolean(linkDown && (Math.hypot(event.clientX - linkDown.x, event.clientY - linkDown.y) > 6 || Date.now() - linkDown.t > 700));
        linkDown = null;
        if (!dragged) {
          event.preventDefault();
          openLinkPreview(a.getAttribute('href'), { anchorText: a.textContent.trim(), anchorEl: a });
        }
      }
    });
    root.addEventListener('mousedown', (event) => { if (event.target.closest('.mm-donerow, .mm-donebar, .mm-addline')) event.preventDefault(); });
    root.addEventListener('focusout', () => {
      syncDom('type');
      setTimeout(() => {
        if (ed.composing && document.activeElement !== root) finishComp(ed.compData);
        if (ed.autoOpen && document.activeElement !== root && !(ed.ov && ed.ov.contains(document.activeElement))) {
          const was = ed.autoOpen;
          ed.autoOpen = '';
          ed.expanded.delete(was);
          const el = blockEl(was);
          if (el && ed.long.has(was)) el.classList.add('is-clamp');
          layoutSoon();
        }
      }, 0);
    });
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
      const pinBtn = event.target.closest('[data-todo-pin]');
      if (pinBtn) { toggleTodoBlockPin(pinBtn.dataset.todoPin); return; }
      const prioBtn = event.target.closest('[data-todo-prio]');
      if (prioBtn) { openTodoPrioMenu(prioBtn, prioBtn.dataset.todoPrio); return; }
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
      if (chipDate) { askDateWeek(chipDate.dataset.chipBlock); return; }
      const chipClass = event.target.closest('[data-chip-class]');
      if (chipClass) askClassWeek(chipClass.dataset.chipBlock);
    });
    ed.ov.addEventListener('contextmenu', (event) => {
      const ck = event.target.closest('[data-ck]');
      if (ck) { event.preventDefault(); openTodoPrioMenu(ck, ck.dataset.ck); }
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
    saveClip({ text, items: [{ t: b.t, runs: runsOf(b.h), text, whole: true, ...(b.t === 'todo' && b.pr ? { pr: cleanPrio(b.pr) } : {}), ...(b.t === 'todo' && b.pin ? { pin: 1 } : {}) }] });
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
    endIme();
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
  .mm-todo { padding-left: 36px; padding-right: 86px; border-radius: 9px; transition: background-color .14s, box-shadow .14s; }
  .mm-todo[data-pr] { padding-right: 108px; }
  .mm-todo[data-pr="red"] { --pr-c: #c83e31; --pr-bg: rgba(200, 62, 49, .07); }
  .mm-todo[data-pr="amber"] { --pr-c: #cf8518; --pr-bg: rgba(207, 133, 24, .08); }
  .mm-todo[data-pr="blue"] { --pr-c: #2b6cb0; --pr-bg: rgba(43, 108, 176, .065); }
  .mm-todo[data-pr="green"] { --pr-c: #237a57; --pr-bg: rgba(35, 122, 87, .065); }
  .mm-todo[data-pr]:not(.is-done) { background: var(--pr-bg); box-shadow: inset 3.5px 0 0 var(--pr-c); }
  .mm-todo.is-pinned:not([data-pr]):not(.is-done) { background: rgba(168, 122, 42, .065); box-shadow: inset 3.5px 0 0 #c58f29; }
  .mm-todo.is-done { color: #8a7f74; }
  .mm-todo.is-done[data-pr] { box-shadow: inset 3px 0 0 color-mix(in srgb, var(--pr-c) 45%, transparent); }
  .mm-todo.has-sub { padding-top: 3px; padding-bottom: 5px; padding-right: 100px; }
  .mm-todo.has-sub[data-pr] { padding-right: 112px; }
  .mm-todo.has-sub .mm-todo-head { font-weight: 700; color: var(--mm-ink); letter-spacing: .005em; }
  .mm-todo.is-done.has-sub .mm-todo-head { color: #756b62; }
  .mm-todo .mm-todo-sub { position: relative; display: inline-block; width: 100%; box-sizing: border-box; vertical-align: top; margin-top: 3px; padding: 2px 0 2px 10px;
    border-left: 2.5px solid rgba(35, 101, 95, .24); font-size: 14px; line-height: 1.6; color: #5c5147; font-weight: 400; }
  .mm-todo[data-pr] .mm-todo-sub { border-left-color: color-mix(in srgb, var(--pr-c) 42%, transparent); }
  .mm-todo.is-done .mm-todo-sub { color: #8e8379; border-left-color: rgba(122, 111, 101, .28); }
  .mm-doc:not(.is-typing) .mm-todo-sub.is-empty::after { content: "子笔记内容（再按一次回车新建下一项）"; position: absolute; left: 10px; top: 2px; color: #b5a99d; font-size: 13.5px; pointer-events: none; white-space: nowrap; }
  .mm-todo.is-clamp:not(.has-sub) { max-height: calc(1.7em * 3 + 4px); overflow: hidden; -webkit-mask-image: linear-gradient(#000 55%, transparent); mask-image: linear-gradient(#000 55%, transparent); }
  .mm-todo.has-sub.is-clamp .mm-todo-sub { max-height: calc(1.6em * 2 + 4px); overflow: hidden; -webkit-mask-image: linear-gradient(#000 48%, transparent); mask-image: linear-gradient(#000 48%, transparent); }
  .mm-hr { padding: 10px 0; min-height: 0; cursor: default; user-select: none; }
  .mm-hr hr { margin: 0; border: 0; border-top: 1.5px solid rgba(70, 51, 34, .18); }
  .mm-b.is-flash { animation: mm-flash 1.6s ease-out; border-radius: 6px; }
  @keyframes mm-flash { 0%, 30% { background: rgba(168, 122, 42, .22); } 100% { background: transparent; } }
  .mm-b.is-dragging { opacity: .45; }
  .mm-doc.is-blank > .mm-b:first-child::after { content: "标题"; position: absolute; left: 0; top: 4px; color: #c1b6aa; pointer-events: none; }
  .mm-doc mark { background: #ffe9a8; color: inherit; border-radius: 3px; padding: 0 1px; }
  .mm-doc a { color: var(--mm-teal); text-decoration: underline; text-decoration-color: rgba(35, 101, 95, .42); text-underline-offset: 3px; border-radius: 4px; padding: 0 1px; cursor: pointer; transition: background .14s, text-decoration-color .14s; }
  .mm-doc a:hover { background: rgba(35, 101, 95, .1); text-decoration-color: var(--mm-teal); }
  .mm-doc b { font-weight: 750; }
  ::highlight(mm-hit) { background-color: #ffe08a; color: inherit; }
  ::highlight(mm-hit-now) { background-color: #f3b544; color: #201c18; }
  .mm-donerow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin: 6px 0 3px 32px; user-select: none; -webkit-user-select: none; }
  .mm-donebar { display: inline-flex; align-items: center; gap: 8px; margin: 0; padding: 3px 10px; width: fit-content; border-radius: 999px; background: #f1ebe2; color: #7a6f65;
    font-size: 12.5px; font-weight: 700; cursor: pointer; user-select: none; -webkit-user-select: none; }
  .mm-donebar:hover { background: #e9e0d3; color: #4f453c; }
  .mm-donebar i { font-style: normal; color: var(--mm-teal); }
  .mm-donebar::before { content: ""; width: 0; height: 0; border-left: 5px solid currentColor; border-top: 4px solid transparent; border-bottom: 4px solid transparent; transform: rotate(90deg); transition: transform .15s; }
  .mm-donebar.is-folded::before { transform: none; }
  .mm-doneacts { display: inline-flex; align-items: center; gap: 5px; opacity: 0; transition: opacity .15s ease; }
  .mm-donerow:hover .mm-doneacts, .mm-paper:focus-within .mm-donerow .mm-doneacts, .mm-doneacts:focus-within { opacity: 1; }
  .mm-doneact { height: 23px; padding: 0 9px; border: 1px dashed rgba(35, 101, 95, .34); border-radius: 999px; background: #fffdf8; color: var(--mm-teal);
    font-size: 11.5px !important; font-weight: 700; cursor: pointer; transition: background .14s, border-color .14s, color .14s; }
  .mm-doneact:hover { border-style: solid; border-color: var(--mm-teal); background: #eef5f2; }
  @media (hover: none), (max-width: 760px) { .mm-doneacts { opacity: 1; } }
  .mm-addline { display: flex; align-items: center; gap: 8px; width: fit-content; margin: 2px 0; padding: 2px 12px 2px 2px; border-radius: 999px; color: var(--mm-teal); font-size: 14.5px; font-weight: 600; line-height: 1.7; cursor: pointer; user-select: none; -webkit-user-select: none; }
  .mm-addline svg { width: 22px; height: 22px; box-sizing: border-box; padding: 3px; border: 1.6px dashed #b9afa4; border-radius: 50%; }
  .mm-addline:hover { background: var(--mm-hover); }
  .mm-addline:hover svg { border-color: var(--mm-teal); }
  /* 正文上面一层的按钮 */
  .mm-ov { position: absolute; left: 0; top: 0; width: 100%; pointer-events: none; }
  .mm-ov > * { position: absolute; pointer-events: auto; }
  .mm-ck { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 1.8px solid #b9afa4; border-radius: 50%; background: #fffdf8; color: transparent; cursor: pointer;
    transition: background-color .15s, border-color .15s, transform .1s; }
  .mm-ck svg { width: 14px; height: 14px; stroke-width: 2.6; }
  .mm-ck:hover { border-color: var(--mm-teal); color: rgba(35, 101, 95, .35); }
  .mm-ck:active { transform: scale(.9); }
  .mm-ck[aria-pressed="true"] { border-color: var(--mm-teal); background: var(--mm-teal); color: #fff; }
  .mm-ck[data-pr="red"], .mm-td-ck[data-pr="red"] { --ck-c: #c83e31; --ck-bg: rgba(200, 62, 49, .12); }
  .mm-ck[data-pr="amber"], .mm-td-ck[data-pr="amber"] { --ck-c: #cf8518; --ck-bg: rgba(207, 133, 24, .14); }
  .mm-ck[data-pr="blue"], .mm-td-ck[data-pr="blue"] { --ck-c: #2b6cb0; --ck-bg: rgba(43, 108, 176, .12); }
  .mm-ck[data-pr="green"], .mm-td-ck[data-pr="green"] { --ck-c: #237a57; --ck-bg: rgba(35, 122, 87, .12); }
  .mm-ck[data-pr]:not([aria-pressed="true"]), .mm-td-ck[data-pr]:not([aria-pressed="true"]) { border-color: var(--ck-c); border-width: 2px; background: var(--ck-bg); }
  .mm-ck[data-pr]:not([aria-pressed="true"]):hover, .mm-td-ck[data-pr]:not([aria-pressed="true"]):hover { color: color-mix(in srgb, var(--ck-c) 45%, transparent); }
  .mm-ck[data-pr][aria-pressed="true"], .mm-td-ck[data-pr][aria-pressed="true"] { border-color: var(--ck-c); background: var(--ck-c); color: #fff; opacity: .82; }
  .mm-cp { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 7px; background: transparent; color: #b3a89c; cursor: pointer; opacity: .52; }
  .mm-cp:hover, .mm-cp.is-copied { opacity: 1; color: var(--mm-teal); background: rgba(35, 101, 95, .08); }
  .mm-cp svg { width: 14.5px; height: 14.5px; }
  .mm-pinbtn { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 7px; background: transparent; color: #b3a89c; cursor: pointer; opacity: 0; transition: opacity .14s, background .14s, color .14s; }
  .mm-paper:hover .mm-pinbtn, .mm-pinbtn:focus-visible { opacity: .68; }
  .mm-pinbtn:hover { opacity: 1 !important; color: #a87219; background: rgba(168, 122, 42, .12); }
  .mm-pinbtn[aria-pressed="true"] { opacity: 1 !important; color: #a87219; background: #faefd6; }
  .mm-pinbtn svg { width: 14.5px; height: 14.5px; }
  .mm-priobtn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 22px; min-width: 24px; padding: 0 5px; border: 0; border-radius: 999px; background: transparent; color: #b3a89c; font-size: 11.5px !important; font-weight: 800; cursor: pointer; opacity: 0; transition: opacity .14s, background .14s; }
  .mm-paper:hover .mm-priobtn, .mm-priobtn:focus-visible { opacity: .68; }
  .mm-priobtn:hover { opacity: 1 !important; color: var(--mm-ink); background: rgba(70, 51, 34, .08); }
  .mm-priobtn svg { width: 14px; height: 14px; }
  .mm-priobtn[data-pr] { opacity: 1 !important; padding: 0 7px; border: 1px solid color-mix(in srgb, var(--p-c) 28%, transparent); background: var(--p-bg); color: var(--p-c); }
  .mm-priobtn[data-pr="red"], .mm-td-prio.is-red { --p-c: #b93529; --p-bg: #fcebe9; }
  .mm-priobtn[data-pr="amber"], .mm-td-prio.is-amber { --p-c: #a8680d; --p-bg: #fcf1dc; }
  .mm-priobtn[data-pr="blue"], .mm-td-prio.is-blue { --p-c: #235c99; --p-bg: #e9f2fc; }
  .mm-priobtn[data-pr="green"], .mm-td-prio.is-green { --p-c: #1d6b4c; --p-bg: #e6f5ee; }
  .mm-pdot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; flex: 0 0 auto; }
  .mm-pop-dot { width: 13px; height: 13px; border-radius: 50%; box-sizing: border-box; justify-self: center; }
  .mm-pop-dot.is-red { background: #c83e31; box-shadow: 0 0 0 3px rgba(200, 62, 49, .16); }
  .mm-pop-dot.is-amber { background: #cf8518; box-shadow: 0 0 0 3px rgba(207, 133, 24, .18); }
  .mm-pop-dot.is-blue { background: #2b6cb0; box-shadow: 0 0 0 3px rgba(43, 108, 176, .16); }
  .mm-pop-dot.is-green { background: #237a57; box-shadow: 0 0 0 3px rgba(35, 122, 87, .16); }
  .mm-pop-dot.is-none { border: 1.8px solid #b9afa4; background: #fffdf8; }
  .mm-td-prio { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--p-c) 26%, transparent); background: var(--p-bg); color: var(--p-c); font-size: 11.5px; font-weight: 800; }
  .mm-td-pinpill { display: inline-flex; align-items: center; gap: 3px; padding: 2px 8px; border-radius: 999px; background: #faefd6; color: #9c6811; font-size: 11.5px; font-weight: 800; }
  .mm-td-pinpill svg { width: 12px; height: 12px; }
  .mm-grip { display: grid; place-items: center; width: 20px; height: 24px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: #c4b9ad; cursor: grab; touch-action: none; opacity: 0; transition: opacity .15s; }
  .mm-paper:hover .mm-grip, .mm-grip:focus-visible { opacity: 1; }
  .mm-grip:hover { color: var(--mm-ink); background: var(--mm-hover); }
  .mm-grip:active { cursor: grabbing; }
  @media (hover: none) { .mm-grip { opacity: .8; } .mm-cp { opacity: .8; } .mm-pinbtn { opacity: .68; } .mm-priobtn { opacity: .68; } }
  @media (max-width: 560px) { .mm-priobtn[data-pr] span { display: none; } .mm-priobtn[data-pr] { padding: 0 6px; } .mm-todo[data-pr] { padding-right: 84px; } }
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
  .mm-pop .mm-pop-h { margin: 0; padding: 4px 10px 2px; color: #8a7f74; font-size: 12px; font-weight: 700; }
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
    .mm-chip { max-width: calc(100% - 48px); }
    .mm-items { padding-bottom: 80px; }
    .mm-fold { padding: 11px 12px; }
    .mm-item { padding: 12px; }
    .mm-vers { grid-template-columns: 1fr; }
  }
  /* ---- 2026-12-17 阶段 401：三种笔记 ---- */
  .mm-doc.no-title > .mm-b:first-child::after { content: "标题"; position: absolute; left: 0; top: 4px; color: #c1b6aa; pointer-events: none; }
  .mm-doc.no-body > .mm-b:nth-child(2)::after { position: absolute; left: 0; top: 2px; color: #c1b6aa; pointer-events: none; }
  .mm-doc[data-kind="note"].no-body > .mm-b:nth-child(2)::after { content: "正文"; }
  .mm-doc[data-kind="prompt"].no-body > .mm-todo:nth-child(2)::after { content: "写一条 prompt，回车写下一条"; left: 32px; }
  .mm-doc[data-kind="class"].no-body > .mm-todo:nth-child(2)::after { content: "要讲的内容"; left: 32px; }
  .mm-doc.is-typing > .mm-b::after { display: none; }
  /* 普通笔记：大号标题，下面一条画出来的细线（不是内容里的一段） */
  .mm-doc[data-kind="note"] > .mm-h1:first-child { font-size: 29px; padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid rgba(70, 51, 34, .16); }
  .mm-doc[data-kind="prompt"] > .mm-h1:first-child, .mm-doc[data-kind="class"] > .mm-h1:first-child { font-size: 28px; margin-bottom: 4px; }
  .mm-doc u { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1.5px; }
  .mm-doc s { text-decoration: line-through; text-decoration-thickness: 1.5px; }
  .mm-doc u s, .mm-doc s u { text-decoration: underline line-through; }
  .mm-tools .mm-tu { text-decoration: underline; text-underline-offset: 3px; }
  .mm-tools .mm-ts { text-decoration: line-through; }
  /* 指定了第几周的班级小牌：两次课都写得下；窄的地方放到标题下面 */
  .mm-chip.is-week { max-width: min(440px, calc(100% - 60px)); }
  .mm-chip.is-week.is-none { background: #efe9e1; color: #7a6f65; border-color: rgba(70, 51, 34, .16); }
  .mm-chip .mm-nb { display: inline-block; white-space: nowrap; overflow: visible; }
  .mm-chip.is-below { height: auto; min-height: 24px; padding: 2px 10px; white-space: normal; text-align: left; line-height: 1.45; border-radius: 12px; }
  /* 新建的小菜单：电脑上挨着按钮，手机上从底部弹出 */
  .mm-pop.is-new { min-width: 300px; max-width: 340px; padding: 8px; }
  .mm-pop.is-new button { grid-template-columns: 34px minmax(0, 1fr); gap: 12px; padding: 10px; border-radius: 10px; }
  .mm-pop.is-new button > svg { width: 34px; height: 34px; padding: 7px; border-radius: 10px; background: #f6ecd6; color: #84601f; }
  .mm-pop.is-new button[data-pop="prompt"] > svg { background: #e4efeb; color: #23655f; }
  .mm-pop.is-new button[data-pop="note"] > svg { background: #efe9e1; color: #6d6259; }
  .mm-pop.is-new b { display: block; font-size: 15px; }
  .mm-pop.is-new small { display: block; color: #7a6f65; font-size: 12.5px; line-height: 1.5; }
  .mm-pop .mm-pop-note { max-width: 260px; margin: 0; padding: 8px 10px; font-weight: 700; }
  .mm-pop .mm-pop-note small { display: block; margin-top: 4px; color: #7a6f65; font-size: 12.5px; font-weight: 400; overflow-wrap: anywhere; }
  .mm-scrim { position: fixed; inset: 0; z-index: 59; background: rgba(32, 28, 24, .4); }
  .mm-scrim[hidden] { display: none; }
  @keyframes mm-sheet { from { transform: translateY(24px); } to { transform: none; } }   /* 只移位置，不从透明开始：动画万一不走，菜单也看得见 */
  @media (max-width: 760px) {
    .mm-pop.is-new { left: 0 !important; right: 0; top: auto !important; bottom: 0; width: 100%; max-width: none; box-sizing: border-box; padding: 10px 12px calc(16px + env(safe-area-inset-bottom, 0px)); border: 0; border-radius: 18px 18px 0 0; animation: mm-sheet .2s ease-out; }
    .mm-pop.is-new .mm-pop-h { padding: 6px 10px 8px; font-size: 13px; }
    .mm-pop.is-new button { padding: 13px 10px; }
    .mm-pop.is-new b { font-size: 16px; }
    .mm-pop.is-new small { font-size: 13px; }
  }
  /* ---- 单独上锁 ---- */
  .mm-lockbtn { flex: 0 0 auto; }
  .mm-lockbtn.is-open, .mm-lockbtn.is-shut { color: var(--mm-gold); background: rgba(168, 122, 42, .12); }
  .mm-item .mm-lk { color: var(--mm-gold); }
  .mm.is-shut .mm-tools [data-mm-cmd], .mm.is-shut .mm-tools [data-mm-menu="style"], .mm.is-shut .mm-tools [data-mm-menu="insert"] { opacity: .32; }
  .mm.is-veil .mm-body { visibility: hidden; }
  .mm-shut { display: grid; align-items: center; justify-items: center; min-height: 100%; box-sizing: border-box; padding: 28px 20px 90px; }
  .mm-shut[hidden] { display: none; }
  .mm-shut-card { display: grid; justify-items: center; width: min(380px, 100%); text-align: center; }
  .mm-shut-ic { display: grid; place-items: center; width: 66px; height: 66px; border-radius: 50%; background: #f6ecd6; color: var(--mm-gold); }
  .mm-shut-ic svg { width: 30px; height: 30px; }
  .mm-shut h2 { display: -webkit-box; overflow: hidden; -webkit-line-clamp: 3; -webkit-box-orient: vertical; margin: 16px 0 4px; font-size: 20px; line-height: 1.45; overflow-wrap: anywhere; }
  .mm-shut-note { margin: 0 0 20px; color: var(--mm-muted); font-size: 14px; }
  .mm-pin { position: relative; display: inline-flex; gap: 9px; }
  .mm-pin i { display: grid; place-items: center; width: 42px; height: 50px; box-sizing: border-box; border: 1.5px solid rgba(70, 51, 34, .24); border-radius: 10px; background: #fff; transition: border-color .12s; }
  .mm-pin[data-len="6"] { gap: 7px; }
  .mm-pin[data-len="6"] i { width: 38px; height: 46px; }
  .mm-pin i.is-on::after { content: ""; width: 11px; height: 11px; border-radius: 50%; background: #201c18; }
  .mm-pin i.is-at { border-color: #23655f; box-shadow: 0 0 0 3px rgba(35, 101, 95, .14); }
  .mm-pin input, .mm-dialog .mm-pin input { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; background: transparent; opacity: 0; font-size: 16px; cursor: pointer; }
  .mm-pin.is-off { opacity: .45; }
  .mm-pin.is-wrong { animation: mm-shake .42s ease; }
  .mm-pin.is-wrong i { border-color: #a4492d; }
  @keyframes mm-shake { 0%, 100% { transform: none; } 20%, 60% { transform: translateX(-9px); } 40%, 80% { transform: translateX(9px); } }
  .mm-pin-msg { min-height: 22px; margin: 12px 0 0; color: #a4492d; font-size: 14px; font-weight: 700; }
  .mm-pill { margin-top: 14px; padding: 6px 15px; border: 1px solid rgba(70, 51, 34, .18); border-radius: 999px; background: #fffdf8; color: var(--mm-muted, #7a6f65); font-size: 13.5px; font-weight: 700; cursor: pointer; }
  .mm-pill:hover { border-color: #23655f; color: #23655f; }
  .mm-lockform label { font-weight: 700; }
  .mm-dialog select, .mm-dialog .mm-lockform input { font-weight: 500; }
  .mm-seg { display: inline-flex; gap: 4px; margin: 14px 0 0; padding: 4px; border-radius: 11px; background: #f3ede3; }
  .mm-seg button { padding: 7px 16px; border: 0; border-radius: 8px; background: transparent; color: #6d6259; font: 700 14px/1.3 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; cursor: pointer; }
  .mm-seg button[aria-pressed="true"] { background: #fffdf8; color: #23655f; box-shadow: 0 1px 4px rgba(53, 38, 24, .16); }
  .mm-pins { display: grid; gap: 4px; }
  .mm-pins label > span:first-child, .mm-pin-row > span:first-child { display: block; margin-bottom: 7px; }
  .mm-warnline { margin: 10px 0 0; padding: 9px 12px; border-radius: 9px; background: #f6ecd6; color: #5c4512; font-size: 13.5px; line-height: 1.6; }
  .mm-lab { margin: 14px 0 6px; font-weight: 700; }
  .mm-lab + .mm-seg { margin-top: 0; }
  .mm-checks { display: grid; gap: 6px; max-height: 34vh; overflow: auto; }
  .mm-dialog label.mm-check { display: flex; align-items: center; gap: 12px; margin: 0; padding: 9px 12px; border: 1px solid rgba(70, 51, 34, .14); border-radius: 12px; background: #fffdf8; font-weight: 400; cursor: pointer; }
  .mm-check i { flex: 0 0 auto; align-self: stretch; width: 5px; border-radius: 4px; background: var(--c); }
  .mm-dialog .mm-check input { flex: 0 0 auto; width: 18px; height: 18px; margin: 0; accent-color: #23655f; }
  .mm-check b { display: block; font-size: 15px; }
  .mm-check small { display: block; color: #7a6f65; font-size: 13px; line-height: 1.5; }
  .mm-check.is-none { opacity: .62; cursor: default; }
  .mm-check.is-none i { background: #d8cfc3; }
  .mm-class[aria-pressed="true"] { border-color: var(--c); background: #fbf6ea; box-shadow: 0 0 0 1.5px var(--c); }
  .mm-after { margin: 14px 0 0; }
  .mm-after[hidden] { display: none; }
  .mm-quick + label { margin-top: 12px; }
  /* 编辑区不太宽（平板横着、小笔记本）：工具挤一挤，“更多”不用往右滑就看得见 */
  .mm-edit { container-type: inline-size; }
  @container (min-width: 560px) and (max-width: 700px) {
    .mm-tools { gap: 0; }
    .mm-tools .mm-iconbtn { min-width: 32px; padding: 0 5px; }
    .mm-tools .mm-sep { margin: 0 3px; }
    .mm-tools [data-mm-menu="insert"] span { display: none; }
  }
  @media (max-width: 760px) {
    .mm-doc[data-kind="note"] > .mm-h1:first-child { font-size: 26px; }
    .mm-doc[data-kind="prompt"] > .mm-h1:first-child, .mm-doc[data-kind="class"] > .mm-h1:first-child { font-size: 25px; }
    .mm-dialog:has(.mm-lockform) { margin-top: 14px; }   /* 手机上输密码的框靠上，键盘弹出来不挡 */
    .mm-shut { align-items: start; padding-top: 11vh; }
    .mm-lockbtn { min-width: 38px; height: 38px; }
    .mm-pin[data-len="6"] { gap: 6px; }
  }
  @media (prefers-reduced-motion: reduce) { .mm-pin.is-wrong, .mm-pop.is-new { animation: none; } }
  @media (min-width: 761px) { .mm-edit .mm-back { display: none; } }
  @media (prefers-reduced-motion: reduce) { .mm-ck, .mm-grip, .mm-donebar::before { transition: none; } .mm-b.is-flash { animation: none; } }
  /* ---- 2026-12-23 阶段 422：笔记自定义标签与标签查找 ＋ 待办事项工作区 ---- */
  .mm-fold.is-todos svg { color: var(--mm-teal); }
  .mm-fold.is-todos .mm-td-badge { padding: 1px 7px; border-radius: 999px; background: rgba(35, 101, 95, .14); color: var(--mm-teal); font-weight: 800; font-size: 12px; }
  .mm-fold.is-todos .mm-td-badge.is-due { background: #f5e3dc; color: #a4492d; }
  .mm-fold.is-todos[aria-current="true"] .mm-td-badge { background: rgba(79, 59, 15, .15); color: var(--mm-sel-ink); }
  .mm-side-tags-head { display: flex; align-items: center; justify-content: space-between; margin: 10px 10px 4px; color: var(--mm-muted); font-size: 12px; font-weight: 700; letter-spacing: .08em; }
  .mm-side-tags-clear { padding: 1px 7px; border: 0; border-radius: 999px; background: rgba(164, 73, 45, .12); color: #a4492d; font-size: 11.5px; font-weight: 700; cursor: pointer; letter-spacing: 0; }
  .mm-side-cacts { display: inline-flex; align-items: center; gap: 4px; }
  .mm-side-cset { padding: 1px 7px; border: 0; border-radius: 999px; background: rgba(35, 101, 95, .11); color: var(--mm-teal); font-size: 11.5px; font-weight: 700; cursor: pointer; letter-spacing: 0; }
  .mm-side-cset:hover { background: rgba(35, 101, 95, .19); }
  /* ---- 2027-01-02 阶段 449：访达风格（macOS Finder）笔记颜色标签 ---- */
  .mm-side-colors { display: grid; gap: 1px; padding: 1px 4px 4px; }
  .mm-scolor { display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; align-items: center; gap: 7px; width: 100%; padding: 5px 10px; border: 0; border-radius: 8px; background: transparent; text-align: left; font-size: 13.5px; color: var(--mm-ink); cursor: pointer; transition: background .12s; }
  .mm-scolor:hover { background: var(--mm-hover); }
  .mm-scolor[aria-pressed="true"] { background: var(--mm-sel); color: var(--mm-sel-ink); font-weight: 750; }
  .mm-scolor-dot { width: 11px; height: 11px; border-radius: 50%; background: var(--fc); box-shadow: inset 0 1px 1px rgba(255, 255, 255, .38), 0 0 0 1px rgba(0, 0, 0, .09); justify-self: center; }
  .mm-scolor-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: flex; align-items: baseline; gap: 5px; }
  .mm-scolor-name em { font-style: normal; font-size: 11px; color: var(--mm-muted); font-weight: 500; }
  .mm-scolor small { color: var(--mm-muted); font-size: 12px; font-variant-numeric: tabular-nums; }
  .mm-item[data-mcolor] { background: var(--mc-tint); box-shadow: inset 3.5px 0 0 var(--mc-dot); padding-left: 14px; margin-bottom: 3px; }
  .mm-item[data-mcolor]:hover { background: color-mix(in srgb, var(--mc-dot) 11%, #fffdf8); }
  .mm-item[data-mcolor][aria-current="true"] { background: var(--mm-sel); box-shadow: inset 4px 0 0 var(--mc-dot); }
  .mm-item[data-mcolor]::before, .mm-item[data-mcolor] + .mm-item::before { display: none; }
  .mm-item-cbtn { margin-left: auto; flex: 0 0 auto; display: inline-flex; align-items: center; gap: 5px; padding: 2px 5px; margin-right: -3px; border-radius: 999px; cursor: pointer; transition: background .12s, transform .1s; }
  .mm-item-cbtn:hover { background: rgba(70, 51, 34, .09); transform: scale(1.05); }
  .mm-cdot-empty { width: 11px; height: 11px; box-sizing: border-box; border-radius: 50%; border: 1.4px dashed rgba(122, 111, 101, .55); opacity: 0; transition: opacity .14s; }
  .mm-item:hover .mm-cdot-empty, .mm-item[aria-current="true"] .mm-cdot-empty { opacity: .72; }
  @media (hover: none) { .mm-cdot-empty { opacity: .42; } }
  .mm-cdots { display: inline-flex; align-items: center; }
  .mm-cdots i { width: 11.5px; height: 11.5px; border-radius: 50%; background: var(--cd); box-sizing: border-box; box-shadow: 0 0 0 1.6px #fffdf8, inset 0 1px 1px rgba(255, 255, 255, .36), 0 1px 2px rgba(0, 0, 0, .14); }
  .mm-item[aria-current="true"] .mm-cdots i { box-shadow: 0 0 0 1.6px var(--mm-sel), inset 0 1px 1px rgba(255, 255, 255, .36); }
  .mm-cdots i + i { margin-left: -3.5px; }
  .mm-cpill { max-width: 84px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 6.5px; border-radius: 999px; background: var(--mc-bg); color: var(--mc-ink); border: 1px solid color-mix(in srgb, var(--mc-dot) 26%, transparent); font-size: 11px; font-weight: 800; line-height: 1.35; letter-spacing: .01em; }
  .mm-item[aria-current="true"] .mm-cpill { background: rgba(255, 253, 248, .86); }
  .mm-tf-cpill { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px; border: 1px solid color-mix(in srgb, var(--fc) 32%, transparent); border-radius: 999px; background: var(--fc-bg); color: var(--fc-ink); font-size: 12px; font-weight: 800; cursor: pointer; }
  .mm-tf-cpill i { width: 8.5px; height: 8.5px; border-radius: 50%; background: var(--fc); flex: 0 0 auto; }
  .mm-cbtn-ring { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; }
  .mm-cbtn-ring .mm-cdots i { width: 12px; height: 12px; }
  .mm-cbtn-empty { width: 15px; height: 15px; border-radius: 50%; box-sizing: border-box; background: conic-gradient(#e5483b 0 52deg, #ef871d 52deg 104deg, #e0af14 104deg 156deg, #2ea853 156deg 208deg, #2b79ef 208deg 260deg, #9850db 260deg 312deg, #8c857c 312deg 360deg); -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.4px)); mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.4px)); opacity: .88; }
  .mm-tagcolor { display: inline-flex; align-items: center; border-radius: 999px; background: var(--fc-bg); border: 1px solid color-mix(in srgb, var(--fc) 28%, transparent); color: var(--fc-ink); font-size: 12.5px; font-weight: 750; overflow: hidden; }
  .mm-tagcolor-go { display: inline-flex; align-items: center; gap: 5px; padding: 2px 7px 2px 9px; border: 0; background: transparent; color: inherit; cursor: pointer; }
  .mm-tagcolor-go:hover { background: color-mix(in srgb, var(--fc) 11%, transparent); }
  .mm-tagcolor-go i { width: 9px; height: 9px; border-radius: 50%; background: var(--fc); box-shadow: inset 0 1px 1px rgba(255, 255, 255, .36); }
  .mm-tagcolor-x { padding: 2px 8px 2px 3px; border: 0; background: transparent; color: color-mix(in srgb, var(--fc-ink) 68%, transparent); font-size: 14px; line-height: 1; cursor: pointer; }
  .mm-tagcolor-x:hover { color: #a4492d; background: rgba(164, 73, 45, .12); }
  .mm-tagcadd { display: inline-flex; align-items: center; gap: 5px; padding: 2px 10px; border: 1px dashed rgba(122, 111, 101, .42); border-radius: 999px; background: transparent; color: var(--mm-muted); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .mm-tagcadd:hover { border-color: var(--mm-teal); color: var(--mm-teal); background: rgba(35, 101, 95, .06); }
  .mm-tagcadd .mm-cbtn-empty { width: 12px; height: 12px; }
  /* 访达风格 7 色水平圆点菜单条 */
  .mm-fc-box { padding: 6px 10px 7px; }
  .mm-fc-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 7px; font-size: 12px; }
  .mm-fc-title { color: #8a7f74; font-weight: 700; }
  .mm-fc-hint { color: #4b4239; font-weight: 700; max-width: 175px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mm-fc-dots { display: flex; align-items: center; justify-content: space-between; gap: 5px; }
  .mm-pop button.mm-fc-dot { display: grid !important; grid-template-columns: 1fr !important; place-items: center; width: 24px; height: 24px; padding: 0; border-radius: 50%; border: 0; background: transparent; cursor: pointer; transition: transform .12s, background .12s; }
  .mm-pop button.mm-fc-dot:hover, .mm-pop button.mm-fc-dot:focus-visible { transform: scale(1.16); background: rgba(70, 51, 34, .07); }
  .mm-fc-dot i { display: grid; place-items: center; width: 17px; height: 17px; border-radius: 50%; background: var(--fc); color: #fff; font: 900 10.5px/1 -apple-system, BlinkMacSystemFont, sans-serif; font-style: normal; box-shadow: inset 0 1px 1.5px rgba(255, 255, 255, .4), 0 1px 2px rgba(0, 0, 0, .16); transition: box-shadow .12s; }
  .mm-fc-dot.is-on i { box-shadow: 0 0 0 2.5px var(--fc-r, rgba(35, 101, 95, .25)), inset 0 1px 1.5px rgba(255, 255, 255, .4); }
  .mm-fc-dot.is-clear i { background: #fffdf8; border: 1.6px solid #b5aaa0; color: #8a7f74; box-shadow: none; position: relative; }
  .mm-fc-dot.is-clear i::after { content: ""; width: 11px; height: 1.5px; background: #b5aaa0; transform: rotate(-45deg); border-radius: 1px; }
  .mm-fc-dot.is-clear.is-on i { border-color: var(--mm-teal); }
  .mm-cnames-grid { display: grid; gap: 9px; margin: 10px 0 4px; max-height: 54vh; overflow: auto; padding-right: 2px; }
  .mm-cname-row { display: grid; grid-template-columns: 76px minmax(0, 1fr); align-items: center; gap: 10px; }
  .mm-cname-lbl { display: inline-flex; align-items: center; gap: 7px; font-size: 13.5px; font-weight: 750; color: var(--mm-ink); }
  .mm-cname-lbl i { width: 13px; height: 13px; border-radius: 50%; background: var(--fc); box-shadow: inset 0 1px 1px rgba(255, 255, 255, .38), 0 1px 2px rgba(0, 0, 0, .14); flex: 0 0 auto; }
  .mm-dialog .mm-cname-row input[type=text] { margin-top: 0; padding: 7px 10px; font-size: 13.5px; }
  .mm-side-tags { display: flex; flex-wrap: wrap; gap: 5px; padding: 2px 8px 6px; }
  .mm-stag { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; padding: 4px 9px; border: 1px solid rgba(70, 51, 34, .13); border-radius: 999px; background: rgba(255, 255, 255, .72); color: #3d352e; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: background .12s, border-color .12s; }
  .mm-stag:hover { background: #fffdf8; border-color: rgba(35, 101, 95, .45); color: var(--mm-teal); }
  .mm-stag[aria-pressed="true"] { background: var(--mm-teal); border-color: var(--mm-teal); color: #fff; font-weight: 700; }
  .mm-stag span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mm-stag small { opacity: .72; font-size: 11px; font-variant-numeric: tabular-nums; }
  .mm-side-tag-empty { margin: 0; padding: 2px 10px 6px; color: var(--mm-muted); font-size: 12px; line-height: 1.5; }
  /* 中栏标签筛选条与列表项标签 */
  .mm-tagfilter { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 4px 6px 8px; padding: 8px 10px; border-radius: 10px; background: #eef5f2; border: 1px solid rgba(35, 101, 95, .2); font-size: 12.5px; }
  .mm-tagfilter-lbl { color: #1f5a50; font-weight: 700; }
  .mm-tf-pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border: 0; border-radius: 999px; background: var(--mm-teal); color: #fff; font-size: 12px; font-weight: 700; cursor: pointer; }
  .mm-tf-pill.is-add { background: #fffdf8; border: 1px dashed rgba(35, 101, 95, .38); color: var(--mm-teal); font-weight: 600; }
  .mm-tf-clear { margin-left: auto; padding: 2px 8px; border: 0; border-radius: 6px; background: transparent; color: #7a6f65; font-size: 12px; font-weight: 700; cursor: pointer; }
  .mm-tf-clear:hover { color: #a4492d; background: rgba(164, 73, 45, .08); }
  .mm-qf-tags { display: flex; align-items: center; gap: 5px; overflow-x: auto; scrollbar-width: none; padding: 4px 6px 6px; }
  .mm-qf-tags::-webkit-scrollbar { display: none; }
  .mm-qtag { flex: 0 0 auto; padding: 3px 9px; border: 1px solid var(--mm-line); border-radius: 999px; background: #faf6ee; color: #5b5047; font-size: 12px; font-weight: 600; cursor: pointer; }
  .mm-qtag:hover { border-color: var(--mm-teal); color: var(--mm-teal); background: #eef5f2; }
  .mm-item-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
  .mm-itag { display: inline-block; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 7px; border-radius: 999px; background: rgba(35, 101, 95, .1); color: var(--mm-teal); font-size: 11.5px; font-weight: 700; }
  .mm-item[aria-current="true"] .mm-itag { background: rgba(255, 253, 248, .78); color: #1f5a50; }
  /* 笔记编辑区顶部标签栏 */
  .mm-tagbar { position: relative; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px; margin: -2px 0 14px; }
  .mm-tagbar[hidden] { display: none; }
  .mm-tagchip { display: inline-flex; align-items: center; border-radius: 999px; background: #eef5f2; border: 1px solid rgba(35, 101, 95, .24); color: #1e5950; font-size: 12.5px; font-weight: 700; overflow: hidden; }
  .mm-tagchip-go { padding: 2px 8px 2px 10px; border: 0; background: transparent; color: inherit; cursor: pointer; }
  .mm-tagchip-go:hover { background: rgba(35, 101, 95, .1); text-decoration: underline; }
  .mm-tagchip-x { padding: 2px 8px 2px 3px; border: 0; background: transparent; color: rgba(30, 89, 80, .65); font-size: 14px; line-height: 1; cursor: pointer; }
  .mm-tagchip-x:hover { color: #a4492d; background: rgba(164, 73, 45, .1); }
  .mm-tagadd { display: inline-flex; align-items: center; gap: 4px; padding: 2px 10px; border: 1px dashed rgba(122, 111, 101, .42); border-radius: 999px; background: transparent; color: var(--mm-muted); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .mm-tagadd:hover { border-color: var(--mm-teal); color: var(--mm-teal); background: rgba(35, 101, 95, .06); }
  .mm-tagadd svg { width: 13px; height: 13px; }
  .mm-tagin-wrap { position: relative; display: inline-flex; align-items: center; gap: 4px; }
  .mm-tagin { width: 152px; height: 26px; padding: 0 10px; border: 1.5px solid var(--mm-teal); border-radius: 999px; background: #fff; color: var(--mm-ink); font-size: 12.5px; outline: none; box-shadow: 0 0 0 3px rgba(35, 101, 95, .12); }
  .mm-tag-suggest { position: absolute; left: 50%; transform: translateX(-50%); top: calc(100% + 6px); z-index: 25; min-width: 220px; max-width: min(300px, 86vw); max-height: 210px; overflow: auto; padding: 7px 8px; border: 1px solid var(--mm-line); border-radius: 11px; background: #fffdf8; box-shadow: 0 12px 28px rgba(53, 38, 24, .16); display: flex; flex-wrap: wrap; gap: 5px; }
  .mm-tagbar:has(.mm-tagchip) .mm-tag-suggest { left: auto; right: 0; transform: none; }
  .mm-tag-suggest[hidden] { display: none; }
  .mm-tag-sug-h { flex: 1 1 100%; margin: 0 2px 2px; color: var(--mm-muted); font-size: 11.5px; font-weight: 700; }
  .mm-tag-sug { padding: 3px 9px; border: 1px solid var(--mm-line); border-radius: 999px; background: #faf6ee; color: #201c18; font-size: 12px; font-weight: 600; cursor: pointer; }
  .mm-tag-sug:hover { border-color: var(--mm-teal); background: #eef5f2; color: var(--mm-teal); }
  /* ---- 待办事项工作区（中栏分类卡片 ＋ 右栏主面板） ---- */
  .mm.is-todos .mm-tb, .mm.is-todos .mm-sbar, .mm.is-todos .mm-notice, .mm.is-todos .mm-size, .mm.is-todos .mm-body { display: none !important; }
  .mm-tboard { display: none; flex-direction: column; flex: 1; min-width: 0; min-height: 0; background: #fbf8f2; }
  .mm.is-todos .mm-tboard { display: flex; }
  .mm-td-cats { display: grid; gap: 6px; padding: 6px 4px 12px; }
  .mm-td-cat { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; border: 1px solid rgba(70, 51, 34, .1); border-radius: 12px; background: #fffdf8; text-align: left; cursor: pointer; transition: border-color .14s, background .14s, transform .1s; }
  .mm-td-cat:hover { border-color: rgba(35, 101, 95, .36); background: #fdfaf2; }
  .mm-td-cat[aria-current="true"] { background: var(--mm-sel); border-color: rgba(168, 122, 42, .42); }
  .mm-td-cat-ico { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; background: #e6f0ed; color: var(--mm-teal); }
  .mm-td-cat-ico.is-today { background: #f6e7df; color: #a4492d; }
  .mm-td-cat-ico.is-star { background: #f6ecd6; color: #a87a2a; }
  .mm-td-cat-ico.is-notes { background: #e9eef5; color: #3a5779; }
  .mm-td-cat-ico.is-done { background: #ece7df; color: #6d6259; }
  .mm-td-cat-txt b { display: block; font-size: 14.5px; }
  .mm-td-cat-txt small { display: block; color: var(--mm-muted); font-size: 12px; margin-top: 1px; }
  .mm-td-cat-num { font-size: 16px; font-weight: 800; color: var(--mm-ink); font-variant-numeric: tabular-nums; }
  .mm-td-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 22px; border-bottom: 1px solid var(--mm-line); background: rgba(255, 253, 248, .96); }
  .mm-td-head { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .mm-td-head h2 { margin: 0; font-size: 20px; font-weight: 800; white-space: nowrap; }
  .mm-td-weekpill { padding: 3px 10px; border-radius: 999px; background: #f6ecd6; color: #84601f; font-size: 12px; font-weight: 700; white-space: nowrap; }
  .mm-td-ctrls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .mm-td-search { height: 32px; width: 170px; padding: 0 10px; border: 1px solid var(--mm-line); border-radius: 9px; background: #fff; font: inherit; font-size: 13.5px; }
  .mm-td-search:focus { outline: none; border-color: var(--mm-teal); box-shadow: 0 0 0 3px rgba(35, 101, 95, .12); }
  .mm-td-sort { height: 32px; padding: 0 9px; border: 1px solid var(--mm-line); border-radius: 9px; background: #fff; font: inherit; font-size: 13px; color: var(--mm-ink); }
  .mm-td-clearbtn { height: 32px; padding: 0 11px; border: 1px solid rgba(164, 73, 45, .3); border-radius: 9px; background: #fffdf8; color: #a4492d; font-size: 12.5px; font-weight: 700; cursor: pointer; }
  .mm-td-clearbtn:hover { background: #f9ebe6; }
  .mm-td-scroll { flex: 1; min-height: 0; overflow: auto; padding: 18px 24px 100px; }
  .mm-td-inner { max-width: 780px; margin: 0 auto; }
  .mm-td-composer { margin-bottom: 18px; padding: 14px 16px; border-radius: 16px; background: #fffdf8; border: 1.5px solid rgba(35, 101, 95, .24); box-shadow: 0 8px 22px rgba(53, 38, 24, .06); }
  .mm-td-addrow { display: flex; align-items: center; gap: 10px; }
  .mm-td-addrow > input { flex: 1; min-width: 0; height: 38px; padding: 0 12px; border: 1px solid rgba(70, 51, 34, .16); border-radius: 10px; background: #fff; font: inherit; font-size: 15px; }
  .mm-td-addrow > input:focus { outline: none; border-color: var(--mm-teal); box-shadow: 0 0 0 3px rgba(35, 101, 95, .12); }
  .mm-td-addbtn { height: 38px; padding: 0 18px; border: 0; border-radius: 10px; background: var(--mm-teal); color: #fff; font-weight: 800; font-size: 14px; cursor: pointer; white-space: nowrap; }
  .mm-td-addbtn:hover { filter: brightness(1.06); }
  .mm-td-quickrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 10px; font-size: 12.5px; }
  .mm-td-qpill { padding: 4px 10px; border: 1px solid rgba(70, 51, 34, .15); border-radius: 999px; background: #faf6ee; color: #544a41; font-size: 12px; font-weight: 700; cursor: pointer; }
  .mm-td-qpill:hover { border-color: var(--mm-teal); color: var(--mm-teal); }
  .mm-td-qpill[aria-pressed="true"] { background: #e4efeb; border-color: var(--mm-teal); color: var(--mm-teal); }
  .mm-td-qpill.is-star[aria-pressed="true"] { background: #f8edd4; border-color: #c28e2c; color: #8c5f0d; }
  .mm-td-datein, .mm-td-miniin { height: 28px; padding: 0 9px; border: 1px solid rgba(70, 51, 34, .16); border-radius: 8px; background: #fff; font: inherit; font-size: 12px; color: var(--mm-ink); }
  .mm-td-miniin { width: 118px; }
  .mm-td-miniin.is-note { flex: 1; min-width: 140px; }
  .mm-td-group { margin-bottom: 16px; }
  .mm-td-gh { display: flex; align-items: center; justify-content: space-between; margin: 0 4px 8px; color: var(--mm-muted); font-size: 12.5px; font-weight: 800; letter-spacing: .05em; }
  .mm-td-gh.is-overdue { color: #a4492d; }
  .mm-td-gh.is-today { color: var(--mm-teal); }
  .mm-td-list { display: grid; gap: 8px; }
  .mm-td-card { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: flex-start; gap: 10px; padding: 12px 14px; border-radius: 13px; background: #fffdf8; border: 1px solid rgba(70, 51, 34, .12); box-shadow: 0 2px 6px rgba(53, 38, 24, .03); transition: border-color .14s, background .14s; }
  .mm-td-card:hover { border-color: rgba(35, 101, 95, .34); }
  .mm-td-card.is-star { border-left: 3.5px solid #cf962a; }
  .mm-td-card.is-done { opacity: .72; background: #f8f4ec; }
  .mm-td-ck { display: grid; place-items: center; width: 22px; height: 22px; margin-top: 1px; padding: 0; border: 1.8px solid #b5aaa0; border-radius: 50%; background: #fff; color: transparent; cursor: pointer; transition: background .14s, border-color .14s; }
  .mm-td-ck svg { width: 13px; height: 13px; stroke-width: 2.6; }
  .mm-td-ck:hover { border-color: var(--mm-teal); color: rgba(35, 101, 95, .35); }
  .mm-td-ck[aria-pressed="true"] { background: var(--mm-teal); border-color: var(--mm-teal); color: #fff; }
  .mm-td-title { font-size: 15px; font-weight: 650; line-height: 1.48; color: var(--mm-ink); word-break: break-word; }
  .mm-td-card.is-done .mm-td-title { text-decoration: line-through; color: #857a6f; }
  .mm-td-sub { margin: 3px 0 0; color: var(--mm-muted); font-size: 13px; line-height: 1.5; white-space: pre-wrap; }
  .mm-td-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; }
  .mm-td-due { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: #f4efe5; color: #5f5348; font-size: 11.5px; font-weight: 700; border: 0; cursor: pointer; }
  .mm-td-due.is-overdue { background: #fbe8e4; color: #a43b2b; }
  .mm-td-due.is-today { background: #e4f2ed; color: #1c6258; }
  .mm-td-tag { padding: 2px 8px; border: 0; border-radius: 999px; background: rgba(35, 101, 95, .1); color: var(--mm-teal); font-size: 11.5px; font-weight: 700; cursor: pointer; }
  .mm-td-tag:hover { background: rgba(35, 101, 95, .18); }
  .mm-td-link { display: inline-flex; align-items: center; gap: 4px; padding: 2px 9px; border: 1px solid rgba(168, 122, 42, .32); border-radius: 999px; background: #fbf5e6; color: #7b5714; font-size: 11.5px; font-weight: 700; cursor: pointer; max-width: 240px; }
  .mm-td-link span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mm-td-link:hover { border-color: #a87a2a; background: #f7ebd0; }
  .mm-td-acts { display: inline-flex; align-items: center; gap: 2px; }
  .mm-td-actbtn { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 7px; background: transparent; color: #a69b90; cursor: pointer; }
  .mm-td-actbtn:hover { background: var(--mm-hover); color: var(--mm-ink); }
  .mm-td-actbtn.is-starred { color: #cf9222; }
  .mm-td-actbtn.is-del:hover { color: #a4492d; background: rgba(164, 73, 45, .1); }
  .mm-td-actbtn svg { width: 15px; height: 15px; }
  .mm-td-editbox { display: grid; gap: 8px; grid-column: 2 / -1; padding-top: 2px; }
  .mm-td-editbox input[type="text"], .mm-td-editbox textarea { width: 100%; box-sizing: border-box; padding: 7px 10px; border: 1px solid rgba(35, 101, 95, .35); border-radius: 8px; background: #fff; font: inherit; font-size: 14px; }
  .mm-td-editrow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .mm-td-foldDone { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border: 1px solid var(--mm-line); border-radius: 999px; background: #f1ebe2; color: #6b6056; font-size: 12.5px; font-weight: 700; cursor: pointer; margin-bottom: 8px; }
  .mm-td-empty { padding: 36px 20px; text-align: center; color: var(--mm-muted); border: 1.5px dashed rgba(70, 51, 34, .14); border-radius: 16px; background: rgba(255, 253, 248, .65); }
  .mm-td-empty b { display: block; margin-bottom: 4px; color: var(--mm-ink); font-size: 15.5px; }
  .mm-td-notebar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 14px; padding: 10px 14px; border-radius: 12px; background: #eef3f8; border: 1px solid rgba(58, 87, 121, .2); color: #2b4462; font-size: 13px; }
  @media (max-width: 760px) {
    .mm-td-top { padding: 10px 12px; }
    .mm-td-scroll { padding: 12px 12px 90px; }
    .mm-td-search { width: 128px; }
    .mm-td-addrow { flex-wrap: wrap; }
    .mm-td-addbtn { width: 100%; }
  }
  /* ---- 2026-12-23 阶段 429：云间笔记定制日期选择日历浮窗 ＋ 超链接页内弹出预览窗口 ---- */
  .mm-dp-wrap { display: inline-flex; align-items: stretch; border: 1px solid rgba(70, 51, 34, .16); border-radius: 999px; background: #faf6ee; color: #544a41; transition: border-color .14s, background .14s, box-shadow .14s; vertical-align: middle; }
  .mm-dp-wrap:hover { border-color: rgba(35, 101, 95, .45); background: #fffdf8; }
  .mm-dp-wrap.is-open { border-color: var(--mm-teal, #23655f); background: #fffdf8; box-shadow: 0 0 0 3px rgba(35, 101, 95, .14); }
  .mm-dp-wrap.has-val { border-color: rgba(35, 101, 95, .36); background: #eaf3f0; color: #1b5a53; }
  .mm-dp-btn { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border: 0; border-radius: 999px; background: transparent; color: inherit; font: 700 12px/1 var(--mm-font, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif); cursor: pointer; white-space: nowrap; }
  .mm-dp-wrap.has-val:has(.mm-dp-clear:not([hidden])) .mm-dp-btn { padding-right: 5px; border-radius: 999px 0 0 999px; }
  .mm-dp-ico { display: inline-grid; place-items: center; color: var(--mm-teal, #23655f); opacity: .88; }
  .mm-dp-ico svg { width: 13.5px; height: 13.5px; }
  .mm-dp-txt { font-variant-numeric: tabular-nums; }
  .mm-dp-caret { display: inline-grid; place-items: center; opacity: .56; margin-left: -1px; transition: transform .16s; }
  .mm-dp-caret svg { width: 12px; height: 12px; }
  .mm-dp-wrap.is-open .mm-dp-caret { transform: rotate(180deg); opacity: .88; }
  .mm-dp-clear { display: inline-grid; place-items: center; width: 24px; padding: 0 4px 0 2px; border: 0; border-left: 1px solid rgba(35, 101, 95, .18); border-radius: 0 999px 999px 0; background: transparent; color: rgba(27, 90, 83, .72); cursor: pointer; }
  .mm-dp-clear[hidden] { display: none; }
  .mm-dp-clear svg { width: 12px; height: 12px; stroke-width: 2.2; }
  .mm-dp-clear:hover { background: rgba(164, 73, 45, .12); color: #a4492d; }
  .mm-dp-wrap.is-edit { border-radius: 9px; background: #fff; height: 30px; align-items: center; }
  .mm-dp-wrap.is-edit.has-val { background: #eef6f3; }
  .mm-dp-wrap.is-edit .mm-dp-btn { height: 28px; font-size: 12.5px; border-radius: 9px; }
  .mm-dp-wrap.is-block { display: flex; width: 100%; margin-top: 5px; border-radius: 10px; border-width: 1.5px; background: #fffdf9; }
  .mm-dp-wrap.is-block.has-val { background: #f3f9f7; border-color: rgba(35, 101, 95, .36); }
  .mm-dp-wrap.is-block .mm-dp-btn { flex: 1; min-width: 0; height: 38px; padding: 0 12px; font-size: 14px; font-weight: 700; border-radius: 10px; justify-content: flex-start; }
  .mm-dp-wrap.is-block .mm-dp-caret { margin-left: auto; }
  .mm-dp-wrap.is-block .mm-dp-clear { width: 34px; border-radius: 0 9px 9px 0; }
  .mm-dlg-field { margin: 10px 0 0; }
  .mm-dlg-lbl { display: block; font-weight: 700; color: #201c18; }
  .mm-td-edit-due { display: inline-flex; align-items: center; gap: 6px; }
  .mm-td-edit-lbl { font-size: 12px; color: var(--mm-muted); font-weight: 700; }

  /* 定制日历浮窗 */
  .mm-cal-pop { position: fixed; z-index: 95; width: 314px; max-width: calc(100vw - 16px); border: 1px solid rgba(70, 51, 34, .16); border-radius: 16px; background: #fffdf9;
    box-shadow: 0 22px 50px rgba(46, 33, 19, .2), 0 4px 14px rgba(46, 33, 19, .08), inset 0 1px 0 #fff; color: #201c18;
    font: 13.5px/1.4 -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; user-select: none; -webkit-user-select: none; overflow: hidden;
    animation: mm-cal-in .15s cubic-bezier(.18, .88, .28, 1); transform-origin: var(--cal-ox, 28px) var(--cal-oy, 0px); }
  .mm-cal-pop[hidden] { display: none; }
  @keyframes mm-cal-in { from { opacity: 0; transform: scale(.96) translateY(var(--cal-dy, -4px)); } to { opacity: 1; transform: none; } }
  .mm-cal-shorts { display: flex; align-items: center; gap: 5px; padding: 9px 10px 8px; background: linear-gradient(180deg, #f8f2e6, #fdfaf3); border-bottom: 1px solid rgba(70, 51, 34, .09); overflow-x: auto; scrollbar-width: none; }
  .mm-cal-shorts::-webkit-scrollbar { display: none; }
  .mm-cal-short { flex: 0 0 auto; padding: 4px 9.5px; border: 1px solid rgba(70, 51, 34, .13); border-radius: 999px; background: #fffdf9; color: #54493f; font: 700 11.5px/1.25 inherit; cursor: pointer; transition: all .12s; }
  .mm-cal-short:hover { border-color: rgba(35, 101, 95, .45); color: #23655f; background: #f2f8f6; }
  .mm-cal-short.is-on { border-color: #23655f; background: #23655f; color: #fff; box-shadow: 0 2px 6px rgba(35, 101, 95, .24); }
  .mm-cal-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 10px 11px 6px; }
  .mm-cal-head-l { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .mm-cal-ym { display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; margin-left: -4px; border: 1px solid transparent; border-radius: 9px; background: transparent; color: #201c18; font: 800 15.5px/1.2 inherit; letter-spacing: .01em; cursor: pointer; font-variant-numeric: tabular-nums; transition: background .12s, border-color .12s; }
  .mm-cal-ym:hover { background: #f5eee2; }
  .mm-cal-ym.is-open { background: #eaf3f0; border-color: rgba(35, 101, 95, .28); color: #1d5a53; }
  .mm-cal-ym svg { width: 13px; height: 13px; opacity: .62; transition: transform .16s; }
  .mm-cal-ym.is-open svg { transform: rotate(180deg); opacity: .95; }
  .mm-cal-term { padding: 2px 7px; border-radius: 999px; background: #f6ecd6; color: #84601f; font-size: 11px; font-weight: 700; white-space: nowrap; }
  .mm-cal-nav { display: inline-flex; align-items: center; gap: 3px; flex: 0 0 auto; }
  .mm-cal-navbtn { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 1px solid rgba(70, 51, 34, .11); border-radius: 8px; background: #fffdf9; color: #5c5147; cursor: pointer; transition: all .12s; }
  .mm-cal-navbtn:hover { background: #f3ece0; border-color: rgba(70, 51, 34, .24); color: #201c18; }
  .mm-cal-navbtn svg { width: 14px; height: 14px; }
  .mm-cal-todayjump { height: 28px; padding: 0 8px; border: 1px solid rgba(35, 101, 95, .25); border-radius: 8px; background: #eef6f3; color: #23655f; font: 700 11.5px/1 inherit; cursor: pointer; }
  .mm-cal-todayjump:hover { background: #e0f0ea; border-color: #23655f; }
  .mm-cal-dow { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; padding: 2px 11px 4px; text-align: center; font-size: 11.5px; font-weight: 700; color: #8b7f73; }
  .mm-cal-dow span.is-wknd { color: #a57a34; }
  .mm-cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; padding: 0 11px 10px; }
  .mm-cal-day { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; height: 39px; padding: 0; border: 0; border-radius: 10px; background: transparent; color: #241f1a; font: inherit; cursor: pointer; transition: background .11s, color .11s, transform .08s; }
  .mm-cal-day b { font-size: 13.5px; font-weight: 680; line-height: 1.1; font-variant-numeric: tabular-nums; }
  .mm-cal-day small { font-size: 9.5px; line-height: 1; color: #8e8275; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transform: scale(.94); }
  .mm-cal-day.is-wknd:not(.is-out):not(.is-sel) b { color: #8a6427; }
  .mm-cal-day.is-off:not(.is-out):not(.is-sel) small { color: #b54c37; font-weight: 700; }
  .mm-cal-day.is-out { color: #c4bab0; }
  .mm-cal-day.is-out b { font-weight: 500; }
  .mm-cal-day.is-out small { color: #cbc2b8; }
  .mm-cal-day:hover:not(.is-sel) { background: #f3ece0; color: #1b1713; }
  .mm-cal-day.is-today:not(.is-sel) { background: rgba(35, 101, 95, .08); color: #1d615b; box-shadow: inset 0 0 0 1.5px rgba(35, 101, 95, .42); }
  .mm-cal-day.is-today:not(.is-sel) b { font-weight: 800; color: #1b5d57; }
  .mm-cal-day.is-today:not(.is-sel) small { color: #1f6660; font-weight: 700; }
  .mm-cal-day.is-sel { background: linear-gradient(145deg, #2b7870, #1c5751); color: #fff; box-shadow: 0 4px 11px rgba(35, 101, 95, .3); }
  .mm-cal-day.is-sel b { font-weight: 800; color: #fff; }
  .mm-cal-day.is-sel small { color: rgba(255, 255, 255, .86); font-weight: 600; }
  .mm-cal-day:focus-visible { outline: 2px solid #23655f; outline-offset: 1px; }
  .mm-cal-cdot { width: 4px; height: 4px; border-radius: 50%; background: #c59132; margin-top: 2px; }
  .mm-cal-day.is-sel .mm-cal-cdot { background: #ffe4a3; }
  /* 年月快速跳转面板 */
  .mm-cal-ympanel { padding: 4px 11px 12px; }
  .mm-cal-yrbar { display: flex; align-items: center; justify-content: space-between; gap: 5px; margin-bottom: 9px; }
  .mm-cal-yrchip { flex: 1; padding: 4px 6px; border: 1px solid rgba(70, 51, 34, .14); border-radius: 999px; background: #faf5eb; color: #5b5046; font: 700 11.5px/1.25 inherit; white-space: nowrap; text-align: center; cursor: pointer; }
  .mm-cal-yrchip:hover { border-color: #23655f; color: #23655f; }
  .mm-cal-yrchip.is-on { background: #e6f1ee; border-color: rgba(35, 101, 95, .4); color: #1d5d56; }
  .mm-cal-mgrid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  .mm-cal-mbtn { height: 38px; border: 1px solid rgba(70, 51, 34, .11); border-radius: 10px; background: #fdfaf4; color: #2c251f; font: 700 13px/1 inherit; cursor: pointer; transition: all .12s; }
  .mm-cal-mbtn:hover { background: #f2ebe0; border-color: rgba(35, 101, 95, .38); color: #1f5e57; }
  .mm-cal-mbtn.is-cur:not(.is-sel) { border-color: rgba(35, 101, 95, .45); color: #1e6059; background: rgba(35, 101, 95, .07); }
  .mm-cal-mbtn.is-sel { background: linear-gradient(145deg, #2b7870, #1c5751); border-color: transparent; color: #fff; box-shadow: 0 3px 9px rgba(35, 101, 95, .26); }
  .mm-cal-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 11px 9px; border-top: 1px solid rgba(70, 51, 34, .09); background: #faf6ed; }
  .mm-cal-hint { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; font-weight: 600; color: #6f6459; font-variant-numeric: tabular-nums; }
  .mm-cal-facts { display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto; }
  .mm-cal-act { padding: 4px 10px; border: 1px solid transparent; border-radius: 8px; background: transparent; font: 700 12px/1.2 inherit; cursor: pointer; transition: all .12s; }
  .mm-cal-act.is-clear { color: #8c523e; }
  .mm-cal-act.is-clear:hover:not([disabled]) { background: rgba(164, 73, 45, .1); border-color: rgba(164, 73, 45, .22); color: #a44028; }
  .mm-cal-act.is-clear[disabled] { opacity: .35; cursor: default; }
  .mm-cal-act.is-today { background: #e6f2ee; border-color: rgba(35, 101, 95, .25); color: #1d5f58; }
  .mm-cal-act.is-today:hover { background: #23655f; border-color: #23655f; color: #fff; }

  /* 待办行内链接与超链接页内预览弹窗 */
  .mm-td-inline-link { color: var(--mm-teal, #23655f); text-decoration: underline; text-decoration-color: rgba(35, 101, 95, .42); text-underline-offset: 2px; word-break: break-all; }
  .mm-td-inline-link:hover { background: rgba(35, 101, 95, .09); border-radius: 3px; text-decoration-color: var(--mm-teal, #23655f); }
  dialog.mm-lp-dialog { width: min(900px, calc(100vw - 24px)); height: min(650px, calc(100vh - 36px)); max-width: none; max-height: none; margin: auto; padding: 0; border: 1px solid rgba(70, 51, 34, .18); border-radius: 18px; background: #fbf8f2; color: #201c18; box-shadow: 0 28px 70px rgba(32, 23, 14, .32); overflow: hidden; font: 14px/1.55 -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; }
  dialog.mm-lp-dialog[open] { display: flex; flex-direction: column; animation: mm-lp-in .16s cubic-bezier(.18, .88, .28, 1); }
  dialog.mm-lp-dialog.is-max { width: calc(100vw - 16px); height: calc(100vh - 16px); border-radius: 14px; }
  dialog.mm-lp-dialog.is-compact { height: auto; max-height: min(560px, calc(100vh - 36px)); width: min(560px, calc(100vw - 24px)); }
  dialog.mm-lp-dialog::backdrop { background: rgba(30, 24, 18, .38); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); }
  @keyframes mm-lp-in { from { opacity: 0; transform: scale(.97) translateY(6px); } to { opacity: 1; transform: none; } }
  .mm-lp-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; border-bottom: 1px solid rgba(70, 51, 34, .12); background: linear-gradient(180deg, #fffdf9, #f7f1e5); flex: 0 0 auto; }
  .mm-lp-id { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
  .mm-lp-fav { flex: 0 0 auto; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; background: #eaf3f0; border: 1px solid rgba(35, 101, 95, .2); color: #23655f; font-weight: 800; font-size: 14px; overflow: hidden; }
  .mm-lp-fav img { width: 20px; height: 20px; object-fit: contain; display: block; }
  .mm-lp-meta { min-width: 0; flex: 1; }
  .mm-lp-title-row { display: flex; align-items: center; gap: 7px; min-width: 0; }
  .mm-lp-title-row strong { font-size: 14.5px; font-weight: 800; color: #201c18; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mm-lp-kind { flex: 0 0 auto; padding: 1.5px 7px; border-radius: 999px; background: #f3ead7; color: #805c1c; font-size: 11px; font-weight: 700; }
  .mm-lp-kind.is-same { background: #e3f1ec; color: #1c5f58; }
  .mm-lp-url { display: block; color: #7a6f65; font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .mm-lp-acts { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; flex-wrap: wrap; }
  .mm-lp-seg { display: inline-flex; padding: 2.5px; border-radius: 9px; background: #ece5d9; border: 1px solid rgba(70, 51, 34, .1); }
  .mm-lp-seg button { padding: 4px 10px; border: 0; border-radius: 7px; background: transparent; color: #665b50; font: 700 12px/1.2 inherit; cursor: pointer; white-space: nowrap; }
  .mm-lp-seg button[aria-pressed="true"] { background: #fffdf9; color: #1e5f58; box-shadow: 0 1px 3px rgba(45, 32, 18, .14); }
  .mm-lp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 30px; padding: 0 10px; border: 1px solid rgba(70, 51, 34, .15); border-radius: 8px; background: #fffdf9; color: #3a322b; font: 700 12px/1 inherit; text-decoration: none; cursor: pointer; white-space: nowrap; transition: all .12s; }
  .mm-lp-btn:hover { background: #f3ece0; border-color: rgba(35, 101, 95, .4); color: #1e5e57; }
  .mm-lp-btn svg { width: 14px; height: 14px; }
  .mm-lp-btn.is-icon { width: 30px; padding: 0; }
  .mm-lp-btn.is-primary { background: #23655f; border-color: #23655f; color: #fff; padding: 0 12px; }
  .mm-lp-btn.is-primary:hover { filter: brightness(1.07); color: #fff; }
  .mm-lp-strip { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 14px; border-bottom: 1px solid rgba(70, 51, 34, .09); background: #f6efe2; color: #5f4c24; font-size: 12px; flex: 0 0 auto; }
  .mm-lp-strip[hidden] { display: none; }
  .mm-lp-strip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mm-lp-strip button { flex: 0 0 auto; padding: 2px 9px; border: 1px solid rgba(132, 96, 31, .32); border-radius: 999px; background: #fffdf8; color: #7b5714; font: 700 11.5px/1.3 inherit; cursor: pointer; }
  .mm-lp-strip button:hover { border-color: #23655f; color: #23655f; }
  .mm-lp-stage { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; background: #fff; overflow: hidden; }
  .mm-lp-loadbar { position: absolute; left: 0; right: 0; top: 0; z-index: 3; height: 3px; background: linear-gradient(90deg, transparent, #23655f, #c89638, transparent); background-size: 200% 100%; animation: mm-lp-bar 1.2s linear infinite; }
  .mm-lp-loadbar[hidden] { display: none; }
  @keyframes mm-lp-bar { from { background-position: 200% 0; } to { background-position: -200% 0; } }
  .mm-lp-frame { flex: 1; width: 100%; height: 100%; border: 0; background: #fff; }
  .mm-lp-digest { flex: 1; overflow: auto; padding: 22px 26px 28px; background: #fbf8f2; }
  .mm-lp-card { max-width: 720px; margin: 0 auto; padding: 22px 24px; border-radius: 16px; background: #fffdf9; border: 1px solid rgba(70, 51, 34, .12); box-shadow: 0 8px 24px rgba(53, 38, 24, .06); }
  .mm-lp-card-site { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; background: #eef5f2; color: #1e5c55; font-size: 12px; font-weight: 700; margin-bottom: 10px; }
  .mm-lp-card h3 { margin: 0 0 10px; font-size: 20px; line-height: 1.4; color: #1f1b17; word-break: break-word; }
  .mm-lp-desc { margin: 0 0 14px; color: #473e36; font-size: 14.5px; line-height: 1.72; }
  .mm-lp-cover { margin: 0 0 16px; border-radius: 12px; overflow: hidden; border: 1px solid rgba(70, 51, 34, .1); max-height: 240px; background: #f4efe6; display: flex; justify-content: center; }
  .mm-lp-cover img { max-width: 100%; max-height: 240px; object-fit: cover; display: block; }
  .mm-lp-sec { margin-top: 14px; padding-top: 13px; border-top: 1px dashed rgba(70, 51, 34, .13); }
  .mm-lp-sec h4 { margin: 0 0 8px; font-size: 12.5px; font-weight: 800; color: #7a6f65; letter-spacing: .05em; }
  .mm-lp-outline { display: flex; flex-wrap: wrap; gap: 6px; }
  .mm-lp-outline span { padding: 3px 10px; border-radius: 8px; background: #f5efe4; color: #4a3f34; font-size: 12.5px; font-weight: 600; }
  .mm-lp-paras { display: grid; gap: 8px; margin: 0; color: #362f29; font-size: 13.8px; line-height: 1.7; }
  .mm-lp-paras p { margin: 0; padding: 8px 12px; border-left: 3px solid rgba(35, 101, 95, .36); border-radius: 0 8px 8px 0; background: #f9f6ef; }
  .mm-lp-ctx { margin-top: 14px; padding: 11px 14px; border-radius: 11px; background: #f5efe2; border: 1px solid rgba(168, 122, 42, .22); font-size: 13px; color: #53411e; line-height: 1.6; }
  .mm-lp-ctx b { color: #7a5511; }
  .mm-lp-urlgrid { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 5px 12px; font-size: 12.5px; color: #5d5248; word-break: break-all; }
  .mm-lp-urlgrid dt { color: #8a7f74; font-weight: 700; }
  .mm-lp-urlgrid dd { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
  .mm-lp-imgstage { flex: 1; display: grid; place-items: center; overflow: auto; padding: 20px; background: radial-gradient(circle, #fbf8f2 0%, #efe9dd 100%); }
  .mm-lp-imgstage img { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 10px; box-shadow: 0 10px 30px rgba(45, 32, 18, .15); }
  .mm-lp-strip-btns { display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto; }
  /* GitHub 原生页内预览（仓库、目录树、README、源码、Issue/PR、Gist） */
  .mm-gh-wrap { flex: 1; overflow: auto; padding: 16px 20px 26px; background: #f6f2e9; }
  .mm-gh-inner { max-width: 830px; margin: 0 auto; display: grid; gap: 12px; }
  .mm-gh-nav { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; border-radius: 11px; background: #fffdf9; border: 1px solid rgba(70, 51, 34, .13); font-size: 12.5px; flex-wrap: wrap; }
  .mm-gh-crumbs { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; min-width: 0; color: #5f5449; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
  .mm-gh-crumbs button { border: 0; background: transparent; color: #1e5f58; font: 700 12px/1.3 inherit; padding: 2px 5px; border-radius: 6px; cursor: pointer; }
  .mm-gh-crumbs button:hover { background: #eaf3f0; text-decoration: underline; }
  .mm-gh-back { display: inline-flex; align-items: center; gap: 3px; padding: 3px 9px !important; border: 1px solid rgba(35, 101, 95, .28) !important; background: #eef6f3 !important; border-radius: 7px !important; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif !important; margin-right: 4px; }
  .mm-gh-back svg { width: 13px; height: 13px; }
  .mm-gh-hero { padding: 15px 18px; border-radius: 14px; background: #fffdf9; border: 1px solid rgba(70, 51, 34, .13); box-shadow: 0 5px 16px rgba(45, 32, 18, .05); display: grid; gap: 10px; }
  .mm-gh-hero-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .mm-gh-repo-id { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .mm-gh-avatar { width: 38px; height: 38px; border-radius: 10px; border: 1px solid rgba(70, 51, 34, .12); background: #fff; object-fit: cover; flex: 0 0 auto; }
  .mm-gh-repo-name { font-size: 16.5px; font-weight: 800; color: #1c2024; line-height: 1.3; word-break: break-word; }
  .mm-gh-repo-name button { border: 0; background: none; padding: 0; font: inherit; color: #1e5f58; cursor: pointer; }
  .mm-gh-repo-name button:hover { text-decoration: underline; }
  .mm-gh-repo-sub { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 3px; font-size: 11.5px; color: #72675c; }
  .mm-gh-pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: #f2ece0; border: 1px solid rgba(70, 51, 34, .1); color: #4c4238; font-size: 11.5px; font-weight: 700; white-space: nowrap; }
  .mm-gh-pill svg { width: 12.5px; height: 12.5px; color: #b88324; }
  .mm-gh-pill.is-lang::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: #23655f; display: inline-block; }
  .mm-gh-stats { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .mm-gh-desc { margin: 0; color: #36302a; font-size: 13.8px; line-height: 1.62; }
  .mm-gh-topics { display: flex; flex-wrap: wrap; gap: 5px; }
  .mm-gh-topic { padding: 2px 9px; border-radius: 999px; background: #e8f2ef; color: #1d5d56; font-size: 11.5px; font-weight: 700; }
  .mm-gh-home { color: #1e5f58; font-size: 12.5px; font-weight: 700; text-decoration: none; word-break: break-all; }
  .mm-gh-home:hover { text-decoration: underline; }
  details.mm-gh-tree { border-radius: 13px; background: #fffdf9; border: 1px solid rgba(70, 51, 34, .13); overflow: hidden; }
  details.mm-gh-tree > summary { list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 15px; cursor: pointer; font-size: 13px; font-weight: 800; color: #2f2923; background: linear-gradient(180deg, #fffdf9, #f7f1e5); user-select: none; }
  details.mm-gh-tree > summary::-webkit-details-marker { display: none; }
  details.mm-gh-tree > summary:hover { color: #1e5f58; }
  .mm-gh-tree-title { display: inline-flex; align-items: center; gap: 7px; }
  .mm-gh-tree-title svg { width: 16px; height: 16px; color: #c58927; }
  .mm-gh-tree-hint { font-size: 11.5px; font-weight: 700; color: #6e6358; }
  details.mm-gh-tree[open] > summary { border-bottom: 1px solid rgba(70, 51, 34, .1); }
  .mm-gh-files { max-height: 270px; overflow: auto; divide-y: 1px solid rgba(70, 51, 34, .07); }
  .mm-gh-file { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; padding: 7px 15px; border: 0; border-bottom: 1px solid rgba(70, 51, 34, .06); background: transparent; text-align: left; font: 13px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; color: #26221e; cursor: pointer; transition: background .1s; }
  .mm-gh-file:last-child { border-bottom: 0; }
  .mm-gh-file:hover { background: #f4efe4; color: #1b5c55; }
  .mm-gh-file-l { display: inline-flex; align-items: center; gap: 8px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mm-gh-file-l svg { width: 15px; height: 15px; flex: 0 0 auto; color: #6f7781; }
  .mm-gh-file.is-dir .mm-gh-file-l svg { color: #c98a26; fill: rgba(201, 138, 38, .18); }
  .mm-gh-file-sz { flex: 0 0 auto; font-size: 11.5px; color: #857a6e; font-variant-numeric: tabular-nums; }
  .mm-gh-doc { border-radius: 14px; background: #ffffff; border: 1px solid rgba(70, 51, 34, .13); box-shadow: 0 6px 20px rgba(45, 32, 18, .05); overflow: hidden; }
  .mm-gh-doc-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 16px; border-bottom: 1px solid rgba(70, 51, 34, .1); background: #faf6ee; font-size: 12.5px; font-weight: 800; color: #3a322b; }
  .mm-gh-doc-bar span { display: inline-flex; align-items: center; gap: 6px; }
  .mm-gh-doc-bar svg { width: 15px; height: 15px; color: #23655f; }
  .mm-gh-md { padding: 22px 26px 28px; color: #1f2328; font-size: 14.5px; line-height: 1.68; overflow-wrap: break-word; }
  .mm-gh-md > :first-child { margin-top: 0 !important; }
  .mm-gh-md > :last-child { margin-bottom: 0 !important; }
  .mm-gh-md [align="center"] { text-align: center; }
  .mm-gh-md [align="right"] { text-align: right; }
  .mm-gh-md img { display: inline-block; max-width: 100%; height: auto; vertical-align: middle; border-radius: 4px; }
  .mm-gh-md h1, .mm-gh-md h2, .mm-gh-md h3, .mm-gh-md h4 { color: #1f2328; font-weight: 800; line-height: 1.32; margin: 22px 0 11px; }
  .mm-gh-md h1 { font-size: 22px; padding-bottom: 8px; border-bottom: 1px solid #e5e0d5; }
  .mm-gh-md h2 { font-size: 18px; padding-bottom: 6px; border-bottom: 1px solid #ebe6dc; }
  .mm-gh-md h3 { font-size: 15.5px; }
  .mm-gh-md h4 { font-size: 14px; }
  .mm-gh-md .markdown-heading h1, .mm-gh-md .markdown-heading h2, .mm-gh-md .markdown-heading h3, .mm-gh-md .markdown-heading h4 { margin-top: 18px; }
  .mm-gh-md a.anchor { display: none !important; }
  .mm-gh-md p, .mm-gh-md ul, .mm-gh-md ol, .mm-gh-md blockquote, .mm-gh-md table, .mm-gh-md pre, .mm-gh-md details { margin: 0 0 13px; }
  .mm-gh-md ul, .mm-gh-md ol { padding-left: 22px; }
  .mm-gh-md li + li { margin-top: 4px; }
  .mm-gh-md a { color: #1c665f; text-decoration: none; font-weight: 600; }
  .mm-gh-md a:hover { text-decoration: underline; }
  .mm-gh-md code { padding: 2px 6px; border-radius: 6px; background: #f3efe6; color: #2b2520; font: 12.6px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; }
  .mm-gh-md pre { padding: 13px 15px; border-radius: 10px; background: #f6f8fa; border: 1px solid #e3e6ea; overflow-x: auto; font: 12.6px/1.55 ui-monospace, SFMono-Regular, Menlo, monospace; color: #1f2328; }
  .mm-gh-md pre code { padding: 0; background: transparent; border-radius: 0; font-size: inherit; color: inherit; }
  .mm-gh-md blockquote { padding: 6px 14px; border-left: 3.5px solid #23655f; background: #f8f5ed; color: #4e463e; border-radius: 0 8px 8px 0; }
  .mm-gh-md table { display: block; width: max-content; max-width: 100%; overflow-x: auto; border-collapse: collapse; font-size: 13.2px; }
  .mm-gh-md th, .mm-gh-md td { padding: 7px 12px; border: 1px solid #ded8cc; }
  .mm-gh-md th { background: #f7f3ea; font-weight: 800; }
  .mm-gh-md tr:nth-child(2n) td { background: #fcfaf6; }
  .mm-gh-md hr { border: 0; border-top: 1px solid #e6e0d4; margin: 18px 0; }
  .mm-gh-md kbd { padding: 2px 6px; border-radius: 5px; border: 1px solid #cfc7b8; background: #faf7f0; font: 11.5px/1.2 ui-monospace, monospace; box-shadow: inset 0 -1px 0 #cfc7b8; }
  .mm-gh-md details { padding: 8px 12px; border-radius: 9px; border: 1px solid #e6e0d4; background: #fcfaf5; }
  .mm-gh-md details > summary { cursor: pointer; font-weight: 700; }
  .mm-gh-code { margin: 0; padding: 12px 0; overflow: auto; background: #fbfcfe; font: 12.5px/1.58 ui-monospace, SFMono-Regular, Menlo, monospace; color: #1f2328; max-height: none; }
  .mm-gh-line { display: grid; grid-template-columns: 48px minmax(0, 1fr); padding: 0 14px 0 0; }
  .mm-gh-line:hover { background: #f2f5f8; }
  .mm-gh-ln { text-align: right; padding-right: 12px; color: #958b7e; user-select: none; border-right: 1px solid #ebe6dc; margin-right: 12px; }
  .mm-gh-lc { white-space: pre; }
  .mm-gh-loading { padding: 36px 20px; text-align: center; color: #6f6458; font-size: 13.5px; display: grid; gap: 8px; justify-items: center; }
  .mm-gh-spin { width: 24px; height: 24px; border-radius: 50%; border: 2.5px solid rgba(35, 101, 95, .2); border-top-color: #23655f; animation: mm-gh-rot .75s linear infinite; }
  @keyframes mm-gh-rot { to { transform: rotate(360deg); } }
  .mm-gh-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px; }
  .mm-gh-rcard { display: grid; gap: 6px; padding: 13px 15px; border-radius: 12px; border: 1px solid rgba(70, 51, 34, .13); background: #fffdf9; text-align: left; cursor: pointer; transition: all .12s; font: inherit; }
  .mm-gh-rcard:hover { border-color: #23655f; box-shadow: 0 5px 15px rgba(35, 101, 95, .1); transform: translateY(-1px); }
  .mm-gh-rcard strong { color: #1e5f58; font-size: 14px; }
  .mm-gh-rcard p { margin: 0; font-size: 12.5px; color: #544b42; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  /* 外部受限站点网页快照（Microlink 实景截图＋正文速览） */
  .mm-lp-shotwrap { flex: 1; overflow: auto; padding: 16px 20px 26px; background: #efeae0; }
  .mm-lp-shotbox { max-width: 840px; margin: 0 auto; border-radius: 13px; background: #fffdf9; border: 1px solid rgba(70, 51, 34, .15); box-shadow: 0 12px 32px rgba(32, 23, 14, .13); overflow: hidden; }
  .mm-lp-shotbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 13px; background: #f7f1e5; border-bottom: 1px solid rgba(70, 51, 34, .1); font-size: 12px; color: #64584c; }
  .mm-lp-shotdots { display: inline-flex; gap: 5px; align-items: center; }
  .mm-lp-shotdots i { width: 9px; height: 9px; border-radius: 50%; background: #d9cfc0; display: inline-block; }
  .mm-lp-shotdots i:nth-child(1) { background: #e38b7d; }
  .mm-lp-shotdots i:nth-child(2) { background: #e4bd6b; }
  .mm-lp-shotdots i:nth-child(3) { background: #77b793; }
  .mm-lp-shotimg { display: block; width: 100%; height: auto; background: #fff; cursor: zoom-in; }
  .mm-lp-shotbox.is-zoom { max-width: none; overflow-x: auto; }
  .mm-lp-shotbox.is-zoom .mm-lp-shotimg { width: 1280px; max-width: none; cursor: zoom-out; }
  @media (max-width: 640px) {
    dialog.mm-lp-dialog { width: calc(100vw - 12px); height: calc(100vh - 20px); border-radius: 14px; }
    .mm-lp-bar { flex-wrap: wrap; padding: 9px 11px; }
    .mm-lp-acts { width: 100%; justify-content: flex-end; }
    .mm-lp-digest { padding: 14px; }
    .mm-lp-card { padding: 16px; }
  }
  @media (prefers-reduced-motion: reduce) { .mm-cal-pop, dialog.mm-lp-dialog[open], .mm-lp-loadbar { animation: none; } }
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
      <aside class="mm-side" aria-label="文件夹与标签">
        <div class="mm-side-head"><button type="button" class="mm-iconbtn mm-exit" data-mm-exit title="${TAB ? '关闭云间笔记（回到工作台的标签页）' : '回到工作台'}" aria-label="${TAB ? '关闭云间笔记' : '回到工作台'}">${I.back}</button><b>云间笔记</b></div>
        <label class="mm-search">${I.search}<input type="search" data-mm-q placeholder="搜索笔记或 #标签" aria-label="搜索全部笔记或标签" autocomplete="off"></label>
        <nav class="mm-folders" data-mm-folders aria-label="导航与文件夹"></nav>
        <button type="button" class="mm-newfolder" data-mm-newfolder>${I.plus}<span>新建文件夹</span></button>
        <div data-mm-side-colors></div>
        <div data-mm-side-tags></div>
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
            <button type="button" class="mm-iconbtn" data-mm-menu="todoprio" title="核对清单重要性颜色与置顶" aria-label="核对清单重要性与置顶" aria-haspopup="true">${I.flag}</button>
            <button type="button" class="mm-iconbtn mm-txt" data-mm-cmd="bold" title="加粗（${MOD}B）" aria-label="加粗"><b>B</b></button>
            <button type="button" class="mm-iconbtn mm-txt" data-mm-cmd="italic" title="斜体（${MOD}I）" aria-label="斜体"><i style="font-family:Georgia,serif">I</i></button>
            <button type="button" class="mm-iconbtn mm-txt" data-mm-cmd="underline" title="下划线（${MOD}U）" aria-label="下划线"><span class="mm-tu">U</span></button>
            <button type="button" class="mm-iconbtn mm-txt" data-mm-cmd="strike" title="删除线（${SHIFT_MOD}X）" aria-label="删除线"><span class="mm-ts">S</span></button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="mark" title="高亮（${SHIFT_MOD}E）" aria-label="高亮">${I.marker}</button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="link" title="链接（${MOD}K）" aria-label="链接">${I.link}</button>
            <span class="mm-sep" aria-hidden="true"></span>
            <button type="button" class="mm-iconbtn mm-txt" data-mm-menu="insert" title="插入日期标题、班级标题、分隔线，按课表生成备课" aria-haspopup="true">${I.plus}<span>插入</span></button>
            <button type="button" class="mm-iconbtn mm-cbtn" data-mm-menu="color" title="为本篇笔记设置颜色标签（访达风格）" aria-label="设置笔记颜色标签" aria-haspopup="true"><span class="mm-cbtn-ring" data-mm-tb-color><i class="mm-cbtn-empty"></i></span></button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="tag" title="为本篇笔记添加标签" aria-label="添加标签">${I.tag}</button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="addtodo" title="加入待办事项" aria-label="加入待办事项">${I.tasks}</button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="toc" title="目录（一级标题下搜索）" aria-label="目录" aria-pressed="false">${I.toc}</button>
            <button type="button" class="mm-iconbtn" data-mm-cmd="find" title="在本篇里搜索（${MOD}F）" aria-label="在本篇里搜索">${I.search}</button>
            <button type="button" class="mm-iconbtn" data-mm-menu="more" title="置顶、标签、加入待办、移到文件夹、笔记类型、旧版本、导出、打印、删除" aria-label="更多" aria-haspopup="true">${I.more}</button>
          </div>
          <button type="button" class="mm-iconbtn mm-morehint" data-mm-moretools hidden title="还有更多工具（插入、目录、搜索、更多）：向右滑，或点这里" aria-label="还有更多工具，往右滑">${I.next}</button>
          <span class="mm-status" data-mm-status role="status"></span>
          <button type="button" class="mm-iconbtn mm-lockbtn" data-mm-lock hidden aria-label="给这一篇上锁">${I.lock}</button>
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
              <div class="mm-tagbar" data-mm-tagbar hidden></div>
              <div class="mm-doc" data-mm-doc contenteditable="true" spellcheck="false" autocapitalize="off" role="textbox" aria-multiline="true" aria-label="笔记正文"></div>
              <div class="mm-ov" data-mm-ov></div>
            </div>
            <div class="mm-empty" data-mm-empty hidden></div>
            <div class="mm-shut" data-mm-shut hidden></div>
          </div>
        </div>
        <div class="mm-tboard" data-mm-tboard hidden></div>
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
    const scrim = document.createElement('div');   // 手机上从底部弹出菜单时后面的一层暗幕，点它就关
    scrim.className = 'mm-scrim';
    scrim.hidden = true;
    scrim.addEventListener('click', () => closeMenu());
    document.body.appendChild(scrim);
    ed.scrim = scrim;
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
    wireDateAndLinkPreview();
    wireEditor();
    wireUi();
  }

  // ---------------- 阶段 429：定制日期选择日历浮窗 ＋ 超链接页内弹出预览窗口 ----------------
  function dpLabel(val, mode = 'pill') {
    const d = parseDay(val);
    if (!d) return mode === 'block' ? '点击选择日期' : mode === 'edit' ? '未设日期' : '选择日期';
    const t0 = today();
    const diff = dayDiff(d, t0);
    const rel = diff === 0 ? '今天' : diff === 1 ? '明天' : diff === 2 ? '后天' : diff === -1 ? '昨天' : '';
    if (mode === 'block') {
      const p = PL();
      const info = p ? p.day(val) : null;
      return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 · ${weekName(d)}${info && info.week ? ` · 第${info.week}周` : ''}${rel ? `（${rel}）` : ''}`;
    }
    const yr = d.getFullYear() === t0.getFullYear() ? '' : `${d.getFullYear()}年`;
    return `${yr}${d.getMonth() + 1}月${d.getDate()}日 周${WEEK[d.getDay()]}${rel ? ` · ${rel}` : ''}`;
  }

  function renderDateField({ value = '', mode = 'pill', name = '', inputAttr = '', required = false, label = '选择日期' } = {}) {
    const v = parseDay(value) ? value : '';
    return `<span class="mm-dp-wrap is-${esc(mode)}${v ? ' has-val' : ''}" data-mm-dp data-dp-req="${required ? '1' : '0'}" data-dp-mode="${esc(mode)}">`
      + `<input type="hidden"${name ? ` name="${esc(name)}"` : ''}${inputAttr ? ` ${inputAttr}` : ''} value="${esc(v)}">`
      + `<button type="button" class="mm-dp-btn" data-mm-dp-open aria-haspopup="dialog" aria-expanded="false" aria-label="${esc(label)}">`
      + `<span class="mm-dp-ico">${I.calendar}</span><span class="mm-dp-txt" data-mm-dp-txt>${esc(dpLabel(v, mode))}</span><span class="mm-dp-caret">${I.down}</span></button>`
      + `<button type="button" class="mm-dp-clear" data-mm-dp-clear title="清除日期" aria-label="清除日期"${required || !v ? ' hidden' : ''}>${I.x}</button></span>`;
  }

  function setDateFieldValue(inputOrWrap, nextVal, { fire = false } = {}) {
    const wrap = inputOrWrap && (inputOrWrap.matches && inputOrWrap.matches('[data-mm-dp]') ? inputOrWrap : inputOrWrap.closest && inputOrWrap.closest('[data-mm-dp]'));
    if (!wrap) { if (inputOrWrap) inputOrWrap.value = nextVal || ''; return; }
    const v = parseDay(nextVal) ? nextVal : '';
    const mode = wrap.dataset.dpMode || 'pill';
    const req = wrap.dataset.dpReq === '1';
    const inp = $('input[type="hidden"]', wrap);
    const txt = $('[data-mm-dp-txt]', wrap);
    const clr = $('[data-mm-dp-clear]', wrap);
    if (inp) inp.value = v;
    wrap.classList.toggle('has-val', Boolean(v));
    if (txt) txt.textContent = dpLabel(v, mode);
    if (clr) clr.hidden = req || !v;
    if (fire && inp) {
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  const calState = { open: false, trigger: null, wrap: null, reanchor: '', value: '', required: false, onPick: null, viewYear: 2026, viewMonth: 11, ymOpen: false, hoverKey: '' };

  function calHintText(key) {
    const d = parseDay(key);
    if (!d) return '未设截止日期 · 点选任一天即可设定';
    const diff = dayDiff(d, today());
    const rel = diff === 0 ? '今天' : diff === 1 ? '明天' : diff === 2 ? '后天' : diff === -1 ? '昨天' : diff > 0 ? `${diff}天后` : `${-diff}天前`;
    const p = PL();
    const info = p ? p.day(key) : null;
    const wk = info && info.week ? ` · 第${info.week}周` : '';
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 周${WEEK[d.getDay()]} · ${rel}${wk}`;
  }

  function monthTermSpan(year, month) {
    const p = PL();
    if (!p) return '';
    const weeks = [];
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day += 3) {
      const info = p.day(ymd(new Date(year, month, day)));
      if (info && info.week && !weeks.includes(info.week)) weeks.push(info.week);
    }
    const lastInfo = p.day(ymd(new Date(year, month, daysInMonth)));
    if (lastInfo && lastInfo.week && !weeks.includes(lastInfo.week)) weeks.push(lastInfo.week);
    if (!weeks.length) return '';
    const minW = Math.min(...weeks);
    const maxW = Math.max(...weeks);
    return minW === maxW ? `第${minW}周` : `第${minW}—${maxW}周`;
  }

  function dayCellNote(key, d, inMonth, keyToday) {
    const p = PL();
    const info = p ? p.day(key) : null;
    if (info && info.festivals && info.festivals.length) return { sub: String(info.festivals[0]).slice(0, 3), off: Boolean(info.holiday && info.holiday.type === 'off') };
    if (info && info.holiday) {
      if (info.holiday.type === 'off') return { sub: (info.holiday.name || '放假').slice(0, 3), off: true };
      if (info.holiday.type === 'break') {
        const prevInfo = p ? p.day(ymd(addDays(d, -1))) : null;
        const isFirstBreakDay = !(prevInfo && prevInfo.holiday && prevInfo.holiday.type === 'break' && prevInfo.holiday.name === info.holiday.name);
        if (isFirstBreakDay) return { sub: `${(info.holiday.name || '').slice(0, 2)}始`, off: false };
      }
    }
    if (info && info.work) return { sub: '补班', off: false };
    if (key === keyToday) return { sub: '今天', off: false };
    if (!inMonth && d.getDate() === 1) return { sub: `${d.getMonth() + 1}月`, off: false };
    const hasClass = Boolean(info && info.sessions && info.sessions.some((s) => !s.off && !s.away));
    return { sub: '', off: false, dot: hasClass };
  }

  function paintCalPop() {
    const pop = ed.calPop;
    if (!pop || !calState.open) return;
    const t0 = today();
    const keyToday = ymd(t0);
    const keyTomorrow = ymd(addDays(t0, 1));
    const thisSun = t0.getDay() === 0 ? addDays(t0, 7) : addDays(mondayOf(t0), 6);
    const keyWknd = ymd(thisSun);
    const keyNextMon = ymd(addDays(mondayOf(t0), 7));
    const keyPlus7 = ymd(addDays(t0, 7));
    const shorts = [
      ['今天', keyToday],
      ['明天', keyTomorrow],
      [t0.getDay() === 0 ? '下周日' : '本周末', keyWknd],
      ['下周一', keyNextMon],
      ['一周后', keyPlus7],
    ];
    const vy = calState.viewYear;
    const vm = calState.viewMonth;
    const termBadge = monthTermSpan(vy, vm);
    const selDate = parseDay(calState.value);
    const isCurMonth = vy === t0.getFullYear() && vm === t0.getMonth();

    let bodyHtml = '';
    if (calState.ymOpen) {
      const curY = t0.getFullYear();
      const yrs = [curY - 1, curY, curY + 1, curY + 2];
      bodyHtml = `<div class="mm-cal-ympanel">`
        + `<div class="mm-cal-yrbar">${yrs.map((y) => `<button type="button" class="mm-cal-yrchip${vy === y ? ' is-on' : ''}" data-cal-sety="${y}">${y === curY ? `${y} · 今` : `${y}年`}</button>`).join('')}</div>`
        + `<div class="mm-cal-mgrid">${Array.from({ length: 12 }, (_, m) => {
          const isCur = vy === curY && m === t0.getMonth();
          const isSel = Boolean(selDate && selDate.getFullYear() === vy && selDate.getMonth() === m);
          return `<button type="button" class="mm-cal-mbtn${isCur ? ' is-cur' : ''}${isSel ? ' is-sel' : ''}" data-cal-setm="${m}">${m + 1}月</button>`;
        }).join('')}</div></div>`;
    } else {
      const firstOfMonth = new Date(vy, vm, 1);
      const gridStart = mondayOf(firstOfMonth);
      const cells = [];
      for (let i = 0; i < 42; i += 1) {
        const d = addDays(gridStart, i);
        const k = ymd(d);
        const inMonth = d.getMonth() === vm;
        const dow = d.getDay();
        const wknd = dow === 0 || dow === 6;
        const note = dayCellNote(k, d, inMonth, keyToday);
        const cls = [
          'mm-cal-day',
          inMonth ? '' : 'is-out',
          k === keyToday ? 'is-today' : '',
          k === calState.value ? 'is-sel' : '',
          wknd ? 'is-wknd' : '',
          note.off ? 'is-off' : '',
        ].filter(Boolean).join(' ');
        cells.push(`<button type="button" class="${cls}" data-cal-pick="${k}" aria-pressed="${k === calState.value}" aria-label="${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${weekName(d)}">`
          + `<b>${d.getDate()}</b>`
          + (note.sub ? `<small>${esc(note.sub)}</small>` : note.dot ? '<i class="mm-cal-cdot" aria-hidden="true"></i>' : '')
          + `</button>`);
      }
      bodyHtml = `<div class="mm-cal-dow" aria-hidden="true"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span class="is-wknd">六</span><span class="is-wknd">日</span></div>`
        + `<div class="mm-cal-grid">${cells.join('')}</div>`;
    }

    pop.innerHTML = `<div class="mm-cal-shorts">${shorts.map(([lbl, k]) => `<button type="button" class="mm-cal-short${calState.value === k ? ' is-on' : ''}" data-cal-pick="${k}">${esc(lbl)}</button>`).join('')}</div>`
      + `<div class="mm-cal-head">`
      + `<div class="mm-cal-head-l"><button type="button" class="mm-cal-ym${calState.ymOpen ? ' is-open' : ''}" data-cal-ym-toggle aria-expanded="${calState.ymOpen}"><span>${vy}年 ${vm + 1}月</span>${I.down}</button>${termBadge ? `<span class="mm-cal-term">${esc(termBadge)}</span>` : ''}</div>`
      + `<div class="mm-cal-nav">`
      + (calState.ymOpen
        ? `<button type="button" class="mm-cal-navbtn" data-cal-year="-1" title="上一年" aria-label="上一年">${I.back}</button><button type="button" class="mm-cal-navbtn" data-cal-year="1" title="下一年" aria-label="下一年">${I.next}</button>`
        : `<button type="button" class="mm-cal-navbtn" data-cal-month="-1" title="上一月" aria-label="上一月">${I.back}</button>${!isCurMonth ? '<button type="button" class="mm-cal-todayjump" data-cal-curmonth>本月</button>' : ''}<button type="button" class="mm-cal-navbtn" data-cal-month="1" title="下一月" aria-label="下一月">${I.next}</button>`)
      + `</div></div>`
      + bodyHtml
      + `<div class="mm-cal-foot"><span class="mm-cal-hint" data-cal-hint>${esc(calHintText(calState.hoverKey || calState.value))}</span>`
      + `<div class="mm-cal-facts">${!calState.required ? `<button type="button" class="mm-cal-act is-clear" data-cal-clear${!calState.value ? ' disabled' : ''}>清除</button>` : ''}<button type="button" class="mm-cal-act is-today" data-cal-pick="${keyToday}">今天</button></div></div>`;
  }

  function positionCalPop() {
    const pop = ed.calPop;
    let trig = calState.trigger;
    if (calState.open && (!trig || !trig.isConnected) && calState.reanchor) {
      const fresh = document.querySelector(calState.reanchor);
      if (fresh) {
        trig = fresh;
        calState.trigger = fresh;
        calState.wrap = fresh.closest('[data-mm-dp]') || null;
        fresh.setAttribute('aria-expanded', 'true');
        if (calState.wrap) calState.wrap.classList.add('is-open');
      }
    }
    if (!pop || !calState.open || !trig || !trig.isConnected) { closeDatePicker(); return; }
    const r = trig.getBoundingClientRect();
    const w = pop.offsetWidth || 314;
    const h = pop.offsetHeight || 368;
    let left = Math.min(r.left, window.innerWidth - w - 8);
    if (left < 8) left = 8;
    const spaceBelow = window.innerHeight - r.bottom - 10;
    const openUp = spaceBelow < h && r.top > spaceBelow;
    const top = openUp ? Math.max(8, r.top - h - 6) : Math.min(window.innerHeight - h - 8, r.bottom + 6);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(Math.max(8, top))}px`;
    pop.style.setProperty('--cal-ox', `${Math.round(Math.max(18, Math.min(w - 18, r.left + r.width / 2 - left)))}px`);
    pop.style.setProperty('--cal-oy', openUp ? `${h}px` : '0px');
    pop.style.setProperty('--cal-dy', openUp ? '5px' : '-5px');
  }

  function closeDatePicker() {
    if (!calState.open) return;
    if (calState.trigger) calState.trigger.setAttribute('aria-expanded', 'false');
    if (calState.wrap) calState.wrap.classList.remove('is-open');
    calState.open = false;
    calState.trigger = null;
    calState.wrap = null;
    calState.reanchor = '';
    calState.onPick = null;
    calState.hoverKey = '';
    if (ed.calPop) ed.calPop.hidden = true;
  }

  function openDatePicker(triggerEl, { value = '', required = false, reanchor = '', onPick } = {}) {
    if (!ed.calPop || !triggerEl) return;
    if (calState.open && (calState.trigger === triggerEl || (reanchor && calState.reanchor === reanchor))) { closeDatePicker(); return; }
    closeDatePicker();
    if (ed.pop && !ed.pop.hidden) closeMenu();
    if (ed.wcPop && !ed.wcPop.hidden) closeWc();
    const wrap = triggerEl.closest('[data-mm-dp]') || null;
    const cleanVal = parseDay(value) ? value : '';
    const base = parseDay(cleanVal) || today();
    calState.open = true;
    calState.trigger = triggerEl;
    calState.wrap = wrap;
    calState.reanchor = reanchor || '';
    calState.value = cleanVal;
    calState.required = Boolean(required);
    calState.onPick = onPick;
    calState.viewYear = base.getFullYear();
    calState.viewMonth = base.getMonth();
    calState.ymOpen = false;
    calState.hoverKey = '';
    triggerEl.setAttribute('aria-expanded', 'true');
    if (wrap) wrap.classList.add('is-open');

    const hostParent = triggerEl.closest('dialog[open]') || document.body;
    if (ed.calPop.parentNode !== hostParent) hostParent.appendChild(ed.calPop);
    ed.calPop.hidden = false;
    paintCalPop();
    positionCalPop();
  }

  // ---------------- 超链接识别与页内弹出预览窗口 ----------------
  function linkifyTodoText(raw) {
    const s = String(raw || '');
    if (!s) return '';
    const re = /https?:\/\/[^\s<>"'）)】\]}]+/gi;
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(s))) {
      let url = m[0];
      const trail = /[.,;:!?，。；：！？、]+$/.exec(url);
      if (trail) url = url.slice(0, -trail[0].length);
      const ok = safeHref(url);
      if (!ok) continue;
      out += esc(s.slice(last, m.index));
      out += `<a href="${escAttr(ok)}" class="mm-td-inline-link" data-mm-preview-link="${escAttr(ok)}" title="点击在页内预览链接内容">${esc(url)}</a>`;
      last = m.index + url.length;
      re.lastIndex = last;
    }
    out += esc(s.slice(last));
    return out;
  }

  const NO_FRAME_HOSTS = /(^|\.)(github\.com|gist\.github\.com|mp\.weixin\.qq\.com|weixin\.qq\.com|zhihu\.com|zhuanlan\.zhihu\.com|weibo\.com|feishu\.cn|docs\.qq\.com|notion\.so|x\.com|twitter\.com|xiaohongshu\.com|douban\.com|baidu\.com|csdn\.net|juejin\.cn|stackoverflow\.com|medium\.com|reddit\.com|google\.com)$/i;
  const GH_RESERVED_SLUGS = new Set(['orgs', 'topics', 'trending', 'search', 'explore', 'marketplace', 'settings', 'notifications', 'login', 'signup', 'pricing', 'features', 'about', 'collections', 'events', 'sponsors', 'apps', 'codespaces', 'copilot', 'enterprise', 'advisories', 'security', 'pulls', 'issues']);
  const ghCache = new Map();
  const shotCache = new Map();
  const lpState = {
    href: '', anchorText: '', anchorEl: null, noteCtx: '', noteTitle: '',
    tab: 'frame', tabs: [], max: false, token: 0, abort: null,
    digest: null, loadingDigest: false,
    ghTarget: null, ghHistory: [], ghData: null, loadingGh: false, ghError: '',
    shotData: null, loadingShot: false, shotError: '', shotZoom: false,
  };

  function isPrivateHost(hostname) {
    return /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|\[::1\])$/i.test(hostname) || /\.local$/i.test(hostname);
  }

  function videoEmbedOf(u) {
    const bili = /bilibili\.com\/video\/(BV[0-9A-Za-z]+)/i.exec(u.href);
    if (bili) return `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bili[1])}&high_quality=1&autoplay=0`;
    const yt = /(?:youtube\.com\/watch\?.*v=|youtu\.be\/)([0-9A-Za-z_-]{11})/.exec(u.href);
    if (yt) return `https://www.youtube.com/embed/${encodeURIComponent(yt[1])}`;
    return '';
  }

  function formatCompactNum(n) {
    const num = Number(n) || 0;
    if (num >= 10000) return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    return String(num);
  }

  function formatBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1).replace(/\.0$/, '')} KB`;
    return `${(b / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
  }

  function ghEncodePath(p) {
    return String(p || '').split('/').filter(Boolean).map((seg) => encodeURIComponent(seg)).join('/');
  }

  function parseGitHubTarget(input) {
    let u;
    try { u = input instanceof URL ? input : new URL(String(input), location.href); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const parts = u.pathname.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch (e) { return s; } });

    if (host === 'gist.github.com') {
      const gistId = parts.length >= 2 ? parts[1] : (parts[0] || '');
      if (gistId && /^[0-9a-fA-F]{6,}$/.test(gistId)) return { kind: 'gist', user: parts.length >= 2 ? parts[0] : '', gistId, href: u.href };
      return null;
    }
    if (host === 'raw.githubusercontent.com' && parts.length >= 4) {
      return { kind: 'blob', owner: parts[0], repo: parts[1], ref: parts[2], path: parts.slice(3).join('/'), href: u.href };
    }
    if (host !== 'github.com' || !parts.length) return null;
    const owner = parts[0];
    if (GH_RESERVED_SLUGS.has(owner.toLowerCase())) return null;
    if (parts.length === 1) return { kind: 'user', owner, href: u.href };

    const repo = parts[1].replace(/\.git$/i, '');
    if (!repo) return null;
    if (parts.length === 2) return { kind: 'repo', owner, repo, ref: '', path: '', href: u.href };

    const action = parts[2].toLowerCase();
    if (action === 'tree') {
      const ref = parts[3] || '';
      const subPath = parts.slice(4).join('/');
      return ref ? { kind: 'tree', owner, repo, ref, path: subPath, href: u.href } : { kind: 'repo', owner, repo, ref: '', path: '', href: u.href };
    }
    if ((action === 'blob' || action === 'raw') && parts.length >= 5) {
      const filePath = parts.slice(4).join('/');
      if (/\.(zip|tar\.gz|tgz|rar|7z|dmg|exe|pkg|deb|rpm|apk|ipa|whl)$/i.test(filePath)) return null;
      return { kind: 'blob', owner, repo, ref: parts[3], path: filePath, href: u.href };
    }
    if ((action === 'issues' || action === 'pull') && parts[3] && /^\d+$/.test(parts[3])) {
      return { kind: 'issue', owner, repo, number: parts[3], isPR: action === 'pull', href: u.href };
    }
    if (action === 'releases') {
      const tag = (parts[3] === 'tag' && parts[4]) ? parts.slice(4).join('/') : '';
      if (parts[3] === 'download') return null;
      return { kind: 'releases', owner, repo, tag, href: u.href };
    }
    if (action === 'commit' && parts[3]) {
      return { kind: 'commit', owner, repo, sha: parts[3], href: u.href };
    }
    if (action === 'readme') {
      return { kind: 'repo', owner, repo, ref: '', path: '', href: u.href };
    }
    return null;
  }

  async function ghCachedFetch(cacheKey, url, signal, { accept = 'application/vnd.github+json', asText = false, timeoutMs = 8000 } = {}) {
    const now = Date.now();
    const hit = ghCache.get(cacheKey);
    if (hit && now - hit.ts < 600000) return hit.val;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    if (signal) signal.addEventListener('abort', () => ctrl.abort(), { once: true });
    try {
      const headers = accept ? { Accept: accept } : {};
      const res = await fetch(url, { headers, credentials: 'omit', signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        err.rateLimited = (res.status === 403 || res.status === 429);
        throw err;
      }
      const val = asText ? await res.text() : await res.json();
      ghCache.set(cacheKey, { ts: Date.now(), val });
      return val;
    } catch (e) {
      clearTimeout(timer);
      throw e;
    }
  }

  function resolveGhRawUrl(rawUrl, ctx) {
    const v = String(rawUrl || '').trim();
    if (!v || /^(javascript|vbscript):/i.test(v)) return '';
    if (/^data:image\/(png|jpe?g|gif|webp);/i.test(v)) return v;
    const ghBlobMatch = /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/(?:blob|raw)\/([^/?#]+)\/([^?#]+)/i.exec(v);
    if (ghBlobMatch) {
      return `https://raw.githubusercontent.com/${ghBlobMatch[1]}/${ghBlobMatch[2]}/${ghBlobMatch[3]}/${ghBlobMatch[4]}`;
    }
    if (/^https?:\/\//i.test(v)) return v;
    if (!ctx || !ctx.owner || !ctx.repo) return '';
    const ref = ctx.ref || 'HEAD';
    const baseDir = v.startsWith('/') ? '' : (ctx.baseDir || '');
    const base = `https://raw.githubusercontent.com/${encodeURIComponent(ctx.owner)}/${encodeURIComponent(ctx.repo)}/${ghEncodePath(ref)}/${baseDir ? `${ghEncodePath(baseDir)}/` : ''}`;
    try { return new URL(v.replace(/^\/+/, ''), base).href; } catch (e) { return ''; }
  }

  function resolveGhLinkUrl(rawHref, ctx) {
    const v = String(rawHref || '').trim();
    if (!v || /^(javascript|vbscript|data):/i.test(v)) return '';
    if (v.startsWith('#') || /^mailto:/i.test(v) || /^https?:\/\//i.test(v)) return v;
    if (!ctx || !ctx.owner || !ctx.repo) return '';
    const ref = ctx.ref || 'HEAD';
    const baseDir = v.startsWith('/') ? '' : (ctx.baseDir || '');
    const base = `https://github.com/${encodeURIComponent(ctx.owner)}/${encodeURIComponent(ctx.repo)}/blob/${ghEncodePath(ref)}/${baseDir ? `${ghEncodePath(baseDir)}/` : ''}`;
    try { return new URL(v.replace(/^\/+/, ''), base).href; } catch (e) { return ''; }
  }

  const SAFE_GH_TAGS = new Set([
    'div', 'section', 'article', 'header', 'p', 'span', 'a', 'img', 'picture', 'source',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'dl', 'dt', 'dd',
    'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'pre', 'code', 'blockquote',
    'hr', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ins', 'mark', 'small',
    'sub', 'sup', 'kbd', 'samp', 'var', 'details', 'summary', 'figure', 'figcaption',
    'svg', 'path', 'g', 'circle', 'rect',
  ]);
  const SAFE_GH_ATTRS = new Set([
    'href', 'src', 'srcset', 'alt', 'title', 'width', 'height', 'align', 'dir',
    'colspan', 'rowspan', 'open', 'class', 'id', 'viewbox', 'd', 'fill', 'aria-hidden', 'aria-label', 'data-path',
  ]);

  function sanitizeGitHubHtml(rawHtml, ctx = {}) {
    const doc = new DOMParser().parseFromString(String(rawHtml || ''), 'text/html');
    const readmeHolder = doc.querySelector('#readme[data-path]');
    let effectiveCtx = { ...ctx };
    if (readmeHolder && !effectiveCtx.filePath) {
      const dp = readmeHolder.getAttribute('data-path') || '';
      if (dp) {
        effectiveCtx.filePath = dp;
        const idx = dp.lastIndexOf('/');
        effectiveCtx.baseDir = idx > 0 ? dp.slice(0, idx) : '';
      }
    }
    doc.querySelectorAll('script, iframe, frame, frameset, object, embed, applet, form, input, button, select, textarea, style, link, meta, base, noscript').forEach((n) => n.remove());
    doc.querySelectorAll('a.anchor').forEach((n) => n.remove());
    doc.querySelectorAll('picture > source').forEach((s) => {
      if (/dark/i.test(s.getAttribute('media') || '')) s.remove();
    });

    const root = doc.querySelector('.markdown-body') || readmeHolder || doc.body;
    if (!root) return { html: '', filePath: effectiveCtx.filePath || '' };

    const walk = (node) => {
      Array.from(node.children).forEach((el) => {
        const tag = el.tagName.toLowerCase();
        if (!SAFE_GH_TAGS.has(tag)) {
          walk(el);
          el.replaceWith(...Array.from(el.childNodes));
          return;
        }
        Array.from(el.attributes).forEach((attr) => {
          const name = attr.name.toLowerCase();
          if (name === 'style') {
            const safeParts = String(attr.value || '').split(';')
              .map((s) => s.trim())
              .filter((s) => /^(max-width|max-height|width|height|text-align)\s*:\s*[0-9a-zA-Z.% -]+$/i.test(s));
            if (safeParts.length) el.setAttribute('style', safeParts.join('; '));
            else el.removeAttribute('style');
            return;
          }
          if (!SAFE_GH_ATTRS.has(name)) el.removeAttribute(attr.name);
        });

        if (tag === 'img') {
          const resolved = resolveGhRawUrl(el.getAttribute('src'), effectiveCtx);
          if (!resolved) { el.remove(); return; }
          el.setAttribute('src', resolved);
          el.setAttribute('loading', 'lazy');
          el.setAttribute('referrerpolicy', 'no-referrer');
        } else if (tag === 'source') {
          const rawSet = String(el.getAttribute('srcset') || '').trim();
          if (rawSet) {
            const fixedSet = rawSet.split(',').map((item) => {
              const segs = item.trim().split(/\s+/);
              const u0 = resolveGhRawUrl(segs[0], effectiveCtx);
              return u0 ? [u0, ...segs.slice(1)].join(' ') : '';
            }).filter(Boolean).join(', ');
            if (fixedSet) el.setAttribute('srcset', fixedSet);
            else el.remove();
          }
        } else if (tag === 'a') {
          const resolved = resolveGhLinkUrl(el.getAttribute('href'), effectiveCtx);
          if (!resolved) {
            el.removeAttribute('href');
          } else if (resolved.startsWith('#')) {
            el.setAttribute('href', resolved);
            el.setAttribute('data-gh-anchor', resolved.slice(1));
          } else {
            el.setAttribute('href', resolved);
            el.setAttribute('target', '_blank');
            el.setAttribute('rel', 'noopener noreferrer');
            const navTarget = parseGitHubTarget(resolved);
            if (navTarget) {
              el.setAttribute('data-gh-nav', resolved);
              el.setAttribute('title', '点击在当前小窗口内直接预览（按住 ⌘/Ctrl 点击可在新标签页打开）');
            }
          }
        }
        walk(el);
      });
    };
    walk(root);
    return { html: root.innerHTML, filePath: effectiveCtx.filePath || '' };
  }

  function renderSimpleMarkdown(mdText, ctx = {}) {
    const src = String(mdText || '').replace(/\r\n/g, '\n');
    const blocks = [];
    const stash = (html) => { const idx = blocks.push(html) - 1; return `\u0000BLK_${idx}\u0000`; };
    let text = src.replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g, (_, lang, code) =>
      stash(`<pre><code${lang ? ` class="language-${escAttr(lang)}"` : ''}>${esc(code.replace(/\n$/, ''))}</code></pre>`));

    const inlineFmt = (line) => {
      const codes = [];
      let s = line.replace(/`([^`\n]+)`/g, (_, c) => { const i = codes.push(`<code>${esc(c)}</code>`) - 1; return `\u0000CD_${i}\u0000`; });
      s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, alt, url) => {
        const ru = resolveGhRawUrl(url, ctx);
        return ru ? `<img src="${escAttr(ru)}" alt="${escAttr(alt)}" loading="lazy" referrerpolicy="no-referrer">` : '';
      });
      s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, label, url) => {
        const ru = resolveGhLinkUrl(url, ctx);
        if (!ru) return label;
        const nav = !ru.startsWith('#') && parseGitHubTarget(ru);
        return `<a href="${escAttr(ru)}"${ru.startsWith('#') ? ` data-gh-anchor="${escAttr(ru.slice(1))}"` : ' target="_blank" rel="noopener noreferrer"'}${nav ? ` data-gh-nav="${escAttr(ru)}"` : ''}>${label}</a>`;
      });
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
      return s.replace(/\u0000CD_(\d+)\u0000/g, (_, i) => codes[Number(i)] || '');
    };

    const lines = text.split('\n');
    const out = [];
    let listBuf = [];
    const flushList = () => { if (listBuf.length) { out.push(`<ul>${listBuf.map((x) => `<li>${x}</li>`).join('')}</ul>`); listBuf = []; } };

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const t = raw.trim();
      if (!t) { flushList(); continue; }
      const blkM = /^\u0000BLK_(\d+)\u0000$/.exec(t);
      if (blkM) { flushList(); out.push(blocks[Number(blkM[1])]); continue; }
      const hM = /^(#{1,4})\s+(.+)$/.exec(t);
      if (hM) { flushList(); const lv = hM[1].length; out.push(`<h${lv}>${inlineFmt(hM[2])}</h${lv}>`); continue; }
      if (/^---+$/.test(t) || /^\*\*\*+$/.test(t)) { flushList(); out.push('<hr>'); continue; }
      const liM = /^[-*+]\s+(.+)$/.exec(t);
      if (liM) { listBuf.push(inlineFmt(liM[1])); continue; }
      const bqM = /^>\s?(.*)$/.exec(t);
      if (bqM) { flushList(); out.push(`<blockquote><p>${inlineFmt(bqM[1])}</p></blockquote>`); continue; }
      flushList();
      if (/^<(div|p|img|a|table|thead|tbody|tr|th|td|h[1-6]|details|summary|picture|source|br|hr|blockquote|ul|ol|li)\b/i.test(t) || /^<\/(div|p|table|details|picture|blockquote|ul|ol)>/i.test(t)) {
        out.push(inlineFmt(raw));
      } else {
        out.push(`<p>${inlineFmt(raw)}</p>`);
      }
    }
    flushList();
    const joined = out.join('\n').replace(/\u0000BLK_(\d+)\u0000/g, (_, i) => blocks[Number(i)] || '');
    return sanitizeGitHubHtml(joined, ctx).html;
  }

  async function loadGitHubData(target, token, signal) {
    const owner = target.owner || '';
    const repo = target.repo || '';

    if (target.kind === 'repo' || target.kind === 'tree') {
      const repoApi = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
      let repoInfo = null;
      try {
        repoInfo = await ghCachedFetch(`json:${repoApi}`, repoApi, signal);
      } catch (e) { /* allow raw fallback if rate-limited */ }
      if (lpState.token !== token) return null;

      let ref = target.ref || (repoInfo && repoInfo.default_branch) || 'HEAD';
      let subPath = target.path || '';
      if (target.kind === 'tree' && repoInfo && repoInfo.default_branch && repoInfo.default_branch.includes('/')) {
        const combined = [target.ref, target.path].filter(Boolean).join('/');
        if (combined === repoInfo.default_branch) { ref = repoInfo.default_branch; subPath = ''; }
        else if (combined.startsWith(`${repoInfo.default_branch}/`)) { ref = repoInfo.default_branch; subPath = combined.slice(repoInfo.default_branch.length + 1); }
      }

      const readmeEndpoint = subPath
        ? `${repoApi}/readme/${ghEncodePath(subPath)}?ref=${encodeURIComponent(ref)}`
        : `${repoApi}/readme${target.ref ? `?ref=${encodeURIComponent(ref)}` : ''}`;

      let readmeHtml = '';
      let readmeFile = subPath ? `${subPath}/README.md` : 'README.md';
      try {
        const rawRendered = await ghCachedFetch(`html:${readmeEndpoint}`, readmeEndpoint, signal, { accept: 'application/vnd.github.html', asText: true, timeoutMs: 9000 });
        const cleaned = sanitizeGitHubHtml(rawRendered, { owner, repo, ref, baseDir: subPath });
        readmeHtml = cleaned.html;
        if (cleaned.filePath) readmeFile = cleaned.filePath;
      } catch (e) {
        if (!e || e.status !== 404) {
          for (const cand of ['README.md', 'readme.md', 'README_zh.md']) {
            const relCand = subPath ? `${subPath}/${cand}` : cand;
            const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${ghEncodePath(ref)}/${ghEncodePath(relCand)}`;
            try {
              const md = await ghCachedFetch(`raw:${rawUrl}`, rawUrl, signal, { accept: '', asText: true, timeoutMs: 7000 });
              readmeHtml = renderSimpleMarkdown(md, { owner, repo, ref, baseDir: subPath, filePath: relCand });
              readmeFile = relCand;
              break;
            } catch (_) { /* next candidate */ }
          }
        }
      }
      if (lpState.token !== token) return null;

      const contentsApi = `${repoApi}/contents${subPath ? `/${ghEncodePath(subPath)}` : ''}?ref=${encodeURIComponent(ref)}`;
      const sortFiles = (arr) => Array.isArray(arr)
        ? arr.slice().sort((a, b) => (a.type === 'dir' ? 0 : 1) - (b.type === 'dir' ? 0 : 1) || String(a.name).localeCompare(String(b.name)))
        : null;

      if (subPath) {
        let files = null;
        try {
          const rawContents = await ghCachedFetch(`json:${contentsApi}`, contentsApi, signal);
          if (rawContents && !Array.isArray(rawContents) && rawContents.type === 'file') {
            return loadGitHubData({ kind: 'blob', owner, repo, ref, path: subPath, href: target.href }, token, signal);
          }
          files = sortFiles(rawContents);
        } catch (e) { /* ignore */ }
        return { kind: 'repo', owner, repo, ref, path: subPath, repoInfo, files, readmeHtml, readmeFile };
      }

      const dataObj = { kind: 'repo', owner, repo, ref, path: '', repoInfo, files: null, filesLoading: true, readmeHtml, readmeFile };
      ghCachedFetch(`json:${contentsApi}`, contentsApi, signal, { timeoutMs: 10000 })
        .then((rawContents) => {
          if (lpState.token !== token || !ed.linkDialog || !ed.linkDialog.open) return;
          dataObj.files = sortFiles(rawContents);
          dataObj.filesLoading = false;
          updateGitHubTreeInPlace(dataObj);
        })
        .catch(() => {
          if (lpState.token !== token) return;
          dataObj.filesLoading = false;
          updateGitHubTreeInPlace(dataObj);
        });
      return dataObj;
    }

    if (target.kind === 'blob') {
      const repoApi = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
      const cachedRepo = ghCache.get(`json:${repoApi}`);
      const repoInfo = cachedRepo ? cachedRepo.val : null;
      const ref = target.ref || 'HEAD';
      const filePath = target.path || '';
      const baseDir = filePath.includes('/') ? filePath.slice(0, filePath.lastIndexOf('/')) : '';
      const isImg = /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i.test(filePath);
      const isMd = /\.(md|mdx|markdown)$/i.test(filePath);
      const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${ghEncodePath(ref)}/${ghEncodePath(filePath)}`;

      if (isImg) {
        return { kind: 'blob', blobType: 'image', owner, repo, ref, path: filePath, repoInfo, rawUrl };
      }
      if (isMd) {
        const contentsApi = `${repoApi}/contents/${ghEncodePath(filePath)}?ref=${encodeURIComponent(ref)}`;
        try {
          const rendered = await ghCachedFetch(`html:${contentsApi}`, contentsApi, signal, { accept: 'application/vnd.github.html', asText: true, timeoutMs: 9000 });
          const cleaned = sanitizeGitHubHtml(rendered, { owner, repo, ref, baseDir, filePath });
          return { kind: 'blob', blobType: 'markdown', owner, repo, ref, path: filePath, repoInfo, html: cleaned.html, rawUrl };
        } catch (e) {
          if (e && e.status === 200) { /* noop */ }
        }
        try {
          const probe = await ghCachedFetch(`json:${contentsApi}`, contentsApi, signal);
          if (Array.isArray(probe)) {
            return loadGitHubData({ kind: 'tree', owner, repo, ref, path: filePath, href: target.href }, token, signal);
          }
        } catch (_) { /* try raw */ }
        const mdText = await ghCachedFetch(`raw:${rawUrl}`, rawUrl, signal, { accept: '', asText: true, timeoutMs: 8000 });
        return { kind: 'blob', blobType: 'markdown', owner, repo, ref, path: filePath, repoInfo, html: renderSimpleMarkdown(mdText, { owner, repo, ref, baseDir, filePath }), rawUrl };
      }

      // 代码或纯文本文件（可能是指向目录的相对链接，若 raw 404 则回退查目录）
      try {
        const codeText = await ghCachedFetch(`raw:${rawUrl}`, rawUrl, signal, { accept: '', asText: true, timeoutMs: 8000 });
        return { kind: 'blob', blobType: 'code', owner, repo, ref, path: filePath, repoInfo, code: codeText.slice(0, 220000), truncated: codeText.length > 220000, size: codeText.length, rawUrl };
      } catch (e) {
        const contentsApi = `${repoApi}/contents/${ghEncodePath(filePath)}?ref=${encodeURIComponent(ref)}`;
        const probe = await ghCachedFetch(`json:${contentsApi}`, contentsApi, signal);
        if (Array.isArray(probe)) {
          return loadGitHubData({ kind: 'tree', owner, repo, ref, path: filePath, href: target.href }, token, signal);
        }
        throw e;
      }
    }

    if (target.kind === 'issue') {
      const baseApi = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${encodeURIComponent(target.number)}`;
      const [issue, comments] = await Promise.all([
        ghCachedFetch(`full:${baseApi}`, baseApi, signal, { accept: 'application/vnd.github.full+json' }),
        ghCachedFetch(`full:${baseApi}/comments?per_page=8`, `${baseApi}/comments?per_page=8`, signal, { accept: 'application/vnd.github.full+json' }).catch(() => []),
      ]);
      const ctx = { owner, repo, ref: 'HEAD', baseDir: '' };
      return {
        kind: 'issue', owner, repo, isPR: target.isPR || Boolean(issue.pull_request), issue,
        bodyHtml: issue.body_html ? sanitizeGitHubHtml(issue.body_html, ctx).html : renderSimpleMarkdown(issue.body || '', ctx),
        comments: (Array.isArray(comments) ? comments : []).map((c) => ({
          user: (c.user && c.user.login) || 'user',
          avatar: (c.user && c.user.avatar_url) || '',
          createdAt: (c.created_at || '').slice(0, 10),
          html: c.body_html ? sanitizeGitHubHtml(c.body_html, ctx).html : renderSimpleMarkdown(c.body || '', ctx),
        })),
      };
    }

    if (target.kind === 'releases') {
      const api = target.tag
        ? `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/tags/${encodeURIComponent(target.tag)}`
        : `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases?per_page=6`;
      const raw = await ghCachedFetch(`full:${api}`, api, signal, { accept: 'application/vnd.github.full+json' });
      const list = Array.isArray(raw) ? raw : (raw ? [raw] : []);
      const ctx = { owner, repo, ref: 'HEAD', baseDir: '' };
      return {
        kind: 'releases', owner, repo,
        releases: list.map((r) => ({
          name: r.name || r.tag_name || 'Release',
          tag: r.tag_name || '',
          date: (r.published_at || r.created_at || '').slice(0, 10),
          prerelease: Boolean(r.prerelease),
          html: r.body_html ? sanitizeGitHubHtml(r.body_html, ctx).html : renderSimpleMarkdown(r.body || '', ctx),
          assets: (r.assets || []).slice(0, 6).map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url })),
        })),
      };
    }

    if (target.kind === 'commit') {
      const api = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(target.sha)}`;
      const c = await ghCachedFetch(`json:${api}`, api, signal);
      return { kind: 'commit', owner, repo, commit: c };
    }

    if (target.kind === 'user') {
      const uApi = `https://api.github.com/users/${encodeURIComponent(owner)}`;
      const [profile, repos] = await Promise.all([
        ghCachedFetch(`json:${uApi}`, uApi, signal),
        ghCachedFetch(`json:${uApi}/repos?sort=updated&per_page=10`, `${uApi}/repos?sort=updated&per_page=10`, signal).catch(() => []),
      ]);
      return { kind: 'user', owner, profile, repos: Array.isArray(repos) ? repos : [] };
    }

    if (target.kind === 'gist') {
      const api = `https://api.github.com/gists/${encodeURIComponent(target.gistId)}`;
      const gist = await ghCachedFetch(`json:${api}`, api, signal);
      return { kind: 'gist', gist };
    }
    return null;
  }

  function renderGitHubFilesHtml(owner, repo, ref, subPath, files, loading) {
    if (loading) return '<div class="mm-gh-loading" style="padding:14px"><span class="mm-gh-spin"></span><span>正在读取仓库目录…</span></div>';
    if (!Array.isArray(files) || !files.length) return '<div class="mm-gh-loading" style="padding:14px">暂无可显示的目录条目</div>';
    const rows = [];
    if (subPath) {
      const parentPath = subPath.includes('/') ? subPath.slice(0, subPath.lastIndexOf('/')) : '';
      const parentHref = parentPath
        ? `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/tree/${ghEncodePath(ref)}/${ghEncodePath(parentPath)}`
        : `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
      rows.push(`<button type="button" class="mm-gh-file is-dir" data-gh-nav="${escAttr(parentHref)}"><span class="mm-gh-file-l">${I.folder}<span>..（返回上级目录）</span></span><span class="mm-gh-file-sz">上级</span></button>`);
    }
    files.forEach((f) => {
      const isDir = f.type === 'dir';
      const navHref = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${isDir ? 'tree' : 'blob'}/${ghEncodePath(ref)}/${ghEncodePath(f.path)}`;
      rows.push(`<button type="button" class="mm-gh-file${isDir ? ' is-dir' : ''}" data-gh-nav="${escAttr(navHref)}">`
        + `<span class="mm-gh-file-l">${isDir ? I.folder : I.notes}<span>${esc(f.name)}${isDir ? '/' : ''}</span></span>`
        + `<span class="mm-gh-file-sz">${isDir ? '文件夹' : formatBytes(f.size)}</span></button>`);
    });
    return rows.join('');
  }

  function updateGitHubTreeInPlace(dataObj) {
    if (!ed.linkDialog || !ed.linkDialog.open || lpState.tab !== 'github' || lpState.ghData !== dataObj) return;
    const treeEl = $('details.mm-gh-tree', ed.linkDialog);
    if (!treeEl) return;
    const hint = $('[data-gh-tree-count]', treeEl);
    const slot = $('[data-gh-files-slot]', treeEl);
    if (hint) hint.textContent = Array.isArray(dataObj.files) ? `共 ${dataObj.files.length} 项 · 点击展开浏览目录与源码` : '点击查看';
    if (slot) slot.innerHTML = renderGitHubFilesHtml(dataObj.owner, dataObj.repo, dataObj.ref, dataObj.path, dataObj.files, false);
  }

  function renderGitHubHeroHtml(owner, repo, ref, repoInfo) {
    const repoRootHref = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const userHref = `https://github.com/${encodeURIComponent(owner)}`;
    const avatar = (repoInfo && repoInfo.owner && repoInfo.owner.avatar_url) || `https://github.com/${encodeURIComponent(owner)}.png?size=80`;
    const desc = (repoInfo && repoInfo.description) || (lpState.digest && lpState.digest.description) || '';
    const topics = (repoInfo && Array.isArray(repoInfo.topics)) ? repoInfo.topics.slice(0, 10) : [];
    const homepage = repoInfo && safeHref(repoInfo.homepage);
    const updated = repoInfo && (repoInfo.pushed_at || repoInfo.updated_at) ? String(repoInfo.pushed_at || repoInfo.updated_at).slice(0, 10) : '';
    const license = repoInfo && repoInfo.license && repoInfo.license.spdx_id && repoInfo.license.spdx_id !== 'NOASSERTION' ? repoInfo.license.spdx_id : '';
    return `<section class="mm-gh-hero">`
      + `<div class="mm-gh-hero-top">`
      + `<div class="mm-gh-repo-id">`
      + `<img class="mm-gh-avatar" src="${escAttr(avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">`
      + `<div><div class="mm-gh-repo-name"><button type="button" data-gh-nav="${escAttr(userHref)}">${esc(owner)}</button> / <button type="button" data-gh-nav="${escAttr(repoRootHref)}">${esc(repo)}</button></div>`
      + `<div class="mm-gh-repo-sub"><span class="mm-gh-pill">分支 ${esc(ref === 'HEAD' ? ((repoInfo && repoInfo.default_branch) || 'main') : ref)}</span>`
      + (license ? `<span class="mm-gh-pill">${esc(license)}</span>` : '')
      + (updated ? `<span>更新于 ${esc(updated)}</span>` : '')
      + `</div></div></div>`
      + (repoInfo ? `<div class="mm-gh-stats">`
        + `<span class="mm-gh-pill">${I.starFill}<span>${esc(formatCompactNum(repoInfo.stargazers_count))} Stars</span></span>`
        + `<span class="mm-gh-pill">${I.fork}<span>${esc(formatCompactNum(repoInfo.forks_count))} Forks</span></span>`
        + (repoInfo.language ? `<span class="mm-gh-pill is-lang">${esc(repoInfo.language)}</span>` : '')
        + `</div>` : '')
      + `</div>`
      + (desc ? `<p class="mm-gh-desc">${esc(desc)}</p>` : '')
      + (homepage ? `<div><a class="mm-gh-home" href="${escAttr(homepage)}" target="_blank" rel="noopener noreferrer">项目主页：${esc(homepage)} ↗</a></div>` : '')
      + (topics.length ? `<div class="mm-gh-topics">${topics.map((t) => `<span class="mm-gh-topic">#${esc(t)}</span>`).join('')}</div>` : '')
      + `</section>`;
  }

  function renderGitHubCrumbsHtml(owner, repo, ref, relPath, rightHtml = '') {
    const hasBack = lpState.ghHistory.length > 0;
    const repoRootHref = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const segs = String(relPath || '').split('/').filter(Boolean);
    if (!hasBack && !segs.length) return '';
    let acc = '';
    const crumbBtns = [`<button type="button" data-gh-nav="${escAttr(repoRootHref)}">${esc(owner)}/${esc(repo)}</button>`];
    segs.forEach((seg, idx) => {
      acc = acc ? `${acc}/${seg}` : seg;
      const isLast = idx === segs.length - 1;
      if (isLast) {
        crumbBtns.push(`<span>/</span><strong>${esc(seg)}</strong>`);
      } else {
        const dirHref = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/tree/${ghEncodePath(ref)}/${ghEncodePath(acc)}`;
        crumbBtns.push(`<span>/</span><button type="button" data-gh-nav="${escAttr(dirHref)}">${esc(seg)}</button>`);
      }
    });
    return `<nav class="mm-gh-nav" aria-label="仓库路径导航">`
      + `<div class="mm-gh-crumbs">`
      + (hasBack ? `<button type="button" class="mm-gh-back" data-gh-back>${I.back}<span>返回</span></button>` : '')
      + crumbBtns.join('')
      + `</div>`
      + (rightHtml ? `<div style="display:flex;align-items:center;gap:6px">${rightHtml}</div>` : '')
      + `</nav>`;
  }

  function renderCodeLinesHtml(codeText) {
    const lines = String(codeText || '').replace(/\r\n/g, '\n').split('\n');
    return `<div class="mm-gh-code">${lines.map((ln, idx) => `<div class="mm-gh-line"><span class="mm-gh-ln">${idx + 1}</span><span class="mm-gh-lc">${esc(ln) || ' '}</span></div>`).join('')}</div>`;
  }

  function renderGitHubStageHtml() {
    if (lpState.loadingGh) {
      return `<div class="mm-gh-wrap"><div class="mm-gh-inner"><div class="mm-gh-doc"><div class="mm-gh-loading"><span class="mm-gh-spin"></span><span>正在读取 GitHub 仓库内容与文档…</span></div></div></div></div>`;
    }
    const d = lpState.ghData;
    if (!d) {
      return `<div class="mm-gh-wrap"><div class="mm-gh-inner"><div class="mm-gh-doc"><div class="mm-gh-loading">`
        + `<span>暂未能直接读取该 GitHub 页面内容（${esc(lpState.ghError || '接口受限或仓库非公开')}）。</span>`
        + `<div style="display:flex;gap:8px;margin-top:6px"><button type="button" class="mm-lp-btn" data-lp-switch="shot">${I.camera}<span>查看网页快照</span></button><button type="button" class="mm-lp-btn" data-lp-switch="digest"><span>查看摘要速览</span></button></div>`
        + `</div></div></div></div>`;
    }

    if (d.kind === 'repo') {
      const openTree = Boolean(d.path) || !d.readmeHtml;
      const countTxt = d.filesLoading ? '正在读取目录…' : (Array.isArray(d.files) ? `共 ${d.files.length} 项 · 点击展开浏览目录与源码` : '点击查看仓库目录');
      return `<div class="mm-gh-wrap"><div class="mm-gh-inner">`
        + renderGitHubCrumbsHtml(d.owner, d.repo, d.ref, d.path)
        + renderGitHubHeroHtml(d.owner, d.repo, d.ref, d.repoInfo)
        + `<details class="mm-gh-tree"${openTree ? ' open' : ''}>`
        + `<summary><span class="mm-gh-tree-title">${I.folder}<span>${d.path ? `目录：/${esc(d.path)}` : '仓库文件目录'}</span></span><span class="mm-gh-tree-hint" data-gh-tree-count>${esc(countTxt)}</span></summary>`
        + `<div class="mm-gh-files" data-gh-files-slot>${renderGitHubFilesHtml(d.owner, d.repo, d.ref, d.path, d.files, d.filesLoading)}</div>`
        + `</details>`
        + (d.readmeHtml ? `<article class="mm-gh-doc"><div class="mm-gh-doc-bar"><span>${I.notes}<span>${esc(d.readmeFile || 'README.md')}</span></span><span style="font-weight:600;color:#7a6f65;font-size:11.5px">点击文档内相对链接可在窗口内继续预览</span></div><div class="mm-gh-md">${d.readmeHtml}</div></article>` : '')
        + `</div></div>`;
    }

    if (d.kind === 'blob') {
      const rightActs = `<a class="mm-lp-btn" style="height:26px;font-size:11.5px" href="${escAttr(d.rawUrl)}" target="_blank" rel="noopener noreferrer"><span>Raw 原文</span>${I.jump}</a>`;
      let bodyHtml = '';
      if (d.blobType === 'image') {
        bodyHtml = `<div style="padding:22px;display:grid;place-items:center;background:#faf7f0"><img src="${escAttr(d.rawUrl)}" alt="${escAttr(d.path)}" style="max-width:100%;max-height:460px;border-radius:8px"></div>`;
      } else if (d.blobType === 'markdown') {
        bodyHtml = `<div class="mm-gh-md">${d.html}</div>`;
      } else {
        bodyHtml = renderCodeLinesHtml(d.code);
      }
      const lineCount = d.blobType === 'code' ? `${String(d.code || '').split('\n').length} 行 · ${formatBytes(d.size)}${d.truncated ? '（已截取前 220 KB）' : ''}` : '';
      return `<div class="mm-gh-wrap"><div class="mm-gh-inner">`
        + renderGitHubCrumbsHtml(d.owner, d.repo, d.ref, d.path, rightActs)
        + `<article class="mm-gh-doc"><div class="mm-gh-doc-bar"><span>${I.notes}<span>${esc(d.path)}</span></span>`
        + `<span style="display:inline-flex;align-items:center;gap:8px;font-size:11.5px;color:#7a6f65">${lineCount ? esc(lineCount) : ''}${d.blobType === 'code' ? `<button type="button" class="mm-lp-btn" style="height:24px;padding:0 8px;font-size:11.5px" data-gh-copy-code>复制代码</button>` : ''}</span></div>`
        + bodyHtml + `</article></div></div>`;
    }

    if (d.kind === 'issue') {
      const iss = d.issue;
      const stateTxt = iss.state === 'open' ? '开放中 Open' : '已关闭 Closed';
      const stateBg = iss.state === 'open' ? '#dff3e8;color:#17663c' : '#ede6f7;color:#5b3896';
      const labels = (iss.labels || []).map((lb) => `<span class="mm-gh-topic">${esc(lb.name || '')}</span>`).join('');
      return `<div class="mm-gh-wrap"><div class="mm-gh-inner">`
        + renderGitHubCrumbsHtml(d.owner, d.repo, 'HEAD', `${d.isPR ? 'PR' : 'Issue'} #${iss.number}`)
        + `<section class="mm-gh-hero"><div class="mm-gh-repo-sub"><span class="mm-gh-pill" style="background:${stateBg}">${esc(stateTxt)}</span><span>${esc(d.isPR ? 'Pull Request' : 'Issue')} #${esc(iss.number)}</span>`
        + `<span>由 ${esc((iss.user && iss.user.login) || '')} 发布于 ${esc(String(iss.created_at || '').slice(0, 10))}</span></div>`
        + `<div class="mm-gh-repo-name">${esc(iss.title || '')}</div>`
        + (labels ? `<div class="mm-gh-topics">${labels}</div>` : '')
        + `</section>`
        + `<article class="mm-gh-doc"><div class="mm-gh-doc-bar"><span>${I.notes}<span>详细描述</span></span></div><div class="mm-gh-md">${d.bodyHtml || '<p style="color:#7a6f65">（无正文描述）</p>'}</div></article>`
        + d.comments.map((c) => `<article class="mm-gh-doc"><div class="mm-gh-doc-bar"><span><strong>${esc(c.user)}</strong> <small style="color:#7a6f65;font-weight:600">评论于 ${esc(c.createdAt)}</small></span></div><div class="mm-gh-md">${c.html}</div></article>`).join('')
        + `</div></div>`;
    }

    if (d.kind === 'releases') {
      return `<div class="mm-gh-wrap"><div class="mm-gh-inner">`
        + renderGitHubCrumbsHtml(d.owner, d.repo, 'HEAD', 'Releases 版本发布')
        + (d.releases.length ? d.releases.map((r) => `<article class="mm-gh-doc"><div class="mm-gh-doc-bar"><span>${I.tag}<span>${esc(r.name)} ${r.tag && r.tag !== r.name ? `(${esc(r.tag)})` : ''}</span></span><span style="font-size:11.5px;color:#7a6f65">${esc(r.date)}${r.prerelease ? ' · 预发布' : ''}</span></div>`
          + `<div class="mm-gh-md">${r.html || '<p style="color:#7a6f65">（无版本说明）</p>'}`
          + (r.assets.length ? `<hr><p><strong>发行附件：</strong>${r.assets.map((a) => `<a href="${escAttr(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.name)} (${esc(formatBytes(a.size))})</a>`).join(' · ')}</p>` : '')
          + `</div></article>`).join('') : '<div class="mm-gh-doc"><div class="mm-gh-loading">该仓库暂无公开发布的 Release 版本</div></div>')
        + `</div></div>`;
    }

    if (d.kind === 'commit') {
      const c = d.commit || {};
      const msg = (c.commit && c.commit.message) || '';
      const author = (c.commit && c.commit.author && c.commit.author.name) || (c.author && c.author.login) || '';
      const date = (c.commit && c.commit.author && String(c.commit.author.date || '').slice(0, 10)) || '';
      const files = Array.isArray(c.files) ? c.files.slice(0, 30) : [];
      return `<div class="mm-gh-wrap"><div class="mm-gh-inner">`
        + renderGitHubCrumbsHtml(d.owner, d.repo, 'HEAD', `Commit ${String(c.sha || '').slice(0, 7)}`)
        + `<section class="mm-gh-hero"><div class="mm-gh-repo-name" style="white-space:pre-wrap;font-size:15px">${esc(msg)}</div>`
        + `<div class="mm-gh-repo-sub"><span>作者：${esc(author)}</span><span>日期：${esc(date)}</span>`
        + (c.stats ? `<span class="mm-gh-pill">+${esc(c.stats.additions)} / -${esc(c.stats.deletions)}</span>` : '')
        + `</div></section>`
        + `<article class="mm-gh-doc"><div class="mm-gh-doc-bar"><span>${I.notes}<span>变更文件（${files.length}）</span></span></div>`
        + `<div class="mm-gh-files" style="max-height:none">${files.map((f) => `<div class="mm-gh-file" style="cursor:default"><span class="mm-gh-file-l">${I.notes}<span>${esc(f.filename)}</span></span><span class="mm-gh-file-sz">+${esc(f.additions)} / -${esc(f.deletions)}</span></div>`).join('')}</div></article>`
        + `</div></div>`;
    }

    if (d.kind === 'user') {
      const p = d.profile || {};
      return `<div class="mm-gh-wrap"><div class="mm-gh-inner">`
        + (lpState.ghHistory.length ? `<nav class="mm-gh-nav"><div class="mm-gh-crumbs"><button type="button" class="mm-gh-back" data-gh-back>${I.back}<span>返回</span></button><strong>@${esc(d.owner)}</strong></div></nav>` : '')
        + `<section class="mm-gh-hero"><div class="mm-gh-hero-top"><div class="mm-gh-repo-id">`
        + `<img class="mm-gh-avatar" src="${escAttr(p.avatar_url || '')}" alt="" loading="lazy" referrerpolicy="no-referrer">`
        + `<div><div class="mm-gh-repo-name">${esc(p.name || p.login || d.owner)} <small style="color:#72675c;font-weight:600">@${esc(p.login || d.owner)}</small></div>`
        + `<div class="mm-gh-repo-sub"><span class="mm-gh-pill">公开仓库 ${esc(p.public_repos || 0)}</span><span class="mm-gh-pill">关注者 ${esc(formatCompactNum(p.followers || 0))}</span>${p.location ? `<span>${esc(p.location)}</span>` : ''}</div></div></div></div>`
        + (p.bio ? `<p class="mm-gh-desc">${esc(p.bio)}</p>` : '')
        + `</section>`
        + (d.repos.length ? `<div class="mm-gh-grid">${d.repos.map((r) => `<button type="button" class="mm-gh-rcard" data-gh-nav="${escAttr(r.html_url)}"><strong>${esc(r.name)}</strong><p>${esc(r.description || '暂无简介')}</p><div class="mm-gh-repo-sub"><span class="mm-gh-pill">${I.starFill}<span>${esc(formatCompactNum(r.stargazers_count))}</span></span>${r.language ? `<span class="mm-gh-pill is-lang">${esc(r.language)}</span>` : ''}</div></button>`).join('')}</div>` : '')
        + `</div></div>`;
    }

    if (d.kind === 'gist') {
      const g = d.gist || {};
      const files = Object.values(g.files || {});
      return `<div class="mm-gh-wrap"><div class="mm-gh-inner">`
        + `<section class="mm-gh-hero"><div class="mm-gh-repo-name">${esc(g.description || `Gist · ${(files[0] && files[0].filename) || ''}`)}</div>`
        + `<div class="mm-gh-repo-sub"><span>作者：${esc((g.owner && g.owner.login) || 'anonymous')}</span><span>共 ${files.length} 个文件</span></div></section>`
        + files.map((f) => {
          const isMd = /\.(md|markdown)$/i.test(f.filename || '');
          const inner = isMd ? `<div class="mm-gh-md">${renderSimpleMarkdown(f.content || '')}</div>` : renderCodeLinesHtml((f.content || '').slice(0, 120000));
          return `<article class="mm-gh-doc"><div class="mm-gh-doc-bar"><span>${I.notes}<span>${esc(f.filename || 'file')}</span></span><span style="font-size:11.5px;color:#7a6f65">${esc(formatBytes(f.size || 0))}</span></div>${inner}</article>`;
        }).join('')
        + `</div></div>`;
    }
    return '';
  }

  async function ensureWebpageShot(href, token, signal) {
    const hit = shotCache.get(href);
    if (hit && Date.now() - hit.ts < 900000) return hit.val;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 24000);
    if (signal) signal.addEventListener('abort', () => ctrl.abort(), { once: true });
    try {
      const api = `https://api.microlink.io/?url=${encodeURIComponent(href)}&screenshot=true`;
      const res = await fetch(api, { credentials: 'omit', signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const d = (json && json.data) || {};
      const shotUrl = (d.screenshot && safeHref(d.screenshot.url)) || '';
      if (!shotUrl) throw new Error('未能生成页面快照');
      const val = {
        shotUrl,
        title: String(d.title || '').trim(),
        description: String(d.description || '').trim(),
        siteName: String(d.publisher || '').trim(),
        image: (d.image && safeHref(d.image.url)) || '',
      };
      shotCache.set(href, { ts: Date.now(), val });
      return val;
    } catch (e) {
      clearTimeout(timer);
      throw e;
    }
  }

  function triggerShotLoadIfNeeded() {
    if (lpState.shotData || lpState.loadingShot || !lpState.abort) return;
    let u;
    try { u = new URL(lpState.href, location.href); } catch (e) { return; }
    if (isPrivateHost(u.hostname) || navigator.onLine === false) {
      lpState.shotError = '当前为本地或离线环境，无法云端生成外部网页快照';
      return;
    }
    const token = lpState.token;
    const targetHref = lpState.href;
    lpState.loadingShot = true;
    lpState.shotError = '';
    ensureWebpageShot(targetHref, token, lpState.abort.signal)
      .then((val) => {
        if (lpState.token !== token || !ed.linkDialog || !ed.linkDialog.open) return;
        lpState.shotData = val;
        lpState.loadingShot = false;
        if (val.title && (!lpState.digest || !lpState.digest.title)) {
          lpState.digest = {
            title: val.title,
            siteName: val.siteName || u.hostname,
            description: val.description,
            image: val.image,
            headings: [],
            paras: (lpState.digest && lpState.digest.paras) || [],
            fetched: true,
          };
          const titleNode = $('[data-lp-title]', ed.linkDialog);
          if (titleNode) titleNode.textContent = val.title;
        }
        if (lpState.tab === 'shot') paintLinkPreviewBody();
      })
      .catch((err) => {
        if (lpState.token !== token || !ed.linkDialog || !ed.linkDialog.open) return;
        lpState.loadingShot = false;
        lpState.shotError = (err && err.message) || '生成快照超时';
        if (lpState.tab === 'shot') paintLinkPreviewBody();
      });
  }

  function triggerGitHubLoad(target, pushPrevHref = '') {
    if (!target || !ed.linkDialog) return;
    if (pushPrevHref) lpState.ghHistory.push(pushPrevHref);
    lpState.ghTarget = target;
    lpState.href = target.href;
    lpState.ghData = null;
    lpState.loadingGh = true;
    lpState.ghError = '';
    lpState.shotData = null;
    lpState.loadingShot = false;
    lpState.shotZoom = false;

    const firstSeg = $('[data-lp-tab="github"]', ed.linkDialog);
    if (firstSeg) {
      firstSeg.textContent = target.kind === 'blob' ? '文件预览' : target.kind === 'issue' ? '议题预览' : target.kind === 'gist' ? '代码片段' : '仓库预览';
    }
    const urlEl = $('.mm-lp-url', ed.linkDialog);
    if (urlEl) { urlEl.textContent = target.href; urlEl.title = target.href; }
    const openBtn = $('a.mm-lp-btn.is-primary', ed.linkDialog);
    if (openBtn) openBtn.setAttribute('href', target.href);

    if (lpState.abort) lpState.abort.abort();
    const abort = new AbortController();
    lpState.abort = abort;
    const token = ++lpState.token;
    paintLinkPreviewBody();

    loadGitHubData(target, token, abort.signal)
      .then((data) => {
        if (lpState.token !== token || !ed.linkDialog || !ed.linkDialog.open) return;
        lpState.ghData = data;
        lpState.loadingGh = false;
        if (data) {
          const titleNode = $('[data-lp-title]', ed.linkDialog);
          const nextTitle = (data.repoInfo && `${data.owner}/${data.repo}${data.repoInfo.description ? ` · ${data.repoInfo.description}` : ''}`)
            || (data.issue && `#${data.issue.number} ${data.issue.title || ''} · ${data.owner}/${data.repo}`)
            || (data.profile && `${data.profile.name || data.owner} (@${data.owner})`)
            || (data.gist && (data.gist.description || `Gist · ${data.gist.id}`))
            || (data.owner && data.repo ? `${data.owner}/${data.repo}${data.path ? `/${data.path}` : ''}` : '');
          if (titleNode && nextTitle) titleNode.textContent = nextTitle;
          if (!lpState.digest || !lpState.digest.fetched) {
            lpState.digest = {
              title: nextTitle || `${data.owner || ''}/${data.repo || ''}`,
              siteName: 'GitHub',
              description: (data.repoInfo && data.repoInfo.description) || (data.issue && data.issue.title) || (data.profile && data.profile.bio) || '',
              image: (data.repoInfo && data.repoInfo.owner && data.repoInfo.owner.avatar_url) || '',
              headings: (data.repoInfo && Array.isArray(data.repoInfo.topics) && data.repoInfo.topics.length) ? data.repoInfo.topics.map((t) => `#${t}`) : [],
              paras: [],
              fetched: true,
            };
            lpState.loadingDigest = false;
          }
        }
        if (lpState.tab === 'github') paintLinkPreviewBody();
      })
      .catch((err) => {
        if (lpState.token !== token || !ed.linkDialog || !ed.linkDialog.open) return;
        lpState.loadingGh = false;
        lpState.ghError = (err && err.rateLimited) ? 'GitHub 匿名接口频率暂时达上限' : ((err && err.message) || '读取失败');
        if (lpState.tab === 'github') paintLinkPreviewBody();
      });
  }

  function parseHtmlDigest(htmlText, baseUrl, fallbackSite) {
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    const meta = (sel) => { const el = doc.querySelector(sel); return el ? (el.getAttribute('content') || '').trim() : ''; };
    const title = meta('meta[property="og:title"]') || meta('meta[name="twitter:title"]') || (doc.title || '').trim() || ((doc.querySelector('h1') && doc.querySelector('h1').textContent) || '').trim();
    const siteName = meta('meta[property="og:site_name"]') || fallbackSite;
    const description = meta('meta[property="og:description"]') || meta('meta[name="description"]') || meta('meta[name="twitter:description"]');
    let image = meta('meta[property="og:image"]');
    if (image) { try { image = new URL(image, baseUrl).href; } catch (e) { image = ''; } }
    doc.querySelectorAll('script, style, noscript, nav, footer, dialog, template, svg').forEach((n) => n.remove());
    const scope = doc.querySelector('main, article, [role="main"]') || doc.body;
    const headings = [];
    const paras = [];
    if (scope) {
      scope.querySelectorAll('h1, h2, h3').forEach((h) => {
        const t = h.textContent.replace(/\s+/g, ' ').trim();
        if (t && t.length >= 2 && t.length <= 90 && t !== title && !headings.includes(t) && headings.length < 6) headings.push(t);
      });
      scope.querySelectorAll('p, blockquote, li').forEach((p) => {
        const t = p.textContent.replace(/\s+/g, ' ').trim();
        if (t && t.length >= 20 && !paras.includes(t) && paras.length < 4) paras.push(t.slice(0, 220));
      });
    }
    return { title, siteName, description, image, headings, paras, fetched: true };
  }

  async function loadLinkDigest(u, sameOrigin, token, signal) {
    // 1) 同源或允许 CORS 的网页/文本：直接读取并提取标题、提纲与正文摘要
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      signal.addEventListener('abort', () => ctrl.abort(), { once: true });
      const res = await fetch(u.href, { credentials: sameOrigin ? 'same-origin' : 'omit', signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('text/html') || (!ct && sameOrigin)) {
          const txt = await res.text();
          if (lpState.token === token) return parseHtmlDigest(txt.slice(0, 260000), u.href, sameOrigin ? '本站课程页面' : u.hostname);
        } else if (ct.includes('json') || ct.includes('text/plain') || ct.includes('markdown')) {
          const txt = (await res.text()).trim();
          if (lpState.token === token) return { title: u.pathname.split('/').filter(Boolean).pop() || u.hostname, siteName: u.hostname, description: '', image: '', headings: [], paras: txt ? [txt.slice(0, 600)] : [], fetched: true };
        }
      }
    } catch (e) { /* 跨域站点未开 CORS 时走公网元数据提取或结构化摘要兜底 */ }

    // 2) 公网外部网页：调用免密钥 CORS 元数据接口读取标题、简介、站点名与配图
    if (!sameOrigin && !isPrivateHost(u.hostname) && navigator.onLine !== false) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4500);
        signal.addEventListener('abort', () => ctrl.abort(), { once: true });
        const api = `https://api.microlink.io/?url=${encodeURIComponent(u.href)}`;
        const res = await fetch(api, { credentials: 'omit', signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
          const json = await res.json();
          const d = json && json.data;
          if (d && (d.title || d.description)) {
            return {
              title: String(d.title || '').trim(),
              siteName: String(d.publisher || u.hostname).trim(),
              description: String(d.description || '').trim(),
              image: (d.image && safeHref(d.image.url)) || '',
              headings: d.author ? [`作者／来源：${d.author}`] : [],
              paras: [],
              fetched: true,
            };
          }
        }
      } catch (e) { /* ignore */ }
    }
    return { title: '', siteName: sameOrigin ? '本站课程页面' : u.hostname, description: '', image: '', headings: [], paras: [], fetched: false };
  }

  function paintLinkPreviewBody() {
    const dlgEl = ed.linkDialog;
    if (!dlgEl || !dlgEl.open) return;
    const stage = $('[data-lp-stage]', dlgEl);
    const strip = $('[data-lp-strip]', dlgEl);
    const titleNode = $('[data-lp-title]', dlgEl);
    if (!stage) return;

    const dg = lpState.digest;
    if (titleNode && dg && dg.title && lpState.tab !== 'github') titleNode.textContent = dg.title;
    $$('[data-lp-tab]', dlgEl).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lpTab === lpState.tab)));

    if (/^mailto:/i.test(lpState.href)) {
      const addr = lpState.href.replace(/^mailto:/i, '').split('?')[0];
      stage.innerHTML = `<div class="mm-lp-digest"><div class="mm-lp-card"><span class="mm-lp-card-site">${I.mail}<span>电子邮件链接</span></span>`
        + `<h3>${esc(lpState.anchorText || addr)}</h3>`
        + `<dl class="mm-lp-urlgrid"><dt>收件地址</dt><dd>${esc(addr)}</dd></dl>`
        + (lpState.noteCtx ? `<div class="mm-lp-ctx"><b>笔记上下文</b>（《${esc(lpState.noteTitle)}》）：<br>${esc(lpState.noteCtx)}</div>` : '')
        + `</div></div>`;
      if (strip) strip.hidden = true;
      return;
    }

    let u;
    try { u = new URL(lpState.href, location.href); } catch (e) { return; }
    const sameOrigin = u.origin === location.origin;

    if (lpState.tab === 'github') {
      if (strip) strip.hidden = true;
      stage.innerHTML = renderGitHubStageHtml();
      return;
    }

    if (lpState.tab === 'shot') {
      if (strip) strip.hidden = true;
      triggerShotLoadIfNeeded();
      if (lpState.loadingShot) {
        stage.innerHTML = `<div class="mm-lp-shotwrap"><div class="mm-lp-shotbox">`
          + `<div class="mm-lp-shotbar"><span class="mm-lp-shotdots"><i></i><i></i><i></i></span><span>${esc(u.host)} · 正在渲染网页实景快照…</span><span></span></div>`
          + `<div class="mm-gh-loading" style="padding:52px 24px"><span class="mm-gh-spin"></span><span>该网站限制 iframe 直接嵌入，正在为您生成高清网页快照画面（首次约需数秒）…</span>`
          + (dg && dg.description ? `<p style="max-width:560px;margin:8px 0 0;color:#4a4037;font-size:13px;line-height:1.6">${esc(dg.description)}</p>` : '')
          + `</div></div></div>`;
        return;
      }
      if (lpState.shotData && lpState.shotData.shotUrl) {
        stage.innerHTML = `<div class="mm-lp-shotwrap"><div class="mm-lp-shotbox${lpState.shotZoom ? ' is-zoom' : ''}" data-lp-shotbox>`
          + `<div class="mm-lp-shotbar"><span class="mm-lp-shotdots"><i></i><i></i><i></i></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(u.href)}</span>`
          + `<button type="button" class="mm-lp-btn" style="height:24px;padding:0 8px;font-size:11.5px" data-lp-shot-zoom>${lpState.shotZoom ? '适应窗口' : '放大看细节'}</button></div>`
          + `<img class="mm-lp-shotimg" data-lp-shot-zoom src="${escAttr(lpState.shotData.shotUrl)}" alt="${escAttr((dg && dg.title) || u.hostname)}">`
          + `</div></div>`;
        return;
      }
      stage.innerHTML = `<div class="mm-lp-shotwrap"><div class="mm-lp-shotbox">`
        + `<div class="mm-lp-shotbar"><span class="mm-lp-shotdots"><i></i><i></i><i></i></span><span>${esc(u.host)}</span><span></span></div>`
        + `<div class="mm-gh-loading" style="padding:44px 24px"><span>${esc(lpState.shotError || '该页面暂无法生成快照画面')}</span>`
        + `<div style="display:flex;gap:8px;margin-top:6px"><button type="button" class="mm-lp-btn" data-lp-shot-retry>重试生成快照</button><button type="button" class="mm-lp-btn" data-lp-switch="digest">查看摘要速览</button></div></div>`
        + `</div></div>`;
      return;
    }

    if (lpState.tab === 'image') {
      if (strip) strip.hidden = true;
      stage.innerHTML = `<div class="mm-lp-imgstage"><img src="${escAttr(u.href)}" alt="${escAttr(lpState.anchorText || '图片预览')}"></div>`;
      return;
    }
    if (lpState.tab === 'media') {
      if (strip) strip.hidden = true;
      const emb = videoEmbedOf(u);
      if (emb) {
        stage.innerHTML = `<iframe class="mm-lp-frame" src="${escAttr(emb)}" allowfullscreen referrerpolicy="no-referrer"></iframe>`;
      } else if (/\.(mp3|m4a|wav|flac|aac)$/i.test(u.pathname)) {
        stage.innerHTML = `<div class="mm-lp-imgstage"><audio controls src="${escAttr(u.href)}" style="width:min(480px,90%)"></audio></div>`;
      } else {
        stage.innerHTML = `<div class="mm-lp-imgstage"><video controls src="${escAttr(u.href)}" style="max-width:100%;max-height:100%;border-radius:10px"></video></div>`;
      }
      return;
    }
    if (lpState.tab === 'frame' || lpState.tab === 'pdf') {
      if (strip) {
        if (!sameOrigin && lpState.tab === 'frame') {
          const sumTxt = dg && dg.description ? `内容提要：${dg.description}` : '若目标网站拒绝嵌入连接或画面空白，可一键切换为“网页快照”或“摘要速览”';
          strip.innerHTML = `<span>${esc(sumTxt)}</span><span class="mm-lp-strip-btns"><button type="button" data-lp-switch="shot">切换网页快照</button><button type="button" data-lp-switch="digest">查看摘要速览</button></span>`;
          strip.hidden = false;
        } else {
          strip.hidden = true;
        }
      }
      const existingFrame = $('iframe.mm-lp-frame', stage);
      if (existingFrame && existingFrame.dataset.src === u.href) return;
      stage.innerHTML = `<div class="mm-lp-loadbar" data-lp-loadbar></div>`
        + `<iframe class="mm-lp-frame" data-src="${escAttr(u.href)}" src="${escAttr(u.href)}"${lpState.tab === 'pdf' ? '' : ' sandbox="allow-scripts allow-same-origin allow-forms allow-popups"'} referrerpolicy="no-referrer" title="超链接页面预览"></iframe>`;
      const fr = $('iframe.mm-lp-frame', stage);
      const bar = $('[data-lp-loadbar]', stage);
      if (fr && bar) {
        const done = () => { bar.hidden = true; };
        fr.addEventListener('load', done, { once: true });
        setTimeout(done, 3500);
      }
      return;
    }

    // 摘要速览视图（digest）
    if (strip) strip.hidden = true;
    const dispTitle = (dg && dg.title) || lpState.anchorText || decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '') || u.hostname;
    const siteBadge = (dg && dg.siteName) || (sameOrigin ? '本站课程页面' : u.hostname);
    const pathParts = decodeURIComponent(u.pathname || '/').split('/').filter(Boolean);
    const queryPairs = Array.from(u.searchParams.entries()).slice(0, 6);
    stage.innerHTML = `<div class="mm-lp-digest"><article class="mm-lp-card">`
      + `<span class="mm-lp-card-site">${lpState.ghTarget ? I.github : I.globe}<span>${esc(siteBadge)}</span></span>`
      + `<h3>${esc(dispTitle)}</h3>`
      + (lpState.loadingDigest ? '<p class="mm-lp-desc" style="color:#7a6f65">正在读取链接标题与内容概要…</p>' : '')
      + (dg && dg.description ? `<p class="mm-lp-desc">${esc(dg.description)}</p>` : '')
      + (dg && dg.image ? `<div class="mm-lp-cover"><img src="${escAttr(dg.image)}" alt="" loading="lazy"></div>` : '')
      + (dg && dg.headings && dg.headings.length ? `<div class="mm-lp-sec"><h4>页面章节与要点提纲</h4><div class="mm-lp-outline">${dg.headings.map((h) => `<span>${esc(h)}</span>`).join('')}</div></div>` : '')
      + (dg && dg.paras && dg.paras.length ? `<div class="mm-lp-sec"><h4>正文片段速览</h4><div class="mm-lp-paras">${dg.paras.map((p) => `<p>${esc(p)}</p>`).join('')}</div></div>` : '')
      + `<div class="mm-lp-sec"><h4>链接地址信息</h4><dl class="mm-lp-urlgrid">`
      + `<dt>站点域名</dt><dd>${esc(u.host)}</dd>`
      + (pathParts.length ? `<dt>路径层级</dt><dd>/${esc(pathParts.join(' / '))}</dd>` : '')
      + (queryPairs.length ? `<dt>链接参数</dt><dd>${esc(queryPairs.map(([k, v]) => `${k}=${v}`).join(' & '))}</dd>` : '')
      + (u.hash ? `<dt>页内锚点</dt><dd>${esc(decodeURIComponent(u.hash))}</dd>` : '')
      + `</dl></div>`
      + (lpState.noteCtx ? `<div class="mm-lp-ctx"><b>所在笔记段落</b>（《${esc(lpState.noteTitle)}》）：<br>${esc(lpState.noteCtx)}</div>` : '')
      + `</article></div>`;
  }

  function closeLinkPreview() {
    if (lpState.abort) { lpState.abort.abort(); lpState.abort = null; }
    lpState.anchorEl = null;
    lpState.ghHistory = [];
    if (ed.linkDialog && ed.linkDialog.open) {
      ed.linkDialog.innerHTML = '';
      ed.linkDialog.close();
    }
  }

  function openLinkPreview(rawHref, { anchorText = '', anchorEl = null } = {}) {
    const href = safeHref(rawHref);
    if (!href || !ed.linkDialog) return;
    closeDatePicker();
    if (lpState.abort) lpState.abort.abort();
    const token = ++lpState.token;
    const abort = new AbortController();
    lpState.href = href;
    lpState.anchorText = anchorText || '';
    lpState.anchorEl = anchorEl && anchorEl.isConnected ? anchorEl : null;
    lpState.max = false;
    lpState.abort = abort;
    lpState.digest = null;
    lpState.ghTarget = null;
    lpState.ghHistory = [];
    lpState.ghData = null;
    lpState.loadingGh = false;
    lpState.ghError = '';
    lpState.shotData = null;
    lpState.loadingShot = false;
    lpState.shotError = '';
    lpState.shotZoom = false;
    lpState.tabs = [];

    let noteCtx = '';
    let noteTitle = '';
    if (lpState.anchorEl && ed.memo && !shut(ed.memo)) {
      noteTitle = nameOf(ed.memo);
      const blkEl = lpState.anchorEl.closest('.mm-b[data-id]');
      const blk = blkEl ? blockOf(blkEl.dataset.id) : null;
      if (blk) noteCtx = textOf(blk).replace(/\s+/g, ' ').trim().slice(0, 200);
    }
    lpState.noteCtx = noteCtx;
    lpState.noteTitle = noteTitle;

    const isMail = /^mailto:/i.test(href);
    let u = null;
    let sameOrigin = false;
    let kindLabel = '外部网页';
    let favHtml = I.globe;

    if (isMail) {
      lpState.tab = 'mail';
      lpState.loadingDigest = false;
      kindLabel = '邮件地址';
      favHtml = I.mail;
    } else {
      u = new URL(href, location.href);
      sameOrigin = u.origin === location.origin;
      const ghTarget = !sameOrigin ? parseGitHubTarget(u) : null;
      const isImg = !ghTarget && /\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i.test(u.pathname);
      const isPdf = !ghTarget && /\.pdf$/i.test(u.pathname);
      const isMedia = !ghTarget && (/\.(mp4|webm|ogg|mov|mp3|m4a|wav|flac|aac)$/i.test(u.pathname) || Boolean(videoEmbedOf(u)));
      if (ghTarget) {
        lpState.ghTarget = ghTarget;
        lpState.tab = 'github';
        lpState.loadingGh = true;
        lpState.loadingDigest = false;
        kindLabel = 'GitHub 预览';
        favHtml = I.github;
        const ghTabLabel = ghTarget.kind === 'blob' ? '文件预览' : ghTarget.kind === 'issue' ? '议题预览' : ghTarget.kind === 'gist' ? '代码片段' : '仓库预览';
        lpState.tabs = [
          { id: 'github', label: ghTabLabel },
          { id: 'shot', label: '网页快照' },
          { id: 'digest', label: '摘要速览' },
        ];
      } else if (isImg) {
        lpState.tab = 'image'; kindLabel = '图片预览'; lpState.loadingDigest = false;
      } else if (isPdf) {
        lpState.tab = 'pdf'; kindLabel = 'PDF 文档'; lpState.loadingDigest = false;
      } else if (isMedia) {
        lpState.tab = 'media'; kindLabel = '音视频预览'; lpState.loadingDigest = false;
      } else if (sameOrigin) {
        kindLabel = '本站页面';
        lpState.tab = 'frame';
        lpState.loadingDigest = true;
        lpState.tabs = [
          { id: 'frame', label: '网页画面' },
          { id: 'digest', label: '摘要速览' },
        ];
      } else if (NO_FRAME_HOSTS.test(u.hostname)) {
        kindLabel = '网页预览';
        lpState.tab = 'shot';
        lpState.loadingDigest = true;
        lpState.tabs = [
          { id: 'shot', label: '网页快照' },
          { id: 'digest', label: '摘要速览' },
        ];
      } else {
        kindLabel = '网页预览';
        lpState.tab = 'frame';
        lpState.loadingDigest = true;
        lpState.tabs = [
          { id: 'frame', label: '网页画面' },
          { id: 'shot', label: '网页快照' },
          { id: 'digest', label: '摘要速览' },
        ];
      }
      if (!ghTarget) {
        const initial = (u.hostname.replace(/^www\./i, '')[0] || 'W').toUpperCase();
        favHtml = sameOrigin ? '云' : (!isPrivateHost(u.hostname) && navigator.onLine !== false
          ? `<img src="${escAttr(`${u.origin}/favicon.ico`)}" alt="" onerror="this.replaceWith(document.createTextNode('${escAttr(initial)}'))">`
          : esc(initial));
      }
    }

    const dlgEl = ed.linkDialog;
    dlgEl.classList.remove('is-max');
    dlgEl.classList.toggle('is-compact', isMail);
    const canEdit = Boolean(lpState.anchorEl && !ed.readonly && ed.memo && !shut(ed.memo));
    const initTitle = anchorText && anchorText !== href
      ? anchorText
      : (lpState.ghTarget && lpState.ghTarget.owner
        ? `${lpState.ghTarget.owner}${lpState.ghTarget.repo ? `/${lpState.ghTarget.repo}` : ''}${lpState.ghTarget.path ? `/${lpState.ghTarget.path}` : ''}`
        : (u ? (decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '') || u.hostname) : href));

    dlgEl.innerHTML = `<header class="mm-lp-bar">`
      + `<div class="mm-lp-id"><span class="mm-lp-fav">${favHtml}</span>`
      + `<div class="mm-lp-meta"><div class="mm-lp-title-row"><strong data-lp-title>${esc(initTitle)}</strong><span class="mm-lp-kind${sameOrigin ? ' is-same' : ''}">${esc(kindLabel)}</span></div>`
      + `<small class="mm-lp-url" title="${escAttr(href)}">${esc(href)}</small></div></div>`
      + `<div class="mm-lp-acts">`
      + (lpState.tabs.length ? `<div class="mm-lp-seg" role="group" aria-label="预览模式">${lpState.tabs.map((tb) => `<button type="button" data-lp-tab="${escAttr(tb.id)}" aria-pressed="${lpState.tab === tb.id}">${esc(tb.label)}</button>`).join('')}</div>` : '')
      + (canEdit ? `<button type="button" class="mm-lp-btn" data-lp-edit title="修改或移除这条超链接">${I.compose}<span>编辑</span></button>` : '')
      + `<button type="button" class="mm-lp-btn" data-lp-copy title="复制链接地址">${I.copy}<span data-lp-copy-txt>复制</span></button>`
      + (!isMail ? `<button type="button" class="mm-lp-btn is-icon" data-lp-max title="放大或还原预览窗口" aria-label="放大或还原预览窗口">${I.expand}</button>` : '')
      + `<a class="mm-lp-btn is-primary" href="${escAttr(href)}" target="_blank" rel="noopener noreferrer"><span>${isMail ? '写邮件' : '新标签页打开'}</span>${I.jump}</a>`
      + `<button type="button" class="mm-lp-btn is-icon" data-lp-close title="关闭预览（Esc）" aria-label="关闭预览">${I.x}</button>`
      + `</div></header>`
      + `<div class="mm-lp-strip" data-lp-strip hidden></div>`
      + `<div class="mm-lp-stage" data-lp-stage></div>`;

    if (!dlgEl.open) dlgEl.showModal();

    if (lpState.ghTarget) {
      triggerGitHubLoad(lpState.ghTarget);
      return;
    }

    paintLinkPreviewBody();

    if (lpState.tabs.length && u) {
      loadLinkDigest(u, sameOrigin, token, abort.signal).then((dg) => {
        if (lpState.token !== token || !dlgEl.open) return;
        lpState.digest = dg;
        lpState.loadingDigest = false;
        const titleNode = $('[data-lp-title]', dlgEl);
        if (titleNode && dg && dg.title) titleNode.textContent = dg.title;
        if (lpState.tab === 'digest') paintLinkPreviewBody();
        else if (!sameOrigin && lpState.tab === 'frame' && dg && dg.description) {
          const strip = $('[data-lp-strip]', dlgEl);
          if (strip && !strip.hidden) {
            const sp = $('span', strip);
            if (sp) sp.textContent = `内容提要：${dg.description}`;
          }
        }
      });
    }
  }

  function wireDateAndLinkPreview() {
    if (ed.calPop) return;
    const calPop = document.createElement('div');
    calPop.className = 'mm-cal-pop';
    calPop.hidden = true;
    calPop.setAttribute('role', 'dialog');
    calPop.setAttribute('aria-label', '选择日期');
    document.body.appendChild(calPop);
    ed.calPop = calPop;

    const linkDialog = document.createElement('dialog');
    linkDialog.className = 'mm-lp-dialog';
    linkDialog.setAttribute('aria-label', '超链接内容预览');
    document.body.appendChild(linkDialog);
    ed.linkDialog = linkDialog;

    // 日历浮窗内部交互
    calPop.addEventListener('mousedown', (ev) => ev.stopPropagation());
    calPop.addEventListener('mouseover', (ev) => {
      const cell = ev.target.closest('[data-cal-pick]');
      const key = cell ? cell.dataset.calPick : '';
      if (key !== calState.hoverKey) {
        calState.hoverKey = key;
        const hintEl = $('[data-cal-hint]', calPop);
        if (hintEl) hintEl.textContent = calHintText(key || calState.value);
      }
    });
    calPop.addEventListener('mouseleave', () => {
      if (calState.hoverKey) {
        calState.hoverKey = '';
        const hintEl = $('[data-cal-hint]', calPop);
        if (hintEl) hintEl.textContent = calHintText(calState.value);
      }
    });
    calPop.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const ymBtn = ev.target.closest('[data-cal-ym-toggle]');
      if (ymBtn) { calState.ymOpen = !calState.ymOpen; paintCalPop(); positionCalPop(); return; }
      const mNav = ev.target.closest('[data-cal-month]');
      if (mNav) {
        const d = new Date(calState.viewYear, calState.viewMonth + Number(mNav.dataset.calMonth), 1);
        calState.viewYear = d.getFullYear();
        calState.viewMonth = d.getMonth();
        paintCalPop();
        return;
      }
      const yNav = ev.target.closest('[data-cal-year]');
      if (yNav) { calState.viewYear += Number(yNav.dataset.calYear); paintCalPop(); return; }
      if (ev.target.closest('[data-cal-curmonth]')) {
        const t0 = today();
        calState.viewYear = t0.getFullYear();
        calState.viewMonth = t0.getMonth();
        calState.ymOpen = false;
        paintCalPop();
        return;
      }
      const setY = ev.target.closest('[data-cal-sety]');
      if (setY) { calState.viewYear = Number(setY.dataset.calSety); paintCalPop(); return; }
      const setM = ev.target.closest('[data-cal-setm]');
      if (setM) { calState.viewMonth = Number(setM.dataset.calSetm); calState.ymOpen = false; paintCalPop(); positionCalPop(); return; }
      if (ev.target.closest('[data-cal-clear]')) {
        if (!calState.required) {
          const cb = calState.onPick;
          closeDatePicker();
          if (cb) cb('');
        }
        return;
      }
      const pick = ev.target.closest('[data-cal-pick]');
      if (pick) {
        const nextVal = pick.dataset.calPick;
        const cb = calState.onPick;
        closeDatePicker();
        if (cb) cb(nextVal);
      }
    });

    // 全局触发器委托（同时覆盖主面板 ed.view 与顶层模态框 ed.dialog）
    document.addEventListener('click', (ev) => {
      const dpClear = ev.target.closest('[data-mm-dp-clear]');
      if (dpClear) {
        ev.preventDefault();
        ev.stopPropagation();
        const wrap = dpClear.closest('[data-mm-dp]');
        if (calState.open && calState.wrap === wrap) closeDatePicker();
        setDateFieldValue(wrap, '', { fire: true });
        return;
      }
      const dpOpen = ev.target.closest('[data-mm-dp-open]');
      if (dpOpen) {
        ev.preventDefault();
        const wrap = dpOpen.closest('[data-mm-dp]');
        if (!wrap) return;
        const inp = $('input[type="hidden"]', wrap);
        const req = wrap.dataset.dpReq === '1';
        const isComposerDue = Boolean(inp && inp.hasAttribute('data-td-due-in'));
        openDatePicker(dpOpen, {
          value: inp ? inp.value : '',
          required: req,
          reanchor: isComposerDue ? '.mm-td-composer [data-mm-dp-open]' : '',
          onPick: (nextVal) => {
            const targetWrap = isComposerDue ? ($('.mm-td-composer [data-mm-dp]') || wrap) : wrap;
            setDateFieldValue(targetWrap, nextVal, { fire: true });
          },
        });
        return;
      }
      const duePick = ev.target.closest('[data-td-due-pick]');
      if (duePick) {
        ev.preventDefault();
        const id = duePick.dataset.tdDuePick;
        const item = S.todos.items.find((x) => x.id === id);
        if (!item) return;
        openDatePicker(duePick, {
          value: item.due || '',
          required: false,
          reanchor: `[data-td-due-pick="${CSS.escape ? CSS.escape(id) : id}"]`,
          onPick: (nextVal) => updateTodoItem(id, { due: nextVal }),
        });
        return;
      }
      const prevLink = ev.target.closest('[data-mm-preview-link]');
      if (prevLink) {
        if (IS_MAC ? ev.metaKey : ev.ctrlKey) return;
        ev.preventDefault();
        openLinkPreview(prevLink.dataset.mmPreviewLink, { anchorText: prevLink.textContent.trim() });
      }
    });

    document.addEventListener('mousedown', (ev) => {
      if (calState.open && !calPop.contains(ev.target) && !(calState.trigger && calState.trigger.contains(ev.target))) closeDatePicker();
    });
    window.addEventListener('resize', () => { if (calState.open) positionCalPop(); });
    document.addEventListener('scroll', (ev) => {
      if (calState.open && !calPop.contains(ev.target)) positionCalPop();
    }, true);

    if (ed.dialog) {
      ed.dialog.addEventListener('cancel', (ev) => {
        if (calState.open) { ev.preventDefault(); closeDatePicker(); }
      });
      ed.dialog.addEventListener('close', () => { if (calState.open) closeDatePicker(); });
    }

    // 超链接预览弹窗交互
    linkDialog.addEventListener('close', () => {
      if (lpState.abort) { lpState.abort.abort(); lpState.abort = null; }
      lpState.anchorEl = null;
    });
    linkDialog.addEventListener('click', (ev) => {
      if (ev.target === linkDialog || ev.target.closest('[data-lp-close]')) { closeLinkPreview(); return; }
      const tabBtn = ev.target.closest('[data-lp-tab]');
      if (tabBtn) { lpState.tab = tabBtn.dataset.lpTab; paintLinkPreviewBody(); return; }
      const swBtn = ev.target.closest('[data-lp-switch]');
      if (swBtn) { lpState.tab = swBtn.dataset.lpSwitch; paintLinkPreviewBody(); return; }
      const ghAnchor = ev.target.closest('[data-gh-anchor]');
      if (ghAnchor) {
        ev.preventDefault();
        const slug = ghAnchor.dataset.ghAnchor || '';
        const escSlug = CSS.escape ? CSS.escape(slug) : slug.replace(/["\\]/g, '');
        const hit = slug && ($(`#${escSlug}`, linkDialog) || $(`#user-content-${escSlug}`, linkDialog));
        if (hit) hit.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const ghBack = ev.target.closest('[data-gh-back]');
      if (ghBack) {
        ev.preventDefault();
        const prevHref = lpState.ghHistory.pop();
        const prevTarget = prevHref && parseGitHubTarget(prevHref);
        if (prevTarget) {
          lpState.tab = 'github';
          triggerGitHubLoad(prevTarget);
        }
        return;
      }
      const ghNav = ev.target.closest('[data-gh-nav]');
      if (ghNav) {
        if (IS_MAC ? ev.metaKey : ev.ctrlKey) return;
        const nextHref = ghNav.dataset.ghNav || '';
        const nextTarget = parseGitHubTarget(nextHref);
        if (nextTarget) {
          ev.preventDefault();
          lpState.tab = 'github';
          const firstSeg = $('[data-lp-tab="github"]', linkDialog);
          if (firstSeg) {
            firstSeg.textContent = nextTarget.kind === 'blob' ? '文件预览' : nextTarget.kind === 'issue' ? '议题预览' : nextTarget.kind === 'gist' ? '代码片段' : '仓库预览';
          }
          triggerGitHubLoad(nextTarget, nextHref !== lpState.href ? lpState.href : '');
        }
        return;
      }
      const ghCopyCode = ev.target.closest('[data-gh-copy-code]');
      if (ghCopyCode) {
        const codeStr = (lpState.ghData && lpState.ghData.code) || '';
        if (codeStr && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(codeStr).catch(() => {});
        }
        ghCopyCode.textContent = '已复制代码';
        setTimeout(() => { if (ghCopyCode.isConnected) ghCopyCode.textContent = '复制代码'; }, 1600);
        return;
      }
      const shotZoom = ev.target.closest('[data-lp-shot-zoom]');
      if (shotZoom) {
        lpState.shotZoom = !lpState.shotZoom;
        const box = $('[data-lp-shotbox]', linkDialog);
        if (box) box.classList.toggle('is-zoom', lpState.shotZoom);
        const btn = $('button[data-lp-shot-zoom]', linkDialog);
        if (btn) btn.textContent = lpState.shotZoom ? '适应窗口' : '放大看细节';
        return;
      }
      if (ev.target.closest('[data-lp-shot-retry]')) {
        shotCache.delete(lpState.href);
        lpState.shotData = null;
        lpState.loadingShot = false;
        lpState.shotError = '';
        paintLinkPreviewBody();
        return;
      }
      const maxBtn = ev.target.closest('[data-lp-max]');
      if (maxBtn) {
        lpState.max = !lpState.max;
        linkDialog.classList.toggle('is-max', lpState.max);
        maxBtn.innerHTML = lpState.max ? I.shrink : I.expand;
        return;
      }
      const copyBtn = ev.target.closest('[data-lp-copy]');
      if (copyBtn) {
        const txtSpan = $('[data-lp-copy-txt]', copyBtn);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(lpState.href).catch(() => {});
        }
        if (txtSpan) {
          txtSpan.textContent = '已复制';
          setTimeout(() => { if (txtSpan.isConnected) txtSpan.textContent = '复制'; }, 1600);
        }
        return;
      }
      if (ev.target.closest('[data-lp-edit]')) {
        const aEl = lpState.anchorEl;
        closeLinkPreview();
        if (aEl && aEl.isConnected && !ed.readonly) {
          try {
            const range = document.createRange();
            range.selectNodeContents(aEl);
            const s = window.getSelection();
            s.removeAllRanges();
            s.addRange(range);
            const preset = getSel();
            if (preset && !preset.collapsed) {
              ed.sel = preset;
              askLink(preset);
            }
          } catch (e) { /* ignore */ }
        }
      }
    });
  }

  // ---------------- 列表、文件夹、标签筛选与待办事项 ----------------
  let listTimer = 0;
  function listSoon() { clearTimeout(listTimer); listTimer = setTimeout(() => { paintList(); paintFolders(); }, 250); }
  const folderLabel = (f) => (f === '*all' ? '全部笔记' : f === '*todos' ? '待办事项' : f === '*trash' ? '最近删除' : f === '' ? '笔记' : f);

  // 访达风格笔记颜色标签读取、改写与筛选助手
  const colorCustomName = (key) => {
    const rec = S.colors && S.colors.names && S.colors.names[key];
    const v = cleanColorName(rec && rec.v);
    return (v && COLOR_MAP[key] && v !== COLOR_MAP[key].def) ? v : '';
  };
  const colorName = (key) => colorCustomName(key) || (COLOR_MAP[key] ? COLOR_MAP[key].def : '');
  const colorTipName = (key) => {
    const c = COLOR_MAP[key];
    if (!c) return '';
    const custom = colorCustomName(key);
    return custom ? `${custom}（${c.def}）` : c.def;
  };
  const memoColors = (idOrMemo) => {
    const id = typeof idOrMemo === 'string' ? idOrMemo : (idOrMemo && idOrMemo.id) || '';
    const rec = id && S.colors && S.colors.notes && S.colors.notes[id];
    return rec ? cleanColorList(rec.c) : [];
  };
  function colorCounts(pool = null) {
    const counts = Object.fromEntries(FINDER_COLORS.map((c) => [c.key, 0]));
    (pool || liveMemos()).forEach((m) => {
      memoColors(m.id).forEach((k) => { if (k in counts) counts[k] += 1; });
    });
    return counts;
  }
  function paintToolbarColor() {
    if (!ed.view) return;
    const host = $('[data-mm-tb-color]', ed.view);
    const btn = $('[data-mm-menu="color"]', ed.view);
    if (!host || !btn) return;
    const m = ed.memo;
    btn.disabled = !m || Boolean(m.trashed);
    const cols = m ? memoColors(m.id) : [];
    if (!cols.length) {
      host.innerHTML = '<i class="mm-cbtn-empty"></i>';
      btn.title = '为本篇笔记设置颜色标签（访达风格）';
    } else {
      host.innerHTML = `<span class="mm-cdots">${cols.slice(0, 3).map((k) => `<i style="--cd:${COLOR_MAP[k].dot}"></i>`).join('')}</span>`;
      btn.title = `颜色标签：${cols.map(colorTipName).join('、')}（点击修改）`;
    }
  }
  function setMemoColors(id, nextList, opts = {}) {
    const m = S.memos.get(String(id || ''));
    if (!m || m.trashed) return false;
    const prev = memoColors(m.id);
    const next = cleanColorList(nextList);
    if (prev.length === next.length && prev.every((k, i) => k === next[i])) return false;
    S.colors.notes[m.id] = { c: next, at: Date.now() };
    S.colors.dirty = true;
    if (S.store) S.store.setMeta('colors', S.colors).catch(() => {});
    paintFolders();
    paintList();
    if (ed.memo && ed.memo.id === m.id) {
      paintTagBar();
      paintToolbarColor();
    }
    paintStatus();
    schedulePush(250);
    if (!opts.silent) {
      const msg = next.length ? `已标记颜色：${next.map(colorName).join('、')}` : '已清除颜色标签';
      toast(msg, { label: '撤销', run: () => setMemoColors(m.id, prev, { silent: true }) });
    }
    return true;
  }
  function toggleMemoColor(id, colorKey, opts = {}) {
    const m = S.memos.get(String(id || ''));
    if (!m || m.trashed) return false;
    if (!colorKey) return setMemoColors(m.id, [], opts);
    const k = cleanColorKey(colorKey);
    if (!k) return false;
    const cur = memoColors(m.id);
    const next = cur.includes(k) ? cur.filter((x) => x !== k) : cur.concat(k);
    return setMemoColors(m.id, next, opts);
  }
  function setColorNames(map, opts = {}) {
    if (!map || typeof map !== 'object') return false;
    const now = Date.now();
    let changed = false;
    FINDER_COLORS.forEach(({ key, def }) => {
      if (!Object.prototype.hasOwnProperty.call(map, key)) return;
      const v = cleanColorName(map[key]);
      const norm = v === def ? '' : v;
      if (colorCustomName(key) !== norm) {
        S.colors.names[key] = { v: norm, at: now };
        changed = true;
      }
    });
    if (!changed) return false;
    S.colors.dirty = true;
    if (S.store) S.store.setMeta('colors', S.colors).catch(() => {});
    paintFolders();
    paintList();
    paintTagBar();
    paintToolbarColor();
    paintStatus();
    schedulePush(250);
    if (!opts.silent) toast('颜色标签名称已更新');
    return true;
  }
  function filterByColor(rawKey, additive = false) {
    const k = cleanColorKey(rawKey);
    if (!k) return;
    if (S.ui.folder === '*todos' || S.ui.folder === '*trash') S.ui.folder = '*all';
    if (S.ui.q) { S.ui.q = ''; const qIn = ed.view && $('[data-mm-q]', ed.view); if (qIn) qIn.value = ''; }
    const cur = cleanColorList(S.ui.colors);
    if (additive) {
      S.ui.colors = cur.includes(k) ? cur.filter((x) => x !== k) : cur.concat(k);
    } else if (cur.length === 1 && cur[0] === k) {
      S.ui.colors = [];
    } else {
      S.ui.colors = [k];
    }
    saveUi();
    paintFolders();
    paintList();
    if (window.matchMedia('(max-width: 760px)').matches) setView('list');
  }
  function clearColorFilter() {
    if (!S.ui.colors || !S.ui.colors.length) return;
    S.ui.colors = [];
    saveUi();
    paintFolders();
    paintList();
  }

  // 汇总全部未上锁正常笔记中的标签及篇数（按篇数降序、名称排序）
  function allNoteTags(pool = null) {
    const counts = new Map();
    const display = new Map();
    (pool || liveMemos()).forEach((m) => {
      if (m.lock) return;
      (m.tags || []).forEach((t) => {
        const low = t.toLowerCase();
        if (!display.has(low)) display.set(low, t);
        counts.set(low, (counts.get(low) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([low, count]) => ({ low, tag: display.get(low), count }))
      .sort((a, b) => (b.count - a.count) || a.tag.localeCompare(b.tag, 'zh-CN'));
  }
  const hasTagCI = (tags, target) => {
    const low = String(target || '').toLowerCase();
    return Boolean(low && Array.isArray(tags) && tags.some((t) => t.toLowerCase() === low));
  };
  // 解析搜索框：支持 "#标签1 #标签2 关键词" 组合检索
  function parseSearchQuery(raw) {
    const tags = [];
    const words = [];
    String(raw || '').trim().split(/\s+/).filter(Boolean).forEach((tok) => {
      if (/^[#＃].+/.test(tok)) {
        const tg = cleanTag(tok);
        if (tg) tags.push(tg.toLowerCase());
      } else words.push(tok.toLowerCase());
    });
    return { tags, text: words.join(' ') };
  }

  function todoCounts() {
    const key = ymd(today());
    const open = S.todos.items.filter((x) => !x.done);
    const done = S.todos.items.filter((x) => x.done);
    const overdue = open.filter((x) => x.due && x.due < key).length;
    const dueToday = open.filter((x) => x.due === key).length;
    const upcoming = open.filter((x) => x.due && x.due > key).length;
    const star = open.filter((x) => x.star).length;
    const notesOpen = noteChecklistItems(S.ui.tdIncPrompt).reduce((s, g) => s + g.items.length, 0);
    return { open: open.length, done: done.length, todayAndOverdue: overdue + dueToday, overdue, dueToday, upcoming, star, notesOpen };
  }

  function paintFolders() {
    if (!ed.view) return;
    const host = $('[data-mm-folders]', ed.view);
    const live = liveMemos();
    const count = (f) => live.filter((m) => m.folder === f).length;
    const names = S.folders.names.filter((n) => n);
    live.forEach((m) => { if (m.folder && !names.includes(m.folder)) names.push(m.folder); });
    const tc = todoCounts();
    const row = (key, icon, label, n, extra = '', cls = '') => `<div class="mm-fold-row"><button type="button" class="mm-fold${cls ? ` ${cls}` : ''}" data-folder="${esc(key)}" aria-current="${S.ui.folder === key && (!(S.ui.tags.length || (S.ui.colors && S.ui.colors.length)) || key === '*todos')}">${icon}<span>${esc(label)}</span><small>${n}</small></button>${extra}</div>`;
    const tdBadge = `<small class="mm-td-badge${tc.overdue ? ' is-due' : ''}">${tc.open}</small>`;
    host.innerHTML = row('*all', I.notes, '全部笔记', live.length)
      + `<div class="mm-fold-row"><button type="button" class="mm-fold is-todos" data-folder="*todos" aria-current="${S.ui.folder === '*todos'}">${I.tasks}<span>待办事项</span>${tdBadge}</button></div>`
      + '<p class="mm-fold-sep">文件夹</p>'
      + row('', I.folder, '笔记', count(''))
      + names.map((n) => row(n, I.folder, n, count(n), `<button type="button" class="mm-iconbtn mm-fold-more" data-folder-menu="${esc(n)}" title="重命名、删除文件夹" aria-label="文件夹“${esc(n)}”的操作">${I.more}</button>`)).join('')
      + `<hr class="mm-fold-hr">${row('*trash', I.trash, '最近删除', trashMemos().length)}`;

    // 左栏「颜色标签」导航（参照 macOS 访达侧边栏：7 色圆点＋可自定义含义＋篇数，支持点击筛选与 Shift 叠加）
    const colorBox = $('[data-mm-side-colors]', ed.view);
    if (colorBox) {
      const cCounts = colorCounts(live);
      const activeColors = S.ui.colors || [];
      colorBox.innerHTML = `<div class="mm-side-tags-head"><span>颜色标签</span><span class="mm-side-cacts">${activeColors.length ? '<button type="button" class="mm-side-tags-clear" data-mm-color-clear>清除</button>' : ''}<button type="button" class="mm-side-cset" data-mm-color-names title="自定义 7 种颜色代表的内容类别（如：Prompt、备课、科研…）">设名称</button></span></div>`
        + `<div class="mm-side-colors" role="group" aria-label="按颜色标签查找笔记">${FINDER_COLORS.map((c) => {
          const custom = colorCustomName(c.key);
          const on = S.ui.folder !== '*todos' && activeColors.includes(c.key);
          const n = cCounts[c.key] || 0;
          return `<button type="button" class="mm-scolor" style="--fc:${c.dot}" data-mm-side-color="${c.key}" aria-pressed="${on}" title="筛选标有“${esc(colorTipName(c.key))}”的笔记（按住 Shift 可多色叠加；双击可改名）"><i class="mm-scolor-dot"></i><span class="mm-scolor-name">${esc(custom || c.def)}${custom ? `<em>${c.def}</em>` : ''}</span><small>${n || ''}</small></button>`;
        }).join('')}</div>`;
    }

    // 左栏底部「标签」导航云（支持一键按标签筛查笔记）
    const tagBox = $('[data-mm-side-tags]', ed.view);
    if (tagBox) {
      const tags = allNoteTags(live);
      const activeTags = S.ui.tags || [];
      tagBox.innerHTML = `<div class="mm-side-tags-head"><span>标签${tags.length ? `（${tags.length}）` : ''}</span>${activeTags.length ? '<button type="button" class="mm-side-tags-clear" data-mm-tag-clear>清除筛选</button>' : ''}</div>`
        + (tags.length
          ? `<div class="mm-side-tags" role="group" aria-label="按标签查找笔记">${tags.map(({ tag, count: c }) => {
            const on = S.ui.folder !== '*todos' && hasTagCI(activeTags, tag);
            return `<button type="button" class="mm-stag" data-mm-side-tag="${esc(tag)}" aria-pressed="${on}" title="查找带标签 #${esc(tag)} 的笔记（按住 Shift 可叠加多标签）"><span>#${esc(tag)}</span><small>${c}</small></button>`;
          }).join('')}</div>`
          : '<p class="mm-side-tag-empty">在笔记标题上方点“＋添加标签”，即可在此按标签快速归类查找。</p>');
    }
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
    if (!q) return memoSnippet(m.blocks);
    const low = q.toLowerCase();
    for (const b of m.blocks) {
      const t = textOf(b);
      const k = t.toLowerCase().indexOf(low);
      if (k >= 0) { const s = Math.max(0, k - 12); return (s ? '…' : '') + t.slice(s, k + q.length + 40).replace(/\n/g, ' '); }
    }
    return memoSnippet(m.blocks);
  }
  function listedMemos() {
    const q = S.ui.q.trim();
    const activeTags = (S.ui.tags || []).map((t) => t.toLowerCase());
    const activeColors = cleanColorList(S.ui.colors);
    const matchColorName = (m, low) => memoColors(m.id).some((k) => colorName(k).toLowerCase().includes(low) || COLOR_MAP[k].def.toLowerCase().includes(low));
    const matchTags = (m, reqLows) => !reqLows.length || reqLows.every((low) => (!m.lock && (m.tags || []).some((t) => t.toLowerCase().includes(low))) || matchColorName(m, low));
    const matchColors = (m) => !activeColors.length || activeColors.every((ck) => memoColors(m.id).includes(ck));
    if (q) {
      const parsed = parseSearchQuery(q);
      const allReqTags = Array.from(new Set(activeTags.concat(parsed.tags)));
      const low = parsed.text;
      return liveMemos().filter((m) => {
        if (!matchColors(m) || !matchTags(m, allReqTags)) return false;
        if (!low) return true;
        return m.title.toLowerCase().includes(low)
          || (!m.lock && m.blocks.some((b) => textOf(b).toLowerCase().includes(low)))
          || (!m.lock && (m.tags || []).some((t) => t.toLowerCase().includes(low)))
          || matchColorName(m, low)
          || (m.folder || '').toLowerCase().includes(low);
      }).sort((a, b) => b.edited - a.edited);
    }
    if (S.ui.folder === '*trash') return trashMemos().sort((a, b) => b.trashed - a.trashed);
    const base = liveMemos().filter((m) => S.ui.folder === '*all' || S.ui.folder === '*todos' || m.folder === S.ui.folder);
    return base.filter((m) => matchColors(m) && matchTags(m, activeTags)).sort((a, b) => (b.pinned - a.pinned) || (b.edited - a.edited));
  }
  function paintList() {
    if (!ed.view) return;
    const isTodoMode = S.ui.folder === '*todos' && !S.ui.q.trim();
    ed.view.classList.toggle('is-todos', isTodoMode);
    const tboard = $('[data-mm-tboard]', ed.view);
    if (tboard) tboard.hidden = !isTodoMode;
    if (isTodoMode) {
      paintTodoCats();
      paintTodoBoard();
      return;
    }
    const host = $('[data-mm-items]', ed.view);
    const q = S.ui.q.trim();
    const parsedQ = q ? parseSearchQuery(q) : { tags: [], text: '' };
    const activeTags = S.ui.tags || [];
    const activeColors = cleanColorList(S.ui.colors);
    const hasFilter = Boolean(activeTags.length || activeColors.length);
    const list = listedMemos();
    const newBtn = $('[data-mm-new]', ed.view);
    newBtn.hidden = S.ui.folder === '*trash' && !q;
    newBtn.title = '新建笔记';
    newBtn.setAttribute('aria-label', '新建笔记');
    const filterTitle = activeColors.map((k) => `● ${colorName(k)}`).concat(activeTags.map((t) => `#${t}`)).join(' + ');
    $('[data-mm-list-title]', ed.view).textContent = q ? '搜索结果' : hasFilter ? filterTitle : folderLabel(S.ui.folder);
    $('[data-mm-list-count]', ed.view).textContent = !S.loaded ? '正在读取……' : `${list.length}篇${hasFilter && S.ui.folder !== '*all' ? `（${folderLabel(S.ui.folder)}）` : ''}${S.ui.folder === '*trash' && !q ? '，30天后不再显示' : ''}`;
    if (!S.loaded) { host.innerHTML = '<p class="mm-list-empty">正在读取……</p>'; return; }

    // 顶部激活颜色／标签筛选条（支持叠加关联标签做交集查找）或本目录快捷标签条
    let topBarHtml = '';
    if (hasFilter) {
      const coTags = allNoteTags(list).filter((x) => !hasTagCI(activeTags, x.tag)).slice(0, 5);
      topBarHtml = `<div class="mm-tagfilter" data-mm-tagfilter><span class="mm-tagfilter-lbl">${I.tag.replace('width="18" height="18"', 'width="13" height="13"')} 筛选：</span>`
        + activeColors.map((ck) => {
          const c = COLOR_MAP[ck];
          return `<button type="button" class="mm-tf-cpill" style="--fc:${c.dot};--fc-bg:${c.bg};--fc-ink:${c.ink}" data-mm-tf-crm="${ck}" title="点击取消颜色筛选“${esc(colorTipName(ck))}”"><i></i>${esc(colorName(ck))} ×</button>`;
        }).join('')
        + activeTags.map((t) => `<button type="button" class="mm-tf-pill" data-mm-tf-rm="${esc(t)}" title="点击取消 #${esc(t)}">#${esc(t)} ×</button>`).join('')
        + coTags.map((x) => `<button type="button" class="mm-tf-pill is-add" data-mm-tf-add="${esc(x.tag)}" title="叠加筛选 #${esc(x.tag)}">＋ #${esc(x.tag)} (${x.count})</button>`).join('')
        + `<button type="button" class="mm-tf-clear" data-mm-filter-clear>全部清除</button></div>`;
    } else if (!q && S.ui.folder !== '*trash') {
      const folderPool = liveMemos().filter((m) => S.ui.folder === '*all' || m.folder === S.ui.folder);
      const quickTags = allNoteTags(folderPool).slice(0, 8);
      if (quickTags.length) {
        topBarHtml = `<div class="mm-qf-tags" aria-label="快捷标签筛选">${quickTags.map((x) => `<button type="button" class="mm-qtag" data-mm-side-tag="${esc(x.tag)}">#${esc(x.tag)} (${x.count})</button>`).join('')}</div>`;
      }
    }

    if (!list.length) {
      host.innerHTML = topBarHtml + `<p class="mm-list-empty">${q ? `没有找到含“${esc(q)}”的笔记。` : hasFilter ? `没有找到同时满足 ${activeColors.map((k) => `“${esc(colorTipName(k))}”`).concat(activeTags.map((t) => `“#${esc(t)}”`)).join('、')} 的笔记。` : S.ui.folder === '*trash' ? '“最近删除”是空的。删掉的笔记在这里放30天，可以恢复。' : '这里还没有笔记。<br>点右上角的笔形按钮新建一篇。'}</p>`;
      return;
    }
    let html = topBarHtml;
    let group = '';
    const hitText = parsedQ.text || (!parsedQ.tags.length ? q : '');
    list.forEach((m) => {
      const g = q ? `搜索结果（${list.length}篇）` : hasFilter ? `匹配的笔记（${list.length}篇）` : S.ui.folder === '*trash' ? '最近删除' : groupOf(m);
      if (g !== group) { html += `<h3 class="mm-gh">${esc(g)}</h3>`; group = g; }
      const left = m.trashed ? Math.max(0, TRASH_DAYS - Math.floor((Date.now() - m.trashed) / 86400000)) : 0;
      const snippet = m.lock ? '' : q ? searchSnippet(m, hitText) : memoSnippet(m.blocks);
      const tagsHtml = !m.lock && m.tags && m.tags.length
        ? `<span class="mm-item-tags">${m.tags.slice(0, 4).map((tg) => `<i class="mm-itag" style="font-style:normal">#${markHit(tg, hitText)}</i>`).join('')}${m.tags.length > 4 ? `<i class="mm-itag" style="font-style:normal">+${m.tags.length - 4}</i>` : ''}</span>`
        : '';
      const cols = memoColors(m.id);
      const c0 = cols.length ? COLOR_MAP[cols[0]] : null;
      const cAttr = c0 ? ` data-mcolor="${cols[0]}" style="--mc-dot:${c0.dot};--mc-tint:${c0.tint};--mc-bg:${c0.bg};--mc-ink:${c0.ink}"` : '';
      const cPillKey = cols.find((ck) => Boolean(colorCustomName(ck))) || '';
      const cPillObj = cPillKey ? COLOR_MAP[cPillKey] : null;
      const cPillStyle = cPillObj && cPillKey !== cols[0] ? `;--mc-dot:${cPillObj.dot};--mc-bg:${cPillObj.bg};--mc-ink:${cPillObj.ink}` : '';
      const cBadgeHtml = m.trashed ? '' : `<span class="mm-item-cbtn${cols.length ? ' has-c' : ''}" data-item-color="${esc(m.id)}" title="${cols.length ? esc(`颜色标签：${cols.map(colorTipName).join('、')}（点击或右键设置）`) : '点击或右键设置颜色标签'}">${cols.length ? `${cPillKey ? `<em class="mm-cpill" style="font-style:normal${cPillStyle}">${esc(colorCustomName(cPillKey))}</em>` : ''}<span class="mm-cdots">${cols.slice(0, 3).map((ck) => `<i style="--cd:${COLOR_MAP[ck].dot}"></i>`).join('')}</span>` : '<i class="mm-cdot-empty"></i>'}</span>`;
      html += `<button type="button" class="mm-item" data-memo="${esc(m.id)}" aria-current="${ed.memo && ed.memo.id === m.id}"${cAttr}>
        <b>${m.lock ? (shut(m) ? I.lock : I.unlock).replace('<svg ', '<svg class="mm-lk" ') : ''}${m.pinned && !m.trashed ? I.pin : ''}<span>${markHit(nameOf(m), hitText)}</span>${cBadgeHtml}</b>
        <span><time>${m.trashed ? `还剩${left}天` : whenText(m.edited)}</time><span class="mm-wc">${m.lock ? (shut(m) ? '已上锁' : '锁开着') : `${memoStats(m.blocks).words}字`}</span>${(S.ui.folder === '*all' || q || hasFilter) && m.folder ? `<span class="mm-in">${esc(m.folder)}</span>` : ''}<em>${m.lock ? '' : markHit(snippet || '没有更多文字', hitText)}</em></span>${tagsHtml}</button>`;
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
    const late = Array.from(S.memos.values()).filter((m) => (m.dirty && (m.ver || m.lock || m.tag || hasText(m))) || m.op || m.md);   // 还是空白的新笔记不算
    const pend = late.length + (S.todos.dirty ? 1 : 0) + (S.colors.dirty ? 1 : 0);
    const held = S.cloud === 'ok' && late.length > 0 && !S.todos.dirty && !S.colors.dirty && late.every((m) => shut(m) && !m.op && !m.md);   // 剩下的都锁着：没有密码传不上去，打开的时候自动补传
    sync.textContent = S.cloud === 'ok' && !pend ? `已同步到云端${S.lastPull ? `（${hm(S.lastPull)}）` : ''}` : held ? `有${late.length}篇锁着，里面的改动还没同步，打开的时候自动补传` : pend ? `${all.cls === 'is-ok' ? '' : `${all.text.replace(/…$/, '')}：`}${pend}项还没同步` : all.tip;
    sync.className = `mm-sync ${held ? 'is-warn' : all.cls}`;
  }
  function paintStyleName() {
    if (!ed.view) return;
    const sel = ed.sel;
    const b = sel ? blockOf(sel.focus.id) : null;
    const el = $('[data-mm-style-name]', ed.view);
    if (el) el.textContent = b ? ({ h1: '一级标题', h2: '二级标题', h3: '三级标题', p: 'Aa', todo: 'Aa', ul: 'Aa', ol: 'Aa', hr: 'Aa' }[b.t] || 'Aa') : 'Aa';
  }
  let toastTimer = 0;
  // 提示条上的“撤销”只管刚才那一步：已经切到别的笔记、或者后面又改过别的，就不拿它去撤别的（or＝后面又改过时换个办法改回来）
  function undoThis(or) {
    const id = ed.memo ? ed.memo.id : '';
    const n = hist().undo.length;
    return () => {
      if (!ed.memo || ed.memo.id !== id || ed.readonly) return;
      syncDom('type');
      if (hist().undo.length === n) undo(); else if (or) or(); else toast('后面又改过了，请用工具栏上的撤销一步一步退。');
    };
  }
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
    const s = oldStale(m);
    if (s) {
      el.className = 'mm-notice';
      el.innerHTML = `<span>这台电脑上还有一份没传到云端的改动（${md(new Date(s.edited))}${hm(s.edited)}改的），是用换密码以前的密码锁着的。</span><button type="button" data-mm-act="stale">输原来的密码取回</button><button type="button" class="is-danger" data-mm-act="nostale">不要了</button>`;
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
    if (!m || shut(m)) { el.hidden = true; paintTagBar(); closeWc(); return; }
    el.hidden = false;
    const d = new Date(m.edited);
    const when = `${d.getFullYear()}年${md(d)}${hm(m.edited)}${m.folder ? ` · ${m.folder}` : ''}`;
    const t = $('[data-mm-when-text]', el);
    if (t.textContent !== when) t.textContent = when;
    paintWc();
  }

  // ---------------- 笔记标签栏（阶段 422：添加/删除标签、已有标签快选、点标签一键查找；阶段 449：融合访达颜色标签） ----------------
  function paintTagBar(openInput = false) {
    const bar = ed.view && $('[data-mm-tagbar]', ed.view);
    if (!bar) return;
    const m = ed.memo;
    if (!m || shut(m)) { bar.hidden = true; bar.innerHTML = ''; ed.tagAdding = false; layoutSoon(); return; }
    if (openInput) ed.tagAdding = true;
    const tags = m.tags || [];
    const cols = memoColors(m.id);
    const ro = Boolean(ed.readonly || m.trashed);
    if (ro && !tags.length && !cols.length) { bar.hidden = true; bar.innerHTML = ''; layoutSoon(); return; }
    bar.hidden = false;
    const colorChips = cols.map((ck) => {
      const c = COLOR_MAP[ck];
      return `<span class="mm-tagcolor" style="--fc:${c.dot};--fc-bg:${c.bg};--fc-ink:${c.ink}"><button type="button" class="mm-tagcolor-go" data-mm-color-pick="${ck}" title="筛选标有“${esc(colorTipName(ck))}”的全部笔记"><i></i>${esc(colorName(ck))}</button>${!ro ? `<button type="button" class="mm-tagcolor-x" data-mm-color-del="${ck}" title="移除颜色“${esc(colorTipName(ck))}”" aria-label="移除颜色 ${esc(colorName(ck))}">×</button>` : ''}</span>`;
    }).join('');
    const colorAdder = !ro ? `<button type="button" class="mm-tagcadd" data-mm-tagbar-color title="设置本篇笔记颜色标签（访达风格）"><i class="mm-cbtn-empty"></i><span>${cols.length ? '颜色' : '颜色标签'}</span></button>` : '';
    const chips = tags.map((tg) => `<span class="mm-tagchip"><button type="button" class="mm-tagchip-go" data-mm-tag-pick="${esc(tg)}" title="按标签 #${esc(tg)} 查找全部相关笔记">#${esc(tg)}</button>${!ro ? `<button type="button" class="mm-tagchip-x" data-mm-tag-del="${esc(tg)}" title="移除标签 #${esc(tg)}" aria-label="移除标签 ${esc(tg)}">×</button>` : ''}</span>`).join('');
    let adder = '';
    if (!ro) {
      if (ed.tagAdding) {
        adder = `<span class="mm-tagin-wrap"><input type="text" class="mm-tagin" data-mm-tag-in maxlength="24" placeholder="输入标签回车…" aria-label="输入标签名回车添加" autocomplete="off"><div class="mm-tag-suggest" data-mm-tag-sug hidden></div></span>`;
      } else {
        adder = `<button type="button" class="mm-tagadd" data-mm-tag-open>${I.tag}<span>${tags.length ? '＋ 添加标签' : '＋ 给本篇添加标签'}</span></button>`;
      }
    }
    bar.innerHTML = colorChips + colorAdder + chips + adder;
    if (ed.tagAdding && !ro) {
      const inp = $('[data-mm-tag-in]', bar);
      const sug = $('[data-mm-tag-sug]', bar);
      const paintSug = () => {
        const kw = cleanTag(inp.value).toLowerCase();
        const cands = allNoteTags().filter((x) => !hasTagCI(m.tags, x.tag) && (!kw || x.tag.toLowerCase().includes(kw))).slice(0, 12);
        if (!cands.length) { sug.hidden = true; sug.innerHTML = ''; return; }
        sug.hidden = false;
        sug.innerHTML = `<p class="mm-tag-sug-h">点选已有标签（或直接回车新建）</p>${cands.map((x) => `<button type="button" class="mm-tag-sug" data-mm-tag-choose="${esc(x.tag)}">#${esc(x.tag)} (${x.count})</button>`).join('')}`;
      };
      if (inp) {
        paintSug();
        inp.addEventListener('input', paintSug);
        inp.addEventListener('keydown', (ev) => {
          if (ev.isComposing) return;
          if (ev.key === 'Enter' || ev.key === ',' || ev.key === '，') {
            ev.preventDefault();
            const val = cleanTag(inp.value);
            if (val) { addTagToMemo(val, true); } else { ed.tagAdding = false; paintTagBar(); }
          } else if (ev.key === 'Escape') {
            ev.preventDefault();
            ed.tagAdding = false;
            paintTagBar();
          } else if (ev.key === 'Backspace' && !inp.value && (m.tags || []).length) {
            removeTagFromMemo(m.tags[m.tags.length - 1], true);
          }
        });
        inp.addEventListener('blur', () => {
          setTimeout(() => {
            if (!bar.isConnected || bar.contains(document.activeElement)) return;
            const val = cleanTag(inp.value);
            ed.tagAdding = false;
            if (val) addTagToMemo(val, false); else paintTagBar();
          }, 140);
        });
        requestAnimationFrame(() => { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } });
      }
    }
    layoutSoon();
  }

  function addTagToMemo(rawTag, keepInputOpen = false) {
    const m = ed.memo;
    if (!m || shut(m) || ed.readonly || m.trashed) return false;
    endIme();
    syncDom('type');
    const parts = String(rawTag || '').split(/[,，;；]+/).map(cleanTag).filter(Boolean);
    if (!parts.length) return false;
    const before = cleanTags(m.tags);
    const next = cleanTags(before.concat(parts));
    ed.tagAdding = keepInputOpen;
    if (next.length === before.length) { paintTagBar(keepInputOpen); return false; }
    commit('tags', ed.blocks, getSel() || ed.sel, { mt: next, focus: !keepInputOpen });
    paintFolders();
    paintList();
    return true;
  }

  function removeTagFromMemo(rawTag, keepInputOpen = false) {
    const m = ed.memo;
    if (!m || shut(m) || ed.readonly || m.trashed) return false;
    endIme();
    syncDom('type');
    const low = cleanTag(rawTag).toLowerCase();
    const before = cleanTags(m.tags);
    const next = before.filter((t) => t.toLowerCase() !== low);
    if (next.length === before.length) return false;
    ed.tagAdding = keepInputOpen;
    commit('tags', ed.blocks, getSel() || ed.sel, { mt: next, focus: !keepInputOpen });
    if (hasTagCI(S.ui.tags, rawTag) && !allNoteTags().some((x) => x.low === low)) {
      S.ui.tags = S.ui.tags.filter((t) => t.toLowerCase() !== low);
      saveUi();
    }
    paintFolders();
    paintList();
    return true;
  }

  function filterByTag(rawTag, additive = false) {
    const tg = cleanTag(rawTag);
    if (!tg) return;
    if (S.ui.folder === '*todos' || S.ui.folder === '*trash') S.ui.folder = '*all';
    if (S.ui.q) { S.ui.q = ''; const qIn = ed.view && $('[data-mm-q]', ed.view); if (qIn) qIn.value = ''; }
    if (additive) {
      if (hasTagCI(S.ui.tags, tg)) S.ui.tags = S.ui.tags.filter((x) => x.toLowerCase() !== tg.toLowerCase());
      else S.ui.tags = cleanTags((S.ui.tags || []).concat(tg));
    } else if (S.ui.tags.length === 1 && hasTagCI(S.ui.tags, tg)) {
      S.ui.tags = [];
    } else {
      S.ui.tags = [tg];
    }
    saveUi();
    paintFolders();
    paintList();
    if (window.matchMedia('(max-width: 760px)').matches) setView('list');
  }

  function clearAllFilters() {
    const had = Boolean((S.ui.tags && S.ui.tags.length) || (S.ui.colors && S.ui.colors.length));
    if (!had) return;
    S.ui.tags = [];
    S.ui.colors = [];
    saveUi();
    paintFolders();
    paintList();
  }

  // ---------------- 待办事项工作区引擎（阶段 422：独立同步待办 ＋ 笔记内核对清单汇总 ＋ 日程联动） ----------------
  let tdDraft = { due: '', star: false, tag: '', note: '', showExtra: false };
  function saveTodos() {
    S.todos.dirty = true;
    if (S.store) S.store.setMeta('todos', S.todos).catch(() => {});
    paintFolders();
    if (S.ui.folder === '*todos') { paintTodoCats(); paintTodoBoard(); }
    paintStatus();
    summarySoon();
    schedulePush(400);
  }
  function addTodoItem(fields) {
    const it = cleanTodoItem({ id: newTodoId(), created: Date.now(), edited: Date.now(), ...fields });
    if (!it) return null;
    delete S.todos.tomb[it.id];
    S.todos.items = [it].concat(S.todos.items.filter((x) => x.id !== it.id)).slice(0, 2000);
    saveTodos();
    return it;
  }
  function toggleTodoItem(id) {
    const i = S.todos.items.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const prev = S.todos.items[i];
    const done = !prev.done;
    const next = { ...prev, done, doneAt: done ? Date.now() : 0, edited: Date.now() };
    S.todos.items = S.todos.items.slice();
    S.todos.items[i] = next;
    saveTodos();
    return next;
  }
  function starTodoItem(id) {
    const i = S.todos.items.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const prev = S.todos.items[i];
    const next = { ...prev, star: !prev.star, edited: Date.now() };
    S.todos.items = S.todos.items.slice();
    S.todos.items[i] = next;
    saveTodos();
    return next;
  }
  function updateTodoItem(id, patch) {
    const i = S.todos.items.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const prev = S.todos.items[i];
    const next = cleanTodoItem({ ...prev, ...patch, id: prev.id, created: prev.created, edited: Date.now() });
    if (!next) return null;
    S.todos.items = S.todos.items.slice();
    S.todos.items[i] = next;
    saveTodos();
    return next;
  }
  function deleteTodoItem(id) {
    const prev = S.todos.items.find((x) => x.id === id);
    if (!prev) return null;
    S.todos.items = S.todos.items.filter((x) => x.id !== id);
    S.todos.tomb[id] = Date.now();
    saveTodos();
    return prev;
  }
  function restoreDeletedTodo(item) {
    if (!item) return;
    delete S.todos.tomb[item.id];
    S.todos.items = [cleanTodoItem({ ...item, edited: Date.now() })].concat(S.todos.items.filter((x) => x.id !== item.id));
    saveTodos();
  }
  function clearCompletedTodos() {
    const removed = S.todos.items.filter((x) => x.done);
    if (!removed.length) return [];
    const now = Date.now();
    removed.forEach((x) => { S.todos.tomb[x.id] = now; });
    S.todos.items = S.todos.items.filter((x) => !x.done);
    saveTodos();
    return removed;
  }
  // 汇总各篇未上锁笔记内的未完成核对清单（默认不含 prompt 库的条目，可一键开启；置顶与高重要性优先展示）
  function noteChecklistItems(includePrompt = false) {
    const groups = [];
    liveMemos().filter((m) => !m.lock && (includePrompt || m.kind !== 'prompt')).sort((a, b) => b.edited - a.edited).forEach((m) => {
      const items = [];
      let secTitle = '';
      m.blocks.forEach((b, idxInMemo) => {
        if (isHead(b.t)) { const ht = textOf(b).split('\n')[0].trim(); if (ht && ht !== m.title) secTitle = ht; return; }
        if (b.t === 'todo' && !b.c) {
          const raw = textOf(b);
          const lines = raw.split('\n');
          const head = (lines[0] || '').trim() || lines.map((s) => s.trim()).find(Boolean) || '';
          const sub = lines[0] && lines[0].trim() ? lines.slice(1).map((s) => s.trim()).filter(Boolean).join(' · ').slice(0, 180) : '';
          if (head) items.push({ id: b.id, text: head.slice(0, 200), sub, sec: secTitle, pr: cleanPrio(b.pr), pin: Boolean(b.pin), ord: idxInMemo });
        }
      });
      if (items.length) {
        items.sort((a, b) => (Number(b.pin) - Number(a.pin)) || (prioRank(b.pr) - prioRank(a.pr)) || (a.ord - b.ord));
        groups.push({ memo: m, items });
      }
    });
    return groups;
  }
  function toggleNoteChecklistFromBoard(memoId, blockId) {
    const m = S.memos.get(memoId);
    if (!m || m.lock || m.trashed) return false;
    const bi = m.blocks.findIndex((x) => x.id === blockId && x.t === 'todo');
    if (bi < 0) return false;
    const prevBlocks = m.blocks.slice();
    const b = m.blocks[bi];
    const nextDone = !b.c;
    let next = m.blocks.slice();
    next[bi] = nextDone ? { ...b, c: 1, d: Date.now() } : { id: b.id, t: 'todo', h: b.h, ...(b.pr ? { pr: cleanPrio(b.pr) } : {}), ...(b.pin ? { pin: 1 } : {}) };
    const g = groupRange(next, bi);
    if (g) next = sortGroup(next, g[0], g[1]);
    m.blocks = next;
    if (ed.memo && ed.memo.id === m.id) ed.blocks = next;
    touch(m);
    if (S.ui.folder === '*todos') { paintTodoCats(); paintTodoBoard(); }
    toast(nextDone ? `已在《${nameOf(m)}》中勾为已完成` : '已改回未完成', {
      label: '撤销',
      run: () => { m.blocks = prevBlocks; if (ed.memo && ed.memo.id === m.id) ed.blocks = prevBlocks; touch(m); if (S.ui.folder === '*todos') { paintTodoCats(); paintTodoBoard(); } },
    });
    return true;
  }

  function dueLabelInfo(due) {
    if (!due) return null;
    const d = parseDay(due);
    if (!d) return null;
    const diff = dayDiff(d, today());
    const p = PL();
    const info = p ? p.day(due) : null;
    const wk = info && info.week ? ` · 第${info.week}周` : '';
    if (diff < 0) return { text: `已逾期 ${-diff} 天（${md(d)}）`, cls: 'is-overdue' };
    if (diff === 0) return { text: `今天 · ${weekName(d)}${wk}`, cls: 'is-today' };
    if (diff === 1) return { text: `明天 · ${weekName(d)}${wk}`, cls: '' };
    return { text: `${md(d)} · ${weekName(d)}${wk}`, cls: '' };
  }

  const TD_VIEWS = [
    ['all', 'tasks', '', '全部待办', '个人待办清单与排期汇总'],
    ['today', 'calendar', 'is-today', '今天与逾期', '今日到期与需优先补办事项'],
    ['upcoming', 'week', '', '近期计划', '已设未来截止日期的事项'],
    ['star', 'star', 'is-star', '星标重要', '标为重点跟进的核心事项'],
    ['notes', 'notes', 'is-notes', '笔记内清单', '自动汇总各篇笔记里的未勾清单'],
    ['done', 'check', 'is-done', '已完成归档', '已勾完归档的历史待办'],
  ];

  function paintTodoCats() {
    if (!ed.view || S.ui.folder !== '*todos') return;
    const host = $('[data-mm-items]', ed.view);
    const tc = todoCounts();
    $('[data-mm-list-title]', ed.view).textContent = '待办事项';
    $('[data-mm-list-count]', ed.view).textContent = `未完成 ${tc.open} 项 · 已完成 ${tc.done} 项`;
    const newBtn = $('[data-mm-new]', ed.view);
    newBtn.hidden = false;
    newBtn.title = '添加新待办事项';
    newBtn.setAttribute('aria-label', '添加新待办事项');
    const numMap = { all: tc.open, today: tc.todayAndOverdue, upcoming: tc.upcoming, star: tc.star, notes: tc.notesOpen, done: tc.done };
    const taskTags = new Map();
    S.todos.items.filter((x) => !x.done && x.tag).forEach((x) => { taskTags.set(x.tag, (taskTags.get(x.tag) || 0) + 1); });
    const tagRow = taskTags.size
      ? `<h3 class="mm-gh">按待办标签筛选</h3><div class="mm-side-tags" style="padding:2px 6px 10px">${Array.from(taskTags.entries()).map(([tg, n]) => `<button type="button" class="mm-stag" data-td-tagpick="${esc(tg)}" aria-pressed="${S.ui.tdTag.toLowerCase() === tg.toLowerCase()}"><span>#${esc(tg)}</span><small>${n}</small></button>`).join('')}</div>`
      : '';
    host.innerHTML = `<div class="mm-td-cats" role="navigation" aria-label="待办事项分类">${TD_VIEWS.map(([k, ic, cls, name, sub]) => `<button type="button" class="mm-td-cat" data-td-view="${k}" aria-current="${S.ui.tdFilter === k}"><span class="mm-td-cat-ico ${cls}">${I[ic]}</span><span class="mm-td-cat-txt"><b>${esc(name)}</b><small>${esc(sub)}</small></span><span class="mm-td-cat-num">${numMap[k] || 0}</span></button>`).join('')}</div>${tagRow}`;
  }

  function paintTodoBoard(opts = {}) {
    const board = ed.view && $('[data-mm-tboard]', ed.view);
    if (!board || S.ui.folder !== '*todos') return;
    const prevAddIn = $('[data-td-in]', board);
    const draftText = opts.clearDraftText ? '' : (prevAddIn ? prevAddIn.value : '');
    const prevSearch = document.activeElement && document.activeElement.matches('[data-td-q]') ? document.activeElement : null;
    const searchSel = prevSearch ? [prevSearch.selectionStart, prevSearch.selectionEnd] : null;
    const f = S.ui.tdFilter || 'all';
    const viewMeta = TD_VIEWS.find((x) => x[0] === f) || TD_VIEWS[0];
    const keyToday = ymd(today());
    const keyTomorrow = ymd(addDays(today(), 1));
    const nextMon = ymd(addDays(mondayOf(today()), 7));
    const p = PL();
    const todayInfo = p ? p.day(keyToday) : null;
    const weekStr = `${md(today())} ${weekName(today())}${todayInfo && todayInfo.week ? ` · 第${todayInfo.week}周` : ''}`;
    const tc = todoCounts();

    let bodyHtml = '';
    if (f === 'notes') {
      const groups = noteChecklistItems(S.ui.tdIncPrompt);
      bodyHtml = `<div class="mm-td-notebar"><span>自动汇总各篇未上锁笔记中的未完成核对清单（勾选直接同步回原笔记，点击条目跳回原笔记位置）</span>`
        + `<button type="button" class="mm-td-qpill" data-td-inc-prompt aria-pressed="${S.ui.tdIncPrompt}">${S.ui.tdIncPrompt ? '✓ 已含 prompt 清单' : '不含 prompt 清单'}</button></div>`
        + (groups.length
          ? groups.map(({ memo, items }) => `<section class="mm-td-group"><div class="mm-td-gh"><span>《${esc(nameOf(memo))}》${memo.folder ? ` · ${esc(memo.folder)}` : ''}${memo.tags && memo.tags.length ? ` · ${memo.tags.map((t) => `#${esc(t)}`).join(' ')}` : ''}</span><span>${items.length} 项未完成</span></div>`
            + `<div class="mm-td-list">${items.map((it) => {
              const pInfo = it.pr ? TODO_PRIOS[it.pr] : null;
              return `<div class="mm-td-card${it.pin || it.pr === 'red' || it.pr === 'amber' ? ' is-star' : ''}"${pInfo ? ` style="border-left-color:${pInfo.color}"` : ''}><button type="button" class="mm-td-ck"${it.pr ? ` data-pr="${esc(it.pr)}"` : ''} data-td-note-ck="${esc(memo.id)}|${esc(it.id)}" aria-pressed="false" title="勾为已完成（同步回原笔记）">${I.copied}</button>`
                + `<div class="mm-td-main"><div class="mm-td-title">${esc(it.text)}</div>${it.sub ? `<p class="mm-td-sub">${esc(it.sub)}</p>` : ''}<div class="mm-td-meta">${it.pin ? `<span class="mm-td-pinpill">${I.pinFill}<span>已置顶</span></span>` : ''}${pInfo ? `<span class="mm-td-prio is-${esc(it.pr)}"><i class="mm-pdot"></i><span>${esc(pInfo.label)}</span></span>` : ''}${it.sec ? `<span class="mm-td-due" style="cursor:default">${esc(it.sec)}</span>` : ''}<button type="button" class="mm-td-link" data-td-open-memo="${esc(memo.id)}|${esc(it.id)}"><span>打开原笔记段落</span>${I.jump}</button></div></div><div></div></div>`;
            }).join('')}</div></section>`).join('')
          : '<div class="mm-td-empty"><b>各篇笔记里的核对清单都已完成</b><span>在“上课内容”或“普通笔记”里插入核对清单，未勾完的条目会自动汇总到这里。</span></div>');
    } else {
      const kw = (S.ui.tdQ || '').trim().toLowerCase();
      const tagLow = (S.ui.tdTag || '').trim().toLowerCase();
      const match = (it) => {
        if (tagLow && (it.tag || '').toLowerCase() !== tagLow) return false;
        if (kw && !`${it.text} ${it.note || ''} ${it.tag || ''}`.toLowerCase().includes(kw)) return false;
        if (f === 'today') return !it.done && Boolean(it.due && it.due <= keyToday);
        if (f === 'upcoming') return !it.done && Boolean(it.due && it.due > keyToday);
        if (f === 'star') return !it.done && Boolean(it.star);
        if (f === 'done') return Boolean(it.done);
        return true;
      };
      const allMatched = S.todos.items.filter(match);
      const openList = allMatched.filter((x) => !x.done);
      const doneList = allMatched.filter((x) => x.done).sort((a, b) => (b.doneAt - a.doneAt) || (b.edited - a.edited));

      const sortFn = (a, b) => {
        if (S.ui.tdSort === 'star' && a.star !== b.star) return b.star - a.star;
        if (S.ui.tdSort === 'new') return (b.created - a.created);
        const da = a.due || '9999-99-99';
        const db = b.due || '9999-99-99';
        if (da !== db) return da < db ? -1 : 1;
        if (a.star !== b.star) return b.star - a.star;
        return b.created - a.created;
      };
      openList.sort(sortFn);

      const renderCard = (it) => {
        const dueInfo = dueLabelInfo(it.due);
        const linked = it.memoId && S.memos.has(it.memoId) && !S.memos.get(it.memoId).gone ? S.memos.get(it.memoId) : null;
        const editing = ed.tdEdit === it.id;
        if (editing) {
          return `<div class="mm-td-card${it.star ? ' is-star' : ''}" data-td-id="${esc(it.id)}">
            <button type="button" class="mm-td-ck" data-td-ck="${esc(it.id)}" aria-pressed="${it.done}">${I.copied}</button>
            <form class="mm-td-editbox" data-td-edit-form="${esc(it.id)}">
              <input type="text" name="text" maxlength="400" required value="${esc(it.text)}" placeholder="待办事项内容">
              <input type="text" name="note" maxlength="1000" value="${esc(it.note || '')}" placeholder="补充备注说明（选填）">
              <div class="mm-td-editrow">
                <div class="mm-td-edit-due"><span class="mm-td-edit-lbl">截止</span>${renderDateField({ value: it.due || '', mode: 'edit', name: 'due', label: '修改截止日期' })}</div>
                <input type="text" class="mm-td-miniin" name="tag" maxlength="24" value="${esc(it.tag || '')}" placeholder="#标签（选填）">
                <div style="margin-left:auto;display:flex;gap:6px">
                  <button type="button" class="mm-td-qpill" data-td-edit-cancel>取消</button>
                  <button type="submit" class="mm-td-addbtn" style="height:30px;padding:0 14px;font-size:13px">保存</button>
                </div>
              </div>
            </form>
          </div>`;
        }
        return `<div class="mm-td-card${it.star ? ' is-star' : ''}${it.done ? ' is-done' : ''}" data-td-id="${esc(it.id)}">
          <button type="button" class="mm-td-ck" data-td-ck="${esc(it.id)}" aria-pressed="${it.done}" aria-label="${it.done ? '标为未完成' : '完成待办'}">${I.copied}</button>
          <div class="mm-td-main">
            <div class="mm-td-title" data-td-dbl="${esc(it.id)}">${linkifyTodoText(it.text)}</div>
            ${it.note ? `<p class="mm-td-sub">${linkifyTodoText(it.note)}</p>` : ''}
            ${(dueInfo || it.tag || linked) ? `<div class="mm-td-meta">
              ${dueInfo ? `<button type="button" class="mm-td-due ${dueInfo.cls}" data-td-due-pick="${esc(it.id)}" title="点击弹出日历修改截止日期">${I.calendar}<span>${esc(dueInfo.text)}</span></button>` : ''}
              ${it.tag ? `<button type="button" class="mm-td-tag" data-td-tagpick="${esc(it.tag)}">#${esc(it.tag)}</button>` : ''}
              ${linked ? `<button type="button" class="mm-td-link" data-td-open-memo="${esc(linked.id)}|${esc(it.blockId || '')}" title="打开关联笔记《${esc(nameOf(linked))}》"><span>《${esc(nameOf(linked))}》</span>${I.jump}</button>` : ''}
            </div>` : ''}
          </div>
          <div class="mm-td-acts">
            <button type="button" class="mm-td-actbtn${it.star ? ' is-starred' : ''}" data-td-star="${esc(it.id)}" title="${it.star ? '取消重要星标' : '标为重要'}" aria-label="重要星标">${it.star ? I.starFill : I.star}</button>
            <button type="button" class="mm-td-actbtn" data-td-edit="${esc(it.id)}" title="编辑待办" aria-label="编辑">${I.compose}</button>
            <button type="button" class="mm-td-actbtn is-del" data-td-del="${esc(it.id)}" title="删除待办" aria-label="删除">${I.x}</button>
          </div>
        </div>`;
      };

      const composerHtml = f !== 'done' ? `<form class="mm-td-composer" data-td-add-form>
        <div class="mm-td-addrow">
          <input type="text" data-td-in maxlength="400" value="${esc(draftText)}" placeholder="添加待办事项（如：上传习经第八章课件、核对期中平时分），回车立即添加…" aria-label="新建待办事项" autocomplete="off">
          <button type="submit" class="mm-td-addbtn">＋ 添加待办</button>
        </div>
        <div class="mm-td-quickrow">
          <button type="button" class="mm-td-qpill" data-td-qdue="${keyToday}" aria-pressed="${tdDraft.due === keyToday}">今天</button>
          <button type="button" class="mm-td-qpill" data-td-qdue="${keyTomorrow}" aria-pressed="${tdDraft.due === keyTomorrow}">明天</button>
          <button type="button" class="mm-td-qpill" data-td-qdue="${nextMon}" aria-pressed="${tdDraft.due === nextMon}">下周一</button>
          ${renderDateField({ value: tdDraft.due, mode: 'pill', inputAttr: 'data-td-due-in', label: '选择截止日期' })}
          <button type="button" class="mm-td-qpill is-star" data-td-qstar aria-pressed="${tdDraft.star}">★ 重要</button>
          <input type="text" class="mm-td-miniin" data-td-tag-in maxlength="24" value="${esc(tdDraft.tag || S.ui.tdTag)}" placeholder="#标签（选填）" aria-label="待办标签">
          <input type="text" class="mm-td-miniin is-note" data-td-note-in maxlength="400" value="${esc(tdDraft.note)}" placeholder="备注说明（选填）" aria-label="待办备注">
        </div>
      </form>` : '';

      let groupsHtml = '';
      if (f === 'done') {
        groupsHtml = doneList.length
          ? `<section class="mm-td-group"><div class="mm-td-gh"><span>已完成归档（${doneList.length} 项）</span></div><div class="mm-td-list">${doneList.map(renderCard).join('')}</div></section>`
          : '<div class="mm-td-empty"><b>还没有已完成的待办事项</b><span>勾选完成的事项会自动归档到这里。</span></div>';
      } else {
        if (S.ui.tdSort === 'due' && f === 'all') {
          const buckets = [
            ['已逾期', 'is-overdue', openList.filter((x) => x.due && x.due < keyToday)],
            ['今天到期', 'is-today', openList.filter((x) => x.due === keyToday)],
            ['近期计划', '', openList.filter((x) => x.due && x.due > keyToday)],
            ['未设截止日期', '', openList.filter((x) => !x.due)],
          ].filter((b) => b[2].length > 0);
          groupsHtml = buckets.map(([lbl, cls, arr]) => `<section class="mm-td-group"><div class="mm-td-gh ${cls}"><span>${esc(lbl)}</span><span>${arr.length} 项</span></div><div class="mm-td-list">${arr.map(renderCard).join('')}</div></section>`).join('');
        } else if (openList.length) {
          groupsHtml = `<section class="mm-td-group"><div class="mm-td-gh"><span>待完成事项</span><span>${openList.length} 项</span></div><div class="mm-td-list">${openList.map(renderCard).join('')}</div></section>`;
        }
        if (!openList.length) {
          groupsHtml = `<div class="mm-td-empty"><b>${kw || tagLow ? '没有匹配的待办事项' : f === 'today' ? '今天没有待办或逾期事项，轻松一下' : '当前列表暂无未完成待办'}</b><span>在上方输入框打字并按回车，即可随时记下一条待办。</span></div>`;
        }
        if (f === 'all' && doneList.length) {
          groupsHtml += `<div style="margin-top:16px"><button type="button" class="mm-td-foldDone" data-td-done-fold>${S.ui.tdDoneOpen ? '▾ 收起已完成' : '▸ 展开已完成'}（${doneList.length} 项）</button>`
            + (S.ui.tdDoneOpen ? `<div class="mm-td-list">${doneList.map(renderCard).join('')}</div>` : '') + '</div>';
        }
      }

      const tagFilterBanner = S.ui.tdTag
        ? `<div class="mm-tagfilter" style="margin:0 0 12px"><span class="mm-tagfilter-lbl">正在按待办标签筛选：</span><span class="mm-tf-pill">#${esc(S.ui.tdTag)}</span><button type="button" class="mm-tf-clear" data-td-tagclear>清除标签筛选</button></div>`
        : '';
      bodyHtml = composerHtml + tagFilterBanner + groupsHtml;
    }

    board.innerHTML = `
      <header class="mm-td-top">
        <div class="mm-td-head">
          <button type="button" class="mm-iconbtn mm-back" data-mm-go="list" aria-label="返回待办分类">${I.back}<span>分类</span></button>
          <h2>${esc(viewMeta[3])}</h2>
          <span class="mm-td-weekpill">${esc(weekStr)}</span>
        </div>
        <div class="mm-td-ctrls">
          ${f !== 'notes' ? `<input type="search" class="mm-td-search" data-td-q value="${esc(S.ui.tdQ)}" placeholder="搜索待办…" aria-label="搜索待办事项">
          <select class="mm-td-sort" data-td-sort aria-label="待办排序">
            <option value="due"${S.ui.tdSort === 'due' ? ' selected' : ''}>按截止日期排序</option>
            <option value="star"${S.ui.tdSort === 'star' ? ' selected' : ''}>重要星标优先</option>
            <option value="new"${S.ui.tdSort === 'new' ? ' selected' : ''}>按最新创建排序</option>
          </select>` : ''}
          ${tc.done > 0 && (f === 'done' || f === 'all') ? `<button type="button" class="mm-td-clearbtn" data-td-clear-done>清理已完成 (${tc.done})</button>` : ''}
        </div>
      </header>
      <div class="mm-td-scroll"><div class="mm-td-inner">${bodyHtml}</div></div>`;

    if (opts.keepSearchFocus || searchSel) {
      const qIn = $('[data-td-q]', board);
      if (qIn) {
        try {
          qIn.focus({ preventScroll: true });
          if (searchSel && searchSel[0] != null) qIn.setSelectionRange(searchSel[0], searchSel[1]);
        } catch (e) { /* ignore */ }
      }
    } else if (opts.focusAdd) {
      const inp = $('[data-td-in]', board);
      if (inp) requestAnimationFrame(() => {
        try {
          inp.focus({ preventScroll: true });
          const len = inp.value.length;
          inp.setSelectionRange(len, len);
        } catch (e) { inp.focus(); }
      });
    }
  }

  // 从当前打开的笔记（或选中文字/当前段落）一键加入待办事项并自动绑定回跳链接
  function askAddTodoFromMemo() {
    const m = ed.memo;
    if (!m || shut(m)) { toast('请先打开一篇笔记。'); return; }
    endIme();
    syncDom('type');
    let preText = '';
    let linkBlock = '';
    const sel = getSel() || ed.sel;
    if (sel && !sel.collapsed) {
      const [a, b] = ordered(sel);
      const blk = blockOf(a.id);
      if (blk) {
        linkBlock = blk.id;
        preText = a.id === b.id ? plain(sliceRuns(runsOf(blk.h), a.off, b.off)).trim() : textOf(blk).trim();
      }
    } else if (sel && sel.focus) {
      const blk = blockOf(sel.focus.id);
      if (blk && blk !== ed.blocks[0] && textOf(blk).trim()) {
        linkBlock = blk.id;
        preText = textOf(blk).split('\n')[0].trim();
      }
    }
    if (!preText) preText = nameOf(m);
    const keyToday = ymd(today());
    const keyTomorrow = ymd(addDays(today(), 1));
    const nextMon = ymd(addDays(mondayOf(today()), 7));
    const defTag = (m.tags && m.tags[0]) || '';
    const refBlk = linkBlock ? blockOf(linkBlock) : null;
    const defStar = Boolean(refBlk && (refBlk.pin || refBlk.pr === 'red' || refBlk.pr === 'amber'));
    dlg(`<form method="dialog" data-f novalidate><h2>加入待办事项</h2><p class="tw-hint">将自动关联到当前笔记《${esc(nameOf(m))}》，后续在“待办事项”中点一下即可跳回这篇笔记。</p>
      <label>待办内容<input type="text" maxlength="400" required value="${esc(preText.slice(0, 200))}" data-td-dlg-text></label>
      <div class="mm-dlg-field"><span class="mm-dlg-lbl">截止日期（选填）</span>${renderDateField({ value: keyToday, mode: 'block', inputAttr: 'data-td-dlg-due', label: '选择截止日期' })}</div>
      <div class="mm-quick">
        <button type="button" data-q="${keyToday}" aria-pressed="true">今天</button>
        <button type="button" data-q="${keyTomorrow}">明天</button>
        <button type="button" data-q="${nextMon}">下周一</button>
        <button type="button" data-q="">不设日期</button>
      </div>
      <label>标签（选填）<input type="text" maxlength="24" value="${esc(defTag)}" placeholder="如：备课、命题" data-td-dlg-tag></label>
      <label class="mm-check" style="margin-top:12px;--c:#cf9222"><input type="checkbox" data-td-dlg-star${defStar ? ' checked' : ''}><i></i><span><b>★ 标为重要待办</b><small>在“星标重要”与列表前排优先醒目展示</small></span></label>
      <p class="tw-error" data-err></p>
      <div class="tw-actions"><button type="submit" class="tw-primary">加入待办事项</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div></form>`, (d) => {
      const tIn = $('[data-td-dlg-text]', d);
      const dueIn = $('[data-td-dlg-due]', d);
      tIn.focus();
      tIn.select();
      const syncQuick = () => $$('[data-q]', d).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.q === dueIn.value)));
      dueIn.addEventListener('input', syncQuick);
      $$('[data-q]', d).forEach((b) => b.addEventListener('click', () => { setDateFieldValue(dueIn, b.dataset.q); syncQuick(); }));
      $('[data-f]', d).addEventListener('submit', (ev) => {
        ev.preventDefault();
        const text = tIn.value.trim();
        if (!text) { $('[data-err]', d).textContent = '请填写待办内容。'; return; }
        addTodoItem({
          text,
          due: dueIn.value,
          tag: cleanTag($('[data-td-dlg-tag]', d).value),
          star: $('[data-td-dlg-star]', d).checked,
          memoId: m.id,
          blockId: linkBlock,
        });
        d.close();
        toast('已加入“待办事项”', {
          label: '去查看',
          run: () => { S.ui.folder = '*todos'; S.ui.tdFilter = 'all'; saveUi(); paintFolders(); paintList(); setView('editor'); },
        });
      });
    });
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
    paintTagBar();
    paintToolbarColor();
    paintStatus();
    if (ed.memo && !S.memos.has(ed.memo.id)) closeMemo();
    if (!ed.memo) showEmpty();
    summarySoon();
    replanDay();
  }

  // ---------------- 打开、新建、切换 ----------------
  function showEmpty() {
    const empty = $('[data-mm-empty]', ed.view);
    hideShut();
    ed.paper.hidden = true;
    empty.hidden = false;
    empty.innerHTML = `<div>${I.notes.replace('width="18" height="18"', 'width="46" height="46"')}<b>${S.loaded ? '选一篇笔记，或者新建一篇' : '正在读取……'}</b><span>新建时选一种：prompt 清单、上课内容，或者普通笔记。</span><br><button type="button" class="tw-primary" data-mm-new>新建笔记</button></div>`;
    $('[data-mm-notice]', ed.view).hidden = true;
    $('[data-mm-toc]', ed.view).hidden = true;
    $('[data-mm-cmd="toc"]', ed.view).setAttribute('aria-pressed', 'false');
    ed.readonly = true;
    paintStatus();
    paintUndo();
    paintLock();
    paintToolbarColor();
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
    if (!m || m.ver || m.tag || m.op || m.lock || hasText(m) || memoColors(m.id).length) return false;
    S.memos.delete(m.id);
    S.unwritten.delete(m.id);
    if (S.store) S.store.del(m.id).catch(() => {});
    histories.delete(m.id);
    return true;
  }
  function selectMemo(id, opts = {}) {
    const m = S.memos.get(id);
    if (!m) return;
    checkIdle();
    if (S.ui.folder === '*todos') {
      S.ui.folder = m.trashed ? '*trash' : '*all';
      ed.view.classList.remove('is-todos');
      const tb = $('[data-mm-tboard]', ed.view);
      if (tb) tb.hidden = true;
    }
    ed.tagAdding = false;
    if (!ed.memo || ed.memo.id !== id) $('[data-mm-toast]', ed.view).hidden = true;   // 上一篇的提示（上面可能有“撤销”）不带到这一篇来
    if (ed.memo && ed.memo.id !== id) { endIme(); syncDom('type'); if (!dropIfBlank(ed.memo) && S.unwritten.size) flushWrite(); }
    if (ed.search) { ed.search = null; ed.filtered = new Set(); $('[data-mm-sbar]', ed.view).hidden = true; }
    closeWc();
    ed.memo = m;
    ed.expanded = new Set();
    ed.autoOpen = '';
    ed.doneOpen = new Set();   // prompt 清单每次打开，已完成的都收着
    ed.comp = null;
    S.ui.memo = id;
    saveUi();
    if (shut(m)) {   // 上了锁：只出“已上锁”的画面
      $$('.mm-item', ed.view).forEach((el) => el.setAttribute('aria-current', String(el.dataset.memo === id)));
      paintToolbarColor();
      if (!opts.keepView) setView('editor');
      shutState.id = '';
      showShut();
      return;
    }
    hideShut();
    ed.blocks = m.blocks;
    ed.readonly = Boolean(m.trashed);
    const tools = vault.get(id);
    if (tools) tools.used = Date.now();
    ed.paper.hidden = false;
    $('[data-mm-empty]', ed.view).hidden = true;
    ed.root.setAttribute('contenteditable', ed.readonly ? 'false' : 'true');
    renderDoc();
    ed.scroll.scrollTop = 0;
    if (S.ui.toc && window.innerWidth > 1100 && $('[data-mm-toc]', ed.view).hidden) toggleToc(true);
    paintNotice();
    paintWhen();
    paintTagBar();
    paintToolbarColor();
    paintStatus();
    paintUndo();
    paintLock();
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
    } else if (opts.caret && !ed.readonly) setSel(caretAt(point(opts.caret, 0)));
    if (S.ui.q.trim() && !opts.block && !m.lock) { const q = S.ui.q.trim(); ed.search = { scope: null, q, hits: [], i: -1 }; const bar = $('[data-mm-sbar]', ed.view); bar.hidden = false; $('[data-sb-scope]', bar).textContent = '在本篇里搜索'; $('[data-sb-q]', bar).value = q; applySearch(true); }
  }
  // 打开一组收起的已完成（跳到其中一项时）
  function toggleFoldOpen([s, e]) {
    if (ed.memo.kind === 'prompt') { ed.doneOpen.add(doneKey(ed.blocks, s)); renderDoc(); return; }
    const t = doneTail(ed.blocks, s, e);
    ed.blocks = ed.blocks.map((x, n) => { if (n < t || n > e || !x.f) return x; const y = { ...x }; delete y.f; return y; });
    renderDoc();
    afterChange();
  }
  function newMemo(opts = {}) {
    const inheritTags = opts.tags != null ? cleanTags(opts.tags) : (S.ui.tags && S.ui.tags.length && S.ui.folder !== '*todos' && S.ui.folder !== '*trash' ? cleanTags(S.ui.tags) : []);
    const inheritColors = opts.colors != null ? cleanColorList(opts.colors) : (S.ui.colors && S.ui.colors.length && S.ui.folder !== '*todos' && S.ui.folder !== '*trash' ? cleanColorList(S.ui.colors) : []);
    const m = fixMemo({ id: newMemoId(), folder: opts.folder != null ? opts.folder : (S.ui.folder.startsWith('*') ? '' : S.ui.folder), pinned: false, blocks: opts.blocks || [newBlock('h1')], kind: opts.kind || '', tags: inheritTags, created: Date.now(), edited: Date.now(), ver: 0, dirty: true });
    m.title = memoTitle(m.blocks);
    S.memos.set(m.id, m);
    if (inheritColors.length) {
      S.colors.notes[m.id] = { c: inheritColors, at: Date.now() };
      S.colors.dirty = true;
      if (S.store) S.store.setMeta('colors', S.colors).catch(() => {});
    }
    S.unwritten.add(m.id);
    if (S.ui.q) { S.ui.q = ''; const q = $('[data-mm-q]', ed.view); if (q) q.value = ''; }
    if (S.ui.folder === '*trash' || S.ui.folder === '*todos') S.ui.folder = '*all';
    paintFolders();
    paintList();
    selectMemo(m.id, opts.caret ? { caret: opts.caret } : { focusEnd: true });
    flushWrite();
    return m;
  }
  function setView(v) {
    if (!ed.view) return;
    ed.view.dataset.view = v;
    closeWc();
    requestAnimationFrame(toolHints);
  }

  // ---------------- 上锁的界面：右上角的锁、“已上锁”的画面、上锁／改密码／取消／忘记密码 ----------------
  const pinHtml = (len, name, label) => `<span class="mm-pin" data-pin="${name}" data-len="${len}"><input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" autocorrect="off" spellcheck="false" data-1p-ignore data-lpignore="true" maxlength="${len}" aria-label="${esc(label)}" data-pin-in>${'<i></i>'.repeat(len)}</span>`;
  function wirePin(host, onFull) {
    const input = $('[data-pin-in]', host);
    const len = Number(host.dataset.len);
    const paint = () => $$('i', host).forEach((dot, i) => {
      dot.classList.toggle('is-on', i < input.value.length);
      dot.classList.toggle('is-at', document.activeElement === input && input.value.length < len && i === input.value.length);
    });
    input.addEventListener('input', () => {
      const v = input.value.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\D/g, '').slice(0, len);
      if (v !== input.value) input.value = v;
      paint();
      if (v.length === len && onFull) onFull(v);
    });
    input.addEventListener('focus', paint);
    input.addEventListener('blur', paint);
    paint();
    return {
      len,
      get: () => input.value,
      focus: () => input.focus({ preventScroll: true }),
      clear: () => { input.value = ''; paint(); },
      off: (on) => { input.disabled = on; host.classList.toggle('is-off', on); },
      shake: () => { host.classList.remove('is-wrong'); void host.offsetWidth; host.classList.add('is-wrong'); setTimeout(() => host.classList.remove('is-wrong'), 900); },
    };
  }
  function paintLock() {
    const b = ed.view && $('[data-mm-lock]', ed.view);
    if (!b) return;
    const m = ed.memo;
    const state = !m ? '' : shut(m) ? 'shut' : m.lock ? 'open' : 'none';
    b.hidden = !m;
    const html = state === 'open' ? I.unlock : I.lock;
    if (b.dataset.state !== state) { b.innerHTML = html; b.dataset.state = state; }
    b.className = `mm-iconbtn mm-lockbtn is-${state || 'none'}`;
    const label = state === 'shut' ? '这一篇已上锁，输密码打开' : state === 'open' ? '这一篇上了锁，现在开着：现在锁上、改密码、取消上锁' : '给这一篇上锁';
    b.title = label;
    b.setAttribute('aria-label', label);
  }
  // 正文从页面上拿掉：正文、上面一层的按钮、目录、字数、搜索条、对话框、打印的那一份
  function clearDoc() {
    ed.rendering = true;
    if (ed.root) ed.root.innerHTML = '';
    if (ed.mo) ed.mo.takeRecords();
    ed.rendering = false;
    ed.dirtyIds.clear();
    ed.structDirty = false;
    ed.ctl.forEach((n) => n.remove());
    ed.ctl.clear();
    ed.hidden = new Set();
    ed.filtered = new Set();
    ed.long = new Set();
    if (ed.dialog && !ed.dialog.open) ed.dialog.innerHTML = '';
  }
  const shutState = { id: '', len: 0, pin: null, busy: false, until: 0, timer: 0 };
  // “已上锁”的画面。why：为什么锁上的（刚上锁、10 分钟没有操作、工作台锁定）
  function showShut(why = '') {
    const m = ed.memo;
    if (!m || !ed.view) return;
    const host = $('[data-mm-shut]', ed.view);
    const toc = $('[data-mm-toc]', ed.view);
    if (ed.search) {
      ed.search = null;
      $('[data-mm-sbar]', ed.view).hidden = true;
      $('[data-sb-scope]', ed.view).textContent = '';
      if (window.CSS && CSS.highlights) { CSS.highlights.delete('mm-hit'); CSS.highlights.delete('mm-hit-now'); }
    }
    if (ed.dialog && ed.dialog.open && (why || !$('.mm-lockform', ed.dialog))) ed.dialog.close();   // 正在看的旧版本、插入日期这些；输密码、忘记密码的对话框留着
    closeMenu();
    closeWc();
    if (ed.wcPop) ed.wcPop.innerHTML = '';
    clearDoc();
    ed.blocks = [];
    reindex();
    ed.readonly = true;
    ed.root.setAttribute('contenteditable', 'false');
    ed.paper.hidden = true;
    $('[data-mm-empty]', ed.view).hidden = true;
    $('[data-mm-size]', ed.view).hidden = true;
    toc.innerHTML = '';
    toc.hidden = true;
    ed.view.classList.add('is-shut');
    host.hidden = false;
    const title = nameOf(m);
    if (shutState.id !== m.id || shutState.len !== m.lock.len || why || !host.firstChild) {
      clearInterval(shutState.timer);
      Object.assign(shutState, { id: m.id, len: m.lock.len, busy: false, until: 0 });
      const lead = { set: '已经上锁。', idle: '10分钟没有操作，自动锁上了。', desk: '工作台锁定过，这一篇也锁上了。', back: '' }[why] || '';
      host.innerHTML = `<div class="mm-shut-card"><span class="mm-shut-ic">${I.lock}</span><h2 data-shut-title></h2><p class="mm-shut-note">${lead}输入${m.lock.len}位密码打开这一篇。</p>
        ${pinHtml(m.lock.len, 'open', `密码，${m.lock.len}位数字`)}<p class="mm-pin-msg" data-shut-msg role="alert"></p><button type="button" class="mm-pill" data-shut-forgot>忘记密码</button></div>`;
      shutState.pin = wirePin($('[data-pin]', host), tryOpen);
      const t = m.tries;
      if (t && t.until > Date.now()) shutWait(Math.ceil((t.until - Date.now()) / 1000));
      if (why !== 'desk' && !ed.view.hidden) shutState.pin.focus();   // 手机上停在列表那一层时编辑区没显示，这一句不起作用，键盘不会跳出来
    }
    const h = $('[data-shut-title]', host);
    if (h.textContent !== title) h.textContent = title;
    paintNotice();
    paintWhen();
    paintTagBar();
    paintToolbarColor();
    paintStatus();
    paintUndo();
    paintLock();
  }
  function hideShut() {
    const host = ed.view && $('[data-mm-shut]', ed.view);
    if (!host) return;
    clearInterval(shutState.timer);
    Object.assign(shutState, { id: '', len: 0, pin: null, busy: false, until: 0 });
    host.hidden = true;
    host.innerHTML = '';
    ed.view.classList.remove('is-shut');
  }
  const shutMsg = (text) => { const el = ed.view && $('[data-shut-msg]', ed.view); if (el && el.textContent !== text) el.textContent = text; };
  function shutWait(sec) {
    shutState.until = Date.now() + sec * 1000;
    const pin = shutState.pin;
    pin.off(true);
    const tick = () => {
      const left = Math.ceil((shutState.until - Date.now()) / 1000);
      if (shutState.pin !== pin) { clearInterval(shutState.timer); return; }
      if (left <= 0) { clearInterval(shutState.timer); pin.off(false); shutMsg('可以再试了。'); pin.focus(); return; }
      shutMsg(`输错太多次了，还要等${left < 60 ? `${left}秒` : `${Math.floor(left / 60)}分${left % 60 ? `${left % 60}秒` : '钟'}`}。`);
    };
    clearInterval(shutState.timer);
    tick();
    shutState.timer = setInterval(tick, 500);
  }
  // 输满自动试
  async function tryOpen(code) {
    const m = ed.memo;
    const pin = shutState.pin;
    if (!m || !pin || shutState.busy || shutState.until > Date.now()) return;
    shutState.busy = true;
    const slow = setTimeout(() => { if (shutState.pin === pin) shutMsg('正在打开……'); }, 350);
    let r;
    try { r = await unlockMemo(m, code); } catch (error) { console.warn('[云间笔记] 打开上了锁的笔记没有成功', error); r = { state: 'msg', text: '没有打开，请再试一次。' }; }
    clearTimeout(slow);
    if (shutState.pin === pin) shutState.busy = false;
    if (r.state === 'ok') {
      listSoon();
      if (ed.memo === m) { $('[data-mm-toast]', ed.view).hidden = true; selectMemo(m.id, { keepView: true }); }
      return;
    }
    if (shutState.pin !== pin) return;   // 已经切到别的笔记了
    pin.clear();
    if (r.state === 'msg') { shutMsg(r.text); pin.focus(); return; }
    pin.shake();
    if (r.state === 'wait') { shutWait(r.wait); return; }
    shutMsg(r.old ? `这是换密码以前的密码，请输新的。还能试${r.left}次。` : `密码不对，还能试${r.left}次。`);
    pin.focus();
  }
  // 设新密码的一块（上锁、改密码、忘记密码共用）：选 4 位或 6 位，输两遍
  function newPin(host, first, len0 = 4) {
    let len = len0;
    let a;
    let b;
    const draw = (focus) => {
      host.innerHTML = `${first === '密码' ? '' : `<p class="mm-lab">${first}用几位</p>`}<div class="mm-seg" role="group" aria-label="位数">${[4, 6].map((n) => `<button type="button" data-len="${n}" aria-pressed="${n === len}">${n}位数字</button>`).join('')}</div>
        <div class="mm-pins"><label><span>${first}</span>${pinHtml(len, 'a', `${first}，${len}位数字`)}</label><label><span>再输一遍</span>${pinHtml(len, 'b', `再输一遍，${len}位数字`)}</label></div>`;
      a = wirePin($('[data-pin="a"]', host), () => b.focus());
      b = wirePin($('[data-pin="b"]', host), (v) => { if (v === a.get() && matchMedia('(hover: none)').matches) $('[data-pin="b"] input', host).blur(); });   // 数字键盘上没有回车：两遍一样就收起键盘，按钮露出来
      $$('[data-len]', $('.mm-seg', host)).forEach((x) => x.addEventListener('click', () => { if (Number(x.dataset.len) === len) return; len = Number(x.dataset.len); draw(true); }));
      if (focus) a.focus();
    };
    draw(false);
    return {
      focus: () => a.focus(),
      check() {
        if (a.get().length !== len) { a.focus(); return { err: `${first}要${len}位数字。` }; }
        if (b.get() !== a.get()) { const n = b.get().length; b.clear(); if (n) b.shake(); b.focus(); return { err: n ? '两遍输的不一样，请再输一遍。' : '请再输一遍。' }; }
        return { code: a.get() };
      },
    };
  }
  // 一个带提交的小对话框：提交时按钮变灰，出错写在下面
  function lockForm(html, go, label, wire) {
    return dlg(`<form method="dialog" data-f novalidate class="mm-lockform">${html}<p class="tw-error" data-err role="alert"></p>
      <div class="tw-actions"><button type="submit" class="tw-primary">${label}</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div></form>`, (d) => {
      const token = d.dataset.token;
      const err = $('[data-err]', d);
      const button = $('.tw-primary', d);
      const parts = wire(d);
      const alive = () => d.open && d.dataset.token === token;
      $('[data-f]', d).addEventListener('submit', async (event) => {
        event.preventDefault();
        if (button.disabled) return;
        err.textContent = '';
        button.disabled = true;
        let text = '';
        try { text = await go(d, parts, (t) => { if (alive()) button.textContent = t; }); } catch (error) {
          console.warn('[云间笔记] 上锁', error);
          text = globalErr(error) && !missingFn(error) ? '没有连上，联网以后再试。' : missingFn(error) ? '后台还没准备好，暂时不能上锁。' : String((error && error.message) || error);
        }
        if (!alive()) return;
        button.disabled = false;
        button.textContent = label;
        if (text) err.textContent = text; else if (text !== null) d.close();
      });
    });
  }
  function askLock() {
    const m = ed.memo;
    syncDom('type');
    const bare = hasText(m) && !headTitle(m.blocks);
    lockForm(`<h2>给这一篇上锁</h2><p class="tw-hint">上锁以后，列表里只看得到标题，输对密码才能打开。10分钟没有操作、关掉或刷新页面、锁定工作台，都会自动再锁上。忘了密码，可以用教师工作台的登录密码重设。</p>${bare ? '<p class="mm-warnline">这一篇没写标题，锁上以后列表里只写“没写标题的笔记”，不露出第一行字。</p>' : ''}<div data-newpin></div>`,
      async (d, np, busy) => {
        const x = np.check();
        if (x.err) return x.err;
        busy('正在上锁……');
        await setLock(m, x.code);
        return '';
      }, '上锁', (d) => { const np = newPin($('[data-newpin]', d), '密码'); np.focus(); return np; });
  }
  function askChangeLock() {
    const m = ed.memo;
    lockForm(`<h2>改密码</h2><p class="tw-hint">先输现在的密码，再设新密码。别的设备上也要用新密码打开。</p><label class="mm-pin-row"><span>现在的密码</span>${pinHtml(m.lock.len, 'now', '现在的密码')}</label><div data-newpin></div>`,
      async (d, p, busy) => {
        if (p.now.get().length !== p.now.len) { p.now.focus(); return `现在的密码是${p.now.len}位数字。`; }
        const x = p.np.check();
        if (x.err) return x.err;
        busy('正在改……');
        const bad = await changeLock(m, p.now.get(), x.code);
        if (bad) { p.now.clear(); p.now.shake(); p.now.focus(); return badWords(bad, '现在的密码'); }
        toast('密码改好了');
        return '';
      }, '改密码', (d) => { const np = newPin($('[data-newpin]', d), '新密码', m.lock.len); const now = wirePin($('[data-pin="now"]', d), () => np.focus()); now.focus(); return { now, np }; });
  }
  function askRemoveLock() {
    const m = ed.memo;
    lockForm(`<h2>取消上锁</h2><p class="tw-hint">取消以后，打开这一篇不用再输密码，列表里也照常显示预览和字数。</p><label class="mm-pin-row"><span>现在的密码</span>${pinHtml(m.lock.len, 'now', '现在的密码')}</label>`,
      async (d, now, busy) => {
        if (now.get().length !== now.len) { now.focus(); return `现在的密码是${now.len}位数字。`; }
        busy('正在取消……');
        const bad = await removeLock(m, now.get());
        if (bad) { now.clear(); now.shake(); now.focus(); return badWords(bad, '现在的密码'); }
        if (ed.memo === m) { paintLock(); paintStatus(); }
        listSoon();
        toast('已取消上锁');
        return '';
      }, '取消上锁', (d) => { const now = wirePin($('[data-pin="now"]', d)); now.focus(); return now; });
  }
  // 忘记密码：先核对教师工作台的登录密码，再设新密码
  async function askForgot() {
    const m = ed.memo;
    if (!m || !m.lock) return;
    const back = () => { if (ed.memo === m && shut(m) && shutState.pin) shutState.pin.focus(); };
    if (!S.backend || !navigator.onLine) { shutMsg('重设密码要联网，联网以后再来。'); back(); return; }
    const who = await S.backend.session().catch(() => null);
    if (ed.memo !== m || !shut(m)) return;
    const lost = m.seal && m.seal.dirty ? `（这台电脑上的这一篇现在就有：${md(new Date(m.seal.edited))}${hm(m.seal.edited)}改的。想起原来的密码还能取回。）` : '';
    lockForm(`<h2>忘记密码</h2><p class="tw-hint">先输教师工作台的登录密码，核对是本人，再给这一篇设一个新密码。已经存到云端的内容都在。</p>
      <p class="mm-warnline">只在这台电脑上、还没传到云端的改动会丢。${lost}</p>
      <label>工作台账号<input type="text" value="${esc((who && who.name) || '')}" autocomplete="username" data-user></label>
      <label>登录密码<input type="password" autocomplete="current-password" data-pass></label>`,
      async (d, part, busy) => {
        const pass = $('[data-pass]', d);
        if (!$('[data-user]', d).value.trim() || !pass.value) { pass.focus(); return '请输入工作台的账号和登录密码。'; }
        busy('正在核对……');
        const bad = await checkLogin($('[data-user]', d).value.trim(), pass.value);
        if (bad) { pass.value = ''; pass.focus(); return bad; }
        setTimeout(() => askNewPin(m), 0);
        return '';
      }, '下一步', (d) => { $(who && who.name ? '[data-pass]' : '[data-user]', d).focus(); return null; });
  }
  function askNewPin(m) {
    if (ed.memo !== m || !m.lock) return;
    lockForm('<h2>设新密码</h2><p class="tw-hint">核对好了。给这一篇设一个新密码，别的设备上也用它打开。</p><div data-newpin></div>',
      async (d, np, busy) => {
        const x = np.check();
        if (x.err) return x.err;
        busy('正在设……');
        const r = await resetLock(m, x.code);
        if (r.state !== 'ok') return '新密码设好了，可是没有打开，请关掉这里再输一次新密码。';
        if (ed.memo === m) selectMemo(m.id, { keepView: true });
        listSoon();
        toast('新密码设好了');
        return '';
      }, '设好并打开', (d) => { const np = newPin($('[data-newpin]', d), '新密码', m.lock.len); np.focus(); return np; });
  }
  // 换密码以前锁着的、没传上去的改动：输原来的密码取回
  function askStale() {
    const m = ed.memo;
    const s = oldStale(m);
    if (!s) return;
    lockForm(`<h2>取回没传上去的改动</h2><p class="tw-hint">${md(new Date(s.edited))}${hm(s.edited)}在这台电脑上改过、还没传到云端的一份，是用换密码以前的密码锁着的。输对了就按改动的先后合进来：比现在的内容新就换上，更旧就放进“旧版本”。</p>
      <label class="mm-pin-row"><span>原来的密码</span><input type="text" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="4位或6位数字" data-old></label>`,
      async (d, part, busy) => {
        const input = $('[data-old]', d);
        if (!/^(\d{4}|\d{6})$/.test(input.value)) { input.focus(); return '原来的密码是4位或6位数字。'; }
        busy('正在取回……');
        const kept = await recoverStale(m, input.value);
        if (!kept) { input.value = ''; input.focus(); return '密码不对。'; }
        paintNotice();
        listSoon();
        toast(kept === 'current' ? '取回来了，已经换成这一份（原来的在“旧版本”里）' : '取回来了，放进了“旧版本”', { label: '看旧版本', run: () => showVersions() }, 8000);
        return '';
      }, '取回', (d) => { $('[data-old]', d).focus(); return null; });
  }
  function lockClick(button) {
    const m = ed.memo;
    if (!m) return;
    if (shut(m)) { if (shutState.pin) shutState.pin.focus(); return; }
    if (m.lock) { openMenu(button, 'lock'); return; }
    if (m.trashed) { toast('这篇在“最近删除”里，先恢复才能上锁。'); return; }
    const why = !window.crypto || !crypto.subtle ? ['这个网址不是加密连接，不能上锁。']
      : !S.backend || !navigator.onLine || S.cloud === 'offline' ? ['现在没有联网，联网以后再上锁。']
        : S.cloud === 'wait' ? ['正在连接云端，过几秒再点。']
          : !S.canLock ? ['后台还没准备好，暂时不能上锁。', S.cloud === 'login' ? '没有以教师账号登录，请重新登录工作台。' : `要先在云开发执行 ${LOCK_SQL}。别的功能照常用。`] : null;
    if (why) { openMenu(button, 'note', null, why); return; }
    askLock();
  }

  // ---------------- 新建的三种、换类型 ----------------
  const NEW_ITEMS = [
    ['prompt', 'prompt', 'prompt 清单', '每条都带标记，用过的点一下就收起来'],
    ['class', 'lesson', '上课内容', '选好周和班级，按课表写好标题'],
    ['note', 'notes', '普通笔记', '第一行是大标题，下面随便写'],
  ];
  function newOfKind(kind) {
    if (kind === 'class') { askNewClass(); return; }
    const blocks = [newBlock('h1'), newBlock(kind === 'prompt' ? 'todo' : 'p')];
    newMemo({ kind, blocks, caret: blocks[0].id });
  }
  // 新建“上课内容”：先选第几周（默认下周）和班级（默认那一周有课的都选上）；也可以先空着
  async function askNewClass() {
    const p = PL();
    const empty = () => { const blocks = [newBlock('h1'), newBlock('todo')]; newMemo({ kind: 'class', blocks, caret: blocks[0].id }); };
    if (p && !p.loaded()) { toast('正在读取课表……'); await p.load().catch(() => {}); }
    const weeks = termWeeks();
    const classes = plannerClasses();
    if (!weeks.length || !classes.length) { empty(); toast('课表里还没有本学期的上课时间，先建了一篇空的。', null, 6000); return; }
    let x = weeks.find((y) => y.tag === '下周') || weeks.find((y) => y.tag === '本周') || (today() < weeks[0].from ? weeks[0] : weeks[weeks.length - 1]);
    dlg(`<form method="dialog" data-f novalidate><h2>新建上课内容</h2><p class="tw-hint">选好以后，按课表写好每一天的日期标题和班级标题，每个班下面留一条空的标记。放假、停课、调课照课表和校历处理。</p>
      <label>哪一周<select data-week>${weekOptions(x.mon)}</select></label>
      <p class="mm-lab">哪些班</p><div class="mm-checks" data-classes></div>
      <p class="mm-preview" data-pre></p>
      <div class="tw-actions"><button type="submit" class="tw-primary">新建</button><button type="button" class="tw-secondary" data-empty>先空着</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div></form>`, (d) => {
      const title = () => `第${x.w}周上课内容（${spanText(x.from, x.to)}）`;
      const picked = () => $$('[data-classes] input:checked', d).map((b) => b.value);
      const pre = () => { const n = picked().length; $('[data-pre]', d).innerHTML = `${esc(title())}<small>${n ? `${n}个班` : '没有选班级：只写标题，下面一条空的标记'}</small>`; };
      const draw = () => {
        $('[data-classes]', d).innerHTML = classes.map((c) => {
          const r = classWeek(c.id, x.mon);
          const none = !r.on.length;
          const why = r.off.length ? `（${r.off.map(offText).join('、')}）` : '';
          return `<label class="mm-check${none ? ' is-none' : ''}" style="--c:${classColor(c)[0]}"><input type="checkbox" value="${esc(c.id)}"${none ? ' disabled' : ' checked'}><i></i><span><b>${esc(c.name)}</b><small>${none ? `这一周没有课${esc(why)}` : esc(r.on.map(sessionText).join('、'))}</small></span></label>`;
        }).join('');
        pre();
      };
      $('[data-week]', d).addEventListener('change', (event) => { x = weeks.find((y) => y.mon === event.target.value) || x; draw(); });
      $('[data-classes]', d).addEventListener('change', pre);
      $('[data-empty]', d).addEventListener('click', () => { d.onclose = null; d.close(); empty(); });
      draw();
      $('[data-f]', d).addEventListener('submit', (event) => {
        event.preventDefault();
        const plan = weekPlanRange(x.from, x.to, { only: new Set(picked()), fresh: true });
        d.onclose = null;
        d.close();
        const blocks = [newBlock('h1', htmlOf([{ t: title() }]))].concat(plan.blocks.length ? plan.blocks : [newBlock('todo')]);
        const first = blocks.find((b) => b.t === 'todo');
        newMemo({ kind: 'class', blocks, caret: first.id });
      });
    });
  }
  // 换类型（“更多”菜单里，能撤销）：换成 prompt 清单时空的正文段落去掉、有字的都变成带标记的一条；换成普通笔记只把第一行变成标题，别的不动
  function changeKind(kind) {
    const m = ed.memo;
    if (!m || ed.readonly || !KINDS[kind] || m.kind === kind) return;
    endIme();
    syncDom('type');
    let next = ed.blocks;
    if (kind === 'prompt') {
      next = fitKind(next.filter((b, i) => i === 0 || b.t !== 'p' || textOf(b).trim()), kind);
      for (let i = 0; i < next.length; i += 1) if (next[i].t === 'todo') { const [s, e] = groupRange(next, i); next = sortGroup(next, s, e); i = e; }
    } else next = fitKind(next, kind);
    if (next.length === 1) next = next.concat(newBlock(kind === 'note' ? 'p' : 'todo'));
    ed.doneOpen = new Set();
    commit('kind', next, getSel() || ed.sel, { mk: kind, focus: false });
    toast(`已换成“${KINDS[kind]}”`, { label: '撤销', run: undoThis() }, 6000);
  }

  // ---------------- 工具栏、菜单、对话框 ----------------
  function wireUi() {
    const view = ed.view;
    view.addEventListener('mousedown', (event) => {
      // 工具栏、目录、提示、标签建议里的按钮不抢输入框或正文的光标
      if (event.target.closest('.mm-tools button, .mm-toc button, [data-mm-status], [data-mm-wc], [data-mm-moretools], [data-mm-lock], .mm-tag-sug, .mm-tagchip-x')) event.preventDefault();
    });
    view.addEventListener('click', (event) => {
      const t = event.target;
      const go = t.closest('[data-mm-go]');
      if (go) { setView(go.dataset.mmGo); return; }
      if (t.closest('[data-mm-exit]')) { if (TAB) exitTab(); else close(); return; }
      const fresh = t.closest('[data-mm-new]');
      if (fresh) {
        if (S.ui.folder === '*todos' && !S.ui.q.trim()) {
          if (S.ui.tdFilter === 'notes' || S.ui.tdFilter === 'done') S.ui.tdFilter = 'all';
          saveUi();
          paintTodoCats();
          setView('editor');
          paintTodoBoard({ focusAdd: true });
          return;
        }
        openMenu(fresh, 'new');
        return;
      }
      const lockBtn = t.closest('[data-mm-lock]');
      if (lockBtn) { lockClick(lockBtn); return; }
      if (t.closest('[data-shut-forgot]')) { askForgot(); return; }
      if (t.closest('.mm-shut') && shutState.pin && !t.closest('input')) shutState.pin.focus();
      if (t.closest('[data-mm-newfolder]')) { askFolderName(''); return; }
      const fm = t.closest('[data-folder-menu]');
      if (fm) { folderMenu(fm, fm.dataset.folderMenu); return; }
      const folder = t.closest('[data-folder]');
      if (folder) {
        S.ui.folder = folder.dataset.folder;
        S.ui.q = '';
        S.ui.tags = [];
        S.ui.colors = [];
        $('[data-mm-q]', view).value = '';
        saveUi();
        paintFolders();
        paintList();
        setView(S.ui.folder === '*todos' && !window.matchMedia('(max-width: 760px)').matches ? 'editor' : 'list');
        return;
      }
      // 访达风格颜色标签栏与左/中栏颜色筛选交互（阶段 449）
      const itemColorBtn = t.closest('[data-item-color]');
      if (itemColorBtn) {
        event.preventDefault();
        event.stopPropagation();
        openColorMenu(itemColorBtn, itemColorBtn.dataset.itemColor);
        return;
      }
      if (t.closest('[data-mm-tagbar-color]')) { openColorMenu(t.closest('[data-mm-tagbar-color]'), ed.memo && ed.memo.id); return; }
      const colorDel = t.closest('[data-mm-color-del]');
      if (colorDel && ed.memo) { toggleMemoColor(ed.memo.id, colorDel.dataset.mmColorDel); return; }
      const colorPick = t.closest('[data-mm-color-pick]');
      if (colorPick) { filterByColor(colorPick.dataset.mmColorPick, event.shiftKey); return; }
      const sideColor = t.closest('[data-mm-side-color]');
      if (sideColor) { filterByColor(sideColor.dataset.mmSideColor, event.shiftKey); return; }
      const tfCrm = t.closest('[data-mm-tf-crm]');
      if (tfCrm) { filterByColor(tfCrm.dataset.mmTfCrm, true); return; }
      if (t.closest('[data-mm-color-clear]')) { clearColorFilter(); return; }
      if (t.closest('[data-mm-color-names]')) { askColorNames(); return; }

      // 笔记标签栏与左/中栏标签筛选交互（阶段 422）
      if (t.closest('[data-mm-tag-open]')) { paintTagBar(true); return; }
      const tagDel = t.closest('[data-mm-tag-del]');
      if (tagDel) { removeTagFromMemo(tagDel.dataset.mmTagDel, Boolean(ed.tagAdding)); return; }
      const tagChoose = t.closest('[data-mm-tag-choose]');
      if (tagChoose) { addTagToMemo(tagChoose.dataset.mmTagChoose, true); return; }
      const tagPick = t.closest('[data-mm-tag-pick]');
      if (tagPick) { filterByTag(tagPick.dataset.mmTagPick, event.shiftKey); return; }
      const sideTag = t.closest('[data-mm-side-tag]');
      if (sideTag) { filterByTag(sideTag.dataset.mmSideTag, event.shiftKey); return; }
      const tfRm = t.closest('[data-mm-tf-rm]');
      if (tfRm) { filterByTag(tfRm.dataset.mmTfRm, true); return; }
      const tfAdd = t.closest('[data-mm-tf-add]');
      if (tfAdd) { filterByTag(tfAdd.dataset.mmTfAdd, true); return; }
      if (t.closest('[data-mm-tag-clear], [data-mm-filter-clear]')) { clearAllFilters(); return; }

      // 待办事项工作区交互（阶段 422）
      const tdView = t.closest('[data-td-view]');
      if (tdView) { S.ui.tdFilter = tdView.dataset.tdView; ed.tdEdit = ''; saveUi(); paintTodoCats(); paintTodoBoard(); setView('editor'); return; }
      const tdTagPick = t.closest('[data-td-tagpick]');
      if (tdTagPick) {
        const tg = tdTagPick.dataset.tdTagpick;
        S.ui.tdTag = (S.ui.tdTag || '').toLowerCase() === tg.toLowerCase() ? '' : tg;
        saveUi();
        paintTodoCats();
        paintTodoBoard();
        setView('editor');
        return;
      }
      if (t.closest('[data-td-tagclear]')) { S.ui.tdTag = ''; saveUi(); paintTodoCats(); paintTodoBoard(); return; }
      const tdQdue = t.closest('[data-td-qdue]');
      if (tdQdue) { tdDraft.due = tdQdue.dataset.tdQdue; paintTodoBoard({ focusAdd: true }); return; }
      if (t.closest('[data-td-qstar]')) { tdDraft.star = !tdDraft.star; paintTodoBoard({ focusAdd: true }); return; }
      if (t.closest('[data-td-inc-prompt]')) { S.ui.tdIncPrompt = !S.ui.tdIncPrompt; saveUi(); paintFolders(); paintTodoCats(); paintTodoBoard(); return; }
      if (t.closest('[data-td-done-fold]')) { S.ui.tdDoneOpen = !S.ui.tdDoneOpen; saveUi(); paintTodoBoard(); return; }
      const tdCk = t.closest('[data-td-ck]');
      if (tdCk) {
        const next = toggleTodoItem(tdCk.dataset.tdCk);
        if (next) toast(next.done ? '已完成一项待办' : '已改回未完成', { label: '撤销', run: () => toggleTodoItem(next.id) });
        return;
      }
      const tdStar = t.closest('[data-td-star]');
      if (tdStar) { starTodoItem(tdStar.dataset.tdStar); return; }
      const tdEdit = t.closest('[data-td-edit]');
      if (tdEdit) { ed.tdEdit = tdEdit.dataset.tdEdit; paintTodoBoard(); return; }
      if (t.closest('[data-td-edit-cancel]')) { ed.tdEdit = ''; paintTodoBoard(); return; }
      const tdDel = t.closest('[data-td-del]');
      if (tdDel) {
        const old = deleteTodoItem(tdDel.dataset.tdDel);
        if (old) toast('已删除一条待办', { label: '撤销', run: () => restoreDeletedTodo(old) });
        return;
      }
      if (t.closest('[data-td-clear-done]')) {
        const removed = clearCompletedTodos();
        if (removed.length) toast(`已清理 ${removed.length} 项已完成待办`, { label: '撤销', run: () => removed.forEach(restoreDeletedTodo) });
        return;
      }
      const tdNoteCk = t.closest('[data-td-note-ck]');
      if (tdNoteCk) {
        const [mid, bid2] = tdNoteCk.dataset.tdNoteCk.split('|');
        toggleNoteChecklistFromBoard(mid, bid2);
        return;
      }
      const tdOpenMemo = t.closest('[data-td-open-memo]');
      if (tdOpenMemo) {
        const [mid, bid2] = tdOpenMemo.dataset.tdOpenMemo.split('|');
        S.ui.folder = '*all';
        saveUi();
        paintFolders();
        paintList();
        selectMemo(mid, bid2 ? { block: bid2 } : {});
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
    view.addEventListener('dblclick', (event) => {
      const dbl = event.target.closest('[data-td-dbl]');
      if (dbl) { ed.tdEdit = dbl.dataset.tdDbl; paintTodoBoard(); return; }
      const sideColor = event.target.closest('[data-mm-side-color]');
      if (sideColor) { askColorNames(sideColor.dataset.mmSideColor); }
    });
    view.addEventListener('contextmenu', (event) => {
      const item = event.target.closest('.mm-item[data-memo]');
      if (!item) return;
      event.preventDefault();
      openItemContextMenu(item.dataset.memo, event.clientX, event.clientY);
    });
    view.addEventListener('submit', (event) => {
      const addForm = event.target.closest('[data-td-add-form]');
      if (addForm) {
        event.preventDefault();
        const textIn = $('[data-td-in]', addForm);
        const dueIn = $('[data-td-due-in]', addForm);
        const tagIn = $('[data-td-tag-in]', addForm);
        const noteIn = $('[data-td-note-in]', addForm);
        const text = ((textIn && textIn.value) || '').trim();
        if (!text) { if (textIn) textIn.focus(); return; }
        const due = dueIn ? dueIn.value : tdDraft.due;
        const tag = cleanTag(tagIn ? tagIn.value : tdDraft.tag);
        const note = ((noteIn && noteIn.value) || '').trim();
        tdDraft.due = due;
        tdDraft.tag = tag;
        tdDraft.note = '';
        if (textIn) textIn.value = '';
        if (noteIn) noteIn.value = '';
        addTodoItem({ text, due, star: tdDraft.star, tag, note });
        paintTodoBoard({ focusAdd: true, clearDraftText: true });
        return;
      }
      const editForm = event.target.closest('[data-td-edit-form]');
      if (editForm) {
        event.preventDefault();
        const id = editForm.dataset.tdEditForm;
        const fd = new FormData(editForm);
        const text = String(fd.get('text') || '').trim();
        if (!text) return;
        ed.tdEdit = '';
        updateTodoItem(id, {
          text,
          note: String(fd.get('note') || '').trim(),
          due: String(fd.get('due') || '').trim(),
          tag: cleanTag(fd.get('tag')),
        });
      }
    });
    const onTdSearch = (event) => {
      if (!event.target.matches('[data-td-q]')) return;
      if (event.type === 'input' && event.isComposing) return;
      S.ui.tdQ = event.target.value;
      paintTodoBoard({ keepSearchFocus: true });
    };
    view.addEventListener('input', (event) => {
      const target = event.target;
      if (target.matches('[data-td-tag-in]')) { tdDraft.tag = target.value; return; }
      if (target.matches('[data-td-note-in]')) { tdDraft.note = target.value; return; }
      if (target.matches('[data-td-q]')) onTdSearch(event);
    });
    view.addEventListener('compositionend', onTdSearch);
    view.addEventListener('change', (event) => {
      const target = event.target;
      if (target.matches('[data-td-due-in]')) { tdDraft.due = target.value; paintTodoBoard(); return; }
      if (target.matches('[data-td-sort]')) { S.ui.tdSort = target.value; saveUi(); paintTodoBoard(); }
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
      if (event.key === 'Escape') { if (calState.open) { closeDatePicker(); event.preventDefault(); } else if (!ed.wcPop.hidden) { closeWc(); event.preventDefault(); } else if (!ed.pop.hidden) { closeMenu(); event.preventDefault(); } else if (ed.search && !ed.dialog.open) { closeSearch(); event.preventDefault(); } return; }
      const mod = IS_MAC ? event.metaKey : event.ctrlKey;
      if (mod && !event.shiftKey && !event.altKey && (event.key || '').toLowerCase() === 'f' && ed.memo && !ed.dialog.open) { event.preventDefault(); openSearch(null); }
    });
    document.addEventListener('mousedown', (event) => { if (!ed.pop.hidden && !ed.pop.contains(event.target) && !event.target.closest('[data-mm-menu], [data-folder-menu], [data-mm-new], [data-mm-lock], [data-todo-prio], [data-item-color], [data-mm-tagbar-color], .mm-scrim')) closeMenu(); });
    document.addEventListener('mousedown', (event) => { if (!ed.wcPop.hidden && !ed.wcPop.contains(event.target) && !event.target.closest('[data-mm-wc]')) closeWc(); });
    document.addEventListener('touchstart', (event) => { if (!ed.wcPop.hidden && !ed.wcPop.contains(event.target) && !event.target.closest('[data-mm-wc]')) closeWc(); }, { passive: true });
    ed.wcPop.addEventListener('click', (event) => { const go = event.target.closest('[data-wc-go]'); if (go) { closeWc(); goBlock(go.dataset.wcGo); } });
    const tools = $('.mm-tools', view);
    tools.addEventListener('scroll', toolHints, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(toolHints)).observe(tools);   // 隔一帧再改，免得改了宽窄又触发自己
    window.addEventListener('resize', toolHints);
    ed.pop.addEventListener('mousedown', (event) => event.preventDefault());
    ed.pop.addEventListener('mouseover', (event) => {
      const dot = event.target.closest('[data-fc-tip]');
      const box = ed.pop.querySelector('[data-fc-box]');
      if (!box) return;
      const hint = $('[data-fc-hint]', box);
      if (hint) hint.textContent = dot ? dot.dataset.fcTip : (box.dataset.fcDefault || '无颜色');
    });
    ed.pop.addEventListener('mouseleave', () => {
      const box = ed.pop.querySelector('[data-fc-box]');
      const hint = box && $('[data-fc-hint]', box);
      if (hint) hint.textContent = box.dataset.fcDefault || '无颜色';
    });
    ed.pop.addEventListener('click', (event) => {
      const b = event.target.closest('button[data-pop]');
      if (!b || b.disabled) return;
      const keep = event.shiftKey && b.classList.contains('mm-fc-dot') && b.dataset.pop !== 'fc:';
      const run = ed.popRun;
      if (!keep) closeMenu();
      if (run) run(b.dataset.pop, keep);   // 在点击里直接做：手机上新建以后键盘才会跟着出来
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
    if (cmd === 'toc' && !shut(ed.memo)) { toggleToc(); return; }
    if (!ed.memo) return;
    if (cmd === 'undo') undo();
    else if (cmd === 'redo') redo();
    else if (shut(ed.memo)) { if (shutState.pin) shutState.pin.focus(); toast('先输密码打开这一篇。'); }
    else if (cmd === 'find') { if (ed.search && !ed.search.scope) closeSearch(); else openSearch(null); }
    else if (cmd === 'addtodo') askAddTodoFromMemo();
    else if (ed.readonly) toast('这篇在“最近删除”里，先恢复才能改。');
    else if (cmd === 'tag') { if (ed.scroll) ed.scroll.scrollTop = 0; paintTagBar(true); }
    else if (cmd === 'todo') toggleChecklist();
    else if (cmd === 'bold') toggleMark('b');
    else if (cmd === 'italic') toggleMark('i');
    else if (cmd === 'underline') toggleMark('u');
    else if (cmd === 'strike') toggleMark('s');
    else if (cmd === 'mark') toggleMark('m');
    else if (cmd === 'link') askLink();
  }
  function finderColorBarHtml(m) {
    const cur = m ? memoColors(m.id) : [];
    const defHint = cur.length ? cur.map(colorName).join('、') : '点选颜色（Shift 可多选）';
    return `<div class="mm-fc-box" data-fc-box data-fc-default="${esc(defHint)}">
      <div class="mm-fc-top"><span class="mm-fc-title">颜色标签</span><span class="mm-fc-hint" data-fc-hint>${esc(defHint)}</span></div>
      <div class="mm-fc-dots" role="group" aria-label="访达风格颜色标签">
        <button type="button" class="mm-fc-dot is-clear${!cur.length ? ' is-on' : ''}" data-pop="fc:" data-fc-tip="无颜色标签" aria-label="无颜色标签" aria-pressed="${!cur.length}"><i></i></button>
        ${FINDER_COLORS.map((c) => {
          const on = cur.includes(c.key);
          const tip = on ? `移除“${colorTipName(c.key)}”` : `设为“${colorTipName(c.key)}”`;
          return `<button type="button" class="mm-fc-dot is-${c.key}${on ? ' is-on' : ''}" style="--fc:${c.dot};--fc-r:${c.ring}" data-pop="fc:${c.key}" data-fc-tip="${esc(tip)}" aria-label="${esc(tip)}" aria-pressed="${on}"><i>${on ? '✓' : ''}</i></button>`;
        }).join('')}
      </div>
    </div>`;
  }
  function refreshPopColorBar(m) {
    if (!ed.pop || ed.pop.hidden || !m) return;
    const old = ed.pop.querySelector('[data-fc-box]');
    if (!old) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = finderColorBarHtml(m);
    old.replaceWith(wrap.firstElementChild);
  }
  function openColorMenu(anchor, memoId) {
    const m = S.memos.get(String(memoId || (ed.memo && ed.memo.id) || ''));
    if (!m || m.trashed) return;
    const html = finderColorBarHtml(m)
      + '<hr>'
      + FINDER_COLORS.map((c) => {
        const on = memoColors(m.id).includes(c.key);
        const custom = colorCustomName(c.key);
        return `<button type="button" role="menuitemcheckbox" aria-checked="${on}" data-pop="fc:${c.key}" class="${on ? 'is-on' : ''}"><span class="mm-pop-dot" style="background:${c.dot};box-shadow:0 0 0 3px ${c.ring}"></span><span>${esc(custom || c.def)}${custom ? ` <small style="color:#8a7f74;font-weight:500">(${c.def})</small>` : ''}</span><kbd>${on ? '✓' : ''}</kbd></button>`;
      }).join('')
      + `<hr><button type="button" role="menuitem" data-pop="color-names">${I.compose}<span>自定义颜色名称…</span><kbd></kbd></button>`;
    openMenu(anchor, 'custom', (act, keep) => {
      if (act === 'color-names') { askColorNames(); return; }
      if (act.startsWith('fc:')) {
        toggleMemoColor(m.id, act.slice(3));
        if (keep) openColorMenu(anchor, m.id);
      }
    }, html);
  }
  function openItemContextMenu(memoId, x, y) {
    const m = S.memos.get(String(memoId || ''));
    if (!m) return;
    endIme();
    syncDom('type');
    let html = '';
    if (m.trashed) {
      html = `<p class="mm-pop-h">${esc(nameOf(m))}</p>`
        + `<button type="button" role="menuitem" data-pop="ctx-restore">${I.undo}<span>恢复这篇</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="ctx-purge" class="is-danger">${I.trash}<span>彻底删除…</span><kbd></kbd></button>`;
    } else {
      const held = shut(m) ? ' disabled' : '';
      html = finderColorBarHtml(m)
        + '<hr>'
        + `<button type="button" role="menuitem" data-pop="ctx-pin">${I.pin}<span>${m.pinned ? '取消置顶' : '置顶'}</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="ctx-move">${I.folder}<span>移到文件夹…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="ctx-tags"${held}>${I.tag}<span>添加 #标签…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="color-names">${I.compose}<span>自定义颜色名称…</span><kbd></kbd></button>`
        + `<hr><button type="button" role="menuitem" data-pop="ctx-trash" class="is-danger">${I.trash}<span>删除这篇</span><kbd></kbd></button>`;
    }
    ed.pop.innerHTML = html;
    ed.pop.classList.remove('is-new');
    ed.scrim.hidden = true;
    ed.popRun = (act, keep) => {
      if (act === 'color-names') { askColorNames(); return; }
      if (act.startsWith('fc:')) {
        toggleMemoColor(m.id, act.slice(3));
        if (keep) refreshPopColorBar(m);
        return;
      }
      if (act === 'ctx-pin') { m.pinned = !m.pinned; touchMeta(m); paintList(); toast(m.pinned ? '已置顶' : '已取消置顶'); return; }
      if (act === 'ctx-restore') { restoreMemo(m.id); return; }
      if (ed.memo !== m) selectMemo(m.id, { keepView: true });
      if (act === 'ctx-move') askMove();
      else if (act === 'ctx-tags') runAct('tags');
      else if (act === 'ctx-trash') runAct('trash');
      else if (act === 'ctx-purge') runAct('purge');
    };
    ed.pop.hidden = false;
    const w = ed.pop.offsetWidth;
    const h = ed.pop.offsetHeight;
    ed.pop.style.left = `${Math.max(8, Math.min(x, window.innerWidth - w - 8))}px`;
    ed.pop.style.top = `${Math.max(8, Math.min(y, window.innerHeight - h - 8))}px`;
  }
  function askColorNames(focusKey = '') {
    dlg(`<form method="dialog" data-cf novalidate>
      <h2>自定义颜色标签名称</h2>
      <p class="tw-hint">参照 macOS 访达，可为 7 种颜色赋予专属含义（如“Prompt”“本周备课”“科研课题”）。设置后在笔记卡片与左侧栏一眼即可识别；留空则显示默认颜色名。</p>
      <div class="mm-cnames-grid">
        ${FINDER_COLORS.map((c) => `<div class="mm-cname-row"><span class="mm-cname-lbl" style="--fc:${c.dot}"><i></i>${c.def}</span><input type="text" maxlength="14" data-cname="${c.key}" value="${esc(colorCustomName(c.key))}" placeholder="默认：${c.def}（如：${c.eg}）" aria-label="${c.def}标签自定义名称"></div>`).join('')}
      </div>
      <div class="tw-actions">
        <button type="submit" class="tw-primary">保存</button>
        <button type="button" class="tw-secondary" data-cname-reset>恢复默认颜色名</button>
        <button type="button" class="tw-secondary" data-dlg-close>取消</button>
      </div>
    </form>`, (d) => {
      const targetIn = (focusKey && $(`[data-cname="${focusKey}"]`, d)) || $('[data-cname]', d);
      if (targetIn) { targetIn.focus(); targetIn.select(); }
      $('[data-cname-reset]', d).addEventListener('click', () => {
        $$('[data-cname]', d).forEach((inp) => { inp.value = ''; });
      });
      $('[data-cf]', d).addEventListener('submit', (ev) => {
        ev.preventDefault();
        const next = {};
        $$('[data-cname]', d).forEach((inp) => { next[inp.dataset.cname] = inp.value; });
        d.close();
        setColorNames(next);
      });
    });
  }
  function openMenu(button, kind, run, words) {
    endIme();
    syncDom('type');
    if (kind === 'todoprio') { openTodoPrioMenu(button, null); return; }
    if (kind === 'color') { if (ed.memo && !ed.memo.trashed) openColorMenu(button, ed.memo.id); return; }
    if ((kind === 'style' || kind === 'insert') && shut(ed.memo)) { if (shutState.pin) shutState.pin.focus(); toast('先输密码打开这一篇。'); return; }
    let html = '';
    if (kind === 'custom') {
      html = String(words || '');
    } else if (kind === 'new') {
      html = `<p class="mm-pop-h">新建笔记</p>${NEW_ITEMS.map(([k, icon, name, line]) => `<button type="button" role="menuitem" data-pop="${k}">${I[icon]}<span><b>${name}</b><small>${line}</small></span></button>`).join('')}`;
      run = (t) => newOfKind(t);
    } else if (kind === 'lock') {
      html = `<p class="mm-pop-h">这一篇上了锁，现在开着</p><button type="button" role="menuitem" data-pop="now">${I.lock}<span>现在锁上</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="change">${I.compose}<span>改密码…</span><kbd></kbd></button><button type="button" role="menuitem" data-pop="remove">${I.unlock}<span>取消上锁…</span><kbd></kbd></button>`;
      run = (t) => {
        const m = ed.memo;
        if (!m || !m.lock || shut(m)) return;
        if (t === 'now') { relock(m.id, 'now'); return; }
        if (!S.backend || !navigator.onLine) { toast('现在没有联网，联网以后再改。'); return; }
        if (t === 'change') askChangeLock(); else askRemoveLock();
      };
    } else if (kind === 'note') {
      html = `<p class="mm-pop-note">${esc(words[0])}${words[1] ? `<small>${esc(words[1])}</small>` : ''}</p>`;
    } else if (kind === 'style') {
      const cur = ed.sel ? blockOf(ed.sel.focus.id) : null;
      const item = (t, label, key, cls = '') => `<button type="button" role="menuitem" data-pop="${t}" class="${cur && cur.t === t ? 'is-on' : ''}"><span></span><span class="${cls}">${label}</span><kbd>${key}</kbd></button>`;
      html = item('h1', '一级标题', `${SHIFT_MOD}T`, 'mm-p1') + item('h2', '二级标题', `${SHIFT_MOD}H`, 'mm-p2') + item('h3', '三级标题', `${SHIFT_MOD}J`, 'mm-p3')
        + item('p', '正文', `${SHIFT_MOD}B`) + '<hr>' + item('todo', '核对清单', `${SHIFT_MOD}L`) + item('ul', '• 项目符号', '- 空格') + item('ol', '1. 编号', '1. 空格');
      run = (t) => { if (ed.readonly) { toast('这篇在“最近删除”里，先恢复才能改。'); return; } setType(t); };
    } else if (kind === 'insert') {
      html = `<button type="button" role="menuitem" data-pop="date">${I.calendar}<span>日期标题…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="class">${I.users}<span>班级标题…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="hr">${I.hr}<span>分隔线</span><kbd>${ed.memo && (ed.memo.kind === 'note' || ed.memo.kind === 'prompt') ? '' : '--- 回车'}</kbd></button><hr>`
        + `<button type="button" role="menuitem" data-pop="week">${I.week}<span>按课表生成备课…</span><kbd></kbd></button>`;
      run = (t) => {
        if (ed.readonly) { toast('这篇在“最近删除”里，先恢复才能改。'); return; }
        if (t === 'date') askDate();
        else if (t === 'class') askClass();
        else if (t === 'hr') { const hr = newBlock('hr'); const after = newBlock(sticky() ? 'todo' : 'p'); insertBlocks([hr, after], { caret: after, replaceEmpty: false }); }
        else if (t === 'week') askWeek();
      };
    } else if (kind === 'more') {
      const m = ed.memo;
      const dis = !m ? ' disabled' : '';
      const held = !m || shut(m) ? ' disabled' : '';   // 锁着的：要看到正文的几项先不能点
      html = (m && !m.trashed ? `${finderColorBarHtml(m)}<hr>` : '')
        + `<button type="button" role="menuitem" data-pop="pin"${dis || (m.trashed ? ' disabled' : '')}>${I.pin}<span>${m && m.pinned ? '取消置顶' : '置顶'}</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="move"${dis || (m.trashed ? ' disabled' : '')}>${I.folder}<span>移到文件夹…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="color-names"${dis || (m && m.trashed ? ' disabled' : '')}>${I.compose}<span>自定义颜色名称…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="tags"${held || (m && m.trashed ? ' disabled' : '')}>${I.tag}<span>标签…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="addtodo"${held || (m && m.trashed ? ' disabled' : '')}>${I.tasks}<span>加入待办事项…</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="versions"${held}>${I.history}<span>旧版本…</span><kbd></kbd></button><hr>`
        + `<p class="mm-pop-h">笔记类型</p>${NEW_ITEMS.map(([k, icon, name]) => `<button type="button" role="menuitemradio" aria-checked="${Boolean(m && !shut(m) && m.kind === k)}" data-pop="kind:${k}" class="${m && !shut(m) && m.kind === k ? 'is-on' : ''}"${held || (m.trashed ? ' disabled' : '')}>${I[icon]}<span>${name}</span><kbd>${m && !shut(m) && m.kind === k ? '✓' : ''}</kbd></button>`).join('')}<hr>`
        + `<button type="button" role="menuitem" data-pop="md"${held}>${I.download}<span>导出 Markdown</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="docx"${held}>${I.download}<span>导出 Word</span><kbd></kbd></button>`
        + `<button type="button" role="menuitem" data-pop="print"${held}>${I.print}<span>打印</span><kbd></kbd></button><hr>`
        + (m && m.trashed ? `<button type="button" role="menuitem" data-pop="restore">${I.undo}<span>恢复这篇</span><kbd></kbd></button><button type="button" role="menuitem" data-pop="purge" class="is-danger">${I.trash}<span>彻底删除</span><kbd></kbd></button>`
          : `<button type="button" role="menuitem" data-pop="trash" class="is-danger"${dis}>${I.trash}<span>删除这篇</span><kbd></kbd></button>`);
      run = (t) => runAct(t);
    }
    ed.pop.innerHTML = html;
    ed.popRun = run;
    ed.pop.classList.toggle('is-new', kind === 'new');
    ed.scrim.hidden = !(kind === 'new' && window.matchMedia('(max-width: 760px)').matches);
    ed.pop.hidden = false;
    const r = button.getBoundingClientRect();
    const w = ed.pop.offsetWidth;
    const h = ed.pop.offsetHeight;
    let left = Math.min(kind === 'new' ? r.right - w : r.left, window.innerWidth - w - 8);
    if (left < 8) left = 8;
    let top = r.bottom + 6;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
    ed.pop.style.left = `${left}px`;
    ed.pop.style.top = `${top}px`;
    const first = $('button:not([disabled])', ed.pop);
    if (first && !matchMedia('(hover: none)').matches) first.focus({ preventScroll: true });
  }
  function closeMenu() {
    if (ed.scrim) ed.scrim.hidden = true;
    if (!ed.pop || ed.pop.hidden) return;
    ed.pop.hidden = true;
    ed.popRun = null;
    if (ed.memo && !ed.readonly && ed.sel && document.activeElement && ed.pop.contains(document.activeElement)) setSel(ed.sel, { scroll: false });
  }
  function folderMenu(button, name) {
    ed.pop.classList.remove('is-new');
    ed.pop.innerHTML = `<button type="button" data-pop="rename">${I.compose}<span>重命名</span><kbd></kbd></button><button type="button" data-pop="delete" class="is-danger">${I.trash}<span>删除文件夹</span><kbd></kbd></button>`;
    ed.popRun = (t) => { if (t === 'rename') askFolderName(name); else deleteFolder(name); };
    ed.pop.hidden = false;
    const r = button.getBoundingClientRect();
    ed.pop.style.left = `${Math.min(r.left, window.innerWidth - 220)}px`;
    ed.pop.style.top = `${r.bottom + 4}px`;
  }
  async function runAct(act, keepMenu = false) {
    const m = ed.memo;
    if (act === 'color-names') { askColorNames(); return; }
    if (act === 'untag' && m && !shut(m)) { m.tag = ''; touch(m); paintNotice(); listSoon(); return; }
    if (!m) return;
    if (act.startsWith('fc:')) {
      toggleMemoColor(m.id, act.slice(3));
      if (keepMenu) refreshPopColorBar(m);
      return;
    }
    if (act.startsWith('kind:')) { changeKind(act.slice(5)); return; }
    if (act === 'stale') { askStale(); return; }
    if (act === 'nostale') {
      const ok = window.ClassLive && window.ClassLive.confirm
        ? await window.ClassLive.confirm({
          eyebrow: '云间笔记 · 同步冲突',
          title: '放弃这份未上传到云端的改动？',
          tone: 'danger',
          icon: 'trash',
          message: '这台电脑上保留的这一份未同步改动将被直接移除，无法找回。',
          cancelText: '先保留',
          okText: '确认放弃',
          okIcon: 'trash',
        })
        : window.confirm('不要这份没传到云端的改动了？\n\n这台电脑上存的这一份会去掉，不能找回。');
      if (!ok) return;
      const s = oldStale(m);
      if (s) m.stale = m.stale.filter((x) => x.iv !== s.iv);
      persist(m);
      paintNotice();
      return;
    }
    if (shut(m) && ['untag', 'tags', 'addtodo', 'versions', 'md', 'docx', 'print'].includes(act)) { if (shutState.pin) shutState.pin.focus(); toast('先输密码打开这一篇。'); return; }
    if (act === 'pin') { m.pinned = !m.pinned; touchMeta(m); paintList(); toast(m.pinned ? '已置顶' : '已取消置顶'); return; }
    if (act === 'move') { askMove(); return; }
    if (act === 'tags') { if (m.trashed) { toast('这篇在“最近删除”里，先恢复才能改。'); return; } if (ed.scroll) ed.scroll.scrollTop = 0; paintTagBar(true); return; }
    if (act === 'addtodo') { askAddTodoFromMemo(); return; }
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
      if (vault.has(id)) relock(id);
      paintFolders();
      paintList();
      setView('list');
      toast('已移到“最近删除”（30天内可以恢复）', { label: '撤销', run: () => restoreMemo(id) });
      return;
    }
    if (act === 'restore') { restoreMemo(m.id); return; }
    if (act === 'purge') {
      const ok = window.ClassLive && window.ClassLive.confirm
        ? await window.ClassLive.confirm({
          eyebrow: '云间笔记 · 彻底删除',
          title: `彻底删除笔记“${nameOf(m)}”？`,
          tone: 'danger',
          icon: 'trash',
          message: '彻底删除后，在“最近删除”里也会清空，无法撤销或找回。',
          cancelText: '先不删除',
          okText: '确认彻底删除',
          okIcon: 'trash',
        })
        : window.confirm(`彻底删除“${nameOf(m)}”？\n\n删除后在“最近删除”里也看不到了，不能撤销。`);
      if (!ok) return;
      m.op = 'purge';
      m.gone = true;
      if (memoColors(m.id).length) {
        S.colors.notes[m.id] = { c: [], at: Date.now() };
        S.colors.dirty = true;
        if (S.store) S.store.setMeta('colors', S.colors).catch(() => {});
      }
      if (vault.has(m.id)) await relock(m.id);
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
    d.onclose = () => { if (d.open) return; d.innerHTML = ''; if (ed.memo && !ed.readonly && ed.sel) setSel(ed.sel, { scroll: false }); };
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
  async function deleteFolder(name) {
    const n = Array.from(S.memos.values()).filter((m) => m.folder === name && !m.gone).length;
    const ok = window.ClassLive && window.ClassLive.confirm
      ? await window.ClassLive.confirm({
        eyebrow: '云间笔记 · 文件夹',
        title: `删除文件夹“${name}”？`,
        tone: 'warn',
        icon: 'trash',
        items: n ? [
          { kind: 'safe', head: `里面的 ${n} 篇笔记不会删除`, body: '这些笔记会自动挪回默认的“笔记”目录中，内容完全保留。' },
        ] : [],
        message: n ? '' : '该文件夹为空，删除后仅移除这个分类标签。',
        cancelText: '先不删除',
        okText: '确认删除文件夹',
      })
      : window.confirm(`删除文件夹“${name}”？${n ? `\n\n里面的${n}篇笔记不会删除，挪回“笔记”。` : ''}`);
    if (!ok) return;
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
    dlg(`<h2>移到文件夹</h2><p class="tw-hint">“${esc(nameOf(m))}”现在在“${esc(folderLabel(m.folder))}”。</p>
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
  function askLink(presetSel = null) {
    if (ed.readonly) return;
    syncDom('type');
    const sel = presetSel || getSel() || ed.sel;
    if (!sel || sel.collapsed) { hint('先选中要加链接的文字。'); return; }
    const saved = sel;
    const [a, bEnd] = ordered(sel);
    const b = blockOf(a.id);
    const cur = b ? (sliceRuns(runsOf(b.h), a.off, a.off + 1)[0] || {}).a || '' : '';
    const linkLabel = b && a.id === bEnd.id ? plain(sliceRuns(runsOf(b.h), a.off, bEnd.off)).trim() : '';
    dlg(`<form method="dialog" data-f novalidate><h2>链接</h2><p class="tw-hint">只认 http、https 开头的网址（和 mailto）。在笔记里直接点击链接即可弹出页内预览窗口（按住 ${IS_MAC ? '⌘' : 'Ctrl'} 点击则直接在新标签页打开）。</p>
      <label>网址<input type="url" placeholder="https://" value="${esc(cur)}" data-url></label><p class="tw-error" data-err></p>
      <div class="tw-actions"><button type="submit" class="tw-primary">${cur ? '保存链接' : '加上链接'}</button>${cur ? '<button type="button" class="tw-secondary" data-preview-link>预览</button><button type="button" class="tw-secondary" data-unlink>去掉链接</button>' : ''}<button type="button" class="tw-secondary" data-dlg-close>取消</button></div></form>`, (d) => {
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
      const pv = $('[data-preview-link]', d);
      if (pv) pv.addEventListener('click', () => {
        let url = input.value.trim();
        if (url && !/^[a-z]+:/i.test(url)) url = `https://${url}`;
        const ok = safeHref(url);
        if (!ok) { $('[data-err]', d).textContent = '请先填写有效的 http:// 或 https:// 网址。'; return; }
        openLinkPreview(ok, { anchorText: linkLabel || ok });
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
    dlg(`<form method="dialog" data-f><h2>插入日期标题</h2><p class="tw-hint">写成一级标题，如“12月15日 · 星期二 · 第15周”。标题旁边的小牌显示教学周和节假日，点它可以换一周，也可以打开“日程”的这一天；“日程”里这一天也会列出这个标题下面的条目。</p>
      <div class="mm-dlg-field"><span class="mm-dlg-lbl">日期</span>${renderDateField({ value: nextClass || ymd(today()), mode: 'block', inputAttr: 'data-date', required: true, label: '选择日期标题的日期' })}</div>
      <div class="mm-quick">${quick.map(([l, k]) => `<button type="button" data-q="${k}">${esc(l)}</button>`).join('')}</div>
      <p class="mm-preview" data-pre></p>
      <div class="tw-actions"><button type="submit" class="tw-primary">插入</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div></form>`, (d) => {
      const input = $('[data-date]', d);
      const pre = () => { const k = input.value; const c = parseDay(k) ? dateChip(k) : null; $('[data-pre]', d).innerHTML = parseDay(k) ? `${esc(dateTitle(k))}<small>${esc(c ? c.text : '')}${ed.blocks.some((b) => b.date === k) ? ' · 这篇里已经有这一天的标题' : ''}</small>` : ''; $$('[data-q]', d).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.q === k))); };
      input.addEventListener('input', pre);
      $$('[data-q]', d).forEach((b) => b.addEventListener('click', () => { setDateFieldValue(input, b.dataset.q); pre(); }));
      pre();
      $('[data-f]', d).addEventListener('submit', (event) => {
        event.preventDefault();
        const key = input.value;
        if (!parseDay(key)) return;
        d.onclose = null;
        d.close();
        if (ed.sel) setSel(ed.sel, { scroll: false });
        const h = newBlock('h1', htmlOf([{ t: dateTitle(key) }]), { date: key });
        const after = newBlock(sticky() ? 'todo' : 'p');
        insertBlocks([h, after], { caret: after, flash: h.id });
      });
    });
  }
  // 插入班级标题：先选班级，再选周（默认“下次上课”；指定了周，标题里写明第几周，小牌写那一周的上课时间）
  function askClass() {
    const p = PL();
    const list = plannerClasses();
    const body = list.length ? list.map((c) => {
      const color = classColor(c);
      const chip = classChip(c.id);
      return `<button type="button" class="mm-class" data-k="${esc(c.id)}" aria-pressed="false" style="--c:${color[0]}"><i></i><div><b>${esc(c.name)}</b><span>${esc(tight([c.courseTitle, c.summary].filter(Boolean).join(' · ')))}</span><span>${esc(chip.text)}</span></div></button>`;
    }).join('') : `<p class="tw-hint">${p ? '课表里还没有本学期的班级。先在顶栏“课表”里给班级填上课时间（新建班级时也可以填），这里就能选了。' : '课表还没有读到，请稍后再试。'}</p>`;
    dlg(`<h2>插入班级标题</h2><p class="tw-hint">先选班级，再选哪一周。写成二级标题（班级 · 课程），颜色跟课程；标题旁边的小牌写上课时间。</p>
      <div class="mm-classes">${body}</div>
      <div class="mm-after" data-after hidden><label>哪一周<select data-week></select></label><p class="mm-preview" data-pre></p></div>
      <div class="tw-actions"><button type="button" class="tw-primary" data-go disabled>插入</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div>`, (d) => {
      let c = null;
      const sel = $('[data-week]', d);
      const week = () => termWeeks().find((x) => x.mon === sel.value) || null;
      const title = () => { const x = week(); return [c.name, c.courseTitle, x ? `第${x.w}周` : ''].filter(Boolean).join(' · '); };
      const pre = () => { const x = week(); $('[data-pre]', d).innerHTML = `${esc(title())}<small>${esc(classChip(c.id, x ? { w: x.w, wm: x.mon } : null).text)}</small>`; };
      const go = () => {
        if (!c) return;
        const x = week();
        const text = title();
        d.onclose = null;
        d.close();
        if (ed.sel) setSel(ed.sel, { scroll: false });
        const h = newBlock('h2', htmlOf([{ t: text }]), { k: String(c.id), ...(x ? { w: x.w, wm: x.mon } : {}) });
        const after = newBlock('todo');
        insertBlocks([h, after], { caret: after, flash: h.id });
      };
      $$('[data-k]', d).forEach((b) => {
        b.addEventListener('click', () => {
          c = classInfo(b.dataset.k);
          $$('[data-k]', d).forEach((y) => y.setAttribute('aria-pressed', String(y === b)));
          const keep = sel.value;
          sel.innerHTML = `<option value="">下次上课</option>${weekOptions(keep, c.id)}`;
          $('[data-after]', d).hidden = false;
          $('[data-go]', d).disabled = false;
          pre();
          $('[data-after]', d).scrollIntoView({ block: 'nearest' });
        });
        b.addEventListener('dblclick', go);
      });
      sel.addEventListener('change', pre);
      $('[data-go]', d).addEventListener('click', go);
    });
  }
  // 点班级标题旁边的小牌：换一周，或者改回“下次上课”；也可以去“日程”看那一天
  function askClassWeek(id) {
    const b = blockOf(id);
    if (!b || !b.k) return;
    const info = classInfo(b.k);
    const name = info ? info.name : textOf(b).split(' · ')[0];
    const chip = classChip(b.k, b);
    if (ed.readonly) { if (chip.key) openPlannerDay(chip.key); return; }
    if (!termWeeks().length) { toast('课表还没有读到，请稍后再试。'); return; }
    dlg(`<form method="dialog" data-f novalidate><h2>${esc(name)}：哪一周</h2><p class="tw-hint">标题旁边的小牌写这个班哪一周的上课时间。选“下次上课”，它会跟着日子往后走。</p>
      <label>哪一周<select data-week><option value="">下次上课</option>${weekOptions(b.w ? b.wm : '', b.k)}</select></label>
      <p class="mm-preview" data-pre></p>
      <div class="tw-actions"><button type="submit" class="tw-primary">改好了</button><button type="button" class="tw-secondary" data-day hidden></button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div></form>`, (d) => {
      const sel = $('[data-week]', d);
      const day = $('[data-day]', d);
      const week = () => termWeeks().find((x) => x.mon === sel.value) || null;
      const pre = () => {
        const x = week();
        const c = classChip(b.k, sel.value ? (x ? { w: x.w, wm: x.mon } : b) : null);
        const off = x ? classWeek(b.k, x.mon).off : [];
        $('[data-pre]', d).innerHTML = `${esc(c.text)}${off.length ? `<small>${esc(off.map(offText).join('、'))}，不上课</small>` : ''}`;
        day.hidden = !c.key;   // 选的这一周第一次上课的日子；没有课就不出这个按钮
        day.dataset.day = c.key || '';
        day.textContent = c.key ? `在“日程”里看${md(parseDay(c.key))}` : '';
      };
      sel.addEventListener('change', pre);
      pre();
      day.addEventListener('click', () => { const key = day.dataset.day; d.onclose = null; d.close(); openPlannerDay(key); });
      $('[data-f]', d).addEventListener('submit', (event) => {
        event.preventDefault();
        const x = week();
        const same = sel.value ? !x || (b.w === x.w && b.wm === x.mon) : !b.w;
        d.onclose = null;
        d.close();
        if (!same) setClassWeek(id, x);
        flash(id);
      });
    });
  }
  // 点日期标题旁边的小牌：换一周（同一周里有好几天的，默认一起换），也可以去“日程”看这一天
  function askDateWeek(id) {
    const b = blockOf(id);
    if (!b || !b.date) return;
    if (ed.readonly || !termWeeks().length) { openPlannerDay(b.date); return; }
    const cur = weekOfDay(b.date);
    const mates = cur ? ed.blocks.filter((y) => y.date && isHead(y.t) && (weekOfDay(y.date) || {}).mon === cur.mon).map((y) => y.id) : [id];
    const many = mates.length > 1;
    dlg(`<form method="dialog" data-f novalidate><h2>换到哪一周</h2><p class="tw-hint">日期换成那一周的同一个星期几，标题里的第几周、下面各班的上课时间跟着换；写好的内容不动。</p>
      <label>哪一周<select data-week>${cur ? '' : '<option value="">请选一周</option>'}${weekOptions(cur ? cur.mon : '')}</select></label>
      ${many ? `<div class="mm-quick"><button type="button" data-all="1" aria-pressed="true">这一周的${mates.length}天一起换</button><button type="button" data-all="" aria-pressed="false">只换${esc(md(parseDay(b.date)))}这一天</button></div>` : ''}
      <div data-pre></div>
      <div class="tw-actions"><button type="submit" class="tw-primary">改好了</button><button type="button" class="tw-secondary" data-day>在“日程”里看${esc(md(parseDay(b.date)))}</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div></form>`, (d) => {
      const sel = $('[data-week]', d);
      let all = many;
      const ids = () => (all ? mates : [id]);
      const week = () => termWeeks().find((x) => x.mon === sel.value) || null;
      const pre = () => {
        const x = week();
        const list = x ? dayMoves(ids(), x) : [];
        const staying = new Set(ed.blocks.filter((y) => y.date && !ids().includes(y.id)).map((y) => y.date));
        $('[data-pre]', d).innerHTML = list.map((m) => {
          const rest = m.heads.filter((c) => !c.on).map((c) => `${(classInfo(c.k) || {}).name || '这个班'}那天${c.off ? `不上课（${c.off}）` : '没有课'}`);
          const note = [m.key === m.old ? '就是现在这一天' : m.heads.length && !rest.length ? '各班照常上课' : '', ...rest, staying.has(m.key) ? '这篇里已经有这一天的标题' : ''].filter(Boolean).join('；');
          return `<p class="mm-preview">${esc(dateTitle(m.key))}${note ? `<small>${esc(note)}</small>` : ''}</p>`;
        }).join('');
      };
      sel.addEventListener('change', pre);
      $$('[data-all]', d).forEach((y) => y.addEventListener('click', () => { all = Boolean(y.dataset.all); $$('[data-all]', d).forEach((z) => z.setAttribute('aria-pressed', String(z === y))); pre(); }));
      pre();
      $('[data-day]', d).addEventListener('click', () => { d.onclose = null; d.close(); openPlannerDay(b.date); });
      $('[data-f]', d).addEventListener('submit', (event) => {
        event.preventDefault();
        const x = week();
        d.onclose = null;
        d.close();
        if (x && (!cur || x.mon !== cur.mon)) { const n = setDayWeek(ids(), x); if (n) toast(`已换到第${x.w}周${n > 1 ? `，一共${n}天` : ''}。要退回，点“撤销”`); }
        flash(id);
      });
    });
  }
  async function askWeek() {
    const p = PL();
    if (!p) { toast('课表还没有读到，请稍后再试。'); return; }
    if (!p.loaded()) { toast('正在读取课表……'); await p.load().catch(() => {}); }
    const t0 = today();
    const weeks = termWeeks();
    const render = (which) => {   // next 下周、this 本周剩下的几天，或者某一周第一天的日期
      const x = weeks.find((y) => y.mon === which);
      const start = which === 'next' ? mondayOf(addDays(t0, 7)) : which === 'this' ? t0 : x.from;
      const end = which === 'next' ? addDays(start, 6) : which === 'this' ? addDays(mondayOf(t0), 6) : x.to;
      const plan = weekPlanRange(start, end);
      const info = p.day(ymd(start));
      const name = x ? `第${x.w}周` : `${which === 'next' ? '下周' : '本周剩下的几天'}${info && info.week ? `（第${info.week}周）` : ''}`;
      return { plan, start, end, html: `<p class="mm-preview">${name}：${md(start)}—${md(end)}<small>${plan.days.length ? `${plan.days.length}个上课日、${plan.sessions}次课` : '这几天课表里没有课（或都放假、停课）'}${plan.skipped.length ? `；${plan.skipped.map((k) => md(parseDay(k))).join('、')}这篇里已经有了，不重复生成` : ''}</small></p>`
        + (plan.days.length ? `<div class="mm-plan">${plan.preview}</div>` : '') };
    };
    let cur = render('next');
    dlg(`<h2>按课表生成备课</h2><p class="tw-hint">每个上课日生成一个一级标题（日期、星期、第几周），当天各班一个二级标题（班级、节次、教室），下面一条空的核对清单。放假、停课、调课、调休补课照课表调整和校历处理。生成的放在这篇里按日期该在的位置。</p>
      <div class="mm-quick"><button type="button" data-w="next" aria-pressed="true">下周</button><button type="button" data-w="this" aria-pressed="false">本周剩下的几天</button></div>
      ${weeks.length ? `<label>或者选一周<select data-week><option value="">——</option>${weekOptions('')}</select></label>` : ''}
      <div data-body>${cur.html}</div>
      <div class="tw-actions"><button type="button" class="tw-primary" data-go${cur.plan.days.length ? '' : ' disabled'}>生成</button><button type="button" class="tw-secondary" data-dlg-close>取消</button></div>`, (d) => {
      const pick = $('[data-week]', d);
      const show = (which) => {
        cur = render(which);
        $('[data-body]', d).innerHTML = cur.html;
        $$('[data-w]', d).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.w === which)));
        if (pick && (which === 'next' || which === 'this')) pick.value = '';
        $('[data-go]', d).disabled = !cur.plan.days.length;
      };
      $$('[data-w]', d).forEach((b) => b.addEventListener('click', () => show(b.dataset.w)));
      if (pick) pick.addEventListener('change', () => show(pick.value || 'next'));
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
  // opts.only＝只要这几个班；opts.fresh＝写进新建的一篇（不看这篇里已经有的日期）。班级标题记着是第几周的
  function weekPlanRange(start, end, opts = {}) {
    const p = PL();
    const weeks = termWeeks();
    const blocks = [];
    const days = [];
    const skipped = [];
    let sessions = 0;
    let preview = '';
    const dates = new Set(opts.fresh ? [] : ed.blocks.filter((b) => b.date).map((b) => b.date));
    const mine = (s) => !opts.only || opts.only.has(String(s.klass));
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const key = ymd(d);
      const info = p ? p.day(key) : null;
      const at = weeks.find((x) => d >= x.from && d <= x.to);
      const list = info ? info.sessions.filter((s) => !s.away && !s.off && mine(s)) : [];
      const offs = info ? info.sessions.filter((s) => s.off && !s.away && mine(s)) : [];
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
        const text = sessionHead(s);
        blocks.push(newBlock('h2', htmlOf([{ t: text }]), s.klass ? { k: String(s.klass), ...(at ? { w: at.w, wm: at.mon } : {}) } : {}));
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
    const d = dlg(`<h2>旧版本 · ${esc(nameOf(m))}</h2><p class="tw-hint">云端为每篇留最近20个旧版本（同一篇10分钟内最多留一份）。两台设备同时改同一篇时以最新改动的版本为准，没采用的那一份、被盖掉的那一份也在这里。点一个先看看，“恢复这一版”以后现在的内容也会先留一份，可以再换回来。</p>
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
          const key = vault.get(m.id);
          const one1 = one(await (key ? S.backend.rpc('ck_memo_open', { p_id: m.id, p_code: key.code, p_version: Number(b.dataset.v) }) : S.backend.rpc('ck_memo_versions', { p_id: m.id, p_version: Number(b.dataset.v) })));
          if (!alive() || shut(m)) return;
          if (one1.status !== 'ok') throw new Error('这一版已经不在了');
          picked = one1.version;
          const vTags = cleanTags(picked.body && picked.body.tags);
          const vTagLine = vTags.length ? `<div style="margin-bottom:8px;font-size:12px;color:var(--mm-accent)">标签：${vTags.map((t) => `#${esc(t)}`).join(' ')}</div>` : '';
          $('[data-view]', d).innerHTML = vTagLine + versionHtml(cleanBlocks(picked.body && picked.body.blocks));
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
      commit('restore', blocks, null, { focus: false, mk: cleanKind(picked.body && picked.body.kind), mt: cleanTags(picked.body && picked.body.tags) });
      paintFolders();
      paintList();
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
      if (b.t === 'todo') return `<div class="${b.c ? 'mm-v-done' : ''}">${b.c ? '☑' : '☐'} ${esc(todoBadgePrefix(b))}${text}</div>`;
      if (b.t === 'ul') return `<div>• ${text}</div>`;
      if (b.t === 'ol') return `<div>· ${text}</div>`;
      return `<div>${text || '&nbsp;'}</div>`;
    }).join('');
  }

  // ---------------- 导出、打印 ----------------
  const fileStem = (m) => `云间笔记_${(m.title || '新笔记').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40)}_${ymd(today()).replace(/-/g, '')}`;
  function mdInline(runs) {
    return runs.map((r) => {
      let s = r.t.replace(/([\\`*_[\]])/g, '\\$1').replace(/~~/g, '\\~\\~');
      if (r.m) s = `==${s}==`;
      if (r.s) s = `~~${s}~~`;
      if (r.u) s = `<u>${s}</u>`;
      if (r.i) s = `*${s}*`;
      if (r.b) s = `**${s}**`;
      if (r.a) s = `[${s}](${r.a})`;
      return s;
    }).join('');
  }
  function toMarkdown(m) {
    const lines = [];
    const tagLine = m.tags && m.tags.length ? `> 标签：${m.tags.map((t) => `#${t}`).join(' ')}` : '';
    let tagInserted = false;
    let n = 0;
    m.blocks.forEach((b, i) => {
      n = b.t === 'ol' ? (i > 0 && m.blocks[i - 1].t === 'ol' ? n + 1 : 1) : 0;
      if (i === 0 && !isHead(b.t) && tagLine) { lines.push(tagLine, ''); tagInserted = true; }
      if (b.t === 'hr') { lines.push('', '---', ''); return; }
      const parts = mdInline(runsOf(b.h)).split('\n');
      const cont = (indent) => parts.slice(1).map((l) => `${indent}${l}`);
      if (isHead(b.t)) {
        lines.push('', `${'#'.repeat(levelOf(b.t))} ${parts.join(' ')}`, '');
        if (i === 0 && tagLine && !tagInserted) { lines.push(tagLine, ''); tagInserted = true; }
        return;
      }
      if (b.t === 'todo') { lines.push(`- [${b.c ? 'x' : ' '}] ${todoBadgePrefix(b)}${parts[0]}`, ...cont('  ')); return; }
      if (b.t === 'ul') { lines.push(`- ${parts[0]}`, ...cont('  ')); return; }
      if (b.t === 'ol') { lines.push(`${n}. ${parts[0]}`, ...cont('   ')); return; }
      lines.push(parts.join('  \n'), '');
    });
    if (tagLine && !tagInserted) lines.unshift(tagLine, '');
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
      const props = (font) => `<w:rPr>${font}${r.b || base.bold ? '<w:b/><w:bCs/>' : ''}${r.i ? '<w:i/><w:iCs/>' : ''}${r.s ? '<w:strike/>' : ''}${r.a ? '<w:color w:val="1F5A50"/>' : base.color ? `<w:color w:val="${base.color}"/>` : ''}`
        + `<w:sz w:val="${base.size || 24}"/><w:szCs w:val="${base.size || 24}"/>${r.m ? '<w:highlight w:val="yellow"/>' : ''}${r.a || r.u ? '<w:u w:val="single"/>' : ''}</w:rPr>`;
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
    const tagPart = m.tags && m.tags.length ? ` · 标签：${m.tags.map((t) => `#${t}`).join(' ')}` : '';
    let body = O.para(m.title || '云间笔记', 'title');
    body += O.para(`云间笔记${m.folder ? ` · ${m.folder}` : ''}${tagPart} · 导出时间：${stamp()}`, 'subtitle');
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
      if (b.t === 'todo') {
        const pInfo = b.pr ? TODO_PRIOS[b.pr] : null;
        const badge = todoBadgePrefix(b);
        const leadColor = b.c ? '6D6259' : pInfo ? pInfo.wordHex : b.pin ? 'A87A2A' : '';
        const leadXml = wordRuns(O, [{ t: `${b.c ? '☑ ' : '☐ '}${badge}` }], { color: leadColor, bold: Boolean(!b.c && (pInfo || b.pin)) });
        const nl = plain(runs).indexOf('\n');
        const bodyXml = nl >= 0
          ? wordRuns(O, sliceRuns(runs, 0, nl), { color: b.c ? '6D6259' : '', bold: !b.c })
            + wordRuns(O, sliceRuns(runs, nl, Infinity), { color: b.c ? '6D6259' : '5C5147', size: 22 })
          : wordRuns(O, runs, { color: b.c ? '6D6259' : '' });
        body += wordPara(leadXml + bodyXml, { indent: hang });
        return;
      }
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
    const tagPart = m.tags && m.tags.length ? ` · 标签：${m.tags.map((t) => `#${esc(t)}`).join(' ')}` : '';
    box.innerHTML = `<h1>${esc(m.title || '云间笔记')}</h1><p class="mm-p-meta">云间笔记${m.folder ? ` · ${esc(m.folder)}` : ''}${tagPart} · 打印时间：${stamp()}</p>`
      + m.blocks.map((b, i) => {
        n = b.t === 'ol' ? (i > 0 && m.blocks[i - 1].t === 'ol' ? n + 1 : 1) : 0;
        if (b.t === 'hr') return '<hr>';
        const inner = htmlOf(runsOf(b.h));
        if (i === 0 && isHead(b.t) && textOf(b).trim() === (m.title || '').trim()) return '';
        if (isHead(b.t)) return `<p class="mm-p-${b.t}">${inner}</p>`;
        if (b.t === 'todo') {
          const pInfo = b.pr ? TODO_PRIOS[b.pr] : null;
          const badge = b.pin || pInfo ? `<strong style="color:${pInfo ? pInfo.color : '#a87a2a'}">${esc(todoBadgePrefix(b))}</strong>` : '';
          const rList = runsOf(b.h);
          const nl = plain(rList).indexOf('\n');
          const todoInner = nl >= 0
            ? `<strong>${htmlOf(sliceRuns(rList, 0, nl))}</strong><br><span style="font-size:10.5pt;color:#555">${htmlOf(sliceRuns(rList, nl + 1, Infinity))}</span>`
            : inner;
          return `<p class="mm-p-item${b.c ? ' mm-p-done' : ''}">${b.c ? '☑' : '☐'} ${badge}${todoInner}</p>`;
        }
        if (b.t === 'ul') return `<p class="mm-p-item">• ${inner}</p>`;
        if (b.t === 'ol') return `<p class="mm-p-item">${n}. ${inner}</p>`;
        return `<p>${inner || '&nbsp;'}</p>`;
      }).join('');
    document.body.classList.add('mm-printing');
    const done = () => { document.body.classList.remove('mm-printing'); window.removeEventListener('afterprint', done); box.innerHTML = ''; };   // 印完就从页面上拿掉
    window.addEventListener('afterprint', done);
    setTimeout(() => { window.print(); setTimeout(done, 1500); }, 50);
  }

  // ---------------- “日程”某一天：笔记里这一天的条目 ----------------
  function dayItems(key) {
    const out = [];
    liveMemos().filter((m) => !m.lock).forEach((m) => {   // 上了锁的（开着的也是）不往“日程”里列
      m.blocks.forEach((b, i) => {
        if (!isHead(b.t) || b.date !== key) return;
        const end = sectionEnd(m.blocks, i);
        const items = m.blocks.slice(i + 1, end).filter((x) => x.t !== 'hr' && textOf(x).trim()).map((x) => ({ id: x.id, t: x.t, c: Boolean(x.c), text: `${todoBadgePrefix(x)}${textOf(x).replace(/\n+/g, ' ')}`.slice(0, 160) }));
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
        const tdCk = event.target.closest('[data-memo-tdck]');
        if (tdCk) { toggleTodoItem(tdCk.dataset.memoTdck); renderPlannerDay(side, box.dataset.day || key); return; }
        const tdGo = event.target.closest('[data-memo-todos]');
        if (tdGo) { openEntry({ todos: tdGo.dataset.memoTodos || 'all' }); return; }
        const go = event.target.closest('[data-memo-goto]');
        if (go) { const [memo, block] = go.dataset.memoGoto.split('|'); openEntry({ memo, block }); return; }
        const add = event.target.closest('[data-memo-newday]');
        if (add) openEntry({ day: add.dataset.memoNewday });
      });
    }
    box.dataset.day = key;
    if (!S.loaded) { box.innerHTML = `<h3>${I.notes}云间笔记<small>正在读取……</small></h3>`; return; }
    const list = dayItems(key);
    const dueTodos = S.todos.items.filter((x) => x.due === key).sort((a, b) => (a.done - b.done) || (b.star - a.star) || (b.created - a.created));
    const MAX = 10;
    const todoSec = dueTodos.length
      ? `<div class="pl-memo-note"><button type="button" class="pl-memo-head" data-memo-todos="all">待办事项（当天到期 ${dueTodos.length} 项）</button><ul>${dueTodos.slice(0, MAX).map((it) => `<li class="is-todo${it.done ? ' is-done' : ''}"><button type="button" data-memo-tdck="${esc(it.id)}" title="点击切换完成状态"><i aria-hidden="true"></i><span>${it.star ? '★ ' : ''}${esc(it.text)}${it.tag ? ` #${esc(it.tag)}` : ''}</span></button></li>`).join('')}</ul></div>`
      : '';
    box.innerHTML = `<h3>${I.notes}云间笔记<small>${list.length || dueTodos.length ? '当天待办与日期标题条目' : '这一天'}</small></h3>`
      + todoSec
      + (list.length ? list.map((g) => `<div class="pl-memo-note"><button type="button" class="pl-memo-head" data-memo-goto="${esc(g.memo)}|${esc(g.head)}">《${esc(g.title)}》${esc(g.headText)}</button>
          ${g.items.length ? `<ul>${g.items.slice(0, MAX).map((it) => `<li class="${it.t === 'todo' ? `is-todo${it.c ? ' is-done' : ''}` : isHead(it.t) ? 'is-h' : ''}"><button type="button" data-memo-goto="${esc(g.memo)}|${esc(it.id)}">${it.t === 'todo' ? '<i aria-hidden="true"></i>' : ''}<span>${esc(it.text)}</span></button></li>`).join('')}</ul>${g.items.length > MAX ? `<p class="pl-memo-more">还有${g.items.length - MAX}条</p>` : ''}` : '<p class="pl-memo-more">标题下面还没有写东西。</p>'}</div>`).join('')
        : `${dueTodos.length ? '' : '<p class="pl-quiet">云间笔记里还没有这一天的标题。</p>'}<button type="button" class="pl-memo-new" data-memo-newday="${esc(key)}">在云间笔记里记这一天</button>`);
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
    const cand = liveMemos().filter((m) => !m.lock && m.blocks.some((b) => b.date)).sort((a, b) => b.edited - a.edited)[0];
    const h = newBlock('h1', htmlOf([{ t: dateTitle(key) }]), { date: key });
    const after = newBlock('todo');
    if (!cand) { newMemo({ kind: 'class', blocks: [newBlock('h1', htmlOf([{ t: '备课与备忘' }])), h, after] }); setSel(caretAt(point(after.id, 0))); flash(h.id); return; }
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
    if (!S.loaded) return { notes: 0, today: 0, todosOpen: 0, loaded: false };
    const key = ymd(today());
    const notes = liveMemos().length;
    let open = 0;
    liveMemos().filter((m) => !m.lock).forEach((m) => m.blocks.forEach((b, i) => {
      if (!isHead(b.t) || b.date !== key) return;
      const end = sectionEnd(m.blocks, i);
      open += m.blocks.slice(i + 1, end).filter((x) => x.t === 'todo' && !x.c && textOf(x).trim()).length;
    }));
    const tc = todoCounts();
    return { notes, today: open + tc.todayAndOverdue, todosOpen: tc.open, loaded: true };
  }
  function paintSummary() {
    const s = summary();
    const parts = [];
    if (s.notes) parts.push(`共${s.notes}篇`);
    if (s.todosOpen) parts.push(`待办${s.todosOpen}项`);
    if (s.today) parts.push(`今日待勾${s.today}项`);
    const text = !s.loaded ? '记 prompt、待办事项、标签与备课笔记' : parts.length ? parts.join(' · ') : '还没有笔记，点开新建一篇';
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
      if (q.get('todos')) opts.todos = q.get('todos');
      if (q.get('tag')) opts.tag = q.get('tag');
      if (opts.memo || opts.block || opts.day || opts.todos || opts.tag) history.replaceState(history.state, '', `${location.pathname}?memo=1${location.hash}`);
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
      if (opts.todos) {
        S.ui.folder = '*todos';
        S.ui.q = '';
        $('[data-mm-q]', ed.view).value = '';
        if (typeof opts.todos === 'string' && TD_VIEWS.some((v) => v[0] === opts.todos)) S.ui.tdFilter = opts.todos;
        saveUi();
        paintFolders();
        paintList();
        setView('editor');
        return;
      }
      if (opts.tag) filterByTag(opts.tag, false);
      if (!opts.memo && S.ui.folder === '*todos') {
        paintFolders();
        paintList();
        setView(window.matchMedia('(max-width: 760px)').matches ? 'list' : 'editor');
        return;
      }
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
      if (ed.memo) { endIme(); syncDom('type'); }
      memoClip = null;
      try { localStorage.removeItem(CLIP_KEY); } catch (error) { /* 忽略 */ }
      await relockAll('leave');
      await flushWrite();
      if (S.backend && navigator.onLine) await Promise.race([push(), new Promise((r) => setTimeout(r, 4000))]);
      if (!S.store) return;
      for (const m of Array.from(S.memos.values())) if (!m.dirty && !m.op && !m.md && m.ver && !(m.stale && m.stale.length)) await dropRow(m);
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
  window.addEventListener('pagehide', () => { backupNow(); if (S.unwritten.size) flushWrite(); if (anyPending()) push(); if (vault.size && ed.view) ed.view.classList.add('is-veil'); });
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
      canonOf, fitKind, sticky, newOfKind, changeKind, termWeeks, classWeek, setClassWeek, finishComp, storable, cleanBlocks,
      cleanTag, cleanTags, allNoteTags, addTagToMemo, removeTagFromMemo, filterByTag, clearTagFilter: clearAllFilters,
      FINDER_COLORS, memoColors, setMemoColors, toggleMemoColor, setColorNames, filterByColor, clearColorFilter, mergeColorsData,
      TODO_PRIOS, cleanPrio, toggleTodoBlockPin, setTodoBlockPrio, toggleTodoTargetsPin, openTodoPrioMenu,
      addTodoItem, toggleTodoItem, starTodoItem, updateTodoItem, deleteTodoItem, clearCompletedTodos, noteChecklistItems, mergeTodosData,
      lock: { opened: () => Array.from(vault.keys()), shut: (id) => shut(S.memos.get(id)), idle: (ms) => { lockIdle = ms; }, hurry: (ms) => { lockWait = ms; }, check: checkIdle, relock, relockAll, unlock: (id, code) => unlockMemo(S.memos.get(id), code),
        set: (id, code) => setLock(S.memos.get(id), code), change: (id, code, next) => changeLock(S.memos.get(id), code, next), remove: (id, code) => removeLock(S.memos.get(id), code),
        reset: (id, next) => resetLock(S.memos.get(id), next), recover: (id, code) => recoverStale(S.memos.get(id), code), rounds: pbRounds, gcm: AES, b64, unb64 },
      history: () => { const h = ed.memo ? histories.get(ed.memo.id) : null; return h ? { undo: h.undo.length, redo: h.redo.length } : { undo: 0, redo: 0 }; },
    },
  };
})();
