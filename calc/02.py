#!/usr/bin/env python3
"""Lease payment funding cost and early-termination vs subletting break-even."""

from __future__ import annotations


def quarterly_vs_monthly_cashflows(
    monthly_rent: float,
    service_fee_rate: float,
    months: int = 12,
) -> list[float]:
    """Return incremental cashflow (quarterly_plan - monthly_with_fee_plan) at t=0..months.

    Negative value at t means quarterly plan pays more out-of-pocket than monthly+fee plan.
    Deposit (1 month) is identical in both plans and cancels out at t=0 and t=months.
    """
    fee = monthly_rent * service_fee_rate
    diffs = [0.0] * (months + 1)
    for t in range(months):
        pay_q = 3.0 * monthly_rent if t % 3 == 0 else 0.0
        pay_m = monthly_rent + fee
        # Cashflow from switching quarterly -> monthly+fee:
        # At t=0 you save 2*rent - fee (inflow > 0), then pay rent + fee in t=1,2 (outflow < 0).
        diffs[t] = pay_q - pay_m
    return diffs


def solve_monthly_irr(cashflows: list[float]) -> float:
    """Find positive monthly discount rate r such that NPV(cashflows, r) == 0 via bisection."""
    def npv(rate: float) -> float:
        return sum(cf / ((1.0 + rate) ** t) for t, cf in enumerate(cashflows))

    lo, hi = 0.0, 2.0
    if npv(lo) >= 0:
        return 0.0
    for _ in range(100):
        mid = (lo + hi) / 2.0
        if npv(mid) < 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2.0


def main() -> None:
    rent = 4500.0
    months = 12
    opp_rate = 0.02  # 2.0% annual money-market yield

    # Average extra capital locked by quarterly prepayment vs pure monthly (no fee):
    # Within each 3-month cycle: month 0 locks +2R, month 1 locks +1R, month 2 locks 0 -> avg = 1.0*R.
    avg_extra_capital = rent
    opp_cost_year = avg_extra_capital * opp_rate

    print("=== 1. Quarterly Payment vs Monthly Payment + Service Fee (Rent = 4500 CNY/mo, 12 mo) ===")
    print(f"Extra capital locked by Pay-3 vs pure Pay-1 (annual average): {avg_extra_capital:,.2f} CNY")
    print(f"Opportunity cost at {opp_rate * 100:.1f}% annual yield: {opp_cost_year:.2f} CNY/yr ({opp_cost_year / 12:.2f} CNY/mo)")
    print()

    h1 = (
        f"{'FeeRate':>8} {'Fee/mo':>9} {'Fee/yr':>10} {'NetExtra':>10} "
        f"{'SimpleAPR':>10} {'ExactEAR':>10}"
    )
    print(h1)
    print("-" * len(h1))
    for rate in (0.03, 0.05, 0.08, 0.10):
        fee_mo = rent * rate
        fee_yr = fee_mo * months
        net_extra = fee_yr - opp_cost_year
        simple_apr = fee_yr / avg_extra_capital
        cfs = quarterly_vs_monthly_cashflows(rent, rate, months)
        r_mo = solve_monthly_irr(cfs)
        exact_ear = (1.0 + r_mo) ** 12 - 1.0
        print(
            f"{rate * 100:>7.1f}% {fee_mo:>9.2f} {fee_yr:>10.2f} {net_extra:>10.2f} "
            f"{simple_apr * 100:>9.1f}% {exact_ear * 100:>9.1f}%"
        )

    print()
    print("=== 2. Early Termination Penalty vs Subletting Cost (Rent = 4500 CNY/mo) ===")
    daily_rent = rent / 30.0
    transfer_fee = 500.0
    monthly_subsidy = 300.0
    penalty_1m = rent

    print(
        f"Assumptions: 1-month penalty = {penalty_1m:.0f} CNY, daily rent = {daily_rent:.0f} CNY/day, "
        f"sublet subsidy = {monthly_subsidy:.0f} CNY/mo, transfer fee = {transfer_fee:.0f} CNY"
    )
    print()
    rem_months_list = (2, 4, 6, 8)
    vacant_days_list = (7, 15, 20, 25, 30)

    h2 = f"{'VacantDays':>10} " + " ".join(f"{f'Rem {m}m':>10}" for m in rem_months_list)
    print(h2)
    print("-" * len(h2))
    for days in vacant_days_list:
        vals = []
        for rem in rem_months_list:
            cost = days * daily_rent + rem * monthly_subsidy + transfer_fee
            tag = "SUB" if cost < penalty_1m else "BRK"
            vals.append(f"{cost:>6.0f}({tag})")
        print(f"{days:>10d} " + " ".join(f"{v:>10}" for v in vals))

    print()
    print("Break-even max vacant days (sublet cost == 1-month penalty):")
    for rem in rem_months_list:
        max_days = (penalty_1m - transfer_fee - rem * monthly_subsidy) / daily_rent
        print(f"  Remaining {rem} months -> break-even vacancy = {max_days:.1f} days")

    print("\nBreak-even max remaining months (at 15 vacant days, subsidy 300 CNY/mo):")
    fixed_15d = 15 * daily_rent + transfer_fee
    max_rem = (penalty_1m - fixed_15d) / monthly_subsidy
    print(f"  15 vacant days + transfer fee = {fixed_15d:.0f} CNY -> break-even remaining = {max_rem:.2f} months")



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
