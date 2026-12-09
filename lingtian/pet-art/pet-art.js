/* 云间灵田 · 灵宠成长四态图（阶段 363，tools/pet_art.py 生成，不要手改）：图在 pet-art/<编号>-<1..4>.webp，同一只的四张画布一样大、底部居中；
 * 桂影兔结缘以前只用剪影 rabbit-<1..4>-shadow.webp。v 是全部图片的校验值，换图后地址跟着变，浏览器不会继续用旧图。
 * boxes（阶段 372）：每张图“头和身子”的框（画布像素；上到头顶含耳朵犄角，下到脚底，不含尾巴、翅膀、飘带、特效和玉台），圆形头像按它取景，见 place()。 */
(function (global) {
  'use strict';
  const v = '117ff64d26', sizes = {"cloudfox-1":[491,560],"cloudfox-2":[491,560],"cloudfox-3":[491,560],"cloudfox-4":[491,560],"moonhare-1":[438,560],"moonhare-2":[438,560],"moonhare-3":[438,560],"moonhare-4":[438,560],"tiger-1":[576,560],"tiger-2":[576,560],"tiger-3":[576,560],"tiger-4":[576,560],"deer-1":[406,560],"deer-2":[406,560],"deer-3":[406,560],"deer-4":[406,560],"sproutdeer-1":[416,560],"sproutdeer-2":[416,560],"sproutdeer-3":[416,560],"sproutdeer-4":[416,560],"dragon-1":[505,560],"dragon-2":[505,560],"dragon-3":[505,560],"dragon-4":[505,560],"rabbit-1":[412,560],"rabbit-1-shadow":[412,560],"rabbit-2":[412,560],"rabbit-2-shadow":[412,560],"rabbit-3":[412,560],"rabbit-3-shadow":[412,560],"rabbit-4":[412,560],"rabbit-4-shadow":[412,560]};
  const boxes = {"cloudfox-1":[113,155,332,495],"cloudfox-2":[65,160,332,495],"cloudfox-3":[80,122,335,505],"cloudfox-4":[88,118,335,505],"moonhare-1":[148,188,272,498],"moonhare-2":[140,120,245,498],"moonhare-3":[185,95,292,420],"moonhare-4":[185,95,292,420],"tiger-1":[155,125,400,500],"tiger-2":[95,92,445,500],"tiger-3":[55,40,450,505],"tiger-4":[88,40,480,500],"deer-1":[115,88,352,498],"deer-2":[108,50,362,497],"deer-3":[82,10,335,500],"deer-4":[75,10,330,495],"sproutdeer-1":[105,215,310,505],"sproutdeer-2":[100,130,302,490],"sproutdeer-3":[78,33,312,500],"sproutdeer-4":[105,10,310,485],"dragon-1":[145,195,322,498],"dragon-2":[125,88,322,500],"dragon-3":[68,12,330,500],"dragon-4":[68,12,330,500],"rabbit-1":[95,150,325,500],"rabbit-2":[98,45,300,500],"rabbit-3":[62,30,265,512],"rabbit-4":[62,30,265,510]}, FILL = 0.72, FILL_W = 0.8;
  const me = global.document && global.document.currentScript && global.document.currentScript.src;   // 按本文件自己的位置找图（游戏页、演示页都对）
  const base = me ? new URL('./', me).href : new URL('pet-art/', (global.document && global.document.baseURI) || './').href;
  const keyOf = (speciesId, stage) => speciesId + '-' + Math.max(1, Math.min(4, Number(stage) || 1));
  function url(speciesId, stage, shadow) { const key = keyOf(speciesId, stage) + (shadow ? '-shadow' : ''); return sizes[key] ? base + key + '.webp?v=' + v : ''; }
  function size(speciesId, stage, shadow) { return sizes[keyOf(speciesId, stage) + (shadow ? '-shadow' : '')] || null; }
  /** 头像取景（阶段 372）：把这一态的图放进宽高比 aspect（默认 1＝圆形头像）的取景框里，头和身子的框居中，框高占 fill（默认 FILL）、框宽最多占 FILL_W。
   *  返回图片相对取景框的 left、top、width、height（百分比，图片要绝对定位）；剪影和真图同一张画布，用同一个框。没有框的返回 null（照原来的排法） */
  function place(speciesId, stage, aspect, fill) {
    const key = keyOf(speciesId, stage), b = boxes[key], s = sizes[key];
    if (!b || !s) return null;
    const a = aspect > 0 ? aspect : 1, f = fill > 0 ? fill : FILL, k = Math.min(f / (b[3] - b[1]), FILL_W * a / (b[2] - b[0]));
    const r = n => Math.round(n * 100) / 100;
    return { left: r((a / 2 - (b[0] + b[2]) / 2 * k) / a * 100), top: r((0.5 - (b[1] + b[3]) / 2 * k) * 100), width: r(s[0] * k / a * 100), height: r(s[1] * k * 100) };
  }
  global.SpiritPetArt = Object.freeze({ v, url, size, place, hidden: Object.freeze(['rabbit']) });
})(typeof window !== 'undefined' ? window : globalThis);
