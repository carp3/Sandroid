#include "update.h"
#include <Arduino.h>
#include <esp_ota_ops.h>

// Arduino would accept a new version before it has done anything. We decide later ourselves.
extern "C" bool verifyRollbackLater() { return true; }

// The web page looks for this text, so another project's firmware can't be uploaded by mistake.
const char* const kFirmwareMark = "sandroid-firmware " FIRMWARE_VERSION;

namespace update {
namespace {

constexpr uint32_t kStableMs = 20000;
const esp_partition_t* target = nullptr;
esp_ota_handle_t handle = 0;
const char* problem = "";

bool fail(const char* why) {
  problem = why;
  cancel();
  return false;
}

}  // namespace

bool begin(size_t size) {
  cancel();
  problem = "";
  target = esp_ota_get_next_update_partition(nullptr);
  if (!target) return fail("There is no second firmware slot.");
  if (size > target->size) return fail("This firmware is too big.");
  if (esp_ota_begin(target, OTA_WITH_SEQUENTIAL_WRITES, &handle) != ESP_OK) return fail("The update could not start.");
  return true;
}

bool write(const uint8_t* data, size_t length) {
  return esp_ota_write(handle, data, length) == ESP_OK || fail("This is not a firmware file, or the memory could not be written.");
}

bool finish() {
  const esp_err_t result = esp_ota_end(handle);
  handle = 0;
  if (result != ESP_OK) return fail("The firmware file is damaged or incomplete.");
  if (esp_ota_set_boot_partition(target) != ESP_OK) return fail("The table could not switch to the new version.");
  return true;
}

void cancel() {
  if (handle) esp_ota_abort(handle);
  handle = 0;
}

const char* error() { return problem; }

void confirmWhenStable() {
  static bool done = false;
  if (done || millis() < kStableMs) return;
  done = true;
  esp_ota_img_states_t state;
  if (esp_ota_get_state_partition(esp_ota_get_running_partition(), &state) == ESP_OK && state == ESP_OTA_IMG_PENDING_VERIFY)
    esp_ota_mark_app_valid_cancel_rollback();
}

const char* slot() {
  return esp_ota_get_running_partition()->subtype == ESP_PARTITION_SUBTYPE_APP_OTA_1 ? "B" : "A";
}

}  // namespace update
