#!/usr/bin/env node
"use strict";

const assert = require("assert");
const Core = require("./calc_core.js");

function approx(a, b, eps) {
  assert.ok(Math.abs(a - b) <= (eps || 1e-6), `${a} !~ ${b}`);
}

// Ergonomics must match calc/04.py (170cm / 75cm desk / 60cm depth).
const stand = Core.calcErgo({
  height: 170,
  deskH: 75,
  deskD: 60,
  wallGap: 0,
  includeKb: false,
  display: "27",
  mount: "stand",
});
approx(stand.idealDesk, 67.0, 0.05);
approx(stand.eyeDist, 40.0, 0.05);
approx(stand.hfov, 73.5, 0.2);
approx(stand.disp.recMin, 57.4, 0.05);
approx(stand.disp.recMax, 82.1, 0.05);

const arm = Core.calcErgo({
  height: 170,
  deskH: 75,
  deskD: 60,
  wallGap: 0,
  includeKb: false,
  display: "27",
  mount: "arm",
});
approx(arm.eyeDist, 57.0, 0.05);

const armGap = Core.calcErgo({
  height: 170,
  deskH: 75,
  deskD: 60,
  wallGap: 5,
  includeKb: false,
  display: "27",
  mount: "arm",
});
approx(armGap.eyeDist, 62.0, 0.05);

// Electricity bill / marginal quota must match calc/03.py demo.
const tiers = Core.buildTiers({
  mode: "tiered",
  t1Limit: 240,
  t2Limit: 400,
  r1: 0.5,
  r2: 0.55,
  r3: 0.8,
});
const bill = Core.calcTieredTotalBill(520, tiers);
approx(bill.totalCost, 304.0, 1e-6);

const active = [
  { id: "A", name: "A" },
  { id: "B", name: "B" },
  { id: "C", name: "C" },
];
const eff = { A: 300, B: 130, C: 90 };
const marg = Core.allocateTieredMarginal(active, eff, tiers);
approx(marg.costs.A, 191.0, 1e-6);
approx(marg.costs.B, 67.5, 1e-6);
approx(marg.costs.C, 45.5, 1e-6);

const rounded = Core.roundConservingCents([101.333333, 101.333333, 101.333333], 304);
approx(
  rounded.reduce(function (a, b) {
    return a + b;
  }, 0),
  304,
  1e-9
);
assert.strictEqual(rounded.every(function (v) {
  return Math.round(v * 100) === v * 100;
}), true);

// Pulse meter expected timing for 1600 imp/kWh @ 1000W / 10 pulses = 22.5s
const pulse = Core.calcPulseMeter(1600, 1000, 22.5, 10, 220);
approx(pulse.expectedSec, 22.5, 1e-6);
approx(pulse.meterWatts, 1000, 1e-6);
approx(pulse.errorPct, 0, 1e-6);

// Cleaning mix danger pair
const mix = Core.checkCleaningMix("bleach", "hcl");
assert.strictEqual(mix.level, "danger");

// Annual residential bill matches calc/08.py
approx(Core.calcAnnualResidentialBill(3000), 1590, 1e-6);

// Winter-solstice Beijing shadow ratio sanity (calc/01.py)
const sun = Core.calcSunlightShading(40.0, 90.0, 50.0, 10);
approx(sun.wsAlt, 26.56, 0.05);

// CO2 sealed bedroom rises above 1000 ppm
const air = Core.calcCo2AndDewPoint(12, 2.7, 1, 0.15, 26, 75);
assert.ok(air.cSteady > 1000);
assert.ok(air.minTo1000 != null && air.minTo1000 > 0);

console.log("OK workbench/test_calc_core.js");
