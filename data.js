/* ==========================================================================
 *  MY ARCHIVE · 文件夹式个人作品集 · 内容配置
 * --------------------------------------------------------------------------
 *  数据来源：张欣瑜-简历.pdf、张欣瑜产品作品集.pdf
 *  整理原则：保留原始信息、合并重复、精炼冗长表述；材料未提供的字段统一用
 *           「【待补充】」标注，不作虚构。
 *
 *  只需修改本文件即可替换全部内容，无需改动 HTML / CSS / JS。
 *
 *  条目( item )通用结构：
 *    type   类型标识（PROFILE / EDU / EXP / SKILL / PROJECT / HONOR / CONTACT）
 *    title  卡片标题
 *    meta   副标题（可选）
 *    cover  渐变封面 { from, to, icon }（可选）
 *    fields 字段数组 [{ k:"字段名", v:"值" 或 ["多行值"] }]
 *    tags   标签数组（可选）
 *    link   { url, label, note }（可选；url 为空时显示 note 占位）
 * ========================================================================== */

const TD = "【待补充】"; // 统一占位符：材料未提供时使用

window.ARCHIVE = {
  /* 站点与首页文案 */
  site: {
    brandMark: "ZHANG XINYU · ARCHIVE",
    partLabel: "PROFILE 2026",
    homeTitle: "The Archive",
    homeSubtitle: "张欣瑜的个人档案 · 设计 / 数据 / AI 应用",
    credit: "ZHANG XINYU · SICHUAN UNIVERSITY",
    hint: "点击文件夹上的索引标签，打开对应的收藏"
  },

  /* 文件夹列表：每个文件夹对应一个真实资料板块 */
  folders: [
    /* ---------- 01 关于我 ---------- */
    {
      id: "about",
      index: "01",
      title: "关于我",
      subtitle: "profile & contact",
      en: "ABOUT",
      folder: "#f6d7dd",
      tab: "#f0c4cf",
      accent: "#c2185b",
      sticky: "#ffe9a8",
      note: "关于我",
      count: 2,
      _aboutRev: 3,
      clips: ["📎", "🍒"],
      items: [
        {
          type: "PROFILE",
          title: "张欣瑜",
          meta: "四川大学 · 档案学 · 2024 级在读",
          image: "assets/about/profile-id-card.png",
          cover: { from: "#F3A6BC", to: "#FBD9E2", icon: "🌷" },
          fields: [
            { k: "标语", v: "连接设计、数据与 AI，做能落地的产品。" },
            {
              k: "自我介绍",
              v: "公共管理学院档案学学生，意向产品经理。具备信息检索、信息分析与数据库基础，有新媒体设计与运营经历；关注大模型应用，掌握提示词工程与 Agent 流程编排，希望用产品视角连通设计与技术落地。"
            },
            { k: "所在地", v: "四川 · 成都" },
            { k: "当前状态", v: "2024 级在读 · 求职方向：产品经理" },
            {
              k: "概况",
              v: ["GPA 3.79 / 4.0", "综测排名 8 / 245", "实习累计成交额 6 万+"]
            }
          ],
          tags: ["信息检索", "信息分析", "需求分析", "视觉设计", "内容运营", "AI 应用"]
        },
        {
          type: "CONTACT",
          title: "联系方式",
          meta: "欢迎交流产品、设计与 AI 应用",
          fields: [
            { k: "邮箱", v: "2014930416@qq.com" },
            { k: "电话", v: "19508152441" }
          ],
          qr: "assets/about/wechat-qr.jpg"
        }
      ]
    },

    /* ---------- 02 课程作业 ---------- */
    {
      id: "education",
      index: "02",
      title: "课程作业",
      subtitle: "coursework",
      en: "COURSEWORK",
      folder: "#dce9f7",
      tab: "#c4d9f0",
      accent: "#2f6fb0",
      sticky: "#fff2b8",
      note: "课程作业",
      count: 4,
      _courseRev: 3,
      clips: ["📌", "🌿"],
      items: [
        {
          type: "COURSE · 3 份作业",
          title: "信息组织与信息检索",
          meta: "2026–2027 学年第一学期 · 指导教师 张晓娟",
          cover: { from: "#9CC1EC", to: "#DCEAF9", icon: "🔍" },
          fields: [
            { k: "课程简介", v: "围绕信息的组织、描述、检索与智能化处理展开，把课堂理论落到可运行的数据与模型上。作业覆盖客户购买行为的探索性分析与二分类建模、当当网图书榜单的静态网页抓取，以及基于卷积神经网络的天气图像识别，从数据采集、整理到内容检索与智能分析形成完整链条。" },
            { k: "作业数量", v: "3 份实验报告" }
          ],
          tags: ["信息组织", "信息检索", "网页抓取", "数据分析", "深度学习"],
          files: [
            { title: "客户购买行为分析与二分类建模", date: "2026.10.19", desc: "IQR 异常值清洗、MinMax 归一化对照，多算法二分类评估", page: "assets/courses/info-retrieval-01.html" },
            { title: "当当网静态网页抓取", date: "2026.10.21", desc: "基于 requests + BeautifulSoup 抓取图书畅销榜的 title 与 text", page: "assets/courses/info-retrieval-02.html" },
            { title: "CNN 天气图像识别", date: "2026.12.01", desc: "PyTorch 搭建卷积网络，识别多云 / 雨天 / 晴天 / 日出四类天气", page: "assets/courses/info-retrieval-05.html" }
          ]
        },
        {
          type: "COURSE · 2 份作业",
          title: "信息分析",
          meta: "2025–2026 学年第二学期 · 指导教师 张晓娟",
          cover: { from: "#BFE3D2", to: "#E7F5EE", icon: "📊" },
          fields: [
            { k: "课程简介", v: "聚焦文本数据的统计建模与主题挖掘，把分析方法和实际议题结合。课程论文以微博热搜榜为样本做公众舆论情感分析；实验报告用 TF-IDF 与 LDA 主题模型做文本特征提取与多分类对比，训练从数据清洗到结论解读的完整分析能力。" },
            { k: "作业数量", v: "2 份（课程论文 + 实验报告）" }
          ],
          tags: ["文本挖掘", "情感分析", "LDA 主题模型", "机器学习"],
          files: [
            { title: "微博热搜话题的公众舆论情感分析", date: "2026.07.04", desc: "50 条热搜样本，分词、词频、SnowNLP 情感分析与 LDA 主题聚类", page: "assets/courses/info-analysis-weibo.html" },
            { title: "LDA 主题模型与文本分类", date: "2026.06.17", desc: "TF-IDF 特征、困惑度与一致性确定主题数，多分类方法与混淆矩阵评估", page: "assets/courses/info-analysis-lda.html" }
          ]
        },
        {
          type: "COURSE · 3 份作业",
          title: "社会调查 · 拼豆疗愈研究",
          meta: "调研报告 · 2026 学年",
          cover: { from: "#F3C9D6", to: "#FCE8EE", icon: "🧩" },
          fields: [
            { k: "课程简介", v: "以大学生「拼豆疗愈」行为为研究对象，完成一组从问卷设计、数据分析到结论提炼的完整社会调查。58 份有效问卷，结合信效度检验、因子分析与回归分析，揭示沉浸—心流—成就感的情绪调节机制。" },
            { k: "作业数量", v: "3 份（报告 + 逐题分析 + 总体分析）" }
          ],
          tags: ["问卷调研", "SPSS", "信效度检验", "因子分析", "情绪调节"],
          files: [
            { title: "拼豆疗愈行为对情绪调节效果的影响研究", date: "2026.06", desc: "完整调研报告：背景、文献综述、变量界定、假设与数据分析", page: "assets/courses/survey-report.html" },
            { title: "量表信效度检验", date: "2026.06", desc: "因子载荷 0.94–0.98、KMO 0.925、方差解释率 93.65%", page: "assets/courses/survey-item-analysis.html" },
            { title: "情绪调节机制与建议", date: "2026.06", desc: "核心发现、总结结论与产品服务优化建议", page: "assets/courses/survey-overall.html" }
          ]
        },
        {
          type: "COURSE · 2 份作业",
          title: "社会调查 · 红色记忆传承",
          meta: "调研报告 · 2025–2026 学年",
          cover: { from: "#F2C7B8", to: "#FBE6DC", icon: "🏛️" },
          fields: [
            { k: "课程简介", v: "围绕红色文化传承主题开展调研实践。一份梳理四川大学三校区红色资源与典型人物、分析传承现状并提出阵地建设建议；另一份从话语建构、实践具身、认同生成三层设计基层红色精神传导的调研提纲与访谈方案。" },
            { k: "作业数量", v: "2 份（调研报告 + 调研提纲）" }
          ],
          tags: ["红色文化", "校园调研", "访谈提纲", "文化传承"],
          files: [
            { title: "四川大学红色记忆传承调研报告", date: "2026.05", desc: "三校区红色资源、典型人物、传承现状分析与建设建议", page: "assets/courses/survey-red-memory.html" },
            { title: "基层红色精神传导机制", date: "2025.11", desc: "话语建构 / 实践具身 / 认同生成三层框架与深度访谈提纲", page: "assets/courses/survey-outline.html" }
          ]
        }
      ]
    },

    /* ---------- 03 实践经历 ---------- */
    {
      id: "experience",
      index: "03",
      title: "实践经历",
      subtitle: "internship & campus",
      en: "EXPERIENCE",
      folder: "#e7f0dc",
      tab: "#d3e3bd",
      accent: "#5c8a3c",
      sticky: "#ffe9a8",
      note: "实践经历",
      count: 5,
      _expRev: 5,
      clips: ["🧷", "🍃"],
      items: [
        {
          type: "EXP · 实习",
          title: "成都美尔贝公司",
          meta: "新媒体运营 · 2026.06 – 2026.09",
          cover: { from: "#8FD3C7", to: "#DFF3EE", icon: "📱" },
          fields: [
            { k: "时间", v: "2026.06 – 2026.09" },
            { k: "单位", v: "成都美尔贝公司" },
            { k: "角色", v: "新媒体运营" },
            {
              k: "职责与成果",
              v: [
                "负责素人达人账号全链路运营：完成内容规划、脚本产出、达人沟通、排期发布、竞品对标分析与数据监测，持续迭代内容方向；产出 18 条浏览破万视频，涨粉破千，并沉淀可复用投流 SOP。",
                "承接医生 KOS账号运营，以用户转化为目标设计内容方案，优化获客工具实现客资转化，累计成交额超 6 万，积累用户需求挖掘、转化链路复盘经验。"
              ]
            },
            { k: "数据亮点", v: "18 条浏览破万视频 · 涨粉破千 · 累计成交额超 6 万" }
          ],
          tags: ["内容运营", "达人合作", "数据监测", "获客转化"]
        },
        {
          type: "EXP · 校园",
          title: "学院学生会",
          meta: "调研服务部干事 · 2024.09 – 2025.06",
          cover: { from: "#A8C8EC", to: "#E6F1FB", icon: "📋" },
          fields: [
            { k: "时间", v: "2024.09 – 2025.06" },
            { k: "组织", v: "学院学生会 · 调研服务部" },
            { k: "角色", v: "干事" },
            {
              k: "职责与成果",
              v: [
                "统筹校园活动项目策划，完成需求调研、方案设计、宣传落地，累计策划 6 项校园活动，覆盖用户 500 余人；",
                "持续收集反馈优化活动流程，锻炼用户洞察、项目策划与多方沟通能力，获评学院团委学生会「先进个人」。"
              ]
            },
            { k: "数据亮点", v: "6 项校园活动 · 覆盖 500 余人 · 获评「先进个人」" }
          ],
          tags: ["需求调研", "活动策划", "宣传落地", "用户洞察"]
        },
        {
          type: "EXP · 校园",
          title: "新媒体中心",
          meta: "设计部部长 · 2025.09 – 至今",
          cover: { from: "#F3B7CF", to: "#FCE4EF", icon: "🎨" },
          fields: [
            { k: "时间", v: "2025.09 – 至今" },
            { k: "组织", v: "新媒体中心 · 设计部" },
            { k: "角色", v: "部长" },
            {
              k: "职责与成果",
              v: [
                "统筹设计部需求排期、分工与交付标准，对接多方需求，把控物料输出质量；",
                "结合活动目标推进视觉方案策划，协调资源推进落地，沉淀规范、提升团队产出效率。"
              ]
            },
            { k: "数据亮点", v: "统筹需求排期与交付标准 · 沉淀规范提升团队效率" }
          ],
          tags: ["视觉设计", "需求排期", "团队管理", "物料把控"]
        },
        {
          type: "EXP · 校园",
          title: "兰台研习社",
          meta: "副社长 · 2025.09 – 至今",
          cover: { from: "#D6C4F0", to: "#F1E7FB", icon: "📚" },
          fields: [
            { k: "时间", v: "2025.09 – 至今" },
            { k: "组织", v: "兰台研习社" },
            { k: "角色", v: "副社长" },
            {
              k: "职责与成果",
              v: [
                "组织学院师生学术交流活动，负责活动新闻稿统筹与宣发，把控内容输出，锻炼组织沟通、活动策划与内容输出能力。"
              ]
            },
            { k: "数据亮点", v: "组织师生学术交流 · 负责新闻稿统筹与宣发" }
          ],
          tags: ["学术交流", "新闻宣发", "内容统筹"]
        },
        {
          type: "EXP · 项目",
          title: "省级大创项目",
          meta: "第二排位核心成员",
          cover: { from: "#F6D89A", to: "#FDF0CF", icon: "📊" },
          fields: [
            { k: "项目", v: "省级大创项目" },
            { k: "角色", v: "第二排位核心成员" },
            {
              k: "职责与成果",
              v: [
                "基于回收问卷与文本材料，使用 SPSS、Python 开展数据清洗、描述统计、信效度检验与相关性分析，挖掘数据特征，为项目结论提供数据支撑，熟悉调研流程与定性定量分析思路。"
              ]
            },
            { k: "数据亮点", v: "SPSS / Python 数据清洗与统计分析 · 省级立项" }
          ],
          tags: ["SPSS", "Python", "数据清洗", "信效度检验", "相关性分析"]
        }
      ]
    },

    /* ---------- 04 技能特长 ---------- */
    {
      id: "skills",
      index: "04",
      title: "技能特长",
      subtitle: "skills & toolkit",
      en: "SKILLS",
      folder: "#e6dff3",
      tab: "#d3c8ea",
      accent: "#6f4fb0",
      sticky: "#f3e4ff",
      note: "技能特长",
      count: 6,
      _skillRev: 10,
      clips: ["📎", "✦"],
      items: [
        {
          type: "PORTFOLIO · 视觉",
          title: "海报设计",
          meta: "视觉传达与版式表达",
          cover: { from: "#D9C7F0", to: "#EFE6FA", icon: "🖼️" },
          fields: [
            { k: "简介", v: "围绕活动主题、品牌调性与信息层级做视觉表达，从需求理解到版式落地完成海报设计。" },
            { k: "常用工具", v: "Photoshop / Canva / Figma" }
          ],
          tags: ["主题海报", "版式设计", "视觉传达"],
          works: [
            { name: "春日青柠 · 人像拼贴海报", src: "assets/skills/poster-01-layering.png" },
            { name: "拾叶成画 · 共植心间活动海报", src: "assets/skills/poster-02-leaves.png" },
            { name: "盛夏践初心 · 暑期实践成果报告会海报", src: "assets/skills/poster-03-summer.png" },
            { name: "第二届「明远杯」公共管理案例分析大赛海报", src: "assets/skills/poster-04-case.jpg" },
            { name: "「荧」燃夜色 · 荧光夜跑竞标书海报", src: "assets/skills/poster-05-night.jpg" }
          ]
        },
        {
          type: "PORTFOLIO · 视觉",
          title: "物料设计",
          meta: "品牌与运营物料制作",
          cover: { from: "#F5C9D8", to: "#FCE6EE", icon: "🎁" },
          fields: [
            { k: "简介", v: "面向活动与运营场景制作系列物料，统一视觉规范，兼顾实用性与识别度。" },
            { k: "常用工具", v: "Photoshop / Canva / Figma" }
          ],
          tags: ["运营物料", "品牌视觉", "系列化设计"],
          works: [
            { name: "杏遇公管·新程序章 迎新主题物料", src: "assets/skills/material-01-xingyu-banner.jpg" },
            { name: "你好，新同学 迎新海报物料", src: "assets/skills/material-02-welcome-poster.jpg" },
            { name: "公心问道·研思致远 迎新氛围物料", src: "assets/skills/material-03-panda-standee.jpg" },
            { name: "你好！新同学 迎新拍照框", src: "assets/skills/material-04-photo-frame.jpg" },
            { name: "新媒体中心成员工作证", src: "assets/skills/material-05-name-tag.jpg" },
            { name: "公共管理学院团委学生会 工作证", src: "assets/skills/material-06-work-id.png" },
            { name: "百廿风华·萃文启新 25周年拍照框", src: "assets/skills/material-07-anniversary-frame.jpg" },
            { name: "四川大学130周年·我爱公管 迎新晚会拍照框", src: "assets/skills/material-08-gala-frame.jpg" },
            { name: "话尚成蝶·主持人大赛 宣传物料", src: "assets/skills/material-09-host-contest.jpg" },
            { name: "一缕光影·定格校园与青春 院庆文创设计参赛物料", src: "assets/skills/material-10-campus-creative.png" }
          ]
        },
        {
          type: "PORTFOLIO · 内容",
          title: "公众号推文",
          meta: "内容策划与图文排版",
          cover: { from: "#DCEBD8", to: "#EDF6EA", icon: "📱" },
          fields: [
            { k: "简介", v: "参与公众号推文的图片拍摄、视觉设计与图文排版，覆盖节日创意、迎新攻略与校园纪实等主题。" },
            { k: "工作内容", v: ["图片拍摄 / 视觉素材", "图文排版 / 版式设计", "封面与配图制作"] }
          ],
          tags: ["图文排版", "内容运营", "视觉设计"],
          works: [
            { name: "今日如昨——重走我们的童年时光", link: "https://mp.weixin.qq.com/s/W7qxsw2v8G9BiHKu-sk93Q" },
            { name: "迎新季｜沉浸式解锁！你的江安商业街漫游攻略", link: "https://mp.weixin.qq.com/s/r7_uHQ6M38QRwYXGvam_4w" },
            { name: "迎新季｜报到不迷路！江安校区可交互导览地图上线啦～", link: "https://mp.weixin.qq.com/s/YETRzpW0mAHelvb9HBW5Dg" },
            { name: "赛博打孔器 | 拾起川大的秋日画片", link: "https://mp.weixin.qq.com/s/1DopetOtET5ToV4LkhfGlg" }
          ]
        },
        {
          type: "PORTFOLIO · 影像",
          title: "视频剪辑",
          meta: "动态影像与叙事节奏",
          cover: { from: "#BFD8F0", to: "#E4F0FB", icon: "🎬" },
          fields: [
            { k: "简介", v: "负责素材整理、镜头组接、字幕包装与配乐，用剪辑节奏讲清内容重点。" },
            { k: "常用工具", v: "Premiere Pro / 剪映" }
          ],
          tags: ["镜头组接", "字幕包装", "节奏叙事"],
          works: [
            { name: "恋姐不是问题 · TWICE Sana 剪辑", kind: "video", cover: "assets/skills/video-cover-lianjie.png", link: "https://www.xiaohongshu.com/discovery/item/698c3cca000000000c035a45?source=webshare&xhsshare=pc_web&xsec_token=ABtP6Hr7Kh2mdJcEr_lf8xlQ5hL4vFhzuDhN7shqAll9U=&xsec_source=pc_share" },
            { name: "毫无争议的地表最强樱花line", kind: "video", cover: "assets/skills/video-cover-sakura.png", link: "https://www.xiaohongshu.com/discovery/item/69aa7f940000000022032abf?source=webshare&xhsshare=pc_web&xsec_token=ABHEVvCSHGzkuM60FglmOy2vUBZKFL3BLDHj555bt_w0c=&xsec_source=pc_share" },
            { name: "tell me~", kind: "video", cover: "assets/skills/video-cover-tellme.png", link: "https://www.xiaohongshu.com/discovery/item/69a137a1000000002202dbe0?source=webshare&xhsshare=pc_web&xsec_token=ABKQ3_ExHUYVJ1UK00rbCkChu3NtXOHigpNjdKZgdqZN4=&xsec_source=pc_share" },
            { name: "金发南永远的神", kind: "video", cover: "assets/skills/video-cover-blonde.png", link: "https://www.xiaohongshu.com/discovery/item/699bebfb000000000a030c23?source=webshare&xhsshare=pc_web&xsec_token=ABJ6O8Dh4ozVB7-zlmIriGvlP4qKe_AmMhnnuVoffKRxI=&xsec_source=pc_share" }
          ]
        },
        {
          type: "PORTFOLIO · 手绘",
          title: "绘画",
          meta: "手绘与板绘表达",
          cover: { from: "#F7DCC0", to: "#FDEFDF", icon: "🎨" },
          fields: [
            { k: "简介", v: "以手绘与板绘进行形象塑造和创意表达，为设计工作积累造型与色彩基础。" },
            { k: "常用工具", v: "手绘 / 板绘 / Procreate" }
          ],
          tags: ["插画", "板绘", "创意表达"],
          works: [
            { name: "角色头部结构 · 板绘与上色练习", src: "assets/skills/drawing-01-character-study.jpg" },
            { name: "素描静物 · 眼睛刻画练习", src: "assets/skills/drawing-02-sketch.jpg" },
            { name: "人物速写 · 头像与 Q 版练习", src: "assets/skills/drawing-03-portrait.jpg" },
            { name: "暑期实践 · 活动板报手绘", src: "assets/skills/drawing-04-blackboard.jpg" }
          ]
        },
        {
          type: "SKILL · 综合",
          title: "综合技能",
          meta: "数据 / AI 应用 / 协作 / 证书",
          cover: { from: "#CDE9D8", to: "#E8F5EE", icon: "🛠️" },
          fields: [
            { k: "数据处理与技术认知", v: ["MySQL / Python / SPSS", "数据清洗 / 描述统计、信效度 / 相关性分析、大语言模型原理"] },
            { k: "AI 应用开发", v: ["Prompt 提示词工程 / RAG / Agent", "LangGraph / ReAct Agent / vibecoding"] },
            { k: "办公与项目协作", v: ["Word / Excel / PPT、PRD 撰写", "数据复盘 / 汇报输出、项目进度管理、竞品调研"] },
            { k: "持有证书", v: "大学英语四级、大学英语六级、计算机考试二级" }
          ],
          tags: ["Python", "AI Agent", "SPSS", "办公协作"]
        }
      ]
    },

    /* ---------- 05 项目作品 ---------- */
    {
      id: "works",
      index: "05",
      title: "项目作品",
      subtitle: "selected works",
      en: "WORKS",
      folder: "#f3e6d2",
      tab: "#e8d3b3",
      accent: "#a9762f",
      sticky: "#fff0c2",
      note: "项目作品",
      count: 4,
      _worksRev: 4,
      clips: ["📎", "🍒"],
      items: [
        {
          type: "PROJECT · 案例展示",
          title: "小红书AI小工具搭建",
          meta: "独立产品人 · 定义 / 设计 / 开发 / 上架",
          cover: { from: "#6fb99a", to: "#f4c2d7", icon: "✦" },
          page: "https://918-05.github.io/ascii-sticker/",
          fields: [
            { k: "名称", v: "ASCII 贴纸生成器 · 小红书官方小工具" },
            { k: "角色", v: "独立产品人，定义 / 设计 / 开发 / 上架全流程" },
            { k: "平台", v: "小红书创服 · App 内嵌 H5 容器" },
            { k: "周期", v: "2026.11 至今，首周内完成上架" },
            { k: "技术 / 工具", v: ["Canvas 离屏渲染", "localStorage / 容器 Storage 双写", "兼容性降级"] },
            {
              k: "职责",
              v: [
                "图片模式亮度矩阵采样 → 字符栅格映射，文字模式多行 slogan 贴纸",
                "修复导出与预览不一致的 P0 问题，新增清晰度倍率与 6 种字符风格",
                "按官方容器规范完成 6 项整改，审计 0 warning 后打包上架"
              ]
            },
            { k: "成果", v: ["上线两周累计使用 500+（平台自然流量）", "13 个功能迭代版本，10+ 轮视觉原型"] },
            { k: "标签", v: "小工具 / AI 应用 / 独立产品" }
          ],
          tags: ["小红书小工具", "H5", "独立产品", "从0到1"]
        },
        {
          type: "PROJECT · 案例展示",
          title: "AI模拟面试小程序制作",
          meta: "独立负责 · 需求 / PRD / 原型 / 开发闭环",
          cover: { from: "#2F6A5E", to: "#7aa99a", icon: "◉" },
          page: "https://918-05.github.io/mock-interview/",
          fields: [
            { k: "名称", v: "面练 · AI 模拟面试产品" },
            { k: "角色", v: "从 0 到 1 独立完成，覆盖调研、PRD、原型、开发决策到上线验证" },
            { k: "核心定位", v: "让用户按自己的 JD 练面试，而不是刷一套固定题库" },
            { k: "技术 / 工具", v: ["小程序 MVP", "Web 版", "外接大模型", "语音 / 文件解析", "云开发"] },
            {
              k: "职责",
              v: [
                "以 JD 与简历为输入，动态生成岗位画像、题目、追问与逐题复盘",
                "模型与文件解析能力外接不自建，把数据不用于训练、境内节点、调用前脱敏作为硬条件",
                "产出需求分析、竞品分析、PRD、高保真原型、8 项开发决策等完整过程文档"
              ]
            },
            { k: "成果", v: ["Web 版已上线，小程序端完成核心 MVP", "18 张数据表、23 个埋点事件，基础报告免费 / 进阶单次付费"] },
            { k: "标签", v: "AI 应用 / 小程序 / 产品全流程" }
          ],
          tags: ["AI 模拟面试", "小程序", "PRD", "从0到1"]
        },
        {
          type: "PROJECT · 案例展示",
          title: "院庆头像框互动H5网页制作",
          meta: "独立设计并开发 · 川大 130 周年",
          cover: { from: "#b4231c", to: "#f2c14e", icon: "◈" },
          page: "https://918-05.github.io/avatar-frame/",
          fields: [
            { k: "名称", v: "川大 130 周年 · 校庆头像框互动页" },
            { k: "角色", v: "独立设计并开发" },
            { k: "技术 / 工具", v: ["木疙瘩", "图片合成", "移动端适配", "行为配置"] },
            {
              k: "职责",
              v: [
                "设计用户上传照片 → 选模板 → 头像叠进模板 → 保存结果的完整互动流程",
                "头像层与模板层分开实现，换模板时头像保留，生成后停在结果页再提示保存",
                "按校友 / 学院 / 朋友圈三种用法各做一款，共 3 款模板"
              ]
            },
            { k: "成果", v: ["按时上线，产出可扫码访问的互动页面", "模板数量克制在 3 款，保证流程简单稳定"] },
            { k: "标签", v: "H5 / 视觉设计 / 互动玩法" }
          ],
          tags: ["H5", "校庆", "互动玩法", "视觉设计"]
        },
        {
          type: "PROJECT · 案例展示",
          title: "AI个人工作台搭建项目",
          meta: "独立全流程 · PWA 效率工具",
          cover: { from: "#a8dbf5", to: "#ffc2d6", icon: "▦" },
          page: "https://918-05.github.io/portfolio/",
          fields: [
            { k: "名称", v: "WB Workbench · AI 个人效率工作台" },
            { k: "角色", v: "独立负责从需求定义到工程落地的完整闭环" },
            { k: "技术 / 工具", v: ["PWA", "Service Worker", "云端同步", "Playwright", "AI 能力外接"] },
            {
              k: "职责",
              v: [
                "设计「模块插槽」式信息架构，用统一框架承载日程 / 学习 / 健康 / 娱乐等 8+ 场景",
                "移动优先 + PWA：零上架成本、离线可用、静默更新，遵循 44px 触控规范",
                "规划语音 / 视觉 / 生成三类 AI 场景，采用密钥只存浏览器、服务端仅转发的隐私架构"
              ]
            },
            { k: "成果", v: ["8+ 功能模块，跨端数据一致", "Playwright 桌面 + 移动双端回归，多版本发布 0 控制台报错"] },
            { k: "标签", v: "PWA / 效率工具 / AI 应用" }
          ],
          tags: ["PWA", "效率工具", "AI 应用", "全栈"]
        }
      ]
    },

    /* ---------- 06 荣誉证书 ---------- */
    {
      id: "honors",
      index: "06",
      title: "荣誉证书",
      subtitle: "awards & certificates",
      en: "HONORS",
      folder: "#f2e0e6",
      tab: "#e7c6d2",
      accent: "#a84168",
      sticky: "#ffe9a8",
      note: "荣誉证书",
      count: 3,
      clips: ["🧷", "🍒"],
      items: [
        {
          type: "CERTIFICATE · 6 张",
          title: "学习能力",
          meta: "英语能力 · 学习能力",
          fields: [
            { k: "说明", v: "英语能力与学习能力方向共 6 张奖状证书" }
          ],
          _certsRev: 2,
          certs: [
            { name: "全国大学英语四级（CET-4）", image: "assets/certs/english-cet4.png" },
            { name: "全国大学英语六级（CET-6）", image: "assets/certs/english-cet6.png" },
            { name: "全国大学生英语竞赛 C类二等奖", image: "assets/certs/english-contest.png" },
            { name: "国家奖学金", image: "assets/certs/national-scholarship.png" },
            { name: "四川大学「优秀学生」", image: "assets/certs/scu-excellent.png" },
            { name: "团校「优秀学员」", image: "assets/certs/league-excellent.png" }
          ]
        },
        {
          type: "CERTIFICATE · 3 张",
          title: "工作能力",
          meta: "学生工作 · 先进个人",
          fields: [
            { k: "说明", v: "学生工作方向共 3 张奖状证书" }
          ],
          _certsRev: 2,
          certs: [
            { name: "团委学生会先进个人", image: "assets/certs/work-advanced-1.png" },
            { name: "新媒体中心设计部干事", image: "assets/certs/work-advanced-2.png" },
            { name: "新媒体中心先进个人", image: "assets/certs/media-advanced.png" }
          ]
        },
        {
          type: "CERTIFICATE · 5 张",
          title: "实践能力",
          meta: "实践能力 · 技能能力",
          fields: [
            { k: "说明", v: "实践能力与技能能力方向共 5 张奖状证书" }
          ],
          _certsRev: 3,
          certs: [
            { name: "实践活动优秀个人", image: "assets/certs/politics-first.png" },
            { name: "思政主题实践一等奖", image: "assets/certs/practice-excellent.png" },
            { name: "省级大创立项证明", image: "assets/certs/provincial-project.png" },
            { name: "全国计算机等级考试二级", image: "assets/certs/computer-level2.png" },
            { name: "院庆文创设计大赛二等奖", image: "assets/certs/design-contest.png" }
          ]
        }
      ]
    }
  ]
};

/* 权威数据源：关于我袋的精简名片与联系方式。
 * localStorage / 云端旧数据会覆盖 window.ARCHIVE，app.js 的 ensureAbout()
 * 在 _aboutRev<1 时重建为清晰结构，并保留用户改过的邮箱/电话。 */
window.__ABOUT_SEED = JSON.parse(JSON.stringify(
  window.ARCHIVE.folders.filter(function (f) { return f.id === "about"; })[0].items
));

/* 权威数据源：项目作品袋的4个内嵌案例页。
 * localStorage / 云端旧数据会覆盖 window.ARCHIVE，app.js 的 ensureWorks() 用这份
 * 种子在新版缺失时做一次性迁移，保证所有访客都能看到4个新项目。 */
window.__WORKS_SEED = JSON.parse(JSON.stringify(
  window.ARCHIVE.folders.filter(function (f) { return f.id === "works"; })[0].items
));

/* 权威数据源：荣誉证书袋的3个分类板块。localStorage / 云端旧数据会覆盖
 * window.ARCHIVE，app.js 的 ensureHonors() 用这份种子在新版缺失时一次性迁移。 */
window.__HONORS_SEED = JSON.parse(JSON.stringify(
  window.ARCHIVE.folders.filter(function (f) { return f.id === "honors"; })[0].items
));

/* 权威数据源：实践经历袋的5段完整经历。旧本地/云端数据只有4段精简条目，
 * ensureExperience() 依据 _expRev 一次性迁移，保留用户自行添加的图片条目。 */
window.__EXPERIENCE_SEED = JSON.parse(JSON.stringify(
  window.ARCHIVE.folders.filter(function (f) { return f.id === "experience"; })[0].items
));

/* 权威数据源：课程作业袋的2个课程分类（含各自作业文件清单）。 */
window.__COURSEWORK_SEED = JSON.parse(JSON.stringify(
  window.ARCHIVE.folders.filter(function (f) { return f.id === "education"; })[0].items
));

/* 权威数据源：技能特长袋的分类（含各自作品清单）。 */
window.__SKILLS_SEED = JSON.parse(JSON.stringify(
  window.ARCHIVE.folders.filter(function (f) { return f.id === "skills"; })[0].items
));
