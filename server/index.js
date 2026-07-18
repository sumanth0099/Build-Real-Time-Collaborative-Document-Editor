/**
 * WebSocket Server for Real-Time Collaborative Document Editor
 * Uses y-websocket's setupWSConnection to handle Yjs CRDT protocol.
 * Acts as a dumb relay — it does NOT perform conflict resolution.
 * The CRDT (Yjs) math guarantees eventual consistency on the client.
 */
const http = require('http');
const WebSocket = require('ws');
const { setupWSConnection } = require('y-websocket/bin/utils');

const PORT = process.env.PORT || 1234;
const HOST = process.env.HOST || '0.0.0.0';

// Simple HTTP server (health-check endpoint)
const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }));
  } else {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Collaborative Editor WebSocket Server is running.\n');
  }
});

// WebSocket server attached to the HTTP server
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const docName = url.pathname.slice(1) || 'default-document';

  console.log(`[WS] New connection | doc="${docName}" | ip=${req.socket.remoteAddress}`);

  // Hand off to y-websocket's built-in handler which manages:
  //  - SYNC protocol (exchanging missing CRDT updates between server and client)
  //  - AWARENESS protocol (ephemeral presence data like cursors)
  //  - Broadcasting deltas to all other connected clients
  setupWSConnection(ws, req, {
    docName,
    gc: true, // Enable garbage collection of deleted CRDT tombstones
  });

  ws.on('close', () => {
    console.log(`[WS] Connection closed | doc="${docName}"`);
  });

  ws.on('error', (err) => {
    console.error(`[WS] Error | doc="${docName}" |`, err.message);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`✅ WebSocket server listening on ws://${HOST}:${PORT}`);
  console.log(`   Health check: http://${HOST}:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received — closing server...');
  wss.close(() => server.close(() => process.exit(0)));
});
