// Runs on your computer: pio test -e native
// It simulates motors, sensors and ball, and compares the drawn line with the pattern.
#include <unity.h>
#include <pattern.h>
#include <planner.h>
#include <spinner.h>
#include <tab_finder.h>
#include <vector>

using namespace sand;

// Plays every segment at once and records where the ball went.
struct Table : SegmentSink {
  SegmentQueue<64> queue;
  StepGenerator gen;
  int32_t pos[2] = {0, 0};
  double seconds = 0, fastest = 0;
  std::vector<Point> trail;
  size_t cancelAfter = SIZE_MAX, segments = 0;

  bool push(const Segment& s) override {
    if (segments++ >= cancelAfter) return false;
    TEST_ASSERT_TRUE(queue.push(s));
    fastest = std::max(fastest, std::max(std::abs(s.d1), std::abs(s.d2)) * (double)kTickHz / s.ticks);
    int a, b;
    while (gen.tick(queue, a, b)) {
      pos[0] += a;
      pos[1] += b;
      seconds += 1.0 / kTickHz;
      if (a || b) trail.push_back(ball());
    }
    return true;
  }
  Point ball() const { return forward({pos[0] / kStepsPerDegree, pos[1] / kStepsPerDegree}); }
};

static double mm(Point a, Point b) { return std::hypot(a.x - b.x, a.y - b.y) * kReach; }
static Point polar(double t, double r) { return {r * std::cos(t), r * std::sin(t)}; }

void setUp() {}
void tearDown() {}

void test_inverse_and_forward_agree() {
  for (double t = -7; t < 7; t += .37)
    for (double r = 0; r <= 1; r += .05) TEST_ASSERT_TRUE(mm(forward(inverse(t, r)), polar(t, r)) < 1e-6);
}

void test_generator_makes_exact_steps() {
  SegmentQueue<8> q;
  StepGenerator g;
  q.push({-7, 13, 100, 0, 0});
  q.push({5, 0, 5, 0, 0});
  int a, b, sa = 0, sb = 0, ticks = 0;
  while (g.tick(q, a, b)) { sa += a; sb += b; ticks++; }
  TEST_ASSERT_EQUAL(-2, sa);
  TEST_ASSERT_EQUAL(13, sb);
  TEST_ASSERT_EQUAL(105, ticks);
}

void test_flower_is_accurate_and_within_limits() {
  Table table;
  Planner plan(table);
  plan.limits.speed = 10;
  plan.sync(12345, -6789);
  table.pos[0] = 12345;
  table.pos[1] = -6789;
  auto rho = [](double t) { return .6 + .35 * std::cos(7 * t); };
  TEST_ASSERT_TRUE(plan.begin(0, rho(0)));
  table.trail.clear();
  table.seconds = 0;
  std::vector<Point> ideal;
  for (int i = 1; i <= 2000; i++) {
    const double t = i * 2 * kPi / 1000;
    TEST_ASSERT_TRUE(plan.drawTo(t, rho(t), i));
    ideal.push_back(polar(t, rho(t)));
  }
  double worst = 0;
  size_t from = 0;
  for (Point p : ideal) {               // both go the same way round, so search a moving window
    double best = 1e9;
    size_t at = from;
    for (size_t k = from; k < std::min(from + 400, table.trail.size()); k++)
      if (mm(p, table.trail[k]) < best) { best = mm(p, table.trail[k]); at = k; }
    from = at;
    worst = std::max(worst, best);
  }
  TEST_ASSERT_TRUE_MESSAGE(worst < .1, "more than 0.1 mm away from the pattern");
  TEST_ASSERT_TRUE(table.fastest <= plan.limits.stepRate * 1.001);
  TEST_ASSERT_TRUE(plan.travelled() / table.seconds <= 10.01);
  TEST_ASSERT_EQUAL(2000, table.gen.lastDone().point);
}

void test_edge_centre_and_many_turns() {
  Table table;
  Planner plan(table);
  plan.sync(0, 0);
  TEST_ASSERT_TRUE(plan.begin(1, 0));
  TEST_ASSERT_TRUE(mm(table.ball(), {0, 0}) < .1);
  TEST_ASSERT_TRUE(plan.drawTo(1 + 2 * kPi * 20, 1, 1));
  TEST_ASSERT_TRUE(mm(table.ball(), polar(1, 1)) < .1);
  TEST_ASSERT_TRUE(plan.drawTo(1 + 2 * kPi * 20 + 3, 0, 2));
  TEST_ASSERT_TRUE(mm(table.ball(), {0, 0}) < .1);
}

void test_cancel_then_continue_loses_nothing() {
  Table table;
  Planner plan(table);
  plan.limits.backlash1 = plan.limits.backlash2 = 1;
  plan.sync(0, 0);
  TEST_ASSERT_TRUE(plan.begin(0, .5));
  table.cancelAfter = table.segments + 100;
  TEST_ASSERT_FALSE(plan.drawTo(-6, .9, 1));
  table.cancelAfter = SIZE_MAX;
  plan.sync(table.pos[0], table.pos[1]);
  TEST_ASSERT_TRUE(plan.begin(2, .7));
  TEST_ASSERT_TRUE(plan.drawTo(2.5, .7, 1));     // both motors forwards: no slack left
  TEST_ASSERT_TRUE(mm(table.ball(), polar(2.5, .7)) < .1);
}

void test_backlash_is_taken_up() {
  Table table;
  Planner plan(table);
  plan.limits.backlash1 = 2;
  plan.sync(0, 0);
  plan.turnTo({10, 0});
  plan.turnTo({5, 0});
  TEST_ASSERT_EQUAL(std::lround(5 * kStepsPerDegree) - std::lround(2 * kStepsPerDegree), table.pos[0]);
  plan.turnTo({12, 0});
  TEST_ASSERT_EQUAL(std::lround(12 * kStepsPerDegree), table.pos[0]);
}

// A tab `width` degrees wide, centred on `centre`, with a sensor that is high or low when blocked.
static bool simulateHoming(double start, double centre, double width, bool activeHigh, bool noisy, double& error) {
  TabFinder tab;
  const int32_t first = 1000;
  for (int32_t p = first; p < first + 400 * kStepsPerDegree && !tab.found(); p++) {
    const double angle = start + (p - first) / kStepsPerDegree;
    const bool blocked = std::fabs(std::remainder(angle - centre, 360)) < width / 2;
    bool level = blocked == activeHigh;
    if (noisy && p % 97 == 0) level = !level;
    for (int i = 0; i < 3; i++) tab.update(i == 1 || !noisy ? level : blocked == activeHigh, p);
  }
  if (!tab.found()) return false;
  error = std::fabs(std::remainder(start + (tab.centre() - first) / kStepsPerDegree - centre, 360));
  return true;
}

void test_homing_from_anywhere_with_either_sensor_type() {
  for (double start = 0; start < 360; start += 7)
    for (double width : {6.0, 14.0})
      for (bool high : {false, true})
        for (bool noisy : {false, true}) {
          double error = 99;
          TEST_ASSERT_TRUE(simulateHoming(start, 45, width, high, noisy, error));
          TEST_ASSERT_TRUE(error < .15);
        }
}

void test_homing_fails_without_a_signal() {
  TabFinder still, hum;
  for (int32_t p = 0; p < 400 * kStepsPerDegree; p++) {
    still.update(true, p);
    hum.update(p / 4 % 2, p);          // an unconnected input picking up mains hum
  }
  TEST_ASSERT_FALSE(still.found());
  TEST_ASSERT_FALSE(hum.found());
}

void test_pattern_format() {
  PatternHeader h{{'S', 'N', 'D', '1'}, 2, 100, 0};
  TEST_ASSERT_TRUE(h.valid(24));
  TEST_ASSERT_FALSE(h.valid(23));
  h.magic[0] = 'X';
  TEST_ASSERT_FALSE(h.valid(24));
  PatternCursor c;
  for (int i = 0; i < 10000; i++) c.next({31416, 65535});
  TEST_ASSERT_TRUE(std::fabs(c.theta() - 31416.0) < 1e-6);
  TEST_ASSERT_TRUE(c.rho() == 1);
}

// Runs a spinner like the ESP32 does: 10 ticks per control call. Returns the steps, and the fastest pace seen.
static int32_t spin(Spinner& s, double seconds, float* fastest = nullptr) {
  int32_t steps = 0;
  for (int ms = 0; ms < seconds * 1000; ms++) {
    s.control(0.001f);
    if (fastest) *fastest = std::max(*fastest, std::fabs(s.speed()));
    for (int i = 0; i < 10; i++) steps += s.tick();
  }
  return steps;
}

void test_spinner_makes_exact_steps_both_ways() {
  for (float speed : {20.0f, 200.0f, -333.0f, 1000.0f, -1000.0f})
    for (uint32_t want : {1u, 7u, 509u, 12227u}) {
      Spinner s;
      float fastest = 0;
      s.go(speed, want);
      const int32_t steps = spin(s, want / std::fabs(speed) + want / 100.0 + 3, &fastest);
      TEST_ASSERT_EQUAL_INT32(speed < 0 ? -(int32_t)want : want, steps);
      TEST_ASSERT_FALSE(s.running());
      TEST_ASSERT_TRUE(fastest <= std::fabs(speed) + 0.01f);
    }
}

void test_spinner_starts_gently_changes_and_halts() {
  Spinner s;
  s.go(1000, 0);
  TEST_ASSERT_TRUE(s.speed() <= Spinner::kStart);
  spin(s, 0.5);
  TEST_ASSERT_FLOAT_WITHIN(5, 400, s.speed());            // 100 + 600 x 0.5
  spin(s, 2);
  TEST_ASSERT_INT_WITHIN(3, 1000, spin(s, 1));
  s.go(300, 0);                                           // slower at once, without a new start
  TEST_ASSERT_INT_WITHIN(3, 300, spin(s, 1));
  s.go(-300, 0);                                          // the other way: starts gently again
  TEST_ASSERT_TRUE(s.speed() >= -Spinner::kStart && s.speed() < 0);
  s.halt();
  TEST_ASSERT_EQUAL_INT32(0, spin(s, 1));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_inverse_and_forward_agree);
  RUN_TEST(test_generator_makes_exact_steps);
  RUN_TEST(test_flower_is_accurate_and_within_limits);
  RUN_TEST(test_edge_centre_and_many_turns);
  RUN_TEST(test_cancel_then_continue_loses_nothing);
  RUN_TEST(test_backlash_is_taken_up);
  RUN_TEST(test_homing_from_anywhere_with_either_sensor_type);
  RUN_TEST(test_homing_fails_without_a_signal);
  RUN_TEST(test_pattern_format);
  RUN_TEST(test_spinner_makes_exact_steps_both_ways);
  RUN_TEST(test_spinner_starts_gently_changes_and_halts);
  return UNITY_END();
}
