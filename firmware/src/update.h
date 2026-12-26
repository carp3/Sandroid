// Safe firmware updates: the new version goes to the unused slot, and the table only
// switches to it when it is complete. If the new version does not start properly,
// the bootloader goes back to the old one.
#pragma once
#include <cstddef>
#include <cstdint>

extern const char* const kFirmwareMark;

namespace update {

bool begin(size_t size);
bool write(const uint8_t* data, size_t length);
bool finish();                 // checks the whole image, then switches
void cancel();
const char* error();

void confirmWhenStable();      // call from loop(): accepts the running version once it works
const char* slot();            // "A" or "B"

}  // namespace update
