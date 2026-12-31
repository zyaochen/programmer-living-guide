#!/usr/bin/env python3
"""LIVE-11 verification: oil-pan water steam expansion, 220V shock vs 30mA RCD, and CH4 LEL volume."""

from __future__ import annotations

import math

R_GAS_L_KPA = 8.314462618  # L*kPa / (mol*K)
P_ATM_KPA = 101.325
M_H2O = 18.015  # g/mol
WATER_DENSITY_20C_G_L = 998.2  # g/L


def steam_expansion_ratio(temp_c: float) -> float:
    """Ideal-gas expansion ratio of 1 L liquid water (20 C) vaporized at temp_c and 1 atm."""
    moles_per_l = WATER_DENSITY_20C_G_L / M_H2O
    v_steam_l = moles_per_l * R_GAS_L_KPA * (temp_c + 273.15) / P_ATM_KPA
    return v_steam_l


def shock_current_ma(voltage_v: float, body_ohm: float) -> float:
    """Ohm's law touch current in mA."""
    return (voltage_v / body_ohm) * 1000.0


def y_cap_leakage_ma(voltage_v: float, freq_hz: float, cap_nf_total: float) -> float:
    """Capacitive leakage current (mA) through EMI Y-capacitors when PE ground is missing."""
    # Symmetric Y-capacitors float chassis to V/2; parallel impedance is 1/(2*pi*f*C_total)
    v_float = voltage_v / 2.0
    c_farads = cap_nf_total * 1e-9
    xc_ohm = 1.0 / (2.0 * math.pi * freq_hz * c_farads)
    return (v_float / xc_ohm) * 1000.0


def methane_leak_time_min(room_m3: float, target_frac: float, flow_m3_per_h: float) -> tuple[float, float]:
    """Return (volume_L, time_minutes) to reach target_frac v/v in room_m3."""
    vol_m3 = room_m3 * target_frac
    vol_l = vol_m3 * 1000.0
    minutes = (vol_m3 / flow_m3_per_h) * 60.0
    return vol_l, minutes


def main() -> int:
    print("== 1. Liquid Water -> Steam Volume Expansion at 1 atm (Base: 20 C Water) ==")
    print(f"{'Steam Temp':>10} | {'Expansion Ratio':>16} | {'100 mL Water -> Steam':>22}")
    print("-" * 56)
    for t_c in (100.0, 200.0, 300.0, 350.0):
        ratio = steam_expansion_ratio(t_c)
        print(f"{t_c:8.0f} C | {ratio:14.0f} x | {0.1 * ratio:19.1f} L")
    print("  Note: Real saturated steam at 100 C is ~1670x (vs 20 C water) / ~1603x (vs 100 C water).")

    print("\n== 2. 220V AC (50 Hz) Shock Current vs GB/T 13870.1 & 30 mA RCD ==")
    print(f"{'Scenario':<32} | {'R_body':>8} | {'Current':>9} | {'Physiological Zone / RCD'}")
    print("-" * 88)
    scenarios = [
        ("Dry skin, rubber-soled shoes", 2500.0, "AC-4 (>50mA), RCD 30mA trips <0.1s"),
        ("Standard reference (GB/T 13870)", 1000.0, "AC-4 high fibrillation risk; RCD <=0.04s"),
        ("Wet kitchen / sweaty hands", 750.0, "AC-4 severe; RCD trips <=0.04s"),
        ("Barefoot wet bathroom", 500.0, "AC-4 extreme; RCD mandatory"),
    ]
    for label, r_ohm, note in scenarios:
        i_ma = shock_current_ma(220.0, r_ohm)
        print(f"{label:<32} | {r_ohm:6.0f} O | {i_ma:7.1f}mA | {note}")

    i_laptop = y_cap_leakage_ma(220.0, 50.0, 4.4)
    i_desktop = y_cap_leakage_ma(220.0, 50.0, 15.0)
    print(
        f"  Ungrounded Y-cap tingle (chassis ~110V): laptop(4.4nF)={i_laptop:.2f}mA, "
        f"desktop(15nF)={i_desktop:.2f}mA (perception ~0.5mA; below 30mA RCD)"
    )

    print("\n== 3. Methane (CH4) Explosive Range in 15 m3 Kitchen (Burner Leak = 0.42 m3/h) ==")
    room_m3 = 15.0
    flow_m3_h = 0.42  # ~4.1 kW domestic burner at LHV 35.5 MJ/m3
    print(f"{'Threshold':<24} | {'Conc':>6} | {'CH4 Vol':>8} | {'Uniform Mix':>12} | {'Top-30% Pocket':>14}")
    print("-" * 76)
    for label, frac in (
        ("LEL (Lower Explosive)", 0.05),
        ("Stoichiometric peak", 0.095),
        ("UEL (Upper Explosive)", 0.15),
    ):
        vol_l, mins = methane_leak_time_min(room_m3, frac, flow_m3_h)
        _, pocket_mins = methane_leak_time_min(room_m3 * 0.30, frac, flow_m3_h)
        print(
            f"{label:<24} | {frac * 100:5.1f}% | {vol_l:6.0f} L | "
            f"{mins:9.1f}min | {pocket_mins:11.1f}min"
        )

    return 0



def _cli(argv: list[str] | None = None) -> int:
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--list-params",
        action="store_true",
        help="print module docstring and exit",
    )
    args = parser.parse_args(argv)
    if args.list_params:
        print((__doc__ or "").strip())
        return 0
    return int(main() or 0)


if __name__ == "__main__":
    raise SystemExit(_cli())
