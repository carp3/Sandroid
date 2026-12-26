#include "patterns.h"
#include "json.h"
#include <LittleFS.h>
#include <pattern.h>

namespace patterns {

static constexpr const char* kUpload = "/.upload";
static constexpr size_t kReserve = 12 * 1024;   // LittleFS needs some free blocks to work

static String path(const String& name) { return "/" + name; }

bool begin() {
  if (!LittleFS.begin(true, "/littlefs", 6, "patterns")) return false;
  if (LittleFS.exists(kUpload)) LittleFS.remove(kUpload);
  return true;
}

bool validName(const String& name) {
  if (name.isEmpty() || name.length() > kMaxName || name[0] == '.') return false;
  for (char c : name)
    if (c == '/' || c == '\\' || (uint8_t)c < 32) return false;
  return true;
}

bool exists(const String& name) { return validName(name) && LittleFS.exists(path(name)); }
File open(const String& name) { return exists(name) ? LittleFS.open(path(name)) : File(); }
bool remove(const String& name) { return exists(name) && LittleFS.remove(path(name)); }

size_t freeBytes() {
  const size_t used = LittleFS.usedBytes() + kReserve, total = LittleFS.totalBytes();
  return used < total ? total - used : 0;
}

String listJson() {
  String out = "{\"used\":" + String(LittleFS.usedBytes()) + ",\"total\":" + String(LittleFS.totalBytes()) + ",\"items\":[";
  File dir = LittleFS.open("/");
  bool first = true;
  for (File f = dir.openNextFile(); f; f = dir.openNextFile()) {
    sand::PatternHeader h;
    if (f.name()[0] == '.' || f.read((uint8_t*)&h, sizeof h) != sizeof h || !h.valid(f.size())) continue;
    if (!first) out += ',';
    first = false;
    out += "{\"name\":" + json::quote(f.name()) + ",\"points\":" + String(h.points) +
           ",\"length\":" + String(h.length) + ",\"size\":" + String(f.size()) + "}";
  }
  return out + "]}";
}

File beginUpload() { return LittleFS.open(kUpload, "w+"); }

bool finishUpload(File& file, const String& name) {
  file.flush();
  sand::PatternHeader h;
  const bool ok = file.seek(0) && file.read((uint8_t*)&h, sizeof h) == sizeof h && h.valid(file.size());
  file.close();
  if (ok && LittleFS.rename(kUpload, path(name))) return true;
  LittleFS.remove(kUpload);
  return false;
}

void cancelUpload(File& file) {
  file.close();
  LittleFS.remove(kUpload);
}

}  // namespace patterns
