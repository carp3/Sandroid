# Sandroid firmware

**Sandroid: a small 3D-printed sand drawing table with an ESP32.** The ESP32 moves a magnet under the sand, and a steel ball draws the pattern.
You control it from your phone. There is no app, cloud or account.

## What it does

- Opens its own hotspot on the first start and helps you connect it to your home Wi-Fi
- Web page at `http://sandroid.local`, made for phones
- Uploads `.thr` and `.svg` files and shows a preview first
- Has a design editor at `http://sandroid.local/editor`: draw, add shapes or pictures, watch a simulation and draw it in the sand
- Has a test page for each motor and sensor
- Finds its home position by itself, clears the sand, draws, pauses and shows the progress live
- Keeps its settings and patterns when the power is off
- Updates over Wi-Fi with two firmware slots, so a broken update can't break the table

## Hardware

| Part | Connected to |
|---|---|
| ESP32 board with 4 MB flash (NodeMCU-32S style) | |
| Right ULN2003 driver, IN1–IN4 (motor 1, lower arm) | GPIO 32, 33, 25, 26 |
| Left ULN2003 driver, IN1–IN4 (motor 2, upper arm) | GPIO 19, 18, 5, 17 |
| Shoulder slot sensor (LM393), D0 | GPIO 34 |
| Elbow slot sensor (LM393), D0 | GPIO 35 |

[![Wiring diagram: one 5 V barrel jack feeds both motor drivers and the ESP32, and the ESP32 feeds both sensors with 3.3 V](../docs/wiring/wiring.svg)](../docs/wiring/wiring.svg)

A small perfboard keeps the 5 V, 3.3 V and ground wires tidy. It replaces the two 5-way connectors in the diagram and joins the sensors' power wires too:

[![Perfboard layout, parts side and solder side](../docs/wiring/power-board.svg)](../docs/wiring/power-board.svg)

The [wiring guide](../docs/wiring/wire-guide.md) has the cutting list, the plugs and a map of where each wire goes.

To test the motors and sensors one by one, open `http://sandroid.local/test`, or tap **Motor and sensor test** under **Motors and calibration**. The motors stop when you close that page.

If the Wi-Fi doesn't work, there is also a test over USB: connect the ESP32 and open [tools/motor-test/start.command](tools/motor-test/start.command) (Mac, needs PlatformIO and uv). It loads a test program and opens a control page at http://localhost:8765. Afterwards, load the normal firmware again with `pio run -t upload`.

Power the sensors from **3.3 V**, because the ESP32 inputs can't take 5 V. Power the drivers from 5 V. Connect all grounds together.
Use a 5 V supply (2 A or more) with + in the centre of the plug.
The motors are 28BYJ-48 (5 V). Pins are set in [src/config.h](src/config.h) and arm sizes in [lib/sandcore/src/geometry.h](lib/sandcore/src/geometry.h).

## Install

**From your browser (easiest, nothing to install):** download the file ending in `install.bin` from the [latest release](https://github.com/carp3/Sandroid/releases/latest), then load it with the [web installer](https://espressif.github.io/esptool-js/) in Chrome or Edge. The [guide](../docs/assembly-guide.md#21-load-the-firmware) shows every click.

**Or build it yourself with PlatformIO:**

1. Unplug the 5 V supply and connect the ESP32's own USB port to your computer, with a cable that carries data.
2. Install [PlatformIO](https://platformio.org/install/cli) once.
3. Download this project, open a terminal in this `firmware` folder and load the firmware. It's done when you see **SUCCESS**.

| Computer | Install PlatformIO | Load the firmware | Good to know |
|---|---|---|---|
| Mac | `brew install platformio` | `pio run -t upload` | Needs [Homebrew](https://brew.sh). |
| Windows | `py -m pip install platformio` | `py -m platformio run -t upload` | Needs [Python](https://www.python.org/downloads/). If no COM port appears, install the driver for your board's USB chip (CP210x or CH340). |
| Linux | `pipx install platformio` | `pio run -t upload` | If the port is refused, run `sudo usermod -aG dialout $USER`, then log out and in again. |

**Without a terminal:** install [VS Code](https://code.visualstudio.com) with the PlatformIO extension, open this folder and click Upload (the arrow at the bottom).

**Stuck at "Connecting…"?** Hold the BOOT button on the ESP32 until the upload starts.

[Node.js](https://nodejs.org) is only needed if you change the web page or the [editor](editor/README.md).

## First start

1. Connect your phone to the Wi-Fi **Sandroid**. The setup page opens by itself. If not, open `http://192.168.4.1`.
2. Choose your home Wi-Fi, enter the password and tap **Continue**. The page shows the address of your table, `http://sandroid.local`. Copy it, then tap **Connect now**.
3. iPhones now close the setup page. That is normal. Wait half a minute, check that your phone is on your home Wi-Fi again and open the address in your browser. In a normal browser window the page opens your table by itself. Save the address as a bookmark or on your home screen.
4. Open **Motors and calibration** and tap **Calibrate the arms** before the first drawing. The page shows you each step.

**Starting Wi-Fi setup again:** use one of these.
- Hold the BOOT button on the ESP32 for 5 seconds while the table is running.
- Switch the power off and on 5 times, with less than 10 seconds between them.
- Tap **Change Wi-Fi** on the web page.

The blue LED blinks slowly while the hotspot is open, flashes briefly while the table looks for your Wi-Fi, and is off when all is well. You can switch the blinking off under **Wi-Fi** on the web page.

## Updates

Download the `update.bin` file from the [latest release](https://github.com/carp3/Sandroid/releases/latest), or build it with `pio run` (`.pio/build/esp32/firmware.bin`). Then choose it under **Firmware update** on the web page.
The new version goes to the unused slot. The table only switches when the file is complete, and goes back to the old version if the new one crashes in its first 20 seconds.

## Security

There is no password on the web page: everyone in your Wi-Fi can use the table. The setup hotspot is open too, unless you set `kHotspotPassword` in `src/config.h`.
Don't make the table reachable from the internet.

## Development

| Folder | What's inside |
|---|---|
| `lib/sandcore` | Arm geometry, planning, steps and homing. Runs on any computer |
| `src` | ESP32 code: motors, Wi-Fi, storage, updates, web server |
| `web` | The web page, its build script and a simulator |
| `editor` | The [design editor](editor/README.md) |
| `test` | Tests with a simulated table |
| `docs` | [HTTP API](docs/api.md) and [pattern format](docs/pattern-format.md) |

```bash
pio test -e native
```
```bash
npm --prefix web ci
```
```bash
npm --prefix web test
```
```bash
npm --prefix web run dev
```

The last command starts a simulated table at `http://localhost:8080`. Add `SETUP=1` in front to see the Wi-Fi setup.

## License

[MIT](LICENSE). The Arduino core for ESP32, which is part of the finished firmware, uses LGPL-2.1.
