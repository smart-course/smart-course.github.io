/* Stable game-facing API: natural locomotion and retained expressive clips. */
(function (global) {
  'use strict';
  global.SpiritPetMotion = Object.freeze({
    version:121,
    canAnimate:model => !!global.SpiritPetFinalMotion?.supports(model),
    create:(model, options) => global.SpiritPetFinalMotion?.create(model, options) || null,
    get:model => global.SpiritPetFinalMotion?.get(model) || null,
    dispose:model => global.SpiritPetFinalMotion?.dispose(model)
  });
})(typeof window !== 'undefined' ? window : globalThis);
