/* Shared cosmetic shop catalogue. Prices are resolved again on the server. */
(function (global) {
  'use strict';
  const scenery = [
    {
      id: 'lotusPond', name: '听荷莲池', cost: 1600, source: '灵石置办',
      description: '椭圆玉石池中，三朵浅荷浮在碧水上，细细涟漪映着一方闲景。',
      requirement: '花费 1,600 灵石置办后，可摆入庭院。',
      features: ['玉石池沿', '浅荷三朵', '碧水涟漪'],
      footprint: { width: 2.8, depth: 3.4 },
      preferredSpot: { x: 2, z: 8.5, rotation: 90 },
      palette: { primary: '#709c87', accent: '#d7bca5', soft: '#e7eddb' }
    },
    {
      id: 'moonArch', name: '照月景门', cost: 1800, source: '灵石置办',
      description: '温润白玉环起一轮圆月，细金嵌线与雕纹门座相映，留一道赏景的门。',
      requirement: '花费 1,800 灵石置办后，可摆入庭院。',
      features: ['玉环景门', '细金嵌线', '雕纹门座'],
      footprint: { width: 3.2, depth: 1.1 },
      preferredSpot: { x: -8.25, z: 0, rotation: 90 },
      palette: { primary: '#9da98b', accent: '#c5ac75', soft: '#f2eddb' }
    },
    {
      id: 'jadePavilion', name: '栖云亭', cost: 2400, source: '灵石置办',
      description: '双重青玉弧檐挑起暖金脊线，柱间围栏、石阶与茶案，等一位闲来听风的主人。',
      requirement: '花费 2,400 灵石置办后，可摆入庭院。',
      features: ['双重飞檐', '暖金脊线', '亭中茶案'],
      footprint: { width: 3, depth: 3.4 },
      preferredSpot: { x: -2, z: 8.5, rotation: 90 },
      palette: { primary: '#6c9480', accent: '#c5b985', soft: '#efe8d5' }
    },
    {
      id: 'blossomTree', name: '绯桃花树', cost: 900, source: '灵石置办',
      description: '粉桃与杏白花团压满枝头，树影轻柔，把一树春色留在自己的洞天。',
      requirement: '花费 900 灵石置办后，可摆入庭院。',
      features: ['粉桃花团', '错落枝干', '一树春色'],
      footprint: { width: 2.6, depth: 2.6 },
      preferredSpot: { x: 8.5, z: -3, rotation: 0 },
      palette: { primary: '#b77d72', accent: '#edc5b5', soft: '#f5e9df' }
    }
  ];
  // Every purchased tree has a permanent, whitelisted id. Existing v6 owned,
  // equipped and placement arrays can therefore keep each copy independently.
  const treeSpecies = [
    {
      id: 'verdantPine', name: '苍翠松', cost: 480, source: '灵石置办', repeatable: true, maxCopies: 6,
      description: '层层青针托起挺拔树冠，粗细错落的枝干，把四季常青的松意留在庭院。',
      requirement: '每棵 480 灵石，同一树种最多收藏 6 棵；每棵占 1 个小景位。',
      features: ['层叠松冠', '四季常青', '逐棵布置'],
      footprint: { width: 1.5, depth: 1.5 },
      palette: { primary: '#3d7752', accent: '#79a861', soft: '#c8dfab' }
    },
    {
      id: 'banyanTree', name: '青冠榕', cost: 640, source: '灵石置办', repeatable: true, maxCopies: 6,
      description: '圆润浓绿的树冠撑起一片清荫，分枝与短短气根相依，给洞天添一团蓬勃绿意。',
      requirement: '每棵 640 灵石，同一树种最多收藏 6 棵；每棵占 1 个小景位。',
      features: ['圆润榕冠', '分枝气根', '逐棵布置'],
      footprint: { width: 1.65, depth: 1.65 },
      palette: { primary: '#43864f', accent: '#84b869', soft: '#d2e4ad' }
    },
    {
      id: 'weepingWillow', name: '垂丝柳', cost: 560, source: '灵石置办', repeatable: true, maxCopies: 6,
      description: '细长柳丝从青碧枝头垂下，疏密有致的嫩叶，沿着田园小径留一抹轻柔树影。',
      requirement: '每棵 560 灵石，同一树种最多收藏 6 棵；每棵占 1 个小景位。',
      features: ['轻垂柳丝', '青碧嫩叶', '逐棵布置'],
      footprint: { width: 1.5, depth: 1.5 },
      palette: { primary: '#639c59', accent: '#9acb73', soft: '#dceab4' }
    }
  ];
  // These legal starting points fit beside the original fifteen decorations.
  // Saved positions always take priority; no previous object is moved to fit a tree.
  const treeSpots = {
    verdantPine: [[-10,-.25,0],[-10,-2,0],[-9.75,2.75,0],[-9.5,-4.5,45],[-9.25,4.75,0],[-7.75,-5.5,0]],
    banyanTree: [[9.25,.25,0],[10.25,-1.75,0],[9,-5,0],[8,6.5,0],[6.5,-8,0],[6,8,0]],
    weepingWillow: [[4.25,7.75,0],[4.25,9.5,0],[-2.75,9.75,0],[-5.5,7.75,0],[1,-10.5,0],[-7.5,7.5,45]]
  };
  for (const species of treeSpecies) for (let copyIndex = 1; copyIndex <= species.maxCopies; copyIndex++) {
    const [x, z, rotation] = treeSpots[species.id][copyIndex - 1];
    scenery.push({ ...species, id: species.id + (copyIndex === 1 ? '' : copyIndex),
      speciesId: species.id, speciesName: species.name, copyIndex, preferredSpot: { x, z, rotation } });
  }
  // Pet houses use the existing, authoritative cosmetic ledger. Original tree
  // defaults stay unchanged; the compact plan is used only alongside a house.
  const petHouses = [
    {
      id: 'bambooPetHouse', name: '青竹眠庐', category: 'petHouse', cost: 1200, source: '灵宠小屋 · 灵石置办',
      description: '青瓦覆着竹木小庐，半开的门廊里铺好柔软卧垫，檐下一盏暖灯照着归来的小身影。',
      requirement: '花费 1,200 灵石置办；每款可收藏 1 座，占 1 个小景位。',
      features: ['竹木青瓦', '软垫小窝', '檐下暖灯'],
      footprint: { width: 2.4, depth: 2.1 },
      preferredSpot: { x: -10.25, z: -0.75, rotation: 90 },
      palette: { primary: '#719b79', accent: '#c4b37d', soft: '#e7eddb' }
    },
    {
      id: 'lotusPetHouse', name: '荷月小筑', category: 'petHouse', cost: 1800, source: '灵宠小屋 · 灵石置办',
      description: '舒展的荷叶撑起一方小筑，浅水映月，圆润的莲瓣床垫藏在开敞的小廊里。',
      requirement: '花费 1,800 灵石置办；每款可收藏 1 座，占 1 个小景位。',
      features: ['荷叶小檐', '莲瓣卧垫', '临水短阶'],
      footprint: { width: 2.4, depth: 2.1 },
      preferredSpot: { x: -8.25, z: -5.25, rotation: 0 },
      palette: { primary: '#75a89a', accent: '#d9baa3', soft: '#e6eee4' }
    },
    {
      id: 'maplePetHouse', name: '丹霞暖巢', category: 'petHouse', cost: 2200, source: '灵宠小屋 · 灵石置办',
      description: '赤瓦与浅金檐边围起温暖的小巢，厚实卧垫、枫叶小景与暖灯相伴，像把晚霞留在屋里。',
      requirement: '花费 2,200 灵石置办；每款可收藏 1 座，占 1 个小景位。',
      features: ['丹霞赤瓦', '厚软卧垫', '枫叶暖灯'],
      footprint: { width: 2.4, depth: 2.1 },
      preferredSpot: { x: 5.5, z: 8.25, rotation: 90 },
      palette: { primary: '#af7258', accent: '#d8ad70', soft: '#f1e5d4' }
    },
    {
      id: 'starPetHouse', name: '星栖云舍', category: 'petHouse', cost: 2800, source: '灵宠小屋 · 灵石置办',
      description: '青蓝小檐托着一弯月饰，云纹卧垫与星灯相映，为灵宠留一处安静柔软的星夜小舍。',
      requirement: '花费 2,800 灵石置办；每款可收藏 1 座，占 1 个小景位。',
      features: ['青蓝金檐', '云纹卧垫', '月饰星灯'],
      footprint: { width: 2.4, depth: 2.1 },
      preferredSpot: { x: 8.25, z: 0.75, rotation: 0 },
      palette: { primary: '#6e8d9d', accent: '#d3be83', soft: '#e6ebea' }
    }
  ];
  scenery.splice(4, 0, ...petHouses);
  // First placement only: this verified layout fits all 37 items on the same
  // island. The engine always tries remembered positions before this plan.
  const petHouseLayout = Object.assign(Object.create(null), {
    verdantPine: { x: -10.0, z: 3.0, rotation: 45 },
    verdantPine2: { x: -8.25, z: 6.25, rotation: 45 },
    verdantPine3: { x: -7.5, z: -7.5, rotation: 45 },
    verdantPine4: { x: -7.25, z: 7.75, rotation: 45 },
    verdantPine5: { x: -5.75, z: 8.75, rotation: 45 },
    verdantPine6: { x: -3.75, z: 9.75, rotation: 0 },
    banyanTree: { x: -10.0, z: -3.0, rotation: 0 },
    banyanTree2: { x: -9.25, z: 4.75, rotation: 45 },
    banyanTree3: { x: 0.5, z: -10.5, rotation: 0 },
    banyanTree4: { x: 6.25, z: -8.25, rotation: 45 },
    banyanTree5: { x: 9.0, z: -5.0, rotation: 0 },
    banyanTree6: { x: 10.5, z: -0.75, rotation: 0 },
    weepingWillow: { x: 3.5, z: 7.75, rotation: 0 },
    weepingWillow2: { x: 3.5, z: 9.75, rotation: 45 },
    weepingWillow3: { x: 8.0, z: -7.0, rotation: 45 },
    weepingWillow4: { x: 8.0, z: 6.5, rotation: 0 },
    weepingWillow5: { x: 10.25, z: -2.5, rotation: 0 },
    weepingWillow6: { x: 10.5, z: 1.0, rotation: 0 },
    bambooPetHouse: { x: -10.25, z: -0.75, rotation: 90 },
    lotusPetHouse: { x: -8.25, z: -5.25, rotation: 0 },
    maplePetHouse: { x: 5.5, z: 8.25, rotation: 90 },
    starPetHouse: { x: 8.25, z: 0.75, rotation: 0 },
  });
  const residences = [
    {
      id: 'bambooResidence', name: '听雨竹舍', cost: 3800, title: '竹影山居',
      description: '低矮竹木坡顶、临风廊台与暖灯小窗，安放一处轻巧清幽的山中住所。',
      features: ['竹木坡顶', '开放廊台', '暖灯小窗'],
      palette: { primary: '#608269', accent: '#b4a173', soft: '#e8eddc' }
    },
    {
      id: 'mapleCourtyard', name: '枫庭雅院', cost: 6200, title: '枫庭合院',
      description: '朱木正屋与两侧厢房围出小院，暖瓦、枫影与回廊相连，藏一庭从容烟火。',
      features: ['三面合院', '朱木暖瓦', '枫影回廊'],
      palette: { primary: '#97634b', accent: '#cd9c62', soft: '#f1e5d3' }
    },
    {
      id: 'moonResidence', name: '望月水榭', cost: 8800, title: '临水望月',
      description: '水榭架在浅浅碧池之上，圆月窗与曲栏相对；倚廊看水，开窗见月。',
      features: ['临水高台', '圆月花窗', '曲栏长廊'],
      palette: { primary: '#648d8d', accent: '#beaf85', soft: '#e7eeea' }
    },
    {
      id: 'starResidence', name: '星河云邸', cost: 12800, title: '高阁观星',
      description: '高低相依的双层楼阁，青蓝屋檐缀着细金；顶层观星台把星河收进一方宅院。',
      features: ['错落双阁', '青蓝金檐', '楼顶星台'],
      palette: { primary: '#526f84', accent: '#bd9d5e', soft: '#e7ebe5' }
    }
  ];
  scenery.push(...((global.SpiritWinterDecor && global.SpiritWinterDecor.scenery) || []));   // 阶段 380：冬日限定的小景（winter-decor.js）
  // 浮岛（阶段 379，2026-12-09 老师：“旁边的漂浮小岛也设置成可以买卖（价格高一些，比宅邸还要贵），然后在上面能布置场景。”）
  // 主岛旁原来只作装饰的三座小岛，改成可以置办的地块：一座比一座大、一座比一座贵，都比最贵的宅邸（星河云邸 12,800）贵；
  // 价格接着宅邸那一档往上走，每座约是上一档的 1.45 倍。退还给系统按原价一半（refundRate），岛上还摆着小景时要先收起。
  // site＝岛心在主岛坐标里的位置（岛上的小景坐标都以岛心为原点存）；radius＝可摆范围（小景四角都要在这个圆里），terrainRadius＝岛面草地；
  // capacity＝岛上最多同时摆几件（和主岛按境界的名额分开算）。目录 → 模型（scene.js）、缩略图（homestead-art.js）、规则（game.js）都按 id 查。
  const islands = [
    {
      id: 'verdantIsle', name: '翠微小屿', cost: 18800, title: '浮岛 · 壹',
      description: '离主岛最近的一方青翠小岛，岛面平缓，山石托着软草，摆上几棵树、一盏灯，就是自成一角的小景。',
      features: ['青翠草坡', '山石护岸', '可摆 6 件小景'],
      palette: { primary: '#5f8a63', accent: '#b9a970', soft: '#e6eddb' },
      site: { x: -22.5, y: .3, z: -8.5 }, radius: 4.6, terrainRadius: 5.2, capacity: 6
    },
    {
      id: 'rosyIsle', name: '栖霞浮屿', cost: 26800, title: '浮岛 · 贰',
      description: '云霞常绕的浮屿，比翠微小屿开阔，岸边石阶错落、花草成丛，放得下亭台和一片树影。',
      features: ['霞色岸石', '错落石阶', '可摆 8 件小景'],
      palette: { primary: '#a8765f', accent: '#d8b27a', soft: '#f3e7da' },
      site: { x: 15.5, y: -.4, z: -21.5 }, radius: 5.4, terrainRadius: 6, capacity: 8
    },
    {
      id: 'moonIsle', name: '揽月仙洲', cost: 38800, title: '浮岛 · 叁',
      description: '三座浮岛里最开阔的一座，岛面舒展，岸边一圈白石，水池、亭阁和一片小树林都能安放，夜里正好看月。',
      features: ['开阔岛面', '白石岸线', '可摆 10 件小景'],
      palette: { primary: '#5f7f93', accent: '#cdb57a', soft: '#e6ecee' },
      site: { x: -21.5, y: -1.8, z: 13.5 }, radius: 6.2, terrainRadius: 6.8, capacity: 10
    }
  ];
  const freeze = value => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.values(value).forEach(freeze); Object.freeze(value);
    }
    return value;
  };
  const sceneryMap = Object.assign(Object.create(null), Object.fromEntries(scenery.map(item => [item.id, item])));
  const residenceMap = Object.assign(Object.create(null), Object.fromEntries(residences.map(item => [item.id, item])));
  const islandMap = Object.assign(Object.create(null), Object.fromEntries(islands.map(item => [item.id, item])));

  // 阶段 440（2026-12-27）：2027 新学期自动生效经济体系（北京时间 2027-02-01 00:00:00，即 2027S 起）
  // 宅邸：听雨竹舍 5,000 / 枫庭雅院 9,500 / 望月水榭 15,500 / 星河云邸 24,000（4 套全齐 54,000，第 12 周前 1/3 活跃学生可全齐）
  // 浮岛：翠微小屿 35,000 / 栖霞浮屿 50,000 / 揽月仙洲 72,000（均高于最贵宅邸）
  // 小景 / 树木 / 灵宠小屋 / 冬日小景：统一微调 +25%（取整到 10），保持亲民
  const ECONOMY_2027_AT = 1801411200000;   // 北京时间 2027-02-01 00:00:00
  const RESIDENCE_COSTS_2027 = { bambooResidence: 5000, mapleCourtyard: 9500, moonResidence: 15500, starResidence: 24000 };
  const ISLAND_COSTS_2027 = { verdantIsle: 35000, rosyIsle: 50000, moonIsle: 72000 };
  const round10 = n => Math.round(n / 10) * 10;
  const fmtPrice = n => Number(n).toLocaleString('zh-CN');
  const scaleReq = (item, cost) => typeof item.requirement === 'string' && item.cost > 0
    ? item.requirement.replace(fmtPrice(item.cost), fmtPrice(cost)).replace(String(item.cost), fmtPrice(cost))
    : item.requirement;
  const scenery2027 = scenery.map(item => {
    const cost = item.cost > 0 ? round10(item.cost * 1.25) : 0;
    return { ...item, cost, requirement: scaleReq(item, cost) };
  });
  const residences2027 = residences.map(item => ({ ...item, cost: RESIDENCE_COSTS_2027[item.id] ?? item.cost }));
  const islands2027 = islands.map(item => ({ ...item, cost: ISLAND_COSTS_2027[item.id] ?? item.cost }));
  const sceneryMap2027 = Object.assign(Object.create(null), Object.fromEntries(scenery2027.map(item => [item.id, item])));
  const residenceMap2027 = Object.assign(Object.create(null), Object.fromEntries(residences2027.map(item => [item.id, item])));
  const islandMap2027 = Object.assign(Object.create(null), Object.fromEntries(islands2027.map(item => [item.id, item])));
  const legacyPack = freeze({ scenery, residences, islands, sceneryMap, residenceMap, islandMap });
  const pack2027 = freeze({ scenery: scenery2027, residences: residences2027, islands: islands2027, sceneryMap: sceneryMap2027, residenceMap: residenceMap2027, islandMap: islandMap2027 });
  const forTime = ms => (Number.isFinite(ms) && ms >= ECONOMY_2027_AT ? pack2027 : legacyPack);

  global.SpiritHomestead = freeze({
    version: 1, ECONOMY_2027_AT, forTime,
    scenery, treeSpecies, petHouses, petHouseLayout, residences, sceneryMap, residenceMap, islands, islandMap,
    residenceFootprint: { width: 4.4, depth: 4.4 },
    islandRefundRate: .5,
    getScenery: id => typeof id === 'string' && Object.hasOwn(sceneryMap, id) ? sceneryMap[id] : null,
    getResidence: id => typeof id === 'string' && Object.hasOwn(residenceMap, id) ? residenceMap[id] : null,
    getIsland: id => typeof id === 'string' && Object.hasOwn(islandMap, id) ? islandMap[id] : null
  });
})(typeof window !== 'undefined' ? window : globalThis);
