# Wiring guide

[![Wire routing map and cutting list](wire-routing.svg)](wire-routing.svg)

See also the [wiring diagram](wiring.svg) and the [power board](power-board.svg).

## Cutting list

| No. | From | To | Colour | Cut (mm) |
|---|---|---|---|---|
| 1 | Jack + | Board IN + | red | 150 (extension) |
| 2 | Jack − | Board IN − | black | 180 (extension) |
| 3 | Board 5 V | ESP32 5V | red | 230 |
| 4 | Board GND | ESP32 GND | black | 260 |
| 5 | ESP32 3V3 | Board 3.3 V | orange | 200 |
| 6 | Board 5 V | Driver 1 + | red | 230 |
| 7 | Board GND | Driver 1 − | black | 260 |
| 8 | Board 5 V | Driver 2 + | red | 230 |
| 9 | Board GND | Driver 2 − | black | 260 |
| 10 | Board 3.3 V | Sensor 1 VCC | orange | 110 |
| 11 | Board GND | Sensor 1 GND | black | 150 |
| 12 | ESP32 34 | Sensor 1 D0 | green | 200 |
| 13 | Board 3.3 V | Sensor 2 VCC | orange | 110 |
| 14 | Board GND | Sensor 2 GND | black | 150 |
| 15 | ESP32 35 | Sensor 2 D0 | green | 200 |
| 16 | ESP32 32 | Driver 1 IN1 | blue | 90 |
| 17 | ESP32 33 | Driver 1 IN2 | blue | 90 |
| 18 | ESP32 25 | Driver 1 IN3 | blue | 90 |
| 19 | ESP32 26 | Driver 1 IN4 | blue | 90 |
| 20 | ESP32 19 | Driver 2 IN1 | blue | 90 |
| 21 | ESP32 18 | Driver 2 IN2 | blue | 90 |
| 22 | ESP32 5 | Driver 2 IN3 | blue | 90 |
| 23 | ESP32 17 | Driver 2 IN4 | blue | 90 |

Wires 1 and 2 extend the jack's own short wires. The motor cables stay as they are.

**Total wire:** red 0.9 m, black 1.4 m, orange 0.5 m, green 0.5 m, blue 0.8 m. Have some extra for mistakes.

## ESP32 pins

[![ESP32 pinout with wire numbers](esp32-pinout.svg)](esp32-pinout.svg)

The picture shows the board as it sits in the shell: chip side down, pins up, USB to the front. With the chip side up, left and right are swapped.

## Plugs

| Plug (female Dupont) | Wires, in order |
|---|---|
| 1-pin, ESP32 5V | 3 |
| 1-pin, ESP32 GND | 4 |
| 1-pin, ESP32 3V3 | 5 |
| 2-pin, ESP32 34 and 35 | 12, 15 |
| 4-pin, ESP32 32, 33, 25, 26 | 16, 17, 18, 19 |
| 4-pin, ESP32 19, 18, 5, 17 | 20, 21, 22, 23 |
| 4-pin, driver 1 IN1 to IN4 | 16, 17, 18, 19 |
| 4-pin, driver 2 IN1 to IN4 | 20, 21, 22, 23 |
| 2-pin, driver 1 power | 6 (+), 7 (−) |
| 2-pin, driver 2 power | 8 (+), 9 (−) |
| 3-pin, sensor 1 VCC, GND, D0 | 10, 11, 12 |
| 3-pin, sensor 2 VCC, GND, D0 | 13, 14, 15 |

Pin order can differ between boards. Compare it with the names printed on yours before you push the contacts into the housings.

## Order of work

1. Cut the wires, crimp one end and put a number on both ends.
2. Connect everything on the desk and test it: both motors turn and both sensors react.
3. Take the arms out of the shell. Put in the motors, sensors, ESP32 and drivers.
4. Fix the power board at the back between the two sensors, with the 5 V and 3.3 V side to the front. Insulate its solder side.
5. Plug in the short blue wires (16 to 23) first. They cross above the gap between the ESP32 and the drivers.
6. Lay the main bundle from front to back through the points A, B, C and D. It lies on the floor between the two low walls and goes over them at B and C.
7. Bring wires 8 and 9 from driver 2 along the front wall to point B.
8. Connect the sensors. Wires 12 and 15 leave the main bundle behind point C.
9. Lead each motor cable along the outer wall to its driver. Fold the extra length and tie it beside the driver.
10. Tie the bundle at A, B, C and D with stick-on cable tie holders or tape.
11. Put the arms and belts back. Turn both arms through a full circle by hand. Nothing may touch a wire.

**Height limits, measured from the inside floor:** below 24 mm in the red circle and under the belt of motor 2, below 33 mm under the belt of motor 1, and below 39 mm above the ESP32 and the drivers.
