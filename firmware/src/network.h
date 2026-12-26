// Wi-Fi: joins the saved network, or opens the "Sandroid" hotspot with a setup page.
#pragma once
#include <Arduino.h>

namespace network {

void begin();
void loop();

bool inSetup();                 // the hotspot is open
bool connected();
String address();               // IP address in the home network, or empty
String networksJson(bool rescan);

// Setup: try a network while the hotspot stays open, so mistakes can be reported.
void tryNetwork(const String& ssid, const String& password, const String& hostname);
String setupJson();             // {"state":"idle|trying|ok|failed","error":..,"ssid":..,"host":..,"ip":..}

bool validHostname(const String& name);
void restartSoon(uint32_t ms);

}  // namespace network
