/* Daily familiar naps: a deterministic presentation schedule, not a saved stat.
 * Stable adoption identity + Shanghai civil date keep reloads and devices in
 * agreement. Manual rest, wake-up interactions and home navigation stay with
 * the host; this module never writes a pet record or changes its rewards. */
(function (global) {
  'use strict';
  const MINUTE = 60000, DAY = 1440 * MINUTE, OFFSET = 480 * MINUTE;
  const NAPS = 6, BLOCK_MINUTES = 240, TOTAL_SLEEP_MS = 360 * MINUTE;
  const MAX_CLOCK = 8640000000000000 - 2 * DAY - OFFSET;
  const cache = new Map(), CACHE_LIMIT = 64;
  const identifier = value => typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,180}$/.test(value);

  function identity(pet) {
    if (!pet || typeof pet !== 'object' || Array.isArray(pet)
      || !identifier(pet.id || pet.speciesId)
      || pet.id !== undefined && !identifier(pet.id)
      || pet.speciesId !== undefined && !identifier(pet.speciesId)
      || !Number.isSafeInteger(pet.adoptedAt) || pet.adoptedAt < 0 || pet.adoptedAt > MAX_CLOCK) return null;
    return (pet.speciesId || pet.id) + ':' + (pet.id || pet.speciesId) + ':' + pet.adoptedAt;
  }
  function hash(value) {
    let state = 2166136261;
    for (let index = 0; index < value.length; index++) state = Math.imul(state ^ value.charCodeAt(index), 16777619);
    return state >>> 0;
  }
  function random(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6D2B79F5) >>> 0;
      let value = state;
      value = Math.imul(value ^ value >>> 15, value | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }
  function invalid(reason) {
    return Object.freeze({ version: 2, timezone: 'Asia/Shanghai', valid: false, reason, personalityId: null,
      dayKey: null, dayStartAt: null, dayEndAt: null, totalSleepMs: 0, intervals: Object.freeze([]) });
  }
  function sleepProfile(pet) {
    const profile = global.SpiritPetPersonality?.getProfile?.(pet);
    const minutes = profile?.sleepMinutes, spread = profile?.napSpreadMinutes;
    // Optional integration must retain the baseline if a foreign/incomplete
    // personality provider returns a plan that cannot fit the daily windows.
    if (!Number.isSafeInteger(minutes) || minutes < 180 || minutes > 600 || minutes % NAPS
      || !Number.isSafeInteger(spread) || spread < 0 || minutes / NAPS - spread < 15
      || minutes / NAPS + spread > BLOCK_MINUTES - 30) return { id: null, minutes: 360, spread: 20 };
    return { id: profile.speciesId || null, minutes, spread };
  }
  function buildSchedule(petIdentity, dayStartAt, profile) {
    const dayKey = new Date(dayStartAt + OFFSET).toISOString().split('T')[0];
    const key = petIdentity + '|' + dayKey + '|' + (profile.id || 'default') + ':' + profile.minutes + ':' + profile.spread;
    if (cache.has(key)) return cache.get(key);
    const seed = hash('spirit-pet-naps-v2|' + key), draw = random(seed), durations = [];
    // Three balanced pairs, shuffled: each species keeps its own daily budget
    // and nap range, without rounding the last nap or accumulating sleep debt.
    for (let pair = 0; pair < NAPS / 2; pair++) {
      const offset = Math.floor(draw() * (2 * profile.spread + 1)) - profile.spread;
      durations.push(profile.minutes / NAPS + offset, profile.minutes / NAPS - offset);
    }
    for (let index = durations.length - 1; index > 0; index--) {
      const other = Math.floor(draw() * (index + 1));
      [durations[index], durations[other]] = [durations[other], durations[index]];
    }
    const intervals = durations.map((minutes, index) => {
      // One randomly positioned nap per four-hour window covers daytime and
      // night. A 15-minute margin leaves at least 30 minutes awake between
      // adjacent naps, including the transition to the next civil day.
      const offsetMinutes = 15 + Math.floor(draw() * (BLOCK_MINUTES - minutes - 30 + 1));
      const startAt = dayStartAt + (index * BLOCK_MINUTES + offsetMinutes) * MINUTE;
      return Object.freeze({ id: dayKey + '.' + index + '.' + seed.toString(36), startAt,
        endAt: startAt + minutes * MINUTE, durationMs: minutes * MINUTE });
    });
    const schedule = Object.freeze({ version: 2, timezone: 'Asia/Shanghai', valid: true, reason: 'scheduled', personalityId: profile.id,
      dayKey, dayStartAt, dayEndAt: dayStartAt + DAY, totalSleepMs: profile.minutes * MINUTE,
      intervals: Object.freeze(intervals) });
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
    cache.set(key, schedule);
    return schedule;
  }
  function getSchedule(pet, now = Date.now()) {
    if (!Number.isFinite(now) || now < 0 || now > MAX_CLOCK) return invalid('invalid-clock');
    const petIdentity = identity(pet);
    if (!petIdentity) return invalid('invalid-pet');
    if (pet.adoptedAt > now) return invalid('not-adopted-yet');
    return buildSchedule(petIdentity, Math.floor((now + OFFSET) / DAY) * DAY - OFFSET, sleepProfile(pet));
  }
  function getRestState(pet, now = Date.now()) {
    const schedule = getSchedule(pet, now);
    const result = { valid: schedule.valid, scheduled: false, active: false, reason: schedule.reason,
      timezone: schedule.timezone, scheduleDayKey: schedule.dayKey, totalSleepMs: schedule.totalSleepMs,
      personalityId: schedule.personalityId,
      intervalId: null, startAt: null, endAt: null, nextStartAt: null, interruptedAt: null, interruptedBy: null };
    if (!schedule.valid) return result;
    const active = schedule.intervals.find(interval => interval.startAt <= now && now < interval.endAt);
    if (active) {
      Object.assign(result, { scheduled: true, active: true, reason: 'scheduled-rest', intervalId: active.id,
        startAt: active.startAt, endAt: active.endAt });
      // Use confirmed host timestamps so a reload cannot immediately put a pet
      // back to bed after care. Petting also yields the current nap to the
      // student, so subsequent petting cannot erase an earlier wake-up record.
      const inNap = at => Number.isSafeInteger(at) && at >= active.startAt && at <= now;
      const action = ['pet', 'wake', 'play', 'feed', 'evolve', 'adopt'].includes(pet.lastInteractionKind) && inNap(pet.lastInteractionAt);
      const foraged = pet.lastForageAt > 0 && inNap(pet.lastForageAt);
      if (action || foraged) {
        result.active = false; result.reason = 'interrupted';
        const forageLatest = foraged && (!action || pet.lastForageAt >= pet.lastInteractionAt);
        result.interruptedAt = forageLatest ? pet.lastForageAt : pet.lastInteractionAt;
        result.interruptedBy = forageLatest ? 'forage' : pet.lastInteractionKind;
      }
    } else result.reason = 'between-naps';
    const next = schedule.intervals.find(interval => interval.startAt > now)
      || buildSchedule(identity(pet), schedule.dayEndAt, sleepProfile(pet)).intervals[0];
    result.nextStartAt = next.startAt;
    return result;
  }
  global.SpiritPetSleep = Object.freeze({ version: 2, timezone: 'Asia/Shanghai',
    dailySleepMs: TOTAL_SLEEP_MS, napsPerDay: NAPS, getSchedule, getRestState });
})(typeof window !== 'undefined' ? window : globalThis);
