# HTTP API

Every request except GET needs the header `X-Sandroid: 1`. Values are sent as a URL-encoded form. Errors are plain text.

| Request | Values | What it does |
|---|---|---|
| `GET /api/status` | | State, position, progress, sensors, version |
| `GET /api/hello` | | Name and whether setup is open. Other websites may read it |
| `GET /api/settings` | | All settings except the Wi-Fi |
| `POST /api/settings` | any of `speed`, `clearFirst`, `stepRate`, `reverse1`, `reverse2`, `offset1`, `offset2`, `backlash1`, `backlash2`, `light`, `calibrated` | Changes and saves them |
| `POST /api/settings/reset-motors` | | Stops the table and resets motor and calibration values |
| `GET /api/patterns` | | Lists patterns and memory use |
| `GET`, `PUT`, `DELETE /api/patterns/<name>` | body: [`.sand` file](pattern-format.md) | Loads, saves or deletes a pattern |
| `POST /api/draw` | `name` | Draws a pattern |
| `POST /api/home`, `/api/clear`, `/api/stop` | | Finds home, clears the sand, stops |
| `POST /api/pause` | `on` = 1 or 0 | Pauses or resumes |
| `POST /api/jog` | `motor` = 1 or 2, `degrees` | Turns one arm |
| `GET /api/test` | | Speed, position and sensor of each motor. With the `X-Sandroid` header it also keeps a motor test running |
| `POST /api/test/go` | `motor` = 1 or 2, `speed` = ±20 to ±1000 steps/s, `degrees` (0 = until stopped), `stopOnSensor` | Turns one motor on its own. Ask `GET /api/test` at least every 2 seconds, or it stops |
| `POST /api/test/stop` | `motor` = 1 or 2, or 0 for everything | Stops the test |
| `POST /api/pose` | `angle1`, `angle2`, `home` = 1 to find home first | Turns both arms to an angle against the table, for the calibration |
| `POST /api/nudge` | `motor` = 1 or 2, `degrees` = -30 to 30 | Turns one arm a little and saves that as a correction of its home position |
| `GET /api/networks` | `?rescan` | Wi-Fi networks nearby |
| `GET /api/wifi` | | Progress of the Wi-Fi setup |
| `POST /api/wifi` | `ssid`, `password`, `host` | Tries a network. Only during setup |
| `POST /api/wifi/forget` | | Opens the hotspot again |
| `POST /api/update` | body: `firmware.bin` | Installs a new version |
