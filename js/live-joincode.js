/* 班级启用码与新班级的“学生入口”（教师工作台，2026-12-09 阶段 377）。
 * 老师：“……还是加入‘班级启用码’吧。这学期的班级不用输了，以后新建的班级有让学生输入班级启用码的环节。”
 *   “按照这套设置，以后新建的班级，课堂码是不是就可以取消了？现有的保留不变。”
 * 班级分两类：
 *   老班级（这学期已有的，join_code 为空）：一切照旧——课堂码、加入链接、二维码、凭课堂码申请旁听；这里什么都不画。
 *   新班级（以后新建的，自动带 6 位启用码，去掉容易看错的 0 O 1 I L Q）：没有课堂码，只有班级启用码。学生用姓名、学号、口令登录以后，
 *     在“我的课堂”里给这个班输一次启用码（只输一次）。启用码是必需的，只能“更换”（旧码立即失效，已启用的同学不受影响），不能关。
 * 这里画三处（只对新班级）：
 *   · “选择班级”班级卡片下面一行：启用码、复制、投屏显示、更换（ClassJoinCode.cardRow，live-teacher.js 在卡片里调用）；
 *   · “我的课堂”标题旁班级标签后面一个小标签，点开是设置框（ClassJoinCode.chip）；
 *   · 课堂卡片上原来课堂码那一块换成“学生入口”：大字显示本班启用码，复制学生入口链接（/?room=课堂编号）、学生入口二维码、
 *     投屏显示启用码、更换启用码（ClassJoinCode.roomBlock；live-teacher.js 的加入链接、二维码、二维码图片也问这里要链接和码）。
 *   发布课堂的对话框里“生成课堂码”的说法，新班级换成相应说法（看对话框打开，不改 live-teacher.js）。
 * 后台：老师读班级表时一起读到 join_code；更换用 ck_class_join_code_rotate(p_class)（只有教师账号能用）。
 */
(function () {
  'use strict';
  const config = window.CLASS_LIVE_CONFIG;
  if (!config || !window.ClassLive) return;
  let backend = null;
  const api = () => {
    if (!backend) backend = window.ClassLive.create(config);
    return backend;
  };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="3.8"/><path d="m10.8 12.3 8.2-8.2M16.5 6.5l2.5 2.5M14.3 8.7l2 2"/></svg>';
  const LINK_ICO = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
  const known = new Map();   // 班级编号 → 班级（live-teacher.js 的同一个对象；更换班级码以后就地改 join_code）
  let current = null;        // “我的课堂”现在显示的班级（chip 画的那个）
  let lastRoom = null;       // 课堂卡片现在显示的课堂
  const codeOf = (klass) => String((klass && klass.join_code) || '').trim();
  const isNew = (klass) => Boolean(codeOf(klass));
  const classLink = (klass) => `${location.origin}/?cc=${encodeURIComponent(codeOf(klass))}`;
  const roomLink = (room) => `${location.origin}/?room=${encodeURIComponent(room.id)}`;
  const style = document.createElement('style');
  style.textContent = `
  .tw-class-grid > .tw-class-item { display: flex; flex-direction: column; }
  .tw-class-grid > .tw-class-item > .tw-pick { flex: 1 1 auto; height: auto; }
  .tw-jc-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 7px; margin-top: 8px; padding: 9px 12px; border: 1px solid rgba(35,101,95,.35); border-radius: 12px; background: #f1f8f5; font-size: 13px; line-height: 1.4; }
  .tw-jc-label { display: inline-flex; align-items: center; gap: 5px; color: #1f5a50; font-weight: 700; }
  .tw-jc-code { font: 800 16.5px/1.2 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: .13em; color: #173f39; margin-right: 2px; }
  .tw-jc-btn { display: inline-flex; align-items: center; gap: 4px; padding: 3px 10px; border: 1px solid rgba(35,101,95,.35); border-radius: 999px; background: #fff; color: #1f5a50; font: 700 12.5px/1.4 inherit; cursor: pointer; transition: background .15s ease, border-color .15s ease; }
  .tw-jc-btn:hover { background: #e4efeb; }
  .tw-jc-btn.is-primary { border-color: #23655f; background: #23655f; color: #fff; }
  .tw-jc-btn.is-primary:hover { border-color: #1a4f4a; background: #1a4f4a; }
  .tw-jc-btn[disabled] { opacity: .55; cursor: default; }
  .tw-jc-msg { flex-basis: 100%; color: #a4492d; font-weight: 700; }
  .tw-jc-msg:empty { display: none; }
  .tw-jc-msg.is-good { color: #1f5a50; }
  .tw-jc-chip { display: inline-flex; align-items: center; gap: 6px; margin-left: 8px; padding: 4px 12px 4px 9px; border: 1px solid rgba(35,101,95,.35); border-radius: 999px;
    background: #f1f8f5; color: #1f5a50; font: 700 14px/1.3 inherit; vertical-align: middle; cursor: pointer; }
  .tw-jc-chip b { font: 800 15px/1.2 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: .12em; }
  .tw-jc-chip:hover { filter: brightness(.97); }
  .tw-jc-dialog { width: min(480px, calc(100vw - 32px)); padding: 0; border: 0; border-radius: 16px; box-shadow: 0 24px 60px rgba(32,28,24,.28); color: #201c18; }
  .tw-jc-dialog::backdrop { background: rgba(32,28,24,.45); }
  .tw-jc-dialog > div { padding: 20px 22px 18px; }
  .tw-jc-dialog h3 { margin: 0 0 6px; font: 800 20px/1.35 "Songti SC", STSong, SimSun, serif; }
  .tw-jc-dialog p { margin: 6px 0 0; color: #6d6259; font-size: 13.5px; line-height: 1.65; }
  .tw-jc-dialog .tw-jc-row { margin-top: 14px; }
  .tw-jc-dialog footer { display: flex; justify-content: flex-end; margin-top: 14px; }
  .tw-room-code .tw-jc-extra[hidden] { display: none; }
  /* 2026-12-11 阶段 387：新班级课堂卡片上的“旁听用课堂码”（本班同学用不着，旁听的同学每堂课凭它进这一堂课） */
  .tw-room-code .tw-jc-audit { margin: 10px 0 0; padding-top: 9px; border-top: 1px dashed rgba(255,255,255,.28); font-size: 13px; line-height: 1.6; }
  .tw-room-code .tw-jc-audit b { display: inline; margin: 0 0 0 6px; font: 800 17px/1.2 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: .14em; text-shadow: none; }
  .tw-room-code .tw-jc-audit span { display: block; opacity: .78; font-size: 12.5px; }
  .tw-room-code .tw-jc-audit[hidden] { display: none; }
  .tw-room-code.is-new-class b[data-room-code] { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; }
  .tw-jc-screen { position: fixed; inset: 0; z-index: 2147483000; display: grid; place-items: center; padding: 4vh 4vw; background: radial-gradient(circle at 50% 35%, #1f4f49, #0f2a27 70%); color: #fffdf8; text-align: center; }
  .tw-jc-screen h2 { margin: 0; font: 800 clamp(22px, 3.2vw, 40px)/1.35 "Songti SC", STSong, SimSun, serif; letter-spacing: .06em; }
  .tw-jc-screen .tw-jc-big { margin: 3vh 0; font: 900 clamp(64px, 14vw, 220px)/1 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: .16em; color: #ffe9a8; text-shadow: 0 6px 30px rgba(0,0,0,.35); }
  .tw-jc-screen p { margin: 0 auto; max-width: 900px; color: #d7eee8; font-size: clamp(15px, 1.8vw, 24px); line-height: 1.7; }
  .tw-jc-screen button { position: fixed; top: 18px; right: 18px; padding: 8px 16px; border: 1px solid rgba(255,255,255,.4); border-radius: 999px; background: rgba(255,255,255,.12); color: #fff; font: 700 15px/1.2 inherit; cursor: pointer; }`;
  document.head.appendChild(style);

  function controls(klass) {
    const id = esc(klass.id);
    return `<span class="tw-jc-label">${KEY}班级码</span><b class="tw-jc-code">${esc(codeOf(klass))}</b>
      <button type="button" class="tw-jc-btn is-primary" data-jc="copy-link" data-jc-id="${id}" title="复制带班级码的学生加入链接，可直接转发至班级群">${LINK_ICO}复制链接</button>
      <button type="button" class="tw-jc-btn" data-jc="copy" data-jc-id="${id}" title="仅复制 6 位班级码">复制码</button>
      <button type="button" class="tw-jc-btn" data-jc="screen" data-jc-id="${id}">投屏</button>
      <button type="button" class="tw-jc-btn" data-jc="rotate" data-jc-id="${id}" title="班级码外传时使用：旧码与旧链接立即失效，已加入本班的同学不受影响">更换</button>
      <span class="tw-jc-msg" data-jc-msg="${id}" role="status"></span>`;
  }
  // “选择班级”卡片下面一行（在卡片按钮外面，点它不会进入班级）；老班级不画
  function cardRow(klass) {
    if (!klass || klass.id == null || !isNew(klass)) return '';
    known.set(String(klass.id), klass);
    return `<div class="tw-jc-row" data-jc-row="${esc(klass.id)}">${controls(klass)}</div>`;
  }
  // “我的课堂”标题旁班级标签后面的小标签，点开是设置框；老班级不画
  // “我的课堂”标题下的说明（模板里写的是“发布新课堂码”）：新班级去掉“码”字的说法；老班级照原文
  const caption = Array.from(document.querySelectorAll('p.tw-hint')).find((el) => /并发布新课堂码/.test(el.innerHTML));
  const captionHtml = caption ? caption.innerHTML : '';
  function chip(klass) {
    current = klass || null;
    if (caption) {
      // 2026-12-10 阶段 385：重写以前记下说明里单位的现值（live-teacher.js 按课程填的“章节／案例／单元”），重写以后填回去——原来会被冲回模板里的“章节”
      const word = (caption.querySelector('[data-unit-label]') || {}).textContent || '';
      caption.innerHTML = isNew(klass) ? captionHtml.replace('并发布新课堂码；学生只能进入', '并发布新课堂（新班级没有课堂码，学生登录后在“我的课堂”里进入）；学生只能进入') : captionHtml;
      if (word) caption.querySelectorAll('[data-unit-label]').forEach((el) => { el.textContent = word; });
    }
    if (!klass || klass.id == null || !isNew(klass)) return '';
    known.set(String(klass.id), klass);
    return `<button type="button" class="tw-jc-chip" data-jc="open" data-jc-id="${esc(klass.id)}" title="班级码：复制带码链接、复制码、投屏、更换">${KEY}班级码 <b>${esc(codeOf(klass))}</b></button>`;
  }

  // ---------- 课堂卡片：新班级把课堂码那一块换成“学生入口” ----------
  const DEFAULT = { copy: '复制加入链接', qr: '扫码登录（二维码）' };
  function roomBlock(klass, room) {
    lastRoom = room || null;
    const box = document.querySelector('.tw-room-code');
    if (!box || !room) return;
    if (klass) known.set(String(klass.id), klass);
    let extra = box.querySelector('.tw-jc-extra');
    if (!extra) {
      extra = document.createElement('span');
      extra.className = 'tw-jc-extra';
      extra.style.display = 'contents';
      extra.innerHTML = `<button type="button" class="tw-ghost" data-jc="copy-link" data-jc-room>复制班级码链接</button>
        <button type="button" class="tw-ghost" data-jc="screen" data-jc-room>投屏显示班级码</button>
        <button type="button" class="tw-ghost" data-jc="rotate" data-jc-room title="班级码外传时使用：旧码立即失效，已经加入的同学不受影响">更换班级码</button>`;
      box.appendChild(extra);
    }
    const fresh = isNew(klass);
    box.classList.toggle('is-new-class', fresh);
    // 2026-12-11 阶段 387：新班级的课堂在后台照样有课堂码，本班同学用不着；旁听的同学每堂课凭它进这一堂课——小字写在这一块最下面（老班级上面大字就是课堂码）
    let audit = box.querySelector('.tw-jc-audit');
    if (!audit) {
      audit = document.createElement('p');
      audit.className = 'tw-jc-audit';
      box.appendChild(audit);
    }
    audit.hidden = !(fresh && room.code);
    audit.innerHTML = fresh && room.code ? `旁听用课堂码<b>${esc(room.code)}</b><span>旁听的同学每堂课在“我的课堂”里输一次，只能看这一堂课；本班同学不用输。</span>` : '';
    const line = document.querySelector('.tw-qr-codeline');   // 二维码框里大字前面的说法
    if (line && line.firstChild && line.firstChild.nodeType === 3) line.firstChild.textContent = fresh ? '班级码 ' : '课堂码 ';
    extra.hidden = !fresh;
    extra.querySelectorAll('[data-jc]').forEach((button) => { button.dataset.jcId = klass ? String(klass.id) : ''; });
    const copy = box.querySelector('[data-copy-link]');
    const qr = box.querySelector('[data-show-qr]');
    if (copy) copy.textContent = fresh ? '复制学生入口链接' : DEFAULT.copy;
    if (qr) qr.textContent = fresh ? '学生入口二维码' : DEFAULT.qr;
    if (!fresh) return;   // 老班级：live-teacher.js 照旧画课堂码
    box.querySelector('[data-room-code-label]').textContent = room.is_current
      ? '班级码（学生首次用新设备加入本班时输入，或直接点老师转发的班级码链接）' : '班级码（这是历史课堂：学生在“我的课堂”的往期课堂里查看）';
    box.querySelector('[data-room-code]').textContent = codeOf(klass);
    const rotate = box.querySelector('[data-rotate-code]');
    if (rotate) rotate.hidden = true;
    const link = document.querySelector('[data-room-link]');
    if (link) link.value = roomLink(room);
  }
  // 加入链接、二维码、二维码图片用的链接和码：新班级给学生入口（/?room=课堂编号）和班级码；老班级返回空，照旧用课堂码
  function entry(klass, room) {
    if (!isNew(klass) || !room) return null;
    return { link: roomLink(room), label: '班级码', code: codeOf(klass) };
  }

  // ---------- 发布课堂的对话框：新班级不说“生成课堂码” ----------
  const publish = document.querySelector('[data-publish-dialog]');
  if (publish) {
    const submit = publish.querySelector('button[type="submit"]');
    const hints = Array.from(publish.querySelectorAll('[data-publish-hint] li, [data-publish-exam-hint] li'));
    const original = new Map(hints.map((li) => [li, li.innerHTML]));
    const submitText = submit ? submit.textContent : '';
    new MutationObserver(() => {
      if (!publish.open) return;
      const fresh = isNew(current);
      if (submit) submit.textContent = fresh ? '发布' : submitText;
      hints.forEach((li) => {
        const html = original.get(li);
        li.innerHTML = !fresh ? html : html
          .replace('学生用它的课堂码只能进来查看，不能递交、发弹幕，也不计修为（不想让学生再查看，就在课堂卡片上“更换课堂码”）',
            '学生在“我的课堂”的往期课堂里只能查看，不能递交、发弹幕，也不计修为')
          .replace('或在课堂码右上角打开“学生可进入”', '或在课堂卡片右上角打开“学生可进入”')
          .replace('发布后生成课堂码，学生在首页用它登录、写好后递交', '发布后学生登录，在“我的课堂”里进入、写好后递交');
      });
    }).observe(publish, { attributes: true, attributeFilter: ['open'] });
  }

  // ---------- 更换、复制、投屏 ----------
  function repaint(klass) {
    document.querySelectorAll(`[data-jc-row="${CSS.escape(String(klass.id))}"]`).forEach((row) => { row.innerHTML = controls(klass); });
    document.querySelectorAll(`.tw-jc-chip[data-jc-id="${CSS.escape(String(klass.id))}"]`).forEach((old) => { old.outerHTML = chip(klass); });
    if (lastRoom && String(lastRoom.class_id) === String(klass.id)) roomBlock(klass, lastRoom);
  }
  const say = (id, text, good) => document.querySelectorAll(`[data-jc-msg="${CSS.escape(String(id))}"]`).forEach((box) => { box.textContent = text || ''; box.classList.toggle('is-good', Boolean(good)); });
  const roomStatus = (text) => { const box = document.querySelector('[data-room-action-status]'); if (box) box.textContent = text || ''; };
  async function rotate(klass) {
    say(klass.id, '正在更换……', true);
    try {
      let res = await api().rpc('ck_class_join_code_rotate', { p_class: Number(klass.id) || klass.id });
      if (Array.isArray(res)) res = res[0];
      if (!res || res.status !== 'ok' || !res.join_code) throw new Error('后台没有返回新的启用码');
      klass.join_code = res.join_code;
      repaint(klass);
      say(klass.id, `已更换，新的班级码是 ${res.join_code}。`, true);
      roomStatus(`已更换班级码：${res.join_code}`);
    } catch (problem) {
      console.error(problem);
      const text = /ck_class_join_code_rotate|function|42883|PGRST202/i.test(String(problem && problem.message))
        ? '后台还没有“班级码”函数：请先执行最新数据库迁移脚本。' : `没有更换成功：${(problem && problem.message) || problem}`;
      say(klass.id, text);
      roomStatus(text);
    }
  }
  function screen(klass) {
    const code = codeOf(klass);
    if (!code) return;
    const layer = document.createElement('div');
    layer.className = 'tw-jc-screen';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-label', '班级码');
    layer.innerHTML = `<div><h2>${esc(klass.name)} · 班级码</h2><div class="tw-jc-big">${esc(code)}</div>
      <p>新设备加入本班：在登录页填姓名、学号，输入这个班级码并设 4 位个人新密码（也可直接打开老师转发的带班级码链接）；常用信任设备登录后输一次班级码即可加入。</p></div>
      <button type="button">关闭</button>`;
    const close = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); layer.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    layer.querySelector('button').addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(layer);
    if (layer.requestFullscreen) layer.requestFullscreen().catch(() => {});
  }
  let dialog = null;
  function openDialog(klass) {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'tw-jc-dialog';
      document.body.appendChild(dialog);
      dialog.addEventListener('click', (event) => { if (event.target === dialog || event.target.closest('[data-jc-close]')) dialog.close(); });
    }
    dialog.innerHTML = `<div><h3>班级码 · ${esc(klass.name)}</h3>
      <p>点“复制链接”可把带班级码的登录链接直接转发到班级群；学生在新设备上输入姓名、学号、班级码并设置 4 位新密码即可加入本班（防止班级外人员冒领），以前用过的常用信任设备可直接登录。
      班级码外传时可随时“更换”：旧码与旧链接立即失效，已加入的同学不受影响。</p>
      <div class="tw-jc-row" data-jc-row="${esc(klass.id)}">${controls(klass)}</div>
      <footer><button type="button" class="tw-secondary" data-jc-close>关闭</button></footer></div>`;
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
  }
  document.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-jc]');
    if (!target) return;
    const klass = known.get(String(target.dataset.jcId));
    if (!klass) return;
    event.preventDefault();
    event.stopPropagation();
    const act = target.dataset.jc;
    if (act === 'open') openDialog(klass);
    else if (act === 'screen') screen(klass);
    else if (act === 'copy-link') {
      const url = classLink(klass);
      try {
        await navigator.clipboard.writeText(url);
        say(klass.id, '已复制带班级码的链接，可直接转发给本班学生。', true);
        roomStatus(`已复制带班级码的登录链接：${url}`);
      } catch (problem) {
        say(klass.id, `请手动复制链接：${url}`);
      }
    } else if (act === 'copy') {
      try { await navigator.clipboard.writeText(codeOf(klass)); say(klass.id, '已复制班级码。', true); } catch (problem) { say(klass.id, `复制不了，请手动抄下：${codeOf(klass)}`); }
    } else if (act === 'rotate') {
      const ok = window.ClassLive && window.ClassLive.confirm
        ? await window.ClassLive.confirm({
          eyebrow: '班级码 · 更换',
          title: `更换“${klass.name}”的班级码？`,
          tone: 'warn',
          icon: 'lock',
          items: [
            { kind: 'fold', head: `旧班级码 ${codeOf(klass)} 与旧链接立即失效`, body: '还没加入本班的同学需要使用新生成的班级码或新链接。' },
            { kind: 'safe', head: '已加入同学不受影响', body: '已经加入本班的同学照常进入课堂，无需重复输入。' },
          ],
          cancelText: '先不更换',
          okText: '确认更换班级码',
        })
        : window.confirm(`更换“${klass.name}”的班级码？\n\n旧码 ${codeOf(klass)} 与旧链接立即失效；已经加入的同学不受影响，还没加入的同学要用新码。`);
      if (!ok) return;
      rotate(klass);
    }
  }, true);
  window.ClassJoinCode = { cardRow, chip, roomBlock, entry, isNew, open: openDialog };
})();
