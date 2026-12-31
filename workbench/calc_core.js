(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.PLGCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* =====================================================================
   * 01. Narrow-Desk Ergonomics (strictly aligned with calc/04.py)
   * ===================================================================== */

  function monitorGeometry(diagInch, aspectW, aspectH) {
    const aw = aspectW || 16;
    const ah = aspectH || 9;
    const diagCm = diagInch * 2.54;
    const hyp = Math.hypot(aw, ah);
    const width = (diagCm * aw) / hyp;
    const height = (diagCm * ah) / hyp;
    const distMin = width / 2 / Math.tan(((55 / 2) * Math.PI) / 180);
    const distMax = width / 2 / Math.tan(((40 / 2) * Math.PI) / 180);
    return { width, height, distMin, distMax };
  }

  const m24 = monitorGeometry(24);
  const m27 = monitorGeometry(27);
  const m32 = monitorGeometry(32);
  const m14 = monitorGeometry(14);

  const ERGO_DISPLAYS = {
    "24": {
      label: "24 寸显示器",
      shortLabel: "24 寸屏",
      width: Number(m24.width.toFixed(1)),
      height: Number(m24.height.toFixed(1)),
      recMin: Number(m24.distMin.toFixed(1)),
      recMax: Number(m24.distMax.toFixed(1)),
      isLaptop: false,
    },
    "27": {
      label: "27 寸显示器",
      shortLabel: "27 寸屏",
      width: Number(m27.width.toFixed(1)),
      height: Number(m27.height.toFixed(1)),
      recMin: Number(m27.distMin.toFixed(1)),
      recMax: Number(m27.distMax.toFixed(1)),
      isLaptop: false,
    },
    "32": {
      label: "32 寸显示器",
      shortLabel: "32 寸屏",
      width: Number(m32.width.toFixed(1)),
      height: Number(m32.height.toFixed(1)),
      recMin: Number(m32.distMin.toFixed(1)),
      recMax: Number(m32.distMax.toFixed(1)),
      isLaptop: false,
    },
    laptop: {
      label: "笔记本独用（14 寸）",
      shortLabel: "14 寸本",
      width: Number(m14.width.toFixed(1)),
      height: Number(m14.height.toFixed(1)),
      recMin: 45,
      recMax: 60,
      isLaptop: true,
    },
  };

  function calcErgo(st) {
    // Matches calc/04.py exactly:
    // ideal_seat = 0.25*H + 2.0
    // elbow_above_seat = 0.25*(0.53*H)
    // ideal_desk = ideal_seat + elbow_above_seat = 0.3825*H + 2.0
    // eye_from_wall = deskD + wallGap + 5 cm upright offset behind front edge
    // stand_offset = 25 cm from rear edge, arm_offset = 8 cm from rear edge
    const H = Number(st.height);
    const deskH = Number(st.deskH);
    const deskD = Number(st.deskD);
    const wallGap = Math.max(0, Number(st.wallGap || 0));
    const includeKb = Boolean(st.includeKb);

    const poplitealBare = 0.25 * H;
    const idealSeat = poplitealBare + 2.0;
    const elbowAboveSeat = 0.25 * (0.53 * H);
    const idealDesk = idealSeat + elbowAboveSeat;

    const effectiveDeskH = deskH + (includeKb ? 2.0 : 0.0);
    const footrestSurface = Math.max(0, deskH - idealDesk);
    const footrestWithKb = Math.max(0, deskH + 2.0 - idealDesk);
    const footrest = includeKb ? footrestWithKb : footrestSurface;
    const needFootrest = footrest > 1.0;

    const chairSeatH =
      effectiveDeskH > idealDesk
        ? Math.max(idealSeat, effectiveDeskH - elbowAboveSeat)
        : idealSeat;
    const eyeAboveSeat = 0.44 * H;
    const eyeH = chairSeatH + eyeAboveSeat;

    const disp = ERGO_DISPLAYS[st.display] || ERGO_DISPLAYS["27"];
    // Stand pushes panel 25 cm forward from desk back; C-clamp VESA arm keeps it at 8 cm.
    // Pulling the desk off the wall lets the arm fold back behind the rear edge (effective screen offset reduced by wallGap, floored at 0 cm).
    const baseMountDepth = st.mount === "arm" ? 8 : 25;
    const effectiveScreenFromBack =
      st.mount === "arm" ? Math.max(0, baseMountDepth - wallGap) : baseMountDepth;
    const eyeOffsetBehindFront = 5;
    const eyeDist = Math.max(25, deskD + eyeOffsetBehindFront - effectiveScreenFromBack);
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
      effectiveDeskH,
      needFootrest,
      footrest,
      footrestSurface,
      footrestWithKb,
      chairSeatH,
      eyeH,
      disp,
      wallGap,
      mountDepth: baseMountDepth,
      effectiveScreenFromBack,
      eyeDist,
      hfov,
      distStatus,
      distText,
    };
  }

  /* =====================================================================
   * 02A. Shared Electricity Split & Cent-Conserving Rounding (calc/03.py)
   * ===================================================================== */

  const CITY_TARIFF_PRESETS = {
    default: {
      label: "通用示例（0–240 / 241–400）",
      t1Limit: 240,
      t2Limit: 400,
      r1: 0.5,
      r2: 0.55,
      r3: 0.8,
      note: "对应 LIVE-03 / calc/03.py 基准口径",
    },
    beijing: {
      label: "北京（月均 240 / 400）",
      t1Limit: 240,
      t2Limit: 400,
      r1: 0.4883,
      r2: 0.5383,
      r3: 0.7883,
      note: "国网北京民电三档（按年 2880 / 4800 折月）",
    },
    shanghai: {
      label: "上海（年折月 260 / 400）",
      t1Limit: 260,
      t2Limit: 400,
      r1: 0.617,
      r2: 0.667,
      r3: 0.917,
      note: "按年 3120 / 4800 折月（未分峰谷）",
    },
    guangdong_summer: {
      label: "广深夏季 5–10月（260 / 600）",
      t1Limit: 260,
      t2Limit: 600,
      r1: 0.66,
      r2: 0.71,
      r3: 0.96,
      note: "南网广深夏季按月分档参考价",
    },
    guangdong_winter: {
      label: "广深非夏季 11–4月（200 / 400）",
      t1Limit: 200,
      t2Limit: 400,
      r1: 0.66,
      r2: 0.71,
      r3: 0.96,
      note: "南网广深非夏季按月分档参考价",
    },
    hangzhou: {
      label: "杭州（年折月 230 / 400）",
      t1Limit: 230,
      t2Limit: 400,
      r1: 0.538,
      r2: 0.588,
      r3: 0.838,
      note: "按年 2760 / 4800 折月（未分峰谷）",
    },
    chengdu: {
      label: "成都（月 180 / 280）",
      t1Limit: 180,
      t2Limit: 280,
      r1: 0.5224,
      r2: 0.6224,
      r3: 0.8224,
      note: "四川电网月阶梯参考价（丰枯期略有浮动）",
    },
  };

  function buildTiers(opts) {
    if (opts.mode === "flat") {
      return [
        {
          name: "固定 / 商电",
          width: Infinity,
          rate: Math.max(0, Number(opts.rFlat) || 0),
        },
      ];
    }
    const t1Limit = Math.max(1, Number(opts.t1Limit) || 240);
    const t2Limit = Math.max(t1Limit + 1, Number(opts.t2Limit) || 400);
    return [
      {
        name: `一档（0–${t1Limit}）`,
        width: t1Limit,
        rate: Math.max(0, Number(opts.r1) || 0),
      },
      {
        name: `二档（${t1Limit + 1}–${t2Limit}）`,
        width: t2Limit - t1Limit,
        rate: Math.max(0, Number(opts.r2) || 0),
      },
      {
        name: `三档（${t2Limit}+）`,
        width: Infinity,
        rate: Math.max(0, Number(opts.r3) || 0),
      },
    ];
  }

  function calcTieredTotalBill(totalKwh, tiers) {
    let rem = Math.max(0, Number(totalKwh) || 0);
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

  function roundConservingCents(amounts, exactTotal) {
    // Largest Remainder Method so per-roommate rounded bills sum exactly to total (0.01 CNY).
    if (!amounts || amounts.length === 0) return [];
    const targetCents = Math.round(
      (exactTotal !== undefined
        ? exactTotal
        : amounts.reduce(function (a, b) {
            return a + b;
          }, 0)) * 100
    );
    const items = amounts.map(function (v, idx) {
      const scaled = v * 100;
      const fl = Math.floor(scaled + 1e-9);
      return { idx, fl, rem: scaled - fl };
    });
    let diff =
      targetCents -
      items.reduce(function (acc, it) {
        return acc + it.fl;
      }, 0);
    const sorted = items.slice().sort(function (a, b) {
      return diff >= 0 ? b.rem - a.rem || a.idx - b.idx : a.rem - b.rem || a.idx - b.idx;
    });
    const step = diff >= 0 ? 1 : -1;
    let remaining = Math.abs(diff);
    for (let i = 0; i < remaining && i < sorted.length; i++) {
      sorted[i].fl += step;
    }
    const out = new Array(amounts.length);
    items.forEach(function (it) {
      out[it.idx] = it.fl / 100;
    });
    return out;
  }

  /* =====================================================================
   * 02B & 02C. Circuit Breaker & 10-Pulse Meter Calibration (calc/08.py)
   * ===================================================================== */

  function calcBreakerStatus(loadWatts, ratedAmps, isStrip) {
    const amps = loadWatts / 220;
    const ratio = amps / ratedAmps;
    if (isStrip) {
      const ratedW = ratedAmps * 220; // 2200W @ 220V (2500W @ 250V nominal)
      if (loadWatts > ratedW) {
        return {
          amps,
          ratio,
          cls: "danger",
          text: "排插严重过载（有熔化起火风险）",
        };
      }
      if (ratio > 0.85) {
        return { amps, ratio, cls: "warn", text: "逼近 10A 排插上限" };
      }
      return { amps, ratio, cls: "safe", text: "安全运行" };
    }
    if (ratio >= 1.45) {
      return {
        amps,
        ratio,
        cls: "danger",
        text: "热脱扣必跳闸区（>=1.45×，<1h 断电）",
      };
    }
    if (ratio > 1.13) {
      return {
        amps,
        ratio,
        cls: "danger",
        text: "过载跳闸区（1.13–1.45×，持续运行将跳闸）",
      };
    }
    if (ratio > 1.0) {
      return {
        amps,
        ratio,
        cls: "warn",
        text: "边缘过载区（1.00–1.13×，空开至少 1h 不跳但线缆发热）",
      };
    }
    return { amps, ratio, cls: "safe", text: "安全运行" };
  }

  function calcPulseMeter(cImp, ratedWatts, elapsedSec, pulseCount, measuredVoltage) {
    const pulses = Math.max(1, Number(pulseCount) || 10);
    const v = Number(measuredVoltage) || 220;
    // Resistive load scales with (V / 220)^2
    const expectedWatts = ratedWatts * Math.pow(v / 220, 2);
    const expectedKw = expectedWatts / 1000;
    const expectedSec = (pulses / (cImp * expectedKw)) * 3600;
    if (!elapsedSec || elapsedSec <= 0) {
      return {
        expectedWatts,
        expectedSec,
        meterWatts: null,
        errorPct: null,
        verdict: "idle",
        verdictText: "待测：点击开始或手动输入耗时",
      };
    }
    const meterKw = (3600 * pulses) / (cImp * elapsedSec);
    const meterWatts = meterKw * 1000;
    const errorPct = ((meterWatts - expectedWatts) / expectedWatts) * 100;
    let verdict = "safe";
    let verdictText = "在正常误差范围内（含 2 级表 ±2% 及电压小幅波动）";
    if (errorPct > 10) {
      verdict = "danger";
      verdictText = `明显偏快（+${errorPct.toFixed(1)}%），建议录屏复测并核查电表资质与电压`;
    } else if (errorPct > 5) {
      verdict = "warn";
      verdictText = `略偏高（+${errorPct.toFixed(1)}%），先核对电表实时电压与是否漏拔隐藏待机电器`;
    } else if (errorPct < -8) {
      verdict = "warn";
      verdictText = `读数偏低（${errorPct.toFixed(1)}%），确认电器是否处于保温低功率档或铭牌虚标`;
    }
    return {
      expectedWatts,
      expectedSec,
      meterWatts,
      errorPct,
      verdict,
      verdictText,
    };
  }

  /* =====================================================================
   * 03. Cleaning Agent Mix Safety Matrix (aligned with calc/10.py)
   * ===================================================================== */

  const MIX_AGENTS = [
    { id: "bleach", name: "84 消毒液 / 含氯除霉啫喱", chem: "次氯酸钠 NaClO（强碱氧化）" },
    { id: "hcl", name: "盐酸洁厕灵", chem: "稀盐酸 HCl（强酸）" },
    { id: "citric", name: "柠檬酸 / 白醋", chem: "有机弱酸（除水垢）" },
    { id: "percarbonate", name: "过碳酸钠 / 爆炸盐", chem: "活氧弱碱（彩漂去黄）" },
    { id: "drain", name: "强碱管道疏通剂", chem: "氢氧化钠 NaOH / 铝粉（强放热）" },
    { id: "ammonia", name: "氨水 / 含氨玻璃水", chem: "NH3·H2O（弱碱）" },
    { id: "alcohol", name: "75% 医用酒精", chem: "乙醇 C2H5OH（易燃）" },
    { id: "dishsoap", name: "中性洗洁精", chem: "表面活性剂（pH≈7）" },
  ];

  function checkCleaningMix(aId, bId) {
    if (aId === bId) {
      return {
        level: "safe",
        title: "同一种药剂（按说明书单用即可）",
        detail: "请按推荐浓度稀释、保持通风并佩戴手套，勿随意加大原液浓度或加热含氯药剂。",
      };
    }
    const pair = [aId, bId].sort().join("+");
    const RULES = {
      "bleach+hcl": {
        level: "danger",
        title: "致命剧毒：瞬间释放高浓度氯气（Cl₂）",
        detail:
          "发生 NaClO + 2 HCl -> NaCl + H2O + Cl2↑。按 calc/10.py 核算，在 10 m³ 密闭出租屋卫生间仅 50 mL 5% 84 遇足量洁厕灵即可释放约 81 ppm 氯气，达到 NIOSH IDLH 立即危及生命线（10 ppm）的 8.1 倍。前后分开使用时务必大量清水彻底冲净并排风。",
      },
      "bleach+citric": {
        level: "danger",
        title: "高危产毒：释放剧毒氯气（Cl₂）",
        detail:
          "任何酸（包括柠檬酸与白醋）把次氯酸钠溶液 pH 拉低后都会迅速分解逸出氯气，严禁同时用于花洒除垢与硅胶除霉。",
      },
      "ammonia+bleach": {
        level: "danger",
        title: "高危产毒：生成氯胺（NH₂Cl / NHCl₂）有毒气体",
        detail:
          "次氯酸钠与氨水/尿垢氨气反应生成强刺激性氯胺气体，会严重灼伤呼吸道与肺部，严禁混用。",
      },
      "alcohol+bleach": {
        level: "danger",
        title: "高危反应：生成氯仿（三氯甲烷）等有害卤代物",
        detail:
          "次氯酸钠与乙醇发生卤仿反应产生有毒挥发性氯仿与氯乙烷，且放热失效；消毒切忌「84 + 酒精」叠加。",
      },
      "bleach+percarbonate": {
        level: "danger",
        title: "禁止混用：剧烈放热产氧、失效并有喷溅风险",
        detail:
          "氯漂（NaClO）与氧漂（H2O2 体系）互相氧化还原，释放大量氧气泡与热量，密闭瓶内会胀爆且双双失效。",
      },
      "bleach+drain": {
        level: "danger",
        title: "严禁混用：强放热喷溅 + 产生刺激性氯雾",
        detail:
          "强碱疏通剂遇水本身会沸腾放热，叠加含氯药剂易导致高温碱液与氯气一起喷溅灼伤皮肤和眼睛。",
      },
      "drain+hcl": {
        level: "danger",
        title: "严禁混用：强酸强碱剧烈中和暴沸喷溅",
        detail:
          "NaOH 与 HCl 瞬间释放大量中和热，可能烫变形老旧 PVC 下水管并把腐蚀性液体喷出地漏。",
      },
      "citric+drain": {
        level: "danger",
        title: "禁止混用：酸碱中和放热且互相失效",
        detail: "强碱疏通剂遇酸会剧烈放热冒沫并失去溶油疏通能力，严禁倒入同一管道。",
      },
      "drain+percarbonate": {
        level: "warn",
        title: "不建议混用：强放热与剧烈起泡易溢管",
        detail: "过碳酸钠在强碱高温下迅速分解产氧，可能引发管道喷沫溢出，请分开使用。",
      },
      "citric+percarbonate": {
        level: "warn",
        title: "酸碱中和失效（勿同桶混用）",
        detail: "过碳酸钠靠弱碱环境释放活氧，混入柠檬酸会被中和产气导致去渍能力大幅下降。",
      },
      "ammonia+hcl": {
        level: "warn",
        title: "酸碱中和产白烟（氯化铵气溶胶）并失效",
        detail: "释放刺鼻烟雾且清洁力抵消，应分开使用。",
      },
      "alcohol+drain": {
        level: "danger",
        title: "易燃与喷溅风险：严禁混用",
        detail: "疏通剂剧烈放热会加速 75% 酒精挥发，在密闭厨卫形成燃爆蒸汽云。",
      },
    };
    if (RULES[pair]) return RULES[pair];
    if (aId === "bleach" || bId === "bleach") {
      return {
        level: "warn",
        title: "不建议混用：84 / 含氯药剂原则上只与清水稀释单用",
        detail:
          "哪怕与中性洗洁精混用，也容易因部分产品含酸性助剂或香精引发刺激气味并降低杀菌力；坚持「先冲净再换剂」。",
      };
    }
    if (aId === "drain" || bId === "drain") {
      return {
        level: "warn",
        title: "不建议混用：强碱管道疏通剂只用冷水单独冲泡",
        detail: "切勿叠加其他清洁剂或开水，以免暴沸喷溅和烫坏塑料下水软管。",
      };
    }
    return {
      level: "safe",
      title: "无剧毒化学禁忌（但仍建议分步使用效果更好）",
      detail:
        "两者无剧毒产气反应，但油污/水垢/消毒分步先冲净再上一步，清洁效率更高且不伤材质。",
    };
  }

  /* =====================================================================
   * 04A. Apartment Cost Comparison & Sublet Break-even (calc/02, 08.py)
   * ===================================================================== */

  function calcAnnualResidentialBill(annualKwh) {
    // Matches calc/08.py default residential annual tiers
    const k1 = Math.min(annualKwh, 2400);
    const k2 = Math.min(Math.max(annualKwh - 2400, 0), 4200 - 2400);
    const k3 = Math.max(annualKwh - 4200, 0);
    return k1 * 0.52 + k2 * 0.57 + k3 * 0.82;
  }

  function calcApartmentAnnualCost(apt) {
    const rent = Math.max(0, Number(apt.rent) || 0);
    const annualKwh = Math.max(0, Number(apt.annualKwh) || 0);
    const elecAnnual =
      apt.elecType === "residential"
        ? calcAnnualResidentialBill(annualKwh)
        : annualKwh * Math.max(0, Number(apt.elecRate) || 1.2);
    const fixedMonthlyExtras = Math.max(0, Number(apt.monthlyExtra) || 0);
    const agentFee = Math.max(0, Number(apt.agentFee) || 0);
    const serviceFeeRate = Math.max(0, Number(apt.serviceFeeRate) || 0) / 100;
    const serviceFeeAnnual = rent * serviceFeeRate * 12;
    const totalAnnual =
      rent * 12 + elecAnnual + fixedMonthlyExtras * 12 + agentFee + serviceFeeAnnual;
    return {
      elecAnnual,
      elecMonthly: elecAnnual / 12,
      serviceFeeAnnual,
      totalAnnual,
      effectiveMonthly: totalAnnual / 12,
    };
  }

  function calcSubletBreakEven(rent, penaltyMonths, transferFee, subsidyPerMonth, remainMonths, vacantDays) {
    const penalty = rent * penaltyMonths;
    const dailyRent = rent / 30;
    const subletCost = vacantDays * dailyRent + remainMonths * subsidyPerMonth + transferFee;
    const maxVacantDays = (penalty - transferFee - remainMonths * subsidyPerMonth) / dailyRent;
    return {
      penalty,
      dailyRent,
      subletCost,
      maxVacantDays,
      recommend: subletCost < penalty ? "sublet" : "break",
      savings: Math.abs(penalty - subletCost),
    };
  }

  /* =====================================================================
   * 04B. Winter-Solstice Sunlight & Floor Shading (calc/01.py)
   * ===================================================================== */

  const SUNLIGHT_CITIES = [
    { id: "beijing", name: "北京", lat: 40.0 },
    { id: "shanghai", name: "上海", lat: 31.0 },
    { id: "hangzhou", name: "杭州", lat: 30.3 },
    { id: "chengdu", name: "成都", lat: 30.7 },
    { id: "guangzhou", name: "广州", lat: 23.0 },
    { id: "shenzhen", name: "深圳", lat: 22.5 },
  ];

  function calcSunlightShading(latDeg, southHeightM, spacingM, targetFloor) {
    const FLOOR_H = 3.0;
    const SILL_OFFSET = 0.9;
    const wsAlt = 90.0 - Math.abs(latDeg - -23.44);
    const eqAlt = 90.0 - Math.abs(latDeg - 0.0);
    const wsRatio = 1.0 / Math.tan((wsAlt * Math.PI) / 180);
    const eqRatio = 1.0 / Math.tan((eqAlt * Math.PI) / 180);
    const wsShadowLen = southHeightM * wsRatio;
    const wsShadowTop = southHeightM - spacingM * Math.tan((wsAlt * Math.PI) / 180);
    const eqShadowTop = southHeightM - spacingM * Math.tan((eqAlt * Math.PI) / 180);

    const minSunnyFloor =
      wsShadowTop <= SILL_OFFSET
        ? 1
        : Math.ceil((wsShadowTop - SILL_OFFSET) / FLOOR_H) + 1;
    const targetSillH = (Math.max(1, targetFloor) - 1) * FLOOR_H + SILL_OFFSET;
    const wsSunny = targetSillH >= wsShadowTop;
    const eqSunny = targetSillH >= eqShadowTop;

    return {
      wsAlt,
      eqAlt,
      wsRatio,
      eqRatio,
      wsShadowLen,
      wsShadowTop: Math.max(0, wsShadowTop),
      eqShadowTop: Math.max(0, eqShadowTop),
      minSunnyFloor,
      targetSillH,
      wsSunny,
      eqSunny,
    };
  }

  /* =====================================================================
   * 04C. Bedroom CO2 Buildup & Magnus Dew Point (calc/07.py)
   * ===================================================================== */

  function calcCo2AndDewPoint(areaM2, ceilingM, people, ach, tempC, rhPct) {
    const volume = Math.max(8, areaM2 * (ceilingM || 2.7));
    const cOut = 420.0;
    const genLph = people * 19.0;
    const qM3h = ach * volume;
    const cSteady = cOut + ((genLph / 1000) * 1e6) / qM3h;

    function atHours(h) {
      const decay = Math.exp(-ach * h);
      return cSteady * (1 - decay) + cOut * decay;
    }

    let minTo1000 = null;
    if (cSteady > 1000) {
      const ratio = (cSteady - 1000) / (cSteady - cOut);
      minTo1000 = (-Math.log(ratio) / ach) * 60;
    }

    // Magnus dew point (Alduchov-Eskridge, matches calc/07.py)
    const a = 17.625;
    const b = 243.04;
    const rh = Math.min(100, Math.max(5, rhPct));
    const gamma = Math.log(rh / 100) + (a * tempC) / (b + tempC);
    const dewPoint = (b * gamma) / (a - gamma);
    const wallTemp = tempC - 5.0; // uninsulated exterior north wall drop ~5C
    const condensationRisk = wallTemp <= dewPoint;
    const moldRisk = rh >= 65;

    return {
      volume,
      c1h: atHours(1),
      c3h: atHours(3),
      c8h: atHours(8),
      cSteady,
      minTo1000,
      dewPoint,
      marginC: tempC - dewPoint,
      wallTemp,
      condensationRisk,
      moldRisk,
    };
  }

  return {
    ERGO_DISPLAYS,
    CITY_TARIFF_PRESETS,
    MIX_AGENTS,
    SUNLIGHT_CITIES,
    monitorGeometry,
    calcErgo,
    buildTiers,
    calcTieredTotalBill,
    allocateTieredMarginal,
    roundConservingCents,
    calcBreakerStatus,
    calcPulseMeter,
    checkCleaningMix,
    calcAnnualResidentialBill,
    calcApartmentAnnualCost,
    calcSubletBreakEven,
    calcSunlightShading,
    calcCo2AndDewPoint,
  };
});
