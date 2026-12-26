// Segments of synchronous motion, and the code that turns them into steps.
#pragma once
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <cstdlib>

namespace sand {

constexpr uint32_t kTickHz = 10000;

// Both motors run d1 and d2 half steps, evenly spread over `ticks` timer ticks.
struct Segment {
  int32_t d1, d2;
  uint32_t ticks;      // never smaller than |d1| or |d2|
  uint32_t point;      // pattern point this segment leads to
  float travelled;     // mm drawn at the end of this segment
};

// One writer (motion task), one reader (timer interrupt).
template <size_t N>
class SegmentQueue {
 public:
  bool push(const Segment& s) {
    const size_t h = head_.load(std::memory_order_relaxed), n = (h + 1) % N;
    if (n == tail_.load(std::memory_order_acquire)) return false;
    items_[h] = s;
    head_.store(n, std::memory_order_release);
    return true;
  }
  bool pop(Segment& s) {
    const size_t t = tail_.load(std::memory_order_relaxed);
    if (t == head_.load(std::memory_order_acquire)) return false;
    s = items_[t];
    tail_.store((t + 1) % N, std::memory_order_release);
    return true;
  }
  size_t size() const { return (head_.load() + N - tail_.load()) % N; }
  bool empty() const { return size() == 0; }
  void clear() { tail_.store(head_.load()); }  // only while the reader is stopped

 private:
  Segment items_[N];
  std::atomic<size_t> head_{0}, tail_{0};
};

// Call tick() at kTickHz. s1 and s2 become -1, 0 or +1.
class StepGenerator {
 public:
  template <size_t N>
  bool tick(SegmentQueue<N>& queue, int& s1, int& s2) {
    s1 = s2 = 0;
    if (!busy_) {
      if (!queue.pop(seg_)) return false;
      busy_ = true;
      t_ = 0;
      e1_ = e2_ = seg_.ticks / 2;
    }
    e1_ += std::abs(seg_.d1);
    e2_ += std::abs(seg_.d2);
    if (e1_ >= seg_.ticks) { e1_ -= seg_.ticks; s1 = seg_.d1 > 0 ? 1 : -1; }
    if (e2_ >= seg_.ticks) { e2_ -= seg_.ticks; s2 = seg_.d2 > 0 ? 1 : -1; }
    if (++t_ >= seg_.ticks) { busy_ = false; done_ = seg_; }
    return true;
  }
  bool busy() const { return busy_; }
  const Segment& lastDone() const { return done_; }
  void reset() { busy_ = false; done_ = Segment{}; }

 private:
  Segment seg_{}, done_{};
  uint32_t t_ = 0, e1_ = 0, e2_ = 0;
  bool busy_ = false;
};

}  // namespace sand
