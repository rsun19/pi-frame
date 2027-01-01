#!/usr/bin/env bash
# One-time setup on the Pi (Raspberry Pi OS Lite, 64-bit). Run as your normal user:
#   bash ~/frame-setup/deploy/setup-pi.sh
# Safe to run again: it never overwrites an existing /etc/frame.env.
set -euo pipefail

APP_DIR=/opt/frame
DATA_DIR=/var/lib/frame
ENV_FILE=/etc/frame.env
RUN_USER="${SUDO_USER:-$USER}"
HERE="$(cd "$(dirname "$0")" && pwd)"

echo "==> Installing Node.js, the kiosk (labwc + Cog), screen sleep tools and zram"
sudo apt-get update
sudo apt-get install -y --no-install-recommends nodejs cog labwc swayidle wlopm zram-tools curl rsync

if ! node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 20 || (a === 20 && b >= 9) ? 0 : 1)'; then
  echo "Node $(node -v) is too old: Next.js needs 20.9 or newer. Install a newer Node (e.g. from NodeSource) and rerun." >&2
  exit 1
fi

echo "==> Creating $APP_DIR and $DATA_DIR"
sudo install -d -o "$RUN_USER" -g "$RUN_USER" "$APP_DIR" "$DATA_DIR"

if [ ! -f "$ENV_FILE" ]; then
  echo "==> Writing $ENV_FILE from .env.example (edit it next)"
  sed "s|^DATA_DIR=.*|DATA_DIR=$DATA_DIR|" "$HERE/../.env.example" | sudo tee "$ENV_FILE" >/dev/null
  sudo chown "root:$RUN_USER" "$ENV_FILE"
  sudo chmod 640 "$ENV_FILE"
fi

echo "==> Compressed swap in RAM (zram) so memory spikes don't freeze the Pi"
printf 'ALGO=zstd\nPERCENT=50\n' | sudo tee /etc/default/zramswap >/dev/null
sudo systemctl restart zramswap

echo "==> Network time: start the dashboard after the first sync, or after 90 s without Wi-Fi"
sudo timedatectl set-ntp true
sudo mkdir -p /etc/systemd/system/systemd-time-wait-sync.service.d
printf '[Service]\nTimeoutStartSec=90\n' | sudo tee /etc/systemd/system/systemd-time-wait-sync.service.d/timeout.conf >/dev/null
sudo systemctl enable systemd-time-wait-sync.service

echo "==> Saving power: Bluetooth off (Wi-Fi is all the frame needs)"
BOOT_CONFIG=/boot/firmware/config.txt
if [ -f "$BOOT_CONFIG" ] && ! grep -q '^dtoverlay=disable-bt' "$BOOT_CONFIG"; then
  echo 'dtoverlay=disable-bt' | sudo tee -a "$BOOT_CONFIG" >/dev/null
fi
sudo systemctl disable --now hciuart.service bluetooth.service 2>/dev/null || true

echo "==> Letting $RUN_USER use the screen and touch input"
sudo usermod -aG video,render,input "$RUN_USER"
sudo install -d /etc/frame/kiosk
sudo install -m 644 "$HERE/kiosk/rc.xml" "$HERE/kiosk/autostart" /etc/frame/kiosk/
sudo install -m 755 "$HERE/kiosk/screen-power" /etc/frame/kiosk/

echo "==> Installing services"
for unit in frame.service kiosk.service; do
  sed "s|__USER__|$RUN_USER|" "$HERE/$unit" | sudo tee "/etc/systemd/system/$unit" >/dev/null
done
sudo systemctl daemon-reload
sudo systemctl enable frame.service kiosk.service

echo
echo "Done. Next:"
echo "  1. sudo nano $ENV_FILE   (location, station, ACCESS_KEY, PUBLIC_URL)"
echo "  2. From your computer, in the project folder: npm run deploy -- $RUN_USER@$(hostname).local"
