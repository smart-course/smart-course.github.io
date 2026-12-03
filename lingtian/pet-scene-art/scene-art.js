/* 云间灵田 · 灵契场景美术（阶段 363，tools/pet_scene_art.py 从老师交回的美术包生成，不要手改）：
 * bg＝每一关的背景（16:9），guard＝论道关的守关者（透明底）；有哪张用哪张，没有的那一关由 pet-scenes.js 用水墨画法画。 */
(function (global) {
  'use strict';
  const v = 'f59da2647f', items = {"bg":{"deer-1":[1600,900],"deer-2":[1600,900],"deer-3":[1600,900],"deer-4":[1600,900],"cloudfox-1":[1600,900],"cloudfox-2":[1600,900],"cloudfox-3":[1600,900],"cloudfox-4":[1600,900],"tiger-1":[1600,900],"tiger-2":[1600,900],"tiger-3":[1600,900],"tiger-4":[1600,900],"moonhare-1":[1600,900],"moonhare-2":[1600,900],"moonhare-3":[1600,900],"moonhare-4":[1600,900],"sproutdeer-1":[1600,900],"sproutdeer-2":[1600,900],"sproutdeer-3":[1600,900],"sproutdeer-4":[1600,900],"dragon-1":[1600,900],"dragon-2":[1600,900],"dragon-3":[1600,900],"dragon-4":[1600,900],"rabbit-1":[1600,900],"rabbit-2":[1600,900],"rabbit-3":[1600,900],"rabbit-4":[1600,900]},"guard":{"crane":[384,640],"owl":[410,640],"thunder-tiger":[653,640],"fire-luan":[576,640],"rock-spirit":[553,640],"moss-qilin":[619,640],"coral-crab":[720,640],"silver-ray":[911,640],"moon-rabbit":[462,640]}};
  const me = global.document && global.document.currentScript && global.document.currentScript.src;
  const base = me ? new URL('./', me).href : new URL('pet-scene-art/', (global.document && global.document.baseURI) || './').href;
  const has = (kind, key) => !!(items[kind] && items[kind][key]);
  const url = (kind, key) => has(kind, key) ? base + kind + '/' + key + '.webp?v=' + v : '';
  global.SpiritPetSceneArt = Object.freeze({ v, has, url, size: (kind, key) => (items[kind] && items[kind][key]) || null });
})(typeof window !== 'undefined' ? window : globalThis);
