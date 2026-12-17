# Wiring

Power every board off before changing wires. Use the printed GPIO numbers, not physical header positions.
`WIRING.txt` in the repository root is the original bench sheet with the migration notes from the wired edition.

## Patient pillbox (ESP32-S3 "PBesp")

```mermaid
flowchart LR
  subgraph S3["ESP32-S3 Dev Module"]
    G5[GPIO5]; G6[GPIO6]; G7[GPIO7]; G8[GPIO8]
    G14[GPIO14]; G1["GPIO1 (ADC1_CH0)"]; G13["GPIO13 (held HIGH)"]; G2[GPIO2]
    V33[3V3]; GND[GND]
  end
  subgraph DRV["ULN2003 board"]
    IN1[IN1]; IN2[IN2]; IN3[IN3]; IN4[IN4]; VP["+ 5 V"]; VM["- GND"]
  end
  G5 --> IN1; G6 --> IN2; G7 --> IN3; G8 --> IN4
  DRV --> M["28BYJ-48<br/>white socket"]
  PSU["Pillbox 5 V supply"] --> VP
  VM --- GND
  G14 --- IRO["IR sensor OUT<br/>(LOW = hand)"]
  V33 --- IRV["IR VCC"]
  G13 --> R["10 kΩ fixed"] --> J(("junction")) --> NTC["10 kΩ NTC<br/>B3950"] --> GND
  J --> G1
  G2 --- DD["DHT11 DATA"]
  V33 --- DV["DHT11 VCC"]
```

| Part | Pin | ESP32-S3 |
| --- | --- | --- |
| ULN2003 | IN1 / IN2 / IN3 / IN4 | GPIO5 / 6 / 7 / 8 |
| ULN2003 | + / − | Pillbox-local 5 V supply / common ground with the S3 |
| IR sensor | VCC / GND / OUT | 3V3 / GND / GPIO14 (active LOW) |
| NTC divider | top of fixed 10 kΩ | GPIO13 (firmware drives it HIGH) |
| NTC divider | junction | GPIO1 (ADC1_CH0) |
| NTC divider | bottom of NTC | GND |
| DHT11 | VCC / GND / DATA | 3V3 / GND / GPIO2 |

GPIO3, 4 and 17 are unused in the wireless edition. The 28BYJ-48 draws about 240 mA; if the S3 resets when the
motor turns, the USB supply is too weak, so give the driver its own 5 V rail.

## Healthcare station (MSP430F5529 + FireBeetle "ESPmsp")

```mermaid
flowchart LR
  subgraph MSP["MSP430F5529 LaunchPad + CEG2002 Booster"]
    TX["P3.3 TX (H2.4)"]; RX["P3.4 RX (H2.3)"]; MG["GND (H2.20/H2.22)"]
    MOSI["P3.0 (H2.15)"]; MISO["P3.1 (H2.14)"]; SCK["P3.2 (H2.7)"]; SS["P2.3 (H2.12)"]; RST["P1.6 (H2.5)"]
    H3["Booster H3"]
  end
  subgraph FB["FireBeetle 2 ESP32-E (DFR0654)"]
    F16["GPIO16 / D11 (RX2)"]; F17["GPIO17 / D10 (TX2)"]; FG[GND]
  end
  subgraph RC["RC522"]
    RMOSI[MOSI]; RMISO[MISO]; RSCK[SCK]; RSDA["SDA/SS"]; RRST[RST]
  end
  TX --> F16
  F17 --> RX
  MG --- FG
  MOSI --> RMOSI; RMISO --> MISO; SCK --> RSCK; SS --> RSDA; RST --> RRST
  H3 --- LCD["16x2 LCD"]
```

| Link | From | To |
| --- | --- | --- |
| UART (9600 8N1, 3.3 V) | MSP P3.3 TX (H2.4) | FireBeetle GPIO16 / D11 |
| UART | FireBeetle GPIO17 / D10 | MSP P3.4 RX (H2.3) |
| Ground | MSP GND (H2.20 or H2.22) | FireBeetle GND |
| RC522 | 3V3, GND, MOSI, MISO, SCK, SDA/SS, RST | MSP 3V3, GND, P3.0, P3.1, P3.2, P2.3, P1.6 (IRQ unconnected) |
| LCD | 16x2 module | Booster header H3 |

Do not use the FireBeetle's printed TX/RX pins (GPIO1/3): they are its USB serial. Power the MSP430 and the
FireBeetle from their own USB cables and never tie their 5 V or 3V3 rails together; only ground is shared.

## Between the stations

Nothing. The stations talk over the pillbox's own Wi-Fi network. The one exception is a bench set-up where the
Booster's 5 V pin (H2.21) powers the pillbox motor: then the MSP and S3 grounds must be joined for as long as that
arrangement is used.
