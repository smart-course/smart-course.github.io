/* Familiar personalities are presentation rules, never saved rewards or costs.
 * All symbols come from the unchanged SpiritPetEmotions artwork. */
(function (global) {
  'use strict';
  const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const BASE = Object.freeze({ speciesId: '', label: '自在相伴', description: '自在散步，困了就休息。',
    sleepMinutes: 360, napSpreadMinutes: 20, walkSpeed: .84, runSpeed: 1.65,
    pauseMinMs: 1800, pauseMaxMs: 5000, idleTempo: 1, habit: '',
    affectionDurationMs: 3500, playDurationMs: 6000, shyAfterTouches: 3,
    cycleMs: 72000, habitMs: 0, runMs: 0 });
  const profiles = Object.freeze(Object.fromEntries([
    { speciesId: 'cloudfox', label: '亲人黏人', description: '爱撒娇，闲时嗅嗅地面、梳理毛发，尾巴也会轻轻摆起来。',
      sleepMinutes: 360, napSpreadMinutes: 20, walkSpeed: .90, runSpeed: 1.60,
      pauseMinMs: 1400, pauseMaxMs: 4400, idleTempo: 1.10, habit: 'nuzzle',
      affectionDurationMs: 6000, playDurationMs: 6500, shyAfterTouches: 7,
      cycleMs: 72000, habitMs: 6000, runMs: 0 },
    { speciesId: 'dragon', label: '悠然好奇', description: '悠然游身，抬首张望，舒展双臂后张口低吼，随后安静歇一歇。',
      sleepMinutes: 420, napSpreadMinutes: 20, walkSpeed: .62, runSpeed: 1.15,
      pauseMinMs: 4000, pauseMaxMs: 8000, idleTempo: .72, habit: 'look',
      affectionDurationMs: 4500, playDurationMs: 4500, shyAfterTouches: 3,
      cycleMs: 17000, habitMs: 10000, runMs: 0 },
    { speciesId: 'moonhare', label: '爱美傲娇', description: '常停下来理羽、展翅、昂首轻鸣，连续摸摸时更容易害羞。',
      sleepMinutes: 330, napSpreadMinutes: 15, walkSpeed: .94, runSpeed: 1.65,
      pauseMinMs: 2000, pauseMaxMs: 5200, idleTempo: 1.12, habit: 'preen',
      affectionDurationMs: 4200, playDurationMs: 6500, shyAfterTouches: 2,
      cycleMs: 64000, habitMs: 7000, runMs: 0 },
    { speciesId: 'sproutdeer', label: '慢悠悠的小瞌睡虫', description: '走得慢，歇得久，前蹄轻刨地，甩甩头颈，兴起时扬蹄立起，再轻轻落稳。',
      sleepMinutes: 480, napSpreadMinutes: 20, walkSpeed: .52, runSpeed: .95,
      pauseMinMs: 6000, pauseMaxMs: 11000, idleTempo: .58, habit: 'drowse',
      affectionDurationMs: 4500, playDurationMs: 4000, shyAfterTouches: 3,
      cycleMs: 18000, habitMs: 12000, runMs: 0 },
    { speciesId: 'tiger', label: '活泼贪玩', description: '眯眼打个大哈欠，伸伸懒腰，兴起时向前低吼或沿田埂短跑一阵。',
      sleepMinutes: 270, napSpreadMinutes: 15, walkSpeed: 1.10, runSpeed: 1.90,
      pauseMinMs: 800, pauseMaxMs: 2600, idleTempo: 1.30, habit: 'pounce',
      affectionDurationMs: 4000, playDurationMs: 9000, shyAfterTouches: 3,
      cycleMs: 16000, habitMs: 6000, runMs: 12000 },
    { speciesId: 'deer', label: '温顺机敏', description: '沿花草慢慢散步，低头觅草、轻抖耳朵，听见动静便抬首张望。',
      sleepMinutes: 360, napSpreadMinutes: 20, walkSpeed: .86, runSpeed: 1.55,
      pauseMinMs: 2400, pauseMaxMs: 5800, idleTempo: .92, habit: 'look',
      affectionDurationMs: 5000, playDurationMs: 6000, shyAfterTouches: 2,
      cycleMs: 74000, habitMs: 8000, runMs: 0 },
    { speciesId: 'rabbit', label: '活泼爱打盹', description: '常竖起耳朵听听动静、转头张望，兴起时沿田埂轻快跳几步。',
      sleepMinutes: 420, napSpreadMinutes: 20, walkSpeed: .98, runSpeed: 1.70,
      pauseMinMs: 1600, pauseMaxMs: 4200, idleTempo: 1.16, habit: 'drowse',
      affectionDurationMs: 5500, playDurationMs: 8000, shyAfterTouches: 6,
      cycleMs: 68000, habitMs: 8000, runMs: 10000 }
  ].map(profile => [profile.speciesId, Object.freeze(profile)])));
  // Per-animal actions share the existing fifteen expression drawings. Their
  // accessible descriptions explain the actual action instead of inventing a
  // second bubble or treating a spontaneous stretch as a feeding event.
  const actionNames=Object.freeze({sniff:'嗅闻',groom:'理毛',tail_swish:'舒尾',whisker_tail:'摆须舒尾',mane_shake:'抖鬃',call:'轻鸣',look:'张望',coil_stretch:'舒展长躯',rise:'昂首',preen:'理羽',wing_stretch:'展翅',feather_shake:'抖羽',hoof_stamp:'轻踏前蹄',hoof_paw:'前蹄轻刨',head_shake:'甩头抖颈',rear:'扬蹄立起',yawn:'打哈欠',drowse:'打盹',stretch:'伸懒腰',roar:'怒吼',dash:'短跑',graze:'低头吃草',chew:'咀嚼',bird_look:'转头张望',mouth:'轻轻张口',ear_flick:'抖耳',alert:'警觉张望',face_wash:'整理脸毛',hop:'轻跳'});
  const actions = Object.freeze(Object.fromEntries(Object.entries({
    cloudfox: [ ['sniff','curious','低头嗅嗅周围',5000,7000], ['groom','satisfied','慢慢梳理毛发',5000,7500], ['tail_swish','happy','轻轻舒展尾巴',4500,6500], ['chew','content','轻轻咀嚼，再自然合口',2800,4200] ],
    dragon: [ ['whisker_tail','content','轻摆龙须与长尾',5000,7500], ['coil_stretch','satisfied','缓缓舒展长躯',6000,8500], ['rise','curious','昂首望向远处',5000,7500], ['roar','surprised','双臂舒展，抬首张口怒吼',3400,4200] ],
    moonhare: [ ['preen','satisfied','细细梳理羽毛',5500,8000], ['wing_stretch','happy','舒展双翼',5000,7000], ['call','content','昂首轻鸣',3200,4800], ['bird_look','curious','短暂停顿，再转头看看左右',2500,3700] ],
    sproutdeer: [ ['sniff','curious','低头嗅嗅周围，再慢慢抬起',3200,4100], ['hoof_paw','content','抬起前蹄，向前轻刨再放下',3400,4200], ['head_shake','content','轻甩头颈，带动耳朵和鬃毛',2300,2900], ['rear','happy','后腿承重，双前蹄向前上方扬起，再轻轻落稳',3800,4400], ['roar','surprised','抬首张口低吼',2800,4000] ],
    tiger: [ ['yawn','drowsy','眯起眼睛打个哈欠，再慢慢合口',3800,4600], ['stretch','satisfied','前爪前伸，压低前胸，舒展后慢慢起身',5500,6800], ['roar','surprised','前爪站稳，头颈前送，张口低吼后自然回落',2900,3800], ['dash','playing','沿田埂短跑一阵',2200,3600,true] ],
    deer: [ ['graze','content','缓缓低头，轻嚼几口嫩草',6000,8500], ['ear_flick','curious','轻抖耳朵听听动静',3000,4200], ['alert','curious','抬首安静张望',4500,6000] ],
    rabbit: [ ['ear_flick','curious','竖耳听听周围',3000,4200], ['look','curious','转头安静张望',4000,5500], ['hop','playing','轻快跳上几步',1800,2800,true], ['graze','content','低头轻嚼嫩草，再慢慢抬头',4000,5600] ]
  }).map(([species,list])=>[species,Object.freeze([...list,['mouth','content','轻轻张口，再自然合拢',1300,1800]].map(([id,mood,label,minMs,maxMs,run=false])=>Object.freeze({id,name:actionNames[id],mood,label,minMs,maxMs,run})))])));
  // The recovered fawn has real head/ear joints and a four-leg Run gait. These
  // four gestures are implemented by the natural rig, not missing adult clips.
  const fawnActions=Object.freeze([
    {id:'ear_flick',name:'轻摆耳朵',mood:'curious',label:'轻摆耳朵听听周围',minMs:3000,maxMs:4200,run:false},
    {id:'alert',name:'抬头张望',mood:'curious',label:'抬起小脑袋看看四周',minMs:4000,maxMs:5500,run:false},
    {id:'graze',name:'低头吃草',mood:'content',label:'低头轻嚼几口嫩草',minMs:4800,maxMs:6500,run:false},
    {id:'dash',name:'轻快小跑',mood:'playing',label:'沿田埂轻快小跑几步',minMs:1800,maxMs:2600,run:true}
  ].map(Object.freeze));
  const infantActions=Object.freeze(Object.fromEntries(Object.entries({cloudfox:['chew'],dragon:['roar'],moonhare:['bird_look'],sproutdeer:['hoof_paw','head_shake','sniff','rear','roar'],tiger:['yawn','stretch','roar'],rabbit:['graze']}).map(([id,kinds])=>[id,Object.freeze(actions[id].filter(action=>kinds.includes(action.id)||action.id==='mouth'))])));
  const scheduleCache = new Map(), descriptorCache = new Map();
  const smooth = value => {const p=Math.max(0,Math.min(1,value));return p*p*(3-2*p);};

  function getProfile(pet) {
    const id = typeof pet === 'string' ? pet : pet?.speciesId || pet?.id;
    return typeof id === 'string' && own(profiles, id) ? profiles[id] : BASE;
  }
  const NO_ACTIONS = Object.freeze([]);
  function getActions(pet, stage) {
    const value = Number(stage ?? (typeof pet === 'object' ? pet?.stage : 1)), id=getProfile(pet).speciesId;
    if(value===1)return id==='deer'?fawnActions:infantActions[id]||NO_ACTIONS;
    return value >= 2 && value <= 4 ? actions[id] || NO_ACTIONS : NO_ACTIONS;
  }
  function hash(value) {
    let result = 2166136261;
    for (let index = 0; index < value.length; index++) result = Math.imul(result ^ value.charCodeAt(index), 16777619);
    return result >>> 0;
  }
  function unit(value){
    let n=hash(value);n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  function getActivity(pet, options = {}) {
    const profile = getProfile(pet), now = options.now === undefined ? Date.now() : options.now;
    const list=getActions(pet), fawn=list===fawnActions, exhibition=fawn && options.exhibition===true;
    const inactive = { pause: false, run: false, habit: '', habitProgress: 0, habitWeight: 0,
      habitMood: '', habitLabel: '', eventId: '', eventStartAt: null, eventEndAt: null,
      nextChangeAt: null, idleTempo: profile.idleTempo };
    if (!pet || !list.length || pet.preview && !exhibition || !profile.speciesId || !Number.isFinite(now) || now < 0
      || pet.resting || pet.mood === 'sleeping') return inactive;
    // Exhibition time starts when this preview actually opens. The first
    // gesture arrives after 4–7 seconds, then starts vary by 8–14 seconds.
    // Ordinary care keeps its original schedule; no timestamps enter the save.
    const startedAt=exhibition?Math.max(0,finite(options.exhibitionStartedAt)):0;
    const identity = profile.speciesId + ':' + (typeof pet.id === 'string' ? pet.id : profile.speciesId)
      + ':' + finite(pet.adoptedAt)+(fawn?':fawn':list===infantActions[profile.speciesId]?':young':'')+(exhibition?':exhibition:'+startedAt:'');
    const expressive=['dragon','sproutdeer','tiger'].includes(profile.speciesId);
    const cycleMs=exhibition?11000:profile.cycleMs,offset=exhibition?-startedAt:hash(identity)%cycleMs;
    const slot=Math.max(exhibition?0:-Infinity,Math.floor((now+offset)/cycleMs));
    const key=identity+':'+slot;
    let schedule=scheduleCache.get(key);
    if(!schedule){
      const event=index=>{
        // Shuffle each bag once: all traits get a turn without a fixed action
        // loop. Timing and duration use separate stable hashes per event.
        const bag=Math.floor(index/list.length),position=((index%list.length)+list.length)%list.length;
        const shuffled=number=>{
          const order=list.map((_item,i)=>i);let state=Math.floor(unit(identity+':bag:'+number)*4294967296);
          // With two choices, swapping a bag also changes its last item.
          // Keep their order stable; event times and durations still vary.
          if(order.length===2)return unit(identity+':pair-order')<.5?order:order.reverse();
          for(let i=order.length-1;i>0;i--){state=(Math.imul(state,1664525)+1013904223)>>>0;const j=state%(i+1);[order[i],order[j]]=[order[j],order[i]];}
          return order;
        };
        const order=shuffled(bag),previous=shuffled(bag-1);
        if(order[0]===previous[previous.length-1])[order[0],order[1]]=[order[1],order[0]];
        const action=list[order[position]],jitter=unit(identity+':start:'+index),duration=unit(identity+':duration:'+index);
        // The three new expressive families act every 16–18 seconds with a
        // small independent jitter; even the longest clip ends within its slot.
        const startAt=index*cycleMs-offset+(exhibition?4000:expressive?2400:8000)+jitter*(exhibition?3000:expressive?3200:24000);
        const durationMs=action.minMs+duration*(action.maxMs-action.minMs),endAt=startAt+(exhibition?Math.min(5500,durationMs):durationMs);
        return {action,startAt,endAt,id:identity+':daily:'+index};
      };
      schedule=exhibition && slot>0?[event(slot-1),event(slot),event(slot+1)]:[event(slot),event(slot+1)];
      if(scheduleCache.size>=96)scheduleCache.delete(scheduleCache.keys().next().value);
      scheduleCache.set(key,schedule);
    }
    const event=schedule.find(item=>now<item.endAt);
    if(!event||now<event.startAt)return {...inactive,nextChangeAt:event?.startAt||null};
    const p=(now-event.startAt)/(event.endAt-event.startAt),action=event.action;
    return { pause:!action.run,run:action.run,habit:action.id,habitProgress:p,
      habitWeight:smooth(p/.20)*(1-smooth((p-.72)/.28)),habitMood:action.mood,habitLabel:action.label,
      eventId:event.id,eventStartAt:event.startAt,eventEndAt:event.endAt,
      nextChangeAt:event.endAt,idleTempo:profile.idleTempo };
  }
  function feedbackDuration(kind, pet) {
    const profile = getProfile(pet), key = typeof kind === 'object' ? kind?.key : kind;
    if (key === 'play' || key === 'playing') return profile.playDurationMs;
    if (['pet', 'heart', 'happy', 'shy', 'wake'].includes(key)) return profile.affectionDurationMs;
    if (['evolve', 'evolution', 'surprised'].includes(key)) return 5000;
    return 3500;
  }
  function actionKey(kind, pet, touches) {
    const aliases = { pet: 'happy', heart: 'happy', wake: 'happy', play: 'playing', feed: 'eating', forage: 'foraging', rest: 'sleeping', evolve: 'surprised', evolution: 'surprised', focus: 'focused' };
    const key = own(aliases, kind) ? aliases[kind] : kind;
    return ['pet', 'heart'].includes(kind) && touches >= getProfile(pet).shyAfterTouches ? 'shy' : key;
  }
  function reaction(kind, pet, options = {}) {
    const emotions = global.SpiritPetEmotions;
    if (!emotions) return undefined;
    if (!getProfile(pet).speciesId) return emotions.reaction(kind, pet, options);
    const now = finite(options.now, Date.now());
    const key = pet?.resting || pet?.mood === 'sleeping' ? 'sleeping' : actionKey(kind, pet, finite(options.touchCount));
    const state = own(emotions.states, key) ? emotions.states[key] : emotions.states.happy;
    return { ...state, at: now, until: now + feedbackDuration(kind, pet) };
  }
  function resolveEmotion(pet, options = {}) {
    const emotions = global.SpiritPetEmotions;
    if (!emotions) return undefined;
    if (!pet || !getProfile(pet).speciesId) return emotions.resolve(pet, options);
    // Manual/automatic rest is resolved by the host before this presentation
    // function. It always wins over personality and temporary affection.
    if (pet.resting || pet.mood === 'sleeping') return emotions.states.sleeping;
    const now = finite(options.now, Date.now()), touches = finite(options.touchCount);
    const feedback = options.feedback, kind = typeof feedback === 'object' ? feedback?.key : feedback;
    const started = finite(options.feedbackAt ?? feedback?.at);
    const until = finite(options.feedbackUntil ?? feedback?.until, started + feedbackDuration(kind, pet));
    if (kind && started <= now && until > now) {
      const key = actionKey(kind, pet, touches);
      return emotions.resolve(pet, { ...options, now, feedback: key, feedbackAt: started, feedbackUntil: until, touchCount: 0 });
    }
    // Confirmed event timestamps keep a longer happy/play response consistent
    // across a page switch. Feeding retains the established priority/window.
    const interactionAt = finite(pet.lastInteractionAt), fedAt = finite(pet.lastFedAt);
    const recentFeed = fedAt > 0 && now >= fedAt && now - fedAt < 5500;
    const feedInteraction = ['feed', 'eating'].includes(pet.lastInteractionKind)
      && interactionAt > 0 && now >= interactionAt && now - interactionAt < 5500;
    if (recentFeed || feedInteraction) return emotions.states.eating;
    const care = ['pet', 'play', 'wake'].includes(pet.lastInteractionKind)
      && interactionAt > 0 && now >= interactionAt && now - interactionAt < feedbackDuration(pet.lastInteractionKind, pet);
    if (care) return emotions.states[actionKey(pet.lastInteractionKind, pet, touches)] || emotions.states.happy;
    // The unmodified resolver supplies hunger/accessibility descriptors and
    // priority. Suppress its generic five-second care window after a shorter
    // personality response has finished, without changing the actual record.
    const presented = ['pet', 'play', 'wake'].includes(pet.lastInteractionKind)
      ? { ...pet, lastInteractionAt: 0 } : pet;
    const result = emotions.resolve(presented, { ...options, now, feedback: '', feedbackAt: 0, feedbackUntil: 0, idleTime: 0 });
    const activity = own(options,'activity') ? options.activity : getActivity(pet, { now });
    if (!['content', 'satisfied', 'idle'].includes(result.key) && !(result.key==='walking'&&activity?.run)) return result;
    if(!activity?.habit||!own(emotions.states,activity.habitMood))return result;
    const descriptorKey=getProfile(pet).speciesId+':'+activity.habit+':'+activity.habitLabel;
    if(!descriptorCache.has(descriptorKey))descriptorCache.set(descriptorKey,Object.freeze({...emotions.states[activity.habitMood],label:activity.habitLabel}));
    return descriptorCache.get(descriptorKey);
  }
  global.SpiritPetPersonality = Object.freeze({ version: 148, profiles, actions, getProfile, getActions, getActivity, feedbackDuration, reaction, resolveEmotion });
})(typeof window !== 'undefined' ? window : globalThis);
