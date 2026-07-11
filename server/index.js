// server/index.js
// Entry point: wires up Express (REST) + Socket.io (real-time) + SQLite (persistence).

require('dotenv').config();

const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');
const { Server } = require('socket.io');

const roomsRouter = require('./routes/rooms');
const makeUploadRouter = require('./routes/upload');
const registerSocketHandlers = require('./sockets');

const PORT = process.env.PORT || 4000;

// CLIENT_ORIGIN can be a comma-separated list, e.g.
// "https://meety-web.up.railway.app,http://localhost:5173"
// Desktop (Electron) and mobile (Capacitor) apps often send no Origin header
// at all, or a custom scheme like "capacitor://localhost" / "file://" — those
// are allowed through since they aren't real cross-site browser contexts.
const RAW_ORIGINS = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const ALLOWED_ORIGINS = RAW_ORIGINS.split(',').map((s) => s.trim());

function corsOriginCheck(origin, callback) {
  if (!origin) return callback(null, true); // native apps / curl / server-to-server
  if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
  if (origin.startsWith('capacitor://') || origin.startsWith('file://') || origin.startsWith('http://localhost')) {
    return callback(null, true);
  }
  callback(new Error(`Origin ${origin} not allowed by CORS`));
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: corsOriginCheck, methods: ['GET', 'POST'] },
});

app.use(cors({ origin: corsOriginCheck }));
app.use(express.json());

// Serve uploaded PDFs statically so the client can fetch them for pdf.js rendering.
const UPLOADS_DIR = process.env.UPLOADS_PATH || path.join(__dirname, 'uploads');
app.use('/uploads', express.static(UPLOADS_DIR));

app.use('/api/rooms', roomsRouter);
app.use('/api/upload', makeUploadRouter(io));

app.get('/api/health', (req, res) => res.json({ ok: true, time: Date.now() }));

registerSocketHandlers(io);

server.listen(PORT, () => {
  console.log(`Meety server listening on http://localhost:${PORT}`);
});
