/* 云间灵田 · 灵宠“灵契”规则（智慧课堂，2026-12-02）。网页和云函数共用；线上只由云函数调用会改档案的函数。
 * 包内 pets/pet-core.js 管灵宠本身（成长、喂养、试炼）；这里管宿主加的一层：
 *   等级与境界门槛、挑战（入场、阵图、故事关、斗法关）、召唤、宝箱、灵石⇄悟玉兑换、饮水与照料、试炼费、悟玉怎么得。
 * 规则与数值的说明见工作副本 _灵宠/灵宠系统设计.md（上线后并入《网站开发与维护手册》）。
 * 依赖（云函数里先加载）：SpiritPetCore、SpiritCards、SpiritStudyCourseBanks（完整题库，带答案）、SpiritPetStories。
 * 网页上的题库副本没有答案，所以出题、判题只在云函数里做。 */
(function (global) {
  'use strict';
  const MINUTE = 60000, HOUR = 60 * MINUTE, VERSION = 1;
  const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const integer = (value, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= min && value <= max;
  const clone = value => JSON.parse(JSON.stringify(value));
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  function freeze(value) { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
  function fail(code, message) { const error = new Error(message); error.code = code; throw error; }
  function hash(text) { let n = 2166136261; for (let i = 0; i < text.length; i++) { n ^= text.charCodeAt(i); n = Math.imul(n, 16777619); } return n >>> 0; }
  /** 由一串文字得到的固定随机数列（同一个种子每次结果相同，便于重放和测试） */
  function seeded(seed) { let n = hash(String(seed)) || 1; return () => { n ^= n << 13; n >>>= 0; n ^= n >>> 17; n ^= n << 5; n >>>= 0; return n / 4294967296; }; }
  function shuffled(list, random) { const out = list.slice(); for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; }

  const PE = 'political-economy', XJ = 'xi-jinping-economic-thought';
  const REALM_NAMES = ['炼气', '筑基', '结丹', '元婴', '化神'];
  const STUDY_STAGES = ['未读', '初识', '明辨', '会用', '巩固'];
  const HIGH = ['SR', 'SSR'], LOW = ['C', 'R'];
  const POWER = { C: 12, R: 15, SR: 20, SSR: 26, UR: 34 };

  // ---------- 一、等级阶梯：从小到大 鹿、狐、虎、凤、麟、龙、兔（用户 2026-12-02 定的顺序和境界门槛） ----------
  // realm：要到这个境界才能挑战（0 炼气 1 筑基 2 结丹 3 元婴）。chapters：这一章对应的课程章节（道藏卡牌的 chapterId），'all'＝全书。
  // fee：开一轮挑战缴的灵石、草药、丹药、悟玉。lineup：阵图要几张高阶（玄品、地品）、几张低阶（凡品、灵品）卡，各要参悟到第几阶段。
  // 草药丹药不要九曲灵参、归真丹、九转玄元丹：化神才种得出，元婴拿不到。
  const LADDER = freeze([
    { speciesId: 'deer', tier: 1, realm: 0, title: '瑶林寻踪', chapters: { [PE]: ['ch0', 'ch1', 'ch2'], [XJ]: ['ch0', 'ch1', 'ch2'] },
      stages: ['story', 'story', 'duel', 'story'], fee: { stones: 50000, herbs: { huangjing: 30 }, pills: { yangyuan: 3 }, jade: 0 }, summonJade: 147, qi: 3,
      lineup: { high: 1, low: 3, needHigh: 1, needLow: 1 } },
    { speciesId: 'cloudfox', tier: 2, realm: 1, title: '青丘听风', chapters: { [PE]: ['ch3', 'ch4'], [XJ]: ['ch3', 'ch4'] },
      stages: ['story', 'duel', 'story', 'story'], fee: { stones: 60000, herbs: { huangjing: 30, zihou: 20 }, pills: { qingling: 3, juqi: 2 }, jade: 0 }, summonJade: 168, qi: 4,
      lineup: { high: 2, low: 3, needHigh: 2, needLow: 1 } },
    { speciesId: 'tiger', tier: 3, realm: 2, title: '雷泽试胆', chapters: { [PE]: ['ch5', 'ch6', 'ch7'], [XJ]: ['ch5', 'ch6', 'ch7'] },
      stages: ['story', 'duel', 'story', 'duel'], fee: { stones: 70000, herbs: { zihou: 30, tianling: 20 }, pills: { juqi: 3, ningshen: 2 }, jade: 0 }, summonJade: 189, qi: 5,
      lineup: { high: 2, low: 4, needHigh: 2, needLow: 2 } },
    { speciesId: 'moonhare', tier: 4, realm: 3, title: '丹穴朝霞', chapters: { [PE]: ['ch8', 'ch9', 'ch10'], [XJ]: ['ch8', 'ch9'] },
      stages: ['story', 'duel', 'story', 'story'], fee: { stones: 80000, herbs: { tianling: 30, yueyang: 15 }, pills: { ningshen: 3, peiyuan: 2 }, jade: 294 }, summonJade: 0, qi: 6,
      lineup: { high: 3, low: 4, needHigh: 3, needLow: 2 } },
    { speciesId: 'sproutdeer', tier: 5, realm: 3, title: '玄岳问道', chapters: { [PE]: ['ch11', 'ch12', 'ch13'], [XJ]: ['ch10', 'ch11', 'ch12'] },
      stages: ['story', 'story', 'duel', 'duel'], fee: { stones: 90000, herbs: { tianling: 40, yueyang: 25 }, pills: { peiyuan: 3, yusui: 2 }, jade: 308 }, summonJade: 0, qi: 7,
      lineup: { high: 3, low: 5, needHigh: 3, needLow: 2 } },
    { speciesId: 'dragon', tier: 6, realm: 3, title: '沧海伏波', chapters: { [PE]: ['ch14', 'ch15', 'ch16', 'ch17'], [XJ]: ['ch13', 'ch14', 'ch15'] },
      stages: ['story', 'duel', 'duel', 'story'], fee: { stones: 100000, herbs: { yueyang: 40 }, pills: { peiyuan: 4, yusui: 3 }, jade: 322 }, summonJade: 0, qi: 8,
      lineup: { high: 4, low: 5, needHigh: 3, needLow: 2 } },
    { speciesId: 'rabbit', tier: 7, realm: 3, title: '广寒寻月', chapters: { [PE]: 'all', [XJ]: 'all' },
      stages: ['story', 'story', 'story', 'duel'], fee: { stones: 120000, herbs: { yueyang: 50 }, pills: { yusui: 5 }, jade: 336 }, summonJade: 0, qi: 10,
      lineup: { high: 4, low: 6, needHigh: 3, needLow: 2, requireSSR: 1, allowUR: true } }
  ]);
  const LADDER_MAP = freeze(Object.fromEntries(LADDER.map(item => [item.speciesId, item])));
  /** 后四只：四章全部完成才开宝箱 */
  const CHEST_SPECIES = freeze(['moonhare', 'sproutdeer', 'dragon', 'rabbit']);

  // ---------- 冬日礼物：瑶光鹿送给每位同学（阶段 380，2026-12-09） ----------
  // 老师 12-09 的要求：瑶光鹿默认送给每位同学，以前为召唤鹿付出的灵石、悟玉等按原样退回，退回的东西用礼物形式的对话框弹给学生看；
  // 鹿那一章从送鹿那一刻起不再收费、不用召唤，变成入门故事；学生看得到的文字里叫“冬日礼物”。
  // 生效时刻原定 12 月 10 日 0:00，同日老师改为（原话）“鹿在12 月 11 日 上午6点以后送”。
  // 从 DEER_GIFT_FROM（北京时间 2026-12-11 6:00）起，四件事同一刻生效（由云函数按服务器时间判定、办理，见 pets/pet-service.ts 的 giveDeerIfDue）：
  //   ① 还没结缘的同学，下一次读灵宠时自动结缘（从幼年养起）；② 以前为鹿付过的——开这一章缴的灵石草药丹药、换阵图卡的灵石、召唤缴的悟玉——
  //      按当时实际扣的原样退回（数目由云函数从操作记录里算，不按现在的价格表）；③ 办过的记在档案的 deerGift 里，每人只办一次，学生点“收下”记 seenAt；
  //   ④ 鹿那一章不收费、不用召唤，成了一章入门故事（四关照旧），第一次完成照旧给修为、只给一次。其余六只的规则一点不变。
  const DEER_GIFT_FROM = Date.UTC(2026, 11, 10, 22, 0, 0);   // 北京时间 2026-12-11 06:00
  const deerGiftOpen = ms => Number.isFinite(ms) && ms >= DEER_GIFT_FROM;
  const deerGifted = account => record(account) && record(account.deerGift);

  // ---------- 冬夜灵契礼：免费赠送一次「三箱藏灵契」开箱机会（阶段 427，2026-12-23） ----------
  // 老师要求：北京时间 2026 年 12 月 24 日 20:00 起，给习经和政经的每位同学免费赠送一次“三箱藏灵契”的开箱机会，以礼物形式发放。
  //   ① 不限境界、免集四章印记、不耗灵石与悟玉，也不改动正在闯关章节的灵石账；
  //   ② 单独记在档案的 chestGift 里，不占原有最多两轮的四章宝箱次数（account.chest.rounds），抽中后后四只灵宠的拥有上限自动 +1（最多到全部 4 只），不影响第一、二轮正常闯关与开箱；
  //   ③ 概率与附带奖励同四章宝箱（尚未拥有后四只时：桂影兔 10%、其余三只各 30%；已拥有后四只中至少 1 只时：未结缘桂影兔 33.4%、其余未结缘均分；未抽中桂影兔时附赠小绿瓶 ×5、免手续费券 ×3、当天服丹修为翻倍）。
  // 阶段 440（2026-12-27）：2027 新学期自动生效分界点（北京时间 2027-02-01 00:00:00，即 2027S 起）
  //   · 瑶光鹿：按老师定稿永久保留为免费入门体验宠（deerGiftOpen 始终开放；2027 起文案改为“入门灵宠”，不再写“冬日礼物”）；
  //   · 2026-12-24 冬夜免费「三箱藏灵契」开箱礼：仅限 2026 秋季学期（CHEST_GIFT_UNTIL = 2027-02-01 00:00:00），防止 2027 新生首日白领终极宠。
  const ECONOMY_2027_AT = 1801411200000;   // 北京时间 2027-02-01 00:00:00
  const isEconomy2027 = ms => Number.isFinite(ms) && ms >= ECONOMY_2027_AT;
  const CHEST_GIFT_FROM = Date.UTC(2026, 11, 24, 12, 0, 0);   // 北京时间 2026-12-24 20:00
  const CHEST_GIFT_UNTIL = ECONOMY_2027_AT;                   // 北京时间 2027-02-01 00:00 截止（仅限 2026 秋老生）
  const chestGiftOpen = ms => Number.isFinite(ms) && ms >= CHEST_GIFT_FROM && ms < CHEST_GIFT_UNTIL;
  const chestGifted = account => record(account) && record(account.chestGift);

  // ---------- 二、可在教师工作台调整的参数（config_json 里只写要改的项） ----------
  const DEFAULTS = freeze({
    // 比例：所有灵石费用、所有悟玉费用各乘一个系数（0.1—10），不用逐项改
    scale: { stones: 1, jade: 1 },
    quest: { triesPerDay: 3, storyPassPct: 60, duelHearts: 3, duelBarrierPct: 50, rerolls: [2000, 5000] },
    chest: { maxOwned: 2, rabbitFirstPct: 10, rabbitSecondPct: 33.4, tonic: 5, feeCoupon: 3, doubleQi: true },
    // 悟玉怎么得（静修模块按这里算）：每满 5 分钟 1（25 分钟 5）；道友同室、本宗静室各每满 25 分钟 1；每个学习日封顶
    focus: { perFiveMinutes: 1, friendPer25: 1, sectPer25: 1, dailyCap: 21 },
    // 兑换：牌价（灵石／悟玉）、上下限、买卖差价、每天按净流向最多涨跌多少、每人每天买卖上限
    // 2026-12-02 夜 用户：“灵石能换悟玉，但是悟玉不能换灵石，设置成单项的？”——单向：只能用灵石换悟玉（dailySell 为 0）。
    // 悟玉换回灵石等于凭空多出灵石（两个番茄钟就能换出比全班首富还多的灵石），所以关掉；牌价照旧每天浮动：前一天换入的超过 targetDaily 就涨，不到就慢慢回落
    exchange: { baseRate: 10000, minRate: 500, maxRate: 100000, spreadPct: 5, stepPct: 10, smoothing: 50, targetDaily: 20, dailyBuy: 10, dailySell: 0 },
    // 悟玉数（老师在工作台“云间灵田 → 灵宠”里可以改）：鹿、狐、虎是完成本章后召唤要的；凤、麟、龙、兔是开启这一章另缴的
    jade: { deer: 147, cloudfox: 168, tiger: 189, moonhare: 294, sproutdeer: 308, dragon: 322, rabbit: 336 },
    // 开启一章要缴的灵石（2026-12-02 用户：“召唤的灵石要求也可以修改，跟悟玉一样”）：老师在工作台逐个可改；不再乘“灵石价格”那个比例
    stones: { deer: 50000, cloudfox: 60000, tiger: 70000, moonhare: 80000, sproutdeer: 90000, dragon: 100000, rabbit: 120000 },
    // 悟玉集市（2026-12-02 用户：“悟玉上架坊市也做一下……教师控制台有个开关”）：同学之间挂单卖悟玉、价格自己定，灵石只在同学之间转手。
    // enabled：老师的开关（1 开 0 关）；feePct：成交时从卖家所得里扣的手续费；单价上下限；每人最多同时挂几单、每单最多几枚
    jadeMarket: { enabled: 1, feePct: 2, minPrice: 100, maxPrice: 100000, maxOpen: 5, maxPerListing: 100 },
    // 照料：食物和水的灵石价；吃饱喝足的线；没人照料多久没精神、多久回灵契休养；调养费
    care: { food: { cloudgrain: 800, dewfruit: 2000, spiritcake: 3600 }, water: { springwater: 300, morningdew: 800 }, fullLine: 90,
      listlessHours: 24, dormantHours: 72, reviveStones: 2000, hydrationMinutes: 30 },
    // 道藏卡牌包（2026-12-09 阶段 373，老师：“灵宠中可以设置一个5000灵石可以购买道藏卡牌包”）：一包多少灵石、每人每个学习日最多买几包（0＝不卖）。
    // 开出来和每天免费的三卷一样；价钱是老师定的整数，不跟着“灵石价格”那个比例变
    cardPack: { stones: 5000, daily: 3 },
    // 冬日红绒帽（阶段 380）：一顶多少灵石。买一次，所有灵宠都能戴；只在每年 12 月出售和显示（时间窗口见 winter-season.js）
    hat: { stones: 1800 },
    // 灵宠技能（阶段 384，老师：“学习技能的费用为10000和20000灵石”）：浇水、偷采各学一次的灵石（按账号学，不另收续费）；
    // 浇水每轮隔几分钟、每轮最多浇几块（按跟着那只的成长阶段：初生、觉醒、蜕变、化境，25 就是全部）；偷采每趟隔几分钟、每个学习日最多几趟、收成是手动偷采的百分之几
    skills: { water: { stones: 10000, cooldownMinutes: 120, plots: [3, 6, 10, 25] }, steal: { stones: 20000, cooldownMinutes: 240, dailyTrips: 3, yieldPct: 50 } },
    // 限时活动（阶段 402，2026-12-17 老师：“做任务不需要灵石，召唤的时候需要灵石和悟玉……截止到12月30号召唤需要的灵石价格和悟玉价格减半”；
    // 同日更正：“闯关只是暂时不收灵石，其它还是要的”“换阵图卡也还是要收的”）。老师在工作台“云间灵田 → 灵宠”里改这三项：
    //   until：活动到哪一天（北京时间，这一天 24:00 结束；空串＝没有活动）。日期写成“2026-12-30”这样的文字，合并参数时单独核对（不是数字，别被当成不认识的丢掉）；
    //   pct：活动里召唤的灵石、悟玉（和凤麟龙兔开章的悟玉）按原价的百分之几收，50 就是半价；questStones：活动里开章还收不收灵石，0 暂时不收（召唤时再收）、1 照收。
    promo: { until: '2026-12-30', pct: 50, questStones: 0 },
    // 成长试炼（连续答对 5／10／15 题）开一次收的灵石和丹药
    trial: { 2: { stones: 5000, pills: { juqi: 1 } }, 3: { stones: 15000, pills: { peiyuan: 1 } }, 4: { stones: 30000, pills: { yusui: 2 } } }
  });
  // 阶段 440（2026-12-27）：2027 新学期（2027-02-01 起）默认灵宠、汇率与集市参数，与新版灵石产出速度联动校准
  const DEFAULTS_2027 = freeze({
    scale: { stones: 1, jade: 1 },
    quest: { triesPerDay: 3, storyPassPct: 60, duelHearts: 3, duelBarrierPct: 50, rerolls: [1200, 3000] },
    chest: { maxOwned: 2, rabbitFirstPct: 10, rabbitSecondPct: 33.4, tonic: 5, feeCoupon: 3, doubleQi: true },
    focus: { perFiveMinutes: 1, friendPer25: 1, sectPer25: 1, dailyCap: 21 },
    exchange: { baseRate: 1200, minRate: 600, maxRate: 4800, spreadPct: 5, stepPct: 8, smoothing: 50, targetDaily: 15, dailyBuy: 5, dailySell: 0 },
    jade: { deer: 60, cloudfox: 80, tiger: 100, moonhare: 140, sproutdeer: 150, dragon: 160, rabbit: 180 },
    stones: { deer: 8000, cloudfox: 12000, tiger: 18000, moonhare: 22000, sproutdeer: 26000, dragon: 30000, rabbit: 36000 },
    jadeMarket: { enabled: 1, feePct: 2, minPrice: 400, maxPrice: 6000, maxOpen: 5, maxPerListing: 100 },
    care: { food: { cloudgrain: 500, dewfruit: 1200, spiritcake: 2200 }, water: { springwater: 200, morningdew: 500 }, fullLine: 90,
      listlessHours: 24, dormantHours: 72, reviveStones: 1500, hydrationMinutes: 30 },
    cardPack: { stones: 3000, daily: 3 },
    hat: { stones: 1800 },
    skills: { water: { stones: 15000, cooldownMinutes: 120, plots: [3, 6, 10, 25] }, steal: { stones: 28000, cooldownMinutes: 240, dailyTrips: 3, yieldPct: 50 } },
    promo: { until: '', pct: 100, questStones: 1 },
    trial: { 2: { stones: 4000, pills: { juqi: 1 } }, 3: { stones: 10000, pills: { peiyuan: 1 } }, 4: { stones: 20000, pills: { yusui: 2 } } }
  });
  const defaultsFor = ms => (isEconomy2027(ms) ? DEFAULTS_2027 : DEFAULTS);
  const WATERS = freeze([
    { id: 'springwater', name: '灵泉水', hydration: 40, purity: 0, description: '清冽的灵泉水，解渴最快。' },
    { id: 'morningdew', name: '晨露', hydration: 70, purity: 5, description: '清晨从叶尖收来的露水，喝了还带一点净化。' }
  ]);
  const WATER_MAP = freeze(Object.fromEntries(WATERS.map(item => [item.id, item])));

  function mergeNumbers(base, patch, limits) {
    const out = {};
    for (const key of Object.keys(base)) {
      const value = base[key], next = record(patch) && own(patch, key) ? patch[key] : undefined;
      if (record(value)) out[key] = mergeNumbers(value, next, limits);
      else if (Array.isArray(value)) out[key] = Array.isArray(next) && next.length === value.length && next.every(n => Number.isFinite(n) && n >= 0 && n <= 1e7) ? next.map(n => Math.round(n)) : value.slice();
      else if (typeof value === 'boolean') out[key] = typeof next === 'boolean' ? next : value;
      else if (typeof value === 'string') out[key] = typeof next === 'string' ? next : value;   // 活动的截止日期（阶段 402）：是不是真日期在 config 里核对
      else out[key] = Number.isFinite(next) && next >= 0 && next <= 1e7 ? next : value;
    }
    return out;
  }
  /** 把老师改过的参数并进默认值；不认识的键、不是数字的值一律丢掉（按默认）。ms 给了则按 2027 新学期分界点选基底默认值 */
  function config(patch, ms) {
    const base = defaultsFor(ms);
    const merged = mergeNumbers(base, record(patch) ? patch : {});
    merged.scale.stones = Math.min(10, Math.max(0.1, merged.scale.stones || 1));
    merged.scale.jade = Math.min(10, Math.max(0, merged.scale.jade));
    merged.exchange.minRate = Math.max(1, Math.round(merged.exchange.minRate));
    merged.exchange.maxRate = Math.max(merged.exchange.minRate, Math.round(merged.exchange.maxRate));
    merged.exchange.baseRate = Math.min(merged.exchange.maxRate, Math.max(merged.exchange.minRate, Math.round(merged.exchange.baseRate)));
    merged.exchange.stepPct = Math.min(50, merged.exchange.stepPct);
    merged.exchange.spreadPct = Math.min(50, merged.exchange.spreadPct);
    merged.quest.triesPerDay = Math.max(1, Math.round(merged.quest.triesPerDay));
    merged.quest.duelHearts = Math.min(9, Math.max(1, Math.round(merged.quest.duelHearts)));
    for (const id of Object.keys(merged.jade)) merged.jade[id] = Math.min(9999, Math.max(0, Math.round(merged.jade[id])));
    for (const id of Object.keys(merged.stones)) merged.stones[id] = Math.min(10000000, Math.max(0, Math.round(merged.stones[id] / 10) * 10));
    const jm = merged.jadeMarket;
    jm.enabled = jm.enabled ? 1 : 0; jm.feePct = Math.min(20, Math.max(0, jm.feePct)); jm.minPrice = Math.max(1, Math.round(jm.minPrice)); jm.maxPrice = Math.max(jm.minPrice, Math.round(jm.maxPrice));
    jm.maxOpen = Math.min(20, Math.max(1, Math.round(jm.maxOpen))); jm.maxPerListing = Math.min(1000, Math.max(1, Math.round(jm.maxPerListing)));
    merged.exchange.targetDaily = Math.max(0, Math.round(merged.exchange.targetDaily));
    merged.cardPack.stones = Math.min(1000000, Math.max(0, Math.round(merged.cardPack.stones / 10) * 10));
    merged.cardPack.daily = Math.min(20, Math.max(0, Math.round(merged.cardPack.daily)));
    merged.hat.stones = Math.min(1000000, Math.max(0, Math.round(merged.hat.stones / 10) * 10));
    // 灵宠技能（阶段 384）：价钱 0—1000 万（取整到 10）；浇水冷却 10 分钟—1 天、偷采冷却 30 分钟—1 天；每轮块数 1—25 且后一阶段不少于前一阶段；
    // 每天趟数 0—10（0＝灵宠不去偷采）；收成比例 1—100（%）
    const sk = merged.skills, minutes = (value, low, high) => Math.min(high, Math.max(low, Math.round(value)));
    for (const id of ['water', 'steal']) sk[id].stones = Math.min(10000000, Math.max(0, Math.round(sk[id].stones / 10) * 10));
    sk.water.cooldownMinutes = minutes(sk.water.cooldownMinutes, 10, 1440);
    sk.steal.cooldownMinutes = minutes(sk.steal.cooldownMinutes, 30, 1440);
    sk.water.plots = sk.water.plots.map(n => Math.min(25, Math.max(1, Math.round(n))));
    for (let i = 1; i < sk.water.plots.length; i++) sk.water.plots[i] = Math.max(sk.water.plots[i], sk.water.plots[i - 1]);
    sk.steal.dailyTrips = Math.min(10, Math.max(0, Math.round(sk.steal.dailyTrips)));
    sk.steal.yieldPct = Math.min(100, Math.max(1, Math.round(sk.steal.yieldPct)));
    // 限时活动（阶段 402）：截止日期要么空着（没有活动）、要么是真日期，写错的按默认；折扣 10%—100%；开章收不收灵石只有 0、1
    const promo = merged.promo;
    if (promo.until !== '' && !promoEnds(promo.until)) promo.until = base.promo.until;
    promo.pct = Math.min(100, Math.max(10, Math.round(promo.pct)));
    promo.questStones = promo.questStones ? 1 : 0;
    return merged;
  }
  // ---------- 限时活动：召唤半价、闯关暂时不收灵石（阶段 402，2026-12-17） ----------
  // 一句话：每一章的灵石只收一次。平时在开章时收；活动期间开章不收，改到召唤（凤、麟、龙、兔是开宝箱）时收，而且打折。
  //   每一轮挑战都记着这一轮的灵石收没收过（quest.stonesPaid：true 收过、false 还没收）；旧存档里没有这一项的一律当已经收过。
  //   活动结束以后自动回到原规矩；活动里开的、还没召唤的章，召唤时按原价补收。草药、丹药、换阵图卡的灵石不在活动里，照旧。
  // 是不是在活动里只看云函数给的时刻（env.promo），网页只管显示。
  /** 截止日期（北京时间）那一天 24:00 的毫秒数；空串、不是真日期的返回 0 */
  function promoEnds(until) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof until === 'string' ? until : '');
    if (!m) return 0;
    const at = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return new Date(at).toISOString().slice(0, 10) === until && at > 0 ? at + 24 * HOUR - 8 * HOUR : 0;
  }
  /** 折扣的说法：50 是“半价”，80 是“8 折”，85 是“8.5 折”；不打折是空串 */
  const promoLabel = pct => pct >= 100 ? '' : pct === 50 ? '半价' : (pct % 10 ? (pct / 10).toFixed(1) : String(pct / 10)) + ' 折';
  /** ms 这一刻的活动：active 在不在活动里；pct 按百分之几收；deferStones 开章的灵石是不是留到召唤时再收；endsAt 到什么时刻结束 */
  function promoAt(cfg, ms) {
    const p = cfg.promo, endsAt = promoEnds(p.until), on = endsAt > 0 && Number.isFinite(ms) && ms < endsAt, defer = on && !p.questStones, pct = on ? p.pct : 100;
    const active = on && (defer || pct < 100);
    return { active, pct, deferStones: defer, endsAt, until: p.until, label: promoLabel(pct), day: p.until ? Number(p.until.slice(5, 7)) + ' 月 ' + Number(p.until.slice(8, 10)) + ' 日' : '' };
  }
  const NO_PROMO = freeze({ active: false, pct: 100, deferStones: false, endsAt: 0, until: '', label: '', day: '' });
  const promoOf = (env, now) => record(env.promo) ? env.promo : promoAt(env.config, now);
  /** 活动里的价：按百分之几收，不是整数的往上取整 */
  const cut = (value, promo) => promo.pct >= 100 ? value : Math.ceil(value * promo.pct / 100);
  /** 这一轮的灵石是不是还没收（活动期间开的章）；旧存档没有这个记号，当已经收过 */
  const stonesOwed = quest => record(quest) && quest.stonesPaid === false;
  const stonesOf = (value, cfg) => Math.max(0, Math.round(value * cfg.scale.stones / 10) * 10);
  const jadeOf = (value, cfg) => Math.max(0, Math.round(value * cfg.scale.jade));
  /** 这只灵宠开一轮挑战要缴什么（已按比例换算）。account：给了就看冬日礼物——送过鹿以后鹿那一章不收费。
   *  promo：给了就按限时活动算（阶段 402）——灵石留到召唤时再收的写 0，凤麟龙兔的悟玉打折；不给就是原价 */
  function feeOf(speciesId, cfg, account, promo) {
    const item = LADDER_MAP[speciesId], p = promo || NO_PROMO;
    if (speciesId === 'deer' && deerGifted(account)) return { stones: 0, herbs: {}, pills: {}, jade: 0 };
    return { stones: p.deferStones ? 0 : cut(cfg.stones[speciesId], p), herbs: { ...item.fee.herbs }, pills: { ...item.fee.pills }, jade: CHEST_SPECIES.includes(speciesId) ? cut(jadeOf(cfg.jade[speciesId], cfg), p) : 0 };
  }
  /** 召唤要的悟玉（原价；promo 给了就按活动价） */
  const summonJadeOf = (speciesId, cfg, account, promo) => (CHEST_SPECIES.includes(speciesId) || (speciesId === 'deer' && deerGifted(account)) ? 0 : cut(jadeOf(cfg.jade[speciesId], cfg), promo || NO_PROMO));
  /** 鹿、狐、虎召唤要缴什么（阶段 402）：悟玉，加上这一章还没收的灵石。stonesPaid：这一轮的灵石开章时收过没有；还没开章的，按现在开章会怎样算 */
  function summonCost(account, speciesId, cfg, promo) {
    const quest = account.quests[speciesId], gift = speciesId === 'deer' && deerGifted(account), owed = !gift && (quest ? stonesOwed(quest) : promo.deferStones);
    const full = { stones: owed ? cfg.stones[speciesId] : 0, jade: summonJadeOf(speciesId, cfg, account) };
    return { stones: cut(full.stones, promo), jade: cut(full.jade, promo), full, stonesPaid: !owed };
  }
  /** 开这一轮宝箱要缴的灵石（阶段 402）：凤、麟、龙、兔里活动期间开的、灵石还没收的那几章，原价合起来再打折（悟玉开章时已经缴过，不再收）。
   *  owed 还没收的是哪几章，paid 开章时收过的是哪几章；这一轮还没开的章两边都不算 */
  function chestCost(account, cfg, promo, trial) {
    const info = chestInfo(account, cfg, trial), owed = [], paid = [];
    if (!info.closed) for (const id of CHEST_SPECIES) {
      const quest = account.quests[id];
      if (record(quest) && (trial === true || quest.round >= info.round)) (stonesOwed(quest) ? owed : paid).push(id);
    }
    const full = owed.reduce((sum, id) => sum + cfg.stones[id], 0);
    return { stones: cut(full, promo), full, owed, paid };
  }

  // ---------- 三、档案 ----------
  function emptyAccount(now) {
    const Pets = global.SpiritPetCore;
    return { schema: 'yunjian-pet-state', version: VERSION, createdAt: Math.floor(now), updatedAt: Math.floor(now), pets: Pets.empty(),
      care: { water: Object.fromEntries(WATERS.map(w => [w.id, 0])), hydration: {}, revived: {} },
      quests: {}, chest: { rounds: [] }, buffs: { doubleQiDay: null }, exchange: { day: '', bought: 0, sold: 0 }, gifts: { starter: false } };
  }
  const QUEST_STATUS = ['running', 'cleared'], STAGE_STATUS = ['locked', 'open', 'active', 'done'];
  /** 一组挑战记录（物种 → 这一章的记录）合不合法：account.quests 和 account.parked 里每门课的那一组都用它 */
  const validQuests = quests => Object.entries(quests).every(([speciesId, q]) => own(LADDER_MAP, speciesId) && record(q) && integer(q.round, 1, 2) && QUEST_STATUS.includes(q.status)
    && (q.stonesPaid === undefined || typeof q.stonesPaid === 'boolean')   // 这一轮的灵石收没收过（阶段 402）：以前的档案没有这一项，照常合法、当已经收过
    && typeof q.runId === 'string' && Array.isArray(q.lineup) && Array.isArray(q.stages) && q.stages.length === LADDER_MAP[speciesId].stages.length
    && !q.stages.some((s, i) => !record(s) || s.type !== LADDER_MAP[speciesId].stages[i] || !STAGE_STATUS.includes(s.status)));
  const validParked = parked => record(parked) && Object.keys(parked).length <= 8
    && Object.entries(parked).every(([courseId, quests]) => /^[a-z0-9-]{1,60}$/.test(courseId) && record(quests) && validQuests(quests));
  function validAccount(value) {
    const Pets = global.SpiritPetCore;
    if (!record(value) || value.schema !== 'yunjian-pet-state' || value.version !== VERSION || !integer(value.createdAt) || !integer(value.updatedAt) || !Pets.valid(value.pets)) return false;
    if (!record(value.care) || !record(value.care.water) || WATERS.some(w => !integer(value.care.water[w.id], 0, 9999)) || !record(value.care.hydration) || !record(value.care.revived)) return false;
    for (const [petId, h] of Object.entries(value.care.hydration)) if (!own(LADDER_MAP, petId) || !record(h) || !integer(h.value, 0, 100) || !integer(h.at)) return false;
    if (!record(value.quests) || !record(value.chest) || !Array.isArray(value.chest.rounds) || value.chest.rounds.length > CHEST_SPECIES.length || !record(value.buffs) || !record(value.exchange) || !record(value.gifts)) return false;
    if (!validQuests(value.quests)) return false;
    if (value.parked !== undefined && !validParked(value.parked)) return false;   // 别的课的挑战记录（2026-12-10 挑战按课程分开，见 alignQuests）：以前的档案没有这一项，照常合法
    if (!(value.buffs.doubleQiDay === null || /^\d{4}-\d{2}-\d{2}$/.test(value.buffs.doubleQiDay))) return false;
    if (typeof value.exchange.day !== 'string' || !integer(value.exchange.bought, 0, 1e6) || !integer(value.exchange.sold, 0, 1e6)) return false;
    if (value.deerGift !== undefined && !validDeerGift(value.deerGift)) return false;   // 冬日礼物（阶段 380）：以前的档案没有这一项，照常合法
    if (value.chestGift !== undefined && !validChestGift(value.chestGift)) return false;   // 冬夜三箱藏灵契免费开箱礼（阶段 427）：同上
    if (value.hat !== undefined && !validHat(value.hat)) return false;   // 冬日红绒帽（阶段 380）：同上
    if (value.skills !== undefined && !validSkills(value.skills)) return false;   // 灵宠技能（阶段 384）：同上
    return true;
  }
  /** 冬日红绒帽：at 置办的时刻；off 摘下了的几只（不在里面的都戴着，买了以后新结缘的也戴着） */
  const validHat = h => record(h) && integer(h.at) && Array.isArray(h.off) && h.off.length <= LADDER.length && new Set(h.off).size === h.off.length && h.off.every(id => own(LADDER_MAP, id));
  /** 冬日礼物的记录：at 办理的时刻、granted 这次是不是新送了一只鹿（以前已经结缘的为 false）、refund 退回了什么（灵石、草药、丹药、悟玉）、
   *  records 从几条记录里算出来的（开章、换卡、召唤各几次）、starter 第一次得到灵宠送的宠粮和水、seenAt 学生点“收下”的时刻（0＝还没看） */
  const countMap = (map, max) => record(map) && Object.keys(map).length <= 20 && Object.entries(map).every(([key, n]) => /^[a-z0-9_]{1,40}$/i.test(key) && integer(n, 1, max));
  function validDeerGift(g) {
    if (!record(g) || !integer(g.at) || typeof g.granted !== 'boolean' || !integer(g.seenAt) || !record(g.refund)) return false;
    const r = g.refund;
    if (!integer(r.stones, 0, 1e9) || !integer(r.jade, 0, 1e8) || !countMap(r.herbs, 1e7) || !countMap(r.pills, 1e7)) return false;
    if (g.records !== undefined && !(record(g.records) && Object.entries(g.records).every(([key, n]) => ['quest', 'reroll', 'summon', 'log'].includes(key) && integer(n, 0, 1000)))) return false;
    return g.starter === undefined || countMap(g.starter, 9999);
  }
  function validChestGift(g) {
    if (!record(g) || !integer(g.at) || !integer(g.pick, 0, 2) || !CHEST_SPECIES.includes(g.result) || typeof g.granted !== 'boolean') return false;
    if (!Array.isArray(g.boxes) || g.boxes.length !== 3 || g.boxes.some(id => id !== null && !CHEST_SPECIES.includes(id))) return false;
    if (g.bonus !== null && !(record(g.bonus) && integer(g.bonus.tonic, 0, 9999) && integer(g.bonus.feeCoupon, 0, 9999) && typeof g.bonus.doubleQi === 'boolean')) return false;
    return g.starter === undefined || countMap(g.starter, 9999);
  }
  function touch(account, now) { account.updatedAt = Math.max(account.updatedAt, Math.floor(now)); }
  const owns = (account, speciesId) => account.pets.collection.some(pet => pet.id === speciesId);
  const chestOwned = account => CHEST_SPECIES.filter(id => owns(account, id));
  const chestMaxOwned = (account, cfg) => Math.min(CHEST_SPECIES.length, ((cfg && cfg.chest && Number.isFinite(cfg.chest.maxOwned)) ? cfg.chest.maxOwned : DEFAULTS.chest.maxOwned) + (chestGifted(account) && account.chestGift.granted ? 1 : 0));

  // ---------- 四、阵图：这一章要用哪几张道藏卡（每人每轮随机） ----------
  /** 这一章能用的卡：对应章节 ∩ 本班启用的卡池。allowed 为 null＝不限（离线练习） */
  function chapterPool(speciesId, courseId, allowedCardIds) {
    const cards = global.SpiritCards, course = cards && cards.getCourse(courseId), item = LADDER_MAP[speciesId];
    if (!course || !item) return [];
    const chapters = item.chapters[courseId], allowed = Array.isArray(allowedCardIds) ? new Set(allowedCardIds) : null;
    return course.cards.filter(card => (chapters === 'all' || (Array.isArray(chapters) && chapters.includes(card.chapterId))) && (!allowed || allowed.has(card.id)))
      .map(card => ({ id: card.id, rarity: card.rarity, title: card.title, chapterId: card.chapterId }));
  }
  /** 卡池够不够开这一章：阵图的高阶、低阶张数之外，故事关还要另有几张卡出题 */
  function poolEnough(speciesId, pool) {
    const spec = LADDER_MAP[speciesId].lineup;
    const high = pool.filter(c => HIGH.includes(c.rarity) || (spec.allowUR && c.rarity === 'UR')).length, low = pool.filter(c => LOW.includes(c.rarity)).length;
    const ssr = pool.filter(c => c.rarity === 'SSR' || c.rarity === 'UR').length;
    return high >= spec.high && low >= spec.low && (!spec.requireSSR || ssr >= spec.requireSSR) && pool.length >= spec.high + spec.low + 3;
  }
  function drawLineup(speciesId, pool, seed) {
    const spec = LADDER_MAP[speciesId].lineup, random = seeded(seed);
    const highPool = shuffled(pool.filter(c => HIGH.includes(c.rarity) || (spec.allowUR && c.rarity === 'UR')), random), lowPool = shuffled(pool.filter(c => LOW.includes(c.rarity)), random);
    const high = [];
    if (spec.requireSSR) high.push(...highPool.filter(c => c.rarity === 'SSR' || c.rarity === 'UR').slice(0, spec.requireSSR));
    for (const card of highPool) { if (high.length >= spec.high) break; if (!high.includes(card)) high.push(card); }
    const low = lowPool.slice(0, spec.low);
    if (high.length < spec.high || low.length < spec.low) fail('pet_quest_pool', '这一章对应的道藏卡牌还不够，等老师讲到这里再来。');
    return [...high.map(card => ({ cardId: card.id, grade: 'high', need: spec.needHigh })), ...low.map(card => ({ cardId: card.id, grade: 'low', need: spec.needLow }))];
  }
  /** 阵图里每张卡现在备好没有。holdings：{ inventory: {卡号: 张数}, stages: {卡号: 参悟阶段} } */
  function lineupView(quest, holdings) {
    const cards = global.SpiritCards, trial = holdings?.trial === true;   // 试玩身份：阵图当作已经收藏、已经参悟到要求的阶段
    return quest.lineup.map((slot, index) => {
      const card = cards.getCard(slot.cardId);
      let have = integer(holdings.inventory?.[slot.cardId], 1) ? holdings.inventory[slot.cardId] : 0, stage = integer(holdings.stages?.[slot.cardId], 0, 4) ? holdings.stages[slot.cardId] : 0;
      if (trial) { have = Math.max(1, have); stage = Math.max(stage, slot.need); }
      return { slot: index, cardId: slot.cardId, title: card?.title || slot.cardId, rarity: card?.rarity || 'C', chapterId: card?.chapterId || '', grade: slot.grade, need: slot.need, needName: STUDY_STAGES[slot.need],
        owned: have > 0, stage, stageName: STUDY_STAGES[stage], ready: have > 0 && stage >= slot.need };
    });
  }

  // ---------- 五、挑战 ----------
  function questOf(account, speciesId) { const q = account.quests[speciesId]; if (!q) fail('pet_quest_missing', '还没有开启这一章的挑战。'); return q; }
  // ---------- 试玩身份（2026-12-03 用户：“教师试玩版的灵田，可以挑战所有的章节，然后解锁所有的灵宠”） ----------
  // 老师从学生版测试页进来的测试账号（王不凡）。云函数认出这个身份后在 env 里给 trial: true（holdings 里也带一份），规则在五处放开：
  //   ① 不看境界，七章随时可以开，结缘以后还能再闯（不限轮数）；② 阵图当作已经备齐；③ 每关不限每天的次数；
  //   ④ 后四只：四章各完成过一次就能开宝箱，每开一次得一只还没有的，不用重闯、不限两轮两只，开到四只都结缘为止；
  //   ⑤ 卡池不看本班的授课范围、各项费用不扣——这两项在云函数里（pets/pet-service.ts）：给的卡池是整门课的，记账时不扣。
  // 学生一律不带 trial，下面每一处在 trial 不是 true 时都和原来一样。
  /** 这只灵宠现在处在哪一步（给界面和后台判断用）。trial：试玩身份 */
  function ladderStatus(account, speciesId, realm, trial, cfg) {
    const item = LADDER_MAP[speciesId], q = account.quests[speciesId], draws = account.chest.rounds.length, top = CHEST_SPECIES.includes(speciesId);
    const has = owns(account, speciesId), reached = Number.isInteger(realm) && realm >= item.realm;
    if (trial === true) {
      if (q?.status === 'running') return 'running';
      if (has) return 'available';                                   // 已结缘：可以再闯一遍
      if (q?.status === 'cleared') return top ? 'cleared' : 'summonable';
      return 'available';
    }
    if (!top) {   // 鹿、狐、虎：完成本章 → 用悟玉召唤 → 结缘，只走一遍
      // 冬日礼物以后（阶段 380）：鹿已经送了，这一章是入门故事——没走完的随时可以闯（不收费、不用召唤），走完就到头
      if (speciesId === 'deer' && deerGifted(account)) return q?.status === 'running' ? 'running' : q?.status === 'cleared' ? 'owned' : 'available';
      if (has) return 'owned';
      if (q?.status === 'running') return 'running';
      if (q?.status === 'cleared') return 'summonable';
      return reached ? 'available' : 'locked';
    }
    // 凤、麟、龙、兔：四章都完成一轮开一次宝箱，最多两轮。第二轮四章都要再闯一遍——连第一轮已经开出来、已经结缘的那一只也要
    //（2026-12-02 用户：“如果再完成一轮四灵宠的挑战任务，可以再抽一轮”），所以“已结缘”不挡第二轮；两轮开完（或已达拥有上限）才算到头
    if (q?.status === 'running') return 'running';
    if (q?.status === 'cleared' && q.round > draws) return 'cleared';   // 这一轮已完成，等另外几章或等开宝箱
    if (draws >= 2 || chestOwned(account).length >= chestMaxOwned(account, cfg)) return has ? 'owned' : 'closed';
    return reached ? 'available' : 'locked';
  }
  /** 开一轮挑战：只改档案里的挑战记录；灵石、草药、丹药、悟玉由云函数在同一笔事务里扣 */
  function startQuest(account, speciesId, env, now) {
    if (!own(LADDER_MAP, speciesId)) fail('pet_species_unknown', '请选择图鉴中的灵宠。');
    const trial = env.trial === true, item = LADDER_MAP[speciesId], status = ladderStatus(account, speciesId, env.realm, trial, env.config);
    if (status === 'locked') fail('pet_quest_realm', `修为到${REALM_NAMES[item.realm]}才能挑战这一章。`);
    if (status !== 'available') fail('pet_quest_state', status === 'running' ? '这一章的挑战正在进行。' : status === 'owned' ? (speciesId === 'deer' && deerGifted(account) ? '这一章入门故事已经走完了。' : '这只灵宠已经与你结缘。') :status === 'cleared' ? '这一章这一轮已经完成，等另外几章完成就能开宝箱。' : status === 'summonable' ? '这一章已经完成，可以召唤了。' : '这一章现在不能再开启。');
    if (!poolEnough(speciesId, env.pool)) fail('pet_quest_pool', '这一章对应的道藏卡牌还不够，等老师讲到这里再来。');
    // 试玩身份再闯不限轮数：轮次记到 2 为止（档案里轮次只认 1、2；试玩身份的宝箱不看轮次）
    const previous = account.quests[speciesId], round = previous ? (trial ? Math.min(2, previous.round + 1) : previous.round + 1) : 1;
    if (round > 2) fail('pet_quest_state', '这一章最多挑战两轮。');
    const runId = 'pq.' + speciesId + '.' + round + '.' + Math.floor(now).toString(36);
    // 限时活动（阶段 402）：开章不收灵石的，记下这一轮还没收（stonesPaid: false），召唤、开宝箱时再收；本来就不要灵石的（入门故事、老师设成 0）当已经收过
    const promo = promoOf(env, now), fee = feeOf(speciesId, env.config, account, promo), full = feeOf(speciesId, env.config, account), later = promo.deferStones ? full.stones : 0;
    const quest = { round, status: 'running', runId, stonesPaid: later <= 0, courseId: env.courseId, startedAt: Math.floor(now), clearedAt: 0, awarded: previous ? previous.awarded === true : false, rerolls: 0, seed: String(env.seed),
      lineup: drawLineup(speciesId, env.pool, env.seed + ':lineup:0'), seen: [],
      stages: item.stages.map((type, index) => ({ type, status: index === 0 ? 'open' : 'locked', tries: { day: '', count: 0 }, play: null })) };
    account.quests[speciesId] = quest; touch(account, now);
    return { ok: true, speciesId, round, runId, fee, stonesLater: later };
  }
  /** 换掉阵图里的一张（同档里再抽一张不重复的）；费用由云函数扣灵石 */
  function rerollCard(account, speciesId, slot, env, now) {
    const quest = questOf(account, speciesId), costs = env.config.quest.rerolls;
    if (quest.status !== 'running') fail('pet_quest_state', '这一章已经完成。');
    if (!integer(slot, 0, quest.lineup.length - 1)) fail('pet_quest_slot', '请选择阵图里的一张卡。');
    if (quest.rerolls >= costs.length) fail('pet_quest_reroll_limit', `每轮最多换 ${costs.length} 张。`);
    if (quest.stages.some(s => s.type === 'duel' && (s.status === 'active' || s.status === 'done'))) fail('pet_quest_locked', '斗法已经开始，阵图不能再换。');
    const target = quest.lineup[slot], spec = LADDER_MAP[speciesId].lineup, taken = new Set(quest.lineup.map(item => item.cardId));
    const candidates = env.pool.filter(card => !taken.has(card.id) && (target.grade === 'high' ? (HIGH.includes(card.rarity) || (spec.allowUR && card.rarity === 'UR')) : LOW.includes(card.rarity)));
    if (!candidates.length) fail('pet_quest_pool', '这一档没有别的卡可以换了。');
    const pick = shuffled(candidates, seeded(quest.seed + ':reroll:' + quest.rerolls + ':' + slot))[0];
    const stones = stonesOf(costs[quest.rerolls], env.config);
    quest.lineup[slot] = { cardId: pick.id, grade: target.grade, need: target.need }; quest.rerolls++; touch(account, now);
    return { ok: true, speciesId, slot, cardId: pick.id, stones };
  }

  /** 阵图里有没有混进别的课的卡（2026-12-09 以前从另一门课进来“换一张”，会换进那门课的卡，从此在开章那门课里永远备不齐） */
  const strayCard = (quest, slot) => !!global.SpiritCards?.getCourse(quest.courseId) && global.SpiritCards.getCard(slot.cardId)?.courseId !== quest.courseId;
  const hasStray = quest => record(quest) && quest.status === 'running' && Array.isArray(quest.lineup) && quest.lineup.some(slot => strayCard(quest, slot)) && !quest.stages.some(s => s.type === 'duel' && s.status === 'active');
  /** 把混进来的换回开章那门课的：同一档（高阶／低阶），先挑同品阶的。pool：这一章在那门课的卡池。论道正打着时不动（hasStray 已经挡住） */
  function mendLineup(quest, speciesId, pool) {
    if (!hasStray(quest)) return false;
    const spec = LADDER_MAP[speciesId].lineup, fits = (slot, card) => slot.grade === 'high' ? HIGH.includes(card.rarity) || (spec.allowUR && card.rarity === 'UR') : LOW.includes(card.rarity);
    let changed = false;
    quest.lineup.forEach((slot, index) => {
      if (!strayCard(quest, slot)) return;
      const taken = new Set(quest.lineup.map(item => item.cardId)), rarity = global.SpiritCards.getCard(slot.cardId)?.rarity;
      const open = list => list.filter(card => !taken.has(card.id) && fits(slot, card));
      let choices = open(pool); if (!choices.length) choices = open(chapterPool(speciesId, quest.courseId, null));
      const same = choices.filter(card => card.rarity === rarity); if (same.length) choices = same;
      if (!choices.length) return;
      quest.lineup[index] = { cardId: shuffled(choices, seeded(quest.seed + ':mend:' + index))[0].id, grade: slot.grade, need: slot.need }; changed = true;
    });
    return changed;
  }

  // ---------- 挑战按课程分开（2026-12-10 阶段 388） ----------
  // 用户：“灵宠挑战需要的卡牌，习经班级的同学用的是习经的卡牌，政经班级的同学用的是政经的卡牌”。
  // 灵宠档案跟人走、两门课共用一份（灵宠、成长、技能、宝箱、照料都只有一份），但每一章的挑战记录各门课各记各的：
  //   account.quests 里只摆“这次进来的这门课”的；别的课的收在 account.parked[课程编号] 里，下次从那门课进来再换回来，进度原样。
  //   这样从哪门课进来，看到的阵图、出的题就都是哪门课的。只修一门课的同学没有 parked，档案一个字不变。
  // 以前（12-09 阶段 373）是“一章始终按开章那门课”：两门课都修的同学、老师的试玩账号从另一门课进来，会看到另一门课的卡。
  // 云函数每次读出档案先调一次（pets/pet-service.ts 的 load）。没记课程的旧记录、认不出的课程编号：当作这门课的，不动。返回 true＝这次动过。
  function alignQuests(account, courseId) {
    const cards = global.SpiritCards;
    if (!cards || !cards.getCourse(courseId) || !record(account) || !record(account.quests)) return false;
    const parked = record(account.parked) ? account.parked : {};
    let moved = false;
    for (const [speciesId, quest] of Object.entries(account.quests)) {
      const home = record(quest) ? quest.courseId : undefined;
      if (typeof home !== 'string' || home === courseId || !cards.getCourse(home)) continue;
      if (!record(parked[home])) parked[home] = {};
      parked[home][speciesId] = quest; delete account.quests[speciesId]; moved = true;
    }
    const mine = parked[courseId];
    if (record(mine)) {
      for (const [speciesId, quest] of Object.entries(mine)) {
        if (account.quests[speciesId]) continue;   // 位置上有一份没记课程的旧记录：留着它，收起来的那一份不动
        account.quests[speciesId] = quest; delete mine[speciesId]; moved = true;
      }
      if (!Object.keys(mine).length) delete parked[courseId];
    }
    if (Object.keys(parked).length) account.parked = parked; else delete account.parked;
    return moved;
  }

  // ----- 出题（只在云函数里：要完整题库） -----
  // 灵宠档案跟人走、两门课共用一份：修政经又修习经的同学（老师的试玩账号王不凡也是）会在这门课开了一章、从另一门课进灵田接着闯。
  // 一章的题和卡始终用“开章那门课”的（quest.courseId）；卡池、卡册、参悟阶段由云函数按那门课给（pets/pet-service.ts 的 questEnv）。
  // 阶段 373（2026-12-09 老师：“灵宠挑战任务会有题目提取不到的情况，你看看是什么bug？尤其是老虎那个。”）：原来卡池给的是“现在进来的这门课”的，
  // 题却到“开章那门课”的题库里找，从另一门课进来时故事关一道题都取不到；老虎四关里有两关论道、卡都要参悟到“明辨”，最费日子，中间换一门课进来的机会最多。
  // 现在题按卡自己属于哪门课去找；给的几张卡万一都没有题，再一层层放宽，题库在就一定出得了题，不让同学卡住。
  function bankQuestions(cardId) {
    const banks = global.SpiritStudyCourseBanks || {}, home = global.SpiritCards?.getCard(cardId)?.courseId;
    const bank = banks[home]?.cards?.[cardId]?.questions;
    return Array.isArray(bank) ? bank.filter(q => record(q) && typeof q.id === 'string' && Array.isArray(q.options) && integer(q.answer, 0, q.options.length - 1)) : [];
  }
  /** 从给定的几张卡里抽一道这一轮还没出过的题，选项顺序打乱。都出过了，从最久没出的四分之一里再抽；
   *  这几张卡一道题都没有（正常不会）就放宽：阵图里的卡 → 这一章全部的卡 → 这门课全部的卡 → 所有课的卡 */
  function drawQuestion(quest, speciesId, cardIds, tag) {
    const random = seeded(quest.seed + ':q:' + tag + ':' + quest.seen.length), cards = global.SpiritCards;
    const lastSeen = new Map(quest.seen.map((id, index) => [id, index])), courseCards = id => (cards.getCourse(id)?.cards || []).map(card => card.id);
    const circles = [() => cardIds, () => quest.lineup.map(slot => slot.cardId), () => chapterPool(speciesId, quest.courseId, null).map(card => card.id), () => courseCards(quest.courseId),
      () => Object.keys(global.SpiritStudyCourseBanks || {}).flatMap(courseCards)];
    let candidates = [];
    for (const circle of circles) {
      const list = circle();
      for (const cardId of shuffled(list, random)) { const fresh = bankQuestions(cardId).filter(q => !lastSeen.has(q.id)); if (fresh.length) { candidates = fresh.map(q => ({ cardId, q })); break; } }
      if (!candidates.length) {
        const all = list.flatMap(cardId => bankQuestions(cardId).map(q => ({ cardId, q }))).sort((a, b) => lastSeen.get(a.q.id) - lastSeen.get(b.q.id));
        candidates = all.slice(0, Math.ceil(all.length / 4));
      }
      if (candidates.length) break;
    }
    if (!candidates.length) fail('pet_questions_unavailable', '这一章的题目暂时取不到，请稍后再试。');
    const { cardId, q } = candidates[Math.floor(random() * candidates.length)];
    const order = shuffled(q.options.map((text, index) => index), random), card = cards.getCard(cardId);
    quest.seen = [...quest.seen.filter(id => id !== q.id), q.id].slice(-240);
    return { sourceId: q.id, cardId, cardTitle: card?.title || '', prompt: q.prompt, options: order.map((index, position) => ({ id: 'o' + position, text: q.options[index] })),
      answerId: 'o' + order.indexOf(q.answer), explanation: typeof q.explanation === 'string' ? q.explanation : '' };
  }
  // 论道关：题旁边显示的是出的那张卡（playedId），题本来就出自它；只有放宽出题时才会出自别的卡
  const publicQuestion = q => q ? { cardId: q.playedId || q.cardId, cardTitle: q.cardTitle, prompt: q.prompt, options: q.options.map(o => ({ id: o.id, text: o.text })), second: q.second === true } : null;
  /** 故事关从哪些卡里出题：这一章卡池里、阵图以外的卡（只算开章那门课的）；没有就用阵图里的 */
  function storyCards(quest, pool) {
    const lineup = quest.lineup.map(slot => slot.cardId), cards = global.SpiritCards, home = !!cards?.getCourse(quest.courseId);
    const others = pool.map(card => card.id).filter(id => !lineup.includes(id) && (!home || cards.getCard(id)?.courseId === quest.courseId));
    return others.length ? others : lineup;
  }
  const storyOf = (speciesId, stageIndex) => { const stage = global.SpiritPetStories?.species?.[speciesId]?.stages?.[stageIndex]; if (!stage) fail('pet_story_missing', '这一关的故事还没有准备好。'); return stage; };

  function stageOf(quest, stageIndex) {
    if (!integer(stageIndex, 0, quest.stages.length - 1)) fail('pet_quest_stage', '请选择这一章里的一关。');
    return quest.stages[stageIndex];
  }
  /** 开始（或重来）一关。day：学习日（云函数给）。斗法关要先核对阵图备齐 */
  function beginStage(account, speciesId, stageIndex, env, now) {
    const quest = questOf(account, speciesId), stage = stageOf(quest, stageIndex), cfg = env.config;
    if (quest.status !== 'running') fail('pet_quest_state', '这一章已经完成。');
    if (stage.status === 'locked') fail('pet_quest_locked', '先完成前面的关。');
    if (stage.status === 'done') fail('pet_quest_state', '这一关已经过了。');
    if (stage.status === 'active' && stage.play) return { ok: true, resumed: true };
    if (stage.tries.day !== env.day) stage.tries = { day: env.day, count: 0 };
    if (env.trial !== true && stage.tries.count >= cfg.quest.triesPerDay) fail('pet_quest_tries', `这一关今天已经试过 ${cfg.quest.triesPerDay} 次，明天早上 6 点以后再来。`);
    if (stage.type === 'story') {
      const story = storyOf(speciesId, stageIndex), quizzes = story.nodes.filter(node => node.kind === 'quiz').length;
      stage.play = { node: 0, score: 0, max: quizzes * 2, answered: 0, quiz: null, feedback: null };
    } else {
      const view = lineupView(quest, env.holdings), missing = view.filter(item => !item.ready);
      if (missing.length) fail('pet_quest_lineup', `阵图还没备齐：${missing.slice(0, 3).map(item => `《${item.title}》${item.owned ? '要参悟到“' + item.needName + '”' : '还没有收藏'}`).join('；')}${missing.length > 3 ? '……' : ''}。`);
      const hand = view.map(item => ({ cardId: item.cardId, power: Math.round(POWER[item.rarity] * (1 + 0.1 * Math.max(0, item.stage - 1))), left: 2 }));
      const potential = hand.reduce((sum, card) => sum + card.power * 2, 0), barrier = Math.max(10, Math.round(potential * cfg.quest.duelBarrierPct / 100));
      stage.play = { hearts: cfg.quest.duelHearts, heartsMax: cfg.quest.duelHearts, barrier, barrierMax: barrier, hand, round: 0, quiz: null, feedback: null, last: null };
    }
    stage.status = 'active'; stage.tries.count++; touch(account, now);
    return { ok: true, resumed: false };
  }
  function finishStage(account, speciesId, quest, stageIndex, passed, now) {
    const stage = quest.stages[stageIndex];
    stage.play = null;
    if (!passed) { stage.status = 'open'; return { passed: false, cleared: false }; }
    stage.status = 'done';
    if (stageIndex + 1 < quest.stages.length) { quest.stages[stageIndex + 1].status = 'open'; return { passed: true, cleared: false }; }
    quest.status = 'cleared'; quest.clearedAt = Math.floor(now);
    return { passed: true, cleared: true };
  }
  /** 故事关往下走到下一道题（或读完）。叙述和选择节点不用问后台：网页自己有故事脚本，一段段显示、选择只影响回应的话；
   * 这样一关只有“开始、到每道题、作答、读完”几次请求（灵田每人每天有操作次数上限，后台按次计费）。读完时按灵契值判定过没过 */
  function advanceStory(account, speciesId, stageIndex, env, now) {
    const quest = questOf(account, speciesId), stage = stageOf(quest, stageIndex), play = stage.play;
    if (stage.type !== 'story' || stage.status !== 'active' || !play) fail('pet_quest_state', '这一关还没有开始。');
    if (play.quiz) fail('pet_quest_pending', '先回答眼前这道题。');
    const story = storyOf(speciesId, stageIndex);
    while (play.node < story.nodes.length && story.nodes[play.node].kind !== 'quiz') play.node++;
    play.feedback = null;
    if (play.node >= story.nodes.length) {   // 读完了：按灵契值判定
      const need = Math.ceil(play.max * env.config.quest.storyPassPct / 100), passed = play.score >= need, score = play.score, max = play.max;
      const done = finishStage(account, speciesId, quest, stageIndex, passed, now); touch(account, now);
      return { ok: true, finished: true, score, max, need, ...done };
    }
    play.quiz = { ...drawQuestion(quest, speciesId, storyCards(quest, env.pool), 's' + stageIndex + 'n' + play.node), second: false };
    touch(account, now);
    return { ok: true, finished: false, node: play.node };
  }
  /** 作答：故事关的题，或斗法关出牌以后的题 */
  function answerStage(account, speciesId, stageIndex, optionId, env, now) {
    const quest = questOf(account, speciesId), stage = stageOf(quest, stageIndex), play = stage.play;
    if (stage.status !== 'active' || !play || !play.quiz) fail('pet_quest_state', '现在没有要回答的题。');
    const q = play.quiz;
    if (typeof optionId !== 'string' || !q.options.some(option => option.id === optionId)) fail('pet_quest_option', '请选择本题中的一个选项。');
    const correct = optionId === q.answerId, feedback = { correct, selectedOptionId: optionId, correctOptionId: q.answerId, explanation: q.explanation, cardId: q.cardId, cardTitle: q.cardTitle };
    if (stage.type === 'story') {
      if (correct) { play.score += q.second ? 1 : 2; play.quiz = null; play.answered++; play.node++; }
      else if (!q.second) {   // 第一次答错：看解析，换一题再答，这一题只算一半
        play.quiz = { ...drawQuestion(quest, speciesId, storyCards(quest, env.pool), 's' + stageIndex + 'n' + play.node + 'b'), second: true };
      } else { play.quiz = null; play.answered++; play.node++; }
      play.feedback = feedback; touch(account, now);
      return { ok: true, correct, feedback, finished: false };
    }
    const playedId = q.playedId || q.cardId, card = play.hand.find(item => item.cardId === playedId);
    play.quiz = null; play.round++;
    let damage = 0;
    if (correct) { damage = card ? card.power : 0; play.barrier = Math.max(0, play.barrier - damage); } else play.hearts = Math.max(0, play.hearts - 1);
    play.feedback = feedback; play.last = { correct, damage, cardId: playedId };
    const exhausted = play.hand.every(item => item.left <= 0), final = { barrier: play.barrier, barrierMax: play.barrierMax, hearts: play.hearts, heartsMax: play.heartsMax };
    let result = { finished: false };
    if (play.barrier <= 0) result = { finished: true, final, ...finishStage(account, speciesId, quest, stageIndex, true, now) };
    else if (play.hearts <= 0 || exhausted) result = { finished: true, final, reason: play.hearts <= 0 ? 'hearts' : 'cards', ...finishStage(account, speciesId, quest, stageIndex, false, now) };
    touch(account, now);
    return { ok: true, correct, damage, feedback, ...result };
  }
  /** 斗法关出一张卡：出题（这张卡的题） */
  function playCard(account, speciesId, stageIndex, cardId, env, now) {
    const quest = questOf(account, speciesId), stage = stageOf(quest, stageIndex), play = stage.play;
    if (stage.type !== 'duel' || stage.status !== 'active' || !play) fail('pet_quest_state', '斗法还没有开始。');
    if (play.quiz) fail('pet_quest_pending', '先回答眼前这道题。');
    const card = play.hand.find(item => item.cardId === cardId);
    if (!card) fail('pet_quest_card', '请从阵图里选一张卡。');
    if (card.left <= 0) fail('pet_quest_card_used', '这张卡这一关已经出过两次了。');
    card.left--; play.feedback = null;
    play.quiz = { ...drawQuestion(quest, speciesId, [cardId], 'd' + stageIndex + 'r' + play.round), second: false, playedId: cardId };
    touch(account, now);
    return { ok: true, cardId };
  }
  function publicStage(stage, index, speciesId, cfg, day, trial) {
    const story = global.SpiritPetStories?.species?.[speciesId]?.stages?.[index], tries = stage.tries.day === day ? stage.tries.count : 0;
    const out = { index, type: stage.type, title: story?.title || (stage.type === 'duel' ? '斗法' : '故事'), status: stage.status, triesLeft: trial === true ? 99 : Math.max(0, cfg.quest.triesPerDay - tries), play: null };
    const play = stage.play;
    if (play && stage.type === 'story') out.play = { node: play.node, total: story?.nodes?.length || 0, score: play.score, max: play.max, need: Math.ceil(play.max * cfg.quest.storyPassPct / 100), answered: play.answered, quiz: publicQuestion(play.quiz), feedback: play.feedback ? { ...play.feedback } : null };
    if (play && stage.type === 'duel') out.play = { hearts: play.hearts, heartsMax: play.heartsMax, barrier: play.barrier, barrierMax: play.barrierMax, round: play.round, hand: play.hand.map(card => ({ ...card })), quiz: publicQuestion(play.quiz), feedback: play.feedback ? { ...play.feedback } : null, last: play.last ? { ...play.last } : null };
    return out;
  }

  // ---------- 六、召唤与宝箱 ----------
  /** 把一只灵宠放进档案（字段与包内 adoptPet 生成的一致）；第一次得到灵宠时送 3 份云露灵谷、3 份灵泉水 */
  function grantPet(account, speciesId, now) {
    const Pets = global.SpiritPetCore, data = account.pets, species = Pets.SPECIES_MAP[speciesId];
    if (!species) fail('pet_species_unknown', '请选择图鉴中的灵宠。');
    if (owns(account, speciesId)) fail('pet_already_owned', '这只灵宠已经与你结缘。');
    now = Math.floor(now);
    const first = !data.starterClaimed;
    data.collection.push({ id: speciesId, speciesId, name: species.name, stage: 1, growth: 0, purity: 0, bond: 10, satiety: 80, resting: false, adoptedAt: now, evolvedAt: 0, lastFedAt: now,
      lastInteractionAt: now, lastInteractionKind: 'adopt', lastBondAt: 0, trial: null, lastForageAt: 0, lastForage: null });
    data.starterClaimed = true; data.activeId = speciesId;
    account.care.hydration[speciesId] = { value: 80, at: now };
    const gifts = {};
    if (first && !account.gifts.starter) { data.inventory.cloudgrain = Math.min(9999, data.inventory.cloudgrain + 3); account.care.water.springwater = Math.min(9999, account.care.water.springwater + 3); account.gifts.starter = true; gifts.cloudgrain = 3; gifts.springwater = 3; }
    if (!Pets.valid(data)) fail('pet_save_invalid', '灵宠档案暂无法保存，请稍后再试。');
    touch(account, now);
    return { petId: speciesId, gifts };
  }
  /** 鹿、狐、虎：完成本章以后召唤，缴悟玉；活动期间开的章，灵石也在这时收（阶段 402）。灵石、悟玉由云函数在同一笔事务里扣 */
  function summonPet(account, speciesId, env, now) {
    if (!own(LADDER_MAP, speciesId) || CHEST_SPECIES.includes(speciesId)) fail('pet_summon_chest', '这只灵宠要集齐四章、从宝箱里得。');
    if (owns(account, speciesId)) fail('pet_already_owned', '这只灵宠已经与你结缘。');
    if (account.quests[speciesId]?.status !== 'cleared') fail('pet_summon_locked', '先完成这一章的挑战，才能召唤。');
    const cost = summonCost(account, speciesId, env.config, promoOf(env, now)), granted = grantPet(account, speciesId, now);
    if (stonesOwed(account.quests[speciesId])) account.quests[speciesId].stonesPaid = true;   // 这一章的灵石收过了，只收这一次
    return { ok: true, ...granted, jade: cost.jade, stones: cost.stones, full: cost.full };
  }
  /** 冬日礼物（阶段 380）：还没结缘的送一只瑶光鹿（从幼年养起；已经有灵宠跟着的，跟着的那只不换），记下这次退回了什么。
   *  refund：{stones, herbs, pills, jade}，由云函数按操作记录算好，并在同一笔事务里加回灵田存档和静修账簿；records：从几条记录里算出来的。每人只办一次 */
  function giveDeer(account, refund, records, now) {
    if (deerGifted(account)) fail('pet_gift_done', '冬日礼物已经领过了。');
    now = Math.floor(now);
    const counts = map => Object.fromEntries(Object.entries(record(map) ? map : {}).filter(([, n]) => integer(n, 1, 1e7)).map(([id, n]) => [id, n]));
    const clean = { stones: integer(refund?.stones, 0, 1e9) ? refund.stones : 0, herbs: counts(refund?.herbs), pills: counts(refund?.pills), jade: integer(refund?.jade, 0, 1e8) ? refund.jade : 0 };
    const has = owns(account, 'deer'), following = account.pets.activeId;
    let starter = null;
    if (!has) {
      const granted = grantPet(account, 'deer', now);
      if (following) account.pets.activeId = following;   // 已经有灵宠跟着出来的，照旧是那一只
      if (Object.keys(granted.gifts).length) starter = granted.gifts;
    }
    const kept = record(records) ? Object.fromEntries(['quest', 'reroll', 'summon', 'log'].filter(key => integer(records[key], 1, 1000)).map(key => [key, records[key]])) : {};
    account.deerGift = { at: now, granted: !has, refund: clean, records: kept, seenAt: 0, ...(starter ? { starter } : {}) };
    touch(account, now);
    return { ok: true, granted: !has, refund: clone(clean), starter };
  }
  // ---------- 冬日红绒帽（阶段 380；老师 12-09 的要求：灵宠可以戴的帽子，每年只在 12 月出售和显示，其余月份不出售也不显示） ----------
  // env.winter：云函数按服务器时间算的冬日限定窗口（winter-season.js 的 info）。买一次，所有灵宠都能戴；每只可以单独戴上、摘下（默认戴着）
  function buyHat(account, env, now) {
    if (!env.winter || !env.winter.open) fail('pet_winter_closed', '冬日红绒帽只在每年 12 月出售。');
    if (record(account.hat)) fail('pet_hat_owned', '冬日红绒帽已经置办过了，每只灵宠都能戴。');
    account.hat = { at: Math.floor(now), off: [] }; touch(account, now);
    return { ok: true, hat: true, stones: env.config.hat.stones };
  }
  function wearHat(account, speciesId, on, env, now) {
    if (!env.winter || !env.winter.open) fail('pet_winter_closed', '冬日红绒帽只在每年 12 月戴，明年 12 月会自动再戴上。');
    if (!record(account.hat)) fail('pet_hat_missing', '先置办冬日红绒帽。');
    if (!own(LADDER_MAP, speciesId) || !owns(account, speciesId)) fail('pet_not_owned', '请先与这只灵宠结缘。');
    if (typeof on !== 'boolean') fail('pet_hat_invalid', '请选择戴上或摘下。');
    const off = account.hat.off.filter(id => id !== speciesId);
    account.hat.off = on ? off : [...off, speciesId]; touch(account, now);
    return { ok: true, speciesId, on };
  }
  /** 学生在冬日礼物的对话框里点了“收下”：记下看过了（下次不再弹）。已经看过的原样返回 */
  function ackDeerGift(account, now) {
    if (!deerGifted(account)) fail('pet_gift_missing', '还没有冬日礼物可以收。');
    if (account.deerGift.seenAt) return { ok: true, seen: true, already: true };
    account.deerGift.seenAt = Math.max(1, Math.floor(now)); touch(account, now);
    return { ok: true, seen: true };
  }
  /** 给界面的冬日礼物（不含任何别人的东西）：pending＝办好了、还没点“收下” */
  function deerGiftView(account) {
    if (!deerGifted(account)) return null;
    const g = account.deerGift;
    return { at: g.at, granted: g.granted, refund: clone(g.refund), starter: g.starter ? clone(g.starter) : null, seen: g.seenAt > 0, pending: !g.seenAt };
  }
  /** 宝箱现在能不能开、各自的概率（公示用）。trial：试玩身份——四章各完成过一次（已结缘的那一章算完成）就能接着开，开到四只都结缘 */
  function chestInfo(account, cfg, trial) {
    trial = trial === true;
    const draws = account.chest.rounds.length, owned = chestOwned(account), round = draws + 1, maxOwned = trial ? CHEST_SPECIES.length : chestMaxOwned(account, cfg);
    const progress = CHEST_SPECIES.map(id => ({ speciesId: id, cleared: trial ? (owned.includes(id) || account.quests[id]?.status === 'cleared') : account.quests[id]?.status === 'cleared' && account.quests[id].round >= round }));
    const closed = trial ? owned.length >= CHEST_SPECIES.length : draws >= 2 || owned.length >= maxOwned;
    const candidates = CHEST_SPECIES.filter(id => !owned.includes(id));
    let odds = [];
    if (!closed && candidates.length) {
      const others = candidates.filter(id => id !== 'rabbit');
      // 只剩兔没有结缘时一定开出兔；尚未拥有后四只时按首抽概率，已有至少 1 只后四只灵宠时按二抽概率
      const rabbit = candidates.includes('rabbit') ? (!others.length ? 100 : owned.length === 0 ? cfg.chest.rabbitFirstPct : cfg.chest.rabbitSecondPct) : 0;
      odds = candidates.map(id => ({ speciesId: id, pct: id === 'rabbit' ? rabbit : (100 - rabbit) / Math.max(1, others.length) }));
    }
    return { round, draws, closed, eligible: !closed && progress.every(item => item.cleared), progress, odds, maxOwned };
  }
  /** 冬夜免费赠送的「三箱藏灵契」开箱概率（只看尚未结缘的后四只灵宠） */
  function chestGiftOdds(account, cfg) {
    const owned = chestOwned(account), candidates = CHEST_SPECIES.filter(id => !owned.includes(id));
    if (!candidates.length) return [];
    const others = candidates.filter(id => id !== 'rabbit');
    const rabbit = candidates.includes('rabbit') ? (!others.length ? 100 : owned.length === 0 ? cfg.chest.rabbitFirstPct : cfg.chest.rabbitSecondPct) : 0;
    return candidates.map(id => ({ speciesId: id, pct: id === 'rabbit' ? rabbit : (100 - rabbit) / Math.max(1, others.length) }));
  }
  /** 给界面的冬夜「三箱藏灵契」免费开箱礼物状态 */
  function chestGiftView(account, cfg, calNow) {
    const open = chestGiftOpen(calNow), done = chestGifted(account);
    const bonus = { tonic: cfg.chest.tonic, feeCoupon: cfg.chest.feeCoupon, doubleQi: cfg.chest.doubleQi === true };
    if (done) {
      const g = account.chestGift;
      return { open: true, pending: false, done: true, startsAt: CHEST_GIFT_FROM, at: g.at, pick: g.pick, result: g.result, granted: g.granted,
        boxes: g.boxes.slice(), bonus: g.bonus ? clone(g.bonus) : null, starter: g.starter ? clone(g.starter) : null, odds: [] };
    }
    return { open, pending: open, done: false, startsAt: CHEST_GIFT_FROM, odds: open ? chestGiftOdds(account, cfg) : [], bonus };
  }
  /** 开启冬夜免费赠送的一次「三箱藏灵契」（北京时间 2026-12-24 20:00 起生效）：不限境界与四章印记、不耗灵石悟玉、不占原有两轮次数 */
  function openChestGift(account, index, env, now) {
    const cfg = env.config, cal = Number.isFinite(env.calendarNow) ? env.calendarNow : now;
    if (!chestGiftOpen(cal)) fail('pet_chest_gift_closed', '这份冬日礼物将在 12 月 24 日晚上 8 点准时开启。');
    if (chestGifted(account)) fail('pet_chest_gift_done', '这次免费赠送的三箱藏灵契已经开启过了。');
    if (!integer(index, 0, 2)) fail('pet_chest_index', '请选三个宝箱里的一个。');
    const odds = chestGiftOdds(account, cfg), at = Math.floor(now);
    let result, boxes = [null, null, null], granted = false, starter = null;
    if (odds.length) {
      let roll = env.random() * 100;
      result = odds[odds.length - 1].speciesId;
      for (const item of odds) { if (roll < item.pct) { result = item.speciesId; break; } roll -= item.pct; }
      const rest = shuffled(odds.map(item => item.speciesId).filter(id => id !== result), env.random);
      boxes[index] = result;
      let cursor = 0;
      for (let i = 0; i < 3; i++) if (boxes[i] === null) boxes[i] = rest[cursor++] || null;
      const g = grantPet(account, result, at);
      granted = true;
      if (Object.keys(g.gifts || {}).length) starter = g.gifts;
    } else {
      const all = shuffled(CHEST_SPECIES, env.random);
      result = all[0];
      boxes = [all[0], all[1], all[2]];
      boxes[index] = result;
    }
    const bonus = (granted && result === 'rabbit') ? null : { tonic: cfg.chest.tonic, feeCoupon: cfg.chest.feeCoupon, doubleQi: cfg.chest.doubleQi === true };
    if (bonus?.doubleQi) account.buffs.doubleQiDay = env.day;
    account.chestGift = { at, pick: index, result, granted, boxes, bonus, ...(starter ? { starter } : {}) };
    touch(account, at);
    return { ok: true, gift: true, at, pick: index, result, granted, petId: result, boxes, bonus, ...(starter ? { gifts: starter, starter } : { gifts: {} }), stones: 0 };
  }
  /** 三个宝箱选一个。random：0—1 的随机数（云函数用真随机）。返回开出的灵宠、另外两箱里是什么（只是展示）、附带奖励 */
  function openChest(account, index, env, now) {
    const cfg = env.config, info = chestInfo(account, cfg, env.trial === true);
    if (!integer(index, 0, 2)) fail('pet_chest_index', '请选三个宝箱里的一个。');
    if (info.closed) fail('pet_chest_closed', env.trial === true ? '这四只灵宠都已经结缘了。' : `宝箱最多开两轮，这四只灵宠你最多拥有 ${info.maxOwned} 只。`);
    if (!info.eligible) fail('pet_chest_locked', '凤、麟、龙、兔四章的挑战都完成这一轮，才能开宝箱。');
    const cost = chestCost(account, cfg, promoOf(env, now), env.trial === true);   // 活动期间开的章，灵石在开宝箱时收（阶段 402）；由云函数在同一笔事务里扣
    let roll = env.random() * 100, result = info.odds[info.odds.length - 1].speciesId;
    for (const item of info.odds) { if (roll < item.pct) { result = item.speciesId; break; } roll -= item.pct; }
    const rest = shuffled(info.odds.map(item => item.speciesId).filter(id => id !== result), env.random);
    const boxes = [null, null, null]; boxes[index] = result;
    let cursor = 0; for (let i = 0; i < 3; i++) if (boxes[i] === null) boxes[i] = rest[cursor++] || null;
    const granted = grantPet(account, result, now);
    const bonus = result === 'rabbit' ? null : { tonic: cfg.chest.tonic, feeCoupon: cfg.chest.feeCoupon, doubleQi: cfg.chest.doubleQi === true };
    if (bonus?.doubleQi) account.buffs.doubleQiDay = env.day;
    account.chest.rounds.push({ at: Math.floor(now), round: info.round, pick: index, result, boxes, bonus });
    for (const id of cost.owed) account.quests[id].stonesPaid = true;   // 这一轮四章的灵石都收过了，只收这一次
    touch(account, now);
    return { ok: true, round: info.round, pick: index, result, boxes, bonus, ...granted, stones: cost.stones, full: cost.full, owed: cost.owed };
  }

  // ---------- 七、灵石 ⇄ 悟玉 ----------
  /** 今天的牌价＝昨天的牌价按昨天的净流向调一步（买悟玉的多就涨，卖的多就跌），一天最多 stepPct%，限在上下限之间，取整到 10 */
  function nextRate(previous, cfg) {
    const e = cfg.exchange;
    if (!previous || !integer(previous.rate, 1)) return e.baseRate;
    const bought = Math.max(0, previous.bought || 0), sold = Math.max(0, previous.sold || 0), demand = bought - sold, target = Math.max(0, e.targetDaily || 0);
    // 前一天净换入的悟玉比 targetDaily 多就涨、少就落（没人换时每天回落一小步，直到有人愿意换）
    const drift = (demand - target) / (Math.abs(demand) + target + e.smoothing);
    const raw = previous.rate * (1 + e.stepPct / 100 * drift);
    return Math.min(e.maxRate, Math.max(e.minRate, Math.round(raw / 10) * 10));
  }
  /** side：buy＝用灵石买悟玉，sell＝卖悟玉换灵石。返回这一笔的灵石数 */
  function quote(rate, side, jade, cfg) {
    const spread = cfg.exchange.spreadPct / 100;
    return side === 'buy' ? Math.ceil(rate * (1 + spread) * jade) : Math.floor(rate * (1 - spread) * jade);
  }
  function exchange(account, side, jade, env, now) {
    const e = env.config.exchange;
    if (!['buy', 'sell'].includes(side) || !integer(jade, 1, 1000)) fail('pet_exchange_invalid', '请填写要兑换的悟玉数量。');
    if (account.exchange.day !== env.day) account.exchange = { day: env.day, bought: 0, sold: 0 };
    const used = side === 'buy' ? account.exchange.bought : account.exchange.sold, limit = side === 'buy' ? e.dailyBuy : e.dailySell;
    if (e.dailyBuy <= 0 && e.dailySell <= 0) fail('pet_exchange_closed', '老师没有开放灵石和悟玉的兑换。');
    if (side === 'sell' && e.dailySell <= 0) fail('pet_exchange_oneway', '悟玉不能换回灵石：只能用灵石换悟玉。');
    if (side === 'buy' && e.dailyBuy <= 0) fail('pet_exchange_oneway', '现在不能用灵石换悟玉。');
    if (used + jade > limit) fail('pet_exchange_limit', `每人每天最多${side === 'buy' ? '换入' : '换出'} ${limit} 悟玉，今天还能${side === 'buy' ? '换入' : '换出'} ${Math.max(0, limit - used)}。`);
    if (side === 'buy') account.exchange.bought += jade; else account.exchange.sold += jade;
    touch(account, now);
    return { ok: true, side, jade, stones: quote(env.rate, side, jade, env.config), rate: env.rate };
  }

  // ----- 悟玉集市：上架前的核对、手续费（挂单本身在云函数的表里，不在个人档案里） -----
  function listingCheck(jade, price, openCount, cfg) {
    const m = cfg.jadeMarket;
    if (!m.enabled) fail('pet_market_closed', '老师没有开放悟玉集市。');
    if (!integer(jade, 1, m.maxPerListing)) fail('pet_market_amount', `每单上架 1—${m.maxPerListing} 枚悟玉。`);
    if (!integer(price, m.minPrice, m.maxPrice)) fail('pet_market_price', `单价要在 ${m.minPrice}—${m.maxPrice} 灵石之间。`);
    if (openCount >= m.maxOpen) fail('pet_market_limit', `每人最多同时挂 ${m.maxOpen} 单，先撤掉一单或等卖完。`);
    return true;
  }
  const marketFee = (gross, cfg) => Math.floor(Math.max(0, gross) * cfg.jadeMarket.feePct / 100);

  // ---------- 八、照料：饮水、没精神、休养 ----------
  function hydrationAt(account, petId, now, cfg) {
    const h = account.care.hydration[petId];
    if (!h) return 0;
    return Math.max(0, h.value - Math.floor(Math.max(0, now - h.at) / ((cfg?.care?.hydrationMinutes || 30) * MINUTE)));
  }
  /** 照料状态：ok、listless（没精神）、dormant（回灵契休养）。饱食和饮水都到 0 的时刻起算 */
  function condition(account, pet, now, cfg) {
    const Pets = global.SpiritPetCore, h = account.care.hydration[pet.id] || { value: 0, at: pet.adoptedAt };
    const hungryAt = pet.lastFedAt + pet.satiety * 45 * MINUTE, thirstyAt = h.at + h.value * cfg.care.hydrationMinutes * MINUTE, since = Math.max(hungryAt, thirstyAt);
    const hours = Pets.satietyAt(pet, now) === 0 && hydrationAt(account, pet.id, now, cfg) === 0 ? (now - since) / HOUR : 0;
    return { state: hours >= cfg.care.dormantHours ? 'dormant' : hours >= cfg.care.listlessHours ? 'listless' : 'ok', neglectedHours: Math.max(0, Math.floor(hours)) };
  }
  const petOf = (account, petId) => { const pet = account.pets.collection.find(item => item.id === petId); if (!pet) fail('pet_not_owned', '请先与这只灵宠结缘。'); return pet; };
  /** 买宠粮（灵石价）。只改库存，灵石由云函数扣 */
  function buyFood(account, foodId, quantity, env, now) {
    const Pets = global.SpiritPetCore;
    if (typeof foodId !== 'string' || !own(Pets.FOOD_MAP, foodId)) fail('pet_food_unknown', '请选择有效宠粮。');
    if (!integer(quantity, 1, 20)) fail('pet_quantity_invalid', '每次可购买 1—20 份。');
    if (account.pets.inventory[foodId] + quantity > 9999) fail('pet_inventory_full', '这份宠粮已达到存放上限。');
    account.pets.inventory[foodId] += quantity; touch(account, now);
    return { ok: true, foodId, quantity, stones: stonesOf(env.config.care.food[foodId], env.config) * quantity };
  }
  function buyWater(account, waterId, quantity, env, now) {
    if (typeof waterId !== 'string' || !own(WATER_MAP, waterId)) fail('pet_water_unknown', '请选择灵泉水或晨露。');
    if (!integer(quantity, 1, 20)) fail('pet_quantity_invalid', '每次可购买 1—20 份。');
    if (account.care.water[waterId] + quantity > 9999) fail('pet_inventory_full', '这种水已达到存放上限。');
    account.care.water[waterId] += quantity; touch(account, now);
    return { ok: true, waterId, quantity, stones: stonesOf(env.config.care.water[waterId], env.config) * quantity };
  }
  /** 道藏卡牌包今天买了几包、还能买几包。档案里的 packs 是后加的，以前的档案没有，按 0 算 */
  function packInfo(account, cfg, day) {
    const p = account.packs, bought = record(p) && p.day === day && integer(p.count, 0, 99) ? p.count : 0;
    return { stones: cfg.cardPack.stones, daily: cfg.cardPack.daily, bought, left: Math.max(0, cfg.cardPack.daily - bought) };
  }
  /** 买一包道藏：这里只记次数；灵石由云函数扣，三张卡由云函数照道藏的规矩开出来（card-service.ts） */
  function buyPack(account, env, now) {
    const info = packInfo(account, env.config, env.day);
    if (info.daily <= 0) fail('pet_pack_closed', '老师没有开放道藏卡牌包。');
    if (info.left <= 0) fail('pet_pack_limit', `每人每天最多买 ${info.daily} 包道藏，明天早上 6 点以后再来。`);
    account.packs = { day: env.day, count: info.bought + 1 }; touch(account, now);
    return { ok: true, stones: info.stones, bought: info.bought + 1, left: info.left - 1 };
  }
  /** 喂食：吃饱了不肯再吃；没精神时这一口的成长、净化减半。state：包内规则要的 {jade,totalFocusMs,revision,updatedAt,active,pets} */
  function feed(account, state, petId, foodId, env, now) {
    const Pets = global.SpiritPetCore, pet = petOf(account, petId), cfg = env.config, cond = condition(account, pet, now, cfg);
    if (cond.state === 'dormant') fail('pet_dormant', '它太久没人照料，回灵契里休养了，先替它调养。');
    if (Pets.satietyAt(pet, now) >= cfg.care.fullLine) fail('pet_full', '它已经吃饱了，过一阵再喂。');
    const before = { growth: pet.growth, purity: pet.purity };
    const result = Pets.feedPet(state, petId, foodId, Math.floor(now));
    if (cond.state === 'listless') {
      const stageInfo = Pets.STAGES[pet.stage - 1];
      pet.growth = Math.max(stageInfo.growthRequired, before.growth + Math.floor((pet.growth - before.growth) / 2));
      pet.purity = Math.max(stageInfo.purityRequired, before.purity + Math.floor((pet.purity - before.purity) / 2));
    }
    touch(account, now);
    return { ...result, listless: cond.state === 'listless', growthAdded: pet.growth - before.growth, purityAdded: pet.purity - before.purity };
  }
  function giveWater(account, petId, waterId, env, now) {
    const pet = petOf(account, petId), cfg = env.config, water = WATER_MAP[waterId];
    if (!water) fail('pet_water_unknown', '请选择灵泉水或晨露。');
    if (!account.care.water[waterId]) fail('pet_water_empty', '还没有这种水，先用灵石置办。');
    if (condition(account, pet, now, cfg).state === 'dormant') fail('pet_dormant', '它太久没人照料，回灵契里休养了，先替它调养。');
    const current = hydrationAt(account, petId, now, cfg);
    if (current >= cfg.care.fullLine) fail('pet_full', '它已经喝足了，过一阵再喂。');
    account.care.water[waterId]--;
    account.care.hydration[petId] = { value: Math.min(100, current + water.hydration), at: Math.floor(now) };
    if (water.purity) pet.purity = Math.min(100000, pet.purity + water.purity);
    pet.lastInteractionAt = Math.floor(now); pet.lastInteractionKind = 'feed'; touch(account, now);
    return { ok: true, petId, waterId, hydration: account.care.hydration[petId].value, purityAdded: water.purity };
  }
  /** 调养：把回灵契休养的灵宠接出来（灵石由云函数扣） */
  function revive(account, petId, env, now) {
    const pet = petOf(account, petId), cfg = env.config;
    if (condition(account, pet, now, cfg).state !== 'dormant') fail('pet_not_dormant', '它现在不用调养。');
    now = Math.floor(now);
    pet.satiety = 40; pet.lastFedAt = now; pet.resting = false; pet.lastInteractionAt = now; pet.lastInteractionKind = 'wake';
    account.care.hydration[petId] = { value: 40, at: now }; account.care.revived[petId] = now; touch(account, now);
    return { ok: true, petId, stones: stonesOf(cfg.care.reviveStones, cfg) };
  }
  /** 开一次成长试炼要缴什么（答错重来不再收） */
  function trialFee(targetStage, cfg) {
    const fee = cfg.trial[targetStage];
    return fee ? { stones: stonesOf(fee.stones, cfg), pills: { ...fee.pills } } : { stones: 0, pills: {} };
  }

  // ---------- 九、悟玉怎么得（静修模块按这里算） ----------
  /** 一段专注（分钟）本身得多少悟玉：每满 5 分钟 1 */
  function focusBase(minutes, cfg) { return Math.floor(Math.max(0, minutes) / 5) * (cfg || DEFAULTS).focus.perFiveMinutes; }
  /** 道友同室、本宗静室的加成：各按重叠毫秒数每满 25 分钟算 */
  function focusBonus(friendMs, sectMs, cfg) {
    const f = (cfg || DEFAULTS).focus, unit = 25 * MINUTE;
    return { friend: Math.floor(Math.max(0, friendMs) / unit) * f.friendPer25, sect: Math.floor(Math.max(0, sectMs) / unit) * f.sectPer25 };
  }

  // ---------- 十一、灵宠技能：浇水、偷采（阶段 384，2026-12-10） ----------
  // 老师原话：“召唤灵宠后，可以学习浇水和偷菜的技能，可以自动帮助灵田浇水和去别人那里偷菜，但是技能有CD时间（你看下CD时间多少才合适，
  //   或者需要灵石续费？）。学习技能的费用为10000和20000灵石。”（游戏里一直叫“偷采”，界面上都写“偷采”）
  // 1. 两门技能按账号学一次（浇水 10,000、偷采 20,000 灵石，参数 skills），不另收续费：日常开销靠原有的喂养——灵宠饿着不干活。
  //    干活的是当时跟着出来的那只（pets.activeId），没有跟着的就不干活。“这只灵宠会不会某技能”只看 petKnows 一处（以后要改成每只各学，只改它）。
  // 2. 夜里休田（北京时间 3:00—6:00）不干活；老师关了本课程的灵宠、学生登录关着时不结算（这两条在云函数里判断，见 pets/pet-skills.ts）。
  // 3. 离线也算，不靠定时任务：同学进灵田、在线时每 30 秒读一次存档、做任何灵宠操作之前，由云函数结算——按上次干活的时刻往后推，
  //    最多补最近 24 小时；浇水一次请求里全部结完（只动自己的存档）；偷采一次请求最多去 1 趟，余下的记在 owed（欠着的几趟）里、下次再去。
  // 4. 不抽题、不算学习记录、不给答题奖励；灵宠浇的田不给主人手动浇水的任何奖励（统计、历练、委托、每日功课），只有作物本身得到浇水的好处；
  //    灵宠偷到的不算主人偷采的次数、任务和成就。
  // 浇水：一轮隔 2 小时；每轮最多几块按跟着那只的成长阶段（初生 3、觉醒 6、蜕变 10、化境全部）；只浇现在等着浇、主人自己也能浇的田，
  //   先浇等得最久的、再浇快成熟的。到点时没有要浇的田不算一轮、不冷却，等到下一块田要浇的时刻。
  // 偷采：一趟隔 4 小时；每个学习日（早上 6 点换日）最多 3 趟；同一位道友一天最多去一次；每趟采一块田，收成是手动偷采的一半（向下取整，至少 1 株）；
  //   手动偷采的保护照旧（每块田这一茬最多被偷 1 次、其余收成给主人留着、守田阵法按灵植品阶的概率把灵宠挡回去、教师试玩身份不在名单里）；
  //   找不到可偷的不算这一趟，30 分钟以后再试。挑谁：可重复的随机（种子带日期和账号），先去最久没被这只账号的灵宠光顾过的。
  const SKILLS = freeze([
    { id: 'water', name: '浇水', icon: 'drop' },
    { id: 'steal', name: '偷采', icon: 'leaf' }
  ]);
  const SKILL_IDS = SKILLS.map(item => item.id);
  /** 不给老师调的几条：离线最多补 24 小时；饱食低于 25 算饿（和灵宠面板“有点饿了”、灵宠入口的小红点是同一条线）；偷采扑空 30 分钟以后再试；
   *  每门技能留最近 3 条结果；记最近光顾过的 40 位道友；欠着的偷采最多 8 趟；一次结算最多走 24 轮浇水；手动偷采一块田得 1 株（farm-service.ts 的 transfer） */
  const SKILL_RULES = freeze({ backlogHours: 24, hungerBelow: 25, retryMinutes: 30, logSize: 3, visitsKept: 40, owedMax: 8, maxWaterRounds: 24, manualStealUnits: 1 });
  const BJ = 8 * HOUR;
  /** 夜间休田：北京时间 3:00—6:00（和 handler.ts 的 nightRest 一样） */
  const nightAt = ms => { const hour = new Date(ms + BJ).getUTCHours(); return hour >= 3 && hour < 6; };
  /** 这一段休田在什么时候结束（当天北京时间 6:00） */
  const nightEnd = ms => { const d = new Date(ms + BJ); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 6) - BJ; };
  /** 学习日：北京时间早上 6 点换一天（和 lingtian-context.ts 的 studyDay 一样） */
  const dayOf = ms => new Date(ms + BJ - 6 * HOUR).toISOString().slice(0, 10);
  /** 下一个学习日从什么时候开始（下一个北京时间 6:00） */
  const nextDayAt = ms => { const d = new Date(ms + BJ - 6 * HOUR); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 6) - BJ; };
  /** 分钟数写成“2 小时”“90 分钟”“1 小时 30 分钟” */
  function spanText(minutes) {
    const m = Math.max(0, Math.round(minutes)), h = Math.floor(m / 60), rest = m % 60;
    return h && rest ? h + ' 小时 ' + rest + ' 分钟' : h ? h + ' 小时' : rest + ' 分钟';
  }

  // 档案里的 skills（以前的档案没有这一项，照常合法）：学会了哪一门就有哪一门
  //   water：{ at 学会的时刻, nextAt 下一轮最早什么时候, log 最近 3 轮 [{at, petId, plots 浇了几块}] }
  //   steal：{ at, nextAt 下一趟最早什么时候, retryAt 扑空以后什么时候再试, owed 欠着还没去的几趟（各自原定的时刻）,
  //            days 最近几个学习日各算了几趟, visits 最近光顾过的道友（游戏账号 → 时刻，最多 40 位，只在云函数里，网页看不到）,
  //            log 最近 3 趟 [{at, petId, alias 道友的道号, cropId, qty, result: ok 带回来了｜blocked 被守田阵法挡回}] }
  const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/, ACTOR_KEY = /^[^\u0000-\u001f\u007f]{1,80}$/;
  const validLog = (list, entry) => Array.isArray(list) && list.length <= SKILL_RULES.logSize && list.every(e => record(e) && integer(e.at) && own(LADDER_MAP, e.petId) && entry(e));
  function validSkills(s) {
    if (!record(s) || Object.keys(s).some(key => !SKILL_IDS.includes(key))) return false;
    const w = s.water, t = s.steal;
    if (w !== undefined && !(record(w) && integer(w.at) && integer(w.nextAt) && validLog(w.log, e => integer(e.plots, 1, 25)))) return false;
    if (t !== undefined && !(record(t) && integer(t.at) && integer(t.nextAt) && integer(t.retryAt)
      && Array.isArray(t.owed) && t.owed.length <= SKILL_RULES.owedMax && t.owed.every(at => integer(at))
      && record(t.days) && Object.keys(t.days).length <= 4 && Object.entries(t.days).every(([day, n]) => DAY_KEY.test(day) && integer(n, 0, 99))
      && record(t.visits) && Object.keys(t.visits).length <= SKILL_RULES.visitsKept && Object.entries(t.visits).every(([id, at]) => ACTOR_KEY.test(id) && integer(at))
      && validLog(t.log, e => typeof e.alias === 'string' && e.alias.length <= 40 && typeof e.cropId === 'string' && /^[a-z]{1,24}$/.test(e.cropId) && integer(e.qty, 0, 99) && ['ok', 'blocked'].includes(e.result)))) return false;
    return true;
  }
  /** 这只灵宠会不会这门技能。现在是按账号学（学会了，哪只跟着都会）；以后改成每只各学，只改这里 */
  function petKnows(account, pet, skillId) { return !!pet && record(account.skills) && record(account.skills[skillId]); }
  /** 跟着出来的那只（没有跟着的、档案里找不到的都返回 null） */
  function followingPet(account) { const id = account.pets.activeId; return id ? account.pets.collection.find(pet => pet.id === id) || null : null; }
  /** 这只灵宠在 t 这一刻肯不肯干活：ok；none 没有跟着的；dormant 回灵契休养了；hungry 饿了（饱食低于 25）。
   *  饱食只会随时间往下掉、喂了才涨，而每次喂食、调养之前云函数都先结算过，所以往回推算的这一段里用现在的饱食是准的 */
  function workState(account, pet, t, cfg) {
    if (!pet) return 'none';
    if (condition(account, pet, t, cfg).state === 'dormant') return 'dormant';
    if (global.SpiritPetCore.satietyAt(pet, t) < SKILL_RULES.hungerBelow) return 'hungry';
    return 'ok';
  }
  /** 学一门技能（灵石由云函数在同一笔里扣；不够时整笔不算）。要先有一只结缘的灵宠；学会以后马上就能干活 */
  function learnSkill(account, skillId, env, now) {
    if (!SKILL_IDS.includes(skillId)) fail('pet_skill_unknown', '请选择浇水或偷采。');
    if (!account.pets.collection.length) fail('pet_skill_need_pet', '先召唤一只灵宠，才能学技能。');
    if (record(account.skills) && record(account.skills[skillId])) fail('pet_skill_learned', '这门技能已经学会了，不用再学。');
    now = Math.floor(now);
    const skills = record(account.skills) ? account.skills : (account.skills = {});
    skills[skillId] = skillId === 'water' ? { at: now, nextAt: now, log: [] } : { at: now, nextAt: now, retryAt: 0, owed: [], days: {}, visits: {}, log: [] };
    touch(account, now);
    return { ok: true, skill: skillId, stones: env.config.skills[skillId].stones };
  }
  const pushLog = (list, entry) => [entry, ...list].slice(0, SKILL_RULES.logSize);

  /** 浇水结算（只在云函数里调）：plots 是本人灵田存档的田块（就地改）；game 是灵田引擎的定义（waterDueAt、waterPlotAt，game.js）。
   *  从上次停下的时刻往后推：每一轮看那一刻哪些田等着浇（等得最久的、快成熟的先浇，块数按跟着那只的成长阶段），浇完隔一个冷却再看；
   *  那一刻没有要浇的就跳到下一块田要浇的时刻（不算一轮、不冷却）；碰上休田跳到 6 点；灵宠饿了就停在现在。
   *  返回 { rounds:[{at, plots:[田号]}], moved }：rounds 这次浇了的几轮；moved 只有 nextAt 往后挪了（没浇、只是饿着或没有要浇的），云函数读档时可以不存 */
  function waterSettle(account, plots, game, env, now) {
    const s = record(account.skills) ? account.skills.water : null, rounds = [];
    const pet = followingPet(account);
    if (!record(s) || !petKnows(account, pet, 'water')) return { rounds, moved: false };
    const cfg = env.config, cd = cfg.skills.water.cooldownMinutes * MINUTE, cap = cfg.skills.water.plots[pet.stage - 1] || cfg.skills.water.plots[0];
    const floor = Math.max(now - SKILL_RULES.backlogHours * HOUR, Number(env.since) || 0);
    let t = Math.max(s.nextAt, floor);
    for (let step = 0; step < 96 && rounds.length < SKILL_RULES.maxWaterRounds; step++) {
      if (t > now) break;
      if (nightAt(t)) { t = nightEnd(t); continue; }
      if (workState(account, pet, t, cfg) !== 'ok') { t = now; break; }
      const waiting = [];
      let next = Infinity;
      plots.forEach((plot, index) => {
        const due = game.waterDueAt(plot);
        if (due === null) return;
        if (due <= t) waiting.push({ index, plot, due }); else next = Math.min(next, due);
      });
      if (!waiting.length) { if (next > now) { t = now; break; } t = Math.ceil(next); continue; }
      waiting.sort((a, b) => a.due - b.due || b.plot.stage - a.plot.stage || a.index - b.index);
      const done = waiting.slice(0, cap).filter(item => game.waterPlotAt(item.plot, t)).map(item => item.index);
      if (done.length) { rounds.push({ at: t, plots: done }); s.log = pushLog(s.log, { at: t, petId: pet.id, plots: done.length }); }
      t += cd;
    }
    const moved = t !== s.nextAt;
    s.nextAt = t;
    if (rounds.length) touch(account, now);
    return { rounds, moved };
  }

  /** 偷采排班（只在云函数里调）：从上次停下的时刻往后推，到点的每一趟记进 owed（欠着、一会儿去），并记到那一趟所在的学习日；
   *  每个学习日最多 dailyTrips 趟（满了跳到下一个早上 6 点）；碰上休田跳到 6 点；灵宠饿了就停在现在；过了 24 小时还没去的作废（不算）。
   *  返回 { changed, moved }：changed 欠着的趟数、各天的计数变了（要存）；moved 只有 nextAt 往后挪了 */
  function stealSchedule(account, env, now) {
    const s = record(account.skills) ? account.skills.steal : null, pet = followingPet(account);
    if (!record(s) || !petKnows(account, pet, 'steal')) return { changed: false, moved: false };
    const cfg = env.config, cd = cfg.skills.steal.cooldownMinutes * MINUTE, cap = cfg.skills.steal.dailyTrips;
    const floor = Math.max(now - SKILL_RULES.backlogHours * HOUR, Number(env.since) || 0);
    let changed = false;
    const stale = s.owed.filter(at => at < floor);
    if (stale.length) { for (const at of stale) uncount(s, at); s.owed = s.owed.filter(at => at >= floor); changed = true; }
    let t = Math.max(s.nextAt, floor);
    for (let step = 0; step < 64 && s.owed.length < SKILL_RULES.owedMax; step++) {
      if (t > now) break;
      if (nightAt(t)) { t = nightEnd(t); continue; }
      const day = dayOf(t);
      if ((s.days[day] || 0) >= cap) { t = nextDayAt(t); continue; }
      if (workState(account, pet, t, cfg) !== 'ok') { t = now; break; }
      s.owed.push(t); s.days[day] = (s.days[day] || 0) + 1; changed = true;
      t += cd;
    }
    const moved = t !== s.nextAt;
    s.nextAt = t;
    const keep = Object.keys(s.days).sort().slice(-3);
    for (const day of Object.keys(s.days)) if (!keep.includes(day)) { delete s.days[day]; changed = true; }
    if (changed) touch(account, now);
    return { changed, moved };
  }
  function uncount(s, at) { const day = dayOf(at); if (s.days[day] > 0) s.days[day]--; }
  /** 这一刻该去哪一趟（最早欠下的那一趟）；夜里、扑空后还没到再试的时候、饿着、没有跟着的都不去 */
  function stealNext(account, env, now) {
    const s = record(account.skills) ? account.skills.steal : null, pet = followingPet(account);
    if (!record(s) || !s.owed.length || now < s.retryAt || nightAt(now) || !petKnows(account, pet, 'steal') || workState(account, pet, now, env.config) !== 'ok') return null;
    return { slot: s.owed[0], pet };
  }
  /** 道友的先后：今天（学习日）去过的不去；先去最久没被这只账号的灵宠光顾过的（没去过的最先），同样久的按种子排（可重复的随机） */
  function stealOrder(ids, account, seed, now) {
    const visits = account.skills?.steal?.visits || {}, today = dayOf(now);
    return [...new Set(ids)].filter(id => !(visits[id] && dayOf(visits[id]) === today))
      .map(id => ({ id, last: visits[id] || 0, h: hash(seed + '|' + id) }))
      .sort((a, b) => a.last - b.last || a.h - b.h || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map(item => item.id);
  }
  /** 在可偷的几块田里挑一块（可重复的随机） */
  function stealPick(indices, seed) { return indices.length ? indices[Math.floor(seeded(seed)() * indices.length)] : null; }
  /** 守田阵法会不会把灵宠挡回去：chancePct 是这种灵植的守田概率（和手动偷采触发阵法的概率一样）；同一块田、同一茬、同一位来客的结果固定，重试不能重新掷 */
  function stealBlocked(chancePct, seed) { return seeded(seed)() < Math.max(0, Math.min(100, Number(chancePct) || 0)) / 100; }
  /** 每趟带回几株：手动偷采的 yieldPct%（向下取整，至少 1） */
  function stealQty(manualUnits, cfg) { return Math.max(1, Math.floor(Math.max(0, Number(manualUnits) || 0) * cfg.skills.steal.yieldPct / 100)); }
  /** 这一趟去了（ok 带回来了，blocked 被守田阵法挡回）：从欠着的里去掉，记下光顾过谁、结果 */
  function stealDone(account, slot, outcome, now) {
    const s = account.skills.steal, i = s.owed.indexOf(slot);
    if (i >= 0) s.owed.splice(i, 1);
    s.visits[outcome.victimId] = Math.floor(now);
    const ids = Object.keys(s.visits);
    if (ids.length > SKILL_RULES.visitsKept) for (const id of ids.sort((a, b) => s.visits[a] - s.visits[b]).slice(0, ids.length - SKILL_RULES.visitsKept)) delete s.visits[id];
    s.log = pushLog(s.log, { at: Math.floor(now), petId: outcome.petId, alias: String(outcome.alias || '道友').slice(0, 40), cropId: outcome.cropId, qty: outcome.qty, result: outcome.result });
    touch(account, now);
  }
  /** 这一趟扑空了（找不到有成熟灵草可偷的道友）：不算这一趟，30 分钟以后再试；后面没有欠着的，下一趟就从再试的时刻排起 */
  function stealDrop(account, slot, now) {
    const s = account.skills.steal, i = s.owed.indexOf(slot);
    if (i >= 0) { s.owed.splice(i, 1); uncount(s, slot); }
    s.retryAt = Math.floor(now) + SKILL_RULES.retryMinutes * MINUTE;
    if (!s.owed.length) s.nextAt = Math.min(s.nextAt, s.retryAt);
    touch(account, now);
  }

  /** 给界面的技能一块：两张卡的价钱、说明、学没学、冷却到什么时候、今天去了几趟、最近三条结果，以及现在干不干得了活（state） */
  function skillsView(account, env, now) {
    const cfg = env.config, pet = followingPet(account), skills = record(account.skills) ? account.skills : {};
    const has = account.pets.collection.length > 0, work = workState(account, pet, now, cfg), sk = cfg.skills;
    const stateOf = id => !has ? 'need-pet' : !record(skills[id]) ? 'learnable' : !pet ? 'no-follow' : work === 'dormant' ? 'dormant' : work === 'hungry' ? 'hungry'
      : nightAt(now) ? 'night' : id === 'steal' && env.trial === true ? 'trial' : id === 'steal' && !sk.steal.dailyTrips ? 'closed'
      : id === 'steal' && (skills.steal.days[dayOf(now)] || 0) >= sk.steal.dailyTrips && !skills.steal.owed.length ? 'done-today' : 'working';
    const w = record(skills.water) ? skills.water : null, t = record(skills.steal) ? skills.steal : null;
    const nameOf = id => account.pets.collection.find(item => item.id === id)?.name || global.SpiritPetCore?.SPECIES_MAP?.[id]?.name || '灵宠';
    const water = { id: 'water', name: '浇水', stones: sk.water.stones, learned: !!w, learnedAt: w ? w.at : 0, cooldownMinutes: sk.water.cooldownMinutes, cooldownText: spanText(sk.water.cooldownMinutes),
      plots: sk.water.plots.slice(), perRound: pet ? sk.water.plots[pet.stage - 1] : sk.water.plots[0], nextAt: w ? w.nextAt : 0, state: stateOf('water'),
      log: w ? w.log.map(e => ({ at: e.at, petId: e.petId, petName: nameOf(e.petId), plots: e.plots })) : [] };
    const steal = { id: 'steal', name: '偷采', stones: sk.steal.stones, learned: !!t, learnedAt: t ? t.at : 0, cooldownMinutes: sk.steal.cooldownMinutes, cooldownText: spanText(sk.steal.cooldownMinutes),
      dailyTrips: sk.steal.dailyTrips, yieldPct: sk.steal.yieldPct, qty: stealQty(SKILL_RULES.manualStealUnits, cfg), today: t ? t.days[dayOf(now)] || 0 : 0, owed: t ? t.owed.length : 0,
      nextAt: t ? (t.owed.length ? Math.max(t.retryAt, t.owed[0]) : Math.max(t.nextAt, t.retryAt)) : 0, retryAt: t ? t.retryAt : 0, state: stateOf('steal'),
      log: t ? t.log.map(e => ({ at: e.at, petId: e.petId, petName: nameOf(e.petId), alias: e.alias, cropId: e.cropId, qty: e.qty, result: e.result })) : [] };
    return { version: 1, hasPet: has, following: pet ? { id: pet.id, name: pet.name, stage: pet.stage, stageName: global.SpiritPetCore?.STAGES?.[pet.stage - 1]?.name || '' } : null,
      work, night: nightAt(now), trial: env.trial === true, hungerBelow: SKILL_RULES.hungerBelow, backlogHours: SKILL_RULES.backlogHours, retryMinutes: SKILL_RULES.retryMinutes,
      stageNames: (global.SpiritPetCore?.STAGES || []).map(item => item.name), cards: [water, steal] };
  }

  // ---------- 十、给界面的公开视图（不含答案） ----------
  /** env：{ realm, config, day, courseId, pools:{物种: 卡池}, holdings, stones, bag, pills, jade, rate, exchangeDay, promo } */
  function view(account, env, now) {
    const Pets = global.SpiritPetCore, cfg = env.config, stories = global.SpiritPetStories?.species || {}, trial = env.trial === true, promo = promoOf(env, now), draws = account.chest.rounds.length;
    const ladder = LADDER.map(item => {
      const quest = account.quests[item.speciesId], status = ladderStatus(account, item.speciesId, env.realm, trial, cfg), pool = env.pools?.[item.speciesId] || [], fee = feeOf(item.speciesId, cfg, account, promo);
      const full = feeOf(item.speciesId, cfg, account), top = CHEST_SPECIES.includes(item.speciesId), running = quest && (!top || trial || quest.round > draws);   // running：这一轮的挑战记录（第二轮还没开的，手里那份是上一轮的，不算）
      const hidden = item.speciesId === 'rabbit' && !owns(account, 'rabbit');
      return { speciesId: item.speciesId, tier: item.tier, name: hidden ? '神秘灵契' : Pets.SPECIES_MAP[item.speciesId].name, hidden, owned: owns(account, item.speciesId), realm: item.realm, realmName: REALM_NAMES[item.realm], title: item.title,
        intro: stories[item.speciesId]?.intro || '', status, poolReady: poolEnough(item.speciesId, pool), chest: CHEST_SPECIES.includes(item.speciesId),
        gift: item.speciesId === 'deer' && deerGifted(account),   // 冬日礼物以后的鹿那一章：入门故事，不收费、不用召唤（阶段 380）
        fee, summonJade: summonJadeOf(item.speciesId, cfg, account, promo), qi: item.qi,
        // 限时活动（阶段 402）：fee 是现在开章真要缴的，feeFull 是原价的灵石和悟玉，stonesLater 是留到召唤（开宝箱）时再收的灵石原价；summon 是狐、虎召唤要缴的；
        // stonesPaid：这一轮的灵石开章时收过没有（null＝这一轮还没开）
        feeFull: { stones: full.stones, jade: full.jade }, stonesLater: promo.deferStones ? full.stones : 0, summon: top ? null : summonCost(account, item.speciesId, cfg, promo), stonesPaid: running ? !stonesOwed(quest) : null, lineupSpec: { ...item.lineup, needHighName: STUDY_STAGES[item.lineup.needHigh], needLowName: STUDY_STAGES[item.lineup.needLow] },
        stageTypes: item.stages.slice(), round: quest?.round || 0, awarded: quest?.awarded === true,
        quest: quest ? { runId: quest.runId, round: quest.round, status: quest.status, courseName: global.SpiritCards?.getCourse(quest.courseId)?.name || '', elsewhere: !!env.courseId && quest.courseId !== env.courseId, rerolls: quest.rerolls, rerollCosts: cfg.quest.rerolls.map(n => stonesOf(n, cfg)),
          lineup: lineupView(quest, env.holdings || {}), stages: quest.stages.map((stage, index) => publicStage(stage, index, item.speciesId, cfg, env.day, trial)), clearedAt: quest.clearedAt } : null };
    });
    const care = { fullLine: cfg.care.fullLine, foods: Pets.FOODS.map(food => ({ id: food.id, name: food.name, stones: stonesOf(cfg.care.food[food.id], cfg), growth: food.growth, purity: food.purity, satiety: food.satiety, bond: food.bond, description: food.description, owned: account.pets.inventory[food.id] })),
      waters: WATERS.map(water => ({ ...water, stones: stonesOf(cfg.care.water[water.id], cfg), owned: account.care.water[water.id] })), reviveStones: stonesOf(cfg.care.reviveStones, cfg),
      pets: Object.fromEntries(account.pets.collection.map(pet => [pet.id, { hydration: hydrationAt(account, pet.id, now, cfg), ...condition(account, pet, now, cfg) }])) };
    care.pack = { ...packInfo(account, cfg, env.day), ready: env.packReady !== false };   // ready：本班道藏有启用的卡（没有就开不出来）
    const mine = account.exchange.day === env.day ? account.exchange : { bought: 0, sold: 0 };
    // 进灵田的弹窗举例用：这会儿从头闯一只狐、一只虎，召唤要多少（原价、现在的价）
    const samples = promo.active ? ['cloudfox', 'tiger'].map(id => { const full = { stones: cfg.stones[id], jade: jadeOf(cfg.jade[id], cfg) }; return { speciesId: id, name: Pets.SPECIES_MAP[id].name, full, stones: cut(full.stones, promo), jade: cut(full.jade, promo) }; }) : [];
    return { version: VERSION, trial, promo: { ...promo, samples }, realm: env.realm, realmName: Number.isInteger(env.realm) ? REALM_NAMES[env.realm] : '', ladder, chest: { ...chestInfo(account, cfg, trial), cost: chestCost(account, cfg, promo, trial), history: account.chest.rounds.map(item => ({ ...item })), bonus: { tonic: cfg.chest.tonic, feeCoupon: cfg.chest.feeCoupon, doubleQi: cfg.chest.doubleQi } },
      care, trialFees: Object.fromEntries([2, 3, 4].map(stage => [stage, trialFee(stage, cfg)])),
      exchange: { rate: env.rate, buyPrice: quote(env.rate, 'buy', 1, cfg), sellPrice: quote(env.rate, 'sell', 1, cfg), dailyBuy: cfg.exchange.dailyBuy, dailySell: cfg.exchange.dailySell, bought: mine.bought, sold: mine.sold,
        market: env.exchangeDay || null, spreadPct: cfg.exchange.spreadPct, stepPct: cfg.exchange.stepPct, oneWay: cfg.exchange.dailySell <= 0, targetDaily: cfg.exchange.targetDaily },
      jadeMarket: { enabled: !!cfg.jadeMarket.enabled, feePct: cfg.jadeMarket.feePct, minPrice: cfg.jadeMarket.minPrice, maxPrice: cfg.jadeMarket.maxPrice, maxOpen: cfg.jadeMarket.maxOpen, maxPerListing: cfg.jadeMarket.maxPerListing,
        listings: env.market ? env.market.listings : [], mine: env.market ? env.market.mine : [], recent: env.market ? env.market.recent : [] },
      questRules: { triesPerDay: cfg.quest.triesPerDay, storyPassPct: cfg.quest.storyPassPct, duelHearts: cfg.quest.duelHearts, duelBarrierPct: cfg.quest.duelBarrierPct, rerolls: cfg.quest.rerolls.length },
      buffs: { doubleQi: account.buffs.doubleQiDay === env.day }, focusRules: { ...cfg.focus },
      skills: skillsView(account, env, now),   // 灵宠技能（阶段 384）
      deerGift: deerGiftView(account), deerGiftFrom: DEER_GIFT_FROM,
      chestGift: chestGiftView(account, cfg, Number.isFinite(env.calendarNow) ? env.calendarNow : now), chestGiftFrom: CHEST_GIFT_FROM,
      winter: env.winter ? { open: !!env.winter.open, daysLeft: env.winter.daysLeft || 0, endsAt: env.winter.endsAt || 0,
        hat: { stones: cfg.hat.stones, owned: record(account.hat), off: record(account.hat) ? account.hat.off.slice() : [] } } : null };   // 冬日礼物（阶段 380／427）：pending 时进灵田弹礼物对话框
  }

  global.SpiritPetRules = Object.freeze({ VERSION, LADDER, LADDER_MAP, CHEST_SPECIES, DEFAULTS, DEFAULTS_2027, ECONOMY_2027_AT, isEconomy2027, defaultsFor, WATERS, WATER_MAP, REALM_NAMES, STUDY_STAGES, POWER,
    DEER_GIFT_FROM, deerGiftOpen, deerGifted, giveDeer, ackDeerGift, deerGiftView,
    CHEST_GIFT_FROM, CHEST_GIFT_UNTIL, chestGiftOpen, chestGifted, chestMaxOwned, chestGiftOdds, chestGiftView, openChestGift,
    buyHat, wearHat,
    config, feeOf, summonJadeOf, summonCost, chestCost, promoAt, promoEnds, promoLabel, stonesOwed, emptyAccount, validAccount, owns, chapterPool, poolEnough, drawLineup, lineupView, ladderStatus, startQuest, rerollCard,
    mendLineup, hasStray, alignQuests, beginStage, advanceStory, answerStage, playCard, summonPet, grantPet, chestInfo, openChest, nextRate, quote, exchange,
    hydrationAt, condition, buyFood, buyWater, packInfo, buyPack, feed, giveWater, revive, trialFee, focusBase, focusBonus, listingCheck, marketFee, view, seeded,
    SKILLS, SKILL_IDS, SKILL_RULES, validSkills, petKnows, followingPet, workState, learnSkill, nightAt, nightEnd, dayOf, nextDayAt, spanText,
    waterSettle, stealSchedule, stealNext, stealOrder, stealPick, stealBlocked, stealQty, stealDone, stealDrop, skillsView });
})(typeof globalThis !== 'undefined' ? globalThis : window);
