/* 课堂后台适配层
 * provider:
 *   cloudbase —— 腾讯云开发（上海）PostgreSQL 模式；学生匿名登录，教师账号密码登录
 *   mock      —— 本机测试用，数据存在浏览器 localStorage，只允许在 localhost 使用
 *   off       —— 不连接后台（页面照常可用，选择与作答只保存在本机）
 * 表：加入 ck_checkins、选择 ck_choices、作答 ck_answers（只增不改，教师端取每人最新一条）、课堂 ck_classrooms
 * 函数：ck_join（学生凭课堂码进入）、ck_publish / ck_set_current / ck_set_open（教师管理课堂）、
 *       ck_submit_answer（概念学习课程逐题“递交”，每题只收第一次）、ck_my_danmaku / ck_withdraw_my_danmaku（学生查看、撤回自己的弹幕，记录保留）、
 *       ck_submit_feedback（每个案例最后的匿名建议：建议本身不存提交者，只记提交时间（2026-11-24 以前只记日期）；2026-11-05 起提交者另记，老师读不到，只供采纳加修为；
 *         2026-11-23 起带标签 p_kind：build 课程共建、ask 课程疑问）、
 *       ck_adopt_feedback（教师点赞采纳建议，给作者加 5／10／20 修为，同一位同学 7 天内最多 20）、ck_my_notices（作者下次打开页面时取“被采纳”通知）、
 *       ck_reply_feedback／ck_feedback_replies_for／ck_delete_feedback_reply（教师回复建议，2026-11-19）、ck_my_feedback_threads／ck_answer_feedback／ck_seen_feedback_replies（作者看回复、回复老师、点关闭）、ck_my_feedback_history（建议箱里“我提过的建议”，2026-11-23）、ck_my_roster_no（本人在点名册里的编号）、
 *       ck_feedback_mark（教师标记／取消标记一条建议，工作台里标记的排在最前；只有教师看得到，2026-12-03）、
 *       ck_create_class / ck_rename_class / ck_set_class_units（班级上课范围）/ ck_save_roster / ck_move_classroom / ck_delete_class（教师管理班级与点名册）、
 *       ck_delete_danmaku（教师删除弹幕：撤回已结算的修为并记下提醒）/ ck_my_danmaku_removed（学生页取“无效弹幕被删除”的提醒）
 *       ck_save_realms（教师结算修为境界）/ ck_my_realm（本人的境界）/ ck_my_realm_scale（本班满分和本人修为，“修为说明”写各境界要多少修为用，2026-12-17）/ ck_realm_top（学生面板“修为榜”：本班前十与本人名次，带修为）/ ck_my_lingen（学生面板“灵根八相”：本人八项与全班平均）/ ck_send_gift（按境界祭出弹幕法宝，每件一次）/ ck_my_gifts（本人已祭出的法宝）、
 *       ck_stop_item（教师在投屏页停止或恢复某道题的递交）/ ck_stopped_items（本课堂已停止递交的题号）
 *       ck_request_leave / ck_my_leaves / ck_cancel_leave（学生请假、查看、撤销；教师读 ck_leaves）
 *       ck_ping（学生页、云间灵田页在前台时每 30 秒报一次在线，切走时补报一次；教师读 ck_presence，工作台加入名单显示小绿灯）
 *       ck_record_draws（教师在投屏页记下猜词游戏抽中的同学；教师读、删 ck_draws）
 *       ck_my_submissions（学生读本人在这个课堂已经递交到后台的题目，学生页最下方“本堂作业递交情况”）
 *       ck_puzzle_open / ck_puzzle_close（教师在投屏页“情境猜谜”开始、结束一轮抢答；教师读、删 ck_puzzle_rounds、ck_puzzle_guesses）
 *       ck_puzzle_live / ck_puzzle_guess（学生面板看正在进行的一轮、抢答；后台核对谜底，第一个猜中的自动加修为）
 *       ck_reflect_save / ck_reflect_mine（课后心得：保存、读回；2026-12-17 起写了心得第一次交上，每堂课加 5 修为一次）
 *       ck_set_pk_winners（教师在 PK 大屏给今天各局的胜者加修为）
 *       ck_tl_start / ck_tl_ask / ck_tl_board / ck_tl_reveal / ck_tl_finish / ck_tl_game（教师在 PK 大屏“时间轴排排站·全班分队”分组、出题、揭晓、结束）、
 *       ck_tl_live / ck_tl_answer（学生在自己页面的对话框里看题、选位置）
 *       ck_tl_open / ck_tl_pose（2026-12-03 全班分队四种玩法通用：分组带玩法，出题带选项和讲评；擂台、因果链、数据猜猜猜的胜队修为记 team）
 *       ck_join_apply（不在点名册上的同学自己点“申请加入”）、ck_pin_forgot / ck_decide_pin_request（忘记口令申请、教师同意或拒绝；教师读 ck_pin_requests）
 *       ck_set_mood / ck_my_mood（学生选“这堂课感觉怎么样”：笑脸或不高兴的脸，2026-12-03 起每堂课只能选一次、选了不能改；点笑脸每天 +5 一次）、ck_mood_stats（教师只看人数）
 *       ck_set_deadline / ck_room_deadline（期中考查作业的递交截止时间：教师设置，学生页读取；过了截止时间 ck_submit_answer 不再收）
 *       ck_exam_progress（期中考查作业：本班已递交人数／点名册人数，学生页倒计时旁显示，2026-11-12）
 *       ck_poll_open / ck_poll_close（投屏页课堂工具“投票器”发起、结束投票；教师读 ck_polls、ck_poll_votes）、ck_poll_live / ck_poll_vote（学生页弹出投票、投票）
 *       ck_set_class_schedule（班级的上课时间、教室，工作台“课表”）、ck_save_teacher_setting（课表设置：学期、第 1 周、各节时间；校历 calendar）、ck_save_event（“日程”里的安排；教师读、删 ck_teacher_events）
 *       ck_ref_open（学生打开知识图谱、理论知识点总结：按班级的设置只给开放的章的钥匙）、ck_set_class_ref（工作台“学生可见章节”）、ck_ref_versions／ck_ref_load（工作台同步各章钥匙）；2026-12-17 阶段 396，见 live-ref.js、tools/ref_site.py
 *       ck_snotes_sync（学生笔记：划线、批注、板块笔记；一次调用既推本机的改动、又取别的设备的改动，以改动时刻晚的为准，删除只做标记；只有本人能读写，老师也读不到；2026-12-09 阶段 378，见 live-snotes.js）
 *       ck_room_reset_games（投屏页“复原”：这个课堂的大屏游戏、辩论流程、老师开始的门等回到还没开始，学生数据不删；2026-12-04）、
 *       ck_tnote_save／ck_tnote_list（老师在投屏页每道题下面记的备注，只有教师账号能读写；2026-12-04。工作台课堂卡片上的“课堂备注”也存在这里，页面名 room00，见 live-rnotes.js；2026-12-09）
 *       ck_memo_list／ck_memo_save／ck_memo_trash／ck_memo_versions（教师工作台“云间笔记”，只有教师账号能读写、各教师账号只看得到自己的；2026-12-09 阶段 376，见 live-memo.js）
 *       ck_memo_open／ck_memo_lock（云间笔记每篇单独上锁：凭密码打开；上锁、改密码、取消、重设；2026-12-17 阶段 401）
 *       试讲模式（2026-12-04）：投屏页开着试讲时，create 给本机模拟课堂（trialProvider），不连云端
 * 修为境界：ClassLive.REALMS / GIFTS / realmOf，学生页、投屏弹幕、教师工作台共用（规则见工作台“修为境界”与学生面板“修为说明”）
 */
(function () {
  'use strict';
  const COLLECTIONS = { checkins: 'ck_checkins', choices: 'ck_choices', answers: 'ck_answers', classrooms: 'ck_classrooms', danmaku: 'ck_danmaku',
    homework: 'ck_homework', classes: 'ck_classes', feedback: 'ck_feedback', realms: 'ck_realms',
    requests: 'ck_join_requests', seclog: 'ck_security_log', bonus: 'ck_bonus', stops: 'ck_stops', giftuses: 'ck_gift_uses', leaves: 'ck_leaves', presence: 'ck_presence', draws: 'ck_draws',
    puzzles: 'ck_puzzle_rounds', puzzleguesses: 'ck_puzzle_guesses', puzzlegames: 'ck_puzzle_games', practice: 'ck_practice_log', pinreqs: 'ck_pin_requests', devreqs: 'ck_device_requests', examscores: 'ck_exam_scores',
    debatemembers: 'ck_debate_members', debateposts: 'ck_debate_posts', debatelikes: 'ck_debate_likes', debatematches: 'ck_debate_matches', debatesays: 'ck_debate_says', bizgames: 'ck_biz_games', bizvotes: 'ck_biz_votes',
    teachersettings: 'ck_teacher_settings', events: 'ck_teacher_events', polls: 'ck_polls', pollvotes: 'ck_poll_votes',
    sectmembers: 'ck_sect_members', visits: 'ck_visits', tlgames: 'ck_tl_games', tlanswers: 'ck_tl_answers', reflections: 'ck_reflections',
    pkresults: 'ck_pk_results' };   // PK 对决·全班分队每局的结果（2026-12-11 阶段 391，教师可读）
  // 没有 id 列的表（主键是几列合起来的）：分页读取时按这一列排序。2026-10-28 查出工作台读在线状态一直按 id 排序而报错，
  // 错误又被当成“表还没建”忽略，所以小绿灯和“现在在线”人数一直不显示
  const ORDER_BY = { presence: 'sid', stops: 'item', giftuses: 'sid', teachersettings: 'key', pollvotes: 'sid', debatematches: 'case_no' };

  // ---------- 修为境界（两门课共用） ----------
  // 满分＝每次课 100 修为 × 全部课次；境界按修为占满分的比例划分，每个境界再分初期、中期、后期；元婴在后期之后还有一档“巅峰”（称号“元后巅峰”，见 PEAK_MIN）。
  // 称号材质由低到高：素石 → 青玉 → 金丹 → 紫霄（发光、星芒）→ 神光（黑曜底、七彩流光），学生面板、投屏、工作台共用（样式类 is-r0—is-r4）
  const REALMS = [
    { level: 0, name: '炼气', look: '素石', min: 0 },
    { level: 1, name: '筑基', look: '青玉', min: 0.15 },
    { level: 2, name: '结丹', look: '金丹', min: 0.35 },
    { level: 3, name: '元婴', look: '紫霄', min: 0.65 },
    { level: 4, name: '化神', look: '神光', min: 0.90 },   // 2026-10-22 用户要求化神 90%；2026-10-28 用户：“修为分到65%可以进阶元婴吧”
  ];
  const STAGES = ['初期', '中期', '后期', '巅峰'];
  // 巅峰一档（2026-11-21）。用户：“按照现在的情况，元婴境界的进度条可能需要调整一下了，在化神之前再增加一档元后巅峰，没到化神就一直这个档位，
  //   同时不要改动现有学生的等级。”“巅峰从100% 起”——化神门槛提高以后（习经 150%、政经 155%），元婴的初期／中期／后期仍按 65%—90% 三等分，
  //   81.7% 以上直到化神原来一直是“后期”；现在修为到全学期满分的 100% 起单独算“巅峰”（stage 3，称号“元后巅峰”），一直到突破化神。
  //   初期／中期／后期的算法不动，所以现有同学的境界和小境界都不变（定这条规则时没有同学到 100%）。
  //   只有下一境界的门槛高于 PEAK_MIN 的课程才有这一档；与 cloudbase-pg.sql 的 ck_realm_level(points, max, course) 一致
  const PEAK = 3;
  const PEAK_MIN = { 3: 1 };              // 境界 level → 巅峰从占满分多少起
  const PEAK_TITLE = { 3: '元后巅峰' };    // 用户定的叫法（元婴后期巅峰）
  // 称号：元婴初期／中期／后期、元后巅峰
  const stageTitle = (level, stage) => {
    const realm = REALMS[level] || REALMS[0];
    const s = Math.max(0, Math.min(STAGES.length - 1, Math.floor(Number(stage) || 0)));
    return s === PEAK ? (PEAK_TITLE[realm.level] || `${realm.name}${STAGES[PEAK]}`) : `${realm.name}${STAGES[s]}`;
  };
  // 按课程改门槛（2026-11-11 习经用户：“按照现在两个班第一名的修为境界，达到化神好像有点容易了，你看下后面还有7周，是不是把化神需要的分数再往上调一调，
  //   尽量在倒数第二周的时候有1-2名同学达到化神境界。”——按线上数据外推（修炼场每天约 7—8、额外奖励），第 15 周末前几名约 1300—1450／满分 1000，
  //   化神定为 140%；政经不变）。比例可以超过 100%：修炼场和额外奖励不计入满分。与 cloudbase-pg.sql 的 ck_realm_level(points, max, course) 一致
  // 2026-11-15 用户：“现在还有6次课，你按照现在的进度，大概在倒数第2周能够有1-2位同学达到化神境界，你看下要升上化神的分数应该加到多少？”——
  //   按 11-15 线上数据重算（课堂每次约 70—80，修炼场按题库还能得的分、额外奖励按近两周、云间灵田服丹每周约 9）：第 15 周末（12-20）
  //   政经前三名约 153%—160%、习经前两名约 134%—136%（修炼场题库快做完了，11-11 按每天 7—8 外推偏高）。
  //   政经化神 90% → 155%，习经 140% → 135%；学期末大约各有 3 位同学到化神。
  // 2026-11-26 习经再提（用户：“习经的化神境界可能要再提高一下了，按照现在这个进度，下个礼拜可能很多人就能达到化神境界了，最好第十五周的时候有1-2名化神，
  //   然后跟政经一样设置元后巅峰”）——按 11-26 线上数据（两班前两名 96%、95%，满分 1000＝第一至八章；修为里额外奖励每周约 50—60、修炼场每周约 20—50）
  //   外推：范围内还剩 3 次课，第 15 周末（12-20）前几名约 156%、148%、146%、146%、145%，135% 时第 14 周就有 7 人到。习经化神 135% → 150%，
  //   第 15 周末约 1—2 人、学期末约 5 人。元后巅峰照旧从 100% 起（PEAK_MIN），一直到化神，和政经一样（政经 100%—155%，习经 100%—150%）。
  // 2027 新学期修为境界（阶段 440，2026-12-27 老师定稿）：
  //   按 2026 秋季真实生产数据全 16 周校准；2026 年因分母只算课堂 100 分导致化神超过 100%（150%/155%）。
  //   自 2027 春季学期（2027S，北京时间 2027-02-01 起新建的班级）起，全学期修为基准满分改为「课次 × 165」
  //   （课堂基础 100 ＋ 修炼场/互动/灵田等课外拓展基准 65），两门课统一按「100% 即化神」划定五境：
  //   炼气 0% → 筑基 15% → 结丹 35% → 元婴 60%（初/中/后均分 60%—85%）→ 元后巅峰 85%—100% → 化神 100%！
  //   2026 秋及以前的班级（profile = 'legacy'）永久保留原有门槛与满分算法，零改动、零回退。
  const REALM_UNIT_MAX_2027 = 165;
  const REALMS_2027 = [
    { level: 0, name: '炼气', look: '素石', min: 0 },
    { level: 1, name: '筑基', look: '青玉', min: 0.15 },
    { level: 2, name: '结丹', look: '金丹', min: 0.35 },
    { level: 3, name: '元婴', look: '紫霄', min: 0.60 },
    { level: 4, name: '化神', look: '神光', min: 1.00 },
  ];
  const REALMS_2027_BASE = [0.15, 0.35, 0.60, 0.85];
  const PEAK_MIN_2027 = { 3: 0.85 };
  function termOf(value) {
    if (typeof value === 'string' && /^\d{4}[SA]$/.test(value.trim())) return value.trim();
    const ms = typeof value === 'number' ? value : value instanceof Date ? value.getTime() : Date.parse(String(value || ''));
    if (!Number.isFinite(ms)) return '';
    const d = new Date(ms + 8 * 3600000);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    return m >= 2 && m <= 7 ? `${y}S` : `${m >= 8 ? y : y - 1}A`;
  }
  function termRank(term) {
    const m = /^(\d{4})([SA])$/.exec(String(term || '').trim());
    return m ? Number(m[1]) * 2 + (m[2] === 'A' ? 1 : 0) : 0;
  }
  function isRealm2027(meta) {
    if (!meta) return false;
    if (meta === '2027' || meta === true) return true;
    if (meta === 'legacy') return false;
    const raw = typeof meta === 'object' ? (meta.profile || meta.term || meta.class_created_at || meta.created_at) : meta;
    if (raw === '2027') return true;
    if (raw === 'legacy') return false;
    return termRank(termOf(raw)) >= 4054;   // 2027S = 2027*2 + 0 = 4054（北京时间 2027-02-01 起）
  }
  function isCourseware2027(course, chapter, classMeta) {
    if (!isRealm2027(classMeta)) return false;
    const c = String(course || '');
    const u = String(chapter || '');
    if (c === 'xjp-economy') return /^ch(?:0[1-9]|1[0-5])$/.test(u);
    if (c === 'political-economy') return /^case(?:0[1-9]|1\d|2[0-3])$/.test(u);
    return false;
  }
  function chapterPageFile(course, chapter, classMeta) {
    const u = String(chapter || '');
    return `${u}${isCourseware2027(course, u, classMeta) ? '-2027' : ''}.html`;
  }
  const REALM_MIN = { 'xjp-economy': { 4: 1.50 }, 'political-economy': { 4: 1.55 }, 'judicial-finance': { 4: 1.55 } };
  function realmsFor(course, profile) {
    if (isRealm2027(profile)) return REALMS_2027.map((realm) => ({ ...realm }));
    const over = REALM_MIN[course] || {};
    return REALMS.map((realm) => (over[realm.level] != null ? { ...realm, min: over[realm.level] } : realm));
  }
  // 宗门（2026-11-05 用户：“设置四个不同的宗门，名称你来定，不要跟凡人里面的相同……达到筑基期的同学可以让他们选择加入不同的宗门，也可以选择做散修，
  // 然后宗门也有分数和排名，加总宗门弟子的修为值就是宗门的分值……宗门是打通每门课程不同年份的……一年一年一直传承下去，允许新同学的加入。”）：
  // 键名与后台 ck_sect_members.sect 一致（sanxiu＝散修，不计入任何宗门）；宗训取自典籍原文；每门课各自一张宗门榜，历届弟子的修为一直留在宗门里
  // intro 山门简介、mottoNote 宗训释义、wayNote 宗风说明：筑基后“山门大开”选择宗门时逐一介绍（live-sect.js）
  const SECTS = [
    { key: 'fengxia', name: '枫霞谷', mark: '枫', color: '#b8462a', glow: '#ffb48a', motto: '不积跬步，无以至千里', source: '《荀子·劝学》', way: '勤修不辍，日日有进',
      intro: '谷中枫林连绵，晨霞映着红叶。谷中弟子相信：再高的境界，也是一步一步走出来的。',
      mottoNote: '不把半步半步积累起来，就到不了千里之外。学问靠一天天积累，没有捷径可走。',
      wayNote: '每天都学一点：课前读材料，课后做修炼场，小步快走，积少成多。' },
    { key: 'xuanyue', name: '玄月宗', mark: '月', color: '#4b3f9e', glow: '#c2b4ff', motto: '学而不思则罔，思而不学则殆', source: '《论语·为政》', way: '明辨深思，追根究底',
      intro: '宗门建在月下高崖，夜深时弟子们围坐论道，一个问题常常要追问到天明。',
      mottoNote: '只学不想，就会迷惑而无所得；只想不学，就会陷入空想而疑惑。学习和思考要结合起来。',
      wayNote: '遇到结论多问一句“为什么”，把道理想透，把概念之间的联系理清。' },
    { key: 'lingxi', name: '灵犀山', mark: '犀', color: '#1f7a4c', glow: '#a3e8c8', motto: '独学而无友，则孤陋而寡闻', source: '《礼记·学记》', way: '同道切磋，互助共进',
      intro: '山中灵气相通，同门心有灵犀。这里的弟子最爱结伴修行，一人想不通的，大家一起想。',
      mottoNote: '一个人闷头学习，没有朋友切磋，就会见识狭窄、所知不多。',
      wayNote: '多讨论、多发言、多分享：在辩论、圆桌和弹幕里与同学碰撞观点，互相帮助。' },
    { key: 'xinglan', name: '星澜宫', mark: '星', color: '#1d5f9a', glow: '#a6d6ff', motto: '致广大而尽精微', source: '《礼记·中庸》', way: '博观约取，胸怀全局',
      intro: '宫殿悬于星河之畔，弟子们仰观星辰、俯察万物，既看全局，也不放过细节。',
      mottoNote: '既要达到广博宏大的境界，又要穷尽精细微妙之处，大处着眼、小处着手。',
      wayNote: '广泛阅读、开阔视野，再从中提炼要点；把每个知识点放进整门课的框架里理解。' },
  ];
  const SECT_MIN_REALM = 1;   // 达到「筑基」才能拜入宗门或做散修（后台 ck_sect_join 写死同样的数）
  // 弹幕法宝（取自《凡人修仙传》）：每升到一个境界获得该境界法宝的一次使用机会（每件只能祭出一次，记在 ck_gift_uses），
  //   且每次课（同一课堂同一天）最多祭出一件；不加修为，由后台函数 ck_send_gift 核对。学生经 ck_my_gifts 查本人已祭出的法宝。
  // 投屏画面见 live-danmaku.js 的 .dm-gift-<id>；名牌写“某某 verb / 法宝名 / tail”
  const GIFTS = [
    { id: 'zhujidan', name: '筑基丹', icon: '🌕', level: 1, verb: '炼成一枚', tail: '丹香满室' },
    { id: 'qingzhu', name: '青竹蜂云剑', icon: '🗡️', level: 2, verb: '祭出', tail: '剑阵破空' },
    { id: 'fenglei', name: '风雷翅', icon: '⚡', level: 3, verb: '展开', tail: '雷遁千里' },
    { id: 'zhangtian', name: '掌天瓶', icon: '🏺', level: 4, verb: '催动', tail: '月华凝液' },
  ];
  // 弹幕字色：每升一个境界多解锁两种——炼气霜白、月银，筑基青冥、翠竹，结丹金曦、大红，元婴樱粉、紫霄，化神两种流光色；
  // 投屏页按发送人的境界核对，境界不够的选择不算。没选过时：炼气至结丹白字，元婴默认紫霄，化神默认七彩。
  // 元婴的樱粉、紫霄是“宝光字”（gem：上亮下深的宝石渐变，glow：同色辉光；投屏上每隔几秒扫过一道白光）——
  //   2026-11-22 晚 用户：“元婴独有的弹幕字体特效好像不是很明显，可以再改进一下这个紫色，显得高级一些。”原来是一种很淡的纯色，投屏上看着跟白字差不多
  // （原“赤霞”已换成大红；数据库白名单仍保留 chixia，旧记录不受影响，选过赤霞的按本境界默认色）
  const COLORS = [
    { id: 'shuangbai', name: '霜白', value: '#ffffff', level: 0 },
    { id: 'yueyin', name: '月银', value: '#dfe6ef', level: 0 },
    { id: 'qingming', name: '青冥', value: '#a8e6ff', level: 1 },
    { id: 'cuizhu', name: '翠竹', value: '#a6f5c4', level: 1 },
    { id: 'jinxi', name: '金曦', value: '#ffe08a', level: 2 },
    { id: 'dahong', name: '大红', value: '#ff3b2f', level: 2 },
    { id: 'yingfen', name: '樱粉', value: '#ffb8d8', gem: 'linear-gradient(180deg,#ffffff 0%,#ffe0ee 26%,#ffa6cd 62%,#ff7db7 100%)', glow: 'rgba(255,108,178,.66)', level: 3 },
    { id: 'zixiao', name: '紫霄', value: '#cfb4ff', gem: 'linear-gradient(180deg,#ffffff 0%,#eadcff 24%,#bb98ff 60%,#9a6dff 100%)', glow: 'rgba(146,96,255,.75)', level: 3 },
    { id: 'liujin', name: '流金', flow: 'linear-gradient(90deg,#ffe08a,#fffaf0,#ffc94a,#ffe08a)', level: 4 },
    { id: 'qicai', name: '七彩', flow: 'linear-gradient(90deg,#ffe08a,#ffb3d6,#d9c2ff,#a8e6ff,#ffe08a)', level: 4 },
  ];
  const DEFAULT_COLOR = { 3: 'zixiao', 4: 'qicai' };
  // 发送人境界 + 他选的字色 → 投屏实际用的字色（境界不够的选择不算）
  function colorFor(level, chosen) {
    const pick = COLORS.find((item) => item.id === chosen);
    if (pick && level >= pick.level) return pick;
    return COLORS.find((item) => item.id === DEFAULT_COLOR[level]) || null;
  }
  // 教师点赞：投屏上鼠标停在弹幕上可点赞；每堂课（同一课堂同一天）最多 limit 次（后台 ck_like_danmaku 核对）；
  // 被赞弹幕的发送人每个赞额外加 points 修为，每人每次课最多算 perStudent 个（额外奖励，不计入满分）
  const LIKE = { limit: 20, points: 5, perStudent: 2 };
  // 猜词游戏：每次课（同一课堂同一天）得分第一的一组（并列都算），老师在投屏页得分榜上给两人各加 points 修为（额外奖励，不计入满分）
  const WORDGAME = { points: 10 };
  // 情境猜谜抢答：老师在投屏页出题时开一轮，学生在面板里抢答，每题最多 tries 次；第一个猜中的自动加 points 修为
  // （同一课堂同一天每人最多累计 cap，额外奖励，不计入满分；后台 ck_puzzle_guess 核对）
  // 2026-12-17 老师：“取消情景猜谜的倒计时。情景猜谜获胜增加的修为值降为1。”——出题马上能抢答；每题加 1（后台 ck_puzzle_open 写死同样的数，以前加过的不动）
  const PUZZLE = { points: 1, tries: 3, cap: 20 };
  // PK 对决（替换部分案例的圆桌会议）：老师在 PK 大屏结束后给今天各局的胜者每人加 points 修为（额外奖励，不计入满分）
  const PK = { points: 5 };
  // 时间轴排排站·全班分队（2026-11-11）：得分高的一队每人加 points 修为（额外奖励，与 cloudbase-pg.sql 的 ck_tl_finish 一致）；seconds＝每题默认作答秒数
  const TIMELINE = { points: 1, seconds: 10 };
  // 辩论赛（2026-10-28 起聊天室；2026-11-05 两门课简化、取消 3v3）：① 选立场、论据卡 → ② 进本方聊天室发言、点赞（2026-11-18 起实名，不再取昵称）→ ③ 辩后投票。
  // 昵称 2—nickMax 字，每条发言 2—textMax 字、每人 gap 毫秒一条、最多 perPerson 条；学生页每 poll 毫秒刷新。
  // 加修为（额外奖励，不计入满分；后台 ck_set_debate_winners 发放）：全场点赞最多的 top 位同学各加 likes。
  // 2026-11-21 用户：“辩论赛，只有全场点赞最多的三位同学加分，胜利方不加分。这样可以避免有的同学看哪方人数最多而选择那一方，从而获胜。”
  //   辩后投票票多的一方只公布为获胜方，不再加修为（win 由 5 改为 0）；以前课上已经加的留在 ck_bonus 里，结算照常算，不追改
  // 2026-11-28（阶段 345）点赞名额：一共 slots 个，按两方聊天室人数分（每方至少 1 个），每方在本方里按赞数排，名额边上并列的平分；辩论聊天室每人只能发一次言
  //   （只算还显示着的：撤回的、被老师隐藏的不算）。top 只留给旧页面；经营沙盘、分组讨论的聊天室仍是 perPerson 条
  const DEBATE = { likes: 5, win: 0, top: 3, slots: 4, nickMax: 10, textMax: 100, gap: 5000, perPerson: 30, poll: 4000 };
  // 2026-11-20 辩论赛每一步的计时同步到学生页：沿用 3v3 辩论台留下的 ck_debate_control / ck_debate_live（表 ck_debate_matches，线上一直在，不用再执行 SQL），
  // 阶段名只能用旧的那几个，这里对照：选立场 · 论据卡＝pro_open，聊天室＝free，辩后投票＝vote，公布结果＝done
  // 2026-11-20 加“自由讨论”一步（用户：“在聊天室发言点赞前面，增加一个讨论环节，给5分钟时间让学生们讨论辩题，然后形成自己的观点”），借用阶段名 con_open
  // 2026-11-26 五步（用户：“选择立场1分钟。选择论据卡跟后面的讨论结合起来……选择论据卡+自由讨论给10分钟的时间……等学生聊天室发言点赞结束后，
  //   可以让他们看自己选择的论据卡是否跟自己的立场一致。然后再进行辩后投票。”）：prep＝选立场，talk＝选论据卡 · 自由讨论，新加 check＝论据卡对一对，借用阶段名 con_sum
  const DEBATE_STAGE = { prep: 'pro_open', talk: 'con_open', chat: 'free', check: 'con_sum', vote: 'vote', result: 'done' };
  // 辩论赛聊天室只显示姓（2026-11-27 用户：“辩论赛讨论的发言人只显示姓”）：张三 → 张同学，欧阳娜娜 → 欧阳同学；同名的同学后面加的“·07”留着（张同学·07）；
  //   不是汉字姓名的（以前取的昵称、“同学1234”）照原样。只改显示：学生页的辩论聊天室（11-27 阶段 344 起经营沙盘、分组讨论的聊天室和修为榜也用它）、
  //   投屏页的辩论看板；投屏页点“揭晓姓名”看全名
  // 2026-12-09（阶段 375）老师：“新疆同学的名字很长，在辩论赛聊天室等地方的匿名，就取姓氏的第一个字作为匿名，而不是整个姓，比如伊同学。”——
  //   名字里有间隔号的（伊力亚尔·买买提，不管有几段、用的是哪种点），或者四个字以上、又不是常见复姓的，只取第一个字：伊同学（原来有间隔号的取整个第一段，
  //   写了两个以上间隔号的、被后台截断剩一个点在末尾的认不出来，会把全名露出来）。两三个字的照旧取姓，常见复姓照旧取两个字。名字里的空格不算
  const COMPOUND_SURNAMES = ['欧阳', '司马', '上官', '诸葛', '东方', '皇甫', '尉迟', '公孙', '慕容', '长孙', '宇文', '司徒', '令狐', '夏侯', '轩辕', '端木', '独孤',
    '南宫', '西门', '百里', '呼延', '澹台', '公冶', '宗政', '濮阳', '淳于', '单于', '太叔', '申屠', '钟离', '闾丘', '东郭', '拓跋', '赫连', '万俟', '司空', '鲜于',
    '闻人', '仲孙', '第五', '左丘', '公羊', '梁丘', '段干', '巫马', '乐正', '漆雕', '颛孙', '亓官', '司寇', '羊舌', '微生', '公良', '夹谷', '宰父'];
  const NAME_DOT = /[·‧・･•∙⋅᛫⸱.。．﹒,，、_\-‐‑‒–—―−－~～/／]/;   // 间隔号的各种写法（同后台 ck_name_key 认的那些）
  function shortName(nick) {
    const s = String(nick == null ? '' : nick).trim();
    if (s.includes('同学')) return s;   // 本来就不是姓名：“同学1234”、试讲课堂的“试讲同学甲”
    const tail = (s.match(/·\d{2,4}$/) || [''])[0];   // 同名的同学后面加的学号末几位
    const name = s.slice(0, s.length - tail.length).replace(/\s+/g, '');
    const chars = Array.from(name);
    if (!chars.every((ch) => /\p{Script=Han}/u.test(ch) || NAME_DOT.test(ch)) || !/\p{Script=Han}/u.test(chars[0] || '')) return s;   // 不是汉字姓名
    if (chars.length < 2) return s;
    const dotted = chars.some((ch) => NAME_DOT.test(ch));
    const surname = !dotted && chars.length >= 3 && COMPOUND_SURNAMES.includes(chars.slice(0, 2).join('')) ? chars.slice(0, 2).join('') : chars[0];
    return `${surname}同学${tail}`;
  }
  // 经营沙盘（2026-11-03，习经案例 08 第二课时）：四个角色组聊天室沿用辩论聊天室（房间＝案例号＋b，side＝r1—r4）；
  // 经营合格时四位代表各 rep、本方指标最高的角色组里发过言的同学各 top（同一人相加，不超过 20；后台 ck_set_biz_awards 发放）；学生页每 poll 毫秒刷新
  const BIZ = { rep: 10, top: 5, poll: 3000, roles: ['r1', 'r2', 'r3', 'r4'] };
  // 分组讨论（2026-11-11，习经有圆桌会议的案例：代替弹幕表态和机制图弹幕接龙）：按四方角色分四组，各组聊天室沿用辩论聊天室（房间＝案例号＋d，side＝r1—r4）；
  // 每组点赞最多的一位（本组发言人）加 leader，本方提案被全班表决采纳的角色组里发过言的同学各加 win（同一人相加；后台 ck_set_disc_awards 发放）；学生页每 poll 毫秒刷新
  const DISCUSS = { leader: 5, win: 5, poll: 3000, roles: ['r1', 'r2', 'r3', 'r4'] };
  // 投票器（2026-10-29）：课堂工具的几组常用选项；学生页每 4 秒问一次有没有投票，投屏页每 2 秒刷新票数；结束后学生页显示 3 分钟
  // 匿名建议加修为（2026-10-29）：每个课堂第一次提交 min 字以上的建议加 points（后台 ck_submit_feedback 写死同样的数）。
  // 2026-11-24 起只递交不再加修为（用户：“匿名建议箱只递交的话不再增加修为值了，只有老师点赞才增加”），points 改为 0；以前加过的照旧计入。
  // 课程共建被老师点赞采纳仍加修为（EGG.adopt，ck_adopt_feedback）
  const FEEDBACK = { points: 0, min: 10 };
  // 隐藏彩蛋（2026-11-05，学生页“更新说明”里不写，让学生自己发现）：老师点赞采纳匿名建议可选的修为 adopt、点笑脸 mood（每人每天一次）、
  // 一周（周一至周日）登录满 days 天 week（每周一次）。后台 ck_adopt_feedback / ck_set_mood / ck_checkin_today 写死同样的数
  // 2026-11-20 点赞上限（用户：“同一位同学，上一次被点赞后，一个礼拜的时间内，最多获得20修为值……因为老师不知道是谁评论，又要防止刷分”）：
  // 同一位同学 adoptDays 天内靠点赞实际得到的修为合计不超过 adoptCap（后台 ck_adopt_recount 写死同样的数）
  const EGG = { adopt: [5, 10, 20], adoptCap: 20, adoptDays: 7, mood: 5, week: 10, days: 3 };
  // 课后心得（2026-12-17 老师：“学生撰写完课后心得，可以获得5修为值。”）：每堂课第一次交上写好的心得（③ 至少 min 个字，不算空格和标点）加 points 修为，
  // 改了再交不重复加；只算上线以后交的（后台 ck_reflect_save 写死同样的数，ck_bonus kind reflect，计入“额外加分”）
  const REFLECT = { points: 5, min: 10 };
  // 匿名建议箱的文字、样式和卡片（2026-11-05 起学生页与投屏页共用。用户：“教师版的匿名建议箱要跟学生版的一样，只是无法递交。”）
  // 2026-11-23 分成两个标签（用户：“把现有的匿名建议箱分成两个标签，一个是课程共建，另外一个是课程疑问，学生在递交的时候要求选择其中一个标签。
  //   同时在学生控制台中再做一个匿名建议箱的按钮，点击弹出后方便学生直接递交……如果被采纳直接加20修为值……
  //   把这两个标签的不同点在课程最下方的匿名建议箱中解释清楚，要简单易懂。”）：两门课都叫“匿名建议箱”，递交前必须选 build（课程共建）或 ask（课程疑问），
  //   即后台 ck_submit_feedback 的 p_kind。课程共建被老师采纳（点赞 5／10／20，同一位同学 7 天内最多 20）可以加修为：
  //   上午曾写“被采纳直接加 20”，下午用户：“这个还是改为原来的点赞模式吧，分三档，然后‘同一人 7 天内靠点赞最多 20’”，学生页只说“可以加修为”。
  //   texts(worksheet, plain)：plain＝没有修为的课程（《金融机构与市场》等），不写修为；
  //   html(FB, teacher, opts)：teacher＝投屏页（一律不能用）；opts.head、opts.mood 为 false 时不要标题、笑脸那一行（弹出的对话框）；
  //   bind(root, { FB, enabled, note, idle, send })：接上选标签、数字数、提交（send(kind, text) 返回成功的说明，出错时抛出带 userMessage 的错误）；
  //   dialog(FB, opts)：学生面板“建议箱”按钮弹出的对话框（同样的表单，没有笑脸那一行）；opts.history 时下面再加“我提过的建议”
  //     （2026-11-23 晚 用户：“学生之前提过的建议和老师的回复，在里面也还能看到”；内容由学生页读 ck_my_feedback_history 填进 [data-fbd-hist-list]）
  let fbSeq = 0;   // 同一页上几份表单（页面最后一份、对话框一份）的单选按钮各用各的 name
  const FEEDBACK_BOX = {
    texts(worksheet, plain) {
      const noReply = Boolean(plain) && !worksheet;
      return {
        tag: '匿名建议箱',
        title: '有建议、有疑问，或者只是想聊聊，都可以匿名告诉老师',
        aria: '本堂课的匿名建议箱',
        what: '建议或疑问',
        plain: Boolean(plain),
        kinds: [
          { key: 'build', name: '课程共建', lead: '和老师一起把课上好',
            desc: '对这堂课提建议：节奏快了还是慢了，更重要的是课程内容——哪里没讲清楚、案例可以换什么、还想加什么；也可以自己设计上课用的内容、题目或问题，发给老师。',
            gain: plain ? '' : '被老师采纳，可以加修为',
            placeholder: '写下你的建议，或你设计的内容、题目、问题（500 字内）' },
          { key: 'ask', name: '课程疑问', lead: '哪里不懂就问',
            desc: '这堂课哪里没听懂、没想通；或者网页、平台不会操作（比如怎么递交、在哪里看结果），都可以问。',
            gain: noReply ? '老师会在下一次课统一解答' : '老师会在下一堂课统一解答，也可能直接回复你',
            placeholder: '写下你的疑问：哪里没听懂，或者哪里不会操作（500 字内）' },
          // 2026-11-26 第三个标签：纯唠嗑（chat），不一定和课有关；anon＝选中后下面“匿名”那一行换成的话（不说采纳、不写修为）
          { key: 'chat', name: '纯唠嗑', lead: '想到什么说什么',
            desc: '跟老师分享生活、学习里的趣事，或者迷茫、困惑，随便聊聊；不一定和这堂课有关。',
            gain: noReply ? '老师会看到' : '老师会看到，也可能回复你',   // 按次上课的研究生课程工作台不设回复；概念课纯净版保留回复
            placeholder: '想聊什么就写什么：一件趣事、最近的心情，或者迷茫、困惑（500 字内）',
            anon: `老师只看到内容和提交时间，看不到是谁写的。放心聊，老师会看到${noReply ? '' : '，也可能回复你'}。` },
        ],
      };
    },
    css: `
  .clp-fb { margin: 28px 0 8px; padding: 16px 18px; border: 1.5px solid rgba(35,101,95,.35); border-radius: 12px; background: #f4f8f6; color: #201c18; font: 15px/1.6 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; text-align: left; }
  .clp-fb-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .clp-fb-tag { padding: 2px 10px; border-radius: 999px; color: #fff; background: #23655f; font-weight: 800; font-size: 13px; }
  .clp-fb-label { color: #6d6259; font-size: 13px; font-weight: 700; }
  .clp-fb h4 { margin: 8px 0 4px; font-size: 18px; line-height: 1.6; }
  .clp-fb-hint { margin: 0 0 8px; color: #4d443c; font-size: 14px; }
  .clp-fb-hint b { color: #23655f; }
  .clp-fb textarea { display: block; box-sizing: border-box; width: 100%; min-height: 96px; padding: 9px 11px; border: 1.5px solid rgba(70,51,34,.22); border-radius: 8px; background: #fff; color: #201c18; font: inherit; resize: vertical; }
  .clp-fb textarea:focus { outline: none; border-color: #23655f; }
  .clp-fb-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
  .clp-fb-count { color: #6d6259; font-size: 13px; }
  .clp-fb-left { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; min-width: 0; }
  .clp-fb-stk:empty { display: none; }
  .clp-fb-row button { padding: 9px 16px; border: 0; border-radius: 8px; color: #fff; background: #23655f; font-family: inherit; font-weight: 800; font-size: 14px; line-height: 1; cursor: pointer; }
  .clp-fb-row button[disabled], .clp-fb textarea[disabled] { opacity: .55; cursor: default; }
  .clp-fb-state { margin: 6px 0 0; color: #6d6259; font-size: 13px; }
  .clp-fb-state[data-state="ok"] { color: #23655f; font-weight: 700; }
  .clp-fb-state[data-state="error"] { color: #a4492d; font-weight: 700; }
  /* “上完这堂课，你感觉怎么样？”（2026-12-17 老师：“笑脸的选项最好做得明显一些”）：整块有底色，两张大卡片一排（脸在上、字在下），
     选中的放大、实底、打勾；没选的照常看得清，不变灰。一排最多放得下五张（390 宽的手机上每张脸也有 56 px），以后加档不用改版式 */
  .clp-mood { margin: 4px 0 14px; padding: 14px 16px 12px; border: 2px solid #efcf86; border-radius: 16px; background: linear-gradient(135deg, #fff4d6 0%, #fdf8ea 46%, #e6f4ec 100%); color: #201c18; }
  .clp-mood-q { display: block; margin: 0 0 10px; color: #5a3a10; font-size: 19px; font-weight: 800; line-height: 1.45; }
  .clp-mood-row { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 168px); gap: 12px; padding: 4px 2px; }
  .clp-mood button { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; box-sizing: border-box; min-width: 0; padding: 12px 4px 10px; border: 2px solid rgba(90,58,16,.22); border-radius: 16px; background: #fff; color: #3b2a12;
    font-family: inherit; font-weight: 800; font-size: 16px; line-height: 1.25; cursor: pointer; box-shadow: 0 3px 0 rgba(90,58,16,.12); transition: transform .15s ease, box-shadow .15s ease; }   /* 底色和字的颜色一起立刻变，不走过渡：过渡停住时（页面在后台）会出现白底白字 */
  .clp-mood button svg { display: block; width: 64px; height: 64px; }
  .clp-mood button:hover:not([disabled]) { transform: translateY(-2px); border-color: #c98a1e; box-shadow: 0 6px 14px -4px rgba(90,58,16,.35); }
  .clp-mood button:focus-visible { outline: 3px solid #1f6388; outline-offset: 3px; }
  .clp-mood button[disabled] { cursor: default; }
  .clp-mood button[aria-pressed="true"] { z-index: 1; transform: scale(1.06); color: #fff; box-shadow: 0 6px 16px -4px rgba(0,0,0,.35); }
  .clp-mood button[aria-pressed="true"][data-mood="1"] { border-color: #1f7a4a; background: #258a55; }
  .clp-mood button[aria-pressed="true"][data-mood="-1"] { border-color: #a4492d; background: #b85a35; }
  .clp-mood button[aria-pressed="true"]::after { content: "✓"; position: absolute; top: -9px; right: -7px; display: grid; place-items: center; width: 26px; height: 26px; border: 2px solid #fff; border-radius: 50%; background: #201c18; color: #fff; font-size: 15px; font-weight: 900; line-height: 1; }
  /* 选过以后（每堂课只能选一次，2026-12-03）：没选的那张只是收起阴影，字和脸照样看得清 */
  .clp-mood.is-done button[aria-pressed="false"] { border-color: rgba(90,58,16,.16); background: rgba(255,255,255,.72); box-shadow: none; }
  .clp-mood-state { display: block; margin-top: 10px; color: #5d5246; font-size: 13.5px; line-height: 1.6; }
  .clp-mood.is-done .clp-mood-state { color: #1d5a4e; font-weight: 700; }
  .clp-mood[hidden] { display: none; }
  /* 放在“课后心得”里的（两门课）：在标题和说明下面、① 的上面；印出来、存成 PDF 时不要 */
  .clp-mood.is-reflect { margin: 18px 0 22px; font: 15px/1.6 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; text-align: left; }
  @media (max-width: 520px) { .clp-mood { padding: 12px 10px 10px; } .clp-mood-q { font-size: 18px; } .clp-mood-row { grid-auto-columns: minmax(0, 1fr); gap: 8px; } .clp-mood button { padding: 10px 0 8px; } .clp-mood button svg { width: 60px; height: 60px; } }
  @media (max-width: 520px) { .clp-mood-row.is-many { gap: 3px; margin: 0 -8px; } .clp-mood-row.is-many button { padding: 8px 0 7px; border-width: 1px; font-size: 13px; } .clp-mood-row.is-many button svg { width: 56px; height: 56px; } }
  @media (prefers-reduced-motion: reduce) { .clp-mood button { transition: none; } }
  @media print { .clp-mood.is-reflect { display: none !important; } }
  /* 2026-11-23 两个标签：课程共建（琥珀色）、课程疑问（蓝色），必选一个；面板“建议箱”按钮弹出的对话框 */
  .clp-fb-step { margin: 12px 0 6px; color: #23655f; font-size: 14px; font-weight: 800; }
  .clp-fb-step span { margin-left: 4px; color: #a4492d; font-size: 13px; font-weight: 700; }
  .clp-fb-kinds { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  @media (max-width: 560px) { .clp-fb-kinds { grid-template-columns: 1fr; } }
  .clp-fb-kind { position: relative; display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 10px 12px 11px 40px; border: 2px solid rgba(70,51,34,.16); border-radius: 12px;
    background: #fff; cursor: pointer; transition: border-color .15s, background .15s, box-shadow .15s; }
  .clp-fb-kind.is-build { --fbk: #b0601a; --fbk-bg: #fff4e5; }
  .clp-fb-kind.is-ask { --fbk: #2b62ad; --fbk-bg: #edf3fc; }
  /* 2026-11-26 第三个标签“纯唠嗑”（紫色），占满一整行排在两个下面 */
  .clp-fb-kind.is-chat { --fbk: #8a4b9e; --fbk-bg: #f6eefa; grid-column: 1 / -1; }
  .clp-fb-kind input { position: absolute; left: 13px; top: 13px; width: 18px; height: 18px; margin: 0; accent-color: var(--fbk); cursor: pointer; }
  .clp-fb-kind-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
  .clp-fb-kind-top b { color: var(--fbk); font-size: 17px; line-height: 1.35; }
  .clp-fb-kind-top small { color: #6d6259; font-size: 13px; font-weight: 700; }
  .clp-fb-kind-desc { color: #3d352e; font-size: 14px; line-height: 1.6; }
  .clp-fb-kind-gain { align-self: flex-start; margin-top: 2px; padding: 2px 10px; border-radius: 999px; background: var(--fbk-bg); color: var(--fbk); font-size: 13px; font-weight: 800; line-height: 1.6; }
  .clp-fb-kind.is-build .clp-fb-kind-gain::before { content: "★ "; }
  .clp-fb-kind:hover { border-color: var(--fbk); }
  .clp-fb-kind.is-on { border-color: var(--fbk); background: var(--fbk-bg); box-shadow: 0 0 0 3px rgba(0,0,0,.05); box-shadow: 0 0 0 3px color-mix(in srgb, var(--fbk) 20%, transparent); }
  .clp-fb-kind.is-on .clp-fb-kind-gain { background: #fff; }
  .clp-fb-kind.is-off { cursor: default; opacity: .78; }
  .clp-fb-kind.is-off:hover { border-color: rgba(70,51,34,.16); }
  .clp-fb-kind:focus-within { outline: 2px solid var(--fbk); outline-offset: 2px; }
  .clp-fb-kinds.is-missing .clp-fb-kind { border-color: #c0392b; animation: clp-fb-shake .4s; }
  @keyframes clp-fb-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
  @media (prefers-reduced-motion: reduce) { .clp-fb-kinds.is-missing .clp-fb-kind { animation: none; } }
  .clp-fb-anon { margin: 8px 0 0; color: #4d443c; font-size: 13px; }
  .clp-fb-anon b { color: #23655f; }
  .clp-fbd { box-sizing: border-box; width: min(620px, calc(100vw - 20px)); max-width: none; max-height: calc(100dvh - 20px); margin: auto; padding: 0; border: 0; border-radius: 16px;
    background: #f4f8f6; color: #201c18; box-shadow: 0 24px 60px rgba(0,0,0,.32); overflow: auto; }
  .clp-fbd::backdrop { background: rgba(24,20,16,.5); }
  .clp-fbd-inner { padding: 16px 18px 14px; }
  .clp-fbd-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
  .clp-fbd-head h3 { margin: 6px 0 0; font-size: 18px; line-height: 1.5; }
  .clp-fbd-x { flex: 0 0 auto; width: 36px; height: 36px; border: 0; border-radius: 50%; background: rgba(35,101,95,.12); color: #23655f; font-family: inherit; font-size: 22px; font-weight: 700; line-height: 1; cursor: pointer; }
  .clp-fbd-x:hover { background: rgba(35,101,95,.22); }
  .clp-fbd .clp-fb { margin: 4px 0 0; padding: 0; border: 0; background: transparent; }
  /* 2026-11-23 晚：带下划线的文字按钮改成小胶囊（用户：“还有哪些带下划线的按钮，都美观一下”） */
  .clp-fbd-more { display: flex; align-items: center; gap: 4px; width: fit-content; margin: 10px auto 0; padding: 4px 14px 4px 10px; border: 1px solid rgba(35,101,95,.25); border-radius: 999px;
    background: rgba(35,101,95,.06); color: #23655f; font-family: inherit; font-size: 13px; font-weight: 700; text-decoration: none; cursor: pointer; transition: background-color .15s ease, border-color .15s ease; }
  .clp-fbd-more::before { content: ''; flex: none; width: 1em; height: 1em; background: currentColor; -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") center / contain no-repeat; }
  .clp-fbd-more:hover { background: rgba(35,101,95,.13); border-color: rgba(35,101,95,.48); }
  @media (max-width: 560px) { .clp-fbd-inner { padding: 14px 14px 12px; } .clp-fbd-head h3 { font-size: 16.5px; } }
  .clp-fbd-hist { margin: 14px 0 0; padding: 12px 0 0; border-top: 1px dashed rgba(35,101,95,.32); }
  .clp-fbd-hist-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; }
  .clp-fbd-hist-head b { color: #23655f; font-size: 15.5px; }
  .clp-fbd-hist-head small { color: #7a6f63; font-size: 12.5px; }
  .clp-fbd-hist-state { margin: 6px 0 0; color: #7a6f63; font-size: 13px; line-height: 1.6; }
  .clp-fbd-hist-state:empty { display: none; }
  .clp-fbd-hist-list { display: grid; gap: 10px; margin-top: 8px; }
  .clp-fbh-item { padding: 10px 12px; border: 1px solid rgba(35,101,95,.18); border-radius: 12px; background: #fff; }
  .clp-fbh-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; color: #7a6f63; font-size: 12.5px; }
  .clp-fbh-kind { padding: 1px 8px; border-radius: 999px; background: #e6f1ed; color: #23655f; font-weight: 800; }
  .clp-fbh-kind.is-ask { background: #eaf0fb; color: #2f5b9a; }
  .clp-fbh-kind.is-chat { background: #f4ebf8; color: #7a3f8e; }
  .clp-fbh-like { color: #9a5b0c; font-weight: 800; }
  .clp-fbh-new { color: #b8481f; font-weight: 800; }
  .clp-fbh-item blockquote { margin: 6px 0 0; padding: 0 0 0 10px; border-left: 3px solid rgba(35,101,95,.35); color: #2a2118; font-size: 14px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
  .clp-fbh-chat { display: grid; gap: 6px; margin-top: 8px; }
  .clp-fbh-chat:empty { display: none; }
  .clp-fbh-bubble { max-width: 92%; padding: 6px 10px; border-radius: 10px; font-size: 13.5px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
  .clp-fbh-bubble b { margin-right: 6px; }
  .clp-fbh-bubble small { display: block; color: #8a7f74; font-size: 11.5px; }
  .clp-fbh-bubble.is-teacher { justify-self: start; background: #e6f1ed; }
  .clp-fbh-bubble.is-me { justify-self: end; background: #f3efe6; }
  .clp-fbh-bubble.is-new { box-shadow: 0 0 0 2px rgba(184,72,31,.32); }
  .clp-fbh-none { margin: 6px 0 0; color: #8a7f74; font-size: 12.5px; }
  .clp-fbh-form { display: grid; grid-template-columns: 1fr auto; gap: 6px; align-items: end; margin-top: 8px; }
  .clp-fbh-form textarea { box-sizing: border-box; width: 100%; min-height: 44px; padding: 6px 9px; border: 1px solid rgba(70,51,34,.25); border-radius: 9px; font: inherit; font-size: 14px; resize: vertical; }
  .clp-fbh-form button { min-height: 40px; padding: 0 14px; border: 0; border-radius: 10px; background: #23655f; color: #fff; font: inherit; font-weight: 800; cursor: pointer; }
  .clp-fbh-form button[disabled] { opacity: .55; cursor: default; }
  .clp-fbh-status { grid-column: 1 / -1; min-height: 1em; margin: 0; color: #23655f; font-size: 12.5px; }
  .clp-fbh-status.is-error { color: #a4492d; }
  .clp-fbh-tools { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; }
  .clp-fbh-tools:empty { display: none; }
  .clp-fbh-form .stk-tray, .clp-fbh-form .stk-preview { grid-column: 1 / -1; margin-top: 0; }
  .clp-fb .stk-tray { margin-top: 8px; }
  `,
    // “上完这堂课，你感觉怎么样？”（2026-10-28）。2026-12-09（阶段 375）从匿名建议箱挪到“课后心得”那一块；
    //   2026-12-17 老师：“放到“① 这节课，哪个知识点让你印象最深？”前面，然后这个笑脸的选项最好做得明显一些”——在课后心得的标题和说明下面、① 的上面
    //   （placeMood），两张大卡片。页面上没有“课后心得”的仍放在建议箱里（html 的 opts.mood）。脸用 SVG 画，各种手机、电脑上样子一致；
    //   faces 里多一项就多一张卡片（一排最多五张），但后台 ck_moods 现在只收 1 和 -1
    faces: [
      { value: 1, name: '开心', svg: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle cx="32" cy="32" r="29" fill="#ffd257" stroke="#d99a16" stroke-width="2.5"/><ellipse cx="22" cy="26" rx="3.6" ry="4.8" fill="#4a3208"/><ellipse cx="42" cy="26" rx="3.6" ry="4.8" fill="#4a3208"/><path d="M16 37c3 9.500 9 14 16 14s13-4.500 16-14c-10 3-22 3-32 0z" fill="#7a2f1b"/><path d="M19.500 38.400c8 1.900 17 1.900 25 0-.5 1.900-1.200 3.400-2 4.800-6.600 1.400-14.400 1.400-21 0-.8-1.400-1.500-2.900-2-4.800z" fill="#fff"/><circle cx="13.500" cy="35" r="4" fill="#f59a7b" opacity=".65"/><circle cx="50.500" cy="35" r="4" fill="#f59a7b" opacity=".65"/></svg>' },
      { value: -1, name: '不开心', svg: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle cx="32" cy="32" r="29" fill="#a9c8e8" stroke="#5b84ae" stroke-width="2.500"/><ellipse cx="22" cy="30" rx="3.600" ry="4.600" fill="#23384d"/><ellipse cx="42" cy="30" rx="3.600" ry="4.600" fill="#23384d"/><path d="M14 22c3-1 6-3 8-5M50 22c-3-1-6-3-8-5" fill="none" stroke="#23384d" stroke-width="3" stroke-linecap="round"/><path d="M20 48c3-6 7-9 12-9s9 3 12 9" fill="none" stroke="#23384d" stroke-width="3.600" stroke-linecap="round"/></svg>' },
    ],
    mood(reflect) {
      const faces = FEEDBACK_BOX.faces;
      return `<div class="clp-mood${reflect ? ' is-reflect' : ''}" role="group" aria-label="上完这堂课，你感觉怎么样？"><span class="clp-mood-q">上完这堂课，你感觉怎么样？</span>
          <div class="clp-mood-row${faces.length > 3 ? ' is-many' : ''}">${faces.map((face) => `<button type="button" data-mood="${face.value}" aria-pressed="false" disabled>${face.svg}<span>${face.name}</span></button>`).join('')}</div>
          <small class="clp-mood-state" role="status">点一下就行。每堂课只能选一次，选了不能改；老师只看到各有多少人，看不到是谁选的。</small></div>`;
    },
    // 放进课后心得（host：学生页的 [data-reflect]、投屏页的 [data-reflect-teacher]）：标题和说明（若 2027 版含 .v27-cogflip 认知反转小结卡则在其下方）、① 的上面
    placeMood(host, row) {
      const anchor = Array.from(host.children).find((el) => el.matches('.v27-cogflip'))
        || Array.from(host.children).find((el) => el.matches('.cl-rf-head, .rf-head'));
      if (anchor) anchor.insertAdjacentElement('afterend', row); else host.insertAdjacentElement('afterbegin', row);
      return row;
    },
    moodRow() {
      const box = document.createElement('div');
      box.innerHTML = FEEDBACK_BOX.mood(true);
      return box.firstElementChild;
    },
    html(FB, teacher, opts = {}) {
      fbSeq += 1;
      const name = `clp-fbk-${fbSeq}`;
      const head = opts.head === false ? '' : `<div class="clp-fb-head"><span class="clp-fb-tag">${FB.tag}</span><span class="clp-fb-label">本堂课</span></div>
        <h4>${FB.title}</h4>`;
      const mood = opts.mood === false ? '' : FEEDBACK_BOX.mood();
      const kinds = (FB.kinds || []).map((k) => `<label class="clp-fb-kind is-${k.key} is-off"><input type="radio" name="${name}" value="${k.key}" disabled>
          <span class="clp-fb-kind-top"><b>${k.name}</b><small>${k.lead}</small></span>
          <span class="clp-fb-kind-desc">${k.desc}</span>${k.gain ? `<span class="clp-fb-kind-gain">${k.gain}</span>` : ''}</label>`).join('');
      return `${head}${mood}
        <form class="clp-fb-form"><p class="clp-fb-step">① 先选一个标签<span>（必选）</span></p>
        <div class="clp-fb-kinds" role="radiogroup" aria-label="选择标签：${(FB.kinds || []).map((k) => k.name).join('、')}">${kinds}</div>
        <p class="clp-fb-step">② 再写内容，点“匿名提交”</p>
        <textarea maxlength="500" rows="4" placeholder="先在上面选一个标签，再写内容" aria-label="${FB.aria}" disabled></textarea>
        <div class="clp-fb-row"><span class="clp-fb-left"><span class="clp-fb-stk"></span><span class="clp-fb-count">0/500</span></span><button type="submit" disabled${teacher ? ' title="教师版只能看，不能递交"' : ''}>匿名提交</button></div></form>
        <p class="clp-fb-anon"><b>匿名</b>：老师只看到内容和提交时间，看不到是谁写的。</p>
        <p class="clp-fb-state" role="status"></p>`;
    },
    bind(root, options) {
      const { FB, enabled, note, idle, send } = options;
      const form = root.querySelector('.clp-fb-form');
      const area = form.querySelector('textarea');
      const button = form.querySelector('button[type="submit"]');
      const count = form.querySelector('.clp-fb-count');
      const group = form.querySelector('.clp-fb-kinds');
      const radios = Array.from(form.querySelectorAll('.clp-fb-kind input'));
      const state = root.querySelector('.clp-fb-state');
      const anonEl = root.querySelector('.clp-fb-anon');   // 2026-11-26：选了带 anon 的标签（纯唠嗑）时，“匿名”那一行换成它的话
      const ANON = anonEl ? anonEl.innerHTML : '';
      const say = (text, kind) => { state.textContent = text || ''; state.dataset.state = kind || ''; };
      const info = (key) => (FB.kinds || []).find((k) => k.key === key) || { name: '', placeholder: '' };
      const picked = () => { const r = radios.find((item) => item.checked); return r ? r.value : ''; };
      let sending = false;
      form.addEventListener('submit', (event) => event.preventDefault());
      // 表情（2026-11-23）：输入框下面插表情、看预览；没加载表情脚本的页面（离线版等）没有这个按钮
      const SK = window.ClassLive && window.ClassLive.stickers;
      const stk = SK && SK.attach ? SK.attach(area, { host: form.querySelector('.clp-fb-stk') }) : null;
      if (!enabled) { say(note || ''); return { say }; }
      const paint = () => {
        const key = picked();
        radios.forEach((r) => {
          r.disabled = sending;
          r.closest('.clp-fb-kind').classList.toggle('is-on', r.checked);
          r.closest('.clp-fb-kind').classList.toggle('is-off', sending);
        });
        area.disabled = sending;
        area.placeholder = key ? info(key).placeholder : '先在上面选一个标签，再写内容';
        button.textContent = key ? `匿名提交到“${info(key).name}”` : '匿名提交';
        if (anonEl) anonEl.innerHTML = key && info(key).anon ? `<b>匿名</b>：${info(key).anon}` : ANON;
        count.textContent = `${area.value.length}/500`;
        button.disabled = sending || area.value.trim().length < 2;
      };
      radios.forEach((r) => r.addEventListener('change', () => {
        group.classList.remove('is-missing');
        if (state.dataset.state === 'error') say(idle || '');
        paint();
      }));
      area.addEventListener('input', paint);
      paint();
      say(idle || '');
      form.addEventListener('submit', async () => {
        const text = area.value.trim();
        if (text.length < 2 || sending) return;
        const key = picked();
        if (!key) {   // 标签必选：没选就提醒，不交
          group.classList.remove('is-missing');
          void group.offsetWidth;   // 重新播放提醒动画
          group.classList.add('is-missing');
          say(`请先在上面选一个标签：${(FB.kinds || []).map((k) => `“${k.name}”`).join('、')}，三选一。`, 'error');
          if (radios[0]) radios[0].focus();
          return;
        }
        sending = true;
        paint();
        try {
          const message = await send(key, text);
          area.value = '';
          if (stk) { stk.refresh(); stk.close(); }
          radios.forEach((r) => { r.checked = false; });   // 每一条都要重新选标签
          say(message, 'ok');
        } catch (problem) {
          say((problem && problem.userMessage) || '提交没有成功：请检查网络后再试。', 'error');
        } finally {
          sending = false;
          paint();
        }
      });
      return { say };
    },
    dialog(FB, opts = {}) {
      const dialog = document.createElement('dialog');
      dialog.className = 'clp-fbd';
      dialog.setAttribute('aria-label', FB.tag);
      dialog.innerHTML = `<div class="clp-fbd-inner"><div class="clp-fbd-head"><div><div class="clp-fb-head"><span class="clp-fb-tag">${FB.tag}</span><span class="clp-fb-label">本堂课</span></div>
        <h3>${FB.title}</h3></div><button type="button" class="clp-fbd-x" data-fbd-close aria-label="关闭">×</button></div>
        <section class="clp-fb">${FEEDBACK_BOX.html(FB, false, { head: false, mood: false })}</section>
        ${opts.history ? `<section class="clp-fbd-hist" data-fbd-hist><div class="clp-fbd-hist-head"><b>我提过的建议</b><small>只有你自己能看到，老师仍然不知道是谁写的</small></div>
          <p class="clp-fbd-hist-state" data-fbd-hist-state></p><div class="clp-fbd-hist-list" data-fbd-hist-list></div></section>` : ''}
        ${opts.more ? `<button type="button" class="clp-fbd-more" data-fbd-more>${opts.more}</button>` : ''}</div>`;
      // 对话框里打字、点击不传到页面（页面有翻页快捷键）；点灰色背景或 × 关闭（写了一半的字留着，下次打开还在）
      ['click', 'keydown', 'keyup', 'keypress', 'input'].forEach((type) => dialog.addEventListener(type, (event) => event.stopPropagation()));
      dialog.addEventListener('click', (event) => { if (event.target === dialog || event.target.closest('[data-fbd-close]')) dialog.close(); });
      document.body.appendChild(dialog);
      return dialog;
    },
  };
  const POLL = { presets: [['是', '否'], ['对', '错'], ['赞同', '反对'], ['一', '二'], ['A', 'B', 'C', 'D']], check: 4000, refresh: 2000, keep: 180000 };
  // 修炼场（2026-10-22，两门课各一个）：本班开放过某单元的课堂就开放（当前课堂，或已有学生登录上过课；之前上过的也开放；
  // 提前发布、还没开放的课堂只能查看，不开放、不计修为）；客观题当天第一次作答就答对得分，
  // 隔 gap 天以上再答对可再得一次（间隔重复，每题最多 most 次；课后自修只算一次），
  // 题目是另写的新题（与课堂正文不重复）；分值按题型：易错判断 judge、情境辨析 scene、讲给别人听 feynman（费曼学习法专用题）；
  // 每人每门课每天最多 cap 修为（额外奖励，不计入满分；后台 ck_practice_answer / essay 核对，
  // 分值写在题库里〔practice_bank.py〕，上限写在 cloudbase-pg.sql 的 ck_practice_cap，gap、most 写在 ck_practice_answer／items／home，几处要一致）。
  // 10-22 用户：“修炼场真正的作用其实是后期为了上化神用的，只有平时有累积，后期才能更早上”——上限政经 10→30、习经 3→10，并加“隔几天再答对再得一次”：
  // 天天练的同学能更早到化神（课堂得分最好的同学练满：政经约第 9 次课、习经约第 8 次课），不练到不了或要到最后，临时突击补不回来。
  // 2026-12-09（阶段 375）老师：“修炼场的上限能不能提高到32？因为题目给的分2/4/5不等，几乎每天都会有两分被浪费掉”——政经 30→32（4 分的题做到第 8 题正好 32），习经不变。
  const PRACTICE = {
    delay: 0, essayMin: 200, gap: 3, most: 2,
    // 2026-11-24 加思考辨析 think（先判断再说出道理，选项先遮住），分值同情境辨析
    // 2026-12-27 阶段 440：2027 新建政经班（profile='2027'）修炼场与习经对齐为 1/2/3 分、每日上限 16，避免刷题分数盖过整学期课堂；2026 老班维持 2/4/5、上限 32
    courses: { 'political-economy': { cap: 32, judge: 2, scene: 4, think: 4, feynman: 5 }, 'judicial-finance': { cap: 32, judge: 2, scene: 4, think: 4, feynman: 5 }, 'xjp-economy': { cap: 10, judge: 1, scene: 1, think: 1, feynman: 3 } },
    courses2027: { 'political-economy': { cap: 16, judge: 1, scene: 2, think: 2, feynman: 3 }, 'judicial-finance': { cap: 16, judge: 1, scene: 2, think: 2, feynman: 3 }, 'xjp-economy': { cap: 10, judge: 1, scene: 1, think: 1, feynman: 3 } },
    of(course, profile) {
      const table = isRealm2027(profile) ? this.courses2027 : this.courses;
      return table[course] || { cap: 10, judge: 1, scene: 1, think: 1, feynman: 3 };
    },
    // “易错判断 +2、情境辨析和思考辨析 +4、讲给别人听 +5”（分值相同的合并）
    text(course, profile) {
      const r = this.of(course, profile);
      const think = r.think == null ? r.scene : r.think;
      if (r.judge === r.scene && think === r.scene) return `易错判断、情境辨析、思考辨析每题 +${r.judge}，讲给别人听每题 +${r.feynman}`;
      return `易错判断 +${r.judge}、情境辨析${think === r.scene ? '和思考辨析' : ''} +${r.scene}${think === r.scene ? '' : `、思考辨析 +${think}`}、讲给别人听 +${r.feynman}`;
    },
  };
  // 请假：请假的那次课计基础修为（相当于签到）；没登录也没请假的课不得修为（教师工作台结算，见 live-teacher.js）
  const LEAVE = { points: 20 };
  // 这一境界有没有“巅峰”一档：2027 标尺下元婴 85%—100% 为元后巅峰；2026 标尺下下一境界门槛高于 100% 时元婴 100%—化神 为元后巅峰
  const peakFrom = (list, level, profile) => {
    const map = isRealm2027(profile) ? PEAK_MIN_2027 : PEAK_MIN;
    return level < list.length - 1 && map[level] != null && list[level + 1].min > map[level] + 1e-9 ? map[level] : null;
  };
  // 这一境界各档位各占哪一段（占满分的比例），画进度条上的刻度用：[{ stage, name, lo, hi }]
  function stageBands(level, course, profile) {
    const v27 = isRealm2027(profile);
    const list = realmsFor(course, profile);
    const at = Math.max(0, Math.min(list.length - 1, Math.floor(Number(level) || 0)));
    const lo = list[at].min;
    const top = at >= list.length - 1;
    const end = top ? Math.max(1, lo + 0.1) : list[at + 1].min;   // 这一境界到哪里为止
    const base = top ? end : (v27 ? REALMS_2027_BASE[at] : REALMS[at + 1].min);   // 初期／中期／后期三等分的上界
    const third = (base - lo) / 3;
    const peak = peakFrom(list, at, profile);
    const bands = [
      { stage: 0, name: STAGES[0], lo, hi: lo + third },
      { stage: 1, name: STAGES[1], lo: lo + third, hi: lo + 2 * third },
      { stage: 2, name: STAGES[2], lo: lo + 2 * third, hi: peak == null ? end : peak },
    ];
    if (peak != null) bands.push({ stage: PEAK, name: STAGES[PEAK], lo: peak, hi: end });
    return bands;
  }
  // 修为 → 境界：level 0—4，stage 0—2（初期／中期／后期）或 3（巅峰），within 为本境界内的进度（0—1）；
  // profile='2027' 时两门课统一按 0/15%/35%/60%/85%(元后巅峰)/100%(化神)；profile 省略或 'legacy' 时完全保持 2026 旧规则。
  function realmOf(points, max, course, profile) {
    const v27 = isRealm2027(profile);
    const list = realmsFor(course, profile);
    const ratio = max > 0 ? Math.max(0, Math.min(5, points / max)) : 0;
    let level = 0;
    list.forEach((realm) => { if (ratio >= realm.min - 1e-9) level = realm.level; });
    const lo = list[level].min;
    const hi = level < list.length - 1 ? (v27 ? REALMS_2027_BASE[level] : REALMS[level + 1].min) : Math.max(1, lo + 0.1);
    const within = hi > lo ? Math.max(0, Math.min(1, (ratio - lo) / (hi - lo))) : 1;
    const peak = peakFrom(list, level, profile);
    const stage = peak != null && ratio >= peak - 1e-9 ? PEAK : Math.min(2, Math.floor(within * 3));
    return { level, stage, ratio, within, name: list[level].name, title: stageTitle(level, stage) };
  }

  // 各境界、小层次从多少修为起（2026-12-17 老师：“修为说明里面标注达到相应等级需要的修为值（要注意这学期和下学期的可能不一样）”）：
  // max＝本班这学期的满分（老师结算时存下的那一份，境界就是按它判定的），门槛按课程与学期标尺（realmsFor、stageBands，与 realmOf 同一套）。
  function realmScale(max, course, profile) {
    const from = (share, level, stage) => {
      let tenths = Math.max(0, Math.ceil(share * max * 10 - 1e-6));
      for (let i = 0; i < 3; i += 1) {
        const got = realmOf(tenths / 10, max, course, profile);
        if (got.level > level || (got.level === level && got.stage >= stage)) break;
        tenths += 1;
      }
      return tenths / 10;
    };
    return realmsFor(course, profile).map((realm) => ({ level: realm.level, name: realm.name, look: realm.look, min: realm.min, from: from(realm.min, realm.level, 0),
      stages: stageBands(realm.level, course, profile).map((band) => ({ stage: band.stage, name: band.name, title: stageTitle(realm.level, band.stage), from: from(band.lo, realm.level, band.stage) })) }));
  }

  // 以北京时间的日期作为“这节课”的标识，例如 2026-09-30
  const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());

  const unwrap = (result) => {
    if (result && result.error) throw result.error;
    return result;
  };

  const errorText = (error) => String((error && [error.code, error.message, error.details].filter(Boolean).join(' ')) || error || '');
  // 同一题已经递交过（每题只收第一次）
  const isDuplicateError = (error) => /23505|duplicate key|already exists|已递交/i.test(errorText(error));
  // 课堂未开放或已结束提交时，数据库的行级安全会拒绝写入
  const isClosedError = (error) => !isDuplicateError(error) && /row-level security|42501|permission denied|violates|已结束提交/i.test(errorText(error));

  // 停止递交：教师在投屏页停止的题号（习经“案例号:题目”，政经为作业题目编号）；末尾 * 表示同一前缀的一组题（规则同 ck_item_stopped）
  const isStopped = (stops, key) => Array.from(stops || []).some((item) => item === key
    || (item.endsWith('*') && String(key || '').startsWith(item.slice(0, -1))));
  // ck_stopped_items / ck_stop_item 的返回值（text[]）整理成题号列表
  const stopList = (value) => {
    const out = [];
    const walk = (v) => {
      if (typeof v === 'string') {
        if (/^\{.*\}$/.test(v)) v.slice(1, -1).split(',').filter(Boolean).forEach((item) => out.push(item.replace(/^"|"$/g, '')));
        else out.push(v);
      } else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(value);
    return out;
  };

  // 课堂码：4 个字母＋4 位数字，不区分大小写
  const normalizeCode = (value) => String(value || '').replace(/\s+/g, '').toUpperCase();

  // 几章的简短写法（2026-12-17 阶段 396，0＝导论）：[0,1,2,3,5] → 导论、第一至三章、第五章
  function chapterRange(list) {
    const num = (n) => (n < 10 ? '零一二三四五六七八九'[n] : `${n < 20 ? '' : '零一二三四五六七八九'[Math.floor(n / 10)]}十${n % 10 ? '零一二三四五六七八九'[n % 10] : ''}`);
    const rest = Array.from(new Set((list || []).map(Number))).sort((a, b) => a - b);
    const out = [];
    if (rest[0] === 0) { out.push('导论'); rest.shift(); }
    while (rest.length) {
      const from = rest.shift();
      let to = from;
      while (rest.length && rest[0] === to + 1) to = rest.shift();
      out.push(from === to ? `第${num(from)}章` : `第${num(from)}${to === from + 1 ? '、' : '至'}${num(to)}章`);
    }
    return out.join('、');
  }

  // 页面所属单位：章节页 chNN（及 2027 版 chNN-2027）、案例页 caseNN（及 caseNN-2027）
  const unitOf = (path) => ((path || location.pathname).match(/([a-z]+\d{2})(?:-2027)?\.html$/) || [])[1];

  // 腾讯云开发 PostgreSQL 模式（JS SDK v3）：三张表 ck_checkins / ck_choices / ck_answers，
  // 行级安全策略保证学生只能新增、教师账号才能读取和删除（见 tools/cloudbase-pg.sql）。
  const LINGTIAN_DEV = (typeof window !== 'undefined' && window.LINGTIAN_DEV) || 'http://127.0.0.1:4100';
  function cloudbaseProvider(config) {
    if (!window.cloudbase) throw new Error('未加载 CloudBase SDK');
    const app = window.cloudbase.init({ env: config.env, region: config.region || 'ap-shanghai' });
    try {
      window.__classlive_tcb_apps = window.__classlive_tcb_apps || {};
      if (config.env) window.__classlive_tcb_apps[config.env] = app;
    } catch (_) {}
    const auth = typeof app.auth === 'function' ? app.auth() : app.auth;
    const db = app.rdb();
    const PAGE = 500;
    const POLL_MS = 5000;
    const SAFETY_MS = 30000;
    // SQL 里 case 是保留字，列名用 case_no
    const column = (key) => (key === 'case' ? 'case_no' : key);
    const toRow = (doc) => {
      const row = {};
      Object.entries(doc).forEach(([key, value]) => { row[column(key)] = key === 'choice' ? String(value) : value; });
      return row;
    };
    const fromRow = (row) => ({ ...row, case: row.case_no, ts: Number(row.ts) || Date.parse(row.created_at) || 0 });
    const filtered = (query, where) => Object.entries(where).reduce((q, [key, value]) => q.eq(column(key), value), query);
    // fetchRows 同时在读的页数上限（2026-11-26）：几张表一起读、几个标签同时在读时，最多同时发出 8 个请求，其余排队
    let reading = 0;
    const queue = [];
    const gate = async (task) => {
      if (reading >= 8) await new Promise((resolve) => queue.push(resolve));
      reading += 1;
      try {
        return await task();
      } finally {
        reading -= 1;
        const next = queue.shift();
        if (next) next();
      }
    };
    // 登录令牌约 2 小时过期，SDK 不会替数据请求自动续期：页面开久了，请求会被当成“未登录”而拒绝
    // （permission denied for table）。所以请求前每分钟最多检查一次会话（到期时由 SDK 续期），
    // 仍被当成未登录拒绝时，强制续期后再试一次；行级安全的拒绝（如课堂已结束提交）不在此列。
    let checkedAt = 0;
    const keepFresh = async (force) => {
      if (!force && Date.now() - checkedAt < 60000) return;
      checkedAt = Date.now();
      try {
        if (force && typeof auth.refreshSession === 'function') await auth.refreshSession();
        await auth.getSession();
      } catch (error) { /* 续期失败就照常请求，由页面显示错误 */ }
    };
    const isAuthError = (error) => {
      const text = errorText(error);
      return !/row-level security/i.test(text) && /permission denied for|PGRST30\d|jwt|token.{0,20}(expired|invalid)|unauthori[sz]ed|\b401\b/i.test(text);
    };
    const call = async (make) => {
      await keepFresh(false);
      try {
        return unwrap(await make());
      } catch (error) {
        if (!isAuthError(error)) throw error;
        await keepFresh(true);
        return unwrap(await make());
      }
    };
    const sessionInfo = async () => {
      const result = await auth.getSession();
      const session = result && result.data && result.data.session;
      if (!session || !session.user) return null;
      const user = session.user;
      return {
        uid: user.id || user.sub || user.uid,
        anonymous: Boolean(user.is_anonymous),
        name: (user.user_metadata && (user.user_metadata.username || user.user_metadata.name)) || user.username || user.email || '',
      };
    };

    return {
      name: 'cloudbase',
      session: sessionInfo,
      async ensureAnonymous() {
        const current = await sessionInfo();
        if (current) return current.uid;
        unwrap(await auth.signInAnonymously());
        const created = await sessionInfo();
        return created && created.uid;
      },
      async signInTeacher(username, password) {
        unwrap(await auth.signInWithPassword({ username, password }));
        return sessionInfo();
      },
      async signOut() { unwrap(await auth.signOut()); },
      // 学生换人：退出这次匿名登录（下次进课堂算新设备，要输口令）；教师账号不动
      async signOutStudent() {
        const current = await sessionInfo();
        if (current && current.anonymous) unwrap(await auth.signOut());
      },
      async add(kind, doc) {
        const row = toRow({ ...doc, ts: Date.now() });
        await call(() => db.from(COLLECTIONS[kind]).insert(row));
      },
      async addMany(kind, docs) {
        const ts = Date.now();
        const rows = docs.map((doc) => toRow({ ...doc, ts }));
        await call(() => db.from(COLLECTIONS[kind]).insert(rows));
      },
      async rpc(name, params) {
        return (await call(() => db.rpc(name, params || {}))).data;
      },
      // 云函数（2026-11-15 云间灵田：游戏后台在云函数 lingtian 里，凭数据库换来的凭证调用）
      async callFunction(name, data) {
        await keepFresh(false);
        const result = await app.callFunction({ name, data: data || {} });
        return result && result.result;
      },
      // options.limit：只取最新的若干条（按 id 倒序）；options.since：[列名, 值]，只取该列大于此值的行（增量读取）
      async fetchAll(kind, where, options = {}) {
        const base = () => {
          const query = filtered(db.from(COLLECTIONS[kind]).select('*'), where);
          return options.since ? query.gt(options.since[0], options.since[1]) : query;
        };
        const order = ORDER_BY[kind] || 'id';
        if (options.limit) {
          const result = await call(() => base().order(order, { ascending: false }).range(0, options.limit - 1));
          return (result.data || []).map(fromRow);
        }
        const rows = [];
        for (let from = 0; ; from += PAGE) {
          const result = await call(() => base().order(order, { ascending: true }).range(from, from + PAGE - 1));
          const batch = result.data || [];
          rows.push(...batch.map(fromRow));
          if (batch.length < PAGE) return rows;
        }
      },
      // 几页同时读（2026-11-26 工作台提速，用户：“教师工作台，载入修为境界等数据的时候有点卡，有点慢，你能想办法优化一下嘛？”）：
      // opts.where 等值条件；opts.in [列, 值数组]，在后台就只取这些值的行（如本班的几个课堂）；opts.columns 只取这些列（逗号分隔，默认全部）；
      // opts.since [列, 值] 只取该列大于此值的行。按 id 排序，先读第一页，满了再一批 opts.parallel（默认 4）页同时读，读到不满一页为止。
      // 读的过程中有新增或删除时，后面的页会挪动，同一行可能读到两次：按 id 去重（挪走漏掉的，下次再读时补上）
      async fetchRows(kind, opts = {}) {
        if (opts.in && !opts.in[1].length) return [];
        const make = () => {
          let query = filtered(db.from(COLLECTIONS[kind]).select(opts.columns || '*'), opts.where || {});
          if (opts.in) query = query.in(column(opts.in[0]), opts.in[1]);
          if (opts.since) query = query.gt(column(opts.since[0]), opts.since[1]);
          return query;
        };
        const page = (n) => gate(() => call(() => make().order('id', { ascending: true }).range(n * PAGE, n * PAGE + PAGE - 1))).then((result) => result.data || []);
        const parallel = Math.max(1, Math.min(8, opts.parallel || 4));
        const byId = new Map();
        const keep = (batch) => batch.forEach((row) => byId.set(String(row.id), row));
        const first = await page(0);
        keep(first);
        for (let next = 1, full = first.length >= PAGE; full; next += parallel) {
          const batches = await Promise.all(Array.from({ length: parallel }, (_, i) => page(next + i)));
          batches.forEach(keep);
          full = batches.every((batch) => batch.length >= PAGE);
        }
        return Array.from(byId.values()).sort((a, b) => Number(a.id) - Number(b.id)).map(fromRow);
      },
      // options.incremental：按 updated_at 只取有变化的行（作业快照较大，不必每次全部重读），不使用实时推送
      watch(kind, where, onChange, onError, onStatus, options = {}) {
        let closed = false;
        let live = false;
        let pending = null;
        let channel = null;
        let realtime = null;
        const known = new Map();
        let cursor = null;
        const millis = (value) => Date.parse(String(value || '').replace(/(\.\d{3})\d+/, '$1'));
        let lastRefresh = 0;
        const refresh = async () => {
          lastRefresh = Date.now();
          try {
            if (!options.incremental) {
              // 2026-11-26 起几页同时读（fetchRows，按 id 排，同 fetchAll）；另有排序的表照旧
              const rows = await (ORDER_BY[kind] ? this.fetchAll(kind, where) : this.fetchRows(kind, { where }));
              if (!closed) onChange(rows);
              return;
            }
            const rows = await this.fetchAll(kind, where, cursor ? { since: ['updated_at', cursor] } : {});
            rows.forEach((row) => known.set(String(row.id), row));
            // 回退 60 秒再读，避免并发提交时提交顺序与时间戳顺序不一致而漏掉
            const latest = Math.max(0, ...Array.from(known.values()).map((row) => millis(row.updated_at)).filter(Number.isFinite));
            cursor = latest ? new Date(latest - 60000).toISOString() : null;
            if (!closed) onChange(Array.from(known.values()));
          } catch (error) {
            if (onError) onError(error);
          }
        };
        const soon = () => { clearTimeout(pending); pending = setTimeout(refresh, 400); };
        // 实时推送连不上时关闭频道，不让 SDK 反复重连，改由定时刷新兜底
        const dropChannel = () => {
          if (channel && realtime) { try { realtime.removeChannel(channel); } catch (error) { /* 已关闭 */ } }
          channel = null;
        };
        refresh();
        if (options.incremental) {
          if (onStatus) onStatus('polling');
          const timer = setInterval(refresh, options.interval || POLL_MS);
          return () => { closed = true; clearInterval(timer); };
        }
        try {
          realtime = app.realtime();
          channel = realtime
            .channel(`${COLLECTIONS[kind]}-${Math.random().toString(36).slice(2, 8)}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: COLLECTIONS[kind], filter: `course=eq.${where.course}` }, soon)
            .subscribe((status) => {
              live = status === 'SUBSCRIBED';
              if (onStatus) onStatus(live ? 'live' : 'polling');
              if (live) soon();
              else if (status !== 'CLOSED') dropChannel();
            });
        } catch (error) {
          console.warn('[课堂后台] 实时推送不可用，改为定时刷新：', error);
          if (onStatus) onStatus('polling');
        }
        // 实时推送不可用时，每 5 秒自动刷新一次；连着实时推送时也每 30 秒补读一次（推送连接悄悄断掉、漏推时不至于一直停在旧数据上）
        const timer = setInterval(() => { if (!live || Date.now() - lastRefresh > SAFETY_MS) refresh(); }, POLL_MS);
        return () => {
          closed = true;
          clearInterval(timer);
          clearTimeout(pending);
          dropChannel();
        };
      },
      async removeAll(kind, where) {
        await call(() => filtered(db.from(COLLECTIONS[kind]).delete(), where));
      },
    };
  }

  // options.trial（2026-12-04 阶段 371 试讲模式，见下面的 trialProvider）：只有投屏页打开了“试讲模式”时由 create() 传入——
  //   数据存在 classlive-trial: 前缀下（试讲期间本页的本机记录都隔离在这个标签页里，live-trial.js；退出试讲就丢掉），
  //   不限本机网址（正式网站上的投屏页也能试讲），不和别的标签页互通，不连本机灵田测试服务；平常的本机测试（mock）仍只能在 localhost 用
  function mockProvider(options = {}) {
    const TRIAL = Boolean(options && options.trial);
    if (!TRIAL && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
      throw new Error('本机测试后台（mock）只能在 localhost 使用，不能发布');
    }
    const prefix = TRIAL ? 'classlive-trial:' : 'classlive-mock:';
    const read = (kind) => { try { return JSON.parse(localStorage.getItem(prefix + kind) || '[]'); } catch (error) { return []; } };
    const channel = !TRIAL && 'BroadcastChannel' in window ? new BroadcastChannel('classlive-mock') : null;
    const listeners = new Set();
    const notify = (kind) => listeners.forEach((listener) => { if (listener.kind === kind) listener.fire(); });
    const write = (kind, rows) => {
      localStorage.setItem(prefix + kind, JSON.stringify(rows));
      notify(kind);
      if (channel) channel.postMessage(kind);
    };
    if (channel) channel.onmessage = (event) => notify(event.data);
    window.addEventListener('storage', (event) => {
      if (event.key && event.key.startsWith(prefix)) notify(event.key.slice(prefix.length));
    });
    const matches = (doc, where) => Object.entries(where).every(([key, value]) => doc[key] === value);
    // 模拟数据库的课堂规则：加入需是当前课堂，选择与作答还需未结束提交
    const classroomState = (id) => {
      const room = read('classrooms').find((row) => row.id === id && row.is_current);
      return room ? (room.submissions_open ? 'open' : 'closed') : null;
    };
    const sidKey = (sid) => String(sid == null ? '' : sid).replace(/\s+/g, '').toUpperCase();
    const plain = (value) => String(value == null ? '' : value).replace(/\s+/g, '');
    // 姓名核对不看空白和标点（2026-11-24，同后台 ck_name_key；用户：“针对池娜尔·丽达这类名字稍微放宽一下登录的门槛，中间的标点符号输错也没关系，只要登录密码正确即可”）
    const nameKey = (value) => String(value == null ? '' : value).replace(/[\s\u00a0\u3000·‧・･•∙⋅᛫⸱·.。．,，、_\-‐‑‒–—―−－~～/／\\'"“”‘’`()（）[\]【】{}｛｝<>《》〈〉:：;；!！?？|｜*＊+＋=＝&＆#＃@＠%％^＾]/g, '');
    const nextId = (rows) => Math.max(Date.now(), ...rows.map((row) => Number(row.id) + 1 || 0));
    const sha256 = async (text) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))
      .map((b) => b.toString(16).padStart(2, '0')).join('');
    const weakPin = (pin, sid) => /^(\d)\1{3}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin) || pin === sidKey(sid).slice(-4);
    // 本人（这台设备）在某课堂最近一条核对通过、且设备仍绑定的加入记录
    // audit：旁听（2026-11-05，规则同 cloudbase-pg.sql 的 ck_my_checkin / ck_my_audit）——正式成员的写入只认非旁听记录
    // 登录与在线记录（2026-11-05，规则同 cloudbase-pg.sql 的 ck_visit_touch）：这台设备在这个课堂 3 分钟内还有活动就并进上一段，否则另起一段
    const visitTouch = (classroom, sid, name, owner, kind, auditor) => {
      const rows = read('visits');
      const last = rows.filter((v) => String(v.classroom) === String(classroom) && v.owner === owner && v.sid === sid)
        .sort((a, b) => Date.parse(b.last_at) - Date.parse(a.last_at))[0];
      const now = Date.now();
      if (last && now - Date.parse(last.last_at) < 180000) {
        last.seconds = (Number(last.seconds) || 0) + Math.min(90, Math.max(0, Math.round((now - Date.parse(last.last_at)) / 1000)));
        last.last_at = new Date(now).toISOString();
      } else {
        const room = read('classrooms').find((r) => String(r.id) === String(classroom));
        if (!room) return;
        rows.push({ id: Math.max(0, ...rows.map((v) => Number(v.id) || 0)) + 1, course: room.course, class_id: room.class_id, classroom: room.id, unit: room.chapter,
          sid, name: String(name || '').slice(0, 20), owner, kind: kind === 'ping' ? 'back' : kind, started_at: new Date(now).toISOString(), last_at: new Date(now).toISOString(), seconds: 0, auditor: Boolean(auditor) });
      }
      write('visits', rows);
    };
    const myCheckin = (uid, classroom, audit = false) => {
      const room = read('classrooms').find((row) => String(row.id) === String(classroom));
      if (!room || classStudentsClosed(room.class_id, room.course)) return null;
      const devices = read('devices');
      const mine = read('checkins').filter((row) => row.owner === uid && String(row.classroom) === String(classroom) && row.verified
        && Boolean(row.auditor) === audit
        && devices.some((d) => String(d.class_id) === String(room.class_id) && d.sid === sidKey(row.sid) && d.owner === uid));
      return mine[mine.length - 1] || null;
    };
    const memberOk = (uid, classroom, sid, name) => {
      const me = myCheckin(uid, classroom);
      const room = read('classrooms').find((row) => String(row.id) === String(classroom));
      if (room && classStudentsClosed(room.class_id, room.course)) return false;
      return Boolean(me) && sidKey(me.sid) === sidKey(sid) && nameKey(me.name) === nameKey(name);
    };
    // 请假补做（规则同 cloudbase-pg.sql 的 ck_leave_makeup / ck_makeup_open，2026-11-19）：这个学号在本班有请假，请假的日子里这个课堂上过课（别的同学正式登录过）；
    // 课堂停止或结束提交以后，本设备正式登录过这个课堂的请假同学可以补交
    const leaveMakeup = (room, sid) => Boolean(room) && read('leaves').some((l) => String(l.class_id) === String(room.class_id) && sidKey(l.sid) === sidKey(sid)
      && read('checkins').some((c) => String(c.classroom) === String(room.id) && c.verified && !c.auditor && !c.makeup && sidKey(c.sid) !== sidKey(sid)
        && String(c.session) >= String(l.start_day) && String(c.session) <= String(l.end_day)));
    const makeupOpen = (uid, classroom) => {
      const room = read('classrooms').find((row) => String(row.id) === String(classroom));
      const me = myCheckin(uid, classroom);
      return Boolean(room && me && !(room.is_current && room.submissions_open) && leaveMakeup(room, me.sid));
    };
    // 10 分钟内这台设备登录失败、申请过多（规则同 cloudbase-pg.sql 的 ck_join）
    const tooMany = (uid) => read('seclog').filter((row) => row.owner === uid && Date.now() - Date.parse(row.at) < 600000
      && ['bad_code', 'bad_sid', 'bad_name', 'bad_pin', 'request', 'pin_forgot'].includes(row.kind)).length >= 20;
    const secLog = (kind, fields) => {
      const rows = read('seclog');
      rows.push({ id: nextId(rows), at: new Date().toISOString(), kind, ...fields });
      write('seclog', rows);
    };
    const stopsOf = (classroom) => read('stops').filter((row) => String(row.classroom) === String(classroom)).map((row) => row.item).sort();
    // 解答等老师核对后显示（2026-11-26，规则同后台 ck_room_passed / ck_revealed_items / ck_item_revealed）：本机表 reveals
    const roomPassed = (classroom) => {
      const rooms = read('classrooms');
      const r1 = rooms.find((row) => String(row.id) === String(classroom));
      if (!r1 || /^exam/.test(r1.chapter || '')) return false;
      return rooms.some((r2) => r2.course === r1.course && (Number(r2.class_id) || 0) === (Number(r1.class_id) || 0) && !/^exam/.test(r2.chapter || '')
        && String(r2.created_at || '') > String(r1.created_at || '') && (r2.chapter !== r1.chapter || (Number(r2.case_no) || 0) !== (Number(r1.case_no) || 0))
        && read('checkins').some((c) => String(c.classroom) === String(r2.id)));
    };
    // 2026-11-27 本机表 revealholds（同 ck_reveal_holds）：老师点了“收回答案”的课堂，本班上了后面的课也不再自动放开
    const revealStateOf = (classroom) => {
      const mine = read('reveals').filter((row) => String(row.classroom) === String(classroom));
      const star = mine.find((row) => row.item === '*');
      const hold = read('revealholds').find((row) => String(row.classroom) === String(classroom));
      const passed = roomPassed(classroom);
      return { status: 'ok', all: Boolean(star) || (passed && !hold), published: star ? star.created_at : null, passed, held: hold ? hold.created_at : null,
        items: mine.filter((row) => row.item !== '*').map((row) => row.item).sort() };
    };
    // 收回这个课堂已经放开的全部解答（同 ck_reveal_clear）；hold 为真时记一行 revealholds
    const revealClear = (classroom, hold) => {
      write('reveals', read('reveals').filter((row) => String(row.classroom) !== String(classroom)));
      if (hold) write('revealholds', read('revealholds').filter((row) => String(row.classroom) !== String(classroom)).concat([{ classroom, created_at: new Date().toISOString() }]));
      return revealStateOf(classroom);
    };
    const itemRevealed = (classroom, key) => {
      const state = revealStateOf(classroom);
      return state.all || state.items.some((item) => item === key || (item.endsWith('*') && String(key || '').startsWith(item.slice(0, -1))));
    };
    const guard = (kind, doc, uid) => {
      const state = classroomState(doc.classroom);
      // 加入记录只能经 ck_join 写入；选择、作答、弹幕须与本人这次登录的加入记录一致
      if (kind === 'checkins' || !memberOk(uid, doc.classroom, doc.sid, doc.name)) throw new Error('new row violates row-level security policy (mock)');
      const makeup = (kind === 'choices' || kind === 'answers') && makeupOpen(uid, doc.classroom);   // 请假补做：课堂停止后也收选择、作答，停止递交的题也收
      if (!makeup && (!state || state !== 'open')) throw new Error('new row violates row-level security policy (mock)');
      if (!makeup && (kind === 'choices' || kind === 'answers') && isStopped(stopsOf(doc.classroom), `${doc.case}:${doc.item}`)) {
        throw new Error('new row violates row-level security policy (mock)');
      }
      if (kind === 'danmaku') {
        const room = read('classrooms').find((row) => row.id === doc.classroom);
        const recent = read('danmaku').some((row) => row.owner === uid && Date.now() - row.ts < 5000);
        if (!room || room.danmaku === 'off' || recent) throw new Error('new row violates row-level security policy (mock)');
      }
    };
    const isoDay = (ts) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date(Number(ts) || 0));
    const teacherOnly = () => { if (!localStorage.getItem(prefix + 'teacher')) throw new Error('只有教师账号可以管理课堂'); };
    // 学生暂停登录（2026-12-02，规则同 cloudbase-pg.sql 的 ck_students_closed）：这门课的开关关着时，教师以外一律当作没登录；
    // 课程认不出来（课堂码填错）时，只有全部课程都关着才算关着
    // 学生暂停登录（2026-12-02 课程开关 ＋ 2026-12-30 阶段 445 班级开关）：课程关着、或该门课下所有班级都关着时，课程视为暂停；单班关着时该班及对应该班的课程入口暂停
    const courseSwitchClosed = (courseSlug) => {
      const row = read('switches').find((r) => r.course === courseSlug);
      const flag = read('courseflags').find((f) => f.course === courseSlug);
      return Boolean((row && row.closed) || (flag && flag.students_closed));
    };
    const studentsClosed = (courseSlug) => {
      if (localStorage.getItem(prefix + 'teacher')) return false;
      const classes = read('classes');
      if (courseSlug) {
        if (courseSwitchClosed(courseSlug)) return true;
        const cList = classes.filter((k) => k.course === courseSlug);
        return cList.length > 0 && cList.every((k) => Boolean(k.students_closed));
      }
      if (classes.length) return classes.every((k) => Boolean(k.students_closed) || courseSwitchClosed(k.course));
      const rows = read('switches');
      return rows.length > 0 && rows.every((r) => r.closed);
    };
    const classStudentsClosed = (classId, courseSlug = null) => {
      if (localStorage.getItem(prefix + 'teacher')) return false;
      if (classId != null) {
        const k = read('classes').find((c) => String(c.id) === String(classId));
        if (k) return Boolean(k.students_closed) || studentsClosed(k.course);
      }
      return studentsClosed(courseSlug);
    };
    // 班级启用码（2026-12-09 阶段 377，同后台 ck_new_join_code）：6 位，字母数字里去掉容易看错的 0 O 1 I L Q；和别的班不重复。
    // oldClass：课堂所属的班是老班级（没有启用码）——凭课堂码的 ck_join、ck_join_apply、ck_pin_forgot 只认老班级课堂的课堂码（同后台 ck_old_class）
    const oldClass = (classId) => { const k = read('classes').find((c) => String(c.id) === String(classId)); return !(k && String(k.join_code || '').trim()); };
    const newJoinCode = (rows) => {
      const letters = 'ABCDEFGHJKMNPRSTUVWXYZ23456789';
      for (;;) {
        let code = '';
        for (let i = 0; i < 6; i += 1) code += letters[Math.floor(Math.random() * letters.length)];
        if (!(rows || []).some((row) => row.join_code === code)) return code;
      }
    };
    const newCode = () => {
      const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
      let code = '';
      for (let i = 0; i < 4; i += 1) code += letters[Math.floor(Math.random() * letters.length)];
      return code + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    };
    const updateRoom = (id, change) => {
      const rows = read('classrooms');
      const room = rows.find((row) => row.id === id);
      if (!room) throw new Error('课堂不存在');
      change(room, rows);
      room.updated_at = new Date().toISOString();
      write('classrooms', rows);
      return { ...room };
    };
    return {
      name: 'mock',
      async session() {
        const teacher = localStorage.getItem(prefix + 'teacher');
        if (teacher) return { uid: 'teacher-' + teacher, anonymous: false, name: teacher };
        const uid = localStorage.getItem(prefix + 'uid');
        return uid ? { uid, anonymous: true, name: '' } : null;
      },
      async ensureAnonymous() {
        let uid = localStorage.getItem(prefix + 'uid');
        if (!uid) { uid = 'anon-' + Math.random().toString(36).slice(2, 10); localStorage.setItem(prefix + 'uid', uid); }
        return uid;
      },
      async signInTeacher(username, password) {
        if (!username || !password) throw new Error('请输入账号和密码');
        localStorage.setItem(prefix + 'teacher', username);
        return this.session();
      },
      async signOut() { localStorage.removeItem(prefix + 'teacher'); },
      async signOutStudent() { localStorage.removeItem(prefix + 'uid'); },
      async add(kind, doc) { return this.addMany(kind, [doc]); },
      async addMany(kind, list) {
        const uid = await this.ensureAnonymous();
        let docs = list;
        docs.forEach((doc) => guard(kind, doc, uid));
        const rows = read(kind);
        if (kind === 'choices' || kind === 'answers') {
          // 规则同 cloudbase-pg.sql 的触发器 ck_stamp：学号统一成本人加入记录上的写法（时间也以后台为准，见下面的 ts）
          docs = docs.map((doc) => { const me = myCheckin(uid, doc.classroom); return me && sidKey(me.sid) === sidKey(doc.sid) ? { ...doc, sid: me.sid } : doc; });
          const taken = new Set(rows.map((row) => `${row.classroom}|${row.sid}|${row.case}|${row.item}`));
          if (docs.some((doc) => taken.has(`${doc.classroom}|${doc.sid}|${doc.case}|${doc.item}`))) {
            throw Object.assign(new Error('duplicate key value violates unique constraint (mock)'), { code: '23505' });
          }
        }
        const ts = Date.now();
        const created = new Date(ts).toISOString();
        docs.forEach((doc) => rows.push({ id: Math.random().toString(36).slice(2), owner: uid, ...(kind === 'danmaku' ? { status: 'new' } : {}), ...doc, ts, created_at: created }));
        write(kind, rows);
      },
      // 云间灵田（2026-11-15）：本机测试时，游戏云函数和 lt_* 函数转给本机灵田测试服务（lingtian/test/dev-server.cjs，连本机 PostgreSQL）；
      // 地址栏 ?as=uA 指定用本机测试库里的哪位同学（默认 uA），教师账号用 TEACHER_UID
      async callFunction(name, data) {
        if (TRIAL) throw new Error('试讲模式不连接云间灵田');
        const response = await fetch(`${LINGTIAN_DEV}/fn/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data || {}) });
        return response.json();
      },
      async rpc(name, params = {}) {
        // 2026-12-17 阶段 407：学生首页问哪些课堂还没开放
        if (name === 'ck_rooms_locked') return { status: 'ok', locked: read('classrooms').filter((r) => (params.p_ids || []).map(String).includes(String(r.id)) && r.is_current && r.entry_open === false).map((r) => r.id) };
        // 2026-12-21 阶段 420：本机离线模拟测试若写入了 ltpoints，则按封榜截止时间本地汇总（不干扰联调本机灵田服务）
        if (name === 'lt_points' && localStorage.getItem(prefix + 'ltpoints') !== null) {
          const klassF = read('classes').find((c) => String(c.id) === String(params.p_class || 0));
          const fMs = klassF && klassF.realm_frozen_at ? Date.parse(klassF.realm_frozen_at) : NaN;
          const cutoff = Number.isFinite(fMs) && Date.now() >= fMs ? fMs : null;
          const out = {};
          read('ltpoints').filter((q) => q.course === params.p_course && String(q.class_id || 0) === String(params.p_class || 0)
            && (!cutoff || !q.created_at || Date.parse(q.created_at) <= cutoff)).forEach((q) => {
            const k = sidKey(q.sid);
            out[k] = Math.round(((out[k] || 0) + (Number(q.points) || 0)) * 10) / 10;
          });
          return out;
        }
        if (/^lt_/.test(name) || name === 'ck_my_sect_role') {
          if (TRIAL) throw new Error('试讲模式不连接云间灵田');
          const as = localStorage.getItem(prefix + 'teacher') ? 'TEACHER_UID' : (new URLSearchParams(location.search).get('as') || localStorage.getItem('lingtian-dev-as') || 'uA');
          // 本机模拟课堂的编号在本机灵田测试库里不存在：lingtian-dev-room 指定换成测试库里的哪个课堂（如 4012）
          const devRoom = Number(localStorage.getItem('lingtian-dev-room')) || 0;
          if (devRoom && 'p_classroom' in params) params = { ...params, p_classroom: devRoom };
          const response = await fetch(`${LINGTIAN_DEV}/rpc/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ as, params }) });
          const out = await response.json();
          if (out && out.error) throw new Error(out.error);
          return out;
        }
        // 图谱总结选章（2026-12-17 阶段 396，规则同 tools/cloudbase-pg-20261217-图谱总结选章.sql）：本机表 refkeys（课程、种类、章、钥匙、units、版本），班级的设置在 classes 的 ref_scope
        if (name === 'ck_ref_open') {
          const teacher = Boolean(localStorage.getItem(prefix + 'teacher'));
          const uid = teacher ? 'teacher' : localStorage.getItem(prefix + 'uid');
          if (!uid) return { status: 'login' };
          const course = String(params.p_course || '');
          if (!/^[a-z0-9-]{2,40}$/.test(course) || !['graph', 'notes'].includes(params.p_kind)) return { status: 'invalid' };
          const rooms = read('classrooms');
          const classes = read('classes');
          const wanted = rooms.find((r) => String(r.id) === String(params.p_classroom));
          let klass = null;
          let audit = false;
          let seen = null;
          if (teacher) klass = wanted ? classes.find((k) => String(k.id) === String(wanted.class_id) && k.course === course) || null : null;
          else {
            if (studentsClosed(course)) return { status: 'closed' };
            const sid = sidKey(params.p_sid || '');
            const at = (id) => Math.max(0, ...rooms.filter((r) => String(r.class_id) === String(id)).map((r) => Date.parse(r.created_at || 0) || 0));
            const allDevs = read('devices').filter((d) => d.owner === uid && (!sid || d.sid === sid));
            let hadClosedClass = false;
            const mine = allDevs.map((d) => {
              const k = classes.find((x) => String(x.id) === String(d.class_id) && x.course === course);
              if (!k) return null;
              if (classStudentsClosed(k.id, k.course)) { hadClosedClass = true; return null; }
              const formal = (Array.isArray(k.roster) ? k.roster : []).some((p) => sidKey(p.sid) === d.sid);
              const asks = read('requests').filter((r) => String(r.class_id) === String(k.id) && r.sid === d.sid);
              const active = !String(k.join_code || '').trim() || read('activations').some((a) => String(a.class_id) === String(k.id) && a.sid === d.sid) || asks.some((r) => ['audit', 'approved'].includes(r.status));
              return { k, sid: d.sid, member: formal || asks.some((r) => r.status === 'audit'), audit: !formal, active };
            }).filter(Boolean).sort((a, b) => Number(b.member && b.active) - Number(a.member && a.active) || Number(b.member) - Number(a.member) || Number(a.audit) - Number(b.audit)
              || Number(Boolean(wanted) && String(b.k.id) === String(wanted.class_id)) - Number(Boolean(wanted) && String(a.k.id) === String(wanted.class_id)) || at(b.k.id) - at(a.k.id) || Number(b.k.id) - Number(a.k.id))[0];
            if (!mine) return { status: hadClosedClass ? 'closed' : 'login' };
            if (!mine.member) return { status: 'not_member' };
            if (!mine.active) return { status: 'need_activation', class_id: mine.k.id };
            klass = mine.k;
            audit = mine.audit;
            if (audit) {
              const ids = read('checkins').filter((c) => c.verified && c.auditor && sidKey(c.sid) === mine.sid).map((c) => String(c.classroom));
              seen = rooms.filter((r) => String(r.class_id) === String(klass.id) && ids.includes(String(r.id))).map((r) => r.chapter);
            }
          }
          const rows = (kind) => {
            const all = read('refkeys').filter((r) => r.course === course && r.kind === kind);
            const version = all.map((r) => r.version).sort().pop();
            const set = klass && klass.ref_scope && klass.ref_scope[kind];
            return all.filter((r) => r.version === version && (!Array.isArray(set) || set.includes(r.chapter)) && (!seen || r.units.some((u) => seen.includes(u)))).sort((a, b) => a.chapter - b.chapter);
          };
          const version = read('refkeys').filter((r) => r.course === course && r.kind === params.p_kind).map((r) => r.version).sort().pop();
          if (!version) return { status: 'nokeys' };
          return { status: 'ok', kind: params.p_kind, class_id: klass ? klass.id : null, class_name: klass ? klass.name : null, audit, teacher, version,
            keys: Object.fromEntries(rows(params.p_kind).map((r) => [String(r.chapter), r.key])), open: { graph: rows('graph').map((r) => r.chapter), notes: rows('notes').map((r) => r.chapter) } };
        }
        if (name === 'ck_ref_versions' || name === 'ck_ref_load' || name === 'ck_set_class_ref') {
          if (!localStorage.getItem(prefix + 'teacher')) throw new Error('只有教师账号可以设置');
          const keys = read('refkeys');
          const newest = (kind) => keys.filter((r) => r.course === params.p_course && r.kind === kind).map((r) => r.version).sort().pop();
          if (name === 'ck_ref_versions') return Object.fromEntries(['graph', 'notes'].map((kind) => [kind, newest(kind)]).filter(([, v]) => v));
          if (name === 'ck_ref_load') {
            if (!['graph', 'notes'].includes(params.p_kind) || !/^\d{14}-[0-9a-f]{8}$/.test(params.p_version || '') || !Array.isArray(params.p_items) || !params.p_items.length || params.p_items.length > 100) throw new Error('数据不正确');
            if (newest(params.p_kind) && newest(params.p_kind) > params.p_version) return { status: 'old', version: newest(params.p_kind) };
            const fresh = params.p_items.map((i) => ({ course: params.p_course, kind: params.p_kind, chapter: Number(i.chapter), key: i.key, units: i.units || [], version: params.p_version }));
            write('refkeys', keys.filter((r) => !(r.course === params.p_course && r.kind === params.p_kind && fresh.some((f) => f.chapter === r.chapter))).concat(fresh));
            return { status: 'ok', n: fresh.length, version: params.p_version };
          }
          const ids = Array.from(new Set((params.p_classes || []).map(String)));
          const classes = read('classes');
          const chosen = classes.filter((k) => ids.includes(String(k.id)));
          if (!ids.length) throw new Error('请先选择班级');
          if (chosen.length !== ids.length) throw new Error('班级不存在');
          if (new Set(chosen.map((k) => k.course)).size > 1) throw new Error('一次只能设置同一门课的班级');
          const tidy = (list) => Array.from(new Set(list.map(Number))).sort((a, b) => a - b);
          const scope = { ...(params.p_graph ? { graph: tidy(params.p_graph) } : {}), ...(params.p_notes ? { notes: tidy(params.p_notes) } : {}) };
          if (Object.values(scope).some((list) => list.some((c) => !(c >= 0 && c <= 99)))) throw new Error('章节不正确');
          chosen.forEach((k) => { k.ref_scope = Object.keys(scope).length ? scope : null; k.updated_at = new Date().toISOString(); });
          write('classes', classes);
          return chosen.map((k) => ({ id: k.id, name: k.name, ref_scope: k.ref_scope }));
        }
        // 学生笔记（2026-12-09 阶段 378，规则同 tools/cloudbase-pg-20261209-学生笔记.sql 的 ck_snotes_sync）：本机表 snotes（每条笔记一行）、snotecalls（每人每门课每分钟调用几次）。
        // 只有本人：这台设备在这门课某个班绑定着这个学号、学号在那个班的点名册上（旁听不算）；课程“学生登录”关着时 closed；以改动时刻晚的为准；删除只做标记
        if (name === 'ck_snotes_sync') {   // 2026-12-17 阶段 396：page 多收一个 graph
          const uid = localStorage.getItem(prefix + 'teacher') ? 'teacher' : localStorage.getItem(prefix + 'uid');
          if (!uid) return { status: 'login' };
          const course = String(params.p_course || '');
          const sid = sidKey(params.p_sid);
          if (!/^[a-z0-9-]{2,40}$/.test(course) || !/^[A-Z0-9]{4,20}$/.test(sid)) return { status: 'invalid' };
          // 2026-12-11 阶段 390：老师在课堂完整版记的笔记——页面用固定的名字 TEACHER 来问，只有教师账号能用，不看“学生登录”开关（同 cloudbase-pg-20261211-课堂完整版笔记.sql）
          const asTeacher = sid === 'TEACHER';
          if (asTeacher && uid !== 'teacher') return { status: 'login' };
          if (!asTeacher && studentsClosed(course)) return { status: 'closed' };
          const classes = read('classes');
          if (!asTeacher) {
            const matchedClasses = classes.filter((k) => k.course === course
              && read('devices').some((d) => d.owner === uid && sidKey(d.sid) === sid && String(d.class_id) === String(k.id))
              && (Array.isArray(k.roster) ? k.roster : []).some((p) => sidKey(p.sid) === sid));
            if (!matchedClasses.length) return { status: 'login' };
            if (matchedClasses.every((k) => classStudentsClosed(k.id, k.course))) return { status: 'closed' };
          }
          const changes = params.p_changes == null ? [] : params.p_changes;
          if (!Array.isArray(changes)) return { status: 'invalid' };
          if (changes.length > 200) return { status: 'invalid', why: 'too_many', max_push: 200 };
          const minute = Math.floor(Date.now() / 60000);
          const calls = read('snotecalls');
          let meter = calls.find((c) => c.course === course && c.sid === sid);
          if (!meter) { meter = { course, sid, minute, calls: 0 }; calls.push(meter); }
          meter.calls = meter.minute === minute ? meter.calls + 1 : 1;
          meter.minute = minute;
          write('snotecalls', calls);
          if (meter.calls > 40) return { status: 'busy', wait: 60 - (Math.floor(Date.now() / 1000) % 60) };
          const rows = read('snotes');
          const mineRows = rows.filter((n) => n.course === course && n.sid === sid);
          let live = mineRows.filter((n) => !n.deleted).length;
          let total = mineRows.length;
          let rev = Math.max(0, ...rows.map((n) => Number(n.rev) || 0));
          const now = Date.now();
          const json = (n) => (n.deleted ? { id: n.note_id, at: n.edited_at, del: true, rev: n.rev }
            : { id: n.note_id, unit: n.unit, page: n.page, kind: n.kind, color: n.color, quote: n.quote, body: n.body, data: n.data, at: n.edited_at, made: n.made_at, del: false, rev: n.rev });
          const num = (v) => (/^[0-9]{1,15}$/.test(String(v == null ? '' : v)) ? Number(v) : null);
          const saved = [];
          const stale = [];
          const rejected = [];
          changes.forEach((c) => {
            const id = c && typeof c === 'object' && !Array.isArray(c) ? c.id : null;
            if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{6,40}$/.test(id)) { rejected.push({ id: String(id || '').slice(0, 40), why: 'bad' }); return; }
            const at = Math.min(num(c.at) || 0, now + 300000);
            const made = num(c.made) == null ? at : Math.min(num(c.made), now + 300000);
            const del = c.del === true;
            const unit = c.unit == null ? '' : String(c.unit);
            const page = c.page == null ? 'class' : String(c.page);
            const kind = c.kind == null ? 'mark' : String(c.kind);
            const color = c.color == null ? '' : String(c.color);
            const quote = c.quote == null ? '' : String(c.quote);
            const body = c.body == null ? '' : String(c.body);
            const data = c.data && typeof c.data === 'object' && !Array.isArray(c.data) ? c.data : {};
            if (!/^([a-z]{2,8}[0-9]{2})?$/.test(unit) || !['class', 'review', 'graph'].includes(page) || !['mark', 'note'].includes(kind) || !/^[a-z]{0,10}$/.test(color)) { rejected.push({ id, why: 'bad' }); return; }
            if (Array.from(quote).length > 1000) { rejected.push({ id, why: 'quote' }); return; }
            if (Array.from(body).length > 2000) { rejected.push({ id, why: 'body' }); return; }
            if (new TextEncoder().encode(JSON.stringify(data)).length > 8000) { rejected.push({ id, why: 'data' }); return; }
            const row = rows.find((n) => n.course === course && n.sid === sid && n.note_id === id);
            if (row) {
              if (at <= row.edited_at) { stale.push(json(row)); return; }
              if (row.deleted && !del) { if (live >= 2000) { rejected.push({ id, why: 'full' }); return; } live += 1; } else if (!row.deleted && del) live -= 1;
              rev += 1;
              Object.assign(row, { unit, page, kind, color, quote, body, data, made_at: row.made_at > 0 ? row.made_at : made, edited_at: at, deleted: del, rev, owner: uid, updated_at: new Date().toISOString() });
            } else {
              if (del) { saved.push({ id, at, rev: 0 }); return; }
              if (live >= 2000 || total >= 4000) { rejected.push({ id, why: 'full' }); return; }
              rev += 1;
              rows.push({ course, sid, note_id: id, unit, page, kind, color, quote, body, data, made_at: made, edited_at: at, deleted: false, rev, owner: uid,
                created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
              live += 1;
              total += 1;
            }
            saved.push({ id, at, rev });
          });
          write('snotes', rows);
          const since = Math.max(0, Number(params.p_since) || 0);
          const after = rows.filter((n) => n.course === course && n.sid === sid && n.rev > since).sort((a, b) => a.rev - b.rev);
          const pageRows = after.slice(0, 300);
          const max = pageRows.length ? pageRows[pageRows.length - 1].rev : null;
          return { status: 'ok', saved, stale, rejected, notes: pageRows.map(json), since: max == null ? since : max, more: after.length > 300, count: live, max: 2000 };
        }
        // 学生登录：课堂码＋点名册＋4 位口令（规则同 cloudbase-pg.sql 的 ck_join）
        if (name === 'ck_join') {
          const uid = await this.ensureAnonymous();
          const now = Date.now();
          const at = new Date().toISOString();
          if (tooMany(uid)) return { status: 'too_many' };
          const code = normalizeCode(params.p_code).replace(/[^A-Z0-9]/g, '');
          const room = read('classrooms').find((row) => row.code === code && oldClass(row.class_id));   // 历史课堂的码也认，最后只给查看；新班级的课堂码当作不存在（规则同 cloudbase-pg.sql）
          if (room ? classStudentsClosed(room.class_id, room.course) : studentsClosed(null)) return { status: 'closed' };
          if (!room) { secLog('bad_code', { owner: uid, detail: code.slice(0, 12) }); return { status: 'bad_code' }; }
          const sid = sidKey(params.p_sid);
          const nm = plain(params.p_name);
          if (!/^[A-Z0-9]{4,20}$/.test(sid) || nm.length < 2 || nm.length > 20) return { status: 'invalid' };
          const klass = read('classes').find((row) => String(row.id) === String(room.class_id));
          const roster = klass && Array.isArray(klass.roster) ? klass.roster : [];
          if (!roster.length) return { status: 'no_roster' };
          let person = roster.find((item) => sidKey(item.sid) === sid);
          let audit = false;   // 旁听（2026-11-05）
          const ctx = { owner: uid, course: room.course, class_id: room.class_id, classroom: room.id, sid, name: nm };
          // 不在点名册上（2026-10-28）：只提示核对姓名和学号，不再自动申请；确实不在名单上的同学自己点“申请加入”（ck_join_apply）
          if (!person) {
            const req = read('requests').find((row) => String(row.class_id) === String(room.class_id) && row.sid === sid);
            if (req && req.status === 'pending') return { status: 'pending' };
            if (req && req.status === 'audit') {
              person = { sid: req.sid, name: req.name };
              audit = true;
            } else {
              secLog('bad_sid', ctx);
              return { status: 'not_listed', rejected: Boolean(req && req.status === 'rejected') };
            }
          }
          if (nameKey(person.name) !== nameKey(nm)) { secLog('bad_name', ctx); return { status: 'bad_name' }; }
          // 2026-11-27 阶段 344（规则同 cloudbase-pg.sql 的 ck_join）：自动控制的浏览器不让登录；浏览器类型记在设备上（本机模拟没有 IP）
          const ua = String(params.p_ua || '').trim().slice(0, 60) || null;
          if (params.p_auto) { secLog('bot', { ...ctx, detail: ['自动控制的浏览器', ua].filter(Boolean).join(' · ') }); return { status: 'bot' }; }
          // 服务器上的浏览器（2026-11-29 阶段 348，规则同 cloudbase-pg.sql 的 ck_server_env、ck_server_hold）：Linux 电脑、没有触屏，
          //   又是软件模拟的显卡（或没有 WebGL）或不是北京时间 → 不记设备、不让登录，在“新设备待允许”等老师允许（以前登录过的设备也一样）
          const env = params.p_env && typeof params.p_env === 'object' && !Array.isArray(params.p_env) ? params.p_env : null;
          const server = env ? /·Linux$/.test(ua || '') && !(Number(env.t) > 0)
            && (/(swiftshader|llvmpipe|softpipe|lavapipe|mesa offscreen|software|^none$)/i.test(String(env.g || '')) || (env.o != null && Number(env.o) !== -480)) : null;
          const serverHold = () => {
            if (!server) return null;
            const reqs = read('devreqs');
            const mine = reqs.find((row) => String(row.class_id) === String(room.class_id) && row.sid === sid && row.owner === uid);
            if (mine && mine.status === 'approved') return null;
            if (!mine) {
              reqs.push({ id: Math.max(0, ...reqs.map((row) => Number(row.id) || 0)) + 1, class_id: room.class_id, course: room.course, sid, name: person.name, owner: uid,
                ua, ip: null, devices: 0, status: 'pending', reason: 'server', created_at: at, decided_at: null });
              write('devreqs', reqs);
              secLog('device_hold', { ...ctx, detail: ['服务器上的浏览器，等老师允许', ua].filter(Boolean).join(' · ') });
            }
            return { status: mine && mine.status === 'rejected' ? 'device_rejected' : 'device_pending', reason: 'server' };
          };
          const devices = read('devices');
          const bound = devices.find((d) => String(d.class_id) === String(room.class_id) && d.sid === sid && d.owner === uid);
          if (bound) {
            bound.last_at = at;
            if (server != null) bound.server = server;
            if (env) bound.env = env;
            write('devices', devices);
            const held = serverHold();
            if (held) return held;
          } else {
            const pins = read('pins');
            let pin = pins.find((row) => String(row.class_id) === String(room.class_id) && row.sid === sid);
            if (pin && pin.locked_until && Date.parse(pin.locked_until) > now) return { status: 'locked', until: pin.locked_until, teacher: (pin.locks || 0) >= 3 };
            if (!pin || !pin.pin_hash) {
              // 老师同意了“忘记口令”申请：只有提出申请的那台设备能设新口令
              if (pin && pin.reset_owner && pin.reset_owner !== uid) return { status: 'reset_other' };
              const fresh = String(params.p_new_pin || '');
              if (!/^\d{4}$/.test(fresh)) return { status: 'set_pin' };
              if (weakPin(fresh, sid)) return { status: 'weak_pin' };
              const salt = Math.random().toString(36).slice(2);
              if (!pin) { pin = { class_id: room.class_id, sid }; pins.push(pin); }
              Object.assign(pin, { pin_hash: await sha256(`${salt}:${fresh}`), salt, fails: 0, locks: 0, locked_until: null, set_at: at, updated_at: at, reset_owner: null });
              write('pins', pins);
              secLog('pin_set', ctx);
            } else {
              const typed = String(params.p_pin || '');
              const ask = read('pinreqs').find((row) => String(row.class_id) === String(room.class_id) && row.sid === sid && row.owner === uid);
              const forgot = ask ? ask.status : null;
              if (!/^\d{4}$/.test(typed)) return { status: 'need_pin', forgot };
              if (await sha256(`${pin.salt}:${typed}`) !== pin.pin_hash) {
                // 连续输错 10 次锁定：第一次 15 分钟、第二次 1 小时、第三次起须教师解锁
                const count = (pin.fails || 0) + 1;
                const locks = pin.locks || 0;
                const minutes = count < 10 ? 0 : locks === 0 ? 15 : locks === 1 ? 60 : 10 * 365 * 24 * 60;
                const until = minutes ? new Date(now + minutes * 60000).toISOString() : null;
                Object.assign(pin, { fails: until ? 0 : count, locks: locks + (until ? 1 : 0), locked_until: until, updated_at: at });
                write('pins', pins);
                secLog(until ? 'locked' : 'bad_pin', { ...ctx, detail: !until ? null : locks === 0 ? '15 分钟' : locks === 1 ? '1 小时' : '须教师解锁' });
                return until ? { status: 'locked', until, teacher: locks >= 2 } : { status: 'bad_pin', left: 10 - count, forgot };
              }
              Object.assign(pin, { fails: 0, locks: 0, updated_at: at });
              write('pins', pins);
              // 新设备上限：7 天内已有 5 台新设备，再用新设备登录要老师允许（ck_device_requests）
              const recent = read('devices').filter((d) => String(d.class_id) === String(room.class_id) && d.sid === sid && now - Date.parse(d.first_at || 0) < 7 * 86400000).length;
              if (recent >= 5) {
                const reqs = read('devreqs');
                const mine = reqs.find((row) => String(row.class_id) === String(room.class_id) && row.sid === sid && row.owner === uid);
                if (!mine || mine.status !== 'approved') {
                  if (!mine) {
                    reqs.push({ id: Math.max(0, ...reqs.map((row) => Number(row.id) || 0)) + 1, class_id: room.class_id, course: room.course, sid, name: person.name, owner: uid,
                      ua, ip: null, devices: recent, status: 'pending', created_at: at, decided_at: null });
                    write('devreqs', reqs);
                    secLog('device_hold', { ...ctx, detail: '7 天内新设备满 5 台，等老师允许' });
                  }
                  return { status: mine && mine.status === 'rejected' ? 'device_rejected' : 'device_pending' };
                }
              }
              secLog('new_device', { ...ctx, detail: ua });
            }
            const held = serverHold();
            if (held) return held;
            const fresh = read('devices');
            fresh.push({ class_id: room.class_id, sid, owner: uid, first_at: at, last_at: at, ua, server, env });
            write('devices', fresh);
          }
          const makeup = !room.is_current && !audit && leaveMakeup(room, person.sid);   // 请假补做（2026-11-19）
          const roomKlass = read('classes').find((row) => String(row.id) === String(room.class_id));
          const classCreatedAt = (roomKlass && roomKlass.created_at) || null;
          visitTouch(room.id, sid, person.name, uid, room.is_current || makeup ? 'login' : 'view', audit);
          if (!room.is_current && !makeup) {   // 历史课堂：只查看，不记登录
            secLog('view_past', ctx);
            return { status: 'view', classroom: room.id, course: room.course, chapter: room.chapter, case_no: room.case_no || null, room_name: room.name, pwd_hash: '', name: person.name, sid: person.sid, audit, class_created_at: classCreatedAt };
          }
          const rows = read('checkins');
          rows.push({ id: nextId(rows), owner: uid, course: room.course, session: today(), name: person.name, sid: person.sid, page: room.chapter, path: '/',
            ts: now, classroom: room.id, class_name: String(params.p_class || '').trim().slice(0, 40) || null,
            group_name: String(params.p_group || '').trim().slice(0, 20) || null, verified: true, auditor: audit, makeup });
          write('checkins', rows);
          if (makeup) secLog('makeup', ctx);
          return { status: 'ok', classroom: room.id, course: room.course, chapter: room.chapter, case_no: room.case_no || null, room_name: room.name,
            submissions_open: room.submissions_open, danmaku: room.danmaku, pwd_hash: '', name: person.name, sid: person.sid, audit, makeup, class_created_at: classCreatedAt };
        }
        // 申请加入、忘记口令（规则同 cloudbase-pg.sql 的 ck_join_apply / ck_pin_forgot / ck_decide_pin_request）
        if (name === 'ck_join_apply' || name === 'ck_pin_forgot') {
          const uid = await this.ensureAnonymous();
          const at = new Date().toISOString();
          if (tooMany(uid)) return { status: 'too_many' };
          const code = normalizeCode(params.p_code).replace(/[^A-Z0-9]/g, '');
          const room = read('classrooms').find((row) => row.code === code && oldClass(row.class_id));   // 新班级的课堂码当作不存在（2026-12-09 阶段 377）
          if (room ? classStudentsClosed(room.class_id, room.course) : studentsClosed(null)) return { status: 'closed' };
          if (!room) { secLog('bad_code', { owner: uid, detail: code.slice(0, 12) }); return { status: 'bad_code' }; }
          const sid = sidKey(params.p_sid);
          const nm = plain(params.p_name);
          if (!/^[A-Z0-9]{4,20}$/.test(sid) || nm.length < 2 || nm.length > 20) return { status: 'invalid' };
          const klass = read('classes').find((row) => String(row.id) === String(room.class_id));
          const roster = klass && Array.isArray(klass.roster) ? klass.roster : [];
          if (!roster.length) return { status: 'no_roster' };
          const person = roster.find((item) => sidKey(item.sid) === sid);
          const ctx = { owner: uid, course: room.course, class_id: room.class_id, classroom: room.id, sid, name: nm };
          const sameClass = (row) => String(row.class_id) === String(room.class_id);
          if (name === 'ck_join_apply') {
            if (person) return { status: 'listed' };
            const reqs = read('requests');
            const req = reqs.find((row) => sameClass(row) && row.sid === sid);
            if (req && req.status === 'pending') return { status: 'pending' };
            if (req && req.status === 'audit') return { status: 'audit' };   // 已允许旁听，直接登录（2026-11-05）
            if (reqs.filter((row) => sameClass(row) && row.status === 'pending').length >= 100) return { status: 'too_many' };
            const fields = { name: nm, class_name: String(params.p_class || '').trim().slice(0, 40) || null, owner: uid, status: 'pending', created_at: at, decided_at: null };
            if (req) Object.assign(req, fields);
            else reqs.push({ id: nextId(reqs), class_id: room.class_id, course: room.course, sid, ...fields });
            write('requests', reqs);
            secLog('request', ctx);
            return { status: 'pending' };
          }
          if (!person) return { status: 'not_listed' };
          if (nameKey(person.name) !== nameKey(nm)) { secLog('bad_name', ctx); return { status: 'bad_name' }; }
          if (read('devices').some((d) => sameClass(d) && d.sid === sid && d.owner === uid)) return { status: 'no_need' };
          const pin = read('pins').find((row) => sameClass(row) && row.sid === sid);
          if (!pin || (!pin.pin_hash && (!pin.reset_owner || pin.reset_owner === uid))) return { status: 'no_pin' };
          const asks = read('pinreqs');
          const ask = asks.find((row) => sameClass(row) && row.sid === sid);
          if (ask && ask.status === 'pending' && ask.owner === uid) return { status: 'pending' };
          if (asks.filter((row) => sameClass(row) && row.status === 'pending').length >= 100) return { status: 'too_many' };
          const fields = { name: person.name, owner: uid, status: 'pending', created_at: at, decided_at: null };
          if (ask) Object.assign(ask, fields);
          else asks.push({ id: nextId(asks), class_id: room.class_id, course: room.course, sid, ...fields });
          write('pinreqs', asks);
          secLog('pin_forgot', { ...ctx, name: person.name });
          return { status: 'pending' };
        }
        // 免课堂码登录、“我的课堂”、班级启用码（2026-12-09 阶段 377，规则同 cloudbase-pg-20261209-免课堂码登录.sql 的 ck_login、ck_my_hub、ck_enter、
        //   ck_activate、ck_logout、ck_login_forgot、ck_audit_apply）。本机表：classes（join_code：空＝老班级）、activations（谁在哪个班输过启用码）、
        //   ltopen（[{course, enabled}]，代替灵田设置）。登录和口令是“这位同学”的，不看班级启用没启用；启用码在“我的课堂”里按班级输。
        // 2026-12-11 阶段 387 旁听凭课堂码（规则同 cloudbase-pg-20261211-旁听凭课堂码.sql）：旁听同学每堂课输一次这堂课的课堂码（ck_audit_unlock），
        //   “解锁过”＝他在这堂课有一条旁听的加入记录；“我的课堂”对旁听的班只给解锁过的课堂、不给复习资料（audit_code），ck_enter 没解锁返回 audit_code
        if (['ck_login', 'ck_my_hub', 'ck_enter', 'ck_activate', 'ck_logout', 'ck_login_forgot', 'ck_audit_apply', 'ck_audit_unlock', 'ck_student_page_guard'].includes(name)) {
          const uid = await this.ensureAnonymous();
          const at = new Date().toISOString();
          const now = Date.now();
          const classes = read('classes');
          const klassOf = (id) => classes.find((k) => String(k.id) === String(id));
          const rosterOf = (k) => (k && Array.isArray(k.roster) ? k.roster : []);
          const allClosed = () => classes.length > 0 && !classes.some((k) => !classStudentsClosed(k.id, k.course));
          const auditReq = (classId, sid) => read('requests').find((r) => String(r.class_id) === String(classId) && r.sid === sid && r.status === 'audit');
          if (name === 'ck_student_page_guard') {
            if (localStorage.getItem(prefix + 'teacher')) return { status: 'ok' };
            const crs = String(params.p_course || '').trim();
            if (!crs || studentsClosed(crs)) return { status: 'closed' };
            if (params.p_classroom != null && params.p_classroom !== '') {
              const rm = read('classrooms').find((r) => String(r.id) === String(params.p_classroom));
              if (rm && classStudentsClosed(rm.class_id, rm.course)) return { status: 'closed' };
            }
            const wantSid = params.p_sid ? sidKey(params.p_sid) : '';
            const crsClasses = classes.filter((k) => k.course === crs);
            if (crsClasses.length) {
              const devs = read('devices');
              const rooms = read('classrooms');
              const checkins = read('checkins');
              const matched = crsClasses.filter((k) =>
                devs.some((d) => String(d.class_id) === String(k.id) && d.owner === uid && (!wantSid || d.sid === wantSid))
                || checkins.some((c) => c.owner === uid && c.verified && (!wantSid || sidKey(c.sid) === wantSid)
                  && rooms.some((r) => String(r.id) === String(c.classroom) && String(r.class_id) === String(k.id)))
                || (wantSid && (rosterOf(k).some((x) => sidKey(x.sid) === wantSid) || Boolean(auditReq(k.id, wantSid))))
              );
              if (matched.length && matched.every((k) => classStudentsClosed(k.id, k.course))) return { status: 'closed' };
            }
            return { status: 'ok' };
          }
          // 名下的班级：点名册上学号、姓名都对得上的，加上老师允许旁听的（同 ck_person_classes）
          const personClasses = (sid, nm) => {
            if (!nameKey(nm)) return [];
            const out = [];
            classes.forEach((k) => {
              const p = rosterOf(k).find((x) => sidKey(x.sid) === sid);
              if (p) { if (nameKey(p.name) === nameKey(nm)) out.push({ class_id: k.id, course: k.course, person_name: p.name, person_sid: p.sid, audit: false }); return; }
              const q = auditReq(k.id, sid);
              if (q && nameKey(q.name) === nameKey(nm)) out.push({ class_id: k.id, course: k.course, person_name: q.name, person_sid: q.sid, audit: true });
            });
            return out;
          };
          // 已启用（同 ck_class_active）：老班级（没有启用码），或输过启用码，或老师允许过（旁听、加进点名册）
          const isActive = (classId, sid) => {
            const k = klassOf(classId);
            return !(k && String(k.join_code || '').trim()) || read('activations').some((a) => String(a.class_id) === String(classId) && a.sid === sid)
              || read('requests').some((r) => String(r.class_id) === String(classId) && r.sid === sid && ['audit', 'approved'].includes(r.status));
          };
          // 失败按次数算：一次调用在几个班各记一条，用同一个时刻
          const failCount = () => new Set(read('seclog').filter((row) => row.owner === uid && now - Date.parse(row.at) < 600000
            && ['bad_code', 'bad_sid', 'bad_name', 'bad_pin', 'request', 'pin_forgot', 'bot', 'bad_join'].includes(row.kind)).map((row) => row.at)).size;
          const log = (kind, fields) => { const rows = read('seclog'); rows.push({ id: nextId(rows), at, kind, owner: uid, ...fields }); write('seclog', rows); };
          const lastRoomAt = (classId) => Math.max(0, ...read('classrooms').filter((r) => String(r.class_id) === String(classId)).map((r) => Date.parse(r.created_at || 0) || 0));
          // “我的课堂”的数据（同 ck_hub_data，不含任何钥匙、启用码）
          const hubData = (sid) => {
            const devices = read('devices');
            const rooms = read('classrooms');
            const checkins = read('checkins');
            const opened = (roomId) => checkins.some((c) => String(c.classroom) === String(roomId) && c.verified);
            let who = null;
            let psid = null;
            let devWho = null;
            let devPsid = null;
            let closed = false;
            const list = [];
            const lgPending = [];
            classes.filter((k) => devices.some((d) => String(d.class_id) === String(k.id) && d.sid === sid && d.owner === uid))
              .sort((a, b) => lastRoomAt(b.id) - lastRoomAt(a.id) || Number(b.id) - Number(a.id))
              .forEach((k) => {
                const p = rosterOf(k).find((x) => sidKey(x.sid) === sid);
                const q = p ? null : auditReq(k.id, sid);
                if (!p && !q) return;
                devWho = devWho || (p || q).name;
                devPsid = devPsid || (p || q).sid;
                if (classStudentsClosed(k.id, k.course)) { closed = true; return; }
                const audit = !p;
                who = who || (p || q).name;
                psid = psid || (p || q).sid;
                if (!isActive(k.id, sid)) { list.push({ class_id: k.id, course: k.course, class_name: k.name, created_at: k.created_at || null, audit, active: false }); return; }
                const mine = rooms.filter((r) => String(r.class_id) === String(k.id));
                const makeupOk = (r) => !r.is_current && !audit && leaveMakeup(r, sid);
                // 旁听的班（阶段 387）：只给解锁过的课堂——有他在这堂课的旁听加入记录
                const unlocked = (r) => checkins.some((c) => String(c.classroom) === String(r.id) && c.verified && c.auditor && sidKey(c.sid) === sid);
                const live = (r) => (audit ? Boolean(r.is_current) && unlocked(r) : r.is_current || makeupOk(r));
                const open = mine.filter(live).map((r) => ({ classroom: r.id, name: r.name, chapter: r.chapter, case_no: r.case_no || null,
                  submissions_open: Boolean(r.submissions_open), deadline: r.deadline || null, makeup: !r.is_current, at: r.created_at || null,
                  today: checkins.some((c) => String(c.classroom) === String(r.id) && c.owner === uid && c.verified && c.session === today() && sidKey(c.sid) === sid) }))
                  .sort((a, b) => Number(a.makeup) - Number(b.makeup) || String(b.at || '').localeCompare(String(a.at || '')));
                const busy = new Set(mine.filter(live).map((r) => `${r.chapter}|${Number(r.case_no) || 0}`));
                const pastMap = new Map();
                mine.filter((r) => !r.is_current && opened(r.id) && (!audit || unlocked(r)) && !busy.has(`${r.chapter}|${Number(r.case_no) || 0}`))
                  .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')) || Number(b.id) - Number(a.id))
                  .forEach((r) => { const key = `${r.chapter}|${Number(r.case_no) || 0}`; if (!pastMap.has(key)) pastMap.set(key, r); });
                const past = Array.from(pastMap.values()).map((r) => ({ classroom: r.id, name: r.name, chapter: r.chapter, case_no: r.case_no || null, at: r.created_at || null }))
                  .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
                const ref = audit ? null : mine.filter((r) => !/^exam/.test(r.chapter) && (r.is_current || opened(r.id)))
                  .sort((a, b) => Number(Boolean(b.is_current)) - Number(Boolean(a.is_current)) || String(b.created_at || '').localeCompare(String(a.created_at || '')) || Number(b.id) - Number(a.id))[0];
                const ids = new Set(mine.map((r) => String(r.id)));
                const mineRoom = audit ? null : checkins.filter((c) => c.owner === uid && c.verified && !c.auditor && sidKey(c.sid) === sid && ids.has(String(c.classroom)))
                  .sort((a, b) => Number(b.id) - Number(a.id))[0];
                const lt = read('ltopen').some((row) => row.course === k.course && row.enabled);
                let lgDone = null;
                if (!audit && ['xjp-economy', 'political-economy', 'judicial-finance', 'fin-default'].includes(k.course)) {
                  const tRow = read('linggentests').find((t) => t.course === k.course && String(t.class_id) === String(k.id) && sidKey(t.sid) === sid);
                  if (tRow) lgDone = { lg_tier: tRow.lg_tier, lg_name: tRow.lg_name, assigned_sect: tRow.assigned_sect };
                  else if (k.linggen_test_enabled) {
                    lgPending.push({ class_id: k.id, course: k.course, class_name: k.name, sid, name: (p && p.name) || who || '' });
                  }
                }
                list.push({ class_id: k.id, course: k.course, class_name: k.name, created_at: k.created_at || null, audit, active: true, open, past,
                  ref: ref ? { classroom: ref.id, chapter: ref.chapter, case_no: ref.case_no || null } : null, mine: mineRoom ? mineRoom.classroom : null, lingtian: lt && !audit, audit_code: audit, refs: audit ? null : k.ref_scope || null, linggen_done: lgDone });
              });
            const checkWho = who || devWho;
            const attach = Boolean(checkWho) && personClasses(sid, checkWho).some((pc) => !classStudentsClosed(pc.class_id, pc.course)
              && !devices.some((d) => String(d.class_id) === String(pc.class_id) && d.sid === sid && d.owner === uid));
            if (!list.length) {
              if (attach && devWho) return { status: 'attach', name: devWho, sid: devPsid || sid };
              return { status: closed ? 'closed' : 'login' };
            }
            let cpShare = null;
            try { cpShare = JSON.parse(localStorage.getItem(prefix + 'campus_share') || 'null'); } catch (_) {}
            const campusVisible = cpShare && typeof cpShare.student_visible === 'boolean' ? cpShare.student_visible : true;
            const campusQuidditch = cpShare && typeof cpShare.student_quidditch === 'boolean' ? cpShare.student_quidditch : false;
            return { status: 'ok', name: who, sid: psid, today: today(), classes: list, attach, campus_visible: campusVisible, campus_quidditch: campusQuidditch, linggen_pending: lgPending };
          };
          const deviceSid = (classId, want) => read('devices').filter((d) => d.owner === uid && (classId == null || String(d.class_id) === String(classId)) && (!want || d.sid === want))
            .sort((a, b) => Date.parse(b.last_at || 0) - Date.parse(a.last_at || 0))[0];
          if (name === 'ck_logout') {
            const devices = read('devices');
            let removed = 0;
            let kept = 0;
            const left = devices.filter((d) => {
              if (d.owner !== uid) return true;
              const k = klassOf(d.class_id);
              if (k && classStudentsClosed(k.id, k.course)) { kept += 1; return true; }
              removed += 1;
              log('logout', { course: k ? k.course : null, class_id: d.class_id, sid: d.sid, detail: '学生退出登录（这台设备以后要重新输密码）' });
              return false;
            });
            write('devices', left);
            return { status: 'ok', removed, kept };
          }
          if (name === 'ck_my_hub') {
            if (allClosed()) return { status: 'closed' };
            const want = params.p_sid ? sidKey(params.p_sid) : '';
            const dev = (want && deviceSid(null, want)) || deviceSid(null, '');
            return dev ? hubData(dev.sid) : { status: 'login' };
          }
          if (name === 'ck_audit_unlock') {
            // 旁听同学在“我的课堂”输这堂课的课堂码（同 ck_audit_unlock(p_code, p_sid)）：课堂码不对、或者对但不是他旁听的班，都是 bad_code
            if (allClosed()) return { status: 'closed' };
            if (failCount() >= 20) return { status: 'too_many' };
            const code = String(params.p_code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
            const dev = deviceSid(null, params.p_sid ? sidKey(params.p_sid) : '');
            if (!dev) return { status: 'login' };
            const sid = dev.sid;
            const room = code ? read('classrooms').find((r) => String(r.code || '').toUpperCase() === code && r.class_id != null) : null;
            const k = room ? klassOf(room.class_id) : null;
            const q = room && !rosterOf(k).some((x) => sidKey(x.sid) === sid) && deviceSid(room.class_id, sid) ? auditReq(room.class_id, sid) : null;
            if (!q) {
              log('bad_code', { course: room ? room.course : null, class_id: room ? room.class_id : null, classroom: room ? room.id : null, sid,
                detail: room ? '旁听：课堂码对，但不是这位同学旁听的班（我的课堂）' : '旁听：课堂码不对（我的课堂）' });
              return { status: 'bad_code' };
            }
            if (classStudentsClosed(room.class_id, room.course)) return { status: 'closed' };
            if (!room.is_current) return { status: 'ended', room_name: room.name };
            if (room.entry_open === false) throw new Error('老师还没有开放这个课堂');
            const checkins = read('checkins');
            if (!checkins.some((c) => String(c.classroom) === String(room.id) && c.verified && c.auditor && sidKey(c.sid) === sid)) {
              checkins.push({ id: nextId(checkins), owner: uid, course: room.course, session: today(), name: q.name, sid: q.sid, page: room.chapter, path: '/', ts: now,
                classroom: room.id, class_name: k ? String(k.name).slice(0, 40) : null, group_name: null, verified: true, auditor: true, makeup: false, created_at: at });
              write('checkins', checkins);
              log('audit_unlock', { course: room.course, class_id: room.class_id, classroom: room.id, sid, name: String(q.name).slice(0, 20), detail: '旁听：输对课堂码，进入这堂课' });
            }
            return { ...(await this.rpc('ck_enter', { p_classroom: room.id, p_purpose: null, p_sid: sid })), unlocked: true };
          }
          if (name === 'ck_enter') {
            const purpose = String(params.p_purpose || '').trim() || 'class';
            if (!['class', 'graph', 'notes'].includes(purpose)) return { status: 'invalid' };
            const room0 = read('classrooms').find((r) => String(r.id) === String(params.p_classroom));
            const swap = room0 && purpose !== 'class' && room0.entry_open === false;   // 待开放：图谱、总结改用本班别的已开放课堂
            const room = swap ? read('classrooms').filter((r) => String(r.class_id) === String(room0.class_id) && r.entry_open !== false && (r.is_current || read('checkins').some((c) => String(c.classroom) === String(r.id)))).sort((x, y) => Number(y.is_current) - Number(x.is_current) || Number(y.id) - Number(x.id))[0] : room0;
            if (swap && !room) return { status: 'not_open' };
            if (room && purpose === 'class' && room.is_current && room.entry_open === false) throw new Error('老师还没有开放这个课堂');
            if (!room || room.class_id == null) return { status: 'gone' };
            if (classStudentsClosed(room.class_id, room.course)) return { status: 'closed' };
            const dev = deviceSid(room.class_id, params.p_sid ? sidKey(params.p_sid) : '');
            if (!dev) return { status: 'login' };
            const sid = dev.sid;
            const k = klassOf(room.class_id);
            let person = rosterOf(k).find((x) => sidKey(x.sid) === sid);
            let audit = false;
            if (!person) {
              const q = auditReq(room.class_id, sid);
              if (!q) return { status: 'not_member' };
              person = { name: q.name, sid: q.sid };
              audit = true;
            }
            if (!isActive(room.class_id, sid)) return { status: 'need_activation', class_id: room.class_id };
            const makeup = !room.is_current && !audit && leaveMakeup(room, sid);
            const checkins = read('checkins');
            // 旁听（阶段 387）：不给知识图谱、理论知识点总结的钥匙；没输过这堂课的课堂码进不去
            if (audit && purpose !== 'class') return { status: 'not_member' };
            if (audit && !checkins.some((c) => String(c.classroom) === String(room.id) && c.verified && c.auditor && sidKey(c.sid) === sid)) return { status: 'audit_code', class_id: room.class_id };
            if (!(room.is_current || makeup || checkins.some((c) => String(c.classroom) === String(room.id) && c.verified))) return { status: 'not_open' };
            const key = '';   // 本机测试版的章节页不加密
            const classCreatedAt = (k && k.created_at) || null;
            if (purpose !== 'class') return { status: 'key', purpose, classroom: room.id, course: room.course, chapter: room.chapter, case_no: room.case_no || null, pwd_hash: key, class_created_at: classCreatedAt };
            const ctx = { course: room.course, class_id: room.class_id, classroom: room.id, sid, name: String(person.name).slice(0, 20) };
            if (!room.is_current && !makeup) {
              visitTouch(room.id, sid, person.name, uid, 'view', audit);
              if (!read('seclog').some((s) => s.owner === uid && String(s.classroom) === String(room.id) && s.kind === 'view_past' && now - Date.parse(s.at) < 600000)) {
                log('view_past', { ...ctx, detail: '从“我的课堂”查看' });
              }
              return { status: 'view', classroom: room.id, course: room.course, chapter: room.chapter, case_no: room.case_no || null, room_name: room.name, pwd_hash: key,
                name: person.name, sid: person.sid, audit, class_created_at: classCreatedAt };
            }
            const ids = new Set(read('classrooms').filter((r) => String(r.class_id) === String(room.class_id)).map((r) => String(r.id)));
            const prev = checkins.filter((c) => ids.has(String(c.classroom)) && sidKey(c.sid) === sid && c.group_name).sort((a, b) => Number(b.id) - Number(a.id))[0];
            const group = prev ? prev.group_name : null;
            const className = k ? String(k.name).slice(0, 40) : null;
            if (!checkins.some((c) => String(c.classroom) === String(room.id) && c.owner === uid && sidKey(c.sid) === sid && c.session === today() && c.verified
              && Boolean(c.auditor) === audit && Boolean(c.makeup) === makeup)) {
              checkins.push({ id: nextId(checkins), owner: uid, course: room.course, session: today(), name: person.name, sid: person.sid, page: room.chapter, path: '/', ts: now,
                classroom: room.id, class_name: className, group_name: group, verified: true, auditor: audit, makeup, created_at: at });
              write('checkins', checkins);
              if (makeup) log('makeup', { ...ctx, detail: '从“我的课堂”进入' });
            }
            visitTouch(room.id, sid, person.name, uid, 'login', audit);
            return { status: 'ok', classroom: room.id, course: room.course, chapter: room.chapter, case_no: room.case_no || null, room_name: room.name,
              submissions_open: room.submissions_open, danmaku: room.danmaku, pwd_hash: key, name: person.name, sid: person.sid, audit, makeup, class_name: className, group_name: group, class_created_at: classCreatedAt };
          }
          if (name === 'ck_audit_apply') {
            // 新班级凭班级启用码申请旁听（同 ck_audit_apply；p_check＝只查申请状态）
            const code = String(params.p_join_code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
            const k = code ? classes.find((c) => String(c.join_code || '').trim() && String(c.join_code).toUpperCase() === code) : null;
            if (k ? classStudentsClosed(k.id, k.course) : allClosed()) return { status: 'closed' };
            if (failCount() >= 20) return { status: 'too_many' };
            if (!k) { log('bad_join', { detail: `旁听申请：${code}`.slice(0, 30) }); return { status: 'bad_code' }; }
            const sid = sidKey(params.p_sid);
            const nm = plain(params.p_name);
            if (!/^[A-Z0-9]{4,20}$/.test(sid) || nm.length < 2 || nm.length > 20) return { status: 'invalid' };
            if (!rosterOf(k).length) return { status: 'no_roster' };
            if (rosterOf(k).some((x) => sidKey(x.sid) === sid)) return { status: 'listed' };
            const asks = read('requests');
            const ask = asks.find((r) => String(r.class_id) === String(k.id) && r.sid === sid);
            if (params.p_check) return { status: ask ? ask.status : 'none' };
            if (ask && ask.status === 'pending') return { status: 'pending' };
            if (ask && ask.status === 'audit') return { status: 'audit' };
            if (asks.filter((r) => String(r.class_id) === String(k.id) && r.status === 'pending').length >= 100) return { status: 'too_many' };
            const fields = { name: nm, class_name: null, owner: uid, status: 'pending', created_at: at, decided_at: null };
            if (ask) Object.assign(ask, fields);
            else asks.push({ id: nextId(asks), class_id: k.id, course: k.course, sid, ...fields });
            write('requests', asks);
            log('request', { course: k.course, class_id: k.id, sid, name: nm, detail: '凭班级启用码申请旁听' });
            return { status: 'pending' };
          }
          if (allClosed()) return { status: 'closed' };
          if (failCount() >= 20) return { status: 'too_many' };
          if (name === 'ck_activate') {
            // 在“我的课堂”给一个未启用的班输班级启用码（同 ck_activate(p_class, p_code)）
            const k = klassOf(params.p_class);
            if (!k) return { status: 'gone' };
            if (classStudentsClosed(k.id, k.course)) return { status: 'closed' };
            const dev = deviceSid(k.id, '');
            if (!dev) return { status: 'login' };
            const sid = dev.sid;
            const person = rosterOf(k).find((x) => sidKey(x.sid) === sid) || auditReq(k.id, sid);
            if (!person) return { status: 'not_member' };
            if (!isActive(k.id, sid)) {
              const code = String(params.p_code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
              if (!code || String(k.join_code || '').toUpperCase() !== code) {
                log('bad_join', { course: k.course, class_id: k.id, sid, name: String(person.name).slice(0, 20), detail: '班级启用码不对（我的课堂）' });
                return { status: 'bad_join_code' };
              }
              const acts = read('activations');
              acts.push({ class_id: k.id, sid, at, owner: uid });
              write('activations', acts);
              log('activate', { course: k.course, class_id: k.id, sid, name: String(person.name).slice(0, 20), detail: '输对班级启用码（我的课堂）' });
            }
            return { ...hubData(sid), activated: k.id };
          }
          // ck_login、ck_login_forgot：先核对姓名、学号（学号不在任何名单上和学号对但姓名不对，对外一样）
          const sid = sidKey(params.p_sid);
          const nm = plain(params.p_name);
          if (!/^[A-Z0-9]{4,20}$/.test(sid) || nm.length < 2 || nm.length > 20 || !nameKey(nm)) return { status: 'invalid' };
          const all = personClasses(sid, nm);
          if (!all.length) {
            const listed = classes.filter((k) => !classStudentsClosed(k.id, k.course) && (rosterOf(k).some((x) => sidKey(x.sid) === sid) || auditReq(k.id, sid)));
            const detail = name === 'ck_login' ? '免课堂码登录' : '忘记密码（免课堂码）';
            if (listed.length) listed.forEach((k) => log('bad_name', { course: k.course, class_id: k.id, sid, name: nm.slice(0, 20), detail }));
            else log('bad_sid', { sid, name: nm.slice(0, 20), detail });
            return { status: 'bad_identity' };
          }
          const cands = all.filter((pc) => !classStudentsClosed(pc.class_id, pc.course));
          if (!cands.length) return { status: 'closed' };
          const allIds = new Set(all.map((pc) => String(pc.class_id)));
          const candIds = new Set(cands.map((pc) => String(pc.class_id)));
          const inAll = (row) => allIds.has(String(row.class_id)) && row.sid === sid;
          const inCands = (row) => candIds.has(String(row.class_id)) && row.sid === sid;
          const unactNew = cands.filter((pc) => !oldClass(pc.class_id) && !isActive(pc.class_id, sid));
          const actOpen = cands.filter((pc) => isActive(pc.class_id, sid));
          const recentAct = read('activations').some((a) => actOpen.some((pc) => String(pc.class_id) === String(a.class_id)) && a.sid === sid && now - (Date.parse(a.at || 0) || 0) < 60 * 86400000);
          if (name === 'ck_login_forgot') {
            if (read('devices').some((d) => inAll(d) && d.owner === uid)) return { status: 'no_need' };
            if (unactNew.length && !recentAct && !actOpen.length) return { status: 'no_pin' };
            const pins = read('pins').filter(inAll);
            if (!pins.some((p) => p.pin_hash) && !pins.some((p) => !p.pin_hash && p.reset_owner && p.reset_owner !== uid)) return { status: 'no_pin' };
            const asks = read('pinreqs');
            if (asks.some((q) => inCands(q) && q.owner === uid && q.status === 'pending')) return { status: 'pending' };
            if (cands.some((pc) => asks.filter((q) => String(q.class_id) === String(pc.class_id) && q.status === 'pending').length >= 100)) return { status: 'too_many' };
            cands.forEach((pc) => {
              const fields = { name: String(pc.person_name).slice(0, 20), owner: uid, status: 'pending', created_at: at, decided_at: null };
              const ask = asks.find((q) => String(q.class_id) === String(pc.class_id) && q.sid === sid);
              if (ask) Object.assign(ask, fields);
              else asks.push({ id: nextId(asks), class_id: pc.class_id, course: pc.course, sid, ...fields });
              log('pin_forgot', { course: pc.course, class_id: pc.class_id, sid, name: String(pc.person_name).slice(0, 20), detail: '免课堂码登录：名下各班一起申请' });
            });
            write('pinreqs', asks);
            return { status: 'pending' };
          }
          // ck_login
          const ua = String(params.p_ua || '').trim().slice(0, 60) || null;
          const classCode = String(params.p_class_code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (params.p_auto) {
            cands.forEach((pc) => log('bot', { course: pc.course, class_id: pc.class_id, sid, name: nm.slice(0, 20), detail: ['自动控制的浏览器（免课堂码登录）', ua].filter(Boolean).join(' · ') }));
            return { status: 'bot' };
          }
          const env = params.p_env && typeof params.p_env === 'object' && !Array.isArray(params.p_env) ? params.p_env : null;
          const server = env ? /·Linux$/.test(ua || '') && !(Number(env.t) > 0)
            && (/(swiftshader|llvmpipe|softpipe|lavapipe|mesa offscreen|software|^none$)/i.test(String(env.g || '')) || (env.o != null && Number(env.o) !== -480)) : null;
          const devices = read('devices');
          const firstBy = new Map();
          devices.filter(inCands).forEach((d) => { const t = Date.parse(d.first_at || 0) || 0; firstBy.set(d.owner, Math.min(firstBy.has(d.owner) ? firstBy.get(d.owner) : Infinity, t)); });
          const new7 = Array.from(firstBy.values()).filter((t) => now - t < 7 * 86400000).length;
          const known = devices.some((d) => inAll(d) && d.owner === uid);
          const pins = read('pins');
          let setPin = false;
          let forceOverwritePin = false;
          let reset = false;
          let hold = null;
          let matchedCodeClasses = [];
          const hit = [];
          if (!known) {
            const mine = pins.filter(inCands);
            reset = mine.some((p) => !p.pin_hash && p.reset_owner === uid);
            // 新学期的新课程（名下有未加入的新班级且无本学期近期已加入班级）：新设备必须输入班级码并重新设置 4 位新密码（防遗忘旧密码、防班外人员冒领）
            if (!reset && unactNew.length && !recentAct) {
              const fresh = String(params.p_new_pin || '');
              if (!classCode && !/^\d{4}$/.test(fresh)) return { status: 'need_class_pin' };
              matchedCodeClasses = classCode ? unactNew.filter((pc) => String((klassOf(pc.class_id) || {}).join_code || '').trim().toUpperCase() === classCode) : [];
              if (!matchedCodeClasses.length) {
                if (classCode) {
                  unactNew.forEach((pc) => log('bad_join', { course: pc.course, class_id: pc.class_id, sid, name: nm.slice(0, 20), detail: '班级码不对（新设备加入班级）' }));
                  return { status: 'bad_class_code' };
                }
                return { status: 'need_class_pin' };
              }
              if (!/^\d{4}$/.test(fresh)) return { status: 'need_class_pin' };
              if (weakPin(fresh, sid)) return { status: 'weak_pin', class_pin: true };
              setPin = true;
              forceOverwritePin = true;
            } else {
              const withPin = pins.filter((p) => (inCands(p) || inAll(p)) && p.pin_hash);
              const unlocked = withPin.filter((p) => !(p.locked_until && Date.parse(p.locked_until) > now));
              const asks = read('pinreqs').filter((q) => inCands(q) && q.owner === uid);
              const forgot = asks.some((q) => q.status === 'pending') ? 'pending' : asks.some((q) => q.status === 'rejected') ? 'rejected' : null;
              if (reset) {
                const fresh = String(params.p_new_pin || '');
                if (!/^\d{4}$/.test(fresh)) return { status: 'set_pin', reset: true };
                if (weakPin(fresh, sid)) return { status: 'weak_pin' };
                setPin = true;
              } else if (withPin.length) {
                if (!unlocked.length) return { status: 'locked', until: withPin.map((p) => p.locked_until).filter(Boolean).sort()[0] || null, teacher: withPin.every((p) => (p.locks || 0) >= 3) };
                const typed = String(params.p_pin || '');
                if (!/^\d{4}$/.test(typed)) return { status: 'need_pin', forgot };
                for (const p of unlocked) {
                  if (await sha256(`${p.salt}:${typed}`) === p.pin_hash) hit.push(p);
                }
                if (!hit.length) {
                  const lockTargets = unlocked.filter(inCands);
                  (lockTargets.length ? lockTargets : unlocked).forEach((p) => {
                    const count = (p.fails || 0) + 1;
                    const locks = p.locks || 0;
                    const minutes = count < 10 ? 0 : locks === 0 ? 15 : locks === 1 ? 60 : 10 * 365 * 24 * 60;
                    const until = minutes ? new Date(now + minutes * 60000).toISOString() : null;
                    Object.assign(p, { fails: until ? 0 : count, locks: locks + (until ? 1 : 0), locked_until: until, updated_at: at });
                    log(until ? 'locked' : 'bad_pin', { course: (klassOf(p.class_id) || {}).course, class_id: p.class_id, sid, name: nm.slice(0, 20),
                      detail: !until ? '免课堂码登录' : locks === 0 ? '15 分钟' : locks === 1 ? '1 小时' : '须教师解锁' });
                  });
                  write('pins', pins);
                  const still = withPin.filter((p) => !(p.locked_until && Date.parse(p.locked_until) > now));
                  if (!still.length) return { status: 'locked', until: withPin.map((p) => p.locked_until).filter(Boolean).sort()[0] || null, teacher: withPin.every((p) => (p.locks || 0) >= 3) };
                  return { status: 'bad_pin', left: Math.min(...still.map((p) => 10 - (p.fails || 0))), forgot };
                }
                hit.forEach((p) => Object.assign(p, { fails: 0, locks: 0, updated_at: at }));
                write('pins', pins);
                if (classCode && unactNew.length) {
                  matchedCodeClasses = unactNew.filter((pc) => String((klassOf(pc.class_id) || {}).join_code || '').trim().toUpperCase() === classCode);
                }
                if (new7 >= 5) hold = 'many';
              } else {
                if (mine.some((p) => !p.pin_hash && p.reset_owner && p.reset_owner !== uid)) return { status: 'reset_other' };
                if (cands.some((pc) => oldClass(pc.class_id))) return { status: 'need_code' };
                const fresh = String(params.p_new_pin || '');
                if (!/^\d{4}$/.test(fresh)) return { status: 'set_pin' };
                if (weakPin(fresh, sid)) return { status: 'weak_pin' };
                setPin = true;
              }
            }
          } else {
            devices.filter((d) => inAll(d) && d.owner === uid).forEach((d) => { d.last_at = at; if (ua) d.ua = ua; if (server != null) d.server = server; if (env) d.env = env; });
            write('devices', devices);
            if (classCode && unactNew.length) {
              matchedCodeClasses = unactNew.filter((pc) => String((klassOf(pc.class_id) || {}).join_code || '').trim().toUpperCase() === classCode);
            }
            // 原信任设备跨学期接入新班级：若历史班级已有密码而新班还没有，顺带同步历史密码占位，避免他人抢设
            const histPin = pins.find((p) => inAll(p) && p.pin_hash);
            if (histPin) {
              let copied = false;
              cands.forEach((pc) => {
                if (!pins.some((row) => String(row.class_id) === String(pc.class_id) && row.sid === sid)) {
                  pins.push({ class_id: pc.class_id, sid, pin_hash: histPin.pin_hash, salt: histPin.salt, fails: 0, locks: 0, locked_until: null, set_at: at, updated_at: at, reset_owner: null });
                  copied = true;
                }
              });
              if (copied) write('pins', pins);
            }
          }
          if (!hold && server) hold = 'server';
          if (hold) {
            const reqs = read('devreqs');
            const mineReqs = reqs.filter((q) => inCands(q) && q.owner === uid);
            const dev = mineReqs.some((q) => q.status === 'approved') ? 'approved' : mineReqs.some((q) => q.status === 'rejected') ? 'rejected' : mineReqs.length ? 'pending' : null;
            if (dev !== 'approved') {
              if (!dev) {
                const primary = cands.slice().sort((a, b) => lastRoomAt(b.class_id) - lastRoomAt(a.class_id) || Number(b.class_id) - Number(a.class_id))[0];
                reqs.push({ id: Math.max(0, ...reqs.map((row) => Number(row.id) || 0)) + 1, class_id: primary.class_id, course: primary.course, sid, name: String(primary.person_name).slice(0, 20),
                  owner: uid, ua, ip: null, devices: new7, status: 'pending', reason: hold === 'server' ? 'server' : null, created_at: at, decided_at: null });
                write('devreqs', reqs);
                log('device_hold', { course: primary.course, class_id: primary.class_id, sid, name: nm.slice(0, 20),
                  detail: `${hold === 'server' ? ['服务器上的浏览器，等老师允许', ua].filter(Boolean).join(' · ') : '7 天内新设备满 5 台，等老师允许'}（免课堂码登录）` });
              }
              return { status: dev === 'rejected' ? 'device_rejected' : 'device_pending', ...(hold === 'server' ? { reason: 'server' } : {}) };
            }
          }
          if (matchedCodeClasses.length) {
            const acts = read('activations');
            let actChanged = false;
            matchedCodeClasses.forEach((pc) => {
              if (!acts.some((a) => String(a.class_id) === String(pc.class_id) && a.sid === sid)) {
                acts.push({ class_id: pc.class_id, sid, at, owner: uid });
                actChanged = true;
                log('activate', { course: pc.course, class_id: pc.class_id, sid, name: String(pc.person_name).slice(0, 20), detail: '凭班级码加入班级' });
              }
            });
            if (actChanged) write('activations', acts);
          }
          if (setPin || (!known && hit.length)) {
            const value = setPin ? String(params.p_new_pin) : String(params.p_pin);
            const fresh0 = !cands.some((pc) => isActive(pc.class_id, sid));
            for (const pc of cands) {
              let p = pins.find((row) => String(row.class_id) === String(pc.class_id) && row.sid === sid);
              if (!setPin && hit.includes(p)) continue;
              if (p && !forceOverwritePin && !((!p.pin_hash || (setPin && reset)) && (!p.reset_owner || p.reset_owner === uid))) continue;
              const salt = Math.random().toString(36).slice(2);
              if (!p) { p = { class_id: pc.class_id, sid }; pins.push(p); }
              Object.assign(p, { pin_hash: await sha256(`${salt}:${value}`), salt, fails: 0, locks: 0, locked_until: null, set_at: at, updated_at: at, reset_owner: null });
              log('pin_set', { course: pc.course, class_id: pc.class_id, sid, name: nm.slice(0, 20),
                detail: [setPin ? (forceOverwritePin ? '凭班级码加入新班并重设密码' : reset ? '免课堂码登录：老师同意重设后设新密码' : fresh0 ? '免课堂码登录：第一次设密码，名下的班都还没启用' : '免课堂码登录')
                  : '免课堂码登录：沿用名下其他班级的密码', ua].filter(Boolean).join(' · ') });
            }
            if (setPin && (forceOverwritePin || reset)) {
              for (const p of pins) {
                if (!inAll(p) || inCands(p)) continue;
                const salt = Math.random().toString(36).slice(2);
                Object.assign(p, { pin_hash: await sha256(`${salt}:${value}`), salt, fails: 0, locks: 0, locked_until: null, set_at: at, updated_at: at, reset_owner: null });
              }
            }
            write('pins', pins);
            if (!setPin) cands.forEach((pc) => log('new_device', { course: pc.course, class_id: pc.class_id, sid, name: nm.slice(0, 20), detail: [ua, '免课堂码登录'].filter(Boolean).join(' · ') }));
          }
          const fresh = read('devices');
          cands.forEach((pc) => {
            const d = fresh.find((row) => String(row.class_id) === String(pc.class_id) && row.sid === sid && row.owner === uid);
            if (d) { d.last_at = at; if (ua) d.ua = ua; if (server != null) d.server = server; if (env) d.env = env; }
            else fresh.push({ class_id: pc.class_id, sid, owner: uid, first_at: at, last_at: at, ua, server, env });
          });
          write('devices', fresh);
          return hubData(sid);
        }
        // 教师：更换班级启用码（规则同 cloudbase-pg-20261209-免课堂码登录.sql 的 ck_class_join_code_rotate；新班级的启用码不能关，老班级没有启用码）
        if (name === 'ck_class_join_code_rotate') {
          teacherOnly();
          const rows = read('classes');
          const row = rows.find((item) => String(item.id) === String(params.p_class));
          if (!row) throw new Error('班级不存在');
          if (!String(row.join_code || '').trim()) throw new Error('这是老班级，没有班级启用码（学生用课堂码）');
          row.join_code = newJoinCode(rows);
          row.updated_at = new Date().toISOString();
          write('classes', rows);
          secLog('join_code', { owner: 'teacher', course: row.course, class_id: row.id, detail: '更换班级启用码' });
          return { status: 'ok', class_id: row.id, join_code: row.join_code };
        }
        // 分组讨论（规则同 cloudbase-pg.sql 的 ck_disc_state / join / board 与 ck_set_disc_awards）
        if (/^ck_disc_|^ck_set_disc_awards$/.test(name)) {
          const uid = await this.ensureAnonymous();
          const teacher = Boolean(localStorage.getItem(prefix + 'teacher'));
          const classroom = params.p_classroom;
          const no = String(params.p_case);
          const roomNo = `${no}d`;
          const room = read('classrooms').find((row) => String(row.id) === String(classroom));
          const members = read('debatemembers');
          const posts = read('debateposts');
          const likes = read('debatelikes');
          const same = (row) => String(row.classroom) === String(classroom);
          const likeCount = (id) => likes.filter((l) => String(l.post_id) === String(id)).length;
          const klass = room && read('classes').find((row) => String(row.id) === String(room.class_id));
          const roster = new Set(((klass && klass.roster) || []).map((x) => sidKey(x.sid)));
          const ranked = (caseRoom, role) => members.filter((m) => same(m) && m.case_no === caseRoom && m.side === role).map((m) => {
            const mine = posts.filter((p) => same(p) && p.case_no === caseRoom && p.sid === m.sid && !p.hidden);
            return { ...m, likes: mine.reduce((n, p) => n + likeCount(p.id), 0), posts: mine.length, first: mine.length ? Math.min(...mine.map((p) => Date.parse(p.created_at))) : Infinity };
          }).filter((m) => m.posts).sort((a, b) => b.likes - a.likes || a.first - b.first);
          const leadersOf = (caseRoom) => DISCUSS.roles.map((role) => ranked(caseRoom, role).filter((m) => m.likes > 0 && roster.has(m.sid))[0])
            .filter(Boolean).map((m) => ({ side: m.side, sid: m.sid, name: m.name, nick: m.nick, likes: m.likes, posts: m.posts }));
          if (name === 'ck_disc_board' || name === 'ck_set_disc_awards') {
            teacherOnly();
            if (!room) throw new Error('课堂不存在');
            const matches = read('debatematches');
            if (name === 'ck_set_disc_awards') {
              const rest = matches.filter((d) => !(same(d) && d.case_no === roomNo));
              if (params.p_won != null) {
                if ((params.p_won || []).some((w) => !DISCUSS.roles.includes(w))) throw new Error('角色组只能是 r1—r4');
                rest.push({ classroom: Number(classroom) || classroom, case_no: roomNo, stage: 'done', args: { won: params.p_won, leader: Number(params.p_leader), win: Number(params.p_win), at: new Date().toISOString() } });
              }
              write('debatematches', rest);
              const rows = [];
              rest.filter((d) => same(d) && /d$/.test(d.case_no) && d.args && d.args.won).forEach((d) => {
                leadersOf(d.case_no).forEach((m) => rows.push({ case_no: d.case_no, sid: m.sid, name: m.name, side: m.side, points: d.args.leader, leader: true, win: false }));
                members.filter((m) => same(m) && m.case_no === d.case_no && d.args.won.includes(m.side)
                  && posts.some((p) => same(p) && p.case_no === d.case_no && p.sid === m.sid && !p.hidden))
                  .forEach((m) => rows.push({ case_no: d.case_no, sid: m.sid, name: m.name, side: m.side, points: d.args.win, leader: false, win: true }));
              });
              const sum = (list) => {
                const map = new Map();
                list.filter((r) => r.points > 0 && roster.has(r.sid)).forEach((r) => {
                  const old = map.get(r.sid) || { sid: r.sid, name: r.name, side: r.side, points: 0, leader: false, win: false };
                  map.set(r.sid, { ...old, points: old.points + r.points, leader: old.leader || r.leader, win: old.win || r.win });
                });
                return Array.from(map.values()).map((r) => ({ ...r, points: Math.min(20, r.points) }));
              };
              const day = today();
              const bonus = read('bonus').filter((b) => !(same(b) && b.kind === 'discuss'));
              sum(rows).forEach((r) => bonus.push({ id: nextId(bonus), course: room.course, classroom: room.id, day, kind: 'discuss', sid: r.sid, name: String(r.name || '').slice(0, 20), points: r.points, created_at: new Date().toISOString() }));
              write('bonus', bonus);
              return { list: sum(rows.filter((r) => r.case_no === roomNo)).sort((a, b) => b.points - a.points), total: bonus.filter((b) => same(b) && b.kind === 'discuss').length };
            }
            const out = {};
            DISCUSS.roles.forEach((role) => {
              const mine = posts.filter((p) => same(p) && p.case_no === roomNo && p.side === role && !p.hidden);
              out[role] = {
                members: members.filter((m) => same(m) && m.case_no === roomNo && m.side === role).length,
                posts: mine.length,
                top: ranked(roomNo, role).slice(0, 3).map((m) => ({ sid: m.sid, name: m.name, nick: m.nick, likes: m.likes, posts: m.posts })),
                all: mine.slice().sort((a, b) => Number(a.id) - Number(b.id)).map((p) => ({ id: p.id, nick: p.nick, name: (members.find((m) => same(m) && m.case_no === roomNo && m.sid === p.sid) || {}).name, text: p.text, at: p.created_at, likes: likeCount(p.id) })),
              };
            });
            const votes = {};
            const latest = new Map();
            read('choices').filter((row) => same(row) && row.case === no && /^sim-[1-3]$/.test(row.item))
              .sort((a, b) => (a.ts || 0) - (b.ts || 0)).forEach((row) => latest.set(`${row.item}|${sidKey(row.sid)}`, row));
            latest.forEach((row) => { const v = votes[row.item] || (votes[row.item] = {}); v[row.choice] = (v[row.choice] || 0) + 1; });
            const result = matches.find((d) => same(d) && d.case_no === roomNo && d.args && d.args.won);
            const awarded = read('bonus').filter((b) => same(b) && b.kind === 'discuss').map((b) => ({ sid: b.sid, name: b.name, points: b.points }));
            return { ...out, votes, leaders: leadersOf(roomNo), result: result ? result.args : null, awarded };
          }
          const me = myCheckin(uid, classroom) || (teacher && room ? { sid: 'WBF0001', name: '王不凡', test: true } : null);
          if (!me) return { status: 'login' };
          const sid = sidKey(me.sid);
          const mem = members.find((m) => same(m) && m.case_no === roomNo && m.sid === sid);
          const roles = Array.isArray(params.p_roles) ? params.p_roles : [];
          const chosen = () => {
            const c = read('choices').filter((row) => same(row) && row.case === no && row.item === 'rt-role' && sidKey(row.sid) === sid)
              .sort((a, b) => (a.ts || 0) - (b.ts || 0))[0];
            const at = c ? roles.indexOf(c.choice) : -1;
            return roles.length >= 2 && roles.length <= 4 && at >= 0 ? `r${at + 1}` : null;
          };
          if (name === 'ck_disc_state') {
            if (mem) return { status: 'joined', role: mem.side, nick: mem.nick, test: Boolean(me.test) };
            const role = me.test ? null : chosen();
            return { status: !role && !me.test ? 'pick' : 'nick', role, test: Boolean(me.test) };
          }
          if (name === 'ck_disc_join') {
            if (!room || !room.is_current) return { status: 'closed' };
            if (mem) return { status: 'ok', role: mem.side, nick: mem.nick };
            const role = me.test ? (DISCUSS.roles.includes(params.p_role) ? params.p_role : null) : chosen();
            if (!role) return { status: 'pick' };
            // 2026-11-18 起实名（同 cloudbase-pg.sql 的 ck_disc_join / ck_biz_join）：登录时的姓名，同名加学号末两位（还重复加末四位）；p_nick 不再使用
            const real = String(me.name || '').replace(/\s+/g, '').slice(0, 12) || `同学${String(sid).slice(-4)}`;
            const used = (value) => members.some((m) => same(m) && m.case_no === roomNo && m.nick.toLowerCase() === value.toLowerCase());
            let nick = real;
            if (used(nick)) nick = `${real.slice(0, 9)}·${String(sid).slice(-2)}`;
            if (used(nick)) nick = `${real.slice(0, 7)}·${String(sid).slice(-4)}`;
            if (used(nick)) return { status: 'taken' };
            members.push({ id: nextId(members), classroom: Number(classroom), case_no: roomNo, side: role, sid, name: me.name, nick, joined_at: new Date().toISOString() });
            write('debatemembers', members);
            return { status: 'ok', role, nick };
          }
          throw new Error(`未知的后台函数：${name}`);
        }
        // 经营沙盘（规则同 cloudbase-pg.sql 的 ck_biz_state / join / vote / board / control 与 ck_set_biz_awards）
        if (/^ck_biz_|^ck_set_biz_awards$/.test(name)) {
          const uid = await this.ensureAnonymous();
          const teacher = Boolean(localStorage.getItem(prefix + 'teacher'));
          const classroom = params.p_classroom;
          const no = String(params.p_case);
          const roomNo = `${no}b`;
          const room = read('classrooms').find((row) => String(row.id) === String(classroom));
          const members = read('debatemembers');
          const posts = read('debateposts');
          const likes = read('debatelikes');
          const games = read('bizgames');
          const votes = read('bizvotes');
          const quizzes = read('bizquiz');
          const STAGES = ['chat', 'vote1', 'show1', 'vote2', 'q1', 'q2', 'q3', 'q4', 'quiz1', 'quiz2', 'quiz3', 'quiz4', 'done'];
          const same = (row) => String(row.classroom) === String(classroom);
          const likeCount = (id) => likes.filter((l) => String(l.post_id) === String(id)).length;
          const gameRow = () => games.find((g) => same(g) && g.case_no === no);
          const ranked = (role) => members.filter((m) => same(m) && m.case_no === roomNo && m.side === role).map((m) => {
            const mine = posts.filter((p) => same(p) && p.case_no === roomNo && p.sid === m.sid && !p.hidden);
            return { ...m, likes: mine.reduce((n, p) => n + likeCount(p.id), 0), posts: mine.length, first: mine.length ? Math.min(...mine.map((p) => Date.parse(p.created_at))) : Infinity };
          }).filter((m) => m.posts).sort((a, b) => b.likes - a.likes || a.first - b.first);
          const gameJson = (names) => {
            const g = gameRow() || {};
            const reps = {};
            Object.entries(g.reps || {}).forEach(([k, v]) => { reps[k] = names ? { ...v } : { nick: v.nick }; });
            const out = {};
            votes.filter((v) => same(v) && v.case_no === no).forEach((v) => {
              const r = out[String(v.round)] || (out[String(v.round)] = {});
              (r[String(v.decision)] || (r[String(v.decision)] = {}))[v.role] = v.choice;
            });
            const quiz = {};
            quizzes.filter((q) => same(q) && q.case_no === no).forEach((q) => {
              const slot = quiz[String(q.q_no)] || (quiz[String(q.q_no)] = { total: 0, counts: {} });
              slot.total += 1;
              slot.counts[q.choice] = (slot.counts[q.choice] || 0) + 1;
            });
            // 大屏这一步的倒计时（2026-11-28，同 cloudbase-pg.sql 的 ck_biz_game_json）：没暂停时按结束时刻算剩余秒数
            const c = g.clock;
            const clock = c ? { step: c.step, key: c.key, total: c.total, paused: Boolean(c.paused), left: c.paused ? c.left : Math.max(0, Math.ceil((Date.parse(c.ends) - Date.now()) / 1000)) } : null;
            return { stage: g.stage || 'chat', reps, event: g.event || null, shown: g.shown || null, votes: out, quiz, clock };
          };
          if (name === 'ck_biz_board' || name === 'ck_biz_control' || name === 'ck_set_biz_awards') {
            teacherOnly();
            if (!room) throw new Error('课堂不存在');
            if (name === 'ck_biz_board') {
              const roles = {};
              BIZ.roles.forEach((role) => {
                const mine = posts.filter((p) => same(p) && p.case_no === roomNo && p.side === role && !p.hidden);
                roles[role] = {
                  members: members.filter((m) => same(m) && m.case_no === roomNo && m.side === role).length,
                  posts: mine.length,
                  top: ranked(role).slice(0, 5).map((m) => ({ sid: m.sid, name: m.name, nick: m.nick, likes: m.likes, posts: m.posts })),
                  hot: mine.map((p) => ({ id: p.id, nick: p.nick, name: (members.find((m) => same(m) && m.case_no === roomNo && m.sid === p.sid) || {}).name, text: p.text, likes: likeCount(p.id) }))
                    .sort((a, b) => b.likes - a.likes || Number(b.id) - Number(a.id)).slice(0, 4),
                  all: mine.slice().sort((a, b) => Number(a.id) - Number(b.id)).map((p) => ({ id: p.id, nick: p.nick, name: (members.find((m) => same(m) && m.case_no === roomNo && m.sid === p.sid) || {}).name, text: p.text, at: p.created_at, likes: likeCount(p.id) })),
                };
              });
              const awarded = read('bonus').filter((b) => same(b) && b.day === today() && b.kind === 'biz').map((b) => ({ sid: b.sid, name: b.name, points: b.points }));
              return { roles, game: gameJson(true), awarded };
            }
            if (name === 'ck_set_biz_awards') {
              const day = today();
              const bonus = read('bonus').filter((b) => !(same(b) && b.day === day && b.kind === 'biz'));
              if (params.p_pass === true) {
                const klass = read('classes').find((row) => String(row.id) === String(room.class_id));
                const roster = new Set(((klass && klass.roster) || []).map((x) => sidKey(x.sid)));
                const add = new Map();
                Object.values((gameRow() || {}).reps || {}).forEach((r) => add.set(r.sid, { name: r.name, points: (add.get(r.sid) || { points: 0 }).points + Number(params.p_rep) }));
                if (Number(params.p_top_points) > 0) {
                  members.filter((m) => same(m) && m.case_no === roomNo && (params.p_top || []).includes(m.side)
                    && posts.some((p) => same(p) && p.case_no === roomNo && p.sid === m.sid && !p.hidden))
                    .forEach((m) => add.set(m.sid, { name: m.name, points: ((add.get(m.sid) || { points: 0 }).points) + Number(params.p_top_points) }));
                }
                add.forEach((v, sid) => { if (roster.has(sid)) bonus.push({ id: nextId(bonus), course: room.course, classroom: room.id, day, kind: 'biz', sid, name: String(v.name || '').slice(0, 20), points: Math.min(20, v.points), created_at: new Date().toISOString() }); });
              }
              write('bonus', bonus);
              return bonus.filter((b) => same(b) && b.day === day && b.kind === 'biz').map((b) => ({ sid: b.sid, name: b.name, points: b.points })).sort((a, b) => b.points - a.points);
            }
            let g = gameRow();
            if (!g) { g = { classroom: Number(classroom) || classroom, case_no: no, stage: 'chat', reps: {}, event: null, shown: null }; games.push(g); }
            const args = params.p_args || {};
            const action = params.p_action;
            if (action === 'reps') {
              if (args.role) {
                if (!BIZ.roles.includes(args.role)) throw new Error('角色组不对');
                if (!args.sid) delete g.reps[args.role];
                else {
                  const m = members.find((x) => same(x) && x.case_no === roomNo && x.side === args.role && x.sid === sidKey(args.sid));
                  if (!m) throw new Error('这位同学不在这个角色组');
                  g.reps[args.role] = { sid: m.sid, name: m.name, nick: m.nick };
                }
              } else {
                g.reps = {};
                BIZ.roles.forEach((role) => { const best = ranked(role)[0]; if (best) g.reps[role] = { sid: best.sid, name: best.name, nick: best.nick }; });
              }
            } else if (action === 'stage') {
              if (!STAGES.includes(args.stage)) throw new Error('阶段不对');
              g.stage = args.stage;
            } else if (action === 'event') {
              if (args.key) {
                g.event = { key: String(args.key).slice(0, 12), title: String(args.title || '').slice(0, 60), text: String(args.text || '').slice(0, 180) };
                g.stage = ['vote2', 'q3'].includes(args.stage) ? args.stage : 'q3';
              } else {
                g.event = null;
                g.stage = 'q2';
                write('bizvotes', votes.filter((v) => !(same(v) && v.case_no === no && (v.round === 2 || v.round === 3))));
                votes.splice(0, votes.length, ...read('bizvotes'));
              }
            } else if (action === 'show') {
              g.shown = Object.keys(args).length ? args : null;
            } else if (action === 'clock') {   // 2026-11-28 大屏这一步的倒计时（同 cloudbase-pg.sql 的 ck_biz_control 'clock'）
              const left = Math.max(0, Math.min(3600, Math.round(Number(args.left) || 0)));
              g.clock = Object.keys(args).length ? { step: Math.max(0, Math.min(12, Number(args.step) || 0)), key: String(args.key || '').slice(0, 12),
                total: Math.max(0, Math.min(3600, Math.round(Number(args.total) || 0))), paused: Boolean(args.paused), left, ends: new Date(Date.now() + left * 1000).toISOString() } : null;
            } else if (action === 'reset') {
              write('bizvotes', votes.filter((v) => !(same(v) && v.case_no === no)));
              votes.splice(0, votes.length, ...read('bizvotes'));
              write('bizquiz', quizzes.filter((q) => !(same(q) && q.case_no === no)));
              quizzes.splice(0, quizzes.length, ...read('bizquiz'));
              Object.assign(g, { stage: 'chat', reps: {}, event: null, shown: null, clock: null });
            } else throw new Error('不支持的操作');
            write('bizgames', games);
            return gameJson(true);
          }
          const me = myCheckin(uid, classroom) || (teacher && room ? { sid: 'WBF0001', name: '王不凡', test: true } : null);
          if (!me) return { status: 'login' };
          const sid = sidKey(me.sid);
          const mem = members.find((m) => same(m) && m.case_no === roomNo && m.sid === sid);
          const chosen = () => {
            const c = read('choices').filter((row) => same(row) && row.case === no && row.item === 'biz-role' && sidKey(row.sid) === sid && BIZ.roles.includes(row.choice))
              .sort((a, b) => (a.ts || 0) - (b.ts || 0))[0];
            return c ? c.choice : null;
          };
          const myQuiz = () => {
            const m = {};
            quizzes.filter((q) => same(q) && q.case_no === no && q.sid === sid).forEach((q) => { m[String(q.q_no)] = q.choice; });
            return m;
          };
          if (name === 'ck_biz_state') {
            const game = gameJson(false);
            if (mem) {
              const g = gameRow();
              return { status: 'joined', role: mem.side, nick: mem.nick, test: Boolean(me.test), rep: Boolean(g && g.reps && g.reps[mem.side] && g.reps[mem.side].sid === sid),
                want: me.test ? null : (chosen() || mem.side), my_quiz: myQuiz(), game };
            }
            const role = me.test ? null : chosen();
            return { status: !role && !me.test ? 'pick' : 'nick', role, test: Boolean(me.test), rep: false, my_quiz: myQuiz(), game };
          }
          if (name === 'ck_biz_join') {
            if (!room || !room.is_current) return { status: 'closed' };
            const dbRole = me.test ? null : chosen();
            const role = dbRole || (BIZ.roles.includes(params.p_role) ? params.p_role : null);
            if (mem) {
              // 2026-11-26 组别跟着递交／选取的角色走（同 cloudbase-pg.sql 的 ck_biz_join）：进过别的组就换过来，原来那组的代表位置让出来
              if (role && role !== mem.side) {
                const old = mem.side;
                mem.side = role;
                write('debatemembers', members);
                const g = gameRow();
                if (g && g.reps && g.reps[old] && g.reps[old].sid === sid) { delete g.reps[old]; write('bizgames', games); }
                return { status: 'ok', role, nick: mem.nick, moved: true };
              }
              return { status: 'ok', role: mem.side, nick: mem.nick };
            }
            if (!role) return { status: 'pick' };
            // 2026-11-18 起实名（同 cloudbase-pg.sql 的 ck_disc_join / ck_biz_join）：登录时的姓名，同名加学号末两位（还重复加末四位）；p_nick 不再使用
            const real = String(me.name || '').replace(/\s+/g, '').slice(0, 12) || `同学${String(sid).slice(-4)}`;
            const used = (value) => members.some((m) => same(m) && m.case_no === roomNo && m.nick.toLowerCase() === value.toLowerCase());
            let nick = real;
            if (used(nick)) nick = `${real.slice(0, 9)}·${String(sid).slice(-2)}`;
            if (used(nick)) nick = `${real.slice(0, 7)}·${String(sid).slice(-4)}`;
            if (used(nick)) return { status: 'taken' };
            members.push({ id: nextId(members), classroom: Number(classroom), case_no: roomNo, side: role, sid, name: me.name, nick, joined_at: new Date().toISOString() });
            write('debatemembers', members);
            return { status: 'ok', role, nick };
          }
          if (name === 'ck_biz_vote') {
            const d = Number(params.p_decision);
            if (!(d >= 1 && d <= 4) || !['A', 'B', 'C', 'D'].includes(params.p_choice)) return { status: 'bad' };
            const g = gameRow();
            const role = g && Object.keys(g.reps || {}).find((k) => g.reps[k].sid === sid);
            if (!role) return { status: 'not_rep' };
            const roundMap = { vote1: 1, vote2: 2, q1: 1, q2: 2, q3: 3, q4: 4 };
            const round = roundMap[g.stage] || 0;
            if (!round || !room || !room.is_current || !room.submissions_open) return { status: 'closed' };
            const rest = votes.filter((v) => !(same(v) && v.case_no === no && v.round === round && v.decision === d && v.role === role));
            rest.push({ classroom: Number(classroom) || classroom, case_no: no, round, decision: d, role, choice: params.p_choice, sid, updated_at: new Date().toISOString() });
            write('bizvotes', rest);
            return { status: 'ok', round };
          }
          if (name === 'ck_biz_answer') {
            const qNo = Number(params.p_q);
            const ch = String(params.p_choice || '');
            if (!(qNo >= 1 && qNo <= 4) || !['A', 'B', 'C', 'D'].includes(ch)) return { status: 'bad' };
            if (!room || !room.is_current || !room.submissions_open) return { status: 'closed' };
            const existing = quizzes.find((q) => same(q) && q.case_no === no && Number(q.q_no) === qNo && q.sid === sid);
            if (existing) return { status: 'already', q: qNo, choice: existing.choice };
            quizzes.push({ classroom: Number(classroom) || classroom, case_no: no, q_no: qNo, sid, role: mem ? mem.side : null, choice: ch, created_at: new Date().toISOString() });
            write('bizquiz', quizzes);
            return { status: 'ok', q: qNo, choice: ch };
          }
          throw new Error(`未知的后台函数：${name}`);
        }
        // 辩论聊天室（规则同 cloudbase-pg.sql 的 ck_debate_state / join / post / feed / like / board / hide / leaders 与 ck_set_debate_winners）
        if (/^ck_debate_|^ck_set_debate_winners$/.test(name)) {
          const uid = await this.ensureAnonymous();
          const teacher = Boolean(localStorage.getItem(prefix + 'teacher'));
          const rooms = read('classrooms');
          // 计时同步（2026-11-20；规则同 cloudbase-pg.sql 的 ck_debate_control / ck_debate_live）
          if (name === 'ck_debate_live' || name === 'ck_debate_control') {
            const matches = read('debatematches');
            const same = (m) => String(m.classroom) === String(params.p_classroom) && m.case_no === params.p_case;
            const leftOf = (m) => (m.paused_left != null ? m.paused_left : Math.max(0, m.stage_secs - Math.floor((Date.now() - Date.parse(m.stage_at)) / 1000)));
            const stateOf = (m) => (m ? { status: 'ok', stage: m.stage, secs: m.stage_secs, left: leftOf(m), paused: m.paused_left != null, args: { pro: [], con: [] }, says: [] } : { status: 'none' });
            if (name === 'ck_debate_live') return stateOf(matches.find(same));
            teacherOnly();
            const action = params.p_action;
            const at = matches.findIndex(same);
            if (action === 'lock') {
              const row = { classroom: Number(params.p_classroom) || params.p_classroom, case_no: params.p_case, stage: 'ready', stage_at: new Date().toISOString(), stage_secs: 0, paused_left: null };
              if (at >= 0) matches[at] = row; else matches.push(row);
            } else if (action === 'reset') {
              if (at >= 0) matches.splice(at, 1);
            } else {
              const m = matches[at];
              if (!m) throw new Error('请先选定论点与辩手');
              const gone = Math.floor((Date.now() - Date.parse(m.stage_at)) / 1000);
              if (action === 'stage') Object.assign(m, { stage: params.p_stage, stage_at: new Date().toISOString(), stage_secs: Math.min(1800, Math.max(0, Number(params.p_secs) || 0)), paused_left: null });
              else if (action === 'pause') { if (m.paused_left == null) m.paused_left = leftOf(m); }
              else if (action === 'resume') { if (m.paused_left != null) Object.assign(m, { stage_at: new Date().toISOString(), stage_secs: m.paused_left, paused_left: null }); }
              else if (action === 'extend') {
                const add = params.p_secs == null ? 30 : Number(params.p_secs);
                if (m.paused_left != null) m.paused_left = Math.min(1800, Math.max(0, m.paused_left + add));
                else m.stage_secs = Math.min(1800, Math.max(0, gone + Math.max(0, m.stage_secs - gone) + add));
              } else throw new Error('没有这个操作');
            }
            write('debatematches', matches);
            return stateOf(matches.find(same));
          }
          const members = read('debatemembers');
          const posts = read('debateposts');
          const likes = read('debatelikes');
          const likeCount = (id) => likes.filter((l) => String(l.post_id) === String(id)).length;
          const ranked = (classroom, no, side, roster) => {
            const list = members.filter((m) => String(m.classroom) === String(classroom) && m.case_no === no && m.side === side && (!roster || roster.has(m.sid)))
              .map((m) => {
                const mine = posts.filter((p) => String(p.classroom) === String(classroom) && p.case_no === no && p.sid === m.sid && !p.hidden);
                return { ...m, likes: mine.reduce((s, p) => s + likeCount(p.id), 0), posts: mine.length, first: mine.length ? Math.min(...mine.map((p) => Date.parse(p.created_at))) : Infinity };
              }).filter((m) => m.posts);
            return list.sort((a, b) => b.likes - a.likes || a.first - b.first);
          };
          // 全场点赞前三（2026-11-05，规则同 cloudbase-pg.sql 的 ck_debate_leaders：点名册内、至少被赞 1 次，同票先发言的在前）
          const rosterOf = (classroom) => {
            const room = rooms.find((row) => String(row.id) === String(classroom));
            const klass = room && read('classes').find((row) => String(row.id) === String(room.class_id));
            return new Set(((klass && klass.roster) || []).map((p) => sidKey(p.sid)));
          };
          // 2026-11-28 点赞名额（规则同 cloudbase-pg.sql 的 ck_debate_quota、ck_debate_leaders）：一共 4 个，按两方人数分（每方至少 1 个）；
          //   每方在本方里按赞数排，名额边上并列的平分（num / den）
          const quotaOf = (classroom, no) => {
            const n = (side) => members.filter((m) => String(m.classroom) === String(classroom) && m.case_no === no && m.side === side).length;
            const pro = n('pro');
            const con = n('con');
            const small = (k) => Math.max(1, Math.round(DEBATE.slots * k / (pro + con)));
            const q = pro + con === 0 ? 2 : pro === 0 ? 0 : con === 0 ? DEBATE.slots : pro <= con ? small(pro) : DEBATE.slots - small(con);
            return { pro: q, con: DEBATE.slots - q, n_pro: pro, n_con: con };
          };
          const leaders = (classroom, no) => {
            const roster = rosterOf(classroom);
            const quota = quotaOf(classroom, no);
            return ['pro', 'con'].flatMap((side) => {
              const list = ranked(classroom, no, side, roster).filter((m) => m.likes > 0);
              return list.map((m) => {
                const ahead = list.filter((x) => x.likes > m.likes).length;
                const tie = list.filter((x) => x.likes === m.likes).length;
                return { sid: m.sid, name: m.name, nick: m.nick, side: m.side, likes: m.likes, posts: m.posts, slots: quota[side], num: Math.min(quota[side] - ahead, tie), den: tie };
              }).filter((m) => m.num > 0);
            });
          };
          if (name === 'ck_debate_board' || name === 'ck_debate_hide' || name === 'ck_set_debate_winners') {
            teacherOnly();
            if (name === 'ck_debate_hide') {
              const post = posts.find((p) => String(p.id) === String(params.p_post));
              if (post && params.p_hidden === false && post.withdrawn_at) return false;   // 学生自己撤回的不能恢复（2026-11-27，同 cloudbase-pg.sql）
              if (post) { post.hidden = params.p_hidden !== false; write('debateposts', posts); }
              return Boolean(post);
            }
            const room = rooms.find((row) => String(row.id) === String(params.p_classroom));
            if (!room) throw new Error('课堂不存在');
            const no = String(params.p_case);
            const day = today();
            if (name === 'ck_set_debate_winners') {
              // 2026-11-05：点赞前三各加 p_points；2026-11-21 起获胜方不再加修为（p_side 只说明结果，pro / con / none 都只给点赞前三），空＝撤销
              const bonus = read('bonus').filter((b) => !(String(b.classroom) === String(room.id) && b.day === day && b.kind === 'debate'));
              const top = params.p_side ? leaders(room.id, no) : [];
              const side = params.p_side;
              if (side) {
                if (!['pro', 'con', 'none'].includes(side)) throw new Error('请选择获胜方');
                const points = Number(params.p_points);
                if (!(points >= 1 && points <= 10)) throw new Error('每项加分应为 1—10');
                const sum = new Map();
                const add = (sid, name, pts) => { const was = sum.get(sid); sum.set(sid, { name, points: Math.min(20, (was ? was.points : 0) + pts) }); };
                top.forEach((m) => add(m.sid, m.name, Math.max(1, Math.ceil(points * (m.num || 1) / (m.den || 1)))));   // 名额边上并列的平分（2026-11-28）
                sum.forEach((v, sid) => bonus.push({ id: nextId(bonus), course: room.course, classroom: room.id, day, kind: 'debate', sid, name: v.name, points: v.points, created_at: new Date().toISOString() }));
              }
              write('bonus', bonus);
              return bonus.filter((b) => String(b.classroom) === String(room.id) && b.day === day && b.kind === 'debate')
                .map((b) => ({ sid: b.sid, name: b.name, points: b.points, top: top.some((m) => m.sid === b.sid), win: false }))
                .sort((x, y) => y.points - x.points || String(x.name).localeCompare(String(y.name), 'zh'));
            }
            const votes = (side) => {
              const first = new Map();
              read('choices').filter((c) => String(c.classroom) === String(room.id) && c.case === no && c.item === 'debate-post').sort((a, b) => (a.ts || 0) - (b.ts || 0))
                .forEach((c) => { if (!first.has(sidKey(c.sid))) first.set(sidKey(c.sid), c.choice); });
              // 政经辩论赛的辩后票在作业里（题号 debate.post，同 cloudbase-pg.sql 的 ck_debate_board）
              read('homework').filter((h) => String(h.classroom) === String(room.id) && h.payload && h.payload['debate.post'])
                .forEach((h) => { if (!first.has(sidKey(h.sid))) first.set(sidKey(h.sid), h.payload['debate.post'].v); });
              return Array.from(first.values()).filter((v) => v === side).length;
            };
            const board = {};
            ['pro', 'con'].forEach((side) => {
              const mine = posts.filter((p) => String(p.classroom) === String(room.id) && p.case_no === no && p.side === side && !p.hidden);
              board[side] = {
                members: members.filter((m) => String(m.classroom) === String(room.id) && m.case_no === no && m.side === side).length,
                posts: mine.length,
                top: ranked(room.id, no, side).slice(0, 10).map((m) => ({ sid: m.sid, name: m.name, nick: m.nick, likes: m.likes, posts: m.posts })),
                hot: mine.map((p) => ({ id: p.id, nick: p.nick, name: (members.find((m) => m.sid === p.sid && String(m.classroom) === String(room.id) && m.case_no === no) || {}).name, text: p.text, likes: likeCount(p.id) }))
                  .sort((a, b) => b.likes - a.likes || Number(b.id) - Number(a.id)).slice(0, 6),
                all: mine.slice().sort((a, b) => Number(a.id) - Number(b.id)).map((p) => ({ id: p.id, nick: p.nick, name: (members.find((m) => m.sid === p.sid && String(m.classroom) === String(room.id) && m.case_no === no) || {}).name, text: p.text, at: p.created_at, likes: likeCount(p.id) })),
                votes: votes(side),
              };
            });
            board.leaders = leaders(room.id, no);
            board.quota = quotaOf(room.id, no);
            board.awarded = read('bonus').filter((b) => String(b.classroom) === String(room.id) && b.day === day && b.kind === 'debate').map((b) => ({ sid: b.sid, name: b.name, points: b.points }));
            return board;
          }
          // 点赞、撤回（2026-11-27）都按发言找课堂和房间
          const byPost = name === 'ck_debate_like' || name === 'ck_debate_withdraw';
          const post = byPost ? posts.find((p) => String(p.id) === String(params.p_post) && !p.hidden) : null;
          if (byPost && !post) return { status: 'gone' };
          const classroom = post ? post.classroom : params.p_classroom;
          const no = post ? post.case_no : String(params.p_case);
          const room = rooms.find((row) => String(row.id) === String(classroom));
          const me = myCheckin(uid, classroom) || (teacher && room ? { sid: 'WBF0001', name: '王不凡', test: true } : null);
          if (!me) return { status: 'login' };
          const sid = sidKey(me.sid);
          const mem = members.find((m) => String(m.classroom) === String(classroom) && m.case_no === no && m.sid === sid);
          const voted = () => {
            const c = read('choices').filter((row) => String(row.classroom) === String(classroom) && row.case === no && row.item === 'debate-pre' && sidKey(row.sid) === sid && ['pro', 'con'].includes(row.choice))
              .sort((a, b) => (a.ts || 0) - (b.ts || 0))[0];
            if (c) return c.choice;
            // 政经辩论赛：辩前票在作业里（题号 debate.pre，同 cloudbase-pg.sql 的 ck_debate_side）
            const h = read('homework').find((row) => String(row.classroom) === String(classroom) && sidKey(row.sid) === sid && row.payload
              && row.payload['debate.pre'] && ['pro', 'con'].includes(row.payload['debate.pre'].v));
            return h ? h.payload['debate.pre'].v : null;
          };
          if (name === 'ck_debate_state') {
            if (mem) return { status: 'joined', side: mem.side, nick: mem.nick, test: Boolean(me.test) };
            const side = me.test ? null : voted();
            return { status: !side && !me.test ? 'pick' : 'nick', side, test: Boolean(me.test) };
          }
          if (name === 'ck_debate_join') {
            if (!room || !room.is_current) return { status: 'closed' };
            if (mem) return { status: 'ok', side: mem.side, nick: mem.nick };
            const side = me.test ? (['pro', 'con'].includes(params.p_side) ? params.p_side : null) : voted();
            if (!side) return { status: 'pick' };
            // 2026-11-18 起实名（同 cloudbase-pg.sql 的 ck_debate_join）：用登录时的姓名，同名的加学号末两位（还重复加末四位）；p_nick 不再使用
            const real = String(me.name || '').replace(/\s+/g, '').slice(0, 12) || `同学${String(sid).slice(-4)}`;
            const used = (nick) => members.some((m) => String(m.classroom) === String(classroom) && m.case_no === no && m.nick.toLowerCase() === nick.toLowerCase());
            let nick = real;
            if (used(nick)) nick = `${real.slice(0, 9)}·${String(sid).slice(-2)}`;
            if (used(nick)) nick = `${real.slice(0, 7)}·${String(sid).slice(-4)}`;
            if (used(nick)) return { status: 'taken' };
            members.push({ id: nextId(members), classroom: Number(classroom), case_no: no, side, sid, name: me.name, nick, joined_at: new Date().toISOString() });
            write('debatemembers', members);
            return { status: 'ok', side, nick };
          }
          // 聊天室发言撤回（2026-11-27，规则同 cloudbase-pg-20261127-聊天室撤回.sql 的 ck_debate_withdraw）：只能撤回自己的，课堂停止提交后不能撤回
          if (name === 'ck_debate_withdraw') {
            if (post.sid !== sid) return { status: 'not_mine' };
            if (!room || !room.is_current || !room.submissions_open) return { status: 'closed' };
            Object.assign(post, { hidden: true, withdrawn_at: new Date().toISOString() });
            write('debateposts', posts);
            return { status: 'ok', text: post.text };
          }
          if (!mem) return { status: 'join' };
          if (name === 'ck_debate_post') {
            if (!room || !room.is_current || !room.submissions_open) return { status: 'closed' };
            const text = String(params.p_text || '').replace(/\s+/g, ' ').trim();
            if (text.length < 2 || text.length > DEBATE.textMax) return { status: 'short' };
            const mine = posts.filter((p) => String(p.classroom) === String(classroom) && p.case_no === no && p.sid === sid);
            if (/^\d{2}$/.test(no) && mine.some((p) => !p.hidden)) return { status: 'once' };   // 辩论聊天室每人只能发一次言（2026-11-28；撤回的、被老师隐藏的不算）
            if (mine.some((p) => Date.now() - Date.parse(p.created_at) < DEBATE.gap)) return { status: 'wait' };
            if (mine.length >= DEBATE.perPerson) return { status: 'too_many' };
            const row = { id: nextId(posts), classroom: Number(classroom), case_no: no, side: mem.side, sid, nick: mem.nick, text, hidden: false, created_at: new Date().toISOString() };
            posts.push(row);
            write('debateposts', posts);
            return { status: 'ok', id: row.id };
          }
          if (name === 'ck_debate_like') {
            if (post.side !== mem.side) return { status: 'join' };
            if (post.sid === sid) return { status: 'mine' };
            const rest = likes.filter((l) => !(String(l.post_id) === String(post.id) && l.sid === sid));
            if (params.p_like) rest.push({ post_id: post.id, sid, created_at: new Date().toISOString() });
            write('debatelikes', rest);
            const count = rest.filter((l) => String(l.post_id) === String(post.id)).length;
            return { status: 'ok', likes: count, liked: Boolean(params.p_like) };
          }
          if (name === 'ck_debate_feed') {
            const same = (m) => String(m.classroom) === String(classroom) && m.case_no === no;
            return {
              status: 'ok', side: mem.side, nick: mem.nick,
              members: members.filter((m) => same(m) && m.side === mem.side).length,
              others: members.filter((m) => same(m) && m.side !== mem.side).length,
              posts: posts.filter((p) => same(p) && p.side === mem.side && !p.hidden).slice(-150)
                .map((p) => ({ id: p.id, nick: p.nick, text: p.text, at: p.created_at, mine: p.sid === sid, likes: likeCount(p.id), liked: likes.some((l) => String(l.post_id) === String(p.id) && l.sid === sid) })),
              top: ranked(classroom, no, mem.side).slice(0, DEBATE.top).map((m) => ({ nick: m.nick, likes: m.likes, me: m.sid === sid })),
              leaders: leaders(classroom, no).map((m) => ({ nick: m.nick, side: m.side, likes: m.likes, me: m.sid === sid, slots: m.slots, num: m.num, den: m.den })),
              quota: /^\d{2}$/.test(no) ? quotaOf(classroom, no) : null,
              spoke: /^\d{2}$/.test(no) && posts.some((p) => same(p) && p.sid === sid && !p.hidden),
              list: members.filter((m) => same(m) && m.side === mem.side).map((m) => {
                const mine = posts.filter((p) => same(p) && p.sid === m.sid && !p.hidden);
                const seen = read('presence').find((r) => String(r.classroom) === String(classroom) && r.sid === m.sid);
                return { nick: m.nick, me: m.sid === sid, likes: mine.reduce((n, p) => n + likeCount(p.id), 0), posts: mine.length,
                  online: Boolean(seen && Date.now() - Date.parse(seen.last_seen) < 120000), joined: m.joined_at };
              }).sort((a, b) => b.likes - a.likes || String(a.joined).localeCompare(String(b.joined))),
            };
          }
        }
        // 课程卡片与班级卡片上的“学生登录”开关（2026-12-02 课程开关 ＋ 2026-12-30 阶段 445 班级开关）
        if (name === 'ck_course_switches') {
          teacherOnly();
          const swRows = read('switches');
          const classes = read('classes');
          const slugs = Array.from(new Set(swRows.map((r) => r.course).concat(classes.map((k) => k.course)).filter(Boolean)));
          return slugs.map((slug) => {
            const sw = swRows.find((r) => r.course === slug);
            const cList = classes.filter((k) => k.course === slug);
            const courseClosed = Boolean(sw && sw.closed);
            const closedClasses = cList.filter((k) => courseClosed || Boolean(k.students_closed)).length;
            const totalClasses = cList.length;
            return {
              course: slug,
              course_closed: courseClosed,
              total_classes: totalClasses,
              closed_classes: closedClasses,
              closed: courseClosed || (totalClasses > 0 && closedClasses === totalClasses),
              at: (sw && sw.at) || new Date().toISOString(),
            };
          });
        }
        if (name === 'ck_set_students_closed') {
          teacherOnly();
          const slug = String(params.p_course || '');
          if (!/^[a-z0-9-]{2,40}$/.test(slug)) throw new Error('课程编号不正确');
          const close = Boolean(params.p_closed);
          const nowIso = new Date().toISOString();
          const rows = read('switches').filter((r) => r.course !== slug);
          rows.push({ course: slug, closed: close, at: nowIso });
          write('switches', rows);
          if (!close) {
            const classes = read('classes');
            const cList = classes.filter((k) => k.course === slug);
            if (cList.length && cList.every((k) => Boolean(k.students_closed))) {
              cList.forEach((k) => { k.students_closed = false; k.updated_at = nowIso; });
              write('classes', classes);
            }
          }
          return { course: slug, closed: close, tickets: 0 };
        }
        if (name === 'ck_set_class_students_closed') {
          teacherOnly();
          const classes = read('classes');
          const k = classes.find((c) => String(c.id) === String(params.p_class));
          if (!k) throw new Error('班级不存在');
          const close = Boolean(params.p_closed);
          const nowIso = new Date().toISOString();
          const swRows = read('switches');
          const sw = swRows.find((r) => r.course === k.course);
          if (!close && sw && sw.closed) {
            sw.closed = false;
            sw.at = nowIso;
            write('switches', swRows);
            classes.filter((c) => c.course === k.course).forEach((c) => {
              c.students_closed = String(c.id) !== String(k.id);
              c.updated_at = nowIso;
            });
          } else {
            k.students_closed = close;
            k.updated_at = nowIso;
          }
          write('classes', classes);
          const cList = classes.filter((c) => c.course === k.course);
          const courseClosed = Boolean(sw && sw.closed) || (cList.length > 0 && cList.every((c) => Boolean(c.students_closed)));
          return { class_id: k.id, course: k.course, closed: Boolean(k.students_closed), course_closed: courseClosed, tickets: 0 };
        }
        // 期中考查作业打分（规则同 cloudbase-pg.sql 的 ck_save_exam_score）
        if (name === 'ck_save_exam_score') {
          teacherOnly();
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room || !/^exam\d{2}$/.test(room.chapter)) throw new Error('这不是期中考查作业的课堂');
          const sid = sidKey(params.p_sid);
          const score = params.p_score == null || params.p_score === '' ? null : Number(params.p_score);
          if (score != null && !(score >= 0 && score <= 100 && Number.isInteger(score * 2))) throw new Error('得分应为 0—100（可到 0.5 分）');
          const comment = String(params.p_comment || '').trim().slice(0, 1000) || null;
          const rows = read('examscores');
          const at = rows.findIndex((row) => String(row.classroom) === String(room.id) && row.sid === sid);
          if (score == null && !comment) { if (at >= 0) rows.splice(at, 1); write('examscores', rows); return {}; }
          const row = at >= 0 ? rows[at] : { id: nextId(rows), classroom: room.id, sid };
          Object.assign(row, { name: String(params.p_name || '').trim().slice(0, 40) || row.name || null, score, comment, graded_at: new Date().toISOString() });
          if (at < 0) rows.push(row);
          write('examscores', rows);
          return { ...row };
        }
        // 期中考查作业：教师为未递交学生补传 Word 作业并记录补交时间等情况（规则同 cloudbase-pg.sql 的 ck_teacher_upload_exam）
        if (name === 'ck_teacher_upload_exam') {
          teacherOnly();
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room || !/^exam\d{2}$/.test(room.chapter)) throw new Error('这不是期中考查作业的课堂');
          const rawSid = String(params.p_sid || '').trim();
          const sKey = sidKey(rawSid);
          if (!/^[A-Z0-9]{4,20}$/.test(sKey)) throw new Error('学号不正确');
          const rawName = String(params.p_name || '').trim();
          const stuName = (rawName.length >= 2 ? rawName : `${rawName || sKey}同学`).slice(0, 20);
          const className = String(params.p_class_name || '').trim().slice(0, 40);
          const ent = params.p_entry && typeof params.p_entry === 'object' ? params.p_entry : null;
          const plain = ent ? String(ent.v || '').trim() : '';
          if (!plain) throw new Error('补传的作业正文不能为空');
          if (JSON.stringify(ent).length > 262144) throw new Error('补传内容超出大小上限（256KB），请精简后重试');
          const nowIso = new Date().toISOString();
          const lateIso = ent.late_at && !Number.isNaN(Date.parse(ent.late_at)) ? new Date(ent.late_at).toISOString() : nowIso;
          const cleanEntry = {
            v: plain.slice(0, 60000),
            html: String(ent.html || '').slice(0, 180000),
            at: lateIso,
            late: ent.late !== false,
            late_at: lateIso,
            uploaded_at: nowIso,
            by_teacher: true,
            file_name: String(ent.file_name || '').trim().slice(0, 160),
            late_way: String(ent.late_way || '').trim().slice(0, 60),
            late_note: String(ent.late_note || '').trim().slice(0, 300),
            overdue_text: String(ent.overdue_text || '').trim().slice(0, 80),
          };
          const rows = read('homework');
          let row = rows.filter((item) => String(item.classroom) === String(room.id) && sidKey(item.sid) === sKey).sort((a, b) => a.id - b.id)[0];
          if (row && row.payload && row.payload.exam && String(row.payload.exam.v || '').trim() && !row.payload.exam.by_teacher && !ent.allow_overwrite) {
            throw new Error('该学生已有本人线上递交记录，不能直接覆盖');
          }
          if (!row) {
            row = {
              id: Math.max(Date.now(), ...rows.map((item) => Number(item.id) + 1 || 0)),
              owner: `teacher:${sKey}`,
              course: room.course,
              classroom: Number(room.id) || room.id,
              unit: room.chapter,
              name: stuName,
              sid: rawSid.slice(0, 20) || sKey,
              class_name: className || null,
              group_name: null,
              payload: {},
              progress: 0,
              total: 1,
              submitted: false,
              created_at: nowIso,
            };
            rows.push(row);
          }
          row.name = stuName || row.name;
          if (className) row.class_name = className;
          row.payload = { ...(row.payload || {}), exam: cleanEntry };
          row.progress = Object.keys(row.payload).length;
          row.total = Math.max(Number(row.total) || 1, 1);
          row.submitted = true;
          row.submitted_at = lateIso;
          row.first_submitted_at = row.first_submitted_at || lateIso;
          row.ts = Date.now();
          row.updated_at = nowIso;
          write('homework', rows);
          return { status: 'ok', sid: sKey, submitted_at: lateIso, entry: cleanEntry };
        }
        // 2026-11-27 阶段 344：老师允许／拒绝新设备、设备异常名单（规则同 cloudbase-pg.sql）
        if (name === 'ck_decide_device') {
          teacherOnly();
          const reqs = read('devreqs');
          const req = reqs.find((row) => String(row.id) === String(params.p_id));
          if (!req) throw new Error('申请不存在');
          Object.assign(req, { status: params.p_allow ? 'approved' : 'rejected', decided_at: new Date().toISOString() });
          write('devreqs', reqs);
          secLog(params.p_allow ? 'device_allow' : 'device_deny', { owner: 'teacher', course: req.course, class_id: req.class_id, sid: req.sid, name: req.name });
          return { status: params.p_allow ? 'approved' : 'rejected' };
        }
        // 2026-11-28 阶段 345：设备异常自动提醒（规则同 cloudbase-pg.sql 的 ck_my_device_warn、ck_seen_device_warn；ck_device_report 多给 warned、seen）
        const DEVICE_WARN_TEXT = '系统监测到你的设备登录异常，请合规使用：不得交给 AI、脚本或他人代为登录、代为操作；发现后云间灵田销号、修为视情况扣除。'
          + '如果没有以上行为，请忽略本次弹窗，该信息为系统自动发送。';
        const devFlags = (classId, sid) => {
          const rooms = new Set(read('classrooms').filter((r) => String(r.class_id) === String(classId)).map((r) => String(r.id)));
          const ks = read('checkins').filter((k) => rooms.has(String(k.classroom)) && !k.auditor && sidKey(k.sid) === sid);
          const owners = new Set(ks.map((k) => k.owner));
          const owners7 = new Set(ks.filter((k) => Date.now() - Date.parse(k.created_at || 0) < 7 * 86400000).map((k) => k.owner));
          const logs = read('seclog').filter((s) => String(s.class_id) === String(classId) && sidKey(s.sid || '') === sid && Date.now() - Date.parse(s.at || 0) < 30 * 86400000);
          const server = read('devices').filter((d) => String(d.class_id) === String(classId) && d.sid === sid && /linux|无界面|headless/i.test(d.ua || '')).length;
          return [owners.size >= 10 && 'many', owners7.size >= 5 && 'burst', logs.some((s) => s.kind === 'bot') && 'bot', server > 0 && 'server', logs.some((s) => s.kind === 'device_hold') && 'held'].filter(Boolean);
        };
        if (name === 'ck_my_device_warn') {
          const uid = await this.ensureAnonymous();
          const room = read('classrooms').find((r) => String(r.id) === String(params.p_classroom));
          const me = myCheckin(uid, params.p_classroom);
          if (!room || !me) return { status: 'none' };
          const sid = sidKey(me.sid);
          const flags = devFlags(room.class_id, sid);
          const warns = read('devwarns');
          const mine = warns.filter((w) => String(w.class_id) === String(room.class_id) && w.sid === sid).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
          const last = mine[mine.length - 1];
          if (flags.length) {
            const since = last ? Date.parse(last.created_at) : 0;
            const rooms = new Set(read('classrooms').filter((r) => String(r.class_id) === String(room.class_id)).map((r) => String(r.id)));
            const ks = read('checkins').filter((k) => rooms.has(String(k.classroom)) && !k.auditor && sidKey(k.sid) === sid);
            const fresh = last && Date.now() - since > 7 * 86400000
              && (ks.some((k) => Date.parse(k.created_at) > since && !ks.some((k2) => k2.owner === k.owner && Date.parse(k2.created_at) <= since))
                || read('seclog').some((s) => String(s.class_id) === String(room.class_id) && sidKey(s.sid || '') === sid && ['bot', 'device_hold'].includes(s.kind) && Date.parse(s.at) > since));
            if (!last || fresh) {
              warns.push({ id: nextId(warns), class_id: room.class_id, course: room.course, sid, name: me.name, reason: flags.join(','), message: DEVICE_WARN_TEXT, created_at: new Date().toISOString(), seen_at: null });
              write('devwarns', warns);
            }
          }
          const open = read('devwarns').filter((w) => String(w.class_id) === String(room.class_id) && w.sid === sid && !w.seen_at)
            .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))[0];
          return open ? { status: 'warn', id: open.id, message: open.message, at: open.created_at } : { status: 'none' };
        }
        if (name === 'ck_seen_device_warn') {
          const uid = await this.ensureAnonymous();
          const warns = read('devwarns');
          const w = warns.find((x) => String(x.id) === String(params.p_id) && !x.seen_at);
          const rooms = w ? new Set(read('classrooms').filter((r) => String(r.class_id) === String(w.class_id)).map((r) => String(r.id))) : new Set();
          if (!w || !read('checkins').some((k) => k.owner === uid && rooms.has(String(k.classroom)) && sidKey(k.sid) === w.sid)) return { status: 'none' };
          w.seen_at = new Date().toISOString();
          write('devwarns', warns);
          return { status: 'ok' };
        }
        // 重点评估（2026-11-29 阶段 348，同 cloudbase-pg.sql 的 ck_watch_report）：本机不算，直接给本机表 watchreport 里放好的结果（测试用）
        if (name === 'ck_watch_report') {
          teacherOnly();
          const ready = read('watchreport');
          return ready.length ? ready[0] : { status: 'ok', rows: [] };
        }
        if (name === 'ck_device_report') {
          teacherOnly();
          const rooms = new Set(read('classrooms').filter((r) => String(r.class_id) === String(params.p_class)).map((r) => String(r.id)));
          const per = new Map();
          read('checkins').filter((k) => rooms.has(String(k.classroom)) && !k.auditor).forEach((k) => {
            const key = sidKey(k.sid);
            const row = per.get(key) || { sid: key, name: k.name, owners: new Set(), owners7: new Set(), last_at: null };
            row.owners.add(k.owner);
            if (Date.now() - Date.parse(k.created_at || 0) < 7 * 86400000) row.owners7.add(k.owner);
            if (!row.last_at || k.created_at > row.last_at) row.last_at = k.created_at;
            per.set(key, row);
          });
          const devs = read('devices').filter((d) => String(d.class_id) === String(params.p_class));
          const logs = read('seclog').filter((s) => String(s.class_id) === String(params.p_class) && Date.now() - Date.parse(s.at || 0) < 30 * 86400000);
          const rows = Array.from(per.values()).map((row) => {
            const mine = devs.filter((d) => d.sid === row.sid);
            const kinds = Array.from(new Set(mine.map((d) => d.ua).filter(Boolean))).sort();
            const bot = logs.filter((s) => s.sid === row.sid && s.kind === 'bot').length;
            const held = logs.filter((s) => s.sid === row.sid && s.kind === 'device_hold').length;
            const server = mine.filter((d) => /linux|无界面|headless/i.test(d.ua || '')).length;
            const flags = [row.owners.size >= 10 && 'many', row.owners7.size >= 5 && 'burst', bot > 0 && 'bot', server > 0 && 'server', held > 0 && 'held'].filter(Boolean);
            const warned = read('devwarns').filter((w) => String(w.class_id) === String(params.p_class) && w.sid === row.sid);
            return { sid: row.sid, name: row.name, devices: row.owners.size, devices7: row.owners7.size, last_at: row.last_at, kinds: kinds.join('、') || null, ips: 0, server, bot, held, flags,
              warned: warned.length ? warned.map((w) => w.created_at).sort().pop() : null, seen: warned.length ? warned.every((w) => w.seen_at) : null };
          }).filter((row) => row.flags.length).sort((a, b) => b.flags.length - a.flags.length || b.devices - a.devices);
          return { status: 'ok', rows };
        }
        if (name === 'ck_decide_pin_request') {
          teacherOnly();
          const asks = read('pinreqs');
          const ask = asks.find((row) => String(row.id) === String(params.p_id));
          if (!ask) throw new Error('申请不存在');
          const at = new Date().toISOString();
          // 2026-12-09 阶段 377（规则同 cloudbase-pg.sql）：同一台设备为同一学号在别的班提的、还没处理的申请（免课堂码的“忘记口令”给名下各班各记一条）一起处理
          const group = asks.filter((row) => row === ask || (row.sid === ask.sid && row.owner === ask.owner && row.status === 'pending'));
          if (params.p_allow) {
            const pins = read('pins');
            group.forEach((one) => {
              let pin = pins.find((row) => String(row.class_id) === String(one.class_id) && row.sid === one.sid);
              if (!pin) { pin = { class_id: one.class_id, sid: one.sid }; pins.push(pin); }
              Object.assign(pin, { pin_hash: null, salt: null, fails: 0, locks: 0, locked_until: null, set_at: null, updated_at: at, reset_owner: one.owner });
            });
            write('pins', pins);
          }
          group.forEach((one) => Object.assign(one, { status: params.p_allow ? 'approved' : 'rejected', decided_at: at }));
          write('pinreqs', asks);
          group.forEach((one) => secLog(params.p_allow ? 'pin_allow' : 'pin_deny', { course: one.course, class_id: one.class_id, sid: one.sid, name: one.name, owner: 'teacher',
            ...(one === ask ? {} : { detail: '与同一学号在另一个班的申请一起处理' }) }));
          return params.p_allow ? 'approved' : 'rejected';
        }
        // 这堂课感觉怎么样（规则同 cloudbase-pg.sql 的 ck_set_mood / ck_my_mood / ck_mood_stats）：老师只看人数。
        // 2026-12-03 起每人每个课堂只有一票（用户：“匿名建议箱中的笑脸和苦脸，该堂课点过的同学就不能再点了”）：已经选过（不论哪一天）就不再改动，
        // 撤回（0）也不改，返回 done 和已选的那一票；以前每天一票留下几条时取最后选的那一条（日期最新，同一天里时间最新）
        if (name === 'ck_set_mood' || name === 'ck_my_mood') {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          const day = today();
          const rows = read('moods');
          const chosen = me ? rows.filter((row) => String(row.classroom) === String(params.p_classroom) && row.sid === sidKey(me.sid))
            .sort((a, b) => String(b.day).localeCompare(String(a.day)) || String(b.at || '').localeCompare(String(a.at || '')))[0] : null;
          if (name === 'ck_my_mood') return chosen ? chosen.mood : 0;
          if (!me) return { status: 'login' };
          if (!read('classrooms').some((row) => String(row.id) === String(params.p_classroom) && row.is_current)) return { status: 'closed' };
          const mood = Number(params.p_mood);
          if (![-1, 0, 1].includes(mood)) throw new Error('请选择笑脸或不高兴的脸');
          if (chosen) return { status: 'done', mood: chosen.mood, bonus: 0 };
          if (!mood) return { status: 'ok', mood: 0, bonus: 0 };
          rows.push({ classroom: Number(params.p_classroom), sid: sidKey(me.sid), day, mood, at: new Date().toISOString() });
          write('moods', rows);
          // 隐藏彩蛋（2026-11-05）：点笑脸加 EGG.mood 修为，每人每天只加一次（本班各课堂合起来；选“不开心”不加不扣）
          let bonus = 0;
          if (mood === 1) {
            const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
            const sameClass = new Set(read('classrooms').filter((row) => row.course === room.course && String(row.class_id || '') === String(room.class_id || '')).map((row) => String(row.id)));
            const list = read('bonus');
            if (!list.some((row) => row.kind === 'mood' && row.sid === sidKey(me.sid) && row.day === day && sameClass.has(String(row.classroom)))) {
              list.push({ id: `${Date.now()}-mood`, course: room.course, classroom: room.id, day, kind: 'mood', sid: sidKey(me.sid), name: me.name, points: EGG.mood, created_at: new Date().toISOString() });
              write('bonus', list);
              bonus = EGG.mood;
            }
          }
          return { status: 'ok', mood, bonus };
        }
        if (name === 'ck_mood_stats') {
          if (!localStorage.getItem(prefix + 'teacher')) return [];
          const ids = new Set((params.p_classrooms || []).map(String));
          const groups = new Map();
          read('moods').filter((row) => ids.has(String(row.classroom))).forEach((row) => {
            const key = `${row.classroom}|${row.day}`;
            const item = groups.get(key) || { classroom: row.classroom, day: row.day, up: 0, down: 0 };
            if (row.mood > 0) item.up += 1; else item.down += 1;
            groups.set(key, item);
          });
          return Array.from(groups.values()).sort((a, b) => String(b.day).localeCompare(String(a.day)));
        }
        // 章节页核对本人是否已登录本课堂；每天第一次打开补记一次加入
        if (name === 'ck_checkin_today') {
          { const shut = read('classrooms').find((row) => String(row.id) === String(params.p_classroom)); if (shut ? classStudentsClosed(shut.class_id, shut.course) : studentsClosed(null)) return ['closed']; }
          const uid = await this.ensureAnonymous();
          const open = classroomState(params.p_classroom) !== null;
          let me = myCheckin(uid, params.p_classroom);
          if (!me || sidKey(me.sid) !== sidKey(params.p_sid)) {
            me = myCheckin(uid, params.p_classroom, true);   // 旁听（2026-11-05）
            if (!me || sidKey(me.sid) !== sidKey(params.p_sid)) return open ? 'login' : 'past';
          }
          if (open && me.session !== today()) {
            const rows = read('checkins');
            rows.push({ ...me, id: nextId(rows), session: today(), ts: Date.now() });
            write('checkins', rows);
          }
          // 2026-11-04：已登录过的设备直接打开章节页，也刷新“最近登录”（规则同 cloudbase-pg.sql，2 分钟内不重复写）
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const devices = read('devices');
          const mine = room && devices.find((d) => String(d.class_id) === String(room.class_id) && d.sid === sidKey(me.sid) && d.owner === uid);
          if (mine && Date.now() - Date.parse(mine.last_at || 0) > 120000) {
            mine.last_at = new Date().toISOString();
            write('devices', devices);
          }
          visitTouch(params.p_classroom, sidKey(me.sid), me.name, uid, 'open', me.auditor);
          // 隐藏彩蛋（2026-11-05，规则同 cloudbase-pg.sql）：每人每天记一次登录；同一周（周一至周日）满 EGG.days 天加 EGG.week 修为，每周一次。旁听不算
          if (!me.auditor && room && room.class_id != null) {
            const days = read('logindays');
            const sid = sidKey(me.sid);
            const day = today();
            if (!days.some((row) => String(row.class_id) === String(room.class_id) && row.sid === sid && row.day === day)) {
              days.push({ class_id: room.class_id, sid, day });
              write('logindays', days);
              const at = new Date(`${day}T00:00:00Z`);
              const monday = new Date(at.getTime() - ((at.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
              const sunday = new Date(Date.parse(`${monday}T00:00:00Z`) + 6 * 86400000).toISOString().slice(0, 10);
              const count = days.filter((row) => String(row.class_id) === String(room.class_id) && row.sid === sid && row.day >= monday && row.day <= sunday).length;
              const classRooms = new Set(read('classrooms').filter((row) => String(row.class_id) === String(room.class_id)).map((row) => String(row.id)));
              const list = read('bonus');
              if (count >= EGG.days && !list.some((row) => row.kind === 'week' && row.sid === sid && row.day === monday && classRooms.has(String(row.classroom)))) {
                list.push({ id: `${Date.now()}-week`, course: room.course, classroom: room.id, day: monday, kind: 'week', sid, name: me.name, points: EGG.week, created_at: new Date().toISOString() });
                write('bonus', list);
                return ['ok', { bonus: EGG.week, kind: 'week', days: count }];
              }
            }
          }
          return me.auditor ? 'audit' : 'ok';
        }
        // 本人递交情况（规则同 cloudbase-pg.sql 的 ck_my_submissions）
        if (name === 'ck_my_submissions') {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          if (!me) return { status: 'login' };
          const sid = sidKey(me.sid);
          const mine = (doc) => String(doc.classroom) === String(params.p_classroom) && sidKey(doc.sid) === sid;
          const first = new Map();
          const add = (key, ts) => { if (!first.has(key) || ts < first.get(key)) first.set(key, ts); };
          read('choices').filter(mine).forEach((doc) => add(`${doc.case}:${/^match-/.test(doc.item) ? 'match' : doc.item}`, Number(doc.ts) || 0));
          read('answers').filter(mine).forEach((doc) => add(`${doc.case}:${doc.item}`, Number(doc.ts) || 0));
          read('homework').filter(mine).forEach((doc) => Object.keys(doc.payload || {}).forEach((key) => add(key, Number(doc.ts) || 0)));
          return { status: 'ok', items: Array.from(first.entries()).map(([key, ts]) => ({ key, ts })).sort((a, b) => a.ts - b.ts) };
        }
        // 猜词游戏大屏（2026-11-26，规则同 cloudbase-pg-20261126-猜词游戏大屏.sql 的 ck_wg_live／join／vote／pick／control）：本机表 wgrounds（一轮一行）、wgmembers（每轮每人一行）。
        // 本机测试时同一个浏览器常常既登录了工作台又以学生登录了课堂：投屏页（页面里有猜词词组）和 ck_wg_control 按老师算，学生页按学生算
        // 课堂完整版：这个课堂猜词游戏各天的第一名（2026-12-03，规则同后台 ck_wg_winners：得分最高的一组、并列都算，最高分是 0 不算）
        if (name === 'ck_wg_winners') {
          if (!localStorage.getItem(prefix + 'teacher')) throw new Error('只有教师账号可以查看猜词游戏的名次');
          const done = read('wgrounds').filter((x) => String(x.classroom) === String(params.p_classroom) && x.phase === 'done');
          const dayList = Array.from(new Set(done.map((x) => x.day))).sort();
          return { days: dayList.map((day) => {
            const list = done.filter((x) => x.day === day), top = Math.max(0, ...list.map((x) => Number(x.score) || 0));
            return { day, rounds: list.length, top,
              winners: top > 0 ? list.filter((x) => Number(x.score) === top).sort((a, b) => a.round_no - b.round_no)
                .map((x) => ({ no: x.round_no, group: x.group_name || '', score: x.score, people: (x.players || []).map((p) => ({ name: p.name, role: p.role })) })) : [] };
          }) };
        }
        if (/^ck_wg_(live|join|vote|pick|control)$/.test(name)) {
          const uid = await this.ensureAnonymous();
          const cid = params.p_classroom;
          const room = read('classrooms').find((r) => String(r.id) === String(cid));
          const me = myCheckin(uid, cid);
          const teacher = Boolean(localStorage.getItem(prefix + 'teacher')) && (!me || name === 'ck_wg_control' || Boolean(document.querySelector('[data-wordgame-data]')));
          const day = today();
          let rounds = read('wgrounds');
          let members = read('wgmembers');
          const save = () => { write('wgrounds', rounds); write('wgmembers', members); };
          const sameDay = (x) => String(x.classroom) === String(cid) && x.day === day;
          const current = () => rounds.filter(sameDay).sort((a, b) => b.id - a.id)[0] || null;
          const roster = () => {
            const klass = room && read('classes').find((k) => String(k.id) === String(room.class_id));
            return ((klass && klass.roster) || []).map((p, i) => ({ sid: sidKey(p.sid), no: i + 1, name: p.name }));
          };
          const noOf = (sid) => (roster().find((p) => p.sid === sid) || {}).no || null;
          const keyOf = (r, sid) => {   // 后台是 md5 前 12 位；本机用一个简单的散列代替，同样每轮不同、看不出学号
            let h = 2166136261 >>> 0;
            for (const ch of `${r.id}:${sid}`) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
            return (h.toString(16).padStart(8, '0') + (h >>> 7).toString(16).padStart(8, '0')).slice(0, 12);
          };
          const membersOf = (r) => members.filter((m) => m.round_id === r.id);
          // 今天本课堂上过台的同学（2026-11-29 阶段 349，同后台 ck_wg_played）：不算 except 这一轮
          const playedOf = (except) => Array.from(new Set(rounds.filter((x) => sameDay(x) && x.phase === 'done' && (!except || x.id !== except.id))
            .flatMap((x) => x.players.map((p) => p.sid)).filter(Boolean)));
          const playedCount = (except, sid) => rounds.filter((x) => sameDay(x) && x.phase === 'done' && (!except || x.id !== except.id) && x.players.some((p) => p.sid === sid)).length;
          const view = (r, sid) => {
            if (!r) return null;
            const ms = membersOf(r);
            const mine = sid ? ms.find((m) => m.sid === sid) : null;
            const mp = sid ? r.players.find((p) => p.sid === sid) : null;
            const out = { id: r.id, no: r.round_no, phase: r.phase, closed: Boolean(r.closed_at), mode: r.mode, minutes: r.minutes, score: r.score, go_at: r.go_at || null,
              players: r.players.map((p) => ({ name: p.name, role: p.role, drawn: Boolean(p.drawn), me: Boolean(sid) && p.sid === sid, ...(teacher ? { sid: p.sid } : {}) })),
              joined: ms.filter((m) => m.joined).length,
              votes: { 1: ms.filter((m) => m.joined && m.vote === 1).length, 2: ms.filter((m) => m.joined && m.vote === 2).length },
              mine: { joined: mine ? mine.joined : null, vote: mine ? mine.vote : null, role: mp ? mp.role : null, drawn: Boolean(mp && mp.drawn) } };
            if (r.phase === 'pick' && mp && mp.drawn) {
              const all = ms.filter((m) => m.joined && m.sid !== sid);
              const played = playedOf(r);
              const cands = all.some((m) => !played.includes(m.sid)) ? all.filter((m) => !played.includes(m.sid)) : all;   // 今天上过台的不列（2026-11-29）
              out.pick = cands.map((m) => ({ no: noOf(m.sid), key: keyOf(r, m.sid),
                label: m.name + (cands.filter((x) => nameKey(x.name) === nameKey(m.name)).length > 1 && noOf(m.sid) ? ` · ${noOf(m.sid)}号` : '') }))
                .sort((a, b) => (a.no || 9999) - (b.no || 9999)).map(({ key, label }) => ({ key, label }));
            }
            if (teacher) {
              out.group = r.group_name || null;
              out.members = ms.map((m) => ({ sid: m.sid, name: m.name, no: noOf(m.sid), joined: m.joined, vote: m.vote })).sort((a, b) => (a.no || 9999) - (b.no || 9999));
            }
            return out;
          };
          const live = () => {
            const r = current();
            const out = { status: 'ok', now: Date.now(), teacher, round: view(r, teacher ? null : sidKey(me.sid)),
              board: rounds.filter((x) => sameDay(x) && x.phase === 'done').sort((a, b) => a.round_no - b.round_no)
                .map((x) => ({ no: x.round_no, score: x.score, names: x.players.map((p) => p.name),
                  ...(teacher ? { group: x.group_name || null, people: x.players.map((p) => ({ sid: p.sid, name: p.name })) } : {}) })) };
            if (teacher) {
              const played = playedOf(r);
              const seen = new Map();
              read('checkins').filter((c) => String(c.classroom) === String(cid) && c.session === day && c.verified && !c.auditor).forEach((c) => seen.set(sidKey(c.sid), c));
              out.present = Array.from(seen.entries()).map(([sid, c]) => {
                const m = r ? membersOf(r).find((x) => x.sid === sid) : null;
                return { sid, name: c.name, no: noOf(sid), joined: m ? m.joined : null, played: played.includes(sid) };
              }).sort((a, b) => (a.no || 9999) - (b.no || 9999));
            }
            return out;
          };
          if (name === 'ck_wg_live') {
            if (!teacher && !me) return { status: 'login' };
            if (!room) return { status: 'gone' };
            return live();
          }
          if (name !== 'ck_wg_control') {
            if (teacher) return { ...live(), result: 'teacher' };
            if (!me) return { status: 'login' };
            const sid = sidKey(me.sid);
            const r = current();
            if (!r || r.closed_at) return { ...live(), result: 'closed' };
            if (name === 'ck_wg_join') {
              const join = params.p_join !== false;
              if (!join && ['pick', 'ready', 'play'].includes(r.phase) && r.players.some((p) => p.sid === sid)) return { ...live(), result: 'onstage' };
              const m = members.find((x) => x.round_id === r.id && x.sid === sid);
              if (m) { m.joined = join; m.name = me.name; if (!join) m.vote = null; } else members.push({ round_id: r.id, sid, name: me.name, joined: join, vote: null });
              save();
              return { ...live(), result: 'ok' };
            }
            if (name === 'ck_wg_vote') {
              if (![1, 2].includes(Number(params.p_mode))) throw new Error('只能投“抽 1 人上台”或“抽 2 人上台”');
              if (r.phase !== 'vote') return { ...live(), result: 'phase' };
              const m = members.find((x) => x.round_id === r.id && x.sid === sid && x.joined);
              if (!m) return { ...live(), result: 'notjoined' };
              m.vote = Number(params.p_mode);
              save();
              return { ...live(), result: 'ok' };
            }
            const drawn = r.players.find((p) => p.sid === sid && p.drawn);
            if (r.phase !== 'pick' || !drawn) return { ...live(), result: 'phase' };
            const cands = membersOf(r).filter((m) => m.joined && m.sid !== sid);
            const key = String(params.p_key || '').trim();
            const typed = nameKey(String(params.p_name || '').slice(0, 40));
            let hit = null;
            if (key) hit = cands.find((m) => keyOf(r, m.sid) === key) || null;
            else if (typed) {
              const same = cands.filter((m) => nameKey(m.name) === typed);
              if (same.length > 1) return { ...live(), result: 'many' };
              hit = same[0] || null;
              if (!hit && typed === nameKey(me.name)) return { ...live(), result: 'self' };
              if (!hit) {
                const who = read('checkins').filter((c) => String(c.classroom) === String(cid) && c.session === day && c.verified && !c.auditor
                  && nameKey(c.name) === typed && sidKey(c.sid) !== sid).pop();
                if (who) return { ...live(), result: 'notjoined', who: who.name };
              }
            }
            if (!hit) return { ...live(), result: 'nobody' };
            const playedNow = playedOf(r);   // 今天上过台的：还有别人时不能选（2026-11-29）
            if (playedNow.includes(hit.sid) && cands.some((m) => !playedNow.includes(m.sid))) return { ...live(), result: 'played', who: hit.name };
            r.players = [{ ...drawn, role: 'describer' }, { sid: hit.sid, name: hit.name, role: 'guesser', drawn: false }];
            r.phase = 'ready';
            save();
            return { ...live(), result: 'ok' };
          }
          teacherOnly();
          if (!room) throw new Error('课堂不存在');
          const v = params.p_value || {};
          const act = params.p_action;
          let r = current();
          const ok = (result = 'ok') => { save(); return { ...live(), result }; };
          const slotOf = (value) => (/^[01]$/.test(String(value == null ? '' : value)) ? Number(value) : null);
          // 抽人（2026-11-29 阶段 349，同后台 ck_wg_pick_pool）：台上的人（ex）strict 时不抽、否则排最后；今天上过台的排在后面；再按今天、以前上台次数，随机
          const drawPool = (round, n, ex, strict) => {
            const played = playedOf(round);
            const drawCount = (sid) => read('draws').filter((d) => String(d.class_id) === String(room.class_id) && (d.kind || 'wordgame') === 'wordgame' && sidKey(d.sid) === sid).length;
            const list = membersOf(round).filter((m) => m.joined && !(strict && ex.includes(m.sid)))
              .map((m) => ({ m, a: ex.includes(m.sid) ? 1 : 0, b: played.includes(m.sid) ? 1 : 0, c: playedCount(round, m.sid), d: drawCount(m.sid), k: Math.random() }))
              .sort((x, y) => x.a - y.a || x.b - y.b || x.c - y.c || x.d - y.d || x.k - y.k).slice(0, n);
            return { pool: list.map((x) => x.m), again: list.some((x) => x.b === 1) };
          };
          if (act === 'open' || act === 'next') {
            if (act === 'open' && r && r.phase !== 'done') { r.closed_at = null; return ok(); }
            if (r && r.phase === 'play') return ok('playing');
            const prev = r;
            r = { id: nextId(rounds), course: room.course, classroom: room.id, class_id: room.class_id, day,
              round_no: Math.max(0, ...rounds.filter(sameDay).map((x) => x.round_no)) + 1, phase: prev ? 'vote' : 'join', mode: null, players: [],
              minutes: prev ? prev.minutes : 2, group_name: null, go_at: null, score: null, recorded: [], closed_at: null };
            rounds.push(r);
            if (prev) membersOf(prev).forEach((m) => members.push({ ...m, round_id: r.id, vote: null }));
            // 下一组（2026-11-29 阶段 349，同后台）：上一轮定了抽几人的，不再投票，直接按同样的人数抽人
            if (act === 'next' && prev && [1, 2].includes(Number(prev.mode)) && membersOf(r).filter((m) => m.joined).length >= 2) {
              const got = drawPool(r, Number(prev.mode), [], false);
              r.mode = Number(prev.mode);
              r.players = got.pool.map((m, i) => ({ sid: m.sid, name: m.name, role: i === 0 ? 'describer' : 'guesser', drawn: true }));
              r.phase = r.mode === 2 ? 'ready' : 'pick';
              return ok(got.again ? 'again' : 'ok');
            }
            return ok();
          }
          if (act === 'clear') {
            const ids = rounds.filter(sameDay).map((x) => x.id);
            rounds = rounds.filter((x) => !ids.includes(x.id));
            members = members.filter((m) => !ids.includes(m.round_id));
            return ok();
          }
          if (!r) return ok('closed');
          if (act === 'close') { r.closed_at = r.closed_at || new Date().toISOString(); return ok(); }
          if (r.closed_at) return ok('closed');
          if (act === 'phase') {
            if (!['join', 'vote'].includes(v.phase) || !['join', 'vote', 'pick', 'ready'].includes(r.phase)) return ok('phase');
            if (['pick', 'ready'].includes(r.phase)) { r.players = []; r.mode = null; }
            r.phase = v.phase;
            return ok();
          }
          if (act === 'draw') {
            if (!['join', 'vote', 'pick', 'ready'].includes(r.phase)) return ok('phase');
            const joined = membersOf(r).filter((m) => m.joined);
            const onStage = r.players.map((p) => p.sid);
            // 抽人用上面的 drawPool（2026-11-29 阶段 349）
            const slot = slotOf(v.slot);
            if (slot != null && ['pick', 'ready'].includes(r.phase) && slot < r.players.length) {
              const got = drawPool(r, 1, onStage, true);
              const pick = got.pool[0];
              if (!pick) return ok('few');
              r.players[slot] = { ...r.players[slot], sid: pick.sid, name: pick.name, drawn: true };
              return ok(got.again ? 'again' : 'ok');
            }
            let mode = [1, 2].includes(Number(v.mode)) ? Number(v.mode) : ['pick', 'ready'].includes(r.phase) ? r.mode : null;
            if (!mode) {
              const a = joined.filter((m) => m.vote === 1).length;
              const b = joined.filter((m) => m.vote === 2).length;
              if (a === b) return ok('tie');
              mode = a > b ? 1 : 2;
            }
            if (joined.length < 2) return ok('few');
            const got = drawPool(r, mode, onStage, false);
            r.mode = mode;
            r.players = got.pool.map((m, i) => ({ sid: m.sid, name: m.name, role: i === 0 ? 'describer' : 'guesser', drawn: true }));
            r.phase = mode === 2 ? 'ready' : 'pick';
            r.go_at = null;
            r.score = null;
            return ok(got.again ? 'again' : 'ok');
          }
          if (act === 'partner') {
            if (!['pick', 'ready'].includes(r.phase)) return ok('phase');
            const sid = sidKey(v.sid);
            const person = roster().find((p) => p.sid === sid);
            if (!person) return ok('nobody');
            const n = r.players.length;
            let slot = slotOf(v.slot);
            if (slot == null) slot = 1;
            if (slot >= n) slot = n;
            if (r.players.some((p, i) => p.sid === sid && i !== slot)) return ok('same');
            if (slot >= n) r.players.push({ sid, name: person.name, role: r.players[0] && r.players[0].role === 'guesser' ? 'describer' : 'guesser', drawn: false });
            else r.players[slot] = { ...r.players[slot], sid, name: person.name, drawn: false };
            const m = members.find((x) => x.round_id === r.id && x.sid === sid);
            if (m) m.joined = true; else members.push({ round_id: r.id, sid, name: person.name, joined: true, vote: null });
            r.players.sort((a, b) => (a.role === 'guesser') - (b.role === 'guesser'));
            if (r.players.length >= 2) r.phase = 'ready';
            return ok();
          }
          if (act === 'swap') {
            if (r.phase !== 'ready' || r.players.length < 2) return ok('phase');
            r.players = [{ ...r.players[1], role: 'describer' }, { ...r.players[0], role: 'guesser' }];
            return ok();
          }
          if (act === 'minutes') {
            if (!/^[1-5]$/.test(String(v.minutes == null ? '' : v.minutes)) || r.phase === 'play') return ok('phase');
            r.minutes = Number(v.minutes);
            return ok();
          }
          if (act === 'group') { r.group_name = String(v.group || '').trim().slice(0, 80) || null; return ok(); }
          if (act === 'start') {
            if (r.phase !== 'ready' || r.players.length < 2) return ok('phase');
            const delay = /^\d{1,2}$/.test(String(v.delay == null ? '' : v.delay)) ? Math.min(10, Number(v.delay)) : 3;
            if (room.class_id) {
              const draws = read('draws');
              r.players.filter((p) => !r.recorded.includes(p.sid)).forEach((p, i) => draws.push({ id: `${Date.now()}-wg${i}`, course: room.course, class_id: room.class_id,
                classroom: room.id, sid: p.sid, name: p.name, kind: 'wordgame', drawn_at: new Date().toISOString() }));
              write('draws', draws);
            }
            r.recorded = Array.from(new Set([...r.recorded, ...r.players.map((p) => p.sid)]));
            if (/^[1-5]$/.test(String(v.minutes == null ? '' : v.minutes))) r.minutes = Number(v.minutes);
            if (String(v.group || '').trim()) r.group_name = String(v.group).trim().slice(0, 80);
            r.phase = 'play';
            r.go_at = Date.now() + delay * 1000;
            r.score = null;
            return ok();
          }
          if (act === 'back') { if (r.phase !== 'play') return ok('phase'); r.phase = 'ready'; r.go_at = null; return ok(); }
          if (act === 'finish') {
            if (r.phase !== 'play') return ok('phase');
            r.phase = 'done';
            r.score = /^\d{1,3}$/.test(String(v.score == null ? '' : v.score)) ? Number(v.score) : 0;
            if (String(v.group || '').trim()) r.group_name = String(v.group).trim().slice(0, 80);
            return ok();
          }
          throw new Error(`不认识的操作：${act}`);
        }
        // 小游戏“老师开始”（2026-11-22，规则同 cloudbase-pg-20261122-小游戏老师开始.sql）：本机表 gamestarts（每课堂每个小游戏一行）
        if (name === 'ck_game_started' || name === 'ck_game_start') {
          let rows = read('gamestarts');
          if (name === 'ck_game_start') {
            teacherOnly();
            if (!read('classrooms').some((r) => String(r.id) === String(params.p_classroom))) throw new Error('课堂不存在');
            if (!/^(mech|disc|biz|dmq):\d{2}$/.test(params.p_game || '')) throw new Error('小游戏编号不对');   // dmq:NN 政经弹幕小问题“开放作答”（2026-11-27）
            const same = (r) => String(r.classroom) === String(params.p_classroom) && r.game === params.p_game;
            // 机制图闯关每次“开始”是新的一局（2026-11-27）：上一局的进度和成绩清掉；已经开着时再点“开始”不算新的一局（开始时刻不变）
            if (/^mech:/.test(params.p_game) && params.p_on !== false) {
              if (!rows.some(same)) {
                write('mechruns', read('mechruns').filter((r) => !(String(r.classroom) === String(params.p_classroom) && r.case_no === params.p_game.slice(5))));
                rows.push({ classroom: params.p_classroom, game: params.p_game, started_at: new Date().toISOString() });
              }
            } else {
              rows = rows.filter((r) => !same(r));
              if (params.p_on !== false) rows.push({ classroom: params.p_classroom, game: params.p_game, started_at: new Date().toISOString() });
            }
            write('gamestarts', rows);
          }
          const started = {};
          rows.filter((r) => String(r.classroom) === String(params.p_classroom)).forEach((r) => { started[r.game] = r.started_at; });
          return { status: 'ok', dmq: true, started };
        }
        // 投屏页“复原”把这个课堂进行到哪一步的状态复位（2026-12-04 阶段 371，规则同 tools/ 里 2026-12-04 阶段 371 的增量 SQL 的 ck_room_reset_games）：
        //   学生的作答、聊天、投票、修为都不删；PK 一局、辩论流程、辩后投票的停止递交、老师开始的门删掉；没人交卷进场的抢答闯关删掉、其余关上；
        //   猜谜大屏状态删掉、那一轮结束；投票、猜词关上；经营沙盘回到第一步
        if (name === 'ck_room_reset_games') {
          teacherOnly();
          if (!read('classrooms').some((r) => String(r.id) === String(params.p_classroom))) throw new Error('课堂不存在');
          const mine = (r) => String(r.classroom) === String(params.p_classroom);
          const out = { status: 'ok', pk: 0, debate: 0, debate_post: 0, gates: 0, acts_cleared: 0, acts_closed: 0, puzzle: 0, polls: 0, wordgame: 0, biz: 0 };
          const drop = (kind, test) => { const rows = read(kind); const keep = rows.filter((r) => !test(r)); if (keep.length !== rows.length) write(kind, keep); return rows.length - keep.length; };
          const nowIso = new Date().toISOString();
          out.pk = drop('tlgames', mine);
          out.debate = drop('debatematches', mine);
          out.debate_post = drop('stops', (r) => mine(r) && (r.item === 'debate.post' || /^\d{2}:debate-post$/.test(r.item)));
          out.gates = drop('gamestarts', mine);
          const answered = new Set(read('actanswers').map((a) => String(a.game_id)).concat(read('actentries').map((e) => String(e.game_id))));
          out.acts_cleared = drop('actgames', (g) => mine(g) && !answered.has(String(g.id)));
          const acts = read('actgames');
          acts.filter((g) => mine(g) && !g.closed_at).forEach((g) => { g.closed_at = nowIso; out.acts_closed += 1; });
          if (out.acts_closed) write('actgames', acts);
          const rounds = read('puzzles');
          if (rounds.some((r) => mine(r) && r.is_open)) { rounds.forEach((r) => { if (mine(r)) r.is_open = false; }); write('puzzles', rounds); }
          out.puzzle = drop('puzzlegames', mine);
          const polls = read('polls');
          polls.filter((p) => mine(p) && p.status === 'open').forEach((p) => { p.status = 'closed'; p.closed_at = p.closed_at || nowIso; out.polls += 1; });
          if (out.polls) write('polls', polls);
          const words = read('wgrounds');
          words.filter((r) => mine(r) && !r.closed_at).forEach((r) => { r.closed_at = nowIso; out.wordgame += 1; });
          if (out.wordgame) write('wgrounds', words);
          const biz = read('bizgames');
          biz.filter((g) => mine(g) && ((g.stage || 'chat') !== 'chat' || Object.keys(g.reps || {}).length || g.event || g.shown || g.clock))
            .forEach((g) => { Object.assign(g, { stage: 'chat', reps: {}, event: null, shown: null, clock: null }); out.biz += 1; });
          if (out.biz) write('bizgames', biz);
          return out;
        }
        // 云间笔记（2026-12-09 阶段 376，规则同 tools/cloudbase-pg-20261209-云间笔记.sql 的 ck_memo_list／ck_memo_save／ck_memo_trash／ck_memo_versions）：
        //   本机表 memos、memoversions，按教师账号分开（owner＝本机登录的教师）；保存带版本号，版本号对不上时以最新改动为准（比改动时刻）：
        //   传进来的更新就覆盖（这里这一份进旧版本，kind=replaced，返回 ok＋replaced），更旧或一样就不覆盖（传进来的进旧版本，kind=lost、版本号记负数，返回 superseded）；
        //   文件夹名单 _folders 照旧返回 conflict。正文最多 512KB、5000 段，每个账号 3000 篇；同一篇 10 分钟内最多存一份旧版本（p_snap、被盖掉时一定存；没采用的不算），
        //   只留最近 20 份（按存进来的先后）；最近删除满 30 天不再显示（不真删）
        // 上锁（2026-12-17 阶段 401，规则同 tools/cloudbase-pg-20261217-云间笔记上锁.sql）：行上多一个 lock（密码、位数、上锁时刻、连错次数、等到几点）；
        //   上了锁的：列表不给正文、version 写 0（真版本号在 lock.ver），locks 列出全部上了锁的；存要在正文里带 lock（密码），没带或不对不存、回 locked；旧版本不给内容；
        //   没写标题的（第一行有字的不是标题，标题那一栏里是第一行正文）锁着时标题给空的；ck_memo_open 凭密码给正文或某一版；ck_memo_lock 管上锁、改、取消、重设、锁着时改文件夹和置顶（meta）、交接（hand）。连错 5 次等 1 分钟，以后加倍，最多 30 分钟
        if (/^ck_memo_(list|save|trash|versions|open|lock)$/.test(name)) {
          teacherOnly();
          const owner = `teacher-${localStorage.getItem(prefix + 'teacher')}`;
          const now = Date.now();
          const rows = read('memos');
          const mine = (r) => r.owner === owner;
          const titled = (b) => { const x = (b && Array.isArray(b.blocks) ? b.blocks : []).find((k) => String(k.h || '').replace(/<[^>]*>/g, '').trim()); return Boolean(x && /^h[123]$/.test(x.t)); };
          const json = (r, body) => ({ id: r.id, folder: r.folder, title: r.lock && !titled(r.body) ? '' : r.title, pinned: r.pinned, version: r.version, device: r.device,
            created_at: r.created_at, edited_at: r.edited_at, updated_at: r.updated_at, trashed_at: r.trashed_at == null ? null : r.trashed_at,
            ...(r.lock ? { locked: true, lock: { len: r.lock.len, at: r.lock.at, ver: r.version } } : {}), ...(body ? { body: r.body } : {}) });
          const shutRow = (r) => ({ ...json(r, false), version: 0 });
          const bytes = (value) => new TextEncoder().encode(JSON.stringify(value)).length;
          const codeOk = (code) => /^([0-9]{4}|[0-9]{6})$/.test(String(code == null ? '' : code));
          // 核对密码（同后台 ck_memo_check）：对了返回 null，顺便把连错次数清零
          const checkLock = (r, code) => {
            const k = r.lock;
            if (k.until && k.until > now) return { status: 'wait', wait: Math.ceil((k.until - now) / 1000) };
            if (typeof code !== 'string' || !code) return { status: 'locked' };
            if (code === k.code) { if (k.fails) { k.fails = 0; k.until = null; write('memos', rows); } return null; }
            k.fails = (k.fails || 0) + 1;
            const wait = k.fails % 5 === 0 ? Math.min(1800, 60 * 2 ** Math.min(k.fails / 5 - 1, 10)) : 0;
            k.until = wait ? now + wait * 1000 : null;
            write('memos', rows);
            return wait ? { status: 'wait', wait } : { status: 'wrong', left: 5 - (k.fails % 5) };
          };
          const verJson = (v) => ({ version: v.version, kind: v.kind || '', title: v.title, folder: v.folder, pinned: v.pinned, body: v.body, device: v.device, edited_at: v.edited_at, saved_at: v.saved_at });
          if (name === 'ck_memo_list') {
            let touched = false;
            rows.forEach((r) => { if (mine(r) && r.purged_at == null && r.trashed_at != null && r.trashed_at < now - 30 * 86400000) { r.purged_at = now; r.updated_at = now; touched = true; } });
            if (touched) write('memos', rows);
            const since = params.p_since == null ? null : Number(params.p_since);
            return { status: 'ok', now,
              memos: rows.filter((r) => mine(r) && r.purged_at == null && (since == null || r.updated_at > since)).sort((a, b) => b.edited_at - a.edited_at).map((r) => (r.lock ? shutRow(r) : json(r, true))),
              gone: since == null ? [] : rows.filter((r) => mine(r) && r.purged_at != null && r.updated_at > since).map((r) => r.id).sort(),
              locks: rows.filter((r) => mine(r) && r.purged_at == null && r.lock).map((r) => ({ id: r.id, len: r.lock.len, at: r.lock.at, ver: r.version })).sort((a, b) => (a.id < b.id ? -1 : 1)) };
          }
          if (name === 'ck_memo_versions') {
            const vers = read('memoversions').filter((v) => v.owner === owner && v.id === params.p_id);
            const held = rows.some((r) => mine(r) && r.id === params.p_id && r.lock);
            if (params.p_version == null) {
              return { status: 'ok', versions: vers.sort((a, b) => b.saved_at - a.saved_at || Math.abs(b.version) - Math.abs(a.version)).map((v) => ({ version: v.version, kind: v.kind || '', title: held ? '' : v.title, folder: v.folder, device: v.device, size: bytes(v.body), edited_at: v.edited_at, saved_at: v.saved_at })), ...(held ? { locked: true } : {}) };
            }
            if (held) return { status: 'locked' };
            const v = vers.find((x) => x.version === Number(params.p_version));
            return v ? { status: 'ok', version: verJson(v) } : { status: 'missing' };
          }
          const id = String(params.p_id || '');
          let row = rows.find((r) => mine(r) && r.id === id);
          if (name === 'ck_memo_open') {
            if (!row || row.purged_at != null) return { status: 'gone', memo: { id } };
            const bad = row.lock ? checkLock(row, params.p_code) : null;
            if (bad) return { ...bad, lock: json(row, false).lock };
            if (params.p_version == null) return { status: 'ok', memo: json(row, true) };
            const v = read('memoversions').find((x) => x.owner === owner && x.id === id && x.version === Number(params.p_version));
            return v ? { status: 'ok', version: verJson(v) } : { status: 'missing' };
          }
          if (name === 'ck_memo_lock') {
            const act = String(params.p_action || '');
            if (!['lock', 'change', 'unlock', 'reset', 'meta', 'hand'].includes(act) || id === '_folders') throw new Error('操作不对');
            if (['lock', 'change', 'reset'].includes(act) && !codeOk(params.p_new)) return { status: 'bad_new' };
            if (!row || row.purged_at != null) return { status: 'gone', memo: { id } };
            if (act === 'lock' && row.lock) return { status: 'locked', memo: shutRow(row) };
            if (act !== 'lock' && !row.lock) return { status: 'open', memo: json(row, false) };
            if (act === 'change' || act === 'unlock') { const bad = checkLock(row, params.p_code); if (bad) return bad; }
            if (act === 'lock' || act === 'change' || act === 'reset') row.lock = { code: String(params.p_new), len: String(params.p_new).length, at: Math.max(now, ((row.lock && row.lock.at) || 0) + 1), fails: 0, until: null };
            else if (act === 'unlock') delete row.lock;
            else {
              const more = JSON.parse(params.p_new);
              if (!more || typeof more !== 'object' || Array.isArray(more)) throw new Error('内容不对');
              if (String(more.folder || '').length > 60 || String(more.title || '').length > 200 || String(more.device || '').length > 40) throw new Error('文件夹名或标题太长');
              if (act === 'meta') {
                if (more.folder != null) row.folder = String(more.folder);
                if (more.pinned != null) row.pinned = Boolean(more.pinned);
                row.version += 1;
              } else {
                const given = more.body && typeof more.body === 'object' && !Array.isArray(more.body) ? { ...more.body } : null;
                if (given) delete given.lock;
                if (!given || !Array.isArray(given.blocks) || given.blocks.length > 5000) throw new Error('笔记内容不对');
                if (bytes(given) > 524288) throw Object.assign(new Error('笔记太长：一篇最多512KB（约17万个汉字），请分成两篇'), { code: '22001' });
                const base = Number(more.base) || 0;
                const when = Math.min(more.edited == null ? now : Number(more.edited), now + 60000);
                const kept = base >= 1 && (base === row.version || when > row.edited_at) ? 'current' : 'version';
                if (JSON.stringify(given) !== JSON.stringify(row.body)) {
                  const vers = read('memoversions');
                  const mineV = (v) => v.owner === owner && v.id === id;
                  if (kept === 'current') {
                    if (!vers.some((v) => mineV(v) && v.version === row.version)) vers.push({ owner, id, version: row.version, folder: row.folder, title: row.title, pinned: row.pinned, body: row.body, device: row.device, edited_at: row.edited_at, saved_at: now, kind: 'replaced' });
                    Object.assign(row, { folder: more.folder == null ? row.folder : String(more.folder), title: String(more.title || ''), pinned: more.pinned == null ? row.pinned : Boolean(more.pinned), body: given, version: row.version + 1, device: String(more.device || ''), edited_at: when, updated_at: now });
                  } else {
                    const n = Math.max(0, ...vers.filter((v) => mineV(v) && v.version < 0).map((v) => -v.version)) + 1;
                    vers.push({ owner, id, version: -n, folder: String(more.folder || ''), title: String(more.title || ''), pinned: Boolean(more.pinned), body: given, device: String(more.device || ''), edited_at: when, saved_at: now, kind: 'lost' });
                  }
                  const keep = new Set(vers.filter(mineV).sort((a, b) => b.saved_at - a.saved_at || Math.abs(b.version) - Math.abs(a.version)).slice(0, 20).map((v) => v.version));
                  write('memoversions', vers.filter((v) => !mineV(v) || keep.has(v.version)));
                  write('memos', rows);
                }
                return { status: 'ok', kept, memo: shutRow(row) };
              }
            }
            row.updated_at = now;
            write('memos', rows);
            return { status: 'ok', memo: json(row, false) };
          }
          if (name === 'ck_memo_trash') {
            if (!['trash', 'restore', 'purge'].includes(params.p_action)) throw new Error('操作不对');
            if (!row || row.purged_at != null) return { status: 'gone', memo: { id } };
            if (params.p_action === 'purge' && row.trashed_at == null) throw new Error('先移到“最近删除”，才能彻底删除');
            if (params.p_action === 'trash' && row.trashed_at == null) row.trashed_at = now;
            if (params.p_action === 'restore') row.trashed_at = null;
            row.purged_at = params.p_action === 'purge' ? now : null;
            row.updated_at = now;
            write('memos', rows);
            return { status: 'ok', memo: { ...json(row, false), gone: row.purged_at != null } };
          }
          if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) throw new Error('笔记编号不对');
          let body = params.p_body;
          if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('笔记内容不对');
          const code = typeof body.lock === 'string' ? body.lock : null;
          if ('lock' in body) { body = { ...body }; delete body.lock; }
          if (bytes(body) > 524288) throw Object.assign(new Error('笔记太长：一篇最多512KB（约17万个汉字），请分成两篇'), { code: '22001' });
          if ('blocks' in body && (!Array.isArray(body.blocks) || body.blocks.length > 5000)) throw new Error('笔记内容不对：最多5000段');
          if (String(params.p_folder || '').length > 60 || String(params.p_title || '').length > 200 || String(params.p_device || '').length > 40) throw new Error('文件夹名或标题太长');
          const at = Math.min(params.p_edited == null ? now : Number(params.p_edited), now + 60000);
          const fields = { folder: String(params.p_folder || ''), title: String(params.p_title || ''), pinned: Boolean(params.p_pinned), body, device: String(params.p_device || '') };
          if (!row) {
            if (rows.filter((r) => mine(r) && r.purged_at == null).length >= 3000) throw new Error('云间笔记最多3000篇，请先清理“最近删除”');
            row = { owner, id, ...fields, version: 1, created_at: at, edited_at: at, updated_at: now, trashed_at: null, purged_at: null };
            rows.push(row);
            write('memos', rows);
            return { status: 'ok', memo: json(row, false) };
          }
          if (row.purged_at != null) return { status: 'gone', memo: { id } };
          if (row.lock) { const bad = checkLock(row, code); if (bad) { const { status: why, ...more } = bad; return { ...more, status: 'locked', why, memo: shutRow(row) }; } }
          const vers = read('memoversions');
          const mineV = (v) => v.owner === owner && v.id === id;
          let snap = Boolean(params.p_snap);
          let kind = '';
          let replaced = null;
          if (Number(params.p_base || 0) !== row.version) {
            if (id === '_folders') return { status: 'conflict', memo: json(row, true) };
            if (at <= row.edited_at) {
              if (JSON.stringify(body) !== JSON.stringify(row.body)) {
                const n = Math.max(0, ...vers.filter((v) => mineV(v) && v.version < 0).map((v) => -v.version)) + 1;
                vers.push({ owner, id, version: -n, folder: fields.folder, title: fields.title, pinned: fields.pinned, body, device: fields.device, edited_at: at, saved_at: now, kind: 'lost' });
              }
              kind = 'lost';
            } else {
              snap = true;
              kind = 'replaced';
              replaced = json(row, true);
            }
          }
          if (kind !== 'lost') {
            const last = Math.max(0, ...vers.filter((v) => mineV(v) && v.kind !== 'lost').map((v) => v.saved_at));
            if ((snap || !last || last < now - 600000) && !vers.some((v) => mineV(v) && v.version === row.version)) {
              vers.push({ owner, id, version: row.version, folder: row.folder, title: row.title, pinned: row.pinned, body: row.body, device: row.device, edited_at: row.edited_at, saved_at: now, kind });
            }
          }
          const keep = new Set(vers.filter(mineV).sort((a, b) => b.saved_at - a.saved_at || Math.abs(b.version) - Math.abs(a.version)).slice(0, 20).map((v) => v.version));
          write('memoversions', vers.filter((v) => !mineV(v) || keep.has(v.version)));
          if (kind === 'lost') return { status: 'superseded', memo: json(row, true) };
          Object.assign(row, fields, { version: row.version + 1, edited_at: at, updated_at: now });
          write('memos', rows);
          return { status: 'ok', memo: json(row, false), ...(replaced ? { replaced } : {}) };
        }
        // 经营游戏 · 向新之城（2026-12-10 阶段 386，规则同 tools/cloudbase-pg-20261210-向新之城.sql 的 ck_city_open／ck_city_submit／ck_city_stats）：
        //   本机表 cityresults（每完成一局一行）；scope 用本机随机数 citysecret 算（形如 r课堂编号-24位摘要）；核对同后台 ck_city_check；教师账号＝学生测试版（只核对不入库）
        if (name === 'ck_city_open' || name === 'ck_city_submit' || name === 'ck_city_stats') {
          const teacher = Boolean(localStorage.getItem(prefix + 'teacher'));
          const uid = teacher ? 'teacher' : localStorage.getItem(prefix + 'uid');
          const room = read('classrooms').find((r) => String(r.id) === String(params.p_classroom));
          const roomOk = (r) => r.course === 'xjp-economy' && r.chapter === 'ch08' && (!r.case_no || Number(r.case_no) === 20);
          const roomOpen = (r) => Boolean(r && r.is_current && r.submissions_open);
          let secret = localStorage.getItem(prefix + 'citysecret');
          if (!secret) { secret = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem(prefix + 'citysecret', secret); }
          const scopeOf = async (sid) => `r${room.id}-${(await sha256(`${secret}|${room.course}|${room.id}|${sidKey(sid)}`)).slice(0, 24)}`;
          const rows = read('cityresults');
          const mineRows = (sid) => rows.filter((r) => String(r.classroom) === String(room.id) && r.sid === sidKey(sid));
          const best = (sid, city) => {
            const list = mineRows(sid).filter((r) => r.city === city && r.graded);
            const top = list.slice().sort((a, b) => b.total - a.total || a.created_at.localeCompare(b.created_at) || a.id - b.id)[0];
            const last = list.slice().sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)[0];
            return { count: list.length, best: top ? top.total : null, best_ops: top ? top.operations : null, best_know: top ? top.knowledge : null, best_at: top ? top.created_at : null,
              best_record: top ? top.record_id : null, best_parts: top ? top.parts : null, last: last ? last.total : null, last_at: last ? last.created_at : null };
          };
          const mine = (sid) => ({ tutorial: mineRows(sid).some((r) => r.mode === 'tutorial'), demand: best(sid, 'demand'), service: best(sid, 'service') });
          const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
          const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
          const cityCheck = (r, scope) => {
            if (!isObj(r)) return 'shape';
            if (r.schema_version !== 1 || r.game_id !== 'xiangxin-city-ch08-six') return 'game';
            if (!['industrial', 'demand', 'service'].includes(r.city_id)) return 'city';
            if (!((r.mode === 'challenge' && ['demand', 'service'].includes(r.city_id) && r.graded === true) || (r.mode === 'tutorial' && r.city_id === 'industrial' && r.graded === false))) return 'mode';
            if (r.status !== 'completed' || r.quarters_completed !== 6 || r.questions_answered !== 4) return 'incomplete';
            if (typeof r.attempt_id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(r.attempt_id)) return 'attempt';
            if (r.record_id !== `xiangxin-city-ch08-six:${r.mode}:${r.city_id}:${r.attempt_id}`) return 'record_id';
            if (!scope || r.scope !== scope) return 'scope';
            const ev = r.evidence;
            if (!isObj(ev) || ev.seed !== 8 || !Array.isArray(ev.plans) || !Array.isArray(ev.answers) || ev.plans.length !== 6 || ev.answers.length !== 4) return 'evidence';
            if (ev.plans.some((p) => !isObj(p) || typeof p.policy !== 'string' || !Array.isArray(p.actions) || p.actions.length > 2)) return 'plans';
            const qs = new Set();
            for (const a of ev.answers) {
              if (!isObj(a) || typeof a.question_id !== 'string' || typeof a.option_id !== 'string' || !isNum(a.answered_at_quarter) || ![1, 2, 3, 4, 5, 6].includes(a.answered_at_quarter) || qs.has(a.question_id)) return 'answers';
              qs.add(a.question_id);
            }
            const s = r.score;
            if (r.mode === 'tutorial') return s === null && isObj(r.practice) && [0, 1, 2, 3, 4].includes(r.practice.correct_count) ? '' : 'score';
            if (!isObj(s) || !isNum(s.total) || !isNum(s.operations) || !isNum(s.knowledge) || !isNum(s.correct_count) || !Array.isArray(s.components)) return 'score';
            if (s.total < 0 || s.total > 100 || s.operations < 0 || s.operations > 60 || ![0, 10, 20, 30, 40].includes(s.knowledge)
              || Math.abs(s.total - s.operations - s.knowledge) > 0.011 || s.correct_count !== s.knowledge / 10) return 'score';
            if (s.components.length !== 5) return 'components';
            const ids = new Set();
            let sum = 0;
            let max = 0;
            for (const c of s.components) {
              if (!isObj(c) || typeof c.id !== 'string' || !isNum(c.points) || !isNum(c.max) || c.points < 0 || c.points > c.max || ids.has(c.id)) return 'components';
              ids.add(c.id); sum += c.points; max += c.max;
            }
            if (!['needs', 'service', 'jobs', 'fiscal', 'environment'].every((k) => ids.has(k)) || max !== 60 || Math.abs(sum - s.operations) > 0.011) return 'components';
            return '';
          };
          const canon = (x) => JSON.stringify(x, (k, v) => (isObj(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
          if (name === 'ck_city_stats') {
            teacherOnly();
            if (!room) return { status: 'none' };
            const klass = read('classes').find((c) => String(c.id) === String(room.class_id));
            const seen = new Set();
            const ros = (klass && Array.isArray(klass.roster) ? klass.roster : []).map((p, i) => ({ sid: sidKey(p && p.sid), name: (p && p.name) || '', klass: (p && p.class) || '', no: i + 1 }))
              .filter((p) => p.sid && !seen.has(p.sid) && seen.add(p.sid));
            const res = rows.filter((r) => String(r.classroom) === String(room.id));
            const extra = Array.from(new Set(res.map((r) => r.sid).filter((sid) => !seen.has(sid)))).sort().map((sid) => ({ sid, name: res.find((r) => r.sid === sid).name, klass: '', no: null, listed: false }));
            const people = ros.map((p) => ({ ...p, listed: true })).concat(extra).map((p) => ({ sid: p.sid, name: p.name, class: p.klass, no: p.no, listed: p.listed,
              tutorial: res.some((r) => r.sid === p.sid && r.mode === 'tutorial'), demand: best(p.sid, 'demand'), service: best(p.sid, 'service') }));
            const median = (xs) => { const v = xs.slice().sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return Math.round((v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) * 100) / 100; };
            const cityOf = (city) => { const xs = people.filter((p) => p.listed && p[city].best != null).map((p) => p[city].best);
              return { done: xs.length, avg: xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 100) / 100 : null, median: median(xs), max: xs.length ? Math.max(...xs) : null }; };
            return { status: 'ok', classroom: Number(room.id), unit: room.chapter, case_no: room.case_no || null, open: roomOpen(room), students: people,
              records: res.slice().sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id).map((r) => ({ id: r.id, sid: r.sid, name: r.name, record_id: r.record_id, city: r.city, mode: r.mode,
                graded: r.graded, total: r.total, operations: r.operations, knowledge: r.knowledge, correct: r.correct, parts: r.parts, at: r.created_at, record: r.record })),
              summary: { roster: ros.length, tutorial_done: people.filter((p) => p.listed && p.tutorial).length,
                both_done: people.filter((p) => p.listed && p.demand.best != null && p.service.best != null).length, demand: cityOf('demand'), service: cityOf('service') } };
          }
          const no = (reason, more) => (name === 'ck_city_open' ? { status: reason } : { accepted: false, reason, ...(more || {}) });
          if (!uid) return no('login');
          if (!room) return no('none');
          if (!roomOk(room)) return no('unit');
          if (classStudentsClosed(room.class_id, room.course)) return no('closed');
          const record = params.p_record;
          if (name === 'ck_city_submit' && (record == null || new TextEncoder().encode(JSON.stringify(record)).length > 65536)) return no('too_large');
          const rid = name === 'ck_city_submit' ? String((record && record.record_id) || '').slice(0, 160) : '';
          if (teacher) {
            const scope = await scopeOf('WBF0001');
            if (name === 'ck_city_open') return { status: 'ok', preview: true, scope, open: roomOpen(room), mine: mine('WBF0001') };
            const why = cityCheck(record, scope);
            return why ? { accepted: false, reason: 'invalid', detail: why, record_id: rid, preview: true } : { accepted: true, record_id: rid, duplicate: false, preview: true };
          }
          const me = myCheckin(uid, room.id);
          if (!me) return no(myCheckin(uid, room.id, true) ? 'audit' : 'login');
          const sid = sidKey(me.sid);
          const scope = await scopeOf(sid);
          if (name === 'ck_city_open') return { status: 'ok', preview: false, scope, open: roomOpen(room), mine: mine(sid) };
          if (!roomOpen(room)) return no('room_closed', { record_id: rid });
          const why = cityCheck(record, scope);
          if (why) return no(why === 'scope' ? 'scope' : 'invalid', { detail: why, record_id: rid });
          const old = mineRows(sid).find((r) => r.record_id === rid);
          if (old) return canon(old.record) === canon(record) ? { accepted: true, record_id: rid, duplicate: true, mine: mine(sid) } : no('conflict', { record_id: rid });
          if (mineRows(sid).length >= 300) return no('full', { record_id: rid });
          const s = record.score;
          const parts = s ? Object.fromEntries(s.components.map((c) => [c.id, c.points])) : { needs: null, service: null, jobs: null, fiscal: null, environment: null };
          rows.push({ id: Math.max(0, ...rows.map((r) => Number(r.id) || 0)) + 1, course: room.course, class_id: room.class_id, classroom: room.id, sid, name: String(me.name || '').slice(0, 20), owner: uid,
            record_id: rid, attempt_id: record.attempt_id, city: record.city_id, mode: record.mode, graded: record.mode === 'challenge',
            total: s ? s.total : null, operations: s ? s.operations : null, knowledge: s ? s.knowledge : null, parts, correct: s ? s.correct_count : record.practice.correct_count,
            record, created_at: new Date().toISOString() });
          write('cityresults', rows);
          return { accepted: true, record_id: rid, duplicate: false, mine: mine(sid) };
        }
        // 老师在投屏页每道题下面记的备注（2026-12-04 阶段 371，规则同阶段 371 增量 SQL 的 ck_tnote_save／ck_tnote_list）：
        //   本机表 tnotes；改动时刻比已有的早时不覆盖（stale）；只有老师能读写
        if (name === 'ck_tnote_save' || name === 'ck_tnote_list') {
          teacherOnly();
          const rows = read('tnotes');
          const json = (r) => ({ unit: r.unit, item: r.item, title: r.title, seq: r.seq, body: r.body, at: r.at, updated_at: r.updated_at });
          if (name === 'ck_tnote_list') {
            return { status: 'ok', notes: rows.filter((r) => r.course === params.p_course && (params.p_unit == null || r.unit === params.p_unit))
              .sort((a, b) => (a.unit < b.unit ? -1 : a.unit > b.unit ? 1 : a.seq - b.seq || (a.item < b.item ? -1 : 1))).map(json) };
          }
          if (!/^[a-z0-9-]{2,40}$/.test(params.p_course || '') || !/^[a-z]{2,8}\d{2}$/.test(params.p_unit || '') || !/^[A-Za-z0-9][A-Za-z0-9:._-]{0,47}$/.test(params.p_item || '')) throw new Error('备注的位置不对');
          if (String(params.p_body || '').length > 4000) throw new Error('备注最多 4000 字');
          const at = Math.min(params.p_at == null ? Date.now() : Number(params.p_at), Date.now() + 60000);
          let row = rows.find((r) => r.course === params.p_course && r.unit === params.p_unit && r.item === params.p_item);
          if (row && row.at > at) return { status: 'stale', note: json(row) };
          if (!row) { row = { course: params.p_course, unit: params.p_unit, item: params.p_item }; rows.push(row); }
          Object.assign(row, { title: String(params.p_title || '').slice(0, 160), seq: Math.max(0, Math.min(Number(params.p_seq) || 0, 9999)), body: String(params.p_body || ''), at, updated_at: new Date().toISOString() });
          write('tnotes', rows);
          return { status: 'ok', note: json(row) };
        }
        // 解答等老师核对后显示（2026-11-26，规则同 cloudbase-pg-20261126-解答等老师核对.sql 的 ck_revealed_items / ck_reveal_items）：
        // 本机表 reveals（每课堂每题一行，item '*' ＝已发布全部答案）；revealedIn 也给下面的 ck_my_explain 用
        // 2026-11-27 收回答案：ck_reveal_clear（工作台“收回答案”hold 真、投屏页“复原”hold 假）；ck_reveal_items 收回 "*" 等于 ck_reveal_clear(…, true)，发布 "*" 删 held
        if (name === 'ck_reveal_clear') {
          teacherOnly();
          if (!read('classrooms').some((r) => String(r.id) === String(params.p_classroom))) throw new Error('课堂不存在');
          return revealClear(params.p_classroom, Boolean(params.p_hold));
        }
        if (name === 'ck_revealed_items' || name === 'ck_reveal_items') {
          let rows = read('reveals');
          if (name === 'ck_reveal_items') {
            teacherOnly();
            if (!read('classrooms').some((r) => String(r.id) === String(params.p_classroom))) throw new Error('课堂不存在');
            const items = params.p_items;
            if (!Array.isArray(items) || !items.length || items.length > 200
              || items.some((item) => typeof item !== 'string' || (item !== '*' && !/^[A-Za-z0-9][A-Za-z0-9:._-]{0,46}[*]?$/.test(item)))) throw new Error('题目编号不正确');
            const mine = (r) => String(r.classroom) === String(params.p_classroom);
            if (params.p_on === false && items.includes('*')) return revealClear(params.p_classroom, true);
            if (params.p_on !== false) {
              items.forEach((item) => { if (!rows.some((r) => mine(r) && r.item === item)) rows.push({ classroom: params.p_classroom, item, created_at: new Date().toISOString() }); });
              if (items.includes('*')) write('revealholds', read('revealholds').filter((r) => !mine(r)));
            } else rows = rows.filter((r) => !(mine(r) && items.includes(r.item)));
            write('reveals', rows);
          }
          return revealStateOf(params.p_classroom);
        }
        // 机制图闯关看板（2026-11-20，规则同 cloudbase-pg-20261120-抢答与闯关.sql 的 ck_mech_report / ck_mech_board）：本机表 mechruns（每课堂每案例每人一行）
        if (name === 'ck_mech_report' || name === 'ck_mech_board') {
          const runs = read('mechruns');
          const mine = (r) => String(r.classroom) === String(params.p_classroom) && r.case_no === params.p_case;
          if (name === 'ck_mech_board') {
            teacherOnly();
            const rows = runs.filter(mine);
            const miss = {};
            rows.forEach((r) => Object.keys(r.miss || {}).forEach((k) => { if (Number(r.miss[k]) > 0) miss[k] = (miss[k] || 0) + 1; }));
            // 2026-11-26 按各自用时排（原来按通关先后）
            const cleared = rows.filter((r) => r.cleared_at).sort((x, y) => (x.used_ms - y.used_ms) || (x.cleared_at - y.cleared_at));
            return { status: 'ok', players: rows.length, chain: rows.filter((r) => r.chain).length, cleared: cleared.length, miss,
              list: cleared.slice(0, 12).map((r) => ({ name: r.name, ms: r.used_ms, tries: r.tries, miss: Object.values(r.miss || {}).reduce((sum, v) => sum + (Number(v) || 0), 0) })) };
          }
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          if (!me) return { status: localStorage.getItem(prefix + 'teacher') ? 'preview' : 'login' };
          if (!/^\d{2}$/.test(params.p_case || '') || !params.p_state || typeof params.p_state !== 'object' || Array.isArray(params.p_state)) throw new Error('参数不对');
          const st = params.p_state;
          // 只收进行中的这一局（2026-11-27，同 cloudbase-pg-20261127-闯关重开.sql）：老师没开始或已收起不收；报的局和现在的不一样不收；旧页面不带 round 的照收
          const begun = read('gamestarts').find((r) => String(r.classroom) === String(params.p_classroom) && r.game === `mech:${params.p_case}`);
          if (!begun) return { status: 'closed' };
          if (/^\d{1,15}$/.test(String(st.round == null ? '' : st.round)) && Math.abs(Number(st.round) - Date.parse(begun.started_at)) > 1) return { status: 'stale' };
          const int = (v, d) => (/^\d{1,9}$/.test(String(v)) ? Number(v) : d);
          const total = Math.min(20, int(st.total, 0));
          const step = Math.min(total, int(st.step, 0));
          const clear = st.clear === true && total > 0 && step >= total;
          const missIn = {};
          Object.keys(st.miss && typeof st.miss === 'object' ? st.miss : {}).forEach((k) => {
            if (/^(next|[①②③④⑤⑥]→[①②③④⑤⑥])$/.test(k) && /^\d{1,4}$/.test(String(st.miss[k]))) missIn[k] = Math.min(99, Number(st.miss[k]));
          });
          const sid = sidKey(me.sid);
          let row = runs.find((r) => mine(r) && r.sid === sid);
          if (!row) {
            row = { id: nextId(runs), classroom: params.p_classroom, case_no: params.p_case, sid, name: me.name, step: 0, total: 0, chain: false, miss: {}, tries: 1, used_ms: null, cleared_at: null, created: Date.now() };
            runs.push(row);
          }
          if (!row.cleared_at) { row.step = Math.max(row.step, step); row.total = total; row.miss = missIn; }   // 通关以后再闯，不改第一次的成绩
          row.chain = row.chain || st.chain === true || clear;
          row.tries = Math.max(row.tries, Math.min(99, Math.max(1, int(st.tries, 1))));
          // 各自计时（2026-11-26）：刷新页面重置计时的，用第一次收到进度的时刻兜底（宽限 15 秒）
          if (clear && !row.cleared_at) { row.cleared_at = Date.now(); row.used_ms = Math.max(Math.min(3600000, int(st.ms, 0)), row.created ? Date.now() - row.created - 15000 : 0); }
          row.name = me.name;
          write('mechruns', runs);
          return { status: 'ok' };
        }
        // 限时抢答与闯关（2026-11-20，规则同 cloudbase-pg-20261120-抢答与闯关.sql 的 ck_act_control / live / answer / board）：
        // 本机表 actgames（每课堂每案例每种玩法一行，含参考答案）、actanswers（每人每局一次）；后台时钟用 performance 的时刻
        if (/^ck_act_(control|live|answer|board|enter|step)$/.test(name)) {
          const clock = () => Math.round(performance.timeOrigin + performance.now());
          const norm = (text) => Array.from(new Set(String(text == null ? '' : text).split(',').map((v) => v.trim()).filter(Boolean))).sort().join(',');
          const games = read('actgames');
          const sameRoom = (g) => String(g.classroom) === String(params.p_classroom);
          const stateOf = (g) => ({ id: g.id, case: g.case_no, kind: g.kind, mode: g.mode, go_at: g.go_at, secs: g.secs, closed: Boolean(g.closed_at), top: g.top, points: g.points, now: clock() });
          const room = read('classrooms').find((r) => String(r.id) === String(params.p_classroom));
          const explainOf = (g) => {
            const out = {};
            const bankRows = read('explainbank');
            const kl = room ? read('classes').find((c) => String(c.id) === String(room.class_id)) : null;
            const targetUnit = (room && kl && isRealm2027(kl.created_at) && bankRows.some((e) => e.course === g.course && e.unit === `${room.chapter}-2027`)) ? `${room.chapter}-2027` : (room && room.chapter);
            bankRows.filter((e) => room && e.course === g.course && e.unit === targetUnit && Object.keys(g.answer).some((k) => `${g.case_no}:${k}` === e.key))
              .forEach((e) => { const { need, ...body } = e.body || {}; out[e.key] = body; });
            return out;
          };
          if (name === 'ck_act_control') {
            teacherOnly();
            if (!room) throw new Error('课堂不存在');
            let g = games.find((x) => sameRoom(x) && x.case_no === params.p_case && x.kind === params.p_kind);
            const now = clock();
            // 全班重新开一局（2026-11-27，规则同 cloudbase-pg-20261127-闯关重开.sql）：上一局作废——撤回加的修为、删掉交卷时补记的作答、删掉上一局，换新的局号
            if (params.p_action === 'restart') {
              if ((params.p_mode || 'game') === 'game' && !(params.p_answer && Object.keys(params.p_answer).length)) throw new Error('开局要带参考答案');
              const newId = Math.max(0, ...games.map((x) => Number(x.id) || 0), ...read('actanswers').map((a) => Number(a.game_id) || 0)) + 1;   // 同后台的自增编号：不重复用旧局号
              if (g) {
                const old = read('actanswers').filter((a) => a.game_id === g.id);
                const bonusRows = read('bonus');
                old.filter((a) => a.bonus > 0).forEach((a) => {
                  const hit = bonusRows.find((b) => String(b.classroom) === String(g.classroom) && b.kind === g.kind && b.sid === a.sid && b.day === today());
                  if (hit) hit.points = (Number(hit.points) || 0) - a.bonus;
                });
                write('bonus', bonusRows.filter((b) => !(b.kind === g.kind && Number(b.points) <= 0)));
                write('choices', read('choices').filter((c) => !(String(c.classroom) === String(g.classroom) && c.case === g.case_no && !c.path
                  && Object.prototype.hasOwnProperty.call(g.answer, c.item) && old.some((a) => a.sid === sidKey(c.sid) && Math.abs((Number(c.ts) || 0) - a.at) < 10000))));
                write('actanswers', read('actanswers').filter((a) => a.game_id !== g.id));
                write('actentries', read('actentries').filter((e) => e.game_id !== g.id));
                games.splice(games.indexOf(g), 1);
              }
              const mode = params.p_mode || 'game';
              g = { id: newId, course: room.course, classroom: room.id,
                case_no: params.p_case, kind: params.p_kind, top: 10, points: 5, mode, answer: params.p_answer || {},
                go_at: now + Math.min(30, Math.max(0, params.p_delay == null ? 5 : Number(params.p_delay))) * 1000,
                secs: Math.min(1800, Math.max(0, params.p_secs == null ? 60 : Number(params.p_secs))), closed_at: null };
              games.push(g);
              write('actgames', games);
              return { status: 'ok', game: stateOf(g) };
            }
            if (params.p_action === 'start') {
              const mode = params.p_mode || 'game';
              if (mode === 'game' && !(params.p_answer && Object.keys(params.p_answer).length)) throw new Error('开局要带参考答案');
              const next = { mode, answer: params.p_answer || {}, go_at: now + Math.min(30, Math.max(0, params.p_delay == null ? 5 : Number(params.p_delay))) * 1000,
                secs: Math.min(1800, Math.max(0, params.p_secs == null ? 60 : Number(params.p_secs))), closed_at: null };
              if (g) Object.assign(g, next);
              else { g = { id: Math.max(0, ...games.map((x) => Number(x.id) || 0)) + 1, course: room.course, classroom: room.id, case_no: params.p_case, kind: params.p_kind, top: 10, points: 5, ...next }; games.push(g); }
              // 闯关重新开放：进了场却没交卷的同学可以重新参与
              const done = read('actanswers').filter((a) => a.game_id === g.id).map((a) => a.sid);
              write('actentries', read('actentries').filter((e) => e.game_id !== g.id || done.includes(e.sid)));
            } else if (params.p_action === 'reset') {
              write('actgames', games.filter((x) => x !== g));
              if (g) write('actanswers', read('actanswers').filter((a) => a.game_id !== g.id));
              if (g) write('actentries', read('actentries').filter((e) => e.game_id !== g.id));
              return { status: 'none' };
            } else {
              if (!g) return { status: 'none' };
              if (params.p_action === 'extend') {
                g.secs = Math.min(1800, Math.max(g.secs, Math.ceil((now - g.go_at) / 1000)) + Math.min(600, Math.max(5, params.p_secs == null ? 30 : Number(params.p_secs))));
                g.closed_at = null;
              } else if (params.p_action === 'stop') g.closed_at = g.closed_at || now;
              else throw new Error('不认识的操作');
            }
            write('actgames', games);
            return { status: 'ok', game: stateOf(g) };
          }
          if (name === 'ck_act_board') {
            teacherOnly();
            const g = games.find((x) => sameRoom(x) && x.case_no === params.p_case && x.kind === params.p_kind);
            if (!g) return { status: 'none', now: clock() };
            // 闯关按答对题数从多到少、一样多按用时从短到长（又快又准确）；抢答按交卷先后
            const list = read('actanswers').filter((a) => a.game_id === g.id)
              .sort((x, y) => (g.kind === 'quest' ? (y.right_n - x.right_n) || (x.used_ms - y.used_ms) : 0) || (x.at - y.at));
            const entries = read('actentries').filter((e) => e.game_id === g.id);
            const items = {};
            Object.keys(g.answer).forEach((k) => { items[k] = list.filter((a) => norm((a.value || {})[k]) === norm(g.answer[k])).length; });
            return { status: 'ok', game: stateOf(g), total: list.length, right: list.filter((a) => a.ok).length, items,
              entered: entries.length, working: entries.filter((e) => !list.some((a) => a.sid === e.sid)).length,
              list: list.map((a) => ({ sid: a.sid, name: a.name, ok: a.ok, right: a.right_n, total: a.total_n, place: a.place, bonus: a.bonus, ms: a.used_ms })) };
          }
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          // 旁听（2026-11-29）：ck_act_live 也给看各局到了哪一步（没有本人的作答），同后台
          if (!me && !localStorage.getItem(prefix + 'teacher') && !(name === 'ck_act_live' && myCheckin(uid, params.p_classroom, true))) return { status: 'login' };
          const sid = me ? sidKey(me.sid) : null;
          const answers = read('actanswers');
          const entries = read('actentries');
          const enterOf = (g) => { const e = sid && g.kind === 'quest' ? entries.find((x) => x.game_id === g.id && x.sid === sid) : null; return e ? { entered: e.entered_at, deadline: e.entered_at + g.secs * 1000, steps: e.steps || {} } : null; };
          if (name === 'ck_act_enter' || name === 'ck_act_step') {
            const g = games.find((x) => String(x.id) === String(params.p_game) && sameRoom(x));
            if (!g || g.kind !== 'quest') return { status: 'gone' };
            if (g.mode !== 'game') return { status: name === 'ck_act_step' ? 'gone' : 'plain' };
            const now = clock();
            if (name === 'ck_act_enter') {
              if (now < g.go_at) return { status: 'wait' };
              if (!me) return { status: 'ok', preview: true, entered: now, deadline: now + g.secs * 1000, now, secs: g.secs, steps: {} };
              let e = entries.find((x) => x.game_id === g.id && x.sid === sid);
              if (!e) {
                if (g.closed_at) return { status: 'closed' };
                e = { game_id: g.id, classroom: g.classroom, sid, name: me.name, entered_at: now, steps: {} };
                entries.push(e);
                write('actentries', entries);
              }
              return { status: 'ok', entered: e.entered_at, deadline: e.entered_at + g.secs * 1000, now, secs: g.secs, steps: e.steps || {} };
            }
            if (!me) return { status: 'preview' };
            if (!params.p_value || typeof params.p_value !== 'object' || Array.isArray(params.p_value)) throw new Error('参数不对');
            const e = entries.find((x) => x.game_id === g.id && x.sid === sid);
            if (!e) return { status: 'enter' };
            if (answers.some((a) => a.game_id === g.id && a.sid === sid)) return { status: 'done' };
            if (now > e.entered_at + g.secs * 1000 + 8000) return { status: 'late' };
            Object.keys(params.p_value).forEach((k) => {   // 只收参考答案里有的、还没递交过的（递交过的不能改）
              if (k in g.answer && !(k in (e.steps || {})) && norm(params.p_value[k])) e.steps = { ...(e.steps || {}), [k]: norm(params.p_value[k]) };
            });
            write('actentries', entries);
            return { status: 'ok', steps: e.steps };
          }
          if (name === 'ck_act_live') {
            return { status: 'ok', now: clock(), games: games.filter(sameRoom).map((g) => {
              const mine = sid ? answers.find((a) => a.game_id === g.id && a.sid === sid) : null;
              const { now: skip, ...rest } = stateOf(g);
              return { ...rest, enter: enterOf(g), mine: mine ? { value: mine.value, right: mine.right_n, total: mine.total_n, ok: mine.ok, place: mine.place, bonus: mine.bonus, ms: mine.used_ms } : null,
                key: g.kind === 'quest' && mine ? g.answer : null, explain: g.kind === 'quest' && mine ? explainOf(g) : null };
            }) };
          }
          const g = games.find((x) => String(x.id) === String(params.p_game) && sameRoom(x));
          if (!g) return { status: 'gone' };
          if (g.mode !== 'game') return { status: 'plain' };
          let a = (params.p_value && params.p_value.a) || {};
          const keys = Object.keys(g.answer);
          const extra = g.kind === 'quest' ? { key: g.answer, explain: explainOf(g) } : {};
          const judge = () => { const right = keys.filter((k) => norm(a[k]) === norm(g.answer[k])).length; return { right, ok: keys.length > 0 && right === keys.length }; };
          if (!me) { const j = judge(); return { status: 'ok', preview: true, place: null, bonus: 0, ok: j.ok, right: j.right, total: keys.length, value: a, ...extra }; }   // 学生版测试页里的教师账号：只判不记
          const old = answers.find((x) => x.game_id === g.id && x.sid === sid);
          if (old) return { status: 'done', place: old.place, bonus: old.bonus, ms: old.used_ms, ...extra, ok: old.ok, right: old.right_n, total: old.total_n, value: old.value };
          const now = clock();
          const ent = g.kind === 'quest' ? entries.find((x) => x.game_id === g.id && x.sid === sid) : null;
          let late = false;
          if (ent) {
            // 闯关各自计时（2026-11-26）：从本人进场算起；老师结束以后已经在闯的照样在自己的时限内交卷；每关递交过的以记下的为准
            if (now > ent.entered_at + g.secs * 1000 + 8000) { a = { ...(ent.steps || {}) }; late = true; }   // 超时交卷：只算时限内递交过的关，用时记满
            else a = { ...a, ...(ent.steps || {}) };
          } else {
            if (g.closed_at) return { status: 'closed' };
            if (now < g.go_at) return { status: 'wait', go_at: g.go_at, now };
            if (now > g.go_at + g.secs * 1000 + 8000) return { status: 'late' };
          }
          const { right, ok } = judge();
          let place = null;
          let bonus = 0;
          if (ok && g.kind === 'rush') { place = answers.filter((x) => x.game_id === g.id && x.ok).length + 1; bonus = place <= g.top ? g.points : 0; }
          else if (ok) bonus = g.points;
          const usedMs = late ? g.secs * 1000 : Math.max(0, now - (ent ? ent.entered_at : g.go_at));
          answers.push({ id: nextId(answers), game_id: g.id, classroom: g.classroom, sid, name: me.name, value: a, right_n: right, total_n: keys.length, ok, place, bonus, used_ms: usedMs, at: now });
          write('actanswers', answers);
          if (bonus > 0) {
            const bonusRows = read('bonus');
            const hit = bonusRows.find((b) => String(b.classroom) === String(g.classroom) && b.day === today() && b.kind === g.kind && b.sid === sid);
            if (hit) hit.points = Math.min(100, (Number(hit.points) || 0) + bonus);
            else bonusRows.push({ id: `${Date.now()}-${g.kind}`, course: g.course, classroom: g.classroom, day: today(), kind: g.kind, sid, name: me.name, points: bonus, created_at: new Date().toISOString() });
            write('bonus', bonusRows);
          }
          // 普通题号的作答补记进 choices（“理论匹配”一问题号以 k 结尾，不记）；已有记录的不动
          const choices = read('choices');
          const labels = (params.p_value && params.p_value.l) || {};
          keys.filter((k) => !/^tk-\d+k$/.test(k) && a[k]).forEach((k) => {
            if (choices.some((c) => String(c.classroom) === String(g.classroom) && sidKey(c.sid) === sid && c.case === g.case_no && c.item === k)) return;
            choices.push({ id: nextId(choices), owner: uid, course: g.course, classroom: g.classroom, session: today(), name: me.name, sid: me.sid, path: '', case: g.case_no, item: k,
              choice: norm(a[k]), label: String(labels[k] || '').slice(0, 120), ts: Date.now() });
          });
          write('choices', choices);
          return { status: 'ok', place, bonus, ok, right, total: keys.length, ms: usedMs, value: a, ...extra };
        }
        // 情境猜谜抢答（规则同 cloudbase-pg.sql 的 ck_puzzle_open / close / live / guess）
        // 模拟“后台时钟”：用 performance 的时刻，不受页面里改动 Date.now 的影响
        const serverClock = () => Math.round(performance.timeOrigin + performance.now());
        const puzzleNorm = (text) => String(text == null ? '' : text).replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase().slice(0, 40);
        if (name === 'ck_puzzle_open') {
          teacherOnly();
          if (!(Number(params.p_points) >= 1 && Number(params.p_points) <= 10)) throw new Error('每题加分应为 1—10');
          const points = PUZZLE.points;   // 2026-12-17 一律加 1：没刷新的旧投屏页传来 5 也按 1
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room) throw new Error('课堂不存在');
          const answers = Array.from(new Set([params.p_answer, ...(params.p_accept || [])].map(puzzleNorm).filter(Boolean)));
          if (!puzzleNorm(params.p_answer)) throw new Error('谜底不正确');
          const day = today();
          const rows = read('puzzles');
          rows.forEach((row) => { if (String(row.classroom) === String(room.id) && row.is_open && !(row.day === day && row.pkey === params.p_key)) row.is_open = false; });
          let row = rows.find((item) => String(item.classroom) === String(room.id) && item.day === day && item.pkey === params.p_key);
          const fields = { is_open: true, label: String(params.p_label || '').slice(0, 40), surface: String(params.p_surface || '').slice(0, 240), answer: String(params.p_answer).slice(0, 40), answers };
          if (row) Object.assign(row, fields, row.winner_sid ? {} : { points });
          else rows.push(row = { id: Date.now(), course: room.course, classroom: room.id, day, pkey: params.p_key, points, opened_at: new Date().toISOString(), winner_sid: null, winner_name: null, won_at: null, ...fields });
          write('puzzles', rows);
          // 游戏状态：出题＝ask，马上可以抢答（2026-12-17 起不倒计时；delay、go_at 留给没刷新的旧页面，规则同 cloudbase-pg.sql）
          const games = read('puzzlegames').filter((g) => String(g.classroom) !== String(room.id));
          games.push({ classroom: room.id, course: room.course, phase: 'ask', round_id: row.id, label: row.label, surface: row.surface, go_at: null, seen_at: serverClock(), updated_at: serverClock() });
          write('puzzlegames', games);
          return { id: row.id, points: row.points, winner_sid: row.winner_sid, winner_name: row.winner_name, won_at: row.won_at, delay: 0, go_at: null, now: serverClock() };
        }
        // 投屏页大屏的游戏状态（规则同 cloudbase-pg.sql 的 ck_puzzle_game）：rules / reveal / end / beat / show:题面（2026-12-17：题面一句一句出现，出到哪里）
        if (name === 'ck_puzzle_game') {
          teacherOnly();
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room) throw new Error('课堂不存在');
          const action = params.p_action;
          const games = read('puzzlegames');
          let game = games.find((g) => String(g.classroom) === String(room.id));
          if (['rules', 'reveal', 'end'].includes(action)) {
            const rows = read('puzzles');
            rows.forEach((row) => { if (String(row.classroom) === String(room.id)) row.is_open = false; });
            write('puzzles', rows);
          }
          if (action === 'beat') { if (game) game.seen_at = serverClock(); }
          else if (String(action).startsWith('show:')) {
            const rows = read('puzzles');
            const row = game && game.phase === 'ask' ? rows.find((r) => String(r.id) === String(game.round_id) && r.is_open) : null;
            if (row) {
              row.surface = game.surface = String(action).slice(5, 245);
              game.seen_at = serverClock();
              write('puzzles', rows);
            }
          } else if (action === 'rules') {
            if (!game) games.push(game = { classroom: room.id, course: room.course });
            Object.assign(game, { phase: 'rules', round_id: null, label: '', surface: '', go_at: null, seen_at: serverClock(), updated_at: serverClock() });
          } else if (action === 'reveal') {
            if (!game) games.push(game = { classroom: room.id, course: room.course, round_id: null, label: '', surface: '' });
            Object.assign(game, { phase: 'reveal', go_at: null, seen_at: serverClock(), updated_at: serverClock() });
          } else if (action === 'end') {
            game = null;
            write('puzzlegames', games.filter((g) => String(g.classroom) !== String(room.id)));
            return { phase: null, now: serverClock() };
          } else throw new Error(`不认识的操作：${action}`);
          write('puzzlegames', games);
          return { phase: game ? game.phase : null, now: serverClock() };
        }
        if (name === 'ck_puzzle_close') {
          teacherOnly();
          const rows = read('puzzles');
          let n = 0;
          rows.forEach((row) => { if (String(row.classroom) === String(params.p_classroom) && row.is_open) { row.is_open = false; n += 1; } });
          write('puzzles', rows);
          return n;
        }
        if (name === 'ck_puzzle_live' || name === 'ck_puzzle_guess') {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          if (!me) return { status: 'login' };
          const sid = sidKey(me.sid);
          const rows = read('puzzles');
          const guesses = read('puzzleguesses');
          const mineOf = (row) => guesses.filter((g) => String(g.round_id) === String(row.id) && g.sid === sid);
          if (name === 'ck_puzzle_live') {
            const now = serverClock();
            const game = read('puzzlegames').find((g) => String(g.classroom) === String(params.p_classroom));
            let row = null;
            let phase = 'ask';
            if (game) {
              if (now - game.seen_at > 150000 || new Date(game.updated_at).toDateString() !== new Date(now).toDateString()) return { status: 'none', now };
              row = game.round_id != null ? rows.find((item) => String(item.id) === String(game.round_id)) || null : null;
              phase = game.phase === 'ask' && (!row || !row.is_open) ? 'reveal' : game.phase;
            } else {
              row = rows.filter((item) => String(item.classroom) === String(params.p_classroom) && item.is_open && item.day === today()).pop();
              if (!row) return { status: 'none', now };
            }
            const mine = row ? mineOf(row) : [];
            return { status: 'open', phase, round: row ? row.id : null, label: (game && game.label) || (row && row.label) || '', surface: (game && game.surface) || (row && row.surface) || '',
              points: row ? row.points : null, tries: PUZZLE.tries, used: mine.length, won: Boolean(row && row.winner_sid),
              mine: !row ? null : row.winner_sid === sid ? 'won' : mine.some((g) => g.ok) ? 'right' : null, go_at: null, now };
          }
          const guess = puzzleNorm(params.p_text);
          if (!guess) return { status: 'empty' };
          const row = rows.find((item) => String(item.id) === String(params.p_round) && String(item.classroom) === String(params.p_classroom));
          if (!row || !row.is_open || row.day !== today()) return { status: 'closed' };
          const mine = mineOf(row);
          if (mine.some((g) => g.ok)) return { status: row.winner_sid === sid ? 'won' : 'right', points: row.points };
          if (mine.length >= PUZZLE.tries) return { status: 'used', used: mine.length, tries: PUZZLE.tries };
          const ok = row.answers.includes(guess);
          guesses.push({ id: `${Date.now()}-${guesses.length}`, round_id: row.id, classroom: row.classroom, sid, name: me.name, text: String(params.p_text || '').trim().slice(0, 40), ok, created_at: new Date().toISOString() });
          write('puzzleguesses', guesses);
          if (ok && !row.winner_sid) {
            Object.assign(row, { winner_sid: sid, winner_name: me.name, won_at: new Date().toISOString() });
            write('puzzles', rows);
            const bonus = read('bonus');
            const have = bonus.find((b) => String(b.classroom) === String(row.classroom) && b.day === row.day && b.kind === 'puzzle' && b.sid === sid);
            if (have) have.points = Math.min(have.points + row.points, PUZZLE.cap);
            else bonus.push({ id: `${Date.now()}-p`, course: row.course, classroom: row.classroom, day: row.day, kind: 'puzzle', sid, name: me.name, points: row.points, created_at: new Date().toISOString() });
            write('bonus', bonus);
            return { status: 'won', points: row.points };
          }
          return { status: ok ? 'right' : 'wrong', used: mine.length + 1, tries: PUZZLE.tries };
        }
        // 在线报到（规则同 cloudbase-pg.sql 的 ck_ping：本设备登录过这个课堂才记，20 秒内不重复写）
        if (name === 'ck_ping') {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          if (!me) {
            // 2026-11-21 只查看历史课堂的也累计在线时长：这台设备在这个课堂有过“查看”的记录，就接着往下记（不点小绿灯）
            const seen = read('visits').filter((v) => String(v.classroom) === String(params.p_classroom) && v.owner === uid && v.kind === 'view')
              .sort((a, b) => Date.parse(b.last_at) - Date.parse(a.last_at))[0];
            if (seen) visitTouch(params.p_classroom, seen.sid, seen.name, uid, 'view', seen.auditor);
            return false;
          }
          const rows = read('presence');
          const sid = sidKey(me.sid);
          const row = rows.find((item) => String(item.classroom) === String(params.p_classroom) && item.sid === sid);
          const now = new Date().toISOString();
          // 2026-11-22：云间灵田页报到时带 p_place = 'lingtian'，另记 lt_seen（工作台“灵田在线”）
          // 2026-11-23：开着静修时带 'focus'，另记 focus_seen（工作台“静修在线”），同时照旧记 lt_seen；回到田里（'lingtian'）清空 focus_seen
          const focus = params.p_place === 'focus';
          const lt = params.p_place === 'lingtian' || focus;
          if (!row) rows.push({ classroom: Number(params.p_classroom), sid, name: me.name, owner: uid, last_seen: now, lt_seen: lt ? now : null, focus_seen: focus ? now : null });
          else {
            if (Date.now() - Date.parse(row.last_seen) > 20000) Object.assign(row, { name: me.name, owner: uid, last_seen: now });
            if (lt && (!row.lt_seen || Date.now() - Date.parse(row.lt_seen) > 20000)) row.lt_seen = now;
            if (focus && (!row.focus_seen || Date.now() - Date.parse(row.focus_seen) > 20000)) row.focus_seen = now;
            else if (lt && !focus) row.focus_seen = null;
            if (!('lt_seen' in row)) row.lt_seen = null;
            if (!('focus_seen' in row)) row.focus_seen = null;
          }
          write('presence', rows);
          visitTouch(params.p_classroom, sid, me.name, uid, 'ping', false);
          return true;
        }
        // 请假（规则同 cloudbase-pg.sql 的 ck_request_leave / ck_my_leaves / ck_cancel_leave）
        if (name === 'ck_request_leave' || name === 'ck_my_leaves' || name === 'ck_cancel_leave') {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!me || !room || !room.class_id) return name === 'ck_my_leaves' ? [] : name === 'ck_cancel_leave' ? false : { status: 'login' };
          const sid = sidKey(me.sid);
          const rows = read('leaves');
          const mine = rows.filter((row) => String(row.class_id) === String(room.class_id) && row.sid === sid);
          const todayStr = today();
          if (name === 'ck_my_leaves') return mine.sort((a, b) => b.start_day.localeCompare(a.start_day) || b.id - a.id).slice(0, 30);
          if (name === 'ck_cancel_leave') {
            const target = mine.find((row) => String(row.id) === String(params.p_id) && row.end_day >= todayStr);
            if (!target) return false;
            write('leaves', rows.filter((row) => row !== target));
            return true;
          }
          const day = (text) => (/^\d{4}-\d{2}-\d{2}$/.test(String(text)) && !Number.isNaN(Date.parse(`${text}T00:00:00Z`)) ? String(text) : null);
          const start = day(params.p_start), end = day(params.p_end);
          const offset = (text) => Math.round((Date.parse(`${text}T00:00:00Z`) - Date.parse(`${todayStr}T00:00:00Z`)) / 86400000);
          if (!start || !end || end < start || offset(start) < -7 || offset(end) > 60 || offset(end) - offset(start) > 30) return { status: 'bad_date' };
          const reason = String(params.p_reason || '').replace(/\s+/g, ' ').trim();
          if (reason.length < 2 || reason.length > 200) return { status: 'bad_reason' };
          if (mine.filter((row) => Date.now() - Date.parse(row.created_at) < 86400000).length >= 10) return { status: 'too_many' };
          const row = { id: nextId(rows), course: room.course, class_id: room.class_id, sid, name: me.name, start_day: start, end_day: end, reason, owner: uid, created_at: new Date().toISOString() };
          rows.push(row);
          write('leaves', rows);
          return { status: 'ok', id: row.id, start_day: start, end_day: end, reason };
        }
        if (name === 'ck_submit_answer') {
          const uid = await this.ensureAnonymous();
          const makeup = makeupOpen(uid, params.p_classroom);   // 请假补做（2026-11-19）
          const room = read('classrooms').find((row) => row.id === params.p_classroom && ((row.is_current && row.submissions_open) || makeup));
          if (!room || room.chapter !== params.p_unit) throw new Error('new row violates row-level security policy (mock)');
          if (room.deadline && Date.now() > Date.parse(room.deadline)) throw Object.assign(new Error('已过递交截止时间'), { code: '42501' });
          if (!memberOk(uid, params.p_classroom, params.p_sid, params.p_name)) throw Object.assign(new Error('请回首页重新登录（本课堂需核对身份）'), { code: '42501' });
          if (isStopped(stopsOf(params.p_classroom), params.p_key) && !makeup) throw Object.assign(new Error('老师已停止递交这道题'), { code: '42501' });
          const rows = read('homework');
          const now = new Date().toISOString();
          let row = rows.filter((item) => item.classroom === params.p_classroom && item.sid === params.p_sid).sort((a, b) => a.id - b.id)[0];
          if (!row) {
            row = { id: Math.max(Date.now(), ...rows.map((item) => Number(item.id) + 1 || 0)), owner: uid, course: room.course, classroom: params.p_classroom,
              unit: params.p_unit, name: params.p_name, sid: params.p_sid, class_name: params.p_class, group_name: params.p_group,
              payload: {}, submitted: false, created_at: now };
            rows.push(row);
          }
          let accepted = false;
          if (!Object.prototype.hasOwnProperty.call(row.payload, params.p_key)) {
            row.payload[params.p_key] = { v: params.p_value, at: now };
            accepted = true;
            row.progress = Object.keys(row.payload).length;
            row.total = params.p_total;
            if (row.progress >= row.total && !row.submitted) { row.submitted = true; row.submitted_at = now; row.first_submitted_at = row.first_submitted_at || now; }
            row.ts = Date.now();
            row.updated_at = now;
          }
          write('homework', rows);
          return [{ accepted, progress: row.progress, keys: Object.keys(row.payload).sort() }];
        }
        if (name === 'ck_stopped_items') {
          await this.ensureAnonymous();
          return stopsOf(params.p_classroom);
        }
        // 本班这学期的满分和本人修为（规则同 cloudbase-pg.sql 的 ck_my_realm_scale：取最近一次结算存下的；教师账号只有满分）
        if (name === 'ck_my_realm_scale') {
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room) return { status: 'login' };
          let sid = null;
          if (!localStorage.getItem(prefix + 'teacher')) {
            const me = myCheckin(await this.ensureAnonymous(), params.p_classroom);
            if (!me) return { status: 'login' };
            sid = sidKey(me.sid);
          }
          const rows = read('realms').filter((row) => row.course === room.course && Number(row.class_id) === (Number(room.class_id) || 0));
          const last = rows.slice().sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')) || Number(b.max_points) - Number(a.max_points))[0];
          const mine = sid === null ? null : rows.find((row) => row.sid === sid);
          const max = Number((mine || last || {}).max_points) || 0;
          if (!max) return { status: 'none' };
          const klass = read('classes').find((row) => String(row.id) === String(room.class_id));
          const fAt = klass && klass.realm_frozen_at ? String(klass.realm_frozen_at) : null;
          const fMs = fAt ? Date.parse(fAt) : NaN;
          const frozenNow = Number.isFinite(fMs) && Date.now() >= fMs;
          const term = klass && klass.created_at ? termOf(klass.created_at) : '';
          const profile = isRealm2027(klass && klass.created_at) ? '2027' : 'legacy';
          return { status: 'ok', max, points: mine ? Number(mine.points) : null, updated_at: (mine || last).updated_at || null,
            profile, term,
            frozen_at: frozenNow ? fAt : null, freeze_scheduled_at: !frozenNow && Number.isFinite(fMs) ? fAt : null };
        }
        // 修为榜（规则同 cloudbase-pg.sql 的 ck_realm_top：修为相同名次并列，并列第十的都列出、最多 15 行，修为 0 的不上榜，带修为值）
        if (name === 'ck_realm_top') {
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room) return { status: 'login' };
          let sid = null;
          if (!localStorage.getItem(prefix + 'teacher')) {
            const me = myCheckin(await this.ensureAnonymous(), params.p_classroom);
            if (!me) return { status: 'login' };
            sid = sidKey(me.sid);
          }
          // 修为榜隐匿姓名（同 ck_rank_hidden）：别人看到“***”，本人带真名和 hidden，教师照常
          const hidden = new Set(read('rankhidden').filter((row) => row.course === room.course && Number(row.class_id) === (Number(room.class_id) || 0)).map((row) => row.sid));
          const rows = read('realms').filter((row) => row.course === room.course && Number(row.class_id) === (Number(room.class_id) || 0) && Number(row.points) > 0)
            .sort((a, b) => Number(b.points) - Number(a.points) || String(a.sid).localeCompare(String(b.sid)));
          const sectOf = new Map(read('sectmembers').filter((m) => m.course === room.course && Number(m.class_id) === (Number(room.class_id) || 0) && m.sect !== 'sanxiu').map((m) => [m.sid, m.sect]));
          // 2026-11-11：元婴（3）以上照常显示姓名
          const ranked = rows.map((row) => ({ ...row, hidden: Number(row.realm) < 3 && hidden.has(row.sid), sect: sectOf.get(row.sid) || null, rank: 1 + rows.filter((other) => Number(other.points) > Number(row.points)).length }));
          const mine = ranked.find((row) => row.sid === sid);
          const klass = read('classes').find((row) => String(row.id) === String(room.class_id));
          const fAt = klass && klass.realm_frozen_at ? String(klass.realm_frozen_at) : null;
          const fMs = fAt ? Date.parse(fAt) : NaN;
          const frozenNow = Number.isFinite(fMs) && Date.now() >= fMs;
          return { status: 'ok', total: ranked.length, updated_at: ranked.reduce((at, row) => (row.updated_at > at ? row.updated_at : at), '') || null,
            frozen_at: frozenNow ? fAt : null, freeze_scheduled_at: !frozenNow && Number.isFinite(fMs) ? fAt : null,
            top: ranked.filter((row, i) => row.rank <= 10 && i < 15).map((row) => ({ rank: row.rank, name: row.hidden && sid !== null && row.sid !== sid ? '***' : row.name,
              hidden: row.hidden, sect: row.sect, realm: row.realm, stage: row.stage, points: Number(row.points), me: sid !== null && row.sid === sid })),
            mine: mine ? { rank: mine.rank, realm: mine.realm, stage: mine.stage, points: Number(mine.points), hidden: mine.hidden, can_hide: Number(mine.realm) === 2, locked: Number(mine.realm) >= 3, sect: mine.sect } : null };
        }
        // 宗主任期（2026-11-22，规则同 cloudbase-pg.sql 的 ck_sect_terms_roll）：每周一推选，本宗这学期班级的弟子里修为最高的担任（2026-12-03 起不看境界）；
        //   连任最多两周，做满的这一轮不再当；都轮过一遍以后开新一轮（刚做满两周的排到最后）。本周已经定好、人也还够格的不动。返回本课程本周的宗主
        const sectTermsOf = (course) => {
          const now8 = new Date(Date.now() + 8 * 3600000);
          const monday = Date.UTC(now8.getUTCFullYear(), now8.getUTCMonth(), now8.getUTCDate() - ((now8.getUTCDay() + 6) % 7));
          const week = new Date(monday).toISOString().slice(0, 10), prevWeek = new Date(monday - 7 * 86400000).toISOString().slice(0, 10);
          // 2026-12-02：只在当前学期的班级里推选（规则同 ck_sect_eligible、ck_sect_term：最新建的班级在哪个学期，现在就是哪个学期；政经、习经合在一起看）
          const termAt = (at) => { const d = new Date((at ? new Date(at).getTime() : Date.now()) + 8 * 3600000), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1; return m >= 2 && m <= 7 ? `${y}S` : `${m >= 8 ? y : y - 1}A`; };
          const LT_COURSES = ['political-economy', 'xjp-economy', 'judicial-finance'];
          const domain = read('classes').filter((row) => row.course === course || (LT_COURSES.includes(course) && LT_COURSES.includes(row.course)));
          const newest = domain.reduce((best, row) => (!best || new Date(row.created_at || 0) > new Date(best.created_at || 0) ? row : best), null);
          const sectTermNow = newest ? termAt(newest.created_at) : '';
          const classes = new Set(read('classes').filter((row) => !sectTermNow || termAt(row.created_at) === sectTermNow).map((row) => Number(row.id)));
          const members = read('sectmembers').filter((m) => m.course === course && SECTS.some((item) => item.key === m.sect) && classes.has(Number(m.class_id)));   // 2026-12-03：不再要求元婴以上
          const same = (a, b) => Boolean(a && b) && Number(a.class_id) === Number(b.class_id) && String(a.sid) === String(b.sid);
          let terms = read('sectterms');
          let changed = false;
          SECTS.forEach((item) => {
            const ok = members.filter((m) => m.sect === item.key)
              .sort((a, b) => Number(b.points) - Number(a.points) || String(a.joined_at).localeCompare(String(b.joined_at)) || String(a.sid).localeCompare(String(b.sid)));
            const mine = terms.filter((t) => t.course === course && t.sect === item.key);
            const cur = mine.find((t) => t.week === week);
            if (cur ? ok.some((m) => same(m, cur)) : !ok.length) return;
            const prev = mine.find((t) => t.week === prevWeek);
            let round = Math.max(1, ...mine.map((t) => Number(t.round) || 1));
            const done = Boolean(prev && Number(prev.streak) >= 2);
            const servedOut = (m) => mine.some((t) => Number(t.round) === round && Number(t.streak) >= 2 && same(t, m));
            let pick = ok.find((m) => !(done && same(m, prev)) && !servedOut(m));
            if (!pick && ok.length) { round += 1; pick = ok.find((m) => !(done && same(m, prev))) || ok[0]; }
            terms = terms.filter((t) => t !== cur);
            if (pick) terms.push({ course, sect: item.key, week, class_id: Number(pick.class_id), sid: pick.sid, name: pick.name, points: Number(pick.points) || 0, realm: Number(pick.realm) || 0,
              streak: prev && same(prev, pick) ? Number(prev.streak) + 1 : 1, round });
            changed = true;
          });
          if (changed) write('sectterms', terms);
          return { week, terms: terms.filter((t) => t.course === course && t.week === week), all: terms.filter((t) => t.course === course), term: sectTermNow,
            termClasses: read('classes').filter((row) => row.course === course && classes.has(Number(row.id))).map((row) => row.name),
            pastClasses: read('classes').filter((row) => row.course === course && !classes.has(Number(row.id))).map((row) => row.name) };
        };
        const sectLord = (course, term) => {   // 宗主现在的修为、境界、小境界
          const m = read('sectmembers').find((row) => row.course === course && Number(row.class_id) === Number(term.class_id) && String(row.sid) === String(term.sid)) || term;
          const r = read('realms').find((row) => row.course === course && Number(row.class_id) === Number(term.class_id) && String(row.sid) === String(term.sid));
          return { name: m.name, class_name: m.class_name || '', points: Number(m.points) || 0, realm: Number(m.realm) || 0, stage: r ? Number(r.stage) || 0 : 0 };
        };
        // 教师：本课程本周的宗主和任期记录（规则同 cloudbase-pg.sql 的 ck_sect_leader_list）
        if (name === 'ck_sect_leader_list') {
          if (!localStorage.getItem(prefix + 'teacher')) throw new Error('只有教师账号可以查看宗主任期');
          const { week, terms, all, term, termClasses, pastClasses } = sectTermsOf(params.p_course);
          return { week, term, term_classes: termClasses, past_classes: pastClasses,
            leaders: terms.map((t) => ({ sect: t.sect, class_id: t.class_id, sid: t.sid, weeks: t.streak, round: t.round, ...sectLord(params.p_course, t) })),
            history: all.slice().sort((a, b) => String(b.week).localeCompare(String(a.week))).map((t) => ({ week: t.week, sect: t.sect, class_id: t.class_id, sid: t.sid, name: t.name, points: t.points, weeks: t.streak, round: t.round, class_name: sectLord(params.p_course, t).class_name })) };
        }
        // 宗门榜与拜入宗门（规则同 cloudbase-pg.sql 的 ck_sect_board / ck_sect_join）
        if (name === 'ck_sect_board' || name === 'ck_sect_join') {
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room) return { status: 'login' };
          const classId = Number(room.class_id) || 0;
          // 本机测试版里同一个浏览器常常也登录着教师工作台：有本人加入记录时按学生算，没有时教师才看到不带本人的宗门榜
          const me = myCheckin(await this.ensureAnonymous(), params.p_classroom);
          const teacher = !me && name === 'ck_sect_board' && Boolean(localStorage.getItem(prefix + 'teacher'));
          if (!me && !teacher) return { status: 'login' };
          const sid = me ? sidKey(me.sid) : null;
          const realm = sid && read('realms').find((row) => row.course === room.course && Number(row.class_id) === classId && row.sid === sid);
          const list = read('sectmembers');
          const old = sid && list.find((m) => m.course === room.course && Number(m.class_id) === classId && m.sid === sid);
          if (name === 'ck_sect_join') {
            const want = String(params.p_sect || '');
            if (!SECTS.some((item) => item.key === want) && want !== 'sanxiu') throw new Error('没有这个宗门');
            if (!realm || Number(realm.realm) < SECT_MIN_REALM) return { status: 'realm' };
            // 2026-11-05 用户：“学生只有一次更改宗门的机会。”——拜入后可改投他宗一次，不能退为散修；散修拜入不算改投
            let changes = old ? Number(old.changes) || 0 : 0;
            if (old && old.sect !== 'sanxiu') {
              if (old.sect === want) return { status: 'ok', sect: want, changes };
              if (want === 'sanxiu' || changes >= 1) return { status: 'locked', sect: old.sect, changes };
              changes += 1;
            }
            const klass = read('classes').find((row) => Number(row.id) === classId);
            const at = new Date().toISOString();
            const row = { id: old ? old.id : Date.now(), course: room.course, class_id: classId, class_name: klass ? klass.name : '', sid, name: realm.name, sect: want,
              points: Number(realm.points) || 0, realm: Number(realm.realm) || 0, changes, joined_at: old && old.sect === want ? old.joined_at : at, updated_at: at };
            write('sectmembers', list.filter((m) => m !== old).concat(row));
            return { status: 'ok', sect: want, changes };
          }
          const inCourse = list.filter((m) => m.course === room.course);
          const sum = (rows) => rows.reduce((total, m) => total + (Number(m.points) || 0), 0);
          const lords = sectTermsOf(room.course).terms;   // 本周宗主（2026-11-22）：学生看到境界、修为、连任第几周，不带姓名
          return { status: 'ok',
            sects: SECTS.map((item) => {
              const rows = inCourse.filter((m) => m.sect === item.key);
              const mineClass = rows.filter((m) => Number(m.class_id) === classId);
              const term = lords.find((t) => t.sect === item.key);
              const lord = term ? sectLord(room.course, term) : null;
              return { key: item.key, points: sum(rows), members: rows.length, class_members: mineClass.length, class_points: sum(mineClass),
                leader: term ? { realm: lord.realm, stage: lord.stage, points: lord.points, weeks: term.streak, here: Number(term.class_id) === classId,
                  mine: !teacher && Number(term.class_id) === classId && String(term.sid) === String(sid), ...(teacher ? { name: lord.name, class_name: lord.class_name } : {}) } : null };
            }),
            sanxiu: inCourse.filter((m) => m.sect === 'sanxiu').length,
            class_sanxiu: inCourse.filter((m) => m.sect === 'sanxiu' && Number(m.class_id) === classId).length,
            classes: new Set(inCourse.filter((m) => m.sect !== 'sanxiu').map((m) => Number(m.class_id))).size,
            mine: teacher ? null : { sect: old ? old.sect : null, realm: realm ? Number(realm.realm) : null, points: realm ? Number(realm.points) : old ? Number(old.points) : null,
              can_join: Boolean(realm && Number(realm.realm) >= SECT_MIN_REALM), changes: old ? Number(old.changes) || 0 : 0,
              can_change: Boolean(realm && Number(realm.realm) >= SECT_MIN_REALM && old && old.sect !== 'sanxiu' && !(Number(old.changes) >= 1)) } };
        }
        // 灵根八相（规则同 cloudbase-pg.sql 的 ck_my_lingen：本班全学期、不含期中考查作业；本人八项＋全班平均＋刻度上限＋每日修为增加值序列；教师调用时 me 为空）
        if (name === 'ck_my_lingen') {
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room) return { status: 'login' };
          const me = myCheckin(await this.ensureAnonymous(), params.p_classroom);
          const teacher = !me && Boolean(localStorage.getItem(prefix + 'teacher'));
          if (!me && !teacher) return { status: 'login' };
          const mySid = me ? sidKey(me.sid) : null;
          const classId = Number(room.class_id) || 0;
          const roomList = read('classrooms').filter((r) => r.course === room.course && (Number(r.class_id) || 0) === classId && !/^exam/.test(String(r.chapter || '')));
          const rooms = new Set(roomList.map((r) => String(r.id)));
          const roomById = new Map(roomList.map((r) => [String(r.id), r]));
          const inRooms = (row) => rooms.has(String(row.classroom));
          const klass = read('classes').find((row) => Number(row.id) === classId);
          const unitScope = klass && Array.isArray(klass.units) && klass.units.length ? new Set(klass.units) : null;
          const inQRooms = (row) => {
            const r = roomById.get(String(row.classroom));
            return Boolean(r && (!unitScope || unitScope.has(r.chapter)));
          };
          const freezeMs = klass && klass.realm_frozen_at && Date.parse(klass.realm_frozen_at) <= Date.now() ? Date.parse(klass.realm_frozen_at) : 0;
          const beforeFreeze = (at) => {
            if (!freezeMs) return true;
            const ms = typeof at === 'number' ? at : Date.parse(at || '');
            return !ms || Number.isNaN(ms) || ms <= freezeMs;
          };
          const people = new Set(((klass && klass.roster) || []).filter((p) => p && p.sid && !p.extra).map((p) => sidKey(p.sid)));
          if (mySid) people.add(mySid);
          const checks = read('checkins').filter((row) => inRooms(row) && row.verified && !row.auditor);
          const ts = (row) => row.created_at || row.started_at || row.at || (row.ts ? new Date(Number(row.ts)).toISOString() : '');
          const acts = [
            ...checks, ...read('choices').filter(inRooms), ...read('answers').filter(inRooms), ...read('homework').filter(inRooms),
            ...read('danmaku').filter((row) => inRooms(row) && !row.withdrawn_at),
            ...read('practice').filter((row) => row.course === room.course && (Number(row.class_id) || 0) === classId),
            ...read('visits').filter((row) => row.course === room.course && (Number(row.class_id) || 0) === classId && !row.auditor),
            ...read('puzzleguesses').filter(inRooms), ...read('debateposts').filter(inRooms),
          ];
          const dayOf = (at) => {
            if (!at) return '';
            const ms = typeof at === 'number' ? at : Date.parse(at);
            return Number.isNaN(ms) ? '' : new Date(ms + 8 * 3600000).toISOString().slice(0, 10);
          };
          const realms = read('realms').filter((row) => row.course === room.course && (Number(row.class_id) || 0) === classId);
          const realmMap = new Map(realms.map((r) => [sidKey(r.sid), r]));
          const per = Array.from(people).map((sid) => {
            const mineActs = acts.filter((row) => sidKey(row.sid) === sid);
            const realm = realmMap.get(sid);
            const d = (realm && realm.detail) || {};
            return {
              sid,
              attend: new Set(checks.filter((row) => sidKey(row.sid) === sid).map((row) => String(row.classroom))).size,
              days: new Set(mineActs.map((row) => dayOf(ts(row))).filter(Boolean)).size,
              acts: mineActs.length,
              rate: Number(d.attend) > 0 ? Math.min(100, Math.round(100 * (Number(d.right || 0) / 35) / (Number(d.attend) / 20))) : 0,
              danmaku: read('danmaku').filter((row) => inRooms(row) && sidKey(row.sid) === sid && !row.gift && !row.withdrawn_at && row.status !== 'hidden').length,
              practice: read('practice').filter((row) => row.course === room.course && (Number(row.class_id) || 0) === classId && sidKey(row.sid) === sid).length,
              online: Math.round(Array.from(read('visits').filter((row) => row.course === room.course && (Number(row.class_id) || 0) === classId && !row.auditor && sidKey(row.sid) === sid)
                .reduce((byDay, row) => byDay.set(dayOf(row.started_at), (byDay.get(dayOf(row.started_at)) || 0) + Math.min(7200, Number(row.seconds) || 0)), new Map()).values())
                .reduce((t, s) => t + Math.min(10800, s), 0) / 60),
              points: realm ? Number(realm.points) || 0 : 0,
            };
          });
          const held = new Set(checks.map((row) => String(row.classroom))).size;
          const first = checks.map((row) => dayOf(ts(row))).filter(Boolean).sort()[0];
          const todayRaw = dayOf(new Date().toISOString());
          const today = freezeMs ? [todayRaw, dayOf(freezeMs)].sort()[0] : todayRaw;
          const span = Math.max(1, first ? Math.round((Date.parse(todayRaw) - Date.parse(first)) / 86400000) + 1 : 1);

          // 逐日修为增加值归集（与 SQL 版 ck_my_lingen 一致：cls / dm / prac / game / lt 五大来源）
          const byDay = new Map();
          const addDayPts = (sid, day, kind, pts) => {
            if (!day || day > today || !(pts > 0) || !people.has(sid)) return;
            const rec = byDay.get(day) || { classSum: 0, meSum: 0, cls: 0, dm: 0, prac: 0, game: 0, lt: 0 };
            rec.classSum += pts;
            if (mySid && sid === mySid) {
              rec.meSum += pts;
              rec[kind] = (rec[kind] || 0) + pts;
            }
            byDay.set(day, rec);
          };
          const needN = people.size >= 10 ? Math.max(3, Math.ceil(people.size * 0.3)) : 1;
          const qChecks = checks.filter((c) => inQRooms(c) && !c.makeup && beforeFreeze(ts(c)));
          const chDaySids = new Map();
          qChecks.forEach((c) => {
            const ch = (roomById.get(String(c.classroom)) || {}).chapter || '';
            const d = c.session || dayOf(ts(c));
            if (!ch || !d) return;
            const k = `${ch}|${d}`;
            if (!chDaySids.has(k)) chDaySids.set(k, new Set());
            chDaySids.get(k).add(sidKey(c.sid));
          });
          const clsDaysByCh = new Map();
          chDaySids.forEach((sids, k) => {
            if (sids.size < needN) return;
            const [ch, d] = k.split('|');
            if (!clsDaysByCh.has(ch)) clsDaysByCh.set(ch, []);
            clsDaysByCh.get(ch).push(d);
          });
          clsDaysByCh.forEach((arr) => arr.sort());
          const leaves = read('leaves').filter((lv) => (Number(lv.class_id) || 0) === classId);
          const meaningfulDm = (t) => String(t || '').replace(/^(【[^】]{1,12}】\s*)+/, '').replace(/[\s\p{P}\p{S}＿_]/gu, '');

          people.forEach((sid) => {
            const rl = realmMap.get(sid);
            const det = (rl && rl.detail) || {};
            const upMs = rl && rl.updated_at ? Date.parse(rl.updated_at) : 0;
            const upDay = upMs ? dayOf(upMs) : '';
            const validCh = new Set();
            const attDays = [];
            const lvDays = [];
            clsDaysByCh.forEach((daysArr, ch) => {
              const hit = daysArr.find((d) => qChecks.some((c) => sidKey(c.sid) === sid && (roomById.get(String(c.classroom)) || {}).chapter === ch && (c.session || dayOf(ts(c))) === d));
              if (hit) { validCh.add(ch); attDays.push(hit); return; }
              const exc = daysArr.find((d) => leaves.some((lv) => sidKey(lv.sid) === sid && lv.start_day <= d && d <= lv.end_day));
              if (exc) { validCh.add(ch); lvDays.push(exc); }
            });
            const sAtt = attDays.filter((d) => upDay && d <= upDay);
            const uAtt = attDays.filter((d) => !upDay || d > upDay);
            sAtt.forEach((d) => addDayPts(sid, d, 'cls', (Number(det.attend) || 0) / sAtt.length));
            uAtt.forEach((d) => addDayPts(sid, d, 'cls', 20));
            const sLv = lvDays.filter((d) => upDay && d <= upDay);
            const uLv = lvDays.filter((d) => !upDay || d > upDay);
            sLv.forEach((d) => addDayPts(sid, d, 'cls', (Number(det.leave) || 0) / sLv.length));
            uLv.forEach((d) => addDayPts(sid, d, 'cls', 20));

            const subMap = new Map();
            const noteSub = (ch, ikey, atVal) => {
              if (!ch || !beforeFreeze(atVal)) return;
              if (clsDaysByCh.has(ch) && !validCh.has(ch)) return;
              const ms = typeof atVal === 'number' ? atVal : Date.parse(atVal || '');
              if (!ms || Number.isNaN(ms)) return;
              const full = `${ch}|${ikey}`;
              if (!subMap.has(full) || ms < subMap.get(full).ms) subMap.set(full, { ch, ms });
            };
            read('choices').filter((x) => sidKey(x.sid) === sid && inQRooms(x) && !/^exit/.test(String(x.item || ''))).forEach((x) => {
              noteSub((roomById.get(String(x.classroom)) || {}).chapter, `${x.case || x.case_no || ''}:c:${x.item}`, ts(x));
            });
            read('answers').filter((x) => sidKey(x.sid) === sid && inQRooms(x) && String(x.text || '').trim().length >= 10).forEach((x) => {
              noteSub((roomById.get(String(x.classroom)) || {}).chapter, `${x.case || x.case_no || ''}:a:${x.item}`, ts(x));
            });
            read('homework').filter((h) => sidKey(h.sid) === sid && inQRooms(h)).forEach((h) => {
              const ch = (roomById.get(String(h.classroom)) || {}).chapter;
              Object.entries(h.payload || {}).forEach(([k, v]) => {
                if (/^(exit\.|essay$)/.test(k) || !v || typeof v !== 'object') return;
                noteSub(ch, `h:${k.replace(/\.[^.]+$/, '')}`, v.at || ts(h));
              });
            });
            const subs = Array.from(subMap.values()).sort((a, b) => a.ms - b.ms);
            const sSubs = subs.filter((x) => upMs && x.ms <= upMs);
            const uSubs = subs.filter((x) => !upMs || x.ms > upMs);
            const totAns = (Number(det.done) || 0) + (Number(det.right) || 0);
            sSubs.forEach((x) => addDayPts(sid, dayOf(x.ms), 'cls', totAns / sSubs.length));
            const chCnt = new Map();
            uSubs.forEach((x) => {
              const n = (chCnt.get(x.ch) || 0) + 1;
              chCnt.set(x.ch, n);
              if (n <= 20) addDayPts(sid, dayOf(x.ms), 'cls', 3.5);
            });

            const dmSeen = new Map();
            const likeEvs = [];
            read('danmaku').filter((d) => sidKey(d.sid) === sid && inQRooms(d) && !d.gift && !d.withdrawn_at && d.status !== 'hidden').forEach((d) => {
              const r = roomById.get(String(d.classroom)) || {};
              if (d.liked_at && beforeFreeze(d.liked_at)) likeEvs.push({ ch: r.chapter, ms: Date.parse(d.liked_at) });
              if (r.danmaku === 'review' && d.status !== 'shown') return;
              if (!beforeFreeze(ts(d))) return;
              const said = meaningfulDm(d.text);
              if (said.length < 4) return;
              const ms = Date.parse(ts(d));
              const k = `${r.chapter}|${said}`;
              if (ms && (!dmSeen.has(k) || ms < dmSeen.get(k).ms)) dmSeen.set(k, { ch: r.chapter, ms });
            });
            const dmByCh = new Map();
            const dmKept = [];
            Array.from(dmSeen.values()).sort((a, b) => a.ms - b.ms).forEach((x) => {
              const n = (dmByCh.get(x.ch) || 0) + 1;
              dmByCh.set(x.ch, n);
              if (n <= 10) dmKept.push({ ...x, rn: n });
            });
            const sDm = dmKept.filter((x) => upMs && x.ms <= upMs);
            const uDm = dmKept.filter((x) => (!upMs || x.ms > upMs) && x.rn <= 5);
            sDm.forEach((x) => addDayPts(sid, dayOf(x.ms), 'dm', (Number(det.danmaku) || 0) / sDm.length));
            uDm.forEach((x) => addDayPts(sid, dayOf(x.ms), 'dm', 2));

            const lkByCh = new Map();
            const lkKept = [];
            likeEvs.filter((x) => x.ms).sort((a, b) => a.ms - b.ms).forEach((x) => {
              const n = (lkByCh.get(x.ch) || 0) + 1;
              lkByCh.set(x.ch, n);
              if (n <= 4) lkKept.push({ ...x, rn: n });
            });
            const sLk = lkKept.filter((x) => upMs && x.ms <= upMs);
            const uLk = lkKept.filter((x) => (!upMs || x.ms > upMs) && x.rn <= 2);
            sLk.forEach((x) => addDayPts(sid, dayOf(x.ms), 'dm', (Number(det.like) || 0) / sLk.length));
            uLk.forEach((x) => addDayPts(sid, dayOf(x.ms), 'dm', 5));
          });

          read('practice').filter((l) => l.course === room.course && (Number(l.class_id) || 0) === classId && Number(l.points) > 0 && beforeFreeze(ts(l))).forEach((l) => {
            addDayPts(sidKey(l.sid), l.day || dayOf(ts(l)), 'prac', Number(l.points) || 0);
          });
          const teacherClassBonus = new Set(['qbattle', 'debate', 'biz', 'wordgame', 'pk', 'timeline', 'discuss', 'team']);
          read('bonus').filter((b) => {
            if (!inRooms(b) || !(Number(b.points) > 0)) return false;
            if (beforeFreeze(ts(b))) return true;
            if (!teacherClassBonus.has(String(b.kind || ''))) return false;
            const r = roomById.get(String(b.classroom));
            return Boolean(r && r.created_at && beforeFreeze(r.created_at));
          }).forEach((b) => {
            const r = roomById.get(String(b.classroom));
            const day = !beforeFreeze(ts(b)) && r && r.created_at ? dayOf(r.created_at) : (b.day || dayOf(ts(b)));
            addDayPts(sidKey(b.sid), day, 'game', Number(b.points) || 0);
          });
          read('lt_awards').filter((q) => q.course === room.course && (Number(q.class_id) || 0) === classId && Number(q.points) > 0 && beforeFreeze(ts(q))).forEach((q) => {
            addDayPts(sidKey(q.sid), q.day || dayOf(ts(q)), 'lt', Number(q.points) || 0);
          });

          const round1 = (v) => Math.round((Number(v) || 0) * 10) / 10;
          const denom = Math.max(1, per.length);
          const daily = Array.from(byDay.keys()).sort().map((day) => {
            const rec = byDay.get(day);
            if (teacher) return { day, avg: round1(rec.classSum / denom) };
            return {
              day,
              me: round1(rec.meSum),
              avg: round1(rec.classSum / denom),
              cls: round1(rec.cls),
              dm: round1(rec.dm),
              prac: round1(rec.prac),
              game: round1(rec.game),
              lt: round1(rec.lt),
            };
          });
          const dailyStart = [first, daily[0] && daily[0].day, today].filter(Boolean).sort()[0] || today;

          const mineRow = mySid ? per.find((row) => row.sid === mySid) : null;
          const avg = (key) => (per.length ? Math.round((per.reduce((t, row) => t + row[key], 0) / per.length) * 10) / 10 : 0);
          const top = (key) => Math.max(0, ...per.map((row) => row[key]));
          const maxOf = { attend: held, days: span, rate: 100 };
          const p90 = (key) => { const v = per.map((row) => row[key]).sort((a, b) => a - b); if (!v.length) return 0; const pos = 0.9 * (v.length - 1); const lo = Math.floor(pos); return v[lo] + ((v[Math.ceil(pos)] - v[lo]) * (pos - lo)); };
          return { status: 'ok', teacher, people: per.length, held, span,
            updated_at: realms.reduce((at, row) => (row.updated_at > at ? row.updated_at : at), '') || null,
            daily_start: dailyStart,
            daily_end: today,
            daily,
            rows: ['attend', 'days', 'acts', 'rate', 'danmaku', 'practice', 'online', 'points'].map((key) => ({ key, me: mineRow ? mineRow[key] : null, avg: avg(key), max: key in maxOf ? maxOf[key] : top(key),
              ...(key === 'online' ? { top: Math.max(60, Math.round(p90('online'))) } : {}) })) };
        }
        if (name === 'ck_set_rank_hidden') {
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const me = room && myCheckin(await this.ensureAnonymous(), params.p_classroom);
          if (!me) return { status: 'login' };
          const sid = sidKey(me.sid);
          const classId = Number(room.class_id) || 0;
          const list = read('rankhidden').filter((row) => !(row.course === room.course && Number(row.class_id) === classId && row.sid === sid));
          if (params.p_hidden) {
            const realm = read('realms').find((row) => row.course === room.course && Number(row.class_id) === classId && row.sid === sid);
            if (!realm || Number(realm.realm) < 2) return { status: 'realm', hidden: false };
            if (Number(realm.realm) >= 3) return { status: 'locked', hidden: false };   // 2026-11-11：元婴以上不能隐匿
            list.push({ course: room.course, class_id: classId, sid, hidden_at: new Date().toISOString() });
          }
          write('rankhidden', list);
          return { status: 'ok', hidden: Boolean(params.p_hidden) };
        }
        // 时间轴排排站·全班分队（规则同 cloudbase-pg.sql 的 ck_tl_*，2026-11-11）：教师分组、出题、看进度、揭晓、结束、报到；学生看题、选位置
        if (/^ck_tl_/.test(name)) {
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const games = read('tlgames');
          const game = games.find((g) => String(g.classroom) === String(params.p_classroom)) || null;
          const saveGame = (g) => write('tlgames', games.filter((x) => String(x.classroom) !== String(params.p_classroom)).concat(g ? [g] : []));
          const answers = read('tlanswers');
          const ms = (iso) => (iso ? Date.parse(iso) : null);
          const nowIso = () => new Date().toISOString();
          const sizes = (teams) => Object.values(teams || {}).reduce((t, v) => { t[v] = (t[v] || 0) + 1; return t; }, { red: 0, blue: 0 });
          const qAnswers = (g) => answers.filter((a) => String(a.classroom) === String(params.p_classroom) && Number(a.q_no) === Number(g.q_no));
          const joinTeam = (g, sid, nm) => {
            if (!g) return null;
            if (g.teams[sid] || g.phase === 'over') return g.teams[sid] || null;
            const z = sizes(g.teams);
            const team = z.red < z.blue ? 'red' : z.blue < z.red ? 'blue' : (Math.random() < 0.5 ? 'red' : 'blue');
            g.teams[sid] = team;
            g.names[sid] = String(nm || '').slice(0, 20);
            saveGame(g);
            return team;
          };
          // 2026-12-03 全班分队四种玩法通用：ck_tl_open 带玩法（p_kind），旧页面的 ck_tl_start 是时间轴
          if (name === 'ck_tl_start' || name === 'ck_tl_open') {
            teacherOnly();
            const kind = name === 'ck_tl_open' ? String(params.p_kind || 'timeline') : 'timeline';
            if (!['timeline', 'arena', 'chain', 'numbers'].includes(kind)) throw new Error(`不认识的玩法：${kind}`);
            if (!room) throw new Error('课堂不存在');
            const day = today();
            const devices = read('devices');
            const present = new Map();
            read('checkins').filter((c) => String(c.classroom) === String(room.id) && c.verified && !c.auditor && c.session === day
              && devices.some((d) => String(d.class_id) === String(room.class_id) && d.sid === sidKey(c.sid) && d.owner === c.owner))
              .forEach((c) => present.set(sidKey(c.sid), c.name));
            if (present.size < 2) return { status: 'few', n: present.size };
            const order = [...present.keys()].map((sid) => [Math.random(), sid]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
            const flip = Math.random() < 0.5 ? 0 : 1;
            const teams = {};
            const names = {};
            order.forEach((sid, i) => { teams[sid] = (i + 1 + flip) % 2 === 1 ? 'red' : 'blue'; names[sid] = String(present.get(sid) || '').slice(0, 20); });
            write('tlanswers', answers.filter((a) => String(a.classroom) !== String(room.id)));
            saveGame({ classroom: room.id, course: room.course, gkey: String(params.p_key || '').slice(0, 60), title: String(params.p_title || '').slice(0, 80), kind, teams, names,
              phase: 'rules', q_no: 0, q_total: Math.max(0, Math.min(Number(params.p_total) || 0, 30)), card: '', slots: [], opts: [], note: '', answer: null, end_at: null,
              scored: 0, q_red: 0, q_blue: 0, score_red: 0, score_blue: 0, winner: null, awarded: 0, seen_at: nowIso(), updated_at: nowIso() });
            const list = (side) => order.filter((sid) => teams[sid] === side).map((sid) => ({ sid, name: names[sid] })).sort((a, b) => a.name.localeCompare(b.name, 'zh'));
            return { status: 'ok', n: order.length, kind, now: Date.now(), red: list('red'), blue: list('blue') };
          }
          // 出题：ck_tl_pose 带选项（p_opts）和揭晓后的讲评（p_note）；旧页面的 ck_tl_ask 是时间轴
          if (name === 'ck_tl_ask' || name === 'ck_tl_pose') {
            teacherOnly();
            if (!game || game.phase === 'over') throw new Error('还没有分组，或这一局已经结束');
            const kind = game.kind || 'timeline';
            const seconds = Number(params.p_seconds);
            if (!(seconds >= 5 && seconds <= 60)) throw new Error('作答时间应为 5—60 秒');
            const slots = Array.isArray(params.p_slots) ? params.p_slots : [];
            let opts = name === 'ck_tl_pose' && Array.isArray(params.p_opts) ? params.p_opts : [];
            const answer = Number(params.p_answer);
            if (!String(params.p_card || '').trim() || !(Number(params.p_q_no) >= 1)) throw new Error('题目不正确');
            if (kind === 'timeline') {
              if (!slots.length || slots.length > 12 || !(answer >= 0 && answer <= slots.length)) throw new Error('时间轴或正确位置不正确');
              opts = [];
            } else if (slots.length > 12 || opts.length < 2 || opts.length > 6 || !(answer >= 0 && answer <= opts.length - 1)
                || opts.some((o) => typeof o !== 'string' || !o.trim())) throw new Error('选项或正确答案不正确');
            write('tlanswers', answers.filter((a) => !(String(a.classroom) === String(params.p_classroom) && Number(a.q_no) === Number(params.p_q_no))));
            const endAt = Date.now() + seconds * 1000;
            Object.assign(game, { phase: 'ask', q_no: Number(params.p_q_no), card: String(params.p_card).trim().slice(0, 300),
              slots: slots.map((x) => ({ date: String(x.date || '').slice(0, 20), label: String(x.label || '').slice(0, 60) })),
              opts: opts.map((o) => o.trim().slice(0, 120)), note: name === 'ck_tl_pose' ? String(params.p_note || '').trim().slice(0, 400) : '', answer, end_at: new Date(endAt).toISOString(),
              q_red: 0, q_blue: 0, seen_at: nowIso(), updated_at: nowIso() });
            saveGame(game);
            return { q_no: game.q_no, end_at: endAt, now: Date.now() };
          }
          if (name === 'ck_tl_board') {
            teacherOnly();
            if (!game) return { status: 'none' };
            const list = qAnswers(game);
            const shown = game.phase === 'reveal' || game.phase === 'over';
            return { status: 'ok', phase: game.phase, q_no: game.q_no, sizes: sizes(game.teams), end_at: ms(game.end_at), now: Date.now(),
              red_n: list.filter((a) => a.team === 'red').length, blue_n: list.filter((a) => a.team === 'blue').length,
              red_ok: shown ? list.filter((a) => a.team === 'red' && a.ok).length : null, blue_ok: shown ? list.filter((a) => a.team === 'blue' && a.ok).length : null,
              score_red: game.score_red, score_blue: game.score_blue };
          }
          if (name === 'ck_tl_reveal') {
            teacherOnly();
            if (!game || game.q_no < 1) throw new Error('还没有出题');
            const list = qAnswers(game);
            const red = list.filter((a) => a.team === 'red' && a.ok).length;
            const blue = list.filter((a) => a.team === 'blue' && a.ok).length;
            if (game.phase === 'ask') {
              if (game.scored < game.q_no) { game.score_red += red > blue ? 1 : 0; game.score_blue += blue > red ? 1 : 0; game.scored = game.q_no; }
              Object.assign(game, { phase: 'reveal', q_red: red, q_blue: blue, end_at: new Date(Math.min(Date.now(), ms(game.end_at) || Date.now())).toISOString(), seen_at: nowIso(), updated_at: nowIso() });
              saveGame(game);
            }
            return { q_no: game.q_no, answer: game.answer, red_ok: game.q_red, blue_ok: game.q_blue, red_n: list.filter((a) => a.team === 'red').length,
              blue_n: list.filter((a) => a.team === 'blue').length, sizes: sizes(game.teams),
              win: game.q_red > game.q_blue ? 'red' : game.q_blue > game.q_red ? 'blue' : 'tie', score_red: game.score_red, score_blue: game.score_blue };
          }
          if (name === 'ck_tl_finish') {
            teacherOnly();
            if (!game) throw new Error('还没有分组');
            if (game.phase !== 'over') {
              const win = game.scored < 1 ? 'none' : game.score_red > game.score_blue ? 'red' : game.score_blue > game.score_red ? 'blue' : 'tie';
              const bonusKind = (game.kind || 'timeline') === 'timeline' ? 'timeline' : 'team';   // 2026-12-03：擂台、因果链、数据猜猜猜记 team
              let n = 0;
              if (win !== 'none') {
                const klass = read('classes').find((row) => String(row.id) === String(room && room.class_id));
                const roster = new Set(((klass && klass.roster) || []).map((person) => sidKey(person.sid)));
                const day = today();
                const bonus = read('bonus');
                const mine = (sid) => bonus.filter((row) => String(row.classroom) === String(game.classroom) && row.day === day && (row.kind === 'timeline' || row.kind === 'team') && row.sid === sid);
                Object.entries(game.teams).filter(([sid, side]) => (win === 'tie' || side === win) && roster.has(sid)).forEach(([sid]) => {
                  if (mine(sid).reduce((t, row) => t + (Number(row.points) || 0), 0) >= 5) return;   // 同一课堂同一天 timeline＋team 合起来最多 5
                  const old = bonus.find((row) => String(row.classroom) === String(game.classroom) && row.day === day && row.kind === bonusKind && row.sid === sid);
                  if (old) old.points = Math.min(old.points + TIMELINE.points, 5);
                  else bonus.push({ id: `${Date.now()}-tl${n}`, course: game.course, classroom: game.classroom, day, kind: bonusKind, sid, name: game.names[sid] || '', points: TIMELINE.points, created_at: nowIso() });
                  n += 1;
                });
                write('bonus', bonus);
                // 2026-12-11 阶段 391：这一局的结果记一行（投屏页 PK 区块下面显示“这堂课 PK 对决 · 获胜的同学”），同 cloudbase-pg 的 ck_pk_results
                const sz = sizes(game.teams);
                write('pkresults', read('pkresults').concat({ id: `${Date.now()}-pk`, course: game.course, classroom: game.classroom, day, gkey: game.gkey || '', kind: game.kind || 'timeline',
                  title: game.title || '', winner: win, score_red: game.score_red, score_blue: game.score_blue, size_red: sz.red, size_blue: sz.blue,
                  people: Object.entries(game.teams).filter(([, side]) => win === 'tie' || side === win).map(([sid, side]) => ({ sid, name: game.names[sid] || '', team: side }))
                    .sort((a, b) => a.team.localeCompare(b.team) || a.name.localeCompare(b.name, 'zh-CN')),
                  created_at: nowIso() }));
              }
              Object.assign(game, { phase: 'over', winner: win, awarded: n, end_at: null, seen_at: nowIso(), updated_at: nowIso() });
              saveGame(game);
            }
            return { winner: game.winner, awarded: game.awarded, score_red: game.score_red, score_blue: game.score_blue, sizes: sizes(game.teams), kind: game.kind || 'timeline' };
          }
          if (name === 'ck_tl_game') {
            teacherOnly();
            if (params.p_action === 'beat') { if (game) { game.seen_at = nowIso(); saveGame(game); } }
            else if (params.p_action === 'end') { write('tlanswers', answers.filter((a) => String(a.classroom) !== String(params.p_classroom))); saveGame(null); }
            else throw new Error(`不认识的操作：${params.p_action}`);
            return { status: 'ok', now: Date.now() };
          }
          const me = myCheckin(await this.ensureAnonymous(), params.p_classroom);
          if (!me) return { status: 'login' };
          const sid = sidKey(me.sid);
          if (name === 'ck_tl_live') {
            if (!game || Date.now() - ms(game.seen_at) > 150000) return { status: 'none', now: Date.now() };
            const team = joinTeam(game, sid, me.name);
            const mine = game.q_no > 0 ? qAnswers(game).find((a) => a.sid === sid) : null;
            const shown = game.phase === 'reveal' || game.phase === 'over';
            return { status: 'open', kind: game.kind || 'timeline', phase: game.phase, title: game.title, team, sizes: sizes(game.teams), q_no: game.q_no, q_total: game.q_total, card: game.card, slots: game.slots,
              opts: game.opts || [], end_at: ms(game.end_at), now: Date.now(), mine: mine ? mine.slot : null, ok: shown && mine ? mine.ok : null,
              answer: shown ? game.answer : null, note: shown ? (game.note || '') : null, red_ok: shown ? game.q_red : null, blue_ok: shown ? game.q_blue : null,
              score_red: game.score_red, score_blue: game.score_blue, winner: game.winner, awarded: game.phase === 'over' ? game.awarded : null };
          }
          if (name === 'ck_tl_answer') {
            if (!game || game.phase !== 'ask' || Number(game.q_no) !== Number(params.p_q_no)) return { status: 'closed' };
            if (Date.now() > ms(game.end_at) + 600) return { status: 'late', end_at: ms(game.end_at), now: Date.now() };
            const slot = Number(params.p_slot);
            const max = (game.kind || 'timeline') === 'timeline' ? game.slots.length : (game.opts || []).length - 1;   // 时间轴选位置 0..卡数，其余选第几个选项
            if (!(slot >= 0 && slot <= max)) return { status: 'bad' };
            const team = game.teams[sid] || joinTeam(game, sid, me.name);
            if (!team) return { status: 'closed' };
            const rest = read('tlanswers').filter((a) => !(String(a.classroom) === String(params.p_classroom) && Number(a.q_no) === Number(game.q_no) && a.sid === sid));
            write('tlanswers', rest.concat({ classroom: game.classroom, q_no: game.q_no, sid, team, slot, ok: slot === Number(game.answer), created_at: nowIso() }));
            return { status: 'ok', slot, team };
          }
          throw new Error(`未知的后台函数：${name}`);
        }
        // 本人境界、祭出法宝（学生调用，须放在 teacherOnly 之前）
        if (name === 'ck_my_realm' || name === 'ck_send_gift' || name === 'ck_my_gifts') {
          const uid = await this.ensureAnonymous();
          const key = (sid) => String(sid == null ? '' : sid).replace(/\s+/g, '').toUpperCase();
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const me = myCheckin(uid, params.p_classroom);
          const realm = room && me && read('realms').find((row) => row.course === room.course && Number(row.class_id) === (Number(room.class_id) || 0)
            && row.sid === key(me.sid));
          if (name === 'ck_my_realm') {
            const klass = room ? read('classes').find((row) => String(row.id) === String(room.class_id)) : null;
            const profile = isRealm2027(klass && klass.created_at) ? '2027' : 'legacy';
            return realm ? [{ realm: realm.realm, stage: realm.stage, ratio: realm.max_points ? realm.points / realm.max_points : 0, updated_at: realm.updated_at, profile }] : [];
          }
          const uses = read('giftuses');
          const mine = (row) => room && me && row.course === room.course && Number(row.class_id) === (Number(room.class_id) || 0) && row.sid === key(me.sid);
          if (name === 'ck_my_gifts') return uses.filter(mine).map((row) => row.gift).sort();
          const gift = GIFTS.find((item) => item.id === params.p_gift);
          if (!gift) throw new Error('没有这件法宝');
          if (!room || !room.is_current || !room.submissions_open || room.danmaku === 'off') throw Object.assign(new Error('老师未开放弹幕'), { code: '42501' });
          if (!me) throw Object.assign(new Error('请回首页重新登录'), { code: '42501' });
          if (!realm || realm.realm < gift.level) throw Object.assign(new Error('境界不够，还不能祭出这件法宝'), { code: '42501' });
          if (uses.some((row) => mine(row) && row.gift === gift.id)) throw Object.assign(new Error('这件法宝已经祭出过了，每件只能祭出一次'), { code: '42501' });
          const rows = read('danmaku');
          if (rows.some((row) => String(row.classroom) === String(room.id) && row.gift && key(row.sid) === key(me.sid) && isoDay(row.ts) === today())) {
            throw Object.assign(new Error('每次课只能祭出一件法宝'), { code: '42501' });
          }
          rows.push({ id: Math.random().toString(36).slice(2), owner: uid, course: room.course, classroom: room.id, name: me.name, sid: me.sid,
            text: gift.name, status: 'shown', gift: gift.id, ts: Date.now() });
          write('danmaku', rows);
          uses.push({ course: room.course, class_id: Number(room.class_id) || 0, sid: key(me.sid), gift: gift.id, classroom: room.id, used_at: new Date().toISOString() });
          write('giftuses', uses);
          return true;
        }
        // 课后心得（2026-11-26，规则同 cloudbase-pg-20261126-学习心得.sql 的 ck_reflect_save / ck_reflect_mine）：
        //   每人每课堂每个案例一份（case_no 两位数字），pick＝印象最深的条目，marks＝{条目: 2 掌握了 / 1 基本懂 / 0 还没懂}，text 最多 1000 字；可以改了再保存
        //   2026-12-17 起写了心得（③ 至少 REFLECT.min 个字）第一次交上加 REFLECT.points 修为，每堂课一次（规则同 cloudbase-pg-20261217-课后心得与猜谜.sql）：
        //   bonus 没有（null）＝上线以前交的，不补；0＝上线以后交的、还没加；加过以后记下加了多少
        if (name === 'ck_reflect_save' || name === 'ck_reflect_mine') {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          if (!me) return { status: 'login' };
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const caseNo = String(params.p_case || '');
          if (!room || !/^\d{2}$/.test(caseNo)) throw new Error('课堂或案例编号不正确');
          const rows = read('reflections');
          const mine = rows.find((r) => String(r.classroom) === String(room.id) && r.sid === sidKey(me.sid) && r.case_no === caseNo);
          const awarded = () => read('bonus').some((b) => String(b.classroom) === String(room.id) && b.kind === 'reflect' && b.sid === sidKey(me.sid));
          const taken = () => rows.some((r) => String(r.classroom) === String(room.id) && r.sid === sidKey(me.sid) && r.bonus > 0);   // 这堂课加过（老师删掉加分以后也不再加）
          if (name === 'ck_reflect_mine') {
            const bonus = awarded() ? 'got' : taken() ? 'gone' : mine && mine.bonus !== 0 ? 'none' : 'can';
            return mine ? { status: 'ok', pick: mine.pick, marks: mine.marks, text: mine.body, at: mine.updated_at, bonus } : { status: 'none', bonus };
          }
          const pick = params.p_pick == null || params.p_pick === '' ? null : String(params.p_pick);
          const marks = params.p_marks && typeof params.p_marks === 'object' && !Array.isArray(params.p_marks) ? params.p_marks : {};
          const text = String(params.p_text == null ? '' : params.p_text).trim();
          if (pick === null || !/^[a-z]{1,2}\d{1,2}$/.test(pick)) throw new Error('请先选出印象最深的一项');
          if (!Object.keys(marks).length || Object.keys(marks).length > 12 || Object.entries(marks).some(([k, v]) => !/^[a-z]{1,2}\d{1,2}$/.test(k) || ![0, 1, 2].includes(v))) throw new Error('请先完成每一项掌握情况的选择');
          if (Array.from(text).length > 1000) throw new Error('心得最多 1000 字');
          const solid = text.replace(/^(【[^】]{1,12}】\s*)+/, '').replace(/[\s!-\/:-@\[-`{-~\u00a1-\u00bf\u2000-\u2bff\u3000-\u303f\ufe10-\ufe6f\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65\uffe0-\uffee\u{1f000}-\u{1faff}]/gu, '');   // 同 ck_dm_meaningful
          if (!Array.from(solid).length) throw new Error('请填写心得感悟后再递交');
          const now = new Date().toISOString();
          const row = mine || { id: nextId(rows), course: room.course, class_id: Number(room.class_id) || null, classroom: room.id, unit: room.chapter, case_no: caseNo,
            sid: sidKey(me.sid), name: me.name, created_at: now, bonus: 0 };
          Object.assign(row, { pick, marks, body: text, updated_at: now });
          let add = 0;
          if (row.bonus === 0 && !awarded() && !taken() && Array.from(solid).length >= REFLECT.min) {
            add = REFLECT.points;
            row.bonus = add;
            const bonus = read('bonus');
            bonus.push({ id: `${Date.now()}-reflect`, course: room.course, classroom: room.id, day: today(), kind: 'reflect', sid: sidKey(me.sid), name: me.name, points: add, created_at: now });
            write('bonus', bonus);
          }
          write('reflections', mine ? rows : rows.concat([row]));
          return { status: 'ok', at: now, bonus: add };
        }
        // 题目解答（规则同 cloudbase-pg.sql 的 ck_my_explain：境界达到筑基、本人已在这个课堂递交这道题）
        if (name === 'ck_my_explain') {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          const resolveExplainUnit = (rm, bank) => {
            if (!rm) return '';
            const kl = read('classes').find((c) => String(c.id) === String(rm.class_id));
            const u27 = `${rm.chapter}-2027`;
            return (kl && isRealm2027(kl.created_at) && bank.some((e) => e.course === rm.course && e.unit === u27)) ? u27 : rm.chapter;
          };
          // 学生版测试页里的教师账号：不查境界和递交；放没放开和学生一样看（2026-11-27，规则同 cloudbase-pg.sql）
          if (!me && localStorage.getItem(prefix + 'teacher')) {
            const at = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
            const bank = read('explainbank');
            const targetUnit = resolveExplainUnit(at, bank);
            const hit = at && bank.find((e) => e.course === at.course && e.unit === targetUnit && e.key === params.p_key);
            if (!hit) return { status: 'none' };
            const { need: skipNeed, ...openBody } = hit.body || {};
            const shown = itemRevealed(params.p_classroom, params.p_key)
              || (Array.isArray(skipNeed) && skipNeed.every((key) => itemRevealed(params.p_classroom, key)));
            return shown ? { status: 'ok', body: openBody } : { status: 'wait' };
          }
          if (!me) return { status: 'login' };
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const sid = sidKey(me.sid);
          const bank = read('explainbank');
          const targetUnit = resolveExplainUnit(room, bank);
          const row = bank.find((e) => e.course === room.course && e.unit === targetUnit && e.key === params.p_key);
          // 2026-11-20：解答标了 open 的（四步解析）不看境界；标了 need 的要这一组题全部递交才给
          if (!(row && row.body && row.body.open) && room.course !== 'fin-default') {
            const realm = read('realms').find((item) => item.course === room.course && Number(item.class_id) === (Number(room.class_id) || 0) && item.sid === sid);
            if (!realm || Number(realm.realm) < 1) return { status: 'locked', realm: realm ? Number(realm.realm) : 0, need: 1 };
          }
          if (!row) return { status: 'none' };
          const mine = (doc) => String(doc.classroom) === String(params.p_classroom) && sidKey(doc.sid) === sid;
          const submitted = (key, loose) => {
            const [no, item = ''] = String(key).split(':');
            return read('homework').some((h) => mine(h) && Object.prototype.hasOwnProperty.call(h.payload || {}, key))
              || (item && read('choices').some((c) => mine(c) && c.case === no && (c.item === item || (loose && item === 'match' && /^match-/.test(c.item)))))
              || (item && read('answers').some((a) => mine(a) && a.case === no && a.item === item));
          };
          // 2026-11-26：老师核对过这道题（或已发布答案、本班已上后面的课）以后才给，否则 wait
          const open = (key) => itemRevealed(params.p_classroom, key);
          if (Array.isArray(row.body.need)) {
            if (!row.body.need.every((key) => submitted(key, false))) return { status: 'todo' };
            if (!(open(params.p_key) || row.body.need.every(open))) return { status: 'wait' };
            const { need: skip, ...rest } = row.body;
            return { status: 'ok', body: rest };
          }
          if (!submitted(params.p_key, true)) return { status: 'todo' };
          return open(params.p_key) ? { status: 'ok', body: row.body } : { status: 'wait' };
        }
        // 修炼场（规则同 cloudbase-pg.sql 的 ck_practice_home / items / answer / essay）
        if (/^ck_practice_(home|items|answer|essay)$/.test(name)) {
          const uid = await this.ensureAnonymous();
          // 学生版测试页里的教师账号＝王不凡（规则同 cloudbase-pg.sql 的 ck_practice_me）
          const me = myCheckin(uid, params.p_classroom)
            || (localStorage.getItem(prefix + 'teacher') && read('classrooms').some((row) => String(row.id) === String(params.p_classroom)) ? { sid: 'WBF0001', name: '王不凡' } : null);
          if (!me) return { status: 'login' };
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const sid = sidKey(me.sid);
          const day = today();
          const bank = read('practicebank').filter((row) => row.course === room.course);
          const TEXT = ['essay', 'recall', 'feynman'];   // 写作类（申论、课后自修的主动回忆和讲给别人听）
          const SELF = ['recall', 'feynman', 'review'];   // 课后自修：在案例页作答，不进修炼场的列表
          const isFeyn = (b) => (b.body || {}).method === 'feynman';   // 费曼学习法专用题：只在 p_mode 'feynman' 里出
          const log = read('practice').filter((row) => row.course === room.course && row.sid === sid);
          const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
          const checked = new Set(read('checkins').map((row) => String(row.classroom)));
          const opensOf = (unit, delay = PRACTICE.delay) => {
            const days = read('classrooms').filter((row) => row.course === room.course && String(row.class_id || 0) === String(room.class_id || 0) && row.chapter === unit
              && (row.is_current || checked.has(String(row.id))))
              .map((row) => isoDay(Date.parse(row.created_at))).sort();
            return days.length ? addDays(days[0], delay) : null;
          };
          const isOpen = (unit, delay) => { const opens = opensOf(unit, delay); return Boolean(opens) && opens <= day; };
          const { gap, most } = PRACTICE;
          const stat = (unit, item) => {
            const rows = log.filter((l) => l.unit === unit && l.item === item);
            const earns = rows.filter((l) => l.points > 0);
            const lastEarn = earns.reduce((m, l) => (l.day > m ? l.day : m), '');
            const today = rows.some((l) => l.day === day);
            const times = earns.length;
            // again：得过一次、已隔够 gap 天、今天还没做过——现在答对可再得一次（规则同 cloudbase-pg.sql）
            const again = times > 0 && times < most && addDays(lastEarn, gap) <= day && !today;
            const wait = times > 0 && times < most && !again ? Math.max(0, Math.round((Date.parse(addDays(lastEarn, gap)) - Date.parse(day)) / 864e5)) : 0;
            return { earned: times > 0, times, again, wait, lastEarn, today, tried: rows.length > 0, last: rows.reduce((m, l) => (l.day > m ? l.day : m), '') };
          };
          const have = log.filter((l) => l.day === day).reduce((sum, l) => sum + l.points, 0);
          if (name === 'ck_practice_home') {
            const units = [...new Set(bank.map((b) => b.unit))].map((unit) => {
              const rows = bank.filter((b) => b.unit === unit && !SELF.includes(b.kind));
              if (!rows.length) return null;   // 只有课后自修题的单元不进修炼场列表（2026-11-24 修：以前本机模拟后台遇到这种单元首页出错）
              const tried = rows.map((b) => ({ b, s: stat(unit, b.item) })).filter((x) => x.s.tried);
              const opens = opensOf(unit);
              const plain = rows.filter((b) => !isFeyn(b));
              return { unit, title: rows[0].title, order: rows[0].ord, n: plain.length, fn: rows.length - plain.length, essays: rows.filter((b) => b.kind === 'essay').length, opens, open: Boolean(opens) && opens <= day,
                earned: tried.filter((x) => x.s.earned && !isFeyn(x.b)).length, firm: tried.filter((x) => x.s.times >= most && !isFeyn(x.b)).length,
                fe: tried.filter((x) => x.s.earned && isFeyn(x.b)).length, ffirm: tried.filter((x) => x.s.times >= most && isFeyn(x.b)).length,
                tried: tried.filter((x) => !isFeyn(x.b)).length, due: tried.filter((x) => x.b.kind !== 'essay' && ((!x.s.earned && x.s.last < day) || x.s.again)).length };
            }).filter(Boolean).sort((a, b) => a.order - b.order);
            return { status: 'ok', course: room.course, cap: PRACTICE.of(room.course).cap, delay: PRACTICE.delay, gap, most, date: day, today: have, total: log.reduce((sum, l) => sum + l.points, 0), units };
          }
          if (name === 'ck_practice_items') {
            const mode = params.p_mode;
            const open = new Set(bank.map((b) => b.unit).filter((unit) => isOpen(unit)));
            if (!mode || (!['review', 'mix', 'feynman', 'write'].includes(mode) && !open.has(mode))) return { status: 'closed' };
            let rows = bank.filter((b) => open.has(b.unit) && !SELF.includes(b.kind)).map((b) => ({ b, s: stat(b.unit, b.item) }));
            const rank = (s) => (!s.earned ? 0 : s.again ? 1 : 2);   // 没得过的在前，到期巩固的其次
            if (mode === 'review') rows = rows.filter((x) => x.b.kind !== 'essay' && ((!x.s.earned && x.s.tried && x.s.last < day) || x.s.again)).slice(0, 40);
            else if (mode === 'mix' || mode === 'feynman') rows = rows.filter((x) => x.b.kind !== 'essay' && isFeyn(x.b) === (mode === 'feynman'))
              .map((x) => ({ ...x, r: Math.random() })).sort((a, b) => (rank(a.s) - rank(b.s)) || (a.r - b.r)).slice(0, 12);
            else if (mode === 'write') rows = rows.filter((x) => x.b.kind === 'essay' || x.b.kind === 'transfer');
            else rows = rows.filter((x) => x.b.unit === mode && !isFeyn(x.b));
            return { status: 'ok', mode, items: rows.map(({ b, s }) => ({ unit: b.unit, item: b.item, title: b.title, kind: b.kind, body: b.body, points: b.points,
              earned: s.earned, times: s.times, most, again: s.again, wait: s.wait, today: s.today, tried: s.tried })) };
          }
          const essay = name === 'ck_practice_essay';
          const row = bank.find((b) => b.unit === params.p_unit && b.item === params.p_item);
          if (!row || TEXT.includes(row.kind) !== essay) return { status: 'missing' };
          if (!isOpen(row.unit, row.delay == null ? PRACTICE.delay : row.delay)) return { status: 'closed' };
          if (essay) {
            const length = String(params.p_text || '').replace(/\s/g, '').length;
            const min = Number(row.answer.min) || PRACTICE.essayMin;
            if (length < min) return { status: 'short', min, length };
          }
          if (log.filter((l) => l.day === day).length >= 400) return { status: 'busy' };
          const s = stat(row.unit, row.item);
          const correct = essay || row.answer.ok.some((value) => JSON.stringify(value) === JSON.stringify(params.p_answer));
          let points = 0;
          let reason = null;
          let wait = 0;
          const limit = essay || row.kind === 'review' ? 1 : most;   // 课后自修只算一次
          const klassF = read('classes').find((c) => String(c.id) === String(room.class_id));
          const fMs = klassF && klassF.realm_frozen_at ? Date.parse(klassF.realm_frozen_at) : NaN;
          const frozenNow = Number.isFinite(fMs) && Date.now() >= fMs;
          if (correct && frozenNow) reason = 'frozen';
          else if (correct && s.times >= limit) reason = 'earned';
          else if (correct && s.times > 0 && addDays(s.lastEarn, gap) > day) { reason = 'wait'; wait = s.wait; }
          else if (correct && !essay && s.today) reason = 'today';
          else if (correct) { points = Math.max(0, Math.min(row.points, PRACTICE.of(room.course).cap - have)); if (!points) reason = 'cap'; }
          const all = read('practice');
          all.push({ id: nextId(all), course: room.course, class_id: room.class_id, sid, name: me.name, unit: row.unit, item: row.item, day,
            answer: essay ? { text: String(params.p_text).slice(0, 6000) } : params.p_answer, correct, points, created_at: new Date().toISOString() });
          write('practice', all);
          if (!essay && row.kind === 'review') return { status: 'ok' };   // 课后自修（出门测、温故）不给答案和对错（2026-10-28，同 ck_practice_answer）
          return essay ? { status: 'ok', reveal: row.reveal, points, reason, today: have + points, cap: PRACTICE.of(room.course).cap }
            : { status: 'ok', correct, answer: row.answer.ok, reveal: row.reveal, points, reason, wait, times: s.times + (points > 0 ? 1 : 0), most: limit, today: have + points, cap: PRACTICE.of(room.course).cap };
        }
        // 期中考查递交截止时间（学生页读取）、已递交人数比例：学生可调，放在 teacherOnly 之前（2026-11-12 修正模拟后台：截止时间原来放在后面，学生读不到）
        if (name === 'ck_room_deadline') {
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          return room ? room.deadline || null : null;
        }
        // 期中考查作业已递交人数比例（规则同 cloudbase-pg.sql 的 ck_exam_progress，2026-11-12）
        if (name === 'ck_exam_progress') {
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room || !/^exam\d{2}$/.test(room.chapter)) return { status: 'none' };
          if (!myCheckin(await this.ensureAnonymous(), room.id) && !localStorage.getItem(prefix + 'teacher')) return { status: 'login' };
          const klass = read('classes').find((row) => String(row.id) === String(room.class_id));
          const roster = [...new Set(((klass && klass.roster) || []).map((person) => sidKey(person.sid)).filter(Boolean))];
          const sent = new Set(read('homework').filter((doc) => String(doc.classroom) === String(room.id) && doc.payload && doc.payload.exam !== undefined).map((doc) => sidKey(doc.sid)));
          return { status: 'ok', done: roster.filter((key) => sent.has(key)).length, total: roster.length };
        }
        // 学生打开章节页时取“建议被采纳”的通知（本班各课堂），取过即记为已通知
        if (name === 'ck_my_notices') {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          if (!me) return { status: 'login', adopt: 0, build: 0, chat: 0 };
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const authors = read('fbauthors');
          let adopt = 0;
          let build = 0;   // 其中课程共建被采纳加的（2026-11-23）
          let chat = 0;    // 其中纯唠嗑被点赞加的（2026-11-26）
          authors.forEach((row) => {
            if (row.course === room.course && String(row.class_id) === String(room.class_id) && row.sid === sidKey(me.sid) && row.points > row.notified) {
              adopt += row.points - row.notified;
              if (row.kind === 'build') build += row.points - row.notified;
              if (row.kind === 'chat') chat += row.points - row.notified;
              row.notified = row.points;
            }
          });
          write('fbauthors', authors);
          return { status: 'ok', adopt, build, chat };
        }
        if (['ck_my_feedback_threads', 'ck_my_feedback_history', 'ck_answer_feedback', 'ck_seen_feedback_replies'].includes(name)) {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          if (!me) return name === 'ck_my_feedback_threads' ? { status: 'login', threads: [] } : name === 'ck_my_feedback_history' ? { status: 'login', items: [] } : { status: 'login' };
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const mine = new Set(read('fbauthors').filter((row) => row.course === room.course && String(row.class_id) === String(room.class_id) && row.sid === sidKey(me.sid))
            .map((row) => String(row.feedback_id)));
          const replies = read('fbreplies');
          if (name === 'ck_my_feedback_threads') {
            const threads = read('feedback').filter((f) => mine.has(String(f.id)) && replies.some((r) => String(r.feedback_id) === String(f.id) && r.by_teacher && !r.seen_at))
              .map((f) => ({ id: f.id, case_no: f.case_no, created_on: f.created_on, created_at: f.created_at || null, text: f.text, kind: f.kind || '',
                replies: replies.filter((r) => String(r.feedback_id) === String(f.id)).map((r) => ({ id: r.id, by_teacher: r.by_teacher, text: r.text, created_at: r.created_at, seen: Boolean(r.seen_at) })) }));
            return { status: 'ok', threads };
          }
          // 建议箱里“我提过的建议”（2026-11-23 晚）：本人在本班提过的全部建议，新的在前，带双方的回复和老师点赞（规则同 cloudbase-pg.sql）
          if (name === 'ck_my_feedback_history') {
            const items = read('feedback').filter((f) => mine.has(String(f.id))).sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 60)
              .map((f) => ({ id: f.id, case_no: f.case_no, created_on: f.created_on, created_at: f.created_at || null, text: f.text, kind: f.kind || '', adopted: Number(f.adopted) || 0,
                replies: replies.filter((r) => String(r.feedback_id) === String(f.id)).map((r) => ({ id: r.id, by_teacher: r.by_teacher, text: r.text, created_at: r.created_at, seen: Boolean(r.seen_at) })) }));
            return { status: 'ok', items };
          }
          if (name === 'ck_answer_feedback') {
            if (!mine.has(String(params.p_id))) throw new Error('只能回复自己的建议');
            const text = String(params.p_text || '').trim();
            if (!text || text.length > 500) throw new Error('回复请写 1—500 字');
            const row = { id: Date.now(), feedback_id: params.p_id, by_teacher: false, text, created_at: new Date().toISOString(), seen_at: null };
            replies.push(row);
            write('fbreplies', replies);
            return { status: 'ok', reply: { id: row.id, by_teacher: false, text, created_at: row.created_at, seen: false } };
          }
          const ids = new Set((params.p_ids || []).map(String));
          let seen = 0;
          replies.forEach((r) => { if (ids.has(String(r.feedback_id)) && mine.has(String(r.feedback_id)) && r.by_teacher && !r.seen_at) { r.seen_at = new Date().toISOString(); seen += 1; } });
          write('fbreplies', replies);
          return { status: 'ok', seen };
        }
        // 匿名建议：只核对进过这个课堂，存下的行里没有提交者（学生函数，放在下面的 teacherOnly() 之前，2026-11-23 挪到这里）
        if (name === 'ck_submit_feedback') {
          const uid = await this.ensureAnonymous();
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const me = room && myCheckin(uid, params.p_classroom);
          if (!me) {
            throw Object.assign(new Error('进入课堂后才能提交建议'), { code: '42501' });
          }
          const text = String(params.p_text || '').trim();
          const kind = String(params.p_kind || '');   // 2026-11-23 标签：build 课程共建、ask 课程疑问；''＝旧页面没带（规则同 cloudbase-pg.sql）
          if (!['', 'build', 'ask', 'chat'].includes(kind)) throw new Error('请先选标签：课程共建、课程疑问或纯唠嗑');   // 2026-11-26 加 chat 纯唠嗑
          if (!/^\d{2}$/.test(String(params.p_case || '')) || text.length < 2 || text.length > 500) throw new Error('建议请写 2—500 字');
          const rows = read('feedback');
          const id = Math.max(0, ...rows.map((row) => Number(row.id) || 0)) + 1;
          rows.push({ id, course: room.course, classroom: room.id, unit: room.chapter, case_no: params.p_case, text, kind, created_on: today(), created_at: new Date().toISOString(), adopted: 0, adopted_at: null, marked_at: null });
          write('feedback', rows);
          // 2026-11-05：另记提交者（老师读不到；只用于采纳后给作者加修为、通知作者）
          const authors = read('fbauthors');
          authors.push({ feedback_id: id, course: room.course, class_id: room.class_id, classroom: room.id, sid: sidKey(me.sid), name: me.name, created_on: today(), points: 0, notified: 0, kind });
          write('fbauthors', authors);
          // 每个课堂第一次提交 10 字以上加修为（只记提交过，不记是哪一条）
          const bonus = read('bonus');
          if (!FEEDBACK.points || text.length < FEEDBACK.min || bonus.some((row) => String(row.classroom) === String(room.id) && row.kind === 'feedback' && row.sid === sidKey(me.sid))) return false;   // 2026-11-24 起递交不再加修为（同后台）
          bonus.push({ id: `${Date.now()}-fb`, course: room.course, classroom: room.id, day: today(), kind: 'feedback', sid: sidKey(me.sid), name: me.name, points: FEEDBACK.points, created_at: new Date().toISOString() });
          write('bonus', bonus);
          return true;
        }
        // 2026-12-19 阶段 414：习经出题／答题攻防战（规则同 cloudbase-pg-20261219-出题攻防战.sql）
        if (/^ck_qb_/.test(name)) {
          const uid = await this.ensureAnonymous();
          const isTeacher = Boolean(localStorage.getItem(prefix + 'teacher'));
          const rooms = read('classrooms');
          const games = read('qbgames');
          const questions = read('qbquestions');
          const answers = read('qbanswers');
          const flags = read('qbflags');
          const votes = read('qbvotes');
          const focusLogs = read('qbfocus');
          const hashInt = (s) => {
            let h = 2166136261;
            for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
            return h >>> 0;
          };
          const optOrder = (seed) => [0, 1, 2, 3].sort((a, b) => hashInt(`${seed}:${a}`) - hashInt(`${seed}:${b}`));
          const ensureGame = (rid) => {
            const room = rooms.find((r) => String(r.id) === String(rid));
            if (!room || room.course !== 'xjp-economy' || !/^qb\d{2}$/.test(String(room.chapter || ''))) return null;
            let g = games.find((x) => String(x.classroom) === String(rid));
            if (!g) {
              g = {
                classroom: Number(rid), course: room.course, class_id: room.class_id || null,
                phase: 'lobby', points_per_q: 5, flag_threshold: 3, topic_note: '', allowed_chapters: [],
                stage_ends_at: null, stage_plan: { lobby: 8, authoring: 22, answering: 20, voting: 6, revealed: 16 },
                teams: {}, names: {}, result: {}, award_log: {},
                grouped_at: null, authoring_at: null, answering_at: null, voting_at: null, revealed_at: null,
                created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
              };
              games.push(g);
              write('qbgames', games);
            }
            return { room, g };
          };
          const joinTeam = (g, sid, sname) => {
            const k = sidKey(sid);
            if (!k) return null;
            if (g.teams[k]) return g.teams[k];
            if (!g.grouped_at && g.phase === 'lobby') return null;
            const vals = Object.values(g.teams);
            const na = vals.filter((v) => v === 'a').length;
            const nb = vals.filter((v) => v === 'b').length;
            const t = na < nb ? 'a' : nb < na ? 'b' : (Math.random() < 0.5 ? 'a' : 'b');
            g.teams[k] = t;
            g.names[k] = String(sname || k).slice(0, 40);
            g.updated_at = new Date().toISOString();
            write('qbgames', games);
            return t;
          };
          const recalc = (rid) => {
            const pair = ensureGame(rid);
            if (!pair) return {};
            const { g } = pair;
            const pts = Number(g.points_per_q) || 5;
            const rqs = questions.filter((q) => String(q.classroom) === String(rid));
            const activeA = rqs.filter((q) => q.team === 'a' && q.status === 'active');
            const activeB = rqs.filter((q) => q.team === 'b' && q.status === 'active');
            const rans = answers.filter((a) => String(a.classroom) === String(rid));
            rans.forEach((a) => {
              const oppAct = a.team === 'a' ? activeB : activeA;
              const tot = oppAct.length;
              let cor = 0;
              oppAct.forEach((q) => {
                const pick = a.answers && a.answers[String(q.id)];
                if (pick != null && Number(pick) === Number(q.answer)) cor += 1;
              });
              a.active_total = tot;
              a.correct_count = cor;
              a.raw_score = Math.round(cor * pts * 10) / 10;
              a.pct_score = tot > 0 ? Math.round((cor * 1000) / tot) / 10 : null;
            });
            write('qbanswers', answers);
            const subA = rans.filter((a) => a.team === 'a' && a.active_total > 0);
            const subB = rans.filter((a) => a.team === 'b' && a.active_total > 0);
            const avg = (arr, k) => (arr.length ? Math.round((arr.reduce((s, x) => s + Number(x[k]), 0) / arr.length) * 10) / 10 : null);
            const avgPctA = avg(subA, 'pct_score');
            const avgPctB = avg(subB, 'pct_score');
            const avgRawA = avg(subA, 'raw_score');
            const avgRawB = avg(subB, 'raw_score');
            let winner = 'none';
            if (avgPctA != null && avgPctB != null) {
              winner = avgPctB < avgPctA ? 'a' : avgPctA < avgPctB ? 'b' : 'tie';
            }
            const qstats = {};
            rqs.forEach((q) => {
              const oppSub = rans.filter((a) => a.team !== q.team && a.answers && a.answers[String(q.id)] != null);
              const dist = [0, 0, 0, 0];
              let rightN = 0;
              oppSub.forEach((a) => {
                const c = Number(a.answers[String(q.id)]);
                if (c >= 0 && c <= 3) { dist[c] += 1; if (c === Number(q.answer)) rightN += 1; }
              });
              const n = oppSub.length;
              qstats[String(q.id)] = {
                answered: n, right: rightN, wrong: Math.max(0, n - rightN),
                accuracy: n > 0 ? Math.round((rightN * 1000) / n) / 10 : null,
                dist,
              };
            });
            const topAuthors = rqs.filter((q) => q.status === 'active' && qstats[String(q.id)].answered > 0)
              .map((q) => ({ ...q, ...qstats[String(q.id)] }))
              .sort((x, y) => y.wrong - x.wrong || x.accuracy - y.accuracy || y.answered - x.answered || Number(x.id) - Number(y.id))
              .slice(0, 5)
              .map((q) => ({ id: q.id, author_sid: q.author_sid, author_name: q.author_name, team: q.team, chapter: q.chapter,
                stem: q.stem, options: q.options, answer: q.answer, explain: q.explain, ai_note: q.ai_note,
                answered: q.answered, right: q.right, wrong: q.wrong, accuracy: q.accuracy, dist: q.dist }));
            const mvpCand = topAuthors[0] && topAuthors[0].wrong > 0 ? topAuthors[0] : null;
            const mvpAuthor = mvpCand ? {
              id: mvpCand.id, author_sid: mvpCand.author_sid, author_name: mvpCand.author_name, team: mvpCand.team,
              chapter: mvpCand.chapter, stem: mvpCand.stem, wrong: mvpCand.wrong, answered: mvpCand.answered, accuracy: mvpCand.accuracy,
            } : null;
            const topSolvers = rans.filter((a) => a.active_total > 0 && a.pct_score != null)
              .sort((x, y) => y.pct_score - x.pct_score || y.correct_count - x.correct_count || String(x.submitted_at).localeCompare(String(y.submitted_at)))
              .slice(0, 5)
              .map((a) => ({ sid: a.sid, name: a.name, team: a.team, correct: a.correct_count, total: a.active_total, raw: a.raw_score, pct: a.pct_score, submitted_at: a.submitted_at }));
            g.result = {
              points_per_q: pts,
              active_a: activeA.length, active_b: activeB.length,
              pending_count: rqs.filter((q) => q.status === 'pending').length,
              void_count: rqs.filter((q) => q.status === 'void').length,
              returned_count: rqs.filter((q) => q.status === 'returned').length,
              submitted_a: subA.length, submitted_b: subB.length,
              avg_pct_a: avgPctA, avg_pct_b: avgPctB, avg_raw_a: avgRawA, avg_raw_b: avgRawB,
              max_raw_a: activeB.length * pts, max_raw_b: activeA.length * pts,
              winner, qstats, mvp_author: mvpAuthor, top_authors: topAuthors, top_solvers: topSolvers, recalc_at: new Date().toISOString(),
            };
            g.updated_at = new Date().toISOString();
            write('qbgames', games);
            return g.result;
          };

          const runQbAward = (classroomId, customWinPts, customMvpPts) => {
            const pair = ensureGame(classroomId);
            if (!pair) throw new Error('不是攻防战作业课堂');
            const { room, g } = pair;
            const result = recalc(room.id);
            if (g.phase !== 'revealed') return { status: 'not_revealed', message: '请先揭晓结果后再发放修为' };
            const klass = read('classes').find((k) => String(k.id) === String(room.class_id));
            if (klass && klass.realm_frozen_at && Date.now() >= Date.parse(klass.realm_frozen_at)) {
              return { status: 'frozen', message: '本班修为已暂停增长并封榜结算，不再发放新修为' };
            }
            const prevLog = g.award_log || {};
            const winPts = Math.max(0, Math.min(200, Number(customWinPts != null ? customWinPts : (prevLog.win_pts != null ? prevLog.win_pts : 50))));
            const mvpPts = Math.max(0, Math.min(300, Number(customMvpPts != null ? customMvpPts : (prevLog.mvp_pts != null ? prevLog.mvp_pts : 100))));
            const rosterMap = new Map(((klass && klass.roster) || []).map((p) => [sidKey(p.sid), p.name || p.sid]));
            const cks = read('checkins').filter((c) => String(c.classroom) === String(room.id));
            const auditorSet = new Set(cks.filter((c) => c.auditor).map((c) => sidKey(c.sid)));
            const checkinNameMap = new Map(cks.filter((c) => !c.auditor).map((c) => [sidKey(c.sid), c.name || c.sid]));
            const nameOfSid = (s) => (g.names && g.names[s]) || rosterMap.get(s) || checkinNameMap.get(s) || s;
            const acc = new Map();
            const addPts = (rawSid, pts, tag) => {
              const s = sidKey(rawSid);
              if (!s || !pts || auditorSet.has(s) || s === 'WBF0001' || s === 'HTZ0001') return;
              const cur = acc.get(s) || { sid: s, name: nameOfSid(s), points: 0, tags: [] };
              cur.points = Math.min(500, cur.points + pts);
              cur.tags.push(tag);
              acc.set(s, cur);
            };
            // 1. 胜出一方的所有学生各加 50 修为值
            if ((result.winner === 'a' || result.winner === 'b') && winPts > 0) {
              const winSids = new Set();
              Object.entries(g.teams || {}).forEach(([s, tm]) => { if (tm === result.winner) winSids.add(sidKey(s)); });
              questions.filter((q) => String(q.classroom) === String(room.id) && q.team === result.winner).forEach((q) => winSids.add(sidKey(q.author_sid)));
              answers.filter((a) => String(a.classroom) === String(room.id) && a.team === result.winner).forEach((a) => winSids.add(sidKey(a.sid)));
              winSids.forEach((s) => addPts(s, winPts, `攻防战胜方阵营（+${winPts}）`));
            }
            // 2. 出的题目让对方做错人数最多的那位同学，额外获得 100 修为值
            if (mvpPts > 0 && result.mvp_author && result.mvp_author.author_sid && result.mvp_author.wrong > 0) {
              addPts(result.mvp_author.author_sid, mvpPts, `全场做错人数最多神题作者（错${result.mvp_author.wrong}人 · +${mvpPts}）`);
            }
            const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
            const bonusRows = read('bonus').filter((b) => !(String(b.classroom) === String(room.id) && b.kind === 'qbattle'));
            const items = Array.from(acc.values()).sort((a, b) => b.points - a.points || a.sid.localeCompare(b.sid))
              .map((it) => ({ sid: it.sid, name: it.name, points: it.points, reason: it.tags.join('＋') }));
            items.forEach((it) => bonusRows.push({ id: nextId(bonusRows), course: room.course, classroom: room.id, day: today, kind: 'qbattle', sid: it.sid, name: it.name, points: it.points }));
            write('bonus', bonusRows);
            g.award_log = {
              awarded_at: new Date().toISOString(),
              win_pts: winPts,
              mvp_pts: mvpPts,
              winner: result.winner,
              mvp_author: result.mvp_author ? { author_sid: result.mvp_author.author_sid, author_name: result.mvp_author.author_name, team: result.mvp_author.team, wrong: result.mvp_author.wrong, answered: result.mvp_author.answered } : null,
              count: items.length,
              items,
            };
            write('qbgames', games);
            return { status: 'ok', count: items.length, items, awarded_at: g.award_log.awarded_at, award_log: g.award_log };
          };

          if (name === 'ck_qb_group') {
            if (!isTeacher) throw new Error('只有教师账号可以分组');
            const pair = ensureGame(params.p_classroom);
            if (!pair) throw new Error('不是攻防战作业课堂');
            const { room, g } = pair;
            if (g.phase === 'answering' || g.phase === 'voting' || g.phase === 'revealed') throw new Error('已进入答题、投票或揭晓阶段，不能重新随机分组');
            const scope = params.p_scope || 'room';
            const poolMap = new Map();
            if (scope === 'roster') {
              const klass = read('classes').find((k) => String(k.id) === String(room.class_id));
              ((klass && klass.roster) || []).forEach((p) => { const k = sidKey(p.sid); if (k) poolMap.set(k, p.name || k); });
            } else {
              const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
              read('checkins').filter((c) => String(c.classroom) === String(room.id) && c.verified !== false && !c.auditor && (scope !== 'today' || c.session === today))
                .forEach((c) => { const k = sidKey(c.sid); if (k) poolMap.set(k, c.name || k); });
            }
            const arr = Array.from(poolMap.entries());
            if (arr.length < 2) return { status: 'too_few', count: arr.length, scope };
            for (let i = arr.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
            const flip = Math.random() < 0.5 ? 0 : 1;
            const teams = {}; const names = {};
            let na = 0; let nb = 0;
            arr.forEach(([k, nm], idx) => { const t = (idx + flip) % 2 === 0 ? 'a' : 'b'; teams[k] = t; names[k] = nm; if (t === 'a') na += 1; else nb += 1; });
            g.teams = teams; g.names = names; g.grouped_at = new Date().toISOString();
            if (params.p_config) {
              if (params.p_config.points_per_q) g.points_per_q = Number(params.p_config.points_per_q);
              if (params.p_config.flag_threshold) g.flag_threshold = Number(params.p_config.flag_threshold);
              if (params.p_config.topic_note != null) g.topic_note = String(params.p_config.topic_note).slice(0, 300);
              if (Array.isArray(params.p_config.allowed_chapters)) g.allowed_chapters = params.p_config.allowed_chapters;
            }
            questions.filter((q) => String(q.classroom) === String(room.id) && teams[q.author_sid]).forEach((q) => { q.team = teams[q.author_sid]; });
            write('qbquestions', questions);
            write('qbgames', games);
            recalc(room.id);
            return { status: 'ok', total: arr.length, team_a: na, team_b: nb, scope };
          }
          if (name === 'ck_qb_move') {
            if (!isTeacher) throw new Error('只有教师账号可以调整分组');
            const pair = ensureGame(params.p_classroom);
            if (!pair) throw new Error('尚未初始化攻防战');
            const { g } = pair;
            const k = sidKey(params.p_sid);
            if (!g.teams[k]) throw new Error('该同学尚未在分组名单中');
            g.teams[k] = params.p_team;
            questions.filter((q) => String(q.classroom) === String(params.p_classroom) && q.author_sid === k).forEach((q) => { q.team = params.p_team; });
            write('qbquestions', questions);
            write('qbgames', games);
            recalc(params.p_classroom);
            return { status: 'ok', sid: k, team: params.p_team };
          }
          if (name === 'ck_qb_stage') {
            if (!isTeacher) throw new Error('只有教师账号可以切换阶段');
            const pair = ensureGame(params.p_classroom);
            if (!pair) throw new Error('不是攻防战作业课堂');
            const { g } = pair;
            const ph = String(params.p_phase || 'lobby');
            const prevPhase = g.phase;
            const cfg = params.p_config || {};
            const gAct = String(cfg.game_action || '').toLowerCase();
            const tAct = String(cfg.timer_action || '').toLowerCase();
            if (!['pause', 'resume', 'end', 'reopen'].includes(gAct)) {
              if ((ph === 'authoring' || ph === 'answering' || ph === 'voting') && Object.keys(g.teams).length < 2) {
                return { status: 'need_group', message: '请先完成随机分组（至少 2 人）再开始后续环节' };
              }
              if (ph === 'answering') {
                const rqs = questions.filter((q) => String(q.classroom) === String(params.p_classroom) && (q.status === 'active' || q.status === 'pending'));
                if (!rqs.length) return { status: 'no_questions', message: '双方尚未提交有效题目，暂时不能进入互攻答题' };
              }
              if (ph === 'revealed') {
                const pendCnt = questions.filter((q) => String(q.classroom) === String(params.p_classroom) && q.status === 'pending').length;
                if (pendCnt > 0) {
                  return { status: 'pending_review', pending_count: pendCnt, message: `还有 ${pendCnt} 道争议题尚未审核裁决！请先完成废题投票与老师确认，全部题目确认后再统计最终分数。` };
                }
              }
            }
            g.phase = ph;
            g.stage_plan = { lobby: 8, authoring: 22, answering: 20, voting: 6, revealed: 16, ...(g.stage_plan || {}) };
            if (params.p_config) {
              if (cfg.points_per_q) g.points_per_q = Math.max(1, Math.min(20, Number(cfg.points_per_q)));
              if (cfg.flag_threshold) g.flag_threshold = Math.max(2, Math.min(10, Number(cfg.flag_threshold)));
              if (cfg.topic_note != null) g.topic_note = String(cfg.topic_note).slice(0, 300);
              if (Array.isArray(cfg.allowed_chapters)) g.allowed_chapters = cfg.allowed_chapters;
              if (cfg.stage_plan && typeof cfg.stage_plan === 'object') g.stage_plan = { ...g.stage_plan, ...cfg.stage_plan };
            }
            const closeFocus = () => {
              const nowIso = new Date().toISOString();
              focusLogs.filter((fl) => String(fl.classroom) === String(params.p_classroom) && !fl.back_at).forEach((fl) => {
                fl.event_type = 'return';
                fl.back_at = nowIso;
                fl.duration_sec = Math.max(1, Math.min(7200, Math.round((Date.now() - Date.parse(fl.left_at)) / 1000)));
              });
              write('qbfocus', focusLogs);
            };
            if (gAct === 'pause') {
              if (!g.paused) {
                if (g.stage_ends_at) g.timer_paused_rem = Math.max(0, Math.ceil((Date.parse(g.stage_ends_at) - Date.now()) / 1000));
                g.stage_ends_at = null;
                g.paused = true;
              }
              closeFocus();
            } else if (gAct === 'resume') {
              g.paused = false;
              g.ended_at = null;
              if (g.timer_paused_rem != null && g.timer_paused_rem > 0) g.stage_ends_at = new Date(Date.now() + g.timer_paused_rem * 1000).toISOString();
              g.timer_paused_rem = null;
            } else if (gAct === 'end') {
              g.ended_at = new Date().toISOString();
              g.paused = false;
              g.stage_ends_at = null;
              g.timer_paused_rem = null;
              closeFocus();
            } else if (gAct === 'reopen') {
              g.ended_at = null;
              g.paused = false;
            } else if (tAct === 'pause') {
              const rem = g.stage_ends_at ? Math.max(0, Math.ceil((Date.parse(g.stage_ends_at) - Date.now()) / 1000))
                : g.timer_paused_rem != null ? Math.max(0, Number(g.timer_paused_rem) || 0)
                  : Math.max(0, Number(cfg.remaining_sec) || 0);
              g.timer_paused_rem = rem;
              g.stage_ends_at = null;
            } else if (tAct === 'resume') {
              const fallbackSec = Math.max(60, (Number(g.stage_plan[ph]) || 10) * 60);
              const rem = Number(cfg.remaining_sec) > 0 ? Number(cfg.remaining_sec)
                : Number(g.timer_paused_rem) > 0 ? Number(g.timer_paused_rem) : fallbackSec;
              g.stage_ends_at = new Date(Date.now() + rem * 1000).toISOString();
              g.timer_paused_rem = null;
              g.paused = false;
            } else if (cfg.clear_timer) {
              if (g.stage_ends_at) g.timer_paused_rem = Math.max(0, Math.ceil((Date.parse(g.stage_ends_at) - Date.now()) / 1000));
              g.stage_ends_at = null;
            } else if (cfg.extend_minutes != null) {
              const ext = Math.max(-30, Math.min(60, Number(cfg.extend_minutes) || 0));
              if (g.timer_paused_rem != null && !g.stage_ends_at) {
                g.timer_paused_rem = Math.max(0, Math.min(7200, Number(g.timer_paused_rem) + ext * 60));
              } else {
                const baseMs = Math.max(g.stage_ends_at ? Date.parse(g.stage_ends_at) : Date.now(), Date.now());
                g.stage_ends_at = new Date(baseMs + ext * 60000).toISOString();
              }
            } else if (cfg.timer_minutes != null) {
              const mins = Math.max(0, Math.min(120, Number(cfg.timer_minutes) || 0));
              g.stage_ends_at = mins > 0 ? new Date(Date.now() + mins * 60000).toISOString() : null;
              g.timer_paused_rem = null;
            } else if (ph !== prevPhase) {
              const mins = Math.max(0, Math.min(120, Number(g.stage_plan[ph]) || 0));
              g.stage_ends_at = mins > 0 ? new Date(Date.now() + mins * 60000).toISOString() : null;
              g.timer_paused_rem = null;
              g.paused = false;
              g.ended_at = null;
            }
            if ((ph === 'voting' || ph === 'revealed') && prevPhase === 'answering') closeFocus();
            if (ph !== 'voting' && !gAct && !tAct) {
              questions.filter((q) => String(q.classroom) === String(params.p_classroom) && q.review_state === 'auto' && (q.status === 'active' || q.status === 'pending'))
                .forEach((q) => { q.status = (q.flag_count || 0) >= g.flag_threshold ? 'pending' : 'active'; });
              write('qbquestions', questions);
            }
            if (ph === 'voting' && !g.voting_at) g.voting_at = new Date().toISOString();
            if (ph === 'revealed') g.revealed_at = new Date().toISOString();
            write('qbgames', games);
            const result = recalc(params.p_classroom);
            if (ph === 'revealed' && gAct !== 'pause') runQbAward(params.p_classroom, null, null);
            return { status: 'ok', phase: ph, paused: Boolean(g.paused), ended_at: g.ended_at || null, stage_ends_at: g.stage_ends_at || null, timer_paused_rem: g.timer_paused_rem ?? null, result, award_log: g.award_log || {} };
          }
          if (name === 'ck_qb_review') {
            if (!isTeacher) throw new Error('只有教师账号可以审核题目');
            const q = questions.find((x) => String(x.id) === String(params.p_question_id));
            if (!q) throw new Error('题目不存在');
            const act = params.p_action;
            const note = String(params.p_note || '').trim();
            const qv = votes.filter((v) => String(v.question_id) === String(q.id));
            const voidV = qv.filter((v) => v.vote === 'void').length;
            const keepV = qv.filter((v) => v.vote === 'keep').length;
            let src = '';
            if (act === 'approve') {
              src = voidV > keepV ? 'veto_keep' : keepV > 0 ? 'vote_keep' : 'teacher_keep';
              q.status = 'active'; q.review_state = 'approved'; q.ruling_source = src;
              q.review_note = note || (src === 'veto_keep' ? `老师行使一票否决权：推翻废题多数票（废 ${voidV} : 留 ${keepV}），裁定有效计分`
                : src === 'vote_keep' ? `全班投票保留（废 ${voidV} : 留 ${keepV}），老师确认有效计分` : '教师人工审核通过，计入均分');
            } else if (act === 'void') {
              src = keepV > voidV ? 'veto_void' : voidV > 0 ? 'vote_void' : 'teacher_void';
              q.status = 'void'; q.review_state = 'voided'; q.ruling_source = src;
              q.review_note = note || (src === 'veto_void' ? `老师行使一票否决权：推翻保留多数票（废 ${voidV} : 留 ${keepV}），裁定为废题剔除`
                : src === 'vote_void' ? `全班投票废题（废 ${voidV} : 留 ${keepV}），老师确认判废剔除` : '教师判定为废题，不计入均分');
            } else if (act === 'to_vote') {
              q.status = 'pending'; q.review_state = 'auto'; q.ruling_source = '';
              q.review_note = note || '已送入全班废题投票，待讨论与裁决';
            } else if (act === 'return') {
              q.status = 'returned'; q.review_state = 'auto'; q.ruling_source = ''; q.review_note = note || '请修改后重新提交';
            } else if (act === 'fix_answer') {
              src = 'fix_answer';
              q.answer = Number((params.p_fix && params.p_fix.answer != null) ? params.p_fix.answer : q.answer);
              q.status = 'active'; q.review_state = 'approved'; q.ruling_source = src;
              q.review_note = note || '教师已更正标准答案并核准计分';
            }
            q.updated_at = new Date().toISOString();
            write('qbquestions', questions);
            const result = recalc(q.classroom);
            const pairAfter = ensureGame(q.classroom);
            if (pairAfter && pairAfter.g.phase === 'revealed') runQbAward(q.classroom, null, null);
            return { status: 'ok', question_id: q.id, action: act, ruling_source: src, result };
          }
          if (name === 'ck_qb_award') {
            if (!isTeacher) throw new Error('只有教师账号可以发放修为');
            return runQbAward(params.p_classroom, params.p_win_pts, params.p_mvp_pts);
          }
          if (name === 'ck_qb_teacher_board') {
            if (!isTeacher) throw new Error('只有教师账号可以查看攻防战全班数据');
            const pair = ensureGame(params.p_classroom);
            if (!pair) return { status: 'not_battle' };
            const { room, g } = pair;
            const result = Object.keys(g.result || {}).length ? g.result : recalc(room.id);
            const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
            const cks = read('checkins').filter((c) => String(c.classroom) === String(room.id) && c.verified !== false && !c.auditor);
            const joinedRoom = new Set(cks.map((c) => sidKey(c.sid))).size;
            const joinedToday = new Set(cks.filter((c) => c.session === today).map((c) => sidKey(c.sid))).size;
            const klass = read('classes').find((k) => String(k.id) === String(room.class_id));
            const rosterCnt = ((klass && klass.roster) || []).length;
            const rqs = questions.filter((q) => String(q.classroom) === String(room.id));
            const rans = answers.filter((a) => String(a.classroom) === String(room.id));
            const rfls = focusLogs.filter((fl) => String(fl.classroom) === String(room.id));
            const durOf = (fl) => (fl.back_at ? Number(fl.duration_sec) || 0 : (g.phase === 'answering' ? Math.max(0, Math.min(7200, Math.round((Date.now() - Date.parse(fl.left_at)) / 1000))) : Number(fl.duration_sec) || 0));
            const members = Object.entries(g.teams || {}).map(([sid, team]) => {
              const q = rqs.find((x) => x.author_sid === sid);
              const a = rans.find((x) => x.sid === sid);
              const myFl = rfls.filter((fl) => fl.sid === sid).sort((x, y) => String(y.left_at).localeCompare(String(x.left_at)));
              const awaySec = myFl.reduce((s, fl) => s + durOf(fl), 0);
              const curAway = !a && g.phase === 'answering' && myFl.some((fl) => !fl.back_at);
              return {
                sid, name: g.names[sid] || sid, team, online: true,
                question_id: q ? q.id : null, question_status: q ? q.status : null, question_flags: q ? (q.flag_count || 0) : 0,
                answered: Boolean(a), correct: a ? a.correct_count : null, active_total: a ? a.active_total : null,
                raw: a ? a.raw_score : null, pct: a ? a.pct_score : null, submitted_at: a ? a.submitted_at : null,
                switch_count: myFl.length, away_seconds: awaySec, currently_away: curAway,
                last_switch_at: myFl[0] ? myFl[0].left_at : null,
                focus_logs: myFl.slice(0, 30).map((fl) => ({ id: fl.id, left_at: fl.left_at, back_at: fl.back_at, duration_sec: durOf(fl), reason: fl.reason })),
              };
            }).sort((x, y) => x.team.localeCompare(y.team) || x.sid.localeCompare(y.sid));
            const focusSummary = {
              total_switches: rfls.length,
              switched_students: new Set(rfls.map((fl) => fl.sid)).size,
              away_now_count: members.filter((m) => m.currently_away).length,
              total_away_sec: rfls.reduce((s, fl) => s + durOf(fl), 0),
            };
            const stOrd = { pending: 0, returned: 1, active: 2, void: 3 };
            const qList = rqs.map((q) => {
              const qv = votes.filter((v) => String(v.question_id) === String(q.id));
              return {
                ...q,
                ruling_source: q.ruling_source || '',
                flags: flags.filter((f) => String(f.question_id) === String(q.id)),
                votes: {
                  void: qv.filter((v) => v.vote === 'void').length,
                  keep: qv.filter((v) => v.vote === 'keep').length,
                  void_a: qv.filter((v) => v.vote === 'void' && v.team === 'a').length,
                  keep_a: qv.filter((v) => v.vote === 'keep' && v.team === 'a').length,
                  void_b: qv.filter((v) => v.vote === 'void' && v.team === 'b').length,
                  keep_b: qv.filter((v) => v.vote === 'keep' && v.team === 'b').length,
                  total: qv.length,
                },
                stats: (result.qstats && result.qstats[String(q.id)]) || { answered: 0, right: 0, wrong: 0, accuracy: null, dist: [0, 0, 0, 0] },
              };
            }).sort((x, y) => (stOrd[x.status] ?? 9) - (stOrd[y.status] ?? 9) || (y.flag_count || 0) - (x.flag_count || 0) || Number(x.id) - Number(y.id));
            return {
              status: 'ok', classroom: room.id, room_name: room.name, course: room.course, chapter: room.chapter,
              is_current: room.is_current, entry_open: room.entry_open, submissions_open: room.submissions_open, deadline: room.deadline,
              phase: g.phase, paused: Boolean(g.paused), ended_at: g.ended_at || null, points_per_q: g.points_per_q, flag_threshold: g.flag_threshold, topic_note: g.topic_note, allowed_chapters: g.allowed_chapters || [],
              stage_ends_at: g.stage_ends_at || null, timer_paused_rem: g.timer_paused_rem ?? null, stage_plan: { lobby: 8, authoring: 22, answering: 20, voting: 6, revealed: 16, ...(g.stage_plan || {}) }, server_now: new Date().toISOString(),
              counts: { joined_room: joinedRoom, joined_today: joinedToday, online_now: joinedRoom, roster: rosterCnt },
              focus_summary: focusSummary,
              members, questions: qList, result, award_log: g.award_log || {},
            };
          }
          // 学生端 RPC
          const pair = ensureGame(params.p_classroom);
          if (!pair) return { status: 'none' };
          const { room, g } = pair;
          const me = myCheckin(uid, room.id);
          if (name === 'ck_qb_state') {
            if (!me && isTeacher) {
              return { status: 'ok', preview: true, room_name: room.name, phase: g.phase, paused: Boolean(g.paused), ended_at: g.ended_at || null, team: 'a', name: '王不凡（测试）', sid: 'WBF0001',
                points_per_q: g.points_per_q, flag_threshold: g.flag_threshold, topic_note: g.topic_note, allowed_chapters: g.allowed_chapters || [],
                stage_ends_at: g.stage_ends_at || null, timer_paused_rem: g.timer_paused_rem ?? null, stage_plan: g.stage_plan || { lobby: 8, authoring: 22, answering: 20, revealed: 17 }, server_now: new Date().toISOString(),
                counts: { joined: 6, team_a: 3, team_b: 3, q_a: 2, q_b: 2, sub_a: 1, sub_b: 1 }, my_question: null, opp_questions: [], my_submission: null };
            }
            if (!me) return { status: 'login' };
            const sid = sidKey(me.sid);
            const team = g.teams[sid] || joinTeam(g, sid, me.name);
            const rqs = questions.filter((q) => String(q.classroom) === String(room.id));
            const rans = answers.filter((a) => String(a.classroom) === String(room.id));
            const myQ = rqs.find((q) => q.author_sid === sid) || null;
            const myA = rans.find((a) => a.sid === sid) || null;
            const cks = read('checkins').filter((c) => String(c.classroom) === String(room.id) && c.verified !== false && !c.auditor);
            const counts = {
              joined: new Set(cks.map((c) => sidKey(c.sid))).size,
              team_a: Object.values(g.teams).filter((v) => v === 'a').length,
              team_b: Object.values(g.teams).filter((v) => v === 'b').length,
              q_a: rqs.filter((q) => q.team === 'a' && (q.status === 'active' || q.status === 'pending')).length,
              q_b: rqs.filter((q) => q.team === 'b' && (q.status === 'active' || q.status === 'pending')).length,
              sub_a: rans.filter((a) => a.team === 'a').length,
              sub_b: rans.filter((a) => a.team === 'b').length,
            };
            let oppQs = [];
            let voteQs = [];
            let mySub = null;
            let myQCard = null;
            let myReview = [];
            let summary = {};
            let honors = {};
            let myAward = null;
            if (g.phase === 'answering' && team) {
              if (myA) mySub = { submitted: true, submitted_at: myA.submitted_at, answers: myA.answers };
              oppQs = rqs.filter((q) => q.team !== team && (q.status === 'active' || q.status === 'pending'))
                .sort((a, b) => hashInt(`${room.id}:${sid}:${a.id}`) - hashInt(`${room.id}:${sid}:${b.id}`))
                .map((q) => {
                  const ord = optOrder(`${room.id}:${sid}:${q.id}`);
                  const mf = flags.find((f) => String(f.question_id) === String(q.id) && f.sid === sid);
                  return { id: q.id, chapter: q.chapter, stem: q.stem, options: ord.map((i) => q.options[i]), opt_order: ord,
                    is_pending: q.status === 'pending', my_flag: mf ? { tag: mf.tag, reason: mf.reason } : null };
                });
            }
            if (g.phase === 'voting') {
              voteQs = rqs.filter((q) => q.status === 'pending' || (q.flag_count || 0) > 0 || Boolean(q.ruling_source))
                .sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || (b.flag_count || 0) - (a.flag_count || 0) || Number(a.id) - Number(b.id))
                .map((q) => {
                  const qv = votes.filter((v) => String(v.question_id) === String(q.id));
                  const mv = qv.find((v) => v.sid === sid);
                  return {
                    id: q.id, chapter: q.chapter, stem: q.stem, options: q.options, answer: q.answer, explain: q.explain,
                    status: q.status, ruling_source: q.ruling_source || '', review_note: q.review_note || '', flag_count: q.flag_count || 0,
                    flag_reasons: flags.filter((f) => String(f.question_id) === String(q.id)).map((f) => ({ tag: f.tag, reason: f.reason })),
                    votes: { void: qv.filter((v) => v.vote === 'void').length, keep: qv.filter((v) => v.vote === 'keep').length, total: qv.length },
                    my_vote: mv ? mv.vote : null,
                  };
                });
            }
            if (g.phase === 'revealed') {
              const res = g.result || {};
              if (myA) mySub = { submitted: true, submitted_at: myA.submitted_at, answers: myA.answers, correct: myA.correct_count, active_total: myA.active_total, raw: myA.raw_score, pct: myA.pct_score };
              if (myQ) myQCard = { ...myQ, stats: (res.qstats && res.qstats[String(myQ.id)]) || { answered: 0, right: 0, wrong: 0, accuracy: null, dist: [0, 0, 0, 0] } };
              if (team) {
                myReview = rqs.filter((q) => q.team !== team && ['active', 'pending', 'void'].includes(q.status)).map((q) => ({
                  id: q.id, chapter: q.chapter, stem: q.stem, options: q.options, answer: q.answer, explain: q.explain, ai_note: q.ai_note,
                  author_name: q.author_name, status: q.status, ruling_source: q.ruling_source || '', review_note: q.review_note,
                  my_choice: myA && myA.answers && myA.answers[String(q.id)] != null ? Number(myA.answers[String(q.id)]) : null,
                  stats: (res.qstats && res.qstats[String(q.id)]) || { answered: 0, right: 0, wrong: 0, accuracy: null, dist: [0, 0, 0, 0] },
                }));
              }
              summary = { ...res };
              delete summary.qstats; delete summary.top_authors; delete summary.top_solvers;
              if (res.mvp_author) {
                const { author_sid: _asid, ...safeMvp } = res.mvp_author;
                summary.mvp_author = safeMvp;
              } else {
                summary.mvp_author = null;
              }
              const awLog = g.award_log || {};
              summary.award_rule = {
                win_pts: awLog.win_pts != null ? Number(awLog.win_pts) : 50,
                mvp_pts: awLog.mvp_pts != null ? Number(awLog.mvp_pts) : 100,
                awarded_at: awLog.awarded_at || null,
                count: Number(awLog.count) || 0,
              };
              const hitAw = ((awLog.items) || []).find((it) => sidKey(it.sid) === sid);
              myAward = {
                awarded: Boolean(awLog.awarded_at),
                awarded_at: awLog.awarded_at || null,
                points: hitAw ? Number(hitAw.points) || 0 : 0,
                reason: hitAw ? String(hitAw.reason || '') : '',
                is_win: Boolean(team && (res.winner === 'a' || res.winner === 'b') && team === res.winner),
                is_mvp: Boolean(res.mvp_author && sidKey(res.mvp_author.author_sid) === sid),
                win_pts: summary.award_rule.win_pts,
                mvp_pts: summary.award_rule.mvp_pts,
              };
              const bkt = (side) => {
                const arr = [0, 0, 0, 0, 0];
                rans.filter((a) => a.team === side && a.pct_score != null).forEach((a) => {
                  const p = Number(a.pct_score);
                  if (p >= 90) arr[0] += 1; else if (p >= 80) arr[1] += 1; else if (p >= 70) arr[2] += 1; else if (p >= 60) arr[3] += 1; else arr[4] += 1;
                });
                return arr;
              };
              summary.score_buckets = { a: bkt('a'), b: bkt('b') };
              honors = {
                top_authors: (res.top_authors || []).slice(0, 3).map(({ author_sid, ...rest }) => rest),
                top_solvers: (res.top_solvers || []).slice(0, 3).map(({ sid: _s, ...rest }) => rest),
              };
            }
            return {
              status: 'ok', preview: false, room_name: room.name, is_current: room.is_current, submissions_open: room.submissions_open, deadline: room.deadline,
              phase: g.phase, paused: Boolean(g.paused), ended_at: g.ended_at || null, team, name: me.name, sid: me.sid, points_per_q: g.points_per_q, flag_threshold: g.flag_threshold, topic_note: g.topic_note,
              allowed_chapters: g.allowed_chapters || [], stage_ends_at: g.stage_ends_at || null, timer_paused_rem: g.timer_paused_rem ?? null, stage_plan: { lobby: 8, authoring: 22, answering: 20, voting: 6, revealed: 16, ...(g.stage_plan || {}) },
              server_now: new Date().toISOString(), counts, my_question: myQ, opp_questions: oppQs, vote_questions: voteQs, my_submission: mySub,
              my_q_card: myQCard, my_review: myReview, summary, honors, my_award: myAward,
            };
          }
          if (name === 'ck_qb_save_question') {
            if (!me) return { status: 'login' };
            if (g.ended_at) return { status: 'ended', message: '本场攻防战已结束，无法再提交或修改题目' };
            if (g.paused) return { status: 'paused', message: '老师已暂停本场攻防战，待恢复后即可提交保存' };
            if (g.phase !== 'authoring') return { status: 'wrong_phase', message: '当前不在出题阶段，无法提交或修改题目' };
            const sid = sidKey(me.sid);
            const team = g.teams[sid] || joinTeam(g, sid, me.name);
            const chap = String(params.p_chapter || '').trim();
            if (!chap) return { status: 'invalid', message: '请选择关联教材章节' };
            if (Array.isArray(g.allowed_chapters) && g.allowed_chapters.length && !g.allowed_chapters.includes(chap)) {
              return { status: 'invalid', message: '所选章节不在本学期限定的出题范围内，请重新选择' };
            }
            const opts = Array.isArray(params.p_options) ? params.p_options.map((x) => String(x || '').trim()) : [];
            if (opts.length !== 4 || opts.some((x) => !x) || new Set(opts.map((x) => x.toLowerCase())).size < 4) return { status: 'invalid', message: '四个选项必须非空且互不重复' };
            if (String(params.p_explain || '').replace(/\s+/g, '').length < 20) return { status: 'invalid', message: '权威解析不得少于 20 字' };
            let q = questions.find((x) => String(x.classroom) === String(room.id) && x.author_sid === sid);
            if (!q) {
              q = { id: nextId(questions), classroom: Number(room.id), author_sid: sid, author_name: me.name, team, chapter: chap,
                stem: String(params.p_stem || '').trim(), options: opts, answer: Number(params.p_answer),
                explain: String(params.p_explain || '').trim(), ai_note: String(params.p_ai_note || '').trim(),
                status: 'active', review_state: 'auto', review_note: '', flag_count: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
              questions.push(q);
            } else {
              Object.assign(q, { author_name: me.name, team, chapter: chap, stem: String(params.p_stem || '').trim(), options: opts,
                answer: Number(params.p_answer), explain: String(params.p_explain || '').trim(), ai_note: String(params.p_ai_note || '').trim(),
                updated_at: new Date().toISOString() });
              if (q.status === 'returned') { q.status = 'active'; q.review_state = 'auto'; q.review_note = ''; }
            }
            write('qbquestions', questions);
            recalc(room.id);
            return { status: 'ok', question_id: q.id, team };
          }
          if (name === 'ck_qb_submit_answers') {
            if (!me) return { status: 'login' };
            if (g.ended_at) return { status: 'ended', message: '本场攻防战已结束，无法再交卷' };
            if (g.paused) return { status: 'paused', message: '老师已暂停本场攻防战，待恢复后即可交卷' };
            if (g.phase !== 'answering') return { status: 'wrong_phase', message: '当前不在互攻答题阶段' };
            const sid = sidKey(me.sid);
            if (answers.some((a) => String(a.classroom) === String(room.id) && a.sid === sid)) return { status: 'already', message: '你已交卷，不能重复提交' };
            const team = g.teams[sid] || joinTeam(g, sid, me.name);
            const oppQs = questions.filter((q) => String(q.classroom) === String(room.id) && q.team !== team && (q.status === 'active' || q.status === 'pending'));
            const clean = {};
            let missing = 0;
            oppQs.forEach((q) => {
              const v = params.p_answers && params.p_answers[String(q.id)];
              if (v != null && /^[0-3]$/.test(String(v))) clean[String(q.id)] = Number(v); else missing += 1;
            });
            if (missing > 0) return { status: 'incomplete', missing, message: `还有 ${missing} 道题未作答` };
            const nowIso = new Date().toISOString();
            focusLogs.filter((fl) => String(fl.classroom) === String(room.id) && fl.sid === sid && !fl.back_at).forEach((fl) => {
              fl.event_type = 'return'; fl.back_at = nowIso;
              fl.duration_sec = Math.max(1, Math.min(7200, Math.round((Date.now() - Date.parse(fl.left_at)) / 1000)));
            });
            write('qbfocus', focusLogs);
            answers.push({ id: nextId(answers), classroom: Number(room.id), sid, name: me.name, team, answers: clean,
              correct_count: 0, active_total: 0, raw_score: 0, pct_score: null, submitted_at: nowIso });
            write('qbanswers', answers);
            recalc(room.id);
            return { status: 'ok', answered: oppQs.length };
          }
          if (name === 'ck_qb_focus_log') {
            if (isTeacher) return { status: 'preview' };
            if (!me) return { status: 'login' };
            if (g.ended_at || g.paused) return { status: 'ignored', reason: g.ended_at ? 'ended' : 'paused' };
            if (g.phase !== 'answering') return { status: 'ignored', reason: 'not_answering' };
            const sid = sidKey(me.sid);
            if (answers.some((a) => String(a.classroom) === String(room.id) && a.sid === sid)) return { status: 'ignored', reason: 'already_submitted' };
            const team = g.teams[sid] || 'a';
            const ev = String(params.p_event || 'leave').toLowerCase();
            const reason = String(params.p_reason || 'hidden').slice(0, 40);
            const dur = Math.max(0, Math.min(7200, Number(params.p_duration_sec) || 0));
            const openRec = focusLogs.filter((fl) => String(fl.classroom) === String(room.id) && fl.sid === sid && !fl.back_at).slice(-1)[0];
            if (ev === 'leave') {
              if (openRec) return { status: 'ok', dedup: true, id: openRec.id };
              const rec = { id: nextId(focusLogs), classroom: Number(room.id), sid, name: me.name, team, event_type: 'leave', reason, duration_sec: 0, left_at: new Date().toISOString(), back_at: null };
              focusLogs.push(rec);
              write('qbfocus', focusLogs);
              return { status: 'ok', id: rec.id };
            }
            if (openRec) {
              openRec.event_type = 'return';
              openRec.back_at = new Date().toISOString();
              openRec.duration_sec = Math.max(1, Math.min(7200, dur > 0 ? dur : Math.round((Date.now() - Date.parse(openRec.left_at)) / 1000)));
              write('qbfocus', focusLogs);
              return { status: 'ok', id: openRec.id };
            }
            if (dur > 0) {
              const nowMs = Date.now();
              const rec = { id: nextId(focusLogs), classroom: Number(room.id), sid, name: me.name, team, event_type: 'return', reason, duration_sec: dur, left_at: new Date(nowMs - dur * 1000).toISOString(), back_at: new Date(nowMs).toISOString() };
              focusLogs.push(rec);
              write('qbfocus', focusLogs);
              return { status: 'ok', id: rec.id };
            }
            return { status: 'ok', noop: true };
          }
          if (name === 'ck_qb_vote') {
            if (!me) return { status: 'login' };
            if (g.ended_at) return { status: 'ended', message: '本场攻防战已结束，投票已关闭' };
            if (g.paused) return { status: 'paused', message: '老师已暂停本场攻防战，恢复后即可继续投票' };
            if (g.phase !== 'voting') return { status: 'wrong_phase', message: '当前不在废题投票审核阶段' };
            const sid = sidKey(me.sid);
            const team = g.teams[sid];
            if (team !== 'a' && team !== 'b') return { status: 'forbidden', message: '仅本场分组参与同学可以参与投票' };
            const vt = String(params.p_vote || '').toLowerCase();
            if (vt !== 'void' && vt !== 'keep') return { status: 'invalid', message: '投票选项无效' };
            const q = questions.find((x) => String(x.id) === String(params.p_question_id) && String(x.classroom) === String(room.id));
            if (!q) return { status: 'not_found', message: '题目不存在' };
            if (q.status !== 'pending') return { status: 'closed_item', message: '本题已由老师完成最终裁决，投票已锁定' };
            const idx = votes.findIndex((v) => String(v.question_id) === String(q.id) && v.sid === sid);
            const rec = { id: idx >= 0 ? votes[idx].id : nextId(votes), classroom: Number(room.id), question_id: q.id, sid, name: me.name, team, vote: vt, updated_at: new Date().toISOString() };
            if (idx >= 0) votes[idx] = rec; else votes.push(rec);
            write('qbvotes', votes);
            const qv = votes.filter((v) => String(v.question_id) === String(q.id));
            return { status: 'ok', question_id: q.id, my_vote: vt, void_votes: qv.filter((v) => v.vote === 'void').length, keep_votes: qv.filter((v) => v.vote === 'keep').length };
          }
          if (name === 'ck_qb_flag') {
            if (!me) return { status: 'login' };
            if (g.ended_at) return { status: 'ended', message: '本场攻防战已结束，无法举报' };
            if (g.paused) return { status: 'paused', message: '老师已暂停本场攻防战，恢复后即可操作' };
            if (g.phase !== 'answering') return { status: 'wrong_phase', message: '仅在答题阶段可以举报' };
            const sid = sidKey(me.sid);
            const team = g.teams[sid];
            const q = questions.find((x) => String(x.id) === String(params.p_question_id) && String(x.classroom) === String(room.id));
            if (!q || q.team === team) return { status: 'forbidden', message: '只能举报对方组出的题目' };
            const idx = flags.findIndex((f) => String(f.question_id) === String(q.id) && f.sid === sid);
            if (params.p_withdraw) { if (idx >= 0) flags.splice(idx, 1); }
            else {
              const rec = { id: nextId(flags), classroom: Number(room.id), question_id: q.id, sid, name: me.name, tag: params.p_tag || 'other', reason: String(params.p_reason || '').slice(0, 200), at: new Date().toISOString() };
              if (idx >= 0) flags[idx] = rec; else flags.push(rec);
            }
            write('qbflags', flags);
            const cnt = flags.filter((f) => String(f.question_id) === String(q.id)).length;
            q.flag_count = cnt;
            if (q.review_state === 'auto' && (q.status === 'active' || q.status === 'pending')) {
              q.status = cnt >= (Number(g.flag_threshold) || 3) ? 'pending' : 'active';
            }
            write('qbquestions', questions);
            recalc(room.id);
            return { status: 'ok', withdrawn: Boolean(params.p_withdraw), is_pending: q.status === 'pending' };
          }
        }
        // 华东政法大学双校区数字校园与松江校区魁地奇安全分享联机（2026-12-24 阶段 433，模拟规则与 tools/cloudbase-pg-20261224-华政数字校园与魁地奇分享安全.sql 一致）
        if (/^ck_campus_/.test(name)) {
          const uid = await this.ensureAnonymous();
          const isTeacher = Boolean(localStorage.getItem(prefix + 'teacher'));
          const randTok = (len, chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') => {
            let s = '';
            for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * chars.length)];
            return s;
          };
          const getKeys = () => {
            try { return JSON.parse(localStorage.getItem(prefix + 'campus_keys') || 'null'); } catch (_) { return null; }
          };
          const setKeys = (obj) => localStorage.setItem(prefix + 'campus_keys', JSON.stringify(obj));
          const getShare = () => {
            let row = null;
            try { row = JSON.parse(localStorage.getItem(prefix + 'campus_share') || 'null'); } catch (_) {}
            if (!row || !row.token) {
              row = {
                enabled: true, token: randTok(32), share_rev: 1, kick_rev: 1, expires_at: null,
                create_code: '', max_rooms: 12, socket_url: '', default_sky: true,
                student_visible: true, student_quidditch: false, student_rev: 1
              };
              localStorage.setItem(prefix + 'campus_share', JSON.stringify(row));
            }
            if (typeof row.student_visible !== 'boolean') row.student_visible = true;
            if (typeof row.student_quidditch !== 'boolean') row.student_quidditch = false;
            if (!Number.isInteger(row.student_rev)) row.student_rev = 1;
            if (row.enabled && row.expires_at && Date.parse(row.expires_at) <= Date.now()) {
              row.enabled = false;
              localStorage.setItem(prefix + 'campus_share', JSON.stringify(row));
            }
            return row;
          };
          const setShare = (row) => localStorage.setItem(prefix + 'campus_share', JSON.stringify(row));
          const getRooms = () => {
            let list = [];
            try { list = JSON.parse(localStorage.getItem(prefix + 'campus_rooms') || '[]'); } catch (_) {}
            const fresh = list.filter((r) => Date.now() - (r.hb || 0) < 95000);
            if (fresh.length !== list.length) localStorage.setItem(prefix + 'campus_rooms', JSON.stringify(fresh));
            return fresh;
          };
          const setRooms = (list) => localStorage.setItem(prefix + 'campus_rooms', JSON.stringify(list));
          const getSignals = () => {
            let list = [];
            try { list = JSON.parse(localStorage.getItem(prefix + 'campus_signals') || '[]'); } catch (_) {}
            const fresh = list.filter((s) => Date.now() - (s.at || 0) < 90000);
            if (fresh.length !== list.length) localStorage.setItem(prefix + 'campus_signals', JSON.stringify(fresh));
            return fresh;
          };
          const setSignals = (list) => localStorage.setItem(prefix + 'campus_signals', JSON.stringify(list));
          const hasActiveStudent = (wantSid) => {
            const devs = read('devices').filter((d) => d.owner === uid && (!wantSid || sidKey(d.sid) === sidKey(wantSid)));
            const classes = read('classes');
            const reqs = read('requests');
            let best = null;
            for (const d of devs) {
              const k = classes.find((c) => Number(c.id) === Number(d.class_id));
              if (!k || classStudentsClosed(k.id, k.course)) continue;
              const onRoster = Array.isArray(k.roster) && k.roster.some((p) => sidKey(p.sid) === sidKey(d.sid));
              const isAudit = !onRoster && reqs.some((q) => Number(q.class_id) === Number(k.id) && sidKey(q.sid) === sidKey(d.sid) && q.status === 'audit');
              if (!onRoster && !isAudit) continue;
              const active = !(k && String(k.join_code || '').trim())
                || read('activations').some((a) => String(a.class_id) === String(k.id) && sidKey(a.sid) === sidKey(d.sid))
                || reqs.some((r) => String(r.class_id) === String(k.id) && sidKey(r.sid) === sidKey(d.sid) && ['audit', 'approved'].includes(r.status));
              const cand = { onRoster, isAudit, active };
              if (!best || (cand.onRoster && cand.active && !(best.onRoster && best.active)) || (cand.onRoster && !best.onRoster)) best = cand;
            }
            return best;
          };
          const checkShare = (tok) => {
            const sh = getShare();
            // 本机测试支持 ?guest=1 模拟非教师外部访客，?as=student 模拟学生身份（即使同浏览器里工作台处于登录态）
            const qs = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
            const forceGuest = Boolean(qs && qs.get('guest') === '1');
            const forceStu = Boolean(qs && qs.get('as') === 'student');
            if (isTeacher && !forceGuest && !forceStu) return { ok: true, is_teacher: true, is_student: false, share: sh };
            const t = String(tok || '').trim();
            if (t === '__student__') {
              if (!sh.student_visible) return { ok: false, status: 'student_closed' };
              if (!sh.student_quidditch) return { ok: false, status: 'quidditch_closed' };
              const stu = hasActiveStudent('');
              if (!stu || stu.isAudit || !stu.active) return { ok: false, status: 'login' };
              return { ok: true, is_teacher: false, is_student: true, share: sh };
            }
            if (!sh.enabled) return { ok: false, status: 'stopped' };
            if (!/^[A-Za-z0-9]{24,64}$/.test(t) || t !== sh.token) return { ok: false, status: 'invalid' };
            return { ok: true, is_teacher: false, is_student: false, share: sh };
          };

          if (name === 'ck_campus_load_keys') {
            if (!isTeacher) throw Object.assign(new Error('只有教师账号可以同步数字校园钥匙'), { code: '42501' });
            const cur = getKeys();
            if (!params.p_manifest) return { status: 'ok', version: (cur && cur.version) || '' };
            setKeys({ version: String(params.p_version || ''), manifest: params.p_manifest });
            return { status: 'ok', version: String(params.p_version || ''), updated: true };
          }
          if (name === 'ck_campus_student_open') {
            const keys = getKeys();
            const sh = getShare();
            const forceStu = typeof location !== 'undefined' && new URLSearchParams(location.search).get('as') === 'student';
            const actTeacher = isTeacher && !forceStu;
            if (!actTeacher) {
              const best = hasActiveStudent(params.p_sid);
              if (!best) return { status: 'login' };
              if (best.isAudit) return { status: 'audit' };
              if (!best.active) return { status: 'need_activation' };
              if (!sh.student_visible) return { status: 'closed' };
            }
            if (!keys || !keys.manifest || !keys.manifest.shared || !keys.manifest.pure) return { status: 'nokeys' };
            if (sh.student_quidditch) {
              if (!keys.manifest.quidditch || !keys.manifest.worker) return { status: 'nokeys' };
              return {
                status: 'ok', is_teacher: actTeacher, with_quidditch: true, version: keys.version,
                student_rev: sh.student_rev, kick_rev: sh.kick_rev, require_create_code: false,
                socket_url: sh.socket_url || '',
                shared: keys.manifest.shared, quidditch: keys.manifest.quidditch, sky: keys.manifest.sky || null, worker: keys.manifest.worker
              };
            }
            return {
              status: 'ok', is_teacher: actTeacher, with_quidditch: false, version: keys.version,
              student_rev: sh.student_rev, shared: keys.manifest.shared, pure: keys.manifest.pure
            };
          }
          if (name === 'ck_campus_student_heartbeat') {
            const sh = getShare();
            const forceStu = typeof location !== 'undefined' && new URLSearchParams(location.search).get('as') === 'student';
            const actTeacher = isTeacher && !forceStu;
            if (actTeacher) {
              return { status: 'ok', student_visible: sh.student_visible, student_quidditch: sh.student_quidditch, student_rev: sh.student_rev };
            }
            if (!sh.student_visible) {
              return { status: 'closed', student_visible: false, student_quidditch: sh.student_quidditch, student_rev: sh.student_rev };
            }
            if (params.p_student_rev != null && Number(params.p_student_rev) !== Number(sh.student_rev)) {
              return { status: 'mode_changed', student_visible: sh.student_visible, student_quidditch: sh.student_quidditch, student_rev: sh.student_rev };
            }
            return { status: 'ok', student_visible: sh.student_visible, student_quidditch: sh.student_quidditch, student_rev: sh.student_rev };
          }
          if (name === 'ck_campus_share_admin') {
            if (!isTeacher) throw Object.assign(new Error('只有教师账号可以管理分享安全设置'), { code: '42501' });
            const sh = getShare();
            const act = String(params.p_action || 'get');
            const arg = params.p_payload || {};
            const clearRoomsByShare = (onlyExternal) => {
              const rooms = getRooms();
              const dropped = new Set();
              const kept = rooms.filter((r) => {
                const match = onlyExternal ? Number(r.share_rev || 0) > 0 : Number(r.share_rev || 0) === 0;
                if (match) { dropped.add(r.code); return false; }
                return true;
              });
              setRooms(kept);
              if (dropped.size) setSignals(getSignals().filter((s) => !dropped.has(s.room_code)));
            };
            if (act === 'set_student') {
              const nextVis = typeof arg.student_visible === 'boolean' ? arg.student_visible : sh.student_visible;
              const nextQuid = typeof arg.student_quidditch === 'boolean' ? arg.student_quidditch : sh.student_quidditch;
              if (nextVis !== sh.student_visible || nextQuid !== sh.student_quidditch) {
                sh.student_visible = nextVis;
                sh.student_quidditch = nextQuid;
                sh.student_rev = (sh.student_rev || 1) + 1;
              }
              setShare(sh);
              if (!sh.student_visible || !sh.student_quidditch) clearRoomsByShare(false);
            } else if (act === 'toggle') {
              sh.enabled = typeof arg.enabled === 'boolean' ? arg.enabled : !sh.enabled;
              if (sh.enabled && sh.expires_at && Date.parse(sh.expires_at) <= Date.now()) sh.expires_at = null;
              if (!sh.enabled) { sh.kick_rev = (sh.kick_rev || 1) + 1; clearRoomsByShare(true); }
              setShare(sh);
            } else if (act === 'rotate') {
              sh.token = randTok(32);
              sh.share_rev = (sh.share_rev || 1) + 1;
              sh.kick_rev = (sh.kick_rev || 1) + 1;
              if (typeof arg.enabled === 'boolean') sh.enabled = arg.enabled;
              else sh.enabled = true;
              if (sh.expires_at && Date.parse(sh.expires_at) <= Date.now()) sh.expires_at = null;
              setShare(sh);
              clearRoomsByShare(true);
            } else if (act === 'kick_all') {
              sh.kick_rev = (sh.kick_rev || 1) + 1;
              setShare(sh);
              setRooms([]);
              setSignals([]);
            } else if (act === 'configure') {
              const sock = String(arg.socket_url != null ? arg.socket_url : sh.socket_url || '').trim();
              if (sock && !/^wss:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[^\s"'<>#]*)?$/.test(sock)) {
                return { status: 'bad_socket', message: '自定义联机地址必须是以 wss:// 开头的有效 WebSocket 地址' };
              }
              sh.socket_url = sock;
              if (arg.create_code != null) sh.create_code = String(arg.create_code).trim().slice(0, 64);
              if (arg.max_rooms != null) sh.max_rooms = Math.max(1, Math.min(50, Number(arg.max_rooms) || 12));
              if (typeof arg.default_sky === 'boolean') sh.default_sky = arg.default_sky;
              if (typeof arg.enabled === 'boolean') sh.enabled = arg.enabled;
              const nextVis = typeof arg.student_visible === 'boolean' ? arg.student_visible : sh.student_visible;
              const nextQuid = typeof arg.student_quidditch === 'boolean' ? arg.student_quidditch : sh.student_quidditch;
              if (nextVis !== sh.student_visible || nextQuid !== sh.student_quidditch) {
                sh.student_visible = nextVis;
                sh.student_quidditch = nextQuid;
                sh.student_rev = (sh.student_rev || 1) + 1;
              }
              if ('expires_hours' in arg) {
                const h = Number(arg.expires_hours);
                sh.expires_at = (!arg.expires_hours || !h) ? null : new Date(Date.now() + h * 3600000).toISOString();
              }
              if (!sh.enabled) clearRoomsByShare(true);
              if (!sh.student_visible || !sh.student_quidditch) clearRoomsByShare(false);
              setShare(sh);
            }
            const rooms = getRooms();
            const keys = getKeys();
            return {
              status: 'ok', enabled: sh.enabled, token: sh.token, share_rev: sh.share_rev, kick_rev: sh.kick_rev,
              expires_at: sh.expires_at, create_code: sh.create_code, max_rooms: sh.max_rooms,
              socket_url: sh.socket_url, default_sky: sh.default_sky,
              student_visible: sh.student_visible, student_quidditch: sh.student_quidditch, student_rev: sh.student_rev,
              active_rooms: rooms.length, rooms, keys_version: (keys && keys.version) || ''
            };
          }
          if (name === 'ck_campus_quidditch_open') {
            if (String(params.p_token || '').trim() === '__student__' && !isTeacher) return { status: 'invalid' };
            const acc = checkShare(params.p_token);
            if (!acc.ok) return { status: acc.status };
            const keys = getKeys();
            if (!keys || !keys.manifest || !keys.manifest.quidditch || !keys.manifest.worker) return { status: 'nokeys' };
            return {
              status: 'ok', is_teacher: acc.is_teacher, version: keys.version,
              share_rev: acc.share.share_rev, kick_rev: acc.share.kick_rev, expires_at: acc.share.expires_at,
              require_create_code: Boolean(acc.share.create_code && !acc.is_teacher),
              socket_url: acc.share.socket_url || '',
              shared: keys.manifest.shared, quidditch: keys.manifest.quidditch, sky: keys.manifest.sky || null, worker: keys.manifest.worker
            };
          }
          if (name === 'ck_campus_quidditch_heartbeat') {
            const acc = checkShare(params.p_token);
            if (!acc.ok) return { status: 'revoked', reason: acc.status };
            if (acc.is_student) {
              if (params.p_share_rev != null && Number(params.p_share_rev) !== Number(acc.share.student_rev)) {
                return { status: 'revoked', reason: 'student_changed' };
              }
            } else if (!acc.is_teacher && params.p_share_rev != null && Number(params.p_share_rev) !== Number(acc.share.share_rev)) {
              return { status: 'revoked', reason: 'rotated' };
            }
            if (params.p_kick_rev != null && Number(params.p_kick_rev) !== Number(acc.share.kick_rev)) {
              return { status: 'kicked', kick_rev: acc.share.kick_rev, share_rev: acc.share.share_rev };
            }
            if (params.p_room_code && params.p_host_peer) {
              const rooms = getRooms();
              const r = rooms.find((x) => x.code === String(params.p_room_code).toUpperCase() && x.host_peer === params.p_host_peer);
              if (r) {
                r.hb = Date.now();
                if (params.p_stage) r.stage = params.p_stage;
                if (params.p_players != null) r.players = Number(params.p_players) || 1;
                setRooms(rooms);
              }
            }
            return { status: 'ok', share_rev: acc.is_student ? 0 : acc.share.share_rev, student_rev: acc.share.student_rev, kick_rev: acc.share.kick_rev };
          }
          if (name === 'ck_campus_room_create') {
            const acc = checkShare(params.p_token);
            if (!acc.ok) return { status: 'revoked', reason: '分享链接已关闭或已失效，无法创建房间' };
            if (acc.share.create_code && !acc.is_teacher && !acc.is_student && String(params.p_passcode || '') !== acc.share.create_code) {
              return { status: 'require_code', requireCode: true, reason: params.p_passcode ? '开房口令有误' : '老师开启了开房口令保护，请输入开房口令' };
            }
            const rooms = getRooms().filter((x) => x.host_peer !== params.p_host_peer);
            if (rooms.length >= (acc.share.max_rooms || 12)) return { status: 'full', reason: '当前在线球场已满' };
            let code = '';
            do { code = randTok(6, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'); } while (rooms.some((x) => x.code === code));
            const ckey = randTok(24);
            const roomRev = acc.is_student ? 0 : acc.share.share_rev;
            rooms.push({
              code, channel_key: ckey, host_uid: uid, host_peer: params.p_host_peer,
              mode: params.p_mode || 'cup', level: Number(params.p_level) || 1, stage: 'lobby', players: 1,
              share_rev: roomRev, kick_rev: acc.share.kick_rev, created_at: new Date().toISOString(), hb: Date.now()
            });
            setRooms(rooms);
            return { status: 'ok', code, host_peer: params.p_host_peer, channel_key: ckey, share_rev: roomRev, kick_rev: acc.share.kick_rev };
          }
          if (name === 'ck_campus_room_join') {
            const acc = checkShare(params.p_token);
            if (!acc.ok) return { status: 'revoked', reason: '分享链接已关闭或已失效，无法加入房间' };
            const code = String(params.p_code || '').trim().toUpperCase();
            const room = getRooms().find((x) => x.code === code);
            if (!room) return { status: 'not_found', reason: '没有找到这个房间，请核对 6 位房间码' };
            return { status: 'ok', code: room.code, host_peer: room.host_peer, channel_key: room.channel_key, share_rev: room.share_rev, kick_rev: room.kick_rev };
          }
          if (name === 'ck_campus_room_signal') {
            const acc = checkShare(params.p_token);
            if (!acc.ok) return { status: 'revoked' };
            const code = String(params.p_code || '').trim().toUpperCase();
            const room = getRooms().find((x) => x.code === code && x.channel_key === params.p_channel_key);
            if (!room) return { status: 'gone' };
            const sigs = getSignals();
            const id = sigs.length ? Math.max(...sigs.map((s) => s.id)) + 1 : 1;
            sigs.push({ id, room_code: code, from: params.p_from_peer, to: params.p_to_peer || '*', kind: params.p_kind, payload: params.p_payload || {}, at: Date.now() });
            setSignals(sigs);
            return { status: 'ok', id };
          }
          if (name === 'ck_campus_room_poll') {
            const acc = checkShare(params.p_token);
            if (!acc.ok) return { status: 'revoked' };
            const code = String(params.p_code || '').trim().toUpperCase();
            const room = getRooms().find((x) => x.code === code && x.channel_key === params.p_channel_key);
            if (!room) return { status: 'gone' };
            const after = Number(params.p_after_id) || 0;
            const msgs = getSignals().filter((s) => s.room_code === code && s.id > after && s.from !== params.p_peer && (s.to === params.p_peer || s.to === '*'));
            const last = msgs.length ? msgs[msgs.length - 1].id : after;
            return { status: 'ok', last_id: last, messages: msgs };
          }
          if (name === 'ck_campus_room_leave') {
            const code = String(params.p_code || '').trim().toUpperCase();
            const rooms = getRooms();
            const idx = rooms.findIndex((x) => x.code === code && x.channel_key === params.p_channel_key);
            if (idx >= 0 && rooms[idx].host_peer === params.p_peer) {
              rooms.splice(idx, 1);
              setRooms(rooms);
              setSignals(getSignals().filter((s) => s.room_code !== code));
            }
            return { status: 'ok' };
          }
        }
        // 星夜圣诞树安全分享与密文分片模拟（2026-12-24 阶段 434）
        if (/^ck_startree_/.test(name)) {
          const isTeacher = Boolean(localStorage.getItem(prefix + 'teacher'));
          const randTok = (n = 32) => {
            const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
            const u = new Uint8Array(n);
            crypto.getRandomValues(u);
            let out = '';
            for (let i = 0; i < n; i++) out += alphabet[u[i] % alphabet.length];
            return out;
          };
          const getKeys = () => {
            try { return JSON.parse(localStorage.getItem(prefix + 'startree_keys') || 'null'); } catch (_) { return null; }
          };
          const setKeys = (obj) => localStorage.setItem(prefix + 'startree_keys', JSON.stringify(obj));
          const getShare = () => {
            let row = null;
            try { row = JSON.parse(localStorage.getItem(prefix + 'startree_share') || 'null'); } catch (_) {}
            if (!row || !row.token) {
              row = { enabled: true, token: randTok(32), share_rev: 1, expires_at: null, passcode: '' };
              localStorage.setItem(prefix + 'startree_share', JSON.stringify(row));
            }
            if (row.enabled && row.expires_at && Date.parse(row.expires_at) <= Date.now()) {
              row.enabled = false;
              localStorage.setItem(prefix + 'startree_share', JSON.stringify(row));
            }
            return row;
          };
          const setShare = (row) => localStorage.setItem(prefix + 'startree_share', JSON.stringify(row));
          const forceGuest = typeof location !== 'undefined' && new URLSearchParams(location.search).get('guest') === '1';

          if (name === 'ck_startree_load_keys') {
            if (!isTeacher) throw Object.assign(new Error('只有教师账号可以同步星夜圣诞树钥匙'), { code: '42501' });
            const cur = getKeys();
            if (!params.p_manifest) return { status: 'ok', version: (cur && cur.version) || '' };
            setKeys({ version: String(params.p_version || ''), manifest: params.p_manifest });
            return { status: 'ok', version: String(params.p_version || ''), updated: true };
          }
          if (name === 'ck_startree_share_admin') {
            if (!isTeacher) throw Object.assign(new Error('只有教师账号可以管理星夜圣诞树分享安全设置'), { code: '42501' });
            const sh = getShare();
            const act = String(params.p_action || 'get');
            const arg = params.p_payload || {};
            if (act === 'toggle') {
              sh.enabled = typeof arg.enabled === 'boolean' ? arg.enabled : !sh.enabled;
              if (sh.enabled && sh.expires_at && Date.parse(sh.expires_at) <= Date.now()) sh.expires_at = null;
              setShare(sh);
            } else if (act === 'rotate') {
              sh.token = randTok(32);
              sh.share_rev = (sh.share_rev || 1) + 1;
              sh.enabled = typeof arg.enabled === 'boolean' ? arg.enabled : true;
              if (sh.expires_at && Date.parse(sh.expires_at) <= Date.now()) sh.expires_at = null;
              setShare(sh);
            } else if (act === 'configure') {
              if (arg.passcode != null) sh.passcode = String(arg.passcode).trim().slice(0, 64);
              if (typeof arg.enabled === 'boolean') sh.enabled = arg.enabled;
              if ('expires_hours' in arg) {
                const h = Number(arg.expires_hours);
                sh.expires_at = (!arg.expires_hours || !h) ? null : new Date(Date.now() + h * 3600000).toISOString();
              }
              setShare(sh);
            }
            const keys = getKeys();
            return {
              status: 'ok', enabled: sh.enabled, token: sh.token, share_rev: sh.share_rev,
              expires_at: sh.expires_at, passcode: sh.passcode || '', keys_version: (keys && keys.version) || ''
            };
          }
          if (name === 'ck_startree_open') {
            const sh = getShare();
            const teacherDirect = isTeacher && !forceGuest;
            if (!teacherDirect) {
              if (!sh.enabled) {
                return { status: (sh.expires_at && Date.parse(sh.expires_at) <= Date.now()) ? 'expired' : 'stopped' };
              }
              const tok = String(params.p_token || '').trim();
              if (!/^[A-Za-z0-9]{24,64}$/.test(tok) || tok !== sh.token) return { status: 'invalid' };
              if (sh.passcode) {
                const pass = String(params.p_passcode || '').trim();
                if (!pass) return { status: 'need_passcode', share_rev: sh.share_rev };
                if (pass !== sh.passcode) return { status: 'bad_passcode' };
              }
            }
            const keys = getKeys();
            if (!keys || !keys.manifest || !keys.manifest.app || !keys.manifest.sky || !keys.manifest.wasm || !keys.manifest.model) {
              return { status: 'nokeys' };
            }
            return {
              status: 'ok', is_teacher: teacherDirect, version: keys.version,
              share_rev: sh.share_rev, expires_at: sh.expires_at,
              app: keys.manifest.app, sky: keys.manifest.sky, wasm: keys.manifest.wasm, model: keys.manifest.model
            };
          }
          if (name === 'ck_startree_heartbeat') {
            const sh = getShare();
            const teacherDirect = isTeacher && !forceGuest;
            if (teacherDirect) return { status: 'ok', share_rev: sh.share_rev };
            if (!sh.enabled) {
              return { status: 'revoked', reason: (sh.expires_at && Date.parse(sh.expires_at) <= Date.now()) ? 'expired' : 'stopped' };
            }
            const tok = String(params.p_token || '').trim();
            if (!/^[A-Za-z0-9]{24,64}$/.test(tok) || tok !== sh.token) return { status: 'revoked', reason: 'rotated' };
            if (params.p_share_rev != null && Number(params.p_share_rev) !== Number(sh.share_rev)) return { status: 'revoked', reason: 'rotated' };
            return { status: 'ok', share_rev: sh.share_rev };
          }
        }
        // 学生端：新班级首课灵根测试与宗门分院（必须在 teacherOnly() 之前，供匿名登录学生调用）
        if (name === 'ck_lgtest_state' || name === 'ck_lgtest_submit') {
          const uid = await this.ensureAnonymous();
          const wantSid = params.p_sid ? sidKey(params.p_sid) : '';
          let classId = params.p_class != null ? params.p_class : null;
          if (classId == null && params.p_classroom != null) {
            const rm = read('classrooms').find((r) => String(r.id) === String(params.p_classroom));
            if (rm) classId = rm.class_id;
          }
          const k = classId != null ? read('classes').find((c) => String(c.id) === String(classId)) : null;
          if (!k || !['xjp-economy', 'political-economy', 'judicial-finance'].includes(k.course)) {
            return { status: name === 'ck_lgtest_state' ? 'none' : 'gone' };
          }
          if (classStudentsClosed(k.id, k.course)) return { status: 'closed' };
          const devices = read('devices');
          let dev = devices.filter((d) => d.owner === uid && String(d.class_id) === String(k.id) && (!wantSid || sidKey(d.sid) === wantSid))
            .sort((a, b) => Date.parse(b.last_at || 0) - Date.parse(a.last_at || 0))[0];
          let sid = dev ? sidKey(dev.sid) : '';
          if (!sid) {
            const cRooms = new Set(read('classrooms').filter((r) => String(r.class_id) === String(k.id)).map((r) => String(r.id)));
            const ci = read('checkins').filter((c) => c.owner === uid && c.verified && !c.auditor
              && (params.p_classroom != null ? String(c.classroom) === String(params.p_classroom) : cRooms.has(String(c.classroom)))
              && (!wantSid || sidKey(c.sid) === wantSid))
              .sort((a, b) => Number(b.id) - Number(a.id))[0];
            if (ci) sid = sidKey(ci.sid);
          }
          if (!sid) return { status: name === 'ck_lgtest_state' ? 'none' : 'login' };
          const rosterPerson = (Array.isArray(k.roster) ? k.roster : []).find((p) => sidKey(p.sid) === sid);
          const acts = read('activations');
          const classActive = !k.join_code || acts.some((a) => String(a.class_id) === String(k.id) && sidKey(a.sid) === sid);
          if (!rosterPerson || !classActive) return { status: name === 'ck_lgtest_state' ? 'none' : 'not_member' };
          const sName = rosterPerson.name || '';
          const tests = read('linggentests');
          const existing = tests.find((t) => t.course === k.course && String(t.class_id) === String(k.id) && sidKey(t.sid) === sid);
          const safeOut = (row) => ({
            class_id: row.class_id, course: row.course, class_name: k.name, sid: row.sid, name: row.name || sName,
            base_score: row.base_score, base_correct: row.base_correct, base_total: row.base_total,
            lg_tier: row.lg_tier, lg_name: row.lg_name, color_primary: row.color_primary, color_scores: row.color_scores,
            preferred_sect: row.preferred_sect, assigned_sect: row.assigned_sect, balanced: Boolean(row.balanced), sort_reason: row.sort_reason,
          });
          if (name === 'ck_lgtest_state') {
            if (existing) return { status: 'done', result: safeOut(existing) };
            if (!k.linggen_test_enabled) return { status: 'none' };
            return { status: 'pending', class_id: k.id, course: k.course, class_name: k.name, sid, name: sName };
          }
          if (existing) return { status: 'ok', already: true, ...safeOut(existing) };
          if (!k.linggen_test_enabled) return { status: 'disabled' };
          const arg = params.p_payload && typeof params.p_payload === 'object' ? params.p_payload : {};
          const baseArr = Array.isArray(arg.base_answers) ? arg.base_answers : [];
          const colArr = Array.isArray(arg.color_answers) ? arg.color_answers : [];
          const mhArr = Array.isArray(arg.mh_answers) ? arg.mh_answers : [];
          if (baseArr.length !== 8 || colArr.length !== 6 || mhArr.length !== 6) {
            return { status: 'invalid', message: '请完整回答全部测试题目后再提交' };
          }
          const keys = k.course === 'political-economy' ? [0, 2, 1, 3, 2, 0, 3, 1] : k.course === 'judicial-finance' ? [1, 0, 2, 1, 3, 0, 2, 1] : [1, 2, 0, 3, 1, 0, 2, 3];
          let correct = 0;
          for (let i = 0; i < 8; i += 1) {
            const pick = Number(baseArr[i]);
            if (!Number.isInteger(pick) || pick < 0 || pick > 3) return { status: 'invalid', message: '先修探底题存在未作答项' };
            if (pick === keys[i]) correct += 1;
          }
          const baseScore = Math.round((correct * 100) / 8);
          const lgTier = baseScore >= 90 ? 4 : baseScore >= 75 ? 3 : baseScore >= 60 ? 2 : baseScore >= 40 ? 1 : 0;
          const lgName = ['伪灵根', '下品三灵根', '中品双灵根', '上品单灵根', '天灵根'][lgTier];
          const colorScores = { red: 0, blue: 0, green: 0, yellow: 0 };
          for (let i = 0; i < 6; i += 1) {
            const c = String(colArr[i] || '').trim().toLowerCase();
            if (!(c in colorScores)) return { status: 'invalid', message: '性格色彩题存在未作答项' };
            colorScores[c] += 1;
          }
          const m = [];
          let mhRaw = 0;
          let highCnt = 0;
          for (let i = 0; i < 6; i += 1) {
            const v = Number(mhArr[i]);
            if (!Number.isInteger(v) || v < 0 || v > 3) return { status: 'invalid', message: '心境自察题存在未作答项' };
            m.push(v);
            mhRaw += v;
            if (v >= 2) highCnt += 1;
          }
          const mhScore = Math.max(0, Math.min(100, Math.round(((18 - mhRaw) * 100) / 18)));
          const mhFlags = [];
          if (m[0] >= 2) mhFlags.push('情绪低落与兴趣减退');
          if (m[1] >= 2) mhFlags.push('持续焦虑紧绷');
          if (m[2] >= 2) mhFlags.push('睡眠与精力不足');
          if (m[3] >= 2) mhFlags.push('社交疏离与求助顾虑');
          if (m[4] >= 2) mhFlags.push('学业适应承压');
          if (m[5] >= 2) mhFlags.push('无助感与过度自责');
          const mhLevel = (m[0] >= 3 || m[5] >= 3 || (m[0] + m[1]) >= 4 || (m[0] + m[5]) >= 4 || mhScore < 56) ? 'care'
            : (mhScore < 74 || highCnt >= 2 || m[1] >= 3 || m[3] >= 3) ? 'watch' : 'normal';
          const mhDetail = { mood: m[0] + m[5], anxiety: m[1] + m[4], sleep: m[2], social: m[3], items: m };

          const sectKeys = ['fengxia', 'xuanyue', 'lingxi', 'xinglan'];
          const aff = [
            (colorScores.red * 100) / 6,
            (colorScores.blue * 100) / 6,
            (colorScores.green * 100) / 6,
            (colorScores.yellow * 100) / 6,
          ];
          const members = read('sectmembers');
          const clsTests = tests.filter((t) => t.course === k.course && String(t.class_id) === String(k.id));
          const hpts = sectKeys.map((sk) => members.filter((r) => r.course === k.course && r.sect === sk).reduce((a, b) => a + (Number(b.points) || 0), 0));
          const ccnt = sectKeys.map((sk) => clsTests.filter((t) => t.assigned_sect === sk).length);
          const chi = sectKeys.map((sk) => clsTests.filter((t) => t.assigned_sect === sk && Number(t.lg_tier) >= 3).length);
          const wPts = Math.max(...hpts) > Math.min(...hpts) ? 0.55 : 0;
          const wHi = Math.max(...chi) > Math.min(...chi) ? 0.25 : 0;
          const wCnt = Math.max(...ccnt) > Math.min(...ccnt) ? 0.20 : 0;
          const wSum = wPts + wHi + wCnt;
          const norm = (arr, i) => {
            const lo = Math.min(...arr);
            const hi = Math.max(...arr);
            return hi > lo ? (arr[i] - lo) / (hi - lo) : 0;
          };
          const avgCnt = ccnt.reduce((a, b) => a + b, 0) / 4;
          const need = sectKeys.map((_, i) => {
            const str = wSum > 0 ? (wPts * norm(hpts, i) + wHi * norm(chi, i) + wCnt * norm(ccnt, i)) / wSum : 0.5;
            return (1 - str) * 100;
          });
          let prefIdx = 0;
          let prefVal = -1;
          let bestIdx = 0;
          let bestVal = -1;
          for (let i = 0; i < 4; i += 1) {
            const pv = aff[i] * 1000 + need[i];
            if (pv > prefVal) { prefVal = pv; prefIdx = i; }
            const crowd = ccnt[i] >= avgCnt + 2 ? (lgTier >= 3 ? 18 : lgTier === 2 ? 15 : 12) : 0;
            const wA = lgTier >= 3 ? 0.42 : lgTier === 2 ? 0.62 : 0.78;
            const bv = wA * aff[i] + (1 - wA) * need[i] - crowd;
            if (bv > bestVal) { bestVal = bv; bestIdx = i; }
          }
          const preferredSect = sectKeys[prefIdx];
          const assignedSect = sectKeys[bestIdx];
          const balanced = assignedSect !== preferredSect;
          const colorPrimary = ['red', 'blue', 'green', 'yellow'][prefIdx];
          const colLabel = { red: '笃行红脉（行动热忱）', blue: '明察蓝脉（严谨思辨）', green: '润物绿脉（温和协作）', yellow: '破局黄脉（统筹全局）' }[colorPrimary];
          const secMeta = SECTS.find((s) => s.key === assignedSect) || SECTS[0];
          const sortReason = !balanced
            ? `测灵玉盘映出你骨子里的「${colLabel}」，与「${secMeta.name}」的宗风「${secMeta.way}」一拍即合——分院帽毫不犹豫地喊出了「${secMeta.name}」之名！`
            : lgTier >= 3
              ? `测灵台既看到了你身上的「${colLabel}」，更看重你难得的「${lgName}」潜质！分院帽略作沉吟后将你敕封入「${secMeta.name}」，期待你以扎实悟性成为本宗中坚，与同门共兴气象！`
              : `测灵台感应到你兼具多元灵脉，分院帽综合考量后，认为「${secMeta.name}」的「${secMeta.way}」最能助你扬长补短，在同门切磋中稳步精进！`;
          const nowIso = new Date().toISOString();
          const saved = {
            id: nextId(tests), course: k.course, class_id: Number(k.id) || k.id, sid, name: sName,
            base_score: baseScore, base_correct: correct, base_total: 8, lg_tier: lgTier, lg_name: lgName,
            color_primary: colorPrimary, color_scores: colorScores, preferred_sect: preferredSect,
            assigned_sect: assignedSect, balanced, sort_reason: sortReason,
            mh_score: mhScore, mh_level: mhLevel, mh_flags: mhFlags, mh_detail: mhDetail,
            answers: { base: baseArr, color: colArr, mh: mhArr },
            teacher_care_status: '', teacher_note: '', created_at: nowIso, updated_at: nowIso,
          };
          tests.push(saved);
          write('linggentests', tests);
          if (!members.some((r) => r.course === k.course && String(r.class_id) === String(k.id) && sidKey(r.sid) === sid)) {
            members.push({
              id: nextId(members), course: k.course, class_id: Number(k.id) || k.id, class_name: k.name,
              sid, name: sName.slice(0, 20), sect: assignedSect, points: 0, realm: 0, changes: 0, joined_at: nowIso, updated_at: nowIso,
            });
            write('sectmembers', members);
          }
          return { status: 'ok', already: false, ...safeOut(saved) };
        }
        teacherOnly();
        // 学生版测试页：教师以“王不凡”的名义发弹幕、祭出法宝（规则同 cloudbase-pg.sql 的 ck_test_danmaku；owner 用本机匿名身份，便于“我发过的弹幕”）
        if (name === 'ck_test_danmaku') {
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom) && row.is_current && row.submissions_open && row.danmaku !== 'off');
          if (!room) throw Object.assign(new Error('老师未开放弹幕'), { code: '42501' });
          const rows = read('danmaku');
          const base = { id: Math.random().toString(36).slice(2), owner: await this.ensureAnonymous(), course: room.course, classroom: room.id, name: '王不凡', sid: 'WBF0001', ts: Date.now() };
          if (params.p_gift) {
            const gift = GIFTS.find((item) => item.id === params.p_gift);
            if (!gift) throw new Error('没有这件法宝');
            rows.push({ ...base, text: gift.name, status: 'shown', gift: gift.id });
          } else {
            const text = String(params.p_text || '').trim();
            if (!text || text.length > 80) throw new Error('弹幕应为 1—80 字');
            rows.push({ ...base, text, status: 'new', ...(params.p_color ? { color: params.p_color } : {}) });
          }
          write('danmaku', rows);
          return true;
        }
        if (name === 'ck_stop_item') {
          const item = String(params.p_item || '');
          if (!/^[A-Za-z0-9][A-Za-z0-9:._-]{0,46}[*]?$/.test(item)) throw new Error('题目编号不正确');
          if (!read('classrooms').some((row) => String(row.id) === String(params.p_classroom))) throw new Error('课堂不存在');
          const rows = read('stops').filter((row) => !(String(row.classroom) === String(params.p_classroom) && row.item === item));
          if (params.p_stop) rows.push({ classroom: params.p_classroom, item, created_at: new Date().toISOString() });
          write('stops', rows);
          return stopsOf(params.p_classroom);
        }
        const sameGroup = (row, course, classId) => row.course === course && String(row.class_id || '') === String(classId || '');
        if (name === 'ck_publish') {
          const rows = read('classrooms');
          if (!params.p_keep) rows.forEach((row) => { if (sameGroup(row, params.p_course, params.p_class)) row.is_current = false; });
          const now = new Date().toISOString();
          const room = { id: Math.max(Date.now(), ...rows.map((row) => Number(row.id) + 1 || 0)), course: params.p_course, code: newCode(), name: String(params.p_name).trim(),
            chapter: params.p_chapter, case_no: Number(params.p_case) || null, is_current: true, submissions_open: true, danmaku: 'direct', class_id: params.p_class || null, created_at: now, updated_at: now };
          rows.push(room);
          write('classrooms', rows);
          return { ...room };
        }
        // 2026-12-17 阶段 407：发布后待开放（规则同 cloudbase-pg-20261217-发布后待开放.sql）
        if (name === 'ck_publish_locked') {
          const row = await this.rpc('ck_publish', params);
          const rows = read('classrooms');
          rows.forEach((x) => { if (String(x.id) === String(row.id)) x.entry_open = false; });
          write('classrooms', rows);
          return { ...row, entry_open: false };
        }
        if (name === 'ck_set_entry') return updateRoom(params.p_classroom, (room) => { room.entry_open = params.p_open !== false; });
        if (name === 'ck_set_current') {
          return updateRoom(params.p_classroom, (room, rows) => {
            if (params.p_current) room.submissions_open = true;   // 2026-10-28 起一个班可以同时开放几个课堂，不再停止其他课堂
            room.is_current = Boolean(params.p_current);
          });
        }
        if (name === 'ck_create_class') {
          const rows = read('classes');
          const nameText = String(params.p_name || '').trim();
          if (!nameText) throw new Error('请填写班级名称');
          if (rows.some((row) => row.course === params.p_course && row.name === nameText)) throw new Error('duplicate key value violates unique constraint (mock)');
          const now = new Date().toISOString();
          const row = { id: Math.max(Date.now(), ...rows.map((item) => Number(item.id) + 1 || 0)), course: params.p_course, name: nameText, roster: [], created_at: now, updated_at: now,
            join_code: newJoinCode(rows) };   // 2026-12-09 阶段 377：新建的班级自动带班级启用码
          rows.push(row);
          write('classes', rows);
          return { ...row };
        }
        const updateClass = (id, change) => {
          const rows = read('classes');
          const row = rows.find((item) => String(item.id) === String(id));
          if (!row) throw new Error('班级不存在');
          change(row);
          row.updated_at = new Date().toISOString();
          write('classes', rows);
          return { ...row };
        };
        if (name === 'ck_rename_class') return updateClass(params.p_class, (row) => { row.name = String(params.p_name || '').trim(); });
        // 班级上课范围（规则同 cloudbase-pg.sql 的 ck_set_class_units：空＝全部）
        if (name === 'ck_set_class_units') {
          const list = Array.from(new Set(params.p_units || [])).sort();
          if (list.length > 60 || list.some((u) => !/^(ch|case)\d{2}$/.test(u))) throw new Error('上课范围不正确');
          return updateClass(params.p_class, (row) => { row.units = list.length ? list : null; });
        }
        // 投票器（规则同 cloudbase-pg.sql 的 ck_poll_open / ck_poll_close / ck_poll_live / ck_poll_vote）
        if (name === 'ck_poll_open') {
          teacherOnly();
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room) throw new Error('课堂不存在');
          const options = params.p_options;
          if (!Array.isArray(options) || options.length < 2 || options.length > 6 || options.some((o) => typeof o !== 'string' || !o.trim() || o.trim().length > 12)) {
            throw new Error('选项要有 2—6 个，每个 1—12 个字');
          }
          const rows = read('polls');
          const now = new Date().toISOString();
          rows.forEach((row) => { if (String(row.classroom) === String(room.id) && row.status === 'open') { row.status = 'closed'; row.closed_at = now; } });
          const row = { id: nextId(rows), course: room.course, classroom: room.id, question: String(params.p_question || '').trim().slice(0, 80) || null,
            options, status: 'open', reveal: false, created_at: now, closed_at: null };
          rows.push(row);
          write('polls', rows);
          return { ...row };
        }
        if (name === 'ck_poll_close') {
          teacherOnly();
          const rows = read('polls');
          const row = rows.find((item) => String(item.id) === String(params.p_poll));
          if (!row) throw new Error('这次投票已经不在了');
          row.status = 'closed';
          row.closed_at = row.closed_at || new Date().toISOString();
          row.reveal = params.p_reveal !== false;
          write('polls', rows);
          return { ...row };
        }
        if (name === 'ck_poll_live') {
          const uid = await this.ensureAnonymous();   // 本机测试时教师和学生共用一个浏览器：“本人投的”按学生身份认（与 ck_poll_vote 相同）
          const poll = read('polls').filter((row) => String(row.classroom) === String(params.p_classroom)
            && (row.status === 'open' || Date.now() - Date.parse(row.closed_at) < 180000)).sort((a, b) => Number(b.id) - Number(a.id))[0];
          if (!poll) return null;
          const votes = read('pollvotes').filter((v) => String(v.poll) === String(poll.id));
          const mine = votes.find((v) => v.owner === uid);
          return { poll: poll.id, question: poll.question, options: poll.options, status: poll.status, mine: mine ? mine.choice : null,
            counts: poll.status === 'closed' && poll.reveal ? poll.options.map((_, i) => votes.filter((v) => v.choice === i).length) : null };
        }
        if (name === 'ck_poll_vote') {
          const uid = await this.ensureAnonymous();
          const poll = read('polls').find((row) => String(row.id) === String(params.p_poll));
          const room = poll && read('classrooms').find((row) => String(row.id) === String(poll.classroom) && row.is_current);
          if (!poll || poll.status !== 'open' || !room) return { status: 'closed' };
          const me = myCheckin(uid, poll.classroom);
          if (!me) return { status: 'login' };
          const choice = Number(params.p_choice);
          if (!(choice >= 0 && choice < poll.options.length)) throw new Error('选项不对');
          const rows = read('pollvotes').filter((v) => !(String(v.poll) === String(poll.id) && sidKey(v.sid) === sidKey(me.sid)));
          rows.push({ poll: poll.id, classroom: poll.classroom, sid: sidKey(me.sid), name: me.name, owner: uid, choice, updated_at: new Date().toISOString() });
          write('pollvotes', rows);
          return { status: 'ok', choice };
        }
        // 期中考查递交截止时间（规则同 cloudbase-pg.sql 的 ck_set_deadline / ck_room_deadline）
        if (name === 'ck_set_deadline') {
          teacherOnly();
          return updateRoom(params.p_classroom, (room) => { room.deadline = params.p_deadline || null; });
        }
        // 课表、日程（规则同 cloudbase-pg.sql 的 ck_set_class_schedule / ck_save_teacher_setting / ck_save_event）
        if (name === 'ck_set_class_gradebook') {
          teacherOnly();
          const gb = params.p_gradebook == null ? null : params.p_gradebook;
          if (gb !== null && (typeof gb !== 'object' || Array.isArray(gb) || new TextEncoder().encode(JSON.stringify(gb)).length > 200000)) {
            throw new Error('赋分与成绩数据格式不正确或超出大小上限');
          }
          const frozenAt = params.p_frozen_at || null;
          return updateClass(params.p_class, (row) => { row.gradebook = gb; row.realm_frozen_at = frozenAt; });
        }
        // 新班级首课灵根测试与宗门分院（2026-12-27 阶段 439，规则同 cloudbase-pg-20261227-灵根测试与宗门分院.sql）
        if (name === 'ck_lgtest_set_enabled') {
          teacherOnly();
          const row = updateClass(params.p_class, (k) => { k.linggen_test_enabled = Boolean(params.p_enabled); });
          return row ? { status: 'ok', class_id: row.id, course: row.course, enabled: Boolean(row.linggen_test_enabled) } : { status: 'gone' };
        }
        if (name === 'ck_lgtest_teacher_data') {
          teacherOnly();
          const k = read('classes').find((c) => String(c.id) === String(params.p_class));
          if (!k) return { status: 'gone' };
          const tests = read('linggentests').filter((t) => t.course === k.course && String(t.class_id) === String(k.id));
          const lvlOrd = { care: 0, watch: 1, normal: 2 };
          tests.sort((a, b) => (lvlOrd[a.mh_level] ?? 2) - (lvlOrd[b.mh_level] ?? 2) || (a.base_score - b.base_score) || String(a.created_at).localeCompare(String(b.created_at)));
          const members = read('sectmembers').filter((m) => m.course === k.course);
          const sects = ['fengxia', 'xuanyue', 'lingxi', 'xinglan'].map((sk) => {
            const ms = members.filter((m) => m.sect === sk);
            const ts = tests.filter((t) => t.assigned_sect === sk);
            return {
              key: sk,
              hist_points: ms.reduce((a, b) => a + (Number(b.points) || 0), 0),
              hist_members: ms.length,
              class_assigned: ts.length,
              class_high_tier: ts.filter((t) => Number(t.lg_tier) >= 3).length,
              class_balanced_in: ts.filter((t) => Boolean(t.balanced)).length,
            };
          });
          return {
            status: 'ok', class_id: k.id, course: k.course, class_name: k.name,
            enabled: Boolean(k.linggen_test_enabled),
            roster: Array.isArray(k.roster) ? k.roster : [],
            rows: tests, sects,
          };
        }
        if (name === 'ck_lgtest_teacher_care') {
          teacherOnly();
          const sid = sidKey(params.p_sid);
          const st = String(params.p_status || '').trim();
          const note = String(params.p_note || '').trim().slice(0, 500);
          if (!['', 'following', 'talked', 'watching', 'resolved'].includes(st)) return { status: 'invalid' };
          const tests = read('linggentests');
          const row = tests.find((t) => String(t.class_id) === String(params.p_class) && sidKey(t.sid) === sid);
          if (!row) return { status: 'gone' };
          row.teacher_care_status = st;
          row.teacher_note = note;
          row.updated_at = new Date().toISOString();
          write('linggentests', tests);
          return { status: 'ok', sid: row.sid, teacher_care_status: row.teacher_care_status, teacher_note: row.teacher_note, updated_at: row.updated_at };
        }
        if (name === 'ck_lgtest_reset_student') {
          teacherOnly();
          const sid = sidKey(params.p_sid);
          const tests = read('linggentests');
          const next = tests.filter((t) => !(String(t.class_id) === String(params.p_class) && sidKey(t.sid) === sid));
          const deleted = tests.length - next.length;
          if (deleted > 0) {
            write('linggentests', next);
            const members = read('sectmembers');
            write('sectmembers', members.filter((m) => !(String(m.class_id) === String(params.p_class) && sidKey(m.sid) === sid && !(Number(m.points) > 0) && !(Number(m.realm) > 0))));
          }
          return { status: 'ok', deleted };
        }
        if (name === 'ck_set_class_schedule') {
          teacherOnly();
          const plan = params.p_schedule;
          const slots = (plan && plan.slots) || [];
          if (plan && (!Array.isArray(slots) || slots.length > 14 || JSON.stringify(plan).length > 4000
            || slots.some((s) => !(s.day >= 1 && s.day <= 7) || !(s.from >= 1 && s.from <= 16) || !(s.to >= s.from && s.to <= 16)))) throw new Error('上课安排不正确');
          return updateClass(params.p_class, (row) => { row.schedule = slots.length ? plan : null; });
        }
        if (name === 'ck_save_teacher_setting') {
          teacherOnly();
          // 2026-11-18 加 adjust（课表调整），2026-12-31 加 portal（工作台首页自定义板块名称），同 cloudbase-pg.sql
          if (!['planner', 'calendar', 'adjust', 'portal'].includes(params.p_key) || !params.p_value
            || new TextEncoder().encode(JSON.stringify(params.p_value)).length > (['calendar', 'adjust'].includes(params.p_key) ? 30000 : 8000)) throw new Error('设置不正确');
          const rows = read('teachersettings').filter((row) => row.key !== params.p_key);
          rows.push({ key: params.p_key, value: params.p_value, updated_at: new Date().toISOString() });
          write('teachersettings', rows);
          return true;
        }
        if (name === 'ck_save_event') {
          teacherOnly();
          const title = String(params.p_title || '').trim();
          const time = (value) => { const text = String(value || '').trim(); if (text && !/^[0-2]\d:[0-5]\d$/.test(text)) throw new Error('时间格式应为 08:00'); return text || null; };
          if (!params.p_day || !title || title.length > 60) throw new Error('请填写日期和标题（60 字以内）');
          const rows = read('events');
          const now = new Date().toISOString();
          const fields = { day: params.p_day, start_time: time(params.p_start), end_time: time(params.p_end), title, note: String(params.p_note || '').trim().slice(0, 500) || null,
            color: params.p_color || null, done: Boolean(params.p_done), updated_at: now };
          let row = params.p_id == null ? null : rows.find((item) => String(item.id) === String(params.p_id));
          if (params.p_id != null && !row) throw new Error('这条安排已经不在了');
          if (row) Object.assign(row, fields);
          else { row = { id: nextId(rows), ...fields, created_at: now }; rows.push(row); }
          write('events', rows);
          return { ...row };
        }
        if (name === 'ck_save_roster') {
          return updateClass(params.p_class, (row) => {
            const fresh = new Set((params.p_roster || []).map((person) => sidKey(person.sid)));
            const extras = (row.roster || []).filter((person) => person.extra && !fresh.has(sidKey(person.sid)));
            row.roster = (params.p_roster || []).concat(extras);
            row.roster_updated_at = new Date().toISOString();
          });
        }
        if (name === 'ck_move_classroom') {
          return updateRoom(params.p_classroom, (room) => { room.class_id = params.p_class; });
        }
        if (name === 'ck_delete_class') {
          const ids = read('classrooms').filter((row) => String(row.class_id || '') === String(params.p_class)).map((row) => row.id);
          ['checkins', 'choices', 'answers', 'danmaku', 'homework', 'bonus', 'stops', 'reveals', 'revealholds', 'presence', 'puzzles', 'puzzleguesses', 'moods', 'examscores', 'debatemembers', 'debateposts', 'bizgames', 'bizvotes', 'fbauthors'].forEach((kind) => write(kind, read(kind).filter((row) => !ids.includes(row.classroom))));
          write('classrooms', read('classrooms').filter((row) => !ids.includes(row.id)));
          write('classes', read('classes').filter((row) => String(row.id) !== String(params.p_class)));
          ['pins', 'devices', 'requests', 'pinreqs', 'seclog', 'giftuses', 'logindays', 'linggentests'].forEach((kind) => write(kind, read(kind).filter((row) => String(row.class_id) !== String(params.p_class))));
          return ids.length;
        }
        if (name === 'ck_set_open') return updateRoom(params.p_classroom, (room) => { room.submissions_open = Boolean(params.p_open); });
        if (name === 'ck_set_danmaku') return updateRoom(params.p_classroom, (room) => { room.danmaku = params.p_mode; });
        if (name === 'ck_set_danmaku_anon') return updateRoom(params.p_classroom, (room) => { room.danmaku_anon = Boolean(params.p_anon); });
        // 学生查看、撤回自己发过的弹幕：只限本人（owner）；撤回只记下时间，记录保留
        if (name === 'ck_my_danmaku') {
          const uid = await this.ensureAnonymous();
          return read('danmaku').filter((row) => row.owner === uid && String(row.classroom) === String(params.p_classroom) && !row.withdrawn_at)
            .sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 60)
            .map((row) => ({ id: row.id, text: row.text, status: row.status, ts: row.ts, liked: Boolean(row.liked_at) }));
        }
        // 点名册编号：本人这次登录在本课堂的学号，在班级点名册里排第几（从 1 起）；不在点名册里返回 null
        if (name === 'ck_my_roster_no') {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          const klass = room && read('classes').find((row) => String(row.id) === String(room.class_id));
          if (!me || !klass) return null;
          const index = (klass.roster || []).findIndex((person) => sidKey(person.sid) === sidKey(me.sid));
          return index >= 0 ? index + 1 : null;
        }
        // 老师点赞采纳匿名建议（规则同 cloudbase-pg.sql 的 ck_adopt_feedback / ck_adopt_recount）：0／5／10／20。
        // 2026-11-20 起同一位同学 7 天内靠点赞最多得 20 修为：这里记下老师点的数（asked）和时间（liked_at），实际加多少（points）按时间顺序重算；
        // 返回的 adopted 是老师点的数，不是实际加的数（不让老师从“没加满”看出几条建议出自同一个人）
        if (name === 'ck_adopt_feedback') {
          teacherOnly();
          const points = Number(params.p_points);
          const rows = read('feedback');
          const doc = rows.find((row) => String(row.id) === String(params.p_id));
          if (!doc) throw new Error('这条建议已经删除');
          if (![0, ...EGG.adopt].includes(points)) throw new Error('修为只能选 5、10 或 20');
          const authors = read('fbauthors');
          const author = authors.find((row) => String(row.feedback_id) === String(params.p_id));
          if (!author) return { status: 'no_author', adopted: Number(doc.adopted) || 0 };
          const now = new Date().toISOString();
          doc.adopted = points;
          doc.adopted_at = points ? now : null;
          write('feedback', rows);
          const mine = (row) => row.course === author.course && String(row.class_id) === String(author.class_id) && row.sid === author.sid;
          // 本规则之前点的赞（没有 liked_at）：照原样保留（capped＝false，不重算），但算进之后 7 天的合计
          authors.filter((row) => mine(row) && (Number(row.points) || 0) > 0 && !row.liked_at).forEach((row) => {
            const old = rows.find((item) => String(item.id) === String(row.feedback_id));
            Object.assign(row, { asked: row.points, capped: false, liked_at: (old && old.adopted_at) || `${row.created_on}T00:00:00+08:00` });
          });
          if (points > 0) Object.assign(author, { asked: points, liked_at: now, capped: true });
          else Object.assign(author, { asked: 0, liked_at: null, capped: true, points: 0, notified: 0 });
          const at = (row) => Date.parse(row.liked_at);
          const span = EGG.adoptDays * 86400000;
          authors.filter((row) => mine(row) && row.capped !== false && (Number(row.asked) || 0) > 0 && row.liked_at)
            .sort((x, y) => at(x) - at(y) || Number(x.feedback_id) - Number(y.feedback_id))
            .forEach((row) => {
              const used = authors.filter((other) => mine(other) && other !== row && (Number(other.points) || 0) > 0 && other.liked_at && at(other) > at(row) - span
                && (at(other) < at(row) || (at(other) === at(row) && Number(other.feedback_id) < Number(row.feedback_id))))
                .reduce((total, other) => total + Number(other.points), 0);
              const give = Math.min(Number(row.asked), Math.max(0, EGG.adoptCap - used));
              row.points = give;
              row.notified = Math.min(Number(row.notified) || 0, give);
            });
          write('fbauthors', authors);
          // 加分记录：这位同学同一课堂同一天（建议提交日）被采纳的几条合成一行
          const groups = new Map();
          authors.filter(mine).forEach((row) => {
            const key = `${row.classroom}|${row.created_on}`;
            const group = groups.get(key) || { classroom: row.classroom, day: row.created_on, sum: 0 };
            group.sum += Number(row.points) || 0;
            groups.set(key, group);
          });
          const list = read('bonus').filter((row) => !(row.kind === 'adopt' && row.sid === author.sid && groups.has(`${row.classroom}|${row.day}`)));
          groups.forEach((group, key) => {
            if (group.sum > 0) list.push({ id: `${Date.now()}-adopt-${key}`, course: author.course, classroom: group.classroom, day: group.day, kind: 'adopt', sid: author.sid, name: author.name, points: Math.min(group.sum, 100), created_at: now });
          });
          write('bonus', list);
          return { status: 'ok', adopted: points };
        }
        // 匿名建议的回复（2026-11-19，同 cloudbase-pg-20261119-建议回复.sql）：老师回复、读回复、撤回；作者取有新回复的建议、回复老师、点关闭记为已看
        if (name === 'ck_reply_feedback') {
          teacherOnly();
          if (!read('feedback').some((row) => String(row.id) === String(params.p_id))) throw new Error('这条建议已经删除');
          if (!read('fbauthors').some((row) => String(row.feedback_id) === String(params.p_id))) return { status: 'no_author' };
          const text = String(params.p_text || '').trim();
          if (!text || text.length > 500) throw new Error('回复请写 1—500 字');
          const rows = read('fbreplies');
          const row = { id: Date.now(), feedback_id: params.p_id, by_teacher: true, text, created_at: new Date().toISOString(), seen_at: null };
          rows.push(row);
          write('fbreplies', rows);
          return { status: 'ok', reply: row };
        }
        if (name === 'ck_feedback_replies_for') {
          teacherOnly();
          const ids = new Set((params.p_ids || []).map(String));
          return read('fbreplies').filter((row) => ids.has(String(row.feedback_id))).sort((a, b) => Number(a.id) - Number(b.id));
        }
        if (name === 'ck_delete_feedback_reply') {
          teacherOnly();
          const rows = read('fbreplies');
          const keep = rows.filter((row) => !(String(row.id) === String(params.p_id) && row.by_teacher));
          write('fbreplies', keep);
          return { status: keep.length < rows.length ? 'ok' : 'gone' };
        }
        // 老师改建议的标签（2026-11-26，同 cloudbase-pg-20261126-建议标签调整.sql 的 ck_set_feedback_kind）：只能改成 build／ask／chat；
        // 建议和另记的提交者那一行一起改（学生“我提过的建议”、点赞提醒的说法都跟着新标签）；找不到这条建议返回 missing
        if (name === 'ck_set_feedback_kind') {
          teacherOnly();
          const kind = String(params.p_kind == null ? '' : params.p_kind);
          if (!['build', 'ask', 'chat'].includes(kind)) throw new Error('标签只能选课程共建、课程疑问或纯唠嗑');
          const rows = read('feedback');
          const doc = rows.find((row) => String(row.id) === String(params.p_id));
          if (!doc) return { status: 'missing' };
          doc.kind = kind;
          write('feedback', rows);
          const authors = read('fbauthors');
          authors.forEach((row) => { if (String(row.feedback_id) === String(doc.id)) row.kind = kind; });
          write('fbauthors', authors);
          return { status: 'ok', id: Number(doc.id) || doc.id, kind };
        }
        // 老师标记／取消标记一条建议（2026-12-03，同 cloudbase-pg-20261203-笑脸一次与建议标记.sql 的 ck_feedback_mark）：
        // 只有教师；p_on 真＝标记（已经标记过的不改标记时刻）、假＝取消；返回 {status: ok, id, marked_at}，找不到这条建议返回 {status: missing, id}
        if (name === 'ck_feedback_mark') {
          teacherOnly();
          if (params.p_on == null) throw new Error('请说明是标记还是取消标记');
          const rows = read('feedback');
          const doc = rows.find((row) => String(row.id) === String(params.p_id));
          if (!doc) return { status: 'missing', id: params.p_id };
          doc.marked_at = params.p_on ? doc.marked_at || new Date().toISOString() : null;
          write('feedback', rows);
          return { status: 'ok', id: Number(doc.id) || doc.id, marked_at: doc.marked_at };
        }
        // 修为境界：教师结算后整班替换；学生只能查本人（按本人这次登录在本课堂的学号）；法宝按境界和“每次课一件”核对
        if (name === 'ck_save_realms') {
          teacherOnly();
          const key = (sid) => String(sid == null ? '' : sid).replace(/\s+/g, '').toUpperCase();
          const classId = Number(params.p_class) || 0;
          // 2026-11-29 只收这个班点名册上的学号（同 cloudbase-pg.sql 的 ck_save_realms）：有不在点名册上的，整份不收、原来的结算不动
          const klassRow = read('classes').find((k) => Number(k.id) === classId);
          const onRoster = new Set(((klassRow && klassRow.roster) || []).map((p) => key(p.sid)).filter(Boolean));
          if (onRoster.size && (params.p_rows || []).some((row) => /^\s*[A-Za-z0-9]{4,20}\s*$/.test(String(row.sid || '')) && !onRoster.has(key(row.sid)))) {
            throw new Error('这份名单和班级点名册对不上（可能是算到一半换了班级），没有保存：请刷新工作台后重新结算');
          }
          const keep = read('realms').filter((row) => !(row.course === params.p_course && Number(row.class_id) === classId));
          const at = new Date().toISOString();
          const fresh = (params.p_rows || []).map((row, i) => ({ id: `${Date.now()}-${i}`, course: params.p_course, class_id: classId, sid: key(row.sid),
            name: row.name, points: row.points, max_points: row.max, realm: row.realm, stage: row.stage, detail: row.detail || {}, updated_at: at }));
          write('realms', keep.concat(fresh));
          // 宗门（同后台触发器 ck_sect_sync）：结算时同步弟子的修为和境界
          const sects = read('sectmembers');
          sects.forEach((m) => {
            const got = fresh.find((row) => m.course === params.p_course && Number(m.class_id) === classId && row.sid === m.sid);
            if (got) Object.assign(m, { points: Number(got.points) || 0, realm: Number(got.realm) || 0, name: got.name, updated_at: at });
          });
          write('sectmembers', sects);
          return fresh.length;
        }
        // 登录安全（教师）：重置口令（连同已登录设备）、解锁、处理班外加入申请、更换课堂码、口令状态、教师登录记录
        if (name === 'ck_reset_pin' || name === 'ck_unlock_pin') {
          teacherOnly();
          const sid = sidKey(params.p_sid);
          const klass = read('classes').find((row) => String(row.id) === String(params.p_class));
          if (!klass) throw new Error('班级不存在');
          const same = (row) => String(row.class_id) === String(params.p_class) && row.sid === sid;
          if (name === 'ck_reset_pin') {
            // 2026-12-09 阶段 377（规则同 cloudbase-pg.sql 的 ck_reset_pin）：这位同学（学号、姓名都对得上）名下各班的口令、设备一起清掉
            const allClasses = read('classes');
            const listed = (k) => (Array.isArray(k.roster) ? k.roster : []).find((x) => sidKey(x.sid) === sid);
            const auditOf = (k) => read('requests').find((r) => String(r.class_id) === String(k.id) && r.sid === sid && r.status === 'audit');
            const who = (listed(klass) || auditOf(klass) || {}).name;
            const ids = new Set([String(params.p_class)]);
            if (who) allClasses.forEach((k) => { const p = listed(k) || auditOf(k); if (p && nameKey(p.name) === nameKey(who)) ids.add(String(k.id)); });
            const hit = (row) => ids.has(String(row.class_id)) && row.sid === sid;
            write('pins', read('pins').filter((row) => !hit(row)));
            write('devices', read('devices').filter((row) => !hit(row)));   // 班级启用记录保留（启用码只输一次）
            ids.forEach((id) => {
              if (id === String(params.p_class)) return;
              const k = allClasses.find((c) => String(c.id) === id);
              secLog('pin_reset', { course: k ? k.course : null, class_id: k ? k.id : id, sid, owner: 'teacher', detail: '随同另一个班级一起重置（免课堂码登录：名下各班一起）' });
            });
          } else {
            write('pins', read('pins').map((row) => (same(row) ? { ...row, fails: 0, locks: 0, locked_until: null } : row)));
          }
          secLog(name === 'ck_reset_pin' ? 'pin_reset' : 'unlock', { course: klass.course, class_id: klass.id, sid, owner: 'teacher' });
          return true;
        }
        if (name === 'ck_decide_request') {
          teacherOnly();
          const reqs = read('requests');
          const req = reqs.find((row) => String(row.id) === String(params.p_id));
          if (!req) throw new Error('申请不存在');
          const classes = read('classes');
          const klass = classes.find((row) => String(row.id) === String(req.class_id));
          if (klass) {
            const roster = klass.roster || [];
            if (params.p_allow) {
              if (!roster.some((person) => sidKey(person.sid) === req.sid)) roster.push({ sid: req.sid, name: req.name, class: req.class_name || '', extra: true });
              klass.roster = roster;
              // 原来是旁听的：以前的加入记录转为正式（2026-11-05）
              const rooms = new Set(read('classrooms').filter((r) => String(r.class_id) === String(req.class_id)).map((r) => String(r.id)));
              write('checkins', read('checkins').map((row) => (row.auditor && sidKey(row.sid) === req.sid && rooms.has(String(row.classroom)) ? { ...row, auditor: false } : row)));
            } else {
              klass.roster = roster.filter((person) => !(sidKey(person.sid) === req.sid && person.extra));
              write('devices', read('devices').filter((row) => !(String(row.class_id) === String(req.class_id) && row.sid === req.sid)));
            }
            write('classes', classes);
          }
          Object.assign(req, { status: params.p_allow ? 'approved' : 'rejected', decided_at: new Date().toISOString() });
          write('requests', reqs);
          secLog(params.p_allow ? 'approve' : 'reject', { course: req.course, class_id: req.class_id, sid: req.sid, name: req.name, owner: 'teacher' });
          return params.p_allow ? 'approved' : 'rejected';
        }
        // 允许旁听（2026-11-05，规则同 cloudbase-pg.sql 的 ck_audit_request）：不进点名册；原来加进点名册的移出，以前的加入记录转为旁听
        if (name === 'ck_audit_request') {
          teacherOnly();
          const reqs = read('requests');
          const req = reqs.find((row) => String(row.id) === String(params.p_id));
          if (!req) throw new Error('申请不存在');
          const classes = read('classes');
          const klass = classes.find((row) => String(row.id) === String(req.class_id));
          if (klass) {
            klass.roster = (klass.roster || []).filter((person) => !(sidKey(person.sid) === req.sid && person.extra));
            write('classes', classes);
          }
          const listed = klass && (klass.roster || []).some((person) => sidKey(person.sid) === req.sid);
          if (!listed) {
            const rooms = new Set(read('classrooms').filter((r) => String(r.class_id) === String(req.class_id)).map((r) => String(r.id)));
            write('checkins', read('checkins').map((row) => (!row.auditor && sidKey(row.sid) === req.sid && rooms.has(String(row.classroom)) ? { ...row, auditor: true } : row)));
          }
          Object.assign(req, { status: 'audit', decided_at: new Date().toISOString() });
          write('requests', reqs);
          secLog('audit', { course: req.course, class_id: req.class_id, sid: req.sid, name: req.name, owner: 'teacher' });
          return { status: 'audit' };
        }
        if (name === 'ck_rotate_code') {
          teacherOnly();
          const room = updateRoom(params.p_classroom, (row) => { row.code = newCode(); });
          secLog('rotate', { course: room.course, class_id: room.class_id, classroom: room.id, owner: 'teacher' });
          return room;
        }
        if (name === 'ck_pin_status') {
          teacherOnly();
          const devices = read('devices');
          return read('pins').filter((row) => String(row.class_id) === String(params.p_class)).map((row) => {
            const mine = devices.filter((d) => String(d.class_id) === String(row.class_id) && d.sid === row.sid);
            return { sid: row.sid, has_pin: Boolean(row.pin_hash), set_at: row.set_at, fails: row.fails || 0, locks: row.locks || 0, locked_until: row.locked_until,
              devices: mine.length, last_at: mine.map((d) => d.last_at).sort().pop() || null };
          });
        }
        if (name === 'ck_log_teacher_login') {
          teacherOnly();
          secLog('teacher_login', { owner: 'teacher', detail: String(params.p_agent || '').slice(0, 200) });
          return true;
        }
        // 猜词游戏第一名加修为：整份替换本课堂今天的名单（空名单＝撤销），只收本班点名册上的学号
        // 猜词游戏抽人记录（规则同 cloudbase-pg.sql 的 ck_record_draws）
        if (name === 'ck_record_draws') {
          teacherOnly();
          const people = params.p_people || [];
          if (!Array.isArray(people) || people.length > 10) throw new Error('一次最多记录 10 人');
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room || !room.class_id) throw new Error('课堂不存在或不属于任何班级');
          const rows = read('draws');
          const fresh = people.filter((person) => person && person.sid).map((person, i) => ({ id: `${Date.now()}-${i}`, course: room.course, class_id: room.class_id,
            classroom: room.id, sid: sidKey(person.sid), name: String(person.name || '').slice(0, 40), kind: 'wordgame', drawn_at: new Date().toISOString() }));
          write('draws', rows.concat(fresh));
          return fresh.length;
        }
        // 题目解答同步（规则同 cloudbase-pg.sql 的 ck_explain_load / versions）
        if (name === 'ck_explain_load') {
          const rows = read('explainbank').filter((e) => !(e.course === params.p_course && e.unit === params.p_unit));
          (params.p_items || []).forEach((it) => rows.push({ course: params.p_course, unit: params.p_unit, key: it.key, body: it.body, version: params.p_version }));
          write('explainbank', rows);
          return (params.p_items || []).length;
        }
        if (name === 'ck_explain_versions') {
          const out = {};
          read('explainbank').filter((e) => e.course === params.p_course).forEach((e) => { out[e.unit] = e.version; });
          return out;
        }
        // 修炼场题库同步与汇总（规则同 cloudbase-pg.sql 的 ck_practice_load / versions / totals）
        if (name === 'ck_practice_load') {
          const rows = read('practicebank').filter((b) => !(b.course === params.p_course && b.unit === params.p_unit));
          (params.p_items || []).forEach((it, i) => rows.push({ course: params.p_course, unit: params.p_unit, item: it.id, title: params.p_title, ord: params.p_order, seq: i + 1,
            kind: it.kind, body: it.body, answer: it.answer, reveal: it.reveal, points: it.points, version: params.p_version, delay: it.delay == null ? PRACTICE.delay : it.delay }));
          write('practicebank', rows);
          return (params.p_items || []).length;
        }
        if (name === 'ck_practice_versions') {
          const out = {};
          read('practicebank').filter((b) => b.course === params.p_course).forEach((b) => { out[b.unit] = b.version; });
          return out;
        }
        if (name === 'ck_practice_totals') {
          const klassF = read('classes').find((c) => String(c.id) === String(params.p_class || 0));
          const fMs = klassF && klassF.realm_frozen_at ? Date.parse(klassF.realm_frozen_at) : NaN;
          const cutoff = Number.isFinite(fMs) && Date.now() >= fMs ? fMs : null;
          const by = new Map();
          read('practice').filter((l) => l.course === params.p_course && String(l.class_id || 0) === String(params.p_class || 0) && l.sid !== 'WBF0001'
            && (!cutoff || !l.created_at || Date.parse(l.created_at) <= cutoff)).forEach((l) => {
            const t = by.get(l.sid) || { sid: l.sid, name: l.name, points: 0, answered: 0, correct: 0, days: new Set(), last: '' };
            t.points += l.points; t.answered += 1; t.correct += l.correct ? 1 : 0; t.days.add(l.day); if (l.day > t.last) t.last = l.day;
            by.set(l.sid, t);
          });
          return [...by.values()].map((t) => ({ ...t, days: t.days.size })).sort((a, b) => b.points - a.points || a.sid.localeCompare(b.sid));
        }
        // PK 对决胜者加修为（规则同 cloudbase-pg.sql 的 ck_set_pk_winners：整份替换今天的名单，只收本班点名册上的学号）
        if (name === 'ck_set_pk_winners') {
          teacherOnly();
          const points = Number(params.p_points);
          if (!(points >= 1 && points <= 10)) throw new Error('每人加分应为 1—10');
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room) throw new Error('课堂不存在');
          const klass = read('classes').find((row) => String(row.id) === String(room.class_id));
          const roster = new Map(((klass && klass.roster) || []).map((person) => [sidKey(person.sid), person]));
          const day = today();
          const keep = read('bonus').filter((row) => !(String(row.classroom) === String(room.id) && row.day === day && row.kind === 'pk'));
          const seen = new Set();
          const fresh = (params.p_people || []).map((person) => roster.get(sidKey(person.sid))).filter((person) => person && !seen.has(sidKey(person.sid)) && seen.add(sidKey(person.sid)))
            .map((person, i) => ({ id: `${Date.now()}-pk${i}`, course: room.course, classroom: room.id, day, kind: 'pk', sid: sidKey(person.sid), name: person.name, points, created_at: new Date().toISOString() }));
          write('bonus', keep.concat(fresh));
          return fresh.length;
        }
        if (name === 'ck_set_wordgame_winners') {
          teacherOnly();
          const points = Number(params.p_points);
          if (!(points >= 1 && points <= 20)) throw new Error('每人加分应为 1—20');
          const room = read('classrooms').find((row) => String(row.id) === String(params.p_classroom));
          if (!room) throw new Error('课堂不存在');
          const klass = read('classes').find((row) => String(row.id) === String(room.class_id));
          const roster = new Map(((klass && klass.roster) || []).map((person) => [sidKey(person.sid), person]));
          const day = today();
          const keep = read('bonus').filter((row) => !(String(row.classroom) === String(room.id) && row.day === day && row.kind === 'wordgame'));
          const seen = new Set();
          const fresh = (params.p_people || []).map((person) => roster.get(sidKey(person.sid))).filter((person) => person && !seen.has(sidKey(person.sid)) && seen.add(sidKey(person.sid)))
            .map((person, i) => ({ id: `${Date.now()}-${i}`, course: room.course, classroom: room.id, day, kind: 'wordgame', sid: sidKey(person.sid), name: person.name, points, created_at: new Date().toISOString() }));
          write('bonus', keep.concat(fresh));
          return fresh.length;
        }
        if (name === 'ck_like_danmaku') {
          teacherOnly();
          const rows = read('danmaku');
          const row = rows.find((item) => String(item.id) === String(params.p_id));
          if (!row) throw new Error('这条弹幕已经不在了');
          if (row.gift) throw new Error('法宝不能点赞');
          const used = () => rows.filter((item) => String(item.classroom) === String(row.classroom) && item.liked_at && isoDay(Date.parse(item.liked_at)) === today()).length;
          if (params.p_like && !row.liked_at) {
            if (used() >= LIKE.limit) throw Object.assign(new Error(`本堂课的点赞已达上限（${LIKE.limit} 次）`), { code: '42501' });
            row.liked_at = new Date().toISOString();
          } else if (!params.p_like) {
            row.liked_at = null;
          }
          write('danmaku', rows);
          return [{ liked: Boolean(row.liked_at), used: used(), lim: LIKE.limit }];
        }
        // 2026-11-06 删除无效弹幕撤回修为并提醒（规则同后台 ck_delete_danmaku）
        if (name === 'ck_delete_danmaku') {
          teacherOnly();
          const rows = read('danmaku');
          const row = rows.find((item) => String(item.id) === String(params.p_id));
          if (!row) return { status: 'gone', points: 0, notified: false };
          const sid = sidKey(row.sid);
          write('danmaku', rows.filter((item) => item !== row));
          if (row.gift || row.withdrawn_at || sid === 'WBF0001') return { status: 'ok', points: 0, notified: false, sid, name: row.name };
          const allRooms = read('classrooms');
          const room = allRooms.find((item) => String(item.id) === String(row.classroom)) || {};
          const classId = Number(room.class_id) || 0;
          const klass = read('classes').find((item) => String(item.id) === String(room.class_id));
          const inScope = !klass || !Array.isArray(klass.units) || !klass.units.length || klass.units.includes(room.chapter);
          const realms = read('realms');
          const realm = realms.find((item) => item.course === room.course && Number(item.class_id) === classId && item.sid === sid);
          let cut = 0;
          if (realm && inScope && !/^exam/.test(room.chapter || '')) {
            const settled = Date.parse(realm.updated_at);
            const m = Math.max(1, Number(params.p_meetings) || 1);
            const unitRooms = new Map(allRooms.filter((item) => item.course === room.course && (Number(item.class_id) || 0) === classId && item.chapter === room.chapter).map((item) => [String(item.id), item]));
            const count = (list) => {
              const said = new Set();
              let likes = 0;
              list.forEach((doc) => {
                const home = unitRooms.get(String(doc.classroom));
                if (!home || sidKey(doc.sid) !== sid || doc.gift || doc.withdrawn_at || doc.status === 'hidden' || (Date.parse(doc.created_at) || doc.ts) > settled) return;
                if (doc.liked_at && Date.parse(doc.liked_at) <= settled) likes += 1;
                if (home.danmaku === 'review' && doc.status !== 'shown') return;
                const text = String(doc.text || '').replace(/^(【[^】]{1,12}】\s*)+/, '').replace(/[\s\p{P}\p{S}＿_]/gu, '');
                if (text.length >= 4) said.add(text);
              });
              return { said: said.size, likes };
            };
            const was = count(rows);
            const now = count(rows.filter((item) => item !== row));
            const detail = realm.detail || {};
            const dmCut = Math.min(Math.min(10 * m, 2 * was.said) - Math.min(10 * m, 2 * now.said), Math.max(0, Number(detail.danmaku) || 0));
            const likeCut = Math.min(5 * (Math.min(was.likes, 2 * m) - Math.min(now.likes, 2 * m)), Math.max(0, Number(detail.like) || 0));
            cut = dmCut + likeCut;
            if (cut > 0) {
              realm.points = Math.max(0, Number(realm.points) - cut);
              const klass = read('classes').find((item) => Number(item.id) === classId);
              const level = realmOf(realm.points, Number(realm.max_points), realm.course, isRealm2027(klass && klass.created_at) ? '2027' : 'legacy');
              realm.realm = level.level;
              realm.stage = level.stage;
              realm.detail = { ...detail, danmaku: Math.max(0, (Number(detail.danmaku) || 0) - dmCut), like: Math.max(0, (Number(detail.like) || 0) - likeCut) };
              write('realms', realms);
              // 宗门（同后台触发器 ck_sect_sync）
              const sects = read('sectmembers');
              sects.forEach((item) => { if (item.course === realm.course && Number(item.class_id) === classId && item.sid === sid) { item.points = realm.points; item.realm = realm.realm; } });
              write('sectmembers', sects);
            }
          }
          const removed = read('dmremoved');
          write('dmremoved', removed.concat([{ id: nextId(removed), course: room.course, class_id: classId, classroom: room.id, sid, name: row.name, text: row.text, points: cut, created_at: new Date().toISOString(), notified_at: null }]));
          return { status: 'ok', points: cut, notified: true, sid, name: row.name };
        }
        if (name === 'ck_my_danmaku_removed') {
          const uid = await this.ensureAnonymous();
          const me = myCheckin(uid, params.p_classroom);
          if (!me) return { status: 'login', removed: [], points: 0 };
          const room = read('classrooms').find((item) => String(item.id) === String(params.p_classroom)) || {};
          const rows = read('dmremoved');
          const mine = rows.filter((item) => item.course === room.course && Number(item.class_id) === (Number(room.class_id) || 0) && item.sid === sidKey(me.sid) && !item.notified_at);
          mine.forEach((item) => { item.notified_at = new Date().toISOString(); });
          if (mine.length) write('dmremoved', rows);
          return { status: 'ok', removed: mine.map((item) => ({ text: item.text, points: item.points })), points: mine.reduce((sum, item) => sum + (Number(item.points) || 0), 0) };
        }
        if (name === 'ck_withdraw_my_danmaku') {
          const uid = await this.ensureAnonymous();
          const rows = read('danmaku');
          const row = rows.find((item) => String(item.id) === String(params.p_id) && item.owner === uid && !item.withdrawn_at);
          if (row) { row.withdrawn_at = new Date().toISOString(); write('danmaku', rows); }
          return Boolean(row);
        }
        if (name === 'ck_danmaku_status') {
          const rows = read('danmaku');
          const row = rows.find((item) => String(item.id) === String(params.p_id));
          if (row) { row.status = params.p_status; write('danmaku', rows); }
          return row ? { ...row } : null;
        }
        throw new Error('未知的后台函数：' + name);
      },
      watch(kind, where, onChange) {
        const listener = { kind, fire: () => onChange(read(kind).filter((doc) => matches(doc, where))) };
        listeners.add(listener);
        listener.fire();
        return () => listeners.delete(listener);
      },
      async fetchAll(kind, where, options = {}) {
        let rows = read(kind).filter((doc) => matches(doc, where));
        if (options.since) rows = rows.filter((doc) => String(doc[options.since[0]] || '') > String(options.since[1]));
        return options.limit ? rows.slice(-options.limit).reverse() : rows;
      },
      // 同 cloudbase 的 fetchRows（2026-11-26）：where 等值、in [列, 值数组]、since [列, 值]；本机不分页，columns 不管（整行返回）
      async fetchRows(kind, opts = {}) {
        let rows = read(kind).filter((doc) => matches(doc, opts.where || {}));
        if (opts.in) {
          const values = new Set(opts.in[1].map(String));
          rows = rows.filter((doc) => values.has(String(doc[opts.in[0]])));
        }
        if (opts.since) rows = rows.filter((doc) => String(doc[opts.since[0]] || '') > String(opts.since[1]));
        return rows;
      },
      async removeAll(kind, where) { write(kind, read(kind).filter((doc) => !matches(doc, where))); },
    };
  }

  // ---------- 导出 Word（.docx）与 Excel（.xlsx）：期中考查作业（2026-10-28）用，浏览器里直接生成，不经第三方 ----------
  // Word 按课程的中文文档规范：A4、1 英寸页边距、1.5 倍行距、正文两端对齐首行缩进 2 字；汉字宋体（标题黑体）、英文数字 Times New Roman；
  // 直引号按段落奇偶换成弯引号，弯引号拆成独立的 run、四个字体槽都设宋体
  const office = (() => {
    const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc32 = (bytes) => { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i += 1) c = CRC[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    // 只存不压缩的 zip（docx、xlsx 都是 zip 包）
    function zip(files, type) {
      const enc = new TextEncoder();
      const parts = [];
      const central = [];
      let offset = 0;
      files.forEach(([name, text]) => {
        const nameBytes = enc.encode(name);
        const bytes = enc.encode(text);
        const crc = crc32(bytes);
        const head = new DataView(new ArrayBuffer(30));
        [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, 0, 2], [12, 0x21, 2], [14, crc, 4], [18, bytes.length, 4], [22, bytes.length, 4], [26, nameBytes.length, 2], [28, 0, 2]]
          .forEach(([at, value, size]) => (size === 4 ? head.setUint32(at, value, true) : head.setUint16(at, value, true)));
        parts.push(new Uint8Array(head.buffer), nameBytes, bytes);
        const cen = new DataView(new ArrayBuffer(46));
        [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, 0, 2], [14, 0x21, 2], [16, crc, 4], [20, bytes.length, 4], [24, bytes.length, 4],
          [28, nameBytes.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, offset, 4]]
          .forEach(([at, value, size]) => (size === 4 ? cen.setUint32(at, value, true) : cen.setUint16(at, value, true)));
        central.push(new Uint8Array(cen.buffer), nameBytes);
        offset += 30 + nameBytes.length + bytes.length;
      });
      const size = central.reduce((sum, chunk) => sum + chunk.length, 0);
      const end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true);
      end.setUint16(8, files.length, true);
      end.setUint16(10, files.length, true);
      end.setUint32(12, size, true);
      end.setUint32(16, offset, true);
      return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type });
    }
    const xml = (value) => String(value == null ? '' : value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    // 直引号 → 弯引号（按段落奇偶交替）；英文单词中间的撇号用右单引号
    const curly = (text) => {
      let dq = 0;
      let sq = 0;
      return String(text == null ? '' : text).replace(/"/g, () => (dq++ % 2 ? '”' : '“'))
        .replace(/(^|.)'(?=(.|$))/gs, (all, before, after) => (/[A-Za-z]/.test(before) && /[A-Za-z]/.test(after) ? `${before}’` : `${before}${sq++ % 2 ? '’' : '‘'}`));
    };
    const fonts = (east) => `<w:rFonts w:ascii="Times New Roman" w:hAnsi="${east}" w:eastAsia="${east}" w:cs="Times New Roman"/>`;
    const SONG_ALL = '<w:rFonts w:ascii="宋体" w:hAnsi="宋体" w:eastAsia="宋体" w:cs="宋体"/>';
    function runs(text, { bold = false, size = 24, east = '宋体', color = '', underline = false } = {}) {
      const props = (font) => `<w:rPr>${font}${bold ? '<w:b/><w:bCs/>' : ''}${color ? `<w:color w:val="${color}"/>` : ''}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${underline ? '<w:u w:val="single"/>' : ''}</w:rPr>`;
      return curly(text).split(/([“”‘’])/).filter(Boolean).map((part) => (/^[“”‘’]$/.test(part)
        ? `<w:r>${props(SONG_ALL)}<w:t xml:space="preserve">${xml(part)}</w:t></w:r>`
        : `<w:r>${props(fonts(east))}<w:t xml:space="preserve">${xml(part)}</w:t></w:r>`)).join('');
    }
    // 段落：kind = title 标题（黑体居中）/ subtitle 副标题（楷体居中）/ h 小标题（黑体）/ body 正文（首行缩进）/ plain 不缩进 / note 小字
    function para(content, kind = 'body', opts = {}) {
      const spec = {
        title: { jc: 'center', east: '黑体', size: 36, bold: true, after: 120 },
        subtitle: { jc: 'center', east: '楷体', size: 24, after: 240 },
        h: { jc: 'left', east: '黑体', size: 28, bold: true, before: 240, after: 120, keep: true },
        body: { jc: 'both', east: '宋体', size: 24, indent: true },
        plain: { jc: 'both', east: '宋体', size: 24 },
        note: { jc: 'both', east: '宋体', size: 21, color: '595959' },
      }[kind];
      const parts = Array.isArray(content) ? content : [content];
      const body = parts.map((part) => (typeof part === 'string' ? runs(part, spec) : runs(part.text, { ...spec, ...part }))).join('');
      return `<w:p><w:pPr>${spec.keep ? '<w:keepNext/>' : ''}${opts.pageBreak ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="${spec.before || 0}" w:after="${spec.after || 0}" w:line="360" w:lineRule="auto"/>`
        + `${spec.indent ? '<w:ind w:firstLine="480"/>' : ''}<w:jc w:val="${spec.jc}"/></w:pPr>${body}</w:p>`;
    }
    // 表格：rows 第一行可设 head；widths 以 DXA 计（A4 版心约 9026）
    function table(rows, widths, { head = true } = {}) {
      const total = widths.reduce((sum, w) => sum + w, 0);
      const border = '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((edge) => `<w:${edge} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`).join('') + '</w:tblBorders>';
      return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:jc w:val="center"/>${border}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>`
        + `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`
        + rows.map((row, r) => `<w:tr>${row.map((cell, c) => {
          const bold = head && r === 0;
          const lines = String(cell == null ? '' : cell).split('\n');
          return `<w:tc><w:tcPr><w:tcW w:w="${widths[c]}" w:type="dxa"/>${bold ? '<w:shd w:val="clear" w:color="auto" w:fill="EEF3F1"/>' : ''}<w:vAlign w:val="center"/></w:tcPr>`
            + lines.map((line) => `<w:p><w:pPr><w:spacing w:before="40" w:after="40" w:line="300" w:lineRule="auto"/><w:jc w:val="${bold ? 'center' : 'left'}"/></w:pPr>${runs(line, { bold, size: 21, east: bold ? '黑体' : '宋体' })}</w:p>`).join('')
            + '</w:tc>';
        }).join('')}</w:tr>`).join('') + '</w:tbl>' + para('', 'plain');
    }
    // 期中考查作业 Word 的开头（2026-10-29 用户截图）：学生信息栏（班级、学号、姓名，下面一道金色横线）＋“作答说明”框（左侧金色竖条、米色底、藏青标题）。
    // fields 里有值的写上并加下划线，没有的留横线让学生手写；notes 每条一项，自动编号
    function examHead(fields = {}, notes = []) {
      const GOLD = 'B8913A';
      const p = (inner, { jc = 'left', before = 0, after = 0, border = '', ind = '' } = {}) => `<w:p><w:pPr>${border}<w:spacing w:before="${before}" w:after="${after}" w:line="360" w:lineRule="auto"/>${ind}<w:jc w:val="${jc}"/></w:pPr>${inner}</w:p>`;
      const field = (label, value) => runs(`${label}：`) + (value ? runs(`　${value}　`, { underline: true }) : runs('_____________'));
      const student = p([field('班级', fields.klass), field('学号', fields.sid), field('姓名', fields.name)].join(runs('　　')), {
        jc: 'center', before: 240, after: 360, border: `<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="12" w:color="${GOLD}"/></w:pBdr>` });
      const items = notes.map((line, i) => p(runs(`${i + 1}. ${line}`), { jc: 'both', after: 60, ind: '<w:ind w:left="400" w:hanging="400"/>' })).join('');
      const box = `<w:tbl><w:tblPr><w:tblW w:w="9026" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="single" w:sz="36" w:space="0" w:color="${GOLD}"/>`
        + '<w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblLayout w:type="fixed"/>'
        + '<w:tblCellMar><w:top w:w="200" w:type="dxa"/><w:left w:w="320" w:type="dxa"/><w:bottom w:w="160" w:type="dxa"/><w:right w:w="240" w:type="dxa"/></w:tblCellMar></w:tblPr>'
        + '<w:tblGrid><w:gridCol w:w="9026"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="9026" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="F8F4E8"/></w:tcPr>'
        + p(runs('作答说明', { bold: true, size: 28, east: '黑体', color: '2E4A70' }), { after: 120 }) + items + '</w:tc></w:tr></w:tbl>';
      return student + box + para('', 'plain');
    }
    // “作答说明”的默认各条：出自哪一章、题型分值、作答要求（逐条，去掉句末分号）、截止时间与递交方式
    function examNotes({ chapter = '', type = '', words = 0, requirements = [], deadline = '' } = {}) {
      const named = String(chapter || '').replace(/^(第[一二三四五六七八九十]+章)\s*(.+)$/, '$1“$2”');
      const reqs = (requirements || []).map((line) => String(line).trim().replace(/[；;，,、]$/, '')).filter(Boolean)
        .map((line) => (/[。！？]$/.test(line) ? line : `${line}。`));
      const counted = reqs.some((line) => /\d+\s*字/.test(line));
      return [
        named ? `请运用本课程${named}的相关概念与理论作答。` : '',
        `${type ? `${type}题，` : ''}总分 100 分${words && !counted ? `，${words} 字左右` : ''}；独立完成，联系给定资料论证。`,
        ...reqs,
        `${deadline ? `递交截止日期：${deadline}，` : ''}请登录课程网站在本作业页面递交（递交后不能修改）。`,
      ].filter(Boolean);
    }
    // opts.landscape：A4 横向（课表）
    function docx(bodyXml, opts = {}) {
      const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
      return zip([
        ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
        ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
        ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
        ['word/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr>${fonts('宋体')}<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`],
        ['word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${bodyXml}<w:sectPr>${opts.landscape ? '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>' : '<w:pgSz w:w="11906" w:h="16838"/>'}<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="851" w:footer="992" w:gutter="0"/></w:sectPr></w:body></w:document>`],
      ], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    }
    // Excel：rows 第一行为表头（加粗）；数字写成数值，其余写成文本；widths 为列宽（字符数）
    const XLSX_STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="宋体"/><family val="3"/><charset val="134"/></font><font><b/><sz val="11"/><name val="宋体"/><family val="3"/><charset val="134"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    // 多张工作表（2026-11-05 学习数据导出）：sheets＝[{ name, rows, widths }]
    function xlsxBook(sheets) {
      const one = (sheet) => xlsx(sheet.name, sheet.rows, sheet.widths, true);
      const parts = sheets.map(one);
      const safe = (name) => xml(String(name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
      const types = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        + parts.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
        + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>';
      const book = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sheet, i) => `<sheet name="${safe(sheet.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`;
      const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${parts.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${parts.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
      return zip([
        ['[Content_Types].xml', types],
        ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
        ['xl/workbook.xml', book],
        ['xl/_rels/workbook.xml.rels', rels],
        ['xl/styles.xml', XLSX_STYLES],
        ...parts.map((sheet, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet]),
      ], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
    function xlsx(sheetName, rows, widths = [], sheetOnly = false) {
      const col = (index) => { let s = ''; let n = index + 1; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
      const cell = (value, r, c) => {
        const ref = `${col(c)}${r + 1}`;
        const style = r === 0 ? ' s="1"' : '';
        if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"${style}><v>${value}</v></c>`;
        if (value == null || value === '') return `<c r="${ref}"${style}/>`;
        return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
      };
      const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        + '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
        + (widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '')
        + `<sheetData>${rows.map((row, r) => `<row r="${r + 1}">${row.map((value, c) => cell(value, r, c)).join('')}</row>`).join('')}</sheetData></worksheet>`;
      if (sheetOnly) return sheet;
      return zip([
        ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
        ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
        ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xml(String(sheetName).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
        ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
        ['xl/styles.xml', XLSX_STYLES],
        ['xl/worksheets/sheet1.xml', sheet],
      ], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
    // 保存到本机（下载）
    function save(blob, name) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    return { docx, xlsx, xlsxBook, para, table, save, curly, runs, xml, examHead, examNotes };
  })();

  // ---------- 学生页“更新说明”（2026-11-06 起放在这里，学生页和教师工作台“更新说明”共用） ----------
  // 每条是 [小标题, 说明, 日期]；分组标题为空时按条目日期自动显示日期范围。用户：“超过20天以上的更新状态不在学生端的‘更新说明’中显示。
  // 但是在教师控制台专门设置一个新的‘更新说明’板块记录所有更新情况。”——学生页 newsList(course, 20)，工作台 newsList(course, 0)
  function news(course) {
    if (course === 'fin-default') {
      return [
        { title: '最新', items: [
          ['四大模块 · 十大金融违约与债券精品判例（纯净学术大字投屏版）上线', '本课程按四大模块（16 周排课）统摄 10 个金融违约与债券违约重磅司法判例（含 6 个债券违约核心大案、5 个双周深度大案、39 个核心概念与裁判规则），采用纯净学术互动模式，全面升级阶梯教室后排大字高清排版与双全屏互动舞台，完整配备学术互动控制台、四色划词批注笔记、实时弹幕与课堂表情、网状知识图谱及核心概念与裁判规则总结。', '2026-12-30'],
          ['课堂解答与错题回温 · 零门槛学术复盘', '每道题独立作答递交后，经老师课堂核对或课后一键发布答案，即可直接展开查看参考答案、裁判要旨与概念讲解；课堂错题自动汇入“回温”清单供随时重做巩固，“学习方法小锦囊”全量开放查阅。', '2026-12-30'],
          ['课后心得 · 选齐各项并填写心得后递交', '每次课的“课后心得”需将课堂感受、① 印象最深的一项、② 每一项核心概念的掌握情况（掌握了／基本懂／还没懂）全部选齐，并在 ③ 填写心得感悟后，点击“保存心得”递交给老师（支持后续修改再保存）。', '2026-12-30'],
          ['四色划词批注笔记 · 解答区同步支持高光与导出', '正文、案例卷宗、展开后的参考答案与概念讲解、错题回温解析均支持直接拖选文字画四色高光与写批注，统一收纳在右侧“我的笔记”抽屉中，可随时检索并一键导出 Word、Markdown 或 PDF。', '2026-12-30'],
        ] },
      ];
    }
    const Live = window.ClassLive || {};
    const config = { course };
    const FB = Live.feedbackBox ? Live.feedbackBox.texts(course === 'political-economy' || course === 'judicial-finance') : { tag: '匿名建议箱' };
    const REALMS = Live.realmsFor ? Live.realmsFor(course) : (Live.REALMS || []);   // 门槛按课程（化神：习经 150%、政经 155%）
    const GIFTS = Live.GIFTS || [];
    // 修炼场规则说明（与学生页 practiceRule 相同）
    const practiceRule = () => {
      const P = Live.PRACTICE || { gap: 3, of: () => ({ cap: 10 }), text: () => '' };
      const r = P.of(config.course);
      return `题目是另写的新题，和课堂上的题不重复；老师开过的每一次课，对应的题都开放（以前的课也能复习；提前发布、还没开课的只能查看，开课后才开放、才计修为）；每题第一次答对得修为：${P.text(config.course)}（当天先答错的，隔天再答对也算）；隔 ${P.gap || 3} 天以上再答对，还能再得一次（复习巩固，每题最多两次）${config.course === 'political-economy' ? '；案例页的“课后自修”也计修为（出门测每题答对 +2、主动回忆每个概念 +1、温故答对 +2、写一段话讲给别人听 +3、课后思考写满 100 字 +5，只算一次）' : ''}；每天最多 ${r.cap} 修为（北京时间早上 6 点换新的一天）。境界按全学期满分算，平时天天练、修为攒得早的同学，能更早冲上「化神」；临时突击受每日上限所限，补不回来。`;
    };
    const like = Live.LIKE || {};
    const wordgame = (Live.WORDGAME || {}).points || 10;
    const leave = (Live.LEAVE || {}).points || 20;
    return [
      { title: '最新', items: [
        ...(config.course === 'judicial-finance' ? [
          ['四大板块 · 十六章一案到底上线', '本课程围绕上海金融法院（2024）沪 74 测试 1 号自贸区离岸区块链数字债券案，拆分为四大板块、16 个专题章节（64 个法商核心概念），完整启用学生控制台、划词批注笔记、弹幕互动、修炼场、知识图谱与理论知识点总结。', '2026-12-29'],
          ['交互微课动画 · 内置微软晓晓全 5 幕语音讲解', '第 01、02、03、05、07、10 章顶部嵌入交互微课动画，配备微软晓晓 30 幕语音同步配音，支持 0.75×—1.5× 倍速、静音切换、时间轴拖拽、点图查法条与交互精算沙盘。', '2026-12-29'],
        ] : []),
        // 2026-12-29（阶段 443）：两门本科课程 8 座经营沙盘全面升级为 2.5D 四季度跨期沙盘小游戏＋普通话语音导览＋全班季度理解题；《向新之城》同步升级微缩生态浮岛、昼夜光影与互动彩蛋
        ...(config.course === 'xjp-economy' ? [[
          '经营游戏 ·《向新之城》2.5D 微缩玩具城立体世界、互动地标与昼夜光影升级',
          '第八章《向新之城》中央城市世界全面重制为 2.5D 微缩立体玩具城：① 9 类建筑（Lv.1／Lv.2）、在建塔吊工地与待建生态口袋园地全部升级为三面受光立体模型与桌游铭牌，底部建设卡图标同步换装；② 三座城市中央新增专属动态可点击地标（制造城：智造云轨中心站与穿梭轻轨、创客双齿轮环岛、西岸智慧集装箱港、东湾海风绿电风车阵；商贸城：向新之眼旋转摩天轮与音乐喷泉大广场、海滨串灯烟火文创夜市、街心文创花车岛、东湾观光叮叮车站；河湾城：清澜飞檐古韵廊桥、旋转生态大水车湿地园、画舫码头与东湾亲水花海营地）；③ 顶栏支持「晴昼／晚霞／万家灯火夜景」一键切换，配公交货车、晴雨撑伞市民、双渡轮与横幅飞艇彩蛋，原六季度规则与 60＋40 百分制计分保持不变。',
          '2026-12-29',
        ]] : []),
        ...(config.course === 'xjp-economy' || config.course === 'political-economy' ? [[
          config.course === 'political-economy' ? '新增「2.5D 四季度经营沙盘」小游戏（与原全屏游戏课上二选一）' : '经营沙盘升级为《向新之城》同款 2.5D 四季度跨期小游戏',
          `${config.course === 'political-economy' ? '案例 07、09、14、20 在保留原全屏游戏的基础上新增「经营沙盘」页（由老师课上二选一开启，未开启不影响必交作业题数）：' : '案例 06、08、09、19 的经营沙盘全面升级为 2.5D 等距微缩地图小游戏：'}① 四角色组查看私密简报、在实名聊天室商量点赞推选代表，内置普通话语音规则导览与第 1 季框选引导；② 代表共同投票推进四个季度，新建与改造项目当季立起塔吊施工、下季正式“投运！”释放效能，第 2 季发布风险预警、第 3 季抽突发事件卡检验前期布局；③ 每季结算后全班每位同学独立作答 1 道理论理解题（共 4 题，只记首次答案）。本局总评 100 分＝经营表现 60 分＋全班理解题 40 分；期末全部指标守住红线即经营合格（代表各 +10 修为、最高指标组发言同学各 +5 修为）。`,
          '2026-12-29',
        ]] : []),
        // 2026-12-25（阶段 435）：两门研究生课程补齐「本节课重点」「课后心得」「学习方法小锦囊」
        ...(config.course === 'fin-markets' || config.course === 'fin-ethics' ? [[
          '新增「本节课重点」「课后心得」与「学习方法小锦囊」',
          '每次课顶部导航和正文下方现已配备三块学习支持：①「本节课重点」梳理本课主线、重点难点、4—5 条核心要点（附易混提醒）及 3 道自测思考题；②「课后心得」整合课堂感受（有收获／没跟上）、印象最深要点、逐项掌握度与课后感悟，全部选齐并填写后即可递交给老师；③「学习方法小锦囊」将 13 种循证学习方法按 8 次正式课循序解锁，每条均配本门课程专属实操示范。',
          '2026-12-25',
        ]] : []),
        // 2026-12-23（阶段 430）：课后心得必选齐所有选项并填写心得后才能递交
        ['课后心得 · 选齐各项并填写心得后递交', '每次课的“课后心得”现在需要把课堂感受（开心／不开心）、① 印象最深的一项、② 每一项的掌握情况（掌握了／基本懂／还没懂）全部选齐，并在 ③ 填写心得感悟后，才能点“保存心得”递交给老师（③ 写满 10 个字照常加 5 修为，每堂课一次）。', '2026-12-23'],
        // 2026-12-23（阶段 428）：云间灵田万象道藏抽到地品（SSR）、天品（UR）时的瑞光揭晓小特效
        ['云间灵田 · 道藏抽到地品、天品有瑞光揭晓特效了', '在云间灵田“道藏”启封（或拆开道藏卡牌包）时，若卷中抽到了地品（SSR）或天品（UR）珍藏道藏，破封瞬间会透出鎏金或紫青瑞芒，翻到那张卡揭晓时会展开星轨罗盘、八方星芒与卡面流光特效（地品“地品现世”、天品“天品降临”），本卷汇总页也会一并标出喜报。', '2026-12-23'],
        // 2026-12-23（阶段 426）：灵根八相新增每日修为增加值图表
        ['灵根八相 · 新增“日进修为”每日增加值图', '点开面板粉色的“灵根”，八边形雷达图上方的“根基”标出了最近的修为增长，图框下方紧接着新增了“日进修为”每日修为增加值图：粉色柱子直接标出你每一天新增加的修为值（＋多少），青色虚线对比本班同学当天的平均增加值，可切换“近14天／有修为日／近30天／全学期”，鼠标移上去或点一下柱子还能看清那一天在课堂、弹幕、修炼场、互动奖励和云间灵田分别增加了多少修为。', '2026-12-23'],
        // 2026-12-23（阶段 423）：云间灵田双击洞天布景放大（注意：出题／答题攻防战与星夜圣诞树惊喜不写入学生更新说明）
        ['云间灵田 · 双击洞天布景也能放大细看了', '在自己的灵田里，双击（手机上连点两下）已经摆出来的洞天布景——庭院里的亭台莲池、花树、灵宠小屋、浮岛上的小景，还有右上方的山居宅邸，镜头都会像双击灵宠那样拉近放大到画面中央；拖动可以转着圈看细节，滚轮或双指放大缩小，再双击画面（或点底部的“返回全景”）就回到全景。', '2026-12-23'],
        // 2026-12-21（阶段 420）：修为境界封榜结算状态提示
        ['修为境界 · 学期结算封榜提示', '期末老师暂停本班修为增长做学期结算（或设好定时结算时刻）后，面板的“修为境界”会写明本班封榜时间：封榜之前的修为全部照常计入结算；封榜以后修炼场、回温和灵田仍可照常刷题复习，只是不再增加新的本学期修为。', '2026-12-21'],
        // 2026-12-20（阶段 416）：首页顶部新山水题图
        ['首页 · 换了新的山水题图', '课程网站登录首页和“我的课堂”最上方换上了新的青绿山水书院画卷。', '2026-12-20'],
        // 2026-12-19（阶段 410—412）：题后答案解析划线做笔记、回温展开键、PK 对决外卡片简化、政经线索与题目衔接
        ['做完题的答案和解析 · 也能划线做笔记了', '题目递交后展开的参考答案、四步解析／概念讲解、回温里的错题解析、小资料闯关交卷后的讲解，还有修炼场答完题出来的解析，现在都能直接选中文字画高光、写批注了；修炼场顶上也多了“笔记”按钮，记下的内容统一收在右侧“我的笔记”里，点一下就能跳回原处。', '2026-12-19'],
        ['回温 · 点“展开错题”再打开', '页面下方的“回温”默认先收起，复习时点“展开错题”再把做错过的题目列出来，平时翻看案例页面更清爽。', '2026-12-19'],
        ['PK 对决 · 玩法和规则进场揭晓', '案例页面上的 PK 对决卡片不再提前写出是哪一种玩法和细则，等课上老师开启大屏对决时当场揭晓本局玩法与规则。', '2026-12-19'],
        ...(config.course === 'political-economy' ? [['案例线索 · 和题目接得更顺了', '重新顺了一遍部分案例概念题前面的线索导读与过渡语句，读完线索紧接着就能对上下面的问题（题目本身和你已经递交过的作答都不变）。', '2026-12-19']] : []),
        // 2026-12-17（阶段 402）：云间灵田——灵宠召唤半价、修行录统计、静修换页面接着用、灵宠的返回
        ['云间灵田 · 灵宠召唤半价，闯关先不收灵石', '到 12 月 30 日，开启灵契里的一章不收灵石，先去闯一闯；闯过四关，召唤时再用灵石和悟玉，都半价（后四只是开宝箱时用灵石）。'
          + '草药、丹药照旧要用，换阵图卡照旧要灵石。以前开章时缴过灵石的，召唤时不再收。', '2026-12-17'],
        ['云间灵田 · 修行录能看静修统计了', '静修“修行录”最上面多了一块统计：今天、本周、本月一共学了多久，平均每天多久，比上周、上个月同期多了还是少了。环形图按立愿分，看看时间都花在哪里；每天一根柱子，点一下看那一天。', '2026-12-17'],
        ['云间灵田 · 静修换个页面直接接着用', '刷新、换手机、重新打开静修，不会再说“另一页面正在静修”：以最后打开的那一页为准，学过的时间都在。原来那一页会停下，点“在这里继续”就换回来。同一时刻只有一页计时。', '2026-12-17'],
        ['云间灵田 · 灵宠里的返回统一了', '灵宠的每一页，左上角都是“返回”（回上一级），右上角都是“回灵田”（一步回到灵田）；手机的返回键和左上角一样。', '2026-12-17'],
        // 2026-12-17（阶段 402）：课后心得加修为、笑脸提到最前面；情境猜谜不倒计时；修为说明写数值（不写防拍照的做法，不写化神门槛）
        ['课后心得 · 写完加 5 修为', `写完课后心得点“保存心得”，加 ${REFLECT.points} 修为：③ 至少写 ${REFLECT.min} 个字，每堂课一次，改了再交不重复加。从这次更新以后新交的心得开始算。`, '2026-12-17'],
        ['课后心得 · 先说说感觉怎么样', '“上完这堂课，你感觉怎么样？”放到了课后心得的最前面，换成两张大的笑脸卡片，点一下就行；还是每堂课选一次，老师只看到各有多少人。', '2026-12-17'],
        ['情境猜谜 · 不再倒计时', `老师一出题就能抢答，不用等倒计时。题目在大屏幕上一句一句出现，猜到就写；看不清大屏幕，点对话框里的“看题面”。每题第一个猜中的同学加 ${PUZZLE.points} 修为。`, '2026-12-17'],
        ['修为说明 · 写明要多少修为', '点面板上的境界或“修为说明”，能看到本班这学期每个境界、每个小层次要多少修为，你现在有多少、离下一个境界还差多少。每个班、每学期的课次不同，数值会不一样，以那里显示的为准。', '2026-12-17'],
        // 2026-12-17（阶段 400）：向新之城手机、平板版式（只有习经的同学看得到这一条）
        ...(config.course === 'xjp-economy' ? [['第八章 · 向新之城 · 手机和平板铺满屏幕玩', '用手机点“开始游戏”就铺满屏幕，横过来地图更大，竖着拿也行；iPad 也直接铺满。开始前只下载约 1 MB，配音播到哪段取哪段。进度和成绩照旧。', '2026-12-17']] : []),
        // 2026-12-17（阶段 398）：道藏坊市按品级分类、求购
        ['云间灵田 · 坊市可以求购道藏了', '坊市的“道藏”按品级从高到低排好，每张卡写着最低卖价、最高求购价和最近成交价。点开一张卡，能看成交 K 线和买卖盘口，也能出价求购：灵石先冻结，有人按这个价卖就成交，比别人的卖价高时先买便宜的、差价退回；没成交随时能撤回。', '2026-12-17'],
        // 2026-12-17（阶段 396）：知识图谱页也能做笔记（理论知识点总结页 12-09 起就能）
        ['知识图谱和知识点总结可以划线做笔记', '在知识图谱里点开一个知识点，选中卡片上的字就能划线、写批注；标题下面的四个颜色给整个知识点标重点，图上会显示你的标记，“我的标记”只看自己标过、记过的。'
          + `${config.course === 'political-economy' ? '理论知识点总结补全了导论和第八至十七章，' : '理论知识点总结'}同样能划线、写批注。记下的都在“我的笔记”里，点一条回到原处。`, '2026-12-17'],
        // 2026-12-16（阶段 395）：静修“修行录”补签
        ['云间灵田 · 静修可以补签了', '静修“修行录”的日历下面多了“补签”：漏了打卡，最近 3 天里的可以补，每月 2 次；补签当天要先静修满 25 分钟、点亮打卡。补签只接上连续天数，不计时长、不得悟玉；连续打卡的成就照常算。'
          + '12 月 10 日因为系统更新断了的同学，到 12 月 31 日（含当天）都能补这一天，不占次数。', '2026-12-16'],
        // 2026-12-11 第六批上线（阶段 391）：笔记铺满右侧、游戏时自动收起；面板悬停展开；云间灵田导航栏“灵宠”、浮岛摆灵宠小屋
        ['“我的笔记”铺满右侧一整条', '“我的笔记”展开时贴着页面右边、上下铺满（不再立在按钮上方）。电脑上鼠标停在右下角“笔记”按钮上就展开，移开自动收起，点一下可以一直开着（点“×”或按 Esc 关上）。'
          + '老师开始抢答、闯关、PK 对决这类游戏，或者弹出投票的时候，笔记会自动收起，等游戏结束再出来。', '2026-12-11'],
        ['左下角面板：鼠标移上去自动展开', '电脑上面板收起的时候，鼠标停在“展开”按钮或小圆图标上，面板自动展开，鼠标移开自动收回；点一下就一直开着。手机上照旧点一下展开。', '2026-12-11'],
        ['云间灵田 · 导航栏新添“灵宠”', '底部导航栏最后一颗换成“灵宠”，点它打开灵宠面板（老师开放灵宠以后可见）；“仙途长卷”从左上角“今日修行”里的“仙途长卷”进。'
          + '洞天的浮岛上现在也能摆灵宠小屋——摆在浮岛上只作摆设，想让灵宠回屋睡觉，小屋要放在主岛。', '2026-12-11'],
        // 2026-12-10 第五批上线：右下角“笔记”按钮（阶段 378 补丁 b）、方向键翻页、旁听凭课堂码（阶段 387）
        ['右下角新添“笔记”按钮', '课堂页和理论知识点总结页的右下角多了一个“笔记”按钮。电脑上鼠标停在按钮上，页面右侧就展开“我的笔记”，移开自动收起，点一下可以一直开着；手机上点一下打开。'
          + '选中页面上的文字可以划线、写批注，“我的笔记”里看本页和这门课的全部笔记，可以搜索、导出。本页有笔记时，按钮右上角显示条数。', '2026-12-10'],
        ['电脑上用方向键翻页', '全屏答题时，键盘 ↑ ↓ ← → 换题（这一题比一屏长时，↑ ↓ 先往下滚，到头再换题）；不全屏时，这几个键跳到上一个、下一个环节的开头。', '2026-12-10'],
        ['旁听的同学：每堂课输一次课堂码', '旁听的同学以后每堂课要在“我的课堂”里输一次这堂课的课堂码（老师在课上公布），只能看这一堂课；输过码的课堂会列在“课堂”里。本班同学不受影响，照常不用课堂码。', '2026-12-10'],
        // 阶段 386（2026-12-10 第四批上线）：习经第八章经营游戏 · 向新之城（只有习经的同学看得到这一条）
        ...(config.course === 'xjp-economy' ? [['第八章 · 经营游戏 · 向新之城', '第八章辩论赛前面新加了一个城市经营游戏：先做制造城教学案例，再挑战商贸城、河湾城（各 100 分）。'
          + '点“开始游戏”就能玩；完成一局，成绩自动记到这堂课，可以反复挑战。', '2026-12-10']] : []),
        // 阶段 385b（2026-12-10 第三批上线）：首页“我的课堂”重新排版
        ['我的课堂 · 重新排了版', '登录后首页的“我的课堂”，课堂排在最前面，往期课堂接在开放中的课堂下面（点那条线展开）；'
          + '知识图谱、理论知识点总结、云间灵田和我的笔记收进下面一条“复习与拓展”，手机上一张一行。', '2026-12-10'],
        // 阶段 379／379b、382、384、381（2026-12-10 下午上线）：洞天扩建与浮岛、新树，提示不挡题目，灵宠技能，灵契对话画面
        ['云间灵田 · 洞天扩建与浮岛', '洞天的草地往外扩了一圈，小景能摆得更开，原来摆好的位置都不动；绯桃花树、苍翠松、青冠榕、垂丝柳换了新模样。'
          + '主岛旁的三座浮岛可以用灵石置办，置办后能在岛上摆小景，冬日限定的小景也能摆上去；不想要了可以退还，收回一半灵石。', '2026-12-10'],
        ['云间灵田 · 提示不再挡题目', '完成任务、达成成就的提示挪到右上角，停一会儿就收起，点一下也能收起；田里答题时，提示不再挡住题目，题目关上以后再出来。', '2026-12-10'],
        ['云间灵田 · 灵宠技能', '召唤灵宠以后，可以在灵宠面板的“技能”里用灵石学两门技能，按账号各学一次——浇水（10,000 灵石）：跟着你的灵宠每 2 小时替你浇一轮田（初生 3 块、觉醒 6 块、蜕变 10 块、化境全部）；'
          + '偷采（20,000 灵石）：每 4 小时去一位道友的灵田采一株熟了的灵草，每天最多 3 趟，碰上守田阵法会被挡回来。'
          + '你不在的时候也会干（最多补最近 24 小时）；灵宠饿了不干活，夜里 3:00—6:00 休田也不干（老师开放灵宠以后可见）。', '2026-12-10'],
        ['云间灵田 · 灵契对话画面', '灵契挑战改成对话的样子：问心关由灵宠在气泡里问你，论道关由守关者发问；答案做成答题牌，旁白融进了画面，答对时灵宠会开心地跳一下（老师开放灵宠以后可见）。', '2026-12-10'],
        // 阶段 377（2026-12-10 上线）：免课堂码登录、“我的课堂”、班级启用码、公用电脑自动退出
        ['登录不用课堂码，新添“我的课堂”', '登录不用再填课堂码：在首页填姓名、学号和个人密码就能登录（用过的手机、电脑不用再输密码）；还没设过密码的同学，第一次登录时仍要填一次课堂码。'
          + '登录以后先到“我的课堂”：老师开放的课堂点“进入课程”（进入开着的课堂就算这次课登录）；往期课堂、知识图谱、理论知识点总结和云间灵田的入口也在这里，还能请假。'
          + '新的班级显示“未启用”时，输一次老师在课上公布的班级启用码。'
          + '在公用电脑上登录不要勾“保持登录”：30 分钟没有操作，或者关掉页面几分钟以后，会自动退出；用完也可以直接点“退出登录”。', '2026-12-10'],
        // 阶段 378（2026-12-10 上线）：学生笔记——划线、批注、板块笔记、导出
        ['我的笔记：划线、批注、导出', '选中页面上的一段字，可以划线（四种颜色）、写批注、复制；每个板块标题旁的“＋笔记”不用选字也能记一条。'
          + '每条笔记自动记下课程、章节（案例）和知识点。右下角的“笔记”按钮（课堂页左下角面板里的“我的笔记”也能打开）按章节和知识点整理，可以搜索、按颜色筛选，点一条回到原文；'
          + '还能导出 Word、Markdown 或打印成 PDF。笔记只有你自己看得到：存在这台设备上，并同步到课程后台，换设备登录也能看到。', '2026-12-10'],
        // 阶段 380（2026-12-10 上线）：云间灵田冬日礼物（北京时间 12 月 11 日 6:00 起）、冬日限定小景和冬日红绒帽（每年 12 月）
        ['云间灵田 · 冬日礼物', '从 12 月 11 日起，瑶光鹿送给每位同学（老师开放灵宠以后可见）；以前为它付出的灵石、草药、丹药、悟玉都原样退回，进灵田会收到一份礼物。'
          + '《瑶林寻踪》这一章成了入门故事：不用缴、不用召唤，第一次走完照样给修为。', '2026-12-10'],
        ['云间灵田 · 冬日限定', '每年 12 月，洞天布置里多出五件冬日小景：彩灯雪松、礼物堆、雪人、彩灯拱门、姜饼小屋，入夜彩灯一明一暗；'
          + '灵宠面板里可以置办冬日红绒帽，买一次所有灵宠都能戴，每只可以单独戴上、摘下。过了 12 月不再出售、也不显示，东西一直留着，来年 12 月自动回来。', '2026-12-10'],
        // 阶段 374（2026-12-09）：静修“考试计划”；阶段 373：灵契闯关背景铺满整页、取题修好、功课一键领取、道藏卡牌包、道号（首成礼是彩蛋，不写）
        ['云间灵田 · 静修考试计划', '静修底栏新添“考试计划”：拍照、截图，或选 Excel、Word 考试安排表，课程、时间、地点自动认出来（也可以粘贴文字、手动添加）；选好每天复习多久，就排好每一天复习哪一门。'
          + '静修首页看得到考试倒计时和今天的复习，点“开始”直接静修，学完自动打勾，没做完的第二天顺延；还能导出到手机日历。考试信息只存在你自己的设备上，不上传。', '2026-12-09'],
        ['云间灵田 · 灵契闯关', '闯灵契时，场景画铺满整个页面，灵宠和守关者就站在里面，手机横着、竖着都合适。有时“题目暂时取不到”的问题也修好了：在一门课开启的章节，从另一门课进灵田也能接着闯。', '2026-12-09'],
        ['云间灵田 · 功课、卡牌包、道号', '每日功课可以一键领取；灵宠的宠粮铺（老师开放灵宠以后可见）上架道藏卡牌包，5000 灵石一包，每天最多 3 包；偷菜时，灵植品阶越高，越容易触发守田阵法；'
          + '每位同学多一次改道号的机会（“设置”里点“改道号”）；看到不雅的道号，可以在道友名单里点“举报”，只有老师看得到是谁举报的。', '2026-12-09'],
        // 阶段 375（2026-12-09）：法宝随时祭出、笑脸挪到课后心得、修炼场上限、辩论用时、数据猜猜猜 8 秒
        ['法宝随时祭出', '解锁的法宝可以随时祭出：在左下角面板里点一下，画面只在你自己的页面上放，不限次数。全班都能看到的那种改叫“祭上大屏”，仍是每件一次、每次课最多一件，点两下才祭出。', '2026-12-09'],
        ['课后心得 · 感觉怎么样', '“上完这堂课，你感觉怎么样？”从匿名建议箱挪到了“课后心得”最上面，还是每堂课选一次。', '2026-12-09'],
        ...(config.course === 'political-economy' ? [['修炼场 · 每天上限 32', '修炼场每天的修为上限从 30 提高到 32，4 分的题做 8 道正好拿满。', '2026-12-09'],
          ['辩论赛、数据猜猜猜', '辩论赛节奏加快：选论据卡和自由讨论 4 分钟，聊天室 2 分钟，论据卡对一对 30 秒。数据猜猜猜每题作答时间改为 8 秒。', '2026-12-09']] : []),
        ...(config.course === 'xjp-economy' ? [['辩论赛、数据猜猜猜', '辩论赛节奏加快：选论据卡和自由讨论 3 分钟，聊天室 1 分 30 秒，论据卡对一对 30 秒；第七章的辩论赛挪到了快问快答前面。数据猜猜猜每题作答时间改为 8 秒。', '2026-12-09']] : []),
        // 阶段 372（2026-12-09）：灵契里的灵宠头像按头和身子居中
        ['云间灵田 · 灵宠头像', '灵契里的灵宠头像都挪到了圆框正中：丹霞鸾、玄岳麟、沧澜蛟不再蹲在下半截，七只大小也一致了。', '2026-12-09'],
        // 阶段 366（2026-12-04）：云间灵田背景音乐（默认关闭）、每日功课；阶段 363 后续：灵宠在灵田里走动、双击特写、单击摸摸
        ['云间灵田 · 背景音乐、每日功课', '云间灵田有了背景音乐：四首原创古风曲子（筝、箫、竹笛），随机轮流放；背景音乐默认关闭，点右上角“音乐”可以打开，再点一下就关，“设置”里能调音量、换一首。'
          + '每日功课：每天六件小事——照料灵田 3 块次、收获 1 块灵田、答对 2 道灵田题、静修 15 分钟、看 1 位道友的灵田，第六项每天写在面板里；'
          + '每做完一项领 50 灵石，六项都领完再得全勤 300，每天共 600。在左上角“今日修行”里看和领，每天早上 6:00 刷新。', '2026-12-04'],
        ['云间灵田 · 灵宠走动', '灵宠（老师开放灵宠以后可见）会在灵田里四处走动，歇脚时做各种小动作；双击灵宠可以拉近看特写，再双击回到全景；单击灵宠就能摸摸它。', '2026-12-04'],
        // 阶段 368、369（2026-12-04）：习经 PK 全班分队、四步台阶、前后测四选一、重点概念、连线题、辩论用时
        ...(config.course === 'xjp-economy' ? [['PK 对决 · 全班分队', '擂台抢答、因果链拼图赛、数据猜猜猜也改成全班分队：老师点“分组”后，全班随机分成红、蓝两队，每人在自己页面弹出的对话框里作答——'
          + '擂台四选一，因果链选“下一环”，数据猜猜猜在四个数里选出材料里的真实数字；答对人数多的一队得 1 分，最后得分高的一队每人修为 +1。', '2026-12-04'],
          ['快问快答 · 四步台阶', 'Q1—Q3 每道研讨题下面换成四道小题：① 亮明观点 → ② 教材依据 → ③ 案例事实（多选）→ ④ 回到题目说明，四道题的正确选项连起来就是一段完整的回答。'
          + '前测、后测改成四选一；本节课重点里加了“重点概念”（先看“以前常以为……”，老师核对以后显示“其实……”）；案例 16 新添一道“堵点—办法”连线题；辩论赛各步用时有调整。', '2026-12-04']] : []),
        // 阶段 370（2026-12-04）：政经“概念串联”换成全屏游戏
        ...(config.course === 'political-economy' ? [['全屏游戏', '每个案例辩论赛后面原来的“概念串联”换成了全屏游戏，一个案例一种玩法：PK 对决（擂台抢答、因果链拼图赛、数据猜猜猜、时间轴排排站）全班随机分成红、蓝两队，'
          + '在自己的页面上作答，得分高的一队每人修为 +1；机制图闯关在老师点“开始”以后推链条、比用时；小资料分析限时闯关在老师启动后点“参与闯关”，三关全对 +5，这三道题也算作答。', '2026-12-04']] : []),
        // 阶段 362 后一半＋363（2026-12-03）：云间灵田导航栏彩色图标；灵宠页面换字体、灵契每关插画和成长四态、灵宠小屋只列已结缘的
        ['云间灵田 · 导航栏新图标、灵宠页面换新', '云间灵田底部导航栏换了一套彩色小图标，和坊市的灵石是同一种画法。'
          + '灵宠小屋和灵契（老师开放灵宠以后可见）的字放大、加深了，换了更活泼的字体；灵契的每一关都配了插画，闯关时还能看到灵宠四个成长阶段的样子；'
          + '灵宠小屋只列已经结缘的灵宠，版面更简洁，打开也更快。', '2026-12-03'],
        // 阶段 364（2026-12-03）：建议箱上方的笑脸每堂课只能选一次
        ['这堂课感觉怎么样', '建议箱上方的“上完这堂课，你感觉怎么样？”改为每堂课只能选一次：选了以后不能再改，刷新页面或换一台设备打开，显示的都是你选的那一个。', '2026-12-03'],
        // 阶段 365（2026-12-03）：习经 12 个案例第一课时加时间轴排排站；政经案例08 弹幕问2 换题
        ...(config.course === 'xjp-economy' ? [['PK 对决 · 时间轴排排站', '部分案例的第一课时读完材料后，新增“PK 对决 · 时间轴排排站”：'
          + '全班随机分成红、蓝两队，在自己页面上给事件排先后，得分高的一队每人修为 +1。', '2026-12-03']] : []),
        ...(config.course === 'political-economy' ? [['案例08 · 弹幕小问题', '案例08 的弹幕小问题问2 换了新题：外卖骑手、网约车司机是自由职业者还是雇佣劳动者？', '2026-12-03']] : []),
        // 知识图谱：两门课“资料与延伸阅读 → 复习资料”里，放在“理论知识点总结”前面
        ...(config.course === 'political-economy' ? [['知识图谱', '每个案例页最后“资料与延伸阅读”的“复习资料”里新添“知识图谱”（在“理论知识点总结”前面）：把全书 91 个概念连成一张图，'
          + '按章、按案例看结构；点一个概念看教材原文、一句话和易错提醒，还能看到容易弄混的概念、和它有联系的别章概念（附着教材里的原话）。可以搜索，也可以只看重点、难点。', '2026-12-03']] : []),
        ...(config.course === 'xjp-economy' ? [['知识图谱', '每章最后“资料与延伸阅读”的“复习资料”里新添“知识图谱”（在“理论知识点总结”前面）：把导论和第一至十五章的 124 个知识点连成一张图，'
          + '按章、按节看结构；点一个知识点看教材原文、要点、记忆口诀和易错提醒，还能看到容易弄混的提法、和它有联系的别章知识点（附着教材里的原话）。可以搜索，也可以只看重点、难点。', '2026-12-03']] : []),
        // 2026-12-03 上线的灵宠板块（阶段 359，12-02 开始做）：静修悟玉新规则对所有同学生效；灵宠按课程由老师开放
        ['云间灵田 · 灵宠（老师开放后可见）', '云间灵田新添“灵宠”：七只灵宠从低到高是鹿、狐、虎、凤、麟、龙、兔，炼气可以挑战鹿，筑基挑战狐，结丹挑战虎，元婴再往上。'
          + '每只灵宠对应课程的几章：缴灵石、草药、丹药开启一章（后四章另缴悟玉），闯过四关——“问心”读故事答题，“论道”出道藏卡答题'
          + '（要用到本章的道藏卡，收藏并参悟到要求的阶段才能上场，每位同学抽到的卡不一样，缺的可以去卡牌坊市换）。第一次完成一章得 3—10 点修为；'
          + '鹿、狐、虎完成后用悟玉召唤，后四只要四章都完成、开宝箱得其中一只（每人最多两只）。结缘以后用灵石买宠粮和水喂养，'
          + '成长够了做突破试炼（连续答对 5、10、15 题）。灵石可以按牌价换成悟玉（悟玉不能按牌价换回灵石），牌价每天早上 6 点浮动一次；悟玉也可以在“悟玉集市”里挂单卖给同学，价格自己定。'
          + '灵宠由老师按课程开放，开放后灵田右下角会出现“灵宠”按钮。', '2026-12-03'],
        ['宗门共建 · 每个新学期重开', '云间灵田里的宗门共建（三处建筑）以后每个新学期重开一次：新学期开了新班以后进度清零，由新学期班级的同门重新建，宗主也在新学期班级的同门里推选，而且不再要求元婴以上——本宗这学期班级的弟子里修为最高的担任；往届班级的同学可以看进度，不再参与共建。以前领过的建成纪念照旧留着；这学期已经建的进度不受影响，建成了还没领的纪念记得在这学期领。', '2026-12-03'],
        ['云间灵田 · 手机横屏', '手机竖着打开云间灵田时，点右上角的全屏按钮就进入全屏横屏：能自己横过来的手机直接全屏横屏；转不过来的（苹果手机、微信里打开的网页）会把画面转过来，把手机横着拿就行（浏览器能全屏的同样全屏，苹果手机的浏览器不能全屏，只转画面）。再点一下回到竖屏；要打字的时候画面会先转回竖屏，打完再转回去。竖屏下面那一排工具也改成了图标加名字，不再挤出格子。', '2026-12-03'],
        ['静修 · 悟玉新规则和宗门主殿静修处', '静修得悟玉的规则改了：每满 5 分钟专注得 1（25 分钟得 5，原来是 10）；和道友同室专注，每满 25 分钟再加 1；'
          + '在本宗主殿（千里修业阁、明辨藏经阁、会友讲学堂、精微观星阁）里专注，每满 25 分钟再加 1：底栏“同修”里一直有本宗这一间，只有本宗弟子看得到、进得去——这学期宗门共建还没把主殿建成时，它标着“未解锁”，写着共建到了哪一步，建成以后就能进去静修。'
          + '休息、暂停不算。每人每天最多得 21 悟玉（每天从早上 6 点算起），到了上限照常计时、照常记专注时长。已经得到的悟玉不变。', '2026-12-03'],
        // 2026-12-02 阶段 355：修炼场每个案例补 12 道新题；乾坤袋“全部售给药铺”先确认
        ['修炼场新题 · 每个案例多 12 道', '修炼场每个案例新增 12 道题：易错判断、情境辨析、思考辨析各 4 道（政经案例 01—14、习经第一至八章的 10 个案例）；'
          + '云间灵田里浇水、锄草、种地、收获和守田阵法抽的也是这些题，题多了，重复也就少了。另外，云间灵田乾坤袋里的“全部售给药铺”'
          + '（所有灵草，或者一味灵草全卖）先弹一个确认框，写明卖多少份、得多少灵石，点“确认卖出”才卖，免得误触。', '2026-12-02'],
        // 2026-12-01 阶段 354：云间灵田种地、收获也抽题；题目难度随开垦的灵田数分“护阵五重”
        ['云间灵田 · 种地、收获也抽题，田越多题越难', '除了浇水、锄草，种地（播种）和收获（含一键收获）时也有一定概率先答一道本课程修炼场的题，答对才执行（概率由老师设置）。'
          + '题目难度跟着自己开垦的灵田数走，分“护阵五重”：5 块以内第一重，多是易错判断和情境辨析；每多开垦 5 块升一重，思考辨析越来越多，'
          + '21—25 块第五重以思考辨析为主。换一批道友、偷菜触发守田阵法时答的题也一样，答题框上会标出“护阵第几重”。'
          + '另外改了抽题办法：每人先出自己最近 30 天没见过的题，一轮做完才会重复（以前是每次随便抽，容易撞到刚做过的题）。', '2026-12-01'],
        // 2026-12-01 阶段 353：每天的刷新改到早上 6 点
        ['每天的刷新改到早上 6 点', '修炼场每天的修为上限，云间灵田的服丹（每天 3 颗）、偷采（每天 10 次）、宗门日常委托、三卷道藏、换一批道友、宗门捐献、'
          + '每天 500 次操作和服丹折算的网站修为，都改在北京时间早上 6 点换新的一天（原来是半夜 12 点）：凌晨 0—6 点还算前一天，'
          + '正好接上灵田 3:00—6:00 的夜间休田；周委托和服丹折算的每周上限从周一早上 6 点算起。', '2026-12-01'],
        // 2026-11-30 阶段 351：弹幕表情新添第二套“小道友上大学”（24 个动图）
        ['弹幕表情 · 新添“小道友上大学”24 个动图', '“发弹幕”旁边的“表情”里多了一页“小道友上大学”：为师传你绝世武功、恍然小悟、早八人、赶DDL中、求划重点、逢考必过、'
          + '干饭去、晚安道友……24 个会动的表情，点一个就发到投屏上，和修仙表情一样不计修为；匿名建议箱里的“表情”也有这一页。', '2026-11-30'],
        // 2026-11-29 阶段 348：课后心得 ① 必选、云间灵田写清一田收成和新诗句、习经抢答闯关老师开放以后才显示
        ['课后心得 · 先选“印象最深”', '课后心得的 ① 每张卡片右下角有“○ 点选”：点一张卡片选上（单选），卡片变绿、写着“✓ 印象最深”。① 没选不能保存心得；'
          + '以前交过、没选 ① 的，打开页面时 ① 会圈出来，选上再点一次“保存心得”。', '2026-11-29'],
        ['云间灵田 · 一田能收几份写清楚了', '灵种价格是一整田的：选灵种、点空田时会写明“种一田多少灵石，丰收几份，药铺每份多少，全卖多少”，'
          + '比如天灵果种一田 64 灵石，丰收 4 份，药铺每份 52 灵石，全卖 208 灵石。每日诗句新增两句：“一水护田将绿绕，两山排闼送青来”“平畴交远风，良苗亦怀新”。', '2026-11-29'],
        ...(config.course === 'xjp-economy' ? [
          ['抢答、闯关 · 老师开放以后才显示', '没有用本堂课的课堂码登录、旁听、请假补做或查看历史课堂时，抢答、小资料分析闯关和机制图闯关也先收起，'
            + '老师开放以后才显示（补做、查看历史课堂时，那堂课老师开过的才显示）；网络不稳时也不会提前露出来。', '2026-11-29'],
        ] : []),
        // 2026-11-28 阶段 346：突破元婴、化神的画面换新（用户：“不用改了，学生更新说明里面说一下吧”）
        ['突破画面 · 换新了', '修为突破到「元婴」「化神」时的画面重新做了：表情包里的小道友从一团金光里显出来，突破元婴时睁眼、举起双手；'
          + '突破化神时换上月白金边的袍子、星星眼，身边绕着五色光点。“元婴”“化神”两个大字和祝福语换成了毛笔字；手机竖着看时画面更大，名牌在画面下方。', '2026-11-28'],
        // 2026-11-28 阶段 345：辩论赛每人一次发言、点赞名额、步骤卡片倒计时；习经经营沙盘指标怎么算、步骤卡片倒计时
        ['辩论赛 · 每人发一次言，点赞名额按两方人数分', `辩论聊天室里每人只能发一次言（2—${DEBATE.textMax} 字）：发之前可以先在输入框里写好、改好；发了想改，点自己发言旁的“撤回”，改好再发。`
          + `点赞加修为改成：一共 ${DEBATE.slots} 个名额，按两方聊天室的人数分（每方至少 1 个），每方在本方里按收到的赞数排，名额上的同学各加 ${DEBATE.likes} 修为；`
          + '名额边上赞数一样的同学平分（每人至少 1）。每一步卡片的标题上也能看到这一步的倒计时。', '2026-11-28'],
        ...(config.course === 'xjp-economy' ? [
          ['经营沙盘 · 指标怎么算、每步倒计时', '经营会的指标下面多了“这些指标是怎么算出来的”：从起点分开始，三项决策、突发事件、改投成本各让每一项加减多少，一行一行列出来。'
            + '选角色、本组聊天室、经营会三张卡片的标题上能看到老师大屏这一步的倒计时。', '2026-11-28'],
          ['限时抢答、小资料分析闯关 · 老师重新开放以后照样能参加', '老师点“只给没交的同学再来一次／再开放”以后：上次没有交卷的同学，抢答对话框照样会弹出；'
            + '闯关上次进了场、没交卷的，回到“参与闯关”重新开始，计时从这次算起（以前有时会停在倒计时上关不掉）。交过卷的成绩照旧。', '2026-11-28'],
        ] : []),
        // 2026-11-27 阶段 344：账号只能本人使用；新设备上限；灵田夜间休田、每日上限
        ['账号安全 · 只能本人登录使用', '账号只能本人登录使用，不得交给 AI、脚本或他人代为登录、代为操作；发现后云间灵田销号、修为视情况扣除。'
          + '同一个学号 7 天内在 5 台以上的新设备上登录，再换新设备要等老师允许；在微信里打开时登录记录常常保存不住，建议点右上角“…”选“在浏览器打开”。', '2026-11-27'],
        ['云间灵田 · 夜间休田和每日上限', '每天凌晨 3:00—6:00 是夜间休田：灵田只能看，不能种、收、卖；每人每天在灵田里最多操作 500 次。'
          + '另外修好了一个偶发问题：网站修为境界一时读不到时，灵田存档可能读不出来、进不了灵田，现在不会了。', '2026-11-27'],
        // 2026-11-27 阶段 343：灵根·定力按有效在线时长
        ['灵根 · 定力按有效在线时长算', '“灵根”里的定力改按有效在线时长算：页面开着、人不在的时间不再一直累加（每段连续在线最多算 2 小时、每天最多算 3 小时）；'
          + '外圈改为全班前 10% 的水平，达到就是满格，不会再被一两位特别高的同学把大家都压扁。上课跟着老师走、课后静修和回看复习都算。', '2026-11-27'],
        // 2026-11-26 阶段 338：习经机制图闯关（选错从头再来、各自计时）、小资料分析“参与闯关”、经营沙盘、后测改选理由；政经线索并进题目；两门课情境猜谜每课 8 题
        // 2026-11-27 阶段 342：聊天室撤回、字数提示、辩论赛先写后发与只显示姓、表情变大、情境猜谜新样子（习经：弹幕小问题等老师开放）
        ['聊天室 · 发言可以撤回再改', '辩论赛、经营沙盘、分组讨论的聊天室里，自己的发言旁边有“撤回”：点一下，再点“确定撤回”，这条发言大家就看不到了，原话放回输入框，改好再发送'
          + '（重新发的排在最后，原来的点赞不带过去）。发言时间结束、课堂停止提交以后不能撤回。', '2026-11-27'],
        ['辩论赛 · 选论据卡 6 分钟，先写好观点再发', '辩论赛的“② 选论据卡 · 自由讨论”改成 6 分钟。这一步聊天室的输入框已经可以写了：边讨论边把想说的话写好，到“③ 聊天室发言点赞”这一步才能点“发送”。'
          + '辩论聊天室里同学的名字只显示姓（如“张同学”）。', '2026-11-27'],
        ['字数提示', '有字数限制的地方（聊天室、弹幕、情境猜谜、心得、回复老师等），点进输入框以后，框的右下方显示“已写几个字／最多几个字”，快写满时变色提醒。', '2026-11-27'],
        ['表情变大了', '“发弹幕”旁边的表情选择框放大了，聊天室、弹幕和建议箱里的表情也显示得更大，看得清是哪一个。', '2026-11-27'],
        ['情境猜谜 · 新样子', '情境猜谜的抢答框换成了和闯关一样的样式：上面一条标题栏写着第几题、还剩几次机会，倒计时是一个大圆圈，抢答框更醒目。', '2026-11-27'],
        ...(config.course === 'political-economy' ? [
          // 2026-11-27 阶段 340：弹幕小问题等老师开放、热身挪到线索 01 后面
          ['弹幕小问题 · 等老师开放再发送', '弹幕小问题现在要等老师在大屏上点“开放作答”以后才能发送；开放以前问题照常显示，可以先想一想。'
            + '原来学习路线上的热身问题挪到了线索 01 后面：读完线索 01，问题上面有一句话把线索和问题连起来。', '2026-11-27'],
          ['线索都放到了要用它的题目前面', '以前有几条线索单独放在概念学完之后（比如只给辩论赛论据卡用的）。现在它们都放到了要用的地方：辩论赛论据卡用的线索，'
            + '在辩论赛“② 选论据卡”这一步的开头；概念讲解里提到的，在那个概念第 1 步的开头。只有案例开头讲“事情怎么开始”的线索还放在最前面。', '2026-11-26'],
        ] : [
          // 2026-11-27 阶段 342：闯关老师可以全班重新开一局（用户：“如果有同学在老师开放后就进去做了题目，老师关闭后重新开放，之前做的那部分同学就无法再加入了。”）
          ['闯关 · 老师重新开一局，全班都能再参加', '材料归纳抢答、小资料分析闯关：老师点“全班重新开一局”以后，上一局作废（交过的卷、名次和加的修为都撤回），'
            + '交过的同学页面上这几道题会回到没递交，可以重新参加。机制图闯关：老师收起以后再点“开始”就是新的一局，上一局的通关成绩不再算，大家都从头闯、重新计时。', '2026-11-27'],
          // 2026-11-27 阶段 342：习经弹幕小问题也等老师开放（用户：“弹幕小问题，也需要老师开放才能做，不然很多同学都提前写进去了。”）
          ['弹幕小问题 · 等老师开放再发送', '弹幕小问题现在要等老师在大屏上点“开放作答”以后才能发送；开放以前问题照常显示，可以先想一想。', '2026-11-27'],
          ['机制图闯关 · 选错一步就从头再来', '机制图闯关换了规则：推链条、Boss 战任何一步选错，都要从第一关从头再来。计时从你第一次点“开始闯关”算起，'
            + '中途重来不停表，刷新页面也接着算；比的是谁用时最短（各算各的，网速快慢不影响）。Boss“想当然”现在有了形象和血条，答对一题砍它一格血。', '2026-11-26'],
          ['小资料分析 · 自己点“参与闯关”', '迁移任务的小资料分析：老师启动闯关以后，页面上出现“参与闯关”按钮，点了才进入、才开始计时（各算各的，谁先进去都一样）。'
            + '三则小资料一关一关做，每关点“递交本关”后就不能再改；时间到了自动交卷。按答对的题数和用时排名，交卷后页面上显示完整的题目、答案和你错在哪里。', '2026-11-26'],
          ['经营沙盘 · 自动进组、自动选代表', '经营沙盘递交角色以后，会自动带你进入本组聊天室；老师进入“代表投票”时，各组聊天室里点赞最多的同学自动当选代表。'
            + '“经营会”上方有一条步骤条，跟着老师的经营大屏走；结算以后写明经营是否合格、你这次加了多少修为。', '2026-11-26'],
          ['后测投票 · 改了选择写一句理由', '后测投票如果和前测选得不一样，题目下面会出现一个小框：写一句是哪条事实线索或哪个理论抓手改变了你的判断，递交给老师。', '2026-11-26'],
        ]),
        // 2026-11-27 情境猜谜先看玩法、“进入情境猜谜”按钮、出题后切出页面每次多等 3 秒
        ['情境猜谜 · 先看玩法，抢答时留在本页', '老师打开情境猜谜后，页面上方先弹出玩法，等老师出题再全班统一倒计时；没弹出来的话，点页面“情境猜谜”一节里的“进入情境猜谜”。'
          + '出题以后如果切到别的应用或标签页，每切出一次，这一题的抢答就要多等 3 秒才交上，所以抢答时请留在本页。', '2026-11-27'],
        ['情境猜谜 · 每课 8 题', '情境猜谜加了题，每节课 8 题，老师挑着出。老师出题后，页面上方弹出抢答框，第一个猜中的加 5 修为。', '2026-11-26'],
        // 2026-11-26 阶段 337：辩论赛五步与“论据卡对一对”、深度思考递交（政经）、情境猜谜一页（政经）、课后心得（两门课）
        ['辩论赛 · 选论据卡有 10 分钟了', '辩论赛先用 1 分钟投辩前票选立场；接着用 10 分钟和同桌（或同一立场的同学）一起看论据卡，商量哪几张适用于你的立场，选 2 张递交，再想好要在聊天室里说的话。'
          + '聊天室发言点赞结束后，多了一步“论据卡对一对”：页面上显示你选的每张卡偏向哪一方、和你的立场是否一致（论据卡没有对错之分，想想你是怎样用它的），然后再投辩后票。', '2026-11-26'],
        ...(config.course === 'political-economy' ? [
          ['深度思考 · 先递交，老师揭晓后看解答', '“深度思考”这道题改成递交：凭直觉选一个，点题目下方的“递交”（不计分）。老师在课上揭晓以后，就能在题目下方展开解答，看讲解、带走一句话和教材原文（不用到「筑基」）。', '2026-11-26'],
          ['情境猜谜 · 单独一页', '“课后自修”前面多了一页“情境猜谜”：老师在大屏出一个小情境，猜它说的是本案例哪个概念。老师出题后，页面上方会弹出抢答框，第一个猜中的加 5 修为。', '2026-11-26'],
        ] : []),
        ['课后心得', `${config.course === 'political-economy' ? '“概念小结”页的概念卡' : '“本节课重点 · 本章知识点小结”里的知识点卡片'}换成了“课后心得”：选出这节课印象最深的${config.course === 'political-economy' ? '概念' : '知识点'}，`
          + '给每一个的掌握情况打个分（掌握了／基本懂／还没懂），再像记笔记一样写几句心得，点“保存心得”交给老师。以后可以改了再保存；不加修为，老师会根据大家的心得调整讲法。', '2026-11-26'],
        // 2026-11-26：猜词游戏大屏（用户：“习经中每章的正文都加入猜词游戏……一开始让学生选择加入/不加入；然后加入的同学投票选择抽1人上台或抽2人上台……政经中把这个游戏放在课后自修前面。”）
        ['猜词游戏 · 自己选择加入、投票抽几人', `猜词游戏搬进了正文（${config.course === 'political-economy' ? '“课后自修”前面的一页' : '每个出门测前面'}），是额外小游戏，不计入本课的时间和分值。老师打开猜词大屏后，页面下方弹出“加入／不加入”；加入的同学投票：抽 1 人上台（被抽中的同学在自己的页面上输入名字或在名单里选一位搭档）还是抽 2 人上台。当天得分第一的一组两人各加 ${wordgame} 修为。`, '2026-11-26'],
        // 2026-11-26：解答等老师核对后才显示（用户：“概念解答等，得等老师核对以后才在学生端显示，学生自己提前做完题不显示……一键发布答案”）
        ['题目解答 · 老师核对后才能看', '从今天起，递交以后还不能马上看解答：要等老师在课上核对这道题，或者课后老师发布答案。还没核对时，题目下面的按钮写着“🔒 解答：老师核对后可看”，点一下会再问一次有没有放开。境界要求和以前一样：普通解答要到「筑基」，四步解析不看境界。做错的题也是老师核对或发布答案以后，才进“回温”。', '2026-11-26'],
        // 2026-11-26：匿名建议箱第三个标签“纯唠嗑”（用户：“匿名建议箱再增加一个标签：纯唠嗑，可以跟老师分享一些生活、学习中的趣事或者迷茫疑惑等等”）
        ['匿名建议箱 · 新增“纯唠嗑”', '匿名建议箱多了第三个标签“纯唠嗑”：生活、学习里的趣事，或者迷茫、困惑，想到什么都可以跟老师聊聊，不一定和这堂课有关。照样是匿名的，老师会看到，也可能回复你。', '2026-11-26'],
        // 2026-11-26：灵田铲除、富豪榜（用户：“铲子可以铲除刚种的菜，以防有同学种错了灵植，但是买种子的灵石不退回”“在灵田里面设置一个灵田富豪榜，按照现在拥有的灵石进行排名”）
        ['云间灵田 · 种错了可以铲掉', '刚种下、还没浇过水的灵植可以铲掉重种：点开这块田，“浇水”旁边有“铲除”，铲掉以后变回空田。买种子的灵石不退；浇过水就不能铲了，免得误铲。', '2026-11-26'],
        ['云间灵田 · 富豪榜和成交榜', '坊市右上角多了“富豪榜”：按现在手里的灵石给同一门课的道友排名，前三名上领奖台。旁边还有本周的“成交榜”，按你和多少位不同的道友成交过来排。榜上只写道号。', '2026-11-26'],
        // 2026-11-26：坊市鼓励交易的几项（用户：“挂单取消有效期，可以一直挂着。其它几条都做吧。每周一三五是集市日。”）
        ['坊市 · 挂单不再过期，一三五是集市日', '坊市里的挂单（灵植、丹药、卡牌）不再过期，会一直挂着，直到成交或你自己撤销。每周一、三、五是集市日，这三天成交免手续费。你不在的时候挂单成交了，下次进灵田会提醒你。', '2026-11-26'],
        ['坊市 · 卖药铺之前先看一眼坊市的价', '在乾坤袋里卖给药铺时，如果坊市有人出更高的价收，会直接告诉你能多卖多少，点一下就去坊市卖给他。炼丹缺药材时，也会告诉你坊市现在最低卖多少。', '2026-11-26'],
        ['每周委托 · 坊市采购单', '每周委托多了一张“坊市采购单”：交付一种你现在的境界还种不了的灵植（元婴以上是一批黄精芝），要去坊市向道友买，奖励比别的委托高。每周能领的委托从 3 张变成 4 张。', '2026-11-26'],
        // 2026-11-24：匿名建议只递交不再加修为（用户：“匿名建议箱只递交的话不再增加修为值了，只有老师点赞才增加”）
        ['匿名建议箱 · 老师点赞才加修为', '从今天起，写匿名建议、提疑问不再直接加修为；“课程共建”的建议被老师点赞采纳，才会加修为。以前已经加上的修为不变。', '2026-11-24'],
        // 2026-11-24：修炼场每单元加 4 道思考辨析（用户：“修炼场的题目能不能增加一些数量，然后增加难度，要能够让学生在做题的过程中有自己的思考过程，思考后做出选择”）
        ['修炼场 · 新增“思考辨析”', '修炼场每个单元多了 4 道“思考辨析”：先读情境和问题，再看“先想一想”的提示，自己想清楚了，再点“想好了，看选项”。四个选项都是“判断＋理由”的完整说法，只认关键词选不对，要把道理想明白。分值和情境辨析一样，每天的上限不变。', '2026-11-24'],
        // 2026-11-24：灵田文件存在本机、按实际下载报进度（同学反映“每次卡到87%就会停”）
        ['云间灵田 · 进入更快', '云间灵田的文件下载一次以后会存在你自己的设备上，以后再进来不用重新下载，快很多（灵田更新以后，只下载变了的那几个文件）。网络不好时会自动重下；开场画面上写着正在下载第几个文件、正在连接云端，等太久会提示“重新连接”，不会再一直停在 87%。', '2026-11-24'],
        // 2026-11-24：匿名建议记下提交时间（用户：“学生递交的匿名建议也要显示具体时间”），照实告诉学生
        ['匿名建议 · 记下提交时间', '从今天起，匿名建议会记下提交的时间（几点几分）：老师那边看到的是建议内容和提交时间，仍然看不到是谁写的；你在“我提过的建议”里也能看到自己每条建议的时间。', '2026-11-24'],
        // 2026-11-24：登录时姓名里的标点放宽（后台 ck_name_key）
        ['登录 · 姓名里的“·”写错也能登录', '名字中间有间隔号“·”的同学，登录时写成“.”“•”、空格，或者干脆不写，都能登录，登录后照样按点名册上的写法显示；个人密码还是要输对。', '2026-11-24'],
        // 2026-11-24：静修立愿框改版、日文字体换成中文字体（雅室只有一人时的那一项按用户要求不写进更新说明）
        ['静修 · 立愿更好写', '静修的“立愿”框换了新样子，字体也统一成中文字体；框下面有“复习本章”“读懂一个概念”“考试复习”“整理笔记”四个常用立愿，点一下就填进去，再点一下去掉，也可以自己写。', '2026-11-24'],
        // 2026-11-24：面板头部放不下时换行（同学反映“弹幕栏右上角的退出按键在弹幕栏外面点不到了”）
        ['面板右上角的“收起”不再被挤出去', '手机或微信把字调大、页面字号选“大”“特大”时，面板右上角的“字号 请假 收起”放不下，“收起”会被挤到面板外面、点不到。现在放不下就整排换到第二行，“收起”一直点得到。', '2026-11-24'],
        // 2026-11-23 晚：不起道号不能进灵田、没起道号的先用道友码、道号半年改一次、登录后提醒（用户：“现在没起道号进入灵田的同学，用静修中的道友码代替名字，
        //   道友码相当于每个人的身份证。之后不取名字不给进入灵田。然后每位同学6个月给一次修改道号的机会。”“没起道号的同学，下次登陆的时候提醒他起道号”）
        ['云间灵田 · 先起道号再进入', '云间灵田要先起一个自己的道号才能进入（2—12 个汉字、字母或数字，请文明取名）。以前没起道号就进了灵田的同学，道友们现在看到的是你的道友码（静修“同修”里的“我的道友码”，相当于每个人的身份证），登录课程网站时会提醒你，下次进灵田先起一个道号。第一次起道号不受限制，之后每 6 个月可以改一次（灵田设置里“改道号”写着下次可以改的日子）。', '2026-11-23'],
        // 2026-11-23 晚：静修环境音（用户：“你帮我把静修里面的环境音也优化升级一下吧，现在的感觉不太逼真，而且有杂音。或者可以加入一些类似于讲解视频中的比较舒缓的背景音。”）
        ['静修 · 环境音换新', '静修里的环境声换成了更真实、更柔和的声音：檐下雨声和屋檐滴水、山涧溪水、松间风声、竹叶和竹竿轻碰、炉火噼啪、翻书声、低沉的云海声，不再有“沙沙”的杂音。新增“清音雅乐”：舒缓的五声拨弦和柔和铺底，旋律随机生成、不会重复。退出大屏暂停时，计时会记到退出的那一刻，不再少算几秒。', '2026-11-23'],
        // 2026-11-23 晚：面板建议箱挪位置、能看以前的建议和老师回复（用户：“把学生控制台中的‘匿名建议箱’放在‘导出PDF’的下面，然后学生之前提过的建议和老师的回复，在里面也还能看到。”）
        // 2026-11-23 晚：建议和回复里能插表情（用户：“匿名建议和老师回复都可以使用修仙小道士的表情包”）
        ['匿名建议箱也能用表情', '写匿名建议、回复老师时，输入框下面多了“表情”按钮：点开选一个，就插到光标处，下面能预览。老师的回复里也可能带表情。', '2026-11-23'],
        ['匿名建议箱：老师回复有红点', '老师回复了你的匿名建议，面板上“匿名建议箱”的信封右上角会出现红色数字（几条新回复），按钮上写着“老师回复了你”。点开看过、关掉以后红点就消失。', '2026-11-23'],
        ['匿名建议箱挪到“导出 PDF”下面', '面板上的“匿名建议箱”挪到了“导出 PDF”下面。点开以后，下面的“我提过的建议”能看到自己在本班写过的建议、老师的回复和点赞，也可以接着回复老师；这些只有你自己能看到，老师仍然不知道是谁写的。', '2026-11-23'],
        // 2026-11-23：匿名建议箱分“课程共建”“课程疑问”两个标签，面板上多了“建议箱”按钮（用户：“把现有的匿名建议箱分成两个标签……
        //   同时在学生控制台中再做一个匿名建议箱的按钮，点击弹出后方便学生直接递交……如果被采纳直接加20修为值”）
        ['匿名建议箱分成两个标签', `写之前先选一个标签：“课程共建”——对课堂节奏、课程内容提建议，或者自己设计上课用的内容、题目发给老师，被老师采纳可以加修为；“课程疑问”——这堂课哪里没听懂、平台哪里不会操作，老师会在下一堂课统一解答。左下角面板多了“建议箱”按钮，点开就能写，不用再翻到页面最下面。`, '2026-11-23'],
        // 2026-11-23：静修第一次进入的引导、开始计时后的大屏、计时卡版式（用户：“学生第一次进入进修的时候做一段引导页面……”
        //   “点击开始进修后，进入类似于情景猜谜小游戏那样的大屏……看你们谁最先完成静修。”“这个页面可以再设计得美观一些……”）
        ['静修 · 引导、大屏和新版式', '第一次进静修会有三步引导：选性别和化身、选去藏经阁还是听雨轩、看怎么静修（右上角的“？”随时再看）。点“开始静修”就进入大屏：大圆环倒计时，旁边是同室每位同修坐在书案前的实时状态和还剩多久，按谁先完成排名次。退出大屏、切到别的页面都会暂停计时，同室的同学会看到你“切出暂停”，回来点“继续静修”。计时卡的字也放大了，手机、平板都重新排过。', '2026-11-23'],
        // 2026-11-22（深夜）：云间灵田接入进修（静修）模块（用户：“请把附件中的进修模块接入我现有的灵田游戏……完成后执行并发布吧”）
        ['云间灵田 · 新增“静修”', '灵田底栏多了“静修”：在藏经阁、听雨轩里入席（每间 8 个座位，也能自己建静室、凭邀请码约同学），番茄静修或定时自习；切出页面、离开静修会自动暂停，回来以后要自己点继续。修完一段得悟玉，可以置办衣装；“修行录”里能看每天实际静修了多久。头像（四位化身）在灵田和静修里通用，灵田左上角显示你在静修里的穿戴。同修看到的是道号；悟玉和灵石各算各的，静修不计入课程修为。', '2026-11-22'],
        // 2026-11-22（深夜）：弹幕配色（用户：“元婴独有的弹幕字体特效好像不是很明显，可以再改进一下这个紫色，显得高级一些。……思考配色如何既能突出不同宗门的特色，又能突出个人境界”）
        ['弹幕配色：外圈看宗门，框里看境界', '大屏上的弹幕，框外一圈和前面的小圆章是宗门的颜色；框里看境界：结丹多一道细金线，元婴是紫晶底色和一明一暗的紫色辉光，化神是七彩边框。元婴的“樱粉”“紫霄”两种字色换成了宝光字（上亮下深，每隔几秒扫过一道光），面板“发弹幕”的输入框里就能看到；题号小牌（问1 等）改成白色描边，金色留给结丹。', '2026-11-22'],
        // 2026-11-22（夜）：学生页手机、笔记本上更清爽，更新说明改版（用户：“你看看能不能再美观优化一下课堂页和学生页的呈现.”“都做吧”）
        ['更新说明换了样子', '最近一天的更新直接展开，更早的几天先收起；每条先显示标题和一行，点一下看全文，右上角可以“全部展开”。', '2026-11-22'],
        ['手机和笔记本上更清爽', '手机上往下翻页的时候，左下角、右下角的圆按钮先变淡，停下来再显示，不挡住正在读的文字；笔记本屏幕上，面板收起以后只剩左下角一个小圆钮（点它展开），不再挡住题目。', '2026-11-22'],
        ...(config.course === 'political-economy' ? [
          ['手机上只留顶部的目录栏', '手机上原来顶部、底部各有一条目录栏，现在只留顶部那条（往下翻时自动收起，往上翻再出现），页码也不再单独显示，底部不再挤。', '2026-11-22'],
        ] : []),
        // 2026-11-22（晚上）：小游戏等老师点“开始”（用户：“辩论赛，机制图这类小游戏，要老师点击按钮后才可以游玩，参照pk对决的方式。”）；政经线索精简与重新编号
        ...(config.course === 'xjp-economy' ? [
          ['辩论赛、机制图闯关、分组讨论、经营沙盘：等老师开始', '课程网站上课时，这几项要等老师在大屏上点“开始”以后才出现；开始以前，这里只有一张“等老师开始”的卡片，辩题、讨论题、角色卡和上面的机制图可以先看一看。辩论赛开始以后，跟着老师的进度一步一步开放，还没到的步骤不能递交。请假补做时不用等。', '2026-11-22'],
        ] : [
          ['辩论赛：等老师开始', '课程网站上课时，辩论赛要等老师在大屏上点“开始”以后，才能投辩前票、选论据卡；后面的自由讨论、聊天室、辩后投票也跟着老师的进度一步一步开放，还没到的步骤不能递交。开始以前，这里只有一张“等老师开始”的卡片，辩题可以先想一想。请假补做时不用等。', '2026-11-22'],
          ['线索按出现的先后重新编号', '案例里没有用到的延伸阅读线索去掉了；其余线索按在页面上出现的先后，重新编成线索 01、02、03……，题目、解析里提到的线索编号也一起改好了。', '2026-11-22'],
        ]),
        // 2026-11-22：云间灵田小景夜里亮灯、摆放范围放宽；宗主每周推选、连任最多两周，宗门榜显示宗主的境界和修为
        ['云间灵田 · 夜灯和摆放', '洞天里的“暖玉石灯”和“藏书小阁”到了晚上会亮灯。布置洞天时能摆的地方变大了：除了灵田和水渠，草地上都能摆，一直到草地边上；小景之间可以挨着放；压住原有的松树、灵石时，它们会自动收起，把小景挪开又回来。已经摆好的布局不受影响。', '2026-11-22'],
        ['宗主每周推选，连任最多两周', '宗主改为每周一推选一次：本宗元婴以上的同门里修为最高的担任，一任一周；连任最多两周，做满两周就换下一名，本宗元婴以上的同门都轮过一遍以后再从头轮起。面板“宗门”里，每个宗门下面多了一行本周宗主的境界、修为和连任第几周；云间灵田的宗门页同样显示（灵田里写的是道号）。', '2026-11-22'],
        // 2026-11-21（下午）：每题常显“⤢ 全屏”、全屏时带上题干和解析、“本课时步骤”日程表、更新说明按天分组
        ...(config.course === 'xjp-economy' ? [
          ['每道题右上角都有“⤢ 全屏”', '电脑上，每道题、每一块内容的右上角都有“⤢ 全屏”，一直显示，不用再把鼠标移上去找“⤢”（步骤卡右边的“⤢ 放大”也改叫“⤢ 全屏”）。全屏看题时，题干和解析跟着题目一起显示：纠错诊断里那条错误说法、每组快问快答的研讨题、迁移任务的理论要点清单，都在这一屏里。顶栏的“退出放大”改叫“退出全屏”，原来的“全屏”改叫“占满屏幕”（连浏览器的标签栏也收起）。', '2026-11-21'],
          ['“本课时步骤”换了排版', '每个课时开头的“本课时步骤”改成日程表：一行一个环节，左边是用时和起止时间，右边是这一环节的步骤，点一下就跳到页面上的对应位置。', '2026-11-21'],
        ] : [
          ['线索放进了题目里', '案例的线索不再集中放在前面，也不再一页线索、一页概念穿插着排（只有案例 01 没有变）：每个概念第 1 步“先想一想”的开头，就是这个概念要用的线索卡——读完线索，紧接着回答下面的问题；全屏看题时，线索和题目在同一屏。放在最前面单独一页的线索是案例的开头；放在概念学完之后的线索没有对应的题目，是延伸阅读。你已经递交的作答不受影响。', '2026-11-21'],
          ['每一题右上角都有“⤢ 全屏”', '电脑上，每一题（每个概念的每一步、迁移任务、辩论赛、概念串联、深度思考、课后自修的每一块）右上角都有“⤢ 全屏”，一直显示，不用再把鼠标移到卡片上找“⤢”：点一下，这一题铺满窗口，照常选择、输入和递交。顶栏的“退出放大”改叫“退出全屏”，原来的“全屏”改叫“占满屏幕”（连浏览器的标签栏也收起）。', '2026-11-21'],
        ]),
        ['修仙表情包', '“发弹幕”右边多了“表情”：一套 20 个修仙小表情——悟了、受教了、妙啊、前辈高见、求解惑、道友留步、闭关中、炼丹中、渡劫中、突破啦、稳了、道友加油、道心不稳、走火入魔、罢了罢了、灵力耗尽、御剑赶到、静观其变、天机不可泄露、告辞。点一个就发到投屏上；和发弹幕一样每 5 秒一条，老师关了弹幕或开了审核时同样受约束，发出去的可以在“我发过的弹幕”里删除。表情不计修为，想攒修为还是要写有内容的弹幕。', '2026-11-21'],
        ['更新说明按天排', '“更新说明”改为一天一组，最近的一天排在最上面，不再把一段时间的更新放在一起。', '2026-11-21'],
        ...(config.course === 'xjp-economy' ? [
          ['机制图闯关换成大屏', '机制图下面点“开始闯关”，闯关铺满屏幕：上面一排节点卡片跟着一步一步点亮，下面出题。中途点右上角“×”（或按 Esc）先回页面，再点“继续闯关”接着来；通关后页面上的机制图整张亮起。', '2026-11-20'],
          ['闯关一关一关来', '小资料分析闯关改成一关一屏：先出第一问，选了以后再出第二问，两问都选好才能进下一关（交卷以前可以回上一关改），最后一关交卷。抢答和闯关的画面换成了铺满屏幕的深色大屏风格。', '2026-11-20'],
          ['点文字不再跳页', '以前在页面左右两侧点到文字、标签或卡片，会跳到上一节或下一节；现在只有点在真正的空白处才翻节，点内容不会再跳走。', '2026-11-20'],
          ['纠错诊断改成多选', '第二课时的“纠错诊断”不再先判断对错（两条说法本来就都有问题）：每条说法从 5 个选项里选出说中了的错处（多选，没说中的不要选），选好点“递交”。', '2026-11-20'],
          ['出门测照“课后自修”', '出门测课上做不完的，下课后、下一次课之前也可以做；递交后不显示答案，答对每题另加 2 修为（不再计入“作答完成”“作答正确”），答案在下一次课讲评，讲评以后做错的题进“回温”。以前上过的课不受影响。', '2026-11-20'],
          ['机制图闯关', '第二课时的“机制图 · 弹幕接龙”改成了闯关：机制图先只亮第一步。第一阶段“推链条”——从前一步推出后一步，把整张图一步一步点亮；第二阶段“Boss 战”——给每个箭头选对道理，打败只记顺序、说不清道理的“想当然”（三颗心，答错一次少一颗，用完重来）。不计修为，可以反复闯；通关后点“逐步演示”回看整条链。改为分组讨论的案例没有闯关。', '2026-11-20'],
          ['材料归纳改为随机抢答', '第一课时的“材料归纳 · 多选”先收起：老师发起抢答后，页面弹出 5 秒倒计时，随后限时作答，每人只能交一次，前 10 位答对的同学各加 5 修为；抢答结束后这道题照常显示在页面上。', '2026-11-20'],
          ['小资料分析改为限时闯关', '第二课时的“迁移任务 · 小资料分析”先收起：老师开放入口后，三则小资料一关一关作答，每关两问——先选出唯一讲对了的分析，再判断它对应哪个理论要点，两问都对才算过关；限时内只能交一次，到时间自动交卷，三关全过加 5 修为。交卷后可以看到题目、答案和讲解。', '2026-11-20'],
          ['四步解析对所有同学开放', 'Q1—Q4 每一组快答题都递交以后，题目下方可以点“展开四步解析”，看这道研讨题按“亮明观点—教材依据—案例事实—回到题目说明”写出来的完整分析（不看境界，所有同学都能看）。', '2026-11-20'],
        ] : []),
        ['辩论赛：只有点赞前三加修为', '辩后投票票数多的一方仍然公布为获胜方，但不再给获胜方加修为（以前课上已经加的不变）；只有两方聊天室合起来、发言被点赞最多的三位同学各加 5 修为。辩后票按自己的判断投，不用看哪一方人多。', '2026-11-21'],
        ['“确认递交？”可以慢慢来', '点“递交”后出现“确认递交？”，原来 3 秒内不再点就自动取消，现在可以等 15 秒；这期间去勾“写完自检”、修改作答，提示会跟着更新，回来再点一次就递交。过了时间没有确认，会写明“这道题还没有递交”。', '2026-11-21'],
        ['元婴多了一档「元后巅峰」', '修为到全学期满分的 100% 以后、突破「化神」以前，称号是「元后巅峰」。初期、中期、后期的分界没有变，大家现在的境界不受影响。点面板上的境界可以看到进度条上标出的四个档位。', '2026-11-21'],
        ['退出放大时可以选回到哪里', '在“放大”里换过题以后，点“退出放大”或按 Esc 会先问一句：回到进来时的那一题，还是留在现在这一题（也可以点“继续看题”不退出）。没换过题直接退出。', '2026-11-20'],
        ['云间灵田：卖灵草可以选数量', '乾坤袋里每种灵草多了一个数量框：点“−”“＋”或“一半”，也可以直接输入数字，再点“售给药铺 N 份”；不用一份一份点，也不用一次全卖。', '2026-11-20'],
        ['面板里的“导出 HTML”去掉了', '网站上的作答递交以后就存在后台，不用再导出文件交给老师，所以面板里只留“导出 PDF”（复习用）。', '2026-11-20'],
        ['辩论赛加了自由讨论和倒计时', '辩论赛现在是四步：① 选立场 · 论据卡 → ② 自由讨论 5 分钟（和同一立场的同学当面讨论，想好自己的观点和理由，这一步聊天室还不能发言）→ ③ 聊天室发言点赞 → ④ 辩后投票。每一步的倒计时也显示在你的页面上，时间到了这一步就不能再递交（聊天室不能再发言）；老师加时以后可以继续。', '2026-11-20'],
        ['云间灵田：卡牌光效换了', '地品、天品卡牌的光效换了：光点从卡牌边框上随机冒出、向外飘散，书案上的展示牌也一样（不再是一圈圈向外扩散的框和放射的光线）。', '2026-11-20'],
        ['电脑上也能全屏答题', (config.course === 'political-economy'
          ? '在电脑上点题目右上角的“⤢”（或直接点题目卡片、递交旁边的“⤢ 全屏”），这一题会放大铺满窗口：照常选择、输入和递交，'
          : '在电脑上点步骤卡右边的“⤢ 放大”、题目右上角的“⤢”或递交旁边的“⤢ 全屏”，这道题会放大铺满窗口：照常作答和递交，')
          + '顶上有“上一题”“下一题”（键盘 ← → 也行），A−／A+ 调大小，点“退出放大”或按 Esc 回到页面。手机上答题仍用递交旁边的“⤢ 全屏”。', '2026-11-20'],
        ...(config.course === 'political-economy' ? [
          ['概念串联改为拖动排序', '概念串联的排序题不用再点“上移”“下移”：按住每句话右边的“≡”上下拖动，就能调整先后顺序（电脑上按住整句也能拖）。每句话前面的序号跟着句子走、不会变，排好以后可以按序号把顺序读出来。', '2026-11-20'],
          ['深度思考', '原来的“豁然开朗”改名“深度思考”，放在概念串联之后，学习路线页不再预告“本课悬念”。每个案例后半段的顺序改为：迁移任务 → 辩论赛 → 概念串联 → 深度思考 → 课后自修；有的案例在“深度思考”里另有几个假想问题，用弹幕说出你的判断。', '2026-11-20'],
          ['概念讲解', '「筑基」以上的同学，“先想一想”递交以后点题目下方的“展开解答与概念讲解”：除了参考答案，还能看到这个概念的讲解——要点与定义、教案板书、典型题解析和教材原文，和老师投屏讲的一样。', '2026-11-19'],
          ['算一算一步一步来', '“用一用”里的计算题，上方列出“一步一步来”的几个问题（比如“一天创造的新价值应该怎样计算？”），照着一步一步算；课上老师先问每一步，再一步一步展开解法。', '2026-11-19'],
          ['手机能输入负号了', '计算题的输入框换了键盘：以前苹果手机的数字键盘没有负号，填不了负数，现在弹出的键盘有“-”号。', '2026-11-19'],
        ] : []),
        ['请假以后可以补做', '请假那次课的题目，课后用那次课的课堂码登录就能补交，照常计修为；课堂停止以后也能补（老师撤销请假、换了课堂码就不能再补）。弹幕、投票、小游戏等课堂活动不补。', '2026-11-19'],
        ['匿名建议可以收到回复', '老师回复了你的匿名建议以后，你下次打开课程页面会弹出对话框：能看到老师的回复，也可以在对话框里继续回复老师。这段往来只有你能看到，老师仍然不知道建议是谁写的；看完点“关闭”，不关的话下次打开还会弹出。', '2026-11-19'],
        ...(config.course === 'political-economy' ? [['本节课重点', '每个案例最后的“概念小结”页最前面新增“本节课重点”：一段话串起这节课，列出重点和难点，再给三道重点问答——先用自己的话答一答，答不上来就点“回看”复习对应的概念。', '2026-11-19']] : []),
        ...(config.course === 'xjp-economy' ? [['本节课重点', '每章最后的“本章知识点小结”最前面新增“本节课重点”（页面导航“重点与小结”）：一段话串起这节课，列出重点和难点，再给三道重点问答——先用自己的话答一答，答不上来就点“回看”复习对应的研讨题。', '2026-11-19']] : []),
        ['云间灵田 · 手机竖屏也能玩', '手机转不过来的时候（比如在微信里打开，或者手机锁了方向），灵田不会再卡在“横置手机，展开山景”：点“先竖着玩”，就能竖着种田、答题和交易。提示里也写了怎么打开旋转——在微信里打开的，到微信“我 → 设置 → 通用”里打开“横屏模式”。竖屏时“我的灵田”和时间放在最上面；开卡后的“全卷已览”改为两列大卡，卡图和名称看得更清楚。以后把手机横过来，会自动展开完整山景。', '2026-11-18'],
        ['经营沙盘、分组讨论实名', '经营沙盘和分组讨论的本组聊天室也改为实名：递交角色以后点“进入聊天室”就以真实姓名进入，不用再取昵称；发言和成员名单都显示姓名（同名的同学名字后加学号末两位）。', '2026-11-18'],
        ['辩论聊天室实名', '辩论赛的聊天室改为实名：递交辩前票以后点“进入聊天室”就以真实姓名进入，不用再取昵称；发言、成员名单和点赞前三都显示姓名（同名的同学名字后加学号末两位）。', '2026-11-18'],
        ['参悟 · 卡背依据', '云间灵田“道藏参悟”去掉了作答前的“看看卡背提示”：先自己判断，点“确认我的判断”以后，对错和卡背依据一起显示；答错了可以对照依据再想一次。', '2026-11-18'],
        ['宗门弹幕', '拜入宗门的同学，投屏上的弹幕外框是本宗的颜色（枫霞谷枫红、玄月宗玄紫、灵犀山青绿、星澜宫星蓝）；宗主的弹幕带一圈炫彩流光。', '2026-11-18'],
        ['云间灵田 · 卡住修好了', '修好了做过“参悟”以后灵田一直显示“有操作待确认，请同步云端”（参悟里是“这次研习结果正在确认”）、什么也做不了的问题。如果你还看到这条提示，点一下“同步云端”（参悟里是“同步进度”）就恢复了；同一次操作只会结算一次，不会重复。', '2026-11-18'],
        ['回温', `${config.course === 'political-economy' ? '案例页“课后自修”的最后、“本堂作业递交情况”的后面' : '章节页最后一个出门测的后面'}新增“回温”：汇集你在课堂、修炼场和云间灵田里做错的题，逐题重做。答对了就从清单里移走；答错了可以看答案和讲解（课堂上的题要到「筑基」才给答案和讲解，同“展开解答”），过一会儿再来做一遍。${config.course === 'political-economy' ? '课后自修的出门测、温故，等下一次课讲评以后才进回温。' : ''}回温的题不算本堂作业，不计入递交情况，也不加修为，是帮你把易错点补牢。`, '2026-11-18'],
        ['云间灵田', '拜入宗门（四大宗门之一，散修不能）以后，面板“宗门”里会出现“云间灵田”入口（老师开放后才有）：开辟自己的灵田，种灵植、炼丹、到坊市交易，也能去各课各届道友那里“偷菜”。第一次进入先起一个道号——道友们看到的是道号，不要用真实姓名；请文明取名，不能用国家领导人的姓名（含谐音、拼音、缩写），不能有辱骂、低俗、敏感的字词，道号不文明的会被老师销号。浇水、锄草、种地、收获时有一定概率要先答对一道本课程修炼场的题（题目难度随自己开垦的灵田数分五重，田越多题越难）；偷菜会触发守田阵法，答对才偷得到，答错要赔灵石给田主。道友名单每批 5 位，每天前 5 批免费，之后每答对一题再换一批，最多再换 5 批。灵田里的境界以课程网站的修为境界为准；服丹可以折算网站修为（每颗 0.3—3，每天最多 3、每周最多 15，整学期最多为满分的 10%，老师结算修为时计入）。本宗元婴以上、修为第一的同学是宗主（11 月 22 日起改为每周一推选、连任最多两周），境界旁会显示“宗主”标志，可以在灵田里布置本宗山门。', '2026-11-15'],
        ...(config.course === 'political-economy' ? [['第八章新题', '第八章两个案例（案例 13、14）补上了“豁然开朗”（学习路线页先抛出的悬念，辩论赛之后揭晓）和完整的“课后自修”（闭卷默写、温故、讲给别人听，做了就积累修为）；修炼场也新增了这两个案例的情境辨析、易错判断和“讲给别人听”练习题。', '2026-11-11']] : []),
        ...(config.course === 'xjp-economy' ? [['迁移任务 · 小资料分析', '第二课时的“迁移任务”改为小资料分析：三则新的小资料，每题四个说法里只有一个用本案例的道理讲对了，选出来逐题递交（不用再写“说一说”）。出门测之前加了一轮“情境猜谜”抢答。猜词游戏不再放在页面里，老师在课堂工具里决定这堂课玩不玩。', '2026-11-12']] : []),
        ...(config.course === 'xjp-economy' ? [['分组讨论', `有圆桌会议的案例（案例 02、03、04、05、10、11、13、14）第二课时改为“分组讨论”：按四方角色分成四组，选好角色递交后取一个昵称进入本组聊天室，围绕讨论题和本组任务发言、给本组的好发言点赞；点赞最多的就是本组发言人，到大屏前亮观点；最后全班为三项议程表决。每组发言人加 ${DISCUSS.leader} 修为，本方提案被全班表决采纳的组里在聊天室发过言的同学各加 ${DISCUSS.win} 修为。机制图改由老师逐步演示，不再弹幕接龙。`, '2026-11-11']] : []),
        ...(config.course === 'xjp-economy' ? [['时间轴排排站', `PK 对决里的“时间轴排排站”改为全班一起玩：老师点“分组”后全班随机分成红、蓝两队，你的页面上会弹出答题对话框，显示你在哪一队；每题倒计时内在对话框里选大屏上那张事件卡该放在时间轴的第几个位置（可以改选），倒计时结束揭晓，答对人数多的一队得 1 分；最后得分高的一队每人修为 +${TIMELINE.points}。`, '2026-11-11']] : []),
        ['灵根八相', '面板上新增粉色的“灵根”按钮：用一张八边形图看你本学期在八个方向上的修炼——勤勉（到课）、恒心（学习天数）、精进（学习行为）、悟性（正确率）、论道（弹幕）、历练（修炼场）、定力（在线时长）、根基（修为），和全班平均比一比，看清自己的所长和待补。“修为榜”“灵根”“修炼场”“宗门”四个按钮现在排在学号下面一行。', '2026-11-11'],
        ['突破元婴', '突破「元婴」「化神」时，课堂投屏和你自己的页面都会播放一次突破画面和祝福语（每台设备各放一次；已经突破的同学，下次打开页面时补放一次）。到「元婴」以后，修为榜上照常显示姓名，不能再隐匿。', '2026-11-11'],
        ['无效弹幕', '老师删除无效弹幕（比如只发“1”“111”）时，这条弹幕已经得到的修为会撤回，你的页面上会弹窗提醒。发有内容的弹幕才有修为，同一句只算一次。', '2026-11-06'],
        ['全屏答题（手机）', '用手机做题时，点题目下方“递交”旁边的“⤢ 全屏”，或面板里的“全屏答题”：一题一屏、字更大，左下角、右下角是“上一题”“下一题”，顺着做下去；右上角 A−、A+ 调字号。安卓手机会自动转成横屏；iPhone 可以把手机横过来（先在控制中心关掉“竖排方向锁定”），或点上方的“横屏”把画面转过来，写字时会自动转回竖屏。点左上角“退出”（或返回键）回到原来的页面，停在刚才那道题。', '2026-11-06'],
        ['辩论赛简化', `辩论赛取消 3v3 辩论台，只有三步：① 选立场（辩前投票）、选 2 张论据卡，分别递交；② 取一个昵称进入本方聊天室发言，给本方的好发言点赞——两方合起来，发言被点赞最多的三位同学各加 ${(Live.DEBATE || {}).likes || 5} 修为；③ 辩后投票：听了两方的观点，现在支持哪一方。老师停止递交后，票数多的一方获胜（当时获胜方聊天室里的同学各加 5 修为；2026-11-21 起获胜方不再加修为）。`, '2026-11-06'],
        ['宗门', `达到「筑基」境界后，可以点面板学号一行右边的“宗门”拜入四大宗门之一：${(Live.SECTS || []).map((sect) => sect.name).join('、')}，也可以暂做散修（散修以后仍可拜入宗门）。拜入以后有一次改投他宗的机会，只有一次，也不能退为散修。宗门分是本课程历届弟子的修为之和，宗门榜按宗门分排名；弟子结课以后修为仍留在宗门里，一届一届传承下去。拜入后修为榜上你的名字旁会显示宗门标记。`, '2026-11-05'],
        ['情境猜谜抢答', `老师点“看玩法”或出题后，页面上方会弹出“情境猜谜抢答”对话框，大屏关掉前一直都在。（那时每次出题先统一倒计时 10 秒再抢答；2026-12-17 起不再倒计时，一出题就能抢答。）`, '2026-11-05'],
        ['法宝', '祭出法宝时，除了投屏，你自己的页面上也会出现法宝的画面。', '2026-11-05'],
        ['展开解答', '「筑基」以上展开解答时，单选题会逐项说明每个错误选项错在哪里；选择题的选项也改得更有迷惑性，正确答案不再总是最长的那一项。', '2026-11-05'],
        ...(config.course === 'xjp-economy' ? [
          ['经营沙盘', `案例 06（第九章）、08（第十章）、09（第十章）、19（第六章）第二课时的圆桌会议改为“经营沙盘”：全班为一家虚拟的企业、银行或城市片区开会做决策。先选一个角色组并递交，看本组的私密信息；再取昵称进本组聊天室商量、给好建议点赞，点赞最多的建议作者当本组代表；四位代表为三项决策投票，中途还有一张突发事件卡。各项指标都守住红线就算经营合格：四位代表各加 ${(Live.BIZ || {}).rep || 10} 修为，本方指标最高的角色组里发过言的同学各加 ${(Live.BIZ || {}).top || 5} 修为。`, '2026-11-04'],
        ] : []),
        ['修为榜隐名', '达到「结丹」境界后，可以在修为榜上隐匿自己的姓名：打开修为榜，点一下自己的名字（或下面的“隐匿我的姓名”），同学们看到的就是“***”，修为和名次照常显示；再点一下恢复。老师那里照常显示姓名。', '2026-10-30'],
        ['课堂投票', '老师在投屏页发起临时投票时，你的页面中间会弹出选项（如“是／否”“赞同／反对”），点一个就投好了，投票结束前可以改；老师公布结果后会显示各项人数。投票不计修为。', '2026-10-29'],
        ['这堂课感觉怎么样', `页面最后的“${FB.tag}”上方新增一行笑脸和不高兴的脸：上完课点一下，告诉老师这堂课感觉怎么样。每人每天一票、可以改；老师只看到各有多少人，看不到是谁选的。`, '2026-10-28'],
        ['元婴', '境界「元婴」的门槛由全学期满分的 80% 调为 65%（筑基 15%、结丹 35%、化神 90% 不变），老师下一次结算修为后生效。', '2026-10-28'],
        ...(config.course === 'political-economy' ? [
          ['迁移任务', '案例页的辩论赛之前新增“迁移任务”：几个新的小案例（都不是本案例里的事），像猜谜一样想一想，每个小案例最能用本案例哪个概念来解释，给每个选一个概念，全部选好后一起递交，课上跟老师核对。', '2026-10-30'],
          ['辩论赛', '案例页的“小组辨析”改为辩论赛，辩题只有正反两方（不再有“部分同意”），具体玩法见上面的“辩论赛简化”。', '2026-10-29'],
          ['课后自修不给答案', '课后自修（出门测、主动回忆、温故、讲给别人听）不再显示答案、解析和对错，讲评在下一次课；答对的照常计入修为。主动回忆改为写好后点“写好了”。', '2026-10-28'],
        ] : []),
        ['登录', '学号不在本班点名册上时，登录页会提示核对姓名和学号（多半是填错了），不再自动向老师申请；确实不在本班名单上的同学（如重修、跨班旁听）点“申请加入本班”。换了手机或电脑又忘记密码，可以在输密码的地方点“忘记密码”向老师申请重设，老师同意后在这台设备上设新密码。', '2026-10-28'],
      ] },
      { title: '', items: [
        ['修炼场多攒修为', `修炼场每天最多 ${config.course === 'political-economy' ? 30 : 10} 修为（原来${config.course === 'political-economy' ? ' 10' : ' 3'}）；答对过的题隔 ${(Live.PRACTICE || {}).gap || 3} 天以上再答对，还能再得一次（“回炉巩固”里会出现到期的题）。境界按全学期满分算，平时天天练的同学能更早冲上「化神」。`, '2026-10-22'],
        ['修炼场', `面板上学号那一行新增绿色的“修炼场”：平时做本课程的题攒修为，有四种练法——专攻一块（西蒙学习法）、回炉巩固（间隔重复）、混合乱炼（交错练习）、讲给别人听（费曼学习法，有专门的题）。${practiceRule()}`, '2026-10-22'],
        ['境界与修为榜', `境界比例调整为：筑基 15%、结丹 35%、元婴 80%、化神 90%（占全学期满分）。修为榜现在显示每位同学的修为；结丹以上的同学，发弹幕的输入框有按境界变化的流光环绕。`, '2026-10-22'],
        ['境界解锁', '达到「筑基」后，题目递交以后可以在题目下方点“展开解答”看参考答案和讲解；达到「结丹」解锁“资料与延伸阅读”里的学习方法小锦囊（每上一次课多解锁一种方法，由浅入深），还可以在修为榜上隐匿姓名。', '2026-10-22'],
        ...(config.course === 'political-economy' ? [
          ['课后自修', '出门测、课后思考（申论式大题）并入每个案例页的“课后自修”，下课后完成：出门测每题答对 +2 修为，课后思考写满 100 字递交 +5 修为（不评对错），照常逐题递交给老师；“本堂作业递交情况”移到课后自修的最后。', '2026-10-23'],
          ['提问', '概念小结的“提问墙”弹幕取消：没想通的地方写进每个案例页最后的“匿名建议和提问箱”，老师看到后在下一堂课统一解答。', '2026-10-23'],
          ['豁然开朗', '前七章每个案例新增一个“本课悬念”：学习路线页先抛出一个反常识的问题，出门测之后揭晓——先凭直觉选，再看讲解和教材原文。不计分。', '2026-10-22'],
          ['课后自修', '前七章每个案例的出门测之后新增“课后自修”页，也积累修为：主动回忆（凭记忆写满 8 字再翻开对照 +1）、温故（前面案例的概念换个情境再考，答对 +2）、讲给没学过的人听（写满 30 字递交 +3），计入修炼场每日上限。', '2026-10-22'],
        ] : []),
        ...(config.course === 'xjp-economy' ? [
          ['一章两个案例', '第三、四章这样有两个案例的章，老师可以一次只上一个案例：这次课的页面只显示这个案例，下次课再上另一个。', '2026-10-23'],
          ['情境猜谜', '第二章第二课时在猜词游戏之后加了“情境猜谜 · 抢答”：看大屏上的小情境，在“情境猜谜抢答”里输入谜底，第一个猜中的加修为（11 月 5 日起改为页面上方弹出的对话框）。', '2026-10-23'],
          ['递交情况', '“本堂作业递交情况”移到“本章知识点小结”的前面，做完本堂课的题就能看到还有哪些没交。', '2026-10-23'],
        ] : []),
        ...(config.course === 'xjp-economy' ? [['PK 对决', '部分案例第二课时的圆桌会议换成了 PK 对决：老师抽两位同学上台一对一，比擂台抢答、时间轴排排站、因果链拼图或数据猜猜猜，获胜的同学加修为；台下同学先自己作答，揭晓时对照。', '2026-10-22']] : []),
        ['修为榜', '面板上学号那一行右边的金色“修为榜”：看本班修为前十名（前三名站领奖台），也能看到自己排第几；按老师最近一次结算排名，显示境界和修为。', '2026-10-21'],
        ['情境猜谜抢答', `老师在大屏打开“情境猜谜”（看玩法或出题）时，页面上方会弹出“情境猜谜抢答”对话框，老师关掉大屏前一直都在；出题以后输入谜底（本章或本案例的一个概念）点“抢答”，每题最多猜 ${PUZZLE.tries} 次；第一个猜中的同学加 ${PUZZLE.points} 修为（2026-12-17 以前是 5），投屏上会出现恭喜。`, '2026-10-21'],
        ['递交情况', '页面最下方新增“本堂作业递交情况”：以老师后台收到的为准，显示已递交几题、还有哪些没交（点一下就跳过去），和老师工作台看到的一样。', '2026-10-21'],
        ['学习方法', '“资料与延伸阅读”里新增“学习方法小锦囊”：番茄工作法、西蒙学习法、记忆宫殿、费曼学习法、间隔重复、主动回忆，每种都有用在这门课的例子。', '2026-10-21'],
        ['弹幕', `回答弹幕小问题、弹幕接龙最多可以写 50 字；老师每堂课最多点 ${like.limit || 20} 个赞。`, '2026-10-21'],
      ] },
      { title: '', items: [
        ['请假', `不能来上课时，点面板上姓名旁边的“请假”（面板收起时先点“展开”），选好日期、写明原因提交，老师在加入名单里能看到；没过完的请假可以撤销。请假的那次课计 ${leave} 修为（相当于签到），没有登录也没有请假的课不得任何修为。`, '2026-10-16'],
        ...(config.course === 'political-economy' ? [['使用说明', '页面右下角新增“使用说明”：每个案例怎么学、怎么递交、怎么翻页，都在里面。', '2026-10-16']] : []),
        ...(config.course === 'xjp-economy' ? [
          ['先读案例再投票', '第一课时改为先读案例，再投“课堂投票 · 前测”。', '2026-10-16'],
          ['圆桌会议', '改为四步：认领角色 → 以角色身份发弹幕表态（自动带上【角色名】）→ 三项议程各投一票 → 老师揭晓参考方案，看看各方的底线守住没有、提案写进去没有。', '2026-10-16'],
          ['猜词游戏', '第二课时圆桌会议之后加一轮本章概念猜词游戏：被抽到就上台，一人描述、一人猜。', '2026-10-16'],
        ] : []),
      ] },
      { course: 'xjp-economy', title: '', items: [
        ['理论知识点总结', '每章最后“资料与延伸阅读”新增“复习资料”一栏，按教材整理导论和第一至十五章的核心知识点，含教材原文、记忆口诀、易错判断和课后思考答题要点，点开直接定位到本章，可导出 PDF。', '2026-10-14'],
      ] },
      { course: 'xjp-economy', title: '案例课堂改版', items: [
        ['新题型', '每个案例增加单选、多选、判断题和出门测，每题做完点“递交”，递交后不能修改。', '2026-10-09'],
        ['辩论赛', '辩前投票投哪一方，就站在哪一方；质询弹幕会自动带上【正方】或【反方】。', '2026-10-09'],
        ['圆桌协商', '先递交角色，再以角色身份发弹幕表态，然后为三项议程各投一票，最后对照老师揭晓的参考方案。', '2026-10-09'],
        ['理论要点', '缩写的理论要点，点一下就能看到完整内容。', '2026-10-09'],
        ['章节末尾', '依次是本章知识点小结、资料与延伸阅读（可下载《习近平经济思想学习纲要》《习近平经济思想的生动实践述评》）、匿名建议箱。', '2026-10-09'],
      ] },
      { course: 'political-economy', title: '资料与延伸阅读', items: [
        ['知识点总结', '新增《政治经济学前七章理论知识点总结》，点开直接阅读，也可以导出 PDF，复习考试用。', '2026-10-14'],
        ['参考书', '新增《政治经济学简明教程》（陈享光主编）、《现代政治经济学新编》（通用版，程恩富、冯艳主编）、《政治经济学》（谢地、宋冬林主编）。', '2026-10-14'],
      ] },
      { title: '登录更安全', items: [
        ['个人密码', '登录改为“课堂码＋点名册＋4 位个人密码”。第一次登录时自己设密码，请记牢；忘了请老师在工作台重置。', '2026-10-10'],
        ['防冒用', '密码输错太多次会暂时锁定，锁定时间一次比一次长；不在本班点名册上的同学，要老师允许后才能登录。', '2026-10-10'],
        ['点名册编号', '面板上姓名前的“N号”是你在点名册上的编号，课堂抽人时用。', '2026-10-10'],
      ] },
      { title: '修为境界', items: [
        ['积累修为', '每次课最多 100 修为（签到 20、作答完成 35、作答正确 35、弹幕最多 10），老师点赞、猜词游戏第一名、情境猜谜第一个猜中、匿名建议另外加。', '2026-10-12'],
        ['五个境界', `炼气 → 筑基 → 结丹 → 元婴 → 化神，按全学期修为占满分的比例晋升（${REALMS.slice(1).map((realm) => `${realm.name} ${Math.round(realm.min * 100)}%`).join('、')}）。点面板上的境界或“修为说明”查看进度。`, '2026-10-12'],
        ['弹幕字色', '每升一境多两种（炼气霜白、月银，筑基加青冥、翠竹，结丹加金曦、大红，元婴加樱粉、紫霄，化神加流金、七彩）；投屏上你的名字颜色也与境界一致。', '2026-10-12'],
        ['法宝', `${GIFTS.map((gift) => `${gift.name}（${REALMS[gift.level] ? REALMS[gift.level].name : ''}）`).join('、')}。突破时先在你自己的页面预览一次；之后每件法宝可以在课上祭出一次，投屏全班可见，你自己的页面上也会显示，每次课最多祭出一件。`, '2026-10-12'],
        ['突破恭喜', '有同学突破境界时，投屏最上方会显示一行恭喜。', '2026-10-12'],
      ] },
      { title: '弹幕与课堂', items: [
        ['老师点赞', `说得好的弹幕会盖上「师赞」朱印，你的页面上也会出现盖章动画；每赞加 ${like.points || 5} 修为（每次课最多算 ${like.perStudent || 2} 个），老师每堂课最多点赞 ${like.limit || 10} 次。`, '2026-10-12'],
        ['我发过的弹幕', '在面板底部查看自己发过的弹幕，可以删除（投屏上撤下，老师的记录里仍保留）。', '2026-10-12'],
        ['匿名弹幕', '老师打开“匿名”时，投屏只显示内容、不显示姓名，老师后台仍能看到是谁发的。', '2026-10-12'],
        ['猜词游戏', `老师抽两位同学上台，一人背对屏幕猜、一人用自己的话描述；每次课得分第一的一组两人各加 ${wordgame} 修为。`, '2026-10-12'],
        ['停止递交', '老师可以让某道题停止递交，停止后这道题不能再递交、也不计修为，请跟上课堂节奏及时递交。', '2026-10-12'],
        ['匿名建议箱', '每次课最后（或左下角面板的“建议箱”按钮）可以匿名提建议、提问：分“课程共建”和“课程疑问”两个标签，写之前先选一个。', '2026-10-12'],
        ['手机端', '面板收成一个境界小图标，点一下展开。', '2026-10-12'],
      ] },
    ].filter((section) => !section.course || section.course === config.course);
  }
  const NEWS_DAYS = 20;
  const newsDay = (ms) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date(ms));
  const newsMd = (d) => `${Number(d.slice(5, 7))} 月 ${Number(d.slice(8, 10))} 日`;
  function newsRange(dates) {
    const list = dates.filter(Boolean).sort();
    if (!list.length) return '';
    const [a, b] = [list[0], list[list.length - 1]];
    if (a === b) return newsMd(a);
    return a.slice(5, 7) === b.slice(5, 7) ? `${Number(a.slice(5, 7))} 月 ${Number(a.slice(8, 10))}—${Number(b.slice(8, 10))} 日` : `${newsMd(a)}—${newsMd(b)}`;
  }
  // 2026-11-21 用户：“更新说明，不同日期的单独列出来，按照天为单位，比如11月21日：……11月20日：……按照最近日期更新放最上面。不要一段时间的更新都放一起。”
  // 按天分组：一天一组，最近的一天在最上面；同一天里按上面 news() 里写的先后。
  // 每组 { day: 'YYYY-MM-DD', title: '11 月 21 日'（不是今年的带年份）, items: [[小标题, 说明, 日期, 主题]] }；主题＝news() 里那一组的标题（如“修为境界”），没有就是空。
  // days＞0：只要最近 days 天的条目（今天往前数）
  function newsList(course, days) {
    const cutoff = days ? newsDay(Date.now() - days * 86400000) : '';
    const year = newsDay(Date.now()).slice(0, 4);
    const byDay = new Map();
    news(course).forEach((section) => {
      const topic = section.title === '最新' ? '' : section.title || '';
      section.items.forEach((item) => {
        if (!item[2] || (cutoff && item[2] < cutoff)) return;
        if (!byDay.has(item[2])) byDay.set(item[2], []);
        byDay.get(item[2]).push([item[0], item[1], item[2], topic]);
      });
    });
    return Array.from(byDay.keys()).sort().reverse()
      .map((day) => ({ day, title: `${day.slice(0, 4) === year ? '' : `${Number(day.slice(0, 4))} 年 `}${newsMd(day)}`, items: byDay.get(day), last: day }));
  }

  // 聊天室看板的发言列表（2026-11-07 用户：“课堂完整版正文中聊天室内容的显示要按照发布的时间顺序固定显示，然后要能够显示所有内容，可以通过上下滑动的方式”）：
  // rows 按发布先后传入；已有的行留在原处（只更新点赞数等，不因点赞变换位置），新的接在最下面；
  // 正看着最下面时跟着新消息滚动，往上翻看时不打扰。行内容变了才动 DOM，翻看时不会被刷新打断
  function syncFeed(box, rows, rowHtml) {
    const follow = box.scrollHeight - box.scrollTop - box.clientHeight < 28;
    const top = box.scrollTop;
    const old = new Map(Array.from(box.children).map((el) => [el.dataset.feedId, el]));
    let cursor = box.firstElementChild;
    rows.forEach((row) => {
      const id = String(row.id);
      const html = rowHtml(row);
      let el = old.get(id);
      if (!el) { el = document.createElement('li'); el.dataset.feedId = id; }
      old.delete(id);
      if (el.dataset.feedHtml !== html) { el.innerHTML = html; el.dataset.feedHtml = html; }
      if (el === cursor) cursor = cursor.nextElementSibling; else box.insertBefore(el, cursor);
    });
    old.forEach((el) => el.remove());
    box.scrollTop = follow ? box.scrollHeight : top;
  }
  const feedClockFormat = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false });
  const feedClock = (at) => { const ms = Date.parse(at); return Number.isNaN(ms) ? '' : feedClockFormat.format(new Date(ms)); };

  // ---------- 投屏页的聊天室（2026-11-21；辩论赛 live-debate.js、分组讨论 live-discuss.js、经营沙盘 biz_sim.js 共用） ----------
  // 用户：“教师版聊天室的样子跟学生版的一样吧，也能显示加入的人。”
  //   样子照学生页的聊天室（live-student.js 的 .dbr-room）：上面一条有底色的标题栏，成员名单（头像、在线的小绿点、被点赞数和发言数），
  //   一条一条的消息气泡（头像、名字、时间、点赞数）。老师这里不发言、不点赞；每条发言后面有“×”，可以隐藏不合适的发言。
  //   聊天室够宽时（辩论赛两间并排）成员名单在左边竖着排，和学生页一样；窄的时候（分组讨论、经营沙盘四间并排）名单横着排在消息上面，
  //   和学生手机上一样。按聊天室自己的宽度切换（容器查询），不看窗口宽度。
  //   成员名单直接读 ck_debate_members（教师可读），在线状态读 ck_presence（2 分钟内报到过＝在线，和工作台的小绿灯一样），不用新的后台函数。
  const chatRoom = (() => {
    const ONLINE_MS = 2 * 60 * 1000;
    const h = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    // 头像：名字第一个字，底色按名字算出（同一个名字颜色固定，和学生页一样）；online 不传＝不显示在线点。
    // key：按它算底色（2026-11-27 辩论赛只显示姓时传全名，同姓的同学头像颜色仍各不相同）
    const avatar = (nick, online, key) => {
      const hue = Array.from(String(key || nick || '')).reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 360, 17);
      return `<i class="tcr-av" style="--h:${hue}" aria-hidden="true">${h(Array.from(String(nick || '?'))[0])}${online === undefined ? '' : `<s class="${online ? 'is-on' : ''}"></s>`}</i>`;
    };
    const CSS = `
    .tcr-rooms { display: grid; gap: 12px; padding: 12px; }
    .tcr-rooms.is-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .tcr-rooms.is-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    @media (max-width: 1100px) { .tcr-rooms.is-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 760px) { .tcr-rooms.is-2, .tcr-rooms.is-4 { grid-template-columns: minmax(0, 1fr); } }
    .tcr-room { container-type: inline-size; display: flex; flex-direction: column; min-width: 0; border-radius: 14px; border: 1.5px solid rgba(35,101,95,.4); background: #fbfdfc; color: #201c18; overflow: hidden; text-align: left; }
    .tcr-room.is-con, .tcr-room.is-r2 { border-color: rgba(164,73,45,.45); background: #fffbf8; }
    .tcr-room.is-r3 { border-color: rgba(61,90,153,.45); background: #f8faff; }
    .tcr-room.is-r4 { border-color: rgba(138,90,26,.45); background: #fffcf4; }
    .tcr-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; padding: 10px 16px; background: linear-gradient(180deg, #2b7169, #23655f); color: #fff; }
    .tcr-room.is-con .tcr-head, .tcr-room.is-r2 .tcr-head { background: linear-gradient(180deg, #b55536, #a4492d); }
    .tcr-room.is-r3 .tcr-head { background: linear-gradient(180deg, #4a68a8, #3d5a99); }
    .tcr-room.is-r4 .tcr-head { background: linear-gradient(180deg, #9b6a25, #8a5a1a); }
    .tcr-head > div { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; min-width: 0; }
    .tcr-head b { font-size: 18px; letter-spacing: .06em; }
    .tcr-head span { font-size: 14px; opacity: .94; }
    .tcr-head .tcr-tag { padding: 3px 10px; border-radius: 999px; background: rgba(255,255,255,.2); font-size: 13.5px; font-weight: 700; opacity: 1; overflow-wrap: anywhere; }
    .tcr-tag[hidden], .tcr-extra[hidden] { display: none; }
    .tcr-extra { padding: 8px 14px; border-bottom: 1px solid rgba(70,51,34,.08); background: #fffaf0; color: #3b3129; font-size: 14px; line-height: 1.6; }
    .tcr-body { display: flex; flex-direction: column; min-height: 0; }
    .tcr-people { flex: 0 0 auto; padding: 8px 10px; border-bottom: 1px solid rgba(70,51,34,.1); background: rgba(70,51,34,.03); }
    .tcr-people h5 { margin: 0 4px 6px; font-size: 13.5px; font-weight: 800; color: #6d6259; letter-spacing: .04em; }
    .tcr-people ul { margin: 0; padding: 0 0 2px; list-style: none; display: flex; flex-wrap: wrap; gap: 6px; max-height: 124px; overflow-y: auto; overscroll-behavior: contain; }
    .tcr-people li { flex: 0 0 auto; display: flex; align-items: center; gap: 6px; max-width: 100%; padding: 3px 10px 3px 3px; border: 1px solid rgba(70,51,34,.1); border-radius: 999px; background: #fff; }
    .tcr-people li > span { display: grid; min-width: 0; }
    .tcr-people b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; color: #201c18; }
    .tcr-people b small { margin-left: 4px; font-weight: 400; color: #6d6259; }
    .tcr-people span > small { display: none; color: #8a7f74; font-size: 12px; white-space: nowrap; }
    .tcr-people em, .tcr-who em { margin-right: 4px; padding: 0 6px; border-radius: 999px; background: #b8862b; color: #fff; font-style: normal; font-size: 11.5px; font-weight: 800; white-space: nowrap; }
    .tcr-people li.tcr-none { padding: 2px 4px; border: 0; background: none; color: #8a7f74; font-size: 13.5px; }
    .tcr-av { position: relative; flex: 0 0 auto; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: hsl(var(--h) 45% 46%); color: #fff; font-style: normal; font-weight: 800; font-size: 14px; line-height: 1; }
    .tcr-av s { position: absolute; right: -1px; bottom: -1px; width: 10px; height: 10px; border-radius: 50%; border: 2px solid #fbfdfc; background: #c8c0b5; text-decoration: none; }
    .tcr-av s.is-on { background: #2fb36b; }
    .tcr-main { flex: 1 1 auto; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
    .tcr-list { flex: 1 1 auto; margin: 0; padding: 12px 14px; list-style: none; display: grid; align-content: start; gap: 12px; max-height: 420px; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; }
    .tcr-list::-webkit-scrollbar, .tcr-people ul::-webkit-scrollbar, .tcr-people::-webkit-scrollbar { width: 8px; }
    .tcr-list::-webkit-scrollbar-thumb, .tcr-people ul::-webkit-scrollbar-thumb, .tcr-people::-webkit-scrollbar-thumb { border-radius: 8px; background: rgba(70,51,34,.28); }
    .tcr-list[hidden], .tcr-empty[hidden] { display: none; }
    .tcr-list > li { display: flex; align-items: flex-start; gap: 8px; min-width: 0; margin: 0; padding: 0; }
    .tcr-list > li .tcr-av { width: 32px; height: 32px; font-size: 15px; }
    .tcr-msg-body { display: grid; gap: 3px; min-width: 0; max-width: 100%; }
    .tcr-who { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 6px; font-size: 12.5px; color: #8a7f74; }
    .tcr-who b { color: #4a4038; font-size: 13.5px; } .tcr-who b small { margin-left: 4px; font-weight: 400; color: #8a7f74; }
    .tcr-who time { font-variant-numeric: tabular-nums; }
    .tcr-who .tcr-hide { margin-left: auto; }
    /* 气泡里先是发言，点赞数在右下角；发言长、一行放不下时点赞数换到下一行靠右，发言占满整行（投屏页字大、聊天室窄，能多放几个字） */
    .tcr-bubble { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: flex-end; gap: 4px 8px; padding: 8px 10px 8px 12px; border-radius: 4px 14px 14px 14px; background: #fff; border: 1px solid rgba(70,51,34,.12); box-shadow: 0 1px 2px rgba(0,0,0,.04); }
    .tcr-bubble p { flex: 1 1 auto; min-width: 0; margin: 0; font-size: 16px; line-height: 1.6; color: #201c18; word-break: break-word; }
    .tcr-like { flex: 0 0 auto; padding: 3px 8px; border: 1px solid rgba(192,57,43,.3); border-radius: 999px; background: #fff; color: #c0392b; font-weight: 700; font-size: 12.5px; line-height: 1; white-space: nowrap; }
    .tcr-like.is-zero { border-color: rgba(70,51,34,.15); color: #b3a89b; }
    .tcr-hide { flex: 0 0 auto; align-self: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: #b3a89b; font-size: 16px; line-height: 1; cursor: pointer; }
    .tcr-hide:hover, .tcr-hide:focus-visible { background: #f3e3dc; color: #a4492d; outline: 0; }
    .tcr-empty { margin: 0; padding: 18px 16px; color: #8a7f74; font-size: 14.5px; line-height: 1.7; }
    @container (min-width: 520px) {
      .tcr-body { display: grid; grid-template-columns: 176px minmax(0, 1fr); min-height: 300px; }
      .tcr-people { border-bottom: 0; border-right: 1px solid rgba(70,51,34,.1); padding: 10px 8px; max-height: 480px; overflow-y: auto; overscroll-behavior: contain; }
      .tcr-people h5 { margin: 0 6px 8px; }
      .tcr-people ul { display: grid; gap: 2px; max-height: none; overflow: visible; }
      .tcr-people li { padding: 6px; border: 0; border-radius: 9px; background: none; }
      .tcr-people li.is-key { background: rgba(184,134,43,.12); }
      .tcr-people span > small { display: block; }
      .tcr-people .tcr-av { width: 32px; height: 32px; font-size: 15px; }
      .tcr-list { max-height: 480px; }
    }
    @media print { .tcr-hide { display: none; } }
    `;
    let styled = false;
    function style() {
      if (styled || typeof document === 'undefined') return;
      styled = true;
      const el = document.createElement('style');
      el.textContent = CSS;
      document.head.appendChild(el);
    }
    // 一间聊天室的外壳：只建一次，之后用 paint 更新。tone：pro / con / r1—r4（标题栏和边框的颜色，同学生页）
    function shell(key, tone) {
      style();
      return `<section class="tcr-room is-${h(tone)}" data-tcr="${h(key)}"><header class="tcr-head"><div><b data-tcr-title></b><span data-tcr-meta></span></div><span class="tcr-tag" data-tcr-tag hidden></span></header>`
        + '<div class="tcr-extra" data-tcr-extra hidden></div>'
        + '<div class="tcr-body"><aside class="tcr-people"><h5 data-tcr-count>成员</h5><ul data-tcr-people></ul></aside>'
        + '<div class="tcr-main"><ul class="tcr-list" data-tcr-list aria-live="polite"></ul><p class="tcr-empty" data-tcr-none hidden></p></div></div></section>';
    }
    // 内容没变就不动页面（每隔几秒刷新一次，翻看名单、发言时不被打断）
    function put(room, selector, value, asHtml) {
      const el = room.querySelector(selector);
      if (!el) return null;
      const text = value == null ? '' : String(value);
      if (el.dataset.tcrPut !== text) { if (asHtml) el.innerHTML = text; else el.textContent = text; el.dataset.tcrPut = text; }
      return el;
    }
    // 画一间聊天室。view：
    //   title、meta：标题栏；tag：标题栏右边的小标签（如“代表：某某”），空＝不显示；extra：标题栏下面一条（HTML，各看板自己的内容），空＝不显示；
    //   people：[{ nick, real（要补在后面的姓名）, online, likes, posts, badge（如“发言人”“代表”）, key（头像底色按它算，不给按 nick） }]，还没读到名单时给 null；count：成员人数（名单没读到时显示）；
    //   posts：[{ id, nick, real, text, at, likes, badge, key }]，按发布先后；empty：还没有发言时的说明；hide：true＝每条发言后面有“×”（data-tcr-hide＝发言的 id）
    function paint(room, view) {
      if (!room) return;
      put(room, '[data-tcr-title]', view.title);
      put(room, '[data-tcr-meta]', view.meta);
      const tag = put(room, '[data-tcr-tag]', view.tag);
      if (tag) tag.hidden = !view.tag;
      const extra = put(room, '[data-tcr-extra]', view.extra, true);
      if (extra) extra.hidden = !view.extra;
      const people = Array.isArray(view.people) ? view.people : null;
      const online = people ? people.filter((p) => p.online).length : 0;
      put(room, '[data-tcr-count]', people ? `成员 ${people.length} · 在线 ${online}` : `成员 ${Number(view.count) || 0}`);
      put(room, '[data-tcr-people]', people
        ? people.map((p) => `<li class="${p.badge ? 'is-key' : ''}" title="${h(`${p.nick}：被点赞 ${p.likes} 次，发言 ${p.posts} 条，${p.online ? '在线' : '不在线'}`)}">${avatar(p.nick, Boolean(p.online), p.key)}`
          + `<span><b>${p.badge ? `<em>${h(p.badge)}</em>` : ''}${h(p.nick)}${p.real ? `<small>${h(p.real)}</small>` : ''}</b><small>♥ ${Number(p.likes) || 0} · ${Number(p.posts) || 0} 条</small></span></li>`).join('')
          || '<li class="tcr-none">还没有人进来</li>'
        : `<li class="tcr-none">${Number(view.count) ? '正在读取成员名单……（一直读不到时，请确认本机已登录教师工作台）' : '还没有人进来'}</li>`, true);
      const list = room.querySelector('[data-tcr-list]');
      const rows = Array.isArray(view.posts) ? view.posts : [];
      const none = put(room, '[data-tcr-none]', view.empty || '还没有发言');
      if (none) none.hidden = rows.length > 0;
      list.hidden = !rows.length;
      syncFeed(list, rows, (p) => `${avatar(p.nick, undefined, p.key)}<div class="tcr-msg-body"><div class="tcr-who"><b>${h(p.nick)}${p.real ? `<small>${h(p.real)}</small>` : ''}</b>${p.badge ? `<em>${h(p.badge)}</em>` : ''}<time>${h(feedClock(p.at))}</time>`
        + `${view.hide ? `<button type="button" class="tcr-hide" data-tcr-hide="${h(p.id)}" title="隐藏这条发言" aria-label="隐藏这条发言">×</button>` : ''}</div>`
        + `<div class="tcr-bubble"><p>${h(p.text)}</p><span class="tcr-like${Number(p.likes) ? '' : ' is-zero'}" title="被点赞 ${Number(p.likes) || 0} 次">♥ ${Number(p.likes) || 0}</span></div></div>`);
    }
    // 读成员名单和在线状态。classroom：课堂 id；caseNo：聊天室的房间号（辩论赛＝案例号，分组讨论＝案例号＋d，经营沙盘＝案例号＋b）。
    // 返回 [{ sid, name, nick, side, online }]，按进来的先后；读不到在线状态时都算不在线
    async function people(backend, classroom, caseNo) {
      const id = Number(classroom) || classroom;
      const members = await backend.fetchAll('debatemembers', { classroom: id, case_no: String(caseNo) });
      let seen = new Map();
      try {
        seen = new Map((await backend.fetchAll('presence', { classroom: id })).map((row) => [String(row.sid), Date.parse(String(row.last_seen || '').replace(/(\.\d{3})\d+/, '$1')) || 0]));
      } catch (error) { /* 在线状态读不到：名单照常显示，都不点绿灯 */ }
      return members.map((m) => ({ sid: m.sid, name: m.name, nick: m.nick, side: m.side, online: Date.now() - (seen.get(String(m.sid)) || 0) < ONLINE_MS }));
    }
    // 一组成员配上各自被点赞数、发言数（从这一组的发言里数），按点赞、发言从多到少排，再按进来的先后（同学生页的名单）
    function roster(members, posts) {
      const stat = new Map();
      (posts || []).forEach((p) => { const s = stat.get(p.nick) || { likes: 0, posts: 0 }; s.likes += Number(p.likes) || 0; s.posts += 1; stat.set(p.nick, s); });
      return (members || []).map((m, i) => ({ ...m, ...(stat.get(m.nick) || { likes: 0, posts: 0 }), order: i }))
        .sort((a, b) => b.likes - a.likes || b.posts - a.posts || a.order - b.order);
    }
    // 每块看板一个：隔 8 秒读一次名单（在线状态会变）；看板上的人数和手里的名单对不上时马上重读（有人刚进来）
    function tracker(backend) {
      let at = 0;
      let list = null;
      let key = '';
      let busy = false;
      let tried = -1;
      return {
        list: () => list,
        async refresh(classroom, caseNo, count) {
          const now = `${classroom}|${caseNo}`;
          if (now !== key) { key = now; list = null; at = 0; tried = -1; }
          const behind = count != null && (!list || count !== list.length) && count !== tried;
          if (busy || (!behind && Date.now() - at < 8000)) return list;
          busy = true;
          try { list = await people(backend, classroom, caseNo); }
          catch (error) { console.warn('[聊天室成员名单]', error); }
          finally { busy = false; at = Date.now(); tried = count == null ? -1 : count; }
          return list;
        },
      };
    }
    return { shell, paint, people, roster, tracker, avatar, style, ONLINE_MS };
  })();

  // ---------- 试讲模式（2026-12-04 阶段 371） ----------
  // 老师：“课堂完整版页面增加一个试讲模式，在该模式下点击核对，玩游戏等都是试讲，一旦关闭该模式，课堂完整版页面恢复初始状态。方便老师在上课之前先走一遍流程。”
  // 投屏页（课堂完整版／讲解版）左下角“课堂”控件里点“试讲”后，页面带着试讲标记重新打开（live-trial.js 记在本标签页的 sessionStorage，
  //   并把本页的本机记录隔离开）。这时本页所有脚本向 ClassLive.create 要后台，一律拿到下面这个只在这台电脑上的模拟课堂（同本机测试 mock 的规则），
  //   不初始化云开发 SDK：核对、放开解答、大屏游戏、辩论流程、投票、停止递交、复原……都只写进这个标签页的本机记录，不往云端写、也不从云端读，学生页看不到任何变化。
  //   模拟课堂：本页章节（案例）的一个“试讲课堂”（课堂码 SHIJIANG）、一个“试讲班”和 8 位今天已登录的虚拟同学（试讲同学甲—辛），
  //   PK 全班分队能分组；每出一题，虚拟同学在倒计时里随机作答（约三分之二答对），揭晓时两队有输有赢。别的游戏没有虚拟同学作答，人数显示 0。
  // options.real：要连正式后台（只有锁定页“忘记临时密码”要退出真实登录时用）
  const TRIAL_ROOM = 37101;
  const TRIAL_CLASS = 37100;
  const trialOn = (config) => typeof window !== 'undefined' && Boolean(window.ClassTrial && window.ClassTrial.on === true)
    && config && (config.provider === 'cloudbase' || config.provider === 'mock');
  function seedTrial(config) {
    const P = 'classlive-trial:';
    try {
      if (localStorage.getItem(P + 'seeded')) return;
      const info = (window.ClassTrial && window.ClassTrial.info) || {};
      const unit = config.unit || info.unit || unitOf();
      const now = Date.now();
      const at = new Date(now).toISOString();
      const people = '甲乙丙丁戊己庚辛'.split('').map((ch, i) => ({ sid: `SJ${String(i + 1).padStart(4, '0')}`, name: `试讲同学${ch}` }));
      const put = (kind, rows) => localStorage.setItem(P + kind, JSON.stringify(rows));
      localStorage.setItem(P + 'teacher', '试讲老师');
      put('classes', [{ id: TRIAL_CLASS, course: config.course, name: '试讲班（虚拟同学）', roster: people, created_at: at, updated_at: at }]);
      put('classrooms', [{ id: TRIAL_ROOM, course: config.course, code: 'SHIJIANG', name: '试讲课堂', chapter: unit, case_no: Number(info.caseNo) || null,
        is_current: true, submissions_open: true, danmaku: 'direct', class_id: TRIAL_CLASS, created_at: at, updated_at: at }]);
      put('checkins', people.map((p, i) => ({ id: `trial-${i + 1}`, owner: `trial-${p.sid}`, course: config.course, classroom: TRIAL_ROOM, session: today(),
        name: p.name, sid: p.sid, verified: true, auditor: false, ts: now, created_at: at })));
      put('devices', people.map((p) => ({ class_id: TRIAL_CLASS, sid: p.sid, owner: `trial-${p.sid}` })));
      localStorage.setItem(P + 'seeded', String(now));
    } catch (error) { /* 存不了：照样能试讲，只是没有虚拟同学 */ }
  }
  // 虚拟同学作答（PK 全班分队）：出题后在倒计时里随机交上，约三分之二答对
  function trialAnswers(classroom) {
    const P = 'classlive-trial:';
    const get = (kind) => { try { return JSON.parse(localStorage.getItem(P + kind) || '[]'); } catch (error) { return []; } };
    const game = get('tlgames').find((g) => String(g.classroom) === String(classroom));
    if (!game || game.phase !== 'ask') return;
    const qNo = Number(game.q_no);
    const count = (game.kind || 'timeline') === 'timeline' ? (game.slots || []).length + 1 : (game.opts || []).length;
    const secs = Math.max(3, (Date.parse(game.end_at) - Date.now()) / 1000);
    Object.entries(game.teams || {}).forEach(([sid, team]) => setTimeout(() => {
      const g = get('tlgames').find((x) => String(x.classroom) === String(classroom));
      if (!g || g.phase !== 'ask' || Number(g.q_no) !== qNo || Date.now() > Date.parse(g.end_at)) return;
      let slot = Number(g.answer);
      if (Math.random() > 0.65 && count > 1) { do { slot = Math.floor(Math.random() * count); } while (slot === Number(g.answer)); }
      const rows = get('tlanswers').filter((a) => !(String(a.classroom) === String(classroom) && Number(a.q_no) === qNo && a.sid === sid));
      rows.push({ classroom: g.classroom, q_no: qNo, sid, team, slot, ok: slot === Number(g.answer), created_at: new Date().toISOString() });
      try { localStorage.setItem(P + 'tlanswers', JSON.stringify(rows)); } catch (error) { /* 忽略 */ }
    }, (0.15 + Math.random() * 0.65) * secs * 1000));
  }
  let trialBase = null;   // 本页各脚本共用一个模拟课堂
  function trialProvider(config) {
    if (trialBase) return trialBase;
    seedTrial(config);
    const base = mockProvider({ trial: true });
    const call = base.rpc.bind(base);
    base.name = 'trial';
    base.rpc = async (name, params) => {
      const out = await call(name, params);
      if (name === 'ck_tl_pose' || name === 'ck_tl_ask') trialAnswers(params && params.p_classroom);
      return out;
    };
    trialBase = base;
    return base;
  }

  window.ClassLive = window.ClassLive || {};
  Object.assign(window.ClassLive, {
    syncFeed,
    feedClock,
    chatRoom,
    news,
    newsList,
    newsRange,
    NEWS_DAYS,
    attached: false,
    today,
    COLLECTIONS,
    REALMS,
    REALMS_2027,
    REALM_UNIT_MAX_2027,
    termOf,
    termRank,
    isRealm2027,
    isCourseware2027,
    chapterPageFile,
    STAGES,
    stageTitle,
    stageBands,
    realmScale,
    SECTS,
    SECT_MIN_REALM,
    GIFTS,
    COLORS,
    colorFor,
    LIKE,
    WORDGAME,
    PUZZLE,
    PK,
    TIMELINE,
    DEBATE,
    DEBATE_STAGE,
    shortName,
    BIZ,
    DISCUSS,
    POLL,
    FEEDBACK,
    REFLECT,
    EGG,
    feedbackBox: FEEDBACK_BOX,
    PRACTICE,
    LEAVE,
    office,
    realmOf,
    realmsFor,
    isClosedError,
    isDuplicateError,
    isStopped,
    stopList,
    normalizeCode,
    chapterRange,
    unitOf,
    create(config, options) {
      if (!config || config.provider === 'off') return null;
      // 试讲模式（2026-12-04 阶段 371）：投屏页开着“试讲模式”时一律换成只在这台电脑上的模拟课堂，不连云端（见上面的 trialProvider）
      if (trialOn(config) && !(options && options.real)) return trialProvider(config);
      if (config.provider === 'cloudbase') return cloudbaseProvider(config);
      if (config.provider === 'mock') return mockProvider();
      throw new Error('未知的课堂后台：' + config.provider);
    },
    TRIAL_ROOM,
    // 投屏页选当前课堂：一门课的几个班级可能同时有当前课堂，2026-10-28 起一个班也可以同时开放几个课堂。
    // 工作台“打开本章课堂完整版”的地址带 ?room=（开放中就用它）；否则优先老师在工作台选的班级（地址 ?class= 或本机记住的），
    // 再优先与本页章节（案例）相同的、最近发布的；都对不上时取最近发布的（页面会提示“不是本章”）
    pickRoom(rooms, course, unit) {
      const current = rooms.filter((row) => row.is_current).sort((a, b) => Number(b.id) - Number(a.id));
      if (!current.length) return null;
      const params = new URLSearchParams(location.search);
      const exact = params.get('room') && current.find((row) => String(row.id) === params.get('room'));
      if (exact) return exact;
      let wanted = params.get('class');
      if (!wanted) { try { wanted = localStorage.getItem(`teacher:class:${course}`); } catch (error) { wanted = null; } }
      const mine = wanted ? current.filter((row) => String(row.class_id || '') === String(wanted)) : [];
      const pool = mine.length ? mine : current;
      return pool.find((row) => row.chapter === unit) || pool[0];
    },
    // 每人每项只保留最新一条（按时间）
    latest(docs, keyOf) {
      const map = new Map();
      docs.forEach((doc) => {
        const key = keyOf(doc);
        const current = map.get(key);
        if (!current || (doc.ts || 0) >= (current.ts || 0)) map.set(key, doc);
      });
      return Array.from(map.values());
    },
  });
})();

// ---------- 下拉框的箭头（2026-11-30 阶段 349） ----------
// 用户：“‘换成’下拉菜单中的向下箭头位置太靠右了，你再检查一遍其它地方的下拉菜单是否也有类似的问题？”
// 浏览器原生下拉框的箭头紧贴右边框。工作台早就改成自绘箭头（teacher.css，离右边 14px）；投屏页、学生页、金融课程页上还有不少原生的——
//   猜词大屏的“换成／词组／老师代选搭档”、学生选搭档，闯关时长，金融课堂计时，政经“选词填空”等。这里统一处理（live-core.js 每类页面都加载）：
//   页面上（包括以后动态加进来的）原生样式的单选下拉框加 clp-sel——自绘细箭头，离右边 14px、和文字留出空隙，箭头颜色跟下拉框的文字一样
//   （浅底深字、深底白字都看得清）。已经自绘箭头的（appearance: none，如工作台、课堂工具、弹幕条、灵田）不动；多选、列表式的不动
(function selectArrows() {
  'use strict';
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined' || typeof getComputedStyle !== 'function') return;
  const done = new WeakSet();
  const colors = new Map();   // 文字颜色 → 类名
  let sheet = null;
  const arrow = (color) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'><path d='M1.5 1.75 6 6.25l4.5-4.5' fill='none' stroke='${color}' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/></svg>`)}")`;
  const ensureSheet = () => {
    if (sheet) return sheet;
    const style = document.createElement('style');
    style.dataset.clpSelect = '1';
    // :not(#_) 提高优先级：各处 select 的 background、padding 写法很多（有的用 background 简写），统一盖过（同 teacher.css）。
    //   line-height: normal——原生下拉框不管行高，去掉原生样式以后会跟着段落的大行高变高（政经“选词填空”在 2.4 倍行高的句子里），这里照原生的高度
    style.textContent = 'select.clp-sel:not(#_) { -webkit-appearance: none; appearance: none; padding-right: 38px; line-height: normal; cursor: pointer;'
      + ' background-repeat: no-repeat; background-position: right 14px center; background-size: 12px 8px; }\n'
      + 'select.clp-sel:not(#_):disabled { cursor: default; }';
    (document.head || document.documentElement).appendChild(style);
    sheet = style.sheet;
    return sheet;
  };
  const classFor = (color) => {
    if (colors.has(color)) return colors.get(color);
    const name = `clp-sel-c${colors.size}`;
    colors.set(color, name);
    try { const s = ensureSheet(); s.insertRule(`select.clp-sel.${name}:not(#_) { background-image: ${arrow(color)}; }`, s.cssRules.length); } catch (error) { /* 忽略 */ }
    return name;
  };
  const fix = (sel) => {
    if (done.has(sel)) return;
    done.add(sel);
    if (sel.multiple || sel.size > 1) return;
    const cs = getComputedStyle(sel);
    if ((cs.appearance || cs.webkitAppearance) === 'none') return;   // 已经自绘箭头
    ensureSheet();
    sel.classList.add('clp-sel', classFor(cs.color || '#23655f'));
  };
  const scan = (node) => {
    if (!node || node.nodeType !== 1) return;
    if (node.tagName === 'SELECT') fix(node);
    else node.querySelectorAll('select').forEach(fix);
  };
  const start = () => {
    scan(document.body);
    // 动态加进来的（大屏、对话框重画）：MutationObserver 的回调在下一次绘制以前，不会先闪一下原生箭头
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(scan))).observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// ---------- 全站统一确认／提示／输入对话框（2026-12-19 阶段 409） ----------
// 用户：“你再看下有其它类似很简陋的默认弹窗的地方，也做相应的修改”
// 替换全站投屏页、课堂游戏、学生端与教师工作台的原生 window.confirm / window.alert / window.prompt：
//   · window.ClassLive.confirm(optsOrText, extra?)  → Promise<boolean>
//   · window.ClassLive.alert(optsOrText, extra?)    → Promise<void>
//   · window.ClassLive.prompt(opts)                 → Promise<string | null>
// 视觉与阶段 408 一致：暖米白卡片、顶部色带、毛玻璃遮罩、分层语义卡片、立体按钮、安全默认焦点、手机可视视口居中、自动兼容全屏投屏与笔记脚本。
(function unifiedDialogs() {
  'use strict';
  if (typeof window === 'undefined' || !window.ClassLive) return;
  if (window.ClassLive.ui && typeof window.ClassLive.confirm === 'function') return;

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  const ICONS = {
    undo: ico('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>'),
    reset: ico('<path d="M3 12a9 9 0 1 0 2.6-6.4"/><path d="M3 4v5h5"/>'),
    fold: ico('<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M2 2l20 20"/>'),
    safe: ico('<path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>'),
    warn: ico('<circle cx="12" cy="12" r="9"/><path d="M12 8v4.5"/><path d="M12 16h.01"/>'),
    info: ico('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>'),
    trash: ico('<path d="M4 7h16"/><path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/><path d="M6.5 7l1 12.5A1.5 1.5 0 0 0 9 21h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7"/><path d="M10 11v6"/><path d="M14 11v6"/>'),
    award: ico('<circle cx="12" cy="8.5" r="5.5"/><path d="M8.5 13.5L7 21l5-2.6L17 21l-1.5-7.5"/>'),
    logout: ico('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>'),
    lock: ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>'),
    check: ico('<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.3 2.3 4.8-5.1"/>'),
    edit: ico('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5z"/>'),
    play: ico('<circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5v-7z" fill="currentColor" stroke="none"/>'),
    stop: ico('<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" stroke="none"/>'),
  };

  let styleReady = false;
  let dlgEl = null;
  let active = null;
  let queue = Promise.resolve();

  const ensureStyle = () => {
    if (styleReady || typeof document === 'undefined') return;
    styleReady = true;
    const style = document.createElement('style');
    style.dataset.readable = 'panel';
    style.dataset.clDlgStyle = '1';
    style.textContent = `
    dialog.cl-dlg:not([open]) { display: none; }
    dialog.cl-dlg { box-sizing: border-box; width: min(516px, calc(100vw - 28px)); max-width: none; max-height: calc(100dvh - 32px); margin: auto; padding: 0;
      border: 1.5px solid rgba(120, 86, 52, .22); border-radius: 20px; background: #fffdf8; color: #2a2118; text-align: left; text-indent: 0; overflow: hidden;
      box-shadow: 0 28px 68px -18px rgba(32, 22, 12, .44), 0 0 0 1px rgba(255, 255, 255, .65) inset;
      font: 15.5px/1.6 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
    dialog.cl-dlg[data-tone="warn"] { border-color: rgba(164, 73, 45, .24); }
    dialog.cl-dlg[data-tone="danger"] { border-color: rgba(178, 48, 34, .3); }
    dialog.cl-dlg[data-tone="safe"], dialog.cl-dlg[data-tone="teal"] { border-color: rgba(35, 101, 95, .26); }
    dialog.cl-dlg[open] { animation: cl-dlg-in .18s cubic-bezier(.2, .9, .3, 1.15); }
    dialog.cl-dlg::backdrop { background: rgba(28, 22, 16, .5); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
    dialog.cl-dlg *, dialog.cl-dlg *::before, dialog.cl-dlg *::after { box-sizing: border-box; }
    .cl-dlg-bar { height: 5px; background: linear-gradient(90deg, #b85132 0%, #d48a34 52%, #2f8478 100%); }
    dialog.cl-dlg[data-tone="safe"] .cl-dlg-bar, dialog.cl-dlg[data-tone="teal"] .cl-dlg-bar { background: linear-gradient(90deg, #1f625b 0%, #3a927e 56%, #d9a03b 100%); }
    dialog.cl-dlg[data-tone="warn"] .cl-dlg-bar { background: linear-gradient(90deg, #a4492d 0%, #cc5f34 58%, #e2a23f 100%); }
    dialog.cl-dlg[data-tone="danger"] .cl-dlg-bar { background: linear-gradient(90deg, #9d2419 0%, #cc432d 60%, #e48d3a 100%); }
    dialog.cl-dlg[data-tone="info"] .cl-dlg-bar { background: linear-gradient(90deg, #275d73 0%, #2f8478 60%, #d4a44e 100%); }
    .cl-dlg-box { max-height: calc(100dvh - 38px); overflow-y: auto; padding: 20px 22px 18px; }
    .cl-dlg-head { display: flex; align-items: flex-start; gap: 14px; }
    .cl-dlg-badge { flex: 0 0 auto; display: grid; place-items: center; width: 46px; height: 46px; margin-top: 2px; border-radius: 50%;
      color: #a4492d; background: linear-gradient(160deg, #fff5ee, #f8ded1);
      box-shadow: inset 0 0 0 1.5px rgba(164, 73, 45, .22), 0 6px 14px -8px rgba(164, 73, 45, .52); }
    dialog.cl-dlg[data-tone="safe"] .cl-dlg-badge, dialog.cl-dlg[data-tone="teal"] .cl-dlg-badge {
      color: #1f625b; background: linear-gradient(160deg, #f2fbf7, #d8efe6);
      box-shadow: inset 0 0 0 1.5px rgba(35, 101, 95, .22), 0 6px 14px -8px rgba(35, 101, 95, .45); }
    dialog.cl-dlg[data-tone="danger"] .cl-dlg-badge {
      color: #a62619; background: linear-gradient(160deg, #fff0ed, #f8d2ca);
      box-shadow: inset 0 0 0 1.5px rgba(178, 48, 34, .26), 0 6px 14px -8px rgba(178, 48, 34, .55); }
    dialog.cl-dlg[data-tone="info"] .cl-dlg-badge {
      color: #245a6e; background: linear-gradient(160deg, #f2f9fb, #d9ecf2);
      box-shadow: inset 0 0 0 1.5px rgba(36, 90, 110, .22), 0 6px 14px -8px rgba(36, 90, 110, .42); }
    .cl-dlg-badge svg { width: 22px; height: 22px; }
    .cl-dlg-hgroup { flex: 1 1 auto; min-width: 0; }
    dialog.cl-dlg .cl-dlg-eyebrow { display: inline-flex; align-items: center; gap: 7px; margin: 0 0 7px; padding: 2px 10px 2px 9px; border-radius: 999px;
      background: #f6efe2; border: 1px solid rgba(120, 86, 52, .22); color: #6c4f24; font-size: 13px; font-weight: 800; line-height: 1.5; text-indent: 0; }
    dialog.cl-dlg .cl-dlg-eyebrow[hidden] { display: none; }
    dialog.cl-dlg .cl-dlg-eyebrow.has-dot { padding-left: 8px; background: #eef7f2; border-color: rgba(47, 158, 110, .28); color: #1e5b43; }
    dialog.cl-dlg[data-tone="danger"] .cl-dlg-eyebrow:not(.has-dot) { background: #fdf0ec; border-color: rgba(178, 48, 34, .24); color: #9c2b1e; }
    dialog.cl-dlg[data-tone="safe"] .cl-dlg-eyebrow:not(.has-dot), dialog.cl-dlg[data-tone="teal"] .cl-dlg-eyebrow:not(.has-dot) {
      background: #eef7f2; border-color: rgba(35, 101, 95, .24); color: #1e5b43; }
    dialog.cl-dlg[data-tone="info"] .cl-dlg-eyebrow:not(.has-dot) { background: #eef6f8; border-color: rgba(36, 90, 110, .24); color: #245a6e; }
    .cl-dlg-dot { flex: 0 0 auto; width: 8px; height: 8px; border-radius: 50%; background: #2f9e6e; box-shadow: 0 0 0 3px rgba(47, 158, 110, .22); }
    dialog.cl-dlg h2.cl-dlg-title { margin: 0; padding: 0; border: 0; background: none; color: #2a2118; font: 800 19.5px/1.38 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
      text-indent: 0; text-wrap: balance; overflow-wrap: anywhere; }
    .cl-dlg-x { flex: 0 0 auto; display: grid; place-items: center; width: 34px; height: 34px; margin: -2px -4px 0 0; padding: 0; border: 0; border-radius: 50%;
      background: #f4ede2; color: #6d6259; font: 700 21px/1 -apple-system, BlinkMacSystemFont, sans-serif; cursor: pointer; transition: background .12s ease, color .12s ease; }
    .cl-dlg-x:hover { background: #eadfce; color: #2a2118; }
    .cl-dlg-x:focus-visible { outline: 3px solid rgba(35, 101, 95, .45); outline-offset: 2px; }
    .cl-dlg-body { display: grid; gap: 11px; margin-top: 15px; }
    .cl-dlg-body:empty { display: none; }
    dialog.cl-dlg p.cl-dlg-msg { margin: 0; padding: 0; color: #3d332a; font-size: 15px; line-height: 1.68; text-indent: 0; white-space: pre-line; overflow-wrap: anywhere; text-wrap: pretty; }
    dialog.cl-dlg blockquote.cl-dlg-quote { margin: 0; padding: 10px 14px; border: 0; border-left: 3.5px solid #c99d56; border-radius: 0 11px 11px 0; background: #faf4e6; color: #3d3020;
      font-size: 14.5px; font-style: normal; line-height: 1.6; text-indent: 0; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 140px; overflow-y: auto; }
    dialog.cl-dlg ul.cl-dlg-points { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
    .cl-dlg-item { display: grid; grid-template-columns: 30px minmax(0, 1fr); gap: 11px; align-items: start; padding: 12px 14px; border-radius: 13px; border: 1px solid transparent; }
    .cl-dlg-item.is-fold { background: #fff9ee; border-color: rgba(211, 155, 42, .34); }
    .cl-dlg-item.is-safe { background: #f2faf6; border-color: rgba(35, 101, 95, .24); }
    .cl-dlg-item.is-warn { background: #fdf3ee; border-color: rgba(164, 73, 45, .3); }
    .cl-dlg-item.is-info { background: #f7f4ee; border-color: rgba(109, 98, 89, .2); }
    .cl-dlg-ico { display: grid; place-items: center; width: 30px; height: 30px; margin-top: 1px; border-radius: 50%; }
    .cl-dlg-ico svg { width: 17px; height: 17px; }
    .cl-dlg-item.is-fold .cl-dlg-ico { background: rgba(211, 155, 42, .18); color: #9a5f10; }
    .cl-dlg-item.is-safe .cl-dlg-ico { background: rgba(35, 101, 95, .14); color: #23655f; }
    .cl-dlg-item.is-warn .cl-dlg-ico { background: rgba(164, 73, 45, .15); color: #a4492d; }
    .cl-dlg-item.is-info .cl-dlg-ico { background: rgba(109, 98, 89, .14); color: #5c5045; }
    .cl-dlg-item b { display: block; font-size: 15px; font-weight: 800; line-height: 1.4; }
    .cl-dlg-item.is-fold b { color: #7a4c0b; }
    .cl-dlg-item.is-safe b { color: #1a524a; }
    .cl-dlg-item.is-warn b { color: #8c341b; }
    .cl-dlg-item.is-info b { color: #3b3026; }
    dialog.cl-dlg .cl-dlg-item p { margin: 3px 0 0; padding: 0; color: #473d33; font-size: 14.5px; line-height: 1.6; text-indent: 0; white-space: pre-line; overflow-wrap: anywhere; text-wrap: pretty; }
    dialog.cl-dlg ul.cl-dlg-bullets { display: grid; gap: 6px; margin: 0; padding: 11px 14px 11px 30px; list-style: disc; border-radius: 12px; background: #f9f5ec; border: 1px solid rgba(120, 86, 52, .16);
      color: #3d332a; font-size: 14.5px; line-height: 1.62; }
    dialog.cl-dlg ul.cl-dlg-bullets li { margin: 0; padding: 0; text-indent: 0; overflow-wrap: anywhere; }
    .cl-dlg-field { display: grid; gap: 6px; }
    .cl-dlg-label { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 0; color: #3d332a; font-size: 14px; font-weight: 800; }
    .cl-dlg-count { color: #877a6c; font-size: 12.5px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .cl-dlg-input { display: block; width: 100%; padding: 10px 12px; border: 1.5px solid rgba(70, 51, 34, .24); border-radius: 11px; background: #fff; color: #2a2118;
      font: 15px/1.55 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; transition: border-color .14s ease, box-shadow .14s ease; }
    textarea.cl-dlg-input { min-height: 104px; resize: vertical; }
    .cl-dlg-input:focus { outline: none; border-color: #23655f; box-shadow: 0 0 0 3px rgba(35, 101, 95, .16); }
    .cl-dlg-input.is-err { border-color: #b53022; box-shadow: 0 0 0 3px rgba(181, 48, 34, .14); }
    dialog.cl-dlg p.cl-dlg-err { margin: 0; padding: 0; color: #a62619; font-size: 13.5px; font-weight: 700; line-height: 1.5; text-indent: 0; }
    dialog.cl-dlg p.cl-dlg-err[hidden] { display: none; }
    dialog.cl-dlg p.cl-dlg-hint { margin: 0 2px; padding: 0; color: #786b5e; font-size: 13.5px; line-height: 1.55; text-indent: 0; text-wrap: pretty; }
    .cl-dlg-foot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; margin-top: 18px; padding-top: 16px; border-top: 1px solid rgba(70, 51, 34, .11); }
    button.cl-dlg-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 44px; padding: 0 20px; border: 0; border-radius: 12px;
      font: 800 15.5px/1.2 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; white-space: nowrap; cursor: pointer;
      transition: transform .12s ease, box-shadow .12s ease, filter .14s ease; }
    button.cl-dlg-btn svg { flex: 0 0 auto; width: 18px; height: 18px; }
    button.cl-dlg-btn [data-cl-dlg-ok-ico] { display: inline-flex; align-items: center; }
    button.cl-dlg-btn [data-cl-dlg-ok-ico][hidden] { display: none; }
    button.cl-dlg-btn:hover { transform: translateY(-1px); filter: brightness(1.03); }
    button.cl-dlg-btn:focus-visible { outline: 3px solid rgba(35, 101, 95, .45); outline-offset: 2px; }
    button.cl-dlg-btn.is-cancel { color: #3b2a07; background: linear-gradient(180deg, #ffffff, #f6efe2);
      box-shadow: inset 0 0 0 1.5px rgba(70, 51, 34, .22), 0 3px 0 rgba(70, 51, 34, .18), 0 8px 16px -10px rgba(70, 51, 34, .42); }
    button.cl-dlg-btn.is-cancel:active { transform: translateY(2px); box-shadow: inset 0 0 0 1.5px rgba(70, 51, 34, .22), 0 1px 0 rgba(70, 51, 34, .18); }
    button.cl-dlg-btn.is-ok { padding: 0 22px; color: #fff; text-shadow: 0 1px 0 rgba(0, 0, 0, .24);
      background: linear-gradient(180deg, rgba(255, 255, 255, .2), rgba(255, 255, 255, 0) 50%), linear-gradient(180deg, #bc5434, #8f371d);
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 3px 0 #5f210f, 0 10px 20px -10px rgba(143, 55, 29, .72); }
    button.cl-dlg-btn.is-ok:active { transform: translateY(2px); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 1px 0 #5f210f; }
    dialog.cl-dlg[data-tone="safe"] button.cl-dlg-btn.is-ok, dialog.cl-dlg[data-tone="teal"] button.cl-dlg-btn.is-ok,
    dialog.cl-dlg[data-tone="info"] button.cl-dlg-btn.is-ok {
      background: linear-gradient(180deg, rgba(255, 255, 255, .2), rgba(255, 255, 255, 0) 50%), linear-gradient(180deg, #2f8478, #1c5a52);
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 3px 0 #123e39, 0 10px 20px -10px rgba(18, 62, 57, .7); }
    dialog.cl-dlg[data-tone="safe"] button.cl-dlg-btn.is-ok:active, dialog.cl-dlg[data-tone="teal"] button.cl-dlg-btn.is-ok:active,
    dialog.cl-dlg[data-tone="info"] button.cl-dlg-btn.is-ok:active {
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 1px 0 #123e39; }
    dialog.cl-dlg[data-tone="danger"] button.cl-dlg-btn.is-ok {
      background: linear-gradient(180deg, rgba(255, 255, 255, .2), rgba(255, 255, 255, 0) 50%), linear-gradient(180deg, #c73c2c, #942117);
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 3px 0 #5e130c, 0 10px 20px -10px rgba(148, 33, 23, .75); }
    dialog.cl-dlg[data-tone="danger"] button.cl-dlg-btn.is-ok:active {
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 1px 0 #5e130c; }
    button.cl-dlg-btn[hidden] { display: none; }
    @keyframes cl-dlg-in { from { opacity: 0; transform: translateY(10px) scale(.97); } to { opacity: 1; transform: none; } }
    @media (max-width: 520px) {
      dialog.cl-dlg { width: calc(100vw - 20px); border-radius: 16px; }
      .cl-dlg-box { padding: 16px 16px 15px; }
      .cl-dlg-head { gap: 11px; }
      .cl-dlg-badge { width: 40px; height: 40px; }
      .cl-dlg-badge svg { width: 20px; height: 20px; }
      h2.cl-dlg-title { font-size: 18px; }
      .cl-dlg-item { padding: 10px 12px; gap: 9px; }
      .cl-dlg-foot { margin-top: 15px; padding-top: 13px; }
      button.cl-dlg-btn { flex: 1 1 0; padding: 0 12px; }
    }
    @media (prefers-reduced-motion: reduce) { dialog.cl-dlg[open], button.cl-dlg-btn { animation: none; transition: none; } }
    @media print { dialog.cl-dlg { display: none !important; } }
    `;
    (document.head || document.documentElement).appendChild(style);
  };

  const fitViewport = (dlg) => {
    const vv = window.visualViewport;
    if (vv && vv.width && vv.width < window.innerWidth - 2) {
      const w = Math.min(516, Math.max(280, Math.round(vv.width - 20)));
      dlg.style.width = `${w}px`;
      dlg.style.marginLeft = `${Math.max(10, Math.round(vv.offsetLeft + (vv.width - w) / 2))}px`;
      dlg.style.marginRight = 'auto';
    } else {
      dlg.style.width = '';
      dlg.style.marginLeft = '';
      dlg.style.marginRight = '';
    }
  };

  const ensureDlg = () => {
    ensureStyle();
    const host = document.fullscreenElement || document.body;
    if (!dlgEl) {
      const d = document.createElement('dialog');
      d.className = 'cl-dlg';
      d.setAttribute('data-ix', '');
      d.setAttribute('data-cl-dlg', '');
      d.setAttribute('aria-labelledby', 'cl-dlg-title');
      d.innerHTML = '<div class="cl-dlg-bar" aria-hidden="true"></div>'
        + '<div class="cl-dlg-box">'
        + '<div class="cl-dlg-head"><span class="cl-dlg-badge" data-cl-dlg-badge aria-hidden="true"></span>'
        + '<div class="cl-dlg-hgroup"><p class="cl-dlg-eyebrow" data-cl-dlg-eyebrow hidden></p><h2 class="cl-dlg-title" id="cl-dlg-title" data-cl-dlg-title></h2></div>'
        + '<button type="button" class="cl-dlg-x" data-cl-dlg-cancel aria-label="关闭对话框">×</button></div>'
        + '<div class="cl-dlg-body" data-cl-dlg-body></div>'
        + '<div class="cl-dlg-foot"><button type="button" class="cl-dlg-btn is-cancel" data-cl-dlg-cancel data-cl-dlg-cancel-btn>取消</button>'
        + '<button type="button" class="cl-dlg-btn is-ok" data-cl-dlg-ok><span data-cl-dlg-ok-ico aria-hidden="true"></span><span data-cl-dlg-ok-text>确定</span></button></div>'
        + '</div>';
      d.addEventListener('cancel', (event) => {
        event.preventDefault();
        event.stopPropagation();
        finish(false);
      });
      d.addEventListener('click', (event) => {
        event.stopPropagation();
        if (event.target === d) { finish(false); return; }
        if (event.target.closest('[data-cl-dlg-cancel]')) { finish(false); return; }
        if (event.target.closest('[data-cl-dlg-ok]')) submit();
      });
      d.addEventListener('keydown', (event) => {
        event.stopPropagation();
        if (event.key === 'Enter' && active && active.mode === 'prompt' && !active.opts.multiline && event.target.matches('input.cl-dlg-input')) {
          event.preventDefault();
          submit();
        }
      });
      document.addEventListener('classlive:games-reset', () => {
        if (active && active.opts && active.opts.closeOnReset) finish(false);
      });
      if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (dlgEl && dlgEl.open) fitViewport(dlgEl); });
      dlgEl = d;
    }
    if (host && dlgEl.parentElement !== host) host.appendChild(dlgEl);
    return dlgEl;
  };

  function submit() {
    if (!active) return;
    if (active.mode === 'prompt') {
      const inp = dlgEl.querySelector('[data-cl-dlg-input]');
      const errEl = dlgEl.querySelector('[data-cl-dlg-err]');
      const val = inp ? inp.value : '';
      const trimmed = val.trim();
      const o = active.opts;
      let err = '';
      if (o.required && !trimmed) err = o.requiredError || '请先填写内容。';
      else if (o.match != null && trimmed !== String(o.match).trim()) err = o.matchError || '输入内容不一致，请核对后再确认。';
      else if (typeof o.matchFn === 'function' && !o.matchFn(val)) err = o.matchError || '输入内容不一致，请核对后再确认。';
      else if (o.maxLength && trimmed.length > o.maxLength) err = `最多 ${o.maxLength} 个字，请精简后再确认。`;
      if (err) {
        if (errEl) { errEl.textContent = err; errEl.hidden = false; }
        if (inp) { inp.classList.add('is-err'); inp.focus(); }
        return;
      }
      finish(true, val);
      return;
    }
    finish(true);
  }

  function finish(ok, value) {
    if (!active) return;
    const cur = active;
    active = null;
    if (dlgEl && dlgEl.open) dlgEl.close();
    if (cur.back && typeof cur.back.focus === 'function' && document.contains(cur.back)) {
      try { cur.back.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ }
    }
    if (cur.mode === 'alert') cur.resolve();
    else if (cur.mode === 'prompt') cur.resolve(ok ? value : null);
    else cur.resolve(Boolean(ok));
  }

  const parsePlain = (text, mode) => {
    const raw = String(text == null ? '' : text).trim();
    const lines = raw.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    let title = '';
    let rest = [];
    if (lines.length === 1) {
      const m = raw.match(/^(.+?[？?])\s*(.+)$/);
      if (m && m[1].length <= 36) { title = m[1]; rest = [m[2]]; }
      else if (raw.length <= 34) { title = raw; }
      else { title = mode === 'alert' ? '提示' : '请确认操作'; rest = [raw]; }
    } else if (lines.length > 1) {
      if (lines[0].length <= 42) { title = lines[0]; rest = lines.slice(1); }
      else { title = mode === 'alert' ? '提示' : '请确认操作'; rest = lines; }
    } else {
      title = mode === 'alert' ? '提示' : '请确认操作';
    }
    const bullets = [];
    const paras = [];
    rest.forEach((line) => {
      if (/^[·•\-]\s*/.test(line)) bullets.push(line.replace(/^[·•\-]\s*/, ''));
      else paras.push(line);
    });
    const tone = mode === 'alert'
      ? (/失败|没有|不能|先|无法|不足|错误/.test(raw) ? 'warn' : /已清空|已保存|成功/.test(raw) ? 'safe' : 'info')
      : (/彻底删除|无法恢复|作废|销号|重置|撤销|撤回|删除/.test(raw) ? 'danger' : /修为|公布结果|开放|试讲|设为/.test(raw) ? 'safe' : 'warn');
    const icon = tone === 'danger' ? (/删除|清空/.test(raw) ? 'trash' : 'warn') : tone === 'safe' ? (/修为/.test(raw) ? 'award' : 'check') : tone === 'info' ? 'info' : 'warn';
    return { title, message: paras.join('\n'), bullets, tone, icon };
  };

  const openModal = (mode, rawInput, extra) => {
    const task = () => new Promise((resolve) => {
      const opts = typeof rawInput === 'string'
        ? { ...parsePlain(rawInput, mode), ...(extra || {}) }
        : { ...(rawInput || {}), ...(extra || {}) };
      if (typeof document === 'undefined' || typeof HTMLDialogElement === 'undefined') {
        const plain = [opts.title, opts.message, ...(opts.items || []).map((x) => `· ${x.head}：${x.body}`), opts.hint].filter(Boolean).join('\n');
        if (mode === 'alert') { window.alert(plain); resolve(); return; }
        if (mode === 'prompt') { resolve(window.prompt(plain, opts.value || '')); return; }
        resolve(window.confirm(plain));
        return;
      }
      const dlg = ensureDlg();
      if (typeof dlg.showModal !== 'function') {
        const plain = [opts.title, opts.message, ...(opts.items || []).map((x) => `· ${x.head}：${x.body}`), opts.hint].filter(Boolean).join('\n');
        if (mode === 'alert') { window.alert(plain); resolve(); return; }
        if (mode === 'prompt') { resolve(window.prompt(plain, opts.value || '')); return; }
        resolve(window.confirm(plain));
        return;
      }
      const tone = opts.tone || (mode === 'alert' ? 'warn' : 'warn');
      const iconKey = opts.icon || (tone === 'danger' ? 'warn' : tone === 'safe' || tone === 'teal' ? 'check' : tone === 'info' ? 'info' : 'warn');
      dlg.dataset.tone = tone;
      dlg.querySelector('[data-cl-dlg-badge]').innerHTML = ICONS[iconKey] || ICONS.warn;
      const eb = dlg.querySelector('[data-cl-dlg-eyebrow]');
      if (opts.eyebrow) {
        eb.classList.toggle('has-dot', Boolean(opts.dot));
        eb.innerHTML = `${opts.dot ? '<span class="cl-dlg-dot" aria-hidden="true"></span>' : ''}${esc(opts.eyebrow)}`;
        eb.hidden = false;
      } else {
        eb.hidden = true;
        eb.textContent = '';
      }
      dlg.querySelector('[data-cl-dlg-title]').textContent = opts.title || (mode === 'alert' ? '提示' : '请确认操作');

      const parts = [];
      if (opts.message) parts.push(`<p class="cl-dlg-msg">${esc(opts.message)}</p>`);
      if (opts.quote) parts.push(`<blockquote class="cl-dlg-quote">${esc(opts.quote)}</blockquote>`);
      if (Array.isArray(opts.items) && opts.items.length) {
        const itemIcon = { fold: ICONS.fold, safe: ICONS.safe, warn: ICONS.warn, info: ICONS.info };
        parts.push(`<ul class="cl-dlg-points">${opts.items.map((it) =>
          `<li class="cl-dlg-item is-${esc(it.kind || 'info')}"><span class="cl-dlg-ico" aria-hidden="true">${itemIcon[it.kind] || ICONS.info}</span>`
          + `<div><b>${esc(it.head)}</b><p>${esc(it.body)}</p></div></li>`).join('')}</ul>`);
      }
      if (Array.isArray(opts.bullets) && opts.bullets.length) {
        parts.push(`<ul class="cl-dlg-bullets">${opts.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`);
      }
      if (mode === 'prompt') {
        const val = opts.value == null ? '' : String(opts.value);
        const maxAttr = opts.maxLength ? ` maxlength="${Number(opts.maxLength)}"` : '';
        const phAttr = opts.placeholder ? ` placeholder="${esc(opts.placeholder)}"` : '';
        const field = opts.multiline
          ? `<textarea class="cl-dlg-input" data-cl-dlg-input rows="4"${maxAttr}${phAttr}>${esc(val)}</textarea>`
          : `<input type="text" class="cl-dlg-input" data-cl-dlg-input value="${esc(val)}"${maxAttr}${phAttr} autocomplete="off">`;
        parts.push(`<div class="cl-dlg-field"><label class="cl-dlg-label"><span>${esc(opts.inputLabel || '请输入内容')}</span>`
          + `${opts.maxLength ? `<span class="cl-dlg-count" data-cl-dlg-count>${val.length} / ${Number(opts.maxLength)}</span>` : ''}</label>`
          + `${field}<p class="cl-dlg-err" data-cl-dlg-err role="alert" hidden></p></div>`);
      }
      if (opts.hint) parts.push(`<p class="cl-dlg-hint">${esc(opts.hint)}</p>`);
      const body = dlg.querySelector('[data-cl-dlg-body]');
      body.innerHTML = parts.join('');

      const cancelBtn = dlg.querySelector('[data-cl-dlg-cancel-btn]');
      const okBtn = dlg.querySelector('[data-cl-dlg-ok]');
      const okIco = dlg.querySelector('[data-cl-dlg-ok-ico]');
      const okTxt = dlg.querySelector('[data-cl-dlg-ok-text]');
      cancelBtn.hidden = mode === 'alert';
      cancelBtn.textContent = opts.cancelText || '取消';
      okTxt.textContent = opts.okText || (mode === 'alert' ? '知道了' : '确定');
      okIco.innerHTML = opts.okIcon && ICONS[opts.okIcon] ? ICONS[opts.okIcon] : '';
      okIco.hidden = !okIco.innerHTML;

      if (mode === 'prompt') {
        const inp = body.querySelector('[data-cl-dlg-input]');
        const cnt = body.querySelector('[data-cl-dlg-count]');
        const errEl = body.querySelector('[data-cl-dlg-err]');
        if (inp) {
          inp.addEventListener('input', () => {
            if (cnt && opts.maxLength) cnt.textContent = `${inp.value.length} / ${Number(opts.maxLength)}`;
            if (errEl && !errEl.hidden) { errEl.hidden = true; inp.classList.remove('is-err'); }
          });
        }
      }

      active = { mode, opts, resolve, back: document.activeElement };
      fitViewport(dlg);
      dlg.showModal();
      if (mode === 'prompt') {
        const inp = body.querySelector('[data-cl-dlg-input]');
        if (inp) {
          inp.focus();
          if (!opts.multiline && inp.value && typeof inp.select === 'function') inp.select();
          else if (opts.multiline && typeof inp.setSelectionRange === 'function') inp.setSelectionRange(inp.value.length, inp.value.length);
        }
      } else if (mode === 'alert' || opts.focusOk) {
        okBtn.focus();
      } else {
        cancelBtn.focus();
      }
    });
    const run = queue.then(task, task);
    queue = run.then(() => undefined, () => undefined);
    return run;
  };

  const confirm = (input, extra) => openModal('confirm', input, extra);
  const alert = (input, extra) => openModal('alert', input, extra);
  const prompt = (opts) => openModal('prompt', opts);
  const close = () => finish(false);

  window.ClassLive.ui = { confirm, alert, prompt, close };
  window.ClassLive.confirm = confirm;
  window.ClassLive.alert = alert;
  window.ClassLive.prompt = prompt;

  // 学生书签直开章节页／知识图谱／知识点总结／考查页的班级关闭拦截（2026-12-31 阶段 446）：
  // 当本班“学生登录”关闭（或整课关闭）时，即使本地浏览器还留着 StatiCrypt“30 天内记住”的解密缓存，
  // 打开任何学生课程页面也会立即清除本地解密缓存与该课登录快照，并退回首页登录页。
  (function setupClosedPageGuard() {
    const cfg = window.CLASS_LIVE_CONFIG;
    if (!cfg || !cfg.course || cfg.provider === 'off' || cfg.provider === 'offline') return;
    const path = String(location.pathname || '');
    if (!path || path === '/' || path === '/index.html' || path.startsWith('/teacher/') || path.startsWith('/lingtian/') || path.startsWith('/campus/')) return;
    const sp = new URLSearchParams(location.search);
    if (Number(sp.get('preview')) > 0) return;
    const loadJson = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
    const evictClosedCourse = (course) => {
      try {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith('staticrypt_') || k.startsWith(`classlive-student:${course}:`) || k.startsWith(`classlive-view:${course}:`)) {
            localStorage.removeItem(k);
          }
        });
        const last = loadJson('classlive-student');
        if (last && last.course === course) localStorage.removeItem('classlive-student');
      } catch (_) {}
      try {
        Object.keys(sessionStorage).forEach((k) => {
          if (k.startsWith('staticrypt_') || k.startsWith(`classlive-ref:${course}:`)) sessionStorage.removeItem(k);
        });
      } catch (_) {}
      try { if (document.body) document.body.innerHTML = ''; } catch (_) {}
      location.replace('/?closed=1');
    };
    window.ClassLive.evictClosedCourse = evictClosedCourse;
    let api = null;
    let lastCheck = 0;
    const checkNow = async () => {
      const now = Date.now();
      if (now - lastCheck < 12000) return;
      lastCheck = now;
      try {
        if (!api) api = window.ClassLive.create(cfg);
        await api.ensureAnonymous();
        const unit = cfg.unit || window.ClassLive.unitOf();
        const unitId = loadJson(`classlive-student:${cfg.course}:${unit}`);
        const viewId = loadJson(`classlive-view:${cfg.course}:${unit}`);
        const lastId = loadJson('classlive-student');
        const leaveIds = loadJson('classlive-leave-ids') || {};
        const hubMe = loadJson('classlive-hub-me');
        const room = Number(sp.get('room'))
          || Number(unitId && unitId.classroom)
          || Number(viewId && viewId.classroom)
          || (lastId && lastId.course === cfg.course ? Number(lastId.classroom) : 0)
          || Number(leaveIds[cfg.course] && leaveIds[cfg.course].classroom)
          || 0;
        const sid = (unitId && unitId.sid)
          || (lastId && lastId.course === cfg.course && lastId.sid)
          || (leaveIds[cfg.course] && leaveIds[cfg.course].sid)
          || (hubMe && hubMe.sid)
          || null;
        let res = await api.rpc('ck_student_page_guard', { p_course: cfg.course, p_classroom: room || null, p_sid: sid || null });
        if (Array.isArray(res)) res = res[0];
        if (res && res.status === 'closed') evictClosedCourse(cfg.course);
      } catch (_) { /* 后台尚未升级此函数或断网时不误踢 */ }
    };
    checkNow();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNow(); });
  })();
})();
