#!/usr/bin/env bash
# Builds on this computer (the Pi doesn't have the memory to build) and copies the
# server to the Pi, then restarts it. Photos and calendars live outside the app folder and are untouched.
#   npm run deploy -- pi@frame.local
set -euo pipefail

HOST="${1:?Usage: npm run deploy -- user@host}"
APP_DIR=/opt/frame

cd "$(dirname "$0")/.."
npm run bundle

# The Mac's image library (sharp) is unused here and would be the wrong binary for the Pi anyway.
rsync -az --delete --exclude 'node_modules/@img/' --exclude '.env*' .next/standalone/ "$HOST:$APP_DIR/"
ssh "$HOST" 'sudo systemctl restart frame.service kiosk.service'
echo "Deployed to $HOST"
