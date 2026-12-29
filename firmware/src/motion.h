// Runs the motors. Commands return at once; the work happens in its own task and a timer interrupt.
#pragma once
#include <Arduino.h>

namespace motion {

enum class State : uint8_t { Idle, Homing, Clearing, Moving, Drawing, Testing };

struct Status {
  State state;
  bool paused, homed;
  bool sensor1, sensor2;   // raw level, for testing
  float x, y;              // ball position, -1..1 (only meaningful when homed)
  float progress;          // 0..1 while drawing
  uint32_t point;          // last pattern point reached
  uint32_t seconds;        // drawing time so far, without pauses
  String pattern;          // name of the pattern being drawn, or empty
  String error;            // last problem, or empty
};

void begin();
Status status();

void home();                       // find both sensors, then go to the centre
void clear();                      // wipe the sand with a spiral
void draw(const String& name);     // homes first if needed
void jog(int motor, float degrees);// turn one arm, also works before homing
// Calibration: `pose` turns both arms to an angle against the table. `nudge` turns one arm a little
// and says "this is where you already thought you were", so the correction is saved with every nudge.
bool pose(float angle1, float angle2, bool homeFirst);  // false while the table does something else
bool nudge(int motor, float degrees);                   // the same, or while the home position is unknown
void stop();
void pause(bool on);

// Motor test: each motor turns on its own. Any other command ends it, and so does losing contact.
struct TestMotor {
  bool running, sensor;     // sensor: true = blocked
  int speed;                // half steps per second, with sign
  int32_t position;         // half steps
  uint32_t seen;            // how often the sensor saw something during tests
  int32_t width;            // how wide that was, in half steps
  const char* why;          // why it stopped
};
bool testGo(int motor, float speed, float degrees, bool stopOnSensor);  // false while the table does something else
void testStop(int motor);
void testAlive();                  // call at least every 2 seconds, or the test stops
TestMotor testStatus(int motor);

void shutDown();                   // for firmware updates: stop everything
bool isDrawing(const String& name);

}  // namespace motion
