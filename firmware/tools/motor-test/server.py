"""Motor test page: http://localhost:8765
Run with:  uv run --no-project --with pyserial python server.py
Serves page.html on this computer only and passes its commands to the ESP32 over USB."""
import json, os, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import serial
from serial.tools import list_ports

PORT = 8765
CHIPS = {0x10C4, 0x1A86, 0x0403, 0x303A}      # USB chips found on ESP32 boards
STEPS_PER_DEGREE = 4075.7728 * 3 / 360
here = os.path.dirname(os.path.abspath(__file__))
lock = threading.Lock()
link = {"serial": None, "motors": None, "at": 0.0, "opened": 0.0, "page": 0.0}


def send(text):
    with lock:
        if not link["serial"]:
            raise OSError("The ESP32 is not connected.")
        link["serial"].write((text + "\n").encode())


def reader():
    while True:
        port = next((p.device for p in list_ports.comports() if p.vid in CHIPS), None)
        if not port:
            time.sleep(1)
            continue
        try:
            s = serial.Serial()
            s.port, s.baudrate, s.timeout, s.write_timeout, s.dtr, s.rts = port, 115200, .3, 1, False, False
            s.open()
            link.update(serial=s, motors=None, opened=time.time())
            while True:
                line = s.readline().decode(errors="replace").strip()
                if line.startswith("S ["):
                    try:
                        link.update(motors=json.loads(line[2:]), at=time.time())
                    except ValueError:
                        pass
        except (OSError, serial.SerialException):
            with lock:
                link.update(serial=None, motors=None)
            time.sleep(1)


def signs():                                   # only while the page is open, so closing it stops the motors
    while True:
        if time.time() - link["page"] < 2.5:
            try:
                send("P")
            except (OSError, serial.SerialException):
                pass
        time.sleep(.3)


def state():
    now = time.time()
    if not link["serial"]:
        problem = "The ESP32 is not connected. Plug in the USB cable."
    elif now - link["at"] > 1:
        problem = "Connecting…" if now - link["opened"] < 3 else "The ESP32 is connected, but the test program is not on it."
    else:
        return {"motors": link["motors"], "perDegree": STEPS_PER_DEGREE}
    return {"problem": problem, "perDegree": STEPS_PER_DEGREE}


class Handler(BaseHTTPRequestHandler):
    def answer(self, code, body, kind="application/json"):
        body = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def allowed(self):                         # other websites must not move the motors
        return self.headers.get("Host") in (f"localhost:{PORT}", f"127.0.0.1:{PORT}")

    def do_GET(self):
        if not self.allowed():
            return self.answer(403, {"error": "Not allowed"})
        if self.path == "/":
            with open(os.path.join(here, "page.html"), "rb") as f:
                return self.answer(200, f.read(), "text/html; charset=utf-8")
        if self.path == "/state":
            if self.headers.get("X-Motor-Test"):
                link["page"] = time.time()
            return self.answer(200, state())
        self.answer(404, {"error": "Not found"})

    def do_POST(self):
        if not self.allowed() or not self.headers.get("X-Motor-Test"):
            return self.answer(403, {"error": "Not allowed"})
        try:
            c = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 1000)))
            if self.path == "/stop":
                send(f"X {int(c['motor'])}" if c.get("motor") else "X")
            elif self.path == "/go":
                motor, speed, degrees = int(c["motor"]), int(c["speed"]), float(c["degrees"])
                if motor not in (1, 2) or not 20 <= abs(speed) <= 1000 or not 0 <= degrees <= 3600:
                    raise ValueError("Value out of range")
                link["page"] = time.time()
                send(f"G {motor} {speed} {round(degrees * STEPS_PER_DEGREE)} {int(bool(c['stopOnSensor']))}")
            else:
                return self.answer(404, {"error": "Not found"})
            self.answer(200, {})
        except (OSError, serial.SerialException) as e:
            self.answer(503, {"error": str(e)})
        except (ValueError, KeyError, TypeError) as e:
            self.answer(400, {"error": str(e)})

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    threading.Thread(target=reader, daemon=True).start()
    threading.Thread(target=signs, daemon=True).start()
    print(f"Open http://localhost:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
