#!/usr/bin/env python3
"""LIVE-06 verification: door-gap sound transmission loss, dB addition, and NIOSH safe exposure."""

from __future__ import annotations

import math


def effective_tl_db(panel_tl_db: float, gap_fraction: float) -> tuple[float, float]:
    """Effective transmission loss of a panel with an open air gap (R_gap = 0 dB).

    Returns (R_eff_dB, gap_energy_share_pct).
    """
    tau_panel = 10.0 ** (-panel_tl_db / 10.0)
    tau_eff = (1.0 - gap_fraction) * tau_panel + gap_fraction * 1.0
    r_eff = -10.0 * math.log10(tau_eff)
    gap_share_pct = (gap_fraction / tau_eff) * 100.0
    return r_eff, gap_share_pct


def combine_db(levels_db: list[float]) -> float:
    """Incoherent energy sum of sound pressure levels in dB."""
    return 10.0 * math.log10(sum(10.0 ** (lvl / 10.0) for lvl in levels_db))


def niosh_max_hours(level_dba: float) -> float:
    """NIOSH REL: 85 dBA for 8 hours with a 3 dB exchange rate."""
    return 8.0 * (2.0 ** ((85.0 - level_dba) / 3.0))


def main() -> int:
    door_area_cm2 = 80.0 * 200.0  # 0.8 m x 2.0 m standard bedroom door = 16,000 cm^2
    panel_tl = 30.0

    print(f"== 1. Composite Transmission Loss (30 dB Solid Door, Area = {door_area_cm2:.0f} cm^2) ==")
    print(f"{'Gap %':>7} | {'Gap Area':>10} | {'R_eff (dB)':>10} | {'Loss vs 30dB':>12} | {'Gap Energy Share':>16}")
    print("-" * 68)
    for pct in (0.0, 0.1, 0.5, 1.0, 2.0):
        f = pct / 100.0
        r_eff, share = effective_tl_db(panel_tl, f)
        area_cm2 = door_area_cm2 * f
        print(
            f"{pct:6.1f}% | {area_cm2:7.0f}cm2 | {r_eff:8.2f}dB | "
            f"{r_eff - panel_tl:+10.2f}dB | {share:15.1f}%"
        )

    print("\n== 2. Logarithmic Sound Level Addition ==")
    combos = [
        ("50 dB + 50 dB (two equal sources)", [50.0, 50.0]),
        ("60 dB + 50 dB (10 dB apart)", [60.0, 50.0]),
        ("60 dB + 60 dB + 60 dB (three equal)", [60.0, 60.0, 60.0]),
        ("55 dB traffic + 45 dB AC hum", [55.0, 45.0]),
    ]
    for label, lvls in combos:
        print(f"  {label:<38} -> {combine_db(lvls):5.2f} dB")

    print("\n== 3. NIOSH Safe Exposure Duration (85 dBA / 8 h, 3 dB Exchange Rate) ==")
    print(f"{'Level (dBA)':>11} | {'Max Hours':>10} | {'Max Minutes':>12}")
    print("-" * 40)
    for lvl in (80, 82, 85, 88, 91, 94, 97, 100):
        hrs = niosh_max_hours(float(lvl))
        print(f"{lvl:>8d}dBA | {hrs:9.2f}h | {hrs * 60.0:10.1f}min")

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
