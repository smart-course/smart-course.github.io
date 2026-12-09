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
  const freeze = value => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.values(value).forEach(freeze); Object.freeze(value);
    }
    return value;
  };
  const sceneryMap = Object.assign(Object.create(null), Object.fromEntries(scenery.map(item => [item.id, item])));
  const residenceMap = Object.assign(Object.create(null), Object.fromEntries(residences.map(item => [item.id, item])));
  global.SpiritHomestead = freeze({
    version: 1, scenery, treeSpecies, petHouses, petHouseLayout, residences, sceneryMap, residenceMap,
    residenceFootprint: { width: 4.4, depth: 4.4 },
    getScenery: id => typeof id === 'string' && Object.hasOwn(sceneryMap, id) ? sceneryMap[id] : null,
    getResidence: id => typeof id === 'string' && Object.hasOwn(residenceMap, id) ? residenceMap[id] : null
  });
})(typeof window !== 'undefined' ? window : globalThis);
