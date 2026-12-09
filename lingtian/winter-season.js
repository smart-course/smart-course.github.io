/* 云间灵田 · 冬日限定的时间窗口（阶段 380，2026-12-09）。网页和云函数共用。
 * 老师 12-09 的要求：洞天增加一些每年 12 月限定的冬日小景，灵宠可以戴一顶帽子；每年只在 12 月出售和显示，其余月份不出售也不显示。
 * 这一类统一叫“冬日限定”。
 * 窗口：每年北京时间 12 月 1 日 0:00 到 12 月 31 日 24:00。窗口里才出售、才显示；其余月份不出售，已经有的也不显示（东西保留，来年 12 月自动再出现）。
 * 卖不卖由云函数按服务器时间判定（pets/pet-service.ts、game.js 在云函数里用的时钟；测试时钟见 server/src/calendar-clock.ts）；
 * 网页按后台给的时间显示（灵宠快照 ext.winter、灵田引擎用的是按后台时间校准过的钟），不看学生设备上的时间。 */
(function (global) {
  'use strict';
  const BEIJING = 8 * 3600000, DAY = 86400000;
  /** ms 这一刻的冬日限定情况：open 在不在窗口里；startsAt／endsAt 这一年窗口的起止（毫秒）；daysLeft 还剩几天（含今天，最后一天是 1）；nextOpensAt 下一次开始 */
  function info(ms) {
    const now = Number.isFinite(ms) ? ms : Date.now(), d = new Date(now + BEIJING), year = d.getUTCFullYear(), month = d.getUTCMonth();
    const startsAt = Date.UTC(year, 11, 1) - BEIJING, endsAt = Date.UTC(year + 1, 0, 1) - BEIJING, open = month === 11;
    const today = Date.UTC(year, month, d.getUTCDate()) - BEIJING;
    return { open, year, startsAt, endsAt, daysLeft: open ? Math.round((endsAt - today) / DAY) : 0, nextOpensAt: open ? startsAt : now < startsAt ? startsAt : Date.UTC(year + 1, 11, 1) - BEIJING, label: '冬日限定' };
  }
  const isOpen = ms => info(ms).open;
  /** 给界面的一句话：12 月里“冬日限定 · 还剩 N 天”（最后一天“今天是最后一天”） */
  const tag = ms => { const w = info(ms); return w.open ? (w.daysLeft <= 1 ? '冬日限定 · 今天是最后一天' : '冬日限定 · 还剩 ' + w.daysLeft + ' 天') : '冬日限定 · 每年 12 月'; };
  global.SpiritWinter = Object.freeze({ info, isOpen, tag, LABEL: '冬日限定' });
})(typeof window !== 'undefined' ? window : globalThis);
