#!/usr/bin/env python3
"""LIVE-04 verification: narrow-desk ergonomics, footrest deficit, and monitor viewing distance."""

from __future__ import annotations

import math

FIXED_DESK_CM = 75.0
SHOE_SOLE_CM = 2.0
SITTING_HEIGHT_RATIO = 0.53
POPLITEAL_RATIO = 0.25
ELBOW_TO_SITTING_RATIO = 0.25
KEYBOARD_HEIGHT_CM = 2.0


def ergonomics_for_height(height_cm: float) -> dict[str, float]:
    """Compute seated seat height, ideal desk/typing height, and footrest height."""
    popliteal_bare = POPLITEAL_RATIO * height_cm
    ideal_seat = popliteal_bare + SHOE_SOLE_CM
    sitting_height = SITTING_HEIGHT_RATIO * height_cm
    elbow_above_seat = ELBOW_TO_SITTING_RATIO * sitting_height
    ideal_typing_plane = ideal_seat + elbow_above_seat
    # Raising the chair so forearm aligns with fixed 75 cm desk surface
    footrest_surface = max(0.0, FIXED_DESK_CM - ideal_typing_plane)
    # Including ~2 cm mechanical keyboard keycap height above desk surface
    footrest_with_kb = max(0.0, (FIXED_DESK_CM + KEYBOARD_HEIGHT_CM) - ideal_typing_plane)
    return {
        "height_cm": height_cm,
        "ideal_seat_cm": ideal_seat,
        "ideal_typing_cm": ideal_typing_plane,
        "footrest_surface_cm": footrest_surface,
        "footrest_with_kb_cm": footrest_with_kb,
    }


def monitor_geometry(diag_inch: float, aspect_w: int = 16, aspect_h: int = 9) -> dict[str, float]:
    """Return panel width/height and comfortable viewing distance (40-55 deg horizontal FOV)."""
    diag_cm = diag_inch * 2.54
    hyp = math.hypot(aspect_w, aspect_h)
    width_cm = diag_cm * aspect_w / hyp
    height_cm = diag_cm * aspect_h / hyp
    dist_min_cm = (width_cm / 2.0) / math.tan(math.radians(55.0 / 2.0))
    dist_max_cm = (width_cm / 2.0) / math.tan(math.radians(40.0 / 2.0))
    return {
        "diag_inch": diag_inch,
        "width_cm": width_cm,
        "height_cm": height_cm,
        "dist_min_cm": dist_min_cm,
        "dist_max_cm": dist_max_cm,
    }


def horizontal_fov_deg(panel_width_cm: float, eye_dist_cm: float) -> float:
    return math.degrees(2.0 * math.atan((panel_width_cm / 2.0) / eye_dist_cm))


def main() -> int:
    print("== 1. Fixed 75 cm Rental Desk Ergonomics (155-190 cm stature) ==")
    print(
        f"{'Height':>6} | {'IdealSeat':>9} | {'IdealDesk':>9} | "
        f"{'Footrest(Desk)':>14} | {'Footrest(+2cmKB)':>16}"
    )
    print("-" * 68)
    for h in range(155, 195, 5):
        r = ergonomics_for_height(float(h))
        print(
            f"{r['height_cm']:>4.0f}cm | {r['ideal_seat_cm']:>7.1f}cm | "
            f"{r['ideal_typing_cm']:>7.1f}cm | {r['footrest_surface_cm']:>12.1f}cm | "
            f"{r['footrest_with_kb_cm']:>14.1f}cm"
        )

    print("\n== 2. Monitor Size & Viewing Distance (16:9, 40-55 deg HFOV) ==")
    print(f"{'Size':>5} | {'Width':>7} | {'Height':>7} | {'Comfort Dist':>15}")
    print("-" * 46)
    for inch in (24, 27, 32):
        m = monitor_geometry(float(inch))
        print(
            f"{m['diag_inch']:>4.0f}\" | {m['width_cm']:>5.1f}cm | "
            f"{m['height_cm']:>5.1f}cm | {m['dist_min_cm']:>5.1f}-{m['dist_max_cm']:<5.1f} cm"
        )

    print("\n== 3. 60 cm Narrow Desk + 27\" Monitor: Stand vs C-Clamp Arm ==")
    m27 = monitor_geometry(27.0)
    eye_from_wall_cm = 65.0  # 60 cm desk + 5 cm upright eye offset behind front edge
    for label, screen_offset_cm in (
        ("Original stand (25 cm from wall)", 25.0),
        ("C-clamp VESA arm (8 cm from wall)", 8.0),
        ("C-clamp + desk 5 cm off wall", 3.0),
    ):
        eye_dist = eye_from_wall_cm - screen_offset_cm
        fov = horizontal_fov_deg(m27["width_cm"], eye_dist)
        print(f"  {label:<34} -> eye_dist = {eye_dist:4.1f} cm, HFOV = {fov:4.1f} deg")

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
