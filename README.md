# Sandroid

A small 3D-printed table that draws in sand. Two motors under the tray move a magnet, and the magnet pulls a steel ball through the sand. An ESP32 runs it, and you control it from your phone.

![The inside of the table](design/renders/table.png)

> **Status: not built yet.** The design is checked for collisions on the computer and the firmware is tested with a simulated table. Neither has run on a finished table.

| Folder | What's inside |
|---|---|
| [docs](docs) | [Assembly guide](docs/assembly-guide.md) ([PDF](docs/assembly-guide.pdf)) and [wiring](docs/wiring/wire-guide.md) |
| [design](design) | SolidCraft files and the [STL files](design/print) to print |
| [firmware](firmware) | [ESP32 firmware](firmware/README.md), its web page and the [design editor](firmware/editor/README.md) |

## Design files

- `design/table.sc`: the whole table
- `design/table-moving.sc`: the same with moving joints
- `design/table.py`: builds the SolidCraft command scripts for the table and for each part
- `design/print`: STL files. The [assembly guide](docs/assembly-guide.md) lists the parts you need; `test.stl`, `nut_test.stl` and `socket_test.stl` are extra test prints to check fits.

## License and credits

The firmware is [MIT](firmware/LICENSE). Credits for the models shown in the guide's pictures are at the end of the [assembly guide](docs/assembly-guide.md#credits).
