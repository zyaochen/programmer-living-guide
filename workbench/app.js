(function () {
  "use strict";

  const THEME_KEY = "plg_theme_v1";
  const CHECKLIST_KEY = "plg_checklist_v1";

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

  async function copyText(text, btn, doneLabel) {
    const orig = btn.textContent;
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
    window.setTimeout(function () {
      btn.textContent = orig;
    }, 1800);
  }

  /* ---------------- Theme & Tab Navigation ---------------- */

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
    } catch (_err) {
      // ignore storage errors in restricted contexts
    }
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
    const valid = ["ergo", "power", "safety", "checklist"];
    const target = valid.indexOf(tabId) >= 0 ? tabId : "ergo";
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
    if (hash) {
      activateTab(hash);
    }
  }

  /* =====================================================================
   * TAB 01: Narrow-Desk Ergonomics Visualizer (aligned with calc/04.py)
   * ===================================================================== */

  const ERGO_DISPLAYS = {
    "24": {
      label: "24 寸显示器",
      shortLabel: "24 寸屏",
      width: 53.1,
      height: 29.9,
      recMin: 50,
      recMax: 65,
      isLaptop: false,
    },
    "27": {
      label: "27 寸显示器",
      shortLabel: "27 寸屏",
      width: 59.8,
      height: 33.6,
      recMin: 55,
      recMax: 75,
      isLaptop: false,
    },
    "32": {
      label: "32 寸显示器",
      shortLabel: "32 寸屏",
      width: 70.8,
      height: 39.8,
      recMin: 65,
      recMax: 85,
      isLaptop: false,
    },
    laptop: {
      label: "笔记本独用（14 寸）",
      shortLabel: "14 寸本",
      width: 31.0,
      height: 17.4,
      recMin: 45,
      recMax: 60,
      isLaptop: true,
    },
  };

  const ergoState = {
    height: 172,
    deskH: 75,
    deskD: 60,
    display: "27",
    mount: "stand", // 'stand' (22 cm) | 'arm' (5 cm)
  };

  function calcErgo(st) {
    // Matches calc/04.py anthropometric ratios:
    // popliteal_bare = 0.25 * H, ideal_seat = popliteal_bare + 2.0 cm sole,
    // elbow_above_seat = 0.25 * (0.53 * H), ideal_desk = ideal_seat + elbow_above_seat (~0.394 * H at 170 cm = 67.0 cm)
    const H = st.height;
    const poplitealBare = 0.25 * H;
    const idealSeat = poplitealBare + 2.0;
    const elbowAboveSeat = 0.25 * (0.53 * H);
    const idealDesk = idealSeat + elbowAboveSeat;

    const needFootrest = st.deskH > idealDesk + 1.0;
    const footrest = needFootrest ? Math.max(0, st.deskH - idealDesk) : 0;
    const footrestWithKb = Math.max(0, st.deskH + 2.0 - idealDesk);
    const chairSeatH = st.deskH > idealDesk ? Math.max(idealSeat, st.deskH - elbowAboveSeat) : idealSeat;
    const eyeAboveSeat = 0.44 * H;
    const eyeH = chairSeatH + eyeAboveSeat;

    const disp = ERGO_DISPLAYS[st.display];
    const mountDepth = st.mount === "arm" ? 5 : 22;
    const eyeDist = Math.max(25, st.deskD - mountDepth + 15);
    const hfov = 2 * Math.atan(disp.width / 2 / eyeDist) * (180 / Math.PI);

    let distStatus = "safe";
    let distText = "视距舒适";
    if (eyeDist < disp.recMin) {
      distStatus = eyeDist < disp.recMin - 8 ? "danger" : "warn";
      distText = "偏近（压迫视野）";
    } else if (eyeDist > disp.recMax) {
      distStatus = "warn";
      distText = "偏远（文字偏小）";
    }

    return {
      H,
      poplitealBare,
      idealSeat,
      elbowAboveSeat,
      idealDesk,
      needFootrest,
      footrest,
      footrestWithKb,
      chairSeatH,
      eyeH,
      disp,
      mountDepth,
      eyeDist,
      hfov,
      distStatus,
      distText,
    };
  }

  function renderErgoSvg(r, st) {
    const svg = document.getElementById("ergoSvg");
    const scale = 2.05;
    const floorY = 296;
    const wallX = 480;
    const deskBackX = wallX - 8;
    const deskFrontX = deskBackX - st.deskD * scale;
    const deskTopY = floorY - st.deskH * scale;

    const screenX = deskBackX - r.mountDepth * scale;
    const eyeX = screenX - r.eyeDist * scale;
    const eyeY = clamp(floorY - r.eyeH * scale, 34, deskTopY - 46);

    const seatY = floorY - r.chairSeatH * scale;
    const footrestH = r.footrest * scale;
    const footY = floorY - footrestH;

    // Monitor vertical placement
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

    // 15-degree downward visual center ray from eye to screenX
    const gaze15Y = clamp(
      eyeY + Math.tan((15 * Math.PI) / 180) * (screenX - eyeX),
      eyeY + 14,
      deskTopY - 8
    );

    // Person schematic coordinates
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

    // Subtle wall and floor baseline
    parts.push(
      `<rect x="${wallX}" y="18" width="12" height="${floorY - 18}" fill="var(--surface-alt)" stroke="var(--border)" stroke-width="1"/>`
    );
    parts.push(
      `<line x1="20" y1="${floorY}" x2="660" y2="${floorY}" stroke="var(--border-strong)" stroke-width="1.5"/>`
    );
    parts.push(
      `<text x="${wallX + 6}" y="34" text-anchor="middle" font-size="9.5" fill="var(--muted)" font-family="var(--mono)">墙</text>`
    );
    parts.push(
      `<text x="24" y="${floorY + 15}" font-size="10.5" fill="var(--muted)" font-family="var(--mono)">地面 0 cm</text>`
    );

    // Desk structure
    parts.push(
      `<rect x="${fmt(deskFrontX, 1)}" y="${fmt(deskTopY, 1)}" width="${fmt(deskBackX - deskFrontX, 1)}" height="7" fill="var(--surface-alt)" stroke="var(--ink)" stroke-width="1.2"/>`
    );
    parts.push(
      `<line x1="${fmt(deskFrontX + 8, 1)}" y1="${fmt(deskTopY + 7, 1)}" x2="${fmt(deskFrontX + 8, 1)}" y2="${floorY}" stroke="var(--border-strong)" stroke-width="2"/>`
    );
    parts.push(
      `<line x1="${fmt(deskBackX - 6, 1)}" y1="${fmt(deskTopY + 7, 1)}" x2="${fmt(deskBackX - 6, 1)}" y2="${floorY}" stroke="var(--border-strong)" stroke-width="2"/>`
    );

    // Keyboard block on desk
    parts.push(
      `<rect x="${fmt(deskFrontX + 12, 1)}" y="${fmt(deskTopY - 4, 1)}" width="30" height="4" fill="var(--ink)" rx="1"/>`
    );

    // Mount + Monitor or Laptop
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
        parts.push(
          `<line x1="${fmt(screenX + 2, 1)}" y1="${fmt(monMidY, 1)}" x2="${fmt(screenX + 8, 1)}" y2="${fmt(monMidY, 1)}" stroke="var(--muted)" stroke-width="3"/>`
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

    // Chair schematic
    const chairLeftX = hipX - 26;
    const chairRightX = hipX + 44;
    const chairMidX = (chairLeftX + chairRightX) / 2;
    parts.push(
      `<line x1="${fmt(chairLeftX, 1)}" y1="${fmt(seatY, 1)}" x2="${fmt(chairRightX, 1)}" y2="${fmt(seatY, 1)}" stroke="var(--ink)" stroke-width="3.5" stroke-linecap="round"/>`
    );
    parts.push(
      `<line x1="${fmt(chairLeftX + 2, 1)}" y1="${fmt(seatY, 1)}" x2="${fmt(chairLeftX - 5, 1)}" y2="${fmt(shoulderY - 4, 1)}" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>`
    );
    parts.push(
      `<line x1="${fmt(chairMidX, 1)}" y1="${fmt(seatY, 1)}" x2="${fmt(chairMidX, 1)}" y2="${floorY - 6}" stroke="var(--muted)" stroke-width="3"/>`
    );
    parts.push(
      `<line x1="${fmt(chairMidX - 24, 1)}" y1="${floorY - 4}" x2="${fmt(chairMidX + 24, 1)}" y2="${floorY - 4}" stroke="var(--muted)" stroke-width="2.5"/>`
    );

    // Footrest block (when needed)
    if (r.needFootrest) {
      parts.push(
        `<rect x="${fmt(ankleX - 8, 1)}" y="${fmt(footY, 1)}" width="40" height="${fmt(footrestH, 1)}" fill="var(--warn-soft)" stroke="var(--warn)" stroke-width="1.5"/>`
      );
    }

    // Person schematic figure
    parts.push(
      `<circle cx="${fmt(eyeX - 8, 1)}" cy="${fmt(eyeY + 2, 1)}" r="${headR}" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.8"/>`
    );
    parts.push(
      `<circle cx="${fmt(eyeX, 1)}" cy="${fmt(eyeY, 1)}" r="2.8" fill="var(--accent)"/>`
    );
    parts.push(
      `<polyline points="${fmt(shoulderX, 1)},${fmt(shoulderY, 1)} ${fmt(hipX, 1)},${fmt(seatY - 5, 1)} ${fmt(kneeX, 1)},${fmt(kneeY, 1)} ${fmt(ankleX, 1)},${fmt(footY - 4, 1)} ${fmt(ankleX + 22, 1)},${fmt(footY - 4, 1)}" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
    );
    // Upper arm + horizontal forearm
    parts.push(
      `<polyline points="${fmt(shoulderX + 2, 1)},${fmt(shoulderY + 4, 1)} ${fmt(elbowX, 1)},${fmt(elbowY, 1)} ${fmt(handX, 1)},${fmt(elbowY, 1)}" fill="none" stroke="var(--safe)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`
    );

    // Sightlines: horizontal 0 deg + 15 deg visual center
    parts.push(
      `<line x1="${fmt(eyeX, 1)}" y1="${fmt(eyeY, 1)}" x2="${fmt(screenX, 1)}" y2="${fmt(eyeY, 1)}" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="4 3"/>`
    );
    parts.push(
      `<line x1="${fmt(eyeX, 1)}" y1="${fmt(eyeY, 1)}" x2="${fmt(screenX, 1)}" y2="${fmt(gaze15Y, 1)}" stroke="${isFlatLaptop ? "var(--warn)" : "var(--safe)"}" stroke-width="1.4"/>`
    );
    if (isFlatLaptop) {
      parts.push(
        `<line x1="${fmt(eyeX, 1)}" y1="${fmt(eyeY, 1)}" x2="${fmt(screenX + 2, 1)}" y2="${fmt(monMidY, 1)}" stroke="var(--danger)" stroke-width="1.4" stroke-dasharray="3 2"/>`
      );
    }

    // TOP CALLOUT: Eye distance dimension bar above sightline
    const dimY = Math.max(18, eyeY - 18);
    parts.push(
      `<line x1="${fmt(eyeX, 1)}" y1="${fmt(dimY, 1)}" x2="${fmt(screenX, 1)}" y2="${fmt(dimY, 1)}" stroke="${distColor}" stroke-width="1.4"/>`
    );
    parts.push(
      `<line x1="${fmt(eyeX, 1)}" y1="${fmt(dimY - 4, 1)}" x2="${fmt(eyeX, 1)}" y2="${fmt(dimY + 4, 1)}" stroke="${distColor}" stroke-width="1.4"/>`
    );
    parts.push(
      `<line x1="${fmt(screenX, 1)}" y1="${fmt(dimY - 4, 1)}" x2="${fmt(screenX, 1)}" y2="${fmt(dimY + 4, 1)}" stroke="${distColor}" stroke-width="1.4"/>`
    );
    parts.push(
      `<text x="${fmt((eyeX + screenX) / 2, 1)}" y="${fmt(dimY - 5, 1)}" text-anchor="middle" font-size="11" font-weight="600" fill="${distColor}" font-family="var(--mono)">实得眼距 ${fmt(r.eyeDist, 0)} cm · HFOV ${fmt(r.hfov, 1)}°</text>`
    );

    // LEFT CALLOUT COLUMN (clean margin on the left of chair)
    const leftEdgeX = Math.max(132, chairLeftX - 20);
    // 1) Eye height 0 deg
    parts.push(
      `<line x1="${fmt(leftEdgeX, 1)}" y1="${fmt(eyeY, 1)}" x2="${fmt(eyeX - headR - 10, 1)}" y2="${fmt(eyeY, 1)}" stroke="var(--accent)" stroke-width="1" stroke-dasharray="2 2"/>`
    );
    parts.push(
      `<text x="${fmt(leftEdgeX - 6, 1)}" y="${fmt(eyeY + 3, 1)}" text-anchor="end" font-size="10.5" fill="var(--accent)">视线 0°（眼高 ${fmt(r.eyeH, 0)} cm）</text>`
    );
    // 2) Forearm / desk horizontal level
    const armTagY = Math.max(eyeY + 26, elbowY);
    parts.push(
      `<line x1="${fmt(leftEdgeX, 1)}" y1="${fmt(armTagY, 1)}" x2="${fmt(chairLeftX - 8, 1)}" y2="${fmt(armTagY, 1)}" stroke="var(--safe)" stroke-width="1" stroke-dasharray="2 2"/>`
    );
    parts.push(
      `<text x="${fmt(leftEdgeX - 6, 1)}" y="${fmt(armTagY + 3, 1)}" text-anchor="end" font-size="10.5" fill="var(--safe)">前臂水平贴桌面</text>`
    );
    // 3) Adjusted chair seat height
    const seatTagY = Math.max(armTagY + 22, seatY + 4);
    parts.push(
      `<line x1="${fmt(leftEdgeX, 1)}" y1="${fmt(seatY, 1)}" x2="${fmt(chairLeftX - 6, 1)}" y2="${fmt(seatY, 1)}" stroke="var(--muted)" stroke-width="1" stroke-dasharray="2 2"/>`
    );
    parts.push(
      `<text x="${fmt(leftEdgeX - 6, 1)}" y="${fmt(seatTagY, 1)}" text-anchor="end" font-size="10.5" fill="var(--muted)" font-family="var(--mono)">实调座高 ${fmt(r.chairSeatH, 1)} cm</text>`
    );
    // 4) Footrest callout on left bottom
    if (r.needFootrest) {
      const frY = Math.min(floorY - 10, Math.max(seatTagY + 22, footY));
      parts.push(
        `<text x="${fmt(leftEdgeX - 6, 1)}" y="${fmt(frY, 1)}" text-anchor="end" font-size="10.5" font-weight="600" fill="var(--warn)" font-family="var(--mono)">垫脚踏 +${fmt(r.footrest, 1)} cm</text>`
      );
      parts.push(
        `<line x1="${fmt(leftEdgeX, 1)}" y1="${fmt(frY - 3, 1)}" x2="${fmt(ankleX - 10, 1)}" y2="${fmt(footY + footrestH / 2, 1)}" stroke="var(--warn)" stroke-width="1" stroke-dasharray="2 2"/>`
      );
    }

    // RIGHT CALLOUT COLUMN (clean margin to the right of wall)
    const rightTextX = wallX + 22;
    const monTopCm = (floorY - monTopY) / scale;
    const r1Y = Math.max(46, monTopY + 4);
    parts.push(
      `<line x1="${fmt(screenX + 5, 1)}" y1="${fmt(monTopY, 1)}" x2="${fmt(rightTextX - 4, 1)}" y2="${fmt(r1Y - 3, 1)}" stroke="var(--accent)" stroke-width="1" stroke-dasharray="2 2"/>`
    );
    parts.push(
      `<text x="${rightTextX}" y="${fmt(r1Y, 1)}" font-size="10.5" fill="var(--ink)" font-family="var(--mono)">${r.disp.shortLabel} 顶边 ${fmt(monTopCm, 0)} cm</text>`
    );

    const r2Y = Math.max(r1Y + 24, gaze15Y + 4);
    parts.push(
      `<line x1="${fmt(screenX + 5, 1)}" y1="${fmt(gaze15Y, 1)}" x2="${fmt(rightTextX - 4, 1)}" y2="${fmt(r2Y - 3, 1)}" stroke="${isFlatLaptop ? "var(--danger)" : "var(--safe)"}" stroke-width="1" stroke-dasharray="2 2"/>`
    );
    parts.push(
      `<text x="${rightTextX}" y="${fmt(r2Y, 1)}" font-size="10.5" fill="${isFlatLaptop ? "var(--danger)" : "var(--safe)"}">${isFlatLaptop ? "低头俯视 >35°（颈椎过载）" : "向下 15° 视觉中心"}</text>`
    );

    const r3Y = Math.max(r2Y + 28, deskTopY + 6);
    parts.push(
      `<line x1="${fmt(deskBackX, 1)}" y1="${fmt(deskTopY + 3, 1)}" x2="${fmt(rightTextX - 4, 1)}" y2="${fmt(r3Y - 3, 1)}" stroke="var(--muted)" stroke-width="1" stroke-dasharray="2 2"/>`
    );
    parts.push(
      `<text x="${rightTextX}" y="${fmt(r3Y, 1)}" font-size="10.5" fill="var(--muted)" font-family="var(--mono)">固定桌高 ${st.deskH} cm</text>`
    );

    const r4Y = Math.min(floorY - 14, r3Y + 24);
    parts.push(
      `<text x="${rightTextX}" y="${fmt(r4Y, 1)}" font-size="10.5" fill="var(--muted)" font-family="var(--mono)">桌深 ${st.deskD} cm（底座 ${r.mountDepth} cm）</text>`
    );

    // Desk depth bracket below floor line under desk
    parts.push(
      `<line x1="${fmt(deskFrontX, 1)}" y1="${floorY + 11}" x2="${fmt(deskBackX, 1)}" y2="${floorY + 11}" stroke="var(--muted)" stroke-width="1"/>`
    );
    parts.push(
      `<text x="${fmt((deskFrontX + deskBackX) / 2, 1)}" y="${floorY + 23}" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="var(--mono)">桌深 ${st.deskD} cm</text>`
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
        desc: `当前书桌（${st.deskH} cm）比你的理想打字桌高（${fmt(r.idealDesk, 1)} cm）高出 ${fmt(r.footrest, 1)} cm。先把椅子升到座高约 ${fmt(r.chairSeatH, 1)} cm 让前臂与桌面齐平，再用 30–60 元坡面脚踏或稳固收纳箱垫实脚底，避免大腿前缘受压发麻。`,
      });
    } else {
      items.push({
        level: "safe",
        badge: "高度匹配",
        title: `书桌高度与身高基本匹配（无需额外脚踏）`,
        desc: `当前书桌 ${st.deskH} cm 接近理想打字高度 ${fmt(r.idealDesk, 1)} cm，将座高调至约 ${fmt(r.idealSeat, 1)} cm 即可让双脚平踩地面、双肩放松。`,
      });
    }

    if (r.disp.isLaptop && st.mount === "stand") {
      items.push({
        level: "danger",
        badge: "颈椎风险",
        title: "加配折叠笔记本增高支架 + 外接轻薄键盘与鼠标",
        desc: "笔记本直接平放桌面时，屏幕顶边远低于水平视线，持续低头超 35° 会成倍放大颈椎负荷。不破墙方案是 30 元可折叠铝支架把屏幕抬齐视线，外接键鼠保持前臂水平。",
      });
    }

    if (r.eyeDist < r.disp.recMin) {
      if (st.mount === "stand") {
        items.push({
          level: "danger",
          badge: "纵深不足",
          title: `换 C 型夹持悬臂支架可立刻释放 17 cm 眼距（${fmt(r.eyeDist, 0)} → ${fmt(r.eyeDist + 17, 0)} cm）`,
          desc: `${r.disp.label}建议眼距 ${r.disp.recMin}–${r.disp.recMax} cm（当前 ${fmt(r.eyeDist, 0)} cm，HFOV ${fmt(r.hfov, 1)}° 偏大）。出租屋常见刨花板/空心蜂窝桌夹持悬臂时，建议在桌面上下各垫一块 15×20 cm 加固钢板，防止夹塌桌面且搬家可直接拆走。`,
        });
      } else {
        items.push({
          level: "warn",
          badge: "窄桌极限",
          title: "已用悬臂仍偏近：把桌子离墙拉出 5–10 cm 或加装夹桌键盘托",
          desc: `桌深仅 ${st.deskD} cm 配 ${r.disp.label}（推荐 ${r.disp.recMin}–${r.disp.recMax} cm）已逼近物理极限。把书桌整体离墙拉出 8 cm 让悬臂关节探出桌后，或退一步选 24 寸屏，可把 HFOV 压回 40°–55° 舒适区。`,
        });
      }
    } else if (r.eyeDist > r.disp.recMax) {
      items.push({
        level: "warn",
        badge: "视距偏远",
        title: `当前眼距 ${fmt(r.eyeDist, 0)} cm 高于 ${r.disp.label} 推荐上限 ${r.disp.recMax} cm`,
        desc: "容易不自觉探头前倾（乌龟颈）。可将显示器向前拉近 5–10 cm，或将系统缩放调高一档（125%–150%）减少眯眼。",
      });
    } else {
      items.push({
        level: "safe",
        badge: "视距达标",
        title: `当前眼距 ${fmt(r.eyeDist, 0)} cm 落在 ${r.disp.label} 推荐区间（${r.disp.recMin}–${r.disp.recMax} cm）`,
        desc: `水平视角 HFOV ${fmt(r.hfov, 1)}° 处于 40°–55° 舒适带。${st.mount === "arm" ? "使用 C 型悬臂固定在刨花板出租屋书桌时，记得上下加垫加固钢板分散压强。" : "将显示器顶边调至与水平视线齐平或低 2–3 cm，并微仰 5°–10°。"}`,
      });
    }

    return items;
  }

  function renderErgo() {
    document.getElementById("ergoHeightVal").textContent = ergoState.height + " cm";
    document.getElementById("ergoDeskHVal").textContent = ergoState.deskH + " cm";
    document.getElementById("ergoDeskDVal").textContent = ergoState.deskD + " cm";

    const mountBtns = document.querySelectorAll("#ergoMountBtns .btn");
    const isLaptop = ergoState.display === "laptop";
    document.getElementById("ergoMountTitle").textContent = isLaptop
      ? "笔记本摆放与支撑方式"
      : "显示器支撑方式";
    mountBtns[0].textContent = isLaptop ? "平放桌面（占 22 cm）" : "原装底座（占 22 cm）";
    mountBtns[1].textContent = isLaptop
      ? "增高支架 + 外接键盘（占 5 cm）"
      : "C 型夹持悬臂支架（占 5 cm）";
    document.getElementById("ergoMountHint").textContent = isLaptop
      ? "平放桌面不仅挤占纵深，更会迫使颈椎持续低头；配合折叠支架与外接键盘可同时解决高度与眼距。"
      : "原装底座通常将屏幕推离墙面 20–25 cm；C 型夹持悬臂可退至桌后缘，不破墙且搬家可带走。";

    const r = calcErgo(ergoState);

    const metricsEl = document.getElementById("ergoMetrics");
    metricsEl.innerHTML = [
      {
        k: "理想座高（0.25H + 鞋底）",
        v: fmt(r.idealSeat, 1) + " cm",
        cls: "",
      },
      {
        k: "理想打字桌高（≈0.394H）",
        v: fmt(r.idealDesk, 1) + " cm",
        cls: "",
      },
      {
        k: "所需脚踏高度",
        v: r.needFootrest ? fmt(r.footrest, 1) + " cm" : "0 cm（免垫）",
        cls: r.needFootrest ? "warn" : "safe",
      },
      {
        k: `实得眼距（推荐 ${r.disp.recMin}–${r.disp.recMax}）`,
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
    document.getElementById("ergoHeight").addEventListener("input", function (e) {
      ergoState.height = Number(e.target.value);
      renderErgo();
    });
    document.getElementById("ergoDeskH").addEventListener("input", function (e) {
      ergoState.deskH = Number(e.target.value);
      renderErgo();
    });
    document.getElementById("ergoDeskD").addEventListener("input", function (e) {
      ergoState.deskD = Number(e.target.value);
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
   * TAB 02A: Shared Electricity Split Calculator (aligned with calc/03.py)
   * ===================================================================== */

  const splitState = {
    mode: "tiered", // 'tiered' | 'flat'
    r1: 0.5,
    r2: 0.55,
    r3: 0.8,
    rFlat: 1.2,
    totalMeter: 520,
    roommates: [
      { id: "a", name: "室友 A", kwh: 260, active: true },
      { id: "b", name: "室友 B", kwh: 90, active: true },
      { id: "c", name: "室友 C", kwh: 50, active: true },
      { id: "d", name: "室友 D", kwh: 0, active: false },
    ],
  };

  let lastSplitResult = null;

  function getActiveTiers() {
    if (splitState.mode === "flat") {
      return [{ name: "固定/商电", width: Infinity, rate: Math.max(0, splitState.rFlat) }];
    }
    return [
      { name: "一档（0–240）", width: 240, rate: Math.max(0, splitState.r1) },
      { name: "二档（241–400）", width: 160, rate: Math.max(0, splitState.r2) },
      { name: "三档（400+）", width: Infinity, rate: Math.max(0, splitState.r3) },
    ];
  }

  function calcTieredTotalBill(totalKwh, tiers) {
    let rem = Math.max(0, totalKwh);
    let totalCost = 0;
    const breakdown = [];
    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      const used = rem > 0 ? Math.min(rem, t.width) : 0;
      const cost = used * t.rate;
      breakdown.push({ name: t.name, used, rate: t.rate, cost });
      totalCost += cost;
      rem -= used;
    }
    return { totalCost, breakdown };
  }

  function allocateTieredMarginal(activeList, effById, tiers) {
    const remaining = {};
    const costs = {};
    const perTier = {};
    activeList.forEach(function (rm) {
      remaining[rm.id] = effById[rm.id];
      costs[rm.id] = 0;
      perTier[rm.id] = [];
    });

    for (let ti = 0; ti < tiers.length; ti++) {
      const tier = tiers[ti];
      const alloc = {};
      activeList.forEach(function (rm) {
        alloc[rm.id] = 0;
      });

      if (!Number.isFinite(tier.width)) {
        activeList.forEach(function (rm) {
          alloc[rm.id] = remaining[rm.id];
          remaining[rm.id] = 0;
        });
      } else {
        let pool = tier.width;
        while (pool > 1e-9) {
          const needing = activeList.filter(function (rm) {
            return remaining[rm.id] > 1e-9;
          });
          if (needing.length === 0) break;
          const share = pool / needing.length;
          let usedRound = 0;
          for (let j = 0; j < needing.length; j++) {
            const id = needing[j].id;
            const take = Math.min(remaining[id], share);
            alloc[id] += take;
            remaining[id] -= take;
            usedRound += take;
          }
          pool -= usedRound;
          if (usedRound <= 1e-12) break;
        }
      }

      activeList.forEach(function (rm) {
        perTier[rm.id].push(alloc[rm.id]);
        costs[rm.id] += alloc[rm.id] * tier.rate;
      });
    }

    return { costs, perTier };
  }

  function renderRoommateInputs() {
    const wrap = document.getElementById("roommateList");
    wrap.innerHTML = splitState.roommates
      .map(function (rm, idx) {
        return (
          `<div class="roommate-row ${rm.active ? "" : "inactive"}" data-rm-idx="${idx}">` +
          `<input type="checkbox" class="rm-active" ${rm.active ? "checked" : ""} aria-label="启用${escapeHtml(rm.name)}" />` +
          `<input type="text" class="rm-name" value="${escapeHtml(rm.name)}" maxlength="16" />` +
          `<input type="number" class="rm-kwh" min="0" step="1" value="${rm.kwh}" />` +
          `</div>`
        );
      })
      .join("");

    wrap.querySelectorAll(".roommate-row").forEach(function (row) {
      const idx = Number(row.getAttribute("data-rm-idx"));
      const chk = row.querySelector(".rm-active");
      const nameIn = row.querySelector(".rm-name");
      const kwhIn = row.querySelector(".rm-kwh");

      chk.addEventListener("change", function () {
        splitState.roommates[idx].active = chk.checked;
        row.classList.toggle("inactive", !chk.checked);
        renderSplit();
      });
      nameIn.addEventListener("input", function () {
        splitState.roommates[idx].name = nameIn.value.trim() || "室友 " + (idx + 1);
        renderSplit();
      });
      kwhIn.addEventListener("input", function () {
        const val = Math.max(0, Number(kwhIn.value) || 0);
        splitState.roommates[idx].kwh = val;
        if (val > 0 && !splitState.roommates[idx].active) {
          splitState.roommates[idx].active = true;
          chk.checked = true;
          row.classList.remove("inactive");
        }
        renderSplit();
      });
    });
  }

  function renderSplit() {
    const active = splitState.roommates.filter(function (rm) {
      return rm.active;
    });
    const totalMeter = Math.max(0, Number(splitState.totalMeter) || 0);
    const subSum = active.reduce(function (acc, rm) {
      return acc + Math.max(0, Number(rm.kwh) || 0);
    }, 0);
    const publicKwh = totalMeter - subSum;
    const errBox = document.getElementById("splitErrorBox");
    const copyBtn = document.getElementById("copyBillBtn");

    document.getElementById("publicDiffHint").textContent =
      publicKwh >= 0
        ? `公区/线损 ${fmt(publicKwh, 1)} kWh`
        : `分表超总表 ${fmt(-publicKwh, 1)} kWh`;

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
        `<div class="alert-body">当前分表之和为 <strong>${fmt(subSum, 1)} kWh</strong>，超过总表 <strong>${fmt(totalMeter, 1)} kWh</strong>（多出 ${fmt(subSum - totalMeter, 1)} kWh）。请核对是否抄错小数位、跨抄表日读数或分表倍率错误。</div>`;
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

    const tiers = getActiveTiers();
    const bill = calcTieredTotalBill(totalMeter, tiers);
    const blendedRate = totalMeter > 0 ? bill.totalCost / totalMeter : 0;
    const publicEach = publicKwh / active.length;

    const effById = {};
    active.forEach(function (rm) {
      effById[rm.id] = rm.kwh + publicEach;
    });

    const marginal = allocateTieredMarginal(active, effById, tiers);

    const rows = active.map(function (rm) {
      const eff = effById[rm.id];
      const equalCost = bill.totalCost / active.length;
      const blendedCost = eff * blendedRate;
      const margCost = marginal.costs[rm.id];
      const margRate = eff > 0 ? margCost / eff : 0;
      const tArr = marginal.perTier[rm.id];
      return {
        id: rm.id,
        name: rm.name,
        sub: rm.kwh,
        eff,
        equalCost,
        blendedCost,
        margCost,
        margRate,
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

    const sumEqual = rows.reduce((a, r) => a + r.equalCost, 0);
    const sumBlended = rows.reduce((a, r) => a + r.blendedCost, 0);
    const sumMarg = rows.reduce((a, r) => a + r.margCost, 0);

    document.getElementById("splitTableBody").innerHTML =
      rows
        .map(function (r) {
          const diff = r.margCost - r.blendedCost;
          const diffNote =
            splitState.mode === "tiered" && Math.abs(diff) >= 0.05
              ? ` <span class="tag ${diff > 0 ? "warn" : "safe"}">${diff > 0 ? "+" : ""}${fmt(diff, 1)}</span>`
              : "";
          return (
            `<tr>` +
            `<td>${escapeHtml(r.name)}</td>` +
            `<td class="num">${fmt(r.sub, 1)}</td>` +
            `<td class="num">${fmt(r.eff, 1)}</td>` +
            `<td class="num">${fmt(r.equalCost, 2)} 元</td>` +
            `<td class="num">${fmt(r.blendedCost, 2)} 元</td>` +
            `<td class="num"><strong>${fmt(r.margCost, 2)} 元</strong>${diffNote}</td>` +
            `<td class="num">${fmt(r.margRate, 4)}</td>` +
            `</tr>`
          );
        })
        .join("") +
      `<tr class="sum-row">` +
      `<td>合计（严格守恒）</td>` +
      `<td class="num">${fmt(subSum, 1)}</td>` +
      `<td class="num">${fmt(totalMeter, 1)}</td>` +
      `<td class="num">${fmt(sumEqual, 2)} 元</td>` +
      `<td class="num">${fmt(sumBlended, 2)} 元</td>` +
      `<td class="num">${fmt(sumMarg, 2)} 元</td>` +
      `<td class="num">${fmt(blendedRate, 4)}</td>` +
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
      `4. 分摊口径：${methodLabel}`,
      "5. 每人应付明细：",
    ];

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
      lines.push(
        `- ${r.name}：卧室 ${fmt(r.sub, 1)} + 公区 ${fmt(res.publicEach, 1)} = ${fmt(r.eff, 1)} kWh${tierDetail} -> 应付 ${fmt(amt, 2)} 元`
      );
    });

    lines.push("请核对各自卧室分表照片，无误后转账即可。");
    return lines.join("\n");
  }

  function initSplit() {
    renderRoommateInputs();

    document.querySelectorAll("#tariffModeBtns .btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        splitState.mode = btn.getAttribute("data-tariff");
        document.querySelectorAll("#tariffModeBtns .btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        document.getElementById("tierRatesBox").style.display =
          splitState.mode === "tiered" ? "grid" : "none";
        document.getElementById("flatRateBox").style.display =
          splitState.mode === "flat" ? "block" : "none";
        renderSplit();
      });
    });

    [
      ["rateTier1", "r1"],
      ["rateTier2", "r2"],
      ["rateTier3", "r3"],
      ["rateFlat", "rFlat"],
      ["totalMeterInput", "totalMeter"],
    ].forEach(function (pair) {
      document.getElementById(pair[0]).addEventListener("input", function (e) {
        splitState[pair[1]] = Math.max(0, Number(e.target.value) || 0);
        renderSplit();
      });
    });

    document.getElementById("copyBillBtn").addEventListener("click", function (e) {
      const text = buildWechatStatement();
      if (text) {
        copyText(text, e.currentTarget, "已复制微信对账单");
      }
    });

    renderSplit();
  }

  /* =====================================================================
   * TAB 02B: Concurrent Power & Circuit Breaker Thresholds (calc/08.py)
   * ===================================================================== */

  const APPLIANCES = [
    { id: "heater", name: "电暖器", watts: 2000, def: true },
    { id: "water", name: "热水器", watts: 2000, def: false },
    { id: "dryer", name: "吹风机", watts: 1800, def: true },
    { id: "kettle", name: "电水壶", watts: 1500, def: false },
    { id: "induction", name: "电磁炉", watts: 2100, def: false },
    { id: "ac", name: "空调", watts: 1200, def: false },
    { id: "microwave", name: "微波炉", watts: 1000, def: false },
    { id: "rice", name: "电饭煲", watts: 800, def: false },
    { id: "pc", name: "主机 + 显示器", watts: 450, def: true },
    { id: "fridge", name: "冰箱", watts: 120, def: false },
  ];

  const BREAKERS = {
    strip10: { label: "10A 普通排插（2200W）", ratedA: 10, ratedW: 2200, isStrip: true },
    c16: { label: "C16 插座分路空开（3520W）", ratedA: 16, ratedW: 3520, isStrip: false },
    c20: { label: "C20 空调专线（4400W）", ratedA: 20, ratedW: 4400, isStrip: false },
    c32: { label: "C32 入户总开（7040W）", ratedA: 32, ratedW: 7040, isStrip: false },
  };

  const breakerState = {
    breakerId: "c16",
    selected: new Set(["heater", "dryer", "pc"]),
  };

  function renderAppliances() {
    const grid = document.getElementById("applianceGrid");
    grid.innerHTML = APPLIANCES.map(function (ap) {
      const checked = breakerState.selected.has(ap.id);
      return (
        `<label class="appliance-item ${checked ? "checked" : ""}" data-ap="${ap.id}">` +
        `<span class="appliance-left">` +
        `<input type="checkbox" ${checked ? "checked" : ""} />` +
        `<span>${escapeHtml(ap.name)}</span>` +
        `</span>` +
        `<span class="appliance-w">${ap.watts} W</span>` +
        `</label>`
      );
    }).join("");

    grid.querySelectorAll(".appliance-item").forEach(function (item) {
      const id = item.getAttribute("data-ap");
      const cb = item.querySelector('input[type="checkbox"]');
      cb.addEventListener("change", function () {
        if (cb.checked) {
          breakerState.selected.add(id);
        } else {
          breakerState.selected.delete(id);
        }
        item.classList.toggle("checked", cb.checked);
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
    const maxR = Math.max(1.8, Math.ceil((ratio + 0.2) * 4) / 4);

    function rx(rVal) {
      return padL + (clamp(rVal, 0, maxR) / maxR) * barW;
    }

    const x0 = rx(0);
    const x100 = rx(1.0);
    const x113 = rx(1.13);
    const x145 = rx(1.45);
    const xEnd = rx(maxR);
    const xCur = rx(ratio);

    let fillCol = "var(--safe)";
    if (brk.isStrip) {
      fillCol = ratio > 1.0 ? "var(--danger)" : ratio > 0.85 ? "var(--warn)" : "var(--safe)";
    } else if (ratio >= 1.45) {
      fillCol = "var(--danger)";
    } else if (ratio > 1.13) {
      fillCol = "var(--danger)";
    } else if (ratio > 1.0) {
      fillCol = "var(--warn)";
    }

    const parts = [];

    // Zone backgrounds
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
      `<rect x="${fmt(x145, 1)}" y="${barY}" width="${fmt(xEnd - x145, 1)}" height="${barH}" fill="var(--danger-soft)"/>`
    );

    // Outer frame
    parts.push(
      `<rect x="${fmt(x0, 1)}" y="${barY}" width="${fmt(barW, 1)}" height="${barH}" fill="none" stroke="var(--border-strong)" stroke-width="1"/>`
    );

    // Active load fill bar
    const fillW = Math.max(0, xCur - x0);
    if (fillW > 0) {
      parts.push(
        `<rect x="${fmt(x0, 1)}" y="${barY + 5}" width="${fmt(fillW, 1)}" height="${barH - 10}" fill="${fillCol}" rx="1"/>`
      );
    }

    // Reference lines: 1.00x, 1.13x, 1.45x
    const ticks = [
      { x: x100, color: "var(--safe)", top: `1.00× 额定 (${brk.ratedA}A)`, bot: `${brk.ratedW}W` },
      {
        x: x113,
        color: "var(--warn)",
        top: "1.13× 不脱扣线",
        bot: `${fmt(brk.ratedA * 1.13, 1)}A`,
      },
      {
        x: x145,
        color: "var(--danger)",
        top: "1.45× 必跳闸线",
        bot: `${fmt(brk.ratedA * 1.45, 1)}A`,
      },
    ];

    ticks.forEach(function (tk, i) {
      parts.push(
        `<line x1="${fmt(tk.x, 1)}" y1="${barY - 12}" x2="${fmt(tk.x, 1)}" y2="${barY + barH + 12}" stroke="${tk.color}" stroke-width="1.5" stroke-dasharray="${i === 0 ? "none" : "3 2"}"/>`
      );
    });

    // Stagger labels cleanly to prevent overlap
    parts.push(
      `<text x="${fmt(x100, 1)}" y="24" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--safe)" font-family="var(--mono)">1.00× 额定 (${brk.ratedA}A)</text>`
    );
    parts.push(
      `<text x="${fmt(x113, 1)}" y="${barY + barH + 26}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--warn)" font-family="var(--mono)">1.13× GB/T 10963.1 不脱扣线</text>`
    );
    parts.push(
      `<text x="${fmt(x145, 1)}" y="24" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--danger)" font-family="var(--mono)">1.45× 必跳闸线 (${fmt(brk.ratedA * 1.45, 1)}A)</text>`
    );

    // Current needle marker
    parts.push(
      `<line x1="${fmt(xCur, 1)}" y1="${barY - 5}" x2="${fmt(xCur, 1)}" y2="${barY + barH + 5}" stroke="var(--ink)" stroke-width="2.2"/>`
    );
    const labelAnchor = xCur > 570 ? "end" : xCur < 120 ? "start" : "middle";
    const labelX = clamp(xCur, padL + 4, 680 - padR - 4);
    parts.push(
      `<text x="${fmt(labelX, 1)}" y="${barY + barH + 44}" text-anchor="${labelAnchor}" font-size="11.5" font-weight="700" fill="${fillCol}" font-family="var(--mono)">当前负载：${totalW} W / ${fmt(amps, 2)} A（${fmt(ratio, 2)}× In）</text>`
    );

    // 0A origin label
    parts.push(
      `<text x="${padL}" y="${barY + barH + 26}" font-size="10" fill="var(--muted)" font-family="var(--mono)">0 A</text>`
    );

    svg.innerHTML = parts.join("");
  }

  function renderBreaker() {
    const brk = BREAKERS[breakerState.breakerId];
    let totalW = 0;
    APPLIANCES.forEach(function (ap) {
      if (breakerState.selected.has(ap.id)) {
        totalW += ap.watts;
      }
    });
    const amps = totalW / 220;
    const ratio = amps / brk.ratedA;
    const loadPct = ratio * 100;

    let statusText = "安全运行";
    let statusCls = "safe";
    if (brk.isStrip) {
      if (totalW > brk.ratedW) {
        statusText = "排插严重过载（有熔化起火风险）";
        statusCls = "danger";
      } else if (ratio > 0.85) {
        statusText = "逼近 10A 排插上限";
        statusCls = "warn";
      }
    } else if (ratio >= 1.45) {
      statusText = "热脱扣必跳闸区（>=1.45×，<1h 断电）";
      statusCls = "danger";
    } else if (ratio > 1.13) {
      statusText = "过载跳闸区（1.13–1.45×，持续运行将跳闸）";
      statusCls = "danger";
    } else if (ratio > 1.0) {
      statusText = "边缘过载区（1.00–1.13×，空开至少 1h 不跳但线缆发热）";
      statusCls = "warn";
    }

    document.getElementById("breakerMetrics").innerHTML = [
      { k: "并发总功率", v: totalW + " W", cls: statusCls },
      { k: "估算总电流（220V）", v: fmt(amps, 2) + " A", cls: statusCls },
      { k: "负载率（相对额定）", v: fmt(loadPct, 0) + "%", cls: statusCls },
      { k: "当前状态判定", v: statusText, cls: statusCls },
    ]
      .map(function (m) {
        return `<div class="metric"><div class="k">${m.k}</div><div class="v ${m.cls}">${m.v}</div></div>`;
      })
      .join("");

    renderBreakerSvg(totalW, amps, ratio, brk);

    const alerts = [];

    // Required C16 + 2400-3500W (and 2200-3520W) blind-spot warning
    if (breakerState.breakerId === "c16" && totalW >= 2200 && totalW <= 3520) {
      alerts.push(
        `<div class="alert warn">` +
          `<div class="alert-title">关键盲区提醒：2400–3500 W 区间（当前 ${totalW} W）</div>` +
          `<div class="alert-body">上游 16A 空开不会跳，但若插在同一个 10A 排插上会持续过热熔化。大功率取暖器、电水壶、吹风机应直接插入墙面固定五孔插座，禁止共用同一条 10A 排插。</div>` +
          `</div>`
      );
    }

    if (brk.isStrip && totalW > brk.ratedW) {
      alerts.push(
        `<div class="alert danger">` +
          `<div class="alert-title">10A 排插超载（${totalW} W > 2200 W），且上游 C16 空开往往不会及时跳闸</div>` +
          `<div class="alert-body">普通 10A 排插无内置过载断路器；若上游墙插走的是 C16 分路，在 2200–3520 W 之间空开完全无感，排插铜片与插头会持续升温软化甚至引燃周边杂物。请立即错峰使用或拆分到不同墙面插座。</div>` +
          `</div>`
      );
    } else if (!brk.isStrip && ratio > 1.13) {
      alerts.push(
        `<div class="alert danger">` +
          `<div class="alert-title">已超过 ${brk.label} 1.13× 不脱扣线（当前 ${fmt(ratio, 2)}× In）</div>` +
          `<div class="alert-body">按 GB/T 10963.1 标准，C 型断路器在 1.13× 以下保证至少 1 小时不脱扣，在 1.45× 及以上保证 1 小时内必脱扣。建议错开高功率阻性电器（如先关电暖器再开吹风机），防止突然断电损毁未保存代码与机械硬盘。</div>` +
          `</div>`
      );
    } else if (totalW === 0) {
      alerts.push(
        `<div class="alert">` +
          `<div class="alert-body">请在左侧勾选准备同时开启的电器，实时查看电流倍率与保护设备动作区间。</div>` +
          `</div>`
      );
    } else if (alerts.length === 0) {
      alerts.push(
        `<div class="alert safe">` +
          `<div class="alert-body">当前并发功率 ${totalW} W（${fmt(amps, 2)} A）处于 ${brk.label} 额定负载内。若涉及 2000 W 以上取暖器或电水壶，仍建议直插墙面插座并定期手背轻触插头排查接触不良发热。</div>` +
          `</div>`
      );
    }

    document.getElementById("breakerAlertBox").innerHTML = alerts.join("");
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
      breakerState.selected = new Set(["heater", "dryer", "pc"]);
      renderAppliances();
      renderBreaker();
    });

    document.getElementById("appClearBtn").addEventListener("click", function () {
      breakerState.selected = new Set();
      renderAppliances();
      renderBreaker();
    });

    renderBreaker();
  }

  /* =====================================================================
   * TAB 03: Cleaning Chemistry & 30s Emergency Reference (calc/10, 11.py)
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
        "配制 5%–10% 碳酸钠（纯碱）或过碳酸钠热水溶液，或喷涂厨房重油污清洗剂（含碱剂与表面活性剂）。",
        "厚油垢先贴一层厨房纸巾再喷湿，静置 10–15 分钟让碱液充分皂化软化，避免干刷划伤面板。",
        "用废旧银行卡或塑料刮板推掉软化油泥，再以温水湿布擦净残留碱液并擦干。",
      ],
      dangerTitle: "绝对禁区：生铝件腐蚀与强碱灼伤",
      dangerText:
        "未阳极氧化的生铝滤网或锅具遇强碱（氢氧化钠 / 浓纯碱）会剧烈反应发黑起泡；操作强碱喷雾必须戴丁腈手套并保持开窗通风，切勿对着高处直接仰头喷射入眼。",
    },
    {
      id: "limescale",
      name: "花洒 / 水壶水垢",
      chem: "碳酸钙 CaCO3 与氢氧化镁 Mg(OH)2（碱性无机盐沉淀）",
      direction: "弱酸复分解溶解（酸除碱垢）",
      phLabel: "目标 pH 2–3（弱酸）",
      phRange: [2, 3],
      phType: "acid",
      temp: "40–50℃ 温水（每 100 mL 5%–10% 柠檬酸可溶约 3.6–7.1 g 水垢）",
      steps: [
        "电水壶：按 5%–10% 浓度投入食品级柠檬酸，加水淹没水垢，加热至 50℃ 或微沸后断电浸泡 20–30 分钟。",
        "花洒与水龙头：将花洒头拆下或套塑料袋装入温热柠檬酸液浸泡 20 分钟，软刷轻刷硅胶出水孔后清水冲净。",
        "反应产生 CO2 气泡属正常现象，除垢完毕后彻底冲洗，避免酸液残留咬蚀镀层。",
      ],
      dangerTitle: "绝对禁区：石材忌酸，严禁与 84 混用",
      dangerText:
        "大理石、水磨石、天然石材台面与廉价电镀五金严禁使用柠檬酸、白醋或草酸（会立刻酸蚀发白失光）；任何酸性除垢剂均严禁与 84 消毒液 / 含氯除霉剂接触，混合会瞬间释放剧毒氯气 Cl2。",
    },
    {
      id: "mold",
      name: "浴室硅胶黑霉",
      chem: "曲霉菌 / 黑曲霉菌丝与黑色素深入玻璃胶微孔",
      direction: "强碱含氯氧化漂白（NaClO 次氯酸钠）",
      phLabel: "目标 pH 11–12（含氯氧化剂）",
      phRange: [11, 12],
      phType: "alkali",
      temp: "常温（禁止加热，高温加速分解产气）",
      steps: [
        "先用干纸巾把硅胶条表面彻底擦干，水分会稀释药剂导致挂不住。",
        "涂抹含次氯酸钠（NaClO）的除霉啫喱，或用厨房纸条浸 84 原液紧贴霉斑处，开启排风扇或开窗通风。",
        "静置 2–6 小时（顽固老霉可覆保鲜膜延缓挥发），取下纸巾后用大量冷水冲净。",
      ],
      dangerTitle: "致命红线：84 / 除霉啫喱绝对禁止接触洁厕灵或任何酸液",
      dangerText:
        "次氯酸钠与盐酸洁厕灵发生 NaClO + 2 HCl -> NaCl + H2O + Cl2↑。按 10 m³ 密闭出租屋卫生间核算，仅 50 mL 5% 84 即可释放约 81 ppm 氯气，达到 NIOSH IDLH 立即危及生命阈值（10 ppm）的 8 倍以上，同时严禁混入氨水。前后分开清洁必须先用大量清水彻底冲净并通风。",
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
        "第一时间用冷水从衣物背面反向冲洗，把未凝固的游离蛋白冲离纤维。",
        "在污渍处涂抹含蛋白酶的洗衣液（或加少量冷水化开的加酶洗衣粉），轻搓后冷水浸泡 20–30 分钟。",
        "顽固陈旧血渍可点涂 3% 医用双氧水起泡分解血红素，再冷水漂净（深色衣物先在衣角试色）。",
      ],
      dangerTitle: "绝对禁区：蛋白渍第一步严禁使用热水",
      dangerText:
        "温度超过 45℃ 时蛋白质会立刻不可逆热变性凝固，像煮熟的蛋白一样死死咬进棉纤维内部，之后再换任何去渍剂都极难洗掉。羊毛与真丝本身是蛋白纤维，严禁使用含蛋白酶洗涤剂。",
    },
    {
      id: "tannin",
      name: "咖啡 / 茶渍 / 白衣发黄",
      chem: "植物单宁多酚、氧化色素与皮脂氧化泛黄",
      direction: "弱碱活性氧漂白（过碳酸钠 / 爆炸盐）",
      phLabel: "目标 pH 9–10.5（氧漂弱碱）",
      phRange: [9, 11],
      phType: "alkali",
      temp: "40–50℃ 温水充分激活过氧化氢释放",
      steps: [
        "新鲜咖啡 / 茶渍先用流动冷水冲淡，再用洗洁精轻搓去除其中奶精油脂。",
        "取 10–15 g 过碳酸钠（活氧彩漂粉）溶于 40–50℃ 温水，搅拌至完全溶解后再放入衣物浸泡 30–60 分钟。",
        "取出常规机洗漂净；领口发黄皮脂可先涂洗洁精揉搓再入活氧液浸泡。",
      ],
      dangerTitle: "绝对禁区：避开蛋白纤维与金属扣件",
      dangerText:
        "过碳酸钠水溶液呈碱性，严禁用于真丝、羊毛、羊绒与皮革（会水解变脆缩水），也避免长时间浸泡带铁扣、铝链的衣物以防金属氧化生锈；不可与 84 氯漂混用。",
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
        "用指腹轻轻揉搓 30 秒，让表面活性剂的亲油端直接包裹油脂形成胶束，静置 5–10 分钟。",
        "少量多次加清水搓出泡沫乳化冲走，再按常规机洗即可不留油印。",
      ],
      dangerTitle: "常见误区：先用清水打湿反而锁油",
      dangerText:
        "水膜会阻隔表活分子接触非极性油脂，大幅降低去油率；若油渍同时混有辣油色素，先用洗洁精除净油脂，再用 40℃ 过碳酸钠液漂去残留辣椒红素。",
    },
    {
      id: "adhesive",
      name: "贴胶残胶",
      chem: "丙烯酸酯或橡胶系压敏胶（非极性有机高分子）",
      direction: "热软化 + 非极性相似相溶（溶剂型）",
      phLabel: "非水相溶剂（中性，不走酸碱体系）",
      phRange: [7, 7],
      phType: "neutral",
      temp: "吹风机中档热风 50–60℃ 软化",
      steps: [
        "先用吹风机中档热风对着胶层均匀吹 20–30 秒，把压敏胶软化后顺着 180° 方向缓慢揭除大块胶体。",
        "玻璃、瓷砖、不锈钢等耐溶剂硬表面，用化妆棉蘸少量风油精、柑橘除胶剂或 75% 酒精湿敷 1 分钟后用旧卡片轻推。",
        "最后用洗洁精温水擦去油性溶剂残留。",
      ],
      dangerTitle: "绝对禁区：油漆家具、亚克力与乳胶漆墙面慎用有机溶剂",
      dangerText:
        "风油精、丙酮、强力除胶剂会迅速溶胀溶解木器漆、塑料外壳与乳胶漆墙面，留下永久发黄或哑光毛糙斑块（退租扣押金高发项）。墙面挂钩拆胶应仅靠热风软化配合细牙线锯割剥离。",
    },
    {
      id: "scuff",
      name: "墙面鞋印黑痕",
      chem: "橡胶鞋底 / 行李箱滚轮摩擦附着的表层碳黑与聚合物",
      direction: "干燥物理擦除 + 极轻度微研磨",
      phLabel: "物理机制（中性清水辅助）",
      phRange: [7, 7],
      phType: "neutral",
      temp: "常温干擦或微湿轻拭",
      steps: [
        "第一步先用干净白色美术橡皮沿同一方向轻擦，多数橡胶黑印可无损带走。",
        "橡皮擦不掉时，将纳米海绵（三聚氰胺微孔泡沫）蘸清水拧至几乎不滴水，用极轻力度点擦黑痕，边擦边停下来观察漆面光泽。",
        "若漆面已经磕掉露出底层腻子，用小罐同色补墙膏薄涂找平，干透后用 400 目以上细砂纸轻扫边缘。",
      ],
      dangerTitle: "绝对禁区：纳米海绵用力死搓会磨穿乳胶漆",
      dangerText:
        "纳米海绵本质是超细物理砂纸，反复用力摩擦会把哑光乳胶漆磨成一块显眼的亮斑甚至露白腻子；严禁向普通非耐擦洗乳胶漆墙面直接喷洒含氯漂白剂或强碱喷雾。",
    },
  ];

  const EMERGENCIES = [
    {
      id: "oilfire",
      name: "油锅起火",
      safeSteps: [
        {
          title: "第一时间关掉燃气阀或电磁炉电源",
          desc: "先切断底部热源，避免锅内油温继续攀升突破自燃点（约 340–370℃）。",
        },
        {
          title: "顺锅沿平稳推盖锅盖或覆上灭火毯",
          desc: "从侧面将金属锅盖贴锅沿平推盖严，隔绝氧气；手边无锅盖时可倒入大量干燥切好的生菜降温窒息。",
        },
        {
          title: "保持盖严静置 5 分钟以上待彻底降温",
          desc: "切勿过早掀盖查看，热油重新接触空气会立刻复燃；同步关闭抽油烟机防明火被抽入油道。",
        },
      ],
      dangerSteps: [
        {
          title: "严禁向油锅泼水（沸溢爆燃）",
          desc: "水密度大于油会瞬间沉底气化，100℃ 饱和蒸汽体积膨胀约 1670 倍，350℃ 过热蒸汽膨胀超 2800 倍，100 mL 水会化作约 280 L 蒸汽把滚烫燃着的油滴炸满整个厨房。",
        },
        {
          title: "严禁端起着火油锅往水槽跑",
          desc: "晃动会让热油泼洒灼伤手臂并引燃沿途厨台杂物。",
        },
        {
          title: "严禁开着强档油烟机不管",
          desc: "强抽风会把明火吸入积满陈年油垢的烟机滤网与公共烟道，演变成难以控制的烟道火。",
        },
      ],
    },
    {
      id: "lithium",
      name: "充电宝 / 锂电池鼓包冒烟",
      safeSteps: [
        {
          title: "立刻拔掉充电线，用金属夹或湿厚毛巾移至空旷处",
          desc: "远离床铺、窗帘、纸箱和电脑主机，移到卫生间瓷砖空地或室外安全地面；如仅轻度鼓包未发热，放入干燥防爆袋待规范回收。",
        },
        {
          title: "若已冒烟或起火，用大量清水持续浇淋降温",
          desc: "锂离子电池热失控靠内部正极分解自供氧，持续浇大量清水把电芯温度压到链式反应阈值以下，同时开窗强排刺鼻氟化氢/有机烟气。",
        },
        {
          title: "明火熄灭后继续浸水或观察至少 30 分钟",
          desc: "相邻电芯可能延迟热失控复燃，切勿立刻扔进屋内塑料垃圾桶。",
        },
      ],
      dangerSteps: [
        {
          title: "严禁用针扎破鼓包放气或挤压",
          desc: "刺穿隔膜会瞬间引发内部大电流短路，毫秒级喷射高温火焰与有毒电解液雾气。",
        },
        {
          title: "严禁继续边充边用或塞回抽屉不管",
          desc: "鼓包代表电芯内部已产气劣化，继续充电会迅速推高内压与内阻导致深夜爆燃。",
        },
        {
          title: "严禁仅靠湿毛巾盖住就以为灭了",
          desc: "热失控电芯不依赖外界氧气即可继续产热，覆盖闷烧反而积聚热量触发二次喷火。",
        },
      ],
    },
    {
      id: "gasleak",
      name: "闻到燃气臭鸡蛋味",
      safeSteps: [
        {
          title: "保持镇定，立刻关闭燃气表前总阀门",
          desc: "顺时针或旋转至与管道垂直位置切断气源，并核对灶具旋钮是否全部归零。",
        },
        {
          title: "轻手推开门窗形成自然对流通风",
          desc: "天然气（CH4）密度小于空气会优先聚集在天花板上方 30% 空间，尽量推开高窗加速向外扩散。",
        },
        {
          title: "人员撤离至室外安全通风处再拨打燃气抢修电话",
          desc: "在门外或楼下拨打当地燃气公司 24 小时应急电话，确认查漏修复前不回屋通电用火。",
        },
      ],
      dangerSteps: [
        {
          title: "严禁在屋内开关任何电器、灯具、油烟机或门铃",
          desc: "甲烷爆炸下限 LEL 仅 5%（爆炸区间 5%–15%），15 m³ 厨房在顶层局部积聚几分钟即可达爆燃浓度；普通开关触点闭合/断开瞬间产生的微弱电火花足以引爆整屋混合气。",
        },
        {
          title: "严禁在泄露室内拨打手机或用明火查漏",
          desc: "应撤出室内后再打电话；查漏只能由专业人员用检漏仪或肥皂水刷管口，绝不可用打火机试探。",
        },
        {
          title: "严禁把燃气软管老化或熄火保护失效拖着不修",
          desc: "橡胶软管超过 18 个月易龟裂脱落，应联系燃气公司更换金属波纹管。",
        },
      ],
    },
    {
      id: "rcd",
      name: "漏保跳闸 / 机身麻手",
      safeSteps: [
        {
          title: "先拔掉该分路所有电器插头，再试推漏电保护器（RCD）",
          desc: "注意区分：漏保蓝/黄色复位小按钮弹出才代表发生了 >=30 mA 漏电；普通空开直接落下多为过载或短路。",
        },
        {
          title: "逐个插回电器定位故障源，对发热或渗水设备立即停用",
          desc: "插到哪一台立刻再跳，就是该台设备绝缘击穿或受潮漏电（老旧热水器、电水壶底座与卫生间潮湿排插高发）。",
        },
        {
          title: "若仅金属机身微弱酥麻（不跳漏保），用插座相位检测仪查地线",
          desc: "笔记本/台式机电源 EMI Y 电容在缺失 PE 接地线时会让金属外壳浮空至约 110 V、产生约 0.2–0.5 mA 麻手感（低于 30 mA 漏保动作线），换用真三孔接地插座或请电工接通地线即可消除。",
        },
      ],
      dangerSteps: [
        {
          title: "严禁手湿赤脚强行反复合闸或用胶带绑死开关手柄",
          desc: "浴室湿手赤脚人体阻抗可低至 500 欧姆，220 V 触电电流高达 440 mA，远超心室颤动致死线；强行合闸会让漏电电弧或触电风险直达人体。",
        },
        {
          title: "严禁把漏保换成普通无漏电保护空开凑合用",
          desc: "卫生间与插座分路必须保留 30 mA / <=0.1s 漏电保护，普通空开只防过载短路、不防人体触电。",
        },
        {
          title: "严禁自己拆改零地并接（把地线接到零线上）",
          desc: "一旦上游零线断路或零火反接，整屋所有金属外壳电器会瞬间带上 220 V 致命相电压。",
        },
      ],
    },
    {
      id: "drainodor",
      name: "卫生间下水反臭",
      safeSteps: [
        {
          title: "先给所有不常用地漏与洗手盆慢倒 500 mL 清水恢复水封",
          desc: "国标存水弯水封深度需 >=50 mm，干燥季节或空置一周以上水封蒸发干涸就会让污水立管沼气（含 H2S）直灌室内。",
        },
        {
          title: "检查洗手盆软管与洗衣机排水管接口是否直插无密封",
          desc: "观察下水软管是否弯成完整 S/U 形水封；管口缝隙花 5–10 元装一个硅胶防臭密封圈，别用普通胶带凑合。",
        },
        {
          title: "更换卡死的深水封或磁吸重力翻板地漏芯（约 15 元、免砸砖）",
          desc: "量好地漏内径与可用深度，拧出旧芯换上带硅胶密封圈的新防臭芯，同时检查马桶底座玻璃胶是否开裂漏味。",
        },
      ],
      dangerSteps: [
        {
          title: "严禁往发臭下水道胡乱混倒疏通剂、洁厕灵和 84",
          desc: "强碱火碱疏通剂遇水剧烈放热可烫变形老旧 PVC 软管导致漏水泡楼下，与酸性洁厕灵或 84 混用更会瞬间产生有毒氯气与喷溅。",
        },
        {
          title: "严禁把下水口用塑料袋长期死堵了事",
          desc: "只堵地漏不查洗衣机三通与洗手盆溢水口，臭气会从其余薄弱口逸出，且突发漏水时失去应急排水通道。",
        },
        {
          title: "严禁忽视持续刺鼻臭鸡蛋味（硫化氢）且长期关门闷睡",
          desc: "排障前先保持卫生间排风扇开启、关闭卫生间门缝并开窗换气。",
        },
      ],
    },
  ];

  const safetyState = {
    stainId: "grease",
    emergencyId: "oilfire",
  };

  function renderStainDetail() {
    const st =
      STAINS.find(function (s) {
        return s.id === safetyState.stainId;
      }) || STAINS[0];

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

    document.getElementById("stainDetail").innerHTML =
      `<div class="stain-card">` +
      `<div class="stain-head">` +
      `<h3 class="stain-name">${escapeHtml(st.name)}</h3>` +
      `<span class="stain-chem">成分：${escapeHtml(st.chem)}</span>` +
      `</div>` +
      `<div class="ph-wrap">` +
      `<div class="ph-label-row">` +
      `<span>化学对症方向：<strong>${escapeHtml(st.direction)}</strong></span>` +
      `<span><strong>${escapeHtml(st.phLabel)}</strong> · 推荐水温：${escapeHtml(st.temp)}</span>` +
      `</div>` +
      `<div class="ph-scale" aria-label="pH 1 到 14 标尺">${segs.join("")}</div>` +
      `<div class="ph-axis"><span>pH 1 强酸（除水垢/尿碱）</span><span>pH 7 中性（表活/酶洗）</span><span>pH 14 强碱（除重油/氧漂/氯漂）</span></div>` +
      `</div>` +
      `<div style="margin-bottom: 14px;">` +
      `<div style="font-size: 12.5px; font-weight: 600; color: var(--ink);">推荐药剂与水温操作步骤</div>` +
      `<ol class="step-list">${st.steps
        .map(function (s) {
          return `<li>${escapeHtml(s)}</li>`;
        })
        .join("")}</ol>` +
      `</div>` +
      `<div class="alert danger" style="margin-bottom: 0;">` +
      `<div class="alert-title">${escapeHtml(st.dangerTitle)}</div>` +
      `<div class="alert-body">${escapeHtml(st.dangerText)}</div>` +
      `</div>` +
      `</div>`;
  }

  function renderEmergencyDetail() {
    const em =
      EMERGENCIES.find(function (e) {
        return e.id === safetyState.emergencyId;
      }) || EMERGENCIES[0];

    const safeHtml =
      `<div class="em-card safe">` +
      `<div class="em-card-head">正确 3 步处置顺序（${escapeHtml(em.name)}）</div>` +
      `<div class="em-card-body"><ol class="em-steps">` +
      em.safeSteps
        .map(function (s, idx) {
          return (
            `<li>` +
            `<span class="em-step-num">${idx + 1}</span>` +
            `<div><div class="em-step-title">${escapeHtml(s.title)}</div>` +
            `<div class="em-step-desc">${escapeHtml(s.desc)}</div></div>` +
            `</li>`
          );
        })
        .join("") +
      `</ol></div></div>`;

    const dangerHtml =
      `<div class="em-card danger">` +
      `<div class="em-card-head">绝对禁止动作与物理后果</div>` +
      `<div class="em-card-body"><ul class="em-steps">` +
      em.dangerSteps
        .map(function (s) {
          return (
            `<li>` +
            `<span class="em-step-num">×</span>` +
            `<div><div class="em-step-title">${escapeHtml(s.title)}</div>` +
            `<div class="em-step-desc">${escapeHtml(s.desc)}</div></div>` +
            `</li>`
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
    renderEmergencyDetail();
  }

  /* =====================================================================
   * TAB 04: Field Checklists (Viewing / Signing / Handover)
   * ===================================================================== */

  const CHECKLIST_SCENES = {
    viewing: {
      title: "1. 看房物理排查（12 项）",
      items: [
        {
          id: "v01",
          title: "查朝向与冬至采光遮挡",
          tip: "用手机指南针核对窗户真实朝向，目测对面楼高与楼间距，警惕低楼层北向或被南侧高楼全年挡光的暗房。",
        },
        {
          id: "v02",
          title: "敲墙辨别非承重轻钢隔断房",
          tip: "指节敲击卧室四面墙体，空鼓回声沉闷且发飘多为石膏板隔断，隔音极差且存在被清退隐患。",
        },
        {
          id: "v03",
          title: "排查刚翻新串串房甲醛风险",
          tip: "关窗静待 2 分钟嗅闻衣柜与床箱内侧，观察地板缝、踢脚线和卫生间老旧瓷砖与网红软装的违和度。",
        },
        {
          id: "v04",
          title: "同步开淋浴 + 洗手盆 + 冲马桶测水压与下水",
          tip: "三个水点同时开 30 秒看花洒是否骤降变滴水，同时看地漏排水是否倒灌反泡。",
        },
        {
          id: "v05",
          title: "测热水器升温速度与水温稳定性",
          tip: "打开热水端记录出热水秒数，核对是燃气热水器还是储水电热水器（40L 储水式冬季合租极易洗到一半变凉）。",
        },
        {
          id: "v06",
          title: "关窗听主干道、高架、电梯井与空调外机噪音",
          tip: "用手机分贝仪关窗静测 1 分钟（夜间卧室宜 <=40 dB），检查窗户胶条是否老化漏风。",
        },
        {
          id: "v07",
          title: "检查配电箱漏保（RCD）与分路规格",
          tip: "打开强电箱看是否有 30 mA 漏电保护器（带 T 测试钮），确认空调独立 C20 与插座 C16 回路，避开整屋只挂一只老空开的暗坑。",
        },
        {
          id: "v08",
          title: "核对电费单价与电表性质（民电 vs 商电 / 串表）",
          tip: "向房东确认是否电网直缴民电三档，拍照记下电表脉冲常数与房号对应关系，防范 1.2–1.5 元高价加收。",
        },
        {
          id: "v09",
          title: "检查窗户、墙角、衣柜背板与卫生间顶棚霉斑水渍",
          tip: "发黑翘皮或新刷局部白漆往往掩盖外墙渗水或楼上漏水，雨季入住后极易返潮发霉。",
        },
        {
          id: "v10",
          title: "测工位桌面尺寸、插座数量与地线情况",
          tip: "粗量书桌高度与深度（是否 75×60 cm 窄桌），数清桌边五孔插座个数，确认笔记本三孔是否接通地线。",
        },
        {
          id: "v11",
          title: "查手机 5G 信号、宽带入户位置与网口",
          tip: "在卧室角落测蜂窝信号与带宽，确认光猫在客厅还是弱电箱，合租远离光猫的暗房优先看是否有墙面 RJ45 网口。",
        },
        {
          id: "v12",
          title: "晚间复看周边通勤路灯、餐饮油烟与垃圾站位置",
          tip: "同一套房白天安静不代表晚上清净，顺手确认楼下烧烤油烟、垃圾车清晨清运与快递外卖配送动线。",
        },
      ],
    },
    signing: {
      title: "2. 合租签约与账本（10 项）",
      items: [
        {
          id: "s01",
          title: "完成权属三查（房产证、身份证、转租授权）",
          tip: "直签核对产权人原件；与二房东或长租机构签约必须查看原房东签字的书面转租授权书及原租期截止日。",
        },
        {
          id: "s02",
          title: "警惕租金贷与高额月付服务费陷阱",
          tip: "逐字检查是否绑定第三方消费分期合同；手算年化费率，避免在不知情下背上征信贷款。",
        },
        {
          id: "s03",
          title: "将水电燃气、物业、网费与维修责任全部写入补充条款",
          tip: "明确单价来源（电网/水务原始账单）、自然老化家电（空调/洗衣机/热水器）由出租方承担维修及响应时限。",
        },
        {
          id: "s04",
          title: "明确押金退还条件、天数与正常折旧免扣范围",
          tip: "写明退租交接清点后 3–7 个工作日内原路退还押金，墙面正常生活痕迹与家电自然损耗不得作为克扣理由。",
        },
        {
          id: "s05",
          title: "写清提前解约与转租条款（止损上限）",
          tip: "约定可自行寻找符合条件的新租客转租且不得无理拒绝，写明违约金上限（通常不超过 1 个月租金）避免滚雪球。",
        },
        {
          id: "s06",
          title: "与室友提前对齐电费分摊口径（含公区与阶梯规则）",
          tip: "入住第一天就敲定按综合均价法还是阶梯配额注水法分摊，拉群固定抄表日期与电表照片留档，避免夏季开空调扯皮。",
        },
        {
          id: "s07",
          title: "约定公共区域卫生值日、安静时段与访客留宿边界",
          tip: "明确 23:00 后语音/外放静音、厨具洗完不过夜、带异性或朋友过夜需提前在群内告知。",
        },
        {
          id: "s08",
          title: "确认卧室独立门锁与不破墙隐私防线",
          tip: "合租入住即确认卧室反锁有效；如需换锁芯保留原锁芯与钥匙以便退租复原，或自备便携阻门器。",
        },
        {
          id: "s09",
          title: "确认所有费用均转入合同载明收款账户并留存凭证",
          tip: "拒绝向个人私账或陌生微信号转现金押金，转账备注写清房号、租期与押金字样。",
        },
        {
          id: "s10",
          title: "收齐双方签字盖章合同原件与交接清单附件",
          tip: "纸质合同当场拍全页高清扫描件存云盘，电子合同下载带有效数字签章的完整 PDF 留底。",
        },
      ],
    },
    handover: {
      title: "3. 入住与退租交接（10 项）",
      items: [
        {
          id: "h01",
          title: "入住当日拍一镜到底带时间水印全景视频",
          tip: "进门按客厅 -> 厨卫 -> 卧室顺序慢速拍完墙面、地板、门窗、家电外观与已有划痕破损，发在租赁群里双方确认。",
        },
        {
          id: "h02",
          title: "特写拍摄水表、电表、卧室分表与燃气表底数",
          tip: "照片同时拍清表号与整数/小数位读数，将底数手写签字在交接清单上，杜绝上一任租客欠费转嫁。",
        },
        {
          id: "h03",
          title: "逐台开机测试空调、洗衣机、冰箱、热水器与抽油烟机",
          tip: "空调测制冷与制热出风、洗衣机空转看脱水异响与排水渗漏，有问题当场记录待修日期。",
        },
        {
          id: "h04",
          title: "清点钥匙、门禁卡、燃气卡与遥控器数量",
          tip: "逐件拍照建档，记录空调/电视遥控器电池仓与卡面编号，退租时按单原数归还。",
        },
        {
          id: "h05",
          title: "检查下水密封与自购可带走防臭件",
          tip: "试排卫生间与厨房下水，入住首日补齐地漏防臭芯和洗手盆硅胶密封圈，留好旧件退租可换回。",
        },
        {
          id: "h06",
          title: "退租前 30 天按合同书面通知并确认交接时间",
          tip: "通过微信文字或邮件明确退租日期，避免因未提前通知被顺延扣租。",
        },
        {
          id: "h07",
          title: "退租前按污渍化学清单完成无损清洁还原",
          tip: "水垢用柠檬酸、重油用碱液、残胶用热风揭除、墙面黑印用白橡皮轻擦，避免因轻度脏污被高额扣保洁费。",
        },
        {
          id: "h08",
          title: "拆除并带走全部不破墙自购件（悬臂、遮光帘、门缝条等）",
          tip: "复原原装显示器底座或原有锁芯，撕除无痕挂钩时用吹风机热风软化避免扯掉墙皮。",
        },
        {
          id: "h09",
          title: "退租现场二次拍齐水电燃气末次表底与空房全景视频",
          tip: "与房东/管家共同抄录末次读数，当场算清尾期水电费差额并截屏留存结清记录。",
        },
        {
          id: "h10",
          title: "签署书面退租结算单，注明房屋验收无损与押金退还时限",
          tip: "确认双方签字后再移交全部钥匙门禁卡，结算单写清退还金额、收款账号与最晚到账日期。",
        },
      ],
    },
  };

  const checkState = {
    scene: "viewing",
    checked: {},
  };

  function loadChecklistStorage() {
    try {
      const raw = localStorage.getItem(CHECKLIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          checkState.checked = parsed;
        }
      }
    } catch (_err) {
      checkState.checked = {};
    }
  }

  function saveChecklistStorage() {
    try {
      localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checkState.checked));
    } catch (_err) {
      // ignore storage errors
    }
  }

  function renderChecklist() {
    const scene = CHECKLIST_SCENES[checkState.scene];
    const total = scene.items.length;
    let doneCount = 0;
    scene.items.forEach(function (it) {
      if (checkState.checked[it.id]) doneCount += 1;
    });
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

    document.getElementById("checkSceneTitle").textContent = scene.title;
    document.getElementById("checkProgressText").textContent =
      `已完成 ${doneCount} / ${total} 项（${pct}%）`;
    const fill = document.getElementById("checkProgressFill");
    fill.style.width = pct + "%";
    fill.classList.toggle("complete", doneCount === total && total > 0);

    const listEl = document.getElementById("checklistContainer");
    listEl.innerHTML = scene.items
      .map(function (it, idx) {
        const done = Boolean(checkState.checked[it.id]);
        const num = String(idx + 1).padStart(2, "0");
        return (
          `<li class="checklist-row ${done ? "done" : ""}" data-cid="${it.id}">` +
          `<input type="checkbox" ${done ? "checked" : ""} aria-label="${escapeHtml(it.title)}" />` +
          `<span class="checklist-idx">${num}</span>` +
          `<div>` +
          `<div class="checklist-title">${escapeHtml(it.title)}</div>` +
          `<div class="checklist-tip">${escapeHtml(it.tip)}</div>` +
          `</div>` +
          `</li>`
        );
      })
      .join("");

    listEl.querySelectorAll(".checklist-row").forEach(function (row) {
      const cid = row.getAttribute("data-cid");
      const cb = row.querySelector('input[type="checkbox"]');
      row.addEventListener("click", function (ev) {
        if (ev.target !== cb) {
          cb.checked = !cb.checked;
        }
        checkState.checked[cid] = cb.checked;
        saveChecklistStorage();
        renderChecklist();
      });
    });
  }

  function buildChecklistCopyText() {
    const scene = CHECKLIST_SCENES[checkState.scene];
    const doneCount = scene.items.filter(function (it) {
      return Boolean(checkState.checked[it.id]);
    }).length;
    const lines = [
      `【${scene.title}】进度：${doneCount}/${scene.items.length}`,
    ];
    scene.items.forEach(function (it, idx) {
      const mark = checkState.checked[it.id] ? "[x]" : "[ ]";
      const num = String(idx + 1).padStart(2, "0");
      lines.push(`${mark} ${num}. ${it.title} —— ${it.tip}`);
    });
    return lines.join("\n");
  }

  function initChecklist() {
    loadChecklistStorage();

    document.querySelectorAll("#checkSceneBtns .btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        checkState.scene = btn.getAttribute("data-scene");
        document.querySelectorAll("#checkSceneBtns .btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderChecklist();
      });
    });

    document.getElementById("copyCheckBtn").addEventListener("click", function (e) {
      copyText(buildChecklistCopyText(), e.currentTarget, "已复制当前场景清单");
    });

    document.getElementById("printCheckBtn").addEventListener("click", function () {
      window.print();
    });

    document.getElementById("clearCheckBtn").addEventListener("click", function () {
      const scene = CHECKLIST_SCENES[checkState.scene];
      scene.items.forEach(function (it) {
        delete checkState.checked[it.id];
      });
      saveChecklistStorage();
      renderChecklist();
    });

    renderChecklist();
  }

  /* ---------------- Boot ---------------- */

  document.addEventListener("DOMContentLoaded", function () {
    initTheme();
    initTabs();
    initErgo();
    initSplit();
    initBreaker();
    initSafety();
    initChecklist();
  });
})();
