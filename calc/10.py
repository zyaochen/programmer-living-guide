#!/usr/bin/env python3
"""LIVE-10 verification: NaClO + HCl chlorine gas concentration, citric acid descaling, and stain pH matrix."""

from __future__ import annotations

R_GAS_L_ATM = 0.082057366  # L*atm / (mol*K)
M_NACLO = 74.442  # g/mol (Na=22.990, Cl=35.453, O=15.999)
M_CL2 = 70.906  # g/mol (2 * 35.453)
M_CITRIC_MONO = 210.14  # g/mol (C6H8O7 * H2O)
M_CACO3 = 100.086  # g/mol

OSHA_PEL_CEILING_PPM = 1.0
NIOSH_IDLH_PPM = 10.0


def chlorine_release(
    bleach_ml: float,
    naclo_mass_frac: float = 0.05,
    bleach_density_g_ml: float = 1.00,
    room_m3: float = 10.0,
    temp_c: float = 20.0,
) -> dict[str, float]:
    """Stoichiometric Cl2 release for NaClO + 2 HCl -> NaCl + H2O + Cl2 (excess HCl)."""
    mass_naclo_g = bleach_ml * bleach_density_g_ml * naclo_mass_frac
    mol_cl2 = mass_naclo_g / M_NACLO
    mass_cl2_g = mol_cl2 * M_CL2
    v_molar_l = R_GAS_L_ATM * (temp_c + 273.15) / 1.0  # at 1 atm
    vol_cl2_l = mol_cl2 * v_molar_l
    room_l = room_m3 * 1000.0
    ppm_v = (vol_cl2_l / room_l) * 1e6
    return {
        "mass_naclo_g": mass_naclo_g,
        "mol_cl2": mol_cl2,
        "mass_cl2_g": mass_cl2_g,
        "vol_cl2_l": vol_cl2_l,
        "ppm_v": ppm_v,
        "idlh_multiple": ppm_v / NIOSH_IDLH_PPM,
        "pel_multiple": ppm_v / OSHA_PEL_CEILING_PPM,
    }


def citric_descaling_capacity(citric_g: float) -> tuple[float, float]:
    """Return (CaCO3_dissolved_g, CO2_released_L_at_20C) for 2 C6H8O7 + 3 CaCO3 -> Ca3(C6H5O7)2 + 3 H2O + 3 CO2."""
    mol_citric = citric_g / M_CITRIC_MONO
    mol_caco3 = mol_citric * 1.5
    mass_caco3_g = mol_caco3 * M_CACO3
    v_co2_l = mol_caco3 * (R_GAS_L_ATM * 293.15)
    return mass_caco3_g, v_co2_l


def main() -> int:
    print("== 1. NaClO (5% Bleach) + Excess HCl -> Cl2 Gas in Enclosed Bathroom (20 C, 1 atm) ==")
    print(
        f"{'Bleach':>8} | {'Room':>6} | {'n(Cl2)':>9} | {'m(Cl2)':>8} | "
        f"{'V(Cl2)':>7} | {'Conc (ppm)':>10} | {'vs IDLH(10)':>11}"
    )
    print("-" * 78)
    cases = [
        (10.0, 10.0),
        (25.0, 10.0),
        (50.0, 10.0),
        (100.0, 10.0),
        (50.0, 6.0),
        (50.0, 15.0),
    ]
    for ml, room in cases:
        res = chlorine_release(ml, naclo_mass_frac=0.05, bleach_density_g_ml=1.00, room_m3=room)
        print(
            f"{ml:6.0f}mL | {room:4.0f}m3 | {res['mol_cl2']:6.4f}mol | "
            f"{res['mass_cl2_g']:6.2f}g | {res['vol_cl2_l']:5.2f}L | "
            f"{res['ppm_v']:7.1f}ppm | {res['idlh_multiple']:9.1f}x"
        )

    print(
        f"\n  Reference thresholds: OSHA PEL Ceiling = {OSHA_PEL_CEILING_PPM:.1f} ppm | "
        f"NIOSH IDLH = {NIOSH_IDLH_PPM:.1f} ppm"
    )
    res50_dense = chlorine_release(50.0, naclo_mass_frac=0.05, bleach_density_g_ml=1.07, room_m3=10.0)
    print(
        f"  Note (density 1.07 g/mL for 5% NaClO, 50 mL in 10 m3): "
        f"m(Cl2) = {res50_dense['mass_cl2_g']:.2f} g, conc = {res50_dense['ppm_v']:.1f} ppm "
        f"({res50_dense['idlh_multiple']:.1f}x IDLH)"
    )

    print("\n== 2. Citric Acid Monohydrate Descaling Capacity (100 mL Water) ==")
    print(f"{'Conc':>6} | {'Citric (g)':>10} | {'CaCO3 Dissolved':>15} | {'CO2 Gas (20C)':>13}")
    print("-" * 55)
    for pct, grams in ((5, 5.0), (10, 10.0)):
        ca_g, co2_l = citric_descaling_capacity(grams)
        print(f"{pct:5d}% | {grams:8.1f} g | {ca_g:13.2f} g | {co2_l:11.2f} L")

    print("\n== 3. Stain Chemistry & Agent Matching Matrix ==")
    matrix = [
        ("Kitchen grease", "Triglyceride", "Alkaline (pH 10-12)", "Na2CO3 / Percarbonate", "Hot (50-60C)", "Avoid raw aluminum"),
        ("Limescale", "CaCO3 / Mg(OH)2", "Weak acid (pH 2-3)", "Citric acid 5-10%", "Warm (40-50C)", "No marble/bleach"),
        ("Silicone mold", "Aspergillus hyphae", "Oxidizer (pH 11-12)", "NaClO gel", "Room temp", "NO acid/ammonia"),
        ("Blood/milk/egg", "Protein", "Neutral + Enzyme", "Enzyme detergent", "COLD (<30C)", "No hot water first"),
        ("Fabric oil", "Non-polar lipid", "Surfactant", "Dish soap (neat)", "Cold -> Warm", "Pre-coat dry cloth"),
        ("Coffee/tea", "Tannin / pigment", "Oxygen bleach", "Sodium percarbonate", "Warm (40-50C)", "Avoid wool/silk"),
    ]
    print(f"{'Stain':<15} | {'Chemistry':<18} | {'Target pH/Mech':<19} | {'Agent':<21} | {'Temp':<12} | {'Redline'}")
    print("-" * 114)
    for row in matrix:
        print(f"{row[0]:<15} | {row[1]:<18} | {row[2]:<19} | {row[3]:<21} | {row[4]:<12} | {row[5]}")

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
