# Sandroid assembly guide

![The finished table](images/22b.jpg)

Sandroid is a small 3D-printed table that draws in sand. Two motors under the tray move a magnet, and the magnet pulls a steel ball through the sand. This guide shows the version with ball bearings.

**Status:** the design is checked for collisions on the computer. The bearing version has not been built and tested yet, so test-print the sleeve and the bearing test piece first.

## What you need

![All parts](images/00-parts.jpg)

### Printed parts

| Part | File in `design/print` | Note |
|---|---|---|
| Shell | `shell.stl` | As it lies in the file. No supports. |
| Tray | `tray.stl` | No supports. |
| Central gear | `elbow_drive.stl` | No supports. |
| Lower arm | `lower_arm.stl` | Snap off the small support foot under the tab afterwards. |
| Upper arm | `upper_arm.stl` | No supports. |
| Sleeve | `sleeves.stl` | Prints three sizes. Use the one that fits your post. |
| Gear spacer | `gear_spacer.stl` |  |
| Elbow foot and elbow ring | `elbow_spacers.stl` | Two tiny parts. Print them slowly. |
| Bearing test | `bearing_test.stl` | Print this first. It only checks the fit. |

### Movement

| Pieces | Part |
|---|---|
| 2 | Stepper motor 28BYJ-48, 5 V, with ULN2003 driver board |
| 2 | GT2 pulley, 20 teeth, 5 mm hole, with 2 grub screws each |
| 3 | Closed GT2 belt, 6 mm wide: 122 mm, 158 mm and 200 mm |
| 2 | Ball bearing 6702ZZ, 15 × 21 × 4 mm |
| 2 | Ball bearing 6705ZZ, 25 × 32 × 4 mm |
| 2 | Ball bearing 693ZZ, 3 × 8 × 4 mm |
| 1 | Magnet, 15 mm across, 4.5 mm high |
| 1 | Steel ball, 8 mm |

### Electronics

| Pieces | Part |
|---|---|
| 1 | ESP32 board, NodeMCU-32S style, 4 MB |
| 2 | Slot sensor with LM393 chip, two screw holes 15 mm apart |
| 1 | Barrel jack 5.5 × 2.1 mm for a panel, with washer and nut |
| 1 | 5 V power supply, 2 A or more, + in the centre |
| 1 | Power board, made from perfboard (see the end of this guide) |
|  | Wire: red 0.8 m, black 1.3 m, orange 0.4 m, green 0.4 m, blue 0.7 m |

### Screws and small parts

| Pieces | Part |
|---|---|
| 4 | M3×8 screw, for the sensors |
| 4 | M3×10 screw, for the motors |
| 1 | M3×16 socket-head screw, for the elbow |
| 9 | M3 nut |
| 4 | M3 washer, 9 mm wide |
| 6 | Small cable tie: 2 for the drivers, 4 for the wires |
| 130 g | Fine dry sand, 0.1 to 0.3 mm |

### Tools

Screwdriver, 2.5 mm hex key, small hex key for the grub screws, soldering iron, crimping tool, multimeter, scissors or side cutter.

## Prepare

### 1. Mount the power jack

![Step 1](images/01a.jpg)
![Step 1](images/01b.jpg)

- Push the jack through the round hole from outside.
- Put the washer on from inside, then the nut. Tighten the nut.

### 2. Drop in the ESP32

![Step 2](images/02.jpg)

- Lay it in the frame with the chip side down and the pins up.
- The USB port faces the opening in the wall.

### 3. Seat both motor drivers

![Step 3](images/03.jpg)

- Set each board into its four corners.
- Pull one cable tie through the slots beside each board and close it over the board. Cut off the end.

### 4. Screw on the two slot sensors

![Step 4](images/04a.jpg)
![Step 4](images/04b.jpg)

- Hold each sensor against its plate, with the fork towards the centre.
- Use two M3×8 screws and two nuts for each sensor. Tighten them lightly: you may need to move the sensors later.

### 5. Fit a pulley on each motor

![Step 5](images/05.jpg)

- Slide the pulley on with the thick hub towards the motor. Leave about 2 mm of space above the motor.
- Tighten both grub screws. One of them should press on a flat side of the shaft.

### 6. Lower the motors in

![Step 6](images/06a.jpg)
![Step 6](images/06b.jpg)

- Slide a nut into the side pocket of each post.
- Lower the motors in, with the wires towards the outer wall.
- Add a washer and an M3×10 screw on each side. Leave them slightly loose: you'll tension the belts in step 19.

## Wiring

### 7. Add the power board

![Step 7](images/07.jpg)

- Cover the solder side with an insulating pad or tape.
- Fix the board at the back, behind the elbow sensor. The 5 V and 3.3 V side faces the front.

### 8. Connect the motors

![Step 8](images/08.jpg)

- Connect the ESP32 to both drivers with eight blue wires, 90 mm each (see the table).
- Plug in both motor cables. Lead them along the outer wall.

| Wire | From | To | Colour | Length (mm) |
|---|---|---|---|---|
| 16 | ESP32 32 | Driver 1 IN1 | blue | 90 |
| 17 | ESP32 33 | Driver 1 IN2 | blue | 90 |
| 18 | ESP32 25 | Driver 1 IN3 | blue | 90 |
| 19 | ESP32 26 | Driver 1 IN4 | blue | 90 |
| 20 | ESP32 19 | Driver 2 IN1 | blue | 90 |
| 21 | ESP32 18 | Driver 2 IN2 | blue | 90 |
| 22 | ESP32 5 | Driver 2 IN3 | blue | 90 |
| 23 | ESP32 17 | Driver 2 IN4 | blue | 90 |

### 9. Connect 5 V and ground

![Step 9](images/09.jpg)

- Connect the jack to the power board, then the power board to both drivers and the ESP32.
- **Leave the wire on the ESP32's 5V pin off for now.** You'll measure the voltage first, in step 20.

| Wire | From | To | Colour | Length (mm) |
|---|---|---|---|---|
| 1 | Jack + | Board IN + | red | 150 |
| 2 | Jack − | Board IN − | black | 180 |
| 3 | Board 5 V | ESP32 5V | red | 230 |
| 4 | Board GND | ESP32 GND | black | 260 |
| 6 | Board 5 V | Driver 1 + | red | 230 |
| 7 | Board GND | Driver 1 − | black | 260 |
| 8 | Board 5 V | Driver 2 + | red | 230 |
| 9 | Board GND | Driver 2 − | black | 260 |

### 10. Connect the sensors

![Step 10](images/10a.jpg)
![Step 10](images/10b.jpg)

- The sensors get 3.3 V from the ESP32, through the power board.
- **Never connect them to 5 V.** The ESP32's inputs can't take it. Leave the sensor pin A0 empty.

| Wire | From | To | Colour | Length (mm) |
|---|---|---|---|---|
| 5 | ESP32 3V3 | Board 3.3 V | orange | 200 |
| 10 | Board 3.3 V | Sensor 1 VCC | orange | 110 |
| 11 | Board GND | Sensor 1 GND | black | 150 |
| 12 | ESP32 34 | Sensor 1 D0 | green | 200 |
| 13 | Board 3.3 V | Sensor 2 VCC | orange | 110 |
| 14 | Board GND | Sensor 2 GND | black | 150 |
| 15 | ESP32 35 | Sensor 2 D0 | green | 200 |

### 11. Tie the wires down

![Step 11](images/11.jpg)

- Tie the bundle at the points A, B, C and D.
- Keep all wires low in the middle. The big gear turns 26 mm above the inside floor, so stay below 24 mm there.

## Arms and bearings

### 12. Slide the sleeve onto the post

![Step 12](images/12.jpg)

- Try the three sleeves. Use the one that slides on by hand and doesn't wobble.
- The wider ring goes down. **Don't use grease:** the sleeve doesn't turn, and the bearings are already greased.

### 13. Press the bearings into the central gear

![Step 13](images/13a.jpg)
![Step 13](images/13b.jpg)

- Work from below: first bearing, then the gear spacer, then the second bearing.
- Press only on the outer ring of the bearing, straight and by hand.

### 14. Set the central gear on the sleeve

![Step 14](images/14.jpg)
![Step 14](images/14b.jpg)

- Lower the gear onto the sleeve. It must spin freely.
- Put the 158 mm belt around the gear and the pulley of motor 2.

### 15. Prepare the lower arm

![Step 15](images/15a.jpg)
![Step 15](images/15b.jpg)

- Press one 6705ZZ in from below and one from above.
- Push an M3 nut into the slot under the end of the arm. It can slide, but it can't turn.

### 16. Slide on the lower arm

![Step 16](images/16a.jpg)
![Step 16](images/16b.jpg)

- Lower the arm onto the central gear.
- Put the 200 mm belt around the arm and the pulley of motor 1.

### 17. Prepare the upper arm

![Step 17](images/17a.jpg)
![Step 17](images/17b.jpg)

- Press one 693ZZ in from below.
- From above, drop in the elbow ring, then press in the second 693ZZ.
- Push the magnet into its pocket from below. If it's loose, use a small drop of glue.

### 18. Join the two arms

![Step 18](images/18a.jpg)
![Step 18](images/18b.jpg)

- Put the elbow foot on the hole at the end of the lower arm.
- Lay the 122 mm belt around the small gear in the centre.
- Set the upper arm on the foot and put the belt around its gear.
- Push the M3×16 screw through both bearings and turn it into the nut. Don't tighten it fully yet.

### 19. Tension the belts

![Step 19](images/19a.jpg)
![Step 19](images/19b.jpg)

- Slide both motors outwards until the belts are straight, then tighten their screws.
- Pull the upper arm outwards to tension the small belt, then tighten the elbow screw.
- The belts should be just tight enough not to skip. Too tight makes the motors work harder.
- Turn both arms through a full circle by hand. Nothing may touch a wire or a sensor.

## First start

### 20. Plug it in

![Step 20](images/20.jpg)

- **With no power connected,** load the firmware over the ESP32's own USB port, then unplug the USB cable.
- Plug in the 5 V supply and measure at the power board: IN + to IN − must show about 5 V, and 3.3 V to GND must show 0 V.
- Unplug it, connect the ESP32's 5V wire, and plug the supply in again.

> **5 V only, with + in the centre.** A 12 V adapter fits the same jack, but it destroys the electronics.

### 21. Find the home position

![Step 21](images/21.jpg)

- Connect your phone to the Wi-Fi **Sandroid** and follow the setup page. Then open `http://sandroid.local`.
- Open **Motors and calibration** and follow its three steps.
- Tap **Home**. Both arms turn until the sensors see their tabs. If something doesn't move, use the **Motor and sensor test** on the same page.

### 22. Tray, sand, ball

![Step 22](images/22a.jpg)
![Step 22](images/22b.jpg)

- Set the tray on the ribs.
- Pour in about 130 g of sand and level it. It should be about 3 mm deep.
- Place the ball above the magnet and draw your first pattern.

## If something doesn't work

| Problem | What to do |
|---|---|
| An arm turns the wrong way | Switch on “Reversed” for that arm under Motors and calibration. |
| A sensor never sees its tab | Check that the tab passes through the middle of the fork. Move the sensor in its slots, or stick aluminium foil flat on the tab. The foil must not stick out. |
| A motor hums but doesn't turn | Loosen the belt a little and turn the gear by hand. If it moves easily, lower the motor speed. |
| An arm feels stiff | The bearing may be pressed in crooked, or the wrong ring was pressed. Take it out and press it in straight. |
| The ball jerks | Lay a thin, smooth plastic sheet on the tray, under the sand, and test by hand with the magnet. |

## Diagrams

### Wire routes, seen from above, with the cutting list

![Wire routes, seen from above, with the cutting list](wiring/wire-routing.png)

### Wiring diagram

![Wiring diagram](wiring/wiring.png)

### Power board

![Power board](wiring/power-board.png)

### ESP32 pins as they lie in the shell

![ESP32 pins as they lie in the shell](wiring/esp32-pinout.png)

### Cut through the middle: where every bearing sits

![Cut through the middle: where every bearing sits](images/bearings.png)

## Credits

- 28BYJ-48 motor and ULN2003 driver models in the pictures: mgesteiro, FreeCAD-models, CC BY-SA 4.0 (recoloured)
- NodeMCU-32S model in the pictures: jason9075, esp32-overview, MIT License
