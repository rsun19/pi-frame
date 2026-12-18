# Frame

A touchscreen photo frame and home dashboard for a Raspberry Pi Zero 2 W and a 7" HDMI touchscreen.

- **Photos**: a shuffled slideshow, the biggest card. Add photos by scanning a QR code with a phone.
- **Weather and clock**: current conditions, hourly and 7-day forecast ([Open-Meteo](https://open-meteo.com), no key).
- **Trains**: live departures from the MBTA, or the NYC subway by changing one setting.
- **Calendar**: upcoming events from Google Calendar (or any iCal feed).

Tap any card to open it full screen. It closes itself after 90 seconds without a touch.

## How it works

- **Next.js 16 (App Router) + MUI.** Pages are rendered on the server and stream in card by card. Each card then refreshes itself from a small API route.
- **The Pi does very little work.** The server caches every upstream API in memory and shares it between page renders and API calls. A failed refresh keeps the last good data, and the card shows a warning icon.
- **Photos are resized on the phone** before upload (1920px JPEG plus a 480px thumbnail). The Pi only stores and serves files.
- **Display**: [Cog](https://github.com/Igalia/cog) (WPE WebKit) draws straight to the screen with no desktop, which leaves room in the Zero 2 W's 512 MB.

| Source | Refresh | Notes |
| --- | --- | --- |
| Weather | 10 min | Open-Meteo |
| Trains | 20 s | MBTA V3 API (JSON) or MTA GTFS-Realtime (protobuf), no key needed |
| Calendar | 5 min | Secret iCal addresses; repeating events are expanded |
| Photos | 60 s | New uploads play next |

```
src/
  app/                 pages (/ dashboard, /upload) and API routes
  components/          ClockProvider, ExpandableCard, widgets/
  lib/                 shared types, dates, photo helpers
  lib/server/          config, cache, weather, transit/{mbta,mta}, calendar, photos
  lib/client/          polling, slideshow and photo-resizing hooks
deploy/                Pi setup script, systemd units, deploy script
```

## Develop

```bash
npm install
cp .env.example .env.local   # then edit
npm run dev
```

Open http://localhost:3000 for the dashboard and http://localhost:3000/upload?key=YOUR_UPLOAD_KEY for the upload page. `npm run preview` runs the production build the same way the Pi does.

## Configure

All settings are environment variables. `.env.example` documents each one.

- **Station**: for the MBTA, set `MBTA_STOP_ID` (e.g. `place-pktrm`) and `STATION_NAME`. For NYC, set `TRANSIT_PROVIDER=mta`, `MTA_STOP_IDS` (e.g. `A27`) and `MTA_ROUTES` (e.g. `A,C,E`).
- **Calendar**: in Google Calendar, open Settings → your calendar → Integrate calendar, and copy "Secret address in iCal format" into `CALENDAR_ICS_URLS`. Separate several with commas. No Google sign-in is needed on the Pi.
- **Uploads**: set `PUBLIC_URL` to the address phones use to reach the Pi (e.g. `http://frame.local:3000`), and set `UPLOAD_KEY` to a random string. Both go into the QR code.

## Set up the Pi

1. Flash **Raspberry Pi OS Lite (64-bit)** with Raspberry Pi Imager. In its settings, set the hostname (e.g. `frame`), Wi-Fi and SSH.
2. Connect the screen with a mini-HDMI cable. Plug its touch USB into the Zero's **USB** port (not PWR), with an OTG adapter if needed.
3. Copy the setup files over and run the setup script:
   ```bash
   ssh pi@frame.local mkdir -p frame-setup
   scp -r deploy .env.example pi@frame.local:frame-setup/
   ssh -t pi@frame.local bash frame-setup/deploy/setup-pi.sh
   ```
4. Edit the settings on the Pi: `sudo nano /etc/frame.env`.
5. Deploy from your computer, and again after every change:
   ```bash
   npm run deploy -- pi@frame.local
   ```

Photos live in `/var/lib/frame/photos`, so deploys never touch them.

If the screen stays blank, check `journalctl -u kiosk -u frame -e`. Cog's screen-only mode depends on the display's drivers. If it won't start, running the kiosk service as root, or using Chromium under the `cage` compositor, are the usual fallbacks.
