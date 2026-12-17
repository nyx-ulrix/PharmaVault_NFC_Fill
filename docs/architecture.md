# Architecture

PharmaVault is three microcontrollers in two physically separate stations. The **patient pillbox** owns every
sensor, the motor, the schedule and the dose journal, so it keeps working if the healthcare station is switched
off. The **healthcare station** is a read-only window onto the pillbox: it shows readings and refill notes on an
LCD when the pillbox's NFC card is tapped, and it can never make the motor move.

## System diagram

```mermaid
flowchart LR
  subgraph PB["Patient pillbox"]
    direction TB
    S3["ESP32-S3 (PBesp)<br/>schedule, journal, web server,<br/>Wi-Fi access point"]
    IR["IR hand sensor<br/>GPIO14"] --> S3
    NTC["10k NTC divider<br/>GPIO1 ADC / GPIO13 supply"] --> S3
    DHT["DHT11<br/>GPIO2"] --> S3
    S3 --> ULN["ULN2003 driver<br/>GPIO5-8"] --> MOT["28BYJ-48 stepper<br/>8-slot carousel"]
    NVS[("NVS flash<br/>settings + 8-day journal")] <--> S3
  end
  subgraph HC["Healthcare station"]
    direction TB
    FB["FireBeetle 2 ESP32-E (ESPmsp)<br/>Wi-Fi to UART bridge"]
    MSP["MSP430F5529 LaunchPad<br/>+ CEG2002 Booster"]
    RC["RC522 NFC reader<br/>SPI on P3.0-P3.2"] --> MSP
    MSP --> LCD["16x2 LCD + LEDs<br/>Booster H3"]
    FB <-- "UART 9600 8N1<br/>PV1 frames" --> MSP
  end
  Phone["Laptop / phone browser"] -- "HTTP + Basic auth<br/>http://pharmavault" --> S3
  FB <-- "TCP 4210 over the<br/>PharmaVault-XXXX AP" --> S3
```

## Firmware modules

| Board | File | Role |
| --- | --- | --- |
| ESP32-S3 | `PharmaVault_PBesp.ino` | `PharmaVault` class: clock, daily schedule, week pack, stepper, IR gesture, web API, PV1 provider |
| ESP32-S3 | `PvPillboxSensors.h` | NTC (calibrated ADC millivolts, Beta equation) and DHT11 sampling, storage-limit flags |
| ESP32-S3 | `DHT.cpp/.h` | Vendored Adafruit DHT driver (MIT, licence alongside) |
| ESP32-S3 | `PvDashboardHtml.h` | The single-page dashboard; `web/build_web.py` gzips it into `PvDashboardGz.h` |
| ESP32-S3 | `PvWirelessSerial.h` | TCP listener on port 4210 that accepts one authenticated bridge |
| Both ESP32s | `PvTcpChannel.h`, `PvBridgeCore.h` | Framed TCP channel: `PVB1 <password>` handshake, heartbeats, 8 s link timeout, 3 s frame TTL |
| All three | `PvProtocol.h` | PV1 frame encode/split with CRC-16/CCITT-FALSE, strict number parsers |
| FireBeetle | `PharmaVault_ESPmsp.ino` | Pairing wizard over USB serial, UART2 <-> TCP forwarding |
| MSP430 | `main.c` | UART ISR, command queue with retries, LCD pages, NFC polling, stale-data timeouts |
| MSP430 | `rc522.c/.h` | Bit-level RC522 driver over USCI_B0 SPI |

## Daily dose state machine

The pillbox keeps one record per calendar day (Singapore time) in an eight-entry ring journal in NVS.

```mermaid
stateDiagram-v2
  [*] --> NOT_DUE
  NOT_DUE --> READY: daily dose time reached 
  READY --> ATTEMPTED: hand held 1.5 s after 1 s clear (lockout saved first)
  ATTEMPTED --> COMPLETED: commanded steps finished
  ATTEMPTED --> FAULT: power loss or reboot mid-move 
  READY --> READY: alert time passes (overdue, still collectable)
  READY --> MISSED: midnight with no dispense
  COMPLETED --> [*]
  FAULT --> [*]: inspect manually
  MISSED --> [*]
```

Rules that keep it safe:

- One automatic attempt per day. A failed or uncertain attempt (`ATTEMPTED`, `FAULT`) blocks retries until a person inspects it.
- The motor only turns when today's compartment is the next one (`currentSlot == expectedPosition()`). Otherwise the dashboard asks for a manual alignment.
- Every state-changing web request carries a one-time token that expires after 60 s, so two open tabs cannot both rotate the carousel.
- "Completed" means the motor finished its commanded steps. Tilting, pill passage and ingestion are not sensed, and the UI says so.

## NFC tap flow

```mermaid
sequenceDiagram
  participant Card as NFC card
  participant MSP as MSP430
  participant FB as FireBeetle
  participant S3 as ESP32-S3
  Card->>MSP: present UID (RC522 poll)
  MSP->>FB: PV1,seq,TAG,<uid>*CRC (UART)
  FB->>S3: same frame (TCP 4210)
  S3-->>MSP: PV1,seq,WEEK,<day>,<ACTIVE|REFILL|SETUP|CLOCK>
  loop day 1..7
    MSP->>S3: PV1,seq,MED,<day>
    S3-->>MSP: PV1,seq,MED,<day>,<hex-encoded note>
  end
  MSP->>MSP: page each 16-char segment on the LCD (~2.5 s)
  Note over MSP,S3: A tap never moves the motor or confirms a refill.
```

Every 5 s the pillbox also pushes `PV1,0,ENV,<temp_x100>,<rh_x100>,<flags>` and
`PV1,0,BOX,<day>,<state>,<overdue>,<refill>` so the LCD shows live readings. The MSP430 marks either block stale
after its own timeout, rather than showing an old value as current.

## Why it is split this way

- **Independence.** The first build ran the sensors through the MSP430 over a UART cable between the stations. Moving every sensor to the S3 and replacing the cable with Wi-Fi means the pillbox is a complete product on its own.
- **No trust in the radio.** All frames are CRC-checked, length-limited and character-whitelisted on every hop; the bridge drops partial frames on reconnect instead of replaying them.
- **Small, inspectable UI.** The dashboard is one HTML file (73 KB, 20 KB gzipped) served from flash, with no external requests, so it works on the pillbox's own offline access point.
