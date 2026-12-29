# Sandroid assembly guide

![The finished table](images/25b.jpg)

Sandroid is a small 3D-printed table that draws in sand. Two motors under the tray move a magnet, and the magnet pulls a steel ball through the sand. It takes 25 steps, from the printed parts to the first drawing. You can also [watch the video](https://www.youtube.com/watch?v=zg--4g_q53Q).

**Print the small test pieces first:** `bearing_test.stl`, `sleeves.stl` and `rail_test.stl` with the elbow block. Every printer is a little different, and these show whether the fits work before you print the big parts.

## What you need

The [parts list](parts-list.md) has more details for buying, such as sizes to check, the parts of the power board and the plugs.

![All parts](images/00-parts.jpg)

### Printed parts

| Part | File in `design/print` | Note |
|---|---|---|
| Shell | `shell.stl` | As it lies in the file. No supports. |
| Tray | `tray.stl` | No supports. |
| Central gear | `elbow_drive.stl` | No supports. |
| Lower arm | `lower_arm.stl` | No supports. |
| Elbow block | `elbow_block.stl` | Support **only under the tab**. Keep it off the slanted sides and out of the holes. |
| Upper arm | `upper_arm.stl` | No supports. |
| Sleeve | `sleeves.stl` | Prints three sizes. Use the one that fits your post. |
| Gear spacer | `gear_spacer.stl` |  |
| Bearing test | `bearing_test.stl` | Test piece. Each bearing must push in by hand. |
| Rail test | `rail_test.stl` | Test piece. The elbow block must slide in by hand without wobbling. |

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
|  | Wire: red 0.9 m, black 1.4 m, orange 0.5 m, green 0.5 m, blue 0.8 m |

### Screws and small parts

| Pieces | Part |
|---|---|
| 4 | M3×8 screw, for the sensors |
| 4 | M3×10 screw, for the motors |
| 1 | M3×16 screw, for the elbow |
| 2 | M3×25 screw with a low button head (1.7 mm or less), for the small belt |
| 12 | M3 nut |
| 4 | M3 washer, 9 mm wide, for the motors |
| 2 | M3 washer, 7 mm wide or less, for the elbow |
| 6 | Small cable tie: 2 for the drivers, 4 for the wires |
| 130 g | Fine dry sand, 0.1 to 0.3 mm |

### Tools

Screwdriver, hex keys for the elbow screws and the grub screws, slim 5.5 mm nut driver or thin pliers, soldering iron, crimping tool, multimeter, scissors or side cutter.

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
- Use two M3×8 screws and two nuts for each sensor. Tighten them lightly: sensors differ from maker to maker, so you'll check and adjust them in step 24.

### 5. Fit a pulley on each motor

![Step 5](images/05.jpg)

- Slide the pulley on with the thick hub towards the motor. Leave about 2 mm of space above the motor.
- Tighten both grub screws. One of them should press on a flat side of the shaft.

### 6. Lower the motors in

![Step 6](images/06a.jpg)
![Step 6](images/06b.jpg)

- Slide a nut into the side pocket of each post.
- Lower the motors in, with the wires towards the outer wall.
- Add a washer and an M3×10 screw on each side. Leave them slightly loose: you'll tension the belts in step 20.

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
- **Leave the wire on the ESP32's 5V pin off for now.** You'll measure the voltage first, in step 22.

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
- Press only on the outer ring of the bearing.

### 16. Build the elbow block

![Step 16](images/16a.jpg)
![Step 16](images/16b.jpg)

- Put a 7 mm washer on the M3×16 screw and push it up through the block from below. Add the second washer and nut 1 on top, and **tighten it hard**. The screw is now a fixed shaft.
- Drop two nuts into the slots from below and start the two M3×25 screws from the outside.
- Slide the block all the way into the rails of the lower arm. If it's too tight, shave or sand the slanted sides a little.

### 17. Slide on the lower arm

![Step 17](images/17a.jpg)
![Step 17](images/17b.jpg)

- Lower the arm onto the central gear.
- Put the 200 mm belt around the arm and the pulley of motor 1.

### 18. Prepare the upper arm

![Step 18](images/18a.jpg)
![Step 18](images/18b.jpg)

- Press both 693ZZ in from above, directly on each other.
- Push the magnet into its pocket from below. If it's loose, use a small drop of glue.

### 19. Join the two arms

![Step 19](images/19a.jpg)
![Step 19](images/19b.jpg)

- Lay the 122 mm belt around the small gear in the centre.
- Lower the upper arm onto the screw and put the belt around its gear.
- Add nut 2 with a drop of nail varnish. Tighten it only until the arm has no play and still turns freely.

### 20. Tension the belts

![Step 20](images/20a.jpg)
![Step 20](images/20b.jpg)

- Slide both motors outwards until the belts are straight, then tighten their screws.
- Turn both elbow screws in by the same amount, a little at a time. This pushes the block outwards and tensions the small belt.
- The belts should be just tight enough not to skip. Too tight makes the motors work harder.
- Turn both arms through a full circle by hand. Nothing may touch a wire or a sensor.

## First start

### 21. Load the firmware

![Step 21](images/21.jpg)

- **Leave the 5 V supply unplugged.** Connect the ESP32's own USB port to your computer, with a cable that carries data.
- Then choose one of the two options below. **Option 1 runs in your browser, and you don't install anything.**
- When it's finished, unplug the USB cable.

#### Option 1: install it from your browser (easiest)

1. Download the file ending in `install.bin` from the [latest release](https://github.com/carp3/Sandroid/releases/latest).
2. Open the web installer [espressif.github.io/esptool-js](https://espressif.github.io/esptool-js/) in **Chrome or Edge**. It works on Mac, Windows and Linux.
3. Click **Connect** under Program and choose your board.
4. Set **Flash Address** to `0x0` and choose the file you downloaded.
5. Click **Program** and wait until it's finished.

#### Option 2: build it yourself with PlatformIO

Install PlatformIO once, download the [project](https://github.com/carp3/Sandroid), open a terminal in its `firmware` folder and run the command for your computer. It's done when you see **SUCCESS**.

| Computer | Install PlatformIO | Load the firmware | Good to know |
|---|---|---|---|
| Mac | `brew install platformio` | `pio run -t upload` | Needs [Homebrew](https://brew.sh). |
| Windows | `py -m pip install platformio` | `py -m platformio run -t upload` | Needs [Python](https://www.python.org/downloads/). If no COM port appears, install the driver for your board's USB chip (CP210x or CH340). |
| Linux | `pipx install platformio` | `pio run -t upload` | If the port is refused, run `sudo usermod -aG dialout $USER`, then log out and in again. |

**No board or port?** Install the driver for its USB chip (CP210x or CH340). **Stuck at “Connecting…”?** Hold the BOOT button on the ESP32 until the upload starts.

### 22. Plug it in

![Step 22](images/22.jpg)

- Plug in the 5 V supply and measure at the power board: IN + to IN − must show about 5 V, and 3.3 V to GND must show 0 V.
- Unplug it, connect the ESP32's 5V wire, and plug the supply in again.

### 23. Connect it to your Wi-Fi

![Step 23](images/23.jpg)

- The table opens its own hotspot. Connect your phone to the Wi-Fi **Sandroid**. The setup page opens by itself. If not, open `http://192.168.4.1`.
- Choose your home Wi-Fi (2.4 GHz), enter the password and tap **Continue**. Copy the address, then tap **Connect now**.
- Wait half a minute, check that your phone is on your home Wi-Fi again, and open `http://sandroid.local`.

### 24. Check the sensors and calibrate the arms

![Step 24](images/24a.jpg)
![Step 24](images/24b.jpg)

- **Check both sensors first.** They differ from maker to maker, so yours may need adjusting. Open `http://sandroid.local/test` and turn each arm once around (360°). Its sensor must change to **blocked** when the tab passes and back to **free** afterwards.
- If it doesn't, move the sensor in its slots until the tab passes through the middle of the fork. If your sensor has a small adjusting screw, turn that too. Then tighten the sensor screws.
- **Then calibrate. This is needed once.** Without it, drawings are bent and off centre. The tray must still be off.
- Tap **Calibrate the arms** on the table's page and turn the table until the USB port faces you.
- Check that both arms turn the right way. If one doesn't, tap **Wrong way**.
- Point the lower arm, then the upper arm, at the pillar next to the USB port. Then check that the magnet stops exactly above the centre.
- If something doesn't move, open **Motors and calibration** and use the **Motor and sensor test**.

### 25. Tray, sand, ball

![Step 25](images/25a.jpg)
![Step 25](images/25b.jpg)

- Set the tray on the ribs. **If it turns in the shell,** hold it still with a small piece of sticky tape at the edge.
- Pour in about 130 g of sand and level it. It should be about 3 mm deep.
- Place the ball above the magnet, choose a pattern and start your first drawing.

## If something doesn't work

| Problem | What to do |
|---|---|
| An arm turns the wrong way | Tap **Calibrate the arms** under Motors and calibration, then **Wrong way** for that arm. |
| A sensor never sees its tab | Check that the tab passes through the middle of the fork. Move the sensor in its slots, turn its small adjusting screw if it has one, or stick aluminium foil flat on the tab. The foil must not stick out. |
| A motor hums but doesn't turn | Loosen the belt a little and turn the gear by hand. If it moves easily, lower the motor speed. |
| The tray turns in the shell | Hold it still with a small piece of sticky tape at the edge. |
| The table doesn't open at sandroid.local | Look for it in the device list of your router and open its IP address. To set up the Wi-Fi again, hold the BOOT button on the ESP32 for 5 seconds while the table is running. |
| Drawings are bent or off centre | Calibrate the arms again. Also do this after you take off the small belt. |
| The block is too tight in the rails | Shave or sand its slanted sides a little. |
| An arm feels stiff | The bearing may be pressed in crooked, or the wrong ring was pressed. Take it out and press it in straight. |
| The ball jerks or gets lost | Lower the speed, use a little less sand, and lay a thin, smooth plastic sheet on the tray under the sand. **Clear sand** on the table's page picks up a lost ball. |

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

- Sandroid 3D design and the text of this guide: carp3, CC BY-NC-SA 4.0. Rendered pictures: CC BY-SA 4.0. Firmware: MIT License
- 28BYJ-48 motor and ULN2003 driver models in the pictures: mgesteiro, FreeCAD-models, CC BY-SA 4.0 (recoloured)
- NodeMCU-32S model in the pictures: jason9075, esp32-overview, MIT License
