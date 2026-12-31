// Click a standalone figure to view it at full size; click anywhere or press Esc to close.
// Event delegation keeps it working across Material's instant navigation.
(function () {
  var overlay = null;

  function close() {
    if (overlay) {
      overlay.remove();
      overlay = null;
      document.documentElement.style.overflow = "";
    }
  }

  document.addEventListener("click", function (event) {
    if (overlay) {
      close();
      return;
    }
    var img = event.target.closest(".md-content .md-typeset p > img:only-child");
    if (!img || img.closest("a")) return;
    overlay = document.createElement("div");
    overlay.className = "site-zoom";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", img.alt || "figure");
    var big = document.createElement("img");
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    // Fit the viewport; vector figures may grow freely, raster ones at most 1.6x.
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    var limit = /\.svg($|\?)/i.test(big.src) ? Infinity : 1.6;
    var scale = Math.min(window.innerWidth * 0.96 / w, window.innerHeight * 0.94 / h, limit);
    big.style.width = Math.round(w * scale) + "px";
    overlay.appendChild(big);
    document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden";
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") close();
  });

  if (typeof document$ !== "undefined") document$.subscribe(close);

  // Inject a persistent "返回工具台" link in the MkDocs Material top header.
  function workbenchRootUrl() {
    var p = window.location.pathname || "/";
    var idx = p.indexOf("/notes/");
    if (idx >= 0) return p.slice(0, idx + 1);
    if (p.endsWith("/notes")) return p.slice(0, -5) || "/";
    return "../";
  }

  function injectWorkbenchLink() {
    var inner = document.querySelector(".md-header__inner");
    if (!inner || inner.querySelector(".site-workbench-link")) return;
    var link = document.createElement("a");
    link.className = "site-workbench-link";
    link.href = workbenchRootUrl();
    link.textContent = "← 工具台";
    link.title = "返回本地交互工具台";
    var source = inner.querySelector(".md-header__source");
    if (source) {
      inner.insertBefore(link, source);
    } else {
      inner.appendChild(link);
    }
  }

  injectWorkbenchLink();
  if (typeof document$ !== "undefined") document$.subscribe(injectWorkbenchLink);
})();
