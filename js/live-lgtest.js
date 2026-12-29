/* 新班级首课「灵根测试与宗门分院」（2026-12-27 阶段 439）
 * 仅在教师于工作台「修为境界 → 灵根测试」为某本科班级开启后生效；
 * 该班尚未完成测试的正式学生首次登录时自动全屏弹出，不可关闭、不可跳过，
 * 完成「先修探底（8 题）→ 性格色彩（6 题）→ 心境自察（6 题）」并经「分院帽」敕封宗门后自动写入宗门并永不再弹出。
 * 隐私与伦理硬边界：心境自察评分与标记严格只在服务端／教师端可见，本模块与学生接口绝不展示任何心理负面标签。
 */
(function () {
  'use strict';
  if (window.ClassLinggenTest) return;

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COURSE_NAMES = {
    'xjp-economy': '习近平经济思想概论',
    'political-economy': '政治经济学',
    'fin-default': '金融违约纠纷案例研习',
    'judicial-finance': '司法金融案例与法律文书撰写',
  };

  // 五品灵根等级定义与课程努力程度指引（供学生揭榜与教师分析看板共享）
  const TIERS = [
    {
      tier: 0,
      name: '伪灵根',
      short: '伪灵根',
      range: '0—39 分',
      color: '#8a725c',
      bg: '#f6efe8',
      border: '#d6bfa8',
      stars: 5,
      effortTag: '高度投入 · 务实筑基',
      effortNote: '前期基础较为薄弱，请务必在开学前四周投入更多精力打牢地基',
      advice: '莫因「伪灵根」气馁！修仙大道从不以起点论英雄——本次先修探底提示你对本门课的核心概念尚较陌生。建议每堂课紧跟案例拆解与互动提问，课后每天抽出 10 分钟去「修炼场」刷题巩固、去「云间灵田」温故知新，把基础概念一砖一瓦夯实，照样能后来居上！',
    },
    {
      tier: 1,
      name: '下品三灵根',
      short: '下品三灵根',
      range: '40—59 分',
      color: '#a36b28',
      bg: '#fbf2e4',
      border: '#e1be88',
      stars: 4,
      effortTag: '稳步加力 · 勤补短板',
      effortNote: '对部分生活现象有直觉，但学理链条存在缺口，需要重点补齐',
      advice: '你已具备一定的现实观察直觉，但在概念辨析与原理对应上还有明显提升空间。建议每次课前花 10 分钟浏览提纲，课上善用「划线记笔记」梳理核心因果，课后结合「修炼场」针对错题反复回炉，很快就能稳步突破筑基！',
    },
    {
      tier: 2,
      name: '中品双灵根',
      short: '中品双灵根',
      range: '60—74 分',
      color: '#1e7858',
      bg: '#eaf6f0',
      border: '#99d1b9',
      stars: 3,
      effortTag: '保持节奏 · 深化理解',
      effortNote: '入门基础较为扎实，保持稳定投入即可稳健进阶',
      advice: '你的先修基础比较扎实，已掌握大多数直观概念。本学期只要保持每堂课的专注度与参与感，在案例辨析和小组讨论中多追问「背后的机制是什么」，定期复习易混知识点，很有希望稳居前列！',
    },
    {
      tier: 3,
      name: '上品单灵根',
      short: '上品单灵根',
      range: '75—89 分',
      color: '#4b3f9e',
      bg: '#efedfb',
      border: '#b7aee8',
      stars: 2,
      effortTag: '精进思辨 · 引领同窗',
      effortNote: '前置基础优秀，切忌轻敌，建议向深度机制分析与课堂输出发力',
      advice: '你的前置直觉与理论敏感度相当出色！但本门课越往后越注重理论与复杂现实的深度对话，切忌掉以轻心。建议在稳固基础的同时，积极在弹幕、辩论与攻防战中输出高质量见解，带动同门一起进步！',
    },
    {
      tier: 4,
      name: '天灵根',
      short: '天灵根',
      range: '90—100 分',
      color: '#b47b12',
      bg: '#fdf6df',
      border: '#e5bf59',
      stars: 2,
      effortTag: '戒骄戒躁 · 登峰造极',
      effortNote: '入门八问全中，天赋出众，贵在保持谦逊恒心与高阶思辨',
      advice: '天生慧根，入门八问全中！但修仙之道最忌「恃才傲物」——真正的融会贯通来自整学期的持续积累与现实推演。保持谦逊与节奏，在案例深思、沙盘推演与攻防战中担当中坚，向「化神」之境稳步迈进吧！',
    },
  ];

  // 四色性格灵脉 × 既有四大宗门映射
  const COLORS = {
    red:    { key: 'red',    name: '笃行红脉', trait: '行动热忱型', sect: 'fengxia', color: '#b8462a', soft: '#fbeee9', desc: '热情果敢、行动力强，喜欢在实践与节奏推进中越学越起劲' },
    blue:   { key: 'blue',   name: '明察蓝脉', trait: '思辨严谨型', sect: 'xuanyue', color: '#4b3f9e', soft: '#eeecfa', desc: '沉静细腻、重视逻辑，习惯把概念来龙去脉想透再下结论' },
    green:  { key: 'green',  name: '润物绿脉', trait: '温和协作型', sect: 'lingxi',  color: '#1f7a4c', soft: '#e9f6ef', desc: '温和包容、善于倾听，在同窗交流与互助切磋中最能激发灵感' },
    yellow: { key: 'yellow', name: '破局黄脉', trait: '统筹目标型', sect: 'xinglan', color: '#1d5f9a', soft: '#e8f1fa', desc: '目标清晰、胸怀全局，擅长抓住主线框架并推动团队破局前行' },
  };

  const SECTS_META = {
    fengxia: { key: 'fengxia', name: '枫霞谷', mark: '枫', color: '#b8462a', soft: '#fbeee9', motto: '不积跬步，无以至千里', source: '荀子', way: '勤修不辍，日日有进', colorKey: 'red' },
    xuanyue: { key: 'xuanyue', name: '玄月宗', mark: '月', color: '#4b3f9e', soft: '#eeecfa', motto: '学而不思则罔，思而不学则殆', source: '论语', way: '明辨深思，追根究底', colorKey: 'blue' },
    lingxi:  { key: 'lingxi',  name: '灵犀山', mark: '犀', color: '#1f7a4c', soft: '#e9f6ef', motto: '独学而无友，则孤陋而寡闻', source: '礼记', way: '同道切磋，互助共进', colorKey: 'green' },
    xinglan: { key: 'xinglan', name: '星澜宫', mark: '澜', color: '#1d5f9a', soft: '#e8f1fa', motto: '致广大而尽精微', source: '中庸', way: '博观约取，胸怀全局', colorKey: 'yellow' },
  };

  // Part 1：各课程 8 道浅显先修探底题（直接取材于教材各章主线与本课程修炼场／灵田精选情境）
  const BASE_QUESTIONS = {
    'xjp-economy': [
      {
        tag: '修炼场精选 · 导论',
        stem: '一位老人感慨：“年轻时盼着吃饱穿暖，现在盼着社区里有好医生、身边有公园、子女工作更稳定。”这一变化最直观地体现了新时代我国社会主要矛盾的哪一特点？',
        options: [
          '基本温饱问题仍未解决，发展重心应继续单纯追求物资数量',
          '人民对美好生活的需要从“有没有”转向“好不好”，呈现多样化、多层次特征',
          '居民消费需求已经完全饱和，不再需要扩大内需',
          '城乡和区域之间的发展已经完全实现绝对均衡',
        ],
      },
      {
        tag: '教材先修 · 第二章',
        stem: '某县鼓励村民学技术、开网店、搞特色种养，多劳多得；同时结合地方财力循序渐进提高养老保障，不搞超出财力的一步到位高福利。关于“共同富裕”，以下哪项理解最准确？',
        options: [
          '共同富裕意味着在短期内让所有人的收入完全一致',
          '共同富裕主要依靠政府一次性均分现有财富来实现',
          '共同富裕是全体人民共同富裕，并非同等同步富裕，需鼓励勤劳创新致富、尽力而为量力而行',
          '只要把经济总量做大，收入分配差距就会自动归零',
        ],
      },
      {
        tag: '修炼场精选 · 第三章',
        stem: '某省为偏远乡村学校配齐网络和多媒体设备，让城里学校的优质课程同步传到山里教室。这一举措最直接体现了哪一民生导向？',
        options: [
          '推进基本公共服务均等化，提升教育资源可及性与公平性',
          '通过行政命令限制城市学校自身的发展',
          '用线上直播完全替代乡村教师的日常教学',
          '把基础教育全面推向营利性市场竞争',
        ],
      },
      {
        tag: '教材先修 · 第四章',
        stem: '一家国有企业和几家民营科技公司合作开发新产品：国企提供资金与大型应用场景，民企贡献关键技术与灵活机制。这一现象最契合以下哪一表述？',
        options: [
          '国有经济应当退出全部市场化产业领域',
          '民营企业只能作为国有企业的附庸存在',
          '公有制经济与非公有制经济天然对立、此消彼长',
          '坚持“两个毫不动摇”，公有制经济和非公有制经济优势互补、共同发展',
        ],
      },
      {
        tag: '修炼场精选 · 第五章',
        stem: '某地取消对外地企业的各类隐性准入门槛后，本地与外地产品同台竞争，价格降了、质量反而明显提高。这最直观地说明了什么？',
        options: [
          '政府应当退出市场监管，放任企业自行制定一切规则',
          '充分发挥市场在资源配置中的决定性作用，需要统一开放、公平竞争的市场环境',
          '地方保护主义有利于长期提升本地企业的国际竞争力',
          '价格下降必然意味着产品质量同步下滑',
        ],
      },
      {
        tag: '灵田·修炼场精选 · 第七章',
        stem: '一个山区县主动关停污染严重的小矿，转而发展生态旅游和林下特色经济，结果村民收入不降反升。这一转变最生动地印证了哪一理念？',
        options: [
          '绿水青山就是金山银山，保护生态环境就是保护生产力',
          '生态保护与经济发展必然鱼与熊掌不可兼得',
          '只有彻底放弃全部工业生产才能实现绿色发展',
          '绿色发展只适用于自然风光优越的山区县',
        ],
      },
      {
        tag: '教材先修 · 第八章',
        stem: '一批零部件从工厂运往港口，因通关手续简化、物流信息打通，运送时间从一周缩短到两天。从“构建新发展格局”的视角看，这突出体现了哪一关键点？',
        options: [
          '发展重点应放在减少对外贸易、实行封闭自给',
          '加快经济循环只能靠不断增加高速公路收费站',
          '构建新发展格局的关键在于经济循环的畅通无阻，要打通生产、流通等环节的堵点卡点',
          '企业应把所有原材料都囤积在仓库以防断供',
        ],
      },
      {
        tag: '修炼场精选 · 第六章',
        stem: '某自由贸易港推出新的海关监管制度，进口原料在区内加工后，符合条件的产品进入内地可享关税优惠，吸引众多加工企业入驻。这体现了我国高水平对外开放的哪一方向？',
        options: [
          '单纯依靠压低劳动力工资换取出口订单',
          '只吸引外资进入、不允许国内企业参与竞争',
          '用零监管换取短期贸易数据增长',
          '以政策和监管制度创新稳步扩大规则、规制、管理、标准等制度型开放',
        ],
      },
    ],
    'judicial-finance': [
      {
        tag: '先修探底 · 测试机制',
        stem: '上海金融法院建立“金融市场案例测试机制”，由资深法官与法学、金融学学者共同组成跨学科审理庭对前沿数字债券违约开展公开对抗审理。该机制最核心的制度功能是？',
        options: [
          '替商业企业私下出具免费商业投资收益担保函',
          '在前沿规则空白处通过准司法对抗前置供给清晰市场规则预期，降低制度溢价',
          '取消涉外商事案件的公开审理与证据质证程序',
          '让企业自行投票代替法院作出具有法律约束力的裁判',
        ],
      },
      {
        tag: '先修探底 · 债券本质',
        stem: '与普通民间借贷债权转让需逐一通知债务人不同，公司债券可以在二级市场公开高效流转，是因为债券兼具哪双重法律属性？',
        options: [
          '约定还本付息的合同债权凭证属性与标准化公开流通的有价证券属性',
          '股东表决权属性与永不还本的永久分红属性',
          '行政许可批文属性与企业内部考勤记录属性',
          '纯实物商品所有权属性与不动产抵押登记属性',
        ],
      },
      {
        tag: '先修探底 · 区块链确权',
        stem: '我国上海自贸区依托中央结算公司区块链平台发行离岸数字债券，同时在中债综合业务系统登记簿落账。关于现行并行模式下的法定确权，下列哪项正确？',
        options: [
          '链上通证一经生成，中债综合业务系统官方登记名册即自动作废',
          '因为使用了区块链技术，案涉债券自动脱离一切中国法律规范约束',
          '链上通证发挥防篡改存证与自动配售功能，债券最终法定确权仍锚定中央登记簿',
          '只有把智能合约代码全部打印成纸质文件加盖骑缝章才具有法律效力',
        ],
      },
      {
        tag: '先修探底 · 涉外冲突法',
        stem: '某跨境离岸债《募集说明书》约定：债券本体适用香港法律，境内国债质押适用中国内地法律，同时约定上海金融法院享有非专属管辖权。这体现了涉外法治中的？',
        options: [
          '一旦选择香港法律，上海金融法院依法即丧失案件管辖权',
          '准据法分割适用原则，且管辖权与准据法彼此独立，内地法院可依法查明适用域外法',
          '所有涉外金融交易必须强制统一适用同一地法律，禁止分割选法',
          '当事人协议选法可以直接规避法院地维护国家金融安全的效力性强制规定',
        ],
      },
      {
        tag: '先修探底 · 交叉违约',
        stem: '某债券条款约定关联债务逾期“单独或合计超过 1,000 万美元”即触发交叉违约。子公司逾期 950 万美元且母公司为该同一债务提供连带保证。核定阈值时应如何计算？',
        options: [
          '直接将主债 950 万美元与保证 950 万美元叠加为 1,900 万美元',
          '只要子公司迟付 1 美元水电费即可直接触发 10 亿元母债提前到期',
          '交叉违约必须等关联债务在境外法院打完终审判决才能认定触发',
          '严禁对同一基础经济敞口双重计算（合计仍为 950 万美元），需考察其他逾期贷款能否补足缺口',
        ],
      },
      {
        tag: '先修探底 · 担保品处置',
        stem: '无纸化银行间记账式国债出质后债务人违约，质权人依事前不可撤销授权协议申请中债登组织非诉拍卖。依据《民法典》第 436、441 条及《民诉法》第 208 条，下列说法正确的是？',
        options: [
          '无纸化债券质权自办理出质登记时设立，民诉法第 208 条系赋权渠道而非禁止依约非诉处置的禁令',
          '无纸化国债未交付纸质券面，因此权利质权自始未能依法设立',
          '全国银行间质押国债违约必须先经历两审终审民事判决才能处置变现',
          '中债登本身就是质权人，应当自掏腰包替违约发行人承担全部赔偿责任',
        ],
      },
      {
        tag: '先修探底 · 法律文书',
        stem: '原告在起诉状中既想主张区块链发债无效退还本金，又担心法院判有效时无法获赔违约本息。规范的商事诉讼请求设计应当采用？',
        options: [
          '在同一层级不加任何前提条件地同时要求“退还本金”与“按有效合同付票面息”',
          '金额、利率和逾期起算日期全部留白，留给法院执行局事后自行估算',
          '客观预备合并（主位无效返还 + 以“若法院认定有效”衔接备位给付），并写全执行四要素',
          '在请求事项中大量使用情绪化谩骂修辞，替代合同条款与证据编号锚定',
        ],
      },
      {
        tag: '先修探底 · 裁判与质证',
        stem: '当受托管理人代表全体起诉索赔 100% 余额、个别投资人又另诉其中 10% 份额时，法院拟定裁判主文最核心的算术底线是？',
        options: [
          '为了严惩违约发行人，对两项诉请均全额支持合计判赔 110%',
          '严防重复超额赔付：依无行动条款集中判付受托人按比例分配，或精确切割为 90% 与 10%',
          '把两份起诉统统裁定驳回，任何债权人都不予清偿',
          '用学者面向未来的修法建议倒推宣告两年前按现行有效指引办妥的拍卖违法无效',
        ],
      },
    ],
    'fin-default': [
      {
        tag: '先修探底 · 穿透式审判',
        stem: '某融资租赁合同项下并无真实适格租赁物（系报废旧设备低值高估），资金发放后直接用于偿还企业旧贷。依据《民法典》第 146 条与《九民纪要》穿透式审判规则，法院应如何认定？',
        options: [
          '只要合同名称写明“融资租赁合同”并加盖公章，即一律按融资租赁关系裁判',
          '认定名为融资租赁、实为企业间借贷，隐藏的借贷行为按借款法律关系审查效力与利率红线',
          '因合同名实不符，用款企业无需返还已经实际取得的本金',
          '由当事双方自行投票决定是否适用《民法典》',
        ],
      },
      {
        tag: '先修探底 · 砍头息与计息基数',
        stem: '金融机构与企业签订借款合同约定本金 1,000 万元，放款当日即以“无实质服务的财务顾问费”名义预先扣回 80 万元。依据《民法典》第 670 条，借款本金与计息基数应如何核定？',
        options: [
          '仍按合同票面金额 1,000 万元认定本金并计收全额利息',
          '预先扣息导致借款合同整体无效，本金与利息均不予保护',
          '预先在本金中扣除的 80 万元不得计入本金，应以实际出借的 920 万元为基数计算利息',
          '金融机构可单方将 80 万元顾问费转为违约金按月复利计收',
        ],
      },
      {
        tag: '先修探底 · 结构化发债与同债同权',
        stem: '某债券发行人私下委托资管通道认购自家债券，并与外部资金方签署《抽屉差额补足协议》承诺票面利率之外另补 4% 固定收益。依据《全国法院审理债券纠纷案件座谈会纪要》，该“票外返费保底”安排为何面临否定性评价？',
        options: [
          '扭曲债券簿记建档真实定价机制、违背同次债券“同债同权”公平清偿原则并扰乱债券市场秩序',
          '因为债券认购机构数量超过了 10 家',
          '因为公司债券依法不得约定任何固定票面利率',
          '因为债券发行人不得聘请证券公司担任主承销商',
        ],
      },
      {
        tag: '先修探底 · 交叉违约合并阈值',
        stem: '某公司债券《募集说明书》约定：发行人及合并报表子公司其他有息债务到期未付“单独或合计达到 1,000 万美元”即触发交叉违约。子公司一笔 900 万美元贷款逾期，母公司曾为该笔贷款提供连带责任保证。核算交叉违约阈值时应遵循？',
        options: [
          '将子公司主债务 900 万美元与母公司保证债务 900 万美元直接相加计为 1,800 万美元',
          '任何子公司迟付 100 元日常办公水电费均可直接触发母公司债券交叉违约',
          '必须等待该笔关联贷款历经强制执行终结仍未受偿，才能起算交叉违约',
          '同一基础债务的主债与连带担保对应同一经济敞口不得重复叠加（仍按 900 万美元计），须核查有无其他独立逾期有息债务补足阈值',
        ],
      },
      {
        tag: '先修探底 · 担保品快速违约处置',
        stem: '银行间市场无纸化记账式债券办妥中央登记结算机构出质登记后，债务人违约，质权人依双方事前协议授权申请登记结算机构按公开竞价规程处置变现。下列判断哪项正确？',
        options: [
          '无纸化债券未交付纸质券面，故权利质权自始未依法设立',
          '记账式债券质权自办理出质登记时设立，依事前明确授权与公开公允规程开展的快速违约处置合法有效，但严禁流质直接折抵归己',
          '一切质押债券违约均禁止市场化竞价处置，必须先取得生效裁判',
          '登记结算机构作为基础设施运营方，应替违约发行人垫付全部本息差额',
        ],
      },
      {
        tag: '先修探底 · 债券欺诈发行与中介责任',
        stem: '发行人财务造假欺诈发行公司债券违约后，承销商、会计师事务所等中介机构未能证明自己已尽勤勉尽责义务。依据《证券法》第 85 条、第 163 条及债券虚假陈述司法实践，中介机构民事责任的归责原则与形态是？',
        options: [
          '完全无过错责任，无论是否勤勉尽责一律判令全额兜底 100% 损失',
          '须由普通债券投资者自行潜入中介机构底稿库举证证明其存在故意共谋',
          '适用过错推定原则；不能证明无过错的，可综合其过错程度、专业注意义务边界与原因力大小判令承担全额或相应比例连带赔偿责任',
          '中介机构仅受行政处罚，依法免除一切对债券投资者的民事赔偿责任',
        ],
      },
      {
        tag: '先修探底 · 永续债与实质合并重整',
        stem: '大型企业集团破产重整中，旗下多家关联子公司长期财务、人员、资金高度混同且区分财产成本极高；同时某期“永续债”约定发行人享有无限期递延付息权与赎回选择权且未触发强制到期事由。下列说法正确的是？',
        options: [
          '仅在法人人格高度混同且区分成员财产成本过高、严重损害债权人公平清偿利益时方可审慎适用实质合并破产重整；永续债股债属性须严格依发行条款权利义务穿透界定',
          '只要属于同一母公司控股的关联企业，破产时一律自动合并全部财产平均分配',
          '名称中含“债”字的永续债，持有人随时有权无条件要求立即偿还本金',
          '破产重整计划一经管理人起草完毕，无需债权人会议分组表决即可直接强制执行',
        ],
      },
      {
        tag: '先修探底 · 资管刚兑禁令与适当性',
        stem: '金融机构向稳健型投资者违规推介高风险劣后级资管产品，未履行风险告知说明义务且私下签署保本保收益承诺。底层债券违约致损后，关于保底条款与卖方机构适当性责任的关系，下列哪项正确？',
        options: [
          '保本保收益条款合法有效，机构直接按保底协议刚性兑付本息即可',
          '保底条款无效后，投资者应自行承担 100% 亏损，销售机构无需承担任何赔偿责任',
          '只要投资者在格式合同末尾抄写了风险提示语，即绝对免除卖方机构一切适当性义务',
          '刚性保底条款依法无效，但卖方机构违反适当性义务导致投资者在信息不对称下作出错误投资决定的，仍应依过错与因果关系对实际本金及合理利息损失承担赔偿责任',
        ],
      },
    ],
    'political-economy': [
      {
        tag: '修炼场精选 · 导论',
        stem: '一家面包店换上新烤箱，又请师傅培训店员，揉面、发酵、烘烤配合更顺畅，一天能做的面包从 300 个增至 500 个。这一变化最直接反映了以下哪一概念的提升？',
        options: [
          '生产力——劳动者、劳动资料与劳动对象三要素更好结合，提升了生产物质资料的能力',
          '生产资料所有制性质发生了根本改变',
          '通货膨胀导致面包的市场价格大幅上涨',
          '消费者对面包的需求量凭空翻倍',
        ],
      },
      {
        tag: '修炼场精选 · 导论',
        stem: '研究小组调研小区快递站：分拣设备归谁所有、站长如何排班、快递员按件计酬还是拿月薪、收入差距有多大。他们重点考察的是马克思主义政治经济学中的哪一对象？',
        options: [
          '分拣设备的机械物理构造原理',
          '快递包裹的运输空气动力学规律',
          '人与人之间在生产、分配、交换等环节结成的生产关系',
          '快递员个人的性格爱好差异',
        ],
      },
      {
        tag: '灵田·修炼场精选 · 第一章',
        stem: '小林用毛线织了两条一模一样的围巾：一条留着自己冬天戴，另一条挂到网店上标价出售。从政治经济学“商品”的角度看，以下说法正确的是？',
        options: [
          '两条围巾都是商品，因为都耗费了小林的劳动',
          '挂网店出售的那条是商品，兼具使用价值与价值；留着自戴的那条只有使用价值',
          '两条围巾都不是商品，因为不是大型工厂机器生产的',
          '留着自戴的那条价值更高，因为感情投入更多',
        ],
      },
      {
        tag: '修炼场精选 · 第一章',
        stem: '同一小区的三家包子铺手艺快慢不同，包一笼同样品质的包子分别耗时 20 分钟、15 分钟和 10 分钟，但顾客买同样的包子时三家卖价相同。这是因为商品价值量由什么决定？',
        options: [
          '耗时最慢的那家店铺付出的个别劳动时间',
          '耗时最快的那家店铺付出的个别劳动时间',
          '店铺老板个人心情与当天房租高低',
          '社会正常生产条件下、平均熟练程度和劳动强度所需的社会必要劳动时间',
        ],
      },
      {
        tag: '教材先修 · 第二章',
        stem: '古代集市上，人们最初用布换盐、用盐换陶罐；后来大家都愿意先把东西换成贝壳，再用贝壳去换自己需要的物品。这一演变最直观地揭示了货币的本质是？',
        options: [
          '毫无用处、纯粹依靠运气流通的装饰品',
          '由单个商家临时印制的折扣代金券',
          '从商品世界中分离出来、固定充当一般等价物的特殊商品',
          '只存在于现代银行账户中的电子数字',
        ],
      },
      {
        tag: '修炼场精选 · 第三章',
        stem: '同一款球鞋，新品首发时被炒到远高于平时的价格，几个月后又打折促销，但拉长时间看总在一个价位上下浮动。这体现了价值规律的哪一表现形式？',
        options: [
          '商品价格以价值为基础，受供求关系影响围绕价值上下波动',
          '商品价格完全脱离价值，纯由商家随意定价',
          '供求关系直接决定了商品内在价值的大小',
          '只要存在打折现象就说明价值规律已经失效',
        ],
      },
      {
        tag: '教材先修 · 第五章',
        stem: '服装厂会计把支出分成两栏：一栏是布料、缝纫线与机器折旧，另一栏是支付给工人的工资。在资本价值增殖过程中，用于购买劳动力的工资属于哪类资本？',
        options: [
          '不变资本，因为它只能把原有价值原封不动转移到新衣服里',
          '固定资本，因为工资支出像厂房一样多年不变',
          '虚拟资本，因为它没有参与真实物质生产',
          '可变资本，因为劳动力在生产中能创造出大于自身价值的新价值',
        ],
      },
      {
        tag: '修炼场精选 · 第四章',
        stem: '两家大型外卖平台占据了大部分市场份额，但仍在配送速度、商家服务和优惠活动上激烈比拼，同时时刻提防新平台从细分领域切入。这说明了垄断与竞争的什么关系？',
        options: [
          '一旦形成垄断，市场上的所有竞争就会彻底消失',
          '垄断没有消灭竞争，垄断组织之间及垄断与非垄断企业之间的竞争依然存在且往往更激烈',
          '平台规模越大，服务质量就必然永远免费',
          '中小企业再也没有机会进入任何细分市场',
        ],
      },
    ],
  };

  // Part 2：性格色彩 × 四大宗门契合情境题（6 题，每题四色选项按题次错落排列）
  const COLOR_QUESTIONS = [
    {
      stem: '小组要在一周内完成一次课堂案例汇报，组员刚聚在一起还有点拘束，你最自然的做法是？',
      options: [
        { color: 'red',    text: '先带头把气氛热起来，提议“咱们先动起来试一版再边做边调”' },
        { color: 'blue',   text: '先安静梳理清楚作业要求、评分细则和资料缺口，列出严谨提纲' },
        { color: 'green',  text: '先听听每位组员的想法与擅长点，照顾大家的节奏避免有人落单' },
        { color: 'yellow', text: '迅速明确最终展示目标与时间节点，划分清楚各自职责直接推进' },
      ],
    },
    {
      stem: '课堂上突然遇到一个抽象难懂的经济学概念，你通常会先怎么攻克它？',
      options: [
        { color: 'blue',   text: '回到教材定义和推理链条，一步步把它和相近概念的边界辨清楚' },
        { color: 'green',  text: '课后找要好的同学互相讲一遍，在轻松交流中把卡壳点聊通' },
        { color: 'yellow', text: '先看它在整章知识结构里处于什么位置、能解决什么核心问题' },
        { color: 'red',    text: '立刻找一个身边热门的生活例子套进去，或者上修炼场刷两道题找手感' },
      ],
    },
    {
      stem: '临近周末，你发现下周还有两份作业和一次课堂测验，你会怎么安排？',
      options: [
        { color: 'green',  text: '不慌不忙地按自己舒服的步调每天做一点，尽量不熬夜透支' },
        { color: 'yellow', text: '先排优先级和截止红线，把最重头的任务集中一口气拿下' },
        { color: 'red',    text: '先挑最有意思的那份迅速开干，靠“完成第一件”的爽感带动后面' },
        { color: 'blue',   text: '按小时列好详细复盘清单，核对完每个细节才放心打勾' },
      ],
    },
    {
      stem: '课堂分组辩论中，组内对立论方向出现了两种截然不同的意见，你更倾向于？',
      options: [
        { color: 'yellow', text: '直接比较哪种方案胜算最大、最切中辩题要害，果断拍板定调' },
        { color: 'red',    text: '鼓励大家脑洞全开，看能不能把两个亮点融合成更有冲击力的观点' },
        { color: 'blue',   text: '各自摆出数据与理论依据，用客观证据检验哪一方逻辑更站得住脚' },
        { color: 'green',  text: '先肯定双方合理之处，缓和分歧气氛，寻找大家都能接受的折中方案' },
      ],
    },
    {
      stem: '如果选一种最能让你在课程里持续保持动力的成就感，你最看重哪一种？',
      options: [
        { color: 'red',    text: '每天打卡有反馈、弹幕互动热闹、修为肉眼可见往上涨的爽快感' },
        { color: 'yellow', text: '攻克难题、在沙盘或攻防战里带队赢下胜利的掌控感' },
        { color: 'green',  text: '和同门伙伴彼此鼓励、共同把宗门一点点建起来的归属感' },
        { color: 'blue',   text: '把原本混乱的现实经济现象用严密逻辑彻底想明白的通透感' },
      ],
    },
    {
      stem: '走进新学期第一堂课，你心里最期待自己在这个班里成为怎样的角色？',
      options: [
        { color: 'blue',   text: '沉着冷静的“智囊”，关键时刻能给出扎实靠谱的分析' },
        { color: 'red',    text: '充满活力的“先锋”，敢举手、敢发言，带动课堂氛围' },
        { color: 'yellow', text: '能扛事的“掌舵手”，把目标盯牢、把难题拆解落地' },
        { color: 'green',  text: '温暖可靠的“定心丸”，与大家相处融洽、互帮互助共同成长' },
      ],
    },
  ];

  // Part 3：近两周心境与适应状态自察（6 题，4 级温和频度；结果严格仅教师可见）
  const MH_QUESTIONS = [
    { key: 'm1', dim: '情绪与兴致', stem: '最近两周，是否常感到心情低落、郁闷，或对平时喜欢做的事也提不起兴致？' },
    { key: 'm2', dim: '紧张与担忧', stem: '最近两周，是否常感到心里发慌、紧张难安，或总忍不住反复担心很多事停不下来？' },
    { key: 'm3', dim: '睡眠与精力', stem: '最近两周，是否容易入睡困难、睡不安稳，或白天常觉精力透支、容易疲惫？' },
    { key: 'm4', dim: '融入与倾诉', stem: '面对新学期的学习与人际环境，是否常感到孤单难融入，或有烦心事也不知向谁倾诉？' },
    { key: 'm5', dim: '学业适应感', stem: '想到本学期的课程学习与考核任务时，是否感到压力很大、担心自己完全跟不上？' },
    { key: 'm6', dim: '自我接纳感', stem: '最近两周，是否常过度责怪自己不如别人，甚至觉得“怎么努力好像都没用”？' },
  ];

  const MH_OPTIONS = [
    { val: 0, label: '几乎没有' },
    { val: 1, label: '有几天' },
    { val: 2, label: '一半以上日子' },
    { val: 3, label: '几乎每天' },
  ];

  let styleInjected = false;
  let root = null;
  let active = false;

  function injectStyle() {
    if (styleInjected) return;
    styleInjected = true;
    const style = document.createElement('style');
    style.dataset.readable = 'skip';
    style.textContent = `
    .clg-root {
      position: fixed; inset: 0; z-index: 2147483600;
      display: flex; align-items: center; justify-content: center;
      padding: 20px;
      background:
        radial-gradient(ellipse 85% 65% at 50% 0%, rgba(44, 114, 96, .46), transparent 65%),
        radial-gradient(circle at 18% 85%, rgba(212, 162, 62, .22), transparent 52%),
        radial-gradient(circle at 86% 78%, rgba(75, 63, 158, .26), transparent 48%),
        linear-gradient(160deg, #0c1816 0%, #122622 48%, #0d1a1b 100%);
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      color: #1c2e28;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
    }
    .clg-root[hidden] { display: none !important; }
    .clg-shell {
      position: relative; width: min(860px, 100%); max-height: calc(100vh - 40px);
      display: flex; flex-direction: column;
      background: linear-gradient(180deg, #fffdf8 0%, #faf6ec 100%);
      border: 1.5px solid rgba(226, 187, 99, .78);
      border-radius: 22px;
      box-shadow: 0 28px 72px rgba(0, 0, 0, .52), 0 0 0 1px rgba(255, 250, 232, .55) inset;
      overflow: hidden;
    }
    .clg-top {
      flex: 0 0 auto;
      padding: 18px 24px 14px;
      background: linear-gradient(135deg, #163730 0%, #1d4a41 62%, #244553 100%);
      color: #fdf6e3;
      border-bottom: 2px solid #dfa944;
    }
    .clg-top-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .clg-brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
    .clg-crest {
      width: 40px; height: 40px; border-radius: 12px; flex: 0 0 auto;
      display: grid; place-items: center;
      background: linear-gradient(145deg, #f9df94, #cf9127);
      color: #2c1e07; font: 900 18px/1 "Songti SC", "STSong", serif;
      box-shadow: 0 4px 14px rgba(215, 154, 42, .42), inset 0 1px 0 rgba(255, 255, 255, .75);
    }
    .clg-brand h2 { margin: 0; font-size: 18px; font-weight: 800; letter-spacing: .04em; color: #fff8e4; }
    .clg-brand p { margin: 2px 0 0; font-size: 12.5px; color: rgba(253, 246, 227, .82); }
    .clg-lock-pill {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 5px 12px; border-radius: 999px;
      background: rgba(255, 236, 179, .14); border: 1px solid rgba(244, 206, 112, .45);
      color: #fde49b; font-size: 12px; font-weight: 700; white-space: nowrap;
    }
    .clg-stepper {
      display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px;
      margin-top: 13px;
    }
    .clg-step {
      display: flex; align-items: center; gap: 6px;
      padding: 5px 8px; border-radius: 9px;
      background: rgba(255, 255, 255, .07); color: rgba(253, 246, 227, .62);
      font-size: 12px; font-weight: 600; transition: all .2s ease;
    }
    .clg-step i {
      width: 19px; height: 19px; border-radius: 50%; flex: 0 0 auto;
      display: grid; place-items: center; font-style: normal; font-size: 11px; font-weight: 800;
      background: rgba(255, 255, 255, .14); color: rgba(255, 255, 255, .8);
    }
    .clg-step.is-now { background: rgba(245, 201, 97, .22); color: #fff5d1; border: 1px solid rgba(245, 201, 97, .55); }
    .clg-step.is-now i { background: #f3c456; color: #2a1d06; }
    .clg-step.is-done { background: rgba(68, 181, 132, .22); color: #d5f6e6; }
    .clg-step.is-done i { background: #48b884; color: #0c261c; }
    .clg-body {
      flex: 1 1 auto; overflow-y: auto; padding: 24px 26px 26px;
    }

    /* Phase 0: 启幕欢迎 */
    .clg-hero {
      text-align: center; padding: 6px 8px 18px;
    }
    .clg-hero-badge {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 5px 14px; border-radius: 999px;
      background: #f5ebd2; border: 1px solid #dec17b;
      color: #7c5410; font-size: 12.5px; font-weight: 800; letter-spacing: .04em;
    }
    .clg-hero h3 { margin: 12px 0 8px; font-size: 24px; line-height: 1.32; color: #163730; font-weight: 900; }
    .clg-hero p { margin: 0 auto; max-width: 620px; font-size: 14.5px; line-height: 1.72; color: #435c54; }
    .clg-intro-grid {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px;
      margin: 20px 0 22px;
    }
    .clg-intro-card {
      padding: 16px 15px; border-radius: 14px;
      background: #fff; border: 1px solid #e4dcc9;
      box-shadow: 0 4px 14px rgba(24, 52, 44, .05);
    }
    .clg-intro-num {
      display: inline-flex; align-items: center; justify-content: center;
      padding: 3px 9px; border-radius: 999px; margin-bottom: 8px;
      font-size: 11.5px; font-weight: 800; color: #194f42; background: #e5f3ec;
    }
    .clg-intro-card h4 { margin: 0 0 6px; font-size: 15.5px; color: #173730; font-weight: 800; }
    .clg-intro-card p { margin: 0; font-size: 13px; line-height: 1.62; color: #4d635c; }
    .clg-intro-foot {
      display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;
      padding: 14px 18px; border-radius: 14px;
      background: linear-gradient(135deg, #f3f7f4, #fbf5e6); border: 1px solid #dfd3b5;
    }
    .clg-intro-foot span { font-size: 13px; line-height: 1.6; color: #3c544d; flex: 1 1 260px; }

    /* Phase 1 & 2: 单题卡片 */
    .clg-qhead {
      display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .clg-qtag {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 11px; border-radius: 999px;
      background: #e7f3ed; color: #195243; font-size: 12.5px; font-weight: 800;
    }
    .clg-qtag.is-color { background: #f3eefc; color: #493b98; }
    .clg-qbar {
      flex: 1 1 180px; max-width: 260px; height: 8px; border-radius: 999px;
      background: #e7e1d1; overflow: hidden;
    }
    .clg-qbar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #277861, #dfa333); transition: width .22s ease; }
    .clg-qcard {
      padding: 20px 22px; border-radius: 16px;
      background: #fff; border: 1px solid #e3dac6;
      box-shadow: 0 6px 20px rgba(21, 49, 42, .06);
    }
    .clg-qstem { margin: 0 0 16px; font-size: 17px; line-height: 1.62; color: #152d27; font-weight: 700; }
    .clg-opts { display: grid; gap: 10px; }
    .clg-opt {
      display: flex; align-items: flex-start; gap: 12px; width: 100%; text-align: left;
      padding: 13px 16px; border-radius: 12px;
      border: 1.5px solid #dfd8c8; background: #fffdf9;
      color: #213731; font-size: 14.5px; line-height: 1.55; cursor: pointer;
      transition: border-color .14s ease, background .14s ease, transform .12s ease, box-shadow .14s ease;
    }
    .clg-opt:hover { border-color: #2d7d67; background: #f4fbf7; transform: translateY(-1px); }
    .clg-opt.is-picked {
      border-color: #1f6c58; background: linear-gradient(135deg, #ebf8f2, #fdf8e9);
      box-shadow: 0 4px 14px rgba(31, 108, 88, .16);
      font-weight: 700; color: #12362c;
    }
    .clg-opt-key {
      flex: 0 0 auto; width: 26px; height: 26px; border-radius: 50%; margin-top: 1px;
      display: grid; place-items: center;
      background: #efe9da; color: #465750; font-size: 13px; font-weight: 800;
    }
    .clg-opt.is-picked .clg-opt-key { background: #1d6955; color: #fff; }
    .clg-qnote { margin: 12px 0 0; font-size: 12.5px; color: #5b6f68; }

    /* Phase 3: 心境自察 */
    .clg-mh-banner {
      padding: 13px 16px; border-radius: 13px; margin-bottom: 16px;
      background: linear-gradient(135deg, #eef6f4, #f9f5eb); border: 1px solid #cce0d7;
      font-size: 13.5px; line-height: 1.65; color: #2b4a42;
    }
    .clg-mh-banner b { color: #144437; }
    .clg-mh-list { display: grid; gap: 11px; }
    .clg-mh-item {
      padding: 14px 16px; border-radius: 13px;
      background: #fff; border: 1px solid #e4dcc9;
    }
    .clg-mh-item.is-done { border-color: #96cbb5; background: #fcfffd; }
    .clg-mh-q { margin: 0 0 10px; font-size: 14.5px; line-height: 1.55; color: #19312b; font-weight: 600; }
    .clg-mh-q span { display: inline-block; margin-right: 6px; padding: 1px 7px; border-radius: 6px; background: #eef3f0; color: #2b5d50; font-size: 11.5px; font-weight: 800; }
    .clg-mh-pills { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
    .clg-mh-pill {
      padding: 8px 6px; border-radius: 9px; border: 1.5px solid #ddd6c5; background: #fdfbf6;
      color: #394d47; font-size: 13px; font-weight: 600; cursor: pointer; text-align: center;
      transition: all .13s ease;
    }
    .clg-mh-pill:hover { border-color: #2f7d67; background: #f2faf6; }
    .clg-mh-pill.is-picked { border-color: #1f6b56; background: #1f6b56; color: #fff; font-weight: 800; }

    /* 底部按钮栏 */
    .clg-foot {
      display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
      margin-top: 20px; padding-top: 14px; border-top: 1px solid #e7e0ce;
    }
    .clg-err { margin: 0; font-size: 13.5px; font-weight: 700; color: #b73b27; }
    .clg-btns { display: flex; align-items: center; gap: 10px; margin-left: auto; }
    .clg-btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 7px;
      min-height: 44px; padding: 0 22px; border-radius: 999px;
      font-size: 14.5px; font-weight: 800; cursor: pointer; transition: transform .13s ease, filter .13s ease;
    }
    .clg-btn:disabled { opacity: .52; cursor: not-allowed; transform: none !important; }
    .clg-btn-ghost { background: #fff; border: 1.5px solid #cfc6b2; color: #364b45; }
    .clg-btn-ghost:hover:not(:disabled) { background: #f5f1e7; }
    .clg-btn-primary {
      border: 1.5px solid #c5881e;
      background: linear-gradient(180deg, #ffe79e 0%, #efc04e 55%, #d99b24 100%);
      color: #2c1e07;
      box-shadow: 0 6px 18px rgba(196, 136, 26, .34), inset 0 1px 0 rgba(255, 255, 255, .82);
    }
    .clg-btn-primary:hover:not(:disabled) { filter: brightness(1.04); transform: translateY(-1px); }
    .clg-btn-jade {
      border: 1.5px solid #165544;
      background: linear-gradient(135deg, #1d6b56 0%, #165041 100%);
      color: #fffaf0;
      box-shadow: 0 8px 20px rgba(22, 80, 65, .28);
    }
    .clg-btn-jade:hover:not(:disabled) { filter: brightness(1.06); transform: translateY(-1px); }

    /* 仪式动画 */
    .clg-sorting {
      text-align: center; padding: 48px 16px;
    }
    .clg-orb {
      width: 96px; height: 96px; margin: 0 auto 20px; border-radius: 50%;
      display: grid; place-items: center; font: 900 36px/1 "Songti SC", "STSong", serif;
      color: #2b1d07;
      background: radial-gradient(circle at 35% 30%, #fff4c6, #e5aa36 68%, #9b6410 100%);
      box-shadow: 0 0 0 12px rgba(233, 184, 72, .18), 0 0 36px rgba(229, 170, 54, .55);
      animation: clgPulse 1.1s ease-in-out infinite alternate;
    }
    @keyframes clgPulse {
      from { transform: scale(.96); box-shadow: 0 0 0 8px rgba(233, 184, 72, .16), 0 0 24px rgba(229, 170, 54, .42); }
      to   { transform: scale(1.06); box-shadow: 0 0 0 18px rgba(233, 184, 72, .25), 0 0 42px rgba(229, 170, 54, .68); }
    }
    .clg-sorting h3 { margin: 0 0 8px; font-size: 21px; color: #163730; }
    .clg-sorting p { margin: 0; font-size: 14px; color: #4d665e; }

    /* Phase 4: 揭榜分宗 */
    .clg-res-grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px;
    }
    .clg-res-card {
      padding: 18px 18px 16px; border-radius: 16px;
      background: #fff; border: 1.5px solid #e1d7c0;
      box-shadow: 0 8px 24px rgba(22, 52, 44, .07);
      display: flex; flex-direction: column; gap: 12px;
    }
    .clg-res-head { display: flex; align-items: center; gap: 12px; }
    .clg-res-seal {
      width: 54px; height: 54px; border-radius: 15px; flex: 0 0 auto;
      display: grid; place-items: center; font: 900 24px/1 "Songti SC", "STSong", serif;
      color: #fff; box-shadow: 0 6px 16px rgba(0, 0, 0, .18);
    }
    .clg-res-meta small { display: block; font-size: 12px; color: #5b6e67; font-weight: 700; }
    .clg-res-meta strong { display: block; font-size: 22px; line-height: 1.2; color: #162e28; margin-top: 2px; }
    .clg-res-score {
      display: inline-block; margin-top: 4px; padding: 2px 9px; border-radius: 999px;
      font-size: 12px; font-weight: 800;
    }
    .clg-effort-box {
      padding: 12px 13px; border-radius: 12px; border: 1px solid #e5d8b7; background: #fdfaf2;
    }
    .clg-effort-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
    .clg-effort-top b { font-size: 13px; color: #7a4f0d; }
    .clg-stars { letter-spacing: 2px; font-size: 13.5px; color: #d68b18; font-weight: 800; }
    .clg-effort-box p { margin: 6px 0 0; font-size: 13px; line-height: 1.62; color: #3c4f49; }
    .clg-ladder { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
    .clg-rung {
      padding: 5px 3px; border-radius: 7px; text-align: center;
      font-size: 11px; font-weight: 700; background: #f2eee4; color: #70807a; border: 1px solid transparent;
    }
    .clg-rung.is-me { color: #fff; font-weight: 900; transform: translateY(-1px); box-shadow: 0 3px 10px rgba(0, 0, 0, .15); }
    .clg-sect-motto {
      padding: 10px 13px; border-radius: 11px; background: #f8f6f0; border-left: 3.5px solid #4b3f9e;
      font-size: 13px; line-height: 1.58; color: #2b403a;
    }
    .clg-sect-motto b { display: block; font-size: 13.5px; color: #162f29; margin-bottom: 2px; }
    .clg-hat-quote {
      margin: 0; padding: 11px 13px; border-radius: 11px;
      background: linear-gradient(135deg, #f3f8f5, #fcf6e7); border: 1px solid #dfd3b5;
      font-size: 13px; line-height: 1.66; color: #273e38;
    }
    .clg-color-bars { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .clg-cbar {
      padding: 6px 6px 5px; border-radius: 8px; background: #f6f4ee; text-align: center;
      font-size: 11.5px; color: #435750;
    }
    .clg-cbar b { display: block; font-size: 13px; }
    .clg-warm-note {
      margin: 14px 0 0; padding: 10px 14px; border-radius: 11px;
      background: #f2f7f4; border: 1px solid #d2e4db;
      font-size: 12.5px; line-height: 1.62; color: #3d5b52; text-align: center;
    }

    @media (max-width: 720px) {
      .clg-root { padding: 10px; align-items: flex-start; }
      .clg-shell { max-height: calc(100vh - 20px); border-radius: 16px; }
      .clg-top { padding: 14px 15px 12px; }
      .clg-brand h2 { font-size: 16px; }
      .clg-stepper { gap: 4px; }
      .clg-step { padding: 4px 5px; font-size: 11px; justify-content: center; }
      .clg-step span { display: none; }
      .clg-body { padding: 16px 15px 18px; }
      .clg-hero h3 { font-size: 20px; }
      .clg-intro-grid, .clg-res-grid { grid-template-columns: 1fr; }
      .clg-qcard { padding: 15px 14px; }
      .clg-qstem { font-size: 15.5px; }
      .clg-mh-pills { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .clg-foot { flex-direction: column; align-items: stretch; }
      .clg-btns { margin-left: 0; flex-direction: column-reverse; align-items: stretch; }
      .clg-btns .clg-btn { width: 100%; padding: 0 16px; white-space: nowrap; font-size: 14px; }
    }
    `;
    document.head.appendChild(style);
  }

  function ensureRoot() {
    injectStyle();
    if (!root) {
      root = document.createElement('div');
      root.className = 'clg-root';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-label', '新生灵根测试与宗门分院');
      root.hidden = true;
      document.body.appendChild(root);
    }
    return root;
  }

  function blockEscape(event) {
    if (!active) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  function open({ backend, pending, onDone }) {
    if (!backend || !pending || !pending.class_id) return Promise.resolve(null);
    const course = BASE_QUESTIONS[pending.course] ? pending.course : 'xjp-economy';
    const courseTitle = COURSE_NAMES[course] || course;
    const baseQs = BASE_QUESTIONS[course] || BASE_QUESTIONS['xjp-economy'];

    return new Promise((resolve) => {
      ensureRoot();
      active = true;
      const prevOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      window.addEventListener('keydown', blockEscape, true);

      let phase = 0; // 0=启幕, 1=先修探底, 2=性格色彩, 3=心境自察, 4=分院动画/揭榜
      let qIdx = 0;
      let lastScreenKey = '';
      const baseAns = new Array(8).fill(-1);
      const colorAns = new Array(6).fill('');
      const mhAns = new Array(6).fill(-1);
      let submitting = false;
      let errMsg = '';
      let finalResult = null;
      let sortingNow = false;

      const STEPS = ['启幕', '先修探底', '性格灵脉', '心境自察', '揭榜分宗'];

      const finish = (res) => {
        active = false;
        window.removeEventListener('keydown', blockEscape, true);
        document.documentElement.style.overflow = prevOverflow;
        root.hidden = true;
        root.innerHTML = '';
        if (typeof onDone === 'function') {
          try { onDone(res); } catch (e) { /* 忽略回调异常 */ }
        }
        resolve(res);
      };

      const render = () => {
        const stepBar = STEPS.map((label, i) => {
          const cls = i < phase ? 'is-done' : i === phase ? 'is-now' : '';
          return `<div class="clg-step ${cls}"><i>${i < phase ? '✓' : i + 1}</i><span>${label}</span></div>`;
        }).join('');

        let inner = '';
        if (phase === 0) {
          inner = `
            <div class="clg-hero">
              <span class="clg-hero-badge">✦ ${esc(courseTitle)} · ${esc(pending.class_name || '')}</span>
              <h3>${esc(pending.name || '新同学')}，欢迎踏上测灵台！</h3>
              <p>这是本门课程开篇的专属「灵根测试与宗门分院仪式」。只需 3—5 分钟，测一测你的课程入门基础、学习性格与近期状态，并由分院帽为你敕封所属宗门。</p>
            </div>
            <div class="clg-intro-grid">
              <div class="clg-intro-card">
                <span class="clg-intro-num">第一关 · 8 题</span>
                <h4>先修探底 · 定灵根</h4>
                <p>8 道浅显课程入门与「修炼场／灵田」精选情境题，测出你的起始灵根等级与本学期建议努力程度，帮你尽早找准发力节奏。</p>
              </div>
              <div class="clg-intro-card">
                <span class="clg-intro-num">第二关 · 6 题</span>
                <h4>性格色彩 · 寻宗脉</h4>
                <p>参考性格色彩四脉测试，结合四大宗门气质与实力均衡，由分院帽为你分配最契合的宗门归属。</p>
              </div>
              <div class="clg-intro-card">
                <span class="clg-intro-num">第三关 · 6 题</span>
                <h4>心境自察 · 护成长</h4>
                <p>6 道近期作息与心境的温和自察题，仅用于任课教师私下了解同学适应情况，绝不公开、不影响灵根与分宗。</p>
              </div>
            </div>
            <div class="clg-intro-foot">
              <span><b>温馨提示：</b>本测试仅在首次登录时进行一次，完成并揭晓分宗后即永久归档，今后登录不再弹出。</span>
              <button type="button" class="clg-btn clg-btn-primary" data-clg-start>✦ 踏上测灵台 · 开始测试</button>
            </div>`;
        } else if (phase === 1) {
          const q = baseQs[qIdx];
          const picked = baseAns[qIdx];
          const doneCnt = baseAns.filter((x) => x >= 0).length;
          const pct = Math.round(((qIdx + 1) / baseQs.length) * 100);
          inner = `
            <div class="clg-qhead">
              <span class="clg-qtag">第一关 · 第 ${qIdx + 1} / ${baseQs.length} 题 · ${esc(q.tag)}</span>
              <div class="clg-qbar" aria-hidden="true"><i style="width:${pct}%"></i></div>
            </div>
            <div class="clg-qcard">
              <p class="clg-qstem">${esc(q.stem)}</p>
              <div class="clg-opts">
                ${q.options.map((opt, idx) => `
                  <button type="button" class="clg-opt${picked === idx ? ' is-picked' : ''}" data-clg-base="${idx}">
                    <span class="clg-opt-key">${'ABCD'[idx]}</span>
                    <span>${esc(opt)}</span>
                  </button>`).join('')}
              </div>
              <p class="clg-qnote">凭第一直觉作答即可，未学过也不用焦虑——本关仅用于了解起点基础（已答 ${doneCnt}/${baseQs.length} 题）。</p>
            </div>
            <div class="clg-foot">
              <p class="clg-err" role="alert">${esc(errMsg)}</p>
              <div class="clg-btns">
                ${qIdx > 0 ? '<button type="button" class="clg-btn clg-btn-ghost" data-clg-prev>← 上一题</button>' : ''}
                <button type="button" class="clg-btn clg-btn-primary" data-clg-next ${picked < 0 ? 'disabled' : ''}>${qIdx + 1 < baseQs.length ? '下一题 →' : '进入第二关：性格灵脉 →'}</button>
              </div>
            </div>`;
        } else if (phase === 2) {
          const q = COLOR_QUESTIONS[qIdx];
          const picked = colorAns[qIdx];
          const doneCnt = colorAns.filter(Boolean).length;
          const pct = Math.round(((qIdx + 1) / COLOR_QUESTIONS.length) * 100);
          inner = `
            <div class="clg-qhead">
              <span class="clg-qtag is-color">第二关 · 第 ${qIdx + 1} / ${COLOR_QUESTIONS.length} 题 · 性格色彩情境</span>
              <div class="clg-qbar" aria-hidden="true"><i style="width:${pct}%"></i></div>
            </div>
            <div class="clg-qcard">
              <p class="clg-qstem">${esc(q.stem)}</p>
              <div class="clg-opts">
                ${q.options.map((opt, idx) => `
                  <button type="button" class="clg-opt${picked === opt.color ? ' is-picked' : ''}" data-clg-color="${esc(opt.color)}">
                    <span class="clg-opt-key">${'ABCD'[idx]}</span>
                    <span>${esc(opt.text)}</span>
                  </button>`).join('')}
              </div>
              <p class="clg-qnote">没有标准答案，请选出最像平时自己的那一项（已答 ${doneCnt}/${COLOR_QUESTIONS.length} 题）。</p>
            </div>
            <div class="clg-foot">
              <p class="clg-err" role="alert">${esc(errMsg)}</p>
              <div class="clg-btns">
                <button type="button" class="clg-btn clg-btn-ghost" data-clg-prev>← 上一题</button>
                <button type="button" class="clg-btn clg-btn-primary" data-clg-next ${!picked ? 'disabled' : ''}>${qIdx + 1 < COLOR_QUESTIONS.length ? '下一题 →' : '进入第三关：心境自察 →'}</button>
              </div>
            </div>`;
        } else if (phase === 3) {
          const doneCnt = mhAns.filter((x) => x >= 0).length;
          inner = `
            <div class="clg-mh-banner">
              <b>第三关 · 近两周心境与适应自察（${doneCnt} / ${MH_QUESTIONS.length}）：</b>
              请回想过去两周的真实感受如实勾选。本部分<b>绝不对任何同学公开，也不会影响你的灵根等级和宗门分配</b>，仅帮助老师了解大家开学初期的适应节奏。
            </div>
            <div class="clg-mh-list">
              ${MH_QUESTIONS.map((q, i) => `
                <div class="clg-mh-item${mhAns[i] >= 0 ? ' is-done' : ''}">
                  <p class="clg-mh-q"><span>${i + 1} · ${esc(q.dim)}</span>${esc(q.stem)}</p>
                  <div class="clg-mh-pills">
                    ${MH_OPTIONS.map((o) => `
                      <button type="button" class="clg-mh-pill${mhAns[i] === o.val ? ' is-picked' : ''}" data-clg-mh="${i}:${o.val}">${esc(o.label)}</button>
                    `).join('')}
                  </div>
                </div>`).join('')}
            </div>
            <div class="clg-foot">
              <p class="clg-err" role="alert">${esc(errMsg)}</p>
              <div class="clg-btns">
                <button type="button" class="clg-btn clg-btn-ghost" data-clg-prev ${submitting ? 'disabled' : ''}>← 返回修改</button>
                <button type="button" class="clg-btn clg-btn-primary" data-clg-submit ${submitting || doneCnt < MH_QUESTIONS.length ? 'disabled' : ''}>${submitting ? '正在感应灵脉与分宗……' : '✦ 灵脉归位 · 启动分院帽敕封'}</button>
              </div>
            </div>`;
        } else if (phase === 4 && sortingNow) {
          inner = `
            <div class="clg-sorting">
              <div class="clg-orb" aria-hidden="true">灵</div>
              <h3>分院帽正在感应你的灵根脉象与四宗气象……</h3>
              <p>正在综合你的先修根骨、性格四脉与四大宗门当前实力进行分院敕封，请稍候片刻。</p>
            </div>`;
        } else if (phase === 4 && finalResult) {
          const tier = TIERS[Math.max(0, Math.min(4, Number(finalResult.lg_tier) || 0))] || TIERS[0];
          const sect = SECTS_META[finalResult.assigned_sect] || SECTS_META.fengxia;
          const col = COLORS[finalResult.color_primary] || COLORS.red;
          const cs = finalResult.color_scores || {};
          const starsTxt = '★'.repeat(tier.stars) + '☆'.repeat(5 - tier.stars);
          inner = `
            <div class="clg-res-grid">
              <section class="clg-res-card" style="border-color:${tier.border};">
                <div class="clg-res-head">
                  <div class="clg-res-seal" style="background:${tier.color};">${tier.tier === 4 ? '天' : tier.tier === 3 ? '上' : tier.tier === 2 ? '中' : tier.tier === 1 ? '下' : '伪'}</div>
                  <div class="clg-res-meta">
                    <small>${esc(finalResult.name || pending.name || '')} · 起始灵根鉴评</small>
                    <strong style="color:${tier.color};">${esc(finalResult.lg_name || tier.name)}</strong>
                    <span class="clg-res-score" style="background:${tier.bg};color:${tier.color};">先修探底 ${Number(finalResult.base_correct) || 0} / ${Number(finalResult.base_total) || 8} 题 · ${Number(finalResult.base_score) || 0} 分</span>
                  </div>
                </div>
                <div class="clg-ladder" aria-label="灵根五品阶梯">
                  ${TIERS.map((t) => `<span class="clg-rung${t.tier === tier.tier ? ' is-me' : ''}"${t.tier === tier.tier ? ` style="background:${t.color};"` : ''}>${esc(t.short)}</span>`).join('')}
                </div>
                <div class="clg-effort-box">
                  <div class="clg-effort-top">
                    <b>本门课程建议努力程度：${esc(tier.effortTag)}</b>
                    <span class="clg-stars" aria-label="努力度 ${tier.stars} 星">${starsTxt}</span>
                  </div>
                  <p>${esc(tier.advice)}</p>
                </div>
              </section>
              <section class="clg-res-card" style="border-color:${sect.color}55;">
                <div class="clg-res-head">
                  <div class="clg-res-seal" style="background:${sect.color};">${esc(sect.mark)}</div>
                  <div class="clg-res-meta">
                    <small>分院帽敕封归属宗门</small>
                    <strong style="color:${sect.color};">${esc(sect.name)}</strong>
                    <span class="clg-res-score" style="background:${col.soft};color:${col.color};">主导灵脉：${esc(col.name)} · ${esc(col.trait)}</span>
                  </div>
                </div>
                <div class="clg-sect-motto" style="border-left-color:${sect.color};">
                  <b>宗训：「${esc(sect.motto)}」——《${esc(sect.source)}》</b>
                  <span>宗风：${esc(sect.way)}</span>
                </div>
                <p class="clg-hat-quote">🎩 <b>分院帽判词：</b>${esc(finalResult.sort_reason || '')}</p>
                <div class="clg-color-bars">
                  ${['red', 'blue', 'green', 'yellow'].map((ck) => {
                    const cm = COLORS[ck];
                    return `<div class="clg-cbar"><b style="color:${cm.color};">${Number(cs[ck]) || 0}</b><span>${esc(cm.name.slice(0, 3))}</span></div>`;
                  }).join('')}
                </div>
              </section>
            </div>
            <p class="clg-warm-note">🌱 新学期无论起点如何，只要稳扎稳打都会大有收获；若在学习节奏或心情调适上需要帮助，随时欢迎课后或私下找任课老师聊聊。</p>
            <div class="clg-foot" style="justify-content:center;">
              <button type="button" class="clg-btn clg-btn-jade" data-clg-done>✦ 拜入「${esc(sect.name)}」· 开启本学期修炼 →</button>
            </div>`;
        }

        const prevBody = root.querySelector('.clg-body');
        const prevScroll = prevBody ? prevBody.scrollTop : 0;
        const screenKey = `${phase}:${qIdx}:${sortingNow ? 1 : 0}`;
        root.innerHTML = `
          <div class="clg-shell">
            <header class="clg-top">
              <div class="clg-top-row">
                <div class="clg-brand">
                  <div class="clg-crest" aria-hidden="true">灵</div>
                  <div>
                    <h2>测灵台 · 入学灵根测试与宗门分院</h2>
                    <p>${esc(courseTitle)} · ${esc(pending.class_name || '')}${pending.name ? ` · ${esc(pending.name)}` : ''}</p>
                  </div>
                </div>
                <span class="clg-lock-pill">🔒 首次登录必做 · 完成后不再出现</span>
              </div>
              <div class="clg-stepper">${stepBar}</div>
            </header>
            <div class="clg-body">${inner}</div>
          </div>`;
        root.hidden = false;
        const body = root.querySelector('.clg-body');
        if (body) {
          body.scrollTop = screenKey !== lastScreenKey ? 0 : prevScroll;
        }
        lastScreenKey = screenKey;
      };

      const submitTest = async () => {
        if (submitting) return;
        if (baseAns.some((x) => x < 0)) { errMsg = '第一关尚有未作答题目。'; render(); return; }
        if (colorAns.some((x) => !x)) { errMsg = '第二关尚有未作答题目。'; render(); return; }
        if (mhAns.some((x) => x < 0)) { errMsg = '请完成全部 6 道心境自察题后再提交。'; render(); return; }
        errMsg = '';
        submitting = true;
        render();
        try {
          await backend.ensureAnonymous();
          let res = await backend.rpc('ck_lgtest_submit', {
            p_class: Number(pending.class_id) || pending.class_id,
            p_sid: pending.sid || null,
            p_payload: {
              base_answers: baseAns,
              color_answers: colorAns,
              mh_answers: mhAns,
            },
          });
          if (Array.isArray(res)) res = res[0];
          if (!res || res.status !== 'ok') {
            submitting = false;
            errMsg = (res && res.message) || (res && res.status === 'disabled' ? '老师已暂时关闭本班灵根测试。' : '提交没有成功，请检查网络后重试。');
            if (res && res.status === 'disabled') { finish(null); return; }
            render();
            return;
          }
          finalResult = res;
          submitting = false;
          phase = 4;
          if (reducedMotion()) {
            sortingNow = false;
            render();
          } else {
            sortingNow = true;
            render();
            setTimeout(() => {
              if (!active) return;
              sortingNow = false;
              render();
            }, 900);
          }
        } catch (err) {
          console.error('[灵根测试]', err);
          submitting = false;
          errMsg = '网络开小差了，请再点一次「启动分院帽敕封」。';
          render();
        }
      };

      const onClick = (event) => {
        if (!active) return;
        const t = event.target;
        if (t.closest('[data-clg-start]')) {
          phase = 1; qIdx = 0; errMsg = ''; render(); return;
        }
        const bBtn = t.closest('[data-clg-base]');
        if (bBtn) {
          baseAns[qIdx] = Number(bBtn.dataset.clgBase);
          errMsg = '';
          render();
          return;
        }
        const cBtn = t.closest('[data-clg-color]');
        if (cBtn) {
          colorAns[qIdx] = String(cBtn.dataset.clgColor || '');
          errMsg = '';
          render();
          return;
        }
        const mBtn = t.closest('[data-clg-mh]');
        if (mBtn) {
          const [idxStr, valStr] = String(mBtn.dataset.clgMh || '').split(':');
          mhAns[Number(idxStr)] = Number(valStr);
          errMsg = '';
          render();
          return;
        }
        if (t.closest('[data-clg-prev]')) {
          errMsg = '';
          if (phase === 1 && qIdx > 0) qIdx -= 1;
          else if (phase === 2 && qIdx > 0) qIdx -= 1;
          else if (phase === 2 && qIdx === 0) { phase = 1; qIdx = baseQs.length - 1; }
          else if (phase === 3) { phase = 2; qIdx = COLOR_QUESTIONS.length - 1; }
          render();
          return;
        }
        if (t.closest('[data-clg-next]')) {
          errMsg = '';
          if (phase === 1) {
            if (baseAns[qIdx] < 0) { errMsg = '请先选择一项再继续。'; render(); return; }
            if (qIdx + 1 < baseQs.length) qIdx += 1;
            else { phase = 2; qIdx = 0; }
            render();
            return;
          }
          if (phase === 2) {
            if (!colorAns[qIdx]) { errMsg = '请先选择一项再继续。'; render(); return; }
            if (qIdx + 1 < COLOR_QUESTIONS.length) qIdx += 1;
            else { phase = 3; qIdx = 0; }
            render();
            return;
          }
        }
        if (t.closest('[data-clg-submit]')) {
          submitTest();
          return;
        }
        if (t.closest('[data-clg-done]')) {
          root.removeEventListener('click', onClick);
          finish(finalResult);
        }
      };

      root.addEventListener('click', onClick);
      render();
    });
  }

  // 依次完成 hub.linggen_pending 中全部待测班级（通常为 1 个）
  let pendingPromise = null;
  async function requirePending(hub, backend) {
    const list = (hub && Array.isArray(hub.linggen_pending)) ? hub.linggen_pending.filter((x) => x && x.class_id) : [];
    if (!list.length || !backend) return [];
    if (pendingPromise) return pendingPromise;
    pendingPromise = (async () => {
      const results = [];
      try {
        for (const item of list) {
          const res = await open({
            backend,
            pending: {
              class_id: item.class_id,
              course: item.course,
              class_name: item.class_name,
              sid: item.sid || hub.sid,
              name: item.name || hub.name,
            },
          });
          if (res) results.push(res);
        }
      } finally {
        pendingPromise = null;
      }
      return results;
    })();
    return pendingPromise;
  }

  window.ClassLinggenTest = {
    open,
    requirePending,
    isOpen: () => active,
    TIERS,
    COLORS,
    SECTS_META,
    BASE_QUESTIONS,
    COLOR_QUESTIONS,
    MH_QUESTIONS,
    MH_OPTIONS,
  };
})();
