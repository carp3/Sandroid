// The table's geometry: two equal arms, both motors fixed in the base.
//
//   motor 1 --(3:1 belt)--> lower arm, angle a1
//   motor 2 --(3:1 belt)--> elbow drive --(1:1 belt)--> upper arm, angle a2
//
// a1 and a2 are both measured against the table, not against each other.
// Angles are in degrees, counter-clockwise seen from above, 0 = +x.
// rho is the distance from the centre: 0 = centre, 1 = edge of the drawing.
#pragma once
#include <cmath>

namespace sand {

constexpr double kPi = 3.14159265358979323846;
constexpr double kReach = 82.0;              // mm, both arms stretched (2 x 41)
constexpr double kStepsPerTurn = 4075.7728;  // half steps of a 28BYJ-48 (its real gear ratio is 63.684:1)
constexpr double kBeltRatio = 3.0;
constexpr double kStepsPerDegree = kStepsPerTurn * kBeltRatio / 360.0;
constexpr double kSensorAngle1 = 45.0;       // where the slot sensors sit
constexpr double kSensorAngle2 = 90.0;

struct Joints { double a1, a2; };
struct Point { double x, y; };               // in units of kReach

inline double clamp01(double v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
inline double toDegrees(double r) { return r * 180.0 / kPi; }
inline double toRadians(double d) { return d * kPi / 180.0; }

inline Joints inverse(double theta, double rho) {
  const double half = toDegrees(std::acos(clamp01(rho)));
  const double t = toDegrees(theta);
  return {t - half, t + half};
}

inline Point forward(Joints j) {
  const double a = toRadians(j.a1), b = toRadians(j.a2);
  return {(std::cos(a) + std::cos(b)) / 2, (std::sin(a) + std::sin(b)) / 2};
}

// The same direction as `angle`, in the turn closest to `reference`.
inline double nearestTurn(double angle, double reference) {
  return angle + 360.0 * std::round((reference - angle) / 360.0);
}

}  // namespace sand
