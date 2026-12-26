// Turns each motor on its own, controlled over USB by server.py.
// Commands, one per line:  G motor speed steps stop   (steps 0 = until stopped, sign of speed = direction)
//                          X   stop both     X motor   stop one     P   still there
// Without a P for one second both motors stop.
#include <Arduino.h>
#include "config.h"
#include "geometry.h"

constexpr float kStartSpeed = 100, kAcceleration = 600;      // half steps per second (per second)
constexpr uint32_t kAlone = 1000, kRest = 1500, kSettle = 1500;  // ms, ms, us
const uint8_t kHalfSteps[8] = {1, 3, 2, 6, 4, 12, 8, 9};

struct Motor {
  const uint8_t* pins;
  uint8_t sensor;
  bool running = false, powered = false, stopOnSensor = false;
  int direction = 1;
  int32_t position = 0, left = 0;       // left 0 = no end
  float speed = 0, wanted = 0;
  uint32_t nextStep = 0, stoppedAt = 0;
  bool level = false, raw = false;
  uint32_t rawSince = 0;
  int32_t rawAt = 0, blockedAt = 0, width = 0;
  uint32_t seen = 0;
  const char* why = "";
};
Motor motors[2];
uint32_t lastSign = 0;

void coils(const Motor& m, uint8_t bits) { for (int i = 0; i < 4; i++) digitalWrite(m.pins[i], bits >> i & 1); }

void halt(Motor& m, const char* why) {
  if (!m.running) return;
  m.running = false;
  m.speed = 0;
  m.stoppedAt = millis();
  m.why = why;
}

void readSensor(Motor& m) {
  const bool now = digitalRead(m.sensor);
  const uint32_t t = micros();
  if (now != m.raw) { m.raw = now; m.rawSince = t; m.rawAt = m.position; }
  if (m.raw == m.level || t - m.rawSince < kSettle) return;
  m.level = m.raw;
  if (m.level) {
    m.seen++;
    m.blockedAt = m.rawAt;
    if (m.stopOnSensor) halt(m, "sensor");
  } else {
    m.width = abs(m.rawAt - m.blockedAt);
  }
}

void turn(Motor& m) {
  if (!m.running) {
    if (m.powered && millis() - m.stoppedAt > kRest) { coils(m, 0); m.powered = false; }
    return;
  }
  const uint32_t t = micros();
  if ((int32_t)(t - m.nextStep) < 0) return;
  m.position += m.direction;
  coils(m, kHalfSteps[m.position & 7]);
  m.powered = true;
  if (m.left && !--m.left) return halt(m, "done");
  float limit = m.wanted;
  if (m.left) limit = min(limit, sqrtf(kStartSpeed * kStartSpeed + 2 * kAcceleration * m.left));
  m.speed = min(limit, max(m.speed, min(kStartSpeed, m.wanted)) + kAcceleration / max(m.speed, kStartSpeed));
  m.nextStep = t + (uint32_t)(1e6f / m.speed);
}

void command(const char* s) {
  int motor = 0, stop = 0;
  long speed = 0, steps = 0;
  if (s[0] == 'P') { lastSign = millis(); return; }
  if (s[0] == 'X') {
    const bool one = sscanf(s + 1, "%d", &motor) == 1;
    for (int i = 0; i < 2; i++) if (!one || motor == i + 1) halt(motors[i], "stopped");
    return;
  }
  if (s[0] != 'G' || sscanf(s + 1, "%d %ld %ld %d", &motor, &speed, &steps, &stop) != 4) return;
  if (motor < 1 || motor > 2 || !speed || steps < 0) return;
  Motor& m = motors[motor - 1];
  const int direction = speed > 0 ? 1 : -1;
  if (!m.running || direction != m.direction) { m.speed = 0; m.nextStep = micros(); }
  m.direction = direction;
  m.wanted = constrain(labs(speed), 20L, 1000L);
  m.left = steps;
  m.stopOnSensor = stop;
  m.why = "";
  m.running = true;
  lastSign = millis();
}

void report() {
  char text[260];
  int n = snprintf(text, sizeof text, "S [");
  for (int i = 0; i < 2; i++) {
    const Motor& m = motors[i];
    n += snprintf(text + n, sizeof text - n, "%s{\"run\":%d,\"speed\":%d,\"pos\":%ld,\"sensor\":%d,\"seen\":%u,\"width\":%ld,\"why\":\"%s\"}", i ? "," : "",
                  m.running, (int)(m.speed * m.direction), (long)m.position, m.level, (unsigned)m.seen, (long)m.width, m.why);
  }
  snprintf(text + n, sizeof text - n, "]");
  if (Serial.availableForWrite() > (int)sizeof text) Serial.println(text);      // never wait for the USB port
}

void setup() {
  motors[0].pins = kMotor1Pins; motors[0].sensor = kSensor1Pin;
  motors[1].pins = kMotor2Pins; motors[1].sensor = kSensor2Pin;
  for (Motor& m : motors) {
    for (int i = 0; i < 4; i++) { pinMode(m.pins[i], OUTPUT); digitalWrite(m.pins[i], LOW); }
    pinMode(m.sensor, INPUT);
    m.level = m.raw = digitalRead(m.sensor);
  }
  Serial.setTxBufferSize(1024);
  Serial.begin(115200);
}

void loop() {
  static char line[64];
  static size_t have = 0;
  static uint32_t reported = 0;
  for (Motor& m : motors) { readSensor(m); turn(m); }
  while (Serial.available()) {
    const char c = Serial.read();
    if (c == '\n') { line[have] = 0; command(line); have = 0; }
    else if (have < sizeof line - 1) line[have++] = c;
  }
  if (millis() - lastSign > kAlone) for (Motor& m : motors) halt(m, "no contact");
  if (millis() - reported >= 100) { reported = millis(); report(); }
}
