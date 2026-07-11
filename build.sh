#!/usr/bin/env bash
# Package the runtime files into a ZIP for the Chrome Web Store dashboard.
# Everything else in the repo (README, screenshot, LICENSE, this script) is
# left out of the package.
set -euo pipefail
cd "$(dirname "$0")"

NAME="marketplace-watchdog-digitecgalaxus"
mkdir -p dist
rm -f "dist/$NAME.zip"
zip -rq "dist/$NAME.zip" manifest.json content.js icons
echo "Built dist/$NAME.zip"
