/* 灵宠情绪仅由已有照料记录与短时互动推导，不写入账本、不改变奖励。 */
(function (global) {
  'use strict';
  const states = {
    idle:      { glyph: '✧', label: '等待与你结缘', motion: 'idle', color: '#88b7a1' },
    content:   { glyph: '✦', label: '悠闲相伴', motion: 'idle', color: '#79a68a' },
    happy:     { glyph: '♥', label: '好喜欢你', motion: 'nuzzle', color: '#df8093' },
    playing:   { glyph: '♪', label: '开心玩耍', motion: 'bounce', color: '#d69b45' },
    curious:   { glyph: '?', label: '好奇地张望', motion: 'tilt', color: '#64a4be' },
    drowsy:    { glyph: '…z', label: '有点困了', motion: 'yawn', color: '#a291c5' },
    sleeping:  { glyph: 'zzZ', label: '正在小憩', motion: 'sleep', color: '#9385ba' },
    hungry:    { glyph: '🍚', label: '想吃点心', motion: 'sniff', color: '#cf9851' },
    eating:    { glyph: '🍡', label: '吃得香香', motion: 'munch', color: '#79a667' },
    foraging:  { glyph: '🍃', label: '偷偷加餐啦', motion: 'munch', color: '#79a667' },
    satisfied: { glyph: '☺', label: '吃饱很满足', motion: 'relax', color: '#8ca66e' },
    shy:       { glyph: '〃', label: '被摸得有点害羞', motion: 'shy', color: '#d98c9b' },
    focused:   { glyph: '✧', label: '陪你静心', motion: 'breathe', color: '#72a997' },
    surprised: { glyph: '✧!', label: '灵光一闪', motion: 'delight', color: '#d5ad59' },
    walking:   { glyph: '🐾', label: '田间散步', motion: 'walk', color: '#8aad7e' }
  };
  for (const [key, value] of Object.entries(states)) states[key] = Object.freeze({ key, ...value });
  const catalog = Object.freeze(states);
  const aliases = Object.freeze({ pet: 'happy', heart: 'happy', wake: 'happy', play: 'playing', feed: 'eating', forage: 'foraging', rest: 'sleeping', evolve: 'surprised', evolution: 'surprised', focus: 'focused' });
  const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const at = value => Math.max(0, number(value));
  const sleeping = pet => !!pet && (!!pet.resting || pet.mood === 'sleeping');

  // v126: original rounded sticker expressions. The same fifteen state keys
  // keep their care/behaviour meaning; only the shared visual vocabulary changes.
  // Crisp vector eyes and mouths remain readable in a small garden balloon.
  const pixelCache = new Map();
  const artVersion = '48-v126';
  const artNamespace = 'pe126-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
  let artSequence = 0;
  function pixelKey(value) {
    const key = typeof value === 'string' ? value : value?.key;
    const resolved = Object.prototype.hasOwnProperty.call(aliases, key) ? aliases[key] : key;
    return Object.prototype.hasOwnProperty.call(catalog, resolved) ? resolved : 'content';
  }
  function emotionSvg(key, prefix) {
    const ink='#515653', muted='#84938c';
    const colours={cream:['#fffef9','#f5ecd9'],rose:['#fff0f1','#f4bac7'],gold:['#fff4ce','#f0d18d'],blue:['#f2fbff','#bddce8'],jade:['#f2faec','#bbd8be'],lilac:['#f7f3ff','#d6c9ed']};
    const defs='<defs>'+Object.entries(colours).map(([name,c])=>'<linearGradient id="'+prefix+'-'+name+'" x1="0" y1="0" x2=".25" y2="1"><stop stop-color="'+c[0]+'"/><stop offset="1" stop-color="'+c[1]+'"/></linearGradient>').join('')+'</defs>';
    const fill=name=>'url(#'+prefix+'-'+name+')';
    const path=(d,color='none',stroke=ink,width=1.8,extra='')=>'<path d="'+d+'" fill="'+color+'"'+(stroke?' stroke="'+stroke+'" stroke-width="'+width+'"':'')+(extra?' '+extra:'')+'/>';
    const group=(name,body,delay)=>'<g class="'+name+'"'+(delay===undefined?'':' style="--pet-part-delay:'+delay+'s"')+'>'+body+'</g>';
    const main=body=>group('pet-emotion-core pet-emotion-main',body);
    const dot=(x,y,r,c=ink)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
    const pill=(x,y,w=2.6,h=5.3,c=ink)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+w/2+'" fill="'+c+'"/>';
    const sparkle=(x,y,r=3,c='#d8b970')=>path('M'+x+' '+(y-r)+'Q'+x+' '+y+' '+(x+r)+' '+y+'Q'+x+' '+y+' '+x+' '+(y+r)+'Q'+x+' '+y+' '+(x-r)+' '+y+'Q'+x+' '+y+' '+x+' '+(y-r)+'Z',c,'');
    const heart=(x,y,s=1)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+path('M0 2C-4-3-9 1-7 5C-6 8-2 10 0 12C2 10 6 8 7 5C9 1 4-3 0 2Z',fill('rose'),'#d890a3',.9)+'</g>';
    const accent=(body,second=false,delay)=>group('pet-emotion-accent'+(second?' pet-emotion-accent-secondary':''),body,delay);
    const face=(colour='cream')=>path('M24 10C34 10 40 17.4 39.4 26C39 34.7 33.6 39.3 24 39.3C14.4 39.3 9 34.7 8.6 26C8 17.4 14 10 24 10Z',fill(colour),'#d6ddd1',.85)+path('M13.5 19Q16.5 13 22 13','none','#fffefb',2.3,'opacity=".9"');
    const cheeks=()=>'<ellipse cx="14.5" cy="28" rx="3.5" ry="1.9" fill="#edb4b7" opacity=".62"/><ellipse cx="33.5" cy="28" rx="3.5" ry="1.9" fill="#edb4b7" opacity=".62"/>';
    const eyes=(mode='open')=>group('pet-emotion-eyes',mode==='smile'?path('M15.2 23.7Q18 19.8 20.8 23.7M27.2 23.7Q30 19.8 32.8 23.7'):mode==='closed'?path('M15.2 22.8Q18 25.4 20.8 22.8M27.2 22.8Q30 25.4 32.8 22.8'):pill(17,21)+pill(28.4,21));
    const smile=()=>path('M20.3 29.8Q24 33.6 27.7 29.8','none',ink,1.7);
    const leaf=(x=34,y=10,s=1)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+path('M0 6C-1-1 4-5 10-5C11 1 6 6 0 6Z',fill('jade'),'#8cad92',1)+path('M-1 8L6-1','none','#8cad92',1.2)+'</g>';
    const z=(x,y,s=1)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+path('M0 0H6L0 6H6','none','#a294b7',1.9)+'</g>';
    const bowl=()=>path('M11 32H37C36 39 31 42 24 42C17 42 12 39 11 32Z',fill('blue'),'#98b7c0',1)+path('M11 32Q24 28 37 32Q24 35.5 11 32Z','#fffefa','#b8c8c5',1)+path('M18 37Q24 40 30 37','none','#fffefa',1.8);
    const note=(x,y,s=1)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+path('M5 0V9M5 0L10 2V5','none','#b99b69',1.8)+path('M5 8C2 6-2 9 0 11C2 13 6 11 5 8Z',fill('gold'),'#b99b69',.8)+'</g>';
    let body='';
    switch(key){
      case 'happy':
        body=main(face('rose')+eyes('smile')+cheeks()+path('M20.4 28.8Q24 33.7 27.6 28.8','none',ink,1.8))+accent(heart(38,4,.65),false,0)+accent(heart(7,30,.38),true,.45);
        break;
      case 'playing':
        body=main(face()+eyes('smile')+cheeks()+path('M18.2 27.8H29.8Q29.3 35 24 35Q18.7 35 18.2 27.8Z','#77746a','',0)+path('M20.5 32.8Q24 29.9 27.5 32.8Q24 35.7 20.5 32.8Z','#edb1b4',''))+group('pet-emotion-note',note(4,7,.8),0)+group('pet-emotion-note',note(38,5,.72),.38);
        break;
      case 'curious':
        body=main(face('blue')+group('pet-emotion-look',pill(16.2,21,3.1,6.3)+pill(29,20.2,3.1,6.3))+path('M14.5 17.8L20.4 17M28.1 16.8Q31 15.2 33 16.5','none',muted,1.3)+path('M22 31Q24 29 26 31','none',ink,1.7))+group('pet-emotion-question-mark',path('M35 7C35 3 43 3 43 7C43 10 39 9.5 39 12','none','#7daabd',2.2)+dot(39,15.7,1.25,'#7daabd'));
        break;
      case 'drowsy':
        body=main(face('lilac')+path('M14.8 22.5H21.3M26.7 22.5H33.2','none',ink,1.8)+pill(17,22.5,2.5,3.2)+pill(28.5,22.5,2.5,3.2)+group('pet-emotion-yawn',path('M21 31C21 26.2 27 26.2 27 31C27 36 21 36 21 31Z','#8b8095','')+path('M22.3 33Q24 31.3 25.7 33','none','#e7bfc8',1.4))+path('M10 35Q8 30 13 30Q17 30 18 35','url(#'+prefix+'-cream)','#d6c6cd',1))+group('pet-emotion-z pet-emotion-z-1',z(37,5,.85),-.8);
        break;
      case 'sleeping':
        body=group('pet-emotion-sleep-face',path('M7 28C7 20 12.2 15 21 15C30 15 35 21 35 28C35 35.5 29.2 39 21 39C12.8 39 7 35.5 7 28Z',fill('lilac'),'#d0c5e0',.9)+path('M11 26Q14 29 17 26M24 26Q27 29 30 26','none',ink,1.7)+path('M19 32Q21 34 23 32','none',ink,1.4)+path('M5 38Q11 35 20 39Q27 35 37 38','none','#e2dae9',3))+group('pet-emotion-moon',path('M34 3C28 6 29 13 34 15C38 16 42 14 43 10C37 12 32 8 34 3Z',fill('gold'),'#d3bc80',.8))+group('pet-emotion-z pet-emotion-z-1',z(37,27,.73),-.1)+group('pet-emotion-z pet-emotion-z-2',z(39,19,.52),-1.5);
        break;
      case 'hungry':
        body=main(face()+path('M14.5 17.6L21 16M27 16L33.5 17.6','none',muted,1.3)+group('pet-emotion-pleading-eyes',pill(15.8,20,5.7,7.4,'#697069')+pill(26.5,20,5.7,7.4,'#697069')+dot(17.5,21.8,1.15,'#fffefa')+dot(28.2,21.8,1.15,'#fffefa'))+path('M21.5 29.5Q24 27.6 26.5 29.5','none',ink,1.4))+group('pet-emotion-bowl',bowl())+group('pet-emotion-rumble',path('M5.5 29L3.5 31L5.5 33M42.5 29L44.5 31L42.5 33','none','#c6ad79',1.6));
        break;
      case 'eating':
        body=main(face()+eyes('smile')+group('pet-emotion-chew',cheeks()+path('M19 29Q21.5 31.8 24 29Q26.5 31.8 29 29','none',ink,1.8)+path('M11 28Q8 31 12 33M37 28Q40 31 36 33','none','#dabdab',1.4)))+group('pet-emotion-snack',path('M32 30C35 27 39 28 40 30C38 31 39 34 42 34C43 40 39 43 35 42C30 41 29 34 32 30Z',fill('gold'),'#d6ba80',1)+dot(34,34,1.1,'#d0b177')+dot(37,38,.9,'#d0b177'))+group('pet-emotion-crumb',dot(43,29,1.2,'#dcc38d')+dot(45,34,.75,'#dcc38d'),.2);
        break;
      case 'foraging':
        body=main(face('jade')+group('pet-emotion-sneak-eyes',path('M14.5 21H21.5M26.5 21H33.5','none',ink,1.7)+pill(18,21,2.7,4.5)+pill(30,21,2.7,4.5))+cheeks()+path('M18 30Q21 33 24 29.8','none',ink,1.7))+group('pet-emotion-forage-leaf',leaf(29,33,1.2))+group('pet-emotion-forage-crumb',dot(43,34,1.2,'#a5c99e')+dot(44.5,29,.8,'#a5c99e'),.2);
        break;
      case 'satisfied':
        body=main(face('gold')+eyes('closed')+cheeks()+path('M19 29Q24 35 29 29','none',ink,1.8)+path('M12 33Q14 36 18 36.8M36 33Q34 36 30 36.8','none','#d9bc8b',1.1))+group('pet-emotion-sigh',path('M40 23Q45 23 45 19M40 27Q44 28 46 25','none','#bdd1ca',1.5))+accent(sparkle(9,8,3),false,.3);
        break;
      case 'shy':
        body=main(face('rose')+path('M16.2 21L20.2 23L16.2 24.4M31.8 21L27.8 23L31.8 24.4','none',ink,1.8)+group('pet-emotion-blush',cheeks()+path('M12 26.3L13.6 29M15 26L16.6 28.7M31.5 26L33.1 28.7M34.5 26.3L36.1 29','none','#de97a8',1.2))+path('M22.4 30Q24 31.5 25.6 30','none',ink,1.5)+group('pet-emotion-hide-paws',path('M12 36C10 32 13 29 16 31L20.5 34.5L20 38.5Q15 40 12 36ZM36 36C38 32 35 29 32 31L27.5 34.5L28 38.5Q33 40 36 36Z',fill('cream'),'#decac6',1)))+accent(heart(39,6,.4),false,.25);
        break;
      case 'focused':
        body=main(face('jade')+eyes('closed')+path('M21.5 30Q24 31.2 26.5 30','none',ink,1.5)+leaf(22,8,.65)+path('M23 11Q15 11 16 5Q22 4 23 11Z',fill('jade'),'#a3bea3',.8))+group('pet-emotion-focus-ring',path('M10 42Q24 46 38 42M16 40Q24 42.5 32 40','none','#c4c6a4',1.2))+accent(sparkle(40,17,2.8,'#a2c8b2'),false,.1);
        break;
      case 'surprised':
        body=main(face('blue')+pill(16,20,4.5,7)+pill(27.5,20,4.5,7)+dot(17.5,21.5,.8,'#fffefa')+dot(29,21.5,.8,'#fffefa')+path('M21.5 31C21.5 27.7 26.5 27.7 26.5 31C26.5 34.4 21.5 34.4 21.5 31Z','#7c8581',''))+group('pet-emotion-burst',path('M9 10L6 7M5 18L2.5 17M36 8L38 4M42 7V13','none','#c6ad79',1.9)+dot(42,17,1.15,'#c6ad79'));
        break;
      case 'walking': {
        const paw=(x,y,r)=>'<g transform="translate('+x+' '+y+') rotate('+r+')">'+path('M-5 2C-8 8-3 10 0 8.8C3 10 8 8 5 2L2-1Q0-3-2-1Z',fill('jade'),'#aac5b2',.85)+'<ellipse cx="-6" cy="-3" rx="2.4" ry="3.1" fill="#b6d4bd"/><ellipse cx="0" cy="-7" rx="2.5" ry="3.1" fill="#b6d4bd"/><ellipse cx="6" cy="-3" rx="2.4" ry="3.1" fill="#b6d4bd"/>'+path('M-2 3Q0 1 2 3','none','#fffdf6',1.4)+'</g>';
        body=main(group('pet-emotion-step',paw(16,31,-15),0)+group('pet-emotion-step',paw(32,16,12),.6));
        break;
      }
      case 'idle':
        body=main(path('M24 7C27 17 30 20 40 24C30 28 27 31 24 41C21 31 18 28 8 24C18 20 21 17 24 7Z',fill('jade'),'#b5cbbb',1)+pill(19.5,22,2,3.7)+pill(26.5,22,2,3.7)+path('M22 28Q24 30 26 28','none',ink,1.3))+accent(sparkle(40,8,2.3,'#c8dcca'),false,.3)+accent(dot(7,36,1.2,'#c4b78d'),true,.6);
        break;
      default:
        body=main(face()+eyes('closed')+cheeks()+smile())+group('pet-emotion-calm-leaf',leaf(35,10,.8))+accent(sparkle(7,31,2.3,'#c7caaa'),false,.5);
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48" class="pet-emotion-art pet-emotion-art--'+key+' pet-emotion-svg pet-emotion-svg--'+key+'" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+defs+body+'</svg>';
  }
  function pixelDataUrl(value) {
    const key=pixelKey(value);
    if(!pixelCache.has(key))pixelCache.set(key,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(emotionSvg(key,'pet-emotion-static-'+key)));
    return pixelCache.get(key);
  }
  function paintSymbol(node,value) {
    if(!node)return node;
    const key=pixelKey(value);
    // SVG groups retain their animation clock until the actual mood changes.
    if(node.dataset?.petPixelMood===key&&node.dataset?.petEmotionArt===artVersion)return node;
    node.classList?.add?.('pet-pixel-symbol');
    node.style?.setProperty?.('--pet-pixel-icon','none');
    node.textContent='';
    node.innerHTML=emotionSvg(key,artNamespace+'-'+(++artSequence));
    if(node.dataset){node.dataset.mood=key;node.dataset.petPixelMood=key;node.dataset.petEmotionArt=artVersion;}
    return node;
  }
  function symbolMarkup(value) {
    const key=pixelKey(value);
    return '<span class="pet-pixel-symbol" data-mood="'+key+'" data-pet-pixel-mood="'+key+'" data-pet-emotion-art="'+artVersion+'" style="--pet-pixel-icon:none" aria-hidden="true">'+emotionSvg(key,artNamespace+'-'+(++artSequence))+'</span>';
  }
  function descriptor(key, pet) {
    const value = catalog[key] || catalog.content;
    if (key === 'hungry' && number(pet?.satiety, 70) <= 10) return { ...value, label: '肚子咕咕叫' };
    return value;
  }
  function actionKey(kind, touches) {
    const key = aliases[kind] || (catalog[kind] ? kind : 'happy');
    return key === 'happy' && ['heart', 'pet'].includes(kind) && touches >= 3 ? 'shy' : key;
  }
  function reaction(kind, pet, options = {}) {
    const now = number(options.now, Date.now());
    const key = sleeping(pet) ? 'sleeping' : actionKey(kind, number(options.touchCount));
    const duration = key === 'playing' ? 6000 : key === 'surprised' ? 5000 : 3500;
    return { ...descriptor(key, pet), at: now, until: now + duration };
  }
  function resolve(pet, options = {}) {
    if (!pet) return catalog.idle;
    const now = number(options.now, Date.now());
    if (sleeping(pet)) return catalog.sleeping;

    const feedback = options.feedback;
    const feedbackKey = typeof feedback === 'object' ? feedback?.key : feedback;
    if (feedbackKey) {
      const started = at(options.feedbackAt ?? feedback?.at);
      const defaultDuration = actionKey(feedbackKey, number(options.touchCount)) === 'playing' ? 6000 : 3500;
      const until = at(options.feedbackUntil ?? feedback?.until ?? (started ? started + defaultDuration : 0));
      if (started <= now && until > now) return descriptor(actionKey(feedbackKey, number(options.touchCount)), pet);
    }

    // Use authoritative event timestamps. Opening a page must not revive an old
    // "eating" or "happy" snapshot and hunger must follow the latest satiety.
    const interactionAt = at(pet.lastInteractionAt), fedAt = at(pet.lastFedAt);
    const recentInteraction = interactionAt > 0 && now >= interactionAt && now - interactionAt < 5500;
    const recentFeed = fedAt > 0 && now >= fedAt && now - fedAt < 5500;
    if (recentFeed || recentInteraction && ['feed', 'eating'].includes(pet.lastInteractionKind)) return catalog.eating;
    if (recentInteraction && ['pet', 'play', 'wake'].includes(pet.lastInteractionKind)) return descriptor(actionKey(pet.lastInteractionKind, number(options.touchCount)), pet);
    if (number(pet.satiety, 70) < 25) return descriptor('hungry', pet);
    if (options.focused) return catalog.focused;
    if (options.walking) return catalog.walking;

    // Quiet, deterministic idle beats; no frame-by-frame randomness or hidden
    // persistent penalties. The supplied pet is still available for interaction.
    const idle = Math.max(0, number(options.idleTime));
    const cycle = idle % 120000;
    if (idle >= 14000 && cycle >= 14000 && cycle < 18500) return catalog.curious;
    if (idle >= 85000 && cycle >= 85000 && cycle < 90000) return catalog.drowsy;
    if (number(pet.satiety, 70) >= 85) return catalog.satisfied;
    return catalog.content;
  }
  global.SpiritPetEmotions = Object.freeze({ resolve, reaction, states: catalog, pixelDataUrl, paintSymbol, symbolMarkup });
})(typeof window !== 'undefined' ? window : globalThis);
