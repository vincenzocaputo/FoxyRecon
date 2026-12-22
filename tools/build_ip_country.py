#!/usr/bin/env python3
"""Build src/data/ipv4-country.bin from the DB-IP Lite Country database.

The database is updated monthly: the "Update IP database" GitHub workflow runs this script.

Example:
    python3 tools/build_ip_country.py              # download the current month
    python3 tools/build_ip_country.py -m 2026-12   # download a specific month
    python3 tools/build_ip_country.py -f dbip-country-lite-2026-12.csv.gz

Output format (little endian), read by src/utils/ipCountry.js:
    uint32      number of ranges (R)
    uint32      number of country codes (C)
    uint32[R]   first address of each range, in ascending order
    char[2][C]  lowercase country codes ("zz": unknown)
    uint8[R]    index of the country code of each range

Data: IP Geolocation by DB-IP (https://db-ip.com), CC BY 4.0
"""
import argparse
import csv
import datetime
import gzip
import io
import ipaddress
import re
import struct
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / 'src' / 'data' / 'ipv4-country.bin'
URL = 'https://download.db-ip.com/free/dbip-country-lite-{}.csv.gz'
UNKNOWN = 'zz'
# The database has more than 350000 ranges: far fewer means that the file is incomplete
MIN_RANGES = 200000


def parse_ranges(text):
    """Return the sorted (first address, country) list, without gaps"""
    ranges = []
    next_ip = 0

    def add(start, code):
        # Merge adjacent ranges of the same country
        if not ranges or ranges[-1][1] != code:
            ranges.append((start, code))

    for first, last, code in csv.reader(io.StringIO(text)):
        if ':' in first:
            continue  # IPv6
        first, last = int(ipaddress.IPv4Address(first)), int(ipaddress.IPv4Address(last))
        code = code.lower()
        if first < next_ip or last < first:
            raise SystemExit(f'Unsorted or overlapping range at {ipaddress.IPv4Address(first)}')
        if not re.fullmatch('[a-z]{2}', code):
            raise SystemExit(f'Invalid country code: {code!r}')
        if first > next_ip:
            add(next_ip, UNKNOWN)
        add(first, code)
        next_ip = last + 1
    if len(ranges) < MIN_RANGES:
        raise SystemExit(f'Only {len(ranges)} IPv4 ranges found: incomplete database?')
    if next_ip < 2 ** 32:
        add(next_ip, UNKNOWN)
    return ranges


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    source = parser.add_mutually_exclusive_group()
    source.add_argument('-m', '--month', default=datetime.date.today().strftime('%Y-%m'),
                        help='month of the database to download (YYYY-MM)')
    source.add_argument('-f', '--file', type=Path, help='use a downloaded .csv.gz file')
    args = parser.parse_args()

    if args.file:
        data = args.file.read_bytes()
    else:
        # The default user agent of urllib is rejected (HTTP 403)
        request = urllib.request.Request(URL.format(args.month),
                                         headers={'User-Agent': 'build-ip-country/1.0'})
        with urllib.request.urlopen(request, timeout=60) as response:
            data = response.read()

    ranges = parse_ranges(gzip.decompress(data).decode('ascii'))
    codes = sorted({code for _, code in ranges})
    index = {code: i for i, code in enumerate(codes)}

    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_bytes(
        struct.pack('<II', len(ranges), len(codes))
        + struct.pack(f'<{len(ranges)}I', *(start for start, _ in ranges))
        + ''.join(codes).encode('ascii')
        + bytes(index[code] for _, code in ranges))
    print(f'{OUTPUT.relative_to(ROOT)}: {len(ranges)} ranges, {len(codes)} codes, '
          f'{OUTPUT.stat().st_size} bytes')


if __name__ == '__main__':
    main()
