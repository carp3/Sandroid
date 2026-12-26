#pragma once
#include <Arduino.h>

namespace json {

inline String quote(const String& text) {
  String out = "\"";
  for (char c : text) {
    if (c == '"' || c == '\\') { out += '\\'; out += c; }
    else if ((uint8_t)c < 32) { char b[8]; snprintf(b, sizeof b, "\\u%04x", c); out += b; }
    else out += c;
  }
  return out + "\"";
}

inline const char* boolean(bool v) { return v ? "true" : "false"; }

}  // namespace json
