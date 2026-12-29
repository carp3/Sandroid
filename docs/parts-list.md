# Parts to buy

Everything you need for one table, apart from the [printed parts](assembly-guide.md#printed-parts). For a spreadsheet, use [parts-list.csv](parts-list.csv). Links are under [Where to buy](#where-to-buy).

**Before you order:** most small parts are only sold in packs, so check what you already have. Compare the sizes too, because the printed parts are made to fit them.

## Movement

| Pieces | Part | Check when buying |
|---|---|---|
| 2 | Stepper motor 28BYJ-48, 5 V, with ULN2003 driver board | The 5 V version, not 12 V. Often sold together in packs of 5 |
| 2 | GT2 pulley, 20 teeth, 5 mm hole, for 6 mm belt | With 2 grub screws each |
| 1 | Closed GT2 belt, 6 mm wide, 122 mm long | 2 mm tooth spacing (2GT). Belt kits often have several lengths, so check that all three are in it |
| 1 | Closed GT2 belt, 6 mm wide, 158 mm long | 2 mm tooth spacing (2GT) |
| 1 | Closed GT2 belt, 6 mm wide, 200 mm long | 2 mm tooth spacing (2GT) |
| 2 | Ball bearing 6702ZZ, 15 × 21 × 4 mm | Central gear |
| 2 | Ball bearing 6705ZZ, 25 × 32 × 4 mm | Lower arm |
| 2 | Ball bearing 693ZZ, 3 × 8 × 4 mm | Upper arm. Must be 4 mm high |
| 1 | Neodymium magnet, round, 15 × 4.5 mm | Not higher than 4.5 mm |
| 1 | Steel ball, 8 mm | Chrome steel (100Cr6, AISI 52100). Stainless steel 304 is hardly magnetic |

## Electronics

| Pieces | Part | Check when buying |
|---|---|---|
| 1 | ESP32 board, NodeMCU-32S style, 38 pins, 4 MB | Up to 29 mm wide and 53 mm long, with soldered pins |
| 2 | Slot sensor with LM393 chip | Works with 3.3 V, two screw holes 15 mm apart. Makers differ, so expect to adjust them |
| 1 | Barrel jack for a panel, 5.5 × 2.1 mm | Thread about 11 mm wide, with washer and nut |
| 1 | Power supply 5 V, 2 A or more, 5.5 × 2.1 mm plug | **+ in the centre. Never 12 V:** it destroys the electronics |
| 1 | USB data cable for your ESP32 board | Must carry data. Many charging cables don't |

## Power board

| Pieces | Part | Check when buying |
|---|---|---|
| 1 | Perfboard, 2.54 mm holes, at least 18 × 10 holes | You cut it to about 46 × 26 mm |
| 5 | Screw terminal, 2-way, 5.08 mm spacing | 2 for 5 V, 3 for ground |
| 1 | Screw terminal, 3-way, 5.08 mm spacing | For 3.3 V |
| 1 | Capacitor 470 µF, 10 V or more | Up to 8 mm wide. Optional, but useful |
| 1 | Bare or tinned copper wire, about 0.8 mm, short piece | For the lines on the solder side |
| 1 | Insulating pad or tape | Covers the solder side |

## Wire and plugs

| Pieces | Part | Check when buying |
|---|---|---|
| 0.4 m | Wire 0.5 mm² or thicker, red and black | Wires 1 and 2, from the jack |
| 0.8 m | Wire 0.34 mm² (22 AWG), red | 5 V |
| 1.2 m | Wire 0.34 mm² (22 AWG), black | Ground, also for the sensors |
| 0.5 m | Wire 0.25 mm² (24 AWG), orange | 3.3 V |
| 0.5 m | Wire 0.25 mm² (24 AWG), green | Sensor signals |
| 0.8 m | Wire 0.25 mm² (24 AWG), blue | Motor signals |
| 31 | Female Dupont contact | Take some spares |
| 12 | Dupont housing | 3 × 1-pin, 3 × 2-pin, 2 × 3-pin, 4 × 4-pin |
| 2 | Heat-shrink tube, short piece | For the two wires on the jack |

## Screws and small parts

| Pieces | Part | Check when buying |
|---|---|---|
| 4 | M3×8 screw | Sensors |
| 4 | M3×10 screw | Motors |
| 1 | M3×16 screw | Elbow. The head must fit into a 7.6 mm hole |
| 2 | M3×25 screw, button head (ISO 7380) | Small belt. The head must not be higher than 1.7 mm, or it hits a motor pulley |
| 12 | M3 nut, 5.5 mm wide (DIN 934) | 4 sensors, 4 motors, 4 elbow |
| 4 | M3 washer, 9 mm wide (DIN 9021) | Motors |
| 2 | M3 washer, 7 mm wide or less (DIN 125) | Elbow. 9 mm washers don't fit there |
| 6 | Cable tie, 100 × 2.5 mm | 2 for the drivers, 4 for the wires |

## Sand and filament

| Pieces | Part | Check when buying |
|---|---|---|
| 130 g | Fine dry sand, 0.1 to 0.3 mm | Chinchilla sand or quartz sand. Coarser sand gives rough lines. Rinse it, dry it completely and don't breathe in the dust |
| 300 g | PLA+ or PETG filament | For all parts and test pieces. Less with low infill |

## Use if you have it

| Pieces | Part | Check when buying |
|---|---|---|
| 1 | Thin, smooth plastic sheet, 0.2 to 0.3 mm, cut to a 188 mm circle | Under the sand. The ball rolls more smoothly |
| a drop | Nail varnish | Keeps the elbow nut from coming loose |
| a little | Sticky tape and glue | If the tray turns, or the magnet is loose in its pocket |

## Where to buy

Most parts come in packs, so there is one line per pack.

- **In Germany:** use the amazon.de links.
- **In other countries:** copy the search text into your own Amazon, eBay, AliExpress or a local shop. The product numbers in the links often don't exist in other countries.

Products change, so **compare the sizes with the lists above before you order.** We last checked the links in December 2026. These are normal links: nobody earns anything from them.

| Pack | Search text for any country | Germany | Notes |
|---|---|---|---|
| Motors with driver boards | `28BYJ-48 5V stepper motor ULN2003 driver board` | [amazon.de](https://www.amazon.de/dp/B07VRCZNTF) | Used in the original table. 5 motors with 5 boards |
| GT2 pulleys | `GT2 pulley 20 teeth 5mm bore 6mm belt` | [amazon.de](https://www.amazon.de/dp/B0B8GYS5B6) | Listing matches. Pack of 6 |
| Belt kit, must include 122, 158 and 200 mm | `GT2 closed loop belt set 6mm 110 112 122 158 200 280 300 400mm` | [amazon.de](https://www.amazon.de/dp/B0DZ6TKM8Z) | Listing matches. 8 belts, with all three lengths |
| Bearings 6702ZZ | `6702ZZ bearing 15x21x4mm` | [amazon.de](https://www.amazon.de/dp/B07S4N8G53) | Listing matches. Pack of 10 |
| Bearings 6705ZZ | `6705ZZ bearing 25x32x4mm` | [amazon.de](https://www.amazon.de/dp/B0GGV5MJH6) | Checked on the product page |
| Bearings 693ZZ | `693ZZ bearing 3x8x4mm` | [amazon.de](https://www.amazon.de/dp/B0DSC94LST) | Listing matches. Pack of 20 |
| Magnets | `round neodymium magnet 15x4.5mm` | [amazon.de](https://www.amazon.de/dp/B0B9WS9ZPK) | Used in the original table |
| Steel balls | `8mm chrome steel ball AISI 52100` | [amazon.de](https://www.amazon.de/dp/B0822KX68T) | Checked on the product page |
| ESP32 board | `ESP32 NodeMCU-32S 38 pin` | [amazon.de](https://www.amazon.de/dp/B0CQSXW4QG) | Right type, 2 boards with USB-C. Check the width: 29 mm at most |
| Slot sensors | `LM393 slot type optocoupler sensor module` | [amazon.de](https://www.amazon.de/dp/B07Z4R641K) | Used in the original table. Pack of 5 |
| Barrel jack | `5.5x2.1mm panel mount barrel jack` | [amazon.de](https://www.amazon.de/dp/B0836N82PR) | Right plug size. Check the thread: about 11 mm |
| 5 V power supply | `5V 2A power supply 5.5x2.1mm center positive` | [amazon.de](https://www.amazon.de/dp/B0BYS9Y2B6) | Listing matches: 5 V, 3 A. Check that + is in the centre |
| Perfboard | `perfboard 2.54mm prototype PCB` | [amazon.de](https://www.amazon.de/dp/B0C4T8PF9P) | Right hole spacing. Kit with 12 boards |
| Screw terminals, 2-way and 3-way | `PCB screw terminal 5.08mm 2 pin 3 pin` | [amazon.de](https://www.amazon.de/dp/B0HKW668WX) | Checked on the product page |
| Capacitor | `470uF 16V capacitor 8x12mm` | [amazon.de](https://www.amazon.de/dp/B07X1LKQ62) | Listing matches: 16 V, 8 × 12 mm. Pack of 10 |
| Dupont contacts and housings | `Dupont connector kit 2.54mm female crimp` | [amazon.de](https://www.amazon.de/dp/B0C8N8JBDC) | Dupont and JST plugs, with a crimping tool. Check that 1, 2, 3 and 4-pin Dupont housings are included |
| Wire | `22 AWG stranded wire kit 6 colors` | [amazon.de](https://www.amazon.de/dp/B0D3LQGGMX) | Checked on the product page |
| M3 screws, nuts and washers | `M3 button head screw set nuts washers 8 10 16 25mm` | [amazon.de](https://www.amazon.de/dp/B0DHCFG1RN) | Checked on the product page |
| M3 washers, 9 mm wide | `M3 large washer 9mm DIN 9021` | [amazon.de](https://www.amazon.de/dp/B091BQ9V2Z) | Checked on the product page |
| Sand | `chinchilla sand` | [amazon.de](https://www.amazon.de/dp/B001MZWT5G) | Used in the original table. 1 kg |

Not in these packs: cable ties, filament, a USB data cable and the short pieces of copper wire and heat-shrink tube.

## Tools

- Screwdriver for the M3 screws
- Hex keys for the elbow screws and the grub screws
- Slim 5.5 mm nut driver, or thin pliers
- Soldering iron and solder
- Crimping tool for Dupont contacts. Or buy ready-made female Dupont wires and shorten them
- Multimeter
- Scissors or side cutter

The [wiring guide](wiring/wire-guide.md) shows how long to cut each wire, and the [power board plan](wiring/power-board.svg) shows where its parts go.
