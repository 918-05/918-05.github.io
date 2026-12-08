/* ==========================================================================
 *  Cloud Sync · 把作品集内容与编辑状态保存到云端，所有人打开同一链接可见
 *  - 依赖 WorkBuddy Cloud SDK（CDN 全局 WorkBuddyCloud）与已加载的 app/editor
 *  - 页面加载时读取云端 site_content（id='main'）覆盖本地数据并重渲染
 *  - 编辑保存时把 data + edit 写回云端（防抖 + 显式立即保存）
 *  - 云端不可用时静默回退本地 localStorage，浏览体验不受影响
 * ========================================================================== */
(function () {
  "use strict";

  var A = window.ArchiveApp;
  var E = window.ArchiveEditor;
  var CFG = {
    endpoint: "https://zhangxinyu-archive.app.workbuddy.host",
    publishableKey: "wbpk_OcUfakwGB2JrDmRgK3BNoG_Q2UffR7yp9E4kEWO7M1dGYac514sWglJ"
  };
  var TABLE = "site_content";
  var ROW_ID = "main";
  var LS_DATA = "archive.edit.data.v1";
  var LS_EDIT = "archive.editor.v2";

  var cloud = null;
  var ready = false;
  var readyCbs = [];
  var pushTimer = null;
  var pushing = false;
  var lastPushAt = 0;

  function markReady() {
    ready = true;
    readyCbs.splice(0).forEach(function (cb) { try { cb(); } catch (e) {} });
  }
  function whenReady(cb) { if (ready) cb(); else readyCbs.push(cb); }
  function replaceObj(target, src) {
    Object.keys(target).forEach(function (k) { delete target[k]; });
    Object.keys(src).forEach(function (k) { target[k] = src[k]; });
  }
  function normalizeLayers() {
    if (!E.state.layers) E.state.layers = {};
    var l = E.state.layers;
    if (!l.meta) l.meta = {};
    if (!l.order) l.order = {};
    if (!l.groups) l.groups = {};
    if (!l.groupOf) l.groupOf = {};
    if (!l.seq) l.seq = 1;
  }
  function toast(msg) { if (E && E.toast) E.toast(msg); }

  /* ---------- 初始化 SDK ---------- */
  try {
    if (!window.WorkBuddyCloud) throw new Error("云 SDK 未加载");
    cloud = window.WorkBuddyCloud.createWorkBuddyCloud(CFG);
  } catch (e) {
    console.warn("云服务不可用，使用本地存储", e);
    markReady();
  }

  /* ---------- 写入云端 ---------- */
  function push(force) {
    if (!cloud || !A || !E) return Promise.resolve(false);
    if (pushing) return Promise.resolve(false);
    var now = Date.now();
    if (!force && now - lastPushAt < 800) return Promise.resolve(false);
    pushing = true;
    lastPushAt = now;
    var payload = {
      id: ROW_ID,
      data: A.data,
      edit: E.state,
      updated_at: new Date().toISOString()
    };
    return cloud.database.from(TABLE).upsert(payload).select().then(function (res) {
      if (res && res.error) throw res.error;
      return true;
    }).catch(function (e) {
      if (force) toast("云端保存失败，改动已存本机");
      return false;
    }).then(function (ok) { pushing = false; return ok; });
  }
  function schedulePush() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { push(false); }, 1200);
  }
  function pushNow() {
    clearTimeout(pushTimer);
    return push(true);
  }

  /* ---------- 读取云端并覆盖本地 ---------- */
  function pull() {
    if (!cloud || !A || !E) { markReady(); return Promise.resolve(false); }
    return cloud.database.from(TABLE).select("data,edit").eq("id", ROW_ID).maybeSingle()
      .then(function (res) {
        if (res && res.error) throw res.error;
        var row = res && res.data;
        if (!row || !row.data || !Array.isArray(row.data.folders)) { markReady(); return false; }
        // 就地覆盖：保持 app.js 的 D 与 editor 的 state/layers 引用不变
        replaceObj(A.data, row.data);
        // 云端数据可能不含图片素材清单，按静态清单重新合并（幂等）；
        // 若清理了关于我旧图片等残留，写回本地并同步云端
        if (window.mergePortfolioImages && window.mergePortfolioImages()) {
          try { localStorage.setItem(LS_DATA, JSON.stringify(A.data)); } catch (e) {}
          schedulePush();
        }
        // 云端若是旧版项目作品袋，迁移为4个内嵌案例页并写回，避免下次又被旧数据覆盖
        if (window.ensureWorks && window.ensureWorks()) {
          try { localStorage.setItem(LS_DATA, JSON.stringify(A.data)); } catch (e) {}
          schedulePush();
        }
        // 云端若是旧版关于我袋，迁移为精简名片结构并写回（保留用户改过的邮箱/电话）
        if (window.ensureAbout && window.ensureAbout()) {
          try { localStorage.setItem(LS_DATA, JSON.stringify(A.data)); } catch (e) {}
          schedulePush();
        }
        // 云端若是旧版荣誉证书袋，迁移为3个分类证书墙并写回
        if (window.ensureHonors && window.ensureHonors()) {
          try { localStorage.setItem(LS_DATA, JSON.stringify(A.data)); } catch (e) {}
          schedulePush();
        }
        // 云端若是旧版实践经历袋（4段精简条目+散图），迁移为5段完整经历并写回
        if (window.ensureExperience && window.ensureExperience()) {
          try { localStorage.setItem(LS_DATA, JSON.stringify(A.data)); } catch (e) {}
          schedulePush();
        }
        // 云端若仍是旧名「教育背景」，同步改为「课程作业」并写回
        if (window.ensureCoursework && window.ensureCoursework()) {
          try { localStorage.setItem(LS_DATA, JSON.stringify(A.data)); } catch (e) {}
          schedulePush();
        }
        // 云端若是旧版课程作业袋（教育信息条目），迁移为2个课程分类并写回
        if (window.ensureCourseworkFiles && window.ensureCourseworkFiles()) {
          try { localStorage.setItem(LS_DATA, JSON.stringify(A.data)); } catch (e) {}
          schedulePush();
        }
        // 云端若是旧版技能特长袋（纯文字条目），迁移为作品分类结构并写回
        if (window.ensureSkills && window.ensureSkills()) {
          try { localStorage.setItem(LS_DATA, JSON.stringify(A.data)); } catch (e) {}
          schedulePush();
        }
        var oldLayers = E.state.layers;
        replaceObj(E.state, row.edit && row.edit.nodes ? row.edit : { nodes: {}, added: [], seq: 1 });
        replaceObj(oldLayers, (E.state.layers && typeof E.state.layers === "object") ? E.state.layers : {});
        E.state.layers = oldLayers;
        normalizeLayers();
        // 同步本地缓存，避免下次打开闪烁回旧内容
        try { localStorage.setItem(LS_DATA, JSON.stringify(A.data)); } catch (e) {}
        try { localStorage.setItem(LS_EDIT, JSON.stringify(E.state)); } catch (e) {}
        A.rerender();
        if (E.applyAll) E.applyAll();
        markReady();
        return true;
      })
      .catch(function (e) {
        console.warn("读取云端内容失败，使用本地内容", e);
        markReady();
        return false;
      });
  }

  /* ---------- 暴露 API ---------- */
  window.CloudSync = {
    push: pushNow,
    schedulePush: schedulePush,
    isReady: function () { return ready; },
    whenReady: whenReady,
    available: function () { return !!cloud; }
  };

  /* ---------- 启动：先本地渲染已由 app.js 完成，随后异步拉取云端覆盖 ---------- */
  pull();
})();
