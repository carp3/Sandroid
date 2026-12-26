#include "button.h"
#include "config.h"
#include "motion.h"
#include "network.h"
#include "settings.h"
#include <Arduino.h>

namespace button {

static constexpr uint32_t kHoldMs = 5000;

void begin() {
  pinMode(kButtonPin, INPUT_PULLUP);
  pinMode(kLedPin, OUTPUT);
}

void loop() {
  static uint32_t pressedAt = 0;
  const uint32_t now = millis();
  if (digitalRead(kButtonPin) == HIGH) {
    pressedAt = 0;
    // slow blinking = hotspot open, short flashes = looking for the Wi-Fi, off = all is well
    const bool on = network::inSetup() ? now / 500 % 2 : !network::connected() && now % 1000 < 60;
    digitalWrite(kLedPin, on && settings.light);
    return;
  }
  if (!pressedAt) pressedAt = now | 1;
  digitalWrite(kLedPin, now / 100 % 2);
  if (now - pressedAt < kHoldMs) return;
  digitalWrite(kLedPin, HIGH);
  settings.forgetWifi();
  motion::shutDown();
  while (digitalRead(kButtonPin) == LOW) delay(10);   // held during a restart it would start the USB loader
  ESP.restart();
}

}  // namespace button
