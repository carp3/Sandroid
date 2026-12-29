# Sandroid

**A small 3D-printed table that draws in sand.** Two quiet motors under the tray move a magnet, and the magnet pulls a steel ball through the sand. An ESP32 runs it, and you control it from your phone. There is no app, cloud or account.

| The finished table | What's inside |
|:---:|:---:|
| ![Photo of the finished table: a steel ball draws a star in pale sand](docs/images/sandroid.jpg) | ![3D rendering of the open table: two arms, belts, motors and wiring](design/renders/inside.jpg) |

**[Assembly guide](docs/assembly-guide.md)** ([PDF](docs/assembly-guide.pdf)) · **[Video](https://www.youtube.com/watch?v=zg--4g_q53Q)** · **[Try the editor](https://pedram.online/sand/)** · **[Parts to buy](docs/parts-list.md)** · **[Download](https://github.com/carp3/Sandroid/releases/latest)** · **[STL files](design/print)** · **[Firmware](firmware/README.md)**

## At a glance

| | |
|---|---|
| **Size** | 195 mm across, 79 mm high |
| **Drawing area** | About 164 mm across |
| **Printed parts** | 8, in PLA, PLA+ or PETG. Only one needs a little support |
| **Motors** | 2 × 28BYJ-48 with ULN2003 drivers |
| **Movement** | Two arms on 6 ball bearings, driven by 3 GT2 belts |
| **Electronics** | ESP32 (NodeMCU-32S style), 2 slot sensors |
| **Power** | 5 V, 2 A or more |
| **Tools** | Screwdriver, hex keys, soldering iron, multimeter |

## The software

Everything runs on the table itself, in the browser of your phone or computer.

### Design your own patterns

Draw freely, combine shapes and patterns, add text, or import SVG files and pictures. The editor shows the width of the grooves, and lines that are too close together turn orange.

**[Try the editor in your browser](https://pedram.online/sand/).** You don't need a table for it. Download your design as a `.thr` file and upload it to the table later.

![The editor: a flower with nine shrinking copies, with tools on the left and settings on the right](docs/images/editor.jpg)

### See it before it's drawn

The simulation shows the finished grooves, the moving arms and how long the drawing takes on the real table. Then tap **Draw in sand**.

![The simulation: the ball and both arms draw the flower in sand](docs/images/simulation.jpg)

### Everything else on your phone

![Four phone screens: live drawing, Wi-Fi setup, calibration, and the motor and sensor test](docs/images/phone-pages.jpg)

- **Watch it draw** live, pause it or change the speed. You can also upload `.thr` and `.svg` files.
- **Easy Wi-Fi setup:** the table opens its own hotspot on the first start.
- **Guided calibration** shows you each step with a picture.
- **Motor and sensor test** runs each motor on its own and shows both sensors live.
- **Updates over Wi-Fi:** if an update fails, the table goes back to the old version.

## Build your own

<p align="center"><img src="docs/images/00-parts.jpg" width="480" alt="All parts of the table, pulled apart"></p>

1. **Buy the parts.** The [parts list](docs/parts-list.md) has every piece, with the sizes to check before you order.
2. **[Print the parts](#how-to-print).** Start with the small test pieces. The [guide](docs/assembly-guide.md#printed-parts) lists every file.
3. **Put it together.** The [guide](docs/assembly-guide.md) shows each of the 25 steps with pictures, and the [wiring guide](docs/wiring/wire-guide.md) shows where every wire goes.
4. **[Load the firmware](docs/assembly-guide.md#21-load-the-firmware)** with a USB cable. The easiest way is from your browser (Chrome or Edge), with nothing to install.
5. **Plug in the 5 V supply and connect the table to your Wi-Fi.** Join the hotspot **Sandroid** with your phone and [follow the page](docs/assembly-guide.md#23-connect-it-to-your-wi-fi).
6. **Check and adjust both sensors,** as described below.
7. **Calibrate the arms.** This is needed once, before the first drawing. [The table's page guides you](docs/assembly-guide.md#24-check-the-sensors-and-calibrate-the-arms).
8. **Add the tray, sand and ball,** and start your first drawing.

> **Check your sensors before the first drawing.** Slot sensors differ from maker to maker, so yours may need adjusting. Open `http://sandroid.local/test` and turn each arm once around (360°). Its sensor must change to **blocked** when the tab passes and back to **free** afterwards. If it doesn't, move the sensor in its slots until the tab passes through the middle of the fork. If your sensor has a small adjusting screw, turn that too. Don't draw until both sensors work every time, because the table uses them to find its position.

### How to print

- **Material:** normal PLA or PLA+ is fine. PETG works too. You need about 300 g or less for everything.
- **Layer height:** 0.2 or 0.3 mm is enough. You don't need fine layers.
- **Infill:** your slicer's normal setting.
- **Position:** print every file the way it loads. Don't turn it.
- **Supports:** off, except for `elbow_block.stl`. It needs support **only under the tab**.
- **Printer size:** the biggest part, the shell, is 195 × 195 × 79 mm.

Print `bearing_test.stl`, `sleeves.stl` and `rail_test.stl` with the elbow block first. They show whether the fits work on your printer. All files are in [design/print](design/print).

### Watch the video

The whole build in 4 and a half minutes, from the first part to the first drawing. It also shows the firmware, Wi-Fi and calibration.

<p align="center"><a href="https://www.youtube.com/watch?v=zg--4g_q53Q"><img src="docs/images/video.jpg" width="640" alt="Watch the assembly video on YouTube"></a></p>

## Good to know

- **The tray turns in the shell?** Hold it still with a small piece of sticky tape at the edge.
- **The elbow block is too tight?** Shave or sand its slanted sides a little.
- **The ball jerks or gets lost?** Lower the speed and lay a thin, smooth plastic sheet under the sand.

More help is in [If something doesn't work](docs/assembly-guide.md#if-something-doesnt-work).

## What's in this project

| Folder | What's inside |
|---|---|
| [docs](docs) | Assembly guide, parts to buy and wiring |
| [design](design) | SolidCraft files and the STL files to print |
| [firmware](firmware) | ESP32 firmware, its web page and the design editor |

To change the design, open `design/table.sc` in SolidCraft, or `design/table-moving.sc` for the version with moving joints. Both are built by `design/table.py`, which has all sizes at the top.

## License and credits

- **3D design and guides:** [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). You may print, change and share them with credit and under the same license, but not sell them.
- **Firmware:** [MIT](firmware/LICENSE)
- **Rendered pictures and video:** [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

The details are in [LICENSE.md](LICENSE.md). This project also uses work by others:

- Motor and driver models in the pictures and video: mgesteiro, FreeCAD-models, CC BY-SA 4.0 (recoloured)
- NodeMCU-32S model in the pictures and video: jason9075, esp32-overview, MIT License
- Music in the video: 'Solace' by Scott Buckley, released under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (shortened), [www.scottbuckley.com.au](https://www.scottbuckley.com.au)
