// Finds the middle of the small tab that passes through a slot sensor.
// It works with sensors that switch high or low, because it looks for a short
// change of either kind: the tab is always much narrower than the gap.
#pragma once
#include "geometry.h"
#include <cstdint>

namespace sand {

class TabFinder {
 public:
  static constexpr double kMinWidth = 1.5, kMaxWidth = 45;  // degrees
  static constexpr int kStable = 4;                         // equal readings needed

  void update(bool level, int32_t position) {
    if (found_) return;
    if (!started_) { started_ = true; level_ = candidate_ = level; return; }
    if (level != candidate_) { candidate_ = level; since_ = position; count_ = 0; }
    if (candidate_ == level_ || ++count_ < kStable) return;
    level_ = candidate_;
    const double width = (since_ - edge_) / kStepsPerDegree;
    if (hasEdge_ && width >= kMinWidth && width <= kMaxWidth) {
      found_ = true;
      centre_ = edge_ + (since_ - edge_) / 2;
    }
    hasEdge_ = true;
    edge_ = since_;
  }
  bool found() const { return found_; }
  int32_t centre() const { return centre_; }

 private:
  bool started_ = false, level_ = false, candidate_ = false, hasEdge_ = false, found_ = false;
  int count_ = 0;
  int32_t since_ = 0, edge_ = 0, centre_ = 0;
};

}  // namespace sand
