/* v157 / Three r160: tiger stretches/roars and qilin rears over the planted idle rig.
 * The natural gait owns travelling limbs, flight chains and recovered cloth;
 * navigation continues to own position, heading, destinations and home state. */
(function (global) {
  'use strict';
  const BASE = ['Idle', 'Walk', 'Run', 'Play', 'Sleep'];
  const HABITS = Object.freeze({
    fox: { sniff:'Sniff', groom:'Groom', nuzzle:'Groom', tail_swish:'TailShake' },
    dragon: { coil_stretch:'Stretch', rise:'HeadRaise', look:'WhiskerTail', whisker_tail:'WhiskerTail' },
    phoenix: { preen:'Preen', wing_stretch:'WingStretch', feather_shake:'Call', call:'Call' },
    qilin: { hoof_stamp:'HoofStep', sniff:'Sniff', drowse:'ManeShake', mane_shake:'ManeShake' },
    tiger: { stretch:'Stretch', roar:'Roar', dash:'SprintStart', pounce:'Play' },
    deer: { graze:'Forage', ear_flick:'EarTurn', alert:'Alert', look:'Alert' },
    rabbit: { face_wash:'FaceWash', ear_flick:'EarListen', listen:'EarListen', hop:'Hop' }
  });
  const controllers = new WeakMap();
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
  const normalized = name => String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
  const smooth = n => n * n * (3 - 2 * n);

  function supports(model) {
    return (model?.userData?.petFinal?.revision === 120 && model.userData.petFinal.nativeAnimations === true
      || model?.userData?.petRestoredRabbit?.revision === 121 || model?.userData?.petRestoredDeer?.revision === 122)
      && BASE.every(name => model.animations?.some(clip => clip.name === name));
  }

  function refreshPose(model, meshes, revision) {
    // r160 updates bindMatrixInverse in updateMatrixWorld, not updateWorldMatrix.
    model.updateWorldMatrix(true, false); model.updateMatrixWorld(true);
    for (const mesh of meshes) {
      mesh.skeleton.update(); mesh.userData.softwarePoseVersion = revision;
      mesh.boundingBox = null; mesh.boundingSphere = null;
    }
  }

  function create(model, options = {}) {
    if (controllers.has(model)) return controllers.get(model);
    const T = options.THREE || global.THREE;
    if (!T || !supports(model)) return null;
    const spec = model.userData.petFinal || model.userData.petRestoredRabbit || model.userData.petRestoredDeer;
    const featherTail = global.SpiritPetPhoenixTail?.create(model, {...options, THREE:T, spec}) || null;
    const rabbitEars = global.SpiritPetRabbitEars?.create(model, {...options, THREE:T, spec}) || null;
    const natural = global.SpiritPetNaturalGait?.create(model, {...options, THREE:T, spec});
    if (!natural) { rabbitEars?.dispose(); featherTail?.dispose(); return null; }
    const life = global.SpiritPetLife?.create(model, {...options, THREE:T, spec,
      sourceHeight:natural.getStatus().sourceHeight,plantGesture:natural.plantGesture}) || null;
    const restoredRabbit = !!model.userData.petRestoredRabbit, mixer = new T.AnimationMixer(model);
    const restoredAdapter = restoredRabbit ? global.SpiritPetRabbitV121 : model.userData.petRestoredDeer ? global.SpiritPetDeerV122 : null;
    const blink = global.SpiritPetBlink?.create(model, {...options, THREE:T, spec}) || null;
    const clips = model.animations.slice(), actions = Object.fromEntries(clips.map(clip => [clip.name, mixer.clipAction(clip)]));
    const names = Object.keys(actions), meshes = [];
    model.traverse(node => { if (node.isSkinnedMesh) { meshes.push(node); node.frustumCulled = false; } });
    const modes = natural.getStatus().modes;
    const nativeSpeeds = {Walk:modes.Walk.speed, Run:modes.Run.speed};
    for (const [name, action] of Object.entries(actions)) {
      const once = !BASE.includes(name) && name !== 'Hop';
      action.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity); action.clampWhenFinished = once;
    }
    const flying = spec.stage > 1 && ['dragon', 'phoenix'].includes(spec.family);
    let mode = 'Idle', currentClip = '', eventKey = '', clipSerial = 0, revision = 0;
    let transition = null, rate = 1, elapsed = 0, disposed = false, habit = '', turning = false;

    function select(name, token, reduced, progress) {
      if (name === currentClip && token === eventKey) return;
      const previous = currentClip, next = actions[name];
      const from = Object.fromEntries(names.map(key => [key, actions[key].isScheduled() && actions[key].enabled ? actions[key].getEffectiveWeight() : 0]));
      const phase = ['Walk', 'Run'].includes(previous) && ['Walk', 'Run'].includes(name)
        ? actions[previous].time / actions[previous].getClip().duration : null;
      next.reset().setEffectiveWeight(from[name] || 0).play();
      if (phase !== null) next.time = (phase % 1) * next.getClip().duration;
      else if (!BASE.includes(name) && name !== 'SprintStart' && progress > 0) next.time = Math.min(.96, progress) * next.getClip().duration;
      currentClip = name; eventKey = token; clipSerial++;
      transition = {from, elapsed:0, duration:!previous || reduced ? 0 : name === 'Sleep' || previous === 'Sleep' ? .85 : .38};
    }

    function locomotion(requestedSpeed, running = false, worldScale = 1, approaching = false) {
      return natural.locomotion(requestedSpeed, running, worldScale, approaching);
    }

    function update(input = {}) {
      if (disposed) return;
      life?.beforeMixer();
      blink?.beforeMixer();
      featherTail?.beforeMixer();
      natural.beforeMixer();
      // Only the scene's explicit pose budget may collect several already
      // bounded visible frames. Ordinary callers keep the foreground stall cap.
      const dt = Number.isFinite(input.accumulatedElapsed) ? clamp(input.accumulatedElapsed, 0, 12)
        : Number.isFinite(input.frameElapsed) ? clamp(input.frameElapsed, 0, 1.2) : clamp(finite(input.delta), 0, .15);
      const reduced = !!input.reducedMotion;
      mode = BASE.includes(input.mode) ? input.mode : 'Idle'; habit = String(input.habit || ''); turning = !!input.turning;
      const progress = clamp(finite(input.habitProgress), 0, 1), explicit = input.clipName || input.clip;
      let wanted = actions[explicit] ? explicit : mode, token = '';
      const characteristic = HABITS[spec.family]?.[habit];
      const lifeHabit = !!life && !explicit && (spec.family === 'deer' && habit === 'graze'
        || spec.family === 'qilin' && global.SpiritPetQilinHabits?.kinds.includes(habit)
        || spec.family === 'tiger' && global.SpiritPetTigerHabits?.kinds.includes(habit));
      if (!explicit && !lifeHabit && mode !== 'Sleep' && !turning && actions[characteristic]) {
        const travelling = mode === 'Walk' || mode === 'Run';
        if (!travelling || characteristic === 'Hop' || characteristic === 'SprintStart' && progress < .36) wanted = characteristic;
      }
      if (!BASE.includes(wanted)) token = String(input.habitEventId || habit || wanted);
      select(wanted, token, reduced, progress);
      const action = actions[currentClip], characteristicClip = !BASE.includes(currentClip);
      const duration = Math.max(.1, finite(input.habitDuration));
      rate = clamp(finite(input.rate, 1), ['Walk', 'Run'].includes(mode) ? 0 : .3, 1.8);
      if (characteristicClip && input.habitDuration > 0 && currentClip !== 'Hop') {
        const span = currentClip === 'SprintStart' ? duration * .36 : duration;
        rate = clamp(action.getClip().duration / span, .3, 1.8);
      }
      if (transition) {
        transition.elapsed += reduced ? 0 : dt;
        const p = reduced || transition.duration === 0 ? 1 : clamp(transition.elapsed / transition.duration, 0, 1), blend = smooth(p);
        for (const name of names) {
          const target = name === currentClip ? 1 : 0;
          actions[name].setEffectiveWeight(transition.from[name] * (1 - blend) + target * blend);
          if (p === 1 && target === 0) actions[name].stop();
        }
        if (p === 1) transition = null;
      }
      for (const name of names) if (actions[name].isScheduled()) actions[name].setEffectiveTimeScale(reduced ? 0 : name === currentClip ? rate : 1);
      if (reduced) action.time = 0;
      mixer.update(reduced ? 0 : dt); elapsed += reduced ? 0 : dt;
      const actionWeight = name => actions[name]?.isScheduled() && actions[name].enabled ? actions[name].getEffectiveWeight() : 0;
      const sample = {dt:reduced ? 0 : dt, elapsed, currentClip,
        locomotionWeight:actionWeight('Walk')+actionWeight('Run'),
        regularWeight:actionWeight('Idle')+actionWeight('Walk')+actionWeight('Run'), sleepWeight:actionWeight('Sleep')};
      natural.update({...input, mode, rate, ...(lifeHabit?{habit:''}: {})}, sample);
      featherTail?.update({...input, mode, rate}, sample);
      life?.update({...input, mode, rate}, sample);
      sample.gestureEyeClosure=life?.getEyeClosure?.()||0;
      const eyeClosure = blink?.update({...input, mode, rate}, sample);
      restoredAdapter?.updateAppearance(model, eyeClosure ?? actionWeight('Sleep'), {software:options.software, naturalBlink:!!blink, THREE:T});
      refreshPose(model, meshes, ++revision);
    }

    function getStatus() {
      const action = actions[currentClip], sleep = actions.Sleep;
      const gait = natural.getStatus();
      return {version:121, rigRevision:121, presentationRevision:157, revision, family:spec.family, stage:spec.stage, mode, currentClip, clipSerial,
        authoredClips:true, nativeAnimations:true, proceduralGait:true, forward:'+Z', flying, rate, elapsed, time:action?.time || 0,
        duration:action?.getClip().duration || 0, transitioning:!!transition, transition:!!transition, turning, habit,
        sleepBlend:sleep.isScheduled() && sleep.enabled ? sleep.getEffectiveWeight() : 0,
        sleepTexture:restoredAdapter?'restored-v119-texture':'embedded-native-pose', closedEyes:blink ? blink.getStatus().weight >= .85 : (!!restoredAdapter || spec.stage > 1) && sleep.isScheduled() && sleep.getEffectiveWeight() >= .5,
        gaitPhase:gait.phase,
        weights:Object.fromEntries(names.map(name => [name, actions[name].isScheduled() && actions[name].enabled ? actions[name].getEffectiveWeight() : 0])),
        clips:names.slice(), nativeSpeeds:{...nativeSpeeds},
        gait, naturalGait:gait, rabbitEars:rabbitEars?.getStatus() || null, featherTail:featherTail?.getStatus() || null, blink:blink?.getStatus() || null, life:life?.getStatus() || null,
        overlays:['world-sole-contacts',...(restoredRabbit?['v119-wind-ribbon']:[]),...(rabbitEars?['infant-ear-head-binding']:[]),...(featherTail?['phoenix-tail-feathers']:[]),...(blink?['natural-eyelids']:[]),...(life?['species-mouth-and-head']:[]),...(spec.family==='tiger'&&life?['planted-tiger-stretch-and-roar']:[]),...(spec.family==='qilin'&&life?['hindleg-supported-rear']:[])]};
    }
    function dispose() {
      if (disposed) return; disposed = true; life?.dispose(); mixer.stopAllAction(); mixer.uncacheRoot(model); natural.dispose(); rabbitEars?.dispose(); featherTail?.dispose(); blink?.dispose(); controllers.delete(model);
    }
    const controller = {version:121, update, locomotion, getStatus, getGroundContacts:() => natural.getGroundContacts(), dispose,
      getOwnedGeometries:() => [...new Set([...natural.getOwnedGeometries(),...(rabbitEars?.getOwnedGeometries() || []),...(featherTail?.getOwnedGeometries() || []),...(blink?.getOwnedGeometries() || []),...(life?.getOwnedGeometries() || [])])]};
    controllers.set(model, controller); update({mode:'Idle', delta:0}); return controller;
  }
  global.SpiritPetFinalMotion = Object.freeze({version:121, supports, create, habits:HABITS,
    get:model => controllers.get(model) || null, dispose:model => controllers.get(model)?.dispose()});
})(typeof window !== 'undefined' ? window : globalThis);
