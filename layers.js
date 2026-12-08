/* ==========================================================================
 *  Archive Layers · 图层管理
 *  依赖 editor.js 暴露的 window.ArchiveEditor。图层树由当前 DOM 实时生成，
 *  名称 / 显隐 / 顺序 / 分组等变更写入 editor state，随撤销重做与导入导出持久化。
 * ========================================================================== */
(function () {
  "use strict";
  var E = window.ArchiveEditor;
  if (!E) { console.error("ArchiveEditor 未就绪，图层模块无法启动"); return; }
  var S = E.layers;
  var D = (window.ArchiveApp && window.ArchiveApp.data) || {};
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (ch) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]; }); };
  var panel = null, treeCache = [];

  var DECO_NAMES = {
    tab: "标签页", dots: "圆点组", dot: "标签圆点", "tab-prefix": "ARCHIVE 文字",
    clip: "回形针 / 樱桃", tape: "胶带", ear: "文件夹侧耳", "index-en": "索引英文",
    arrow: "手写箭头", "count-unit": "ITEMS 文字", "item-tape": "卡片胶带"
  };
  var SITE_NAMES = {
    brandMark: "品牌名", partLabel: "分区标签", homeTitle: "主标题",
    homeSubtitle: "副标题", credit: "页脚署名", hint: "提示文案"
  };
  var FIELD_NAMES = {
    index: "索引编号", title: "分类标题", subtitle: "分类副标题",
    note: "手写标题", en: "英文标签", count: "条目数量"
  };

  /* ---------- 图层集合 ---------- */
  function roots() { return [$(".topbar"), $("#viewHome"), $("#viewDetail")].filter(Boolean); }
  function isLayer(el) {
    if (!el.hasAttribute("data-uid")) return false;
    if (el.hasAttribute("data-edit") || el.hasAttribute("data-deco") || el.hasAttribute("data-added")) return true;
    var c = typeof el.className === "string" ? el.className.trim() : "";
    return !!c && c !== "icon";
  }
  function collect() {
    var list = [];
    roots().forEach(function (root) {
      walk(root, null);
      function walk(el, parentUid) {
        if (el.nodeType !== 1) return;
        var uid = el.getAttribute("data-uid");
        var isL = isLayer(el);
        var next = parentUid;
        if (isL && uid) { list.push({ uid: uid, el: el, parentUid: parentUid }); next = uid; }
        for (var i = 0; i < el.children.length; i++) walk(el.children[i], next);
      }
    });
    return list;
  }
  function labelOf(l) {
    var m = S.meta[l.uid];
    if (m && m.name) return m.name;
    var deco = l.el.getAttribute("data-deco");
    if (deco) return DECO_NAMES[deco] || deco;
    var edit = l.el.getAttribute("data-edit") || "";
    var parts = edit.split(".");
    if (parts[0] === "site") return SITE_NAMES[parts[1]] || parts[1] || "站点文字";
    if (parts[0] === "folders" && parts.length > 2) {
      var f = D.folders && D.folders[parseInt(parts[1], 10)];
      if (parts[2] === "items" && parts[4] && f) {
        var it = f.items && f.items[parseInt(parts[3], 10)];
        return (it && it.title) ? it.title + " · 内容" : "条目内容";
      }
      if (f && FIELD_NAMES[parts[2]]) return f.title + " · " + FIELD_NAMES[parts[2]];
      if (parts[2] === "fields") return "字段内容";
      if (parts[2] === "tags") return "标签";
      return f ? f.title : "分类";
    }
    var cls = typeof l.el.className === "string" ? l.el.className.trim().split(/\s+/)[0] : "";
    return cls || l.el.tagName.toLowerCase();
  }
  function buildTree() {
    var list = collect();
    var nodes = {}, top = [];
    list.forEach(function (l) {
      nodes[l.uid] = { type: "layer", key: l.uid, uid: l.uid, el: l.el, parentUid: l.parentUid, children: [], name: labelOf(l) };
    });
    Object.keys(S.groups).forEach(function (gid) {
      var g = S.groups[gid];
      nodes[gid] = { type: "group", key: gid, id: gid, parentUid: g.parentUid, children: [], name: g.name || ("图层组 " + gid.slice(4)) };
    });
    // 先把组节点挂到其父图层上，再处理组内成员
    Object.keys(S.groups).forEach(function (gid) {
      var gn = nodes[gid];
      if (!gn) return;
      var p = gn.parentUid;
      if (!p || !nodes[p]) top.push(gn);
      else nodes[p].children.push(gn);
    });
    Object.keys(S.groups).forEach(function (gid) {
      var g = S.groups[gid], gn = nodes[gid];
      if (!gn) return;
      (g.children || []).forEach(function (uid) {
        if (!nodes[uid]) return;
        nodes[uid].parentUid = gid; // 树中归属改为组
        gn.children.push(nodes[uid]);
      });
    });
    list.forEach(function (l) {
      if (S.groupOf[l.uid]) return;
      var n = nodes[l.uid];
      if (!n) return;
      if (!n.parentUid) { top.push(n); return; }
      var p = nodes[n.parentUid];
      if (p) p.children.push(n);
      else top.push(n); // 父级不是图层，提升到顶层
    });
    sortNodes(top, "#root");
    return top;
  }
  function sortNodes(arr, bucket) {
    var ord = S.order[bucket];
    if (ord && ord.length) {
      arr.sort(function (a, b) {
        var ia = ord.indexOf(a.key), ib = ord.indexOf(b.key);
        if (ia < 0) ia = 1e8 + arr.indexOf(a);
        if (ib < 0) ib = 1e8 + arr.indexOf(b);
        return ia - ib;
      });
    }
    arr.forEach(function (n) { if (n.children.length) sortNodes(n.children, n.key); });
  }
  function findNode(arr, key) {
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].key === key) return arr[i];
      var r = findNode(arr[i].children, key);
      if (r) return r;
    }
    return null;
  }
  function countNodes(arr) {
    return arr.reduce(function (s, n) { return s + 1 + countNodes(n.children); }, 0);
  }

  /* ---------- 显隐 ---------- */
  function isHidden(uid) {
    var m = S.meta[uid];
    if (m && m.hidden) return true;
    var gid = S.groupOf[uid];
    return !!(gid && S.groups[gid] && S.groups[gid].hidden);
  }
  function hiddenOf(n) {
    return n.type === "group" ? !!(S.groups[n.id] && S.groups[n.id].hidden) : isHidden(n.uid);
  }

  /* ---------- z 顺序 ---------- */
  function setZ(uid, z) {
    var el = E.findByUid(uid);
    if (!el) return;
    el.style.zIndex = String(z);
    el.setAttribute("data-lp-z", "1");
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
  }
  function applyZ() {
    Object.keys(S.order).forEach(function (scope) {
      var arr = S.order[scope] || [];
      arr.forEach(function (key, i) {
        if (key.indexOf("grp-") === 0) {
          var g = S.groups[key];
          if (!g) return;
          (g.children || []).forEach(function (uid, j) { setZ(uid, 500 + (i + 1) * 10 + j); });
        } else setZ(key, i + 1);
      });
    });
  }
  function siblingsOf(scope) {
    if (scope === "#root") return treeCache.map(function (n) { return n.key; });
    var p = findNode(treeCache, scope);
    return p ? p.children.map(function (n) { return n.key; }) : [];
  }
  function zOrder(kind) {
    var sel = E.getSelected().slice();
    if (!sel.length) { E.toast("请先选择图层"); return; }
    E.pushHistory();
    sel.forEach(function (key) {
      var n = findNode(treeCache, key);
      if (!n) return;
      var scope = n.parentUid || "#root";
      var sibs = siblingsOf(scope);
      var arr = S.order[scope];
      if (!arr) { arr = sibs.slice(); S.order[scope] = arr; }
      sibs.forEach(function (k) { if (arr.indexOf(k) < 0) arr.push(k); });
      var i = arr.indexOf(key);
      if (i < 0) { arr.push(key); i = arr.length - 1; }
      arr.splice(i, 1);
      var ni = kind === "back" ? 0
        : kind === "front" ? arr.length
        : kind === "up" ? Math.min(arr.length, i + 1)
        : Math.max(0, i - 1);
      arr.splice(ni, 0, key);
    });
    E.save(); E.applyAll(); E.toast("图层前后顺序已更新");
  }

  /* ---------- 建组 / 取消建组 ---------- */
  function groupSelected() {
    var uids = E.getSelected().filter(function (u) { return u.indexOf("grp-") !== 0 && !!E.findByUid(u); });
    if (uids.length < 2) { E.toast("请至少选择两个元素再建组"); return; }
    var parents = uids.map(function (u) {
      var n = findNode(treeCache, u);
      return n ? (n.parentUid || "#root") : null;
    });
    if (parents.some(function (p) { return p !== parents[0]; })) {
      E.toast("请选择同一层级内的元素建组"); return;
    }
    E.pushHistory();
    var gid = "grp-" + (S.seq++);
    S.groups[gid] = {
      id: gid, name: "图层组 " + (Object.keys(S.groups).length + 1),
      parentUid: parents[0], children: uids.slice(), hidden: false, collapsed: false
    };
    uids.forEach(function (u) { S.groupOf[u] = gid; });
    var arr = S.order[parents[0]];
    if (arr) {
      var idx = uids.map(function (u) { return arr.indexOf(u); }).filter(function (i) { return i >= 0; });
      var at = idx.length ? Math.min.apply(null, idx) : arr.length;
      S.order[parents[0]] = arr.filter(function (k) { return uids.indexOf(k) < 0; });
      S.order[parents[0]].splice(Math.min(at, S.order[parents[0]].length), 0, gid);
    }
    S.order[gid] = uids.slice();
    E.select(null); E.save(); E.applyAll(); E.toast("已建组，可在图层树中展开");
  }
  function ungroup() {
    var sel = E.getSelected(), gid = null;
    if (sel.length === 1 && S.groups[sel[0]]) gid = sel[0];
    else if (sel.length) gid = S.groupOf[sel[sel.length - 1]];
    if (!gid || !S.groups[gid]) { E.toast("请先选中组或组内元素"); return; }
    E.pushHistory();
    var g = S.groups[gid];
    (g.children || []).forEach(function (u) { delete S.groupOf[u]; });
    var arr = S.order[g.parentUid];
    if (arr) {
      var i = arr.indexOf(gid);
      if (i >= 0) {
        arr.splice(i, 1);
        (g.children || []).forEach(function (u, j) { if (arr.indexOf(u) < 0) arr.splice(i + j, 0, u); });
      } else (g.children || []).forEach(function (u) { if (arr.indexOf(u) < 0) arr.push(u); });
    }
    delete S.order[gid]; delete S.groups[gid];
    E.select(null); E.save(); E.applyAll(); E.toast("已取消建组");
  }

  /* ---------- 面板 ---------- */
  function buildPanel() {
    panel = document.createElement("div");
    panel.id = "layerPanel"; panel.className = "lp"; panel.hidden = true;
    panel.innerHTML =
      '<div class="lp-head"><b>图层</b><span class="lp-count"></span><button type="button" class="lp-close" title="关闭">×</button></div>' +
      '<div class="lp-tools">' +
        '<button type="button" data-lp="up" title="上移一层">↑</button>' +
        '<button type="button" data-lp="down" title="下移一层">↓</button>' +
        '<button type="button" data-lp="front" title="置顶">⇈ 顶</button>' +
        '<button type="button" data-lp="back" title="置底">⇊ 底</button>' +
      '</div>' +
      '<div class="lp-tools lp-tools-2">' +
        '<button type="button" data-lp="group" title="把多选元素建为一组">＋ 建组</button>' +
        '<button type="button" data-lp="ungroup" title="撤销所选元素的分组">－ 取消建组</button>' +
      '</div>' +
      '<div class="lp-tree"></div>' +
      '<div class="lp-foot">Ctrl / Shift 多选 · 双击名称重命名</div>';
    document.body.appendChild(panel);
    $(".lp-close", panel).addEventListener("click", function () { toggle(false); });
    $$("[data-lp]", panel).forEach(function (b) {
      b.addEventListener("click", function () {
        var a = b.dataset.lp;
        if (a === "up" || a === "down" || a === "front" || a === "back") zOrder(a);
        else if (a === "group") groupSelected();
        else if (a === "ungroup") ungroup();
      });
    });
  }
  function rowHtml(n, depth) {
    var sel = E.getSelected().indexOf(n.key) >= 0 ||
      (n.type === "group" && n.children.some(function (c) { return E.getSelected().indexOf(c.key) >= 0; }));
    var hid = hiddenOf(n);
    var collapsed = n.type === "group" && S.groups[n.id] && S.groups[n.id].collapsed;
    var caret = n.children.length
      ? '<span class="lp-caret' + (collapsed ? " collapsed" : "") + '" data-op="caret">▾</span>'
      : '<span class="lp-caret ph"></span>';
    return '<div class="lp-row' + (sel ? " sel" : "") + (hid ? " is-hidden" : "") + (n.type === "group" ? " is-group" : "") +
      '" data-key="' + esc(n.key) + '" style="padding-left:' + (5 + depth * 13) + 'px">' +
      caret + '<button type="button" class="lp-eye" data-op="eye" title="显示 / 隐藏">' + (hid ? "🚫" : "👁") + '</button>' +
      '<span class="lp-name" data-op="name" title="双击重命名">' + esc(n.name) + '</span>' +
      (n.type === "group" ? '<span class="lp-badge">组</span>' : '') + '</div>' +
      (collapsed ? "" : n.children.map(function (c) { return rowHtml(c, depth + 1); }).join(""));
  }
  function render() {
    if (!panel) return;
    treeCache = buildTree();
    $(".lp-count", panel).textContent = countNodes(treeCache) + " 层";
    var html = treeCache.map(function (n) { return rowHtml(n, 0); }).join("");
    $(".lp-tree", panel).innerHTML = html || '<div class="lp-empty">当前页面暂无图层</div>';
    bindRows();
  }
  function bindRows() {
    $$(".lp-row", panel).forEach(function (row) {
      var key = row.getAttribute("data-key");
      row.addEventListener("click", function (e) {
        if (e.target.closest('[data-op="eye"]')) { e.stopPropagation(); toggleHidden(key); return; }
        if (e.target.closest('[data-op="caret"]')) { e.stopPropagation(); toggleCollapse(key); return; }
        var n = findNode(treeCache, key);
        if (!n) return;
        if (n.type === "group") {
          E.select(null);
          n.children.forEach(function (c) { E.select(c.key, true); });
        } else E.select(key, e.ctrlKey || e.metaKey || e.shiftKey);
        updateHighlight();
      });
      row.addEventListener("dblclick", function (e) {
        if (e.target.closest('[data-op="name"]')) { e.preventDefault(); beginRename(key, row); }
      });
    });
  }
  function updateHighlight() {
    if (!panel) return;
    var sel = E.getSelected();
    $$(".lp-row", panel).forEach(function (row) {
      var key = row.getAttribute("data-key"), n = findNode(treeCache, key);
      var on = sel.indexOf(key) >= 0 ||
        (n && n.type === "group" && n.children.some(function (c) { return sel.indexOf(c.key) >= 0; }));
      row.classList.toggle("sel", !!on);
    });
  }
  function toggleHidden(key) {
    E.pushHistory();
    if (S.groups[key]) S.groups[key].hidden = !S.groups[key].hidden;
    else { var m = S.meta[key] || (S.meta[key] = {}); m.hidden = !m.hidden; }
    E.save(); E.applyAll();
  }
  function toggleCollapse(key) {
    if (!S.groups[key]) return;
    E.pushHistory();
    S.groups[key].collapsed = !S.groups[key].collapsed;
    E.save(); render();
  }
  function beginRename(key, row) {
    var n = findNode(treeCache, key);
    var span = $(".lp-name", row);
    if (!n || !span) return;
    var old = n.name;
    span.innerHTML = '<input class="lp-input" value="' + esc(old) + '">';
    var input = $(".lp-input", span);
    input.focus(); input.select();
    var done = false;
    function commit(apply) {
      if (done) return; done = true;
      var val = input.value.trim();
      span.textContent = old;
      if (apply && val && val !== old) {
        E.pushHistory();
        if (n.type === "group") S.groups[n.id].name = val;
        else { var m = S.meta[n.uid] || (S.meta[n.uid] = {}); m.name = val; }
        E.save(); render(); E.toast("图层已重命名");
      }
    }
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); commit(true); }
      if (e.key === "Escape") { e.preventDefault(); commit(false); }
    });
    input.addEventListener("blur", function () { commit(true); }, { once: true });
  }

  /* ---------- 对外接口 ---------- */
  function toggle(force) {
    if (!panel) buildPanel();
    var show = force == null ? panel.hidden : !!force;
    panel.hidden = !show;
    if (show) render();
  }
  function sync() { applyZ(); render(); }
  function onSelectionChange() { updateHighlight(); }
  function onEditingChange(on) {
    if (!panel) buildPanel();
    panel.hidden = !on;
    if (on) render();
  }

  window.ArchiveLayers = {
    isHidden: isHidden,
    sync: sync,
    onSelectionChange: onSelectionChange,
    onEditingChange: onEditingChange,
    toggle: toggle,
    render: render
  };
})();
