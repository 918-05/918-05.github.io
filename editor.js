/* ==========================================================================
 *  Archive Editor v2 · 全元素可视化编辑
 *  - 页面中每个元素都有稳定 uid，覆盖项独立存储（样式 / 内容 / 删除 / 新增）
 *  - 支持拖拽移动、右下角缩放、属性面板、删除、添加文字/图片/链接/素材
 *  - 撤销 / 重做（快照栈）、实时预览、localStorage 持久化、导入导出
 *  - 浏览态零侵入：所有编辑 UI 只在 body.editing 下显示
 * ========================================================================== */
(function () {
  "use strict";
  var A = window.ArchiveApp;
  if (!A) { console.error("ArchiveApp 未就绪"); return; }

  var LS = "archive.editor.v2";
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  /* ---------- 编辑状态 ---------- */
  var state = { nodes: {}, added: [], seq: 1 };
  try {
    var saved = JSON.parse(localStorage.getItem(LS) || "null");
    if (saved && saved.nodes && saved.added) state = saved;
  } catch (e) { console.warn("读取编辑状态失败", e); }
  // 图层状态（向后兼容旧数据）
  if (!state.layers) state.layers = {};
  var L = state.layers;
  if (!L.meta) L.meta = {};
  if (!L.order) L.order = {};
  if (!L.groups) L.groups = {};
  if (!L.groupOf) L.groupOf = {};
  if (!L.seq) L.seq = 1;

  function normalizeLayers() {
    if (!state.layers) state.layers = {};
    var l = state.layers;
    if (!l.meta) l.meta = {};
    if (!l.order) l.order = {};
    if (!l.groups) l.groups = {};
    if (!l.groupOf) l.groupOf = {};
    if (!l.seq) l.seq = 1;
  }
  normalizeLayers();

  var undoStack = [], redoStack = [];
  var editing = false, selectedUid = null, selectedUids = [], drag = null, histTimer = null;

  function save() {
    try { localStorage.setItem(LS, JSON.stringify(state)); }
    catch (e) { console.warn("保存编辑状态失败", e); toast("保存失败：本地存储空间不足"); }
    // 同步到云端（防抖），让所有打开同一链接的人都能看到改动
    if (window.CloudSync && window.CloudSync.schedulePush) window.CloudSync.schedulePush();
  }
  function getNode(uid) {
    if (!state.nodes[uid]) state.nodes[uid] = { s: {}, c: {} };
    if (!state.nodes[uid].s) state.nodes[uid].s = {};
    if (!state.nodes[uid].c) state.nodes[uid].c = {};
    return state.nodes[uid];
  }
  function findByUid(uid) {
    if (!uid) return null;
    return document.querySelector('[data-uid="' + (window.CSS && CSS.escape ? CSS.escape(uid) : uid) + '"]');
  }

  /* ---------- 稳定 uid：根目录 + 结构路径，data-edit / data-id 作为锚点 ---------- */
  function clearUIDs() {
    $$(".topbar, #viewHome, #viewDetail").forEach(function (root) {
      [root].concat($$("*", root)).forEach(function (el) {
        if (!el.hasAttribute("data-added")) el.removeAttribute("data-uid");
      });
    });
  }
  function siblingIndex(el) {
    var p = el.parentElement;
    return p ? Array.prototype.indexOf.call(p.children, el) : 0;
  }
  function assignUIDs() {
    clearUIDs();
    var roots = [
      [$(".topbar"), "top"],
      [$("#viewHome"), "home"],
      [$("#viewDetail"), "detail:" + (A.getCurrentFolderId() || "none")]
    ];
    roots.forEach(function (pair) {
      var root = pair[0], base = pair[1];
      if (!root) return;
      walk(root, base, true);
    });
    function walk(el, uid, isRoot) {
      if (!el || el.nodeType !== 1) return;
      var own = el.getAttribute("data-uid");
      if (!own) {
        if (el.hasAttribute("data-edit")) uid = "path|" + el.getAttribute("data-edit");
        else if (el.hasAttribute("data-id")) uid = "id|" + el.getAttribute("data-id");
        else if (!isRoot) uid = uid + "/" + el.tagName.toLowerCase() + ":" + siblingIndex(el);
        el.setAttribute("data-uid", uid);
      } else uid = own;
      for (var i = 0; i < el.children.length; i++) walk(el.children[i], uid, false);
    }
  }

  /* ---------- 应用覆盖到 DOM ---------- */
  var STYLE_KEYS = ["fontFamily", "fontSize", "color", "fontWeight", "lineHeight", "textAlign",
    "background", "padding", "width", "height", "borderRadius", "opacity", "zIndex"];
  function cssKey(k) { return k.replace(/([A-Z])/g, "-$1").toLowerCase(); }

  function applyToElement(el) {
    var uid = el.getAttribute("data-uid");
    if (!uid) return;
    var n = state.nodes[uid];
    var layerHidden = window.ArchiveLayers && ArchiveLayers.isHidden(uid);
    if ((n && n.del) || layerHidden) { el.style.setProperty("display", "none", "important"); return; }
    if (el.style.getPropertyPriority("display") === "important") el.style.removeProperty("display");

    var s = (n && n.s) || {};
    STYLE_KEYS.forEach(function (k) {
      var v = s[k];
      if (v == null || v === "") el.style.removeProperty(cssKey(k));
      else el.style.setProperty(cssKey(k), String(v));
    });
    el.style.translate = ((s.dx || 0) + "px ") + ((s.dy || 0) + "px");
    if (s.rotate != null && s.rotate !== "") el.style.setProperty("--rot", s.rotate + "deg");
    else el.style.removeProperty("--rot");

    var c = (n && n.c) || {};
    if (c.text != null && el.children.length === 0 && el.tagName !== "IMG") el.textContent = c.text;
    if (c.src != null && el.tagName === "IMG") el.src = c.src;
    if (c.href != null && el.tagName === "A") { el.href = c.href; el.setAttribute("target", "_blank"); }
  }

  /* ---------- 注入用户新增元素 ---------- */
  function injectAdded() {
    $$("[data-added]").forEach(function (el) {
      var uid = el.getAttribute("data-uid");
      if (!state.added.some(function (a) { return a.uid === uid; })) el.remove();
    });
    state.added.forEach(function (a) {
      var parent = findByUid(a.parentUid);
      if (!parent) return;
      var el = findByUid(a.uid);
      if (!el) {
        el = document.createElement(a.tag || "div");
        el.setAttribute("data-uid", a.uid);
        el.setAttribute("data-added", "1");
        if (a.cls) el.className = a.cls;
        parent.appendChild(el);
      }
      if (a.text != null && !el.children.length) el.textContent = a.text;
      if (a.src) el.setAttribute("src", a.src);
      if (a.href) {
        el.setAttribute("href", a.href);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener");
      }
    });
  }

  function applyAll() {
    assignUIDs();
    injectAdded();
    $$("[data-uid]").forEach(function (el) {
      if (el.closest(".ed-bar,.prop-panel,.add-panel,.ed-toast,#editToggle,.ed-resize,#layerPanel")) return;
      applyToElement(el);
    });
    if (window.ArchiveLayers) ArchiveLayers.sync();
    positionResize();
  }

  /* ---------- 快照 / 撤销 / 重做 ---------- */
  function snapshot() { return JSON.stringify({ data: A.data, edit: state }); }
  function replaceObj(target, src) {
    Object.keys(target).forEach(function (k) { delete target[k]; });
    Object.keys(src).forEach(function (k) { target[k] = src[k]; });
  }
  function pushHistory() {
    undoStack.push(snapshot());
    if (undoStack.length > 60) undoStack.shift();
    redoStack.length = 0;
    updateHistoryButtons();
  }
  function pushExisting(snap) {
    undoStack.push(snap);
    if (undoStack.length > 60) undoStack.shift();
    redoStack.length = 0;
    updateHistoryButtons();
  }
  function restore(snap) {
    var o = JSON.parse(snap);
    replaceObj(A.data, o.data);
    // 保持 state / state.layers 的对象引用不变，否则图层模块会持有旧引用
    var oldLayers = state.layers;
    replaceObj(state, o.edit);
    replaceObj(oldLayers, (o.edit && o.edit.layers) || {});
    state.layers = oldLayers;
    normalizeLayers();
    A.saveData(); save();
    A.rerender(); applyAll();
    select(null);
    updateHistoryButtons();
  }
  function undo() {
    if (!undoStack.length) { toast("没有可撤销的操作"); return; }
    redoStack.push(snapshot());
    restore(undoStack.pop());
    toast("已撤销");
  }
  function redo() {
    if (!redoStack.length) { toast("没有可重做的操作"); return; }
    undoStack.push(snapshot());
    restore(redoStack.pop());
    toast("已重做");
  }
  function beginEdit() {
    if (histTimer) clearTimeout(histTimer);
    else pushHistory();
    histTimer = setTimeout(function () { histTimer = null; }, 700);
  }
  function endEdit() { if (histTimer) { clearTimeout(histTimer); histTimer = null; } }
  function updateHistoryButtons() {
    var u = $('[data-act="undo"]'), r = $('[data-act="redo"]');
    if (u) u.disabled = !undoStack.length;
    if (r) r.disabled = !redoStack.length;
  }

  /* ---------- 构建 UI ---------- */
  function buildUI() {
    var toggle = document.createElement("button");
    toggle.id = "editToggle"; toggle.className = "ed-toggle"; toggle.type = "button";
    toggle.innerHTML = '<span class="ed-ico">✎</span><span class="ed-label">编辑模式</span>';
    document.body.appendChild(toggle);

    var bar = document.createElement("div");
    bar.id = "editBar"; bar.className = "ed-bar";
    bar.innerHTML =
      '<div class="ed-bar-inner">' +
        '<span class="ed-badge">EDIT MODE</span>' +
        '<span class="ed-lock" hidden>🔒 已锁定当前页</span>' +
        '<span class="ed-tip">拖动元素可移动 · 双击文字直接改 · Delete 删除 · Ctrl+Z 撤销</span>' +
        '<span class="ed-spacer"></span>' +
        '<div class="ed-group">' +
          '<button type="button" class="ed-btn" data-act="undo" title="撤销 Ctrl+Z">↶</button>' +
          '<button type="button" class="ed-btn" data-act="redo" title="重做 Ctrl+Y">↷</button>' +
          '<button type="button" class="ed-btn ed-layer-toggle" data-act="layers" title="图层面板">☰ 图层</button>' +
        '</div>' +
        '<div class="ed-group">' +
          '<button type="button" class="ed-btn" data-act="addText">＋文字</button>' +
          '<button type="button" class="ed-btn" data-act="addImage">＋图片</button>' +
          '<button type="button" class="ed-btn" data-act="addLink">＋链接</button>' +
          '<button type="button" class="ed-btn" data-act="add">＋素材</button>' +
        '</div>' +
        '<div class="ed-group">' +
          '<button type="button" class="ed-btn" data-act="save">保存</button>' +
          '<button type="button" class="ed-btn" data-act="export">导出</button>' +
          '<button type="button" class="ed-btn" data-act="import">导入</button>' +
          '<button type="button" class="ed-btn ed-danger" data-act="reset">恢复初始</button>' +
          '<button type="button" class="ed-btn ed-primary" data-act="done">完成编辑</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(bar);

    var panel = document.createElement("div");
    panel.id = "propPanel"; panel.className = "prop-panel";
    panel.innerHTML =
      '<div class="pp-head"><b>元素设置</b><button type="button" class="pp-close" aria-label="关闭">×</button></div>' +
      '<div class="pp-empty">点击页面任意元素进行设置<br><small>拖动可移动位置，双击文字可就地修改</small></div>' +
      '<div class="pp-body" hidden>' +
        '<div class="pp-path"></div>' +
        '<div class="pp-content-wrap">' +
          '<label class="pp-row"><span>文字内容</span><textarea class="pp-text" rows="2"></textarea></label>' +
          '<div class="pp-content-note">该元素含子内容，请点选其中的文字进行修改</div>' +
        '</div>' +
        '<div class="pp-imgrow"><button type="button" class="pp-change-img">更换图片…</button></div>' +
        '<div class="pp-linkrow"><label class="pp-row"><span>链接地址</span><input type="text" class="pp-href"></label></div>' +
        '<div class="pp-grid">' +
          '<label class="pp-row"><span>字体</span><select class="pp-font">' +
            '<option value="">默认</option><option value="var(--serif)">衬线手写体</option>' +
            '<option value="var(--sans)">无衬线</option><option value="var(--mono)">等宽</option>' +
            '<option value="Georgia, serif">Georgia</option><option value="Arial, sans-serif">Arial</option>' +
          '</select></label>' +
          '<label class="pp-row"><span>字号</span><div class="pp-range"><input type="range" class="pp-size" min="10" max="96" step="1"><output class="pp-size-out"></output></div></label>' +
          '<label class="pp-row"><span>行高</span><div class="pp-range"><input type="range" class="pp-lh" min="90" max="220" step="5"><output class="pp-lh-out"></output></div></label>' +
          '<label class="pp-row"><span>颜色</span><input type="color" class="pp-color"></label>' +
          '<label class="pp-row"><span>背景</span><input type="color" class="pp-bg"><button type="button" class="pp-bg-clear">透明</button></label>' +
          '<label class="pp-row"><span>内边距</span><input type="text" class="pp-pad" placeholder="如 8px 12px"></label>' +
          '<label class="pp-row"><span>宽度</span><input type="text" class="pp-w" placeholder="如 240px"></label>' +
          '<label class="pp-row"><span>高度</span><input type="text" class="pp-h" placeholder="如 120px"></label>' +
          '<label class="pp-row"><span>圆角</span><input type="text" class="pp-radius" placeholder="如 12px"></label>' +
          '<label class="pp-row"><span>透明度</span><div class="pp-range"><input type="range" class="pp-opacity" min="10" max="100" step="5"><output class="pp-opacity-out"></output></div></label>' +
          '<label class="pp-row"><span>旋转</span><div class="pp-range"><input type="range" class="pp-rotate" min="-30" max="30" step="1"><output class="pp-rotate-out"></output></div></label>' +
        '</div>' +
        '<div class="pp-row"><span>对齐</span><div class="pp-align">' +
          '<button type="button" data-align="left">左</button><button type="button" data-align="center">中</button><button type="button" data-align="right">右</button>' +
        '</div></div>' +
        '<div class="pp-row"><span>字重</span><div class="pp-align pp-weight">' +
          '<button type="button" data-weight="400">常规</button><button type="button" data-weight="700">加粗</button>' +
        '</div></div>' +
        '<div class="pp-pos">' +
          '<div class="pp-pos-title">元素位置 <small>（拖拽或直接微调）</small></div>' +
          '<div class="pp-grid">' +
            '<label class="pp-row"><span>水平 X</span><div class="pp-range"><input type="range" class="pp-dx" min="-400" max="400" step="1"><output class="pp-dx-out"></output></div></label>' +
            '<label class="pp-row"><span>垂直 Y</span><div class="pp-range"><input type="range" class="pp-dy" min="-400" max="400" step="1"><output class="pp-dy-out"></output></div></label>' +
          '</div>' +
        '</div>' +
        '<div class="pp-actions">' +
          '<button type="button" class="pp-reset" data-act="clear-style">清除样式</button>' +
          '<button type="button" class="pp-del" data-act="delete">删除元素</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(panel);

    var rz = document.createElement("div");
    rz.id = "edResize"; rz.className = "ed-resize"; rz.title = "拖动缩放";
    rz.textContent = "◢";
    document.body.appendChild(rz);
  }

  /* ---------- 编辑模式开关 ---------- */
  function setEditing(on) {
    editing = on;
    // 导航锁：编辑期间固定停留在进入编辑时的页面
    window.__archiveNavLocked = on;
    document.body.classList.toggle("editing", on);
    var lock = $(".ed-lock");
    if (lock) lock.hidden = !on;
    if (window.ArchiveLayers) ArchiveLayers.onEditingChange(on);
    $("#editToggle").querySelector(".ed-label").textContent = on ? "浏览模式" : "编辑模式";
    if (!on) { select(null); showAddPanel(false); }
    else { applyAll(); toast("已进入编辑模式：拖动元素移动，双击文字修改"); }
  }

  /* ---------- 选中 / 属性面板（支持多选，最后一个为主选中） ---------- */
  function select(uid, additive) {
    if (!additive) selectedUids = [];
    if (uid && findByUid(uid)) {
      var at = selectedUids.indexOf(uid);
      if (additive && at >= 0) selectedUids.splice(at, 1);
      else if (at < 0 || !additive) selectedUids.push(uid);
    }
    selectedUid = selectedUids.length ? selectedUids[selectedUids.length - 1] : null;
    $$(".ed-sel").forEach(function (x) { x.classList.remove("ed-sel"); });
    selectedUids.forEach(function (u) {
      var e = findByUid(u);
      if (e) e.classList.add("ed-sel");
    });
    var panel = $("#propPanel");
    if (!selectedUid) {
      $(".pp-empty", panel).hidden = false;
      $(".pp-body", panel).hidden = true;
      positionResize();
    } else {
      $(".pp-empty", panel).hidden = true;
      $(".pp-body", panel).hidden = false;
      refreshPanel();
    }
    if (window.ArchiveLayers) ArchiveLayers.onSelectionChange();
  }

  function toHex(rgb) {
    if (!rgb) return "";
    var m = String(rgb).match(/\d+/g);
    if (!m || m.length < 3) return "";
    return "#" + m.slice(0, 3).map(function (n) { return ("0" + parseInt(n, 10).toString(16)).slice(-2); }).join("");
  }
  function setActive(root, all, one) {
    $$(all, root).forEach(function (b) { b.classList.toggle("on", b.matches(one)); });
  }

  function refreshPanel() {
    if (!selectedUid) return;
    var p = $("#propPanel"), el = findByUid(selectedUid), n = state.nodes[selectedUid] || { s: {}, c: {} };
    var s = n.s || {}, c = n.c || {}, cs = getComputedStyle(el);

    $(".pp-path", p).textContent = selectedUid + (el.getAttribute("data-edit") ? "  ·  " + el.getAttribute("data-edit") : "");

    var leaf = el.children.length === 0 && el.tagName !== "IMG";
    $(".pp-text", p).hidden = !leaf;
    $(".pp-content-note", p).style.display = leaf ? "none" : "block";
    if (leaf) $(".pp-text", p).value = c.text != null ? c.text : el.textContent.trim();

    $(".pp-imgrow", p).hidden = el.tagName !== "IMG";
    $(".pp-linkrow", p).hidden = el.tagName !== "A";
    if (el.tagName === "A") $(".pp-href", p).value = c.href != null ? c.href : el.getAttribute("href") || "";

    $(".pp-font", p).value = s.fontFamily || "";
    var size = parseInt(s.fontSize, 10) || parseFloat(cs.fontSize) || 16;
    $(".pp-size", p).value = size; $(".pp-size-out", p).textContent = size + "px";

    var lh = s.lineHeight ? Math.round(parseFloat(s.lineHeight) * 100) : null;
    if (!lh) { var fl = parseFloat(cs.lineHeight); lh = (fl && parseFloat(cs.fontSize)) ? Math.round(fl / parseFloat(cs.fontSize) * 100) : 120; }
    $(".pp-lh", p).value = lh; $(".pp-lh-out", p).textContent = (lh / 100).toFixed(2);

    $(".pp-color", p).value = s.color || toHex(cs.color) || "#2b2b2b";
    $(".pp-bg", p).value = toHex(s.background || cs.backgroundColor) || "#ffffff";
    $(".pp-pad", p).value = s.padding || "";
    $(".pp-w", p).value = s.width || "";
    $(".pp-h", p).value = s.height || "";
    $(".pp-radius", p).value = s.borderRadius || "";

    var op = s.opacity != null ? Math.round(parseFloat(s.opacity) * 100) : 100;
    $(".pp-opacity", p).value = op; $(".pp-opacity-out", p).textContent = op + "%";
    var rot = s.rotate != null ? parseInt(s.rotate, 10) : parseInt((el.style.getPropertyValue("--rot") || "0").replace("deg", ""), 10) || 0;
    $(".pp-rotate", p).value = rot; $(".pp-rotate-out", p).textContent = rot + "°";

    var align = (s.textAlign || cs.textAlign || "left").replace("start", "left").replace("end", "right");
    setActive($(".pp-align", p), "[data-align]", "[data-align='" + align + "']");
    var weight = s.fontWeight || cs.fontWeight || "400";
    setActive($(".pp-weight", p), "[data-weight]", "[data-weight='" + (parseInt(weight, 10) >= 700 ? "700" : "400") + "']");

    var dx = parseInt(s.dx, 10) || 0, dy = parseInt(s.dy, 10) || 0;
    $(".pp-dx", p).value = Math.max(-400, Math.min(400, dx)); $(".pp-dx-out", p).textContent = dx + "px";
    $(".pp-dy", p).value = Math.max(-400, Math.min(400, dy)); $(".pp-dy-out", p).textContent = dy + "px";
    positionResize();
  }

  function live(patch) {
    if (!selectedUid) return;
    var n = getNode(selectedUid);
    Object.keys(patch).forEach(function (k) { n.s[k] = patch[k]; });
    var el = findByUid(selectedUid);
    if (el) applyToElement(el);
    save();
  }

  /* ---------- 就地文字编辑 ---------- */
  function beginInline(el) {
    var uid = el.getAttribute("data-uid");
    select(uid);
    if (el.isContentEditable) return;
    var snap = snapshot();
    el.setAttribute("contenteditable", "true");
    el.classList.add("editing-text");
    el.focus();
    try {
      var r = document.createRange(); r.selectNodeContents(el);
      var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    } catch (e) {}
    function commit() {
      el.removeAttribute("contenteditable");
      el.classList.remove("editing-text");
      var txt = el.innerText.replace(/\n+$/, "");
      getNode(uid).c.text = txt;
      if (el.getAttribute("data-edit")) A.setEditValue(el.getAttribute("data-edit"), txt);
      pushExisting(snap); save(); toast("文字已更新");
      select(uid);
    }
    el.addEventListener("blur", commit, { once: true });
    el.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); el.blur(); }
      if (ev.key === "Escape") el.blur();
    });
  }

  /* ---------- 拖拽移动 ---------- */
  function bindDrag() {
    document.addEventListener("pointerdown", function (e) {
      if (!editing || e.button !== 0) return;
      if (e.target.closest(".ed-bar,.prop-panel,.add-panel,.ed-toast,#editToggle,.ed-resize,#layerPanel")) return;
      var el = e.target.closest("[data-uid]");
      if (!el || e.target.isContentEditable) return;
      var uid = el.getAttribute("data-uid");
      select(uid);
      var n = getNode(uid);
      drag = {
        el: el, uid: uid, sx: e.clientX, sy: e.clientY,
        dx: parseInt(n.s.dx, 10) || 0, dy: parseInt(n.s.dy, 10) || 0,
        moved: false, snap: snapshot()
      };
      e.preventDefault();
    });
    document.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var mx = e.clientX - drag.sx, my = e.clientY - drag.sy;
      if (!drag.moved && Math.abs(mx) + Math.abs(my) < 4) return;
      drag.moved = true;
      var nx = drag.dx + mx, ny = drag.dy + my;
      var n = getNode(drag.uid);
      n.s.dx = nx; n.s.dy = ny;
      drag.el.style.translate = nx + "px " + ny + "px";
      refreshPosOutputs(nx, ny);
      positionResize();
    });
    document.addEventListener("pointerup", function () {
      if (!drag) return;
      if (drag.moved) {
        pushExisting(drag.snap); save();
        // 拖动文件夹后抑制随之而来的 click，避免误进入分类
        if (drag.el.closest(".folder")) {
          window.__editorDragged = true;
          setTimeout(function () { window.__editorDragged = false; }, 60);
        }
        toast("位置已更新");
      }
      drag = null;
    });
  }
  function refreshPosOutputs(dx, dy) {
    var p = $("#propPanel");
    $(".pp-dx", p).value = Math.max(-400, Math.min(400, dx)); $(".pp-dx-out", p).textContent = dx + "px";
    $(".pp-dy", p).value = Math.max(-400, Math.min(400, dy)); $(".pp-dy-out", p).textContent = dy + "px";
  }

  /* ---------- 右下角缩放手柄 ---------- */
  function positionResize() {
    var rz = $("#edResize");
    if (!rz) return;
    if (!editing || !selectedUid) { rz.style.display = "none"; return; }
    var el = findByUid(selectedUid);
    if (!el) { rz.style.display = "none"; return; }
    var r = el.getBoundingClientRect();
    rz.style.display = "block";
    rz.style.left = (r.right - 9) + "px";
    rz.style.top = (r.bottom - 9) + "px";
  }
  function bindResize() {
    var rz = $("#edResize");
    rz.addEventListener("pointerdown", function (e) {
      e.preventDefault(); e.stopPropagation();
      if (!selectedUid) return;
      var el = findByUid(selectedUid); if (!el) return;
      var r = el.getBoundingClientRect();
      var rs = { sx: e.clientX, sy: e.clientY, w: r.width, h: r.height, snap: snapshot(), uid: selectedUid, el: el };
      function mv(ev) {
        var nw = Math.max(20, rs.w + ev.clientX - rs.sx);
        var nh = Math.max(16, rs.h + ev.clientY - rs.sy);
        var n = getNode(rs.uid);
        n.s.width = Math.round(nw) + "px"; n.s.height = Math.round(nh) + "px";
        rs.el.style.width = n.s.width; rs.el.style.height = n.s.height;
        positionResize();
      }
      function up() {
        document.removeEventListener("pointermove", mv);
        document.removeEventListener("pointerup", up);
        pushExisting(rs.snap); save(); refreshPanel(); toast("尺寸已更新");
      }
      document.addEventListener("pointermove", mv);
      document.addEventListener("pointerup", up);
    });
    window.addEventListener("scroll", positionResize, true);
    window.addEventListener("resize", positionResize);
  }

  /* ---------- 删除 / 清除样式 ---------- */
  function deleteSelected() {
    if (!selectedUid) return;
    if (!confirm("确定删除这个元素？可用撤销恢复。")) return;
    pushHistory(); // 先记录变更前状态，撤销才能恢复
    getNode(selectedUid).del = true;
    save(); applyAll(); select(null);
    toast("元素已删除（可撤销）");
  }
  function clearSelectedStyle() {
    if (!selectedUid) return;
    pushHistory();
    delete state.nodes[selectedUid];
    save(); applyAll(); select(selectedUid);
    toast("已清除该元素样式");
  }

  /* ---------- 新增元素（文字 / 图片 / 链接） ---------- */
  function activeCanvas() {
    return $("#viewDetail") && $("#viewDetail").classList.contains("active")
      ? $("#viewDetail .canvas") : $("#viewHome .canvas");
  }
  function addElement(kind, payload) {
    var parent = activeCanvas();
    if (!parent) return;
    assignUIDs();
    var parentUid = parent.getAttribute("data-uid");
    var uid = "user-" + (state.seq++);
    var a = { uid: uid, parentUid: parentUid, tag: "div", cls: "user-el user-" + kind };
    if (kind === "text") {
      a.text = payload && payload.text ? payload.text : "双击编辑文字";
    } else if (kind === "image") {
      a.tag = "img"; a.src = payload.src; a.text = null;
    } else if (kind === "link") {
      a.tag = "a"; a.text = payload.name; a.href = payload.url;
    }
    pushHistory(); // 变更前的状态入栈
    state.added.push(a);
    var d = getNode(uid);
    if (kind === "text") {
      Object.assign(d.s, { width: "260px", padding: "12px 14px", background: "#fffdf8", color: "#2b2b2b",
        fontSize: "20px", fontFamily: "var(--serif)", borderRadius: "10px", textAlign: "left" });
    } else if (kind === "image") {
      Object.assign(d.s, { width: "280px", borderRadius: "10px", padding: "0px" });
    } else {
      Object.assign(d.s, { fontSize: "15px", color: "#c2185b", fontWeight: "700", textAlign: "left" });
    }
    save(); applyAll(); select(uid);
    toast("已添加" + (kind === "text" ? "文字" : kind === "image" ? "图片" : "链接") + "，可直接拖动");
  }
  function pickImage(cb) {
    var inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*";
    inp.addEventListener("change", function () {
      var f = inp.files[0]; if (!f) return;
      compressImage(f, cb);
    });
    inp.click();
  }
  function compressImage(file, cb) {
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var max = 1200, w = img.width, h = img.height;
        if (w > max || h > max) { var s = max / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
        var c = document.createElement("canvas"); c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        cb(c.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = function () { cb(e.target.result); };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }
  function readFile(file, cb) {
    var reader = new FileReader();
    reader.onload = function (e) { cb(e.target.result); };
    reader.readAsDataURL(file);
  }

  /* ---------- 素材面板（图片 / 文档 / 链接 → 数据层） ---------- */
  function showAddPanel(show) {
    var p = $("#addPanel");
    if (show) {
      if (!p) buildAddPanel();
      var f = (A.data.folders || []).find(function (x) { return x.id === A.getCurrentFolderId(); });
      $("#addPanel .ap-folder-name").textContent = f ? f.index + " " + f.title : "（未选择分类）";
      $("#addPanel").hidden = false;
    } else if (p) p.hidden = true;
  }
  function buildAddPanel() {
    var p = document.createElement("div");
    p.id = "addPanel"; p.className = "add-panel";
    p.innerHTML =
      '<div class="ap-head"><b>添加素材到分类</b><button type="button" class="ap-close">×</button></div>' +
      '<div class="ap-folder">目标分类：<span class="ap-folder-name"></span></div>' +
      '<div class="ap-tabs"><button type="button" class="on" data-tab="image">图片</button>' +
      '<button type="button" data-tab="doc">文档</button><button type="button" data-tab="link">网页链接</button></div>' +
      '<div class="ap-content">' +
        '<div class="ap-pane" data-pane="image">' +
          '<label class="ap-drop"><input type="file" class="ap-file-img" accept="image/*" hidden><span class="ap-drop-ico">🖼️</span><span>点击选择图片（JPG / PNG / WEBP）</span></label>' +
          '<label class="ap-field"><span>素材名称</span><input type="text" class="ap-img-name" placeholder="给图片起个名字"></label>' +
          '<button type="button" class="ap-add" data-kind="image">添加图片</button></div>' +
        '<div class="ap-pane" data-pane="doc" hidden>' +
          '<label class="ap-drop"><input type="file" class="ap-file-doc" hidden><span class="ap-drop-ico">📄</span><span>点击选择文档（PDF / Word / Excel / TXT 等）</span></label>' +
          '<div class="ap-note">较小文档会完整嵌入页面供下载；较大文档仅保留名称与引用。</div>' +
          '<label class="ap-field"><span>素材名称</span><input type="text" class="ap-doc-name" placeholder="留空则用文件名"></label>' +
          '<button type="button" class="ap-add" data-kind="doc">添加文档</button></div>' +
        '<div class="ap-pane" data-pane="link" hidden>' +
          '<label class="ap-field"><span>名称</span><input type="text" class="ap-link-name" placeholder="例如：个人主页"></label>' +
          '<label class="ap-field"><span>网址</span><input type="text" class="ap-link-url" placeholder="https://..."></label>' +
          '<button type="button" class="ap-add" data-kind="link">添加链接</button></div>' +
      '</div>';
    document.body.appendChild(p);

    $(".ap-close", p).addEventListener("click", function () { showAddPanel(false); });
    $$(".ap-tabs button", p).forEach(function (b) {
      b.addEventListener("click", function () {
        $$(".ap-tabs button", p).forEach(function (x) { x.classList.toggle("on", x === b); });
        $$(".ap-pane", p).forEach(function (pane) { pane.hidden = pane.getAttribute("data-pane") !== b.dataset.tab; });
      });
    });
    var imgFile = null, docFile = null;
    $(".ap-file-img", p).addEventListener("change", function (e) {
      imgFile = e.target.files[0];
      if (imgFile && !$(".ap-img-name", p).value) $(".ap-img-name", p).value = imgFile.name.replace(/\.[^.]+$/, "");
    });
    $(".ap-file-doc", p).addEventListener("change", function (e) {
      docFile = e.target.files[0];
      if (docFile && !$(".ap-doc-name", p).value) $(".ap-doc-name", p).value = docFile.name;
    });
    $$(".ap-add", p).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var kind = btn.dataset.kind, fid = A.getCurrentFolderId();
        if (!fid) { toast("请先打开一个分类文件夹"); return; }
        pushHistory();
        if (kind === "image") {
          if (!imgFile) { undoStack.pop(); updateHistoryButtons(); toast("请先选择图片"); return; }
          compressImage(imgFile, function (dataUrl) {
            A.addAsset(fid, { type: "IMAGE", title: $(".ap-img-name", p).value || imgFile.name, image: dataUrl });
            showAddPanel(false); applyAll(); toast("图片已添加到分类");
          });
        } else if (kind === "doc") {
          if (!docFile) { undoStack.pop(); updateHistoryButtons(); toast("请先选择文档"); return; }
          readFile(docFile, function (dataUrl) {
            var embed = dataUrl.length < 1200000;
            A.addAsset(fid, { type: "DOC", title: $(".ap-doc-name", p).value || docFile.name,
              file: { name: docFile.name, data: embed ? dataUrl : "" } });
            showAddPanel(false); applyAll(); toast(embed ? "文档已添加" : "文档较大，已记录名称");
          });
        } else if (kind === "link") {
          var name = $(".ap-link-name", p).value.trim(), url = $(".ap-link-url", p).value.trim();
          if (!name || !url) { undoStack.pop(); updateHistoryButtons(); toast("请填写名称与网址"); return; }
          if (!/^https?:\/\//i.test(url)) url = "https://" + url;
          A.addAsset(fid, { type: "LINK", title: name, link: { url: url, label: "打开 " + name } });
          showAddPanel(false); applyAll(); toast("链接已添加");
        }
      });
    });
  }

  /* ---------- 导出 / 导入 / 恢复 ---------- */
  function download(name, text) {
    var blob = new Blob([text], { type: "application/json;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function doExport() {
    download("archive-full-edit.json", JSON.stringify({
      app: "my-archive-editor", version: 2, data: A.data, edit: state
    }, null, 2));
    toast("已导出完整数据");
  }
  function doImport() {
    var inp = document.createElement("input");
    inp.type = "file"; inp.accept = ".json,application/json";
    inp.addEventListener("change", function () {
      var f = inp.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var o = JSON.parse(r.result);
          if (!o.data || !Array.isArray(o.data.folders)) throw new Error("缺少有效数据");
          pushHistory();
          replaceObj(A.data, o.data);
          var next = o.edit && o.edit.nodes ? o.edit : { nodes: {}, added: [], seq: 1 };
          var oldLayers = state.layers;
          replaceObj(state, next);
          replaceObj(oldLayers, (next.layers && typeof next.layers === "object") ? next.layers : {});
          state.layers = oldLayers;
          normalizeLayers();
          A.saveData(); save(); A.rerender(); applyAll(); select(null);
          toast("数据已导入");
        } catch (e) { alert("导入失败：" + e.message); }
      };
      r.readAsText(f);
    });
    inp.click();
  }

  /* ---------- 提示 ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $("#edToast");
    if (!t) { t = document.createElement("div"); t.id = "edToast"; t.className = "ed-toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }

  /* ---------- 事件绑定 ---------- */
  function bind() {
    $("#editToggle").addEventListener("click", function () { setEditing(!editing); });

    // 编辑期间页面内的 <a>（链接素材、mailto、下载）一律不导航，只作为可选中元素
    document.addEventListener("click", function (e) {
      if (!editing) return;
      var a = e.target.closest("a[href]");
      if (a) e.preventDefault();
    }, true);

    $$(".ed-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        var act = b.dataset.act;
        if (act === "done") { endEdit(); setEditing(false); if (window.CloudSync) window.CloudSync.push(); toast("已完成，改动已保存到云端"); }
        else if (act === "undo") undo();
        else if (act === "redo") redo();
        else if (act === "layers") { if (window.ArchiveLayers) ArchiveLayers.toggle(); }
        else if (act === "save") { save(); A.saveData(); if (window.CloudSync) window.CloudSync.push(); toast("已保存到云端，刷新即可同步给他人"); }
        else if (act === "addText") addElement("text");
        else if (act === "addImage") pickImage(function (src) { addElement("image", { src: src }); });
        else if (act === "addLink") {
          var name = prompt("链接名称：", "我的主页");
          if (!name) return;
          var url = prompt("网址：", "https://");
          if (!url) return;
          if (!/^https?:\/\//i.test(url)) url = "https://" + url;
          addElement("link", { name: name, url: url });
        }
        else if (act === "add") showAddPanel(true);
        else if (act === "export") doExport();
        else if (act === "import") doImport();
        else if (act === "reset") {
          if (confirm("确定恢复初始内容？这会清除你保存的所有编辑。")) {
            try { localStorage.removeItem(LS); } catch (e) {}
            A.resetEdits();
          }
        }
      });
    });

    document.addEventListener("click", function (e) {
      if (!editing) return;
      if (e.target.closest(".ed-bar,.prop-panel,.add-panel,.ed-toast,#editToggle,.ed-resize,#layerPanel")) return;
      var el = e.target.closest("[data-uid]");
      if (el) select(el.getAttribute("data-uid"), e.ctrlKey || e.metaKey || e.shiftKey);
      else select(null);
    });
    document.addEventListener("dblclick", function (e) {
      if (!editing) return;
      if (e.target.closest(".ed-bar,.prop-panel,.add-panel,.ed-toast,#editToggle,.ed-resize,#layerPanel")) return;
      var el = e.target.closest("[data-uid]");
      if (!el) return;
      if (el.tagName === "IMG" || el.tagName === "A" || el.children.length) {
        select(el.getAttribute("data-uid"));
        toast("该元素请在右侧面板修改内容");
        return;
      }
      e.preventDefault(); beginInline(el);
    });
    document.addEventListener("keydown", function (e) {
      if (!editing) return;
      var typing = e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault(); typing ? (endEdit(), undo()) : undo(); return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) {
        e.preventDefault(); redo(); return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && !typing && selectedUid) {
        e.preventDefault(); deleteSelected();
      }
      if (e.key === "Escape") select(null);
    });

    var p = $("#propPanel");
    $(".pp-close", p).addEventListener("click", function () { select(null); });
    $(".pp-text", p).addEventListener("input", function () {
      if (!selectedUid) return;
      beginEdit();
      var el = findByUid(selectedUid);
      if (el) {
        el.textContent = this.value;
        // 同步双栏索引中的镜像文本，保持左右栏对应
        if (el.getAttribute("data-edit") && A.syncMirror) A.syncMirror(el.getAttribute("data-edit"), this.value);
      }
      getNode(selectedUid).c.text = this.value;
    });
    $(".pp-text", p).addEventListener("change", endEdit);
    $(".pp-href", p).addEventListener("input", function () {
      if (!selectedUid) return;
      beginEdit(); getNode(selectedUid).c.href = this.value;
      var el = findByUid(selectedUid); if (el) el.href = this.value;
    });
    $(".pp-href", p).addEventListener("change", endEdit);
    $(".pp-change-img", p).addEventListener("click", function () {
      if (!selectedUid) return;
      pickImage(function (src) {
        pushHistory();
        getNode(selectedUid).c.src = src;
        var el = findByUid(selectedUid); if (el) el.src = src;
        save(); toast("图片已更换");
      });
    });

    $(".pp-font", p).addEventListener("change", function () { endEdit(); live({ fontFamily: this.value || "" }); });
    $(".pp-size", p).addEventListener("input", function () {
      $(".pp-size-out", p).textContent = this.value + "px"; beginEdit(); live({ fontSize: this.value + "px" });
    });
    $(".pp-size", p).addEventListener("change", endEdit);
    $(".pp-lh", p).addEventListener("input", function () {
      $(".pp-lh-out", p).textContent = (this.value / 100).toFixed(2); beginEdit(); live({ lineHeight: (this.value / 100) + "" });
    });
    $(".pp-lh", p).addEventListener("change", endEdit);
    $(".pp-color", p).addEventListener("input", function () { beginEdit(); live({ color: this.value }); });
    $(".pp-color", p).addEventListener("change", endEdit);
    $(".pp-bg", p).addEventListener("input", function () { beginEdit(); live({ background: this.value }); });
    $(".pp-bg", p).addEventListener("change", endEdit);
    $(".pp-bg-clear", p).addEventListener("click", function () { endEdit(); live({ background: "" }); });
    [["pp-pad", "padding"], ["pp-w", "width"], ["pp-h", "height"], ["pp-radius", "borderRadius"]].forEach(function (pair) {
      var input = $("." + pair[0], p);
      input.addEventListener("change", function () {
        if (!selectedUid) return;
        endEdit(); pushHistory();
        getNode(selectedUid).s[pair[1]] = this.value;
        applyToElement(findByUid(selectedUid)); save();
      });
    });
    $(".pp-opacity", p).addEventListener("input", function () {
      $(".pp-opacity-out", p).textContent = this.value + "%"; beginEdit(); live({ opacity: (this.value / 100) + "" });
    });
    $(".pp-opacity", p).addEventListener("change", endEdit);
    $(".pp-rotate", p).addEventListener("input", function () {
      $(".pp-rotate-out", p).textContent = this.value + "°"; beginEdit(); live({ rotate: parseInt(this.value, 10) });
    });
    $(".pp-rotate", p).addEventListener("change", endEdit);
    $$(".pp-align [data-align]", p).forEach(function (b) {
      b.addEventListener("click", function () { endEdit(); setActive($(".pp-align", p), "[data-align]", "[data-align='" + b.dataset.align + "']"); live({ textAlign: b.dataset.align }); });
    });
    $$(".pp-weight [data-weight]", p).forEach(function (b) {
      b.addEventListener("click", function () { endEdit(); setActive($(".pp-weight", p), "[data-weight]", "[data-weight='" + b.dataset.weight + "']"); live({ fontWeight: b.dataset.weight }); });
    });
    $(".pp-dx", p).addEventListener("input", function () { $(".pp-dx-out", p).textContent = this.value + "px"; beginEdit(); live({ dx: parseInt(this.value, 10) }); });
    $(".pp-dx", p).addEventListener("change", endEdit);
    $(".pp-dy", p).addEventListener("input", function () { $(".pp-dy-out", p).textContent = this.value + "px"; beginEdit(); live({ dy: parseInt(this.value, 10) }); });
    $(".pp-dy", p).addEventListener("change", endEdit);
    $(".pp-reset", p).addEventListener("click", clearSelectedStyle);
    $(".pp-del", p).addEventListener("click", deleteSelected);

    document.addEventListener("archive:rendered", function () {
      applyAll();
      var path = selectedUid;
      if (path && findByUid(path)) select(path); else select(null);
    });

    bindDrag();
    bindResize();
  }

  /* ---------- 暴露给图层模块 ---------- */
  window.ArchiveEditor = {
    state: state,
    layers: L,
    save: save,
    pushHistory: pushHistory,
    applyAll: applyAll,
    applyToElement: applyToElement,
    findByUid: findByUid,
    getNode: getNode,
    getSelected: function () { return selectedUids.slice(); },
    select: select,
    toast: toast,
    endEdit: endEdit,
    isEditing: function () { return editing; }
  };

  /* ---------- 启动 ---------- */
  buildUI();
  bind();
  applyAll();
  updateHistoryButtons();
})();
