/* 云间灵田 · 四阶护田阵法 3D 与高精矢量水墨特效（阶段 441 宋风无像素化版，2026-12-27）
 * 严格承袭云间灵田原生视觉体系：
 *  - 立体层（Three.js）：全部采用温润青玉、素白陶石、古铜流金哑光材质（零斜向大尺寸贴图、零荧光霓虹色、全 Mesh 置空 raycast）；
 *  - 大气层（Retina 2× 矢量 Canvas2D，同 mature-effects.js / sect-effects.js 架构）：所有阵纹、卦象、祥云、剑气拖尾、庚金丝线
 *    与山岚雾霭均按 3D 坐标实时投影为原生抗锯齿矢量笔触，彻底消除任何像素锯齿，且在 WebGL 与软件 Canvas 渲染下保持完全一致的细腻观感。
 */
(function (global) {
  'use strict';

  const NOOP_RAYCAST = function () {};
  const TAU = Math.PI * 2;
  const BASE_Y = 0.245;
  const RING_R = 9.85;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** 宋风青绿山水矿物色系（与灵田草地、石径、水渠、松柏、灵石同脉） */
  const WUXING_MINERALS = [
    { key: 'metal', ch: '金', hex: 0xe2c678, em: 0xb08b36, css: '#d8b45c', glow: 'rgba(232,204,124,', soft: '#f4e3ae' },
    { key: 'wood',  ch: '木', hex: 0x7cb48a, em: 0x457d55, css: '#68a278', glow: 'rgba(138,196,154,', soft: '#cde8d4' },
    { key: 'water', ch: '水', hex: 0x7ab0bd, em: 0x427988, css: '#699fae', glow: 'rgba(136,192,206,', soft: '#cde6ec' },
    { key: 'fire',  ch: '火', hex: 0xd47b5c, em: 0x9c482e, css: '#c76d4f', glow: 'rgba(218,136,104,', soft: '#f2ccb8' },
    { key: 'earth', ch: '土', hex: 0xc8a66c, em: 0x8c6b36, css: '#b89457', glow: 'rgba(208,176,120,', soft: '#e8d7b4' }
  ];

  const TRIGRAMS = [[1,1,1],[0,1,1],[1,0,1],[0,0,1],[1,1,0],[0,1,0],[1,0,0],[0,0,0]];

  function createSpiritFormationEffects(options) {
    options = options || {};
    const T = options.THREE;
    const parent = options.parent;
    const container = options.container || null;
    const camera = options.camera || null;
    const software = !!options.software;
    const reducedMotion = !!options.reducedMotion;
    const mobile = !!options.mobile;

    const root = new T.Group();
    root.name = 'spirit-formation-effects';
    root.position.set(0, BASE_Y, 0);
    parent.add(root);

    // ---- 高清抗锯齿 2D 矢量氛围覆盖层（同 mature-effects.js / sect-effects.js，置于田块标签之下） ----
    const doc = container && (container.ownerDocument || global.document);
    let canvas = null, ctx = null;
    if (doc && container && camera) {
      canvas = doc.createElement('canvas');
      try { ctx = canvas.getContext('2d', { alpha: true }); } catch (_) { ctx = null; }
      if (ctx) {
        canvas.className = 'spirit-formation-overlay';
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;';
        container.appendChild(canvas);
      } else {
        canvas = null;
      }
    }

    let width = 1, height = 1, ratio = 1, painted = false, disposed = false;
    let activeKey = '', activeMeta = null, currentGroup = null;
    let animTime = 1.1;
    let updaters = [];
    let overlayPainter = null;

    const trackedGeos = [];
    const trackedMats = [];
    const projVec = new T.Vector3();

    function trackGeo(g) { trackedGeos.push(g); return g; }
    function trackMat(m) { trackedMats.push(m); return m; }
    function noPick(obj) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.raycast = NOOP_RAYCAST;
      return obj;
    }
    function addMesh(geo, mat, host, x, y, z) {
      const m = noPick(new T.Mesh(geo, mat));
      if (x !== undefined) m.position.set(x, y, z);
      host.add(m);
      return m;
    }

    /** 将相对阵法中心 root 的 3D 坐标精确投影到屏幕 2D 像素（自动跟随镜头旋转、俯仰与缩放） */
    function projectLocal(x, y, z) {
      projVec.set(x, y, z);
      root.localToWorld(projVec);
      projVec.project(camera);
      return {
        x: (projVec.x * 0.5 + 0.5) * width,
        y: (-projVec.y * 0.5 + 0.5) * height,
        z: projVec.z,
        ok: projVec.z > -1 && projVec.z < 1
      };
    }

    /** 估算局部 1 世界单位在当前镜头下的屏幕像素比例（用于保持矢量装饰自然缩放） */
    function screenScale() {
      const a = projectLocal(0, 0, 0), b = projectLocal(1, 0, 0), c = projectLocal(0, 0, 1);
      return Math.max(8, Math.min(80, Math.max(Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - a.x, c.y - a.y))));
    }

    function clearOverlay() {
      if (!ctx || !canvas || !painted) return;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      painted = false;
    }

    function resize() {
      if (disposed || !canvas || !ctx) return false;
      const size = typeof options.getViewport === 'function' ? options.getViewport() : null;
      const w = Math.max(1, Math.round(Number(size && size.width) || container.clientWidth || 1));
      const h = Math.max(1, Math.round(Number(size && size.height) || container.clientHeight || 1));
      const req = typeof options.getPixelRatio === 'function' ? options.getPixelRatio() : (global.devicePixelRatio || 1);
      const isMob = typeof options.isMobile === 'function' ? !!options.isMobile() : mobile;
      // 矢量覆盖层保持清晰 Retina 精度（桌面最高 2×，手机 1.5×）
      const r = Math.min(clamp(Number(req) || 1, 1, isMob ? 1.5 : 2), Math.sqrt(6000000 / (w * h)));
      if (width === w && height === h && ratio === r && canvas.width === Math.round(w * r) && canvas.height === Math.round(h * r)) return false;
      width = w; height = h; ratio = r;
      canvas.width = Math.max(1, Math.round(w * r));
      canvas.height = Math.max(1, Math.round(h * r));
      painted = false;
      return true;
    }

    /** 矢量辅助：沿 3D 点列绘制丝滑抗锯齿柔和光弧（零像素锯齿，带起止羽化渐变） */
    function strokeProjectedArc(pts3, strokeRgb, alpha, lineWidth, glowWidth, fadeTail) {
      if (!ctx || pts3.length < 2) return;
      const pts = pts3.map(p => projectLocal(p[0], p[1], p[2]));
      const p0 = pts[0], p1 = pts[pts.length - 1];
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      let style;
      if (fadeTail) {
        const g = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
        g.addColorStop(0, `rgba(${strokeRgb},0)`);
        g.addColorStop(0.28, `rgba(${strokeRgb},${(alpha * 0.36).toFixed(3)})`);
        g.addColorStop(0.75, `rgba(${strokeRgb},${(alpha * 0.88).toFixed(3)})`);
        g.addColorStop(1, `rgba(${strokeRgb},${alpha.toFixed(3)})`);
        style = g;
      } else {
        style = `rgba(${strokeRgb},${alpha.toFixed(3)})`;
      }
      if (glowWidth > 0) {
        ctx.strokeStyle = fadeTail ? style : `rgba(${strokeRgb},${(alpha * 0.26).toFixed(3)})`;
        ctx.globalAlpha = fadeTail ? 0.32 : 1;
        ctx.lineWidth = glowWidth;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = style;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
      ctx.restore();
    }

    /** 矢量辅助：投影绘制 3D 闭合圆环 */
    function strokeProjectedCircle(radius, y, segments, strokeStyle, lineWidth, dash) {
      if (!ctx) return;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * TAU;
        const q = projectLocal(Math.cos(a) * radius, y, Math.sin(a) * radius);
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      }
      ctx.closePath();
      if (dash) ctx.setLineDash(dash);
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    /** 矢量辅助：柔和星辉光斑（同 mature-effects.js 温润光晕） */
    function drawSoftGlow(q, r, innerRgba, midRgba, outerRgba) {
      if (!ctx || !q.ok || r <= 0.5) return;
      const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
      g.addColorStop(0, innerRgba);
      g.addColorStop(0.45, midRgba);
      g.addColorStop(1, outerRgba);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(q.x, q.y, r, 0, TAU);
      ctx.fill();
    }

    /** 宋风温润雕塑飞剑（瓷玉剑刃＋古铜金脊＋莲瓣双翼护手＋温润竹柄＋金穗，无塑料霓虹） */
    function makePorcelainSword(opts) {
      const g = new T.Group();
      const len = opts.length || 2.65;
      const bladeMat = opts.bladeMat;
      const spineMat = opts.spineMat || opts.goldMat;
      const goldMat = opts.goldMat;
      const gripMat = opts.gripMat;

      // 柔和双面剑身
      const bodyGeo = trackGeo(new T.CylinderGeometry(0.058, 0.132, len * 0.66, 6));
      bodyGeo.scale(1.34, 1, 0.28);
      addMesh(bodyGeo, bladeMat, g, 0, len * 0.16, 0);

      // 纤利剑锋
      const tipGeo = trackGeo(new T.ConeGeometry(0.075, len * 0.31, 6));
      tipGeo.scale(1.34, 1, 0.28);
      addMesh(tipGeo, bladeMat, g, 0, len * 0.64, 0);

      // 古金中脊线
      const spineGeo = trackGeo(new T.CylinderGeometry(0.015, 0.022, len * 0.68, 6));
      addMesh(spineGeo, spineMat, g, 0, len * 0.20, 0);

      // 莲纹双翼古铜护手
      const guardGeo = trackGeo(new T.SphereGeometry(0.115, 10, 8));
      guardGeo.scale(1.5, 0.62, 0.72);
      addMesh(guardGeo, goldMat, g, 0, -len * 0.17, 0);

      const wingGeo = trackGeo(new T.ConeGeometry(0.068, 0.30, 6));
      wingGeo.scale(1, 1, 0.42);
      const wL = addMesh(wingGeo, goldMat, g, -0.22, -len * 0.14, 0);
      wL.rotation.z = 1.08;
      const wR = addMesh(wingGeo, goldMat, g, 0.22, -len * 0.14, 0);
      wR.rotation.z = -1.08;

      // 细竹剑柄与玉金剑首
      const gripGeo = trackGeo(new T.CylinderGeometry(0.042, 0.048, len * 0.23, 8));
      addMesh(gripGeo, gripMat, g, 0, -len * 0.31, 0);
      const pomGeo = trackGeo(new T.SphereGeometry(0.072, 10, 8));
      addMesh(pomGeo, goldMat, g, 0, -len * 0.44, 0);

      if (opts.withTassel) {
        const tasGeo = trackGeo(new T.ConeGeometry(0.046, 0.34, 6));
        const tas = addMesh(tasGeo, goldMat, g, 0, -len * 0.60, 0);
        tas.rotation.x = Math.PI;
      }

      if (!opts.vertical) g.rotation.x = Math.PI / 2;
      const holder = new T.Group();
      holder.add(g);
      return holder;
    }

    function clearCurrent() {
      if (currentGroup) {
        root.remove(currentGroup);
        currentGroup = null;
      }
      updaters = [];
      overlayPainter = null;
      clearOverlay();
      for (const g of trackedGeos) g.dispose();
      for (const m of trackedMats) m.dispose();
      trackedGeos.length = 0;
      trackedMats.length = 0;
    }

    // =========================================================================
    // 一阶 · 小迷踪阵：「青岚玉雾 · 阵旗隐圃」
    // 3D 温润素石玉旗 + Retina 抗锯齿水墨岚雾与手绘如意祥云纹
    // =========================================================================
    function buildMizong() {
      const g = new T.Group();

      // 地面素玉细边环（同 scene.js courtBorder 质感）
      const ringGeo = trackGeo(new T.RingGeometry(RING_R - 0.18, RING_R - 0.04, 96));
      const ringMat = trackMat(new T.MeshBasicMaterial({
        color: 0xd6e6d8, transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false
      }));
      const ring = addMesh(ringGeo, ringMat, g, 0, 0.02, 0);
      ring.rotation.x = -Math.PI / 2;

      // 八方温润石座玉旗（素石基座＋杉木杆＋古铜矛首＋米白青岚素绸旗）
      const plinthGeo = trackGeo(new T.CylinderGeometry(0.18, 0.25, 0.16, 8));
      const capGeo = trackGeo(new T.CylinderGeometry(0.14, 0.18, 0.06, 8));
      const poleGeo = trackGeo(new T.CylinderGeometry(0.024, 0.030, 1.72, 8));
      const finialGeo = trackGeo(new T.SphereGeometry(0.056, 10, 8));
      const flagGeo = trackGeo(new T.PlaneGeometry(0.62, 0.38, 6, 1));
      flagGeo.translate(0.31, 0, 0);

      const stoneMat = trackMat(new T.MeshStandardMaterial({ color: 0xc8ceb7, roughness: 0.82 }));
      const jadeTrimMat = trackMat(new T.MeshStandardMaterial({ color: 0x9fc2ae, emissive: 0x6ea085, emissiveIntensity: 0.16, roughness: 0.55 }));
      const woodMat = trackMat(new T.MeshStandardMaterial({ color: 0x7e6950, roughness: 0.78 }));
      const bronzeMat = trackMat(new T.MeshStandardMaterial({ color: 0xd6ba74, emissive: 0x997c38, emissiveIntensity: 0.18, metalness: 0.35, roughness: 0.42 }));
      const clothMat = trackMat(new T.MeshStandardMaterial({
        color: 0xf2f6ea, emissive: 0xbcd8c6, emissiveIntensity: 0.18, transparent: true, opacity: 0.90, side: T.DoubleSide, roughness: 0.75
      }));

      const flags = [];
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const fg = new T.Group();
        fg.position.set(Math.cos(a) * (RING_R - 0.05), 0, Math.sin(a) * (RING_R - 0.05));
        fg.rotation.y = -a + Math.PI * 0.5;
        g.add(fg);
        addMesh(plinthGeo, stoneMat, fg, 0, 0.08, 0);
        addMesh(capGeo, jadeTrimMat, fg, 0, 0.19, 0);
        addMesh(poleGeo, woodMat, fg, 0, 1.04, 0);
        addMesh(finialGeo, bronzeMat, fg, 0, 1.94, 0);
        const cloth = addMesh(flagGeo, clothMat, fg, 0.02, 1.62, 0);
        flags.push({ cloth, phase: i * 0.85 });
      }

      updaters.push(t => {
        for (const f of flags) {
          f.cloth.rotation.y = Math.sin(t * 2.1 + f.phase) * 0.18;
        }
      });

      // Retina 矢量水墨岚雾 + 柔和如意祥云环
      const cloudSeeds = Array.from({ length: 22 }, (_, i) => ({
        a: (i * TAU) / 22,
        r: RING_R - 0.55 + (i % 4) * 0.42,
        y: 0.45 + (i % 3) * 0.34,
        sz: 1.55 + (i % 4) * 0.38,
        sp: (i % 2 === 0 ? 1 : -1) * (0.032 + (i % 3) * 0.012),
        ph: i * 1.13
      }));

      overlayPainter = t => {
        const u = screenScale();
        // 1. 柔和双层青岚细线环（无锯齿矢量）
        strokeProjectedCircle(RING_R + 0.14, 0.06, 96, 'rgba(232,243,234,0.44)', 1.25);
        strokeProjectedCircle(RING_R - 0.34, 0.06, 96, 'rgba(182,216,196,0.38)', 1.0, [8, 10]);

        // 2. 12 枚手绘如意祥云卷纹（紧贴地环，柔和优雅）
        ctx.save();
        ctx.strokeStyle = 'rgba(244,249,237,0.68)';
        ctx.lineWidth = Math.max(1.1, u * 0.055);
        ctx.lineCap = 'round';
        for (let i = 0; i < 12; i++) {
          const a = (i * TAU) / 12 + t * 0.03;
          const q = projectLocal(Math.cos(a) * (RING_R - 0.10), 0.10, Math.sin(a) * (RING_R - 0.10));
          const q2 = projectLocal(Math.cos(a + 0.06) * (RING_R - 0.10), 0.10, Math.sin(a + 0.06) * (RING_R - 0.10));
          if (!q.ok) continue;
          const ang = Math.atan2(q2.y - q.y, q2.x - q.x);
          const sc = u * 0.38;
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.arc(-sc * 0.65, 0, sc * 0.36, Math.PI * 0.25, Math.PI * 1.75);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(sc * 0.65, 0, sc * 0.36, Math.PI * 1.25, Math.PI * 0.75);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, -sc * 0.18, sc * 0.32, Math.PI, 0);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();

        // 3. 羽化水墨山岚云团（丝滑多层径向渐变，如仙山云海环绕药圃）
        for (const c of cloudSeeds) {
          const a = c.a + t * c.sp;
          const q = projectLocal(Math.cos(a) * c.r, c.y + Math.sin(t * 0.7 + c.ph) * 0.14, Math.sin(a) * c.r);
          if (!q.ok) continue;
          const rx = c.sz * u * (0.94 + Math.sin(t * 0.55 + c.ph) * 0.07);
          const ry = rx * 0.56;
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.scale(1, ry / rx);
          const gr = ctx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
          gr.addColorStop(0, 'rgba(247,250,242,0.28)');
          gr.addColorStop(0.42, 'rgba(229,241,232,0.16)');
          gr.addColorStop(0.78, 'rgba(205,226,214,0.05)');
          gr.addColorStop(1, 'rgba(205,226,214,0)');
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        // 4. 缓升玉岚灵尘
        for (let i = 0; i < 14; i++) {
          const cyc = ((t * 0.16 + i * 0.37) % 1);
          const a = (i * TAU) / 14 + t * 0.05;
          const r = RING_R - 0.35 + (i % 3) * 0.36;
          const q = projectLocal(Math.cos(a) * r, 0.35 + cyc * 2.1, Math.sin(a) * r);
          const alpha = Math.sin(cyc * Math.PI) * 0.65;
          drawSoftGlow(q, u * 0.22, `rgba(248,252,243,${alpha.toFixed(3)})`, `rgba(196,226,208,${(alpha * 0.45).toFixed(3)})`, 'rgba(196,226,208,0)');
        }
      };

      return g;
    }

    // =========================================================================
    // 二阶 · 颠倒五行阵：「宋瓷五行 · 八卦星盘」
    // 3D 五尊宋瓷矿物灵器（金木水火土）+ Retina 抗锯齿矢量八卦星环与相生金丝
    // =========================================================================
    function buildWuxing() {
      const g = new T.Group();

      // 温润古金＋青瓷双地面窄环（零贴图锯齿）
      const outRing = addMesh(
        trackGeo(new T.RingGeometry(RING_R + 0.02, RING_R + 0.14, 96)),
        trackMat(new T.MeshBasicMaterial({ color: 0xe2ca82, transparent: true, opacity: 0.46, side: T.DoubleSide, depthWrite: false })),
        g, 0, 0.025, 0
      );
      outRing.rotation.x = -Math.PI / 2;

      const inRing = addMesh(
        trackGeo(new T.RingGeometry(RING_R - 0.64, RING_R - 0.54, 96)),
        trackMat(new T.MeshBasicMaterial({ color: 0x9ec4ad, transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false })),
        g, 0, 0.025, 0
      );
      inRing.rotation.x = -Math.PI / 2;

      const plinthGeo = trackGeo(new T.CylinderGeometry(0.32, 0.42, 0.15, 8));
      const rimGeo = trackGeo(new T.CylinderGeometry(0.28, 0.32, 0.05, 8));
      const stoneMat = trackMat(new T.MeshStandardMaterial({ color: 0xd0d3bc, roughness: 0.78 }));
      const goldMat = trackMat(new T.MeshStandardMaterial({ color: 0xdfc274, emissive: 0xa48436, emissiveIntensity: 0.22, metalness: 0.42, roughness: 0.34 }));
      const haloGeo = trackGeo(new T.TorusGeometry(0.54, 0.024, 8, 32));

      const nodes = [];
      for (let i = 0; i < 5; i++) {
        const sp = WUXING_MINERALS[i];
        const a = (i * TAU) / 5 - Math.PI / 2;
        const holder = new T.Group();
        holder.position.set(Math.cos(a) * (RING_R - 0.24), 0, Math.sin(a) * (RING_R - 0.24));
        g.add(holder);

        addMesh(plinthGeo, stoneMat, holder, 0, 0.075, 0);
        addMesh(rimGeo, goldMat, holder, 0, 0.175, 0);

        const bodyMat = trackMat(new T.MeshStandardMaterial({
          color: sp.hex, emissive: sp.em, emissiveIntensity: 0.28, metalness: 0.22, roughness: 0.36
        }));
        const ringMat = trackMat(new T.MeshStandardMaterial({
          color: sp.hex, emissive: sp.em, emissiveIntensity: 0.24, roughness: 0.32, transparent: true, opacity: 0.82
        }));

        const core = new T.Group();
        core.position.y = 1.92;
        holder.add(core);

        if (sp.key === 'metal') {
          const dGeo = trackGeo(new T.OctahedronGeometry(0.30, 0));
          dGeo.scale(0.84, 1.32, 0.84);
          addMesh(dGeo, bodyMat, core, 0, 0, 0);
          const r1 = addMesh(haloGeo, goldMat, core, 0, 0, 0);
          r1.scale.setScalar(0.82); r1.rotation.x = Math.PI / 3;
          const r2 = addMesh(haloGeo, goldMat, core, 0, 0, 0);
          r2.scale.setScalar(0.82); r2.rotation.y = Math.PI / 2; r2.rotation.x = -Math.PI / 4;
        } else if (sp.key === 'wood') {
          addMesh(trackGeo(new T.SphereGeometry(0.22, 16, 12)), bodyMat, core, 0, 0, 0);
          const leafGeo = trackGeo(new T.ConeGeometry(0.14, 0.50, 6));
          leafGeo.scale(1.08, 1, 0.36);
          for (let k = 0; k < 3; k++) {
            const la = (k * TAU) / 3;
            const lf = addMesh(leafGeo, bodyMat, core, Math.cos(la) * 0.25, 0.05, Math.sin(la) * 0.25);
            lf.rotation.y = -la; lf.rotation.z = -0.50;
          }
        } else if (sp.key === 'water') {
          addMesh(trackGeo(new T.SphereGeometry(0.27, 18, 14)), bodyMat, core, 0, 0, 0);
          const w1 = addMesh(trackGeo(new T.TorusGeometry(0.44, 0.022, 8, 32)), ringMat, core, 0, -0.05, 0);
          w1.rotation.x = Math.PI / 2;
          const w2 = addMesh(trackGeo(new T.TorusGeometry(0.62, 0.018, 8, 32)), ringMat, core, 0, -0.19, 0);
          w2.rotation.x = Math.PI / 2;
        } else if (sp.key === 'fire') {
          addMesh(trackGeo(new T.ConeGeometry(0.23, 0.64, 10)), bodyMat, core, 0, 0.05, 0);
          const fSub = trackGeo(new T.ConeGeometry(0.12, 0.40, 8));
          for (let k = 0; k < 3; k++) {
            const fa = (k * TAU) / 3;
            const fl = addMesh(fSub, bodyMat, core, Math.cos(fa) * 0.18, -0.05, Math.sin(fa) * 0.18);
            fl.rotation.z = -Math.cos(fa) * 0.30; fl.rotation.x = Math.sin(fa) * 0.30;
          }
        } else {
          addMesh(trackGeo(new T.BoxGeometry(0.42, 0.42, 0.42)), bodyMat, core, 0, 0, 0);
          const cap = addMesh(trackGeo(new T.ConeGeometry(0.21, 0.22, 4)), goldMat, core, 0, 0.31, 0);
          cap.rotation.y = Math.PI / 4;
        }

        const orbit = addMesh(haloGeo, ringMat, holder, 0, 1.92, 0);
        orbit.rotation.x = Math.PI / 2.6;
        nodes.push({ holder, core, orbit, sp, baseAngle: a, phase: i * 1.256, curAngle: a, curY: 1.92 });
      }

      updaters.push(t => {
        for (const n of nodes) {
          const a = n.baseAngle + t * 0.13;
          const y = 1.92 + Math.sin(t * 1.55 + n.phase) * 0.20;
          n.curAngle = a; n.curY = y;
          n.holder.position.set(Math.cos(a) * (RING_R - 0.24), 0, Math.sin(a) * (RING_R - 0.24));
          n.core.position.y = y;
          n.core.rotation.y = t * 1.15 + n.phase;
          n.orbit.position.y = y;
          n.orbit.rotation.z = t * 1.5 + n.phase;
          n.orbit.rotation.y = t * 0.6;
        }
      });

      overlayPainter = t => {
        const u = screenScale();
        // 1. 细腻抗锯齿双层古金青玉法环 + 40 道柔和刻度
        strokeProjectedCircle(RING_R + 0.22, 0.05, 96, 'rgba(224,196,120,0.58)', 1.4);
        strokeProjectedCircle(RING_R - 0.26, 0.05, 96, 'rgba(232,212,152,0.34)', 0.95, [6, 8]);
        strokeProjectedCircle(RING_R - 0.72, 0.05, 96, 'rgba(146,194,166,0.52)', 1.2);

        // 2. 八方清晰矢量八卦三爻（随阵缓缓逆旋，无丝毫锯齿）
        ctx.save();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 - t * 0.06;
          const q = projectLocal(Math.cos(a) * (RING_R - 0.26), 0.08, Math.sin(a) * (RING_R - 0.26));
          const q2 = projectLocal(Math.cos(a + 0.05) * (RING_R - 0.26), 0.08, Math.sin(a + 0.05) * (RING_R - 0.26));
          if (!q.ok) continue;
          const ang = Math.atan2(q2.y - q.y, q2.x - q.x);
          const sc = Math.max(9, u * 0.44);
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(ang);
          // 柔和素雅玉牌底衬
          ctx.fillStyle = 'rgba(248,246,232,0.58)';
          ctx.strokeStyle = 'rgba(196,170,104,0.68)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(-sc * 0.72, -sc * 0.48, sc * 1.44, sc * 0.96, 4);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = i % 2 === 0 ? '#8c6d2c' : '#4a7a60';
          ctx.lineWidth = Math.max(1.5, sc * 0.14);
          ctx.lineCap = 'round';
          const bars = TRIGRAMS[i];
          for (let b = 0; b < 3; b++) {
            const by = (b - 1) * sc * 0.25;
            if (bars[b]) {
              ctx.beginPath(); ctx.moveTo(-sc * 0.46, by); ctx.lineTo(sc * 0.46, by); ctx.stroke();
            } else {
              ctx.beginPath(); ctx.moveTo(-sc * 0.46, by); ctx.lineTo(-sc * 0.11, by); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(sc * 0.11, by); ctx.lineTo(sc * 0.46, by); ctx.stroke();
            }
          }
          ctx.restore();
        }
        ctx.restore();

        // 3. 凌空五行相生柔金丝弧（流畅串联五尊灵器）
        for (let i = 0; i < 5; i++) {
          const n1 = nodes[i], n2 = nodes[(i + 1) % 5];
          const pts = [];
          const span = TAU / 5;
          for (let s = 0; s <= 14; s++) {
            const f = s / 14;
            const a = n1.curAngle + span * f;
            const y = n1.curY * (1 - f) + n2.curY * f + Math.sin(f * Math.PI) * 0.22;
            pts.push([Math.cos(a) * (RING_R - 0.24), y, Math.sin(a) * (RING_R - 0.24)]);
          }
          strokeProjectedArc(pts, '224,198,126', 0.42, 1.35, 4.2, false);
        }

        // 4. 五尊灵器的柔雾光柱与宋风印章名牌（金木水火土）
        for (const n of nodes) {
          const r = RING_R - 0.24;
          const x = Math.cos(n.curAngle) * r, z = Math.sin(n.curAngle) * r;
          const bot = projectLocal(x, 0.16, z);
          const top = projectLocal(x, n.curY + 0.25, z);
          if (bot.ok && top.ok) {
            // 丝柔光柱（纯矢量梯度，绝无柱体硬边）
            const gBeam = ctx.createLinearGradient(bot.x, bot.y, top.x, top.y);
            gBeam.addColorStop(0, `${n.sp.glow}0.34)`);
            gBeam.addColorStop(0.55, `${n.sp.glow}0.16)`);
            gBeam.addColorStop(1, `${n.sp.glow}0)`);
            ctx.save();
            ctx.strokeStyle = gBeam;
            ctx.lineWidth = Math.max(8, u * 0.48);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(bot.x, bot.y);
            ctx.lineTo(top.x, top.y);
            ctx.stroke();
            ctx.restore();

            drawSoftGlow(top, u * 0.72, `${n.sp.glow}0.32)`, `${n.sp.glow}0.12)`, `${n.sp.glow}0)`);

            // 底座旁温润圆形印鉴（金/木/水/火/土）
            const badgeR = Math.max(8.5, u * 0.34);
            ctx.save();
            ctx.fillStyle = 'rgba(251,249,239,0.88)';
            ctx.strokeStyle = n.sp.css;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(bot.x, bot.y + badgeR * 0.35, badgeR, 0, TAU);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = n.sp.css;
            ctx.font = `600 ${Math.round(badgeR * 1.15)}px "Songti SC","STKaiti",serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(n.sp.ch, bot.x, bot.y + badgeR * 0.40);
            ctx.restore();
          }
        }
      };

      return g;
    }

    // =========================================================================
    // 三阶 · 青元剑阵：「青竹蜂云 · 游剑画弧」
    // 3D 青瓷金脊飞剑（1–5 柄实时匹配剩余剑气）+ Retina 丝滑水墨剑气拖尾弧
    // =========================================================================
    function buildQingyuan(charges) {
      const g = new T.Group();
      const count = Math.max(1, Math.min(5, Number.isInteger(charges) ? charges : 5));
      const orbitR = RING_R - 0.65;

      // 素玉＋古金双窄地环
      const baseRing = addMesh(
        trackGeo(new T.RingGeometry(RING_R - 0.14, RING_R - 0.02, 96)),
        trackMat(new T.MeshBasicMaterial({ color: 0x8ccab2, transparent: true, opacity: 0.48, side: T.DoubleSide, depthWrite: false })),
        g, 0, 0.025, 0
      );
      baseRing.rotation.x = -Math.PI / 2;

      const goldRing = addMesh(
        trackGeo(new T.RingGeometry(RING_R - 0.46, RING_R - 0.38, 96)),
        trackMat(new T.MeshBasicMaterial({ color: 0xdfca88, transparent: true, opacity: 0.38, side: T.DoubleSide, depthWrite: false })),
        g, 0, 0.025, 0
      );
      goldRing.rotation.x = -Math.PI / 2;

      // 四角雕石玉剑墩（让地面环自然落根于岛屿）
      const postStoneGeo = trackGeo(new T.CylinderGeometry(0.16, 0.24, 0.20, 6));
      const postJadeGeo = trackGeo(new T.OctahedronGeometry(0.15, 0));
      postJadeGeo.scale(0.85, 1.55, 0.85);
      const postStoneMat = trackMat(new T.MeshStandardMaterial({ color: 0xc8ceb7, roughness: 0.80 }));
      const postJadeMat = trackMat(new T.MeshStandardMaterial({ color: 0x8bc9b0, emissive: 0x4b9478, emissiveIntensity: 0.24, roughness: 0.42 }));
      const posts = [];
      const postR = RING_R + 0.48;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const x = Math.cos(a) * postR, z = Math.sin(a) * postR;
        addMesh(postStoneGeo, postStoneMat, g, x, 0.10, z);
        const cr = addMesh(postJadeGeo, postJadeMat, g, x, 0.46, z);
        posts.push({ cr, phase: i * 1.57 });
      }

      // 温润青瓷玉飞剑材质（去霓虹感，配古铜金护手与松竹剑柄）
      const bladeMat = trackMat(new T.MeshStandardMaterial({
        color: 0x7bc6ab, emissive: 0x449679, emissiveIntensity: 0.28, metalness: 0.28, roughness: 0.26
      }));
      const goldMat = trackMat(new T.MeshStandardMaterial({
        color: 0xe2c476, emissive: 0xa48234, emissiveIntensity: 0.24, metalness: 0.48, roughness: 0.30
      }));
      const gripMat = trackMat(new T.MeshStandardMaterial({ color: 0x3b6150, roughness: 0.65 }));

      const swords = [];
      for (let i = 0; i < count; i++) {
        const sw = makePorcelainSword({ length: 2.75, bladeMat, spineMat: goldMat, goldMat, gripMat, withTassel: true });
        g.add(sw);
        swords.push({ sw, baseAngle: (i * TAU) / count, phase: i * 1.25, curAngle: (i * TAU) / count, curY: 3.15 });
      }

      updaters.push(t => {
        for (const p of posts) {
          p.cr.position.y = 0.48 + Math.sin(t * 1.4 + p.phase) * 0.07;
          p.cr.rotation.y = t * 0.6 + p.phase;
        }
        for (const s of swords) {
          const a = s.baseAngle + t * 0.46;
          const y = 3.15 + Math.sin(t * 1.9 + s.phase) * 0.26;
          s.curAngle = a; s.curY = y;
          s.sw.position.set(Math.cos(a) * orbitR, y, Math.sin(a) * orbitR);
          s.sw.rotation.set(0.11 + Math.sin(t * 1.9 + s.phase) * 0.05, -a, 0.09);
        }
      });

      const cornerChars = ['青', '元', '剑', '阵'];
      overlayPainter = t => {
        const u = screenScale();
        // 1. 清晰抗锯齿青玉剑环与悬空游剑轨迹丝线
        strokeProjectedCircle(RING_R + 0.06, 0.05, 96, 'rgba(130,196,170,0.55)', 1.35);
        strokeProjectedCircle(RING_R - 0.30, 0.05, 96, 'rgba(224,200,132,0.44)', 1.0, [12, 8]);
        strokeProjectedCircle(orbitR, 3.15, 96, 'rgba(162,216,194,0.24)', 0.9);

        // 2. 四角温润玉印「青·元·剑·阵」（对称置于外阵缘，绝不遮挡任何灵田标签）
        const badgeR = Math.max(9, u * 0.36);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          const q = projectLocal(Math.cos(a) * postR, 0.14, Math.sin(a) * postR);
          if (!q.ok) continue;
          ctx.save();
          ctx.fillStyle = 'rgba(247,250,242,0.88)';
          ctx.strokeStyle = '#5c9c84';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(q.x, q.y, badgeR, 0, TAU);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#3c7a64';
          ctx.font = `600 ${Math.round(badgeR * 1.12)}px "Songti SC","STKaiti",serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cornerChars[i], q.x, q.y + 0.5);
          ctx.restore();
        }

        // 3. 每柄飞剑的丝滑水墨青金剑气弧尾（纯 Retina 抗锯齿矢量渐变，零锯齿！）
        const arcSpan = 0.86;
        for (const s of swords) {
          const pts = [];
          for (let k = 0; k <= 20; k++) {
            const f = k / 20; // 0 = 尾端, 1 = 剑身
            const a = s.curAngle - arcSpan * (1 - f);
            const y = 3.15 + Math.sin(t * 1.9 + s.phase - (1 - f) * 0.7) * 0.26;
            pts.push([Math.cos(a) * orbitR, y, Math.sin(a) * orbitR]);
          }
          // 外层青瓷水墨柔晕 + 内层米白剑丝亮脊
          strokeProjectedArc(pts, '132,206,178', 0.54, Math.max(2.0, u * 0.10), Math.max(7.5, u * 0.34), true);
          strokeProjectedArc(pts.slice(6), '244,252,245', 0.72, Math.max(1.0, u * 0.045), 0, true);

          // 剑尖微芒 + 伴飞双粒玉金星屑
          const tip = projectLocal(Math.cos(s.curAngle + 0.14) * orbitR, s.curY, Math.sin(s.curAngle + 0.14) * orbitR);
          drawSoftGlow(tip, u * 0.45, 'rgba(246,253,246,0.68)', 'rgba(138,208,180,0.26)', 'rgba(138,208,180,0)');

          for (let d = 1; d <= 2; d++) {
            const da = s.curAngle - d * 0.26;
            const dy = s.curY + (d === 1 ? 0.18 : -0.16) * Math.sin(t * 3.2 + s.phase + d);
            const dq = projectLocal(Math.cos(da) * orbitR, dy, Math.sin(da) * orbitR);
            drawSoftGlow(dq, u * (0.24 - d * 0.04), 'rgba(248,244,222,0.78)', 'rgba(218,194,120,0.30)', 'rgba(218,194,120,0)');
          }
        }
      };

      return g;
    }

    // =========================================================================
    // 四阶 · 大庚剑阵：「庚金轻幕 · 莲冠悬剑」
    // 无纹理纯滑香槟金轻纱穹顶 + 天心八瓣金莲冠与悬天主剑 + 12 金丝飞剑 + Retina 描金丝线穹幕与弧尾
    // =========================================================================
    function buildDageng() {
      const g = new T.Group();
      const domeR = RING_R + 0.24;

      // 1. 纯净光滑香槟金轻纱穹顶（彻底移除会像素化的 2D 网格贴图，丝绸般温润通透）
      const domeGeo = trackGeo(new T.SphereGeometry(domeR, software ? 24 : 56, software ? 12 : 28, 0, TAU, 0, Math.PI * 0.5));
      const domeMat = trackMat(new T.MeshBasicMaterial({
        color: 0xf2dc98, transparent: true, opacity: 0.068, side: T.DoubleSide, depthWrite: false
      }));
      const dome = addMesh(domeGeo, domeMat, g, 0, 0.03, 0);
      dome.renderOrder = 4;

      // 2. 温润古铜金与素石基座环
      const baseRing = addMesh(
        trackGeo(new T.RingGeometry(domeR - 0.18, domeR + 0.02, 96)),
        trackMat(new T.MeshBasicMaterial({ color: 0xe2c778, transparent: true, opacity: 0.54, side: T.DoubleSide, depthWrite: false })),
        g, 0, 0.025, 0
      );
      baseRing.rotation.x = -Math.PI / 2;

      const stoneMat = trackMat(new T.MeshStandardMaterial({ color: 0xd0d1b8, roughness: 0.80 }));
      const goldMat = trackMat(new T.MeshStandardMaterial({
        color: 0xe4c776, emissive: 0xb08b32, emissiveIntensity: 0.28, metalness: 0.50, roughness: 0.28
      }));
      const bladeMat = trackMat(new T.MeshStandardMaterial({
        color: 0xf2da94, emissive: 0xc29936, emissiveIntensity: 0.30, metalness: 0.52, roughness: 0.22
      }));
      const gripMat = trackMat(new T.MeshStandardMaterial({ color: 0x7c5a26, roughness: 0.52 }));

      // 3. 八方镇阵素石金剑碑
      const steles = [];
      const steleBaseGeo = trackGeo(new T.CylinderGeometry(0.20, 0.28, 0.16, 6));
      const steleBodyGeo = trackGeo(new T.CylinderGeometry(0.045, 0.105, 1.12, 6));
      steleBodyGeo.scale(1.22, 1, 0.42);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const tg = new T.Group();
        tg.position.set(Math.cos(a) * (domeR - 0.08), 0, Math.sin(a) * (domeR - 0.08));
        tg.rotation.y = -a;
        g.add(tg);
        addMesh(steleBaseGeo, stoneMat, tg, 0, 0.08, 0);
        const st = addMesh(steleBodyGeo, bladeMat, tg, 0, 0.72, 0);
        steles.push({ st, phase: i * 0.78 });
      }

      // 4. 穹顶天心：八瓣古金莲华冠 ＋ 倒悬镇阵主剑
      const crown = new T.Group();
      crown.position.set(0, domeR + 0.08, 0);
      g.add(crown);
      const cOuter = addMesh(trackGeo(new T.TorusGeometry(1.42, 0.036, 8, 48)), goldMat, crown, 0, 0, 0);
      cOuter.rotation.x = Math.PI / 2;
      const cInner = addMesh(trackGeo(new T.TorusGeometry(0.86, 0.026, 8, 40)), bladeMat, crown, 0, 0.06, 0);
      cInner.rotation.x = Math.PI / 2;

      const petalGeo = trackGeo(new T.ConeGeometry(0.18, 0.64, 6));
      petalGeo.scale(1.08, 1, 0.30);
      for (let i = 0; i < 8; i++) {
        const pa = (i * Math.PI) / 4;
        const pt = addMesh(petalGeo, goldMat, crown, Math.cos(pa) * 1.06, 0.04, Math.sin(pa) * 1.06);
        pt.rotation.y = -pa; pt.rotation.z = -1.20;
      }
      const masterSword = makePorcelainSword({ length: 2.85, bladeMat, spineMat: goldMat, goldMat, gripMat, vertical: true });
      masterSword.rotation.x = Math.PI; // 剑尖朝下悬镇阵眼
      masterSword.position.y = 1.25;
      crown.add(masterSword);

      // 5. 十二柄双层逆旋香槟金丝飞剑
      const swords = [];
      const tierSpecs = software ? [{ n: 6, y: 2.75, r: domeR * 0.94, dir: 1, high: false }] : [
        { n: 8, y: 2.65, r: domeR * 0.96, dir: 1, high: false },
        { n: 4, y: 6.15, r: domeR * 0.77, dir: -1, high: true }
      ];
      for (const tier of tierSpecs) {
        for (let i = 0; i < tier.n; i++) {
          const sw = makePorcelainSword({ length: tier.high ? 2.05 : 1.95, bladeMat, spineMat: goldMat, goldMat, gripMat });
          g.add(sw);
          const ba = (i * TAU) / tier.n;
          swords.push({ sw, baseAngle: ba, curAngle: ba, r: tier.r, baseY: tier.y, curY: tier.y, dir: tier.dir, phase: i * 0.9 });
        }
      }

      updaters.push(t => {
        domeMat.opacity = 0.065 + Math.sin(t * 1.2) * 0.014;
        cOuter.rotation.z = t * 0.28;
        cInner.rotation.z = -t * 0.52;
        masterSword.position.y = 1.25 + Math.sin(t * 1.6) * 0.14;
        masterSword.rotation.y = t * 0.75;
        for (const st of steles) {
          st.st.position.y = 0.72 + Math.sin(t * 1.5 + st.phase) * 0.06;
        }
        for (const s of swords) {
          const a = s.baseAngle + t * 0.42 * s.dir;
          const y = s.baseY + Math.sin(t * 1.7 + s.phase) * 0.16;
          s.curAngle = a; s.curY = y;
          s.sw.position.set(Math.cos(a) * s.r, y, Math.sin(a) * s.r);
          s.sw.rotation.set(0.07, s.dir > 0 ? -a : -a + Math.PI, 0.10 * s.dir);
        }
      });

      // Retina 矢量描金剑丝穹幕（极致纤细丝滑，零像素化网格！）
      overlayPainter = t => {
        const u = screenScale();
        // 1. 阵基双层描金光环
        strokeProjectedCircle(domeR + 0.08, 0.05, 96, 'rgba(232,198,110,0.68)', 1.55);
        strokeProjectedCircle(domeR - 0.34, 0.05, 96, 'rgba(242,218,148,0.42)', 1.0, [10, 8]);

        // 2. 8 道极细描金经线剑丝拱弧（随时间缓慢流转）
        const meridians = mobile ? 6 : 8;
        for (let i = 0; i < meridians; i++) {
          const az = (i * Math.PI) / meridians + t * 0.04;
          const pts = [];
          for (let k = 0; k <= 28; k++) {
            const elev = (k / 28) * Math.PI;
            const c = Math.cos(elev), s = Math.sin(elev);
            pts.push([Math.cos(az) * c * domeR, s * domeR + 0.04, Math.sin(az) * c * domeR]);
          }
          strokeProjectedArc(pts, '236,204,120', 0.28, 0.95, 2.8, false);
        }

        // 3. 3 道纤细描金纬线丝环（自然托起半球轻纱层次）
        for (const [idx, frac] of [[0, 0.28], [1, 0.56], [2, 0.80]]) {
          const y = Math.sin(frac * Math.PI * 0.5) * domeR + 0.04;
          const r = Math.cos(frac * Math.PI * 0.5) * domeR;
          strokeProjectedCircle(r, y, 80, `rgba(238,208,128,${(0.32 - idx * 0.04).toFixed(2)})`, 0.95);
        }

        // 4. 天心金莲冠柔光
        const apexQ = projectLocal(0, domeR + 0.55, 0);
        drawSoftGlow(apexQ, u * 1.45, 'rgba(255,244,202,0.48)', 'rgba(234,198,108,0.18)', 'rgba(234,198,108,0)');

        // 5. 十二柄金丝飞剑的丝滑描金弧形尾迹
        for (const s of swords) {
          const span = s.dir > 0 ? 0.54 : 0.72;
          const pts = [];
          for (let k = 0; k <= 16; k++) {
            const f = k / 16; // 0 = 尾端, 1 = 剑身
            const a = s.curAngle - s.dir * span * (1 - f);
            const y = s.baseY + Math.sin(t * 1.7 + s.phase - (1 - f) * 0.5) * 0.16;
            pts.push([Math.cos(a) * s.r, y, Math.sin(a) * s.r]);
          }
          strokeProjectedArc(pts, '238,202,112', 0.50, Math.max(1.5, u * 0.075), Math.max(5.5, u * 0.24), true);
          strokeProjectedArc(pts.slice(5), '255,248,220', 0.68, Math.max(0.85, u * 0.036), 0, true);
        }

        // 6. 沿穹顶缓升的温润金箔微尘
        for (let i = 0; i < 16; i++) {
          const frac = ((t * 0.15 + i * 0.31) % 1);
          const elev = frac * Math.PI * 0.45;
          const r = Math.cos(elev) * (domeR + 0.05);
          const y = Math.sin(elev) * domeR + 0.12;
          const a = (i * TAU) / 16 + t * 0.16;
          const q = projectLocal(Math.cos(a) * r, y, Math.sin(a) * r);
          const alpha = Math.sin(frac * Math.PI) * 0.72;
          drawSoftGlow(q, u * 0.24, `rgba(255,246,208,${alpha.toFixed(3)})`, `rgba(232,196,104,${(alpha * 0.42).toFixed(3)})`, 'rgba(232,196,104,0)');
        }
      };

      return g;
    }

    function set(formation) {
      const id = formation && typeof formation.id === 'string' ? formation.id : '';
      const charges = formation && Number.isInteger(formation.charges) ? formation.charges : null;
      const nextKey = id ? `${id}:${charges ?? ''}` : '';
      if (nextKey === activeKey) return false;
      activeKey = nextKey;
      activeMeta = id ? { id, charges } : null;
      clearCurrent();
      if (id === 'mizong') currentGroup = buildMizong();
      else if (id === 'wuxing') currentGroup = buildWuxing();
      else if (id === 'qingyuan') currentGroup = buildQingyuan(charges);
      else if (id === 'dageng') currentGroup = buildDageng();
      if (currentGroup) {
        root.add(currentGroup);
        for (const fn of updaters) fn(animTime);
      }
      return true;
    }

    function update(t) {
      if (!currentGroup) return false;
      if (reducedMotion) return false;
      animTime = t;
      for (const fn of updaters) fn(t);
      return true;
    }

    function render() {
      if (disposed || !ctx || !canvas) return false;
      if (!currentGroup || !overlayPainter) {
        clearOverlay();
        return false;
      }
      resize();
      ctx.save();
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      root.updateWorldMatrix(true, false);
      camera.updateMatrixWorld();
      overlayPainter(animTime);
      ctx.restore();
      painted = true;
      return true;
    }

    function getState() {
      let meshCount = 0;
      if (currentGroup) currentGroup.traverse(o => { if (o.isMesh) meshCount++; });
      return {
        id: activeMeta ? activeMeta.id : null,
        charges: activeMeta ? activeMeta.charges : null,
        visible: !!currentGroup,
        meshCount,
        vectorOverlay: !!(ctx && painted)
      };
    }

    function dispose() {
      disposed = true;
      clearCurrent();
      parent.remove(root);
      if (canvas) { canvas.remove(); canvas = null; ctx = null; }
      activeKey = '';
      activeMeta = null;
    }

    return { set, update, render, resize, getState, dispose };
  }

  global.createSpiritFormationEffects = createSpiritFormationEffects;
})(typeof window !== 'undefined' ? window : globalThis);
