/* 课堂备注（教师工作台“我的课堂”；2026-12-09 阶段 375）
 * 老师：“教师控制台，在每个章节的登录码那个卡片上，右上角增加一个备注按钮，点击进去可以记录教师对于本堂课的感想，可以改进的地方等等。”
 *   · 入口：每张课堂小卡片的右上角（垃圾桶左边），和当前课堂大卡片课堂码上面的“备注”。写过备注的课堂，按钮变金色、带条数。
 *   · 一堂课一天一条：点开就是今天的这一条，接着写；以前写的按时间排在下面（新的在前），点“修改”就地改。
 *     上面可以切到“本班全部课堂”：本班各堂课的备注按时间排在一起看（删掉的课堂，备注也还在这里）。
 *   · 保存：停笔一秒自动保存——先存在这台电脑上（localStorage，键 teacher:room-note:课程），再存到云端，换电脑也能看到。
 *     云端用阶段 371 的教师备注表 ck_teacher_notes（函数 ck_tnote_save／ck_tnote_list，只有教师账号能读写），不用新的 SQL：
 *     页面名一律写 room00，题号写“课堂编号:日期”（如 3005:20261209），题目名写“班级 · 课堂名 · 章节”。
 *     同一条在两台电脑上都改过，以后改的为准（后台按改动时刻判断）。删除课堂、清空备注都不删云端的那一条（清空＝存一条空的）。
 *   · 导出：正在看的这些（这堂课／本班全部课堂）存成文本（.txt）或 Word，按时间从早到晚。
 *   · 学生看不到：只有工作台加载本脚本，后台函数也只认教师账号。投屏页每道题下面的“教师备注”（live-tnotes.js）与这里互不相干。
 * 用法（live-teacher.js）：const notes = ClassRoomNotes.create({ backend, course, courseTitle, rooms, klass, label })；
 *   notes.load() 读云端；notes.button(room) 小卡片上的按钮；notes.big(按钮, room) 大卡片上的按钮；notes.leave() 退出登录前调用。点按钮由本脚本自己处理。
 */
(function () {
  'use strict';
  const UNIT = 'room00';
  const MAX = 4000;
  const ITEM = /^(\d{1,18}):(\d{8})$/;
  const PEN = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const one = (value) => (Array.isArray(value) ? value[0] : value) || {};
  const missing = (problem) => /PGRST202|42883|Could not find the function|未知的后台函数/.test(String((problem && problem.message) || problem));
  const denied = (problem) => /42501|只有教师|permission/.test(String((problem && problem.message) || problem));
  const beijing = (ms) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date(ms));
  const dayKey = (ms) => beijing(ms).replace(/-/g, '');
  const todayKey = () => dayKey(Date.now());
  const clock = (ms) => new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
  const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  // “20261209” → 12月9日 周三（不是今年的带上年份；long＝总带年份）
  function dayText(key, long) {
    const iso = `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}`;
    const week = WEEK[new Date(`${iso}T12:00:00+08:00`).getUTCDay()] || '';
    return `${long || key.slice(0, 4) !== todayKey().slice(0, 4) ? `${key.slice(0, 4)}年` : ''}${Number(key.slice(4, 6))}月${Number(key.slice(6, 8))}日 ${week}`;
  }

  function create({ backend, course, courseTitle, rooms, klass, label }) {
    // ---------- 本机 ----------
    const KEY = `teacher:room-note:${course}`;
    const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (error) { return {}; } };
    const merge = (a, b) => { const out = { ...a }; Object.keys(b).forEach((item) => { if (!out[item] || Number(b[item].at) >= Number(out[item].at)) out[item] = b[item]; }); return out; };
    let book = read();      // { “课堂编号:日期”: { t 文字, at 改动时刻, s 已存到云端, title } }
    const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (error) { /* 存不下：只在本次打开有效 */ } };
    const textOf = (item) => String((book[item] && book[item].t) || '');
    const written = (item) => Boolean(textOf(item).trim());
    const partsOf = (item) => { const m = ITEM.exec(item); return m ? { room: m[1], day: m[2] } : null; };
    const roomOf = (id) => (rooms() || []).find((x) => String(x.id) === String(id)) || null;
    const className = () => String((klass() || {}).name || '');
    const nameOf = (x) => { const text = label(x) || ''; return text && text !== x.name && !text.startsWith(`${x.name} `) ? `${x.name} · ${text}` : text || x.name; };
    const titleOf = (x) => `${className()} · ${nameOf(x)}`.slice(0, 160);
    // 一条备注属于哪堂课：课堂还在就用现在的名字，删掉了用当时记下的
    const whereOf = (item) => { const x = roomOf(partsOf(item).room); return x ? nameOf(x) : `${String(book[item].title || '').replace(`${className()} · `, '') || '某堂课'}（课堂已删除）`; };
    const byRoom = (id) => Object.keys(book).filter((item) => { const p = partsOf(item); return p && p.room === String(id) && written(item); });
    // 本班：本班现有的课堂；删掉的课堂按当时记下的班级名认
    const byClass = () => Object.keys(book).filter((item) => { const p = partsOf(item); return p && written(item) && (roomOf(p.room) || String(book[item].title || '').startsWith(`${className()} · `)); });
    const newest = (list) => list.slice().sort((a, b) => (partsOf(a).day === partsOf(b).day ? (Number(book[b].at) || 0) - (Number(book[a].at) || 0) : partsOf(a).day < partsOf(b).day ? 1 : -1));

    // ---------- 云端 ----------
    let cloud = 'wait';     // wait 正在连、ok 已连上、login 没登录、nosql 后台没有这项功能、error 连不上
    let syncedAt = 0;
    let timer = 0;
    let syncing = false;
    const dirty = () => Object.keys(book).filter((item) => book[item] && !book[item].s && partsOf(item));
    const adopt = (note) => { book[note.item] = { t: String(note.body || ''), at: Number(note.at) || Date.now(), s: 1, title: note.title || (book[note.item] && book[note.item].title) || '' }; };
    const fail = (problem) => {
      cloud = missing(problem) ? 'nosql' : denied(problem) ? 'login' : 'error';
      if (cloud === 'error') console.warn('[课堂备注] 没有连上云端', problem);
    };
    function later(ms = 1000) { clearTimeout(timer); timer = setTimeout(push, ms); }
    async function push() {
      clearTimeout(timer);
      if (syncing || cloud === 'nosql') return;
      syncing = true;
      try {
        for (const item of dirty()) {
          const e = book[item];
          const res = one(await backend.rpc('ck_tnote_save', { p_course: course, p_unit: UNIT, p_item: item, p_title: String(e.title || '').slice(0, 160), p_seq: 0, p_body: String(e.t || ''), p_at: Number(e.at) || Date.now() }));
          const now = book[item];
          if (res.status === 'ok') {
            if (now && now.at === e.at) {
              now.s = 1;
              if (res.note && Number(res.note.at) < now.at) now.at = Number(res.note.at);   // 这台电脑的钟快了：以后台记下的时刻为准，免得以后把别处改的当成旧的
            }
          }
          else if (res.status === 'stale' && res.note && now && now.at === e.at) {
            // 云端那一条的改动时刻更晚（另一台电脑改过，或两台电脑的钟差几分钟）：正在这里写着的，以这里的为准再存一次；没在写的，换成云端那一条
            if (typing === item) now.at = Math.max(Date.now(), Number(res.note.at) + 1);
            else { adopt(res.note); refill(item); }
          }
          cloud = 'ok';
          syncedAt = Date.now();
        }
        keep();
      } catch (problem) { fail(problem); } finally { syncing = false; }
      paintState();
      if (cloud === 'ok' && dirty().length) later(400);   // 存的时候又写了几个字
      else if (cloud === 'error') later(8000);            // 网络不好：过一会儿再试
    }
    async function load() {
      try {
        const res = one(await backend.rpc('ck_tnote_list', { p_course: course, p_unit: UNIT }));
        const remote = new Map((Array.isArray(res.notes) ? res.notes : []).filter((n) => partsOf(n.item)).map((n) => [n.item, n]));
        remote.forEach((note, item) => { if (!book[item] || Number(note.at) > Number(book[item].at)) { adopt(note); refill(item); } });   // 云端的比本机新
        Object.keys(book).forEach((item) => { if (book[item] && book[item].s && !remote.has(item)) book[item].s = 0; });                  // 云端没有这一条：补存
        cloud = 'ok';
        syncedAt = Date.now();
        keep();
      } catch (problem) { fail(problem); }
      paint();
      if (cloud === 'ok' && dirty().length) push();
    }

    // ---------- 按钮 ----------
    const inner = (n) => `${PEN}<span>备注</span>${n ? `<b>${n}</b>` : ''}`;
    const tip = (n) => (n ? `课堂备注：已写 ${n} 条，点开看、接着写（只有老师看得到）` : '课堂备注：记下这堂课的感想、可以改进的地方（只有老师看得到）');
    const button = (x) => { const n = byRoom(x.id).length; return `<button type="button" class="tw-note-btn${n ? ' has-note' : ''}" data-room-note="${esc(x.id)}" title="${esc(tip(n))}" aria-label="课堂备注：${esc(x.name)}">${inner(n)}</button>`; };
    function paintButtons() {
      document.querySelectorAll('[data-room-note]').forEach((el) => {
        const n = byRoom(el.dataset.roomNote).length;
        el.classList.toggle('has-note', n > 0);
        el.title = tip(n);
        el.innerHTML = inner(n);
      });
    }
    function big(el, x) {
      if (!el) return;
      el.hidden = !x;
      if (x) { el.dataset.roomNote = x.id; paintButtons(); }
    }
    document.addEventListener('click', (event) => {
      const el = event.target.closest && event.target.closest('[data-room-note]');
      const x = el && roomOf(el.dataset.roomNote);
      if (x) openDialog(x);
    });

    // ---------- 对话框 ----------
    let dialog = null;
    let room = null;        // 从哪张课堂卡片点进来的
    let mine = '';          // 今天的这一条（点开时定下，写到半夜也还是这一条）
    let scope = 'room';     // room 这堂课 / class 本班全部课堂
    let opened = '';        // 历史里点了“修改”的那一条
    let typing = '';        // 光标正在哪一条里
    const $ = (selector) => dialog.querySelector(selector);
    const itemOf = (area) => (!area ? '' : area.hasAttribute('data-rn-today') ? mine : area.dataset.rnArea || '');
    function build() {
      dialog = document.createElement('dialog');
      dialog.className = 'tw-dialog tw-rn';
      dialog.setAttribute('aria-label', '课堂备注');
      dialog.innerHTML = `<div class="tw-rn-head"><div><h2>课堂备注</h2><p data-rn-sub></p></div><button type="button" class="tw-qr-x" data-rn-close aria-label="关闭">×</button></div>
        <div class="tw-rn-tabs" role="tablist" aria-label="看哪些备注"><button type="button" role="tab" data-rn-scope="room"></button><button type="button" role="tab" data-rn-scope="class"></button></div>
        <label class="tw-rn-write" data-rn-write><span data-rn-day></span><textarea rows="6" maxlength="${MAX}" data-rn-today placeholder="这堂课上得怎么样、学生的反应、哪里可以改进、下次想怎么讲……"></textarea></label>
        <p class="tw-rn-state" data-rn-state role="status"></p>
        <div class="tw-rn-list" data-rn-list></div>
        <div class="tw-actions tw-rn-acts"><button type="button" class="tw-secondary" data-rn-export="txt">导出文字</button><button type="button" class="tw-secondary" data-rn-export="docx">导出 Word</button><button type="button" class="tw-primary" data-rn-close>写好了</button></div>`;
      document.body.appendChild(dialog);
      ['keydown', 'keyup', 'keypress'].forEach((type) => dialog.addEventListener(type, (event) => event.stopPropagation()));
      dialog.addEventListener('focusin', (event) => { typing = itemOf(event.target.closest('textarea')); });
      dialog.addEventListener('input', (event) => { const item = itemOf(event.target.closest('textarea')); if (item) write(item, event.target.value); });
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog || event.target.closest('[data-rn-close]')) { closeDialog(); return; }
        const tab = event.target.closest('[data-rn-scope]');
        if (tab) { scope = tab.dataset.rnScope; opened = ''; render(); return; }
        const edit = event.target.closest('[data-rn-edit]');
        if (edit) {
          opened = opened === edit.dataset.rnEdit ? '' : edit.dataset.rnEdit;
          renderList();
          const area = $('[data-rn-area]');
          if (area) { area.focus(); area.setSelectionRange(area.value.length, area.value.length); }
          return;
        }
        const out = event.target.closest('[data-rn-export]');
        if (out) exportNotes(out.dataset.rnExport);
      });
      dialog.addEventListener('close', after);
    }
    function after() { opened = ''; typing = ''; paintButtons(); if (dirty().length) push(); }
    function closeDialog() { if (typeof dialog.close === 'function') dialog.close(); else { dialog.removeAttribute('open'); after(); } }
    function openDialog(x) {
      if (!dialog) build();
      room = x;
      mine = `${x.id}:${todayKey()}`;
      scope = 'room';
      opened = '';
      book = merge(read(), book);
      const area = $('[data-rn-today]');
      area.value = textOf(mine);
      render();
      if (typeof dialog.showModal === 'function') { if (!dialog.open) dialog.showModal(); } else dialog.setAttribute('open', '');
      area.focus();
      area.setSelectionRange(area.value.length, area.value.length);
      load();   // 打开时再读一次云端（另一台电脑上可能刚写过）
    }
    function write(item, text) {
      const x = roomOf(partsOf(item).room);
      book[item] = { t: String(text || '').slice(0, MAX), at: Date.now(), s: 0, title: x ? titleOf(x) : (book[item] && book[item].title) || '' };
      keep();
      paintState();
      paintTabs();
      later();
    }
    function paintTabs() {
      const n = byRoom(room.id).length;
      const m = byClass().length;
      const texts = { room: `这堂课${n ? `（${n}）` : ''}`, class: `本班全部课堂${m ? `（${m}）` : ''}` };
      dialog.querySelectorAll('[data-rn-scope]').forEach((tab) => { tab.textContent = texts[tab.dataset.rnScope]; tab.setAttribute('aria-selected', String(tab.dataset.rnScope === scope)); });
      dialog.querySelectorAll('[data-rn-export]').forEach((el) => { el.disabled = scope === 'room' ? !n : !m; });
    }
    function paintState() {
      if (!dialog) return;
      const el = $('[data-rn-state]');
      el.textContent = cloud === 'nosql' ? '只存在这台电脑上：云端还没开通教师备注（后台还没执行 tools/cloudbase-pg-20261204-试讲复原与教师备注.sql）。'
        : cloud === 'login' ? '只存在这台电脑上：没有登录教师账号。重新登录工作台以后，会自动存到云端。'
          : cloud === 'error' ? '已存在这台电脑上；暂时连不上云端，过一会儿自动再存。'
            : dirty().length ? '正在保存……'
              : `停笔后自动保存，只有老师看得到${syncedAt ? `（已存到云端 ${clock(syncedAt)}，换电脑也能看到）` : ''}。`;
      el.classList.toggle('is-warn', ['nosql', 'login', 'error'].includes(cloud));
    }
    function renderList() {
      const list = newest(scope === 'room' ? byRoom(room.id).filter((item) => item !== mine) : byClass());
      if (opened && !list.includes(opened)) list.unshift(opened);   // 正改着的这一条被清空了：先留着，收起以后才不显示
      const row = (item) => {
        const p = partsOf(item);
        const at = Number((book[item] || {}).at) || 0;
        const when = at ? `${dayKey(at) === p.day ? '' : `${dayText(dayKey(at))} `}${clock(at)}` : '';
        return `<article class="tw-rn-item${opened === item ? ' is-open' : ''}"><header><b>${esc(dayText(p.day))}${p.day === todayKey() ? '（今天）' : ''}</b>${scope === 'class' ? `<span>${esc(whereOf(item))}</span>` : ''}`
          + `<small>${when ? `${esc(when)} 写` : ''}</small><button type="button" data-rn-edit="${esc(item)}">${opened === item ? '收起' : '修改'}</button></header>`
          + (opened === item ? `<textarea rows="5" maxlength="${MAX}" data-rn-area="${esc(item)}" aria-label="修改${esc(dayText(p.day))}的备注">${esc(textOf(item))}</textarea>` : `<p>${esc(textOf(item).trim())}</p>`) + '</article>';
      };
      $('[data-rn-list]').innerHTML = list.length ? `${scope === 'room' ? '<h3>以前写的（新的在前）</h3>' : ''}${list.map(row).join('')}` : scope === 'room' ? '' : '<p class="tw-rn-none">本班还没有写课堂备注。</p>';
    }
    function render() {
      $('[data-rn-sub]').textContent = `${className()} · ${nameOf(room)} · 课堂码 ${room.code}`;
      $('[data-rn-day]').textContent = `今天 · ${dayText(mine.split(':')[1])}`;
      $('[data-rn-write]').hidden = scope !== 'room';
      paintTabs();
      renderList();
      paintState();
    }
    // 本机的一条换成了云端的（另一台电脑后来改过）：开着的输入框跟着换
    function refill(item) {
      if (!dialog || !room) return;
      const area = item === mine ? $('[data-rn-today]') : Array.from(dialog.querySelectorAll('[data-rn-area]')).find((el) => el.dataset.rnArea === item);
      if (area && area.value !== textOf(item)) area.value = textOf(item);
    }
    function paint() {
      paintButtons();
      if (!dialog || !dialog.open || !room) return;
      paintTabs();
      if (!dialog.querySelector('[data-rn-area]')) renderList();   // 正在改历史里的一条时不重画
      paintState();
    }

    // ---------- 导出 ----------
    const safe = (text) => String(text || '').replace(/[\\/:*?"<>|\s·]+/g, '_').slice(0, 40);
    function exportNotes(kind) {
      const O = window.ClassLive && window.ClassLive.office;
      const list = newest(scope === 'room' ? byRoom(room.id) : byClass()).reverse();   // 从早到晚
      if (!list.length || !O) return;
      const head = `${courseTitle} · ${className()} · ${scope === 'room' ? nameOf(room) : '全部课堂'}`;
      const when = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
      const file = `课堂备注_${safe(courseTitle)}_${safe(className())}_${scope === 'room' ? safe(room.name) : '全部课堂'}_${todayKey()}`;
      const line = (item) => `${dayText(partsOf(item).day, true)}　${whereOf(item)}`;
      if (kind === 'txt') {
        const lines = [`课堂备注 · ${head}`, `导出时间：${when}　共 ${list.length} 条`, ''];
        list.forEach((item) => { lines.push(`【${line(item)}】`, textOf(item).trim().replace(/\r?\n/g, '\r\n'), ''); });
        O.save(new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/plain;charset=utf-8' }), `${file}.txt`);
        return;
      }
      let body = O.para('课堂备注', 'title') + O.para(head, 'subtitle') + O.para(`导出时间：${when}　共 ${list.length} 条`, 'note');
      list.forEach((item) => {
        body += O.para(line(item), 'h');
        textOf(item).trim().split(/\r?\n/).forEach((text) => { body += O.para(text, 'body'); });
      });
      O.save(O.docx(body), `${file}.docx`);
    }

    // ---------- 退出登录 ----------
    // 没存上的再存一次（最多等 2.5 秒）；已经存到云端的从这台电脑上清掉——教室里的电脑是大家共用的——下次登录再从云端读。还没存上的留着
    async function leave() {
      if (dirty().length) await Promise.race([push(), new Promise((done) => { setTimeout(done, 2500); })]);
      Object.keys(book).forEach((item) => { if (!book[item] || book[item].s) delete book[item]; });
      if (Object.keys(book).length) keep();
      else try { localStorage.removeItem(KEY); } catch (error) { /* 忽略 */ }
    }

    // ---------- 别的标签页改了、切走或关掉页面 ----------
    window.addEventListener('storage', (event) => { if (event.key === KEY) { book = merge(read(), book); paint(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden && dirty().length) push(); });
    window.addEventListener('pagehide', () => { if (dirty().length) push(); });
    return { load, open: openDialog, button, big, leave, count: (id) => byRoom(id).length };
  }
  window.ClassRoomNotes = { create };
})();
