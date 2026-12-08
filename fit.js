/* ==========================================================================
 * fit.js —— 首页整体等比适配
 * 浏览态：把六个文件袋所在的整块画布作为整体等比缩放，保证常规视口一屏看全，
 *         不产生横向 / 纵向滚动。
 * 编辑态：自动回到 1:1，避免缩放影响编辑器的拖拽 / 缩放坐标。
 * 纯视觉适配，不改动任何数据、不写入 localStorage。
 * ========================================================================== */
(function () {
  "use strict";

  var MIN_SCALE = 0.42;   // 缩放下限，避免过小无法阅读
  var MAX_SCALE = 1.18;   // 缩放上限，大屏上略微放大但不失真
  var raf = null;

  function $(s, c) { return (c || document).querySelector(s); }

  function fit() {
    var home = $("#viewHome");
    var canvas = $("#viewHome .canvas");
    var topbar = $(".topbar");
    if (!home || !canvas) return;

    // 编辑态回到原始比例，保证编辑器坐标系准确
    if (document.body.classList.contains("editing")) {
      if (canvas.style.zoom !== "1") canvas.style.zoom = "1";
      return;
    }
    // 详情视图不缩放（内容本就允许滚动）
    if (!home.classList.contains("active")) return;

    // 归位后测量自然尺寸
    canvas.style.zoom = "1";
    var naturalH = canvas.getBoundingClientRect().height;
    var naturalW = canvas.offsetWidth;          // 1220（设计稿宽度）
    var barH = topbar ? topbar.getBoundingClientRect().height : 0;

    var availH = window.innerHeight - barH - 16; // 上下各留一点呼吸空间
    var availW = window.innerWidth - 24;
    if (naturalH <= 0 || naturalW <= 0) return;

    var scale = Math.min(availH / naturalH, availW / (naturalW + 24), MAX_SCALE);
    scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
    canvas.style.zoom = scale.toFixed(4);
  }

  function schedule() {
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () { raf = null; fit(); });
  }

  // 首屏、窗口尺寸变化、视图切换后重算
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  document.addEventListener("archive:rendered", schedule);

  // 编辑态切换（body.editing）时立即重算
  if (window.MutationObserver) {
    new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        if (mutations[i].attributeName === "class") { schedule(); break; }
      }
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }

  fit();
})();
