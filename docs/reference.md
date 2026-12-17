# Reference: PV1 protocol, bridge link and dashboard API

## PV1 frames (UART and TCP)

Every message between the three boards is one ASCII line:

```
PV1,<seq>,<TYPE>[,<field>...]*<CRC>\n
```

| Part | Rule |
| --- | --- |
| Body | 7 to 121 characters from `A-Z a-z 0-9 , _ - + .` only. No empty fields. |
| `seq` | `0` for unsolicited reports from the pillbox; 1-65535 for MSP430 requests. Replies echo the request's `seq`. |
| `CRC` | Four upper-case hex digits of CRC-16/CCITT-FALSE (init `0xFFFF`, poly `0x1021`, no final XOR) over the body. |
| Size | Whole frame under 128 bytes including `*CRC\n`. |

`pv_encode()` builds a frame and `pv_split()` validates the CRC, the character set and the field count before
splitting it in place. The same `PvProtocol.h` is compiled on all three boards (C99 on the MSP430, C++ on the ESP32s).

Example: `PV1,0,ENV,2640,6150,0*` + CRC.

### Pillbox to healthcare station (every ~5 s)

| Frame | Fields |
| --- | --- |
| `ENV,<temp_x100>,<rh_x100>,<flags>` | °C × 100 (`-32768` = unavailable), %RH × 100 (`65535` = unavailable), bit 0 temperature out of 20-30 °C, bit 1 humidity above limit, bit 2 sensor unavailable or readings stale |
| `BOX,<day>,<state>,<overdue>,<refill>` | Week day 0-7, day state (`NOT_DUE`, `READY`, `COMPLETED`, `MISSED`, `FAULT`, `PAUSED`, `TEST`, `TEST_OVERDUE`, ...), 0/1 overdue, 0/1 weekly refill due |
| `UI,<code>,<slot>` | LCD event: `DOSE_READY`, `DOSE_MOVING`, `DOSE_STEPS_DONE`, `MOTOR_FAULT`, `TEST_ROTATING`, `TEST_COMPLETE` |

### Healthcare station requests and pillbox replies

| Request | Reply |
| --- | --- |
| `READER,BOOT` / `READER,ONLINE` / `READER,EMPTY` | `ACK,OK,READER_BOOT` / `ACK,OK,READER_ONLINE` |
| `TAG,<uid>` or `LOGREQ,<uid>` (UID = 8, 14 or 20 hex digits) | `WEEK,<day>,<ACTIVE\|REFILL\|SETUP\|CLOCK>` |
| `MED,<day 1-7>` | `MED,<day>,<note as hex bytes>` (the note is hex-encoded so any printable ASCII survives the strict PV1 character set; blank notes come back as "Not set") |
| `CLEAR,<uid>` | `ACK,OK,CARD_REMOVED` |
| `ENV,...` from the MSP | `ACK,ERR,LOCAL_SENSORS_ONLY` (the sensors moved to the pillbox) |
| anything else | `ACK,ERR,BAD_COMMAND` |

The MSP430 keeps a small command queue, retries each request up to three times with the same `seq`, and shows
"No reply" or "ESP32 link error" on the LCD when the pillbox does not answer.

## Bridge link (FireBeetle to ESP32-S3)

- The S3 runs an access point `PharmaVault-<12 hex chip id>` (WPA2, default password `PharmaVault67`) at 192.168.4.1 and listens on **TCP 4210**.
- The FireBeetle joins it and opens the socket. Its first line must be `PVB1 <wifi password>` within 3 s or the S3 closes the connection.
- Both sides send heartbeats every 2 s; a link that has been silent for 8 s is closed and re-dialled.
- Only complete, CRC-valid PV1 frames are forwarded. A queued frame older than 3 s is dropped, and a reconnect discards partial frames, so nothing stale is replayed.

FireBeetle USB console (115200, Newline): `SETUP` runs the pairing wizard, `?` prints link status and frame
counters, `CANCEL` aborts the wizard and `FORGET` clears the saved pair.

## Dashboard HTTP API (ESP32-S3)

Every route uses HTTP Basic auth (user `demo`, password = the Wi-Fi password). Every POST is
`application/x-www-form-urlencoded`, must include `token` from the latest `GET /state` (single use, 60 s lifetime)
and, for settings and motor actions, `confirm=1` (the dashboard always sends it). A stale or reused token returns **409**.

| Method and path | Parameters | Effect |
| --- | --- | --- |
| `GET /` | | Gzipped dashboard page |
| `GET /mascot.webp` | | Mascot image |
| `GET /state` | | Full JSON status (see below) |
| `POST /clock/auto` | `epoch` | Sync from the browser clock when unsynced or drifted |
| `POST /clock` | `epoch` | Set the clock manually; pauses the schedule |
| `POST /schedule/save` | `dueMinute`, `alertMinute` (minutes after midnight, alert later than due) | Save the daily times |
| `POST /schedule/mode` | `enabled` (0/1) | Enable or pause the daily schedule |
| `POST /stepper/save` | `stepsPerSlot`, `direction`, `verified` | Save one-compartment travel |
| `POST /stepper/jog` | `steps`, `clear` | Jog the carousel while calibrating |
| `POST /stepper/align` | `slot` (1-8), `handled`, `verified` | Record which compartment is at the outlet |
| `POST /week/refill` | `filled`, `parked` | Confirm a refilled seven-day pack |
| `POST /refill/instructions` | `day1` ... `day7` (≤ 48 printable ASCII, no `"` or `\`) | Save the LCD refill notes |
| `POST /test/mode` | `enabled`, `timed` | Start/stop the IR motor test or the 10 s / 30 s timer test |
| `POST /limits` | `rhMax` (30-90) | Humidity alert threshold, within the DHT11's rated range |
| `POST /wifi` | `ssid`, `password` | Also join a 2.4 GHz home network (`http://pharmavault.local`) |
| `POST /wifi/forget` | | Forget the home network |

### `/state` fields (abridged)

```json
{
  "token": "9f3c...", "bridgeOnline": true, "temp": 2640, "rh": 6150, "envFlags": 0,
  "epoch": 1797525290, "clockSynced": true, "timezone": "Asia/Singapore",
  "scheduleEnabled": true, "dueMinute": 480, "alertMinute": 540, "systemStatus": "Today's assigned compartment is ready...",
  "positionKnown": true, "currentSlot": 3, "stepsPerSlot": 512, "stepperVerified": true,
  "weekConfigured": true, "weekStartDay": 20802, "weekDay": 4, "weekRefillDue": false,
  "irRaw": 1, "irStable": true, "handArmed": true, "tag": "04A31F6B",
  "refillInstructions": ["...", "...", "...", "...", "...", "...", "..."],
  "today": {"day": 20805, "slot": 4, "status": "READY", "overdue": false, "preparedAt": 0, "completedAt": 0},
  "history": [{"day": 20802, "slot": 1, "status": "COMPLETED", "overdue": false, "...": "..."}],
  "alerts": []
}
```

Days are counted from 1970-01-01 in Singapore time (UTC+8); `epoch` is Unix seconds.
`tools/dashboard_preview.mjs` shows a complete, realistic example of every field.
