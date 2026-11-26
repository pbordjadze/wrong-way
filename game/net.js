// The two network pieces, both on paulbordjadze.com behind the same password:
// a race room (a WebSocket relay; each phone sends only its own car), and the anonymous run log (on by default since
// release 9; Settings > Send run stats turns it off).
import { RELEASE } from './config.js';

export function joinRoom(room, onMessage, onState) {
  let ws = null, closed = false, retry = 0;
  const open = () => {
    if (closed) return;
    onState('connecting');
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/wrong-way/race/${encodeURIComponent(room)}`);
    ws.onopen = () => { retry = 0; onState('open'); };
    ws.onmessage = (e) => { try { onMessage(JSON.parse(e.data)); } catch {} };
    ws.onclose = () => { if (closed) return; onState('closed'); setTimeout(open, Math.min(5000, 500 * 2 ** retry++)); };
  };
  open();
  return {
    send(msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); },
    close() { closed = true; if (ws) ws.close(); },
  };
}

export function logRun(sum) {
  fetch('/wrong-way/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...sum, release: RELEASE }), keepalive: true, credentials: 'same-origin' }).catch(() => {});
}
