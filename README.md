# Sandroid

**A small 3D-printed table that draws in sand.** Two quiet motors under the tray move a magnet, and the magnet pulls a steel ball through the sand. An ESP32 runs it, and you control it from your phone. There is no app, cloud or account.

| The finished table | What's inside |
|:---:|:---:|
| ![Photo of the finished table: a steel ball draws a star in pale sand](docs/images/sandroid.jpg) | ![3D rendering of the open table: two arms, belts, motors and wiring](design/renders/inside.jpg) |

**[Assembly guide](docs/assembly-guide.md)** ([PDF](docs/assembly-guide.pdf)) · **[Parts to buy](docs/assembly-guide.md#what-you-need)** · **[STL files](design/print)** · **[Firmware](firmware/README.md)**

## At a glance

| | |
|---|---|
| **Size** | 195 mm across, 79 mm high |
| **Drawing area** | About 164 mm across |
| **Printed parts** | 8, in PLA+ or PETG. Only one needs a little support |
| **Motors** | 2 × 28BYJ-48 with ULN2003 drivers |
| **Movement** | Two arms on 6 ball bearings, driven by 3 GT2 belts |
| **Electronics** | ESP32 (NodeMCU-32S style), 2 slot sensors |
| **Power** | 5 V, 2 A or more |
| **Tools** | Screwdriver, hex keys, soldering iron, multimeter |

## What it can do

- **Draw your own designs.** Upload `.thr` and `.svg` files, or draw in the [built-in editor](firmware/editor/README.md) and watch a simulation first.
- **Set itself up.** It opens its own hotspot on the first start and helps you connect it to your Wi-Fi.
- **Find its home position** with two sensors, clear the sand, pause and show the progress live.
- **Update over Wi-Fi.** If an update fails, it goes back to the old version.

## Build your own

![All parts of the table, pulled apart](docs/images/00-parts.jpg)

1. **Print the parts.** Start with the small test pieces. The [guide](docs/assembly-guide.md#printed-parts) lists every file.
2. **Put it together.** The [guide](docs/assembly-guide.md) shows each of the 25 steps with pictures, and the [wiring guide](docs/wiring/wire-guide.md) shows where every wire goes.
3. **Load the firmware** with a USB cable, from [Mac, Windows or Linux](docs/assembly-guide.md#21-load-the-firmware).
4. **Plug in the 5 V supply and connect the table to your Wi-Fi.** Join the hotspot **Sandroid** with your phone and [follow the page](docs/assembly-guide.md#23-connect-it-to-your-wi-fi).
5. **Calibrate the arms.** This is needed once, before the first drawing. [The table's page guides you](docs/assembly-guide.md#24-calibrate-the-arms).
6. **Add the tray, sand and ball,** and start your first drawing.

> **Use a 5 V supply only.** A 12 V adapter fits the same jack, but it destroys the electronics.

## Good to know

- **The tray turns in the shell?** Hold it still with a small piece of sticky tape at the edge.
- **The elbow block is too tight?** Shave or sand its slanted sides a little.
- **The ball jerks or gets lost?** Lower the speed and lay a thin, smooth plastic sheet under the sand.

More help is in [If something doesn't work](docs/assembly-guide.md#if-something-doesnt-work).

## What's in this project

| Folder | What's inside |
|---|---|
| [docs](docs) | Assembly guide and wiring |
| [design](design) | SolidCraft files and the STL files to print |
| [firmware](firmware) | ESP32 firmware, its web page and the design editor |

To change the design, open `design/table.sc` in SolidCraft, or `design/table-moving.sc` for the version with moving joints. Both are built by `design/table.py`, which has all sizes at the top.

## License and credits

The firmware is [MIT](firmware/LICENSE).

- Motor and driver models in the pictures and video: mgesteiro, FreeCAD-models, CC BY-SA 4.0 (recoloured)
- NodeMCU-32S model in the pictures and video: jason9075, esp32-overview, MIT License
- Music in the video: 'Solace' by Scott Buckley, released under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (shortened), [www.scottbuckley.com.au](https://www.scottbuckley.com.au)
