#!/usr/bin/env python3
"""Shared-apartment 3-tier electricity billing: equal vs blended vs marginal quota."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Tier:
    name: str
    width_kwh: float  # float('inf') for top tier
    rate_cny: float


# Illustrative monthly residential tiered tariff (CNY/kWh).
# Actual brackets and prices vary by city; verify against local grid bill.
TIERS: tuple[Tier, ...] = (
    Tier("Tier-1 (0-240)", 240.0, 0.50),
    Tier("Tier-2 (241-400)", 160.0, 0.55),
    Tier("Tier-3 (400+)", float("inf"), 0.80),
)


def calc_total_bill(total_kwh: float, tiers: tuple[Tier, ...] = TIERS) -> tuple[float, list[tuple[str, float, float, float]]]:
    """Calculate total bill and per-tier breakdown."""
    rem = total_kwh
    total_cost = 0.0
    breakdown: list[tuple[str, float, float, float]] = []
    for tier in tiers:
        used = min(rem, tier.width_kwh) if rem > 0 else 0.0
        cost = used * tier.rate_cny
        breakdown.append((tier.name, used, tier.rate_cny, cost))
        total_cost += cost
        rem -= used
    return total_cost, breakdown


def allocate_tiered_marginal(
    usages: dict[str, float],
    tiers: tuple[Tier, ...] = TIERS,
) -> tuple[dict[str, float], dict[str, list[float]]]:
    """Allocate tiered electricity bill via equal-quota water-filling.

    Each tier's capacity is split equally among roommates with remaining demand.
    Unused quota from low-usage roommates flows to remaining higher-usage roommates
    in the same tier before anyone enters the next higher tier.
    """
    remaining = dict(usages)
    costs = {k: 0.0 for k in usages}
    per_tier_kwh: dict[str, list[float]] = {k: [] for k in usages}

    for tier in tiers:
        cap = tier.width_kwh
        alloc = {k: 0.0 for k in usages}
        if cap == float("inf"):
            for k, rem in remaining.items():
                alloc[k] = rem
                remaining[k] = 0.0
        else:
            pool = cap
            while pool > 1e-9:
                active = [k for k, rem in remaining.items() if rem > 1e-9]
                if not active:
                    break
                share = pool / len(active)
                used_round = 0.0
                for k in active:
                    take = min(remaining[k], share)
                    alloc[k] += take
                    remaining[k] -= take
                    used_round += take
                pool -= used_round
                if used_round <= 1e-12:
                    break
        for k in usages:
            per_tier_kwh[k].append(alloc[k])
            costs[k] += alloc[k] * tier.rate_cny

    return costs, per_tier_kwh


def main() -> None:
    total_meter_kwh = 520.0
    submeters = {"A": 260.0, "B": 90.0, "C": 50.0}
    n = len(submeters)
    sub_sum = sum(submeters.values())
    public_kwh = total_meter_kwh - sub_sum
    public_each = public_kwh / n
    effective_kwh = {k: v + public_each for k, v in submeters.items()}

    total_cost, breakdown = calc_total_bill(total_meter_kwh)
    blended_rate = total_cost / total_meter_kwh

    print("=== 1. Total Meter & Tier Breakdown ===")
    print(
        f"Main meter = {total_meter_kwh:.1f} kWh | Submeters sum = {sub_sum:.1f} kWh | "
        f"Public + loss = {public_kwh:.1f} kWh ({public_each:.1f} kWh/person)"
    )
    for name, used, rate, cost in breakdown:
        print(f"  {name:<18}: {used:>6.1f} kWh x {rate:.2f} = {cost:>7.2f} CNY")
    print(f"  Total bill        : {total_cost:>7.2f} CNY (blended avg = {blended_rate:.4f} CNY/kWh)")

    # Method 1: Naive equal split
    m_equal = {k: total_cost / n for k in submeters}
    # Method 2: Public equal + blended average rate
    m_blended = {k: effective_kwh[k] * blended_rate for k in submeters}
    # Method 3: Public equal + tiered marginal quota (water-filling)
    m_marginal, tier_matrix = allocate_tiered_marginal(effective_kwh)
    # Counter-example: Submeter billed at Tier-1 only, residual split equally
    residual_bill = total_cost - sub_sum * TIERS[0].rate_cny
    m_tier1_trap = {k: submeters[k] * TIERS[0].rate_cny + residual_bill / n for k in submeters}

    # Conservation assertions
    assert abs(sum(effective_kwh.values()) - total_meter_kwh) < 1e-6
    for label, mapping in (
        ("equal", m_equal),
        ("blended", m_blended),
        ("marginal", m_marginal),
        ("tier1_trap", m_tier1_trap),
    ):
        assert abs(sum(mapping.values()) - total_cost) < 1e-6, f"sum mismatch for {label}"

    print()
    print("=== 2. Comparison of Split Algorithms (CNY) ===")
    h = (
        f"{'Room':<6} {'Sub':>6} {'Eff':>6} {'Equal':>9} {'Tier1Trap':>10} "
        f"{'Blended':>9} {'Marginal':>10} {'MargRate':>10}"
    )
    print(h)
    print("-" * len(h))
    for k in ("A", "B", "C"):
        marg_eff_rate = m_marginal[k] / effective_kwh[k]
        print(
            f"{k:<6} {submeters[k]:>6.1f} {effective_kwh[k]:>6.1f} "
            f"{m_equal[k]:>9.2f} {m_tier1_trap[k]:>10.2f} "
            f"{m_blended[k]:>9.2f} {m_marginal[k]:>10.2f} {marg_eff_rate:>9.4f}"
        )
    print("-" * len(h))
    print(
        f"{'SUM':<6} {sub_sum:>6.1f} {sum(effective_kwh.values()):>6.1f} "
        f"{sum(m_equal.values()):>9.2f} {sum(m_tier1_trap.values()):>10.2f} "
        f"{sum(m_blended.values()):>9.2f} {sum(m_marginal.values()):>10.2f}"
    )

    print()
    print("=== 3. Per-Roommate kWh Breakdown Under Marginal Quota Method ===")
    h3 = f"{'Room':<6} {'Tier-1':>9} {'Tier-2':>9} {'Tier-3':>9} {'Total_kWh':>10} {'Bill_CNY':>10}"
    print(h3)
    print("-" * len(h3))
    for k in ("A", "B", "C"):
        t1, t2, t3 = tier_matrix[k]
        print(f"{k:<6} {t1:>9.1f} {t2:>9.1f} {t3:>9.1f} {effective_kwh[k]:>10.1f} {m_marginal[k]:>10.2f}")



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
    main()
    return 0


if __name__ == "__main__":
    raise SystemExit(_cli())
