#!/bin/zsh
# Double-click: loads the motor test onto the ESP32 and opens the page.
# Load the normal firmware again afterwards:  pio run -t upload  (in the firmware folder)
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
pio run -t upload || { echo "Could not load the test program. Is the USB cable plugged in?"; exit 1; }
(sleep 2; open http://localhost:8765) &
uv run --no-project --with pyserial python server.py
