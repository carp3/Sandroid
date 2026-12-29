Sandroid is a small 3D-printed table that draws in sand.

**New in 1.0.1:** clearer power supply notes in the assembly guide, parts list and wiring diagram. The print files are the same as in 1.0.0, and the firmware works the same. If your table already runs 1.0.0, you don't need to update.

| File | What it's for |
|---|---|
| `sandroid-…-print-files.zip` | All parts to print, with two small test pieces |
| `sandroid-…-assembly-guide.pdf` | The assembly guide with pictures |
| `sandroid-…-install.bin` | The firmware for a new ESP32 |
| `sandroid-…-update.bin` | Only for a table that already runs Sandroid |

## Install the firmware

You need Chrome or Edge on a computer, and a USB cable that carries data.

1. **Unplug the 5 V supply.** Then connect the ESP32's own USB port to your computer.
2. Open [Espressif's browser installer](https://espressif.github.io/esptool-js/). Under **Program**, click **Connect** and choose your board. If it doesn't connect, hold the BOOT button on the ESP32 and try again.
3. Change **Flash Address** to `0x0` and choose `sandroid-…-install.bin`.
4. Click **Program** and wait until it's finished. Then unplug USB.

This also erases saved Wi-Fi and calibration settings. If no board appears, install the driver for its USB chip (CP210x or CH340).

Then continue with [step 22 of the guide](https://github.com/carp3/Sandroid/blob/main/docs/assembly-guide.md#22-plug-it-in).

> **Check both sensors and calibrate the arms** before the first drawing.

## Update a table

Open `http://sandroid.local`, choose `sandroid-…-update.bin` under **Firmware update** and wait for the restart. Your settings and patterns stay.

[Parts to buy](https://github.com/carp3/Sandroid/blob/main/docs/parts-list.md) · [Wiring guide](https://github.com/carp3/Sandroid/blob/main/docs/wiring/wire-guide.md) · [Licenses](https://github.com/carp3/Sandroid/blob/main/LICENSE.md)
