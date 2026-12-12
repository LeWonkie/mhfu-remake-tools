"""Read-only call tracer for PPSSPP's WebSocket debugger.

Puts log-only breakpoints (the game never pauses, nothing is written to its memory) on EU addresses and
prints each hit with its caller (ra) and first arguments, from PPSSPP's log stream.

usage: python3 trace_calls.py <seconds> <out.log> name=0xADDR [name=0xADDR ...]
"""
import json, sys, time
import websocket

URL = "ws://[::1]:45123/debugger"
seconds, out = float(sys.argv[1]), sys.argv[2]
targets = {}
for arg in sys.argv[3:]:
    n, a = arg.split('=')
    targets[int(a, 16)] = n

ws = websocket.create_connection(URL, timeout=1, max_size=None)
def send(event, **p):
    ws.send(json.dumps({"event": event, **p}))
# PPSSPP defers the JIT invalidation of a new breakpoint and only remembers the last address it was
# given, so several adds within one frame leave all but the last one uncompiled: wait a few frames each.
for a, n in targets.items():
    send("cpu.breakpoint.add", address=a, enabled=False, log=True,
         logFormat="TRACE %s ra={ra} a0={a0} a1={a1} a2={a2} a3={a3}" % n)
    time.sleep(0.05)
end = time.time() + seconds
hits = {}
with open(out, 'w') as f:
    while time.time() < end:
        try:
            m = json.loads(ws.recv())
        except websocket.WebSocketTimeoutException:
            continue
        if m.get("event") == "log" and "TRACE" in m.get("message", ""):
            msg = m["message"].strip()
            line = msg[msg.index("TRACE") + 6:]
            f.write("%.3f %s\n" % (time.time(), line)); f.flush()
            n = line.split()[0]; hits[n] = hits.get(n, 0) + 1
for a in targets:
    send("cpu.breakpoint.remove", address=a)
    time.sleep(0.05)
time.sleep(0.3)
ws.close()
print("hits:", hits)
