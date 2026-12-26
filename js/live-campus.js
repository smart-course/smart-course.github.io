/* 华东政法大学双校区数字校园（纯校园版）与松江校区魁地奇安全联机加载器（2026-12-24，阶段 433）
 * - /campus/（campusMode='pure'）：仅供已登录且已启用班级的在册学生（及教师）从「我的课堂 → 复习与拓展」进入，
 *   后台 ck_campus_student_open 仅返回纯校园分片钥匙（绝不下发魁地奇钥匙）；
 * - /campus/quidditch/（campusMode='quidditch'）：供教师从工作台「工具与资料」直入，或受邀好友凭动态安全分享链接 ?s=<token>#sky 进入；
 *   后台 ck_campus_quidditch_open 核验令牌有效、分享开启且未到期后下发分片钥匙，运行期每 20 秒心跳核验，老师暂停分享、更换链接或清退房间即秒级熔断；
 * - 浏览器内核隔离：三维校园与魁地奇页面一律通过 Blob URL 运行在无 allow-same-origin 的 <iframe sandbox="allow-scripts allow-pointer-lock"> 中（origin === 'null'），
 *   从浏览器进程层面物理阻断访问主站 cookie、localStorage（含教师工作台口令与云开发会话）、IndexedDB 与父窗口 DOM；
 * - 免运维多通道实时联机：房主在独立 Web Worker 内运行原包 room.cjs v4 权威 40Hz 物理模拟核，传输层采用
 *   「同机 BroadcastChannel + WebRTC P2P DataChannel 直连优先 + 腾讯云 Realtime WSS 实时广播 + HTTPS RPC 信令穿透兜底」，并支持切换自定义独立 wss:// 服务器。
 */
(function () {
  'use strict';

  const CFG = window.CLASS_LIVE_CONFIG || {};
  const MODE = CFG.campusMode === 'quidditch' ? 'quidditch' : 'pure';
  const CACHE_NAME = 'classlive-campus-v1';
  const ICE_SERVERS = [
    { urls: ['stun:stun.qq.com:3478', 'stun:stun.miwifi.com:3478', 'stun:stun.cloudflare.com:3478'] }
  ];

  const $ = (sel, root = document) => root.querySelector(sel);
  const stageEl = $('#campus-stage');
  const shellEl = $('[data-cp-shell]');
  const titleEl = $('[data-cp-title]');
  const msgEl = $('[data-cp-msg]');
  const barWrapEl = $('[data-cp-bar-wrap]');
  const barEl = $('[data-cp-bar]');
  const metaEl = $('[data-cp-meta]');
  const actsEl = $('[data-cp-acts]');
  const backEl = $('[data-cp-back]');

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
  const randId = (prefix, len = 18) => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const u = new Uint8Array(len);
    crypto.getRandomValues(u);
    let out = prefix ? prefix + '_' : '';
    for (let i = 0; i < len; i++) out += chars[u[i] % chars.length];
    return out;
  };

  function setProgress(pct, msg, meta) {
    if (barWrapEl) barWrapEl.hidden = false;
    if (actsEl) actsEl.hidden = true;
    if (barEl) barEl.style.width = Math.max(4, Math.min(100, Math.round(pct))) + '%';
    if (msg != null && msgEl) msgEl.textContent = msg;
    if (meta != null && metaEl) metaEl.textContent = meta;
  }

  function showBlocked(head, detail, buttons) {
    if (titleEl && head) titleEl.textContent = head;
    if (msgEl) msgEl.textContent = detail || '';
    if (barWrapEl) barWrapEl.hidden = true;
    if (metaEl) metaEl.textContent = '';
    if (shellEl) shellEl.classList.remove('is-done');
    if (actsEl) {
      actsEl.innerHTML = (buttons || []).map((b) => (
        b.href
          ? `<a class="cp-btn${b.ghost ? ' is-ghost' : ''}" href="${esc(b.href)}">${esc(b.label)}</a>`
          : `<button type="button" class="cp-btn${b.ghost ? ' is-ghost' : ''}" data-cp-act="${esc(b.act || 'reload')}">${esc(b.label)}</button>`
      )).join('');
      actsEl.hidden = !(buttons && buttons.length);
    }
  }

  if (actsEl) {
    actsEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-cp-act]');
      if (!btn) return;
      if (btn.getAttribute('data-cp-act') === 'reload') location.reload();
    });
  }

  function detectStudentSid() {
    const qs = new URLSearchParams(location.search);
    const fromQs = qs.get('sid');
    if (fromQs) return String(fromQs).trim().toUpperCase();
    try {
      const hub = JSON.parse(localStorage.getItem('classlive-hub-me') || 'null');
      if (hub && hub.sid) return String(hub.sid).trim().toUpperCase();
      const stu = JSON.parse(localStorage.getItem('classlive-student') || 'null');
      if (stu && stu.sid) return String(stu.sid).trim().toUpperCase();
    } catch (_) {}
    return '';
  }

  // ---------- Cache Storage + AES-256-GCM 解密 + Gzip 流式解压 ----------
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
        if (req.url.includes('/files/campus-') && !keep.has(req.url)) {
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
            onDelta(cipherBytes.byteLength, true);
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
              const delta = step.value.byteLength;
              reported += delta;
              onDelta(delta, false);
            }
            cipherBytes = new Uint8Array(got);
            let off = 0;
            for (const p of parts) { cipherBytes.set(p, off); off += p.byteLength; }
          } else {
            cipherBytes = new Uint8Array(await res.arrayBuffer());
            reported += cipherBytes.byteLength;
            onDelta(cipherBytes.byteLength, false);
          }
        } catch (err) {
          if (reported) onDelta(-reported, false);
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
          onDelta(-cipherBytes.byteLength, true);
          try { await cache.delete(fullUrl); } catch (_) {}
        }
        if (source === 'reload') throw new Error('场景资源解密校验未通过，请刷新重试');
      }
    }
    throw new Error('场景资源加载失败');
  }

  async function gunzipToText(uint8Parts) {
    if (window.ClassLiveSandboxGL && typeof window.ClassLiveSandboxGL.gunzipText === 'function') {
      return window.ClassLiveSandboxGL.gunzipText(uint8Parts);
    }
    if (typeof DecompressionStream !== 'function') {
      throw new Error('当前浏览器版本过旧，请使用 Chrome、Edge 或 Safari 打开');
    }
    const stream = new Blob(uint8Parts).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  }

  // ---------- 注入真源能力隔离舱内部的适配垫片 ----------
  function innerShimRuntime(IC) {
    const postTop = (msg, transfer) => {
      if (typeof window.__clPostToTop === 'function') {
        window.__clPostToTop(msg, transfer);
      } else {
        try { window.top.postMessage(msg, '*', transfer); } catch (_) {}
      }
    };
    if (IC.initialHash && location.hash !== IC.initialHash) {
      try { location.hash = IC.initialHash; } catch (_) {}
    }
    // 极少数完全无 WebGL1/WebGL2 的环境打开魁地奇赛场时，提供一键切入 2D 手绘校园导览的出口按钮
    window.addEventListener('DOMContentLoaded', () => {
      const startup = document.getElementById('startup');
      if (!startup) return;
      const enhanceFallback = () => {
        const reloadBtn = document.getElementById('reload');
        if (!reloadBtn) return;
        const msg = document.getElementById('loadMsg');
        if (msg && /MicroMessenger|QQ\//i.test(navigator.userAgent || '') && !msg.textContent.includes('默认浏览器')) {
          msg.textContent += '（若在微信／QQ 内受限，可点右上角 ··· 选择「在默认浏览器中打开」，或点下方「返回校园」体验 2D 手绘导览）';
        }
        const nativeLeave = document.getElementById('leaveBad');
        if (nativeLeave) {
          if (nativeLeave.textContent === '返回校园') nativeLeave.textContent = '返回校园（2D 手绘导览）';
          return;
        }
        if (document.getElementById('leaveBad2D')) return;
        const btn = document.createElement('button');
        btn.id = 'leaveBad2D';
        btn.className = 'plain';
        btn.type = 'button';
        btn.textContent = '返回校园（2D 手绘导览）';
        btn.onclick = () => postTop({ type: 'sj-flight-exit' });
        reloadBtn.insertAdjacentElement('afterend', btn);
      };
      const mo = new MutationObserver(enhanceFallback);
      mo.observe(startup, { childList: true, subtree: true });
      setTimeout(enhanceFallback, 800);
    });
    const fixInvite = (text) => {
      try {
        const s = String(text || '');
        const base = new URL(IC.baseHref);
        const u = new URL(s);
        if (u.origin === base.origin && u.pathname === base.pathname && IC.shareToken && !u.searchParams.get('s')) {
          u.searchParams.set('s', IC.shareToken);
          return u.href;
        }
      } catch (_) {}
      return text;
    };
    try {
      if (!navigator.clipboard) {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {} });
      }
      navigator.clipboard.writeText = async (txt) => {
        const fixed = fixInvite(txt);
        postTop({ __cp: 'clip-write', text: String(fixed || '') });
      };
    } catch (_) {}
    const origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const u = typeof input === 'string' ? input : (input && input.url) || String(input || '');
      if (u.includes('match-config.json')) {
        const sock = IC.socketUrl || '/match';
        return Promise.resolve(new Response(JSON.stringify({ campus: false, socket: sock }), {
          status: 200,
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        }));
      }
      return origFetch(input, init);
    };
    if (!IC.socketUrl) {
      const NativeWS = window.WebSocket;
      let seq = 1;
      const socks = new Map();
      class VirtualWS {
        constructor(url) {
          this.url = String(url || '');
          this.binaryType = 'blob';
          this.bufferedAmount = 0;
          this.readyState = 0;
          this.protocol = '';
          this.extensions = '';
          this.onopen = null;
          this.onmessage = null;
          this.onclose = null;
          this.onerror = null;
          this._ls = { open: new Set(), message: new Set(), close: new Set(), error: new Set() };
          this._id = seq++;
          socks.set(this._id, this);
          postTop({ __cp: 'ws-open', id: this._id, url: this.url });
        }
        addEventListener(t, fn) { if (this._ls[t] && typeof fn === 'function') this._ls[t].add(fn); }
        removeEventListener(t, fn) { if (this._ls[t]) this._ls[t].delete(fn); }
        _emit(t, ev) {
          const h = this['on' + t];
          if (typeof h === 'function') { try { h.call(this, ev); } catch (e) { console.error(e); } }
          if (this._ls[t]) { for (const fn of this._ls[t]) { try { fn.call(this, ev); } catch (e) { console.error(e); } } }
        }
        send(data) {
          if (this.readyState !== 1) return;
          if (typeof data === 'string') {
            postTop({ __cp: 'ws-send', id: this._id, text: data });
          }
        }
        close(code = 1000, reason = '') {
          if (this.readyState >= 2) return;
          this.readyState = 3;
          socks.delete(this._id);
          postTop({ __cp: 'ws-close', id: this._id, code, reason });
          this._emit('close', { type: 'close', code, reason, wasClean: true });
        }
      }
      VirtualWS.CONNECTING = 0;
      VirtualWS.OPEN = 1;
      VirtualWS.CLOSING = 2;
      VirtualWS.CLOSED = 3;
      window.addEventListener('message', (ev) => {
        const d = ev.data;
        if (!d || d.__cp !== 'ws-ev') return;
        const ws = socks.get(d.id);
        if (!ws) return;
        if (d.kind === 'open') {
          if (ws.readyState === 0) { ws.readyState = 1; ws._emit('open', { type: 'open' }); }
        } else if (d.kind === 'txt') {
          if (ws.readyState === 1) ws._emit('message', { type: 'message', data: d.text });
        } else if (d.kind === 'bin') {
          if (ws.readyState === 1 && d.buf instanceof ArrayBuffer) {
            const payload = ws.binaryType === 'arraybuffer' ? d.buf : new Blob([d.buf]);
            ws._emit('message', { type: 'message', data: payload });
          }
        } else if (d.kind === 'close') {
          if (ws.readyState < 2) {
            ws.readyState = 3;
            socks.delete(d.id);
            ws._emit('close', { type: 'close', code: d.code || 1000, reason: d.reason || '', wasClean: true });
          }
        }
      });
      window.WebSocket = function (url, protocols) {
        const s = String(url || '');
        if (s.includes('/match')) return new VirtualWS(s);
        return new NativeWS(url, protocols);
      };
      Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
    }
  }

  function patchSkyHtml(skyHtml, options) {
    const extraConnect = options.socketUrl ? ['wss:', 'ws:'] : [];
    const vaultHead = (window.ClassLiveSandboxGL && window.ClassLiveSandboxGL.buildInnerHeadTags)
      ? window.ClassLiveSandboxGL.buildInnerHeadTags({ fakeFrameBase: options.baseHref, extraConnect })
      : '';
    const innerCfg = JSON.stringify({
      baseHref: options.baseHref,
      shareToken: options.shareToken || '',
      socketUrl: options.socketUrl || '',
      initialHash: options.initialHash || ''
    }).replace(/<\//g, '<\\/');
    const scriptTag = vaultHead + `<script>(${innerShimRuntime.toString()})(${innerCfg});<\/script>`;
    const headPos = skyHtml.indexOf('<head>');
    if (headPos < 0) throw new Error('未找到魁地奇赛场页面头部标记');
    let patched = skyHtml.slice(0, headPos + 6) + scriptTag + skyHtml.slice(headPos + 6);
    if (options.shareToken) {
      patched = patched.replace(/e\.search="",e\.username="",e\.password=""/g, 'e.username="",e.password=""');
    }
    return patched;
  }

  function buildOuterShim(options) {
    const extraConnect = options.socketUrl ? ['wss:', 'ws:'] : [];
    const vaultHead = (window.ClassLiveSandboxGL && window.ClassLiveSandboxGL.buildInnerHeadTags)
      ? window.ClassLiveSandboxGL.buildInnerHeadTags({ fakeFrameBase: '', extraConnect })
      : '';
    const vaultFnSrc = (window.ClassLiveSandboxGL && window.ClassLiveSandboxGL.buildRuntimeFnSource)
      ? window.ClassLiveSandboxGL.buildRuntimeFnSource()
      : '';
    const cfgJson = JSON.stringify({
      mode: options.mode,
      baseHref: options.baseHref,
      shareToken: options.shareToken || '',
      socketUrl: options.socketUrl || '',
      campus: options.campus || '',
      initialHash: options.initialHash || '',
      innerFn: innerShimRuntime.toString(),
      vaultFn: vaultFnSrc
    }).replace(/<\//g, '<\\/');

    return vaultHead + `<script>(function(){
"use strict";
const CFG = ${cfgJson};
const postTop = (msg, transfer) => {
  if (typeof window.__clPostToTop === "function") window.__clPostToTop(msg, transfer);
  else { try { window.top.postMessage(msg, "*", transfer); } catch (_) {} }
};
window.__clInitialCampus = CFG.campus || "";
if (CFG.initialHash && location.hash !== CFG.initialHash) {
  try { location.hash = CFG.initialHash; } catch (_) {}
}
document.addEventListener("click", (ev) => {
  const link = ev.target && ev.target.closest ? ev.target.closest("#cnSite, #sjSite") : null;
  if (!link) return;
  ev.preventDefault();
  if (link.getAttribute("aria-current") === "page") return;
  postTop({ __cp: "switch-campus", campus: link.id === "cnSite" ? "changning" : "songjiang" });
}, true);
window.addEventListener("message", (ev) => {
  const d = ev.data;
  if (!d || d.__cp !== "outer-hash") return;
  try {
    if (typeof d.hash === "string" && location.hash !== d.hash) {
      location.hash = d.hash;
    }
  } catch (_) {}
});
if (CFG.mode !== "quidditch") return;

let currentBaseHref = CFG.baseHref;
window.addEventListener("hashchange", () => {
  try {
    const u = new URL(currentBaseHref);
    u.hash = location.hash || "";
    currentBaseHref = u.href;
    postTop({ __cp: "sync-top-hash", hash: location.hash || "" });
  } catch (_) {}
});
window.addEventListener("DOMContentLoaded", () => {
  if (!document.body || typeof MutationObserver !== "function") return;
  let lastOpen = document.body.classList.contains("matchOpen");
  const syncSkyOpen = () => {
    const nowOpen = document.body.classList.contains("matchOpen");
    if (nowOpen !== lastOpen) {
      lastOpen = nowOpen;
      postTop({ __cp: "sky-state", open: nowOpen });
    }
  };
  new MutationObserver(syncSkyOpen).observe(document.body, { attributes: true, attributeFilter: ["class"] });
});

function buildInnerShim(baseHref) {
  const connectSrc = "blob: data: https://startree.invalid" + (CFG.socketUrl ? " wss: ws:" : "");
  const innerCsp = "<meta http-equiv=\\"Content-Security-Policy\\" content=\\"default-src 'self' blob: data:; script-src 'unsafe-inline' 'wasm-unsafe-eval' 'unsafe-eval' blob: data:; style-src 'unsafe-inline' blob: data:; img-src data: blob:; media-src data: blob: mediastream:; font-src data: blob:; worker-src blob:; frame-src 'self' blob: about:; connect-src " + connectSrc + "; object-src 'none'; form-action 'none'\\">";
  const vaultCfg = JSON.stringify({ fakeFrameBase: baseHref }).replace(/<\\//g, "<\\\\/");
  const vaultScript = CFG.vaultFn ? "<script>(" + CFG.vaultFn + ")(" + vaultCfg + ");<\\/script>" : "";
  const innerCfg = JSON.stringify({
    baseHref: baseHref,
    shareToken: CFG.shareToken,
    socketUrl: CFG.socketUrl,
    initialHash: location.hash || ""
  }).replace(/<\\//g, "<\\\\/");
  return innerCsp + vaultScript + "<script>(" + CFG.innerFn + ")(" + innerCfg + ");<\\/script>";
}

const desc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "srcdoc");
if (desc && typeof desc.set === "function") {
  Object.defineProperty(HTMLIFrameElement.prototype, "srcdoc", {
    configurable: true,
    enumerable: desc.enumerable,
    get: desc.get,
    set(val) {
      let html = String(val == null ? "" : val);
      if (this.id === "skyFlight" && html.includes("<head>")) {
        const u = new URL(currentBaseHref);
        if (location.hash) u.hash = location.hash;
        let patched = html.replace("<head>", "<head>" + buildInnerShim(u.href));
        if (CFG.shareToken) {
          patched = patched.replace(/e\\.search="",e\\.username="",e\\.password=""/g, 'e.username="",e.password=""');
        }
        return desc.set.call(this, patched);
      }
      return desc.set.call(this, html);
    }
  });
}
})();</script>`;
  }

  // ---------- 顶层魁地奇多通道联机引擎（Worker 物理权威核 + WebRTC P2P + CloudBase Realtime + RPC 兜底） ----------
  function createMultiplayerEngine({ api, shareToken, workerCodeText, initialShareRev, initialKickRev, onRevoked }) {
    let activeShareRev = initialShareRev;
    let activeKickRev = initialKickRev;
    let destroyed = false;

    const workerBlobUrl = URL.createObjectURL(new Blob([workerCodeText], { type: 'application/javascript;charset=utf-8' }));
    const localConns = new Map(); // connId -> connection controller

    // 当前标签页若担任房主，管理唯一活动房间主机实例
    let hostInstance = null;

    function createRealtimeAdapter(topic) {
      let rt = null, ch = null, ready = false;
      const handlers = new Set();
      try {
        if (window.cloudbase && CFG.provider === 'cloudbase' && CFG.env) {
          // 复用 live-core 已初始化的 cloudbase app（若无则跳过，自动走 BroadcastChannel / WebRTC / RPC）
          const apps = window.__classlive_tcb_apps;
          const app = (apps && apps[CFG.env]) || (window.cloudbase.init ? window.cloudbase.init({ env: CFG.env, region: CFG.region || 'ap-shanghai' }) : null);
          if (app && typeof app.realtime === 'function') {
            rt = app.realtime();
            ch = rt.channel(topic, { config: { broadcast: { self: false, ack: false } } });
            ch.on('broadcast', { event: 'pkt' }, (msg) => {
              const p = (msg && msg.payload) || msg;
              for (const fn of handlers) { try { fn(p); } catch (_) {} }
            });
            ch.subscribe((status) => { ready = status === 'SUBSCRIBED'; });
          }
        }
      } catch (_) {}
      return {
        get ready() { return ready; },
        onMessage(fn) { handlers.add(fn); },
        send(pkt) {
          if (!ready || !ch) return false;
          try {
            ch.send({ type: 'broadcast', event: 'pkt', payload: pkt });
            return true;
          } catch (_) {
            return false;
          }
        },
        close() {
          handlers.clear();
          ready = false;
          if (ch && rt) { try { rt.removeChannel(ch); } catch (_) {} }
          ch = null;
        }
      };
    }

    function shutdownHost(reason) {
      if (!hostInstance) return;
      const inst = hostInstance;
      hostInstance = null;
      inst.closed = true;
      clearInterval(inst.pollTimer);
      clearInterval(inst.flushTimer);
      try { inst.worker.postMessage({ op: 'shutdown', reason: reason || '房间已关闭' }); } catch (_) {}
      setTimeout(() => { try { inst.worker.terminate(); } catch (_) {} }, 80);
      if (inst.bc) { try { inst.bc.close(); } catch (_) {} }
      if (inst.rt) inst.rt.close();
      for (const peer of inst.rtcPeers.values()) {
        try { if (peer.dc) peer.dc.close(); } catch (_) {}
        try { peer.pc.close(); } catch (_) {}
      }
      inst.rtcPeers.clear();
      if (inst.code && inst.channelKey) {
        api.rpc('ck_campus_room_leave', {
          p_token: shareToken,
          p_code: inst.code,
          p_channel_key: inst.channelKey,
          p_peer: inst.hostPeer
        }).catch(() => {});
      }
    }

    function startHostRoom({ code, channelKey, hostPeer, ownerConn, firstRawMsg }) {
      shutdownHost('切换新房间');
      const worker = new Worker(workerBlobUrl);
      const topic = `ck_qd_${code}_${channelKey}`;
      const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel(topic) : null;
      const rt = createRealtimeAdapter(topic);
      const rtcPeers = new Map(); // guestPeer -> { pc, dc, rxSeq }
      const guestRxSeq = new Map();
      const rpcOutbox = new Map(); // guestPeer -> Array<pkt>
      let txSeq = 1;
      let lastSignalId = 0;

      const inst = {
        code,
        channelKey,
        hostPeer,
        worker,
        bc,
        rt,
        rtcPeers,
        closed: false,
        meta: { stage: 'lobby', players: 1, mode: 'cup', level: 1 },
        pollTimer: 0,
        flushTimer: 0
      };
      hostInstance = inst;

      const queueRpcFallback = (toPeer, pkt) => {
        let list = rpcOutbox.get(toPeer);
        if (!list) { list = []; rpcOutbox.set(toPeer, list); }
        // 若积累了多帧二进制快照，只保留最新一帧快照 + 全部控制文本帧，避免队列积压
        if (pkt.k === 'bin') {
          for (let i = list.length - 1; i >= 0; i--) {
            if (list[i].k === 'bin') list.splice(i, 1);
          }
        }
        if (list.length < 32) list.push(pkt);
      };

      const sendToGuest = (guestPeer, kind, data) => {
        if (inst.closed) return;
        if (guestPeer === hostPeer) {
          if (ownerConn && !ownerConn.closed) {
            if (kind === 'bin') ownerConn.deliverBin(data);
            else if (kind === 'txt') ownerConn.deliverTxt(data);
            else if (kind === 'close') ownerConn.deliverClose(data.code || 1000, data.reason || '');
          }
          return;
        }
        const seq = txSeq++;
        const rtc = rtcPeers.get(guestPeer);
        // 1) WebRTC DataChannel 已打通时直接走 P2P 传输（零云端流量，最低延迟）
        if (rtc && rtc.dc && rtc.dc.readyState === 'open' && rtc.dc.bufferedAmount < 128 * 1024) {
          try {
            if (kind === 'bin' && data instanceof ArrayBuffer) {
              rtc.dc.send(data);
              return;
            }
            rtc.dc.send(JSON.stringify({ s: seq, k: kind, d: data }));
            return;
          } catch (_) {}
        }
        const pkt = {
          s: seq,
          from: hostPeer,
          to: guestPeer,
          k: kind,
          d: kind === 'bin' ? bytesToB64(data) : data
        };
        // 2) 同机多标签页 BroadcastChannel 瞬时直达
        let sentFast = false;
        if (bc) {
          try { bc.postMessage(pkt); } catch (_) {}
        }
        // 3) 腾讯云 Realtime WSS 广播
        if (rt.ready && rt.send(pkt)) sentFast = true;
        // 4) 若跨设备且 WebRTC 与 Realtime 均尚未就绪，进 HTTPS RPC 批量兜底队列
        if (!sentFast) queueRpcFallback(guestPeer, pkt);
      };

      const ensureRtcForGuest = (guestPeer) => {
        if (rtcPeers.has(guestPeer) || typeof RTCPeerConnection !== 'function') return rtcPeers.get(guestPeer);
        let pc;
        try { pc = new RTCPeerConnection({ iceServers: ICE_SERVERS }); } catch (_) { return null; }
        const entry = { pc, dc: null };
        rtcPeers.set(guestPeer, entry);
        pc.onicecandidate = (ev) => {
          if (!ev.candidate || inst.closed) return;
          const sigPkt = { s: txSeq++, from: hostPeer, to: guestPeer, k: 'rtc-ice', d: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate };
          if (bc) { try { bc.postMessage(sigPkt); } catch (_) {} }
          if (!rt.send(sigPkt)) {
            api.rpc('ck_campus_room_signal', {
              p_token: shareToken, p_code: code, p_channel_key: channelKey,
              p_from_peer: hostPeer, p_to_peer: guestPeer, p_kind: 'rtc-ice', p_payload: { c: sigPkt.d }
            }).catch(() => {});
          }
        };
        pc.ondatachannel = (ev) => {
          const dc = ev.channel;
          dc.binaryType = 'arraybuffer';
          entry.dc = dc;
          dc.onmessage = (mev) => {
            if (typeof mev.data === 'string') {
              try {
                const parsed = JSON.parse(mev.data);
                handleIncomingFromGuest(guestPeer, parsed.k, parsed.d, parsed.s);
              } catch (_) {}
            }
          };
        };
        return entry;
      };

      const handleRtcSignal = async (guestPeer, kind, payload) => {
        const entry = ensureRtcForGuest(guestPeer);
        if (!entry) return;
        try {
          if (kind === 'rtc-offer') {
            const desc = payload.sdp || payload;
            await entry.pc.setRemoteDescription(new RTCSessionDescription(desc));
            const answer = await entry.pc.createAnswer();
            await entry.pc.setLocalDescription(answer);
            const ansPkt = { s: txSeq++, from: hostPeer, to: guestPeer, k: 'rtc-answer', d: { type: answer.type, sdp: answer.sdp } };
            if (bc) { try { bc.postMessage(ansPkt); } catch (_) {} }
            if (!rt.send(ansPkt)) {
              api.rpc('ck_campus_room_signal', {
                p_token: shareToken, p_code: code, p_channel_key: channelKey,
                p_from_peer: hostPeer, p_to_peer: guestPeer, p_kind: 'rtc-answer', p_payload: ansPkt.d
              }).catch(() => {});
            }
          } else if (kind === 'rtc-ice') {
            const cand = payload.c || payload;
            if (cand) await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
          }
        } catch (_) {}
      };

      const openedGuests = new Set();
      function handleIncomingFromGuest(guestPeer, kind, data, seq) {
        if (inst.closed || !guestPeer || guestPeer === hostPeer) return;
        if (seq) {
          let seen = guestRxSeq.get(guestPeer);
          if (!seen) { seen = new Set(); guestRxSeq.set(guestPeer, seen); }
          if (seen.has(seq)) return;
          seen.add(seq);
          if (seen.size > 400) {
            const first = seen.values().next().value;
            seen.delete(first);
          }
        }
        if (kind === 'rtc-offer' || kind === 'rtc-ice') {
          handleRtcSignal(guestPeer, kind, data);
          return;
        }
        if (kind === 'ws-open') {
          if (!openedGuests.has(guestPeer)) {
            openedGuests.add(guestPeer);
            worker.postMessage({ op: 'peer-open', peer: guestPeer });
          } else {
            // 幂等重发 hello 确保后连上的通道不丢握手
            sendToGuest(guestPeer, 'txt', JSON.stringify({ type: 'hello', version: 4, modes: ['cup', 'blitz', 'classic'] }));
          }
          return;
        }
        if (kind === 'ws-msg') {
          if (!openedGuests.has(guestPeer)) {
            openedGuests.add(guestPeer);
            worker.postMessage({ op: 'peer-open', peer: guestPeer });
          }
          worker.postMessage({ op: 'peer-msg', peer: guestPeer, raw: String(data || '') });
          return;
        }
        if (kind === 'ws-close') {
          openedGuests.delete(guestPeer);
          const rtc = rtcPeers.get(guestPeer);
          if (rtc) {
            rtcPeers.delete(guestPeer);
            try { if (rtc.dc) rtc.dc.close(); } catch (_) {}
            try { rtc.pc.close(); } catch (_) {}
          }
          worker.postMessage({ op: 'peer-close', peer: guestPeer, leave: Boolean(data && data.leave) });
        }
      }

      const onPacket = (pkt) => {
        if (!pkt || (pkt.to !== hostPeer && pkt.to !== '*') || pkt.from === hostPeer) return;
        handleIncomingFromGuest(pkt.from, pkt.k, pkt.d, pkt.s);
      };
      if (bc) bc.onmessage = (ev) => onPacket(ev.data);
      rt.onMessage(onPacket);

      worker.onmessage = (ev) => {
        const m = ev.data || {};
        if (inst.closed) return;
        if (m.op === 'send-txt') {
          // 抑制房主连接首次重复的 hello（外层连接打开时已发过一次）
          if (m.peer === hostPeer && !inst._hostHelloSkipped) {
            try {
              const p = JSON.parse(m.text);
              if (p && p.type === 'hello') { inst._hostHelloSkipped = true; return; }
            } catch (_) {}
          }
          sendToGuest(m.peer, 'txt', m.text);
        } else if (m.op === 'send-bin') {
          sendToGuest(m.peer, 'bin', m.buf);
        } else if (m.op === 'close-peer') {
          sendToGuest(m.peer, 'close', { code: m.code || 1000, reason: m.reason || '' });
        } else if (m.op === 'room-meta') {
          inst.meta = m;
        }
      };

      // HTTPS RPC 兜底冲刷与远端信令轮询（当且仅当存在未走 WebRTC P2P 的包或等待新队员加入时工作）
      inst.flushTimer = setInterval(() => {
        if (inst.closed || !rpcOutbox.size) return;
        for (const [toPeer, items] of rpcOutbox.entries()) {
          if (!items.length) { rpcOutbox.delete(toPeer); continue; }
          const batch = items.splice(0, items.length);
          rpcOutbox.delete(toPeer);
          api.rpc('ck_campus_room_signal', {
            p_token: shareToken, p_code: code, p_channel_key: channelKey,
            p_from_peer: hostPeer, p_to_peer: toPeer, p_kind: 'ws-batch', p_payload: { list: batch }
          }).catch(() => {});
        }
      }, 110);

      let polling = false;
      inst.pollTimer = setInterval(async () => {
        if (inst.closed || polling) return;
        polling = true;
        try {
          const res = one(await api.rpc('ck_campus_room_poll', {
            p_token: shareToken, p_code: code, p_channel_key: channelKey,
            p_peer: hostPeer, p_after_id: lastSignalId
          }));
          if (res.status === 'revoked') {
            onRevoked('stopped');
            return;
          }
          if (res.status === 'ok' && Array.isArray(res.messages)) {
            if (Number(res.last_id) > lastSignalId) lastSignalId = Number(res.last_id);
            for (const row of res.messages) {
              const p = row.payload || {};
              if (row.kind === 'ws-batch' && Array.isArray(p.list)) {
                for (const item of p.list) handleIncomingFromGuest(row.from, item.k, item.d, item.s);
              } else if (row.kind === 'ws-msg') {
                handleIncomingFromGuest(row.from, 'ws-msg', p.raw, p.s);
              } else if (row.kind === 'ws-open') {
                handleIncomingFromGuest(row.from, 'ws-open', p, p.s);
              } else if (row.kind === 'ws-close') {
                handleIncomingFromGuest(row.from, 'ws-close', p, p.s);
              } else if (row.kind === 'rtc-offer' || row.kind === 'rtc-ice') {
                handleIncomingFromGuest(row.from, row.kind, p, p.s);
              }
            }
          }
        } catch (_) {
        } finally {
          polling = false;
        }
      }, 420);

      worker.postMessage({ op: 'init', code });
      worker.postMessage({ op: 'peer-open', peer: hostPeer });
      worker.postMessage({ op: 'peer-msg', peer: hostPeer, raw: firstRawMsg });
      return inst;
    }

    function connectGuestRoom({ code, channelKey, hostPeer, guestPeer, conn, initialMessages }) {
      const topic = `ck_qd_${code}_${channelKey}`;
      const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel(topic) : null;
      const rt = createRealtimeAdapter(topic);
      const seenSeq = new Set();
      const rpcOut = [];
      let txSeq = 1;
      let lastSignalId = 0;
      let closed = false;
      let welcomed = false;
      let pc = null, dc = null;

      const handleFromHost = (kind, data, seq) => {
        if (closed || conn.closed) return;
        if (seq) {
          if (seenSeq.has(seq)) return;
          seenSeq.add(seq);
          if (seenSeq.size > 400) seenSeq.delete(seenSeq.values().next().value);
        }
        if (kind === 'rtc-answer' && pc) {
          const desc = data.sdp ? data : { type: data.type || 'answer', sdp: data.sdp };
          if (desc.sdp) pc.setRemoteDescription(new RTCSessionDescription(desc)).catch(() => {});
          return;
        }
        if (kind === 'rtc-ice' && pc) {
          const cand = data.c || data;
          if (cand) pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          return;
        }
        if (kind === 'txt') {
          try {
            const p = JSON.parse(data);
            if (p && p.type === 'hello') return; // 外层连接打开时已给过 hello
            if (p && (p.type === 'welcome' || p.type === 'error')) welcomed = true;
          } catch (_) {}
          conn.deliverTxt(data);
        } else if (kind === 'bin') {
          const buf = data instanceof ArrayBuffer ? data : b64ToBytes(data).buffer;
          conn.deliverBin(buf);
        } else if (kind === 'close') {
          conn.deliverClose((data && data.code) || 1000, (data && data.reason) || '');
        }
      };

      const onPacket = (pkt) => {
        if (!pkt || pkt.from !== hostPeer || (pkt.to !== guestPeer && pkt.to !== '*')) return;
        handleFromHost(pkt.k, pkt.d, pkt.s);
      };
      if (bc) bc.onmessage = (ev) => onPacket(ev.data);
      rt.onMessage(onPacket);

      // 启动 WebRTC P2P 主动握手
      if (typeof RTCPeerConnection === 'function') {
        try {
          pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
          dc = pc.createDataChannel('qd', { ordered: true });
          dc.binaryType = 'arraybuffer';
          dc.onmessage = (mev) => {
            if (mev.data instanceof ArrayBuffer) {
              handleFromHost('bin', mev.data, 0);
            } else if (typeof mev.data === 'string') {
              try {
                const parsed = JSON.parse(mev.data);
                handleFromHost(parsed.k, parsed.d, parsed.s);
              } catch (_) {}
            }
          };
          pc.onicecandidate = (ev) => {
            if (!ev.candidate || closed) return;
            const cJson = ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate;
            const pkt = { s: txSeq++, from: guestPeer, to: hostPeer, k: 'rtc-ice', d: cJson };
            if (bc) { try { bc.postMessage(pkt); } catch (_) {} }
            if (!rt.send(pkt)) {
              api.rpc('ck_campus_room_signal', {
                p_token: shareToken, p_code: code, p_channel_key: channelKey,
                p_from_peer: guestPeer, p_to_peer: hostPeer, p_kind: 'rtc-ice', p_payload: { c: cJson }
              }).catch(() => {});
            }
          };
          pc.createOffer().then((offer) => pc.setLocalDescription(offer).then(() => {
            if (closed) return;
            const offerData = { type: offer.type, sdp: offer.sdp };
            const pkt = { s: txSeq++, from: guestPeer, to: hostPeer, k: 'rtc-offer', d: offerData };
            if (bc) { try { bc.postMessage(pkt); } catch (_) {} }
            if (!rt.send(pkt)) {
              api.rpc('ck_campus_room_signal', {
                p_token: shareToken, p_code: code, p_channel_key: channelKey,
                p_from_peer: guestPeer, p_to_peer: hostPeer, p_kind: 'rtc-offer', p_payload: offerData
              }).catch(() => {});
            }
          })).catch(() => {});
        } catch (_) {}
      }

      const sendToHost = (kind, data, forceRpc = false) => {
        if (closed) return;
        const seq = txSeq++;
        if (!forceRpc && dc && dc.readyState === 'open' && dc.bufferedAmount < 64 * 1024) {
          try {
            dc.send(JSON.stringify({ s: seq, k: kind, d: data }));
            return;
          } catch (_) {}
        }
        const pkt = { s: seq, from: guestPeer, to: hostPeer, k: kind, d: data };
        if (bc) { try { bc.postMessage(pkt); } catch (_) {} }
        const sentRt = rt.ready && rt.send(pkt);
        if (!sentRt || forceRpc) {
          if (rpcOut.length < 40) rpcOut.push(pkt);
        }
      };

      const flushTimer = setInterval(() => {
        if (closed || !rpcOut.length) return;
        const batch = rpcOut.splice(0, rpcOut.length);
        api.rpc('ck_campus_room_signal', {
          p_token: shareToken, p_code: code, p_channel_key: channelKey,
          p_from_peer: guestPeer, p_to_peer: hostPeer, p_kind: 'ws-batch', p_payload: { list: batch }
        }).catch(() => {});
      }, 100);

      let polling = false;
      const pollTimer = setInterval(async () => {
        if (closed || polling) return;
        if (dc && dc.readyState === 'open' && welcomed) return; // P2P 已直连稳定，暂停数据库轮询省资源
        polling = true;
        try {
          const res = one(await api.rpc('ck_campus_room_poll', {
            p_token: shareToken, p_code: code, p_channel_key: channelKey,
            p_peer: guestPeer, p_after_id: lastSignalId
          }));
          if (res.status === 'revoked') { onRevoked('stopped'); return; }
          if (res.status === 'gone') {
            conn.deliverTxt(JSON.stringify({ type: 'error', reason: '房间已关闭或房主已离开' }));
            conn.deliverClose(4002, 'room gone');
            return;
          }
          if (res.status === 'ok' && Array.isArray(res.messages)) {
            if (Number(res.last_id) > lastSignalId) lastSignalId = Number(res.last_id);
            for (const row of res.messages) {
              const p = row.payload || {};
              if (row.kind === 'ws-batch' && Array.isArray(p.list)) {
                for (const item of p.list) handleFromHost(item.k, item.d, item.s);
              } else if (row.kind === 'rtc-answer' || row.kind === 'rtc-ice') {
                handleFromHost(row.kind, p, p.s);
              }
            }
          }
        } catch (_) {
        } finally {
          polling = false;
        }
      }, 280);

      // 立即发送打开与进房请求；若 650ms 内尚未收到 welcome，通过 RPC 保底补推一次防止异步通道刚建立时漏包
      sendToHost('ws-open', {});
      for (const raw of initialMessages) sendToHost('ws-msg', raw);
      const retryTimer = setTimeout(() => {
        if (closed || welcomed) return;
        sendToHost('ws-open', {}, true);
        for (const raw of initialMessages) sendToHost('ws-msg', raw, true);
      }, 650);

      return {
        send(raw) { sendToHost('ws-msg', raw); },
        close(leave) {
          if (closed) return;
          closed = true;
          clearTimeout(retryTimer);
          clearInterval(flushTimer);
          clearInterval(pollTimer);
          const pkt = { s: txSeq++, from: guestPeer, to: hostPeer, k: 'ws-close', d: { leave: Boolean(leave) } };
          if (bc) { try { bc.postMessage(pkt); bc.close(); } catch (_) {} }
          rt.send(pkt);
          rt.close();
          if (dc) { try { dc.close(); } catch (_) {} }
          if (pc) { try { pc.close(); } catch (_) {} }
          api.rpc('ck_campus_room_leave', {
            p_token: shareToken, p_code: code, p_channel_key: channelKey, p_peer: guestPeer
          }).catch(() => {});
        }
      };
    }

    function onVirtualWsMessage(sourceWin, msg) {
      if (destroyed) return;
      if (msg.__cp === 'ws-open') {
        const id = msg.id;
        const conn = {
          id,
          peerId: randId('peer', 18),
          win: sourceWin,
          closed: false,
          role: 'pending', // pending | host | guest
          pendingMsgs: [],
          guestTransport: null,
          deliverTxt(text) {
            if (this.closed) return;
            try { this.win.postMessage({ __cp: 'ws-ev', id: this.id, kind: 'txt', text }, '*'); } catch (_) {}
          },
          deliverBin(buf) {
            if (this.closed || !(buf instanceof ArrayBuffer)) return;
            const copy = buf.slice(0);
            try { this.win.postMessage({ __cp: 'ws-ev', id: this.id, kind: 'bin', buf: copy }, '*', [copy]); } catch (_) {}
          },
          deliverClose(code = 1000, reason = '') {
            if (this.closed) return;
            this.closed = true;
            localConns.delete(this.id);
            try { this.win.postMessage({ __cp: 'ws-ev', id: this.id, kind: 'close', code, reason }, '*'); } catch (_) {}
          }
        };
        localConns.set(id, conn);
        try {
          sourceWin.postMessage({ __cp: 'ws-ev', id, kind: 'open' }, '*');
          sourceWin.postMessage({ __cp: 'ws-ev', id, kind: 'txt', text: JSON.stringify({ type: 'hello', version: 4, modes: ['cup', 'blitz', 'classic'] }) }, '*');
        } catch (_) {}
        return;
      }

      if (msg.__cp === 'ws-send') {
        const conn = localConns.get(msg.id);
        if (!conn || conn.closed) return;
        const raw = typeof msg.text === 'string' ? msg.text : '';
        if (!raw || raw.length > 2048) return;
        let parsed;
        try { parsed = JSON.parse(raw); } catch (_) { return; }
        if (!parsed || typeof parsed.type !== 'string') return;

        if (conn.role === 'host') {
          if (hostInstance && !hostInstance.closed) {
            hostInstance.worker.postMessage({ op: 'peer-msg', peer: conn.peerId, raw });
          }
          return;
        }
        if (conn.role === 'guest') {
          if (conn.guestTransport) conn.guestTransport.send(raw);
          return;
        }
        if (conn.role === 'connecting') {
          if (parsed.type === 'ping') {
            conn.deliverTxt(JSON.stringify({ type: 'pong', at: Number.isSafeInteger(parsed.at) ? parsed.at : 0 }));
            return;
          }
          conn.pendingMsgs.push(raw);
          return;
        }

        // role === 'pending'：根据第一条有效业务指令路由建房或进房
        if (parsed.type === 'ping') {
          conn.deliverTxt(JSON.stringify({ type: 'pong', at: Number.isSafeInteger(parsed.at) ? parsed.at : 0 }));
          return;
        }
        if (parsed.type === 'browse') {
          conn.deliverTxt(JSON.stringify({ type: 'error', reason: '公网分享模式不公开房间列表，请凭邀请链接或 6 位房间码加入' }));
          conn.deliverClose(1000, 'no public hall');
          return;
        }

        if (parsed.type === 'create') {
          conn.role = 'connecting';
          (async () => {
            try {
              const res = one(await api.rpc('ck_campus_room_create', {
                p_token: shareToken,
                p_host_peer: conn.peerId,
                p_mode: parsed.mode || 'cup',
                p_level: Number.isInteger(parsed.level) ? parsed.level : 1,
                p_passcode: parsed.passcode || ''
              }));
              if (conn.closed) return;
              if (res.status === 'revoked') { onRevoked('stopped'); return; }
              if (res.status === 'require_code') {
                conn.deliverTxt(JSON.stringify({ type: 'error', requireCode: true, reason: res.reason || '请输入开房口令' }));
                conn.deliverClose(1000, 'require code');
                return;
              }
              if (res.status !== 'ok' || !res.code) {
                conn.deliverTxt(JSON.stringify({ type: 'error', reason: res.reason || '暂时无法创建房间，请稍后重试' }));
                conn.deliverClose(1000, 'create failed');
                return;
              }
              conn.role = 'host';
              startHostRoom({
                code: res.code,
                channelKey: res.channel_key,
                hostPeer: conn.peerId,
                ownerConn: conn,
                firstRawMsg: raw
              });
              for (const extra of conn.pendingMsgs.splice(0)) {
                if (hostInstance && !hostInstance.closed) {
                  hostInstance.worker.postMessage({ op: 'peer-msg', peer: conn.peerId, raw: extra });
                }
              }
            } catch (_) {
              if (!conn.closed) {
                conn.deliverTxt(JSON.stringify({ type: 'error', reason: '连接云端联机服务失败，请检查网络后重试' }));
                conn.deliverClose(1011, 'rpc error');
              }
            }
          })();
          return;
        }

        if (parsed.type === 'join' || parsed.type === 'resume') {
          const reqCode = String(parsed.code || '').trim().toUpperCase();
          // 若恰好加入本标签页担任房主的房间，直接接入本地 Worker
          if (hostInstance && !hostInstance.closed && hostInstance.code === reqCode) {
            conn.role = 'host';
            hostInstance.worker.postMessage({ op: 'peer-open', peer: conn.peerId });
            hostInstance.worker.postMessage({ op: 'peer-msg', peer: conn.peerId, raw });
            return;
          }
          conn.role = 'connecting';
          (async () => {
            try {
              const res = one(await api.rpc('ck_campus_room_join', {
                p_token: shareToken,
                p_code: reqCode,
                p_guest_peer: conn.peerId
              }));
              if (conn.closed) return;
              if (res.status === 'revoked') { onRevoked('stopped'); return; }
              if (res.status !== 'ok' || !res.code) {
                conn.deliverTxt(JSON.stringify({ type: 'error', reason: res.reason || '没有找到这个房间，请核对 6 位房间码' }));
                conn.deliverClose(1000, 'not found');
                return;
              }
              conn.role = 'guest';
              const initial = [raw, ...conn.pendingMsgs.splice(0)];
              conn.guestTransport = connectGuestRoom({
                code: res.code,
                channelKey: res.channel_key,
                hostPeer: res.host_peer,
                guestPeer: conn.peerId,
                conn,
                initialMessages: initial
              });
            } catch (_) {
              if (!conn.closed) {
                conn.deliverTxt(JSON.stringify({ type: 'error', reason: '连接房间失败，请检查网络后重试' }));
                conn.deliverClose(1011, 'join error');
              }
            }
          })();
          return;
        }
      }

      if (msg.__cp === 'ws-close') {
        const conn = localConns.get(msg.id);
        if (!conn) return;
        conn.closed = true;
        localConns.delete(msg.id);
        if (conn.role === 'host' && hostInstance && hostInstance.hostPeer === conn.peerId) {
          shutdownHost('房主已离开房间');
        } else if (conn.role === 'guest' && conn.guestTransport) {
          conn.guestTransport.close(true);
        }
      }
    }

    // 每 18 秒向后台发送心跳：既保持房主房间在线，又实现「老师暂停分享 / 更换新链接 / 清退房间」秒级生效
    const hbTimer = setInterval(async () => {
      if (destroyed) return;
      try {
        const res = one(await api.rpc('ck_campus_quidditch_heartbeat', {
          p_token: shareToken,
          p_share_rev: activeShareRev,
          p_kick_rev: activeKickRev,
          p_room_code: hostInstance ? hostInstance.code : null,
          p_host_peer: hostInstance ? hostInstance.hostPeer : null,
          p_stage: hostInstance ? hostInstance.meta.stage : null,
          p_players: hostInstance ? hostInstance.meta.players : null
        }));
        if (res.status === 'revoked') {
          onRevoked(res.reason || 'stopped');
          return;
        }
        if (res.status === 'kicked') {
          activeKickRev = res.kick_rev || activeKickRev;
          shutdownHost('老师已清退当前联机房间');
          for (const c of Array.from(localConns.values())) {
            if (c.guestTransport) c.guestTransport.close(true);
            c.deliverTxt(JSON.stringify({ type: 'error', reason: '老师已重置球场房间，请重新开房或加入' }));
            c.deliverClose(4002, 'kicked');
          }
        }
      } catch (_) {}
    }, 18000);

    window.addEventListener('pagehide', () => {
      shutdownHost('页面已关闭');
      for (const c of localConns.values()) {
        if (c.guestTransport) c.guestTransport.close(true);
      }
    });

    return {
      handleMessage: onVirtualWsMessage,
      destroy() {
        if (destroyed) return;
        destroyed = true;
        clearInterval(hbTimer);
        shutdownHost('分享已结束');
        for (const c of Array.from(localConns.values())) {
          if (c.guestTransport) c.guestTransport.close(true);
          c.deliverClose(4002, 'revoked');
        }
        localConns.clear();
        URL.revokeObjectURL(workerBlobUrl);
      }
    };
  }

  // ---------- 主启动流程 ----------
  async function boot() {
    if (!window.ClassLive || !window.crypto || !window.crypto.subtle || !window.Blob || !window.URL) {
      showBlocked('浏览器版本过旧', '请使用新版 Chrome、Edge 或 Safari 浏览器打开本页面。', [{ label: '返回首页', href: '/' }]);
      return;
    }

    const api = window.ClassLive.create(CFG);
    const qs = new URLSearchParams(location.search);
    const shareToken = (qs.get('s') || '').trim();

    setProgress(8, MODE === 'quidditch' ? '正在核验分享链接有效性……' : '正在核验课堂登录身份……', '建立安全连接');

    let openRes;
    try {
      const curSession = await api.session();
      if (MODE === 'pure') {
        if (!curSession) {
          showBlocked('请先登录「我的课堂」', '双校区三维校园面向选课同学开放：请先在首页用姓名、学号和个人密码登录，再从「我的课堂 → 复习与拓展」点进来。', [
            { label: '前往首页登录', href: '/' }
          ]);
          return;
        }
        openRes = one(await api.rpc('ck_campus_student_open', { p_sid: detectStudentSid() || null }));
      } else {
        if (!curSession) await api.ensureAnonymous();
        openRes = one(await api.rpc('ck_campus_quidditch_open', { p_token: shareToken || null }));
      }
    } catch (err) {
      const msg = String((err && err.message) || err || '');
      const noSql = /PGRST202|42883|Could not find the function|does not exist|未知的后台函数/i.test(msg);
      showBlocked(
        noSql ? '后台服务尚未升级' : '暂时无法连接后台',
        noSql ? '请先在云开发数据库执行本次数字校园增量 SQL 脚本，再刷新本页。' : '网络不稳定或连接超时，请检查网络连接后重试。',
        [{ label: '重新连接', act: 'reload' }, ...(MODE === 'pure' ? [{ label: '返回首页', href: '/', ghost: true }] : [])]
      );
      return;
    }

    const st = openRes && openRes.status;
    if (st !== 'ok') {
      if (MODE === 'pure') {
        const map = {
          login: ['请先登录「我的课堂」', '这台设备尚未登录课堂或登录已过期，请回首页登录后从「我的课堂」进入。', [{ label: '前往首页登录', href: '/' }]],
          need_activation: ['班级尚未启用', '请先回到首页「我的课堂」输入老师公布的 6 位班级启用码，启用后再打开三维校园。', [{ label: '回我的课堂', href: '/' }]],
          audit: ['仅限正式选课同学访问', '旁听身份暂不开放三维数字校园入口。', [{ label: '返回首页', href: '/' }]],
          closed: ['三维数字校园暂未开放', '老师当前未在学生课程页面开放数字校园入口。如需体验，请联系授课老师开启。', [{ label: '返回我的课堂', href: '/' }]],
          nokeys: ['三维校园资源正在同步', '请老师先登录一次「教师工作台」完成首次资源密钥同步，稍后再来打开。', [{ label: '刷新重试', act: 'reload' }, { label: '返回首页', href: '/', ghost: true }]],
          rate_limited: ['访问过于频繁', '请稍等片刻后再刷新打开。', [{ label: '稍后重试', act: 'reload' }]]
        };
        const [h, d, b] = map[st] || ['暂时无法打开', '请返回首页重新进入。', [{ label: '返回首页', href: '/' }]];
        showBlocked(h, d, b);
      } else {
        const map = {
          stopped: ['分享已关闭', '老师目前已暂停魁地奇联机分享。如需体验，请联系分享老师开启。', [{ label: '刷新再试', act: 'reload', ghost: true }]],
          invalid: ['分享链接已失效或已更新', '该分享链接不存在或已被老师更换重置（旧链接自动作废）。请向分享老师获取最新链接。', []],
          expired: ['分享链接已过有效期', '该分享链接已超过设定的开放时间并自动关闭。', []],
          nokeys: ['三维场景密钥尚未同步', '请老师先打开一次「教师工作台」自动同步场景密钥，随后刷新本页即可进入。', [{ label: '刷新重试', act: 'reload' }]],
          rate_limited: ['触发安全限流保护', '短时间内尝试次数过多，请等待 1 分钟后再试。', [{ label: '重试', act: 'reload', ghost: true }]],
          login: ['访客通道建立失败', '无法建立安全匿名会话，请检查浏览器网络后重试。', [{ label: '重试', act: 'reload' }]]
        };
        const [h, d, b] = map[st] || ['无法打开该分享链接', '链接无效或已停止分享。', []];
        showBlocked(h, d, b);
      }
      return;
    }

    // 1. 并行下载并解密分片（优先命中本机 Cache Storage 密文缓存）
    // 2026-12-26 阶段 437：学生页 /campus/ 是否包含魁地奇由后台 with_quidditch 权威决定；关闭时绝不下发魁地奇分片，开启时与 /campus/quidditch/ 共享同一联机与隔离舱引擎（不泄露对外分享令牌或学号）
    const HAS_QUID = MODE === 'quidditch' || Boolean(openRes.with_quidditch);
    const EFFECTIVE_TOKEN = MODE === 'quidditch' ? shareToken : '__student__';
    const currentCleanHref = () => {
      if (MODE === 'quidditch') return location.href;
      try {
        const u = new URL(location.href);
        u.searchParams.delete('sid');
        return u.href;
      } catch (_) {
        return location.origin + location.pathname + (location.hash || '');
      }
    };
    const sharedMeta = Array.isArray(openRes.shared) ? openRes.shared : [];
    const tplMeta = HAS_QUID ? openRes.quidditch : openRes.pure;
    const skyMeta = HAS_QUID ? openRes.sky : null;
    const workerMeta = HAS_QUID ? openRes.worker : null;
    const socketUrl = (openRes.socket_url || '').trim();
    const initialHash = location.hash || '';
    const useFastSky = Boolean(HAS_QUID && skyMeta && skyMeta.url && /^#sky(?:-[a-z2-9]{6})?$/i.test(initialHash));

    const cache = await openCache();
    const keepUrls = [
      ...sharedMeta.map((x) => x && x.url),
      tplMeta && tplMeta.url,
      skyMeta && skyMeta.url,
      workerMeta && workerMeta.url
    ].filter(Boolean);
    pruneCache(cache, keepUrls);

    async function downloadTasks(tasks, loadingHint) {
      const totalBytes = tasks.reduce((s, x) => s + (Number(x && x.bytes) || 0), 0);
      let loadedBytes = 0;
      let cachedHits = 0;
      const out = new Array(tasks.length);
      const updateBar = () => {
        const mbDone = (loadedBytes / 1048576).toFixed(1);
        const mbAll = (totalBytes / 1048576).toFixed(1);
        const pct = 10 + Math.min(78, Math.round((loadedBytes / Math.max(1, totalBytes)) * 78));
        const allCached = cachedHits === tasks.length;
        setProgress(
          pct,
          allCached ? '正在从本机加密缓存秒开场景……' : loadingHint,
          `${mbDone} / ${mbAll} MB`
        );
      };
      updateBar();
      let cursor = 0;
      await Promise.all(Array.from({ length: Math.min(3, tasks.length) }, async () => {
        while (cursor < tasks.length) {
          const idx = cursor++;
          out[idx] = await fetchAndDecryptItem(tasks[idx], cache, (delta, fromCache) => {
            loadedBytes = Math.max(0, loadedBytes + delta);
            if (fromCache && delta > 0) cachedHits += 1;
            updateBar();
          });
        }
      }));
      return out;
    }

    let cachedRawCampusHtml = '';
    async function buildFullCampusSrcdoc(preloadedParts, baseHref, campusOverride, hashOverride) {
      if (!cachedRawCampusHtml) {
        const parts = preloadedParts || await downloadTasks(
          [...sharedMeta, tplMeta],
          '正在加载三维校园与贴图资源（首次加载后自动缓存，下次秒开）……'
        );
        setProgress(92, '正在解压三维模型与初始化 WebGL 引擎……', '即将进入');
        const sharedParts = parts.slice(0, sharedMeta.length);
        const tplPart = [parts[sharedMeta.length]];
        const [sharedText, tplJsonText] = await Promise.all([
          gunzipToText(sharedParts),
          gunzipToText(tplPart)
        ]);
        parts.length = 0;
        const sharedList = sharedText.split('\n');
        const tpl = JSON.parse(tplJsonText);
        const texts = tpl.texts || [];
        const indices = tpl.idx || [];
        const out = new Array(indices.length * 2 + 1);
        let p = 0;
        for (let i = 0; i < indices.length; i++) {
          out[p++] = texts[i];
          out[p++] = sharedList[indices[i]];
        }
        out[p] = texts[texts.length - 1];
        cachedRawCampusHtml = out.join('').replace(
          'pq.searchParams.get("campus")==="changning"',
          '(window.__clInitialCampus==="changning"||pq.searchParams.get("campus")==="changning")'
        );
      }
      const headPos = cachedRawCampusHtml.indexOf('<head>');
      if (headPos < 0) throw new Error('未找到网页头部标记');
      const shim = buildOuterShim({
        mode: HAS_QUID ? 'quidditch' : 'pure',
        baseHref,
        shareToken: MODE === 'quidditch' ? shareToken : '',
        socketUrl,
        campus: campusOverride || '',
        initialHash: hashOverride || ''
      });
      return cachedRawCampusHtml.slice(0, headPos + 6) + shim + cachedRawCampusHtml.slice(headPos + 6);
    }

    let initialSrcdoc = '';
    let workerCodeText = '';
    let stageMode = useFastSky ? 'fast-sky' : 'full-campus';
    let revoked = false;
    const initialCampus = qs.get('campus') === 'changning' ? 'changning' : '';

    try {
      if (useFastSky) {
        const fastTasks = [skyMeta, ...(workerMeta ? [workerMeta] : [])];
        const fastParts = await downloadTasks(fastTasks, '正在加载松江魁地奇三维飞行赛场（首次加载后自动缓存，下次秒开）……');
        setProgress(92, '正在初始化松江魁地奇三维飞行赛场与联机引擎……', '即将进入');
        const skyRawHtml = await gunzipToText([fastParts[0]]);
        if (workerMeta) {
          workerCodeText = await gunzipToText([fastParts[1]]);
        }
        fastParts.length = 0;
        initialSrcdoc = patchSkyHtml(skyRawHtml, {
          baseHref: currentCleanHref(),
          shareToken: MODE === 'quidditch' ? shareToken : '',
          socketUrl,
          initialHash
        });
      } else {
        const allTasks = [...sharedMeta, tplMeta, ...(workerMeta ? [workerMeta] : [])];
        const results = await downloadTasks(allTasks, '正在加载三维校园与贴图资源（首次加载后自动缓存，下次秒开）……');
        if (workerMeta) {
          workerCodeText = await gunzipToText([results.pop()]);
        }
        initialSrcdoc = await buildFullCampusSrcdoc(results, currentCleanHref(), initialCampus, initialHash);
      }
    } catch (err) {
      showBlocked('三维场景加载未完成', String((err && err.message) || '网络中断，部分资源未下载完成，已下载的分片已保存在本机，点击重试即可继续。'), [
        { label: '继续加载', act: 'reload' },
        ...(MODE === 'pure' ? [{ label: '返回首页', href: '/', ghost: true }] : [])
      ]);
      return;
    }

    let mpEngine = null;
    let watchTimer = 0;
    let upgradePillEl = null;
    let skyOverlayOpen = false;

    const syncBackPill = () => {
      if (!backEl) return;
      const inSky = stageMode === 'fast-sky' || skyOverlayOpen || /^#sky/i.test(location.hash || '');
      backEl.hidden = inSky || revoked;
    };

    const showQuidditchUpgradePill = () => {
      if (upgradePillEl || revoked) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cp-pill';
      btn.style.cssText = 'left:auto;right:18px;bottom:18px;cursor:pointer;background:rgba(25,104,69,.9);border-color:rgba(255,225,168,.55)';
      btn.textContent = '✨ 老师已开放魁地奇游戏 · 点此刷新进入';
      btn.onclick = () => location.reload();
      document.body.appendChild(btn);
      upgradePillEl = btn;
    };

    const revokeNow = (reason) => {
      revoked = true;
      clearInterval(watchTimer);
      if (upgradePillEl) { upgradePillEl.remove(); upgradePillEl = null; }
      cachedRawCampusHtml = '';
      if (mpEngine) { mpEngine.destroy(); mpEngine = null; }
      if (stageEl) {
        stageEl.removeAttribute('srcdoc');
        stageEl.src = 'about:blank';
        stageEl.hidden = true;
      }
      if (backEl) backEl.hidden = true;
      if (reason === 'student_closed' || reason === 'closed') {
        showBlocked(
          '老师已关闭学生端数字校园',
          '老师目前已将数字校园从学生课程页面隐藏，当前会话已安全关闭。',
          [{ label: '返回我的课堂', href: '/' }]
        );
        return;
      }
      if (reason === 'quidditch_closed' || reason === 'student_changed') {
        const sidParam = qs.get('sid') ? '?sid=' + encodeURIComponent(qs.get('sid')) : '';
        showBlocked(
          '老师已关闭数字校园中的魁地奇游戏',
          '魁地奇飞行赛与联机已安全断开，您可以切换到松江与长宁双校区纯校园版继续漫游。',
          [
            { label: '切换纯校园版继续漫游', href: '/campus/' + sidParam },
            { label: '返回我的课堂', href: '/', ghost: true }
          ]
        );
        return;
      }
      const rotated = reason === 'rotated' || reason === 'invalid';
      showBlocked(
        rotated ? '分享链接已被老师更换' : '老师已停止本次分享',
        rotated ? '原分享链接已立即失效，正在进行的联机已断开。如需继续游玩，请联系老师获取新链接。' : '本次魁地奇对外分享已关闭，正在进行的联机已安全断开。',
        []
      );
    };

    const initialRev = MODE === 'quidditch' ? (Number(openRes.share_rev) || 1) : (Number(openRes.student_rev) || 1);
    if (HAS_QUID && !socketUrl) {
      mpEngine = createMultiplayerEngine({
        api,
        shareToken: EFFECTIVE_TOKEN,
        workerCodeText,
        initialShareRev: initialRev,
        initialKickRev: Number(openRes.kick_rev) || 1,
        onRevoked: revokeNow
      });
    } else if (HAS_QUID) {
      // 使用自定义外部 wss:// 服务器时，同样保留 18 秒分享／学生开关熔断心跳守护
      watchTimer = setInterval(async () => {
        try {
          const hb = one(await api.rpc('ck_campus_quidditch_heartbeat', {
            p_token: EFFECTIVE_TOKEN,
            p_share_rev: initialRev,
            p_kick_rev: Number(openRes.kick_rev) || 1
          }));
          if (hb.status === 'revoked') {
            clearInterval(watchTimer);
            revokeNow(hb.reason || (MODE === 'quidditch' ? 'stopped' : 'student_closed'));
          }
        } catch (_) {}
      }, 18000);
    } else if (MODE === 'pure' && !openRes.is_teacher) {
      // 纯校园学生模式：25 秒轻量状态检测——老师关闭学生端校园时及时退场，开启魁地奇时温和提示可刷新体验
      watchTimer = setInterval(async () => {
        if (revoked) return;
        try {
          const hb = one(await api.rpc('ck_campus_student_heartbeat', { p_student_rev: initialRev }));
          if (hb.status === 'closed') {
            revokeNow('student_closed');
          } else if (hb.status === 'mode_changed' && hb.student_quidditch) {
            showQuidditchUpgradePill();
          }
        } catch (_) {}
      }, 25000);
    }

    // 严格白名单校验来自沙箱 iframe 的受限通信（仅允许剪贴板受控写入、哈希同步、返回校园与定长联机帧）
    window.addEventListener('message', (ev) => {
      if (revoked) return;
      const d = ev.data;
      if (!d || typeof d !== 'object') return;

      // 从秒开魁地奇赛场点击「返回校园」时，按需流式加载并无缝切入完整松江三维校园
      if (d.type === 'sj-flight-exit' && stageMode === 'fast-sky' && stageEl && ev.source === stageEl.contentWindow) {
        stageMode = 'loading-campus';
        try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
        if (shellEl) shellEl.classList.remove('is-done');
        setProgress(10, '正在进入松江与长宁双校区三维实景……', '按需加载校园模型');
        (async () => {
          try {
            const nextSrcdoc = await buildFullCampusSrcdoc(null, currentCleanHref(), '', '');
            if (revoked) return;
            stageMode = 'full-campus';
            setProgress(98, '正在启动三维校园画布……', '完成');
            stageEl.onload = () => {
              setProgress(100, '已进入校园', '100%');
              if (shellEl) shellEl.classList.add('is-done');
              syncBackPill();
              try { stageEl.focus(); } catch (_) {}
            };
            stageEl.srcdoc = nextSrcdoc;
          } catch (err) {
            stageMode = 'fast-sky';
            showBlocked('返回三维校园失败', String((err && err.message) || '校园资源加载中断，请刷新重试。'), [{ label: '刷新重试', act: 'reload' }]);
          }
        })();
        return;
      }

      if (typeof d.__cp !== 'string') return;
      if (d.__cp === 'switch-campus' && stageMode === 'full-campus' && stageEl && ev.source === stageEl.contentWindow) {
        const nextCampus = d.campus === 'changning' ? 'changning' : '';
        try {
          const u = new URL(location.href);
          if (nextCampus) u.searchParams.set('campus', 'changning');
          else u.searchParams.delete('campus');
          u.hash = '';
          history.replaceState(null, '', u.pathname + u.search);
        } catch (_) {}
        (async () => {
          try {
            const nextSrcdoc = await buildFullCampusSrcdoc(null, currentCleanHref(), nextCampus, '');
            if (revoked) return;
            stageEl.onload = () => {
              if (shellEl) shellEl.classList.add('is-done');
              syncBackPill();
              try { stageEl.focus(); } catch (_) {}
            };
            stageEl.srcdoc = nextSrcdoc;
          } catch (_) {}
        })();
        return;
      }
      if (d.__cp === 'clip-write') {
        const text = String(d.text || '').slice(0, 360);
        if (!text.startsWith(location.origin + '/campus/')) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
        return;
      }
      if (d.__cp === 'sky-state') {
        skyOverlayOpen = Boolean(d.open);
        syncBackPill();
        return;
      }
      if (d.__cp === 'sync-top-hash') {
        const h = String(d.hash || '');
        if ((h === '' || /^#[A-Za-z0-9_-]{1,36}$/.test(h)) && location.hash !== h) {
          try { history.replaceState(null, '', location.pathname + location.search + h); } catch (_) {}
        }
        syncBackPill();
        return;
      }
      if (mpEngine && (d.__cp === 'ws-open' || d.__cp === 'ws-send' || d.__cp === 'ws-close')) {
        mpEngine.handleMessage(ev.source, d);
      }
    });

    window.addEventListener('hashchange', () => {
      syncBackPill();
      if (stageMode === 'full-campus' && stageEl && stageEl.contentWindow) {
        try { stageEl.contentWindow.postMessage({ __cp: 'outer-hash', hash: location.hash || '' }, '*'); } catch (_) {}
      }
    });

    setProgress(98, '正在启动三维渲染画布……', '完成');
    if (window.ClassLiveSandboxGL && typeof window.ClassLiveSandboxGL.sealHostWindow === 'function') {
      window.ClassLiveSandboxGL.sealHostWindow();
    }
    stageEl.hidden = false;
    void stageEl.offsetWidth;
    stageEl.onload = () => {
      setProgress(100, '已进入校园', '100%');
      if (shellEl) shellEl.classList.add('is-done');
      syncBackPill();
      try { stageEl.focus(); } catch (_) {}
    };
    stageEl.srcdoc = initialSrcdoc;
    initialSrcdoc = '';
  }

  boot();
})();
