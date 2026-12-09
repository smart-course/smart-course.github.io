/* 云间灵田 · 静修里的“考试计划”：大面板（阶段 374，2026-12-09）
 * 三页：复习计划（按天排，拖动或点开来改）、考试安排（上传安排表、粘贴文字、手动添加，标熟不熟）、导出与设置（日历文件、图片、文字、换设备、清空）。
 * 外框是静修自己的面板（focus-ui.js 的 SpiritFocusPanels），这里只画里面；数据和规则在 exam-core.js，识别在 exam-import.js（用到才加载）。
 * 只读写这台设备上的存档，不联网。
 */
(function (global) {
  'use strict';
  const document = global.document;
  let box = null, outer = null, api = null, C = null, off = null, view = { name: '' }, drag = null, job = null, openItem = '', showPast = false, showOver = false, stash = null;
  const $ = (selector, node) => (node || box).querySelector(selector);
  const $$ = (selector, node) => Array.from((node || box).querySelectorAll(selector));
  const esc = value => api.esc(value);
  const ICON = {
    upload: '<path d="M12 15.5V4.5m-4.6 4.3L12 4.2l4.6 4.6M4.5 16v3.5h15V16"/>', paste: '<rect x="5" y="4.5" width="14" height="16" rx="2.5"/><path d="M9 4.5V3h6v1.5M8.5 10h7M8.5 13.5h7M8.5 17h4"/>',
    pen: '<path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19 4 20Z"/><path d="m14.5 6 3.5 3.5"/>', photo: '<rect x="3" y="6.5" width="18" height="13" rx="3"/><path d="M8.5 6.5 10 4h4l1.5 2.5"/><circle cx="12" cy="13" r="3.4"/>',
    file: '<path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4M9 12h6M9 15.5h6"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.4 2"/>', place: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15 12 21 12 21Z"/><circle cx="12" cy="10" r="2.4"/>',
    plus: '<path d="M12 5.5v13M5.5 12h13"/>', back: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>', cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 2.8v4M16 2.8v4M3.5 10h17"/>', image: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4.5 17.5 5-4.5 3.5 3 3-2.5 4 3.5"/>',
    text: '<path d="M5 6h14M5 10.5h14M5 15h9"/>', move: '<rect x="3" y="4" width="11" height="16" rx="2.5"/><path d="M17 9l3.5 3-3.5 3M11 12h9"/>', trash: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7"/>', shield: '<path d="M12 3.5 5 6v5.5c0 4.2 2.8 7.2 7 9 4.2-1.8 7-4.8 7-9V6Z"/><path d="m9 12 2.2 2.2L15.2 10"/>',
    grip: '<path d="M9 6.5h.01M15 6.5h.01M9 12h.01M15 12h.01M9 17.5h.01M15 17.5h.01" stroke-width="2.6"/>', gear: '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>', again: '<path d="M4 9a8.5 8.5 0 1 1 1 8.5M4 4v5h5"/>',
  };
  const icon = (name, size) => api.icon(ICON[name] || api.ICONS[name] || '', size);
  const button = (what, label, kind = 'secondary', extra = '') => `<button type="button" class="fx-button fx-button-${kind}" data-fe="${what}" ${extra}>${label}</button>`;
  const now = () => api.now();
  const S = () => api.state;
  const day = () => C.studyDay(now());
  const hours = min => (min < 60 ? `${min} 分钟` : min % 60 ? `${Math.floor(min / 60)} 小时 ${min % 60} 分` : `${min / 60} 小时`);
  const color = e => C.COLORS[e.color % C.COLORS.length];
  const dateName = iso => { const n = C.dayNo(iso) - C.dayNo(day()); return n === 0 ? '今天' : n === 1 ? '明天' : n === 2 ? '后天' : ''; };
  const planned = () => S().items.some(it => !it.gone);

  // ========== 画面 ==========
  const TABS = [['plan', '复习计划'], ['exams', '考试安排'], ['more', '导出与设置']];
  function go(name, extra = {}) {
    view = { name, ...extra };
    render();
    box.scrollTop = 0;
  }
  const home = () => go(S().exams.length ? (planned() ? 'plan' : 'exams') : 'exams');
  const frame = () => (box && box.closest('.fx-panel')) || box;
  const sign = node => (node && node.dataset && box.contains(node) ? ['fe', 'id', 'n', 'tab', 'date'].map(k => node.dataset[k] || '').join('/') : '');
  function render() {
    if (!box) return;
    const keep = box.scrollTop, tab = TABS.some(([id]) => id === view.name), active = document.activeElement, inside = box.contains(active), mark = sign(active);
    const body = { plan: planView, exams: examsView, more: moreView, setup: setupView, edit: editView, upload: uploadView, paste: pasteView, review: reviewView, additem: addItemView, text: textView, picture: pictureView }[view.name] || examsView;
    const warn = api.storageOk ? '' : '<p class="fe-warnbar">这个浏览器不让网页保存东西（可能是无痕模式），关掉这一页计划就没了。</p>';
    const empty = !S().exams.length && !S().items.length;
    box.innerHTML = `<div class="fe-root" data-view="${view.name}">${warn}${tab && !empty ? `<nav class="fx-room-tabs fe-tabs" aria-label="考试计划">${TABS.map(([id, label]) => `<button type="button" data-fe="tab" data-tab="${id}" aria-pressed="${view.name === id}">${label}</button>`).join('')}</nav>` : ''}${empty && tab ? welcomeView() : body()}</div>`;
    box.scrollTop = keep;
    if (inside) {   // 重画以后焦点还留在面板里（Esc、Tab 照常用）
      const again = mark.length > 4 ? $$('[data-fe]').find(n => sign(n) === mark) : null;
      (again || frame()).focus({ preventScroll: true });
    }
    if (view.name === 'review') reviewCount();
  }
  const back = (title, note = '') => `<header class="fe-head"><button type="button" class="fe-back" data-fe="back" aria-label="返回">${icon('back', 20)}</button><div><h3>${title}</h3>${note ? `<p>${note}</p>` : ''}</div></header>`;

  // ---------- 头一次打开 ----------
  const WAYS = [['upload', 'upload', '上传安排表', '照片、截图、Excel、Word'], ['paste', 'paste', '粘贴文字', '从教务系统、微信里复制'], ['new', 'pen', '手动添加', '一门一门填']];
  const FILES = '.xlsx,.xlsm,.xls,.docx,.doc,.csv,.txt,.htm,.html,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  // 电脑上点“上传安排表”直接选文件（图片、Excel、Word 一起）；手机上先到上传页，分“拍照或选图片”“选 Excel、Word”两个钮——手机浏览器对几种类型混在一起支持得不好
  const pc = () => !!(global.matchMedia && global.matchMedia('(pointer: fine)').matches);
  const ways = big => `<div class="fe-ways${big ? ' is-big' : ''}">${WAYS.map(([what, symbol, label, note], i) => {
    const inner = `<span>${icon(symbol, big ? 26 : 20)}</span><b>${label}</b><small>${note}</small>`, kind = `fe-way${i === 0 ? ' is-main' : ''}`;
    return what === 'upload' && pc() ? `<label class="${kind}">${inner}<input type="file" accept="image/*,${FILES}" multiple data-fe-file class="fe-file" aria-label="${label}：${note}"></label>` : `<button type="button" class="${kind}" data-fe="${what}">${inner}</button>`;
  }).join('')}</div>`;
  function welcomeView() {
    return `<section class="fe-welcome"><div class="fe-welcome-art" style="background-image:url('${esc(api.art('focus/assets/room-library-v87.webp'))}')"><div><span class="fx-eyebrow">考试不慌，一天一点</span><h3>把考试安排交给它，复习计划自动排好</h3></div></div>
      <p class="fe-lead">拍一张考试安排表，或者选一份 Excel、Word，课程、时间、地点就认出来了。再选每天复习多久，就排好每一天复习哪一门、复习多久。</p>
      ${ways(true)}${pc() ? '<p class="fe-foot">也可以把文件拖进这个窗口，或者直接粘贴截图。</p>' : ''}
      <ol class="fe-three"><li><b>录入考试</b><span>上传、粘贴或手填</span></li><li><b>选时间</b><span>每天多久、哪几天歇</span></li><li><b>照着静修</b><span>学完自动打勾</span></li></ol>
      ${privacy()}<p class="fe-foot">另一台设备上已经排过？在那里“导出与设置 → 换设备”复制计划码，${`<button type="button" class="fe-link" data-fe="paste">粘贴到这里</button>`}。</p></section>`;
  }
  const privacy = more => `<p class="fe-privacy">${icon('shield', 18)}<span>考试信息只存在这台设备的浏览器里，不上传；图片和文件也只在这台设备上识别。${more ? '从计划里开始静修时，课程名会写进“立愿”，和自己写立愿一样，同一间雅室的同学看得到。' : ''}</span></p>`;

  // ---------- 考试安排 ----------
  function levelPick(e) {
    return `<div class="fe-level" role="radiogroup" aria-label="${esc(e.course)}熟不熟">${[3, 2, 1].map(n => `<button type="button" role="radio" aria-checked="${e.level === n}" data-fe="level" data-id="${esc(e.id)}" data-n="${n}" title="${C.LEVELS[n].long}">${C.LEVELS[n].name}</button>`).join('')}</div>`;
  }
  function leaf(iso, c) { return `<div class="fe-leafbig" style="--c:${c}"><small>${Number(iso.slice(5, 7))}月</small><b>${Number(iso.slice(8))}</b><span>${C.weekName(iso)}</span></div>`; }
  function examCard(e) {
    const t = C.countdown(e, now()), same = S().exams.filter(x => x.date === e.date && !C.isOver(x, now())).length > 1;
    const list = S().items.filter(it => it.exam === e.id && !it.gone), done = list.filter(it => it.done).length;
    return `<article class="fe-exam${t.over ? ' is-over' : ''}" style="--c:${color(e)}">${leaf(e.date, color(e))}<div class="fe-exam-body"><h4>${esc(e.course)}</h4>
      <p class="fe-exam-when">${C.timeText(e) ? `<span>${icon('clock', 16)}${esc(C.timeText(e))}</span>` : ''}${e.place ? `<span>${icon('place', 16)}${esc(e.place)}</span>` : ''}${e.note ? `<span class="fe-exam-note">${esc(e.note)}</span>` : ''}</p>
      <p class="fe-exam-tags"><em class="${t.days <= 3 && !t.over ? 'is-soon' : ''}">${esc(t.text)}</em>${same && !t.over ? '<em class="is-same">同一天有几门</em>' : ''}${list.length ? `<em class="is-quiet">复习 ${done}/${list.length} 次</em>` : ''}</p></div>
      <div class="fe-exam-side">${t.over ? '' : `<span class="fe-exam-level"><small>熟不熟</small>${levelPick(e)}</span>`}<button type="button" class="fe-mini" data-fe="edit" data-id="${esc(e.id)}">${icon('pen', 16)}改</button></div></article>`;
  }
  function examsView() {
    const t = now(), list = C.upcoming(S(), t), over = S().exams.filter(e => C.isOver(e, t)).sort(C.bySoon);
    return `<section class="fe-exams">${list.length ? '' : '<p class="fe-none">没有还没考的试。</p>'}${ways(false)}
      ${list.length ? `<div class="fe-bar2"><p>还有 ${list.length} 门没考。每门课标一下熟不熟：<b>生</b>的多排几次，<b>熟</b>的少排几次。</p></div><div class="fe-list">${list.map(examCard).join('')}</div>` : ''}
      ${over.length ? `<details class="fe-over" ${showOver ? 'open' : ''}><summary>已考完 ${over.length} 门</summary><div class="fe-list">${over.map(examCard).join('')}</div>${button('clear-over', '清掉已考完的', 'quiet')}</details>` : ''}${privacy(true)}
      ${list.length ? `<div class="fe-actions is-sticky">${planned() ? button('setup', `${icon('gear', 18)}调整复习计划`, 'secondary') + button('tab', '看复习计划', 'primary', 'data-tab="plan"') : button('setup', '排复习计划', 'primary')}</div>` : ''}</section>`;
  }

  // ---------- 改一门考试 ----------
  function editView() {
    const e = view.id ? C.examOf(S(), view.id) : null, d = view.draft || e || { course: '', date: '', start: '', end: '', place: '', note: '', level: 2 };
    return `${back(e ? '改考试' : '手动添加', e ? '' : '先填课程和日期就行，别的可以空着。')}
      <form class="fe-form" data-fe-form="exam" autocomplete="off">
        <label class="fe-f is-wide"><span>课程</span><input name="course" maxlength="40" required value="${esc(d.course)}" placeholder="比如：政治经济学"></label>
        <label class="fe-f"><span>考试日期</span><input name="date" type="date" required value="${esc(d.date)}" min="2020-01-01" max="2099-12-31"></label>
        <label class="fe-f is-half"><span>开始</span><input name="start" type="time" value="${esc(d.start)}"></label><label class="fe-f is-half"><span>结束</span><input name="end" type="time" value="${esc(d.end)}"></label>
        <label class="fe-f"><span>地点</span><input name="place" maxlength="40" value="${esc(d.place)}" placeholder="可以不填"></label>
        <label class="fe-f"><span>备注</span><input name="note" maxlength="60" value="${esc(d.note)}" placeholder="座位号、开卷闭卷……可以不填"></label>
        <fieldset class="fe-f is-wide"><legend>熟不熟</legend><div class="fe-radio">${[3, 2, 1].map(n => `<label><input type="radio" name="level" value="${n}" ${Number(d.level) === n ? 'checked' : ''}><span><b>${C.LEVELS[n].name}</b><small>${C.LEVELS[n].long}</small></span></label>`).join('')}</div></fieldset>
        <p class="fe-error" role="alert"></p>
        <div class="fe-actions">${e ? button('del-exam', `${icon('trash', 18)}删掉这门`, 'quiet', `data-id="${esc(e.id)}"`) : ''}<button type="submit" class="fx-button fx-button-primary">${e ? '保存' : '加入'}</button>${e ? '' : '<button type="submit" class="fx-button fx-button-secondary" name="more" value="1">加入，再添一门</button>'}</div></form>`;
  }
  function saveExam(form, more) {
    const f = new FormData(form), raw = Object.fromEntries(['course', 'date', 'start', 'end', 'place', 'note', 'level'].map(k => [k, String(f.get(k) || '').trim()]));
    const error = $('.fe-error', form);
    if (!raw.course) { error.textContent = '填一下课程。'; form.elements.course.focus(); return; }
    if (!C.validIso(raw.date)) { error.textContent = '填一下考试日期。'; form.elements.date.focus(); return; }
    if (raw.start && raw.end && raw.end <= raw.start) { error.textContent = '结束时间要晚于开始时间。'; form.elements.end.focus(); return; }
    raw.level = Number(raw.level) || 2;
    if (view.id) {
      const e = C.examOf(S(), view.id);
      if (!e) { home(); return; }
      const replan = e.date !== raw.date || e.start !== raw.start || e.level !== raw.level;
      Object.assign(e, C.cleanExam({ ...raw, id: e.id, color: e.color }));
      afterExams(replan ? [e.id] : [], replan ? '改好了，这门课的复习也跟着重新排了。' : '改好了。');
    } else {
      const out = C.addExams(S(), [raw], true);
      afterExams(out.changed, out.updated ? `“${raw.course}”这一场已经有了，更新了一下。` : out.added ? `加好了：${raw.course}。` : `最多记 ${C.LIMITS.exams} 门，先删掉几门。`);
    }
    if (more) go('edit', { from: 'exams' }); else go(S().prefs.set ? (view.from || 'exams') : 'exams');
  }
  /** 考试有增减、改动：已经排过计划的，只重排有变动的那几门 */
  function afterExams(ids, message) {
    let extra = '';
    if (S().prefs.set && ids.length) { const out = C.arrange(S(), now(), ids); if (out.dropped.length) extra = dropText(out); }
    api.save();
    if (message) api.toast(message + (extra ? ' ' + extra : ''), 'info');
  }
  const dropText = out => `每天 ${hours(S().prefs.max)}排不下全部复习，少排了 ${out.dropped.reduce((n, x) => n + x.count, 0)} 次${out.more ? `；每天大约多留 ${out.more} 分钟就够了` : ''}。`;

  // ---------- 排计划前的几个选择 ----------
  const MAXES = [30, 45, 60, 90, 120, 180, 240];
  function setupView() {
    const p = view.draft || (view.draft = { max: S().prefs.max, off: S().prefs.off.slice(), dates: S().prefs.dates.filter(d => d >= day()) });
    const list = C.upcoming(S(), now()), custom = !MAXES.includes(p.max);
    return `${back('排复习计划', '按到考试的天数隔开排：越近越密，考前一天总复习；生的多排，熟的少排。')}
      <section class="fe-setup"><h4>每天最多复习多久</h4><div class="fe-chips">${MAXES.map(m => `<button type="button" data-fe="max" data-n="${m}" aria-pressed="${p.max === m}">${m < 60 ? `${m} 分钟` : `${m / 60} 小时`}</button>`).join('')}<label class="fe-chip-input${custom ? ' is-on' : ''}"><input type="number" min="15" max="600" step="5" inputmode="numeric" data-fe-max value="${custom ? p.max : ''}" placeholder="自定"><span>分钟</span></label></div>
        <h4>哪几天不安排</h4><div class="fe-chips is-days">${C.WEEK.map((w, i) => `<button type="button" data-fe="off" data-n="${i + 1}" aria-pressed="${p.off.includes(i + 1)}">周${w}</button>`).join('')}</div>
        <div class="fe-chips is-dates">${p.dates.map(d => `<button type="button" data-fe="undate" data-date="${d}" aria-label="${C.monthDay(d)}不安排，点一下去掉">${C.monthDay(d)} ${C.weekName(d)} ×</button>`).join('')}<label class="fe-chip-date">${icon('plus', 16)}<span>另外某一天</span><input type="date" data-fe-date min="${day()}" aria-label="另外哪一天不安排"></label></div>
        <h4>每门课熟不熟</h4><ul class="fe-levels">${list.map(e => `<li style="--c:${color(e)}"><i></i><b>${esc(e.course)}</b><small>${esc(C.monthDay(e.date))} ${esc(C.countdown(e, now()).text)}</small>${levelPick(e)}</li>`).join('')}</ul>
        ${planned() ? '<p class="fe-hint">已经做完的、你自己挪过改过的会留着，其余的重新排。</p>' : ''}
        <div class="fe-actions is-sticky">${button('arrange', planned() ? '重新排' : '生成复习计划', 'primary', list.length ? '' : 'disabled')}</div></section>`;
  }
  function doArrange() {
    const p = view.draft;
    Object.assign(S().prefs, { max: p.max, off: p.off.slice().sort(), dates: p.dates.slice().sort() });
    const out = C.arrange(S(), now());
    api.save();
    go('plan', { drop: out.dropped.length ? dropText(out) : '', more: out.dropped.length ? out.more : 0 });
    const total = S().items.filter(it => !it.done && !it.gone && it.date >= day());
    api.toast(total.length ? `排好了：共 ${total.length} 次，合计 ${hours(total.reduce((n, it) => n + it.min, 0))}。` : '没有排出复习：考试都过了，或者选的日子都不安排。', 'info');
  }

  // ---------- 复习计划 ----------
  function planView() {
    const st = S(), t = now(), today = day(), exams = C.upcoming(st, t);
    if (!planned()) return `<section class="fe-plan-empty"><p class="fe-none">${exams.length ? '考试录好了，还差一步：选每天复习多久，就排出计划。' : '没有还没考的试。'}</p>${exams.length ? button('setup', '排复习计划', 'primary') : ways(false)}</section>`;
    const live = st.items.filter(it => !it.gone), ahead = live.filter(it => it.date >= today), past = st.items.filter(it => it.date < today), doneN = live.filter(it => it.done).length;
    const last = [...ahead.map(it => it.date), ...exams.map(e => e.date)].sort().pop() || today;
    const near = exams[0], off = st.prefs.off.map(n => '周' + C.WEEK[n - 1]).join('、');
    const flash = st.flash ? `<p class="fe-note">${st.flash.moved ? `前面没做完的 ${st.flash.moved} 项，已经顺延到今天起的空档。` : ''}${st.flash.missed ? `有 ${st.flash.missed} 项没赶上，不再补。` : ''}</p>` : '';
    if (st.flash) { st.flash = null; api.save(true); }
    return `<section class="fe-plan">
      ${near ? `<div class="fe-hero" style="--c:${color(near)}"><div class="fe-hero-days">${heroCount(near)}</div><div class="fe-hero-copy"><span>最近一场考试</span><h3>${esc(near.course)}</h3><p>${esc(C.monthDay(near.date))} ${C.weekName(near.date)}${C.timeText(near) ? ' ' + esc(C.timeText(near)) : ''}${near.place ? ' · ' + esc(near.place) : ''}${near.note ? ' · ' + esc(near.note) : ''}</p></div>
        <div class="fe-hero-bar"><b>${doneN}<small>/${live.length} 次</small></b><span class="fe-meter"><i style="width:${live.length ? Math.round(doneN * 100 / live.length) : 0}%"></i></span><small>还要复习 ${hours(ahead.reduce((n, it) => n + C.remaining(it), 0))}</small></div></div>` : ''}
      ${flash}${view.drop ? `<p class="fe-note is-warn">${esc(view.drop)}${view.more ? `<button type="button" class="fe-link" data-fe="more-time" data-n="${st.prefs.max + view.more}">改成每天 ${hours(st.prefs.max + view.more)}再排</button>` : ''}</p>` : ''}
      <div class="fe-bar2"><p>每天最多 ${hours(st.prefs.max)}${off ? ` · ${off}不安排` : ''}${st.prefs.dates.filter(d => d >= today).length ? ` · 另有 ${st.prefs.dates.filter(d => d >= today).length} 天不安排` : ''}</p>${button('setup', `${icon('gear', 18)}调整`, 'quiet')}${button('additem', `${icon('plus', 18)}加一项`, 'quiet')}</div>
      ${past.length ? `<details class="fe-past" ${showPast ? 'open' : ''}><summary>前面的 ${past.length} 项 · 完成 ${past.filter(it => it.done).length}</summary><ul>${past.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60).map(it => `<li class="${it.done ? 'is-done' : 'is-gone'}" style="--c:${C.colorOf(st, it)}"><i></i><span>${esc(C.monthDay(it.date))}</span><b>${esc(C.titleOf(st, it))}</b><em>${it.done ? '已完成' : it.gone ? '没赶上' : '没做'}</em></li>`).join('')}</ul></details>` : ''}
      <div class="fe-agenda" data-fe-agenda>${agenda(today, last)}</div>
      <p class="fe-hint">按住左边的 ${icon('grip', 16)} 拖到别的日子，或者点开一项改日期、时长。没做完的第二天早上 6 点以后自动顺延。</p></section>`;
  }
  function heroCount(e) {
    const c = C.countdown(e, now());
    return c.today ? `<b class="is-word">今天</b><small>${esc(C.clock(e.start) || '考试')}</small>` : c.days === 1 ? `<b class="is-word">明天</b><small>${esc(C.clock(e.start) || '考试')}</small>` : `<b>${c.days}</b><small>天后</small>`;
  }
  function agenda(from, to) {
    const st = S(), out = [], a = C.dayNo(from), b = Math.max(a, Math.min(C.dayNo(to), a + 400));
    const busy = n => { const iso = C.isoOf(n); return st.items.some(it => it.date === iso && !it.gone) || st.exams.some(e => e.date === iso); };
    for (let n = a; n <= b; n++) {
      if (n !== a && !busy(n)) {
        let m = n;
        while (m < b && !busy(m + 1)) m++;
        if (m - n >= 6) { out.push(`<div class="fe-gap">${C.monthDay(C.isoOf(n))}—${C.monthDay(C.isoOf(m))} 没有安排</div>`); n = m; continue; }
      }
      out.push(daySection(C.isoOf(n)));
    }
    return out.join('');
  }
  function daySection(iso) {
    const st = S(), items = C.itemsOn(st, iso), exams = st.exams.filter(e => e.date === iso).sort(C.bySoon), total = items.reduce((n, it) => n + it.min, 0), name = dateName(iso);
    const rest = st.prefs.off.includes(C.weekday(iso)) || st.prefs.dates.includes(iso);
    return `<section class="fe-day${iso === day() ? ' is-today' : ''}${items.length || exams.length ? '' : ' is-empty'}" data-day="${iso}"><header><b>${name || C.monthDay(iso)}</b><span>${name ? `${C.monthDay(iso)} ` : ''}${C.weekName(iso)}</span>${total ? `<small>${hours(total)}</small>` : rest ? '<small>歇一天</small>' : '<small class="fe-free">空着</small>'}</header>
      <div class="fe-day-body">${exams.map(e => `<p class="fe-examline" style="--c:${color(e)}"><em>考试</em><b>${esc(e.course)}</b><span>${esc(C.timeText(e))}${e.place ? ' · ' + esc(e.place) : ''}</span></p>`).join('')}${items.length ? `<ul>${items.map(itemRow).join('')}</ul>` : ''}</div></section>`;
  }
  function itemRow(it) {
    const st = S(), k = C.KINDS[it.kind] || C.KINDS.free, open = openItem === it.id, title = C.titleOf(st, it);
    return `<li class="fe-item${it.done ? ' is-done' : ''}${open ? ' is-open' : ''}" data-item="${esc(it.id)}" style="--c:${C.colorOf(st, it)}"><div class="fe-item-row">
      <button type="button" class="fe-grip" data-fe-grip aria-label="按住拖到别的日子" title="按住拖到别的日子">${icon('grip', 18)}</button>
      <button type="button" class="fe-check" role="checkbox" aria-checked="${!!it.done}" data-fe="check" data-id="${esc(it.id)}" aria-label="${it.done ? '取消完成' : '标记完成'}：${esc(title)}">${icon('check', 17)}</button>
      <button type="button" class="fe-item-main" data-fe="item" data-id="${esc(it.id)}" aria-expanded="${open}"><b>${esc(title)}</b><span>${k.name} · ${it.min} 分钟${it.got && !it.done ? ` · 已复习 ${it.got}` : ''}${it.from ? ` · 从${C.monthDay(it.from)}顺延` : ''}</span></button>
      ${it.done ? '' : `<button type="button" class="fe-go" data-fe="start" data-id="${esc(it.id)}" aria-label="开始静修：${esc(title)} ${C.remaining(it)} 分钟">${icon('play', 16)}<span>开始</span></button>`}</div>
      ${open ? `<div class="fe-item-edit">${k.tip ? `<p>${esc(k.tip)}。</p>` : ''}<label><span>哪天</span><input type="date" data-fe-move="${esc(it.id)}" value="${it.date}" min="${day()}"></label><label><span>多久</span><span class="fe-step"><button type="button" data-fe="less" data-id="${esc(it.id)}" aria-label="少 5 分钟">−</button><b>${it.min}<small> 分钟</small></b><button type="button" data-fe="plus" data-id="${esc(it.id)}" aria-label="多 5 分钟">＋</button></span></label><button type="button" class="fe-mini" data-fe="del-item" data-id="${esc(it.id)}">${icon('trash', 16)}删掉</button></div>` : ''}</li>`;
  }
  // ---------- 加一项 ----------
  function addItemView() {
    const list = C.upcoming(S(), now());
    return `${back('加一项复习')}<form class="fe-form" data-fe-form="item" autocomplete="off">
      <label class="fe-f is-wide"><span>哪一门</span><span class="fx-select fe-select"><select name="exam">${list.map(e => `<option value="${esc(e.id)}">${esc(e.course)}</option>`).join('')}<option value="">别的（自己写）</option></select></span></label>
      <label class="fe-f is-wide" data-fe-title ${list.length ? 'hidden' : ''}><span>复习什么</span><input name="title" maxlength="40" placeholder="比如：背单词"></label>
      <label class="fe-f"><span>哪天</span><input type="date" name="date" required min="${day()}" value="${esc(view.date || day())}"></label>
      <label class="fe-f"><span>多久（分钟）</span><input type="number" name="min" min="5" max="120" step="5" value="45" required></label>
      <p class="fe-error" role="alert"></p><div class="fe-actions"><button type="submit" class="fx-button fx-button-primary">加上</button></div></form>`;
  }
  function saveItem(form) {
    const f = new FormData(form), exam = C.examOf(S(), f.get('exam')), title = String(f.get('title') || '').trim().slice(0, 40), date = f.get('date'), min = Math.round(Number(f.get('min')) / 5) * 5, error = $('.fe-error', form);
    if (!exam && !title) { error.textContent = '写一下复习什么。'; return; }
    if (!C.validIso(date) || date < day()) { error.textContent = '日期要从今天起。'; return; }
    if (exam && date > exam.date) { error.textContent = `${exam.course} ${C.monthDay(exam.date)}就考了，选它以前的日子。`; return; }
    if (!(min >= 5 && min <= 120)) { error.textContent = '时长在 5—120 分钟之间。'; return; }
    const item = { id: C.newId('i'), exam: exam ? exam.id : '', date, min, kind: exam ? 'key' : 'free', got: 0, done: 0, lock: 1 };
    if (!exam) item.title = title;
    S().items.push(item); S().items.sort(C.itemOrder(S()));
    api.save(); go('plan'); api.toast('加好了。', 'info');
  }

  // ---------- 上传安排表 ----------
  function uploadView() {
    return `${back('上传考试安排表', '照片、截图、Excel、Word 都行，一次可以选几个。')}
      <section class="fe-upload"><div class="fe-drop" data-fe-drop><span class="fe-drop-icon">${icon('upload', 34)}</span><b class="fe-drop-pc">把安排表拖到这里，或者直接粘贴截图</b>
        <div class="fe-drop-actions"><label class="fx-button fx-button-primary">${icon('photo', 20)}拍照或选图片<input type="file" accept="image/*" multiple data-fe-file class="fe-file"></label><label class="fx-button fx-button-secondary">${icon('file', 20)}选 Excel、Word<input type="file" accept="${FILES}" multiple data-fe-file class="fe-file"></label></div></div>
        <div class="fe-progress" data-fe-progress hidden><span><i></i></span><p></p>${button('stop', '停下', 'quiet')}</div><p class="fe-error" role="alert" data-fe-upload-error></p>
        <ul class="fe-tips"><li>拍照：对正、拍全、光线匀，字越清楚认得越准。第一次认图片要下载约 4 MB 的识别程序，之后就快了。</li><li>手机自带“提取文字”更准：在相册里长按图片上的文字复制，再点${`<button type="button" class="fe-link" data-fe="paste">粘贴文字</button>`}。</li><li>学院的大表也行，认完以后按班级筛出自己的。</li></ul>${privacy()}</section>`;
  }
  function progress(ratio, words) {
    const node = box && $('[data-fe-progress]');
    if (!node) return;
    node.hidden = ratio === null;
    if (ratio === null) return;
    $('i', node).style.width = `${Math.round(Math.max(0.03, ratio) * 100)}%`;
    $('p', node).textContent = words;
  }
  async function takeFiles(files) {
    const list = Array.from(files || []).filter(Boolean).slice(0, 8);
    if (!list.length || job) return;
    if (view.name !== 'upload') go('upload', { from: view.from || 'exams' });
    const error = $('[data-fe-upload-error]'), mine = { abort: new AbortController() };
    if (error) error.textContent = '';
    job = mine;
    const rows = [], bad = [], thumbs = [];
    try {
      progress(0.02, '正在准备……');
      const I = await api.need('import');
      for (let i = 0; i < list.length; i++) {
        const file = list[i], share = (p, words) => { if (job === mine) progress((i + p) / list.length, list.length > 1 ? `第 ${i + 1}/${list.length} 个：${words}` : words); };
        try {
          const kind = await I.kindOf(file);
          if (kind === 'image') { const got = await I.parseImage(file, { now: now(), signal: mine.abort.signal, progress: share }); thumbs.push(file); got.rows.forEach(r => rows.push({ ...r, image: true })); if (!got.rows.length) bad.push(`“${file.name || '图片'}”里没认出考试`); continue; }
          share(0.3, '读文件');
          const text = kind === 'text' ? await file.text() : '';
          if (text && restore(text)) return;
          const got = await I.parseFile(file, { now: now() });
          rows.push(...got.rows);
          if (!got.rows.length) bad.push(`“${file.name}”里没认出考试`);
        } catch (problem) { if (problem && problem.code === 'abort') throw problem; bad.push(`“${file.name || '文件'}”：${(problem && problem.message) || '读不出来'}`); }
      }
      if (job !== mine || !box) return;
      if (rows.length) showReview(rows, { thumbs, bad, source: 'upload' });
      else { progress(null); if ($('[data-fe-upload-error]')) $('[data-fe-upload-error]').textContent = `${bad.join('；')}。可以换一张清楚点的，或者粘贴文字、手动添加。`; }
    } catch (problem) {
      if (job && job !== mine) return;   // 停下以后又开了新的一次：不碰新的
      progress(null);
      const node = box && $('[data-fe-upload-error]');
      if (node && !(problem && problem.code === 'abort')) node.textContent = (problem && problem.message) || '没有认出来，再试一次。';
    } finally {
      if (job === mine) job = null;
    }
  }
  function stopJob() { if (job) { job.abort.abort(); job = null; } progress(null); }

  // ---------- 粘贴文字 ----------
  function pasteView() {
    return `${back('粘贴文字', '教务系统的考试安排、微信通知、Excel 里的几行，复制了粘进来就行。')}
      <section class="fe-paste"><textarea data-fe-paste rows="9" spellcheck="false" placeholder="比如：&#10;政治经济学  2027-01-04  08:30-10:30  明理楼北203&#10;1月6日（周三）14:00-16:00 大学英语（三） 文波楼B204">${esc(view.text || '')}</textarea><p class="fe-error" role="alert"></p>
      <div class="fe-actions">${button('parse', '认出考试', 'primary')}</div>
      <ul class="fe-tips"><li>一行一门最好；“课程、时间、地点”分几行写的也认得。</li><li>电脑上从教务系统网页、Excel 里选中表格复制，认得最准。</li><li>另一台设备上复制的“计划码”也粘在这里。</li></ul></section>`;
  }
  async function parsePasted() {
    const area = $('[data-fe-paste]'), text = area ? area.value : '', error = $('.fe-error');
    if (!text.trim() && !view.html) { if (error) error.textContent = '先粘贴文字。'; return; }
    if (await tryCode(text)) return;
    try {
      const I = await api.need('import');
      let rows = view.html ? I.parseHtml(view.html, { now: now() }) : [];
      const plain = I.parseText(text, { now: now() });
      if (plain.filter(r => r.date && r.course).length > rows.filter(r => r.date && r.course).length) rows = plain;
      if (!rows.length) { if (error) error.textContent = '没认出考试。看看是不是少了日期，或者一行一门重新粘一下。'; return; }
      showReview(rows, { source: 'paste', text });
    } catch (_) { if (error) error.textContent = '识别程序没有加载成功，检查网络再试一次。'; }
  }

  // ---------- 核对 ----------
  function showReview(rows, info) {
    const many = rows.length > 12, weekly = rows.some(r => r.how === 'week');
    if (view.urls) view.urls.forEach(u => URL.revokeObjectURL(u));
    view = { name: 'review', rows: rows.map(r => ({ ...r, pick: !many })), many, filter: '', from: info.source, text: info.text || '', bad: info.bad || [], urls: (info.thumbs || []).map(f => URL.createObjectURL(f)), weekly };
    progress(null); render(); box.scrollTop = 0;
  }
  function reviewView() {
    const rows = view.rows, klass = rows.some(r => r.klass);
    return `${back(`认出 ${rows.length} 场考试`, view.many ? '先筛出自己的，再对照一遍，改好了点“加入”。' : '对照一遍，哪里不对直接改；不要的去掉勾。')}
      ${view.bad.length ? `<p class="fe-note is-warn">${esc(view.bad.join('；'))}。</p>` : ''}
      ${view.weekly ? '<p class="fe-note">有的只写了第几周，日期是按本校校历（第 1 周从 9 月 7 日星期一起）推算的，请核对。</p>' : ''}
      ${view.urls.length ? `<div class="fe-thumbs">${view.urls.map((u, i) => `<button type="button" class="fe-thumb${view.big === i ? ' is-big' : ''}" data-fe="thumb" data-n="${i}" aria-pressed="${view.big === i}" aria-label="${view.big === i ? '收起图片' : '放大图片'}"><img src="${u}" alt="上传的图片"></button>`).join('')}<small>${view.big === undefined ? '点图片放大，对照着改' : '再点一下收起'}</small></div>` : ''}
      ${rows.length > 6 ? `<div class="fe-filter"><input type="search" data-fe-filter placeholder="${klass ? '输入班级或课程，只看自己的' : '输入课程，只看自己的'}" value="${esc(view.filter)}">${button('all', '都要', 'quiet')}${button('none', '都不要', 'quiet')}</div>` : ''}
      <div class="fe-rowhead" aria-hidden="true"><span>课程</span><span>日期</span><span>开始</span><span>结束</span><span>地点</span><span>备注</span></div>
      <ol class="fe-rows">${rows.map(reviewRow).join('')}</ol>
      <button type="button" class="fe-mini is-add" data-fe="add-row">${icon('plus', 16)}补一行</button>
      <div class="fe-actions is-sticky"><span class="fe-count" data-fe-count></span>${button('accept', '加入考试计划', 'primary')}</div>`;
  }
  const hit = r => !view.filter || view.filter.split(/[\s,，、]+/).filter(Boolean).every(w => C.key(`${r.course} ${r.klass} ${r.place} ${r.note}`).includes(C.key(w)));
  function reviewRow(r, i) {
    return `<li class="fe-row${r.pick ? '' : ' is-off'}${r.warn.length ? ' has-warn' : ''}" data-row="${i}" ${hit(r) ? '' : 'hidden'}><label class="fe-row-pick"><input type="checkbox" data-k="pick" ${r.pick ? 'checked' : ''} aria-label="要这一场"><span>${icon('check', 16)}</span></label>
      <div class="fe-row-grid"><label class="fe-f is-course"><span>课程</span><input data-k="course" maxlength="40" value="${esc(r.course)}" placeholder="课程"></label><label class="fe-f${r.date ? '' : ' is-miss'}"><span>日期</span><input type="date" data-k="date" value="${esc(r.date)}"></label><label class="fe-f is-time"><span>开始</span><input type="time" data-k="start" value="${esc(r.start)}"></label><label class="fe-f is-time"><span>结束</span><input type="time" data-k="end" value="${esc(r.end)}"></label><label class="fe-f is-place"><span>地点</span><input data-k="place" maxlength="40" value="${esc(r.place)}"></label><label class="fe-f is-note"><span>备注</span><input data-k="note" maxlength="60" value="${esc(r.note)}"></label></div>
      ${r.klass || r.warn.length || r.date ? `<p class="fe-row-info">${r.date ? `<span>${C.weekName(r.date)}</span>` : ''}${r.klass ? `<span>${esc(r.klass)}</span>` : ''}${r.warn.map(w => `<em>${esc(w)}</em>`).join('')}</p>` : ''}</li>`;
  }
  function reviewCount() {
    const n = view.rows.filter(r => r.pick).length, node = $('[data-fe-count]'), go2 = $('[data-fe="accept"]');
    if (node) node.textContent = n ? `选了 ${n} 场` : '一场也没选';
    if (go2) go2.disabled = !n;
  }
  function editRow(input) {
    const li = input.closest('[data-row]'), r = li && view.rows[Number(li.dataset.row)];
    if (!r) return;
    const k = input.dataset.k;
    if (k === 'pick') { r.pick = input.checked; li.classList.toggle('is-off', !r.pick); reviewCount(); return; }
    r[k] = input.value;
    if (k === 'date') { r.warn = r.warn.filter(w => !/日期|过去|写的是|第\d+周/.test(w)); input.closest('.fe-f').classList.toggle('is-miss', !r.date); }
    if (k === 'course') r.warn = r.warn.filter(w => !/课程/.test(w));
    const info = $('.fe-row-info', li);
    if (info && (k === 'date' || k === 'course')) info.innerHTML = `${C.validIso(r.date) ? `<span>${C.weekName(r.date)}</span>` : ''}${r.klass ? `<span>${esc(r.klass)}</span>` : ''}${r.warn.map(w => `<em>${esc(w)}</em>`).join('')}`;
  }
  function accept() {
    const picked = view.rows.filter(r => r.pick), wrong = picked.findIndex(r => !r.course.trim() || !C.validIso(r.date));
    if (wrong >= 0) {
      const i = view.rows.indexOf(picked[wrong]), li = $(`[data-row="${i}"]`);
      view.filter = ''; if (li) { li.hidden = false; li.scrollIntoView({ block: 'center' }); const input = $(picked[wrong].course.trim() ? '[data-k="date"]' : '[data-k="course"]', li); if (input) input.focus(); }
      api.toast(picked[wrong].course.trim() ? '这一场还没有日期，填上，或者去掉勾。' : '这一场还没有课程名，填上，或者去掉勾。', 'info');
      return;
    }
    const out = C.addExams(S(), picked), first = !S().prefs.set;
    (view.urls || []).forEach(u => URL.revokeObjectURL(u));
    view.urls = [];
    afterExams(out.changed, `${out.added ? `加了 ${out.added} 门` : ''}${out.added && out.updated ? '，' : ''}${out.updated ? `更新了 ${out.updated} 门` : ''}${out.skipped ? `，有 ${out.skipped} 门没加上` : ''}。`);
    go(first ? 'setup' : 'exams', { from: 'exams' });
  }

  // ---------- 导出与设置 ----------
  function moreView() {
    const card = (what, symbol, title, note) => `<button type="button" class="fe-card" data-fe="${what}"><span>${icon(symbol, 24)}</span><b>${title}</b><small>${note}</small></button>`;
    return `<section class="fe-more"><h3 class="fe-h">导出</h3><div class="fe-cards">${card('ics', 'cal', '日历文件', '导进手机、电脑日历，考前一天和两小时有提醒')}${card('picture', 'image', '一张图', '存下来当壁纸、发给自己')}${card('text', 'text', '一份文字', '复制到备忘录、微信')}</div>
      <h3 class="fe-h">换设备</h3><p class="fe-hint">计划只存在这台设备上。想在另一台设备上接着用：复制计划码，发给自己，在那台设备的“粘贴文字”里粘上。</p><div class="fe-actions is-left">${button('code', `${icon('move', 18)}复制计划码`, 'secondary')}</div>
      <h3 class="fe-h">清空</h3><p class="fe-hint">公用电脑用完可以清空。清空以后找不回来。</p><div class="fe-actions is-left">${view.sure ? `<b class="fe-sure">真的全部清空？</b>${button('wipe-yes', '清空', 'secondary', 'data-danger')}${button('wipe-no', '不清', 'primary')}` : button('wipe', `${icon('trash', 18)}清空考试和计划`, 'quiet')}</div>${privacy(true)}</section>`;
  }
  function download(blob, name) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    global.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  const wechat = /MicroMessenger/i.test((global.navigator && global.navigator.userAgent) || '');
  function exportIcs() {
    if (!C.upcoming(S(), now()).length && !S().items.length) { api.toast('还没有考试。', 'info'); return; }
    if (wechat) { api.toast('微信里不能存文件：点右上角“…”，用浏览器打开本站再导出；或者用“一张图”“一份文字”。', 'info'); return; }
    download(new Blob([C.toIcs(S(), now())], { type: 'text/calendar;charset=utf-8' }), '考试与复习计划.ics');
    api.toast('日历文件存好了，打开它就能加进日历。', 'info');
  }
  function textView() {
    return `${back('一份文字')}<section class="fe-paste"><textarea rows="14" readonly data-fe-out>${esc(view.out || C.toText(S(), now()))}</textarea>${view.note ? `<p class="fe-hint">${esc(view.note)}</p>` : ''}<div class="fe-actions">${button('copy', '复制', 'primary')}</div></section>`;
  }
  async function copyOut() {
    const area = $('[data-fe-out]');
    if (!area) return;
    try { await global.navigator.clipboard.writeText(area.value); api.toast('复制好了。', 'info'); } catch (_) { area.focus(); area.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (error) { ok = false; } api.toast(ok ? '复制好了。' : '没能自动复制，长按文字全选、复制。', 'info'); }
  }
  // 计划码：存档压缩成一段文字（能压缩的浏览器写 J1，不能的写 J0）
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 4096)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function makeCode() {
    const raw = new TextEncoder().encode(JSON.stringify(C.pack(S())));
    if (typeof CompressionStream === 'function') { try { return 'JXKS1.' + b64(new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())) + '.'; } catch (_) { /* 不支持就不压缩 */ } }
    return 'JXKS0.' + b64(raw) + '.';
  }
  async function readCode(text) {
    const m = /JXKS([01])\.([A-Za-z0-9_\-\s]+)\./.exec(text || '');
    if (!m) return null;
    try {
      let bytes = unb64(m[2].replace(/\s+/g, ''));
      if (m[1] === '1') { try { bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch (_) { const I = await api.need('import'); bytes = I.inflateJs(bytes); } }
      return C.unpack(JSON.parse(new TextDecoder().decode(bytes)), now()) || { bad: true };
    } catch (_) { return { bad: true }; }
  }
  async function tryCode(text) {
    if (!/JXKS[01]\./.test(text || '')) return false;
    const got = await readCode(text), error = $('.fe-error');
    if (!got || got.bad) { if (error) error.textContent = '这段计划码不完整，重新复制一次（从 JXKS 开头到最后一个点）。'; return true; }
    if (S().exams.length && !view.swap) { view.swap = true; if (error) error.textContent = `这台设备上已经有 ${S().exams.length} 门考试，再点一次会换成计划码里的 ${got.exams.length} 门。`; return true; }
    api.replace(got); home(); api.toast(`接上了：${got.exams.length} 门考试、${got.items.length} 次复习。`, 'info');
    return true;
  }
  function restore(text) { if (!/JXKS[01]\./.test(text)) return false; go('paste', { text, from: 'exams' }); void parsePasted(); return true; }

  // ---------- 一张图 ----------
  function pictureView() { return `${back('一张图', '长按图片可以保存；电脑上点“保存图片”。')}<section class="fe-picture"><div data-fe-picture>正在画……</div><div class="fe-actions">${button('save-picture', '保存图片', 'primary')}</div></section>`; }
  function drawPicture() {
    const st = S(), t = now(), W = 1080, P = 64, canvas = document.createElement('canvas'), x = canvas.getContext('2d');
    const SERIF = '"Songti SC","STSong","Noto Serif SC","SimSun",serif', SANS = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif', today = day();
    const exams = C.upcoming(st, t), items = st.items.filter(it => !it.gone && it.date >= today), days = [...new Set(items.map(it => it.date))].sort().slice(0, 45);
    const font = (size, weight = 400, face = SANS) => { x.font = `${weight} ${size}px ${face}`; };
    const fit = (text, max) => { let s = String(text); while (s && x.measureText(s).width > max) s = s.slice(0, -1); return s === String(text) ? s : s.slice(0, -1) + '…'; };
    const run = paint => {   // 先量一遍高度，再真画
      let y = 88;
      const put = (text, px, size, weight, fill, face, max) => { if (!paint) return; font(size, weight, face); x.fillStyle = fill; x.fillText(max ? fit(text, max) : text, px, y); };
      const box2 = (bx, by, bw, bh, r, fill) => { if (!paint) return; x.fillStyle = fill; x.beginPath(); x.roundRect ? x.roundRect(bx, by, bw, bh, r) : x.rect(bx, by, bw, bh); x.fill(); };
      put('我的考试与复习计划', P, 52, 600, '#365e50', SERIF); y += 46;
      put(`${C.monthDay(today)} ${C.weekName(today)}起`, P, 28, 400, '#8a8f78', SANS); y += 84;
      exams.forEach(e => {
        const top = y - 44;
        box2(P, top, W - P * 2, 108, 22, '#fffdf5'); box2(P, top, 12, 108, 6, color(e));
        y += 4; put(e.course, P + 40, 36, 600, '#2f4a3c', SANS, 560);
        if (paint) { font(32, 600); x.textAlign = 'right'; x.fillStyle = color(e); x.fillText(C.countdown(e, t).text, W - P - 30, y); x.textAlign = 'left'; }
        y += 42; put(`${C.monthDay(e.date)} ${C.weekName(e.date)}${C.timeText(e) ? '  ' + C.timeText(e) : ''}${e.place ? '  ' + e.place : ''}${e.note ? '  ' + e.note : ''}`, P + 40, 26, 400, '#6f7a63', SANS, W - P * 2 - 80);
        y += 80;
      });
      if (days.length) { y += 18; put('每天的复习', P, 38, 600, '#365e50', SERIF); y += 60; }
      days.forEach(iso => {
        put(`${C.monthDay(iso)} ${C.weekName(iso)}`, P, 28, 600, iso === today ? '#a3622a' : '#4b5a50', SANS);
        const ex = st.exams.filter(e => e.date === iso);
        let first = true;
        ex.forEach(e => { if (!first) y += 46; first = false; put(`考试：${e.course}${C.timeText(e) ? ' ' + C.timeText(e) : ''}`, P + 220, 28, 600, '#b0472f', SANS, W - P * 2 - 220); });
        items.filter(it => it.date === iso).forEach(it => { if (!first) y += 46; first = false; if (paint) { x.fillStyle = C.colorOf(st, it); x.beginPath(); x.arc(P + 226, y - 9, 8, 0, 7); x.fill(); } put(`${C.titleOf(st, it)}　${(C.KINDS[it.kind] || C.KINDS.free).name} ${it.min} 分钟${it.done ? '　已完成' : ''}`, P + 250, 28, 400, it.done ? '#9aa48c' : '#2f4a3c', SANS, W - P * 2 - 250); });
        y += 58;
        if (paint) { x.fillStyle = '#e2e5d3'; x.fillRect(P, y - 40, W - P * 2, 2); }
      });
      return y + 30;
    };
    const H = Math.min(14000, Math.ceil(run(false)));
    canvas.width = W; canvas.height = H;
    const bg = x.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#f1f4e4'); bg.addColorStop(1, '#f8f4e6');
    x.fillStyle = bg; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic';
    run(true);
    return canvas;
  }
  function showPicture() {
    const slot = $('[data-fe-picture]');
    if (!slot) return;
    const canvas = drawPicture();
    if (wechat) { slot.innerHTML = `<img src="${canvas.toDataURL('image/png')}" alt="考试与复习计划">`; return; }   // 微信里长按保存，认这种地址
    canvas.toBlob(blob => {
      if (!blob || !slot.isConnected) return;
      if (view.pictureUrl) URL.revokeObjectURL(view.pictureUrl);
      view.picture = blob; view.pictureUrl = URL.createObjectURL(blob);
      slot.innerHTML = `<img src="${view.pictureUrl}" alt="考试与复习计划">`;
    }, 'image/png');
  }

  // ---------- 拖动 ----------
  function startDrag(event, grip) {
    const li = grip.closest('[data-item]'), it = li && S().items.find(x => x.id === li.dataset.item);
    if (!it || drag) return;
    event.preventDefault();
    const rect = li.getBoundingClientRect(), ghost = li.cloneNode(true);
    ghost.className += ' fe-ghost'; ghost.style.width = rect.width + 'px';
    $('.fe-root').appendChild(ghost);
    drag = { it, li, ghost, dx: event.clientX - rect.left, dy: event.clientY - rect.top, x: event.clientX, y: event.clientY, pointer: event.pointerId, grip, target: null, frame: 0 };
    li.classList.add('is-lifted'); $('.fe-root').classList.add('is-dragging');
    try { grip.setPointerCapture(event.pointerId); } catch (_) { /* 不支持就靠冒泡 */ }
    placeGhost(); autoScroll();
  }
  function placeGhost() {
    const base = $('.fe-root').getBoundingClientRect();
    drag.ghost.style.transform = `translate(${drag.x - drag.dx - base.left}px, ${drag.y - drag.dy - base.top}px)`;
    const under = document.elementFromPoint(drag.x, drag.y), target = under && under.closest('[data-day]');
    if (target !== drag.target) { if (drag.target) drag.target.classList.remove('is-over'); drag.target = target && box.contains(target) ? target : null; if (drag.target) drag.target.classList.add('is-over'); }
  }
  function autoScroll() {
    if (!drag) return;
    const r = box.getBoundingClientRect(), edge = Math.min(70, r.height / 5), up = r.top + edge - drag.y, down = drag.y - (r.bottom - edge);
    if (up > 0) box.scrollTop -= Math.min(16, up / 4); else if (down > 0) box.scrollTop += Math.min(16, down / 4);
    if (up > 0 || down > 0) placeGhost();
    drag.frame = global.requestAnimationFrame(autoScroll);
  }
  function moveDrag(event) { if (!drag || event.pointerId !== drag.pointer) return; event.preventDefault(); drag.x = event.clientX; drag.y = event.clientY; placeGhost(); }
  function endDrag(event, cancel) {
    if (!drag || (event && event.pointerId !== drag.pointer)) return;
    const { it, target, ghost, li, frame } = drag;
    global.cancelAnimationFrame(frame); ghost.remove(); li.classList.remove('is-lifted');
    if ($('.fe-root')) $('.fe-root').classList.remove('is-dragging');
    if (target) target.classList.remove('is-over');
    drag = null;
    if (!cancel && target && target.dataset.day !== it.date) moveTo(it, target.dataset.day);
  }
  function moveTo(it, iso) {
    const e = C.examOf(S(), it.exam);
    if (!C.validIso(iso) || iso < day()) { api.toast('只能挪到今天或以后。', 'info'); render(); return; }
    if (e && iso > e.date) { api.toast(`${e.course}${C.monthDay(e.date)}就考了，挪到它以前的日子。`, 'info'); render(); return; }
    C.moveItem(S(), it.id, iso);
    api.save();
    const total = C.itemsOn(S(), iso).reduce((n, x) => n + C.remaining(x), 0);
    api.toast(total > S().prefs.max ? `挪到${C.monthDay(iso)}了。那天一共 ${hours(total)}，超过你定的 ${hours(S().prefs.max)}。` : `挪到${C.monthDay(iso)}了。`, 'info');
  }

  // ========== 点按 ==========
  async function onClick(event) {
    const node = event.target.closest('[data-fe]');
    if (!node || !box.contains(node) || node.disabled) return;
    const what = node.dataset.fe, id = node.dataset.id, st = S();
    if (what === 'tab') return go(node.dataset.tab);
    if (what === 'back') { stopJob(); if (view.name === 'review') return go(view.from === 'paste' ? 'paste' : 'upload', { from: 'exams', text: view.text }); if (['upload', 'paste', 'edit'].includes(view.name)) return go('exams'); if (view.name === 'setup') return go(planned() ? 'plan' : 'exams'); if (view.name === 'additem') return go('plan'); return go('more'); }
    if (what === 'upload' || what === 'paste') { stopJob(); return go(what, { from: 'exams' }); }
    if (what === 'new') return go('edit', { from: 'exams' });
    if (what === 'edit') return go('edit', { id, from: 'exams' });
    if (what === 'level') { const e = C.examOf(st, id), n = Number(node.dataset.n); if (!e || e.level === n) return; e.level = n; if (st.prefs.set && view.name === 'exams') C.arrange(st, now(), [id]); api.save(); render(); if (st.prefs.set && view.name === 'exams') api.toast(`${e.course}改成“${C.LEVELS[n].name}”，它的复习重新排了。`, 'info'); const again = $(`[data-fe="level"][data-id="${id}"][data-n="${n}"]`); if (again) again.focus({ preventScroll: true }); return; }
    if (what === 'del-exam') { const e = C.examOf(st, id); if (!e) return home(); if (view.sure !== id) { view.sure = id; node.innerHTML = `${icon('trash', 18)}再点一次，删掉“${esc(e.course)}”和它的复习`; return; } C.removeExam(st, id); api.save(); go('exams'); api.toast(`删掉了：${e.course}。`, 'info'); return; }
    if (what === 'clear-over') { const n = C.clearOver(st, now()); api.save(); render(); api.toast(`清掉了 ${n} 门。`, 'info'); return; }
    if (what === 'setup') return go('setup');
    if (what === 'max') { view.draft.max = Number(node.dataset.n); return render(); }
    if (what === 'off') { const n = Number(node.dataset.n), list = view.draft.off; if (list.includes(n)) view.draft.off = list.filter(x => x !== n); else if (list.length < 6) list.push(n); else api.toast('一周至少留一天复习。', 'info'); return render(); }
    if (what === 'undate') { view.draft.dates = view.draft.dates.filter(d => d !== node.dataset.date); return render(); }
    if (what === 'arrange') return doArrange();
    if (what === 'more-time') { view.draft = { max: Math.min(600, Number(node.dataset.n)), off: st.prefs.off.slice(), dates: st.prefs.dates.slice() }; return doArrange(); }
    if (what === 'check') { const it = st.items.find(x => x.id === id); if (it) { C.setDone(st, id, !it.done, now()); api.save(); } return; }
    if (what === 'item') { openItem = openItem === id ? '' : id; return render(); }
    if (what === 'start') { api.close(); await api.startItem(id); return; }
    if (what === 'less' || what === 'plus') { const it = st.items.find(x => x.id === id); if (it) { it.min = Math.max(5, Math.min(120, it.min + (what === 'plus' ? 5 : -5))); it.lock = 1; api.save(); const again = $(`[data-fe="${what}"][data-id="${id}"]`); if (again) again.focus({ preventScroll: true }); } return; }
    if (what === 'del-item') { const it = st.items.find(x => x.id === id); st.items = st.items.filter(x => x.id !== id); openItem = ''; api.save(); if (it) api.toast(`删掉了：${C.monthDay(it.date)} ${C.titleOf(st, it)}。`, 'info'); return; }
    if (what === 'additem') return go('additem', { date: node.dataset.date });
    if (what === 'stop') return stopJob();
    if (what === 'thumb') { const n = Number(node.dataset.n); view.big = view.big === n ? undefined : n; return render(); }
    if (what === 'parse') return parsePasted();
    if (what === 'all' || what === 'none') { view.rows.forEach(r => { if (hit(r)) r.pick = what === 'all'; }); const keep = box.scrollTop; render(); box.scrollTop = keep; return; }
    if (what === 'add-row') { view.rows.push({ course: '', date: '', start: '', end: '', place: '', note: '', klass: '', warn: [], pick: true }); view.filter = ''; render(); const last = $$('.fe-row').pop(); if (last) { last.scrollIntoView({ block: 'center' }); $('[data-k="course"]', last).focus(); } return; }
    if (what === 'accept') return accept();
    if (what === 'ics') return exportIcs();
    if (what === 'text') return go('text');
    if (what === 'picture') { go('picture'); return showPicture(); }
    if (what === 'save-picture') { if (wechat) api.toast('长按图片，选“保存图片”。', 'info'); else if (view.picture) download(view.picture, '考试与复习计划.png'); return; }
    if (what === 'copy') return copyOut();
    if (what === 'code') { const code = await makeCode(); return go('text', { out: code, note: '把这段计划码发给自己，在另一台设备“考试计划 → 粘贴文字”里粘上。从 JXKS 开头到最后一个点，都要复制到。' }); }
    if (what === 'wipe') { view.sure = true; return render(); }
    if (what === 'wipe-no') { view.sure = false; return render(); }
    if (what === 'wipe-yes') { api.replace(C.empty(now())); go('exams'); api.toast('清空了。', 'info'); }
  }
  function onInput(event) {
    const t = event.target;
    if (t.dataset.k) return editRow(t);
    if (t.matches('[data-fe-filter]')) {   // 大表：按班级、课程筛；筛出来的自动勾上，其余去掉勾
      view.filter = t.value;
      view.rows.forEach((r, i) => { const li = $(`[data-row="${i}"]`), ok = hit(r); li.hidden = !ok; if (view.many) { r.pick = !!view.filter.trim() && ok; $('[data-k="pick"]', li).checked = r.pick; li.classList.toggle('is-off', !r.pick); } });
      return reviewCount();
    }
    if (t.matches('[data-fe-paste]')) { view.text = t.value; view.swap = false; }
    return undefined;
  }
  function onChange(event) {
    const t = event.target;
    if (t.dataset.k) return editRow(t);
    if (t.matches('[data-fe-file]')) { const files = Array.from(t.files || []); t.value = ''; return void takeFiles(files); }
    if (t.matches('[data-fe-max]')) { const n = Math.round(Number(t.value) / 5) * 5; if (n >= 15 && n <= 600) { view.draft.max = n; render(); } return undefined; }
    if (t.matches('[data-fe-date]')) { if (C.validIso(t.value) && t.value >= day() && !view.draft.dates.includes(t.value)) view.draft.dates.push(t.value); return render(); }
    if (t.matches('[data-fe-move]')) { const it = S().items.find(x => x.id === t.dataset.feMove); if (it && C.validIso(t.value) && t.value !== it.date) moveTo(it, t.value); return undefined; }
    if (t.name === 'exam' && t.form && t.form.dataset.feForm === 'item') { $('[data-fe-title]').hidden = !!t.value; return undefined; }
    return undefined;
  }
  function onSubmit(event) {
    event.preventDefault();
    const form = event.target;
    if (form.dataset.feForm === 'exam') saveExam(form, event.submitter && event.submitter.name === 'more');
    if (form.dataset.feForm === 'item') saveItem(form);
  }
  function onToggle(event) { if (event.target.matches('.fe-past')) showPast = event.target.open; if (event.target.matches('.fe-over')) showOver = event.target.open; }
  function onKey(event) {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (drag) { event.preventDefault(); endDrag(null, true); return; }
    if (!TABS.some(([id]) => id === view.name)) { event.preventDefault(); const b = $('[data-fe="back"]'); if (b) b.click(); }   // 在下一层：先退回上一层，再按一次才关面板
  }
  function onPaste(event) {
    const data = event.clipboardData;
    if (!data || !['upload', 'paste', 'exams', 'plan'].includes(view.name)) return;
    const images = Array.from(data.files || []).filter(f => /^image\//.test(f.type));
    if (images.length) { event.preventDefault(); void takeFiles(images); return; }
    const typing = event.target && /^(INPUT|TEXTAREA)$/.test(event.target.tagName), html = data.getData('text/html'), text = data.getData('text/plain');
    if (typing && !event.target.matches('[data-fe-paste]')) return;
    if (typing) { view.html = /<table/i.test(html) ? html : ''; return; }
    if (text.trim()) { event.preventDefault(); go('paste', { text, html: /<table/i.test(html) ? html : '', from: 'exams' }); void parsePasted(); }
  }
  const dropZone = event => view.name !== 'review' && event.dataTransfer && Array.from(event.dataTransfer.types || []).includes('Files');
  function onDragOver(event) { if (!dropZone(event)) return; event.preventDefault(); box.classList.add('fe-dropping'); }
  function onDragLeave(event) { if (!box.contains(event.relatedTarget)) box.classList.remove('fe-dropping'); }
  function onDrop(event) { if (!dropZone(event)) return; event.preventDefault(); box.classList.remove('fe-dropping'); void takeFiles(event.dataTransfer.files); }
  const onDown = event => { const grip = event.target.closest('[data-fe-grip]'); if (grip && event.button === 0) startDrag(event, grip); };
  const LISTEN = [['click', onClick], ['input', onInput], ['change', onChange], ['submit', onSubmit], ['toggle', onToggle, true], ['keydown', onKey], ['paste', onPaste], ['dragover', onDragOver], ['dragleave', onDragLeave], ['drop', onDrop], ['pointerdown', onDown], ['pointermove', moveDrag], ['pointerup', e => endDrag(e, false)], ['pointercancel', e => endDrag(e, true)]];
  /** 存档变了（打勾、换天、另一个标签页改了）：正在填表、核对时不重画，免得冲掉没填完的 */
  function changed() { if (box && !drag && ['plan', 'exams', 'more'].includes(view.name)) render(); }

  function mount(container, host) {
    unmount();
    api = host; C = host.C; box = container;
    openItem = '';
    outer = frame();   // 键盘、粘贴、拖放听整个面板：焦点可能在面板外框上
    LISTEN.forEach(([name, fn, capture]) => outer.addEventListener(name, fn, !!capture));
    off = api.onChange(changed);
    if (stash) { view = stash; stash = null; render(); box.scrollTop = 0; } else home();
  }
  function unmount() {
    if (!box) return;
    stopJob();
    if (drag) endDrag(null, true);
    if (view.name === 'review') stash = view;   // 核对到一半关了面板：认出来的先留着，下次打开接着核对
    else if (view.urls) view.urls.forEach(u => URL.revokeObjectURL(u));
    if (view.pictureUrl) URL.revokeObjectURL(view.pictureUrl);
    LISTEN.forEach(([name, fn, capture]) => outer.removeEventListener(name, fn, !!capture));
    box.classList.remove('fe-dropping');
    if (off) off();
    box = null; off = null; view = { name: '' };
  }
  global.FocusExamPanel = Object.freeze({ mount, unmount, takeFiles: files => takeFiles(files) });
})(window);
