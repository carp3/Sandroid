// Settings kept in flash (NVS, the ESP32's replacement for EEPROM). They survive power cuts and updates.
#pragma once
#include <Arduino.h>

struct Settings {
  // drawing
  float speed = 10;          // mm/s
  bool clearFirst = false;   // wipe the sand before each pattern
  // motors
  float stepRate = 200;      // fastest half steps per second. Tested on the original table
  bool reverse1 = false, reverse2 = false;
  float offset1 = 0, offset2 = 0;       // degrees, corrects the home position
  float backlash1 = 0, backlash2 = 0;   // degrees
  bool calibrated = false;   // the calibration page was finished once
  bool light = true;         // blink the blue LED while there is no Wi-Fi
  // network
  String hostname, ssid, password;

  void load();
  void resetMotors();        // calibration and motor values only
  void save() const;         // everything except the network
  void saveNetwork() const;
  void forgetWifi();
};

extern Settings settings;

// Counts quick power cycles. True when the user has asked for a Wi-Fi reset that way.
bool countPowerCycle();
void clearPowerCycles();
