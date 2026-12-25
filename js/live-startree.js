/* 星夜圣诞树安全分享加载器（2026-12-24，阶段 434）
 * - 教师本人登录状态下访问 /lingtian/star-tree/ 始终直通，不受对外开关或口令限制；
 * - 外部访客须凭教师分享的动态 32 位高熵令牌链接 ?s=<token>（及可选访问口令）经后台 ck_startree_open 核验后获取当次解密钥匙；
 * - 浏览器内核级无同源沙箱隔离：<iframe id="startree-stage" sandbox="allow-scripts" allow="fullscreen">（刻意不加 allow-same-origin），
 *   使整个星夜圣诞树页面与手势识别引擎运行在不透明空源（origin === 'null'）沙箱进程中，物理阻断访问主站 Cookie、教师口令、云开发会话与学生数据；
 * - 零拷贝安全摄像头桥接（仅用户点击开启手势时请求摄像头）：顶层受控捕获摄像头画面并通过 Transferable ImageBitmap 经由 canvas.captureStream(30) 喂入沙箱，
 *   一旦关闭手势、离开页面或老师暂停／更换分享链接（18 秒心跳熔断），立即物理切断摄像头采集轨道。
 */
(function () {
  'use strict';

  const CFG = window.CLASS_LIVE_CONFIG || {};
  const CACHE_NAME = 'classlive-startree-v1';

  const $ = (sel, root = document) => root.querySelector(sel);
  const stageEl = $('#startree-stage');
  const shellEl = $('[data-st-shell]');
  const titleEl = $('[data-st-title]');
  const msgEl = $('[data-st-msg]');
  const barWrapEl = $('[data-st-bar-wrap]');
  const barEl = $('[data-st-bar]');
  const metaEl = $('[data-st-meta]');
  const passFormEl = $('[data-st-pass-form]');
  const passInputEl = $('[data-st-pass-input]');
  const passErrEl = $('[data-st-pass-err]');
  const passSubmitEl = $('[data-st-pass-submit]');
  const actsEl = $('[data-st-acts]');

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const one = (v) => (Array.isArray(v) ? v[0] : v) || {};
  const b64ToBytes = (b64) => {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  const bytesToB64 = (buf) => {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = '';
    const step = 0x8000;
    for (let i = 0; i < u.length; i += step) {
      s += String.fromCharCode.apply(null, u.subarray(i, i + step));
    }
    return btoa(s);
  };

  function setProgress(pct, msg, meta) {
    if (titleEl && titleEl.textContent !== '正在点亮星夜圣诞树') titleEl.textContent = '正在点亮星夜圣诞树';
    if (barWrapEl) barWrapEl.hidden = false;
    if (passFormEl) passFormEl.hidden = true;
    if (actsEl) actsEl.hidden = true;
    if (barEl) barEl.style.width = Math.max(4, Math.min(100, Math.round(pct))) + '%';
    if (msg != null && msgEl) msgEl.textContent = msg;
    if (meta != null && metaEl) metaEl.textContent = meta;
  }

  function showBlocked(head, detail, buttons) {
    if (titleEl && head) titleEl.textContent = head;
    if (msgEl) msgEl.textContent = detail || '';
    if (barWrapEl) barWrapEl.hidden = true;
    if (passFormEl) passFormEl.hidden = true;
    if (metaEl) metaEl.textContent = '';
    if (shellEl) shellEl.classList.remove('is-done');
    if (actsEl) {
      actsEl.innerHTML = (buttons || []).map((b) => (
        b.href
          ? `<a class="st-btn${b.ghost ? ' is-ghost' : ''}" href="${esc(b.href)}">${esc(b.label)}</a>`
          : `<button type="button" class="st-btn${b.ghost ? ' is-ghost' : ''}" data-st-act="${esc(b.act || 'reload')}">${esc(b.label)}</button>`
      )).join('');
      actsEl.hidden = !(buttons && buttons.length);
    }
  }

  function showPasscodePrompt(errText) {
    if (titleEl) titleEl.textContent = '星夜圣诞树 · 请输入访问口令';
    if (msgEl) msgEl.textContent = '分享老师为本链接设置了访问口令保护，输入口令后即可点亮圣诞树。';
    if (barWrapEl) barWrapEl.hidden = true;
    if (metaEl) metaEl.textContent = '';
    if (actsEl) actsEl.hidden = true;
    if (shellEl) shellEl.classList.remove('is-done');
    if (passFormEl) passFormEl.hidden = false;
    if (passErrEl) passErrEl.textContent = errText || '';
    if (passSubmitEl) passSubmitEl.disabled = false;
    if (passInputEl) {
      passInputEl.disabled = false;
      passInputEl.focus();
      if (errText) passInputEl.select();
    }
  }

  if (actsEl) {
    actsEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-st-act]');
      if (!btn) return;
      if (btn.getAttribute('data-st-act') === 'reload') location.reload();
    });
  }

  // ---------- Cache Storage 密文缓存 + AES-256-GCM 解密 + Gzip 解压 ----------
  async function openCache() {
    try {
      return (window.caches && window.isSecureContext) ? await caches.open(CACHE_NAME) : null;
    } catch (_) {
      return null;
    }
  }

  async function pruneCache(cache, keepUrls) {
    if (!cache) return;
    try {
      const keep = new Set(keepUrls.map((u) => new URL(u, location.origin).href));
      const keys = await cache.keys();
      for (const req of keys) {
        if (req.url.includes('/files/startree-') && !keep.has(req.url)) {
          await cache.delete(req);
        }
      }
    } catch (_) {}
  }

  async function fetchAndDecryptItem(item, cache, onDelta) {
    const keyBytes = b64ToBytes(item.key);
    const ivBytes = b64ToBytes(item.iv);
    const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
    const fullUrl = new URL(item.url, location.origin).href;

    for (const source of ['cache', 'net', 'reload']) {
      let cipherBytes = null;
      if (source === 'cache') {
        if (!cache) continue;
        try {
          const hit = await cache.match(fullUrl);
          if (hit) {
            cipherBytes = new Uint8Array(await hit.arrayBuffer());
            if (onDelta) onDelta(cipherBytes.byteLength, true);
          }
        } catch (_) { cipherBytes = null; }
      } else {
        let reported = 0;
        try {
          const res = await fetch(fullUrl, source === 'reload' ? { cache: 'reload' } : {});
          if (!res.ok) throw new Error('HTTP ' + res.status);
          if (res.body && typeof res.body.getReader === 'function') {
            const reader = res.body.getReader();
            const parts = [];
            let got = 0;
            for (;;) {
              const step = await reader.read();
              if (step.done) break;
              parts.push(step.value);
              got += step.value.byteLength;
              reported += step.value.byteLength;
              if (onDelta) onDelta(step.value.byteLength, false);
            }
            cipherBytes = new Uint8Array(got);
            let off = 0;
            for (const p of parts) { cipherBytes.set(p, off); off += p.byteLength; }
          } else {
            cipherBytes = new Uint8Array(await res.arrayBuffer());
            reported += cipherBytes.byteLength;
            if (onDelta) onDelta(cipherBytes.byteLength, false);
          }
        } catch (err) {
          if (reported && onDelta) onDelta(-reported, false);
          if (source === 'reload') throw err;
          continue;
        }
      }
      if (!cipherBytes) continue;
      try {
        const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivBytes }, cryptoKey, cipherBytes);
        if (source !== 'cache' && cache) {
          try {
            await cache.put(fullUrl, new Response(cipherBytes, { headers: { 'Content-Type': 'application/octet-stream' } }));
          } catch (_) {}
        }
        return new Uint8Array(plainBuf);
      } catch (err) {
        if (source === 'cache' && cache) {
          if (onDelta) onDelta(-cipherBytes.byteLength, true);
          try { await cache.delete(fullUrl); } catch (_) {}
        }
        if (source === 'reload') throw new Error('资源解密校验未通过，请刷新重试');
      }
    }
    throw new Error('星夜圣诞树资源加载失败');
  }

  async function gunzipToBytes(uint8) {
    if (window.ClassLiveSandboxGL && typeof window.ClassLiveSandboxGL.gunzipBytes === 'function') {
      return window.ClassLiveSandboxGL.gunzipBytes(uint8);
    }
    if (typeof DecompressionStream !== 'function') {
      throw new Error('当前浏览器版本过旧，请使用 Chrome、Edge 或 Safari 打开');
    }
    const stream = new Blob([uint8]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function gunzipToText(uint8) {
    if (window.ClassLiveSandboxGL && typeof window.ClassLiveSandboxGL.gunzipText === 'function') {
      return window.ClassLiveSandboxGL.gunzipText(uint8);
    }
    const raw = await gunzipToBytes(uint8);
    return new TextDecoder('utf-8').decode(raw);
  }

  // ---------- 注入真源能力隔离舱内的受控垫片（按需密文资产加载 + 零拷贝安全摄像头桥接） ----------
  function startreeInnerShim() {
    const postTop = (msg, transfer) => {
      if (typeof window.__clPostToTop === 'function') {
        window.__clPostToTop(msg, transfer);
      } else {
        try { window.top.postMessage(msg, '*', transfer); } catch (_) {}
      }
    };

    // 若遇到极少数完全禁用 WebGL1/WebGL2 的环境，在微信/QQ 内补充右上角系统浏览器打开引导
    window.addEventListener('DOMContentLoaded', () => {
      setTimeout(() => {
        const errEl = document.getElementById('error');
        if (errEl && !errEl.hidden && /MicroMessenger|QQ\//i.test(navigator.userAgent || '')) {
          if (!errEl.textContent.includes('默认浏览器')) {
            errEl.textContent += '（若在微信／QQ 内受限，可点右上角 ··· 选择「在默认浏览器中打开」）';
          }
        }
      }, 600);
    });

    let reqSeq = 1;
    const pendingAssets = new Map();
    const pendingCams = new Map();
    let activeCamCanvas = null;
    let activeCamCtx = null;
    let activeCamTrack = null;

    window.addEventListener('message', (ev) => {
      const d = ev.data;
      if (!d || typeof d !== 'object' || typeof d.__st !== 'string') return;
      if (d.__st === 'asset-res') {
        const entry = pendingAssets.get(d.reqId);
        if (!entry) return;
        pendingAssets.delete(d.reqId);
        if (d.error) entry.reject(new Error(d.error));
        else entry.resolve(d.buf);
        return;
      }
      if (d.__st === 'cam-ok' || d.__st === 'cam-err') {
        const entry = pendingCams.get(d.reqId);
        if (!entry) return;
        pendingCams.delete(d.reqId);
        if (d.__st === 'cam-err') {
          const err = new Error(d.message || '摄像头启动失败');
          err.name = d.name || 'NotAllowedError';
          entry.reject(err);
        } else {
          entry.resolve({ width: d.width || 640, height: d.height || 480 });
        }
        return;
      }
      if (d.__st === 'cam-frame' && d.bitmap) {
        if (activeCamCtx && activeCamCanvas) {
          try {
            activeCamCtx.drawImage(d.bitmap, 0, 0, activeCamCanvas.width, activeCamCanvas.height);
          } catch (_) {}
        }
        try { d.bitmap.close(); } catch (_) {}
        return;
      }
      if (d.__st === 'cam-ended') {
        if (activeCamTrack && typeof activeCamTrack.onended === 'function') {
          try { activeCamTrack.onended(); } catch (_) {}
        }
        activeCamTrack = null;
        activeCamCtx = null;
        activeCamCanvas = null;
      }
    });

    function requestAsset(name) {
      return new Promise((resolve, reject) => {
        const reqId = reqSeq++;
        pendingAssets.set(reqId, { resolve, reject });
        postTop({ __st: 'asset-req', reqId, name });
      });
    }

    const origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || String(input || '');
      if (url.includes('hand-wasm.wasm')) {
        return requestAsset('wasm').then((buf) => new Response(buf, {
          status: 200,
          headers: { 'Content-Type': 'application/wasm' }
        }));
      }
      if (url.includes('hand-model.task')) {
        return requestAsset('model').then((buf) => new Response(buf, {
          status: 200,
          headers: { 'Content-Type': 'application/octet-stream' }
        }));
      }
      return origFetch(input, init);
    };

    const virtualGetUserMedia = async (constraints) => {
      const reqId = reqSeq++;
      const dims = await new Promise((resolve, reject) => {
        pendingCams.set(reqId, { resolve, reject });
        postTop({ __st: 'cam-start', reqId, video: constraints && constraints.video ? true : false });
      });
      const cvs = document.createElement('canvas');
      cvs.width = dims.width || 640;
      cvs.height = dims.height || 480;
      const c2d = cvs.getContext('2d');
      c2d.fillStyle = '#030b1c';
      c2d.fillRect(0, 0, cvs.width, cvs.height);
      activeCamCanvas = cvs;
      activeCamCtx = c2d;
      if (typeof cvs.captureStream !== 'function') {
        postTop({ __st: 'cam-stop' });
        const err = new Error('当前浏览器不支持虚拟摄像头流');
        err.name = 'NotSupportedError';
        throw err;
      }
      const stream = cvs.captureStream(30);
      const tracks = stream.getVideoTracks();
      if (tracks[0]) {
        activeCamTrack = tracks[0];
        const origStop = tracks[0].stop.bind(tracks[0]);
        tracks[0].stop = function () {
          activeCamTrack = null;
          activeCamCtx = null;
          activeCamCanvas = null;
          postTop({ __st: 'cam-stop' });
          return origStop();
        };
      }
      return stream;
    };

    try {
      const md = navigator.mediaDevices || {};
      if (!navigator.mediaDevices) {
        Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: md });
      }
      Object.defineProperty(md, 'getUserMedia', { configurable: true, value: virtualGetUserMedia });
    } catch (_) {
      try {
        Object.defineProperty(navigator, 'mediaDevices', {
          configurable: true,
          get: () => ({ getUserMedia: virtualGetUserMedia })
        });
      } catch (__) {}
    }
  }

  // ---------- 主启动流程 ----------
  async function boot() {
    if (!window.ClassLive || !window.crypto || !window.crypto.subtle || !window.Blob || !window.URL) {
      showBlocked('浏览器版本过旧', '请使用新版 Chrome、Edge 或 Safari 浏览器打开星夜圣诞树。', []);
      return;
    }

    const api = window.ClassLive.create(CFG);
    const qs = new URLSearchParams(location.search);
    const shareToken = (qs.get('s') || '').trim();

    setProgress(8, '正在核验分享链接有效性……', '建立安全连接');

    try {
      const curSession = await api.session();
      if (!curSession) await api.ensureAnonymous();
    } catch (_) {
      showBlocked('连接安全服务失败', '无法建立安全匿名会话，请检查网络连接后重试。', [{ label: '重新连接', act: 'reload' }]);
      return;
    }

    async function requestOpen(passcode) {
      try {
        return one(await api.rpc('ck_startree_open', {
          p_token: shareToken || null,
          p_passcode: passcode || null
        }));
      } catch (err) {
        const msg = String((err && err.message) || err || '');
        const noSql = /PGRST202|42883|Could not find the function|does not exist|未知的后台函数/i.test(msg);
        showBlocked(
          noSql ? '后台服务尚未升级' : '暂时无法连接后台',
          noSql ? '请先在云开发数据库执行星夜圣诞树安全分享增量 SQL 脚本，再刷新本页。' : '网络不稳定或连接超时，请检查网络连接后重试。',
          [{ label: '重新连接', act: 'reload' }]
        );
        return null;
      }
    }

    function renderErrorStatus(st) {
      const map = {
        stopped: ['分享已关闭', '老师目前已暂停星夜圣诞树的对外分享。如需查看，请联系分享老师开启。', [{ label: '刷新再试', act: 'reload', ghost: true }]],
        invalid: ['分享链接已失效或已更新', '该分享链接无效，或已被老师更换重置（旧链接自动作废）。请向分享老师获取最新链接。', []],
        expired: ['分享链接已过有效期', '该分享链接已超过设定的开放时间并自动关闭。', []],
        nokeys: ['星夜圣诞树资源正在同步', '请老师先打开一次「教师工作台」自动同步场景密钥，随后刷新本页即可点亮。', [{ label: '刷新重试', act: 'reload' }]],
        rate_limited: ['触发安全限流保护', '短时间内尝试次数过多，请等待 1 分钟后再试。', [{ label: '稍后重试', act: 'reload', ghost: true }]],
        login: ['访客通道建立失败', '无法建立安全匿名会话，请检查浏览器网络后重试。', [{ label: '重试', act: 'reload' }]]
      };
      const [h, d, b] = map[st] || ['无法打开星夜圣诞树', '链接无效或已停止分享。', []];
      showBlocked(h, d, b);
    }

    let openRes = await requestOpen('');
    if (!openRes) return;

    // 若开启了可选访问口令保护，在此等候用户输入口令再解锁
    if (openRes.status === 'need_passcode') {
      openRes = await new Promise((resolve) => {
        showPasscodePrompt('');
        const onSubmit = async (ev) => {
          ev.preventDefault();
          const code = (passInputEl && passInputEl.value || '').trim();
          if (!code) {
            if (passErrEl) passErrEl.textContent = '请输入访问口令';
            if (passInputEl) passInputEl.focus();
            return;
          }
          if (passSubmitEl) passSubmitEl.disabled = true;
          if (passInputEl) passInputEl.disabled = true;
          if (passErrEl) passErrEl.textContent = '正在核验口令……';
          const res = await requestOpen(code);
          if (!res) { passFormEl.removeEventListener('submit', onSubmit); resolve(null); return; }
          if (res.status === 'bad_passcode') {
            showPasscodePrompt('访问口令不正确，请重新输入');
            return;
          }
          passFormEl.removeEventListener('submit', onSubmit);
          resolve(res);
        };
        if (passFormEl) passFormEl.addEventListener('submit', onSubmit);
      });
      if (!openRes) return;
    }

    if (openRes.status !== 'ok') {
      renderErrorStatus(openRes.status);
      return;
    }

    // 1. 仅下载并解密首屏必需分片（app + sky ≈ 2.5 MB；手势模型 wasm + model 在用户开启摄像头时按需加载）
    const bootTasks = [openRes.app, openRes.sky];
    const totalBytes = bootTasks.reduce((s, x) => s + (Number(x && x.bytes) || 0), 0);
    let loadedBytes = 0;
    let cachedHits = 0;

    const cache = await openCache();
    pruneCache(cache, [openRes.app, openRes.sky, openRes.wasm, openRes.model].filter(Boolean).map((x) => x.url));

    const updateBar = () => {
      const mbDone = (loadedBytes / 1048576).toFixed(1);
      const mbAll = (totalBytes / 1048576).toFixed(1);
      const pct = 12 + Math.min(76, Math.round((loadedBytes / Math.max(1, totalBytes)) * 76));
      setProgress(
        pct,
        cachedHits === bootTasks.length ? '正在从本机加密缓存秒开星夜圣诞树……' : '正在加载星夜背景与粒子引擎（首次加载后自动缓存，下次秒开）……',
        `${mbDone} / ${mbAll} MB`
      );
    };
    updateBar();

    let appGzBytes, skyPngBytes;
    try {
      [appGzBytes, skyPngBytes] = await Promise.all(bootTasks.map((item) => fetchAndDecryptItem(item, cache, (delta, fromCache) => {
        loadedBytes = Math.max(0, loadedBytes + delta);
        if (fromCache && delta > 0) cachedHits += 1;
        updateBar();
      })));
    } catch (err) {
      showBlocked('资源下载未完成', String((err && err.message) || '网络中断，点击重试即可继续加载。'), [{ label: '继续加载', act: 'reload' }]);
      return;
    }

    setProgress(92, '正在点亮粒子星空……', '即将进入');
    let patchedHtml = '';
    try {
      const rawHtml = await gunzipToText(appGzBytes);
      const skyDataUri = 'data:image/png;base64,' + bytesToB64(skyPngBytes);
      const vaultHead = (window.ClassLiveSandboxGL && window.ClassLiveSandboxGL.buildInnerHeadTags)
        ? window.ClassLiveSandboxGL.buildInnerHeadTags({})
        : '';
      const shimTag = vaultHead + `<script>(${startreeInnerShim.toString()})();<\/script>`;
      const headPos = rawHtml.indexOf('<head>');
      if (headPos < 0) throw new Error('星夜圣诞树页面结构异常');
      patchedHtml = (rawHtml.slice(0, headPos + 6) + shimTag + rawHtml.slice(headPos + 6))
        .replace('url(sky.png)', `url("${skyDataUri}")`)
        .replace(/new\s+URL\(\s*(['"])(hand-wasm\.wasm|hand-model\.task)\1\s*,\s*document\.baseURI\s*\)/g, '"https://startree.invalid/$2"');
      appGzBytes = null;
      skyPngBytes = null;
    } catch (err) {
      showBlocked('场景准备失败', String((err && err.message) || '浏览器解码异常，请刷新重试。'), [{ label: '刷新重试', act: 'reload' }]);
      return;
    }

    // 2. 顶层受控摄像头采集管理（仅在子帧用户点击开启手势时启用，关停或分享失效立即物理停机）
    let revoked = false;
    let realStream = null;
    let camVideo = null;
    let camTimer = 0;
    let camBusy = false;

    function stopRealCamera() {
      if (camTimer) { clearInterval(camTimer); camTimer = 0; }
      camBusy = false;
      if (realStream) {
        try { realStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
        realStream = null;
      }
      if (camVideo) {
        try { camVideo.pause(); camVideo.srcObject = null; camVideo.remove(); } catch (_) {}
        camVideo = null;
      }
    }

    let hbTimer = 0;
    function revokeNow(reason) {
      if (revoked) return;
      revoked = true;
      if (hbTimer) { clearInterval(hbTimer); hbTimer = 0; }
      stopRealCamera();
      if (stageEl) {
        stageEl.removeAttribute('srcdoc');
        stageEl.src = 'about:blank';
        stageEl.hidden = true;
      }
      const rotated = reason === 'rotated' || reason === 'invalid';
      const expired = reason === 'expired';
      showBlocked(
        rotated ? '分享链接已被老师更换' : expired ? '分享链接已过有效期' : '老师已停止本次分享',
        rotated
          ? '原分享链接已立即失效。如需继续查看，请联系老师获取最新链接。'
          : expired
            ? '本分享链接已超过设定的开放期限并自动关闭。'
            : '老师已暂停星夜圣诞树的对外分享。',
        []
      );
    }

    window.addEventListener('pagehide', () => {
      stopRealCamera();
    });

    // 懒加载手势模型缓存（单页只解密一次）
    let wasmPromise = null;
    let modelPromise = null;
    function getLazyAsset(name) {
      if (name === 'wasm') {
        if (!wasmPromise) {
          wasmPromise = fetchAndDecryptItem(openRes.wasm, cache, null).then((gz) => gunzipToBytes(gz)).catch((e) => { wasmPromise = null; throw e; });
        }
        return wasmPromise;
      }
      if (name === 'model') {
        if (!modelPromise) {
          modelPromise = fetchAndDecryptItem(openRes.model, cache, null).catch((e) => { modelPromise = null; throw e; });
        }
        return modelPromise;
      }
      return Promise.reject(new Error('未知资源'));
    }

    // 严格白名单消息路由（仅接受来自当前沙箱 iframe 的受限指令）
    window.addEventListener('message', async (ev) => {
      if (revoked || !stageEl || ev.source !== stageEl.contentWindow) return;
      const d = ev.data;
      if (!d || typeof d !== 'object' || typeof d.__st !== 'string') return;

      if (d.__st === 'asset-req') {
        if (d.name !== 'wasm' && d.name !== 'model') return;
        try {
          const bytes = await getLazyAsset(d.name);
          if (revoked || !stageEl || !stageEl.contentWindow) return;
          const copy = bytes.slice(0).buffer;
          stageEl.contentWindow.postMessage({ __st: 'asset-res', reqId: d.reqId, buf: copy }, '*', [copy]);
        } catch (err) {
          if (stageEl && stageEl.contentWindow) {
            stageEl.contentWindow.postMessage({ __st: 'asset-res', reqId: d.reqId, error: String((err && err.message) || err) }, '*');
          }
        }
        return;
      }

      if (d.__st === 'cam-stop') {
        stopRealCamera();
        return;
      }

      if (d.__st === 'cam-start') {
        stopRealCamera();
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
          stageEl.contentWindow.postMessage({ __st: 'cam-err', reqId: d.reqId, name: 'NotSupportedError', message: '请用新版 Chrome 或通过 HTTPS 打开本页' }, '*');
          return;
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }
          });
          if (revoked) { stream.getTracks().forEach((t) => t.stop()); return; }
          realStream = stream;
          const v = document.createElement('video');
          v.muted = true;
          v.playsInline = true;
          v.autoplay = true;
          // 置于左上角 2×2 极低透明度且不被遮挡，避免浏览器离屏/遮挡节流导致视频解码暂停
          v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.002;z-index:2;pointer-events:none';
          document.body.appendChild(v);
          camVideo = v;
          v.srcObject = stream;
          const track = stream.getVideoTracks()[0];
          if (track) {
            track.onended = () => {
              stopRealCamera();
              if (!revoked && stageEl && stageEl.contentWindow) {
                stageEl.contentWindow.postMessage({ __st: 'cam-ended' }, '*');
              }
            };
          }
          await Promise.race([v.play().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
          if (revoked) { stopRealCamera(); return; }
          const st = track && typeof track.getSettings === 'function' ? track.getSettings() : {};
          const w = v.videoWidth || st.width || 640;
          const h = v.videoHeight || st.height || 480;
          stageEl.contentWindow.postMessage({ __st: 'cam-ok', reqId: d.reqId, width: w, height: h }, '*');
          let fallbackCvs = null;
          let fallbackCtx = null;
          camTimer = setInterval(async () => {
            if (revoked || !realStream || !camVideo || camVideo.readyState < 2 || camBusy || !stageEl || !stageEl.contentWindow) return;
            camBusy = true;
            try {
              let bitmap;
              try {
                bitmap = await createImageBitmap(camVideo);
              } catch (_) {
                if (!fallbackCvs) {
                  fallbackCvs = document.createElement('canvas');
                  fallbackCvs.width = camVideo.videoWidth || w;
                  fallbackCvs.height = camVideo.videoHeight || h;
                  fallbackCtx = fallbackCvs.getContext('2d');
                }
                fallbackCtx.drawImage(camVideo, 0, 0, fallbackCvs.width, fallbackCvs.height);
                bitmap = await createImageBitmap(fallbackCvs);
              }
              if (revoked || !stageEl || !stageEl.contentWindow) { bitmap.close(); return; }
              stageEl.contentWindow.postMessage({ __st: 'cam-frame', bitmap }, '*', [bitmap]);
            } catch (_) {
            } finally {
              camBusy = false;
            }
          }, 34);
        } catch (err) {
          stopRealCamera();
          if (!revoked && stageEl && stageEl.contentWindow) {
            stageEl.contentWindow.postMessage({
              __st: 'cam-err',
              reqId: d.reqId,
              name: (err && err.name) || 'NotAllowedError',
              message: String((err && err.message) || err)
            }, '*');
          }
        }
      }
    });

    // 3. 外部访客每 18 秒心跳核验：老师暂停分享、更换链接或链接到期即秒级熔断并停用摄像头
    if (!openRes.is_teacher) {
      hbTimer = setInterval(async () => {
        if (revoked) return;
        try {
          const hb = one(await api.rpc('ck_startree_heartbeat', {
            p_token: shareToken || null,
            p_share_rev: Number(openRes.share_rev) || 1
          }));
          if (hb.status === 'revoked') revokeNow(hb.reason || 'stopped');
        } catch (_) {}
      }, 18000);
    }

    setProgress(98, '正在点亮星夜圣诞树……', '完成');
    if (window.ClassLiveSandboxGL && typeof window.ClassLiveSandboxGL.sealHostWindow === 'function') {
      window.ClassLiveSandboxGL.sealHostWindow();
    }
    stageEl.hidden = false;
    void stageEl.offsetWidth;
    stageEl.onload = () => {
      setProgress(100, '已点亮', '100%');
      if (shellEl) shellEl.classList.add('is-done');
      try { stageEl.focus(); } catch (_) {}
    };
    stageEl.srcdoc = patchedHtml;
    patchedHtml = '';
  }

  boot();
})();
