#!/usr/bin/env python3
"""LIVE-07 verification: indoor CO2 mass balance, purge decay, Magnus dew point, and humidifier TDS dust."""

from __future__ import annotations

import math


def co2_ppm(
    t_hours: float,
    volume_m3: float,
    ach: float,
    gen_l_per_h: float,
    c_out: float = 420.0,
    c_init: float = 420.0,
) -> float:
    """Single-zone well-mixed CO2 concentration C(t) in ppm."""
    q_m3_h = ach * volume_m3
    gen_m3_h = gen_l_per_h / 1000.0
    c_steady = c_out + (gen_m3_h * 1e6) / q_m3_h
    decay = math.exp(-ach * t_hours)
    return c_steady * (1.0 - decay) + c_init * decay


def time_to_threshold_hours(
    target_ppm: float,
    volume_m3: float,
    ach: float,
    gen_l_per_h: float,
    c_out: float = 420.0,
    c_init: float = 420.0,
) -> float | None:
    """Hours required for CO2 to reach target_ppm from c_init, or None if unreachable."""
    q_m3_h = ach * volume_m3
    gen_m3_h = gen_l_per_h / 1000.0
    c_steady = c_out + (gen_m3_h * 1e6) / q_m3_h
    if target_ppm >= c_steady:
        return None
    ratio = (c_steady - target_ppm) / (c_steady - c_init)
    return -math.log(ratio) / ach


def magnus_dew_point_c(temp_c: float, rh_pct: float) -> float:
    """Dew point temperature in Celsius via Alduchov-Eskridge Magnus coefficients."""
    a = 17.625
    b = 243.04
    gamma = math.log(rh_pct / 100.0) + (a * temp_c) / (b + temp_c)
    return (b * gamma) / (a - gamma)


def main() -> int:
    volume_m3 = 12.0 * 2.7  # 12 m^2 rental bedroom x 2.7 m ceiling = 32.4 m^3
    gen_1p = 19.0  # L/h per sedentary adult working at desk (~1.2 met)
    c_out = 420.0

    scenarios = [
        ("1p, sealed uPVC (ACH=0.15)", 0.15, gen_1p),
        ("1p, old closed (ACH=0.30)", 0.30, gen_1p),
        ("1p, 2cm gap    (ACH=1.00)", 1.00, gen_1p),
        ("2p, old closed (ACH=0.30)", 0.30, 2.0 * gen_1p),
    ]

    print(f"== 1. CO2 Buildup in 12 m^2 Bedroom (V = {volume_m3:.1f} m^3, C_out = {c_out:.0f} ppm, G = {gen_1p:.0f} L/h/person) ==")
    print(f"{'Scenario':<28} | {'1h':>6} | {'2h':>6} | {'3h':>6} | {'8h':>6} | {'Steady':>6} | {'t>1000ppm':>9}")
    print("-" * 86)
    for label, ach, gen in scenarios:
        c1 = co2_ppm(1.0, volume_m3, ach, gen, c_out, c_out)
        c2 = co2_ppm(2.0, volume_m3, ach, gen, c_out, c_out)
        c3 = co2_ppm(3.0, volume_m3, ach, gen, c_out, c_out)
        c8 = co2_ppm(8.0, volume_m3, ach, gen, c_out, c_out)
        c_inf = c_out + (gen / 1000.0 * 1e6) / (ach * volume_m3)
        t_1000 = time_to_threshold_hours(1000.0, volume_m3, ach, gen, c_out, c_out)
        t_str = f"{t_1000 * 60.0:5.0f} min" if t_1000 is not None else "never"
        print(
            f"{label:<28} | {c1:6.0f} | {c2:6.0f} | {c3:6.0f} | {c8:6.0f} | {c_inf:6.0f} | {t_str:>9}"
        )

    print("\n== 2. Cross-Ventilation Purge from C_0 = 2200 ppm (1 person present) ==")
    print(f"{'Purge ACH (h^-1)':<18} | {'2 min':>8} | {'5 min':>8} | {'10 min':>8} | {'15 min':>8}")
    print("-" * 62)
    for ach_purge in (6.0, 12.0, 15.0):
        vals = [
            co2_ppm(mins / 60.0, volume_m3, ach_purge, gen_1p, c_out, 2200.0)
            for mins in (2, 5, 10, 15)
        ]
        print(
            f"{ach_purge:>14.1f} h^-1 | {vals[0]:7.0f}  | {vals[1]:7.0f}  | {vals[2]:7.0f}  | {vals[3]:7.0f}"
        )

    print("\n== 3. Magnus Dew Point & Exterior Corner Condensation Check (Wall Drop = 5.0 C) ==")
    print(f"{'Condition':<26} | {'T_air':>6} | {'RH':>5} | {'T_dew':>7} | {'Margin':>7} | {'Wall -5C Status':<18}")
    print("-" * 86)
    cases = [
        ("Summer AC dry target", 26.0, 50.0),
        ("Mold acceleration line", 26.0, 65.0),
        ("Plum-rain humid room", 26.0, 75.0),
        ("South-wind severe damp", 26.0, 85.0),
        ("Winter dry heating", 22.0, 25.0),
        ("Winter humidified ideal", 22.0, 45.0),
    ]
    wall_drop = 5.0
    for name, temp, rh in cases:
        td = magnus_dew_point_c(temp, rh)
        margin = temp - td
        wall_t = temp - wall_drop
        status = "CONDENSATION" if wall_t <= td else "No condensation"
        print(
            f"{name:<26} | {temp:5.1f}C | {rh:4.0f}% | {td:6.2f}C | {margin:6.2f}C | {status:<18}"
        )

    print("\n== 4. Ultrasonic Humidifier Tap-Water Mineral Aerosol Load ==")
    # 3.0 L/day evaporation at various tap water TDS levels (1 mg/L = 1 ppm)
    daily_liters = 3.0
    for label, tds_mg_l in (("Purified RO water", 10), ("Soft tap water", 150), ("Hard northern tap", 350)):
        mass_mg = daily_liters * tds_mg_l
        print(f"  {label:<20} (TDS {tds_mg_l:3d} mg/L) x {daily_liters:.1f} L/day -> {mass_mg:6.0f} mg/day ({mass_mg / 1000.0:.2f} g/day)")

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
