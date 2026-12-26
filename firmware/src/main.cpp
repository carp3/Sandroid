#include "button.h"
#include "motion.h"
#include "network.h"
#include "patterns.h"
#include "settings.h"
#include "update.h"
#include "web.h"
#include <Arduino.h>

void setup() {
  Serial.begin(115200);
  Serial.printf("\n%s\n", kFirmwareMark);
  motion::begin();              // first, so the motor pins are quiet
  settings.load();
  if (countPowerCycle()) settings.forgetWifi();
  button::begin();
  if (!patterns::begin()) Serial.println("The pattern storage does not work");
  network::begin();
  web::begin();
}

void loop() {
  static bool settled = false;
  if (!settled && millis() > 10000) { settled = true; clearPowerCycles(); }
  network::loop();
  button::loop();
  update::confirmWhenStable();
  delay(5);
}
