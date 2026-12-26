// Pattern files in flash.
#pragma once
#include <Arduino.h>
#include <FS.h>

namespace patterns {

constexpr size_t kMaxName = 48;   // bytes

bool begin();
bool validName(const String& name);
bool exists(const String& name);
File open(const String& name);
bool remove(const String& name);
String listJson();                // {"used":..,"total":..,"items":[{"name":..,"points":..,"length":..,"size":..}]}
size_t freeBytes();

// Uploads go to a temporary file first. The old pattern stays until the new one is complete.
File beginUpload();
bool finishUpload(File& file, const String& name);
void cancelUpload(File& file);

}  // namespace patterns
