// server/sockets/index.js
// All real-time behavior lives here. Every event's payload shape is
// documented directly above the handler that receives it.

const db = require('../db');
const { assignColor } = require('../db/colors');

function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    // Track which room/client this socket belongs to for cleanup on disconnect.
    let currentRoomId = null;
    let currentClientId = null;

    // --------------------------------------------------------------------
    // room:join
    // Client -> Server payload: { roomId: string, clientId: string, displayName: string }
    // Server -> Room broadcast "presence:update" payload:
    //   { members: [{ client_id, display_name, color, last_seen_at }] }
    // Server -> Sender-only ack (via callback) payload:
    //   { self: { client_id, display_name, color }, members: [...] }
    // --------------------------------------------------------------------
    socket.on('room:join', ({ roomId, clientId, displayName }, ack) => {
      if (!roomId || !clientId) return;

      currentRoomId = roomId;
      currentClientId = clientId;
      socket.join(roomId);

      // Ensure the room exists (in case a socket connects before the REST call).
      const roomExists = db.prepare('SELECT id FROM rooms WHERE id = ?').get(roomId);
      if (!roomExists) {
        db.prepare('INSERT INTO rooms (id, created_at) VALUES (?, ?)').run(roomId, Date.now());
      }

      const now = Date.now();
      const existing = db
        .prepare('SELECT * FROM room_members WHERE room_id = ? AND client_id = ?')
        .get(roomId, clientId);

      let color;
      let name = displayName || 'Guest';

      if (existing) {
        // Returning member: keep their color, refresh last_seen + name if changed.
        color = existing.color;
        db.prepare(
          `UPDATE room_members SET last_seen_at = ?, display_name = ? WHERE room_id = ? AND client_id = ?`
        ).run(now, name, roomId, clientId);
      } else {
        color = assignColor(db, roomId);
        db.prepare(
          `INSERT INTO room_members (room_id, client_id, display_name, color, joined_at, last_seen_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(roomId, clientId, name, color, now, now);
      }

      const members = db
        .prepare('SELECT client_id, display_name, color, last_seen_at FROM room_members WHERE room_id = ?')
        .all(roomId);

      const self = { client_id: clientId, display_name: name, color };

      if (typeof ack === 'function') ack({ self, members });
      io.to(roomId).emit('presence:update', { members });
    });

    // --------------------------------------------------------------------
    // chat:send
    // Client -> Server payload: { roomId, clientId, displayName, color, body }
    // Server -> Room broadcast "chat:new" payload:
    //   { message: { id, room_id, client_id, display_name, color, body, created_at } }
    // --------------------------------------------------------------------
    socket.on('chat:send', ({ roomId, clientId, displayName, color, body }) => {
      if (!roomId || !body || !body.trim()) return;
      const now = Date.now();
      const info = db
        .prepare(
          `INSERT INTO chat_messages (room_id, client_id, display_name, color, body, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(roomId, clientId, displayName || 'Guest', color || '#7F77DD', body.trim(), now);

      const message = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(info.lastInsertRowid);
      io.to(roomId).emit('chat:new', { message });
    });

    // --------------------------------------------------------------------
    // highlight:add
    // Client -> Server payload:
    //   { roomId, documentId, page, clientId, color, rects: [{x,y,width,height}], textSnippet? }
    // Server -> Room broadcast "highlight:new" payload:
    //   { highlight: { id, room_id, document_id, page, client_id, color, rects, text_snippet, created_at } }
    // (rects is stored as a JSON string in SQLite; broadcast has it parsed back to an array)
    // --------------------------------------------------------------------
    socket.on('highlight:add', ({ roomId, documentId, page, clientId, color, rects, textSnippet }) => {
      if (!roomId || !documentId || !rects) return;
      const now = Date.now();
      const info = db
        .prepare(
          `INSERT INTO highlights (room_id, document_id, page, client_id, color, rects, text_snippet, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(roomId, documentId, page, clientId, color, JSON.stringify(rects), textSnippet || null, now);

      const row = db.prepare('SELECT * FROM highlights WHERE id = ?').get(info.lastInsertRowid);
      const highlight = { ...row, rects: JSON.parse(row.rects) };
      io.to(roomId).emit('highlight:new', { highlight });
    });

    // --------------------------------------------------------------------
    // highlight:list (request/response, not broadcast)
    // Client -> Server payload: { roomId, documentId }
    // Server -> Sender-only ack payload: { highlights: [...] }
    // --------------------------------------------------------------------
    socket.on('highlight:list', ({ roomId, documentId }, ack) => {
      if (typeof ack !== 'function') return;
      const rows = db
        .prepare('SELECT * FROM highlights WHERE room_id = ? AND document_id = ?')
        .all(roomId, documentId);
      const highlights = rows.map((r) => ({ ...r, rects: JSON.parse(r.rects) }));
      ack({ highlights });
    });

    // --------------------------------------------------------------------
    // youtube:load
    // Client -> Server payload: { roomId, url, clientId }
    // Server -> Room broadcast "youtube:loaded" payload: { url, updated_at }
    // --------------------------------------------------------------------
    socket.on('youtube:load', ({ roomId, url }) => {
      if (!roomId || !url) return;
      const state = JSON.stringify({ playing: false, seconds: 0, updated_at: Date.now() });
      db.prepare('UPDATE rooms SET current_youtube_url = ?, current_youtube_state = ? WHERE id = ?').run(
        url,
        state,
        roomId
      );
      io.to(roomId).emit('youtube:loaded', { url, updated_at: Date.now() });
    });

    // --------------------------------------------------------------------
    // youtube:sync
    // Client -> Server payload: { roomId, playing: boolean, seconds: number, clientId }
    // Server -> Room broadcast (except sender) "youtube:sync" payload:
    //   { playing, seconds, updated_at, from: clientId }
    // Broadcast excludes the sender since their own player is already in that state.
    // --------------------------------------------------------------------
    socket.on('youtube:sync', ({ roomId, playing, seconds, clientId }) => {
      if (!roomId) return;
      const now = Date.now();
      const state = JSON.stringify({ playing, seconds, updated_at: now });
      db.prepare('UPDATE rooms SET current_youtube_state = ? WHERE id = ?').run(state, roomId);
      socket.to(roomId).emit('youtube:sync', { playing, seconds, updated_at: now, from: clientId });
    });

    // --------------------------------------------------------------------
    // Cleanup on disconnect: update last_seen, broadcast fresh presence.
    // Note: we do NOT delete the member row, so their color/name persist
    // for when they reconnect (e.g. after a page reload).
    // --------------------------------------------------------------------
    socket.on('disconnect', () => {
      if (!currentRoomId || !currentClientId) return;
      db.prepare('UPDATE room_members SET last_seen_at = ? WHERE room_id = ? AND client_id = ?').run(
        Date.now(),
        currentRoomId,
        currentClientId
      );
      const members = db
        .prepare('SELECT client_id, display_name, color, last_seen_at FROM room_members WHERE room_id = ?')
        .all(currentRoomId);
      io.to(currentRoomId).emit('presence:update', { members });
    });
  });
}

module.exports = registerSocketHandlers;
