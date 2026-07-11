// server/routes/rooms.js
// REST endpoints for room lifecycle. Real-time membership/presence is handled
// over sockets (see server/sockets/index.js) — this file just covers create/read.

const express = require('express');
const { nanoid } = require('nanoid');
const db = require('../db');

const router = express.Router();

// POST /api/rooms  { name?: string }
// Creates a new room with a short unique id and returns it.
router.post('/', (req, res) => {
  const id = nanoid(8);
  const name = (req.body && req.body.name) || null;
  const now = Date.now();

  db.prepare(
    `INSERT INTO rooms (id, name, created_at) VALUES (?, ?, ?)`
  ).run(id, name, now);

  res.json({ id, name, created_at: now });
});

// GET /api/rooms/:id
// Returns room info + members + recent chat + documents, so a client
// reloading the page can rehydrate its full state without sockets.
router.get('/:id', (req, res) => {
  const { id } = req.params;
  let room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(id);

  // Auto-create on first visit, so any shared link "just works".
  if (!room) {
    const now = Date.now();
    db.prepare(`INSERT INTO rooms (id, created_at) VALUES (?, ?)`).run(id, now);
    room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(id);
  }

  const members = db
    .prepare('SELECT client_id, display_name, color, last_seen_at FROM room_members WHERE room_id = ?')
    .all(id);

  const documents = db
    .prepare('SELECT * FROM documents WHERE room_id = ? ORDER BY uploaded_at ASC')
    .all(id);

  const chat = db
    .prepare('SELECT * FROM chat_messages WHERE room_id = ? ORDER BY created_at ASC LIMIT 200')
    .all(id);

  res.json({ room, members, documents, chat });
});

module.exports = router;
