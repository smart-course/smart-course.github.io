/* 云间灵田 · 冬日红绒帽（阶段 380，2026-12-09）：灵宠戴的那顶红白绒帽怎么画、戴在哪里。只给网页用。
 * 老师 12-09 的要求：灵宠可以戴一顶帽子，每年只在 12 月出售和显示，其余月份不出售也不显示（定名“冬日红绒帽”，属“冬日限定”）。
 * 买帽子、戴上摘下的规则在 pet-rules.js（云函数判定、扣灵石）；这里只管显示——
 *   setState(snapshot)：pets-host.js 每收到一份灵宠快照就交过来（ext.winter：现在是不是 12 月、帽子有没有、哪几只摘下了）；
 *   四态图（pet-art/<物种>-<阶段>.webp）上自己叠一顶帽子：盯着页面里新出现的这类图片（灵契的阶梯、一章详情、成长四态，灵宠小屋的立像和四态），
 *     按图片实际画出来的位置和每张图量好的头顶（ART）摆上去，不用改那几个界面文件；overlay() 给演示页用；
 *   dress(模型根节点, 物种, 阶段, THREE)：三维模型的头骨上挂一顶帽子（田里走动的灵宠、灵宠小屋的立体展示都调它；状态变了自己重挂）。
 * 不在 12 月、没买帽子、这一只摘下了：都不显示。做不到位的物种、阶段（ART 里没有、或 MODEL 里标了 null）不显示帽子。 */
(function (global) {
  'use strict';
  let state = { open: false, owned: false, off: [], pets: [] };
  const listeners = new Set();
  /** 这一只现在戴着帽子吗（12 月里、买了、没摘下） */
  const wearing = speciesId => !!(state.open && state.owned && speciesId && !state.off.includes(speciesId) && state.pets.includes(speciesId));
  function setState(snapshot) {
    const w = snapshot && snapshot.ext && snapshot.ext.winter, hat = w && w.hat;
    const pets = ((snapshot && snapshot.pets && snapshot.pets.collection) || []).map(pet => pet.speciesId || pet.id);
    const next = { open: !!(w && w.open), owned: !!(hat && hat.owned), off: hat && Array.isArray(hat.off) ? hat.off.slice() : [], pets };
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    state = next;
    refreshModels(); rescan();
    listeners.forEach(fn => { try { fn(state); } catch (_) { /* 忽略 */ } });
  }

  // ---------- 一、四态图上的帽子 ----------
  // 每张图（画布像素，大小见 pet-art.js 的 sizes）帽子怎么戴：[帽沿中心 x、y，帽沿宽，倾斜角度（度，顺时针为正）]，都按画布像素。
  // 12-09 老师看了总览图说“红绒帽有的灵宠戴的位置好像不对，要在头顶上”，逐张重定：帽沿压在头顶正中（两耳或两角之间、眉眼的后上方），
  // 不遮眼睛口鼻；头侧着、歪着的，帽子跟着转；帽沿宽约是头宽的六到八成，头很小的略大一点。核对图见 test/stage380/hat-check.html。
  // 桂影兔在灵契里只给剪影，剪影上不戴。
  const ART = {
    'deer-1': [176, 172, 46, 0], 'deer-2': [149, 146, 44, 0], 'deer-3': [134, 125, 46, -15], 'deer-4': [131, 126, 46, -15],
    'cloudfox-1': [218, 210, 110, 10], 'cloudfox-2': [143, 230, 95, 11], 'cloudfox-3': [156, 190, 85, 2], 'cloudfox-4': [166, 177, 88, 0],
    'tiger-1': [243, 145, 135, 5], 'tiger-2': [199, 120, 110, 8], 'tiger-3': [164, 52, 108, 0], 'tiger-4': [178, 52, 104, 0],
    'moonhare-1': [210, 287, 75, -5], 'moonhare-2': [188, 229, 55, -5], 'moonhare-3': [212, 149, 46, -5], 'moonhare-4': [190, 151, 44, -5],
    'sproutdeer-1': [192, 282, 95, 10], 'sproutdeer-2': [192, 220, 72, 0], 'sproutdeer-3': [148, 142, 70, 6], 'sproutdeer-4': [177, 125, 66, -7],
    'dragon-1': [217, 288, 85, 10], 'dragon-2': [196, 186, 72, 8], 'dragon-3': [186, 122, 72, -8], 'dragon-4': [172, 121, 72, -8],
    'rabbit-1': [207, 232, 100, 8], 'rabbit-2': [168, 168, 80, 14], 'rabbit-3': [156, 152, 75, 6], 'rabbit-4': [161, 152, 75, 6]
  };
  /** 小头像里帽子太小认不出来：帽沿最少这么宽（屏幕像素），宁可比头略大 */
  const MIN_BRIM = 14;
  // 帽子：朱红的绒布帽身微微歪向一边，雪白的绒边和绒球（viewBox 100×100，帽沿中心在 50,80，帽沿宽 84）
  const HAT_SVG = '<svg class="wh-hat-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs>' +
    '<linearGradient id="wh-red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2654a"/><stop offset=".55" stop-color="#c0402c"/><stop offset="1" stop-color="#8e2a1e"/></linearGradient>' +
    '<radialGradient id="wh-fur" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f2efe8"/><stop offset="1" stop-color="#d9d3c6"/></radialGradient></defs>' +
    '<path d="M16 76C22 52 36 26 58 14c10-5 19-3 22 4 3 6-1 12-8 14-6 2-9 8-8 16l3 28Z" fill="url(#wh-red)" stroke="#7a2418" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M28 64C34 46 44 30 58 21" fill="none" stroke="#f08a70" stroke-width="3" stroke-linecap="round" opacity=".55"/>' +
    '<rect x="8" y="70" width="84" height="18" rx="9" fill="url(#wh-fur)" stroke="#c9c2b3" stroke-width="1.2"/>' +
    '<path d="M14 76q6-3 12 0t12 0 12 0 12 0 12 0 12 0" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".8"/>' +
    '<circle cx="80" cy="24" r="10" fill="url(#wh-fur)" stroke="#c9c2b3" stroke-width="1.2"/><circle cx="77" cy="21" r="3.2" fill="#ffffff" opacity=".9"/></svg>';
  /** 叠在四态图上的帽子。frame：图片在取景框里的位置（SpiritPetArt.place 的 left、top、width、height，百分比）；不给就是图片铺满取景框 */
  function overlay(speciesId, stage, frame, force) {
    if (!(force || wearing(speciesId))) return '';
    const a = ART[speciesId + '-' + Math.max(1, Math.min(4, Number(stage) || 1))];
    if (!a) return '';
    const size = global.SpiritPetArt && global.SpiritPetArt.size ? global.SpiritPetArt.size(speciesId, stage) : null;
    if (!size) return '';
    const f = frame || { left: 0, top: 0, width: 100, height: 100 };
    const w = a[2] / size[0] * f.width / .84, left = f.left + a[0] / size[0] * f.width - w * .5, top = f.top + a[1] / size[1] * f.height;
    // 帽子图的高按宽算（正方形画布），帽沿中心在 (50%, 80%)：所以 top 再往上挪 0.8 个帽子高；高度占取景框高的比例＝宽 × 取景框宽高比，这里交给 aspect-ratio
    return '<span class="wh-hat" aria-hidden="true" style="left:' + left.toFixed(2) + '%;top:' + top.toFixed(2) + '%;width:' + w.toFixed(2) + '%;transform:translateY(-80%) rotate(' + a[3] + 'deg)">' + HAT_SVG + '</span>';
  }
  // 页面里的四态图：新出现的、状态变了的，都重新摆一遍帽子。帽子是图片的兄弟节点，绝对定位在同一个父元素里（父元素原来是 static 的改成 relative）
  const ART_SRC = /pet-art\/([a-z]+)-([1-4])\.webp/;
  const tracked = new Set();
  function position(img, span) {
    const parent = img.parentElement, a = span && ART[span.dataset.key];
    if (!parent || !a || !img.naturalWidth) return;
    const pr = parent.getBoundingClientRect(), ir = img.getBoundingClientRect(), style = global.getComputedStyle(img);
    let x = ir.left - pr.left - parent.clientLeft, y = ir.top - pr.top - parent.clientTop, w = ir.width, h = ir.height;
    if (!w || !h) return;
    if (style.objectFit === 'contain' || style.objectFit === 'scale-down') {   // 图片在框里留了边：按原图比例算出真正画出来的那一块
      const k = Math.min(w / img.naturalWidth, h / img.naturalHeight), cw = img.naturalWidth * k, ch = img.naturalHeight * k;
      const pos = String(style.objectPosition || '50% 50%').split(/\s+/).map(v => (/%$/.test(v) ? parseFloat(v) / 100 : v === 'left' || v === 'top' ? 0 : v === 'right' || v === 'bottom' ? 1 : .5));
      x += (w - cw) * (pos[0] ?? .5); y += (h - ch) * (pos[1] ?? .5); w = cw; h = ch;
    }
    const kx = w / img.naturalWidth, ky = h / img.naturalHeight, hatW = Math.max(a[2] * kx, MIN_BRIM) / .84;
    span.style.left = (x + a[0] * kx - hatW / 2).toFixed(1) + 'px'; span.style.top = (y + a[1] * ky).toFixed(1) + 'px'; span.style.width = hatW.toFixed(1) + 'px';
    span.style.transform = 'translateY(-80%) rotate(' + a[3] + 'deg)';
  }
  function decorate(img) {
    const m = ART_SRC.exec(img.getAttribute('src') || ''), key = m && m[1] + '-' + m[2];
    let span = img.__winterHat || null;
    const want = !!(m && !/-shadow/.test(img.getAttribute('src') || '') && ART[key] && wearing(m[1]) && img.isConnected);
    if (!want) { if (span) { span.remove(); img.__winterHat = null; } tracked.delete(img); return; }
    if (!span || span.parentElement !== img.parentElement) {
      span?.remove();
      span = doc.createElement('span'); span.className = 'wh-hat'; span.setAttribute('aria-hidden', 'true'); span.innerHTML = HAT_SVG;
      span.style.cssText = 'position:absolute;display:block;aspect-ratio:1/1;pointer-events:none;transform-origin:50% 80%';   // 摆位置离不开的几条直接写上，没载入 winter-decor.css 的页面也摆得对
      const parent = img.parentElement;
      if (global.getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      img.insertAdjacentElement('afterend', span); img.__winterHat = span;
      if (!img.complete) img.addEventListener('load', () => position(img, img.__winterHat), { once: true });
    }
    span.dataset.key = key; tracked.add(img);
    position(img, span);
  }
  function rescan() {
    if (!doc) return;
    for (const img of [...tracked]) if (!img.isConnected) { img.__winterHat?.remove(); tracked.delete(img); }
    doc.querySelectorAll('img[src*="pet-art/"]').forEach(decorate);
  }
  const doc = global.document;
  if (doc && global.MutationObserver) {
    let queued = 0;
    const later = () => { if (!queued) queued = global.requestAnimationFrame ? global.requestAnimationFrame(() => { queued = 0; rescan(); }) : setTimeout(() => { queued = 0; rescan(); }, 16); };
    const start = () => {
      new global.MutationObserver(records => { if (records.some(r => [...r.addedNodes].some(n => n.nodeType === 1 && (n.tagName === 'IMG' || n.querySelector?.('img[src*="pet-art/"]'))) || r.type === 'attributes')) later(); })
        .observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
      global.addEventListener('resize', later);
      // 图片跟着界面的动画挪动、换页时重新量（每秒最多几次，只在有帽子要摆的时候）
      setInterval(() => { if (tracked.size) for (const img of tracked) position(img, img.__winterHat); }, 700);
    };
    if (doc.body) start(); else doc.addEventListener('DOMContentLoaded', start, { once: true });
  }
  /** 小图标：置办界面里那顶帽子的样子 */
  const icon = cls => '<span class="wh-hat-icon ' + (cls || '') + '" aria-hidden="true">' + HAT_SVG + '</span>';

  // ---------- 二、三维模型上的帽子 ----------
  // 挂在模型的头骨（各家模型的骨骼里都有 head／Head）上，跟着头一起动。位置、大小按头骨管的那一片网格量出来（头顶的高处、头的宽窄），
  // 再按物种微调（MODEL：沿头骨上方的抬高、前后、大小、歪的角度；null＝这一只不戴）
  // stages：某个成长阶段单独调（12-09 出图核对：金芽幼鹿的枝角也算在头上，帽子会顶在角尖上，压低、缩小）
  // 三维模型（12-09 逐只从正前方、侧面拉近核对过，见 test/stage380/hat3d-close.html）：头顶按头骨蒙皮顶点的高处量（topQ，默认 0.88 那一层），
  // lift 是再往上（正）／往下（负）挪多少（按头宽算）——鹿角、龙角、凤冠也挂在头骨上，量出来的“头顶”偏高，这几只往下挪，让帽沿落在头骨上；
  // forward 往脸的方向挪（按头宽算）；size 帽沿宽占头宽；tilt 往后仰多少（弧度）。stages 里按成长阶段单独调
  const MODEL = {
    deer: { lift: 0, forward: .1, size: .75, tilt: .25, stages: { 1: { lift: -.4, size: .66 }, 2: { lift: -.5, size: .66 }, 3: { lift: -.2 }, 4: { lift: -.2 } } },
    cloudfox: { lift: 0, forward: .05, size: .82, tilt: .2 }, tiger: { lift: 0, forward: .05, size: .85, tilt: .2 },
    moonhare: { lift: 0, forward: 0, size: .75, tilt: .2, stages: { 2: { lift: -.4, size: .9, forward: .35 }, 3: { lift: -.12, size: .68 }, 4: { lift: -.1, size: .68 } } },   // 觉醒的凤冠又高又密：帽子往前挪到额头上，冠羽在帽子后面
    sproutdeer: { lift: 0, forward: .05, size: .8, tilt: .2 },
    dragon: { lift: 0, forward: .1, size: .78, tilt: .2, stages: { 3: { lift: -.6 }, 4: { lift: -.6 } } },
    rabbit: { lift: 0, forward: 0, size: .82, tilt: .25 }
  };
  const dressed = new Set();
  /** 头骨：名字是 head／Head 的骨头；有的模型里同名的骨头不止一根（换过手臂、眼睛的那几只），取蒙皮真正用到的那一根 */
  function findHead(root) {
    const heads = [], used = new Set();
    root.traverse(node => { if (node.isBone && /^head$/i.test(node.name)) heads.push(node); if (node.isSkinnedMesh && node.skeleton) node.skeleton.bones.forEach(bone => used.add(bone)); });
    return heads.find(bone => used.has(bone)) || heads[0] || null;
  }
  /** 头骨管的那一片网格（先认权重过半的顶点；有的模型头上的权重分得散，就降到三成、一成半），在模型现在的姿势下的世界坐标：
   *  取头的中心、宽窄和头顶的高度（去掉最高的一成，免得角、耳朵尖把帽子顶上天） */
  function measureHead(root, head, T, topQ) {
    for (const least of [.5, .3, .15]) { const m = measureHeadAt(root, head, T, least, topQ); if (m) return m; }
    return null;
  }
  function measureHeadAt(root, head, T, least, topQ = .88) {
    const pts = [], v = new T.Vector3();
    root.updateMatrixWorld(true);
    root.traverse(mesh => {
      if (!mesh.isSkinnedMesh || !mesh.skeleton) return;
      const index = mesh.skeleton.bones.indexOf(head);
      if (index < 0) return;
      const pos = mesh.geometry.attributes.position, si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
      if (!pos || !si || !sw) return;
      const step = Math.max(1, Math.floor(pos.count / 6000));
      for (let i = 0; i < pos.count; i += step) {
        let weight = 0, other = 0;
        for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (si.getComponent(i, k) === index) weight += w; else other = Math.max(other, w); }
        // 头骨的权重过了门槛，或者它是这个顶点最大的那一份（有的模型头上的权重分给好几根骨头，单看门槛只剩眼睛那几块）
        if (weight < least && !(weight >= .2 && weight >= other)) continue;
        v.fromBufferAttribute(pos, i);
        mesh.applyBoneTransform ? mesh.applyBoneTransform(i, v) : mesh.boneTransform?.(i, v);
        pts.push(v.clone().applyMatrix4(mesh.matrixWorld));
      }
    });
    if (pts.length < 20) return null;
    const ys = pts.map(p => p.y).sort((a, b) => a - b), q = f => ys[Math.min(ys.length - 1, Math.floor(f * ys.length))];
    const top = q(topQ), low = q(.2), high = q(.88);
    const crown = pts.filter(p => p.y >= q(Math.max(0, topQ - .18)) && p.y <= top);
    const cx = crown.reduce((s, p) => s + p.x, 0) / crown.length, cz = crown.reduce((s, p) => s + p.z, 0) / crown.length;
    const mid = pts.filter(p => p.y >= q(.45) && p.y <= q(.75));
    const spread = Math.max(...mid.map(p => Math.hypot(p.x - cx, p.z - cz)), .001);
    // 头宽只按头的大轮廓量（和取哪一层当头顶无关），帽子大小不会因为把帽子往下放而变小
    return { crown: new T.Vector3(cx, top, cz), width: Math.min(spread * 1.6, (high - low) * 1.6) };
  }
  function hatMesh(T, width) {
    const group = new T.Group(); group.name = 'spirit-winter-hat';
    const red = new T.MeshStandardMaterial({ color: 0xc4432f, roughness: .78 }), fur = new T.MeshStandardMaterial({ color: 0xf6f3ec, roughness: .95 });
    // 帽身：一段微微弯向一侧的锥（几节圆柱拼成），帽沿一圈绒、顶上一个绒球
    const r = width / 2, h = width * 1.05;
    const segments = [[r * .92, r * .7, h * .34, 0, 0], [r * .7, r * .44, h * .3, .08, .32], [r * .44, r * .18, h * .26, .2, .58]];
    let y = 0, x = 0;
    for (const [rb, rt, sh, lean] of segments) {
      const part = new T.Mesh(new T.CylinderGeometry(rt, rb, sh, 14), red); part.position.set(x + lean * r, y + sh / 2, 0); part.rotation.z = -lean * .9; group.add(part); y += sh * .92; x += lean * r * .6;
    }
    const tip = new T.Mesh(new T.SphereGeometry(r * .24, 12, 8), fur); tip.position.set(x + r * .45, y + r * .05, 0); group.add(tip);
    const brim = new T.Mesh(new T.TorusGeometry(r * .92, r * .2, 8, 22), fur); brim.rotation.x = Math.PI / 2; brim.position.y = r * .06; group.add(brim);
    group.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } });
    return group;
  }
  function undress(root) {
    const old = root.userData.winterHat;
    if (old) { old.removeFromParent(); old.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); root.userData.winterHat = null; }
  }
  /** 三维灵宠戴不戴帽子：照现在的状态挂上或取下（田里、灵宠小屋都调它；模型换了、状态变了再调一次就行） */
  function dress(root, speciesId, stage, T) {
    if (!root || !T) return false;
    root.userData.winterHatFor = { speciesId, stage, T };
    dressed.add(root);
    undress(root);
    const tune = MODEL[speciesId] && { ...MODEL[speciesId], ...((MODEL[speciesId].stages || {})[stage] || {}) };
    if (!wearing(speciesId) || !tune) return false;
    const head = findHead(root);
    if (!head) return false;
    const m = measureHead(root, head, T, tune.topQ);
    if (!m) return false;
    const hat = hatMesh(T, m.width * tune.size);
    // 世界坐标里的帽子位置、朝向，换算到头骨底下，之后跟着头动。朝向按灵宠自己的前后（模型的 +Z 是脸朝的方向）：帽身朝上、
    // 帽尖（帽子模型的 +X）朝头的后方、整顶帽子往后仰 tilt——田里的灵宠不管戴上时朝哪边走，帽尖都在脑后
    root.updateMatrixWorld(true);
    const up = new T.Vector3(0, 1, 0), fwd = new T.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new T.Quaternion()));
    fwd.y = 0; if (fwd.lengthSq() < 1e-8) fwd.set(0, 0, 1); fwd.normalize();
    const back = fwd.clone().negate(), side = new T.Vector3().crossVectors(back, up).normalize();
    const turn = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(back, up, side)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -tune.tilt));
    const seat = m.crown.clone().add(new T.Vector3(0, m.width * tune.lift, 0)).addScaledVector(fwd, m.width * (tune.forward || 0));
    const world = new T.Matrix4().compose(seat, turn, new T.Vector3(1, 1, 1));
    const local = new T.Matrix4().copy(head.matrixWorld).invert().multiply(world);
    local.decompose(hat.position, hat.quaternion, hat.scale);
    head.add(hat);
    root.userData.winterHat = hat;
    return true;
  }
  function refreshModels() {
    for (const root of [...dressed]) {
      if (!root.parent) { dressed.delete(root); continue; }
      const f = root.userData.winterHatFor;
      if (f) dress(root, f.speciesId, f.stage, f.T);
    }
  }
  // ---------- 三、灵宠小屋里的“冬日红绒帽”小窗：置办、给每一只戴上或摘下（只在 12 月出现，入口在灵宠面板顶上） ----------
  const E = value => String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const fmt = value => (Number(value) || 0).toLocaleString('zh-CN');
  let panel = null;
  function panelHTML(snap) {
    const w = (snap.ext && snap.ext.winter) || { open: false, hat: {} }, hat = w.hat || {}, trial = !!(snap.trial || (snap.ext && snap.ext.trial));
    const pets = (snap.pets && snap.pets.collection) || [], stones = Number(snap.wallet && snap.wallet.stones) || 0, price = Number(hat.stones) || 0, lack = trial ? 0 : price - stones;
    const tag = w.open ? (w.daysLeft <= 1 ? '冬日限定 · 今天是最后一天' : '冬日限定 · 还剩 ' + w.daysLeft + ' 天') : '冬日限定 · 每年 12 月';
    let body;
    if (!w.open) body = '<p class="wh-note">冬日红绒帽只在每年 12 月出售和显示；其余月份不显示，买过的帽子一直留着，来年 12 月自动再戴上。</p>';
    else if (!hat.owned) body = '<div class="wh-buy"><button type="button" class="pq-btn pq-btn-gold pq-btn-wide" data-wh="buy"' + (lack > 0 ? ' disabled' : '') + '>置办 · ' + fmt(price) + ' 灵石</button>' +
      '<p class="wh-note">' + (trial ? '试玩身份不扣灵石（同学置办要 ' + fmt(price) + ' 灵石）。' : lack > 0 ? '灵石还差 ' + fmt(lack) + '。' : '现有灵石 ' + fmt(stones) + '。') + '</p></div>';
    else if (!pets.length) body = '<p class="wh-note">帽子已经置办好了。和灵宠结缘以后，它就会戴上。</p>';
    else body = '<ul class="wh-pets">' + pets.map(pet => {
      const id = pet.speciesId || pet.id, on = !(hat.off || []).includes(id), url = global.SpiritPetArt && global.SpiritPetArt.url ? global.SpiritPetArt.url(id, pet.stage || 1) : '';
      return '<li><span class="wh-pic">' + (url ? '<img src="' + E(url) + '" alt="" decoding="async" draggable="false">' : '') + '</span><span class="wh-name"><b>' + E(pet.name || id) + '</b><small>' + (on ? '戴着红绒帽' : '没戴') + '</small></span>' +
        '<button type="button" class="pq-btn ' + (on ? 'pq-btn-line' : 'pq-btn-gold') + '" data-wh="wear" data-species="' + E(id) + '" data-on="' + (on ? '0' : '1') + '">' + (on ? '摘下' : '戴上') + '</button></li>';
    }).join('') + '</ul>';
    return '<div class="wh-card"><button type="button" class="wh-close" data-wh="close" aria-label="关闭">×</button><header class="wh-head"><span class="wh-eyebrow">' + E(tag) + '</span><h2 id="wh-panel-title">冬日红绒帽</h2></header>' +
      '<div class="wh-hero">' + icon('wh-hero-hat') + '<p>一顶红白绒帽，买一次所有灵宠都能戴；每只可以单独戴上、摘下。灵田里跟着你的灵宠、灵宠小屋、灵契的头像上都看得到。</p></div>' + body +
      '<p class="wh-foot">只在每年 12 月出售和显示；其余月份不显示，帽子一直留着，来年 12 月自动再戴上。</p></div>';
  }
  function openPanel(engine) {
    if (!doc || !engine || typeof engine.getSnapshot !== 'function') return;
    closePanel();
    panel = doc.createElement('dialog'); panel.className = 'wh-panel'; panel.setAttribute('aria-labelledby', 'wh-panel-title');
    const draw = () => { if (panel) panel.innerHTML = panelHTML(engine.getSnapshot()); };
    draw();
    const stop = typeof engine.subscribe === 'function' ? engine.subscribe(draw) : null;
    panel.addEventListener('close', () => { stop && stop(); panel?.remove(); panel = null; });
    let busy = false;
    panel.addEventListener('click', async event => {
      const target = event.target.closest('[data-wh]');
      if (!target || busy) return;
      if (target.dataset.wh === 'close') { closePanel(); return; }
      busy = true; target.disabled = true;
      const result = target.dataset.wh === 'buy' ? await engine.buyWinterHat() : await engine.wearWinterHat(target.dataset.species, target.dataset.on === '1');
      busy = false;
      if (result && !result.ok && result.message) { try { global.LingtianHost?.toast?.(result.message, 'error'); } catch (_) { /* 忽略 */ } }
      draw();
    });
    doc.body.appendChild(panel);
    try { panel.showModal(); } catch (_) { panel.setAttribute('open', ''); }
  }
  function closePanel() { if (!panel) return; try { panel.close(); } catch (_) { /* 已经关了 */ } panel?.remove(); panel = null; }
  /** 排查用：量一量这只模型的头（自测页用） */
  const measure = (root, T, topQ) => { const head = findHead(root); return head ? measureHead(root, head, T, topQ) : null; };
  global.SpiritPetHat = Object.freeze({ setState, wearing, overlay, icon, dress, undress, rescan, openPanel, closePanel, measure, ART, MODEL, HAT_SVG, get state() { return { ...state, off: state.off.slice() }; }, onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); } });
})(typeof window !== 'undefined' ? window : globalThis);
