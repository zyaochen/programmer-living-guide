(function () {
  "use strict";

  const Core = window.PLGCore;
  if (!Core) {
    console.error("PLGCore missing: load calc_core.js before app.js");
    return;
  }

  const THEME_KEY = "plg_theme_v2";
  const SPLIT_KEY = "plg_split_v2";
  const CHECKLIST_KEY = "plg_checklist_v2";
  const VALID_TABS = ["ergo", "power", "safety", "compare", "checklist"];

  /* ---------------- Utilities ---------------- */

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function fmt(num, digits) {
    return Number(num).toFixed(digits);
  }

  const copyTimers = new WeakMap();
  async function copyText(text, btn, doneLabel) {
    const orig = btn.getAttribute("data-orig-label") || btn.textContent;
    btn.setAttribute("data-orig-label", orig);
    let ok = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch (_err) {
        ok = false;
      }
    }
    if (!ok) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch (_err) {
        ok = false;
      }
      document.body.removeChild(ta);
    }
    btn.textContent = ok ? doneLabel : "复制失败，请手动选中";
    const prev = copyTimers.get(btn);
    if (prev) window.clearTimeout(prev);
    const tid = window.setTimeout(function () {
      btn.textContent = btn.getAttribute("data-orig-label") || orig;
    }, 1800);
    copyTimers.set(btn, tid);
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_err) {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_err) {
      // ignore storage errors
    }
  }

  /* ---------------- Theme & Tabs ---------------- */

  function applyTheme(theme) {
    const next = theme === "dark" ? "dark" : "light";
    if (next === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    document.querySelectorAll("[data-theme-set]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-theme-set") === next);
    });
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (_err) {}
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch (_err) {
      saved = null;
    }
    if (saved === "dark" || saved === "light") {
      applyTheme(saved);
    } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      applyTheme("dark");
    } else {
      applyTheme("light");
    }
    document.querySelectorAll("[data-theme-set]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyTheme(btn.getAttribute("data-theme-set"));
      });
    });
  }

  function activateTab(tabId) {
    const target = VALID_TABS.indexOf(tabId) >= 0 ? tabId : "ergo";
    document.querySelectorAll("#tabBar .tab-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === target);
    });
    document.querySelectorAll(".panel").forEach(function (p) {
      p.classList.toggle("active", p.id === "panel-" + target);
    });
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "#" + target);
    }
  }

  function initTabs() {
    document.querySelectorAll("#tabBar .tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activateTab(btn.getAttribute("data-tab"));
      });
    });
    const hash = (window.location.hash || "").replace(/^#/, "");
    if (hash) activateTab(hash);
  }

  function initPwa() {
    if (!("serviceWorker" in navigator)) return;
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }

  /* =====================================================================
   * TAB 01: Ergonomics
   * ===================================================================== */

  const ergoState = {
    height: 172,
    deskH: 75,
    deskD: 60,
    wallGap: 0,
    includeKb: false,
    display: "27",
    mount: "stand",
  };

  function renderErgoSvg(r, st) {
    const svg = document.getElementById("ergoSvg");
    const scale = 2.05;
    const floorY = 296;
    const wallX = 480;
    const deskBackX = wallX - 8 - st.wallGap * scale;
    const deskFrontX = deskBackX - st.deskD * scale;
    const deskTopY = floorY - st.deskH * scale;
    const screenX = deskBackX - r.effectiveScreenFromBack * scale;
    const eyeX = screenX - r.eyeDist * scale;
    const eyeY = clamp(floorY - r.eyeH * scale, 34, deskTopY - 46);
    const seatY = floorY - r.chairSeatH * scale;
    const footrestH = r.footrest * scale;
    const footY = floorY - footrestH;
    const panelH = r.disp.height * scale;
    const isFlatLaptop = r.disp.isLaptop && st.mount === "stand";
    let monTopY;
    let monBotY;
    if (isFlatLaptop) {
      monBotY = deskTopY - 3;
      monTopY = monBotY - panelH;
    } else {
      monTopY = clamp(eyeY + 2, 28, deskTopY - panelH - 8);
      monBotY = monTopY + panelH;
    }
    const monMidY = (monTopY + monBotY) / 2;
    const gaze15Y = clamp(
      eyeY + Math.tan((15 * Math.PI) / 180) * (screenX - eyeX),
      eyeY + 14,
      deskTopY - 8
    );
    const hipX = eyeX - 18;
    const shoulderX = eyeX - 10;
    const shoulderY = eyeY + 32;
    const elbowX = hipX + 18;
    const elbowY = deskTopY - 3;
    const handX = deskFrontX + 24;
    const kneeX = hipX + 64;
    const kneeY = seatY - 6;
    const ankleX = kneeX + 6;
    const headR = 14;
    const distColor =
      r.distStatus === "danger"
        ? "var(--danger)"
        : r.distStatus === "warn"
        ? "var(--warn)"
        : "var(--safe)";
    const parts = [];
    parts.push(
      `<rect x="${wallX}" y="18" width="12" height="${floorY - 18}" fill="var(--surface-alt)" stroke="var(--border)" stroke-width="1"/>`
    );
    parts.push(
      `<line x1="20" y1="${floorY}" x2="660" y2="${floorY}" stroke="var(--border-strong)" stroke-width="1.5"/>`
    );
    parts.push(
      `<text x="${wallX + 6}" y="34" text-anchor="middle" font-size="9.5" fill="var(--muted)" font-family="var(--mono)">墙</text>`
    );
    if (st.wallGap > 0) {
      parts.push(
        `<text x="${fmt((wallX + deskBackX) / 2, 1)}" y="${floorY + 15}" text-anchor="middle" font-size="10" fill="var(--accent)" font-family="var(--mono)">离墙 ${st.wallGap} cm</text>`
      );
    } else {
      parts.push(
        `<text x="24" y="${floorY + 15}" font-size="10.5" fill="var(--muted)" font-family="var(--mono)">地面 0 cm</text>`
      );
    }
    parts.push(
      `<rect x="${fmt(deskFrontX, 1)}" y="${fmt(deskTopY, 1)}" width="${fmt(deskBackX - deskFrontX, 1)}" height="7" fill="var(--surface-alt)" stroke="var(--ink)" stroke-width="1.2"/>`
    );
    parts.push(
      `<line x1="${fmt(deskFrontX + 8, 1)}" y1="${fmt(deskTopY + 7, 1)}" x2="${fmt(deskFrontX + 8, 1)}" y2="${floorY}" stroke="var(--border-strong)" stroke-width="2"/>`
    );
    parts.push(
      `<line x1="${fmt(deskBackX - 6, 1)}" y1="${fmt(deskTopY + 7, 1)}" x2="${fmt(deskBackX - 6, 1)}" y2="${floorY}" stroke="var(--border-strong)" stroke-width="2"/>`
    );
    parts.push(
      `<rect x="${fmt(deskFrontX + 12, 1)}" y="${fmt(deskTopY - 4, 1)}" width="30" height="4" fill="var(--ink)" rx="1"/>`
    );
    if (isFlatLaptop) {
      parts.push(
        `<rect x="${fmt(screenX - 40, 1)}" y="${fmt(deskTopY - 4, 1)}" width="40" height="4" fill="var(--muted)" rx="1"/>`
      );
      parts.push(
        `<line x1="${fmt(screenX, 1)}" y1="${fmt(monBotY, 1)}" x2="${fmt(screenX + 6, 1)}" y2="${fmt(monTopY, 1)}" stroke="var(--danger)" stroke-width="4" stroke-linecap="round"/>`
      );
    } else {
      if (st.mount === "stand") {
        parts.push(
          `<rect x="${fmt(screenX - 6, 1)}" y="${fmt(deskTopY - 5, 1)}" width="${fmt(deskBackX - screenX + 6, 1)}" height="5" fill="var(--muted)" opacity="0.45"/>`
        );
        parts.push(
          `<line x1="${fmt(screenX + 8, 1)}" y1="${fmt(deskTopY - 5, 1)}" x2="${fmt(screenX + 8, 1)}" y2="${fmt(monMidY, 1)}" stroke="var(--muted)" stroke-width="3"/>`
        );
      } else {
        parts.push(
          `<rect x="${fmt(deskBackX - 10, 1)}" y="${fmt(deskTopY - 6, 1)}" width="12" height="17" fill="none" stroke="var(--safe)" stroke-width="2"/>`
        );
        parts.push(
          `<polyline points="${fmt(deskBackX - 4, 1)},${fmt(deskTopY - 6, 1)} ${fmt(deskBackX - 2, 1)},${fmt(monMidY + 12, 1)} ${fmt(screenX + 3, 1)},${fmt(monMidY, 1)}" fill="none" stroke="var(--safe)" stroke-width="2.5"/>`
        );
      }
      parts.push(
        `<rect x="${fmt(screenX - 3, 1)}" y="${fmt(monTopY, 1)}" width="6" height="${fmt(panelH, 1)}" fill="var(--accent)" rx="1"/>`
      );
    }
    const chairLeftX = hipX - 26;
    const chairRightX = hipX + 44;
    const chairMidX = (chairLeftX + chairRightX) / 2;
    parts.push(
      `<line x1="${fmt(chairLeftX, 1)}" y1="${fmt(seatY, 1)}" x2="${fmt(chairRightX, 1)}" y2="${fmt(seatY, 1)}" stroke="var(--ink)" stroke-width="3.5" stroke-linecap="round"/>`
    );
    parts.push(
      `<line x1="${fmt(chairMidX, 1)}" y1="${fmt(seatY, 1)}" x2="${fmt(chairMidX, 1)}" y2="${floorY - 6}" stroke="var(--muted)" stroke-width="3"/>`
    );
    if (r.needFootrest) {
      parts.push(
        `<rect x="${fmt(ankleX - 8, 1)}" y="${fmt(footY, 1)}" width="40" height="${fmt(footrestH, 1)}" fill="var(--warn-soft)" stroke="var(--warn)" stroke-width="1.5"/>`
      );
    }
    parts.push(
      `<circle cx="${fmt(eyeX - 8, 1)}" cy="${fmt(eyeY + 2, 1)}" r="${headR}" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.8"/>`
    );
    parts.push(
      `<circle cx="${fmt(eyeX, 1)}" cy="${fmt(eyeY, 1)}" r="2.8" fill="var(--accent)"/>`
    );
    parts.push(
      `<polyline points="${fmt(shoulderX, 1)},${fmt(shoulderY, 1)} ${fmt(hipX, 1)},${fmt(seatY - 5, 1)} ${fmt(kneeX, 1)},${fmt(kneeY, 1)} ${fmt(ankleX, 1)},${fmt(footY - 4, 1)} ${fmt(ankleX + 22, 1)},${fmt(footY - 4, 1)}" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
    );
    parts.push(
      `<polyline points="${fmt(shoulderX + 2, 1)},${fmt(shoulderY + 4, 1)} ${fmt(elbowX, 1)},${fmt(elbowY, 1)} ${fmt(handX, 1)},${fmt(elbowY, 1)}" fill="none" stroke="var(--safe)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`
    );
    parts.push(
      `<line x1="${fmt(eyeX, 1)}" y1="${fmt(eyeY, 1)}" x2="${fmt(screenX, 1)}" y2="${fmt(eyeY, 1)}" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="4 3"/>`
    );
    parts.push(
      `<line x1="${fmt(eyeX, 1)}" y1="${fmt(eyeY, 1)}" x2="${fmt(screenX, 1)}" y2="${fmt(gaze15Y, 1)}" stroke="${isFlatLaptop ? "var(--warn)" : "var(--safe)"}" stroke-width="1.4"/>`
    );
    const dimY = Math.max(18, eyeY - 18);
    parts.push(
      `<line x1="${fmt(eyeX, 1)}" y1="${fmt(dimY, 1)}" x2="${fmt(screenX, 1)}" y2="${fmt(dimY, 1)}" stroke="${distColor}" stroke-width="1.4"/>`
    );
    parts.push(
      `<text x="${fmt((eyeX + screenX) / 2, 1)}" y="${fmt(dimY - 5, 1)}" text-anchor="middle" font-size="11" font-weight="600" fill="${distColor}" font-family="var(--mono)">实得眼距 ${fmt(r.eyeDist, 0)} cm · HFOV ${fmt(r.hfov, 1)}°</text>`
    );
    const leftEdgeX = Math.max(132, chairLeftX - 20);
    parts.push(
      `<text x="${fmt(leftEdgeX - 6, 1)}" y="${fmt(eyeY + 3, 1)}" text-anchor="end" font-size="10.5" fill="var(--accent)">视线 0°（眼高 ${fmt(r.eyeH, 0)} cm）</text>`
    );
    parts.push(
      `<text x="${fmt(leftEdgeX - 6, 1)}" y="${fmt(Math.max(eyeY + 26, elbowY) + 3, 1)}" text-anchor="end" font-size="10.5" fill="var(--safe)">前臂水平贴桌面</text>`
    );
    parts.push(
      `<text x="${fmt(leftEdgeX - 6, 1)}" y="${fmt(Math.max(eyeY + 48, seatY + 4), 1)}" text-anchor="end" font-size="10.5" fill="var(--muted)" font-family="var(--mono)">实调座高 ${fmt(r.chairSeatH, 1)} cm</text>`
    );
    if (r.needFootrest) {
      parts.push(
        `<text x="${fmt(leftEdgeX - 6, 1)}" y="${fmt(Math.min(floorY - 10, Math.max(seatY + 28, footY)), 1)}" text-anchor="end" font-size="10.5" font-weight="600" fill="var(--warn)" font-family="var(--mono)">垫脚踏 +${fmt(r.footrest, 1)} cm</text>`
      );
    }
    const rightTextX = wallX + 22;
    parts.push(
      `<text x="${rightTextX}" y="46" font-size="10.5" fill="var(--ink)" font-family="var(--mono)">${r.disp.shortLabel} · 屏离桌背 ${fmt(r.effectiveScreenFromBack, 0)} cm</text>`
    );
    parts.push(
      `<text x="${rightTextX}" y="70" font-size="10.5" fill="${isFlatLaptop ? "var(--danger)" : "var(--safe)"}">${isFlatLaptop ? "低头俯视 >35°（颈椎过载）" : "向下 15° 视觉中心"}</text>`
    );
    parts.push(
      `<text x="${rightTextX}" y="${fmt(Math.max(94, deskTopY + 6), 1)}" font-size="10.5" fill="var(--muted)" font-family="var(--mono)">固定桌高 ${st.deskH} cm</text>`
    );
    parts.push(
      `<text x="${rightTextX}" y="${fmt(Math.min(floorY - 14, Math.max(118, deskTopY + 30)), 1)}" font-size="10.5" fill="var(--muted)" font-family="var(--mono)">桌深 ${st.deskD} cm</text>`
    );
    svg.innerHTML = parts.join("");
  }

  function buildErgoRemediation(r, st) {
    const items = [];
    if (r.needFootrest) {
      items.push({
        level: r.footrest >= 7 ? "warn" : "accent",
        badge: "脚踏补偿",
        title: `配约 ${fmt(r.footrest, 1)} cm 脚踏（机械键盘按 ${fmt(r.footrestWithKb, 1)} cm 算）`,
        desc: `当前书桌（${st.deskH} cm）比理想打字桌高（${fmt(r.idealDesk, 1)} cm）高出 ${fmt(r.footrestSurface, 1)} cm。先把椅子升到座高约 ${fmt(r.chairSeatH, 1)} cm 让前臂与桌面齐平，再用 30–60 元坡面脚踏垫实脚底。`,
      });
    } else {
      items.push({
        level: "safe",
        badge: "高度匹配",
        title: "书桌高度与身高基本匹配（无需额外脚踏）",
        desc: `当前书桌 ${st.deskH} cm 接近理想打字高度 ${fmt(r.idealDesk, 1)} cm，将座高调至约 ${fmt(r.idealSeat, 1)} cm 即可。`,
      });
    }
    if (r.disp.isLaptop && st.mount === "stand") {
      items.push({
        level: "danger",
        badge: "颈椎风险",
        title: "加配折叠笔记本增高支架 + 外接轻薄键盘与鼠标",
        desc: "笔记本直接平放桌面时，屏幕顶边远低于水平视线，持续低头超 35° 会成倍放大颈椎负荷。",
      });
    }
    if (r.eyeDist < r.disp.recMin) {
      if (st.mount === "stand") {
        items.push({
          level: "danger",
          badge: "纵深不足",
          title: `换 C 型夹持悬臂支架可立刻释放约 17 cm 眼距（${fmt(r.eyeDist, 0)} → ${fmt(r.eyeDist + 17, 0)} cm）`,
          desc: `${r.disp.label}建议眼距 ${fmt(r.disp.recMin, 1)}–${fmt(r.disp.recMax, 1)} cm（当前 ${fmt(r.eyeDist, 0)} cm，HFOV ${fmt(r.hfov, 1)}° 偏大）。刨花板桌夹持悬臂时上下各垫加固钢板。`,
        });
      } else if (st.wallGap < 5) {
        items.push({
          level: "warn",
          badge: "窄桌极限",
          title: "已用悬臂仍偏近：把桌子离墙拉出 5–10 cm 或换 24 寸屏",
          desc: `桌深仅 ${st.deskD} cm 配 ${r.disp.label}（推荐 ${fmt(r.disp.recMin, 1)}–${fmt(r.disp.recMax, 1)} cm）。把书桌整体离墙拉出 5–8 cm 让悬臂关节探出桌后，可把 HFOV 压回 40°–55° 舒适区。`,
        });
      } else {
        items.push({
          level: "warn",
          badge: "窄桌极限",
          title: "已拉离墙仍偏近：考虑 24 寸屏或加装夹桌键盘托",
          desc: `当前眼距 ${fmt(r.eyeDist, 0)} cm 仍低于推荐下限 ${fmt(r.disp.recMin, 1)} cm。`,
        });
      }
    } else if (r.eyeDist > r.disp.recMax) {
      items.push({
        level: "warn",
        badge: "视距偏远",
        title: `当前眼距 ${fmt(r.eyeDist, 0)} cm 高于 ${r.disp.label} 推荐上限 ${fmt(r.disp.recMax, 1)} cm`,
        desc: "容易不自觉探头前倾。可将显示器向前拉近 5–10 cm，或将系统缩放调高一档。",
      });
    } else {
      items.push({
        level: "safe",
        badge: "视距达标",
        title: `当前眼距 ${fmt(r.eyeDist, 0)} cm 落在 ${r.disp.label} 推荐区间（${fmt(r.disp.recMin, 1)}–${fmt(r.disp.recMax, 1)} cm）`,
        desc: `水平视角 HFOV ${fmt(r.hfov, 1)}° 处于 40°–55° 舒适带。`,
      });
    }
    return items;
  }

  function renderErgo() {
    document.getElementById("ergoHeightVal").textContent = ergoState.height + " cm";
    document.getElementById("ergoDeskHVal").textContent = ergoState.deskH + " cm";
    document.getElementById("ergoDeskDVal").textContent = ergoState.deskD + " cm";
    document.getElementById("ergoWallGapVal").textContent = ergoState.wallGap + " cm";
    const isLaptop = ergoState.display === "laptop";
    document.getElementById("ergoMountTitle").textContent = isLaptop
      ? "笔记本摆放与支撑方式"
      : "显示器支撑方式";
    const mountBtns = document.querySelectorAll("#ergoMountBtns .btn");
    mountBtns[0].textContent = isLaptop ? "平放桌面（离桌背 25 cm）" : "原装底座（离桌背 25 cm）";
    mountBtns[1].textContent = isLaptop
      ? "增高支架 + 外接键盘（离桌背 8 cm）"
      : "C 型夹持悬臂支架（离桌背 8 cm）";
    document.getElementById("ergoMountHint").textContent = isLaptop
      ? "平放桌面不仅挤占纵深，更会迫使颈椎持续低头；配合折叠支架与外接键盘可同时解决高度与眼距。"
      : "原装底座通常将屏幕推离后沿约 25 cm；C 型夹持悬臂可退至约 8 cm，再把书桌离墙拉出 5 cm 可继续释放视距。";
    const r = Core.calcErgo(ergoState);
    document.getElementById("ergoMetrics").innerHTML = [
      { k: "理想座高（0.25H + 鞋底）", v: fmt(r.idealSeat, 1) + " cm", cls: "" },
      { k: "理想打字桌高（≈0.3825H+2）", v: fmt(r.idealDesk, 1) + " cm", cls: "" },
      {
        k: "所需脚踏高度",
        v: r.needFootrest ? fmt(r.footrest, 1) + " cm" : "0 cm（免垫）",
        cls: r.needFootrest ? "warn" : "safe",
      },
      {
        k: `实得眼距（推荐 ${fmt(r.disp.recMin, 1)}–${fmt(r.disp.recMax, 1)}）`,
        v: fmt(r.eyeDist, 0) + " cm",
        cls: r.distStatus,
      },
      {
        k: "水平视角 HFOV",
        v: fmt(r.hfov, 1) + "°",
        cls: r.hfov > 55 ? "danger" : r.hfov < 35 ? "warn" : "safe",
      },
    ]
      .map(function (m) {
        return `<div class="metric"><div class="k">${m.k}</div><div class="v ${m.cls}">${m.v}</div></div>`;
      })
      .join("");
    renderErgoSvg(r, ergoState);
    const items = buildErgoRemediation(r, ergoState);
    const hasIssue = items.some(function (it) {
      return it.level === "danger" || it.level === "warn";
    });
    document.getElementById("ergoStatusTag").textContent = hasIssue
      ? "存在可低成本改善项"
      : "当前尺寸与视距均在舒适区间";
    document.getElementById("ergoRemediation").innerHTML = items
      .map(function (it) {
        return (
          `<li class="audit-item">` +
          `<span class="tag ${it.level}">${escapeHtml(it.badge)}</span>` +
          `<div><div class="audit-title">${escapeHtml(it.title)}</div>` +
          `<div class="audit-desc">${escapeHtml(it.desc)}</div></div>` +
          `</li>`
        );
      })
      .join("");
  }

  function initErgo() {
    [
      ["ergoHeight", "height"],
      ["ergoDeskH", "deskH"],
      ["ergoDeskD", "deskD"],
      ["ergoWallGap", "wallGap"],
    ].forEach(function (pair) {
      document.getElementById(pair[0]).addEventListener("input", function (e) {
        ergoState[pair[1]] = Number(e.target.value);
        renderErgo();
      });
    });
    document.getElementById("ergoIncludeKb").addEventListener("change", function (e) {
      ergoState.includeKb = e.target.checked;
      renderErgo();
    });
    document.querySelectorAll("#ergoDisplayBtns .btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ergoState.display = btn.getAttribute("data-display");
        document.querySelectorAll("#ergoDisplayBtns .btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderErgo();
      });
    });
    document.querySelectorAll("#ergoMountBtns .btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ergoState.mount = btn.getAttribute("data-mount");
        document.querySelectorAll("#ergoMountBtns .btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderErgo();
      });
    });
    renderErgo();
  }

  /* =====================================================================
   * TAB 02A: Split Bill
   * ===================================================================== */

  function defaultSplitState() {
    return {
      mode: "tiered",
      city: "default",
      t1Limit: 240,
      t2Limit: 400,
      r1: 0.5,
      r2: 0.55,
      r3: 0.8,
      rFlat: 1.2,
      meterMode: "usage",
      totalMeter: 520,
      totalPrev: 1000,
      totalCurr: 1520,
      extraWater: 0,
      extraGas: 0,
      extraNet: 0,
      roommates: [
        { id: "a", name: "室友 A", kwh: 260, prev: 200, curr: 460, active: true },
        { id: "b", name: "室友 B", kwh: 90, prev: 80, curr: 170, active: true },
        { id: "c", name: "室友 C", kwh: 50, prev: 40, curr: 90, active: true },
      ],
      nextId: 4,
    };
  }

  let splitState = Object.assign(defaultSplitState(), loadJson(SPLIT_KEY, {}));
  if (!Array.isArray(splitState.roommates) || splitState.roommates.length === 0) {
    splitState = defaultSplitState();
  }
  let lastSplitResult = null;

  function persistSplit() {
    saveJson(SPLIT_KEY, splitState);
  }

  function getTotalMeterKwh() {
    if (splitState.meterMode === "readings") {
      return Math.max(0, Number(splitState.totalCurr) - Number(splitState.totalPrev));
    }
    return Math.max(0, Number(splitState.totalMeter) || 0);
  }

  function getRoommateUsage(rm) {
    if (splitState.meterMode === "readings") {
      return Math.max(0, Number(rm.curr) - Number(rm.prev));
    }
    return Math.max(0, Number(rm.kwh) || 0);
  }

  function refreshTierLabels() {
    const t1 = splitState.t1Limit;
    const t2 = splitState.t2Limit;
    document.getElementById("labelTier1").textContent = `一档 0–${t1}`;
    document.getElementById("labelTier2").textContent = `二档 ${t1 + 1}–${t2}`;
    document.getElementById("labelTier3").textContent = `三档 ${t2}+`;
  }

  function applyCityPreset(cityId) {
    const preset = Core.CITY_TARIFF_PRESETS[cityId] || Core.CITY_TARIFF_PRESETS.default;
    splitState.city = cityId;
    splitState.t1Limit = preset.t1Limit;
    splitState.t2Limit = preset.t2Limit;
    splitState.r1 = preset.r1;
    splitState.r2 = preset.r2;
    splitState.r3 = preset.r3;
    document.getElementById("limitTier1").value = preset.t1Limit;
    document.getElementById("limitTier2").value = preset.t2Limit;
    document.getElementById("rateTier1").value = preset.r1;
    document.getElementById("rateTier2").value = preset.r2;
    document.getElementById("rateTier3").value = preset.r3;
    document.getElementById("cityPresetNote").textContent = preset.note;
    refreshTierLabels();
  }

  function renderRoommateInputs() {
    const readings = splitState.meterMode === "readings";
    const head = document.getElementById("roommateHead");
    head.classList.toggle("readings-mode", readings);
    head.innerHTML = readings
      ? "<span></span><span>室友（勾选参与）</span><span>上月表底</span><span>本月表底</span><span></span>"
      : "<span></span><span>室友（勾选参与）</span><span>分表 kWh</span><span></span>";
    const wrap = document.getElementById("roommateList");
    wrap.innerHTML = splitState.roommates
      .map(function (rm, idx) {
        const usage = getRoommateUsage(rm);
        if (readings) {
          return (
            `<div class="roommate-row readings-mode ${rm.active ? "" : "inactive"}" data-rm-idx="${idx}">` +
            `<input type="checkbox" class="rm-active" ${rm.active ? "checked" : ""} aria-label="启用${escapeHtml(rm.name)}" />` +
            `<input type="text" class="rm-name" value="${escapeHtml(rm.name)}" maxlength="16" />` +
            `<input type="number" class="rm-prev" min="0" step="0.1" value="${rm.prev}" title="上月表底" />` +
            `<input type="number" class="rm-curr" min="0" step="0.1" value="${rm.curr}" title="本月表底 → ${fmt(usage, 1)} kWh" />` +
            `<button type="button" class="rm-del" data-rm-del="${idx}" aria-label="删除">×</button>` +
            `</div>`
          );
        }
        return (
          `<div class="roommate-row ${rm.active ? "" : "inactive"}" data-rm-idx="${idx}">` +
          `<input type="checkbox" class="rm-active" ${rm.active ? "checked" : ""} aria-label="启用${escapeHtml(rm.name)}" />` +
          `<input type="text" class="rm-name" value="${escapeHtml(rm.name)}" maxlength="16" />` +
          `<input type="number" class="rm-kwh" min="0" step="0.1" value="${rm.kwh}" />` +
          `<button type="button" class="rm-del" data-rm-del="${idx}" aria-label="删除">×</button>` +
          `</div>`
        );
      })
      .join("");
    wrap.querySelectorAll(".roommate-row").forEach(function (row) {
      const idx = Number(row.getAttribute("data-rm-idx"));
      const chk = row.querySelector(".rm-active");
      const nameIn = row.querySelector(".rm-name");
      chk.addEventListener("change", function () {
        splitState.roommates[idx].active = chk.checked;
        persistSplit();
        renderSplit();
      });
      nameIn.addEventListener("input", function () {
        splitState.roommates[idx].name = nameIn.value.trim() || "室友 " + (idx + 1);
        persistSplit();
        renderSplit();
      });
      const kwhIn = row.querySelector(".rm-kwh");
      if (kwhIn) {
        kwhIn.addEventListener("input", function () {
          splitState.roommates[idx].kwh = Math.max(0, Number(kwhIn.value) || 0);
          persistSplit();
          renderSplit();
        });
      }
      const prevIn = row.querySelector(".rm-prev");
      const currIn = row.querySelector(".rm-curr");
      if (prevIn && currIn) {
        prevIn.addEventListener("input", function () {
          splitState.roommates[idx].prev = Math.max(0, Number(prevIn.value) || 0);
          persistSplit();
          renderSplit();
        });
        currIn.addEventListener("input", function () {
          splitState.roommates[idx].curr = Math.max(0, Number(currIn.value) || 0);
          persistSplit();
          renderSplit();
        });
      }
      row.querySelector(".rm-del").addEventListener("click", function (e) {
        e.stopPropagation();
        if (splitState.roommates.length <= 1) return;
        splitState.roommates.splice(idx, 1);
        persistSplit();
        renderRoommateInputs();
        renderSplit();
      });
    });
  }

  function renderSplit() {
    const active = splitState.roommates.filter(function (rm) {
      return rm.active;
    });
    const totalMeter = getTotalMeterKwh();
    const subSum = active.reduce(function (acc, rm) {
      return acc + getRoommateUsage(rm);
    }, 0);
    const publicKwh = totalMeter - subSum;
    const errBox = document.getElementById("splitErrorBox");
    const copyBtn = document.getElementById("copyBillBtn");
    document.getElementById("publicDiffHint").textContent =
      publicKwh >= 0
        ? `公区/线损 ${fmt(publicKwh, 1)} kWh`
        : `分表超总表 ${fmt(-publicKwh, 1)} kWh`;
    document.getElementById("totalUsageField").style.display =
      splitState.meterMode === "usage" ? "block" : "none";
    document.getElementById("totalReadingField").style.display =
      splitState.meterMode === "readings" ? "grid" : "none";
    document.getElementById("rollMonthBtn").style.display =
      splitState.meterMode === "readings" ? "inline-flex" : "none";

    if (active.length === 0) {
      errBox.style.display = "block";
      errBox.className = "alert danger";
      errBox.innerHTML =
        `<div class="alert-title">至少勾选 1 位参与分摊的室友</div>` +
        `<div class="alert-body">请在左侧勾选至少一位室友以计算公区与电费分摊。</div>`;
      document.getElementById("splitMetrics").innerHTML = "";
      document.getElementById("splitTierBar").innerHTML = "";
      document.getElementById("splitTableBody").innerHTML = "";
      document.getElementById("splitAllocBody").innerHTML = "";
      copyBtn.disabled = true;
      lastSplitResult = null;
      return;
    }
    if (subSum > totalMeter + 1e-6) {
      errBox.style.display = "block";
      errBox.className = "alert danger";
      errBox.innerHTML =
        `<div class="alert-title">分表读数之和大于当月总表读数，无法计算公区差额</div>` +
        `<div class="alert-body">当前分表之和为 <strong>${fmt(subSum, 1)} kWh</strong>，超过总表 <strong>${fmt(totalMeter, 1)} kWh</strong>。请核对是否抄错小数位、跨抄表日读数或分表倍率错误。</div>`;
      document.getElementById("splitMetrics").innerHTML = "";
      document.getElementById("splitTierBar").innerHTML = "";
      document.getElementById("splitTableBody").innerHTML = "";
      document.getElementById("splitAllocBody").innerHTML = "";
      copyBtn.disabled = true;
      lastSplitResult = null;
      return;
    }
    errBox.style.display = "none";
    copyBtn.disabled = false;

    const tiers = Core.buildTiers(splitState);
    const bill = Core.calcTieredTotalBill(totalMeter, tiers);
    const blendedRate = totalMeter > 0 ? bill.totalCost / totalMeter : 0;
    const publicEach = publicKwh / active.length;
    const effById = {};
    active.forEach(function (rm) {
      effById[rm.id] = getRoommateUsage(rm) + publicEach;
    });
    const marginal = Core.allocateTieredMarginal(active, effById, tiers);
    const equalRaw = active.map(function () {
      return bill.totalCost / active.length;
    });
    const blendedRaw = active.map(function (rm) {
      return effById[rm.id] * blendedRate;
    });
    const margRaw = active.map(function (rm) {
      return marginal.costs[rm.id];
    });
    const equalRounded = Core.roundConservingCents(equalRaw, bill.totalCost);
    const blendedRounded = Core.roundConservingCents(blendedRaw, bill.totalCost);
    const margRounded = Core.roundConservingCents(margRaw, bill.totalCost);
    const extras =
      Math.max(0, Number(splitState.extraWater) || 0) +
      Math.max(0, Number(splitState.extraGas) || 0) +
      Math.max(0, Number(splitState.extraNet) || 0);
    const extraEachRaw = extras / active.length;
    const extraRounded = Core.roundConservingCents(
      active.map(function () {
        return extraEachRaw;
      }),
      extras
    );

    const rows = active.map(function (rm, i) {
      const tArr = marginal.perTier[rm.id];
      return {
        id: rm.id,
        name: rm.name,
        sub: getRoommateUsage(rm),
        eff: effById[rm.id],
        equalCost: equalRounded[i],
        blendedCost: blendedRounded[i],
        margCost: margRounded[i],
        extraShare: extraRounded[i],
        t1: tArr[0] || 0,
        t2: tArr[1] || 0,
        t3: tArr[2] || 0,
      };
    });

    lastSplitResult = {
      mode: splitState.mode,
      totalMeter,
      subSum,
      publicKwh,
      publicEach,
      totalCost: bill.totalCost,
      blendedRate,
      breakdown: bill.breakdown,
      extras,
      rows,
    };

    document.getElementById("splitMetrics").innerHTML = [
      { k: "当月总电费", v: fmt(bill.totalCost, 2) + " 元", cls: "accent" },
      { k: "全屋综合均价", v: fmt(blendedRate, 4) + " 元/度", cls: "" },
      { k: "分表合计", v: fmt(subSum, 1) + " kWh", cls: "" },
      {
        k: `公区与线损（均摊 ${active.length} 人）`,
        v: `${fmt(publicKwh, 1)} kWh（${fmt(publicEach, 1)}/人）`,
        cls: publicKwh / Math.max(1, totalMeter) > 0.35 ? "warn" : "",
      },
      {
        k: "水/气/网合计",
        v: fmt(extras, 2) + " 元",
        cls: extras > 0 ? "accent" : "",
      },
    ]
      .map(function (m) {
        return `<div class="metric"><div class="k">${m.k}</div><div class="v ${m.cls}">${m.v}</div></div>`;
      })
      .join("");

    document.getElementById("splitTierBar").innerHTML = bill.breakdown
      .map(function (b) {
        return `<span>${escapeHtml(b.name)}：<strong>${fmt(b.used, 1)}</strong> 度 × ${fmt(b.rate, 2)} = <strong>${fmt(b.cost, 2)}</strong> 元</span>`;
      })
      .join("");

    const method = document.getElementById("billExportMethod").value;
    document.getElementById("splitTableBody").innerHTML =
      rows
        .map(function (r) {
          const elec =
            method === "marginal"
              ? r.margCost
              : method === "blended"
              ? r.blendedCost
              : r.equalCost;
          return (
            `<tr>` +
            `<td>${escapeHtml(r.name)}</td>` +
            `<td class="num">${fmt(r.sub, 1)}</td>` +
            `<td class="num">${fmt(r.eff, 1)}</td>` +
            `<td class="num">${fmt(r.equalCost, 2)} 元</td>` +
            `<td class="num">${fmt(r.blendedCost, 2)} 元</td>` +
            `<td class="num"><strong>${fmt(r.margCost, 2)} 元</strong></td>` +
            `<td class="num"><strong>${fmt(elec + r.extraShare, 2)} 元</strong></td>` +
            `</tr>`
          );
        })
        .join("") +
      `<tr class="sum-row">` +
      `<td>合计（严格守恒到分）</td>` +
      `<td class="num">${fmt(subSum, 1)}</td>` +
      `<td class="num">${fmt(totalMeter, 1)}</td>` +
      `<td class="num">${fmt(bill.totalCost, 2)} 元</td>` +
      `<td class="num">${fmt(bill.totalCost, 2)} 元</td>` +
      `<td class="num">${fmt(bill.totalCost, 2)} 元</td>` +
      `<td class="num">${fmt(bill.totalCost + extras, 2)} 元</td>` +
      `</tr>`;

    document.getElementById("splitAllocBody").innerHTML = rows
      .map(function (r) {
        if (splitState.mode === "flat") {
          return (
            `<tr>` +
            `<td>${escapeHtml(r.name)}</td>` +
            `<td class="num">${fmt(r.t1, 1)} 度</td>` +
            `<td class="num">—</td>` +
            `<td class="num">—</td>` +
            `<td class="num">${fmt(r.eff, 1)} 度</td>` +
            `<td class="num"><strong>${fmt(r.margCost, 2)} 元</strong></td>` +
            `</tr>`
          );
        }
        return (
          `<tr>` +
          `<td>${escapeHtml(r.name)}</td>` +
          `<td class="num">${fmt(r.t1, 1)} 度</td>` +
          `<td class="num">${fmt(r.t2, 1)} 度</td>` +
          `<td class="num">${fmt(r.t3, 1)} 度</td>` +
          `<td class="num">${fmt(r.eff, 1)} 度</td>` +
          `<td class="num"><strong>${fmt(r.margCost, 2)} 元</strong></td>` +
          `</tr>`
        );
      })
      .join("");
  }

  function buildWechatStatement() {
    if (!lastSplitResult) return "";
    const res = lastSplitResult;
    const method = document.getElementById("billExportMethod").value;
    const methodLabel =
      method === "marginal"
        ? "阶梯配额注水法（人均平分各档配额，超额用电者承担高档加价）"
        : method === "blended"
        ? "综合均价法（公区均摊 + 全屋综合单价）"
        : "粗暴人均";
    const lines = [
      "【本月合租电费对账单】",
      `1. 总表用电：${fmt(res.totalMeter, 1)} kWh，应付总电费 ${fmt(res.totalCost, 2)} 元（综合单价 ${fmt(res.blendedRate, 4)} 元/度）`,
      `2. 分表合计：${fmt(res.subSum, 1)} kWh；公区与线损差额：${fmt(res.publicKwh, 1)} kWh（${res.rows.length} 人均摊，每人 ${fmt(res.publicEach, 1)} kWh）`,
      "3. 电价分档明细：" +
        res.breakdown
          .map(function (b) {
            return `${b.name} ${fmt(b.used, 1)}度×${fmt(b.rate, 2)}=${fmt(b.cost, 2)}元`;
          })
          .join("；"),
      `4. 分摊口径：${methodLabel}（金额按最大余数法精确到分，合计守恒）`,
    ];
    if (res.extras > 0) {
      lines.push(
        `5. 水费 ${fmt(splitState.extraWater, 2)} + 燃气 ${fmt(splitState.extraGas, 2)} + 宽带/物业 ${fmt(splitState.extraNet, 2)} = ${fmt(res.extras, 2)} 元，按人数均摊`
      );
      lines.push("6. 每人应付明细：");
    } else {
      lines.push("5. 每人应付明细：");
    }
    res.rows.forEach(function (r) {
      const amt =
        method === "marginal"
          ? r.margCost
          : method === "blended"
          ? r.blendedCost
          : r.equalCost;
      const tierDetail =
        method === "marginal" && res.mode === "tiered"
          ? `（一档${fmt(r.t1, 1)} / 二档${fmt(r.t2, 1)} / 三档${fmt(r.t3, 1)}）`
          : "";
      const extraNote = res.extras > 0 ? ` + 水网 ${fmt(r.extraShare, 2)}` : "";
      lines.push(
        `- ${r.name}：卧室 ${fmt(r.sub, 1)} + 公区 ${fmt(res.publicEach, 1)} = ${fmt(r.eff, 1)} kWh${tierDetail} -> 电费 ${fmt(amt, 2)}${extraNote} = 合计 ${fmt(amt + r.extraShare, 2)} 元`
      );
    });
    lines.push("请核对各自卧室分表照片，无误后转账即可。");
    return lines.join("\n");
  }

  function initSplit() {
    const sel = document.getElementById("cityPresetSelect");
    sel.innerHTML = Object.keys(Core.CITY_TARIFF_PRESETS)
      .map(function (id) {
        const p = Core.CITY_TARIFF_PRESETS[id];
        return `<option value="${id}">${escapeHtml(p.label)}</option>`;
      })
      .join("");
    sel.value = splitState.city || "default";
    applyCityPreset(sel.value);
    document.getElementById("rateFlat").value = splitState.rFlat;
    document.getElementById("totalMeterInput").value = splitState.totalMeter;
    document.getElementById("totalPrevInput").value = splitState.totalPrev;
    document.getElementById("totalCurrInput").value = splitState.totalCurr;
    document.getElementById("extraWater").value = splitState.extraWater;
    document.getElementById("extraGas").value = splitState.extraGas;
    document.getElementById("extraNet").value = splitState.extraNet;
    document.querySelectorAll("#tariffModeBtns .btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tariff") === splitState.mode);
    });
    document.getElementById("tierConfigWrap").style.display =
      splitState.mode === "tiered" ? "block" : "none";
    document.getElementById("flatRateBox").style.display =
      splitState.mode === "flat" ? "block" : "none";
    document.querySelectorAll("#meterInputModeBtns .btn").forEach(function (b) {
      b.classList.toggle(
        "active",
        b.getAttribute("data-meter-mode") === splitState.meterMode
      );
    });

    renderRoommateInputs();

    sel.addEventListener("change", function () {
      applyCityPreset(sel.value);
      persistSplit();
      renderSplit();
    });
    document.querySelectorAll("#tariffModeBtns .btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        splitState.mode = btn.getAttribute("data-tariff");
        document.querySelectorAll("#tariffModeBtns .btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        document.getElementById("tierConfigWrap").style.display =
          splitState.mode === "tiered" ? "block" : "none";
        document.getElementById("flatRateBox").style.display =
          splitState.mode === "flat" ? "block" : "none";
        persistSplit();
        renderSplit();
      });
    });
    document.querySelectorAll("#meterInputModeBtns .btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        splitState.meterMode = btn.getAttribute("data-meter-mode");
        document.querySelectorAll("#meterInputModeBtns .btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        persistSplit();
        renderRoommateInputs();
        renderSplit();
      });
    });
    [
      ["limitTier1", "t1Limit"],
      ["limitTier2", "t2Limit"],
      ["rateTier1", "r1"],
      ["rateTier2", "r2"],
      ["rateTier3", "r3"],
      ["rateFlat", "rFlat"],
      ["totalMeterInput", "totalMeter"],
      ["totalPrevInput", "totalPrev"],
      ["totalCurrInput", "totalCurr"],
      ["extraWater", "extraWater"],
      ["extraGas", "extraGas"],
      ["extraNet", "extraNet"],
    ].forEach(function (pair) {
      document.getElementById(pair[0]).addEventListener("input", function (e) {
        splitState[pair[1]] = Math.max(0, Number(e.target.value) || 0);
        if (pair[0].indexOf("limit") === 0) refreshTierLabels();
        persistSplit();
        renderSplit();
      });
    });
    document.getElementById("billExportMethod").addEventListener("change", renderSplit);
    document.getElementById("copyBillBtn").addEventListener("click", function (e) {
      const text = buildWechatStatement();
      if (text) copyText(text, e.currentTarget, "已复制微信对账单");
    });
    document.getElementById("addRoommateBtn").addEventListener("click", function () {
      if (splitState.roommates.length >= 6) return;
      const n = splitState.nextId++;
      splitState.roommates.push({
        id: "r" + n,
        name: "室友 " + String.fromCharCode(64 + n),
        kwh: 0,
        prev: 0,
        curr: 0,
        active: true,
      });
      persistSplit();
      renderRoommateInputs();
      renderSplit();
    });
    document.getElementById("rollMonthBtn").addEventListener("click", function () {
      splitState.totalPrev = splitState.totalCurr;
      splitState.roommates.forEach(function (rm) {
        rm.prev = rm.curr;
      });
      persistSplit();
      document.getElementById("totalPrevInput").value = splitState.totalPrev;
      renderRoommateInputs();
      renderSplit();
    });
    document.getElementById("resetSplitBtn").addEventListener("click", function () {
      if (!window.confirm("恢复示例数据会覆盖当前室友与电表读数，确定吗？")) return;
      splitState = defaultSplitState();
      persistSplit();
      document.getElementById("cityPresetSelect").value = "default";
      applyCityPreset("default");
      document.getElementById("rateFlat").value = splitState.rFlat;
      document.getElementById("totalMeterInput").value = splitState.totalMeter;
      document.getElementById("totalPrevInput").value = splitState.totalPrev;
      document.getElementById("totalCurrInput").value = splitState.totalCurr;
      document.getElementById("extraWater").value = 0;
      document.getElementById("extraGas").value = 0;
      document.getElementById("extraNet").value = 0;
      renderRoommateInputs();
      renderSplit();
    });
    renderSplit();
  }

  /* =====================================================================
   * TAB 02B/C: Breaker + Pulse Meter
   * ===================================================================== */

  const APPLIANCES = [
    { id: "heater", name: "电暖器", watts: 2000 },
    { id: "water", name: "热水器", watts: 2000 },
    { id: "dryer", name: "吹风机", watts: 1800 },
    { id: "kettle", name: "电水壶", watts: 1500 },
    { id: "induction", name: "电磁炉", watts: 2100 },
    { id: "ac", name: "空调", watts: 1200 },
    { id: "microwave", name: "微波炉", watts: 1000 },
    { id: "rice", name: "电饭煲", watts: 800 },
    { id: "pc", name: "主机 + 显示器", watts: 450 },
    { id: "fridge", name: "冰箱", watts: 120 },
  ];
  const BREAKERS = {
    strip10: { label: "10A 普通排插（2200W）", ratedA: 10, ratedW: 2200, isStrip: true },
    c16: { label: "C16 插座分路空开（3520W）", ratedA: 16, ratedW: 3520, isStrip: false },
    c20: { label: "C20 空调专线（4400W）", ratedA: 20, ratedW: 4400, isStrip: false },
    c32: { label: "C32 入户总开（7040W）", ratedA: 32, ratedW: 7040, isStrip: false },
  };
  const breakerState = {
    breakerId: "c16",
    qty: { heater: 1, dryer: 1, pc: 1 },
    customW: 0,
  };
  const pulseState = {
    cImp: 1600,
    loadW: 1000,
    voltage: 220,
    pulses: 10,
    running: false,
    startTs: 0,
    elapsedSec: null,
    raf: null,
  };

  function totalBreakerWatts() {
    let total = Math.max(0, Number(breakerState.customW) || 0);
    APPLIANCES.forEach(function (ap) {
      total += (breakerState.qty[ap.id] || 0) * ap.watts;
    });
    return total;
  }

  function renderAppliances() {
    const grid = document.getElementById("applianceGrid");
    grid.innerHTML = APPLIANCES.map(function (ap) {
      const qty = breakerState.qty[ap.id] || 0;
      return (
        `<div class="appliance-item ${qty > 0 ? "checked" : ""}" data-ap="${ap.id}">` +
        `<span class="appliance-left"><span>${escapeHtml(ap.name)}</span></span>` +
        `<span class="appliance-stepper">` +
        `<button type="button" class="step-btn" data-ap-dec="${ap.id}">−</button>` +
        `<span class="step-qty">${qty}</span>` +
        `<button type="button" class="step-btn" data-ap-inc="${ap.id}">+</button>` +
        `<span class="appliance-w">${ap.watts} W</span>` +
        `</span></div>`
      );
    }).join("");
    grid.querySelectorAll("[data-ap-inc]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-ap-inc");
        breakerState.qty[id] = Math.min(4, (breakerState.qty[id] || 0) + 1);
        renderAppliances();
        renderBreaker();
      });
    });
    grid.querySelectorAll("[data-ap-dec]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-ap-dec");
        breakerState.qty[id] = Math.max(0, (breakerState.qty[id] || 0) - 1);
        renderAppliances();
        renderBreaker();
      });
    });
  }

  function renderBreakerSvg(totalW, amps, ratio, brk) {
    const svg = document.getElementById("breakerSvg");
    const padL = 22;
    const padR = 22;
    const barW = 680 - padL - padR;
    const barY = 50;
    const barH = 26;
    const maxR = Math.max(1.8, Math.ceil((ratio + 0.25) * 4) / 4);
    function rx(rVal) {
      return padL + (clamp(rVal, 0, maxR) / maxR) * barW;
    }
    const x0 = rx(0);
    const x100 = rx(1.0);
    const xCur = rx(ratio);
    let fillCol = "var(--safe)";
    const parts = [];
    if (brk.isStrip) {
      const x85 = rx(0.85);
      fillCol = ratio > 1.0 ? "var(--danger)" : ratio > 0.85 ? "var(--warn)" : "var(--safe)";
      parts.push(
        `<rect x="${fmt(x0, 1)}" y="${barY}" width="${fmt(x85 - x0, 1)}" height="${barH}" fill="var(--safe-soft)"/>`
      );
      parts.push(
        `<rect x="${fmt(x85, 1)}" y="${barY}" width="${fmt(x100 - x85, 1)}" height="${barH}" fill="var(--warn-soft)"/>`
      );
      parts.push(
        `<rect x="${fmt(x100, 1)}" y="${barY}" width="${fmt(rx(maxR) - x100, 1)}" height="${barH}" fill="var(--danger-soft)"/>`
      );
      parts.push(
        `<rect x="${fmt(x0, 1)}" y="${barY}" width="${fmt(barW, 1)}" height="${barH}" fill="none" stroke="var(--border-strong)" stroke-width="1"/>`
      );
      if (xCur > x0) {
        parts.push(
          `<rect x="${fmt(x0, 1)}" y="${barY + 5}" width="${fmt(Math.max(0, xCur - x0), 1)}" height="${barH - 10}" fill="${fillCol}" rx="1"/>`
        );
      }
      parts.push(
        `<line x1="${fmt(x100, 1)}" y1="${barY - 12}" x2="${fmt(x100, 1)}" y2="${barY + barH + 12}" stroke="var(--danger)" stroke-width="1.5"/>`
      );
      parts.push(
        `<text x="${fmt(x100, 1)}" y="24" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--danger)" font-family="var(--mono)">1.00× 10A 排插红线（2200W @220V）</text>`
      );
      parts.push(
        `<text x="${fmt(x85, 1)}" y="${barY + barH + 26}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--warn)" font-family="var(--mono)">0.85× 接近过热区</text>`
      );
    } else {
      const x113 = rx(1.13);
      const x145 = rx(1.45);
      if (ratio >= 1.45) fillCol = "var(--danger)";
      else if (ratio > 1.13) fillCol = "var(--danger)";
      else if (ratio > 1.0) fillCol = "var(--warn)";
      parts.push(
        `<rect x="${fmt(x0, 1)}" y="${barY}" width="${fmt(x100 - x0, 1)}" height="${barH}" fill="var(--safe-soft)"/>`
      );
      parts.push(
        `<rect x="${fmt(x100, 1)}" y="${barY}" width="${fmt(x113 - x100, 1)}" height="${barH}" fill="var(--warn-soft)"/>`
      );
      parts.push(
        `<rect x="${fmt(x113, 1)}" y="${barY}" width="${fmt(x145 - x113, 1)}" height="${barH}" fill="var(--warn-soft)" opacity="0.85"/>`
      );
      parts.push(
        `<rect x="${fmt(x145, 1)}" y="${barY}" width="${fmt(rx(maxR) - x145, 1)}" height="${barH}" fill="var(--danger-soft)"/>`
      );
      parts.push(
        `<rect x="${fmt(x0, 1)}" y="${barY}" width="${fmt(barW, 1)}" height="${barH}" fill="none" stroke="var(--border-strong)" stroke-width="1"/>`
      );
      if (xCur > x0) {
        parts.push(
          `<rect x="${fmt(x0, 1)}" y="${barY + 5}" width="${fmt(Math.max(0, xCur - x0), 1)}" height="${barH - 10}" fill="${fillCol}" rx="1"/>`
        );
      }
      parts.push(
        `<line x1="${fmt(x100, 1)}" y1="${barY - 12}" x2="${fmt(x100, 1)}" y2="${barY + barH + 12}" stroke="var(--safe)" stroke-width="1.5"/>`
      );
      parts.push(
        `<line x1="${fmt(x113, 1)}" y1="${barY - 12}" x2="${fmt(x113, 1)}" y2="${barY + barH + 12}" stroke="var(--warn)" stroke-width="1.5" stroke-dasharray="3 2"/>`
      );
      parts.push(
        `<line x1="${fmt(x145, 1)}" y1="${barY - 12}" x2="${fmt(x145, 1)}" y2="${barY + barH + 12}" stroke="var(--danger)" stroke-width="1.5" stroke-dasharray="3 2"/>`
      );
      const label145Y = x145 - x113 < 70 ? barY + barH + 26 : 24;
      const label113Y = label145Y === 24 ? barY + barH + 26 : 24;
      parts.push(
        `<text x="${fmt(x100, 1)}" y="24" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--safe)" font-family="var(--mono)">1.00× 额定 (${brk.ratedA}A)</text>`
      );
      parts.push(
        `<text x="${fmt(x113, 1)}" y="${label113Y}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--warn)" font-family="var(--mono)">1.13× 不脱扣线</text>`
      );
      parts.push(
        `<text x="${fmt(x145, 1)}" y="${label145Y}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--danger)" font-family="var(--mono)">1.45× 必跳闸 (${fmt(brk.ratedA * 1.45, 1)}A)</text>`
      );
    }
    parts.push(
      `<line x1="${fmt(xCur, 1)}" y1="${barY - 5}" x2="${fmt(xCur, 1)}" y2="${barY + barH + 5}" stroke="var(--ink)" stroke-width="2.2"/>`
    );
    const labelAnchor = xCur > 570 ? "end" : xCur < 120 ? "start" : "middle";
    const labelX = clamp(xCur, padL + 4, 680 - padR - 4);
    parts.push(
      `<text x="${fmt(labelX, 1)}" y="${barY + barH + 44}" text-anchor="${labelAnchor}" font-size="11.5" font-weight="700" fill="${fillCol}" font-family="var(--mono)">当前负载：${totalW} W / ${fmt(amps, 2)} A（${fmt(ratio, 2)}× In）</text>`
    );
    parts.push(
      `<text x="${padL}" y="${barY + barH + 26}" font-size="10" fill="var(--muted)" font-family="var(--mono)">0 A</text>`
    );
    svg.innerHTML = parts.join("");
  }

  function renderBreaker() {
    const brk = BREAKERS[breakerState.breakerId];
    const totalW = totalBreakerWatts();
    const status = Core.calcBreakerStatus(totalW, brk.ratedA, brk.isStrip);
    document.getElementById("customLoadVal").textContent = breakerState.customW + " W";
    document.getElementById("breakerMetrics").innerHTML = [
      { k: "并发总功率", v: totalW + " W", cls: status.cls },
      { k: "估算总电流（220V）", v: fmt(status.amps, 2) + " A", cls: status.cls },
      { k: "负载率（相对额定）", v: fmt(status.ratio * 100, 0) + "%", cls: status.cls },
      { k: "当前状态判定", v: status.text, cls: status.cls },
    ]
      .map(function (m) {
        return `<div class="metric"><div class="k">${m.k}</div><div class="v ${m.cls}">${m.v}</div></div>`;
      })
      .join("");
    renderBreakerSvg(totalW, status.amps, status.ratio, brk);
    const alerts = [];
    if (breakerState.breakerId === "c16" && totalW >= 2200 && totalW <= 3520) {
      alerts.push(
        `<div class="alert warn"><div class="alert-title">关键盲区提醒：2400–3500 W 区间（当前 ${totalW} W）</div><div class="alert-body">上游 16A 空开不会跳，但若插在同一个 10A 排插上会持续过热熔化。大功率取暖器、电水壶、吹风机应直接插入墙面固定五孔插座。</div></div>`
      );
    }
    if (brk.isStrip && totalW > brk.ratedW) {
      alerts.push(
        `<div class="alert danger"><div class="alert-title">10A 排插超载（${totalW} W > 2200 W）</div><div class="alert-body">普通 10A 排插无内置过载断路器；上游 C16 在 2200–3520 W 之间完全无感。请立即错峰使用或拆分到不同墙面插座。</div></div>`
      );
    } else if (!brk.isStrip && status.ratio > 1.13) {
      alerts.push(
        `<div class="alert danger"><div class="alert-title">已超过 ${brk.label} 1.13× 不脱扣线（当前 ${fmt(status.ratio, 2)}× In）</div><div class="alert-body">按 GB/T 10963.1，建议错开高功率阻性电器，防止突然断电损毁未保存代码。</div></div>`
      );
    } else if (totalW === 0) {
      alerts.push(
        `<div class="alert"><div class="alert-body">请在左侧增减电器台数，实时查看电流倍率与保护设备动作区间。</div></div>`
      );
    } else if (alerts.length === 0) {
      alerts.push(
        `<div class="alert safe"><div class="alert-body">当前并发功率 ${totalW} W（${fmt(status.amps, 2)} A）处于 ${brk.label} 额定负载内。</div></div>`
      );
    }
    document.getElementById("breakerAlertBox").innerHTML = alerts.join("");
  }

  function renderPulse() {
    const res = Core.calcPulseMeter(
      pulseState.cImp,
      pulseState.loadW,
      pulseState.elapsedSec,
      pulseState.pulses,
      pulseState.voltage
    );
    document.getElementById("pulseMetrics").innerHTML = [
      { k: "理论 10 脉冲耗时", v: fmt(res.expectedSec, 2) + " s", cls: "" },
      {
        k: "电压修正后期望功率",
        v: fmt(res.expectedWatts, 0) + " W",
        cls: "",
      },
      {
        k: "表计反算功率",
        v: res.meterWatts == null ? "—" : fmt(res.meterWatts, 0) + " W",
        cls: res.verdict === "idle" ? "" : res.verdict,
      },
      {
        k: "相对偏差",
        v: res.errorPct == null ? "—" : (res.errorPct > 0 ? "+" : "") + fmt(res.errorPct, 1) + "%",
        cls: res.verdict === "idle" ? "" : res.verdict,
      },
    ]
      .map(function (m) {
        return `<div class="metric"><div class="k">${m.k}</div><div class="v ${m.cls}">${m.v}</div></div>`;
      })
      .join("");
    document.getElementById("pulseAlertBox").innerHTML =
      `<div class="alert ${res.verdict === "idle" ? "" : res.verdict}">` +
      `<div class="alert-body">${escapeHtml(res.verdictText)}</div></div>`;
  }

  function updatePulseTimerDisplay(sec) {
    document.getElementById("pulseTimerDisplay").textContent = fmt(Math.max(0, sec), 2) + " s";
  }

  function stopPulseTimer(finalize) {
    if (pulseState.raf) {
      window.cancelAnimationFrame(pulseState.raf);
      pulseState.raf = null;
    }
    if (finalize && pulseState.startTs) {
      pulseState.elapsedSec = (performance.now() - pulseState.startTs) / 1000;
      updatePulseTimerDisplay(pulseState.elapsedSec);
    }
    pulseState.running = false;
    pulseState.startTs = 0;
    document.getElementById("pulseStartStopBtn").textContent =
      "第 0 次闪亮：开始计时";
    renderPulse();
  }

  function tickPulse() {
    if (!pulseState.running) return;
    const sec = (performance.now() - pulseState.startTs) / 1000;
    updatePulseTimerDisplay(sec);
    pulseState.raf = window.requestAnimationFrame(tickPulse);
  }

  function initBreaker() {
    renderAppliances();
    document.querySelectorAll("#breakerBtns .btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        breakerState.breakerId = btn.getAttribute("data-breaker");
        document.querySelectorAll("#breakerBtns .btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderBreaker();
      });
    });
    document.getElementById("appResetDefaultBtn").addEventListener("click", function () {
      breakerState.qty = { heater: 1, dryer: 1, pc: 1 };
      breakerState.customW = 0;
      document.getElementById("customLoadWatts").value = 0;
      renderAppliances();
      renderBreaker();
    });
    document.getElementById("appClearBtn").addEventListener("click", function () {
      breakerState.qty = {};
      breakerState.customW = 0;
      document.getElementById("customLoadWatts").value = 0;
      renderAppliances();
      renderBreaker();
    });
    document.getElementById("customLoadWatts").addEventListener("input", function (e) {
      breakerState.customW = Math.max(0, Number(e.target.value) || 0);
      renderBreaker();
    });
    document.querySelectorAll("#pulseConstBtns .btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        pulseState.cImp = Number(btn.getAttribute("data-cimp"));
        document.querySelectorAll("#pulseConstBtns .btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderPulse();
      });
    });
    ["pulseLoadW", "pulseVoltage", "pulseCount"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", function (e) {
        if (id === "pulseLoadW") pulseState.loadW = Math.max(100, Number(e.target.value) || 1000);
        if (id === "pulseVoltage") pulseState.voltage = Math.max(180, Number(e.target.value) || 220);
        if (id === "pulseCount") pulseState.pulses = Math.max(5, Number(e.target.value) || 10);
        renderPulse();
      });
    });
    document.getElementById("pulseManualSec").addEventListener("input", function (e) {
      const v = Number(e.target.value);
      if (v > 0) {
        pulseState.elapsedSec = v;
        updatePulseTimerDisplay(v);
        renderPulse();
      }
    });
    document.getElementById("pulseStartStopBtn").addEventListener("click", function () {
      if (!pulseState.running) {
        pulseState.running = true;
        pulseState.startTs = performance.now();
        pulseState.elapsedSec = null;
        document.getElementById("pulseStartStopBtn").textContent =
          `第 ${pulseState.pulses} 次闪亮：停止计时`;
        tickPulse();
      } else {
        stopPulseTimer(true);
      }
    });
    document.getElementById("pulseResetBtn").addEventListener("click", function () {
      stopPulseTimer(false);
      pulseState.elapsedSec = null;
      updatePulseTimerDisplay(0);
      document.getElementById("pulseManualSec").value = "";
      renderPulse();
    });
    renderBreaker();
    renderPulse();
  }

  /* =====================================================================
   * TAB 03: Safety
   * ===================================================================== */

  const STAINS = [
    {
      id: "grease",
      name: "油烟机重油",
      chem: "甘油三酯 + 氧化聚合焦油（非极性脂类）",
      direction: "强碱皂化 + 表面活性剂乳化",
      phLabel: "目标 pH 10–12（强碱）",
      phRange: [10, 12],
      phType: "alkali",
      temp: "50–60℃ 热水加速皂化",
      steps: [
        "配制 5%–10% 碳酸钠（纯碱）或过碳酸钠热水溶液，或喷涂厨房重油污清洗剂。",
        "厚油垢先贴一层厨房纸巾再喷湿，静置 10–15 分钟让碱液充分皂化软化。",
        "用废旧银行卡或塑料刮板推掉软化油泥，再以温水湿布擦净残留碱液并擦干。",
      ],
      dangerTitle: "绝对禁区：生铝件腐蚀与强碱灼伤",
      dangerText:
        "未阳极氧化的生铝滤网或锅具遇强碱会剧烈反应发黑起泡；操作强碱喷雾必须戴丁腈手套并保持开窗通风。",
    },
    {
      id: "limescale",
      name: "花洒 / 水壶水垢",
      chem: "碳酸钙 CaCO3 与氢氧化镁 Mg(OH)2（碱性无机盐沉淀）",
      direction: "弱酸复分解溶解（酸除碱垢）",
      phLabel: "目标 pH 2–3（弱酸）",
      phRange: [2, 3],
      phType: "acid",
      temp: "40–50℃ 温水",
      steps: [
        "电水壶：按 5%–10% 浓度投入食品级柠檬酸，加水淹没水垢，加热至 50℃ 或微沸后断电浸泡 20–30 分钟。",
        "花洒与水龙头：将花洒头拆下或套塑料袋装入温热柠檬酸液浸泡 20 分钟后清水冲净。",
        "反应产生 CO2 气泡属正常现象，除垢完毕后彻底冲洗。",
      ],
      dangerTitle: "绝对禁区：石材忌酸，严禁与 84 混用",
      dangerText:
        "大理石、水磨石、天然石材台面严禁使用柠檬酸、白醋或草酸；任何酸性除垢剂均严禁与 84 消毒液接触。",
    },
    {
      id: "mold",
      name: "浴室硅胶黑霉",
      chem: "曲霉菌 / 黑曲霉菌丝与黑色素深入玻璃胶微孔",
      direction: "强碱含氯氧化漂白（NaClO 次氯酸钠）",
      phLabel: "目标 pH 11–12（含氯氧化剂）",
      phRange: [11, 12],
      phType: "alkali",
      temp: "常温（禁止加热）",
      steps: [
        "先用干纸巾把硅胶条表面彻底擦干。",
        "涂抹含次氯酸钠的除霉啫喱，或用厨房纸条浸 84 原液紧贴霉斑处，开启排风扇或开窗通风。",
        "静置 2–6 小时后用大量冷水冲净。",
      ],
      dangerTitle: "致命禁忌：84 / 除霉啫喱千万别碰洁厕灵或任何酸液",
      dangerText:
        "次氯酸钠与盐酸洁厕灵发生 NaClO + 2 HCl -> NaCl + H2O + Cl2↑。按 10 m³ 密闭出租屋卫生间核算，仅 50 mL 5% 84 即可释放约 81 ppm 氯气。",
    },
    {
      id: "protein",
      name: "血渍 / 奶渍 / 蛋渍",
      chem: "血红蛋白、酪蛋白、卵白蛋白（热敏性大分子蛋白）",
      direction: "中性 / 弱碱 + 蛋白酶定向水解",
      phLabel: "目标 pH 7–8（中性酶洗）",
      phRange: [7, 8],
      phType: "neutral",
      temp: "全程冷水（<30℃）",
      steps: [
        "第一时间用冷水从衣物背面反向冲洗。",
        "在污渍处涂抹含蛋白酶的洗衣液，轻搓后冷水浸泡 20–30 分钟。",
        "顽固陈旧血渍可点涂 3% 医用双氧水起泡分解血红素，再冷水漂净。",
      ],
      dangerTitle: "绝对禁区：蛋白渍第一步严禁使用热水",
      dangerText: "温度超过 45℃ 时蛋白质会立刻不可逆热变性凝固；羊毛与真丝严禁使用含蛋白酶洗涤剂。",
    },
    {
      id: "tannin",
      name: "咖啡 / 茶渍 / 白衣发黄",
      chem: "植物单宁多酚、氧化色素与皮脂氧化泛黄",
      direction: "弱碱活性氧漂白（过碳酸钠 / 爆炸盐）",
      phLabel: "目标 pH 9–10.5（氧漂弱碱）",
      phRange: [9, 11],
      phType: "alkali",
      temp: "40–50℃ 温水",
      steps: [
        "新鲜咖啡 / 茶渍先用流动冷水冲淡，再用洗洁精轻搓去除其中奶精油脂。",
        "取 10–15 g 过碳酸钠溶于 40–50℃ 温水，搅拌至完全溶解后再放入衣物浸泡 30–60 分钟。",
        "取出常规机洗漂净。",
      ],
      dangerTitle: "绝对禁区：避开蛋白纤维与金属扣件",
      dangerText: "过碳酸钠水溶液呈碱性，严禁用于真丝、羊毛、羊绒与皮革；不可与 84 氯漂混用。",
    },
    {
      id: "oil",
      name: "食用油渍",
      chem: "非极性动植物油脂（疏水不溶于清水）",
      direction: "中性高活性表面活性剂干涂乳化",
      phLabel: "目标 pH 7（中性表活）",
      phRange: [7, 7],
      phType: "neutral",
      temp: "干衣预涂 -> 冷水乳化 -> 温水洗净",
      steps: [
        "千万别先打湿衣服。保持织物干燥，直接把原液洗洁精厚涂覆盖油渍两面。",
        "用指腹轻轻揉搓 30 秒，静置 5–10 分钟。",
        "少量多次加清水搓出泡沫乳化冲走，再按常规机洗。",
      ],
      dangerTitle: "常见误区：先用清水打湿反而锁油",
      dangerText: "水膜会阻隔表活分子接触非极性油脂，大幅降低去油率。",
    },
    {
      id: "adhesive",
      name: "贴胶残胶",
      chem: "丙烯酸酯或橡胶系压敏胶（非极性有机高分子）",
      direction: "热软化 + 非极性相似相溶（溶剂型）",
      phLabel: "非水相溶剂（中性，不走酸碱体系）",
      phRange: null,
      phType: "mech",
      mechLabel: "物理机制：热风软化 + 非极性溶剂（非酸碱）",
      temp: "吹风机中档热风 50–60℃ 软化",
      steps: [
        "先用吹风机中档热风对着胶层均匀吹 20–30 秒，把压敏胶软化后顺着 180° 方向缓慢揭除大块胶体。",
        "玻璃、瓷砖、不锈钢等耐溶剂硬表面，用化妆棉蘸少量风油精、柑橘除胶剂或 75% 酒精湿敷 1 分钟后用旧卡片轻推。",
        "最后用洗洁精温水擦去油性溶剂残留。",
      ],
      dangerTitle: "绝对禁区：油漆家具、亚克力与乳胶漆墙面慎用有机溶剂",
      dangerText: "风油精、丙酮、强力除胶剂会迅速溶胀溶解木器漆与乳胶漆墙面。墙面挂钩拆胶应仅靠热风软化。",
    },
    {
      id: "scuff",
      name: "墙面鞋印黑痕",
      chem: "橡胶鞋底 / 行李箱滚轮摩擦附着的表层碳黑与聚合物",
      direction: "干燥物理擦除 + 极轻度微研磨",
      phLabel: "物理机制（中性清水辅助）",
      phRange: null,
      phType: "mech",
      mechLabel: "物理机制：白橡皮干擦 / 纳米海绵微湿轻拭（非酸碱）",
      temp: "常温干擦或微湿轻拭",
      steps: [
        "第一步先用干净白色美术橡皮沿同一方向轻擦。",
        "橡皮擦不掉时，将纳米海绵蘸清水拧至几乎不滴水，用极轻力度点擦黑痕。",
        "若漆面已经磕掉露出底层腻子，用小罐同色补墙膏薄涂找平。",
      ],
      dangerTitle: "绝对禁区：纳米海绵用力死搓会磨穿乳胶漆",
      dangerText: "纳米海绵本质是超细物理砂纸；严禁向普通非耐擦洗乳胶漆墙面直接喷洒含氯漂白剂或强碱喷雾。",
    },
  ];

  const EMERGENCIES = [
    {
      id: "oilfire",
      name: "油锅起火",
      safeSteps: [
        { title: "第一时间关掉燃气阀或电磁炉电源", desc: "先切断底部热源，避免锅内油温继续攀升突破自燃点。" },
        { title: "顺锅沿平稳推盖锅盖或覆上灭火毯", desc: "从侧面将金属锅盖贴锅沿平推盖严，隔绝氧气。" },
        { title: "保持盖严静置 5 分钟以上待彻底降温", desc: "切勿过早掀盖查看；同步关闭抽油烟机。" },
      ],
      dangerSteps: [
        { title: "严禁向油锅泼水（沸溢爆燃）", desc: "100 mL 水会化作约 280 L 蒸汽把滚烫燃着的油滴炸满整个厨房。" },
        { title: "严禁端着着火油锅往水槽跑", desc: "晃动会让热油泼洒灼伤手臂并引燃沿途厨台杂物。" },
        { title: "严禁开着强档油烟机不管", desc: "强抽风会把明火吸入积满陈年油垢的烟机滤网与公共烟道。" },
      ],
    },
    {
      id: "lithium",
      name: "充电宝 / 锂电池鼓包冒烟",
      safeSteps: [
        { title: "立刻拔掉充电线，用金属夹或湿厚毛巾移至空旷处", desc: "远离床铺、窗帘、纸箱和电脑主机。" },
        { title: "若已冒烟或起火，用大量清水持续浇淋降温", desc: "持续浇大量清水把电芯温度压到链式反应阈值以下。" },
        { title: "明火熄灭后继续浸水或观察至少 30 分钟", desc: "相邻电芯可能延迟热失控复燃。" },
      ],
      dangerSteps: [
        { title: "严禁用针扎破鼓包放气或挤压", desc: "刺穿隔膜会瞬间引发内部大电流短路。" },
        { title: "严禁继续边充边用或塞回抽屉不管", desc: "鼓包代表电芯内部已产气劣化。" },
        { title: "严禁仅靠湿毛巾盖住就以为灭了", desc: "热失控电芯不依赖外界氧气即可继续产热。" },
      ],
    },
    {
      id: "gasleak",
      name: "闻到燃气臭鸡蛋味",
      safeSteps: [
        { title: "保持镇定，立刻关闭燃气表前总阀门", desc: "顺时针或旋转至与管道垂直位置切断气源。" },
        { title: "轻手推开门窗形成自然对流通风", desc: "天然气密度小于空气会优先聚集在天花板上方。" },
        { title: "人员撤离至室外安全通风处再拨打燃气抢修电话", desc: "确认查漏修复前不回屋通电用火。" },
      ],
      dangerSteps: [
        { title: "严禁在屋内开关任何电器、灯具、油烟机或门铃", desc: "甲烷爆炸下限 LEL 仅 5%；开关触点微弱电火花足以引爆。" },
        { title: "严禁在泄露室内拨打手机或用明火查漏", desc: "应撤出室内后再打电话；查漏只能用检漏仪或肥皂水。" },
        { title: "严禁把燃气软管老化或熄火保护失效拖着不修", desc: "橡胶软管超过 18 个月易龟裂脱落。" },
      ],
    },
    {
      id: "rcd",
      name: "漏保跳闸 / 机身麻手",
      safeSteps: [
        { title: "先拔掉该分路所有电器插头，再试推漏电保护器（RCD）", desc: "漏保蓝/黄色复位小按钮弹出才代表发生了 >=30 mA 漏电。" },
        { title: "逐个插回电器定位故障源，对发热或渗水设备立即停用", desc: "插到哪一台立刻再跳，就是该台设备绝缘击穿或受潮漏电。" },
        { title: "若仅金属机身微弱酥麻（不跳漏保），用插座相位检测仪查地线", desc: "缺 PE 地线时金属外壳可能浮空至约 110 V。" },
      ],
      dangerSteps: [
        { title: "严禁手湿赤脚强行反复合闸或用胶带绑死开关手柄", desc: "浴室湿手赤脚人体阻抗可低至 500 欧姆。" },
        { title: "严禁把漏保换成普通无漏电保护空开凑合用", desc: "卫生间与插座分路必须保留 30 mA / <=0.1s 漏电保护。" },
        { title: "严禁自己拆改零地并接（把地线接到零线上）", desc: "一旦上游零线断路，整屋金属外壳电器会瞬间带上 220 V。" },
      ],
    },
    {
      id: "drainodor",
      name: "卫生间下水反臭",
      safeSteps: [
        { title: "先给所有不常用地漏与洗手盆慢倒 500 mL 清水恢复水封", desc: "国标存水弯水封深度需 >=50 mm。" },
        { title: "检查洗手盆软管与洗衣机排水管接口是否直插无密封", desc: "管口缝隙花 5–10 元装一个硅胶防臭密封圈。" },
        { title: "更换卡死的深水封或磁吸重力翻板地漏芯", desc: "约 15 元、免砸砖，同时检查马桶底座玻璃胶是否开裂漏味。" },
      ],
      dangerSteps: [
        { title: "严禁往发臭下水道胡乱混倒疏通剂、洁厕灵和 84", desc: "强碱火碱遇水剧烈放热，与酸性洁厕灵或 84 混用更会瞬间产生有毒氯气。" },
        { title: "严禁把下水口用塑料袋长期死堵了事", desc: "臭气会从其余薄弱口逸出，且突发漏水时失去应急排水通道。" },
        { title: "严禁忽视持续刺鼻臭鸡蛋味（硫化氢）且长期关门闷睡", desc: "排查前先保持卫生间排风扇开启并开窗换气。" },
      ],
    },
  ];

  const safetyState = { stainId: "grease", emergencyId: "oilfire", mixA: "bleach", mixB: "hcl" };

  function renderStainDetail() {
    const st = STAINS.find(function (s) { return s.id === safetyState.stainId; }) || STAINS[0];
    let scaleHtml = "";
    if (st.phRange) {
      const segs = [];
      for (let p = 1; p <= 14; p++) {
        const hit = p >= st.phRange[0] && p <= st.phRange[1];
        const hitCls = hit
          ? st.phType === "acid"
            ? "acid-hit"
            : st.phType === "alkali"
            ? "alkali-hit"
            : "neutral-hit"
          : "";
        segs.push(`<div class="ph-seg ${hitCls}">${p}</div>`);
      }
      scaleHtml =
        `<div class="ph-wrap">` +
        `<div class="ph-label-row"><span>化学对症方向：<strong>${escapeHtml(st.direction)}</strong></span>` +
        `<span><strong>${escapeHtml(st.phLabel)}</strong> · 推荐水温：${escapeHtml(st.temp)}</span></div>` +
        `<div class="ph-scale" aria-label="pH 1 到 14 标尺">${segs.join("")}</div>` +
        `<div class="ph-axis"><span>pH 1 强酸</span><span>pH 7 中性</span><span>pH 14 强碱</span></div></div>`;
    } else {
      scaleHtml =
        `<div class="mech-banner" style="margin: 12px 0 16px;">${escapeHtml(st.mechLabel)} · ${escapeHtml(st.temp)}</div>`;
    }
    document.getElementById("stainDetail").innerHTML =
      `<div class="stain-card">` +
      `<div class="stain-head"><h3 class="stain-name">${escapeHtml(st.name)}</h3>` +
      `<span class="stain-chem">成分：${escapeHtml(st.chem)}</span></div>` +
      scaleHtml +
      `<div style="margin-bottom: 14px;"><div style="font-size: 12.5px; font-weight: 600; color: var(--ink);">推荐药剂与水温操作步骤</div>` +
      `<ol class="step-list">${st.steps.map(function (s) { return `<li>${escapeHtml(s)}</li>`; }).join("")}</ol></div>` +
      `<div class="alert danger" style="margin-bottom: 0;"><div class="alert-title">${escapeHtml(st.dangerTitle)}</div>` +
      `<div class="alert-body">${escapeHtml(st.dangerText)}</div></div></div>`;
  }

  function renderMix() {
    const res = Core.checkCleaningMix(safetyState.mixA, safetyState.mixB);
    document.getElementById("mixResultBox").innerHTML =
      `<div class="alert ${res.level}"><div class="alert-title">${escapeHtml(res.title)}</div>` +
      `<div class="alert-body">${escapeHtml(res.detail)}</div></div>`;
  }

  function renderEmergencyDetail() {
    const em = EMERGENCIES.find(function (e) { return e.id === safetyState.emergencyId; }) || EMERGENCIES[0];
    const safeHtml =
      `<div class="em-card safe"><div class="em-card-head">正确 3 步处置顺序（${escapeHtml(em.name)}）</div>` +
      `<div class="em-card-body"><ol class="em-steps">` +
      em.safeSteps
        .map(function (s, idx) {
          return (
            `<li><span class="em-step-num">${idx + 1}</span>` +
            `<div><div class="em-step-title">${escapeHtml(s.title)}</div>` +
            `<div class="em-step-desc">${escapeHtml(s.desc)}</div></div></li>`
          );
        })
        .join("") +
      `</ol></div></div>`;
    const dangerHtml =
      `<div class="em-card danger"><div class="em-card-head">绝对禁止动作与物理后果</div>` +
      `<div class="em-card-body"><ul class="em-steps">` +
      em.dangerSteps
        .map(function (s) {
          return (
            `<li><span class="em-step-num">×</span>` +
            `<div><div class="em-step-title">${escapeHtml(s.title)}</div>` +
            `<div class="em-step-desc">${escapeHtml(s.desc)}</div></div></li>`
          );
        })
        .join("") +
      `</ul></div></div>`;
    document.getElementById("emergencyDetail").innerHTML = safeHtml + dangerHtml;
  }

  function initSafety() {
    const stainBtns = document.getElementById("stainBtns");
    stainBtns.innerHTML = STAINS.map(function (s) {
      return `<button type="button" class="btn ${s.id === safetyState.stainId ? "active" : ""}" data-stain="${s.id}">${escapeHtml(s.name)}</button>`;
    }).join("");
    stainBtns.querySelectorAll(".btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        safetyState.stainId = btn.getAttribute("data-stain");
        stainBtns.querySelectorAll(".btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderStainDetail();
      });
    });
    const opts = Core.MIX_AGENTS.map(function (a) {
      return `<option value="${a.id}">${escapeHtml(a.name)}</option>`;
    }).join("");
    document.getElementById("mixAgentA").innerHTML = opts;
    document.getElementById("mixAgentB").innerHTML = opts;
    document.getElementById("mixAgentA").value = safetyState.mixA;
    document.getElementById("mixAgentB").value = safetyState.mixB;
    document.getElementById("mixAgentA").addEventListener("change", function (e) {
      safetyState.mixA = e.target.value;
      renderMix();
    });
    document.getElementById("mixAgentB").addEventListener("change", function (e) {
      safetyState.mixB = e.target.value;
      renderMix();
    });
    const emBtns = document.getElementById("emergencyBtns");
    emBtns.innerHTML = EMERGENCIES.map(function (e) {
      return `<button type="button" class="btn danger ${e.id === safetyState.emergencyId ? "active" : ""}" data-em="${e.id}">${escapeHtml(e.name)}</button>`;
    }).join("");
    emBtns.querySelectorAll(".btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        safetyState.emergencyId = btn.getAttribute("data-em");
        emBtns.querySelectorAll(".btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderEmergencyDetail();
      });
    });
    renderStainDetail();
    renderMix();
    renderEmergencyDetail();
  }

  /* =====================================================================
   * TAB 04: Compare / Sun / Air
   * ===================================================================== */

  const compareState = {
    a: { rent: 3200, elecType: "residential", elecRate: 0.55, monthlyExtra: 100, agentFee: 1600, serviceFeeRate: 0 },
    b: { rent: 3000, elecType: "commercial", elecRate: 1.5, monthlyExtra: 150, agentFee: 0, serviceFeeRate: 5 },
    annualKwh: 3000,
    sub: { rent: 4500, remain: 6, vacant: 15, subsidy: 300, transfer: 500 },
    sun: { lat: 40, southFloors: 30, spacing: 50, targetFloor: 10, city: "beijing" },
    air: { area: 12, people: 1, ach: 0.3, temp: 26, rh: 75 },
  };

  function syncAptElecType(prefix, type) {
    const rateEl = document.getElementById(prefix + "ElecRate");
    rateEl.disabled = type === "residential";
  }

  function renderCompare() {
    document.getElementById("compareAnnualKwhVal").textContent = compareState.annualKwh + " kWh";
    const aptA = Object.assign({}, compareState.a, { annualKwh: compareState.annualKwh });
    const aptB = Object.assign({}, compareState.b, { annualKwh: compareState.annualKwh });
    const ca = Core.calcApartmentAnnualCost(aptA);
    const cb = Core.calcApartmentAnnualCost(aptB);
    const diff = cb.effectiveMonthly - ca.effectiveMonthly;
    document.getElementById("compareMetrics").innerHTML = [
      { k: "房源 A 真实月均", v: fmt(ca.effectiveMonthly, 0) + " 元", cls: diff > 0 ? "safe" : "" },
      { k: "房源 B 真实月均", v: fmt(cb.effectiveMonthly, 0) + " 元", cls: diff < 0 ? "safe" : "" },
      { k: "A 年电费", v: fmt(ca.elecAnnual, 0) + " 元", cls: "" },
      { k: "B 年电费", v: fmt(cb.elecAnnual, 0) + " 元", cls: "" },
      {
        k: "月均差额（B − A）",
        v: (diff > 0 ? "+" : "") + fmt(diff, 0) + " 元",
        cls: Math.abs(diff) < 50 ? "" : diff > 0 ? "warn" : "safe",
      },
    ]
      .map(function (m) {
        return `<div class="metric"><div class="k">${m.k}</div><div class="v ${m.cls}">${m.v}</div></div>`;
      })
      .join("");
    let verdict;
    if (Math.abs(diff) < 50) {
      verdict = {
        cls: "",
        title: "两套房真实月成本接近",
        body: `差额仅约 ${fmt(Math.abs(diff), 0)} 元/月。可优先看采光、通勤与是否民电直缴等非价格因素。`,
      };
    } else if (diff > 0) {
      verdict = {
        cls: "safe",
        title: `房源 A 更划算（每月便宜约 ${fmt(diff, 0)} 元）`,
        body: `虽然 B 标价月租可能更低，但折算商电/服务费后，A 全年可少花约 ${fmt(diff * 12, 0)} 元。`,
      };
    } else {
      verdict = {
        cls: "safe",
        title: `房源 B 更划算（每月便宜约 ${fmt(-diff, 0)} 元）`,
        body: `折算电费与固定支出后，B 全年可少花约 ${fmt(-diff * 12, 0)} 元。仍建议核对能否直缴电网账单。`,
      };
    }
    document.getElementById("compareVerdictBox").innerHTML =
      `<div class="alert ${verdict.cls}"><div class="alert-title">${escapeHtml(verdict.title)}</div>` +
      `<div class="alert-body">${escapeHtml(verdict.body)}</div></div>`;

    const sub = Core.calcSubletBreakEven(
      compareState.sub.rent,
      1,
      compareState.sub.transfer,
      compareState.sub.subsidy,
      compareState.sub.remain,
      compareState.sub.vacant
    );
    document.getElementById("subletResultBox").innerHTML =
      `<div class="alert ${sub.recommend === "sublet" ? "safe" : "warn"}">` +
      `<div class="alert-title">${sub.recommend === "sublet" ? "建议自己降价转租" : "直接赔付解约更省"}</div>` +
      `<div class="alert-body">解约罚金 ${fmt(sub.penalty, 0)} 元；转租总成本约 ${fmt(sub.subletCost, 0)} 元` +
      `（空置 ${compareState.sub.vacant} 天 + 补贴 ${compareState.sub.remain} 个月 + 手续费）。` +
      `盈亏临界空置天数约 ${fmt(sub.maxVacantDays, 1)} 天；差额约 ${fmt(sub.savings, 0)} 元。</div></div>`;
  }

  function renderSunSvg(res, st) {
    const svg = document.getElementById("sunSvg");
    const southH = st.southFloors * 3;
    const scaleY = 160 / Math.max(southH, st.targetFloor * 3 + 10);
    const groundY = 190;
    const southX = 80;
    const northX = 80 + Math.min(420, st.spacing * 4);
    const southTop = groundY - southH * scaleY;
    const northTop = groundY - st.targetFloor * 3 * scaleY;
    const shadowTopY = groundY - Math.max(0, res.wsShadowTop) * scaleY;
    const sunY = 30;
    const parts = [];
    parts.push(
      `<circle cx="40" cy="${sunY}" r="12" fill="var(--warn)"/><text x="40" y="18" text-anchor="middle" font-size="10" fill="var(--warn)">冬至正午</text>`
    );
    parts.push(
      `<rect x="${southX}" y="${fmt(southTop, 1)}" width="36" height="${fmt(groundY - southTop, 1)}" fill="var(--surface-alt)" stroke="var(--ink)" stroke-width="1.2"/>`
    );
    parts.push(
      `<text x="${southX + 18}" y="${fmt(southTop - 8, 1)}" text-anchor="middle" font-size="10.5" fill="var(--muted)">南楼 ${st.southFloors}F</text>`
    );
    parts.push(
      `<rect x="${northX}" y="${fmt(northTop, 1)}" width="36" height="${fmt(groundY - northTop, 1)}" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.2"/>`
    );
    parts.push(
      `<text x="${northX + 18}" y="${fmt(northTop - 8, 1)}" text-anchor="middle" font-size="10.5" fill="var(--accent)">你看 ${st.targetFloor}F</text>`
    );
    parts.push(
      `<line x1="40" y1="${sunY}" x2="${northX}" y2="${fmt(shadowTopY, 1)}" stroke="var(--warn)" stroke-width="1.4" stroke-dasharray="4 3"/>`
    );
    parts.push(
      `<line x1="40" y1="${groundY}" x2="640" y2="${groundY}" stroke="var(--border-strong)" stroke-width="1.5"/>`
    );
    parts.push(
      `<text x="${fmt((southX + northX) / 2 + 18, 1)}" y="${groundY + 16}" text-anchor="middle" font-size="11" fill="var(--muted)" font-family="var(--mono)">楼间距 D = ${st.spacing} m · 冬至影顶 ${fmt(Math.max(0, res.wsShadowTop), 1)} m</text>`
    );
    parts.push(
      `<text x="${northX + 50}" y="${fmt(shadowTopY + 4, 1)}" font-size="11" fill="${res.wsSunny ? "var(--safe)" : "var(--danger)"}" font-family="var(--mono)">${res.wsSunny ? "窗台见光" : "冬至仍被遮"}</text>`
    );
    svg.innerHTML = parts.join("");
  }

  function renderSun() {
    document.getElementById("sunLatVal").textContent = fmt(compareState.sun.lat, 1) + "°N";
    document.getElementById("sunSouthFloorsVal").textContent =
      compareState.sun.southFloors + " 层（" + compareState.sun.southFloors * 3 + " m）";
    document.getElementById("sunSpacingVal").textContent = compareState.sun.spacing + " m";
    document.getElementById("sunTargetFloorVal").textContent = compareState.sun.targetFloor + " 楼";
    const res = Core.calcSunlightShading(
      compareState.sun.lat,
      compareState.sun.southFloors * 3,
      compareState.sun.spacing,
      compareState.sun.targetFloor
    );
    document.getElementById("sunMetrics").innerHTML = [
      { k: "冬至正午高度角", v: fmt(res.wsAlt, 1) + "°", cls: "" },
      { k: "春秋分正午高度角", v: fmt(res.eqAlt, 1) + "°", cls: "" },
      { k: "冬至影长 / 楼高", v: fmt(res.wsRatio, 2) + "×", cls: "" },
      {
        k: "冬至最低见光楼层",
        v: "F" + res.minSunnyFloor,
        cls: compareState.sun.targetFloor >= res.minSunnyFloor ? "safe" : "danger",
      },
      {
        k: "你看的楼层冬至",
        v: res.wsSunny ? "见光" : "被遮",
        cls: res.wsSunny ? "safe" : "danger",
      },
      {
        k: "春秋分",
        v: res.eqSunny ? "见光" : "被遮",
        cls: res.eqSunny ? "safe" : "warn",
      },
    ]
      .map(function (m) {
        return `<div class="metric"><div class="k">${m.k}</div><div class="v ${m.cls}">${m.v}</div></div>`;
      })
      .join("");
    renderSunSvg(res, compareState.sun);
    document.getElementById("sunAlertBox").innerHTML = res.wsSunny
      ? `<div class="alert safe"><div class="alert-body">冬至正午窗台高度 ${fmt(res.targetSillH, 1)} m 高于影顶 ${fmt(Math.max(0, res.wsShadowTop), 1)} m，采光达标概率较高；仍建议现场用手机指南针核对朝向。</div></div>`
      : `<div class="alert danger"><div class="alert-title">冬至正午大概率被南楼挡光</div><div class="alert-body">影顶约 ${fmt(Math.max(0, res.wsShadowTop), 1)} m，理论最低见光楼层约 F${res.minSunnyFloor}。若你看的是 F${compareState.sun.targetFloor}，白天可能长期偏暗，优先砍价或换更高楼层/更大间距。</div></div>`;
  }

  function renderAir() {
    document.getElementById("airAreaVal").textContent =
      compareState.air.area + " m²（" + fmt(compareState.air.area * 2.7, 1) + " m³）";
    const res = Core.calcCo2AndDewPoint(
      compareState.air.area,
      2.7,
      compareState.air.people,
      compareState.air.ach,
      compareState.air.temp,
      compareState.air.rh
    );
    document.getElementById("airMetrics").innerHTML = [
      { k: "1 小时 CO₂", v: fmt(res.c1h, 0) + " ppm", cls: res.c1h > 1000 ? "warn" : "safe" },
      { k: "3 小时 CO₂", v: fmt(res.c3h, 0) + " ppm", cls: res.c3h > 1000 ? "warn" : "" },
      { k: "8 小时稳态", v: fmt(res.cSteady, 0) + " ppm", cls: res.cSteady > 1500 ? "danger" : res.cSteady > 1000 ? "warn" : "safe" },
      {
        k: "达到 1000 ppm",
        v: res.minTo1000 == null ? "达不到" : fmt(res.minTo1000, 0) + " 分钟",
        cls: res.minTo1000 != null && res.minTo1000 < 60 ? "warn" : "",
      },
      { k: "露点温度", v: fmt(res.dewPoint, 1) + " ℃", cls: "" },
      {
        k: "北墙结露风险",
        v: res.condensationRisk ? "会结露" : "暂安全",
        cls: res.condensationRisk ? "danger" : "safe",
      },
    ]
      .map(function (m) {
        return `<div class="metric"><div class="k">${m.k}</div><div class="v ${m.cls}">${m.v}</div></div>`;
      })
      .join("");
    const alerts = [];
    if (res.minTo1000 != null && res.minTo1000 < 90) {
      alerts.push(
        `<div class="alert warn"><div class="alert-title">关窗约 ${fmt(res.minTo1000, 0)} 分钟 CO₂ 就会超过 1000 ppm</div><div class="alert-body">建议每 45–60 分钟开窗对流通风 5–10 分钟，或把窗留 2 cm 微缝把 ACH 提到约 1.0。</div></div>`
      );
    } else {
      alerts.push(
        `<div class="alert safe"><div class="alert-body">当前换气条件下稳态 CO₂ 约 ${fmt(res.cSteady, 0)} ppm，短时关窗办公不易迅速犯困。</div></div>`
      );
    }
    if (res.condensationRisk || res.moldRisk) {
      alerts.push(
        `<div class="alert danger"><div class="alert-title">${res.condensationRisk ? "北墙冷桥有结露风险" : "湿度已进入霉菌加速区（≥65% RH）"}</div>` +
          `<div class="alert-body">露点 ${fmt(res.dewPoint, 1)} ℃，未保温外墙约 ${fmt(res.wallTemp, 1)} ℃。梅雨季建议除湿到 50%–55% RH，并拉开衣柜靠墙距离。</div></div>`
      );
    }
    document.getElementById("airAlertBox").innerHTML = alerts.join("");
  }

  function initCompare() {
    document.getElementById("sunCityBtns").innerHTML = Core.SUNLIGHT_CITIES.map(function (c) {
      return `<button type="button" class="btn ${c.id === compareState.sun.city ? "active" : ""}" data-city="${c.id}">${escapeHtml(c.name)}</button>`;
    }).join("");
    document.getElementById("sunCityBtns").querySelectorAll(".btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const city = Core.SUNLIGHT_CITIES.find(function (c) {
          return c.id === btn.getAttribute("data-city");
        });
        if (!city) return;
        compareState.sun.city = city.id;
        compareState.sun.lat = city.lat;
        document.getElementById("sunLat").value = city.lat;
        document.getElementById("sunCityBtns").querySelectorAll(".btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderSun();
      });
    });
    syncAptElecType("aptA", compareState.a.elecType);
    syncAptElecType("aptB", compareState.b.elecType);

    function bindNum(id, setter) {
      document.getElementById(id).addEventListener("input", function (e) {
        setter(Number(e.target.value));
        renderCompare();
        renderSun();
        renderAir();
      });
    }
    bindNum("aptARent", function (v) { compareState.a.rent = v; });
    bindNum("aptAElecRate", function (v) { compareState.a.elecRate = v; });
    bindNum("aptAExtra", function (v) { compareState.a.monthlyExtra = v; });
    bindNum("aptAAgent", function (v) { compareState.a.agentFee = v; });
    bindNum("aptBRent", function (v) { compareState.b.rent = v; });
    bindNum("aptBElecRate", function (v) { compareState.b.elecRate = v; });
    bindNum("aptBExtra", function (v) { compareState.b.monthlyExtra = v; });
    bindNum("aptBServiceFee", function (v) { compareState.b.serviceFeeRate = v; });
    bindNum("compareAnnualKwh", function (v) { compareState.annualKwh = v; });
    bindNum("subRent", function (v) { compareState.sub.rent = v; });
    bindNum("subRemain", function (v) { compareState.sub.remain = v; });
    bindNum("subVacant", function (v) { compareState.sub.vacant = v; });
    bindNum("subSubsidy", function (v) { compareState.sub.subsidy = v; });
    bindNum("subTransfer", function (v) { compareState.sub.transfer = v; });
    document.getElementById("aptAElecType").addEventListener("change", function (e) {
      compareState.a.elecType = e.target.value;
      syncAptElecType("aptA", e.target.value);
      renderCompare();
    });
    document.getElementById("aptBElecType").addEventListener("change", function (e) {
      compareState.b.elecType = e.target.value;
      syncAptElecType("aptB", e.target.value);
      renderCompare();
    });
    bindNum("sunLat", function (v) { compareState.sun.lat = v; compareState.sun.city = "custom"; });
    bindNum("sunSouthFloors", function (v) { compareState.sun.southFloors = v; });
    bindNum("sunSpacing", function (v) { compareState.sun.spacing = v; });
    bindNum("sunTargetFloor", function (v) { compareState.sun.targetFloor = v; });
    bindNum("airArea", function (v) { compareState.air.area = v; });
    bindNum("airTemp", function (v) { compareState.air.temp = v; });
    bindNum("airRh", function (v) { compareState.air.rh = v; });
    document.getElementById("airPeople").addEventListener("change", function (e) {
      compareState.air.people = Number(e.target.value);
      renderAir();
    });
    document.getElementById("airAch").addEventListener("change", function (e) {
      compareState.air.ach = Number(e.target.value);
      renderAir();
    });
    renderCompare();
    renderSun();
    renderAir();
  }

  /* =====================================================================
   * TAB 05: Multi-profile Checklist
   * ===================================================================== */

  const CHECKLIST_SCENES = {
    viewing: {
      title: "1. 看房现场排查（12 项）",
      items: [
        { id: "v01", title: "查朝向与冬至采光遮挡", tip: "用手机指南针核对窗户真实朝向，目测对面楼高与楼间距。" },
        { id: "v02", title: "敲墙辨别非承重轻钢隔断房", tip: "指节敲击卧室四面墙体，空鼓回声沉闷且发飘多为石膏板隔断。" },
        { id: "v03", title: "排查刚翻新串串房甲醛风险", tip: "关窗静待 2 分钟嗅闻衣柜与床箱内侧。" },
        { id: "v04", title: "同步开淋浴 + 洗手盆 + 冲马桶测水压与下水", tip: "三个水点同时开 30 秒看花洒是否骤降变滴水。" },
        { id: "v05", title: "测热水器升温速度与水温稳定性", tip: "打开热水端记录出热水秒数，核对是燃气还是储水电热水器。" },
        { id: "v06", title: "关窗听主干道、高架、电梯井与空调外机噪音", tip: "用手机分贝仪关窗静测 1 分钟（夜间卧室宜 <=40 dB）。" },
        { id: "v07", title: "检查配电箱漏保（RCD）与分路规格", tip: "看是否有 30 mA 漏电保护器，确认空调独立 C20 与插座 C16 回路。" },
        { id: "v08", title: "核对电费单价与电表性质（民电 vs 商电 / 串表）", tip: "确认是否电网直缴民电三档，拍照记下电表脉冲常数。" },
        { id: "v09", title: "检查窗户、墙角、衣柜背板与卫生间顶棚霉斑水渍", tip: "发黑翘皮或新刷局部白漆往往掩盖外墙渗水。" },
        { id: "v10", title: "测工位桌面尺寸、插座数量与地线情况", tip: "粗量书桌高度与深度，确认笔记本三孔是否接通地线。" },
        { id: "v11", title: "查手机 5G 信号、宽带入户位置与网口", tip: "在卧室角落测蜂窝信号与带宽，确认光猫位置与 RJ45 网口。" },
        { id: "v12", title: "晚间复看周边通勤路灯、餐饮油烟与垃圾站位置", tip: "确认楼下烧烤油烟、垃圾车清晨清运与快递外卖配送动线。" },
      ],
    },
    signing: {
      title: "2. 签合同与合租规矩（10 项）",
      items: [
        { id: "s01", title: "核对房东身份与房产证（及书面转租授权）", tip: "直签核对产权人原件；与二房东签约必须查看书面转租授权书。" },
        { id: "s02", title: "警惕租金贷与高额月付服务费陷阱", tip: "逐字检查是否绑定第三方消费分期合同。" },
        { id: "s03", title: "将水电燃气、物业、网费与维修责任全部写入补充条款", tip: "明确单价来源与自然老化家电维修责任。" },
        { id: "s04", title: "明确押金退还条件、天数与正常折旧免扣范围", tip: "写明退租交接后 3–7 个工作日内原路退还押金。" },
        { id: "s05", title: "写清提前退租与转租条款（少扣押金）", tip: "约定可自行寻找符合条件的新租客转租，写明违约金上限。" },
        { id: "s06", title: "与室友提前对齐电费分摊口径（含公区与阶梯规则）", tip: "入住第一天敲定综合均价法还是阶梯配额注水法。" },
        { id: "s07", title: "约定公共区域卫生值日、安静时段与访客留宿规矩", tip: "明确 23:00 后静音、厨具洗完不过夜等。" },
        { id: "s08", title: "确认卧室独立门锁与不破墙隐私保护", tip: "合租入住即确认卧室反锁有效；必要时换锁芯并保留原件。" },
        { id: "s09", title: "确认所有费用均转入合同载明收款账户并留存凭证", tip: "拒绝向个人私账转现金押金。" },
        { id: "s10", title: "收齐双方签字盖章合同原件与交接清单附件", tip: "纸质合同当场拍全页高清扫描件存云盘。" },
      ],
    },
    handover: {
      title: "3. 入住与退租交接（10 项）",
      items: [
        { id: "h01", title: "入住当日拍一镜到底带时间水印全景视频", tip: "进门按客厅 -> 厨卫 -> 卧室顺序慢速拍完墙面地板门窗家电。" },
        { id: "h02", title: "特写拍摄水表、电表、卧室分表与燃气表底数", tip: "照片同时拍清表号与整数/小数位读数。" },
        { id: "h03", title: "逐台开机测试空调、洗衣机、冰箱、热水器与抽油烟机", tip: "有问题当场记录待修日期。" },
        { id: "h04", title: "清点钥匙、门禁卡、燃气卡与遥控器数量", tip: "逐件拍照建档，退租时按单原数归还。" },
        { id: "h05", title: "检查下水密封与自购可带走防臭件", tip: "入住首日补齐地漏防臭芯和洗手盆硅胶密封圈。" },
        { id: "h06", title: "退租前 30 天按合同书面通知并确认交接时间", tip: "通过微信文字或邮件明确退租日期。" },
        { id: "h07", title: "退租前按清洁清单完成无损打扫（保押金）", tip: "水垢用柠檬酸、重油用碱液、残胶用热风揭除。" },
        { id: "h08", title: "拆除并带走全部不破墙自购件", tip: "悬臂、遮光帘、门缝条等；撕除无痕挂钩时用热风软化。" },
        { id: "h09", title: "退租现场二次拍齐水电燃气末次表底与空房全景视频", tip: "与房东/管家共同抄录末次读数。" },
        { id: "h10", title: "签署书面退租结算单，注明房屋验收无损与押金退还时限", tip: "确认双方签字后再移交全部钥匙门禁卡。" },
      ],
    },
  };

  function defaultChecklistStore() {
    return {
      activeId: "p1",
      nextId: 2,
      profiles: [
        { id: "p1", name: "房源 A", checked: {}, notes: {} },
      ],
      scene: "viewing",
    };
  }

  let checkStore = Object.assign(defaultChecklistStore(), loadJson(CHECKLIST_KEY, {}));
  if (!Array.isArray(checkStore.profiles) || checkStore.profiles.length === 0) {
    checkStore = defaultChecklistStore();
  }

  function activeProfile() {
    return (
      checkStore.profiles.find(function (p) {
        return p.id === checkStore.activeId;
      }) || checkStore.profiles[0]
    );
  }

  function persistChecklist() {
    saveJson(CHECKLIST_KEY, checkStore);
  }

  function renderProfileTabs() {
    const wrap = document.getElementById("profileTabs");
    wrap.innerHTML = checkStore.profiles
      .map(function (p) {
        return `<button type="button" class="btn ${p.id === checkStore.activeId ? "active" : ""}" data-profile="${p.id}">${escapeHtml(p.name)}</button>`;
      })
      .join("");
    wrap.querySelectorAll(".btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        checkStore.activeId = btn.getAttribute("data-profile");
        persistChecklist();
        renderProfileTabs();
        renderProfileCompare();
        renderChecklist();
      });
    });
  }

  function renderProfileCompare() {
    const wrap = document.getElementById("profileCompareWrap");
    if (checkStore.profiles.length < 2) {
      wrap.style.display = "none";
      wrap.innerHTML = "";
      return;
    }
    wrap.style.display = "block";
    const scene = CHECKLIST_SCENES[checkStore.scene];
    const rows = checkStore.profiles
      .map(function (p) {
        let done = 0;
        scene.items.forEach(function (it) {
          if (p.checked[it.id]) done += 1;
        });
        const notes = scene.items
          .filter(function (it) {
            return p.notes[it.id];
          })
          .map(function (it) {
            return it.title + "：" + p.notes[it.id];
          })
          .slice(0, 3)
          .join("；");
        return (
          `<tr><td>${escapeHtml(p.name)}</td>` +
          `<td class="num">${done}/${scene.items.length}</td>` +
          `<td>${escapeHtml(notes || "—")}</td></tr>`
        );
      })
      .join("");
    wrap.innerHTML =
      `<div class="table-scroll"><table class="data-table"><thead><tr><th>房源</th><th class="num">当前场景进度</th><th>现场备注摘录</th></tr></thead>` +
      `<tbody>${rows}</tbody></table></div>`;
  }

  function renderChecklist() {
    const profile = activeProfile();
    const scene = CHECKLIST_SCENES[checkStore.scene];
    const total = scene.items.length;
    let doneCount = 0;
    scene.items.forEach(function (it) {
      if (profile.checked[it.id]) doneCount += 1;
    });
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
    document.getElementById("checkSceneTitle").textContent =
      profile.name + " · " + scene.title;
    document.getElementById("checkProgressText").textContent =
      `已完成 ${doneCount} / ${total} 项（${pct}%）`;
    const fill = document.getElementById("checkProgressFill");
    fill.style.width = pct + "%";
    fill.classList.toggle("complete", doneCount === total && total > 0);
    const listEl = document.getElementById("checklistContainer");
    listEl.innerHTML = scene.items
      .map(function (it, idx) {
        const done = Boolean(profile.checked[it.id]);
        const note = profile.notes[it.id] || "";
        const num = String(idx + 1).padStart(2, "0");
        return (
          `<li class="checklist-row ${done ? "done" : ""}" data-cid="${it.id}">` +
          `<input type="checkbox" ${done ? "checked" : ""} aria-label="${escapeHtml(it.title)}" />` +
          `<span class="checklist-idx">${num}</span>` +
          `<div>` +
          `<div class="checklist-title">${escapeHtml(it.title)}</div>` +
          `<div class="checklist-tip">${escapeHtml(it.tip)}</div>` +
          `<input type="text" class="checklist-note-input" maxlength="80" placeholder="现场短备注（如：商电 1.2 / 主卧朝北）" value="${escapeHtml(note)}" />` +
          (note ? `<div class="checklist-note-print">备注：${escapeHtml(note)}</div>` : "") +
          `</div></li>`
        );
      })
      .join("");
    listEl.querySelectorAll(".checklist-row").forEach(function (row) {
      const cid = row.getAttribute("data-cid");
      const cb = row.querySelector('input[type="checkbox"]');
      const noteIn = row.querySelector(".checklist-note-input");
      row.addEventListener("click", function (ev) {
        if (ev.target === noteIn) return;
        if (ev.target !== cb) cb.checked = !cb.checked;
        profile.checked[cid] = cb.checked;
        persistChecklist();
        renderChecklist();
        renderProfileCompare();
      });
      noteIn.addEventListener("click", function (ev) {
        ev.stopPropagation();
      });
      noteIn.addEventListener("input", function () {
        const val = noteIn.value.trim();
        if (val) profile.notes[cid] = val;
        else delete profile.notes[cid];
        persistChecklist();
        renderProfileCompare();
      });
    });
  }

  function buildChecklistCopyText() {
    const profile = activeProfile();
    const scene = CHECKLIST_SCENES[checkStore.scene];
    const doneCount = scene.items.filter(function (it) {
      return Boolean(profile.checked[it.id]);
    }).length;
    const lines = [`【${profile.name} · ${scene.title}】进度：${doneCount}/${scene.items.length}`];
    scene.items.forEach(function (it, idx) {
      const mark = profile.checked[it.id] ? "[x]" : "[ ]";
      const num = String(idx + 1).padStart(2, "0");
      const note = profile.notes[it.id] ? ` 〔备注：${profile.notes[it.id]}〕` : "";
      lines.push(`${mark} ${num}. ${it.title} —— ${it.tip}${note}`);
    });
    return lines.join("\n");
  }

  function initChecklist() {
    renderProfileTabs();
    document.querySelectorAll("#checkSceneBtns .btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-scene") === checkStore.scene);
      btn.addEventListener("click", function () {
        checkStore.scene = btn.getAttribute("data-scene");
        document.querySelectorAll("#checkSceneBtns .btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        persistChecklist();
        renderProfileCompare();
        renderChecklist();
      });
    });
    document.getElementById("addProfileBtn").addEventListener("click", function () {
      if (checkStore.profiles.length >= 6) return;
      const id = "p" + checkStore.nextId++;
      const name = "房源 " + String.fromCharCode(64 + checkStore.profiles.length + 1);
      checkStore.profiles.push({ id: id, name: name, checked: {}, notes: {} });
      checkStore.activeId = id;
      persistChecklist();
      renderProfileTabs();
      renderProfileCompare();
      renderChecklist();
    });
    document.getElementById("renameProfileBtn").addEventListener("click", function () {
      const profile = activeProfile();
      const next = window.prompt("房源名称", profile.name);
      if (!next || !next.trim()) return;
      profile.name = next.trim().slice(0, 24);
      persistChecklist();
      renderProfileTabs();
      renderProfileCompare();
      renderChecklist();
    });
    document.getElementById("deleteProfileBtn").addEventListener("click", function () {
      if (checkStore.profiles.length <= 1) {
        window.alert("至少保留一套房源档案");
        return;
      }
      const profile = activeProfile();
      if (!window.confirm(`确定删除「${profile.name}」及其勾选与备注吗？`)) return;
      checkStore.profiles = checkStore.profiles.filter(function (p) {
        return p.id !== profile.id;
      });
      checkStore.activeId = checkStore.profiles[0].id;
      persistChecklist();
      renderProfileTabs();
      renderProfileCompare();
      renderChecklist();
    });
    document.getElementById("copyCheckBtn").addEventListener("click", function (e) {
      copyText(buildChecklistCopyText(), e.currentTarget, "已复制当前房源清单");
    });
    document.getElementById("printCheckBtn").addEventListener("click", function () {
      window.print();
    });
    document.getElementById("clearCheckBtn").addEventListener("click", function () {
      if (!window.confirm("清空当前房源在本场景下的所有勾选与备注？")) return;
      const profile = activeProfile();
      const scene = CHECKLIST_SCENES[checkStore.scene];
      scene.items.forEach(function (it) {
        delete profile.checked[it.id];
        delete profile.notes[it.id];
      });
      persistChecklist();
      renderProfileCompare();
      renderChecklist();
    });
    renderProfileCompare();
    renderChecklist();
  }

  /* ---------------- Boot ---------------- */

  document.addEventListener("DOMContentLoaded", function () {
    initTheme();
    initTabs();
    initPwa();
    initErgo();
    initSplit();
    initBreaker();
    initSafety();
    initCompare();
    initChecklist();
  });
})();
