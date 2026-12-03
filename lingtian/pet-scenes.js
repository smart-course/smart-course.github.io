/* 云间灵田 · 灵契插画（阶段 363，2026-12-03）。
 * 用户：“灵宠的挑战关卡，你能根据故事设计融入一些图画、画面吗？要有美感，灵宠可以用图片这种风格，在这个过程中也可以让学生看一下召唤的灵宠各成长阶段的样子。
 *        兔子隐藏款不要出现兔子的具体形象，可以用黑色轮廓代替。”
 * 每章四关各一幅水墨淡彩的场景，照故事画（瑶林花印、青丘芒草、夜枭古树、雷泽紫晶、丹穴晨曦、焦树新芽、玄岳乱石、山心泉眼、沧海珍珠、珊瑚礁、漩涡、水脉、霜上足迹、月湖、月宫桂下……），
 * 画里的灵宠是这一关对应的形态：第一关初生、第二关觉醒、第三关蜕变、第四关化境——走完一章正好看全四态。论道关对面画守关者。
 * 灵宠的图在 pet-art/（pet-art.js 给地址）；桂影兔没结缘时只用黑色剪影（不放真图的地址）。
 * 只产出 HTML 字符串，不碰数据、不发请求；样式在 pet-quest.css 的“插画”一节。
 *   SpiritPetScenes.scene({ speciesId, index, hidden, kind, guardianName, label })  一幅插画（index 0—3 是第几关）
 *   SpiritPetScenes.growth({ speciesId, revealed, current, hidden, names })        成长四态（四格）
 * 画面里没有宗教意味的形象（不画莲花、光环、打坐、八卦）。 */
(function (global) {
  'use strict';
  const W = 800, H = 360;
  let serial = 0;
  const r1 = n => Math.round(n * 10) / 10;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = text => { let h = 2166136261; for (const c of String(text)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

  // ---------- 画具 ----------
  // 每幅图一个 ctx：id 前缀（同一页上几幅图的渐变编号不重名）、随机数（同一关每次画得一样）、收集 <defs>
  function context(key) {
    const id = 'ps' + (++serial) + '-', rand = rng(hash(key)), defs = [];
    const grad = (name, stops, x2 = 0, y2 = 1) => { defs.push('<linearGradient id="' + id + name + '" x1="0" y1="0" x2="' + x2 + '" y2="' + y2 + '">' + stops.map(([o, c, a]) => '<stop offset="' + o + '" stop-color="' + c + '"' + (a === undefined ? '' : ' stop-opacity="' + a + '"') + '/>').join('') + '</linearGradient>'); return 'url(#' + id + name + ')'; };
    const radial = (name, stops, cx = .5, cy = .5, r = .5) => { defs.push('<radialGradient id="' + id + name + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '">' + stops.map(([o, c, a]) => '<stop offset="' + o + '" stop-color="' + c + '"' + (a === undefined ? '' : ' stop-opacity="' + a + '"') + '/>').join('') + '</radialGradient>'); return 'url(#' + id + name + ')'; };
    let k = 0;
    return { id, rand, defs, grad, radial, between: (a, b) => a + (b - a) * rand(), next: name => name + (++k) };
  }
  const sky = (c, stops) => '<rect width="' + W + '" height="' + H + '" fill="' + c.grad('sky', stops) + '"/>';
  function glow(c, name, cx, cy, r, color, op) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + c.radial(name, [[0, color, op], [1, color, 0]]) + '"/>'; }
  function sun(c, cx, cy, r, inner, outer) { return glow(c, 'sunglow', cx, cy, r * 4, outer, .55) + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + c.radial('sun', [[0, '#fffdf2'], [.6, inner], [1, outer]]) + '"/>'; }
  function moon(c, cx, cy, r, tint = '#fff8e2') {
    return glow(c, 'moonglow', cx, cy, r * 3.6, '#dfe8ff', .35) + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + c.radial('moon', [[0, '#ffffff'], [.75, tint], [1, '#e9dcb4']], .42, .38, .7) + '"/>' +
      '<circle cx="' + r1(cx - r * .3) + '" cy="' + r1(cy + r * .18) + '" r="' + r1(r * .16) + '" fill="#e6dab8" opacity=".55"/><circle cx="' + r1(cx + r * .28) + '" cy="' + r1(cy - r * .25) + '" r="' + r1(r * .1) + '" fill="#e6dab8" opacity=".45"/>';
  }
  function stars(c, n, color = '#fffbe6', top = 170) {
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = c.between(10, W - 10), y = c.between(8, top), s = c.between(.6, 1.9);
      out += c.rand() < .25 ? '<path class="ps-twinkle" style="animation-delay:' + r1(c.rand() * 4) + 's" d="M' + r1(x) + ' ' + r1(y - s * 3) + 'l' + r1(s * .7) + ' ' + r1(s * 2.3) + ' ' + r1(s * 2.3) + ' ' + r1(s * .7) + '-' + r1(s * 2.3) + ' ' + r1(s * .7) + '-' + r1(s * .7) + ' ' + r1(s * 2.3) + '-' + r1(s * .7) + '-' + r1(s * 2.3) + '-' + r1(s * 2.3) + '-' + r1(s * .7) + ' ' + r1(s * 2.3) + '-' + r1(s * .7) + 'Z" fill="' + color + '"/>'
        : '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(s * .6) + '" fill="' + color + '" opacity="' + r1(c.between(.35, .9)) + '"/>';
    }
    return out;
  }
  // 远山：水墨晕开（上实下虚），峰的高低随机但每次一样
  function ridge(c, name, y, amp, color, op, n = 8, jag = .3) {
    let d = 'M0 ' + H + ' L0 ' + r1(y - amp * c.between(.1, .5));
    const step = W / n;
    for (let i = 1; i <= n; i++) {
      const x = i * step, py = y - amp * c.between(.2, 1), cx = x - step / 2 + c.between(-step * .25, step * .25), cy = py - amp * c.between(0, jag) - amp * .25;
      d += ' Q' + r1(cx) + ' ' + r1(cy) + ' ' + r1(x) + ' ' + r1(py);
    }
    d += ' L' + W + ' ' + H + ' Z';
    return '<path d="' + d + '" fill="' + c.grad(name, [[0, color, op], [.55, color, op * .55], [1, color, 0]]) + '"/>';
  }
  function mist(c, name, y, h, op = .8, color = '#ffffff') { return '<rect class="ps-mist" x="-80" y="' + r1(y) + '" width="' + (W + 160) + '" height="' + r1(h) + '" fill="' + c.grad(name, [[0, color, 0], [.5, color, op], [1, color, 0]]) + '"/>'; }
  function cloud(c, cx, cy, w, color, op) {
    let out = '<g opacity="' + op + '">';
    const n = 5;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); out += '<ellipse cx="' + r1(cx - w / 2 + w * t) + '" cy="' + r1(cy - Math.sin(t * Math.PI) * w * .1) + '" rx="' + r1(w * c.between(.16, .24)) + '" ry="' + r1(w * c.between(.07, .11)) + '" fill="' + color + '"/>'; }
    return out + '</g>';
  }
  // 雾里的林子：细树干＋几团晕开的树冠（中间浓、边上化开，像水墨淡彩），远的淡、近的浓
  const foliage = (c, color, op = .9) => c.radial(c.next('leaf'), [[0, color, op], [.55, color, op * .72], [1, color, 0]]);
  function forest(c, x0, x1, y, h, color, op, n = 12) {
    const fill = foliage(c, color);
    let out = '<g opacity="' + op + '">';
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * (i + c.between(-.35, .35)) / n, th = h * c.between(.62, 1.12), lean = c.between(-5, 5), r = h * c.between(.15, .23);
      out += '<path d="M' + r1(x) + ' ' + y + ' Q' + r1(x + lean * .5) + ' ' + r1(y - th * .5) + ' ' + r1(x + lean) + ' ' + r1(y - th * .82) + '" stroke="' + color + '" stroke-width="' + r1(c.between(1.4, 2.8)) + '" fill="none" stroke-linecap="round" opacity=".85"/>';
      for (let b = 0; b < 4; b++) out += '<circle cx="' + r1(x + lean + c.between(-r * .75, r * .75)) + '" cy="' + r1(y - th * .86 + c.between(-r * .7, r * .35)) + '" r="' + r1(r * c.between(.55, 1)) + '" fill="' + fill + '"/>';
    }
    return out + '</g>';
  }
  function pine(x, y, s, color, op = 1) {
    let out = '<g opacity="' + op + '"><path d="M' + x + ' ' + y + 'v' + r1(-26 * s) + '" stroke="' + color + '" stroke-width="' + r1(3 * s) + '"/>';
    for (let i = 0; i < 4; i++) { const ty = y - 18 * s - i * 14 * s, w = (34 - i * 7) * s; out += '<path d="M' + r1(x - w) + ' ' + r1(ty) + ' Q' + x + ' ' + r1(ty - 20 * s) + ' ' + r1(x + w) + ' ' + r1(ty) + ' Q' + x + ' ' + r1(ty - 6 * s) + ' ' + r1(x - w) + ' ' + r1(ty) + 'Z" fill="' + color + '"/>'; }
    return out + '</g>';
  }
  // 古树：粗壮的树干带根、两根大枝，树冠是一穹十几团晕开的叶团（浓淡两色）；antler=true 时枝条垂下来、每一根都像鹿角（瑶林深处）
  function bigTree(c, x, y, s, trunk, canopy, op = 1, antler = false, shade = null) {
    const P = (dx, dy) => r1(x + dx * s) + ' ' + r1(y + dy * s);
    const light = foliage(c, canopy, .95), dark = foliage(c, shade || canopy, .8);
    let out = '<g opacity="' + op + '">';
    // 树冠后面一层（浓）
    for (let i = 0; i < 9; i++) { const a = c.between(Math.PI * 1.05, Math.PI * 1.95), d = Math.sqrt(c.rand()); out += '<circle cx="' + r1(x + Math.cos(a) * d * 125 * s) + '" cy="' + r1(y - 196 * s + Math.sin(a) * d * 62 * s) + '" r="' + r1(c.between(30, 48) * s) + '" fill="' + dark + '"/>'; }
    // 树干和根
    out += '<path d="M' + P(-34, 0) + ' C' + P(-20, -10) + ' ' + P(-16, -52) + ' ' + P(-14, -100) + ' C' + P(-13, -138) + ' ' + P(-30, -160) + ' ' + P(-56, -180) + ' L' + P(-48, -188) +
      ' C' + P(-26, -172) + ' ' + P(-10, -162) + ' ' + P(-2, -150) + ' C' + P(6, -170) + ' ' + P(30, -184) + ' ' + P(56, -192) + ' L' + P(60, -184) + ' C' + P(36, -170) + ' ' + P(14, -140) + ' ' + P(14, -100) +
      ' C' + P(16, -52) + ' ' + P(20, -10) + ' ' + P(36, 0) + 'Z" fill="' + trunk + '"/>' +
      '<path d="M' + P(-30, 0) + ' q' + r1(-18 * s) + ' ' + r1(2 * s) + ' ' + r1(-30 * s) + ' ' + r1(10 * s) + ' M' + P(32, 0) + ' q' + r1(18 * s) + ' ' + r1(2 * s) + ' ' + r1(30 * s) + ' ' + r1(12 * s) + '" stroke="' + trunk + '" stroke-width="' + r1(6 * s) + '" fill="none" stroke-linecap="round"/>' +
      '<path d="M' + P(-6, -20) + ' C' + P(-4, -60) + ' ' + P(-8, -90) + ' ' + P(-4, -130) + '" stroke="#ffffff" stroke-width="' + r1(2 * s) + '" fill="none" opacity=".18"/>';
    // 树冠前面一层（淡）
    for (let i = 0; i < 12; i++) { const a = c.between(Math.PI * 1.02, Math.PI * 1.98), d = Math.sqrt(c.rand()); out += '<circle cx="' + r1(x + Math.cos(a) * d * 120 * s) + '" cy="' + r1(y - 206 * s + Math.sin(a) * d * 58 * s) + '" r="' + r1(c.between(24, 40) * s) + '" fill="' + light + '"/>'; }
    if (antler) {
      // 垂下来的枝条，每一根都分出几个叉，像鹿角
      for (let i = 0; i < 6; i++) {
        const bx = x + (-105 + i * 42) * s, by = y - c.between(170, 205) * s, len = c.between(70, 110) * s, dir = i < 3 ? -1 : 1;
        out += '<path d="M' + r1(bx) + ' ' + r1(by) + ' q' + r1(dir * 14 * s) + ' ' + r1(len * .45) + ' ' + r1(dir * 6 * s) + ' ' + r1(len) + '" stroke="' + trunk + '" stroke-width="' + r1(3.2 * s) + '" fill="none" stroke-linecap="round" opacity=".9"/>';
        for (let t = 1; t <= 3; t++) { const ty = by + len * t / 4, tx = bx + dir * 9 * s * Math.sin(t); out += '<path d="M' + r1(tx) + ' ' + r1(ty) + ' l' + r1(dir * c.between(10, 16) * s) + ' ' + r1(-c.between(8, 13) * s) + ' l' + r1(dir * c.between(2, 6) * s) + ' ' + r1(-c.between(5, 9) * s) + '" stroke="' + trunk + '" stroke-width="' + r1(2.2 * s) + '" fill="none" stroke-linecap="round" opacity=".85"/>'; }
      }
    }
    return out + '</g>';
  }
  function tufts(c, x0, x1, y, h, color, n, op = 1) {
    let out = '<g opacity="' + op + '">';
    for (let i = 0; i < n; i++) {
      const x = c.between(x0, x1), hh = h * c.between(.5, 1.1), bend = c.between(-.6, .9) * hh * .5;
      for (let k = -1; k <= 1; k++) out += '<path d="M' + r1(x + k * 3) + ' ' + y + ' q' + r1(bend * .4 + k * 2) + ' ' + r1(-hh * .6) + ' ' + r1(bend + k * 5) + ' ' + r1(-hh) + '" stroke="' + color + '" stroke-width="' + r1(c.between(1.6, 2.8)) + '" fill="none" stroke-linecap="round"/>';
    }
    return out + '</g>';
  }
  // 芒草：高高弯向一边，顶上一簇银白的穗
  function silvergrass(c, x0, x1, y, h, color, plume, n, op = 1) {
    let out = '<g class="ps-sway" opacity="' + op + '">';
    for (let i = 0; i < n; i++) {
      const x = c.between(x0, x1), hh = h * c.between(.7, 1.15), lean = hh * c.between(.25, .5), tx = x + lean, ty = y - hh;
      out += '<path d="M' + r1(x) + ' ' + y + ' Q' + r1(x + lean * .15) + ' ' + r1(y - hh * .6) + ' ' + r1(tx) + ' ' + r1(ty) + '" stroke="' + color + '" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        '<path d="M' + r1(tx) + ' ' + r1(ty) + ' q' + r1(lean * .25) + ' ' + r1(hh * .06) + ' ' + r1(lean * .5) + ' ' + r1(hh * .2) + '" stroke="' + plume + '" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/>';
    }
    return out + '</g>';
  }
  function blossoms(c, n, x0, x1, y0, y1, colors, size = 4, op = 1) {
    let out = '<g opacity="' + op + '">';
    for (let i = 0; i < n; i++) {
      const x = c.between(x0, x1), y = c.between(y0, y1), s = size * c.between(.6, 1.2), col = colors[Math.floor(c.rand() * colors.length)];
      out += '<g transform="translate(' + r1(x) + ' ' + r1(y) + ')">' + [0, 72, 144, 216, 288].map(a => '<circle cx="' + r1(Math.cos(a * Math.PI / 180) * s) + '" cy="' + r1(Math.sin(a * Math.PI / 180) * s) + '" r="' + r1(s * .62) + '" fill="' + col + '"/>').join('') + '<circle r="' + r1(s * .38) + '" fill="#f2d77e"/></g>';
    }
    return out + '</g>';
  }
  function crystal(x, y, s, light, dark, op = 1) {
    const p = (dx, w, h) => '<path d="M' + r1(x + dx * s) + ' ' + y + ' l' + r1(-w * s) + ' ' + r1(-h * .72 * s) + ' l' + r1(w * s) + ' ' + r1(-h * .28 * s) + ' l' + r1(w * s) + ' ' + r1(h * .28 * s) + ' l' + r1(-w * s) + ' ' + r1(h * .72 * s) + 'Z" fill="' + light + '"/><path d="M' + r1(x + dx * s) + ' ' + y + ' l0 ' + r1(-h * s) + ' l' + r1(w * s) + ' ' + r1(h * .28 * s) + ' l' + r1(-w * s) + ' ' + r1(h * .72 * s) + 'Z" fill="' + dark + '" opacity=".75"/>';
    return '<g opacity="' + op + '">' + p(-16, 9, 52) + p(14, 8, 44) + p(0, 13, 84) + '</g>';
  }
  function bolt(x, y, len, color, cls = 'ps-flash') {
    let d = 'M' + x + ' ' + y, cx = x, cy = y;
    const steps = 6;
    for (let i = 0; i < steps; i++) { cx += (i % 2 ? -1 : 1) * len * .09; cy += len / steps; d += ' L' + r1(cx) + ' ' + r1(cy); }
    return '<g class="' + cls + '"><path d="' + d + '" stroke="' + color + '" stroke-width="7" opacity=".28" fill="none" stroke-linejoin="round"/><path d="' + d + '" stroke="#fdf8ff" stroke-width="2.2" fill="none" stroke-linejoin="round"/></g>';
  }
  function rocks(c, x, y, s, color, shade, n = 3) {
    let out = '';
    for (let i = 0; i < n; i++) {
      const cx = x + (i - (n - 1) / 2) * 34 * s + c.between(-6, 6), w = c.between(20, 34) * s, h = c.between(14, 26) * s;
      out += '<path d="M' + r1(cx - w) + ' ' + y + ' L' + r1(cx - w * .7) + ' ' + r1(y - h * .8) + ' L' + r1(cx - w * .1) + ' ' + r1(y - h) + ' L' + r1(cx + w * .6) + ' ' + r1(y - h * .7) + ' L' + r1(cx + w) + ' ' + y + 'Z" fill="' + color + '"/>' +
        '<path d="M' + r1(cx - w * .1) + ' ' + r1(y - h) + ' L' + r1(cx + w * .6) + ' ' + r1(y - h * .7) + ' L' + r1(cx + w) + ' ' + y + ' L' + r1(cx + w * .1) + ' ' + y + 'Z" fill="' + shade + '" opacity=".6"/>';
    }
    return out;
  }
  function waves(c, y, top, bottom, n = 3, name = 'sea') {
    let out = '<rect x="0" y="' + y + '" width="' + W + '" height="' + (H - y) + '" fill="' + c.grad(name, [[0, top], [1, bottom]]) + '"/>';
    for (let i = 0; i < n; i++) {
      const yy = y + 10 + i * (H - y) / (n + 1);
      let d = 'M-20 ' + r1(yy);
      for (let x = -20; x <= W + 40; x += 40) d += ' q20 ' + r1(-c.between(3, 7)) + ' 40 0';
      out += '<path class="ps-wave" style="animation-delay:' + r1(i * .8) + 's" d="' + d + '" stroke="#ffffff" stroke-width="1.6" fill="none" opacity="' + r1(.5 - i * .1) + '"/>';
    }
    return out;
  }
  function pearls(c, n, x0, x1, y0, y1) {
    let out = '';
    for (let i = 0; i < n; i++) { const x = c.between(x0, x1), y = c.between(y0, y1), r = c.between(2.6, 4.6); out += '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '" fill="#fbf7ef"/><circle cx="' + r1(x - r * .3) + '" cy="' + r1(y - r * .35) + '" r="' + r1(r * .35) + '" fill="#fff"/><circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '" fill="none" stroke="#d8cdb6" stroke-width=".6"/>'; }
    return out;
  }
  function coral(c, x, y, s, color) {
    let out = '<g stroke="' + color + '" stroke-width="' + r1(5 * s) + '" fill="none" stroke-linecap="round">';
    const grow = (x0, y0, ang, len, depth) => { if (depth > 3) return; const x1 = x0 + Math.cos(ang) * len, y1 = y0 - Math.sin(ang) * len; out += '<path d="M' + r1(x0) + ' ' + r1(y0) + ' L' + r1(x1) + ' ' + r1(y1) + '"/>'; grow(x1, y1, ang + c.between(.25, .5), len * .72, depth + 1); grow(x1, y1, ang - c.between(.25, .5), len * .72, depth + 1); };
    grow(x, y, Math.PI / 2, 34 * s, 0);
    return out + '</g>';
  }
  function bubbles(c, n, x0, x1, y0, y1) { let out = ''; for (let i = 0; i < n; i++) out += '<circle class="ps-rise" style="animation-delay:' + r1(c.rand() * 5) + 's" cx="' + r1(c.between(x0, x1)) + '" cy="' + r1(c.between(y0, y1)) + '" r="' + r1(c.between(1.5, 4.5)) + '" fill="none" stroke="#e8fbff" stroke-width="1" opacity=".7"/>'; return out; }
  function fireflies(c, n, x0, x1, y0, y1, color = '#f8ecaa') { let out = ''; for (let i = 0; i < n; i++) { const x = c.between(x0, x1), y = c.between(y0, y1); out += '<g class="ps-float" style="animation-delay:' + r1(c.rand() * 4) + 's"><circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="5" fill="' + color + '" opacity=".22"/><circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="1.6" fill="' + color + '"/></g>'; } return out; }
  function osmanthus(c, x, y, s, flip = 1) {
    let out = '<g transform="translate(' + x + ' ' + y + ') scale(' + flip + ' 1)"><path d="M0 0 C' + r1(40 * s) + ' ' + r1(-10 * s) + ' ' + r1(80 * s) + ' ' + r1(-40 * s) + ' ' + r1(150 * s) + ' ' + r1(-46 * s) + '" stroke="#5b4a3a" stroke-width="' + r1(4 * s) + '" fill="none" stroke-linecap="round"/>';
    for (let i = 0; i < 9; i++) { const t = i / 8, bx = 150 * s * t, by = -46 * s * t * t - c.between(-8, 8) * s; out += '<ellipse cx="' + r1(bx) + '" cy="' + r1(by) + '" rx="' + r1(9 * s) + '" ry="' + r1(4.5 * s) + '" transform="rotate(' + r1(c.between(-40, 40)) + ' ' + r1(bx) + ' ' + r1(by) + ')" fill="#5f7a52" opacity=".85"/>'; for (let k = 0; k < 3; k++) out += '<circle cx="' + r1(bx + c.between(-6, 6) * s) + '" cy="' + r1(by + c.between(-6, 6) * s) + '" r="' + r1(2.2 * s) + '" fill="#f2c94c"/>'; }
    return out + '</g>';
  }
  function lantern(x, y) {
    return '<g transform="translate(' + x + ' ' + y + ')"><circle r="34" fill="#ffd88a" opacity=".18"/><circle r="18" fill="#ffd88a" opacity=".25"/><path d="M0 -40 V-16" stroke="#6b5a44" stroke-width="2"/><rect x="-9" y="-16" width="18" height="24" rx="7" fill="#f6b85a"/><rect x="-9" y="-16" width="18" height="24" rx="7" fill="none" stroke="#9a5a2a" stroke-width="1.2"/><path d="M-6 -16h12M-6 8h12" stroke="#7a4a22" stroke-width="2"/></g>';
  }
  function palace(c, x, y, s, color, op) {
    const roof = (yy, w) => '<path d="M' + r1(x - w) + ' ' + r1(yy) + ' Q' + r1(x - w * .55) + ' ' + r1(yy - 6 * s) + ' ' + x + ' ' + r1(yy - 22 * s) + ' Q' + r1(x + w * .55) + ' ' + r1(yy - 6 * s) + ' ' + r1(x + w) + ' ' + r1(yy) + ' L' + r1(x + w * .82) + ' ' + r1(yy + 4 * s) + ' L' + r1(x - w * .82) + ' ' + r1(yy + 4 * s) + 'Z" fill="' + color + '"/>';
    return '<g opacity="' + op + '">' + roof(y - 52 * s, 60 * s) + '<rect x="' + r1(x - 40 * s) + '" y="' + r1(y - 48 * s) + '" width="' + r1(80 * s) + '" height="' + r1(26 * s) + '" fill="' + color + '"/>' + roof(y - 20 * s, 84 * s) + '<rect x="' + r1(x - 62 * s) + '" y="' + r1(y - 16 * s) + '" width="' + r1(124 * s) + '" height="' + r1(16 * s) + '" fill="' + color + '"/></g>';
  }
  function stairs(x, y, n, w, color, edge) { let out = ''; for (let i = 0; i < n; i++) { const yy = y - i * 13, ww = w * (1 - i * .07); out += '<rect x="' + r1(x - ww / 2) + '" y="' + r1(yy - 11) + '" width="' + r1(ww) + '" height="11" fill="' + color + '" opacity="' + r1(1 - i * .08) + '"/><path d="M' + r1(x - ww / 2) + ' ' + r1(yy - 11) + 'h' + r1(ww) + '" stroke="' + edge + '" stroke-width="1"/>'; } return out; }
  function windLines(c, n, color, op = .6) { let out = '<g class="ps-drift" opacity="' + op + '" stroke="' + color + '" fill="none" stroke-width="1.6" stroke-linecap="round">'; for (let i = 0; i < n; i++) { const x = c.between(40, W - 200), y = c.between(60, 230), l = c.between(70, 150); out += '<path d="M' + r1(x) + ' ' + r1(y) + ' q' + r1(l * .5) + ' ' + r1(-12) + ' ' + r1(l) + ' 0 q' + r1(14) + ' ' + r1(6) + ' ' + r1(6) + ' ' + r1(14) + '"/>'; } return out + '</g>'; }
  function stormClouds(c, x, y, w) { let out = '<g class="ps-drift-slow">'; for (let i = 0; i < 7; i++) out += '<ellipse cx="' + r1(x + c.between(-w / 2, w / 2)) + '" cy="' + r1(y + c.between(-18, 18)) + '" rx="' + r1(c.between(50, 90)) + '" ry="' + r1(c.between(22, 36)) + '" fill="#5a5f74" opacity="' + r1(c.between(.35, .6)) + '"/>'; return out + '</g>'; }
  function burntTree(x, y, s) { return '<g><path d="M' + r1(x - 10 * s) + ' ' + y + ' L' + r1(x - 6 * s) + ' ' + r1(y - 120 * s) + ' L' + r1(x - 30 * s) + ' ' + r1(y - 150 * s) + ' M' + r1(x - 5 * s) + ' ' + r1(y - 100 * s) + ' L' + r1(x + 26 * s) + ' ' + r1(y - 134 * s) + ' M' + r1(x - 6 * s) + ' ' + r1(y - 70 * s) + ' L' + r1(x - 34 * s) + ' ' + r1(y - 92 * s) + '" stroke="#3b2c26" stroke-width="' + r1(9 * s) + '" fill="none" stroke-linecap="round"/><path d="M' + r1(x - 14 * s) + ' ' + y + ' L' + r1(x - 8 * s) + ' ' + r1(y - 116 * s) + ' L' + r1(x + 2 * s) + ' ' + r1(y - 116 * s) + ' L' + r1(x + 10 * s) + ' ' + y + 'Z" fill="#2e221d"/></g>'; }
  function sprouts(c, x0, x1, y, n) { let out = ''; for (let i = 0; i < n; i++) { const x = c.between(x0, x1); out += '<path d="M' + r1(x) + ' ' + y + ' v-9" stroke="#5c9a4a" stroke-width="1.6"/><path d="M' + r1(x) + ' ' + (y - 8) + ' q-7 -3 -8 -9 q7 0 8 9 q1 -9 8 -9 q-1 6 -8 9Z" fill="#86cf6a"/>'; } return out; }
  function nest(x, y) { let out = '<g><ellipse cx="' + x + '" cy="' + y + '" rx="44" ry="15" fill="#8a5c3a"/>'; for (let i = 0; i < 9; i++) out += '<path d="M' + (x - 44 + i * 11) + ' ' + (y - 6) + ' q10 -6 22 2" stroke="#b07a4e" stroke-width="2" fill="none"/>'; return out + [-18, 0, 18].map((dx, i) => '<g transform="translate(' + (x + dx) + ' ' + (y - 14 - (i === 1 ? 3 : 0)) + ')"><ellipse rx="10" ry="9" fill="#ffd2a0"/><circle cx="3" cy="-2" r="1.5" fill="#3b2a22"/><path d="M8 0 l5 1 -5 2Z" fill="#f29a4a"/></g>').join('') + '</g>'; }
  function iceLake(c, y, w) {
    return '<ellipse cx="' + (W / 2) + '" cy="' + (y + 40) + '" rx="' + w + '" ry="58" fill="' + c.grad('ice', [[0, '#c8d8f2'], [1, '#7e93c0']]) + '" opacity=".9"/>' +
      '<ellipse cx="' + (W / 2 - 70) + '" cy="' + (y + 34) + '" rx="22" ry="8" fill="#fffbe9" opacity=".75"/>' +
      '<path d="M' + (W / 2 - 200) + ' ' + (y + 46) + ' l40 -8 30 10 46 -6 M' + (W / 2 + 40) + ' ' + (y + 30) + ' l30 12 40 -6 26 10" stroke="#eef4ff" stroke-width="1.3" fill="none" opacity=".8"/>';
  }
  function channels(c, color) {
    let out = '<g class="ps-shimmer" stroke="' + color + '" fill="none" stroke-linecap="round">';
    for (let i = 0; i < 6; i++) { const y0 = c.between(120, 300); let d = 'M-10 ' + r1(y0), x = -10, y = y0; for (let k = 0; k < 6; k++) { const nx = x + c.between(110, 170), ny = y + c.between(-40, 40); d += ' Q' + r1((x + nx) / 2) + ' ' + r1(y + c.between(-30, 30)) + ' ' + r1(nx) + ' ' + r1(ny); x = nx; y = ny; } out += '<path d="' + d + '" stroke-width="7" opacity=".14"/><path d="' + d + '" stroke-width="2" opacity=".75"/>'; }
    return out + '</g>';
  }
  function whirl(c, cx, cy) { let out = '<g class="ps-spin" style="transform-origin:' + cx + 'px ' + cy + 'px">'; for (let i = 1; i <= 5; i++) out += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (i * 46) + '" ry="' + (i * 14) + '" fill="none" stroke="#bfefff" stroke-width="1.4" opacity="' + r1(.55 - i * .08) + '" stroke-dasharray="' + (30 + i * 12) + ' ' + (16 + i * 6) + '"/>'; return out + '</g>'; }
  function footprints(c, x0, y0, n) { let out = '<g fill="#eef4ff" opacity=".8">'; for (let i = 0; i < n; i++) { const x = x0 + i * 46, y = y0 - i * 6 + (i % 2) * 10; out += '<ellipse cx="' + x + '" cy="' + y + '" rx="5" ry="3"/><ellipse cx="' + (x + 9) + '" cy="' + (y + 3) + '" rx="5" ry="3"/>'; } return out + '</g>'; }
  function flowerPrints(c, x0, y0, n) { let out = '<g opacity=".7">'; for (let i = 0; i < n; i++) { const x = x0 + i * 52 + c.between(-6, 6), y = y0 - i * 7 + c.between(-4, 4); out += '<g transform="translate(' + r1(x) + ' ' + r1(y) + ') scale(1 .5)">' + [0, 72, 144, 216, 288].map(a => '<circle cx="' + r1(Math.cos(a * Math.PI / 180) * 5) + '" cy="' + r1(Math.sin(a * Math.PI / 180) * 5) + '" r="3.4" fill="#f6dfe8"/>').join('') + '<circle r="2" fill="#f1cf7a"/></g>'; } return out + '</g>'; }
  function lightRays(c, x, y, color) {
    let out = '<g class="ps-glow">';
    for (let i = 0; i < 6; i++) { const a = (24 + i * 9) * Math.PI / 180, b = a + .05, L = 460; out += '<path d="M' + x + ' ' + y + ' L' + r1(x + Math.cos(a) * L) + ' ' + r1(y + Math.sin(a) * L) + ' L' + r1(x + Math.cos(b) * L) + ' ' + r1(y + Math.sin(b) * L) + 'Z" fill="' + color + '" opacity=".2"/>'; }
    return out + '</g>';
  }
  // 霜上、草尖上的细碎反光
  function glints(c, n, y0, y1) { let out = ''; for (let i = 0; i < n; i++) { const x = c.between(10, W - 10), y = c.between(y0, y1), s = c.between(.8, 1.6); out += '<path class="ps-twinkle" style="animation-delay:' + r1(c.rand() * 4) + 's" d="M' + r1(x) + ' ' + r1(y - s * 3) + 'l' + r1(s) + ' ' + r1(s * 2) + ' ' + r1(s * 2) + ' ' + r1(s) + '-' + r1(s * 2) + ' ' + r1(s) + '-' + r1(s) + ' ' + r1(s * 2) + '-' + r1(s) + '-' + r1(s * 2) + '-' + r1(s * 2) + '-' + r1(s) + ' ' + r1(s * 2) + '-' + r1(s) + 'Z" fill="#ffffff"/>'; } return out; }
  function spring(c, x, y) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="70" ry="14" fill="' + c.grad('pool', [[0, '#d8f4f6'], [1, '#8fd0dc']]) + '"/><ellipse cx="' + (x - 18) + '" cy="' + (y - 3) + '" rx="20" ry="3" fill="#fff" opacity=".7"/>'; }
  function cave(c) { return '<path d="M0 0 H' + W + ' V' + H + ' H690 C 700 220 640 120 520 96 C 400 72 300 90 220 150 C 150 200 110 270 110 ' + H + ' H0Z" fill="' + c.grad('cave', [[0, '#120e22'], [1, '#231a3b']]) + '"/>'; }
  function ground(c, name, y, top, bottom, wave = 10) { let d = 'M0 ' + H + ' L0 ' + y; for (let x = 0; x <= W; x += 100) d += ' Q' + (x + 50) + ' ' + r1(y - c.between(0, wave)) + ' ' + (x + 100) + ' ' + r1(y + c.between(-wave / 2, wave / 2)); d += ' L' + W + ' ' + H + 'Z'; return '<path d="' + d + '" fill="' + c.grad(name, [[0, top], [1, bottom]]) + '"/>'; }

  // ---------- 守关者（不是灵宠的五位画成水墨小像；同族的老前辈用灵宠的图上色、转身） ----------
  const GUARD_SVG = {
    crane: '<svg viewBox="0 0 160 200" aria-hidden="true"><path d="M86 190 L84 132 M96 190 L92 132 M84 150 L70 160" stroke="#4a4f52" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="86" cy="116" rx="40" ry="24" fill="#f7f7f2"/><path d="M50 112 C 40 104 34 92 40 82 C 58 96 74 100 92 102 Z" fill="#2b2f33"/><path d="M110 108 C 118 86 116 60 104 42 C 98 32 100 20 110 16" stroke="#f7f7f2" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="112" cy="16" r="9" fill="#f7f7f2"/><circle cx="110" cy="11" r="4" fill="#d9483b"/><path d="M119 17 L150 24 L119 21Z" fill="#c9a24a"/><circle cx="114" cy="15" r="1.6" fill="#1d1f22"/><path d="M48 118 C 70 132 104 132 122 120" stroke="#d5d8d2" stroke-width="2" fill="none"/></svg>',
    owl: '<svg viewBox="0 0 160 200" aria-hidden="true"><path d="M10 172 C 60 160 110 164 154 176" stroke="#3a2e26" stroke-width="9" fill="none" stroke-linecap="round"/><ellipse cx="82" cy="118" rx="40" ry="52" fill="#6e6458"/><ellipse cx="82" cy="130" rx="26" ry="36" fill="#a59a88"/><path d="M48 76 L56 52 L68 72 M116 76 L108 52 L96 72" fill="#6e6458" stroke="#6e6458" stroke-width="6" stroke-linejoin="round"/><circle cx="66" cy="94" r="15" fill="#2a241f"/><circle cx="98" cy="94" r="15" fill="#2a241f"/><circle class="ps-blink" cx="66" cy="94" r="9" fill="#f5c542"/><circle class="ps-blink" cx="98" cy="94" r="9" fill="#f5c542"/><circle cx="66" cy="94" r="4" fill="#1a1512"/><circle cx="98" cy="94" r="4" fill="#1a1512"/><path d="M82 102 l-5 10 5 4 5 -4Z" fill="#d6a43a"/><path d="M70 164 v8 M78 164 v8 M88 164 v8 M96 164 v8" stroke="#d6a43a" stroke-width="3" stroke-linecap="round"/></svg>',
    rock: '<svg viewBox="0 0 160 200" aria-hidden="true"><path d="M30 192 L22 120 L44 76 L86 60 L124 78 L140 124 L132 192Z" fill="#6f746c"/><path d="M86 60 L124 78 L140 124 L132 192 L96 192 L100 120Z" fill="#555a53"/><path d="M44 76 L70 110 L100 120 L86 60Z" fill="#878c82"/><path d="M22 120 L44 150 L36 192 L30 192Z" fill="#5b6058"/><path d="M58 104 l18 6 M96 108 l18 -4" stroke="#ffd36b" stroke-width="5" stroke-linecap="round" class="ps-blink"/><path d="M60 150 L80 140 L104 152" stroke="#4b4f48" stroke-width="3" fill="none"/><path d="M40 92 l10 -6 M118 96 l8 6 M74 70 l8 -3" stroke="#a7ac9f" stroke-width="2"/><ellipse cx="80" cy="66" rx="20" ry="6" fill="#7c9a5e" opacity=".8"/></svg>',
    crab: '<svg viewBox="0 0 160 200" aria-hidden="true"><path d="M30 150 l-16 26 M46 156 l-10 30 M114 156 l10 30 M130 150 l16 26" stroke="#b5503a" stroke-width="6" stroke-linecap="round"/><ellipse cx="80" cy="140" rx="54" ry="34" fill="#d9623f"/><ellipse cx="80" cy="132" rx="40" ry="20" fill="#e98a5f" opacity=".7"/><path d="M36 128 C 18 110 16 84 28 68" stroke="#d9623f" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M124 128 C 142 110 144 84 132 68" stroke="#d9623f" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M18 66 q10 -26 28 -10 q-12 2 -14 14Z M142 66 q-10 -26 -28 -10 q12 2 14 14Z" fill="#c84d32"/><path d="M66 112 v-14 M94 112 v-14" stroke="#b5503a" stroke-width="3"/><circle cx="66" cy="96" r="5" fill="#2a1d18"/><circle cx="94" cy="96" r="5" fill="#2a1d18"/><circle cx="64" cy="94" r="1.6" fill="#fff"/><circle cx="92" cy="94" r="1.6" fill="#fff"/></svg>',
    ray: '<svg viewBox="0 0 200 160" aria-hidden="true"><defs><linearGradient id="ps-ray-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef6fb"/><stop offset="1" stop-color="#9fb4c4"/></linearGradient></defs><path d="M100 30 C 130 40 170 60 196 86 C 160 92 132 100 112 112 C 106 116 94 116 88 112 C 68 100 40 92 4 86 C 30 60 70 40 100 30Z" fill="url(#ps-ray-g)"/><path d="M100 112 C 102 130 112 146 136 156" stroke="#9fb4c4" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="90" cy="56" r="3" fill="#2a3440"/><circle cx="110" cy="56" r="3" fill="#2a3440"/><path d="M40 78 C 70 70 130 70 160 78" stroke="#ffffff" stroke-width="1.5" fill="none" opacity=".7"/></svg>'
  };
  // 守关者名 → 画法（kin＝同族前辈，用哪只灵宠的第几态上色）
  // art：老师交回的美术包里这位守关者的图名（pet-scene-art/guard/<art>.webp，见 scene-art.js）；有新画就用新画，没有用下面的画法
  const GUARDIANS = {
    '守林白鹤': { svg: 'crane', art: 'crane' }, '灰羽夜枭': { svg: 'owl', art: 'owl' }, '岩甲石灵': { svg: 'rock', art: 'rock-spirit' }, '珊瑚老蟹': { svg: 'crab', art: 'coral-crab' }, '银鳐': { svg: 'ray', wide: true, art: 'silver-ray' },
    '老雷虎': { kin: 'tiger', stage: 4, tint: 'storm', art: 'thunder-tiger' }, '守火灵鸾': { kin: 'moonhare', stage: 4, tint: 'flame', art: 'fire-luan' }, '苍苔老麟': { kin: 'sproutdeer', stage: 4, tint: 'moss', art: 'moss-qilin' },
    '守月银兔': { kin: 'rabbit', stage: 3, tint: 'silver', shadow: true, art: 'moon-rabbit' }
  };
  function guardianOf(name) { return GUARDIANS[name] || null; }

  // ---------- 七章 × 四关 的场景 ----------
  // 每个函数返回 { back: 背景 svg 片段, fore: 前景（遮住灵宠脚下的玉台） }；pet 放在右边约 66% 处，守关者在左边约 26% 处
  const fg = {
    grass: (c, top, bottom, blade) => ground(c, 'fg', 318, top, bottom, 8) + tufts(c, 0, W, 330, 26, blade, 70) + tufts(c, 380, 760, 346, 30, blade, 40),
    mist: (c, color = '#ffffff') => '<rect x="0" y="292" width="' + W + '" height="68" fill="' + c.grad('fgmist', [[0, color, 0], [.45, color, .92], [1, color, 1]]) + '"/>',
    water: (c, top, bottom) => waves(c, 314, top, bottom, 3, 'fgsea'),
    rock: (c, top, bottom) => ground(c, 'fg', 316, top, bottom, 12) + rocks(c, 560, 338, .7, '#7d847a', '#5c6259', 4) + rocks(c, 120, 344, .6, '#7d847a', '#5c6259', 3),
    frost: (c) => ground(c, 'fg', 318, '#8fa3c8', '#3e4d75', 8) + tufts(c, 0, W, 330, 22, '#d8e4f6', 70, .9) + glints(c, 26, 320, 356),
    sand: (c) => ground(c, 'fg', 318, '#f2e4c4', '#d9c49c', 6) + pearls(c, 9, 40, 760, 326, 352),
    ember: (c) => ground(c, 'fg', 318, '#e8b58a', '#b87a54', 8) + tufts(c, 0, W, 330, 20, '#c98a5a', 40, .8),
    cave: (c) => ground(c, 'fg', 318, '#3a2d5a', '#1a1430', 8) + crystal(120, 346, .5, '#b69cff', '#7a5bd6', .9) + crystal(700, 350, .45, '#b69cff', '#7a5bd6', .9),
    cloud: (c) => '<g>' + cloud(c, 160, 336, 320, '#fff6ec', .95) + cloud(c, 560, 340, 380, '#fff6ec', .95) + cloud(c, 380, 352, 420, '#ffffff', 1) + '</g>'
  };
  const SCENES = {
    deer: [
      c => ({ back: sky(c, [[0, '#f6f2e2'], [1, '#dfe9d6']]) + glow(c, 'g1', 610, 70, 160, '#fff3c8', .6) + ridge(c, 'r1', 170, 60, '#b8c8b0', .55) + mist(c, 'm1', 150, 80, .8) + forest(c, 20, 780, 300, 150, '#8fa88a', .55, 16) + mist(c, 'm2', 220, 90, .7) + forest(c, 60, 520, 318, 190, '#6e8a68', .55, 8) + ground(c, 'gr', 300, '#d9e6c6', '#bcd3a8', 6) + flowerPrints(c, 150, 330, 8),
        fore: fg.grass(c, '#cfe0b8', '#a9c58e', '#7fa86a') }),
      c => ({ back: sky(c, [[0, '#eef0e6'], [1, '#dde5d8']]) + ridge(c, 'r1', 180, 50, '#c2ccbe', .45) + mist(c, 'm1', 110, 140, .9) + forest(c, 0, 800, 300, 170, '#97a894', .38, 18) + mist(c, 'm2', 190, 110, .85) + fireflies(c, 14, 120, 760, 150, 290, '#fff4c2') + ground(c, 'gr', 304, '#e3eadb', '#c8d6bd', 5),
        fore: fg.mist(c, '#f2f5ee') }),
      c => ({ back: sky(c, [[0, '#f3f1e4'], [1, '#dbe6d2']]) + ridge(c, 'r1', 160, 70, '#aec0a6', .5) + mist(c, 'm1', 140, 90, .75) + forest(c, 0, 800, 300, 160, '#7f9a79', .5, 14) + ground(c, 'gr', 300, '#d6e3c2', '#b9cfa3', 6),
        fore: fg.grass(c, '#cfe0b8', '#a9c58e', '#7fa86a') }),
      c => ({ back: sky(c, [[0, '#f4f0dc'], [1, '#e2ead2']]) + lightRays(c, 120, -40, '#fff1b8') + bigTree(c, 250, 318, 1.12, '#6b5a43', '#b5d49a', .97, true, '#86ad72') + mist(c, 'm1', 230, 90, .55) + ground(c, 'gr', 300, '#d3e6bd', '#b2d097', 6) + fireflies(c, 16, 120, 520, 60, 260, '#fff6c8') + blossoms(c, 16, 40, 760, 300, 330, ['#fff', '#f8e1ea'], 3.2),
        fore: fg.grass(c, '#c8e0ad', '#9fc684', '#78a862') })
    ],
    cloudfox: [
      c => ({ back: sky(c, [[0, '#e6f3ee'], [1, '#d4ebe0']]) + glow(c, 'g1', 660, 70, 140, '#fff6d8', .6) + ridge(c, 'r1', 190, 70, '#9cc7b3', .55) + ridge(c, 'r2', 240, 50, '#7fb59c', .5) + windLines(c, 6, '#ffffff', .75) + ground(c, 'gr', 296, '#c4dfae', '#a8cf90', 8) + silvergrass(c, 0, 520, 312, 120, '#9db477', '#f2efdc', 46) + rocks(c, 640, 312, .9, '#a7b0a2', '#868f80', 1),
        fore: fg.grass(c, '#bcd9a2', '#94c47c', '#79a85e') }),
      c => ({ back: sky(c, [[0, '#1c2643'], [1, '#3b5179']]) + stars(c, 40) + moon(c, 640, 70, 30) + ridge(c, 'r1', 210, 60, '#2d4064', .9) + bigTree(c, 200, 318, 1.05, '#141c2e', '#34486e', .95, false, '#243452') + fireflies(c, 18, 60, 760, 120, 300) + ground(c, 'gr', 302, '#2b3c55', '#1d2a3d', 6),
        fore: fg.grass(c, '#2a3b53', '#1b2738', '#3c5571') }),
      c => ({ back: sky(c, [[0, '#3c3866'], [.6, '#8c7fb0'], [1, '#d8bfd0']]) + stars(c, 16, '#fff6e8', 120) + bigTree(c, 290, 318, 1.15, '#3f3350', '#8aa0c8', .92, false, '#5f6f9a') + '<g class="ps-glow">' + [70, 100, 130].map(r => '<ellipse cx="300" cy="200" rx="' + r + '" ry="' + r1(r * .55) + '" fill="none" stroke="#bff3e4" stroke-width="1.6" opacity=".45"/>').join('') + '</g>' + fireflies(c, 20, 80, 760, 80, 290, '#d8fff1') + ground(c, 'gr', 302, '#6f6a92', '#4a4670', 6),
        fore: fg.grass(c, '#6c6890', '#4a4670', '#8d88b6') }),
      c => ({ back: sky(c, [[0, '#e9eef3'], [1, '#f6e8ee']]) + stormClouds(c, 640, 70, 300) + bolt(690, 60, 120, '#cfc4ff') + ridge(c, 'r1', 200, 50, '#a9c2b6', .5) + ground(c, 'gr', 260, '#cfe3c0', '#b4d4a2', 10) + blossoms(c, 160, 0, 800, 262, 320, ['#f7b6c8', '#ffffff', '#f6d77a', '#e9a7d6'], 3.6) + windLines(c, 5, '#ffffff', .7),
        fore: fg.grass(c, '#c4dfb2', '#9fc98a', '#7fae6a') + blossoms(c, 50, 0, 800, 326, 352, ['#f7b6c8', '#ffffff', '#f6d77a'], 4) })
    ],
    tiger: [
      c => ({ back: sky(c, [[0, '#3f3168'], [1, '#9a85cc']]) + stormClouds(c, 260, 60, 420) + bolt(180, 40, 120, '#e4d6ff') + bolt(600, 30, 90, '#e4d6ff', 'ps-flash ps-late') + ridge(c, 'r1', 220, 50, '#5a4a88', .7) + ground(c, 'gr', 296, '#6d5c9a', '#4b3f6e', 6) + tufts(c, 0, 800, 300, 24, '#8f7fc2', 60, .8) + crystal(220, 304, 1.1, '#c9b4ff', '#8a6be0'),
        fore: fg.grass(c, '#5d4f8a', '#3e3463', '#8d7cc4') }),
      c => ({ back: sky(c, [[0, '#2a2146'], [1, '#4a3a73']]) + glow(c, 'g1', 420, 190, 220, '#b48cff', .35) + crystal(300, 300, 1.3, '#d2c0ff', '#8463e6', .95) + crystal(560, 296, 1, '#d2c0ff', '#8463e6', .9) + crystal(430, 306, .8, '#e6dcff', '#9b7cf0', .9) + cave(c),
        fore: fg.cave(c) }),
      c => ({ back: sky(c, [[0, '#4a3a7a'], [1, '#b19be0']]) + glow(c, 'g1', 400, 120, 260, '#e7dcff', .3) + crystal(90, 300, 2.1, '#cbb8ff', '#7c5ad8', .85) + crystal(280, 300, 1.6, '#d8c9ff', '#8a69e0', .9) + crystal(470, 300, 2.4, '#cbb8ff', '#7c5ad8', .7) + crystal(720, 300, 1.8, '#d8c9ff', '#8a69e0', .8) + bolt(250, 120, 70, '#f1eaff') + bolt(520, 80, 90, '#f1eaff', 'ps-flash ps-late') + ground(c, 'gr', 300, '#7a68ac', '#55467f', 6),
        fore: fg.cave(c) }),
      c => ({ back: sky(c, [[0, '#1f1838'], [1, '#5c4a8e']]) + stormClouds(c, 400, 70, 760) + bolt(130, 20, 170, '#efe6ff') + bolt(470, 30, 130, '#efe6ff', 'ps-flash ps-late') + '<path d="M0 ' + H + ' L0 250 C 120 236 260 250 340 262 C 420 274 520 268 600 256 L' + W + ' 250 L' + W + ' ' + H + 'Z" fill="#2f2650"/>',
        fore: fg.rock(c, '#3a305e', '#221b3d') })
    ],
    moonhare: [
      c => ({ back: sky(c, [[0, '#26345c'], [.55, '#8a7aa6'], [1, '#f6be8e']]) + stars(c, 18, '#fff8e8', 110) + glow(c, 'g1', 560, 280, 260, '#ffd29a', .55) + ridge(c, 'r1', 250, 60, '#4b4f78', .9) + ridge(c, 'r2', 290, 40, '#5f5f86', .8) + '<path d="M120 ' + H + ' L150 300 L420 296 L450 ' + H + 'Z" fill="#8a7f8c"/>' + spring(c, 290, 300),
        fore: fg.ember(c) }),
      c => ({ back: sky(c, [[0, '#f7c186'], [1, '#fde6c4']]) + sun(c, 400, 250, 46, '#ffd480', '#ffb05a') + ridge(c, 'r1', 250, 70, '#e09a6a', .55) + cloud(c, 200, 120, 260, '#fff2dd', .8) + cloud(c, 640, 90, 240, '#fff2dd', .7) + ground(c, 'gr', 298, '#f0c290', '#d99a66', 6),
        fore: fg.ember(c) }),
      c => ({ back: sky(c, [[0, '#fcecd6'], [1, '#f6d6b2']]) + ridge(c, 'r1', 220, 60, '#e2b48c', .5) + '<path d="M0 ' + H + ' L0 270 C 160 250 340 276 520 262 C 640 254 720 260 ' + W + ' 270 L' + W + ' ' + H + 'Z" fill="#d9ab80"/>' + burntTree(250, 292, 1.2) + sprouts(c, 180, 330, 294, 14),
        fore: fg.ember(c) }),
      c => ({ back: sky(c, [[0, '#d9634e'], [.5, '#f3a26f'], [1, '#fbe1c3']]) + cloud(c, 200, 110, 300, '#ffd2b6', .75) + cloud(c, 600, 80, 300, '#ffc9a8', .7) + ridge(c, 'r1', 250, 40, '#b8604e', .55) + '<path d="M0 ' + H + ' L0 286 C 200 262 420 270 ' + W + ' 290 L' + W + ' ' + H + 'Z" fill="#c78a64"/>' + nest(230, 290),
        fore: fg.cloud(c) })
    ],
    sproutdeer: [
      c => ({ back: sky(c, [[0, '#eef1e7'], [1, '#dde6da']]) + ridge(c, 'r1', 150, 90, '#8fa39a', .6, 7, .5) + mist(c, 'm1', 160, 80, .75) + ridge(c, 'r2', 230, 60, '#6f8a7e', .55) + pine(110, 300, 1.2, '#3f5f4f', .9) + pine(170, 304, .9, '#4f6f5f', .8) + ground(c, 'gr', 300, '#b9c4b0', '#97a58c', 8) + rocks(c, 330, 312, .8, '#9aa59b', '#7b8677', 4),
        fore: fg.rock(c, '#a9b4a0', '#7f8c78') }),
      c => ({ back: sky(c, [[0, '#e9efe6'], [1, '#d5e2d8']]) + ridge(c, 'r1', 170, 70, '#87a096', .55) + mist(c, 'm1', 180, 70, .7) + ground(c, 'gr', 300, '#b4c8b0', '#93ab8c', 6) + '<path d="M140 304 C 150 236 230 214 300 220 C 360 226 392 262 380 306Z" fill="#6f8f88"/><path d="M300 220 C 360 226 392 262 380 306 L330 306 C 340 270 330 240 300 220Z" fill="#5b7a73"/>' + '<path class="ps-shimmer" d="M262 306 C 266 290 258 280 262 262" stroke="#bfe7f0" stroke-width="3" fill="none"/>' + spring(c, 262, 310) + '<g class="ps-glow" stroke="#e8c46a" stroke-width="1.6" fill="none" opacity=".7"><path d="M120 330 C 200 316 240 324 262 312 M400 334 C 340 322 300 326 268 314"/></g>',
        fore: fg.rock(c, '#a3b5a0', '#7a8f76') }),
      c => ({ back: sky(c, [[0, '#e3e1d4'], [1, '#c8c8b6']]) + ridge(c, 'r1', 160, 80, '#8a907f', .6) + mist(c, 'm1', 190, 60, .6) + ground(c, 'gr', 298, '#a8ad98', '#868b77', 8) + rocks(c, 420, 306, 1, '#8d9283', '#6c7064', 3),
        fore: fg.rock(c, '#9da291', '#767a6b') }),
      c => ({ back: sky(c, [[0, '#eef0e4'], [1, '#d6e2cf']]) + ridge(c, 'r1', 130, 110, '#6f8a76', .6, 6, .6) + mist(c, 'm1', 150, 90, .8) + ridge(c, 'r2', 220, 60, '#5f7a68', .5) + pine(700, 300, 1.3, '#3f5f4f', .85) + ground(c, 'gr', 298, '#b7cdb0', '#93b08a', 6) + tufts(c, 0, 800, 302, 16, '#6f9a62', 40, .8),
        fore: fg.grass(c, '#a9c49c', '#86a879', '#6a8f5e') })
    ],
    dragon: [
      c => ({ back: sky(c, [[0, '#e8f6fa'], [1, '#cdeef3']]) + glow(c, 'g1', 640, 60, 140, '#fff8de', .6) + cloud(c, 220, 80, 260, '#ffffff', .8) + waves(c, 220, '#86d6e3', '#3aa0b8', 3) + '<path d="M0 ' + H + ' L0 268 C 180 252 360 280 520 270 C 640 262 720 270 ' + W + ' 278 L' + W + ' ' + H + 'Z" fill="#efe1c2"/>' + pearls(c, 14, 60, 520, 280, 310),
        fore: fg.sand(c) }),
      c => ({ back: sky(c, [[0, '#2a8fa8'], [1, '#0f4f6a']]) + '<g class="ps-glow" opacity=".25">' + [120, 260, 420, 600].map(x => '<path d="M' + x + ' 0 L' + (x - 60) + ' 260 L' + (x - 20) + ' 260 L' + (x + 30) + ' 0Z" fill="#dffbff"/>').join('') + '</g>' + coral(c, 120, 312, 1.1, '#ff8f78') + coral(c, 560, 312, .9, '#ffb08f') + coral(c, 700, 316, 1.2, '#f3769a') + bubbles(c, 16, 40, 760, 60, 300) + ground(c, 'gr', 304, '#3f8f8a', '#1f5f62', 6),
        fore: fg.water(c, '#2f8a92', '#16505c') }),
      c => ({ back: sky(c, [[0, '#0b2d48'], [1, '#1a5874']]) + whirl(c, 400, 170) + bubbles(c, 20, 40, 760, 40, 300) + glow(c, 'g1', 400, 170, 200, '#9fe6ff', .25) + ground(c, 'gr', 306, '#174a63', '#0c2c40', 6),
        fore: fg.water(c, '#14506a', '#0a2a3c') }),
      c => ({ back: sky(c, [[0, '#0f3550'], [1, '#1f6a80']]) + channels(c, '#8ff0ff') + pearls(c, 12, 140, 520, 290, 316) + glow(c, 'g1', 300, 200, 260, '#8ff0ff', .18) + ground(c, 'gr', 304, '#1e5a6c', '#103848', 6),
        fore: fg.water(c, '#1d6278', '#0e3a4a') })
    ],
    rabbit: [
      c => ({ back: sky(c, [[0, '#121a33'], [1, '#2c3a66']]) + stars(c, 46) + moon(c, 150, 70, 28) + ridge(c, 'r1', 220, 50, '#2a3762', .9) + osmanthus(c, 800, 120, 1.2, -1) + ground(c, 'gr', 296, '#5c6f9e', '#2f3d68', 6) + footprints(c, 120, 318, 8),
        fore: fg.frost(c) }),
      c => ({ back: sky(c, [[0, '#131a35'], [1, '#33427a']]) + stars(c, 40) + moon(c, 400, 64, 32) + ridge(c, 'r1', 210, 40, '#2a3766', .85) + iceLake(c, 214, 330) + '<ellipse cx="400" cy="262" rx="20" ry="9" fill="#fffbe9" opacity=".6"/>',
        fore: fg.frost(c) }),
      c => ({ back: sky(c, [[0, '#1a2142'], [1, '#3b4778']]) + stars(c, 34) + moon(c, 640, 60, 26) + glow(c, 'g1', 260, 150, 240, '#ffd88a', .18) + bigTree(c, 240, 304, 1.1, '#4a3d33', '#5f7f58', .95, false, '#3f5a3c') + blossoms(c, 60, 130, 380, 60, 160, ['#f2c94c', '#f6d77a'], 2.4) + stairs(500, 306, 9, 200, '#c8d2e6', '#ffffff') + lantern(380, 210),
        fore: fg.frost(c) }),
      c => ({ back: sky(c, [[0, '#0e1430'], [1, '#2b3668']]) + stars(c, 40) + moon(c, 400, 130, 96, '#fff6de') + palace(c, 400, 250, 1.6, '#1c2449', .9) + cloud(c, 160, 230, 260, '#c9d4f2', .35) + cloud(c, 650, 220, 280, '#c9d4f2', .3) + ground(c, 'gr', 296, '#4a5a8c', '#222c55', 6),
        fore: fg.frost(c) })
    ]
  };
  function hasScene(speciesId, index) { return !!(SCENES[speciesId] && SCENES[speciesId][index]); }

  // 灵宠这一态的图：隐藏款没结缘时用剪影；没有图时返回空串
  function petImage(speciesId, stage, hidden, cls, alt) {
    const art = global.SpiritPetArt;
    const url = art ? art.url(speciesId, stage, !!hidden) : '';
    return url ? '<img class="' + cls + '" src="' + esc(url) + '" alt="' + esc(alt || '') + '" decoding="async" draggable="false">' : '';
  }
  function guardianMarkup(name, hidden) {
    const g = GUARDIANS[name];
    if (!g) return '';
    const A = global.SpiritPetSceneArt;
    if (g.art && A && A.has('guard', g.art)) return '<div class="ps-guard ps-guard-art' + (g.wide ? ' is-wide' : '') + '" role="img" aria-label="' + esc(name) + '"><img class="ps-guard-pic" src="' + esc(A.url('guard', g.art)) + '" alt="" decoding="async" draggable="false"></div>';
    if (g.svg) return '<div class="ps-guard ps-guard-svg' + (g.wide ? ' is-wide' : '') + '" role="img" aria-label="' + esc(name) + '">' + GUARD_SVG[g.svg] + '</div>';
    return '<div class="ps-guard ps-guard-kin is-' + g.tint + '" role="img" aria-label="' + esc(name) + '">' + petImage(g.kin, g.stage, g.shadow, 'ps-guard-img', '') + '</div>';
  }
  /** 一幅插画。opt：speciesId、index（第几关，0—3）、hidden（隐藏款没结缘＝剪影）、kind（'story'|'duel'）、guardianName、label（右上角的小签，如“初生 · 金芽幼鹿”）、compact */
  function scene(opt) {
    const speciesId = opt.speciesId, index = Math.max(0, Math.min(3, Number(opt.index) || 0));
    const make = SCENES[speciesId] && SCENES[speciesId][index];
    if (!make) return '';
    // 老师交回的美术包里有这一关的背景：整张画当背景；灵宠脚前的前景就是同一张图叠在前面、只露底下一截（遮罩在 pet-quest.css），不管屏幕宽窄都对得齐
    const A = global.SpiritPetSceneArt, artKey = speciesId + '-' + (index + 1);
    if (A && A.has('bg', artKey)) {
      const bg = esc(A.url('bg', artKey)), duelArt = opt.kind === 'duel' && opt.guardianName;
      const petArt = petImage(speciesId, index + 1, opt.hidden, 'ps-pet', opt.petAlt || '');
      return '<figure class="ps-scene ps-painted ps-' + esc(speciesId) + ' ps-stage-' + (index + 1) + (duelArt ? ' is-duel' : '') + (opt.hidden ? ' is-hidden' : '') + (opt.compact ? ' is-compact' : '') + '">' +
        '<img class="ps-bg" src="' + bg + '" alt="" decoding="async" draggable="false">' + (duelArt ? guardianMarkup(opt.guardianName, opt.hidden) : '') +
        (petArt ? '<div class="ps-pet-wrap">' + petArt + '</div>' : '') + '<img class="ps-fg" src="' + bg + '" alt="" aria-hidden="true" decoding="async" draggable="false">' +
        (opt.label ? '<figcaption class="ps-label">' + esc(opt.label) + '</figcaption>' : '') + '</figure>';
    }
    const c = context(speciesId + ':' + index);
    const parts = make(c);
    const svg = body => '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">' + body + '</svg>';
    const back = parts.back, fore = parts.fore;
    const defs = '<defs>' + c.defs.join('') + '</defs>';
    const duel = opt.kind === 'duel' && opt.guardianName;
    const pet = petImage(speciesId, index + 1, opt.hidden, 'ps-pet', opt.petAlt || '');
    return '<figure class="ps-scene ps-' + esc(speciesId) + ' ps-stage-' + (index + 1) + (duel ? ' is-duel' : '') + (opt.hidden ? ' is-hidden' : '') + (opt.compact ? ' is-compact' : '') + '">' +
      '<div class="ps-layer ps-back">' + svg(defs + back) + '</div>' +
      (duel ? guardianMarkup(opt.guardianName, opt.hidden) : '') +
      (pet ? '<div class="ps-pet-wrap">' + pet + '</div>' : '') +
      '<div class="ps-layer ps-fore">' + svg(fore) + '</div>' +
      (opt.label ? '<figcaption class="ps-label">' + esc(opt.label) + '</figcaption>' : '') + '</figure>';
  }
  /** 成长四态：四格并排。opt：speciesId、revealed（四个布尔：哪几态已经看见）、current（正在这一态，0—3，可空）、hidden（隐藏款＝剪影）、
   *  names（四态的名字，如 ['金芽幼鹿',…]）、caption（四格下面的小字，如 ['第一关', …]） */
  function growth(opt) {
    const stages = ['初生', '觉醒', '蜕变', '化境'];
    return '<ol class="ps-growth' + (opt.hidden ? ' is-hidden' : '') + '">' + stages.map((label, i) => {
      const seen = !!(opt.revealed && opt.revealed[i]), name = (opt.names && opt.names[i]) || '';
      const img = petImage(opt.speciesId, i + 1, opt.hidden, 'ps-growth-img' + (seen ? '' : ' is-veiled'), seen && !opt.hidden ? name : '');
      return '<li class="' + (seen ? 'is-seen' : 'is-veiled') + (opt.current === i ? ' is-current' : '') + '"><span class="ps-growth-frame">' + img + (seen ? '' : '<b class="ps-growth-q" aria-hidden="true">?</b>') + '</span>' +
        '<span class="ps-growth-text"><b>' + label + '</b><small>' + esc(seen && !opt.hidden ? name : (opt.caption && opt.caption[i]) || '') + '</small></span></li>';
    }).join('') + '</ol>';
  }
  // 插画、成长四态、立像偶尔没载入（网络抖一下，本机测试服务也碰到过）：等 1 秒换个地址再要一次，还不行就藏起来，不露出破图标（阶段 363）。
  // error 事件不冒泡，所以在捕获阶段统一接；只管灵宠这几处的图
  if (global.document && global.document.addEventListener && !global.__spiritPetImgRetry) {
    global.__spiritPetImgRetry = true;
    global.document.addEventListener('error', function (event) {
      const img = event.target;
      if (!img || img.tagName !== 'IMG' || !img.closest || !img.closest('.ps-scene, .ps-growth, .pq-portrait, .lp-figure')) return;
      const src = img.getAttribute('src') || '';
      if (!src || img.dataset.petRetry) { img.style.visibility = 'hidden'; return; }
      img.dataset.petRetry = '1';
      global.setTimeout(function () { img.setAttribute('src', src + (src.indexOf('?') < 0 ? '?' : '&') + 'retry=1'); }, 1000);
    }, true);
  }
  global.SpiritPetScenes = Object.freeze({ scene, growth, guardianOf, hasScene });
})(typeof window !== 'undefined' ? window : globalThis);
