const express = require('express');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

let nextId = 1;
const players = new Map();

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function broadcast(msg, exceptId) {
  for (const [id, p] of players) {
    if (id !== exceptId) send(p.ws, msg);
  }
}

wss.on('connection', (ws) => {
  const id = nextId++;
  const state = { x: 0, z: 0, ry: 0, lh: [0, 1, 0.4], rh: [0, 1, 0.4] };
  players.set(id, { ws, state });

  send(ws, { type: 'hello', id, others: [...players].filter(([i]) => i !== id).map(([i, p]) => ({ id: i, state: p.state })) });
  broadcast({ type: 'join', id, state }, id);

  ws.on('message', (data) => {
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m.type === 'state') {
      players.get(id).state = m.state;
      broadcast({ type: 'state', id, state: m.state }, id);
    } else if (m.type === 'signal') {
      const target = players.get(m.to);
      if (target) send(target.ws, { type: 'signal', from: id, data: m.data });
    }
  });

  ws.on('close', () => {
    players.delete(id);
    broadcast({ type: 'leave', id });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Сервер на порту ' + PORT));
