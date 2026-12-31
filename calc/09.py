#!/usr/bin/env python3
"""LIVE-09 verification: 2.4 GHz channel overlap matrix, Bufferbloat queuing delay, and 2.4/5 GHz FSPL."""

from __future__ import annotations

import math


def channel_center_mhz(ch: int) -> int:
    """IEEE 802.11 2.4 GHz center frequency in MHz for channels 1-13."""
    return 2407 + 5 * ch


def channel_overlap_mhz(ch1: int, ch2: int, width_mhz: int = 20) -> int:
    """Spectral overlap in MHz between two 2.4 GHz channels of given bandwidth."""
    diff = abs(channel_center_mhz(ch1) - channel_center_mhz(ch2))
    return max(0, width_mhz - diff)


def bufferbloat_delay_ms(buffer_kib: float, rate_mbps: float) -> float:
    """FIFO queuing delay in ms for a full buffer draining at rate_mbps (10^6 bit/s)."""
    bits = buffer_kib * 1024.0 * 8.0
    rate_bps = rate_mbps * 1e6
    return (bits / rate_bps) * 1000.0


def fspl_db(distance_m: float, freq_mhz: float) -> float:
    """Free-Space Path Loss in dB."""
    return 20.0 * math.log10(distance_m) + 20.0 * math.log10(freq_mhz) - 27.55


def main() -> int:
    print("== 1. 2.4 GHz 20 MHz Channel Spectral Overlap Matrix (MHz) ==")
    sample_chs = (1, 3, 6, 8, 11, 13)
    header = "  Ch (MHz)    | " + " | ".join(f"Ch{c:02d}" for c in sample_chs)
    print(header)
    print("-" * len(header))
    for c1 in sample_chs:
        row = f"  Ch{c1:02d} ({channel_center_mhz(c1)}) | "
        cells = []
        for c2 in sample_chs:
            ov = channel_overlap_mhz(c1, c2, 20)
            cells.append(f"{ov:4d}")
        print(row + " | ".join(cells))
    print("  Note: Only {1, 6, 11} have 0 MHz overlap even under the 22 MHz DSSS mask (25 MHz center spacing).")

    print("\n== 2. Bufferbloat FIFO Queuing Delay: Delta_t = B_buf / R (ms) ==")
    rates = (10.0, 20.0, 30.0, 50.0, 100.0)
    buffers = [
        ("128 KiB", 128.0),
        ("512 KiB", 512.0),
        ("1 MiB", 1024.0),
        ("2 MiB", 2048.0),
        ("4 MiB", 4096.0),
    ]
    hdr2 = f"{'Buffer Size':<12} | " + " | ".join(f"{r:>7.0f} Mbps" for r in rates)
    print(hdr2)
    print("-" * len(hdr2))
    for label, kib in buffers:
        delays = [bufferbloat_delay_ms(kib, r) for r in rates]
        print(f"{label:<12} | " + " | ".join(f"{d:9.1f} ms" for d in delays))

    print("\n== 3. 2.4 GHz vs 5 GHz Free-Space Path Loss (FSPL) Comparison ==")
    f_24 = 2437.0  # Ch 6
    f_5l = 5180.0  # Ch 36 (UNII-1)
    f_5h = 5745.0  # Ch 149 (UNII-3)
    print(f"{'Distance':>8} | {'2.4G Ch6':>10} | {'5G Ch36':>10} | {'5G Ch149':>10} | {'Delta(Ch36-Ch6)':>15} | {'Delta(Ch149-Ch6)':>16}")
    print("-" * 84)
    for dist in (1.0, 3.0, 5.0, 10.0):
        l24 = fspl_db(dist, f_24)
        l5l = fspl_db(dist, f_5l)
        l5h = fspl_db(dist, f_5h)
        print(
            f"{dist:6.0f} m | {l24:8.2f}dB | {l5l:8.2f}dB | {l5h:8.2f}dB | {l5l - l24:+13.2f}dB | {l5h - l24:+14.2f}dB"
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
