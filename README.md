# PharmaVault

**A two-station smart pill dispenser: an ESP32-S3 pillbox that releases one day's medicine when a hand is held over it, and an MSP430 healthcare station that shows the week's status and refill notes on an LCD when an NFC card is tapped. The two talk over the pillbox's own Wi-Fi.**

![Dashboard walkthrough](docs/media/dashboard-walkthrough.gif)

> Team project (Team P1-7, SIT CEG2001/2002: Sensors and Control, Embedded Systems Design), built in November 2026. Malcolm Liew Jia En wrote the hardware timers, IR sampling ISR, clock sync and the web dashboard, designed and 3D-printed the PETG enclosure and carousel, and calibrated the thermistor. Contributor per section is marked in the source headers.

## For recruiters

PharmaVault is a three-microcontroller embedded system. A patient pillbox (ESP32-S3) runs a fail-safe daily dose state machine, drives a stepper carousel, reads temperature and humidity sensors and serves a password-protected web dashboard from its own Wi-Fi access point. A separate healthcare station (MSP430 + FireBeetle ESP32) reads NFC cards and talks to the pillbox through a CRC-checked serial protocol tunnelled over authenticated TCP.

**Skills demonstrated**

- **Languages:** C99 (MSP430), C++20 (Arduino-ESP32), JavaScript/HTML/CSS (dashboard), Python (asset build), Node.js (preview tool).
- **Platforms and tools:** ESP32-S3 and ESP32 on Arduino-ESP32 3.3, TI MSP430F5529 with Code Composer Studio and msp430-gcc, ESP-IDF timers, NVS flash, Wi-Fi soft-AP, DNS and mDNS.
- **Techniques:** interrupt-driven UART/SPI drivers, hardware-timer ISRs, a custom framed protocol with CRC-16, a store-before-actuate safety lockout, one-time CSRF-style tokens on a microcontroller web server, ADC calibration with the NTC Beta equation, low-power (LPM0) main loop, gzip-embedded single-page UI.

## System architecture

```mermaid
flowchart LR
  subgraph PB["Patient pillbox"]
    S3["ESP32-S3 (PBesp)<br/>schedule, journal, dashboard,<br/>Wi-Fi access point"]
    IR["IR hand sensor"] --> S3
    ENV["NTC + DHT11"] --> S3
    S3 --> MOT["ULN2003 + 28BYJ-48<br/>8-slot carousel"]
  end
  subgraph HC["Healthcare station"]
    FB["FireBeetle ESP32-E (ESPmsp)<br/>Wi-Fi to UART bridge"]
    MSP["MSP430F5529<br/>+ Booster LCD/LEDs"]
    NFC["RC522 NFC"] --> MSP
    FB <-- "UART 9600<br/>PV1 frames" --> MSP
  end
  User["Browser"] -- "HTTP, Basic auth" --> S3
  FB <-- "TCP 4210<br/>PVB1 handshake" --> S3
```

More diagrams (dose state machine, NFC sequence, module map) are in [docs/architecture.md](docs/architecture.md).

## Features

- **Hand-triggered dispensing.** At the daily time the day's compartment becomes READY. Holding a hand over the IR sensor for 1.5 s (after 1 s clear) turns the carousel one compartment.
- **Safe by default.** One attempt per day; the attempt is saved to flash before the motor coils energise, so a power cut mid-move becomes a FAULT that needs a person, never a double dose. The motor only turns when the right compartment is next.
- **Seven-day pack.** Day 1-7 compartments plus an empty parking slot, an eight-day dose journal, overdue alerts and a weekly refill prompt.
- **Storage monitoring.** NTC thermistor (calibrated ADC millivolts) and DHT11 every ~5 s, with alerts outside 20-30 °C or above the humidity limit.
- **Offline web dashboard** at `http://pharmavault`: today's status, week progress, sensor readings, refill notes, carousel calibration, hand and timer test modes, Wi-Fi settings. One 73 KB HTML file served gzipped from flash, no internet needed.
- **NFC healthcare station.** Tapping the pillbox's card shows the week's status and seven refill notes on a 16x2 LCD, paged 16 characters at a time. A tap can never dispense.
- **Robust link.** CRC-16 frames with strict parsing on every hop, retries with sequence numbers, heartbeats, stale-data timeouts on the LCD.

## Tech stack

| Layer | Technology |
| --- | --- |
| Pillbox MCU | ESP32-S3, Arduino-ESP32 core 3.3.12, `WebServer`, `DNSServer`, `ESPmDNS`, `Preferences` (NVS) |
| Bridge MCU | DFRobot FireBeetle 2 ESP32-E (DFR0654) |
| Healthcare MCU | TI MSP430F5529 LaunchPad, CEG2002 Booster Board, TI compiler 21.6.2.LTS |
| Sensors and actuators | IR obstacle sensor, 10 kΩ B3950 NTC, DHT11, 28BYJ-48 + ULN2003, RC522 (MFRC522) |
| Dashboard | Vanilla HTML/CSS/JS, gzipped into a C header by `web/build_web.py` |

## Visual demo

**Hardware demo video:** [youtu.be/JTCHQ3BLkeE](https://youtu.be/JTCHQ3BLkeE) is the team's video of the built hardware.

The screenshots below are the real dashboard page from
the firmware, served by `tools/dashboard_preview.mjs` with sample data (see [docs/guides.md](docs/guides.md)).
Full recording: [docs/media/dashboard-walkthrough.mp4](docs/media/dashboard-walkthrough.mp4).

| Dose ready | Overdue with humidity alert |
| --- | --- |
| ![Dose ready](docs/media/dashboard-ready.png) | ![Overdue](docs/media/dashboard-overdue.png) |
| **Weekly refill due** | **First-time setup** |
| ![Refill](docs/media/dashboard-refill.png) | ![Setup](docs/media/dashboard-setup.png) |
| **Settings** | **Phone layout** |
| ![Settings](docs/media/settings.png) | ![Mobile](docs/media/dashboard-mobile.png) |

Dose history: [docs/media/dashboard-history.png](docs/media/dashboard-history.png).

## Documentation

| Document | Contents |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | System diagram, firmware modules, dose state machine, NFC sequence, design reasons |
| [docs/wiring.md](docs/wiring.md) | Wiring diagrams and pin tables for both stations |
| [docs/reference.md](docs/reference.md) | PV1 frame protocol, bridge link, dashboard HTTP API and `/state` JSON |
| [docs/guides.md](docs/guides.md) | Preview the dashboard without hardware, first-week tutorial, how-to guides |
| [docs/troubleshooting.md](docs/troubleshooting.md) | Symptom table and FAQ |
| `WIRING.txt`, `TEST_AND_DEMO.txt`, `SOURCES.txt` | Original bench sheets, test procedure and references |

## Repository layout

| Folder | What it is | Board / tool |
| --- | --- | --- |
| `01_PBesp_ESP32S3/PharmaVault_PBesp/` | Pillbox firmware and dashboard | ESP32S3 Dev Module, Arduino IDE |
| `02_ESPmsp_FireBeetle/PharmaVault_ESPmsp/` | Wi-Fi to UART bridge | FireBeetle 2 ESP32-E, Arduino IDE |
| `03_Healthcare_MSP430/PharmaVault_Healthcare_MSP430/` | Healthcare station source, CCS project and prebuilt firmware | MSP430F5529, Code Composer Studio |
| `tools/` | `dashboard_preview.mjs`: run the dashboard on a laptop with sample data | Node.js 18+ |
| `docs/` | Documentation and media | |

The [archived wired edition with team credits](https://github.com/nyx-ulrix/PharmaVault_NFC_Fill/tree/ab0dd58c3d40fb02b74a938d62b9b5845f984edd/04_WIRED_BACKUP) remains in Git history.

**Editing the dashboard.** The page lives in `PvDashboardHtml.h`. After changing it or `web/mascot.webp`, run `python 01_PBesp_ESP32S3/PharmaVault_PBesp/web/build_web.py` and rebuild the sketch. See [docs/guides.md](docs/guides.md).

## Default passwords

| What | Value |
| --- | --- |
| Pillbox Wi-Fi name | `PharmaVault-` + 12 hex digits from the chip (printed on the serial monitor) |
| Pillbox Wi-Fi password | `PharmaVault67` |
| Dashboard | http://pharmavault (or http://192.168.4.1) |
| Dashboard on your home Wi-Fi | http://pharmavault.local |
| Devices at once | 4 on the pillbox Wi-Fi, including the FireBeetle bridge |
| Dashboard login | username `demo`, password `PharmaVault67` |

The password is set in `loadSettings()` in `PharmaVault_PBesp.ino`. To change it, edit that one string (8 to 32 characters, no spaces), upload again, and re-pair the FireBeetle with the new password.

## 1. Install the tools

**Arduino IDE (both ESP32 boards)**

1. Install [Arduino IDE 2](https://www.arduino.cc/en/software).
2. In Preferences, add this Boards Manager URL:
   `https://espressif.github.io/arduino-esp32/package_esp32_index.json`
3. In Boards Manager, install **esp32 by Espressif Systems**, version **3.3.12**.

No extra libraries are needed. The DHT driver is included in the sketch folder.

**Code Composer Studio (MSP430)**

1. Install [CCStudio](https://www.ti.com/tool/CCSTUDIO) with MSP430 support.
2. To build from source, use the TI MSP430 compiler **21.6.2.LTS**. You can skip this if you load the prebuilt `Firmware/PharmaVault_Healthcare_MSP430.out`.

## 2. Wire it

Power everything off first. Full details are in `WIRING.txt`.

**Pillbox (ESP32-S3)**

| Part | Connection |
| --- | --- |
| ULN2003 IN1 to IN4 | GPIO5, 6, 7, 8 |
| ULN2003 power | A verified pillbox-local 5 V rail and common S3/driver ground |
| IR sensor | VCC 3V3, GND, OUT to GPIO14 (active LOW) |
| NTC 10 kΩ B3950 | GPIO13 (firmware holds it at 3.3 V) to 10 kΩ fixed resistor to junction to NTC to GND. Junction to GPIO1 (ADC1_CH0) |
| DHT11 | VCC 3V3, GND, DATA to GPIO2 |

**Healthcare station (MSP430 + FireBeetle)**

| Part | Connection |
| --- | --- |
| MSP P3.3 TX (H2.4) | FireBeetle GPIO16 RX (D11) |
| FireBeetle GPIO17 TX (D10) | MSP P3.4 RX (H2.3) |
| MSP GND (H2.20 / H2.22) | FireBeetle GND |
| RC522 | 3V3, GND, MOSI P3.0, MISO P3.1, SCK P3.2, SDA/SS P2.3, RST P1.6 |
| LCD | Booster header H3 |

Do not use the FireBeetle's printed TX/RX pins (GPIO1/3), because those are its USB serial.

## 3. Upload the firmware

Plug in one board at a time so you can tell the COM ports apart.

**Pillbox:** open `01_PBesp_ESP32S3/PharmaVault_PBesp/PharmaVault_PBesp.ino` and choose board **ESP32S3 Dev Module**. Turn **USB CDC On Boot** on if you use the S3's native USB port. Upload with **Erase All Flash** off, so the saved schedule and dose history are kept. Then open the Serial Monitor at 115200 baud and expect:

```
PHARMAVAULT PBesp wireless 2 (local sensors)
```

Send `?` at any time to print the Wi-Fi name, the password and the dashboard address.

**Bridge:** open `02_ESPmsp_FireBeetle/PharmaVault_ESPmsp/PharmaVault_ESPmsp.ino` and choose board **FireBeetle 2 ESP32-E** (`esp32:esp32:dfrobot_firebeetle2_esp32e`). Upload, then open the Serial Monitor at 115200 baud with line ending **Newline**. Expect `PHARMAVAULT wireless bridge 1`.

**MSP430:** in CCS, use File > Import Projects and pick `03_Healthcare_MSP430/PharmaVault_Healthcare_MSP430` once. Build, choose Run > Debug and press **Resume**. The healthcare project README describes the included firmware and loading options. Its USB application console runs at 9600 baud and should show `PHARMAVAULT healthcare MSP430 ready (wireless provider 1)`.

## 4. Pair the bridge (once)

1. On the pillbox Serial Monitor, send `?` and copy the **Wi-Fi name** (`PharmaVault-XXXXXXXXXXXX`).
2. On the FireBeetle Serial Monitor, send `SETUP`.
3. Enter the Wi-Fi name, then the password `PharmaVault67`.
4. Wait for `Pair saved` and `BRIDGE ONLINE`. The pairing is kept through restarts. Send `FORGET` to clear it, or `?` to see the link status.

## 5. Set up the dispenser

1. Connect the laptop to the `PharmaVault-...` Wi-Fi (password `PharmaVault67`). Windows may say "No Internet"; stay connected.
2. Open **http://pharmavault** (type the `http://`, or the browser may search for it instead). If that fails, use http://192.168.4.1 and log in as `demo` / `PharmaVault67`.
3. Check that the dashboard shows the correct Singapore date and time. It requests clock sync from the browser when needed. Set the daily dose time and the later overdue alert time.
4. Confirm the carousel's current compartment. Slot 8 is the empty parking position.
5. Load the seven compartments, record the new pack, and type the Day 1 to Day 7 refill instructions.
6. Enable the schedule.

## Daily use

- At the daily time, that day's compartment becomes READY. The motor does not move yet.
- Hold a hand over the IR sensor for 1.5 s, after it has seen nothing for 1 s. The carousel then turns one compartment.
- Tilt the dispenser so the pills slide out of the exit slot.
- One scheduled attempt per day. At the alert time an eligible, uncollected dose becomes overdue and can still be collected until midnight. Inspect missed or uncertain doses and confirm the physical alignment before continuing. A completed entry records the commanded motor steps. The firmware cannot sense tilting, pill passage or ingestion.
- After day 7, the dashboard asks for a weekly refill.
- Tap the NFC tag on the RC522 reader to show the week's status and refill instructions on the LCD. A tap never dispenses anything.
- Temperature (NTC) and humidity (DHT11) are read about every 5 s. Warnings show on the dashboard and the LCD.

`TEST_AND_DEMO.txt` covers a quick test mode (10 s READY, 30 s OVERDUE) for demos.

## Troubleshooting

More symptoms and a FAQ are in [docs/troubleshooting.md](docs/troubleshooting.md).


| Problem | Check |
| --- | --- |
| No COM port | Use a data USB cable and check Device Manager > Ports for the USB chip. |
| Dashboard won't load | Laptop on the `PharmaVault-...` Wi-Fi with automatic IP, using `http://pharmavault` or `http://192.168.4.1`. Turn off mobile data so the phone asks the pillbox for the name. |
| `BRIDGE OFFLINE` | FireBeetle powered, paired with the right Wi-Fi name, and password `PharmaVault67`. |
| MSP LCD shows stale data | FireBeetle link down, or the MSP430 stopped at `main` in the debugger (press Resume). |
| Board resets while the motor turns | The USB supply is too weak for the motor. Use a better cable or port. |
