/* Portable v158 production loader. No build system, CDN or demo pages required. */
(function (global) {
  'use strict';
  if (global.SpiritPetsBundle) return;
  const source = global.document?.currentScript?.src;
  const defaultBase = source ? new URL('./', source).href : './public/lingpets/';
  const scripts = new Map(), styles = new Map();
  let pending = null, loaded = null, chosenBase = '';
  function baseURL(value) {
    const url = new URL(value || defaultBase, global.document?.baseURI || global.location?.href);
    if (!/^https?:$/.test(url.protocol)) throw new Error('请通过 HTTP 或 HTTPS 打开灵宠补充包；不能直接双击 file:// 页面。');
    url.search = ''; url.hash = '';
    if (!url.pathname.endsWith('/')) url.pathname += '/';
    return url.href;
  }
  function resource(base, file) {
    if (typeof file !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_./-]*$/.test(file) || file.split('/').includes('..')) throw new Error('灵宠资源清单路径无效。');
    const url = new URL(file, base);
    if (!url.href.startsWith(base)) throw new Error('灵宠资源必须位于指定资源目录内。');
    return url.href;
  }
  function sameEngine() {
    if (global.THREE && String(global.THREE.REVISION) !== '160') throw new Error('灵宠模块需要 Three.js r160。当前页面已有其他版本，请使用独立 iframe 或让宿主统一到 r160；本模块不会覆盖它。');
    if (global.FocusGLTF && String(global.FocusGLTF.revision) !== '160') throw new Error('当前页面的 GLTF 加载器版本不兼容，不能混用。');
  }
  function append(kind, url, nonce) {
    const cache = kind === 'script' ? scripts : styles;
    if (cache.has(url)) return cache.get(url);
    const promise = new Promise((resolve, reject) => {
      const node = document.createElement(kind === 'script' ? 'script' : 'link');
      let timer;
      if (kind === 'script') { node.src = url; node.async = false; }
      else { node.rel = 'stylesheet'; node.href = url; }
      if (nonce) node.nonce = nonce;
      node.dataset.lingpetsBundle = '158';
      node.onload = () => { clearTimeout(timer); resolve(); };
      node.onerror = () => { clearTimeout(timer); node.remove(); cache.delete(url); reject(new Error('灵宠资源加载失败，可重试：' + url)); };
      timer = setTimeout(() => { node.onload = node.onerror = null; node.remove(); cache.delete(url); reject(new Error('灵宠资源加载超时，可重试：' + url)); }, 30000);
      document.head.appendChild(node);
    });
    cache.set(url, promise);
    return promise;
  }
  function validate(manifest) {
    if (manifest.release !== 158 || String(manifest.threeRevision) !== '160' || !Array.isArray(manifest.scripts) || !Array.isArray(manifest.styles)) throw new Error('灵宠补充包版本或资源清单不匹配。');
    for (const check of manifest.runtimeChecks || []) {
      const value = check.property ? global[check.global]?.[check.property] : global[check.global];
      if (check.expected === undefined ? !value : String(value) !== String(check.expected)) throw new Error('灵宠模块未正确载入：' + check.global + (check.property ? '.' + check.property : ''));
    }
  }
  async function load(options = {}) {
    const base = baseURL(options.baseURL);
    sameEngine();
    if (chosenBase && chosenBase !== base) throw new Error('同一页面只加载一份灵宠资源目录。更换版本或目录请重新加载页面。');
    if (loaded) return loaded;
    if (pending) return pending;
    chosenBase = base;
    pending = (async () => {
      const response = await fetch(resource(base, 'runtime-manifest.json'), {credentials:'same-origin', cache:'no-cache'});
      if (!response.ok) throw new Error('灵宠资源清单读取失败（HTTP ' + response.status + '）。');
      const manifest = await response.json();
      if (manifest.release !== 158 || !Array.isArray(manifest.scripts) || !Array.isArray(manifest.styles)) throw new Error('灵宠资源清单格式不正确。');
      // 智慧课堂（阶段 363，2026-12-03 用户：“现在进入灵宠要等半天，你能想办法优化一下吗？”）：原来 45 个脚本一个接一个地下载
      // （前一个下完、执行完才开始请求下一个），网速慢时要等很久。改成样式表和脚本一起、所有脚本同时下载：
      // 动态插入的 <script async=false> 由浏览器并行下载、按插入顺序执行，依赖顺序不变。宿主已有 r160 的 Three 和 GLTF 加载器时照旧跳过
      sameEngine();
      const scripts = manifest.scripts.filter(file => !(file === 'vendor/three.min.js' && global.THREE) &&
        !(file === 'vendor/three-gltf-r160.min.js' && global.FocusGLTF?.GLTFLoader && String(global.FocusGLTF.revision) === '160'));
      await Promise.all([...manifest.styles.map(file => append('style', resource(base, file), options.nonce)),
        ...scripts.map(file => append('script', resource(base, file), options.nonce))]);
      sameEngine();
      validate(manifest);
      loaded = Object.freeze({release:158, baseURL:base, assetBase:resource(base, 'pets/assets/'), THREE:global.THREE, manifest});
      return loaded;
    })();
    try { return await pending; }
    finally { pending = null; }
  }
  global.SpiritPetsBundle = Object.freeze({release:158, load, getStatus:() => ({ready:!!loaded, loading:!!pending, baseURL:chosenBase || null})});
})(typeof window !== 'undefined' ? window : globalThis);
