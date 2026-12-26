// The BOOT button on the ESP32 board and its blue LED.
#pragma once

namespace button {
void begin();
void loop();   // held for 5 seconds: forget the Wi-Fi and open the hotspot again
}
