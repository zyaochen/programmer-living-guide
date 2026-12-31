#!/usr/bin/env python3
"""LIVE-12 verification: 50mm drain trap dry-out days, moving box weight/volume, and monitor drop G-load."""

from __future__ import annotations


def trap_dryout_days(seal_depth_mm: float, evap_mm_per_day: float) -> float:
    """Days until a drain water seal evaporates completely."""
    return seal_depth_mm / evap_mm_per_day


def box_weight_kg(dims_cm: tuple[float, float, float], density_kg_per_l: float, tare_kg: float) -> tuple[float, float]:
    """Return (volume_L, gross_weight_kg) for a rectangular moving carton."""
    vol_l = (dims_cm[0] * dims_cm[1] * dims_cm[2]) / 1000.0
    gross_kg = vol_l * density_kg_per_l + tare_kg
    return vol_l, gross_kg


def peak_drop_g(drop_height_m: float, foam_thickness_cm: float, usable_stroke_frac: float = 0.65) -> float:
    """Estimate peak deceleration (in g) for a triangular/linear foam pulse: G_peak = 2 * h / d."""
    stop_dist_m = (foam_thickness_cm / 100.0) * usable_stroke_frac
    return (2.0 * drop_height_m) / stop_dist_m


def main() -> int:
    print("== 1. Drain Trap Water-Seal Dry-Out Time (GB 50015 Standard >= 50 mm vs Shallow 20 mm) ==")
    print(f"{'Indoor Condition':<28} | {'Evap Rate':>10} | {'50mm Standard':>14} | {'20mm Shallow':>13} | {'50mm + Oil Film':>15}")
    print("-" * 92)
    conditions = [
        ("Humid / calm bathroom", 1.5),
        ("Normal room (22C, 50% RH)", 3.0),
        ("Winter heating / AC dry air", 5.0),
        ("Dry + strong exhaust draft", 6.5),
    ]
    oil_reduction = 0.75  # thin oil film cuts evaporation by ~75%
    for label, rate in conditions:
        d50 = trap_dryout_days(50.0, rate)
        d20 = trap_dryout_days(20.0, rate)
        d50_oil = trap_dryout_days(50.0, rate * (1.0 - oil_reduction))
        print(f"{label:<28} | {rate:6.1f}mm/d | {d50:10.1f}days | {d20:9.1f}days | {d50_oil:11.1f}days")

    print("\n== 2. Moving Carton Weight & Volume Audit (Books vs Ceramics vs Clothes) ==")
    boxes = [
        ("Small (40x30x30)", (40.0, 30.0, 30.0), 0.4),
        ("Medium (50x40x40)", (50.0, 40.0, 40.0), 0.6),
        ("Large (60x40x50)", (60.0, 40.0, 50.0), 0.8),
    ]
    cargos = [
        ("Books (0.40 kg/L)", 0.40),
        ("Dishes (0.35 kg/L)", 0.35),
        ("Clothes (0.15 kg/L)", 0.15),
    ]
    print(f"{'Carton':<18} | {'Vol':>5} | {'Books':>14} | {'Dishes':>14} | {'Clothes':>14}")
    print("-" * 78)
    for name, dims, tare in boxes:
        vol_l = (dims[0] * dims[1] * dims[2]) / 1000.0
        cols = []
        for _, rho in cargos:
            _, wt = box_weight_kg(dims, rho, tare)
            tag = "OK" if wt <= 18.0 else ("HEAVY" if wt <= 25.0 else "FAIL")
            cols.append(f"{wt:5.1f}kg({tag})")
        print(f"{name:<18} | {vol_l:4.0f}L | {cols[0]:>14} | {cols[1]:>14} | {cols[2]:>14}")

    print("\n== 3. Monitor Cushioning Clearance vs Peak Drop Shock (Drop h = 0.6 m, LCD Limit ~40-60 g) ==")
    drop_h = 0.60
    print(f"{'Cushion Setup':<30} | {'Thickness':>9} | {'Stop Dist':>10} | {'Peak Shock':>10} | {'Verdict'}")
    print("-" * 80)
    setups = [
        ("Single bubble wrap", 1.0),
        ("Double bubble wrap", 2.0),
        ("DIY folded clothes/foam", 3.5),
        ("Factory EPS corner box", 5.0),
        ("Heavy suspended EPE box", 8.0),
    ]
    for label, thick_cm in setups:
        stop_cm = thick_cm * 0.65
        g_peak = peak_drop_g(drop_h, thick_cm, 0.65)
        verdict = "SAFE (<50g)" if g_peak <= 50.0 else ("MARGINAL" if g_peak <= 70.0 else "CRACK RISK")
        print(f"{label:<30} | {thick_cm:7.1f}cm | {stop_cm:8.2f}cm | {g_peak:8.1f} g | {verdict}")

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
