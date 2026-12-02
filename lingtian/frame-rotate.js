/* 云间灵田 · 手机“旋转画面”的横屏：游戏这一边（2026-12-02 用户：“手机上点击截图中的按钮，就进入横屏模式”）。
 * 苹果手机、微信里的网页不让网页自己把屏幕横过来时，游戏被 landscape.html 放进一个转了 90 度的框里（地址带 framed=1）。
 * 这里只在那种情况下起作用，做三件事：
 *   一、和外面那一页对话：右上角的按钮切换“横屏／竖屏”、返回课程页面；外面告诉这里现在转没转；
 *   二、打字时请外面先转回竖屏（系统键盘不会跟着画面转），打完再转回去；
 *   三、画面转着的时候，手指滑动由这里自己滚（转了 90 度以后，苹果手机自带的滑动方向对不上、滑不动——课程页面的“旋转画面”也是这样做的）。
 * 不在框里时（平常打开、电脑、真的横屏）只留下一个什么都不做的 LingtianFrame，别的都不执行。 */
(function (global) {
  'use strict';
  var document = global.document, framed = false;
  try {
    framed = global.parent !== global && new URLSearchParams(global.location.search).get('framed') === '1' && global.parent.location.origin === global.location.origin;
  } catch (_) { framed = false; }
  function post(data) {
    if (!framed) return;
    try { data.lingtianFrame = 1; global.parent.postMessage(data, global.location.origin); } catch (_) { /* 外面那一页不在了 */ }
  }
  /** 让外面那一页进全屏。浏览器只在手指点按的那一下里才同意，所以由这里（点的是框里的按钮，两页同源）同步替它去要；
   *  没要到（浏览器不支持、不同意）时什么也不发生，外面那一页会请同学再点一下。苹果手机的浏览器没有全屏，只转画面 */
  function requestShellFullscreen() {
    try {
      var doc = global.parent.document, root = doc.documentElement;
      if (doc.fullscreenElement || doc.webkitFullscreenElement || doc.webkitCurrentFullScreenElement) return;
      var request = root.requestFullscreen || root.webkitRequestFullscreen || root.webkitRequestFullScreen;
      if (typeof request !== 'function') return;
      var result = request.call(root);
      if (result && typeof result.then === 'function') result.then(function () {}, function () { /* 没同意 */ });
    } catch (_) { /* 没同意 */ }
  }
  var api = global.LingtianFrame = {
    framed: framed, rotated: false, want: false,
    // 右上角的按钮：横屏（同时全屏）⇄ 竖屏
    toggle: function () { if (framed && !api.want) requestShellFullscreen(); post({ toggle: true }); },
    close: function () { post({ close: true }); }
  };
  if (!framed) return;

  // ---------- 一、外面那一页告诉这里：现在转没转 ----------
  global.addEventListener('message', function (event) {
    var data = event.data;
    if (event.origin !== global.location.origin || event.source !== global.parent || !data || data.lingtianShell !== 1) return;
    var next = !!data.rotated, wanted = !!data.want, changed = next !== api.rotated || wanted !== api.want || !api.known;
    api.rotated = next; api.want = wanted; api.known = true;
    document.documentElement.setAttribute('data-frame-rotated', String(next));
    if (!next) stopGlide();
    if (changed) { try { global.dispatchEvent(new CustomEvent('lingtian-frame-state', { detail: { rotated: next } })); } catch (_) { /* 很旧的浏览器 */ } }
  });

  // ---------- 二、打字时先转回竖屏 ----------
  function typingField(element) {
    if (!element || element.nodeType !== 1) return false;
    if (element.isContentEditable || element.tagName === 'TEXTAREA') return true;
    return element.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|reset|color|file|image|hidden)$/i.test(element.type || 'text') && !element.readOnly;
  }
  var typingTimer = 0, typingNow = false;
  function setTyping(value) {
    if (value === typingNow) return;
    typingNow = value; post({ typing: value });
  }
  document.addEventListener('focusin', function (event) {
    if (!typingField(event.target)) return;
    global.clearTimeout(typingTimer); setTyping(true);
  }, true);
  document.addEventListener('focusout', function (event) {
    if (!typingField(event.target)) return;
    // 页面重画时输入框会先失去焦点再拿回来：等一下再看，真的不在输入框里了才转回横屏
    global.clearTimeout(typingTimer);
    typingTimer = global.setTimeout(function () { if (!typingField(document.activeElement)) setTyping(false); }, 400);
  }, true);

  // ---------- 三、画面转着的时候，手指滑动自己滚 ----------
  var touch = null, glideFrame = 0;
  function stopGlide() { if (glideFrame) { global.cancelAnimationFrame(glideFrame); glideFrame = 0; } }
  function room(node, axis) { return axis === 'y' ? node.scrollHeight - node.clientHeight : node.scrollWidth - node.clientWidth; }
  function position(node, axis) { return axis === 'y' ? node.scrollTop : node.scrollLeft; }
  function scrollBy(node, axis, amount) { if (axis === 'y') node.scrollTop -= amount; else node.scrollLeft -= amount; }
  /** 从手指按下的那个元素往外找：这个方向上还能滚的那一层。三维场景（canvas）、滑杆、自己处理手势的元素不管 */
  function findScroller(start, axis, moved) {
    var fallback = null;
    for (var node = start; node && node.nodeType === 1; node = node.parentElement) {
      if (node.tagName === 'CANVAS' || (node.tagName === 'INPUT' && node.type === 'range')) return null;
      var style = global.getComputedStyle(node);
      if (style.touchAction === 'none') return null;
      var root = node === document.documentElement || node === document.body;
      var overflow = axis === 'y' ? style.overflowY : style.overflowX;
      if (!root && overflow !== 'auto' && overflow !== 'scroll') continue;
      if (root) node = document.scrollingElement || document.documentElement;
      var space = room(node, axis);
      if (space > 1) {
        var at = position(node, axis);
        // 手指往下（右）是把内容往回拉：已经在最前面就交给外层；反过来已经到底也交给外层
        if (!((moved > 0 && at <= 0) || (moved < 0 && at >= space - 1))) return node;
        if (!fallback) fallback = node;
      }
      if (root) break;
    }
    return fallback;
  }
  document.addEventListener('touchstart', function (event) {
    stopGlide();
    if (!api.rotated || event.touches.length !== 1) { touch = null; return; }
    var point = event.touches[0];
    touch = { startX: point.clientX, startY: point.clientY, x: point.clientX, y: point.clientY, time: event.timeStamp, target: event.target, decided: false, scroller: null, axis: '', speed: 0, dragged: false };
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (event) {
    if (!touch || !api.rotated) return;
    if (event.touches.length !== 1) { touch = null; return; }
    var point = event.touches[0], dx = point.clientX - touch.x, dy = point.clientY - touch.y;
    if (!touch.decided) {
      var totalX = point.clientX - touch.startX, totalY = point.clientY - touch.startY;
      if (Math.abs(totalX) < 7 && Math.abs(totalY) < 7) return;
      touch.decided = true;
      touch.axis = Math.abs(totalY) >= Math.abs(totalX) ? 'y' : 'x';
      touch.scroller = findScroller(touch.target, touch.axis, touch.axis === 'y' ? totalY : totalX);
      dx = totalX; dy = totalY;
    }
    if (!touch.scroller) return;
    if (event.cancelable) event.preventDefault();
    var amount = touch.axis === 'y' ? dy : dx, elapsed = Math.max(1, event.timeStamp - touch.time);
    scrollBy(touch.scroller, touch.axis, amount);
    touch.speed = touch.speed * 0.6 + (amount / elapsed) * 0.4;   // 像素每毫秒，取近几次的平均
    touch.x = point.clientX; touch.y = point.clientY; touch.time = event.timeStamp; touch.dragged = true;
  }, { capture: true, passive: false });
  function release(event) {
    var last = touch; touch = null;
    if (!last || !last.scroller || !last.dragged) return;
    if (event.cancelable) event.preventDefault();   // 滑动之后不算一次点击
    var node = last.scroller, axis = last.axis, speed = Math.max(-3, Math.min(3, last.speed)), before = global.performance.now();
    if (Math.abs(speed) < 0.05 || event.timeStamp - last.time > 120) return;
    // 松手以后顺着再滑一小段，慢慢停下
    var step = function (now) {
      var elapsed = Math.min(40, now - before); before = now;
      var at = position(node, axis);
      scrollBy(node, axis, speed * elapsed);
      speed *= Math.pow(0.95, elapsed / 16);
      glideFrame = Math.abs(speed) < 0.02 || position(node, axis) === at ? 0 : global.requestAnimationFrame(step);
    };
    glideFrame = global.requestAnimationFrame(step);
  }
  document.addEventListener('touchend', release, { capture: true, passive: false });
  document.addEventListener('touchcancel', function () { touch = null; }, { capture: true, passive: true });
  // 测试页用：直接用合成的手指事件核对滚动（见 test 说明）；平常不会用到
  api._findScroller = findScroller;

  post({ ready: true });
})(window);
