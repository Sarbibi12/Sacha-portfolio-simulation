#!/bin/sh
# Downloads the raw monthly sources used by scripts/build_data.py (no API key needed).
set -eu
dir="${1:-/tmp/raw}"; mkdir -p "$dir"
base="https://raw.githubusercontent.com/datasets"
curl -fsSL "$base/s-and-p-500/main/data/data.csv" -o "$dir/sp.csv"
curl -fsSL "$base/gold-prices/main/data/monthly.csv" -o "$dir/gold.csv"
curl -fsSL "$base/exchange-rates/main/data/monthly.csv" -o "$dir/fx.csv"
echo "Sources downloaded to $dir"
