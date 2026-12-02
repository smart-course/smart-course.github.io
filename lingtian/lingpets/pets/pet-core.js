/* 灵宠共享规则：四阶段成长、课程试炼与极饿觅食。线上只由服务器调用变更。 */
(function (global) {
  'use strict';
  const MINUTE = 60000, HOUR = 60 * MINUTE, VERSION = 1, MAX_INVENTORY = 9999, MAX_GROWTH = 100000, INTERACTION_COOLDOWN_MS = 30000;
  const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const integer = (value, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= min && value <= max;
  const clone = value => JSON.parse(JSON.stringify(value));
  function freeze(value) { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
  function fail(code, message) { const error = new Error(message); error.code = code; throw error; }
  // Persistent ids stay unchanged so v94 companions, names and trial certificates
  // remain valid. The supplied deer and rabbit receive their own new identities;
  // legacy moonhare/sproutdeer keep their phoenix/qilin presentation and records.
  // The upload contains three meshes per family; the fourth learning stage uses
  // the third mesh with its ascended presentation, never a fabricated fourth GLB.
  const SPECIES = freeze([
    { id: 'cloudfox', name: '青岚狐', element: '木 · 风', description: '生于青丘古树的露珠之中，能听见草木与风的低语。每多一条灵尾，便多承载一段山林记忆。', temperament: '亲人和草木，讨厌喧闹的雷雨天', color: '#79e6bc', assetPrefix: 'fox', formNames: ['青露幼狐', '三尾岚狐', '九华狐后'] },
    { id: 'dragon', name: '沧澜蛟', element: '水 · 潮', description: '自一滴不化的寒潭灵露中诞生，沿水脉游历四海。角每长高一寸，便能多号令一重潮。', temperament: '喜欢收藏珍珠，会把宝物盘在身下', color: '#66d9ef', assetPrefix: 'dragon', formNames: ['沧波幼蛟', '逐浪白蛟', '沧海白龙'] },
    { id: 'moonhare', name: '丹霞鸾', element: '火 · 阳', description: '第一缕晨曦落入丹穴，便孵出一点有灵识的火。它们并非焚尽万物，而是守护火中的新生。', temperament: '骄傲爱漂亮，每日都要梳理尾羽', color: '#ff9b68', assetPrefix: 'phoenix', formNames: ['丹绒雏鸾', '流焰朱鸾', '丹霄凤皇'] },
    { id: 'sproutdeer', name: '玄岳麟', element: '土 · 山', description: '山心千年凝出一块温润古玉，古玉受地气滋养而化为麟。蹄落之处，乱石归位、灵田自生。', temperament: '稳重慢热，允许信任的人摸额甲', color: '#e5c477', assetPrefix: 'qilin', formNames: ['玉角幼麟', '承岳瑞麟', '玄岳麟尊'] },
    { id: 'tiger', name: '紫霄虎', element: '雷 · 霆', description: '春雷劈开紫晶山腹，一只握着雷纹的小虎从电光中醒来。它们只会为认可的修士收起爪间电火。', temperament: '外冷内热，被夸奖时尾巴会偷偷放电', color: '#b8a1ff', assetPrefix: 'tiger', formNames: ['紫电幼虎', '踏雷玄虎', '紫霄天虎'] },
    { id: 'deer', name: '瑶光鹿', element: '木 · 瑶', description: '瑶林的第一根春枝落地，化作温润枝角。它们走过的地方会留下浅色花印，为云海中的旅人指向灵田。', temperament: '温顺机敏，喜欢被轻抚耳后与新叶', color: '#a8c98c', assetPrefix: 'deer', formNames: ['金芽幼鹿', '流金瑞鹿', '瑶光天鹿'] },
    { id: 'rabbit', name: '桂影兔', element: '月 · 幻', description: '月轮落入灵田的一夜，霜华在绒草间凝成兔影。它们收集散落月辉，也替远行的人保管思念。', temperament: '亲人爱撒娇，开心时会追着月轮扑跳', color: '#d8b9df', assetPrefix: 'rabbit', formNames: ['桂芽幼兔', '抱月玉兔', '广寒月兔'] }
  ].map(species => ({ ...species, adoptionPrice: ({ cloudfox: 50, moonhare: 50, tiger: 50, deer: 80, sproutdeer: 100, dragon: 120, rabbit: 200 })[species.id], hiddenUntilAdopted: species.id === 'rabbit', stageNames: ['初生', '觉醒', '蜕变', '化境'], visualStages: [1, 2, 3, 4], visualStageNames: [...species.formNames, species.formNames[2] + ' · 化境'] })));
  const FOODS = freeze([
    { id: 'cloudgrain', name: '云露灵谷', price: 4, growth: 20, purity: 10, satiety: 30, bond: 2, description: '日常小份宠粮，慢慢积累成长与净化。' },
    { id: 'dewfruit', name: '凝露灵果', price: 10, growth: 55, purity: 25, satiety: 45, bond: 4, description: '清甜灵果，适合一次完整静修后的陪伴。' },
    { id: 'spiritcake', name: '月华仙酥', price: 18, growth: 110, purity: 45, satiety: 65, bond: 6, description: '积蓄灵气的点心，为下一阶段做好准备。' }
  ]);
  const STAGES = freeze([
    { stage: 1, name: '初生', growthRequired: 0, purityRequired: 0, focusMinutesRequired: 0, trialRequired: 0 },
    { stage: 2, name: '觉醒', growthRequired: 100, purityRequired: 40, focusMinutesRequired: 60, trialRequired: 5 },
    { stage: 3, name: '蜕变', growthRequired: 420, purityRequired: 180, focusMinutesRequired: 300, trialRequired: 10 },
    { stage: 4, name: '化境', growthRequired: 1000, purityRequired: 450, focusMinutesRequired: 900, trialRequired: 15 }
  ]);
  const SPECIES_MAP = freeze(Object.fromEntries(SPECIES.map(item => [item.id, item])));
  const FOOD_MAP = freeze(Object.fromEntries(FOODS.map(item => [item.id, item])));
  const FORAGE = freeze({ satietyThreshold: 10, unfedHoursRequired: 48, cooldownHours: 6, satietyAdded: 35 });
  const CATALOG = freeze({ version: VERSION, species: SPECIES, foods: FOODS, stages: STAGES, adoptionPrice: 50, starterFood: { cloudgrain: 3 }, interactionCooldownMs: INTERACTION_COOLDOWN_MS, maxInventory: MAX_INVENTORY, maxPurchaseQuantity: 20, forage: FORAGE });
  const MOOD_LABELS = freeze({ sleeping: '酣睡中', eating: '吃得香', happy: '开心', hungry: '想吃点心', content: '安心相伴', idle: '悠闲散步' });
  const INTERACTIONS = ['pet', 'play', 'rest', 'wake', 'feed', 'evolve', 'adopt'];
  const petName = value => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 24 && !/[\u0000-\u001f\u007f]/.test(value);
  const text = (value, max = 2000, empty = false) => typeof value === 'string' && value.length <= max && (empty || value.trim().length > 0) && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);
  const identifier = value => typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,180}$/.test(value);
  function validQuestion(q, privateQuestion = false) {
    return record(q) && identifier(q.id) && ['guard', 'card'].includes(q.source) && text(q.subject, 160) && text(q.prompt, 2000)
      && Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 6 && q.options.every(o => record(o) && identifier(o.id) && text(o.text, 600))
      && new Set(q.options.map(o => o.id)).size === q.options.length && identifier(q.answerId) && q.options.some(o => o.id === q.answerId)
      && text(q.explanation, 4000, true) && (!privateQuestion || identifier(q.sourceId));
  }
  function validFeedback(f) {
    return f === null || record(f) && identifier(f.questionId) && typeof f.correct === 'boolean' && identifier(f.selectedOptionId) && identifier(f.correctOptionId) && f.correct === (f.selectedOptionId === f.correctOptionId) && text(f.explanation, 4000, true);
  }
  function validTrial(t, pet) {
    if (t === undefined || t === null) return true;
    if (!record(t) || t.version !== 1 || !identifier(t.id) || t.stage !== pet.stage + 1 || !integer(t.stage, 2, 4) || t.target !== STAGES[t.stage - 1].trialRequired
      || !text(t.contextKey, 512) || !identifier(t.courseId) || !text(t.courseName, 160) || !integer(t.startedAt) || !integer(t.updatedAt, t.startedAt)
      || !integer(t.streak, 0, t.target) || !integer(t.attempts, t.streak, 1000000) || typeof t.passed !== 'boolean' || !integer(t.passedAt)
      || !Array.isArray(t.seenIds) || t.seenIds.length > 64 || !t.seenIds.every(identifier) || !validFeedback(t.feedback)) return false;
    if (t.attempts === 0 ? t.feedback !== null : !t.feedback || t.feedback.questionId !== t.id + '.q' + (t.attempts - 1)) return false;
    if (t.passed) return t.streak === t.target && t.passedAt >= t.startedAt && t.question === null && t.feedback.correct;
    return t.streak < t.target && t.passedAt === 0 && validQuestion(t.question, true)
      && t.question.id === t.id + '.q' + t.attempts && t.seenIds.includes(t.question.sourceId) && t.feedback?.questionId !== t.question.id;
  }
  function validForage(e, pet) {
    return e === undefined || e === null || record(e) && integer(e.at, pet.adoptedAt) && e.petId === pet.id && identifier(e.cropId)
      && text(e.cropName, 80) && integer(e.plotIndex, 0, 4095) && text(e.cycleId, 160) && e.satietyAdded === FORAGE.satietyAdded;
  }
  function empty() { return { version: VERSION, starterClaimed: false, activeId: null, inventory: Object.fromEntries(FOODS.map(f => [f.id, 0])), collection: [], commands: {} }; }
  function valid(value) {
    if (!record(value) || value.version !== VERSION || typeof value.starterClaimed !== 'boolean' || !record(value.inventory) || !Array.isArray(value.collection) || value.collection.length > SPECIES.length || !(value.activeId === null || typeof value.activeId === 'string') || !record(value.commands)) return false;
    if (Object.keys(value.inventory).length !== FOODS.length || FOODS.some(f => !integer(value.inventory[f.id], 0, MAX_INVENTORY))) return false;
    const ids = new Set();
    for (const pet of value.collection) {
      if (!record(pet) || !Object.hasOwn(SPECIES_MAP, pet.speciesId) || pet.id !== pet.speciesId || ids.has(pet.id) || !petName(pet.name) || pet.name !== pet.name.trim() || !integer(pet.stage, 1, 4) || !integer(pet.growth, 0, MAX_GROWTH) || !integer(pet.purity, 0, MAX_GROWTH) || !integer(pet.bond, 0, 100) || !integer(pet.satiety, 0, 100) || typeof pet.resting !== 'boolean' || !integer(pet.adoptedAt) || !integer(pet.evolvedAt) || !integer(pet.lastFedAt) || !integer(pet.lastInteractionAt) || !integer(pet.lastBondAt) || !INTERACTIONS.includes(pet.lastInteractionKind) || !validTrial(pet.trial, pet) || !validForage(pet.lastForage, pet) || !(pet.lastForageAt === undefined || integer(pet.lastForageAt))) return false;
      if (pet.lastForage && pet.lastForageAt !== pet.lastForage.at || !pet.lastForage && pet.lastForageAt) return false;
      const stage = STAGES[pet.stage - 1];
      if (pet.growth < stage.growthRequired || pet.purity < stage.purityRequired || pet.lastFedAt < pet.adoptedAt || pet.lastInteractionAt < pet.adoptedAt || (pet.evolvedAt && pet.evolvedAt < pet.adoptedAt)) return false;
      ids.add(pet.id);
    }
    if (value.starterClaimed !== (value.collection.length > 0) || (value.activeId !== null && !ids.has(value.activeId))) return false;
    if (Object.keys(value.commands).length > 8) return false;
    for (const [id, command] of Object.entries(value.commands)) if (!/^[A-Za-z0-9_-]{8,96}$/.test(id) || !record(command) || !integer(command.sequence, 1) || !/^[a-f0-9]{64}$/.test(command.hash) || !integer(command.at)) return false;
    return true;
  }
  function defaults(data) {
    let changed = false;
    // Existing names have no default/custom provenance. Preserve them exactly;
    // catalog updates apply to lineage/form labels and newly adopted companions.
    for (const pet of data.collection) for (const [key, value] of [['trial', null], ['lastForageAt', 0], ['lastForage', null]]) if (pet[key] === undefined) { pet[key] = value; changed = true; }
    return changed;
  }
  function validate(value) { if (!valid(value)) fail('pet_save_invalid', '灵宠档案暂无法读取，原记录已保留。'); const next = clone(value); defaults(next); return next; }
  function ensure(state) {
    if (!record(state)) fail('pet_save_invalid', '灵宠档案暂无法读取，原记录已保留。');
    if (state.pets === undefined) { state.pets = empty(); return { changed: true }; }
    if (!valid(state.pets)) fail('pet_save_invalid', '灵宠档案暂无法读取，原记录已保留。');
    return { changed: defaults(state.pets) };
  }
  function book(state) { ensure(state); return state.pets; }
  function petFor(state, petId) { const pet = book(state).collection.find(item => item.id === petId); if (!pet) fail('pet_not_owned', '请先领养这只灵宠。'); return pet; }
  function time(now) { if (!Number.isFinite(now) || now < 0) fail('pet_clock_invalid', '灵宠时钟暂不可用。'); return Math.floor(now); }
  function touch(state, now) { state.updatedAt = Math.max(state.updatedAt || 0, now); state.revision = (state.revision || 0) + 1; }
  function balance(state) { if (!integer(state.jade, 0, 100000000)) fail('pet_wallet_invalid', '悟玉账簿暂不可用。'); }
  function satietyAt(pet, now) { return Math.max(0, pet.satiety - Math.floor(Math.max(0, now - pet.lastFedAt) / (45 * MINUTE))); }
  function evolveInfo(state, pet) {
    if (pet.stage === 4) return null;
    const required = STAGES[pet.stage], minutes = Math.floor((state.totalFocusMs || 0) / MINUTE);
    const missing = { growth: Math.max(0, required.growthRequired - pet.growth), purity: Math.max(0, required.purityRequired - pet.purity), focusMinutes: Math.max(0, required.focusMinutesRequired - minutes) };
    const requirementsReady = Object.values(missing).every(n => n === 0), trialPassed = pet.trial?.stage === required.stage && pet.trial?.passed === true;
    return { ...required, name: SPECIES_MAP[pet.speciesId].stageNames[pet.stage], requirementsReady, trialPassed, canStartTrial: requirementsReady && !trialPassed, ready: requirementsReady && trialPassed, missing };
  }
  function publicTrial(trial) {
    if (!trial) return null;
    const q = trial.question;
    return { id: trial.id, stage: trial.stage, target: trial.target, streak: trial.streak, attempts: trial.attempts, passed: trial.passed, startedAt: trial.startedAt, updatedAt: trial.updatedAt, courseName: trial.courseName,
      question: q ? { id: q.id, source: q.source, subject: q.subject, prompt: q.prompt, options: q.options.map(o => ({ id: o.id, text: o.text })) } : null,
      feedback: trial.feedback ? { questionId: trial.feedback.questionId, correct: trial.feedback.correct, selectedOptionId: trial.feedback.selectedOptionId, correctOptionId: trial.feedback.correctOptionId, explanation: trial.feedback.explanation } : null };
  }
  function canForage(state, petId, now = Date.now()) {
    const pet = state.pets?.collection?.find(item => item.id === petId);
    return !!pet && state.pets.activeId === petId && !pet.resting && satietyAt(pet, now) <= FORAGE.satietyThreshold
      && now - pet.lastFedAt >= FORAGE.unfedHoursRequired * HOUR && (!pet.lastForageAt || now - pet.lastForageAt >= FORAGE.cooldownHours * HOUR);
  }
  // The full catalog stays available to the dedicated art/test preview. Student
  // snapshots reveal a hidden lineage only after the paid adoption is committed.
  // Ownership is the unlock receipt, so older rabbit saves need no migration or fee.
  function catalogFor(data) {
    const owned = new Set((data?.collection || []).map(pet => pet.speciesId));
    const locked = SPECIES.filter(species => species.hiddenUntilAdopted && !owned.has(species.id));
    return { ...CATALOG, species: SPECIES.filter(species => !species.hiddenUntilAdopted || owned.has(species.id)),
      mysteries: locked.map(species => ({ id: 'mystery-' + species.id, speciesId: species.id, name: '神秘灵契', adoptionPrice: species.adoptionPrice, mystery: true })) };
  }
  function snapshot(state, now = Date.now()) {
    const data = state.pets === undefined ? empty() : state.pets;
    if (!valid(data)) fail('pet_save_invalid', '灵宠档案暂无法读取，原记录已保留。');
    now = time(now);
    return {
      version: VERSION, starterClaimed: data.starterClaimed, activeId: data.activeId, inventory: { ...data.inventory }, catalog: catalogFor(data), effectiveFocusMinutes: Math.floor((state.totalFocusMs || 0) / MINUTE),
      collection: data.collection.map(pet => {
        const species = SPECIES_MAP[pet.speciesId];
        const satiety = satietyAt(pet, now), recent = Math.max(0, now - pet.lastInteractionAt);
        const mood = pet.resting ? 'sleeping' : pet.lastInteractionKind === 'feed' && recent < 5000 ? 'eating' : ['pet', 'play', 'evolve', 'adopt'].includes(pet.lastInteractionKind) && recent < 7000 ? 'happy' : satiety <= 30 ? 'hungry' : pet.bond >= 70 ? 'content' : 'idle';
        const lastForage = pet.lastForage ? { at: pet.lastForage.at, petId: pet.lastForage.petId, cropId: pet.lastForage.cropId, cropName: pet.lastForage.cropName, plotIndex: pet.lastForage.plotIndex, cycleId: pet.lastForage.cycleId, satietyAdded: pet.lastForage.satietyAdded } : null;
        return { id: pet.id, speciesId: pet.speciesId, name: pet.name, stage: pet.stage, growth: pet.growth, purity: pet.purity, bond: pet.bond, satiety, resting: pet.resting,
          adoptedAt: pet.adoptedAt, evolvedAt: pet.evolvedAt, lastFedAt: pet.lastFedAt, lastInteractionAt: pet.lastInteractionAt, lastInteractionKind: pet.lastInteractionKind, lastBondAt: pet.lastBondAt,
          lastForageAt: pet.lastForageAt || 0, lastForage, trial: publicTrial(pet.trial), mood, moodLabel: MOOD_LABELS[mood], stageName: species.stageNames[pet.stage - 1], nextEvolution: evolveInfo(state, pet),
          assetPrefix: species.assetPrefix, visualStage: species.visualStages[pet.stage - 1], visualStageName: species.visualStageNames[pet.stage - 1], ascended: pet.stage === 4,
          forage: { eligible: canForage(state, pet.id, now), satietyThreshold: FORAGE.satietyThreshold, unfedHoursRequired: FORAGE.unfedHoursRequired, cooldownHours: FORAGE.cooldownHours, lastAt: pet.lastForageAt || 0, lastEvent: lastForage,
            warning: satiety <= FORAGE.satietyThreshold ? '极饿时可能偷吃自家成熟灵草，只能充饥，不能成长或净化。' : '连续 48 小时未喂且饱食不高于 10 时，放出的灵宠可能偷吃自家成熟灵草。' } };
      })
    };
  }
  function adoptPet(state, speciesId, now = Date.now()) {
    now = time(now); const data = book(state); balance(state);
    if (typeof speciesId !== 'string' || !Object.hasOwn(SPECIES_MAP, speciesId)) fail('pet_species_unknown', '请选择图鉴中的灵宠。');
    if (data.collection.some(p => p.id === speciesId)) fail('pet_already_owned', '这只灵宠已经与你结缘。');
    const first = !data.starterClaimed, price = SPECIES_MAP[speciesId].adoptionPrice;
    if (state.jade < price) fail('jade_insufficient', '悟玉不足，还差 ' + (price - state.jade) + ' 悟玉。');
    if (first && data.inventory.cloudgrain + CATALOG.starterFood.cloudgrain > MAX_INVENTORY) fail('pet_inventory_full', '宠粮袋已满，请先喂食再领养。');
    const pet = { id: speciesId, speciesId, name: SPECIES_MAP[speciesId].name, stage: 1, growth: 0, purity: 0, bond: 10, satiety: 80, resting: false, adoptedAt: now, evolvedAt: 0, lastFedAt: now, lastInteractionAt: now, lastInteractionKind: 'adopt', lastBondAt: 0, trial: null, lastForageAt: 0, lastForage: null };
    state.jade -= price; data.collection.push(pet); data.starterClaimed = true;
    if (first) data.inventory.cloudgrain += CATALOG.starterFood.cloudgrain;
    data.activeId = pet.id; touch(state, now);
    return { ok: true, petId: pet.id, free: false, price, unlocked: !!SPECIES_MAP[speciesId].hiddenUntilAdopted, giftedFood: first ? { ...CATALOG.starterFood } : {} };
  }
  function buyPetFood(state, foodId, quantity, now = Date.now()) {
    now = time(now); const data = book(state); balance(state);
    if (typeof foodId !== 'string' || !Object.hasOwn(FOOD_MAP, foodId)) fail('pet_food_unknown', '请选择有效宠粮。');
    if (!integer(quantity, 1, CATALOG.maxPurchaseQuantity)) fail('pet_quantity_invalid', '每次可购买 1—20 份宠粮。');
    const price = FOOD_MAP[foodId].price * quantity;
    if (data.inventory[foodId] + quantity > MAX_INVENTORY) fail('pet_inventory_full', '这份宠粮已达到存放上限。');
    if (state.jade < price) fail('jade_insufficient', '悟玉不足，还差 ' + (price - state.jade) + ' 悟玉。');
    state.jade -= price; data.inventory[foodId] += quantity; touch(state, now);
    return { ok: true, foodId, quantity, price };
  }
  function feedPet(state, petId, foodId, now = Date.now()) {
    now = time(now); const pet = petFor(state, petId), data = state.pets;
    if (typeof foodId !== 'string' || !Object.hasOwn(FOOD_MAP, foodId)) fail('pet_food_unknown', '请选择有效宠粮。');
    if (!data.inventory[foodId]) fail('pet_food_empty', '宠粮袋里还没有这份点心，请先用悟玉置办。');
    const food = FOOD_MAP[foodId];
    if (pet.growth + food.growth > MAX_GROWTH || pet.purity + food.purity > MAX_GROWTH) fail('pet_growth_capacity', '灵宠成长已经达到当前版本上限。');
    data.inventory[foodId]--; pet.growth += food.growth; pet.purity += food.purity; pet.bond = Math.min(100, pet.bond + food.bond);
    pet.satiety = Math.min(100, satietyAt(pet, now) + food.satiety); pet.lastFedAt = now; pet.resting = false; pet.lastInteractionAt = now; pet.lastInteractionKind = 'feed';
    touch(state, now); return { ok: true, petId, foodId, growthAdded: food.growth, purityAdded: food.purity, evolutionReady: evolveInfo(state, pet)?.ready || false };
  }
  function evolvePet(state, petId, now = Date.now()) {
    now = time(now); const pet = petFor(state, petId), next = evolveInfo(state, pet);
    if (!next) fail('pet_stage_complete', '这只灵宠已经达到化境。');
    if (!next.requirementsReady) fail('pet_evolution_locked', '成长、净化与有效静修时长都达到要求后，才能开始突破。');
    if (!next.trialPassed) fail('pet_trial_required', '请先完成本阶段的连续答题试炼，再进行突破。');
    pet.stage = next.stage; pet.evolvedAt = now; pet.resting = false; pet.lastInteractionAt = now; pet.lastInteractionKind = 'evolve';
    pet.trial = null;
    touch(state, now); return { ok: true, petId, stage: pet.stage, stageName: next.name };
  }
  function setPetCompanion(state, petId, now = Date.now()) {
    now = time(now); const data = book(state);
    if (petId !== null) petFor(state, petId);
    data.activeId = petId; touch(state, now); return { ok: true, petId, activeId: petId };
  }
  function interactPet(state, petId, kind, now = Date.now()) {
    now = time(now); const pet = petFor(state, petId);
    if (!['pet', 'play', 'rest', 'wake'].includes(kind)) fail('pet_interaction_unknown', '请选择摸摸、玩耍、休息或唤醒。');
    let bondAdded = 0;
    if (['pet', 'play'].includes(kind) && (pet.lastBondAt === 0 || now - pet.lastBondAt >= INTERACTION_COOLDOWN_MS)) {
      bondAdded = Math.min(kind === 'play' ? 3 : 2, 100 - pet.bond); pet.bond += bondAdded; pet.lastBondAt = now;
    }
    if (kind === 'rest') pet.resting = true;
    if (kind === 'wake' || kind === 'play') pet.resting = false;
    pet.lastInteractionAt = now; pet.lastInteractionKind = kind; touch(state, now);
    return { ok: true, petId, kind, bondAdded, cooldownMs: Math.max(0, INTERACTION_COOLDOWN_MS - Math.max(0, now - pet.lastBondAt)) };
  }
  function renamePet(state, petId, name, now = Date.now()) {
    now = time(now); const pet = petFor(state, petId);
    if (!petName(name)) fail('pet_name_invalid', '请填写 1—24 字的灵宠名字。');
    pet.name = name.trim(); touch(state, now); return { ok: true, petId, name: pet.name };
  }
  function questionSet(input) {
    if (!record(input) || !text(input.contextKey, 512) || !identifier(input.courseId) || !text(input.courseName, 160) || !Array.isArray(input.questions)
      || input.questions.length < 1 || input.questions.length > 5000 || !input.questions.every(q => validQuestion(q))
      || new Set(input.questions.map(q => q.id)).size !== input.questions.length) fail('pet_questions_unavailable', '当前课程尚未配置可用的突破题目，请联系教师。');
    return { contextKey: input.contextKey, courseId: input.courseId, courseName: input.courseName, questions: input.questions.map(q => ({
      id: q.id, source: q.source, subject: q.subject, prompt: q.prompt, options: q.options.map(o => ({ id: o.id, text: o.text })), answerId: q.answerId, explanation: q.explanation
    })) };
  }
  function hash(value) { let n = 2166136261; for (let i = 0; i < value.length; i++) { n ^= value.charCodeAt(i); n = Math.imul(n, 16777619); } return n >>> 0; }
  // Offline practice only. Online providers resolve enrollment/curriculum on the server.
  function studyQuestionSet(courseId, allowedCardIds, contextKey) {
    const banks = global.SpiritStudyCourseBanks || {}, cards = global.SpiritCards;
    if (courseId === undefined || courseId === null) courseId = Object.keys(banks).find(id => cards?.getCourse(id) && record(banks[id]?.cards));
    const course = typeof courseId === 'string' ? cards?.getCourse(courseId) : null, bank = course ? banks[courseId] : null;
    if (!course || !record(bank?.cards) || !(allowedCardIds === undefined || Array.isArray(allowedCardIds) && allowedCardIds.every(identifier))) fail('pet_questions_unavailable', '尚未载入本课程的真实题库，暂时不能进行突破试炼。');
    const allowed = allowedCardIds === undefined ? null : new Set(allowedCardIds), questions = [];
    for (const card of course.cards) {
      if (allowed && !allowed.has(card.id)) continue;
      for (const q of bank.cards[card.id]?.questions || []) {
        if (!integer(q.answer, 0, (q.options || []).length - 1)) fail('pet_questions_unavailable', '课程题库暂无法读取，请重新载入。');
        questions.push({ id: 'card:' + q.id, source: 'card', subject: (course.name + ' · ' + card.title).slice(0, 160), prompt: q.prompt,
          options: q.options.map((label, index) => ({ id: 'o' + index, text: label })), answerId: 'o' + q.answer, explanation: q.explanation || '' });
      }
    }
    return questionSet({ contextKey: contextKey || 'offline:' + courseId + ':' + bank.version + ':' + hash((allowedCardIds || []).join('|')), courseId, courseName: course.name, questions });
  }
  function requirePausedTrial(state) { if (state.active?.status === 'running') fail('pet_trial_focus_running', '请先暂停当前静修，再专心进行突破答题。'); }
  function sameQuestion(q, current) { return !!q && !!current && current.prompt === q.prompt && current.answerId === q.answerId && JSON.stringify(current.options) === JSON.stringify(q.options); }
  function nextQuestion(trial, bank) {
    let choices = bank.questions.filter(q => !trial.seenIds.includes(q.id));
    if (!choices.length) choices = bank.questions.filter(q => q.id !== trial.question?.sourceId);
    if (!choices.length) choices = bank.questions;
    const q = choices[hash(trial.id + ':' + trial.attempts + ':' + trial.contextKey) % choices.length];
    trial.seenIds = [...trial.seenIds, q.id].slice(-64);
    return { ...clone(q), id: trial.id + '.q' + trial.attempts, sourceId: q.id };
  }
  function startPetTrial(state, petId, input, now = Date.now()) {
    now = time(now); const pet = petFor(state, petId), next = evolveInfo(state, pet);
    requirePausedTrial(state);
    if (!next) fail('pet_stage_complete', '这只灵宠已经达到化境。');
    if (!next.requirementsReady) fail('pet_evolution_locked', '成长、净化与有效静修时长都达到要求后，才能开始突破。');
    const bank = questionSet(input);
    if (pet.trial?.stage === next.stage && pet.trial.contextKey === bank.contextKey && (pet.trial.passed || sameQuestion(pet.trial.question, bank.questions.find(q => q.id === pet.trial.question?.sourceId)))) return { ok: true, petId, resumed: true, trial: publicTrial(pet.trial) };
    const trial = { version: 1, id: 'pt.' + petId + '.' + now.toString(36) + '.' + (state.revision + 1).toString(36), stage: next.stage, target: next.trialRequired,
      contextKey: bank.contextKey, courseId: bank.courseId, courseName: bank.courseName, startedAt: now, updatedAt: now, streak: 0, attempts: 0, passed: false, passedAt: 0, question: null, feedback: null, seenIds: [] };
    trial.question = nextQuestion(trial, bank); pet.trial = trial; touch(state, now);
    return { ok: true, petId, resumed: false, trial: publicTrial(trial) };
  }
  function answerPetTrial(state, petId, trialId, questionId, optionId, input, now = Date.now()) {
    now = time(now); const pet = petFor(state, petId), trial = pet.trial;
    requirePausedTrial(state);
    if (!trial || trial.id !== trialId || trial.stage !== pet.stage + 1) fail('pet_trial_expired', '这次突破试炼已结束，请重新打开。');
    if (trial.passed) fail('pet_trial_finished', '本次试炼已经通过，可以进行突破。');
    if (!trial.question || trial.question.id !== questionId) fail('pet_trial_question_expired', '这道题已经提交，请查看当前题目。');
    const bank = questionSet(input);
    if (trial.contextKey !== bank.contextKey || trial.courseId !== bank.courseId) fail('pet_trial_course_changed', '课程或授课范围已经更新，请重新开始本阶段试炼。');
    const q = trial.question, current = bank.questions.find(item => item.id === q.sourceId);
    if (!sameQuestion(q, current)) fail('pet_trial_content_changed', '这道题已经更新，请重新开始本阶段试炼。');
    if (!identifier(optionId) || !q.options.some(option => option.id === optionId)) fail('pet_trial_option_invalid', '请选择本题中的一个有效选项。');
    if (trial.attempts >= 1000000) fail('pet_trial_attempt_limit', '请重新开始本阶段试炼。');
    const correct = optionId === q.answerId;
    trial.attempts++; trial.streak = correct ? trial.streak + 1 : 0; trial.updatedAt = now;
    trial.feedback = { questionId: q.id, correct, selectedOptionId: optionId, correctOptionId: q.answerId, explanation: q.explanation };
    trial.passed = trial.streak >= trial.target; trial.passedAt = trial.passed ? now : 0;
    trial.question = trial.passed ? null : nextQuestion(trial, bank); touch(state, now);
    return { ok: true, petId, correct, passed: trial.passed, streak: trial.streak, target: trial.target, feedback: clone(trial.feedback), trial: publicTrial(trial) };
  }
  function cancelPetTrial(state, petId, now = Date.now()) {
    now = time(now); const pet = petFor(state, petId);
    if (pet.trial) { pet.trial = null; touch(state, now); }
    return { ok: true, petId, trial: null };
  }
  function foragePet(state, petId, input, now = Date.now()) {
    now = time(now); const pet = petFor(state, petId);
    if (!record(input) || Object.keys(input).length !== 4 || !['cropId', 'cropName', 'plotIndex', 'cycleId'].every(key => Object.hasOwn(input, key))
      || !identifier(input.cropId) || !text(input.cropName, 80) || !integer(input.plotIndex, 0, 4095) || !text(input.cycleId, 160)) fail('pet_forage_invalid', '灵草记录暂无法读取。');
    if (pet.lastForage?.cycleId === input.cycleId && pet.lastForage.plotIndex === input.plotIndex && pet.lastForage.cropId === input.cropId) return { ok: true, petId, duplicate: true, satietyAdded: 0, event: clone(pet.lastForage) };
    if (!canForage(state, petId, now)) fail('pet_forage_not_ready', '灵宠目前不需要自行觅食。');
    const event = { at: now, petId, cropId: input.cropId, cropName: input.cropName, plotIndex: input.plotIndex, cycleId: input.cycleId, satietyAdded: FORAGE.satietyAdded };
    pet.satiety = Math.min(100, satietyAt(pet, now) + FORAGE.satietyAdded); pet.lastFedAt = now; pet.lastForageAt = now; pet.lastForage = event;
    touch(state, now); return { ok: true, petId, satietyAdded: FORAGE.satietyAdded, event: clone(event) };
  }
  function exportState(state) {
    const result = clone(state);
    if (result.pets) { result.pets = validate(result.pets); for (const pet of result.pets.collection) pet.trial = null; }
    return result;
  }
  global.SpiritPetCore = Object.freeze({ VERSION, SPECIES, FOODS, SPECIES_MAP, FOOD_MAP, STAGES, CATALOG, FORAGE, MOOD_LABELS, INTERACTION_COOLDOWN_MS, empty, valid, validate, ensure, catalogFor, snapshot, adoptPet, buyPetFood, feedPet, evolvePet, setPetCompanion, interactPet, renamePet,
    satietyAt, canForage, foragePet, questionSet, studyQuestionSet, publicTrial, startPetTrial, answerPetTrial, cancelPetTrial, exportState });
})(typeof globalThis !== 'undefined' ? globalThis : window);
