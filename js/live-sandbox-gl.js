/* 三维场景安全隔离舱 + 全浏览器 WebGL2/WebGL1 硬件兼容桥 + 纯 JS Gzip 解压兜底（2026-12-25，阶段 436）
 *
 * 解决痛点：
 * 1. 修复不透明空源（sandbox="allow-scripts" 缺 allow-same-origin + blob: URL）在 Safari / iOS WebKit / 微信内置浏览器（iOS WKWebView、Android X5/XWeb、PC 微信）/ QQ 浏览器 / Firefox / 隐私防指纹模式中拦截 WebGL2（getContext('webgl2') 返回 null 误报“不支持 WebGL 2”）或拒绝加载 blob 子帧的跨浏览器缺陷；
 * 2. 以「srcdoc 真源渲染 + 首字节同步能力封锁舱（lockWindow）+ 子帧禁网 CSP」替代不透明空源：既赋予浏览器完整真实 HTTPS 源以 100% 放行硬件加速 WebGL2，又在任何场景代码执行前永久冻结并隔离 localStorage、sessionStorage、indexedDB、caches、cookie、BroadcastChannel、SharedWorker、opener、top/parent DOM 及动态新建 iframe 的 contentWindow，物理阻断触碰主站教师口令、云开发会话与学生数据；
 * 3. WebGL2 上下文属性四级回退（自动剥离双显卡笔记本／省电模式易失败的 powerPreference:"high-performance" 与移动端受限的默认帧缓冲 MSAA）；
 * 4. 真 WebGL1 设备硬件兼容桥（upgradeWebGL1ToWebGL2）：在真正不支持 WebGL2（仅支持 WebGL1）的老浏览器／旧显卡／受限 WebView 上，自动桥接 OES_vertex_array_object、ANGLE_instanced_arrays、texStorage2D、NPOT 纹理保护与 GLSL 300 es → GLSL 100 着色器转译（含星夜圣诞树粒子 gl_VertexID 与 uFrost 采样精确转译），让老设备同样流畅渲染 3D 校园、魁地奇与圣诞树；
 * 5. 纯 JS RFC 1951/1952 Gzip 解压回退：兼容不支持 DecompressionStream 的 iOS/Safari < 16.4 与旧版微信／安卓 WebView。
 */
(function () {
  'use strict';

  // ==================== 1. 纯 JS RFC 1951/1952 Gzip 解压兜底 ====================
  const FIXED_LIT = (() => {
    const l = new Uint8Array(288);
    for (let i = 0; i <= 143; i++) l[i] = 8;
    for (let i = 144; i <= 255; i++) l[i] = 9;
    for (let i = 256; i <= 279; i++) l[i] = 7;
    for (let i = 280; i <= 287; i++) l[i] = 8;
    return l;
  })();
  const FIXED_DIST = new Uint8Array(32).fill(5);
  const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];

  function buildHuff(lengths) {
    let maxBits = 0;
    for (let i = 0; i < lengths.length; i++) if (lengths[i] > maxBits) maxBits = lengths[i];
    if (maxBits === 0) return { table: new Int32Array(2), maxBits: 1 };
    const count = new Int32Array(maxBits + 1);
    for (let i = 0; i < lengths.length; i++) if (lengths[i]) count[lengths[i]]++;
    const nextCode = new Int32Array(maxBits + 1);
    let code = 0;
    for (let b = 1; b <= maxBits; b++) {
      code = (code + count[b - 1]) << 1;
      nextCode[b] = code;
    }
    const size = 1 << maxBits;
    const table = new Int32Array(size).fill(-1);
    for (let sym = 0; sym < lengths.length; sym++) {
      const len = lengths[sym];
      if (!len) continue;
      let c = nextCode[len]++;
      let rev = 0;
      for (let b = 0; b < len; b++) { rev = (rev << 1) | (c & 1); c >>= 1; }
      const step = 1 << len;
      const entry = (sym << 5) | len;
      for (let idx = rev; idx < size; idx += step) table[idx] = entry;
    }
    return { table, maxBits, mask: size - 1 };
  }

  const FIXED_LIT_TREE = buildHuff(FIXED_LIT);
  const FIXED_DIST_TREE = buildHuff(FIXED_DIST);

  function inflateGzipJs(src) {
    if (src.length < 18 || src[0] !== 0x1f || src[1] !== 0x8b || src[2] !== 8) {
      throw new Error('Gzip 数据头校验失败');
    }
    const flg = src[3];
    let pos = 10;
    if (flg & 4) { const xlen = src[pos] | (src[pos + 1] << 8); pos += 2 + xlen; }
    if (flg & 8) { while (pos < src.length && src[pos++] !== 0); }
    if (flg & 16) { while (pos < src.length && src[pos++] !== 0); }
    if (flg & 2) pos += 2;

    const isize = (src[src.length - 4] | (src[src.length - 3] << 8) | (src[src.length - 2] << 16) | (src[src.length - 1] << 24)) >>> 0;
    let out = new Uint8Array(Math.max(isize && isize < 268435456 ? isize : src.length * 3, 65536));
    let outLen = 0;
    const ensure = (need) => {
      if (outLen + need <= out.length) return;
      let next = out.length * 2;
      while (next < outLen + need) next *= 2;
      const grown = new Uint8Array(next);
      grown.set(out.subarray(0, outLen));
      out = grown;
    };

    let bitBuf = 0, bitCnt = 0;
    const fill = (n) => {
      while (bitCnt < n) {
        bitBuf |= (pos < src.length ? src[pos++] : 0) << bitCnt;
        bitCnt += 8;
      }
    };
    const readBits = (n) => {
      if (!n) return 0;
      fill(n);
      const v = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCnt -= n;
      return v;
    };
    const decodeSym = (tree) => {
      fill(tree.maxBits);
      const entry = tree.table[bitBuf & tree.mask];
      if (entry < 0) throw new Error('Deflate 霍夫曼表解码异常');
      const len = entry & 31;
      bitBuf >>>= len;
      bitCnt -= len;
      return entry >>> 5;
    };

    let bfinal = 0;
    while (!bfinal) {
      bfinal = readBits(1);
      const btype = readBits(2);
      if (btype === 0) {
        bitBuf = 0; bitCnt = 0;
        const len = src[pos] | (src[pos + 1] << 8);
        pos += 4;
        ensure(len);
        out.set(src.subarray(pos, pos + len), outLen);
        pos += len;
        outLen += len;
      } else if (btype === 1 || btype === 2) {
        let litTree = FIXED_LIT_TREE, distTree = FIXED_DIST_TREE;
        if (btype === 2) {
          const hlit = readBits(5) + 257;
          const hdist = readBits(5) + 1;
          const hclen = readBits(4) + 4;
          const clLens = new Uint8Array(19);
          for (let i = 0; i < hclen; i++) clLens[CL_ORDER[i]] = readBits(3);
          const clTree = buildHuff(clLens);
          const allLens = new Uint8Array(hlit + hdist);
          let idx = 0;
          while (idx < allLens.length) {
            const sym = decodeSym(clTree);
            if (sym < 16) {
              allLens[idx++] = sym;
            } else if (sym === 16) {
              const rep = readBits(2) + 3, prev = idx ? allLens[idx - 1] : 0;
              for (let r = 0; r < rep; r++) allLens[idx++] = prev;
            } else if (sym === 17) {
              idx += readBits(3) + 3;
            } else {
              idx += readBits(7) + 11;
            }
          }
          litTree = buildHuff(allLens.subarray(0, hlit));
          distTree = buildHuff(allLens.subarray(hlit));
        }
        for (;;) {
          const sym = decodeSym(litTree);
          if (sym === 256) break;
          if (sym < 256) {
            if (outLen >= out.length) ensure(4096);
            out[outLen++] = sym;
          } else {
            const li = sym - 257;
            const length = LEN_BASE[li] + readBits(LEN_EXTRA[li]);
            const di = decodeSym(distTree);
            const dist = DIST_BASE[di] + readBits(DIST_EXTRA[di]);
            ensure(length);
            let srcIdx = outLen - dist;
            if (dist === 1) {
              out.fill(out[srcIdx], outLen, outLen + length);
              outLen += length;
            } else {
              for (let k = 0; k < length; k++) out[outLen++] = out[srcIdx++];
            }
          }
        }
      } else {
        throw new Error('不支持的 Deflate 块类型');
      }
    }
    return out.subarray(0, outLen);
  }

  function concatUint8(parts) {
    if (parts instanceof Uint8Array) return parts;
    if (parts.length === 1 && parts[0] instanceof Uint8Array) return parts[0];
    const total = parts.reduce((s, p) => s + p.byteLength, 0);
    const merged = new Uint8Array(total);
    let off = 0;
    for (const p of parts) {
      const u = p instanceof Uint8Array ? p : new Uint8Array(p);
      merged.set(u, off);
      off += u.byteLength;
    }
    return merged;
  }

  async function gunzipBytes(parts) {
    const arr = Array.isArray(parts) ? parts : [parts];
    if (typeof DecompressionStream === 'function') {
      try {
        const stream = new Blob(arr).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      } catch (_) {}
    }
    return inflateGzipJs(concatUint8(arr));
  }

  async function gunzipText(parts) {
    const raw = await gunzipBytes(parts);
    return new TextDecoder('utf-8').decode(raw);
  }

  // ==================== 2. 注入子帧首字节的真源隔离舱 + WebGL2/WebGL1 兼容桥 ====================
  function childVaultAndWebGLRuntime(BOOT_OPTS) {
    const OPTS = BOOT_OPTS || {};
    const _realTop = window.top;
    const _realParent = window.parent;

    const isAllowedMsg = (d) => Boolean(
      d && typeof d === 'object' && (
        typeof d.__st === 'string' ||
        typeof d.__cp === 'string' ||
        d.type === 'sj-flight-exit'
      )
    );

    const postToTop = (msg, transfer) => {
      if (!isAllowedMsg(msg)) return;
      try {
        if (transfer && transfer.length) _realTop.postMessage(msg, '*', transfer);
        else _realTop.postMessage(msg, '*');
      } catch (_) {}
    };

    const postToParent = (msg, transfer) => {
      if (!isAllowedMsg(msg)) return;
      try {
        if (transfer && transfer.length) _realParent.postMessage(msg, '*', transfer);
        else _realParent.postMessage(msg, '*');
      } catch (_) {}
    };

    Object.defineProperty(window, '__clPostToTop', {
      value: postToTop,
      configurable: false,
      writable: false,
      enumerable: false
    });

    function makeMemoryStorage() {
      const m = new Map();
      return Object.freeze({
        get length() { return m.size; },
        key(i) { return Array.from(m.keys())[i] ?? null; },
        getItem(k) { return m.has(String(k)) ? m.get(String(k)) : null; },
        setItem(k, v) { m.set(String(k), String(v)); },
        removeItem(k) { m.delete(String(k)); },
        clear() { m.clear(); }
      });
    }

    function lockWindowRealm(w) {
      if (!w || typeof w !== 'object') return w;
      try {
        if (w.__clVaultLocked) return w;
        Object.defineProperty(w, '__clVaultLocked', { value: true, configurable: false, writable: false, enumerable: false });
      } catch (_) {}

      const ls = makeMemoryStorage();
      const ss = makeMemoryStorage();
      const def = (obj, prop, desc) => {
        try { Object.defineProperty(obj, prop, Object.assign({ configurable: false }, desc)); } catch (_) {}
      };

      def(w, 'localStorage', { get: () => ls });
      def(w, 'sessionStorage', { get: () => ss });
      def(w, 'indexedDB', { get: () => null });
      def(w, 'caches', { get: () => null });
      def(w, 'BroadcastChannel', { value: undefined, writable: false });
      def(w, 'SharedWorker', { value: undefined, writable: false });
      def(w, 'opener', { get: () => null, set: () => {} });
      def(w, 'open', { value: () => null, writable: false });

      if (w.Document && w.Document.prototype) {
        def(w.Document.prototype, 'cookie', { get: () => '', set: () => true });
      } else if (w.document) {
        def(w.document, 'cookie', { get: () => '', set: () => true });
      }
      if (w.navigator) {
        def(w.navigator, 'serviceWorker', { get: () => undefined });
      }

      const parentBridge = Object.freeze(Object.assign(Object.create(null), {
        postMessage(msg, _origin, transfer) { postToParent(msg, transfer); },
        focus() {}
      }));
      const topBridge = Object.freeze(Object.assign(Object.create(null), {
        postMessage(msg, _origin, transfer) { postToTop(msg, transfer); },
        focus() {}
      }));

      def(w, 'parent', { get: () => (w === window && _realParent !== window ? parentBridge : topBridge) });
      def(w, 'top', { get: () => topBridge });
      if (OPTS.fakeFrameBase) {
        const fakeFrame = Object.freeze({ dataset: Object.freeze({ gameBase: OPTS.fakeFrameBase }) });
        def(w, 'frameElement', { get: () => fakeFrame });
      } else {
        def(w, 'frameElement', { get: () => null });
      }

      // 防止通过动态新建空白 <iframe> 获取未锁定的同源 contentWindow.localStorage
      const IFrameProto = w.HTMLIFrameElement && w.HTMLIFrameElement.prototype;
      if (IFrameProto) {
        const cwDesc = Object.getOwnPropertyDescriptor(IFrameProto, 'contentWindow');
        if (cwDesc && typeof cwDesc.get === 'function') {
          def(IFrameProto, 'contentWindow', {
            get() {
              const cw = cwDesc.get.call(this);
              try { if (cw) lockWindowRealm(cw); } catch (_) {}
              return cw;
            }
          });
        }
        const cdDesc = Object.getOwnPropertyDescriptor(IFrameProto, 'contentDocument');
        if (cdDesc && typeof cdDesc.get === 'function') {
          def(IFrameProto, 'contentDocument', {
            get() {
              try {
                const cw = cwDesc && cwDesc.get ? cwDesc.get.call(this) : null;
                if (cw) lockWindowRealm(cw);
              } catch (_) {}
              return null;
            }
          });
        }
      }
      return w;
    }

    lockWindowRealm(window);

    // -------------------- WebGL2 属性四级回退 + WebGL1 → WebGL2 硬件兼容桥 --------------------
    function isPow2(v) { return (v & (v - 1)) === 0 && v > 0; }

    function transpileGLSL300To100(src, isVert, hasDeriv, hasTexLod) {
      if (typeof src !== 'string' || !/#version\s+300\s+es/.test(src)) return { code: src, usesVertexId: false };

      let s = src.replace(/^\s*#version\s+300\s+es\s*\r?\n?/, '');

      // 1) 剥离 Three.js r180 自动注入的 GLSL100→300 头部宏定义与 GLSL3 采样器精度声明（还原原生 GLSL100 语义）
      s = s.replace(/^\s*precision\s+(?:highp|mediump|lowp)\s+[iu]?sampler\w+\s*;\s*$/gm, '');
      if (isVert) {
        s = s
          .replace(/^#define\s+attribute\s+in\s*$/gm, '')
          .replace(/^#define\s+varying\s+out\s*$/gm, '')
          .replace(/^#define\s+texture2D\s+texture\s*$/gm, '');
      } else {
        s = s
          .replace(/^#define\s+varying\s+in\s*$/gm, '')
          .replace(/^layout\s*\(\s*location\s*=\s*0\s*\)\s*out\s+\w+\s+vec4\s+pc_fragColor\s*;\s*$/gm, '')
          .replace(/^#define\s+gl_FragColor\s+pc_fragColor\s*$/gm, '')
          .replace(/^#define\s+gl_FragDepthEXT\s+gl_FragDepth\s*$/gm, '')
          .replace(/^#define\s+texture2D\s+texture\s*$/gm, '')
          .replace(/^#define\s+textureCube\s+texture\s*$/gm, '')
          .replace(/^#define\s+texture2DProj\s+textureProj\s*$/gm, '')
          .replace(/^#define\s+texture2DLodEXT\s+textureLod\s*$/gm, '')
          .replace(/^#define\s+texture2DProjLodEXT\s+textureProjLod\s*$/gm, '')
          .replace(/^#define\s+textureCubeLodEXT\s+textureLod\s*$/gm, '')
          .replace(/^#define\s+texture2DGradEXT\s+textureGrad\s*$/gm, '')
          .replace(/^#define\s+texture2DProjGradEXT\s+textureProjGrad\s*$/gm, '')
          .replace(/^#define\s+textureCubeGradEXT\s+textureGrad\s*$/gm, '');
      }

      // 2) Three.js r180 骨骼动画 getBoneMatrix / 变形目标 getMorph + 星夜圣诞树专属 GLSL3 粒子语法转译为 GLSL100
      let usesVertexId = false;
      let usesBoneTex = false;
      if (isVert && s.includes('morphTargetsTexture')) {
        s = s
          .replace(/uniform\s+sampler2DArray\s+morphTargetsTexture\s*;/g, 'uniform sampler2D morphTargetsTexture;')
          .replace(/vec4\s+getMorph\s*\([^)]*\)\s*\{[\s\S]*?return\s+texelFetch\s*\(\s*morphTargetsTexture[\s\S]*?\}/g,
            'vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) { return vec4(0.0); }')
          .replace(/transformed\s*\*=\s*morphTargetBaseInfluence\s*;/g, '')
          .replace(/getMorph\s*\(\s*gl_VertexID\s*,/g, 'getMorph( 0,');
      }
      if (isVert && s.includes('getBoneMatrix') && s.includes('boneTexture')) {
        usesBoneTex = true;
        s = s.replace(
          /mat4\s+getBoneMatrix\s*\(\s*const\s+in\s+float\s+i\s*\)\s*\{[\s\S]*?return\s+mat4\s*\(\s*v1\s*,\s*v2\s*,\s*v3\s*,\s*v4\s*\)\s*;\s*\}/,
          [
            'uniform vec2 _cl_boneTexSize;',
            'mat4 getBoneMatrix( const in float i ) {',
            '  float sz = max(4.0, _cl_boneTexSize.x);',
            '  float j = floor(i + 0.5) * 4.0;',
            '  float x = mod(j, sz);',
            '  float y = floor(j / sz);',
            '  float dx = 1.0 / sz;',
            '  float dy = 1.0 / max(1.0, _cl_boneTexSize.y);',
            '  vec2 uv = vec2((x + 0.5) * dx, (y + 0.5) * dy);',
            '  vec4 v1 = texture2D( boneTexture, uv );',
            '  vec4 v2 = texture2D( boneTexture, vec2(uv.x + dx, uv.y) );',
            '  vec4 v3 = texture2D( boneTexture, vec2(uv.x + 2.0 * dx, uv.y) );',
            '  vec4 v4 = texture2D( boneTexture, vec2(uv.x + 3.0 * dx, uv.y) );',
            '  return mat4( v1, v2, v3, v4 );',
            '}'
          ].join('\n')
        );
      }
      if (isVert) {
        // uFlight (2048×1 轨迹纹理) 线性插值采样
        s = s.replace(
          /int\s+a\s*=\s*int\s*\(\s*f\s*\)\s*;\s*return\s+mix\s*\(\s*texelFetch\s*\(\s*uFlight\s*,\s*ivec2\s*\(\s*a\s*,\s*0\s*\)\s*,\s*0\s*\)\.xyz\s*,\s*texelFetch\s*\(\s*uFlight\s*,\s*ivec2\s*\(\s*min\s*\(\s*a\s*\+\s*1\s*,\s*2047\s*\)\s*,\s*0\s*\)\s*,\s*0\s*\)\.xyz\s*,\s*fract\s*\(\s*f\s*\)\s*\)\s*;/g,
          'float _fa=floor(f); return mix(texture2D(uFlight,vec2((_fa+0.5)/2048.0,0.5)).xyz,texture2D(uFlight,vec2((min(_fa+1.0,2047.0)+0.5)/2048.0,0.5)).xyz,fract(f));'
        );
      }
      if (isVert && (s.includes('gl_VertexID') || s.includes('orbitAngle(uint'))) {
        usesVertexId = s.includes('gl_VertexID');
        // (a) orbitAngle(uint id) 整数哈希 → 高精度浮点无损伪随机角 [0, TAU)
        s = s.replace(
          /float\s+orbitAngle\s*\(\s*uint\s+id\s*\)\s*\{[\s\S]*?return\s+float\([^;]+;\s*\}/,
          'float orbitAngle(float id){ float a=mod(id,4096.0), b=floor(id/4096.0); return fract(sin(a*12.9898+b*78.233+0.1357)*43758.5453123)*6.28318530718; }'
        );
        s = s.replace(/orbitAngle\s*\(\s*uint\s*\(\s*gl_VertexID\s*\)\s*\)/g, 'orbitAngle(a_glVertexId)');
        s = s.replace(/orbitAngle\s*\(\s*uint\s*\(([^)]+)\)\s*\)/g, 'orbitAngle(float($1))');

        // (b) iceStar 中 512×256 uFrost 数据纹理的 gl_VertexID LCG 索引与 texelFetch
        s = s.replace(
          /uint\s+id\s*=\s*uint\s*\(\s*gl_VertexID\s*\)\s*;\s*uint\s+index\s*=\s*\(\s*id\s*\*\s*47947u\s*\+\s*3727u\s*\)\s*%\s*131072u\s*;\s*vec4\s+b\s*=\s*texelFetch\s*\(\s*uFrost\s*,\s*ivec2\s*\(\s*int\s*\(\s*index\s*%\s*512u\s*\)\s*,\s*int\s*\(\s*index\s*\/\s*512u\s*\)\s*\)\s*,\s*0\s*\)\s*;/,
          'float _id0=mod(a_glVertexId,256.0), _id1=mod(floor(a_glVertexId/256.0),512.0); float _idx=mod(mod(_id0*47947.0,131072.0)+mod(_id1*19200.0+3727.0,131072.0),131072.0); vec4 b=texture2D(uFrost,(vec2(mod(_idx,512.0),floor(_idx/512.0))+0.5)/vec2(512.0,256.0));'
        );

        // (c) (gl_VertexID % 2 == 0)
        s = s.replace(/\(\s*gl_VertexID\s*%\s*2\s*==\s*0\s*\)/g, '(mod(a_glVertexId, 2.0) < 0.5)');

        // (d) uSplashes[gl_VertexID % 3]
        s = s.replace(
          /int\s+id\s*=\s*gl_VertexID\s*%\s*3\s*;\s*vec4\s+launch\s*=\s*uSplashes\s*\[\s*id\s*\]\s*;/,
          'int id=int(mod(a_glVertexId,3.0)+0.5); vec4 launch=(id==0?uSplashes[0]:(id==1?uSplashes[1]:uSplashes[2]));'
        );

        // (e) float(gl_VertexID % 8) / 8.
        s = s.replace(/float\s*\(\s*gl_VertexID\s*%\s*8\s*\)/g, 'mod(a_glVertexId, 8.0)');

        // (f) float(gl_VertexID - N)
        s = s.replace(/float\s*\(\s*gl_VertexID\s*-\s*(\d+)\s*\)/g, '(a_glVertexId - $1.0)');

        // 兜底其余 gl_VertexID
        s = s.replace(/\bgl_VertexID\b/g, 'int(a_glVertexId)');
      }

      // 3) 若存在 RawShaderMaterial 直接写的顶层 in/out 与 texture()
      s = s.replace(/^\s*layout\s*\(\s*location\s*=\s*\d+\s*\)\s*/gm, '');
      if (isVert) {
        s = s.replace(/^\s*in\s+((?:highp|mediump|lowp)\s+)?(float|vec[234]|mat[234]|int)\s+/gm, 'attribute $1$2 ');
        s = s.replace(/^\s*(?:flat\s+)?out\s+((?:highp|mediump|lowp)\s+)?(float|vec[234]|mat[234]|int)\s+/gm, 'varying $1$2 ');
      } else {
        s = s.replace(/^\s*(?:flat\s+)?in\s+((?:highp|mediump|lowp)\s+)?(float|vec[234]|mat[234]|int)\s+/gm, 'varying $1$2 ');
        s = s.replace(/^\s*out\s+(?:highp|mediump|lowp)?\s*vec4\s+(\w+)\s*;/gm, (_, name) => `#define ${name} gl_FragColor`);
      }
      s = s.replace(/\btexture\s*\(/g, 'texture2D(');
      s = s.replace(/float\s*\(\s*textureSize\s*\(\s*fireworks\s*,\s*0\s*\)\.y\s*\)/g, '900.0');
      s = s.replace(/\btextureSize\s*\(\s*\w+\s*,\s*0\s*\)/g, 'ivec2(1024, 1024)');
      if (!isVert) {
        s = s.replace(/\btextureLod\s*\(/g, hasTexLod ? 'texture2DLodEXT(' : 'texture2D(');
      } else {
        s = s.replace(/\btextureLod\s*\(/g, 'texture2DLod(');
      }

      // 4) 注入扩展头、GLSL3 内建函数补丁（如 PCF Soft Shadow 使用的 modf）与 a_glVertexId 顶点属性声明
      if (/\bmodf\s*\(/.test(s)) {
        const modfPoly = [
          'float _cl_tr(float x){return x<0.0?ceil(x):floor(x);}',
          'vec2 _cl_tr(vec2 x){return vec2(_cl_tr(x.x),_cl_tr(x.y));}',
          'vec3 _cl_tr(vec3 x){return vec3(_cl_tr(x.x),_cl_tr(x.y),_cl_tr(x.z));}',
          'float modf(float x,out float i){i=_cl_tr(x);return x-i;}',
          'vec2 modf(vec2 x,out vec2 i){i=_cl_tr(x);return x-i;}',
          'vec3 modf(vec3 x,out vec3 i){i=_cl_tr(x);return x-i;}'
        ].join('\n') + '\n';
        if (/precision\s+(?:highp|mediump|lowp)\s+int\s*;/.test(s)) {
          s = s.replace(/(precision\s+(?:highp|mediump|lowp)\s+int\s*;)/, '$1\n' + modfPoly);
        } else {
          s = modfPoly + s;
        }
      }
      const exts = [];
      if (!isVert) {
        if (hasDeriv) exts.push('#extension GL_OES_standard_derivatives : enable');
        if (hasTexLod) exts.push('#extension GL_EXT_shader_texture_lod : enable');
      }
      const header = exts.join('\n') + (exts.length ? '\n' : '') + (usesVertexId ? 'attribute float a_glVertexId;\n' : '');
      return { code: header + s, usesVertexId, usesBoneTex };
    }

    function upgradeWebGL1ToWebGL2(gl) {
      if (!gl || gl.__clUpgradedGL2) return gl;
      Object.defineProperty(gl, '__clUpgradedGL2', { value: true, configurable: false });

      // 让 Three.js r163+ 的 `context instanceof WebGLRenderingContext` 检查识别升级后的上下文为 WebGL2
      try {
        if (typeof window.WebGLRenderingContext === 'function' && !window.WebGLRenderingContext.__clPatchedInst) {
          const W1 = window.WebGLRenderingContext;
          Object.defineProperty(W1, '__clPatchedInst', { value: true });
          Object.defineProperty(W1, Symbol.hasInstance, {
            configurable: true,
            value(inst) { return Boolean(inst && !inst.__clUpgradedGL2 && Object.prototype.isPrototypeOf.call(W1.prototype, inst)); }
          });
        }
        if (typeof window.WebGL2RenderingContext !== 'function') {
          window.WebGL2RenderingContext = function WebGL2RenderingContext() {};
        }
        if (!window.WebGL2RenderingContext.__clPatchedInst) {
          const W2 = window.WebGL2RenderingContext;
          Object.defineProperty(W2, '__clPatchedInst', { value: true });
          Object.defineProperty(W2, Symbol.hasInstance, {
            configurable: true,
            value(inst) { return Boolean(inst && (inst.__clUpgradedGL2 || (W2.prototype && Object.prototype.isPrototypeOf.call(W2.prototype, inst)))); }
          });
        }
      } catch (_) {}

      // 预激活关键 WebGL1 硬件扩展
      const extVao = gl.getExtension('OES_vertex_array_object');
      const extInst = gl.getExtension('ANGLE_instanced_arrays');
      const extDeriv = gl.getExtension('OES_standard_derivatives');
      const extTexLod = gl.getExtension('EXT_shader_texture_lod');
      const extFloat = gl.getExtension('OES_texture_float');
      gl.getExtension('OES_texture_float_linear');
      const extHalf = gl.getExtension('OES_texture_half_float');
      gl.getExtension('OES_texture_half_float_linear');
      gl.getExtension('OES_element_index_uint');
      const extDepth = gl.getExtension('WEBGL_depth_texture');
      const extMinmax = gl.getExtension('EXT_blend_minmax');
      const extDrawBuf = gl.getExtension('WEBGL_draw_buffers');
      const extAniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');

      const HALF_FLOAT_OES = (extHalf && extHalf.HALF_FLOAT_OES) || 0x8D61;
      const UNSIGNED_INT_24_8 = (extDepth && extDepth.UNSIGNED_INT_24_8_WEBGL) || 0x84FA;

      // 补齐 WebGL2 常量
      const GL2_CONSTS = {
        READ_FRAMEBUFFER: 0x8CA8,
        DRAW_FRAMEBUFFER: 0x8CA9,
        MAX_SAMPLES: 0x8D57,
        MAX_3D_TEXTURE_SIZE: 0x8073,
        MAX_ARRAY_TEXTURE_LAYERS: 0x88FF,
        MAX_COLOR_ATTACHMENTS: 0x8CDF,
        MAX_DRAW_BUFFERS: 0x8824,
        RGBA8: 0x8058,
        RGB8: 0x8051,
        RGBA4: 0x8056,
        RGB5_A1: 0x8057,
        RGB565: 0x8D62,
        SRGB8: 0x8C41,
        SRGB8_ALPHA8: 0x8C43,
        RGBA16F: 0x881A,
        RGB16F: 0x881B,
        RGBA32F: 0x8814,
        RGB32F: 0x8815,
        R8: 0x8229,
        RG8: 0x822B,
        R16F: 0x822D,
        R32F: 0x822E,
        RG16F: 0x822F,
        RG32F: 0x8230,
        RED: 0x1903,
        RG: 0x8227,
        HALF_FLOAT: 0x140B,
        DEPTH_COMPONENT16: 0x81A5,
        DEPTH_COMPONENT24: 0x81A6,
        DEPTH_COMPONENT32F: 0x8CAC,
        DEPTH24_STENCIL8: 0x88F0,
        DEPTH32F_STENCIL8: 0x8CAD,
        UNSIGNED_INT_24_8: UNSIGNED_INT_24_8,
        FLOAT_32_UNSIGNED_INT_24_8_REV: 0x8DAD,
        TEXTURE_3D: 0x806F,
        TEXTURE_2D_ARRAY: 0x8C1A,
        TEXTURE_WRAP_R: 0x8072,
        COMPARE_REF_TO_TEXTURE: 0x884E,
        TEXTURE_COMPARE_MODE: 0x884C,
        TEXTURE_COMPARE_FUNC: 0x884D,
        UNPACK_ROW_LENGTH: 0x0CF2,
        UNPACK_SKIP_ROWS: 0x0CF3,
        UNPACK_SKIP_PIXELS: 0x0CF4,
        UNPACK_IMAGE_HEIGHT: 0x806E,
        UNPACK_SKIP_IMAGES: 0x806D,
        PACK_ROW_LENGTH: 0x0D02,
        PACK_SKIP_ROWS: 0x0D03,
        PACK_SKIP_PIXELS: 0x0D04,
        MIN: (extMinmax && extMinmax.MIN_EXT) || 0x8007,
        MAX: (extMinmax && extMinmax.MAX_EXT) || 0x8008,
        ALREADY_SIGNALED: 0x911A,
        CONDITION_SATISFIED: 0x911C,
        SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
        INVALID_INDEX: 0xFFFFFFFF
      };
      for (const [k, v] of Object.entries(GL2_CONSTS)) {
        if (gl[k] === undefined) {
          try { gl[k] = v; } catch (_) {}
        }
      }

      // 拦截 getExtension：关闭浮点帧缓冲扩展以自动走 RGBA8 渲染目标路径（避免 WebGL1 半浮点 FBO 不完整黑屏）
      const origGetExt = gl.getExtension.bind(gl);
      gl.getExtension = function (name) {
        if (name === 'EXT_color_buffer_float' || name === 'EXT_color_buffer_half_float') return null;
        if (name === 'EXT_texture_filter_anisotropic') return extAniso;
        return origGetExt(name);
      };

      // 拦截 getParameter
      const origGetParam = gl.getParameter.bind(gl);
      const GL2_ZERO_PARAMS = new Set([
        0x8D57 /* MAX_SAMPLES */,
        0x8073 /* MAX_3D_TEXTURE_SIZE */,
        0x88FF /* MAX_ARRAY_TEXTURE_LAYERS */,
        0x8A2F /* MAX_UNIFORM_BUFFER_BINDINGS */,
        0x8A30 /* MAX_UNIFORM_BLOCK_SIZE */,
        0x84FD /* MAX_TEXTURE_LOD_BIAS */
      ]);
      gl.getParameter = function (pname) {
        if (pname == null) return 0;
        if (pname === gl.VERSION) return 'WebGL 2.0 (Compat WebGL 1.0)';
        if (pname === gl.SHADING_LANGUAGE_VERSION) return 'WebGL GLSL ES 3.00 (Compat 1.00)';
        if (GL2_ZERO_PARAMS.has(pname)) return 0;
        if (pname === 0x8CDF /* MAX_COLOR_ATTACHMENTS */ || pname === 0x8824 /* MAX_DRAW_BUFFERS */) return 1;
        return origGetParam(pname);
      };

      // VAO 桥接
      if (extVao) {
        gl.createVertexArray = () => extVao.createVertexArrayOES();
        gl.bindVertexArray = (v) => extVao.bindVertexArrayOES(v);
        gl.deleteVertexArray = (v) => extVao.deleteVertexArrayOES(v);
        gl.isVertexArray = (v) => extVao.isVertexArrayOES(v);
      } else {
        gl.createVertexArray = () => ({});
        gl.bindVertexArray = () => {};
        gl.deleteVertexArray = () => {};
        gl.isVertexArray = () => false;
      }

      // Instancing 桥接
      const origDrawArrays = gl.drawArrays.bind(gl);
      const origDrawElements = gl.drawElements.bind(gl);
      gl.vertexAttribDivisor = extInst ? (loc, div) => extInst.vertexAttribDivisorANGLE(loc, div) : () => {};

      // 帧缓冲与渲染缓冲格式桥接
      const origBindFB = gl.bindFramebuffer.bind(gl);
      gl.bindFramebuffer = function (target, fb) {
        if (target === 0x8CA8 || target === 0x8CA9) target = gl.FRAMEBUFFER;
        return origBindFB(target, fb);
      };
      const origRBStorage = gl.renderbufferStorage.bind(gl);
      gl.renderbufferStorage = function (target, internalformat, w, h) {
        let fmt = internalformat;
        if (fmt === 0x81A6 || fmt === 0x8CAC) fmt = gl.DEPTH_COMPONENT16;
        else if (fmt === 0x88F0 || fmt === 0x8CAD) fmt = gl.DEPTH_STENCIL;
        else if (fmt === 0x8058 || fmt === 0x8C43) fmt = gl.RGBA4;
        return origRBStorage(target, fmt, w, h);
      };
      gl.renderbufferStorageMultisample = function (target, _samples, internalformat, w, h) {
        return gl.renderbufferStorage(target, internalformat, w, h);
      };
      gl.blitFramebuffer = function () {};
      gl.invalidateFramebuffer = function () {};
      gl.readBuffer = function () {};
      gl.drawBuffers = extDrawBuf ? (bufs) => extDrawBuf.drawBuffersWEBGL(bufs) : function () {};
      gl.clearBufferfv = function (buffer, _idx, vals) {
        if (buffer === gl.COLOR) { gl.clearColor(vals[0] || 0, vals[1] || 0, vals[2] || 0, vals[3] ?? 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      };
      gl.clearBufferiv = function () {};
      gl.clearBufferuiv = function () {};
      gl.clearBufferfi = function (_b, _i, depth, stencil) {
        gl.clearDepth(depth); gl.clearStencil(stencil); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      };

      // UBO / Sync / 3D 纹理安全空桩
      gl.getUniformBlockIndex = () => 0xFFFFFFFF;
      gl.uniformBlockBinding = () => {};
      gl.bindBufferBase = () => {};
      gl.bindBufferRange = () => {};
      gl.fenceSync = () => ({});
      gl.clientWaitSync = () => 0x911A;
      gl.deleteSync = () => {};
      gl.getBufferSubData = () => {};
      gl.vertexAttribIPointer = function (idx, size, type, stride, offset) {
        return gl.vertexAttribPointer(idx, size, type, false, stride, offset);
      };
      gl.texStorage3D = () => {};
      gl.texImage3D = () => {};
      gl.texSubImage3D = () => {};
      gl.compressedTexImage3D = () => {};
      gl.compressedTexSubImage3D = () => {};
      gl.copyTexSubImage3D = () => {};

      // 忽略 WebGL2 专属 pixelStorei 枚举，防止 INVALID_ENUM
      const origPixelStorei = gl.pixelStorei.bind(gl);
      const IGNORE_PSTORE = new Set([0x0CF2, 0x0CF3, 0x0CF4, 0x806E, 0x806D, 0x0D02, 0x0D03, 0x0D04]);
      gl.pixelStorei = function (pname, param) {
        if (IGNORE_PSTORE.has(pname)) return;
        return origPixelStorei(pname, param);
      };

      // 纹理绑定跟踪 + texStorage2D + NPOT 纹理防黑屏保护
      let activeUnit = 0;
      const bound2D = new Map();
      const boundCube = new Map();
      const texMeta = new WeakMap(); // WebGLTexture -> { fmt, typ, w, h, npot }

      const origActiveTex = gl.activeTexture.bind(gl);
      gl.activeTexture = function (texture) {
        activeUnit = texture - gl.TEXTURE0;
        return origActiveTex(texture);
      };
      const origBindTex = gl.bindTexture.bind(gl);
      gl.bindTexture = function (target, tex) {
        if (target === gl.TEXTURE_2D) bound2D.set(activeUnit, tex);
        else if (target === gl.TEXTURE_CUBE_MAP) boundCube.set(activeUnit, tex);
        else if (target === 0x806F || target === 0x8C1A) return;
        return origBindTex(target, tex);
      };
      const curTex = (target) => (target === gl.TEXTURE_CUBE_MAP || (target >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && target <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z))
        ? boundCube.get(activeUnit)
        : bound2D.get(activeUnit);

      function mapInternalFormat(internalformat, formatHint, typeHint) {
        let fmt = formatHint || gl.RGBA;
        let typ = typeHint || gl.UNSIGNED_BYTE;
        switch (internalformat) {
          case 0x8058 /* RGBA8 */: case 0x8C43 /* SRGB8_ALPHA8 */: case 0x8056: case 0x8057:
            fmt = gl.RGBA; typ = gl.UNSIGNED_BYTE; break;
          case 0x8051 /* RGB8 */: case 0x8C41 /* SRGB8 */: case 0x8D62:
            fmt = gl.RGB; typ = gl.UNSIGNED_BYTE; break;
          case 0x881A /* RGBA16F */:
            fmt = gl.RGBA; typ = extHalf ? HALF_FLOAT_OES : (extFloat ? gl.FLOAT : gl.UNSIGNED_BYTE); break;
          case 0x881B /* RGB16F */:
            fmt = gl.RGB; typ = extHalf ? HALF_FLOAT_OES : (extFloat ? gl.FLOAT : gl.UNSIGNED_BYTE); break;
          case 0x8814 /* RGBA32F */:
            fmt = gl.RGBA; typ = extFloat ? gl.FLOAT : (extHalf ? HALF_FLOAT_OES : gl.UNSIGNED_BYTE); break;
          case 0x8815 /* RGB32F */:
            fmt = gl.RGB; typ = extFloat ? gl.FLOAT : gl.UNSIGNED_BYTE; break;
          case 0x8229 /* R8 */: case 0x1903 /* RED */:
            fmt = gl.LUMINANCE; typ = gl.UNSIGNED_BYTE; break;
          case 0x822D /* R16F */:
            fmt = gl.LUMINANCE; typ = extHalf ? HALF_FLOAT_OES : gl.UNSIGNED_BYTE; break;
          case 0x822E /* R32F */:
            fmt = gl.LUMINANCE; typ = extFloat ? gl.FLOAT : gl.UNSIGNED_BYTE; break;
          case 0x822B /* RG8 */: case 0x8227 /* RG */:
            fmt = gl.LUMINANCE_ALPHA; typ = gl.UNSIGNED_BYTE; break;
          case 0x81A5 /* DEPTH16 */:
            fmt = gl.DEPTH_COMPONENT; typ = gl.UNSIGNED_SHORT; break;
          case 0x81A6 /* DEPTH24 */: case 0x8CAC /* DEPTH32F */:
            fmt = gl.DEPTH_COMPONENT; typ = gl.UNSIGNED_INT; break;
          case 0x88F0 /* DEPTH24_STENCIL8 */: case 0x8CAD:
            fmt = gl.DEPTH_STENCIL; typ = UNSIGNED_INT_24_8; break;
          default:
            if (typ === 0x140B /* WebGL2 HALF_FLOAT */) typ = HALF_FLOAT_OES;
            if (fmt === 0x1903 /* RED */) fmt = gl.LUMINANCE;
            if (fmt === 0x8227 /* RG */) fmt = gl.LUMINANCE_ALPHA;
            break;
        }
        if (typ === 0x140B) typ = HALF_FLOAT_OES;
        return { fmt, typ };
      }

      const origTexImage2D = gl.texImage2D.bind(gl);
      const origTexSubImage2D = gl.texSubImage2D.bind(gl);
      const origTexParami = gl.texParameteri.bind(gl);
      const origGenMip = gl.generateMipmap.bind(gl);

      function clampNpotParams(target, tex) {
        const meta = tex && texMeta.get(tex);
        if (!meta || !meta.npot) return;
        origTexParami(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        origTexParami(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        origTexParami(target, gl.TEXTURE_MIN_FILTER, meta.nearest ? gl.NEAREST : gl.LINEAR);
      }

      gl.texStorage2D = function (target, levels, internalformat, width, height) {
        const { fmt, typ } = mapInternalFormat(internalformat, 0, 0);
        const npot = !isPow2(width) || !isPow2(height);
        const tex = curTex(target);
        if (tex) texMeta.set(tex, { fmt, typ, w: width, h: height, npot });
        const maxLv = npot ? 1 : Math.max(1, levels);
        const faces = target === gl.TEXTURE_CUBE_MAP
          ? [gl.TEXTURE_CUBE_MAP_POSITIVE_X, gl.TEXTURE_CUBE_MAP_NEGATIVE_X, gl.TEXTURE_CUBE_MAP_POSITIVE_Y, gl.TEXTURE_CUBE_MAP_NEGATIVE_Y, gl.TEXTURE_CUBE_MAP_POSITIVE_Z, gl.TEXTURE_CUBE_MAP_NEGATIVE_Z]
          : [target];
        for (let lv = 0; lv < maxLv; lv++) {
          const mw = Math.max(1, width >> lv);
          const mh = Math.max(1, height >> lv);
          for (const face of faces) {
            origTexImage2D(face, lv, fmt, mw, mh, 0, fmt, typ, null);
          }
        }
        if (npot) clampNpotParams(target, tex);
      };

      gl.texImage2D = function (target, level, internalformat, ...rest) {
        const tex = curTex(target);
        if (rest.length >= 5) {
          // 9 参数形式：(target, level, internalformat, width, height, border, format, type, pixels)
          const [width, height, border, format, type, pixels] = rest;
          const { fmt, typ } = mapInternalFormat(internalformat, format, type);
          const npot = level === 0 && (!isPow2(width) || !isPow2(height));
          if (tex && level === 0) texMeta.set(tex, { fmt, typ, w: width, h: height, npot });
          if (level > 0 && tex && texMeta.get(tex)?.npot) return;
          const r = origTexImage2D(target, level, fmt, width, height, border, fmt, typ, pixels ?? null);
          if (npot) clampNpotParams(target, tex);
          return r;
        }
        // 6 参数 DOM 元素形式：(target, level, internalformat, format, type, source)
        const [format, type, source] = rest;
        const { fmt, typ } = mapInternalFormat(internalformat, format, type);
        const sw = (source && (source.videoWidth || source.naturalWidth || source.width)) || 0;
        const sh = (source && (source.videoHeight || source.naturalHeight || source.height)) || 0;
        const npot = level === 0 && sw > 0 && sh > 0 && (!isPow2(sw) || !isPow2(sh));
        if (tex && level === 0) texMeta.set(tex, { fmt, typ, w: sw, h: sh, npot });
        if (level > 0 && tex && texMeta.get(tex)?.npot) return;
        const r = origTexImage2D(target, level, fmt, fmt, typ, source);
        if (npot) clampNpotParams(target, tex);
        return r;
      };

      gl.texSubImage2D = function (target, level, xoff, yoff, ...rest) {
        const tex = curTex(target);
        const meta = tex && texMeta.get(tex);
        if (level > 0 && meta && meta.npot) return;
        if (rest.length >= 5) {
          let [width, height, format, type, pixels] = rest;
          if (type === 0x140B) type = HALF_FLOAT_OES;
          if (meta) { format = meta.fmt; type = meta.typ; }
          else {
            if (format === 0x1903) format = gl.LUMINANCE;
            if (format === 0x8227) format = gl.LUMINANCE_ALPHA;
          }
          return origTexSubImage2D(target, level, xoff, yoff, width, height, format, type, pixels);
        }
        let [format, type, source] = rest;
        if (type === 0x140B) type = HALF_FLOAT_OES;
        if (meta) { format = meta.fmt; type = meta.typ; }
        return origTexSubImage2D(target, level, xoff, yoff, format, type, source);
      };

      const origTexParamf = gl.texParameterf.bind(gl);
      gl.texParameteri = function (target, pname, param) {
        if (target === 0x806F || target === 0x8C1A) return;
        if (pname === 0x8072 /* TEXTURE_WRAP_R */ || pname === 0x884C || pname === 0x884D || pname === 0x813C || pname === 0x813D) return;
        const tex = curTex(target);
        const meta = tex && texMeta.get(tex);
        if (meta && meta.npot) {
          if (pname === gl.TEXTURE_WRAP_S || pname === gl.TEXTURE_WRAP_T) param = gl.CLAMP_TO_EDGE;
          if (pname === gl.TEXTURE_MIN_FILTER) {
            if (param === gl.NEAREST || param === gl.NEAREST_MIPMAP_NEAREST || param === gl.NEAREST_MIPMAP_LINEAR) {
              meta.nearest = true;
              param = gl.NEAREST;
            } else {
              param = gl.LINEAR;
            }
          }
        }
        return origTexParami(target, pname, param);
      };
      gl.texParameterf = function (target, pname, param) {
        if (target === 0x806F || target === 0x8C1A || pname === 0x8501 || pname === 0x813A || pname === 0x813B) return;
        return origTexParamf(target, pname, param);
      };

      gl.generateMipmap = function (target) {
        const tex = curTex(target);
        const meta = tex && texMeta.get(tex);
        if (meta && meta.npot) {
          clampNpotParams(target, tex);
          return;
        }
        try { origGenMip(target); } catch (_) {}
      };

      // GLSL 300 es → GLSL 100 着色器转译 + a_glVertexId 自动顶点索引流喂入
      const shaderTypes = new WeakMap();
      const shaderUsesVid = new WeakMap();
      const shaderUsesBone = new WeakMap();
      const progVidLoc = new WeakMap();
      const progBoneSizeLoc = new WeakMap();
      const progBoneUnit = new WeakMap();
      const boneUniformLocToProg = new WeakMap();
      let activeProg = null;
      let vidBuffer = null;
      let vidBufferCap = 0;

      function ensureVidBuffer(minCount) {
        if (minCount <= vidBufferCap && vidBuffer) return vidBuffer;
        const cap = Math.max(minCount, vidBufferCap ? vidBufferCap * 2 : 131072, 1048576);
        const arr = new Float32Array(cap);
        for (let i = 0; i < cap; i++) arr[i] = i;
        const prev = origGetParam(gl.ARRAY_BUFFER_BINDING);
        if (!vidBuffer) vidBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vidBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, prev);
        vidBufferCap = cap;
        return vidBuffer;
      }

      const origCreateShader = gl.createShader.bind(gl);
      gl.createShader = function (type) {
        const sh = origCreateShader(type);
        if (sh) shaderTypes.set(sh, type);
        return sh;
      };

      const origShaderSource = gl.shaderSource.bind(gl);
      gl.shaderSource = function (shader, source) {
        const isVert = shaderTypes.get(shader) === gl.VERTEX_SHADER;
        const res = transpileGLSL300To100(source, isVert, !!extDeriv, !!extTexLod);
        if (res.usesVertexId) shaderUsesVid.set(shader, true);
        if (res.usesBoneTex) shaderUsesBone.set(shader, true);
        return origShaderSource(shader, res.code);
      };

      const origAttachShader = gl.attachShader.bind(gl);
      const progNeedsVid = new WeakMap();
      const progNeedsBone = new WeakMap();
      gl.attachShader = function (prog, shader) {
        if (shaderUsesVid.get(shader)) progNeedsVid.set(prog, true);
        if (shaderUsesBone.get(shader)) progNeedsBone.set(prog, true);
        return origAttachShader(prog, shader);
      };

      const origGetUniformLocation = gl.getUniformLocation.bind(gl);
      const origUniform1i = gl.uniform1i.bind(gl);
      const origUniform2f = gl.uniform2f.bind(gl);

      gl.getUniformLocation = function (prog, name) {
        const loc = origGetUniformLocation(prog, name);
        if (loc && name === 'boneTexture' && progNeedsBone.get(prog)) {
          boneUniformLocToProg.set(loc, prog);
        }
        return loc;
      };

      gl.uniform1i = function (loc, x) {
        if (loc && boneUniformLocToProg.has(loc)) {
          progBoneUnit.set(boneUniformLocToProg.get(loc), x);
        }
        return origUniform1i(loc, x);
      };

      const origLinkProgram = gl.linkProgram.bind(gl);
      gl.linkProgram = function (prog) {
        origLinkProgram(prog);
        if (progNeedsVid.get(prog)) {
          const loc = gl.getAttribLocation(prog, 'a_glVertexId');
          progVidLoc.set(prog, loc);
        }
        if (progNeedsBone.get(prog)) {
          const bloc = origGetUniformLocation(prog, '_cl_boneTexSize');
          if (bloc) progBoneSizeLoc.set(prog, bloc);
        }
      };

      const origUseProgram = gl.useProgram.bind(gl);
      gl.useProgram = function (prog) {
        activeProg = prog;
        return origUseProgram(prog);
      };

      function bindVidIfNeeded(neededCount) {
        if (!activeProg) return;
        const bloc = progBoneSizeLoc.get(activeProg);
        if (bloc) {
          const unit = progBoneUnit.get(activeProg) ?? 0;
          const btex = bound2D.get(unit);
          const meta = btex && texMeta.get(btex);
          const bw = (meta && meta.w) || 16;
          const bh = (meta && meta.h) || bw;
          origUniform2f(bloc, bw, bh);
        }
        const loc = progVidLoc.get(activeProg);
        if (loc === undefined || loc < 0) return;
        const buf = ensureVidBuffer(neededCount);
        const prev = origGetParam(gl.ARRAY_BUFFER_BINDING);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 1, gl.FLOAT, false, 0, 0);
        if (extInst) extInst.vertexAttribDivisorANGLE(loc, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, prev);
      }

      gl.drawArrays = function (mode, first, count) {
        bindVidIfNeeded(first + count);
        return origDrawArrays(mode, first, count);
      };
      gl.drawElements = function (mode, count, type, offset) {
        bindVidIfNeeded(count + 1024);
        return origDrawElements(mode, count, type, offset);
      };
      gl.drawArraysInstanced = extInst
        ? function (mode, first, count, primcount) {
            bindVidIfNeeded(first + count);
            return extInst.drawArraysInstancedANGLE(mode, first, count, primcount);
          }
        : function (mode, first, count) {
            bindVidIfNeeded(first + count);
            return origDrawArrays(mode, first, count);
          };
      gl.drawElementsInstanced = extInst
        ? function (mode, count, type, offset, primcount) {
            bindVidIfNeeded(count + 1024);
            return extInst.drawElementsInstancedANGLE(mode, count, type, offset, primcount);
          }
        : function (mode, count, type, offset) {
            bindVidIfNeeded(count + 1024);
            return origDrawElements(mode, count, type, offset);
          };

      return gl;
    }

    const CanvasProto = window.HTMLCanvasElement && window.HTMLCanvasElement.prototype;
    if (CanvasProto && typeof CanvasProto.getContext === 'function') {
      const origGetContext = CanvasProto.getContext;
      const canvasCtxCache = new WeakMap();
      CanvasProto.getContext = function (type, attrs) {
        if (type !== 'webgl2') return origGetContext.call(this, type, attrs);
        if (canvasCtxCache.has(this)) return canvasCtxCache.get(this);

        // 第 1 级：原参数直取 WebGL2
        let ctx = null;
        try { ctx = origGetContext.call(this, 'webgl2', attrs); } catch (_) {}

        // 第 2 级：剥离双显卡／省电模式易拒绝的 powerPreference:"high-performance"
        if (!ctx && attrs && attrs.powerPreference) {
          const a2 = Object.assign({}, attrs);
          delete a2.powerPreference;
          try { ctx = origGetContext.call(this, 'webgl2', a2); } catch (_) {}
        }

        // 第 3 级：剥离移动端／集成显卡易失败的默认缓冲 MSAA antialias
        if (!ctx && attrs && attrs.antialias) {
          const a3 = Object.assign({}, attrs, { antialias: false });
          delete a3.powerPreference;
          try { ctx = origGetContext.call(this, 'webgl2', a3); } catch (_) {}
        }

        // 第 4 级：允许软件光栅化兜底并尝试无参 WebGL2
        if (!ctx) {
          try {
            ctx = origGetContext.call(this, 'webgl2', {
              alpha: Boolean(attrs && attrs.alpha),
              antialias: false,
              failIfMajorPerformanceCaveat: false
            }) || origGetContext.call(this, 'webgl2');
          } catch (_) {}
        }

        // 第 5 级：设备真正不支持 WebGL2 时，自动桥接 WebGL1 硬件加速渲染引擎
        if (!ctx) {
          const w1Attrs = {
            alpha: attrs && attrs.alpha !== undefined ? attrs.alpha : true,
            antialias: false,
            depth: attrs && attrs.depth !== undefined ? attrs.depth : true,
            stencil: attrs && attrs.stencil !== undefined ? attrs.stencil : false,
            preserveDrawingBuffer: Boolean(attrs && attrs.preserveDrawingBuffer),
            failIfMajorPerformanceCaveat: false
          };
          let gl1 = null;
          try {
            gl1 = origGetContext.call(this, 'webgl', w1Attrs)
              || origGetContext.call(this, 'experimental-webgl', w1Attrs)
              || origGetContext.call(this, 'webgl');
          } catch (_) {}
          if (gl1) {
            ctx = upgradeWebGL1ToWebGL2(gl1);
          }
        }

        if (ctx) canvasCtxCache.set(this, ctx);
        return ctx;
      };
    }
  }

  function buildInnerHeadTags(options) {
    const opts = options || {};
    const extraConnect = Array.isArray(opts.extraConnect) ? opts.extraConnect.filter(Boolean).join(' ') : '';
    const connectSrc = ('blob: data: https://startree.invalid' + (extraConnect ? ' ' + extraConnect : '')).trim();
    const innerCsp = [
      "default-src 'self' blob: data:",
      "script-src 'unsafe-inline' 'wasm-unsafe-eval' 'unsafe-eval' blob: data:",
      "style-src 'unsafe-inline' blob: data:",
      "img-src data: blob:",
      "media-src data: blob: mediastream:",
      "font-src data: blob:",
      "worker-src blob:",
      "frame-src 'self' blob: about:",
      `connect-src ${connectSrc}`,
      "object-src 'none'",
      "form-action 'none'"
    ].join('; ');
    const cfgJson = JSON.stringify({
      fakeFrameBase: opts.fakeFrameBase || ''
    }).replace(/<\//g, '<\\/');
    const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${innerCsp}">`;
    const vaultScript = `<script>(${childVaultAndWebGLRuntime.toString()})(${cfgJson});<\/script>`;
    return cspMeta + vaultScript;
  }

  function buildRuntimeFnSource() {
    return childVaultAndWebGLRuntime.toString();
  }

  let hostSealed = false;
  function sealHostWindow() {
    if (hostSealed) return;
    hostSealed = true;
    let rawLS = null, rawSS = null;
    try { rawLS = window.localStorage; } catch (_) {}
    try { rawSS = window.sessionStorage; } catch (_) {}
    // 仅放行云开发匿名/联机心跳自身所需的运行时会话键，彻底隐藏并写保护主站教师口令（staticrypt_*）、学生身份与云间笔记等全部教学数据
    const isRuntimeAllowedKey = (k) => {
      const s = String(k || '');
      if (/^staticrypt_/i.test(s)) return false;
      if (/^(tcb_|cloudbase_|anonymous_uuid)/i.test(s)) return true;
      if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^classlive-mock:(campus_|startree_|uid$|teacher$|devices$|classes$|requests$|activations$|closed$)/.test(s)) return true;
      return false;
    };
    const wrapFilteredStorage = (raw) => {
      const mem = new Map();
      const visibleKeys = () => {
        const out = new Set(mem.keys());
        if (raw) {
          try {
            for (let i = 0; i < raw.length; i++) {
              const k = raw.key(i);
              if (k && isRuntimeAllowedKey(k)) out.add(k);
            }
          } catch (_) {}
        }
        return Array.from(out);
      };
      return Object.freeze({
        get length() { return visibleKeys().length; },
        key(i) { return visibleKeys()[i] ?? null; },
        getItem(k) {
          const s = String(k);
          if (mem.has(s)) return mem.get(s);
          if (!raw || !isRuntimeAllowedKey(s)) return null;
          try { return raw.getItem(s); } catch (_) { return null; }
        },
        setItem(k, v) {
          const s = String(k), val = String(v);
          if (raw && isRuntimeAllowedKey(s)) {
            try { raw.setItem(s, val); return; } catch (_) {}
          }
          mem.set(s, val);
        },
        removeItem(k) {
          const s = String(k);
          mem.delete(s);
          if (raw && isRuntimeAllowedKey(s)) {
            try { raw.removeItem(s); } catch (_) {}
          }
        },
        clear() { mem.clear(); }
      });
    };
    const def = (obj, prop, desc) => {
      try { Object.defineProperty(obj, prop, Object.assign({ configurable: false }, desc)); } catch (_) {}
    };
    const safeLS = wrapFilteredStorage(rawLS);
    const safeSS = wrapFilteredStorage(rawSS);
    def(window, 'localStorage', { get: () => safeLS });
    def(window, 'sessionStorage', { get: () => safeSS });
    def(window, 'indexedDB', { get: () => null });
    def(window, 'caches', { get: () => null });
    if (window.Document && window.Document.prototype) {
      def(window.Document.prototype, 'cookie', { get: () => '', set: () => true });
    }
    const IFrameProto = window.HTMLIFrameElement && window.HTMLIFrameElement.prototype;
    if (IFrameProto) {
      const cwDesc = Object.getOwnPropertyDescriptor(IFrameProto, 'contentWindow');
      if (cwDesc && typeof cwDesc.get === 'function') {
        def(IFrameProto, 'contentWindow', {
          get() {
            const cw = cwDesc.get.call(this);
            try {
              if (cw && !cw.__clHostChildSealed && !cw.__clVaultLocked) {
                Object.defineProperty(cw, '__clHostChildSealed', { value: true });
                def(cw, 'localStorage', { get: () => safeLS });
                def(cw, 'sessionStorage', { get: () => safeSS });
                def(cw, 'indexedDB', { get: () => null });
                def(cw, 'caches', { get: () => null });
                if (cw.Document && cw.Document.prototype) {
                  def(cw.Document.prototype, 'cookie', { get: () => '', set: () => true });
                }
              }
            } catch (_) {}
            return cw;
          }
        });
      }
    }
  }

  window.ClassLiveSandboxGL = Object.freeze({
    gunzipBytes,
    gunzipText,
    buildInnerHeadTags,
    buildRuntimeFnSource,
    sealHostWindow
  });
})();
