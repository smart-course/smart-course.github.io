/* 云间灵田 · 灵宠成长四态图（阶段 363，tools/pet_art.py 生成，不要手改）：图在 pet-art/<编号>-<1..4>.webp，同一只的四张画布一样大、底部居中；
 * 桂影兔结缘以前只用剪影 rabbit-<1..4>-shadow.webp。v 是全部图片的校验值，换图后地址跟着变，浏览器不会继续用旧图。 */
(function (global) {
  'use strict';
  const v = '117ff64d26', sizes = {"cloudfox-1":[491,560],"cloudfox-2":[491,560],"cloudfox-3":[491,560],"cloudfox-4":[491,560],"moonhare-1":[438,560],"moonhare-2":[438,560],"moonhare-3":[438,560],"moonhare-4":[438,560],"tiger-1":[576,560],"tiger-2":[576,560],"tiger-3":[576,560],"tiger-4":[576,560],"deer-1":[406,560],"deer-2":[406,560],"deer-3":[406,560],"deer-4":[406,560],"sproutdeer-1":[416,560],"sproutdeer-2":[416,560],"sproutdeer-3":[416,560],"sproutdeer-4":[416,560],"dragon-1":[505,560],"dragon-2":[505,560],"dragon-3":[505,560],"dragon-4":[505,560],"rabbit-1":[412,560],"rabbit-1-shadow":[412,560],"rabbit-2":[412,560],"rabbit-2-shadow":[412,560],"rabbit-3":[412,560],"rabbit-3-shadow":[412,560],"rabbit-4":[412,560],"rabbit-4-shadow":[412,560]};
  const me = global.document && global.document.currentScript && global.document.currentScript.src;   // 按本文件自己的位置找图（游戏页、演示页都对）
  const base = me ? new URL('./', me).href : new URL('pet-art/', (global.document && global.document.baseURI) || './').href;
  function url(speciesId, stage, shadow) { const key = speciesId + '-' + Math.max(1, Math.min(4, Number(stage) || 1)) + (shadow ? '-shadow' : ''); return sizes[key] ? base + key + '.webp?v=' + v : ''; }
  function size(speciesId, stage, shadow) { return sizes[speciesId + '-' + Math.max(1, Math.min(4, Number(stage) || 1)) + (shadow ? '-shadow' : '')] || null; }
  global.SpiritPetArt = Object.freeze({ v, url, size, hidden: Object.freeze(['rabbit']) });
})(typeof window !== 'undefined' ? window : globalThis);
