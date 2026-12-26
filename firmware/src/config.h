// Pins and fixed choices. Everything a user may want to change is in settings.h.
#pragma once
#include <cstdint>

// ULN2003 inputs IN1..IN4
constexpr uint8_t kMotor1Pins[4] = {32, 33, 25, 26};  // right driver, turns the lower arm
constexpr uint8_t kMotor2Pins[4] = {19, 18, 5, 17};   // left driver, turns the elbow
constexpr uint8_t kSensor1Pin = 34;                   // shoulder sensor (input-only pin)
constexpr uint8_t kSensor2Pin = 35;                   // elbow sensor (input-only pin)
constexpr uint8_t kButtonPin = 0;                     // BOOT button on the board
constexpr uint8_t kLedPin = 2;                        // blue LED on the board

constexpr const char* kDefaultHostname = "sandroid";
constexpr const char* kHotspotName = "Sandroid";
constexpr const char* kHotspotPassword = "";          // empty = open; 8 or more characters to protect it

constexpr double kHomingRate = 350;                   // half steps per second
constexpr double kClearSpeed = 20;                    // mm/s
constexpr double kClearPitch = 4;                     // mm between the lines of the clearing spiral
