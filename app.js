/* ==========================================================================
 *  Archive App · 文件夹导航交互 + 可编辑支持
 *  浏览态完全保持原有剪贴簿风格；编辑态由 editor.js 驱动，通过 data-edit
 *  路径标记把 DOM 元素映射回数据字段，修改写入 localStorage 持久化。
 * ========================================================================== */
(function () {
  "use strict";

  var LS_DATA = "archive.edit.data.v1";
  var LS_STYLE = "archive.edit.style.v1";

  /* ---------- 加载已保存的编辑（本地持久化） ---------- */
  try {
    var saved = localStorage.getItem(LS_DATA);
    if (saved) {
      var parsed = JSON.parse(saved);
      if (parsed && Array.isArray(parsed.folders)) window.ARCHIVE = parsed;
    }
  } catch (e) { console.warn("读取已保存内容失败", e); }

  var D = window.ARCHIVE;
  if (!D) { console.error("未找到 ARCHIVE 数据，请确认 data.js 已加载"); return; }

  /* ---------- 一次性内容迁移：旧大标题 → 分类名 ----------
   * 若用户此前在编辑器保存过数据，localStorage 会覆盖 data.js。这里只在
   * 大标题仍是列出的旧文案时同步为对应分类名，其余编辑（样式/素材/排序等）
   * 全部保留；已改过的大标题不会被覆盖。 */
  (function migrateFolderNotes() {
    var legacy = ["hello, I'm 欣瑜", "SCU · 档案学", "4 段真实经历", "跨领域复合能力", "5 个代表作品", "阶段性认可"];
    var changed = false;
    (D.folders || []).forEach(function (f) {
      if (legacy.indexOf(f.note) !== -1 && f.title) { f.note = f.title; changed = true; }
    });
    if (changed) {
      try { localStorage.setItem(LS_DATA, JSON.stringify(D)); } catch (e) {}
    }
  })();

  /* ---------- 合并作品集图片素材 ----------
   * 图片清单在 images-data.js（按原作品集页面归类）。合并为幂等操作：先剔除
   * 旧的图片条目再加入，这样云端覆盖了 data 或重复调用都不会产生重复条目。
   * 云端拉取完成后 cloud.js 会再次调用本函数。 */
  window.mergePortfolioImages = function () {
    var D = window.ARCHIVE;
    var IM = window.PORTFOLIO_IMAGES;
    if (!D || !IM || !Array.isArray(D.folders)) return false;
    var changed = false;
    D.folders.forEach(function (f) {
      // 关于我：清除早期导入的作品影像散图，不再自动合并，保持索引只有名片与联系方式
      if (f.id === "about") {
        var before = Array.isArray(f.items) ? f.items : [];
        var clean = before.filter(function (it) { return !(it && it.__portfolioImage); });
        if (clean.length !== before.length) { f.items = clean; f.count = clean.length; changed = true; }
        return;
      }
      // 项目作品/荣誉证书/实践经历/课程作业/技能特长袋都已改为结构化分类，
      // 不再混入散图素材
      if (f.id === "works" || f.id === "honors" || f.id === "experience" || f.id === "education" || f.id === "skills") return;
      var imgs = IM[f.id];
      if (!imgs || !imgs.length) return;
      f.items = Array.isArray(f.items) ? f.items : [];
      var kept = f.items.filter(function (it) { return !(it && it.__portfolioImage); });
      if (kept.length !== f.items.length) { f.items = kept; changed = true; }
      imgs.forEach(function (im) {
        f.items.push({
          __portfolioImage: true,
          type: "IMAGE",
          title: im.title,
          meta: im.meta || "",
          image: im.image,
          fields: [{ k: "原图来源", v: "张欣瑜产品作品集 · " + (im.page || "作品集页面") }]
        });
        changed = true;
      });
      f.count = f.items.length;
    });
    return changed;
  };
  window.mergePortfolioImages();

  /* ---------- 项目作品袋迁移到4个内嵌案例页 ----------
   * 旧 localStorage / 云端 data 里的 works 是5个纯文字项目（无 page 字段）。
   * 只要 works 里已存在带 page 的条目即视为已迁移，尊重用户后续编辑；否则
   * 用 data.js 的种子替换。此函数幂等，app.js 启动与 cloud.js pull 后都会调用。 */
  window.ensureWorks = function () {
    var seed = window.__WORKS_SEED;
    if (!seed || !seed.length || !Array.isArray(D.folders)) return false;
    var f = null;
    for (var i = 0; i < D.folders.length; i++) { if (D.folders[i].id === "works") { f = D.folders[i]; break; } }
    if (!f) return false;
    var items = Array.isArray(f.items) ? f.items : [];
    if (!(f._worksRev >= 2)) {
      var seedWorkbench = null;
      (seed || []).forEach(function (it) {
        if (it && it.page && /918-05\.github\.io\/portfolio/.test(it.page)) seedWorkbench = it;
      });
      var target = null;
      // 优先按标题定位工作台项目；旧数据标题缺失时退回第4项
      items.forEach(function (it) {
        if (it && /工作台/.test(it.title || "")) target = it;
      });
      if (!target && items.length >= 4) target = items[3];
      if (target && seedWorkbench) {
        // 与其他三个项目同款：内嵌展示完整作品集；清掉上一版的外链按钮与旧案例页。
        // 只动这一项，其他项目与用户编辑内容保持不变。
        target.page = seedWorkbench.page;
        delete target.link;
      } else if (!items.some(function (it) { return it && it.page; })) {
        f.items = JSON.parse(JSON.stringify(seed));
      }
      f.count = (f.items || items).length;
      f._worksRev = 2;
      return true;
    }
    // rev<3：4个项目的详情链接改到最新外部网址（按标题精确匹配，幂等）
    if (!(f._worksRev >= 3)) {
      var pageByTitle = {
        "小红书AI小工具搭建": "https://918-05.github.io/ascii-sticker/",
        "AI模拟面试小程序制作": "https://918-05.github.io/mock-interview/",
        "院庆头像框互动H5网页制作": "https://918-05.github.io/avatar-frame/",
        "AI个人工作台搭建项目": "https://918-05.github.io/portfolio/"
      };
      items.forEach(function (it) {
        if (!it) return;
        for (var key in pageByTitle) {
          if (it.title && it.title.indexOf(key) !== -1) {
            if (it.page !== pageByTitle[key]) { it.page = pageByTitle[key]; }
            if (it.link) delete it.link;
          }
        }
      });
      f._worksRev = 3;
      return true;
    }
    // rev<4：院庆头像框链接由 github.com 仓库页（禁止 iframe 内嵌）改为 GitHub Pages 展示页
    if (!(f._worksRev >= 4)) {
      items.forEach(function (it) {
        if (it && it.title && it.title.indexOf("院庆头像框互动H5网页制作") !== -1) {
          it.page = "https://918-05.github.io/avatar-frame/";
        }
      });
      f._worksRev = 4;
      return true;
    }
    return false;
  };
  var worksMigrated = window.ensureWorks();
  if (worksMigrated) { try { localStorage.setItem(LS_DATA, JSON.stringify(D)); } catch (e) {} }

  /* ---------- 关于我袋迁移到精简名片结构 ----------
   * 旧 localStorage / 云端数据字段多、含待补充占位，阅读杂乱。
   * _aboutRev<1 时用种子重建；保留用户改过的邮箱与电话（排除占位值）。幂等。 */
  window.ensureAbout = function () {
    var seed = window.__ABOUT_SEED;
    if (!seed || !seed.length || !Array.isArray(D.folders)) return false;
    var f = null;
    for (var i = 0; i < D.folders.length; i++) { if (D.folders[i].id === "about") { f = D.folders[i]; break; } }
    if (!f) return false;
    var curRev = f._aboutRev || 0;
    var items = Array.isArray(f.items) ? f.items : [];
    var changed = false;
    // 无论版本，先清掉早期导入的作品影像散图
    var cleaned = items.filter(function (it) { return !(it && it.__portfolioImage); });
    if (cleaned.length !== items.length) { items = cleaned; changed = true; }
    // rev<2：极旧纯文字数据 → 用种子重建为名片结构，保留用户改过的邮箱/电话
    if (!(curRev >= 2)) {
      var oldContact = items.find(function (it) { return it && it.type === "CONTACT"; });
      var fresh = JSON.parse(JSON.stringify(seed));
      var newContact = fresh.find(function (it) { return it && it.type === "CONTACT"; });
      if (oldContact && newContact && Array.isArray(newContact.fields)) {
        (oldContact.fields || []).forEach(function (of) {
          var nf = newContact.fields.find(function (x) { return x.k === of.k; });
          var val = of && of.v == null ? "" : String(of.v);
          if (nf && val && val.indexOf("【待补充】") < 0) nf.v = of.v;
        });
      }
      items = fresh;
      changed = true;
      curRev = 2;
    }
    // rev<2 后的名片补图步骤原为 rev1：为已有新版名片补入电子名片图，保留用户其它编辑。
    // （顺序链中极旧数据已由种子带图，此步只处理历史上 rev=1 的中间态）
    // rev<3：删掉联系方式里的「发邮件给我」链接，改为展示微信二维码（幂等）
    if (!(curRev >= 3)) {
      var seedContact = (seed || []).find(function (it) { return it && it.type === "CONTACT"; });
      var contact = items.find(function (it) { return it && it.type === "CONTACT"; });
      // rev1 中间态：补电子名片图
      if (curRev === 1) {
        var profile = items.find(function (it) { return it && it.type === "PROFILE"; });
        var seedProfile = (seed || []).find(function (it) { return it && it.type === "PROFILE"; });
        if (profile && seedProfile && seedProfile.image && !profile.image) { profile.image = seedProfile.image; changed = true; }
      }
      if (contact) {
        if (contact.link) { delete contact.link; changed = true; }
        if (seedContact && seedContact.qr && !contact.qr) { contact.qr = seedContact.qr; changed = true; }
      }
      curRev = 3;
    }
    if (curRev !== f._aboutRev) changed = true;
    f.items = items;
    f.count = items.length;
    f._aboutRev = curRev;
    return changed;
  };
  var aboutMigrated = window.ensureAbout();
  if (aboutMigrated) { try { localStorage.setItem(LS_DATA, JSON.stringify(D)); } catch (e) {} }

  /* ---------- 荣誉证书袋迁移到3个分类证书墙 ----------
   * 旧 localStorage / 云端 data 里的 honors 是3个纯文字荣誉条目（无 certs 字段）。
   * 只要 honors 里已存在带 certs 的条目即视为已迁移；否则用种子替换。幂等。 */
  window.ensureHonors = function () {
    var seed = window.__HONORS_SEED;
    if (!seed || !seed.length || !Array.isArray(D.folders)) return false;
    var f = null;
    for (var i = 0; i < D.folders.length; i++) { if (D.folders[i].id === "honors") { f = D.folders[i]; break; } }
    if (!f) return false;
    var items = Array.isArray(f.items) ? f.items : [];
    var hasCerts = items.some(function (it) { return it && Array.isArray(it.certs); });
    if (!hasCerts) {
      f.items = JSON.parse(JSON.stringify(seed));
      f.count = f.items.length;
      return true;
    }
    // 证书墙按版本迁移：_certsRev < 种子版本时，按索引刷新每张证书的 name/image，
    // 只动这两个字段，保留用户可能改过的板块标题等其它编辑。已是新版则不覆盖用户改动的证书名。
    var changed = false;
    seed.forEach(function (seedItem, si) {
      var it = items[si];
      if (!it || !Array.isArray(it.certs)) return;
      if (!(it._certsRev >= seedItem._certsRev)) {
        seedItem.certs.forEach(function (sc, ci) {
          var c = it.certs[ci];
          if (!c) return;
          if (c.name !== sc.name) { c.name = sc.name; changed = true; }
          if (c.image !== sc.image) { c.image = sc.image; changed = true; }
        });
        it._certsRev = seedItem._certsRev;
        changed = true;
      }
    });
    return changed;
  };
  var honorsMigrated = window.ensureHonors();
  if (honorsMigrated) { try { localStorage.setItem(LS_DATA, JSON.stringify(D)); } catch (e) {} }

  /* ---------- 实践经历袋迁移到5段完整经历（无「作品影像」板块） ----------
   * 旧 localStorage / 云端 data 里的 experience 是4段精简文字条目 + 6张散图。
   * 文件夹级 _expRev < 4 时用种子替换为5段文字条目，剔除 __portfolioImage 图片
   * 条目（用户要求移除作品影像板块）。幂等，重复调用不会覆盖已迁移的数据。 */
  window.ensureExperience = function () {
    var seed = window.__EXPERIENCE_SEED;
    if (!seed || !seed.length || !Array.isArray(D.folders)) return false;
    var f = null;
    for (var i = 0; i < D.folders.length; i++) { if (D.folders[i].id === "experience") { f = D.folders[i]; break; } }
    if (!f || f._expRev === 5) return false;
    var items = Array.isArray(f.items) ? f.items : [];
    var changed = false;
    // rev3 已是5段完整经历：只剔除图片条目，保留用户可能做过的文字编辑
    if (f._expRev === 3) {
      var kept = items.filter(function (it) { return !(it && it.__portfolioImage); });
      if (kept.length !== items.length) { items = kept; changed = true; }
      f._expRev = 4;
    } else if (!(f._expRev >= 3)) {
      // 更早版本（4段精简条目）：用种子替换为5段完整经历
      items = JSON.parse(JSON.stringify(seed));
      changed = true;
      f._expRev = 4;
    }
    // rev<5：把「承接医生 KOL 账号运营」正名为「承接医生 KOS账号运营」（按字段值精确替换，幂等）
    if (!(f._expRev >= 5)) {
      var OLD = "承接医生 KOL 账号运营";
      var NEW = "承接医生 KOS账号运营";
      items.forEach(function (it) {
        (it.fields || []).forEach(function (fd) {
          if (typeof fd.v === "string" && fd.v.indexOf(OLD) !== -1) {
            fd.v = fd.v.split(OLD).join(NEW);
            changed = true;
          } else if (Array.isArray(fd.v)) {
            fd.v = fd.v.map(function (line) {
              if (typeof line === "string" && line.indexOf(OLD) !== -1) {
                changed = true;
                return line.split(OLD).join(NEW);
              }
              return line;
            });
          }
        });
      });
      f._expRev = 5;
    }
    f.items = items;
    f.count = items.length;
    return changed;
  };
  var expMigrated = window.ensureExperience();
  if (expMigrated) { try { localStorage.setItem(LS_DATA, JSON.stringify(D)); } catch (e) {} }

  /* ---------- 第2袋改名：教育背景 → 课程作业 ----------
   * 已保存的本地/云端数据会把 data.js 的新名称覆盖回旧名。这里按 id 定位，
   * 若仍是旧文案则同步改 title/note/subtitle/en，用户自定义过的内容不覆盖。 */
  window.ensureCoursework = function () {
    if (!Array.isArray(D.folders)) return false;
    var f = null;
    for (var i = 0; i < D.folders.length; i++) { if (D.folders[i].id === "education") { f = D.folders[i]; break; } }
    if (!f) return false;
    var changed = false;
    if (f.title === "教育背景" || f.title === "EDUCATION") { f.title = "课程作业"; changed = true; }
    if (f.note === "教育背景") { f.note = "课程作业"; changed = true; }
    if (f.subtitle === "education background") { f.subtitle = "coursework"; changed = true; }
    if (f.en === "EDUCATION") { f.en = "COURSEWORK"; changed = true; }
    return changed;
  };
  var courseworkMigrated = window.ensureCoursework();
  if (courseworkMigrated) { try { localStorage.setItem(LS_DATA, JSON.stringify(D)); } catch (e) {} }

  /* ---------- 课程作业袋迁移：升级到最新的课程/主题分类 ----------
   * rev<1 是「四川大学」教育信息条目；rev 1 是2个课程分类。
   * 用种子替换为最新版（含全部作业文件清单），剔除混入的 __portfolioImage 散图。 */
  window.ensureCourseworkFiles = function () {
    var seed = window.__COURSEWORK_SEED;
    if (!seed || !seed.length || !Array.isArray(D.folders)) return false;
    var f = null;
    for (var i = 0; i < D.folders.length; i++) { if (D.folders[i].id === "education") { f = D.folders[i]; break; } }
    if (!f || f._courseRev >= 3) return false;
    // 迁移前保留用户可能自行添加的图片素材条目
    var extras = (f.items || []).filter(function (it) { return it && it.__portfolioImage; });
    f.items = JSON.parse(JSON.stringify(seed)).concat(extras);
    f.count = f.items.length;
    f._courseRev = 2;
    return true;
  };
  var cwFilesMigrated = window.ensureCourseworkFiles();
  if (cwFilesMigrated) { try { localStorage.setItem(LS_DATA, JSON.stringify(D)); } catch (e) {} }

  /* ---------- 技能特长袋迁移到作品分类结构 ----------
   * 旧数据是5条纯文字技能条目，无 _skillRev。用种子替换为「海报设计 /
   * 物料设计 / 视频剪辑 / 绘画 / 综合技能」分类，保留用户添加的图片散图。 */
  window.ensureSkills = function () {
    var seed = window.__SKILLS_SEED;
    if (!seed || !seed.length || !Array.isArray(D.folders)) return false;
    var f = null;
    for (var i = 0; i < D.folders.length; i++) { if (D.folders[i].id === "skills") { f = D.folders[i]; break; } }
    if (!f) return false;
    var items = Array.isArray(f.items) ? f.items : [];
    var changed = false;
    // rev<2（含字段缺失/0/1）：强制用种子重建为「只有这5个分类」的干净结构，
    // 删除任何残留的旧文字条目 / IMAGE 散图 / 多余条目。用 !(>=2) 覆盖 undefined 的情况。
    // 重建时按分类 title 保留用户自己加过的作品（稍后统一与种子作品去重合并）。
    if (!(f._skillRev >= 2)) {
      var fresh = JSON.parse(JSON.stringify(seed));
      fresh.forEach(function (nc) {
        for (var j = 0; j < items.length; j++) {
          var oi = items[j];
          if (oi && oi.title === nc.title && Array.isArray(oi.works) && oi.works.length) {
            nc.works = JSON.parse(JSON.stringify(oi.works));
            break;
          }
        }
      });
      items = fresh;
      f._skillRev = 2;
      changed = true;
    }
    // 兜底清理误入的散图条目（作品统一走分类的 works 数组）
    var cleaned = items.filter(function (it) {
      return !(it && (it.__portfolioImage || it.type === "IMAGE"));
    });
    if (cleaned.length !== items.length) changed = true;
    items = cleaned;
    // rev<6：按种子顺序同步分类结构（补入新增分类如「公众号推文」并放到正确位置），
    // 同名分类保留用户编辑；作品按 src / link 去重合并，用户自加作品完整保留。
    // 用户自建、种子里没有的分类放到末尾保留。幂等。
    if (!(f._skillRev >= 6)) {
      var keyOf = function (w) { return (w && (w.src || w.link)) || ""; };
      var result = [];
      var used = {};
      seed.forEach(function (sc) {
        var target = null;
        for (var j = 0; j < items.length; j++) {
          if (items[j] && items[j].title === sc.title && !used[j]) { target = items[j]; used[j] = true; break; }
        }
        if (!target) { target = JSON.parse(JSON.stringify(sc)); changed = true; }
        if (!Array.isArray(target.works)) target.works = [];
        var seen = {};
        target.works.forEach(function (w) { var k = keyOf(w); if (k) seen[k] = true; });
        if (Array.isArray(sc.works)) sc.works.forEach(function (w) {
          var k = keyOf(w);
          if (k && !seen[k]) { target.works.push(JSON.parse(JSON.stringify(w))); seen[k] = true; changed = true; }
        });
        result.push(target);
      });
      items.forEach(function (it, j) { if (!used[j]) result.push(it); });
      items = result;
      f._skillRev = 6;
      changed = true;
    }
    // rev<7：给视频作品补封面（按 link 匹配种子 cover），已有 cover 不覆盖。幂等。
    if (!(f._skillRev >= 7)) {
      var coverByLink = {};
      seed.forEach(function (sc) {
        (sc.works || []).forEach(function (w) {
          if (w && w.kind === "video" && w.link && w.cover) coverByLink[w.link] = w.cover;
        });
      });
      items.forEach(function (it) {
        (it.works || []).forEach(function (w) {
          if (w && w.kind === "video" && !w.cover && w.link && coverByLink[w.link]) {
            w.cover = coverByLink[w.link];
            changed = true;
          }
        });
      });
      f._skillRev = 7;
    }
    // rev<8：按种子把新增作品合并进同名分类（本次为物料设计5张新图），
    // 按 src / link 去重；用户自己加过的作品完整保留。幂等。
    if (!(f._skillRev >= 8)) {
      var workKey = function (w) { return (w && (w.src || w.link)) || ""; };
      seed.forEach(function (sc) {
        var target = null;
        for (var j = 0; j < items.length; j++) {
          if (items[j] && items[j].title === sc.title) { target = items[j]; break; }
        }
        if (!target || !Array.isArray(sc.works) || !sc.works.length) return;
        if (!Array.isArray(target.works)) target.works = [];
        var seen = {};
        target.works.forEach(function (w) { var k = workKey(w); if (k) seen[k] = true; });
        sc.works.forEach(function (w) {
          var k = workKey(w);
          if (k && !seen[k]) { target.works.push(JSON.parse(JSON.stringify(w))); seen[k] = true; changed = true; }
        });
      });
      f._skillRev = 8;
      changed = true;
    }
    // rev<9：按 src 把「成员形象物料」正名为「成员工作证」（幂等，按图片路径精确匹配）
    if (!(f._skillRev >= 9)) {
      var renameBySrc = { "assets/skills/material-05-name-tag.jpg": "新媒体中心成员工作证" };
      items.forEach(function (it) {
        (it.works || []).forEach(function (w) {
          if (w && w.src && renameBySrc[w.src] && w.name !== renameBySrc[w.src]) {
            w.name = renameBySrc[w.src];
            changed = true;
          }
        });
      });
      f._skillRev = 9;
    }
    // rev<10：按种子把新增作品合并进同名分类（本次为「绘画」4张图），
    // 按 src / link 去重；用户自己加过的作品完整保留。幂等。
    if (!(f._skillRev >= 10)) {
      var workKey2 = function (w) { return (w && (w.src || w.link)) || ""; };
      seed.forEach(function (sc) {
        var target = null;
        for (var j = 0; j < items.length; j++) {
          if (items[j] && items[j].title === sc.title) { target = items[j]; break; }
        }
        if (!target || !Array.isArray(sc.works) || !sc.works.length) return;
        if (!Array.isArray(target.works)) target.works = [];
        var seen = {};
        target.works.forEach(function (w) { var k = workKey2(w); if (k) seen[k] = true; });
        sc.works.forEach(function (w) {
          var k = workKey2(w);
          if (k && !seen[k]) { target.works.push(JSON.parse(JSON.stringify(w))); seen[k] = true; changed = true; }
        });
      });
      f._skillRev = 10;
    }
    f.items = items;
    f.count = items.length;
    return changed;
  };
  var skillsMigrated = window.ensureSkills();
  if (skillsMigrated) { try { localStorage.setItem(LS_DATA, JSON.stringify(D)); } catch (e) {} }

  var styleOverrides = {};
  try { styleOverrides = JSON.parse(localStorage.getItem(LS_STYLE) || "{}") || {}; } catch (e) {}

  var $ = function (s, c) { return (c || document).querySelector(s); };
  /* 编辑态导航锁：由 editor.js 置位，锁定期间所有路由入口直接忽略 */
  function navLocked() { return !!window.__archiveNavLocked; }
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (ch) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]; }); };
  var icon = function (id) { return '<svg class="icon"><use href="#i-' + id + '"/></svg>'; };

  var viewHome = $("#viewHome");
  var viewDetail = $("#viewDetail");
  var breadcrumb = $("#breadcrumb");
  var crumbCurrent = $("#crumbCurrent");
  var crumbHome = $(".crumb-home");
  var currentFolderId = null;

  /* ---------- 数据路径工具 ---------- */
  function getByPath(path) {
    return String(path).split(".").reduce(function (o, k) { return o == null ? o : o[k]; }, D);
  }
  function setByPath(path, val) {
    var parts = String(path).split("."), o = D;
    for (var i = 0; i < parts.length - 1; i++) { o = o[parts[i]]; if (o == null) return false; }
    o[parts[parts.length - 1]] = val;
    return true;
  }
  function findFolder(id) {
    var idx = (D.folders || []).findIndex(function (x) { return x.id === id; });
    return { f: D.folders[idx], i: idx };
  }

  /* ---------- 样式覆盖应用（编辑态：字体/字号/颜色/对齐/位置） ---------- */
  function applyStyles() {
    document.querySelectorAll("[data-edit]").forEach(function (el) {
      var path = el.getAttribute("data-edit");
      var s = styleOverrides[path];
      if (!s) return;
      el.style.fontFamily = s.fontFamily || "";
      el.style.fontSize = s.fontSize || "";
      el.style.color = s.color || "";
      el.style.textAlign = s.textAlign || "";
      el.style.fontWeight = s.fontWeight || "";
      el.style.lineHeight = s.lineHeight || "";
      // translate 属性独立于 transform，不会覆盖文件夹原有的 rotate 倾斜
      el.style.translate = ((s.dx || 0) + "px ") + ((s.dy || 0) + "px");
    });
  }

  function saveData() {
    try { localStorage.setItem(LS_DATA, JSON.stringify(D)); return true; }
    catch (e) { console.warn("保存失败", e); return false; }
  }
  function saveStyles() {
    try { localStorage.setItem(LS_STYLE, JSON.stringify(styleOverrides)); } catch (e) { console.warn(e); }
  }
  function resetEdits() {
    try { localStorage.removeItem(LS_DATA); localStorage.removeItem(LS_STYLE); } catch (e) {}
    location.href = location.pathname + location.search;
  }
  function exportData() {
    var blob = new Blob([JSON.stringify(D, null, 2)], { type: "application/json;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "archive-data.json";
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function importData(json) {
    var parsed = JSON.parse(json);
    if (!parsed || !Array.isArray(parsed.folders)) throw new Error("数据结构不正确");
    window.ARCHIVE = parsed;
    // 同步引用：由于闭包持有 D，这里就地合并，避免替换引用
    Object.keys(D).forEach(function (k) { delete D[k]; });
    Object.keys(parsed).forEach(function (k) { D[k] = parsed[k]; });
    saveData(); rerender();
  }

  /* ---------- 站点文案 ---------- */
  function renderSiteText() {
    Object.keys(D.site || {}).forEach(function (key) {
      document.querySelectorAll('[data-site="' + key + '"]').forEach(function (el) {
        el.textContent = D.site[key];
        el.setAttribute("data-edit", "site." + key);
      });
    });
  }

  /* ---------- 首页：文件夹墙 ---------- */
  function renderFolderWall() {
    var wall = $("#folderWall");
    wall.innerHTML = (D.folders || []).map(function (f, i) {
      var rot = [-2, 1.5, -1, 2, -1.5, 1][i % 6];
      var clips = f.clips || [];
      var b = "folders." + i;
      return "\n        <button class=\"folder\" type=\"button\" data-id=\"" + esc(f.id) + "\" data-deco-root=\"folder\" style=\"--rot:" + rot + "deg;--folder:" + esc(f.folder) + ";--tab:" + esc(f.tab) + ";--sticky:" + esc(f.sticky) + "\"\n                aria-label=\"打开文件夹 " + esc(f.index) + " " + esc(f.title) + "\">\n          <span class=\"folder-tab\" data-deco=\"tab\">\n            <span class=\"tab-dots\" data-deco=\"dots\"><i data-deco=\"dot\"></i><i data-deco=\"dot\"></i><i data-deco=\"dot\"></i></span>\n            <span class=\"tab-label\"><span class=\"tab-prefix\" data-deco=\"tab-prefix\">ARCHIVE / </span><span data-edit=\"" + b + ".en\">" + esc(f.en) + "</span></span>\n          </span>\n          <span class=\"clip clip-1\" data-deco=\"clip\" data-edit=\"" + b + ".clips.0\">" + esc(clips[0] || "📎") + "</span>\n          <span class=\"clip clip-2\" data-deco=\"clip\" data-edit=\"" + b + ".clips.1\">" + esc(clips[1] || "🍒") + "</span>\n          <span class=\"tape tape-a\" data-deco=\"tape\"></span>\n          <span class=\"folder-body\">\n            <span class=\"folder-ear\" data-deco=\"ear\"></span>\n            <span class=\"folder-index\" data-en=\"" + esc(f.en) + "\"><span class=\"index-num\" data-edit=\"" + b + ".index\">" + esc(f.index) + "</span><span class=\"index-en\" data-deco=\"index-en\">" + esc(f.en) + "</span></span>\n            <span class=\"folder-note\"><span data-edit=\"" + b + ".note\">" + esc(f.note) + "</span> <span class=\"arrow\" data-deco=\"arrow\">→</span></span>\n            <span class=\"folder-meta\">\n              <span>\n                <span class=\"folder-sub\" style=\"display:block\" data-edit=\"" + b + ".subtitle\">" + esc(f.subtitle) + "</span>\n              </span>\n              <span class=\"folder-count\"><span data-edit=\"" + b + ".count\">" + esc(f.count) + "</span><span class=\"count-unit\" data-deco=\"count-unit\"> ITEMS</span></span>\n            </span>\n          </span>\n        </button>";
    }).join("");

    wall.querySelectorAll(".folder").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (navLocked()) return; // 编辑期间固定停留在当前页
        // 编辑器拖拽结束时会产生一次 click：此处跳过，避免误跳转
        if (window.__editorDragged) { window.__editorDragged = false; return; }
        openWithMotion(btn);
      });
    });
  }

  /* ---------- 打开动画 ---------- */
  var opening = false;
  function openWithMotion(btn) {
    if (opening) return;
    opening = true;
    var id = btn.dataset.id;
    btn.classList.add("is-opening");
    viewHome.classList.add("closing");
    setTimeout(function () {
      btn.classList.remove("is-opening");
      viewHome.classList.remove("closing");
      openFolder(id);
      opening = false;
    }, 200);
  }

  /* ---------- 展示页：双栏杂志风 · 项目索引 + 项目详情 ----------
   * 左侧为项目导航（名称 + 简要信息），点击后右侧即时切换为对应项目的
   * 详细介绍。所有可编辑字段沿用原有 data-edit 路径，编辑器无需改动。
   */
  function markTodo(escaped) {
    return String(escaped).replace(/【待补充】/g, '<span class="todo-tag">【待补充】</span>');
  }

  var magFolderId = null;   // 当前正在展示的文件夹
  var magIndex = 0;         // 当前选中的条目序号

  /* 从字段里挑一句最能概括项目的话，作为索引列表的简要信息 */
  function briefOf(it) {
    var prefer = ["标语", "数据亮点", "职责", "职责与成果", "成果", "自我介绍", "荣誉", "奖项", "概况"];
    for (var p = 0; p < prefer.length; p++) {
      var hit = (it.fields || []).filter(function (f) { return f.k === prefer[p]; })[0];
      if (hit) {
        var v = Array.isArray(hit.v) ? hit.v[0] : hit.v;
        if (v) return String(v).replace(/【待补充】/g, "").trim();
      }
    }
    return "";
  }

  function isPlate(it) { return !!(it && (it.__portfolioImage || it.type === "IMAGE")); }

  /* 左侧项目索引：按「项目档案 / 作品影像」分组，序号连续 */
  function renderMagNav(folder, fi) {
    var nav = $("#magIndex");
    var items = folder.items || [];
    $("#magTotal").textContent = String(items.length).padStart(2, "0") + " ENTRIES";
    var groups = [
      { label: "PROJECT FILES · 项目档案", test: function (it) { return !isPlate(it); } },
      { label: "IMAGE PLATES · 作品影像", test: function (it) { return isPlate(it); } }
    ];
    var html = "";
    groups.forEach(function (g) {
      var picked = [];
      items.forEach(function (it, i) { if (g.test(it)) picked.push({ it: it, i: i }); });
      if (!picked.length) return;
      html += '<div class="mag-group">' + g.label + '</div>';
      picked.forEach(function (x) {
        var it = x.it, i = x.i, b = "folders." + fi + ".items." + i;
        var brief = briefOf(it);
        html += '<button type="button" class="mag-entry' + (i === magIndex ? " is-active" : "") + '" data-mag-index="' + i + '"' +
          ' aria-current="' + (i === magIndex ? "true" : "false") + '">' +
          '<span class="mag-entry-no">' + String(i + 1).padStart(2, "0") + '</span>' +
          '<span class="mag-entry-main">' +
            '<span class="mag-entry-type">' + esc(it.type || "ITEM") + '</span>' +
            '<span class="mag-entry-title" data-mirror-of="' + b + '.title">' + esc(it.title || "") + '</span>' +
            (it.meta ? '<span class="mag-entry-meta" data-mirror-of="' + b + '.meta">' + esc(it.meta) + '</span>' : '') +
            (brief ? '<span class="mag-entry-brief">' + esc(brief) + '</span>' : '') +
          '</span>' +
          '<span class="mag-entry-arrow">↗</span>' +
        '</button>';
      });
    });
    nav.innerHTML = html;

    nav.querySelectorAll(".mag-entry").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (window.__editorDragged) { window.__editorDragged = false; return; }
        var idx = parseInt(btn.getAttribute("data-mag-index"), 10);
        if (idx === magIndex) return;
        magIndex = idx;
        nav.querySelectorAll(".mag-entry").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-current", on ? "true" : "false");
        });
        renderMagDetail(folder, fi, idx);
        // 窄屏下把详情滚动到视口顶部；桌面端保持原位
        if (window.innerWidth <= 900) {
          var stage = $(".mag-stage");
          if (stage) stage.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
  }

  /* 右侧项目详情：严格的阅读层级 —— 期号 → 类型 → 标题 → 导语 → 图像 → 字段 → 标签 → 链接 */
  /* 关于我袋：名片式重排，避免字段平铺杂乱（保留 data-edit 编辑路径） */
  function renderAboutDetail(folder, fi, idx) {
    var it = (folder.items || [])[idx];
    if (!it) return;
    var b = "folders." + fi + ".items." + idx;
    var total = (folder.items || []).length;
    var num = String(idx + 1).padStart(2, "0");
    var fields = Array.isArray(it.fields) ? it.fields : [];
    var isContact = it.type === "CONTACT";
    function fieldIndex(k) {
      for (var i = 0; i < fields.length; i++) { if (fields[i] && fields[i].k === k) return i; }
      return -1;
    }
    function fieldVal(k) { var f = fields[fieldIndex(k)]; return f ? f.v : ""; }
    function editable(k) {
      var i = fieldIndex(k);
      return i < 0 ? "" : '<span data-edit="' + b + '.fields.' + i + '.v">' + markTodo(esc(fieldVal(k))) + '</span>';
    }
    var body = "";
    if (isContact) {
      var rows = "";
      fields.forEach(function (f, i) {
        if (!f) return;
        var val = Array.isArray(f.v) ? f.v.join("、") : String(f.v == null ? "" : f.v);
        if (!val || val.indexOf("【待补充】") >= 0) return;
        var href = f.k === "邮箱" ? "mailto:" + val : (f.k === "电话" ? "tel:" + val.replace(/\s/g, "") : "");
        rows += (href ? '<a class="about-contact-row" href="' + esc(href) + '">' : '<div class="about-contact-row">') +
          '<span class="about-contact-k" data-edit="' + b + '.fields.' + i + '.k">' + esc(f.k) + '</span>' +
          '<span class="about-contact-v" data-edit="' + b + '.fields.' + i + '.v">' + markTodo(esc(val)) + '</span>' +
          '<span class="about-contact-arrow">↗</span>' +
          (href ? '</a>' : '</div>');
      });
      body = '<div class="about-contact-list">' + rows + '</div>';
      if (it.qr) {
        body += '<div class="about-wechat-qr">' +
          '<figure class="about-qr-figure"><img src="' + esc(it.qr) + '" alt="微信二维码" loading="lazy" data-asset="image:' + b + '.qr"><figcaption>微信扫码 · 添加好友</figcaption></figure>' +
          '</div>';
      } else if (it.link && it.link.url) {
        body += '<a class="link-btn about-mail-btn" href="' + esc(it.link.url) + '" target="_blank" rel="noopener" data-edit="' + b + '.link.label">' +
          esc(it.link.label || "发邮件给我") + ' ' + icon("external") + '</a>';
      }
    } else {
      var overview = fieldVal("概况");
      var stats = Array.isArray(overview) ? overview : [];
      var labels = ["学业表现", "综合测评", "实践成果"];
      var oi = fieldIndex("概况");
      var statsHtml = stats.map(function (s, si) {
        return '<div class="about-stat"><span class="about-stat-value" data-edit="' + b + '.fields.' + oi + '.v.' + si + '">' + esc(s) + '</span>' +
          '<span class="about-stat-label">' + labels[si] + '</span></div>';
      }).join("");
      body = '<div class="about-slogan" data-edit="' + b + '.fields.' + fieldIndex("标语") + '.v">' + markTodo(esc(fieldVal("标语"))) + '</div>' +
        '<p class="about-intro" data-edit="' + b + '.fields.' + fieldIndex("自我介绍") + '.v">' + markTodo(esc(fieldVal("自我介绍"))) + '</p>' +
        (statsHtml ? '<div class="about-stats">' + statsHtml + '</div>' : '') +
        '<div class="about-meta-row">' +
          '<div class="about-meta-item"><span class="about-meta-k">所在地</span>' + editable("所在地") + '</div>' +
          '<div class="about-meta-item"><span class="about-meta-k">当前状态</span>' + editable("当前状态") + '</div>' +
        '</div>' +
        ((it.tags || []).length ? '<div class="about-tags">' + it.tags.map(function (t, ti) {
          return '<span data-edit="' + b + '.tags.' + ti + '">' + esc(t) + '</span>';
        }).join("") + '</div>' : '');
    }
    var monogram = isContact ? "@" : String(it.title || "张").trim().charAt(0);
    var profileImage = !isContact && it.image
      ? '<figure class="about-profile-figure"><img src="' + esc(it.image) + '" alt="' + esc(it.title || "张欣瑜") + '的电子名片" loading="lazy" data-asset="image:' + b + '.image"><figcaption>PERSONAL PROFILE · 电子名片</figcaption></figure>'
      : "";
    $("#magPaper").innerHTML =
      '<div class="mag-paper-head">' +
        '<div class="mag-paper-no">' + num + '</div>' +
        '<div class="mag-paper-kicker">' +
          '<span class="item-type" data-edit="' + b + '.type">' + esc(it.type || "ITEM") + '</span>' +
          '<span class="mag-paper-sticky" data-deco="paper-tape"></span>' +
        '</div>' +
      '</div>' +
      '<div class="about-title-row">' +
        '<div><h3 class="item-title" data-edit="' + b + '.title">' + esc(it.title || "") + '</h3>' +
          (it.meta ? '<div class="item-meta" data-edit="' + b + '.meta">' + esc(it.meta) + '</div>' : '') + '</div>' +
        (profileImage ? '' : '<div class="about-monogram" aria-hidden="true">' + esc(monogram) + '</div>') +
      '</div>' + profileImage + body;
    $("#magPaper").classList.remove("has-case", "has-certs", "has-course");
    $("#magPaper").classList.add("has-about");
    $("#magFolio").textContent = "FILE " + num + " / " + String(total).padStart(2, "0");
    applyStyles();
    document.dispatchEvent(new CustomEvent("archive:rendered"));
  }

  function renderMagDetail(folder, fi, idx) {
    if (folder.id === "about") return renderAboutDetail(folder, fi, idx);
    var it = (folder.items || [])[idx];
    if (!it) return;
    var b = "folders." + fi + ".items." + idx;
    var total = (folder.items || []).length;

    var cover = it.cover
      ? '<div class="mag-cover" style="--from:' + esc(it.cover.from || "#ddd") + ';--to:' + esc(it.cover.to || "#eee") + '">' +
          '<span class="mag-cover-icon">' + esc(it.cover.icon || "✦") + '</span>' +
          '<span class="mag-cover-mark">ARCHIVE / ' + esc(folder.en || "") + '</span>' +
        '</div>'
      : "";

    var image = it.image
      ? '<figure class="mag-figure"><div class="mag-figure-frame">' +
          '<img src="' + it.image + '" alt="' + esc(it.title || "图片素材") + '" loading="lazy" data-asset="image:' + b + '.image">' +
        '</div><figcaption><span class="fig-title" data-mirror-of="' + b + '.title">' + esc(it.title || "作品影像") + '</span>' +
        '<span class="fig-no">PLATE ' + String(idx + 1).padStart(2, "0") + '</span></figcaption></figure>'
      : "";

    var file = "";
    if (it.file) {
      file = it.file.data
        ? '<a class="link-btn" href="' + it.file.data + '" download="' + esc(it.file.name) + '">📎 ' + esc(it.file.name) + ' ' + icon("external") + '</a>'
        : '<div class="link-todo">📎 ' + esc(it.file.name || "文档") + '（内容未嵌入，仅记录名称）</div>';
    }

    var fields = (it.fields || []).map(function (f, kk) {
      var val;
      if (Array.isArray(f.v)) {
        val = '<ul class="f-list">' + f.v.map(function (x, li) { return '<li data-edit="' + b + ".fields." + kk + ".v." + li + '">' + markTodo(esc(x)) + '</li>'; }).join("") + '</ul>';
      } else {
        val = '<span class="f-val" data-edit="' + b + ".fields." + kk + '.v">' + markTodo(esc(f.v)) + '</span>';
      }
      return '<div class="f-row"><div class="f-k" data-edit="' + b + ".fields." + kk + '.k">' + esc(f.k) + '</div><div class="f-v">' + val + '</div></div>';
    }).join("");

    var tags = (it.tags || []).length
      ? '<div class="f-tags">' + it.tags.map(function (t, tt) { return '<span data-edit="' + b + ".tags." + tt + '">' + esc(t) + '</span>'; }).join("") + '</div>'
      : "";

    var link = "";
    if (it.link) {
      var url = (it.link.url || "").trim();
      if (url) {
        link = '<a class="link-btn" href="' + esc(url) + '" target="_blank" rel="noopener" data-edit="' + b + '.link.label">' + esc(it.link.label || "打开链接") + ' ' + icon("external") + '</a>';
      } else if (it.link.note) {
        link = '<div class="link-todo" data-edit="' + b + '.link.note">' + markTodo(esc(it.link.note)) + '</div>';
      }
    }

    var num = String(idx + 1).padStart(2, "0");

    // 内嵌案例页：右侧完整呈现该项目的独立作品展示页
    var embed = "";
    if (it.page) {
      var pageUrl = esc(it.page) + (it.page.indexOf("?") >= 0 ? "&" : "?") + "v=20261208a";
      var caseLabel = it.page.split("/").pop();
      if (/^https?:\/\//i.test(it.page)) {
        try { var pageOrigin = new URL(it.page); caseLabel = pageOrigin.hostname + (pageOrigin.pathname !== "/" ? pageOrigin.pathname : ""); } catch (e) {}
      }
      embed =
        '<div class="case-embed">' +
          '<div class="case-bar">' +
            '<span class="case-dots"><i></i><i></i><i></i></span>' +
            '<span class="case-url">' + esc(caseLabel) + '</span>' +
            '<a class="case-open" href="' + pageUrl + '" target="_blank" rel="noopener" title="在新标签页全屏查看">全屏查看 ↗</a>' +
          '</div>' +
          '<iframe class="case-frame" src="' + pageUrl + '" title="' + esc(it.title || "案例展示") + '" loading="lazy" ' +
            'sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>' +
        '</div>';
    }

    $("#magPaper").innerHTML =
      '<div class="mag-paper-head">' +
        '<div class="mag-paper-no">' + num + '</div>' +
        '<div class="mag-paper-kicker">' +
          '<span class="item-type" data-edit="' + b + '.type">' + esc(it.type || "ITEM") + '</span>' +
          '<span class="mag-paper-sticky" data-deco="paper-tape"></span>' +
        '</div>' +
      '</div>' +
      '<h3 class="item-title" data-edit="' + b + '.title">' + esc(it.title || "") + '</h3>' +
      (it.meta ? '<div class="item-meta" data-edit="' + b + '.meta">' + esc(it.meta) + '</div>' : '') +
      (embed
        ? '<p class="case-hint">↓ 下方为完整案例展示页，可在框内滚动浏览</p>' + embed
        : (briefOf(it) ? '<p class="mag-lede">' + esc(briefOf(it)) + '</p>' : '') + cover + image + file) +
      (fields ? '<div class="f-fields">' + fields + '</div>' : '') +
      tags + link;

    $("#magPaper").classList.toggle("has-case", !!it.page);
    $("#magFolio").textContent = "FILE " + num + " / " + String(total).padStart(2, "0");
    applyStyles();
    document.dispatchEvent(new CustomEvent("archive:rendered"));
  }

  /* 荣誉证书袋：左栏3个分类板块，右栏对应证书图片墙 */
  function renderHonorsNav(folder, fi) {
    var nav = $("#magIndex");
    var items = folder.items || [];
    $("#magTotal").textContent = String(items.length).padStart(2, "0") + " BOARDS";
    var html = '<div class="mag-group">CERTIFICATES · 证书分类</div>';
    items.forEach(function (it, i) {
      var b = "folders." + fi + ".items." + i;
      var count = (it.certs || []).length;
      html += '<button type="button" class="mag-entry cert-entry' + (i === magIndex ? " is-active" : "") + '" data-mag-index="' + i + '"' +
        ' aria-current="' + (i === magIndex ? "true" : "false") + '">' +
        '<span class="mag-entry-no">' + String(i + 1).padStart(2, "0") + '</span>' +
        '<span class="mag-entry-main">' +
          '<span class="mag-entry-type">' + esc(it.type || "CERTIFICATE") + '</span>' +
          '<span class="mag-entry-title" data-mirror-of="' + b + '.title">' + esc(it.title || "") + '</span>' +
          (it.meta ? '<span class="mag-entry-meta" data-mirror-of="' + b + '.meta">' + esc(it.meta) + '</span>' : '') +
          '<span class="mag-entry-brief">' + count + ' 张奖状证书</span>' +
        '</span>' +
        '<span class="mag-entry-arrow">↗</span>' +
      '</button>';
    });
    nav.innerHTML = html;

    nav.querySelectorAll(".mag-entry").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (window.__editorDragged) { window.__editorDragged = false; return; }
        var idx = parseInt(btn.getAttribute("data-mag-index"), 10);
        if (idx === magIndex) return;
        magIndex = idx;
        nav.querySelectorAll(".mag-entry").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-current", on ? "true" : "false");
        });
        renderHonorsDetail(folder, fi, idx);
        if (window.innerWidth <= 900) {
          var stage = $(".mag-stage");
          if (stage) stage.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
  }

  function renderHonorsDetail(folder, fi, idx) {
    var it = (folder.items || [])[idx];
    if (!it) return;
    var b = "folders." + fi + ".items." + idx;
    var total = (folder.items || []).length;
    var certs = it.certs || [];
    var num = String(idx + 1).padStart(2, "0");

    var certHtml = certs.map(function (c, ci) {
      var cb = b + ".certs." + ci;
      return '<figure class="cert-card">' +
        '<div class="cert-img-frame">' +
          '<img src="' + c.image + (c.image.indexOf("?") >= 0 ? "&" : "?") + 'v=20261130f" alt="' + esc(c.name) + '" loading="lazy" data-asset="image:' + cb + '.image">' +
        '</div>' +
        '<figcaption>' +
          '<span class="cert-name" data-edit="' + cb + '.name">' + esc(c.name) + '</span>' +
          '<span class="cert-no">' + String(ci + 1).padStart(2, "0") + '</span>' +
        '</figcaption>' +
      '</figure>';
    }).join("");

    var fields = (it.fields || []).map(function (f, kk) {
      var val = Array.isArray(f.v)
        ? '<ul class="f-list">' + f.v.map(function (x, li) { return '<li data-edit="' + b + ".fields." + kk + ".v." + li + '">' + markTodo(esc(x)) + '</li>'; }).join("") + '</ul>'
        : '<span class="f-val" data-edit="' + b + ".fields." + kk + '.v">' + markTodo(esc(f.v)) + '</span>';
      return '<div class="f-row"><div class="f-k" data-edit="' + b + ".fields." + kk + '.k">' + esc(f.k) + '</div><div class="f-v">' + val + '</div></div>';
    }).join("");

    var lede = it.meta
      ? '<p class="mag-lede">' + esc(it.meta) + ' · 共 ' + certs.length + ' 张奖状证书</p>'
      : "";

    $("#magPaper").innerHTML =
      '<div class="mag-paper-head">' +
        '<div class="mag-paper-no">' + num + '</div>' +
        '<div class="mag-paper-kicker">' +
          '<span class="item-type" data-edit="' + b + '.type">' + esc(it.type || "CERTIFICATE") + '</span>' +
          '<span class="mag-paper-sticky" data-deco="paper-tape"></span>' +
        '</div>' +
      '</div>' +
      '<h3 class="item-title" data-edit="' + b + '.title">' + esc(it.title || "") + '</h3>' +
      lede +
      '<div class="cert-wall">' + certHtml + '</div>' +
      (fields ? '<div class="f-fields cert-note">' + fields + '</div>' : '');

    $("#magPaper").classList.remove("has-case");
    $("#magPaper").classList.add("has-certs");
    $("#magFolio").textContent = "FILE " + num + " / " + String(total).padStart(2, "0");
    applyStyles();
    document.dispatchEvent(new CustomEvent("archive:rendered"));
  }

  /* 课程作业袋：左栏列出课程名称+简介，右栏展示该课程的作业文件清单 */
  function renderCourseworkNav(folder, fi) {
    var nav = $("#magIndex");
    var items = folder.items || [];
    $("#magTotal").textContent = String(items.length).padStart(2, "0") + " COURSES";
    var html = '<div class="mag-group">COURSES · 课程分类</div>';
    items.forEach(function (it, i) {
      var b = "folders." + fi + ".items." + i;
      var count = (it.files || []).length;
      html += '<button type="button" class="mag-entry course-entry' + (i === magIndex ? " is-active" : "") + '" data-mag-index="' + i + '"' +
        ' aria-current="' + (i === magIndex ? "true" : "false") + '">' +
        '<span class="mag-entry-no">' + String(i + 1).padStart(2, "0") + '</span>' +
        '<span class="mag-entry-main">' +
          '<span class="mag-entry-type" data-edit="' + b + '.type">' + esc(it.type || "COURSE") + '</span>' +
          '<span class="mag-entry-title" data-mirror-of="' + b + '.title">' + esc(it.title || "") + '</span>' +
          (it.meta ? '<span class="mag-entry-meta" data-edit="' + b + '.meta">' + esc(it.meta) + '</span>' : '') +
          '<span class="mag-entry-brief">' + esc(briefOf(it) ? briefOf(it).slice(0, 64) + "…" : count + " 份课程作业") + '</span>' +
        '</span>' +
        '<span class="mag-entry-arrow">↗</span>' +
      '</button>';
    });
    nav.innerHTML = html;
    nav.querySelectorAll(".mag-entry").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (window.__editorDragged) { window.__editorDragged = false; return; }
        var idx = parseInt(btn.getAttribute("data-mag-index"), 10);
        if (idx === magIndex) return;
        magIndex = idx;
        nav.querySelectorAll(".mag-entry").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-current", on ? "true" : "false");
        });
        renderCourseworkDetail(folder, fi, idx);
        if (window.innerWidth <= 900) {
          var stage = $(".mag-stage");
          if (stage) stage.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
  }

  function renderCourseworkDetail(folder, fi, idx) {
    var it = (folder.items || [])[idx];
    if (!it) return;
    var b = "folders." + fi + ".items." + idx;
    var total = (folder.items || []).length;
    var files = it.files || [];
    var num = String(idx + 1).padStart(2, "0");

    var fileHtml = files.map(function (fl, ci) {
      var fb = b + ".files." + ci;
      var pageUrl = esc(fl.page) + (fl.page && fl.page.indexOf("?") >= 0 ? "&" : "?") + "v=20261202a";
      var docUrl = esc(fl.page ? fl.page.replace(/\.html$/, ".docx") : "");
      return '<article class="course-file">' +
        '<div class="course-file-head">' +
          '<span class="course-file-no" data-edit="' + fb + '.date">' + esc(fl.date || "") + '</span>' +
          '<span class="course-file-badge">DOCX</span>' +
        '</div>' +
        '<h4 class="course-file-title" data-edit="' + fb + '.title">' + esc(fl.title || "") + '</h4>' +
        '<p class="course-file-desc" data-edit="' + fb + '.desc">' + esc(fl.desc || "") + '</p>' +
        '<div class="course-file-acts">' +
          '<a class="course-btn primary" href="' + pageUrl + '" target="_blank" rel="noopener">在线查看作业内容 ' + icon("external") + '</a>' +
          (docUrl ? '<a class="course-btn" href="' + docUrl + '" download>下载原始 Word</a>' : '') +
        '</div>' +
      '</article>';
    }).join("");

    var fields = (it.fields || []).map(function (f, kk) {
      var val = Array.isArray(f.v)
        ? '<ul class="f-list">' + f.v.map(function (x, li) { return '<li data-edit="' + b + ".fields." + kk + ".v." + li + '">' + markTodo(esc(x)) + '</li>'; }).join("") + '</ul>'
        : '<span class="f-val" data-edit="' + b + ".fields." + kk + '.v">' + markTodo(esc(f.v)) + '</span>';
      return '<div class="f-row"><div class="f-k" data-edit="' + b + ".fields." + kk + '.k">' + esc(f.k) + '</div><div class="f-v">' + val + '</div></div>';
    }).join("");

    var tags = (it.tags || []).length
      ? '<div class="f-tags">' + it.tags.map(function (t, tt) { return '<span data-edit="' + b + ".tags." + tt + '">' + esc(t) + '</span>'; }).join("") + '</div>'
      : "";

    $("#magPaper").innerHTML =
      '<div class="mag-paper-head">' +
        '<div class="mag-paper-no">' + num + '</div>' +
        '<div class="mag-paper-kicker"><span class="item-type" data-edit="' + b + '.type">' + esc(it.type || "COURSE") + '</span>' +
        '<span class="mag-paper-sticky" data-deco="paper-tape"></span></div>' +
      '</div>' +
      '<h3 class="item-title" data-edit="' + b + '.title">' + esc(it.title || "") + '</h3>' +
      (it.meta ? '<div class="item-meta" data-edit="' + b + '.meta">' + esc(it.meta) + '</div>' : '') +
      (fields ? '<div class="f-fields">' + fields + '</div>' : '') +
      tags +
      '<div class="course-section-label">ASSIGNMENTS · 课程作业文件（' + files.length + '）</div>' +
      '<div class="course-files">' + fileHtml + '</div>';

    $("#magPaper").classList.remove("has-case");
    $("#magPaper").classList.add("has-course");
    $("#magFolio").textContent = "FILE " + num + " / " + String(total).padStart(2, "0");
    applyStyles();
    document.dispatchEvent(new CustomEvent("archive:rendered"));
  }

  /* 技能特长袋：左栏分类（海报/物料/视频/绘画），右栏作品墙（图片+视频） */
  function isVideoSrc(src) {
    return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(src || "");
  }
  function renderSkillsNav(folder, fi) {
    var nav = $("#magIndex");
    var items = folder.items || [];
    $("#magTotal").textContent = String(items.length).padStart(2, "0") + " SKILLS";
    var html = '<div class="mag-group">PORTFOLIO · 作品分类</div>';
    items.forEach(function (it, i) {
      var b = "folders." + fi + ".items." + i;
      var count = (it.works || []).length;
      html += '<button type="button" class="mag-entry cert-entry' + (i === magIndex ? " is-active" : "") + '" data-mag-index="' + i + '"' +
        ' aria-current="' + (i === magIndex ? "true" : "false") + '">' +
        '<span class="mag-entry-no">' + String(i + 1).padStart(2, "0") + '</span>' +
        '<span class="mag-entry-main">' +
          '<span class="mag-entry-type">' + esc(it.type || "SKILL") + '</span>' +
          '<span class="mag-entry-title" data-mirror-of="' + b + '.title">' + esc(it.title || "") + '</span>' +
          (it.meta ? '<span class="mag-entry-meta" data-mirror-of="' + b + '.meta">' + esc(it.meta) + '</span>' : '') +
          '<span class="mag-entry-brief">' + (count ? count + " 件作品" : (it.title === "综合技能" ? "详情见作品集其他部分" : "作品整理中")) + '</span>' +
        '</span>' +
        '<span class="mag-entry-arrow">↗</span>' +
      '</button>';
    });
    nav.innerHTML = html;

    nav.querySelectorAll(".mag-entry").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (window.__editorDragged) { window.__editorDragged = false; return; }
        var idx = parseInt(btn.getAttribute("data-mag-index"), 10);
        if (idx === magIndex) return;
        magIndex = idx;
        nav.querySelectorAll(".mag-entry").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-current", on ? "true" : "false");
        });
        renderSkillsDetail(folder, fi, idx);
        if (window.innerWidth <= 900) {
          var stage = $(".mag-stage");
          if (stage) stage.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
  }

  function renderSkillsDetail(folder, fi, idx) {
    var it = (folder.items || [])[idx];
    if (!it) return;
    var b = "folders." + fi + ".items." + idx;
    var total = (folder.items || []).length;
    var works = it.works || [];
    var num = String(idx + 1).padStart(2, "0");

    var workHtml = works.map(function (w, wi) {
      var wb = b + ".works." + wi;
      var name = esc(w.name || "");
      var no = String(wi + 1).padStart(2, "0");
      // 链接类作品（公众号推文 / 视频剪辑）：整卡可点击，新标签打开原文
      if (w.link) {
        var link = esc(w.link);
        var isVideo = w.kind === "video";
        var cover = esc(w.cover || "");
        var frameInner;
        if (isVideo && cover) {
          // 有封面：铺满封面图 + 遮罩 + 播放按钮 + 观看角标
          frameInner =
            '<img class="work-cover-img" src="' + cover + '" alt="' + name + '" loading="lazy">' +
            '<span class="work-cover-shade"></span>' +
            '<span class="work-cover-play">▶</span>' +
            '<span class="work-cover-badge">观看视频 ↗</span>';
        } else {
          frameInner =
            '<span class="work-link-icon">' + (isVideo ? '▶' : '✦') + '</span>' +
            '<span class="work-link-label">' + (isVideo ? '视频剪辑' : '公众号推文') + '</span>' +
            '<span class="work-link-cta">' + (isVideo ? '观看视频 ↗' : '阅读原文 ↗') + '</span>';
        }
        return '<a class="work-card work-link-card' + (isVideo ? ' work-video-link' : '') + (isVideo && cover ? ' work-has-cover' : '') + '" href="' + link + '" target="_blank" rel="noopener noreferrer">' +
          '<div class="work-media-frame work-link-frame">' + frameInner + '</div>' +
          '<figcaption>' +
            '<span class="work-name">' + name + '</span>' +
            '<span class="work-no">' + no + '</span>' +
          '</figcaption>' +
        '</a>';
      }
      var src = esc(w.src || "");
      var media = isVideoSrc(w.src)
        ? '<video src="' + src + '" controls playsinline preload="metadata"></video>'
        : '<img src="' + src + '" alt="' + name + '" loading="lazy">';
      return '<figure class="work-card">' +
        '<div class="work-media-frame">' + media + '</div>' +
        '<figcaption>' +
          '<span class="work-name" data-edit="' + wb + '.name">' + name + '</span>' +
          '<span class="work-no">' + no + '</span>' +
        '</figcaption>' +
      '</figure>';
    }).join("");

    var emptyHtml = works.length
      ? ""
      : '<div class="work-empty"><span class="work-empty-icon">✦</span><p>' +
        (it.title === "综合技能" ? "详情见作品集其他部分" : "作品整理中，马上呈现") + '</p></div>';

    var fields = (it.fields || []).map(function (f, kk) {
      var val = Array.isArray(f.v)
        ? '<ul class="f-list">' + f.v.map(function (x, li) { return '<li data-edit="' + b + ".fields." + kk + ".v." + li + '">' + markTodo(esc(x)) + '</li>'; }).join("") + '</ul>'
        : '<span class="f-val" data-edit="' + b + ".fields." + kk + '.v">' + markTodo(esc(f.v)) + '</span>';
      return '<div class="f-row"><div class="f-k" data-edit="' + b + ".fields." + kk + '.k">' + esc(f.k) + '</div><div class="f-v">' + val + '</div></div>';
    }).join("");

    var tags = (it.tags || []).length
      ? '<div class="f-tags">' + it.tags.map(function (t, tt) { return '<span data-edit="' + b + ".tags." + tt + '">' + esc(t) + '</span>'; }).join("") + '</div>'
      : "";

    $("#magPaper").innerHTML =
      '<div class="mag-paper-head">' +
        '<div class="mag-paper-no">' + num + '</div>' +
        '<div class="mag-paper-kicker">' +
          '<span class="item-type" data-edit="' + b + '.type">' + esc(it.type || "SKILL") + '</span>' +
          '<span class="mag-paper-sticky" data-deco="paper-tape"></span>' +
        '</div>' +
      '</div>' +
      '<h3 class="item-title" data-edit="' + b + '.title">' + esc(it.title || "") + '</h3>' +
      (it.meta ? '<div class="item-meta" data-edit="' + b + '.meta">' + esc(it.meta) + '</div>' : '') +
      (fields ? '<div class="f-fields">' + fields + '</div>' : '') +
      tags +
      '<div class="course-section-label">GALLERY · 作品展示（' + works.length + '）</div>' +
      '<div class="work-wall">' + workHtml + emptyHtml + '</div>';

    $("#magPaper").classList.remove("has-case");
    $("#magPaper").classList.add("has-certs");
    $("#magFolio").textContent = "FILE " + num + " / " + String(total).padStart(2, "0");
    applyStyles();
    document.dispatchEvent(new CustomEvent("archive:rendered"));
  }

  function renderItems(folder, fi) {
    magFolderId = folder.id;
    var root = $("#itemGrid");
    root.style.setProperty("--mag-accent", folder.accent || "#a9762f");
    root.style.setProperty("--mag-sticky", folder.sticky || "#fff0c2");
    if (folder.id === "honors") {
      renderHonorsNav(folder, fi);
      renderHonorsDetail(folder, fi, magIndex);
      return;
    }
    if (folder.id === "education") {
      renderCourseworkNav(folder, fi);
      renderCourseworkDetail(folder, fi, magIndex);
      return;
    }
    if (folder.id === "skills") {
      renderSkillsNav(folder, fi);
      renderSkillsDetail(folder, fi, magIndex);
      return;
    }
    renderMagNav(folder, fi);
    renderMagDetail(folder, fi, magIndex);
  }

  /* 编辑改字后同步左侧索引里的镜像文本（不触发整页重绘） */
  function syncMirror(path, val) {
    document.querySelectorAll("[data-mirror-of]").forEach(function (el) {
      if (el.getAttribute("data-mirror-of") === path) el.textContent = val;
    });
  }

  /* ---------- 视图切换 ---------- */
  function showView(name) {
    if (name === "home") {
      viewDetail.classList.remove("active", "closing");
      viewDetail.setAttribute("aria-hidden", "true");
      viewHome.classList.add("active");
      viewHome.removeAttribute("aria-hidden");
      breadcrumb.classList.remove("detail-mode");
      crumbCurrent.textContent = "全部文件夹";
      currentFolderId = null;
    } else {
      viewHome.classList.remove("active", "closing");
      viewHome.querySelectorAll(".folder").forEach(function (f) { f.classList.remove("is-opening"); });
      viewHome.setAttribute("aria-hidden", "true");
      viewDetail.classList.add("active");
      viewDetail.removeAttribute("aria-hidden");
      breadcrumb.classList.add("detail-mode");
    }
    window.scrollTo({ top: 0, behavior: "auto" });
    // 通知编辑器重新绑定 uid / 重新套用编辑覆盖（浏览态无监听者，零影响）
    document.dispatchEvent(new CustomEvent("archive:rendered"));
  }

  function fillDetail(f, fi) {
    // 首次进入或切换文件夹时选中第一条；同一文件夹内重绘保留当前选择
    if (magFolderId !== f.id || magIndex >= (f.items || []).length) magIndex = 0;
    $("#detailIndex").textContent = f.index;
    $("#detailIndex").setAttribute("data-edit", "folders." + fi + ".index");
    $("#detailTitle").textContent = f.title;
    $("#detailTitle").setAttribute("data-edit", "folders." + fi + ".title");
    $("#detailSubtitle").textContent = f.subtitle || f.en || "";
    $("#detailSubtitle").setAttribute("data-edit", "folders." + fi + ".subtitle");
    $("#detailCount").textContent = (f.count || (f.items || []).length) + " ITEMS · " + f.en;
    crumbCurrent.textContent = f.index + " " + f.title;
    renderItems(f, fi);
  }

  function openFolder(id) {
    if (navLocked()) return;
    var r = findFolder(id);
    if (!r.f) return;
    currentFolderId = id;
    fillDetail(r.f, r.i);
    showView("detail");
    currentFolderId = id;
    history.pushState({ folder: id }, "", "#" + id);
  }

  var closing = false;
  function goHome(push) {
    if (navLocked()) return;
    if (push == null) push = true;
    if (closing) return;
    if (viewDetail.classList.contains("active")) {
      closing = true;
      viewDetail.classList.add("closing");
      setTimeout(function () { showView("home"); closing = false; }, 200);
    } else {
      showView("home");
    }
    if (push) history.pushState({ folder: null }, "", location.pathname + location.search);
  }

  function routeFromHash() {
    if (navLocked()) return;
    var id = location.hash.replace("#", "");
    if (id && (D.folders || []).some(function (f) { return f.id === id; })) openFolderSilent(id);
    else goHome(false);
  }
  function openFolderSilent(id) {
    var r = findFolder(id);
    if (!r.f) return goHome(false);
    fillDetail(r.f, r.i);
    showView("detail");
    currentFolderId = id;
  }

  /* ---------- 全量重渲染（编辑操作后调用） ---------- */
  function rerender() {
    renderSiteText();
    renderFolderWall();
    if (currentFolderId) openFolderSilent(currentFolderId);
    else showView("home");
    applyStyles();
    document.dispatchEvent(new CustomEvent("archive:rendered"));
  }

  /* ---------- 暴露给编辑器的 API ---------- */
  window.ArchiveApp = {
    data: D,
    getByPath: getByPath,
    setEditValue: function (path, val) {
      var ok = setByPath(path, val);
      if (!ok) return false;
      // 实时同步当前页面上所有指向该路径的元素，避免只改数据不改视图
      try {
        document.querySelectorAll('[data-edit]').forEach(function (el) {
          if (el.getAttribute("data-edit") === path && el.getAttribute("contenteditable") !== "true") {
            el.textContent = val;
          }
        });
      } catch (e) {}
      syncMirror(path, val);
      saveData();
      return true;
    },
    syncMirror: syncMirror,
    getStyle: function (path) { return styleOverrides[path] || {}; },
    setStyle: function (path, patch) {
      styleOverrides[path] = Object.assign({}, styleOverrides[path], patch);
      applyStyles(); saveStyles();
    },
    clearStyle: function (path) { delete styleOverrides[path]; applyStyles(); saveStyles(); },
    addAsset: function (folderId, item) {
      var r = findFolder(folderId);
      if (!r.f) return false;
      r.f.items = r.f.items || [];
      r.f.items.push(item);
      r.f.count = r.f.items.length;
      saveData(); rerender(); return true;
    },
    updateItem: function (folderId, itemIdx, patch) {
      var r = findFolder(folderId);
      if (!r.f || !r.f.items[itemIdx]) return false;
      Object.assign(r.f.items[itemIdx], patch);
      saveData(); rerender(); return true;
    },
    removeItem: function (folderId, itemIdx) {
      var r = findFolder(folderId);
      if (!r.f || !r.f.items[itemIdx]) return false;
      r.f.items.splice(itemIdx, 1);
      r.f.count = r.f.items.length;
      saveData(); rerender(); return true;
    },
    saveData: saveData,
    exportData: exportData,
    importData: importData,
    resetEdits: resetEdits,
    rerender: rerender,
    applyStyles: applyStyles,
    getCurrentFolderId: function () { return currentFolderId; },
    goHome: goHome,
    isDirty: function () { return !!localStorage.getItem(LS_DATA); }
  };

  /* ---------- 事件绑定 ---------- */
  crumbHome.addEventListener("click", function () { goHome(); });
  $("#backBtn").addEventListener("click", function () { goHome(); });
  $("#backBtnBottom").addEventListener("click", function () { goHome(); });
  $("#brandBtn").addEventListener("click", function () { goHome(); });
  window.addEventListener("popstate", function () {
    if (navLocked()) {
      // 浏览器前进/后退也不允许改变当前页面：把地址恢复为锁定时的页面
      var target = currentFolderId ? "#" + currentFolderId : location.pathname + location.search;
      history.pushState({ folder: currentFolderId || null }, "", target);
      return;
    }
    routeFromHash();
  });

  /* ---------- 启动 ---------- */
  renderSiteText();
  renderFolderWall();
  routeFromHash();
  applyStyles();
})();
