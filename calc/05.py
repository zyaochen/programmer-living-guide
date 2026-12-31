#!/usr/bin/env python3
"""LIVE-05 verification: desk illuminance, luminance contrast ratio, and IEEE 1789 flicker risk."""

from __future__ import annotations

import math


def lambertian_illuminance_lx(luminous_flux_lm: float, height_m: float, radial_m: float) -> float:
    """Horizontal illuminance E = (I0 * cos^2(theta)) / d^2 for a downward Lambertian emitter.

    For a downward Lambertian source, axial luminous intensity I0 = Phi / pi.
    """
    d_sq = height_m * height_m + radial_m * radial_m
    cos_theta = height_m / math.sqrt(d_sq)
    i0 = luminous_flux_lm / math.pi
    return (i0 * cos_theta * cos_theta) / d_sq


def wall_luminance_cd_m2(wall_illuminance_lx: float, reflectance: float = 0.70) -> float:
    """Diffuse matte wall luminance L = (rho * E) / pi."""
    return reflectance * wall_illuminance_lx / math.pi


def ieee_1789_risk(freq_hz: float, mod_pct: float) -> tuple[str, float, float]:
    """Classify flicker modulation depth (%) per IEEE Std 1789-2015.

    Returns (risk_level, noel_limit_pct, low_risk_limit_pct).
    """
    if freq_hz <= 90.0:
        noel = 0.01 * freq_hz
        low_risk = 0.025 * freq_hz
    else:
        noel = 100.0 if freq_hz > 3000.0 else min(100.0, 0.0333 * freq_hz)
        low_risk = 100.0 if freq_hz > 1250.0 else min(100.0, 0.08 * freq_hz)

    if mod_pct <= noel:
        level = "NOEL (no observable risk)"
    elif mod_pct <= low_risk:
        level = "Low Risk"
    else:
        level = "High Risk"
    return level, noel, low_risk


def main() -> int:
    print("== 1. Desk Illuminance via Inverse-Square Cosine Law (GB 50034 target: 300-500 lx) ==")
    scenarios = [
        ("Ceiling LED 1000lm, h=2.05m, center (r=0.0m)", 1000.0, 2.05, 0.0),
        ("Ceiling LED 1000lm, h=2.05m, corner (r=1.5m)", 1000.0, 2.05, 1.5),
        ("Desk/bar lamp 400lm, h=0.45m, center (r=0.0m)", 400.0, 0.45, 0.0),
        ("Desk/bar lamp 400lm, h=0.45m, edge (r=0.30m)", 400.0, 0.45, 0.30),
        ("Desk/bar lamp 400lm, h=0.45m, far (r=0.50m)", 400.0, 0.45, 0.50),
    ]
    for name, flux, h, r in scenarios:
        e_lx = lambertian_illuminance_lx(flux, h, r)
        print(f"  {name:<47} -> {e_lx:6.1f} lx")

    print("\n== 2. Screen-to-Background Luminance Ratio (limit <= 10:1, ideal <= 3:1) ==")
    print(f"{'Scene':<38} | {'L_scr':>6} | {'E_wall':>6} | {'L_wall':>7} | {'Ratio':>8}")
    print("-" * 78)
    contrast_cases = [
        ("Dark room, lights off", 200.0, 5.0),
        ("Dim warm nightlight only", 200.0, 20.0),
        ("Bias wall light + tuned screen", 160.0, 90.0),
        ("Balanced ambient + desk lighting", 160.0, 200.0),
    ]
    for name, l_scr, e_wall in contrast_cases:
        l_wall = wall_luminance_cd_m2(e_wall, reflectance=0.70)
        ratio = l_scr / l_wall
        print(
            f"{name:<38} | {l_scr:5.0f}  | {e_wall:4.0f}lx | {l_wall:6.1f}  | {ratio:6.1f}:1"
        )

    print("\n== 3. IEEE Std 1789-2015 Flicker Risk Assessment ==")
    print(f"{'Light Source':<36} | {'Freq':>7} | {'Mod%':>6} | {'NOEL':>6} | {'LowR':>6} | Result")
    print("-" * 96)
    flicker_cases = [
        ("Cheap rental LED (no cap)", 100.0, 45.0),
        ("Old magnetic fluorescent", 100.0, 35.0),
        ("Low-end PWM lamp/monitor", 240.0, 100.0),
        ("Mid-tier RC-filtered LED", 100.0, 6.0),
        ("High-freq PWM driver", 3200.0, 100.0),
        ("DC constant-current LED", 100.0, 1.5),
    ]
    for name, freq, mod in flicker_cases:
        level, noel, low_r = ieee_1789_risk(freq, mod)
        print(
            f"{name:<36} | {freq:5.0f}Hz | {mod:5.1f}% | {noel:5.1f}% | {low_r:5.1f}% | {level}"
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
