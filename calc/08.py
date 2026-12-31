#!/usr/bin/env python3
"""LIVE-08 verification: residential vs commercial electricity bills, breaker overload, and meter pulse check."""

from __future__ import annotations


def residential_tiered_bill(
    annual_kwh: float,
    tier1_limit: float = 2400.0,
    tier2_limit: float = 4200.0,
    p1: float = 0.52,
    p2: float = 0.57,
    p3: float = 0.82,
) -> float:
    """Illustrative Chinese residential 3-tier annual electricity bill in RMB."""
    k1 = min(annual_kwh, tier1_limit)
    k2 = min(max(annual_kwh - tier1_limit, 0.0), tier2_limit - tier1_limit)
    k3 = max(annual_kwh - tier2_limit, 0.0)
    return k1 * p1 + k2 * p2 + k3 * p3


def breaker_status(
    load_watts: float,
    rated_amps: float,
    voltage: float = 220.0,
    is_strip: bool = False,
) -> tuple[float, float, str]:
    """Evaluate load current against GB/T 10963.1 (IEC 60898-1) Type C MCB thermal thresholds."""
    amps = load_watts / voltage
    ratio = amps / rated_amps
    if is_strip:
        if load_watts <= 2500.0 and amps <= rated_amps:
            return amps, ratio, "SAFE (within 10A / 2500W strip rating)"
        return amps, ratio, "FIRE RISK (>10A strip limit; 16A wall MCB will NOT trip)"
    if ratio <= 1.0:
        zone = "SAFE (<= 1.00 In)"
    elif ratio <= 1.13:
        zone = "OVERLOAD BORDER (1.00-1.13 In, holds >=1h)"
    elif ratio < 1.45:
        zone = "TRIP ZONE (1.13-1.45 In, thermal trip)"
    else:
        zone = "MUST TRIP (>= 1.45 In, <1h)"
    return amps, ratio, zone


def main() -> int:
    print("== 1. Annual Electricity Bill: Residential Tiered vs Commercial/Landlord Rate ==")
    print("   (Illustrative residential tiers: <=2400 kWh @ 0.52, 2401-4200 @ 0.57, >4200 @ 0.82 RMB/kWh)")
    print(f"{'Annual kWh':>10} | {'Res. Bill':>10} | {'@1.00 RMB':>10} | {'@1.20 RMB':>10} | {'@1.50 RMB':>10} | {'Extra @1.50':>12}")
    print("-" * 78)
    for kwh in (2400, 3000, 3600):
        res = residential_tiered_bill(float(kwh))
        c10 = kwh * 1.00
        c12 = kwh * 1.20
        c15 = kwh * 1.50
        extra = f"+{c15 - res:.0f}Y"
        print(
            f"{kwh:10d} | {res:9.0f}Y | {c10:9.0f}Y | {c12:9.0f}Y | {c15:9.0f}Y | {extra:>12}"
        )

    print("\n== 2. Circuit Breaker & Power Strip Overload Check (220 V, GB/T 10963.1 Type C) ==")
    combos = [
        ("10A strip: kettle 1800W + heater 1500W", 3300.0, 10.0, True),
        ("10A light MCB: lights 200W + miswired kettle 1800W", 2000.0, 10.0, False),
        ("16A loop: dryer 1800W + heater 2000W", 3800.0, 16.0, False),
        ("16A loop: dryer 1800W + heater 2000W + PC 400W", 4200.0, 16.0, False),
        ("16A loop: dryer 1800W + heater 2000W + kettle 1500W", 5300.0, 16.0, False),
        ("20A AC loop: 1.5HP AC cooling 1200W + aux heat 1000W", 2200.0, 20.0, False),
        ("32A main: 2xAC 2400W + water 2000W + stove 2200W + PC 600W", 7200.0, 32.0, False),
        ("32A main: above + hair dryer 1800W", 9000.0, 32.0, False),
    ]
    print(f"{'Scenario':<58} | {'Power':>6} | {'Curr':>6} | {'I/In':>5} | {'Assessment'}")
    print("-" * 136)
    for desc, watts, rated, is_strip in combos:
        amps, ratio, zone = breaker_status(watts, rated, is_strip=is_strip)
        print(f"{desc:<58} | {watts:5.0f}W | {amps:5.2f}A | {ratio:5.2f} | {zone}")

    print("\n== 3. Smart Meter Calibration Check (Known Resistive Load = 1000 W for 6 min = 0.100 kWh) ==")
    load_kw = 1.0
    duration_h = 6.0 / 60.0
    energy_kwh = load_kw * duration_h
    print(f"{'Meter Constant':<18} | {'Expected (0.1kWh)':>17} | {'Class 2 (+/-2%)':>17} | {'10 Pulses Time':>15} | {'+15% Fast Meter':>16}")
    print("-" * 96)
    for c_imp in (1200, 1600, 3200):
        exp = c_imp * energy_kwh
        low = exp * 0.98
        high = exp * 1.02
        t_10 = (10.0 / (c_imp * load_kw)) * 3600.0
        fast_15 = exp * 1.15
        print(
            f"{c_imp:>6d} imp/kWh     | {exp:13.1f} imp | {low:6.1f} - {high:6.1f} imp | {t_10:13.2f} s | {fast_15:12.1f} imp"
        )

    print("\n== 4. Winter Heating COP Cost Comparison (2.0 kW Heat Output, 8 h/day x 60 days = 960 kWh_th) ==")
    heat_kwh = 2.0 * 8.0 * 60.0
    print(f"{'Heating Setup':<44} | {'COP':>5} | {'Elec kWh':>9} | {'@0.55 RMB':>10} | {'@1.50 RMB':>10}")
    print("-" * 90)
    setups = [
        ("Resistive heater (baseboard / oil / fan)", 1.0),
        ("Old AC + electric aux heat ON (~eff COP)", 1.7),
        ("Inverter heat-pump AC (5 C outdoor, no aux)", 3.0),
    ]
    for label, cop in setups:
        elec = heat_kwh / cop
        print(
            f"{label:<44} | {cop:5.1f} | {elec:9.1f} | {elec * 0.55:9.0f}Y | {elec * 1.50:9.0f}Y"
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
