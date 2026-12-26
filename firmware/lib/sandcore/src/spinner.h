// Turns one motor at its own speed, for testing. It starts gently and brakes before the end.
#pragma once
#include "stepper.h"
#include <algorithm>
#include <cmath>

namespace sand {

class Spinner {
 public:
  static constexpr float kStart = 100, kAcceleration = 600;   // half steps per second (per second)

  // speed: half steps per second, its sign is the direction. steps: 0 = until halt().
  void go(float speed, uint32_t steps) {
    const int direction = speed < 0 ? -1 : 1;
    if (!running_ || direction != direction_) speed_ = 0;
    direction_ = direction;
    wanted_ = std::fabs(speed);
    left_ = steps;
    endless_ = !steps;
    running_ = wanted_ > 0;
    control(0);
  }
  void halt() { running_ = false; speed_ = 0; rate_ = 0; }

  // Call often, with the seconds since the last call.
  void control(float seconds) {
    if (!running_) return;
    float limit = wanted_;
    if (!endless_) limit = std::min(limit, std::sqrt(kStart * kStart + 2 * kAcceleration * left_));
    speed_ = std::min(limit, std::max(speed_, std::min(kStart, wanted_)) + kAcceleration * seconds);
    rate_ = (uint32_t)(speed_ * 256);
  }

  // Call at kTickHz. Returns -1, 0 or +1. Whole numbers only, because it runs in an interrupt.
  int tick() {
    if (!running_) return 0;
    part_ += rate_;
    if (part_ < kTickHz * 256) return 0;
    part_ -= kTickHz * 256;
    if (!endless_ && !--left_) { running_ = false; rate_ = 0; }
    return direction_;
  }

  bool running() const { return running_; }
  float speed() const { return running_ ? speed_ * direction_ : 0; }

 private:
  bool running_ = false, endless_ = false;
  int direction_ = 1;
  float speed_ = 0, wanted_ = 0;
  uint32_t left_ = 0, rate_ = 0, part_ = 0;
};

}  // namespace sand
