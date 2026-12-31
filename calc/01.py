#!/usr/bin/env python3
"""Solar altitude, south-building shadow length, and winter-solstice floor shading."""

from __future__ import annotations

import math

DECLINATION_WINTER_SOLSTICE = -23.44  # degrees
DECLINATION_EQUINOX = 0.0
FLOOR_HEIGHT_M = 3.0
SILL_OFFSET_M = 0.9

CITIES: list[tuple[str, float]] = [
    ("Beijing", 40.0),
    ("Shanghai", 31.0),
    ("Guangzhou", 23.0),
    ("Shenzhen", 22.5),
]


def solar_noon_altitude(lat_deg: float, decl_deg: float) -> float:
    """Return solar noon altitude angle in degrees."""
    return 90.0 - abs(lat_deg - decl_deg)


def shadow_ratio(altitude_deg: float) -> float:
    """Return shadow length per unit building height (1 / tan(h))."""
    return 1.0 / math.tan(math.radians(altitude_deg))


def min_unshaded_floor(
    south_height_m: float,
    spacing_m: float,
    altitude_deg: float,
    floor_height_m: float = FLOOR_HEIGHT_M,
    sill_offset_m: float = SILL_OFFSET_M,
) -> tuple[float, int]:
    """Return (shadow_top_height_at_target_m, lowest_unshaded_floor)."""
    shadow_top = south_height_m - spacing_m * math.tan(math.radians(altitude_deg))
    if shadow_top <= sill_offset_m:
        return max(0.0, shadow_top), 1
    floor = math.ceil((shadow_top - sill_offset_m) / floor_height_m) + 1
    return shadow_top, floor


def main() -> None:
    south_h = 90.0  # 30-story building * 3.0 m
    print("=== 1. Solar Noon Altitude & Shadow Length (South Building H = 90 m) ===")
    header = (
        f"{'City':<10} {'Lat':>6} {'WS_Alt':>8} {'WS_Ratio':>9} {'WS_Len':>9} "
        f"{'Eq_Alt':>8} {'Eq_Ratio':>9} {'Eq_Len':>9}"
    )
    print(header)
    print("-" * len(header))
    for name, lat in CITIES:
        ws_alt = solar_noon_altitude(lat, DECLINATION_WINTER_SOLSTICE)
        ws_rat = shadow_ratio(ws_alt)
        ws_len = south_h * ws_rat
        eq_alt = solar_noon_altitude(lat, DECLINATION_EQUINOX)
        eq_rat = shadow_ratio(eq_alt)
        eq_len = south_h * eq_rat
        print(
            f"{name:<10} {lat:>5.1f}N {ws_alt:>7.2f}d {ws_rat:>8.2f}x {ws_len:>8.1f}m "
            f"{eq_alt:>7.2f}d {eq_rat:>8.2f}x {eq_len:>8.1f}m"
        )

    print()
    print("=== 2. Winter-Solstice Noon Floor Shading (South Building H = 90 m) ===")
    check_floors = (1, 5, 10, 15, 20)
    for spacing in (50.0, 60.0):
        print(f"\n[Building Spacing D = {spacing:.0f} m]")
        h2 = (
            f"{'City':<10} {'ShadowTop':>10} {'MinSunnyF':>10}  "
            + "  ".join(f"{f'F{fl}':>6}" for fl in check_floors)
        )
        print(h2)
        print("-" * len(h2))
        for name, lat in CITIES:
            ws_alt = solar_noon_altitude(lat, DECLINATION_WINTER_SOLSTICE)
            shadow_top, min_floor = min_unshaded_floor(south_h, spacing, ws_alt)
            states = []
            for fl in check_floors:
                sill_h = (fl - 1) * FLOOR_HEIGHT_M + SILL_OFFSET_M
                states.append("SUN" if sill_h >= shadow_top else "SHADE")
            state_str = "  ".join(f"{st:>6}" for st in states)
            print(f"{name:<10} {shadow_top:>9.1f}m {f'F{min_floor}':>10}  {state_str}")



def _cli(argv: list[str] | None = None) -> int:
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--list-params",
        action="store_true",
        help="print tweakable constants then exit",
    )
    args = parser.parse_args(argv)
    if args.list_params:
        print("CITIES=", CITIES)
        print("FLOOR_HEIGHT_M=", FLOOR_HEIGHT_M)
        print("SILL_OFFSET_M=", SILL_OFFSET_M)
        return 0
    main()
    return 0


if __name__ == "__main__":
    raise SystemExit(_cli())
