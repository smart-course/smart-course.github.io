/* 星夜圣诞树（2026-12-24 阶段 431 调整）：已按老师要求取消向学生端发放礼盒及乾坤袋入口，链接仅保留在教师工作台“工具与资料”板块中。 */
(function (global) {
  'use strict';
  global.SpiritStarTreeGift = {
    pending: false,
    shown: false,
    info: function () { return { open: false, daysLeft: 0, href: '' }; },
    offer: function () { return false; },
    bagItemMarkup: function () { return ''; },
    close: function () {},
  };
})(typeof window !== 'undefined' ? window : globalThis);
