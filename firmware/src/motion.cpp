#include "motion.h"
#include "config.h"
#include "patterns.h"
#include "settings.h"
#include <atomic>
#include <pattern.h>
#include <planner.h>
#include <soc/gpio_struct.h>
#include <spinner.h>
#include <tab_finder.h>

namespace motion {
namespace {

using namespace sand;

enum class Order : uint8_t { Stop, Home, Clear, Draw, Jog, Pose, Nudge, Test };
struct Command {
  uint32_t id;
  Order order;
  int motor;
  float degrees, degrees2;
  char name[patterns::kMaxName + 1];
};

// ---------- timer interrupt: the only code that moves the motors ----------

struct Coils { uint32_t set0[8], clear0[8], set1[8], clear1[8]; };  // GPIO 0-31 and 32-39

portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;
SegmentQueue<64> queue;
StepGenerator generator;
DRAM_ATTR Coils coils[2];
volatile int32_t position[2];   // half steps
volatile uint8_t phase[2];
volatile bool reversed[2];
volatile bool halted = false;
volatile uint32_t activeTicks = 0;
Spinner spinners[2];
volatile bool testing = false;    // the spinners move the motors instead of the queue
hw_timer_t* timer = nullptr;

void prepareCoils(Coils& c, const uint8_t (&pins)[4]) {
  static const uint8_t halfSteps[8] = {0b0001, 0b0011, 0b0010, 0b0110, 0b0100, 0b1100, 0b1000, 0b1001};
  memset(&c, 0, sizeof c);
  for (int p = 0; p < 8; p++)
    for (int i = 0; i < 4; i++) {
      const bool on = halfSteps[p] >> i & 1, high = pins[i] >= 32;
      const uint32_t bit = 1u << (pins[i] & 31);
      (high ? (on ? c.set1 : c.clear1) : (on ? c.set0 : c.clear0))[p] |= bit;
    }
  for (uint8_t pin : pins) { pinMode(pin, OUTPUT); digitalWrite(pin, LOW); }
}

inline void step(int m, int direction) {
  position[m] = position[m] + direction;
  phase[m] = (phase[m] + (reversed[m] ? -direction : direction)) & 7;
  const Coils& c = coils[m];
  const uint8_t p = phase[m];
  GPIO.out_w1tc = c.clear0[p];
  GPIO.out1_w1tc.val = c.clear1[p];
  GPIO.out_w1ts = c.set0[p];
  GPIO.out1_w1ts.val = c.set1[p];
}

void IRAM_ATTR onTimer() {
  portENTER_CRITICAL_ISR(&mux);
  if (!halted) {
    int s1, s2;
    if (testing) {
      if ((s1 = spinners[0].tick())) step(0, s1);
      if ((s2 = spinners[1].tick())) step(1, s2);
    } else if (generator.tick(queue, s1, s2)) {
      activeTicks = activeTicks + 1;
      if (s1) step(0, s1);
      if (s2) step(1, s2);
    }
  }
  portEXIT_CRITICAL_ISR(&mux);
}

// Without current the gears hold the arms, and nothing gets warm or hums.
void releaseCoils(const Coils& c) {
  uint32_t all0 = 0, all1 = 0;
  for (int p = 0; p < 8; p++) { all0 |= c.set0[p]; all1 |= c.set1[p]; }
  portENTER_CRITICAL(&mux);
  GPIO.out_w1tc = all0;
  GPIO.out1_w1tc.val = all1;
  portEXIT_CRITICAL(&mux);
}
void releaseCoils() { for (const Coils& c : coils) releaseCoils(c); }

void dropQueue() {
  portENTER_CRITICAL(&mux);
  queue.clear();
  generator.reset();
  portEXIT_CRITICAL(&mux);
}

// ---------- motion task ----------

QueueHandle_t commands;
std::atomic<uint32_t> newest{0};
std::atomic<uint32_t> current{0};      // id of the command being carried out
std::atomic<bool> isPaused{false}, isHomed{false};
std::atomic<State> state{State::Idle};
std::atomic<Order> latest{Order::Stop};
std::atomic<uint32_t> patternLength{0};
SemaphoreHandle_t textLock;
String patternName, errorText;

bool cancelled() { return newest.load() != current; }

void setText(String& where, const String& what) {
  xSemaphoreTake(textLock, portMAX_DELAY);
  where = what;
  xSemaphoreGive(textLock);
}

struct Sink : SegmentSink {
  bool push(const Segment& s) override {
    while (!cancelled()) {
      if (queue.push(s)) return true;
      vTaskDelay(pdMS_TO_TICKS(5));
    }
    return false;
  }
} sink;

Planner planner(sink);

void useSettings(double speed) {
  planner.limits.speed = speed;
  planner.limits.stepRate = settings.stepRate;
  planner.limits.backlash1 = settings.backlash1;
  planner.limits.backlash2 = settings.backlash2;
}

bool waitUntilDone() {
  while (!cancelled()) {
    portENTER_CRITICAL(&mux);
    const bool idle = queue.empty() && !generator.busy();
    portEXIT_CRITICAL(&mux);
    if (idle) return true;
    vTaskDelay(pdMS_TO_TICKS(5));
  }
  return false;
}

bool toCentre() {
  state = State::Moving;
  useSettings(settings.speed);
  const Joints j = planner.joints();
  // Close the elbow evenly, so the ball runs straight in.
  const double middle = (j.a1 + j.a2) / 2, half = (j.a2 - j.a1) / 2;
  const double target = 180 * std::round((half - 90) / 180) + 90;
  return planner.turnTo({middle - target, middle + target}) && waitUntilDone();
}

// Turn both arms together, so the ball runs in a circle, until both tabs have passed their sensors.
bool findSensors() {
  state = State::Homing;
  isHomed = false;
  TabFinder tab[2];
  const int32_t start = position[0];
  const int32_t limit = (int32_t)(400 * kStepsPerDegree);
  while (!cancelled()) {
    tab[0].update(digitalRead(kSensor1Pin), position[0]);
    tab[1].update(digitalRead(kSensor2Pin), position[1]);
    if (tab[0].found() && tab[1].found()) break;
    if (position[0] - start > limit) {
      const char* which = tab[0].found() ? "elbow sensor" : tab[1].found() ? "shoulder sensor" : "two sensors";
      setText(errorText, String("Homing failed: the ") + which + " did not see the arm. Check the wiring.");
      return false;
    }
    if (queue.size() < 3) queue.push({17, 17, (uint32_t)(17 * kTickHz / kHomingRate), 0, 0});
    vTaskDelay(1);
  }
  if (cancelled() || !waitUntilDone()) return false;
  const double a1 = kSensorAngle1 + settings.offset1 + (position[0] - tab[0].centre()) / kStepsPerDegree;
  const double a2 = kSensorAngle2 + settings.offset2 + (position[1] - tab[1].centre()) / kStepsPerDegree;
  portENTER_CRITICAL(&mux);
  position[0] = lround(a1 * kStepsPerDegree);
  position[1] = lround(a2 * kStepsPerDegree);
  portEXIT_CRITICAL(&mux);
  planner.syncForward(position[0], position[1]);
  isHomed = true;
  return true;
}

bool ensureHomed() { return isHomed || findSensors(); }

bool spiral(bool inwards) {
  state = State::Clearing;
  useSettings(kClearSpeed);
  const double from = inwards ? 1 : 0, to = 1 - from;
  const double turns = kReach / kClearPitch;
  if (!planner.begin(0, from)) return false;
  if (inwards && !planner.drawTo(2 * kPi, 1, 0)) return false;            // one clean lap along the edge
  const double t0 = inwards ? 2 * kPi : 0, t1 = t0 + turns * 2 * kPi;
  if (!planner.drawTo(t1, to, 0)) return false;
  if (!inwards && !planner.drawTo(t1 + 2 * kPi, 1, 0)) return false;
  return waitUntilDone();
}

bool drawPattern(const char* name) {
  File file = patterns::open(name);
  PatternHeader header;
  if (!file || file.read((uint8_t*)&header, sizeof header) != sizeof header || !header.valid(file.size())) {
    setText(errorText, String("Could not read “") + name + "”.");
    return false;
  }
  patternLength = 0;
  setText(patternName, name);
  if (!ensureHomed()) return false;

  PatternPoint buffer[128];
  PatternCursor cursor;
  uint32_t index = 0;
  while (index < header.points) {
    const size_t want = std::min<uint32_t>(128, header.points - index);
    if (file.read((uint8_t*)buffer, want * sizeof(PatternPoint)) != want * sizeof(PatternPoint)) {
      setText(errorText, String("Could not read “") + name + "”.");
      return false;
    }
    for (size_t i = 0; i < want; i++, index++) {
      cursor.next(buffer[i]);
      if (index == 0) {
        if (settings.clearFirst && !spiral(cursor.rho() < 0.5)) return false;   // end where the pattern starts
        state = State::Moving;
        useSettings(settings.speed);
        if (!planner.begin(cursor.theta(), cursor.rho()) || !waitUntilDone()) return false;
        portENTER_CRITICAL(&mux);
        activeTicks = 0;
        generator.reset();
        portEXIT_CRITICAL(&mux);
        patternLength = std::max<uint32_t>(header.length, 1);
        state = State::Drawing;
      } else {
        useSettings(settings.speed);                                            // speed changes take effect at once
        if (!planner.drawTo(cursor.theta(), cursor.rho(), index)) return false;
      }
    }
  }
  return waitUntilDone();
}

// ---------- motor test ----------

constexpr uint32_t kAlone = 2000, kRest = 1500;     // ms
constexpr int kSettled = 2;                         // equal sensor readings needed, 1 ms apart
struct TestState {
  bool stopOnSensor = false, level = false, raw = false;
  int count = 0;
  int32_t rawAt = 0, blockedAt = 0;
  uint32_t seen = 0, stoppedAt = 0;
  int32_t width = 0;
  bool wasRunning = false, resting = true;
  const char* why = "";
};
TestState tests[2];
std::atomic<uint32_t> lastSign{0};

void halt(int m, const char* why) {
  portENTER_CRITICAL(&mux);
  if (spinners[m].running()) { spinners[m].halt(); tests[m].why = why; }
  portEXIT_CRITICAL(&mux);
}

void runTest() {
  static const uint8_t pins[2] = {kSensor1Pin, kSensor2Pin};
  state = State::Testing;
  isHomed = false;                                  // a test may lose steps
  for (int m = 0; m < 2; m++) {
    tests[m].level = tests[m].raw = digitalRead(pins[m]);
    tests[m].wasRunning = false;
    tests[m].resting = true;
  }
  portENTER_CRITICAL(&mux);
  if (!cancelled()) testing = true;
  portEXIT_CRITICAL(&mux);
  uint32_t before = micros();
  while (!cancelled()) {
    vTaskDelay(1);
    const uint32_t now = micros();
    const float seconds = std::min((now - before) / 1e6f, 0.05f);
    before = now;
    const uint32_t sign = lastSign;                 // read first: it must not be newer than millis()
    if (millis() - sign > kAlone) for (int m = 0; m < 2; m++) halt(m, "no contact");
    bool any = false;
    for (int m = 0; m < 2; m++) {
      TestState& t = tests[m];
      portENTER_CRITICAL(&mux);
      spinners[m].control(seconds);
      const bool running = spinners[m].running();
      const int32_t at = position[m];
      portEXIT_CRITICAL(&mux);
      const bool level = digitalRead(pins[m]);
      if (level != t.raw) { t.raw = level; t.rawAt = at; t.count = 0; }
      if (t.raw != t.level && ++t.count >= kSettled) {
        t.level = t.raw;
        if (t.level) {
          t.seen++;
          t.blockedAt = t.rawAt;
          if (t.stopOnSensor) halt(m, "sensor");
        } else {
          t.width = abs(t.rawAt - t.blockedAt);
        }
      }
      if (running) t.resting = false;
      if (t.wasRunning && !running) t.stoppedAt = millis();
      if (!running && !t.resting && millis() - t.stoppedAt > kRest) { releaseCoils(coils[m]); t.resting = true; }
      t.wasRunning = running;
      any |= running || !t.resting;
    }
    portENTER_CRITICAL(&mux);
    const bool finished = !any && !spinners[0].running() && !spinners[1].running();
    if (finished) testing = false;
    portEXIT_CRITICAL(&mux);
    if (finished) return;
  }
}

// Turn one arm, then move the home position by the same amount: the arm turned, its angle stays.
void correct(int m, float degrees) {
  if (!isHomed) return;
  state = State::Moving;
  useSettings(kClearSpeed);
  const Joints from = planner.joints();
  Joints to = from;
  (m ? to.a2 : to.a1) += degrees;
  if (planner.turnTo(to)) waitUntilDone();
  dropQueue();                                      // after a stop: count only what it really turned
  planner.sync(position[0], position[1]);
  const double turned = m ? planner.joints().a2 - from.a2 : planner.joints().a1 - from.a1;
  portENTER_CRITICAL(&mux);
  position[m] = position[m] - lround(turned * kStepsPerDegree);
  portEXIT_CRITICAL(&mux);
  float& offset = m ? settings.offset2 : settings.offset1;
  offset = std::remainder(offset - turned, 360.0);
  settings.save();
}

void carryOut(const Command& c) {
  useSettings(settings.speed);
  switch (c.order) {
    case Order::Stop: break;
    case Order::Test: runTest(); break;
    case Order::Home: if (findSensors()) toCentre(); break;
    case Order::Clear: if (ensureHomed()) spiral(true); break;
    case Order::Draw: drawPattern(c.name); break;
    case Order::Jog: {
      state = State::Moving;
      Joints j = planner.joints();
      (c.motor == 1 ? j.a1 : j.a2) += c.degrees;
      if (planner.turnTo(j)) waitUntilDone();
      break;
    }
    case Order::Pose: {
      if (!(c.motor ? findSensors() : ensureHomed())) break;
      state = State::Moving;
      useSettings(kClearSpeed);
      const Joints j = planner.joints();
      if (planner.turnTo({nearestTurn(c.degrees, j.a1), nearestTurn(c.degrees2, j.a2)})) waitUntilDone();
      break;
    }
    case Order::Nudge: correct(c.motor == 2, c.degrees); break;
  }
}

void task(void*) {
  timer = timerBegin(0, 80, true);
  timerAttachInterrupt(timer, onTimer, false);   // runs on this core, away from Wi-Fi
  timerAlarmWrite(timer, 1000000 / kTickHz, true);
  timerAlarmEnable(timer);
  uint32_t quietSince = millis();
  bool resting = false;
  for (;;) {
    Command c;
    if (xQueueReceive(commands, &c, pdMS_TO_TICKS(200))) {
      current = c.id;
      dropQueue();
      planner.sync(position[0], position[1]);
      if (c.order != Order::Stop) setText(errorText, "");
      if (reversed[0] != settings.reverse1 || reversed[1] != settings.reverse2) isHomed = false;
      reversed[0] = settings.reverse1;
      reversed[1] = settings.reverse2;
      resting = false;
      carryOut(c);
      dropQueue();                               // after a stop: whatever was still planned
      planner.sync(position[0], position[1]);
      patternLength = 0;
      setText(patternName, "");
      state = State::Idle;
      quietSince = millis();
    } else if (!resting && millis() - quietSince > 1500) {
      releaseCoils();
      resting = true;
    }
  }
}

void give(Order order, int motor = 0, float degrees = 0, const char* name = "", float degrees2 = 0) {
  Command c{};
  c.id = ++newest;                               // cancels whatever is running
  c.order = order;
  c.motor = motor;
  c.degrees = degrees;
  c.degrees2 = degrees2;
  strlcpy(c.name, name, sizeof c.name);
  latest = order;
  if (order != Order::Test) {                    // a normal command ends the motor test
    for (int m = 0; m < 2; m++) halt(m, "stopped");
    testing = false;
  }
  isPaused = halted = false;
  xQueueOverwrite(commands, &c);
}

}  // namespace

void begin() {
  prepareCoils(coils[0], kMotor1Pins);
  prepareCoils(coils[1], kMotor2Pins);
  pinMode(kSensor1Pin, INPUT);
  pinMode(kSensor2Pin, INPUT);
  textLock = xSemaphoreCreateMutex();
  commands = xQueueCreate(1, sizeof(Command));
  xTaskCreatePinnedToCore(task, "motion", 8192, nullptr, 5, nullptr, 1);
}

Status status() {
  Status s;
  int32_t p[2];
  portENTER_CRITICAL(&mux);
  p[0] = position[0];
  p[1] = position[1];
  const Segment done = generator.lastDone();
  const uint32_t ticks = activeTicks;
  portEXIT_CRITICAL(&mux);
  s.state = state;
  s.paused = isPaused;
  s.homed = isHomed;
  s.sensor1 = digitalRead(kSensor1Pin);
  s.sensor2 = digitalRead(kSensor2Pin);
  const Point at = forward({p[0] / kStepsPerDegree, p[1] / kStepsPerDegree});
  s.x = at.x;
  s.y = at.y;
  const bool drawing = s.state == State::Drawing;
  const uint32_t length = patternLength;
  s.progress = drawing && length ? std::min(1.0f, done.travelled / length) : 0;
  s.point = drawing ? done.point : 0;
  s.seconds = drawing ? ticks / kTickHz : 0;
  xSemaphoreTake(textLock, portMAX_DELAY);
  s.pattern = patternName;
  s.error = errorText;
  xSemaphoreGive(textLock);
  return s;
}

void home() { give(Order::Home); }
void clear() { give(Order::Clear); }
void draw(const String& name) { give(Order::Draw, 0, 0, name.c_str()); }
void jog(int motor, float degrees) { give(Order::Jog, motor, degrees); }

// `newest` differs from `current` while a command waits for the motion task.
bool isFree() { return newest.load() == current.load() && state == State::Idle; }
bool pose(float angle1, float angle2, bool homeFirst) {
  if (!isFree()) return false;
  give(Order::Pose, homeFirst, angle1, "", angle2);
  return true;
}
bool nudge(int motor, float degrees) {
  if (!isFree() || !isHomed) return false;
  give(Order::Nudge, motor, degrees);
  return true;
}

void stop() { give(Order::Stop); }

void pause(bool on) {
  if (state == State::Idle || state == State::Testing) on = false;
  isPaused = halted = on;
  if (on) releaseCoils();                        // the gears hold the arms
}

bool testGo(int motor, float speed, float degrees, bool stopOnSensor) {
  if (latest != Order::Test && !isFree()) return false;
  const int m = motor == 2;
  lastSign = millis();
  portENTER_CRITICAL(&mux);
  tests[m].stopOnSensor = stopOnSensor;
  tests[m].why = "";
  spinners[m].go(speed, lround(degrees * kStepsPerDegree));
  const bool already = testing;
  portEXIT_CRITICAL(&mux);
  if (!already) give(Order::Test);
  return true;
}

void testStop(int motor) { halt(motor == 2, "stopped"); }
void testAlive() { lastSign = millis(); }

TestMotor testStatus(int motor) {
  const int m = motor == 2;
  const TestState& t = tests[m];
  TestMotor r;
  r.sensor = digitalRead(m ? kSensor2Pin : kSensor1Pin);
  r.seen = t.seen;
  r.width = t.width;
  portENTER_CRITICAL(&mux);
  r.running = spinners[m].running();
  r.speed = (int)spinners[m].speed();
  r.position = position[m];
  r.why = t.why;
  portEXIT_CRITICAL(&mux);
  return r;
}

void shutDown() {
  stop();
  for (int i = 0; i < 100 && state != State::Idle; i++) delay(10);
  releaseCoils();
}

bool isDrawing(const String& name) {
  xSemaphoreTake(textLock, portMAX_DELAY);
  const bool yes = patternName == name;
  xSemaphoreGive(textLock);
  return yes;
}

}  // namespace motion
