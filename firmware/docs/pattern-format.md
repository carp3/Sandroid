# Pattern format (`.sand`)

The web page converts `.thr` and `.svg` files to this format before the upload. All numbers are little-endian.

| Offset | Type | Meaning |
|---|---|---|
| 0 | 4 characters | `SND1` |
| 4 | uint32 | Number of points |
| 8 | uint32 | Length of the line in mm |
| 12 | uint32 | Not used, 0 |
| 16 | points | 4 bytes each |

Each point:

| Type | Meaning |
|---|---|
| int16 | Change of the angle since the last point, in 1/10000 radian. The first point starts from 0 |
| uint16 | Distance from the centre: 0 = centre, 65535 = edge |

Angles are counter-clockwise from the right, seen from above. Between two points, angle and distance change evenly together, like in `.thr` files.
Turns of more than 3.2767 radians are split into several points.
