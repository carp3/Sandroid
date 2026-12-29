#include "web.h"
#include "json.h"
#include "motion.h"
#include "network.h"
#include "patterns.h"
#include "settings.h"
#include "update.h"
#include <Arduino.h>
#include <esp_http_server.h>
#include <geometry.h>

extern const uint8_t pageStart[] asm("_binary_web_dist_index_html_gz_start");
extern const uint8_t pageEnd[] asm("_binary_web_dist_index_html_gz_end");
extern const uint8_t motorPageStart[] asm("_binary_web_dist_motors_html_gz_start");
extern const uint8_t motorPageEnd[] asm("_binary_web_dist_motors_html_gz_end");
extern const uint8_t calibratePageStart[] asm("_binary_web_dist_calibrate_html_gz_start");
extern const uint8_t calibratePageEnd[] asm("_binary_web_dist_calibrate_html_gz_end");
extern const uint8_t editorPageStart[] asm("_binary_web_dist_editor_html_gz_start");
extern const uint8_t editorPageEnd[] asm("_binary_web_dist_editor_html_gz_end");

namespace web {
namespace {

uint8_t buffer[2048];           // all requests run one after the other, so one buffer is enough

// ---------- answers ----------

esp_err_t sendJson(httpd_req_t* r, const String& body) {
  httpd_resp_set_type(r, "application/json");
  httpd_resp_set_hdr(r, "Cache-Control", "no-store");
  return httpd_resp_send(r, body.c_str(), body.length());
}
esp_err_t ok(httpd_req_t* r) { return sendJson(r, "{}"); }

// `text` is shown to the user as it is.
esp_err_t refuse(httpd_req_t* r, const char* status, const char* text) {
  httpd_resp_set_status(r, status);
  httpd_resp_set_type(r, "text/plain; charset=utf-8");
  httpd_resp_sendstr(r, text);
  return ESP_OK;                // the server then reads and drops the rest of an upload
}
constexpr const char* kBad = "400 Bad Request";
constexpr const char* kConflict = "409 Conflict";

esp_err_t sendPage(httpd_req_t* r, const uint8_t* start, const uint8_t* end) {
  httpd_resp_set_type(r, "text/html; charset=utf-8");
  httpd_resp_set_hdr(r, "Content-Encoding", "gzip");
  httpd_resp_set_hdr(r, "Cache-Control", "no-cache");
  return httpd_resp_send(r, (const char*)start, end - start);
}

// ---------- questions ----------

String decode(const char* s, size_t n) {
  String out;
  for (size_t i = 0; i < n; i++) {
    if (s[i] == '+') out += ' ';
    else if (s[i] == '%' && i + 2 < n && isxdigit(s[i + 1]) && isxdigit(s[i + 2])) {
      const char hex[3] = {s[i + 1], s[i + 2], 0};
      out += (char)strtol(hex, nullptr, 16);
      i += 2;
    } else out += s[i];
  }
  return out;
}

int receive(httpd_req_t* r, uint8_t* to, size_t n) {
  for (int tries = 0; tries < 3; tries++) {
    const int got = httpd_req_recv(r, (char*)to, n);
    if (got != HTTPD_SOCK_ERR_TIMEOUT) return got;
  }
  return -1;
}

// A small url-encoded form in the request body.
class Form {
 public:
  explicit Form(httpd_req_t* r) {
    size_t have = 0;
    if (r->content_len > 1024) return;
    text_.reserve(r->content_len + 1);
    while (have < r->content_len) {
      const int got = receive(r, buffer, min(sizeof buffer, r->content_len - have));
      if (got <= 0) return;
      for (int i = 0; i < got; i++) text_ += (char)buffer[i];
      have += got;
    }
  }
  bool get(const char* key, String& value) const {
    const size_t k = strlen(key);
    for (int at = 0; at < (int)text_.length();) {
      int end = text_.indexOf('&', at);
      if (end < 0) end = text_.length();
      const char* p = text_.c_str() + at;
      if ((size_t)(end - at) > k && !strncmp(p, key, k) && p[k] == '=') {
        value = decode(p + k + 1, end - at - k - 1);
        return true;
      }
      at = end + 1;
    }
    return false;
  }
  String text(const char* key) const { String v; get(key, v); return v; }
  void number(const char* key, float& value, float low, float high) const {
    String v;
    if (!get(key, v)) return;
    const float n = v.toFloat();
    if (!isnan(n)) value = constrain(n, low, high);
  }
  void flag(const char* key, bool& value) const {
    String v;
    if (get(key, v)) value = v == "1" || v == "true";
  }

 private:
  String text_;
};

// ---------- API ----------

const char* stateName(const motion::Status& s) {
  static const char* const names[] = {"idle", "homing", "clearing", "moving", "drawing", "testing"};
  return s.paused ? "paused" : names[(int)s.state];
}

esp_err_t getStatus(httpd_req_t* r) {
  const motion::Status s = motion::status();
  char numbers[200];
  snprintf(numbers, sizeof numbers, "\"x\":%.4f,\"y\":%.4f,\"progress\":%.4f,\"point\":%u,\"seconds\":%u,\"uptime\":%u,\"memory\":%u",
           s.x, s.y, s.progress, (unsigned)s.point, (unsigned)s.seconds, (unsigned)(millis() / 1000), (unsigned)ESP.getFreeHeap());
  return sendJson(r, String("{\"state\":\"") + stateName(s) + "\",\"homed\":" + json::boolean(s.homed) +
    ",\"sensor1\":" + json::boolean(s.sensor1) + ",\"sensor2\":" + json::boolean(s.sensor2) + "," + numbers +
    ",\"pattern\":" + json::quote(s.pattern) + ",\"error\":" + json::quote(s.error) +
    ",\"setup\":" + json::boolean(network::inSetup()) + ",\"host\":" + json::quote(settings.hostname) +
    ",\"ip\":" + json::quote(network::address()) + ",\"version\":\"" FIRMWARE_VERSION "\",\"slot\":\"" + update::slot() + "\"}");
}

// The setup page on the hotspot asks this from another address, to see when the table is back.
esp_err_t getHello(httpd_req_t* r) {
  httpd_resp_set_hdr(r, "Access-Control-Allow-Origin", "*");
  return sendJson(r, String("{\"name\":\"sandroid\",\"setup\":") + json::boolean(network::inSetup()) + "}");
}

esp_err_t getSettings(httpd_req_t* r) {
  const Settings& s = settings;
  char text[360];
  snprintf(text, sizeof text,
           "{\"speed\":%.1f,\"clearFirst\":%s,\"stepRate\":%.0f,\"reverse1\":%s,\"reverse2\":%s,"
           "\"offset1\":%.2f,\"offset2\":%.2f,\"backlash1\":%.2f,\"backlash2\":%.2f,\"light\":%s,\"calibrated\":%s}",
           s.speed, json::boolean(s.clearFirst), s.stepRate, json::boolean(s.reverse1), json::boolean(s.reverse2),
           s.offset1, s.offset2, s.backlash1, s.backlash2, json::boolean(s.light), json::boolean(s.calibrated));
  return sendJson(r, text);
}

esp_err_t postSettings(httpd_req_t* r) {
  const Form f(r);
  f.number("speed", settings.speed, 1, 30);
  f.flag("clearFirst", settings.clearFirst);
  f.number("stepRate", settings.stepRate, 100, 1000);
  f.flag("reverse1", settings.reverse1);
  f.flag("reverse2", settings.reverse2);
  f.number("offset1", settings.offset1, -180, 180);
  f.number("offset2", settings.offset2, -180, 180);
  f.number("backlash1", settings.backlash1, 0, 10);
  f.number("backlash2", settings.backlash2, 0, 10);
  f.flag("light", settings.light);
  f.flag("calibrated", settings.calibrated);
  settings.save();
  return getSettings(r);
}

esp_err_t postResetMotors(httpd_req_t* r) {
  motion::stop();
  settings.resetMotors();
  return getSettings(r);
}

esp_err_t postDraw(httpd_req_t* r) {
  const String name = Form(r).text("name");
  if (!patterns::exists(name)) return refuse(r, "404 Not Found", "This pattern does not exist any more.");
  motion::draw(name);
  return ok(r);
}

esp_err_t postPause(httpd_req_t* r) {
  bool on = true;
  Form(r).flag("on", on);
  motion::pause(on);
  return ok(r);
}

esp_err_t postJog(httpd_req_t* r) {
  const Form f(r);
  float motor = 1, angle = 0;
  f.number("motor", motor, 1, 2);
  f.number("degrees", angle, -360, 360);
  motion::jog(motor < 1.5 ? 1 : 2, angle);
  return ok(r);
}

// ---------- calibration ----------

esp_err_t postPose(httpd_req_t* r) {
  const Form f(r);
  float angle1 = 0, angle2 = 0;
  bool homeFirst = false;
  f.number("angle1", angle1, -360, 360);
  f.number("angle2", angle2, -360, 360);
  f.flag("home", homeFirst);
  if (!motion::pose(angle1, angle2, homeFirst)) return refuse(r, kConflict, "The table is busy. Stop it first.");
  return ok(r);
}

esp_err_t postNudge(httpd_req_t* r) {
  const Form f(r);
  float motor = 0, angle = 0;
  f.number("motor", motor, 0, 2);
  f.number("degrees", angle, -30, 30);
  if (motor != 1 && motor != 2) return refuse(r, kBad, "Please choose an arm.");
  if (!motion::nudge((int)motor, angle)) return refuse(r, kConflict, "The table is busy, or it does not know its home position yet.");
  return ok(r);
}

// ---------- motor test ----------

esp_err_t getTest(httpd_req_t* r) {
  // Only our own page can send this header, and it does so while it is open.
  if (httpd_req_get_hdr_value_len(r, "X-Sandroid")) motion::testAlive();
  const motion::Status s = motion::status();
  String out = String("{\"state\":\"") + stateName(s) + "\",\"homed\":" + json::boolean(s.homed) + ",\"error\":" + json::quote(s.error) +
    ",\"perDegree\":" + String(sand::kStepsPerDegree, 4) + ",\"motors\":[";
  for (int m = 1; m <= 2; m++) {
    const motion::TestMotor t = motion::testStatus(m);
    char text[200];
    snprintf(text, sizeof text, "%s{\"run\":%s,\"speed\":%d,\"pos\":%ld,\"sensor\":%s,\"seen\":%u,\"width\":%ld,\"why\":\"%s\"}", m > 1 ? "," : "",
             json::boolean(t.running), t.speed, (long)t.position, json::boolean(t.sensor), (unsigned)t.seen, (long)t.width, t.why);
    out += text;
  }
  return sendJson(r, out + "]}");
}

esp_err_t postTestGo(httpd_req_t* r) {
  const Form f(r);
  float motor = 0, speed = 0, angle = 0;
  bool stopOnSensor = false;
  f.number("motor", motor, 0, 3);
  f.number("speed", speed, -1000, 1000);
  f.number("degrees", angle, 0, 3600);
  f.flag("stopOnSensor", stopOnSensor);
  if ((motor != 1 && motor != 2) || fabsf(speed) < 20) return refuse(r, kBad, "Please choose a motor and a speed from 20 to 1000.");
  if (!motion::testGo((int)motor, speed, angle, stopOnSensor)) return refuse(r, kConflict, "The table is busy. Stop it first.");
  return ok(r);
}

esp_err_t postTestStop(httpd_req_t* r) {
  float motor = 0;
  Form(r).number("motor", motor, 0, 2);
  if (motor >= 1) motion::testStop((int)motor); else motion::stop();
  return ok(r);
}

esp_err_t postWifi(httpd_req_t* r) {
  if (!network::inSetup()) return refuse(r, kConflict, "The table is already set up.");
  const Form f(r);
  const String ssid = f.text("ssid"), password = f.text("password");
  String host = f.text("host");
  host.toLowerCase();
  if (ssid.isEmpty() || ssid.length() > 32) return refuse(r, kBad, "Please choose a network.");
  if (password.length() > 63 || (password.length() && password.length() < 8)) return refuse(r, kBad, "The password must have 8 to 63 characters.");
  if (!network::validHostname(host)) return refuse(r, kBad, "The name can only have the letters a-z, numbers and dashes.");
  network::tryNetwork(ssid, password, host);
  return ok(r);
}

esp_err_t postForgetWifi(httpd_req_t* r) {
  settings.forgetWifi();
  network::restartSoon(1000);
  return ok(r);
}

esp_err_t postUpdate(httpd_req_t* r) {
  motion::shutDown();
  if (!update::begin(r->content_len)) return refuse(r, kBad, update::error());
  for (size_t left = r->content_len; left;) {
    const int got = receive(r, buffer, min(sizeof buffer, left));
    if (got <= 0) { update::cancel(); return ESP_FAIL; }
    if (!update::write(buffer, got)) return refuse(r, kBad, update::error());
    left -= got;
  }
  if (!update::finish()) return refuse(r, kBad, update::error());
  network::restartSoon(1000);
  return ok(r);
}

// ---------- /api/patterns/<name> ----------

constexpr const char* kPatterns = "/api/patterns/";
String patternName(httpd_req_t* r) {
  const char* s = r->uri + strlen(kPatterns);
  return decode(s, strcspn(s, "?"));
}

esp_err_t getPattern(httpd_req_t* r) {
  File f = patterns::open(patternName(r));
  if (!f) return refuse(r, "404 Not Found", "This pattern does not exist any more.");
  httpd_resp_set_type(r, "application/octet-stream");
  httpd_resp_set_hdr(r, "Cache-Control", "no-store");
  while (const size_t n = f.read(buffer, sizeof buffer))
    if (httpd_resp_send_chunk(r, (const char*)buffer, n) != ESP_OK) return ESP_FAIL;
  return httpd_resp_send_chunk(r, nullptr, 0);
}

esp_err_t putPattern(httpd_req_t* r) {
  const String name = patternName(r);
  if (!patterns::validName(name)) return refuse(r, kBad, "Please choose another name.");
  if (motion::isDrawing(name)) return refuse(r, kConflict, "The table is drawing this pattern right now.");
  if (r->content_len > patterns::freeBytes()) return refuse(r, "507 Insufficient Storage", "The memory is full. Please delete some patterns first.");
  File f = patterns::beginUpload();
  if (!f) return refuse(r, "500 Internal Server Error", "The pattern could not be saved.");
  for (size_t left = r->content_len; left;) {
    const int got = receive(r, buffer, min(sizeof buffer, left));
    if (got <= 0) { patterns::cancelUpload(f); return ESP_FAIL; }
    if (f.write(buffer, got) != (size_t)got) {
      patterns::cancelUpload(f);
      return refuse(r, "507 Insufficient Storage", "The memory is full. Please delete some patterns first.");
    }
    left -= got;
  }
  if (!patterns::finishUpload(f, name)) return refuse(r, kBad, "This is not a valid pattern.");
  return ok(r);
}

esp_err_t deletePattern(httpd_req_t* r) {
  const String name = patternName(r);
  if (motion::isDrawing(name)) return refuse(r, kConflict, "The table is drawing this pattern right now.");
  patterns::remove(name);
  return ok(r);
}

// ---------- routes ----------

struct Route { httpd_method_t method; const char* path; esp_err_t (*run)(httpd_req_t*); };

const Route routes[] = {
  {HTTP_GET, "/api/status", getStatus},
  {HTTP_GET, "/api/hello", getHello},
  {HTTP_GET, "/api/settings", getSettings},
  {HTTP_POST, "/api/settings", postSettings},
  {HTTP_POST, "/api/settings/reset-motors", postResetMotors},
  {HTTP_GET, "/api/patterns", [](httpd_req_t* r) { return sendJson(r, patterns::listJson()); }},
  {HTTP_POST, "/api/draw", postDraw},
  {HTTP_POST, "/api/home", [](httpd_req_t* r) { motion::home(); return ok(r); }},
  {HTTP_POST, "/api/clear", [](httpd_req_t* r) { motion::clear(); return ok(r); }},
  {HTTP_POST, "/api/pose", postPose},
  {HTTP_POST, "/api/nudge", postNudge},
  {HTTP_POST, "/api/stop", [](httpd_req_t* r) { motion::stop(); return ok(r); }},
  {HTTP_POST, "/api/pause", postPause},
  {HTTP_POST, "/api/jog", postJog},
  {HTTP_GET, "/test", [](httpd_req_t* r) { return sendPage(r, motorPageStart, motorPageEnd); }},
  {HTTP_GET, "/calibrate", [](httpd_req_t* r) { return sendPage(r, calibratePageStart, calibratePageEnd); }},
  {HTTP_GET, "/editor", [](httpd_req_t* r) { return sendPage(r, editorPageStart, editorPageEnd); }},
  {HTTP_GET, "/api/test", getTest},
  {HTTP_POST, "/api/test/go", postTestGo},
  {HTTP_POST, "/api/test/stop", postTestStop},
  {HTTP_GET, "/api/networks", [](httpd_req_t* r) { return sendJson(r, network::networksJson(strstr(r->uri, "rescan"))); }},
  {HTTP_GET, "/api/wifi", [](httpd_req_t* r) { return sendJson(r, network::setupJson()); }},
  {HTTP_POST, "/api/wifi", postWifi},
  {HTTP_POST, "/api/wifi/forget", postForgetWifi},
  {HTTP_POST, "/api/update", postUpdate},
};

esp_err_t handle(httpd_req_t* r) {
  const size_t length = strcspn(r->uri, "?");
  // Browsers only send this header from our own page, so other websites can't move the table.
  if (r->method != HTTP_GET && !httpd_req_get_hdr_value_len(r, "X-Sandroid"))
    return refuse(r, "403 Forbidden", "The X-Sandroid header is missing.");
  for (const Route& route : routes)
    if (route.method == r->method && strlen(route.path) == length && !strncmp(route.path, r->uri, length)) return route.run(r);
  if (!strncmp(r->uri, kPatterns, strlen(kPatterns))) {
    if (r->method == HTTP_GET) return getPattern(r);
    if (r->method == HTTP_PUT) return putPattern(r);
    if (r->method == HTTP_DELETE) return deletePattern(r);
  }
  if (r->method == HTTP_GET && length == 1) return sendPage(r, pageStart, pageEnd);
  if (r->method == HTTP_GET && network::inSetup() && strncmp(r->uri, "/api/", 5)) {
    // Phones test for internet access. This answer makes them open the setup page.
    httpd_resp_set_status(r, "302 Found");
    httpd_resp_set_hdr(r, "Location", "http://192.168.4.1/");
    return httpd_resp_send(r, nullptr, 0);
  }
  return refuse(r, "404 Not Found", "Not found");
}

}  // namespace

void begin() {
  httpd_config_t config = HTTPD_DEFAULT_CONFIG();
  config.core_id = 0;                  // the motors have the other core
  config.stack_size = 8192;
  config.lru_purge_enable = true;      // phones like to keep connections open
  config.recv_wait_timeout = 10;
  config.uri_match_fn = httpd_uri_match_wildcard;
  httpd_handle_t server = nullptr;
  if (httpd_start(&server, &config) != ESP_OK) return;
  for (httpd_method_t method : {HTTP_GET, HTTP_POST, HTTP_PUT, HTTP_DELETE}) {
    const httpd_uri_t any = {"/*", method, handle, nullptr};
    httpd_register_uri_handler(server, &any);
  }
}

}  // namespace web
