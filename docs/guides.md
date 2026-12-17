# Tutorials and how-to guides

## Tutorial: preview the dashboard without any hardware

The dashboard is a single HTML page compiled into the ESP32-S3 firmware. `tools/dashboard_preview.mjs` serves that
exact page on your laptop with made-up `/state` data, which is how the screenshots in `docs/media/` were taken.

1. Install [Node.js](https://nodejs.org) 18 or newer. No `npm install` is needed.
2. From the repository root run one scenario:

   ```
   node tools/dashboard_preview.mjs ready
   ```

   Other scenarios: `overdue` (missed alert time plus a humidity warning), `refill` (week finished) and `setup`
   (no pack loaded yet).
3. Open http://localhost:8080. Set `PORT` to use another port.

Buttons send their POST requests and get a polite "Preview only" reply; nothing is saved, so the page will look the
same after every action.

## Tutorial: first week on real hardware

This follows the README's numbered set-up steps in the order you would do them at a bench.

1. **Flash** all three boards (README section 3) and check the three banner lines on their serial consoles.
2. **Pair** the FireBeetle with the pillbox (README section 4). The pillbox dashboard banner changes to "Healthcare station connected".
3. **Calibrate the carousel** in Settings > Carousel: jog until exactly one compartment passes the outlet, then save the step count and direction (`stepsPerSlot` is 512 for a typical 28BYJ-48 eighth-turn).
4. **Run the hand test** in Settings > Test mode with an empty carousel: clear the sensor for 1 s, hold a hand for 1.5 s, and check one compartment turns.
5. **Run the timer test** to see READY after 10 s and OVERDUE after 30 s, then stop test mode.
6. **Load the week**: Day 1 in compartment 1 through Day 7 in compartment 7, park the empty compartment 8 at the outlet, confirm the pack on the dashboard and type a short refill note per day.
7. **Set the daily times** (dose ready, then a later overdue alert), tick the check box and enable the schedule.
8. **Tap the card** on the RC522. The LCD pages through the week's status and the seven notes; the motor never moves.

## How to change the Wi-Fi and dashboard password

Edit the one string in `loadSettings()` in `PharmaVault_PBesp.ino` (8 to 32 printable characters, no spaces),
upload, then send `FORGET` and `SETUP` to the FireBeetle and pair it again with the new password. The same string
is the dashboard login password and the bridge handshake secret.

## How to edit the dashboard

1. Edit the HTML between `R"PVHTML(` and `)PVHTML"` in `01_PBesp_ESP32S3/PharmaVault_PBesp/PvDashboardHtml.h`.
2. Preview it with `node tools/dashboard_preview.mjs`.
3. Regenerate the compressed assets:

   ```
   python 01_PBesp_ESP32S3/PharmaVault_PBesp/web/build_web.py
   ```

4. Rebuild the sketch. A `static_assert` compares the HTML length with the generated header, so forgetting step 3
   usually fails the build. Run it even for same-length edits.

## How to join a home network as well

Settings > Wi-Fi > Join another network. The pillbox keeps its own `PharmaVault-...` network and also joins a 2.4 GHz
home network, where the dashboard is at `http://pharmavault.local` (mDNS).

## How to change the humidity alert

Settings > Storage limits accepts 30 to 90 %RH, the DHT11's rated range. The temperature window (20 to 30 °C) is a
compile-time constant in `PvPillboxSensors.h` (`MinDemoTemperature`, `MaxDemoTemperature`).

## How to build the MSP430 firmware without CCS

Code Composer Studio with the TI 21.6.2.LTS compiler is the supported build (the shipped `.out` and `.hex` came
from it). For a quick compile check, TI's free msp430-gcc also builds the sources unchanged:

```
msp430-elf-gcc -mmcu=msp430f5529 -I<support-files>/include -L<support-files>/include -Os main.c rc522.c -o pv.elf
```

The gcc image is about 14 KB of flash; flash the CCS image for anything you rely on.

## How to compile-check both ESP32 sketches from the command line

With [arduino-cli](https://arduino.github.io/arduino-cli/) and the esp32 core 3.3.12 installed:

```
arduino-cli compile -b esp32:esp32:esp32s3 01_PBesp_ESP32S3/PharmaVault_PBesp
arduino-cli compile -b esp32:esp32:dfrobot_firebeetle2_esp32e 02_ESPmsp_FireBeetle/PharmaVault_ESPmsp
```

The FireBeetle sketch refuses to build for an ESP32-S3 on purpose (`#error`), so a wrong board choice fails early.
