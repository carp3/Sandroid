// The compact pattern file (.sand). See docs/pattern-format.md.
#pragma once
#include <cstddef>
#include <cstdint>
#include <cstring>

namespace sand {

struct PatternHeader {
  char magic[4];      // "SND1"
  uint32_t points;
  uint32_t length;    // mm, used to show progress
  uint32_t reserved;

  bool valid(size_t fileSize) const {
    return !std::memcmp(magic, "SND1", 4) && points > 0 && points < (1u << 24) &&
           fileSize == sizeof(PatternHeader) + (size_t)points * 4;
  }
};
static_assert(sizeof(PatternHeader) == 16, "unexpected padding");

struct PatternPoint {
  int16_t dTheta;     // change of angle, 1/10000 rad
  uint16_t rho;       // 0 = centre, 65535 = edge
};
static_assert(sizeof(PatternPoint) == 4, "unexpected padding");

// Adds up whole numbers, so the angle never drifts.
class PatternCursor {
 public:
  void next(const PatternPoint& p) { angle_ += p.dTheta; rho_ = p.rho; }
  double theta() const { return angle_ / 10000.0; }
  double rho() const { return rho_ / 65535.0; }

 private:
  int64_t angle_ = 0;
  uint16_t rho_ = 0;
};

}  // namespace sand
