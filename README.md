# Frame

A touchscreen photo frame and home dashboard for a Raspberry Pi Zero 2 W and a 7" HDMI touchscreen.

- **Photos**: a shuffled slideshow, the biggest card. Swipe or use the arrows to change photo. Scan the QR code with a phone to add photos or calendars and change settings.
- **Weather and clock**: current conditions, a swipeable hourly strip, a 7-day forecast with chance and amount of rain or snow, and weather alerts, all from the [National Weather Service](https://www.weather.gov/documentation/services-web-api) (US only, no key).
- **Trains and buses**: live departures from the MBTA (subway, commuter rail and buses), or the NYC subway by changing one setting.
- **Calendar**: upcoming events from Google Calendar (or any iCal feed).

Tap any card to open it full screen (on the weather card, tap the top or "See more"; swipe the hourly strip or use its arrows).

An open card closes itself after 90 seconds without a touch.

At night (11 pm to 7 am unless you change it) the screen goes dark and the Pi turns the display's signal off. A tap wakes it for 5 minutes, and that tap never opens a card. Set the hours on the Settings tab. "Turn off now" there keeps the screen off until someone taps it, for when you go out.

Everything refreshes the moment the screen wakes.

To change settings on the frame itself, swipe down from the top edge or tap the small handle there. Text fields open an on-screen keyboard.

## How it works

- **Next.js 16 (App Router) + MUI.** Pages are rendered on the server and stream in card by card. Each card then refreshes itself from a small API route.
- **The Pi does very little work.** The server caches every upstream API in memory and shares it between page renders and API calls. A failed refresh keeps the last good data, and the card shows a warning icon.
- **Photos are resized on the phone** before upload (1920px JPEG plus a 480px thumbnail). The Pi only stores and serves files.
- **Display**: [Cog](https://github.com/Igalia/cog) (WPE WebKit) runs inside [labwc](https://labwc.github.io), a tiny compositor, with no desktop. That leaves room in the Zero 2 W's 512 MB.
- **Power**: while asleep the page stops polling and the slideshow pauses, so the Pi idles. `deploy/kiosk/screen-power` asks the dashboard whether the screen should be on, then `wlopm` turns the HDMI signal off or on; `swayidle` turns it on at a touch (the same tools Raspberry Pi OS uses for screen blanking). Bluetooth is switched off.
- **Time**: the Pi has no battery-backed clock, so it sets the time from the internet (NTP) at boot. The dashboard starts after the first sync, or after 90 seconds without Wi-Fi. All times are shown in `TIME_ZONE`, daylight saving included.

| Source | Refresh | Notes |
| --- | --- | --- |
| Weather | 5 min | NWS gridpoint forecast, latest station observation and active alerts |
| Trains and buses | 10 s (MTA 30 s) | MBTA V3 API (JSON) or MTA GTFS-Realtime (protobuf), no key needed |
| Calendar | 5 min | Secret iCal addresses added from the phone; repeating events are expanded |
| Photos and settings | 15 s | Read from the Pi itself; new uploads play next |

```
src/
  app/                 pages (/ dashboard, /manage) and API routes
  components/          ClockProvider, ExpandableCard, widgets/
  lib/                 shared types, dates, photo helpers
  lib/server/          config, cache, storage, weather, transit/{mbta,mta}, calendar, photos
  lib/client/          polling, slideshow, photo resizing and manage-page requests
deploy/                Pi setup script, systemd units, deploy script
```

## Develop

```bash
npm install
cp .env.example .env.local   # then edit
npm run dev
```

Open http://localhost:3000/?key=YOUR_ACCESS_KEY for the dashboard (without the key it has no QR code or settings) and http://localhost:3000/manage?key=YOUR_ACCESS_KEY for the phone page (photos, calendars and settings). `npm run preview` runs the production build the same way the Pi does.

## Configure

Photo timing, the screen schedule and calendars are set on the phone page or the frame. Everything else is an environment variable, documented in `.env.example`.

- **Station**: for the MBTA, set `MBTA_STOP_ID` (e.g. `place-pktrm`) and `STATION_NAME`. `MBTA_ROUTE_TYPES` picks the modes (buses are `3`). For NYC, set `TRANSIT_PROVIDER=mta`, `MTA_STOP_IDS` (e.g. `A27`) and `MTA_ROUTES` (e.g. `A,C,E`).
- **Weather**: set `LATITUDE`, `LONGITUDE` and `LOCATION_NAME`. weather.gov asks apps to name themselves in `NWS_USER_AGENT`.
- **Photo timing and screen hours**: on the Settings tab, on the phone page or on the frame itself. Hours are in `TIME_ZONE`. Turn the schedule off to keep the screen on around the clock.
- **Phone page**: set `PUBLIC_URL` to the address phones use to reach the Pi (e.g. `http://frame.local:3000`), and set `ACCESS_KEY` to 8 or more random letters and numbers. Both go into the QR code. Other devices on your Wi-Fi can view the dashboard, but only the frame's own screen shows the QR code and settings.
- **Calendars** are added on the phone page, not in settings: in Google Calendar, open Settings → your calendar → Integrate calendar, and paste "Secret address in iCal format". The address stays on the Pi; the phone page only shows each calendar's name. No Google sign-in is needed.

## Set up the Pi

1. Flash **Raspberry Pi OS Lite (64-bit)** with Raspberry Pi Imager. In its settings, set the hostname (e.g. `frame`), Wi-Fi, SSH and the time zone.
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

Photos and calendars live in `/var/lib/frame` (`photos/` and `settings.json`), so deploys never touch them.

If the screen stays blank, check `journalctl -u kiosk -u frame -e`. If the display stays lit (often blue, "No signal") while the frame sleeps, that screen doesn't power down on its own when HDMI stops; the black sleep screen still applies.
