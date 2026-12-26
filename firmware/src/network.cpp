#include "network.h"
#include "config.h"
#include "json.h"
#include "motion.h"
#include "settings.h"
#include <DNSServer.h>
#include <ESPmDNS.h>
#include <WiFi.h>
#include <atomic>

namespace network {
namespace {

enum class Attempt : uint8_t { Idle, Requested, Trying, Ok, Failed };

constexpr uint32_t kAttemptMs = 25000;
constexpr int kTries = 3;                         // the first try often fails for no good reason
constexpr uint32_t kRestartAfterSetupMs = 8000;   // leaves the page time to show the new address

DNSServer dns;
bool setup_ = false, announced = false;
std::atomic<Attempt> attempt{Attempt::Idle};
std::atomic<uint8_t> lastReason{0};
std::atomic<uint32_t> restartAt{0};
uint32_t attemptStart = 0;
int tries = 0;
String newSsid, newPassword, newHost;             // written before `attempt` becomes Requested
const char* volatile problem = "";

const char* explain(uint8_t reason) {
  switch (reason) {
    case WIFI_REASON_NO_AP_FOUND: return "The table can't find this network. It only works with 2.4 GHz Wi-Fi.";
    case WIFI_REASON_AUTH_FAIL:
    case WIFI_REASON_AUTH_EXPIRE:
    case WIFI_REASON_4WAY_HANDSHAKE_TIMEOUT:
    case WIFI_REASON_HANDSHAKE_TIMEOUT:
    case WIFI_REASON_MIC_FAILURE: return "The password seems to be wrong.";
    default: return "The router didn't let the table in. Please try again.";
  }
}

void join(const String& ssid, const String& password) {
  WiFi.begin(ssid.c_str(), password.isEmpty() ? nullptr : password.c_str());
}

void announce() {
  if (announced || !MDNS.begin(settings.hostname.c_str())) return;
  MDNS.addService("http", "tcp", 80);
  announced = true;
}

void openHotspot() {
  setup_ = true;
  WiFi.mode(WIFI_AP_STA);
  WiFi.setAutoReconnect(false);
  WiFi.softAP(kHotspotName, kHotspotPassword[0] ? kHotspotPassword : nullptr);
  dns.setErrorReplyCode(DNSReplyCode::NoError);
  dns.start(53, "*", WiFi.softAPIP());            // every name leads to the setup page
  WiFi.scanNetworks(true);
}

void loopSetup() {
  dns.processNextRequest();
  if (attempt == Attempt::Requested) {
    WiFi.scanDelete();
    lastReason = 0;
    attemptStart = millis();
    attempt = Attempt::Trying;
    WiFi.setHostname(newHost.c_str());
    tries = 1;
    join(newSsid, newPassword);
  } else if (attempt == Attempt::Trying) {
    if (WiFi.status() == WL_CONNECTED) {
      settings.ssid = newSsid;
      settings.password = newPassword;
      settings.hostname = newHost;
      settings.saveNetwork();
      attempt = Attempt::Ok;
      restartSoon(kRestartAfterSetupMs);
    } else if (lastReason && tries < kTries) {
      delay(500);
      lastReason = 0;
      tries++;
      join(newSsid, newPassword);
    } else if (lastReason || millis() - attemptStart > kAttemptMs) {
      problem = explain(lastReason);
      WiFi.disconnect();
      attempt = Attempt::Failed;
    }
  }
}

}  // namespace

void begin() {
  WiFi.persistent(false);
  WiFi.setHostname(settings.hostname.c_str());
  WiFi.onEvent([](arduino_event_id_t, arduino_event_info_t info) {
    const uint8_t r = info.wifi_sta_disconnected.reason;
    if (r != WIFI_REASON_ASSOC_LEAVE) lastReason = r;
  }, ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
  // Phones and computers also ask for an IPv6 address. Without an answer they wait 5 seconds
  // each time before they open "sandroid.local". It fails if asked before the connection is up.
  WiFi.onEvent([](arduino_event_id_t, arduino_event_info_t) { WiFi.enableIpV6(); }, ARDUINO_EVENT_WIFI_STA_GOT_IP);
  if (settings.ssid.isEmpty()) {
    openHotspot();
  } else {
    WiFi.mode(WIFI_STA);
    WiFi.setAutoReconnect(true);
    join(settings.ssid, settings.password);
  }
  WiFi.setSleep(false);                           // quicker answers; the table has a power supply anyway
}

void loop() {
  static uint32_t offlineSince = 0;
  if (restartAt && (int32_t)(millis() - restartAt) >= 0) {
    motion::shutDown();
    ESP.restart();
  }
  if (setup_) return loopSetup();
  if (connected()) {
    offlineSince = 0;
    if (!announced) Serial.printf("Open http://%s.local or http://%s\n", settings.hostname.c_str(), address().c_str());
    announce();
  } else if (!offlineSince) {
    offlineSince = millis() | 1;
  } else if (millis() - offlineSince > 30000) {   // for example after the router was restarted
    offlineSince = millis() | 1;
    WiFi.disconnect();
    join(settings.ssid, settings.password);
  }
}

bool inSetup() { return setup_; }
bool connected() { return WiFi.status() == WL_CONNECTED; }
String address() { return connected() ? WiFi.localIP().toString() : String(); }

String networksJson(bool rescan) {
  int n = WiFi.scanComplete();
  const bool busy = attempt == Attempt::Requested || attempt == Attempt::Trying;
  if (n == WIFI_SCAN_FAILED || (rescan && n >= 0)) {
    if (!busy) { WiFi.scanDelete(); WiFi.scanNetworks(true); }
    n = WIFI_SCAN_RUNNING;
  }
  String out = String("{\"scanning\":") + json::boolean(n == WIFI_SCAN_RUNNING) + ",\"items\":[";
  for (int i = 0; i < n; i++) {
    if (i) out += ',';
    out += "{\"ssid\":" + json::quote(WiFi.SSID(i)) + ",\"rssi\":" + String(WiFi.RSSI(i)) +
           ",\"open\":" + json::boolean(WiFi.encryptionType(i) == WIFI_AUTH_OPEN) + "}";
  }
  return out + "]}";
}

void tryNetwork(const String& ssid, const String& password, const String& hostname) {
  if (attempt == Attempt::Requested || attempt == Attempt::Trying || attempt == Attempt::Ok) return;
  newSsid = ssid;
  newPassword = password;
  newHost = hostname;
  attempt = Attempt::Requested;
}

String setupJson() {
  static const char* const names[] = {"idle", "trying", "trying", "ok", "failed"};
  const Attempt a = attempt;
  return String("{\"state\":\"") + names[(int)a] + "\",\"error\":" + json::quote(a == Attempt::Failed ? problem : "") +
         ",\"ssid\":" + json::quote(newSsid) + ",\"host\":" + json::quote(a == Attempt::Idle ? settings.hostname : newHost) + ",\"ip\":" + json::quote(address()) + "}";
}

bool validHostname(const String& name) {
  if (name.isEmpty() || name.length() > 31 || name[0] == '-' || name[name.length() - 1] == '-') return false;
  for (char c : name)
    if (!((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-')) return false;
  return true;
}

void restartSoon(uint32_t ms) { restartAt = (millis() + ms) | 1; }

}  // namespace network
