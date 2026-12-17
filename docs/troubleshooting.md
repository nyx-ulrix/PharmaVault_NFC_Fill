# Troubleshooting and FAQ

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| No COM port appears | Charge-only USB cable. Use a data cable and look under Device Manager > Ports. |
| S3 prints nothing after upload | Native USB port with **USB CDC On Boot** off. Turn it on, or use the UART USB port. |
| `http://pharmavault` does not load | Laptop not on the `PharmaVault-...` network, or the browser searched for the word. Type the `http://`, or use `http://192.168.4.1`. On a phone, turn off mobile data so DNS goes to the pillbox. |
| Windows says "No Internet" | Expected: the pillbox network is offline by design. Stay connected. |
| Login box keeps reappearing | User is `demo`, password is the Wi-Fi password (`PharmaVault67` unless changed). |
| "Someone else just made a change" (409) | The one-time token expired (60 s) or another tab used it. Wait for the next status refresh and retry. |
| Dashboard says `BRIDGE OFFLINE` | FireBeetle unpowered, paired with another pillbox, or wrong password. Send `?` on its console; `FORGET` then `SETUP` to re-pair. |
| Bridge ONLINE but the LCD never updates | UART wiring: FireBeetle D10/GPIO17 to MSP P3.4, MSP P3.3 to D11/GPIO16, common GND. Or the MSP430 is halted at `main` in the debugger: press Resume. |
| LCD shows "No reply" after a tap | MSP P3.3 TX to FireBeetle GPIO16 is open, or the bridge is offline. |
| LCD shows "PB T/RH stale" | No ENV frame for a while. Check the link; the pillbox sends one every ~5 s. |
| Temperature "unavailable" | NTC divider open or GPIO13 not wired to the fixed resistor. The firmware reports a fault instead of a plausible 0 °C. |
| Humidity "unavailable" | DHT11 DATA not on GPIO2, or the module needs 3V3 and GND. |
| Board resets when the motor turns | Supply too weak for the 28BYJ-48. Give the ULN2003 its own 5 V rail with a common ground. |
| Carousel turns the wrong amount | Re-run the step calibration in Settings > Carousel and save; confirm the outlet position afterwards. |
| "Rotation blocked: today's compartment is not next" | A day was missed or the carousel was moved by hand. Remove the missed doses, align the compartment before today's and confirm it. |
| Build error "Dashboard HTML changed" | Run `python 01_PBesp_ESP32S3/PharmaVault_PBesp/web/build_web.py` and rebuild. |
| Build error "Select FireBeetle 2 ESP32-E" | The bridge sketch was compiled for the S3. Pick the FireBeetle board. |
| Schedule and history vanished after upload | **Erase All Flash** was on. Leave it off. |

## FAQ

**Does the dispenser know the patient took the pills?**
No. "Completed" means the motor finished its commanded steps. Tilting, pill passage and swallowing are not
sensed, and the dashboard says so.

**What happens after a power cut in the middle of a dispense?**
The attempt is written to flash before the motor coils are energised. On reboot that record becomes `FAULT`, the
carousel position is marked unknown, and nothing retries automatically until someone inspects it.

**Can the NFC tap dispense medicine?**
No. The healthcare station only reads status and refill notes. It has no command that moves the motor.

**Does it need the internet?**
No. The pillbox runs its own access point, DNS name and web server. Joining a home network is optional.

**Why is the clock synced from the browser?**
The pillbox has no RTC battery or internet time. The dashboard sends the browser's time when the pillbox is unsynced
or has drifted, and the schedule pauses after a manual clock change so a wrong time cannot release a dose.

**Is the default password a secret?**
`PharmaVault67` is a published demo default for a local, offline access point. Change it before any real use (see
the guides).

**Does the project call any AI or cloud API?**
No. Everything runs on the three microcontrollers.
