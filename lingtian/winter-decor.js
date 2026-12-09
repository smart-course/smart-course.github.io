/* 云间灵田 · 冬日限定的洞天小景目录（阶段 380，2026-12-09）。网页和云函数共用，要在 homestead-catalog.js 之前载入（那里有一行把它们接进小景目录）。
 * 老师 12-09 的要求：洞天增加一些每年 12 月限定的冬日小景（例如挂彩灯的树），每年只在 12 月出售和显示，其余月份不出售也不显示；这一类叫“冬日限定”。
 * 五件小景：彩灯雪松、礼物堆、雪人、彩灯拱门、姜饼小屋——只用冬天和节日里世俗的东西（彩灯、彩球、星、礼盒、雪人、姜饼），没有宗教的元素。
 * 置办、占地、摆放、拜访时别人看得到，都和普通小景一样；只多一条 limited: 'winter'——每年 12 月才卖、才摆得出来（见 game.js 的“冬日限定”几处）；
 * 不在 12 月时已经摆着的自动收进收藏（东西保留），来年 12 月自动摆回原处。价钱比同类的普通小景略高（见各条的说明）。
 * 三维模型和缩略图在 winter-decor-models.js（只给网页用）。 */
(function (global) {
  'use strict';
  const base = { source: '冬日限定 · 灵石置办', limited: 'winter' };
  const scenery = [
    { ...base, id: 'winterSpruce', name: '彩灯雪松', cost: 1200,   // 同类：绯桃花树 900
      description: '一株挺拔的雪松挂满彩灯和彩球，枝头积着薄雪，顶上一颗金星；入夜以后彩灯一明一暗，像在轻轻呼吸。',
      requirement: '冬日限定：每年 12 月花费 1,200 灵石置办，占 1 个小景位；不在 12 月时收进收藏，来年 12 月自动摆回。',
      features: ['彩灯彩球', '顶上金星', '夜里一明一暗'], footprint: { width: 1.8, depth: 1.8 }, preferredSpot: { x: -6.5, z: -9.25, rotation: 0 },
      palette: { primary: '#3f7a56', accent: '#d9a441', soft: '#eef1e6' } },
    { ...base, id: 'winterGifts', name: '礼物堆', cost: 880,   // 同类：暖玉石灯 680
      description: '大大小小的礼盒摞在一起，系着金色、雪白的丝带，盒角压着一层新雪。',
      requirement: '冬日限定：每年 12 月花费 880 灵石置办，占 1 个小景位；不在 12 月时收进收藏，来年 12 月自动摆回。',
      features: ['大小礼盒', '金白丝带', '盒角新雪'], footprint: { width: 1.5, depth: 1.3 }, preferredSpot: { x: 9.5, z: 4.25, rotation: 0 },
      palette: { primary: '#b4492f', accent: '#e8c46a', soft: '#f6ece2' } },
    { ...base, id: 'winterSnowman', name: '雪人', cost: 960,   // 同类：暖玉石灯 680
      description: '圆滚滚的雪人戴着红绒帽、围着长围巾，手里举着一根小松枝，冲着灵田笑。',
      requirement: '冬日限定：每年 12 月花费 960 灵石置办，占 1 个小景位；不在 12 月时收进收藏，来年 12 月自动摆回。',
      features: ['红绒帽', '长围巾', '小松枝'], footprint: { width: 1.3, depth: 1.3 }, preferredSpot: { x: -9.75, z: -5.75, rotation: 45 },
      palette: { primary: '#7b98ad', accent: '#c4513a', soft: '#eef3f6' } },
    { ...base, id: 'winterArch', name: '彩灯拱门', cost: 2200,   // 同类：照月景门 1,800
      description: '两根缠着青枝的立柱撑起一道拱，拱上一串串彩灯，入夜后一明一暗，从门下走过像走进灯河。',
      requirement: '冬日限定：每年 12 月花费 2,200 灵石置办，占 1 个小景位；不在 12 月时收进收藏，来年 12 月自动摆回。',
      features: ['青枝立柱', '一串串彩灯', '夜里一明一暗'], footprint: { width: 3.0, depth: 1.0 }, preferredSpot: { x: 0, z: -10.25, rotation: 0 },
      palette: { primary: '#4f7d62', accent: '#e2b85a', soft: '#eef0e2' } },
    { ...base, id: 'winterCottage', name: '姜饼小屋', cost: 1500,   // 同类：青竹眠庐 1,200
      description: '姜饼色的小屋，屋顶抹着厚厚的糖霜，窗边嵌着彩色糖粒；夜里窗里透出暖黄的灯。',
      requirement: '冬日限定：每年 12 月花费 1,500 灵石置办，占 1 个小景位；不在 12 月时收进收藏，来年 12 月自动摆回。',
      features: ['糖霜屋顶', '彩色糖粒', '夜里窗灯'], footprint: { width: 2.2, depth: 2.0 }, preferredSpot: { x: 6.75, z: 9.0, rotation: 0 },
      palette: { primary: '#b07443', accent: '#f1e2c6', soft: '#f6ede0' } }
  ];
  const ids = scenery.map(item => item.id);
  global.SpiritWinterDecor = Object.freeze({ scenery, ids: Object.freeze(ids.slice()), isWinter: id => typeof id === 'string' && ids.includes(id) });
})(typeof window !== 'undefined' ? window : globalThis);
