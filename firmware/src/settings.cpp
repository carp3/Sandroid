#include "settings.h"
#include "config.h"
#include <Preferences.h>
#include <esp_system.h>

Settings settings;

static constexpr const char* kSpace = "sand";
static constexpr uint8_t kCyclesForReset = 5;

void Settings::load() {
  Preferences p;
  p.begin(kSpace, false);
  speed = p.getFloat("speed", speed);
  clearFirst = p.getBool("clear", clearFirst);
  stepRate = p.getFloat("rate", stepRate);
  reverse1 = p.getBool("rev1", reverse1);
  calibrated = p.getBool("calib", calibrated);
  reverse2 = p.getBool("rev2", reverse2);
  offset1 = p.getFloat("off1", offset1);
  offset2 = p.getFloat("off2", offset2);
  backlash1 = p.getFloat("lash1", backlash1);
  backlash2 = p.getFloat("lash2", backlash2);
  light = p.getBool("light", light);
  hostname = p.getString("host", kDefaultHostname);
  ssid = p.getString("ssid", "");
  password = p.getString("pass", "");
  p.end();
}

void Settings::resetMotors() {
  const Settings fresh;
  stepRate = fresh.stepRate;
  reverse1 = fresh.reverse1;
  reverse2 = fresh.reverse2;
  offset1 = fresh.offset1;
  offset2 = fresh.offset2;
  backlash1 = fresh.backlash1;
  backlash2 = fresh.backlash2;
  calibrated = fresh.calibrated;
  save();
}

void Settings::save() const {
  Preferences p;
  p.begin(kSpace, false);
  p.putFloat("speed", speed);
  p.putBool("clear", clearFirst);
  p.putFloat("rate", stepRate);
  p.putBool("rev1", reverse1);
  p.putBool("rev2", reverse2);
  p.putFloat("off1", offset1);
  p.putFloat("off2", offset2);
  p.putFloat("lash1", backlash1);
  p.putFloat("lash2", backlash2);
  p.putBool("light", light);
  p.putBool("calib", calibrated);
  p.end();
}

void Settings::saveNetwork() const {
  Preferences p;
  p.begin(kSpace, false);
  p.putString("host", hostname);
  p.putString("ssid", ssid);
  p.putString("pass", password);
  p.end();
}

void Settings::forgetWifi() {
  ssid = "";
  password = "";
  saveNetwork();
}

bool countPowerCycle() {
  if (esp_reset_reason() != ESP_RST_POWERON) return false;  // not after crashes, updates or voltage dips
  Preferences p;
  p.begin(kSpace, false);
  const uint8_t n = p.getUChar("cycles", 0) + 1;
  p.putUChar("cycles", n >= kCyclesForReset ? 0 : n);
  p.end();
  return n >= kCyclesForReset;
}

void clearPowerCycles() {
  Preferences p;
  p.begin(kSpace, false);
  if (p.getUChar("cycles", 0)) p.putUChar("cycles", 0);
  p.end();
}
