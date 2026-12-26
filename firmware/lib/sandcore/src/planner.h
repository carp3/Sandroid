// Turns positions on the sand into timed motor segments.
#pragma once
#include <algorithm>
#include "geometry.h"
#include "stepper.h"

namespace sand {

struct SegmentSink {
  virtual bool push(const Segment& s) = 0;  // may wait for space; false = the move was cancelled
  virtual ~SegmentSink() = default;
};

struct MotionLimits {
  double speed = 10;     // mm/s of the ball
  double stepRate = 600; // half steps per second of either motor
  double backlash1 = 0;  // degrees at the arm, taken up when a motor reverses
  double backlash2 = 0;
};

class Planner {
 public:
  explicit Planner(SegmentSink& sink) : sink_(sink) {}

  MotionLimits limits;

  // Where the motors really are, in steps. Call this after homing and after a cancelled move.
  void sync(int32_t pos1, int32_t pos2) {
    m1_.sync(pos1, limits.backlash1);
    m2_.sync(pos2, limits.backlash2);
    at_ = {m1_.want / kStepsPerDegree, m2_.want / kStepsPerDegree};
    last_ = forward(at_);
  }
  // Same, when the last movement of both motors is known to have been forwards.
  void syncForward(int32_t pos1, int32_t pos2) { m1_.dir = m2_.dir = 1; sync(pos1, pos2); }

  Joints joints() const { return at_; }
  double travelled() const { return travelled_; }

  // Turn both arms straight to an angle. The ball follows a curve.
  bool turnTo(Joints to) {
    const Joints from = at_;
    const double d = std::max(std::fabs(to.a1 - from.a1), std::fabs(to.a2 - from.a2));
    const int n = std::max(1, (int)std::ceil(d / 2.0));
    for (int i = 1; i <= n; i++) {
      const double k = (double)i / n;
      if (!emit({from.a1 + (to.a1 - from.a1) * k, from.a2 + (to.a2 - from.a2) * k})) return false;
    }
    return true;
  }

  // Go to the first point of a pattern the shortest way round, and count from there.
  bool begin(double theta, double rho) {
    const Joints j = inverse(theta, rho);
    const Joints to = {nearestTurn(j.a1, at_.a1), nearestTurn(j.a2, at_.a2)};
    turns_ = {to.a1 - j.a1, to.a2 - j.a2};
    theta_ = theta;
    rho_ = clamp01(rho);
    point_ = 0;
    travelled_ = 0;
    const bool ok = turnTo(to);
    travelled_ = 0;
    return ok;
  }

  // Draw to the next point: angle and distance change evenly together, as in .thr files.
  bool drawTo(double theta, double rho, uint32_t point) {
    rho = clamp01(rho);
    point_ = point;
    const double dt = theta - theta_, dr = rho - rho_, t0 = theta_, r0 = rho_;
    const double arc = std::fabs(dt) * std::max(rho, rho_) * kReach;
    const double steps = std::max({arc / 0.5, std::fabs(dr) * kReach / 0.5, toDegrees(std::fabs(dt)) / 2.0, 1.0});
    const int n = (int)std::ceil(steps);
    for (int i = 1; i <= n; i++) {
      const double k = (double)i / n;
      const Joints j = inverse(t0 + dt * k, r0 + dr * k);
      if (!emit({j.a1 + turns_.a1, j.a2 + turns_.a2})) return false;
    }
    theta_ = theta;
    rho_ = rho;
    return true;
  }

 private:
  struct Motor {
    int32_t want = 0;    // ideal position, without backlash
    int32_t sent = 0;    // position the motor has been told to go to
    int dir = 1;
    static int32_t slack(double deg) { return (int32_t)std::lround(deg * kStepsPerDegree); }
    void sync(int32_t pos, double backlash) { sent = pos; want = dir < 0 ? pos + slack(backlash) : pos; }
    int32_t advance(double angle, double backlash) {
      const int32_t w = (int32_t)std::lround(angle * kStepsPerDegree);
      if (w != want) dir = w > want ? 1 : -1;
      want = w;
      const int32_t p = dir < 0 ? w - slack(backlash) : w, d = p - sent;
      sent = p;
      return d;
    }
  };

  bool emit(Joints to) {
    at_ = to;
    const int32_t d1 = m1_.advance(to.a1, limits.backlash1), d2 = m2_.advance(to.a2, limits.backlash2);
    if (!d1 && !d2) return true;
    const Point p = forward(to);
    const double mm = std::hypot(p.x - last_.x, p.y - last_.y) * kReach;
    last_ = p;
    travelled_ += mm;
    const int32_t most = std::max(std::abs(d1), std::abs(d2));
    const double seconds = std::max(mm / limits.speed, most / limits.stepRate);
    const uint32_t ticks = std::max<uint32_t>((uint32_t)std::ceil(seconds * kTickHz), (uint32_t)most);
    return sink_.push({d1, d2, ticks, point_, (float)travelled_});
  }

  SegmentSink& sink_;
  Motor m1_, m2_;
  Joints at_{0, 0}, turns_{0, 0};
  Point last_{1, 0};
  double theta_ = 0, rho_ = 0, travelled_ = 0;
  uint32_t point_ = 0;
};

}  // namespace sand
