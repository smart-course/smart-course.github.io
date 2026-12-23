/* 投屏弹幕：在课堂完整版页面上滚动显示当前课堂的学生弹幕（“姓名：内容”，匿名时只显示内容），并循环播放。
 * 需要教师已在同一浏览器登录教师工作台（读取弹幕需教师账号）。
 * 弹幕模式：关闭 / 直接上屏（未隐藏的都显示）/ 审核后上屏（只显示已通过的）。左下角控件里可以直接切换（与工作台“弹幕”下拉框相同，ck_set_danmaku）。
 * 播放规则：新来的弹幕立即上屏；空档时按顺序循环播放本课堂可显示的弹幕（最近 60 条），被隐藏的立即撤下。
 * 清屏：撤下屏幕上流动的弹幕，并让它们不再循环（本机按课堂记住，刷新页面也不会回来）；之后的新弹幕照常上屏和循环。
 *       正文里弹幕墙上的弹幕不受清屏影响，整堂课一直保留。
 *       清屏只影响投屏显示，工作台里的弹幕记录不受影响。
 * 左下角小控件：循环开关、暂停、清屏、收起。页面需先加载 live-core.js，并设置 window.CLASS_LIVE_CONFIG。
 * 鼠标移到一条弹幕上：这条弹幕停住，旁边出现垃圾桶；点一次变成“确认删除？”，3 秒内再点一次即从记录里彻底删除（与工作台的删除相同）。
 * 习经辩论质询的弹幕带“【正方】/【反方】”（学生端按本人的辩前投票自动加上），投屏上显示为彩色标签。
 * 匿名（课堂的 danmaku_anon，工作台或左下角控件切换）：投屏只显示内容、不显示姓名；弹幕记录里照常有发送人。
 * 宗门（2026-11-18）：弹幕框外一圈宗门色（本班同学的宗门读 ck_sect_members），宗主一圈炫彩流光（2026-11-22 起读后台定好的本周宗主 ck_sect_leader_list：
 *   每周一推选、连任最多两周；后台还没更新时照原来的规则在本页算）；
 *   散修、没拜入宗门的不加；匿名时也显示（只显示颜色，与境界辉边一样）；弹幕墙同样加框。试用特效里可以选宗门、宗主预览。
 * 修为境界（教师结算后存于 ck_realms，本页按学号读取）：显示姓名时姓名前加境界称号，姓名颜色与称号一致（素石灰→青玉绿→金丹金→紫霄紫→化神七彩流光，
 *   还没有境界的按炼气）；弹幕字色：每升一个境界多解锁两种（炼气白灰→筑基蓝绿→结丹金红→元婴粉紫→化神流光），发送人自选、投屏按境界核对；
 * 恭喜突破：每 20 秒读一次全班境界，课上有人境界提升（老师结算后），页面最上方正中显示一行“恭喜某某突破至某境界”，3 秒，新的直接替换。
 * 法宝弹幕（ck_send_gift 写入，gift 列；筑基丹、青竹蜂云剑、风雷翅、掌天瓶）只在新到时播放一次全屏动画（画面在 live-gifts.js，约 3.2 秒），不进入循环和弹幕墙。
 * 教师点赞：鼠标停在弹幕上出现“点赞”和垃圾桶；每堂课最多 ClassLive.LIKE.limit 个赞（ck_like_danmaku 核对），被赞弹幕带 👍，发送人结算时额外加修为。
 * 试用特效（左下角“试用特效”，或工作台“修为境界”里的链接带 ?demo=1 打开）：任选境界和字色发试用弹幕、一键演示五个境界（每个境界用本境界的两种字色各发一条）、
 *   播放四件法宝画面；只在本机播放，不写入弹幕记录、不计修为，也不经过后台。
 * 机制图“弹幕接龙”：学生弹幕以“【案例号箭头】”开头（如【01①→②】），除照常滚动外，还会放进投屏机制图对应节点下的
 *   [data-mech-wall]（新来的弹入并让节点闪一下）。
 * 只显示本页的课堂：当前课堂不是本案例／本章时（如打开还没上的案例讲解版），不上屏、弹幕墙留空，控件上说明当前课堂是哪一个——
 *   弹幕墙按“【问N】”编号放弹幕，否则别的案例同号问题的弹幕会串进来（与课堂控件、投屏统计的处理一致）。试用特效不受影响。
 * 正文里的弹幕墙（弹幕小问题卡片、辩论/圆桌分栏、机制图节点）：显示本堂课这一题的全部弹幕，按发布时间固定排列（旧的在上、新的接在下面），多了在墙内上下滑动翻看；
 *   墙上的弹幕整堂课一直保留（重新打开页面也在），“清屏”只撤下屏幕上流动的弹幕；弹幕设为“关闭”时墙上照样显示。
 *   审核模式下只显示已通过的；工作台隐藏、删除的和学生撤回的不显示。
 */
(function () {
  'use strict';
  const config = window.CLASS_LIVE_CONFIG;
  if (!config || config.provider === 'off' || !window.ClassLive) return;
  let backend;
  try { backend = window.ClassLive.create(config); } catch (error) { return; }
  const PLAIN = config.kind === 'session-html' || Boolean(config.plain);   // 研究生课程：无修为境界、宗门、法宝
  // 有弹幕的投屏页才显示机制图的“弹幕接龙”说明和节点弹幕区（本地或离线打开时不显示）
  document.documentElement.classList.add('has-danmaku');

  const POLL_MS = 3000;
  const ROOM_MS = 10000;
  const LOOP_MS = 2200;
  const POOL = 60;
  const LANES = 7;
  const store = {
    get: (key) => { try { return localStorage.getItem('danmaku:' + key); } catch (error) { return null; } },
    set: (key, value) => { try { localStorage.setItem('danmaku:' + key, value); } catch (error) { /* 忽略 */ } },
  };

  const style = document.createElement('style');
  style.textContent = `
  .dm-stage { position: fixed; inset: 52px 0 auto 0; height: calc(58vh + 12px); z-index: 300; overflow: hidden; pointer-events: none; }
  /* 弹幕配色（2026-11-22 晚 用户：“思考配色如何既能突出不同宗门的特色，又能突出个人境界”）：外圈看宗门，里面看境界——
     宗门：框外一圈宗门色、前面的宗门徽章（见下面“宗门”一段）；境界：称号牌、姓名、框里的内圈和辉光、元婴以上的特效字。
     底色是上浅下深的深色玻璃（原来是一层平的灰），金、紫、七彩在上面更显眼 */
  .dm-item { position: absolute; left: 100%; white-space: nowrap; padding: 4px 16px; border-radius: 22px; color: #fff;
    background: linear-gradient(180deg, rgba(46, 40, 35, .66), rgba(22, 19, 17, .66)); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .1);
    font: 800 clamp(22px, 2.4vw, 34px)/1.3 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; text-shadow: 0 1px 2px rgba(0,0,0,.6);
    will-change: transform; animation: dm-fly var(--dm-duration, 11s) linear forwards; }
  .dm-item.is-new { background: linear-gradient(180deg, rgba(182, 86, 54, .84), rgba(138, 56, 33, .84)); }
  /* 表情（2026-11-21，live-stickers.js）：大表情比一行字高，从弹幕条上下探出来，轻轻摇；夹在文字里的是一个字高的小图 */
  .dm-stk { display: inline-block; width: 3em; height: 3em; margin: -.86em -6px -.86em 2px; vertical-align: middle; filter: drop-shadow(0 3px 6px rgba(0,0,0,.4)); animation: dm-stk-bob 1.7s ease-in-out infinite; }
  .dm-stk-in { display: inline-block; width: 1.5em; height: 1.5em; margin: -.3em 2px; vertical-align: middle; filter: drop-shadow(0 1px 2px rgba(0,0,0,.4)); }
  .dm-item.is-sticker { z-index: 1; }
  .dm-bubble .dm-stk-in { width: 3em; height: 3em; margin: 0 2px; filter: none; }   /* 2026-11-27 放大（原来 2.3em） */
  @keyframes dm-stk-bob { 0%, 100% { transform: rotate(-4deg) translateY(0); } 50% { transform: rotate(4deg) translateY(-3px); } }
  .dm-stage.is-paused .dm-stk { animation-play-state: paused; }
  @media (prefers-reduced-motion: reduce) { .dm-stk { animation: none; } }
  .dm-item.is-dahong { background: rgba(26, 16, 12, .78); }
  .dm-item.is-dahong .dm-text { text-shadow: 0 0 8px rgba(255, 70, 50, .55), 0 1px 2px rgba(0, 0, 0, .8); }
  .dm-name { margin-right: 2px; }
  /* 姓名颜色与境界称号一致 */
  .dm-name.is-r0 { color: #d9d4ca; }
  .dm-name.is-r1 { color: #8fe6c6; }
  .dm-name.is-r2 { color: #ffd36b; text-shadow: 0 0 8px rgba(240,194,75,.55), 0 1px 2px rgba(0,0,0,.6); }
  .dm-name.is-r3 { background: linear-gradient(180deg, #ffffff 0%, #f0e8ff 45%, #c9abff 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
    text-shadow: none; filter: drop-shadow(0 1px 1px rgba(12, 0, 34, .65)) drop-shadow(0 0 6px rgba(150, 100, 255, .8)); }
  .dm-name.is-r4 { background: linear-gradient(90deg, #ffd36b, #ff8fc4, #b98cff, #7fd8ff, #ffd36b) 0 0 / 300% 100%; -webkit-background-clip: text; background-clip: text; color: transparent;
    text-shadow: none; filter: drop-shadow(0 0 5px rgba(255,214,110,.55)); animation: dm-flowtext 4s linear infinite; }
  .dm-title { display: inline-block; margin-right: 6px; padding: 0 10px; border: 1px solid transparent; border-radius: 5px; font: 700 .7em/1.55 'Kaiti SC', 'STKaiti', 'KaiTi', serif; vertical-align: .12em; text-shadow: none; }
  .dm-title.is-r0 { color: #4a443c; background: #d9d4ca; border-color: #b9b1a3; }
  .dm-title.is-r1 { color: #f2fffa; background: linear-gradient(180deg, #9fe3cc, #3fa88d 52%, #2a7d69); border-color: #1f6455; text-shadow: 0 1px 1px rgba(10,60,48,.6); box-shadow: inset 0 1px 0 rgba(255,255,255,.6); }
  .dm-title.is-r2 { color: #3e2400; background: linear-gradient(180deg, #fff3c4, #f2c64f 32%, #b8801a 68%, #e8b844); border-color: #7a5208; box-shadow: inset 0 1px 0 rgba(255,255,255,.85), 0 0 8px rgba(240,194,75,.5); }
  /* 元婴称号牌（2026-11-22 晚）：深紫晶（上亮下深，原来是偏荧光的亮紫）、银紫细边、淡金色星，每隔几秒扫过一道光 */
  .dm-title.is-r3 { position: relative; overflow: hidden; color: #f8f2ff; background: linear-gradient(180deg, #8a63ea 0%, #5b30b4 46%, #33167c 100%); border-color: #cfb9ff;
    text-shadow: 0 1px 1px rgba(24, 6, 60, .75); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .42), 0 0 10px rgba(140, 90, 255, .62); }
  .dm-title.is-r3::after { content: ''; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(100deg, transparent 38%, rgba(255, 255, 255, .55) 50%, transparent 62%) 0 0 / 260% 100% no-repeat; animation: dm-gem-sheen 3.6s ease-in-out infinite; }
  .dm-title.is-r4 { color: #ffe08a; background: linear-gradient(#140d24, #140d24) padding-box, linear-gradient(90deg, #ffd36b, #ff8fc4, #b98cff, #7fd8ff, #ffd36b) border-box;
    background-size: 100% 100%, 300% 100%; box-shadow: 0 0 14px rgba(255,214,110,.75); animation: dm-flowbg 3s linear infinite; }
  .dm-title.is-r3::before, .dm-title.is-r4::before { content: '✦'; margin-right: 3px; font-size: .8em; }
  .dm-title.is-r3::before { color: #ffe3a1; }
  @keyframes dm-gem-sheen { 0% { background-position: 130% 0; } 55%, 100% { background-position: -30% 0; } }
  @keyframes dm-gem-text { 0% { background-position: 130% 0, 0 0; } 55%, 100% { background-position: -30% 0, 0 0; } }
  @keyframes dm-flowbg { from { background-position: 0 0, 0% 50%; } to { background-position: 0 0, 300% 50%; } }
  @keyframes dm-flowtext { from { background-position: 0% 50%; } to { background-position: 300% 50%; } }
  @keyframes dm-ying { 0%, 100% { box-shadow: inset 0 0 0 1.5px rgba(206, 184, 255, .85), inset 0 0 12px rgba(150, 100, 255, .4), 0 0 12px rgba(130, 80, 240, .42); }
    50% { box-shadow: inset 0 0 0 1.5px rgba(238, 226, 255, 1), inset 0 0 22px rgba(170, 125, 255, .66), 0 0 26px rgba(150, 100, 255, .7); } }
  @keyframes dm-ying-in { 0%, 100% { box-shadow: inset 0 0 0 1.5px rgba(206, 184, 255, .85), inset 0 0 12px rgba(150, 100, 255, .4); }
    50% { box-shadow: inset 0 0 0 1.5px rgba(238, 226, 255, 1), inset 0 0 22px rgba(170, 125, 255, .66); } }
  /* 框里的内圈看境界（2026-11-22 晚）：结丹一道细金线；元婴深紫晶底、银紫内线和紫色内光一明一暗（有宗门时外晕让给宗门色）；
     化神流动的七彩边框（与飞行动画并列） */
  .dm-item.is-r2 { box-shadow: inset 0 0 0 1px rgba(255, 214, 110, .62), inset 0 1px 0 rgba(255, 240, 200, .3); }
  .dm-item.is-r3 { background: linear-gradient(180deg, rgba(60, 28, 114, .86), rgba(24, 9, 52, .86)); animation: dm-fly var(--dm-duration, 11s) linear forwards, dm-ying 2.8s ease-in-out infinite; }
  .dm-item.is-r3.has-sect { animation-name: dm-fly, dm-ying-in; }
  /* 化神（2026-11-22 晚）：元婴换了紫晶底以后，化神框里也加一层淡淡的七彩光（金、粉、紫、蓝），仍是最华丽的一档 */
  .dm-item.is-r4 { border: 2px solid transparent;
    background: linear-gradient(100deg, rgba(255, 211, 107, .2), rgba(255, 143, 196, .17) 32%, rgba(185, 140, 255, .2) 64%, rgba(127, 216, 255, .17)) padding-box,
      linear-gradient(180deg, rgba(32, 22, 46, .88), rgba(10, 7, 18, .88)) padding-box,
      linear-gradient(90deg, #ffd36b, #ff8fc4, #b98cff, #7fd8ff, #ffd36b, #ff8fc4) border-box;
    background-size: 100% 100%, 100% 100%, 300% 100%; box-shadow: inset 0 1px 0 rgba(255, 255, 255, .18), 0 0 26px rgba(255,200,120,.45);
    animation: dm-fly var(--dm-duration, 11s) linear forwards, dm-flowbg3 4s linear infinite; }
  .dm-item.is-r4.has-sect:not(:hover):not(.is-holding) { box-shadow: inset 0 1px 0 rgba(255, 255, 255, .18), 0 0 14px rgba(255, 200, 120, .3); }
  @keyframes dm-flowbg3 { from { background-position: 0 0, 0 0, 0% 50%; } to { background-position: 0 0, 0 0, 300% 50%; } }
  /* 元婴的樱粉、紫霄“宝光字”（2026-11-22 晚）：上亮下深的宝石渐变、细描边和同色辉光，每隔几秒扫过一道白光（比化神的流光字安静） */
  .dm-gemtext { background-image: linear-gradient(100deg, transparent 40%, rgba(255, 255, 255, .95) 50%, transparent 60%), var(--dm-gem);
    background-size: 260% 100%, 100% 100%; background-repeat: no-repeat; background-position: 130% 0, 0 0;
    -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: none;
    filter: drop-shadow(0 1px 1px rgba(12, 0, 34, .7)) drop-shadow(0 0 7px var(--dm-gem-glow, rgba(146, 96, 255, .7))); animation: dm-gem-text 3.6s ease-in-out infinite; }
  @media (prefers-reduced-motion: reduce) { .dm-gemtext, .dm-title.is-r3::after { animation: none; } }
  .dm-flowtext { background-size: 300% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: none; filter: drop-shadow(0 0 5px rgba(255,214,110,.55)); animation: dm-flowtext 4s linear infinite; }
  .dm-gifts { position: fixed; inset: 0; z-index: 302; overflow: hidden; pointer-events: none; }   /* 法宝画面的样式在 live-gifts.js */
  /* 恭喜突破：最上方正中一行，3 秒 */
  .dm-cheer { position: fixed; z-index: 304; left: 50%; top: 14px; max-width: calc(100vw - 40px); padding: 8px 26px; border: 1.5px solid #e8c25a; border-radius: 30px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    background: linear-gradient(90deg, rgba(60,30,8,.92), rgba(110,58,14,.94), rgba(60,30,8,.92)); color: #fff1c2; box-shadow: 0 0 22px rgba(255,200,90,.6), 0 8px 24px rgba(0,0,0,.35);
    font: 800 clamp(20px, 2.1vw, 30px)/1.4 'Kaiti SC', 'STKaiti', 'KaiTi', serif; letter-spacing: .04em; text-shadow: 0 0 10px rgba(255,200,90,.6); pointer-events: none; transform: translateX(-50%); }
  .dm-cheer[hidden] { display: none; }
  .dm-cheer b { color: #ffe08a; }
  .dm-cheer .dm-title { margin: 0 2px; font-size: .8em; vertical-align: .08em; }
  .dm-cheer.is-on { animation: dm-cheer 3s ease forwards; }
  @keyframes dm-cheer { 0% { opacity: 0; transform: translate(-50%, -20px) scale(.9); } 10% { opacity: 1; transform: translate(-50%, 0) scale(1.04); } 16% { transform: translate(-50%, 0) scale(1); } 85% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, 0); } }
  /* ---------- 教师点赞：红色「赞」按钮；被赞的弹幕盖一枚「师赞」朱印 ---------- */
  .dm-like { align-items: center; gap: 6px; padding: 2px 12px 2px 6px; border: 0; border-radius: 16px; color: #fff4e0; background: #b3261e;
    font: 700 16px/1.6 'Kaiti SC', 'STKaiti', 'KaiTi', serif; text-shadow: none; cursor: pointer; }
  .dm-like i { display: inline-grid; place-items: center; width: 20px; height: 20px; border: 1.5px solid #fff4e0; border-radius: 4px; font: 700 13px/1 'Kaiti SC', 'STKaiti', 'KaiTi', serif; font-style: normal; }
  .dm-like.is-on { color: #b3261e; background: #fff4e0; }
  .dm-like.is-on i { border-color: #b3261e; }
  .dm-like[disabled] { opacity: .7; cursor: default; }
  .dm-liked { --seal-base: translateY(-50%) rotate(-14deg); display: none; position: absolute; right: -1.35em; top: 50%; z-index: 1; place-items: center; align-content: center; width: 2.6em; height: 2.6em; border: 3px solid #c8281e; border-radius: 8px;
    color: #c8281e; background: rgba(255,244,224,.94); font: 700 .62em/1.08 'Kaiti SC', 'STKaiti', 'KaiTi', serif; text-align: center; text-shadow: none; transform: var(--seal-base);
    box-shadow: inset 0 0 0 3px rgba(255,244,224,.94), inset 0 0 0 4.5px #c8281e; }
  .is-liked > .dm-liked { display: grid; }
  .dm-liked.is-stamping { animation: dm-stamp .55s cubic-bezier(.2, .9, .3, 1.25) both; }
  @keyframes dm-stamp { 0% { transform: var(--seal-base) scale(2.2); opacity: 0; } 100% { transform: var(--seal-base) scale(1); opacity: 1; } }
  .dm-bubble .dm-liked { --seal-base: rotate(-14deg); right: -10px; top: -12px; width: 30px; height: 30px; border-width: 2px; font-size: 11px; box-shadow: inset 0 0 0 2px rgba(255,244,224,.94), inset 0 0 0 3px #c8281e; }
  .dm-bubble { position: relative; }
  .dm-bubble.is-liked { border-color: #c8281e; }
  .dm-stage.is-paused .dm-item { animation-play-state: paused; }
  @keyframes dm-fly { from { transform: translateX(0); } to { transform: translateX(calc(-100vw - 100%)); } }
  /* 问题编号（问1 等）：白色描边的小牌（2026-11-22 晚，原来是淡金色底，和结丹的金色称号、金色姓名挤在一起） */
  .dm-link { margin: 0 4px; padding: 0 7px; border-radius: 9px; color: #fff8ec; background: rgba(255, 255, 255, .14); box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, .55);
    font-size: .8em; text-shadow: none; }
  .dm-bubble { padding: 6px 10px; border: 1px solid rgba(35, 101, 95, .28); border-radius: 12px 12px 12px 3px; color: #201c18; background: #fff;
    box-shadow: 0 4px 12px rgba(35, 101, 95, .16); font: 600 15px/1.45 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; overflow-wrap: anywhere; }
  .dm-bubble b { margin-right: 4px; color: #6d6259; }
  /* 弹幕墙是白底：同一色系取深色 */
  .dm-bubble b.is-r1 { color: #23806a; }
  .dm-bubble b.is-r2 { color: #a8700f; }
  .dm-bubble b.is-r3 { color: #6a2fd0; }
  .dm-bubble b.is-r4 { background: linear-gradient(90deg, #b8801a, #c2408a, #7a3fe0, #1f86b8, #b8801a) 0 0 / 300% 100%; -webkit-background-clip: text; background-clip: text; color: transparent;
    animation: dm-flowtext 4s linear infinite; }
  .dm-bubble.is-pop { animation: dm-pop .6s cubic-bezier(.2, 1.4, .4, 1) both; }
  .dm-wall-count { position: sticky; top: 0; z-index: 1; justify-self: end; padding: 3px 8px; border-radius: 999px; background: rgba(255, 255, 255, .94); color: #23655f; font: 800 12px/1 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; }
  /* 弹幕墙：全部显示，按发布时间固定排列（旧的在上、新的接在下面），超出高度在墙内上下滑动（滚到头不带动整页）；滚动条一直看得见，提示还有内容 */
  .dmq-wall, .dmq-side-wall, [data-mech-wall] { overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; }
  .dmq-wall::-webkit-scrollbar, .dmq-side-wall::-webkit-scrollbar, [data-mech-wall]::-webkit-scrollbar { width: 8px; }
  .dmq-wall::-webkit-scrollbar-thumb, .dmq-side-wall::-webkit-scrollbar-thumb, [data-mech-wall]::-webkit-scrollbar-thumb { border-radius: 8px; background: rgba(70, 51, 34, .28); }
  @supports not selector(::-webkit-scrollbar) { .dmq-wall, .dmq-side-wall, [data-mech-wall] { scrollbar-width: thin; } }
  .dmq-wall { max-height: 340px; align-content: start; padding-right: 4px; }
  .dmq-side-wall { max-height: 380px; padding-right: 4px; }
  .dmq-side-wall .dm-bubble { flex: none; }
  .mechanism-node [data-mech-wall] { max-height: 180px; padding-right: 4px; }
  .mechanism-node.dm-hit::before { content: ""; position: absolute; inset: -2px; border-radius: 10px; pointer-events: none; animation: dm-hit 1.1s ease-out 2; }
  @keyframes dm-pop { 0% { opacity: 0; transform: translateY(12px) scale(.6); } 100% { opacity: 1; transform: none; } }
  @keyframes dm-hit { 0% { box-shadow: 0 0 0 0 rgba(164, 73, 45, .55); } 100% { box-shadow: 0 0 0 22px rgba(164, 73, 45, 0); } }
  @media (prefers-reduced-motion: reduce) { .dm-bubble.is-pop, .mechanism-node.dm-hit::before { animation: none; } }
  .dmq-card { margin: 24px 0; padding: 18px 22px; border: 2px dashed rgba(164, 73, 45, .45); border-radius: 14px; background: #fffaf3;
    font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; text-align: left; }
  .dmq-card.dm-hit { animation: dm-hit 1.1s ease-out 2; }
  .dmq-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .dmq-tag { padding: 3px 11px; border-radius: 999px; color: #fff; background: #a4492d; font-weight: 800; font-size: 14px; }
  .dmq-label { color: #6d6259; font-weight: 700; font-size: 14px; }
  .dmq-count { margin-left: auto; color: #23655f; font-weight: 800; font-size: 14px; }
  .dmq-card h4 { margin: 8px 0 4px; font-size: 24px; line-height: 1.55; color: #201c18; }
  .dmq-lead { margin: 10px 0 0; color: #5b4a3a; font-size: 18px; line-height: 1.7; }   /* 引子（2026-11-27）：从线索 01 引出问题 */
  .dmq-hint { margin: 0 0 10px; color: #6d6259; font-size: 15px; }
  .dmq-wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; }
  .dmq-wall > em { color: #6d6259; font-style: normal; font-size: 15px; }
  .dmq-wall .dm-bubble { font-size: 17px; }
  /* 辩论质询：正方、反方两栏，各自按发布时间排列（新的接在下面），栏头显示条数 */
  .dmq-debate { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 6px; }
  .dmq-side { min-width: 0; border-radius: 12px; padding: 10px 12px 12px; }
  .dmq-side.is-pro { background: rgba(35, 101, 95, .08); border: 1.5px solid rgba(35, 101, 95, .35); }
  .dmq-side.is-con { background: rgba(164, 73, 45, .07); border: 1.5px solid rgba(164, 73, 45, .35); }
  .dmq-side-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-weight: 800; font-size: 15px; }
  .dmq-side-head .dm-side { font-size: 16px; padding: 2px 14px; }
  .dmq-side.is-pro .dmq-side-head b { color: #23655f; }
  .dmq-side.is-con .dmq-side-head b { color: #a4492d; }
  .dmq-side-wall { display: flex; flex-direction: column; gap: 8px; min-height: 64px; }
  .dmq-side-wall .dm-bubble { font-size: 17px; }
  @media (max-width: 760px) { .dmq-debate { grid-template-columns: 1fr; } }
  /* 圆桌表态：四方分栏（按学生递交的角色），各栏按发布时间排列 */
  .dmq-roles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 6px; }
  .dmq-side.is-role { background: rgba(176, 132, 52, .08); border: 1.5px solid rgba(176, 132, 52, .38); }
  .dmq-side.is-role .dmq-side-head b { color: #8a6424; }
  .dmq-side.is-role .dmq-side-head { flex-wrap: wrap; gap: 4px 8px; }
  .dmq-side.is-role .dmq-side-head .dm-side { font-size: 15px; padding: 2px 10px; white-space: nowrap; }
  .dmq-side-head b { white-space: nowrap; }
  @media (max-width: 1000px) { .dmq-roles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 600px) { .dmq-roles { grid-template-columns: 1fr; } }
  .dm-item { pointer-events: auto; }
  .dm-item:hover, .dm-item.is-holding { animation-play-state: paused; z-index: 1; box-shadow: 0 0 0 2px rgba(255, 217, 138, .9); }
  .dm-del { display: none; align-items: center; gap: 4px; margin-left: 10px; padding: 2px 10px; border: 0; border-radius: 14px; color: #fff; background: #a4492d;
    font: 800 15px/1.6 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; text-shadow: none; vertical-align: middle; cursor: pointer; }
  .dm-del svg { width: 18px; height: 18px; }
  .dm-del.is-confirm { background: #c0392b; }
  .dm-del[disabled] { opacity: .7; cursor: default; }
  .dm-tools { display: none; position: absolute; z-index: 2; gap: 6px; align-items: center; white-space: nowrap; }
  .dm-item:hover .dm-tools, .dm-item.is-holding .dm-tools, .dm-bubble:hover .dm-tools, .dm-bubble.is-holding .dm-tools { display: inline-flex; }
  .dm-tools .dm-del, .dm-tools .dm-like { display: inline-flex; margin: 0; box-shadow: 0 2px 8px rgba(0,0,0,.35); }
  .dm-item .dm-tools { top: 50%; left: 12px; transform: translateY(-50%); }
  .dm-bubble { position: relative; }
  .dm-bubble .dm-tools { top: -14px; right: -6px; }
  .dm-bubble .dm-tools .dm-del, .dm-bubble .dm-tools .dm-like { padding: 2px 8px; font-size: 13px; box-shadow: 0 2px 6px rgba(0,0,0,.2); }
  .dm-bubble .dm-del svg { width: 15px; height: 15px; }
  .dm-side { margin-right: 6px; padding: 0 8px; border-radius: 9px; color: #fff; font-size: .78em; font-weight: 800; vertical-align: 1px; }
  .dm-side.is-pro { background: #23655f; }
  .dm-side.is-con { background: #a4492d; }
  .dm-side.is-role { background: #8a6424; }
  .dm-item .dm-side.is-pro { background: #2f8a80; }
  .dm-item .dm-side.is-con { background: #c4572f; }
  .dm-item .dm-side.is-role { background: #a77a2c; }
  .dm-bubble.is-pro { border-color: rgba(35, 101, 95, .55); background: #eef6f4; }
  .dm-bubble.is-con { border-color: rgba(164, 73, 45, .5); background: #fbefea; }
  /* 弹幕控件条与试用特效面板样式已独立至下方 panelStyle（data-readable="panel"） */
  /* 宗门（2026-11-18 用户：“不同宗门的弹幕发言，弹幕框边上一圈为宗门的特征颜色。如果是宗主的话，带炫彩特效。”）：
     弹幕框外一圈宗门色（与境界并存：元婴辉边、化神七彩边框在框上，宗门色在外一圈）；宗主一圈炫彩流光——宗门色、金、白、霓彩旋转，外晕一明一暗。
     正文弹幕墙（白底）：宗门色边框加一圈淡色；宗主边框同样旋转流光。散修和没拜入宗门的不加 */
  @property --dm-spin { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
  @keyframes dm-spin { to { --dm-spin: 360deg; } }
  @keyframes dm-lord-glow { 0%, 100% { box-shadow: 0 0 10px var(--dm-sg), 0 0 18px rgba(255, 214, 110, .35); } 50% { box-shadow: 0 0 22px var(--dm-sg), 0 0 42px rgba(255, 214, 110, .7); } }
  @keyframes dm-lord-shine { 0% { background-position: 130% 0; } 60%, 100% { background-position: -30% 0; } }
  @keyframes dm-lord-star { 0%, 100% { opacity: .15; transform: scale(.45) rotate(0deg); } 50% { opacity: 1; transform: scale(1.2) rotate(90deg); } }
  @keyframes dm-lord-halo { 0%, 100% { box-shadow: 0 0 0 3px var(--dm-sa), 0 0 8px var(--dm-sg), 0 4px 12px rgba(35, 101, 95, .16); }
    50% { box-shadow: 0 0 0 3px var(--dm-sa), 0 0 20px var(--dm-sg), 0 0 30px rgba(224, 169, 46, .45), 0 4px 12px rgba(35, 101, 95, .16); } }
  /* 2026-11-19 加粗加亮：边框 4px 亮色、外晕更大；前面加宗门徽章（见 DM_SECT_TONES） */
  /* 2026-11-22 晚：外圈不再往里渗光（原来会盖住框里的境界内圈和元婴辉光），外沿一道深一档的细边、内沿一道白色细光，像一圈珐琅 */
  .dm-item.has-sect::before { content: ''; position: absolute; inset: -6px; border: 4px solid var(--dm-sc); border-radius: 28px; pointer-events: none;
    box-shadow: 0 0 0 1px var(--dm-sk, rgba(0, 0, 0, .35)), 0 0 14px var(--dm-sg), inset 0 0 0 1px rgba(255, 255, 255, .45); }
  .dm-sect-mark { display: inline-flex; align-items: center; justify-content: center; width: 1.32em; height: 1.32em; margin: 0 .38em 0 -.3em; border-radius: 50%;
    background: var(--dm-sc); color: #fff; font-size: .7em; font-style: normal; font-weight: 900; line-height: 1; vertical-align: .14em;
    text-shadow: 0 1px 2px rgba(0, 0, 0, .55); box-shadow: 0 0 0 2px rgba(255, 255, 255, .85), 0 0 10px var(--dm-sg); }
  .dm-item.is-lord::before { inset: -7px; padding: 3.5px; border: 0; border-radius: 29px; box-shadow: none;
    background: conic-gradient(from var(--dm-spin), var(--dm-sc), #ffd36b, #fff8e0, #ff8fc4, var(--dm-sg), #8fe9ff, #b98cff, #ffd36b, var(--dm-sc));
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
    filter: saturate(1.3) brightness(1.08); animation: dm-spin 1.8s linear infinite; }
  /* 宗主：外晕一明一暗，整条弹幕每隔一会儿扫过一道光，环边两颗星芒闪烁 */
  .dm-item.is-lord::after { content: ''; position: absolute; inset: 0; border-radius: 22px; pointer-events: none;
    background: linear-gradient(105deg, transparent 38%, rgba(255, 255, 255, .42) 48%, rgba(255, 240, 200, .18) 54%, transparent 64%) 0 0 / 260% 100% no-repeat;
    animation: dm-lord-glow 1.6s ease-in-out infinite, dm-lord-shine 2.6s ease-in-out infinite; }
  .dm-lord-star { position: absolute; z-index: 2; color: #fff6c8; font-size: .62em; font-style: normal; font-weight: 400; line-height: 1; pointer-events: none;
    text-shadow: 0 0 6px #ffd36b, 0 0 12px var(--dm-sg); animation: dm-lord-star 1.4s ease-in-out infinite; }
  .dm-lord-star.is-a { top: -.78em; right: 1.1em; }
  .dm-lord-star.is-b { bottom: -.76em; left: 1.4em; animation-delay: .7s; }
  .dm-bubble.has-sect { border: 3px solid var(--dm-sd); box-shadow: 0 0 0 3px var(--dm-sa), 0 4px 12px rgba(35, 101, 95, .16); }
  .dm-bubble.has-sect:not(.is-pro):not(.is-con) { --dm-bg: var(--dm-st); background: var(--dm-st); }   /* 辩论正反方的底色保留 */
  .dm-bubble .dm-sect-mark { margin: 0 .35em 0 0; font-size: .8em; background: var(--dm-sd); box-shadow: none; text-shadow: none; }
  .dm-bubble.is-pro { --dm-bg: #eef6f4; }
  .dm-bubble.is-con { --dm-bg: #fbefea; }
  .dm-bubble.is-lord { border-width: 2.5px; border-color: transparent; animation: dm-spin 1.8s linear infinite, dm-lord-halo 1.6s ease-in-out infinite;
    background: linear-gradient(var(--dm-bg, #fff), var(--dm-bg, #fff)) padding-box,
      conic-gradient(from var(--dm-spin), var(--dm-sc), #e0a92e, #fff1b8, var(--dm-sc), #ff7fbf, #5cc8ff, #e0a92e, var(--dm-sc)) border-box;
    box-shadow: 0 0 0 3px var(--dm-sa), 0 0 16px var(--dm-sg), 0 4px 12px rgba(35, 101, 95, .16); }
  .dm-bubble.is-lord.is-pop { animation: dm-pop .6s cubic-bezier(.2, 1.4, .4, 1) both, dm-spin 1.8s linear infinite, dm-lord-halo 1.6s ease-in-out infinite; }
  .dm-bubble .dm-lord-star { font-size: 13px; }
  .dm-bubble .dm-lord-star.is-a { top: -9px; right: 20px; }
  .dm-bubble .dm-lord-star.is-b { top: auto; bottom: -8px; left: 22px; }
  @media (prefers-reduced-motion: reduce) { .dm-item.is-lord::before, .dm-item.is-lord::after, .dm-bubble.is-lord, .dm-lord-star { animation: none !important; } }
  @media print { .dm-stage, .dm-bar, .dm-demo { display: none !important; } }
  `;
  document.head.appendChild(style);

  // 2026-12-19 阶段 413 v3：独立 panel 样式表——高透宣白磨砂玻璃、悬停自动弹出控制屉与极简三标签页「试用特效」浮窗
  const panelStyle = document.createElement('style');
  panelStyle.dataset.readable = 'panel';
  panelStyle.textContent = `
  @property --cl-beam { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
  @keyframes cl-beam-spin { to { --cl-beam: 360deg; } }
  .dm-bar { position: fixed; z-index: 301; left: var(--dock-left, 84px); bottom: 22px; display: flex; flex-wrap: wrap; gap: 3px 4px; align-items: center; box-sizing: border-box;
    max-width: calc(100vw - var(--dock-left, 84px) - 24px); padding: 5px 10px; border: 1.5px solid rgba(168, 128, 60, .38); border-radius: 15px;
    background: linear-gradient(180deg, rgba(255, 254, 250, .68) 0%, rgba(248, 242, 230, .56) 100%); -webkit-backdrop-filter: blur(26px) saturate(185%); backdrop-filter: blur(26px) saturate(185%);
    box-shadow: 0 18px 42px -4px rgba(34, 24, 12, .22), 0 7px 16px -2px rgba(34, 24, 12, .12), 0 2px 0 rgba(154, 118, 58, .24), inset 0 1.5px 0 rgba(255, 255, 255, .94), inset 0 -2px 0 rgba(154, 118, 58, .16);
    color: #231f1a; font: 600 13px/1.3 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
    transition: opacity .26s cubic-bezier(.22, 1, .36, 1), padding .24s cubic-bezier(.22, 1, .36, 1), border-radius .24s ease, border-color .22s ease, box-shadow .26s ease, bottom .24s cubic-bezier(.22, 1, .36, 1), background-color .22s ease; }
  /* 独立显示或静置微标时由自身承接流光环；与课堂条合体展开时由上方 .rm-bar::before 统一环绕整框 */
  .dm-bar:not(.is-joined)::before { content: ""; position: absolute; inset: -1.5px; padding: 1.8px; border-radius: inherit; pointer-events: none; z-index: 2;
    background: conic-gradient(from var(--cl-beam), transparent 0deg 26deg, rgba(214, 158, 52, .38) 52deg, #f0be4a 76deg, #fffdf4 88deg, #d89b2d 100deg, transparent 132deg 206deg, rgba(35, 130, 118, .32) 234deg, #3ab09e 260deg, #e8fff9 270deg, #2b897c 282deg, transparent 314deg 360deg);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
    filter: drop-shadow(0 0 3px rgba(214, 162, 58, .36)); animation: cl-beam-spin 8.5s linear infinite; animation-delay: -2.2s; }
  .dm-bar.is-tray-open { z-index: 305; }
  html:not(.cl-dock-idle) .dm-bar.is-joined { border-radius: 0 0 15px 15px; border-top: 0;
    background: linear-gradient(180deg, rgba(253, 249, 242, .62) 0%, rgba(246, 239, 227, .54) 100%);
    box-shadow: 0 20px 44px -4px rgba(34, 24, 12, .24), 0 8px 18px -2px rgba(34, 24, 12, .13), 0 2.5px 0 rgba(154, 118, 58, .26), inset 1px 0 0 rgba(255, 255, 255, .78), inset -1px 0 0 rgba(255, 255, 255, .74), inset 0 -2px 0 rgba(154, 118, 58, .18); }
  .dm-bar > * { white-space: nowrap; transition: opacity .18s ease, transform .2s cubic-bezier(.22, 1, .36, 1); }
  .dm-bar label { display: inline-flex; align-items: center; gap: 5px; color: #8c6218; font-weight: 800; letter-spacing: .04em; }
  html.cl-dock-idle .dm-bar label { gap: 0; }
  html.cl-dock-idle .dm-bar.is-dm-room label::after { content: ""; width: 6px; height: 6px; margin-left: 5px; border-radius: 50%; background: #cc5a47; flex: 0 0 auto; }
  html.cl-dock-idle .dm-bar.is-dm-direct label::after { background: #1c996f; box-shadow: 0 0 5px rgba(28, 153, 111, .45); }
  html.cl-dock-idle .dm-bar.is-dm-review label::after { background: #d97706; box-shadow: 0 0 4px rgba(217, 119, 6, .35); }
  .dm-bar select { -webkit-appearance: none; appearance: none; padding: 4px 24px 4px 9px; border: 1px solid rgba(36, 30, 22, .11); border-radius: 8px; color: #24201b; font: 600 inherit; letter-spacing: 0; cursor: pointer;
    background: rgba(255,255,255,.46) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1.5 1.75 6 6.25l4.5-4.5' fill='none' stroke='%236e655b' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 8px center / 9px 6px;
    transition: background-color .18s ease, border-color .18s ease, opacity .18s ease, transform .2s ease; }
  .dm-bar select:hover, .dm-bar select:focus-visible { border-color: rgba(35, 101, 95, .36); background-color: rgba(255,255,255,.82); outline: none; }
  .dm-bar select option { color: #201c18; background: #fff; }
  .dm-bar select[disabled] { opacity: .45; cursor: default; }
  .dm-bar select.is-off { border-color: rgba(180, 59, 44, .34); color: #a63829; }
  .dm-bar [data-dm-state] { padding: 0 5px; color: #6c6359; font-variant-numeric: tabular-nums; }
  .dm-bar [data-dm-likes] { display: inline-flex; align-items: center; padding: 2px 8px; border: 1px solid rgba(180, 44, 34, .28); border-radius: 6px;
    color: #a8251b; background: rgba(180, 44, 34, .08); font-family: 'Kaiti SC', 'STKaiti', 'KaiTi', serif; font-weight: 700; font-variant-numeric: tabular-nums; }
  .dm-bar [data-dm-likes]:empty { display: none; }
  .dm-bar .dm-sep { width: 1px; height: 14px; margin: 0 3px; background: rgba(36, 30, 22, .12); flex: 0 0 auto; }
  html:not(.cl-dock-idle) .dm-bar.is-joined .dm-sep { display: none; }
  .dm-bar button { display: inline-flex; align-items: center; gap: 5px; padding: 4px 8px; border: 1px solid transparent; border-radius: 8px;
    color: #312b25; background: transparent; font: inherit; cursor: pointer;
    transition: background-color .18s ease, border-color .18s ease, color .18s ease, transform .18s ease, box-shadow .18s ease, opacity .18s ease; }
  .dm-bar button:hover, .dm-bar button:focus-visible { background: rgba(36, 30, 22, .07); color: #161310; outline: none; }
  .dm-bar button:active { background: rgba(36, 30, 22, .12); }
  .dm-bar button[disabled] { opacity: .42; cursor: default; }
  .dm-bar button[data-dm-anon]::before, .dm-bar button[data-dm-loop]::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: rgba(36, 30, 22, .24); transition: background .18s ease, box-shadow .18s ease; }
  .dm-bar button[aria-pressed="true"] { background: rgba(27, 138, 100, .11); color: #16664a; }
  .dm-bar button[data-dm-anon][aria-pressed="true"]::before, .dm-bar button[data-dm-loop][aria-pressed="true"]::before { background: #1c996f; box-shadow: 0 0 0 2.5px rgba(28, 153, 111, .2); }
  .dm-bar button[aria-pressed="false"] { color: #7a7167; }
  /* 常用高频按钮（暂停、清屏）：常驻弹幕主栏最显眼位置，右侧动作组统一靠右对齐 */
  .dm-right { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; padding-left: 6px; }
  .dm-bar button.dm-quick { border-color: rgba(164, 114, 34, .28); background: rgba(255, 255, 255, .78); color: #2a241d; font-weight: 700; box-shadow: 0 1px 3px rgba(34, 24, 12, .07); }
  .dm-bar button.dm-quick:hover, .dm-bar button.dm-quick:focus-visible { border-color: rgba(164, 114, 34, .5); background: rgba(255, 255, 255, .96); color: #161310; }
  .dm-bar button[data-dm-pause].is-paused { border-color: rgba(217, 119, 6, .48); background: rgba(217, 119, 6, .16); color: #9a4b06; }
  /* 弹幕「控制 ▾」悬停浮层：收进低频项（匿名／循环），移开鼠标或再点立即缩回 */
  .dm-ctrl { position: relative; display: inline-flex; align-items: center; }
  .dm-ctrl-btn { color: #52493f; font-weight: 700; }
  .dm-ctrl-btn::after { content: ""; width: 6px; height: 6px; border-right: 1.6px solid currentColor; border-bottom: 1.6px solid currentColor; transform: rotate(45deg) translateY(-1.5px); opacity: .65; transition: transform .2s ease; }
  .dm-ctrl.is-open .dm-ctrl-btn::after { transform: rotate(-135deg) translateY(-1px); }
  .dm-tray { position: absolute; right: 0; bottom: calc(100% + 10px); z-index: 6; display: flex; align-items: center; gap: 4px; padding: 7px 9px;
    border: 1.5px solid rgba(168, 128, 60, .44); border-radius: 13px; background: linear-gradient(180deg, rgba(255, 254, 251, .985) 0%, rgba(251, 247, 239, .965) 100%);
    -webkit-backdrop-filter: blur(24px) saturate(160%); backdrop-filter: blur(24px) saturate(160%);
    box-shadow: 0 22px 46px -6px rgba(32, 22, 10, .25), 0 8px 18px -3px rgba(32, 22, 10, .14), 0 2px 0 rgba(154, 118, 58, .24), inset 0 1.5px 0 rgba(255, 255, 255, .98), inset 0 -2px 0 rgba(154, 118, 58, .15);
    opacity: 0; transform: translateY(8px) scale(.97); transform-origin: right bottom; pointer-events: none;
    transition: opacity .22s cubic-bezier(.22, 1, .36, 1), transform .24s cubic-bezier(.22, 1, .36, 1); }
  .dm-tray::before { content: ""; position: absolute; inset: -1.5px; padding: 1.8px; border-radius: inherit; pointer-events: none;
    background: conic-gradient(from var(--cl-beam), transparent 0deg 34deg, rgba(214, 158, 52, .38) 60deg, #f0be4a 82deg, #fffdf4 92deg, #d89b2d 104deg, transparent 138deg 214deg, rgba(35, 130, 118, .32) 240deg, #3ab09e 264deg, #e8fff9 274deg, #2b897c 286deg, transparent 320deg 360deg);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
    filter: drop-shadow(0 0 3px rgba(214, 162, 58, .36)); animation: cl-beam-spin 5.6s linear infinite paused; }
  .dm-ctrl.is-open .dm-tray::before { animation-play-state: running; }
  .dm-tray::after { content: ""; position: absolute; left: 0; right: 0; top: 100%; height: 14px; }
  .dm-ctrl.is-open .dm-tray { opacity: 1; transform: none; pointer-events: auto; }
  .dm-tray button { background: rgba(255, 255, 255, .46); border-color: rgba(36, 30, 22, .08); }
  .dm-tray button:hover, .dm-tray button:focus-visible { background: rgba(255, 255, 255, .88); border-color: rgba(164, 114, 34, .34); }
  /* 试用特效入口：悬停或点击展开，移开鼠标或再点立即缩回 */
  .dm-bar button[data-dm-demo] { border-color: rgba(164, 114, 34, .26); background: rgba(164, 114, 34, .1); color: #7d5410; font-weight: 700; }
  .dm-bar button[data-dm-demo]::before { content: "✦"; font-size: .85em; color: #b47d1e; line-height: 1; }
  .dm-bar button[data-dm-demo]:hover, .dm-bar button[data-dm-demo]:focus-visible { border-color: rgba(164, 114, 34, .48); background: rgba(164, 114, 34, .18); color: #634008; }
  .dm-bar button[data-dm-demo][aria-expanded="true"] { border-color: rgba(164, 114, 34, .55); background: #8c6218; color: #fffaf0; box-shadow: 0 3px 10px rgba(140, 98, 24, .26); }
  .dm-bar button[data-dm-demo][aria-expanded="true"]::before { color: #fde3a4; }
  .dm-bar a { display: inline-block; padding: 1px 9px; border: 1px solid rgba(164, 114, 34, .3); border-radius: 999px; background: rgba(164, 114, 34, .1); color: #7d5410; text-decoration: none; }
  .dm-bar a:hover { background: rgba(164, 114, 34, .18); }
  .dm-bar.is-min > :not([data-dm-toggle]) { display: none; }

  /* 试用特效面板：高透宣白磨砂玻璃＋3D 立体悬浮倒角＋鎏金青玉环绕流光边框＋极简三标签页 */
  .dm-demo { position: fixed; z-index: 303; left: var(--dock-left, 84px); bottom: var(--dock-top, 64px); width: min(50em, calc(100vw - var(--dock-left, 84px) - 24px)); max-height: calc(100vh - 84px);
    overflow: visible; box-sizing: border-box; padding: 0 1.05em .9em;
    border: 1.5px solid rgba(168, 128, 60, .4); border-radius: 18px;
    background: linear-gradient(180deg, rgba(255, 255, 255, .78) 0%, rgba(254, 250, 243, .66) 48%, rgba(247, 240, 228, .6) 100%); -webkit-backdrop-filter: blur(28px) saturate(190%); backdrop-filter: blur(28px) saturate(190%);
    color: #231f1a; box-shadow: 0 28px 64px -8px rgba(30, 20, 8, .28), 0 12px 26px -4px rgba(30, 20, 8, .15), 0 3px 0 rgba(154, 118, 58, .26), inset 0 1.5px 0 rgba(255, 255, 255, .98), inset 0 -2.5px 0 rgba(154, 118, 58, .16);
    font: 600 13.5px/1.5 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
    opacity: 0; transform: translateY(10px) scale(.985); transform-origin: left bottom; pointer-events: none;
    transition: opacity .24s cubic-bezier(.22, 1, .36, 1), transform .26s cubic-bezier(.22, 1, .36, 1); }
  .dm-demo::before { content: ""; position: absolute; inset: -1.5px; padding: 2px; border-radius: 18px; pointer-events: none; z-index: 5;
    background: conic-gradient(from var(--cl-beam), transparent 0deg 26deg, rgba(214, 158, 52, .42) 52deg, #f0be4a 76deg, #fffdf4 88deg, #d89b2d 100deg, transparent 132deg 206deg, rgba(35, 130, 118, .35) 234deg, #3ab09e 260deg, #e8fff9 270deg, #2b897c 282deg, transparent 314deg 360deg);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
    filter: drop-shadow(0 0 3.5px rgba(214, 162, 58, .42)); animation: cl-beam-spin 7s linear infinite paused; }
  .dm-demo.is-open::before { animation-play-state: running; }
  .dm-demo::after { content: ""; position: absolute; left: 0; right: 0; top: 100%; height: 18px; }   /* 无缝桥接下方控件条，悬停移入不闪烁关闭 */
  .dm-demo.is-open { opacity: 1; transform: none; pointer-events: auto; }
  .dm-demo.is-yielding { opacity: 0 !important; transform: translateY(8px) scale(.98) !important; pointer-events: none !important; }
  .dm-demo[hidden] { display: none; }
  .dm-demo-head { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: .45em .75em; margin: 0 -1.05em; padding: .66em 3em .58em 1.05em;
    border-bottom: 1px solid rgba(36, 30, 22, .08); border-radius: 18px 18px 0 0; background: rgba(255, 255, 255, .36); }
  .dm-demo-title { display: inline-flex; align-items: center; gap: .5em; margin-right: auto; min-width: 0; }
  .dm-demo-head h4 { display: inline-flex; align-items: center; gap: .32em; margin: 0; color: #221e1a; font-size: 15px; font-weight: 800; letter-spacing: .03em; white-space: nowrap; }
  .dm-demo-head h4::before { content: "✦"; color: #b47d1e; font-size: .88em; }
  .dm-demo-badge { padding: 1px 7px; border-radius: 999px; background: rgba(36, 30, 22, .06); color: #746b60; font-size: 11px; font-weight: 600; white-space: nowrap; }
  .dm-demo-tabs { display: inline-flex; align-items: center; gap: 2px; padding: 3px; border-radius: 999px; background: rgba(36, 30, 22, .065); }
  .dm-demo-tab { padding: .24em .85em; border: 0; border-radius: 999px; background: transparent; color: #5e554b; font: 700 12.5px/1.35 inherit; cursor: pointer; white-space: nowrap;
    transition: background-color .2s ease, color .2s ease, box-shadow .2s ease; }
  .dm-demo-tab:hover { color: #201c18; }
  .dm-demo-tab[aria-selected="true"] { background: rgba(255, 255, 255, .92); color: #1f1b17; box-shadow: 0 1px 5px rgba(34, 26, 16, .12); }
  .dm-demo-x { position: absolute; top: 50%; right: .82em; display: grid; place-items: center; width: 1.85em; height: 1.85em; margin-top: -.925em; padding: 0; border: 1px solid rgba(36, 30, 22, .1);
    border-radius: 50%; background: rgba(255, 255, 255, .48); color: #5f564c; font: inherit; cursor: pointer;
    transition: transform .22s ease, border-color .18s ease, background .18s ease, color .18s ease; }
  .dm-demo-x svg { width: .9em; height: .9em; }
  .dm-demo-x:hover, .dm-demo-x:focus-visible { border-color: rgba(36, 30, 22, .22); background: rgba(255, 255, 255, .92); color: #1a1714; transform: rotate(90deg); outline: none; }
  .dm-demo-group { display: none; padding-top: .78em; }
  .dm-demo-group.is-tab-on { display: block; animation: dm-tab-in .22s cubic-bezier(.22, 1, .36, 1) both; }
  @keyframes dm-tab-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
  .dm-demo-row { display: flex; flex-wrap: wrap; align-items: center; gap: .42em .5em; margin: .6em 0 0; padding-left: 3.1em; position: relative; min-height: 2.15em; }
  .dm-demo-group > .dm-demo-row:first-child { margin-top: 0; }
  .dm-demo-row > b { position: absolute; left: 0; top: 0; width: 2.75em; height: 2.15em; display: flex; align-items: center; color: #7c7267; font-size: 12.5px; font-weight: 700; letter-spacing: .06em; white-space: nowrap; }
  .dm-demo-row .dm-title { margin: 0; font-size: 15px; white-space: nowrap; cursor: pointer; opacity: .74; filter: saturate(.88);
    transition: opacity .18s ease, transform .18s ease, filter .18s ease, box-shadow .18s ease; }
  .dm-demo-row .dm-title:hover { opacity: .98; filter: none; transform: translateY(-1px); }
  .dm-demo-row .dm-title[aria-pressed="true"] { opacity: 1; filter: none; outline: 2px solid #c68d28; outline-offset: 2px; box-shadow: 0 3px 12px rgba(198, 141, 40, .28); transform: translateY(-1px); }
  /* 8 枚字色圆点收进轻巧烟墨玻璃小胶囊，真实呈现深底投屏色效 */
  .dm-demo-colors { display: inline-flex; flex-wrap: wrap; align-items: center; gap: .38em; margin-left: .45em; padding: .24em .6em .24em .65em;
    border-radius: 999px; background: rgba(26, 22, 34, .76); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .14); }
  .dm-demo-colors > i { margin-right: .15em; color: #d5c7b0; font-size: 11.5px; font-style: normal; font-weight: 700; letter-spacing: .06em; }
  .dm-demo-colors button { width: 1.35em; height: 1.35em; padding: 0; border: 1.5px solid rgba(255, 255, 255, .36); border-radius: 50%; cursor: pointer;
    transition: transform .18s cubic-bezier(.22, 1, .36, 1), box-shadow .18s ease; }
  .dm-demo-colors button:hover { transform: scale(1.15); }
  .dm-demo-colors button[aria-pressed="true"] { border-color: #1a1524; outline: 2px solid #f3d58c; outline-offset: 1px; box-shadow: 0 0 8px rgba(243, 213, 140, .45); }
  .dm-demo-colors em { color: #d5c7b0; font-style: normal; font-weight: 600; font-size: 11.5px; }
  /* 「连放 ▾」悬停弹出胶囊：把一键演示五境／四宗收纳，使弹幕页仅剩清爽 3 行 */
  .dm-batch { position: relative; display: inline-flex; align-items: center; }
  .dm-batch-btn::after { content: ""; width: 5.5px; height: 5.5px; border-right: 1.6px solid currentColor; border-bottom: 1.6px solid currentColor; transform: rotate(45deg) translateY(-1px); opacity: .65; }
  .dm-batch-pop { position: absolute; right: 0; bottom: calc(100% + 9px); z-index: 8; display: flex; flex-direction: column; gap: 4px; padding: 6px;
    border: 1.5px solid rgba(168, 128, 60, .42); border-radius: 12px; background: linear-gradient(180deg, rgba(255, 255, 255, .96) 0%, rgba(251, 247, 239, .92) 100%);
    -webkit-backdrop-filter: blur(28px) saturate(190%); backdrop-filter: blur(28px) saturate(190%);
    box-shadow: 0 20px 44px -6px rgba(32, 22, 10, .25), 0 7px 16px -3px rgba(32, 22, 10, .14), 0 2px 0 rgba(154, 118, 58, .22), inset 0 1.5px 0 rgba(255, 255, 255, .98), inset 0 -1.5px 0 rgba(154, 118, 58, .14);
    opacity: 0; transform: translateY(6px) scale(.97); transform-origin: right bottom; pointer-events: none;
    transition: opacity .2s cubic-bezier(.22, 1, .36, 1), transform .22s cubic-bezier(.22, 1, .36, 1); }
  .dm-batch-pop::before { content: ""; position: absolute; inset: -1.5px; padding: 1.6px; border-radius: inherit; pointer-events: none;
    background: conic-gradient(from var(--cl-beam), transparent 0deg 34deg, #f0be4a 80deg, #fffdf4 92deg, #d89b2d 106deg, transparent 142deg 216deg, #3ab09e 262deg, #e8fff9 274deg, transparent 318deg 360deg);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
    animation: cl-beam-spin 5.2s linear infinite paused; }
  .dm-batch:hover .dm-batch-pop::before { animation-play-state: running; }
  .dm-batch-pop::after { content: ""; position: absolute; left: 0; right: 0; top: 100%; height: 12px; }
  .dm-batch:hover .dm-batch-pop { opacity: 1; transform: none; pointer-events: auto; }
  .dm-demo input[type=text] { flex: 1 1 auto; min-width: 0; padding: 6px 9px; border: 1px solid rgba(36,30,22,.16); border-radius: 10px; background: rgba(255,255,255,.78); color: #201c18; font: inherit; }
  .dm-demo .dm-demo-btn { display: inline-flex; align-items: center; gap: .42em; min-height: 2.12em; box-sizing: border-box; padding: .2em .85em;
    border: 1px solid rgba(36, 30, 22, .1); border-radius: 999px; color: #2c2722; background: rgba(255, 255, 255, .52); font: inherit; line-height: 1.3; white-space: nowrap; cursor: pointer;
    transition: background .18s ease, border-color .18s ease, color .18s ease, transform .18s ease, box-shadow .18s ease; }
  .dm-demo .dm-demo-btn small { padding: .05em .52em; border-radius: 999px; background: rgba(36, 30, 22, .065); color: #6e6459; font-size: 11px; font-weight: 700; }
  .dm-demo .dm-demo-btn:hover, .dm-demo .dm-demo-btn:focus-visible { border-color: rgba(164, 114, 34, .44); background: rgba(255, 255, 255, .92); color: #181410; transform: translateY(-1px); box-shadow: 0 3px 10px rgba(34, 26, 16, .08); outline: none; }
  .dm-demo .dm-demo-btn:active { transform: translateY(0); }
  .dm-demo .dm-demo-btn.is-main { padding: .2em 1.08em; border-color: transparent; background: linear-gradient(180deg, #b85334, #9b3e24); color: #fffaf0; font-weight: 700;
    box-shadow: 0 4px 12px rgba(155, 62, 36, .28), inset 0 1px 0 rgba(255, 232, 196, .25); }
  .dm-demo .dm-demo-btn.is-main:hover, .dm-demo .dm-demo-btn.is-main:focus-visible { background: linear-gradient(180deg, #c75d3b, #aa4529); color: #fff; box-shadow: 0 6px 16px rgba(155, 62, 36, .36); }
  .dm-demo-send .dm-demo-field { flex: 1 1 13.5em; }
  .dm-demo label.dm-demo-check { display: inline-flex; align-items: center; gap: .42em; min-height: 2.12em; color: #4f463d; font-weight: 600; white-space: nowrap; cursor: pointer; }
  .dm-demo label.dm-demo-check input { appearance: none; -webkit-appearance: none; flex: 0 0 auto; position: relative; width: 2.05em; height: 1.18em; margin: 0; border: 1px solid rgba(36, 30, 22, .18); border-radius: 999px;
    background: rgba(36, 30, 22, .08); cursor: pointer; transition: background .2s ease, border-color .2s ease; }
  .dm-demo label.dm-demo-check input::after { content: ''; position: absolute; top: 50%; left: .14em; width: .8em; height: .8em; margin-top: -.4em; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.22);
    transition: transform .2s cubic-bezier(.22, 1, .36, 1); }
  .dm-demo label.dm-demo-check input:checked { border-color: #23655f; background: #23655f; }
  .dm-demo label.dm-demo-check input:checked::after { transform: translateX(.88em); }
  .dm-demo label.dm-demo-check input:focus-visible { outline: 2px solid #c68d28; outline-offset: 2px; }
  .dm-demo label.dm-demo-check input:disabled { opacity: .42; cursor: default; }
  .dm-demo label.dm-demo-check:has(input:disabled) { color: #9c9286; cursor: default; }
  .dm-demo-hint { flex: 1 1 13em; min-width: 0; margin: 0; color: #7d7368; font-size: 12px; font-weight: 500; line-height: 1.5; }
  .dm-demo-sects .dm-demo-btn::before { content: ''; flex: 0 0 auto; width: .68em; height: .68em; border: 1.5px solid rgba(36, 30, 22, .25); border-radius: 50%; background: var(--dm-sc, transparent); }
  .dm-demo-sects .dm-demo-btn[aria-pressed="true"] { border-color: #b88426; background: rgba(184, 132, 38, .14); color: #5e3f07; font-weight: 700; box-shadow: 0 2px 8px rgba(184, 132, 38, .15); }
  /* 内容框：流光预览 */
  .dm-demo-field { display: flex; flex: 1 1 auto; min-width: 0; border-radius: 11px; --dm-fill: rgba(255,255,255,.86); --dm-input-border: rgba(36,30,22,.16); --dm-ring: rgba(107,98,85,.16); }
  .dm-demo-field.is-r1 { --dm-input-border: #6bb99f; --dm-ring: rgba(42,125,105,.18); }
  .dm-demo-field.is-r2 { --dm-input-border: #d9b466; --dm-ring: rgba(216,164,58,.2); }
  .dm-demo-field.is-r3 { --dm-input-border: #8b5fe0; --dm-ring: rgba(170,120,255,.2); }
  .dm-demo-field.is-r4 { --dm-input-border: #c9a24a; --dm-ring: rgba(255,214,110,.2); }
  .dm-demo .dm-demo-field input[type=text] { flex: 1 1 auto; min-width: 0; height: 2.38em; padding: 0 .72em; border: 1.5px solid var(--dm-input-border); border-radius: 11px;
    background: rgba(255,255,255,.86); color: #201c18; font: 500 14.5px/1.2 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .dm-demo .dm-demo-field input[type=text]:focus { outline: none; box-shadow: 0 0 0 3px var(--dm-ring); }
  .dm-demo-field.has-color { --dm-fill: #1d1630; }
  .dm-demo-field.has-flow { --dm-fill: #140d24; }
  .dm-demo .dm-demo-field.has-color input[type=text] { border-color: #8b5fe0; background: #1d1630; color: var(--dm-color, #e3cfff); font-weight: 700; caret-color: #fff; }
  .dm-demo .dm-demo-field.is-r4.has-color input[type=text] { border-color: #c9a24a; }
  .dm-demo-field.has-flow:not(.is-r2):not(.is-r3):not(.is-r4) { background: #140d24; }
  .dm-demo .dm-demo-field.has-gem input[type=text] { background-color: transparent;
    background-image: linear-gradient(100deg, transparent 40%, rgba(255, 255, 255, .95) 50%, transparent 60%), var(--dm-gem);
    background-size: 260% 100%, 100% 100%; background-repeat: no-repeat; background-position: 130% 0, 0 0; -webkit-background-clip: text; background-clip: text;
    color: transparent; -webkit-text-fill-color: transparent; caret-color: #fff; animation: dm-gem-text 3.6s ease-in-out infinite; }
  .dm-demo .dm-demo-field.has-flow input[type=text] { background-color: transparent; background-image: var(--dm-flow); background-size: 300% 100%; -webkit-background-clip: text; background-clip: text;
    color: transparent; -webkit-text-fill-color: transparent; caret-color: #ffe08a; animation: dm-demo-textflow 4s linear infinite; }
  .dm-demo-field.is-r2, .dm-demo-field.is-r3, .dm-demo-field.is-r4 { position: relative; isolation: isolate; padding: 2px; overflow: hidden; border-radius: 12px; }
  .dm-demo-field.is-r2::before, .dm-demo-field.is-r3::before, .dm-demo-field.is-r4::before { content: ''; position: absolute; z-index: -2; left: 50%; top: 50%;
    width: 320%; aspect-ratio: 1; transform: translate(-50%, -50%); animation: dm-demo-orbit 3.6s linear infinite; pointer-events: none; }
  .dm-demo-field.is-r2::after, .dm-demo-field.is-r3::after, .dm-demo-field.is-r4::after { content: ''; position: absolute; z-index: -1; inset: 2px; border-radius: 10px;
    background: var(--dm-fill); pointer-events: none; }
  .dm-demo .dm-demo-field.is-r2 input[type=text], .dm-demo .dm-demo-field.is-r3 input[type=text], .dm-demo .dm-demo-field.is-r4 input[type=text] {
    height: 2.18em; border: 0; border-radius: 10px; background-color: transparent; }
  .dm-demo .dm-demo-field.is-r2 input[type=text]:focus, .dm-demo .dm-demo-field.is-r3 input[type=text]:focus, .dm-demo .dm-demo-field.is-r4 input[type=text]:focus { box-shadow: none; }
  .dm-demo-field.is-r2 { box-shadow: 0 0 8px rgba(242,198,79,.36); }
  .dm-demo-field.is-r2::before { background: conic-gradient(from 0deg, transparent 0 58%, rgba(255,214,110,.35) 68%, #f2b52f 80%, #ffffff 88%, #ffd36b 92%, transparent 100%), #e6c98a; }
  .dm-demo-field.is-r3 { animation: dm-demo-breathe 2.2s ease-in-out infinite; }
  .dm-demo-field.is-r3::before { animation-duration: 2.4s;
    background: conic-gradient(from 0deg, transparent 0 22%, #8b5fe0 32%, #f2e6ff 40%, transparent 48% 72%, #6fd0ff 82%, #ffffff 90%, transparent 98%), #3a1673; }
  .dm-demo-field.is-r4 { animation: dm-demo-halo 6s linear infinite; }
  .dm-demo-field.is-r4::before { animation-duration: 4s;
    background: conic-gradient(from 0deg, rgba(255,255,255,.95) 0 2%, transparent 7% 100%), conic-gradient(from 0deg, #ffd36b, #ff8fc4, #b98cff, #7fd8ff, #8affc1, #ffd36b); }
  .dm-demo-field.is-r2:focus-within::before, .dm-demo-field.is-r3:focus-within::before, .dm-demo-field.is-r4:focus-within::before { animation-duration: 1.6s; }
  @keyframes dm-demo-orbit { to { transform: translate(-50%, -50%) rotate(1turn); } }
  @keyframes dm-demo-breathe { 0%, 100% { box-shadow: 0 0 6px rgba(150,100,255,.28); } 50% { box-shadow: 0 0 14px rgba(170,120,255,.65), 0 0 4px rgba(111,208,255,.45); } }
  @keyframes dm-demo-halo { 0% { box-shadow: 0 0 10px rgba(255,211,107,.45); } 25% { box-shadow: 0 0 12px rgba(255,143,196,.45); } 50% { box-shadow: 0 0 12px rgba(185,140,255,.5); }
    75% { box-shadow: 0 0 12px rgba(127,216,255,.45); } 100% { box-shadow: 0 0 10px rgba(255,211,107,.45); } }
  @keyframes dm-demo-textflow { from { background-position: 0% 50%; } to { background-position: 300% 50%; } }
  @media (prefers-reduced-motion: reduce) {
    .dm-bar, .dm-bar::before, .dm-bar > *, .dm-bar button, .dm-bar select, .dm-tray, .dm-tray::before, .dm-ctrl-btn::after, .dm-demo, .dm-demo::before, .dm-demo-x, .dm-demo-tab, .dm-demo-group, .dm-batch-pop, .dm-batch-pop::before, .dm-demo-row .dm-title, .dm-demo-colors button, .dm-demo .dm-demo-btn, .dm-demo label.dm-demo-check input, .dm-demo label.dm-demo-check input::after { transition: none !important; animation: none !important; }
    .dm-demo-field, .dm-demo-field::before, .dm-demo-field input { animation: none !important; }
  }
  `;
  document.head.appendChild(panelStyle);

  const stage = document.createElement('div');
  stage.className = 'dm-stage';
  stage.setAttribute('aria-hidden', 'true');
  const bar = document.createElement('div');
  bar.className = 'dm-bar';
  bar.setAttribute('data-ix', '');
  bar.innerHTML = '<label>弹幕<select data-dm-mode disabled aria-label="弹幕模式"><option value="off">关闭</option><option value="direct">直接上屏</option><option value="review">审核后上屏</option></select></label>'
    + `<span data-dm-state>连接中</span><span data-dm-likes title="${PLAIN ? '鼠标停在弹幕上可点赞' : '鼠标停在弹幕上可点赞；被赞的同学额外加修为'}"></span>`
    + '<span class="dm-sep" aria-hidden="true"></span>'
    + '<div class="dm-right">'
    + '<button type="button" class="dm-quick" data-dm-pause>暂停</button>'
    + '<button type="button" class="dm-quick" data-dm-clear title="撤下屏幕上流动的弹幕，且不再循环播放；正文里弹幕墙上的弹幕保留，之后的新弹幕照常显示">清屏</button>'
    + '<div class="dm-ctrl" data-dm-ctrl>'
    + '<button type="button" class="dm-ctrl-btn" data-dm-ctrl-btn aria-haspopup="true" aria-expanded="false" title="悬停或点击展开更多弹幕选项（匿名、循环）；移开鼠标或再点一下立即缩回">控制</button>'
    + '<div class="dm-tray" data-dm-tray role="group" aria-label="弹幕控制">'
    + '<button type="button" data-dm-anon aria-pressed="false" disabled title="开启后投屏不显示学生姓名；工作台和导出里仍记录是谁发的">匿名：关</button>'
    + '<button type="button" data-dm-loop aria-pressed="true">循环：开</button>'
    + '</div></div>'
    + `<button type="button" data-dm-demo aria-expanded="false" title="${PLAIN ? '悬停或点击展开试用弹幕面板；移开鼠标或再点一下立即缩回' : '悬停或点击展开试用特效面板；移开鼠标或再点一下立即缩回'}">${PLAIN ? '试用弹幕' : '试用特效'}</button></div><button type="button" data-dm-toggle>收起</button>`;
  ['click', 'keydown'].forEach((type) => bar.addEventListener(type, (event) => event.stopPropagation()));
  const giftLayer = document.createElement('div');
  giftLayer.className = 'dm-gifts';
  document.body.append(stage, giftLayer, bar);
  // 法宝底图页面打开 4 秒后先取好（live-gifts.js），课上祭出不用等
  setTimeout(() => { if (window.ClassLiveGifts) window.ClassLiveGifts.preload(); }, 4000);
  const stateEl = bar.querySelector('[data-dm-state]');
  const setState = (html) => { stateEl.innerHTML = html; };
  let noteUntil = 0;   // 删除弹幕的结果多显示几秒，不被下一次刷新的条数盖掉
  const loopButton = bar.querySelector('[data-dm-loop]');
  const anonButton = bar.querySelector('[data-dm-anon]');
  const anonymous = () => Boolean(room && room.danmaku_anon);
  const modeSelect = bar.querySelector('[data-dm-mode]');
  const ctrlWrap = bar.querySelector('[data-dm-ctrl]');
  const ctrlBtn = bar.querySelector('[data-dm-ctrl-btn]');
  const ctrlTray = bar.querySelector('[data-dm-tray]');
  let ctrlTimer = 0;
  let ctrlEnterTimer = 0;
  let ctrlOpenedAt = 0;
  let ctrlHoverBlock = false;
  const inRect = (el, x, y, pad = 6, extraBottom = 0) => {
    if (!el || !el.getClientRects().length) return false;
    const r = el.getBoundingClientRect();
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad + extraBottom;
  };
  const setCtrl = (open) => {
    clearTimeout(ctrlTimer);
    clearTimeout(ctrlEnterTimer);
    const wasOpen = ctrlWrap.classList.contains('is-open');
    ctrlWrap.classList.toggle('is-open', open);
    bar.classList.toggle('is-tray-open', open);
    ctrlBtn.setAttribute('aria-expanded', String(open));
    if (open && !wasOpen) {
      ctrlOpenedAt = Date.now();
      window.dispatchEvent(new CustomEvent('cl-dock-pop', { detail: { who: 'dm-ctrl' } }));
    }
  };
  const closeCtrlNow = () => {
    clearTimeout(ctrlTimer);
    clearTimeout(ctrlEnterTimer);
    if (ctrlWrap.classList.contains('is-open')) setCtrl(false);
  };
  const closeCtrlSoon = () => {
    clearTimeout(ctrlTimer);
    ctrlTimer = setTimeout(() => { if (!ctrlWrap.matches(':hover')) setCtrl(false); }, 80);
  };
  ctrlWrap.addEventListener('pointerenter', () => {
    clearTimeout(ctrlTimer);
    clearTimeout(ctrlEnterTimer);
    if (ctrlHoverBlock) return;
    const demoOpen = Boolean(document.querySelector('.dm-demo.is-open'));
    if (demoOpen) {
      ctrlEnterTimer = setTimeout(() => { if (!ctrlHoverBlock && ctrlWrap.matches(':hover')) setCtrl(true); }, 120);
    } else {
      setCtrl(true);
    }
  });
  ctrlWrap.addEventListener('pointerleave', () => {
    clearTimeout(ctrlEnterTimer);
    ctrlHoverBlock = false;
    closeCtrlSoon();
  });
  ctrlBtn.addEventListener('click', () => {
    clearTimeout(ctrlEnterTimer);
    const isOpen = ctrlWrap.classList.contains('is-open');
    if (isOpen && Date.now() - ctrlOpenedAt >= 200) {
      ctrlHoverBlock = true;
      setCtrl(false);
    } else if (!isOpen) {
      ctrlHoverBlock = false;
      setCtrl(true);
    }
  });
  window.addEventListener('cl-dock-pop', (event) => {
    const who = event && event.detail && event.detail.who;
    if (who && who !== 'dm-ctrl' && who !== 'rm-tools-close') closeCtrlNow();
  });
  document.addEventListener('pointermove', (event) => {
    if (!ctrlWrap.classList.contains('is-open')) return;
    const x = event.clientX, y = event.clientY;
    if (!inRect(ctrlBtn, x, y, 6, 4) && !inRect(ctrlTray, x, y, 6, 16)) closeCtrlSoon();
  }, { passive: true });
  document.addEventListener('pointerdown', (event) => {
    if (ctrlWrap.classList.contains('is-open') && !ctrlWrap.contains(event.target)) {
      ctrlHoverBlock = false;
      setCtrl(false);
    }
  }, true);
  document.addEventListener('pointerleave', closeCtrlNow);
  window.addEventListener('blur', closeCtrlNow);

  let room = null;
  let paused = false;
  let looping = store.get('loop') !== 'off';
  let primed = false;
  let cursor = 0;
  const pool = [];              // 可循环播放的弹幕（按发送顺序）
  const inPool = new Set();
  const seen = new Set();       // 已见过的 id（用于判断“新来的”）
  const flying = new Map();     // id → 正在飞的元素
  let cleared = new Set();      // 已清屏的弹幕 id（不再上屏、不再循环），按课堂保存在本机
  let clearedRoom = null;
  const loadCleared = (roomId) => {
    try { return new Set(JSON.parse(store.get(`cleared:${roomId}`) || '[]')); } catch (error) { return new Set(); }
  };
  const saveCleared = () => store.set(`cleared:${clearedRoom}`, JSON.stringify(Array.from(cleared).slice(-800)));
  const laneFree = new Array(LANES).fill(0);

  const modeText = () => (room.danmaku === 'review' ? '审核后上屏' : '直接上屏');
  const dmLabel = bar.querySelector('label');
  const paintPillDot = () => {
    const mode = room ? (room.danmaku || 'off') : '';
    bar.classList.toggle('is-dm-room', Boolean(room));
    bar.classList.toggle('is-dm-direct', mode === 'direct');
    bar.classList.toggle('is-dm-review', mode === 'review');
    if (dmLabel) dmLabel.title = !room ? '弹幕' : mode === 'direct' ? '弹幕：直接上屏（已开启）' : mode === 'review' ? '弹幕：审核后上屏' : '弹幕：已关闭';
  };
  const refreshState = () => {
    paintPillDot();
    if (!room) return;
    if (!modeSelect.matches(':focus')) modeSelect.value = room.danmaku || 'off';
    modeSelect.disabled = false;
    modeSelect.classList.toggle('is-off', room.danmaku === 'off');
    modeSelect.title = `课堂：${room.name}（${room.code}）`;
    anonButton.disabled = false;
    anonButton.textContent = anonymous() ? '匿名：开' : '匿名：关';
    anonButton.setAttribute('aria-pressed', String(anonymous()));
    if (room.danmaku === 'off') setState('学生暂时不能发送');
    else if (Date.now() >= noteUntil) setState(`${pool.length} 条${room.danmaku === 'review' ? '（在工作台审核）' : ''}`);
  };
  const setLoop = (value) => {
    looping = value;
    store.set('loop', value ? 'on' : 'off');
    loopButton.textContent = value ? '循环：开' : '循环：关';
    loopButton.setAttribute('aria-pressed', String(value));
  };
  setLoop(looping);

  // 表情包（2026-11-21，live-stickers.js）：整条弹幕就是一个表情记号时画成一张大图；夹在文字里的记号画成一个字高的小图
  const Stickers = window.ClassLive.stickers || null;
  const launch = (doc, isNew) => {
    const id = String(doc.id);
    if (paused || flying.has(id)) return false;
    const now = Date.now();
    const tag = tagOf(doc);
    const sticker = Stickers && !tag ? Stickers.only(doc.text) : null;
    // 大表情比一行字高，会从弹幕条里探出来：不走最上、最下两条轨道（免得被舞台边缘切掉），上下相邻的轨道稍后再进弹幕
    let lane = sticker ? 1 : 0;
    const lastLane = sticker ? LANES - 2 : LANES - 1;
    for (let i = lane + 1; i <= lastLane; i += 1) if (laneFree[i] < laneFree[lane]) lane = i;
    // 所有轨道都还没空出来时，循环播放先等一等（新弹幕仍然排队上屏）
    if (!isNew && laneFree[lane] > now + 400) return false;
    const delay = Math.max(0, laneFree[lane] - now);
    laneFree[lane] = Math.max(now, laneFree[lane]) + 2200;
    if (sticker) [lane - 1, lane + 1].forEach((i) => { laneFree[i] = Math.max(laneFree[i], now + delay + 1500); });
    const item = document.createElement('div');
    item.className = isNew ? 'dm-item is-new' : 'dm-item';
    // 修为境界：姓名前的称号随姓名一起显示或隐藏，姓名颜色与称号一致；弹幕字色随境界（匿名时也有）
    const realm = realmFor(doc);
    const level = realm ? realm.realm : 0;
    const name = document.createElement('span');
    name.className = `dm-name is-r${level}`;
    name.hidden = anonymous();   // 匿名时姓名不显示；随时关闭匿名，正在飞的弹幕也能立刻补上姓名
    const title = document.createElement('span');
    title.className = `dm-title is-r${level}`;
    title.textContent = realm ? realmName(level) : '';
    if (realm) title.dataset.realm = '1';
    title.hidden = anonymous() || !realm;
    // 弹幕字色：发送人自选（每升一个境界多两种，境界不够的选择不算）；大红字配深色底，免得和新弹幕的砖红底撞色
    const color = window.ClassLive.colorFor ? window.ClassLive.colorFor(level, doc.color) : null;
    if (level >= 2) item.classList.add(`is-r${level}`);   // 框里的内圈：结丹金线、元婴紫晶辉光、化神七彩边框
    if (color && color.id === 'dahong') item.classList.add('is-dahong');
    const body = (text) => {
      const span = document.createElement('span');
      span.className = 'dm-text';
      if (color && color.flow) { span.classList.add('dm-flowtext'); span.style.backgroundImage = color.flow; }
      else if (color && color.gem) { span.classList.add('dm-gemtext'); span.style.setProperty('--dm-gem', color.gem); if (color.glow) span.style.setProperty('--dm-gem-glow', color.glow); }
      else if (color) span.style.color = color.value;
      if (Stickers) Stickers.fill(span, text, 'dm-stk-in'); else span.textContent = text;
      return span;
    };
    if (tag) {
      name.textContent = doc.name;
      const link = document.createElement('span');
      link.className = 'dm-link';
      link.textContent = tag.link;
      if (tag.side) item.append(sideBadge(tag.side));
      item.append(title, name, link, body(`：${tag.text}`));
    } else if (sticker) {
      item.classList.add('is-sticker');
      name.textContent = `${doc.name}：`;
      const span = document.createElement('span');
      span.className = 'dm-text';
      span.appendChild(Stickers.img(sticker.key, 0, 'dm-stk'));
      item.append(title, name, span);
    } else {
      name.textContent = `${doc.name}：`;
      item.append(title, name, body(doc.text));
    }
    const badge = document.createElement('span');
    badge.className = 'dm-liked';
    badge.innerHTML = '师<br>赞';
    paintSect(item, doc);
    item.dataset.dmId = id;
    if (doc.demoLiked) item.dataset.demoLiked = '1';   // 试用弹幕的朱印只在本机，后台点赞刷新（markLiked）不清掉
    item.classList.toggle('is-liked', liked.has(id) || Boolean(doc.demoLiked));
    if (doc.demo) item.append(badge); else item.append(badge, hoverTools(doc, item));
    item.style.top = `calc(${lane * (100 / LANES)}% + 12px)`;   // 上面留 12px：最上一行的师赞朱印不被切掉
    item.style.setProperty('--dm-duration', `${10 + Math.min(doc.text.length + String(doc.name).length, 50) / 8}s`);
    item.style.animationDelay = `${delay}ms`;
    item.addEventListener('animationend', (event) => {   // 只认飞行动画结束（朱印、辉边等子动画的结束事件会冒泡上来）
      if (event.target !== item || event.animationName !== 'dm-fly') return;
      item.remove();
      flying.delete(id);
    });
    flying.set(id, item);
    stage.appendChild(item);
    if (doc.demoLiked) setTimeout(() => burst(item), delay + 900);
    return true;
  };

  // ---------- 修为境界与法宝 ----------
  const REALMS = window.ClassLive.REALMS || [];
  const GIFT = new Map((window.ClassLive.GIFTS || []).map((gift) => [gift.id, gift]));
  const sidKey = (sid) => String(sid == null ? '' : sid).replace(/\s+/g, '').toUpperCase();
  const isoDayOf = (value) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date(Date.parse(String(value).replace(/(\.\d{3})\d+/, '$1')) || 0));
  let realmMap = new Map();
  // 学生版测试页的“王不凡”（学号 WBF0001，不在点名册上；10-22 以前叫“韩天尊”HTZ0001）按化神显示；研究生课不显示境界
  const realmFor = (doc) => (PLAIN ? null : doc.demo ? { realm: doc.demoRealm, stage: 1 } : ['WBF0001', 'HTZ0001'].includes(sidKey(doc.sid)) ? { realm: 4, stage: 2 } : realmMap.get(sidKey(doc.sid)) || null);
  const realmName = (level) => (REALMS[level] ? REALMS[level].name : '');
  // 宗门（2026-11-18）：本班同学拜入的宗门读 ck_sect_members（老师账号可读，每分钟一次）；宗主与后台 ck_sect_leaders() 同一规则——
  //   本课程每个宗门一位：在读班级（班级还在、近 200 天开过课堂）的弟子里，元婴以上（realm ≥ 3）修为最高者，同分先拜入者、再按学号。
  //   学生版测试页的王不凡按测试页替他选的宗门（记在这台电脑上），不算宗主
  const SECT_LIST = (window.ClassLive.SECTS || []);
  const SECTS = new Map(SECT_LIST.map((sect) => [sect.key, sect]));
  const timeOf = (value) => Date.parse(String(value || '').replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1')) || 0;
  const hexA = (hex, alpha) => { const n = parseInt(String(hex).replace('#', ''), 16) || 0; return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`; };
  // 弹幕上的宗门色（2026-11-19 用户：“各个宗门的弹幕框的颜色效果不够明显，比如星澜宫用蓝色，玄月宗用紫色，枫霞谷用橙黄色，灵犀山用绿色。
  // 未加入宗门的还是灰色”）：投屏是暗底，边框、外晕和宗门徽章用亮色 color／glow；弹幕墙是白底，边框用深一档的 deep、底色是 color 调淡的 tint。
  // 只用在弹幕上，选宗门、宗门榜等处的宗门色不变；没入宗门的（含散修）照旧灰底、不加框
  const DM_SECT_TONES = {
    xinglan: { color: '#3d8bff', glow: '#a9cdff', deep: '#1f63d6' },   // 星澜宫：蓝
    xuanyue: { color: '#b06bff', glow: '#ddc2ff', deep: '#7a35d6' },   // 玄月宗：紫
    fengxia: { color: '#ffaa1c', glow: '#ffdc8f', deep: '#c47400' },   // 枫霞谷：橙黄
    lingxi: { color: '#2ecc71', glow: '#a6f0c4', deep: '#178a4a' },    // 灵犀山：绿
  };
  const toneOf = (sect) => DM_SECT_TONES[sect.key] || { color: sect.color, glow: sect.glow, deep: sect.color };
  // 白底上调淡的不透明颜色（宗主弹幕框的流光边框在底色下面，底色不能透明）
  const tintOf = (hex, p) => { const n = parseInt(String(hex).replace('#', ''), 16) || 0; const mix = (c) => Math.round(255 + (c - 255) * p);
    return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`; };
  // 深一档的不透明颜色（宗门外圈外沿的细边）
  const shadeOf = (hex, k) => { const n = parseInt(String(hex).replace('#', ''), 16) || 0; return `rgb(${Math.round(((n >> 16) & 255) * k)}, ${Math.round(((n >> 8) & 255) * k)}, ${Math.round((n & 255) * k)})`; };
  let sectMap = new Map(), lordSet = new Set(), sectSig = '', activeClasses = null, activeAt = 0;
  // 宗主（2026-11-22 起每周一推选、连任最多两周，由后台定）：读后台定好的本周宗主（ck_sect_leader_list，10 分钟读一次）；
  //   后台还没更新到有这个函数时，照原来的规则在本页算（本宗在读弟子里元婴以上、修为最高）
  let lordRows = null, lordAt = 0, lordLegacy = false;
  async function loadSects() {
    if (PLAIN || !room || !SECTS.size) return;
    try {
      const classId = Number(room.class_id) || 0, now = Date.now();
      if (!lordAt || now - lordAt > 600000) {
        try {
          const value = await backend.rpc('ck_sect_leader_list', { p_course: config.course });
          const data = (Array.isArray(value) ? value[0] : value) || {};
          lordRows = Array.isArray(data.leaders) ? data.leaders : null;
          lordLegacy = !lordRows;
        } catch (error) { lordRows = null; lordLegacy = true; }
        lordAt = now;
      }
      if (lordLegacy && (!activeClasses || now - activeAt > 600000)) {   // 在读班级 10 分钟查一次（只有旧后台才用得到）
        const [classes, rooms] = await Promise.all([backend.fetchAll('classes', { course: config.course }), backend.fetchAll('classrooms', { course: config.course })]);
        const exists = new Set(classes.map((row) => Number(row.id)));
        activeClasses = new Set(rooms.filter((row) => exists.has(Number(row.class_id)) && timeOf(row.created_at) > now - 200 * 86400000).map((row) => Number(row.class_id)));
        activeAt = now;
      }
      const rows = await backend.fetchAll('sectmembers', { course: config.course });
      const nextMap = new Map(rows.filter((row) => (Number(row.class_id) || 0) === classId && SECTS.has(row.sect)).map((row) => [sidKey(row.sid), row.sect]));
      const nextLords = new Set();
      if (!lordLegacy) (lordRows || []).forEach((row) => { if ((Number(row.class_id) || 0) === classId && SECTS.has(row.sect)) nextLords.add(sidKey(row.sid)); });
      else SECTS.forEach((sect, key) => {
        const top = rows.filter((row) => row.sect === key && activeClasses.has(Number(row.class_id)))
          .sort((a, b) => Number(b.points) - Number(a.points) || timeOf(a.joined_at) - timeOf(b.joined_at) || (String(a.sid) < String(b.sid) ? -1 : String(a.sid) > String(b.sid) ? 1 : 0))[0];
        if (top && (Number(top.class_id) || 0) === classId) nextLords.add(sidKey(top.sid));
      });
      sectMap = nextMap;
      lordSet = nextLords;
      const sig = JSON.stringify([[...nextMap], [...nextLords]]);
      if (sig !== sectSig) { sectSig = sig; wallShown.clear(); renderWalls(wallRows); }   // 弹幕墙按新的宗门重画
    } catch (error) { /* 读不到宗门（例如还没有宗门数据表）时不加框 */ }
  }
  const previewSect = () => { try { return localStorage.getItem(`lingtian-preview-sect:${config.course}`) || ''; } catch (error) { return ''; } };
  const sectFor = (doc) => {
    if (PLAIN) return null;
    if (doc.demo) return doc.demoSect && SECTS.has(doc.demoSect) ? { sect: SECTS.get(doc.demoSect), lord: Boolean(doc.demoLord) } : null;
    const sid = sidKey(doc.sid);
    const key = ['WBF0001', 'HTZ0001'].includes(sid) ? previewSect() : sectMap.get(sid);
    return key && SECTS.has(key) ? { sect: SECTS.get(key), lord: lordSet.has(sid) } : null;
  };
  const paintSect = (el, doc) => {
    const info = sectFor(doc);
    el.classList.toggle('has-sect', Boolean(info));
    el.classList.toggle('is-lord', Boolean(info && info.lord));
    el.querySelectorAll(':scope > .dm-lord-star, :scope > .dm-sect-mark').forEach((node) => node.remove());
    if (!info) return;
    if (info.lord) ['is-a', 'is-b'].forEach((spot) => { const star = document.createElement('i'); star.className = `dm-lord-star ${spot}`; star.textContent = '✦'; star.setAttribute('aria-hidden', 'true'); el.append(star); });
    const tone = toneOf(info.sect);
    el.style.setProperty('--dm-sc', tone.color);
    el.style.setProperty('--dm-sg', hexA(tone.glow, 0.9));
    el.style.setProperty('--dm-sa', hexA(tone.color, 0.3));
    el.style.setProperty('--dm-sd', tone.deep);
    el.style.setProperty('--dm-st', tintOf(tone.color, 0.13));
    el.style.setProperty('--dm-sk', shadeOf(tone.color, 0.5));
    // 宗门徽章（枫、月、犀、星）：颜色之外再用字认宗门（色弱的同学、黑白打印也分得清）
    const mark = document.createElement('i');
    mark.className = 'dm-sect-mark';
    mark.textContent = info.sect.mark || String(info.sect.name || '').slice(0, 1);
    mark.title = info.sect.name || '';
    el.prepend(mark);
  };
  // 境界每 20 秒读一次；课上老师结算后，有人境界提升就在页面最上方正中恭喜（见 congratulate）
  let realmClass = null;   // 上一次读到的境界属于哪个班（换了班级不算提升）
  async function loadRealms() {
    if (PLAIN || !room) return;
    try {
      const rows = await backend.fetchAll('realms', { course: config.course });
      const classId = Number(room.class_id) || 0;
      const next = new Map(rows.filter((row) => (Number(row.class_id) || 0) === classId)
        .map((row) => [sidKey(row.sid), { realm: Number(row.realm) || 0, stage: Number(row.stage) || 0, name: row.name || '' }]));
      if (realmClass === classId) {
        const ups = [];
        next.forEach((value, sid) => { if (value.realm > ((realmMap.get(sid) || {}).realm || 0)) ups.push(value); });
        if (ups.length) congratulate(ups);
      }
      realmMap = next;
      realmClass = classId;
      checkAscend(next, classId);
    } catch (error) {
      realmMap = new Map();   // 还没有修为境界数据表时不显示称号
    }
  }
  // 境界突破画面（2026-11-11 用户：“学生突破元婴的话在课堂页面和学生自己的页面会有类似于祭出法宝的动画……和祝福语。只要在该台设备没出现过，
  //   无论是课堂页面还是学生页面，下次登陆的时候都会在各自的页面出现一次。”）：本班达到元婴（化神）的同学，这台电脑的投屏上还没放过的，
  //   打开投屏页（或课上老师结算后读到新境界）时放一遍；同一境界几位同学一起放一次（画面在 live-ascend.js）。匿名时不显示姓名
  function checkAscend(map, classId) {
    if (!window.ClassLiveAscend) return;
    const key = `classlive-ascend:screen:${config.course}:${classId}`;
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (error) { seen = {}; }
    const due = { 3: [], 4: [] };
    map.forEach((value, sid) => {
      const level = value.realm >= 4 ? 4 : value.realm >= 3 ? 3 : 0;
      if (level && !(Number(seen[sid]) >= level)) { due[level].push(value.name || sid); seen[sid] = level; }
    });
    if (!due[3].length && !due[4].length) return;
    try { localStorage.setItem(key, JSON.stringify(seen)); } catch (error) { /* 存不下时下次再放 */ }
    [4, 3].filter((level) => due[level].length).forEach((level) => {
      window.ClassLiveAscend.play({ level, names: anonymous() ? [] : due[level], fit: 'wide' });
    });
  }
  // 恭喜突破：页面最上方正中一行固定弹幕，显示 3 秒；又有新的境界提升就直接换成新的（匿名时不显示姓名）
  const cheer = document.createElement('div');
  cheer.className = 'dm-cheer';
  cheer.setAttribute('role', 'status');
  cheer.hidden = true;
  document.body.appendChild(cheer);
  let cheerTimer = 0;
  function congratulate(ups) {
    const top = ups.slice().sort((a, b) => b.realm - a.realm)[0];
    const chip = (level) => `<span class="dm-title is-r${level}">${esc(realmName(level))}</span>`;
    let line;
    if (ups.length === 1) {
      line = `恭喜 ${anonymous() ? '一位同学' : `<b>${esc(top.name)}</b>`} 突破至 ${chip(top.realm)} 境界！`;
    } else if (anonymous()) {
      line = `恭喜 ${ups.length} 位同学突破境界！最高至 ${chip(top.realm)}`;
    } else {
      const names = ups.slice(0, 3).map((up) => `<b>${esc(up.name)}</b>${chip(up.realm)}`).join('、');
      line = `恭喜 ${names}${ups.length > 3 ? ` 等 ${ups.length} 位同学` : ''} 突破境界！`;
    }
    cheer.innerHTML = line;
    cheer.hidden = false;
    cheer.classList.remove('is-on');
    void cheer.offsetWidth;
    cheer.classList.add('is-on');
    clearTimeout(cheerTimer);
    cheerTimer = setTimeout(() => { cheer.hidden = true; cheer.classList.remove('is-on'); }, 3000);
  }
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 法宝画面在 live-gifts.js（与学生页共用）；这里只决定名牌上的境界与名字
  async function launchGift(doc) {
    const gift = GIFT.get(doc.gift);
    if (!gift || paused || !window.ClassLiveGifts) return;
    const realm = realmFor(doc);
    const name = realmName(realm ? realm.realm : gift.level);
    window.ClassLiveGifts.play({ gift, sealName: name, who: `${anonymous() ? `一位${name}修士` : doc.name}　${gift.verb || '祭出'}`, layer: giftLayer });
  }



  // ---------- 试用特效：只在本机播放，不写入弹幕记录、不计修为 ----------
  const DEMO_COLORS = window.ClassLive.COLORS || [];
  const demo = document.createElement('div');
  demo.className = 'dm-demo';
  demo.hidden = true;
  demo.setAttribute('data-ix', '');
  demo.setAttribute('role', 'dialog');
  demo.setAttribute('aria-label', PLAIN ? '试用弹幕与表情' : '试用境界、宗门特效与法宝');
  ['click', 'keydown', 'keyup', 'pointerdown', 'mousedown', 'wheel'].forEach((type) => demo.addEventListener(type, (event) => event.stopPropagation()));
  const demoState = { level: PLAIN ? 0 : 3, color: {}, sect: '' };
  let demoSeq = 0;
  const DEMO_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  demo.innerHTML = PLAIN
    ? `<header class="dm-demo-head"><div class="dm-demo-title"><h4>试用弹幕</h4><span class="dm-demo-badge" title="只在这台电脑的投屏上播放，不写入记录，学生看不到">仅本机演示</span></div>
      <nav class="dm-demo-tabs" role="tablist" aria-label="试用分类">
        <button type="button" class="dm-demo-tab" role="tab" data-demo-tab="barrage" aria-selected="true">弹幕</button>
        ${Stickers ? '<button type="button" class="dm-demo-tab" role="tab" data-demo-tab="stickers" aria-selected="false">表情</button>' : ''}
      </nav>
      <button type="button" class="dm-demo-x" data-demo-close aria-label="关闭" title="关闭">${DEMO_X}</button></header>
    <section class="dm-demo-group is-tab-on" data-demo-pane="barrage" role="tabpanel" aria-label="弹幕">
      <div class="dm-demo-row dm-demo-send"><b>内容</b><span class="dm-demo-field" data-demo-field><input type="text" maxlength="40" value="风险与收益相匹配，信息披露要充分" data-demo-text aria-label="试用弹幕内容"></span>
        <button type="button" class="dm-demo-btn is-main" data-demo-send>发送</button>
        <label class="dm-demo-check"><input type="checkbox" data-demo-liked><span>师赞</span></label></div>
    </section>
    ${Stickers ? `<section class="dm-demo-group" data-demo-pane="stickers" role="tabpanel" aria-label="表情"><div class="dm-demo-row"><b>表情</b><button type="button" class="dm-demo-btn" data-demo-stickers="6">试发 6 个表情</button><p class="dm-demo-hint">学生在“发弹幕”旁边的“表情”里发。</p></div></section>` : ''}`
    : `<header class="dm-demo-head"><div class="dm-demo-title"><h4>试用特效</h4><span class="dm-demo-badge" title="只在这台电脑的投屏上播放，不写入记录、不计修为，学生看不到">仅本机演示</span></div>
      <nav class="dm-demo-tabs" role="tablist" aria-label="特效分类">
        <button type="button" class="dm-demo-tab" role="tab" data-demo-tab="barrage" aria-selected="true">弹幕特效</button>
        <button type="button" class="dm-demo-tab" role="tab" data-demo-tab="stage" aria-selected="false">突破 · 法宝 · 灵宠</button>
        ${Stickers ? '<button type="button" class="dm-demo-tab" role="tab" data-demo-tab="stickers" aria-selected="false">表情</button>' : ''}
      </nav>
      <button type="button" class="dm-demo-x" data-demo-close aria-label="关闭" title="关闭">${DEMO_X}</button></header>
    <section class="dm-demo-group is-tab-on" data-demo-pane="barrage" role="tabpanel" aria-label="弹幕特效">
      <div class="dm-demo-row" data-demo-realms><b>境界</b>${REALMS.map((realm) => `<button type="button" class="dm-title is-r${realm.level}" data-demo-level="${realm.level}">${esc(realm.name)}</button>`).join('')}<span class="dm-demo-colors" data-demo-colors><i>字色</i></span></div>
      <div class="dm-demo-row dm-demo-sects" data-demo-sects><b>宗门</b><button type="button" class="dm-demo-btn" data-demo-sect="">不入宗门</button>${SECT_LIST.map((sect) => `<button type="button" class="dm-demo-btn" data-demo-sect="${esc(sect.key)}" style="--dm-sc:${esc(toneOf(sect).color)}">${esc(sect.name)}</button>`).join('')}
        <label class="dm-demo-check"><input type="checkbox" data-demo-lord><span>宗主（炫彩）</span></label></div>
      <div class="dm-demo-row dm-demo-send"><b>内容</b><span class="dm-demo-field" data-demo-field><input type="text" maxlength="40" value="发展为了人民，发展依靠人民" data-demo-text aria-label="试用弹幕内容"></span>
        <button type="button" class="dm-demo-btn is-main" data-demo-send>发送</button>
        <label class="dm-demo-check"><input type="checkbox" data-demo-liked><span>师赞</span></label>
        <span class="dm-batch"><button type="button" class="dm-demo-btn dm-batch-btn" aria-haspopup="true">连放</button>
          <span class="dm-batch-pop" role="group" aria-label="连放演示"><button type="button" class="dm-demo-btn" data-demo-all>一键演示五个境界</button><button type="button" class="dm-demo-btn" data-demo-sectall>一键演示四大宗门</button></span></span></div>
    </section>
    <section class="dm-demo-group" data-demo-pane="stage" role="tabpanel" aria-label="画面">
      <div class="dm-demo-row"><b>突破</b><button type="button" class="dm-demo-btn" data-demo-ascend="3">突破元婴</button><button type="button" class="dm-demo-btn" data-demo-ascend="4">突破化神</button></div>
      <div class="dm-demo-row" data-demo-gifts><b>法宝</b>${Array.from(GIFT.values()).map((gift) => `<button type="button" class="dm-demo-btn" data-demo-gift="${esc(gift.id)}">${esc(gift.name)}<small>${esc(realmName(gift.level))}</small></button>`).join('')}</div>
    </section>
    ${Stickers ? `<section class="dm-demo-group" data-demo-pane="stickers" role="tabpanel" aria-label="表情"><div class="dm-demo-row"><b>表情</b><button type="button" class="dm-demo-btn" data-demo-stickers="6">试发 6 个表情</button>${(Stickers.sets || [{ id: '', name: '整套' }]).map((set) => `<button type="button" class="dm-demo-btn" data-demo-stickers="set:${set.id}">${set.name} ${Stickers.list.filter((s) => !set.id || s.set === set.id).length} 个过一遍</button>`).join('')}<p class="dm-demo-hint">学生在“发弹幕”旁边的“表情”里发。</p></div></section>` : ''}`;
  document.body.appendChild(demo);
  const demoText = demo.querySelector('[data-demo-text]');
  function paintDemo() {
    if (PLAIN) return;
    demo.querySelectorAll('[data-demo-level]').forEach((button) => button.setAttribute('aria-pressed', String(Number(button.dataset.demoLevel) === demoState.level)));
    demo.querySelectorAll('[data-demo-sect]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.demoSect === demoState.sect)));
    const lordBox = demo.querySelector('[data-demo-lord]');
    lordBox.disabled = !demoState.sect;
    if (!demoState.sect) lordBox.checked = false;
    // 内容框：与学生面板的输入框一样，随境界换边框流光，选了字色就预览字色
    const field = demo.querySelector('[data-demo-field]');
    const chosen = window.ClassLive.colorFor(demoState.level, demoState.color[demoState.level]);
    field.className = `dm-demo-field is-r${demoState.level}${chosen ? ' has-color' : ''}${chosen && chosen.flow ? ' has-flow' : ''}${chosen && chosen.gem ? ' has-gem' : ''}`;
    field.style.setProperty('--dm-color', chosen && chosen.value ? chosen.value : '#e3cfff');
    field.style.setProperty('--dm-flow', chosen && chosen.flow ? chosen.flow : 'none');
    field.style.setProperty('--dm-gem', chosen && chosen.gem ? chosen.gem : 'none');
    const box = demo.querySelector('[data-demo-colors]');
    box.querySelectorAll('button, em').forEach((el) => el.remove());
    const open = DEMO_COLORS.filter((color) => demoState.level >= color.level);
    if (!open.length) {
      const note = document.createElement('em');
      note.textContent = '这个境界还没有可选的字色';
      box.appendChild(note);
      return;
    }
    const current = window.ClassLive.colorFor(demoState.level, demoState.color[demoState.level]);
    open.forEach((color) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.demoColor = color.id;
      button.style.background = color.gem || color.flow || color.value;
      button.title = color.name;
      button.setAttribute('aria-label', `字色：${color.name}`);
      button.setAttribute('aria-pressed', String(Boolean(current && current.id === color.id)));
      box.appendChild(button);
    });
  }
  const sendDemo = (level, text, colorId, likedSeal, sect = demoState.sect, lord = Boolean(demoState.sect) && Boolean(demo.querySelector('[data-demo-lord]') && demo.querySelector('[data-demo-lord]').checked)) => {
    demoSeq += 1;
    launch({ id: `demo-${demoSeq}`, demo: true, demoRealm: level, demoLiked: likedSeal, demoSect: sect || '', demoLord: Boolean(sect && lord), name: '示例同学', sid: 'DEMO', text, color: colorId || null }, true);
  };
  demo.addEventListener('click', (event) => {
    const tabButton = event.target.closest('[data-demo-tab]');
    if (tabButton) {
      const target = tabButton.dataset.demoTab;
      demo.querySelectorAll('[data-demo-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.demoTab === target)));
      demo.querySelectorAll('[data-demo-pane]').forEach((p) => p.classList.toggle('is-tab-on', p.dataset.demoPane === target));
      placeDemo();
      return;
    }
    const levelButton = event.target.closest('[data-demo-level]');
    const colorButton = event.target.closest('[data-demo-color]');
    const giftButton = event.target.closest('[data-demo-gift]');
    const ascendButton = event.target.closest('[data-demo-ascend]');
    if (event.target.closest('[data-demo-close]')) { toggleDemo(false); return; }
    if (ascendButton && window.ClassLiveAscend) {
      // 突破画面（live-ascend.js）：播放时柔和淡出让位，播完再淡回
      demo.classList.add('is-yielding');
      window.ClassLiveAscend.play({ level: Number(ascendButton.dataset.demoAscend), names: ['示例同学'], fit: 'wide' }).then(() => { demo.classList.remove('is-yielding'); });
      return;
    }
    if (levelButton) { demoState.level = Number(levelButton.dataset.demoLevel); paintDemo(); return; }
    const sectButton = event.target.closest('[data-demo-sect]');
    if (sectButton) { demoState.sect = sectButton.dataset.demoSect; paintDemo(); return; }
    if (event.target.closest('[data-demo-sectall]')) {
      // 四大宗门各发两条：弟子（筑基，宗门色外框）、宗主（元婴，炫彩流光）
      const lines = [];
      SECT_LIST.forEach((sect) => {
        lines.push([1, `${sect.name}弟子 · 弹幕框外一圈${sect.name}的宗门色`, sect.key, false]);
        lines.push([3, `${sect.name}宗主 · 炫彩流光`, sect.key, true]);
      });
      lines.forEach(([level, text, key, lord], i) => setTimeout(() => sendDemo(level, text, null, false, key, lord), i * 600));
      return;
    }
    if (colorButton) { demoState.color[demoState.level] = colorButton.dataset.demoColor; paintDemo(); return; }
    const stickerButton = event.target.closest('[data-demo-stickers]');
    if (stickerButton && Stickers) {
      // 表情包（live-stickers.js）：试发几个，或整套按顺序过一遍（每个隔 0.9 秒，轨道不够时自己排队）
      // 2026-11-30 两套表情：“修仙小道友 20 个过一遍”“小道友上大学 24 个过一遍”各一个按钮（set:套名）；试发 6 个从两套里随便挑
      const all = Stickers.list.slice();
      const want = stickerButton.dataset.demoStickers;
      const pick = want.startsWith('set:') ? all.filter((s) => !want.slice(4) || s.set === want.slice(4)) : want === 'all' ? all : all.sort(() => Math.random() - 0.5).slice(0, 6);
      pick.forEach((sticker, i) => setTimeout(() => sendDemo(demoState.level, Stickers.token(sticker.key), null, false), i * 900));
      return;
    }
    if (event.target.closest('[data-demo-send]')) {
      sendDemo(demoState.level, demoText.value.trim() || '试用弹幕', demoState.color[demoState.level], demo.querySelector('[data-demo-liked]').checked);
      return;
    }
    if (event.target.closest('[data-demo-all]')) {
      // 每个境界用本境界解锁的两种字色各发一条（炼气霜白、月银 … 化神流金、七彩），文字说明这一境的特色
      const looks = ['素石称号', '青玉称号', '金丹称号、框里金线', '紫晶辉光、宝光字', '七彩流光边框'];
      const lines = [];
      REALMS.forEach((realm) => DEMO_COLORS.filter((color) => color.level === realm.level).forEach((color) => {
        lines.push([realm.level, `${color.name}字 · ${realm.name}${realm.level ? '解锁' : '起步可选'}（${looks[realm.level] || realm.name}）`, color.id]);
      }));
      lines.forEach(([level, text, colorId], i) => setTimeout(() => sendDemo(level, text, colorId, false), i * 600));
      return;
    }
    if (giftButton) {
      const gift = GIFT.get(giftButton.dataset.demoGift);
      if (!gift) return;
      launchGift({ gift: gift.id, demo: true, demoRealm: gift.level, name: '示例同学', sid: 'DEMO' });
      // 法宝画面播放时柔和淡出让位，播完再淡回
      demo.classList.add('is-yielding');
      clearTimeout(demo.showTimer);
      demo.showTimer = setTimeout(() => { demo.classList.remove('is-yielding'); }, (window.ClassLiveGifts ? window.ClassLiveGifts.GIFT_MS : 3200) + 200);
    }
  });
  demoText.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); demo.querySelector('[data-demo-send]').click(); } });
  const demoToggle = bar.querySelector('[data-dm-demo]');
  let demoCloseTimer = 0;
  let demoLeaveTimer = 0;
  let demoOpenedAt = 0;
  let demoHoverBlock = false;
  let demoKeepUntilEnter = false;
  let demoTransitUntil = 0;
  function toggleDemo(open) {
    clearTimeout(demoCloseTimer);
    clearTimeout(demoLeaveTimer);
    const wasOpen = !demo.hidden && demo.classList.contains('is-open');
    demoToggle.setAttribute('aria-expanded', String(open));
    if (open) {
      demo.classList.remove('is-yielding');
      demo.hidden = false;
      paintDemo();
      placeDemo();
      void demo.offsetWidth;
      demo.classList.add('is-open');
      if (!wasOpen) {
        demoOpenedAt = Date.now();
        window.dispatchEvent(new CustomEvent('cl-dock-pop', { detail: { who: 'dm-demo' } }));
      }
      if (paused) bar.querySelector('[data-dm-pause]').click();
    } else {
      demoKeepUntilEnter = false;
      demoTransitUntil = 0;
      demo.classList.remove('is-open', 'is-yielding');
      if (document.activeElement && (demo.contains(document.activeElement) || document.activeElement === demoToggle)) document.activeElement.blur();
      demoCloseTimer = setTimeout(() => { demo.hidden = true; }, 210);
    }
  }
  const closeDemoSoon = (delay = 85) => {
    clearTimeout(demoLeaveTimer);
    if (demoKeepUntilEnter || demo.classList.contains('is-yielding') || document.activeElement === demoText) return;
    demoLeaveTimer = setTimeout(() => {
      if (!demoKeepUntilEnter && !demo.matches(':hover') && document.activeElement !== demoText && !demoToggle.matches(':hover')) toggleDemo(false);
    }, delay);
  };
  demoToggle.addEventListener('pointerenter', () => {
    clearTimeout(demoLeaveTimer);
    demoTransitUntil = 0;
    if (!demoHoverBlock && (demo.hidden || !demo.classList.contains('is-open'))) toggleDemo(true);
  });
  demoToggle.addEventListener('pointerleave', (event) => {
    demoHoverBlock = false;
    const tr = demoToggle.getBoundingClientRect();
    const goingUp = !demo.hidden && demo.classList.contains('is-open') && event.clientY <= tr.top + 4 && event.clientX >= tr.left - 24 && event.clientX <= tr.right + 24;
    if (goingUp) {
      demoTransitUntil = Date.now() + 320;
      closeDemoSoon(320);
    } else {
      demoTransitUntil = 0;
      closeDemoSoon(85);
    }
  });
  demo.addEventListener('pointerenter', () => {
    demoKeepUntilEnter = false;
    demoTransitUntil = 0;
    clearTimeout(demoLeaveTimer);
  });
  demo.addEventListener('pointerleave', () => {
    demoTransitUntil = 0;
    closeDemoSoon(85);
  });
  demoText.addEventListener('blur', () => {
    if (!demo.hidden && demo.classList.contains('is-open') && !demo.matches(':hover') && !demoToggle.matches(':hover')) closeDemoSoon(60);
  });
  window.addEventListener('cl-dock-pop', (event) => {
    const who = event && event.detail && event.detail.who;
    if (who && who !== 'dm-demo' && who !== 'rm-tools-close' && !demo.hidden && demo.classList.contains('is-open')) toggleDemo(false);
  });
  document.addEventListener('pointermove', (event) => {
    if (demo.hidden || !demo.classList.contains('is-open')) return;
    if (demoKeepUntilEnter || demo.classList.contains('is-yielding') || document.activeElement === demoText) return;
    const x = event.clientX, y = event.clientY;
    if (inRect(demo, x, y, 6, 16) || inRect(demoToggle, x, y, 6, 4)) {
      clearTimeout(demoLeaveTimer);
      return;
    }
    if (Date.now() < demoTransitUntil) {
      const dr = demo.getBoundingClientRect();
      const tr = demoToggle.getBoundingClientRect();
      const inCorridor = x >= Math.min(dr.left, tr.left) - 10 && x <= Math.max(dr.right, tr.right) + 10 && y >= dr.bottom - 4 && y <= tr.top + 8;
      if (inCorridor) return;
      demoTransitUntil = 0;
    }
    closeDemoSoon(80);
  }, { passive: true });
  document.addEventListener('pointerdown', (event) => {
    if (!demo.hidden && demo.classList.contains('is-open') && !demo.contains(event.target) && !demoToggle.contains(event.target)) {
      demoHoverBlock = false;
      toggleDemo(false);
    }
  }, true);
  document.addEventListener('pointerleave', () => { if (!demo.hidden && demo.classList.contains('is-open')) toggleDemo(false); });
  window.addEventListener('blur', () => { if (!demo.hidden && demo.classList.contains('is-open')) toggleDemo(false); });
  // 位置跟着字号走（投屏字号放大后页码、控件条都变大，写死的 108px、64px 会叠在一起）：
  // 弹幕条放在左下角页码（.page-counter／.page-progress）的右边；试用面板放在弹幕条上方，左边与弹幕条对齐，
  // 和右下角的课堂控件条（.rm-bar）左右有重叠时，再抬到控件条上方
  function placeBar() {
    // 2026-11-22 起两条控件由 live-room.js 一起排在左下角页码的上面（html.cl-has-dock，左边用 --dock-left）：这里不再单独把弹幕条放到页码右边
    if (document.documentElement.classList.contains('cl-has-dock')) {
      ['left', 'maxWidth'].forEach((key) => { bar.style[key] = ''; demo.style[key] = ''; });
      return;
    }
    let left = 108;
    document.querySelectorAll('.page-counter, .page-progress').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width && getComputedStyle(el).position === 'fixed' && r.left < innerWidth / 2 && r.bottom > innerHeight - 140) left = Math.max(left, Math.ceil(r.right) + 12);
    });
    bar.style.left = `${left}px`;
    bar.style.maxWidth = `calc(100vw - ${left + 22}px)`;
    demo.style.left = `${left}px`;
    demo.style.maxWidth = `calc(100vw - ${left + 22}px)`;
  }
  function placeDemo() {
    if (demo.hidden) return;
    let bottom = Math.max(64, Math.ceil(innerHeight - bar.getBoundingClientRect().top) + 10);
    demo.style.bottom = `${bottom}px`;
    const room = document.querySelector('.rm-bar');
    if (room && room.getBoundingClientRect().width) {
      const a = demo.getBoundingClientRect(), b = room.getBoundingClientRect();
      if (a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom) bottom = Math.max(bottom, Math.ceil(innerHeight - b.top) + 10);
    }
    demo.style.bottom = `${bottom}px`;
    demo.style.maxHeight = `calc(100vh - ${bottom + 12}px)`;
  }
  const place = () => { placeBar(); placeDemo(); };
  place();
  window.addEventListener('resize', place);
  if (window.ClassReadable && window.ClassReadable.onChange) window.ClassReadable.onChange(() => setTimeout(place, 80));
  setTimeout(place, 1200);   // 页码、课堂控件条是别的脚本后建的
  demoToggle.addEventListener('click', () => {
    const isOpen = !demo.hidden && demo.classList.contains('is-open');
    if (isOpen && Date.now() - demoOpenedAt >= 200) {
      demoHoverBlock = true;
      toggleDemo(false);
    } else if (!isOpen) {
      demoHoverBlock = false;
      toggleDemo(true);
    }
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !demo.hidden && demo.classList.contains('is-open') && !(window.ClassPetDex && window.ClassPetDex.isOpen && window.ClassPetDex.isOpen())) { event.stopPropagation(); toggleDemo(false); } }, true);
  // 工作台“修为境界”里的“试用境界特效与法宝”链接带 ?demo=1：打开投屏页时直接展开试用面板（鼠标移入再移出或点击外部即收起）
  if (new URLSearchParams(location.search).get('demo') === '1') { demoKeepUntilEnter = true; toggleDemo(true); }

  // 学生撤回的（withdrawn_at）不再上屏；记录仍在工作台
  const visible = (doc) => !doc.withdrawn_at && (room.danmaku === 'review' ? doc.status === 'shown' : doc.status !== 'hidden');

  // ---------- 机制图“弹幕接龙” ----------
  const TAG = /^【(\d{2})([①②③④])→([①②③④])】\s*/;
  const QTAG = /^【问(\d{1,2})】\s*/;
  const SIDE = /^【(正方|反方)】\s*/;
  const ROLE = /^【([^】]{1,12})】\s*/;
  // 圆桌表态（slot“NN-roundtable”）：问题编号 → 四方角色名（弹幕带【角色名】，进对应角色那一栏）
  const ROLES_OF = new Map();
  (Array.isArray(config.danmaku) ? config.danmaku : []).forEach((item, index) => {
    if (/-roundtable$/.test(item.slot || '') && Array.isArray(item.roles)) ROLES_OF.set(String(index + 1), item.roles);
  });
  // 弹幕小问题（政治经济学讲解版）：在对应页面放一张问题卡片，下面是这道题的弹幕墙
  if (Array.isArray(config.danmaku)) {
    config.danmaku.forEach((item, index) => {
      // 习经章节页：放在生成器留好的位置（data-dm-slot）；政治经济学：按页面和位置插入
      const slot = item.slot ? document.querySelector(`[data-dm-slot="${item.slot}"]`) : null;
      const page = slot ? null : document.getElementById(item.after);
      if (!slot && !page) return;
      const box = slot || page.querySelector('.inner') || page;
      const card = document.createElement('section');
      card.className = 'dmq-card';
      card.dataset.dmq = String(index + 1);   // 问号：“开放作答”（live-gates.js）用
      // 习经章节页（2026-11-27 也要老师开放）：这道题属于哪个案例（slot“NN-…”的 NN），两案例章按案例发布课堂时 live-gates.js 据此只开放当前案例的
      if (/^\d{2}-/.test(item.slot || '')) card.dataset.case = item.slot.slice(0, 2);
      // 习经辩论质询：弹幕带【正方】/【反方】，分两栏即时显示（各栏按发布时间排列，新的接在下面）
      const debate = /-debate$/.test(item.slot || '');
      const sideCol = (side, cls) => `<div class="dmq-side ${cls}"><div class="dmq-side-head"><span class="dm-side ${cls}">${side}</span><b data-side-count>0 条</b></div>
        <div class="dmq-side-wall" data-mech-wall data-case="q" data-link="${index + 1}" data-side="${side}"><em>还没有${side}的质询</em></div></div>`;
      const roles = ROLES_OF.get(String(index + 1));
      const roleCol = (role) => `<div class="dmq-side is-role"><div class="dmq-side-head"><span class="dm-side is-role">${esc(role)}</span><b data-side-count>0 条</b></div>
        <div class="dmq-side-wall" data-mech-wall data-case="q" data-link="${index + 1}" data-side="${esc(role)}"><em>还没有表态</em></div></div>`;
      if (debate || roles) card.classList.add('is-debate');
      card.innerHTML = `<div class="dmq-head"><span class="dmq-tag">弹幕小问题 · 问${index + 1}</span><span class="dmq-label"></span><span class="dmq-count"></span></div>
        <p class="dmq-lead"></p><h4></h4><p class="dmq-hint"></p>${debate ? `<div class="dmq-debate">${sideCol('正方', 'is-pro')}${sideCol('反方', 'is-con')}</div>`
          : roles ? `<div class="dmq-roles">${roles.map(roleCol).join('')}</div>`
          : `<div class="dmq-wall" data-mech-wall data-case="q" data-link="${index + 1}"></div>`}`;  // 投屏学生也看得到：不放给老师看的提示语，墙在收到弹幕前留空
      card.querySelector('.dmq-label').textContent = item.label || '';
      card.querySelector('h4').textContent = item.prompt;
      const lead = card.querySelector('.dmq-lead');
      if (item.lead) lead.textContent = item.lead; else lead.remove();
      const hint = card.querySelector('.dmq-hint');
      if (item.hint) hint.textContent = item.hint; else hint.remove();
      if (slot) { slot.replaceChildren(card); return; }
      const head = box.querySelector('.page-head');
      // 概念页：辨一辨追问紧跟在辨一辨之后；读情境紧跟在并入的“事实与情境”之后
      const spot = item.where === 'check' ? page.querySelector('[data-step="check"]') : item.where === 'scene' ? page.querySelector('.cl-scene')
        : item.where === 'clue' ? page.querySelector('.cl-scene .cl-clue') : null;   // “读完线索 01”（2026-11-27）：第 1 步的线索 01 卡片后面
      if (spot) spot.insertAdjacentElement('afterend', card);
      else if (item.where === 'start' && head) head.insertAdjacentElement('afterend', card);
      else box.appendChild(card);
    });
  }
  function tagOf(doc) {
    const match = TAG.exec(doc.text || '');
    if (match) return { key: `${match[1]}|${match[2]}→${match[3]}`, link: `${match[2]}→${match[3]}`, text: doc.text.slice(match[0].length) };
    const question = QTAG.exec(doc.text || '');
    if (!question) return null;
    const rest = doc.text.slice(question[0].length);
    const roles = ROLES_OF.get(question[1]);
    const roleTag = roles ? ROLE.exec(rest) : null;
    const side = SIDE.exec(rest) || (roleTag && roles.includes(roleTag[1]) ? roleTag : null);
    return { key: `q|${question[1]}`, link: `问${question[1]}`, text: side ? rest.slice(side[0].length) : rest, side: side ? side[1] : '' };
  }
  function sideBadge(side) {
    const badge = document.createElement('span');
    badge.className = `dm-side ${side === '正方' ? 'is-pro' : side === '反方' ? 'is-con' : 'is-role'}`;
    badge.textContent = side;
    return badge;
  }

  // ---------- 鼠标悬停删除 ----------
  const TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>';
  const deleted = new Set();    // 本页已删除的弹幕 id（读取结果里若还带着，也不再显示）
  let wallRows = [];            // 当前弹幕墙使用的弹幕（删除后据此重排）
  // ---------- 教师点赞（每堂课有上限，额外加修为） ----------
  const LIKE = window.ClassLive.LIKE || { limit: 20 };
  const liked = new Set();   // 已点赞的弹幕 id（以后台为准，每次读取时更新）
  let likesUsed = null;
  const likesEl = bar.querySelector('[data-dm-likes]');
  const showLikes = () => { likesEl.textContent = likesUsed == null ? '' : `赞 ${likesUsed}/${LIKE.limit}`; };
  function markLiked() {
    document.querySelectorAll('[data-dm-id]').forEach((el) => {
      const on = liked.has(el.dataset.dmId) || el.dataset.demoLiked === '1';
      el.classList.toggle('is-liked', on);
      const button = el.querySelector(':scope > .dm-tools .dm-like');
      if (button && !button.disabled) paintLike(button, on);
    });
  }
  function paintLike(button, on) {
    button.classList.toggle('is-on', on);
    button.innerHTML = on ? '<i>赞</i>已赞' : '<i>赞</i>点赞';
    button.title = on ? '取消点赞' : PLAIN ? `给这条弹幕点赞（每堂课最多 ${LIKE.limit} 个赞）` : `给这条弹幕点赞：发送的同学额外加修为（每堂课最多 ${LIKE.limit} 个赞）`;
  }
  // 点赞那一下：这条弹幕上的「师赞」朱印盖下去
  function burst(host) {
    const seal = host.querySelector(':scope > .dm-liked');
    if (!seal) return;
    seal.classList.remove('is-stamping');
    void seal.offsetWidth;
    seal.classList.add('is-stamping');
  }

  function likeButton(doc, host) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dm-like';
    paintLike(button, liked.has(String(doc.id)));
    ['pointerdown', 'mousedown', 'keydown'].forEach((type) => button.addEventListener(type, (event) => event.stopPropagation()));
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      const id = String(doc.id);
      const on = liked.has(id);
      button.disabled = true;
      try {
        const result = await backend.rpc('ck_like_danmaku', { p_id: Number(doc.id) || doc.id, p_like: !on });
        const row = Array.isArray(result) ? result[0] : result;
        if (row && row.liked) liked.add(id); else liked.delete(id);
        if (row && row.used != null) likesUsed = Number(row.used);
        showLikes();
        if (!on && liked.has(id)) burst(host);
      } catch (error) {
        console.warn('[点赞]', error);
        const text = String((error && error.message) || error || '');
        setState(/上限/.test(text) ? `本堂课的 ${LIKE.limit} 个赞已经用完` : /PGRST202|42883|Could not find the function|未知的后台函数/.test(text)
          ? '点赞功能还没开通：请先执行 tools/cloudbase-pg-20261010-修为境界.sql' : `点赞失败：${text}`);
      } finally {
        button.disabled = false;
        markLiked();
      }
    });
    return button;
  }
  // 鼠标停在弹幕上：出现“点赞”和垃圾桶。飞行弹幕可能很长、一部分在屏幕外：按钮出现在鼠标进入处的右侧，保证看得见、点得到
  function hoverTools(doc, host) {
    const box = document.createElement('span');
    box.className = 'dm-tools';
    if (!doc.gift) box.append(likeButton(doc, host));
    box.append(trashButton(doc, host));
    if (host.classList.contains('dm-item')) {
      host.addEventListener('mouseenter', (event) => {
        if (host.classList.contains('is-holding')) return;
        const rect = host.getBoundingClientRect();
        const left = Math.min(event.clientX - rect.left + 14, rect.width - 150, window.innerWidth - rect.left - 230);
        box.style.left = `${Math.max(left, 8)}px`;
      });
    }
    return box;
  }

  function trashButton(doc, host) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dm-del';
    button.title = '删除这条弹幕（从记录里彻底删除，无法恢复）';
    button.setAttribute('aria-label', '删除这条弹幕');
    button.innerHTML = TRASH;
    let timer = 0;
    const reset = () => {
      button.classList.remove('is-confirm');
      button.innerHTML = TRASH;
      host.classList.remove('is-holding');
    };
    ['pointerdown', 'mousedown', 'keydown'].forEach((type) => button.addEventListener(type, (event) => event.stopPropagation()));
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      // 第一次点：变成“确认删除？”，弹幕保持停住；3 秒内再点一次才删除
      if (!button.classList.contains('is-confirm')) {
        button.classList.add('is-confirm');
        button.innerHTML = `${TRASH}<span>确认删除？</span>`;
        host.classList.add('is-holding');
        clearTimeout(timer);
        timer = setTimeout(reset, 3000);
        return;
      }
      clearTimeout(timer);
      button.disabled = true;
      button.innerHTML = '<span>正在删除……</span>';
      try {
        await removeDoc(doc);
      } catch (error) {
        console.warn('[弹幕]', error);
        button.disabled = false;
        reset();
        setState(`删除失败：${(error && error.message) || error}`);
      }
    });
    return button;
  }
  async function removeDoc(doc) {
    const id = String(doc.id);
    // 2026-11-06：删除时撤回这条弹幕已结算的修为并提醒学生（后台 ck_delete_danmaku，同工作台）；一章两个案例的每次课上限翻倍
    let result = null;
    try {
      result = await backend.rpc('ck_delete_danmaku', { p_id: Number(doc.id) || doc.id, p_meetings: (window.ChapterCases && window.ChapterCases.cases().length) || 1 });
    } catch (error) {
      if (!/PGRST202|42883|Could not find the function/i.test(`${(error && error.code) || ''} ${(error && error.message) || error || ''}`)) throw error;
      await backend.removeAll('danmaku', { id: Number(doc.id) || doc.id });   // 后台还没有执行 20261106 的 SQL：只删除
    }
    deleted.add(id);
    seen.add(id);
    dropFromPool(id);
    if (flying.has(id)) { flying.get(id).remove(); flying.delete(id); }
    wallRows = wallRows.filter((row) => String(row.id) !== id);
    renderWalls(wallRows);
    refreshState();
    const points = Number(result && result.points) || 0;
    setState(!PLAIN && points > 0 ? `已删除 1 条弹幕，撤回 ${points} 修为` : '已删除 1 条弹幕');
    noteUntil = Date.now() + 6000;
  }
  const WALL_MAX = 3;
  const walls = new Map();
  document.querySelectorAll('[data-mech-wall]').forEach((el) => walls.set(`${el.dataset.case}|${el.dataset.link}${el.dataset.side ? `|${el.dataset.side}` : ''}`, el));
  const wallShown = new Map();   // 箭头 → 正在显示的弹幕 id
  let wallsPrimed = false;
  function renderWalls(docs) {
    if (!walls.size) return;
    const groups = new Map();
    docs.forEach((doc) => {
      const tag = tagOf(doc);
      if (!tag) return;
      const key = tag.side && walls.has(`${tag.key}|${tag.side}`) ? `${tag.key}|${tag.side}` : tag.key;   // 辩论质询：进正方或反方那一栏
      if (!walls.has(key)) return;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ doc, tag });
    });
    walls.forEach((wall, key) => {
      const list = groups.get(key) || [];
      const sideWall = Boolean(wall.dataset.side);
      // 2026-11-07 用户：“其它被要求显示在正文中的弹幕内容也做同样的处理”：全部显示，按发布时间固定排列（以后台写入时间为准），多了在墙内上下滑动
      const publishedAt = ({ doc }) => Date.parse(doc.created_at) || Number(doc.ts) || 0;
      const inOrder = list.slice().sort((a, b) => publishedAt(a) - publishedAt(b) || (Number(a.doc.id) || 0) - (Number(b.doc.id) || 0));
      const counter = sideWall ? wall.parentElement.querySelector('[data-side-count]') : wall.closest('.dmq-card') && wall.closest('.dmq-card').querySelector('.dmq-count');
      if (counter) counter.textContent = sideWall ? `${list.length} 条` : list.length ? `${list.length} 条` : '';
      const before = wallShown.get(key) || [];
      const ids = inOrder.map(({ doc }) => String(doc.id));
      const placeholder = wall.querySelector('em');
      if (placeholder) placeholder.hidden = list.length > 0;
      let count = wall.querySelector('.dm-wall-count');
      if (ids.join() !== before.join()) {
        // 正看着最下面时跟着新弹幕滚动；往上翻看时不动
        const follow = wall.scrollHeight - wall.scrollTop - wall.clientHeight < 28;
        const top = wall.scrollTop;
        wall.querySelectorAll('.dm-bubble').forEach((el) => el.remove());
        let fresh = false;
        inOrder.forEach(({ doc, tag }) => {
          const bubble = document.createElement('div');
          const isNew = wallsPrimed && !before.includes(String(doc.id));
          fresh = fresh || isNew;
          bubble.className = (isNew ? 'dm-bubble is-pop' : 'dm-bubble') + (tag.side ? (tag.side === '正方' ? ' is-pro' : tag.side === '反方' ? ' is-con' : ' is-role') : '');
          paintSect(bubble, doc);
          const who = document.createElement('b');
          const realm = realmFor(doc);
          who.className = `is-r${realm ? realm.realm : 0}`;
          who.textContent = `${doc.name}：`;
          if (tag.side && !sideWall) bubble.append(sideBadge(tag.side));   // 分栏里不重复标正反方
          if (!anonymous()) bubble.append(who);
          const badge = document.createElement('span');
          badge.className = 'dm-liked';
          badge.innerHTML = '师<br>赞';
          bubble.dataset.dmId = String(doc.id);
          bubble.classList.toggle('is-liked', liked.has(String(doc.id)));
          const said = document.createElement('span');
          if (Stickers) Stickers.fill(said, tag.text, 'dm-stk-in'); else said.textContent = tag.text;
          bubble.append(said, badge, hoverTools(doc, bubble));
          wall.appendChild(bubble);
        });
        wall.scrollTop = follow ? wall.scrollHeight : top;
        wallShown.set(key, ids);
        const node = wall.closest('.mechanism-node') || wall.closest('.dmq-card');
        if (fresh && node) {
          node.classList.remove('dm-hit');
          void node.offsetWidth;
          node.classList.add('dm-hit');
          setTimeout(() => node.classList.remove('dm-hit'), 2400);
        }
      }
      if (!counter && !sideWall && list.length > WALL_MAX) {
        if (!count) { count = document.createElement('span'); count.className = 'dm-wall-count'; wall.prepend(count); }
        count.textContent = `共 ${list.length} 条`;
      } else if (count) count.remove();
    });
    // 辩论质询、圆桌表态卡片头：各栏合计
    document.querySelectorAll('.dmq-card.is-debate').forEach((card) => {
      const total = Array.from(card.querySelectorAll('[data-side-count]')).reduce((sum, el) => sum + (parseInt(el.textContent, 10) || 0), 0);
      card.querySelector('.dmq-count').textContent = total ? `共 ${total} 条` : '';
    });
    wallsPrimed = true;
  }
  const dropFromPool = (id) => {
    if (!inPool.has(id)) return;
    inPool.delete(id);
    const index = pool.findIndex((doc) => String(doc.id) === id);
    if (index >= 0) { pool.splice(index, 1); if (cursor > index) cursor -= 1; }
    if (flying.has(id)) { flying.get(id).remove(); flying.delete(id); }
  };

  // 匿名开关切换：屏幕上正在飞的弹幕立即隐藏或补上姓名；弹幕墙按新设置重画
  function applyAnonymous() {
    stage.querySelectorAll('.dm-name').forEach((el) => { el.hidden = anonymous(); });
    stage.querySelectorAll('.dm-title').forEach((el) => { el.hidden = anonymous() || !el.dataset.realm; });
    wallShown.clear();
    renderWalls(wallRows);
    refreshState();
  }
  anonButton.addEventListener('click', async () => {
    if (!room) return;
    const next = !anonymous();
    anonButton.disabled = true;
    setState('正在设置……');
    try {
      const result = await backend.rpc('ck_set_danmaku_anon', { p_classroom: Number(room.id), p_anon: next });
      const updated = Array.isArray(result) ? result[0] : result;
      room = { ...room, ...(updated && updated.id ? updated : { danmaku_anon: next }) };
      applyAnonymous();
      setState(next ? '已开启匿名：投屏不显示姓名' : '已关闭匿名：投屏显示姓名');
    } catch (error) {
      console.warn('[弹幕]', error);
      setState(`设置失败：${(error && error.message) || error}`);
    } finally {
      anonButton.disabled = !room;
    }
  });

  const unit = config.unit || (location.pathname.match(/([a-z]{2,6}\d{2})\.html$/) || [])[1];
  const HERE = config.kind === 'session-html' ? '本次课' : config.kind === 'concept-html' ? '本案例' : '本章';
  // 不再显示原来课堂的弹幕（当前课堂换到了别的案例／章节）：撤下流动的弹幕，清空循环和弹幕墙
  function dropRoom() {
    pool.length = 0;
    inPool.clear();
    cursor = 0;
    primed = false;
    stage.innerHTML = '';
    flying.clear();
    laneFree.fill(0);
    wallRows = [];
    renderWalls([]);
  }
  async function pollRoom() {
    try {
      const rooms = await backend.fetchAll('classrooms', { course: config.course });
      const picked = window.ClassLive.pickRoom(rooms, config.course, unit);
      const next = picked && picked.chapter === unit ? picked : null;
      const changed = !room || !next || `${room.id}|${room.danmaku}` !== `${next.id}|${next.danmaku}`;
      const anonChanged = Boolean(room && next && Boolean(room.danmaku_anon) !== Boolean(next.danmaku_anon));
      const had = room;
      room = next;
      if (anonChanged) applyAnonymous();
      if (!room) {
        paintPillDot();
        if (had) dropRoom();
        modeSelect.disabled = true;
        setState(picked ? `当前课堂“${esc(picked.name)}”不是${HERE}，这里不显示弹幕` : '没有当前课堂');
        return false;
      }
      refreshState();
      return changed;
    } catch (error) {
      room = null;
      paintPillDot();
      modeSelect.disabled = true;
      setState('请先<a href="/teacher/" target="_blank" rel="noopener">登录教师工作台</a>');
      return false;
    }
  }

  // 本堂课的全部弹幕：打开页面、换课堂时和每 30 秒全量读取一次；其余每次只读最新 120 条合并进来（状态、点赞、撤回随之更新）
  const allDocs = new Map();
  let allRoom = '';
  let fullAt = 0;
  const FULL_MS = 30000;
  const RECENT = 120;
  const order = (a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0);
  async function readDanmaku() {
    const where = { classroom: Number(room.id) };
    if (allRoom !== String(room.id) || Date.now() - fullAt > FULL_MS) {
      const rows = await backend.fetchAll('danmaku', where);
      allDocs.clear();
      rows.forEach((doc) => allDocs.set(String(doc.id), doc));
      allRoom = String(room.id);
      fullAt = Date.now();
    } else {
      const recent = await backend.fetchAll('danmaku', where, { limit: RECENT });
      const ids = new Set(recent.map((doc) => String(doc.id)));
      // 最新这一段（按 id 取的）里没有了的＝工作台删掉的。2026-11-07 改为按 id 判断：原来按 ts（学生设备的时间）判断，
      // 只要有一台设备时间不准、弹幕又超过 120 条，更早的弹幕就会被误撤下，墙上显示不全
      const oldest = Math.min(...recent.map((doc) => Number(doc.id)));
      if (recent.length && Number.isFinite(oldest)) Array.from(allDocs.values()).filter((doc) => Number(doc.id) >= oldest && !ids.has(String(doc.id))).forEach((doc) => allDocs.delete(String(doc.id)));
      recent.forEach((doc) => allDocs.set(String(doc.id), doc));
    }
    return Array.from(allDocs.values()).sort(order);
  }
  async function pollDanmaku() {
    if (!room) return;
    if (clearedRoom !== String(room.id)) { clearedRoom = String(room.id); cleared = loadCleared(clearedRoom); }
    try {
      const rows = (await readDanmaku()).filter((doc) => !deleted.has(String(doc.id)));
      // 老师点赞：以后台为准（换了设备或在工作台改过也一致）；本堂课已用的赞＝今天点的
      liked.clear();
      rows.forEach((doc) => { if (doc.liked_at) liked.add(String(doc.id)); });
      likesUsed = rows.filter((doc) => doc.liked_at && isoDayOf(doc.liked_at) === window.ClassLive.today()).length;
      showLikes();
      markLiked();
      // 工作台删除的弹幕：不再出现在读取结果里，从循环和屏幕上撤下
      const present = new Set(rows.map((doc) => String(doc.id)));
      Array.from(inPool).filter((id) => !present.has(id)).forEach(dropFromPool);
      // 正文里的弹幕墙：整堂课的全部弹幕（清屏不影响，弹幕关闭时也照样显示）
      wallRows = rows.filter((doc) => visible(doc) && !doc.gift);
      renderWalls(wallRows);
      if (room.danmaku === 'off') { refreshState(); return; }
      rows.forEach((doc) => {
        const id = String(doc.id);
        if (cleared.has(id)) { seen.add(id); dropFromPool(id); return; }
        if (!visible(doc)) { dropFromPool(id); return; }
        if (doc.gift) {   // 法宝：新到时播放一次，不进循环和弹幕墙
          if (!seen.has(id)) { seen.add(id); if (primed) launchGift(doc); }
          return;
        }
        if (!inPool.has(id)) {
          inPool.add(id);
          pool.push(doc);
          if (pool.length > POOL) inPool.delete(String(pool.shift().id));
        }
        // 打开页面时已有的弹幕进入循环；之后新来的（或新通过审核的）立即上屏
        if (!seen.has(id)) {
          seen.add(id);
          if (primed) launch(doc, true);
        }
      });
      primed = true;
      refreshState();
    } catch (error) {
      console.warn('[弹幕]', error);
    }
  }

  // 循环播放：空档时依次播放可显示的弹幕
  setInterval(() => {
    if (!looping || paused || !room || room.danmaku === 'off' || !pool.length) return;
    for (let tries = 0; tries < pool.length; tries += 1) {
      cursor = cursor % pool.length;
      const doc = pool[cursor];
      cursor += 1;
      if (!flying.has(String(doc.id))) { launch(doc, false); return; }
    }
  }, LOOP_MS);

  loopButton.addEventListener('click', () => setLoop(!looping));
  bar.querySelector('[data-dm-pause]').addEventListener('click', (event) => {
    paused = !paused;
    stage.classList.toggle('is-paused', paused);
    event.currentTarget.classList.toggle('is-paused', paused);
    event.currentTarget.textContent = paused ? '继续' : '暂停';
  });
  // 清屏：撤下现有弹幕，并把已出现过的弹幕移出循环；之后的新弹幕照常显示
  bar.querySelector('[data-dm-clear]').addEventListener('click', () => {
    if (clearedRoom) {
      [...seen, ...inPool].forEach((id) => cleared.add(id));
      saveCleared();
    }
    pool.length = 0;
    inPool.clear();
    cursor = 0;
    stage.innerHTML = '';
    flying.clear();
    laneFree.fill(0);
    if (room) setState('已清屏：屏幕上流动的弹幕已撤下、不再循环；正文里弹幕墙上的弹幕保留');
  });
  // 直接在投屏页切换弹幕模式（教师账号）；关闭时学生不能发送，开启后新弹幕照常上屏
  modeSelect.addEventListener('change', async () => {
    if (!room) return;
    const mode = modeSelect.value;
    modeSelect.disabled = true;
    setState('正在设置……');
    try {
      const result = await backend.rpc('ck_set_danmaku', { p_classroom: Number(room.id), p_mode: mode });
      const updated = Array.isArray(result) ? result[0] : result;
      room = { ...room, ...(updated && updated.id ? updated : { danmaku: mode }) };
      pool.length = 0;
      inPool.clear();
      cursor = 0;
      primed = false;
      if (mode === 'off') { stage.innerHTML = ''; flying.clear(); laneFree.fill(0); renderWalls([]); }
      refreshState();
      await pollDanmaku();
    } catch (error) {
      console.warn('[弹幕]', error);
      modeSelect.value = room.danmaku || 'off';
      setState(`设置失败：${(error && error.message) || error}`);
    } finally {
      modeSelect.disabled = !room;
    }
  });
  bar.querySelector('[data-dm-toggle]').addEventListener('click', (event) => {
    const min = bar.classList.toggle('is-min');
    event.currentTarget.textContent = min ? '弹幕' : '收起';
  });

  (async () => {
    const session = await backend.session().catch(() => null);
    if (!session || session.anonymous) {
      setState('请先<a href="/teacher/" target="_blank" rel="noopener">登录教师工作台</a>');
      return;
    }
    await pollRoom();
    await loadRealms();
    await loadSects();
    await pollDanmaku();
    setInterval(pollDanmaku, POLL_MS);
    setInterval(loadRealms, 20000);
    setInterval(loadSects, 60000);
    setInterval(async () => {
      if (await pollRoom()) {
        await loadRealms();
        await loadSects();
        // 换了课堂或弹幕模式：重新整理循环列表，已有弹幕不当作新弹幕
        pool.length = 0;
        inPool.clear();
        cursor = 0;
        primed = false;
        await pollDanmaku();
      }
    }, ROOM_MS);
  })();
})();
