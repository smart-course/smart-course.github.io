/* 云间灵田 · 冬日限定小景的三维模型和缩略图（阶段 380，2026-12-09；目录在 winter-decor.js）。只给网页用。
 * 接法：homestead-models.js 的 createSpiritHomesteadModel、homestead-art.js 的 spiritHomesteadArt 开头各有一行，先问这里有没有这件；
 * 模型和其他小景一样用场景给的 material()（平涂、带阴影）、按占地缩放、同一种材质合并成一块（软件渲染也画得动）。
 * 夜里亮灯：灯泡、星、窗用单独的发光材质，白天几乎不亮、夜里亮起来（同暖玉石灯的做法，并留灯位给天象层画光晕）；
 * 彩灯分三组、各自慢慢一明一暗（onBeforeRender 里按时间调亮度，WebGL 每一帧都会画；软件渲染不画这个效果，灯照样亮着）。
 * 画面只用冬天和节日里世俗的东西：雪松、彩灯、彩球、星、礼盒、雪人、姜饼屋、铃铛，没有宗教的元素。 */
(function (global) {
  'use strict';
  const IDS = ['winterSpruce', 'winterGifts', 'winterSnowman', 'winterArch', 'winterCottage'];
  const BULBS = [0xffe2a0, 0xff8f86, 0x8fe0b0, 0x9cc7ff];

  function model({ THREE: T, material, mergeDetails, id }) {
    if (!IDS.includes(id) || !T || typeof material !== 'function') return null;
    const def = global.SpiritHomestead?.getScenery?.(id);
    if (!def) return null;
    const root = new T.Group(), g = new T.Group(); root.add(g);
    root.name = 'spirit-winter-' + id; root.userData.homesteadId = id; root.userData.landmarkName = def.name; root.userData.homesteadKind = 'scenery'; root.userData.winterLimited = true;
    const ownedMaterials = [], glows = [], twinkles = [], lamps = [];
    const light = { base: .12 };
    function mesh(geometry, mat, parent = g, x = 0, y = 0, z = 0) { const item = new T.Mesh(geometry, mat); item.position.set(x, y, z); item.castShadow = true; item.receiveShadow = true; parent.add(item); return item; }
    const solid = (color, extra) => material(color, extra);
    const smooth = color => material(color, { flatShading: false, roughness: .82 });
    // 发光材质：每件小景各有一份（收起时一并释放）；phase 给了就跟着一明一暗
    function glow(color, phase) {
      const mat = material(color, { roughness: .45, emissive: color, emissiveIntensity: .12 }).clone();
      ownedMaterials.push(mat); glows.push(mat); if (phase !== undefined) twinkles.push({ mat, phase, speed: 1.15 + (twinkles.length % 3) * .23 });
      return mat;
    }
    const bulbMats = BULBS.map((color, i) => glow(color, i * 1.7));
    const box = (w, h, d, mat, x, y, z, parent) => mesh(new T.BoxGeometry(w, h, d), mat, parent, x, y, z);
    const cyl = (rt, rb, h, mat, x, y, z, n = 8, parent) => mesh(new T.CylinderGeometry(rt, rb, h, n), mat, parent, x, y, z);
    const ball = (r, mat, x, y, z, detail = 1, parent) => mesh(new T.IcosahedronGeometry(r, detail), mat, parent, x, y, z);
    const tube = (points, radius, mat, segments = 48, sides = 5, parent) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], p[1], p[2]))), segments, radius, sides, false), mat, parent);
    const lamp = (x, y, z) => lamps.push({ parent: g, point: new T.Vector3(x, y, z) });
    function star(size, mat, x, y, z) {
      const shape = new T.Shape();
      for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? size * .42 : size; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? shape.lineTo(px, py) : shape.moveTo(px, py); }
      shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, { depth: size * .28, bevelEnabled: false }); geo.translate(0, 0, -size * .14);
      return mesh(geo, mat, g, x, y, z);
    }
    function snowLump(x, y, z, sx, sy, sz) { const m = ball(1, smooth(0xf4f6f1), x, y, z, 1); m.scale.set(sx, sy, sz); return m; }
    /** 沿着一条曲线均匀挂一串灯泡（三四种颜色轮流） */
    function bulbsAlong(points, count, size = .035, offset = 0) {
      const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], p[1], p[2])));
      for (let i = 0; i < count; i++) { const p = curve.getPointAt((i + .5) / count); ball(size, bulbMats[(i + offset) % bulbMats.length], p.x, p.y, p.z, 0); }
    }

    const builders = {
      // 彩灯雪松：四层树冠、积雪、金色彩带、彩球、三组彩灯，顶上一颗金星
      winterSpruce() {
        snowLump(0, .03, 0, .92, .08, .92);
        cyl(.1, .15, .5, solid(0x7a5a3a), 0, .28, 0, 7);
        const tiers = [[.84, .78, .62], [.68, .72, 1.06], [.52, .64, 1.46], [.34, .56, 1.84]], greens = [0x2c6446, 0x377552, 0x2f6b4a, 0x3d7d58];
        tiers.forEach(([r, h, y], i) => {
          mesh(new T.ConeGeometry(r, h, 9), solid(greens[i]), g, 0, y, 0);
          for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + i * .6; snowLump(Math.cos(a) * r * .8, y - h * .36, Math.sin(a) * r * .8, .16, .045, .12).rotation.y = -a; }
        });
        const envelope = y => Math.max(.06, .88 - (y - .3) * .44);
        const helix = (turns, from, to, push, phase) => Array.from({ length: 40 }, (_, i) => { const t = i / 39, y = from + (to - from) * t, a = phase + t * turns * Math.PI * 2, r = envelope(y) * push; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
        tube(helix(2.6, .42, 2.0, .98, 0), .02, solid(0xe2bb58, { roughness: .45 }), 90, 4);
        bulbsAlong(helix(3.1, .38, 2.04, 1.03, 1.9), 30, .036);
        const colors = [0xc4513a, 0xe2bb58, 0x5b86b8, 0xdfe3e6, 0xb04f8a];
        [[.5, 0], [.55, 2.2], [.58, 4.1], [.9, 1.1], [.95, 3.3], [1.0, 5.2], [1.3, .3], [1.35, 2.6], [1.4, 4.6], [1.7, 1.6], [1.72, 3.8]].forEach(([y, a], i) => {
          const r = envelope(y) * .99; ball(.058 - (y > 1.5 ? .012 : 0), solid(colors[i % colors.length], { roughness: .35, metalness: .15 }), Math.cos(a) * r, y - .05, Math.sin(a) * r, 1);
        });
        star(.17, glow(0xf3cf6a), 0, 2.27, 0); lamp(0, 2.27, 0);
        cyl(.025, .04, .14, solid(0xb98d2f), 0, 2.12, 0, 6);
      },
      // 礼物堆：五只大小不一的礼盒，金色、雪白、朱红的丝带和蝴蝶结，盒顶一层新雪
      winterGifts() {
        snowLump(0, .02, 0, .78, .05, .66);
        const gift = (w, h, d, x, z, y, turn, color, ribbon) => {
          const grp = new T.Group(); grp.position.set(x, y, z); grp.rotation.y = turn; g.add(grp);
          box(w, h, d, solid(color), 0, h / 2, 0, grp);
          const band = solid(ribbon, { roughness: .4, metalness: .1 });
          box(w + .012, h + .012, .07, band, 0, h / 2, 0, grp); box(.07, h + .012, d + .012, band, 0, h / 2, 0, grp);
          const bow = (sx) => { const b = ball(.07, band, sx * .07, h + .04, 0, 1, grp); b.scale.set(1.1, .6, .8); b.rotation.z = sx * .5; };
          bow(-1); bow(1); ball(.035, band, 0, h + .03, 0, 0, grp);
          const cap = snowLump(-w * .18, h + .01, d * .12, w * .22, .018, d * .2); g.remove(cap); grp.add(cap);
        };
        gift(.62, .46, .56, -.22, .06, 0, .1, 0xb4442f, 0xe2bb58);
        gift(.46, .36, .42, .36, .14, 0, -.35, 0x3b7a55, 0xf4efe3);
        gift(.36, .28, .34, -.2, .04, .46, -.28, 0xf1e6cf, 0xc4513a);
        gift(.27, .22, .27, .4, -.34, 0, .55, 0xe2bb58, 0xc4513a);
        gift(.3, .26, .3, -.08, -.42, 0, .2, 0x5b7fb0, 0xe2bb58);
      },
      // 雪人：三个雪球、黑炭眼睛和扣子、胡萝卜鼻子、红围巾、红绒帽（白边、白绒球），手里举着一根小松枝
      winterSnowman() {
        snowLump(0, .03, 0, .62, .07, .62);
        const snow = smooth(0xf4f6f2), coal = solid(0x2f2c2a), red = solid(0xc4513a), white = smooth(0xfbfaf6);
        ball(.42, snow, 0, .4, 0, 2).scale.set(1, .93, 1);
        ball(.31, snow, 0, .94, 0, 2);
        ball(.23, snow, 0, 1.36, 0, 2);
        for (const x of [-.075, .075]) ball(.026, coal, x, 1.41, .205, 0);
        const nose = mesh(new T.ConeGeometry(.035, .2, 6), solid(0xe58a3a), g, 0, 1.36, .3); nose.rotation.x = Math.PI / 2;
        for (const [y, z] of [[1.05, .29], [.93, .31], [.8, .29]]) ball(.03, coal, 0, y, z, 0);
        const scarf = mesh(new T.TorusGeometry(.22, .055, 6, 16), red, g, 0, 1.17, 0); scarf.rotation.x = Math.PI / 2;
        const tail = box(.1, .3, .04, red, .13, 1.03, .2); tail.rotation.z = .25;
        const brim = mesh(new T.TorusGeometry(.19, .045, 6, 16), white, g, 0, 1.53, 0); brim.rotation.x = Math.PI / 2;
        const hat = mesh(new T.ConeGeometry(.19, .36, 10), red, g, .03, 1.72, 0); hat.rotation.z = -.22;
        ball(.055, white, .08, 1.9, 0, 1);
        const stick = solid(0x6b4a30);
        const arm = (side) => { const a = cyl(.022, .028, .5, stick, side * .43, 1.08, 0, 5); a.rotation.z = side * -1.05; };
        arm(-1); arm(1);
        cyl(.012, .016, .16, stick, .66, 1.26, 0, 4);
        const twig = mesh(new T.ConeGeometry(.085, .24, 7), solid(0x3a7a55), g, .67, 1.43, 0); twig.rotation.z = -.15;
      },
      // 彩灯拱门：两根缠着青枝的白立柱，一道青枝拱，拱上和柱上挂着三组彩灯，拱顶一对金铃铛，拱上积着薄雪
      winterArch() {
        const stone = solid(0xd8d4c2), pillar = smooth(0xefe9d6), green = solid(0x3a7a55), gold = solid(0xe2bb58, { roughness: .4, metalness: .2 });
        for (const x of [-1.25, 1.25]) {
          box(.36, .2, .36, stone, x, .1, 0); cyl(.1, .11, 1.72, pillar, x, 1.06, 0, 10);
          tube(Array.from({ length: 30 }, (_, i) => { const t = i / 29, a = t * Math.PI * 8; return [x + Math.cos(a) * .13, .25 + t * 1.6, Math.sin(a) * .13]; }), .03, green, 80, 4);
          bulbsAlong(Array.from({ length: 30 }, (_, i) => { const t = i / 29, a = t * Math.PI * 8 + 1.2; return [x + Math.cos(a) * .15, .3 + t * 1.55, Math.sin(a) * .15]; }), 9, .034, x > 0 ? 1 : 0);
          lamp(x, 1.92, 0);
        }
        const arc = Array.from({ length: 21 }, (_, i) => { const a = Math.PI - i * Math.PI / 20; return [Math.cos(a) * 1.25, 1.9 + Math.sin(a) * .62, 0]; });
        tube(arc, .085, green, 64, 6);
        tube(arc.map(([x, y, z]) => [x, y + .075, z]).slice(2, 19), .04, smooth(0xf4f6f1), 48, 5);
        bulbsAlong(arc.map(([x, y]) => [x, y - .04, .07]), 15, .04, 2);
        bulbsAlong(arc.map(([x, y]) => [x, y - .04, -.07]), 15, .04, 0);
        const bellGold = solid(0xe2bb58, { roughness: .4, metalness: .2, side: T.DoubleSide });
        for (const x of [-.11, .11]) { cyl(.012, .012, .12, gold, x, 2.42, 0, 4); mesh(new T.CylinderGeometry(.03, .085, .13, 10, 1, true), bellGold, g, x, 2.3, 0); ball(.022, gold, x, 2.23, 0, 0); }
        const bow = solid(0xc4513a); for (const s of [-1, 1]) { const b = ball(.06, bow, s * .07, 2.5, .02, 1); b.scale.set(1.2, .55, .7); }
        lamp(0, 2.5, 0);
      },
      // 姜饼小屋：姜饼色墙、糖霜屋顶和檐口、彩色糖粒、暖黄的窗（夜里亮灯）、门边两根棒棒糖、烟囱
      winterCottage() {
        const ginger = solid(0xb07443), dark = solid(0x8a5532), icing = smooth(0xfbf8f0), door = solid(0x6e3f24);
        box(1.96, .12, 1.76, solid(0xe7dcc4), 0, .06, 0);
        box(1.5, 1.0, 1.2, ginger, 0, .62, 0);
        const gable = new T.Shape(); gable.moveTo(-.75, 0); gable.lineTo(.75, 0); gable.lineTo(0, .62); gable.closePath();
        for (const z of [-.6, .6]) { const geo = new T.ExtrudeGeometry(gable, { depth: .02, bevelEnabled: false }); geo.translate(0, 0, -.01); mesh(geo, ginger, g, 0, 1.12, z); }
        for (const side of [-1, 1]) {
          const slab = box(1.0, .1, 1.5, dark, side * .4, 1.44, 0); slab.rotation.z = side * -.69;
          const edge = box(1.02, .06, .08, icing, side * .4, 1.47, .76); edge.rotation.z = side * -.69;
          const edge2 = box(1.02, .06, .08, icing, side * .4, 1.47, -.76); edge2.rotation.z = side * -.69;
          for (let k = 0; k < 6; k++) { const z = -.65 + k * .26; const drip = snowLump(side * .79, 1.08, z, .07, .1, .07); drip.position.x = side * .8; }
          box(.08, .05, 1.54, icing, side * .79, 1.12, 0);
        }
        box(.1, .1, 1.56, icing, 0, 1.79, 0);
        box(.24, .42, .24, solid(0x9c6238), .42, 1.78, -.25); box(.28, .06, .28, icing, .42, 2.0, -.25);
        box(.36, .56, .04, door, 0, .4, .61);
        const pane = glow(0xffd98a);
        for (const x of [-.48, .48]) { box(.28, .28, .03, pane, x, .78, .61); box(.32, .04, .04, icing, x, .94, .62); box(.32, .04, .04, icing, x, .62, .62); lamp(x, .78, .64); }
        box(.03, .26, .26, pane, .76, .78, 0); box(.03, .26, .26, pane, -.76, .78, 0);
        const candy = [0xc4513a, 0x3a7a55, 0xfbf8f0, 0xe2bb58];
        for (let k = 0; k < 9; k++) ball(.03, solid(candy[k % candy.length], { roughness: .35 }), -.68 + k * .17, 1.1, .63, 0);
        for (let k = 0; k < 5; k++) ball(.028, solid(candy[(k + 1) % candy.length], { roughness: .35 }), -.2 + k * .1, .7, .64, 0);
        for (const x of [-.36, .36]) { cyl(.018, .018, .42, icing, x, .33, .78, 5); const pop = cyl(.11, .11, .04, solid(0xc4513a), x, .58, .78, 14); pop.rotation.x = Math.PI / 2; const swirl = mesh(new T.TorusGeometry(.065, .014, 4, 14), icing, g, x, .58, .805); swirl.rotation.z = .4; }
      }
    };
    builders[id]();

    // 量好大小：按占地缩放（高度不限），摆到正中、脚底落地；灯位跟着一起换算（灯位记在 g 上，g 的变换由天象层读 matrixWorld）
    g.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(g), size = bounds.getSize(new T.Vector3()), center = bounds.getCenter(new T.Vector3());
    const scale = Math.min(1, def.footprint.width * .985 / size.x, def.footprint.depth * .985 / size.z);
    g.scale.setScalar(scale); g.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    if (mergeDetails) { for (const child of g.children) if (child.isGroup) mergeDetails(child); mergeDetails(g); }
    // 彩灯一明一暗：合并以后找出用彩灯材质的那几块，每画一帧按时间调亮度（夜里底子亮，白天底子暗，看不出来）
    g.traverse(item => {
      const entry = item.isMesh && twinkles.find(t => t.mat === item.material);
      if (entry) item.onBeforeRender = () => { const t = (global.performance ? global.performance.now() : Date.now()) / 1000; entry.mat.emissiveIntensity = light.base * (.45 + .55 * (.5 + .5 * Math.sin(t * entry.speed + entry.phase))); };
    });
    root.updateMatrixWorld(true);
    const fitted = new T.Box3().setFromObject(root), fittedSize = fitted.getSize(new T.Vector3());
    root.userData.modelBounds = { width: fittedSize.x, depth: fittedSize.z, height: fittedSize.y };
    root.userData.footprint = { width: def.footprint.width, depth: def.footprint.depth };
    let environmentKey = '';
    root.userData.homesteadRuntime = {
      ownedMaterials,
      getLampAnchors() { return lamps; },
      setEnvironment(snapshot) {
        const daylight = Math.max(0, Math.min(1, Number.isFinite(snapshot?.daylight) ? snapshot.daylight : snapshot?.phaseId === 'night' ? 0 : 1));
        const key = String(daylight); if (key === environmentKey) return false; environmentKey = key;
        light.base = .12 + (1 - daylight) * 1.5;
        for (const mat of glows) mat.emissiveIntensity = light.base;
        return true;
      }
    };
    return root;
  }

  // ---------- 缩略图：画法照 homestead-art.js（暖纸底、远山、太阳光晕、分层的渐变和高光） ----------
  let sequence = 0;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
  const L = (d, color, width = 2, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const C = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
  const Ell = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
  const R = (x, y, w, h, fill, r = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
  const grad = (id, stops, horizontal) => `<linearGradient id="${id}" x1="0" y1="0" x2="${horizontal ? 1 : .18}" y2="${horizontal ? 0 : 1}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const BULB = ['#ffe2a0', '#ff9d90', '#9fe0b6', '#a9c9ff'];
  function snowGround(x, y, w) { return Ell(x, y + 4, w, 12, '#718664', 'opacity=".12"') + P(`M${x - w - 6} ${y}q20-15 48-9 32-16 62-5 40-11 66 3 34-1 52 12-64 17-228-1Z`, '#f3f6f1') + P(`M${x - w + 20} ${y - 2}q30-9 60-4`, 'none', 'stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".8"'); }
  function flake(x, y, r, o = .7) { return `<g transform="translate(${x} ${y})" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="${o}"><path d="M0 -${r}V${r}M-${(r * .87).toFixed(1)} -${r / 2}L${(r * .87).toFixed(1)} ${r / 2}M-${(r * .87).toFixed(1)} ${r / 2}L${(r * .87).toFixed(1)} -${r / 2}"/></g>`; }
  function starPath(x, y, r, fill, extra = '') { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .42 : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ' ' + (y + Math.sin(a) * rr).toFixed(1); } return P(d + 'Z', fill, extra); }
  const bulbs = (points, offset = 0) => points.map(([x, y], i) => C(x, y, 3.6, BULB[(i + offset) % BULB.length]) + C(x - 1, y - 1, 1.2, '#ffffff', 'opacity=".75"')).join('');
  const draw = {
    winterSpruce(uid) {
      let s = snowGround(240, 258, 120) + R(230, 226, 20, 32, `url(#${uid}-wood)`, 3);
      const tiers = [[240, 232, 92, 70], [240, 188, 76, 62], [240, 148, 60, 54], [240, 112, 42, 46]];
      tiers.forEach(([x, y, w, h], i) => { s += P(`M${x - w} ${y}Q${x} ${y + 14} ${x + w} ${y}L${x} ${y - h}Z`, `url(#${uid}-leaf)`) + P(`M${x - w} ${y}Q${x - w * .4} ${y + 8} ${x - w * .1} ${y + 9}L${x} ${y - h}Z`, '#2c6446', 'opacity=".35"') + P(`M${x - w + 6} ${y - 2}q${w * .5} 10 ${w - 6} 6q${w * .45} 4 ${w - 8} -6`, 'none', 'stroke="#f4f6f1" stroke-width="5" stroke-linecap="round" opacity=".92"'); });
      s += L('M172 222Q240 236 302 200M190 180Q240 192 286 162M204 142Q240 152 272 128', '#e2bb58', 3);
      s += bulbs([[176, 214], [196, 224], [220, 230], [248, 228], [274, 220], [296, 206], [194, 176], [214, 184], [238, 186], [262, 180], [280, 170], [208, 138], [228, 146], [252, 142], [268, 134], [226, 108], [244, 112], [256, 104]]);
      for (const [x, y, c] of [[204, 200, '#c4513a'], [266, 196, '#5b86b8'], [232, 162, '#e2bb58'], [258, 152, '#c4513a'], [222, 124, '#5b86b8'], [282, 228, '#e2bb58']]) s += C(x, y, 7, c) + C(x - 2, y - 2.5, 2.2, '#ffffff', 'opacity=".7"');
      s += C(240, 60, 26, '#fff4c4', 'opacity=".45"') + starPath(240, 62, 17, `url(#${uid}-gold)`, 'stroke="#b98d2f" stroke-width="1.4"');
      return s + flake(118, 96, 7) + flake(368, 120, 6, .6) + flake(392, 70, 5, .5);
    },
    winterGifts(uid) {
      let s = snowGround(240, 262, 124);
      const gift = (x, y, w, h, body, side, ribbon) => P(`M${x} ${y}h${w}l18-10v${-h}l-18 10Z`, side) + R(x, y - h, w, h, body, 2) + P(`M${x} ${y - h}l18-10h${w}l-18 10Z`, body, 'opacity=".82"') +
        R(x + w / 2 - 5, y - h, 10, h, ribbon) + P(`M${x + w / 2 - 5} ${y - h}l18-10h10l-18 10Z`, ribbon) + P(`M${x + w / 2} ${y - h - 4}q-22-20-20 2q4 6 20 0q16 6 20 0q2-22-20-2Z`, ribbon, 'stroke="#9c7426" stroke-width="1.2"');
      s += gift(170, 256, 96, 74, '#c24a33', '#8f3223', `url(#${uid}-gold)`) + gift(266, 258, 76, 58, '#3b7a55', '#285a3e', '#f4efe3') + gift(184, 182, 62, 46, '#f1e6cf', '#cbbd9e', '#c4513a');
      s += gift(330, 262, 48, 38, '#e2bb58', '#a9822d', '#c4513a') + gift(120, 262, 50, 40, '#5b7fb0', '#3f5f8e', `url(#${uid}-gold)`);
      s += P('M176 182q20-8 34-2', 'none', 'stroke="#ffffff" stroke-width="5" stroke-linecap="round"') + P('M272 200q16-6 30-1', 'none', 'stroke="#ffffff" stroke-width="5" stroke-linecap="round"');
      return s + flake(100, 110, 7) + flake(386, 92, 6, .6) + flake(410, 150, 5, .5);
    },
    winterSnowman(uid) {
      let s = snowGround(240, 262, 112);
      s += Ell(240, 222, 52, 44, `url(#${uid}-snow)`) + Ell(240, 160, 38, 34, `url(#${uid}-snow)`) + Ell(240, 110, 28, 27, `url(#${uid}-snow)`);
      s += C(230, 104, 3, '#2f2c2a') + C(250, 104, 3, '#2f2c2a') + P('M240 112l24 5-24 4Z', '#e58a3a') + P('M228 122q12 8 24 0', 'none', 'stroke="#2f2c2a" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 4"');
      for (const y of [150, 166, 182]) s += C(240, y, 3.4, '#2f2c2a');
      s += P('M206 134q34 14 68 0l-2 12q-32 12-64 0Z', '#c4513a') + P('M254 140l12 34-12 3-6-32Z', '#b4442f');
      s += P('M214 88q26-58 54-6Z', '#c4513a') + Ell(241, 88, 30, 7, '#fbfaf6') + C(266, 46, 8, '#fbfaf6');
      s += L('M204 158L160 132M276 158L316 130', '#6b4a30', 3.4) + L('M160 132l-10-6M160 132l-4-10M316 130l10-8', '#6b4a30', 2.2) + P('M318 126l14-34 14 34Z', '#3a7a55');
      return s + flake(110, 120, 7) + flake(380, 160, 6, .6) + flake(140, 70, 5, .5) + flake(400, 96, 6, .55);
    },
    winterArch(uid) {
      let s = snowGround(240, 262, 150);
      for (const x of [150, 330]) s += R(x - 14, 246, 28, 14, `url(#${uid}-stone)`, 3) + R(x - 8, 108, 16, 140, '#efe9d6', 6) + L(`M${x - 10} 240q20-10 0-22q-20-10 0-22q20-10 0-22q-20-10 0-22q20-10 0-22q-20-10 0-22`, '#3a7a55', 6);
      s += L('M150 112Q240 20 330 112', '#3a7a55', 13) + L('M158 100Q240 24 322 100', '#ffffff', 4, 'opacity=".9"');
      const arc = Array.from({ length: 13 }, (_, i) => { const t = (i + .5) / 13, x = 150 + 180 * t, y = 112 - 4 * 46 * t * (1 - t) * 1.9; return [x, y + 8]; });
      s += bulbs(arc) + bulbs([[148, 140], [152, 168], [148, 196], [152, 224], [332, 140], [328, 168], [332, 196], [328, 224]], 1);
      s += P('M232 56q8-16 16 0l3 14h-22Z', `url(#${uid}-gold)`, 'stroke="#9c7426" stroke-width="1.2"') + C(240, 72, 3, '#b98d2f') + P('M226 50q14-10 28 0q-14 6-28 0Z', '#c4513a');
      return s + flake(96, 92, 7) + flake(392, 90, 6, .6) + flake(410, 170, 5, .5);
    },
    winterCottage(uid) {
      let s = snowGround(240, 264, 140);
      s += P('M156 258V172h168v86Z', `url(#${uid}-ginger)`) + P('M324 258l26-14v-72l-26 0Z', '#8a5532');
      s += P('M140 178L240 108L340 178Z', '#8a5532') + P('M340 178l26-14-100-70-26 14Z', '#6e4128') + L('M140 178L240 108L340 178', '#fbf8f0', 9) + L('M240 108l26-14', '#fbf8f0', 7);
      for (let k = 0; k < 9; k++) s += C(150 + k * 22, 184 + (k % 2) * 4, 4.6, '#fbf8f0');
      s += R(292, 92, 20, 34, '#9c6238', 2) + R(290, 88, 24, 8, '#fbf8f0', 3);
      s += R(222, 206, 36, 52, '#6e3f24', 4) + C(250, 234, 2.6, '#e2bb58');
      for (const x of [172, 278]) s += R(x - 2, 194, 34, 30, '#fbf8f0', 4) + R(x + 2, 198, 26, 22, `url(#${uid}-lamp)`, 2) + L(`M${x + 15} 198v22M${x + 2} 209h26`, '#9b7a4e', 1.6);
      const dots = ['#c4513a', '#3a7a55', '#e2bb58', '#5b86b8'];
      for (let k = 0; k < 8; k++) s += C(166 + k * 21, 182, 3.2, dots[k % 4]);
      for (const x of [198, 282]) s += L(`M${x} 262v-30`, '#fbf8f0', 3) + C(x, 226, 10, '#c4513a') + P(`M${x - 7} 226q7-9 14 0q-7 7-14 0`, 'none', 'stroke="#fbf8f0" stroke-width="2"');
      return s + flake(104, 96, 7) + flake(392, 70, 6, .6) + flake(404, 140, 5, .5);
    }
  };
  function art(id, options = {}) {
    if (!draw[id]) return '';
    const item = global.SpiritHomestead?.getScenery?.(id) || {}, palette = item.palette || { primary: '#6c8a70', soft: '#eeeddc' };
    const uid = `spirit-winter-${++sequence}`, name = options.label || item.name || '冬日限定';
    const width = Number.isFinite(options.size) && options.size > 0 ? Math.min(1600, options.size) : '100%';
    const defs = `<defs><linearGradient id="${uid}-sky" x2="0" y2="1"><stop stop-color="#fbf6e6"/><stop offset="1" stop-color="${palette.soft}"/></linearGradient><radialGradient id="${uid}-sun"><stop stop-color="#fff8d9" stop-opacity=".92"/><stop offset="1" stop-color="#fff2c8" stop-opacity="0"/></radialGradient>` +
      grad(uid + '-leaf', ['#5f9a6c', '#3a7a55', '#25563c']) + grad(uid + '-wood', ['#a07c55', '#6b4a30'], true) + grad(uid + '-gold', ['#fff3c2', '#e8c46a', '#b98d2f']) +
      grad(uid + '-snow', ['#ffffff', '#eef2f0', '#cdd8d6']) + grad(uid + '-stone', ['#e9e5cb', '#c8cbb1', '#9fae94']) + grad(uid + '-ginger', ['#c9905a', '#b07443', '#8a5532']) + grad(uid + '-lamp', ['#fff6ce', '#f3d98e', '#d8ae5a']) + '</defs>';
    return `<svg xmlns="http://www.w3.org/2000/svg" class="${esc(options.className || 'spirit-homestead-art')}" viewBox="0 0 480 300" width="${width}" role="img" aria-labelledby="${uid}-title" focusable="false"><title id="${uid}-title">${esc(name)}</title>${defs}` +
      `<rect width="480" height="300" fill="url(#${uid}-sky)"/><circle cx="324" cy="88" r="96" fill="url(#${uid}-sun)"/><circle cx="339" cy="72" r="23" fill="#f8e9ba" opacity=".53"/>` +
      `<path d="M0 202 53 144l44 29 53-58 70 75 54-45 79 54 58-59 69 68v92H0Z" fill="${palette.primary}" opacity=".07"/><path d="m0 239 68-46 81 29 70-21 62 23 82-38 117 51v63H0Z" fill="${palette.primary}" opacity=".06"/>` +
      draw[id](uid) + L('M32 277q44 4 65-2m279 0q39 6 70-3', '#fff9e6', 2.5, 'opacity=".85"') + `</svg>`;
  }
  global.SpiritWinterDecorArt = Object.freeze({ ids: IDS.slice(), model, art });
})(typeof window !== 'undefined' ? window : globalThis);
